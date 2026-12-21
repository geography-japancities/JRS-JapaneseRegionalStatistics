/* 自治体のあいまい検索 (2026-12-21 muni-search v1221s1)
   平仮名・片仮名・漢字・少しの打ち間違いでも候補を出す。
   データは muni_search_data.js（1,896自治体、読み付き）を遅延読み込み。 */
(function () {
  if (window.__muniSearch) return;
  window.__muniSearch = 1;
  var dataP = null;
  function ensureData() {
    if (window.MUNI_SEARCH) return Promise.resolve(window.MUNI_SEARCH);
    if (dataP) return dataP;
    dataP = new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = 'muni_search_data.js?v=20261221s1';
      sc.onload = function () { res(window.MUNI_SEARCH || []); };
      sc.onerror = function () { rej(new Error('自治体一覧を読み込めませんでした')); };
      document.head.appendChild(sc);
    });
    return dataP;
  }
  function norm(s) {
    return (s || '').toLowerCase()
      .replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); })
      .replace(/[\s　]/g, '');
  }
  function stripSuffix(s) { return s.replace(/(市|区|町|村)$/, ''); }
  function score(q, row) {
    var name = norm(row[1]), reading = norm(row[3]), pref = norm(row[2]);
    var nameCore = stripSuffix(name), readCore = stripSuffix(reading);
    if (name === q || reading === q) return 100;
    if (nameCore === q || readCore === q) return 95;
    if (name.indexOf(q) === 0 || reading.indexOf(q) === 0) return 80;
    if (nameCore.indexOf(q) === 0 || readCore.indexOf(q) === 0) return 75;
    if (name.indexOf(q) >= 0 || reading.indexOf(q) >= 0) return 60;
    if (pref.indexOf(q) >= 0) return 30;
    // 1文字違いまで許す（部分列）
    var i = 0;
    for (var j = 0; j < reading.length && i < q.length; j++) if (reading[j] === q[i]) i++;
    if (q.length >= 2 && i >= q.length - 1) return 20;
    return 0;
  }
  function search(rows, query) {
    var q = norm(query);
    if (!q) return [];
    return rows.map(function (r) { return { r: r, s: score(q, r) }; })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s || a.r[0].localeCompare(b.r[0]); })
      .slice(0, 12).map(function (x) { return x.r; });
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var style = document.createElement('style');
  style.textContent =
    '#muniSearchBtn{position:fixed;right:12px;bottom:12px;z-index:9998;min-height:44px;padding:0 16px;' +
    'border-radius:22px;border:1px solid var(--border,#39424e);background:var(--surface,#16233a);' +
    'color:var(--text,#e8eef7);font-size:14px;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.35)}' +
    '#muniSearchPanel{position:fixed;right:12px;bottom:64px;z-index:9999;width:min(360px,calc(100vw - 24px));' +
    'background:var(--surface,#16233a);color:var(--text,#e8eef7);border:1px solid var(--border,#39424e);' +
    'border-radius:12px;padding:12px;box-shadow:0 6px 24px rgba(0,0,0,.4)}' +
    '#muniSearchPanel input{width:100%;box-sizing:border-box;min-height:44px;font-size:16px;padding:8px;' +
    'border-radius:8px;border:1px solid var(--border,#39424e);background:var(--bg,#0b1220);color:inherit}' +
    '#muniSearchResults{max-height:50vh;overflow:auto;margin-top:8px}' +
    '#muniSearchResults button{display:flex;justify-content:space-between;width:100%;min-height:44px;' +
    'align-items:center;background:none;border:none;border-bottom:1px solid var(--border,#39424e);' +
    'color:inherit;font-size:15px;cursor:pointer;text-align:left;padding:6px 4px}' +
    '#muniSearchResults .pref{color:var(--muted,#9db4d0);font-size:12px}';
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.id = 'muniSearchBtn'; btn.type = 'button'; btn.textContent = '自治体を探す';
  btn.setAttribute('aria-label', '自治体を探す');
  document.body.appendChild(btn);

  var panel = null;
  btn.addEventListener('click', function () {
    if (panel) { panel.remove(); panel = null; return; }
    panel = document.createElement('div');
    panel.id = 'muniSearchPanel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', '自治体検索');
    panel.innerHTML = '<input type="search" placeholder="自治体名（平仮名でも可）" aria-label="自治体名">' +
      '<div id="muniSearchResults"><p style="color:var(--muted,#9db4d0);font-size:13px">' +
      '例：みと、つくば、さっぽろ</p></div>';
    document.body.appendChild(panel);
    var input = panel.querySelector('input');
    var results = panel.querySelector('#muniSearchResults');
    input.focus();
    ensureData().catch(function (e) { results.textContent = e.message; });
    input.addEventListener('input', function () {
      ensureData().then(function (rows) {
        var hits = search(rows, input.value);
        if (!input.value.trim()) { results.innerHTML = ''; return; }
        if (!hits.length) {
          results.innerHTML = '<p style="font-size:13px">見つかりませんでした</p>'; return;
        }
        results.innerHTML = hits.map(function (r) {
          return '<button type="button" data-code="' + esc(r[0]) + '"><span>' + esc(r[1]) +
            '</span><span class="pref">' + esc(r[2]) + '・' + esc(r[3]) + '</span></button>';
        }).join('');
        results.querySelectorAll('button').forEach(function (b) {
          b.addEventListener('click', function () {
            location.href = 'compare.html?tab=profile&base=' + encodeURIComponent(b.dataset.code);
          });
        });
      });
    });
    document.addEventListener('keydown', function esc2(e) {
      if (e.key === 'Escape' && panel) { panel.remove(); panel = null; document.removeEventListener('keydown', esc2); }
    });
  });
})();
