/* private2 v1228p2: 民間・海外統計第2陣の反映項目を追加（表示ロジック変更なし）
/* private1 v1228p1: 民間・海外統計第1陣8件の反映項目を追加（表示ロジック変更なし）
/* 地理DB タブ反映 共通エンジン reflect2026 v1227r4＋UI統一 unify v1227u1＋traffic v1227t1＋bank v1227b1 (2026-12-27)
   新規データ全262件を既存ページ(census等)基準へ統一。年次・表示単位・母数の明示、
   凡例の区切り値・単位・欠測色、順位名の折り返し、フォーカスバー表示＋
   母数/色スケール/順位連動、画像保存・共有の撮影対象をこのビューへ。
   政令市・東京都区部の合計行は行政区と二重計上しないよう母数から除外する。
   データ値・出典は変更しない。欠測は0で埋めない。
   既存ページと同じ構成に合わせる: 上タブ(大・中・小)／左上「操作・凡例」／
   中央(表示切替で 地図・グラフ・表 を分ける)／右パネル(選択自治体・出典・注記)。
   小タブは通常のタブとして並べ、既存小タブ分は操作・凡例内の「データ」選択から開く。
   地図は市区町村1,896／都道府県47の境界に指標値を色分けし、ホバー・クリックで
   自治体名と数値(単位付き)を表示する。欠測・秘匿・対象外は灰色で0で埋めない。 */
(function(){
'use strict';
var REG = window.__R26__;
if(!REG) return;
var page = (location.pathname.split('/').pop() || 'index.html');
if(page.indexOf('.html')<0) page = page + '.html'; /* 公開URL（拡張子なし）でも追加データを開けるようにする (primary155) */
var P = REG.pages[page];
if(!P) return;

var PREF_NAMES=['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県','茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県','新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県'];
var PREF_CODE={};
PREF_NAMES.forEach(function(n,i){var c=('0'+(i+1)).slice(-2);PREF_CODE[n]=c;PREF_CODE[n.replace(/[都府県]$/,'')]=c;});

/* ---- UI統一試作: 対象データごとの統一設定 (R52のみ) ---- */
var UNIFY_ITEMS={
 'R52':{dec:1,unit:'年',
  yearLabel:'2020年（単年）',
  yearNote:'市区町村別生命表（死亡2019〜2021年等。時点の詳細は右パネル出典）',
  unitModeLabel:'市区町村（固定）',
  unitModeNote:'R52に都道府県行はなく、平均寿命は市区町村値の単純平均で都道府県値を作れないため切替なし。都道府県参考値は既存「平均寿命・健康寿命」表示側にある',
  labels:{
   life_expectancy_male:['平均寿命（男）','年'],
   life_expectancy_female:['平均寿命（女）','年'],
   ex65_male:['65歳平均余命（男）','年'],
   ex65_female:['65歳平均余命（女）','年'],
   ex75_male:['75歳平均余命（男）','年'],
   ex75_female:['75歳平均余命（女）','年']},
  /* 政令指定都市20市＋東京都区部の合計行。行政区と二重計上しないため
     地図・ランキング・分布・平均の母数から除外する (表には原典行として残す) */
  excludeTotalCodes:{'01100':1,'04100':1,'11100':1,'12100':1,'13100':1,'14100':1,
   '14130':1,'14150':1,'15100':1,'22100':1,'22130':1,'23100':1,'26100':1,'27100':1,
   '27140':1,'28100':1,'33100':1,'34100':1,'40100':1,'40130':1,'43100':1},
  excludeNote:'政令指定都市20市・東京都区部の合計行21件は、行政区と二重計上しないため地図・ランキング・分布・平均の母数から除外しています（表には原典行として表示）。',
  missingNote:'対象外9町村（福島県双葉郡8町村・球磨村）は欠測で、0ではありません。平均・ランキング・分布からも除外しています。',
  meanNote:'平均は値のある市区町村の単純平均で、人口で重み付けした全国・都道府県の平均寿命ではありません。'}
};
var TOTAL_CODES={'01100':1,'04100':1,'11100':1,'12100':1,'13100':1,'14100':1,
 '14130':1,'14150':1,'15100':1,'22100':1,'22130':1,'23100':1,'26100':1,'27100':1,
 '27140':1,'28100':1,'33100':1,'34100':1,'40100':1,'40130':1,'43100':1};
var curUnify=null;      /* 表示中データの統一設定 (全データ対象) */
var r26Redraw=null;     /* フォーカス変更時の再描画 */
var r26Pairs=null;      /* 母数・順位計算用の [code,value] (欠測・合計行を除く) */
function unifyOf(item){
  if(!item)return null;
  var base=UNIFY_ITEMS[item.n]||{};
  var modeLabel=item.mode==='pref'?'都道府県':
    (item.mode==='muni'?'市区町村':
     (item.mode==='table'?'表（地域単位は表の列を参照）':'説明のみ'));
  return {
    dec:(base.dec!=null?base.dec:null),
    unit:base.unit||'',
    yearLabel:base.yearLabel||item.years||'時点は出典・注記を参照',
    yearNote:base.yearNote||'時点の詳細は右パネルの出典・注記を確認してください。',
    unitModeLabel:base.unitModeLabel||modeLabel+'（固定）',
    unitModeNote:base.unitModeNote||
      ('このデータの粒度は「'+(item.gran||modeLabel)+'」です。粒度の違う値を単純平均や按分で作らないため、表示単位の切替はしません。'),
    labels:base.labels||null,
    excludeTotalCodes:TOTAL_CODES,
    excludeNote:base.excludeNote||
      '政令指定都市・東京都区部の合計行は、行政区と二重計上しないため地図・ランキング・分布・平均の母数から除外しています（表には原典行として表示。行政区の行が無い表では市単位の行として数えます）。',
    missingNote:base.missingNote||
      '秘匿は紫、欠測・対象外は灰色で、0ではありません。平均・ランキング・分布からも除外しています。',
    meanNote:base.meanNote||
      '平均は値のある地域の単純平均で、人口で重み付けした全国・都道府県の平均ではありません。'
  };
}
function fmtDec(v,dec){if(v==null||!isFinite(v))return'—';
  return v.toLocaleString('ja-JP',{minimumFractionDigits:dec,maximumFractionDigits:dec});}

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function fmt(v){if(v==null||!isFinite(v))return'—';
  if(curUnify&&curUnify.dec!=null)return fmtDec(v,curUnify.dec);
  var a=Math.abs(v);
  if(a>=1e12)return (v/1e12).toFixed(2)+'兆'; if(a>=1e8)return (v/1e8).toFixed(2)+'億';
  if(a>=1e4)return (v/1e4).toLocaleString('ja-JP',{maximumFractionDigits:1})+'万';
  return v.toLocaleString('ja-JP',{maximumFractionDigits:2});}
function fmtFull(v){if(v==null||!isFinite(v))return'—';
  if(curUnify&&curUnify.dec!=null)return fmtDec(v,curUnify.dec);
  return v.toLocaleString('ja-JP',{maximumFractionDigits:2});}
function parseNum(v){if(v==null)return null;var s=String(v).trim().replace(/,/g,'').replace(/−/g,'-').replace(/[▲△]/g,'-');
  if(['','-','x','X','…','***','秘匿','対象外','―','—'].indexOf(s)>=0)return null;
  var n=parseFloat(s.replace(/%$/,''));return isFinite(n)?n:null;}
var loadedScripts={};
function loadScript(src){if(loadedScripts[src])return loadedScripts[src];
  loadedScripts[src]=new Promise(function(res,rej){var s=document.createElement('script');s.src=src;
    s.onload=function(){res();};s.onerror=function(){delete loadedScripts[src];rej(new Error(src+' が読み込めません'));};
    document.head.appendChild(s);});
  return loadedScripts[src];}

/* ---------- スタイル (既存ページと同じ配置) ---------- */
var style=document.createElement('style');
style.textContent=[
/* 表示中は既存の地図/グラフ/操作類だけを隠し、大・中・小タブは残す */
'body.r26-open #main,body.r26-open #graphMain,body.r26-open #layout,body.r26-open #geoFocusBar,body.r26-open #dtagBar,body.r26-open #ctlPanel,body.r26-open #blPanel,body.r26-open #geoFavBtn{display:none!important}',
/* #bar内にタブが入っているページ(region_map等)があるため、タブ以外だけを隠す */
'body.r26-open #bar:not(:has(>#tabs)){display:none!important}',
'body.r26-open #bar>*:not(#tabs):not(#midtabs):not(#subtabs){display:none!important}',
'body.r26-open #geoMain>#legend,body.r26-open>#legend,body.r26-open #geoMain>#dtagBar{display:none!important}',
'#r26view{display:none;order:6;flex:1 1 auto;min-height:0;position:relative;background:#0b1220;color:#e8eef7;font-size:13px}',
'body.r26-open #r26view{display:flex}',
'body.geo-vtabs #r26view{grid-row:4;min-width:0;min-height:0}',
'#r26mapwrap{flex:1 1 auto;min-width:0;position:relative;background:#0b1220;padding-left:322px;box-sizing:border-box}',
'#r26view.r26-ctlclosed #r26mapwrap{padding-left:0}',
'#r26map,#r26graph,#r26tablepane{width:100%;height:100%;box-sizing:border-box}',
'#r26graph,#r26tablepane{display:none;overflow:auto;padding:14px 18px;overscroll-behavior:contain}',
'#r26view[data-r26mode="graph"] #r26map,#r26view[data-r26mode="table"] #r26map{display:none}',
'#r26view[data-r26mode="graph"] #r26graph{display:block}',
'#r26view[data-r26mode="table"] #r26tablepane{display:block}',
'#r26graph h3{margin:4px 0 8px;font-size:15px;color:#f39c12;border-bottom:1px solid #2a3d5f;padding-bottom:3px}',
'#r26map svg{width:100%;height:100%;display:block;touch-action:none}',
'#r26map svg path{cursor:pointer}',
'#r26map svg path:hover{stroke:#ffffff;stroke-width:1.4}',
'#r26map svg path.r26-selected{stroke:#f39c12;stroke-width:2.2}',
'#r26tip{position:absolute;display:none;pointer-events:none;z-index:1200;background:rgba(10,18,32,.95);border:1px solid #35507a;border-radius:6px;padding:5px 9px;font-size:12px;color:#e8eef7;white-space:nowrap;box-shadow:0 2px 10px rgba(0,0,0,.5)}',
'#r26zoom{position:absolute;right:10px;top:10px;z-index:1000;display:flex;flex-direction:column;gap:4px}',
'#r26zoom button{width:34px;height:34px;background:rgba(10,18,32,.92);color:#e8eef7;border:1px solid #35507a;border-radius:6px;cursor:pointer;font-size:16px;line-height:1}',
'.r26-seg{display:flex;gap:0}',
'.r26-seg button{flex:1;padding:5px 0;background:#0d1626;color:#9db4d0;border:1px solid #35507a;cursor:pointer;font-size:13px}',
'.r26-seg button:first-child{border-radius:6px 0 0 6px}',
'.r26-seg button:last-child{border-radius:0 6px 6px 0}',
'.r26-seg button.active{background:#14508c;color:#fff;font-weight:bold}',
'.r26-dsrow{display:flex;flex-wrap:wrap;align-items:center;gap:6px}',
'.r26-dsrow select{flex:1 1 150px;min-width:0;max-width:100%;padding:4px 6px;background:#0d1626;color:#e8eef7;border:1px solid #35507a;border-radius:4px}',
'#r26-sel{border:1px solid #35507a;border-radius:8px;padding:10px 12px;margin:10px 0;background:rgba(22,35,58,.55)}',
'#r26-sel .r26-selname{font-size:16px;font-weight:bold;line-height:1.4;overflow-wrap:anywhere}',
'#r26-sel .r26-selval{font-size:20px;font-weight:bold;color:#7cc7e8;margin-top:2px;overflow-wrap:anywhere}',
'#r26-sel .r26-selsub{font-size:12px;color:#9db4d0;line-height:1.6;margin-top:2px;overflow-wrap:anywhere}',
'.r26-mapmsg{height:100%;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box}',
'.r26-mapmsg>div{max-width:480px;background:rgba(10,18,32,.92);border:1px solid #35507a;border-radius:10px;padding:16px 18px;line-height:1.7;font-size:13px;color:#cfe0f4}',
'#r26ctl{position:absolute;top:10px;left:10px;width:300px;max-width:calc(100% - 20px);max-height:calc(100% - 20px);display:flex;flex-direction:column;background:rgba(10,18,32,.92);color:#e8eef7;border:1px solid #35507a;border-radius:10px;z-index:1000;box-shadow:0 4px 18px rgba(0,0,0,.5);box-sizing:border-box;font-size:13px}',
'#r26ctlHead{display:block;width:100%;text-align:left;background:rgba(22,35,58,.95);color:#fff;border:0;padding:9px 12px;font-size:15px;font-weight:bold;cursor:pointer;border-radius:10px 10px 0 0;flex:none}',
'#r26view.r26-ctlclosed #r26ctlHead{border-radius:10px}',
'#r26ctlBody{padding:10px 12px;display:flex;flex-direction:column;gap:9px;overflow-y:auto;overflow-x:hidden;min-height:0;overscroll-behavior:contain}',
'#r26view.r26-ctlclosed #r26ctlBody{display:none}',
'.r26-ctlTitle{font-size:14px;font-weight:bold;line-height:1.5;overflow-wrap:anywhere}',
'.r26-field{display:block;font-size:12px;color:#9db4d0}',
'.r26-field select{display:block;width:100%;max-width:100%;box-sizing:border-box;padding:4px 6px;margin-top:2px;background:#0d1626;color:#e8eef7;border:1px solid #35507a;border-radius:4px;font-size:13px}',
'.r26-docsbtn{align-self:flex-start;background:#1d2f45;color:#cfe3f5;border:1px solid #3a5a80;border-radius:6px;padding:4px 12px;cursor:pointer;font-size:12px;white-space:nowrap}',
'.r26-docsbtn:hover{background:#274a6b}',
'#r26side{width:360px;max-width:44vw;flex:none;overflow-y:auto;overflow-x:hidden;background:#0d1626;border-left:1px solid #35507a;padding:14px;box-sizing:border-box;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}',
'#r26side h2{margin:0 0 2px;font-size:18px;line-height:1.4;overflow-wrap:anywhere}',
'#r26side h3{margin:16px 0 6px;font-size:15px;color:#f39c12;border-bottom:1px solid #2a3d5f;padding-bottom:3px}',
'.r26-sub{color:#9db4d0;font-size:12px;line-height:1.6;margin-bottom:8px;overflow-wrap:anywhere}',
'.r26-meta{font-size:12px;line-height:1.7;color:#9db4d0;overflow-wrap:anywhere}',
'.r26-meta b{color:#e8eef7}',
'.r26-meta a{color:#7cc7e8}',
'.r26-warn{background:#3a2c10;border:1px solid #8a6d1f;color:#f0d48a;border-radius:6px;padding:6px 10px;font-size:12px;line-height:1.6;margin:8px 0;overflow-wrap:anywhere}',
'.r26-bar{display:grid;grid-template-columns:minmax(118px,1.25fr) 1fr 62px;gap:6px;align-items:center;margin:2px 0;font-size:12px}',
'.r26-bar .nm{white-space:normal;overflow:visible;text-overflow:clip;text-align:left;line-height:1.35;overflow-wrap:anywhere}',
'.r26-bar .tr{background:rgba(127,160,190,.15);height:13px;border-radius:3px;position:relative}',
'.r26-bar .fl{position:absolute;top:0;bottom:0;left:0;background:#3fa7d6;border-radius:3px}',
'.r26-bar .fl.neg{background:#d66a3f}',
'.r26-legend{font-size:12px;color:#cfe0f4;display:flex;flex-wrap:wrap;gap:6px 10px;line-height:1.6;border-top:1px solid #2a3d5f;padding-top:8px}',
'.r26-legend i{display:inline-block;width:12px;height:12px;margin-right:4px;border:1px solid #666;vertical-align:-1px}',
'.r26-tablewrap{overflow-x:auto;overflow-y:hidden;border:1px solid #35507a;border-radius:6px;margin-top:6px;max-width:100%;-webkit-overflow-scrolling:touch}',
'.r26-tablewrap table{border-collapse:collapse;font-size:11px;white-space:nowrap}',
'.r26-tablewrap th,.r26-tablewrap td{border-bottom:1px solid rgba(127,160,190,.18);padding:3px 7px;text-align:right}',
'.r26-tablewrap th{background:#16233a;text-align:center;color:#cfe0f4}',
'.r26-tablewrap th .r26-unit{font-weight:normal;color:#9db4d0;font-size:10px}',
'.r26-tablewrap td:first-child,.r26-tablewrap th:first-child{text-align:left}',
'html[data-theme="light"] #r26view{background:#eef3fa;color:#16233a}',
'html[data-theme="light"] #r26side{background:#ffffff;border-left-color:#b9c9de}',
'html[data-theme="light"] #r26side h3{color:#8a5a00;border-bottom-color:#d7e2ef}',
'html[data-theme="light"] .r26-sub,html[data-theme="light"] .r26-meta{color:#4a6484}',
'html[data-theme="light"] .r26-meta b{color:#16233a}',
'html[data-theme="light"] #r26ctl{background:rgba(255,255,255,.96);border-color:#b9c9de;color:#16233a;box-shadow:0 4px 18px rgba(22,35,58,.18)}',
'html[data-theme="light"] #r26ctlHead{background:#dbe7f5;color:#16233a}',
'html[data-theme="light"] .r26-field{color:#24405f}',
'html[data-theme="light"] .r26-field select{background:#fff;color:#16233a;border-color:#8fb4d6}',
'html[data-theme="light"] .r26-legend{color:#24405f;border-top-color:#d7e2ef}',
'html[data-theme="light"] .r26-tablewrap{border-color:#b9c9de}',
'html[data-theme="light"] #r26graph h3{color:#8a5a00;border-bottom-color:#d7e2ef}',
'html[data-theme="light"] .r26-seg button{background:#fff;color:#24405f;border-color:#8fb4d6}',
'html[data-theme="light"] .r26-seg button.active{background:#14508c;color:#fff}',
'html[data-theme="light"] #r26-sel{background:#eef3fa;border-color:#b9c9de}',
'html[data-theme="light"] #r26-sel .r26-selval{color:#14508c}',
'html[data-theme="light"] #r26zoom button{background:rgba(255,255,255,.95);color:#16233a;border-color:#8fb4d6}',
'html[data-theme="light"] .r26-tablewrap th{background:#dbe7f5;color:#16233a}',
'@media(max-width:1100px){#r26side{width:320px}#r26mapwrap{padding-left:302px}#r26ctl{width:280px}}',
'body.r26-open.r26-unify #geoFocusBar{display:flex!important}',
'body.r26-unify #geoTileWrap{display:none!important}',
'#r26ctlBody>*{flex:none}',
'body.r26-unify #r26-datasetField{order:1}',
'body.r26-unify #r26-controls{order:2}',
'body.r26-unify #r26-modeField{order:3}',
'body.r26-unify #r26-legend{order:4}',
'body.r26-unify #r26-src{order:5}',
'body.r26-unify #r26-docs{order:6}',
'body.r26-unify #r26-ver{order:7}',
'.r26-fixedval{display:block;padding:4px 6px;margin-top:2px;background:#0d1626;color:#e8eef7;border:1px solid #35507a;border-radius:4px;font-size:13px}',
'.r26-fixednote{display:block;font-size:11px;color:#9db4d0;line-height:1.5;margin-top:2px}',
'html[data-theme="light"] .r26-fixedval{background:#fff;color:#16233a;border-color:#8fb4d6}',
'html[data-theme="light"] .r26-fixednote{color:#4a6484}',
'body.r26-unify .r26-bar{grid-template-columns:minmax(118px,1.25fr) 1fr 62px}',
'body.r26-unify .r26-bar .nm{white-space:normal;overflow:visible;text-overflow:clip;text-align:left;line-height:1.35;overflow-wrap:anywhere}',
'#r26map svg path.r26-outfocus{opacity:.16}',
'.r26-tsearch{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}',
'.r26-tsearch input{flex:1 1 180px;min-height:40px;padding:4px 10px;background:#0d1626;color:#e8eef7;border:1px solid #35507a;border-radius:6px;font-size:14px;box-sizing:border-box}',
'.r26-tsearch button{min-height:40px;padding:4px 14px;background:#1d2f45;color:#cfe3f5;border:1px solid #3a5a80;border-radius:6px;cursor:pointer;font-size:13px}',
'.r26-tsearch button:disabled{opacity:.4;cursor:default}',
'html[data-theme="light"] .r26-tsearch input{background:#fff;color:#16233a;border-color:#8fb4d6}',
'html[data-theme="light"] .r26-tsearch button{background:#dbe7f5;color:#16233a;border-color:#8fb4d6}',
'@media(max-width:700px){body.r26-unify .r26-bar{grid-template-columns:minmax(104px,1.2fr) 1fr 58px}}',
'@media(max-width:700px){',
'#r26mapwrap{padding-left:0!important;padding-bottom:50dvh}',
'#r26ctl{top:8px;left:8px;right:8px;width:auto;max-width:none;max-height:56dvh;z-index:1100}',
'#r26view.r26-ctlclosed #r26ctl{right:auto;width:auto;max-width:calc(100vw - 16px)}',
'#r26ctlHead{min-height:44px;font-size:15px;padding:8px 14px}',
'.r26-field select{font-size:16px;min-height:44px}',
'.r26-docsbtn{min-height:40px}',
'#r26side{position:absolute;left:0;right:0;bottom:0;top:auto;width:auto;max-width:none;max-height:50dvh;z-index:1050;border-left:0;border-top:1px solid #35507a;border-radius:14px 14px 0 0;padding:10px 14px calc(14px + env(safe-area-inset-bottom));box-shadow:0 -4px 18px rgba(0,0,0,.45)}',
'.r26-bar{grid-template-columns:minmax(104px,1.2fr) 1fr 58px}',
'#r26graph,#r26tablepane{padding:10px 12px}',
'.r26-seg button{min-height:44px}',
'#r26zoom{display:none}',
'}'
].join('\n');
document.head.appendChild(style);

/* ---------- 日本語ラベル (reflect2026_labels.js を遅延読み込み。無くても壊れない) ---------- */
var UNIT_SUFFIX=[
  [/_thousand_yen$/i,'千円'],[/_million_yen$/i,'百万円'],
  [/_ten_thousand_yen$/i,'万円'],[/(_100_million_yen|_oku_yen)$/i,'億円'],
  [/_yen$/i,'円'],[/(_pct|_percent)$/i,'%'],
  [/_per_100k$|_per_100000$/i,'人口10万対'],[/_per_1000$|_per_1k$/i,'人口千対'],
  [/_km2$/i,'km²'],[/_m2$/i,'m²'],[/_ha$/i,'ha'],[/_km$/i,'km'],
  [/_kg$/i,'kg'],[/_t$/i,'t'],[/_m$/i,'m'],[/_k$/i,'千'],
  [/(_persons?|_people)$/i,'人'],[/_households?$/i,'世帯'],[/_cases?$/i,'件']
];
function inferUnit(col){
  for(var i=0;i<UNIT_SUFFIX.length;i++)if(UNIT_SUFFIX[i][0].test(col))return UNIT_SUFFIX[i][1];
  return '';
}
/* 列名が複数データで衝突するものは項目別に上書きする (unify v1227u1) */
var ITEM_LABEL_OVERRIDES={
 '22':{v1:['保険関係新規成立事業所数','所'],v2:['保険関係消滅事業所数','所'],
       v3:['適用事業所数','所'],v4:['被保険者資格取得者数','人'],v5:['被保険者資格喪失者数','人']},
 '156':{total:['合計','基']},'170':{total:['合計','台']},'180':{total:['合計','件']},
 '207':{total:['合計','人']},'R2':{total:['合計','人']},'28':{total:['総合指数','']}
};
var curItemN=null;
function labelOf(col){
  var ov=curItemN&&ITEM_LABEL_OVERRIDES[curItemN];
  if(ov&&ov[col])return{name:ov[col][0],unit:ov[col][1]};
  if(curUnify&&curUnify.labels&&curUnify.labels[col]){
    var u=curUnify.labels[col];return{name:u[0],unit:u[1]};}
  var d=window.__R26_LABELS__,e=d&&d[col];
  if(e){
    if(Object.prototype.toString.call(e)==='[object Array]')
      return{name:e[0]||col,unit:e[1]||inferUnit(col)};
    return{name:String(e),unit:inferUnit(col)};
  }
  return{name:col,unit:inferUnit(col)};
}
function tableLabel(tt,i,item){
  var f=String((tt&&tt.file)||'');
  var m=f.match(/fdma_hakusho_(\d{4})(?:_(\d{4}))?_pref/);
  if(m)return '消防白書 自然災害被害 '+(m[2]?m[1]+'・'+m[2]+'年':m[1]+'年')+'（都道府県別）';
  if(/meteo_disaster_reports_pref/.test(f))return '気象災害報告件数 都道府県別（1971〜2009年累計）';
  if(/meteo_disaster_reports_year/.test(f))return '気象災害報告件数 年別・全国（1971〜2009年）';
  if(/meteo_disaster_reports_phenomenon/.test(f))return '気象災害報告件数 現象別・全国（1971〜2009年）';
  if(/\.csv$/i.test(f))return '表'+(i+1)+'（'+item.name+'）';
  return f||('表'+(i+1));
}
function labelText(col){
  var l=labelOf(col);
  return l.name+(l.unit?'（'+l.unit+'）':'');
}
var labelsPromise=null;
function ensureLabels(){
  if(window.__R26_LABELS__)return Promise.resolve();
  if(!labelsPromise)labelsPromise=loadScript('reflect2026_labels.js').catch(function(){});
  return Promise.race([labelsPromise,
    new Promise(function(res){setTimeout(res,2000);})]);
}

/* ---------- ビュー (既存 #main と同じ場所・同じ配置) ---------- */
var view=document.createElement('div');view.id='r26view';
view.innerHTML=
  '<div id="r26mapwrap"><div id="r26map"></div>'+
  '<div id="r26graph" aria-label="グラフ"></div>'+
  '<div id="r26tablepane" aria-label="表"></div>'+
  '<div id="r26tip" role="tooltip"></div>'+
  '<div id="r26zoom"><button type="button" data-r26zoom="in" aria-label="地図を拡大">＋</button>'+
  '<button type="button" data-r26zoom="out" aria-label="地図を縮小">−</button>'+
  '<button type="button" data-r26zoom="reset" aria-label="地図を全体表示に戻す">⌂</button></div>'+
  '<div id="r26ctl"><button id="r26ctlHead" type="button" aria-expanded="true">操作・凡例 ▾</button>'+
  '<div id="r26ctlBody">'+
  '<div><div class="r26-ctlTitle" id="r26-ctlTitle"></div><div class="r26-sub" id="r26-ctlSub"></div></div>'+
  '<label class="r26-field" id="r26-datasetField" for="r26-dataset">追加データ<select id="r26-dataset"></select></label>'+
  '<div class="r26-field" id="r26-modeField">表示<div class="r26-seg" role="group" aria-label="表示切替">'+
  '<button type="button" data-r26mode-btn="map" class="active">地図</button>'+
  '<button type="button" data-r26mode-btn="graph">グラフ</button>'+
  '<button type="button" data-r26mode-btn="table">表</button></div></div>'+
  '<div id="r26-controls" style="display:flex;flex-direction:column;gap:9px"></div>'+
  '<div id="r26-legend"></div>'+
  '<div class="r26-meta" id="r26-src"></div>'+
  '<button id="r26-docs" class="r26-docsbtn" type="button">データについて</button>'+
  '<div class="r26-meta" id="r26-ver" style="display:none"></div>'+
  '</div></div></div>'+
  '<aside id="r26side" tabindex="0" aria-label="詳細パネル"></aside>';
view.setAttribute('data-r26mode','map');
var r26Mode='map';
function setMode(m){
  r26Mode=m;
  view.setAttribute('data-r26mode',m);
  view.querySelectorAll('[data-r26mode-btn]').forEach(function(b){
    b.classList.toggle('active',b.getAttribute('data-r26mode-btn')===m);});
  var zoom=view.querySelector('#r26zoom');
  if(zoom)zoom.style.display=(m==='map')?'':'none';
}
view.querySelectorAll('[data-r26mode-btn]').forEach(function(b){
  b.addEventListener('click',function(){setMode(b.getAttribute('data-r26mode-btn'));});
});
var anchor=document.getElementById('graphMain')||document.getElementById('main')||
           document.getElementById('layout');
if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(view,anchor.nextSibling);
else document.body.appendChild(view);
if(window.innerWidth<=700){
  view.classList.add('r26-ctlclosed');
  view.querySelector('#r26ctlHead').setAttribute('aria-expanded','false');
  view.querySelector('#r26ctlHead').textContent='操作・凡例 ▸';
}
function syncCtlHeadLabel(){
  var head=view.querySelector('#r26ctlHead');
  var closed=view.classList.contains('r26-ctlclosed');
  head.textContent='凡例・絞り込み '+(closed?'▸':'▾');
}
view.querySelector('#r26ctlHead').addEventListener('click',function(){
  var closed=view.classList.toggle('r26-ctlclosed');
  this.setAttribute('aria-expanded',String(!closed));
  syncCtlHeadLabel();
});
var docsBtnEl=view.querySelector('#r26-docs');
if(!document.getElementById('docsDrawer'))docsBtnEl.style.display='none';
docsBtnEl.addEventListener('click',function(){
  var d=document.getElementById('docsDrawer'),o=document.getElementById('docsOverlay');
  if(d)d.classList.add('open');
  if(o)o.classList.add('open');
});
var currentSubtab=null,currentItemN=null,prevActiveLink=null;
function isOpen(){return document.body.classList.contains('r26-open');}
function openView(){
  if(page==='mesh.html'){
    var layout=document.getElementById('layout');
    if(layout&&!isOpen()){
      var top=layout.getBoundingClientRect().top;
      view.style.height=Math.max(320,window.innerHeight-top)+'px';
    }
  }
  document.body.classList.add('r26-open');
}
function closeView(){
  if(!isOpen())return;
  document.body.classList.remove('r26-open');
  if(window.GeoFocus)GeoFocus.setMother(null);
  curUnify=null;r26Redraw=null;r26Pairs=null;
  document.body.classList.remove('r26-unify');
  syncCtlHeadLabel();
  currentSubtab=null;currentItemN=null;
  document.querySelectorAll('#subtabs a.r26-subtablink.active').forEach(function(a){
    a.classList.remove('active');});
  var subtabsEl0=document.getElementById('subtabs');
  if(prevActiveLink&&subtabsEl0&&!subtabsEl0.querySelector('a[data-view].active'))
    prevActiveLink.classList.add('active');
  prevActiveLink=null;
  if(location.hash.indexOf('#r26-')===0){
    try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
  }
  /* 隠していた既存地図(MapLibre/Leaflet)に再表示時の大きさを伝え直す */
  if(window.requestAnimationFrame)requestAnimationFrame(function(){
    window.dispatchEvent(new Event('resize'));});
  setTimeout(function(){if(window.__R26_SYNC_CTL__)window.__R26_SYNC_CTL__();},350);
}
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&isOpen())closeView();});
window.addEventListener('resize',function(){
  if(page==='mesh.html'&&isOpen()){
    var header=document.querySelector('header');
    var top=header?header.getBoundingClientRect().bottom:0;
    view.style.height=Math.max(320,window.innerHeight-top)+'px';
  }
});

/* ---------- 表の判定 (build_reflect2.py と同じ規則 v2) ---------- */
/* コード列は列名で厳密に判定する (city_hotel等の数値列を市区町村コードと誤認しない) */
var CODE_HINT=/^(code|pref_code|muni_code|muni_code5|code5|location_code5|region_code|district_code|subpref_code|city_code|town_code|area_code)$|(自治体|市区町村|都道府県|地域|区域)コード/i;
var CODELIKE=/(code|コード|_id$|^id$)/i;
var NOT_CODE_COL=/(industry|occupation|item|commodity|category|sector|class|type|品目|産業|職業|分類)/i;
var NAME_HINT=/(url|note|備考|address|住所|tel|電話|source|出典|金融機関名|本店所在地)/i; /* bank v1227b1: 機関名・本店所在地は絞り込み区分にしない */
var NUM_EXCLUDE=/(^lat$|^lng$|^lon$|latitude|longitude|緯度|経度|^tel|_tel|telephone|_phone|postal|郵便)/i;
var FORCE_CAT=/(^level$|layer|category|区分|分類|種別|^type$|kind|flag|establishment_size|_size$|規模|^table$|hierarchy|粒度|^occupation$|^industry$|職業分類|産業分類)/i;
var SECRET_COL=/(secret|秘匿)/i;
var TOTAL_LIKE=/^(総数|総計|合計|計|全体|all|total|municipality|市区町村|総世帯|産業計|全産業|全業種)/i;
function normPref(v){
  var s=String(v==null?'':v).trim().replace(/[\s　]/g,'');
  if(s==='北海道')return'01';
  var s2=s.replace(/[都府県]$/,'');
  if(!s2)return null;
  for(var i=0;i<PREF_NAMES.length;i++)
    if(PREF_NAMES[i].replace(/[都府県]$/,'')===s2)return('0'+(i+1)).slice(-2);
  return null;
}
function detectTable(t){
  var cols=t.columns,rows=t.rows||[];
  var info={file:t.file||'',cols:cols,rowcount:t.rowcount!=null?t.rowcount:rows.length,
    truncated:!!t.truncated,codeCol:null,codeKind:null,codeDistinct:0,yearCol:null,years:[],
    catCols:[],numCols:[],long:null,nameCol:null};
  if(!rows.length)return info;
  var colvals=cols.map(function(_,i){return rows.map(function(r){return r[i]==null?'':String(r[i]).trim();});});
  var best=null;
  cols.forEach(function(c,i){
    if(NOT_CODE_COL.test(c))return;
    var muni={},pref={},pname={};
    colvals[i].forEach(function(v){
      if(/^\d{5}$/.test(v)&&+v.slice(0,2)>=1&&+v.slice(0,2)<=47)muni[v]=1;
      if(/^\d{2}$/.test(v)&&+v>=1&&+v<=47)pref[v]=1;
      var pc=normPref(v);if(pc)pname[pc]=1;});
    var cands=[];
    if(CODE_HINT.test(c)&&Object.keys(muni).length>=10)cands.push([Object.keys(muni).length,3,'muni',i]);
    if(CODE_HINT.test(c)&&Object.keys(pref).length>=10)cands.push([Object.keys(pref).length,2,'pref',i]);
    if(/(pref|都道府県)/i.test(c)){
      var ints={},ok=true;
      colvals[i].forEach(function(v){
        if(v==='')return;
        if(/^\d{1,2}$/.test(v)&&+v>=1&&+v<=47)ints[+v]=1;
        else if(v!=='00'&&v!=='0')ok=false;});
      if(ok&&Object.keys(ints).length>=10)cands.push([Object.keys(ints).length,2,'pref',i]);
    }
    if(Object.keys(pname).length>=8)cands.push([Object.keys(pname).length,1,'prefname',i]);
    cands.forEach(function(cand){
      if(!best||cand[0]>best[0]||(cand[0]===best[0]&&cand[1]>best[1]))best=cand;});
  });
  if(best){info.codeDistinct=best[0];info.codeKind=best[2];info.codeCol=best[3];}
  cols.forEach(function(c,i){
    if(/^(year|fiscal_year|fy|年度|年|調査年|時点|census_year)$/i.test(c.trim())){
      var ys={};colvals[i].forEach(function(v){var m=/^((?:18|19|20)\d{2})/.exec(v);if(m)ys[m[1]]=1;});
      if(Object.keys(ys).length){info.yearCol=i;info.years=Object.keys(ys).sort();}
    }
    if(/市区町村名|municipality_name|(^|_)muni_name$/i.test(c))info.nameCol=i;
    else if(info.nameCol==null&&/(^|_)(name|名称)$|都道府県名/i.test(c)&&
            !/(pref|都道府県)/i.test(c))info.nameCol=i;
    else if(info.nameCol==null&&/都道府県名|(^|_)pref_name$/i.test(c))info.nameCol=i;
  });
  var metricI=-1,valueI=-1,unitI=-1,labelI=-1;
  cols.forEach(function(c,i){var k=c.trim();
    if(/^(metric|metric_key|item|indicator|指標|項目)$/i.test(k))metricI=i;
    if(/^(value|値|数値)$/i.test(k))valueI=i;
    if(/^(unit|単位)$/i.test(k))unitI=i;
    if(/^(label|metric_label|指標名)$/i.test(k))labelI=i;});
  if(metricI>=0&&valueI>=0&&info.codeCol!=null){
    var cats={};colvals[metricI].forEach(function(v){cats[v]=(cats[v]||0)+1;});
    var ms=Object.keys(cats).sort(function(a,b){return cats[b]-cats[a];});
    if(ms.length>=2&&ms.length<=2000)
      info.long={metricCol:metricI,valueCol:valueI,unitCol:unitI>=0?unitI:null,
                 labelCol:labelI>=0?labelI:null,metrics:ms};
  }
  var codeOfRow=rows.map(function(r){return info.codeCol!=null?codeOf(info,r):null;});
  cols.forEach(function(c,i){
    if(i===info.codeCol||i===info.yearCol)return;
    if(info.long&&(i===info.long.metricCol||i===info.long.valueCol||
       i===info.long.unitCol||i===info.long.labelCol))return;
    var vals=colvals[i].filter(function(v){return v!=='';});
    if(!vals.length)return;
    var nnum=0,distinctNum={},distinct={};
    vals.forEach(function(v){distinct[v]=1;var n=parseNum(v);if(n!=null){nnum++;distinctNum[n]=1;}});
    var ndist=Object.keys(distinct).length;
    if(SECRET_COL.test(c))return; /* 秘匿フラグは行の属性で、絞り込み区分にしない */
    var isMonth=/^(month|月|年月|year_month)$/i.test(c.trim());
    var forceCat=FORCE_CAT.test(c)&&ndist<=1200;
    if(isMonth&&ndist>=2&&ndist<=1200){info.catCols.push(i);return;}
    if(nnum>=Math.max(5,vals.length*0.5)&&Object.keys(distinctNum).length>1&&
       !CODELIKE.test(c)&&!NUM_EXCLUDE.test(c)&&!forceCat){
      info.numCols.push(i);return;
    }
    if(ndist>=2&&ndist<=1200&&!NAME_HINT.test(c)&&(nnum<vals.length*0.5||forceCat)){
      if(info.codeCol!=null&&ndist>=20){
        var perVal={};
        colvals[i].forEach(function(v,j){
          if(v&&codeOfRow[j]){(perVal[v]=perVal[v]||{})[codeOfRow[j]]=1;}});
        var maxCodes=0;
        Object.keys(perVal).forEach(function(v){
          maxCodes=Math.max(maxCodes,Object.keys(perVal[v]).length);});
        if(maxCodes<=2&&ndist>=info.codeDistinct*0.5)return;
      }
      info.catCols.push(i);
    }
  });
  return info;
}
function codeOf(info,row){
  var v=String(row[info.codeCol]==null?'':row[info.codeCol]).trim();
  if(info.codeKind==='prefname')return normPref(v);
  if(info.codeKind==='muni')return(/^\d{5}$/.test(v)&&+v.slice(0,2)>=1&&+v.slice(0,2)<=47)?v:null;
  if(/^\d{1,2}$/.test(v)&&+v>=1&&+v<=47)return('0'+(+v)).slice(-2);
  return null;
}
function sliceRows(t,info,year,cats){
  var rows=t.rows||[];
  if(info.yearCol!=null&&year!=null)
    rows=rows.filter(function(r){return String(r[info.yearCol]).trim().indexOf(String(year))===0;});
  Object.keys(cats||{}).forEach(function(ci){
    rows=rows.filter(function(r){return String(r[ci]==null?'':r[ci]).trim()===String(cats[ci]);});});
  return rows;
}
function dupExists(t,info,rows){
  var seen={};
  for(var i=0;i<rows.length;i++){
    var code=codeOf(info,rows[i]);if(!code)continue;
    var key=info.long?code+'|'+String(rows[i][info.long.metricCol]).trim():code;
    if(seen[key])return true;
    seen[key]=1;
  }
  return false;
}
function defaultSlice(t,info,mode){
  var year=info.years.length?info.years[info.years.length-1]:null,cats={};
  if(info.codeCol==null)return{year:year,cats:cats};
  var remaining=info.catCols.slice();
  /* 階層区分(level等)は全国・都道府県・市区町村の行が混ざるため、
     重複判定の前に表示単位に合う値へ必ず絞る (母数の二重計上防止) */
  remaining.slice().forEach(function(ci){
    if(!/(level|hierarchy|階層|粒度)/i.test(info.cols[ci]))return;
    var vals={};(t.rows||[]).forEach(function(r){
      vals[String(r[ci]==null?'':r[ci]).trim()]=1;});
    var want=null;
    Object.keys(vals).forEach(function(v){
      if(mode==='muni'&&/municipality|市区町村|市町村/.test(v))want=v;
      if(mode==='pref'&&/prefecture|都道府県/.test(v))want=v;
    });
    if(want!=null){cats[ci]=want;
      remaining=remaining.filter(function(x){return x!==ci;});}
  });
  while(remaining.length){
    var rows=sliceRows(t,info,year,cats);
    if(!dupExists(t,info,rows))break;
    var best=null;
    remaining.forEach(function(ci){
      var perValCodes={},perValRows={};
      rows.forEach(function(r){
        var v=String(r[ci]==null?'':r[ci]).trim();
        (perValRows[v]=perValRows[v]||[]).push(r);
        var code=codeOf(info,r);
        if(code){(perValCodes[v]=perValCodes[v]||{})[code]=1;}
      });
      var vals=Object.keys(perValRows);
      if(vals.length<=1)return;
      vals.forEach(function(v){
        if(!perValCodes[v])return;
        var cov=Object.keys(perValCodes[v]).length;
        var noDup=dupExists(t,info,perValRows[v])?0:1;
        var tot=TOTAL_LIKE.test(v)?1:0;
        /* 階層区分は表示単位(mode)に合う値を最優先 (national/prefecture/municipality等) */
        var hier=0;
        if(/(level|hierarchy|階層|粒度)/i.test(info.cols[ci])){
          if(mode==='muni'&&/municipality|市区町村|市町村/.test(v))hier=2;
          else if(mode==='pref'&&/prefecture|都道府県/.test(v))hier=2;
          else if(/national|全国/.test(v))hier=-1;
        }
        var key=[hier*100000+cov,noDup,tot,-vals.length];
        if(!best||key[0]>best.key[0]||(key[0]===best.key[0]&&
           (key[1]>best.key[1]||(key[1]===best.key[1]&&
            (key[2]>best.key[2]||(key[2]===best.key[2]&&key[3]>best.key[3]))))))
          best={key:key,ci:ci,value:v};
      });
    });
    if(!best)break;
    cats[best.ci]=best.value;
    remaining=remaining.filter(function(ci){return ci!==best.ci;});
  }
  return{year:year,cats:cats};
}

/* ---------- ジオメトリ ---------- */
var geoCache={};
function loadGeo(kind){
  if(geoCache[kind])return geoCache[kind];
  var file=kind==='muni'?'muni_geo.js':'pref_geo.js';
  geoCache[kind]=loadScript(file).then(function(){
    var gj=kind==='muni'?window.MUNI_GJ:window.PREF_GJ;
    var feats=(gj&&gj.features)||[];
    var W=720,H=640,cosLat=Math.cos(37.5*Math.PI/180);
    function proj(lon,lat){return[(lon-128.5)*cosLat*28,(46.2-lat)*28];}
    var paths=feats.map(function(f){
      var g=f.geometry||{},polys=g.type==='Polygon'?[g.coordinates]:(g.type==='MultiPolygon'?g.coordinates:[]);
      var d='';
      polys.forEach(function(poly){(poly||[]).forEach(function(ring){
        (ring||[]).forEach(function(pt,i){var p=proj(pt[0],pt[1]);
          d+=(i===0?'M':'L')+p[0].toFixed(1)+' '+p[1].toFixed(1);});
        d+='Z';});});
      return{code:f.properties.code,name:f.properties.name,city:f.properties.city_code||null,d:d};
    });
    return{paths:paths,W:W,H:H};
  });
  return geoCache[kind];
}
var RAMP_DARK=['#123a5e','#14508c','#1f7fc1','#3fa7d6','#7cc7e8','#c9ecfa']; /* 黒背景: 大きい方を明るく */
var RAMP_LIGHT=['#c9ecfa','#7cc7e8','#3fa7d6','#1f7fc1','#14508c','#123a5e']; /* 白背景: 大きい方を濃く */
var RAMP_NEG=['#7a2d12','#b04a1f','#d66a3f','#e89a6a'];
function curRamp(){
  return document.documentElement.getAttribute('data-theme')==='light'?RAMP_LIGHT:RAMP_DARK;
}
function colorScale(vals){
  var sorted=vals.filter(function(v){return v!=null&&isFinite(v);}).slice().sort(function(a,b){return a-b;});
  var hasNeg=sorted.length&&sorted[0]<0;
  var ramp=curRamp();
  var uniq=[];sorted.forEach(function(v){if(!uniq.length||uniq[uniq.length-1]!==v)uniq.push(v);});
  var counts={};sorted.forEach(function(v){counts[v]=(counts[v]||0)+1;});
  var gray=document.documentElement.getAttribute('data-theme')==='light'?'#c7cfd8':'#262c33';
  if(uniq.length&&uniq.every(function(v){return v===0||v===1;})){
    return{hasNeg:false,breaks:[],negBreaks:[],ramp:ramp,zeroClass:false,mode:'binary',
      classes:[{color:ramp[ramp.length-1],label:'あり（1・'+(counts[1]||0).toLocaleString('ja-JP')+'件）'},
               {color:'#2e3a4d',label:'なし（0・'+(counts[0]||0).toLocaleString('ja-JP')+'件）'}],
      color:function(v){return v==null?gray:(v>=1?ramp[ramp.length-1]:'#2e3a4d');}};
  }
  if(uniq.length>1&&uniq.length<=7&&uniq.every(function(v){return Number.isInteger(v);})&&uniq[uniq.length-1]<=10){
    var dclasses=uniq.map(function(v,i){
      var pi=uniq.length<=1?0.6:i/(uniq.length-1);
      return{color:ramp[Math.min(ramp.length-1,Math.round(pi*(ramp.length-1)))],
        label:fmtFull(v)+'（'+(counts[v]||0).toLocaleString('ja-JP')+'件）'};
    });
    return{hasNeg:false,breaks:[],negBreaks:[],ramp:ramp,zeroClass:false,mode:'discrete',classes:dclasses,
      color:function(v){if(v==null)return gray;var i=uniq.indexOf(v);
        return i<0?gray:dclasses[i].color;}};
  }
  var breaks=[],negBreaks=[];
  /* 0が多い指標（災害被害など）は0を暗い1階級に分け、正の値だけで分位区切りする */
  var zeroClass=!hasNeg&&sorted.length&&sorted[0]===0&&sorted[sorted.length-1]>0;
  var base=zeroClass?sorted.filter(function(v){return v>0;}):sorted;
  var nClass=ramp.length-(zeroClass?1:0);
  for(var i=1;i<nClass;i++){
    var b=base[Math.floor(base.length*i/nClass)];
    if(b!=null&&breaks.indexOf(b)<0&&b>base[0]&&b<base[base.length-1])breaks.push(b);
  }
  if(!hasNeg&&breaks.length<=1&&uniq.every(function(v){return Number.isInteger(v);})&&sorted.length>1)
    breaks=[1,2,3,5,10,20,50].filter(function(b){return b>sorted[0]&&b<sorted[sorted.length-1];});
  if(hasNeg){
    var negs=sorted.filter(function(v){return v<0;});
    for(var j=1;j<4;j++){
      var nb=negs[Math.floor(negs.length*j/4)];
      if(negBreaks.indexOf(nb)<0)negBreaks.push(nb);
    }
  }
  var classes=[];
  if(sorted.length&&sorted[0]===sorted[sorted.length-1]){
    classes.push({color:ramp[ramp.length-1],label:String(sorted[0])});
    return{hasNeg:hasNeg,breaks:[],negBreaks:[],ramp:ramp,zeroClass:false,classes:classes,
      color:function(v){return v==null?(document.documentElement.getAttribute('data-theme')==='light'?'#c7cfd8':'#262c33'):ramp[ramp.length-1];}};
  }
  if(zeroClass)classes.push({color:ramp[0],label:'0'});
  if(base.length){
    var edges=[base[0]].concat(breaks).concat([base[base.length-1]]);
    for(var c=0;c<edges.length-1;c++){
      if(edges[c]===edges[c+1]&&classes.length)continue;
      classes.push({color:ramp[Math.min(c+(zeroClass?1:0),ramp.length-1)],
        lo:edges[c],hi:edges[c+1]});
    }
  }
  return{hasNeg:hasNeg,breaks:breaks,negBreaks:negBreaks,ramp:ramp,
    zeroClass:zeroClass,classes:classes,
    color:function(v){
      if(v==null)return document.documentElement.getAttribute('data-theme')==='light'?'#c7cfd8':'#262c33';
      if(hasNeg&&v<0){var k=0;while(k<negBreaks.length&&v>negBreaks[k])k++;
        return RAMP_NEG[Math.min(k,RAMP_NEG.length-1)];}
      if(zeroClass&&v===0)return ramp[0];
      var m=0;while(m<breaks.length&&v>breaks[m])m++;
      return ramp[Math.min(m+(zeroClass?1:0),ramp.length-1)];}};
}
var r26Sel=null; /* {code,name,value,unit,metricLabel,cityNote} */
function selDetailHtml(metricLabel){
  if(!r26Sel)
    return '<div id="r26-sel"><div class="r26-selsub">自治体をクリックすると、ここに自治体名と数値を表示します。</div></div>';
  var v=r26Sel.value;
  return '<div id="r26-sel"><div class="r26-selname">'+esc(r26Sel.name)+'</div>'+
    '<div class="r26-selsub">'+esc(metricLabel||'')+'</div>'+
    '<div class="r26-selval">'+(v==null?'データなし／対象外':fmtFull(v)+(r26Sel.unit?' '+esc(r26Sel.unit):''))+'</div>'+
    (v==null?'<div class="r26-selsub">欠測・秘匿・対象外のため値がありません（0ではありません）。</div>':'')+
    (r26Sel.cityNote?'<div class="r26-selsub">政令指定都市の市単位の公表値を行政区に表示しています。</div>':'')+
    unifyRankHtml()+
    '</div>';
}
function unifyMotherText(unit){
  if(!window.GeoFocus||!r26Pairs)return'';
  if(GeoFocus.isActive())
    return GeoFocus.legendNote(r26Pairs,unit,fmt,false).replace(/<[^>]+>/g,'')+
      '（平均は地域の単純平均）';
  var st=GeoFocus.stats(r26Pairs.map(function(p){return p[1];}));
  return '母数：全国（n='+st.n.toLocaleString('ja-JP')+'件）・単純平均 '+
    fmt(st.mean)+(unit||'')+'（人口加重ではない）';
}
function syncUnifyMotherBar(){
  var el=document.getElementById('geoFocusN');
  if(el&&curUnify&&r26Pairs){
    var want=(window.GeoFocus&&GeoFocus.isActive())?
      unifyMotherText(curUnify.unit):
      '母数：全国（n='+r26Pairs.length.toLocaleString('ja-JP')+'件）';
    if(el.textContent!==want)el.textContent=want;
  }
}
function unifyRankHtml(){
  if(!curUnify||!r26Sel||r26Sel.value==null||!r26Pairs||!window.GeoFocus)return'';
  var note='';
  if(GeoFocus.isActive()){
    note=GeoFocus.rankNoteText(r26Pairs,r26Sel.code,curUnify.unit,fmt);
  }else{
    var vs=r26Pairs.map(function(p){return p[1];});
    var r=GeoFocus.rankOf(vs,r26Sel.value,true),st=GeoFocus.stats(vs);
    note='全国順位：'+r.rank.toLocaleString('ja-JP')+'位／'+r.n.toLocaleString('ja-JP')+
      '件・単純平均 '+fmt(st.mean)+(curUnify.unit||r26Sel.unit||'')+
      '（欠測・対象外・合計行を除く。単純平均は人口加重の平均ではない）';
  }
  return note?'<div class="r26-selsub">'+esc(note)+'</div>':'';
}
function renderMap(el,legendEl,kind,values,names,unit,metricLabel,onSelect,secretCodes){
  el.removeAttribute('data-r26-colored');el.removeAttribute('data-r26-gray');
  el.innerHTML=mapMsgHtml('地図を読み込み中…');
  return loadGeo(kind).then(function(geo){
    var vals=Object.keys(values).map(function(k){return values[k];});
    if(!vals.length){
      el.innerHTML='<div class="r26-mapmsg"><div>この条件では地図に載る値がありません（対象外・欠測を0で埋めていません）。</div></div>';
      legendEl.innerHTML='';
      return;
    }
    var focusOn=!!(window.GeoFocus&&GeoFocus.isActive());
    var scaleVals=vals;
    if(window.GeoFocus&&GeoFocus.scaleActive()){
      scaleVals=Object.keys(values).filter(function(k){return GeoFocus.inFocus(k);})
        .map(function(k){return values[k];});
      if(!scaleVals.length)scaleVals=vals;
    }
    var sc=colorScale(scaleVals);
    var cityNote=false,colored=0,gray=0;
    var svg=['<svg viewBox="0 0 '+geo.W+' '+geo.H+'" preserveAspectRatio="xMidYMid meet" role="img" aria-label="自治体別地図">'];
    geo.paths.forEach(function(p){
      var v=values[p.code],city=false;
      if(v==null&&p.city&&values[p.city]!=null){v=values[p.city];city=true;cityNote=true;}
      var nm=names[p.code]||p.name||p.code;
      var isSecret=v==null&&secretCodes&&(secretCodes[p.code]||(p.city&&secretCodes[p.city]));
      if(v==null)gray++;else colored++;
      var sel=(r26Sel&&r26Sel.code===p.code)?' class="r26-selected"':
        ((focusOn&&!GeoFocus.inFocus(p.code))?' class="r26-outfocus"':'');
      svg.push('<path'+sel+' data-r26code="'+esc(p.code)+'" data-r26name="'+esc(nm)+'"'+
        ' data-r26value="'+(v==null?'':v)+'" data-r26city="'+(city?'1':'')+'"'+
        ' d="'+p.d+'" fill="'+(isSecret?'#7e57c2':sc.color(v))+'" stroke="rgba(10,14,18,.55)" stroke-width="0.4"><title>'+
        esc(nm)+'：'+(v==null?(isSecret?'秘匿（公表なし）':'データなし／対象外'):fmtFull(v)+(unit?' '+esc(unit):''))+'</title></path>');
    });
    svg.push('</svg>');
    el.innerHTML=svg.join('');
    el.setAttribute('data-r26-colored',colored);
    el.setAttribute('data-r26-gray',gray);
    el.setAttribute('data-r26-kind',kind);
    /* 凡例: 数値の区切り付き */
    var sorted=scaleVals.slice().sort(function(a,b){return a-b;});
    var edges=[sorted[0]].concat(sc.breaks).concat([sorted[sorted.length-1]]);
    var lh='<div class="r26-meta"><b>'+esc(metricLabel)+
      '</b>'+(curUnify?'<br>時点：'+esc(curUnify.yearLabel):'')+
       '<br>'+(sc.mode==='binary'?'有無の2色で表示しています':sc.mode==='discrete'?'値ごとに色を分けています':'地域の件数がそろう区切り（重複区切りなし）')+'</div>'+
      '<div class="r26-legend">';
    if(sc.hasNeg){
      var nEdges=[sorted[0]].concat(sc.negBreaks).concat([0]);
      for(var ni=0;ni<RAMP_NEG.length;ni++){
        lh+='<span><i style="background:'+RAMP_NEG[ni]+'"></i>'+
          fmt(nEdges[ni])+'〜'+fmt(nEdges[ni+1])+'</span>';
      }
    }
    sc.classes.forEach(function(cl){
      lh+='<span><i style="background:'+cl.color+'"></i>'+
        (cl.label?cl.label:(cl.lo===cl.hi?fmt(cl.lo):fmt(cl.lo)+'〜'+fmt(cl.hi)))+'</span>';
    });
    if(secretCodes&&Object.keys(secretCodes).length)
      lh+='<span><i style="background:#7e57c2"></i>秘匿（公表なし・0ではない）</span>';
    lh+='<span><i style="background:'+(document.documentElement.getAttribute('data-theme')==='light'?'#c7cfd8':'#262c33')+'"></i>データなし／対象外（0ではない）</span></div>'+
      '<div class="r26-meta">色分け '+(kind==='muni'?'市区町村':'都道府県')+' '+colored+'件'+
      (gray?'／灰色 '+gray+'件':'')+
      (unit?'／単位: '+esc(unit):'／単位は注記・出典を参照')+
      (window.GeoFocus&&r26Pairs?
        '<br>'+esc(unifyMotherText(unit)):'')+
      '<br>自治体にカーソルを合わせる／クリックすると名前と数値が出ます。'+
      (cityNote?'<br>政令指定都市は市単位の公表値を行政区に表示しています。':'')+'</div>';
    legendEl.innerHTML=lh;
    /* ホバー・クリック・拡大縮小 */
    var svgEl=el.querySelector('svg'),tip=view.querySelector('#r26tip');
    var vb={x:0,y:0,w:geo.W,h:geo.H};
    function applyVb(){svgEl.setAttribute('viewBox',vb.x+' '+vb.y+' '+vb.w+' '+vb.h);}
    function zoomBy(f,cx,cy){
      var nw=Math.min(geo.W,Math.max(geo.W/40,vb.w*f)),nh=nw*geo.H/geo.W;
      cx=(cx==null?vb.x+vb.w/2:cx);cy=(cy==null?vb.y+vb.h/2:cy);
      vb.x=Math.min(geo.W-nw,Math.max(0,cx-(cx-vb.x)*nw/vb.w));
      vb.y=Math.min(geo.H-nh,Math.max(0,cy-(cy-vb.y)*nh/vb.h));
      vb.w=nw;vb.h=nh;applyVb();
    }
    view.querySelectorAll('[data-r26zoom]').forEach(function(b){
      b.onclick=function(){
        var a=b.getAttribute('data-r26zoom');
        if(a==='in')zoomBy(0.6);else if(a==='out')zoomBy(1/0.6);
        else{vb={x:0,y:0,w:geo.W,h:geo.H};applyVb();}
      };
    });
    svgEl.addEventListener('wheel',function(e){
      e.preventDefault();
      var r=svgEl.getBoundingClientRect();
      var cx=vb.x+(e.clientX-r.left)/r.width*vb.w;
      var cy=vb.y+(e.clientY-r.top)/r.height*vb.h;
      zoomBy(e.deltaY<0?0.8:1.25,cx,cy);
    },{passive:false});
    var drag=null;
    svgEl.addEventListener('pointerdown',function(e){
      drag={x:e.clientX,y:e.clientY,vx:vb.x,vy:vb.y,moved:false};});
    svgEl.addEventListener('pointermove',function(e){
      var path=e.target&&e.target.closest?e.target.closest('path[data-r26code]'):null;
      if(drag&&(Math.abs(e.clientX-drag.x)+Math.abs(e.clientY-drag.y)>4)){
        drag.moved=true;
        var r=svgEl.getBoundingClientRect();
        vb.x=Math.min(geo.W-vb.w,Math.max(0,drag.vx-(e.clientX-drag.x)/r.width*vb.w));
        vb.y=Math.min(geo.H-vb.h,Math.max(0,drag.vy-(e.clientY-drag.y)/r.height*vb.h));
        applyVb();
      }
      if(path&&tip&&e.pointerType!=='touch'){
        var v=path.getAttribute('data-r26value');
        tip.textContent=path.getAttribute('data-r26name')+'：'+
          (v===''? 'データなし／対象外':fmtFull(parseFloat(v))+(unit?' '+unit:''));
        var wrap=view.querySelector('#r26mapwrap').getBoundingClientRect();
        tip.style.display='block';
        tip.style.left=Math.min(wrap.width-180,Math.max(4,e.clientX-wrap.left+14))+'px';
        tip.style.top=Math.max(4,e.clientY-wrap.top+14)+'px';
      }else if(tip){tip.style.display='none';}
    });
    svgEl.addEventListener('pointerleave',function(){if(tip)tip.style.display='none';});
    svgEl.addEventListener('pointerup',function(e){
      var wasDrag=drag&&drag.moved;drag=null;
      if(wasDrag)return;
      var path=e.target&&e.target.closest?e.target.closest('path[data-r26code]'):null;
      if(!path)return;
      var v=path.getAttribute('data-r26value');
      r26Sel={code:path.getAttribute('data-r26code'),
        name:path.getAttribute('data-r26name'),
        value:v===''?null:parseFloat(v),unit:unit,
        cityNote:path.getAttribute('data-r26city')==='1'};
      svgEl.querySelectorAll('path.r26-selected').forEach(function(x){
        x.classList.remove('r26-selected');});
      path.classList.add('r26-selected');
      if(onSelect)onSelect();
    });
  }).catch(function(e){
    el.innerHTML='<div class="r26-mapmsg"><div>地図ジオメトリを読み込めませんでした: '+esc(e.message)+'</div></div>';
    legendEl.innerHTML='';
  });
}
function renderRank(el,values,names,unit,noFocus){
  var arrAll=Object.keys(values).map(function(k){return{code:k,v:values[k],name:names[k]||k};})
    .sort(function(a,b){return b.v-a.v;});
  var focusOn=!noFocus&&!!(window.GeoFocus&&GeoFocus.isActive());
  var arr=focusOn?arrAll.filter(function(x){return GeoFocus.inFocus(x.code);}):arrAll;
  if(!arr.length){
    el.innerHTML='<div class="r26-warn">フォーカス範囲内に値のある自治体がありません（欠測・対象外は0ではありません）。</div>';
    return;}
  var top=arr.slice(0,20),max=Math.max.apply(null,arr.map(function(x){return Math.abs(x.v);}))||1;
  var html='<h3>ランキング（'+(focusOn?esc(GeoFocus.label())+'内 ':'')+'上位20件'+
    (unit?'・'+esc(unit):'')+'）</h3>'+
    '<div class="r26-meta">母数 '+arr.length.toLocaleString('ja-JP')+'件'+
      (focusOn?'（全国 '+arrAll.length.toLocaleString('ja-JP')+'件）':'')+
      '。欠測・対象外・合計行は除く</div>';
  top.forEach(function(x,i){
    html+='<div class="r26-bar"><span class="nm" title="'+esc(x.name)+'">'+(i+1)+'. '+esc(x.name)+'</span>'+
      '<span class="tr"><span class="fl'+(x.v<0?' neg':'')+'" style="width:'+(Math.abs(x.v)/max*100).toFixed(1)+'%"></span></span>'+
      '<span>'+fmt(x.v)+'</span></div>';
  });
  if(arr.length>20)html+='<div class="r26-meta">最下位: '+esc(arr[arr.length-1].name)+' '+fmt(arr[arr.length-1].v)+
    '／全'+arr.length.toLocaleString('ja-JP')+'件中（データなし・対象外は除く）</div>';
  /* 分布グラフ (ヒストグラム) */
  var vs=arr.map(function(x){return x.v;}).sort(function(a,b){return a-b;});
  if(vs.length>=10&&vs[vs.length-1]>vs[0]){
    var nb=12,lo=vs[0],hi=vs[vs.length-1],w=(hi-lo)/nb,bins=[];
    for(var i=0;i<nb;i++)bins.push(0);
    vs.forEach(function(v){var k=Math.min(nb-1,Math.floor((v-lo)/w));bins[k]++;});
    var bmax=Math.max.apply(null,bins);
    html+='<h3 style="margin-top:12px">分布（'+(focusOn?esc(GeoFocus.label())+'内 ':'')+
      '全'+vs.length.toLocaleString('ja-JP')+'件）</h3>';
    bins.forEach(function(cnt,i){
      html+='<div class="r26-bar"><span class="nm" title="'+fmt(lo+w*i)+'〜'+fmt(lo+w*(i+1))+'">'+fmt(lo+w*i)+'〜</span>'+
        '<span class="tr"><span class="fl" style="width:'+(cnt/bmax*100).toFixed(1)+'%"></span></span>'+
        '<span>'+cnt.toLocaleString('ja-JP')+'件</span></div>';
    });
    html+='<div class="r26-meta">中央値 '+fmt(vs[Math.floor(vs.length/2)])+
      '／最小 '+fmt(lo)+'／最大 '+fmt(hi)+(unit?'（'+esc(unit)+'）':'')+'</div>';
  }
  el.innerHTML=html;
}

/* ---------- データ表示 ---------- */
var indexPromise=null;
function loadIndex(){
  if(!indexPromise)indexPromise=loadScript('collect2026_index.js')
    .then(function(){return window.__C2026_INDEX__||[];})
    .catch(function(){return[];});
  return indexPromise;
}
var tableCache={};
function b85decode(str){
  var alpha='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;<=>?@^_`{|}~';
  var map={};for(var i=0;i<alpha.length;i++)map[alpha[i]]=i;
  var out=[];
  for(var i=0;i<str.length;i+=5){var chunk=str.slice(i,i+5),val=0;
    for(var j=0;j<5;j++)val=val*85+(j<chunk.length?map[chunk[j]]:84);
    var bytes=[(val>>>24)&255,(val>>>16)&255,(val>>>8)&255,val&255];
    var n=chunk.length===5?4:chunk.length-1;
    for(var j=0;j<n;j++)out.push(bytes[j]);}
  return new Uint8Array(out);
}
function loadDisplayTables(item){
  return loadScript(item.displayJs).then(function(){
    var str=(window.__R26_COMP__||{})[item.n];
    if(!str)throw new Error(item.displayJs+' に表示用データがありません');
    var stream=new Blob([b85decode(str)]).stream()
      .pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).text().then(function(txt){return JSON.parse(txt);});
  });
}
function loadItemTables(item){
  if(tableCache[item.n])return tableCache[item.n];
  if(item.displayJs){tableCache[item.n]=loadDisplayTables(item);return tableCache[item.n];}
  tableCache[item.n]=loadIndex().then(function(idx){
    var rec=null;idx.forEach(function(a){if(a.number===item.n)rec=a;});
    var files=[];
    if(rec){if(rec.js)files.push(rec.js);if(rec.js_s4)files.push(rec.js_s4);}
    else{if(item.js)files.push(item.js);if(item.js4)files.push(item.js4);}
    var tables=[];
    var chain=Promise.resolve();
    files.forEach(function(f){
      chain=chain.then(function(){
        window.__C2026_TABLES__=null;
        return loadScript('collect2026_data/'+f+'?v=20261230facilityfix').then(function(){
          (window.__C2026_TABLES__||[]).forEach(function(t){tables.push(t);});
        });
      });
    });
    return chain.then(function(){return tables;});
  });
  return tableCache[item.n];
}

function warnHtml(item){
  var h='';
  if(item.n==='234')
    h+='<div class="r26-warn">注意: 「保護率」列（protection_rate_per_mille）には被保護人員数と同値が入っていることが数値照合で分かりました。保護率としては使えません（原典確認待ち）。</div>';
  if(item.trunc)h+='<div class="r26-warn">表示用JSは先頭6,000行で打ち切られています。地図・グラフは打ち切り範囲内のみです。</div>';
  if(/推計|按分|ベイズ|モデル/.test((item.name+item.compareKind+item.note).replace(/按分しない|按分で市区町村値を作らない|推計ではない/g,'')))
    h+='<div class="r26-warn">推計・按分・モデル推定を含むデータです。実績値とは分けて読んでください。</div>';
  return h;
}
function srcSummaryHtml(item){
  var h='';
  if(item.provider)h+='提供: '+esc(item.provider)+'<br>';
  if(item.years)h+='時点: '+esc(item.years)+'<br>';
  if(item.gran)h+='粒度: '+esc(item.gran)+'<br>';
  if(item.url)h+='出典: <a href="'+esc(item.url)+'" target="_blank" rel="noopener">原典ページ</a><br>';
  h+='注記・突合・利用条件は右パネルと「データについて」を確認してください。';
  return h;
}
function metaFullHtml(item){
  var h='<h3>出典・注記</h3><div class="r26-meta">';
  h+='<b>'+esc(item.name)+'</b><br>';
  if(item.provider)h+='提供: '+esc(item.provider)+'　';
  if(item.years)h+='時点: '+esc(item.years)+'　';
  if(item.gran)h+='粒度: '+esc(item.gran)+'<br>';
  if(item.check)h+='公式総数との突合: '+esc(item.check)+'<br>';
  if(item.note)h+='注記: '+esc(item.note)+'<br>';
  if(item.ledgerNote&&item.ledgerNote!==item.note)h+='台帳注記: '+esc(item.ledgerNote)+'<br>';
  if(item.license)h+='利用条件: '+esc(item.license)+'<br>';
  h+='地図化判定: '+esc(item.mapKind)+'／比較カタログ: '+esc(item.compareKind)+'／年度切替: '+esc(item.yearSwitch)+'<br>';
  if(item.url)h+='出典: <a href="'+esc(item.url)+'" target="_blank" rel="noopener">'+esc(item.url)+'</a>';
  h+='<br>欠測・秘匿・対象外は0で埋めていません。表の見出しは日本語ラベルで、元の列名は見出しにカーソルを合わせると確認できます。単位・定義は出典と注記を確認してください。';
  h+='</div>';
  return h;
}
function sideHeadHtml(item,st){
  return '<h2>'+esc(item.name)+'</h2><div class="r26-sub">'+
    esc((window.__R26_GROUP_LABEL__&&window.__R26_GROUP_LABEL__(st.label))||st.mid)+' ＞ '+esc(st.label)+
    (item.gran?'／粒度: '+esc(item.gran):'')+
    (item.years?'／時点: '+esc(item.years):'')+'</div>';
}
function mapMsgHtml(text){
  return '<div class="r26-mapmsg"><div>'+esc(text)+'</div></div>';
}

function showItem(item,st){
  curItemN=item.n;
  curUnify=unifyOf(item);
  document.body.classList.add('r26-unify');
  r26Pairs=null;
  syncCtlHeadLabel();
  var ctlTitle=view.querySelector('#r26-ctlTitle'),
      ctlSub=view.querySelector('#r26-ctlSub'),
      controls=view.querySelector('#r26-controls'),
      legendEl=view.querySelector('#r26-legend'),
      srcEl=view.querySelector('#r26-src'),
      mapEl=view.querySelector('#r26map'),
      graphEl=view.querySelector('#r26graph'),
      tableEl=view.querySelector('#r26tablepane'),
      side=view.querySelector('#r26side');
  ctlTitle.textContent=st.label;
  ctlSub.textContent=(window.__R26_GROUP_LABEL__&&window.__R26_GROUP_LABEL__(st.label))||st.mid;
  srcEl.innerHTML='提供: '+esc(item.provider)+'<br>時点: '+esc(item.years)+
    '<br>粒度: '+esc(item.gran)+'<br>出典・注記は右パネルを確認してください。';
  legendEl.innerHTML='';
  mapEl.removeAttribute('data-r26-colored');mapEl.removeAttribute('data-r26-gray');
  r26Sel=null;
  controls.innerHTML='<div class="r26-meta">読み込み中…</div>';
  mapEl.innerHTML=mapMsgHtml('読み込み中…');
  graphEl.innerHTML='<div class="r26-meta">読み込み中…</div>';
  tableEl.innerHTML='<div class="r26-meta">読み込み中…</div>';
  side.innerHTML=sideHeadHtml(item,st)+warnHtml(item)+selDetailHtml('')+metaFullHtml(item);
  side.scrollTop=0;
  if(item.mode==='explain'||(!item.js&&!item.js4&&!item.displayJs)){
    if(window.GeoFocus)GeoFocus.setMother(null);
    var reason='このデータは表示用表がなく、説明のみ表示します。'+(item.modeReason||'');
    controls.innerHTML='<div class="r26-meta">表示用表がないため、指標選択はありません。</div>';
    mapEl.innerHTML=mapMsgHtml(reason);
    graphEl.innerHTML='<div class="r26-warn">'+esc(reason)+'</div>';
    tableEl.innerHTML='<div class="r26-warn">'+esc(reason)+'</div>';
    side.innerHTML=sideHeadHtml(item,st)+warnHtml(item)+
      '<div class="r26-warn">'+esc(reason)+'</div>'+metaFullHtml(item);
    setMode('map');
    return;
  }
  loadItemTables(item).then(function(tables){
    if(currentItemN!==item.n||!isOpen())return;
    if(!tables.length){
      controls.innerHTML='';
      mapEl.innerHTML=mapMsgHtml('表を読み込めませんでした。');
      graphEl.innerHTML='<div class="r26-warn">表を読み込めませんでした。</div>';
      tableEl.innerHTML='<div class="r26-warn">表を読み込めませんでした。</div>';
      side.innerHTML=sideHeadHtml(item,st)+warnHtml(item)+
        '<div class="r26-warn">表を読み込めませんでした。</div>'+metaFullHtml(item);
      return;
    }
    var infos=tables.map(detectTable);
    var bestI=-1,bestScore=-1;
    infos.forEach(function(info,i){
      if(info.codeCol==null)return;
      var score=info.codeDistinct*1000+info.numCols.length;
      var fn=String(tables[i].file||'');
      if(item.mode==='pref'&&/_pref/i.test(fn))score+=500000;
      if(item.mode==='muni'&&/(_muni|municipal)/i.test(fn))score+=500000;
      if(score>bestScore){bestScore=score;bestI=i;}
    });
    var state={ti:bestI>=0?bestI:0,year:null,cats:{},metric:null,col:null};
    function initState(){
      var info=infos[state.ti];
      if(info.codeCol!=null){var ds=defaultSlice(tables[state.ti],info,item.mode);state.year=ds.year;state.cats=ds.cats;}
      /* 線区と事業者全体が混ざる表は二重計上を避け線区を既定にする (traffic v1227t1) */
      var kubunCol=info.cols.indexOf('区分');
      if(kubunCol>=0&&(tables[state.ti].rows||[]).some(function(r){
        return String(r[kubunCol]).trim()==='線区';}))
        state.cats[kubunCol]='線区';
      state.metric=null;
      if(info.long){
        var mc={};
        (tables[state.ti].rows||[]).forEach(function(r){
          if(parseNum(r[info.long.valueCol])!=null){
            var mk=String(r[info.long.metricCol]).trim();mc[mk]=(mc[mk]||0)+1;}});
        state.metric=info.long.metrics.slice().sort(function(a,b){
          return (mc[b]||0)-(mc[a]||0);})[0];
      }
      state.col=info.long?info.long.valueCol:(info.numCols.length?info.numCols[0]:null);
    }
    initState();
    function draw(){
      var t=tables[state.ti],info=infos[state.ti];
      /* 左上操作パネル: 表・年度・区分・指標 */
      var h='';
      if(tables.length>1){
        h+='<label class="r26-field">年・表<select id="r26-table">'+tables.map(function(tt,i){
          return'<option value="'+i+'"'+(i===state.ti?' selected':'')+' title="'+esc(tt.file||'')+'">'+esc(tableLabel(tt,i,item))+
            '（'+(tt.rowcount!=null?tt.rowcount:(tt.rows||[]).length)+'行）</option>';}).join('')+'</select></label>';
      }
      if(info.years.length>1){
        h+='<label class="r26-field">年度<select id="r26-year">'+info.years.map(function(y){
          return'<option value="'+y+'"'+(String(state.year)===y?' selected':'')+'>'+y+'年</option>';}).join('')+'</select></label>';
      }else if(info.years.length===1){
        h+='<div class="r26-field">年度<div class="r26-meta">'+info.years[0]+'年（単年）</div></div>';
      }
      info.catCols.forEach(function(ci){
        var vals={};(t.rows||[]).forEach(function(r){vals[String(r[ci]==null?'':r[ci]).trim()]=1;});
        var keys=Object.keys(vals);if(keys.length<=1)return;
        h+='<label class="r26-field" title="'+esc(info.cols[ci])+'">'+esc(labelText(info.cols[ci]))+
          '<select data-r26cat="'+ci+'" title="'+esc(info.cols[ci])+'">'+
          '<option value=""'+(state.cats[ci]==null?' selected':'')+'>（すべて）</option>'+
          keys.map(function(v){
          return'<option value="'+esc(v)+'"'+(String(state.cats[ci])===v?' selected':'')+'>'+esc(v)+'</option>';}).join('')+'</select></label>';
      });
      if(info.years.length<=1){
        h+='<div class="r26-field">年次<span class="r26-fixedval">'+esc(curUnify.yearLabel)+'</span>'+
          '<span class="r26-fixednote">'+esc(curUnify.yearNote)+'</span></div>';
      }
      if(info.long){
        h+='<label class="r26-field">指標<select id="r26-metric">'+info.long.metrics.map(function(m){
          var lab=null;
          if(info.long.labelCol!=null){
            for(var i=0;i<(t.rows||[]).length;i++){
              if(String(t.rows[i][info.long.metricCol]).trim()===m&&String(t.rows[i][info.long.labelCol]).trim()){
                lab=String(t.rows[i][info.long.labelCol]).trim();break;}}
          }
          if(!lab)lab=labelText(m);
          return'<option value="'+esc(m)+'" title="'+esc(m)+'"'+(state.metric===m?' selected':'')+'>'+esc(lab)+'</option>';}).join('')+'</select></label>';
      }else if(info.numCols.length){
        h+='<label class="r26-field">指標<select id="r26-col">'+info.numCols.map(function(ci){
          return'<option value="'+ci+'" title="'+esc(info.cols[ci])+'"'+(state.col===ci?' selected':'')+'>'+
            esc(labelText(info.cols[ci]))+'</option>';}).join('')+'</select></label>';
      }
      h+='<div class="r26-field">表示単位<span class="r26-fixedval">'+esc(curUnify.unitModeLabel)+'</span>'+
        '<span class="r26-fixednote">'+esc(curUnify.unitModeNote)+'</span></div>';
      controls.innerHTML=h||'<div class="r26-meta">選択できる指標がありません。</div>';
      /* 値の抽出 */
      var rows=sliceRows(t,info,state.year,state.cats);
      var values={},names={},dup=false,unit='',secretCodes={};
      var secretCol=-1;
      info.cols.forEach(function(c,ci){if(SECRET_COL.test(c))secretCol=ci;});
      if(info.codeCol!=null&&state.col!=null){
        var rawVals={},rawNames={};
        rows.forEach(function(r){
          if(info.long&&String(r[info.long.metricCol]).trim()!==state.metric)return;
          var code=codeOf(info,r);if(!code)return;
          if(info.nameCol!=null&&r[info.nameCol])rawNames[code]=String(r[info.nameCol]);
          if(info.long&&info.long.unitCol!=null&&r[info.long.unitCol])unit=String(r[info.long.unitCol]);
          var v=parseNum(r[state.col]);
          if(v==null){
            var sv=secretCol>=0?String(r[secretCol]==null?'':r[secretCol]).trim():'';
            if(sv&&!/^(0|false|no|なし|-)$/i.test(sv))secretCodes[code]=1;
            return;
          }
          if(rawVals[code]!=null&&rawVals[code]!==v)dup=true;
          rawVals[code]=v;
        });
        /* 合計行(政令市本体・東京都区部)は、同じ市の行政区行がある場合だけ
           二重計上として母数から外す。行政区行が無い表では市単位の行として数える。 */
        Object.keys(rawVals).forEach(function(code){
          if(info.codeKind==='muni'&&TOTAL_CODES[code]){
            var pref4=code.slice(0,4),hasWard=false;
            Object.keys(rawVals).forEach(function(c2){
              if(c2!==code&&c2.slice(0,4)===pref4)hasWard=true;});
            if(hasWard)return;
          }
          values[code]=rawVals[code];
          if(rawNames[code])names[code]=rawNames[code];
        });
      }
      if(!unit){
        if(info.long&&state.metric)unit=labelOf(state.metric).unit;
        if(!unit&&state.col!=null)unit=labelOf(info.cols[state.col]).unit;
      }
      r26Pairs=Object.keys(values).map(function(k){return[k,values[k]];});
      /* facilityfix: 同一データセット内の表・年度・区分・指標・列切替でも、
         選択自治体の値・単位を新指標で引き直す（旧値の右パネル残留防止）。 */
      if(r26Sel){
        var selCode=r26Sel.code,selCity=selCode.slice(0,3)+'00';
        if(values[selCode]!=null){
          r26Sel.value=values[selCode];r26Sel.unit=unit;r26Sel.cityNote=false;
          if(names[selCode])r26Sel.name=names[selCode];
        }else if(TOTAL_CODES[selCity]&&values[selCity]!=null){
          r26Sel.value=values[selCity];r26Sel.unit=unit;r26Sel.cityNote=true;
        }else{
          r26Sel.value=null;r26Sel.unit=unit;r26Sel.cityNote=false;
        }
      }
      if(window.GeoFocus){
        GeoFocus.setMother(r26Pairs.length?
          {pairs:r26Pairs,unit:unit||curUnify.unit,fmt:fmt}:null);
        syncUnifyMotherBar();
      }
      r26Redraw=draw;
      var canMap=(item.mode==='muni'||item.mode==='pref')&&info.codeCol!=null&&state.col!=null&&!dup&&Object.keys(values).length>=5;
      var noMapReason='';
      if(item.mode==='table'&&item.modeReason)noMapReason=item.modeReason;
      else if(info.codeCol==null)
        noMapReason='自治体/都道府県コード列を判定できないため地図化しません（管轄・団体・地点・台帳等。按分で市区町村値を作りません）。表のみ表示します。';
      else if(dup)
        noMapReason='同じ地域コードに複数の値が残るため、この条件では地図化しません。区分の選択を変えてください。表のみ表示します。';
      else if(state.col==null)
        noMapReason='数値列を判定できないため表のみ表示します。';
      else if(!canMap)
        noMapReason='この条件では地図に載る値が少ないため、表のみ表示します（対象外・欠測を0で埋めていません）。';
      /* 指標ラベル (右パネルの選択自治体表示用) */
      var metricLabel='';
      if(info.long&&state.metric){
        var mlab=null;
        if(info.long.labelCol!=null){
          for(var mi=0;mi<(t.rows||[]).length;mi++){
            if(String(t.rows[mi][info.long.metricCol]).trim()===state.metric&&
               String(t.rows[mi][info.long.labelCol]).trim()){
              mlab=String(t.rows[mi][info.long.labelCol]).trim();break;}}
        }
        metricLabel=mlab||labelText(state.metric);
      }else if(state.col!=null){
        metricLabel=labelText(info.cols[state.col]);
      }
      if(state.year)metricLabel+='（'+state.year+'年）';
      /* 中央: 地図 / グラフ / 表 を表示切替で分ける。右パネルは選択自治体と出典・注記のみ */
      var tQuery='',tPage=0;
      function renderTable(){
        var filtered=tQuery?rows.filter(function(r){
          return r.some(function(c){return String(c==null?'':c).indexOf(tQuery)>=0;});
        }):rows;
        var per=200,pages=Math.max(1,Math.ceil(filtered.length/per));
        if(tPage>=pages)tPage=pages-1;
        var showRows=filtered.slice(tPage*per,tPage*per+per);
        tableEl.innerHTML='<h3 style="margin:4px 0 8px;font-size:15px;color:#f39c12">表（条件に合う'+
           filtered.length.toLocaleString('ja-JP')+'行'+
           (tQuery?'／検索「'+esc(tQuery)+'」／全'+rows.length.toLocaleString('ja-JP')+'行中':'')+
           (info.truncated?'／表示用JS打ち切りあり':'')+'）</h3>'+
           '<div class="r26-meta">数値は桁区切り'+(curUnify.dec!=null?'・小数第'+curUnify.dec+'位':'')+
           (unit?'・単位「'+esc(unit)+'」':'')+'。「…」は欠測・秘匿・対象外で0ではありません。'+
           '政令指定都市・東京都区部の合計行も原典行として含みます。見出しにカーソルを合わせると元の列名が出ます。</div>'+
           '<div class="r26-tsearch"><input id="r26-tq" type="search" placeholder="表の中を検索（自治体名など）" value="'+esc(tQuery)+'" aria-label="表の中を検索">'+
           '<button id="r26-tprev" type="button"'+(tPage<=0?' disabled':'')+'>前へ</button>'+
           '<span class="r26-meta">'+(tPage+1)+'／'+pages+'ページ</span>'+
           '<button id="r26-tnext" type="button"'+(tPage>=pages-1?' disabled':'')+'>次へ</button></div>'+
           '<div class="r26-tablewrap"><table><thead><tr>'+
           info.cols.map(function(c){
             var l=labelOf(c);
             return'<th title="'+esc(c)+'">'+esc(l.name)+
               (l.unit?'<br><span class="r26-unit">（'+esc(l.unit)+'）</span>':'')+'</th>';
           }).join('')+'</tr></thead><tbody>'+
           showRows.map(function(r){return'<tr>'+info.cols.map(function(_,i){
             var cell=r[i]==null?'':String(r[i]);
             if(info.numCols.indexOf(i)>=0){
               var nv=parseNum(cell);
               cell=(nv==null?'…':(curUnify.dec!=null?fmtDec(nv,curUnify.dec):fmtFull(nv)));
             }else if(cell.trim()===''){
               cell='…';
             }
             return'<td>'+esc(cell)+'</td>';}).join('')+'</tr>';}).join('')+
           '</tbody></table></div>';
        var tq=tableEl.querySelector('#r26-tq');
        if(tq){
          var tqTimer=null;
          tq.addEventListener('input',function(){
            clearTimeout(tqTimer);
            tqTimer=setTimeout(function(){
              tQuery=tq.value.trim();tPage=0;renderTable();
              var nq=tableEl.querySelector('#r26-tq');
              if(nq){nq.focus();try{nq.setSelectionRange(nq.value.length,nq.value.length);}catch(e){}}
            },250);
          });
        }
        var tp=tableEl.querySelector('#r26-tprev'),tn=tableEl.querySelector('#r26-tnext');
        if(tp)tp.addEventListener('click',function(){tPage--;renderTable();});
        if(tn)tn.addEventListener('click',function(){tPage++;renderTable();});
      }
      renderTable();
      function drawSide(){
        side.innerHTML=sideHeadHtml(item,st)+warnHtml(item)+
          (canMap?'':'<div class="r26-warn">'+esc(noMapReason)+'</div>')+
          selDetailHtml(metricLabel)+
          '<div class="r26-meta">'+esc(curUnify.excludeNote)+'<br>'+
            esc(curUnify.missingNote)+'<br>'+esc(curUnify.meanNote)+'</div>'+
          metaFullHtml(item);
      }
      drawSide();
      if(canMap){
        renderMap(mapEl,legendEl,info.codeKind==='muni'?'muni':'pref',values,names,unit,
          metricLabel,drawSide,secretCodes);
        renderRank(graphEl,values,names,unit);
      }else{
        mapEl.removeAttribute('data-r26-colored');mapEl.removeAttribute('data-r26-gray');
        mapEl.innerHTML=mapMsgHtml(noMapReason);
        /* 地図化できない表（線区・事業者等）でもグラフは出す (traffic v1227t1) */
        var gv={},gn={},gcount=0;
        if(state.col!=null){
          var labelCols=info.cols.map(function(c,i){return i;}).filter(function(i){
            return info.numCols.indexOf(i)<0&&i!==info.codeCol;});
          var opCol=info.cols.indexOf('事業者'),lnCol=info.cols.indexOf('線区');
          rows.forEach(function(r){
            var v=parseNum(r[state.col]);
          if(v==null){
            var sv=secretCol>=0?String(r[secretCol]==null?'':r[secretCol]).trim():'';
            if(sv&&!/^(0|false|no|なし|-)$/i.test(sv))secretCodes[code]=1;
            return;
          }
            var nm=(opCol>=0&&lnCol>=0)?(String(r[opCol]||'')+' '+String(r[lnCol]||'')):
              labelCols.slice(0,2).map(function(i){return String(r[i]==null?'':r[i]);})
                .filter(Boolean).join(' ');
            gv[gcount]=v;gn[gcount]=nm||('行'+(gcount+1));gcount++;
          });
        }
        if(gcount>=2){
          renderRank(graphEl,gv,gn,unit,true);
          graphEl.innerHTML='<div class="r26-warn">'+esc(noMapReason)+'</div>'+graphEl.innerHTML;
        }else{
          graphEl.innerHTML='<div class="r26-warn">'+esc(noMapReason)+'</div>';
        }
        legendEl.innerHTML='<div class="r26-legend"><span><i style="background:#262c33"></i>'+
          'データなし／対象外（0ではない）</span></div>'+
          (unit?'<div class="r26-meta">単位: '+esc(unit)+'</div>':'');
        if(r26Mode==='map')setMode('table');
      }
      var selT=controls.querySelector('#r26-table');
      if(selT)selT.addEventListener('change',function(){state.ti=+selT.value;initState();draw();});
      var selY=controls.querySelector('#r26-year');
      if(selY)selY.addEventListener('change',function(){state.year=selY.value;draw();});
      controls.querySelectorAll('[data-r26cat]').forEach(function(sel){
        sel.addEventListener('change',function(){
          var ci=sel.getAttribute('data-r26cat');
          if(sel.value==='')delete state.cats[ci];else state.cats[ci]=sel.value;
          draw();});});
      var selM=controls.querySelector('#r26-metric');
      if(selM)selM.addEventListener('change',function(){state.metric=selM.value;draw();});
      var selC=controls.querySelector('#r26-col');
      if(selC)selC.addEventListener('change',function(){state.col=+selC.value;draw();});
    }
    draw();
  }).catch(function(e){
    if(currentItemN!==item.n||!isOpen())return;
    controls.innerHTML='';
    legendEl.innerHTML='';
    mapEl.innerHTML=mapMsgHtml('読み込みに失敗しました: '+e.message);
    graphEl.innerHTML='<div class="r26-warn">読み込みに失敗しました: '+esc(e.message)+'</div>';
    tableEl.innerHTML='<div class="r26-warn">読み込みに失敗しました: '+esc(e.message)+'</div>';
    side.innerHTML=sideHeadHtml(item,st)+warnHtml(item)+
      '<div class="r26-warn">読み込みに失敗しました: '+esc(e.message)+'</div>'+metaFullHtml(item);
  });
}

function openSubtab(st,itemN){
  if(!st)return;
  if(!isOpen()){
    var subtabsEl0=document.getElementById('subtabs');
    prevActiveLink=subtabsEl0?subtabsEl0.querySelector('a[data-view].active'):null;
  }
  currentSubtab=st;
  if(window.__R26_ACTIVATE_MID_FOR__)window.__R26_ACTIVATE_MID_FOR__(st.label);
  openView();
  /* タブの選択状態: 小タブとして並べたものはそのタブを、既存小タブ分は
     元の小タブを選択状態のままにする */
  document.querySelectorAll('#subtabs a.r26-subtablink.active').forEach(function(a){
    a.classList.remove('active');});
  if(st.isNew){
    var link=document.querySelector('#subtabs a[data-r26-sub="'+st.label+'"]');
    document.querySelectorAll('#subtabs a[data-view].active').forEach(function(a){
      a.classList.remove('active');});
    if(link)link.classList.add('active');
  }
  setMode('map');
  var dataset=view.querySelector('#r26-dataset');
  var dsField=view.querySelector('#r26-datasetField');
  if(dsField)dsField.style.display=(st.items.length<=1)?'none':'';
  var backLabel=(page==='mesh.html')?'メッシュ・町丁':st.label;
  dataset.innerHTML=
    ((!st.isNew||page==='mesh.html')?
      '<option value="">'+esc(backLabel)+'</option>':'')+
    st.items.map(function(n){
      return'<option value="'+esc(n)+'">'+esc(P.items[n].name)+'</option>';
    }).join('');
  function pick(n){
    currentItemN=n;
    dataset.value=n;
    try{history.replaceState(null,'','#r26-'+encodeURIComponent(st.label)+'-'+encodeURIComponent(n));}catch(e){}
    ensureLabels().then(function(){
      if(currentSubtab===st&&currentItemN===n&&isOpen())showItem(P.items[n],st);
    });
  }
  dataset.onchange=function(){
    if(dataset.value===''){
      closeView();
      if(page!=='mesh.html'){
        if(window.__R26_BACK__&&window.__R26_BACK__(st.label))return;
        var back=Array.prototype.filter.call(
          document.querySelectorAll('#subtabs a[data-view]'),
          function(a){return a.textContent.trim()===st.label;})[0];
        if(back&&!back.classList.contains('active'))back.click();
      }
      return;
    }
    pick(dataset.value);
  };
  pick(st.items.indexOf(itemN)>=0?itemN:st.items[0]);
}

/* ---------- タブ登録 ---------- */
function subtabByLabel(label){
  for(var i=0;i<P.subtabs.length;i++)if(P.subtabs[i].label===label)return P.subtabs[i];
  return null;
}
var subtabsEl=document.getElementById('subtabs');
var midtabsEl=document.getElementById('midtabs');

if(page==='mesh.html'){
  /* meshはデータ選択方式: 既存の「データ」選択へ小タブごとのグループとして並べる */
  var dsSel=document.getElementById('dataset');
  if(dsSel){
    P.subtabs.forEach(function(st){
      var og=document.createElement('optgroup');
      og.label=st.label;
      st.items.forEach(function(n){
        var op=document.createElement('option');
        op.value='r26:'+st.label+':'+n;
        op.textContent=P.items[n].name;
        og.appendChild(op);
      });
      dsSel.appendChild(og);
    });
    dsSel.addEventListener('change',function(e){
      if(dsSel.value.indexOf('r26:')!==0)return;
      e.stopImmediatePropagation();
      var parts=dsSel.value.split(':'),num=parts.pop(),label=parts.slice(1).join(':');
      dsSel.value=dsSel.querySelector('option:not([value^="r26:"])').value;
      openSubtab(subtabByLabel(label),num);
    },true);
  }
}else if(subtabsEl){
  subtabsEl.addEventListener('click',function(e){
    var a=e.target&&e.target.closest?e.target.closest('a[data-view]'):null;
    if(a&&isOpen())closeView();
    setTimeout(syncCtlDataset,60);
    setTimeout(syncCtlDataset,420);
  });
  if(midtabsEl&&!REG.reorg[page]){
    midtabsEl.addEventListener('click',function(e){
      var a=e.target&&e.target.closest?e.target.closest('a'):null;
      if(a&&isOpen()&&(a.hasAttribute('data-mid')||(a.getAttribute('href')||'').charAt(0)==='#'))
        closeView();
    });
  }
  /* 既存小タブ分は、操作・凡例パネル内の「データ」選択に通常のデータとして並べる。
     先頭はその小タブ自体の表示、続けて各データ名。選択で表示が切り替わる。 */
  var ctlSyncing=false;
  function syncCtlDataset(){
    if(ctlSyncing||isOpen())return;
    var active=subtabsEl.querySelector('a[data-view].active');
    var activeLabel=(window.__R26_ACTIVE_LABEL__&&window.__R26_ACTIVE_LABEL__())||
      (active?active.textContent.trim():null);
    var st=activeLabel?subtabByLabel(activeLabel):null;
    if(st&&st.isNew)st=null;
    var host=document.getElementById('ctlPanelBody')||document.getElementById('bar');
    var row=document.querySelector('.r26-dsrow');
    if(!st||!host){if(row)row.remove();return;}
    if(row&&row.getAttribute('data-r26-for')===st.label&&host.contains(row))return;
    ctlSyncing=true;
    if(row)row.remove();
    row=document.createElement('span');
    row.className='ctl r26-dsrow';
    row.setAttribute('data-r26-for',st.label);
    var lab=document.createElement('span');
    lab.className='ctlLabel';lab.textContent='追加データ';
    var sel=document.createElement('select');
    sel.setAttribute('aria-label','追加データ（この表示の別データ）');
    var op0=document.createElement('option');
    op0.value='';op0.textContent=st.label;sel.appendChild(op0);
    st.items.forEach(function(n){
      var op=document.createElement('option');
      op.value=n;op.textContent=P.items[n].name;sel.appendChild(op);
    });
    sel.addEventListener('change',function(){
      if(sel.value)openSubtab(st,sel.value);
    });
    row.appendChild(lab);row.appendChild(sel);
    host.insertBefore(row,host.firstChild);
    ctlSyncing=false;
  }
  window.__R26_SYNC_CTL__=syncCtlDataset;
  setTimeout(syncCtlDataset,80);
  setTimeout(syncCtlDataset,500);
  setTimeout(syncCtlDataset,1500);
  if(midtabsEl)midtabsEl.addEventListener('click',function(){
    setTimeout(syncCtlDataset,80);setTimeout(syncCtlDataset,500);});
  if(window.MutationObserver){
    var ctlObsTimer=null;
    var ctlObs=new MutationObserver(function(){
      if(ctlSyncing||isOpen())return;
      if(document.querySelector('.r26-dsrow'))return;
      clearTimeout(ctlObsTimer);
      ctlObsTimer=setTimeout(syncCtlDataset,300);
    });
    var ctlHost0=document.getElementById('ctlPanelBody')||document.getElementById('bar');
    if(ctlHost0)ctlObs.observe(ctlHost0,{childList:true});
    else setTimeout(function(){
      var h=document.getElementById('ctlPanelBody')||document.getElementById('bar');
      if(h)ctlObs.observe(h,{childList:true});
      syncCtlDataset();
    },600);
  }
  /* 小タブリンク生成 (通常の小タブとして並べる) */
  var newLinks={};
  P.subtabs.filter(function(st){return st.isNew;}).forEach(function(st){
    var a=document.createElement('a');
    a.href='#r26-'+encodeURIComponent(st.label);
    a.className='r26-subtablink';a.textContent=st.label;
    a.setAttribute('data-r26-sub',st.label);
    a.addEventListener('click',function(e){
      e.preventDefault();
      openSubtab(st);
    });
    newLinks[st.label]=a;
  });
  var reorg=REG.reorg[page];
  if(reorg){
    /* 中タブ再編: 既存中タブを置き換え、小タブ表示を管理(1中タブ最大7小タブ) */
    if(!midtabsEl){
      midtabsEl=document.createElement('nav');midtabsEl.id='midtabs';
      midtabsEl.setAttribute('aria-label','中タブ');
      subtabsEl.parentNode.insertBefore(midtabsEl,subtabsEl);
    }
    var viewLinks={};
    subtabsEl.querySelectorAll('a[data-view]').forEach(function(a){viewLinks[a.getAttribute('data-view')]=a;});
    /* addon生成view等、後から増えるリンクにも対応するため表示切替時に再走査 */
    reorg.forEach(function(g){
      g[1].forEach(function(m){
        if(m['new']&&newLinks[m['new']])subtabsEl.appendChild(newLinks[m['new']]);
      });
    });
    midtabsEl.innerHTML='';
    var midLinks=reorg.map(function(g,gi){
      var a=document.createElement('a');a.href='#';a.textContent=g[0];
      a.setAttribute('data-r26-mid',g[0]);
      a.addEventListener('click',function(e){
        e.preventDefault();activateMid(gi,true);
      });
      midtabsEl.appendChild(a);
      return a;
    });
    function memberLink(m){
      if(m['new'])return newLinks[m['new']]||null;
      if(viewLinks[m.view])return viewLinks[m.view];
      var found=subtabsEl.querySelector('a[data-view="'+m.view+'"]');
      if(found)viewLinks[m.view]=found;
      return found;
    }
    function activateMid(gi,activateFirst){
      midLinks.forEach(function(a,i){a.classList.toggle('active',i===gi);});
      var show={};
      reorg[gi][1].forEach(function(m){var l=memberLink(m);if(l)show[l]=true;});
      subtabsEl.querySelectorAll('a').forEach(function(a){
        if(a.classList.contains('r26-subtablink')||a.hasAttribute('data-view'))
          a.style.display=show[a]?'':'none';
      });
      subtabsEl.querySelectorAll('[data-subgroup]').forEach(function(s){s.style.display='';});
      if(activateFirst){
        var first=null;
        for(var i=0;i<reorg[gi][1].length;i++){first=memberLink(reorg[gi][1][i]);if(first)break;}
        if(first)first.click();
      }
    }
    /* 初期中タブ: 現在activeな小タブを含む中タブ */
    var activeView=subtabsEl.querySelector('a[data-view].active');
    var initGi=0;
    if(activeView){
      reorg.forEach(function(g,gi){g[1].forEach(function(m){
        if(m.view===activeView.getAttribute('data-view'))initGi=gi;});});
    }
    /* addonの小タブ生成を待ってから初期表示をそろえる */
    setTimeout(function(){activateMid(initGi,false);},350);
    window.__R26_ACTIVATE_MID__=activateMid;
    window.__R26_ACTIVATE_MID_FOR__=function(label){
      for(var gi=0;gi<reorg.length;gi++)
        for(var i=0;i<reorg[gi][1].length;i++)
          if(reorg[gi][1][i]['new']===label){activateMid(gi,false);return;}
    };
  }else{
    /* 非再編: 方式Aは対応spanへ、方式Bは末尾へ追加し中タブで出し入れ */
    var midLabelToId={};
    if(midtabsEl)midtabsEl.querySelectorAll('a[data-mid]').forEach(function(a){
      midLabelToId[a.textContent.trim()]=a.getAttribute('data-mid');});
    Object.keys(newLinks).forEach(function(label){
      var st=subtabByLabel(label),a=newLinks[label];
      var midName=(REG.midAlias&&REG.midAlias[page+'|'+st.mid])||st.mid;
      var span=null;
      if(midLabelToId[midName])
        span=subtabsEl.querySelector('[data-mid="'+midLabelToId[midName]+'"]');
      if(!span&&page==='disaster.html')span=subtabsEl.querySelector('[data-subgroup="risk"]');
      if(span){span.appendChild(a);a.setAttribute('data-r26-span','1');}
      else{
        subtabsEl.appendChild(a);
        a.setAttribute('data-r26-midname',midName);
      }
    });
    /* 方式B(GROUPS生成中タブ): 中タブ名で小タブリンクを出し入れ */
    function syncNewLinks(){
      if(!midtabsEl)return;
      var active=midtabsEl.querySelector('a.active');
      var activeName=active?active.textContent.trim():null;
      Object.keys(newLinks).forEach(function(label){
        var a=newLinks[label];
        if(a.hasAttribute('data-r26-span'))return;
        var want=a.getAttribute('data-r26-midname');
        a.style.display=(!activeName||activeName===want)?'':'none';
      });
    }
    if(midtabsEl)midtabsEl.addEventListener('click',function(){setTimeout(syncNewLinks,0);});
    setTimeout(syncNewLinks,350);
  }
}

/* データについてドロワーへ追記 */
var drawer=document.getElementById('docsDrawer');
if(drawer){
  var sec=document.createElement('div');
  sec.innerHTML='<h3>このページのデータ（追加データ）</h3><p>小タブ: '+
    P.subtabs.map(function(st){return esc(st.label)+'（'+st.items.length+'件）';}).join('、')+
    '。既存の小タブ分は操作・凡例パネル内の「データ」選択から開けます。表示は既存ページと同じ構成（上タブ・左上操作パネル・中央は表示切替で地図／グラフ／表・右パネル）です。地図は市区町村／都道府県の境界に指標値を色分けし、自治体をクリックすると右パネルに名前と数値が出ます。表の見出しは日本語ラベル（元の列名は見出しのtitle）です。'+
    '秘匿は紫、欠測・対象外は灰色で0で埋めず、判定できないものは表のみ表示します。</p>';
  drawer.appendChild(sec);
}

/* ハッシュ直リンク #r26-小タブ名-番号
   ページ側初期化がエンジン実行前に未知ハッシュを既定ビューへ書き換えるページ
   (medical/region_map等)があるため、現在のハッシュに無ければ遷移元URL
   (PerformanceNavigationTiming.name、Chromeで元のハッシュが残る)から復元する。
   HTML側で window.__R26_HASH__ に退避されていればそれを優先する。 */
function openFromHash(hash){
  if(!hash||hash.indexOf('#r26-')!==0)return false;
  var raw;
  try{raw=decodeURIComponent(hash.slice(5));}catch(e){return false;}
  var parts=raw.split('-'),num=parts.pop(),label=parts.join('-');
  var st=subtabByLabel(label);
  if(st){openSubtab(st,num);return true;}
  st=subtabByLabel(raw);
  if(st){openSubtab(st);return true;}
  return false;
}
var initialHash=window.__R26_HASH__||location.hash;
if(!initialHash||initialHash.indexOf('#r26-')!==0){
  try{
    var nav=performance.getEntriesByType('navigation')[0];
    if(nav&&nav.name&&nav.name.indexOf('#r26-')>=0)
      initialHash=nav.name.slice(nav.name.indexOf('#r26-'));
  }catch(e){}
}
if(initialHash&&initialHash.indexOf('#r26-')===0)
  setTimeout(function(){openFromHash(initialHash);},400);
window.addEventListener('hashchange',function(){
  if(location.hash.indexOf('#r26-')===0)openFromHash(location.hash);
  else if(isOpen())closeView();
});
/* フォーカス変更で試作表示を再描画 (母数・色スケール・順位が連動する) */
document.addEventListener('geo-focus-change',function(){
  if(isOpen()&&r26Redraw)r26Redraw();
});
/* 既存geo_focus.jsの画像保存・共有は #main を撮影するが、このビュー表示中は #main が
   隠れているため空白になる。バーとボタンは既存のまま使い、撮影対象だけ
   #r26view に差し替える。 */
function captureUnifyPng(){
  return loadScript('html-to-image.js?v=20261221s1').then(function(){
    return window.htmlToImage.toPng(view,{pixelRatio:1,
      backgroundColor:document.documentElement.getAttribute('data-theme')==='light'?'#f4f6fa':'#0b1220'});
  });
}
function unifyFileName(){
  var d=new Date(),pad=function(n){return(n<10?'0':'')+n;};
  return 'geo_'+page.replace(/\.html$/,'')+'_'+(currentItemN||'r26')+'_'+d.getFullYear()+pad(d.getMonth()+1)+
    pad(d.getDate())+'_'+pad(d.getHours())+pad(d.getMinutes())+'.png';
}
function captureUnify(share,btn){
  if(btn)btn.disabled=true;
  captureUnifyPng().then(function(dataUrl){
    if(!share){
      var a=document.createElement('a');a.href=dataUrl;a.download=unifyFileName();
      document.body.appendChild(a);a.click();a.remove();return null;
    }
    return fetch(dataUrl).then(function(r){return r.blob();}).then(function(blob){
      var file=new File([blob],unifyFileName(),{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[file]}))
        return navigator.share({files:[file],title:document.title,
          text:document.title+'\n'+location.href});
      var a=document.createElement('a');a.href=dataUrl;a.download=unifyFileName();
      document.body.appendChild(a);a.click();a.remove();
      window.open('https://twitter.com/intent/tweet?text='+
        encodeURIComponent(document.title+'\n'+location.href),'_blank','noopener');
      alert('画像を保存しました。開いた投稿画面に保存した画像を添付してください。');
    });
  }).catch(function(e){
    if(e&&e.name!=='AbortError')alert('画像保存に失敗しました: '+e.message);
  }).then(function(){if(btn)btn.disabled=false;});
}
document.addEventListener('click',function(e){
  if(!isOpen())return;
  var b=e.target&&e.target.closest?e.target.closest('#gfSaveImg,#gfShareImg'):null;
  if(!b)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  captureUnify(b.id==='gfShareImg',b);
},true);
window.__R26_UNIFY_CAPTURE__=captureUnifyPng;
window.__R26_OPEN__=function(label,itemN){var st=subtabByLabel(label);if(st)openSubtab(st,itemN);};
window.__R26_CLOSE__=function(){closeView();};
window.__R26_IS_OPEN__=function(){return isOpen();};
window.__R26_CLOSE__=closeView;
})();
