/* 合併内訳グラフの色対応補助 (2026-12-21 chartlabel v1221c1)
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
    var rects = Array.prototype.slice.call(svg.querySelectorAll('rect')).filter(function (r) {
      var t = r.querySelector('title');
      return t && /旧自治体/.test(t.textContent);
    });
    if (!rects.length) return;
    busy = true;
    try {
      svg.dataset.partLabels = '1';
      rects.forEach(function (r) {
        var t = r.querySelector('title').textContent;
        r.dataset.partName = t.split('（旧自治体）')[0].trim();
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

      // 名前の直接表示: 高さが足りる部分は中へ、薄い部分は代表年だけ引き出し線で右へ
      var leaders = [];
      rects.forEach(function (r) {
        var x = +r.getAttribute('x'), y = +r.getAttribute('y');
        var w = +r.getAttribute('width'), h = +r.getAttribute('height');
        var name = r.dataset.partName;
        if (h >= 15 && w >= name.length * 10 + 4) {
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
      // 引き出し線の名前同士が重ならないよう縦に間隔を空ける
      leaders.sort(function (a, b) { return a.ly - b.ly; });
      var minGap = 21, prevY = -Infinity;
      leaders.forEach(function (L) {
        L.ty = Math.max(L.ly, prevY + minGap);
        prevY = L.ty;
      });
      leaders.forEach(function (L) {
        var line = document.createElementNS(NS, 'line');
        line.setAttribute('x1', L.x + L.w); line.setAttribute('y1', L.ly);
        line.setAttribute('x2', L.x + L.w + 10); line.setAttribute('y2', L.ty);
        line.setAttribute('stroke', '#9db8d2'); line.setAttribute('stroke-width', '1');
        line.dataset.partLabel = L.name;
        svg.appendChild(line);
        var t2 = document.createElementNS(NS, 'text');
        t2.setAttribute('x', L.x + L.w + 13); t2.setAttribute('y', L.ty + 4);
        t2.setAttribute('font-size', '12'); t2.setAttribute('stroke', '#0d1626'); t2.setAttribute('stroke-width', '3'); t2.setAttribute('paint-order', 'stroke'); t2.setAttribute('fill', '#e8eef7');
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
