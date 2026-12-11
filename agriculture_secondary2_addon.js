// 農業・林業・漁業 2次指標追加アドオン（2026-12-14）
// agriculture.html 本体への組み込みは <script src="agriculture_secondary2_addon.js"></script> の1行のみ。
// economy_d_addon.js と同じ方式で ensureData をラップし、主タブ
// （farming / forestry / fisheries）のデータ読み込み後に指標定義を注入する。
// 都道府県詳細タブ（agripref 等）には追加しない。
// 値は既存の仕組み通り num/den*mult で計算される。貸付耕地面積率だけは
// 分母（経営耕地面積＋貸付耕地面積）を派生フィールドとして注入する。
// 分母ゼロ・秘匿・材料欠測は null（欠測）となり、対象外自治体は0埋めしない。
(function(){
 if(typeof TABS==='undefined'||typeof ensureData!=='function')return;

 var DEFS={
  farming:[
   {key:'agri_group_rate',after:'agri_corp_rate',label:'団体（組織）経営体割合',unit:'%',dec:1,tag:2,
    num:'agri_group',den:'agri_entities',mult:100,group:'経営体',better:'high',breaks:[2020],
    def:'団体（組織）経営体数÷農業経営体数×100（2次）。2015年は組織経営体、2020年は団体経営体（法人化した家族経営体を含む）で区分が変わるため2020年破線。2010年は団体区分の収録がなく欠測。法人経営割合（2020年のみ）より長い系列で組織化を追える。'},
   {key:'sales_none_rate',after:'sales_ge1000_rate',label:'販売なし経営体割合',unit:'%',dec:1,tag:2,
    num:'sales_none',den:'agri_entities',mult:100,group:'販売金額',better:'low',
    def:'農産物販売なしの経営体数÷農業経営体数×100（2次）。2010・2015・2020年。販売なしは調査期日前1年間の販売金額による。分子は販売金額階層表のため秘匿（x）の自治体では欠測（紫）で、0ではない。分母は同年・同自治体の農業経営体総数。'},
   {key:'sales_ge500_rate',after:'sales_none_rate',label:'販売金額500万円以上割合',unit:'%',dec:1,tag:2,
    num:'sales_ge500',den:'agri_entities',mult:100,group:'販売金額',better:'high',
    def:'販売金額500万円以上の経営体数（公表階層の合算）÷農業経営体数×100（2次）。2010・2015・2020年。分子は販売金額階層表のため秘匿（x）の自治体では欠測（紫）で、0ではない。分母は同年・同自治体の農業経営体総数。'},
   {key:'upland_rate',after:'lend_area',label:'畑割合（経営耕地面積に占める）',unit:'%',dec:1,tag:2,
    num:'upland_area',den:'cult_area',mult:100,group:'耕地',better:'na',
    def:'畑（樹園地を除く）の経営耕地面積÷経営耕地面積×100（2次）。2010・2015・2020年。牧草専用地は畑の内数であり、別途加えない。田＋畑＋樹園地は経営耕地面積とほぼ一致（ha単位の四捨五入で数haの差）するため、田割合・畑割合・樹園地割合の合計は概ね100%になる。秘匿自治体は欠測。'},
   {key:'orchard_rate',after:'upland_rate',label:'樹園地割合（経営耕地面積に占める）',unit:'%',dec:1,tag:2,
    num:'orchard_area',den:'cult_area',mult:100,group:'耕地',better:'na',
    def:'樹園地の経営耕地面積÷経営耕地面積×100（2次）。2010・2015・2020年。牧草専用地は畑（樹園地を除く）の内数。田割合・畑割合・樹園地割合の合計は、ha単位の四捨五入による数haの差を除き概ね100%になる。秘匿自治体は欠測。'},
   {key:'borrow_entities_rate',after:'orchard_rate',label:'借入耕地のある経営体割合',unit:'%',dec:1,tag:2,
    num:'borrow_entities',den:'cult_entities',mult:100,group:'耕地',better:'na',
    def:'借入耕地のある経営体数÷経営耕地のある経営体数×100（2次）。2010・2015・2020年。借入耕地割合（面積ベース）と対になる広がりの指標。秘匿自治体は欠測。'},
   {key:'lend_area_rate',after:'borrow_entities_rate',label:'貸付耕地面積率',unit:'%',dec:1,tag:2,
    num:'lend_area',den:'lend_den_area',mult:100,group:'耕地',better:'na',
    def:'貸付耕地面積÷（経営耕地面積＋貸付耕地面積）×100（2次、分母は派生フィールド）。2010・2015・2020年。貸付耕地は経営耕地に含まれないため分母に加算した。借り手と貸し手の自治体が異なる場合があるため、自治体内で完結する流動化率ではない。秘匿自治体は欠測。'},
   {key:'core_workers_rate',after:'cult_per_core',label:'基幹的農業従事者割合（対農業従事者）',unit:'%',dec:1,tag:2,
    num:'core_workers',den:'workers',mult:100,group:'農業労働力',better:'na',breaks:[2020],
    def:'基幹的農業従事者数÷農業従事者数×100（2次）。2010・2015・2020年。母集団は2010・2015年が販売農家の世帯員、2020年が個人経営体の世帯員のため2020年破線。秘匿自治体は欠測。'},
   {key:'employ_65_rate',after:'core_workers_rate',label:'農業就業人口の65歳以上割合',unit:'%',dec:1,tag:2,
    num:'employ_65',den:'employ_pop',mult:100,group:'農業労働力',better:'low',
    def:'農業就業人口のうち65歳以上÷農業就業人口×100（2次）。2010・2015年のみ（2020年は農業就業人口の公表がなく欠測）。母集団は販売農家で、基幹的農業従事者の65歳以上割合とは母集団が異なる。小さい方が担い手の若さを示す。秘匿自治体は欠測。'},
   {key:'sales_farm_cult_per_farm',after:'farm_cult_area',label:'販売農家1戸当たり経営耕地面積',unit:'ha',dec:2,tag:2,
    num:'sales_farm_cult_area',den:'sales_farms',mult:1,group:'農家',better:'na',
    def:'販売農家の経営耕地面積÷販売農家数（2次）。2010・2015・2020年。農家ベースの規模で、農業経営体ベースの1経営体当たり経営耕地面積とは母集団が異なる。分子が秘匿・欠測の自治体は欠測。'},
   {key:'self_farm_rate',after:'sales_farm_rate',label:'自給的農家割合',unit:'%',dec:1,tag:2,
    num:'self_farms',den:'total_farms',mult:100,group:'農家',better:'na',
    def:'自給的農家数÷総農家数×100（2次）。2010・2015・2020年。販売農家＋自給的農家＝総農家が全自治体で一致することを確認済みのため、販売農家割合との合計は100%になる。'}
  ],
  forestry:[
   {key:'forest_corp_rate',after:'forest_corp',label:'法人経営体割合',unit:'%',dec:1,tag:2,
    num:'forest_corp',den:'forest_entities',mult:100,group:'林業経営体',better:'high',
    def:'法人経営の林業経営体数÷林業経営体数×100（2次）。2010・2020年のみ（2015年は法人区分の公表がなく欠測）。2010年は分子が秘匿（x）の自治体では欠測（紫）で、対象外ではない。'},
   {key:'forest_group_rate',after:'forest_corp_rate',label:'団体（組織）経営体割合',unit:'%',dec:1,tag:2,
    num:'forest_group',den:'forest_entities',mult:100,group:'林業経営体',better:'high',breaks:[2020],
    def:'団体（組織）林業経営体数÷林業経営体数×100（2次）。2010・2015年は組織経営体、2020年は団体経営体で区分が変わるため2020年破線。個人（家族）＋団体（組織）＝林業経営体数が全自治体で一致することを確認済み。'},
   {key:'held_entities_rate',after:'held_entities',label:'保有山林のある経営体割合',unit:'%',dec:1,tag:2,
    num:'held_entities',den:'forest_entities',mult:100,group:'保有山林',better:'na',
    def:'保有山林のある経営体数÷林業経営体数×100（2次）。2010・2015・2020年。分子は保有山林表のため秘匿（x）が多く（2020年は市区町村352件が欠測でうち350件が秘匿、大熊町・双葉町は調査欠測）、欠測は対象外ではなく秘匿（紫）として表示する。0埋めはしない。'},
   {key:'forest_borrow_rate',after:'forest_own_area',label:'借入山林割合',unit:'%',dec:1,tag:2,
    num:'forest_borrow_area',den:'held_area',mult:100,group:'保有山林',better:'na',
    def:'借入山林面積÷保有山林面積×100（2次）。2010・2015・2020年。保有山林面積は所有山林－貸付山林＋借入山林であり、借入は保有の構成要素。なお所有＋借入＋受託は保有山林面積と一致せず（受託山林は保有に含まれない）ため、受託山林割合は構成比として成立せず収録していない。秘匿自治体は欠測。'},
   {key:'timber_entities_rate',after:'timber_entities',label:'素材生産経営体割合',unit:'%',dec:1,tag:2,
    num:'timber_entities',den:'forest_entities',mult:100,group:'林業生産',better:'na',
    def:'素材生産を行った経営体数÷林業経営体数×100（2次）。2015・2020年のみ（2010年は市区町村表の公表がなく欠測）。分子が秘匿（x）の自治体は欠測（紫）。'},
   {key:'timber_per_entity',after:'timber_entities_rate',label:'素材生産量（生産経営体1当たり）',unit:'㎥',dec:0,tag:2,
    num:'timber_volume',den:'timber_entities',mult:1,group:'林業生産',better:'na',
    def:'素材生産量÷素材生産を行った経営体数（2次）。2015・2020年のみ。素材生産量は秘匿（x）が多く、値のある市区町村は約半数（2020年は966件、欠測930件のうち928件が秘匿）。素材生産経営体が0の自治体は分母ゼロで欠測。'},
   {key:'forest_contract_rate',after:'forest_contract_entities',label:'林業作業受託経営体割合',unit:'%',dec:1,tag:2,
    num:'forest_contract_entities',den:'forest_entities',mult:100,group:'林業生産',better:'na',
    def:'林業作業（植林・下刈り・間伐・主伐等）の受託を行った経営体数÷林業経営体数×100（2次）。2010・2015・2020年。分子が秘匿（x）の自治体は欠測（紫）。'},
   {key:'forest_farm_area_per_farm',after:'forest_farm_area',label:'林家1戸当たり保有山林面積',unit:'ha',dec:2,tag:2,
    num:'forest_farm_area',den:'forest_farms',mult:1,group:'林家',better:'na',
    def:'林家の保有山林面積÷林家数（2次）。2010・2015・2020年。林家は保有山林面積1ha以上の世帯で、林業経営体とは母集団が異なる。林家数の小さい都市部では値が跳ねる場合がある。分子が欠測の自治体は欠測。'},
   {key:'current_forest_rate',after:'current_forest',label:'現況森林率',unit:'%',dec:1,tag:2,
    num:'current_forest',den:'land_total',mult:100,group:'林野・森林（農山村地域調査）',better:'na',breaks:[2015],
    def:'現況森林面積÷総土地面積×100（2次）。2010・2015・2020年。林野率とは分母・定義が異なる（林野面積＝現況森林面積＋森林以外の草生地）。総土地面積は2010年と2015年以降で範囲が異なる自治体がある（北方領土等）ため2015年破線。都道府県計は市区町村合計と一致しない場合がある。'},
   {key:'forest_national_rate',after:'forest_national',label:'国有林率',unit:'%',dec:1,tag:2,
    num:'forest_national',den:'current_forest',mult:100,group:'林野・森林（農山村地域調査）',better:'na',
    def:'国有林面積（現況森林）÷現況森林面積×100（2次）。2010・2015・2020年。国有＋民有＝現況森林面積が全自治体で一致することを確認済み。現況森林面積が0の自治体は分母ゼロで欠測。'}
  ],
  fisheries:[
   {key:'fish_company_rate',after:'fish_individual_rate',label:'会社経営体割合',unit:'%',dec:1,tag:2,
    num:'fish_company',den:'fish_entities',mult:100,group:'経営体',better:'high',
    def:'会社経営体数÷漁業経営体数（海面）×100（2次）。2013・2018・2023年。対象は沿岸自治体のみで内陸は対象外（無色、0ではない）。政令指定都市は市単位、東京都特別区は区単位の公表値を表示する既存方式を継承。秘匿自治体は欠測。'},
   {key:'coastal_rate',after:'aqua_rate',label:'沿岸漁業層割合',unit:'%',dec:1,tag:2,
    num:'coastal_entities',den:'fish_entities',mult:100,group:'経営体',better:'na',
    def:'沿岸漁業層の経営体数（海面養殖層を含む）÷漁業経営体数（海面）×100（2次）。2013・2018・2023年。残りは沖合・遠洋漁業層等。対象は沿岸自治体のみで内陸は対象外（無色）。政令指定都市は市単位、東京都特別区は区単位の公表値を表示する既存方式を継承。秘匿自治体は欠測。'},
   {key:'fish_part1_rate',after:'fish_fulltime_rate',label:'第1種兼業割合（個人経営体）',unit:'%',dec:1,tag:2,
    num:'fish_part1',den:'fish_individual',mult:100,group:'専兼業',better:'na',
    def:'第1種兼業の個人経営体数÷個人経営体数×100（2次）。2013・2018・2023年。専業＋第1種兼業＋第2種兼業＝個人経営体数が全対象自治体で一致することを確認済みのため、専業割合・第2種兼業割合との合計は100%になる。内陸は対象外（無色）、政令指定都市は市単位公表。秘匿自治体は欠測。'},
   {key:'fish_part2_rate',after:'fish_part1_rate',label:'第2種兼業割合（個人経営体）',unit:'%',dec:1,tag:2,
    num:'fish_part2',den:'fish_individual',mult:100,group:'専兼業',better:'na',
    def:'第2種兼業の個人経営体数÷個人経営体数×100（2次）。2013・2018・2023年。専業＋第1種兼業＋第2種兼業＝個人経営体数が全対象自治体で一致することを確認済みのため、専業割合・第1種兼業割合との合計は100%になる。内陸は対象外（無色）、政令指定都市は市単位公表。秘匿自治体は欠測。'},
   {key:'fish_hired_rate',after:'fish_workers_hired',label:'雇われ就業者割合',unit:'%',dec:1,tag:2,
    num:'fish_workers_hired',den:'fish_workers',mult:100,group:'漁業就業者',better:'na',
    def:'漁業雇われの就業者数÷漁業就業者数×100（2次）。2013・2018・2023年。漁業就業者は満15歳以上で調査期日前1年間に自営漁業の海上作業に年間30日以上従事した者。2013年は漁業従事役員の区分がなく分母は自家漁業のみ＋漁業雇われ、2018年以降は役員を含む。内陸は対象外（無色）、政令指定都市は市単位公表。秘匿自治体は欠測。'},
   {key:'fish_new_worker_rate',after:'new_workers',label:'新規就業者率',unit:'%',dec:2,tag:2,
    num:'new_workers',den:'fish_workers',mult:100,group:'従事者',better:'na',
    def:'新規就業者数÷漁業就業者数×100（2次）。2013・2018・2023年。新規就業者は調査期日前1年間に新たに漁業を始めた者等。分母の漁業就業者は年間30日以上海上作業に従事した者で、新規就業者と母集団が完全には同一でないため、担い手流入の規模の目安として読む。就業者数の小さい自治体では値が跳ねる。内陸は対象外（無色）、政令指定都市は市単位公表。秘匿自治体は欠測。'}
  ]
 };

 function eachEntity(data,fn){
  ['muni','cityAgg','pref'].forEach(function(store){
   var s=data[store]||{};
   Object.keys(s).forEach(function(c){fn(s[c]);});
  });
  if(data.national)fn(data.national);
 }
 function inject(tab,data){
  if(!data||!DEFS[tab]||data._secondary2Merged)return data;
  data._secondary2Merged=1;
  data.fields=data.fields||[];
  if(tab==='farming'){
   // 貸付耕地面積率の分母（経営耕地面積＋貸付耕地面積）を派生フィールドとして注入
   if(data.fields.indexOf('lend_den_area')<0)data.fields.push('lend_den_area');
   eachEntity(data,function(e){
    if(!e)return;
    e.f=e.f||{};
    var cult=e.f.cult_area||[],lend=e.f.lend_area||[];
    var arr=data.years.map(function(y,i){
     var a=cult[i],b=lend[i];
     return (a===null||a===undefined||b===null||b===undefined)?null:a+b;
    });
    e.f.lend_den_area=arr;
    // 材料が秘匿の年は派生分母も秘匿として扱い、地図・パネルで秘匿表示にする
    data.years.forEach(function(y,i){
     if(arr[i]!==null)return;
     var sec=e.sec&&e.sec[String(i)];
     if(sec&&(sec.indexOf('cult_area')>=0||sec.indexOf('lend_area')>=0)
        &&sec.indexOf('lend_den_area')<0)sec.push('lend_den_area');
    });
   });
  }
  DEFS[tab].forEach(function(def){
   if(data.metrics.some(function(m){return m.key===def.key;}))return;
   var m={};
   Object.keys(def).forEach(function(k){if(k!=='after')m[k]=def[k];});
   var idx=-1;
   data.metrics.forEach(function(mm,i){if(mm.key===def.after)idx=i;});
   if(idx>=0)data.metrics.splice(idx+1,0,m);else data.metrics.push(m);
   [m.num,m.den].forEach(function(f){
    if(f&&data.fields.indexOf(f)<0)data.fields.push(f);
   });
  });
  return data;
 }

 var origEnsure=ensureData;
 ensureData=function(tab){
  return origEnsure(tab).then(function(data){return inject(tab,data);});
 };

 // 販売なし経営体割合は小さい方が明るくなるよう色の向きを反転する
 if(window.GB&&typeof window.GB.invert==='function'&&!window.GB._agriSecondary2Invert){
  var origInvert=window.GB.invert;
  window.GB.invert=function(label){
   return origInvert(label)||/販売なし経営体割合/.test(label||'');
  };
  window.GB._agriSecondary2Invert=1;
 }

 var drawer=document.getElementById('docsDrawer');
 if(drawer&&!document.getElementById('agriSecondary2Docs')){
  var sec=document.createElement('div');sec.id='agriSecondary2Docs';
  sec.innerHTML='<h3>2次指標の追加（2026-12-14）</h3><dl>'
   +'<dt>追加範囲</dt><dd>農業・林業・漁業（海面・湖沼）の主タブに、既存の1次データから算出する2次指標を計27件追加した（農業11件・林業10件・漁業6件）。都道府県詳細タブには追加していない。定義・年次・注意点は各指標の定義欄に明記した。分母ゼロ・秘匿・材料欠測は欠測とし、対象外自治体は0で埋めていない。年代の異なるデータは混ぜていない。</dd>'
   +'<dt>定義確認</dt><dd>経営耕地の地目内訳は、牧草専用地が畑（樹園地を除く）の内数であることを確認した。田＋畑＋樹園地は経営耕地面積とほぼ一致し（ha単位の四捨五入で数haの差）、3割合の合計は概ね100%になる。林業の保有山林は所有－貸付＋借入であり、所有＋借入＋受託は保有山林面積と一致しない（受託山林は保有に含まれない）ため、受託山林割合は構成比として成立せず収録していない。借入山林割合は保有の構成要素として収録した。</dd>'
   +'<dt>対象・秘匿</dt><dd>保有山林のある経営体割合など林業の保有山林表由来の指標は、欠測の多くが対象外ではなく秘匿（x）である（2020年の保有山林のある経営体数は市区町村352件が欠測でうち350件が秘匿、大熊町・双葉町は調査欠測）。素材生産量も秘匿が多く値のある市区町村は約半数。漁業は内陸が対象外（無色）で、政令指定都市は市単位、東京都特別区は区単位の公表値を表示する既存方式を継承する。新規就業者は調査期日前1年間に新たに漁業を始めた者等で、分母の漁業就業者（年間30日以上海上作業）と母集団が完全には同一でないため流入規模の目安である。</dd>'
   +'</dl>';
  drawer.appendChild(sec);
 }

 // ハッシュ直リンク・初期表示で主タブが既に描画開始していた場合は、注入後に再描画する
 if(typeof curTab!=='undefined'&&DEFS[curTab]&&typeof draw==='function'){
  setTimeout(function(){try{draw();}catch(e){}},0);
 }
})();
