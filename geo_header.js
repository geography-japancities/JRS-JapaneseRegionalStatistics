/* 共通ヘッダー＋統合検索 (2026-12-26 header v1226h2 / 2026-12-27 jrs v1227j2: JRSブランド表示
   / 2026-12-31 JRS.ver.152: 上部項目を ホーム・比較・AI・カルテ・学ぶ・収録状況・
   更新履歴・メニュー・表示設定 に整理し高さを統一。分野・地域・自分の地域・誤り報告は
   jrs_ui_tidy.js がメニュー内へ移す（機能は維持）。
   ロゴ／統合検索（自治体＋指標）／上記9項目。
   索引（muni_search_data.js・geo_indicator_index.js・compare_readings.js）は
   初回入力時に遅延読み込みし、初期表示を重くしない。
   データ・分類・計算・出典・既存URLは変えない。遷移先は既存URLのみ:
   自治体→compare.html?tab=profile&base=コード、指標→compare.html?tab=numeric&ind=ID
   （分野ページへのリンクも併記）。 */
(function () {
  if (window.__geoHeader) return;
  window.__geoHeader = 1;

  var THEMES = [
    ['region_map.html', '地域・地形・土地'], ['disaster.html', '災害'],
    ['energy.html', 'エネルギー・発電'], ['environment.html', '都市環境'],
    ['facility.html', '施設'], ['traffic.html', '交通'],
    ['tourism.html', '観光'], ['education.html', '教育'],
    ['medical.html', '医療・介護'], ['census.html', '人口・世帯'],
    ['housing.html', '住宅・土地'], ['economy.html', '経済'],
    ['agriculture.html', '農林漁業'], ['finance.html', '財政']
  ];
  /* 指標カタログの分野→該当ページ */
  var FIELD_PAGE = {
    '人口・世帯': 'census.html', '住宅・土地': 'housing.html', '経済': 'economy.html',
    '農林漁業': 'agriculture.html', '財政': 'finance.html', '教育': 'education.html',
    '医療・介護': 'medical.html', '交通': 'traffic.html', '観光': 'tourism.html',
    '施設': 'facility.html', '災害': 'disaster.html', 'エネルギー・発電': 'energy.html',
    '都市環境': 'environment.html', '環境': 'environment.html', '自然・地形': 'terrain.html', '土地利用': 'landuse.html',
    '地価': 'landprice.html', '地域区分': 'region_map.html'
  };
  /* よくある言い換え→検索語。誤ヒットを増やさないため、対応は指標名に
     実在する語だけに寄せる（高齢化率は老年人口割合の別名として扱う）。 */
  var SYNONYMS = {
    '高齢化率': '老年人口割合', '高齢化': '老年人口割合',
    'こども': '年少人口', '子供': '年少人口', '子ども': '年少人口',
    'しゅっしょう': '出生', '出生率': '出生',
    'あきや': '空き家', '空家': '空き家',
    'ざいせい': '財政', '借金': '地方債', '貯金': '基金',
    'びょういん': '病院', 'いしゃ': '医師', 'かいご': '介護',
    'がっこう': '学校', 'せいと': '生徒', 'じどう': '児童',
    'でんき': '発電', 'たいようこう': '太陽光',
    'じしん': '地震', 'こうずい': '洪水', 'つなみ': '津波',
    'のうぎょう': '農業', 'ぎょぎょう': '漁業', 'しんりん': '森林',
    'かんこう': '観光', 'てつどう': '鉄道', 'ばす': 'バス',
    'じんこう': '人口', 'せたい': '世帯', 'がいこくじん': '外国人',
    'ちか': '地価', 'とち': '土地', 'めんせき': '面積',
    'ひょうこう': '標高', 'けいしゃ': '傾斜',
    'しつぎょう': '失業', 'しゅうぎょう': '就業',
    'しょうてん': '商店', 'こうじょう': '工場',
    'こうえん': '公園', 'としょかん': '図書館',
    'ごみ': '廃棄物', 'はいきぶつ': '廃棄物'
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return (s || '').toLowerCase()
      .replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); })
      .replace(/[\s　]/g, '');
  }
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = src; sc.onload = res; sc.onerror = rej;
      document.head.appendChild(sc);
    });
  }

  var style = document.createElement('style');
  style.textContent =
    '#geoHeader{flex:none;display:flex;align-items:center;gap:10px;box-sizing:border-box;' +
    'padding:6px 12px;background:var(--surface,#16233a);color:var(--text,#e8eef7);' +
    'border-bottom:1px solid var(--border,#39424e);position:relative;z-index:10002}' +
    '#geoHeader .gh-logo{display:flex;align-items:center;gap:8px;flex:none;color:inherit;' +
    'text-decoration:none;height:44px;min-height:44px;box-sizing:border-box}' +
    '#geoHeader .gh-logo img{width:28px;height:28px;border-radius:6px}' +
    '#geoHeader .gh-brand{display:flex;flex-direction:column;line-height:1.15;min-width:0}' +
    '#geoHeader .gh-brand b{font-size:19px;font-weight:800;letter-spacing:.14em}' +
    '#geoHeader .gh-brand small{font-size:9px;letter-spacing:.08em;opacity:.72;white-space:nowrap}' +
    '#geoHeader .gh-search{flex:1 1 auto;min-width:0;max-width:560px;position:relative}' +
    '#geoHeader .gh-search input{width:100%;box-sizing:border-box;height:44px;min-height:44px;' +
    'padding:0 12px;border-radius:8px;border:1px solid var(--border,#39424e);' +
    'background:var(--bg,#0b1220);color:var(--text,#e8eef7);font-size:16px;font-family:inherit}' +
    '#geoHeader nav{display:flex;gap:2px;flex:none;align-items:center}' +
    '#geoHeader nav a,#geoHeader .gh-themeBtn{display:inline-flex;align-items:center;height:44px;min-height:44px;box-sizing:border-box;' +
    'padding:0 10px;border-radius:8px;color:inherit;text-decoration:none;font-size:14px;' +
    'background:none;border:none;cursor:pointer;font-family:inherit;white-space:nowrap}' +
    '#geoHeader nav a:hover,#geoHeader .gh-themeBtn:hover{background:rgba(127,160,210,.18)}' +
    '#geoHeader .gh-ver{flex:none;font-size:11px;opacity:.65;white-space:nowrap}' +
    '#ghResults{position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:min(70dvh,560px);' +
    'overflow:auto;background:var(--surface,#16233a);color:var(--text,#e8eef7);' +
    'border:1px solid var(--border,#39424e);border-radius:10px;' +
    'box-shadow:0 8px 28px rgba(0,0,0,.45);padding:6px}' +
    '#ghResults[hidden]{display:none}' +
    '#ghResults h3{margin:8px 8px 4px;font-size:12px;opacity:.75;font-weight:bold}' +
    '#ghResults a.gh-hit{display:flex;justify-content:space-between;gap:10px;align-items:baseline;' +
    'padding:9px 8px;border-radius:7px;color:inherit;text-decoration:none;font-size:14px;min-height:24px}' +
    '#ghResults a.gh-hit:hover,#ghResults a.gh-hit.gh-sel{background:rgba(127,160,210,.2)}' +
    '#ghResults .gh-sub{font-size:12px;opacity:.72;white-space:nowrap}' +
    '#ghResults .gh-note{margin:6px 8px;font-size:12.5px;opacity:.8;line-height:1.6}' +
    '#ghThemeMenu{position:absolute;top:100%;right:0;margin-top:4px;min-width:min(320px,calc(100vw - 24px));' +
    'background:var(--surface,#16233a);color:var(--text,#e8eef7);' +
    'border:1px solid var(--border,#39424e);border-radius:10px;' +
    'box-shadow:0 8px 28px rgba(0,0,0,.45);padding:6px;display:grid;' +
    'grid-template-columns:1fr 1fr;gap:2px}' +
    '#ghThemeMenu[hidden]{display:none}' +
    '#ghThemeMenu a{display:flex;align-items:center;min-height:44px;padding:0 10px;' +
    'border-radius:7px;color:inherit;text-decoration:none;font-size:14px}' +
    '#ghThemeMenu a:hover{background:rgba(127,160,210,.2)}' +
    '@media(max-width:700px){#geoHeader{gap:6px;padding:4px 8px}' +
    '#geoHeader .gh-search{flex:1 1 72px;min-width:64px}' +
    '#geoHeader nav{max-width:48vw}' +
    '#geoHeader nav{flex:0 1 auto;min-width:0;overflow-x:auto;scrollbar-width:none;' +
    '-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 18px),transparent);' +
    'mask-image:linear-gradient(to right,#000 calc(100% - 18px),transparent)}' +
    '#geoHeader nav::-webkit-scrollbar{display:none}' +
    '#geoHeader .gh-brand small{display:none}' +
    '#geoHeader .gh-brand b{font-size:17px}' +
    '#geoHeader nav a{padding:0 6px;font-size:13.5px}' +
    '#geoHeader .gh-themeBtn{padding:0 6px;font-size:13.5px}' +
    '#geoHeader .gh-ver{display:none}}' +
    '@media print{#geoHeader{display:none!important}}';
  document.head.appendChild(style);

  var header = document.createElement('header');
  header.id = 'geoHeader';
  header.innerHTML =
    '<a class="gh-logo" href="index.html" aria-label="JRS Japanese Regional Statistics ホームへ">' +
    '<img src="favicon.svg" alt=""><span class="gh-brand"><b>JRS</b>' +
    '<small>Japanese Regional Statistics</small></span></a>' +
    '<div class="gh-search">' +
    '<input id="ghInput" type="search" autocomplete="off" ' +
    'placeholder="自治体・指標を検索（例：水戸、空き家）" aria-label="自治体と指標の統合検索">' +
    '<div id="ghResults" hidden role="listbox" aria-label="検索候補"></div></div>' +
    '<nav aria-label="共通ヘッダー">' +
    '<a href="index.html">ホーム</a><a href="compare.html">比較</a><a href="ai.html">AI</a>' +
    '<a href="karte.html">カルテ</a><a href="learn.html">学ぶ</a><a href="coverage.html">収録状況</a>' +
    '<a href="changelog.html">更新履歴</a>' +
    /* 以下は jrs_ui_tidy.js が「メニュー」内へ移す（上部には出さない） */
    '<a href="area.html" data-gh-menu="1">自分の地域</a>' +
    '<button type="button" class="gh-themeBtn" id="ghThemeBtn" data-gh-menu="1" aria-expanded="false" aria-haspopup="true">分野</button>' +
    '<a href="region_map.html" data-gh-menu="1">地域</a>' +
    '<button type="button" class="gh-themeBtn" id="ghReportBtn" data-gh-menu="1" title="見ている画面の情報を添えた誤り報告文を作ります">誤り報告</button></nav>' +
    '<span class="gh-ver" title="共通ヘッダー版（適用確認の目印）">header v1226h2 / jrs v1227j2 / features1 v1227g1 / coverage v1227c1</span>' +
    '<div id="ghThemeMenu" hidden>' +
    THEMES.map(function (t) { return '<a href="' + t[0] + '">' + esc(t[1]) + '</a>'; }).join('') +
    '</div>';

  function mount() {
    if (!document.body || document.getElementById('geoHeader')) return;
    document.body.insertBefore(header, document.body.firstChild);
    wire();
  }

  /* ---- 索引の遅延読み込み ---- */
  var muniP = null, indP = null, readP = null;
  function ensureMuni() {
    if (window.MUNI_SEARCH) return Promise.resolve(window.MUNI_SEARCH);
    if (!muniP) muniP = loadScript('muni_search_data.js?v=20261221s1')
      .then(function () { return window.MUNI_SEARCH || []; });
    return muniP;
  }
  function ensureInd() {
    if (window.GEO_IND_INDEX) return Promise.resolve(window.GEO_IND_INDEX);
    if (!indP) indP = loadScript('geo_indicator_index.js?v=20261230facilityfix')
      .then(function () { return window.GEO_IND_INDEX || []; });
    return indP;
  }
  function ensureReadings() {
    if (window.COMPARE_READINGS) return Promise.resolve(window.COMPARE_READINGS);
    if (!readP) readP = loadScript('compare_readings.js?v=20261221c1')
      .then(function () { return window.COMPARE_READINGS || {}; })
      .catch(function () { return {}; });
    return readP;
  }

  /* ---- 自治体検索（muni_search.js と同じ採点） ---- */
  function stripSuffix(s) { return s.replace(/(市|区|町|村)$/, ''); }
  function muniScore(q, row) {
    var name = norm(row[1]), reading = norm(row[3]), pref = norm(row[2]);
    var nameCore = stripSuffix(name), readCore = stripSuffix(reading);
    if (name === q || reading === q) return 100;
    if (nameCore === q || readCore === q) return 95;
    if (name.indexOf(q) === 0 || reading.indexOf(q) === 0) return 80;
    if (nameCore.indexOf(q) === 0 || readCore.indexOf(q) === 0) return 75;
    if (name.indexOf(q) >= 0 || reading.indexOf(q) >= 0) return 60;
    if (pref.indexOf(q) >= 0) return 30;
    var i = 0;
    for (var j = 0; j < reading.length && i < q.length; j++) if (reading[j] === q[i]) i++;
    if (q.length >= 2 && i >= q.length - 1) return 20;
    return 0;
  }
  function searchMuni(rows, q) {
    return rows.map(function (r) { return { r: r, s: muniScore(q, r) }; })
      .filter(function (x) { return x.s >= 30; })
      .sort(function (a, b) { return b.s - a.s || a.r[0].localeCompare(b.r[0]); })
      .slice(0, 6).map(function (x) { return x.r; });
  }

  /* ---- 指標検索 ---- */
  function indScore(q, terms, row, readings) {
    var label = norm(row[1]), group = norm(row[5]), field = norm(row[4]);
    var readingWords = readings ? String(readings[row[0]] || '').split(/\s+/).map(norm) : [];
    var best = 0;
    terms.forEach(function (t) {
      var s = 0;
      if (label === t) s = 100;
      else if (label.indexOf(t) === 0) s = 85;
      else if (label.indexOf(t) >= 0) s = 70;
      else if (readingWords.some(function (w) { return w.indexOf(t) === 0; })) s = 55;
      else if (group.indexOf(t) >= 0) s = 40;
      else if (field.indexOf(t) >= 0) s = 25;
      if (s > best) best = s;
    });
    /* 区分の優先: 1次→2次→推計（同点のときだけ効く小さな差） */
    if (best > 0) best += row[3] === 1 ? 2 : (row[3] === 2 ? 1 : 0);
    return best;
  }
  function searchInd(rows, q, readings) {
    var terms = [q];
    Object.keys(SYNONYMS).forEach(function (k) {
      if (norm(k) === q) terms.push(norm(SYNONYMS[k]));
    });
    return rows.map(function (r) { return { r: r, s: indScore(q, terms, r, readings) }; })
      .filter(function (x) { return x.s >= 40; })
      .sort(function (a, b) { return b.s - a.s || a.r[1].localeCompare(b.r[1], 'ja'); })
      .slice(0, 8).map(function (x) { return x.r; });
  }
  function tagLabel(tag) {
    return tag === 1 ? '1次' : (tag === 2 ? '2次' : '推計');
  }

  function wire() {
    var input = document.getElementById('ghInput');
    var box = document.getElementById('ghResults');
    var themeBtn = document.getElementById('ghThemeBtn');
    var themeMenu = document.getElementById('ghThemeMenu');
    var timer = null, seq = 0;

    /* features1 v1227g1: 誤り報告ボタン＋今日のまち／現在地のまち共通部品 */
    loadScript('geo_features.js?v=20261230report147').catch(function () { /* noop */ });
    var reportBtn = document.getElementById('ghReportBtn');
    if (reportBtn) {
      reportBtn.addEventListener('click', function () {
        var open = function () {
          if (window.GeoFeatures) window.GeoFeatures.openReport();
        };
        if (window.GeoFeatures) open();
        else loadScript('geo_features.js?v=20261230report147').then(open).catch(function () {
          reportBtn.textContent = '読み込み失敗';
          setTimeout(function () { reportBtn.textContent = '誤り報告'; }, 2000);
        });
      });
    }

    themeBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var open = themeMenu.hidden;
      themeMenu.hidden = !open;
      themeBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function (ev) {
      if (!themeMenu.hidden && !themeMenu.contains(ev.target)) {
        themeMenu.hidden = true;
        themeBtn.setAttribute('aria-expanded', 'false');
      }
      if (!box.hidden && !header.contains(ev.target)) box.hidden = true;
    });
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { box.hidden = true; input.blur(); }
      if (ev.key === 'Enter') {
        var first = box.querySelector('a.gh-hit');
        if (first) { ev.preventDefault(); location.href = first.getAttribute('href'); }
      }
    });

    function render(q, munis, inds) {
      var html = '';
      if (munis.length) {
        html += '<h3>自治体</h3>' + munis.map(function (r) {
          return '<a class="gh-hit" href="compare.html?tab=profile&amp;base=' + esc(r[0]) + '">' +
            '<span>' + esc(r[1]) + '</span><span class="gh-sub">' + esc(r[2]) +
            '・プロフィールへ</span></a>';
        }).join('');
      }
      if (inds.length) {
        html += '<h3>指標</h3>' + inds.map(function (r) {
          var page = FIELD_PAGE[r[4]];
          return '<a class="gh-hit" href="compare.html?tab=numeric&amp;ind=' +
            encodeURIComponent(r[0]) + '"><span>' + esc(r[1]) +
            (r[2] ? '（' + esc(r[2]) + '）' : '') + '</span>' +
            '<span class="gh-sub">' + esc(r[4]) + '・' + tagLabel(r[3]) +
            (page ? '・比較で開く' : '・分野ページなし、比較で開く') + '</span></a>';
        }).join('');
      }
      if (!munis.length && !inds.length) {
        html = '<p class="gh-note">「' + esc(q) + '」に合う自治体・指標が見つかりませんでした。' +
          '言い換え（例：高齢化率、空き家）や、かな入力も試せます。' +
          '比較ページに収録されていない指標・限定表はここには出ません。</p>';
      } else {
        html += '<p class="gh-note">指標は比較ページで開きます。分野ページへはメニューの「分野」から入れます。</p>';
      }
      box.innerHTML = html;
      box.hidden = false;
    }

    input.addEventListener('input', function () {
      var qRaw = input.value.trim();
      var q = norm(qRaw);
      clearTimeout(timer);
      if (!q) { box.hidden = true; return; }
      var my = ++seq;
      timer = setTimeout(function () {
        box.innerHTML = '<p class="gh-note">検索中…</p>';
        box.hidden = false;
        Promise.all([ensureMuni(), ensureInd(), ensureReadings()])
          .then(function (res) {
            if (my !== seq) return;
            render(qRaw, searchMuni(res[0], q), searchInd(res[1], q, res[2]));
          })
          .catch(function () {
            if (my !== seq) return;
            box.innerHTML = '<p class="gh-note">検索用の索引を読み込めませんでした。' +
              '接続を確認して、もう一度入力してください。</p>';
            box.hidden = false;
          });
      }, 180);
    });
    input.addEventListener('focus', function () {
      if (input.value.trim() && box.innerHTML) box.hidden = false;
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
