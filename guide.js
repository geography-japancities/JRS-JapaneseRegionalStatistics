/* 使い方ガイド 本体 (2026-12-21 guide v1221g1)
   手順データは guide_data.js（window.GEO_GUIDE）。
   自動開始はしない。「使い方」ボタン（自動で差し込む）か
   GeoGuide.start('home'|'compare'|'map'|分野キー) で開始する。
   用語説明は GeoGuide.explain('用語')、または data-guide-term 属性のクリック。 */
(function () {
  'use strict';
  if (window.GeoGuide) return;

  var CSS = [
    '.geoGuideBtn{cursor:pointer}',
    '.geoGuideOverlay{position:fixed;inset:0;z-index:9998;background:rgba(4,10,20,.55)}',
    '.geoGuideSpot{position:fixed;z-index:9999;border:2px solid #ffd94d;border-radius:8px;',
    ' box-shadow:0 0 0 9999px rgba(4,10,20,.55);pointer-events:none;transition:all .25s}',
    '.geoGuidePop{position:fixed;z-index:10000;max-width:min(360px,calc(100vw - 24px));',
    ' background:#0d1626;color:#e8eef7;border:1px solid #35507a;border-radius:10px;',
    ' padding:14px 16px;box-shadow:0 8px 28px rgba(0,0,0,.5);font-size:14px;line-height:1.7}',
    '.geoGuidePop h3{margin:0 0 6px;font-size:15px}',
    '.geoGuidePop p{margin:0}',
    '.geoGuideNav{display:flex;align-items:center;gap:8px;margin-top:12px}',
    '.geoGuideNav .geoGuideCount{margin-right:auto;color:#9db4d0;font-size:12px}',
    '.geoGuideNav button{min-height:40px;padding:6px 14px;border-radius:6px;cursor:pointer;',
    ' border:1px solid #35507a;background:#16283c;color:#e8eef7;font-size:14px}',
    '.geoGuideNav button.geoGuideNext{background:#1b7f9e;border-color:#1b7f9e;color:#fff}',
    '.geoGuideNav button:disabled{opacity:.4;cursor:default}',
    '@media(prefers-reduced-motion:reduce){.geoGuideSpot{transition:none}}'
  ].join('');

  var state = null; // {steps, i, overlay, spot, pop, prevFocus}

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function ensureCss() {
    if (document.getElementById('geoGuideCss')) return;
    var st = document.createElement('style');
    st.id = 'geoGuideCss';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  function visibleEl(sel) {
    if (!sel) return null;
    var el = null;
    try { el = document.querySelector(sel); } catch (e) { return null; }
    if (!el) return null;
    var r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return null;
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    return el;
  }

  function place() {
    if (!state) return;
    var step = state.steps[state.i];
    var el = visibleEl(step.sel);
    var pop = state.pop, spot = state.spot;
    var vw = document.documentElement.clientWidth;
    var vh = window.innerHeight;
    if (el) {
      var r = el.getBoundingClientRect();
      var pad = 6;
      spot.style.display = 'block';
      spot.style.left = Math.max(2, r.left - pad) + 'px';
      spot.style.top = Math.max(2, r.top - pad) + 'px';
      spot.style.width = Math.min(vw - 4, r.width + pad * 2) + 'px';
      spot.style.height = Math.min(vh - 4, r.height + pad * 2) + 'px';
      state.overlay.style.display = 'none';
      var pw = pop.offsetWidth, ph = pop.offsetHeight;
      var left = Math.min(Math.max(12, r.left), Math.max(12, vw - pw - 12));
      var top = r.bottom + 14;
      if (top + ph > vh - 12) top = r.top - ph - 14;
      if (top < 12) top = Math.max(12, vh - ph - 12);
      pop.style.left = left + 'px';
      pop.style.top = top + 'px';
    } else {
      spot.style.display = 'none';
      state.overlay.style.display = 'block';
      pop.style.left = Math.max(12, (vw - pop.offsetWidth) / 2) + 'px';
      pop.style.top = Math.max(12, (vh - pop.offsetHeight) / 2) + 'px';
    }
  }

  function render() {
    var step = state.steps[state.i];
    var last = state.i === state.steps.length - 1;
    state.pop.innerHTML =
      '<h3>' + esc(step.title) + '</h3><p>' + esc(step.body) + '</p>' +
      '<div class="geoGuideNav">' +
      '<span class="geoGuideCount">' + (state.i + 1) + ' / ' + state.steps.length + '</span>' +
      '<button type="button" class="geoGuideClose">閉じる</button>' +
      '<button type="button" class="geoGuidePrev"' + (state.i === 0 ? ' disabled' : '') + '>戻る</button>' +
      '<button type="button" class="geoGuideNext">' + (last ? '終わる' : '次へ') + '</button>' +
      '</div>';
    state.pop.querySelector('.geoGuideClose').addEventListener('click', close);
    state.pop.querySelector('.geoGuidePrev').addEventListener('click', function () { go(state.i - 1); });
    state.pop.querySelector('.geoGuideNext').addEventListener('click', function () {
      if (last) close(); else go(state.i + 1);
    });
    var el = visibleEl(step.sel);
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    place();
    setTimeout(place, 320); // スクロール後に位置を合わせ直す
    var next = state.pop.querySelector('.geoGuideNext');
    if (next) next.focus();
  }

  function go(i) {
    if (!state || i < 0 || i >= state.steps.length) return;
    state.i = i;
    render();
  }
  function onKey(e) {
    if (!state) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') go(state.i + 1);
    else if (e.key === 'ArrowLeft') go(state.i - 1);
  }
  function onResize() { place(); }

  function start(key) {
    var data = window.GEO_GUIDE;
    if (!data || !data.tours) return;
    if (!key) {
      var page = (location.pathname.split('/').pop() || 'index.html').replace('.html', '');
      key = page === 'index' ? 'home' : (data.tours[page] ? page : 'map');
    }
    var steps = data.tours[key];
    if (!steps || !steps.length) return;
    close();
    ensureCss();
    var overlay = document.createElement('div');
    overlay.className = 'geoGuideOverlay';
    overlay.addEventListener('click', close);
    var spot = document.createElement('div');
    spot.className = 'geoGuideSpot';
    var pop = document.createElement('div');
    pop.className = 'geoGuidePop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', '使い方ガイド');
    document.body.appendChild(overlay);
    document.body.appendChild(spot);
    document.body.appendChild(pop);
    state = { steps: steps, i: 0, overlay: overlay, spot: spot, pop: pop,
              prevFocus: document.activeElement };
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    render();
  }

  function close() {
    if (!state) return;
    state.overlay.remove();
    state.spot.remove();
    state.pop.remove();
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('scroll', onResize, true);
    if (state.prevFocus && state.prevFocus.focus) state.prevFocus.focus();
    state = null;
  }

  function explain(term) {
    var data = window.GEO_GUIDE;
    var body = data && data.glossary && data.glossary[term];
    if (!body) return;
    ensureCss();
    close();
    var overlay = document.createElement('div');
    overlay.className = 'geoGuideOverlay';
    overlay.addEventListener('click', close);
    var spot = document.createElement('div');
    spot.className = 'geoGuideSpot';
    spot.style.display = 'none';
    var pop = document.createElement('div');
    pop.className = 'geoGuidePop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', term + 'の説明');
    document.body.appendChild(overlay);
    document.body.appendChild(spot);
    document.body.appendChild(pop);
    state = { steps: [{ title: term, body: body }], i: 0,
              overlay: overlay, spot: spot, pop: pop,
              prevFocus: document.activeElement };
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    render();
  }

  function addButton() {
    if (document.querySelector('.geoGuideBtn')) return;
    var host = document.querySelector('#bar') || document.querySelector('.topbar');
    if (!host) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'geoGuideBtn';
    btn.textContent = '使い方';
    btn.addEventListener('click', function () { start(); });
    host.appendChild(btn);
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-guide-term]');
    if (t) explain(t.getAttribute('data-guide-term'));
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addButton);
  } else {
    addButton();
  }

  window.GeoGuide = { start: start, close: close, explain: explain };
})();
