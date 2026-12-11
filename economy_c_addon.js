// C群（経済センサス系・対象地域限定・分類詳細）アドオン
// economy.html 本体への組み込みは <script src="economy_c_addon.js"></script> の1行のみ。
// 小タブ登録・リンク追加・ドロワー追記はこのファイルで完結する（D群との競合回避）。
(function(){
 var T=[
  ['cestab','事業所詳細（都道府県・大都市）','economy_c_cestab_data.js','ECONOMY_C_ESTAB'],
  ['cent','企業詳細（都道府県・大都市）','economy_c_cent_data.js','ECONOMY_C_ENT'],
  ['cserv','サービス・医療等詳細（都道府県）','economy_c_cserv_data.js','ECONOMY_C_SERV'],
  ['ccomm','商業詳細（都道府県・政令市）','economy_c_ccomm_data.js','ECONOMY_C_COMM'],
  ['cmfg','製造業詳細（都道府県・政令市）','economy_c_cmfg_data.js','ECONOMY_C_MFG'],
  ['cfact','工場立地詳細（都道府県）','economy_c_cfact_data.js','ECONOMY_C_FACT']
 ];
 if(typeof TABS==='undefined')return;
 var nav=document.querySelector('#subtabs span')||document.getElementById('subtabs');
 T.forEach(function(t){
  TABS[t[0]]={label:t[1],file:t[2],varName:t[3],prefOnly:true};
  if(nav&&!nav.querySelector('a[data-view="'+t[0]+'"]')){
   var a=document.createElement('a');
   a.href='#economy-'+t[0];a.dataset.view=t[0];a.textContent=t[1];
   a.addEventListener('click',function(e){e.preventDefault();setTab(t[0]);});
   nav.appendChild(a);
  }
 });
 var drawer=document.getElementById('docsDrawer');
 if(drawer&&!document.getElementById('cGroupDocs')){
  var sec=document.createElement('div');sec.id='cGroupDocs';
  sec.innerHTML='<h3>経済センサス系 詳細分類（対象地域限定・C群）</h3><dl>'
   +'<dt>対象範囲</dt><dd>事業所詳細・企業詳細・サービス・医療等詳細・商業詳細・製造業詳細・工場立地詳細の6小タブは、市区町村編がなく都道府県・大都市（政令指定都市＋東京都特別区部）・県庁所在市・人口30万以上市・東京特別区・政令指定都市等に限定される表のみを収録する。都道府県表示が基本で、大都市等は市単位の値（政令市の区にも同じ市単位値を表示し、区別内訳ではない）。対象外の市区町村は0で埋めず無色＋「対象外」表示。</dd>'
   +'<dt>出典</dt><dd>経済センサス‐活動調査2012・2016・2021年／基礎調査2009・2014・2019・2024年（総務省統計局、e-Stat）、商業統計調査1999・2002・2004・2007・2014年および二次加工統計表（業態別・流通経路別・立地環境特性別）、工業統計調査2002〜2014年各編（産業編・品目編・用地用水編・工業地区編）・2017〜2020年地域別／品目別統計表、工場立地動向調査2003〜2025年（経済産業省）。各指標の定義欄に表ファミリーと出典を明記。</dd>'
   +'<dt>分類の粗粒化</dt><dd>中分類・小分類・細分類×経営組織・従業者規模・従業上の地位等のクロス表は、表示用に主要分類へ粗粒化して収録した（優先度高の表から順に、ファミリーごとに上限件数まで）。全分類の原数値は原典表を参照。公表値はそのまま表示する1次データで、単位換算も行っていない（金額は原典単位のまま。指標の単位欄参照）。</dd>'
   +'<dt>秘匿・欠測</dt><dd>秘匿（…・x・X）と該当なし（-）は欠測とし0で埋めない。ネットワーク型産業の売上は原典で秘匿される。2024年基礎調査は雇用者のいない個人経営を対象外とするため他年と水準が接続しない。2019年基礎調査は新規把握事業所のみ。商業統計2014年は有効回答ベースで2007年以前（全数）と水準が接続しない。工場立地の移転・本社所在地マトリクスは秘匿が多く単年では薄い。</dd>'
   +'<dt>除外</dt><dd>実物確認で全国のみだった表（卸売・小売企業等集計2016・2021年、立地環境特性編第1表2021年）は対象地域限定表として成立しないため収録していない（除外確定）。大都市圏・工業地区等の自治体ポリゴンと一致しない圏域単位の値は、都道府県・大都市の値がある表ではそちらを収録し、圏域値そのものは地図表示していない。都道府県内ブロック別表（2009年）はブロック値を都道府県単位に合計した2次値として収録し、指標に2次タグを付けた。</dd>'
   +'</dl>';
  drawer.appendChild(sec);
 }
 // ハッシュ直リンク対応
 if(location.hash){
  var v=location.hash.replace('#economy-','');
  if(TABS[v]&&typeof curTab!=='undefined'&&curTab!==v){
   document.querySelectorAll('#subtabs a').forEach(function(a){a.classList.toggle('active',a.dataset.view===v);});
   setTab(v);
  }
 }
})();
