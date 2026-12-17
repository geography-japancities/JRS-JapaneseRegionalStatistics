// エネルギー L1 フロー図（サンキー）右パネル表示用試作断片（2026-12-17 担当C）
// 前提: energy_consumption_data.js（window.ENERGY_CONSUMPTION）を遅延読込済み。
// 使い方: renderEnergyFlow(document.getElementById('panelFlow'), '13101')
// 左=エネルギー種別6（石炭系・石油系・ガス系・再生可能未活用・電力・熱）、右=部門4（産業・業務他・家庭・運輸・家庭旅客）。
// 値は2022年度・都道府県公式推計の市区町村按分推計（TJ）。推計注記を図内に必ず表示する。
(function () {
  var FUEL = ['石炭系', '石油系', 'ガス系', '再生可能・未活用', '電力', '熱'];
  var SECTOR = ['産業', '業務他', '家庭', '運輸（家庭旅客）'];
  var FCOLOR = ['#8d6e63', '#e67e22', '#5dade2', '#58d68d', '#f4d03f', '#ec7063'];
  function fmt(v) { return v >= 1000 ? Math.round(v).toLocaleString('ja-JP') : v.toFixed(1); }
  window.renderEnergyFlow = function (el, code) {
    if (!el) return false;
    var D = window.ENERGY_CONSUMPTION;
    var mat = D && D.flow ? D.flow[code] : null;
    if (!mat) { el.innerHTML = '<p class="note">エネルギーフロー（按分推計）：データなし</p>'; return false; }
    var W = Math.max(280, el.clientWidth || 330), H = 300, padT = 8, padB = 34;
    var fuelTot = [0, 0, 0, 0, 0, 0], secTot = [0, 0, 0, 0], total = 0;
    for (var i = 0; i < 4; i++) for (var j = 0; j < 6; j++) {
      var v = mat[i][j] || 0; fuelTot[j] += v; secTot[i] += v; total += v;
    }
    if (!(total > 0)) { el.innerHTML = '<p class="note">エネルギーフロー（按分推計）：データなし</p>'; return false; }
    var usable = H - padT - padB, gap = 6;
    function layout(tots) {
      var n = tots.filter(function (x) { return x > 0; }).length;
      var scale = (usable - gap * Math.max(0, n - 1)) / total, y = padT, out = [];
      tots.forEach(function (t) {
        var h = t > 0 ? Math.max(2, t * scale) : 0;
        out.push({ y: y, h: h }); if (t > 0) y += h + gap;
      });
      return out;
    }
    var L = layout(fuelTot), R = layout(secTot);
    var xL = 92, xR = W - 108, bw = 12;
    var curL = L.map(function (d) { return d.y; }), curR = R.map(function (d) { return d.y; });
    var scaleL = usable / total;
    var s = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="エネルギーフロー図（按分推計）" style="max-width:100%">';
    // links first (fuel -> sector), stacked in sector order on left, fuel order on right
    var linkPaths = [];
    for (var j2 = 0; j2 < 6; j2++) for (var i2 = 0; i2 < 4; i2++) {
      var val = mat[i2][j2] || 0; if (val <= 0) continue;
      var h = Math.max(0.6, val * scaleL * 0.92);
      var y1 = curL[j2], y2 = curR[i2];
      curL[j2] += h; curR[i2] += h;
      var mx = (xL + bw + xR) / 2;
      linkPaths.push('<path d="M' + (xL + bw) + ' ' + y1 + ' C' + mx + ' ' + y1 + ',' + mx + ' ' + y2 + ',' + xR + ' ' + y2 +
        ' L' + xR + ' ' + (y2 + h) + ' C' + mx + ' ' + (y2 + h) + ',' + mx + ' ' + (y1 + h) + ',' + (xL + bw) + ' ' + (y1 + h) +
        ' Z" fill="' + FCOLOR[j2] + '" fill-opacity="0.45"><title>' + FUEL[j2] + ' → ' + SECTOR[i2] + '：' + fmt(val) + ' TJ（' + (val / total * 100).toFixed(1) + '%）</title></path>');
    }
    s += linkPaths.join('');
    FUEL.forEach(function (name, j) {
      if (fuelTot[j] <= 0) return;
      s += '<rect x="' + xL + '" y="' + L[j].y + '" width="' + bw + '" height="' + L[j].h + '" fill="' + FCOLOR[j] + '"/>' +
        '<text x="' + (xL - 4) + '" y="' + (L[j].y + L[j].h / 2 + 4) + '" text-anchor="end" font-size="11" fill="currentColor">' + name + '</text>';
    });
    SECTOR.forEach(function (name, i) {
      if (secTot[i] <= 0) return;
      s += '<rect x="' + xR + '" y="' + R[i].y + '" width="' + bw + '" height="' + R[i].h + '" fill="#7fb3d5"/>' +
        '<text x="' + (xR + bw + 4) + '" y="' + (R[i].y + R[i].h / 2 + 4) + '" font-size="11" fill="currentColor">' + name + ' ' + (secTot[i] / total * 100).toFixed(0) + '%</text>';
    });
    s += '<text x="0" y="' + (H - 18) + '" font-size="10.5" fill="currentColor">合計 ' + fmt(total) + ' TJ（2022年度・按分推計）</text>' +
      '<text x="0" y="' + (H - 4) + '" font-size="10.5" fill="currentColor">都道府県公式推計を市区町村へ按分。運輸は家庭旅客のみ、貨物等は含まない。</text></svg>';
    el.innerHTML = s;
    return true;
  };
})();
