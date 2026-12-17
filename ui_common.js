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
  function loadCam() {
    // file:// 等で sessionStorage が使えない環境では localStorage にフォールバック
    try { return JSON.parse(sessionStorage.getItem(CAM_KEY) || 'null'); } catch (e) { /* fallthrough */ }
    try { return JSON.parse(localStorage.getItem(CAM_KEY) || 'null'); } catch (e) { return null; }
  }
  function saveCam(c) {
    try { sessionStorage.setItem(CAM_KEY, JSON.stringify(c)); return; } catch (e) { /* fallthrough */ }
    try { localStorage.setItem(CAM_KEY, JSON.stringify(c)); } catch (e) { /* 保持不可なら諦める */ }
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
    addTiltButtons(m);
    if (window.__geoHookMapTheme) window.__geoHookMapTheme(m);
  }


  // ---------- 地図本体の白テーマ連動＋Leaflet疑似傾き（2026-12-16 担当A） ----------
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
  // 傾き: Leafletは2Dで真の傾き（pitch）を持てない。CSS transform の
  // 疑似傾きは座標変換とずれてクリック・ドラッグが壊れるため、操作中は
  // 使わず「表示のみのプレビュー」として提供する（傾けている間は地図操作
  // を止め、解除で中心・ズームそのまま操作再開）。MapLibre側で付けた
  // pitch/bearing は従来どおりカメラ記憶に保持され引き継がれる。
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
    if (s > 0.04) s = Math.min(1, s * 1.15 + 0.04);
    if (mode === 'line') { l = 0.27 + (1 - l) * 0.26; s *= 0.55; }
    else if (mode === 'compress') l = 0.16 + l * 0.52;
    else l = 0.14 + (1 - l) * 0.72;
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
    if (id === 'bg' && prop === 'background-color') return '#eef3fa';
    if (id === 'gsi') {
      if (prop === 'raster-opacity') return Math.max(typeof raw === 'number' ? raw : 0, 0.9);
      if (prop === 'raster-brightness-max') return 1;
      if (prop === 'raster-saturation' || prop === 'raster-contrast') return 0;
      return raw;
    }
    if (id === 'shade') {
      if (prop === 'hillshade-shadow-color') return '#7d8ea3';
      if (prop === 'hillshade-highlight-color') return '#ffffff';
      if (prop === 'hillshade-accent-color') return '#b9c9de';
      if (prop === 'hillshade-exaggeration' && typeof raw === 'number') return raw * 0.8;
      return raw;
    }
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
        mlState.origSet.call(m, id, prop, light ? mlTransformPaint(id, prop, mlState.raw[k]) : mlState.raw[k]);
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
      var v = currentTheme() === 'light' ? mlTransformPaint(id, prop, value) : value;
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

  // ----- Leaflet 疑似傾きプレビュー（表示のみ） -----
  function addLeafletTilt(m) {
    if (document.getElementById('tiltCtl')) return;
    var bar = document.getElementById('bar');
    if (!bar) return;
    var container = null;
    try { container = m.getContainer(); } catch (e) { /* noop */ }
    if (!container) return;
    var angles = [0, 15, 30, 45], idx = 0;
    var wrap = document.createElement('span');
    wrap.id = 'tiltCtl';
    wrap.innerHTML = '疑似傾き（表示のみ） <button type="button" data-ltilt="-1" title="傾きを浅くする">−</button>' +
      '<button type="button" data-ltilt="1" title="傾きを深くする">＋</button>' +
      '<button type="button" data-ltilt="reset" title="傾きを解除して操作に戻る">解除</button>' +
      '<span id="tiltNote" title="Leafletは2D地図のため真の傾き（pitch）はできません。CSSで表示だけ傾けるプレビューで、傾けている間はクリック・ドラッグ等の地図操作を止めます。中心・ズームは保持され、解除すればそのまま操作できます。MapLibreページで付けた傾き・向きも保持されます。">※2Dのため表示のみ</span>';
    var note = document.createElement('div');
    note.className = 'geoTiltNote';
    note.textContent = '疑似傾きプレビュー中（表示のみ・操作は「解除」後）。中心・ズームは保持しています。';
    note.style.display = 'none';
    function apply() {
      var a = angles[idx], parent = container.parentElement;
      if (a > 0) {
        if (parent) { parent.classList.add('geoTiltWrap'); if (note.parentElement !== parent) parent.appendChild(note); }
        // 2026-12-16修正: 原点62%+拡大で台形が下に偏り上部空白・右パネル重なりが
        // 起きたため、原点を中央にし透視で手前辺がはみ出さないよう縮小率を
        // コンテナ実寸から計算する（地図はコンテナ内に収まり中央に留まる）。
        var P = 1600, h = container.clientHeight || 600;
        var s = Math.min(1, 0.98 * (P - (h / 2) * Math.sin(a * Math.PI / 180)) / P);
        container.style.transform = 'rotateX(' + a + 'deg) scale(' + s.toFixed(3) + ')';
        container.style.transformOrigin = '50% 50%';
        container.style.pointerEvents = 'none';
        container.classList.add('geoTilting');
        note.style.display = '';
      } else {
        container.style.transform = '';
        container.style.pointerEvents = '';
        container.classList.remove('geoTilting');
        note.style.display = 'none';
      }
      wrap.querySelectorAll('button').forEach(function (b) {
        var v = b.getAttribute('data-ltilt');
        b.disabled = (v === '-1' && idx === 0) || (v === '1' && idx === angles.length - 1) || (v === 'reset' && idx === 0);
      });
    }
    wrap.addEventListener('click', function (ev) {
      var v = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-ltilt');
      if (!v) return;
      if (v === 'reset') idx = 0;
      else idx = Math.max(0, Math.min(angles.length - 1, idx + parseInt(v, 10)));
      apply();
    });
    bar.appendChild(wrap);
    apply();
  }

  window.__geoOnTheme = function () { mlApply(); lfApply(); legendApply(); };
  window.__geoHookMapTheme = function (m) {
    if (isMapLibre(m)) hookMapLibreTheme(m);
    else if (isLeaflet(m)) { hookLeafletTheme(m); addLeafletTilt(m); }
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
        }
        hd.addEventListener('pointermove', move);
        hd.addEventListener('pointerup', up);
        hd.addEventListener('pointercancel', up);
      });
    });
    // 保持高さが中身より大きく空きが目立つ場合は中身に合わせて縮める（2026-12-17）。
    // 説明ボックス修正後もパネル自体が巨大な空箱に見える経路への対策。
    // 読込直後の1回だけ（遅延読込の説明ボックス出現後）。ユーザーがドラッグしたら実行しない。
    var userDragged = false;
    panel.addEventListener('pointerdown', function (ev) {
      if (ev.target.classList && ev.target.classList.contains('geoResizeHandle')) userDragged = true;
    }, true);
    setTimeout(function () {
      if (userDragged || !panel.style.height) return;
      var pr = panel.getBoundingClientRect();
      if (!(pr.height > 0)) return;
      var maxBottom = pr.top;
      var kids = panel.querySelectorAll(':scope > *, #ctlPanelBody > *');
      kids.forEach(function (k) {
        if (k.classList && k.classList.contains('geoResizeHandle')) return;
        var r = k.getBoundingClientRect();
        if (r.height > 0 && r.bottom > maxBottom) maxBottom = r.bottom;
      });
      var needed = Math.round(maxBottom - pr.top) + 14;
      if (pr.height - needed > 90 && needed >= MINH) {
        apply(null, needed);
        try {
          var r2 = panel.getBoundingClientRect();
          localStorage.setItem(key, JSON.stringify({ w: Math.round(r2.width), h: Math.round(r2.height) }));
        } catch (e) { /* noop */ }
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

  function init() {
    addThemeButton();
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
