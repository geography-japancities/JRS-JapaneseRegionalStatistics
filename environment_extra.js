// 環境タブ 汎用ビューア（2026-12-18新設）
// 犯罪・治安／人身安全・相談／公害・大気・水／ごみ・資源・緑／自然・気候・暑熱／生活環境・福祉。
// データ本体 environment_extra_data.js は遅延読込。都道府県・市単位統計は按分しない。
// 犯罪・相談系は提案書第6節の設計：認知件数表記・中立色（1色濃淡）・注記必須・相談と犯罪を混ぜない。
(function(){
'use strict';
var REG = window.ENVIRONMENT_EXTRA_REGISTRY || {};
var VIEWS = window.ENVIRONMENT_VIEWS || {};
var curView = Object.keys(VIEWS)[0];
var curDs = null, curMetric = 0, unitMode = 'muni', lastFeature = null;
var muniLayer = null, seq = 0, dataPromise = null;
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function fmt(v,dec){ if(v==null||isNaN(v)) return '-'; if(dec>0) return Number(v).toLocaleString('ja-JP',{minimumFractionDigits:dec,maximumFractionDigits:dec}); return Math.round(v).toLocaleString('ja-JP'); }
function meta(key){ return REG[key]; }
function dataOf(key){ return (window.ENVIRONMENT_EXTRA_DATA||{})[key] || null; }
function loadScript(src){ return new Promise(function(res,rej){ var s=document.createElement('script'); s.src=src; s.onload=res; s.onerror=function(){ rej(new Error(src+' が読み込めません（HTMLと同じフォルダに置いてください）')); }; document.head.appendChild(s); }); }
function showLoadError(src){
  /* 任意データの読み込み失敗を無言にしない（H-01, 2026-12-27） */
  var id='geoLoadError';
  var box=document.getElementById(id);
  if(!box){
    box=document.createElement('div'); box.id=id; box.setAttribute('role','alert');
    box.style.cssText='position:fixed;left:8px;right:8px;bottom:8px;z-index:9999;background:#7a1f1f;color:#fff;padding:10px 12px;border-radius:8px;font-size:13px;line-height:1.6;box-shadow:0 2px 10px rgba(0,0,0,.4)';
    document.body.appendChild(box);
  }
  box.textContent='一部のデータを読み込めませんでした（'+src+'）。表示されていない指標があります。ページを再読み込みしても直らない場合は、データファイルがHTMLと同じフォルダにあるか確認してください。';
}
if(window.__geoLoadErrorFile) showLoadError(window.__geoLoadErrorFile);
function loadData(){
  if(window.ENVIRONMENT_EXTRA_DATA) return Promise.resolve();
  if(dataPromise) return dataPromise;
  function mergeOptional(src, globalName){ return loadScript(src).then(function(){ if(window[globalName]){ Object.keys(window[globalName]).forEach(function(k){ window.ENVIRONMENT_EXTRA_DATA[k]=window[globalName][k]; }); } }).catch(function(e){ console.warn('[environment] 任意データ読み込み失敗（他は継続）:', src, e); showLoadError(src); }); }
  dataPromise = loadScript('environment_extra_data.js?v=20261218').then(function(){ return mergeOptional('environment_collect2000_data.js?v=20261220','ENVIRONMENT_COLLECT2000_DATA').then(function(){ return mergeOptional('environment_collect_rest_data.js?v=20261221','ENVIRONMENT_COLLECT_REST_DATA').then(function(){ return mergeOptional('environment_cemetery_data.js?v=20261221','ENVIRONMENT_CEMETERY_DATA').then(function(){ return mergeOptional('environment_kougai_detail_data.js?v=20261222','ENVIRONMENT_KOUGAI_DETAIL_DATA').then(function(){ return mergeOptional('environment_r37_data.js?v=20261229r37','ENVIRONMENT_R37_DATA'); }); }); }); }); }).catch(function(e){ dataPromise=null; throw e; });
  return dataPromise;
}
function ensurePref(){ return window.PREF_GJ ? Promise.resolve() : loadScript('pref_geo.js'); }
var RAMP = ['#0b2a4a','#14508c','#1f7fc1','#3fa7d6','#8fd0ee','#eaf6ff'];
function ramp(t){ var x=Math.max(0,Math.min(1,t))*(RAMP.length-1), i=Math.floor(x), fr=x-i;
  var p=function(c){ return [parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)]; };
  var a=p(RAMP[i]), b=p(RAMP[Math.min(i+1,RAMP.length-1)]);
  return 'rgb('+a.map(function(v,k){ return Math.round(v+(b[k]-v)*fr); }).join(',')+')'; }
var CITY_OF_WARD = {};
var WARD_RANGES = [['01101','01110','01100'],['04101','04105','04100'],['11101','11110','11100'],['12101','12106','12100'],
['14101','14118','14100'],['14131','14137','14130'],['14151','14153','14150'],['15101','15108','15100'],
['22101','22103','22100'],['22131','22137','22130'],['23101','23116','23100'],['26101','26111','26100'],
['27102','27128','27100'],['27141','27147','27140'],['28101','28111','28100'],['33101','33104','33100'],
['34101','34108','34100'],['40101','40109','40100'],['40131','40137','40130'],['43101','43105','43100']];
GJ.features.forEach(function(f){ var c=f.properties.code;
  for(var i=0;i<WARD_RANGES.length;i++){ if(c>=WARD_RANGES[i][0]&&c<=WARD_RANGES[i][1]){ CITY_OF_WARD[c]=WARD_RANGES[i][2]; break; } }
  if(c>='13101'&&c<='13123') CITY_OF_WARD[c]='13100';
});
function rowFor(key, code){
  var d=dataOf(key); if(!d) return null;
  var m=meta(key), rows=d.rows||{};
  if(rows[code]) return {row:rows[code]};
  if(code.length===5 && CITY_OF_WARD[code] && rows[CITY_OF_WARD[code]]) return {row:rows[CITY_OF_WARD[code]], cityValue:true};
  if(code.length===5 && rows[code.slice(0,2)]){
    if(m.unit==='pref') return {row:rows[code.slice(0,2)], prefValue:true};
    if(m.prefResidual) return {row:rows[code.slice(0,2)], prefResidual:true};
  }
  if(code.length===2 && m.unit!=='pref') return {prefAgg:true};
  return null;
}
function summable(metric){
  if(!metric) return false;
  if(metric.unit==='%'||metric.unit==='％'||metric.unit==='pt') return false;
  if(/率|比率|当たり|シェア|係数|構成比|平均|濃度|日数|時間|表明|有無|所在|変化|割合/.test(metric.label)) return false;
  return true;
}
function valueFor(key, code, mi){
  var m=meta(key), metric=m.metrics[mi], r=rowFor(key,code);
  if(!r) return null;
  if(r.prefAgg){
    if(!summable(metric)) return null;
    var rows=(dataOf(key)||{}).rows||{}, sum=0, n=0;
    Object.keys(rows).forEach(function(k){
      if(k.length!==5 || k.slice(0,2)!==code) return;
      var v=rows[k]&&rows[k][mi];
      if(v!=null && !isNaN(v)){ sum+=Number(v); n++; }
    });
    return n?sum:null;
  }
  if(!r.row) return null;
  var v=r.row[mi];
  return (v==null||isNaN(v))?null:Number(v);
}
function buildMetricSelect(){
  var m=meta(curDs);
  $('metric').innerHTML=m.metrics.map(function(mm,i){
    return '<option value="'+i+'">'+esc(mm.label)+(mm.tag===2?' ［2次］':' ［1次］')+(mm.estimate?'［推計］':'')+'</option>';
  }).join('') || '<option value="0">（地図指標なし・全国参照／未実施）</option>';
  $('metric').value=curMetric;
}
function buildDsSelect(){
  var v=VIEWS[curView];
  $('ds').innerHTML=v.ds.map(function(k){
    return '<option value="'+k+'">'+esc(meta(k)?meta(k).name:k)+'</option>';
  }).join('');
  if(v.ds.indexOf(curDs)<0) curDs=v.ds[0];
  $('ds').value=curDs; curMetric=0; buildMetricSelect();
}
function setView(view, pushHash){
  if(!VIEWS[view]) view=Object.keys(VIEWS)[0];
  curView=view;
  var mid=VIEWS[view].mid;
  document.querySelectorAll('#midtabs a').forEach(function(a){ a.classList.toggle('active',a.dataset.mid===mid); });
  document.querySelectorAll('#subtabs span[data-mid]').forEach(function(sp){ sp.style.display=(sp.dataset.mid===mid?'':'none'); });
  document.querySelectorAll('#subtabs a').forEach(function(a){ a.classList.toggle('active',a.dataset.view===view); });
  if(pushHash!==false){ try{ history.replaceState(null,'','#environment-'+view); }catch(e){} }
  buildDsSelect(); draw();
}
function panelHtml(key, f){
  var m=meta(key), d=dataOf(key)||{}, p=f.properties, code=p.code;
  var h='<h2>'+esc(p.name)+'</h2><div class="sub">'+esc(p.pref||'都道府県')+(p.area?'／面積 '+fmt(p.area,2)+' km²':'')+'</div>';
  h+='<h3>'+esc(m.name)+'［'+esc(m.status||'')+'］</h3>';
  if(!m.metrics.length){
    h+='<p class="note">'+esc(m.national||m.notes||'')+'</p>';
  } else {
    var r=rowFor(key,code);
    if(!r || (!r.row && !r.prefAgg)){
      h+='<p class="note">対象外・データなし（0ではありません）。'+esc(m.notes||'')+'</p>';
    } else {
      if(r.prefValue) h+='<p class="note">所属都道府県の値です（市区町村へ按分していません）。</p>';
      if(r.prefResidual) h+='<p class="note">都道府県残余（指定都市・中核市を除く）の値です。この自治体単独の値ではありません。</p>';
      if(r.cityValue) h+='<p class="note">市単位の値です（行政区へ按分していません）。</p>';
      if(r.prefAgg) h+='<p class="note">県内市区町村値の合計です（比率・当たり量・平均は再計算材料がないため対象外）。行のない自治体は合計に含めていません。</p>';
      h+='<table>'+m.metrics.map(function(mm,i){
        var v=valueFor(key,code,i);
        return '<tr><td>'+esc(mm.label)+(mm.tag===2?' ［2次］':' ［1次］')+(mm.estimate?'［推計］':'')+'</td><td class="v">'+(v==null?'対象外・データなし':fmt(v,mm.dec||0)+' '+esc(mm.unit||''))+'</td></tr>';
      }).join('')+'</table>';
      var names=(d.names||{})[code] || (CITY_OF_WARD[code]?(d.names||{})[CITY_OF_WARD[code]]:null) || (d.names||{})[code.slice(0,2)];
      if(names && names.length){
        h+='<h3>名称・内訳</h3><p class="note">'+names.slice(0,80).map(esc).join('／')+(names.length>80?'（ほか'+(names.length-80)+'件）':'')+'</p>';
      }
    }
  }
  h+='<p class="note">定義：'+esc(m.definition||'')+'<br>出典：'+esc(m.source||'')+'<br>時点：'+esc(m.date||'')+'<br>注釈：'+esc(m.notes||'')+'</p>';
  if(m.national) h+='<p class="note">全国・突合：'+esc(m.national)+'</p>';
  return h;
}
async function draw(){
  var mySeq=++seq, key=curDs, m=meta(key);
  if(!m){ $('msg').textContent='データセット定義が見つかりません: '+key; return; }
  try{ await loadData(); }catch(e){ if(mySeq===seq) $('msg').textContent=e.message; return; }
  if(mySeq!==seq || curDs!==key) return;
  var isPref=(unitMode==='pref');
  if(isPref || m.unit==='pref'){
    try{ await ensurePref(); }catch(e){ if(mySeq===seq) $('msg').textContent=e.message; return; }
    if(mySeq!==seq || curDs!==key) return;
  }
  if(muniLayer){ map.removeLayer(muniLayer); muniLayer=null; }
  var usePrefPolys=isPref;
  var feats=usePrefPolys?window.PREF_GJ.features:GJ.features;
  var mi=Math.min(curMetric, Math.max(0,m.metrics.length-1));
  var metric=m.metrics[mi];
  var vals={}, arr=[], pairs=[]; /* focus v1220m */
  feats.forEach(function(f){
    var v=m.metrics.length?valueFor(key,f.properties.code,mi):null;
    vals[f.properties.code]=v;
    if(v!=null && v!==0){ pairs.push([f.properties.code, v]); if(!window.GeoFocus || GeoFocus.inScale(f.properties.code)) arr.push(v); }
  });
  arr.sort(function(a,b){return a-b;});
  var cap=arr.length?arr[Math.min(arr.length-1,Math.floor(arr.length*0.98))]:0;
  var minV=arr.length?arr[0]:0;
  var diverging=minV<0;
  function color(v){
    if(v==null) return '#1a2436';
    if(diverging){
      var t=Math.max(-1,Math.min(1,v/(Math.max(Math.abs(minV),Math.abs(cap))||1)));
      return t>=0?('rgb('+Math.round(240-40*t)+','+Math.round(200-150*t)+','+Math.round(190-150*t)+')')
                 :('rgb('+Math.round(190+50*t)+','+Math.round(210+30*t)+',240)');
    }
    if(cap<=0) return ramp(0);
    return ramp(Math.sqrt(Math.max(0,v)/cap));
  }
  muniLayer=L.geoJSON(usePrefPolys?window.PREF_GJ:GJ,{
    style:function(f){ var v=vals[f.properties.code];
      return {color:'#0d1626',weight:0.4,fillColor:color(v),fillOpacity:v==null?0.5:0.85}; },
    onEachFeature:function(f,layer){ layer.on('click',function(){ lastFeature=f; $('panel').innerHTML=panelHtml(key,f); }); }
  }).addTo(map);
  var nVal=Object.keys(vals).filter(function(k){return vals[k]!=null;}).length;
  if(metric && !lastFeature){
    $('panel').innerHTML='<h2>'+esc(m.name)+'［'+esc(m.status||'')+'］</h2><p class="note">自治体をクリックすると指標を表示します。</p><p class="note">定義：'+esc(m.definition||'')+'<br>出典：'+esc(m.source||'')+'<br>時点：'+esc(m.date||'')+'<br>注釈：'+esc(m.notes||'')+'</p>'+(m.national?'<p class="note">全国・突合：'+esc(m.national)+'</p>':'');
  }
  if(metric){
    var lg='';
    for(var i=0;i<RAMP.length;i++){ var v=cap*Math.pow(i/(RAMP.length-1),2);
      lg+='<span><i style="background:'+RAMP[i]+'"></i>'+fmt(v,metric.dec||0)+(i===RAMP.length-1?'+':'')+'</span>'; }
    if(window.GeoFocus) GeoFocus.setMother({pairs:pairs, unit:metric.unit||'', fmt:function(x){return fmt(x,metric.dec||0);}});
    $('legend').innerHTML=lg+(window.GeoFocus?GeoFocus.legendNote(pairs, metric.unit||'', function(x){return fmt(x,metric.dec||0);}):'')+'<span style="margin-left:8px">'+esc(metric.label)+'（'+esc(metric.unit||'')+'）'+(metric.estimate?'［推計］':'')+'／灰色は対象外・データなしで0ではありません／明るいほど大きい（優劣は指標による）／平方根スケール・98%ileキャップ</span>';
  } else {
    if(window.GeoFocus) GeoFocus.setMother(null);
    $('legend').innerHTML='<span>地図指標なし（全国参照値／未実施）。右パネルと「データについて」に理由・全国値を表示します。</span>';
    $('panel').innerHTML='<h2>'+esc(m.name)+'［'+esc(m.status||'')+'］</h2><p class="note">'+esc(m.national||'')+'</p><p class="note">定義：'+esc(m.definition||'')+'<br>出典：'+esc(m.source||'')+'<br>時点：'+esc(m.date||'')+'<br>注釈：'+esc(m.notes||'')+'</p>';
  }
  var unitNote='';
  if(m.unit==='pref' && !isPref) unitNote='／市区町村表示では所属都道府県の値を同色表示（按分なし）';
  if(m.unit==='city') unitNote='／市単位の値は行政区を同色表示（按分なし）、対象外は無色';
  if(m.prefResidual) unitNote+='／指定都市・中核市以外は都道府県残余を表示';
  if(isPref && m.unit!=='pref') unitNote='／都道府県表示は合計可能な指標のみ市区町村合計、比率・当たり量は対象外';
  var nRows=Object.keys((dataOf(key)||{}).rows||{}).length;
  $('msg').textContent=m.name+'［'+(m.status||'')+'］：値のある'+nVal.toLocaleString('ja-JP')+(usePrefPolys?'都道府県':'自治体ポリゴン')+'を表示（データ行'+nRows.toLocaleString('ja-JP')+'件）'+unitNote+'／時点：'+(m.date||'')+'／environment v1218';
}
function graph(gp){
  var key=curDs, m=meta(key);
  loadData().then(function(){
    var f=lastFeature;
    var h='<h2>グラフ：'+esc(m.name)+'</h2><div class="sub">時点：'+esc(m.date||'')+'／出典：'+esc(m.source||'')+'</div>';
    if(!m.metrics.length){
      h+='<p class="gnote">'+esc(m.national||m.notes||'')+'</p>';
    } else if(f && f.properties && f.properties.code){
      h+='<h3>'+esc(f.properties.name)+'</h3><table>'+m.metrics.map(function(mm,i){
        var v=valueFor(key,f.properties.code,i);
        return '<tr><td>'+esc(mm.label)+'</td><td>'+(v==null?'対象外・データなし':fmt(v,mm.dec||0)+' '+esc(mm.unit||''))+'</td></tr>';
      }).join('')+'</table><p class="gnote">都道府県・市単位の値は按分していません。灰色・対象外は0ではありません。'+esc(m.notes||'')+'</p>';
    } else {
      h+='<p class="gnote">地図で自治体・都道府県をクリックしてからグラフ表示に切り替えてください。</p>';
    }
    gp.innerHTML=h;
  }).catch(function(e){ gp.innerHTML='<p class="gnote">'+esc(e.message)+'</p>'; });
}
// 地図初期化（MapLibreシム経由）
var map = L.map('map').setView([37.6,137.8],6);
window.map = map;
L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',{attribution:'地図: 地理院タイル（国土地理院）',maxZoom:18}).addTo(map);
// 指標説明登録
window.DTAG_REG = window.DTAG_REG || {};
Object.keys(REG).forEach(function(k){
  var m=REG[k];
  m.metrics.forEach(function(mm){
    window.DTAG_REG[mm.label]={t:mm.tag===2?2:1,def:(m.definition||'')+'（'+(m.date||'')+'、'+(m.source||'')+'）'+(mm.estimate?' 推計値。':'')};
  });
});
// データについてドロワー
var drawer=$('docsDrawer');
if(drawer){
  var html='<h3>環境タブ（2026-12-18新設）</h3><p class="note">都市で暮らす条件（犯罪・相談・公害・ごみ・緑・暑熱・生活保障・生活時間）を扱う。交通事故は交通、廃棄物施設能力・都市公園面積は施設、CO2排出量推計はエネルギー、保護区域面積・積雪は自然・地形、空き家率は住宅が正本で再掲しない。都道府県・市単位統計は市区町村へ按分せず、特定都市のみ・未実施は対象外として無色にし0埋めしない。複合環境スコア・治安スコアは作らない。刑法犯認知件数は警察が発生を確認した件数で実際の発生総数ではなく、相談件数は被害発生数ではない。</p><dl>';
  Object.keys(REG).forEach(function(k){
    var m=REG[k];
    html+='<dt>'+esc(m.name)+'［'+esc(m.status||'')+'］</dt><dd>定義：'+esc(m.definition||'')+'<br>出典：'+esc(m.source||'')+'<br>時点：'+esc(m.date||'')+'<br>注釈：'+esc(m.notes||'')+(m.national?'<br>全国・突合：'+esc(m.national):'')+'</dd>';
  });
  html+='</dl>';
  drawer.insertAdjacentHTML('beforeend',html);
}
// 操作
$('ds').addEventListener('change',function(){ curDs=$('ds').value; curMetric=0; buildMetricSelect(); draw(); });
$('metric').addEventListener('change',function(){ curMetric=Number($('metric').value); draw(); });
$('unitSel').addEventListener('change',function(){ unitMode=$('unitSel').value; lastFeature=null; draw(); });
$('docsBtn').addEventListener('click',function(){ $('docsDrawer').classList.add('open'); $('docsOverlay').classList.add('open'); });
function closeDocs(){ $('docsDrawer').classList.remove('open'); $('docsOverlay').classList.remove('open'); }
$('docsClose').addEventListener('click',closeDocs);
$('docsOverlay').addEventListener('click',closeDocs);
var ctlBtn=$('ctlPanelBtn');
if(ctlBtn) ctlBtn.addEventListener('click',function(){
  var b=$('ctlPanelBody'); var open=b.style.display!=='none';
  b.style.display=open?'none':''; ctlBtn.setAttribute('aria-expanded',String(!open));
});
document.querySelectorAll('#ctlGraph button').forEach(function(btn){
  btn.addEventListener('click',function(){
    document.querySelectorAll('#ctlGraph button').forEach(function(x){ x.classList.toggle('on',x===btn); });
    var g=btn.dataset.vm==='graph';
    $('map').style.display=g?'none':'';
    $('graphPane').style.display=g?'':'none';
    if(g) graph($('graphPane'));
    else if(map.invalidateSize) map.invalidateSize();
  });
});
document.querySelectorAll('#midtabs a').forEach(function(a){
  a.addEventListener('click',function(ev){
    ev.preventDefault();
    var mid=a.dataset.mid;
    var first=Object.keys(VIEWS).filter(function(v){return VIEWS[v].mid===mid;})[0];
    if(first) setView(first);
  });
});
document.querySelectorAll('#subtabs a').forEach(function(a){
  a.addEventListener('click',function(ev){ ev.preventDefault(); setView(a.dataset.view); });
});
window.__environmentExtra={draw:draw,setView:setView,graph:graph};
var hash=(location.hash||'').replace('#environment-','');
setView(VIEWS[hash]?hash:Object.keys(VIEWS)[0], false);
})();
