// 右パネルUI見直し＋グラフ化拡充（2026-12-14）共通アドオン
// 全14ページ共通: <script src="rightpanel_ui.js"></script> を </body> 直前に1行追加するだけ。
// 方式: #panel の innerHTML 差し替えを MutationObserver で検知し、描画済みDOMを後処理する。
//   - 指標の折りたたみセクション化（grpHead行 / h3見出し単位）。指標が多い時は初期は主要セクションのみ展開。
//   - 指標名検索、1次/2次/推計フィルタ、値ありのみ表示、全開/全閉。
//   - 巨大セクションは200行ずつ段階表示（DOMは既存描画のまま、表示制御のみ）。
//   - グラフ: 表示中指標の時系列ミニグラフ＋県内分布ヒストグラム（economy/agriculture/finance テンプレート系と medical）、
//     構成比・割合の横棒（全ページ共通、パネル内の値から描画）。
// 既存のクリック・比較・順位注記・中タブ・統一レイアウトには触れない。グラフは選択自治体中心、順位は注記のみ。
(function () {
  'use strict';
  if (window.__RP_UI__) return;
  window.__RP_UI__ = true;

  var CSS = [
    '#panel .rpBar{position:sticky;top:-14px;z-index:5;background:#0d1626;padding:8px 0 6px;margin:-4px 0 8px;border-bottom:1px solid #2a3d5f}',
    '#panel .rpBar .rpRow{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-top:4px}',
    '#panel .rpSearch{flex:1 1 140px;background:#101c30;color:#e8eef7;border:1px solid #35507a;border-radius:6px;padding:5px 8px;font-size:13px;min-width:0}',
    '#panel .rpBtn{background:#16283c;color:#cfe0f4;border:1px solid #35507a;border-radius:6px;padding:3px 9px;font-size:12px;cursor:pointer}',
    '#panel .rpBtn:hover{background:#1e3a5c}',
    '#panel .rpBtn.on{background:#35507a;color:#fff;font-weight:bold}',
    '#panel .rpBtn.t1.on{background:#1f6fb2}#panel .rpBtn.t2.on{background:#e4572e}#panel .rpBtn.t3.on{background:#7d3c98}',
    '#panel .rpCount{font-size:11.5px;color:#9db4d0}',
    '#panel tr.grpHead td{cursor:pointer;user-select:none}',
    '#panel tr.grpHead .rpArrow,#panel h3.rpHead .rpArrow{display:inline-block;width:14px;color:#ffd97a}',
    '#panel tr.grpHead .rpSecCount,#panel h3.rpHead .rpSecCount{color:#9db4d0;font-weight:normal;font-size:11px;margin-left:6px}',
    '#panel h3.rpHead{cursor:pointer;user-select:none}',
    '#panel h3.rpHead:hover{color:#ffd97a}',
    '#panel .rpMore td{text-align:center}',
    '#panel .rpMore button{background:#16283c;color:#ffd97a;border:1px solid #35507a;border-radius:6px;padding:4px 14px;font-size:12px;cursor:pointer}',
    '#panel .rpGraph{border:1px solid #2a3d5f;border-radius:8px;background:#0b1220;padding:8px 10px;margin:0 0 10px}',
    '#panel .rpGraph summary{cursor:pointer;color:#ffd97a;font-size:13px;font-weight:bold}',
    '#panel .rpGraph h4{margin:8px 0 2px;font-size:12.5px;color:#cfe0f4}',
    '#panel .rpGraph .rpNote{font-size:11px;color:#9db4d0;margin:2px 0 0}',
    '#panel .rpShareRow{display:flex;align-items:center;gap:6px;font-size:11.5px;margin:2px 0}',
    '#panel .rpShareRow .rpShareLab{flex:0 0 42%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#cfe0f4}',
    '#panel .rpShareRow .rpShareBarWrap{flex:1;background:#16283c;border-radius:3px;height:12px;position:relative}',
    '#panel .rpShareRow .rpShareBar{height:12px;border-radius:3px;background:#41b6c4}',
    '#panel .rpShareRow .rpShareVal{flex:0 0 52px;text-align:right;color:#e8eef7}'
  ].join('\n');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s || '').normalize('NFKC').toLowerCase().replace(/[\s　]/g, '');
  }
  function fmtNum(v, dec) {
    if (v == null || !isFinite(v)) return '―';
    var d = (dec == null ? (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 1 ? 1 : 2) : dec);
    return v.toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  // ---------- ミニグラフ（SVG文字列） ----------
  function sparkline(years, values, opts) {
    opts = opts || {};
    var pts = [];
    values.forEach(function (v, i) { if (v != null && isFinite(v)) pts.push([i, v]); });
    if (pts.length < 2) return '';
    var W = 320, H = 110, L = 8, R = 8, T = 14, B = 20;
    var vs = pts.map(function (p) { return p[1]; });
    var ymax = Math.max.apply(null, vs), ymin = Math.min.apply(null, vs);
    if (ymin > 0 && ymin > ymax * 0.5) ymin = ymax * 0.5; // 変化が見える範囲に寄せる（軸ラベルで明示）
    if (ymax === ymin) { ymax += 1; ymin -= 1; }
    var n = years.length;
    var x = function (i) { return L + (W - L - R) * (n === 1 ? 0.5 : i / (n - 1)); };
    var y = function (v) { return T + (H - T - B) * (1 - (v - ymin) / (ymax - ymin)); };
    var col = opts.estimate ? '#b07cc6' : '#ffd94d';
    var dash = opts.estimate ? ' stroke-dasharray="5 3"' : '';
    var s = '<svg width="100%" viewBox="0 0 ' + W + ' ' + H + '" style="max-width:340px;display:block">';
    s += '<text x="' + L + '" y="10" fill="#9db4d0" font-size="9.5">最大 ' + esc(fmtNum(Math.max.apply(null, vs), opts.dec)) + esc(opts.unit || '') + '</text>';
    s += '<text x="' + (W - R) + '" y="10" fill="#9db4d0" font-size="9.5" text-anchor="end">最小 ' + esc(fmtNum(Math.min.apply(null, vs), opts.dec)) + esc(opts.unit || '') + '</text>';
    for (var i = 0; i + 1 < n; i++) {
      var a = values[i], b = values[i + 1];
      if (a == null || b == null || !isFinite(a) || !isFinite(b)) continue; // 欠測区間は線を引かない
      s += '<line x1="' + x(i).toFixed(1) + '" y1="' + y(a).toFixed(1) + '" x2="' + x(i + 1).toFixed(1) +
        '" y2="' + y(b).toFixed(1) + '" stroke="' + col + '" stroke-width="2"' + dash + '/>';
    }
    pts.forEach(function (p) {
      s += '<circle cx="' + x(p[0]).toFixed(1) + '" cy="' + y(p[1]).toFixed(1) + '" r="2.6" fill="' + col + '">' +
        '<title>' + esc(years[p[0]]) + '年 ' + esc(fmtNum(p[1], opts.dec)) + esc(opts.unit || '') + '</title></circle>';
    });
    var li = pts[pts.length - 1];
    s += '<text x="' + Math.min(x(li[0]), W - 4) + '" y="' + (H - 6) + '" fill="#9db4d0" font-size="9.5" text-anchor="end">' +
      esc(years[pts[0][0]]) + '〜' + esc(years[li[0]]) + '年</text>';
    s += '</svg>';
    return s;
  }

  function histogram(values, own, opts) {
    opts = opts || {};
    var vs = values.filter(function (v) { return v != null && isFinite(v); });
    if (vs.length < 8 || own == null || !isFinite(own)) return '';
    var lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
    if (hi === lo) return '';
    var NB = 12, bins = new Array(NB).fill(0), w = (hi - lo) / NB;
    vs.forEach(function (v) { bins[Math.min(NB - 1, Math.floor((v - lo) / w))]++; });
    var mx = Math.max.apply(null, bins);
    var sorted = vs.slice().sort(function (a, b) { return a - b; });
    var med = sorted[Math.floor(sorted.length / 2)];
    var W = 320, H = 104, L = 8, R = 8, T = 14, B = 20;
    var bw = (W - L - R) / NB;
    var x = function (v) { return L + (W - L - R) * (v - lo) / (hi - lo); };
    var s = '<svg width="100%" viewBox="0 0 ' + W + ' ' + H + '" style="max-width:340px;display:block">';
    bins.forEach(function (c, i) {
      var bh = (H - T - B) * c / mx;
      s += '<rect x="' + (L + i * bw + 0.5).toFixed(1) + '" y="' + (H - B - bh).toFixed(1) + '" width="' + (bw - 1).toFixed(1) +
        '" height="' + bh.toFixed(1) + '" fill="#35507a"><title>' + esc(fmtNum(lo + i * w, opts.dec)) + '〜' +
        esc(fmtNum(lo + (i + 1) * w, opts.dec)) + esc(opts.unit || '') + '：' + c + '自治体</title></rect>';
    });
    s += '<line x1="' + x(med).toFixed(1) + '" y1="' + T + '" x2="' + x(med).toFixed(1) + '" y2="' + (H - B) +
      '" stroke="#9db4d0" stroke-width="1" stroke-dasharray="3 3"/>';
    s += '<line x1="' + x(own).toFixed(1) + '" y1="' + (T - 4) + '" x2="' + x(own).toFixed(1) + '" y2="' + (H - B) +
      '" stroke="#f39c12" stroke-width="2.5"/>';
    s += '<text x="' + Math.max(L, Math.min(x(own), W - 70)) + '" y="10" fill="#f39c12" font-size="9.5" font-weight="bold">この自治体 ' +
      esc(fmtNum(own, opts.dec)) + esc(opts.unit || '') + '</text>';
    s += '<text x="' + L + '" y="' + (H - 6) + '" fill="#9db4d0" font-size="9.5">' + esc(fmtNum(lo, opts.dec)) + '</text>';
    s += '<text x="' + (W - R) + '" y="' + (H - 6) + '" fill="#9db4d0" font-size="9.5" text-anchor="end">' + esc(fmtNum(hi, opts.dec)) + esc(opts.unit || '') + '</text>';
    s += '</svg>';
    s += '<p class="rpNote">対象' + vs.length + '自治体、中央値 ' + esc(fmtNum(med, opts.dec)) + esc(opts.unit || '') +
      '（灰破線）。値のない自治体は含まない。</p>';
    return s;
  }

  // ---------- ページ別データ取得（表示中指標の推移＋分布） ----------
  function templateGraph() {
    // economy / agriculture / finance 共通テンプレート
    if (typeof curData !== 'function' || typeof metricOf !== 'function' || typeof mval !== 'function') return '';
    var data = curData(); if (!data || !data.years || !data.metrics) return '';
    var m = metricOf(data); if (!m) return '';
    var yi = (typeof curYearIdx !== 'undefined' && curYearIdx != null) ? curYearIdx : data.years.length - 1;
    var entry = null, pool = null, poolLabel = '';
    var code = (typeof lastMuniCode !== 'undefined') ? lastMuniCode : null;
    var pc = (typeof lastPrefCode !== 'undefined') ? lastPrefCode : (code ? code.slice(0, 2) : null);
    if (code && typeof resolveEntry === 'function') {
      var r = resolveEntry(data, code);
      if (r) entry = r.e;
    }
    if (!entry && pc && data.pref && data.pref[pc]) entry = data.pref[pc];
    if (!entry) return '';
    var series = data.years.map(function (_, i) { return mval(entry, m, i); });
    var own = mval(entry, m, yi);
    if (typeof rankPool === 'function' && entry.pref) {
      pool = rankPool(data).filter(function (e) { return e.pref === entry.pref; })
        .map(function (e) { return mval(e, m, yi); });
      poolLabel = '県内分布（' + data.years[yi] + '年）';
    }
    var est = /推計/.test(m.label || '') || m.tag === 3;
    var h = '';
    var sp = sparkline(data.years, series, { unit: m.unit, dec: m.dec, estimate: est });
    if (sp) h += '<h4>' + esc(m.label) + 'の推移' + (est ? '（推計値・紫破線）' : '') + '</h4>' + sp;
    if (pool) {
      var hs = histogram(pool, own, { unit: m.unit, dec: m.dec });
      if (hs) h += '<h4>' + esc(m.label) + 'の' + esc(poolLabel) + '</h4>' + hs;
    }
    return h;
  }

  function medicalGraph() {
    // medical.html 本体はIIFE内で状態を持つため、操作UI（指標・年・地域セレクト）と
    // データグローバル（window.MEDICAL_*）から表示中指標・地域を復元して描く。
    var metricSel = document.getElementById('medMetric');
    var yearSel = document.getElementById('medYear');
    var muniSel = document.getElementById('medMuni');
    if (!metricSel || !yearSel || !muniSel || !metricSel.value) return '';
    var metricKey = metricSel.value;
    var yi = parseInt(yearSel.value, 10);
    var parts = String(muniSel.value || '').split(':');
    var region = { level: parts[0], code: parts[1] || '' };
    if (!region.level) return '';
    var data = null;
    Object.keys(window).forEach(function (k) {
      if (data || !/^MEDICAL_/.test(k)) return;
      var d = window[k];
      if (!d || !d.metrics || !d.years || !d.metrics[metricKey]) return;
      var store = d[region.level];
      if ((store && store[region.code]) ||
          (d.vals && d.regions && d.regions.indexOf(region.level + ':' + region.code) >= 0) ||
          region.level === 'nat') data = d;
    });
    if (!data) return '';
    if (!(yi >= 0 && yi < data.years.length)) yi = data.years.length - 1;
    var m = data.metrics[metricKey];
    function valOf(reg, i) {
      if (data.vals) {
        var key = reg.level === 'nat' ? 'nat' : reg.level + ':' + reg.code;
        var idx = data.regions ? data.regions.indexOf(key) : -1;
        if (idx < 0 || !data.vals[metricKey]) return null;
        var arr = data.vals[metricKey][idx];
        if (!arr) return null;
        return arr[i] === undefined ? null : arr[i];
      }
      var e = data[reg.level] && data[reg.level][reg.code];
      if (!e || !e.s || !e.s[metricKey]) return null;
      var v = e.s[metricKey][i];
      return v === undefined ? null : v;
    }
    function displayVal(reg, i) {
      if (m.level === 'pref' && (reg.level === 'muni' || reg.level === 'area' || reg.level === 'city')) {
        if (reg.level === 'city') {
          var own = valOf(reg, i);
          if (own != null) return own;
        }
        var ent = data[reg.level] && data[reg.level][reg.code];
        if (!ent) return null;
        return valOf({ level: 'pref', code: ent.pref }, i);
      }
      if (m.level === 'area' && reg.level === 'muni' && data.muniArea && data.muniArea[i]) {
        var ac = data.muniArea[i][reg.code];
        if (ac) return valOf({ level: 'area', code: ac }, i);
      }
      return valOf(reg, i);
    }
    var series = data.years.map(function (_, i) { return displayVal(region, i); });
    var own = series[yi];
    var pool = null, poolLabel = '';
    var store = data[region.level];
    if (store && region.level !== 'nat') {
      var myPref = null;
      if (region.level === 'muni' && data.muni[region.code]) myPref = data.muni[region.code].pref;
      pool = Object.keys(store).filter(function (c) {
        return !myPref || (store[c] && store[c].pref === myPref);
      }).map(function (c) { return valOf({ level: region.level, code: c }, yi); });
      poolLabel = (myPref ? '県内分布' : '全国分布') + '（' + data.years[yi] + '年）';
    }
    var est = /推計/.test(m.label || '') || m.tag === 3;
    var h = '';
    var sp = sparkline(data.years, series, { unit: m.unit, dec: m.dec, estimate: est });
    if (sp) h += '<h4>' + esc(m.label) + 'の推移' + (est ? '（推計値・紫破線）' : '') + '</h4>' + sp;
    if (pool) {
      var hs = histogram(pool, own, { unit: m.unit, dec: m.dec });
      if (hs) h += '<h4>' + esc(m.label) + 'の' + esc(poolLabel) + '</h4>' + hs;
    }
    return h;
  }

  // 構成比の横棒（同じ分母の内訳だけ。分母の違う割合・率を大きい順に並べない）
  // 「部門別構成比・産業／業務他／家庭」のように、構成比の前置きが同じ行だけを
  // 1つの内訳としてグラフ化する。自給率・域外依存率・構成比のように分母が
  // 違う指標同士は表のままにし、棒グラフでは比べない。
  function shareBars(rows) {
    var groups = {}, order = [];
    rows.forEach(function (r) {
      var m = r.label.match(/^(.+?構成比)[・:：\s]*(.*)$/);
      if (!m) return;
      if (/増減|変化|前年|伸び/.test(r.label)) return;
      var mm = r.valueText.replace(/,/g, '').match(/-?\d+(?:\.\d+)?\s*%/);
      if (!mm) return;
      var v = parseFloat(mm[0]);
      if (!isFinite(v) || v < 0 || v > 100) return;
      var key = m[1];
      if (!groups[key]) { groups[key] = []; order.push(key); }
      groups[key].push({ label: (m[2] || r.label).replace(/\s*[12]次(データ)?\s*$/, ''), v: v });
    });
    var h = '';
    order.forEach(function (key) {
      var items = groups[key];
      if (items.length < 2) return;
      var sum = items.reduce(function (a, it) { return a + it.v; }, 0);
      h += '<h4>' + esc(key) + 'の内訳（同じ分母・合計' + sum.toFixed(1) + '%）</h4>';
      items.forEach(function (it) {
        h += '<div class="rpShareRow"><span class="rpShareLab" title="' + esc(it.label) + '">' + esc(it.label) + '</span>' +
          '<span class="rpShareBarWrap"><span class="rpShareBar" style="display:block;width:' + Math.min(100, it.v).toFixed(1) + '%"></span></span>' +
          '<span class="rpShareVal">' + it.v.toFixed(1) + '%</span></div>';
      });
      h += '<p class="rpNote">同じ分母の構成比だけを図示しています（分母の違う割合・率は表で確認してください）。</p>';
    });
    return h;
  }


  // 年齢3区分・男女構成の横棒（パネル内の実数から。分母は構成要素の合計）
  function compositionBars(rows) {
    function num(r) {
      var mm = r.valueText.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
      return mm ? parseFloat(mm[0]) : null;
    }
    function find(re, exclude) {
      for (var i = 0; i < rows.length; i++) {
        if (re.test(rows[i].label) && !(exclude && exclude.test(rows[i].label))) {
          var v = num(rows[i]);
          if (v != null && v >= 0) return { label: rows[i].label.replace(/\s*[12]次(データ)?\s*$/, ''), v: v };
        }
      }
      return null;
    }
    var sets = [
      { title: '年齢3区分の構成', items: [find(/年少人口/, /割合|率|指数/), find(/生産年齢人口/, /割合|率|指数/), find(/老年人口/, /割合|率|指数/)] },
      { title: '男女構成', items: [find(/^(男|男性)(人口)?$/), find(/^(女|女性)(人口)?$/)] }
    ];
    var h = '';
    sets.forEach(function (set) {
      if (set.items.some(function (it) { return !it; })) return;
      var sum = set.items.reduce(function (a, it) { return a + it.v; }, 0);
      if (!(sum > 0)) return;
      h += '<h4>' + esc(set.title) + '</h4>';
      set.items.forEach(function (it) {
        var pct = it.v / sum * 100;
        h += '<div class="rpShareRow"><span class="rpShareLab" title="' + esc(it.label) + '">' + esc(it.label) + '</span>' +
          '<span class="rpShareBarWrap"><span class="rpShareBar" style="display:block;width:' + pct.toFixed(1) + '%"></span></span>' +
          '<span class="rpShareVal">' + pct.toFixed(1) + '%</span></div>';
      });
      h += '<p class="rpNote">パネル内の実数から算出（分母は構成要素の合計' + esc(fmtNum(sum, 0)) + '。年齢不詳等は含まない場合がある）。</p>';
    });
    return h;
  }

  // ---------- パネル後処理 ----------
  var CHUNK = 200;
  var state = { q: '', tag: 'all', hasVal: false };

  function rowInfo(tr, groupLabel) {
    var k = tr.querySelector('td.k') || tr.cells[0];
    var label = k ? k.textContent.trim() : '';
    var valCell = tr.cells.length > 1 ? tr.cells[tr.cells.length - 1] : null;
    var valueText = valCell ? valCell.textContent.trim() : '';
    var tag = null;
    if (tr.querySelector('.dtag.t3') || /推計値/.test(label)) tag = 'est';
    else if (tr.querySelector('.dtag.t1') || /(^|\s)1次/.test(label)) tag = '1';
    else if (tr.querySelector('.dtag.t2') || /(^|\s)2次/.test(label)) tag = '2';
    else if (groupLabel) {
      // census等、行にタグチップが無くグループ名に（2次）/（推計）とある形式
      if (/推計/.test(groupLabel)) tag = 'est';
      else if (/2次/.test(groupLabel)) tag = '2';
      else tag = '1';
    }
    var hasVal = /\d/.test(valueText) && !/^(―|-|—|データなし|対象外|秘匿)/.test(valueText);
    return { tr: tr, label: label, valueText: valueText, tag: tag, hasVal: hasVal, normLabel: norm(label) };
  }

  function enhance(panel) {
    if (!panel || panel.querySelector('.rpBar')) return;
    state = { q: '', tag: 'all', hasVal: false };
    var tables = Array.prototype.slice.call(panel.querySelectorAll('table'));
    if (!tables.length) return;

    // セクション収集
    var sections = []; // {head: element, rows: [rowInfo], extra: [elements], open: bool, shown: number}
    var allRows = [];
    tables.forEach(function (table) {
      var cur = null;
      Array.prototype.slice.call(table.rows).forEach(function (tr) {
        if (tr.classList.contains('grpHead')) {
          cur = { head: tr, rows: [], extra: [], open: true, shown: CHUNK, kind: 'grp', label: tr.textContent.trim() };
          sections.push(cur);
          return;
        }
        if (tr.querySelector('th')) return;
        if (!tr.querySelector('td.k')) { if (cur) cur.extra.push(tr); return; }
        var info = rowInfo(tr, cur ? cur.label : null);
        allRows.push(info);
        if (cur) cur.rows.push(info);
      });
    });
    // grpHeadの無い表（産業別内訳など）をh3セクションとして追加収集
    if (sections.length) {
      var covered = new Set();
      sections.forEach(function (sec) { sec.rows.forEach(function (r) { covered.add(r.tr); }); });
      Array.prototype.slice.call(panel.querySelectorAll('h3')).forEach(function (h3) {
        var els = [], n = h3.nextElementSibling;
        while (n && n.tagName !== 'H3' && n.tagName !== 'H2') { els.push(n); n = n.nextElementSibling; }
        var rows = [];
        els.forEach(function (el) {
          if (el.tagName === 'TABLE') {
            Array.prototype.slice.call(el.rows).forEach(function (tr) {
              if (tr.querySelector('td.k') && !covered.has(tr)) rows.push(rowInfo(tr, h3.textContent.trim()));
            });
          }
        });
        if (rows.length) {
          sections.push({ head: h3, rows: rows, extra: els, open: true, shown: CHUNK, kind: 'h3' });
          rows.forEach(function (r) { if (allRows.indexOf(r) < 0) allRows.push(r); });
        }
      });
    }
    // h3見出しセクション（grpHeadの無い表用。medical等）
    if (!sections.length) {
      Array.prototype.slice.call(panel.querySelectorAll('h3')).forEach(function (h3) {
        var els = [], n = h3.nextElementSibling;
        while (n && n.tagName !== 'H3' && n.tagName !== 'H2') { els.push(n); n = n.nextElementSibling; }
        var rows = [];
        els.forEach(function (el) {
          if (el.tagName === 'TABLE') {
            Array.prototype.slice.call(el.rows).forEach(function (tr) {
              if (tr.querySelector('td.k')) rows.push(rowInfo(tr, h3.textContent.trim()));
            });
          }
        });
        if (rows.length) sections.push({ head: h3, rows: rows, extra: els, open: true, shown: CHUNK, kind: 'h3' });
      });
      allRows = [];
      sections.forEach(function (s) { allRows = allRows.concat(s.rows); });
    }
    if (allRows.length < 12) {
      // 指標が少ないパネルはグラフだけ足す（ツールバー不要）
      insertGraph(panel, allRows);
      return;
    }

    // 初期開閉: 指標が多い時は最初のセクションと選択中指標のあるセクションだけ開く
    var collapseInit = allRows.length > 80 && sections.length > 1;
    sections.forEach(function (s, i) {
      var hasSel = s.rows.some(function (r) { return r.tr.classList.contains('sel'); });
      s.open = !collapseInit || i === 0 || hasSel;
    });

    // ツールバー
    var bar = document.createElement('div');
    bar.className = 'rpBar';
    bar.innerHTML =
      '<div class="rpRow"><input type="search" class="rpSearch" placeholder="指標名で絞り込み（例：構成比、病床）" aria-label="指標名で絞り込み">' +
      '<span class="rpCount"></span></div>' +
      '<div class="rpRow">' +
      '<button type="button" class="rpBtn rpTag on" data-tag="all">全て</button>' +
      '<button type="button" class="rpBtn rpTag t1" data-tag="1">1次</button>' +
      '<button type="button" class="rpBtn rpTag t2" data-tag="2">2次</button>' +
      '<button type="button" class="rpBtn rpTag t3" data-tag="est">推計</button>' +
      '<button type="button" class="rpBtn rpHasVal">値ありのみ</button>' +
      '<span style="flex:1"></span>' +
      '<button type="button" class="rpBtn rpOpenAll">全て開く</button>' +
      '<button type="button" class="rpBtn rpCloseAll">全て閉じる</button>' +
      '</div>';
    var h2 = panel.querySelector('h2');
    if (h2 && h2.parentNode === panel) {
      var anchor = h2.nextElementSibling;
      // sub行の後に入れる
      if (anchor && anchor.classList && anchor.classList.contains('sub')) anchor = anchor.nextElementSibling;
      panel.insertBefore(bar, anchor);
    } else {
      panel.insertBefore(bar, panel.firstChild);
    }

    // セクション見出しの装飾と開閉
    sections.forEach(function (s) {
      var headCell = s.kind === 'grp' ? s.head.cells[0] : s.head;
      if (headCell && !headCell.querySelector('.rpArrow')) {
        var arrow = document.createElement('span');
        arrow.className = 'rpArrow';
        headCell.insertBefore(arrow, headCell.firstChild);
        var cnt = document.createElement('span');
        cnt.className = 'rpSecCount';
        cnt.textContent = s.rows.length + '指標';
        headCell.appendChild(cnt);
      }
      if (s.kind === 'h3') s.head.classList.add('rpHead');
      s.head.addEventListener('click', function () { s.open = !s.open; apply(); });
      // 段階表示ボタン行（grp形式のみ。h3形式は表ごと隠す）
      if (s.kind === 'grp' && s.rows.length > CHUNK) {
        var moreTr = document.createElement('tr');
        moreTr.className = 'rpMore';
        var td = document.createElement('td');
        td.colSpan = 2;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          s.shown += CHUNK;
          apply();
        });
        td.appendChild(btn);
        moreTr.appendChild(td);
        var lastTr = s.rows[s.rows.length - 1].tr;
        lastTr.parentNode.insertBefore(moreTr, lastTr.nextSibling);
        s.moreTr = moreTr;
        s.moreBtn = btn;
      }
    });

    var inSection = new Set();
    sections.forEach(function (s) { s.rows.forEach(function (r) { inSection.add(r); }); });
    var countEl = bar.querySelector('.rpCount');
    function match(r) {
      if (state.tag !== 'all' && r.tag !== state.tag) return false;
      if (state.hasVal && !r.hasVal) return false;
      if (state.q && r.normLabel.indexOf(state.q) < 0) return false;
      return true;
    }
    function filtering() { return state.q !== '' || state.tag !== 'all' || state.hasVal; }

    function apply() {
      var visible = 0;
      sections.forEach(function (s) {
        var matched = s.rows.filter(match);
        var showSection = matched.length > 0;
        var open = filtering() ? showSection : s.open;
        // 見出し
        s.head.style.display = showSection ? '' : 'none';
        var arrow = s.head.querySelector('.rpArrow');
        if (arrow) arrow.textContent = open ? '▾' : '▸';
        if (s.kind === 'h3') {
          s.extra.forEach(function (el) { el.style.display = (showSection && open) ? '' : 'none'; });
        }
        var limit = filtering() ? 1000 : s.shown;
        var shownCount = 0;
        s.rows.forEach(function (r) {
          var show = showSection && open && match(r) && shownCount < limit;
          if (show) { shownCount++; visible++; }
          r.tr.style.display = show ? '' : 'none';
        });
        s.extra.forEach(function (tr) {
          if (tr.tagName === 'TR') tr.style.display = (showSection && open && !filtering()) ? '' : 'none';
        });
        if (s.moreTr) {
          var rest = matched.length - shownCount;
          var showMore = showSection && open && rest > 0;
          s.moreTr.style.display = showMore ? '' : 'none';
          if (showMore) s.moreBtn.textContent = 'さらに表示（残り' + rest + '指標）';
        }
      });
      // セクション外の指標行
      allRows.forEach(function (r) {
        if (inSection.has(r)) return;
        var show = match(r);
        r.tr.style.display = show ? '' : 'none';
        if (show) visible++;
      });
      countEl.textContent = visible + '／' + allRows.length + '指標を表示';
    }

    var search = bar.querySelector('.rpSearch');
    var timer = null;
    search.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { state.q = norm(search.value); apply(); }, 150);
    });
    bar.querySelectorAll('.rpTag').forEach(function (b) {
      b.addEventListener('click', function () {
        state.tag = b.dataset.tag;
        bar.querySelectorAll('.rpTag').forEach(function (x) { x.classList.toggle('on', x === b); });
        apply();
      });
    });
    var hv = bar.querySelector('.rpHasVal');
    hv.addEventListener('click', function () {
      state.hasVal = !state.hasVal;
      hv.classList.toggle('on', state.hasVal);
      apply();
    });
    bar.querySelector('.rpOpenAll').addEventListener('click', function () {
      sections.forEach(function (s) { s.open = true; }); apply();
    });
    bar.querySelector('.rpCloseAll').addEventListener('click', function () {
      sections.forEach(function (s) { s.open = false; }); apply();
    });

    insertGraph(panel, allRows, bar);
    apply();
  }

  function insertGraph(panel, rows, afterEl) {
    if (panel.querySelector('.rpGraph')) return;
    var h = '';
    try { h += templateGraph(); } catch (e) { /* ページ側APIが無い/未読込なら無視 */ }
    if (!h) { try { h += medicalGraph(); } catch (e) { /* 同上 */ } }
    try { h += shareBars(rows || []); } catch (e) { /* 同上 */ }
    try { h += compositionBars(rows || []); } catch (e) { /* 同上 */ }
    if (!h) return;
    var det = document.createElement('details');
    det.className = 'rpGraph';
    det.open = true;
    det.innerHTML = '<summary>グラフ（選択中の自治体）</summary>' + h;
    if (afterEl && afterEl.parentNode === panel) panel.insertBefore(det, afterEl.nextSibling);
    else {
      var h2 = panel.querySelector('h2');
      if (h2 && h2.parentNode === panel) {
        var anchor = h2.nextElementSibling;
        if (anchor && anchor.classList && anchor.classList.contains('sub')) anchor = anchor.nextElementSibling;
        panel.insertBefore(det, anchor);
      } else panel.insertBefore(det, panel.firstChild);
    }
  }

  function init() {
    var panel = document.getElementById('panel');
    if (!panel) return;
    if (!document.getElementById('rpUiStyle')) {
      var st = document.createElement('style');
      st.id = 'rpUiStyle';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    var pending = false;
    function schedule() {
      if (pending) return;
      pending = true;
      setTimeout(function () {
        pending = false;
        try { enhance(panel); } catch (e) { /* 後処理失敗で本体を壊さない */ }
      }, 60);
    }
    new MutationObserver(schedule).observe(panel, { childList: true, subtree: false });
    schedule();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
