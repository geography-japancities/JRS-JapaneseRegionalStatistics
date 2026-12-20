// 財政ページ 新規2次指標アドオン（2026-12-14追加）
// finance.html 本体への組み込みは <script src="finance_secondary2_addon.js"></script> の1行のみ
// （初期描画 draw() より前、ensureData 定義後の位置に置く）。
// 提案書 work/secondary_indicators_proposal_20261214.md「2.7 finance.html」の
// 優先度「高」「中」の候補を、既存小タブ（決算／財政指標／ふるさと納税／都道府県財政）へ
// 指標として追加する。大都市財政・公営企業・職員給与タブには追加しない。
// 単純な比で表せないもの（義務的経費等の合算、純債務の差分、募集費用控除後受入額、
// ポータルサイト支払合計）は材料フィールドから派生フィールドを各エントリの f に
// years と同順の配列で注入し、それを num にする。材料欠測・分母ゼロは null（0埋めしない）。
// 県・全国は分子・分母の合計から再計算できる形にする（派生フィールドを pref / national
// エントリにも入れる）。財政比率の県・全国が原典単純平均である既存注記とは別で、
// 本アドオンの比率は合計からの再計算である旨を各指標の def とドロワーに明記する。
(function(){
 if(typeof TABS==='undefined'||typeof ensureData!=='function')return;
 var SUB='新規2次指標（2026-12-14追加）';
 function M(key,label,unit,dec,num,den,mult,group,better,def){
  var m={key:key,label:label,unit:unit,dec:dec,tag:2,num:num,mult:mult,
   group:group,subgroup:SUB,better:better||'na',def:def};
  if(den)m.den=den;
  return m;
 }
 var YRS='2008〜2024年度。';
 var PREFNAT='県・全国は分子・分母の合計から再計算した値で、財政比率の県・全国が市区町村比率の単純平均である既存注記とは異なる。';
 var PERCAP='分母は住民基本台帳登載人口（決算状況調「概況」、時点は年度により異なる）。人口規模の小さい団体で跳ねる。政令指定都市は市単位の値を区に表示する。'+PREFNAT;
 var HYOJUN0='標準財政規模が0または欠測の団体・年（東京都特別区等）は欠測。'+PREFNAT;
 var FUNDNOTE='積立金には特定目的基金を含み、全額が償還財源ではない。負値（基金超過）がありうる。';

 var SPECS={
  kessan:{
   derived:[
    {field:'sec2_gimuteki_exp',calc:function(get){
      var a=get('nat_jinken'),b=get('nat_fujo'),c=get('nat_kosai');
      return (a===null||b===null||c===null)?null:a+b+c;}},
    {field:'sec2_toshiteki_exp',calc:function(get){
      var a=get('nat_kensetsu'),b=get('nat_saigai');
      return (a===null||b===null)?null:a+b;}}
   ],
   metrics:[
    M('gimuteki_ratio','義務的経費割合','%',1,'sec2_gimuteki_exp','exp_total',100,'歳出（性質別）','low',
      '（人件費＋扶助費＋公債費）÷歳出総額×100（2次、性質別分類）。公債費は性質別公債費を用いる（目的別公債費と混同しない）。財政の硬直性を見る標準指標。'+YRS+PREFNAT),
    M('toshiteki_ratio','投資的経費割合','%',1,'sec2_toshiteki_exp','exp_total',100,'歳出（性質別）','na',
      '（普通建設事業費＋災害復旧事業費）÷歳出総額×100（2次、性質別分類）。投資余力の目安。'+YRS+PREFNAT),
    M('exp_minsei_per_capita','住民1人当たり民生費','円',0,'exp_minsei','pop_juki',1000,'歳出（目的別）','na',
      '民生費（目的別）÷住民基本台帳登載人口（円、2次）。'+YRS+PERCAP),
    M('exp_kyoiku_per_capita','住民1人当たり教育費','円',0,'exp_kyoiku','pop_juki',1000,'歳出（目的別）','na',
      '教育費（目的別）÷住民基本台帳登載人口（円、2次）。'+YRS+PERCAP),
    M('exp_doboku_per_capita','住民1人当たり土木費','円',0,'exp_doboku','pop_juki',1000,'歳出（目的別）','na',
      '土木費（目的別）÷住民基本台帳登載人口（円、2次）。'+YRS+PERCAP),
    M('nat_jinken_per_capita','住民1人当たり人件費','円',0,'nat_jinken','pop_juki',1000,'歳出（性質別）','na',
      '人件費（性質別）÷住民基本台帳登載人口（円、2次）。'+YRS+PERCAP),
    M('nat_fujo_per_capita','住民1人当たり扶助費','円',0,'nat_fujo','pop_juki',1000,'歳出（性質別）','na',
      '扶助費（性質別）÷住民基本台帳登載人口（円、2次）。'+YRS+PERCAP),
    M('nat_kensetsu_per_capita','住民1人当たり普通建設事業費','円',0,'nat_kensetsu','pop_juki',1000,'歳出（性質別）','na',
      '普通建設事業費（性質別）÷住民基本台帳登載人口（円、2次）。単年度の事業実施で大きく振れる。'+YRS+PERCAP),
    M('tax_fixed_tax_ratio','固定資産税の地方税比','%',1,'tax_fixed','tax',100,'歳入','na',
      '固定資産税÷地方税×100（2次）。地方税には市町村たばこ税・軽自動車税・都市計画税等の他税目も含まれるため、3税目の合計は100%にならない。都市計画税等は対象団体のみ課税のため、税目構成の比較では課税範囲の違いに注意。'+YRS+PREFNAT),
    M('tax_personal_tax_ratio','市町村民税（個人分）の地方税比','%',1,'tax_personal','tax',100,'歳入','na',
      '市町村民税（個人分、いわゆる個人住民税の市町村分）÷地方税×100（2次）。地方税には他税目も含まれるため、3税目の合計は100%にならない。都市計画税等は対象団体のみ課税のため、税目構成の比較では課税範囲の違いに注意。'+YRS+PREFNAT),
    M('tax_corp_tax_ratio','市町村民税（法人分）の地方税比','%',1,'tax_corp','tax',100,'歳入','na',
      '市町村民税（法人分、いわゆる法人住民税の市町村分）÷地方税×100（2次）。景気感応度が高い税目。地方税には他税目も含まれるため、3税目の合計は100%にならない。都市計画税等は対象団体のみ課税のため、税目構成の比較では課税範囲の違いに注意。'+YRS+PREFNAT)
   ]
  },
  shihyo:{
   derived:[
    {field:'sec2_net_debt',calc:function(get){
      var a=get('sai_zandaka'),b=get('tsumitate_zandaka');
      return (a===null||b===null)?null:a-b;}}
   ],
   metrics:[
    M('net_debt','純債務（地方債現在高−積立金現在高）','億円',1,'sec2_net_debt',null,0.00001,'基金・地方債（ストック）','na',
      '地方債現在高−積立金現在高（億円、2次、年度末）。基金を差し引いた実質的な債務負担の目安。'+FUNDNOTE+YRS+'県・全国は県内市区町村合計・全国計の両現在高の差額。'),
    M('net_debt_ratio','純債務の標準財政規模比','%',1,'sec2_net_debt','hyojun_zaisei',100,'基金・地方債（ストック）','low',
      '純債務（地方債現在高−積立金現在高）÷標準財政規模×100（2次）。'+FUNDNOTE+YRS+HYOJUN0),
    M('net_debt_per_capita','住民1人当たり純債務','円',0,'sec2_net_debt','pop_juki',1000,'基金・地方債（ストック）','low',
      '純債務（地方債現在高−積立金現在高）÷住民基本台帳登載人口（円、2次）。'+FUNDNOTE+YRS+PERCAP),
    M('kikin_chousei_ratio','財政調整基金現在高の標準財政規模比','%',1,'kikin_chousei','hyojun_zaisei',100,'基金・地方債（ストック）','high',
      '財政調整基金現在高÷標準財政規模×100（2次）。取り崩し可能な留保財源の厚み。'+YRS+HYOJUN0),
    M('kikin_chousei_share','財政調整基金の積立金比','%',1,'kikin_chousei','tsumitate_zandaka',100,'基金・地方債（ストック）','na',
      '財政調整基金現在高÷積立金現在高×100（2次）。財政調整・減債・その他特定目的の3基金の合計は積立金現在高と一致し、構成比の合計は100%になる。特定目的基金は使途が限定される。'+YRS+PREFNAT),
    M('kikin_gensai_share','減債基金の積立金比','%',1,'kikin_gensai','tsumitate_zandaka',100,'基金・地方債（ストック）','na',
      '減債基金現在高÷積立金現在高×100（2次）。3基金の構成比の合計は100%になる。'+YRS+PREFNAT),
    M('kikin_tokutei_share','その他特定目的基金の積立金比','%',1,'kikin_tokutei','tsumitate_zandaka',100,'基金・地方債（ストック）','na',
      'その他特定目的基金現在高÷積立金現在高×100（2次）。特定目的基金は使途が限定され、自由に取り崩せる財源ではない。3基金の構成比の合計は100%になる。'+YRS+PREFNAT),
    M('saimu_futan_ratio','債務負担行為額の標準財政規模比','%',1,'saimu_futan','hyojun_zaisei',100,'基金・地方債（ストック）','low',
      '債務負担行為額（翌年度以降支出予定額）÷標準財政規模×100（2次）。将来負担比率（公表値）の構成要素の相対規模を示すもので、将来負担比率そのものではない（二重に加算しない）。'+YRS+HYOJUN0),
    M('koei_kuridashi_exp_ratio','公営企業等繰出金の歳出比','%',2,'koei_kuridashi','exp_total',100,'基金・地方債（ストック）','na',
      '公営企業等に対する繰出金÷歳出総額×100（2次）。公営企業への依存の相対規模で、保有する公営企業の種類・規模により水準が変わる。'+YRS+PREFNAT),
    M('rinzai_kano_ratio','臨時財政対策債発行可能額の標準財政規模比','%',1,'rinzai_kano','hyojun_zaisei',100,'総額・収支・財政規模','na',
      '臨時財政対策債発行可能額÷標準財政規模×100（2次）。発行可能額は普通交付税算定上の額で、実際の発行額ではない。'+YRS+HYOJUN0)
   ]
  },
  furusato:{
   derived:[], // 派生フィールドは injectFurusato で範囲を揃えて注入する
   metrics:[
    M('ded_amt_ratio','住民税控除額の受入額比','%',1,'ded_amt_total','furu_amt',100,'ふるさと納税','na',
      '住民税控除額（市町村民税＋道府県民税）÷ふるさと納税受入額×100（2次）。控除額は2015年寄附分（2016年度課税）から収録で、それ以前は欠測。受入額は年度（4月〜翌年3月）、控除額は当該年中の寄附に対する翌年度課税分で、集計期間が完全には対応しない。受入額が0の団体・年は欠測。100%超は控除額が受入額を上回ることを示す。県は県内市区町村合計、全国の受入額は都道府県自身への寄附を含む公表合計で、いずれも分子・分母の合計から再計算した値。'),
    M('furu_net_per_capita','住民1人当たり純受支（受入額−控除額）','円',0,'furu_net','pop_juki',1,'ふるさと納税','na',
      '（受入額−住民税控除額）÷住民基本台帳登載人口（円、2次）。分母の人口はふるさと納税データ内に収録済みの住基人口（市町村別決算状況調「概況」由来）で、2008〜2024年度のみ収録のため2025年度は欠測。控除額は2015年寄附分からでそれ以前は欠測。受入と控除は集計期間が完全には対応せず、地方交付税による補填も含まない参考値。県は県内市区町村合計から再計算し、全国の受入額は都道府県自身への寄附を含む。'),
    M('furu_cost_goods_ratio','返礼品調達費率','%',1,'sec2_furu_cost_goods','sec2_furu_amt',100,'ふるさと納税','na',
      '返礼品等の調達に係る費用÷ふるさと納税受入額×100（2次）。募集費用内訳は2025年度のみ収録の単年指標で、他年度は欠測（0ではない）。費用の公表範囲・計上方法には団体差がある。県・全国は県内・全国の市区町村合計から再計算した値で、都道府県自身の受入額・募集費用は含まない。'),
    M('furu_net_cost','募集費用控除後受入額','億円',2,'sec2_furu_net_cost',null,1e-8,'ふるさと納税','na',
      'ふるさと納税受入額−募集費用合計（億円、2次）。募集費用合計には返礼品調達・送付・広報・決済・事務等の費用を含む。2025年度のみ収録の単年指標で、他年度は欠測。費用の公表範囲・計上方法には団体差がある。県・全国は県内・全国の市区町村合計で、都道府県自身の受入額・募集費用は含まない。'),
    M('furu_portal_share','ポータルサイト支払割合','%',1,'sec2_furu_portal_total','sec2_furu_cost_total',100,'ふるさと納税','na',
      'ポータルサイト運営事業者への支払合計（返礼品調達・送付・広報・決済・事務・その他の6内訳の合計）÷募集費用合計×100（2次）。2025年度のみ収録の単年指標で、他年度は欠測。内訳のいずれかが欠測の団体は欠測とし、0として扱わない。募集費用合計が0の団体も欠測。県・全国は市区町村合計から再計算し、構成市区町村のいずれかで内訳が欠測する県・全国は欠測。')
   ]
  },
  pref:{
   derived:[
    {field:'sec2_net_debt',calc:function(get){
      var a=get('sai_zandaka'),b=get('tsumitate_zandaka');
      return (a===null||b===null)?null:a-b;}}
   ],
   metrics:[
    M('tax_rev_share','地方税の歳入構成比','%',1,'tax','rev_total',100,'歳入','na',
      '地方税÷歳入総額×100（2次、都道府県普通会計）。歳入には使用料・手数料・財産収入・繰入金・諸収入等の他項目も含まれるため、地方税・地方交付税・国庫支出金・地方債の4項目の合計は100%にならない（2024年度の全国合計では約77%）。'+YRS+'全国は47都道府県の分子・分母合計から再計算した値で、単純平均ではない。'),
    M('kofuzei_rev_share','地方交付税の歳入構成比','%',1,'kofuzei','rev_total',100,'歳入','na',
      '地方交付税÷歳入総額×100（2次、都道府県普通会計）。不交付団体は0%。4項目の合計は100%にならない（他歳入項目を含むため）。'+YRS+'全国は47都道府県の分子・分母合計から再計算した値で、単純平均ではない。'),
    M('kokko_rev_share','国庫支出金の歳入構成比','%',1,'kokko','rev_total',100,'歳入','na',
      '国庫支出金÷歳入総額×100（2次、都道府県普通会計）。4項目の合計は100%にならない（他歳入項目を含むため）。'+YRS+'全国は47都道府県の分子・分母合計から再計算した値で、単純平均ではない。'),
    M('chiho_sai_rev_share','地方債（歳入）の歳入構成比','%',1,'chiho_sai_rev','rev_total',100,'歳入','na',
      '地方債（歳入）÷歳入総額×100（2次、都道府県普通会計）。4項目の合計は100%にならない（他歳入項目を含むため）。'+YRS+'全国は47都道府県の分子・分母合計から再計算した値で、単純平均ではない。'),
    M('tax_per_capita','住民1人当たり地方税','円',0,'tax','pop_juki',1000,'財政指標・比率','high',
      '地方税÷住民基本台帳登載人口（円、2次、都道府県普通会計）。分母は県内市区町村の住基人口合計による代用で、都道府県決算状況調に人口の公表はないため代用した（既存の住民1人当たり指標と同じ分母）。'+YRS+'全国は47都道府県の分子・分母合計から再計算した値。'),
    M('tsumitate_per_capita','住民1人当たり積立基金現在高','円',0,'tsumitate_zandaka','pop_juki',1000,'財政指標・比率','high',
      '積立基金現在高÷住民基本台帳登載人口（円、2次、都道府県普通会計、年度末）。分母は県内市区町村の住基人口合計による代用（既存の住民1人当たり指標と同じ分母）。'+YRS+'全国は47都道府県の分子・分母合計から再計算した値。'),
    M('net_debt_per_capita','住民1人当たり純債務','円',0,'sec2_net_debt','pop_juki',1000,'財政指標・比率','low',
      '（地方債現在高−積立基金現在高）÷住民基本台帳登載人口（円、2次、都道府県普通会計、年度末）。積立基金には特定目的基金を含み、全額が償還財源ではない。負値（基金超過）がありうる。分母は県内市区町村の住基人口合計による代用。都道府県財政そのものの値で、市区町村合計とは混ぜていない。'+YRS+'全国は47都道府県の分子・分母合計から再計算した値。')
   ]
  }
 };

 function entriesOf(data){
  var out=[];
  ['muni','cityAgg','pref'].forEach(function(store){
   if(!data[store])return;
   Object.keys(data[store]).forEach(function(c){out.push({store:store,code:c,e:data[store][c]});});
  });
  if(data.national)out.push({store:'national',code:'00',e:data.national});
  return out;
 }
 function val(e,field,yi){
  if(!e||!e.f||!e.f[field])return null;
  var v=e.f[field][yi];
  return (v===undefined)?null:v;
 }
 function addField(data,field){
  data.fields=data.fields||[];
  if(data.fields.indexOf(field)<0)data.fields.push(field);
 }
 function injectGeneric(tab,data){
  var spec=SPECS[tab],n=data.years.length;
  spec.derived.forEach(function(d){
   addField(data,d.field);
   entriesOf(data).forEach(function(it){
    var e=it.e;e.f=e.f||{};
    var arr=new Array(n);
    for(var yi=0;yi<n;yi++){
     arr[yi]=d.calc(function(f){return val(e,f,yi);});
    }
    e.f[d.field]=arr;
   });
  });
 }
 // ふるさと納税の募集費用系は、既存データの pref エントリの募集費用が
 // 県内市区町村合計ではなく都道府県自身分であり、受入額（県内市区町村合計）と
 // 範囲が一致しない。全国も募集費用の公表合計がない。
 // そのため新規3指標では、県・全国の分子・分母を市区町村（政令指定都市は市単位）の
 // 合計から作り直して範囲を揃える（都道府県自身の受入額・募集費用は含まない）。
 function injectFurusato(data){
  var n=data.years.length;
  var PORTAL=['furu_portal_goods','furu_portal_ship','furu_portal_pr',
   'furu_portal_pay','furu_portal_admin','furu_portal_other'];
  function portalTotal(e,yi){
   var s=0;
   for(var i=0;i<PORTAL.length;i++){
    var v=val(e,PORTAL[i],yi);
    if(v===null)return null;
    s+=v;
   }
   return s;
  }
  // 構成団体: muni のうち完全カバー（st=0。政令市の区シェル st=5 を除く）＋ cityAgg
  var constituents=[];
  Object.keys(data.muni||{}).forEach(function(c){
   var e=data.muni[c];constituents.push({e:e,pref:e.pref,needSt0:true});
  });
  Object.keys(data.cityAgg||{}).forEach(function(c){
   var e=data.cityAgg[c];constituents.push({e:e,pref:e.pref,needSt0:false});
  });
  // pc=null は全国（市区町村合計）。構成団体のいずれかで材料が欠測なら null。
  function sumConstituents(yi,pc,fn){
   var s=0,found=false;
   for(var i=0;i<constituents.length;i++){
    var it=constituents[i];
    if(pc!==null&&it.pref!==pc)continue;
    if(it.needSt0&&(!it.e.st||it.e.st[yi]!==0))continue;
    var v=fn(it.e,yi);
    if(v===null)return null;
    s+=v;found=true;
   }
   return found?s:null;
  }
  ['sec2_furu_cost_goods','sec2_furu_amt','sec2_furu_cost_total',
   'sec2_furu_portal_total','sec2_furu_net_cost'].forEach(function(f){addField(data,f);});
  entriesOf(data).forEach(function(it){
   var e=it.e;e.f=e.f||{};
   var goods=new Array(n),amt=new Array(n),cost=new Array(n),
       portal=new Array(n),net=new Array(n);
   for(var yi=0;yi<n;yi++){
    if(it.store==='pref'){
     goods[yi]=sumConstituents(yi,it.code,function(x,y){return val(x,'furu_cost_goods',y);});
     amt[yi]=val(e,'furu_amt',yi); // 県内市区町村合計（既存値）
     cost[yi]=sumConstituents(yi,it.code,function(x,y){return val(x,'furu_cost_total',y);});
     portal[yi]=sumConstituents(yi,it.code,portalTotal);
    }else if(it.store==='national'){
     goods[yi]=sumConstituents(yi,null,function(x,y){return val(x,'furu_cost_goods',y);});
     amt[yi]=sumConstituents(yi,null,function(x,y){return val(x,'furu_amt',y);});
     cost[yi]=sumConstituents(yi,null,function(x,y){return val(x,'furu_cost_total',y);});
     portal[yi]=sumConstituents(yi,null,portalTotal);
    }else{
     goods[yi]=val(e,'furu_cost_goods',yi);
     amt[yi]=val(e,'furu_amt',yi);
     cost[yi]=val(e,'furu_cost_total',yi);
     portal[yi]=portalTotal(e,yi);
    }
    net[yi]=(amt[yi]===null||cost[yi]===null)?null:amt[yi]-cost[yi];
   }
   e.f.sec2_furu_cost_goods=goods;
   e.f.sec2_furu_amt=amt;
   e.f.sec2_furu_cost_total=cost;
   e.f.sec2_furu_portal_total=portal;
   e.f.sec2_furu_net_cost=net;
  });
 }
 function inject(tab,data){
  if(!data||data._sec2Merged||!SPECS[tab])return data;
  data._sec2Merged=1;
  if(tab==='furusato'){
   injectFurusato(data);
   // 既存指標「募集費用合計の受入額比」も範囲を揃える:
   // 県エントリの募集費用は都道府県自身分で受入額（県内市区町村合計）と
   // 範囲不一致のため、そのまま割ると0.03〜0.49%と比率として読めなかった。
   // 分子・分母を市区町村合計ベースの sec2_ フィールドへ差し替える
   // （市区町村・政令市は自身の値のままなので値不変、県・全国のみ再計算）。
   data.metrics.forEach(function(m){
    if(m.key==='furu_cost_ratio'){
     m.num='sec2_furu_cost_total';m.den='sec2_furu_amt';
     m.def='募集費用合計÷ふるさと納税受入額×100（サイト側計算、2次）。2025年度のみ。'
      +'県・全国は県内・全国の市区町村合計から再計算した値で、都道府県自身の受入額・募集費用は含まない'
      +'（既存データの県エントリの募集費用は都道府県自身分で受入額と範囲が一致しないため、'
      +'2026-12-14に市区町村合計ベースへ作り直した。市区町村の値は従来通り）。'
      +'費用の公表範囲・計上方法には団体差がある。';
    }
   });
  }
  else injectGeneric(tab,data);
  var seen={};
  data.metrics.forEach(function(m){seen[m.key]=1;});
  SPECS[tab].metrics.forEach(function(m){
   if(!seen[m.key]){data.metrics.push(m);seen[m.key]=1;}
  });
  return data;
 }
 window.__finSec2Reinject=function(tab,data){if(!SPECS[tab])return;if(tab==='furusato')injectFurusato(data);else injectGeneric(tab,data);};
 var origEnsure=ensureData;
 ensureData=function(tab){
  var p=origEnsure(tab);
  if(!SPECS[tab])return p;
  return p.then(function(data){return inject(tab,data);});
 };
 // 小さい方が優れている新規指標の色反転（既存 GB.invert の判定に exact label で追加）
 if(window.GB&&typeof window.GB.invert==='function'&&!window.GB._sec2Invert){
  var origInvert=window.GB.invert;
  var LOW={'義務的経費割合':1,'純債務の標準財政規模比':1,
   '住民1人当たり純債務':1,'債務負担行為額の標準財政規模比':1};
  window.GB.invert=function(label){return origInvert(label)||!!LOW[label];};
  // GB.legend は内部の invert を直接参照するため、凡例の境界値の並びと
  // 説明文も反転するよう legend 自体をラップする（地図の色は GB.invert 経由で反転済み）。
  if(typeof window.GB.legend==='function'){
   var origLegend=window.GB.legend;
   window.GB.legend=function(RAMP,sc,m,fmt){
    if(!LOW[m.label])return origLegend(RAMP,sc,m,fmt);
    var h='';
    for(var i=0;i<RAMP.length;i++){
     var v=sc.bounds[RAMP.length-1-i];
     h+='<span><i class="sw" style="background:'+RAMP[i]+'"></i>'+fmt(v,m.dec)+'</span>';
    }
    h+='<span style="flex:1 1 100%">色：分位数スケール（各色は概ね20%ile刻み、境界値は上記）。'
     +'明るい＝小さい（優れている方に反転）</span>';
    return h;
   };
  }
  window.GB._sec2Invert=1;
 }
 // 県パネルの汎用注記「比率は市区町村の単純平均」と新規指標の再計算方式が
 // 食い違わないよう、新規指標を表示中は補足注記を付ける。
 if(typeof prefPanelHtml==='function'&&!window._sec2PrefPanel){
  var origPrefPanel=prefPanelHtml;
  var NEWKEYS={};
  Object.keys(SPECS).forEach(function(tab){
   SPECS[tab].metrics.forEach(function(m){NEWKEYS[tab+':'+m.key]=1;});
   NEWKEYS['furusato:furu_cost_ratio']=1; // 範囲を揃えて作り直した既存指標も注記対象
  });
  prefPanelHtml=function(data,pc,yi){
   return Promise.resolve(origPrefPanel(data,pc,yi)).then(function(h){
    if(typeof curTab!=='undefined'&&typeof curMetricKey!=='undefined'&&
       NEWKEYS[curTab+':'+curMetricKey]&&curTab!=='pref'){
     h+='<p class="note">表示中の新規2次指標（2026-12-14追加）は、県・全国とも分子・分母の合計から再計算した値で、市区町村比率の単純平均ではありません（ふるさと納税の募集費用系は市区町村合計が範囲です）。</p>';
    }
    return h;
   });
  };
  window._sec2PrefPanel=1;
 }
 var drawer=document.getElementById('docsDrawer');
 if(drawer&&!document.getElementById('financeSec2Docs')){
  var sec=document.createElement('div');sec.id='financeSec2Docs';
  sec.innerHTML='<h3>新規2次指標（2026-12-14追加）</h3><dl>'
   +'<dt>置き場所</dt><dd>既存小タブへ指標を追加した（新規小タブは作っていない）。決算（歳入・歳出）に11件、財政指標に10件、ふるさと納税に5件、都道府県財政に7件で、指標セレクタでは各大分類の中の「新規2次指標（2026-12-14追加）」にまとまる。大都市財政・公営企業・職員給与タブへの構成比の量産はしていない。定義・年次範囲・注意点は各指標の定義欄に明記する。</dd>'
   +'<dt>決算</dt><dd>義務的経費割合（人件費＋扶助費＋性質別公債費）・投資的経費割合（普通建設事業費＋災害復旧事業費）、民生費・教育費・土木費（目的別）と人件費・扶助費・普通建設事業費（性質別）の住民1人当たり額、固定資産税・市町村民税（個人分・法人分）の地方税比。いずれも2008〜2024年度。公債費は性質別を用い、目的別公債費と混同しない。</dd>'
   +'<dt>財政指標</dt><dd>純債務（地方債現在高−積立金現在高）とその標準財政規模比・住民1人当たり額、財政調整基金の標準財政規模比と基金構成（財政調整／減債／その他特定目的の積立金比）、債務負担行為額の標準財政規模比、公営企業等繰出金の歳出比、臨時財政対策債発行可能額の標準財政規模比。いずれも2008〜2024年度。積立金には特定目的基金を含み全額が償還財源ではなく、純債務は負値（基金超過）がありうる。標準財政規模が0の東京都特別区等では標準財政規模比は欠測。</dd>'
   +'<dt>ふるさと納税</dt><dd>住民税控除額の受入額比と住民1人当たり純受支（受入額−控除額）は、控除額の収録開始である2015年寄附分から。受入額は年度（4月〜翌年3月）、控除額は当該年中の寄附に対する翌年度課税分で集計期間が完全には対応しない。分母の住基人口はふるさと納税データ内に収録済みの値（市町村別決算状況調「概況」由来、2008〜2024年度）を使い、2025年度は人口未収録のため住民1人当たり純受支は欠測。返礼品調達費率・募集費用控除後受入額・ポータルサイト支払割合は募集費用内訳のある2025年度のみの単年指標で、他年度は欠測（0ではない）。費用の公表範囲・計上方法には団体差がある。</dd>'
   +'<dt>募集費用の範囲</dt><dd>既存データの県エントリの募集費用は県内市区町村合計ではなく都道府県自身分であり、受入額（県内市区町村合計）と範囲が一致しない。そのため募集費用系の比率指標（新規3指標と既存の「募集費用合計の受入額比」）では、県・全国の分子・分母を市区町村（政令指定都市は市単位）の合計から作り直して範囲を揃えた（都道府県自身の受入額・募集費用は含まない。既存指標は2026-12-14に作り直し、それ以前の県表示0.03〜0.49%は範囲不一致による誤り）。なお募集費用の金額そのものの県表示は都道府県自身分のままである。ポータルサイト支払の内訳が欠測する市区町村を含む県・全国は欠測とし、0として扱わない。</dd>'
   +'<dt>都道府県財政</dt><dd>地方税・地方交付税・国庫支出金・地方債の歳入構成比、住民1人当たり地方税・積立基金現在高・純債務。いずれも2008〜2024年度、都道府県普通会計。歳入には他項目も含まれるため4項目の構成比合計は100%にならない。住民1人当たりの分母は県内市区町村の住基人口合計による代用（既存注記を継承）で、都道府県財政と市区町村合計は混ぜていない。</dd>'
   +'<dt>県・全国の算出</dt><dd>新規2次指標の県・全国は分子・分母の合計から再計算した値であり、財政力指数・経常収支比率等の財政比率の県・全国が市区町村比率の単純平均である方式とは異なる。金額の純債務・募集費用控除後受入額も合計同士の差額である。</dd>'
   +'<dt>色の向き</dt><dd>義務的経費割合・債務負担行為額の標準財政規模比は小さい方が明るくなるよう反転し、凡例に明記する。純債務（額・標準財政規模比・住民1人当たり）は、負値（基金超過）を含む場合は発散スケール（負は青、正は赤）で、含まない場合は小さい方が明るくなるよう反転して表示する。財政調整基金の標準財政規模比・住民1人当たり地方税・積立基金現在高は大きい方が明るい。その他は優劣が一概に言えないため大きい方が明るい。</dd>'
   +'</dl>';
  drawer.appendChild(sec);
 }
})();
