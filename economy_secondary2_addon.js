// 2次指標追加（2026-12-14・提案リスト2.5 economy.html 優先度「高」「中」）アドオン
// economy.html 本体への組み込みは <script src="economy_secondary2_addon.js"></script> の1行のみ
// （economy_c_addon.js / economy_d_addon.js の直後）。
// ensureData をラップするため、D群パッチ（economy_d_*_data.js）のマージ完了後に注入が走る。
// 材料フィールドが実在しない指標はスキップし、window.ECONOMY_S2_SKIPPED に記録する。
// 分母ゼロ・秘匿・材料欠測は null（欠測）とし、対象外自治体は0で埋めない。
(function(){
 var GROUP='新規2次指標（2026-12-14追加）';
 if(typeof TABS==='undefined'||typeof ensureData!=='function')return;
 window.ECONOMY_S2_SKIPPED=window.ECONOMY_S2_SKIPPED||[];
 function M(key,label,unit,dec,num,den,mult,def,extra){
  var m={key:key,label:label,unit:unit,dec:dec,tag:2,num:num,mult:mult,group:GROUP,def:def};
  if(den)m.den=den;
  if(extra)Object.keys(extra).forEach(function(k){m[k]=extra[k];});
  return m;
 }
 function fv(e,f,yi){return (e&&e.f&&e.f[f]&&e.f[f][yi]!==undefined)?e.f[f][yi]:null;}
 function eachEntity(data,stores,fn){
  stores.forEach(function(store){
   if(store==='national')return;
   var pool=data[store]||{};
   Object.keys(pool).forEach(function(c){fn(pool[c]);});
  });
  if(stores.indexOf('national')>=0&&data.national)fn(data.national);
 }
 function setDerived(data,field,fn,stores){
  eachEntity(data,stores||['muni','cityAgg','pref','national'],function(e){
   e.f=e.f||{};
   var a=[];
   for(var yi=0;yi<data.years.length;yi++){
    var v;
    try{v=fn(e,yi,data.years[yi]);}catch(err){v=null;}
    a.push((v===undefined||v===null||isNaN(v))?null:v);
   }
   e.f[field]=a;
  });
  data.fields=data.fields||[];
  if(data.fields.indexOf(field)<0)data.fields.push(field);
 }

 // ---- 派生フィールド（合算・HHI・前年比など単純な比で表せないもの） ----
 var IND_EMP=['ind_emp_agri','ind_emp_mining','ind_emp_construction','ind_emp_manufacturing',
  'ind_emp_utilities','ind_emp_info','ind_emp_transport','ind_emp_wholesale_retail',
  'ind_emp_finance','ind_emp_realestate','ind_emp_professional','ind_emp_lodging_food',
  'ind_emp_lifestyle','ind_emp_education','ind_emp_medical','ind_emp_compound',
  'ind_emp_service_other'];
 var HHI_EMP_YEARS=[2009,2012,2014,2016,2021,2024];
 var RESAS_AV=[];
 for(var i=1;i<=38;i++)RESAS_AV.push('ind_av_'+(i<10?'0':'')+i);
 function computeResasHHI(data,stores){
  setDerived(data,'s2_hhi_resas',function(e,yi){
   var sum=0,vals=[];
   for(var j=0;j<RESAS_AV.length;j++){
    var v=fv(e,RESAS_AV[j],yi);
    if(v===null)return null;
    vals.push(v);sum+=v;
   }
   if(!(sum>0))return null;
   var s=0;
   vals.forEach(function(v){var sh=v/sum;s+=sh*sh;});
   return s;
  },stores);
  setDerived(data,'s2_max_ind_share_resas',function(e,yi){
   var sum=0,mx=null;
   for(var j=0;j<RESAS_AV.length;j++){
    var v=fv(e,RESAS_AV[j],yi);
    if(v===null)return null;
    sum+=v;if(mx===null||v>mx)mx=v;
   }
   if(!(sum>0))return null;
   return mx/sum;
  },stores);
 }
 var DERIVED={
  establishment:[{
   fields:['s2_hhi_emp','s2_max_ind_share_emp'],
   requires:IND_EMP.concat(['ind_den_emp']),
   compute:function(data){
    function shares(e,yi,year){
     if(HHI_EMP_YEARS.indexOf(year)<0)return null;
     var den=fv(e,'ind_den_emp',yi);
     if(!(den>0))return null;
     var out=[];
     for(var j=0;j<IND_EMP.length;j++){
      var v=fv(e,IND_EMP[j],yi);
      if(v===null)return null; // 秘匿産業がある自治体は欠測（0埋めしない）
      out.push(v/den);
     }
     return out;
    }
    setDerived(data,'s2_hhi_emp',function(e,yi,year){
     var sh=shares(e,yi,year);if(!sh)return null;
     var s=0;sh.forEach(function(x){s+=x*x;});return s;
    });
    setDerived(data,'s2_max_ind_share_emp',function(e,yi,year){
     var sh=shares(e,yi,year);if(!sh)return null;
     return Math.max.apply(null,sh);
    });
   }
  }],
  factory:[{
   fields:['s2_factory_cases_total'],
   requires:['count','institute_count'],
   compute:function(data){
    setDerived(data,'s2_factory_cases_total',function(e,yi){
     var a=fv(e,'count',yi),b=fv(e,'institute_count',yi);
     return (a===null||b===null)?null:a+b;
    });
   }
  }],
  kenmin:[{
   fields:['s2_gdp_real_growth_ken'],
   requires:['gdp_real'],
   compute:function(data){
    setDerived(data,'s2_gdp_real_growth_ken',function(e,yi,year){
     if(yi===0||data.years[yi-1]!==year-1)return null;
     var cur=fv(e,'gdp_real',yi),prev=fv(e,'gdp_real',yi-1);
     if(cur===null||!(prev>0))return null;
     return (cur/prev-1)*100;
    });
   }
  }],
  resas:[{
   fields:['s2_hhi_resas','s2_max_ind_share_resas'],
   requires:RESAS_AV.slice(),
   compute:function(data){
    // 都道府県はD群パッチの ind_av_*、市区町村・政令市は産業中分類別データ
    // （economy_resas_industry_data.js）の遅延読み込み後に ensureResasIndustry
    // ラッパー側で再計算する。読み込み前は市区町村分が全て欠測になる。
    computeResasHHI(data,['muni','cityAgg','pref','national']);
   }
  }],
  roudou:[
   {
    fields:['s2_total_hours'],
    requires:['work_hours','overtime'],
    compute:function(data){
     setDerived(data,'s2_total_hours',function(e,yi){
      var a=fv(e,'work_hours',yi),b=fv(e,'overtime',yi);
      return (a===null||b===null)?null:a+b;
     });
    }
   },
   {
    fields:['s2_hourly_general'],
    requires:['wage_sched','work_hours'],
    compute:function(data){
     setDerived(data,'s2_hourly_general',function(e,yi){
      var a=fv(e,'wage_sched',yi),b=fv(e,'work_hours',yi);
      return (a===null||!(b>0))?null:a*1000/b; // 円/時
     });
    }
   }
  ]
 };

 // ---- 指標定義 ----
 var ACT_DEF='2019年経済センサス‐基礎調査の活動状態別事業所数（民営）÷活動状態計（存続＋新規把握）×100。'
  +'単年（2019年のみ）指標。「新規把握」は開業と同義ではなく、法人番号活用等による把握漏れの是正を含む。'
  +'休業・廃業は活動状態計に含まれないため、休業率・廃業率は現存（存続＋新規把握）事業所数に対する比率であり、'
  +'4率の合計は100%にならない。秘匿・欠測は0で埋めない。';
 var COMM_DEF='秘匿自治体は欠測。2012年以降の有効回答ベース化と2021年の法人中心化'
  +'（小売業は2021年に個人経営の販売額が対象外）で水準が断絶するため、グラフは2012年・2021年への区間を破線にする。';
 var FACT_DEF='設備投資額・雇用予定従業者数は予定値であり実績ではない。集計率は全数ではなく（2025年70.3%）、'
  +'秘匿県は欠測。2006〜2025年、都道府県のみ。';
 var KEN_SHARE_DEF='実質（連鎖方式）は加法性が成立しないため名目のみで算出。'
  +'第1〜3次産業は「参考」区分で、輸入品に課される税等を含む県内総生産が分母のため3区分合計は100%にならない。'
  +'2011〜2023年度、47都道府県＋政令指定都市6市（他市は対象外で無色）。';
 var KEN_EXP_DEF='2011〜2023年度。在庫変動（負値あり）・統計上の不突合は構成比に含めていないため、'
  +'支出構成の合計は100%にならない。';
 var MUNI_SHARE_DEF='2011〜2023年度。公表県・項目が県ごとに異なり、分子・分母の両方がある自治体のみ表示'
  +'（対象外は無色で0ではない）。推計方法は都道府県により異なる。RESAS・県民計算とは混ぜていない。'
  +'輸入品に課される税等を含む市町村内総生産が分母のため、3区分合計は100%にならない場合がある。';
 var RESAS_DEF='RESAS推計値から算出した2次データ。2010・2013・2015・2018・2020・2022年。';
 var KAKEI_SHARE_DEF='二人以上の世帯・月平均。2020〜2025年、調査市町村のみ（対象外は無色で0ではない）。'
  +'標本が小さく標本誤差が大きいため、順位・僅差の過大解釈に注意。';
 var KAKEI_D_DEF='2020〜2025年、52市（県庁所在市・政令指定都市等）のみ対象で他は対象外（無色で0ではない）。'
  +'平均値のため分布の偏りに注意。標本推計値。';
 var ROUDOU_DEF='2020〜2025年、都道府県のみ。賃金構造基本統計調査（一般労働者）。';
 var ROUDOU_D_DEF='材料（D群収録の詳細表）は2020年のみのため単年指標。都道府県のみ。秘匿・欠測は0で埋めない。';

 var DEFS={
  establishment:[
   M('s2_hhi_emp','産業集中度（HHI・従業者構成比の二乗和）','（無次元）',3,'s2_hhi_emp',null,1,
    '産業大分類17産業の従業者構成比（民営従業者数比）の二乗和。1に近いほど単一産業依存、低いほど多様。'
    +'2009・2012・2014・2016・2021・2024年のみ（2001年は7産業、2006年は15産業で産業分類が異なるため対象外。'
    +'2019年は産業別集計なし）。秘匿産業（鉱業等）がある市区町村は欠測とし0で埋めないため、市区町村表示は約500〜580件'
    +'（都道府県・全国は全件で、構成比から再計算）。2024年は雇用者のいない個人経営が対象外で水準が接続しないためグラフは破線。',
    {breaks:[2024]}),
   M('s2_max_ind_share_emp','最大産業構成比（従業者）','%',1,'s2_max_ind_share_emp',null,100,
    '産業大分類17産業のうち最大の従業者構成比（民営従業者数比）×100。対象年・秘匿の扱いは産業集中度（HHI）と同じ'
    +'（2009・2012・2014・2016・2021・2024年のみ、秘匿産業がある市区町村は欠測）。2024年への区間は破線。',
    {breaks:[2024]}),
   M('s2_act_newly_rate','新規把握率（2019年・活動状態）','%',1,'act_newly','act_total',100,ACT_DEF),
   M('s2_act_surviving_rate','存続率（2019年・活動状態）','%',1,'act_surviving','act_total',100,ACT_DEF),
   M('s2_act_suspended_rate','休業率（2019年・活動状態）','%',1,'act_suspended','act_total',100,ACT_DEF),
   M('s2_act_closed_rate','廃業率（2019年・活動状態）','%',1,'act_closed','act_total',100,ACT_DEF)
  ],
  enterprise:[
   M('s2_sales_per_emp_ent','従業者1人当たり売上高（企業単位）','万円',0,'ent_sales','ent_emp',100,
    '売上高（企業単位、百万円）÷従業者数（企業単位・国内）×100（万円換算）。'
    +'2014・2016・2021・2024年（売上高の集計がある年）。本社所在地ベースであり、支店所在地の生産性ではない。'
    +'売上集計対象企業と従業者数の母集団が完全には一致しない。2024年は雇用者のいない個人経営が対象外でグラフは破線。',
    {breaks:[2024]})
  ],
  commerce:[
   M('s2_wholesale_retail_ratio','卸小売比率','倍',2,'wholesale_sales','retail_sales',1,
    '卸売業年間商品販売額÷小売業年間商品販売額。商業の広域性・卸売拠点性の指標。2004〜2021年。'+COMM_DEF,
    {breaks:[2012,2021]}),
   M('s2_wholesale_sales_per_emp','卸売業 従業者1人当たり販売額','万円',0,'wholesale_sales','wholesale_emp',100,
    '卸売業年間商品販売額（百万円）÷卸売業従業者数×100（万円換算）。2004〜2021年。'+COMM_DEF,
    {breaks:[2012,2021]}),
   M('s2_retail_sales_per_emp','小売業 従業者1人当たり販売額','万円',0,'retail_sales','retail_emp',100,
    '小売業年間商品販売額（百万円）÷小売業従業者数×100（万円換算）。2004〜2021年。'+COMM_DEF,
    {breaks:[2012,2021]}),
   M('s2_wholesale_sales_per_estab','卸売業 1事業所当たり販売額','万円',0,'wholesale_sales','wholesale_estab',100,
    '卸売業年間商品販売額（百万円）÷卸売業事業所数×100（万円換算）。2004〜2021年。'+COMM_DEF,
    {breaks:[2012,2021]}),
   M('s2_retail_sales_per_estab','小売業 1事業所当たり販売額','万円',0,'retail_sales','retail_estab',100,
    '小売業年間商品販売額（百万円）÷小売業事業所数×100（万円換算）。2004〜2021年。'+COMM_DEF,
    {breaks:[2012,2021]}),
   M('s2_ca_sales_per_district','1商店街当たり売上額（小売・2021年）','億円',1,'ca_retail_sales','ca_districts',0.01,
    '商業集積地区内小売業売上（収入）金額（百万円）÷商店街数×0.01（億円換算）。2021年のみ（単年）。'
    +'商店街数0の自治体は分母ゼロで欠測（0ではない）。秘匿は欠測。商業集積地区の定義は既存の集積地区指標と同じ。'),
   M('s2_ca_large_store_share','大規模小売店舗内事業所割合（商業集積地区内小売・2021年）','%',1,
    'ca_retail_large_estab','ca_retail_estab',100,
    '商業集積地区内小売業の大規模小売店舗内事業所数÷同小売業事業所数×100。2021年のみ（単年）。秘匿・分母ゼロは欠測。')
  ],
  factory:[
   M('s2_capex_per_case','1件当たり設備投資額（工場立地）','億円',1,'capex','count',0.01,
    '設備投資額（百万円）÷工場立地件数×0.01（億円換算）。立地の資本集約度。'+FACT_DEF),
   M('s2_capex_per_site_area','敷地面積当たり設備投資額（工場立地）','万円/㎡',2,'capex','site_area',0.1,
    '設備投資額（百万円）÷敷地面積（千㎡）×0.1（万円/㎡換算）。'+FACT_DEF),
   M('s2_capex_per_planned_emp','雇用予定1人当たり設備投資額（工場立地）','万円',0,'capex','planned_employment',100,
    '設備投資額（百万円）÷雇用予定従業者数×100（万円換算）。雇用創出コストの目安。'+FACT_DEF),
   M('s2_building_area_ratio','建築面積率（建築予定面積÷敷地面積）','%',1,'building_area','site_area',100,
    '建築予定面積÷敷地面積×100。土地利用の密度。建築予定面積は予定値。秘匿県は欠測。2006〜2025年、都道府県のみ。'),
   M('s2_institute_share','研究所立地割合','%',1,'institute_count','s2_factory_cases_total',100,
    '研究所立地件数÷（工場立地件数＋研究所立地件数）×100。研究所は工場集計に含まれない。'
    +'研究開発拠点性の目安。2006〜2025年、都道府県のみ。')
  ],
  kenmin:[
   M('s2_gdp_per_capita_ken','1人当たり県内総生産（名目）','万円',0,'gdp_nominal','population',100,
    '県内総生産（生産側・名目、百万円）÷総人口×100（万円換算）。2011〜2023年度、47都道府県＋政令指定都市6市'
    +'（他市は対象外で無色）。企業所得・固定資本減耗等を含むため所得水準ではない（1人当たり県民所得とは別指標）。'),
   M('s2_gdp_share_primary_ken','産業構成比：第1次産業（名目・参考）','%',1,
    'gdp_industry_nominal__第1次産業（参考）','gdp_nominal',100,
    '第1次産業（参考区分）の名目総生産÷県内総生産（名目）×100。'+KEN_SHARE_DEF),
   M('s2_gdp_share_secondary_ken','産業構成比：第2次産業（名目・参考）','%',1,
    'gdp_industry_nominal__第2次産業（参考）','gdp_nominal',100,
    '第2次産業（参考区分）の名目総生産÷県内総生産（名目）×100。'+KEN_SHARE_DEF),
   M('s2_gdp_share_tertiary_ken','産業構成比：第3次産業（名目・参考）','%',1,
    'gdp_industry_nominal__第3次産業（参考）','gdp_nominal',100,
    '第3次産業（参考区分）の名目総生産÷県内総生産（名目）×100。'+KEN_SHARE_DEF),
   M('s2_gdp_share_manufacturing_ken','産業構成比：製造業（名目）','%',1,
    'gdp_industry_nominal__製造業','gdp_nominal',100,
    '製造業の名目総生産÷県内総生産（名目）×100。'+KEN_SHARE_DEF),
   M('s2_exp_private_share_ken','支出構成：民間最終消費支出率（名目）','%',1,
    'gdp_expenditure_nominal__民間最終消費支出','gdp_expenditure_nominal__県内総生産（支出側・主要系列表）',100,
    '民間最終消費支出（名目）÷県内総生産（支出側・名目）×100。'+KEN_EXP_DEF),
   M('s2_exp_gov_share_ken','支出構成：地方政府等最終消費支出率（名目）','%',1,
    'gdp_expenditure_nominal__地方政府等最終消費支出','gdp_expenditure_nominal__県内総生産（支出側・主要系列表）',100,
    '地方政府等最終消費支出（名目）÷県内総生産（支出側・名目）×100。'+KEN_EXP_DEF),
   M('s2_exp_gfcf_share_ken','支出構成：総固定資本形成率（名目）','%',1,
    'gdp_expenditure_nominal__総固定資本形成','gdp_expenditure_nominal__県内総生産（支出側・主要系列表）',100,
    '総固定資本形成（名目）÷県内総生産（支出側・名目）×100。'+KEN_EXP_DEF),
   M('s2_exp_net_export_share_ken','支出構成：移出入収支率（財貨サービスの移出入（純）・名目）','%',1,
    'gdp_expenditure_nominal__財貨サービスの移出入（純）','gdp_expenditure_nominal__県内総生産（支出側・主要系列表）',100,
    '財貨サービスの移出入（純、名目）÷県内総生産（支出側・名目）×100。統計上の不突合と分離された値を用いる。'
    +'負は移入超過。政令指定都市の一部は移出入（純）の公表がなく欠測。'+KEN_EXP_DEF),
   M('s2_gdp_real_growth_ken','実質経済成長率（県内総生産・前年度比）','%',1,'s2_gdp_real_growth_ken',null,1,
    '県内総生産（実質・連鎖方式）の前年度比（当年度÷前年度−1）×100。2012〜2023年度'
    +'（初年度2011年度は前年値がなく欠測）。連鎖方式の実質水準から算出した2次値で、'
    +'公表の増減率とは丸めにより僅かに異なる場合がある。')
  ],
  municipal:[
   M('s2_gdp_share_primary_muni','産業構成比：第1次産業（名目）','%',1,'gdp__primary','gdp_nominal',100,
    '第1次産業総生産÷市町村内総生産（名目）×100。'+MUNI_SHARE_DEF),
   M('s2_gdp_share_secondary_muni','産業構成比：第2次産業（名目）','%',1,'gdp__secondary','gdp_nominal',100,
    '第2次産業総生産÷市町村内総生産（名目）×100。'+MUNI_SHARE_DEF),
   M('s2_gdp_share_tertiary_muni','産業構成比：第3次産業（名目）','%',1,'gdp__tertiary','gdp_nominal',100,
    '第3次産業総生産÷市町村内総生産（名目）×100。'+MUNI_SHARE_DEF),
   M('s2_gdp_share_manufacturing_muni','産業構成比：製造業（名目）','%',1,'gdp__manufacturing','gdp_nominal',100,
    '製造業総生産÷市町村内総生産（名目）×100。'+MUNI_SHARE_DEF),
   M('s2_property_income_share_muni','財産所得対市町村民所得比','%',1,'property_income','income',100,
    '財産所得（非企業部門）÷市町村民所得（分配）×100。2011〜2023年度。財産所得は負値がありうる。'
    +'公表のある自治体のみ（対象外は無色で0ではない）。')
  ],
  resas:[
   M('s2_hhi_resas','産業集中度（HHI・付加価値ベース、産業中分類38）','（無次元）',3,'s2_hhi_resas',null,1,
    '産業中分類38産業の付加価値額構成比の二乗和（分母は38産業の付加価値額合計）。'
    +'1に近いほど単一産業依存、低いほど多様。市区町村・政令指定都市は産業中分類別データ（遅延読み込み）から、'
    +'都道府県はD群で追加された都道府県別産業中分類付加価値額から算出する。材料が欠ける地域は欠測。'+RESAS_DEF,
    {ext:'resas_industry'}),
   M('s2_max_ind_share_resas','最大産業構成比（付加価値・産業中分類38）','%',1,'s2_max_ind_share_resas',null,100,
    '産業中分類38産業のうち最大の付加価値額構成比（分母は38産業の付加価値額合計）×100。'
    +'材料・対象は産業集中度（HHI・付加価値ベース）と同じ。'+RESAS_DEF,
    {ext:'resas_industry'}),
   M('s2_investment_local_rate_resas','民間投資の地域内支出率','%',1,
    'spending_investment_area','spending_investment_resident',100,
    '民間投資額（地域内ベース）÷民間投資額（地域企業ベース）×100。'
    +'100%超は域外からの投資流入、未満は域外への流出。定義は既存の民間消費の地域内支出率と揃えた。'+RESAS_DEF),
   M('s2_spending_local_rate_resas','総支出の地域内率','%',1,
    'spending_total_area','spending_total_resident',100,
    '総支出（地域内ベース）÷総支出（地域住民・企業ベース）×100。'
    +'100%超は域外からの支出流入、未満は域外への流出。'+RESAS_DEF),
   M('s2_income_balance_rate_resas','所得の地域内収支率','%',1,
    'income_total_balance','income_total_resident',100,
    '総所得（地域内収支）÷総所得（地域住民ベース）×100。負は通勤等による所得の域外流出超過を示す。'+RESAS_DEF),
   M('s2_employee_income_share_resas','雇用者所得構成比（地域住民ベース）','%',1,
    'income_employee_resident','income_total_resident',100,
    '雇用者所得（地域住民ベース）÷総所得（地域住民ベース）×100。'+RESAS_DEF)
  ],
  kakei:[
   M('s2_share_housing','費目構成比：住居（二人以上）','%',1,'housing','cons',100,
    '住居費÷消費支出×100。'+KAKEI_SHARE_DEF),
   M('s2_share_utilities','費目構成比：光熱・水道（二人以上）','%',1,'utilities','cons',100,
    '光熱・水道費÷消費支出×100。'+KAKEI_SHARE_DEF),
   M('s2_share_transport','費目構成比：交通・通信（二人以上）','%',1,'transport','cons',100,
    '交通・通信費÷消費支出×100。'+KAKEI_SHARE_DEF),
   M('s2_share_education','費目構成比：教育（二人以上）','%',1,'education','cons',100,
    '教育費÷消費支出×100。'+KAKEI_SHARE_DEF),
   M('s2_share_culture','費目構成比：教養娯楽（二人以上）','%',1,'culture','cons',100,
    '教養娯楽費÷消費支出×100。'+KAKEI_SHARE_DEF),
   M('s2_share_medical','費目構成比：保健医療（二人以上）','%',1,'medical','cons',100,
    '保健医療費÷消費支出×100。'+KAKEI_SHARE_DEF),
   M('s2_cons_per_person','1人当たり消費支出（二人以上・月）','円',0,'cons','hh_size',1,
    '消費支出（二人以上の世帯・月）÷世帯人員。世帯規模調整後の消費水準。'+KAKEI_SHARE_DEF),
   M('s2_w_noncons_rate','非消費支出率（勤労者世帯）','%',1,'w_noncons','w_income',100,
    '非消費支出（勤労者世帯・月）÷実収入（勤労者世帯・月）×100。税・社会保険料等の負担の重さ。'
    +'母集団は勤労者世帯で、二人以上の世帯全体とは異なる。2020〜2025年、調査市町村のみ（対象外は無色）。'),
   M('s2_w_head_income_share','世帯主収入割合（勤労者世帯・実収入比）','%',1,'w_head_income','w_income',100,
    '世帯主収入（勤労者世帯・月）÷実収入（勤労者世帯・月）×100。収入の世帯主依存度。'
    +'母集団は勤労者世帯で、二人以上の世帯全体とは異なる。2020〜2025年、調査市町村のみ（対象外は無色）。'),
   M('s2_saving_income_ratio','貯蓄の年間収入比（52市）','倍',2,'d_cho_saving','d_cho_annual_income',1,
    '貯蓄現在高（年末・二人以上の世帯）÷年間収入。家計バランスシートの健全性の目安。'+KAKEI_D_DEF),
   M('s2_debt_income_ratio','負債の年間収入比（52市）','倍',2,'d_cho_debt','d_cho_annual_income',1,
    '負債現在高（年末・二人以上の世帯）÷年間収入。'+KAKEI_D_DEF),
   M('s2_housing_debt_share','住宅・土地負債割合（52市）','%',1,'d_cho_housing_debt','d_cho_debt',100,
    '住宅・土地のための負債現在高÷負債現在高×100。負債現在高が0の場合は欠測。'+KAKEI_D_DEF)
  ],
  roudou:[
   M('s2_hourly_wage','時間当たり所定内給与（一般労働者）','円',0,'wage_sched','work_hours',1000,
    '所定内給与額（6月、千円）÷所定内実労働時間（6月）×1000（円換算）。労働時間調整後の賃金水準。'+ROUDOU_DEF),
   M('s2_bonus_months','賞与月数（年間賞与÷所定内給与）','か月',2,'bonus','wage_sched',1,
    '年間賞与その他特別給与額÷所定内給与額（6月分）。賞与は前年1年間の支給額で、'
    +'6月分給与との調査時点のずれがある。'+ROUDOU_DEF),
   M('s2_overtime_share','超過労働時間割合','%',1,'overtime','s2_total_hours',100,
    '超過実労働時間÷（所定内実労働時間＋超過実労働時間）×100（6月）。残業の重さ。'+ROUDOU_DEF),
   M('s2_scale_wage_gap','企業規模間賃金格差（10〜99人÷1,000人以上）','%',1,
    'd_scale_10_99_total','d_scale_1000_total',100,
    '企業規模10〜99人の所定内給与額（男女計・産業計）÷同1,000人以上×100。'+ROUDOU_D_DEF),
   M('s2_age_wage_curve','年齢賃金カーブ（50〜54歳÷20〜24歳）','%',1,
    'd_age_total_50～54歳','d_age_total_20～24歳',100,
    '50〜54歳の所定内給与額（男女計）÷20〜24歳×100。年功的な賃金上昇の度合い。'+ROUDOU_D_DEF),
   M('s2_parttime_wage_ratio','短時間／一般の時間当たり賃金比','%',1,
    'd_parttime_産業計_total','s2_hourly_general',100,
    '短時間労働者の1時間当たり所定内給与額（産業計・男女計、公表値）÷一般労働者の時間当たり所定内給与'
    +'（所定内給与額÷所定内実労働時間で算出）×100。短時間は公表の時間当たり値、一般は算出値で定義を揃えた。'
    +ROUDOU_D_DEF)
  ]
 };

 function inject(tab,data){
  if(!data||data._s2Merged||!DEFS[tab])return data;
  data._s2Merged=1;
  var fieldSet={};
  (data.fields||[]).forEach(function(f){fieldSet[f]=1;});
  data.metrics.forEach(function(m){
   if(m.num)fieldSet[m.num]=1;
   if(m.den)fieldSet[m.den]=1;
  });
  (DERIVED[tab]||[]).forEach(function(dspec){
   var missing=dspec.requires.filter(function(f){return !fieldSet[f];});
   if(missing.length){
    window.ECONOMY_S2_SKIPPED.push(tab+': 派生フィールド '+dspec.fields.join(',')+' 材料なし '+missing.join(','));
    return;
   }
   dspec.compute(data);
   dspec.fields.forEach(function(f){fieldSet[f]=1;});
  });
  DEFS[tab].forEach(function(m){
   if(data.metrics.some(function(x){return x.key===m.key;})){
    window.ECONOMY_S2_SKIPPED.push(tab+': '+m.key+' 既存指標と重複のため追加しない');
    return;
   }
   var missing=[m.num,m.den].filter(function(f){return f&&!fieldSet[f];});
   if(missing.length){
    window.ECONOMY_S2_SKIPPED.push(tab+': '+m.key+' 材料フィールドなし '+missing.join(','));
    if(window.console&&console.warn)console.warn('[economy_secondary2] skip',tab,m.key,missing);
    return;
   }
   data.metrics.push(m);
  });
  return data;
 }

 var origEnsure=ensureData;
 ensureData=function(tab){
  var p=origEnsure(tab);
  if(!DEFS[tab])return p;
  return p.then(function(data){return inject(tab,data);});
 };

 // RESAS産業中分類別データ（遅延読み込み）マージ後に市区町村・政令市のHHIを再計算
 if(typeof ensureResasIndustry==='function'){
  var origEnsureResasIndustry=ensureResasIndustry;
  ensureResasIndustry=function(){
   return origEnsureResasIndustry().then(function(){
    var data=window.ECONOMY_RESAS;
    if(data&&data._s2Merged)computeResasHHI(data,['muni','cityAgg']);
   });
  };
 }

 // 事業所単位2019年は既存コードが指標を新規把握へ強制リセットするため、
 // 活動状態率を選択中は年次を一旦未指定に戻し、描画側の年次自動調整で2019年へ寄せる
 var ACT_KEYS=['s2_act_newly_rate','s2_act_surviving_rate','s2_act_suspended_rate','s2_act_closed_rate'];
 if(typeof draw==='function'){
  var origDraw=draw;
  draw=function(){
   try{
    if(typeof curTab!=='undefined'&&curTab==='establishment'
       &&ACT_KEYS.indexOf(curMetricKey)>=0&&curYearIdx!==null){
     var d=window.ECONOMY_ESTABLISHMENT;
     if(d&&d.years[curYearIdx]===2019)curYearIdx=null;
    }
   }catch(e){}
   return origDraw();
  };
 }

 // 小さい方が「優れている」追加指標の色反転（明るい＝小さい）
 if(window.GB&&typeof window.GB.invert==='function'&&!window.GB._s2Invert){
  var origInvert=window.GB.invert;
  var re=/産業集中度|最大産業構成比|廃業率|休業率|超過労働時間割合/;
  window.GB.invert=function(label){return origInvert(label)||re.test(label||'');};
  window.GB._s2Invert=1;
 }

 var drawer=document.getElementById('docsDrawer');
 if(drawer&&!document.getElementById('s2GroupDocs')){
  var sec=document.createElement('div');sec.id='s2GroupDocs';
  sec.innerHTML='<h3>新規2次指標（2026-12-14追加）</h3><dl>'
   +'<dt>置き場所</dt><dd>提案リスト（2026-12-14）2.5 economy.html の優先度「高」「中」の候補を、既存小タブの指標セレクタ末尾の「新規2次指標（2026-12-14追加）」グループに追加した（事業所単位6件・企業単位1件・商業7件・工場立地5件・県民計算10件・市町村民計算5件・RESAS6件・家計12件・労働6件、計58件）。全て公表値から算出した2次データで、定義・年次・注意点は各指標の定義欄に明記する。分母ゼロ・秘匿・材料欠測は欠測とし、対象外自治体は0で埋めない（無色＋「対象外／データなし」表示）。年代の異なるデータは混ぜていない。</dd>'
   +'<dt>産業集中度</dt><dd>事業所単位のHHI・最大産業構成比は産業大分類17産業の従業者構成比から算出し、2009・2012・2014・2016・2021・2024年のみ（2001年7産業・2006年15産業は分類が異なるため対象外、2019年は産業別なし）。秘匿産業（鉱業等）がある市区町村は欠測のため市区町村表示は約500〜580件で、都道府県・全国は構成比から再計算して全件表示する。RESASのHHI・最大産業構成比は産業中分類38産業の付加価値額構成比から算出し、市区町村・政令指定都市は産業中分類別データ（約21MB、選択時に遅延読み込み）、都道府県はD群で追加された都道府県別産業中分類付加価値額を用いるため都道府県表示も算出できる。既存の産業中分類別指標と同じext方式のため、右パネルの指標表には載らず地図・凡例・グラフで表示する。</dd>'
   +'<dt>活動状態率</dt><dd>2019年単年指標。分母の活動状態計は存続＋新規把握であり、休業・廃業は分母に含まれない（4率合計は100%にならない）。「新規把握」は開業と同義ではなく把握漏れの是正を含む。</dd>'
   +'<dt>商業・工場</dt><dd>卸小売比率・業態別販売額指標は秘匿自治体が欠測で、2012年有効回答ベース化・2021年法人中心化の断絶区間はグラフ破線。商業集積地区の2指標は2021年単年で商店街数0は欠測。工場立地の設備投資・建築・雇用は予定値で集計率は全数ではなく（2025年70.3%）、秘匿県は欠測。</dd>'
   +'<dt>県民・市町村民</dt><dd>産業構成比・支出構成は名目のみで算出（実質連鎖方式は加法性が成立しない）。第1〜3次産業は参考区分で、税等を含む総生産が分母のため合計は100%にならない。実質経済成長率は連鎖方式の実質水準の前年度比で、公表増減率とは丸めで僅かに異なる場合がある。市町村民計算は公表県・項目が県ごとに異なり、分子・分母の両方がある自治体のみ表示する。県民計算・市町村民計算・RESASは混ぜていない。</dd>'
   +'<dt>家計・労働</dt><dd>家計の費目構成比等は調査市町村のみで標本誤差が大きく、貯蓄・負債の年間収入比等は52市のみ対象。労働の時間当たり給与・賞与月数・超過労働時間割合は2020〜2025年・都道府県のみ。企業規模間賃金格差・年齢賃金カーブ・短時間／一般の時間当たり賃金比は、材料（D群収録の詳細表）が2020年のみのため単年指標として表示する（提案時点の想定年次2020〜2025年とは異なる実収録範囲に合わせ、定義欄にも明記した）。</dd>'
   +'<dt>色の向き</dt><dd>産業集中度・最大産業構成比・休業率・廃業率・超過労働時間割合は、小さい方が明るくなるよう色を反転している（負債・非消費支出関係は既存の反転ルールに従う）。</dd>'
   +'</dl>';
  drawer.appendChild(sec);
 }

 // 初期表示タブの最初の描画はアドオン読み込み前に始まっているため、注入後に再描画する
 if(typeof curTab!=='undefined'&&DEFS[curTab]&&typeof draw==='function'){
  setTimeout(function(){try{draw();}catch(e){}},0);
 }
})();
