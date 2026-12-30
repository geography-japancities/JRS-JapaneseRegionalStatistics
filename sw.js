/* 地理DB オフライン骨格 Service Worker (2026-12-21 usability v1221u1)
   方針: ホーム・検索・出典・比較のHTMLと共通CSS/JSなど軽い骨格だけを
   キャッシュし、電波なしでも骨格が開く形にする。
   重いデータJS（統計データ・ポリゴン等）はキャッシュ対象外。
   GitHub Pagesのサブパス配下で動くよう、すべて相対パスで扱う。 */
'use strict';

var CACHE = 'geo-skeleton-20261230arearoad142';
var SKELETON = [
  './',
  'index.html',
  'search.html',
  'sources.html',
  'compare.html',
  'css/common.css',
  'ui_common.js',
  'geo_focus.js',
  'geo_features.js',
  'pop2020.js',
  'geo_usability.js',
  'muni_search.js',
  'muni_search_data.js',
  'pagefind/pagefind-ui.js',
  'pagefind/pagefind-ui.css',
  'favicon.svg',
  'favicon.png'
];
/* キャッシュしてよいのは骨格一覧だけ（データJSを溜め込まない） */
var SKELETON_PATHS = {};
SKELETON.forEach(function (p) { SKELETON_PATHS[p.replace(/^\.\//, '')] = 1; });

function skeletonKey(url) {
  var path = url.pathname;
  var scopePath = new URL(self.registration.scope).pathname;
  if (path.indexOf(scopePath) !== 0) return null;
  var rel = path.slice(scopePath.length);
  if (rel === '') rel = 'index.html';
  return SKELETON_PATHS[rel] ? rel : null;
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* 1つ失敗しても全体を止めない */
      return Promise.all(SKELETON.map(function (p) {
        return cache.add(p).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* 外部タイル・CDNは素通し */
  var key = skeletonKey(url);
  if (!key) return; /* データJS等は通常のネットワーク取得（キャッシュしない） */

  if (req.mode === 'navigate') {
    /* ページ遷移は新しい方を優先し、電波なしではキャッシュの骨格を開く */
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(key, copy); });
        return res;
      }).catch(function () {
        return caches.match(key).then(function (hit) {
          return hit || caches.match('index.html');
        });
      })
    );
    return;
  }
  /* 共通CSS/JS等はキャッシュ優先、裏で更新（版付きURLの違いは無視） */
  event.respondWith(
    caches.match(key).then(function (hit) {
      var network = fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(key, copy); });
        return res;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});
