// collect2000 v1220: 企業版ふるさと納税（2016〜2024年度）を財政タブへ追加するアドオン
// 本体 finance.html の furusato 小タブ（個人版ふるさと納税）とは別制度のため、
// 指標名に「企業版」を明記し、年度は2016〜2024年度のみ値を返し他年度は null（0埋めしない）。
// 使い方: finance.html で finance_secondary2_addon.js の後に本ファイルを読み込む。
// データ本体 finance_kigyou_furusato_data.js は初回参照時に遅延読込する。
(function(){
'use strict';
var DATA=null, loading=null;
function load(){
  if(DATA) return Promise.resolve(DATA);
  if(loading) return loading;
  loading=new Promise(function(res,rej){
    var s=document.createElement('script');
    s.src='finance_kigyou_furusato_data.js?v=20261220';
    s.onload=function(){ DATA=window.FIN_KIGYOU_FURUSATO||null; res(DATA); };
    s.onerror=function(){ loading=null; rej(new Error('finance_kigyou_furusato_data.js が見つかりません（HTMLと同じフォルダに置いてください）')); };
    document.head.appendChild(s);
  });
  return loading;
}
// 指標定義（本体の metrics 形式に合わせて注入側で利用）
var METRICS=[
 {key:'kigyou_kifu', label:'企業版ふるさと納税 寄附額', unit:'円', dec:0, tag:1, estimate:false, idx:0},
 {key:'kigyou_jigyou', label:'企業版ふるさと納税 事業費（認定計画）', unit:'円', dec:0, tag:1, estimate:false, idx:1},
 {key:'kigyou_plans', label:'企業版ふるさと納税 認定計画数（一覧掲載分）', unit:'件', dec:0, tag:1, estimate:false, idx:2},
 {key:'kigyou_ratio', label:'企業版ふるさと納税 寄附額/事業費［2次］', unit:'%', dec:2, tag:2, estimate:false, idx:3}
];
var NOTES='内閣府地方創生推進事務局「企業版ふるさと納税 寄附実績一覧」平成28年度〜令和6年度（2016〜2024年度）PDF9本を団体単位に合算。'
 +'寄附額は企業から地方公共団体への寄附額、事業費は認定地域再生計画の事業費（寄附で賄われる部分ではない）。'
 +'寄附額/事業費は2次指標で、事業費が大きい計画では小さく出るため「活用度」として読まないこと。'
 +'行なし・値なしは当該年度に一覧掲載の認定計画がないことを示し、寄附0の計画が掲載された団体は寄附額0で収録する。'
 +'都道府県自身への寄附は prefRows に分離し市区町村へ按分しない。政令指定都市は市コード格納（行政区は市値同色）。'
 +'公式総数突合: 寄附額は全年度で公式公表値（百万円単位）と一致（2024年度は一覧PDF合計行63,140,088,547円と完全一致）。'
 +'活用団体数は2016年度のみ一覧集計119団体に対し公式118団体で1団体の差があり、原因は未特定（金額は一致）。他年度は一致。'
 +'人材派遣型活用（2024年度116団体）は未収録。個人版ふるさと納税とは別制度で合算しないこと。［collect2000 v1220］';
function value(code, year, idx){
  if(!DATA) return null;
  var y=String(year);
  var rec=(DATA.rows[code]||{})[y] || (code.length===2 ? (DATA.prefRows[code]||{})[y] : null);
  if(!rec) return null;
  var v=rec[idx];
  return (v==null||isNaN(v))?null:Number(v);
}
window.FIN_KIGYOU_ADDON={load:load, metrics:METRICS, notes:NOTES, value:value,
  years:['2016','2017','2018','2019','2020','2021','2022','2023','2024'],
  source:'内閣府地方創生推進事務局 企業版ふるさと納税ポータル https://www.chisou.go.jp/tiiki/tiikisaisei/kigyou_furusato.html'};
})();
