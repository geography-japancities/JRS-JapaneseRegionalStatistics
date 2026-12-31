// 教育強化 汎用ビューア（2026-12-18）education_extra_data.js は遅延読込
(function(){
'use strict';
var REG=window.EDUCATION_EXTRA_REGISTRY||{};
var VIEWS={
 'edu-points':['e_h6_school_points_transplant','e_h6_school_points_by_type','e_h6_school_access'],
 'edu-detail':['eh1_elementary','eh1_juniorhigh','eh1_other','em3_special_class','em8_school_size_muni'],
 'edu-grad':['eh2_graduation_muni','eh2_tokushi_graduation','el4_hs_employment'],
 'edu-issue':['eh3_problem_behavior','em3_tsukyu','em4_japanese_instruction'],
 'edu-achieve':['eh4_achievement'],
 'edu-childcare-ext':['e_m6_childcare_age_muni','e_m6_daredemo_2025fy'],
 'edu-higher':['eh5_higher_ed','el3_parttime_correspondence','em8_school_size_dist'],
 'edu-lifelong':['e_m5_social_education_usage_pref','lifelong_learning'],
 'edu-env':['e_h7_ict_muni','e_h7_ict_pref','e_h8_seismic_pref','e_h8_seismic_unfinished_muni'],
 'edu-lunch-fin':['e_m1_school_lunch_pref','e_m2_local_education_finance_pref'],
 'edu-admin-health':['edu_admin','school_health','em7_teacher']
};
var state={}; // view -> {ds, mi}
var loading=null;
function $(id){return document.getElementById(id);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function fmt(v,dec){if(v==null||!isFinite(v))return'データなし';return Number(v).toLocaleString('ja-JP',{minimumFractionDigits:dec||0,maximumFractionDigits:dec||0});}
function ensureData(){
 if(window.EDUCATION_EXTRA_DATA)return Promise.resolve();
 if(!loading)loading=new Promise(function(res,rej){
  var s=document.createElement('script');s.src='education_extra_data.js?v=20261218';
  s.onload=function(){res();};s.onerror=function(){loading=null;rej(new Error('データファイル education_extra_data.js が見つかりません。HTMLと同じフォルダに置いてください。'));};
  document.head.appendChild(s);});
 return loading;
}
function cur(view){
 var list=VIEWS[view]||[];
 if(!state[view]||list.indexOf(state[view].ds)<0)state[view]={ds:list[0],mi:0};
 return state[view];
}
function rowFor(ds,code){
 var d=(window.EDUCATION_EXTRA_DATA||{})[ds.key];if(!d)return null;
 if(d.rows[code])return d.rows[code];
 if(ds.unit==='pref'||ds.unit==='pref_city')return d.rows[code.slice(0,2)]||null;
 return null;
}
function prefRow(ds,prefCode){
 var d=(window.EDUCATION_EXTRA_DATA||{})[ds.key];if(!d)return null;
 if(d.rows[prefCode])return d.rows[prefCode];
 // muni: dec0・1次のみ県内合計、それ以外は対象外
 var out=new Array(ds.metrics.length).fill(null),any=false;
 Object.keys(d.rows).forEach(function(c){
  if(c.slice(0,2)!==prefCode||c.length!==5)return;
  d.rows[c].forEach(function(v,i){
   var m=ds.metrics[i];
   if(v!=null&&m.tag===1&&(m.dec||0)===0&&!/率|割合|当たり|平均|%/.test(m.label+m.unit)){out[i]=(out[i]||0)+v;any=true;}
  });});
 return any?out:null;
}
function valueFor(ds,mi,code,isPref){
 var row=isPref?prefRow(ds,code):rowFor(ds,code);
 return row?row[mi]:null;
}
function breaks(vals){
 var a=vals.filter(function(v){return v!=null&&isFinite(v);}).sort(function(x,y){return x-y;});
 if(!a.length)return[];
 var b=[];for(var i=1;i<5;i++){var v=a[Math.floor(a.length*i/5)];if(b.indexOf(v)<0)b.push(v);}
 return b;
}
var PAL=['#fde8c8','#f9c784','#f39c4a','#e06a1f','#b33a12'];
var PAL_N=['#dbe7f5','#a9c6e8','#6f9fd8','#3f74b8','#1d4e79'];
var PAL_D=['#2e6fb7','#8fb8dd','#e8e8e8','#e8a08f','#c0392b'];
function color(v,b,metric,light){
 if(v==null||!isFinite(v))return light?'#d9dee6':'#39424e';
 var pal=metric.neutral?PAL_N:PAL;
 if(/差/.test(metric.label))pal=PAL_D;
 var i=0;while(i<b.length&&v>=b[i])i++;
 return pal[Math.min(i,pal.length-1)];
}
function buildControls(view){
 var wrap=$('ctlEduExtra');if(!wrap)return;
 var st=cur(view),list=VIEWS[view]||[];
 wrap.innerHTML='<span>データセット <select id="eduExtraDs"></select></span> <span>地図の指標 <select id="eduExtraMetric"></select></span>';
 var dsSel=$('eduExtraDs'),mSel=$('eduExtraMetric');
 list.forEach(function(k){var o=document.createElement('option');o.value=k;var um=(REG[k].unit==='pref'||REG[k].unit==='pref_city')?'［県単位］':'';o.textContent=REG[k].name+um+'（'+REG[k].status+'）';dsSel.appendChild(o);});
 dsSel.value=st.ds;
 function fillMetrics(){
  var ds=REG[st.ds];mSel.innerHTML='';
  ds.metrics.forEach(function(m,i){var o=document.createElement('option');o.value=i;o.textContent=m.label+' ［'+m.tag+'次'+(m.estimate?'・推計':'')+'］';mSel.appendChild(o);});
  if(st.mi>=ds.metrics.length)st.mi=0;mSel.value=st.mi;
 }
 fillMetrics();
 dsSel.addEventListener('change',function(){st.ds=dsSel.value;st.mi=0;fillMetrics();draw();if(window.lastFeatureRef)showInfo(lastFeature);});
 mSel.addEventListener('change',function(){st.mi=+mSel.value;draw();if(window.lastFeatureRef)showInfo(lastFeature);});
}
window.EDU_EXTRA_VIEWS=VIEWS;
window.eduExtraBuildControls=buildControls;
window.drawEduExtra=function(view){
 var st=cur(view),ds=REG[st.ds];
 if(!ds)return;
 buildControls(view);
 if(!window.EDUCATION_EXTRA_DATA){
  $('msg').textContent='データを読み込んでいます…';
  ensureData().then(function(){if(window.__eduView===view)window.drawEduExtra(view);})
   .catch(function(e){$('msg').textContent=e.message;});
  return;
 }
 var mi=st.mi,metric=ds.metrics[mi];
 var isPrefData=(ds.unit==='pref'||ds.unit==='pref_city');
 var isPref=isPrefData||unitMode==='pref';
 var unitSel=document.getElementById('unitSel');
 if(unitSel){unitSel.disabled=isPrefData;
  unitSel.title=isPrefData?'このデータは都道府県単位のため、市区町村表示には切り替えられません':'';}
 var light=document.documentElement.getAttribute('data-theme')==='light';
 if(layer){layer.remove();layer=null;}
 if(distLayer){distLayer.remove();distLayer=null;}
 function paint(){
  var gj=isPref?window.PREF_GJ:GJ;
  var vals=gj.features.map(function(f){return valueFor(ds,mi,f.properties.code,isPref);});
  var pairs=gj.features.map(function(f,i){return [f.properties.code,vals[i]];}).filter(function(p){return p[1]!=null;});
  if(window.GeoFocus)GeoFocus.setMother({pairs:pairs,unit:metric.unit||'',fmt:function(x){return fmt(x,metric.dec);}});
  var arr=pairs.map(function(p){return p[1];}).sort(function(a,b){return a-b;});
  var uniq=[];arr.forEach(function(v){if(!uniq.length||uniq[uniq.length-1]!==v)uniq.push(v);});
  var counts={};arr.forEach(function(v){counts[v]=(counts[v]||0)+1;});
  var mode='quantile',b=[];
  if(uniq.length&&uniq.every(function(v){return v===0||v===1;}))mode='binary';
  else if(uniq.length>1&&uniq.length<=7&&uniq.every(function(v){return Number.isInteger(v);})&&uniq[uniq.length-1]<=10)mode='discrete';
  else if(arr.length>1){
   for(var bi=1;bi<5;bi++){var bv=arr[Math.floor(arr.length*bi/5)];
    if(bv>arr[0]&&bv<arr[arr.length-1]&&b.indexOf(bv)<0)b.push(bv);}
   if(b.length<=1&&uniq.every(function(v){return Number.isInteger(v);}))
    b=[1,2,3,5,10,20,50].filter(function(x){return x>arr[0]&&x<arr[arr.length-1];});
  }
  var nClass=mode==='binary'?2:(mode==='discrete'?uniq.length:b.length+1);
  var pal=metric.neutral?PAL_N:PAL;
  if(/差/.test(metric.label))pal=PAL_D;
  function palAt(p){return pal[Math.min(pal.length-1,Math.max(0,Math.round(p*(pal.length-1))))];}
  function classOf(v){
   if(mode==='binary')return v>=1?1:0;
   if(mode==='discrete')return Math.max(0,uniq.indexOf(v));
   var c=0;while(c<b.length&&v>=b[c])c++;return c;
  }
  function colOf(v){
   if(v==null||!isFinite(v))return light?'#d9dee6':'#39424e';
   if(mode==='binary')return v>=1?palAt(1):'#2e3a4d';
   return palAt(nClass<=1?0.6:classOf(v)/(nClass-1));
  }
  layer=L.geoJSON(gj,{
   style:function(f){var v=valueFor(ds,mi,f.properties.code,isPref);
    return{color:light?'#ffffff':'#0b1220',weight:isPref?0.8:0.5,fillColor:colOf(v),fillOpacity:0.88};},
   onEachFeature:function(f,l){l.on('click',function(){
    if(selected)layer.resetStyle(selected);
    selected=l;l.setStyle({color:'#ffd94d',weight:2.5,fillOpacity:0.92});l.bringToFront();
    lastFeature=f;showInfo(f);});}
  }).addTo(map);
  var lg='<span>'+esc(metric.label)+'（'+esc(metric.unit)+'）［'+metric.tag+'次'+(metric.estimate?'・推計':'')+'］'+(isPrefData?'／県の値':'')+'／時点：'+esc(ds.date||'')+'</span> ';
  function sw(c){return '<span style="display:inline-block;width:12px;height:12px;background:'+c+';margin:0 2px 0 8px"></span>';}
  if(mode==='binary'){
   lg+=sw(palAt(1))+'あり（'+(counts[1]||0).toLocaleString('ja-JP')+'件）'+sw('#2e3a4d')+'なし（'+(counts[0]||0).toLocaleString('ja-JP')+'件）';
  }else if(mode==='discrete'){
   uniq.forEach(function(v){lg+=sw(colOf(v))+esc(fmt(v,metric.dec))+'（'+(counts[v]||0).toLocaleString('ja-JP')+'件）';});
  }else if(arr.length){
   var integer=uniq.every(function(v){return Number.isInteger(v);});
   for(var c2=0;c2<nClass;c2++){
    var lo=c2===0?arr[0]:b[c2-1],hi=c2<b.length?b[c2]:null;
    var label=hi==null?fmt(lo,metric.dec)+'以上':(integer?(hi-lo<=1?fmt(lo,metric.dec):fmt(lo,metric.dec)+'〜'+fmt(hi-1,metric.dec)):fmt(lo,metric.dec)+'〜'+fmt(hi,metric.dec)+'未満');
    lg+=sw(palAt(nClass<=1?0.6:c2/(nClass-1)))+esc(label);
   }
  }
  lg+=sw(light?'#d9dee6':'#39424e')+'データなし・対象外（0ではありません）';
  if(metric.neutral)lg+='<div>※この指標は多い＝悪いではありません（認知・把握の積極性等も反映します）。色は中立色です。</div>';
  if(isPrefData)lg+='<div>※都道府県単位の統計です（県の境界で塗り、平均・順位の母数は47都道府県。市区町村へ按分していません'+(ds.unit==='pref_city'?'。指定都市の内訳は県をクリックすると表示します':'')+'）。</div>';
  if(isPref&&ds.unit==='muni')lg+='<div>※都道府県表示では件数系（1次・整数）のみ県内合計し、比率・当たり量は対象外（データなし）です。</div>';
  $('legend').innerHTML=lg+(window.GeoFocus?GeoFocus.legendNote(pairs,metric.unit||'',function(x){return fmt(x,metric.dec);}):'');
  $('msg').textContent=ds.name+'（'+ds.date+'）'+(isPrefData?'／県単位（母数47都道府県）':'');
 }
 if(isPref&&!window.PREF_GJ){
  $('msg').textContent='都道府県境界を読み込んでいます…';
  ensurePrefGeoEdu().then(function(){if(window.__eduView===view)paint();})
   .catch(function(e){$('msg').textContent=e.message;});
 }else paint();
};
window.showEduExtraInfo=function(view,f,basicHtml){
 var st=cur(view),ds=REG[st.ds],p=f.properties;
 var isPref=(ds.unit==='pref'||ds.unit==='pref_city'||unitMode==='pref');
 if(!window.EDUCATION_EXTRA_DATA){
  $('panel').innerHTML='<h2>'+esc(p.name)+'</h2><div class="sub">'+esc(p.pref||'')+'</div>'+basicHtml+'<p class="empty">データを読み込んでいます…</p>';
  ensureData().then(function(){if(window.__eduView===view)window.showEduExtraInfo(view,f,basicHtml);});
  return;
 }
 var row=isPref?prefRow(ds,p.code):rowFor(ds,p.code);
 var d=window.EDUCATION_EXTRA_DATA[ds.key];
 var body='<h3>'+esc(ds.name)+'</h3>';
 if(!row){
  body+='<p class="empty">対象外・データなし：この自治体の値は公表されていません（0ではありません）。'+esc(ds.notes)+'</p>';
 }else{
  body+='<table>'+ds.metrics.map(function(m,i){
   var nat=d.national?d.national[i]:null;
   return '<tr><td class="k">'+esc(m.label)+' <span class="dtag t'+m.tag+'">'+m.tag+'次'+(m.estimate?'・推計':'')+'</span></td><td>'+fmt(row[i],m.dec)+(m.unit?' '+esc(m.unit):'')+(nat!=null?'（全国 '+fmt(nat,m.dec)+'）':'')+'</td></tr>';
  }).join('')+'</table>';
 }
 if(ds.unit==='pref_city'&&row){
  var cityCodes=Object.keys(d.rows).filter(function(c){return c.length===5&&c.slice(0,2)===p.code.slice(0,2);});
  if(cityCodes.length){
   body+='<h3>指定都市の内訳（県の値の内数）</h3><table>'+cityCodes.map(function(c){
    return '<tr><td class="k">'+esc(c)+'</td><td>'+fmt(d.rows[c][st.mi],ds.metrics[st.mi].dec)+(ds.metrics[st.mi].unit?' '+esc(ds.metrics[st.mi].unit):'')+'</td></tr>';
   }).join('')+'</table><p class="empty">指定都市の値は県の値に含まれます。平均・順位では県47件だけを数え、二重に数えていません。</p>';
  }
 }
 body+='<div class="sub">定義：'+esc(ds.definition)+'<br>出典：'+esc(ds.source)+'<br>時点：'+esc(ds.date)+'<br>注釈：'+esc(ds.notes)+'</div>';
 $('panel').innerHTML='<h2>'+esc(p.name)+'</h2><div class="sub">'+esc(p.pref||'都道府県表示')+'</div>'+basicHtml+body;
};
// データについてドロワーへ全データセット説明を追加
document.addEventListener('DOMContentLoaded',function(){
 var dr=document.getElementById('docsDrawer');if(!dr)return;
 var html='<h3>教育強化（2026-12-18追加）</h3><dl>';
 Object.keys(REG).forEach(function(k){var ds=REG[k];
  html+='<dt>'+esc(ds.name)+'（'+esc(ds.ids.join('・'))+'／'+esc(ds.status)+'）</dt><dd>定義：'+esc(ds.definition)+' 出典：'+esc(ds.source)+' 時点：'+esc(ds.date)+' 注釈：'+esc(ds.notes)+'</dd>';});
 html+='</dl>';
 dr.insertAdjacentHTML('beforeend',html);
});
})();
