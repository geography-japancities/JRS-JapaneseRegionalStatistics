// collect2000 v1220 / collect_rest v1221: 企業版ふるさと納税（2016〜2024年度）を
// 財政タブ「ふるさと納税」小タブへ指標として接続するアドオン。
// finance.html 本体への組み込みは既存の
// <script src="finance_collect2000_addon.js"></script> 1行のみ
// （finance_secondary2_addon.js の後、初期描画 draw() より前）。
// 方式は finance_secondary2_addon.js と同じ: ensureData をラップし、
// furusato データへ指標定義とフィールド配列（years と同順）を注入する。
// データ本体 finance_kigyou_furusato_data.js は furusato 小タブ初回表示時に遅延読込する。
// 個人版ふるさと納税とは別制度のため指標名に「企業版」を明記し、合算しない。
// 年度は2016〜2024年度のみ値を返し、他年度は null（0埋めしない）。
// 県表示は既存ふるさと納税指標と同じ「県内市区町村合計」（都道府県自身分は別指標）、
// 全国は市区町村合計＋都道府県自身分で公式総額と一致させる。
(function(){
'use strict';
var DATA=null, loading=null;
function load(){
  if(DATA) return Promise.resolve(DATA);
  if(loading) return loading;
  loading=new Promise(function(res,rej){
    var s=document.createElement('script');
    s.src='finance_kigyou_furusato_data.js?v=20261221';
    s.onload=function(){ DATA=window.FIN_KIGYOU_FURUSATO||null;
      if(DATA)res(DATA); else rej(new Error('finance_kigyou_furusato_data.js の形式が不正です')); };
    s.onerror=function(){ loading=null;
      rej(new Error('finance_kigyou_furusato_data.js が見つかりません（finance.html と同じフォルダに置いてください）')); };
    document.head.appendChild(s);
  });
  return loading;
}
var SRC='内閣府地方創生推進事務局「企業版ふるさと納税 寄附実績一覧」平成28年度〜令和6年度（2016〜2024年度）PDF9本を団体単位に合算。';
var SCOPE='県表示は県内市区町村合計（都道府県自身への寄附は含まない。都道府県自身分は別指標）、'
 +'全国は市区町村合計＋都道府県自身分で公式総額と一致する。政令指定都市は市単位の値を区に表示する。'
 +'行なし・値なしは当該年度に一覧掲載の認定計画がないことを示し、寄附0の計画が掲載された団体は寄附額0で収録する。'
 +'個人版ふるさと納税とは別制度で合算しない。';
var METRICS=[
 {key:'kigyou_amt',label:'企業版ふるさと納税 寄附額（市区町村別）',unit:'円',dec:0,tag:1,num:'kigyou_amt',mult:1,
  group:'企業版ふるさと納税',subgroup:'市区町村別（2016〜2024年度）',better:'na',
  def:SRC+'企業から地方公共団体への寄附額（1次）。2016〜2024年度のみ収録で他年度は欠測（0ではない）。'
   +'寄附額は全年度で公式公表値（百万円単位）と一致（2024年度は一覧PDF合計行63,140,088,547円と完全一致）。'+SCOPE},
 {key:'kigyou_jigyou',label:'企業版ふるさと納税 事業費（認定計画、市区町村別）',unit:'円',dec:0,tag:1,num:'kigyou_jigyou',mult:1,
  group:'企業版ふるさと納税',subgroup:'市区町村別（2016〜2024年度）',better:'na',
  def:SRC+'認定地域再生計画の事業費（1次）で、寄附で賄われる部分ではない。2016〜2024年度のみ収録。'+SCOPE},
 {key:'kigyou_plans',label:'企業版ふるさと納税 認定計画数（一覧掲載分）',unit:'件',dec:0,tag:1,num:'kigyou_plans',mult:1,
  group:'企業版ふるさと納税',subgroup:'市区町村別（2016〜2024年度）',better:'na',
  def:SRC+'当該年度の一覧に掲載された認定計画の数（1次）。寄附0の計画も数えるため、寄附活用団体数とは一致しない。'
   +'2016〜2024年度のみ収録。'+SCOPE},
 {key:'kigyou_ratio',label:'企業版ふるさと納税 寄附額/事業費［2次］',unit:'%',dec:2,tag:2,
  num:'kigyou_amt',den:'kigyou_jigyou',mult:100,
  group:'企業版ふるさと納税',subgroup:'市区町村別（2016〜2024年度）',better:'na',
  def:'寄附額÷事業費×100（2次）。事業費が大きい計画では小さく出るため「活用度」として読まないこと。'
   +'事業費0の団体・年は欠測。県・全国は分子・分母の合計から再計算した値。2016〜2024年度のみ収録。'},
 {key:'kigyou_jinzai',label:'企業版ふるさと納税 人材派遣型活用（○=1、県表示は県内活用団体数）',unit:'',dec:0,tag:1,
  num:'kigyou_jinzai',mult:1,
  group:'企業版ふるさと納税',subgroup:'市区町村別（2016〜2024年度）',better:'na',
  def:SRC+'人材派遣型活用欄の印（1次）。一覧PDFに同欄がある2023・2024年度のみ収録で、他年度は欠測（0ではない。'
   +'人材派遣型の創設は2020年10月だが2020〜2022年度の一覧に団体別の印はない）。'
   +'市区町村は活用あり=1・一覧掲載ありで印なし=0、一覧掲載なしは欠測。'
   +'県表示は県内市区町村の活用団体数、全国は都道府県自身分を含む公式活用団体数（2023年度98・2024年度116）と一致する。'},
 {key:'kigyou_pref_amt',label:'企業版ふるさと納税 寄附額（都道府県自身分）',unit:'円',dec:0,tag:1,
  num:'kigyou_pref_amt',mult:1,
  group:'企業版ふるさと納税',subgroup:'都道府県自身分',better:'na',
  def:SRC+'都道府県自身への寄附額（1次）。市区町村への配分・按分はしていないため市区町村表示では欠測で、'
   +'都道府県表示・県パネルで読む。全国は都道府県自身分の合計。東京都は制度対象外のため値なし。2016〜2024年度のみ収録。'},
 {key:'kigyou_pref_jinzai',label:'企業版ふるさと納税 人材派遣型活用（都道府県自身分、○=1）',unit:'',dec:0,tag:1,
  num:'kigyou_pref_jinzai',mult:1,
  group:'企業版ふるさと納税',subgroup:'都道府県自身分',better:'na',
  def:SRC+'都道府県自身の人材派遣型活用の印（1次、活用あり=1・一覧掲載ありで印なし=0）。'
   +'2023・2024年度のみ収録。市区町村表示では欠測で、都道府県表示・県パネルで読む。全国は活用した都道府県数。'}
];
var NOTES=SRC
 +'寄附額は企業から地方公共団体への寄附額、事業費は認定地域再生計画の事業費（寄附で賄われる部分ではない）。'
 +'寄附額/事業費は2次指標で、事業費が大きい計画では小さく出るため「活用度」として読まないこと。'
 +SCOPE
 +'公式総数突合: 寄附額は全年度で公式公表値（百万円単位）と一致（2024年度は一覧PDF合計行63,140,088,547円と完全一致）。'
 +'寄附活用団体数（寄附額>0の団体）は2017〜2024年度で公式と一致し、累計も2018年度以降一致する。'
 +'2016年度のみ一覧集計119団体に対し公式概要118団体で、差は瀬戸内町（奄美市と同名の計画'
 +'「世界自然遺産登録を見据えた観光受入体制構築プロジェクト」で寄附500,000円）の公式側の数え漏れと特定した'
 +'（金額・鹿児島県計30,632千円・累計の推移はいずれも瀬戸内町を含む側と一致）。値は一覧通りに保持する。'
 +'人材派遣型活用は2023年度98団体・2024年度116団体で公式と一致する（2020〜2022年度は団体別公表が一覧にないため未収録）。'
 +'［collect2000 v1220 / collect_rest v1221］';

function value(code,year,idx){
  if(!DATA) return null;
  var y=String(year);
  var rec=(DATA.rows[code]||{})[y] || (code.length===2 ? (DATA.prefRows[code]||{})[y] : null);
  if(!rec) return null;
  var v=rec[idx];
  return (v==null||isNaN(v))?null:Number(v);
}
window.FIN_KIGYOU_ADDON={load:load,metrics:METRICS,notes:NOTES,value:value,
  years:['2016','2017','2018','2019','2020','2021','2022','2023','2024'],
  source:'内閣府地方創生推進事務局 企業版ふるさと納税ポータル https://www.chisou.go.jp/tiiki/tiikisaisei/kigyou_furusato.html'};

// ---- 本体接続（finance_secondary2_addon.js と同じ注入方式） ----
if(typeof TABS==='undefined'||typeof ensureData!=='function')return;
var FIELDS=['kigyou_amt','kigyou_jigyou','kigyou_plans','kigyou_jinzai',
            'kigyou_pref_amt','kigyou_pref_jinzai'];
function inject(data){
  if(!data||data._kigyouMerged||!DATA)return data;
  data._kigyouMerged=1;
  var n=data.years.length;
  var yiOf={}; data.years.forEach(function(y,i){yiOf[String(y)]=i;});
  function blank(){return new Array(n).fill(null);}
  function put(e,recs){ // recs: {年度:[寄附額,事業費,計画数,比率,人材派遣型]}
    e.f=e.f||{};
    var amt=blank(),jig=blank(),pln=blank(),jin=blank();
    Object.keys(recs||{}).forEach(function(y){
      var yi=yiOf[y]; if(yi===undefined)return;
      var r=recs[y];
      amt[yi]=r[0]; jig[yi]=r[1]; pln[yi]=r[2]; jin[yi]=(r.length>4?r[4]:null);
    });
    e.f.kigyou_amt=amt; e.f.kigyou_jigyou=jig; e.f.kigyou_plans=pln; e.f.kigyou_jinzai=jin;
    e.f.kigyou_pref_amt=blank(); e.f.kigyou_pref_jinzai=blank();
  }
  Object.keys(data.muni||{}).forEach(function(c){put(data.muni[c],DATA.rows[c]);});
  Object.keys(data.cityAgg||{}).forEach(function(c){put(data.cityAgg[c],DATA.rows[c]);});
  // 県: 県内市区町村合計（掲載なし団体は0として合計。年度範囲外はnull）
  // 全国: 市区町村合計＋都道府県自身分（公式総額と一致）
  function sums(codes,store){
    var out={};
    DATA.years.forEach(function(y){
      var s=[0,0,0,0],found=false;
      codes.forEach(function(c){
        var r=(store[c]||{})[y]; if(!r)return; found=true;
        s[0]+=r[0]; s[1]+=r[1]; s[2]+=r[2]; if(r.length>4&&r[4])s[3]+=r[4];
      });
      out[y]=[s[0],s[1],s[2],null,
              (y==='2023'||y==='2024')?s[3]:null];
      if(!found&&y!=='2023'&&y!=='2024'){/* 掲載なし県も合計0として保持 */}
    });
    return out;
  }
  var rowCodes=Object.keys(DATA.rows), prefCodes=Object.keys(DATA.prefRows);
  Object.keys(data.pref||{}).forEach(function(pc){
    var e=data.pref[pc];
    put(e,sums(rowCodes.filter(function(c){return c.slice(0,2)===pc;}),DATA.rows));
    var own=DATA.prefRows[pc]||{};
    DATA.years.forEach(function(y){
      var yi=yiOf[y],r=own[y];
      e.f.kigyou_pref_amt[yi]=(pc==='13')?null:(r?r[0]:0); // 東京都は制度対象外
      e.f.kigyou_pref_jinzai[yi]=(pc==='13')?null:((y==='2023'||y==='2024')?(r&&r.length>4?r[4]:0):null);
    });
  });
  if(data.national){
    var nat=sums(rowCodes,DATA.rows), ownAll=sums(prefCodes,DATA.prefRows);
    DATA.years.forEach(function(y){
      nat[y][0]+=ownAll[y][0]; nat[y][1]+=ownAll[y][1]; nat[y][2]+=ownAll[y][2];
      if(nat[y][4]!==null)nat[y][4]+=ownAll[y][4];
    });
    put(data.national,nat);
    DATA.years.forEach(function(y){
      var yi=yiOf[y];
      data.national.f.kigyou_pref_amt[yi]=ownAll[y][0];
      data.national.f.kigyou_pref_jinzai[yi]=ownAll[y][4];
    });
  }
  data.fields=data.fields||[];
  FIELDS.forEach(function(f){if(data.fields.indexOf(f)<0)data.fields.push(f);});
  var seen={}; data.metrics.forEach(function(m){seen[m.key]=1;});
  METRICS.forEach(function(m){if(!seen[m.key]){data.metrics.push(m);seen[m.key]=1;}});
  return data;
}
var origEnsure=ensureData;
ensureData=function(tab){
  var p=origEnsure(tab);
  if(tab!=='furusato')return p;
  return Promise.all([p,load()]).then(function(r){return inject(r[0]);});
};
var drawer=document.getElementById('docsDrawer');
if(drawer&&!document.getElementById('financeKigyouDocs')){
  var sec=document.createElement('div');sec.id='financeKigyouDocs';
  sec.innerHTML='<h3>企業版ふるさと納税（市区町村別、2016〜2024年度）</h3><dl>'
   +'<dt>置き場所</dt><dd>ふるさと納税小タブへ指標7件を追加した（新規小タブは作っていない）。'
   +'指標セレクタでは「企業版ふるさと納税 ／ 市区町村別（2016〜2024年度）」に寄附額・事業費（認定計画）・'
   +'認定計画数（一覧掲載分）・寄附額/事業費［2次］・人材派遣型活用、「企業版ふるさと納税 ／ 都道府県自身分」に'
   +'寄附額と人材派遣型活用がまとまる。既存の「企業版ふるさと納税（都道府県別）」3指標（2023・2024年度の'
   +'都道府県別表）はそのまま残し、本追加の市区町村別とは合算しない。個人版ふるさと納税とも別制度で合算しない。</dd>'
   +'<dt>出典・定義</dt><dd>'+NOTES+'</dd>'
   +'<dt>県・全国の範囲</dt><dd>市区町村別指標の県表示は県内市区町村合計（掲載なし団体は0として合計し、'
   +'都道府県自身への寄附は含まない）、全国は市区町村合計＋都道府県自身分で公式総額と一致する。'
   +'比率は分子・分母の合計から再計算した値で単純平均ではない。都道府県自身分は市区町村へ配分・按分せず、'
   +'別指標として都道府県表示・県パネルでのみ読む。東京都は制度対象外（不交付団体）のため都道府県自身分は値なし。</dd>'
   +'<dt>色の向き</dt><dd>いずれも優劣が一概に言えない指標のため、既存指標と同じ分位数スケールで明るい＝大きい。'
   +'人材派遣型活用は市区町村では○=1・印なし=0の2値で、活用団体が明るく出る。'
   +'一覧掲載のない団体・年度範囲外は欠測色で、0とは区別する。</dd>'
   +'</dl>';
  drawer.appendChild(sec);
}
})();
