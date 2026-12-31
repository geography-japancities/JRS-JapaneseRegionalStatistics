/* B群 対象地域限定・分類詳細 共通ビューア (housing/landuse/landprice 共用)
   データ: window.BIDX_<page> (索引) / window.BTABLE[key] (表データ、遅延読み込み)
   表モデル: {title,target,regions:[{code,name}],rowdims:[{name,cats}],coldims:[{name,cats}],
              measures:[{name,unit}],cols:[{m,cat:[dimIdx,catIdx]|null}],data:{code:{comboKey:[vals]}}} */
(function(){
'use strict';
var RAMP=['#0b2a4a','#14508c','#1f7fc1','#3fa7d6','#8fd0ee','#eaf6ff'];/* 1色濃淡（2026-12-16 tabfix2）明るいほど大きい */
var GRAY='#252f42';
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function fmt(v){if(v==null||isNaN(v))return '-';var a=Math.abs(v);var d=a>=1000?0:(a>=100?1:(a>=1?2:3));return Number(v).toLocaleString('ja-JP',{minimumFractionDigits:0,maximumFractionDigits:d});}
function catLabel(s){return String(s).replace(/^[0-9A-Za-z]+_/,'');}
function isTotalCat(s){var t=catLabel(s);return /^(総数|総計|合計|計|総計（再掲）)$/.test(t)||/^総数/.test(t);}
var loadedScripts={};
function loadScript(src){if(loadedScripts[src])return loadedScripts[src];loadedScripts[src]=new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=function(){delete loadedScripts[src];rej(new Error(src+' の読み込みに失敗しました。HTMLと同じフォルダ内の '+src.split('/').slice(0,-1).join('/')+' フォルダにこのファイルがありません。geo_site_20261216_bdata_part1of3.zip〜part3of3.zip の3点をHTMLと同じフォルダに展開して上書きしてください。不足の確認は同じフォルダの check_files.bat をダブルクリックしてください。'));};document.head.appendChild(s);});return loadedScripts[src];}

function Viewer(cfg){
  this.cfg=cfg; this.active=false; this.setId=null; this.groupIdx=0; this.tableMeta=null; this.table=null;
  this.measure=0; this.rowSel=[]; this.colSel={}; this.share=false; this.view='map';
  this.compare=[]; this.selectedCode='13000'; this.regionMode='auto'; this.layer=null; this.sortDesc=true;
}
Viewer.prototype.idx=function(){return window[this.cfg.indexVar];};
Viewer.prototype.sets=function(){var ix=this.idx();return ix?ix.sets:[];};
Viewer.prototype.curSet=function(){var ss=this.sets();for(var i=0;i<ss.length;i++)if(ss[i].id===this.setId)return ss[i];return ss[0];};
Viewer.prototype.mount=function(){
  var self=this;
  var nav=document.querySelector('#subtabs span')||document.querySelector('#subtabs');
  this.anchors={};
  this.cfg.subtabs.forEach(function(st){
    var a=document.createElement('a');a.href='#'+st.id;a.textContent=st.label;a.dataset.blview=st.id;
    a.addEventListener('click',function(e){e.preventDefault();self.activate(st);});
    nav.appendChild(a);self.anchors[st.id]=a;
  });
  // 既存小タブへ戻ったら閉じる
  document.querySelectorAll('#subtabs a[data-view]').forEach(function(a){
    a.addEventListener('click',function(){self.deactivate();});
  });
  var style=document.createElement('style');
  style.textContent='#blPanel{position:absolute;top:150px;left:10px;z-index:1200;width:min(430px,94vw);max-height:calc(100dvh - 170px);overflow:auto;background:rgba(13,22,38,.96);border:1px solid #35507a;border-radius:8px;color:#e8eef7;padding:10px 12px;font-size:13px;box-shadow:0 4px 18px rgba(0,0,0,.5)}'
  +'#blPanel h3{margin:2px 0 6px;font-size:14px;color:#ffd97a}#blPanel select{width:100%;margin:2px 0 6px;padding:5px;background:#0d1626;color:#e8eef7;border:1px solid #35507a;border-radius:4px}'
  +'#blPanel label.blLab{display:block;color:#9db4d0;font-size:11.5px;margin-top:4px}'
  +'#blPanel .blBtns{display:flex;gap:6px;margin:8px 0}#blPanel .blBtns button{flex:1;padding:6px;background:#16283c;color:#e8eef7;border:1px solid #35507a;border-radius:4px;cursor:pointer}'
  +'#blPanel .blBtns button.active{background:#1f6fb2;color:#fff}'
  +'#blLegend{display:flex;flex-wrap:wrap;gap:4px 10px;margin:6px 0;font-size:11.5px}.blSw{display:inline-block;width:14px;height:10px;margin-right:4px;border:1px solid #35507a;vertical-align:middle}'
  +'.blTag{display:inline-block;padding:0 6px;border-radius:8px;font-size:11px;margin-right:4px}.blTag1{background:#14532d;color:#bbf7d0}.blTag2{background:#713f12;color:#fde68a}'
  +'#blBody table{width:100%;border-collapse:collapse;font-size:12px}#blBody td,#blBody th{border-bottom:1px solid #22385c;padding:3px 4px;text-align:right}'
  +'#blBody td:first-child,#blBody th:first-child{text-align:left}#blBody tr{cursor:pointer}#blBody tr:hover td{background:#16283c}#blBody tr.sel td{background:#1f3a5f}'
  +'.blBar{display:flex;align-items:center;gap:6px;margin:2px 0;font-size:11.5px}.blBar .nm{width:110px;text-align:right;overflow:hidden;white-space:nowrap}.blBar .tr{flex:1;background:#16283c;height:13px;border-radius:2px}.blBar .fl{height:13px;background:#2ea6c8;border-radius:2px}.blBar.tokyo .fl{background:#f2e394}.blBar .vl{width:96px}'
  +'#blNote{color:#9db4d0;font-size:11.5px;line-height:1.55;margin-top:8px}';
  document.head.appendChild(style);
  var p=document.createElement('div');p.id='blPanel';p.style.display='none';
  p.innerHTML='<h3 id="blTitle"></h3><div id="blCtl"></div><div class="blBtns" id="blViewBtns">'
    +'<button data-v="map">地図</button><button data-v="graph">グラフ</button><button data-v="table">表</button><button data-v="compare">比較</button></div>'
    +'<div id="blLegend"></div><div id="blBody"></div><div id="blNote"></div>';
  document.body.appendChild(p);this.panel=p;
  p.querySelectorAll('#blViewBtns button').forEach(function(b){b.addEventListener('click',function(){self.view=b.dataset.v;self.render();});});
};
Viewer.prototype.activate=function(st){
  var self=this;this.active=true;this.curSubtab=st;
  Object.keys(this.anchors).forEach(function(k){self.anchors[k].classList.toggle('active',k===st.id);});
  document.querySelectorAll('#subtabs a[data-view]').forEach(function(a){a.classList.remove('active');});
  // 2026-12-16修正: #bar は大・中・小タブの置き場のため隠すとタブが消える。
  // 代わりに操作・凡例パネル(#ctlPanel、凡例含む)を隠して blPanel と重ねない。
  var ctl=document.getElementById('ctlPanel');
  if(ctl)ctl.classList.add('geoPanelHidden');
  document.body.classList.add('ctl-closed');
  var sub=document.getElementById('subtabs');
  if(sub)this.panel.style.top=(sub.getBoundingClientRect().bottom+8)+'px';
  this.panel.style.display='flex';
  if(window.__geoMakeResizable)window.__geoMakeResizable(this.panel,'geo_bl_panel_size',430);
  document.getElementById('blTitle').textContent=st.label;
  var idxP=loadScript(this.cfg.indexFile);
  document.getElementById('blBody').innerHTML='索引を読み込んでいます…';
  idxP.then(function(){
    var sets=self.sets().filter(function(s){return st.setIds.indexOf(s.id)>=0;});
    self.availSets=sets;self.setId=sets[0].id;self.groupIdx=0;
    return self.selectTable(0);
  }).catch(function(e){document.getElementById('blBody').textContent=e.message;});
};
Viewer.prototype.deactivate=function(){
  if(!this.active)return;this.active=false;this.panel.style.display='none';
  var ctl=document.getElementById('ctlPanel');
  if(ctl)ctl.classList.remove('geoPanelHidden');
  if(ctl&&!ctl.classList.contains('closed'))document.body.classList.remove('ctl-closed');
  Object.keys(this.anchors).forEach(function(k){this.anchors[k].classList.remove('active');},this);
  if(this.layer&&this.cfg.mapType==='leaflet'){try{window.map.removeLayer(this.layer);}catch(e){}this.layer=null;}
};
Viewer.prototype.groups=function(){var s=this.curSet();return s?s.groups:[];};
Viewer.prototype.tables=function(){var g=this.groups()[this.groupIdx];return g?g.tables:[];};
Viewer.prototype.selectTable=function(ti){
  var self=this;var t=this.tables()[ti];if(!t)return Promise.resolve();
  this.tableMeta=t;this.tableIdx=ti;
  document.getElementById('blBody').innerHTML='表データを読み込んでいます…';
  return loadScript(t.file).then(function(){
    self.table=window.BTABLE[t.key];
    self.measure=0;self.share=false;self.compare=[];
    self.rowSel=self.table.rowdims.map(function(d){var i=d.cats.findIndex(isTotalCat);return i>=0?i:0;});
    self.colSel={};self.table.coldims.forEach(function(d,di){
      var i=d.cats.findIndex(isTotalCat);
      if(i<0){i=0;
        for(var ci=0;ci<d.cats.length;ci++){
          var cs={};cs[di]=ci;
          var has=self.table.regions.some(function(r){return self.valueOf(r.code,0,self.rowSel,cs)!=null;});
          if(has){i=ci;break;}
        }
      }
      self.colSel[di]=i;});
    self.regionMode='auto';
    if(!self.table.regions.some(function(r){return r.code===self.selectedCode;})){
      var tk=self.table.regions.filter(function(r){return r.code==='13000'||r.name==='東京都';})[0];
      self.selectedCode=tk?tk.code:(self.table.regions[0]&&self.table.regions[0].code);
    }
    self.buildCtl();self.render();
  }).catch(function(e){document.getElementById('blBody').textContent=e.message;});
};
Viewer.prototype.buildCtl=function(){
  var self=this,ctl=document.getElementById('blCtl');var set=this.curSet(),t=this.table;
  var h='';
  if(this.availSets.length>1){h+='<label class="blLab">調査・年次</label><select id="blSet">'+this.availSets.map(function(s){return '<option value="'+esc(s.id)+'"'+(s.id===self.setId?' selected':'')+'>'+esc(s.label)+'</option>';}).join('')+'</select>';}
  h+='<label class="blLab">分野（粗粒化）</label><select id="blGroup">'+this.groups().map(function(g,i){return '<option value="'+i+'"'+(i===self.groupIdx?' selected':'')+'>'+esc(g.label)+'（'+g.tables.length+'表）</option>';}).join('')+'</select>';
  h+='<label class="blLab">表（指標グループ）</label><select id="blTable">'+this.tables().map(function(tb,i){return '<option value="'+i+'"'+(i===self.tableIdx?' selected':'')+'>'+esc(tb.label)+'</option>';}).join('')+'</select>';
  h+='<label class="blLab">表章項目</label><select id="blMeasure">'+t.measures.map(function(m,i){return '<option value="'+i+'"'+(i===self.measure?' selected':'')+'>'+esc(m.name)+(m.unit?'（'+esc(m.unit)+'）':'')+'</option>';}).join('')+'</select>';
  t.rowdims.forEach(function(d,di){
    h+='<label class="blLab">'+esc(d.name)+'</label><select data-rowdim="'+di+'">'+d.cats.map(function(c,i){return '<option value="'+i+'"'+(i===self.rowSel[di]?' selected':'')+'>'+esc(catLabel(c))+'</option>';}).join('')+'</select>';
  });
  t.coldims.forEach(function(d,di){
    // この冷次元を持つ列が現在の表章項目に存在するか
    var has=t.cols.some(function(c){return c.m===self.measure&&c.cat&&c.cat[0]===di;});
    if(!has)return;
    h+='<label class="blLab">'+esc(d.name)+'</label><select data-coldim="'+di+'">'+d.cats.map(function(c,i){return '<option value="'+i+'"'+(i===self.colSel[di]?' selected':'')+'>'+esc(catLabel(c))+'</option>';}).join('')+'</select>';
  });
  var hasTotal=t.rowdims.some(function(d){return d.cats.some(isTotalCat);})||t.coldims.some(function(d){return d.cats.some(isTotalCat);});
  if(hasTotal)h+='<label class="blLab">表示値</label><select id="blShare"><option value="0"'+(!this.share?' selected':'')+'>公表値（1次）</option><option value="1"'+(this.share?' selected':'')+'>総数に対する構成比%（2次・計算値）</option></select>';
  var modes=this.regionModes();
  if(modes.length>1){h+='<label class="blLab">地図の表示地域</label><select id="blRegionMode">'+modes.map(function(m){return '<option value="'+m[0]+'"'+(m[0]===self.effRegionMode()?' selected':'')+'>'+m[1]+'</option>';}).join('')+'</select>';}
  ctl.innerHTML=h;
  /* 分類選択は最初の2つだけ常時表示し、残りと表示方法は詳細設定へ */
  (function(){
   var pairs=[];
   Array.prototype.slice.call(ctl.children).forEach(function(ch){
    if(ch.classList&&ch.classList.contains('blLab'))pairs.push([ch]);
    else if(ch.tagName==='SELECT'&&pairs.length&&pairs[pairs.length-1].length===1)pairs[pairs.length-1].push(ch);
   });
   var clsPairs=pairs.filter(function(pr){return pr[1]&&(pr[1].hasAttribute('data-rowdim')||pr[1].hasAttribute('data-coldim'));});
   var move=pairs.filter(function(pr){
    if(!pr[1])return false;
    if(clsPairs.indexOf(pr)>=2)return true;
    return pr[1].id==='blShare'||pr[1].id==='blRegionMode';
   });
   if(move.length){
    var det=document.createElement('details');det.id='blDetail';
    det.innerHTML='<summary style="cursor:pointer;font-weight:bold;padding:4px 2px">詳細設定（分類・表示方法）</summary>';
    var anchor=clsPairs.length>=2?clsPairs[1][1]:ctl.lastChild;
    if(anchor&&anchor.parentNode===ctl)ctl.insertBefore(det,anchor.nextSibling);else ctl.appendChild(det);
    move.forEach(function(pr){det.appendChild(pr[0]);det.appendChild(pr[1]);});
   }
  })();
  var q=function(s){return ctl.querySelector(s);};
  if(q('#blSet'))q('#blSet').addEventListener('change',function(e){self.setId=e.target.value;self.groupIdx=0;self.selectTable(0);});
  q('#blGroup').addEventListener('change',function(e){self.groupIdx=+e.target.value;self.selectTable(0);});
  q('#blTable').addEventListener('change',function(e){self.selectTable(+e.target.value);});
  q('#blMeasure').addEventListener('change',function(e){self.measure=+e.target.value;self.buildCtl();self.render();});
  ctl.querySelectorAll('[data-rowdim]').forEach(function(s){s.addEventListener('change',function(e){self.rowSel[+s.dataset.rowdim]=+e.target.value;self.render();});});
  ctl.querySelectorAll('[data-coldim]').forEach(function(s){s.addEventListener('change',function(e){self.colSel[+s.dataset.coldim]=+e.target.value;self.render();});});
  if(q('#blShare'))q('#blShare').addEventListener('change',function(e){self.share=e.target.value==='1';self.render();});
  if(q('#blRegionMode'))q('#blRegionMode').addEventListener('change',function(e){self.regionMode=e.target.value;self.render();});
};
Viewer.prototype.regionModes=function(){
  var t=this.table,modes=[];
  var hasPref=t.regions.some(function(r){return /^\d{2}000$/.test(r.code)&&r.code!=='00000';});
  var hasCity=t.regions.some(function(r){return window.BSEIREI&&window.BSEIREI.indexOf(r.code)>=0;});
  var hasMuni=t.regions.some(function(r){return /^\d{5}$/.test(r.code)&&!/000$/.test(r.code)&&!(window.BSEIREI&&window.BSEIREI.indexOf(r.code)>=0);});
  if(hasPref)modes.push(['pref','都道府県']);
  if(hasCity)modes.push(['city','21大都市（政令市＋特別区部）']);
  if(hasMuni)modes.push(['muni','市区・市区町村']);
  if(!modes.length)modes.push(['rows','行項目（地図対象外）']);
  return modes;
};
Viewer.prototype.effRegionMode=function(){
  var modes=this.regionModes().map(function(m){return m[0];});
  if(this.regionMode!=='auto'&&modes.indexOf(this.regionMode)>=0)return this.regionMode;
  return modes[0];
};
Viewer.prototype.colIndex=function(measure,rowSel,colSel){
  var t=this.table;
  for(var i=0;i<t.cols.length;i++){var c=t.cols[i];if(c.m!==measure)continue;
    if(!c.cat)return i;
    if(colSel[c.cat[0]]===c.cat[1])return i;}
  return -1;
};
Viewer.prototype.valueOf=function(code,measure,rowSel,colSel){
  var t=this.table,ci=this.colIndex(measure,rowSel,colSel);if(ci<0)return null;
  var d=t.data[code];if(!d)return null;
  var row=d[rowSel.join(',')];if(!row)return null;
  var v=row[ci];return (v==null?null:v);
};
Viewer.prototype.currentValues=function(){
  var self=this,t=this.table,mode=this.effRegionMode();
  var regs=t.regions.filter(function(r){
    if(mode==='rows')return true;
    if(r.code==='00000')return false;
    if(mode==='pref')return /^\d{2}000$/.test(r.code);
    if(mode==='city')return window.BSEIREI&&window.BSEIREI.indexOf(r.code)>=0;
    if(mode==='muni')return /^\d{5}$/.test(r.code)&&!/000$/.test(r.code);
    return true;
  });
  // 構成比の分母: 全次元を総数カテゴリに置換
  var denRow=null,denCol=null;
  if(this.share){
    denRow=t.rowdims.map(function(d){var i=d.cats.findIndex(isTotalCat);return i>=0?i:0;});
    denCol={};t.coldims.forEach(function(d,di){var i=d.cats.findIndex(isTotalCat);denCol[di]=i>=0?i:0;});
  }
  /* 全国値しかない表を地域値として地図・平均に使わない（regsが空なら表・グラフ専用） */
  return regs.map(function(r){
    var v=self.valueOf(r.code,self.measure,self.rowSel,self.colSel);
    if(self.share&&v!=null){var d=self.valueOf(r.code,self.measure,denRow,denCol);v=(d)?v/d*100:null;}
    return {code:r.code,name:r.name,value:v};
  });
};
Viewer.prototype.quantiles=function(vals){
  var a=vals.filter(function(v){return v!=null&&!isNaN(v);}).sort(function(x,y){return x-y;});
  if(!a.length)return null;
  var uniq=[];a.forEach(function(v){if(!uniq.length||uniq[uniq.length-1]!==v)uniq.push(v);});
  var mode='quantile',breaks=[];
  if(uniq.every(function(v){return v===0||v===1;}))mode='binary';
  else if(uniq.length>1&&uniq.length<=7&&uniq.every(function(v){return Number.isInteger(v);})&&uniq[uniq.length-1]<=10)mode='discrete';
  else if(a.length>1){
   for(var i=1;i<6;i++){var b=a[Math.min(a.length-1,Math.floor(a.length*i/6))];
    if(b>a[0]&&b<a[a.length-1]&&breaks.indexOf(b)<0)breaks.push(b);}
   if(breaks.length<=1&&uniq.every(function(v){return Number.isInteger(v);}))
    breaks=[1,2,3,5,10,20,50].filter(function(b){return b>a[0]&&b<a[a.length-1];});
  }
  var counts={};a.forEach(function(v){counts[v]=(counts[v]||0)+1;});
  return {mode:mode,uniq:uniq,breaks:breaks,counts:counts,min:a[0],max:a[a.length-1],
    nClass:mode==='binary'?2:(mode==='discrete'?uniq.length:breaks.length+1)};
};
var DIV_RAMP=['#2166ac','#67a9cf','#dbe9f6','#fde3d3','#f4a582','#b2182b'];
Viewer.prototype.divCap=function(qs){return (qs&&qs.min<0&&qs.max>0)?Math.max(Math.abs(qs.min),Math.abs(qs.max))*0.8||Math.max(Math.abs(qs.min),Math.abs(qs.max)):0;};
Viewer.prototype.classOf=function(v,qs){
  if(qs.mode==='binary')return v>=1?1:0;
  if(qs.mode==='discrete')return Math.max(0,qs.uniq.indexOf(v));
  var c=0;while(c<qs.breaks.length&&v>=qs.breaks[c])c++;return c;
};
Viewer.prototype.rampColor=function(i,n){
  var p=n<=1?0.6:i/(n-1);
  return RAMP[Math.min(RAMP.length-1,Math.max(0,Math.round(p*(RAMP.length-1))))];
};
Viewer.prototype.colorOf=function(v,qs){
  if(v==null||!qs)return GRAY;
  var cap=this.divCap(qs);
  if(cap){var t=Math.max(-1,Math.min(1,v/cap));return DIV_RAMP[Math.min(5,Math.floor((t+1)/2*6))];}
  if(qs.mode==='binary')return v>=1?RAMP[RAMP.length-1]:'#2e3a4d';
  return this.rampColor(this.classOf(v,qs),qs.nClass);
};
Viewer.prototype.render=function(){
  if(!this.table)return;
  var self=this,t=this.table,set=this.curSet();
  this.panel.querySelectorAll('#blViewBtns button').forEach(function(b){b.classList.toggle('active',b.dataset.v===self.view);});
  var vals=this.currentValues();
  var noMap=(this.effRegionMode()==='rows')||!vals.some(function(x){return x.value!=null;});
  if(noMap&&(this.view==='map'||this.view==='compare'))this.view='table';
  this.panel.querySelectorAll('#blViewBtns button').forEach(function(b){
   if(b.dataset.v==='map'){b.disabled=noMap;b.title=noMap?'全国値・行項目のみのため地図には塗りません':'';}
   b.classList.toggle('active',b.dataset.v===self.view);
  });
  var qs=this.quantiles(vals.map(function(x){return x.value;}));
  var m=t.measures[this.measure];
  var unit=this.share?'%':(m.unit||'');
  var lg=document.getElementById('blLegend');
  var tag=this.share?'<span class="blTag blTag2">2次</span>構成比（総数比）':'<span class="blTag blTag1">1次</span>公表値';
  var lh='<span>'+tag+'</span><span>対象: '+esc(t.target||set.target||'')+'</span>';
  var cap=this.divCap(qs);
  if(noMap){
   lh+='<span>全国値・行項目のみのため地図には塗らず、表とグラフで表示します（全国値を各地域の値として平均・順位にも使いません）。</span>';
  }else if(cap){for(var i=0;i<6;i++)lh+='<span><span class="blSw" style="background:'+DIV_RAMP[i]+'"></span>'+fmt(-cap+cap/3*i)+'〜'+fmt(-cap+cap/3*(i+1))+esc(unit)+'</span>';}
  else if(qs&&qs.mode==='binary'){
   lh+='<span><span class="blSw" style="background:'+RAMP[RAMP.length-1]+'"></span>あり（1・'+(qs.counts[1]||0)+'件）</span>';
   lh+='<span><span class="blSw" style="background:#2e3a4d"></span>なし（0・'+(qs.counts[0]||0)+'件）</span>';
  }else if(qs&&qs.mode==='discrete'){
   var self2=this;qs.uniq.forEach(function(v,i){lh+='<span><span class="blSw" style="background:'+self2.rampColor(i,qs.uniq.length)+'"></span>'+fmt(v)+esc(unit)+'（'+(qs.counts[v]||0)+'件）</span>';});
  }else if(qs){
   var integer=qs.uniq.every(function(v){return Number.isInteger(v);});
   for(var c=0;c<qs.nClass;c++){
    var lo=c===0?qs.min:qs.breaks[c-1],hi=c<qs.breaks.length?qs.breaks[c]:null;
    var label=hi==null?fmt(lo)+'以上':(integer?(hi-lo<=1?fmt(lo):fmt(lo)+'〜'+fmt(hi-1)):fmt(lo)+'〜'+fmt(hi)+'未満');
    lh+='<span><span class="blSw" style="background:'+this.rampColor(c,qs.nClass)+'"></span>'+label+esc(unit)+'</span>';
   }
  }
  if(!noMap)lh+='<span><span class="blSw" style="background:'+GRAY+'"></span>対象外・データなし（0埋めなし）</span><span>'
    +(cap?'2色発散スケール（負=青・0付近=淡色・正=赤）':qs&&qs.mode==='binary'?'有無の2色':qs&&qs.mode==='discrete'?'値ごとに色分け':'地域の件数がそろう区切り・大きいほど明るい')+'</span>';
  lg.innerHTML=lh;
  document.getElementById('blNote').innerHTML=esc(set.note||'')+(t.note?' '+esc(t.note):'');
  if(noMap){if(this.layer&&this.cfg.mapType==='leaflet'){try{window.map.removeLayer(this.layer);}catch(e){}this.layer=null;}}
  else this.drawMap(vals,qs);
  var body=document.getElementById('blBody');
  if(this.view==='map'){body.innerHTML=this.detailHtml(vals,unit);}
  else if(this.view==='graph'){body.innerHTML=this.graphHtml(vals,unit);}
  else if(this.view==='table'){body.innerHTML=this.tableHtml(vals,unit);this.bindRows(vals);}
  else{body.innerHTML=this.compareHtml(vals,unit);this.bindRows(vals);}
};
Viewer.prototype.detailHtml=function(vals,unit){
  var self=this,t=this.table;
  var sel=vals.filter(function(x){return x.code===self.selectedCode;})[0];
  var reg=t.regions.filter(function(r){return r.code===self.selectedCode;})[0];
  var h='<h3>'+esc(reg?reg.name:self.selectedCode)+'</h3>';
  if(!sel||sel.value==null){h+='<p>この地域は対象外、またはデータなしです（0では埋めていません）。</p>';}
  else h+='<p style="font-size:18px">'+fmt(sel.value)+' '+esc(unit)+'</p>';
  // 全表章項目（現在の分類選択）
  h+='<table><tr><th>表章項目</th><th>値（1次）</th></tr>';
  t.measures.forEach(function(mm,mi){
    var v=self.valueOf(self.selectedCode,mi,self.rowSel,self.colSel);
    h+='<tr><td>'+esc(mm.name)+'</td><td>'+fmt(v)+' '+esc(mm.unit||'')+'</td></tr>';
  });
  h+='</table>';
  // 分類内訳（行次元1つ目 or 列次元）
  var dim=t.rowdims[0],isRow=true;
  if(!dim&&t.coldims.length){dim=t.coldims[0];isRow=false;}
  if(dim&&dim.cats.length>1){
    h+='<h3>'+esc(dim.name)+'の内訳</h3><table><tr><th>分類</th><th>値</th></tr>';
    dim.cats.forEach(function(c,i){
      var rs=self.rowSel.slice(),cs=Object.assign({},self.colSel);
      if(isRow)rs[0]=i;else cs[0]=i;
      var v=self.valueOf(self.selectedCode,self.measure,rs,cs);
      h+='<tr><td>'+esc(catLabel(c))+'</td><td>'+fmt(v)+'</td></tr>';
    });
    h+='</table>';
  }
  h+='<p style="color:#9db4d0;font-size:11.5px">地図または「表」で地域を選ぶとここに表示されます。初期表示は東京都です。</p>';
  return h;
};
Viewer.prototype.graphHtml=function(vals,unit){
  var sorted=vals.filter(function(x){return x.value!=null;}).sort(function(a,b){return b.value-a.value;});
  var top=sorted.slice(0,30);
  var tk=sorted.filter(function(x){return x.code==='13000';})[0];
  if(tk&&top.indexOf(tk)<0)top.push(tk);
  var max=top.length?Math.max.apply(null,top.map(function(x){return Math.abs(x.value);})):1;
  var h='<h3>上位'+Math.min(30,sorted.length)+'地域（'+esc(unit)+'）</h3>';
  top.forEach(function(x){
    var w=max?Math.abs(x.value)/max*100:0;
    h+='<div class="blBar'+(x.code==='13000'?' tokyo':'')+'"><span class="nm">'+esc(x.name)+'</span><span class="tr"><span class="fl" style="display:block;width:'+w+'%"></span></span><span class="vl">'+fmt(x.value)+'</span></div>';
  });
  if(!sorted.length)h+='<p>表示できる値がありません。</p>';
  return h;
};
Viewer.prototype.tableHtml=function(vals,unit){
  var self=this;
  var sorted=vals.slice().sort(function(a,b){
    if(a.value==null&&b.value==null)return 0;if(a.value==null)return 1;if(b.value==null)return -1;
    return self.sortDesc?b.value-a.value:a.value-b.value;});
  var h='<p style="color:#9db4d0;font-size:11.5px">行クリックで詳細、チェックで比較（最大8件）。値なしは対象外・秘匿等で0埋めなし。</p>';
  h+='<table><tr><th>地域</th><th>値（'+esc(unit)+'）</th><th>比較</th></tr>';
  sorted.forEach(function(x){
    h+='<tr data-code="'+esc(x.code)+'"'+(x.code===self.selectedCode?' class="sel"':'')+'><td>'+esc(x.name)+'</td><td>'+(x.value==null?'対象外':fmt(x.value))+'</td><td><input type="checkbox" data-cmp="'+esc(x.code)+'"'+(self.compare.indexOf(x.code)>=0?' checked':'')+'></td></tr>';
  });
  return h+'</table>';
};
Viewer.prototype.compareHtml=function(vals,unit){
  var self=this;
  var sel=vals.filter(function(x){return self.compare.indexOf(x.code)>=0;});
  if(!sel.length)return '<p>「表」で比較したい地域にチェックを入れてください（最大8件）。</p>'+this.tableHtml(vals,unit);
  var max=Math.max.apply(null,sel.map(function(x){return Math.abs(x.value||0);}).concat([1]));
  var h='<h3>比較（'+esc(unit)+'）</h3>';
  sel.forEach(function(x){
    h+='<div class="blBar'+(x.code==='13000'?' tokyo':'')+'"><span class="nm">'+esc(x.name)+'</span><span class="tr"><span class="fl" style="display:block;width:'+(x.value==null?0:Math.abs(x.value)/max*100)+'%"></span></span><span class="vl">'+(x.value==null?'対象外':fmt(x.value))+'</span></div>';
  });
  return h+this.tableHtml(vals,unit);
};
Viewer.prototype.bindRows=function(vals){
  var self=this;
  document.querySelectorAll('#blBody tr[data-code]').forEach(function(tr){
    tr.addEventListener('click',function(e){
      if(e.target.dataset&&e.target.dataset.cmp)return;
      self.selectedCode=tr.dataset.code;if(self.effRegionMode()!=='rows')self.view='map';self.render();
    });
  });
  document.querySelectorAll('#blBody input[data-cmp]').forEach(function(cb){
    cb.addEventListener('change',function(){
      var code=cb.dataset.cmp;
      if(cb.checked){if(self.compare.length>=8){cb.checked=false;return;}self.compare.push(code);}
      else self.compare=self.compare.filter(function(c){return c!==code;});
      if(self.view==='compare')self.render();
    });
  });
};
Viewer.prototype.muniRegionCode=function(props,mode){
  var code=props.code;
  if(mode==='pref')return code.slice(0,2)+'000';
  if(mode==='city'){
    if(props.city_code)return props.city_code;
    if(window.BWARD&&window.BWARD[code])return window.BWARD[code];
    if(code.slice(0,2)==='13'&&code>='13101'&&code<='13123')return '13100';
    return code;
  }
  return code;
};
Viewer.prototype.drawMap=function(vals,qs){
  var self=this,mode=this.effRegionMode();
  var byCode={};vals.forEach(function(x){byCode[x.code]=x.value;});
  if(this.cfg.mapType==='leaflet'){
    if(this.layer){try{window.map.removeLayer(this.layer);}catch(e){}}
    this.layer=L.geoJSON(window.GJ,{
      style:function(f){
        var rc=self.muniRegionCode(f.properties,mode);
        var v=(rc in byCode)?byCode[rc]:null;
        return {color:'#0d1626',weight:0.4,fillColor:self.colorOf(v,qs),fillOpacity:v==null?0.55:0.88};
      },
      onEachFeature:function(f,layer){layer.on('click',function(){
        self.selectedCode=self.muniRegionCode(f.properties,mode);self.view='map';self.render();});}
    }).addTo(window.map);
  }else if(this.cfg.mapType==='maplibre'){
    var map=window.map;if(!map||!map.getLayer||!map.getLayer('muni-fill'))return;
    var expr=['match',['get','code']];
    var gj=window.GJ;
    if(gj&&gj.features){
      gj.features.forEach(function(f){
        var rc=self.muniRegionCode(f.properties,mode);
        var v=(rc in byCode)?byCode[rc]:null;
        expr.push(f.properties.code,self.colorOf(v,qs));
      });
    }
    expr.push(GRAY);
    try{map.setPaintProperty('muni-fill','fill-color',expr);map.setPaintProperty('muni-fill','fill-opacity',0.88);}catch(e){}
    if(!this._mlClick){
      this._mlClick=true;
      map.on('click','muni-fill',function(e){
        if(!self.active)return;
        var p=e.features[0].properties;
        self.selectedCode=self.muniRegionCode(p,self.effRegionMode());self.view='map';self.render();
      });
    }
  }
};
window.BVIEWER={init:function(cfg){var v=new Viewer(cfg);v.mount();return v;}};
})();
