// エネルギー・発電 追加小タブ汎用ビューア（2026-12-17）
// H1/H2/H3/H4/H5/H6/M1/M2/M3/M10/L1/2次。データは小タブを開いたときだけ遅延読込。
(function(){
'use strict';
var DS = {
  fit:{title:'再エネ導入（FIT/FIP全電源）', file:'energy_fit_data.js', global:'ENERGY_FIT', years:['2026','2023','2020'], yearLabel:{'2026':'2026年6月末','2023':'2023年3月末','2020':'2020年3月末'}},
  p03:{title:'発電施設・全種別（P03 2013年）', file:'energy_p03_data.js', global:'ENERGY_P03', points:['energy_p03_points.js','energy_p03_points_solar1.js','energy_p03_points_solar2.js','energy_p03_points_solar3.js']},
  demand:{title:'発電・需要実績（2025年度・2024年度）', file:'energy_power_data.js', global:'ENERGY_POWER', years:['2025','2024'], yearLabel:{'2025':'2025年度','2024':'2024年度'}, diverging:/ratio_/},
  self:{title:'再エネ比率・自給率（2次・推計）', file:'energy_selfsufficiency_data.js', global:'ENERGY_SELFSUFFICIENCY', diverging:/pct/},
  repos:{title:'導入ポテンシャル（REPOS・推計）', file:'energy_repos_data.js', global:'ENERGY_REPOS'},
  smallhydro:{title:'小水力・地熱（M10）', file:'energy_smallhydro_geo_data.js', global:'ENERGY_SMALLHYDRO_GEO'},
  co2:{title:'CO2排出量・部門別（2023年度・推計）', file:'energy_co2_data.js', global:'ENERGY_CO2'},
  hhco2:{title:'家庭CO2（2023年度・推計）', file:'energy_household_co2_data.js', global:'ENERGY_HOUSEHOLD_CO2'},
  consumption:{title:'エネルギー消費・按分推計（2022年度）', file:'energy_consumption_data.js', global:'ENERGY_CONSUMPTION', flow:true},
  secondary:{title:'2次指標（活用率・当たり量・構成比）', file:'energy_secondary_c_data.js', global:'ENERGY_SECONDARY_C', diverging:/util_/}
};
var MODES = Object.keys(DS).concat(['grid']);
var VERSION = 'energyfix v1217b';
// 都道府県表示: pref集計データが無い方式のうち、市区町村値の単純合計で県値になる指標だけ許可。
// 比率・当たり量・構成比は再計算材料が無いため対象外として明示する（0埋め・無言の灰色にしない）。
var PREF_SUM = { smallhydro:'all', hhco2:['hhco2_total'] };
var LABEL_OVERRIDE = {
  fit_hydro_cap_kW:'FIT/FIP水力 導入容量（2026年6月末）', fit_hydro_cases:'FIT/FIP水力 導入件数（2026年6月末）',
  fit_geo_cap_kW:'FIT/FIP地熱 導入容量（2026年6月末）', fit_geo_cases:'FIT/FIP地熱 導入件数（2026年6月末）',
  p03_geo_count:'P03地熱発電所 件数（2013年）', p03_geo_cap_kW:'P03地熱発電所 出力（2013年）',
  p03_hydro_count:'P03一般水力発電所 件数（2013年）', p03_hydro_cap_kW:'P03一般水力発電所 出力（2013年）'
};
function labelOf(m){ return LABEL_OVERRIDE[m.label] || m.label; }
function isPref(){ return typeof unitMode !== 'undefined' && unitMode === 'pref'; }
function prefSupported(mode, metric){
  var d = dataOf(mode); if (!d) return false;
  if (d.pref) return true;
  var rule = PREF_SUM[mode]; if (!rule) return false;
  return rule === 'all' || rule.indexOf(metric.v || metric.key) >= 0;
}
var loaded = {}, cur = {mode:null, metric:null, year:null, point:false};
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function fmt(v){ if(v==null||isNaN(v)) return 'データなし'; return Number(v).toLocaleString('ja-JP',{maximumFractionDigits: Math.abs(v)<10?2:(Math.abs(v)<1000?1:0)}); }
function loadScript(src){
  if(loaded[src]) return loaded[src];
  loaded[src] = new Promise(function(res,rej){
    var s=document.createElement('script'); s.src=src+'?v=20261217b';
    s.onload=res; s.onerror=function(){ delete loaded[src]; rej(new Error(src+' の読み込みに失敗しました。HTMLと同じフォルダにこのファイルがあるか確認してください。')); };
    document.head.appendChild(s);
  });
  return loaded[src];
}
function metricsOf(d){ return d.metrics || (d.meta && d.meta.metrics) || []; }
var FIELD_ALIAS = { hhco2_total:'household_co2_1000t', hhco2_per_household:'household_co2_t_per_household',
  hhco2_per_capita:'household_co2_t_per_capita', hhco2_share:'household_co2_share_pct' };
function fieldIndex(d,m){
  var key=m.v||m.key||'';
  var cands=[key, FIELD_ALIAS[key], key.replace(/^(p03_|co2_|repos_|cons_|sec_|self_|m10_)/,'')];
  cands.push(cands[2]+'_kW');                    // p03_*_cap -> *_cap_kW（順序フォールバックだと件数列にずれる）
  cands.push(cands[2].replace(/_cap$/,'_cap_kW'));
  for(var j=0;j<cands.length;j++){ if(!cands[j]) continue; var i=d.fields.indexOf(cands[j]); if(i>=0) return i; }
  return -1;
}
function dataOf(mode){ var c=DS[mode]; return c?window[c.global]:null; }
function yearOf(mode){ var c=DS[mode]; if(c.year) return c.year; if(c.years) return c.years.indexOf(cur.year)>=0?cur.year:c.years[0]; return null; }
function rowOf(mode, code){
  var d=dataOf(mode); if(!d) return null;
  var c=DS[mode], y=yearOf(mode);
  if(isPref()){
    if(d.pref){ var psrc=y?d.pref[y]:d.pref; return psrc?psrc[code]||null:null; }
    return null; // 合計型は valueOf 側で集計する
  }
  var src=d.muni, key=code;
  if(d.wardCity && d.wardCity[code]) key=d.wardCity[code];
  if(!src) return null;
  if(y){ src=src[y]; if(!src) return null; }
  return src[key]||null;
}
function prefSumValue(mode, pc, metric){
  var d=dataOf(mode); if(!d||!d.muni) return null;
  var idx=fieldIndex(d,metric); if(idx<0) return null;
  var sum=0, n=0;
  Object.keys(d.muni).forEach(function(k){
    if(k.slice(0,2)!==pc) return;
    var v=d.muni[k]&&d.muni[k][idx];
    if(v!=null&&!isNaN(v)){ sum+=Number(v); n++; }
  });
  return n?sum:null;
}
function valueOf(mode, code, metric){
  var d=dataOf(mode); if(!d||!metric) return null;
  if(isPref() && !d.pref){
    return prefSupported(mode,metric) ? prefSumValue(mode,code,metric) : null;
  }
  var idx=fieldIndex(d,metric); if(idx<0) return null;
  var r=rowOf(mode,code); if(!r) return null;
  var v=r[idx]; return (v==null||isNaN(v))?null:Number(v);
}
function allValues(mode, metric){
  var d=dataOf(mode), out=[], y=yearOf(mode);
  if(isPref()){
    if(d.pref){ var psrc=y?d.pref[y]:d.pref; if(!psrc) return out;
      var idx=fieldIndex(d,metric);
      Object.keys(psrc).forEach(function(k){ var v=psrc[k]&&psrc[k][idx]; if(v!=null&&!isNaN(v)) out.push(Number(v)); });
    } else if(prefSupported(mode,metric)){
      for(var i=1;i<=47;i++){ var pc=('0'+i).slice(-2); var v=prefSumValue(mode,pc,metric); if(v!=null) out.push(v); }
    }
    return out.sort(function(a,b){return a-b;});
  }
  var src=d.muni; if(!src) return out;
  if(y) src=src[y]||{};
  var idx2=fieldIndex(d,metric);
  Object.keys(src).forEach(function(k){ var v=src[k]&&src[k][idx2]; if(v!=null&&!isNaN(v)) out.push(Number(v)); });
  return out.sort(function(a,b){return a-b;});
}
function quantile(sorted,q){ if(!sorted.length) return 0; return sorted[Math.min(sorted.length-1,Math.floor(q*sorted.length))]; }
function isLight(){ return document.documentElement.getAttribute('data-theme')==='light'; }
function colors(diverging){
  if(diverging) return isLight()?['#2166ac','#67a9cf','#d1e5f0','#f7f7f7','#fddbc7','#ef8a62','#b2182b']:['#2166ac','#4393c3','#92c5de','#f7f7f7','#f4a582','#d6604d','#b2182b'];
  return isLight()?['#fee8c8','#fdd49e','#fdbb84','#fc8d59','#ef6548','#d7301f','#99000d']:['#3a2410','#6e3b12','#9c5416','#c96a1b','#e8890c','#f5a623','#ffd94d'];
}
var paintRetryArmed=false;
function applyPaint(expr,opacity){
  try{
    if(typeof map==='undefined' || !map.getLayer || !map.isStyleLoaded || !map.isStyleLoaded() || !map.getLayer('muni-fill')){
      // スタイル読込前にクリックされた場合: 読込後に現在タブを再描画する（無言で灰色のままにしない）
      if(typeof map!=='undefined' && map.once && !paintRetryArmed){
        paintRetryArmed=true;
        map.once('idle',function(){ paintRetryArmed=false; if(cur.mode && DS[cur.mode]) refresh(); });
      }
      return;
    }
    map.setPaintProperty('muni-fill','fill-color',expr);
    map.setPaintProperty('muni-fill','fill-opacity',opacity);
  }catch(e){ /* スタイル未準備等は idle 再試行に任せる */ }
}
function showError(mode,err){
  var msg=(err&&err.message)||String(err);
  var el=$('energyExtraLegend');
  if(el) el.innerHTML='<div class="geoDoc"><strong>表示できませんでした</strong><br>'+esc(msg)
    +'<br>対処: 最新のzipを公開フォルダへ一番最後に展開し直して、Ctrl+F5で再読み込みしてください。'
    +' <button type="button" id="energyExtraRetry">再試行</button> <span style="opacity:.7">'+VERSION+'</span></div>';
  var b=$('energyExtraRetry');
  if(b) b.addEventListener('click',function(){ activate(mode).catch(function(e){ showError(mode,e); }); });
  var m=$('msg'); if(m) m.textContent='エラー: '+msg;
}
function paint(mode, metric){
  var feats0=isPref() ? ((window.PREF_GJ&&window.PREF_GJ.features)||[]) : ((typeof GJ!=='undefined'&&GJ.features)||[]);
  var pairs=feats0.map(function(f){ return [f.properties.code, valueOf(mode,f.properties.code,metric)]; });
  var vals=pairs.filter(function(p){ return p[1]!=null && !isNaN(p[1]) && (!window.GeoFocus || GeoFocus.inScale(p[0])); })
    .map(function(p){ return Number(p[1]); }).sort(function(a,b){return a-b;});
  if(!vals.length) vals=allValues(mode,metric);
  if(window.GeoFocus) GeoFocus.setMother({ pairs: pairs, unit: metric.unit||'', fmt: null, fixed: false });
  var diverging = DS[mode].diverging && DS[mode].diverging.test(metric.v||metric.key||'');
  var cols=colors(diverging), breaks=[];
  if(diverging){
    var center=/ratio_|self|util_/.test(metric.v||metric.key||'')?100:0;
    var lo=quantile(vals,0.02), hi=quantile(vals,0.98);
    breaks=[lo,(lo+center)/2,center,(hi+center)/2,hi];
    cols=cols.slice(0,6);
  } else {
    breaks=[quantile(vals,0.5),quantile(vals,0.7),quantile(vals,0.85),quantile(vals,0.93),quantile(vals,0.98)];
    cols=cols.slice(0,6);
  }
  // コード→色のmatch式。データなしは灰色（0と区別）。都道府県表示では県ポリゴンを使う
  // （市区町村ポリゴンのコードで県データを引くと全件nullになり無言で灰色になる）
  var expr=['match',['get','code']];
  var features=isPref() ? ((window.PREF_GJ&&window.PREF_GJ.features)||[]) : ((typeof GJ!=='undefined'&&GJ.features)||[]);
  var n=0;
  features.forEach(function(f){
    var code=f.properties.code;
    var v=valueOf(mode,code,metric);
    if(v==null) return;
    var ci=0; while(ci<breaks.length && v>breaks[ci]) ci++;
    expr.push(code, cols[Math.min(ci,cols.length-1)]); n++;
  });
  expr.push(isLight()?'#d9dee6':'#2a3444');
  applyPaint(expr,0.88);
  if(isPref() && !prefSupported(mode,metric)){
    var el=$('energyExtraLegend');
    if(el) el.innerHTML='<div class="geoDoc"><strong>'+esc(labelOf(metric))+'</strong><br>都道府県表示は対象外です（市区町村単位のみ収録。比率・当たり量・構成比は県集計の材料が無いため再計算していません。0では埋めていません）。表示単位を「市区町村」に戻すと表示されます。</div>';
    return;
  }
  if(isPref() && !window.PREF_GJ){
    loadScript('pref_geo.js').then(function(){ if(cur.mode===mode) paint(mode,metric); }).catch(function(e){ showError(mode,e); });
  }
  renderLegend(mode,metric,breaks,cols,diverging,n);
}
function renderLegend(mode,metric,breaks,cols,diverging,n){
  var el=$('energyExtraLegend'); if(!el) return;
  var unit=metric.unit||'';
  var labels=[];
  if(diverging){ labels=['〜'+fmt(breaks[0]),fmt(breaks[0])+'〜'+fmt(breaks[1]),fmt(breaks[1])+'〜'+fmt(breaks[2]),fmt(breaks[2])+'〜'+fmt(breaks[3]),fmt(breaks[3])+'〜'+fmt(breaks[4]),fmt(breaks[4])+'〜']; }
  else { labels=['〜'+fmt(breaks[0]),fmt(breaks[0])+'〜'+fmt(breaks[1]),fmt(breaks[1])+'〜'+fmt(breaks[2]),fmt(breaks[2])+'〜'+fmt(breaks[3]),fmt(breaks[3])+'〜'+fmt(breaks[4]),fmt(breaks[4])+'〜']; }
  var h='<div class="geoDoc"><strong>'+esc(labelOf(metric))+'</strong> '+(unit?'（'+esc(unit)+'）':'')+'<br>';
  labels.forEach(function(l,i){ h+='<span style="display:inline-block;width:12px;height:12px;background:'+cols[i]+';border:1px solid #888;vertical-align:-2px"></span> '+esc(l)+'　'; });
  h+='<span style="display:inline-block;width:12px;height:12px;background:'+(isLight()?'#d9dee6':'#2a3444')+';border:1px solid #888;vertical-align:-2px"></span> データなし';
  h+='<br>'+(isLight()?'濃いほど大きい':'明るいほど大きい')+(diverging?'。中心（100%等）を境に青⇔赤':'')+'。対象 '+n.toLocaleString()+' 件。データなしは0ではありません。 <span style="opacity:.7">'+VERSION+'</span>'
    + (window.GeoFocus ? GeoFocus.legendNote() : '') + '</div>';
  el.innerHTML=h;
}
function explainHtml(metric,d){
  var tags=metric.tags||(metric.tag?[metric.tag]:[]);
  var h='<details class="geoDoc"><summary>指標の説明：'+esc(labelOf(metric))+'</summary><dl>';
  if(tags.length) h+='<dt>区分</dt><dd>'+esc(tags.join('・'))+'</dd>';
  if(metric.def||metric.definition) h+='<dt>定義</dt><dd>'+esc(metric.def||metric.definition)+'</dd>';
  if(metric.source) h+='<dt>出典</dt><dd>'+esc(metric.source)+'</dd>';
  if(metric.time||metric.as_of) h+='<dt>時点</dt><dd>'+esc(metric.time||metric.as_of)+'</dd>';
  if(metric.calc||metric.method) h+='<dt>計算方法</dt><dd>'+esc(metric.calc||metric.method)+'</dd>';
  if(metric.note) h+='<dt>注釈</dt><dd>'+esc(metric.note)+'</dd>';
  if(d&&d.meta){
    if(d.meta.source&&!metric.source) h+='<dt>出典</dt><dd>'+esc(d.meta.source)+'</dd>';
    if(d.meta.definition) h+='<dt>定義（共通）</dt><dd>'+esc(d.meta.definition)+'</dd>';
    if(d.meta.note) h+='<dt>注釈（共通）</dt><dd>'+esc(d.meta.note)+'</dd>';
    if(d.meta.generation) h+='<dt>発電量について</dt><dd>'+esc(d.meta.generation)+'</dd>';
  }
  return h+'</dl></details>';
}
function ensureCtl(){
  if($('ctlEnergyExtra')) return;
  var bar=$('ctlPanelBody')||$('bar'); if(!bar) return;
  var span=document.createElement('span');
  span.className='ctl'; span.id='ctlEnergyExtra'; span.style.display='none';
  span.innerHTML='<span>指標 <select id="energyExtraMetric" style="max-width:100%"></select></span> '
    +'<span id="energyExtraYearWrap" style="display:none">時点 <select id="energyExtraYear"></select></span> '
    +'<span id="energyExtraPointWrap" style="display:none">表示 <select id="energyExtraPoint"><option value="fill">塗りつぶし</option><option value="point">地点</option></select></span>'
    +'<div id="energyExtraExplain"></div><div id="energyExtraLegend"></div>';
  var docs=$('docsBtn'); if(docs&&docs.parentNode===bar) bar.insertBefore(span,docs); else if(bar.id==='ctlPanelBody'&&bar.firstChild) bar.insertBefore(span,bar.firstChild.nextSibling); else bar.appendChild(span);
  $('energyExtraMetric').addEventListener('change',function(){ cur.metric=this.value; refresh(); });
  $('energyExtraYear').addEventListener('change',function(){ cur.year=this.value; refresh(); });
  $('energyExtraPoint').addEventListener('change',function(){ cur.point=this.value==='point'; refresh(); });
}
function currentMetric(mode){
  var d=dataOf(mode); if(!d) return null;
  var ms=metricsOf(d);
  return ms.filter(function(m){return (m.v||m.key)===cur.metric;})[0]||ms[0];
}
function refresh(){
  var mode=cur.mode; if(!mode||mode==='grid') return;
  var d=dataOf(mode), metric=currentMetric(mode); if(!d||!metric) return;
  cur.metric=metric.v||metric.key;
  $('energyExtraExplain').innerHTML=explainHtml(metric,d);
  if(cur.point && DS[mode].points){ showPoints(mode); }
  else { hidePoints(); paint(mode,metric); }
  var msg=$('msg'); if(msg) msg.textContent=DS[mode].title+'：'+labelOf(metric)+(isPref()&&!prefSupported(mode,metric)?'（都道府県表示は対象外）':'（自治体をクリックすると内訳を表示します）');
  if(typeof lastProps!=='undefined'&&lastProps) showPanel(lastProps);
}
function hidePoints(){ try{ if(typeof map!=='undefined'&&map.getLayer&&map.isStyleLoaded&&map.isStyleLoaded()&&map.getLayer('energy-extra-points')) map.setLayoutProperty('energy-extra-points','visibility','none'); }catch(e){} }
function showPoints(mode){
  var files=DS[mode].points;
  Promise.all(files.map(loadScript)).then(function(){
    var pts=[];
    ['ENERGY_P03_POINTS','ENERGY_P03_POINTS_SOLAR1','ENERGY_P03_POINTS_SOLAR2','ENERGY_P03_POINTS_SOLAR3'].forEach(function(k){
      var a=window[k]; if(Array.isArray(a)) pts=pts.concat(a); else if(a&&a.points) pts=pts.concat(a.points);
    });
    var feats=pts.filter(function(p){return Array.isArray(p)?(p[2]!=null&&p[3]!=null):(p.lon!=null&&p.lat!=null);}).map(function(p){
      if(Array.isArray(p)) return {type:'Feature',properties:{name:p[0]||'',type:p[4]||'',cap:p[5]!=null?p[5]:''},geometry:{type:'Point',coordinates:[p[2],p[3]]}};
      return {type:'Feature',properties:{name:p.name||'',type:p.type||p.kind||'',cap:p.cap_kW!=null?p.cap_kW:(p.cap!=null?p.cap:'')},geometry:{type:'Point',coordinates:[p.lon,p.lat]}};
    });
    var fc={type:'FeatureCollection',features:feats};
    if(typeof map==='undefined' || !map.isStyleLoaded || !map.isStyleLoaded()){
      $('energyExtraLegend').innerHTML='<div class="geoDoc">地図の読み込み完了後に地点を表示します…</div>';
      if(typeof map!=='undefined'&&map.once) map.once('idle',function(){ if(cur.mode===mode&&cur.point) showPoints(mode); });
      return;
    }
    if(map.getSource('energy-extra-points')) map.getSource('energy-extra-points').setData(fc);
    else {
      map.addSource('energy-extra-points',{type:'geojson',data:fc});
      map.addLayer({id:'energy-extra-points',type:'circle',source:'energy-extra-points',paint:{'circle-radius':3,'circle-color':'#ff9f1c','circle-stroke-color':'#111','circle-stroke-width':0.5}});
      map.on('click','energy-extra-points',function(e){ var p=e.features[0].properties; $('msg').textContent=(p.name||'発電施設')+'／'+(p.type||'')+(p.cap!==''?'／出力 '+fmt(Number(p.cap))+' kW':'')+'（P03 2013年）'; });
    }
    map.setLayoutProperty('energy-extra-points','visibility','visible');
    map.setPaintProperty('muni-fill','fill-opacity',0.25);
    $('energyExtraLegend').innerHTML='<div class="geoDoc">発電施設の地点 '+feats.length.toLocaleString()+' 件（国土数値情報P03 2013年、全種別。FIT認定設備は含まれません。点をクリックすると名称・種別・出力を表示）</div>';
  }).catch(function(e){ showError(mode,e); });
}
function showPanel(p){
  var mode=cur.mode; if(!DS[mode]) return;
  var d=dataOf(mode); if(!d) return;
  var isPrefMode=isPref();
  var h='<h2>'+esc(p.name)+'</h2><div class="sub">'+esc(p.pref||'')+' ／ '+esc(DS[mode].title)+(isPrefMode?'（都道府県表示）':'')+'</div>';
  var wardNote='';
  if(!isPrefMode&&d.wardCity&&d.wardCity[p.code]) wardNote='<p class="note">政令指定都市は市単位公表のため、市全体の値を表示しています（区へ按分していません）。</p>';
  h+=wardNote+'<h3>指標一覧</h3><table>';
  metricsOf(d).forEach(function(m){
    var v=valueOf(mode,p.code,m);
    var cell=(isPrefMode&&!prefSupported(mode,m))?'対象外（都道府県表示）':(v==null?'データなし':fmt(v)+(m.unit?' '+esc(m.unit):''));
    h+='<tr><td class="k">'+esc(labelOf(m))+'</td><td>'+cell+'</td></tr>';
  });
  h+='</table>';
  var metric=currentMetric(mode);
  if(metric) h+=explainHtml(metric,d);
  if(DS[mode].flow){
    h+='<h3>エネルギーフロー図（推計・按分）</h3><div id="energyFlowBox"></div><p class="note">都道府県別エネルギー消費統計（2022年度確定値）を活動指標で市区町村へ按分した推計です。公式実績ではありません。貨物等を含まない原典範囲のため、総合エネルギー統計の最終消費より小さい定義です。</p>';
  }
  $('panel').innerHTML=h;
  if(DS[mode].flow){
    loadScript('energy_flow_sankey.js').then(function(){
      var box=$('energyFlowBox');
      if(box&&window.renderEnergyFlow) window.renderEnergyFlow(box,p.code);
      else if(box) box.innerHTML='<p class="empty">フロー図を表示できませんでした。</p>';
    }).catch(function(e){ var box=$('energyFlowBox'); if(box) box.innerHTML='<p class="empty">'+esc(e.message)+'</p>'; });
  }
}
function activate(mode){
  ensureCtl();
  cur.mode=mode;
  var ctl=$('ctlEnergyExtra');
  if(mode==='grid'){
    ctl.style.display='';
    $('energyExtraMetric').innerHTML='<option>送配電・電力エリア（情報）</option>';
    $('energyExtraYearWrap').style.display='none'; $('energyExtraPointWrap').style.display='none';
    $('energyExtraExplain').innerHTML='<div class="geoDoc"><strong>送配電・変電所・送電線（M6）</strong><br>全国一律の公開データを確認できなかったため未収録です（国土数値情報に変電所・送電線データセットなし、REPOS電力系統情報は表示のみでダウンロード不可、国土地理院数値地図は利用者登録が必要）。電力エリア（一般送配電事業者10エリア）は地域区分タブの管轄区分「電力エリア」に収録済みのため、そちらで表示してください。</div>';
    $('energyExtraLegend').innerHTML='';
    applyPaint(isLight()?'#d9dee6':'#2a3444',0.5);
    $('msg').textContent='送配電は全国一律公開データなしのため未収録。電力エリアは地域区分タブで表示できます';
    return Promise.resolve();
  }
  ctl.style.display='';
  cur.year=DS[mode].year||(DS[mode].years?DS[mode].years[0]:null);
  $('energyExtraLegend').innerHTML='<div class="geoDoc">データを読み込んでいます…（'+esc(DS[mode].file)+'）</div>';
  $('energyExtraExplain').innerHTML='';
  return loadScript(DS[mode].file).then(function(){
    var d=dataOf(mode);
    if(!d) throw new Error(DS[mode].file+' は読み込めましたが中身が旧版・別ファイルの可能性があります（'+DS[mode].global+' がありません）。');
    var ms=metricsOf(d);
    if(!ms.length||!d.fields) throw new Error(DS[mode].file+' の形式が想定と違います（指標定義がありません）。旧版ファイルの可能性があります。');
    if(!ms.some(function(m){return (m.v||m.key)===cur.metric;})) cur.metric=ms[0]&&(ms[0].v||ms[0].key);
    $('energyExtraMetric').innerHTML=ms.map(function(m){
      var tags=m.tags||(m.tag?[m.tag]:[]);
      return '<option value="'+esc(m.v||m.key)+'"'+((m.v||m.key)===cur.metric?' selected':'')+'>'+esc(labelOf(m))+(tags.length?' ［'+esc(tags.join('・'))+'］':'')+'</option>';
    }).join('');
    var yw=$('energyExtraYearWrap');
    if(DS[mode].years){
      yw.style.display='';
      if(!DS[mode].years.includes(cur.year)) cur.year=DS[mode].years[0];
      $('energyExtraYear').innerHTML=DS[mode].years.map(function(y){return '<option value="'+y+'"'+(y===cur.year?' selected':'')+'>'+DS[mode].yearLabel[y]+'</option>';}).join('');
    } else yw.style.display='none';
    $('energyExtraPointWrap').style.display=DS[mode].points?'':'none';
    if(!DS[mode].points) cur.point=false;
    refresh();
  }).catch(function(e){ showError(mode,e); throw e; });
}
function deactivate(){ var ctl=$('ctlEnergyExtra'); if(ctl) ctl.style.display='none'; hidePoints(); cur.mode=null; }
window.EnergyExtra={MODES:MODES,activate:activate,deactivate:deactivate,showPanel:showPanel,refresh:refresh,isMode:function(m){return MODES.includes(m);}};
})();
