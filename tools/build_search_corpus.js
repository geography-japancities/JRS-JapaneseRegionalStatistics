// サイト内検索（Pagefind）用コーパス生成 (2026-12-20)
// 比較カタログ指標3,527件・用語集204語・各ページの説明文・出典一覧を
// search/ 配下の読めるHTMLとして生成し、Pagefindで索引化する。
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
const page = (title, body) => `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}｜地理データベース検索用索引</title>
<link rel="stylesheet" href="../css/common.css?v=20261220l3">
<style>body{margin:0;padding:16px;max-width:900px}article{border-bottom:1px solid #2a3d5c;padding:10px 0}h1{font-size:20px}h2{font-size:16px;margin:0 0 4px}.meta{opacity:.75;font-size:12.5px}a{color:#7db3e8}</style>
</head><body data-pagefind-body>
<p><a href="../search.html">← サイト内検索へ戻る</a>　<a href="../index.html">ホーム</a></p>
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
<h2>${esc(ind.label)}</h2>
${reading(ind.label) ? `<p class="meta">読み: ${esc(reading(ind.label))}</p>` : ''}
<p class="meta">分野: ${esc(field)}${ind.group ? ' ／ グループ: ' + esc(ind.group) : ''}${ind.unit ? ' ／ 単位: ' + esc(ind.unit) : ''} ／ ${ind.tag === 2 ? '2次データ' : '1次データ'}${ds.survey ? ' ／ 出典: ' + esc(ds.survey) : ''}${ds.date ? ' ／ 時点: ' + esc(ds.date) : ''}</p>
${ind.defn ? `<p>${esc(ind.defn)}</p>` : ''}
<p><a href="../compare.html">比較タブで使う</a></p>
</article>`).join('\n');
  fs.writeFileSync(path.join(OUT, slug), page(`指標一覧: ${field}（${items.length}件）`, body));
  indTotal += items.length;
}
console.log('indicators', indTotal, 'fields', fieldFiles.length);

// --- 用語集 ---
const me = fs.readFileSync(path.join(ROOT, 'metric_explain.js'), 'utf8');
const gm = me.match(/var GLOSSARY=(\[.*?\]);/s);
const glossary = JSON.parse(gm[1]);
const gbody = glossary.map(([term, def], i) => `<article id="g${i}"><h2>${esc(term)}</h2>${reading(term) ? `<p class="meta">読み: ${esc(reading(term))}</p>` : ''}<p>${esc(def)}</p></article>`).join('\n');
fs.writeFileSync(path.join(OUT, 'glossary.html'), page(`用語集（${glossary.length}語）`, gbody));
console.log('glossary', glossary.length);

// --- 各ページの説明文（script/style除去した可視テキスト） ---
const pages = ['index', 'census', 'region_map', 'agriculture', 'disaster', 'economy', 'education', 'energy', 'environment', 'facility', 'finance', 'housing', 'landprice', 'landuse', 'medical', 'terrain', 'tourism', 'traffic', 'compare', 'ai', 'sources'];
const pbody = pages.map(p => {
  let s = fs.readFileSync(path.join(ROOT, p + '.html'), 'utf8');
  const title = (s.match(/<title>([^<]*)<\/title>/) || [])[1] || p;
  const desc = (s.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  s = s.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ');
  const text = s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 6000);
  return `<article id="p-${p}"><h2>${esc(title)}</h2><p class="meta">${esc(desc)}</p><p>${esc(text)}</p><p><a href="../${p}.html">このページを開く</a></p></article>`;
}).join('\n');
fs.writeFileSync(path.join(OUT, 'pages.html'), page('ページ案内（全21ページ）', pbody));
console.log('pages', pages.length);

// --- 索引トップ（検索対象外） ---
const top = `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>検索用索引｜地理データベース</title><link rel="stylesheet" href="../css/common.css?v=20261220l3">
<style>body{margin:0;padding:16px;max-width:900px}a{color:#7db3e8}</style></head>
<body data-pagefind-ignore>
<p><a href="../search.html">← サイト内検索へ戻る</a></p>
<h1>検索用索引</h1>
<ul>
<li><a href="glossary.html">用語集（${glossary.length}語）</a></li>
<li><a href="pages.html">ページ案内（全21ページ）</a></li>
${fieldFiles.map(([f, slug, n]) => `<li><a href="${slug}">指標一覧: ${esc(f)}（${n}件）</a></li>`).join('\n')}
</ul>
</body></html>
`;
fs.writeFileSync(path.join(OUT, 'index.html'), top);
console.log('done');
})();
