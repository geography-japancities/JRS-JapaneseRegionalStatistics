// 共通UIアドオン（2026-12-16 タブ小さな修正）
// 全ページ共通: <script src="ui_common.js"></script> を </body> 直前に1行追加するだけ。
//  - 黒⇔白テーマ切替（localStorage 'geo_theme' に保持。初期適用は各HTML head の
//    インラインスクリプトが data-theme を付けるため描画前に決まる＝FOUC対策）
//  - マップのカメラ位置・傾き記憶（sessionStorage 'geo_camera'。
//    小タブ移動・ページ間移動後も中心/ズーム、MapLibreはpitch/bearingも継続）
//  - MapLibreページに傾きボタン（傾き＋/−/リセット）。Leafletは2Dのため傾き不可（位置・ズームのみ）
//  - 色スケール共通関数 window.GeoScale（1色濃淡／2色発散の機械判定つき）
// 既存の描画・データ・定義には触れない。
(function () {
  'use strict';
  if (window.__UI_COMMON__) return;
  window.__UI_COMMON__ = true;

  // ---------- 色スケール（共通5） ----------
  // 0から増えるタイプ＝1色濃淡（sequential）。±がある・比率が1を境に意味が変わる
  // タイプ＝2色発散（diverging、中心は白に近い色）。
  var SEQ = ['#f7fbff', '#deebf7', '#c6dbef', '#9ecae1', '#6baed6', '#4292c6', '#2171b5', '#08519c', '#08306b'];
  var DIV_NEG = ['#67001f', '#b2182b', '#d6604d', '#f4a582', '#fddbc7']; // 中心から遠い順
  var DIV_POS = ['#d1e5f0', '#92c5de', '#4393c3', '#2166ac', '#053061'];
  function lerpColor(a, b, t) {
    var pa = [1, 3, 5].map(function (i) { return parseInt(a.substr(i, 2), 16); });
    var pb = [1, 3, 5].map(function (i) { return parseInt(b.substr(i, 2), 16); });
    return 'rgb(' + pa.map(function (v, i) { return Math.round(v + (pb[i] - v) * t); }).join(',') + ')';
  }
  function ramp(stops, t) {
    t = Math.max(0, Math.min(1, t));
    var x = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x));
    return lerpColor(stops[i], stops[i + 1], x - i);
  }
  // 指標の性質判定（機械的）: 値域が負と正にまたがる、または
  // 指標名が増減・差・比率系で中心値（0または1）を境に意味が反転するものは発散型。
  var DIV_NAME = /(増減|変化率|差分|収支|昼夜間|流入超過|転入超過|社会増減|自然増減|前年比|対前年|偏差)/;
  window.GeoScale = {
    sequential: function (v, min, max) {
      if (v == null || !isFinite(v)) return null;
      var t = max > min ? (v - min) / (max - min) : 0;
      // 白背景では濃い方、黒背景では明るい方が大きい側になるよう向きを揃える
      var light = document.documentElement.getAttribute('data-theme') === 'light';
      return ramp(SEQ, light ? t : 1 - t);
    },
    diverging: function (v, center, extent) {
      if (v == null || !isFinite(v) || !extent) return null;
      var t = Math.max(-1, Math.min(1, (v - center) / extent));
      return t < 0 ? ramp(DIV_NEG.slice().reverse(), -t) : ramp(DIV_POS, t);
    },
    // values: 数値配列, name: 指標名 → {type:'seq'|'div', center, min, max, extent, color(v)}
    classify: function (values, name) {
      var vs = values.filter(function (v) { return v != null && isFinite(v); });
      if (!vs.length) return { type: 'seq', min: 0, max: 0, color: function () { return null; } };
      var min = Math.min.apply(null, vs), max = Math.max.apply(null, vs);
      var isRatio = /比率|倍率/.test(name || '') && min < 1 && max > 1;
      var isDiv = (min < 0 && max > 0) || isRatio || (DIV_NAME.test(name || '') && min < max);
      var center = isRatio ? 1 : 0;
      var extent = Math.max(Math.abs(min - center), Math.abs(max - center)) || 1;
      var self = this;
      return {
        type: isDiv ? 'div' : 'seq', center: center, min: min, max: max, extent: extent,
        color: function (v) {
          return isDiv ? self.diverging(v, center, extent) : self.sequential(v, min, max);
        }
      };
    }
  };

  // ---------- テーマ切替（共通2） ----------
  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }
  function applyTheme(t) {
    if (t === 'light') document.documentElement.setAttribute('data-theme', 'light');
    else document.documentElement.removeAttribute('data-theme');
    try { localStorage.setItem('geo_theme', t); } catch (e) { /* file://等で不可なら保持なし */ }
    var b = document.getElementById('themeBtn');
    if (b) b.textContent = t === 'light' ? '黒背景' : '白背景';
    if (window.__geoOnTheme) window.__geoOnTheme(t);
  }
  function addThemeButton() {
    if (document.getElementById('themeBtn')) return;
    var btn = document.createElement('button');
    btn.id = 'themeBtn';
    btn.type = 'button';
    btn.title = 'ページ全体の配色を黒⇔白で切り替える';
    btn.textContent = currentTheme() === 'light' ? '黒背景' : '白背景';
    btn.addEventListener('click', function () {
      applyTheme(currentTheme() === 'light' ? 'dark' : 'light');
    });
    var bar = document.getElementById('bar');
    if (bar) bar.appendChild(btn);
    else { btn.className = 'themeBtnFixed'; document.body.appendChild(btn); }
  }

  // ---------- カメラ記憶＋傾き（共通3） ----------
  var CAM_KEY = 'geo_camera';
  var PITCH_KEY = 'geo_pitch'; // 傾き専用キー: Leaflet側の保存で上書き・初期化されないよう分離
  function loadPitch() {
    try { return JSON.parse(sessionStorage.getItem(PITCH_KEY) || 'null'); } catch (e) { /* fallthrough */ }
    try { return JSON.parse(localStorage.getItem(PITCH_KEY) || 'null'); } catch (e) { return null; }
  }
  function loadCam() {
    var cam = null;
    try { cam = JSON.parse(sessionStorage.getItem(CAM_KEY) || 'null'); } catch (e) { /* fallthrough */ }
    if (!cam) { try { cam = JSON.parse(localStorage.getItem(CAM_KEY) || 'null'); } catch (e) { cam = null; } }
    // 傾きは専用キーを正とする（カメラ側に古い値が残っていてもそちらを優先）
    var p = loadPitch();
    if (p && isFinite(p.pitch)) {
      cam = cam || {};
      cam.pitch = p.pitch; cam.bearing = isFinite(p.bearing) ? p.bearing : 0;
    }
    return cam;
  }
  function saveCam(c) {
    // session/local 両方へ書く（タブを閉じて開き直しても傾き・位置が残る）
    try { sessionStorage.setItem(CAM_KEY, JSON.stringify(c)); } catch (e) { /* noop */ }
    try { localStorage.setItem(CAM_KEY, JSON.stringify(c)); } catch (e) { /* 保持不可なら諦める */ }
  }
  function savePitch(pitch, bearing) {
    var v = JSON.stringify({ pitch: pitch, bearing: bearing });
    try { sessionStorage.setItem(PITCH_KEY, v); } catch (e) { /* noop */ }
    try { localStorage.setItem(PITCH_KEY, v); } catch (e) { /* noop */ }
  }
  function isMapLibre(m) { return m && typeof m.getPitch === 'function' && typeof m.easeTo === 'function'; }
  function isLeaflet(m) { return m && typeof m.getCenter === 'function' && typeof m.setView === 'function' && !isMapLibre(m); }

  function addTiltButtons(m) {
    if (!isMapLibre(m) || document.getElementById('tiltCtl')) return;
    var bar = document.getElementById('bar');
    if (!bar) return;
    var wrap = document.createElement('span');
    wrap.id = 'tiltCtl';
    wrap.innerHTML = '傾き <button type="button" data-tilt="-15" title="傾きを浅くする">−</button>' +
      '<button type="button" data-tilt="15" title="傾きを深くする">＋</button>' +
      '<button type="button" data-tilt="reset" title="傾き・向きを戻す">リセット</button>';
    wrap.addEventListener('click', function (ev) {
      var v = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-tilt');
      if (!v) return;
      if (v === 'reset') m.easeTo({ pitch: 0, bearing: 0, duration: 300 });
      else m.easeTo({ pitch: Math.max(0, Math.min(70, m.getPitch() + parseInt(v, 10))), duration: 300 });
    });
    bar.appendChild(wrap);
  }


  // スマホ(<=700px)では左パネルが地図左側をほぼ覆うため、左下のズームと
  // 重ならないようパネルの最大高さを実測で制限する（本文は内部スクロール）。
  // デスクトップはCSSでパネル右隣に置くためここでは何もしない。
  function layoutZoom() {
    var ctl = document.getElementById('ctlPanel');
    var mapEl = document.getElementById('map');
    if (!ctl || !mapEl) return;
    if (window.innerWidth > 700) {
      if (ctl.dataset.geoZoomCap) { ctl.style.maxHeight = ''; delete ctl.dataset.geoZoomCap; }
      return;
    }
    // スマホ版(v1219m): ズームは地図右上へ移し、パネル高さはCSS(56dvh)で制限するため
    // ここでの実測キャップは不要（旧キャップが残っていたら外す）
    if (ctl.dataset.geoZoomCap) { ctl.style.maxHeight = ''; delete ctl.dataset.geoZoomCap; }
    return;
    var mr = mapEl.getBoundingClientRect(), cr = ctl.getBoundingClientRect();
    if (!(mr.height > 0) || !(cr.top > 0)) return;
    var avail = Math.floor(mr.bottom - 140 - cr.top); // 左下ズーム(Leaflet約86px/MapLibre約118px)+余白
    if (avail >= 48) {
      ctl.style.maxHeight = avail + 'px';
      ctl.dataset.geoZoomCap = '1';
    }
  }
  window.__geoLayoutZoom = layoutZoom;
  var layoutZoomTimer = null;
  window.addEventListener('resize', function () {
    if (layoutZoomTimer) return;
    layoutZoomTimer = setTimeout(function () { layoutZoomTimer = null; layoutZoom(); }, 120);
  });

  function hookMap(m) {
    if (!m || m.__geoCamHooked) return;
    m.__geoCamHooked = true;
    var cam = loadCam();
    // 復元: 保存済みカメラがあれば初期表示位置を上書きする（小タブ・ページ移動後も継続）
    if (cam && isFinite(cam.lat) && isFinite(cam.lng) && isFinite(cam.zoom)) {
      try {
        if (isMapLibre(m)) {
          m.jumpTo({ center: [cam.lng, cam.lat], zoom: cam.zoom,
                     pitch: cam.pitch || 0, bearing: cam.bearing || 0 });
        } else if (isLeaflet(m)) {
          m.setView([cam.lat, cam.lng], cam.zoom, { animate: false });
        }
      } catch (e) { /* 復元失敗時は既定位置のまま */ }
    }
    var save = function () {
      try {
        if (isMapLibre(m)) {
          var c = m.getCenter();
          savePitch(m.getPitch(), m.getBearing());
          saveCam({ lat: c.lat, lng: c.lng, zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing() });
        } else if (isLeaflet(m)) {
          var c2 = m.getCenter();
          var prev = loadCam() || {};
          // Leafletは傾きを持てないため、MapLibre側で付けた傾き・向きは保持したまま位置だけ更新
          saveCam({ lat: c2.lat, lng: c2.lng, zoom: m.getZoom(),
                    pitch: prev.pitch || 0, bearing: prev.bearing || 0 });
        }
      } catch (e) { /* 保存失敗は無視 */ }
    };
    if (typeof m.on === 'function') { m.on('moveend', save); }
    // 拡大縮小ボタン定位置化: Leafletの左下配置ページも左上へ統一する
    // （位置の詳細は css/common.css の v1218 節。左パネル右隣／スマホは左下）
    try { if (isLeaflet(m) && m.zoomControl && m.zoomControl.setPosition) m.zoomControl.setPosition('topleft'); } catch (e) { /* noop */ }
    layoutZoom();
    setTimeout(layoutZoom, 1000);
    setTimeout(layoutZoom, 3000);
    addTiltButtons(m);
    if (window.__geoHookMapTheme) window.__geoHookMapTheme(m);
  }


  // ---------- 地図本体の白テーマ連動（2026-12-16 担当A） ----------
  // MapLibre: 背景/ラスター/陰影/境界/塗り分け/選択線を白基調へ変換する。
  // 塗り分け色は原則「黒背景で明るい＝大きい・優れている」を白背景では
  // 「濃い＝大きい・優れている」へ明度反転する。ただし次の例外は反転すると
  // 意味が壊れるため明度圧縮（向き維持）に留める:
  //  - 発散型（中心 #f7f7f7 を含む）: 中心を明るく保ち両端を濃くする
  //  - 既に「濃い＝大きい」の例外（災害の重なり数 #450a0a 終端、
  //    用途地域パッチ数 #041f45 終端）: 向きを維持する
  // 凡例スウォッチも同じ判定で変換し、凡例文言「明るいほど」は
  // 反転した凡例でのみ「濃いほど」へ言い換える（黒へ戻すと復元）。
  // Leaflet: SVGポリゴンの fill/stroke を同様に変換。Canvas描画ページ
  // （facility/tourism/traffic）はオーバーレイ全体へ反転フィルタを掛ける。
  // 傾き: Leafletは2Dで真の傾き（pitch）を持てない。疑似傾きプレビューは
  // 2026-12-18に廃止。MapLibre側で付けた pitch/bearing は専用キー
  // 'geo_pitch' に保持され、Leafletページを挟んでも引き継がれる。
  var GEO_NODATA = { '#3a4a63': 1, '#39424e': 1, '#1a2436': 1, '#26303d': 1, '#3d3d3d': 1 };
  function geoParseColor(c) {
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
  function geoHsl(rgb) {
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
  function geoRgbStr(h, s, l) {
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
  // mode: 'invert'=明度反転 / 'compress'=向き維持で明度圧縮 / 'line'=線用に中明度へ
  function geoTransformColor(c, mode) {
    if (typeof c !== 'string') return c;
    var key = c.trim().toLowerCase();
    if (GEO_NODATA[key]) return '#d8dde6'; // データなしは白背景では薄灰
    if (key === '#f7f7f7') return '#f2f2f2'; // 発散型の中心は明るいまま
    if (key === '#ffd94d') return '#c77400'; // 選択・強調の黄は白背景で見える橙茶へ
    var rgb = geoParseColor(c);
    if (!rgb) return c;
    var hsl = geoHsl(rgb), h = hsl[0], s = hsl[1], l = hsl[2];
    if (s > 0.04) s = Math.min(1, s * 1.3 + 0.05);
    if (mode === 'line') { l = 0.27 + (1 - l) * 0.26; s *= 0.55; }
    else if (mode === 'compress') l = 0.16 + l * 0.52;
    else l = 0.16 + (1 - l) * 0.64;
    return geoRgbStr(h, s, l);
  }
  function geoCollectColors(v, out) {
    if (typeof v === 'string') { if (geoParseColor(v)) out.push(v.trim().toLowerCase()); }
    else if (Array.isArray(v)) v.forEach(function (x) { geoCollectColors(x, out); });
    return out;
  }
  function geoScaleMode(colors) {
    // 発散型の中心色、または既に濃い方が大きい例外スケールは反転しない
    if (colors.indexOf('#f7f7f7') >= 0) return 'compress';
    if (colors.indexOf('#450a0a') >= 0 || colors.indexOf('#041f45') >= 0) return 'compress';
    return 'invert';
  }
  function geoTransformValue(v, mode) {
    if (typeof v === 'string') return geoParseColor(v) ? geoTransformColor(v, mode) : v;
    if (Array.isArray(v)) return v.map(function (x) { return geoTransformValue(x, mode); });
    return v;
  }

  // ----- MapLibre 本体のテーマ変換 -----
  var mlState = null;
  function mlTransformPaint(id, prop, raw) {
    var light = currentTheme() === 'light';
    if (id === 'bg' && prop === 'background-color') return light ? '#eef3fa' : '#0b1220';
    if (id === 'gsi') {
      // 地図タイルも白黒切替: 両テーマで低彩度にし、明暗だけ反転する
      if (prop === 'raster-opacity') return light ? Math.max(typeof raw === 'number' ? raw : 0, 0.9) : 0.5;
      if (prop === 'raster-brightness-max') return light ? 1 : 0.62;
      if (prop === 'raster-saturation') return -0.85;
      if (prop === 'raster-contrast') return light ? 0 : 0.1;
      return raw;
    }
    if (id === 'shade') {
      if (!light) return raw;
      if (prop === 'hillshade-shadow-color') return '#7d8ea3';
      if (prop === 'hillshade-highlight-color') return '#ffffff';
      if (prop === 'hillshade-accent-color') return '#b9c9de';
      if (prop === 'hillshade-exaggeration' && typeof raw === 'number') return raw * 0.8;
      return raw;
    }
    if (!light) return raw;
    if (prop === 'fill-color' || prop === 'circle-color' || prop === 'fill-outline-color' || prop === 'icon-color') {
      if (raw === '#ffffff') return '#35507a'; // ほぼ透明の下地塗り
      if (raw === '#16283c') return '#dbe7f5'; // データなし下地
      return geoTransformValue(raw, geoScaleMode(geoCollectColors(raw, [])));
    }
    if (prop === 'line-color' || prop === 'circle-stroke-color') return geoTransformValue(raw, 'line');
    if (prop === 'text-color') return geoTransformValue(raw, 'line');
    if (prop === 'text-halo-color') return '#ffffff';
    return raw;
  }
  function mlApply() {
    if (!mlState) return;
    var light = currentTheme() === 'light', m = mlState.map;
    Object.keys(mlState.raw).forEach(function (k) {
      var i = k.lastIndexOf('|'), id = k.slice(0, i), prop = k.slice(i + 1);
      try {
        if (m.getLayer && !m.getLayer(id)) return;
        mlState.origSet.call(m, id, prop, mlTransformPaint(id, prop, mlState.raw[k]));
      } catch (e) { /* レイヤー未生成等は次回 styledata で再適用 */ }
    });
  }
  function mlCapture(m) {
    var added = false;
    try {
      var st = m.getStyle && m.getStyle();
      if (st && st.layers) st.layers.forEach(function (l) {
        if (!l.paint) return;
        Object.keys(l.paint).forEach(function (p) {
          var k = l.id + '|' + p;
          if (!(k in mlState.raw)) { mlState.raw[k] = l.paint[p]; added = true; }
        });
      });
    } catch (e) { /* スタイル未読込時は load 後に再試行 */ }
    return added;
  }
  function hookMapLibreTheme(m) {
    if (mlState && mlState.map === m) { mlCapture(m); mlApply(); return; }
    mlState = { map: m, raw: {}, origSet: m.setPaintProperty, origAdd: m.addLayer };
    m.setPaintProperty = function (id, prop, value) {
      mlState.raw[id + '|' + prop] = value;
      var v = mlTransformPaint(id, prop, value);
      return mlState.origSet.call(m, id, prop, v);
    };
    m.addLayer = function (def) {
      var r = mlState.origAdd.apply(m, arguments);
      if (def && def.id && def.paint) {
        Object.keys(def.paint).forEach(function (p) { mlState.raw[def.id + '|' + p] = def.paint[p]; });
        if (currentTheme() === 'light') mlApply();
      }
      return r;
    };
    mlCapture(m);
    mlApply();
    if (typeof m.on === 'function') {
      m.on('load', function () { mlCapture(m); mlApply(); });
      m.on('styledata', function () { if (mlCapture(m)) mlApply(); });
    }
  }

  // ----- 凡例スウォッチ＋文言のテーマ変換 -----
  var GEO_TEXT_PAIRS = [['明るいほど', '濃いほど'], ['明るい方', '濃い方'], ['を明るく', 'を濃く'], ['明るい＝大きい', '濃い＝大きい'], ['明るい=大きい', '濃い=大きい']];
  function legendContainers() {
    var list = [], seen = [];
    document.querySelectorAll('#legend, [id$="Legend"], [id$="legend"]').forEach(function (el) {
      if (seen.indexOf(el) < 0 && !el.closest('#panel')) { seen.push(el); list.push(el); }
    });
    return list;
  }
  function legendApply() {
    var light = currentTheme() === 'light';
    legendContainers().forEach(function (box) {
      var sws = Array.prototype.slice.call(box.querySelectorAll('.sw'));
      var raws = sws.map(function (el) {
        var cur = el.style.background || el.style.backgroundColor || '';
        if (el.dataset.geoRawBg && cur && cur !== el.dataset.geoAppliedBg && cur !== el.dataset.geoRawBg) {
          el.dataset.geoRawBg = cur; // ページ側が直接書き換えたら新しい原色として扱う
        }
        if (!el.dataset.geoRawBg && cur) el.dataset.geoRawBg = cur;
        return el.dataset.geoRawBg || '';
      });
      var mode = geoScaleMode(raws.map(function (c) { return (c || '').trim().toLowerCase(); }));
      sws.forEach(function (el, i) {
        if (!raws[i]) return;
        var v = light ? geoTransformColor(raws[i], mode) : raws[i];
        if ((el.style.background || '') !== v) el.style.background = v;
        el.dataset.geoAppliedBg = el.style.background;
      });
      // 文言: 反転した凡例だけ「明るいほど」→「濃いほど」。黒へ戻したら復元。
      var walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      var nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      if (light && mode === 'invert') {
        var swapped = false;
        nodes.forEach(function (n) {
          GEO_TEXT_PAIRS.forEach(function (pr) {
            if (n.nodeValue.indexOf(pr[0]) >= 0) { n.nodeValue = n.nodeValue.split(pr[0]).join(pr[1]); swapped = true; }
          });
        });
        if (swapped) box.dataset.geoTextSwapped = '1';
      } else if (!light && box.dataset.geoTextSwapped) {
        nodes.forEach(function (n) {
          GEO_TEXT_PAIRS.forEach(function (pr) {
            if (n.nodeValue.indexOf(pr[1]) >= 0) n.nodeValue = n.nodeValue.split(pr[1]).join(pr[0]);
          });
        });
        delete box.dataset.geoTextSwapped;
      }
    });
  }
  var legendTimer = null;
  function legendSchedule() {
    if (legendTimer) return;
    legendTimer = setTimeout(function () { legendTimer = null; legendApply(); }, 60);
  }
  function legendObserve() {
    legendApply();
    if (window.__geoLegendObs) return;
    window.__geoLegendObs = true;
    if (!window.MutationObserver) return;
    var obs = new MutationObserver(legendSchedule);
    legendContainers().forEach(function (box) { obs.observe(box, { childList: true, subtree: true }); });
    var bar = document.getElementById('bar');
    if (bar) obs.observe(bar, { childList: true, subtree: true });
  }

  // ----- Leaflet SVGポリゴンのテーマ変換 -----
  var lfState = null;
  function lfPathApplyOne(el) {
    var light = currentTheme() === 'light';
    [['fill', 'invert', 'geoRawFill', 'geoAppliedFill'],
     ['stroke', 'line', 'geoRawStroke', 'geoAppliedStroke']].forEach(function (cfg) {
      var cur = el.getAttribute(cfg[0]);
      if (!cur || cur === 'none') return;
      if (el.dataset[cfg[2]] && cur !== el.dataset[cfg[3]] && cur !== el.dataset[cfg[2]]) {
        el.dataset[cfg[2]] = cur;
      }
      if (!el.dataset[cfg[2]]) el.dataset[cfg[2]] = cur;
      var v = light ? geoTransformColor(el.dataset[cfg[2]], cfg[1]) : el.dataset[cfg[2]];
      if (cur !== v) el.setAttribute(cfg[0], v);
      el.dataset[cfg[3]] = el.getAttribute(cfg[0]);
    });
  }
  function lfApply() {
    if (!lfState) return;
    lfState.container.querySelectorAll('.leaflet-overlay-pane path').forEach(lfPathApplyOne);
  }
  var lfTimer = null;
  function lfSchedule() {
    if (lfTimer) return;
    lfTimer = setTimeout(function () { lfTimer = null; lfApply(); }, 60);
  }
  function hookLeafletTheme(m) {
    if (lfState && lfState.map === m) { lfApply(); return; }
    var container = null;
    try { container = m.getContainer(); } catch (e) { /* 取得不可なら何もしない */ }
    if (!container) return;
    lfState = { map: m, container: container };
    // Canvas描画ページは個別パスが無いためオーバーレイ全体へフィルタ（CSS側）
    setTimeout(function () {
      if (container.querySelector('.leaflet-overlay-pane canvas')) container.classList.add('geoCanvasMap');
      lfApply();
    }, 800);
    lfApply();
    if (window.MutationObserver) {
      var obs = new MutationObserver(lfSchedule);
      obs.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['fill', 'stroke'] });
    }
    if (typeof m.on === 'function') m.on('layeradd', lfSchedule);
  }

  window.__geoOnTheme = function () { mlApply(); lfApply(); legendApply(); };
  window.__geoHookMapTheme = function (m) {
    if (isMapLibre(m)) hookMapLibreTheme(m);
    else if (isLeaflet(m)) { hookLeafletTheme(m); }
    legendObserve();
  };


  // ---------- 左パネル（操作・凡例）の大きさ変更（2026-12-16） ----------
  // 右辺・下辺・右下角のハンドルをドラッグして幅・高さを変更できる。
  // 最小/最大制限つき、localStorage に保持し次回・他ページでも同じ大きさ。
  // ハンドルは固定配置で、文字数変化でボタン位置が動くことはない。
  function geoMakeResizable(panel, key, defW) {
    if (!panel || panel.dataset.geoResizable) return;
    panel.dataset.geoResizable = '1';
    var MINW = 220, MINH = 120;
    function maxW() { return Math.max(MINW, Math.min(680, window.innerWidth - 24)); }
    function maxH() {
      // パネル上端（タブの下）から画面下端まで。保持値が異常でも画面外へ伸ばさない
      var top = panel.getBoundingClientRect().top;
      if (!(top >= 0 && top < window.innerHeight)) top = 10;
      return Math.max(MINH, window.innerHeight - top - 12);
    }
    function apply(w, h) {
      w = (typeof w === 'number' && isFinite(w) && w > 0) ? w : null;
      h = (typeof h === 'number' && isFinite(h) && h > 0) ? h : null;
      if (w) {
        w = Math.round(Math.max(MINW, Math.min(maxW(), w)));
        panel.style.width = w + 'px';
        panel.style.maxWidth = 'calc(100vw - 20px)';
        if (panel.id === 'ctlPanel') {
          document.documentElement.style.setProperty('--geo-ctl-w', w + 'px');
        }
      }
      if (h) {
        h = Math.round(Math.max(MINH, Math.min(maxH(), h)));
        panel.style.height = h + 'px';
        panel.style.maxHeight = maxH() + 'px';
      }
    }
    try {
      var saved = JSON.parse(localStorage.getItem(key) || 'null');
      if (saved && (saved.w || saved.h)) apply(saved.w, saved.h);
      else if (defW && window.innerWidth > 720) apply(defW, null);
    } catch (e) { /* localStorage不可でも動作継続 */ }
    ['e', 's', 'se'].forEach(function (dir) {
      var hd = document.createElement('div');
      hd.className = 'geoResizeHandle geoResize-' + dir;
      hd.title = 'ドラッグでパネルの大きさを変更（ダブルクリックで既定に戻す）';
      hd.setAttribute('aria-hidden', 'true');
      panel.appendChild(hd);
      hd.addEventListener('pointerdown', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        var r = panel.getBoundingClientRect();
        var sx = ev.clientX, sy = ev.clientY, sw = r.width, sh = r.height;
        try { hd.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
        function move(e2) {
          apply(dir.indexOf('e') >= 0 ? sw + (e2.clientX - sx) : null,
                dir.indexOf('s') >= 0 ? sh + (e2.clientY - sy) : null);
        }
        function up() {
          hd.removeEventListener('pointermove', move);
          hd.removeEventListener('pointerup', up);
          hd.removeEventListener('pointercancel', up);
          try {
            var r2 = panel.getBoundingClientRect();
            localStorage.setItem(key, JSON.stringify({ w: Math.round(r2.width), h: Math.round(r2.height) }));
          } catch (e) { /* noop */ }
          try {
            if (window.map) {
              if (window.map.invalidateSize) window.map.invalidateSize();
              else if (window.map.resize) window.map.resize();
            }
          } catch (e) { /* noop */ }
          layoutZoom();
        }
        hd.addEventListener('pointermove', move);
        hd.addEventListener('pointerup', up);
        hd.addEventListener('pointercancel', up);
      });
    });
    // 保持高さが中身より大きく空きが目立つ場合は中身に合わせて縮める（2026-12-17）。
    // 説明ボックス修正後もパネル自体が巨大な空箱に見える経路への対策。
    // 読込直後の1回だけ（遅延読込の説明ボックス出現後）。ユーザーがドラッグしたら実行しない。
    // 2026-12-29 再発確認で判明: 旧判定は子要素の下端を測っていたが、
    // #ctlPanelBody は flex:1 でパネル高さまで伸びるため下端が常にパネル下端と
    // 一致し、縮小が一度も効かなかった（ドラッグで伸ばす→再読込で空きが残る）。
    // 高さを一時的に auto にして中身の実高さを直接測る方式に変更した。
    // 同一タスク内で測って戻すため、画面に一瞬映ることはない。
    var userDragged = false;
    panel.addEventListener('pointerdown', function (ev) {
      if (ev.target.classList && ev.target.classList.contains('geoResizeHandle')) userDragged = true;
    }, true);
    setTimeout(function () {
      if (userDragged || !panel.style.height) return;
      if (panel.classList.contains('closed')) return; // 閉じている時は保持値を消さない
      var pr = panel.getBoundingClientRect();
      if (!(pr.height > 0)) return;
      var prevH = panel.style.height, prevMaxH = panel.style.maxHeight;
      panel.style.height = 'auto';
      panel.style.maxHeight = 'none';
      var needed = Math.round(panel.getBoundingClientRect().height);
      if (pr.height - needed > 90 && needed >= MINH) {
        apply(null, needed);
        try {
          var r2 = panel.getBoundingClientRect();
          localStorage.setItem(key, JSON.stringify({ w: Math.round(r2.width), h: Math.round(r2.height) }));
        } catch (e) { /* noop */ }
      } else {
        panel.style.height = prevH;
        panel.style.maxHeight = prevMaxH;
      }
    }, 3000);
    // 画面が小さくなったら保持サイズを画面内に収め直す（異常な保持値対策）
    window.addEventListener('resize', function () {
      var r = panel.getBoundingClientRect();
      if (panel.style.width) apply(Math.min(r.width, maxW()), null);
      if (panel.style.height) apply(null, Math.min(r.height, maxH()));
    });
    // ダブルクリックで既定サイズに戻す
    panel.addEventListener('dblclick', function (ev) {
      if (!ev.target.classList || !ev.target.classList.contains('geoResizeHandle')) return;
      panel.style.width = ''; panel.style.height = '';
      document.documentElement.style.removeProperty('--geo-ctl-w');
      try { localStorage.removeItem(key); } catch (e) { /* noop */ }
    });
  }
  window.__geoMakeResizable = geoMakeResizable;
  function initPanelResize() {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      var p = document.getElementById('ctlPanel');
      if (p) { geoMakeResizable(p, 'geo_ctl_panel_size', 300); clearInterval(t); }
      else if (tries > 40) clearInterval(t);
    }, 100);
  }

  // ---------- スマホ版対応（2026-12-19 ui v1219m） ----------
  // 地図最優先: 操作・凡例は既定折りたたみ、右パネルは下部シート（既定は
  // 見出しだけ、自治体選択等で中身が書き換わったら自動で開く）、
  // アクティブなタブは横スクロール行の中央へ寄せる。
  // レイアウト本体は css/common.css の @media(max-width:700px) 側。
  function isMobile() { return window.innerWidth <= 700; }
  function scrollActiveTabs() {
    if (!isMobile()) return;
    document.querySelectorAll('#tabs a.active,#midtabs a.active,#subtabs a.active').forEach(function (a) {
      try { a.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { /* noop */ }
    });
  }
  function setupPanelSheet() {
    var panel = document.getElementById('panel');
    if (!panel || panel.dataset.geoSheet) return;
    panel.dataset.geoSheet = '1';
    document.body.classList.add('geo-panel-closed');
    function updateBtn() {
      var b = panel.querySelector('#geoPanelToggle');
      if (b) b.textContent = document.body.classList.contains('geo-panel-closed') ? '詳細 ▸' : '詳細 ▾';
    }
    function ensureBtn() {
      if (panel.querySelector('#geoPanelToggle')) { updateBtn(); return; }
      var b = document.createElement('button');
      b.id = 'geoPanelToggle'; b.type = 'button';
      b.title = '右パネル（下部シート）の開閉';
      b.addEventListener('click', function () {
        document.body.classList.toggle('geo-panel-closed');
        updateBtn();
      });
      panel.insertBefore(b, panel.firstChild);
      updateBtn();
    }
    ensureBtn();
    // 地図を触った直後の書き換えだけ「自治体選択」とみなして開く
    // （初期表示でページ側がパネルを埋める分では開かない）
    var lastMapTouch = 0;
    var mapEl = document.getElementById('map');
    if (mapEl) mapEl.addEventListener('pointerdown', function () { lastMapTouch = Date.now(); }, true);
    if (window.MutationObserver) {
      var obs = new MutationObserver(function (muts) {
        var external = muts.some(function (m) {
          return Array.prototype.some.call(m.addedNodes, function (n) {
            return !(n.nodeType === 1 && n.id === 'geoPanelToggle');
          }) || m.removedNodes.length > 0;
        });
        ensureBtn();
        if (external && isMobile()) panel.scrollTop = 0;
        if (external && isMobile() && Date.now() - lastMapTouch < 10000) {
          document.body.classList.remove('geo-panel-closed');
          updateBtn();
        }
      });
      obs.observe(panel, { childList: true });
    }
  }
  function initMobile() {
    if (!isMobile()) return;
    document.body.classList.add('geo-mobile');
    var bar = document.getElementById('bar');
    if (bar && bar.querySelector('#tabs')) bar.classList.add('geo-bar-tabs');
    setTimeout(scrollActiveTabs, 60);
    setTimeout(scrollActiveTabs, 700);
    setupPanelSheet();
    // 操作・凡例を既定で折りたたむ。ページ側の開閉状態とずれないよう
    // 見出しボタンのクリックで閉じる（パネル生成が遅いページはポーリング）。
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      var head = document.querySelector('#ctlPanelBtn,#ctlPanelHead,#ctlToggle');
      var ctl = document.getElementById('ctlPanel');
      var bar2 = document.getElementById('bar');
      if (bar2 && bar2.querySelector('#tabs')) {
        bar2.classList.add('geo-bar-tabs');
        var wrap = bar2.querySelector('.geoBarCtl');
        if (!wrap) { wrap = document.createElement('div'); wrap.className = 'geoBarCtl'; bar2.appendChild(wrap); }
        Array.prototype.slice.call(bar2.children).forEach(function (c) {
          if (c !== wrap && !/^(tabs|midtabs|subtabs)$/.test(c.id)) wrap.appendChild(c);
        });
      }
      var closed = document.body.classList.contains('ctl-closed') ||
        (ctl && ctl.classList.contains('closed')) ||
        (head && head.getAttribute('aria-expanded') === 'false');
      if (head && !closed) {
        head.click();
        // グループCページの同期スクリプトが body.ctl-closed を外し直すため、
        // パネル自体にも closed を付けて閉状態を固定する（開く操作で外す）
        if (head.id === 'ctlPanelBtn' && ctl) ctl.classList.add('closed');
      }
      // ページ側初期化が後から開き直す場合があるため、閉じた状態を確認できるまで
      // 最大約5秒見張る（ユーザーが開く操作をしたら即終了）
      if ((closed && tries > 12) || tries > 50) clearInterval(t);
    }, 100);
    document.addEventListener('pointerdown', function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest('#ctlPanelBtn,#ctlPanelHead,#ctlToggle')) {
        clearInterval(t);
        var ctl = document.getElementById('ctlPanel');
        if (ctl && ev.target.closest('#ctlPanelBtn')) {
          ctl.classList.remove('closed');
          var head = ev.target.closest('#ctlPanelBtn');
          setTimeout(function () {
            if (head && head.getAttribute('aria-expanded') === 'false') {
              ctl.classList.add('closed');
              document.body.classList.add('ctl-closed');
            }
          }, 150);
        }
      }
    }, true);
  }
  window.addEventListener('resize', function () {
    if (!isMobile()) {
      document.body.classList.remove('geo-mobile');
      document.body.classList.remove('geo-panel-closed');
    } else if (!document.body.classList.contains('geo-mobile')) {
      initMobile();
    }
  });

  function init() {
    addThemeButton();
    initMobile();
    // 適用確認用の版表示（展開漏れ・キャッシュ切り分け用）
    try {
      var bar = document.getElementById('bar');
      if (bar && !document.getElementById('geoUiVer')) {
        var ver = document.createElement('span');
        ver.id = 'geoUiVer'; ver.textContent = 'ui v1220p0';
        ver.title = '共通UI版（大タブ横スクロール・右タブ見切れ・文節改行・選択保持）';
        ver.style.cssText = 'font-size:11px;opacity:.65;white-space:nowrap';
        bar.appendChild(ver);
      }
    } catch (e) { /* noop */ }
    initPanelResize();
    // map はページ側で const 宣言のため window.map 公開済みページと未公開ページが混在する。
    // 公開されるまで短時間だけポーリングする（初期表示を重くしないため上限つき）。
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (window.map) { hookMap(window.map); clearInterval(timer); }
      else if (tries > 40) clearInterval(timer); // 最大約4秒
    }, 100);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

// UI-FIX-20261219 BEGIN ui v1219u
// 保留修正の共通部: 上部ボタン列の整列 / アクティブタブ表示 / 右タブ互い違い行 /
// 文節改行 / 左右重複の左寄せ / 小タブ・指標選択の session 保持（再読み込みでリセット） /
// 「データについて」から選択中指標へジャンプ。既存描画・データには触れない。
(function () {
  'use strict';
  if (window.__UI_COMMON_U__) return;
  window.__UI_COMMON_U__ = true;
  function $(id) { return document.getElementById(id); }
  function isMobile() { return window.innerWidth <= 700; }

  // ---------- 上部ボタン列: タブ以外の #bar 子要素を1行にまとめる ----------
  // （テーマ・傾き・版表示がタブ行の下で重なったり右端で切れたりするのを防ぐ。
  //   スマホ側は既存の geoBarCtl 処理と同じ器を使う） ----------
  function wrapBarCtl() {
    var bar = $('bar');
    if (!bar || !bar.querySelector('#tabs')) return;
    var wrap = bar.querySelector('.geoBarCtl');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'geoBarCtl';
      bar.appendChild(wrap);
    }
    Array.prototype.slice.call(bar.children).forEach(function (c) {
      if (c !== wrap && !/^(tabs|midtabs|subtabs)$/.test(c.id)) wrap.appendChild(c);
    });
    if (!wrap.children.length) wrap.style.display = 'none';
    else wrap.style.display = '';
  }

  // ---------- アクティブタブを横スクロール行の中で見える位置へ ----------
  function scrollActiveTabs() {
    document.querySelectorAll('#tabs a.active,#midtabs a.active,#subtabs a.active').forEach(function (a) {
      var nav = a.parentElement;
      while (nav && !/^(tabs|midtabs|subtabs)$/.test(nav.id || '')) nav = nav.parentElement;
      if (!nav || nav.scrollWidth <= nav.clientWidth + 2) return;
      var ar = a.getBoundingClientRect(), nr = nav.getBoundingClientRect();
      if (ar.left < nr.left || ar.right > nr.right) {
        nav.scrollLeft += (ar.left - nr.left) - (nr.width - ar.width) / 2;
      }
    });
  }

  // ---------- 右タブ互い違い行: 項目と結果が衝突する行だけ別行にする ----------
  function stackRows(root) {
    if (!root) return;
    var w = root.clientWidth || 360;
    var chars = Math.max(14, w / 13); // 全角換算のおおよその1行文字数
    root.querySelectorAll('tr').forEach(function (tr) {
      if (tr.classList.contains('grpHead') || tr.classList.contains('rpMore')) return;
      var k = tr.querySelector('td.k');
      if (!k || tr.cells.length < 2) return;
      var v = tr.cells[tr.cells.length - 1];
      if (v === k) return;
      var kl = k.textContent.trim().length;
      var vl = v.textContent.trim().length;
      var stack = (kl > chars * 0.46 && vl > chars * 0.34) || vl > chars * 0.95 || kl > chars * 0.8;
      tr.classList.toggle('geo-stack-row', !!stack);
    });
  }
  var panelDragged = false;
  document.addEventListener('pointerdown', function (ev) {
    if (ev.target && ev.target.id === 'panelResizer') panelDragged = true;
  }, true);
  function capPanelWidth() {
    // ページ側 autoFit が max-content で右パネルを広げ過ぎて地図を圧迫するのを抑える。
    // ユーザーがリサイザを触った後はその幅を尊重する。
    if (isMobile() || panelDragged) return;
    var panel = $('panel');
    if (!panel || panel.offsetWidth <= 452) return;
    panel.style.width = '452px';
    try {
      if (window.map) {
        if (window.map.invalidateSize) window.map.invalidateSize();
        else if (window.map.resize) window.map.resize();
      }
    } catch (e) { /* noop */ }
  }
  var stackTimer = null;
  function scheduleStack() {
    if (stackTimer) return;
    stackTimer = setTimeout(function () {
      stackTimer = null;
      capPanelWidth();
      stackRows($('panel'));
      stackRows($('graphPanel'));
    }, 120);
  }

  // ---------- 文節改行: 注意書き等の散文に文節境界の改行機会(<wbr>)を入れる ----------
  // 助詞・読点・中黒・括弧の後ろだけを候補にし、文字単位の改行を避ける。
  // textContent は変わらないため検索・絞り込みには影響しない。
  var BUNSETSU = /([、。・／）」』】]|は|が|を|に|へ|と|で|や|も|の|から|まで|より|として|について|により|ため|こと|もの)(?=[^\s、。・／）」』】])/g;
  function bunsetsuEl(el) {
    if (!el) return;
    if (el.querySelector('select,input,button,table,svg,canvas')) return;
    var sig = String(el.textContent.length);
    if (el.dataset.geoBunsetsu === sig) return;
    el.dataset.geoBunsetsu = sig;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      var t = n.nodeValue;
      if (!t || t.length < 14) return;
      var parts = t.split(BUNSETSU);
      if (parts.length < 3) return;
      var frag = document.createDocumentFragment();
      parts.forEach(function (p, i) {
        if (!p) return;
        frag.appendChild(document.createTextNode(p));
        if (i % 2 === 1 && i < parts.length - 1) frag.appendChild(document.createElement('wbr'));
      });
      n.parentNode.replaceChild(frag, n);
    });
  }
  function bunsetsuAll() {
    document.querySelectorAll(
      '#legend,#msg,#dtagBar .dtagDef,#geoMetricExplain dd,' +
      '#panel .sub,#panel .note,#panel .empty,#graphPanel .sub,#ctlPanel .note,.geoDoc dd,.geoDoc p'
    ).forEach(bunsetsuEl);
  }
  var bunTimer = null;
  function scheduleBunsetsu() {
    if (bunTimer) return;
    bunTimer = setTimeout(function () { bunTimer = null; bunsetsuAll(); }, 250);
  }

  // ---------- 左右重複は左へ: 左の指標説明ボックスがある時は、
  // 1次/2次バー側の定義文（同じ内容の重複）を出さない ----------
  function dedupeLeft() {
    var explain = $('geoMetricExplain');
    var def = document.querySelector('#dtagCurrent .dtagDef');
    if (explain && def) def.style.display = 'none';
    // 凡例が左パネル内と外の両方にある場合は外側（右寄り）を隠す
    var legends = document.querySelectorAll('#legend');
    if (legends.length > 1) {
      var inCtl = null;
      legends.forEach(function (l) { if (l.closest('#ctlPanel')) inCtl = l; });
      if (inCtl) legends.forEach(function (l) { if (l !== inCtl) l.style.display = 'none'; });
    }
  }

  // ---------- 小タブ・指標選択の保持（session内のみ。再読み込みでリセット） ----------
  var SEL_KEY = 'geo_sel_u:' + location.pathname.split('/').pop();
  var userTouched = false;
  var restoring = false;
  function navType() {
    try {
      var e = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      if (e) return e.type;
    } catch (err) { /* noop */ }
    return (performance.navigation && performance.navigation.type === 1) ? 'reload' : 'navigate';
  }
  function loadSel() {
    try { return JSON.parse(sessionStorage.getItem(SEL_KEY) || 'null'); } catch (e) { return null; }
  }
  function saveSel(data) {
    try { sessionStorage.setItem(SEL_KEY, JSON.stringify(data)); } catch (e) { /* noop */ }
  }
  function activeSubId() {
    var a = document.querySelector('#subtabs a.active');
    if (!a) return '';
    return a.dataset.view || a.getAttribute('href') || a.textContent.trim();
  }
  function collectSelects() {
    var out = {};
    document.querySelectorAll('#ctlPanel select[id],#bar select[id]').forEach(function (s) {
      if (/^(gPrefSel|gCitySel|gWardSel|cmpPref|cmpMuni)$/.test(s.id)) return;
      if (s.value !== '') out[s.id] = s.value;
    });
    return out;
  }
  function persistSel() {
    var data = loadSel() || { bySub: {} };
    var sub = activeSubId();
    data.lastSub = sub;
    data.bySub[sub] = collectSelects();
    saveSel(data);
  }
  function applySelects(map) {
    if (!map) return;
    Object.keys(map).forEach(function (id) {
      var s = $(id);
      if (!s || s.tagName !== 'SELECT') return;
      var ok = Array.prototype.some.call(s.options, function (o) { return o.value === map[id]; });
      if (ok && s.value !== map[id]) {
        s.value = map[id];
        restoring = true;
        s.dispatchEvent(new Event('change', { bubbles: true }));
        restoring = false;
      }
    });
  }
  function restoreSel() {
    if (navType() === 'reload') {
      try { sessionStorage.removeItem(SEL_KEY); } catch (e) { /* noop */ }
      return;
    }
    var data = loadSel();
    if (!data) return;
    // URLハッシュ指定がある時はそちらを優先する（共有リンクを壊さない）
    if (!location.hash && data.lastSub) {
      var target = null;
      document.querySelectorAll('#subtabs a').forEach(function (a) {
        var id = a.dataset.view || a.getAttribute('href') || a.textContent.trim();
        if (id === data.lastSub && !a.classList.contains('active')) target = a;
      });
      // ページ内切替の小タブだけ復元する（他ページへのリンクは踏まない）
      if (target && (target.dataset.view || /^#/.test(target.getAttribute('href') || ''))) {
        restoring = true;
        target.click();
        restoring = false;
      }
    }
    var sub = activeSubId();
    var map = (data.bySub && (data.bySub[sub] || data.bySub[data.lastSub])) || null;
    setTimeout(function () { if (!userTouched) applySelects(map); }, 450);
    setTimeout(function () { if (!userTouched) applySelects(map); }, 1600);
  }
  document.addEventListener('change', function (ev) {
    if (restoring) return;
    if (ev.target && ev.target.tagName === 'SELECT' && ev.target.closest('#ctlPanel,#bar')) {
      userTouched = true;
      setTimeout(persistSel, 60);
    }
  }, true);
  document.addEventListener('click', function (ev) {
    if (restoring) return;
    var a = ev.target && ev.target.closest && ev.target.closest('#subtabs a');
    if (!a) return;
    userTouched = true;
    var data = loadSel();
    setTimeout(function () {
      // 戻ってきた小タブでは、その小タブで前に選んだ指標に戻す
      var sub = activeSubId();
      if (data && data.bySub && data.bySub[sub]) applySelects(data.bySub[sub]);
      persistSel();
      scrollActiveTabs();
    }, 380);
  }, true);

  // ---------- 「データについて」: 選択中指標の説明箇所へジャンプ ----------
  function currentMetricLabel() {
    var ids = window.DTAG_PRIMARY || [];
    var candidates = [];
    ids.forEach(function (id) { var s = $(id); if (s) candidates.push(s); });
    document.querySelectorAll('#ctlPanel select[id],#bar select[id]').forEach(function (s) {
      if (candidates.indexOf(s) < 0) candidates.push(s);
    });
    function visible(s) {
      var n = s;
      while (n && n !== document.body) {
        if (n.style && n.style.display === 'none') return false;
        n = n.parentElement;
      }
      return true;
    }
    var metricish = /metric|scheme|desig|haz|fac|urban|cityDesig|cons|water|elev|climate|geo|quake|terrain|shelter|exposure|suigai|infra|lu|lp|gDid/i;
    var schemeSel = $('scheme');
    if (schemeSel && schemeSel.selectedIndex >= 0) {
      var sl = schemeSel.options[schemeSel.selectedIndex].textContent.trim();
      if (sl) return sl;
    }
    var ordered = candidates.filter(function (s) { return metricish.test(s.id); })
      .concat(candidates.filter(function (s) { return !metricish.test(s.id); }));
    for (var i = 0; i < ordered.length; i++) {
      var s = ordered[i];
      if (!visible(s) || s.selectedIndex < 0) continue;
      var label = s.options[s.selectedIndex].textContent.trim()
        .replace(/\s*[［\[]?[12]次[］\]]?\s*$/, '').trim();
      if (label && !/^（/.test(label)) return label;
    }
    var sub = document.querySelector('#subtabs a.active');
    return sub ? sub.textContent.trim() : '';
  }
  function docsJump() {
    var drawer = $('docsDrawer');
    if (!drawer) return;
    // ドロワー内の散文は開いた時に一度だけ文節改行を入れる（初期DOMを重くしない）
    drawer.querySelectorAll('p,dd,li').forEach(bunsetsuEl);
    var label = currentMetricLabel();
    if (!label) return;
    var core = label.replace(/（[^）]*）/g, '').trim() || label;
    var els = drawer.querySelectorAll('h3,h4,dt,strong,li,p,dd');
    var best = null, bestScore = -1;
    els.forEach(function (el) {
      var t = el.textContent.trim();
      if (!t) return;
      var score = -1;
      var isHead = /^(H3|H4|DT|STRONG)$/.test(el.tagName);
      if (t === label || t === core) score = isHead ? 100 : 70;
      else if (t.indexOf(label) === 0) score = isHead ? 90 : 60;
      else if (core.length >= 2 && t.indexOf(core) === 0) score = isHead ? 80 : 50;
      else if (t.indexOf(label) >= 0) score = isHead ? 60 : 30;
      else if (core.length >= 3 && t.indexOf(core) >= 0) score = isHead ? 45 : 20;
      if (score > bestScore) { bestScore = score; best = el; }
    });
    drawer.querySelectorAll('.geoDocsHit').forEach(function (e) { e.classList.remove('geoDocsHit'); });
    if (!best || bestScore < 0) return;
    var d = best.closest('details');
    while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
    setTimeout(function () {
      best.classList.add('geoDocsHit');
      best.scrollIntoView({ block: 'start', behavior: 'smooth' });
      setTimeout(function () { best.classList.remove('geoDocsHit'); }, 3200);
    }, 280); // ドロワーのスライド完了後に寄せる
  }
  document.addEventListener('click', function (ev) {
    if (ev.target && ev.target.closest && ev.target.closest('#docsBtn')) docsJump();
  }, true);
  window.__geoDocsJump = docsJump;

  // スマホ: fixed配置の操作パネル（グループBページ）がタブ行に重なるのを防ぐ。
  // absolute配置（#main内）のページはCSSの top:8px のまま。
  function alignCtlMobile() {
    var ctl = $('ctlPanel'), main = $('main');
    if (!ctl || !main) return;
    if (!isMobile()) { ctl.classList.remove('geo-ctl-fixed'); return; }
    if (getComputedStyle(ctl).position === 'fixed') {
      ctl.classList.add('geo-ctl-fixed');
      ctl.style.setProperty('--geo-ctl-top', (main.getBoundingClientRect().top + 8) + 'px');
    }
  }

  // ---------- 初期化・追随 ----------
  function initU() {
    alignCtlMobile();
    setTimeout(alignCtlMobile, 700);
    wrapBarCtl();
    scrollActiveTabs();
    setTimeout(scrollActiveTabs, 700);
    scheduleStack();
    scheduleBunsetsu();
    dedupeLeft();
    restoreSel();
    var panel = $('panel'), gpanel = $('graphPanel');
    if (window.MutationObserver) {
      var obs = new MutationObserver(function () {
        scheduleStack(); scheduleBunsetsu(); dedupeLeft(); wrapBarCtl();
      });
      if (panel) obs.observe(panel, { childList: true, subtree: true });
      if (gpanel) obs.observe(gpanel, { childList: true, subtree: true });
      var ctl = $('ctlPanel');
      if (ctl) obs.observe(ctl, { childList: true, subtree: true });
      var legend = $('legend');
      if (legend) obs.observe(legend, { childList: true, subtree: true });
    }
    window.addEventListener('resize', function () { scheduleStack(); scrollActiveTabs(); alignCtlMobile(); });
    // テーマ切替後に地図フックが未接続なら接続し直す（遅れて生成される地図対策）
    var themeBtn = $('themeBtn');
    if (themeBtn) themeBtn.addEventListener('click', function () {
      setTimeout(function () {
        if (window.map && window.__geoHookMapTheme) window.__geoHookMapTheme(window.map);
        scheduleStack();
      }, 60);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initU);
  else initU();
})();
// UI-FIX-20261219 END

// ---------- 大・中・小タブ 横／縦切り替え (vtabs v1222v2, 2026-12-22) ----------
// 既定は従来の横タブ（ノードを動かさない）。「縦タブ」ボタンで左レールへ移し、
// 大・中・小を別々の列（左から大→中→小、各列独立スクロール・列ごと畳み可）にする。
// 選択は localStorage 'geo_tab_layout' に保持し全統計ページ共通。
// 横へ戻す時は記録した元の親・位置へ完全復帰する。後から生成される中タブ等も
// MutationObserver で追随する（縦の時は列へ取り込み、横の時は元の位置を記録）。
(function () {
  'use strict';
  if (window.__UI_COMMON_VTABS__) return;
  window.__UI_COMMON_VTABS__ = true;
  function $(id) { return document.getElementById(id); }
  function isMobile() { return window.innerWidth <= 700; }
  var LEVELS = [
    { id: 'tabs', label: '大タブ' },
    { id: 'midtabs', label: '中タブ' },
    { id: 'subtabs', label: '小タブ' }
  ];
  var rail = null, head = null, toggle = null, layoutBtn = null, scrim = null;
  var cols = {};       // level id -> 列要素
  var homes = {};      // level id -> {parent, next} 横配置での元の位置
  var mode = 'h';      // 'h'=横（既定） / 'v'=縦
  var colCollapsed = {}; // level id -> true（列を畳んだ状態、保持する）

  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* noop */ } }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  function resizeMap() {
    try {
      if (window.map) {
        if (window.map.invalidateSize) window.map.invalidateSize();
        else if (window.map.resize) window.map.resize();
      }
    } catch (e) { /* noop */ }
    window.dispatchEvent(new Event('resize'));
  }

  // 横配置での元の位置を記録する（レール内にある間は記録しない）
  function recordHome(id) {
    var nav = $(id);
    if (!nav || !nav.parentElement) return;
    if (rail && rail.contains(nav)) return;
    homes[id] = { parent: nav.parentElement, next: nav.nextSibling };
  }
  function recordHomes() { LEVELS.forEach(function (l) { recordHome(l.id); }); }

  function syncLayoutBtn() {
    if (!layoutBtn) return;
    var v = mode === 'v';
    layoutBtn.setAttribute('aria-pressed', v ? 'true' : 'false');
    layoutBtn.title = v ? 'タブを横並びに戻す' : 'タブを縦並び（大・中・小の3列）にする';
    layoutBtn.innerHTML = '<span aria-hidden="true">' + (v ? '⇤' : '⇥') +
      '</span> <span class="geoTabLayoutLabel">' + (v ? '横タブ' : '縦タブ') + '</span>';
  }
  function syncToggle() {
    if (!toggle) return;
    var open = isMobile()
      ? document.body.classList.contains('geo-vtabs-open')
      : !document.body.classList.contains('geo-vtabs-collapsed');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.title = open ? 'タブ列を畳む' : 'タブ列を開く';
    toggle.innerHTML = '<span aria-hidden="true">' + (open ? '◀' : '▶') +
      '</span> <span class="geoVTabToggleLabel">タブ</span>';
  }
  function syncColBtns() {
    LEVELS.forEach(function (l) {
      var col = cols[l.id];
      if (!col) return;
      var btn = col.querySelector('.geoVTabColToggle');
      var collapsed = !!colCollapsed[l.id];
      col.classList.toggle('geo-vtab-col-collapsed', collapsed);
      if (btn) {
        btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        btn.title = l.label + 'の列を' + (collapsed ? '開く' : '畳む');
        btn.innerHTML = '<span aria-hidden="true">' + (collapsed ? '▶' : '◀') + '</span>';
      }
    });
  }
  // 中タブが無いページでは中列ごと隠す（空列で幅を取らない）
  function syncColVisibility() {
    LEVELS.forEach(function (l) {
      var col = cols[l.id];
      if (!col) return;
      var nav = $(l.id);
      var has = !!(nav && nav.querySelector('a'));
      col.classList.toggle('geo-vtab-col-empty', !has);
    });
  }

  // 縦: 各タブを対応する列へ移す
  function adopt() {
    if (!rail || mode !== 'v') return;
    LEVELS.forEach(function (l) {
      var nav = $(l.id), col = cols[l.id];
      if (nav && col && nav.parentElement !== col) col.appendChild(nav);
    });
    syncColVisibility();
  }
  // 横: 記録した元の位置へ戻す
  function restore() {
    // 大→中→小の順に戻すと、next が後続タブでも順序が保たれる
    LEVELS.forEach(function (l) {
      var nav = $(l.id);
      if (!nav) return;
      var home = homes[l.id];
      if (home && home.parent && home.parent.isConnected && !rail.contains(home.parent)) {
        if (home.next && home.next.parentElement === home.parent) {
          home.parent.insertBefore(nav, home.next);
        } else {
          home.parent.appendChild(nav);
        }
      } else {
        // 元の位置が不明（縦の間に生成された等）: 小タブの前、無ければ操作バーの前へ
        var host = $('geoMain');
        var anchor = (l.id !== 'subtabs' && $('subtabs') && !rail.contains($('subtabs')))
          ? $('subtabs') : $('bar');
        if (host) host.insertBefore(nav, anchor && anchor.parentElement === host ? anchor : null);
        recordHome(l.id);
      }
    });
  }

  function placeLayoutBtn() {
    if (!layoutBtn) return;
    if (mode === 'v' && head) {
      head.appendChild(layoutBtn);
    } else {
      // 横の時はフォーカスバー末尾（#bar は操作パネルへ移されて空になるページがある）
      var fb = $('geoFocusBar') || $('bar');
      if (fb) fb.appendChild(layoutBtn);
      else if ($('geoMain')) $('geoMain').insertBefore(layoutBtn, $('geoMain').firstChild);
    }
  }

  function applyMode(next, save) {
    if (next !== 'v') next = 'h';
    if (next === 'v' && mode !== 'v') recordHomes();
    mode = next;
    if (save) store('geo_tab_layout', mode);
    document.body.classList.toggle('geo-vtabs', mode === 'v');
    if (mode === 'v') {
      adopt();
    } else {
      document.body.classList.remove('geo-vtabs-open');
      restore();
    }
    placeLayoutBtn();
    syncLayoutBtn();
    syncToggle();
    syncColBtns();
    syncMainTop();
    setTimeout(function () { syncMainTop(); scrollColsToActive(); resizeMap(); }, 60);
  }

  function syncMainTop() {
    var main = $('main') || $('graphMain');
    if (!main) return;
    var top = Math.round(main.getBoundingClientRect().top + 8);
    document.documentElement.style.setProperty(
      '--geo-vtab-main-top', Math.max(8, top) + 'px');
    // レール実幅（列の畳み・中列なしで変わる）を操作パネル位置に渡す
    if (rail && mode === 'v' && !isMobile()) {
      document.documentElement.style.setProperty(
        '--geo-vtab-rail-w', Math.round(rail.getBoundingClientRect().width) + 'px');
    }
  }
  function scrollColsToActive() {
    if (!rail || mode !== 'v' || isMobile()) return;
    LEVELS.forEach(function (l) {
      var col = cols[l.id];
      if (!col || colCollapsed[l.id]) return;
      var a = col.querySelector('a.active');
      if (!a) return;
      var cr = col.getBoundingClientRect(), ar = a.getBoundingClientRect();
      if (ar.top < cr.top + 52 || ar.bottom > cr.bottom) {
        col.scrollTop += (ar.top - cr.top) - 64;
      }
    });
  }

  function buildRail(host) {
    rail = document.createElement('aside');
    rail.id = 'geoVTabRail';
    rail.setAttribute('aria-label', '大・中・小タブ');
    head = document.createElement('div');
    head.id = 'geoVTabHead';
    toggle = document.createElement('button');
    toggle.id = 'geoVTabToggle';
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', 'geoVTabRail');
    head.appendChild(toggle);
    rail.appendChild(head);
    var colsWrap = document.createElement('div');
    colsWrap.id = 'geoVTabCols';
    LEVELS.forEach(function (l) {
      var col = document.createElement('div');
      col.className = 'geoVTabCol';
      col.dataset.level = l.id;
      col.setAttribute('aria-label', l.label);
      var ch = document.createElement('div');
      ch.className = 'geoVTabColHead';
      var lab = document.createElement('span');
      lab.className = 'geoVTabColLabel';
      lab.textContent = l.label;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'geoVTabColToggle';
      btn.setAttribute('aria-label', l.label + 'の列の開閉');
      btn.addEventListener('click', function () {
        colCollapsed[l.id] = !colCollapsed[l.id];
        store('geo_vtab_cols', JSON.stringify(colCollapsed));
        syncColBtns();
        setTimeout(function () { syncMainTop(); resizeMap(); }, 60);
      });
      ch.appendChild(lab);
      ch.appendChild(btn);
      col.appendChild(ch);
      cols[l.id] = col;
      colsWrap.appendChild(col);
    });
    rail.appendChild(colsWrap);
    host.insertBefore(rail, host.firstChild);
    scrim = document.createElement('div');
    scrim.id = 'geoVTabScrim';
    scrim.setAttribute('aria-hidden', 'true');
    document.body.appendChild(scrim);
  }

  function init() {
    var tabs = $('tabs'), host = $('geoMain');
    if (!tabs || !host || !($('main') || $('graphMain'))) return; // 統計ページ以外は対象外
    if ($('geoVTabRail')) return;
    buildRail(host);
    layoutBtn = document.createElement('button');
    layoutBtn.id = 'geoTabLayoutToggle';
    layoutBtn.type = 'button';
    try {
      if (read('geo_vtabs_collapsed') === '1') {
        document.body.classList.add('geo-vtabs-collapsed');
      }
      colCollapsed = JSON.parse(read('geo_vtab_cols') || '{}') || {};
    } catch (e) { colCollapsed = {}; }
    recordHomes();
    // 既定は横。保持された選択が縦の時だけ縦で開く
    applyMode(read('geo_tab_layout') === 'v' ? 'v' : 'h', false);

    layoutBtn.addEventListener('click', function () {
      applyMode(mode === 'v' ? 'h' : 'v', true);
    });
    toggle.addEventListener('click', function () {
      if (isMobile()) {
        document.body.classList.toggle('geo-vtabs-open');
      } else {
        var collapsed = document.body.classList.toggle('geo-vtabs-collapsed');
        store('geo_vtabs_collapsed', collapsed ? '1' : '0');
        setTimeout(function () { syncMainTop(); resizeMap(); }, 60);
      }
      syncToggle();
    });
    scrim.addEventListener('click', function () {
      document.body.classList.remove('geo-vtabs-open');
      syncToggle();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && document.body.classList.contains('geo-vtabs-open')) {
        document.body.classList.remove('geo-vtabs-open');
        syncToggle();
      }
    });
    rail.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest && ev.target.closest('#tabs a,#midtabs a,#subtabs a');
      if (a && isMobile()) {
        document.body.classList.remove('geo-vtabs-open');
        syncToggle();
      }
    });
    if (window.MutationObserver) {
      var obs = new MutationObserver(function () {
        if (mode === 'v') adopt();
        else recordHomes();
        syncColVisibility();
      });
      obs.observe(host, { childList: true });
      var bar = $('bar');
      if (bar) obs.observe(bar, { childList: true });
      // フォーカスバーは innerHTML で再描画されるため、切り替えボタンが
      // 消えたら付け直す（横の時だけ。縦の時はレール見出しにある）
      var fb = $('geoFocusBar');
      if (fb) {
        var fobs = new MutationObserver(function () {
          if (mode === 'h' && layoutBtn && layoutBtn.parentElement !== fb) fb.appendChild(layoutBtn);
        });
        fobs.observe(fb, { childList: true });
      }
    }
    window.addEventListener('resize', function () { syncToggle(); syncMainTop(); });
    setTimeout(function () {
      if (mode === 'v') adopt(); else recordHomes();
      syncMainTop(); scrollColsToActive();
    }, 120);
    setTimeout(function () {
      if (mode === 'v') adopt(); else recordHomes();
      syncMainTop(); scrollColsToActive();
    }, 800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

// ---------- スマホ地図優先・操作の畳み (mobilemap v1226m2, 2026-12-26) ----------
// 実機報告: 横タブ時に大・中・小タブ＋操作バー＋フォーカスバー（折り返しで
// 3段）＋タイル選択が積み上がり、地図が画面の3〜4割しか見えなかった。
// スマホでは既定で操作類を1行の状態バー（現在の選択＋「操作を開く」）に畳み、
// 地図を主役にする。開けば従来のタブ・操作・フォーカスがそのまま出る。
// 選択状態は状態バーに常時表示する。縦タブ時はレールが担うため出さない。
// PC表示には影響しない（表示・畳みは css/common.css の max-width:700px 側）。
(function () {
  'use strict';
  if (window.__UI_COMMON_MOBILEMAP__) return;
  window.__UI_COMMON_MOBILEMAP__ = true;
  function $(id) { return document.getElementById(id); }
  function isMobile() { return window.innerWidth <= 700; }
  var bar = null, statusEl = null, toggleBtn = null, lastText = '';

  function store(v) { try { localStorage.setItem('geo_mobile_controls', v); } catch (e) { /* noop */ } }
  function read() { try { return localStorage.getItem('geo_mobile_controls'); } catch (e) { return null; } }

  function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function trunc(s, n) { s = clean(s); return s.length > n ? s.slice(0, n) + '…' : s; }

  // 畳みで隠れている分は除き、ページ側で非表示の選択欄だけを除く
  function selectUsable(sel) {
    if (!sel || sel.disabled || sel.id === 'geoTileSel') return false;
    var node = sel;
    while (node && node !== document.body) {
      // 操作パネルを閉じている間の非表示は「現在の選択」として読む
      if (node.id !== 'ctlPanelBody' && node.id !== 'ctlPanel' &&
          node.style && node.style.display === 'none') return false;
      if (node.classList && node.classList.contains('geoPanelHidden')) return false;
      node = node.parentElement;
    }
    return true;
  }
  function statusText() {
    var parts = [];
    function push(s) { s = clean(s); if (s && parts.indexOf(s) < 0) parts.push(s); }
    var mid = document.querySelector('#midtabs a.active');
    var sub = document.querySelector('#subtabs a.active');
    var big = document.querySelector('#tabs a.active');
    if (mid) push(mid.textContent);
    if (sub) push(sub.textContent);
    if (!mid && !sub && big) push(big.textContent);
    // 現在の指標・年次など（操作バー→操作パネルの順に最大3件）
    var sels = [];
    document.querySelectorAll('#bar select,#ctlPanel select').forEach(function (s) {
      if (selectUsable(s) && sels.indexOf(s) < 0) sels.push(s);
    });
    sels.slice(0, 3).forEach(function (s) {
      var o = s.options && s.selectedIndex >= 0 ? s.options[s.selectedIndex] : null;
      if (o) push(trunc(o.textContent, 20));
    });
    var fb = $('geoFocusBar');
    var focus = '';
    if (fb) {
      var first = fb.querySelector('span');
      focus = first ? clean(first.textContent) : '';
    }
    if (!focus && window.GeoFocus && window.GeoFocus.label) {
      try { focus = 'フォーカス：' + window.GeoFocus.label(); } catch (e) { /* noop */ }
    }
    if (focus) push(focus);
    var msg = $('msg');
    if (msg) {
      var mt = clean(msg.textContent);
      if (mt && mt.length <= 40 && !/読み込み中/.test(mt)) push(mt);
    }
    return parts.join(' ・ ');
  }
  function updateStatus() {
    /* M-02: 「操作・凡例」は状態バーの「操作を開く」と紛らわしいため
       凡例パネル側の見出しを「凡例・絞り込み」に寄せる */
    document.querySelectorAll('#ctlPanelBtn,#ctlToggle').forEach(function (h) {
      var t = h.textContent || '';
      if (t.indexOf('操作・凡例') >= 0) {
        h.textContent = t.replace('操作・凡例', '凡例・絞り込み');
      }
    });
    if (!statusEl) return;
    var t = statusText();
    if (t === lastText) return;
    lastText = t;
    statusEl.textContent = t || '地図';
    statusEl.title = t;
  }
  function syncHeaderH() {
    var h = $('geoHeader');
    var px = h ? Math.round(h.getBoundingClientRect().height) : 0;
    document.documentElement.style.setProperty('--geo-header-h', px + 'px');
  }
  function resizeMap() {
    try {
      if (window.map) {
        if (window.map.invalidateSize) window.map.invalidateSize();
        else if (window.map.resize) window.map.resize();
      }
    } catch (e) { /* noop */ }
    window.dispatchEvent(new Event('resize'));
  }
  function syncToggle() {
    if (!toggleBtn) return;
    var open = !document.body.classList.contains('geo-mobilemap-compact');
    toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggleBtn.textContent = open ? '地図を広く ▴' : '操作を開く ▾';
    toggleBtn.title = open
      ? 'タブ・操作・フォーカスを畳んで地図を広くする'
      : 'タブ・操作・フォーカスを開く';
  }
  // MBL-001: 開いた時、選択中タブが見える位置へ横スクロールする
  function scrollActiveTabs() {
    if (!isMobile() || document.body.classList.contains('geo-mobilemap-compact')) return;
    ['tabs', 'midtabs', 'subtabs'].forEach(function (id) {
      var row = $(id); if (!row) return;
      var a = row.querySelector('a.active'); if (!a) return;
      try {
        row.scrollLeft = Math.max(0, a.offsetLeft - (row.clientWidth - a.offsetWidth) / 2);
      } catch (e) { /* noop */ }
    });
  }
  function applyCompact(compact, save) {
    document.body.classList.toggle('geo-mobilemap-compact', !!compact);
    if (save) store(compact ? 'compact' : 'open');
    syncToggle();
    updateStatus();
    setTimeout(function () { syncHeaderH(); resizeMap(); updateStatus(); scrollActiveTabs(); }, 60);
  }
  function build() {
    var main = $('main'), host = $('geoMain');
    if (!main || !host || !$('tabs')) return false; // 地図ページ以外は対象外
    if ($('geoMobileMapBar')) return true;
    bar = document.createElement('div');
    bar.id = 'geoMobileMapBar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', '現在の選択と操作の開閉');
    statusEl = document.createElement('span');
    statusEl.id = 'geoMobileMapStatus';
    var ver = document.createElement('span');
    ver.className = 'geoMobileMapVer';
    ver.textContent = 'mobilemap v1226m3 / audit-m v1227m1';
    ver.title = 'スマホ地図優先の適用確認用';
    toggleBtn = document.createElement('button');
    toggleBtn.id = 'geoMobileMapToggle';
    toggleBtn.type = 'button';
    toggleBtn.setAttribute('aria-controls', 'tabs midtabs subtabs bar geoFocusBar');
    toggleBtn.addEventListener('click', function () {
      applyCompact(!document.body.classList.contains('geo-mobilemap-compact'), true);
    });
    bar.appendChild(statusEl);
    bar.appendChild(ver);
    bar.appendChild(toggleBtn);
    main.parentNode.insertBefore(bar, main);
    // 既定は畳んだ状態。前回「開く」を選んだ人だけ開いて始める
    applyCompact(read() !== 'open', false);
    return true;
  }
  function init() {
    syncHeaderH();
    var tries = 0;
    var t = setInterval(function () {
      syncHeaderH();
      if (build() || ++tries > 50) {
        clearInterval(t);
        updateStatus();
      }
    }, 100);
    // 選択の変化（タブ・指標・フォーカス再描画）に状態バーを追随させる
    var timer = null;
    function schedule() {
      if (timer) return;
      timer = setTimeout(function () { timer = null; syncHeaderH(); updateStatus(); }, 200);
    }
    document.addEventListener('change', schedule, true);
    document.addEventListener('click', schedule, true);
    if (window.MutationObserver) {
      var obs = new MutationObserver(schedule);
      obs.observe(document.body, { childList: true, subtree: true });
    }
    window.addEventListener('resize', function () {
      syncHeaderH();
      if (isMobile()) updateStatus();
    });
    setTimeout(function () { syncHeaderH(); updateStatus(); }, 900);
    setTimeout(function () { syncHeaderH(); updateStatus(); }, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
