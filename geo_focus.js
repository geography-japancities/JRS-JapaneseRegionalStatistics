/* フォーカス機能 共通土台 (2026-12-19 focus v1219f / 2026-12-20 focus v1220m 母数連動API追加)
   設計書: work/focus_design_20261219/focus_design_20261219.md
   ユーザー決定: Q1=C(標準8地方+細分プリセット) Q7=B(外は薄く背景) Q8=A(範囲外選択は解除)
   他は推奨通り: 色スケール切替(既定範囲内)/session保持/URLパラメータ/名前付きプリセット/
   隣県は橋・トンネル含む/シェア範囲内+LQ全国基準/ページ種別ごと/ホーム3種完結。
   原則: 値そのものは不変。対象外・欠測は0埋めせず母数nに数えない。右左タブ不変。 */
(function () {
  'use strict';
  if (window.GeoFocus) return;

  var PREFS = [
    ['01','北海道','北海道'],['02','青森県','東北'],['03','岩手県','東北'],['04','宮城県','東北'],
    ['05','秋田県','東北'],['06','山形県','東北'],['07','福島県','東北'],
    ['08','茨城県','関東'],['09','栃木県','関東'],['10','群馬県','関東'],['11','埼玉県','関東'],
    ['12','千葉県','関東'],['13','東京都','関東'],['14','神奈川県','関東'],
    ['15','新潟県','中部'],['16','富山県','中部'],['17','石川県','中部'],['18','福井県','中部'],
    ['19','山梨県','中部'],['20','長野県','中部'],['21','岐阜県','中部'],['22','静岡県','中部'],
    ['23','愛知県','中部'],['24','三重県','近畿'],
    ['25','滋賀県','近畿'],['26','京都府','近畿'],['27','大阪府','近畿'],['28','兵庫県','近畿'],
    ['29','奈良県','近畿'],['30','和歌山県','近畿'],
    ['31','鳥取県','中国'],['32','島根県','中国'],['33','岡山県','中国'],['34','広島県','中国'],['35','山口県','中国'],
    ['36','徳島県','四国'],['37','香川県','四国'],['38','愛媛県','四国'],['39','高知県','四国'],
    ['40','福岡県','九州・沖縄'],['41','佐賀県','九州・沖縄'],['42','長崎県','九州・沖縄'],['43','熊本県','九州・沖縄'],
    ['44','大分県','九州・沖縄'],['45','宮崎県','九州・沖縄'],['46','鹿児島県','九州・沖縄'],['47','沖縄県','九州・沖縄']
  ];
  var PREF_NAME = {}, PREF_REGION = {};
  PREFS.forEach(function (p) { PREF_NAME[p[0]] = p[1]; PREF_REGION[p[0]] = p[2]; });
  var NAME2CODE = {}; PREFS.forEach(function (p) { NAME2CODE[p[1]] = p[0]; });

  /* 地方プリセット (Q1=C): 標準8地方 + 主要細分。構成県を常時明記する */
  var REGIONS = [
    { id: 'hokkaido', name: '北海道', def: '標準8地方区分', prefs: ['01'] },
    { id: 'tohoku', name: '東北', def: '標準8地方区分', prefs: ['02','03','04','05','06','07'] },
    { id: 'kanto', name: '関東', def: '標準8地方区分', prefs: ['08','09','10','11','12','13','14'] },
    { id: 'chubu', name: '中部', def: '標準8地方区分', prefs: ['15','16','17','18','19','20','21','22','23'] },
    { id: 'kinki', name: '近畿', def: '標準8地方区分', prefs: ['25','26','27','28','29','30'] },
    { id: 'chugoku', name: '中国', def: '標準8地方区分', prefs: ['31','32','33','34','35'] },
    { id: 'shikoku', name: '四国', def: '標準8地方区分', prefs: ['36','37','38','39'] },
    { id: 'kyushu_okinawa', name: '九州・沖縄', def: '標準8地方区分', prefs: ['40','41','42','43','44','45','46','47'] },
    { id: 'kitatohoku', name: '北東北', def: '細分プリセット', prefs: ['02','03','05'] },
    { id: 'minamitohoku', name: '南東北', def: '細分プリセット', prefs: ['04','06','07'] },
    { id: 'kitakanto', name: '北関東', def: '細分プリセット', prefs: ['08','09','10'] },
    { id: 'minamikanto', name: '南関東', def: '細分プリセット', prefs: ['11','12','13','14'] },
    { id: 'hokuriku', name: '北陸', def: '細分プリセット（新潟県を含む）', prefs: ['15','16','17','18'] },
    { id: 'koshinetsu', name: '甲信越', def: '細分プリセット', prefs: ['15','19','20'] },
    { id: 'tokai', name: '東海', def: '細分プリセット（三重県を含む）', prefs: ['21','22','23','24'] },
    { id: 'keihanshin', name: '京阪神', def: '細分プリセット', prefs: ['26','27','28'] },
    { id: 'sanin', name: '山陰', def: '細分プリセット', prefs: ['31','32'] },
    { id: 'sanyo', name: '山陽', def: '細分プリセット', prefs: ['33','34','35'] },
    { id: 'minamikyushu', name: '南九州', def: '細分プリセット', prefs: ['43','44','45','46'] },
    { id: 'okinawa', name: '沖縄', def: '細分プリセット（単独）', prefs: ['47'] }
  ];
  /* 三重県は標準8では近畿だが東海プリセットにも入るため、標準8の近畿に 24 を含める */
  REGIONS[4].prefs = ['24','25','26','27','28','29','30'];

  /* 隣接表 (Q6=B: 陸上隣接+橋・トンネル・海峡接続)。沖縄県は隣県なし。
     青森-北海道(青函トンネル), 山口-福岡(関門), 岡山-香川(瀬戸大橋),
     広島-愛媛(しまなみ海道), 兵庫-徳島(大鳴門橋), 静岡-神奈川は陸上隣接なしのため含めない。
     東京-千葉/神奈川/埼玉/山梨は陸上隣接。 */
  var ADJ = {
    '01':['02'],'02':['01','03','05'],'03':['02','04','05'],'04':['03','05','06','07'],
    '05':['02','03','04','06'],'06':['04','05','07','15'],'07':['04','06','08','09','15'],
    '08':['07','09','11','12'],'09':['07','08','10','11'],'10':['09','11','15','20'],
    '11':['08','09','10','12','13','19','20'],'12':['08','11','13'],'13':['11','12','14','19'],
    '14':['13','19','22'],'15':['06','07','10','16','20'],'16':['15','17','20','21'],
    '17':['16','18','21'],'18':['17','21','25','26'],'19':['11','13','14','20','22'],
    '20':['10','11','15','16','19','21','22','23'],'21':['16','17','18','20','23','24','25'],
    '22':['14','19','20','23'],'23':['20','21','22','24'],'24':['21','23','25','26','29','30'],
    '25':['18','21','24','26'],'26':['18','24','25','27','28','29'],'27':['26','28','29','30'],
    '28':['26','27','31','33','36'],'29':['24','26','27','30'],'30':['24','27','29'],
    '31':['28','32','33'],'32':['31','34','35'],'33':['28','31','34','37'],
    '34':['32','33','35','38'],'35':['32','34','40'],'36':['28','37','38','39'],
    '37':['33','36','38'],'38':['34','36','37','39'],'39':['36','38'],
    '40':['35','41','43','44'],'41':['40','42','43'],'42':['41','43'],
    '43':['40','41','42','44','45','46'],'44':['40','43','45'],'45':['43','44','46'],
    '46':['43','45'],'47':[]
  };

  var KEY = 'geo_focus', PRESET_KEY = 'geo_focus_presets', OLD_KEY = 'geo_pref_focus';
  var state = { v: 1, type: 'none', prefs: [], regionId: null, regionName: null, regionDef: null, customName: null, scale: 'focus' };

  function validPrefs(list) {
    var seen = {}, out = [];
    (list || []).forEach(function (c) { c = String(c); if (PREF_NAME[c] && !seen[c]) { seen[c] = 1; out.push(c); } });
    return out.sort();
  }
  function normalize(s) {
    s = s || {};
    var prefs = validPrefs(s.prefs);
    var type = s.type;
    if (!prefs.length || prefs.length >= 47) type = 'none';
    if (type === 'pref') prefs = prefs.slice(0, 1);
    if (['pref','region','custom'].indexOf(type) < 0) type = 'none';
    if (type === 'none') prefs = [];
    return { v: 1, type: type, prefs: prefs,
      regionId: type === 'region' ? (s.regionId || null) : null,
      regionName: type === 'region' ? (s.regionName || null) : null,
      regionDef: type === 'region' ? (s.regionDef || null) : null,
      customName: type === 'custom' ? (s.customName || null) : null,
      scale: s.scale === 'national' ? 'national' : 'focus' };
  }
  function parseUrl() {
    try {
      var m = location.search.match(/[?&]focus=([^&]+)/);
      if (!m) return null;
      var v = decodeURIComponent(m[1]);
      if (v === 'none') return normalize({ type: 'none' });
      var p = v.split(':');
      if (p[0] === 'pref' && PREF_NAME[p[1]]) return normalize({ type: 'pref', prefs: [p[1]] });
      if (p[0] === 'region') {
        var r = REGIONS.filter(function (x) { return x.id === p[1]; })[0];
        if (r) return normalize({ type: 'region', prefs: r.prefs, regionId: r.id, regionName: r.name, regionDef: r.def });
      }
      if (p[0] === 'custom') return normalize({ type: 'custom', prefs: (p[1] || '').split(',') });
    } catch (e) {}
    return null;
  }
  function load() {
    var fromUrl = parseUrl();
    if (fromUrl) { state = fromUrl; save(false); return 'url'; }
    try {
      var raw = sessionStorage.getItem(KEY);
      if (raw) { state = normalize(JSON.parse(raw)); return 'session'; }
    } catch (e) {}
    try { /* 旧 geo_pref_focus から移行 */
      var old = localStorage.getItem(OLD_KEY);
      if (old && PREF_NAME[old]) { state = normalize({ type: 'pref', prefs: [old] }); save(false); return 'migrated'; }
    } catch (e) {}
    state = normalize({});
    return 'none';
  }
  function save(notify) {
    try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    try {
      if (state.type === 'pref') localStorage.setItem(OLD_KEY, state.prefs[0]);
      else localStorage.removeItem(OLD_KEY);
    } catch (e) {}
    updateUrl();
    renderBar();
    applyMap(true);
    if (notify !== false) {
      try { document.dispatchEvent(new CustomEvent('geo-focus-change', { detail: getState() })); } catch (e) {}
    }
  }
  function updateUrl() {
    try {
      if (!window.history || !history.replaceState) return;
      var u = new URL(location.href);
      if (state.type === 'none') u.searchParams.delete('focus');
      else if (state.type === 'pref') u.searchParams.set('focus', 'pref:' + state.prefs[0]);
      else if (state.type === 'region' && state.regionId) u.searchParams.set('focus', 'region:' + state.regionId);
      else u.searchParams.set('focus', 'custom:' + state.prefs.join(','));
      history.replaceState(null, '', u.toString());
    } catch (e) {}
  }
  function getState() { return JSON.parse(JSON.stringify(state)); }
  function isActive() { return state.type !== 'none' && state.prefs.length > 0; }
  function inFocus(code) {
    if (!isActive()) return true;
    if (code == null) return false;
    var c = String(code);
    var pc = /^\d{2}/.test(c) ? c.slice(0, 2) : NAME2CODE[c];
    return !!pc && state.prefs.indexOf(pc) >= 0;
  }
  function label() {
    if (!isActive()) return '全国';
    if (state.type === 'pref') return PREF_NAME[state.prefs[0]];
    if (state.type === 'region') return state.regionName + '（' + (state.regionDef || '地方区分') + '・' + state.prefs.length + '県）';
    return (state.customName ? 'カスタム「' + state.customName + '」' : 'カスタム') +
      '（' + state.prefs.map(function (c) { return PREF_NAME[c]; }).join('・') + '）';
  }
  function motherLabel(n, unit) {
    if (!isActive()) return '母数：全国' + (n != null ? '（n=' + n.toLocaleString('ja-JP') + (unit || '') + '）' : '');
    return '母数：' + label() + (n != null ? '（n=' + n.toLocaleString('ja-JP') + (unit || '') + '）' : '');
  }
  function setFocus(s) { state = normalize(Object.assign({}, s, { scale: state.scale })); save(true); }
  function clear() { state = normalize({ scale: state.scale }); save(true); }
  function setScale(mode) { state.scale = mode === 'national' ? 'national' : 'focus'; save(true); }

  /* ---- 母数計算ヘルパー: 欠測(null/undefined/NaN)は数えない ---- */
  function clean(values) { return (values || []).filter(function (v) { return v != null && isFinite(v); }); }
  function stats(values) {
    var vs = clean(values).slice().sort(function (a, b) { return a - b; });
    if (!vs.length) return { n: 0, mean: null, median: null, sd: null, min: null, max: null, q1: null, q3: null };
    var sum = vs.reduce(function (a, b) { return a + b; }, 0), mean = sum / vs.length;
    var varr = vs.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / vs.length;
    function q(p) { var i = (vs.length - 1) * p, lo = Math.floor(i); return vs[lo] + (vs[Math.min(lo + 1, vs.length - 1)] - vs[lo]) * (i - lo); }
    return { n: vs.length, mean: mean, median: q(0.5), sd: Math.sqrt(varr), min: vs[0], max: vs[vs.length - 1], q1: q(0.25), q3: q(0.75) };
  }
  /* 競技順位 (同順位は同順位、次を飛ばす)。desc=true で大きい方が上位 */
  function rankOf(values, v, desc) {
    var vs = clean(values);
    if (v == null || !isFinite(v) || !vs.length) return { rank: null, n: vs.length };
    var better = vs.filter(function (x) { return desc === false ? x < v : x > v; }).length;
    return { rank: better + 1, n: vs.length };
  }
  function deviation(values, v) {
    var s = stats(values);
    if (s.n < 10 || !s.sd || v == null || !isFinite(v)) return null; /* n<10 は非表示 */
    return 50 + 10 * (v - s.mean) / s.sd;
  }
  /* シェア (Q9): 範囲内シェアを主、全国シェア併記用に両方返す */
  function share(part, focusTotal, nationalTotal) {
    return {
      focus: (part != null && focusTotal) ? part / focusTotal : null,
      national: (part != null && nationalTotal) ? part / nationalTotal : null
    };
  }
  /* ---- 母数連動API (2026-12-20, focus v1220m) ----
     ページ側は表示中指標の [code, value] ペアを setMother() で登録する。
     欠測(null/undefined/NaN)は母数nに数えない(0埋めなし)。
     色スケール母数は inScale(code) で絞る(既定=範囲内、全国切替可)。
     固定境界スケールのページは fixed:true で「色境界は固定」と明記する。 */
  var motherInfo = null;
  function scaleActive() { return isActive() && state.scale !== 'national'; }
  function inScale(code) { return !scaleActive() || inFocus(code); }
  function motherStats(pairs) {
    var nat = [], foc = [];
    (pairs || []).forEach(function (p) {
      if (!p || p[1] == null || !isFinite(p[1])) return;
      nat.push(p[1]);
      if (inFocus(p[0])) foc.push(p[1]);
    });
    return { nat: stats(nat), foc: stats(foc) };
  }
  function fmtMean(v, fmt) {
    if (v == null) return '―';
    return fmt ? fmt(v) : (Math.round(v * 100) / 100).toLocaleString('ja-JP');
  }
  function motherTextFor(pairs, unit, fmt, fixed) {
    if (!isActive()) return motherLabel(null);
    var ms = motherStats(pairs);
    var t = '母数：' + label() + '（n=' + ms.foc.n.toLocaleString('ja-JP') + '件／全国n=' +
      ms.nat.n.toLocaleString('ja-JP') + '件）';
    if (ms.foc.n > 0) t += '・平均 ' + fmtMean(ms.foc.mean, fmt) + (unit || '') +
      '（全国平均 ' + fmtMean(ms.nat.mean, fmt) + (unit || '') + '）';
    else t += '・範囲内に値のある自治体なし（全国平均 ' + fmtMean(ms.nat.mean, fmt) + (unit || '') + '）';
    t += fixed ? '／色境界：固定（母数は順位・平均のみ連動）'
      : '／色スケール：' + (state.scale === 'national' ? '全国' : '範囲内');
    return t;
  }
  function motherText() {
    if (!motherInfo) return motherLabel(null);
    return motherTextFor(motherInfo.pairs, motherInfo.unit, motherInfo.fmt, motherInfo.fixed);
  }
  function setMother(info) {
    motherInfo = info || null;
    var el = document.getElementById('geoFocusN');
    if (el) el.textContent = motherText();
  }
  function legendNote(pairs, unit, fmt, fixed) {
    if (!pairs && motherInfo){ pairs = motherInfo.pairs; unit = motherInfo.unit; fmt = motherInfo.fmt; fixed = motherInfo.fixed; }
    if (!pairs) return '';
    return isActive() ? '<span>' + esc(motherTextFor(pairs, unit, fmt, fixed)) + '</span>' : '';
  }
  /* フォーカス内順位+平均 (大きい方が上位。全国順位・全国平均の小注記併記用) */
  function focusRank(pairs, code) {
    var mine = null, nat = [], foc = [];
    (pairs || []).forEach(function (p) {
      if (!p || p[1] == null || !isFinite(p[1])) return;
      nat.push(p[1]);
      if (inFocus(p[0])) foc.push(p[1]);
      if (String(p[0]) === String(code)) mine = p[1];
    });
    if (mine == null) return null;
    var fr = rankOf(foc, mine, true), nr = rankOf(nat, mine, true);
    return { rank: fr.rank, n: fr.n, mean: stats(foc).mean,
             natRank: nr.rank, natN: nr.n, natMean: stats(nat).mean, v: mine };
  }
  function rankNoteText(pairs, code, unit, fmt) {
    if (!isActive()) return '';
    var r = focusRank(pairs, code);
    if (!r) return '';
    return 'フォーカス内順位（' + label() + '）：' + r.rank + '位／' + r.n +
      '（n=' + r.n.toLocaleString('ja-JP') + '）・範囲平均 ' + fmtMean(r.mean, fmt) + (unit || '') +
      '／全国 ' + r.natRank + '位／' + r.natN + '・全国平均 ' + fmtMean(r.natMean, fmt) + (unit || '');
  }
  /* 塊判定: 隣接グラフの連結成分 */
  function chunks(prefs) {
    var rest = validPrefs(prefs).slice(), out = [];
    while (rest.length) {
      var comp = [rest.shift()], queue = comp.slice();
      while (queue.length) {
        var cur = queue.shift();
        (ADJ[cur] || []).forEach(function (nb) {
          var i = rest.indexOf(nb);
          if (i >= 0) { rest.splice(i, 1); comp.push(nb); queue.push(nb); }
        });
      }
      out.push(comp.sort());
    }
    return out.sort(function (a, b) { return b.length - a.length; });
  }

  /* ---- プリセット (Q5: 名前付き複数、localStorage、上限20) ---- */
  function loadPresets() {
    try { return JSON.parse(localStorage.getItem(PRESET_KEY) || '[]'); } catch (e) { return []; }
  }
  function savePreset(name, prefs) {
    var list = loadPresets().filter(function (p) { return p.name !== name; });
    list.push({ name: name, prefs: validPrefs(prefs) });
    if (list.length > 20) list = list.slice(list.length - 20);
    try { localStorage.setItem(PRESET_KEY, JSON.stringify(list)); } catch (e) {}
    return list;
  }
  function deletePreset(name) {
    var list = loadPresets().filter(function (p) { return p.name !== name; });
    try { localStorage.setItem(PRESET_KEY, JSON.stringify(list)); } catch (e) {}
    return list;
  }

  /* ---- 地図への汎用適用 (Q7=B: 範囲外は薄く背景表示) ---- */
  var dimmed = new WeakMap(); /* sub -> {fillOpacity, opacity} 元値 */
  function featurePref(f) {
    var p = (f && f.properties) || {};
    var code = p.code != null ? String(p.code) : (p.muni_code != null ? String(p.muni_code) : (p.pref_code != null ? String(p.pref_code) : ''));
    if (/^\d{2}/.test(code)) return code.slice(0, 2);
    if (p.pref && NAME2CODE[p.pref]) return NAME2CODE[p.pref];
    if (p.pref_name && NAME2CODE[p.pref_name]) return NAME2CODE[p.pref_name];
    return null;
  }
  function collectGeoLayers(map) {
    var out = [];
    function walk(layer) {
      if (!layer) return;
      if (layer._subs && layer._features) out.push(layer);
      if (layer._children) layer._children.forEach(walk);
      else if (layer.eachLayer && !layer._subs) { try { layer.eachLayer(walk); } catch (e) {} }
    }
    try { map.eachLayer(walk); } catch (e) {}
    return out;
  }
  function boundsOfFeatures(feats) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    function walk(c) {
      if (typeof c[0] === 'number') {
        if (c[0] < b[0]) b[0] = c[0]; if (c[1] < b[1]) b[1] = c[1];
        if (c[0] > b[2]) b[2] = c[0]; if (c[1] > b[3]) b[3] = c[1];
      } else c.forEach(walk);
    }
    feats.forEach(function (f) { if (f.geometry && f.geometry.coordinates) walk(f.geometry.coordinates); });
    return isFinite(b[0]) ? b : null;
  }
  var lastFitKey = '';
  function applyMap(fit) {
    var map = window.map;
    if (!map || !map.eachLayer) return;
    var layers = collectGeoLayers(map);
    var focusFeats = [], mainCount = 0, focusCount = 0;
    layers.forEach(function (layer) {
      var coded = 0;
      layer._subs.forEach(function (sub) { if (featurePref(sub.feature)) coded++; });
      /* 自治体・都道府県コロプレスらしいレイヤーだけ対象 (区域・災害ポリゴン等は触らない) */
      if (coded < 40 || coded < layer._subs.length * 0.8) return;
      var inCount = 0;
      layer._subs.forEach(function (sub) {
        var pc = featurePref(sub.feature);
        var inside = !isActive() || state.prefs.indexOf(pc) >= 0;
        if (inside) inCount++;
        if (inside && isActive()) focusFeats.push(sub.feature);
        var was = dimmed.get(sub);
        if (!inside && !was) {
          dimmed.set(sub, { fillOpacity: sub.options.fillOpacity, opacity: sub.options.opacity });
          sub.setStyle({ fillOpacity: 0.06, opacity: 0.25 });
        } else if (inside && was) {
          sub.setStyle({ fillOpacity: was.fillOpacity, opacity: was.opacity });
          dimmed.delete(sub);
        }
      });
      if (layer._subs.length > mainCount) { mainCount = layer._subs.length; focusCount = inCount; }
    });
    var nEl = document.getElementById('geoFocusN');
    if (nEl && mainCount) nEl.textContent = motherLabel(isActive() ? focusCount : mainCount, '自治体・区域');
    if (fit && isActive() && focusFeats.length) {
      var key = state.type + ':' + state.prefs.join(',');
      if (key !== lastFitKey) {
        lastFitKey = key;
        fitToFeatures(map, focusFeats);
      }
    }
    if (!isActive()) lastFitKey = '';
  }
  function fitToFeatures(map, feats) {
    var b = boundsOfFeatures(feats);
    if (!b) return;
    try {
      if (map.fitBounds) map.fitBounds([[b[1], b[0]], [b[3], b[2]]], { padding: [24, 24] });
    } catch (e) {}
  }
  function fitChunk(prefs) {
    var map = window.map;
    if (!map) return;
    var feats = [];
    collectGeoLayers(map).forEach(function (layer) {
      layer._subs.forEach(function (sub) {
        if (prefs.indexOf(featurePref(sub.feature)) >= 0) feats.push(sub.feature);
      });
    });
    fitToFeatures(map, feats);
  }

  /* ---- UI: 状態バー + 選択シート ---- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function injectCss() {
    if (document.getElementById('geoFocusCss')) return;
    var st = document.createElement('style');
    st.id = 'geoFocusCss';
    st.textContent =
      '#geoFocusBar{position:relative;z-index:600;order:4;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:4px 10px;font-size:12.5px;background:#101d33;color:#cfe0f4;border-top:1px solid #1b2a44;flex:none}' +
      'html[data-theme="light"] #geoFocusBar{background:#e6ecf5;color:#16233a;border-top-color:#b9c9de}' +
      '#geoFocusBar button{background:#1d2f45;color:#cfe3f5;border:1px solid #3a5a80;border-radius:6px;padding:3px 10px;cursor:pointer;font-size:12px;white-space:nowrap}' +
      'html[data-theme="light"] #geoFocusBar button{background:#fff;color:#35507a;border-color:#8fb4d6}' +
      '#geoFocusBar .gfOn{font-weight:bold;color:#ffd94d}html[data-theme="light"] #geoFocusBar .gfOn{color:#b25e00}' +
      '#geoFocusSheet{position:fixed;inset:0;z-index:1400;background:rgba(0,0,0,.5);display:none}' +
      '#geoFocusSheet.open{display:block}' +
      '#geoFocusPanel{position:absolute;left:50%;top:4%;transform:translateX(-50%);width:min(680px,94vw);max-height:90vh;overflow:auto;background:#0d1626;color:#e8eef7;border:1px solid #35507a;border-radius:10px;padding:14px 16px;box-sizing:border-box}' +
      'html[data-theme="light"] #geoFocusPanel{background:#fff;color:#16233a;border-color:#8fb4d6}' +
      '#geoFocusPanel h2{font-size:16px;margin:0 30px 8px 0}' +
      '#geoFocusPanel .gfTabs{display:flex;gap:6px;margin:8px 0;flex-wrap:wrap}' +
      '#geoFocusPanel .gfTabs button,#geoFocusPanel .gfItem,#geoFocusPanel .gfAct{background:#1d2f45;color:#cfe3f5;border:1px solid #3a5a80;border-radius:6px;padding:6px 10px;cursor:pointer;font-size:13px}' +
      'html[data-theme="light"] #geoFocusPanel .gfTabs button,html[data-theme="light"] #geoFocusPanel .gfItem,html[data-theme="light"] #geoFocusPanel .gfAct{background:#eef3fa;color:#16233a;border-color:#8fb4d6}' +
      '#geoFocusPanel .gfTabs button.on{background:#2c4a7c;color:#fff;font-weight:bold}' +
      '#geoFocusPanel .gfGrid{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}' +
      '#geoFocusPanel .gfItem.on{background:#2c4a7c;color:#fff;font-weight:bold}' +
      '#geoFocusPanel input[type=search],#geoFocusPanel input[type=text]{padding:6px;border-radius:6px;border:1px solid #3a5a80;background:#0b1220;color:#e8eef7;font-size:14px}' +
      'html[data-theme="light"] #geoFocusPanel input{background:#fff;color:#16233a}' +
      '#geoFocusPanel .gfNote{font-size:12px;opacity:.85;line-height:1.6}' +
      '#geoFocusClose{position:absolute;top:8px;right:12px;background:none;border:none;color:inherit;font-size:20px;cursor:pointer}' +
      '@media(min-width:701px){#geoFocusBar.gfPad{padding-left:314px}}'+'@media(max-width:700px){#geoFocusPanel{top:auto;bottom:0;left:0;transform:none;width:100vw;max-height:92vh;border-radius:12px 12px 0 0}' +
      '#geoFocusBar button{min-height:36px}#geoFocusPanel .gfItem,#geoFocusPanel .gfTabs button{min-height:44px}}';
    document.head.appendChild(st);
  }
  var sheetMode = 'pref';
  var customSel = [];

  /* ---- 画面の画像保存・共有 (2026-12-21 share v1221s1) ---- */
  var _htiP = null;
  function ensureHtmlToImage() {
    if (window.htmlToImage) return Promise.resolve();
    if (_htiP) return _htiP;
    _htiP = new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = 'html-to-image.js?v=20261221s1';
      sc.onload = function () { res(); };
      sc.onerror = function () { rej(new Error('画像化の部品を読み込めませんでした')); };
      document.head.appendChild(sc);
    });
    return _htiP;
  }
  function captureNode() {
    return document.getElementById('main') || document.querySelector('main') || document.body;
  }
  function capturePng() {
    return ensureHtmlToImage().then(function () {
      return window.htmlToImage.toPng(captureNode(), {
        pixelRatio: 1,
        backgroundColor: document.documentElement.getAttribute('data-theme') === 'light' ? '#f4f6fa' : '#0b1220'
      });
    });
  }
  function fileName() {
    var page = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '');
    var d = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return 'geo_' + page + '_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) +
      '_' + pad(d.getHours()) + pad(d.getMinutes()) + '.png';
  }
  function downloadPng(dataUrl) {
    var a = document.createElement('a');
    a.href = dataUrl; a.download = fileName();
    document.body.appendChild(a); a.click(); a.remove();
  }
  function shareText() {
    return document.title + '\n' + location.href;
  }
  function saveImage(btn) {
    btn.disabled = true;
    capturePng().then(downloadPng).catch(function (e) {
      alert('画像保存に失敗しました: ' + e.message);
    }).then(function () { btn.disabled = false; });
  }
  function shareImage(btn) {
    btn.disabled = true;
    capturePng().then(function (dataUrl) {
      return fetch(dataUrl).then(function (r) { return r.blob(); }).then(function (blob) {
        var file = new File([blob], fileName(), { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          return navigator.share({ files: [file], title: document.title, text: shareText() });
        }
        downloadPng(dataUrl);
        var url = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText());
        window.open(url, '_blank', 'noopener');
        alert('画像を保存しました。開いた投稿画面に保存した画像を添付してください。');
      });
    }).catch(function (e) {
      if (e && e.name !== 'AbortError') alert('共有に失敗しました: ' + e.message);
    }).then(function () { btn.disabled = false; });
  }

  function renderBar() {
    var bar = document.getElementById('geoFocusBar');
    if (!bar) return;
    var html = '<span class="' + (isActive() ? 'gfOn' : '') + '">フォーカス：' + esc(label()) + '</span>' +
      '<span id="geoFocusN">' + esc(motherText()) + '</span>';
    if (isActive()) {
      html += '<button type="button" id="gfScaleBtn" title="色スケールの基準切替">色スケール：' +
        (state.scale === 'national' ? '全国' : '範囲内') + '</button>';
      if (state.type === 'pref') {
        var nb = ADJ[state.prefs[0]] || [];
        if (nb.length) html += '<span>隣県：' + nb.map(function (c) {
          return '<button type="button" class="gfNeighbor" data-pref="' + c + '">' + PREF_NAME[c] + '</button>';
        }).join(' ') + '</span>';
        else html += '<span>隣県なし（一覧から移動）</span>';
      }
      var ch = chunks(state.prefs);
      if (ch.length > 1 && ch.length < 4 && state.prefs.length < 15) {
        html += '<span>塊：' + ch.map(function (c, i) {
          return '<button type="button" class="gfChunk" data-i="' + i + '">' +
            c.map(function (x) { return PREF_NAME[x]; }).join('・') + '</button>';
        }).join(' ') + '</span>';
      } else if (ch.length >= 4 || state.prefs.length >= 15) {
        html += '<span>離れた塊が多いため全体表示</span>';
      }
      html += '<button type="button" id="gfClear">解除</button>';
    }
    html += '<button type="button" id="gfOpen">フォーカス変更</button>' +
      '<button type="button" id="gfSaveImg" title="今の画面をPNG画像で保存">画像保存</button>' +
      '<button type="button" id="gfShareImg" title="今の画面を画像で共有（X等）">共有</button>' +
      '<details class="geoVer"><summary>版</summary><span>focus v1220m / ui v1220p0 / share v1221s1</span></details>';
    bar.innerHTML = html;
    var open = document.getElementById('gfOpen');
    if (open) open.addEventListener('click', openSheet);
    var sv = document.getElementById('gfSaveImg');
    if (sv) sv.addEventListener('click', function () { saveImage(sv); });
    var sh = document.getElementById('gfShareImg');
    if (sh) sh.addEventListener('click', function () { shareImage(sh); });
    var clr = document.getElementById('gfClear');
    if (clr) clr.addEventListener('click', clear);
    var sc = document.getElementById('gfScaleBtn');
    if (sc) sc.addEventListener('click', function () { setScale(state.scale === 'national' ? 'focus' : 'national'); });
    bar.querySelectorAll('.gfNeighbor').forEach(function (b) {
      b.addEventListener('click', function () { setFocus({ type: 'pref', prefs: [b.getAttribute('data-pref')] }); });
    });
    bar.querySelectorAll('.gfChunk').forEach(function (b) {
      b.addEventListener('click', function () { fitChunk(chunks(state.prefs)[+b.getAttribute('data-i')]); });
    });
  }
  function sheetHtml() {
    var h = '<button id="geoFocusClose" aria-label="閉じる">×</button><h2>フォーカス</h2>' +
      '<p class="gfNote">表示範囲と統計の母数を絞ります。値そのものは変わりません。' +
      '対象外・欠測は0で埋めず母数に数えません。範囲外は薄く背景表示し、範囲外の自治体選択は解除されます。</p>' +
      '<div class="gfTabs">' +
      [['pref','都道府県単体'],['region','地方'],['custom','カスタム']].map(function (t) {
        return '<button type="button" class="gfMode' + (sheetMode === t[0] ? ' on' : '') + '" data-mode="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>';
    if (sheetMode === 'pref') {
      h += '<input type="search" id="gfSearch" placeholder="都道府県名で検索" style="width:100%;box-sizing:border-box">';
      var lastRegion = '';
      PREFS.forEach(function (p) {
        if (p[2] !== lastRegion) { lastRegion = p[2]; h += '<div class="gfNote" style="margin-top:8px">' + esc(lastRegion) + '</div><div class="gfGrid">'; }
        h += '<button type="button" class="gfItem gfPref' + (state.type === 'pref' && state.prefs[0] === p[0] ? ' on' : '') +
          '" data-pref="' + p[0] + '" data-name="' + esc(p[1]) + '">' + esc(p[1]) + '</button>';
        var next = PREFS[PREFS.indexOf(p) + 1];
        if (!next || next[2] !== lastRegion) h += '</div>';
      });
    } else if (sheetMode === 'region') {
      h += '<div class="gfGrid">' + REGIONS.map(function (r) {
        return '<button type="button" class="gfItem gfRegion' + (state.regionId === r.id ? ' on' : '') + '" data-id="' + r.id + '">' +
          esc(r.name) + '（' + esc(r.def) + '・' + r.prefs.length + '県）</button>';
      }).join('') + '</div><p class="gfNote">地方は標準8地方区分と細分プリセットです。構成県はボタンに明記しています。</p>';
    } else {
      h += '<p class="gfNote">任意の都道府県を複数選択してください（選択中 ' + customSel.length + '県）。</p><div class="gfGrid">' +
        PREFS.map(function (p) {
          return '<button type="button" class="gfItem gfCustom' + (customSel.indexOf(p[0]) >= 0 ? ' on' : '') +
            '" data-pref="' + p[0] + '">' + esc(p[1]) + '</button>';
        }).join('') + '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' +
        '<button type="button" class="gfAct" id="gfCustomApply">カスタムを適用</button>' +
        '<input type="text" id="gfPresetName" placeholder="プリセット名">' +
        '<button type="button" class="gfAct" id="gfPresetSave">名前を付けて保存</button></div>';
      var presets = loadPresets();
      if (presets.length) {
        h += '<div class="gfNote" style="margin-top:10px">保存済みプリセット</div><div class="gfGrid">' +
          presets.map(function (p) {
            return '<span><button type="button" class="gfItem gfPreset" data-name="' + esc(p.name) + '">' + esc(p.name) +
              '（' + p.prefs.length + '県）</button>' +
              '<button type="button" class="gfItem gfPresetDel" data-name="' + esc(p.name) + '" aria-label="削除">×</button></span>';
          }).join('') + '</div>';
      }
    }
    h += '<div style="margin-top:12px;display:flex;gap:6px;flex-wrap:wrap">' +
      '<button type="button" class="gfAct" id="gfSheetClear">フォーカス解除（全国）</button></div>';
    return h;
  }
  function openSheet() {
    sheetMode = state.type === 'none' ? 'pref' : state.type;
    customSel = state.type === 'custom' ? state.prefs.slice() : [];
    renderSheet();
    document.getElementById('geoFocusSheet').classList.add('open');
  }
  function closeSheet() { document.getElementById('geoFocusSheet').classList.remove('open'); }
  function renderSheet() {
    var panel = document.getElementById('geoFocusPanel');
    panel.innerHTML = sheetHtml();
    document.getElementById('geoFocusClose').addEventListener('click', closeSheet);
    panel.querySelectorAll('.gfMode').forEach(function (b) {
      b.addEventListener('click', function () { sheetMode = b.getAttribute('data-mode'); renderSheet(); });
    });
    panel.querySelectorAll('.gfPref').forEach(function (b) {
      b.addEventListener('click', function () { setFocus({ type: 'pref', prefs: [b.getAttribute('data-pref')] }); closeSheet(); });
    });
    var search = document.getElementById('gfSearch');
    if (search) search.addEventListener('input', function () {
      var q = search.value;
      panel.querySelectorAll('.gfPref').forEach(function (b) {
        b.style.display = (!q || b.getAttribute('data-name').indexOf(q) >= 0) ? '' : 'none';
      });
    });
    panel.querySelectorAll('.gfRegion').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = REGIONS.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0];
        setFocus({ type: 'region', prefs: r.prefs, regionId: r.id, regionName: r.name, regionDef: r.def });
        closeSheet();
      });
    });
    panel.querySelectorAll('.gfCustom').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = b.getAttribute('data-pref'), i = customSel.indexOf(c);
        if (i >= 0) customSel.splice(i, 1); else customSel.push(c);
        renderSheet();
      });
    });
    var apply = document.getElementById('gfCustomApply');
    if (apply) apply.addEventListener('click', function () {
      if (!customSel.length) { clear(); }
      else setFocus({ type: 'custom', prefs: customSel });
      closeSheet();
    });
    var ps = document.getElementById('gfPresetSave');
    if (ps) ps.addEventListener('click', function () {
      var name = (document.getElementById('gfPresetName').value || '').trim();
      if (!name || !customSel.length) return;
      savePreset(name, customSel);
      setFocus({ type: 'custom', prefs: customSel, customName: name });
      closeSheet();
    });
    panel.querySelectorAll('.gfPreset').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = loadPresets().filter(function (x) { return x.name === b.getAttribute('data-name'); })[0];
        if (p) setFocus({ type: 'custom', prefs: p.prefs, customName: p.name });
        closeSheet();
      });
    });
    panel.querySelectorAll('.gfPresetDel').forEach(function (b) {
      b.addEventListener('click', function () { deletePreset(b.getAttribute('data-name')); renderSheet(); });
    });
    document.getElementById('gfSheetClear').addEventListener('click', function () { clear(); closeSheet(); });
  }
  function initUi() {
    injectCss();
    if (!document.getElementById('geoFocusBar')) {
      var bar = document.createElement('div');
      bar.id = 'geoFocusBar';
      if (document.getElementById('ctlPanel')) bar.className = 'gfPad';
      var anchor = document.getElementById('main') || document.getElementById('graphMain');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(bar, anchor);
      else document.body.insertBefore(bar, document.body.firstChild);
    }
    if (!document.getElementById('geoFocusSheet')) {
      var sheet = document.createElement('div');
      sheet.id = 'geoFocusSheet';
      sheet.innerHTML = '<div id="geoFocusPanel" role="dialog" aria-label="フォーカス選択"></div>';
      sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
      document.body.appendChild(sheet);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
    }
    renderBar();
  }

  window.GeoFocus = {
    PREFS: PREFS, REGIONS: REGIONS, ADJ: ADJ,
    getState: getState, isActive: isActive, inFocus: inFocus, label: label,
    motherLabel: motherLabel, setFocus: setFocus, clear: clear, setScale: setScale,
    stats: stats, rankOf: rankOf, deviation: deviation, share: share, chunks: chunks,
    scaleActive: scaleActive, inScale: inScale, setMother: setMother,
    legendNote: legendNote, focusRank: focusRank, rankNoteText: rankNoteText,
    loadPresets: loadPresets, savePreset: savePreset, deletePreset: deletePreset,
    applyMap: applyMap, openSheet: openSheet, version: 'focus v1220m'
  };


  /* ---- P0共通UI修正 (2026-12-20 ui v1220p0): フォーム部品へのラベル付与 ----
     静的HTML・動的生成のどちらでも、ラベルの無いselect/inputに
     直前の見出し文またはid辞書からaria-labelを付ける。titleのみの部品も対象。 */
  var LABEL_BY_ID = {
    yearSel:'年次', metric:'指標', unitSel:'表示単位', valSel:'値の種類', ds:'データセット',
    dmode:'表示方法', facMode:'表示方法', hazMode:'表示方法', schemeMetric:'表示項目',
    areaDefSel:'医療圏の定義年', bandLo:'似た自治体の下限倍率', bandHi:'似た自治体の上限倍率',
    nearN:'表示件数', waterExagg:'水面の誇張倍率', waterMetric:'水系の表示項目',
    indField:'指標の分野', setKind:'対象自治体', sortSel:'並び順', haz:'ハザード種別',
    fac:'施設種別', facMetric:'施設指標', schoolMetric:'学校指標', limGroup:'調査', limTable:'表',
    prefSel:'都道府県', muniSel:'市区町村', searchInput:'検索', q:'検索'
  };
  function labelTextFor(el) {
    if (el.id && LABEL_BY_ID[el.id]) return LABEL_BY_ID[el.id];
    var node = el;
    for (var depth = 0; depth < 3 && node; depth++) {
      var sib = node.previousSibling;
      while (sib) {
        var t = (sib.textContent || '').replace(/\s+/g, ' ').trim();
        if (t) {
          t = t.replace(/[：:]\s*$/, '');
          if (t.length > 30) t = t.slice(-30);
          return t;
        }
        sib = sib.previousSibling;
      }
      node = node.parentElement;
      if (node && /^(BODY|MAIN|NAV|ASIDE)$/.test(node.tagName)) break;
    }
    if (el.getAttribute('placeholder')) return el.getAttribute('placeholder');
    if (el.title) return el.title.split('。')[0].slice(0, 40);
    return el.id || '入力欄';
  }
  function labelize(root) {
    var scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll('select, input, textarea').forEach(function (el) {
      var type = (el.getAttribute('type') || '').toLowerCase();
      if (type === 'hidden' || type === 'button' || type === 'submit' || type === 'reset') return;
      if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return;
      if (el.id && document.querySelector('label[for="' + el.id + '"]')) return;
      if (el.closest && el.closest('label')) return;
      el.setAttribute('aria-label', labelTextFor(el));
    });
    scope.querySelectorAll('#ctlPanel, #geoFocusBar').forEach(function (el) {
      if (!el.getAttribute('role')) el.setAttribute('role', 'region');
      if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.id === 'ctlPanel' ? '操作・凡例' : 'フォーカス');
    });
    scope.querySelectorAll('.tblwrap, .indlist').forEach(function (el) {
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    });
  }
  var labelizeTimer = null;
  function watchLabels() {
    labelize(document);
    if (!window.MutationObserver) return;
    var mo = new MutationObserver(function () {
      if (labelizeTimer) return;
      labelizeTimer = setTimeout(function () { labelizeTimer = null; labelize(document); }, 300);
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  var source = load();
  function boot() {
    initUi();
    watchLabels();
    applyMap(true);
    /* ページ側の再描画で新しいレイヤーが来たら薄表示を再適用する */
    setInterval(function () { applyMap(isActive() && (state.type + ':' + state.prefs.join(',')) !== lastFitKey); }, 900);
    if (source === 'url' || source === 'migrated') {
      try { document.dispatchEvent(new CustomEvent('geo-focus-change', { detail: getState() })); } catch (e) {}
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* 自治体のあいまい検索 (2026-12-21) */
(function(){var s=document.createElement('script');s.src='muni_search.js?v=20261221s1';document.head.appendChild(s);})();

/* お気に入り・最近見た自治体とオフライン骨格 (2026-12-21) */
(function(){var s=document.createElement('script');s.src='geo_usability.js?v=20261221u1';document.head.appendChild(s);})();

/* 合併内訳グラフの色対応補助 (2026-12-21) */
(function(){var s=document.createElement('script');s.src='chart_part_labels.js?v=20261222c2';document.head.appendChild(s);})();

/* アクセス解析の準備 (2026-12-21、トークン未設定なら何もしない) */
(function(){var s=document.createElement('script');s.src='geo_analytics.js?v=20261221a1';document.head.appendChild(s);})();

/* 地図タイル切り替え (2026-12-21) */
(function(){var s=document.createElement('script');s.src='geo_tiles.js?v=20261221t1';document.head.appendChild(s);})();

/* コメント欄 (2026-12-21、未設定なら案内表示のみ) */
(function(){var s=document.createElement('script');s.src='geo_comments.js?v=20261221cm1';document.head.appendChild(s);})();

/* plugins3 v1221p3 */

/* 版情報の折りたたみ (2026-12-21 uifix3): 目印文字列はそのまま、通常は小さく畳む */
(function () {
  var css = document.createElement('style');
  css.textContent =
    'details.geoVer{display:inline-block;vertical-align:middle;font-size:11px;opacity:.75;align-self:center;flex:none;height:fit-content;max-height:26px}' +
    'details.geoVer>summary{display:inline-block;cursor:pointer;list-style:none;border:1px solid currentColor;border-radius:999px;padding:0 7px;line-height:1.7;opacity:.8}' +
    'details.geoVer>summary::-webkit-details-marker{display:none}' +
    'details.geoVer[open]>summary{opacity:1}' +
    'details.geoVer>span{margin-left:6px;white-space:normal;word-break:break-all}';
  document.head.appendChild(css);
  function fold(el) {
    if (!el || el.dataset.geoVerFolded) return;
    var text = el.textContent.trim();
    if (!text) return;
    el.dataset.geoVerFolded = '1';
    var d = document.createElement('details');
    d.className = 'geoVer';
    var sum = document.createElement('summary');
    sum.textContent = '版';
    sum.title = '適用確認用の版情報（タップで展開）';
    var span = document.createElement('span');
    span.textContent = text;
    d.appendChild(sum); d.appendChild(span);
    el.textContent = '';
    el.appendChild(d);
    el.removeAttribute('title');
  }
  function scan() {
    document.querySelectorAll('.version').forEach(fold);
    fold(document.getElementById('geoUiVer'));
    /* 2026-12-22 UI夜間点検 u1: 版ピルがページ内に2〜3個散らばり、スマホで単独行になる問題。
       最初の1個に全版文字列を集約し、残りは隠す（目印文字列は失わない） */
    /* 2026-12-22 UI夜間点検 u1: 施設タブの都道府県長文ボックスは操作バー帯に入り切らず
       スマホで重なるため、左操作パネル（スクロール可）へ移す */
    var panelBody = document.getElementById('ctlPanelBody');
    if (panelBody) {
      ['energyM4Box', 'finH4Box'].forEach(function (id) {
        var box = document.getElementById(id);
        if (box && box.parentElement !== panelBody) panelBody.appendChild(box);
      });
    }
    var pills = document.querySelectorAll('details.geoVer');
    if (pills.length > 1) {
      var texts = [];
      pills.forEach(function (d) {
        var s = d.querySelector('span');
        var tx = s ? s.textContent.trim() : '';
        if (tx && texts.indexOf(tx) < 0) texts.push(tx);
      });
      var firstSpan = pills[0].querySelector('span');
      if (firstSpan) firstSpan.textContent = texts.join(' / ');
      for (var i = 1; i < pills.length; i++) {
        var host = pills[i].parentElement;
        if (host) host.style.display = 'none';
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  else scan();
  /* ui_common.js が後から版表示を足す場合に備えて短時間だけ見張る */
  var tries = 0;
  var timer = setInterval(function () { scan(); if (++tries > 20) clearInterval(timer); }, 300);
})();
