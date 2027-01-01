/* 追加機能1 features1 v1227g1（2026-12-27）
   Claude・GPT追加機能案の束1: 今日のまち／現在地のまち／誤り報告ボタン。
   - 今日のまち: 日本時間の日付から決定的に1自治体を選ぶ（同じ日は全閲覧者で同じ）。
     自治体一覧は muni_search_data.js（1,896件）、人口は pop2020.js
     （2020年国勢調査総人口の切出し、合計126,146,099人で公表値と一致確認済み）を
     遅延読み込みして機械的に表示する。数値を手で書かない。
   - 現在地のまち: 位置情報は端末内だけで処理し、外部送信しない。
     判定は既存 compare_geo.js（municipalities_2020由来の簡略化ポリゴン、
     比較タブ・カルテで使用中）を、ボタンを押して位置が取れた時だけ
     遅延読み込みして点内判定する。新規の境界データは増やさない。
     簡略化境界のため、境界付近では隣の自治体と判定される場合がある。
   - 誤り報告: 受け取り先が未定のため外部送信はしない。画面のURL・ページ名・
     選択中のタブや指標（取れる範囲）を添えた報告文を生成してコピーできる形。
     設定は REPORT_CONFIG 1か所。form モードでは Googleフォームの entry 番号を
     formEntries に入れると報告文が入力済みで開く（2026-12-29、手順書
     README_REPORT_FORM_20261229.txt）。フォームURLが入るまで外部送信は有効化しない。
   既存ページの構成（上タブ・操作凡例・マップ・右タブ）は変えない。 */
(function () {
  'use strict';
  if (window.GeoFeatures) return;

  var VERSION = 'features1 v1227g1 / residual45 v1228r1 / reportform v1229t1 / reportform-live v1230r147 / home162 v20270101';
  /* 誤り報告の受け取り先設定（ここ1か所だけ変更すれば有効化できる）。
     mode: 'copy'（既定・外部送信なし）/ 'endpoint'（自サイトの受付APIへPOST）/
           'issue'（GitHub Issues等の新規作成画面を報告文入りで開く）/
           'form'（Googleフォーム等を報告文入りで開く。下記 formEntries 参照）/
           'mail'（メールアプリを開く）
     url:  modeに応じた送信先URLまたはメールアドレス。
           form の場合はフォームの回答用URL（.../viewform まで。事前入力パラメータは付けない）。
           url の中に {body} {title} {page} {memo} と書くと、その位置へ各値を
           URLエンコードして差し込む（Googleフォーム以外の事前入力にも使える）。
     formEntries: Googleフォームの各質問に対応する entry 番号。
           body（報告文・必須）/ title（ページ名）/ page（URL）/ memo（内容欄だけ）。
           'entry.123456789' 形式でも数字だけでもよい。空欄の項目は送らない。
           body が空で url に {body} も無い場合は、フォームを開くだけで
           報告文はコピーして貼る形になる（従来動作）。
           番号の調べ方は README_REPORT_FORM_20261229.txt を参照。
     現在は受け取り先未定のため mode:'copy'。この状態では外部送信は一切しない。
     有効化は運営者が受け取り先を用意し、ここの mode と url（と formEntries）を
     書き換えた時だけ。form でも、開いたフォーム側で送信ボタンを押すまでは送られない。 */
  var REPORT_CONFIG = {
    mode: 'form',
    url: 'https://docs.google.com/forms/d/e/1FAIpQLSfOkJrB_7xI5Q3ppgLrI5WwzihEKs19EDW7soKb794gpfir-w/viewform',
    formEntries: { body: '725201452', title: '1397530402', page: '1294891955', memo: '' }
  };
  var REPORT_ENDPOINT = REPORT_CONFIG.mode === 'endpoint' ? REPORT_CONFIG.url : '';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var loadedScripts = {};
  function loadScript(src) {
    if (!loadedScripts[src]) {
      loadedScripts[src] = new Promise(function (res, rej) {
        var sc = document.createElement('script');
        var done = false;
        var timer = setTimeout(function () {
          if (done) return; done = true;
          delete loadedScripts[src];
          rej(new Error('load timeout: ' + src));
        }, 15000);
        sc.src = src;
        sc.onload = function () { if (done) return; done = true; clearTimeout(timer); res(); };
        sc.onerror = function (e) {
          if (done) return; done = true; clearTimeout(timer);
          delete loadedScripts[src];
          rej(e || new Error('load failed: ' + src));
        };
        document.head.appendChild(sc);
      });
    }
    return loadedScripts[src];
  }
  function fmtNum(n) {
    return n == null || !isFinite(n) ? '…' : Math.round(n).toLocaleString('ja-JP');
  }

  /* ================= 今日のまち ================= */
  /* 日本時間の日付文字列 YYYY-MM-DD（閲覧者のタイムゾーンによらず同じ日は同じまち） */
  function jstDateStr(d) {
    d = d || new Date();
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit'
      }).format(d);
    } catch (e) {
      return new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    }
  }
  function hashStr(s) {
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }
  function todayIndex(dateStr, count) {
    return hashStr('JRS-today-town:' + dateStr) % count;
  }
  function sortedMuni(rows) {
    return rows.slice().sort(function (a, b) { return a[0] < b[0] ? -1 : (a[0] > b[0] ? 1 : 0); });
  }
  function pickTodayTown(rows, dateStr) {
    var list = sortedMuni(rows);
    return list[todayIndex(dateStr, list.length)];
  }

  function renderToday(el) {
    el.setAttribute('aria-busy', 'true');
    el.innerHTML = '<p class="gf-eyebrow">今日のまち</p>' +
      '<div class="gf-skel" aria-hidden="true"><span></span><span></span><span></span></div>' +
      '<p class="gf-note">今日のまちを読み込み中…</p>';
    Promise.all([
      loadScript('muni_search_data.js?v=20261221s1'),
      loadScript('pop2020.js?v=20261227g1')
    ]).then(function () {
      var rows = window.MUNI_SEARCH || [];
      var pop = window.POP2020 || {};
      if (!rows.length) throw new Error('muni list empty');
      el.removeAttribute('aria-busy');
      var dateStr = jstDateStr();
      var row = pickTodayTown(rows, dateStr);
      var code = row[0], name = row[1], pref = row[2], reading = row[3];
      var prefCount = rows.filter(function (r) { return r[2] === pref; }).length;
      var p = Object.prototype.hasOwnProperty.call(pop, code) ? pop[code] : null;
      var parts = dateStr.split('-');
      var dateLabel = Number(parts[0]) + '年' + Number(parts[1]) + '月' + Number(parts[2]) + '日';
      el.innerHTML =
        '<p class="gf-eyebrow">今日のまち（' + esc(dateLabel) + '・日本時間）</p>' +
        '<p class="gf-town"><span class="gf-pref">' + esc(pref) + '</span>' + esc(name) +
        (reading ? '<span class="gf-reading">（' + esc(reading) + '）</span>' : '') + '</p>' +
        '<p class="gf-facts">人口 <b>' + (p == null ? '…' : fmtNum(p) + '人') + '</b>' +
        '<span class="gf-sub">（2020年国勢調査・総人口' + (p == null ? '。原典で秘匿・欠測のため表示できません' : '') + '）</span><br>' +
        esc(pref) + 'の市区町村・行政区は全' + fmtNum(prefCount) + '件収録しています。</p>' +
        '<p class="gf-links"><a class="gf-btn" href="karte.html?code=' + encodeURIComponent(code) + '">自治体カルテを開く</a>' +
        '<a class="gf-btn gf-btn-sub" href="compare.html?tab=profile&amp;base=' + encodeURIComponent(code) + '">比較ページで見る</a></p>' +
        '<p class="gf-note">日付で決まる日替わりの紹介です。同じ日は全員同じまちで、順位や優劣を示すものではありません。</p>';
    }).catch(function () {
      el.removeAttribute('aria-busy');
      el.innerHTML = '<p class="gf-eyebrow">今日のまち</p>' +
        '<p class="gf-note">今日のまちを読み込めませんでした。通信環境を確認してもう一度お試しください。上の検索から自治体名で探すこともできます。</p>' +
        '<p class="gf-links"><button type="button" class="gf-btn" id="gfTodayRetry">もう一度読み込む</button></p>';
      var rb = el.querySelector('#gfTodayRetry');
      if (rb) rb.addEventListener('click', function () { renderToday(el); });
    });
  }

  /* ================= 現在地のまち ================= */
  function pointInRing(lng, lat, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0], yi = ring[i][1];
      var xj = ring[j][0], yj = ring[j][1];
      if (((yi > lat) !== (yj > lat)) &&
          (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  }
  function pointInPolygon(lng, lat, poly) {
    /* 外周と穴を偶奇で数える（穴の中は外になる） */
    var inside = false;
    for (var i = 0; i < poly.length; i++) {
      if (pointInRing(lng, lat, poly[i])) inside = !inside;
    }
    return inside;
  }
  function bboxOf(f) {
    if (f._gfbb) return f._gfbb;
    var minx = 180, miny = 90, maxx = -180, maxy = -90;
    f.g.forEach(function (poly) {
      poly.forEach(function (ring) {
        ring.forEach(function (pt) {
          if (pt[0] < minx) minx = pt[0];
          if (pt[0] > maxx) maxx = pt[0];
          if (pt[1] < miny) miny = pt[1];
          if (pt[1] > maxy) maxy = pt[1];
        });
      });
    });
    f._gfbb = [minx, miny, maxx, maxy];
    return f._gfbb;
  }
  function locateMuni(lng, lat, geo) {
    for (var i = 0; i < geo.length; i++) {
      var f = geo[i], bb = bboxOf(f);
      if (lng < bb[0] || lng > bb[2] || lat < bb[1] || lat > bb[3]) continue;
      for (var j = 0; j < f.g.length; j++) {
        if (pointInPolygon(lng, lat, f.g[j])) return f;
      }
    }
    return null;
  }
  function haversineKm(lng1, lat1, lng2, lat2) {
    var R = 6371, rad = Math.PI / 180;
    var dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(a));
  }
  function nearestMuni(lng, lat, geo) {
    var best = null, bestKm = Infinity;
    geo.forEach(function (f) {
      var km = haversineKm(lng, lat, f.x, f.y);
      if (km < bestKm) { bestKm = km; best = f; }
    });
    return best ? { feature: best, km: bestKm } : null;
  }

  function townLinks(code) {
    return '<p class="gf-links"><a class="gf-btn" href="karte.html?code=' + encodeURIComponent(code) + '">自治体カルテを開く</a>' +
      '<a class="gf-btn gf-btn-sub" href="compare.html?tab=profile&amp;base=' + encodeURIComponent(code) + '">比較ページで見る</a></p>';
  }

  function renderHere(el) {
    el.removeAttribute('aria-busy');
    el.innerHTML =
      '<p class="gf-eyebrow">現在地のまち</p>' +
      '<p class="gf-facts">いまいる場所がどの市区町村・行政区か判定して、カルテへ案内します。</p>' +
      '<p class="gf-links"><button type="button" class="gf-btn" id="gfHereBtn">現在地から探す</button></p>' +
      '<div id="gfHereResult" aria-live="polite"></div>' +
      '<p class="gf-note">位置情報はこの端末の中だけで判定し、外部へ送信しません。判定には既存の簡略化した境界を使うため、境界付近では隣の自治体と判定される場合があります。</p>';
    var btn = el.querySelector('#gfHereBtn');
    var out = el.querySelector('#gfHereResult');
    btn.addEventListener('click', function () {
      if (!navigator.geolocation) {
        out.innerHTML = '<p class="gf-note">このブラウザでは位置情報が使えません。上の検索から自治体名で探してください。</p>';
        return;
      }
      btn.disabled = true;
      out.innerHTML = '<p class="gf-note">位置情報を取得しています…（許可を求められたら「許可」を選んでください）</p>';
      navigator.geolocation.getCurrentPosition(function (pos) {
        var lat = pos.coords.latitude, lng = pos.coords.longitude;
        var acc = pos.coords.accuracy;
        out.innerHTML = '<p class="gf-note">境界データで判定しています…</p>';
        loadScript('compare_geo.js?v=20261220').then(function () {
          btn.disabled = false;
          var geo = window.COMPARE_GEO || [];
          if (!geo.length) throw new Error('geo empty');
          var hit = locateMuni(lng, lat, geo);
          var accLabel = acc != null && isFinite(acc)
            ? '（位置の精度は約' + fmtNum(acc) + 'm）' : '';
          if (hit) {
            out.innerHTML =
              '<p class="gf-town"><span class="gf-pref">' + esc(hit.p) + '</span>' + esc(hit.n) + '</p>' +
              '<p class="gf-facts">現在地はこの自治体の区域内と判定しました' + esc(accLabel) + '。</p>' +
              townLinks(hit.c);
          } else {
            var near = nearestMuni(lng, lat, geo);
            out.innerHTML =
              '<p class="gf-facts">現在地は自治体の区域外（海上など）と判定しました' + esc(accLabel) + '。</p>' +
              (near
                ? '<p class="gf-facts">参考として、中心点が最も近い自治体は <b>' + esc(near.feature.p) + esc(near.feature.n) +
                  '</b>（直線で約' + near.km.toFixed(1) + 'km）です。</p>' + townLinks(near.feature.c)
                : '');
          }
        }).catch(function () {
          btn.disabled = false;
          out.innerHTML = '<p class="gf-note">境界データを読み込めませんでした。通信環境を確認してもう一度お試しください。</p>';
        });
      }, function (err) {
        btn.disabled = false;
        var msg;
        if (err && err.code === 1) {
          msg = '位置情報の利用が許可されませんでした。ブラウザの設定でこのサイトの位置情報を許可するか、上の検索から自治体名で探してください。';
        } else if (err && err.code === 3) {
          msg = '位置情報の取得が時間切れになりました。屋外や窓際でもう一度お試しください。';
        } else {
          msg = '位置情報を取得できませんでした。端末の位置情報設定を確認するか、上の検索から自治体名で探してください。';
        }
        out.innerHTML = '<p class="gf-note">' + esc(msg) + '</p>' +
          '<p class="gf-links"><a class="gf-btn gf-btn-sub" href="search.html">自治体・指標を検索する</a></p>';
      }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 });
    });
  }

  /* ================= 誤り報告 ================= */
  function cleanText(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }
  function collectContext() {
    var ctx = {
      title: cleanText(document.title),
      url: location.href,
      datetime: jstDateStr() + ' ' + new Date().toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour12: false }) + '（日本時間）',
      tabs: [],
      selects: [],
      status: ''
    };
    ['tabs', 'midtabs', 'subtabs'].forEach(function (id) {
      var a = document.querySelector('#' + id + ' a.active, #' + id + ' .active');
      if (a) {
        var t = cleanText(a.textContent);
        if (t) ctx.tabs.push(t);
      }
    });
    [['metric', '指標'], ['yearSel', '年次'], ['unitSel', '表示単位'],
     ['muniSel', '自治体'], ['prefSel', '都道府県']].forEach(function (pair) {
      var sel = document.getElementById(pair[0]);
      if (sel && sel.selectedIndex >= 0 && sel.options[sel.selectedIndex]) {
        var t = cleanText(sel.options[sel.selectedIndex].textContent);
        if (t) ctx.selects.push(pair[1] + '：' + t);
      }
    });
    var msg = document.getElementById('msg');
    if (msg) {
      var mt = cleanText(msg.textContent);
      if (mt && mt.length <= 80 && mt.indexOf('読み込み中') < 0) ctx.status = mt;
    }
    if (window.GeoFocus && window.GeoFocus.label) {
      try {
        var fl = cleanText(window.GeoFocus.label());
        if (fl) ctx.selects.push('フォーカス：' + fl);
      } catch (e) { /* noop */ }
    }
    return ctx;
  }
  /* 報告文の生成だけを分離。将来フォーム・メール送信へ繋ぐ場合は
     この文字列をそのまま送る形にできる。 */
  function buildReportText(ctx, memo) {
    var lines = ['JRS 誤り報告', ''];
    lines.push('ページ：' + (ctx.title || '（不明）'));
    lines.push('URL：' + ctx.url);
    lines.push('日時：' + ctx.datetime);
    if (ctx.tabs && ctx.tabs.length) lines.push('選択中のタブ：' + ctx.tabs.join(' ＞ '));
    (ctx.selects || []).forEach(function (s) { lines.push(s); });
    if (ctx.status) lines.push('画面の状態：' + ctx.status);
    lines.push('');
    lines.push('内容：');
    lines.push(memo && memo.trim() ? memo.trim() : '（ここに、どの数値・表示がどう違うか書いてください）');
    return lines.join('\n');
  }

  /* entry 番号の正規化: '123456789' / 'entry.123456789' のどちらでも受ける。
     それ以外（空欄・不正な文字列）は事前入力に使わない。 */
  function normalizeEntry(v) {
    var s = String(v == null ? '' : v).trim();
    if (/^\d+$/.test(s)) return 'entry.' + s;
    if (/^entry\.\d+$/.test(s)) return s;
    return '';
  }
  function reportEntries(config) {
    var fe = (config && config.formEntries) || {};
    return {
      body: normalizeEntry(fe.body),
      title: normalizeEntry(fe.title),
      page: normalizeEntry(fe.page),
      memo: normalizeEntry(fe.memo)
    };
  }
  /* form モードで開くURLを組み立てる。
     戻り値 { url, prefilled }。prefilled=true の時、報告文が入力済みで開く。
     url 内の {body} 等の差し込みが優先で、その場合は entry を追加しない
     （二重に入らないため）。差し込みが無ければ entry パラメータを付ける。
     URLが長すぎる場合（内容欄が極端に長い等）は事前入力を諦めて
     フォームだけ開き、コピーして貼る形に落とす（報告文を黙って切り捨てない）。 */
  var FORM_URL_MAX = 7000;
  function buildFormUrl(ctx, body, memo, config) {
    config = config || REPORT_CONFIG;
    var base = String(config.url || '');
    var values = {
      body: body || '',
      title: (ctx && ctx.title) || '',
      page: (ctx && ctx.url) || '',
      memo: (memo || '').trim()
    };
    if (/\{(body|title|page|memo)\}/.test(base)) {
      var filled = base.replace(/\{(body|title|page|memo)\}/g, function (m0, k) {
        return encodeURIComponent(values[k]);
      });
      if (filled.length <= FORM_URL_MAX) return { url: filled, prefilled: true };
      return { url: base.replace(/\{(body|title|page|memo)\}/g, ''), prefilled: false, tooLong: true };
    }
    var entries = reportEntries(config);
    var params = [];
    ['body', 'title', 'page', 'memo'].forEach(function (k) {
      if (entries[k] && values[k]) {
        params.push(entries[k] + '=' + encodeURIComponent(values[k]));
      }
    });
    if (!params.length) return { url: base, prefilled: false };
    var sep = base.indexOf('?') >= 0 ? '&' : '?';
    var url = base + sep + 'usp=pp_url&' + params.join('&');
    if (url.length > FORM_URL_MAX) return { url: base, prefilled: false, tooLong: true };
    return { url: url, prefilled: !!entries.body };
  }
  function isHttpUrl(u) { return /^https?:\/\//i.test(String(u || '')); }
  /* 送信ボタンと案内文は mode で言い分ける。
     form/issue/mail は「開く」だけで、その先で送信するまで送られないため
     「送信する」とは書かない。 */
  function reportSendLabel(config) {
    config = config || REPORT_CONFIG;
    if (config.mode === 'form') return '報告フォームを開く';
    if (config.mode === 'issue') return '報告画面を開く';
    if (config.mode === 'mail') return 'メールアプリを開く';
    return '送信する';
  }
  function reportGuideText(config) {
    config = config || REPORT_CONFIG;
    if (config.mode === 'copy' || !config.url) {
      return '受け取り先は準備中のため、この画面からは送信されません。コピーして、サイト運営者への連絡に貼ってください。';
    }
    if (config.mode === 'form') {
      var e = reportEntries(config);
      return (e.body || /\{body\}/.test(config.url))
        ? '「報告フォームを開く」を押すと、報告文が入力済みのフォームが開きます。内容を確認して、フォームの送信ボタンを押した時だけ運営者に送られます。'
        : '「報告フォームを開く」を押すと報告フォームが開きます。報告文をコピーして、フォームに貼って送信してください。';
    }
    if (config.mode === 'issue') {
      return '「報告画面を開く」を押すと、報告文が入力済みの画面が開きます。内容を確認して送信した時だけ運営者に送られます。';
    }
    if (config.mode === 'mail') {
      return '「メールアプリを開く」を押すと、報告文が入ったメール作成画面が開きます。送信した時だけ運営者に送られます。';
    }
    return '「送信する」を押した時だけ、報告文が運営者に送られます。押さなければ送信されません。';
  }

  var dialog = null;
  function openReport() {
    ensureStyle();
    if (dialog) { dialog.remove(); dialog = null; }
    var ctx = collectContext();
    dialog = document.createElement('div');
    dialog.className = 'gf-overlay';
    dialog.innerHTML =
      '<div class="gf-dialog" role="dialog" aria-modal="true" aria-labelledby="gfReportTitle">' +
      '<div class="gf-dialog-head"><h2 id="gfReportTitle">誤り報告</h2>' +
      '<button type="button" class="gf-close" aria-label="閉じる">×</button></div>' +
      '<p class="gf-note">見ている画面の情報（URL・ページ名・選択中のタブや指標）を添えた報告文を作ります。' +
      esc(reportGuideText(REPORT_CONFIG)) + '</p>' +
      '<label class="gf-label" for="gfMemo">内容（どの数値・表示がどう違うか）</label>' +
      '<textarea id="gfMemo" rows="3" placeholder="例：○○市の人口が、出典の値と違う気がします"></textarea>' +
      '<p class="gf-note">氏名・住所・電話番号などの個人情報は書かないでください。</p>' +
      '<label class="gf-label" for="gfReportText">報告文（自動生成）</label>' +
      '<textarea id="gfReportText" rows="9" readonly></textarea>' +
      '<p class="gf-links"><button type="button" class="gf-btn" id="gfCopyBtn">報告文をコピー</button>' +
      (REPORT_CONFIG.mode !== 'copy' && REPORT_CONFIG.url
        ? '<button type="button" class="gf-btn" id="gfSendBtn">' + esc(reportSendLabel(REPORT_CONFIG)) + '</button>' : '') +
      '<span class="gf-note" id="gfCopyMsg" aria-live="polite"></span></p>' +
      '</div>';
    document.body.appendChild(dialog);
    var memo = dialog.querySelector('#gfMemo');
    var text = dialog.querySelector('#gfReportText');
    var copyMsg = dialog.querySelector('#gfCopyMsg');
    function refresh() { text.value = buildReportText(ctx, memo.value); }
    memo.addEventListener('input', refresh);
    refresh();
    function close() {
      if (dialog) { dialog.remove(); dialog = null; }
      document.removeEventListener('keydown', onKey);
    }
    function onKey(ev) { if (ev.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    dialog.querySelector('.gf-close').addEventListener('click', close);
    dialog.addEventListener('click', function (ev) { if (ev.target === dialog) close(); });
    dialog.querySelector('#gfCopyBtn').addEventListener('click', function () {
      var done = function () { copyMsg.textContent = 'コピーしました。'; };
      var fallback = function () {
        text.focus(); text.select();
        try {
          if (document.execCommand('copy')) { done(); return; }
        } catch (e) { /* noop */ }
        copyMsg.textContent = '自動コピーできませんでした。報告文を選択して手動でコピーしてください。';
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text.value).then(done, fallback);
      } else {
        fallback();
      }
    });
    var sendBtn = dialog.querySelector('#gfSendBtn');
    if (sendBtn) {
      sendBtn.addEventListener('click', function () {
        var body = text.value;
        if (REPORT_CONFIG.mode === 'endpoint') {
          sendBtn.disabled = true;
          copyMsg.textContent = '送信中…';
          fetch(REPORT_CONFIG.url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: body, page: ctx.url, title: ctx.title })
          }).then(function (r) {
            if (!r.ok) throw new Error('http ' + r.status);
            copyMsg.textContent = '送信しました。ありがとうございます。';
          }).catch(function () {
            sendBtn.disabled = false;
            copyMsg.textContent = '送信できませんでした。報告文をコピーして連絡に貼ってください。';
          });
        } else if (REPORT_CONFIG.mode === 'issue') {
          if (!isHttpUrl(REPORT_CONFIG.url)) {
            copyMsg.textContent = '報告先の設定が正しくありません。報告文をコピーして連絡に貼ってください。';
            return;
          }
          var sep = REPORT_CONFIG.url.indexOf('?') >= 0 ? '&' : '?';
          window.open(REPORT_CONFIG.url + sep + 'title=' +
            encodeURIComponent('誤り報告: ' + (ctx.title || '')) +
            '&body=' + encodeURIComponent(body), '_blank', 'noopener');
          copyMsg.textContent = '報告画面を開きました。内容を確認して送信してください。';
        } else if (REPORT_CONFIG.mode === 'mail') {
          location.href = 'mailto:' + REPORT_CONFIG.url + '?subject=' +
            encodeURIComponent('JRS 誤り報告') + '&body=' + encodeURIComponent(body);
        } else if (REPORT_CONFIG.mode === 'form') {
          if (!isHttpUrl(REPORT_CONFIG.url)) {
            copyMsg.textContent = '報告フォームの設定が正しくありません。報告文をコピーして連絡に貼ってください。';
            return;
          }
          var built = buildFormUrl(ctx, body, memo.value, REPORT_CONFIG);
          window.open(built.url, '_blank', 'noopener');
          copyMsg.textContent = built.prefilled
            ? 'フォームを開きました。報告文は入力済みです。内容を確認して、フォームの送信ボタンを押してください。'
            : (built.tooLong
              ? '報告文が長すぎて自動入力できませんでした。フォームを開きましたので、報告文をコピーして貼ってください。'
              : 'フォームを開きました。報告文をコピーして貼ってください。');
        }
      });
    }
    memo.focus();
  }

  /* ================= スタイルと初期化 ================= */
  var styleDone = false;
  function ensureStyle() {
    if (styleDone) return;
    styleDone = true;
    var style = document.createElement('style');
    style.textContent =
      '.gf-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}' +
      '@media(max-width:700px){.gf-grid{grid-template-columns:1fr}}' +
      '.gf-card{background:var(--surface,#16233a);border:1px solid var(--border,#39424e);' +
      'border-radius:12px;padding:16px 18px;box-sizing:border-box}' +
      '.gf-eyebrow{margin:0 0 6px;font-size:12px;letter-spacing:.08em;opacity:.75}' +
      '.gf-town{margin:0 0 8px;font-size:26px;font-weight:800;line-height:1.3}' +
      '.gf-pref{font-size:15px;font-weight:700;opacity:.8;margin-right:8px}' +
      '.gf-reading{font-size:13px;font-weight:400;opacity:.75;margin-left:6px}' +
      '.gf-facts{margin:0 0 10px;font-size:14.5px;line-height:1.7}' +
      '.gf-sub{font-size:12.5px;opacity:.75}' +
      '.gf-links{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}' +
      '.gf-btn{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;' +
      'border-radius:8px;border:1px solid var(--border,#39424e);cursor:pointer;' +
      'background:var(--accent,#2f6fb2);color:#fff;text-decoration:none;font-size:14.5px;font-family:inherit}' +
      '.gf-btn-sub{background:none;color:inherit}' +
      '.gf-btn:disabled{opacity:.55;cursor:wait}' +
      '.gf-note{margin:0;font-size:12.5px;line-height:1.7;opacity:.8}' +
      '.gf-overlay{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.55);' +
      'display:flex;align-items:flex-start;justify-content:center;padding:16px;box-sizing:border-box;overflow:auto}' +
      '.gf-dialog{background:var(--surface,#16233a);color:var(--text,#e8eef7);' +
      'border:1px solid var(--border,#39424e);border-radius:12px;box-sizing:border-box;' +
      'width:min(620px,100%);padding:18px 20px;margin:auto}' +
      '.gf-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:12px}' +
      '.gf-dialog-head h2{margin:0;font-size:19px}' +
      '.gf-close{background:none;border:none;color:inherit;font-size:24px;cursor:pointer;' +
      'min-width:44px;min-height:44px;line-height:1}' +
      '.gf-label{display:block;margin:14px 0 6px;font-size:13.5px;font-weight:700}' +
      '.gf-dialog textarea{width:100%;box-sizing:border-box;border-radius:8px;' +
      'border:1px solid var(--border,#39424e);background:var(--bg,#0b1220);' +
      'color:var(--text,#e8eef7);padding:10px 12px;font-size:14px;font-family:inherit;line-height:1.6}' +
      '@media print{.gf-overlay{display:none!important}}';
    document.head.appendChild(style);
  }

  function initHome() {
    var today = document.getElementById('gfToday');
    var here = document.getElementById('gfHere');
    if (!today && !here) return;
    ensureStyle();
    if (today) renderToday(today);
    if (here) renderHere(here);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHome);
  } else {
    initHome();
  }

  window.GeoFeatures = {
    version: VERSION,
    jstDateStr: jstDateStr,
    todayIndex: todayIndex,
    pickTodayTown: pickTodayTown,
    locateMuni: locateMuni,
    nearestMuni: nearestMuni,
    collectContext: collectContext,
    buildReportText: buildReportText,
    buildFormUrl: buildFormUrl,
    reportGuideText: reportGuideText,
    reportSendLabel: reportSendLabel,
    openReport: openReport,
    reportConfig: REPORT_CONFIG,
    reportEndpoint: REPORT_ENDPOINT
  };
})();
