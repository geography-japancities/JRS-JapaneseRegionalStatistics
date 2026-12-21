/* お気に入り・最近見た自治体 + オフライン骨格 (2026-12-21 usability v1221u1)
   - お気に入り/最近見たは localStorage（geo_favorites / geo_recent_muni）に保存。
     閉じても残る。自治体を選ぶ（詳細パネルに表示される）と最近見たに入る。
   - オフラインは Service Worker（sw.js）で軽い骨格だけキャッシュする。
     重いデータJSは対象外。file:// では登録しない。 */
(function () {
  'use strict';
  if (window.__geoUsability) return;
  window.__geoUsability = 1;

  var FAV_KEY = 'geo_favorites', RECENT_KEY = 'geo_recent_muni';
  var RECENT_MAX = 20;

  function loadList(key) {
    try { var v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  function saveList(key, list) {
    try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) {}
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* 自治体一覧（コード・名前・都道府県）はあいまい検索のデータを共用 */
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
  function findByCode(rows, code) {
    for (var i = 0; i < rows.length; i++) if (rows[i][0] === code) return rows[i];
    return null;
  }
  function findByNamePref(rows, name, pref) {
    var hits = rows.filter(function (r) { return r[1] === name; });
    if (!hits.length) return null;
    if (hits.length === 1) return hits[0];
    if (pref) {
      var byPref = hits.filter(function (r) { return r[2] === pref; });
      if (byPref.length) return byPref[0];
    }
    return hits[0];
  }

  function recordRecent(row) {
    if (!row) return;
    var list = loadList(RECENT_KEY).filter(function (r) { return r.code !== row[0]; });
    list.unshift({ code: row[0], name: row[1], pref: row[2], at: Date.now() });
    saveList(RECENT_KEY, list.slice(0, RECENT_MAX));
  }
  function isFav(code) {
    return loadList(FAV_KEY).some(function (r) { return r.code === code; });
  }
  function toggleFav(item) {
    var list = loadList(FAV_KEY);
    if (list.some(function (r) { return r.code === item.code; })) {
      list = list.filter(function (r) { return r.code !== item.code; });
    } else {
      list.unshift({ code: item.code, name: item.name, pref: item.pref, at: Date.now() });
    }
    saveList(FAV_KEY, list);
    return isFav(item.code);
  }

  /* ---- 選択検知: 詳細パネルの見出し（自治体名）と都道府県表記を見る ---- */
  var lastSeen = '';
  function checkPanel() {
    var panel = document.getElementById('panel');
    if (!panel) return;
    var h2 = panel.querySelector('h2');
    if (!h2) return;
    var name = (h2.textContent || '').trim();
    if (!name || name === lastSeen) return;
    var sub = panel.querySelector('.sub');
    var subText = sub ? (sub.textContent || '') : '';
    ensureData().then(function (rows) {
      var pref = null;
      for (var i = 0; i < rows.length; i++) {
        if (subText.indexOf(rows[i][2]) >= 0) { pref = rows[i][2]; break; }
      }
      var row = findByNamePref(rows, name, pref);
      if (row) { lastSeen = name; recordRecent(row); }
    }).catch(function () {});
  }
  function watchPanel() {
    checkPanel();
    if (!window.MutationObserver) return;
    var timer = null;
    var mo = new MutationObserver(function () {
      if (timer) return;
      timer = setTimeout(function () { timer = null; checkPanel(); }, 400);
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  /* 比較タブ等、URLの base=コード で開かれた場合も最近見たに入れる */
  function checkUrlBase() {
    try {
      var code = new URLSearchParams(location.search).get('base');
      if (!code) return;
      ensureData().then(function (rows) { recordRecent(findByCode(rows, code)); })
        .catch(function () {});
    } catch (e) {}
  }

  /* ---- 一覧UI ---- */
  var style = document.createElement('style');
  style.textContent =
    '#geoFavBtn{position:fixed;left:12px;bottom:12px;z-index:9998;min-height:44px;padding:0 16px;' +
    'border-radius:22px;border:1px solid var(--border,#39424e);background:var(--surface,#16233a);' +
    'color:var(--text,#e8eef7);font-size:14px;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.35)}' +
    '#geoFavPanel{position:fixed;left:12px;bottom:64px;z-index:9999;width:min(360px,calc(100vw - 24px));' +
    'max-height:70vh;overflow:auto;background:var(--surface,#16233a);color:var(--text,#e8eef7);' +
    'border:1px solid var(--border,#39424e);border-radius:12px;padding:12px;box-shadow:0 6px 24px rgba(0,0,0,.4)}' +
    '#geoFavPanel h3{margin:10px 0 4px;font-size:14px}' +
    '#geoFavPanel .row{display:flex;align-items:center;gap:6px;border-bottom:1px solid var(--border,#39424e)}' +
    '#geoFavPanel .go{flex:1;display:flex;justify-content:space-between;min-height:44px;align-items:center;' +
    'background:none;border:none;color:inherit;font-size:15px;cursor:pointer;text-align:left;padding:6px 4px}' +
    '#geoFavPanel .pref{color:var(--muted,#9db4d0);font-size:12px}' +
    '#geoFavPanel .star{min-width:44px;min-height:44px;background:none;border:none;color:inherit;' +
    'font-size:18px;cursor:pointer}' +
    '#geoFavPanel .empty{color:var(--muted,#9db4d0);font-size:13px;margin:4px 0}';
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.id = 'geoFavBtn'; btn.type = 'button'; btn.textContent = 'お気に入り';
  btn.setAttribute('aria-label', 'お気に入りと最近見た自治体');
  document.body.appendChild(btn);

  var panel = null;
  function rowHtml(item) {
    var fav = isFav(item.code);
    return '<div class="row"><button type="button" class="go" data-code="' + esc(item.code) + '">' +
      '<span>' + esc(item.name) + '</span><span class="pref">' + esc(item.pref || '') + '</span></button>' +
      '<button type="button" class="star" data-code="' + esc(item.code) + '" data-name="' + esc(item.name) +
      '" data-pref="' + esc(item.pref || '') + '" aria-label="' + esc(item.name) +
      (fav ? 'をお気に入りから外す' : 'をお気に入りに追加') + '">' + (fav ? '★' : '☆') + '</button></div>';
  }
  function renderPanel() {
    if (!panel) return;
    var favs = loadList(FAV_KEY), recents = loadList(RECENT_KEY);
    panel.innerHTML =
      '<h3>お気に入り</h3>' +
      (favs.length ? favs.map(rowHtml).join('') : '<p class="empty">まだありません。最近見た自治体の☆で追加できます。</p>') +
      '<h3>最近見た自治体</h3>' +
      (recents.length ? recents.map(rowHtml).join('') : '<p class="empty">自治体を選ぶとここに残ります。</p>');
    panel.querySelectorAll('.go').forEach(function (b) {
      b.addEventListener('click', function () {
        location.href = 'compare.html?tab=profile&base=' + encodeURIComponent(b.dataset.code);
      });
    });
    panel.querySelectorAll('.star').forEach(function (b) {
      b.addEventListener('click', function () {
        toggleFav({ code: b.dataset.code, name: b.dataset.name, pref: b.dataset.pref });
        renderPanel();
      });
    });
  }
  btn.addEventListener('click', function () {
    if (panel) { panel.remove(); panel = null; return; }
    panel = document.createElement('div');
    panel.id = 'geoFavPanel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'お気に入りと最近見た自治体');
    document.body.appendChild(panel);
    renderPanel();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && panel) { panel.remove(); panel = null; }
  });

  watchPanel();
  checkUrlBase();

  /* ---- オフライン骨格: Service Worker登録（http/httpsのみ、相対パス） ---- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* 登録失敗でも通常表示は継続 */ });
    });
  }

  /* 検証・他機能からの利用用 */
  window.GeoUsability = {
    favorites: function () { return loadList(FAV_KEY); },
    recent: function () { return loadList(RECENT_KEY); },
    toggleFavorite: toggleFav,
    recordRecentByCode: function (code) {
      return ensureData().then(function (rows) { recordRecent(findByCode(rows, code)); });
    }
  };
})();
