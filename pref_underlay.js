/* 都道府県・大都市／都道府県・政令指定都市スコープの下地描画 (2026-12-14)
   対象範囲が限定される表示（データのある自治体が少数で、残りが「データなし」色）では
   - 下地に都道府県行政区域ポリゴン47件（薄い塗り＋境界線、クリック不可）を描く
   - データなし自治体ポリゴンは透明化＋クリック無効化し、下地の都道府県区域として見せる
   全自治体にデータがある通常表示では下地を出さない。
   判定は描画済みレイヤーのスタイル（データなし色）で行うため、表示単位・指標・年次の
   切替で再描画されるたびに追随する。対象外を0埋めしない既存ルールは変更しない。 */
(function () {
  if (!window.L || window.__prefUnderlay) return;
  window.__prefUnderlay = true;

  // 各ページの「データなし・対象外」塗り色
  var NODATA = { '#1a2436': 1, '#252f42': 1, '#3d3d3d': 1, '#141c2a': 1 };
  var MAX_DATA = 550;      // これ以下の自治体数なら限定スコープとみなす（21大都市・調査市町村・政令市+中核市等。政令市は区ポリゴン数で膨らむ）
  var MAX_RATIO = 0.4;     // かつ全自治体の4割以下
  var underlay = null, underlayFor = null, prefPromise = null;

  function ensurePref() {
    if (window.PREF_GJ) return Promise.resolve(window.PREF_GJ);
    if (!prefPromise) prefPromise = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'pref_geo.js';
      s.onload = function () { res(window.PREF_GJ); };
      s.onerror = rej;
      document.head.appendChild(s);
    });
    return prefPromise;
  }
  function isNodata(l) {
    var c = ((l.options && l.options.fillColor) || '').toLowerCase();
    return !!NODATA[c];
  }
  function removeUnderlay(map) {
    if (underlay && map && map.hasLayer(underlay)) map.removeLayer(underlay);
    underlay = null; underlayFor = null;
  }
  function evaluate(map, layer) {
    if (!layer || layer === underlay || typeof layer.eachLayer !== 'function') return;
    var subs = [];
    layer.eachLayer(function (l) { if (l.feature && l.setStyle) subs.push(l); });
    if (subs.length < 40) return; // 都道府県47件 or 市区町村1896件のレイヤーだけ対象
    var nData = 0, nOutside = 0;
    subs.forEach(function (l) {
      if (!isNodata(l)) nData++;
      if (((l.options && l.options.fillColor) || '').toLowerCase() === '#141c2a') nOutside++;
    });
    var limited;
    if (subs.length <= 60) limited = nData > 0 && nData < subs.length; // 都道府県レイヤーで欠けがある場合
    else if (nData === 0) limited = nOutside / subs.length >= 0.9; // 全て対象外の年次でも下地だけ出す
    else limited = nData <= MAX_DATA && nData / subs.length <= MAX_RATIO;
    if (!limited) {
      if (underlayFor && underlayFor !== layer) removeUnderlay(map);
      return;
    }
    // 対象外自治体は描かず、下地の都道府県区域として見せる。クリックも拾わない。
    subs.forEach(function (l) {
      if (!isNodata(l)) return;
      l.setStyle({ fillOpacity: 0, opacity: 0 });
      if (l.off) l.off('click mouseover mouseout');
      if (l.options) l.options.interactive = false;
      if (l._path) l._path.style.pointerEvents = 'none';
    });
    if (underlayFor === layer && underlay && map.hasLayer(underlay)) return;
    removeUnderlay(map);
    underlayFor = layer;
    ensurePref().then(function (gj) {
      if (!gj || underlayFor !== layer || !map.hasLayer(layer)) return;
      underlay = L.geoJSON(gj, {
        interactive: false,
        style: function () {
          return { color: '#6f8fb8', weight: 1, fillColor: '#16233a', fillOpacity: 0.38 };
        }
      });
      underlay.addTo(map);
      if (underlay.bringToBack) underlay.bringToBack();
    }).catch(function () { /* pref_geo.js が無い場合は従来表示のまま */ });
  }

  var origMap = L.map;
  L.map = function () {
    var m = origMap.apply(this, arguments);
    m.on('layeradd', function (e) { try { evaluate(m, e.layer); } catch (err) {} });
    m.on('layerremove', function (e) { if (e.layer === underlayFor) removeUnderlay(m); });
    return m;
  };

  window.PREF_UNDERLAY = {
    evaluate: evaluate,
    remove: removeUnderlay,
    get active() { return !!underlay; }
  };
})();
