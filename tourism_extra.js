// 観光タブ強化 汎用ビューア（2026-12-17、collect2000 v1220でJNTO市区町村別を追加）
// 需要側（宿泊・入込・インバウンド）／資源側（国指定文化財・日本遺産・温泉・自然公園・祭り・水浴場・道の駅更新）／
// 供給・受入側（旅館業・JNTO案内所・観光圏・DMO・スキー場未実施）。
// データ本体 tourism_extra_data.js は追加データセットを開いたときだけ遅延読込する。
// 都道府県単位統計は市区町村へ按分せず、都道府県境界で塗り母数も47都道府県にする。
// 特定都市のみ・未導入・未実施は対象外として無色にし、0埋めしない。複合観光力スコアは作らない。
(function(){
'use strict';
var REG = window.TOURISM_EXTRA_REGISTRY || {};
var VIEWS = {
  stay:{mid:'demand', label:'宿泊者数', ds:['shukuhaku_pref_2025','shukuhaku_district130_2025','shukuhaku_muni_ref_202609','national_travel_reference_2025']},
  irikomi:{mid:'demand', label:'観光入込客・観光消費', ds:['kyotsu_kijun_pref_2024']},
  inbound:{mid:'demand', label:'インバウンド', ds:['inbound_visit_pref_2025']},
  culture:{mid:'resource', label:'文化財', ds:['kokushitei_pref','kokushitei_muni','cultural_property']},
  heritage:{mid:'resource', label:'世界遺産・日本遺産', ds:['world_heritage_cultural','world_heritage_natural','world_heritage_update_muni','japan_heritage_muni']},
  resource:{mid:'resource', label:'観光資源・地域資源', ds:['tourism_resource','regional_resource']},
  onsen:{mid:'resource', label:'温泉', ds:['onsen_pref','kokumin_hoyo_onsen_muni']},
  park:{mid:'resource', label:'自然公園・祭り・水浴場', ds:['natural_park_visitors_pref','natural_park_membership_muni','matsuri_unesco_muni','matsuri_folk_pref','suiyoku_national']},
  capacity:{mid:'supply', label:'宿泊容量', ds:['stay_mesh','ryokan_pref','ryokan_city']},
  michi:{mid:'supply', label:'道の駅・案内所', ds:['michi_no_eki_muni','roadside_station','jnto_tic_pref','jnto_tic_muni']},
  designation:{mid:'resource', label:'景観・重伝建・国際会議観光都市', ds:['keikan_admin_muni','judenken_muni','kokusai_kaigi_muni','japan_heritage_muni']},
  dmo:{mid:'supply', label:'観光圏・DMO', ds:['kankoken_muni','dmo_muni','dmo_pref','ski_area']}
};
var curView = 'stay';
var dataPromise = null;
var seq = 0;
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function isExtra(key){ return !!REG[key]; }
function meta(key){ return REG[key]; }
function dataOf(key){ return (window.TOURISM_EXTRA_DATA||{})[key] || null; }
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
function loadData(){
  if(window.TOURISM_EXTRA_DATA) return Promise.resolve();
  if(dataPromise) return dataPromise;
  dataPromise = new Promise(function(res,rej){
    var s=document.createElement('script');
    s.src='tourism_extra_data.js?v=20261217';
    s.onload=function(){ var s2=document.createElement('script'); s2.src='tourism_collect2000_data.js?v=20261220';
      s2.onload=function(){ if(window.TOURISM_COLLECT2000_DATA){ Object.keys(window.TOURISM_COLLECT2000_DATA).forEach(function(k){ window.TOURISM_EXTRA_DATA[k]=window.TOURISM_COLLECT2000_DATA[k]; }); } var s3=document.createElement('script'); s3.src='tourism_collect_rest_data.js?v=20261221'; s3.onload=function(){ if(window.TOURISM_COLLECT_REST_DATA){ Object.keys(window.TOURISM_COLLECT_REST_DATA).forEach(function(k){ window.TOURISM_EXTRA_DATA[k]=window.TOURISM_COLLECT_REST_DATA[k]; }); } res(); }; s3.onerror=function(){ showLoadError('tourism_collect_rest_data.js'); res(); }; document.head.appendChild(s3); };
      s2.onerror=function(){ showLoadError('tourism_collect2000_data.js'); res(); }; document.head.appendChild(s2); };
    s.onerror=function(){ dataPromise=null; rej(new Error('データファイル tourism_extra_data.js が見つかりません。HTMLと同じフォルダに置いてください。')); };
    document.head.appendChild(s);
  });
  return dataPromise;
}
function ensurePref(){
  if(window.PREF_GJ) return Promise.resolve();
  return loadScript('pref_geo.js');
}
// 政令市・東京都区部の市コード（行政区ポリゴンへ市単位値を同色表示するため）
var CITY_OF_WARD = {};
// GJのcity_codeは川崎・相模原・浜松・堺・福岡の区で親市と異なるため、区コード範囲表から親市を導出する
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
  var m=meta(key);
  if(m.unit==='district130'){
    var dn=(d.district_of||{})[code];
    return dn ? {row:(d.district_rows||{})[dn]||null, district:dn} : null;
  }
  var rows=d.rows||{};
  if(rows[code]) return {row:rows[code]};
  if(code.length===5 && rows[code.slice(0,2)] && m.unit==='pref') return {row:rows[code.slice(0,2)], prefValue:true};
  if(code.length===5 && CITY_OF_WARD[code] && rows[CITY_OF_WARD[code]]) return {row:rows[CITY_OF_WARD[code]], cityValue:true};
  if(code.length===2 && m.unit!=='pref'){
    // 都道府県表示: 合計可能な指標のみ市区町村合計（比率・当たり量は対象外）
    return {prefAgg:true};
  }
  return null;
}
function summable(metric){
  if(!metric) return false;
  if(metric.unit==='%' ) return false;
  if(/率|比率|当たり|シェア|係数|ピーク|構成比/.test(metric.label)) return false;
  return true;
}
function valueFor(key, code, mi){
  var m=meta(key), metric=m.metrics[mi];
  var r=rowFor(key,code);
  if(!r) return null;
  if(r.prefAgg){
    if(!summable(metric)) return null;
    var d=dataOf(key), rows=d.rows||{}, sum=0, n=0;
    Object.keys(rows).forEach(function(k){
      if(k.slice(0,2)!==code) return;
      var v=rows[k]&&rows[k][mi];
      if(v!=null && !isNaN(v)){ sum+=Number(v); n++; }
    });
    return n?sum:null;
  }
  if(!r.row) return null;
  var v=r.row[mi];
  return (v==null||isNaN(v))?null:Number(v);
}
function buildMetricSelectExtra(){
  var m=meta(curDs);
  $('metric').innerHTML=m.metrics.map(function(mm,i){
    var tag=mm.tag===2?' ［2次］':' ［1次］';
    var est=mm.estimate?'［推計］':'';
    return '<option value="'+i+'">'+esc(mm.label)+tag+est+'</option>';
  }).join('') || '<option value="0">（地図指標なし・全国参照／未実施）</option>';
  $('metric').value=curMetric;
}
function buildDsSelectForView(){
  var v=VIEWS[curView];
  $('ds').innerHTML=v.ds.map(function(k){
    var name=isExtra(k)?meta(k).name:(DS[k]?DS[k].name:k);
    var unitMark=isExtra(k)?(meta(k).unit==='pref'?'［県単位］':meta(k).unit==='city'?'［市単位］':meta(k).unit==='district130'?'［130区分］':''):'';
    return '<option value="'+k+'">'+esc(name+unitMark)+'</option>';
  }).join('');
  if(v.ds.indexOf(curDs)<0) curDs=v.ds[0];
  $('ds').value=curDs;
  curMetric=0;
  if(isExtra(curDs)) buildMetricSelectExtra(); else buildMetricSelect();
}
function setView(view, pushHash){
  if(!VIEWS[view]) view='stay';
  curView=view;
  var mid=VIEWS[view].mid;
  document.querySelectorAll('#midtabs a').forEach(function(a){ a.classList.toggle('active',a.dataset.mid===mid); });
  document.querySelectorAll('#subtabs span[data-mid]').forEach(function(sp){ sp.style.display=(sp.dataset.mid===mid?'':'none'); });
  document.querySelectorAll('#subtabs a').forEach(function(a){ a.classList.toggle('active',a.dataset.view===view); });
  if(pushHash!==false){ try{ history.replaceState(null,'','#tourism-'+view); }catch(e){} }
  buildDsSelectForView();
  draw();
}
function panelHtml(key, f){
  var m=meta(key), d=dataOf(key)||{};
  var p=f.properties, code=p.code;
  var h='<h2>'+esc(p.name)+'</h2><div class="sub">'+esc(p.pref||'都道府県')+(p.area?'／面積 '+fmt(p.area,2)+' km²':'')+'</div>';
  h+='<h3>'+esc(m.name)+'</h3>';
  if(!m.metrics.length){
    h+='<p class="note">'+esc(m.national||m.notes||'')+'</p>';
  } else {
    var r=rowFor(key,code);
    if(!r || (!r.row && !r.prefAgg)){
      h+='<p class="note">対象外・データなし（0ではありません）。'+esc(m.notes||'')+'</p>';
    } else {
      if(r.district) h+='<p class="note">広域市町村区分「'+esc(r.district)+'」の値です（構成自治体を同色表示、市区町村へ按分していません）。</p>';
      if(r.prefValue) h+='<p class="note">所属都道府県の値です（市区町村へ按分していません）。</p>';
      if(r.cityValue) h+='<p class="note">市単位の値です（行政区へ按分していません）。</p>';
      if(r.prefAgg) h+='<p class="note">県内市区町村値の合計です（比率・当たり量は再計算材料がないため対象外）。行のない自治体は合計に含めていません。</p>';
      h+='<table>'+m.metrics.map(function(mm,i){
        var v=valueFor(key,code,i);
        var tag=mm.tag===2?' ［2次］':' ［1次］';
        var est=mm.estimate?'［推計］':'';
        return '<tr><td>'+esc(mm.label)+tag+est+'</td><td>'+(v==null?'対象外・データなし':fmt(v,mm.dec||0)+' '+esc(mm.unit||''))+'</td></tr>';
      }).join('')+'</table>';
      var names=(d.names||{})[code] || (r.district?(d.names||{})[r.district]:null);
      if(names && names.length){
        h+='<h3>名称・内訳</h3><p class="note">'+names.slice(0,80).map(esc).join('／')+(names.length>80?'（ほか'+(names.length-80)+'件）':'')+'</p>';
      }
      var monthly=(d.monthly||{})[code] || (r.district?(d.district_monthly||{})[r.district]:null);
      if(monthly && monthly.length===12){
        h+='<h3>月別延べ宿泊者数（2025年）</h3><table>'+monthly.map(function(v,i){
          return '<tr><td>'+(i+1)+'月</td><td>'+(v==null?'データなし':fmt(v,0)+' 人泊')+'</td></tr>';
        }).join('')+'</table>';
      }
    }
  }
  h+='<p class="note">定義：'+esc(m.definition||'')+'<br>出典：'+esc(m.source||'')+'<br>時点：'+esc(m.date||'')+'<br>注釈：'+esc(m.notes||'')+'</p>';
  if(m.national) h+='<p class="note">全国・突合：'+esc(m.national)+'</p>';
  return h;
}
async function drawExtra(){
  var mySeq=++seq;
  var key=curDs, m=meta(key);
  try{ await loadData(); }catch(e){ if(mySeq===seq) $('msg').textContent=e.message; return; }
  if(mySeq!==seq || curDs!==key) return;
  var isPref=(typeof unitMode!=='undefined' && unitMode==='pref');
  if(isPref || m.unit==='pref'){
    try{ await ensurePref(); }catch(e){ if(mySeq===seq) $('msg').textContent=e.message; return; }
    if(mySeq!==seq || curDs!==key) return;
  }
  if(muniLayer){ map.removeLayer(muniLayer); muniLayer=null; }
  if(pointLayer){ map.removeLayer(pointLayer); pointLayer=null; }
  if(mode!=='fill'){ mode='fill'; var dm=$('dmode'); if(dm) dm.value='fill'; }
  var isPrefData=(m.unit==='pref');
  var usePrefPolys=isPrefData||isPref;
  var unitSel=$('unitSel');
  if(unitSel){unitSel.disabled=isPrefData;
    unitSel.title=isPrefData?'このデータは都道府県単位のため、市区町村表示には切り替えられません':'';}
  var feats=usePrefPolys?window.PREF_GJ.features:GJ.features;
  var mi=Math.min(curMetric, Math.max(0,m.metrics.length-1));
  var metric=m.metrics[mi];
  var vals={}, arr=[], pairs=[], seenPair={};
  feats.forEach(function(f){
    var code=f.properties.code;
    var v=m.metrics.length?valueFor(key,code,mi):null;
    vals[code]=v;
    if(v==null)return;
    /* 母数は元の公表単位で数える: 県=47、市=市コード、130区分=区分、市区町村=自治体。
       行政区へ同色展開した市値を区の数だけ数えない。0は0として含める。 */
    var pairKey=code;
    if(m.unit==='district130'){
      var dd=dataOf(key)||{};pairKey='district:'+((dd.district_of||{})[code]||code);
    }else if(CITY_OF_WARD[code]&&dataOf(key)&&dataOf(key).rows&&dataOf(key).rows[CITY_OF_WARD[code]]){
      pairKey=CITY_OF_WARD[code];
    }
    if(!seenPair[pairKey]){seenPair[pairKey]=1;pairs.push([pairKey,v]);}
    if(!window.GeoFocus||GeoFocus.inScale(code))arr.push(v);
  });
  /* 色の区切りは母数側の値（重複展開を除く）で決める */
  arr=pairs.map(function(pr){return pr[1];}).sort(function(a,b){return a-b;});
  var uniq=[];arr.forEach(function(v){if(!uniq.length||uniq[uniq.length-1]!==v)uniq.push(v);});
  var counts={};arr.forEach(function(v){counts[v]=(counts[v]||0)+1;});
  var mode='quantile',breaks=[];
  if(uniq.length&&uniq.every(function(v){return v===0||v===1;}))mode='binary';
  else if(uniq.length>1&&uniq.length<=7&&uniq.every(function(v){return Number.isInteger(v);})&&uniq[uniq.length-1]<=10)mode='discrete';
  else if(arr.length>1){
    for(var bi=1;bi<6;bi++){var bv=arr[Math.min(arr.length-1,Math.floor(arr.length*bi/6))];
      if(bv>arr[0]&&bv<arr[arr.length-1]&&breaks.indexOf(bv)<0)breaks.push(bv);}
    if(breaks.length<=1&&uniq.every(function(v){return Number.isInteger(v);}))
      breaks=[1,2,3,5,10,20,50].filter(function(b){return b>arr[0]&&b<arr[arr.length-1];});
  }
  var nClass=mode==='binary'?2:(mode==='discrete'?uniq.length:breaks.length+1);
  function classOf(v){
    if(mode==='binary')return v>=1?1:0;
    if(mode==='discrete')return Math.max(0,uniq.indexOf(v));
    var c=0;while(c<breaks.length&&v>=breaks[c])c++;return c;
  }
  function rampAt(p){return RAMP[Math.min(RAMP.length-1,Math.max(0,Math.round(p*(RAMP.length-1))))];}
  function color(v){
    if(v==null)return '#1a2436';
    if(mode==='binary')return v>=1?rampAt(1):'#2e3a4d';
    return rampAt(nClass<=1?0.6:classOf(v)/(nClass-1));
  }
  muniLayer=L.geoJSON(usePrefPolys?window.PREF_GJ:GJ,{
    style:function(f){var v=vals[f.properties.code];
      return {color:'#0d1626',weight:usePrefPolys?0.8:0.4,fillColor:color(v),fillOpacity:v==null?0.5:0.85};},
    onEachFeature:function(f,layer){layer.on('click',function(){lastFeature=f;$('panel').innerHTML=panelHtml(key,f);});}
  }).addTo(map);
  var nVal=pairs.length;
  if(metric){
    var lg='',dec=metric.dec||0;
    if(mode==='binary'){
      lg+='<span><i style="background:'+rampAt(1)+'"></i>指定・所在あり（'+(counts[1]||0).toLocaleString('ja-JP')+'件）</span>';
      lg+='<span><i style="background:#2e3a4d"></i>指定・所在なし（'+(counts[0]||0).toLocaleString('ja-JP')+'件）</span>';
    }else if(mode==='discrete'){
      uniq.forEach(function(v,i){lg+='<span><i style="background:'+color(v)+'"></i>'+fmt(v,dec)+'（'+(counts[v]||0).toLocaleString('ja-JP')+'件）</span>';});
    }else if(arr.length){
      var integer=uniq.every(function(v){return Number.isInteger(v);});
      for(var c2=0;c2<nClass;c2++){
        var lo=c2===0?arr[0]:breaks[c2-1],hi=c2<breaks.length?breaks[c2]:null;
        var label=hi==null?fmt(lo,dec)+'以上':(integer?(hi-lo<=1?fmt(lo,dec):fmt(lo,dec)+'〜'+fmt(hi-1,dec)):fmt(lo,dec)+'〜'+fmt(hi,dec)+'未満');
        lg+='<span><i style="background:'+rampAt(nClass<=1?0.6:c2/(nClass-1))+'"></i>'+label+'</span>';
      }
    }
    lg+='<span><i style="background:#1a2436"></i>対象外・データなし（0ではありません）</span>';
    if(window.GeoFocus)GeoFocus.setMother({pairs:pairs,unit:mode==='binary'?'（ありの割合）':(metric.unit||''),fmt:function(x){return fmt(x,dec);}});
    $('legend').innerHTML=lg+(window.GeoFocus?GeoFocus.legendNote(pairs,metric.unit||'',function(x){return fmt(x,dec);}):'')+
      '<span style="margin-left:8px">'+esc(metric.label)+'（'+esc(metric.unit||'')+'）'+(metric.estimate?'［推計］':'')+
      (isPrefData?'／県の値（都道府県単位）':'')+
      '／時点：'+esc(m.date||'')+'／明るいほど大きい（優劣は指標による）／'+
      (mode==='binary'?'有無の2色':mode==='discrete'?'値ごとに色分け':'地域の件数がそろう区切り')+'</span>';
  }else{
    if(window.GeoFocus)GeoFocus.setMother(null);
    $('legend').innerHTML='<span>地図指標なし（全国参照値／未実施）。右パネルと「データについて」に理由・全国値を表示します。</span>';
    $('panel').innerHTML='<h2>'+esc(m.name)+'</h2><p class="note">'+esc(m.national||'')+'</p><p class="note">定義：'+esc(m.definition||'')+'<br>出典：'+esc(m.source||'')+'<br>時点：'+esc(m.date||'')+'<br>注釈：'+esc(m.notes||'')+'</p>';
  }
  var unitNote='';
  if(isPrefData)unitNote='／都道府県単位の統計です（県の境界で塗り、平均・順位の母数は47都道府県。市区町村へ按分していません）';
  if(m.unit==='district130')unitNote='／130区分単位（構成自治体を同色表示、按分なし。平均・順位は区分単位）';
  if(m.unit==='city')unitNote='／市単位の値は行政区を同色表示（按分なし。平均・順位は市単位）、対象外は無色';
  if(isPref&&!isPrefData)unitNote='／都道府県表示は合計可能な指標のみ市区町村合計、比率・当たり量は対象外';
  var dRows=dataOf(key)||{};var nRows=m.unit==='district130'?Object.keys(dRows.district_rows||{}).length:Object.keys(dRows.rows||{}).length;
  $('msg').textContent=m.name+'：値のある'+nVal.toLocaleString('ja-JP')+
    (isPrefData?'都道府県':m.unit==='district130'?'区分':m.unit==='city'?'市・自治体':usePrefPolys?'都道府県':'自治体')+
    'を表示（データ行'+nRows.toLocaleString('ja-JP')+'件）'+unitNote+'／時点：'+(m.date||'');
}
function graphExtra(gp){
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
      }).join('')+'</table><p class="gnote">都道府県・130区分・市単位の値は按分していません。灰色・対象外は0ではありません。</p>';
    } else {
      h+='<p class="gnote">地図で自治体・都道府県をクリックしてからグラフ表示に切り替えてください。</p>';
    }
    gp.innerHTML=h;
  }).catch(function(e){ gp.innerHTML='<p class="gnote">'+esc(e.message)+'</p>'; });
}
// 既存密度・件数ラベルへ［2次］表記を統一
Object.keys(DS).forEach(function(k){
  DS[k].metrics.forEach(function(mm){
    if(mm.label==='密度') mm.label='密度 ［2次］';
    if(mm.label==='件数') mm.label='件数 ［2次集計］';
  });
});
// 指標説明（DTAG_REG）へ追加分の定義を登録
if(window.DTAG_REG){
  Object.keys(REG).forEach(function(k){
    var m=REG[k];
    m.metrics.forEach(function(mm){
      window.DTAG_REG[mm.label]={t:mm.tag===2?2:1,def:(m.definition||'')+'（'+(m.date||'')+'、'+(m.source||'')+'）'+(mm.estimate?' 推計値。':'')};
    });
  });
}
// データについてドロワーへ追加分を追記
var drawer=$('docsDrawer');
if(drawer){
  var html='<h3>観光強化（2026-12-17追加）</h3><p class="note">需要側（宿泊・入込・インバウンド）・資源側（国指定文化財・日本遺産・温泉・自然公園・祭り・水浴場・道の駅更新）・供給受入側（旅館業・JNTO案内所・観光圏・DMO）を追加。都道府県単位統計は市区町村へ按分せず、都道府県境界で塗り平均・順位の母数も47都道府県にする。特定都市のみ・未導入（大阪府の共通基準等）・未実施（スキー場等）は対象外として無色にし0埋めしない。複合観光力スコアは作らない。既存データセットの年代混在（2010〜2022年度）は各データ名・時点表示で分離し、時点の違う値を合算しない。博物館・都市公園・自然公園面積・宿泊業事業所数等は施設・地域地形・経済タブが正本のため再掲しない。</p><dl>';
  Object.keys(REG).forEach(function(k){
    var m=REG[k];
    html+='<dt>'+esc(m.name)+'［'+esc(m.status||'')+'］</dt><dd>定義：'+esc(m.definition||'')+'<br>出典：'+esc(m.source||'')+'<br>時点：'+esc(m.date||'')+'<br>注釈：'+esc(m.notes||'')+(m.national?'<br>全国・突合：'+esc(m.national):'')+(m.verification?'<br>検証：'+esc(m.verification):'')+'</dd>';
  });
  html+='</dl>';
  drawer.insertAdjacentHTML('beforeend',html);
}
// タブ操作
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
window.__tourismExtra={isExtra:isExtra,draw:drawExtra,buildMetricSelect:buildMetricSelectExtra,graph:graphExtra,setView:setView};
// 初期表示: ハッシュ指定があればその小タブ、旧#tourism-spotは観光資源へ
var hash=(location.hash||'').replace('#tourism-','');
if(hash==='spot') hash='resource';
setView(VIEWS[hash]?hash:'stay', false);
})();
