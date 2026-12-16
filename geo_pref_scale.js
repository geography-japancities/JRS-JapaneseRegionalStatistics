// 都道府県切替＋色スケール共通ヘルパー（2026-12-16 担当B: tabfix2）
// 方針:
//  - 0から増えるタイプ（件数・面積・割合・密度・価格等）は1色濃淡（sequential）。
//    黒背景の既存約束「明るいほど大きい／優れている方を明るく」に合わせ、
//    濃い色→明るい色の順に並べる。優劣反転（小さい方が良い）は呼び出し側が
//    既存の invert 判定で t を反転する（色相は変えない）。
//  - ±があるタイプ（増減・差・収支・変動率）と、中心値（1倍・性比100等）を
//    境に意味が変わる比率は2色発散（diverging）。向きは既存ページの約束
//    「負・中心未満＝青、正・中心超＝赤」に統一する。
//    ※ ui_common.js の window.GeoScale.diverging は負=赤・正=青で向きが逆のため、
//      既存凡例と矛盾しないよう本ヘルパーの向きを正とする（GeoScale は未使用）。
//  - カテゴリ色（地域区分・地質/土壌区分・方位・系列色）は対象外で触らない。
//  - 都道府県集計: 合計可能な実数は合計、比率は分子・分母の合計から再計算、
//    平均・中央値など再計算できないものは出さない（null＝無色＋注記）。
//    特定都市のみの統計は対象外を0で埋めない。
(function () {
  'use strict';
  if (window.GeoPrefScale) return;

  // 1色濃淡（濃→明）。6段階と7段階。
  var SEQ6 = ['#0b2a4a', '#14508c', '#1f7fc1', '#3fa7d6', '#8fd0ee', '#eaf6ff'];
  var SEQ7 = ['#081f38', '#0b2a4a', '#14508c', '#1f7fc1', '#3fa7d6', '#8fd0ee', '#eaf6ff'];
  var GREEN7 = ['#0d2b16', '#14532d', '#1e7a3c', '#35a852', '#6fce7e', '#b5e7a8', '#f2fbe8'];
  var GREEN7_REV = GREEN7.slice().reverse(); // 明るい=小さい（優れている方を明るく）
  var RED7 = ['#3d0a0a', '#6e1414', '#a11f1f', '#cf3a2e', '#ef7d54', '#f9b183', '#fff1e0'];
  var RED7_REV = RED7.slice().reverse(); // 明るい=小さい（傾斜・急傾斜割合等）
  var ORANGE7 = ['#3d1a04', '#6e2f08', '#a34d0d', '#d97a16', '#f2a541', '#f9cd8a', '#fff6e0'];
  var AMBER7 = ['#2e2408', '#57451a', '#8a6d1f', '#bd9427', '#e3bc3f', '#f6dd8a', '#fffbe8'];
  // 2色発散（青→中心→赤）。中心は白に近い色。
  var DIV6 = ['#2166ac', '#67a9cf', '#dbe9f6', '#fde3d3', '#f4a582', '#b2182b'];
  var DIV7 = ['#2166ac', '#67a9cf', '#c4dcee', '#f7f7f7', '#fbd9c4', '#f4a582', '#b2182b'];

  function hexRgb(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  function ramp(stops, t) {
    t = Math.max(0, Math.min(1, t));
    var x = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), fr = x - i;
    var a = hexRgb(stops[i]), b = hexRgb(stops[i + 1]);
    return 'rgb(' + a.map(function (v, k) { return Math.round(v + (b[k] - v) * fr); }).join(',') + ')';
  }
  // t: 0..1（明るいほど大きい前提。反転は呼び出し側）
  function seqColor(t) { return ramp(SEQ6, t); }
  // t: -1..1（負=青、正=赤、0=中心）
  function divColor(t) { return ramp(DIV6, (Math.max(-1, Math.min(1, t)) + 1) / 2); }

  // 指標の性質判定。根拠は値域と指標名の両方を見る:
  //  - 値域が負と正にまたがる → 発散（中心0）。増減・差・収支・変動率・超過数等。
  //  - 昼夜間人口比率・特化係数は1を境に意味が変わる → 発散（中心1）。
  //  - 性比（女100）は100を境に男女どちらが多いか変わる → 発散（中心100）。
  //  - 倍率・比で値域が1をまたぐもの → 発散（中心1）。ただし商業地/住宅地価格比の
  //    ように1が下限に近いものは呼び出し側で seq 指定を優先できるよう、
  //    ここでは「倍率」を名前に含む場合のみ自動判定する。
  //  - それ以外（0から増える実数・割合・密度・価格・指数の多く）は1色濃淡。
  // 誤判定リスクは work/tabfix2_20261216/NOTES_tabfix2.md に一覧化する。
  var CENTER1_NAME = /(昼夜間人口比率|特化係数)/;
  function classify(values, label) {
    var vs = (values || []).filter(function (v) { return v != null && isFinite(v); });
    if (!vs.length) return { type: 'seq', center: null, extent: 0, reason: '値なし' };
    var sorted = vs.slice().sort(function (a, b) { return a - b; });
    var min = sorted[0], max = sorted[sorted.length - 1];
    var name = label || '';
    var center = null, reason = '0から増えるタイプ（1色濃淡）';
    if (min < 0 && max > 0) { center = 0; reason = '値域が負と正にまたがる（±）'; }
    else if (CENTER1_NAME.test(name) && min < 1 && max > 1) { center = 1; reason = '中心1を境に意味が変わる比率'; }
    else if (CENTER1_NAME.test(name) && min < 100 && max > 100) { center = 100; reason = '中心100（%表記）を境に意味が変わる比率'; }
    else if (/性比/.test(name) && min < 100 && max > 100) { center = 100; reason = '性比は100が男女同数'; }
    else if (/倍率/.test(name) && min < 1 && max > 1) { center = 1; reason = '倍率は1が同水準'; }
    if (center === null) return { type: 'seq', center: null, extent: 0, reason: reason, min: min, max: max };
    // キャップは2〜98%ileの中心からの距離の大きい方（都市部の極端値で色差を潰さない）
    var lo = sorted[Math.floor(sorted.length * 0.02)], hi = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))];
    var extent = Math.max(Math.abs(lo - center), Math.abs(hi - center)) || Math.max(Math.abs(min - center), Math.abs(max - center)) || 1;
    return { type: 'div', center: center, extent: extent, reason: reason, min: min, max: max };
  }
  // classify 結果から色を返す。seq の場合は分位数 t を呼び出し側が渡す想定のため、
  // ここでは div のみ色を返し、seq は null（呼び出し側の既存スケールを使う）。
  function divColorOf(cls, v) {
    if (!cls || cls.type !== 'div' || v == null || !isFinite(v)) return null;
    return divColor((v - cls.center) / (cls.extent || 1));
  }
  function legendNote(cls, fmt, unit) {
    if (!cls || cls.type !== 'div') return '';
    var c = cls.center;
    var lo = fmt ? fmt(c - cls.extent) : (c - cls.extent);
    var hi = fmt ? fmt(c + cls.extent) : (c + cls.extent);
    return '発散スケール：青（' + (c === 0 ? '負' : c + (unit || '') + '未満') + '）〜中心' + c + (unit || '') +
      '〜赤（' + (c === 0 ? '正' : c + (unit || '') + '超') + '）／' + lo + '〜' + hi + (unit || '') +
      'でキャップ（2〜98%ile）。明るい＝中心から離れている';
  }

  // ---- 都道府県集計ユーティリティ ----
  // rows: [{code:'01101', v:数値|null, w:重み|null}] → { '01': 値|null }
  // how: 'sum' 合計 / 'wmean' 重み付き平均（比率の分子分母再計算と同等）/
  //      'max' 最大 / 'min' 最小
  // 値のある自治体が1つもない県は null（対象外・データなし。0で埋めない）。
  // requireAll: true の場合、県内に欠測自治体があれば null（部分合計を県計と偽らない）。
  function aggregateByPref(rows, how, requireAll) {
    var acc = {};
    (rows || []).forEach(function (r) {
      if (!r || !r.code) return;
      var pc = String(r.code).slice(0, 2);
      var a = acc[pc] || (acc[pc] = { sum: 0, wsum: 0, wtot: 0, max: null, min: null, n: 0, missing: 0 });
      if (r.v == null || !isFinite(r.v)) { a.missing++; return; }
      a.n++; a.sum += r.v;
      if (r.w != null && isFinite(r.w) && r.w > 0) { a.wsum += r.v * r.w; a.wtot += r.w; }
      if (a.max === null || r.v > a.max) a.max = r.v;
      if (a.min === null || r.v < a.min) a.min = r.v;
    });
    var out = {};
    Object.keys(acc).forEach(function (pc) {
      var a = acc[pc];
      if (!a.n || (requireAll && a.missing > 0)) { out[pc] = null; return; }
      out[pc] = how === 'wmean' ? (a.wtot > 0 ? a.wsum / a.wtot : null)
        : how === 'max' ? a.max
        : how === 'min' ? a.min
        : a.sum;
    });
    return out;
  }
  // 比率の県再計算: 分子・分母を別々に合計してから割る（単純平均はしない）。
  function ratioByPref(rows, mult) {
    var num = {}, den = {};
    (rows || []).forEach(function (r) {
      if (!r || !r.code || r.num == null || r.den == null || !isFinite(r.num) || !isFinite(r.den)) return;
      var pc = String(r.code).slice(0, 2);
      num[pc] = (num[pc] || 0) + r.num;
      den[pc] = (den[pc] || 0) + r.den;
    });
    var out = {};
    Object.keys(den).forEach(function (pc) { out[pc] = den[pc] ? num[pc] / den[pc] * (mult || 1) : null; });
    return out;
  }
  // 再計算できない指標（平均・中央値など）の名前判定。分子・分母が別に取れる場合は
  // そちらを優先し、この判定は「分子分母なしで平均値だけが公表されている」場合に使う。
  var NON_RECOMPUTABLE = /(平均年齢|年齢中位数|中央値|中位数)/;
  function isNonRecomputable(label) { return NON_RECOMPUTABLE.test(label || ''); }

  window.GeoPrefScale = {
    SEQ6: SEQ6, SEQ7: SEQ7, GREEN7: GREEN7, GREEN7_REV: GREEN7_REV,
    RED7: RED7, RED7_REV: RED7_REV, ORANGE7: ORANGE7, AMBER7: AMBER7,
    DIV6: DIV6, DIV7: DIV7,
    ramp: ramp, seqColor: seqColor, divColor: divColor,
    classify: classify, divColorOf: divColorOf, legendNote: legendNote,
    aggregateByPref: aggregateByPref, ratioByPref: ratioByPref,
    isNonRecomputable: isNonRecomputable
  };
})();
