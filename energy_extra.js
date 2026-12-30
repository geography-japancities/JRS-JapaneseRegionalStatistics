// エネルギー・発電 追加小タブ汎用ビューア（2026-12-17）
// H1/H2/H3/H4/H5/H6/M1/M2/M3/M10/L1/2次。データは小タブを開いたときだけ遅延読込。
(function(){
'use strict';
var DS = {
  fit:{title:'再エネ導入（FIT/FIP全電源）', file:'energy_fit_data.js', global:'ENERGY_FIT', years:['2026','2023','2020'], yearLabel:{'2026':'2026年6月末','2023':'2023年3月末','2020':'2020年3月末'}},
  p03:{title:'発電施設・全種別（P03 2013年）', file:'energy_p03_data.js', global:'ENERGY_P03', points:['energy_p03_points.js','energy_p03_points_solar1.js','energy_p03_points_solar2.js','energy_p03_points_solar3.js']},
  demand:{title:'発電・需要実績（2025年度・2024年度）', file:'energy_power_data.js', global:'ENERGY_POWER', years:['2025','2024'], yearLabel:{'2025':'2025年度','2024':'2024年度'}},
  self:{title:'再エネ比率・自給率（2次・推計）', file:'energy_selfsufficiency_data.js', global:'ENERGY_SELFSUFFICIENCY'},
  repos:{title:'導入ポテンシャル（REPOS・推計）', file:'energy_repos_data.js', global:'ENERGY_REPOS'},
  smallhydro:{title:'小水力・地熱（M10）', file:'energy_smallhydro_geo_data.js', global:'ENERGY_SMALLHYDRO_GEO'},
  co2:{title:'CO2排出量・部門別（2023年度・推計）', file:'energy_co2_data.js', global:'ENERGY_CO2'},
  hhco2:{title:'家庭CO2（2023年度・推計）', file:'energy_household_co2_data.js', global:'ENERGY_HOUSEHOLD_CO2'},
  consumption:{title:'エネルギー消費・按分推計（2022年度）', file:'energy_consumption_data.js', global:'ENERGY_CONSUMPTION', flow:true},
  secondary:{title:'2次指標（活用率・当たり量・構成比）', file:'energy_secondary_c_data.js', global:'ENERGY_SECONDARY_C'},
  /* 2026-12-29 統合: 脱炭素制度・表明はカテゴリ塗り分け（未表明・未選定・未設定は無色。
     政令指定都市は市単位公表のため行政区へ複写しない）。洋上風力は海域単位のため
     市町村へ按分せず一覧表示のみ（座標なし）。 */
  decarbon:{title:'脱炭素の取り組み（先行地域・ゼロカーボンシティ・促進区域）', file:'energy_decarbon_policy_data.js', global:'ENERGY_DECARBON_POLICY', categorical:true, noWardCopy:true},
  offshore:{title:'洋上風力の促進区域等（一覧・海域単位）', file:'energy_offshore_wind_data.js', global:'ENERGY_OFFSHORE_WIND', list:true}
};
var MODES = Object.keys(DS);
/* 2026-12-29 energyfix: 種類で色を固定（つくる=緑・黄／発電所=橙／使う=青／CO2=紫／自給度=青緑／伸びしろ=黄緑）。
   黒背景では明るいほど大きく、白背景では濃いほど大きい。明るさの単調変化でも区別できる配色。 */
var MODE_KIND = { fit:'make', smallhydro:'make', p03:'plants', demand:'use', consumption:'use',
  co2:'co2', hhco2:'co2', self:'self', secondary:'self', repos:'potential',
  decarbon:'self', offshore:'potential' };
var DEFAULT_METRIC = { fit:'fit_total_cap', p03:'p03_total_count', demand:'demand_total',
  self:'self_elec_self_rev_pct', repos:'repos_solar_building_MW', smallhydro:'m10_fit_hydro_cap_kW',
  co2:'co2_total', hhco2:'hhco2_per_capita', consumption:'cons_total_GJ_per_capita',
  secondary:'sec_util_solar_pct', decarbon:'zero_carbon_city', offshore:'offshore_zones' };
/* 中心値のある指標だけを明示する（構成比・シェア等の0〜100%指標を中心100で割らない）。
   reverse: 域外依存率は小さい（マイナス）ほど送り出しが多いため赤側にする。 */
var DIVERGING = {
  ratio_rev_demand:{center:100,words:'青＝逆潮流が需要より少なく域内で足りない／赤＝逆潮流が需要を上回り送り出しが多い'},
  ratio_renew_demand:{center:100,words:'青＝再エネ逆潮流が需要より少ない／赤＝需要を上回り送り出しが多い'},
  self_elec_self_rev_pct:{center:100,words:'青＝逆潮流が需要より少なく域内で足りない／赤＝需要を上回り余る（送り出しが多い）'},
  self_elec_renew_self_rev_pct:{center:100,words:'青＝再エネ逆潮流が需要より少ない／赤＝需要を上回り余る'},
  self_elec_dependence_rev_pct:{center:0,reverse:true,words:'赤＝0%未満で送り出しが需要を上回る（域外依存がマイナス）／青＝大きいほど域外に依存'},
  sec_util_solar_pct:{center:100,words:'青＝ポテンシャルに対して導入が少ない／赤＝100%超（注記参照）'},
  sec_util_wind_pct:{center:100,words:'青＝ポテンシャルに対して導入が少ない／赤＝100%超（洋上分を含む場合等、注記参照）'},
  sec_util_hydro_pct:{center:100,words:'青＝ポテンシャルに対して導入が少ない／赤＝100%超（注記参照）'},
  sec_util_geo_pct:{center:100,words:'青＝ポテンシャルに対して導入が少ない／赤＝100%超（注記参照）'}
};
function unitGloss(unit,label){
  var u=(unit||'')+' '+(label||'');
  if(/千kWh/.test(u))return '千kWhは電力量（使った・送った量。1千kWh＝1,000kWh）';
  if(/kWh/.test(u))return 'kWhは電力量（使った・送った量）で、設備の大きさ（kW）とは別';
  if(/MWh/.test(u))return 'MWhは電力量（1MWh＝1,000kWh）';
  if(/\bMW\b|\(MW\)/.test(u))return 'MWは設備の大きさ（1MW＝1,000kW）';
  if(/kW/.test(u))return 'kWは設備の大きさ（瞬間の出力）で、発電した量（kWh）とは別';
  if(/TJ/.test(u))return 'TJ（テラジュール）はエネルギーの熱量の単位';
  if(/GJ/.test(u))return 'GJ（ギガジュール）はエネルギーの熱量の単位（1TJ＝1,000GJ）';
  if(/t-CO2/.test(u))return 't-CO2はCO2排出量の重さ（千t-CO2＝1,000t）';
  if(/%/.test(u))return '%は割合。分母が何かで意味が変わるため定義を確認';
  return '';
}
function timeLabel(mode,metric){
  var key=metric.v||metric.key||'';
  var y=yearOf(mode);
  if(mode==='fit')return DS.fit.yearLabel[y]+'・実績（公表値）';
  if(mode==='demand')return DS.demand.yearLabel[y]+'・実績（公表値）';
  if(mode==='p03')return '2013年・実績（地点集計）。FIT/FIPの最新値（2026年6月末）とは時点・対象が違うため混同しないこと';
  if(mode==='smallhydro')return /p03/.test(key)?'2013年・実績（P03地点集計。FIT最新値とは時点が違う）':'2026年6月末・実績（FIT/FIP公表値）';
  if(mode==='co2')return '2023年度・推計（現況推計。実績ではない）';
  if(mode==='hhco2')return '2023年度・推計（分母の世帯数・人口は2020年国勢調査）';
  if(mode==='consumption')return '2022年度・按分推計（都道府県確定値を市区町村へ按分。実績ではない）';
  if(mode==='repos')return (metric.time||'推計')+'・推計（REPOS。種別ごとに推計年度が違う）';
  if(mode==='self'){
    if(/allenergy|renewable_direct/.test(key))return '2022年度按分推計等を使う参考推計（実績ではない）';
    return '2024年度・実績の逆潮流÷需要から算出した2次指標';
  }
  if(mode==='secondary'){
    if(/^sec_util_/.test(key))return '導入実績2026年6月末÷ポテンシャル推計（R3〜R5推計）の2次指標・推計を含む';
    if(/co2/.test(key))return '2023年度・推計（分母の人口は2020年）';
    if(/rev_/.test(key))return '2024年度・実績（分母の人口は2020年）';
    return '2026年6月末・実績（分母の人口は2020年）';
  }
  if(mode==='decarbon')return (metric.time||'')+'・公表値（制度・表明のカテゴリ。時点は指標ごとに固定）';
  if(mode==='offshore')return '2026年3月現在・公表値（一覧のみ。市町村按分なし）';
  return metric.time||'';
}
function metricNote(mode,metric){
  var key=metric.v||metric.key||'';
  if(key==='self_elec_dependence_rev_pct')
    return '域外依存率＝100−電力自給率（逆潮流ベース）。マイナスは「依存が負」ではなく、逆潮流（送り出し）が需要を上回っている状態。需要が小さい自治体では−2,000%以下のような極端な値になるため、率だけでなく需要・逆潮流の実量と併せて読むこと。';
  if(/^sec_util_/.test(key))
    return 'ポテンシャル活用率が100%を超えるのは、分子の導入実績（FIT/FIP認定・導入の範囲）と分母のポテンシャル推計（REPOSの対象範囲・推計年度）が一致しないため起こり得る（例：風力は洋上分を含む場合）。100%超を「使い切った」とは読まず、範囲の違いとして読むこと。';
  if(mode==='p03'||/p03/.test(key))
    return '発電施設は2013年の収録で、その後の新設・廃止は反映されていない。FIT/FIP導入容量（2026年6月末）とは時点も対象（認定設備を含むか）も違う。';
  if(/biomass_wood/.test(key))
    return '木質バイオマスは発生量ベース（森林由来分の発生量と、その発熱量換算）で、設備容量（MW）で表す導入ポテンシャルそのものではない。値のない44自治体は欠測で0ではない。';
  if(/ground_heat/.test(key))
    return '地中熱は平成27年度（2015年度）推計で、他種別（R3〜R5推計）より時点が古い。種別間合計は作らない。';
  if(/solar_heat/.test(key))
    return '太陽熱は令和4年度（R4）推計。種別ごとに推計年度が違うため種別間合計は作らない。';
  if(mode==='decarbon'){
    if(key==='decarbon_preceding_round')
      return '脱炭素先行地域は市町村全域ではなく計画の対象エリア（街区・集落等）での取り組み。未選定（無色）は脱炭素の取り組みがないことを意味しない。辞退3件（三郷町・姫路市・松本市）は灰色で区別する。政令指定都市は市単位のため行政区は無色（区へ複写しない）。';
    if(key==='decarbon_preceding_status')
      return '辞退3件は三郷町（2024年3月18日）・姫路市（2024年12月16日）・松本市（2025年9月11日）。未選定（無色）は取り組みなしを意味しない。政令指定都市は市単位のため行政区は無色（区へ複写しない）。';
    if(key==='zero_carbon_city')
      return '未表明（無色）は取り組みなしを意味しない（表明は意思表示で、実行計画の策定や個別施策は別）。都道府県は46都道府県が表明し、未表明は茨城県のみ（都道府県表示の右パネル参照）。政令指定都市は市単位のため行政区は無色（区へ複写しない。未表明の政令市は名古屋市のみ）。';
    if(key==='sokushin_area')
      return '未設定（無色）は再エネ導入がないことを意味しない。促進区域は市町村全域ではなく建物の屋根・公共用地等に限る例が多い。既存DB収録79件（2026年3月末）から94件（2026年9月末）への更新。政令指定都市は市単位のため行政区は無色（区へ複写しない）。';
  }
  return '';
}
// 都道府県表示: pref集計データが無い方式のうち、市区町村値の単純合計で県値になる指標だけ許可。
// 比率・当たり量・構成比は再計算材料が無いため対象外として明示する（0埋め・無言の灰色にしない）。
var PREF_SUM = { smallhydro:'all', hhco2:['hhco2_total'] };
var LABEL_OVERRIDE = {
  '再エネ導入ポテンシャル・木質バイオマス_発生量（森林由来分）(千m3/年) [R5推計]（推計）':'木質バイオマス発生量（森林由来分・発生量ベース、導入ポテンシャルそのものではない）(千m3/年) [R5推計]（推計）',
  '再エネ導入ポテンシャル・木質バイオマス_発熱量（発生量ベース）(GJ/年) [R5推計]（推計）':'木質バイオマス発熱量（発生量ベース、導入ポテンシャルそのものではない）(GJ/年) [R5推計]（推計）',
  fit_hydro_cap_kW:'FIT/FIP水力 導入容量（2026年6月末）', fit_hydro_cases:'FIT/FIP水力 導入件数（2026年6月末）',
  fit_geo_cap_kW:'FIT/FIP地熱 導入容量（2026年6月末）', fit_geo_cases:'FIT/FIP地熱 導入件数（2026年6月末）',
  p03_geo_count:'P03地熱発電所 件数（2013年）', p03_geo_cap_kW:'P03地熱発電所 出力（2013年）',
  p03_hydro_count:'P03一般水力発電所 件数（2013年）', p03_hydro_cap_kW:'P03一般水力発電所 出力（2013年）'
};
function labelOf(m){ return LABEL_OVERRIDE[m.label] || m.label; }
function isPref(){ return typeof unitMode !== 'undefined' && unitMode === 'pref'; }
function prefSupported(mode, metric){
  var d = dataOf(mode); if (!d) return false;
  if (DS[mode] && DS[mode].categorical) return false; // 県列は表明有無・県内件数で市区町村指標と意味が違う
  if (d.pref) return true;
  var rule = PREF_SUM[mode]; if (!rule) return false;
  return rule === 'all' || rule.indexOf(metric.v || metric.key) >= 0;
}
var loaded = {}, cur = {mode:null, metric:null, year:null, point:false};
var suppressMetricChange=false;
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
  hhco2_per_capita:'household_co2_t_per_capita', hhco2_share:'household_co2_share_pct',
  decarbon_preceding_round:'preceding_round', decarbon_preceding_status:'preceding_status',
  zero_carbon_city:'zero_carbon' };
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
  if(d.wardCity && d.wardCity[code]){
    if(DS[mode] && DS[mode].noWardCopy) return null; // 政令市は市単位。行政区へ複写しない
    key=d.wardCity[code];
  }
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
var RAMPS = {
  make:     {dark:['#12351f','#1b5e33','#2e8b57','#4caf6d','#8fd14f','#f6d743'], light:['#e8f5d0','#b7e39a','#6fbf73','#2e8b57','#1b5e33','#0d3b21']},
  plants:   {dark:['#3a2410','#6e3b12','#9c5416','#c96a1b','#f0a13c','#ffd94d'], light:['#fff3d6','#fbd38d','#f0a13c','#c96a1b','#8c4a12','#5c2e08']},
  use:      {dark:['#0b2a4a','#14508c','#1f7fc1','#3fa7d6','#7cc7e8','#e0f4ff'], light:['#e0f4ff','#a8d8f0','#5aa9d6','#1f7fc1','#14508c','#0b2a4a']},
  co2:      {dark:['#2a1a4a','#4a2a7a','#6a3fa0','#8e5fc0','#b08ac9','#e6d7f5'], light:['#efe6f7','#d3bce8','#a97fd0','#7a4fa8','#4a2a7a','#2a1a4a']},
  self:     {dark:['#0b3333','#145959','#1f7a7a','#3fa7a0','#7cc7b8','#dff5ec'], light:['#dff5ec','#a8ddd0','#5ab8a8','#1f7a7a','#145959','#0b3333']},
  potential:{dark:['#2a3305','#4a5c0e','#6e8c1b','#94b82e','#c0d94d','#f2f7a8'], light:['#f2f7d0','#dbe89a','#aec94d','#7a9c1b','#4a5c0e','#2a3305']}
};
function rampOf(mode){ var r=RAMPS[MODE_KIND[mode]]||RAMPS.use; return isLight()?r.light:r.dark; }
function pickColors(ramp,n){
  if(n<=1)return [ramp[ramp.length-1]];
  var out=[]; for(var i=0;i<n;i++)out.push(ramp[Math.round(i*(ramp.length-1)/(n-1))]);
  return out;
}
/* 凡例の階級計算。区切りは必ず昇順・重複なし。
   順序尺度: 0がある指標は0を1階級にし、0より大きい値だけで分位区切りする（「0〜0」を作らない）。
   中心値尺度: 中心の上下で別々に分位区切りする（上側が無い指標で区切りが逆転しない）。 */
/* カテゴリ指標の区分定義。values の順に色を割り当て、values に無い値
   （未表明0・未選定null・未設定null）は無色にする。濃淡スケールにはしない。 */
var CATEGORIES = {
  decarbon_preceding_round:{ values:[1,2,3,4,5,6,7],
    labels:['第1回','第2回','第3回','第4回','第5回','第6回','第7回'],
    colors:['#0b3d5c','#14507a','#1b6ca8','#2e8b57','#57a773','#8fd14f','#f6d743'],
    uncolored:'未選定', withdrawn:true },
  decarbon_preceding_status:{ values:[1,2], labels:['選定中','辞退'],
    colors:['#2e8b57','#8a8a8a'], uncolored:'未選定' },
  zero_carbon_city:{ values:[1], labels:['表明'], colors:['#1f7a7a'], uncolored:'未表明' },
  sokushin_area:{ values:[1], labels:['設定済み'], colors:['#c96a1b'], uncolored:'未設定' }
};
function computeClasses(vals,mode,metric){
  var key=metric.v||metric.key||'';
  var cat=CATEGORIES[key];
  if(cat){
    var labels=cat.labels.slice(), colors=cat.colors.slice();
    if(cat.withdrawn){ labels.push('辞退'); colors.push('#8a8a8a'); }
    return {breaks:cat.values.slice(),colors:colors,labels:labels,diverging:false,spec:null,
      categorical:true,catValues:cat.values.slice(),uncolored:cat.uncolored,withdrawn:!!cat.withdrawn};
  }
  var spec=DIVERGING[key]||null;
  var sorted=vals.slice().sort(function(a,b){return a-b;});
  if(!sorted.length)return {breaks:[],colors:[],labels:[],diverging:!!spec,spec:spec};
  if(sorted[0]===sorted[sorted.length-1])
    return {breaks:[],colors:pickColors(rampOf(mode),1),labels:[fmt(sorted[0])],diverging:!!spec,spec:spec};
  if(spec){
    var center=spec.center;
    var below=sorted.filter(function(v){return v<center;});
    var above=sorted.filter(function(v){return v>center;});
    function sideBreaks(side,aboveSide){
      var out=[];
      [1/3,2/3].forEach(function(q){
        var b=quantile(side,q);
        if(b==null)return;
        if(aboveSide?(b>center):(b<center)) { if(out.indexOf(b)<0)out.push(b); }
      });
      return out.sort(function(a,b){return a-b;});
    }
    var bBelow=sideBreaks(below,false), bAbove=sideBreaks(above,true);
    var breaks=bBelow.concat([center]).concat(bAbove);
    var nBelow=bBelow.length+1, nAbove=bAbove.length+1;
    var blue=['#2166ac','#4393c3','#92c5de'].slice(3-nBelow);
    var red=['#f4a582','#d6604d','#b2182b'].slice(0,nAbove);
    var cols=spec.reverse?red.slice().reverse().concat(blue):blue.concat(red);
    /* reverse時は下側（送り出し多）ほど濃い赤、上側（依存大）ほど濃い青になるよう並べ替える */
    if(spec.reverse)cols=['#b2182b','#d6604d','#f4a582'].slice(3-nBelow).concat(['#92c5de','#4393c3','#2166ac'].slice(0,nAbove));
    var labels=breaks.map(function(b,i){return i===0?('〜'+fmt(b)):(fmt(breaks[i-1])+'超〜'+fmt(b));});
    labels.push(fmt(breaks[breaks.length-1])+'超');
    return {breaks:breaks,colors:cols,labels:labels,diverging:true,spec:spec};
  }
  var zeroClass=sorted[0]===0&&sorted[sorted.length-1]>0;
  var base=zeroClass?sorted.filter(function(v){return v>0;}):sorted;
  var breaks=[];
  [0.5,0.7,0.85,0.93,0.98].forEach(function(q){
    var b=quantile(base,q);
    if(b!=null&&b<base[base.length-1]&&(zeroClass?b>0:b>base[0])&&breaks.indexOf(b)<0)breaks.push(b);
  });
  breaks.sort(function(a,b){return a-b;});
  var labels=[];
  if(zeroClass){
    labels.push('0');
    breaks.forEach(function(b,i){labels.push((i===0?'0超〜':fmt(breaks[i-1])+'超〜')+fmt(b));});
    labels.push(breaks.length?fmt(breaks[breaks.length-1])+'超':'0超');
  }else{
    breaks.forEach(function(b,i){labels.push(i===0?('〜'+fmt(b)):(fmt(breaks[i-1])+'超〜'+fmt(b)));});
    labels.push(breaks.length?fmt(breaks[breaks.length-1])+'超':fmt(base[0])+'〜');
  }
  return {breaks:breaks,colors:pickColors(rampOf(mode),labels.length),labels:labels,
    diverging:false,spec:null,zeroClass:zeroClass};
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
    +' <button type="button" id="energyExtraRetry">再試行</button></div>';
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
  var cls=computeClasses(vals,mode,metric);
  var breaks=cls.breaks, cols=cls.colors;
  var expr=['match',['get','code']];
  var features=isPref() ? ((window.PREF_GJ&&window.PREF_GJ.features)||[]) : ((typeof GJ!=='undefined'&&GJ.features)||[]);
  var n=0;
  var catCounts={};
  features.forEach(function(f){
    var code=f.properties.code;
    var v=valueOf(mode,code,metric);
    if(v==null) return;
    var ci;
    if(cls.categorical){
      ci=cls.catValues.indexOf(v);
      if(ci<0) return; // 未表明0等は無色（0の階級を作らない）
      if(cls.withdrawn){
        var st=valueOf(mode,code,{key:'decarbon_preceding_status'});
        if(st===2) ci=cls.labels.length-1; // 辞退3件は選定回ではなく灰色で区別
      }
      catCounts[ci]=(catCounts[ci]||0)+1;
    }
    else if(cls.zeroClass&&v===0)ci=0;
    else{
      ci=0; while(ci<breaks.length && v>breaks[ci]) ci++;
      if(cls.zeroClass)ci+=1;
    }
    expr.push(code, cols[Math.min(ci,cols.length-1)]); n++;
  });
  expr.push(isLight()?'#d9dee6':'#2a3444');
  applyPaint(expr,0.88);
  if(isPref() && !prefSupported(mode,metric)){
    var el=$('energyExtraLegend');
    if(el) el.innerHTML='<div class="geoDoc"><strong>'+esc(labelOf(metric))+'</strong><br>時点：'+esc(timeLabel(mode,metric))+'<br>'+(DS[mode].categorical
      ? '都道府県表示では地図の塗り分けは対象外です（市区町村単位の制度・表明のため。都道府県の表明有無と県内件数は、都道府県をクリックすると右パネルに表示します。0では埋めていません）。表示単位を「市区町村」に戻すと塗り分けが表示されます。'
      : '都道府県表示は対象外です（市区町村単位のみ収録。比率・当たり量・構成比は県集計の材料が無いため再計算していません。0では埋めていません）。表示単位を「市区町村」に戻すと表示されます。')+'</div>';
    return;
  }
  if(isPref() && !window.PREF_GJ){
    loadScript('pref_geo.js').then(function(){ if(cur.mode===mode) paint(mode,metric); }).catch(function(e){ showError(mode,e); });
  }
  renderLegend(mode,metric,cls,n,pairs,catCounts);
}
function renderLegend(mode,metric,cls,n,pairs,catCounts){
  var el=$('energyExtraLegend'); if(!el) return;
  var unit=metric.unit||'';
  var gloss=unitGloss(unit,labelOf(metric));
  var note=metricNote(mode,metric);
  var h='<div class="geoDoc"><strong>'+esc(labelOf(metric))+'</strong> '+(unit?'（'+esc(unit)+'）':'')
    +'<br>時点：'+esc(timeLabel(mode,metric))+(gloss?'<br>'+esc(gloss):'')+'<br>';
  cls.labels.forEach(function(l,i){ h+='<span style="display:inline-block;width:12px;height:12px;background:'+cls.colors[i]+';border:1px solid #888;vertical-align:-2px"></span> '+esc(l)
    +(cls.categorical&&catCounts?' '+((catCounts[i]||0).toLocaleString())+'件':'')+'　'; });
  h+='<span style="display:inline-block;width:12px;height:12px;background:'+(isLight()?'#d9dee6':'#2a3444')+';border:1px solid #888;vertical-align:-2px"></span> '
    +(cls.categorical?esc(cls.uncolored)+'（無色）':'データなし');
  h+='<br>'+(cls.categorical
      ? 'カテゴリ塗り分け（濃淡・優劣ではない）。無色＝'+esc(cls.uncolored)+'で「取り組みなし」ではない。政令指定都市は市単位のため行政区は無色。'
      : cls.diverging?esc(cls.spec.words)+'。中心は'+fmt(cls.spec.center)+(unit||'')+'。'
      :(isLight()?'濃いほど大きい':'明るいほど大きい')+'（優劣ではなく大小）。')
    +'対象 '+n.toLocaleString()+' 件。データなしは0ではありません。'
    +(cls.categorical?'フォーカス帯の単純平均は区分コードの平均で、量・優劣ではない。':'')
    +(note?'<br>'+esc(note):'')
    + (window.GeoFocus ? GeoFocus.legendNote() : '') + '</div>';
  el.innerHTML=h;
  /* 自動検査用に選択中指標・区切り・平均を機械可読で残す（表示には出ない） */
  var vs=(pairs||[]).map(function(p){return p[1];}).filter(function(v){return v!=null&&!isNaN(v);});
  el.dataset.metric=metric.v||metric.key||'';
  el.dataset.breaks=JSON.stringify(cls.breaks);
  el.dataset.labels=JSON.stringify(cls.labels);
  el.dataset.n=String(vs.length);
  el.dataset.mean=vs.length?String(vs.reduce(function(a,b){return a+b;},0)/vs.length):'';
}
/* 指標説明は metric_explain.js の「ⓘ この指標」1つだけに表示する（ここでは作らない）。 */
function ensureCtl(){
  if($('ctlEnergyExtra')) return;
  var bar=$('ctlPanelBody')||$('bar'); if(!bar) return;
  var span=document.createElement('span');
  span.className='ctl'; span.id='ctlEnergyExtra'; span.style.display='none';
  span.innerHTML='<span>指標 <select id="energyExtraMetric" style="max-width:100%"></select></span> '
    +'<span id="energyExtraYearWrap" style="display:none">時点 <select id="energyExtraYear"></select></span> '
    +'<span id="energyExtraPointWrap" style="display:none">表示 <select id="energyExtraPoint"><option value="fill">塗りつぶし</option><option value="point">地点</option></select></span>'
    +'<div id="energyExtraLegend"></div>';
  var docs=$('docsBtn'); if(docs&&docs.parentNode===bar) bar.insertBefore(span,docs); else if(bar.id==='ctlPanelBody'&&bar.firstChild) bar.insertBefore(span,bar.firstChild.nextSibling); else bar.appendChild(span);
  $('energyExtraMetric').addEventListener('change',function(){ if(suppressMetricChange)return; cur.metric=this.value; refresh(); });
  $('energyExtraYear').addEventListener('change',function(){ cur.year=this.value; refresh(); });
  $('energyExtraPoint').addEventListener('change',function(){ cur.point=this.value==='point'; refresh(); });
}
function currentMetric(mode){
  var d=dataOf(mode); if(!d) return null;
  var ms=metricsOf(d);
  return ms.filter(function(m){return (m.v||m.key)===cur.metric;})[0]||ms[0];
}
function refresh(){
  var mode=cur.mode; if(!mode||!DS[mode]) return;
  var d=dataOf(mode), metric=currentMetric(mode); if(!d||!metric) return;
  cur.metric=metric.v||metric.key;
  var sel=$('energyExtraMetric');
  if(sel&&sel.value!==cur.metric)sel.value=cur.metric;
  if(DS[mode].list){ hidePoints(); renderOffshoreLegend(mode,metric); }
  else if(cur.point && DS[mode].points){ showPoints(mode); }
  else { hidePoints(); paint(mode,metric); }
  var msg=$('msg'); if(msg) msg.textContent=DS[mode].title+'：'+labelOf(metric)+'（'+timeLabel(mode,metric)+'）'+(isPref()&&!prefSupported(mode,metric)?'（都道府県表示は対象外）':'（自治体をクリックすると内訳を表示します）');
  /* 説明（ⓘ この指標）を選択中指標で作り直す。自分のchange処理は抑止して二重描画を防ぐ */
  if(sel){
    suppressMetricChange=true;
    try{ sel.dispatchEvent(new Event('change',{bubbles:true})); }catch(e){}
    suppressMetricChange=false;
    if(window.GeoExplain&&GeoExplain.showForSelect)GeoExplain.showForSelect(sel);
  }
  if(typeof lastProps!=='undefined'&&lastProps) showPanel(lastProps);
  else if(DS[mode].list) showPanel(null);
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
var OFFSHORE_KINDS=[['促進区域','#b2182b'],['有望区域','#f0a13c'],['準備区域','#3fa7d6'],['港湾区域内','#2e8b57']];
function offshoreMetric(d){
  return {key:'offshore_zones',label:'洋上風力 促進区域等（一覧44区域）',unit:'区域',
    def:'再エネ海域利用法に基づく促進区域・有望区域・準備区域と、港湾区域内の区域の一覧。海域単位の指定で市町村の区域とは対応しないため、市町村へ按分・帰属させず一覧のみ表示する。一覧の自治体名は区域名に含まれる名称のみで、区域がその市町村に属することを意味しない。座標は原典位置図から推定していないため未収録。',
    source:d.meta.source,time:d.meta.time,
    note:d.meta.note+' 利用条件：'+d.meta.license+'（出典明記・加工明記）'};
}
function renderOffshoreLegend(mode,metric){
  var d=dataOf(mode); if(!d) return;
  var nodata=isLight()?'#d9dee6':'#2a3444';
  applyPaint(['match',['get','code'],'__none__',nodata,nodata],0.88);
  if(window.GeoFocus) GeoFocus.setMother({pairs:[],unit:'',fmt:null,fixed:true});
  var el=$('energyExtraLegend'); if(!el) return;
  var h='<div class="geoDoc"><strong>'+esc(labelOf(metric))+'</strong>（区域）<br>時点：'+esc(timeLabel(mode,metric))+'<br>';
  OFFSHORE_KINDS.forEach(function(k){
    var n=d.zones.filter(function(z){return z.kind===k[0];}).length;
    h+='<span style="display:inline-block;width:12px;height:12px;background:'+k[1]+';border:1px solid #888;vertical-align:-2px"></span> '+esc(k[0])+' '+n+'区域　';
  });
  h+='<br>海域単位の指定のため地図の市町村塗り分けはしない（無色）。区域名・区分・備考の一覧は右パネルに表示する。'
    +'自治体名は区域名に含まれる名称のみで、区域の帰属ではない。座標は未収録（原典位置図から推定しない）。'
    +'<br>出典：'+esc(d.meta.source)+'を加工して作成（'+esc(d.meta.license)+'）。</div>';
  el.innerHTML=h;
  el.dataset.metric=metric.v||metric.key||'';
  el.dataset.breaks='[]';
  el.dataset.labels=JSON.stringify(OFFSHORE_KINDS.map(function(k){return k[0];}));
  el.dataset.n=String(d.zones.length);
  el.dataset.mean='';
}
function showOffshorePanel(p){
  var d=dataOf('offshore'); if(!d) return;
  var h='<h2>洋上風力の促進区域等</h2><div class="sub">一覧44区域 ／ '+esc(DS.offshore.title)+'</div>';
  h+='<p class="note">時点：2026年3月現在。海域単位の指定で市町村の区域とは対応しないため、市町村へ按分・帰属させていません。'
    +'自治体名は区域名に含まれる名称のみです。座標は原典位置図から推定していないため未収録です。</p>';
  if(p&&p.code){
    var rel=d.zones.filter(function(z){return (z.relatedMuni||[]).some(function(m){return m.code===p.code;});});
    h+='<h3>'+esc(p.name)+'の名が区域名に含まれる区域</h3>';
    h+=rel.length?('<table>'+rel.map(function(z){
        return '<tr><td class="k">'+esc(z.kind)+'</td><td>'+esc(z.name)+(z.note?'（'+esc(z.note)+'）':'')+'</td></tr>';
      }).join('')+'</table>')
      :'<p class="empty">区域名にこの自治体名を含む区域はありません（区域の有無そのものではありません）。</p>';
  }
  OFFSHORE_KINDS.forEach(function(k){
    var zones=d.zones.filter(function(z){return z.kind===k[0];});
    h+='<h3><span style="display:inline-block;width:12px;height:12px;background:'+k[1]
      +';border:1px solid #888;vertical-align:-2px"></span> '+esc(k[0])+'（'+zones.length+'区域）</h3><table>';
    zones.forEach(function(z){
      var names=(z.relatedMuni||[]).map(function(m){return m.pref+m.name;}).join('・');
      h+='<tr><td class="k">'+esc(z.name)+'</td><td>'+(names?esc(names):'（区域名に自治体名なし）')
        +(z.note?'<br>'+esc(z.note):'')+'</td></tr>';
    });
    h+='</table>';
  });
  h+='<p class="note">出典：'+esc(d.meta.source)+'を加工して作成。利用条件：'+esc(d.meta.license)
    +'。定義は左の「ⓘ この指標」を確認してください。</p>';
  $('panel').innerHTML=h;
}
function catText(key,v,status){
  if(key==='decarbon_preceding_round')return v==null?'未選定':('第'+v+'回'+(status===2?'（辞退）':'（選定中）'));
  if(key==='decarbon_preceding_status')return v===1?'選定中':(v===2?'辞退':'未選定');
  if(key==='zero_carbon_city')return v===1?'表明':'未表明';
  if(key==='sokushin_area')return v===1?'設定済み':'未設定';
  return v==null?'データなし':fmt(v);
}
function showPanel(p){
  var mode=cur.mode; if(!DS[mode]) return;
  var d=dataOf(mode); if(!d) return;
  if(DS[mode].list){ showOffshorePanel(p); return; }
  if(!p) return;
  var isPrefMode=isPref();
  var h='<h2>'+esc(p.name)+'</h2><div class="sub">'+esc(p.pref||'')+' ／ '+esc(DS[mode].title)+(isPrefMode?'（都道府県表示）':'')+'</div>';
  var wardNote='';
  if(!isPrefMode&&d.wardCity&&d.wardCity[p.code]) wardNote=DS[mode].noWardCopy
    ? '<p class="note">政令指定都市は市単位公表のため、地図では行政区を無色にし区へ複写していません。下表は市全体の値です。</p>'
    : '<p class="note">政令指定都市は市単位公表のため、市全体の値を表示しています（区へ按分していません）。</p>';
  h+=wardNote;
  if(isPrefMode&&DS[mode].categorical&&d.pref&&d.pref[p.code]){
    var pr=d.pref[p.code];
    var prefLabels={zero_carbon_pref:'都道府県のゼロカーボンシティ表明（2026年3月31日時点）',
      zero_carbon_muni_count:'県内の表明市区町村数（同上）',
      preceding_active_muni_count:'県内の脱炭素先行地域・選定中市町村数（2026年2月13日時点）',
      sokushin_muni_count:'県内の地域脱炭素化促進区域・設定済み市町村数（2026年9月末時点）'};
    h+='<h3>都道府県集計</h3><table>';
    (d.prefFields||[]).forEach(function(f,i){
      var v=pr[i];
      var cell=f==='zero_carbon_pref'?(v===1?'表明':'未表明（取り組みなしを意味しない）'):fmt(v)+' 市町村';
      h+='<tr><td class="k">'+esc(prefLabels[f]||f)+'</td><td>'+cell+'</td></tr>';
    });
    h+='</table><p class="note">市区町村単位の塗り分けは表示単位を「市区町村」に戻すと表示されます。</p>';
  }else{
    h+='<h3>指標一覧</h3><table>';
    var cityRow=(!isPrefMode&&DS[mode].noWardCopy&&d.wardCity&&d.wardCity[p.code]&&d.muni)
      ? d.muni[d.wardCity[p.code]] : null;
    var statusIdx=d.fields?d.fields.indexOf('preceding_status'):-1;
    metricsOf(d).forEach(function(m){
      var key=m.v||m.key;
      var v, cell;
      if(cityRow){
        var idx=fieldIndex(d,m);
        v=idx>=0?cityRow[idx]:null;
        cell=catText(key,v,statusIdx>=0?cityRow[statusIdx]:null)+'（市全体）';
      }else{
        v=valueOf(mode,p.code,m);
        if(isPrefMode&&!prefSupported(mode,m))cell='対象外（都道府県表示）';
        else if(DS[mode].categorical){
          var row=rowOf(mode,p.code);
          cell=catText(key,v,(row&&statusIdx>=0)?row[statusIdx]:null);
        }
        else cell=(v==null?'データなし':fmt(v)+(m.unit?' '+esc(m.unit):''));
      }
      h+='<tr><td class="k">'+esc(labelOf(m))+'</td><td>'+cell+'</td></tr>';
    });
    h+='</table>';
  }
  var metric=currentMetric(mode);
  if(metric){
    var gloss=unitGloss(metric.unit||'',labelOf(metric));
    var note=metricNote(mode,metric);
    h+='<p class="note">表示中：'+esc(labelOf(metric))+'／時点：'+esc(timeLabel(mode,metric))
      +(gloss?'／'+esc(gloss):'')+(note?'<br>'+esc(note):'')
      +'<br>定義・出典は左の「ⓘ この指標」を確認してください。</p>';
  }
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
  ctl.style.display='';
  cur.year=DS[mode].year||(DS[mode].years?DS[mode].years[0]:null);
  $('energyExtraLegend').innerHTML='<div class="geoDoc">データを読み込んでいます…（'+esc(DS[mode].file)+'）</div>';
  return loadScript(DS[mode].file).then(function(){
    var d=dataOf(mode);
    if(!d) throw new Error(DS[mode].file+' は読み込めましたが中身が旧版・別ファイルの可能性があります（'+DS[mode].global+' がありません）。');
    if(DS[mode].list&&!d.metrics){ d.metrics=[offshoreMetric(d)]; d.fields=[]; }
    var ms=metricsOf(d);
    if(!ms.length||!d.fields) throw new Error(DS[mode].file+' の形式が想定と違います（指標定義がありません）。旧版ファイルの可能性があります。');
    if(!ms.some(function(m){return (m.v||m.key)===cur.metric;})){
      var def=DEFAULT_METRIC[mode];
      cur.metric=ms.some(function(m){return (m.v||m.key)===def;})?def:(ms[0]&&(ms[0].v||ms[0].key));
    }
    $('energyExtraMetric').innerHTML=ms.map(function(m){
      var tags=m.tags||(m.tag?[m.tag]:[]);
      return '<option value="'+esc(m.v||m.key)+'" data-lookup="'+esc(m.label)+'"'+((m.v||m.key)===cur.metric?' selected':'')+'>'+esc(labelOf(m))+(tags.length?' ［'+esc(tags.join('・'))+'］':'')+'</option>';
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
function deactivate(){
  var ctl=$('ctlEnergyExtra'); if(ctl) ctl.style.display='none'; hidePoints();
  if(cur.mode&&DS[cur.mode]&&DS[cur.mode].list&&(typeof lastProps==='undefined'||!lastProps)){
    var panel=$('panel');
    if(panel&&panel.textContent.indexOf('洋上風力の促進区域等')>=0)
      panel.innerHTML='<div class="empty">自治体をクリックすると内訳を表示します。</div>';
  }
  cur.mode=null;
}
window.EnergyExtra={MODES:MODES,activate:activate,deactivate:deactivate,showPanel:showPanel,refresh:refresh,isMode:function(m){return MODES.includes(m);},computeClasses:computeClasses};
})();
