/* 地図タイル切り替え (2026-12-21 plugins3 v1221p3)
   既定は従来どおり地理院タイル（淡色地図）。選択肢として CARTO の無料ラスタータイルを追加する。
   出典表記はタイル提供元の義務に合わせ、ソースの attribution として地図上に常時表示する。
   - 地理院タイル: 国土地理院
   - CARTO: © OpenStreetMap contributors © CARTO
   選択は localStorage に保持し、次回以降も同じ見た目で開く。 */
(function () {
  'use strict';
  if (window.GeoTiles) return;

  var STYLES = [
    { id: 'gsi', name: '地理院タイル（淡色・既定）',
      tiles: ['https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png'],
      attribution: '地図: 地理院タイル（国土地理院）', maxzoom: 18 },
    { id: 'carto-light', name: 'CARTO ライト',
      tiles: ['https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png'],
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>',
      maxzoom: 20 },
    { id: 'carto-dark', name: 'CARTO ダーク',
      tiles: ['https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'],
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>',
      maxzoom: 20 },
    { id: 'carto-voyager', name: 'CARTO ボイジャー（色付き）',
      tiles: ['https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png'],
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>',
      maxzoom: 20 }
  ];
  var KEY = 'geo_tile_style';

  function current() {
    try {
      var v = localStorage.getItem(KEY);
      for (var i = 0; i < STYLES.length; i++) if (STYLES[i].id === v) return STYLES[i];
    } catch (e) {}
    return STYLES[0];
  }

  /* ページ側の地図（シム経由 window.map._ml、または直接 MapLibre）を探す */
  function findMl() {
    var m = window.map;
    if (!m) return null;
    if (m._ml && m._ml.getSource) return m._ml;
    if (m.getSource && m.addSource) return m;
    return null;
  }

  function applyStyle(ml, style) {
    if (!ml || !ml.isStyleLoaded || !ml.isStyleLoaded()) return false;
    try {
      var paint = null, beforeId = null;
      if (ml.getLayer('gsi')) {
        paint = ml.getPaintProperty('gsi', 'raster-opacity');
        var layers = (ml.getStyle().layers || []);
        var idx = layers.findIndex(function (l) { return l.id === 'gsi'; });
        if (idx >= 0 && idx + 1 < layers.length) beforeId = layers[idx + 1].id;
        ml.removeLayer('gsi');
      }
      if (ml.getSource('gsi')) ml.removeSource('gsi');
      ml.addSource('gsi', {
        type: 'raster', tiles: style.tiles, tileSize: 256,
        attribution: style.attribution, maxzoom: style.maxzoom
      });
      var layer = { id: 'gsi', type: 'raster', source: 'gsi',
        paint: { 'raster-opacity': (paint == null ? 0.95 : paint) } };
      if (beforeId && ml.getLayer(beforeId)) ml.addLayer(layer, beforeId);
      else {
        /* 背景レイヤーの直後へ入れる（他レイヤーより下） */
        var ls = (ml.getStyle().layers || []);
        var bgIdx = ls.findIndex(function (l) { return l.id === 'bg'; });
        var next = (bgIdx >= 0 && bgIdx + 1 < ls.length) ? ls[bgIdx + 1].id : null;
        if (next) ml.addLayer(layer, next); else ml.addLayer(layer);
      }
      return true;
    } catch (e) { return false; }
  }

  var appliedId = null;
  function ensureApplied() {
    var ml = findMl();
    if (!ml) return;
    var style = current();
    /* 既定（地理院）ではページ側の初期状態を触らない
       （交通ページのように背景タイルなしのページへ勝手に足さない） */
    if (style.id === 'gsi' && appliedId === null) {
      appliedId = 'gsi';
      return;
    }
    if (appliedId === style.id && ml.getSource && ml.getSource('gsi')) return;
    if (applyStyle(ml, style)) appliedId = style.id;
  }

  function buildUi() {
    if (document.getElementById('geoTileSel')) return;
    if (!document.getElementById('map')) return; /* 地図のないページには出さない */
    var bar = document.getElementById('geoFocusBar');
    if (!bar) return;
    var wrap = document.createElement('span');
    wrap.id = 'geoTileWrap';
    wrap.style.cssText = 'display:inline-flex;align-items:center;gap:4px;margin-left:8px';
    var label = document.createElement('label');
    label.htmlFor = 'geoTileSel';
    label.textContent = '地図';
    label.style.cssText = 'font-size:12px';
    var sel = document.createElement('select');
    sel.id = 'geoTileSel';
    sel.setAttribute('aria-label', '地図タイルの切り替え');
    sel.style.cssText = 'min-height:36px;max-width:190px';
    STYLES.forEach(function (st) {
      var o = document.createElement('option');
      o.value = st.id; o.textContent = st.name;
      sel.appendChild(o);
    });
    sel.value = current().id;
    sel.addEventListener('change', function () {
      try { localStorage.setItem(KEY, sel.value); } catch (e) {}
      appliedId = '__pending'; /* ユーザー切替時は地理院へ戻す場合も実際に差し替える */
      ensureApplied();
    });
    wrap.appendChild(label);
    wrap.appendChild(sel);
    bar.appendChild(wrap);
  }

  function tick() {
    buildUi();
    ensureApplied();
  }

  window.GeoTiles = { styles: STYLES, current: current, apply: ensureApplied };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick);
  else tick();
  /* 地図の生成・フォーカスバーの再描画に追従する（軽い間隔で確認） */
  setInterval(tick, 1200);
})();
