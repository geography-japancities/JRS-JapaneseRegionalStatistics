/* 経済 2026-12-18追加（ECO-H4毎月勤労／H5有効求人倍率／H10課税対象所得／H8 2次指標）
   D群と同方式: 既存小タブへパッチデータを遅延読み込みしてマージ。新規小タブは作らない。 */
(function(){
'use strict';
var PATCH={
  roudou:'economy_e20261218_roudou_data.js',
  kakei:'economy_e20261218_kakei_data.js',
  enterprise:'economy_e20261218_enterprise_data.js',
  municipal:'economy_e20261218_municipal_data.js'
};
if(typeof TABS==='undefined'||typeof ensureData!=='function')return;
var promises={};
function mergePatch(tab,data,patch){
  if(!data||!patch)return data;
  data._eMerged=data._eMerged||{};
  if(data._eMerged[tab])return data;
  data._eMerged[tab]=1;
  var oldYears=data.years.slice();
  var years=oldYears.slice();
  (patch.years||[]).forEach(function(y){if(years.indexOf(y)<0)years.push(y);});
  years.sort(function(a,b){return a-b;});
  var oldIdx={},newIdx={};
  oldYears.forEach(function(y,i){oldIdx[y]=i;});
  years.forEach(function(y,i){newIdx[y]=i;});
  function remapEntity(e){
    if(!e)return e;
    var st=Array(years.length).fill(3);
    (e.st||[]).forEach(function(v,i){if(oldYears[i]!==undefined)st[newIdx[oldYears[i]]]=v;});
    e.st=st;e.f=e.f||{};
    Object.keys(e.f).forEach(function(f){
      var a=Array(years.length).fill(null),src=e.f[f]||[];
      src.forEach(function(v,i){if(oldYears[i]!==undefined)a[newIdx[oldYears[i]]]=v;});
      e.f[f]=a;
    });
    return e;
  }
  ['muni','cityAgg','pref'].forEach(function(store){
    data[store]=data[store]||{};
    Object.keys(data[store]).forEach(function(c){remapEntity(data[store][c]);});
  });
  if(data.national)remapEntity(data.national);
  data.years=years;
  data.yearMeta=data.yearMeta||{};
  if(patch.yearMeta)Object.keys(patch.yearMeta).forEach(function(y){
    var add=patch.yearMeta[y]||{},cur=data.yearMeta[y]||{};
    data.yearMeta[y]={survey:add.survey||cur.survey||'',date:add.date||cur.date,
      note:((cur.note||'')+(add.note?((cur.note?' ':'')+add.note):''))||undefined};
  });
  data.fields=data.fields||[];
  (patch.fields||[]).forEach(function(f){if(data.fields.indexOf(f)<0)data.fields.push(f);});
  var byKey={};
  data.metrics.forEach(function(m){byKey[m.key]=m;});
  (patch.metrics||[]).forEach(function(m){
    if(!byKey[m.key]){data.metrics.push(m);byKey[m.key]=m;
      [m.num,m.den].forEach(function(f){if(f&&data.fields.indexOf(f)<0)data.fields.push(f);});}
  });
  function putEntity(store,code,src){
    var e;
    if(store==='national'){
      if(!data.national)data.national={name:src.name||'全国',pref:'00',st:Array(years.length).fill(3),f:{}};
      e=data.national;
    }else{
      data[store]=data[store]||{};
      if(!data[store][code])data[store][code]={name:src.name||code,pref:src.pref||code.slice(0,2),st:Array(years.length).fill(3),f:{}};
      e=data[store][code];
      if(src.name&&!e.name)e.name=src.name;
      if(src.pref&&!e.pref)e.pref=src.pref;
    }
    e.f=e.f||{};
    if(src.st)Object.keys(src.st).forEach(function(y){if(newIdx[y]!==undefined)e.st[newIdx[y]]=src.st[y];});
    if(src.f)Object.keys(src.f).forEach(function(f){
      if(!e.f[f])e.f[f]=Array(years.length).fill(null);
      Object.keys(src.f[f]||{}).forEach(function(y){if(newIdx[y]!==undefined)e.f[f][newIdx[y]]=src.f[f][y];});
      if(data.fields.indexOf(f)<0)data.fields.push(f);
    });
  }
  ['muni','cityAgg','pref'].forEach(function(store){
    var srcs=(patch.entities||{})[store]||{};
    Object.keys(srcs).forEach(function(c){putEntity(store,c,srcs[c]);});
  });
  if(patch.entities&&patch.entities.national)putEntity('national','00',patch.entities.national);
  if(patch.mapNoteAppend){
    if(data.mapNote&&data.mapNote.indexOf(patch.mapNoteAppend)<0)data.mapNote=data.mapNote+' '+patch.mapNoteAppend;
    else if(!data.mapNote)data.mapNote=patch.mapNoteAppend;
  }
  if(patch.prefStatus){
    data.prefStatus=data.prefStatus||{};
    Object.keys(patch.prefStatus).forEach(function(pc){data.prefStatus[pc]=patch.prefStatus[pc];});
  }
  return data;
}
/* ECO-H8 2次指標「低」残り */
function addSecondary(tab,data){
  if(!data||data._e8)return data;
  data._e8=1;
  var byKey={};data.metrics.forEach(function(m){byKey[m.key]=m;});
  function addMetric(m){if(!byKey[m.key]){data.metrics.push(m);byKey[m.key]=m;}}
  if(tab==='commerce'){
    addMetric({key:'wholesale_turnover',label:'卸売業 商品回転率（年間商品販売額÷商品手持額）［2次］',unit:'倍',dec:2,tag:2,
      num:'wholesale_sales',den:'wholesale_inventory',mult:1,group:'2次指標（2026-12-18追加）',
      def:'卸売業年間商品販売額÷卸売業商品手持額。商品手持額の公表がある年のみ算出（欠測年は無色）。販売額は年間フロー、手持額は調査時点ストックのため回転率は近似。'});
    addMetric({key:'retail_turnover',label:'小売業 商品回転率（年間商品販売額÷商品手持額）［2次］',unit:'倍',dec:2,tag:2,
      num:'retail_sales',den:'retail_inventory',mult:1,group:'2次指標（2026-12-18追加）',
      def:'小売業年間商品販売額÷小売業商品手持額。商品手持額の公表がある年のみ算出（欠測年は無色）。'});
  }
  if(tab==='cpi'){
    addMetric({key:'chi_gap_rent',label:'物価地域差指数の差（総合−家賃を除く総合）［2次］',unit:'ポイント',dec:1,tag:2,
      num:'chi_gap_rent',mult:1,group:'2次指標（2026-12-18追加）',
      def:'消費者物価地域差指数（全国平均=100）の総合−家賃を除く総合。指数ポイント差であり物価上昇率ではない。正は家賃が総合水準を押し上げていることを示す。'});
    addMetric({key:'chi_gap_food',label:'物価地域差指数の差（食料−総合）［2次］',unit:'ポイント',dec:1,tag:2,
      num:'chi_gap_food',mult:1,group:'2次指標（2026-12-18追加）',
      def:'消費者物価地域差指数（全国平均=100）の食料−総合。指数ポイント差であり物価上昇率ではない。'});
    ['muni','cityAgg','pref'].forEach(function(store){
      Object.values(data[store]||{}).forEach(function(e){
        if(!e.f)return;
        e.f.chi_gap_rent=data.years.map(function(y,i){
          var a=(e.f.chi_all||[])[i],b=(e.f.chi_norent||[])[i];
          return (a==null||b==null)?null:Math.round((a-b)*10)/10;
        });
        e.f.chi_gap_food=data.years.map(function(y,i){
          var a=(e.f.chi_food||[])[i],b=(e.f.chi_all||[])[i];
          return (a==null||b==null)?null:Math.round((a-b)*10)/10;
        });
      });
    });
    if(data.national&&data.national.f){
      var e=data.national;
      e.f.chi_gap_rent=data.years.map(function(y,i){var a=(e.f.chi_all||[])[i],b=(e.f.chi_norent||[])[i];return (a==null||b==null)?null:Math.round((a-b)*10)/10;});
      e.f.chi_gap_food=data.years.map(function(y,i){var a=(e.f.chi_food||[])[i],b=(e.f.chi_all||[])[i];return (a==null||b==null)?null:Math.round((a-b)*10)/10;});
    }
  }
  return data;
}
var origEnsure=ensureData;
ensureData=function(tab){
  var p=origEnsure(tab);
  if(tab==='commerce'||tab==='cpi')p=p.then(function(data){return addSecondary(tab,data);});
  if(!PATCH[tab])return p;
  return p.then(function(data){
    if(data&&data._eMerged&&data._eMerged[tab])return data;
    if(!promises[tab]){
      promises[tab]=loadScript(PATCH[tab]).then(function(){
        var all=window.ECONOMY_E_PATCHES||{};
        return mergePatch(tab,data,all[tab]);
      }).catch(function(){return data;});
    }
    return promises[tab].then(function(){return data;});
  });
};
var drawer=document.getElementById('docsDrawer');
if(drawer&&!document.getElementById('eGroupDocs')){
  var sec=document.createElement('div');sec.id='eGroupDocs';
  sec.innerHTML='<h3>労働・家計・企業・市町村民計算 2026-12-18追加（ECO-H1/H2/H4/H5/H6/H7/H8/H10）</h3><dl>'
   +'<dt>毎月勤労統計・地方調査（労働・賃金タブ）</dt><dd>厚生労働省「毎月勤労統計調査 地方調査」年平均2020〜2025年、事業所規模5人以上・調査産業計の常用労働者数・総実労働時間・所定外労働時間・現金給与総額・きまって支給する給与・特別給与を都道府県別に追加した。全国値は全国調査の値で都道府県の合計・平均ではない。賃金構造基本統計調査とは定義が異なるため接続していない。</dd>'
   +'<dt>有効求人倍率（労働・賃金タブ）</dt><dd>厚生労働省「一般職業紹介状況」雇用関係指標（年度）第1〜3表2011〜2025年度から、受理地別の有効求人数・有効求職者数（年度計）と、その比である有効求人倍率（2次・算出）を追加した。公式の月次季節調整値・年平均倍率とは算出方法が異なる。ハローワーク経由の求人・求職のみが対象。2024年3月29日の訂正公表後の表を使用。</dd>'
   +'<dt>課税対象所得（家計タブ）</dt><dd>総務省「市町村税課税状況等の調」令和6年度（2024年度）第11表市町村別内訳（市町村民税分）から、全1,741市区町村の所得割納税義務者数・課税対象所得・課税標準額・所得割額と、納税義務者1人当たり課税対象所得（2次）を追加した。課税対象所得は所得控除前の金額で、対象は納税義務者に限られるため平均年間収入ではない。政令指定都市は市単位値（区には市単位値を表示し区別内訳ではない）、東京特別区は区別値。財政タブの税収とは別指標。</dd>'
   +'<dt>2次指標（ECO-H8）</dt><dd>商業タブに卸売業・小売業の商品回転率（年間商品販売額÷商品手持額、公表年のみ）、物価タブに物価地域差指数の差（総合−家賃を除く総合、食料−総合。指数ポイント差で上昇率ではない）を追加した。</dd>'
   +'<dt>就業構造基本調査2022年（労働・賃金タブ）</dt><dd>総務省統計局「令和4年就業構造基本調査」地域編（2022年10月1日現在、居住地ベースの標本推計）から、都道府県47・対象市（政令指定都市・県庁所在市・人口30万人以上の市、特別区部含む）の有業者数・非正規雇用割合（雇用者が分母）・テレワーク実施割合・副業割合・転職希望割合・女性管理職割合を追加した。対象外の市区町村は無色＋対象外表示（0埋めなし）。労働力調査のモデル推計や経済センサスの事業所所在地ベース従業者数とは母集団が異なる。</dd>'
   +'<dt>全国家計構造調査2024年（家計タブ）</dt><dd>総務省統計局「令和6年全国家計構造調査」総世帯・全世帯から、都道府県47と人口15万人以上市（政令指定都市は市単位値で区に表示、特別区部は区部計）の年間収入・可処分所得・消費支出内訳・貯蓄／負債現在高・住宅土地負債等と、食料費割合・貯蓄／年間収入比（2次）を追加した。対象外市区町村は対象外表示。県内経済圏の値は市区町村へ配分していない。標本調査で集計世帯数が小さい市は標本誤差が大きい。表ごとに公表日が異なる（家計収支2025年12月、所得・資産は2026年公表分を含むe-Stat収録ファイル時点）。</dd>'
   +'<dt>企業活動基本調査（企業単位タブ）</dt><dd>経済産業省「企業活動基本調査」確報 第16表から、2022・2023年度実績の都道府県別（本社・本店所在地）企業数・従業者数・売上高・付加価値額・営業利益等と付加価値率・営業利益率（2次）を追加した。対象は従業者50人以上かつ資本金3,000万円以上の会社で全企業ではない。市区町村値は公表がないため都道府県表示のみ。</dd>'
   +'<dt>市町村民計算の補完（市町村民計算タブ）</dt><dd>公表済みで原典未取得だった6県のうち、山梨県（2015・2020年度）、奈良県（2021・2022年度）、岐阜県（2023年度）を各県報告書PDFの統計表から収録した（市町村内総生産・市町村民所得・1人当たり市町村民所得等）。いずれも県民経済計算を指標で按分した推計値で、県ごとに推計方法と収録年度が異なるため県をまたいだ単純比較には注意。鳥取・島根・岡山県は原典統計表（Excel／市町村別表）を特定できず未収録で、データなし表示（0埋めなし）。</dd>'
   +'</dl>';
  drawer.appendChild(sec);
}
if(typeof curTab!=='undefined'&&(PATCH[curTab]||curTab==='commerce'||curTab==='cpi')&&typeof draw==='function'){
  setTimeout(function(){try{draw();}catch(e){}},0);
}
})();
