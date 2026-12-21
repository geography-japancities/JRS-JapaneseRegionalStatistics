/* アクセス解析の準備 (2026-12-21 analytics v1221a1)
   Cloudflare Web Analytics 用。トークンが空の間は何も読み込まない。
   ユーザーが登録してトークンを入れたら計測が始まる。
   Cookieを使わず、個人を特定する情報は送らない方式。 */
(function () {
  var TOKEN = ''; // ← Cloudflareで発行されたトークンをここに入れる
  if (!TOKEN) return;
  if (location.protocol !== 'https:' && location.protocol !== 'http:') return;
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  var s = document.createElement('script');
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: TOKEN }));
  document.head.appendChild(s);
})();
