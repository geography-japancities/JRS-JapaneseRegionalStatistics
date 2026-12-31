/* JRS アニメーション共通部品 (2026-12-31, JRS.ver.150 motion)
   データ・計算・URL・既存機能は変えない。操作をアニメーション完了待ちにしない。
   数値の途中値は作らない。欠測・秘匿の表示は変えない。点滅は使わない。
   2秒を超えて続く動き（フローのドット）には停止ボタンを付ける。 */
(function () {
  'use strict';
  if (window.__jrsMotion) return; window.__jrsMotion = 1;
  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  window.JrsMotion = { reduced: reduced, version: 'JRS.ver.150' };

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  ready(function () {
    /* ---- 読み込み進行バー ---- */
    var bar = document.createElement('div');
    bar.id = 'jrsMotionBar'; bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    var barTimer = null;
    function showBar() {
      bar.classList.add('on');
      clearTimeout(barTimer);
      barTimer = setTimeout(function () { bar.classList.remove('on'); }, 1800);
    }
    function hideBarSoon() {
      clearTimeout(barTimer);
      barTimer = setTimeout(function () { bar.classList.remove('on'); }, 250);
    }
    window.JrsMotion.showBar = showBar;
    window.JrsMotion.hideBar = hideBarSoon;

    /* ---- チェック印（お気に入り・URLコピー） ---- */
    var check = document.createElement('div');
    check.id = 'jrsMotionCheck'; check.textContent = '✓'; check.setAttribute('aria-hidden', 'true');
    document.body.appendChild(check);
    var checkTimer = null;
    function showCheck() {
      check.classList.add('on');
      clearTimeout(checkTimer);
      checkTimer = setTimeout(function () { check.classList.remove('on'); }, 900);
    }
    window.JrsMotion.showCheck = showCheck;

    /* ---- クリック・変更の共通反応 ---- */
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      var btn = t.closest ? t.closest('button,[role="button"],a') : null;
      if (!btn) return;
      var label = (btn.textContent || '') + ' ' + (btn.id || '') + ' ' + (btn.className || '');
      if (/お気に入り|コピー|copy|favorite|fav/i.test(label)) showCheck();
      if (btn.closest && btn.closest('#tabs,#midtabs,#subtabs')) showBar();
    }, true);
    document.addEventListener('change', function (ev) {
      if (ev.target && ev.target.tagName === 'SELECT') { showBar(); mapFade(); }
    }, true);

    /* ---- 地図の色切り替えフェード ---- */
    var mapEl = document.getElementById('map');
    var fadeTimer = null;
    function mapFade() {
      if (reduced || !mapEl) return;
      mapEl.classList.add('jrs-motion-mapfade');
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(function () { mapEl.classList.remove('jrs-motion-mapfade'); }, 160);
    }
    window.JrsMotion.mapFade = mapFade;

    /* ---- 右パネル内容変更の滑り込み ---- */
    var panel = document.getElementById('panel');
    if (panel && !reduced && window.MutationObserver) {
      var panelTimer = null, lastLen = panel.innerHTML.length;
      new MutationObserver(function () {
        var len = panel.innerHTML.length;
        if (Math.abs(len - lastLen) < 40) { lastLen = len; return; }
        lastLen = len;
        clearTimeout(panelTimer);
        panelTimer = setTimeout(function () {
          panel.classList.remove('jrs-motion-enter');
          void panel.offsetWidth;
          panel.classList.add('jrs-motion-enter');
          hideBarSoon();
        }, 60);
      }).observe(panel, { childList: true, subtree: false });
    }

    /* ---- 凡例: 押した区分以外を薄く（もう一度押すと戻る） ---- */
    var legend = document.getElementById('legend');
    if (legend) {
      legend.addEventListener('click', function (ev) {
        var item = ev.target;
        while (item && item.parentNode !== legend) item = item.parentNode;
        if (!item || item === legend) return;
        var wasSel = item.classList.contains('jrs-legend-sel');
        Array.prototype.forEach.call(legend.children, function (c) {
          c.classList.remove('jrs-legend-dim', 'jrs-legend-sel');
        });
        if (!wasSel) {
          Array.prototype.forEach.call(legend.children, function (c) {
            if (c !== item) c.classList.add('jrs-legend-dim');
          });
          item.classList.add('jrs-legend-sel');
        }
      });
      if (window.MutationObserver) {
        new MutationObserver(function () {
          Array.prototype.forEach.call(legend.children, function (c) {
            c.classList.remove('jrs-legend-dim', 'jrs-legend-sel');
          });
          hideBarSoon();
        }).observe(legend, { childList: true });
      }
    }

    /* ---- 詳細設定などの開閉をなめらかに ---- */
    if (!reduced) {
      document.addEventListener('click', function (ev) {
        var summary = ev.target.closest ? ev.target.closest('summary') : null;
        if (!summary) return;
        var details = summary.parentElement;
        if (!details || details.tagName !== 'DETAILS') return;
        if (details.open) return; /* 閉じる側は即時（操作を待たせない） */
        setTimeout(function () {
          var body = Array.prototype.filter.call(details.children, function (c) {
            return c.tagName !== 'SUMMARY';
          });
          body.forEach(function (el) {
            el.classList.remove('jrs-motion-rise');
            void el.offsetWidth;
            el.classList.add('jrs-motion-rise');
          });
        }, 0);
      }, true);
    }

    /* ---- AI回答の順次表示 ---- */
    var answer = document.getElementById('answerCard');
    if (answer && !reduced && window.MutationObserver) {
      var ansTimer = null;
      new MutationObserver(function () {
        clearTimeout(ansTimer);
        ansTimer = setTimeout(function () {
          var blocks = answer.querySelectorAll(
            '#ansTitle,#answerCard .ans-block,#ansEvidence,#ansSources,#ansCautions');
          var list = blocks.length ? blocks : answer.children;
          Array.prototype.forEach.call(list, function (el, i) {
            if (!el || !el.style) return;
            el.style.animationDelay = (i * 70) + 'ms';
            el.classList.remove('jrs-motion-rise');
            void el.offsetWidth;
            el.classList.add('jrs-motion-rise');
          });
        }, 80);
      }).observe(answer, { childList: true, subtree: true, characterData: false });
    }

    /* ---- 比較ページのタブ切替フェード ---- */
    if (/compare\.html$/.test(location.pathname) && !reduced) {
      document.addEventListener('click', function (ev) {
        var btn = ev.target.closest ? ev.target.closest('button,[role="tab"]') : null;
        if (!btn) return;
        var main = document.querySelector('main') || document.body;
        main.classList.remove('jrs-motion-fade');
        void main.offsetWidth;
        main.classList.add('jrs-motion-fade');
      }, true);
    }

    /* ---- フロー: 矢印に沿って点が流れる（停止ボタン付き） ---- */
    if (/flows\.html$/.test(location.pathname) && !reduced) {
      var flowOn = true, flowRaf = null, flowDots = [];
      var flowBtn = document.createElement('button');
      flowBtn.id = 'jrsFlowMotionBtn'; flowBtn.type = 'button';
      flowBtn.textContent = '流れの動きを止める';
      var anchor = document.querySelector('h1') || document.body.firstChild;
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(flowBtn, anchor.nextSibling);
      function clearDots() {
        flowDots.forEach(function (d) { if (d.el.parentNode) d.el.parentNode.removeChild(d.el); });
        flowDots = [];
      }
      function buildDots() {
        clearDots();
        document.querySelectorAll('svg path[marker-end]').forEach(function (path) {
          try {
            var len = path.getTotalLength();
            if (!len || len < 30) return;
            var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            c.setAttribute('r', '3');
            c.setAttribute('fill', path.getAttribute('stroke') || '#4db6e2');
            c.setAttribute('opacity', '0.9');
            c.setAttribute('pointer-events', 'none');
            path.parentNode.appendChild(c);
            flowDots.push({ el: c, path: path, len: len, off: Math.random() });
          } catch (e) {}
        });
      }
      function tick(ts) {
        if (!flowOn) return;
        flowDots.forEach(function (d) {
          try {
            var t = ((ts / 2600) + d.off) % 1;
            var p = d.path.getPointAtLength(t * d.len);
            d.el.setAttribute('cx', p.x); d.el.setAttribute('cy', p.y);
          } catch (e) {}
        });
        flowRaf = requestAnimationFrame(tick);
      }
      function startFlow() {
        buildDots();
        if (flowDots.length) flowRaf = requestAnimationFrame(tick);
      }
      flowBtn.addEventListener('click', function () {
        flowOn = !flowOn;
        flowBtn.textContent = flowOn ? '流れの動きを止める' : '流れの動きを動かす';
        if (flowOn) startFlow();
        else { cancelAnimationFrame(flowRaf); clearDots(); }
      });
      /* フロー図が描き直されたらドットを作り直す */
      if (window.MutationObserver) {
        var flowTimer = null;
        new MutationObserver(function () {
          if (!flowOn) return;
          clearTimeout(flowTimer);
          flowTimer = setTimeout(startFlow, 400);
        }).observe(document.body, { childList: true, subtree: true });
      }
      setTimeout(startFlow, 800);
    }
  });
})();
