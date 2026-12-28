// サイト内検索（Pagefind）用コーパス生成 (2026-12-20、2026-12-27 H-03更新)
// 比較カタログ指標・学習ページのことば330語・全ページの説明文を
// search/ 配下の読めるHTMLとして生成し、Pagefindで索引化する。
// 件数（指標数・ことば数・ページ数）は生成時に機械的に数え、
// search.html の表示（メタ説明・案内文）も同じ数で書き換える。
// 抜粋が断片化しないよう、各記事は見出し→定義文の順にし、
// 分野・出典等のメタ行と比較リンクは data-pagefind-ignore で索引外にする
// （読み仮名だけは平仮名検索のため索引に入れる）。
const fs = require('fs'), path = require('path');
const ROOT = process.argv[2] ? path.resolve(process.argv[2])
  : fs.existsSync(path.join(__dirname, '..', 'compare_catalog.js')) ? path.join(__dirname, '..')
  : process.cwd();
// 読み仮名（平仮名検索用）。kuromoji があれば使う。無ければ読みなしで生成する。
let tokenizer = null;
async function initTokenizer() {
  let kuromoji = null, modPath = null;
  for (const p of ['kuromoji', '/home/hatch/workspace/diagtools/node_modules/kuromoji']) {
    try { modPath = require.resolve(p); kuromoji = require(p); break; } catch (e) {}
  }
  if (!kuromoji) { console.log('kuromoji not found: readings skipped'); return; }
  const dicPath = path.join(path.dirname(modPath), '..', 'dict');
  tokenizer = await new Promise((res, rej) => kuromoji.builder({ dicPath }).build((err, t) => err ? rej(err) : res(t)));
}
const kataToHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
function reading(text) {
  if (!tokenizer || !text) return '';
  const clean = String(text).replace(/[（(].*?[）)]/g, '').trim();
  if (!clean) return '';
  const parts = tokenizer.tokenize(clean).map(t => t.reading && t.reading !== '*' ? kataToHira(t.reading) : t.surface_form);
  const r = parts.join('').replace(/[^ぁ-んー]/g, '');
  return r && r !== clean ? r : '';
}
const OUT = path.join(ROOT, 'search');
fs.mkdirSync(OUT, { recursive: true });
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const COMMON_CSS_VER = '20261227m1';
const HEAD = `<script>try{if(localStorage.getItem('geo_theme')==='light')document.documentElement.setAttribute('data-theme','light')}catch(e){}</script>
<link rel="icon" href="../favicon.svg">
<link rel="stylesheet" href="../css/common.css?v=${COMMON_CSS_VER}">
<style>:root{--bg:#0b1220;--surface:#0e1a29;--border:#1e3a56;--text:#d7e5f2;--muted:#9db8d2}
html[data-theme="light"]{background:#f4f6fa;--bg:#f4f6fa;--surface:#ffffff;--border:#c3d2e2;--text:#16324a;--muted:#3d5a74}
body{margin:0 auto;padding:16px;max-width:900px;box-sizing:border-box;background:var(--bg);color:var(--text);font-family:"Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,sans-serif;line-height:1.7}
article{border-bottom:1px solid var(--border);padding:10px 0}h1{font-size:20px}h2{font-size:16px;margin:0 0 4px}.meta{opacity:.75;font-size:12.5px}a{color:#8ec5ff}html[data-theme="light"] a{color:#1b5fae}</style>`;
const page = (title, body) => `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}｜JRS検索用索引</title>
${HEAD}
</head><body data-pagefind-body>
<p data-pagefind-ignore><a href="../search.html">← サイト内検索へ戻る</a>　<a href="../index.html">ホーム</a></p>
<h1>${esc(title)}</h1>
${body}
</body></html>
`;

(async () => {
await initTokenizer();
// --- 指標カタログ（分野別） ---
const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'compare_catalog.js'), 'utf8'))(w);
const cat = w.COMPARE_CATALOG;
const byField = {};
for (const ind of cat.indicators) {
  const ds = cat.datasets[ind.ds] || {};
  const field = ds.field || 'その他';
  (byField[field] = byField[field] || []).push({ ind, ds });
}
let indTotal = 0;
const fieldFiles = [];
for (const [field, items] of Object.entries(byField)) {
  const slug = 'indicators_' + Buffer.from(field).toString('hex').slice(0, 12) + '.html';
  fieldFiles.push([field, slug, items.length]);
  const body = items.map(({ ind, ds }, i) => `<article id="i${i}">
<h2>${esc(ind.label)}${reading(ind.label) ? ` <span class="meta">読み: ${esc(reading(ind.label))}</span>` : ''}</h2>
${ind.defn ? `<p>${esc(ind.defn)}</p>` : ''}
<p class="meta" data-pagefind-ignore>分野: ${esc(field)}${ind.group ? ' ／ グループ: ' + esc(ind.group) : ''}${ind.unit ? ' ／ 単位: ' + esc(ind.unit) : ''} ／ ${ind.tag === 2 ? '2次データ' : '1次データ'}${ds.survey ? ' ／ 出典: ' + esc(ds.survey) : ''}${ds.date ? ' ／ 時点: ' + esc(ds.date) : ''}</p>
<p data-pagefind-ignore><a href="../compare.html">比較タブで使う</a></p>
</article>`).join('\n');
  fs.writeFileSync(path.join(OUT, slug), page(`指標一覧: ${field}（${items.length}件）`, body));
  indTotal += items.length;
}
console.log('indicators', indTotal, 'fields', fieldFiles.length);

// --- ことば（学習ページ learn/glossary.json が正本。無ければ旧用語集） ---
let glossary;
const learnGlossaryPath = path.join(ROOT, 'learn', 'glossary.json');
if (fs.existsSync(learnGlossaryPath)) {
  glossary = JSON.parse(fs.readFileSync(learnGlossaryPath, 'utf8')).map(g => ({
    term: g.term,
    reading: g.reading || reading(g.term),
    def: (g.explain && (g.explain.general || g.explain.full || g.explain.child)) || ''
  }));
} else {
  const me = fs.readFileSync(path.join(ROOT, 'metric_explain.js'), 'utf8');
  const gm = me.match(/var GLOSSARY=(\[.*?\]);/s);
  glossary = JSON.parse(gm[1]).map(([term, def]) => ({ term, reading: reading(term), def }));
}
const gbody = glossary.map((g, i) => `<article id="g${i}"><h2>${esc(g.term)}${g.reading ? ` <span class="meta">読み: ${esc(g.reading)}</span>` : ''}</h2><p>${esc(g.def)}</p><p data-pagefind-ignore><a href="../learn.html">学習ページで見る</a></p></article>`).join('\n');
fs.writeFileSync(path.join(OUT, 'glossary.html'), page(`ことば（${glossary.length}語）`, gbody));
console.log('glossary', glossary.length);

// --- 各ページの説明文（script/style除去した可視テキスト） ---
const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).map(f => f.replace(/\.html$/, '')).sort();
const pbody = pages.map(p => {
  let s = fs.readFileSync(path.join(ROOT, p + '.html'), 'utf8');
  const title = (s.match(/<title>([^<]*)<\/title>/) || [])[1] || p;
  const desc = (s.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  s = s.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ');
  const text = s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 6000);
  return `<article id="p-${p}"><h2>${esc(title)}</h2><p>${esc(desc || text)}</p>${desc ? `<p>${esc(text)}</p>` : ''}<p data-pagefind-ignore><a href="../${p}.html">このページを開く</a></p></article>`;
}).join('\n');
fs.writeFileSync(path.join(OUT, 'pages.html'), page(`ページ案内（全${pages.length}ページ）`, pbody));
console.log('pages', pages.length);

// --- 索引トップ（検索対象外） ---
const top = `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>検索用索引｜JRS</title>${HEAD}</head>
<body data-pagefind-ignore>
<p><a href="../search.html">← サイト内検索へ戻る</a></p>
<h1>検索用索引</h1>
<ul>
<li><a href="glossary.html">ことば（${glossary.length}語）</a></li>
<li><a href="pages.html">ページ案内（全${pages.length}ページ）</a></li>
${fieldFiles.map(([f, slug, n]) => `<li><a href="${slug}">指標一覧: ${esc(f)}（${n}件）</a></li>`).join('\n')}
</ul>
</body></html>
`;
fs.writeFileSync(path.join(OUT, 'index.html'), top);

// --- search.html の件数表示を実数で更新（表示と索引のずれ防止） ---
const searchHtmlPath = path.join(ROOT, 'search.html');
if (fs.existsSync(searchHtmlPath)) {
  let sh = fs.readFileSync(searchHtmlPath, 'utf8');
  const counts = `指標${indTotal.toLocaleString('ja-JP')}件・ことば${glossary.length}語・全${pages.length}ページ`;
  sh = sh.replace(/指標[\d,]+件(（[^）]*）)?・[^<"]*?全\d+ページ/g, (m, paren) => counts.replace('件・', '件' + (paren || '') + '・'));
  sh = sh.replace(/用語集\d+語/g, `ことば${glossary.length}語`);
  sh = sh.replace(/search v\d+s\d+/, 'search v1227s4');
  fs.writeFileSync(searchHtmlPath, sh);
  console.log('search.html counts', counts);
}
console.log('done');
})();
