/* leaflet_maplibre_shim.js (2026-12-18)
   Leaflet API 互換シム over MapLibre GL JS。
   既存ページの L.map / L.tileLayer / L.geoJSON(style,onEachFeature) /
   L.circleMarker / L.polyline / L.layerGroup / L.marker(divIcon) 等を
   そのまま MapLibre (WebGL) で描画し、真の pitch/bearing を使えるようにする。
   - ズームは MapLibre 基準 (Leaflet zoom 6 ≒ MapLibre zoom 5)。
     setView の zoom は -1 して渡し、getZoom は MapLibre 値を返す
     (既存 MapLibre ページとカメラ記憶 geo_camera を共有するため)。
   - 白テーマ: ui_common.js の MapLibre テーマ変換 (bg/gsi/凡例) と併用し、
     フィーチャ単位の塗り色は本シムが data-theme を監視して反転する
     (変換式は ui_common.js と同一: 明度反転 / 発散・既濃色は圧縮)。
   - ui_common.js は window.map を MapLibre と判定する (getPitch/easeTo 有り)
     ため、傾きボタン・カメラ記憶 (pitch/bearing 含む) がそのまま効く。
     疑似傾きは付かない。
*/
(function () {
  'use strict';
  if (!window.maplibregl || window.__leafletMaplibreShim) return;
  window.__leafletMaplibreShim = 'v1218';

  // ---------- 色変換 (ui_common.js と同一式) ----------
  var GEO_NODATA = { '#3a4a63': 1, '#39424e': 1, '#1a2436': 1, '#26303d': 1, '#3d3d3d': 1 };
  function parseColor(c) {
    if (typeof c !== 'string') return null;
    c = c.trim().toLowerCase();
    var m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
    if (m) {
      var h = m[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
    }
    m = c.match(/^rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/);
    if (m) return [+m[1], +m[2], +m[3]];
    return null;
  }
  function hslOf(rgb) {
    var r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (mx === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    return [h, s, l];
  }
  function rgbStr(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    var f = function (p, q, t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    var r, g, b;
    if (s === 0) { r = g = b = l; }
    else {
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
      r = f(p, q, h + 1 / 3); g = f(p, q, h); b = f(p, q, h - 1 / 3);
    }
    return 'rgb(' + Math.round(r * 255) + ',' + Math.round(g * 255) + ',' + Math.round(b * 255) + ')';
  }
  function transformColor(c, mode) {
    if (typeof c !== 'string') return c;
    var key = c.trim().toLowerCase();
    if (GEO_NODATA[key]) return '#d8dde6';
    if (key === '#f7f7f7') return '#f2f2f2';
    if (key === '#ffd94d') return '#c77400';
    var rgb = parseColor(c);
    if (!rgb) return c;
    var hsl = hslOf(rgb), h = hsl[0], s = hsl[1], l = hsl[2];
    if (s > 0.04) s = Math.min(1, s * 1.15 + 0.04);
    if (mode === 'line') { l = 0.27 + (1 - l) * 0.26; s *= 0.55; }
    else if (mode === 'compress') l = 0.16 + l * 0.52;
    else l = 0.14 + (1 - l) * 0.72;
    return rgbStr(h, s, l);
  }
  // レイヤー全体の色集合から発散/既濃色スケールを判定 (ui_common と同一)
  function scaleMode(colors) {
    if (colors.indexOf('#f7f7f7') >= 0) return 'compress';
    if (colors.indexOf('#450a0a') >= 0 || colors.indexOf('#041f45') >= 0) return 'compress';
    return 'invert';
  }
  function isLight() { return document.documentElement.getAttribute('data-theme') === 'light'; }
  /* JRS.ver.150 motion: 色の切り替えをなめらかに（視差効果を減らす設定では止める） */
  var MOTION_REDUCED = false;
  try { MOTION_REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var PAINT_TRANSITION = MOTION_REDUCED ? { duration: 0, delay: 0 } : { duration: 300, delay: 0 };

  // ---------- 小物 ----------
  var uid = 0;
  function nextId(p) { return 'shim-' + p + '-' + (++uid); }
  function ll(a) { // Leaflet [lat,lng] / {lat,lng} -> [lng,lat]
    if (Array.isArray(a)) return [a[1], a[0]];
    return [a.lng != null ? a.lng : a.lon, a.lat];
  }
  function injectCss() {
    if (document.getElementById('shimCss')) return;
    var st = document.createElement('style');
    st.id = 'shimCss';
    st.textContent =
      '.maplibregl-popup-content{background:#0d1626;color:#e8eef7;border:1px solid #35507a;border-radius:8px;font-size:13px;line-height:1.5;padding:10px 12px;box-shadow:0 4px 18px rgba(0,0,0,.5)}' +
      '.maplibregl-popup-tip{border-top-color:#0d1626;border-bottom-color:#0d1626}' +
      '.maplibregl-popup-close-button{color:#9db8d2;font-size:16px;padding:2px 6px}' +
      '.shim-tooltip .maplibregl-popup-content{padding:6px 8px;font-size:12px;pointer-events:none}' +
      '.shim-tooltip .maplibregl-popup-close-button{display:none}' +
      '.shim-div-icon{background:none;border:none;pointer-events:none}';
    document.head.appendChild(st);
  }
  injectCss();

  function Bounds(sw, ne) { this._sw = sw; this._ne = ne; }
  Bounds.prototype.isValid = function () { return !!(this._sw && this._ne); };
  Bounds.prototype.pad = function (r) {
    if (!this.isValid()) return this;
    var dx = (this._ne[0] - this._sw[0]) * r, dy = (this._ne[1] - this._sw[1]) * r;
    return new Bounds([this._sw[0] - dx, this._sw[1] - dy], [this._ne[0] + dx, this._ne[1] + dy]);
  };
  Bounds.prototype.getSouthWest = function () { return { lat: this._sw[1], lng: this._sw[0] }; };
  Bounds.prototype.getNorthEast = function () { return { lat: this._ne[1], lng: this._ne[0] }; };
  Bounds.prototype.getWest = function () { return this._sw[0]; };
  Bounds.prototype.getSouth = function () { return this._sw[1]; };
  Bounds.prototype.getEast = function () { return this._ne[0]; };
  Bounds.prototype.getNorth = function () { return this._ne[1]; };
  Bounds.prototype.getCenter = function () {
    return { lat: (this._sw[1] + this._ne[1]) / 2, lng: (this._sw[0] + this._ne[0]) / 2 };
  };
  Bounds.prototype.contains = function (latlng) {
    var c = ll(latlng);
    return c[0] >= this._sw[0] && c[0] <= this._ne[0] && c[1] >= this._sw[1] && c[1] <= this._ne[1];
  };
  function boundsOfCoords(coords, b) {
    if (typeof coords[0] === 'number') {
      if (coords[0] < b[0]) b[0] = coords[0];
      if (coords[1] < b[1]) b[1] = coords[1];
      if (coords[0] > b[2]) b[2] = coords[0];
      if (coords[1] > b[3]) b[3] = coords[1];
    } else for (var i = 0; i < coords.length; i++) boundsOfCoords(coords[i], b);
    return b;
  }

  // スタイル正規化: Leaflet style -> 内部プロパティ
  function styleProps(st, mode) {
    st = st || {};
    var fill = st.fillColor != null ? st.fillColor : (st.color != null ? st.color : '#3388ff');
    var line = st.color != null ? st.color : '#3388ff';
    return {
      __f: fill, __fL: transformColor(fill, mode || 'invert'),
      __c: line, __cL: transformColor(line, 'line'),
      __fo: st.fillOpacity != null ? st.fillOpacity : (st.fill === false ? 0 : 0.2),
      __lo: st.opacity != null ? st.opacity : 1,
      __w: st.weight != null ? st.weight : 3,
      __r: st.radius != null ? st.radius : 10
    };
  }
  function paintExprs(light) {
    var f = light ? '__fL' : '__f', c = light ? '__cL' : '__c';
    return {
      fillColor: ['coalesce', ['feature-state', f], ['get', f]],
      fillOpacity: ['coalesce', ['feature-state', '__fo'], ['get', '__fo']],
      lineColor: ['coalesce', ['feature-state', c], ['get', c]],
      lineOpacity: ['coalesce', ['feature-state', '__lo'], ['get', '__lo']],
      lineWidth: ['coalesce', ['feature-state', '__w'], ['get', '__w']]
    };
  }

  // ---------- レイヤー基底 ----------
  function BaseLayer() {
    this._handlers = {};
    this._map = null; this._group = null;
    this.options = {};
    this._popupHtml = null; this._tooltipHtml = null;
  }
  BaseLayer.prototype.on = function (ev, fn) {
    String(ev).split(/\s+/).forEach(function (e) {
      (this._handlers[e] = this._handlers[e] || []).push(fn);
    }, this);
    return this;
  };
  BaseLayer.prototype.off = function (ev) {
    if (!ev) { this._handlers = {}; return this; }
    String(ev).split(/\s+/).forEach(function (e) { delete this._handlers[e]; }, this);
    return this;
  };
  BaseLayer.prototype._fire = function (ev, arg) {
    var hs = this._handlers[ev] || [];
    for (var i = 0; i < hs.length; i++) hs[i](arg);
    return hs.length > 0;
  };
  BaseLayer.prototype.bindPopup = function (html) { this._popupHtml = html; return this; };
  BaseLayer.prototype.bindTooltip = function (html) { this._tooltipHtml = html; return this; };
  BaseLayer.prototype.addTo = function (target) {
    if (target && target._isGroup) target.addLayer(this);
    else if (target && target._isMap) target._addShimLayer(this);
    return this;
  };
  BaseLayer.prototype.remove = function () {
    if (this._group) this._group.removeLayer(this);
    else if (this._map) this._map._removeShimLayer(this);
    return this;
  };
  BaseLayer.prototype.bringToFront = function () {
    if (this._map) this._map._bringToFront(this);
    return this;
  };
  BaseLayer.prototype.bringToBack = function () {
    if (this._map) this._map._bringToBack(this);
    return this;
  };

  // フィーチャ単位の疑似レイヤー (onEachFeature の l)
  function SubLayer(parent, feature, idx, style) {
    BaseLayer.call(this);
    this._parent = parent; this.feature = feature; this._idx = idx;
    this.options = Object.assign({}, style);
    this._origOptions = Object.assign({}, style);
  }
  SubLayer.prototype = Object.create(BaseLayer.prototype);
  SubLayer.prototype.setStyle = function (st) {
    Object.assign(this.options, st);
    var p = this._parent;
    if (p && p._map && p._sourceId) {
      var props = styleProps(this.options, p._mode);
      var state = {};
      ['__f', '__fL', '__c', '__cL', '__fo', '__lo', '__w'].forEach(function (k) { state[k] = props[k]; });
      try { p._map._ml.setFeatureState({ source: p._sourceId, id: this._idx }, state); } catch (e) {}
    }
    return this;
  };
  SubLayer.prototype.bringToFront = function () { return this; }; // 選択線は最上位レイヤーで代替

  // ---------- GeoJSON レイヤー ----------
  function GeoJsonLayer(data, options) {
    BaseLayer.call(this);
    this.options = options || {};
    var feats = [];
    if (data && data.type === 'FeatureCollection') feats = data.features || [];
    else if (data && data.type === 'Feature') feats = [data];
    else if (Array.isArray(data)) feats = data;
    if (this.options.filter) feats = feats.filter(this.options.filter);
    this._features = feats;
    this._sourceId = nextId('src');
    this._layerIds = [];
    // スタイル計算 + スケール判定
    var styleOpt = this.options.style;
    var styles = feats.map(function (f) {
      return (typeof styleOpt === 'function' ? styleOpt(f) : styleOpt) || {};
    });
    var colors = [];
    styles.forEach(function (s) {
      [s.fillColor, s.color].forEach(function (c) {
        if (typeof c === 'string' && parseColor(c)) colors.push(c.trim().toLowerCase());
      });
    });
    this._mode = scaleMode(colors);
    this._subs = feats.map(function (f, i) { return new SubLayer(this, f, i, styles[i]); }, this);
    if (this.options.onEachFeature) {
      var self = this;
      feats.forEach(function (f, i) { self.options.onEachFeature(f, self._subs[i]); });
    }
    var dash = null;
    styles.forEach(function (s) { if (s.dashArray) dash = s.dashArray; });
    this._dash = dash;
    this._data = {
      type: 'FeatureCollection',
      features: feats.map(function (f, i) {
        var props = Object.assign({}, f.properties, styleProps(styles[i], this._mode));
        props.__idx = i;
        return { type: 'Feature', properties: props, geometry: f.geometry };
      }, this)
    };
  }
  GeoJsonLayer.prototype = Object.create(BaseLayer.prototype);
  GeoJsonLayer.prototype.eachLayer = function (cb) { this._subs.forEach(cb); return this; };
  GeoJsonLayer.prototype.resetStyle = function (sub) {
    if (!sub) return this;
    sub.options = Object.assign({}, sub._origOptions);
    if (this._map) {
      try { this._map._ml.removeFeatureState({ source: this._sourceId, id: sub._idx }); } catch (e) {}
    }
    return this;
  };
  GeoJsonLayer.prototype.setStyle = function (st) {
    // 全フィーチャ一括 (style 関数 or オブジェクト)
    var self = this;
    this._subs.forEach(function (sub, i) {
      var s = typeof st === 'function' ? st(self._features[i]) : st;
      sub.setStyle(s || {});
    });
    return this;
  };
  GeoJsonLayer.prototype.getBounds = function () {
    if (!this._bounds) {
      var b = [Infinity, Infinity, -Infinity, -Infinity];
      this._features.forEach(function (f) {
        if (f.geometry && f.geometry.coordinates) boundsOfCoords(f.geometry.coordinates, b);
      });
      this._bounds = isFinite(b[0]) ? new Bounds([b[0], b[1]], [b[2], b[3]]) : new Bounds(null, null);
    }
    return this._bounds;
  };
  GeoJsonLayer.prototype._attach = function (map) {
    var ml = map._ml, pe = paintExprs(isLight());
    if (!ml.getSource(this._sourceId)) {
      ml.addSource(this._sourceId, { type: 'geojson', data: this._data, promoteId: '__idx' });
    }
    var hasPoly = false, hasLine = false, hasPoint = false;
    this._features.forEach(function (f) {
      var t = f.geometry && f.geometry.type;
      if (t === 'Polygon' || t === 'MultiPolygon') hasPoly = true;
      else if (t === 'LineString' || t === 'MultiLineString') hasLine = true;
      else if (t === 'Point' || t === 'MultiPoint') hasPoint = true;
    });
    this._layerIds = [];
    if (hasPoly) {
      var fid = this._sourceId + '-fill';
      ml.addLayer({ id: fid, type: 'fill', source: this._sourceId,
        filter: ['any', ['==', ['geometry-type'], 'Polygon'], ['==', ['geometry-type'], 'MultiPolygon']],
        paint: { 'fill-color': pe.fillColor, 'fill-opacity': pe.fillOpacity, 'fill-color-transition': PAINT_TRANSITION, 'fill-opacity-transition': PAINT_TRANSITION } });
      this._layerIds.push(fid);
    }
    if (hasPoly || hasLine) {
      var lid = this._sourceId + '-line';
      var paint = { 'line-color': pe.lineColor, 'line-opacity': pe.lineOpacity, 'line-width': pe.lineWidth, 'line-color-transition': PAINT_TRANSITION, 'line-opacity-transition': PAINT_TRANSITION, 'line-width-transition': PAINT_TRANSITION };
      if (this._dash) paint['line-dasharray'] = [2, 1.5];
      ml.addLayer({ id: lid, type: 'line', source: this._sourceId,
        filter: ['any', ['==', ['geometry-type'], 'Polygon'], ['==', ['geometry-type'], 'MultiPolygon'],
                 ['==', ['geometry-type'], 'LineString'], ['==', ['geometry-type'], 'MultiLineString']],
        paint: paint, layout: { 'line-join': 'round', 'line-cap': 'round' } });
      this._layerIds.push(lid);
    }
    if (hasPoint) {
      var cid = this._sourceId + '-circle';
      ml.addLayer({ id: cid, type: 'circle', source: this._sourceId,
        filter: ['any', ['==', ['geometry-type'], 'Point'], ['==', ['geometry-type'], 'MultiPoint']],
        paint: { 'circle-color': pe.fillColor, 'circle-opacity': pe.fillOpacity,
                 'circle-stroke-color': pe.lineColor, 'circle-stroke-opacity': pe.lineOpacity,
                 'circle-stroke-width': pe.lineWidth, 'circle-radius': ['get', '__r'], 'circle-color-transition': PAINT_TRANSITION, 'circle-opacity-transition': PAINT_TRANSITION, 'circle-radius-transition': PAINT_TRANSITION } });
      this._layerIds.push(cid);
    }
    // 選択強調用 (setStyle されたフィーチャの輪郭を最上位に描く)
    var hid = this._sourceId + '-hl';
    ml.addLayer({ id: hid, type: 'line', source: this._sourceId,
      filter: ['==', ['get', '__idx'], -1],
      paint: { 'line-color': isLight() ? '#c77400' : '#ffd94d', 'line-width': 2.5, 'line-opacity': 0.95, 'line-width-transition': PAINT_TRANSITION, 'line-opacity-transition': PAINT_TRANSITION } });
    this._hlId = hid;
    this._layerIds.push(hid);
  };
  GeoJsonLayer.prototype._detach = function (map) {
    var ml = map._ml;
    this._layerIds.forEach(function (id) { if (ml.getLayer(id)) ml.removeLayer(id); });
    if (ml.getSource(this._sourceId)) ml.removeSource(this._sourceId);
    this._layerIds = [];
  };
  GeoJsonLayer.prototype._applyTheme = function (map) {
    var ml = map._ml, pe = paintExprs(isLight());
    this._layerIds.forEach(function (id) {
      if (!ml.getLayer(id)) return;
      try {
        if (id.endsWith('-fill')) ml.setPaintProperty(id, 'fill-color', pe.fillColor);
        else if (id.endsWith('-circle')) {
          ml.setPaintProperty(id, 'circle-color', pe.fillColor);
          ml.setPaintProperty(id, 'circle-stroke-color', pe.lineColor);
        } else if (id.endsWith('-hl')) {
          ml.setPaintProperty(id, 'line-color', isLight() ? '#c77400' : '#ffd94d');
        } else if (id.endsWith('-line')) ml.setPaintProperty(id, 'line-color', pe.lineColor);
      } catch (e) {}
    });
  };
  // クリック対象の解決: 戻り値 {sub, feature} or null
  GeoJsonLayer.prototype._hit = function (idx) {
    var sub = this._subs[idx];
    if (!sub) return null;
    if (this.options.interactive === false || sub.options.interactive === false) return null;
    return sub;
  };

  // ---------- 点・線 (circleMarker / polyline) ----------
  function ShapeLayer(kind, latlngs, options) {
    BaseLayer.call(this);
    this._kind = kind; // 'circle' | 'line'
    this._latlngs = latlngs;
    this.options = options || {};
  }
  ShapeLayer.prototype = Object.create(BaseLayer.prototype);
  ShapeLayer.prototype.setStyle = function (st) {
    Object.assign(this.options, st);
    if (this._group) this._group._schedule();
    else if (this._map) this._map._refreshStandalone(this);
    return this;
  };
  ShapeLayer.prototype.setLatLng = function (latlng) {
    this._latlngs = latlng;
    if (this._group) this._group._schedule();
    return this;
  };
  ShapeLayer.prototype.getLatLng = function () {
    var a = this._latlngs;
    return Array.isArray(a) ? { lat: a[0], lng: a[1] } : a;
  };

  // ---------- divIcon マーカー ----------
  function MarkerLayer(latlng, options) {
    BaseLayer.call(this);
    this._latlng = latlng;
    this.options = options || {};
    this._marker = null;
  }
  MarkerLayer.prototype = Object.create(BaseLayer.prototype);
  MarkerLayer.prototype._attach = function (map) {
    if (this._marker) return; // 2026-12-18: 二重attachで古いラベルが残るのを防ぐ
    var icon = this.options.icon || {};
    var el = document.createElement('div');
    el.className = icon.className || 'shim-div-icon';
    if (icon.html) el.innerHTML = icon.html;
    this._marker = new maplibregl.Marker({ element: el, anchor: 'center' })
      .setLngLat(ll(this._latlng)).addTo(map._ml);
  };
  MarkerLayer.prototype._detach = function () {
    if (this._marker) { this._marker.remove(); this._marker = null; }
  };

  // ---------- レイヤーグループ ----------
  function GroupLayer() {
    BaseLayer.call(this);
    this._isGroup = true;
    this._children = [];
    this._sourceId = nextId('grp');
    this._layerIds = [];
    this._scheduled = false;
  }
  GroupLayer.prototype = Object.create(BaseLayer.prototype);
  GroupLayer.prototype.addLayer = function (child) {
    if (this._children.indexOf(child) < 0) this._children.push(child);
    child._group = this;
    if (this._map) {
      if (child instanceof MarkerLayer) child._attach(this._map);
      else this._schedule();
    }
    return this;
  };
  GroupLayer.prototype.removeLayer = function (child) {
    var i = this._children.indexOf(child);
    if (i >= 0) this._children.splice(i, 1);
    child._group = null;
    if (child instanceof MarkerLayer) child._detach();
    else if (this._map) this._schedule();
    return this;
  };
  GroupLayer.prototype.clearLayers = function () {
    this._children.slice().forEach(function (c) { this.removeLayer(c); }, this);
    return this;
  };
  GroupLayer.prototype.eachLayer = function (cb) { this._children.forEach(cb); return this; };
  GroupLayer.prototype.hasLayer = function (child) { return this._children.indexOf(child) >= 0; };
  GroupLayer.prototype._schedule = function () {
    if (this._scheduled) return;
    this._scheduled = true;
    var self = this;
    queueMicrotask(function () { self._scheduled = false; if (self._map) self._rebuild(); });
  };
  GroupLayer.prototype._buildData = function () {
    var feats = [];
    this._children.forEach(function (c, i) {
      if (c instanceof MarkerLayer) return;
      var props = styleProps(c.options, 'invert');
      props.__idx = i;
      if (c._kind === 'circle') {
        feats.push({ type: 'Feature', properties: props,
          geometry: { type: 'Point', coordinates: ll(c._latlngs) } });
      } else {
        var lines = c._latlngs;
        // [[lat,lng],...] か [[[lat,lng],...],...] (複数線)
        var multi = Array.isArray(lines[0]) && Array.isArray(lines[0][0]);
        feats.push({ type: 'Feature', properties: props,
          geometry: multi
            ? { type: 'MultiLineString', coordinates: lines.map(function (l) { return l.map(ll); }) }
            : { type: 'LineString', coordinates: lines.map(ll) } });
      }
    });
    return { type: 'FeatureCollection', features: feats };
  };
  GroupLayer.prototype._attach = function (map) {
    var ml = map._ml, pe = paintExprs(isLight());
    if (!ml.getSource(this._sourceId)) {
      ml.addSource(this._sourceId, { type: 'geojson', data: this._buildData(), promoteId: '__idx' });
    }
    var lid = this._sourceId + '-line', cid = this._sourceId + '-circle';
    ml.addLayer({ id: lid, type: 'line', source: this._sourceId,
      filter: ['any', ['==', ['geometry-type'], 'LineString'], ['==', ['geometry-type'], 'MultiLineString']],
      paint: { 'line-color': pe.lineColor, 'line-opacity': pe.lineOpacity, 'line-width': pe.lineWidth },
      layout: { 'line-join': 'round', 'line-cap': 'round' } });
    ml.addLayer({ id: cid, type: 'circle', source: this._sourceId,
      filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-color': pe.fillColor, 'circle-opacity': pe.fillOpacity,
               'circle-stroke-color': pe.lineColor, 'circle-stroke-opacity': pe.lineOpacity,
               'circle-stroke-width': pe.lineWidth, 'circle-radius': ['get', '__r'], 'circle-color-transition': PAINT_TRANSITION, 'circle-opacity-transition': PAINT_TRANSITION, 'circle-radius-transition': PAINT_TRANSITION } });
    this._layerIds = [lid, cid];
    this._children.forEach(function (c) { if (c instanceof MarkerLayer) c._attach(map); });
  };
  GroupLayer.prototype._rebuild = function () {
    var src = this._map && this._map._ml.getSource(this._sourceId);
    if (src) src.setData(this._buildData());
  };
  GroupLayer.prototype._detach = function (map) {
    var ml = map._ml;
    this._children.forEach(function (c) { if (c instanceof MarkerLayer) c._detach(); });
    this._layerIds.forEach(function (id) { if (ml.getLayer(id)) ml.removeLayer(id); });
    if (ml.getSource(this._sourceId)) ml.removeSource(this._sourceId);
    this._layerIds = [];
  };
  GroupLayer.prototype._applyTheme = GeoJsonLayer.prototype._applyTheme;
  GroupLayer.prototype._hit = function (idx) {
    var c = this._children[idx];
    if (!c || c instanceof MarkerLayer) return null;
    if (c.options.interactive === false) return null;
    return c;
  };

  // ---------- タイルレイヤー ----------
  function TileLayer(url, options) {
    BaseLayer.call(this);
    this._url = url;
    this.options = options || {};
  }
  TileLayer.prototype = Object.create(BaseLayer.prototype);
  TileLayer.prototype._attach = function (map) {
    var ml = map._ml;
    if (!ml.getSource('gsi')) {
      ml.addSource('gsi', { type: 'raster', tiles: [this._url], tileSize: 256,
        attribution: this.options.attribution || '地理院タイル（国土地理院）',
        maxzoom: this.options.maxZoom || 18 });
    }
    if (!ml.getLayer('gsi')) {
      // 黒テーマでは既存 MapLibre ページと同じ淡色タイルの減光表示。
      // 白テーマへの切替は ui_common.js のテーマ変換 (id='gsi') が担う。
      var light = isLight();
      ml.addLayer({ id: 'gsi', type: 'raster', source: 'gsi',
        paint: light
          ? { 'raster-opacity': 0.95, 'raster-saturation': 0, 'raster-brightness-max': 1, 'raster-contrast': 0 }
          : { 'raster-opacity': 0.45, 'raster-saturation': 0.3, 'raster-brightness-max': 0.7, 'raster-contrast': 0.9 } },
        ml.getLayer('bg') ? undefined : undefined);
      // bg の直後 (最下層) へ
      var layers = ml.getStyle().layers;
      if (layers.length > 2) ml.moveLayer('gsi', layers[1].id);
    }
  };
  TileLayer.prototype._detach = function (map) {
    if (map._ml.getLayer('gsi')) map._ml.removeLayer('gsi');
  };
  TileLayer.prototype._applyTheme = function () {};

  // ---------- 地図 ----------
  function ShimMap(id, options) {
    this._isMap = true;
    this._layers = [];       // 追加順 (後ろが上)
    this._handlers = {};
    this._popup = null; this._tooltip = null;
    options = options || {};
    var center = options.center ? ll(options.center) : [138.0, 37.5];
    var zoom = options.zoom != null ? options.zoom - 1 : 5;
    this._ml = new maplibregl.Map({
      canvasContextAttributes: { preserveDrawingBuffer: true },
      container: id, locale:{'NavigationControl.ResetBearing':'北向きに戻す','NavigationControl.ZoomIn':'拡大','NavigationControl.ZoomOut':'縮小','AttributionControl.ToggleAttribution':'出典を表示・非表示','AttributionControl.MapFeedback':'地図のフィードバック','FullscreenControl.Enter':'全画面表示','FullscreenControl.Exit':'全画面を終了','GeolocateControl.FindMyLocation':'現在地を表示','GeolocateControl.LocationNotAvailable':'現在地を取得できません','LogoControl.Title':'MapLibreのロゴ'}, /* audit-l v1227l1 L-01 */
      center: center, zoom: zoom, pitch: 0, maxPitch: 85,
      attributionControl: options.attributionControl !== false,
      style: { version: 8, sources: {}, layers: [
        { id: 'bg', type: 'background',
          paint: { 'background-color': isLight() ? '#eef3fa' : '#0b1220' } }
      ] }
    });
    if (options.zoomControl !== false) {
      this._ml.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');
    }
    this.zoomControl = { setPosition: function () {} }; // 位置は common.css が決める
    this.attributionControl = { setPrefix: function () {} };
    this._ready = false;
    this._pending = [];
    var self = this;
    this._ml.on('load', function () {
      self._ready = true;
      var pend = self._pending; self._pending = [];
      pend.forEach(function (fn) { fn(); });
      self._applyThemePaint();
    });
    this._ml.on('click', function (e) { self._dispatchClick(e); });
    var hoverRaf = 0;
    this._ml.on('mousemove', function (e) {
      if (hoverRaf) return;
      hoverRaf = requestAnimationFrame(function () { hoverRaf = 0; self._dispatchHover(e); });
    });
    this._ml.on('mouseout', function () { self._hideTooltip(); });
    // 白/黒切替: ui_common の mlApply が旧 paint を再適用する場合があるため、
    // styledata 後にも遅延して自前のテーマ paint を当て直す
    var themeTimer = 0;
    var scheduleTheme = function () {
      clearTimeout(themeTimer);
      themeTimer = setTimeout(function () { self._applyThemePaint(); }, 0);
    };
    if (window.MutationObserver) {
      new MutationObserver(scheduleTheme).observe(document.documentElement,
        { attributes: true, attributeFilter: ['data-theme'] });
    }
    this._ml.on('styledata', scheduleTheme);
  }
  ShimMap.prototype._whenReady = function (fn) {
    if (this._ready) fn(); else this._pending.push(fn);
  };
  ShimMap.prototype._applyThemePaint = function () {
    if (!this._ready) return;
    var self = this;
    this._layers.forEach(function (l) { if (l._applyTheme) l._applyTheme(self); });
    try {
      if (this._ml.getLayer('bg')) {
        this._ml.setPaintProperty('bg', 'background-color', isLight() ? '#eef3fa' : '#0b1220');
      }
    } catch (e) {}
  };
  ShimMap.prototype._addShimLayer = function (layer) {
    if (this._layers.indexOf(layer) >= 0) return layer;
    this._layers.push(layer);
    layer._map = this;
    var self = this;
    this._whenReady(function () {
      if (self._layers.indexOf(layer) < 0) return;
      if (layer instanceof ShapeLayer) {
        // 単独の点・線は暗黙グループで描く
        var g = new GroupLayer();
        g._standaloneFor = layer;
        layer._standaloneGroup = g;
        self._layers.push(g); g._map = self;
        g._children.push(layer); layer._group = g;
        g._attach(self);
      } else if (layer._attach) layer._attach(self);
      self._fireLocal('layeradd', { layer: layer });
    });
    return layer;
  };
  ShimMap.prototype._removeShimLayer = function (layer) {
    var i = this._layers.indexOf(layer);
    if (i < 0) return;
    this._layers.splice(i, 1);
    if (layer instanceof ShapeLayer && layer._standaloneGroup) {
      var g = layer._standaloneGroup;
      var gi = this._layers.indexOf(g);
      if (gi >= 0) this._layers.splice(gi, 1);
      if (this._ready) g._detach(this);
      layer._standaloneGroup = null; layer._group = null;
    } else if (this._ready && layer._detach) layer._detach(this);
    layer._map = null;
    this._fireLocal('layerremove', { layer: layer });
  };
  ShimMap.prototype._refreshStandalone = function (layer) {
    if (layer._standaloneGroup) layer._standaloneGroup._schedule();
  };
  ShimMap.prototype.addLayer = function (layer) { return this._addShimLayer(layer); };
  ShimMap.prototype.removeLayer = function (layer) { this._removeShimLayer(layer); return this; };
  ShimMap.prototype.hasLayer = function (layer) { return this._layers.indexOf(layer) >= 0; };
  ShimMap.prototype.eachLayer = function (cb) { this._layers.forEach(cb); return this; };
  ShimMap.prototype._bringToFront = function (layer) {
    var i = this._layers.indexOf(layer);
    if (i < 0) return;
    this._layers.splice(i, 1); this._layers.push(layer);
    if (!this._ready || !layer._layerIds) return;
    var ml = this._ml;
    layer._layerIds.forEach(function (id) { if (ml.getLayer(id)) ml.moveLayer(id); });
  };
  ShimMap.prototype._bringToBack = function (layer) {
    var i = this._layers.indexOf(layer);
    if (i < 0) return;
    this._layers.splice(i, 1);
    // bg/gsi の直後へ (タイルより上、他レイヤーより下)
    var insertAt = 0;
    this._layers.forEach(function (l, j) { if (l instanceof TileLayer) insertAt = j + 1; });
    this._layers.splice(insertAt, 0, layer);
    if (!this._ready || !layer._layerIds) return;
    var ml = this._ml;
    var styleLayers = ml.getStyle().layers;
    var before = null;
    for (var k = 0; k < styleLayers.length; k++) {
      var sid = styleLayers[k].id;
      if (sid !== 'bg' && sid !== 'gsi' && layer._layerIds.indexOf(sid) < 0) { before = sid; break; }
    }
    layer._layerIds.forEach(function (id) { if (ml.getLayer(id)) ml.moveLayer(id, before || undefined); });
  };
  // クリック/ホバー配布: 上のレイヤーから順に当たり判定
  ShimMap.prototype._queryTop = function (point) {
    if (!this._ready) return null;
    var ids = [];
    var owners = {};
    for (var i = this._layers.length - 1; i >= 0; i--) {
      var l = this._layers[i];
      if (!l._layerIds || l.options.interactive === false) continue;
      l._layerIds.forEach(function (id) {
        if (id.endsWith('-hl')) return;
        ids.push(id); owners[id] = l;
      });
    }
    ids = ids.filter(function (id) { return !!this._ml.getLayer(id); }, this);
    if (!ids.length) return null;
    var feats = this._ml.queryRenderedFeatures(point, { layers: ids });
    for (var j = 0; j < feats.length; j++) {
      var owner = owners[feats[j].layer.id];
      if (!owner) continue;
      var idx = feats[j].properties.__idx;
      var hit = owner._hit ? owner._hit(idx) : null;
      if (hit) return { owner: owner, hit: hit, feature: feats[j] };
    }
    return null;
  };
  ShimMap.prototype._dispatchClick = function (e) {
    var r = this._queryTop(e.point);
    if (r) {
      var hit = r.hit;
      // GeoJSON の選択強調 (setStyle された輪郭) を最上位に表示
      if (r.owner instanceof GeoJsonLayer && r.owner._hlId && this._ml.getLayer(r.owner._hlId)) {
        try { this._ml.setFilter(r.owner._hlId, ['==', ['get', '__idx'], hit._idx]); } catch (err) {}
        if (!MOTION_REDUCED) { /* 輪郭が一度だけ光る */
          var ml2 = this._ml, hlId = r.owner._hlId;
          try { ml2.setPaintProperty(hlId, 'line-width', 4.5); } catch (err) {}
          setTimeout(function () { try { if (ml2.getLayer(hlId)) ml2.setPaintProperty(hlId, 'line-width', 2.5); } catch (err) {} }, 220);
        }
      }
      hit._fire('click', { latlng: { lat: e.lngLat.lat, lng: e.lngLat.lng }, layer: hit });
      if (hit._popupHtml) this._showPopup(e.lngLat, hit._popupHtml);
      return;
    }
    this._fireLocal('click', { latlng: { lat: e.lngLat.lat, lng: e.lngLat.lng } });
  };
  ShimMap.prototype._dispatchHover = function (e) {
    var r = this._queryTop(e.point);
    var canvas = this._ml.getCanvas();
    if (r && (r.hit._tooltipHtml || r.hit._handlers.click)) {
      canvas.style.cursor = 'pointer';
    } else canvas.style.cursor = '';
    if (r && r.hit._tooltipHtml) this._showTooltip(e.lngLat, r.hit._tooltipHtml);
    else this._hideTooltip();
  };
  ShimMap.prototype._showPopup = function (lngLat, html) {
    if (this._popup) this._popup.remove();
    this._popup = new maplibregl.Popup({ closeButton: true, maxWidth: '320px' })
      .setLngLat(lngLat).setHTML(html).addTo(this._ml);
  };
  ShimMap.prototype._showTooltip = function (lngLat, html) {
    if (!this._tooltip) {
      this._tooltip = new maplibregl.Popup({ closeButton: false, closeOnClick: false,
        className: 'shim-tooltip', offset: [0, -10], maxWidth: '320px' });
    }
    this._tooltip.setLngLat(lngLat).setHTML(html);
    if (!this._tooltip.isOpen()) this._tooltip.addTo(this._ml);
  };
  ShimMap.prototype._hideTooltip = function () {
    if (this._tooltip && this._tooltip.isOpen()) this._tooltip.remove();
  };
  ShimMap.prototype.closePopup = function () { if (this._popup) this._popup.remove(); return this; };

  // イベント
  ShimMap.prototype._fireLocal = function (ev, arg) {
    var hs = this._handlers[ev] || [];
    for (var i = 0; i < hs.length; i++) hs[i](arg);
  };
  ShimMap.prototype.on = function (ev, a, b) {
    if (typeof a === 'string' && typeof b === 'function') { // MapLibre 形式 on(ev, layerId, fn)
      this._ml.on(ev, a, b);
      return this;
    }
    var self = this;
    String(ev).split(/\s+/).forEach(function (e) {
      if (e === 'layeradd' || e === 'layerremove' || e === 'click') {
        (self._handlers[e] = self._handlers[e] || []).push(a);
      } else {
        self._ml.on(e, a);
      }
    });
    return this;
  };
  ShimMap.prototype.off = function (ev, a, b) {
    if (typeof a === 'string') { this._ml.off(ev, a, b); return this; }
    if (ev) {
      String(ev).split(/\s+/).forEach(function (e) {
        delete this._handlers[e];
        try { this._ml.off(e, a); } catch (err) {}
      }, this);
    }
    return this;
  };
  ShimMap.prototype.once = function (ev, fn) { this._ml.once(ev, fn); return this; };

  // カメラ (Leaflet 互換 + MapLibre 委譲)
  ShimMap.prototype.setView = function (latlng, zoom) {
    var opts = { center: ll(latlng) };
    if (zoom != null) opts.zoom = zoom - 1;
    this._ml.jumpTo(opts);
    return this;
  };
  ShimMap.prototype.panTo = function (latlng) { this._ml.panTo(ll(latlng)); return this; };
  ShimMap.prototype.flyTo = function (latlng, zoom) {
    this._ml.flyTo({ center: ll(latlng), zoom: zoom != null ? zoom - 1 : undefined });
    return this;
  };
  ShimMap.prototype.setZoom = function (z) { this._ml.setZoom(z - 1); return this; };
  ShimMap.prototype.getZoom = function () { return this._ml.getZoom(); };
  ShimMap.prototype.getCenter = function () {
    var c = this._ml.getCenter();
    return { lat: c.lat, lng: c.lng };
  };
  ShimMap.prototype.fitBounds = function (bounds, options) {
    options = options || {};
    var b = bounds;
    if (Array.isArray(b)) b = new Bounds(ll(b[0]), ll(b[1]));
    if (!b || !b.isValid || !b.isValid()) return this;
    var padding = 20;
    if (Array.isArray(options.padding)) {
      padding = { top: options.padding[1], bottom: options.padding[1],
                  left: options.padding[0], right: options.padding[0] };
    } else if (options.paddingTopLeft || options.paddingBottomRight) {
      var tl = options.paddingTopLeft || [0, 0], br = options.paddingBottomRight || [0, 0];
      padding = { left: tl[0], top: tl[1], right: br[0], bottom: br[1] };
    }
    this._ml.fitBounds([b._sw, b._ne], { padding: padding, duration: 0 });
    return this;
  };
  ShimMap.prototype.getBounds = function () {
    var b = this._ml.getBounds();
    return new Bounds([b.getWest(), b.getSouth()], [b.getEast(), b.getNorth()]);
  };
  ShimMap.prototype.invalidateSize = function () { this._ml.resize(); return this; };
  ShimMap.prototype.getSize = function () {
    var c = this._ml.getContainer();
    return { x: c.clientWidth, y: c.clientHeight };
  };
  ShimMap.prototype.getContainer = function () { return this._ml.getContainer(); };
  ShimMap.prototype.latLngToContainerPoint = function (latlng) {
    var p = this._ml.project(ll(latlng));
    return { x: p.x, y: p.y };
  };
  ShimMap.prototype.containerPointToLatLng = function (pt) {
    var c = this._ml.unproject([pt.x, pt.y]);
    return { lat: c.lat, lng: c.lng };
  };
  // MapLibre 委譲 (ui_common のカメラ記憶・傾き・テーマ変換用)
  ['getPitch', 'getBearing', 'setPitch', 'setBearing', 'easeTo', 'jumpTo', 'flyToMl',
   'getStyle', 'getLayer', 'getSource', 'setPaintProperty', 'setLayoutProperty',
   'setFilter', 'queryRenderedFeatures', 'addControl', 'resize', 'getCanvas',
   'isStyleLoaded', 'project', 'unproject', 'moveLayer'].forEach(function (name) {
    if (name === 'flyToMl') return;
    ShimMap.prototype[name] = function () {
      return this._ml[name].apply(this._ml, arguments);
    };
  });
  // addLayer は Leaflet 形式 (レイヤーオブジェクト) を優先。
  // ui_common が MapLibre 形式で上書きしてもページ側の呼び出しは無い。
  ShimMap.prototype.addSource = function () { return this._ml.addSource.apply(this._ml, arguments); };
  ShimMap.prototype.removeSource = function () { return this._ml.removeSource.apply(this._ml, arguments); };

  // ---------- L 名前空間 ----------
  window.L = {
    map: function (id, options) { return new ShimMap(id, options); },
    tileLayer: function (url, options) { return new TileLayer(url, options); },
    geoJSON: function (data, options) { return new GeoJsonLayer(data, options); },
    geoJson: function (data, options) { return new GeoJsonLayer(data, options); },
    circleMarker: function (latlng, options) { return new ShapeLayer('circle', latlng, options); },
    circle: function (latlng, options) { return new ShapeLayer('circle', latlng, options); },
    polyline: function (latlngs, options) { return new ShapeLayer('line', latlngs, options); },
    polygon: function (latlngs, options) {
      var ring = latlngs.map(function (p) { return [p[1], p[0]]; });
      return new GeoJsonLayer({ type: 'Feature', properties: {},
        geometry: { type: 'Polygon', coordinates: [ring] } }, { style: options });
    },
    marker: function (latlng, options) { return new MarkerLayer(latlng, options); },
    divIcon: function (options) { return options || {}; },
    layerGroup: function (layers) {
      var g = new GroupLayer();
      (layers || []).forEach(function (l) { g.addLayer(l); });
      return g;
    },
    canvas: function () { return {}; },
    svg: function () { return {}; },
    latLngBounds: function (pts) {
      if (!pts || !pts.length) return new Bounds(null, null);
      var b = [Infinity, Infinity, -Infinity, -Infinity];
      pts.forEach(function (p) {
        var c = ll(p);
        if (c[0] < b[0]) b[0] = c[0];
        if (c[1] < b[1]) b[1] = c[1];
        if (c[0] > b[2]) b[2] = c[0];
        if (c[1] > b[3]) b[3] = c[1];
      });
      return new Bounds([b[0], b[1]], [b[2], b[3]]);
    },
    latLng: function (lat, lng) { return { lat: lat, lng: lng }; },
    control: { zoom: function () { return { addTo: function () {} }; } },
    version: 'shim-maplibre'
  };
})();
