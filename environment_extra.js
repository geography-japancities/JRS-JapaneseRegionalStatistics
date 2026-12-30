// 都市環境タブ 汎用ビューア（2026-12-30 中核修正 envfix: 都道府県単位集計・凡例・配色・説明追随）（2026-12-18新設）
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
/* 未実施（地図指標なし）は一覧から外し、理由は「データについて」に残す。
   旧hashは近い小タブへ寄せる。追加データの組み込み口: registryへ ds を足し
   ENVIRONMENT_VIEWS[view].ds にキーを追加すれば表示内容に出る（小タブ新設時は
   environment.html の #subtabs と VIEWS の両方へ1件ずつ追加）。 */
var HIDDEN_VIEWS={keiji_muni:'keiji',sonota_kogai:'taiki'};
var HIDDEN_DS={env_crime_fire_muni:1,env_groundwater:1,env_soil_zones:1,env_dioxin:1,env_stalker_pref:1,env_missing_pref:1};
/* 初期表示は人口あたり（総数だと人口の多い県が目立つため）。値は metrics の添字 */
var DEFAULT_METRIC={env_crime_pref:36,env_fraud_pref:10,env_juvenile_pref:16,env_fire_pref:9,
 env_heatstroke_pref:15,env_welfare_city:1,env_dv_center_pref:7,env_child_abuse_pref:3,
 env_kougai_kujou:12,env_volunteer_pref:4,env_waste_flow:3,env_toshi_kouen:12,env_shinyo_muni:4,env_cooling_shelter_pref:2};
var PALETTES={
 blue:['#0b2a4a','#14508c','#1f7fc1','#3fa7d6','#8fd0ee','#eaf6ff'],
 orange:['#3a1c07','#7a3a0d','#b85c14','#e07f24','#f4a950','#ffe3b3'],
 green:['#0a2e1a','#14532d','#1e7a3c','#35a852','#7fd08a','#e6f7e0'],
 temp:['#2b4c9b','#4a7fc9','#9fc3e8','#e8e3c8','#f2b879','#e06a3b','#b81f1f']};
function paletteFor(key,metric){
  if(metric && metric.unit==='℃') return PALETTES.temp;
  if(/^(env_crime|env_fraud|env_juvenile|env_dv|env_child|env_stalker|env_missing|env_fire|env_heatstroke|env_kougai|env_prtr|env_air|env_water_quality|env_road_noise|env_bathing|env_sangyo|env_waste|env_heat_days|env_koukuuki|env_cooling_shelter|env_bear)/.test(key)) return PALETTES.orange;
  if(/^(env_toshi_kouen|env_green|env_seisan|env_tokubetsu|env_ramsar|env_world|env_satoyama|env_nature_symbiosis|env_zerocarbon|env_iclei|env_gcom)/.test(key)) return PALETTES.green;
  return PALETTES.blue;
}
function rampOf(pal,t){ var x=Math.max(0,Math.min(1,t))*(pal.length-1), i=Math.floor(x), fr=x-i;
  var p=function(c){ return [parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)]; };
  var a=p(pal[i]), b=p(pal[Math.min(i+1,pal.length-1)]);
  return 'rgb('+a.map(function(v,k){ return Math.round(v+(b[k]-v)*fr); }).join(',')+')'; }
function brightText(metric){
  var l=metric?metric.label:'';
  if(metric&&metric.unit==='℃') return '明るい・赤い＝気温が高い';
  if(/率|割合|シェア|普及/.test(l)) return '明るい＝割合が高い';
  if(/時間/.test(l)) return '明るい＝時間が長い';
  if(/面積/.test(l)) return '明るい＝面積が大きい';
  if(/濃度|排出量|移動量/.test(l)) return '明るい＝量・濃度が大きい';
  if(/日数|猛暑日|真夏日|熱帯夜|冬日/.test(l)) return '明るい＝日数が多い';
  if(/額/.test(l)) return '明るい＝金額が大きい';
  return '明るい＝件数・人数が多い';
}
function oneLiner(metric){
  var l=metric?metric.label:'';
  if(/認知件数/.test(l)) return '認知件数は、警察が発生を確認した件数です。実際の発生総数ではありません。';
  if(/検挙率/.test(l)) return '検挙率は検挙件数÷認知件数で、その年に認知された事件だけの解決割合ではありません（100％を超える場合があります）。';
  if(/普及率/.test(l)) return '普及率は、対象人口のうちサービスを受けられる人口の割合です。';
  if(/保護率/.test(l)) return '保護率は人口千人当たりの被保護人員（‰）です。';
  if(/指定済み/.test(l)) return '指定済みかどうかで、施設数・収容人数・利用しやすさを示すものではありません。';
  if(/クマ類出没|人身被害/.test(l)) return '速報値です。出没件数は都道府県ごとに集計方法が異なり、個体数や危険度の順位ではありません。';
  if(/表明|加盟|誓約/.test(l)) return '表明・加盟の有無は、取り組みの優劣そのものではありません。';
  if(/搬送/.test(l)) return '搬送人員は救急搬送された人数で、熱中症の発生総数ではありません。';
  if(/苦情/.test(l)) return '苦情件数は相談窓口の周知・受付体制の影響を受け、汚染の深刻さそのものではありません。';
  if(/相談/.test(l)) return '相談件数は被害の発生数ではありません。相談しやすさの影響を受けます。';
  return '';
}
function explainSync(){
  try{ if(window.GeoExplain&&GeoExplain.showForSelect) GeoExplain.showForSelect($('metric'),true); }catch(e){}
}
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
  dataPromise = loadScript('environment_extra_data.js?v=20261218').then(function(){ return mergeOptional('environment_collect2000_data.js?v=20261220','ENVIRONMENT_COLLECT2000_DATA').then(function(){ return mergeOptional('environment_collect_rest_data.js?v=20261221','ENVIRONMENT_COLLECT_REST_DATA').then(function(){ return mergeOptional('environment_cemetery_data.js?v=20261221','ENVIRONMENT_CEMETERY_DATA').then(function(){ return mergeOptional('environment_kougai_detail_data.js?v=20261222','ENVIRONMENT_KOUGAI_DETAIL_DATA').then(function(){ return mergeOptional('environment_r37_data.js?v=20261229r37','ENVIRONMENT_R37_DATA').then(function(){ return mergeOptional('environment_envfix_data.js?v=20261230envfix','ENVIRONMENT_ENVFIX_DATA'); }); }); }); }); }); }).catch(function(e){ dataPromise=null; throw e; });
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
    return '<option value="'+i+'" data-lookup="envds:'+curDs+':'+i+'">'+esc(mm.label)+(mm.tag===2?' ［2次］':' ［1次］')+(mm.estimate?'［推計］':'')+'</option>';
  }).join('') || '<option value="0">（地図指標なし）</option>';
  $('metric').value=curMetric;
}
function visibleDs(view){ return (VIEWS[view].ds||[]).filter(function(k){ return !HIDDEN_DS[k]&&meta(k)&&meta(k).metrics.length; }); }
function buildDsSelect(){
  var list=visibleDs(curView);
  $('ds').innerHTML=list.map(function(k){
    return '<option value="'+k+'">'+esc(meta(k).name)+'</option>';
  }).join('');
  if(list.indexOf(curDs)<0) curDs=list[0];
  $('ds').value=curDs;
  curMetric=Math.min(DEFAULT_METRIC[curDs]||0, Math.max(0,meta(curDs).metrics.length-1));
  buildMetricSelect();
}
function setView(view, pushHash){
  if(HIDDEN_VIEWS[view]) view=HIDDEN_VIEWS[view];
  if(!VIEWS[view]||!visibleDs(view).length) view='keiji';
  lastFeature=null;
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
  h+='<h3>'+esc(m.name)+'</h3>';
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
  /* 都道府県単位の統計は、表示単位の選択によらず都道府県の境界で塗り、
     平均・順位の母数も47都道府県にする（市区町村へ複写して数えない）。 */
  var isPrefData=(m.unit==='pref');
  var usePrefPolys=isPrefData || unitMode==='pref';
  if(usePrefPolys){
    try{ await ensurePref(); }catch(e){ if(mySeq===seq) $('msg').textContent=e.message; return; }
    if(mySeq!==seq || curDs!==key) return;
  }
  var unitSel=$('unitSel');
  if(unitSel){ unitSel.disabled=isPrefData;
    unitSel.title=isPrefData?'このデータは都道府県単位のため、市区町村表示には切り替えられません':'都道府県表示では合計可能な指標のみ市区町村合計'; }
  if(muniLayer){ map.removeLayer(muniLayer); muniLayer=null; }
  var feats=usePrefPolys?window.PREF_GJ.features:GJ.features;
  var mi=Math.min(curMetric, Math.max(0,m.metrics.length-1));
  var metric=m.metrics[mi];
  var vals={}, arr=[], pairs=[];
  feats.forEach(function(f){
    var v=m.metrics.length?valueFor(key,f.properties.code,mi):null;
    vals[f.properties.code]=v;
    if(v!=null){ pairs.push([f.properties.code, v]); if(!window.GeoFocus || GeoFocus.inScale(f.properties.code)) arr.push(v); }
  });
  arr.sort(function(a,b){return a-b;});
  var pal=paletteFor(key,metric);
  /* 色の区切り: 有無は2色、少ない整数は値ごと、気温・割合・時間は等間隔、
     件数など偏りの大きいものは件数がそろう区切り（分位）。重複区切りは作らない。 */
  var uniq=[]; arr.forEach(function(v){ if(uniq[uniq.length-1]!==v) uniq.push(v); });
  var mode='quantile', breaks=[];
  function dedup(bs){ var o=[]; bs.forEach(function(b){ if(o.length===0||b>o[o.length-1]+1e-12) o.push(b); }); return o; }
  if(uniq.length&&uniq.every(function(v){return v===0||v===1;})) mode='binary';
  else if(uniq.length>1&&uniq.length<=7&&uniq.every(function(v){return Number.isInteger(v);})&&uniq[uniq.length-1]<=10) mode='discrete';
  else if(metric&&(metric.unit==='℃'||metric.unit==='%'||metric.unit==='％'||metric.unit==='‰'||/率|割合|時間|日\/年/.test(metric.label))) mode='linear';
  else if(arr.length&&arr[0]<0) mode='linear';
  if(mode==='linear'&&arr.length>1){
    var lo=arr[0], hi=arr[arr.length-1];
    for(var i=1;i<6;i++) breaks.push(lo+(hi-lo)*i/6);
    breaks=dedup(breaks);
  }else if(mode==='quantile'&&arr.length>1){
    for(var j=1;j<6;j++) breaks.push(arr[Math.min(arr.length-1,Math.floor(arr.length*j/6))]);
    breaks=dedup(breaks.filter(function(b){return b>arr[0]&&b<arr[arr.length-1];}));
    /* 0が大半の件数（自然共生サイト等）は分位区切りが潰れるため、件数の段で区切る */
    if(breaks.length<=1&&uniq.every(function(v){return Number.isInteger(v);}))
      breaks=[1,2,3,5,10,20,50].filter(function(b){return b>arr[0]&&b<arr[arr.length-1];});
  }
  function classOf(v){
    if(mode==='binary') return v>=1?1:0;
    if(mode==='discrete') return uniq.indexOf(v);
    var c=0; while(c<breaks.length&&v>=breaks[c]) c++; return c;
  }
  var nClass=mode==='binary'?2:(mode==='discrete'?uniq.length:breaks.length+1);
  function color(v){
    if(v==null) return '#1a2436';
    if(mode==='binary') return v>=1?rampOf(pal,1):'#2e3a4d';
    return rampOf(pal, nClass<=1?0.6:classOf(v)/(nClass-1));
  }
  muniLayer=L.geoJSON(usePrefPolys?window.PREF_GJ:GJ,{
    style:function(f){ var v=vals[f.properties.code];
      return {color:'#0d1626',weight:usePrefPolys?0.8:0.4,fillColor:color(v),fillOpacity:v==null?0.5:0.85}; },
    onEachFeature:function(f,layer){ layer.on('click',function(){ lastFeature=f; $('panel').innerHTML=panelHtml(key,f); }); }
  }).addTo(map);
  var nVal=pairs.length;
  /* 右パネルは最初閉じておき、自治体・都道府県をクリックした時だけ開く。
     見出し（h2）を置くと共通UIが開いてしまうため、案内は段落で置く。 */
  if(!lastFeature){
    $('panel').innerHTML='<p class="note"><b>'+esc(m.name)+'</b><br>地図の'+(usePrefPolys?'都道府県':'自治体')+'をクリックすると、数値と定義・出典を表示します。指標の説明は左の「この指標」から開けます。</p>';
  }
  if(metric){
    var dec=metric.dec||0, lg='';
    if(mode==='binary'){
      var n1=arr.filter(function(v){return v>=1;}).length, n0=arr.length-n1;
      lg+='<span><i style="background:'+rampOf(pal,1)+'"></i>あり・表明（'+n1.toLocaleString('ja-JP')+'件）</span>';
      lg+='<span><i style="background:#2e3a4d"></i>なし・未表明（'+n0.toLocaleString('ja-JP')+'件）</span>';
    }else if(mode==='discrete'){
      uniq.forEach(function(v){ lg+='<span><i style="background:'+color(v)+'"></i>'+fmt(v,dec)+'</span>'; });
    }else{
      for(var c2=0;c2<nClass;c2++){
        var from=c2===0?arr[0]:breaks[c2-1], to=c2<breaks.length?breaks[c2]:null;
        lg+='<span><i style="background:'+rampOf(pal,nClass<=1?0.6:c2/(nClass-1))+'"></i>'+
          (to==null?fmt(from,dec)+'以上':fmt(from,dec)+'〜'+fmt(to,dec))+'</span>';
      }
    }
    lg+='<span><i style="background:#1a2436"></i>対象外・データなし（0ではありません）</span>';
    if(window.GeoFocus) GeoFocus.setMother({pairs:pairs, unit:mode==='binary'?'（ありの割合）':(metric.unit||''),
      fmt:function(x){ return (x!==0&&Math.abs(x)<1)?Number(x).toFixed(2):fmt(x,dec); }});
    var scaleNote=mode==='binary'?'有無の2色で表示しています。':
      mode==='discrete'?'値ごとに色を分けています。':
      mode==='linear'?'実際の最小〜最大を等間隔で区切っています。':
      '地域の件数がそろうように区切っています（上位の極端な値で色が潰れないため）。';
    var ol=oneLiner(metric);
    $('legend').innerHTML=lg+(window.GeoFocus?GeoFocus.legendNote(pairs, metric.unit||'', function(x){return fmt(x,dec);}):'')+
      '<span style="margin-left:8px">'+esc(metric.label)+'（'+esc(metric.unit||'')+'）'+(metric.estimate?'［推計］':'')+
      '／'+brightText(metric)+'／時点：'+esc(m.date||'')+'</span>'+
      (ol?'<span style="flex-basis:100%">'+esc(ol)+'</span>':'')+
      '<details style="flex-basis:100%"><summary>詳しく（色の区切り方）</summary>'+scaleNote+
      (usePrefPolys?'母数は都道府県（47件）で、平均・順位も都道府県で計算しています。':'母数は値のある自治体です。')+
      '対象外・欠測は0で埋めていません。</details>';
  } else {
    if(window.GeoFocus) GeoFocus.setMother(null);
    $('legend').innerHTML='<span>地図指標はありません。理由は「データについて」に書いています。</span>';
  }
  var unitNote='';
  if(isPrefData) unitNote='／都道府県単位の統計です（市区町村へ按分していません）';
  else if(m.unit==='city') unitNote='／市単位の値は行政区を同色表示（按分なし）、対象外は無色';
  if(m.prefResidual) unitNote+='／指定都市・中核市以外は都道府県残余を表示';
  if(unitMode==='pref'&&!isPrefData) unitNote='／都道府県表示は合計可能な指標のみ市区町村合計、比率・当たり量は対象外';
  $('msg').textContent=m.name+'：値のある'+nVal.toLocaleString('ja-JP')+(usePrefPolys?'都道府県':'自治体')+'を表示'+unitNote+'／時点：'+(m.date||'');
  explainSync();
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
  m.metrics.forEach(function(mm,i){
    /* 指標名だけでは同名指標（その他・不明等）が衝突し説明がずれるため、
       データセット＋添字のキーでも登録し、選択欄の data-lookup で引く。 */
    var rec={t:mm.tag===2?2:1,def:(m.definition||'')+'（'+(m.date||'')+'、'+(m.source||'')+'）'+(mm.estimate?' 推計値。':'')};
    window.DTAG_REG['envds:'+k+':'+i]=rec;
    if(!window.DTAG_REG[mm.label]) window.DTAG_REG[mm.label]=rec;
  });
});
// データについてドロワー
var drawer=$('docsDrawer');
if(drawer){
  var html='<h3>都市環境タブ</h3><p class="note">都市で暮らす条件（犯罪・相談・公害・ごみ・緑・暑熱・生活保障・生活時間）を扱う。交通事故は交通、廃棄物施設能力・都市公園面積は施設、CO2排出量推計はエネルギー、保護区域面積・積雪は自然・地形、空き家率は住宅が正本で再掲しない。都道府県・市単位統計は市区町村へ按分せず、特定都市のみ・未実施は対象外として無色にし0埋めしない。複合環境スコア・治安スコアは作らない。刑法犯認知件数は警察が発生を確認した件数で実際の発生総数ではなく、相談件数は被害発生数ではない。</p><dl>';
  Object.keys(REG).forEach(function(k){
    var m=REG[k];
    html+='<dt>'+esc(m.name)+(HIDDEN_DS[k]?'（未収録）':'')+'</dt><dd>定義：'+esc(m.definition||'')+'<br>出典：'+esc(m.source||'')+'<br>時点：'+esc(m.date||'')+'<br>注釈：'+esc(m.notes||'')+(m.national?'<br>全国・突合：'+esc(m.national):'')+'</dd>';
  });
  html+='</dl><h3>未収録のもの</h3><p class="note">「刑法犯・火災（市区町村）」「地下水・土壌・ダイオキシン」「ストーカー事案相談」「行方不明者届」は、市区町村・都道府県でそのまま使える形の公表データが確認できていないため収録していません（推計や按分で埋めていません）。上の各項目に理由と全国値の有無を書いています。収録できる原典が確認できたら追加します。</p>';
  drawer.insertAdjacentHTML('beforeend',html);
}
// 操作
$('ds').addEventListener('change',function(){ curDs=$('ds').value; lastFeature=null; curMetric=Math.min(DEFAULT_METRIC[curDs]||0,Math.max(0,meta(curDs).metrics.length-1)); buildMetricSelect(); draw(); });
$('metric').addEventListener('change',function(){ curMetric=Number($('metric').value); lastFeature=null; draw(); });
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
