/* JRS アニメーション共通部品 (2026-12-31, JRS.ver.162 home162／161 primary155／154 yearplay（年次再生）／150 motion)
   データ・計算・URL・既存機能は変えない。操作をアニメーション完了待ちにしない。
   数値の途中値は作らない。欠測・秘匿の表示は変えない。点滅は使わない。
   2秒を超えて続く動き（フローのドット）には停止ボタンを付ける。 */
(function () {
  'use strict';
  if (window.__jrsMotion) return; window.__jrsMotion = 1;
  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  window.JrsMotion = { reduced: reduced, version: 'JRS.ver.162' };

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

    /* ---- 年次再生（154）: 色区切りを全年代で固定して年を順に切り替える ----
       ページ側が window.JRS_YEAR_PLAY_HOOKS = {prepare, setFixed} を用意した
       ページだけにボタンを出す。prepare() は再生する年（選択肢の値・昇順）と
       全年代の値を合わせた固定スケールをページ側に用意し、setFixed(true/false)
       で描画側のスケール切替を行う。数値の途中値は作らず、各年の公表値だけを出す。
       欠測・秘匿の表示は各ページの従来どおり。手動操作（年次・指標・単位・タブ・
       表示切替・フォーカス）で即座に止め、固定スケールも外す。 */
    (function yearPlay() {
      var hooks = window.JRS_YEAR_PLAY_HOOKS;
      var sel = document.getElementById('yearSel');
      if (!hooks || !sel || !sel.parentNode) return;
      var btn = document.createElement('button');
      btn.id = 'jrsYearPlayBtn'; btn.type = 'button';
      btn.textContent = '▶ 年次再生';
      btn.title = '色の区切りを全年代で固定して、年を古い順に切り替えます';
      var status = document.createElement('span');
      status.id = 'jrsYearPlayStatus'; status.setAttribute('aria-live', 'polite');
      sel.parentNode.insertBefore(btn, sel.nextSibling);
      sel.parentNode.insertBefore(status, btn.nextSibling);

      var playing = false, preparing = false, internal = false, fixedOn = false;
      var runId = 0;
      function setBtn() {
        btn.textContent = playing ? '■ 停止' : '▶ 年次再生';
        btn.classList.toggle('playing', playing);
        btn.disabled = preparing;
      }
      function clearFixed() {
        if (fixedOn) { try { hooks.setFixed(false); } catch (e) {} fixedOn = false; }
      }
      function dispatchYear() {
        internal = true;
        try { sel.dispatchEvent(new Event('change', { bubbles: true })); }
        finally { internal = false; }
      }
      function stop(reason, redraw) {
        if (!playing && !fixedOn) return;
        runId++;
        playing = false;
        clearFixed();
        setBtn();
        if (reason) status.textContent = reason;
        if (redraw) dispatchYear();
      }
      function waitSettle() {
        return new Promise(function (resolve) {
          var done = false;
          var legend = document.getElementById('legend');
          var msg = document.getElementById('msg');
          var obs = null;
          function finish() {
            if (done) return; done = true;
            if (obs) obs.disconnect();
            resolve();
          }
          if (window.MutationObserver && (legend || msg)) {
            obs = new MutationObserver(function () {
              /* 描き直しの凡例・メッセージ更新を見たら、少し置いて次へ */
              setTimeout(finish, 120);
            });
            if (legend) obs.observe(legend, { childList: true });
            if (msg) obs.observe(msg, { childList: true, characterData: true, subtree: true });
          }
          setTimeout(finish, 4000);
        });
      }
      function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
      function labelOf(v) {
        for (var i = 0; i < sel.options.length; i++) {
          if (sel.options[i].value === String(v)) return sel.options[i].textContent;
        }
        return String(v);
      }
      btn.addEventListener('click', function () {
        if (playing) { stop('年次再生を止めました。色の区切りは通常の年次別に戻しました。', true); return; }
        if (preparing) return;
        if (reduced) {
          status.textContent = '視差効果を減らす設定のため、自動再生はしません。年次を手で切り替えてください。';
          return;
        }
        if (sel.disabled) {
          status.textContent = '地図表示のときに年次再生できます。';
          return;
        }
        preparing = true; setBtn();
        status.textContent = '全年代の値を集めて、色の区切りを固定しています…';
        var myRun = ++runId;
        Promise.resolve().then(function () { return hooks.prepare(); }).then(function (res) {
          preparing = false;
          if (myRun !== runId) { setBtn(); return; }
          if (!res || res.error || !res.values || res.values.length < 2) {
            setBtn();
            status.textContent = (res && res.error) ||
              'この指標は、値のある年が2年分以上ないため年次再生できません。';
            return;
          }
          try { hooks.setFixed(true); fixedOn = true; } catch (e) {}
          playing = true; setBtn();
          var values = res.values;
          (function step(i) {
            if (!playing || myRun !== runId) return;
            if (i >= values.length) {
              stop('年次再生が終わりました。色の区切りは通常の年次別に戻しました。', true);
              return;
            }
            sel.value = String(values[i]);
            status.textContent = '再生中 ' + labelOf(values[i]) + '（' + (i + 1) + '／' +
              values.length + '時点）・色の区切りは全年代で固定';
            dispatchYear();
            waitSettle().then(function () { return sleep(1150); }).then(function () {
              if (playing && myRun === runId) step(i + 1);
            });
          })(0);
        }).catch(function (e) {
          preparing = false; setBtn();
          status.textContent = '年次再生の準備に失敗しました: ' + (e && e.message ? e.message : e);
        });
      });
      /* 手動操作で止める（ページ側の描き直しより前に固定スケールを外す） */
      document.addEventListener('change', function (ev) {
        if (internal || (!playing && !fixedOn)) return;
        var id = ev.target && ev.target.id;
        if (id === 'yearSel' || id === 'metric' || id === 'unitSel' || id === 'valSel' ||
            id === 'limGroup' || id === 'limTable' ||
            (ev.target.closest && ev.target.closest('#geoFocusBar'))) {
          stop('手動操作のため年次再生を止めました。', false);
        }
      }, true);
      document.addEventListener('click', function (ev) {
        if (!playing && !fixedOn) return;
        var t = ev.target;
        if (!t.closest) return;
        if (t.closest('#subtabs a,.viewBtn,#geoFocusBar')) {
          stop('手動操作のため年次再生を止めました。', false);
        }
      }, true);
      window.JrsMotion.yearPlay = {
        isPlaying: function () { return playing; },
        stop: function () { stop('年次再生を止めました。', true); }
      };
    })();
  });
})();
