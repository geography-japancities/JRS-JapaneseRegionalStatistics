/* 合併内訳グラフの色対応補助 (2026-12-22 chartlabel v1222c2: ラベル衝突回避・枠内配置)
   積み上げ部分へ自治体名を直接表示し、部分と凡例を連動して光らせる。
   対象は #graphChart のSVGと #graphLegend（census/agriculture/economy/finance/housing共通）。 */
(function () {
  if (window.__chartPartLabels) return;
  window.__chartPartLabels = 1;
  var NS = 'http://www.w3.org/2000/svg';
  var busy = false;

  function legendItems() {
    var lg = document.getElementById('graphLegend');
    if (!lg) return [];
    return Array.prototype.slice.call(lg.querySelectorAll('span')).filter(function (sp) {
      var i = sp.querySelector('i');
      return i && sp.textContent.trim() && lg.textContent.indexOf('合併した年の内訳') >= 0 &&
        sp.compareDocumentPosition(lg) !== 0;
    }).map(function (sp) {
      var i = sp.querySelector('i');
      return { el: sp, name: sp.textContent.trim(), color: i.style.background };
    }).filter(function (x, idx, arr) {
      // 先頭の自治体名スパン（単独色）を除く: 内訳ラベルより後ろのものだけ
      var lg2 = document.getElementById('graphLegend');
      var labelNode = Array.prototype.slice.call(lg2.querySelectorAll('span')).find(function (s) {
        return s.textContent.indexOf('合併した年の内訳') >= 0;
      });
      return labelNode && (labelNode.compareDocumentPosition(x.el) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
  }

  function enhance() {
    if (busy) return;
    var chart = document.getElementById('graphChart');
    if (!chart) return;
    var svg = chart.querySelector('svg');
    if (!svg || svg.dataset.partLabels) return;
    var items = legendItems();
    if (!items.length) return;
    var names = items.map(function (it) { return it.name; })
      .sort(function (a, b) { return b.length - a.length; });
    function toRgb(c) {
      var m = /^#([0-9a-f]{6})$/i.exec((c || '').trim());
      if (!m) return (c || '').replace(/\s/g, '');
      var n = parseInt(m[1], 16);
      return 'rgb(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ')';
    }
    var partFills = items.map(function (it) { return toRgb(it.color); });
    var rects = Array.prototype.slice.call(svg.querySelectorAll('rect')).filter(function (r) {
      var t = r.querySelector('title');
      if (!t) return false;
      // 内訳部分だけ（単独の棒は凡例色と違うので除く）
      // census: 「名前（旧自治体） 年: 値」/ housing:「名前 値」/ 農林・経済・財政:「名前 年: 値」(class=gPart)
      var isPart = /旧自治体/.test(t.textContent) || r.getAttribute('class') === 'gPart' ||
        names.some(function (n) { return t.textContent.indexOf(n + ' ') === 0; });
      return isPart && partFills.indexOf(toRgb(r.getAttribute('fill'))) >= 0;
    });
    if (!rects.length) return;
    busy = true;
    try {
      svg.dataset.partLabels = '1';
      rects.forEach(function (r) {
        var t = r.querySelector('title').textContent;
        var hit = names.find(function (n) { return t.indexOf(n) === 0; });
        r.dataset.partName = hit || t.split('（旧自治体）')[0].split(' ')[0].trim();
        r.style.cursor = 'pointer';
        r.style.transition = 'opacity .15s';
      });
      // 凡例の並びを積み上げ順（下から上、部分が最も多い年）に合わせる
      var byX = {};
      rects.forEach(function (r) {
        var x = r.getAttribute('x');
        (byX[x] = byX[x] || []).push(r);
      });
      var bestX = Object.keys(byX).sort(function (a, b) { return byX[b].length - byX[a].length; })[0];
      var stackOrder = byX[bestX].slice()
        .sort(function (a, b) { return (+b.getAttribute('y')) - (+a.getAttribute('y')); })
        .map(function (r) { return r.dataset.partName; });
      var lg = document.getElementById('graphLegend');
      var parent = items[0].el.parentNode;
      var anchor = items[items.length - 1].el.nextSibling;
      items.slice().sort(function (a, b) {
        var ia = stackOrder.indexOf(a.name), ib = stackOrder.indexOf(b.name);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      }).forEach(function (it) { parent.insertBefore(it.el, anchor); });
      items.forEach(function (it) {
        it.el.dataset.partName = it.name;
        it.el.style.cursor = 'pointer';
        it.el.style.borderRadius = '4px';
        it.el.style.padding = '1px 4px';
        it.el.style.transition = 'background .15s, opacity .15s';
      });

      function highlight(name) {
        rects.forEach(function (r) {
          r.style.opacity = (!name || r.dataset.partName === name) ? '1' : '0.18';
        });
        svg.querySelectorAll('[data-part-label]').forEach(function (t) {
          t.style.opacity = (!name || t.dataset.partLabel === name) ? '1' : '0.25';
        });
        items.forEach(function (it) {
          it.el.style.background = (name && it.name === name) ? 'rgba(255,184,77,.25)' : '';
          it.el.style.opacity = (!name || it.name === name) ? '1' : '0.45';
          it.el.style.fontWeight = (name && it.name === name) ? '700' : '';
        });
      }
      rects.forEach(function (r) {
        r.addEventListener('mouseenter', function () { highlight(r.dataset.partName); });
        r.addEventListener('mouseleave', function () { highlight(null); });
      });
      items.forEach(function (it) {
        it.el.addEventListener('mouseenter', function () { highlight(it.name); });
        it.el.addEventListener('mouseleave', function () { highlight(null); });
      });

      // 名前の直接表示: 高さが足りる部分は中へ、薄い部分は代表年だけ引き出し線で横へ
      var leaders = [];
      rects.forEach(function (r) {
        var x = +r.getAttribute('x'), y = +r.getAttribute('y');
        var w = +r.getAttribute('width'), h = +r.getAttribute('height');
        var name = r.dataset.partName;
        if (h >= 18 && w >= name.length * 11) {
          var t = document.createElementNS(NS, 'text');
          t.setAttribute('x', x + w / 2); t.setAttribute('y', y + h / 2 + 4);
          t.setAttribute('text-anchor', 'middle');
          t.setAttribute('font-size', '11'); t.setAttribute('font-weight', '700');
          t.setAttribute('fill', '#0d1626');
          t.setAttribute('pointer-events', 'none');
          t.dataset.partLabel = name;
          t.textContent = name;
          svg.appendChild(t);
        } else if (r.getAttribute('x') === bestX && h >= 3) {
          leaders.push({ x: x, w: w, ly: y + h / 2, name: name });
        }
      });
      // 引き出し線ラベル: 既存の文字（棒の値・目盛り・年）と重ならず、枠内に収まる位置へ置く
      var vb = (svg.getAttribute('viewBox') || '0 0 720 360').split(/\s+/).map(Number);
      var VW = vb[2], VH = vb[3];
      var occupied = [];
      svg.querySelectorAll('text').forEach(function (t) {
        try { var b = t.getBBox(); occupied.push({ x: b.x - 2, y: b.y - 2, w: b.width + 4, h: b.height + 4 }); } catch (e) {}
      });
      function overlaps(a, b) {
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      }
      var barXs = Array.prototype.slice.call(svg.querySelectorAll('rect'))
        .map(function (r) { return { x: +r.getAttribute('x'), w: +r.getAttribute('width') }; })
        .filter(function (b) { return b.w > 4; });
      leaders.sort(function (a, b) { return a.ly - b.ly; });
      leaders.forEach(function (L) {
        var th = 15;
        L.fs = 12;
        var tw = L.name.length * 12 + 4;
        // 隣の棒との隙間に収まるなら隙間へ（隣の棒・値ラベルに重ねない）
        var rightEdge = L.x + L.w;
        var nextX = Math.min.apply(null, barXs.filter(function (b) { return b.x > rightEdge + 1; })
          .map(function (b) { return b.x; }).concat([VW]));
        var prevRight = Math.max.apply(null, barXs.filter(function (b) { return b.x + b.w < L.x - 1; })
          .map(function (b) { return b.x + b.w; }).concat([0]));
        var gapR = nextX - rightEdge, gapL = L.x - prevRight;
        var offsets = [0, 17, -17, 34, -34, 51, -51, 68, -68, 85, -85, 102, -102];
        function tryPlace(tx, width) {
          for (var k = 0; k < offsets.length; k++) {
            var cy = L.ly + offsets[k];
            if (cy - th / 2 < 2 || cy + th / 2 > VH - 26) continue;
            var box = { x: tx, y: cy - th / 2, w: width, h: th };
            if (!occupied.some(function (o) { return overlaps(box, o); })) return cy;
          }
          return null;
        }
        L.mode = null;
        var fsR = Math.min(11, Math.floor((gapR - 2) / L.name.length));
        var fsL = Math.min(11, Math.floor((gapL - 2) / L.name.length));
        if (fsR >= 9) {                                  // 右の隙間（入る文字サイズで）
          L.fs = fsR; L.side = 1; L.tx = rightEdge + Math.max(1, (gapR - L.name.length * fsR) / 2);
          L.ty = tryPlace(L.tx, L.name.length * fsR); if (L.ty !== null) L.mode = 'gap';
        }
        if (!L.mode && fsL >= 9) {                       // 左の隙間
          L.fs = fsL; L.side = -1; L.tx = prevRight + Math.max(1, (gapL - L.name.length * fsL) / 2);
          L.ty = tryPlace(L.tx, L.name.length * fsL); if (L.ty !== null) L.mode = 'gap';
        }
        if (!L.mode && L.w >= L.name.length * 11) {      // 隙間に入らなければ自分の棒の中（白文字）
          L.fs = 11; L.side = 0; L.tx = L.x + (L.w - L.name.length * 11) / 2;
          L.ty = tryPlace(L.tx, L.name.length * 11); if (L.ty !== null) L.mode = 'inside';
        }
        if (!L.mode) {                                   // 最終手段: 横へ出し、文字同士だけ避ける
          L.fs = 12;
          L.side = (rightEdge + 13 + tw <= VW - 2) ? 1 : -1;
          L.tx = L.side > 0 ? rightEdge + 13 : L.x - 13 - tw;
          if (L.tx < 2) { L.side = 1; L.tx = Math.min(rightEdge + 13, VW - 2 - tw); }
          L.ty = tryPlace(L.tx, tw);
          if (L.ty === null) L.ty = Math.max(10, Math.min(L.ly, VH - 34));
          L.mode = 'side';
        }
        occupied.push({ x: L.tx, y: L.ty - th / 2, w: L.name.length * L.fs, h: th });
      });
      leaders.forEach(function (L) {
        if (L.mode !== 'inside') {
          var ex = L.side > 0 ? L.x + L.w : L.x;
          var lx2 = L.side > 0 ? L.tx - 1 : L.tx + L.name.length * L.fs + 1;
          var line = document.createElementNS(NS, 'line');
          line.setAttribute('x1', ex); line.setAttribute('y1', L.ly);
          line.setAttribute('x2', lx2); line.setAttribute('y2', L.ty);
          line.setAttribute('stroke', '#9db8d2'); line.setAttribute('stroke-width', '1');
          line.dataset.partLabel = L.name;
          svg.appendChild(line);
        }
        var t2 = document.createElementNS(NS, 'text');
        t2.setAttribute('x', L.tx);
        t2.setAttribute('y', L.ty + 4);
        t2.setAttribute('font-size', String(L.fs)); t2.setAttribute('font-weight', '700'); t2.setAttribute('stroke', '#0d1626'); t2.setAttribute('stroke-width', '2'); t2.setAttribute('paint-order', 'stroke'); t2.setAttribute('fill', '#ffffff');
        t2.setAttribute('pointer-events', 'none');
        t2.dataset.partLabel = L.name;
        t2.textContent = L.name;
        svg.appendChild(t2);
      });
    } finally { busy = false; }
  }

  var obs = new MutationObserver(function () { enhance(); });
  function start() {
    var chart = document.getElementById('graphChart');
    var lg = document.getElementById('graphLegend');
    if (chart) obs.observe(chart, { childList: true });
    if (lg) obs.observe(lg, { childList: true });
    enhance();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
