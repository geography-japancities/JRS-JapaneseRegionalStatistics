/* 地域分析AI 質問の型・説明層 (2026-12-19, ai-qa v1219b)
   手順3: 質問の型8件。手順4: 計算結果をテンプレート文章で出す説明層。
   数値は geo_ai_core.js の計算結果だけを使い、ここでは文章化のみ行う。
   根拠（指標・出典・時点・n・欠測）を回答オブジェクトに必ず含める。
   因果表現はしない。相関は因果でない旨を明記する。
   手順6（既存AI API後付け）の接続点は answer オブジェクト
   {paragraphs, table, chart, sources, evidence, cautions} で、
   文章の言い換えだけを外部モデルに任せる場合も数値・根拠はこの形のまま渡す。
   ブラウザ (window.GeoAIQA) と Node (module.exports) の両方で使える。 */
(function (root, factory) {
  'use strict';
  var GeoAI = (typeof module !== 'undefined' && module.exports)
    ? require('./geo_ai_core.js')
    : (root && root.GeoAI);
  var api = factory(GeoAI);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.GeoAIQA = api;
})(typeof window !== 'undefined' ? window : null, function (GeoAI) {
  'use strict';
  if (!GeoAI) throw new Error('geo_ai_core.js が先に必要です');
  var VERSION = 'ai-qa v1226a1';

  var QUESTION_TYPES = [
    { id: 'features', label: '自治体の特徴', needs: ['code', 'set'],
      desc: '選んだ指標について、自治体の値が全国・同県の中でどの位置にあるかを示します。' },
    { id: 'compare2', label: '2自治体比較', needs: ['code', 'code2', 'set'],
      desc: '2つの自治体の違いが大きい指標を、全国のばらつきで割った差の大きさ順に示します。' },
    { id: 'position', label: '指標の全国分布と位置', needs: ['code', 'indicator'],
      desc: '1指標の全国分布の中で、自治体がどの位置にあるかを示します。' },
    { id: 'correlation', label: '相関の探索', needs: ['indicator', 'candidates'],
      desc: '基準指標と関係の強い指標を探します。相関は因果関係を示すものではありません。' },
    { id: 'similar', label: '似た自治体', needs: ['code', 'set'],
      desc: '選んだ指標の組み合わせで値の近い自治体を示します。等重みの距離で、総合スコアではありません。' },
    { id: 'timeseries', label: '時系列変化', needs: ['code', 'indicator'],
      desc: '年次のある指標について、自治体の変化と全国中央値の変化を示します。' },
    { id: 'condition', label: '条件抽出と共通点', needs: ['condA', 'condB', 'set'],
      desc: '2条件を満たす自治体を抽出し、満たさない自治体との平均的な違いを示します。' },
    { id: 'focus', label: 'フォーカス範囲内の特徴', needs: ['code', 'indicator'],
      desc: 'フォーカス範囲（未設定時は同県）を母数にした位置と、全国を母数にした位置を比べます。' },
    { id: 'ranking', label: 'ランキング', needs: ['indicator', 'ranking'],
      desc: '1指標の上位・下位を全国または都道府県内で示します。欠測は除き、nと欠測件数を併記します。' },
    { id: 'fiscal', label: '財政の位置', needs: ['code'],
      desc: '財政力指数・経常収支比率・実質公債費比率・将来負担比率等の位置を示します。健全かどうかの総合判定・点数は付けません。' }
  ];

  /* 特徴・比較・類似・条件の既定指標セット。分野をまたぐ代表指標で、
     すべて市区町村単位。ユーザーが画面で追加・削除できる。 */
  var DEFAULT_SET = [
    'census2020:population',
    'census2020:population_density_per_km2',
    'census2020:population_change_rate_2015_2020_pct',
    'census2020:age_65plus_share_pct',
    'census2020:age_under15_share_pct',
    'census2020:single_person_share_pct',
    'census2020:industry_tertiary_share_pct',
    'census2020:day_night_population_ratio',
    'housing_graph_data:vacant_rate',
    'economy_municipal_data:income_per_capita'
  ];

  function isNum(v) { return v != null && typeof v === 'number' && isFinite(v); }
  function fmt(v, ind) { return GeoAI.formatValue(v, ind); }
  function fmtZ(z) { return isNum(z) ? (z >= 0 ? '+' : '') + z.toFixed(2) : '—'; }
  function fmtR(r) { return isNum(r) ? r.toFixed(3) : '—'; }
  function fmtPct(x, dec) { return isNum(x) ? (x * 100).toFixed(dec == null ? 1 : dec) + '%' : '—'; }
  function fmtSignedPct(x) { return isNum(x) ? (x >= 0 ? '+' : '') + (x * 100).toFixed(1) + '%' : '—'; }
  function nameOf(catalog, code) {
    var m = catalog.municipalities.filter(function (x) { return x.code === code; })[0];
    return m ? m.prefecture + ' ' + m.name : String(code);
  }
  function shortName(catalog, code) {
    var m = catalog.municipalities.filter(function (x) { return x.code === code; })[0];
    return m ? m.name : String(code);
  }
  function muniOf(catalog, code) {
    return catalog.municipalities.filter(function (x) { return x.code === code; })[0] || null;
  }
  function allCodes(catalog) { return catalog.municipalities.map(function (m) { return m.code; }); }
  function prefCodes(catalog, prefCode) {
    return catalog.municipalities.filter(function (m) { return m.prefectureCode === prefCode; })
      .map(function (m) { return m.code; });
  }
  function timeText(ind, ex) {
    if (ex && ex.year) return ex.year + '年' + (ind.time.dateText ? '（' + ind.time.dateText + '）' : '');
    if (ind.time.dateText) return ind.time.dateText;
    if (ind.time.years && ind.time.years.length) return ind.time.years.join('・') + '年';
    return '不明';
  }
  /* 根拠行: 指標ごとに 出典・時点・定義・n・欠測 を明記。不明は不明のまま。 */
  function sourceRow(catalog, ex) {
    var ind = catalog.indicatorById[ex.indicatorId];
    return {
      indicatorId: ind.id, label: ind.label, field: ind.field, tagLabel: ind.tagLabel,
      unit: ind.unit || '不明',
      source: ind.source || '不明',
      time: timeText(ind, ex),
      definition: ind.definition || '不明',
      n: ex.n, missingCount: ex.missingCount, scopeCount: ex.scopeCount
    };
  }
  function baseAnswer(type, title) {
    return { version: VERSION, type: type, title: title, paragraphs: [], table: null,
      chart: null, sources: [], evidence: null, cautions: [] };
  }
  function finish(catalog, ans, extracts, method, scopeLabel, extraCautions) {
    ans.sources = extracts.map(function (ex) { return sourceRow(catalog, ex); });
    var ids = extracts.map(function (ex) { return ex.indicatorId; })
      .filter(function (v, i, a) { return a.indexOf(v) === i; });
    ans.evidence = GeoAI.evidence(catalog, ids, {
      method: method, scopeLabel: scopeLabel || '全国（市区町村単位）',
      cautions: extraCautions || []
    });
    ans.cautions = ans.evidence.cautions.slice();
    return ans;
  }

  function loadMany(catalog, ids, opts) {
    var seen = {}, uniq = [];
    ids.forEach(function (id) { if (id && !seen[id] && catalog.indicatorById[id]) { seen[id] = 1; uniq.push(id); } });
    return Promise.all(uniq.map(function (id) {
      return GeoAI.loadIndicatorValues(catalog, id, opts);
    })).then(function (list) {
      var byId = {};
      list.forEach(function (ex) { byId[ex.indicatorId] = ex; });
      return { list: list, byId: byId, ids: uniq };
    });
  }
  function valuesById(loaded) {
    var out = {};
    loaded.ids.forEach(function (id) { out[id] = loaded.byId[id].values; });
    return out;
  }
  function validSet(catalog, ids) {
    var list = (ids && ids.length ? ids : DEFAULT_SET)
      .filter(function (id) { return catalog.indicatorById[id]; });
    return list.length ? list : DEFAULT_SET.filter(function (id) { return catalog.indicatorById[id]; });
  }

  /* データファイルの遅延読み込み（カタログ外の財政指標・国勢調査履歴用）。
     ブラウザではscriptタグ、Node検証ではopts.loaderがファイルを読む。 */
  var loadedFiles = {};
  function loadFile(opts, file, globalName) {
    var loader = (opts && opts.loader) || null;
    var getGlobal = (opts && opts.getGlobal) || function (name) {
      return typeof window !== 'undefined' ? window[name] : undefined;
    };
    if (!loader) {
      /* geo_ai_core の既定ローダーは公開されていないため、ここでも同じ方式で読む */
      loader = function (f) {
        return new Promise(function (resolve, reject) {
          if (typeof document === 'undefined') { reject(new Error('loader が必要です')); return; }
          /* 履歴ファイルは既存グローバルへ後付けする形式のため、
             グローバル存在で読み込みを省略しない（ファイル単位で管理） */
          if (loadedFiles[f]) { resolve(); return; }
          var sc = document.createElement('script');
          sc.src = f;
          sc.onload = function () { loadedFiles[f] = 1; resolve(); };
          sc.onerror = function () { reject(new Error(f + ' が読み込めません')); };
          document.head.appendChild(sc);
        });
      };
    }
    return Promise.resolve(loader(file)).then(function () { return getGlobal(globalName); });
  }
  /* 政令指定都市の区コード一覧（カタログの自治体名から機械的に作る） */
  function wardCodesOf(catalog, cityName, prefecture) {
    return catalog.municipalities.filter(function (m) {
      return m.name.indexOf(cityName) === 0 && /区$/.test(m.name) &&
        (!prefecture || m.prefecture === prefecture);
    }).map(function (m) { return m.code; });
  }
  function isSummable(ind) {
    var units = ['人', '世帯', '戸', '件', '円', '千円', '万円', '億円', '台', '事業所', '経営体', '施設', '床', 't', 'ha'];
    if (units.indexOf(ind.unit) < 0) return false;
    return !/(率|割合|比率|指数|当たり|密度|平均|中央値)/.test(ind.label);
  }

  /* ---------- 1. 自治体の特徴 ---------- */
  function qFeatures(catalog, p, opts) {
    var ids = validSet(catalog, p.indicatorIds);
    return loadMany(catalog, ids, opts).then(function (loaded) {
      var code = p.code, muni = muniOf(catalog, code);
      var ans = baseAnswer('features', nameOf(catalog, code) + 'の特徴');
      var nat = allCodes(catalog);
      var pref = muni ? prefCodes(catalog, muni.prefectureCode) : nat;
      var profNat = GeoAI.profile(code, valuesById(loaded), nat);
      var profPref = GeoAI.profile(code, valuesById(loaded), pref);
      var prefById = {};
      profPref.forEach(function (r) { prefById[r.indicatorId] = r; });
      var rows = profNat.map(function (r) {
        var ind = catalog.indicatorById[r.indicatorId];
        return { ind: ind, r: r, rp: prefById[r.indicatorId] };
      });
      var present = rows.filter(function (x) { return isNum(x.r.value); });
      var missing = rows.filter(function (x) { return !isNum(x.r.value); });
      present.sort(function (a, b) {
        return Math.abs(b.r.z == null ? 0 : b.r.z) - Math.abs(a.r.z == null ? 0 : a.r.z);
      });
      ans.paragraphs.push(
        nameOf(catalog, code) + 'について、選んだ指標' + rows.length + '件のうち値のある' +
        present.length + '件を全国（市区町村単位）と比べました。' +
        (missing.length ? '値のない指標は' + missing.length + '件（' +
          missing.map(function (x) { return x.ind.label; }).join('、') +
          '）で、欠測として除いています（0で埋めていません）。' : ''));
      var top = present.slice(0, 3);
      top.forEach(function (x) {
        ans.paragraphs.push(
          x.ind.label + 'は' + fmt(x.r.value, x.ind) + 'で、全国平均' + fmt(x.r.mean, x.ind) +
          '・中央値' + fmt(x.r.median, x.ind) + 'に対して' +
          (x.r.z >= 0 ? '高く' : '低く') + '、大きい順で' + x.r.rank + '位／' + x.r.n +
          '件（z=' + fmtZ(x.r.z) + '）です。同県内では' +
          (x.rp && x.rp.rank ? x.rp.rank + '位／' + x.rp.n + '件' : '順位なし') + 'です。');
      });
      ans.paragraphs.push(
        '高い・低いこと自体の良し悪しは指標ごとに異なります。ここでは全国平均からの離れ方（z）の大きさ順に並べています。');
      ans.table = {
        caption: '指標ごとの位置（zの絶対値が大きい順）',
        head: ['指標', '値', '全国平均', '全国中央値', '全国順位', '同県順位', 'z'],
        rows: present.map(function (x) {
          return [x.ind.label + '（' + x.ind.tagLabel + '）', fmt(x.r.value, x.ind),
            fmt(x.r.mean, x.ind), fmt(x.r.median, x.ind),
            x.r.rank + '位／' + x.r.n + '件',
            x.rp && x.rp.rank ? x.rp.rank + '位／' + x.rp.n + '件' : '—', fmtZ(x.r.z)];
        })
      };
      ans.chart = { kind: 'zbar', title: '全国平均からの離れ方（z）',
        items: present.map(function (x) { return { label: x.ind.label, value: x.r.z }; }) };
      return finish(catalog, ans, loaded.list, 'profile(national+prefecture)',
        '全国（市区町村単位）／同県（' + (muni ? muni.prefecture : '') + '）');
    });
  }

  /* ---------- 2. 2自治体比較 ---------- */
  function qCompare2(catalog, p, opts) {
    if (p.code === p.code2) return Promise.reject(new Error('異なる2つの自治体を選んでください'));
    var ids = validSet(catalog, p.indicatorIds);
    return loadMany(catalog, ids, opts).then(function (loaded) {
      var nat = allCodes(catalog);
      var ans = baseAnswer('compare2',
        nameOf(catalog, p.code) + 'と' + nameOf(catalog, p.code2) + 'の比較');
      var rows = loaded.ids.map(function (id) {
        var ind = catalog.indicatorById[id];
        var values = loaded.byId[id].values;
        var s = GeoAI.summarize(values, nat);
        var ra = GeoAI.rankOf(values, p.code, nat);
        var rb = GeoAI.rankOf(values, p.code2, nat);
        var za = isNum(values[p.code]) && s.sd ? (values[p.code] - s.mean) / s.sd : null;
        var zb = isNum(values[p.code2]) && s.sd ? (values[p.code2] - s.mean) / s.sd : null;
        return { ind: ind, va: values[p.code], vb: values[p.code2], ra: ra, rb: rb,
          za: za, zb: zb, zdiff: (za != null && zb != null) ? za - zb : null, n: s.n };
      });
      var both = rows.filter(function (x) { return x.zdiff != null; });
      var miss = rows.filter(function (x) { return x.zdiff == null; });
      both.sort(function (a, b) { return Math.abs(b.zdiff) - Math.abs(a.zdiff); });
      ans.paragraphs.push(
        '選んだ指標' + rows.length + '件のうち、両自治体に値のある' + both.length +
        '件を比べました。差の大きさは、全国のばらつき（標準偏差）で割ったzの差で測っています。' +
        (miss.length ? '一方または両方に値のない指標は' + miss.length + '件で、除いています。' : ''));
      both.slice(0, 3).forEach(function (x) {
        ans.paragraphs.push(
          x.ind.label + 'は' + shortName(catalog, p.code) + 'が' + fmt(x.va, x.ind) + '（' +
          x.ra.rank + '位／' + x.n + '件）、' + shortName(catalog, p.code2) + 'が' +
          fmt(x.vb, x.ind) + '（' + x.rb.rank + '位／' + x.n + '件）で、zの差は' +
          fmtZ(x.zdiff) + 'です。');
      });
      ans.table = {
        caption: '指標ごとの比較（zの差の絶対値が大きい順）',
        head: ['指標', shortName(catalog, p.code), shortName(catalog, p.code2),
          '差（前者−後者）', 'zの差', 'n'],
        rows: both.map(function (x) {
          return [x.ind.label + '（' + x.ind.tagLabel + '）', fmt(x.va, x.ind), fmt(x.vb, x.ind),
            fmt(x.va - x.vb, x.ind), fmtZ(x.zdiff), x.n + '件'];
        })
      };
      ans.chart = { kind: 'zpair', title: 'zの比較（左：' + shortName(catalog, p.code) +
          '／右：' + shortName(catalog, p.code2) + '）',
        items: both.map(function (x) { return { label: x.ind.label, a: x.za, b: x.zb }; }) };
      return finish(catalog, ans, loaded.list, 'compare2(z-difference)');
    });
  }

  /* ---------- 3. 指標の全国分布と位置 ---------- */
  function qPosition(catalog, p, opts) {
    if (p.city && p.city.name) return qCityTotal(catalog, p, opts);
    return loadMany(catalog, [p.indicatorId], opts).then(function (loaded) {
      var ex = loaded.list[0], ind = catalog.indicatorById[p.indicatorId];
      var nat = allCodes(catalog);
      var s = GeoAI.summarize(ex.values, nat);
      var r = GeoAI.rankOf(ex.values, p.code, nat);
      var dev = GeoAI.deviationScore(ex.values, p.code, nat);
      var hist = GeoAI.histogram(ex.values, nat, 12);
      var ans = baseAnswer('position',
        ind.label + 'の全国分布と' + nameOf(catalog, p.code) + 'の位置');
      ans.paragraphs.push(
        ind.label + '（' + ind.tagLabel + '、時点：' + timeText(ind, ex) + '、出典：' +
        (ind.source || '不明') + '）は、全国' + s.scopeCount + '市区町村のうち値のある' +
        s.n + '件で、平均' + fmt(s.mean, ind) + '、中央値' + fmt(s.median, ind) +
        '、最小' + fmt(s.min, ind) + '、最大' + fmt(s.max, ind) + 'です。欠測は' +
        s.missingCount + '件で、0で埋めていません。');
      if (isNum(r.value)) {
        var shareText = '';
        var shareUnits = ['人', '世帯', '戸', '件', '円', '千円', '万円', '億円', 't', 'ha', '台', '事業所', '経営体'];
        if (s.min >= 0 && s.sum > 0 && shareUnits.indexOf(ind.unit) >= 0) {
          var sh = GeoAI.share(ex.values, p.code, nat);
          shareText = '全国合計に占める割合は' + fmtPct(sh.share, 2) + 'です。';
        }
        ans.paragraphs.push(
          nameOf(catalog, p.code) + 'は' + fmt(r.value, ind) + 'で、大きい順で' + r.rank +
          '位／' + r.n + '件（上位' + (r.rank / r.n * 100).toFixed(1) + '%の位置）です。' +
          (dev.score != null ? '偏差値は' + dev.score.toFixed(1) + 'です。' : '') + shareText);
      } else {
        ans.paragraphs.push(
          nameOf(catalog, p.code) + 'にはこの指標の値がありません（欠測。対象外・秘匿・公表なし等の個別理由は原典注釈参照）。順位は付けていません。');
      }
      ans.table = {
        caption: '分布の要約（全国、市区町村単位）',
        head: ['項目', '値'],
        rows: [
          ['n（値のある自治体）', s.n + '件'],
          ['欠測', s.missingCount + '件'],
          ['平均', fmt(s.mean, ind)], ['中央値', fmt(s.median, ind)],
          ['第1四分位', fmt(s.q1, ind)], ['第3四分位', fmt(s.q3, ind)],
          ['最小', fmt(s.min, ind)], ['最大', fmt(s.max, ind)],
          [nameOf(catalog, p.code), isNum(r.value) ? fmt(r.value, ind) + '（' + r.rank + '位／' + r.n + '件）' : '欠測']
        ]
      };
      ans.chart = { kind: 'hist', title: ind.label + 'の分布（全国' + hist.n + '件）',
        bins: hist.bins, marker: isNum(r.value) ? r.value : null,
        markerLabel: shortName(catalog, p.code), unit: ind.unit || '' };
      return finish(catalog, ans, loaded.list, 'summarize+rankOf+histogram');
    });
  }


  /* 政令指定都市の市全体合計。合計できる指標（人数・件数等の実数）だけを
     区の公表値の合計で答える。欠測区があれば合計を出さない（0で埋めない）。
     率・割合・1人当たり等は合計できないため区ごとの値を示す。 */
  function qCityTotal(catalog, p, opts) {
    var ind = catalog.indicatorById[p.indicatorId];
    var codes = (p.city.codes && p.city.codes.length)
      ? p.city.codes : wardCodesOf(catalog, p.city.name, p.city.prefecture);
    return loadMany(catalog, [p.indicatorId], opts).then(function (loaded) {
      var ex = loaded.list[0];
      var nat = allCodes(catalog);
      var s = GeoAI.summarize(ex.values, nat);
      var rows = codes.map(function (code) {
        return { code: code, name: nameOf(catalog, code),
          value: isNum(ex.values[code]) ? ex.values[code] : null };
      });
      var present = rows.filter(function (r) { return r.value != null; });
      var ans = baseAnswer('position',
        p.city.name + '全体の' + ind.label + '（区の合計）');
      if (!isSummable(ind)) {
        ans.paragraphs.push(p.city.name + 'の' + ind.label + 'は' +
          '率・割合・1人当たり等の指標のため、区の値を合計しても市全体の値にはなりません。' +
          '区ごとの値を示します。市全体の値が必要な場合は、原典の市単位公表値を参照してください。');
        ans.table = { caption: p.city.name + 'の区ごとの' + ind.label,
          head: ['区', ind.label],
          rows: rows.map(function (r) {
            return [r.name, r.value == null ? '欠測' : fmt(r.value, ind)];
          }) };
        return finish(catalog, ans, loaded.list, 'city-wards(not summable)');
      }
      if (present.length < rows.length) {
        ans.paragraphs.push(p.city.name + 'の' + ind.label + 'は、' + rows.length +
          '区のうち' + (rows.length - present.length) + '区に値がないため、' +
          '市全体の合計は出しません（欠測を0で埋めていません）。値のある区だけを示します。');
        ans.table = { caption: p.city.name + 'の区ごとの' + ind.label,
          head: ['区', ind.label],
          rows: rows.map(function (r) {
            return [r.name, r.value == null ? '欠測' : fmt(r.value, ind)];
          }) };
        return finish(catalog, ans, loaded.list, 'city-total(missing wards)');
      }
      var total = present.reduce(function (a, r) { return a + r.value; }, 0);
      var shareText = (s.sum > 0 && s.min >= 0)
        ? '全国の市区町村合計（値のある' + s.n + '件、政令市は区単位）に占める割合は' +
          (total / s.sum * 100).toFixed(2) + '%です。' : '';
      ans.paragraphs.push(p.city.name + '全体の' + ind.label + 'は' + fmt(total, ind) +
        'です（' + rows.length + '区の公表値の合計、時点：' + timeText(ind, ex) +
        '、出典：' + (ind.source || '不明') + '）。' + shareText);
      ans.paragraphs.push('このデータベースの市区町村単位では政令指定都市は区ごとに収録しているため、' +
        '市全体の値は区の合計として計算しています。原典に市単位の公表値がある場合はそちらが正です。');
      ans.table = { caption: p.city.name + 'の区ごとの' + ind.label + 'と合計',
        head: ['区', ind.label],
        rows: rows.map(function (r) { return [r.name, fmt(r.value, ind)]; })
          .concat([[p.city.name + '全体（合計）', fmt(total, ind)]]) };
      ans.chart = { kind: 'bar', title: p.city.name + 'の区ごとの' + ind.label,
        items: rows.map(function (r) {
          return { label: shortName(catalog, r.code), value: r.value };
        }) };
      return finish(catalog, ans, loaded.list, 'city-total(sum of wards)');
    });
  }

  /* ---------- 4. 相関の探索 ---------- */
  function qCorrelation(catalog, p, opts) {
    var base = catalog.indicatorById[p.indicatorId];
    var candIds = (p.candidateIds || []).filter(function (id) {
      return id !== p.indicatorId && catalog.indicatorById[id];
    });
    var auto = !candIds.length;
    if (auto) {
      candIds = catalog.indicators.filter(function (i) {
        return i.datasetId === base.datasetId && i.id !== base.id && i.coverage.municipality;
      }).map(function (i) { return i.id; }).slice(0, 80);
    }
    if (!candIds.length) return Promise.reject(new Error('比べる候補指標がありません。候補を追加してください'));
    return loadMany(catalog, [p.indicatorId].concat(candIds), opts).then(function (loaded) {
      var nat = allCodes(catalog);
      var baseEx = loaded.byId[p.indicatorId];
      var results = candIds.map(function (id) {
        var ex = loaded.byId[id];
        if (!ex) return null;
        var c = GeoAI.correlation(baseEx.values, ex.values, nat);
        return { ind: catalog.indicatorById[id], ex: ex, c: c };
      }).filter(function (x) { return x && x.c.pearson != null; });
      results.sort(function (a, b) { return Math.abs(b.c.pearson) - Math.abs(a.c.pearson); });
      var top = results.slice(0, 10);
      var ans = baseAnswer('correlation', base.label + 'と関係の強い指標');
      ans.paragraphs.push(
        base.label + '（' + base.tagLabel + '、時点：' + timeText(base, baseEx) + '）について、' +
        (auto ? '同じデータセット内の指標' + candIds.length + '件' : '選んだ候補指標' + candIds.length + '件') +
        'との相関係数を計算しました。両指標に値のある自治体だけで計算し、nを併記しています。');
      if (top.length) {
        var t = top[0];
        ans.paragraphs.push(
          '最も関係が強かったのは' + t.ind.label + 'で、Pearson相関係数は' + fmtR(t.c.pearson) +
          '、Spearman相関係数は' + fmtR(t.c.spearman) + '（n=' + t.c.n + '件、欠測' +
          t.c.missingCount + '件）でした。' +
          (t.c.pearson >= 0 ? '一方が大きい自治体では、もう一方も大きい傾向があります。'
                            : '一方が大きい自治体では、もう一方は小さい傾向があります。'));
      }
      ans.paragraphs.push(
        '相関は因果関係を示すものではありません。第三の要因や、人口規模のように両方に効く要因で見かけの関係が出ることがあります。' +
        (auto ? '同じデータセット内の指標同士は、定義上の重なりで相関が高くなる場合があります。' : ''));
      var yearMismatch = top.some(function (x) {
        return x.ex.year && baseEx.year && x.ex.year !== baseEx.year;
      });
      if (yearMismatch) {
        ans.paragraphs.push('候補には時点の異なる指標が含まれます。同年同士の比較にはなっていない行があるため、根拠の時点を確認してください。');
      }
      ans.table = {
        caption: '相関係数の大きい順（上位' + top.length + '件）',
        head: ['指標', 'Pearson', 'Spearman', 'n', '欠測'],
        rows: top.map(function (x) {
          return [x.ind.label + '（' + x.ind.tagLabel + '）', fmtR(x.c.pearson),
            fmtR(x.c.spearman), x.c.n + '件', x.c.missingCount + '件'];
        })
      };
      ans.chart = { kind: 'rbar', title: 'Pearson相関係数',
        items: top.map(function (x) { return { label: x.ind.label, value: x.c.pearson }; }) };
      var extracts = [baseEx].concat(top.map(function (x) { return x.ex; }));
      return finish(catalog, ans, extracts, 'correlation(pearson+spearman)',
        '全国（市区町村単位）', ['相関は因果関係を示さない']);
    });
  }

  /* ---------- 5. 似た自治体 ---------- */
  function qSimilar(catalog, p, opts) {
    var ids = validSet(catalog, p.indicatorIds);
    return loadMany(catalog, ids, opts).then(function (loaded) {
      var nat = allCodes(catalog);
      var sim = GeoAI.similarMunicipalities(p.code, valuesById(loaded),
        { scopeCodes: nat, limit: 10 });
      var ans = baseAnswer('similar', nameOf(catalog, p.code) + 'に似た自治体');
      if (!sim.results.length) {
        ans.paragraphs.push(nameOf(catalog, p.code) +
          'には選んだ指標の値が不足しているため、似た自治体を計算できませんでした。指標セットを変えてください。');
        return finish(catalog, ans, loaded.list, 'similarMunicipalities(zscore)');
      }
      ans.paragraphs.push(
        '選んだ指標' + ids.length + '件のうち' + nameOf(catalog, p.code) + 'に値のある' +
        sim.usedIndicators.length + '件を使い、各指標を全国平均と標準偏差で標準化（z得点）したうえで、' +
        '等重みの距離が小さい順に並べました。構成指標の充足率が3分の2未満の自治体は除いています。' +
        'これは選んだ指標の組み合わせでの近さであり、総合的な似通いや優劣を示すスコアではありません。');
      var first = sim.results[0];
      ans.paragraphs.push(
        '最も近かったのは' + nameOf(catalog, first.code) + '（距離' + first.distance.toFixed(3) +
        '、使えた指標' + first.usedIndicators.length + '件）です。');
      ans.table = {
        caption: '距離の小さい順（上位' + sim.results.length + '件）',
        head: ['自治体', '距離', '使えた指標', '充足率'],
        rows: sim.results.map(function (x) {
          return [nameOf(catalog, x.code), x.distance.toFixed(3),
            x.usedIndicators.length + '件', fmtPct(x.coverage, 0)];
        })
      };
      ans.chart = { kind: 'bar', title: '距離（小さいほど近い）',
        items: sim.results.map(function (x) {
          return { label: shortName(catalog, x.code), value: x.distance };
        }) };
      return finish(catalog, ans, loaded.list, 'similarMunicipalities(equal-weight zscore)',
        '全国（市区町村単位）', ['等重みの距離であり複合スコアではない']);
    });
  }

  /* ---------- 6. 時系列変化 ---------- */
  /* 国勢調査グラフ系列は履歴ファイル（1980〜1995年）を読み込むと
     1980〜2020年の9時点になる。カタログの年次（2000〜2020年）だけで
     添字を引くと年ずれするため、実データの years を正として直接抽出する。 */
  var HIST_FILES = {
    census_graph_population: 'census_graph_population_hist.js',
    census_graph_household: 'census_graph_household_hist.js',
    census_graph_foreign: 'census_graph_foreign_hist.js',
    census_graph_work: 'census_graph_work_hist.js',
    census_graph_commute: 'census_graph_commute_hist.js'
  };
  function qTimeseriesLong(catalog, p, opts, ind) {
    var ds = catalog.datasets[ind.datasetId];
    return loadFile(opts, ds.file, ds.globalName).then(function (base) {
      var hist = HIST_FILES[ind.datasetId];
      return hist ? loadFile(opts, hist, ds.globalName) : base;
    }).then(function (data) {
      if (!data || !data.muni) throw new Error('時系列データを読み込めませんでした');
      var years = data.years || [];
      var key = ind.key;
      var codes = (p.city && p.city.codes && p.city.codes.length)
        ? p.city.codes : [p.code];
      var cityName = p.city && p.city.name ? p.city.name : null;
      function seriesOf(code) {
        var e = data.muni[code];
        var arr = e && e.s ? e.s[key] : null;
        return years.map(function (_, i) {
          return arr && isNum(arr[i]) ? arr[i] : null;
        });
      }
      var series;
      if (cityName) {
        var perWard = codes.map(seriesOf);
        series = years.map(function (_, i) {
          var vals = perWard.map(function (a) { return a[i]; });
          return vals.every(function (v) { return v != null; })
            ? vals.reduce(function (a, v) { return a + v; }, 0) : null;
        });
      } else {
        series = seriesOf(p.code);
      }
      var medians = [], ns = [], missings = [];
      years.forEach(function (_, i) {
        var values = {};
        Object.keys(data.muni).forEach(function (code) {
          var e = data.muni[code];
          var v = e && e.s && e.s[key] ? e.s[key][i] : null;
          if (isNum(v)) values[code] = v;
        });
        var sum = GeoAI.summarize(values, allCodes(catalog));
        medians.push(sum.median); ns.push(sum.n); missings.push(sum.missingCount);
      });
      var ts = GeoAI.timeSeriesChange(series, years);
      var placeName = cityName || nameOf(catalog, p.code);
      var ans = baseAnswer('timeseries', placeName + 'の' + ind.label + 'の変化');
      if (ts.change == null) {
        ans.paragraphs.push(placeName + 'には' + ind.label +
          'の値のある時点が2つ未満のため、変化を計算できませんでした。');
      } else {
        ans.paragraphs.push(placeName + 'の' + ind.label + 'は' + ts.first.year + '年の' +
          fmt(ts.first.value, ind) + 'から' + ts.last.year + '年の' + fmt(ts.last.value, ind) +
          'へ、' + fmt(ts.change, ind) + '（' + fmtSignedPct(ts.rate) + '）の変化でした。' +
          (ts.cagr != null ? '年平均成長率は' + fmtSignedPct(ts.cagr) + 'です。' : ''));
        var missYears = years.filter(function (y, i) { return series[i] == null; });
        if (missYears.length) {
          ans.paragraphs.push(missYears.join('年・') +
            '年は値がありません（欠測。合併前の分割等で組替できない場合を含み、按分・推計はしていません）。' +
            '変化は値のある最初と最後の時点で計算しています。');
        }
        ans.paragraphs.push('全国中央値は同じ期間に' + fmt(medians[ts.first.index], ind) +
          'から' + fmt(medians[ts.last.index], ind) + 'へ変わっています。' +
          '過去年次の値は2020年自治体単位への組替値で、自治体の境界や調査定義が変わった期間では系列の接続に注意してください。' +
          (cityName ? '市全体の値は全区に値のある年だけ区の合計で示しています。' : ''));
      }
      ans.table = { caption: '年次ごとの値（国勢調査、' + years[0] + '〜' + years[years.length - 1] + '年）',
        head: ['年', placeName, '全国中央値', 'n', '欠測'],
        rows: years.map(function (y, i) {
          return [y + '年', isNum(series[i]) ? fmt(series[i], ind) : '欠測',
            fmt(medians[i], ind), ns[i] + '件', missings[i] + '件'];
        }) };
      ans.chart = { kind: 'line', title: ind.label + 'の推移', years: years.slice(),
        series: [{ label: placeName, values: series },
                 { label: '全国中央値', values: medians }], unit: ind.unit || '' };
      var lastIdx = years.length - 1;
      var finished = finish(catalog, ans, [{ indicatorId: ind.id, year: years[lastIdx],
        n: ns[lastIdx], missingCount: missings[lastIdx],
        scopeCount: catalog.municipalities.length }],
        'timeSeriesChange(census long series ' + years[0] + '-' + years[lastIdx] + ')');
      if (finished.sources[0]) {
        finished.sources[0].time = years[0] + '〜' + years[lastIdx] +
          '年（国勢調査、過去年次は2020年自治体単位への組替値）';
      }
      return finished;
    });
  }
  function qTimeseries(catalog, p, opts) {
    var ind = catalog.indicatorById[p.indicatorId];
    if (HIST_FILES[ind.datasetId] || ind.datasetId === 'census_graph_age') {
      return qTimeseriesLong(catalog, p, opts, ind);
    }
    var years = ind.time.years || [];
    if (years.length < 2) {
      return Promise.reject(new Error('この指標には年次が2つ以上ありません。年次のある指標を選んでください'));
    }
    var jobs = years.map(function (y, i) {
      var o = Object.assign({}, opts, { yearIndex: i });
      return GeoAI.loadIndicatorValues(catalog, p.indicatorId, o);
    });
    return Promise.all(jobs).then(function (extracts) {
      var nat = allCodes(catalog);
      var series = extracts.map(function (ex) {
        return isNum(ex.values[p.code]) ? ex.values[p.code] : null;
      });
      var medians = extracts.map(function (ex) {
        return GeoAI.summarize(ex.values, nat).median;
      });
      var ts = GeoAI.timeSeriesChange(series, years);
      var ans = baseAnswer('timeseries',
        nameOf(catalog, p.code) + 'の' + ind.label + 'の変化');
      if (ts.change == null) {
        ans.paragraphs.push(nameOf(catalog, p.code) + 'には' + ind.label +
          'の値のある時点が2つ未満のため、変化を計算できませんでした。');
      } else {
        ans.paragraphs.push(
          ind.label + '（' + ind.tagLabel + '、出典：' + (ind.source || '不明') + '）は、' +
          nameOf(catalog, p.code) + 'では' + ts.first.year + '年の' + fmt(ts.first.value, ind) +
          'から' + ts.last.year + '年の' + fmt(ts.last.value, ind) + 'へ、' +
          fmt(ts.change, ind) + '（' + fmtSignedPct(ts.rate) + '）の変化でした。' +
          (ts.cagr != null ? '年平均成長率は' + fmtSignedPct(ts.cagr) + 'です。' : ''));
        var missYears = years.filter(function (y, i) { return series[i] == null; });
        if (missYears.length) {
          ans.paragraphs.push(missYears.join('年・') +
            '年は値がありません（欠測）。変化は値のある最初と最後の時点で計算しています。');
        }
        ans.paragraphs.push(
          '全国中央値は同じ期間に' + fmt(medians[ts.first.index], ind) + 'から' +
          fmt(medians[ts.last.index], ind) + 'へ変わっています。自治体の境界や調査定義が変わった期間では、系列の接続に注意してください。');
      }
      ans.table = {
        caption: '年次ごとの値',
        head: ['年', nameOf(catalog, p.code), '全国中央値', 'n', '欠測'],
        rows: years.map(function (y, i) {
          return [y + '年', isNum(series[i]) ? fmt(series[i], ind) : '欠測',
            fmt(medians[i], ind), extracts[i].n + '件', extracts[i].missingCount + '件'];
        })
      };
      ans.chart = { kind: 'line', title: ind.label + 'の推移',
        years: years.slice(),
        series: [
          { label: shortName(catalog, p.code), values: series },
          { label: '全国中央値', values: medians }
        ], unit: ind.unit || '' };
      return finish(catalog, ans, [extracts[extracts.length - 1]],
        'timeSeriesChange(+national median)');
    });
  }

  /* ---------- 7. 条件抽出と共通点 ---------- */
  function qCondition(catalog, p, opts) {
    var ids = validSet(catalog, p.indicatorIds);
    var allIds = [p.condA.indicatorId, p.condB.indicatorId].concat(ids);
    return loadMany(catalog, allIds, opts).then(function (loaded) {
      var nat = allCodes(catalog);
      var exA = loaded.byId[p.condA.indicatorId], exB = loaded.byId[p.condB.indicatorId];
      var indA = catalog.indicatorById[p.condA.indicatorId];
      var indB = catalog.indicatorById[p.condB.indicatorId];
      var medA = GeoAI.summarize(exA.values, nat).median;
      var medB = GeoAI.summarize(exB.values, nat).median;
      function pass(v, med, dir) { return isNum(v) && (dir === 'low' ? v < med : v >= med); }
      var group = [], rest = [], bothPresent = 0;
      nat.forEach(function (code) {
        if (!isNum(exA.values[code]) || !isNum(exB.values[code])) return;
        bothPresent++;
        if (pass(exA.values[code], medA, p.condA.dir) && pass(exB.values[code], medB, p.condB.dir)) {
          group.push(code);
        } else rest.push(code);
      });
      var condText = indA.label + 'が全国中央値' + fmt(medA, indA) + 'より' +
        (p.condA.dir === 'low' ? '小さく' : '大きく') + '、' + indB.label + 'が全国中央値' +
        fmt(medB, indB) + 'より' + (p.condB.dir === 'low' ? '小さい' : '大きい');
      var ans = baseAnswer('condition', '条件を満たす自治体と共通点');
      ans.paragraphs.push(
        condText + '自治体は、両指標に値のある' + bothPresent + '件のうち' + group.length +
        '件（' + fmtPct(bothPresent ? group.length / bothPresent : null) + '）でした。' +
        'どちらかの値がない自治体は母数に入れていません。');
      /* 共通点: 条件指標を除くセット指標の平均zの差（群 − 残り） */
      var traitIds = ids.filter(function (id) {
        return id !== p.condA.indicatorId && id !== p.condB.indicatorId;
      });
      var traits = traitIds.map(function (id) {
        var ind = catalog.indicatorById[id], values = loaded.byId[id].values;
        var s = GeoAI.summarize(values, nat);
        function meanZ(codes) {
          var zs = codes.filter(function (c) { return isNum(values[c]); })
            .map(function (c) { return (values[c] - s.mean) / s.sd; });
          return zs.length && s.sd
            ? { z: zs.reduce(function (a, v) { return a + v; }, 0) / zs.length, n: zs.length }
            : { z: null, n: zs.length };
        }
        var g = meanZ(group), r = meanZ(rest);
        return { ind: ind, gz: g.z, rz: r.z, gn: g.n, rn: r.n,
          diff: (g.z != null && r.z != null) ? g.z - r.z : null };
      }).filter(function (x) { return x.diff != null; });
      traits.sort(function (a, b) { return Math.abs(b.diff) - Math.abs(a.diff); });
      if (traits.length && group.length) {
        var t = traits[0];
        ans.paragraphs.push(
          '条件を満たす自治体と満たさない自治体で平均的な違いが最も大きかったのは' + t.ind.label +
          'で、標準化した平均（z）は条件群' + fmtZ(t.gz) + '（n=' + t.gn + '件）、' +
          'それ以外' + fmtZ(t.rz) + '（n=' + t.rn + '件）でした。');
      }
      ans.paragraphs.push(
        'これは条件で選んだ集団の平均的な姿であり、条件がその特徴の原因であることを示すものではありません。');
      var examples = group.slice().sort(function (a, b) {
        return Math.abs(exA.values[b] - medA) - Math.abs(exA.values[a] - medA);
      }).slice(0, 10);
      ans.table = {
        caption: '指標ごとの平均z（条件群 − それ以外、差の絶対値が大きい順）',
        head: ['指標', '条件群の平均z', 'それ以外の平均z', '差', 'n（条件群／それ以外）'],
        rows: traits.map(function (x) {
          return [x.ind.label + '（' + x.ind.tagLabel + '）', fmtZ(x.gz), fmtZ(x.rz),
            fmtZ(x.diff), x.gn + '件／' + x.rn + '件'];
        })
      };
      ans.paragraphs.push('条件を満たす自治体の例（' + indA.label +
        'が中央値から離れている順に最大10件）：' +
        examples.map(function (c) { return nameOf(catalog, c); }).join('、') + '。');
      ans.chart = { kind: 'zbar', title: '平均zの差（条件群 − それ以外）',
        items: traits.map(function (x) { return { label: x.ind.label, value: x.diff }; }) };
      return finish(catalog, ans, loaded.list, 'condition(median-split)+mean-z difference',
        '全国（市区町村単位）', ['条件で選んだ集団の記述であり因果を示さない']);
    });
  }

  /* ---------- 8. フォーカス範囲内の特徴 ---------- */
  function qFocus(catalog, p, opts) {
    return loadMany(catalog, [p.indicatorId], opts).then(function (loaded) {
      var ex = loaded.list[0], ind = catalog.indicatorById[p.indicatorId];
      var muni = muniOf(catalog, p.code);
      var focus = opts.focus || null;
      var prefs = focus && focus.prefs && focus.prefs.length
        ? focus.prefs : (muni ? [muni.prefectureCode] : []);
      var focusLabel = focus && focus.prefs && focus.prefs.length
        ? (focus.label || 'フォーカス範囲')
        : '同県（' + (muni ? muni.prefecture : '') + '、フォーカス未設定のため）';
      var scope = catalog.municipalities.filter(function (m) {
        return prefs.indexOf(m.prefectureCode) >= 0;
      }).map(function (m) { return m.code; });
      var nat = allCodes(catalog);
      var sF = GeoAI.summarize(ex.values, scope);
      var sN = GeoAI.summarize(ex.values, nat);
      var rF = GeoAI.rankOf(ex.values, p.code, scope);
      var rN = GeoAI.rankOf(ex.values, p.code, nat);
      var devF = GeoAI.deviationScore(ex.values, p.code, scope);
      var inside = scope.indexOf(p.code) >= 0;
      var ans = baseAnswer('focus',
        nameOf(catalog, p.code) + 'の' + ind.label + '（母数：' + focusLabel + '）');
      ans.paragraphs.push(
        '母数を' + focusLabel + 'に変えると、' + ind.label + '（' + ind.tagLabel + '、時点：' +
        timeText(ind, ex) + '）は値のある' + sF.n + '件で平均' + fmt(sF.mean, ind) +
        '、中央値' + fmt(sF.median, ind) + 'です。全国を母数にすると' + sN.n + '件で平均' +
        fmt(sN.mean, ind) + '、中央値' + fmt(sN.median, ind) + 'です。値そのものは変わりません。');
      if (!inside) {
        ans.paragraphs.push(nameOf(catalog, p.code) +
          'はフォーカス範囲の外にあります。範囲内の順位には入れず、全国の位置だけを示します。');
      }
      if (isNum(rN.value)) {
        ans.paragraphs.push(
          nameOf(catalog, p.code) + 'は' + fmt(rN.value, ind) + 'で、全国では' + rN.rank +
          '位／' + rN.n + '件' +
          (inside && rF.rank ? '、' + focusLabel + 'では' + rF.rank + '位／' + rF.n + '件' : '') +
          'です。' + (inside && devF.score != null
            ? '範囲内を母数にした偏差値は' + devF.score.toFixed(1) + 'です。'
            : inside ? '範囲内のnが小さいため偏差値は表示しません。' : ''));
      } else {
        ans.paragraphs.push(nameOf(catalog, p.code) +
          'にはこの指標の値がありません（欠測）。順位は付けていません。');
      }
      ans.table = {
        caption: '母数による違い',
        head: ['母数', 'n', '欠測', '平均', '中央値', nameOf(catalog, p.code) + 'の順位'],
        rows: [
          [focusLabel, sF.n + '件', sF.missingCount + '件', fmt(sF.mean, ind), fmt(sF.median, ind),
            inside && rF.rank ? rF.rank + '位／' + rF.n + '件' : '—'],
          ['全国', sN.n + '件', sN.missingCount + '件', fmt(sN.mean, ind), fmt(sN.median, ind),
            rN.rank ? rN.rank + '位／' + rN.n + '件' : '—']
        ]
      };
      ans.chart = { kind: 'bar', title: ind.label + 'の値と中央値の比較',
        items: [
          { label: shortName(catalog, p.code), value: isNum(rN.value) ? rN.value : null },
          { label: focusLabel + 'の中央値', value: sF.median },
          { label: '全国中央値', value: sN.median }
        ] };
      return finish(catalog, ans, loaded.list, 'focus-scope summarize+rankOf',
        '母数：' + focusLabel + '／全国');
    });
  }


  /* ---------- 9. ランキング ---------- */
  function qRanking(catalog, p, opts) {
    var ind = catalog.indicatorById[p.indicatorId];
    var order = p.order === 'asc' ? 'asc' : 'desc';
    var limit = Math.max(1, Math.min(50, p.limit || 10));
    return loadMany(catalog, [p.indicatorId], opts).then(function (loaded) {
      var ex = loaded.list[0];
      var scope = p.prefectureCode ? prefCodes(catalog, p.prefectureCode) : allCodes(catalog);
      var scopeLabel = p.prefectureName || (p.prefectureCode ? '都道府県内' : '全国');
      var r = GeoAI.ranking(ex.values, scope, order);
      var entries = r.entries;
      var filterNote = '';
      if (p.filterPositive) {
        var pos = entries.filter(function (e) { return e.value > 0; });
        filterNote = '値がプラスの自治体は' + pos.length + '件／' + r.n + '件でした。';
        entries = pos;
      }
      if (p.filterNegative) {
        var neg = entries.filter(function (e) { return e.value < 0; });
        filterNote = '値がマイナスの自治体は' + neg.length + '件／' + r.n + '件でした。';
        entries = neg;
      }
      var top = entries.slice(0, limit);
      var ans = baseAnswer('ranking',
        scopeLabel + 'の' + ind.label + (order === 'desc' ? ' 上位' : ' 下位') + top.length + '件');
      if (!top.length) {
        ans.paragraphs.push(scopeLabel + 'では' + ind.label + 'の値のある自治体がありませんでした（欠測' +
          (scope.length - r.n) + '件）。順位は付けていません。');
        return finish(catalog, ans, [Object.assign({}, ex, { n: r.n,
          scopeCount: scope.length, missingCount: scope.length - r.n })],
          'ranking', scopeLabel + '（市区町村単位）');
      }
      ans.paragraphs.push(scopeLabel + 'で' + ind.label + 'が' +
        (order === 'desc' ? '最も高い' : '最も低い') + 'のは' + nameOf(catalog, top[0].code) +
        'の' + fmt(top[0].value, ind) + 'です（' + ind.tagLabel + '、時点：' + timeText(ind, ex) +
        '、出典：' + (ind.source || '不明') + '）。' + filterNote);
      var tieCount = entries.filter(function (e) { return e.value === top[0].value; }).length;
      if (tieCount > 1) {
        ans.paragraphs.push('同じ値の自治体が' + tieCount + '件あり、同順位です。表はその一部（自治体コード順）を示しています。');
      }
      ans.paragraphs.push('母数は' + scopeLabel + 'の' + scope.length + '市区町村のうち値のある' + r.n +
        '件で、欠測' + (scope.length - r.n) + '件は除いています（0で埋めていません）。同値は同順位です。' +
        '政令指定都市は区単位の値です。高い・低いこと自体の良し悪しは指標ごとに異なります。');
      ans.table = { caption: ind.label + 'の' + (order === 'desc' ? '大きい順' : '小さい順') +
          '（' + scopeLabel + '、n=' + r.n + '件）',
        head: ['順位', '自治体', ind.label],
        rows: top.map(function (e) {
          return [e.rank + '位', nameOf(catalog, e.code), fmt(e.value, ind)];
        }) };
      ans.chart = { kind: 'bar', title: ind.label + '（' + scopeLabel + '）',
        items: top.map(function (e) {
          return { label: shortName(catalog, e.code), value: e.value };
        }) };
      var scopedEx = Object.assign({}, ex, { n: r.n, scopeCount: scope.length,
        missingCount: scope.length - r.n });
      return finish(catalog, ans, [scopedEx], 'ranking(' + order + ')',
        scopeLabel + '（市区町村単位）');
    });
  }

  /* ---------- 10. 財政の位置 ---------- */
  /* 使う指標の組を明示し、健全かどうかの総合判定・点数は付けない。
     データは財政タブの市町村別決算状況調（最新年度、finance_shihyo_2024.js）。
     政令指定都市は区単位の公表がないため市全体（cityAgg）で示す。 */
  /* 最新年度ファイル（finance_shihyo_2024.js）に値が入っている財政指標・比率の組。
     自主財源比率・地方債現在高比等は別グループの時系列ファイル収録のため、
     ここでは使わない（値なしを欠測として並べない）。 */
  var FISCAL_KEYS = ['zaiseiryoku', 'keijo', 'jisshitsu_kosai', 'shorai_futan',
    'jisshitsu_akaji', 'renketsu_akaji'];
  function qFiscal(catalog, p, opts) {
    return loadFile(opts, 'finance_shihyo_2024.js', 'FINANCE_SHIHYO').then(function (d) {
      if (!d || !d.muni) throw new Error('財政指標データを読み込めませんでした');
      var year = (d._split && d._split.latestYear) || d.years[d.years.length - 1];
      var meta = (d.yearMeta && d.yearMeta[String(year)]) || {};
      var metrics = {};
      (d.metrics || []).forEach(function (m) { metrics[m.key] = m; });
      /* 対象の決定: 市全体指定 > 区コードからの市全体 > 自治体コード */
      var target = null, targetName = null, cityNote = '';
      if (p.city && p.city.name) {
        Object.keys(d.cityAgg || {}).forEach(function (code) {
          if (d.cityAgg[code].name === p.city.name) {
            target = d.cityAgg[code]; targetName = p.city.name;
          }
        });
        cityNote = '政令指定都市は区単位の財政指標の公表がないため、市全体の値で示しています。';
      } else if (p.code && d.muni[p.code] && d.muni[p.code].f &&
                 Object.keys(d.muni[p.code].f).length) {
        target = d.muni[p.code]; targetName = nameOf(catalog, p.code);
      } else if (p.code) {
        var muni = muniOf(catalog, p.code);
        var ward = muni && muni.name.match(/^(.+市)(.+区)$/);
        if (ward) {
          Object.keys(d.cityAgg || {}).forEach(function (code) {
            if (d.cityAgg[code].name === ward[1]) {
              target = d.cityAgg[code]; targetName = ward[1];
            }
          });
          cityNote = '政令指定都市は区単位の財政指標の公表がないため、市全体（' +
            ward[1] + '）の値で示しています。';
        }
      }
      var ans = baseAnswer('fiscal', (targetName || '対象自治体') + 'の財政指標の位置');
      if (!target) {
        ans.paragraphs.push('対象自治体の財政指標の値が見つかりませんでした。' +
          '東京都特別区など公表のない団体では値を出しません（欠測を0で埋めていません）。');
        ans.sources = [];
        ans.evidence = { method: 'fiscal-position', scopeLabel: '全国（市区町村単位）',
          indicators: [], cautions: ['欠測は0で埋めていない'] };
        ans.cautions = ans.evidence.cautions;
        return ans;
      }
      var rows = FISCAL_KEYS.filter(function (k) { return metrics[k]; }).map(function (key) {
        var m = metrics[key];
        var values = {};
        Object.keys(d.muni).forEach(function (code) {
          var f = d.muni[code].f;
          if (f && isNum(f[key])) values[code] = f[key];
        });
        Object.keys(d.cityAgg || {}).forEach(function (code) {
          var f = d.cityAgg[code].f;
          if (f && isNum(f[key])) values[code] = f[key];
        });
        var codes = Object.keys(values);
        var sum = GeoAI.summarize(values, codes);
        var v = target.f && isNum(target.f[key]) ? target.f[key] : null;
        var rankDesc = v == null ? null : GeoAI.rankOf(values, '__target__', codes.concat(['__target__']));
        /* 対象が母数に含まれていない場合（市全体等）は値を入れて順位を取る */
        if (v != null) {
          var withTarget = Object.assign({}, values);
          var selfCode = Object.keys(values).filter(function (c) {
            return (d.muni[c] && d.muni[c] === target) ||
              (d.cityAgg && d.cityAgg[c] === target);
          })[0];
          if (!selfCode) { withTarget['__target__'] = v; selfCode = '__target__'; }
          rankDesc = GeoAI.rankOf(withTarget, selfCode, Object.keys(withTarget));
        }
        var indLike = { unit: m.unit || '', decimals: m.dec == null ? 1 : m.dec };
        return { key: key, m: m, value: v, median: sum.median, n: sum.n,
          scopeCount: Object.keys(d.muni).length + Object.keys(d.cityAgg || {}).length,
          rank: rankDesc ? rankDesc.rank : null,
          rankN: rankDesc ? rankDesc.n : sum.n, indLike: indLike };
      });
      var present = rows.filter(function (r) { return r.value != null; });
      ans.paragraphs.push(targetName + 'の財政が健全かどうかは、1つの指標では判定できません。' +
        '順位と中央値の母数は、値のある市区町村と政令指定都市全体です' +
        '（将来負担比率は比率が算出された団体のみ）。' +
        'ここでは財政指標' + rows.length + '件（うち値のある' + present.length + '件）の' +
        '全国での位置を示します。総合点数は付けていません。' + cityNote);
      present.slice(0, 4).forEach(function (r) {
        ans.paragraphs.push(r.m.label + 'は' + fmt(r.value, r.indLike) + 'で、全国中央値' +
          fmt(r.median, r.indLike) + '、大きい順で' + r.rank + '位／' + r.rankN + '件です。' +
          (r.m.better === 'high' ? 'この指標は高いほど財源等に余裕があるとされます。'
            : r.m.better === 'low' ? 'この指標は低いほど負担が小さいとされます。' : ''));
      });
      var missingRows = rows.filter(function (r) { return r.value == null; });
      if (missingRows.length) {
        ans.paragraphs.push('値のない指標は' + missingRows.map(function (r) { return r.m.label; }).join('、') +
          'です。実質赤字比率・連結実質赤字比率・将来負担比率の「―」は、赤字がない／充当可能財源等が' +
          '将来負担額を上回る団体で比率が算出されないもので、0ではありません。');
      }
      ans.table = { caption: '財政指標の位置（' + year + '年度、' +
          (meta.survey || '市町村別決算状況調（地方財政状況調査）') + '）',
        head: ['指標', targetName, '全国中央値', '大きい順の順位', 'n'],
        rows: rows.map(function (r) {
          return [r.m.label + '（1次）',
            r.value == null ? '―（算出なし・欠測）' : fmt(r.value, r.indLike),
            fmt(r.median, r.indLike),
            r.rank ? r.rank + '位／' + r.rankN + '件' : '—', r.n + '件'];
        }) };
      ans.chart = { kind: 'bar', title: '財政力指数・比率の全国中央値との比較は表を参照',
        items: present.filter(function (r) { return r.m.unit === '%'; }).slice(0, 6)
          .map(function (r) { return { label: r.m.label, value: r.value }; }) };
      ans.sources = rows.map(function (r) {
        return { indicatorId: 'finance_shihyo:' + r.key, label: r.m.label,
          tagLabel: '1次', unit: r.m.unit || 'なし',
          source: meta.survey || '市町村別決算状況調（地方財政状況調査）',
          time: year + '年度' + (meta.date ? '（' + meta.date + '）' : ''),
          definition: r.m.def || '不明', n: r.n,
          missingCount: r.scopeCount - r.n, scopeCount: r.scopeCount };
      });
      ans.evidence = { method: 'fiscal-position(no composite score)',
        scopeLabel: '全国（市区町村＋政令市全体、値のある団体）',
        indicators: rows.map(function (r) {
          return { id: 'finance_shihyo:' + r.key, label: r.m.label,
            definition: r.m.def || '不明', tagLabel: '1次' };
        }),
        cautions: ['欠測は0で埋めていない', '健全かどうかの総合判定・点数は付けていない',
          '時点が異なる指標同士は同年比較にならない'] };
      ans.cautions = ans.evidence.cautions;
      return ans;
    });
  }

  var RUNNERS = {
    features: qFeatures, compare2: qCompare2, position: qPosition,
    correlation: qCorrelation, similar: qSimilar, timeseries: qTimeseries,
    condition: qCondition, focus: qFocus, ranking: qRanking, fiscal: qFiscal
  };

  function run(catalog, type, params, opts) {
    params = params || {}; opts = opts || {};
    var fn = RUNNERS[type];
    if (!fn) return Promise.reject(new Error('未知の質問型です: ' + type));
    if ((type !== 'correlation' && type !== 'condition' && type !== 'ranking') &&
        !params.code && !(params.city && params.city.name)) {
      return Promise.reject(new Error('自治体を選んでください'));
    }
    if ((type === 'position' || type === 'correlation' || type === 'timeseries' ||
         type === 'focus' || type === 'ranking') &&
        !catalog.indicatorById[params.indicatorId]) {
      return Promise.reject(new Error('指標を選んでください'));
    }
    return fn(catalog, params, opts);
  }

  return {
    VERSION: VERSION, QUESTION_TYPES: QUESTION_TYPES, DEFAULT_SET: DEFAULT_SET,
    run: run, nameOf: nameOf, wardCodesOf: wardCodesOf, isSummable: isSummable
  };
});
