/* 地理DB 新規収録262件 タブ反映 共通エンジン reflect2026 v1226r2 (2026-12-26)
   アドオン方式: 本体HTMLには registry+engine の script 2行だけ追加。
   collect2026_index.js と collect2026_data/*.js を遅延読み込みし、コード列・数値列を判定して
   市区町村/都道府県コロプレス(既存ジオメトリ再利用)・ランキング・表を表示する。
   判定できないものは表+説明のみ。欠測・秘匿・対象外は0で埋めない。按分で市区町村値を作らない。 */
(function(){
'use strict';
var REG = window.__R26__;
if(!REG) return;
var page = (location.pathname.split('/').pop() || 'index.html');
var P = REG.pages[page];
if(!P) return;

var PREF_NAMES=['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県','茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県','新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県'];
var PREF_CODE={};
PREF_NAMES.forEach(function(n,i){var c=('0'+(i+1)).slice(-2);PREF_CODE[n]=c;PREF_CODE[n.replace(/[都府県]$/,'')]=c;});

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function fmt(v){if(v==null||!isFinite(v))return'—';var a=Math.abs(v);
  if(a>=1e12)return (v/1e12).toFixed(2)+'兆'; if(a>=1e8)return (v/1e8).toFixed(2)+'億';
  if(a>=1e4)return (v/1e4).toLocaleString('ja-JP',{maximumFractionDigits:1})+'万';
  return v.toLocaleString('ja-JP',{maximumFractionDigits:2});}
function parseNum(v){if(v==null)return null;var s=String(v).trim().replace(/,/g,'').replace(/−/g,'-').replace(/[▲△]/g,'-');
  if(['','-','x','X','…','***','秘匿','対象外','―','—'].indexOf(s)>=0)return null;
  var n=parseFloat(s.replace(/%$/,''));return isFinite(n)?n:null;}
var loadedScripts={};
function loadScript(src){if(loadedScripts[src])return loadedScripts[src];
  loadedScripts[src]=new Promise(function(res,rej){var s=document.createElement('script');s.src=src;
    s.onload=function(){res();};s.onerror=function(){delete loadedScripts[src];rej(new Error(src+' が読み込めません'));};
    document.head.appendChild(s);});
  return loadedScripts[src];}

/* ---------- スタイル ---------- */
var style=document.createElement('style');
style.textContent=[
'.r26-badge{display:inline-block;margin-left:4px;padding:0 5px;border-radius:8px;background:#14508c;color:#cfe8ff;font-size:10px;line-height:1.7;vertical-align:1px;cursor:pointer}',
'.r26-badge:hover{background:#1f7fc1;color:#fff}',
'a.r26-newtab::after{content:"新規";margin-left:4px;padding:0 4px;border-radius:6px;background:#14508c;color:#cfe8ff;font-size:9px;vertical-align:1px}',
'#r26panel{position:fixed;inset:0;z-index:30000;background:var(--bg,#101418);color:var(--text,#e8eef4);display:none;flex-direction:column}',
'#r26panel.open{display:flex}',
'#r26head{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--border,#2a3542);flex-wrap:wrap}',
'#r26head h2{font-size:16px;margin:0}',
'#r26close{margin-left:auto;padding:6px 14px;border-radius:6px;border:1px solid var(--border,#2a3542);background:var(--surface,#1a222c);color:inherit;cursor:pointer}',
'#r26body{overflow:auto;padding:10px 12px 40px;-webkit-overflow-scrolling:touch}',
'.r26-items{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}',
'.r26-items button{padding:5px 10px;border-radius:14px;border:1px solid var(--border,#2a3542);background:var(--surface,#1a222c);color:inherit;cursor:pointer;font-size:12px;text-align:left}',
'.r26-items button.active{background:#14508c;color:#fff;border-color:#1f7fc1}',
'.r26-meta{font-size:12px;line-height:1.7;color:var(--muted,#9fb0c0);max-width:1100px}',
'.r26-meta b{color:var(--text,#e8eef4)}',
'.r26-warn{background:#3a2c10;border:1px solid #8a6d1f;color:#f0d48a;border-radius:6px;padding:6px 10px;font-size:12px;margin:8px 0;max-width:1100px}',
'.r26-ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:10px 0}',
'.r26-ctl label{font-size:11px;color:var(--muted,#9fb0c0);display:flex;flex-direction:column;gap:2px}',
'.r26-ctl select{max-width:260px;padding:5px;border-radius:6px;background:var(--surface,#1a222c);color:inherit;border:1px solid var(--border,#2a3542)}',
'.r26-flex{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start}',
'.r26-mapbox{flex:1 1 420px;min-width:280px;max-width:760px}',
'.r26-rank{flex:1 1 300px;min-width:260px;max-width:520px;font-size:12px}',
'.r26-rank h3,.r26-tablewrap h3{font-size:13px;margin:4px 0 8px}',
'.r26-bar{display:grid;grid-template-columns:110px 1fr 84px;gap:6px;align-items:center;margin:2px 0}',
'.r26-bar .nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:right}',
'.r26-bar .tr{background:rgba(127,160,190,.15);height:13px;border-radius:3px;position:relative}',
'.r26-bar .fl{position:absolute;top:0;bottom:0;left:0;background:#3fa7d6;border-radius:3px}',
'.r26-bar .fl.neg{background:#d66a3f}',
'.r26-legend{font-size:11px;color:var(--muted,#9fb0c0);display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}',
'.r26-legend i{display:inline-block;width:14px;height:10px;margin-right:3px;border:1px solid rgba(255,255,255,.25);vertical-align:-1px}',
'.r26-tablewrap{overflow:auto;max-height:520px;border:1px solid var(--border,#2a3542);border-radius:6px;margin-top:14px}',
'.r26-tablewrap table{border-collapse:collapse;font-size:11px;white-space:nowrap}',
'.r26-tablewrap th,.r26-tablewrap td{border-bottom:1px solid rgba(127,160,190,.18);padding:3px 7px;text-align:right}',
'.r26-tablewrap th{position:sticky;top:0;background:var(--surface,#1a222c);text-align:center}',
'.r26-tablewrap td:first-child,.r26-tablewrap th:first-child{text-align:left}',
'@media(max-width:640px){.r26-bar{grid-template-columns:84px 1fr 72px}.r26-ctl select{max-width:170px}#r26head h2{font-size:14px}}'
].join('\n');
document.head.appendChild(style);

/* ---------- パネル ---------- */
var panel=document.createElement('div');panel.id='r26panel';
panel.innerHTML='<div id="r26head"><h2 id="r26title"></h2><span class="r26-meta">新規収録262件タブ反映 reflect2026 v1226r2</span>'+
  '<button id="r26close" type="button">閉じる（元の表示へ）</button></div><div id="r26body"></div>';
document.body.appendChild(panel);
var bodyEl=panel.querySelector('#r26body'), titleEl=panel.querySelector('#r26title');
panel.querySelector('#r26close').addEventListener('click',closePanel);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&panel.classList.contains('open'))closePanel();});
function closePanel(){panel.classList.remove('open');
  document.querySelectorAll('#subtabs a.r26-newtab.active').forEach(function(a){a.classList.remove('active');});
  try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}}

/* ---------- 表の判定 (build_reflect2.py と同じ規則 v2) ---------- */
var CODE_HINT=/(code|muni|pref|city|town|area|region|自治体|市区町村|都道府県|コード)/i;
var CODELIKE=/(code|コード|_id$|^id$)/i;
var NOT_CODE_COL=/(industry|occupation|item|commodity|category|sector|class|type|品目|産業|職業|分類)/i;
var NAME_HINT=/(url|note|備考|address|住所|tel|電話|source|出典)/i;
var NUM_EXCLUDE=/(^lat$|^lng$|^lon$|latitude|longitude|緯度|経度|^tel|_tel|telephone|_phone|postal|郵便)/i;
var FORCE_CAT=/(^level$|layer|category|区分|分類|種別|^type$|kind|flag|secret|秘匿)/i;
var TOTAL_LIKE=/^(総数|総計|合計|計|全体|all|total|municipality|市区町村|総世帯|産業計|全産業|全業種)/i;
function normPref(v){
  var s=String(v==null?'':v).trim().replace(/[\s　]/g,'');
  if(s==='北海道')return'01';
  var s2=s.replace(/[都府県]$/,'');
  if(!s2)return null;
  for(var i=0;i<PREF_NAMES.length;i++)
    if(PREF_NAMES[i].replace(/[都府県]$/,'')===s2)return('0'+(i+1)).slice(-2);
  return null;
}
function detectTable(t){
  var cols=t.columns,rows=t.rows||[];
  var info={file:t.file||'',cols:cols,rowcount:t.rowcount!=null?t.rowcount:rows.length,
    truncated:!!t.truncated,codeCol:null,codeKind:null,codeDistinct:0,yearCol:null,years:[],
    catCols:[],numCols:[],long:null,nameCol:null};
  if(!rows.length)return info;
  var colvals=cols.map(function(_,i){return rows.map(function(r){return r[i]==null?'':String(r[i]).trim();});});
  var best=null;
  cols.forEach(function(c,i){
    if(NOT_CODE_COL.test(c))return;
    var muni={},pref={},pname={};
    colvals[i].forEach(function(v){
      if(/^\d{5}$/.test(v)&&+v.slice(0,2)>=1&&+v.slice(0,2)<=47)muni[v]=1;
      if(/^\d{2}$/.test(v)&&+v>=1&&+v<=47)pref[v]=1;
      var pc=normPref(v);if(pc)pname[pc]=1;});
    var cands=[];
    if(CODE_HINT.test(c)&&Object.keys(muni).length>=10)cands.push([Object.keys(muni).length,3,'muni',i]);
    if(CODE_HINT.test(c)&&Object.keys(pref).length>=10)cands.push([Object.keys(pref).length,2,'pref',i]);
    if(/(pref|都道府県)/i.test(c)){
      var ints={},ok=true;
      colvals[i].forEach(function(v){
        if(v==='')return;
        if(/^\d{1,2}$/.test(v)&&+v>=1&&+v<=47)ints[+v]=1;
        else if(v!=='00'&&v!=='0')ok=false;});
      if(ok&&Object.keys(ints).length>=10)cands.push([Object.keys(ints).length,2,'pref',i]);
    }
    if(Object.keys(pname).length>=8)cands.push([Object.keys(pname).length,1,'prefname',i]);
    cands.forEach(function(cand){
      if(!best||cand[0]>best[0]||(cand[0]===best[0]&&cand[1]>best[1]))best=cand;});
  });
  if(best){info.codeDistinct=best[0];info.codeKind=best[2];info.codeCol=best[3];}
  cols.forEach(function(c,i){
    if(/^(year|fiscal_year|fy|年度|年|調査年|時点|census_year)$/i.test(c.trim())){
      var ys={};colvals[i].forEach(function(v){var m=/^((?:18|19|20)\d{2})/.exec(v);if(m)ys[m[1]]=1;});
      if(Object.keys(ys).length){info.yearCol=i;info.years=Object.keys(ys).sort();}
    }
    if(info.nameCol==null&&/(^|_)(name|名称)$|市区町村名|都道府県名|municipality_name/i.test(c))info.nameCol=i;
  });
  var metricI=-1,valueI=-1,unitI=-1,labelI=-1;
  cols.forEach(function(c,i){var k=c.trim();
    if(/^(metric|metric_key|item|indicator|指標|項目)$/i.test(k))metricI=i;
    if(/^(value|値|数値)$/i.test(k))valueI=i;
    if(/^(unit|単位)$/i.test(k))unitI=i;
    if(/^(label|metric_label|指標名)$/i.test(k))labelI=i;});
  if(metricI>=0&&valueI>=0&&info.codeCol!=null){
    var cats={};colvals[metricI].forEach(function(v){cats[v]=(cats[v]||0)+1;});
    var ms=Object.keys(cats).sort(function(a,b){return cats[b]-cats[a];});
    if(ms.length>=2&&ms.length<=2000)
      info.long={metricCol:metricI,valueCol:valueI,unitCol:unitI>=0?unitI:null,
                 labelCol:labelI>=0?labelI:null,metrics:ms};
  }
  var codeOfRow=rows.map(function(r){return info.codeCol!=null?codeOf(info,r):null;});
  cols.forEach(function(c,i){
    if(i===info.codeCol||i===info.yearCol)return;
    if(info.long&&(i===info.long.metricCol||i===info.long.valueCol||
       i===info.long.unitCol||i===info.long.labelCol))return;
    var vals=colvals[i].filter(function(v){return v!=='';});
    if(!vals.length)return;
    var nnum=0,distinctNum={},distinct={};
    vals.forEach(function(v){distinct[v]=1;var n=parseNum(v);if(n!=null){nnum++;distinctNum[n]=1;}});
    var ndist=Object.keys(distinct).length;
    var isMonth=/^(month|月|年月|year_month)$/i.test(c.trim());
    var forceCat=FORCE_CAT.test(c)&&ndist<=1200;
    if(isMonth&&ndist>=2&&ndist<=1200){info.catCols.push(i);return;}
    if(nnum>=Math.max(5,vals.length*0.5)&&Object.keys(distinctNum).length>1&&
       !CODELIKE.test(c)&&!NUM_EXCLUDE.test(c)&&!forceCat){
      info.numCols.push(i);return;
    }
    if(ndist>=2&&ndist<=1200&&!NAME_HINT.test(c)&&(nnum<vals.length*0.5||forceCat)){
      if(info.codeCol!=null&&ndist>=20){
        var perVal={};
        colvals[i].forEach(function(v,j){
          if(v&&codeOfRow[j]){(perVal[v]=perVal[v]||{})[codeOfRow[j]]=1;}});
        var maxCodes=0;
        Object.keys(perVal).forEach(function(v){
          maxCodes=Math.max(maxCodes,Object.keys(perVal[v]).length);});
        if(maxCodes<=2&&ndist>=info.codeDistinct*0.5)return;
      }
      info.catCols.push(i);
    }
  });
  return info;
}
function codeOf(info,row){
  var v=String(row[info.codeCol]==null?'':row[info.codeCol]).trim();
  if(info.codeKind==='prefname')return normPref(v);
  if(info.codeKind==='muni')return(/^\d{5}$/.test(v)&&+v.slice(0,2)>=1&&+v.slice(0,2)<=47)?v:null;
  if(/^\d{1,2}$/.test(v)&&+v>=1&&+v<=47)return('0'+(+v)).slice(-2);
  return null;
}
function sliceRows(t,info,year,cats){
  var rows=t.rows||[];
  if(info.yearCol!=null&&year!=null)
    rows=rows.filter(function(r){return String(r[info.yearCol]).trim().indexOf(String(year))===0;});
  Object.keys(cats||{}).forEach(function(ci){
    rows=rows.filter(function(r){return String(r[ci]==null?'':r[ci]).trim()===String(cats[ci]);});});
  return rows;
}
function dupExists(t,info,rows){
  var seen={};
  for(var i=0;i<rows.length;i++){
    var code=codeOf(info,rows[i]);if(!code)continue;
    var key=info.long?code+'|'+String(rows[i][info.long.metricCol]).trim():code;
    if(seen[key])return true;
    seen[key]=1;
  }
  return false;
}
function defaultSlice(t,info){
  var year=info.years.length?info.years[info.years.length-1]:null,cats={};
  if(info.codeCol==null)return{year:year,cats:cats};
  var remaining=info.catCols.slice();
  while(remaining.length){
    var rows=sliceRows(t,info,year,cats);
    if(!dupExists(t,info,rows))break;
    var best=null;
    remaining.forEach(function(ci){
      var perValCodes={},perValRows={};
      rows.forEach(function(r){
        var v=String(r[ci]==null?'':r[ci]).trim();
        (perValRows[v]=perValRows[v]||[]).push(r);
        var code=codeOf(info,r);
        if(code){(perValCodes[v]=perValCodes[v]||{})[code]=1;}
      });
      var vals=Object.keys(perValRows);
      if(vals.length<=1)return;
      vals.forEach(function(v){
        if(!perValCodes[v])return;
        var cov=Object.keys(perValCodes[v]).length;
        var noDup=dupExists(t,info,perValRows[v])?0:1;
        var tot=TOTAL_LIKE.test(v)?1:0;
        var key=[cov,noDup,tot,-vals.length];
        if(!best||key[0]>best.key[0]||(key[0]===best.key[0]&&
           (key[1]>best.key[1]||(key[1]===best.key[1]&&
            (key[2]>best.key[2]||(key[2]===best.key[2]&&key[3]>best.key[3]))))))
          best={key:key,ci:ci,value:v};
      });
    });
    if(!best)break;
    cats[best.ci]=best.value;
    remaining=remaining.filter(function(ci){return ci!==best.ci;});
  }
  return{year:year,cats:cats};
}

/* ---------- ジオメトリ ---------- */
var geoCache={};
function loadGeo(kind){
  if(geoCache[kind])return geoCache[kind];
  var file=kind==='muni'?'muni_geo.js':'pref_geo.js';
  geoCache[kind]=loadScript(file).then(function(){
    var gj=kind==='muni'?window.MUNI_GJ:window.PREF_GJ;
    var feats=(gj&&gj.features)||[];
    var W=720,H=640,cosLat=Math.cos(37.5*Math.PI/180);
    function proj(lon,lat){return[(lon-128.5)*cosLat*28,(46.2-lat)*28];}
    var paths=feats.map(function(f){
      var g=f.geometry||{},polys=g.type==='Polygon'?[g.coordinates]:(g.type==='MultiPolygon'?g.coordinates:[]);
      var d='';
      polys.forEach(function(poly){(poly||[]).forEach(function(ring){
        (ring||[]).forEach(function(pt,i){var p=proj(pt[0],pt[1]);
          d+=(i===0?'M':'L')+p[0].toFixed(1)+' '+p[1].toFixed(1);});
        d+='Z';});});
      return{code:f.properties.code,name:f.properties.name,city:f.properties.city_code||null,d:d};
    });
    return{paths:paths,W:W,H:H};
  });
  return geoCache[kind];
}
var RAMP=['#123a5e','#14508c','#1f7fc1','#3fa7d6','#7cc7e8','#c9ecfa']; /* 黒背景: 優れた方(大きい方)を明るく */
var RAMP_NEG=['#7a2d12','#b04a1f','#d66a3f','#e89a6a'];
function colorScale(vals){
  var sorted=vals.slice().sort(function(a,b){return a-b;});
  var hasNeg=sorted.length&&sorted[0]<0;
  var breaks=[];
  for(var i=1;i<6;i++)breaks.push(sorted[Math.floor(sorted.length*i/6)]);
  return{hasNeg:hasNeg,breaks:breaks,
    color:function(v){
      if(v==null)return'#262c33';
      if(hasNeg&&v<0){var nb=sorted[Math.floor(sorted.length*0.08)];
        return v<nb?RAMP_NEG[1]:RAMP_NEG[3];}
      var k=0;while(k<breaks.length&&v>breaks[k])k++;
      return RAMP[Math.min(k,RAMP.length-1)];}};
}
function renderMap(el,kind,values,names,unit){
  return loadGeo(kind).then(function(geo){
    var vals=Object.keys(values).map(function(k){return values[k];});
    if(!vals.length){el.innerHTML='<div class="r26-warn">この条件では地図に載る値がありません（対象外・欠測を0で埋めていません）。</div>';return;}
    var sc=colorScale(vals);
    var cityNote=false;
    var svg=['<svg viewBox="0 0 '+geo.W+' '+geo.H+'" style="width:100%;height:auto;display:block" role="img">'];
    geo.paths.forEach(function(p){
      var v=values[p.code];
      if(v==null&&p.city&&values[p.city]!=null){v=values[p.city];cityNote=true;}
      var nm=names[p.code]||p.name||p.code;
      svg.push('<path d="'+p.d+'" fill="'+sc.color(v)+'" stroke="rgba(10,14,18,.55)" stroke-width="0.4"><title>'+
        esc(nm)+'：'+(v==null?'データなし/対象外':fmt(v)+(unit?' '+esc(unit):''))+'</title></path>');
    });
    svg.push('</svg>');
    var legend='<div class="r26-legend"><span>小</span>'+
      RAMP.map(function(c){return'<span><i style="background:'+c+'"></i></span>';}).join('')+
      '<span>大（黒背景のため大きい方を明るく表示）</span>'+
      (sc.hasNeg?'<span><i style="background:'+RAMP_NEG[2]+'"></i>負の値</span>':'')+
      '<span><i style="background:#262c33"></i>データなし/対象外（0ではない）</span></div>';
    el.innerHTML=svg.join('')+legend+
      (cityNote?'<div class="r26-meta">政令指定都市は市単位の公表値を行政区に表示しています。</div>':'')+
      '<div class="r26-meta">値のある地域 '+vals.length+'件'+(unit?'／単位: '+esc(unit):'／単位は原典列名・注記参照')+'</div>';
  }).catch(function(e){el.innerHTML='<div class="r26-warn">地図ジオメトリを読み込めませんでした: '+esc(e.message)+'</div>';});
}
function renderRank(el,values,names,unit){
  var arr=Object.keys(values).map(function(k){return{code:k,v:values[k],name:names[k]||k};})
    .sort(function(a,b){return b.v-a.v;});
  if(!arr.length){el.innerHTML='';return;}
  var top=arr.slice(0,20),max=Math.max.apply(null,arr.map(function(x){return Math.abs(x.v);}))||1;
  var html='<h3>ランキング（上位20件'+(unit?'・'+esc(unit):'')+'）</h3>';
  top.forEach(function(x,i){
    html+='<div class="r26-bar"><span class="nm">'+(i+1)+'. '+esc(x.name)+'</span>'+
      '<span class="tr"><span class="fl'+(x.v<0?' neg':'')+'" style="width:'+(Math.abs(x.v)/max*100).toFixed(1)+'%"></span></span>'+
      '<span>'+fmt(x.v)+'</span></div>';
  });
  if(arr.length>20)html+='<div class="r26-meta">最下位: '+esc(arr[arr.length-1].name)+' '+fmt(arr[arr.length-1].v)+
    '／全'+arr.length+'件中（データなし・対象外は除く）</div>';
  /* 分布グラフ (ヒストグラム) */
  var vs=arr.map(function(x){return x.v;}).sort(function(a,b){return a-b;});
  if(vs.length>=10&&vs[vs.length-1]>vs[0]){
    var nb=12,lo=vs[0],hi=vs[vs.length-1],w=(hi-lo)/nb,bins=[];
    for(var i=0;i<nb;i++)bins.push(0);
    vs.forEach(function(v){var k=Math.min(nb-1,Math.floor((v-lo)/w));bins[k]++;});
    var bmax=Math.max.apply(null,bins);
    html+='<h3 style="margin-top:12px">分布（全'+vs.length+'件）</h3>';
    bins.forEach(function(cnt,i){
      html+='<div class="r26-bar"><span class="nm">'+fmt(lo+w*i)+'〜</span>'+
        '<span class="tr"><span class="fl" style="width:'+(cnt/bmax*100).toFixed(1)+'%"></span></span>'+
        '<span>'+cnt+'件</span></div>';
    });
    html+='<div class="r26-meta">中央値 '+fmt(vs[Math.floor(vs.length/2)])+
      '／最小 '+fmt(lo)+'／最大 '+fmt(hi)+(unit?'（'+esc(unit)+'）':'')+'</div>';
  }
  el.innerHTML=html;
}

/* ---------- データ表示 ---------- */
var indexPromise=null;
function loadIndex(){
  if(!indexPromise)indexPromise=loadScript('collect2026_index.js')
    .then(function(){return window.__C2026_INDEX__||[];})
    .catch(function(){return[];});
  return indexPromise;
}
var tableCache={};
function b85decode(str){
  var alpha='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;<=>?@^_`{|}~';
  var map={};for(var i=0;i<alpha.length;i++)map[alpha[i]]=i;
  var out=[];
  for(var i=0;i<str.length;i+=5){var chunk=str.slice(i,i+5),val=0;
    for(var j=0;j<5;j++)val=val*85+(j<chunk.length?map[chunk[j]]:84);
    var bytes=[(val>>>24)&255,(val>>>16)&255,(val>>>8)&255,val&255];
    var n=chunk.length===5?4:chunk.length-1;
    for(var j=0;j<n;j++)out.push(bytes[j]);}
  return new Uint8Array(out);
}
function loadDisplayTables(item){
  return loadScript(item.displayJs).then(function(){
    var str=(window.__R26_COMP__||{})[item.n];
    if(!str)throw new Error(item.displayJs+' に表示用データがありません');
    var stream=new Blob([b85decode(str)]).stream()
      .pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).text().then(function(txt){return JSON.parse(txt);});
  });
}
function loadItemTables(item){
  if(tableCache[item.n])return tableCache[item.n];
  if(item.displayJs){tableCache[item.n]=loadDisplayTables(item);return tableCache[item.n];}
  tableCache[item.n]=loadIndex().then(function(idx){
    var rec=null;idx.forEach(function(a){if(a.number===item.n)rec=a;});
    var files=[];
    if(rec){if(rec.js)files.push(rec.js);if(rec.js_s4)files.push(rec.js_s4);}
    else{if(item.js)files.push(item.js);if(item.js4)files.push(item.js4);}
    var tables=[];
    var chain=Promise.resolve();
    files.forEach(function(f){
      chain=chain.then(function(){
        window.__C2026_TABLES__=null;
        return loadScript('collect2026_data/'+f).then(function(){
          (window.__C2026_TABLES__||[]).forEach(function(t){tables.push(t);});
        });
      });
    });
    return chain.then(function(){return tables;});
  });
  return tableCache[item.n];
}

function metaHtml(item){
  var h='<div class="r26-meta">';
  h+='<b>'+esc(item.name)+'</b>（収録番号 '+esc(item.n)+'）<br>';
  if(item.provider)h+='提供: '+esc(item.provider)+'　';
  if(item.years)h+='時点: '+esc(item.years)+'　';
  if(item.gran)h+='粒度: '+esc(item.gran)+'<br>';
  if(item.rel)h+='配置: '+esc(item.rel)+'<br>';
  if(item.check)h+='公式総数との突合: '+esc(item.check)+'<br>';
  if(item.note)h+='注記: '+esc(item.note)+'<br>';
  if(item.ledgerNote&&item.ledgerNote!==item.note)h+='台帳注記: '+esc(item.ledgerNote)+'<br>';
  if(item.license)h+='利用条件: '+esc(item.license)+'<br>';
  h+='地図化判定: '+esc(item.mapKind)+'／比較カタログ: '+esc(item.compareKind)+'／年度切替: '+esc(item.yearSwitch)+'<br>';
  if(item.url)h+='出典: <a href="'+esc(item.url)+'" target="_blank" rel="noopener">'+esc(item.url)+'</a>　';
  h+='<a href="collect2026.html" target="_blank" rel="noopener">収録一覧（collect2026）で全ファイルを見る</a>';
  h+='</div>';
  if(item.trunc)h+='<div class="r26-warn">表示用JSは先頭6,000行で打ち切られています。地図・ランキングは打ち切り範囲内のみで、全行はCSV（collect2026ページ）を確認してください。</div>';
  if(/推計|按分|ベイズ|モデル/.test((item.name+item.compareKind+item.note).replace(/按分しない|按分で市区町村値を作らない|推計ではない/g,'')))
    h+='<div class="r26-warn">推計・按分・モデル推定を含むデータです。実績値とは分けて読んでください。</div>';
  return h;
}

function showItem(item,container){
  container.innerHTML=metaHtml(item)+'<div class="r26-meta">読み込み中…</div>';
  if(item.mode==='explain'||(!item.js&&!item.js4&&!item.displayJs)){
    container.innerHTML=metaHtml(item)+
      '<div class="r26-warn">この収録は表示用表がなく、説明のみ表示します。'+
      (item.comp?'圧縮ファイル'+item.comp+'件':'')+(item.raw?'／県分割ファイル'+item.raw+'件':'')+
      (item.csv?'／CSV'+item.csv+'件':'')+
      'の実データは収録一覧（collect2026）から参照してください。'+
      esc(item.modeReason||'')+'</div>';
    return;
  }
  loadItemTables(item).then(function(tables){
    if(!tables.length){container.innerHTML=metaHtml(item)+'<div class="r26-warn">表を読み込めませんでした。</div>';return;}
    var infos=tables.map(detectTable);
    var bestI=-1,bestScore=-1;
    infos.forEach(function(info,i){
      if(info.codeCol==null)return;
      var score=info.codeDistinct*1000+info.numCols.length;
      if(score>bestScore){bestScore=score;bestI=i;}
    });
    var state={ti:bestI>=0?bestI:0,year:null,cats:{},metric:null,col:null};
    function initState(){
      var info=infos[state.ti];
      if(info.codeCol!=null){var ds=defaultSlice(tables[state.ti],info);state.year=ds.year;state.cats=ds.cats;}
      state.metric=info.long?info.long.metrics[0]:null;
      state.col=info.long?info.long.valueCol:(info.numCols.length?info.numCols[0]:null);
    }
    initState();
    function draw(){
      var t=tables[state.ti],info=infos[state.ti];
      var h=metaHtml(item);
      /* コントロール */
      h+='<div class="r26-ctl">';
      if(tables.length>1){
        h+='<label>表<select id="r26-table">'+tables.map(function(tt,i){
          return'<option value="'+i+'"'+(i===state.ti?' selected':'')+'>'+esc(tt.file||('表'+(i+1)))+
            '（'+(tt.rowcount!=null?tt.rowcount:(tt.rows||[]).length)+'行）</option>';}).join('')+'</select></label>';
      }
      if(info.years.length>1){
        h+='<label>年度<select id="r26-year">'+info.years.map(function(y){
          return'<option value="'+y+'"'+(String(state.year)===y?' selected':'')+'>'+y+'年</option>';}).join('')+'</select></label>';
      }else if(info.years.length===1){
        h+='<label>年度<span>'+info.years[0]+'年（単年）</span></label>';
      }
      info.catCols.forEach(function(ci){
        var vals={};(t.rows||[]).forEach(function(r){vals[String(r[ci]==null?'':r[ci]).trim()]=1;});
        var keys=Object.keys(vals);if(keys.length<=1)return;
        h+='<label>'+esc(info.cols[ci])+'<select data-r26cat="'+ci+'">'+keys.map(function(v){
          return'<option value="'+esc(v)+'"'+(String(state.cats[ci])===v?' selected':'')+'>'+esc(v)+'</option>';}).join('')+'</select></label>';
      });
      if(info.long){
        h+='<label>指標<select id="r26-metric">'+info.long.metrics.map(function(m){
          var lab=m;
          if(info.long.labelCol!=null){
            for(var i=0;i<(t.rows||[]).length;i++){
              if(String(t.rows[i][info.long.metricCol]).trim()===m&&String(t.rows[i][info.long.labelCol]).trim()){
                lab=String(t.rows[i][info.long.labelCol]).trim();break;}}
          }
          return'<option value="'+esc(m)+'"'+(state.metric===m?' selected':'')+'>'+esc(lab)+'</option>';}).join('')+'</select></label>';
      }else if(info.numCols.length){
        h+='<label>指標（列）<select id="r26-col">'+info.numCols.map(function(ci){
          return'<option value="'+ci+'"'+(state.col===ci?' selected':'')+'>'+esc(info.cols[ci])+'</option>';}).join('')+'</select></label>';
      }
      h+='</div>';
      /* 値の抽出 */
      var rows=sliceRows(t,info,state.year,state.cats);
      var values={},names={},dup=false,unit='';
      if(info.codeCol!=null&&state.col!=null){
        rows.forEach(function(r){
          if(info.long&&String(r[info.long.metricCol]).trim()!==state.metric)return;
          var code=codeOf(info,r);if(!code)return;
          if(info.nameCol!=null&&r[info.nameCol])names[code]=String(r[info.nameCol]);
          if(info.long&&info.long.unitCol!=null&&r[info.long.unitCol])unit=String(r[info.long.unitCol]);
          var v=parseNum(r[state.col]);if(v==null)return;
          if(values[code]!=null&&values[code]!==v)dup=true;
          values[code]=v;
        });
      }
      var canMap=(item.mode==='muni'||item.mode==='pref')&&info.codeCol!=null&&state.col!=null&&!dup&&Object.keys(values).length>=5;
      if(item.mode==='table'&&item.modeReason)
        h+='<div class="r26-warn">'+esc(item.modeReason)+'</div>';
      else if(info.codeCol==null)
        h+='<div class="r26-warn">自治体/都道府県コード列を判定できないため地図化しません（管轄・団体・地点・台帳等。按分で市区町村値を作りません）。表のみ表示します。</div>';
      else if(dup)
        h+='<div class="r26-warn">同じ地域コードに複数の値が残るため、この条件では地図化しません。区分の選択を変えてください。表のみ表示します。</div>';
      else if(state.col==null)
        h+='<div class="r26-warn">数値列を判定できないため表のみ表示します。</div>';
      if(canMap){
        h+='<div class="r26-flex"><div class="r26-mapbox" id="r26-map"></div>'+
           '<div class="r26-rank" id="r26-rank"></div></div>';
      }
      /* 表 */
      var showRows=rows.slice(0,200);
      h+='<div class="r26-tablewrap"><h3>表（条件に合う'+rows.length+'行中 先頭'+showRows.length+'行'+
         (info.truncated?'／表示用JS打ち切りあり':'')+'）</h3><table><thead><tr>'+
         info.cols.map(function(c){return'<th>'+esc(c)+'</th>';}).join('')+'</tr></thead><tbody>'+
         showRows.map(function(r){return'<tr>'+info.cols.map(function(_,i){
           return'<td>'+esc(r[i]==null?'':r[i])+'</td>';}).join('')+'</tr>';}).join('')+
         '</tbody></table></div>';
      h+='<div class="r26-meta">欠測・秘匿・対象外は0で埋めていません。列名は原典整形CSVの列名そのままで、単位・定義は出典と注記を確認してください。</div>';
      container.innerHTML=h;
      if(canMap){
        renderMap(container.querySelector('#r26-map'),
                  info.codeKind==='muni'?'muni':'pref',values,names,unit);
        renderRank(container.querySelector('#r26-rank'),values,names,unit);
      }
      var selT=container.querySelector('#r26-table');
      if(selT)selT.addEventListener('change',function(){state.ti=+selT.value;initState();draw();});
      var selY=container.querySelector('#r26-year');
      if(selY)selY.addEventListener('change',function(){state.year=selY.value;draw();});
      container.querySelectorAll('[data-r26cat]').forEach(function(sel){
        sel.addEventListener('change',function(){state.cats[sel.getAttribute('data-r26cat')]=sel.value;draw();});});
      var selM=container.querySelector('#r26-metric');
      if(selM)selM.addEventListener('change',function(){state.metric=selM.value;draw();});
      var selC=container.querySelector('#r26-col');
      if(selC)selC.addEventListener('change',function(){state.col=+selC.value;draw();});
    }
    draw();
  }).catch(function(e){
    container.innerHTML=metaHtml(item)+'<div class="r26-warn">読み込みに失敗しました: '+esc(e.message)+'</div>';
  });
}

function openSubtab(st){
  titleEl.textContent=st.label+'（新規収録 '+st.items.length+'件）';
  var h='<div class="r26-meta">'+(st.isNew?'新規小タブ':'既存小タブ「'+esc(st.label)+'」への新規収録セクション')+
        '／中タブ: '+esc(st.mid)+'</div><div class="r26-items">'+
        st.items.map(function(n){var it=P.items[n];
          return'<button type="button" data-r26item="'+esc(n)+'">'+esc(n)+'. '+esc(it.name)+'</button>';}).join('')+
        '</div><div id="r26-detail"></div>';
  bodyEl.innerHTML=h;
  panel.classList.add('open');
  bodyEl.scrollTop=0;
  var detail=bodyEl.querySelector('#r26-detail');
  function pick(n){
    bodyEl.querySelectorAll('[data-r26item]').forEach(function(b){
      b.classList.toggle('active',b.getAttribute('data-r26item')===n);});
    showItem(P.items[n],detail);
    try{history.replaceState(null,'','#r26-'+encodeURIComponent(st.label)+'-'+encodeURIComponent(n));}catch(e){}
  }
  bodyEl.querySelectorAll('[data-r26item]').forEach(function(b){
    b.addEventListener('click',function(){pick(b.getAttribute('data-r26item'));});});
  pick(st.items[0]);
}

/* ---------- タブ登録 ---------- */
function subtabByLabel(label){
  for(var i=0;i<P.subtabs.length;i++)if(P.subtabs[i].label===label)return P.subtabs[i];
  return null;
}
var subtabsEl=document.getElementById('subtabs');
var midtabsEl=document.getElementById('midtabs');

if(page==='mesh.html'){
  /* meshはデータセット選択方式: パネル内に新規収録セクションを追加 */
  var host=document.getElementById('panel');
  if(host){
    var sec=document.createElement('div');
    sec.innerHTML='<hr><label>新規収録（2026・'+P.subtabs.reduce(function(s,st){return s+st.items.length;},0)+'件）</label>'+
      P.subtabs.map(function(st){
        return'<button type="button" data-r26mesh="'+esc(st.label)+'" style="display:block;width:100%;text-align:left;margin:3px 0;padding:6px 8px;border-radius:6px;border:1px solid var(--border,#2a3542);background:var(--surface,#1a222c);color:inherit;cursor:pointer;font-size:12px">'+
          esc(st.label)+'（'+st.items.length+'件'+(st.isNew?'・新規データセット':'')+'）</button>';}).join('');
    host.appendChild(sec);
    sec.querySelectorAll('[data-r26mesh]').forEach(function(b){
      b.addEventListener('click',function(){openSubtab(subtabByLabel(b.getAttribute('data-r26mesh')));});});
  }
}else if(subtabsEl){
  /* 既存小タブへのバッジ */
  subtabsEl.querySelectorAll('a[data-view]').forEach(function(a){
    var label=a.textContent.trim();
    var st=subtabByLabel(label);
    if(st&&!st.isNew){
      var badge=document.createElement('span');
      badge.className='r26-badge';badge.textContent='新規'+st.items.length;
      badge.title='新規収録セクションを開く';
      badge.addEventListener('click',function(e){
        e.preventDefault();e.stopPropagation();openSubtab(st);},true);
      a.appendChild(badge);
    }
    a.addEventListener('click',function(){if(panel.classList.contains('open'))closePanel();});
  });
  /* 新規小タブリンク生成 */
  var newLinks={};
  P.subtabs.filter(function(st){return st.isNew;}).forEach(function(st){
    var a=document.createElement('a');
    a.href='#r26-'+encodeURIComponent(st.label);
    a.className='r26-newtab';a.textContent=st.label;
    a.setAttribute('data-r26-new',st.label);
    a.addEventListener('click',function(e){
      e.preventDefault();
      subtabsEl.querySelectorAll('a.active').forEach(function(x){x.classList.remove('active');});
      a.classList.add('active');
      openSubtab(st);
    });
    newLinks[st.label]=a;
  });
  var reorg=REG.reorg[page];
  if(reorg){
    /* 中タブ再編: 既存中タブを置き換え、小タブ表示を管理(1中タブ最大7小タブ) */
    if(!midtabsEl){
      midtabsEl=document.createElement('nav');midtabsEl.id='midtabs';
      midtabsEl.setAttribute('aria-label','中タブ');
      subtabsEl.parentNode.insertBefore(midtabsEl,subtabsEl);
    }
    var viewLinks={};
    subtabsEl.querySelectorAll('a[data-view]').forEach(function(a){viewLinks[a.getAttribute('data-view')]=a;});
    /* addon生成view等、後から増えるリンクにも対応するため表示切替時に再走査 */
    reorg.forEach(function(g){
      g[1].forEach(function(m){
        if(m['new']&&newLinks[m['new']])subtabsEl.appendChild(newLinks[m['new']]);
      });
    });
    midtabsEl.innerHTML='';
    var midLinks=reorg.map(function(g,gi){
      var a=document.createElement('a');a.href='#';a.textContent=g[0];
      a.setAttribute('data-r26-mid',g[0]);
      a.addEventListener('click',function(e){
        e.preventDefault();activateMid(gi,true);
      });
      midtabsEl.appendChild(a);
      return a;
    });
    function memberLink(m){
      if(m['new'])return newLinks[m['new']]||null;
      if(viewLinks[m.view])return viewLinks[m.view];
      var found=subtabsEl.querySelector('a[data-view="'+m.view+'"]');
      if(found)viewLinks[m.view]=found;
      return found;
    }
    function activateMid(gi,activateFirst){
      midLinks.forEach(function(a,i){a.classList.toggle('active',i===gi);});
      var show={};
      reorg[gi][1].forEach(function(m){var l=memberLink(m);if(l)show[l]=true;});
      subtabsEl.querySelectorAll('a').forEach(function(a){
        if(a.classList.contains('r26-newtab')||a.hasAttribute('data-view'))
          a.style.display=show[a]?'':'none';
      });
      subtabsEl.querySelectorAll('[data-subgroup]').forEach(function(s){s.style.display='';});
      if(activateFirst){
        var first=null;
        for(var i=0;i<reorg[gi][1].length;i++){first=memberLink(reorg[gi][1][i]);if(first)break;}
        if(first)first.click();
      }
    }
    /* 初期中タブ: 現在activeな小タブを含む中タブ */
    var activeView=subtabsEl.querySelector('a[data-view].active');
    var initGi=0;
    if(activeView){
      reorg.forEach(function(g,gi){g[1].forEach(function(m){
        if(m.view===activeView.getAttribute('data-view'))initGi=gi;});});
    }
    /* addonの小タブ生成を待ってから初期表示をそろえる */
    setTimeout(function(){activateMid(initGi,false);},350);
    window.__R26_ACTIVATE_MID__=activateMid;
  }else{
    /* 非再編: 方式Aは対応spanへ、方式Bは末尾へ追加し中タブで出し入れ */
    var midLabelToId={};
    if(midtabsEl)midtabsEl.querySelectorAll('a[data-mid]').forEach(function(a){
      midLabelToId[a.textContent.trim()]=a.getAttribute('data-mid');});
    Object.keys(newLinks).forEach(function(label){
      var st=subtabByLabel(label),a=newLinks[label];
      var midName=(REG.midAlias&&REG.midAlias[page+'|'+st.mid])||st.mid;
      var span=null;
      if(midLabelToId[midName])
        span=subtabsEl.querySelector('[data-mid="'+midLabelToId[midName]+'"]');
      if(!span&&page==='disaster.html')span=subtabsEl.querySelector('[data-subgroup="risk"]');
      if(span){span.appendChild(a);a.setAttribute('data-r26-span','1');}
      else{
        subtabsEl.appendChild(a);
        a.setAttribute('data-r26-midname',midName);
      }
    });
    /* 方式B(GROUPS生成中タブ): 中タブ名で新規リンクを出し入れ */
    function syncNewLinks(){
      if(!midtabsEl)return;
      var active=midtabsEl.querySelector('a.active');
      var activeName=active?active.textContent.trim():null;
      Object.keys(newLinks).forEach(function(label){
        var a=newLinks[label];
        if(a.hasAttribute('data-r26-span'))return;
        var want=a.getAttribute('data-r26-midname');
        a.style.display=(!activeName||activeName===want)?'':'none';
      });
    }
    if(midtabsEl)midtabsEl.addEventListener('click',function(){setTimeout(syncNewLinks,0);});
    setTimeout(syncNewLinks,350);
  }
}

/* データについてドロワーへ追記 */
var drawer=document.getElementById('docsDrawer');
if(drawer){
  var sec=document.createElement('div');
  sec.innerHTML='<h3>新規収録（2026）タブ反映 reflect2026 v1226r2</h3><p>このページには新規収録 '+
    P.subtabs.reduce(function(s,st){return s+st.items.length;},0)+'件を登録しています。'+
    P.subtabs.map(function(st){return esc(st.label)+'（'+st.items.length+'件'+(st.isNew?'・新規小タブ':'')+'）';}).join('、')+
    '。既存小タブ内の「新規n」バッジ、または新規小タブから開けます。データは collect2026_data と表示用抽出 (reflect2026_data) を遅延読み込みし、'+
    '欠測・秘匿・対象外は0で埋めず、判定できないものは表のみ表示します。</p>';
  drawer.appendChild(sec);
}

/* ハッシュ直リンク #r26-小タブ名-番号 */
if(location.hash.indexOf('#r26-')===0){
  var parts=decodeURIComponent(location.hash.slice(5)).split('-');
  var num=parts.pop(),label=parts.join('-');
  var st0=subtabByLabel(label);
  if(st0)setTimeout(function(){openSubtab(st0);},400);
}
window.__R26_OPEN__=function(label){var st=subtabByLabel(label);if(st)openSubtab(st);};
})();
