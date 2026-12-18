/* 住宅・土地 2026-12-18追加（HOU-H1/H9＋中タブ整理）
   HOU-H1: 住宅・土地統計2023・2018年 市区表（基本集計・構造等集計）から主指標化。
           対象は全国・都道府県・市区のみで町村は対象外（0埋めなし）。
   HOU-H9: 共益費家賃比・建築時期不詳割合（残差・2次）。
   中タブ: 住宅ストック・世帯（5小タブ）／土地・着工・限定表（B群4小タブ）。最大7厳守。 */
(function(){
'use strict';
if(typeof TABS==='undefined'||typeof METRICS==='undefined')return;
TABS.living={label:'住環境・リフォーム・耐震'};
var nav=document.querySelector('#subtabs span')||document.getElementById('subtabs');
if(nav&&!nav.querySelector('a[data-view="living"]')){
  var a=document.createElement('a');
  a.href='#housing-living';a.dataset.view='living';a.textContent='住環境・リフォーム・耐震';
  a.addEventListener('click',function(e){e.preventDefault();setTab('living');});
  nav.appendChild(a);
}
var PERIOD='（対象期間は2023年調査が2019年以降、2018年調査が2014年以降）';
var LIVING=[
 ['hx_reform_rate','リフォーム工事をした持ち家の割合'+PERIOD,'reform_num','reform_den'],
 ['hx_diag_rate','耐震診断をした持ち家の割合'+PERIOD,'diag_num','diag_den'],
 ['hx_diag_secured_rate','耐震診断で耐震性が確保された持ち家の割合（診断実施比）','diag_secured','diag_num'],
 ['hx_retrofit_rate','耐震改修工事をした持ち家の割合'+PERIOD,'retrofit_num','retrofit_den'],
 ['hx_retrofit_old_rate','1980年以前建築の持ち家で耐震改修工事をした割合'+PERIOD,'retrofit_old_num','retrofit_old_den'],
 ['hx_equipwork_rate','高齢者等のための設備工事をした持ち家の割合'+PERIOD,'equipwork_num','equipwork_den'],
 ['hx_equipwork75_rate','最高齢者75歳以上の持ち家世帯で高齢者等設備工事をした割合'+PERIOD,'equipwork75_num','equipwork75_den'],
 ['hx_commute60_rate','通勤時間60分以上の割合（2019年以降入居・雇用者の主世帯）','commute60_num','commute_den'],
 ['hx_child_near_rate','子が同居・同一敷地・近居する主世帯の割合','child_near_num','child_den'],
 ['hx_income_lt300_rate','年間収入300万円未満の主世帯の割合','income_lt300','income_den'],
 ['hx_income_ge1000_rate','年間収入1,000万円以上の主世帯の割合','income_ge1000','income_den'],
 ['hx_autolock_rate','オートロック式共同住宅に住む主世帯の割合','autolock_num','household_total'],
 ['hx_day500_rate','老人デイサービスセンターまで500m未満の主世帯の割合','day500_num','day_den'],
 ['hx_day75_500_rate','最高齢者75歳以上でデイサービスまで500m未満の主世帯の割合','day75_500_num','day75_den'],
 ['hx_road_lt4_rate','敷地に接する道路の幅員4m未満の住宅の割合（2023年のみ）','road_lt4_num','road_den'],
 ['hx_road_noconnect_rate','道路に接していない住宅の割合（2023年のみ）','road_noconnect','road_den'],
 ['hx_mune_apt_share','長屋建・共同住宅のむね数に占める共同住宅の割合','mune_apt','mune_total'],
 ['hx_equip75_rate','最高齢者75歳以上で高齢者等設備がある主世帯の割合','equip75_num','equip75_den']
];
LIVING.forEach(function(d){
  METRICS.push({key:d[0],tab:'living',label:d[1],unit:'%',dec:1,src:'hx',num:d[2],den:d[3]});
});
METRICS.push({key:'hx_commute_median',tab:'living',label:'通勤時間中位数（2019年以降入居・雇用者の主世帯）',unit:'分',dec:1,src:'hx',num:'commute_median',den:null,calc:'raw'});
METRICS.push({key:'hx_rent_per_tatami',tab:'living',label:'借家（専用住宅）の1畳当たり家賃',unit:'円',dec:0,src:'hx',num:'rent_per_tatami',den:null,calc:'raw'});
METRICS.push({key:'hx_apt_per_mune',tab:'living',label:'共同住宅1むね当たり住宅数',unit:'戸',dec:2,src:'hx',num:'apt_per_mune',den:null,calc:'raw'});
/* HOU-H9 2次指標 */
METRICS.push({key:'fee_rent_ratio',tab:'household',label:'共益費・管理費の家賃比（平均共益費÷平均家賃、0円を除く）［2次］',unit:'%',dec:1,src:'bh',num:'avg_fee_excl0',den:'avg_rent_excl0',calc:'ratio100'});
METRICS.push({key:'built_unknown_rate',tab:'type',label:'建築時期不詳の割合（残差から算出）［2次］',unit:'%',dec:1,src:'t2',num:'total_occ',den:null,calc:'resid'});

var origRowOf=rowOf;
rowOf=function(code){
  var o=origRowOf(code);
  o.hx=null;
  if(window.HOUSING_HX&&window.HOUSING_HX.d[curYear]){
    var arr=window.HOUSING_HX.d[curYear][code];
    if(arr){o.hx={};window.HOUSING_HX.fields.forEach(function(f,i){o.hx[f]=arr[i];});}
  }
  return o;
};
var origEnsureMap=ensureMap;
ensureMap=function(){
  return origEnsureMap().then(function(){
    if(window.HOUSING_HX)return;
    return loadScript('housing_hx_data.js');
  });
};
var origMval=mval;
mval=function(row,m){
  var s=row[m.src];
  if(m.calc==='raw')return s?(s[m.num]==null?null:s[m.num]):null;
  if(m.calc==='ratio100'){
    if(!s||s[m.num]==null||!s[m.den])return null;
    return s[m.num]/s[m.den]*100;
  }
  if(m.calc==='resid'){
    if(!s||s.total_occ==null||s.built_le1980==null||s.built_ge1981==null||!s.total_occ)return null;
    var v=s.total_occ-s.built_le1980-s.built_ge1981;
    if(v<0)return null; /* 10単位丸めによる負の残差は欠測 */
    return v/s.total_occ*100;
  }
  return origMval(row,m);
};
/* グラフ・表表示へ living 指標を注入（2023・2018年のみ値、他年は欠測） */
if(typeof ensureGraph==='function'){
  var origEnsureGraph=ensureGraph;
  ensureGraph=function(){
    return origEnsureGraph().then(function(data){
      return ensureMap().then(function(){
        if(data._hxDerived||!window.HOUSING_HX)return data;
        data._hxDerived=1;
        var defs=LIVING.map(function(d){return{key:d[0],label:d[1]+'［市区表］',unit:'%',digits:1,tab:'living',num:d[2],den:d[3]};});
        defs.push({key:'hx_commute_median',label:'通勤時間中位数［市区表］',unit:'分',digits:1,tab:'living',num:'commute_median'});
        defs.push({key:'hx_rent_per_tatami',label:'1畳当たり家賃［市区表］',unit:'円',digits:0,tab:'living',num:'rent_per_tatami'});
        defs.push({key:'hx_apt_per_mune',label:'共同住宅1むね当たり住宅数［市区表］',unit:'戸',digits:2,tab:'living',num:'apt_per_mune'});
        defs.forEach(function(d){
          data.metrics[d.key]={label:d.label,unit:d.unit,digits:d.digits,tab:d.tab};
          Object.keys(data.muni||{}).forEach(function(code){
            var e=data.muni[code];if(!e.s)return;
            e.s[d.key]=data.years.map(function(y){
              var yd=window.HOUSING_HX.d[String(y)];if(!yd||!yd[code])return null;
              var o={};window.HOUSING_HX.fields.forEach(function(f,i){o[f]=yd[code][i];});
              if(!d.den)return o[d.num]==null?null:o[d.num];
              return (o[d.num]==null||!o[d.den])?null:Math.round(o[d.num]/o[d.den]*1000)/10;
            });
          });
        });
        /* H9 グラフ */
        data.metrics.fee_rent_ratio={label:'共益費・管理費の家賃比［2次］',unit:'%',digits:1,tab:'household'};
        data.metrics.built_unknown_rate={label:'建築時期不詳の割合（残差）［2次］',unit:'%',digits:1,tab:'type'};
        Object.values(data.muni||{}).forEach(function(e){
          if(!e.s)return;
          e.s.fee_rent_ratio=data.years.map(function(y,i){
            var a=(e.s.avg_fee_excl0||[])[i],b=(e.s.avg_rent_excl0||[])[i];
            return (a==null||!b)?null:Math.round(a/b*1000)/10;
          });
          e.s.built_unknown_rate=data.years.map(function(y,i){
            var t=(e.s.total_occ||[])[i],a=(e.s.built_le1980||[])[i],b=(e.s.built_ge1981||[])[i];
            if(t==null||a==null||b==null||!t||t-a-b<0)return null;
            return Math.round((t-a-b)/t*1000)/10;
          });
        });
        return data;
      });
    });
  };
}
/* 中タブ（最大7小タブ） */
(function(){
  var GROUPS=[['住宅ストック・世帯',['dwell','type','scale','household','living']],
              ['土地・着工・限定表',['bl-housing-detail','bl-housing-land','bl-corp','bl-constr']]];
  var sub=document.getElementById('subtabs'),tabs=document.getElementById('tabs');
  if(!sub||!tabs||document.getElementById('midtabs'))return;
  var anchors={};
  sub.querySelectorAll('a[data-view]').forEach(function(x){anchors[x.dataset.view]=x;});
  sub.querySelectorAll('a[data-blview]').forEach(function(x){anchors[x.dataset.blview]=x;});
  var groupOf={};
  GROUPS.forEach(function(g,i){g[1].forEach(function(v){groupOf[v]=i;});});
  var mid=document.createElement('nav');mid.id='midtabs';
  var midLinks=GROUPS.map(function(g,i){
    var x=document.createElement('a');x.href='#';x.textContent=g[0];
    x.addEventListener('click',function(e){
      e.preventDefault();showGroup(i);
      var first=anchors[g[1][0]];
      if(first&&!first.classList.contains('active'))first.click();
    });
    mid.appendChild(x);return x;
  });
  tabs.parentNode.insertBefore(mid,sub);
  var current=-1;
  function showGroup(i){
    if(i===current)return;current=i;
    GROUPS.forEach(function(g,gi){
      midLinks[gi].classList.toggle('active',gi===i);
      g[1].forEach(function(v){if(anchors[v])anchors[v].style.display=(gi===i)?'':'none';});
    });
  }
  function sync(){
    var act=sub.querySelector('a.active');
    var v=act?(act.dataset.view||act.dataset.blview):null;
    if(v&&groupOf[v]!==undefined)showGroup(groupOf[v]);
    else if(current<0)showGroup(0);
  }
  new MutationObserver(sync).observe(sub,{subtree:true,attributes:true,attributeFilter:['class']});
  sync();
})();
/* ドロワー追記 */
var drawer=document.getElementById('docsDrawer');
if(drawer&&!document.getElementById('hxDocs')){
  var sec=document.createElement('div');sec.id='hxDocs';
  sec.innerHTML='<h3>住宅・土地 2026-12-18追加（HOU-H1〜H9・ECO-H9）</h3><dl>'
   +'<dt>出典・対象</dt><dd>総務省統計局「住宅・土地統計調査」2023年・2018年の基本集計・構造等集計の市区表（全国・都道府県・市区）から、リフォーム・耐震診断／改修・高齢者等設備工事・通勤時間・子の居住地・年間収入階級・オートロック・デイサービス距離・道路幅員（2023年のみ）・1畳当たり家賃・むね数・高齢者等設備を主指標化した。対象は市区970自治体のみで、町村は表章対象外のため無色＋対象外表示（0埋めなし）。政令指定都市は区別値を使用し市本体行は二重計上を避けて除いた。都道府県表示は市区合計からの再計算で、公表の都道府県計（町村含む）とは一致しない。平均・中位数（通勤時間中位数・1畳当たり家賃・1むね当たり住宅数）は再計算できないため都道府県表示では出さない。</dd>'
   +'<dt>時点・期間</dt><dd>2023年調査のリフォーム・耐震・設備工事の対象期間は2019年以降、2018年調査は2014年以降で、指標名に明記した。通勤時間は調査年以前5年間に現住居へ入居した、家計を主に支える者が雇用者である主世帯が母集団。2013年以前の年次ではこの小タブの値は収録していない（灰色）。標本調査の推計値（10単位丸め）。</dd>'
   +'<dt>突合</dt><dd>都道府県行の合計が全国値と一致することを確認した（例：2023年持ち家数33,875,500戸、主世帯数55,665,000世帯。丸めにより最大500の差）。</dd>'
   +'<dt>2次指標（HOU-H9）</dt><dd>共益費・管理費の家賃比＝平均共益費（0円を除く）÷平均家賃（0円を除く）×100（世帯・家賃タブ）。建築時期不詳の割合＝（居住世帯のある住宅数−1980年以前建築−1981年以降建築）÷居住世帯のある住宅数×100の残差算出（建て方・構造・建築時期タブ）。10単位丸めで残差が負になる自治体は欠測とした。</dd>'
   +'<dt>2013・2008・1998年遡及（細分類タブ）</dt><dd>住宅・土地統計調査2013年・2008年の市区町村表の主要14表（規模・省エネ・収入・居住面積水準・家賃等）と、1998年の市区町村表23表を限定表として追加した。1998年は居住世帯の有無が5区分で2003年以降の8区分と定義が異なるため別系列として扱い、空き家内訳を無注記で接続しない。2013年は福島第一原発避難区域等が調査対象外。対象は市・区と人口1万5千人以上の町村で、対象外は無色＋対象外表示。</dd>'
   +'<dt>建築着工2025年（住宅着工・建築着工タブ）</dt><dd>建築着工統計調査2025年年次（住宅着工98表・着工建築物38表）を追加し2020〜2025年とした。着工は届出ベースで完成・入居ではない。月次・年度次とは混ぜていない。</dd>'
   +'<dt>空家法・固定資産・法人2018年・工事受注（土地・着工・限定表）</dt><dd>空家等対策の推進に関する特別措置法の施行状況（2025年3月31日現在、都道府県別。市区町村別一覧の公式公表を確認できなかったため市区町村配分なし）、固定資産の価格等の概要調書2024年度（土地・家屋・償却資産、都道府県別。評価額は市場価格ではない）、法人土地・建物基本調査2018年主要11表（都道府県・政令市）、建設工事受注動態統計2025年度（都道府県別、施工地／業者所在地を分離）を追加した。セーフティネット住宅登録戸数は時点固定の公式集計を確認できなかったため未収録。</dd>'
   +'</dl>';
  drawer.appendChild(sec);
}
if(location.hash==='#housing-living'&&typeof curTab!=='undefined'&&curTab!=='living')setTab('living');
})();
