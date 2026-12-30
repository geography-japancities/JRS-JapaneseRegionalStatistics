/* 災害タブ B群 (M2/M4/M5/M6/M9/M10/L3) アドオン 2026-12-17
   disaster.html 本体は書き換えず、このファイル1本の読み込みで小タブ「災害詳細・想定」を追加する。
   データは disaster_b_data.js (window.DISASTER_B) を小タブ選択時に遅延読み込み。
   海岸保全の地点は disaster_b_coast_pts.js をチェックON時のみ遅延読み込み。 */
(function(){
'use strict';
if (window.__DISASTER_B_ADDON__) return; window.__DISASTER_B_ADDON__ = true;
var B_MODE = 'bdetail';
var RAMP_HAZ = ['#39424e','#8c2d04','#d94801','#f16913','#fd8d3c','#fdae6b','#ffffcc'];
var RAMP_BLUE = ['#08306b','#08519c','#2171b5','#4292c6','#6baed6','#bdd7e7','#ffffff'];
function sc(stops, colors, fmt){ return {stops:stops, colors:colors, fmt:fmt}; }
var SC_COUNT = sc([1,2,4,7,12,20], RAMP_HAZ, function(v){return fmt(v)+'件';});
var SC_COUNT_BIG = sc([1,5,15,40,100,250], RAMP_HAZ, function(v){return fmt(v)+'件';});
var SC_PCT = sc([0.1,1,5,15,30,50], RAMP_HAZ, function(v){return v+'%';});
var SC_KM = sc([0.1,2,5,10,25,50], RAMP_BLUE, function(v){return v+'km';});
var SC_M = sc([2,4,6,8,10,14], RAMP_BLUE, function(v){return v+'m';});
var SC_YEN = sc([5000,10000,15000,20000,30000,50000], RAMP_BLUE, function(v){return fmt(v)+'円';});
var SC_SHARE = sc([1,2,3,4,6,10], RAMP_BLUE, function(v){return v+'%';});
var SC_TAISHIN = sc([60,70,80,85,90,95], RAMP_BLUE, function(v){return v+'%';});
var SC_TSU = sc([1,3,5,10,15,20], RAMP_HAZ, function(v){return v+'m';});
var SC_SHINDO = sc([4,5,6,7,8], ['#39424e','#8c2d04','#d94801','#f16913','#fd8d3c','#ffffcc'],
  function(v){return ['','1','2','3','4','5弱','5強','6弱','6強','7'][v]||v;});
var SC_DEATH = sc([1,10,50,100,300,1000], RAMP_HAZ, function(v){return fmt(v)+'人';});
var SC_DENS = sc([0.1,0.5,1,2,4,8], RAMP_HAZ, function(v){return v+'件/千km²';});
var SC_RATE10K = sc([0.1,0.5,1,2,4,8], RAMP_HAZ, function(v){return v+'人/万人';});

var METRICS = [
 {g:'海岸［備え］海岸保全施設（国土数値情報P23・2012年3月15日時点・古いデータ）', items:[
   {v:'coast_n', label:'海岸保全施設 箇所数（2012年）［2次集計］', scale:SC_COUNT_BIG, agg:'sum',
    note:'明るいほど箇所数が多い。2012年時点の区域・代表点で現況ではない。施設がある＝安全ではない'},
   {v:'coast_ext', label:'海岸保全施設 延長合計（属性あり分・2012年）［2次集計］', scale:SC_KM, agg:'sum',
    note:'明るいほど延長が長い。延長属性のある施設のみの合計（欠落分は含まない）。2012年時点'},
   {v:'coast_tenba', label:'天端高 最大（現況・2012年）［1次属性の最大］', scale:SC_M, agg:'max',
    note:'明るいほど天端高が高い。基準面は施設ごとに異なる場合がある。2012年時点'}]},
 {g:'竜巻・雪崩［起きた被害・履歴］竜巻等の突風（気象庁突風データベース・1961〜2025年）', items:[
   {v:'tor_n', label:'竜巻 発生確認数（発生地点） ［2次集計］', scale:SC_COUNT, agg:'sum',
    note:'明るいほど確認数が多い。観測・調査体制の変化で時代比較はできない。座標のない事例は自治体へ割り当てていない'},
   {v:'tor_dens', label:'竜巻 発生確認数 面積1,000km²当たり ［2次］', scale:SC_DENS, agg:'tor_dens',
    note:'明るいほど密度が高い。面積の小さい自治体では1件で跳ね上がる'},
   {v:'tor_f2', label:'竜巻 F2/JEF2以上 発生確認数 ［2次集計］', scale:SC_COUNT, agg:'sum',
    note:'明るいほど多い。2016年4月以降は日本版改良藤田スケール（JEF）'},
   {v:'tor_all', label:'突風全種類 発生確認数 ［2次集計］', scale:SC_COUNT_BIG, agg:'sum',
    note:'竜巻・ダウンバースト・ガストフロント等すべて。1991年・2007年に収録範囲が拡大'}]},
 {g:'竜巻・雪崩［起きた被害・履歴］雪崩等 発生実績（国土数値情報A30a5・2006〜2009年度・古いデータ）', items:[
   {v:'ava_n', label:'雪崩 発生件数（2006〜2009年度）［2次集計］', scale:SC_COUNT, agg:'sum',
    note:'明るいほど件数が多い。4年間の発生実績であり危険区域ではない。0は収録期間に発生記録なし'},
   {v:'ava_all', label:'土砂災害・雪崩 発生件数（全種類・2006〜2009年度）［2次集計］', scale:SC_COUNT_BIG, agg:'sum',
    note:'がけ崩れ・地すべり・土石流・雪崩の合計。発生実績であり危険区域ではない'}]},
 {g:'浸水確率［起こりうる危険・想定］多段階浸水想定（国土数値情報A53・国管理河川105水系）', items:[
   {v:'a53_10', label:'浸水被覆率 1/10年確率 ［2次］', scale:SC_PCT, agg:'a53', prob:'10',
    note:'明るいほど被覆率が高い。国管理河川の想定がない自治体は対象外（0ではない）'},
   {v:'a53_30', label:'浸水被覆率 1/30年確率 ［2次］', scale:SC_PCT, agg:'a53', prob:'30',
    note:'明るいほど被覆率が高い。対象外は0ではない'},
   {v:'a53_50', label:'浸水被覆率 1/50年確率 ［2次］', scale:SC_PCT, agg:'a53', prob:'50',
    note:'明るいほど被覆率が高い。対象外は0ではない'},
   {v:'a53_100', label:'浸水被覆率 1/100年確率 ［2次］', scale:SC_PCT, agg:'a53', prob:'100',
    note:'明るいほど被覆率が高い。対象外は0ではない'},
   {v:'a53_plan', label:'浸水被覆率 計画規模（1/150又は1/200） ［2次］', scale:SC_PCT, agg:'a53', prob:'plan',
    note:'計画規模は水系により1/150と1/200が混在する。対象外は0ではない'},
   {v:'a53_plan_deep', label:'浸水被覆率 計画規模・浸水深3.0m以上 ［2次］', scale:SC_PCT, agg:'a53deep', prob:'plan',
    note:'明るいほど深い浸水の被覆率が高い。対象外は0ではない'},
   {v:'a53_100_mid', label:'浸水被覆率 1/100年・浸水深0.5m以上 ［2次］', scale:SC_PCT, agg:'a53mid', prob:'100',
    note:'明るいほど被覆率が高い。対象外は0ではない'}]},
 {g:'備え［財政］消防費・災害復旧費（地方財政状況調査・2024年度決算）', items:[
   {v:'fin_shobo_pc', label:'消防費 住民1人当たり ［2次］', scale:SC_YEN, agg:'fin_pc', idx:0,
    note:'明るいほど1人当たり消防費が高い。政令指定都市は市単位の値を全区に同値表示。東京都区部は東京消防庁（都）が消防を担うため単純比較できない'},
   {v:'fin_shobo_share', label:'消防費 歳出構成比 ［2次］', scale:SC_SHARE, agg:'fin_share', idx:0,
    note:'明るいほど構成比が高い。組合消防の負担金計上方法で自治体間に差が出る'},
   {v:'fin_saigai_pc', label:'災害復旧費 住民1人当たり ［2次］', scale:SC_YEN, agg:'fin_pc', idx:1,
    note:'明るいほど高い。単年度の災害発生に大きく左右され、備えの水準ではない'},
   {v:'fin_saigai_share', label:'災害復旧費 歳出構成比 ［2次］', scale:SC_SHARE, agg:'fin_share', idx:1,
    note:'明るいほど構成比が高い。単年度値'}]},
 {g:'耐震［備え］住宅耐震化率（国土交通省・令和8年4月1日時点公表）', items:[
   {v:'taishin', label:'住宅の耐震化率（算定時点は自治体ごと） ［1次］', scale:SC_TAISHIN, agg:'none',
    note:'明るいほど耐震化率が高い。算定年次・方法が自治体ごとに異なり、古い時点の値も含む。未算定はデータなし。政令指定都市は市単位の値を全区に同値表示'}]},
 {g:'被害想定［起こりうる危険］南海トラフ巨大地震（内閣府・令和7年3月公表）※想定シナリオ', items:[
   {v:'nk_tsu', label:'最大津波高（11ケースの最大値） ［想定］', scale:SC_TSU, agg:'max',
    note:'明るいほど津波高が高い。想定地震は南海トラフ最大クラス地震（11ケースの最大値、内閣府・令和7年3月公表）で予測ではない。対象範囲は公表対象40都府県の自治体のみで、それ以外は対象外（無色・0ではない）。全国一律の比較はできない。避難の判断は自治体のハザードマップで確認'},
   {v:'nk_inund', label:'津波浸水面積率 浸水深1cm以上（ケース最大） ［想定・2次］', scale:SC_PCT, agg:'nk_inund',
    note:'明るいほど浸水面積率が高い。南海トラフ最大クラス地震のケース最大値。対象範囲は公表対象40都府県の自治体のみで、それ以外は対象外（0ではない）'},
   {v:'nk_shindo', label:'最大震度（ケース最大） ［想定］', scale:SC_SHINDO, agg:'max',
    note:'明るいほど震度が大きい。南海トラフ最大クラス地震のケース最大値。対象範囲は公表対象40都府県の自治体のみで、それ以外は対象外（無色・0ではない）'}]},
 {g:'被害想定［起こりうる危険］首都直下地震（東京都・令和4年5月公表）※想定シナリオ', items:[
   {v:'tk_deaths', label:'死者数 都心南部直下M7.3・冬夕・風速8m/s ［想定］', scale:SC_DEATH, agg:'sum',
    note:'明るいほど死者数が多い。東京都区部・多摩53区市町村のみが対象で、他地域と比較できない'},
   {v:'tk_deaths_rate', label:'死者数 人口1万人当たり（人口2020年） ［想定・2次］', scale:SC_RATE10K, agg:'tk_rate',
    note:'明るいほど人口当たり死者数が多い。対象は東京都内53区市町村のみ'},
   {v:'tk_zenkai', label:'建物全壊棟数（揺れ・液状化・急傾斜地崩壊） ［想定］', scale:SC_COUNT_BIG, agg:'sum',
    note:'明るいほど全壊棟数が多い。対象は東京都内53区市町村のみ'},
   {v:'tk_shoshitsu', label:'焼失棟数 冬夕・風速8m/s ［想定］', scale:SC_COUNT_BIG, agg:'sum',
    note:'明るいほど焼失棟数が多い。対象は東京都内53区市町村のみ'}]},
 {g:'法律指定［指定］海溝型地震 防災対策推進地域・津波避難対策特別強化地域（内閣府告示）', items:[
   {v:'shitei_nihon', label:'日本海溝・千島海溝 指定区分（推進272・特別強化108市町村）［1次］', scale:sc([1,2],['#39424e','#d94801','#ffffcc'],function(v){return ['対象外','推進地域のみ','特別強化地域'][v]||v;}), agg:'max',
    note:'色は指定区分（暗い=対象外、橙=防災対策推進地域のみ、淡黄=津波避難対策特別強化地域で推進地域にも指定）。令和4年9月30日現在の内閣府一覧（推進272・特別強化108市町村、政令指定都市は行政区へ展開）。危険区域の被覆率ではなく市町村単位の指定'},
   {v:'shitei_nankai', label:'南海トラフ 指定区分（推進723・特別強化139市町村）［1次］', scale:sc([1,2],['#39424e','#d94801','#ffffcc'],function(v){return ['対象外','推進地域のみ','特別強化地域'][v]||v;}), agg:'max',
    note:'色は指定区分（暗い=対象外、橙=地震防災対策推進地域のみ、淡黄=津波避難対策特別強化地域で推進地域にも指定）。2025年7月1日中央防災会議決定（推進30都府県723市町村・特別強化14都県139市町村、政令指定都市は行政区へ展開し推進合計830自治体）。地域区分タブの収録を再利用。危険区域の被覆率ではなく市町村単位の指定'}]},
 {g:'法律指定［指定］火山災害警戒地域（活動火山対策特別措置法・50火山）', items:[
   {v:'volcano_warn_n', label:'火山災害警戒地域 指定火山数（50火山・179市町村）［1次］', scale:SC_COUNT, agg:'max',
    note:'明るいほど指定の対象となる火山が多い。2024年8月1日の中之島追加後の現行50火山・23都道県・179市町村（延べ203、行政区展開215自治体）。警戒避難体制を整備すべき市町村の指定であり、火山ハザード区域の被覆率ではない。0は指定なし'}]},
 {g:'伝承碑［履歴］自然災害伝承碑（国土地理院・2026年12月24日版）', items:[
   {v:'denshouhi_n', label:'自然災害伝承碑 掲載数（全国2,523基・740自治体）［2次集計］', scale:SC_COUNT, agg:'sum',
    note:'明るいほど地理院地図への掲載数が多い。市区町村が申請して掲載される仕組みのため、掲載なしは伝承碑がないことではない（掲載のある740自治体のみ表示し、他はデータなしとして0で埋めない）'}]},
 {g:'ため池［備え］防災重点農業用ため池（農林水産省・2024年3月末・都道府県別のみ）', items:[
   {v:'tameike_pref', label:'防災重点農業用ため池 指定箇所数（都道府県別のみ・全国52,701か所）［1次］', scale:sc([100,500,1000,2000,4000,7000],RAMP_BLUE,function(v){return fmt(v)+'か所';}), agg:'prefonly',
    note:'都道府県別のみ公表のため市区町村表示では塗らない（表示単位を都道府県に切り替える）。2024年3月末時点・全国52,701か所。市区町村別の防災重点数は原典に指定フラグがなく出せないため按分していない。登録農業用ため池数（農業タブ、2026年3月末）とは時点・母集団が違うため割合は出さない'}]}
];
var FLAT = {}; METRICS.forEach(function(g){ g.items.forEach(function(it){ FLAT[it.v] = it; }); });
var AREA = {}; GJ.features.forEach(function(f){ AREA[f.properties.code] = f.properties.area || 0; });
var SEIREI_OF_WARD = {};
GJ.features.forEach(function(f){
  var m = f.properties.name.match(/^(.+市)(.+区)$/);
  if (f.properties.kind === '政令市の区' && m) SEIREI_OF_WARD[f.properties.code] = m[1];
});
var CITY_CODE = {'札幌市':'01100','仙台市':'04100','さいたま市':'11100','千葉市':'12100','横浜市':'14100',
 '川崎市':'14130','相模原市':'14150','新潟市':'15100','静岡市':'22100','浜松市':'22130','名古屋市':'23100',
 '京都市':'26100','大阪市':'27100','堺市':'27140','神戸市':'28100','岡山市':'33100','広島市':'34100',
 '北九州市':'40100','福岡市':'40130','熊本市':'43100'};
function cityCodeOf(code){ var n = SEIREI_OF_WARD[code]; return n ? CITY_CODE[n] : null; }
function D(){ return window.DISASTER_B || null; }
function cur(){ return FLAT[document.getElementById('bMetric').value]; }

function bValue(code){
  var d = D(); if (!d) return null;
  var m = cur().v;
  if (m.indexOf('coast_') === 0 && ['09','10','11','19','20','21','25','29'].indexOf(code.slice(0,2)) >= 0)
    return null; /* 内陸県はP23原典ファイル自体がないため対象外（0箇所ではない） */
  if (m === 'coast_n'){ var c = d.coast[code]; return c ? c[0] : 0; }
  if (m === 'coast_ext'){ var c2 = d.coast[code]; return c2 ? Math.round(c2[1] / 100) / 10 : 0; }
  if (m === 'coast_tenba'){ var c3 = d.coast[code]; return c3 ? c3[3] : null; }
  if (m.indexOf('tor_') === 0){ var t = d.tornado[code] || [0,0,0,0];
    if (m === 'tor_n') return t[0];
    if (m === 'tor_all') return t[1];
    if (m === 'tor_f2') return t[2];
    if (m === 'tor_dens') return AREA[code] ? Math.round(t[0] / AREA[code] * 1000 * 100) / 100 : null; }
  if (m === 'ava_n'){ var a = d.avalanche[code]; return a ? a[0] : 0; }
  if (m === 'ava_all'){ var a2 = d.avalanche[code]; return a2 ? a2[1] : 0; }
  if (m.indexOf('a53_') === 0){
    var it = cur(), e = d.a53[code];
    if (!e) return null; // 対象外
    var arr = e[it.prob]; if (!arr) return 0;
    var km2 = m === 'a53_plan_deep' ? arr[2] : m === 'a53_100_mid' ? arr[1] + arr[2] : arr[0] + arr[1] + arr[2];
    return AREA[code] ? Math.round(km2 / AREA[code] * 10000) / 100 : null;
  }
  if (m.indexOf('fin_') === 0){
    var f = d.finance[code], cc = cityCodeOf(code);
    if (!f && cc) f = d.financeCity[cc];
    if (!f) return null;
    var idx = cur().idx;
    if (f[idx] == null) return null;
    if (m.slice(-3) === '_pc') return f[3] ? Math.round(f[idx] * 1000 / f[3]) : null;
    return f[2] ? Math.round(f[idx] / f[2] * 10000) / 100 : null;
  }
  if (m === 'taishin'){
    var ts = d.taishin[code], cc2 = cityCodeOf(code);
    if (!ts && cc2) ts = d.taishinCity[cc2];
    return ts ? ts[0] : null;
  }
  if (m === 'nk_tsu'){ var n = d.nankai[code]; return n ? n[0] : null; }
  if (m === 'nk_inund'){ var n2 = d.nankai[code];
    return (n2 && n2[1] != null && AREA[code]) ? Math.round(n2[1] / 100 / AREA[code] * 10000) / 100 : null; }
  if (m === 'nk_shindo'){ var n3 = d.nankai[code]; return n3 ? n3[3] : null; }
  if (m.indexOf('tk_') === 0){
    var tk = d.tokyo[code]; if (!tk) return null;
    if (m === 'tk_deaths') return tk[0];
    if (m === 'tk_zenkai') return tk[1];
    if (m === 'tk_shoshitsu') return tk[2];
    if (m === 'tk_deaths_rate'){ var pop = (window.POP2020 || {})[code];
      return pop ? Math.round(tk[0] / pop * 10000 * 100) / 100 : null; }
  }
  if (m === 'shitei_nihon') return (d.shitei_nihonkaiko || {})[code] || 0;
  if (m === 'shitei_nankai') return (d.shitei_nankai || {})[code] || 0;
  if (m === 'volcano_warn_n'){ var vw = (d.volcano_warn || {})[code]; return vw ? vw[0] : 0; }
  if (m === 'denshouhi_n'){ var dh = (d.denshouhi || {})[code]; return dh ? dh[0] : null; }
  if (m === 'tameike_pref') return null;
  return null;
}
function bPrefValue(pc){
  var d = D(); if (!d) return null;
  var it = cur(), m = it.v;
  var feats = prefMuni(pc);
  if (it.agg === 'prefonly') return (d.tameike_pref || {})[pc] == null ? null : d.tameike_pref[pc];
  if (it.agg === 'none') return null;
  if (it.agg === 'sum' || it.agg === 'max'){
    var vals = feats.map(function(f){ return bValue(f.properties.code); })
                    .filter(function(v){ return v != null && !isNaN(v); });
    if (!vals.length) return null;
    return it.agg === 'sum' ? vals.reduce(function(a,x){return a+x;},0) : Math.max.apply(null, vals);
  }
  if (it.agg === 'tor_dens'){
    var n = 0, ar = 0;
    feats.forEach(function(f){ var t = d.tornado[f.properties.code]; if (t) n += t[0]; ar += AREA[f.properties.code] || 0; });
    return ar ? Math.round(n / ar * 1000 * 100) / 100 : null;
  }
  if (it.agg === 'a53' || it.agg === 'a53deep' || it.agg === 'a53mid'){
    var km2 = 0, ar2 = 0, any = false;
    feats.forEach(function(f){
      var code = f.properties.code, e = d.a53[code]; if (!e) return;
      any = true; ar2 += AREA[code] || 0;
      var arr = e[it.prob]; if (!arr) return;
      km2 += m === 'a53_plan_deep' ? arr[2] : m === 'a53_100_mid' ? arr[1] + arr[2] : arr[0] + arr[1] + arr[2];
    });
    return any && ar2 ? Math.round(km2 / ar2 * 10000) / 100 : null;
  }
  if (it.agg === 'fin_pc' || it.agg === 'fin_share'){
    var num = 0, den = 0, seenCity = {};
    feats.forEach(function(f){
      var code = f.properties.code, fv = d.finance[code];
      if (!fv){ var cc = cityCodeOf(code);
        if (cc && !seenCity[cc]){ seenCity[cc] = 1; fv = d.financeCity[cc]; } }
      if (!fv || fv[it.idx] == null) return;
      num += fv[it.idx]; den += it.agg === 'fin_pc' ? (fv[3] || 0) : (fv[2] || 0);
    });
    if (!den) return null;
    return it.agg === 'fin_pc' ? Math.round(num * 1000 / den) : Math.round(num / den * 10000) / 100;
  }
  if (it.agg === 'nk_inund'){
    var ha = 0, ar3 = 0, any2 = false;
    feats.forEach(function(f){ var code = f.properties.code, n = d.nankai[code];
      if (n && n[1] != null){ any2 = true; ha += n[1]; ar3 += AREA[code] || 0; } });
    return any2 && ar3 ? Math.round(ha / 100 / ar3 * 10000) / 100 : null;
  }
  if (it.agg === 'tk_rate'){
    if (pc !== '13') return null;
    var deaths = 0, pop = 0;
    feats.forEach(function(f){ var code = f.properties.code, tk = d.tokyo[code];
      if (tk){ deaths += tk[0]; pop += (window.POP2020 || {})[code] || 0; } });
    return pop ? Math.round(deaths / pop * 10000 * 100) / 100 : null;
  }
  return null;
}
function bPrefNote(){
  var it = cur();
  if (it.agg === 'prefonly') return '都道府県別の公表値そのものです（市区町村別は公表なし）。';
  if (it.agg === 'none') return '都道府県表示では、自治体ごとに算定時点・方法が異なるため集計値を出しません（対象外）。';
  if (it.agg === 'sum') return '都道府県表示は県内自治体の合計です。';
  if (it.agg === 'max') return '都道府県表示は県内自治体の最大値です。';
  return '都道府県表示は分子・分母の合計から再計算した値です（対象自治体のみを分母に含む指標があります）。';
}
function updateB(){
  var it = cur(); if (!it) return;
  var n = unitMode === 'pref' ? choroplethPref(function(pc){ return bPrefValue(pc); }, it.scale)
                              : choropleth(function(code){ return bValue(code); }, it.scale);
  var sel = document.getElementById('bMetric');
  var lh = '<b style="margin-right:6px">' + esc(sel.selectedOptions[0].textContent) + '</b>';
  var bounds = [null].concat(it.scale.stops);
  for (var i = 0; i < it.scale.colors.length; i++){
    var lo = bounds[i], hi = bounds[i + 1];
    var lb = lo == null ? '~' + it.scale.fmt(hi) : hi == null ? it.scale.fmt(lo) + '~' : it.scale.fmt(lo) + '~' + it.scale.fmt(hi);
    lh += '<span class="sw" style="background:' + it.scale.colors[i] + '"></span><span class="lb">' + lb + '</span>';
  }
  lh += '<span class="sw" style="background:' + NODATA + '"></span><span class="lb">データなし・対象外（0とは別）</span>';
  lh += '<span class="lb">' + esc(it.note) + (unitMode === 'pref' ? '。' + bPrefNote() : '') + '。境界値は固定</span>';
  if (typeof setHatchPrefs === 'function')
    setHatchPrefs(it.v.indexOf('coast_') === 0
      ? ['01','02','03','04','05','06','07','08','12','13','14','15','16','17','18','22','23','24','26','27','28','30','31','32','33','34','35','36','37','38','39','40','41','42','43','44','45','46','47']
      : null);
  if (it.v.indexOf('coast_') === 0 && typeof HATCH_SW !== 'undefined')
    lh += HATCH_SW.replace('未収録（原典未取込・0ではない）', '対象外（内陸県・原典ファイルなし）');
  document.getElementById('bLegend').innerHTML = lh;
  document.getElementById('msg').textContent = '災害詳細・想定（海岸保全2012年／竜巻1961〜2025年／雪崩2006〜2009年度／多段階浸水・財政2024年度／耐震化率・被害想定／海溝型・火山指定／伝承碑2026年版／ため池2024年3月末）: 値あり ' +
    n + (unitMode === 'pref' ? ' 都道府県。都道府県をクリックすると内訳を表示します' : ' 市町村。自治体をクリックすると内訳を表示します');
  updateCoastPts();
}
var COAST_TYPES = ['堤防','突堤','護岸','胸壁','離岸堤','砂浜','その他'];
function row(k, v){ return '<tr><td class="k">' + k + '</td><td>' + v + '</td></tr>'; }
function showBPanel(p){
  panelTouched = true;
  var d = D(), code = p.code;
  var h = '<h2>' + esc(p.name) + '</h2><div class="sub">' + esc(p.pref) + '・' + esc(p.kind) + '（災害詳細・想定）</div>';
  h += '<h3>基本情報</h3><table>' + row('面積', fmt(p.area) + ' km²') +
       row('人口（2020年国勢調査）', fmt((window.POP2020 || {})[code]) + ' 人') + '</table>';
  if (!d){ document.getElementById('panel').innerHTML = h + '<p class="empty">データを読み込んでいます…</p>'; return; }
  var c = d.coast[code];
  h += '<h3>海岸保全施設（P23・2012年3月15日時点）</h3>';
  if (c){
    var types = COAST_TYPES.map(function(t, i){ return c[4 + i] ? t + ' ' + c[4 + i] : null; }).filter(Boolean).join('／');
    h += '<table>' + row('箇所数', fmt(c[0]) + ' 箇所（点＋線）') +
      row('延長合計（属性あり ' + fmt(c[2]) + ' 箇所分）', fmt(Math.round(c[1] / 100) / 10) + ' km') +
      row('天端高 最大（現況）', c[3] == null ? 'データなし' : c[3] + ' m') +
      row('種類別', esc(types || '-')) + '</table>' +
      '<p class="empty note">2012年時点の区域・代表点であり現況ではない。施設がある＝安全ではない。</p>';
  } else h += '<p class="empty">' + (['09','10','11','19','20','21','25','29'].indexOf(code.slice(0,2)) >= 0 ? '対象外（内陸県はP23原典ファイル自体がなく、0箇所ではない。2012年時点）' : '収録なし（2012年時点）') + '</p>';
  var t = d.tornado[code] || [0,0,0,0];
  h += '<h3>竜巻等の突風（1961〜2025年・発生地点）</h3><table>' +
    row('竜巻 発生確認数', fmt(t[0]) + ' 件') + row('うちF2/JEF2以上', fmt(t[2]) + ' 件') +
    row('竜巻による死者', fmt(t[3]) + ' 人') + row('突風全種類', fmt(t[1]) + ' 件') + '</table>' +
    '<p class="empty note">気象庁突風データベースの発生地点を現在の自治体境界へ割り当てた集計。座標のない事例・海上事例は含まれない。観測体制の変化で時代比較はできない。</p>';
  var a = d.avalanche[code];
  h += '<h3>雪崩等 発生実績（2006〜2009年度）</h3><table>' +
    row('雪崩', fmt(a ? a[0] : 0) + ' 件') + row('土砂災害・雪崩 全種類', fmt(a ? a[1] : 0) + ' 件') + '</table>' +
    '<p class="empty note">発生実績であり危険区域ではない。0は収録期間に発生記録なし。</p>';
  var e = d.a53[code];
  h += '<h3>多段階浸水想定（A53・国管理河川）</h3>';
  if (e){
    var probs = [['10','1/10年'],['30','1/30年'],['50','1/50年'],['100','1/100年'],['plan','計画規模']];
    h += '<table>' + probs.map(function(pr){
      var arr = e[pr[0]];
      if (!arr) return row(pr[1], '浸水なし（想定区域外）');
      var tot = arr[0] + arr[1] + arr[2];
      var pct = AREA[code] ? Math.round(tot / AREA[code] * 10000) / 100 : null;
      return row(pr[1], fmt(pct) + ' %（' + fmt(Math.round(tot * 100) / 100) + ' km²、深さ3m以上 ' +
        fmt(Math.round(arr[2] * 100) / 100) + ' km²）');
    }).join('') + '</table>' +
    '<p class="empty note">対象水系: ' + esc((d.a53Systems[code] || []).join('、')) +
    '。計画規模は水系により1/150と1/200が混在。都道府県管理河川は含まない。</p>';
  } else h += '<p class="empty">対象外（国管理河川の多段階浸水想定なし。0ではない）</p>';
  var f = d.finance[code], cc = cityCodeOf(code), cityNote = '';
  if (!f && cc){ f = d.financeCity[cc]; cityNote = '（' + SEIREI_OF_WARD[code] + '全体の市単位値。全区同値）'; }
  h += '<h3>消防費・災害復旧費（2024年度決算）' + esc(cityNote) + '</h3>';
  if (f){
    h += '<table>' +
      row('消防費', fmt(Math.round(f[0] / 10000)) + ' 万円（住民1人当たり ' + fmt(f[3] ? Math.round(f[0] * 1000 / f[3]) : null) + ' 円）') +
      row('災害復旧費', fmt(Math.round(f[1] / 10000)) + ' 万円（住民1人当たり ' + fmt(f[3] ? Math.round(f[1] * 1000 / f[3]) : null) + ' 円）') +
      row('歳出総額', fmt(Math.round(f[2] / 10000)) + ' 万円') +
      row('住民基本台帳人口', fmt(f[3]) + ' 人') + '</table>' +
      '<p class="empty note">普通会計決算。災害復旧費は単年度の災害発生に左右される。' +
      (code.slice(0,2) === '13' && p.kind === '特別区' ? '東京都区部は東京消防庁（都）が消防を担うため、区の消防費は他自治体と単純比較できない。' : '') + '</p>';
  } else h += '<p class="empty">データなし</p>';
  var ts = d.taishin[code], tsNote = '';
  if (!ts && cc){ ts = d.taishinCity[cc]; tsNote = '（' + SEIREI_OF_WARD[code] + '全体の市単位値。全区同値）'; }
  h += '<h3>住宅の耐震化率' + esc(tsNote) + '</h3>';
  if (ts && ts[0] != null) h += '<table>' + row('耐震化率', ts[0] + ' %') + row('算定時点', esc(ts[1] || '不明')) + '</table>' +
    '<p class="empty note">算定年次・方法が自治体ごとに異なるため、自治体間の単純比較には注意。</p>';
  else h += '<p class="empty">未算定（データなし。0ではない）</p>';
  var n = d.nankai[code];
  h += '<h3>南海トラフ巨大地震 被害想定（令和7年3月公表）※想定シナリオ</h3>';
  if (n && (n[0] != null || n[1] != null || n[3] != null)){
    var shindoLabel = ['','1','2','3','4','5弱','5強','6弱','6強','7'][n[3]] || null;
    h += '<table>' +
      (n[0] != null ? row('最大津波高（11ケース最大）', n[0] + ' m') : '') +
      (n[1] != null ? row('津波浸水面積 1cm以上（ケース最大）', fmt(n[1]) + ' ha') : '') +
      (n[2] != null ? row('津波浸水面積 1m以上（ケース最大）', fmt(n[2]) + ' ha') : '') +
      (shindoLabel ? row('最大震度（ケース最大）', shindoLabel) : '') + '</table>' +
      '<p class="empty note">最大クラス地震の想定値であり予測ではない。ケースごとに最大となる条件が異なるため、他地域・他シナリオと全国一律には比較できない。浸水面積は10ha未満を5haとして表示。</p>';
  } else h += '<p class="empty">対象外（この想定の公表対象自治体ではない）</p>';
  var tk = d.tokyo[code];
  h += '<h3>首都直下地震 被害想定（東京都・令和4年5月公表）※想定シナリオ</h3>';
  if (tk) h += '<table>' + row('死者数（冬夕・風速8m/s）', fmt(tk[0]) + ' 人') +
    row('建物全壊棟数', fmt(tk[1]) + ' 棟') + row('焼失棟数（冬夕・風速8m/s）', fmt(tk[2]) + ' 棟') + '</table>' +
    '<p class="empty note">都心南部直下地震M7.3の想定値。東京都区部・多摩のみが対象で、他地域と比較できない。</p>';
  else h += '<p class="empty">対象外（東京都の想定対象は区部・多摩53区市町村のみ）</p>';
  var SHITEI_LB = ['対象外','防災対策推進地域のみ','津波避難対策特別強化地域（推進地域にも指定）'];
  h += '<h3>海溝型地震の指定［法律指定］</h3><table>' +
    row('日本海溝・千島海溝（令和4年9月30日現在）', SHITEI_LB[(d.shitei_nihonkaiko || {})[code] || 0]) +
    row('南海トラフ（2025年7月1日決定）', SHITEI_LB[(d.shitei_nankai || {})[code] || 0]) + '</table>' +
    '<p class="empty note">内閣府告示に基づく市町村単位の指定（日本海溝・千島海溝は推進272・特別強化108市町村、南海トラフは推進723・特別強化139市町村。政令指定都市は行政区へ展開）。危険区域の被覆率ではない。</p>';
  var vw2 = (d.volcano_warn || {})[code];
  h += '<h3>火山災害警戒地域［法律指定］</h3>' + (vw2
    ? '<table>' + row('指定の対象火山数', fmt(vw2[0]) + ' 火山') + row('火山名', esc(vw2[1])) + '</table>' +
      '<p class="empty note">活動火山対策特別措置法に基づく50火山・179市町村（延べ203）の指定（2024年8月1日中之島追加後の現行）。警戒避難体制を整備すべき市町村の指定であり、火山ハザード区域の被覆率ではない。最寄り活火山までの距離とは別指標。</p>'
    : '<p class="empty">指定なし（50火山の火山災害警戒地域の対象市町村ではない）</p>');
  var dh2 = (d.denshouhi || {})[code];
  var DH_TYPES = ['その他','土砂災害','地震','津波','洪水','火山災害','高潮'];
  h += '<h3>自然災害伝承碑［履歴］（国土地理院・2026年12月24日版）</h3>' + (dh2
    ? '<table>' + row('掲載数', fmt(dh2[0]) + ' 基') +
      row('災害種別内訳', esc(DH_TYPES.map(function(t,i){ return dh2[1+i] ? t + ' ' + dh2[1+i] : null; }).filter(Boolean).join('／') || '-')) + '</table>' +
      '<p class="empty note">全国2,523基・740自治体。座標の点内包で自治体へ割り当てた集計（境界外の2基は最寄り行政区へ割当）。1基が複数種別に数えられる場合があるため内訳の合計は掲載数と一致しないことがある。</p>'
    : '<p class="empty">地理院地図への掲載なし（市区町村が申請して掲載される仕組みのため、伝承碑がないことではない。0基とは表示しない）</p>');
  var tk2 = (d.tameike_pref || {})[code.slice(0,2)];
  h += '<h3>防災重点農業用ため池［備え］（2024年3月末）</h3><table>' +
    row('都道府県内の指定箇所数', tk2 == null ? 'データなし' : fmt(tk2) + ' か所（都道府県別のみ公表）') + '</table>' +
    '<p class="empty note">農林水産省資料の都道府県別指定箇所数（全国52,701か所）。市区町村別は原典に指定フラグがなく出せないため、自治体の値としては表示しない。</p>';
  document.getElementById('panel').innerHTML = h;
}
/* 海岸保全 地点レイヤー */
var coastPtsLoaded = false, coastPtsLoading = null;
function updateCoastPts(){
  var chk = document.getElementById('bCoastPts');
  var show = mode === B_MODE && chk && chk.checked;
  if (!map.getLayer || !map.isStyleLoaded()) return;
  if (show && !coastPtsLoaded){
    if (!coastPtsLoading){
      document.getElementById('msg').textContent = '海岸保全施設の地点を読み込んでいます…';
      coastPtsLoading = loadScriptOnce('disaster_b_coast_pts.js').then(function(){
        coastPtsLoaded = true;
        if (!map.getSource('b-coast-pts')){
          var fc = {type:'FeatureCollection', features: window.DISASTER_B_COAST_PTS.map(function(p){
            return {type:'Feature', properties:{k:p[2]}, geometry:{type:'Point', coordinates:[p[0],p[1]]}}; })};
          map.addSource('b-coast-pts', {type:'geojson', data: fc});
          map.addLayer({id:'b-coast-pts', type:'circle', source:'b-coast-pts',
            paint:{'circle-radius':3, 'circle-color':'#7fd4ff', 'circle-opacity':0.85,
                   'circle-stroke-color':'#0b1220', 'circle-stroke-width':0.6}});
        }
        updateCoastPts();
      }).catch(function(err){ document.getElementById('msg').textContent = err.message; });
    }
    return;
  }
  if (map.getLayer('b-coast-pts'))
    map.setLayoutProperty('b-coast-pts', 'visibility', show ? 'visible' : 'none');
}
/* UI注入 */
function inject(){
  var risk = document.querySelector('#subtabs [data-subgroup="risk"]');
  if (risk && !risk.querySelector('[data-view="' + B_MODE + '"]')){
    var a = document.createElement('a');
    a.href = '#disaster-bdetail'; a.dataset.view = B_MODE; a.textContent = '災害詳細・想定';
    a.addEventListener('click', function(e){ e.preventDefault(); setMode(B_MODE); });
    risk.appendChild(a);
  }
  if (!document.getElementById('ctlB')){
    var span = document.createElement('span');
    span.className = 'ctl'; span.id = 'ctlB'; span.style.display = 'none';
    var opts = METRICS.map(function(g){
      return '<optgroup label="' + esc(g.g) + '">' + g.items.map(function(it){
        return '<option value="' + it.v + '">' + esc(it.label) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
    span.innerHTML = '<span>指標 <select id="bMetric">' + opts + '</select></span>' +
      '<label><input type="checkbox" id="bCoastPts"> 海岸保全施設 地点表示（2012年・遅延読み込み）</label>' +
      '<span class="legend" id="bLegend"></span>';
    var host = document.getElementById('ctlPanelBody') || document.getElementById('bar');
    if (host) host.appendChild(span);
    document.getElementById('bMetric').addEventListener('change', function(){
      if (mode === B_MODE){ updateB(); if (lastProps && unitMode !== 'pref') showBPanel(lastProps); }
    });
    document.getElementById('bCoastPts').addEventListener('change', updateCoastPts);
  }
  var drawer = document.getElementById('docsDrawer');
  if (drawer && !document.getElementById('bDrawerSec')){
    var sec = document.createElement('div'); sec.id = 'bDrawerSec';
    sec.innerHTML = '<h3>災害詳細・想定（2026-12-17追加）</h3><dl>' +
    '<dt>海岸保全</dt><dd>国土数値情報P23（データ基準2012年3月15日、非商用）。線・点は施設の区域・代表点で個々の形状ではない。箇所数・延長合計は自治体集計（2次）、延長は属性のある施設のみ。内陸県は原典ファイル自体がない。古い時点のため現況と乖離する。施設がある＝安全ではない。</dd>' +
    '<dt>竜巻</dt><dd>気象庁「竜巻等の突風データベース」突風事例一覧（1961〜2025年、2026年分は未完結のため除外）。竜巻は現象種類「竜巻」「竜巻またはダウンバースト」の陸上事例で気象庁公表の発生確認数と一致を確認。発生地点座標を現在の自治体境界へ割り当て（沿岸部は10km以内の最寄り自治体へ割当）。座標のない事例・海上事例は自治体集計に含まれない。1991年・2007年に収録範囲・調査体制が変わり、時代比較・増加判断はできない。Fスケールは2016年3月まで、以降は日本版改良藤田スケール。</dd>' +
    '<dt>雪崩</dt><dd>国土数値情報A30a5土砂災害・雪崩メッシュ（2011年度版、発生は2006〜2009年度）。がけ崩れ・地すべり・土石流・雪崩の発生実績であり、危険区域ではない。4年間の記録のため0件でも危険がないとはいえない。</dd>' +
    '<dt>多段階浸水</dt><dd>国土数値情報A53（2025年度版配布、CC BY 4.0）。国管理河川105水系のみで都道府県管理河川は含まない。降雨規模1/10・1/30・1/50・1/100・計画規模（水系により1/150又は1/200）別、浸水深3区分。被覆率は原典ポリゴンと自治体の交差面積÷自治体面積（2次、延べ）。想定のない自治体は対象外として無色にし0と区別する。水防法の洪水浸水想定区域図とは対象降雨が異なり範囲・深さが異なる場合がある。</dd>' +
    '<dt>消防・復旧費</dt><dd>地方財政状況調査・市町村別決算状況調2024年度（普通会計）の既存収録値を再掲。政令指定都市は市単位の値を全区に同値表示し区へ按分しない。東京都区部は東京消防庁（都）が消防を担うため単純比較できない。組合消防は負担金の計上方法で差が出る。災害復旧費は単年度の災害発生に左右される。</dd>' +
    '<dt>耐震化率</dt><dd>国土交通省「市区町村別の住宅の耐震化率」（令和8年4月1日時点公表）。算定年次・方法が自治体ごとに異なり、パネルに自治体ごとの算定時点を表示する。未算定自治体はデータなし。政令指定都市は市単位の値を全区に同値表示。都道府県表示では集計値を出さない。</dd>' +
    '<dt>被害想定</dt><dd>南海トラフは内閣府・中央防災会議「南海トラフ巨大地震 最大クラス地震における被害想定」（令和7年3月公表）の一覧表から、最大津波高・浸水面積・最大震度のケース最大値を収録。首都直下は東京都「首都直下地震等による東京の被害想定」（令和4年5月公表、都心南部直下地震M7.3）の区市町村別CSV。いずれも想定シナリオに基づく値で予測ではなく、対象地域・条件が異なるため全国一律の比較はできない。対象外自治体は無色＋「対象外」とし0で埋めていない。浜松市は2024年の区再編のため2020年境界の区と対応せず、南海トラフ想定の一部は収録していない。</dd>' +
    '<dt>海溝型・火山の指定（2026-12-29追加）</dt><dd>日本海溝・千島海溝は内閣府「防災対策推進地域市町村一覧」「津波避難対策特別強化地域市町村一覧」（令和4年9月30日現在、推進272・特別強化108市町村）。南海トラフは2025年7月1日中央防災会議決定（推進30都府県723市町村・特別強化14都県139市町村）で地域区分タブの収録を再利用した。火山災害警戒地域は活動火山対策特別措置法第3条の指定で、2024年8月1日の中之島（十島村）追加後の現行50火山・23都道県・179市町村（延べ203、行政区展開215自治体）。いずれも告示に基づく市町村単位の指定であり、危険区域の被覆率ではない。政令指定都市は市単位指定を行政区へ展開した。</dd>' +
    '<dt>自然災害伝承碑（2026-12-29追加）</dt><dd>国土地理院「自然災害伝承碑データ」2026年12月24日版（全国2,523基）。国土地理院コンテンツ利用規約により商用利用可・出典記載・加工明記（写真は使っていない）。市区町村が申請して掲載される仕組みのため、掲載がない自治体は伝承碑がないことではなく、掲載のある740自治体のみ件数を表示し他はデータなしとする。自治体判定は座標の点内包を優先し、境界簡略化等で外れた分はIDの市区町村コード、市コードのまま残った2基（神戸港震災メモリアルパーク・福岡県西方沖地震復興記念碑）は最寄り行政区へ割り当てた。</dd>' +
    '<dt>防災重点ため池（2026-12-29追加）</dt><dd>農林水産省農村振興局資料（令和7年6月）の都道府県別指定箇所数（令和6年3月末時点、全国52,701か所）。市区町村別は原典一覧に防災重点の指定フラグがなく出せないため都道府県表示のみとし、按分はしていない。登録農業用ため池数（農業タブ、令和8年3月末・市区町村別）とは時点・母集団が違うため割合は算出しない。</dd>' +
    '<dt>液状化</dt><dd>国土交通省「地形区分に基づく液状化の発生傾向図」は全国一括ダウンロードがなく、不動産情報ライブラリAPIはキー申請が必要なため未収録（代替の自前換算は定義の取り違えになるため行っていない）。</dd>' +
    '</dl>';
    drawer.appendChild(sec);
  }
}
/* 本体関数のラップ */
VIEW_MAJOR[B_MODE] = 'risk';
VIEW_HASH[B_MODE] = 'disaster-bdetail';
HASH_VIEW['disaster-bdetail'] = B_MODE;
PANEL_PLACEHOLDER[B_MODE] = '地図上の自治体をクリックすると、ここに海岸保全・竜巻・雪崩・多段階浸水・消防費・耐震化率・被害想定の内訳が表示されます。被害想定は想定シナリオの値で、対象外自治体は対象外と表示されます。';
var origSetMode = setMode, origShowPanelFor = showPanelFor,
    origRefreshAfterUnit = refreshAfterUnit, origPrefCurrentInfo = prefCurrentInfo,
    origDataReadyFor = dataReadyFor;
setMode = function(m){
  if (m !== B_MODE){
    var ctl = document.getElementById('ctlB'); if (ctl) ctl.style.display = 'none';
    origSetMode(m);
    updateCoastPts();
    return;
  }
  mode = B_MODE;
  document.querySelectorAll('#midtabs a[data-mid]').forEach(function(a){
    a.classList.toggle('active', a.dataset.mid === 'risk'); });
  document.querySelectorAll('#subtabs [data-subgroup]').forEach(function(g){
    g.style.display = g.dataset.subgroup === 'risk' ? '' : 'none'; });
  document.querySelectorAll('#subtabs a[data-view]').forEach(function(a){
    a.classList.toggle('active', a.dataset.view === B_MODE); });
  ['ctlHaz','ctlWater','ctlElev','ctlCons','ctlClimate','ctlGeo','ctlQuake','ctlTerrain65',
   'ctlShelter','ctlExposure','ctlSuigai','ctlInfra','ctlLanduse','ctlLandprice'].forEach(function(id){
    var el = document.getElementById(id); if (el) el.style.display = 'none'; });
  var ctlB = document.getElementById('ctlB'); if (ctlB) ctlB.style.display = '';
  if (lastProps && D()){ if (unitMode === 'pref') showPrefPanel(lastProps); else showBPanel(lastProps); }
  else if (!lastProps && !panelTouched)
    document.getElementById('panel').innerHTML = '<div class="empty">' + PANEL_PLACEHOLDER[B_MODE] + '</div>';
  if (!map.isStyleLoaded()){ pendingMode = B_MODE; return; }
  pendingMode = null;
  if (!D()) document.getElementById('msg').textContent = 'データを読み込んでいます…';
  loadScriptOnce('disaster_b_data.js?v=20261229d135i').then(function(){
    if (mode !== B_MODE) return;
    if (map.setTerrain) map.setTerrain(null);
    if (typeof setHazPolyVis === 'function') setHazPolyVis('none');
    if (map.getLayer && map.getLayer('shelter-pts')) setVis('shelter-pts', 'none');
    if (typeof TERRAIN_LAYERS !== 'undefined') TERRAIN_LAYERS.forEach(function(id){ setVis(id, 'none'); });
    setVis('gsi', 'none'); setVis('points', 'none');
    map.setPaintProperty('muni-line', 'line-opacity', 0.55);
    updateB();
    if (lastProps){ if (unitMode === 'pref') showPrefPanel(lastProps); else showBPanel(lastProps); }
    try { if (location.hash !== '#disaster-bdetail') history.replaceState(null, '', '#disaster-bdetail'); } catch(e){}
  }).catch(function(err){ document.getElementById('msg').textContent = err.message; });
};
showPanelFor = function(p){
  if (mode === B_MODE) showBPanel(p); else origShowPanelFor(p);
};
refreshAfterUnit = function(){
  if (mode === B_MODE){ if (D()) updateB(); } else origRefreshAfterUnit();
};
prefCurrentInfo = function(pc){
  if (mode !== B_MODE) return origPrefCurrentInfo(pc);
  var it = cur(), v = bPrefValue(pc);
  var sel = document.getElementById('bMetric');
  if (v == null) return {label: sel.selectedOptions[0].textContent, excluded: true,
    note: bPrefNote() + ' ' + it.note};
  return {label: sel.selectedOptions[0].textContent,
    text: it.scale.fmt(Math.round(v * 100) / 100), note: bPrefNote() + ' ' + it.note};
};
dataReadyFor = function(m){
  if (m === B_MODE) return !!D();
  return origDataReadyFor(m);
};
inject();
if (location.hash === '#disaster-bdetail' && mode !== B_MODE) setMode(B_MODE);
})();
