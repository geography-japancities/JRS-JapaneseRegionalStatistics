/* コメント欄 (2026-12-21 plugins3 v1221p3)
   GitHub アカウントで書き込める無料の仕組み giscus を使う。
   下の CONFIG が空の間は、外部へ何も読み込まず、設定手順への案内だけを表示する
   （サイトは壊れない）。設定手順は COMMENTS_SETUP_20261221.md を参照。
   荒らし対策: 書き込みは GitHub アカウント必須。問題のある書き込みは
   GitHub Discussions 側で削除・ロックでき、サイト側にデータは残らない。 */
(function () {
  'use strict';
  if (window.GeoComments) return;

  /* ===== ここを設定するとコメント欄が有効になる（手順書参照） ===== */
  var CONFIG = {
    repo: '',            /* 例: 'geography-japancities/JRS-JapaneseRegionalStatistics' */
    repoId: '',          /* giscus 設定画面で表示される data-repo-id */
    category: '',        /* 例: 'Announcements' または専用カテゴリ名 */
    categoryId: ''       /* giscus 設定画面で表示される data-category-id */
  };
  /* ================================================================ */

  function configured() {
    return !!(CONFIG.repo && CONFIG.repoId && CONFIG.category && CONFIG.categoryId);
  }

  function place(sec, main, host) {
    if (main && main.parentNode) main.parentNode.insertBefore(sec, main.nextSibling);
    else host.appendChild(sec);
  }

  function build() {
    if (document.getElementById('geoComments')) return;
    var main = document.querySelector('main');
    var host = document.body;
    if (!host) return;
    var sec = document.createElement('section');
    sec.id = 'geoComments';
    sec.setAttribute('aria-label', 'コメント欄');
    sec.style.cssText = 'margin:18px auto;max-width:960px;padding:12px 16px;border-top:1px solid var(--border,#ccc)';
    var h = document.createElement('h2');
    h.textContent = 'コメント';
    h.style.cssText = 'font-size:16px;margin:0 0 8px';
    sec.appendChild(h);

    if (!configured()) {
      var p = document.createElement('p');
      p.style.cssText = 'font-size:13px;line-height:1.7;margin:0';
      p.textContent = 'コメント欄は準備中です（GitHub アカウントで書き込める形を予定しています）。';
      sec.appendChild(p);
      place(sec, main, host);
      return;
    }

    var note = document.createElement('p');
    note.style.cssText = 'font-size:12px;line-height:1.7;margin:0 0 8px';
    note.textContent = '書き込みには GitHub アカウントが必要です。個人情報や、他人を傷つける書き込みはしないでください。問題のある書き込みは管理者が削除する場合があります。';
    sec.appendChild(note);

    var box = document.createElement('div');
    box.className = 'giscus';
    sec.appendChild(box);
    place(sec, main, host);

    var sc = document.createElement('script');
    sc.src = 'https://giscus.app/client.js';
    sc.async = true;
    sc.crossOrigin = 'anonymous';
    sc.setAttribute('data-repo', CONFIG.repo);
    sc.setAttribute('data-repo-id', CONFIG.repoId);
    sc.setAttribute('data-category', CONFIG.category);
    sc.setAttribute('data-category-id', CONFIG.categoryId);
    sc.setAttribute('data-mapping', 'pathname');
    sc.setAttribute('data-strict', '0');
    sc.setAttribute('data-reactions-enabled', '1');
    sc.setAttribute('data-emit-metadata', '0');
    sc.setAttribute('data-input-position', 'top');
    sc.setAttribute('data-theme', 'preferred_color_scheme');
    sc.setAttribute('data-lang', 'ja');
    sc.setAttribute('data-loading', 'lazy');
    sec.appendChild(sc);
  }

  window.GeoComments = { configured: configured, config: CONFIG };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
