/* 地域分析AI 土台・計算層 (2026-12-20, ai-core v1220a)
   手順1: 比較タブ指標カタログを機械可読スキーマへ正規化する。
   手順2: 順位・平均・相関・類似自治体・時系列変化等の計算をここだけで行う。
   数値はこのモジュールの計算結果だけを使い、説明層（手順4）は後付け。
   欠測は0で埋めず、nと欠測件数・理由区分を必ず返す。
   ブラウザ (window.GeoAI) と Node (module.exports) の両方で使える。 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.GeoAI = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  var VERSION = 'ai-core v1220a';
  var SCHEMA_VERSION = 1;

  function isNum(v) { return v != null && typeof v === 'number' && isFinite(v); }
  function tagName(tag) { return tag === 'est' ? 'estimate' : tag === 2 ? 'secondary' : 'primary'; }
  function tagLabel(tag) { return tag === 'est' ? '推計' : tag === 2 ? '2次' : '1次'; }

  /* ---------- 手順1: カタログ正規化 ---------- */
  function normalizeCatalog(raw) {
    if (!raw || !raw.indicators || !raw.datasets) throw new Error('COMPARE_CATALOG形式ではありません');
    var municipalities = (raw.muni || []).map(function (m) {
      return { code: m[0], name: m[1], prefecture: m[2], prefectureCode: String(m[0]).slice(0, 2) };
    });
    var prefMap = {};
    municipalities.forEach(function (m) { prefMap[m.prefectureCode] = m.prefecture; });
    var prefectures = Object.keys(prefMap).sort().map(function (c) { return { code: c, name: prefMap[c] }; });

    var datasets = {};
    Object.keys(raw.datasets).forEach(function (id) {
      var d = raw.datasets[id];
      datasets[id] = {
        id: id, file: d.file, globalName: d.global_, kind: d.kind, field: d.field || '',
        years: d.years || [], survey: d.survey || '', dateText: d.date || '',
        note: d.note || '', estimate: !!d.est,
        coverage: { municipality: !!d.hasMuni, prefecture: !!d.hasPref },
        sizeKB: d.sizeKB || null, registryKey: d.regKey || null,
        rowsMuni: d.rowsMuni || null, rowsPref: d.rowsPref || null,
        colPath: d.colPath || null, prefSuffix: d.prefSuffix || '',
        prefGlobalName: d.prefGlobal_ || null
      };
    });

    var indicators = raw.indicators.map(function (i) {
      var ds = datasets[i.ds] || {};
      var years = ds.years || [];
      return {
        id: i.id, datasetId: i.ds, key: i.key, index: (i.idx == null ? null : i.idx),
        label: i.label, field: ds.field || '', group: i.group || '',
        unit: i.unit || '',
        unitStatus: (i.unit && i.unit !== '不明') ? 'recorded' : 'unknown',
        decimals: i.dec || 0,
        tag: tagName(i.tag), tagLabel: tagLabel(i.tag),
        definition: i.defn || '',
        definitionStatus: (i.defn && i.defn !== '不明') ? 'recorded' : 'unknown',
        source: ds.survey || '',
        sourceStatus: (ds.survey && ds.survey !== '不明') ? 'recorded' : 'unknown',
        path: i.path || null, calc: i.calc || null,
        zeroAbsent: !!i.zeroAbsent,
        time: {
          years: years.slice(),
          latestYear: years.length ? years[years.length - 1] : null,
          dateText: ds.dateText || '',
          status: (years.length || ds.dateText) ? 'recorded' : 'unknown'
        },
        coverage: ds.coverage || { municipality: false, prefecture: false },
        unitLevel: i.unitLevel || null,
        datasetNote: ds.note || '',
        missingPolicy: 'zero_fill_forbidden'
      };
    });
    var indicatorById = {};
    indicators.forEach(function (i) { indicatorById[i.id] = i; });
    var fields = [];
    indicators.forEach(function (i) { if (i.field && fields.indexOf(i.field) < 0) fields.push(i.field); });

    function count(fn) { return indicators.filter(fn).length; }
    return {
      schemaVersion: SCHEMA_VERSION, version: VERSION,
      catalogVersion: raw.version || '', generated: raw.generated || '',
      municipalities: municipalities, prefectures: prefectures,
      datasets: datasets, indicators: indicators, indicatorById: indicatorById, fields: fields,
      pop: raw.pop || {}, popPref: raw.popPref || {},
      area: raw.area || {}, areaPref: raw.areaPref || {},
      meta: raw.meta || {},
      quality: {
        indicatorCount: indicators.length,
        datasetCount: Object.keys(datasets).length,
        municipalityCount: municipalities.length,
        prefectureCount: prefectures.length,
        byTag: {
          primary: count(function (i) { return i.tag === 'primary'; }),
          secondary: count(function (i) { return i.tag === 'secondary'; }),
          estimate: count(function (i) { return i.tag === 'estimate'; })
        },
        definitionUnknown: count(function (i) { return i.definitionStatus === 'unknown'; }),
        sourceUnknown: count(function (i) { return i.sourceStatus === 'unknown'; }),
        timeUnknown: count(function (i) { return i.time.status === 'unknown'; }),
        unitUnknown: count(function (i) { return i.unitStatus === 'unknown'; })
      }
    };
  }

  function searchIndicators(catalog, query, opts) {
    opts = opts || {};
    var q = String(query || '').trim().toLowerCase();
    var terms = q ? q.split(/\s+/) : [];
    var out = catalog.indicators.filter(function (i) {
      if (opts.field && i.field !== opts.field) return false;
      if (opts.tag && i.tag !== opts.tag) return false;
      if (opts.unit === 'municipality' && !i.coverage.municipality) return false;
      if (opts.unit === 'prefecture' && !i.coverage.prefecture) return false;
      if (!terms.length) return true;
      var hay = (i.label + ' ' + i.field + ' ' + i.group + ' ' + i.definition + ' ' + i.source).toLowerCase();
      return terms.every(function (t) { return hay.indexOf(t) >= 0; });
    });
    return opts.limit ? out.slice(0, opts.limit) : out;
  }

  /* ---------- 値の抽出（欠測理由区分つき） ---------- */
  var MISSING_REASONS = {
    unit_not_available: 'この表示単位では収録なし',
    year_not_available: '指定年次の値なし',
    not_in_source_rows: '原データに行なし（対象外・未公表等、個別理由は原典注釈参照）',
    null_or_absent: '値が欠測（対象外・秘匿・公表なし等の個別理由は原典注釈参照）',
    non_finite: '数値でない値'
  };

  function universeCodes(catalog, unit) {
    return (unit === 'prefecture' ? catalog.prefectures : catalog.municipalities).map(function (x) { return x.code; });
  }

  /* rows形式（2026-12-20拡張）のパス解決とcalc計算。compare.htmlと同一セマンティクス。
     欠測はnullを返し0で埋めない。zeroAbsent指標のみ行なしを0とする。 */
  function resolvePath(obj, path) {
    var v = obj;
    var ps = path || [];
    for (var i = 0; i < ps.length; i++) {
      if (v == null) return null;
      v = v[ps[i]];
    }
    return v == null ? null : v;
  }
  function calcValue(catalog, indicator, row, code, unit) {
    var c = indicator.calc;
    if (!c) return resolvePath(row, indicator.path);
    function num(p) {
      var v = resolvePath(row, p);
      return isNum(v) ? v : null;
    }
    function sumPaths(ps) {
      var s = 0;
      for (var i = 0; i < ps.length; i++) {
        var v = num(ps[i]);
        if (v == null) return null;
        s += v;
      }
      return s;
    }
    var pop = (unit === 'prefecture' ? catalog.popPref : catalog.pop)[code];
    var area = (unit === 'prefecture' ? catalog.areaPref : catalog.area)[code];
    var a, b, v, s, i;
    switch (c[0]) {
      case 'sum': return sumPaths(c[1]);
      case 'ratioSum':
        a = sumPaths(c[1]); b = sumPaths(c[2]);
        return (a == null || !b) ? null : a / b * c[3];
      case 'diff':
        a = num(c[1]); b = num(c[2]);
        return (a == null || b == null) ? null : a - b;
      case 'diffRatio':
        a = num(c[1]); b = num(c[2]);
        return (a == null || b == null || !a) ? null : (a - b) / a * c[3];
      case 'sumProduct':
        s = 0;
        for (i = 0; i < c[1].length; i++) {
          a = num(c[1][i][0]); b = num(c[1][i][1]);
          if (a == null || b == null) return null;
          s += a * b;
        }
        return s * c[2];
      case 'scale':
        v = num(c[1]);
        return v == null ? null : v * c[2];
      case 'perPop':
        v = num(c[1]);
        return (v == null || !pop) ? null : v / pop * c[2];
      case 'perArea':
        v = num(c[1]);
        return (v == null || !area) ? null : v / area * c[2];
      case 'perPopSum':
        v = sumPaths(c[1]);
        return (v == null || !pop) ? null : v / pop * c[2];
      case 'perAreaSum':
        v = sumPaths(c[1]);
        return (v == null || !area) ? null : v / area * c[2];
      case 'len': return Array.isArray(row) ? row.length : null;
      case 'containsFirst':
        return Array.isArray(row)
          ? (row.some(function (e) { return Array.isArray(e) && e[0] === c[1]; }) ? 1 : 0)
          : null;
      case 'hasKey': return row == null ? null : 1;
      case 'pos':
        v = num(c[1]);
        return v == null ? null : (v > 0 ? 1 : 0);
    }
    return null;
  }

  /* data: 読み込み済みデータセットのグローバルオブジェクト。
     戻り値 values は値のある自治体だけ。欠測は missing に理由区分つきで入る。 */
  function extractValues(catalog, indicator, data, opts) {
    opts = opts || {};
    var unit = opts.unit || 'municipality';
    var ds = catalog.datasets[indicator.datasetId];
    var codes = opts.scopeCodes || universeCodes(catalog, unit);
    var years = ds.years || [];
    var yearIndex = opts.yearIndex == null ? (years.length ? years.length - 1 : null) : opts.yearIndex;
    var year = yearIndex == null ? null : (years[yearIndex] == null ? null : years[yearIndex]);
    var values = {}, missing = [];
    function miss(code, reason) { missing.push({ code: code, reason: reason, reasonLabel: MISSING_REASONS[reason] }); }

    if ((unit === 'municipality' && !ds.coverage.municipality) ||
        (unit === 'prefecture' && !ds.coverage.prefecture)) {
      codes.forEach(function (c) { miss(c, 'unit_not_available'); });
      return finish();
    }
    if (!data) throw new Error('データが読み込まれていません: ' + ds.file);

    var rows = null;
    if (ds.kind === 'std' || ds.kind === 'sform') rows = (unit === 'prefecture' ? data.pref : data.muni) || {};
    else if (ds.kind === 'registry') rows = ((data[ds.registryKey] || {}).rows) || {};
    else if (ds.kind === 'census') rows = data;
    else if (ds.kind === 'rows') rows = resolvePath(data, unit === 'prefecture' ? ds.rowsPref : ds.rowsMuni) || {};
    else if (ds.kind === 'col') rows = null;
    else throw new Error('未知のデータ形式: ' + ds.kind);

    var colMetric = null, colIndex = null;
    if (ds.kind === 'col') {
      var colObj = resolvePath(data, ds.colPath) || {};
      colMetric = (colObj.metrics || [])[indicator.index] || null;
      colIndex = {};
      (colObj.codes || []).forEach(function (c, i) { colIndex[c] = i; });
    }
    var suffix = (unit === 'prefecture' && ds.prefSuffix) ? ds.prefSuffix : '';

    /* std形式の派生指標（metrics の num/den/mult）・配列行形式（エネルギー系）・
       RESAS産業中分類（別ファイル、opts.extData で渡す）。allmissing v1227a1 */
    var stdMetric = null, stdFieldIdx = -1;
    if (ds.kind === 'std' || ds.kind === 'sform') {
      (data.metrics || []).forEach(function (m) { if (m.key === indicator.key) stdMetric = m; });
      var fields = data.fields || [];
      var special = { hhco2_total: 'household_co2_1000t',
        hhco2_per_household: 'household_co2_t_per_household',
        hhco2_per_capita: 'household_co2_t_per_capita', hhco2_share: 'household_co2_share_pct' };
      if (fields.indexOf(indicator.key) >= 0) stdFieldIdx = fields.indexOf(indicator.key);
      else if (special[indicator.key]) stdFieldIdx = fields.indexOf(special[indicator.key]);
      else ['co2_', 'cons_', 'repos_', 'sec_', 'self_', 'm10_', 'p03_'].forEach(function (p) {
        if (stdFieldIdx >= 0 || indicator.key.indexOf(p) !== 0) return;
        var rest = indicator.key.slice(p.length);
        stdFieldIdx = fields.indexOf(rest);
        if (stdFieldIdx < 0 && rest.slice(-4) === '_cap') stdFieldIdx = fields.indexOf(rest + '_kW');
      });
    }
    function stdValueAt(row, code) {
      if (stdMetric && stdMetric.ext === 'resas_industry' && opts.extData) {
        var prefixes = { ind_av: 'added_value', ind_tb: 'trade_balance',
          ind_ms: 'modified_specialization', ind_sd: 'specialization_derived',
          ind_inf: 'influence', ind_sen: 'sensitivity' };
        var i = indicator.key.lastIndexOf('_');
        var ak = prefixes[indicator.key.slice(0, i)];
        var ii = (opts.extData.industryCodes || []).indexOf(indicator.key.slice(i + 1));
        var src = (opts.extData.data || {})[code];
        if (!ak || ii < 0 || !src) return null;
        var arr = src[ak] || [];
        if (yearIndex != null && yearIndex < arr.length) {
          var rv = Array.isArray(arr[yearIndex]) ? arr[yearIndex][ii] : null;
          return isNum(rv) ? rv : null;
        }
        for (var j = arr.length - 1; j >= 0; j--) {
          var v2 = Array.isArray(arr[j]) ? arr[j][ii] : null;
          if (isNum(v2)) return v2;
        }
        return null;
      }
      if (Array.isArray(row)) {
        var av = stdFieldIdx >= 0 ? row[stdFieldIdx] : null;
        return isNum(av) ? av : null;
      }
      if (!row) return null;
      var f = (ds.kind === 'std' ? row.f : row.s) || {};
      var fv = f[indicator.key];
      var mult = (stdMetric && stdMetric.mult) || 1;
      function at(arr) {
        if (!Array.isArray(arr)) return isNum(arr) ? arr : null;
        if (yearIndex != null) return isNum(arr[yearIndex]) ? arr[yearIndex] : null;
        for (var j = arr.length - 1; j >= 0; j--) if (isNum(arr[j])) return arr[j];
        return null;
      }
      if (fv == null && stdMetric && stdMetric.num) {
        var numArr = f[stdMetric.num], denArr = stdMetric.den ? f[stdMetric.den] : null;
        if (Array.isArray(numArr)) {
          var idxs = yearIndex != null ? [yearIndex]
            : numArr.map(function (_, j) { return numArr.length - 1 - j; });
          for (var k = 0; k < idxs.length; k++) {
            var nv = numArr[idxs[k]];
            var dv = Array.isArray(denArr) ? denArr[idxs[k]] : null;
            if (!isNum(nv)) continue;
            if (stdMetric.den) { if (isNum(dv) && dv) return nv / dv * mult; continue; }
            return nv * mult;
          }
          return null;
        }
        var nv2 = at(numArr);
        return nv2 == null ? null : nv2 * mult;
      }
      var direct = at(fv);
      return direct == null ? null : direct * mult;
    }

    codes.forEach(function (code) {
      if (ds.kind === 'col') {
        var cv = null;
        if (colMetric) {
          if (unit === 'prefecture') cv = (colMetric.pref || {})[code];
          else if (colIndex[code] != null) cv = (colMetric.values || [])[colIndex[code]];
        }
        if (cv == null) { miss(code, 'null_or_absent'); return; }
        if (!isNum(cv)) { miss(code, 'non_finite'); return; }
        values[code] = cv;
        return;
      }
      var row = rows[code + suffix];
      if (row == null) {
        if (indicator.zeroAbsent) { values[code] = 0; return; }
        miss(code, 'not_in_source_rows'); return;
      }
      var fv;
      if (ds.kind === 'std' || ds.kind === 'sform') fv = stdValueAt(row, code);
      else if (ds.kind === 'registry') fv = row[indicator.index];
      else if (ds.kind === 'rows') fv = calcValue(catalog, indicator, row, code, unit);
      else fv = indicator.path ? resolvePath(row, indicator.path) : row[indicator.key];
      if (Array.isArray(fv)) {
        if (yearIndex == null || yearIndex >= fv.length) { miss(code, 'year_not_available'); return; }
        fv = fv[yearIndex];
      }
      if (fv == null) { miss(code, 'null_or_absent'); return; }
      if (!isNum(fv)) { miss(code, 'non_finite'); return; }
      values[code] = fv;
    });
    return finish();

    function finish() {
      return {
        indicatorId: indicator.id, unit: unit, year: year, yearIndex: yearIndex,
        values: values, n: Object.keys(values).length,
        scopeCount: codes.length, missing: missing, missingCount: missing.length
      };
    }
  }

  /* ブラウザ用遅延読み込み。Node等では loader を渡す。 */
  var scriptCache = {};
  function defaultLoader(file) {
    return new Promise(function (resolve, reject) {
      if (typeof document === 'undefined') { reject(new Error('loader が必要です')); return; }
      if (scriptCache[file]) { resolve(); return; }
      var s = document.createElement('script');
      s.src = file;
      s.onload = function () { scriptCache[file] = 1; resolve(); };
      s.onerror = function () { reject(new Error(file + ' が読み込めません')); };
      document.head.appendChild(s);
    });
  }
  function loadIndicatorValues(catalog, indicatorId, opts) {
    opts = opts || {};
    var ind = catalog.indicatorById[indicatorId];
    if (!ind) return Promise.reject(new Error('指標がありません: ' + indicatorId));
    var ds = catalog.datasets[ind.datasetId];
    var loader = opts.loader || defaultLoader;
    var getGlobal = opts.getGlobal || function (name) {
      return typeof window !== 'undefined' ? window[name] : undefined;
    };
    return Promise.resolve(loader(ds.file)).then(function () {
      var gname = (opts.unit === 'prefecture' && ds.prefGlobalName)
        ? ds.prefGlobalName : ds.globalName;
      var data = getGlobal(gname);
      var metric = null;
      ((data && data.metrics) || []).forEach(function (m) { if (m.key === ind.key) metric = m; });
      if (metric && metric.ext === 'resas_industry' && !opts.extData) {
        return Promise.resolve(loader('economy_resas_industry_data.js')).then(function () {
          opts.extData = getGlobal('ECONOMY_RESAS_INDUSTRY');
          return extractValues(catalog, ind, data, opts);
        });
      }
      return extractValues(catalog, ind, data, opts);
    });
  }

  /* ---------- 手順2: 計算層（純粋関数） ---------- */
  function presentEntries(values, scopeCodes) {
    var codes = scopeCodes || Object.keys(values);
    var out = [];
    codes.forEach(function (c) { if (isNum(values[c])) out.push({ code: c, value: values[c] }); });
    return out;
  }
  function quantile(sorted, q) {
    if (!sorted.length) return null;
    var pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }
  function summarize(values, scopeCodes) {
    var entries = presentEntries(values, scopeCodes);
    var scopeCount = scopeCodes ? scopeCodes.length : entries.length;
    var vals = entries.map(function (e) { return e.value; }).sort(function (a, b) { return a - b; });
    var n = vals.length;
    if (!n) return { n: 0, scopeCount: scopeCount, missingCount: scopeCount, mean: null, median: null, sd: null, min: null, max: null, q1: null, q3: null, sum: null };
    var sum = vals.reduce(function (a, v) { return a + v; }, 0);
    var mean = sum / n;
    var variance = vals.reduce(function (a, v) { return a + (v - mean) * (v - mean); }, 0) / n; // 母分散
    return {
      n: n, scopeCount: scopeCount, missingCount: scopeCount - n,
      sum: sum, mean: mean, median: quantile(vals, 0.5),
      sd: Math.sqrt(variance), variance: variance,
      min: vals[0], max: vals[n - 1], q1: quantile(vals, 0.25), q3: quantile(vals, 0.75)
    };
  }
  /* 競技順位（同値は同順位、次は飛ぶ）。order: 'desc' 大きい方が1位 */
  function ranking(values, scopeCodes, order) {
    var entries = presentEntries(values, scopeCodes);
    var dir = order === 'asc' ? 1 : -1;
    entries.sort(function (a, b) { return dir * (a.value - b.value) || (a.code < b.code ? -1 : 1); });
    var n = entries.length;
    entries.forEach(function (e, i) {
      e.rank = (i > 0 && e.value === entries[i - 1].value) ? entries[i - 1].rank : i + 1;
      e.percentile = n > 1 ? (n - e.rank) / (n - 1) * 100 : 100;
    });
    return { n: n, scopeCount: scopeCodes ? scopeCodes.length : n, entries: entries };
  }
  function rankOf(values, code, scopeCodes, order) {
    var r = ranking(values, scopeCodes, order);
    var hit = null;
    r.entries.forEach(function (e) { if (e.code === code) hit = e; });
    return hit ? { code: code, value: hit.value, rank: hit.rank, percentile: hit.percentile, n: r.n, scopeCount: r.scopeCount }
               : { code: code, value: null, rank: null, percentile: null, n: r.n, scopeCount: r.scopeCount, missing: true };
  }
  function deviationScore(values, code, scopeCodes) {
    var s = summarize(values, scopeCodes);
    if (!isNum(values[code]) || s.n < 10 || !s.sd) {
      return { code: code, score: null, n: s.n, reason: s.n < 10 ? 'n<10のため非表示' : '欠測または分散0' };
    }
    return { code: code, score: 50 + 10 * (values[code] - s.mean) / s.sd, n: s.n, mean: s.mean, sd: s.sd };
  }
  function share(values, code, scopeCodes) {
    var s = summarize(values, scopeCodes);
    if (!isNum(values[code]) || !s.sum) return { code: code, share: null, n: s.n, sum: s.sum };
    return { code: code, share: values[code] / s.sum, n: s.n, sum: s.sum };
  }
  function histogram(values, scopeCodes, bins) {
    var entries = presentEntries(values, scopeCodes);
    bins = bins || 10;
    if (!entries.length) return { n: 0, bins: [] };
    var vals = entries.map(function (e) { return e.value; });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (min === max) return { n: vals.length, bins: [{ lo: min, hi: max, count: vals.length }] };
    var width = (max - min) / bins, out = [];
    for (var i = 0; i < bins; i++) out.push({ lo: min + width * i, hi: min + width * (i + 1), count: 0 });
    vals.forEach(function (v) {
      var idx = Math.min(bins - 1, Math.floor((v - min) / width));
      out[idx].count++;
    });
    return { n: vals.length, min: min, max: max, bins: out };
  }
  function averageRanks(vals) {
    var idx = vals.map(function (v, i) { return [v, i]; }).sort(function (a, b) { return a[0] - b[0]; });
    var out = new Array(vals.length);
    for (var i = 0; i < idx.length;) {
      var j = i;
      while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      var avg = (i + j) / 2 + 1;
      for (var k = i; k <= j; k++) out[idx[k][1]] = avg;
      i = j + 1;
    }
    return out;
  }
  function pearsonPairs(pairs) {
    var n = pairs.length;
    if (n < 3) return { r: null, n: n, reason: 'n<3' };
    var mx = pairs.reduce(function (a, p) { return a + p[0]; }, 0) / n;
    var my = pairs.reduce(function (a, p) { return a + p[1]; }, 0) / n;
    var sxy = 0, sx = 0, sy = 0;
    pairs.forEach(function (p) { sxy += (p[0] - mx) * (p[1] - my); sx += (p[0] - mx) * (p[0] - mx); sy += (p[1] - my) * (p[1] - my); });
    if (!sx || !sy) return { r: null, n: n, reason: '分散0' };
    return { r: sxy / Math.sqrt(sx * sy), n: n, slope: sxy / sx, intercept: my - (sxy / sx) * mx, meanX: mx, meanY: my };
  }
  /* 両指標そろった自治体だけで計算し n を明記。因果は示さない。 */
  function correlation(valuesX, valuesY, scopeCodes) {
    var codes = scopeCodes || Object.keys(valuesX);
    var pairs = [], used = [];
    codes.forEach(function (c) {
      if (isNum(valuesX[c]) && isNum(valuesY[c])) { pairs.push([valuesX[c], valuesY[c]]); used.push(c); }
    });
    var p = pearsonPairs(pairs);
    var sp = { r: null, n: pairs.length };
    if (pairs.length >= 3) {
      var rx = averageRanks(pairs.map(function (x) { return x[0]; }));
      var ry = averageRanks(pairs.map(function (x) { return x[1]; }));
      sp = pearsonPairs(rx.map(function (v, i) { return [v, ry[i]]; }));
    }
    return {
      pearson: p.r, spearman: sp.r, n: pairs.length,
      scopeCount: codes.length, missingCount: codes.length - pairs.length,
      slope: p.slope == null ? null : p.slope, intercept: p.intercept == null ? null : p.intercept,
      usedCodes: used, caution: '相関は因果関係を示さない'
    };
  }
  /* 似た自治体: 選択指標のz得点ユークリッド距離。重みは等重みと明示し、
     構成指標の充足率が minCoverage 未満の自治体は除外する。複合スコアではない。 */
  function similarMunicipalities(baseCode, valuesByIndicator, opts) {
    opts = opts || {};
    var ids = Object.keys(valuesByIndicator);
    var minCoverage = opts.minCoverage == null ? 2 / 3 : opts.minCoverage;
    var scopeCodes = opts.scopeCodes || null;
    var stats = {}, baseZ = {}, baseUsed = [];
    ids.forEach(function (id) {
      var s = summarize(valuesByIndicator[id], scopeCodes || undefined);
      stats[id] = s;
      if (isNum(valuesByIndicator[id][baseCode]) && s.sd) {
        baseZ[id] = (valuesByIndicator[id][baseCode] - s.mean) / s.sd;
        baseUsed.push(id);
      }
    });
    if (!baseUsed.length) return { baseCode: baseCode, results: [], usedIndicators: [], reason: '基準自治体の値がありません' };
    var codes = scopeCodes || Object.keys(valuesByIndicator[baseUsed[0]]);
    var results = [];
    codes.forEach(function (code) {
      if (code === baseCode) return;
      var sumSq = 0, used = [];
      baseUsed.forEach(function (id) {
        var v = valuesByIndicator[id][code], s = stats[id];
        if (isNum(v) && s.sd) { var d = (v - s.mean) / s.sd - baseZ[id]; sumSq += d * d; used.push(id); }
      });
      var coverage = used.length / baseUsed.length;
      if (!used.length || coverage < minCoverage) return;
      results.push({ code: code, distance: Math.sqrt(sumSq / used.length), usedIndicators: used, coverage: coverage });
    });
    results.sort(function (a, b) { return a.distance - b.distance; });
    return {
      baseCode: baseCode, usedIndicators: baseUsed, weighting: 'equal_zscore',
      minCoverage: minCoverage,
      results: opts.limit ? results.slice(0, opts.limit) : results
    };
  }
  function timeSeriesChange(series, years) {
    var pts = [];
    (series || []).forEach(function (v, i) {
      if (isNum(v)) pts.push({ index: i, year: years && years[i] != null ? years[i] : null, value: v });
    });
    if (pts.length < 2) return { points: pts, change: null, reason: '有効な時点が2つ未満' };
    var first = pts[0], last = pts[pts.length - 1];
    var change = last.value - first.value;
    var rate = first.value !== 0 ? change / Math.abs(first.value) : null;
    var cagr = null;
    if (first.year != null && last.year != null && last.year > first.year && first.value > 0 && last.value > 0) {
      cagr = Math.pow(last.value / first.value, 1 / (last.year - first.year)) - 1;
    }
    return { points: pts, first: first, last: last, change: change, rate: rate, cagr: cagr };
  }
  function profile(code, valuesByIndicator, scopeCodes) {
    return Object.keys(valuesByIndicator).map(function (id) {
      var values = valuesByIndicator[id];
      var r = rankOf(values, code, scopeCodes);
      var s = summarize(values, scopeCodes);
      return {
        indicatorId: id, code: code, value: isNum(values[code]) ? values[code] : null,
        rank: r.rank, percentile: r.percentile, n: s.n, mean: s.mean, median: s.median,
        z: isNum(values[code]) && s.sd ? (values[code] - s.mean) / s.sd : null
      };
    });
  }

  /* ---------- 根拠層の土台 ---------- */
  function evidence(catalog, indicatorIds, opts) {
    opts = opts || {};
    return {
      schemaVersion: SCHEMA_VERSION, version: VERSION,
      method: opts.method || '', scopeLabel: opts.scopeLabel || '全国',
      n: opts.n == null ? null : opts.n,
      missingCount: opts.missingCount == null ? null : opts.missingCount,
      indicators: indicatorIds.map(function (id) {
        var i = catalog.indicatorById[id];
        if (!i) return { id: id, missing: true };
        return {
          id: i.id, label: i.label, field: i.field, unit: i.unit, tag: i.tag, tagLabel: i.tagLabel,
          definition: i.definition, definitionStatus: i.definitionStatus,
          source: i.source, sourceStatus: i.sourceStatus,
          time: i.time, datasetNote: i.datasetNote
        };
      }),
      cautions: (opts.cautions || []).concat([
        '欠測は0で埋めていない',
        '時点が異なる指標同士は同年比較にならない'
      ])
    };
  }
  function formatValue(v, indicator) {
    if (!isNum(v)) return '—';
    var dec = indicator ? indicator.decimals || 0 : 0;
    return Number(v).toLocaleString('ja-JP', { minimumFractionDigits: dec, maximumFractionDigits: dec }) +
      (indicator && indicator.unit ? ' ' + indicator.unit : '');
  }

  return {
    VERSION: VERSION, SCHEMA_VERSION: SCHEMA_VERSION, MISSING_REASONS: MISSING_REASONS,
    normalizeCatalog: normalizeCatalog, searchIndicators: searchIndicators,
    extractValues: extractValues, loadIndicatorValues: loadIndicatorValues,
    summarize: summarize, ranking: ranking, rankOf: rankOf,
    deviationScore: deviationScore, share: share, histogram: histogram,
    correlation: correlation, similarMunicipalities: similarMunicipalities,
    timeSeriesChange: timeSeriesChange, profile: profile,
    evidence: evidence, formatValue: formatValue
  };
});
