/* JRS UI整理 共通部品 (2026-12-31, JRS.ver.162 home162（ホーム修正）／161 primary155（1次データ追加）／154 yearplay（年次再生）／153 catch（ホーム見出し表示修正）／152 header（上部項目整理・高さ統一）／151 tabfix（中タブ表示修正）／150 motion（アニメーション追加）／149 ninetabs（交通〜財政9タブ監査対応）)
   段階1(census試作)を共通化し、地図ページへ適用する。
   大・中・小タブの構成・並びは変えず、タブ帯全体を折りたためる形。
   2026-12-29: 上タブ圧迫対策を全ページへ。ヘッダー・タブ帯を1行化して
   地図開始位置を上げ、左下「お気に入り」右下「自治体を探す」は
   ヘッダーへ格納（重なり解消、機能は維持）。版表示はヘッダー1箇所のみ。
   データ・計算・URL・既存機能は移動と折りたたみのみ。スマホ(<=700px)は
   タブ帯現状維持、ボタン格納と版表示一本化のみ適用。 */
(function(){
'use strict';
if(window.__jrsUiTidy) return; window.__jrsUiTidy=1;
var VER='JRS.ver.162';
var page=(location.pathname.split('/').pop()||'index.html').toLowerCase();
var MAP_PAGES=['census.html','economy.html','housing.html','finance.html','agriculture.html','medical.html','education.html','facility.html','tourism.html','traffic.html','environment.html','energy.html','terrain.html','landuse.html','disaster.html','landprice.html','region_map.html'];
var isMap=MAP_PAGES.indexOf(page)>=0;
function isPC(){return window.innerWidth>700;}
function $(id){return document.getElementById(id);}
function resizeMap(){try{var m=window.map;if(m){if(m.resize)m.resize();if(m.invalidateSize)m.invalidateSize();}}catch(e){}window.dispatchEvent(new Event('resize'));}

var css=''
+'#jrsShareBtn,#jrsLayerBtn,#jrsDetailBtn,#jrsShareMenu button,#jrsLayerMenu button{background:#16263f;color:#e8eef7;border:1px solid #35507a;border-radius:8px;padding:6px 12px;min-height:36px;cursor:pointer;font-family:inherit;font-size:13px}'
+'html[data-theme="light"] #jrsShareBtn,html[data-theme="light"] #jrsLayerBtn,html[data-theme="light"] #jrsDetailBtn,html[data-theme="light"] #jrsShareMenu button,html[data-theme="light"] #jrsLayerMenu button{background:#fff;color:#16263f;border-color:#b9c9de}'
+'#ctlPanelBody .r26-dsrow{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center;gap:6px;height:44px;max-height:44px}'
+'#ctlPanelBody .r26-dsrow select{flex:1 1 auto!important;height:36px;min-height:36px;max-height:36px;min-width:0}'
+'@media (max-width:700px){#geoHeader .gh-ver{display:inline!important;font-size:10px}}'
/* 版表示はヘッダー1箇所のみ: 旧版表示の残骸（「版」ピル等）を全ページで消す */
+'#geoUiVer,.geoVer,.geoMobileMapVer,details.ver-fold{display:none!important}'
/* 下部固定ボタンはヘッダーへ格納。開くパネルはヘッダー直下に出す */
+'#geoFavPanel,#muniSearchPanel{top:54px!important;bottom:auto!important;z-index:10003!important}'
+'#geoHeader nav #geoFavBtn,#geoHeader nav #muniSearchBtn,#geoHeader nav #themeBtn{position:static!important;min-height:44px;padding:0 7px;border:none;background:none;box-shadow:none;border-radius:8px;color:inherit;font-size:13px;white-space:nowrap;cursor:pointer;font-family:inherit}'
/* 152: 上部項目は ホーム・比較・AI・カルテ・学ぶ・収録状況・更新履歴・メニュー・表示設定。
   高さはスマホ44px／PC30pxで全項目そろえる（summary含む）。 */
+'#jrsDispSet,#jrsHeadMenu{position:relative;display:inline-flex;align-items:center;height:44px;box-sizing:border-box}'
+'#jrsHeadMenu>summary,#jrsDispSet>summary{display:inline-flex;align-items:center;height:44px;min-height:44px;box-sizing:border-box;cursor:pointer;list-style:none;padding:0 7px;border-radius:8px;font-size:13.5px;white-space:nowrap}'
+'#jrsHeadMenu>summary::-webkit-details-marker,#jrsDispSet>summary::-webkit-details-marker{display:none}'
+'#jrsHeadMenu>summary:hover,#jrsDispSet>summary:hover{background:rgba(127,160,210,.18)}'
+'#jrsHeadMenuBody{position:absolute;right:0;top:calc(100% + 4px);z-index:10004;display:flex;flex-direction:column;gap:2px;padding:6px;min-width:170px;background:#101c30;color:#e8eef7;border:1px solid #35507a;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.45)}'
+'html[data-theme="light"] #jrsHeadMenuBody{background:#fff;color:#16263f;border-color:#b9c9de}'
+'#jrsHeadMenuBody a,#jrsHeadMenuBody button{display:flex!important;align-items:center;height:36px!important;min-height:36px!important;box-sizing:border-box;width:100%;padding:0 10px!important;border:none!important;background:none!important;box-shadow:none!important;border-radius:7px;color:inherit!important;text-decoration:none;font-size:13.5px!important;white-space:nowrap;text-align:left;cursor:pointer;font-family:inherit;position:static!important}'
+'#jrsHeadMenuBody a:hover,#jrsHeadMenuBody button:hover{background:rgba(127,160,210,.2)!important}'
+'#jrsDispBody{position:absolute;right:0;top:calc(100% + 4px);z-index:10004;display:flex;flex-direction:column;gap:6px;background:rgba(13,22,38,.97);color:#e8eef7;border:1px solid #35507a;border-radius:8px;padding:8px;min-width:190px}'
+'html[data-theme="light"] #jrsDispBody{background:rgba(255,255,255,.98);color:#16263f;border-color:#b9c9de}'
+'#jrsDispBody #themeBtn,#jrsDispBody #tiltCtl{position:static!important}'
+'#jrsDispBody #themeBtn{display:inline-flex;align-items:center;height:36px;min-height:36px;box-sizing:border-box;padding:0 10px;border-radius:7px;cursor:pointer;font-family:inherit;font-size:13.5px}'
+'#geoHeader nav #tiltCtl{display:inline-flex;align-items:center;gap:2px;font-size:12px;white-space:nowrap}'
+'#geoHeader nav #tiltCtl button{min-height:30px;padding:0 6px}'
+'#jrsFooter .jrsFooterVer{display:none}'
+'@media (max-width:700px){#jrsFooter .jrsFooterVer{display:inline}}'
+'@media (min-width:701px){'
/* ヘッダー: 全ページ共通で1行コンパクト化 */
+'body.jrs-compact #geoHeader{padding:2px 8px!important;gap:6px}'
+'body.jrs-compact #geoHeader .gh-search{max-width:420px}'
+'body.jrs-compact #geoHeader .gh-search input{height:30px!important;min-height:30px!important;font-size:14px;padding:0 10px}'
+'body.jrs-compact #geoHeader nav a,body.jrs-compact #geoHeader .gh-themeBtn,body.jrs-compact #geoHeader .gh-logo{height:30px!important;min-height:30px!important;box-sizing:border-box}'
+'body.jrs-compact #jrsDispSet,body.jrs-compact #jrsHeadMenu{height:30px}'
+'body.jrs-compact #jrsHeadMenu>summary,body.jrs-compact #jrsDispSet>summary{height:30px;min-height:30px;padding:0 7px;font-size:13px}'
+'body.jrs-compact #geoHeader nav a,body.jrs-compact #geoHeader .gh-themeBtn{padding:0 7px;font-size:13px}'
+'body.jrs-compact #geoHeader nav #geoFavBtn,body.jrs-compact #geoHeader nav #muniSearchBtn,body.jrs-compact #geoHeader nav #themeBtn{height:30px;min-height:30px}'
+'body.jrs-compact #geoHeader .gh-logo img{width:22px;height:22px}'
+'body.jrs-compact #geoHeader .gh-brand b{font-size:15px}'
+'body.jrs-compact #geoHeader .gh-brand small{display:none}'
/* 大・中・小タブ: 折り返し2行をやめ横スクロール1行に（縦タブ時は対象外） */
+'body.jrs-compact:not(.geo-vtabs) #tabs,body.jrs-compact:not(.geo-vtabs) #subtabs{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;padding:2px 6px!important;gap:2px!important;scrollbar-width:none;min-height:0!important;height:auto!important}'
+'body.jrs-compact:not(.geo-vtabs) #tabs::-webkit-scrollbar,body.jrs-compact:not(.geo-vtabs) #subtabs::-webkit-scrollbar{display:none}'
+'body.jrs-compact:not(.geo-vtabs) #tabs a{flex:1 1 auto;min-width:max-content;min-height:28px!important;height:28px;padding:1px 5px!important;font-size:12.5px!important;line-height:1.25}'
+'body.jrs-compact:not(.geo-vtabs) #subtabs a{flex:1 1 auto;min-width:max-content;min-height:24px!important;height:24px;padding:1px 5px!important;font-size:12px!important;line-height:1.25}'
/* 中タブ: 公開URLは拡張子が消える（/terrain）ため地図ページ判定(jrs-ui)に依存させず、
   全ページ共通のjrs-compact側でそろえる（learn/compareの#midtabsは別部品のため除外） */
+'body.jrs-compact:not(.geo-vtabs):not(.jrs-p-learn):not(.jrs-p-compare) #midtabs{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;padding:2px 6px!important;gap:2px!important;scrollbar-width:none;min-height:0!important;height:auto!important}'
+'body.jrs-compact:not(.geo-vtabs):not(.jrs-p-learn):not(.jrs-p-compare) #midtabs::-webkit-scrollbar{display:none}'
+'body.jrs-compact:not(.geo-vtabs):not(.jrs-p-learn):not(.jrs-p-compare) #midtabs a{flex:1 1 auto;min-width:max-content;min-height:26px!important;height:26px;padding:1px 5px!important;font-size:12.5px!important;line-height:1.25}'
/* タブを内包する#barの余白と、空になった操作行を消す */
+'body.jrs-compact #bar{padding-top:0!important;padding-bottom:0!important;margin-top:0!important;margin-bottom:0!important;min-height:0!important;height:auto!important}'
+'body.jrs-compact .geoBarCtl{padding:0!important;margin:0!important;min-height:0!important}'
+'body.jrs-compact .geoBarCtl:empty{display:none!important}'
+'body.jrs-compact #bar button,body.jrs-compact #bar select{min-height:28px}'
/* 比較ページの中タブ（目的タブ）も1行に。learnの#midtabsは教材一覧のため対象外 */
+'body.jrs-p-compare #midtabs{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;min-height:0!important;height:auto!important;scrollbar-width:none}'
+'body.jrs-p-compare #midtabs::-webkit-scrollbar{display:none}'
+'body.jrs-p-compare #midtabs a,body.jrs-p-compare #midtabs button{flex:1 1 auto;min-width:max-content;min-height:30px!important;padding:2px 8px!important;font-size:12.5px!important}'
+'body.jrs-ui.jrs-tabs-closed #tabs,body.jrs-ui.jrs-tabs-closed #midtabs,body.jrs-ui.jrs-tabs-closed #subtabs{display:none!important}'
+'#jrsTabsToggle{flex:none}'
+'body.jrs-ui #geoFocusBar{position:absolute!important;left:362px;right:8px;top:4px;z-index:1050;background:rgba(13,22,38,.88);border-radius:8px;padding:2px 6px!important;min-height:0!important;font-size:12.5px}'
+'body.jrs-ui #geoFocusBar button,body.jrs-ui #geoFocusBar select{min-height:26px!important;padding:1px 7px!important;font-size:12.5px!important}'
+'html[data-theme="light"] body.jrs-ui #geoFocusBar{background:rgba(255,255,255,.9)}'
+'body.jrs-ui #main{position:relative}'
+'body.jrs-ui:not(.jrs-panel-open) #panel{display:none!important}'
+'body.jrs-ui.jrs-panel-open #panel{flex:0 0 360px!important;width:360px!important}'
+'body.jrs-ui #map{min-width:0}'
+'#jrsPanelClose{float:right;margin:0 0 6px 8px;position:sticky;top:0;z-index:30;background:#16263f;color:#e8eef7;border:1px solid #35507a;border-radius:6px;padding:4px 10px}'
+'html[data-theme="light"] #jrsPanelClose{background:#fff;color:#16263f}'
+'body.jrs-ui.jrs-panel-open #jrsShareWrap,body.jrs-ui.jrs-panel-open #jrsLayerWrap{right:368px}'
+'body.jrs-ui.jrs-panel-open #geoFocusBar{right:368px}'
+'#jrsShareWrap{position:absolute;top:44px;right:8px;z-index:1060}'
+'#jrsShareMenu,#jrsLayerMenu{position:absolute;right:0;top:calc(100% + 4px);display:flex;flex-direction:column;gap:4px;background:rgba(13,22,38,.95);border:1px solid #35507a;border-radius:8px;padding:6px;min-width:170px;max-height:70vh;overflow:auto}'
+'html[data-theme="light"] #jrsShareMenu,html[data-theme="light"] #jrsLayerMenu{background:rgba(255,255,255,.97);border-color:#b9c9de}'
+'#jrsShareMenu[hidden],#jrsLayerMenu[hidden]{display:none}'
+'#jrsShareMenu button{position:static!important;width:100%;text-align:left}'
+'#jrsLayerWrap{position:absolute;top:84px;right:8px;z-index:1060}'
+'#jrsDetailBody{display:flex;flex-direction:column;gap:6px;padding:6px 2px}'
+'#jrsDetailBody[hidden]{display:none}'
+'body.jrs-ui [id^="dtagChip-"],body.jrs-ui #dtagCurrent{display:none!important}'
+'body.jrs-ui #geoUiVer,body.jrs-ui .geoVer{display:none!important}'
+'#jrsSchemeFold>summary{cursor:pointer;font-weight:bold;padding:4px 2px}'
+'body.jrs-ui .geoSchemeList{max-height:min(300px,38vh)!important}'
+'body.jrs-ui #ctlPanel{max-height:calc(100% - 16px)!important}'
+'body.jrs-ui #ctlScheme{order:-2!important}body.jrs-ui #ctlPanelBody .r26-dsrow{order:-3!important}body.jrs-ui #ctlFocus{order:-1!important}body.jrs-ui #ctlPanelBody #legend{order:0!important}body.jrs-ui #ctlPanelBody #msg{order:1!important}'
+'#jrsTabNav{display:flex;gap:6px;align-items:center;padding:2px 6px;background:#0d1626;flex-wrap:wrap;box-sizing:border-box;max-width:100%}'
+'html[data-theme="light"] #jrsTabNav{background:#eef2f8}'
+'#jrsTabNav label{font-size:12px;color:#9db4d0;white-space:nowrap}'
+'#jrsMidSel,#jrsSubSearch{min-height:28px;max-width:min(320px,72vw);background:#0d1626;color:#e8eef7;border:1px solid #35507a;border-radius:6px;padding:2px 6px;font-family:inherit;font-size:13px}'
+'html[data-theme="light"] #jrsMidSel,html[data-theme="light"] #jrsSubSearch{background:#fff;color:#16263f;border-color:#b9c9de}'
+'body.jrs-mid-dropdown #midtabs{display:none!important}'
+'body.jrs-tabs-closed #jrsTabNav{display:none!important}'
+'#jrsValNote{display:block;font-size:11.5px;line-height:1.5;color:#9db4d0;margin-top:4px}'
+'}';
var st=document.createElement('style');st.id='jrsUiTidyStyle';st.textContent=css;document.head.appendChild(st);

function ensureTabsToggle(){
 if($('jrsTabsToggle')||!$('tabs'))return;
 var nav=document.querySelector('#geoHeader nav');if(!nav)return;
 var b=document.createElement('button');b.id='jrsTabsToggle';b.type='button';b.className='gh-themeBtn';
 b.title='大・中・小タブの帯を畳んで地図を大きくする／戻す';
 function label(){var c=document.body.classList.contains('jrs-tabs-closed');b.textContent=c?'タブを開く ▾':'タブを畳む ▴';b.setAttribute('aria-expanded',String(!c));}
 b.addEventListener('click',function(){document.body.classList.toggle('jrs-tabs-closed');label();setTimeout(resizeMap,60);});
 var mb=$('jrsHeadMenuBody');(mb||nav).appendChild(b);label();
}
function unifyVersion(){
 var v=document.querySelector('#geoHeader .gh-ver');
 if(v&&v.textContent!==VER){v.textContent=VER;v.title='JRS 版番号（適用確認の目印）';}
 document.querySelectorAll('#ctlPanelBody span, #legend span, #bar span').forEach(function(s){
   if(/v12\d\d[a-z]\d/.test(s.textContent)&&s.children.length===0&&s.textContent.indexOf('JRS.ver')<0)s.style.display='none';
 });
 var mv=document.querySelector('.geoMobileMapVer');if(mv&&mv.textContent!==VER)mv.textContent=VER;
 ['regionVer','eduVer'].forEach(function(id){var e=$(id);if(e)e.style.display='none';});
}
function ensureDetail(){
 var body=$('ctlPanelBody');if(!body)return;
 var wrap=$('jrsDetailWrap');
 if(!wrap){
  wrap=document.createElement('div');wrap.id='jrsDetailWrap';
  wrap.innerHTML='<button id="jrsDetailBtn" type="button" aria-expanded="false">詳細設定 ▸</button><div id="jrsDetailBody" hidden></div>';
  body.appendChild(wrap);
  $('jrsDetailBtn').addEventListener('click',function(){var d=$('jrsDetailBody');var o=d.hidden;d.hidden=!o;this.textContent='詳細設定 '+(o?'▾':'▸');this.setAttribute('aria-expanded',String(o));});
 }
 var dest=$('jrsDetailBody');
 ['unitSel','valSel'].forEach(function(id){var el=$(id);if(!el)return;var h=el.closest('span')||el;if(h.parentNode!==dest)dest.appendChild(h);});
 ['geoTileSel','dtagBar'].forEach(function(id){var el=$(id);if(el&&el.parentNode!==dest)dest.appendChild(el);});
 var sm=$('schemeMetric');if(sm){var h=sm.closest('span');if(h&&h.parentNode!==dest)dest.appendChild(h);}
 var dsrow=document.querySelector('.r26-dsrow');
 if(dsrow){
  var lab=dsrow.querySelector('.ctlLabel');
  if(lab&&lab.textContent!=='追加データ')lab.textContent='追加データ';
  var dsel=dsrow.querySelector('select');
  if(dsel)dsel.setAttribute('aria-label','追加データ（この小タブの別データ）');
  if(dsrow.parentNode!==dest)dest.appendChild(dsrow);
 }
 /* 常時表示はデータ・指標・地図/グラフのみ。その他の操作は詳細設定へ（ID・イベントは保持） */
 var keepIds={ds:1,metric:1,yearSel:1,eduExtraDs:1,eduExtraMetric:1,limGroup:1,limTable:1,docsBtn:1,ctlGraph:1,legend:1,msg:1,ctlFocus:1,ctlScheme:1,jrsDetailWrap:1,geoMetricExplain:1};
 ['unitSel','valSel','geoTileSel','dtagBar','schemeMetric','covT','yearOn','yearSlider','showLines','showRivers','showLakes','showShade','showBasins','showTerrainWater','showDid','metroYear','desig','haz','fac','covR','showDistricts','connRail','connBus'].forEach(function(id){
  var el=$(id);if(!el)return;var h=el.closest('span,label,div.ctl')||el;
  if(h!==body&&h.parentNode!==dest&&!h.querySelector('#ds,#metric,#yearSel'))dest.appendChild(h);
 });
 Array.prototype.slice.call(body.children).forEach(function(ch){
  if(ch===wrap||ch.id==='legend'||ch.id==='msg'||ch.id==='ctlFocus'||ch.id==='ctlScheme'||ch.id==='geoMetricExplain')return;
  if(ch.querySelector&&ch.querySelector('#ds,#metric,#yearSel,#eduExtraDs,#eduExtraMetric,#limGroup,#limTable,#docsBtn,#ctlGraph,.viewBtn,select[id$="Metric"],select[id$="metric"]'))return;
  if(ch.querySelector&&ch.querySelector('select,input[type="checkbox"],input[type="range"]'))dest.appendChild(ch);
 });
 var vs=$('valSel');
 if(vs&&!$('jrsValNote')){
  var note=document.createElement('span');note.id='jrsValNote';
  note.textContent='原数値＝「不詳」を不詳のまま数えた公表値。不詳補完値＝不詳を配分・調整して合計と内訳がそろうようにした値で、直接数えた値ではありません。';
  (vs.closest('span')||vs).appendChild(note);
 }
 var lg=$('legend'),fc=$('ctlFocus'),cs=$('ctlScheme'),msg=$('msg');
 if(cs&&fc&&fc.parentNode===cs.parentNode&&cs.nextSibling!==fc)cs.parentNode.insertBefore(fc,cs.nextSibling);
 if(lg&&fc&&lg.parentNode===fc.parentNode&&fc.nextSibling!==lg)fc.parentNode.insertBefore(lg,fc.nextSibling);
 if(msg&&lg&&msg.parentNode===lg.parentNode&&lg.nextSibling!==msg)lg.parentNode.insertBefore(msg,lg.nextSibling);
}
function ensureInfo(){
 var docs=$('docsBtn');if(!docs)return;
 /* 説明入口は「この指標」1つに。こちらは出典一覧への入口として名前を分ける */
 if(docs.textContent!=='データについて（出典一覧）')docs.textContent='データについて（出典一覧）';
 var metric=$('metric');
 if(metric&&docs.parentNode!==metric.parentNode)metric.parentNode.appendChild(docs);
}

function ensureTabNav(){
 if(!isMap)return;
 var sub=$('subtabs');if(!sub)return;
 var mid=$('midtabs');
 var midLinks=mid?Array.prototype.slice.call(mid.querySelectorAll('a')):[];
 var subLinks=Array.prototype.slice.call(sub.querySelectorAll('a')).filter(function(a){
  var v=a.dataset.view||a.dataset.blview||'';
  return v!=='map'&&v!=='graph'&&v!=='table'&&a.textContent.trim()!=='';
 });
 if(midLinks.length<2&&subLinks.length<12)return;
 var nav=$('jrsTabNav');
 if(!nav){
  nav=document.createElement('nav');nav.id='jrsTabNav';nav.setAttribute('aria-label','中タブ・小タブの選択');
  sub.parentNode.insertBefore(nav,sub);
 }
 if(midLinks.length>=2){
  document.body.classList.add('jrs-mid-dropdown');
  var sel=$('jrsMidSel');
  if(!sel){
   var lab=document.createElement('label');lab.textContent='分類 ';lab.htmlFor='jrsMidSel';
   sel=document.createElement('select');sel.id='jrsMidSel';sel.setAttribute('aria-label','中タブ（分類）を選ぶ');
   lab.appendChild(sel);nav.appendChild(lab);
   sel.addEventListener('change',function(){
    var links=Array.prototype.slice.call(document.querySelectorAll('#midtabs a'));
    var a=links[Number(sel.value)];if(a)a.click();
   });
  }
  var sig=midLinks.map(function(a){return a.textContent.trim();}).join('|');
  if(sel.dataset.sig!==sig){
   sel.dataset.sig=sig;sel.innerHTML='';
   midLinks.forEach(function(a,i){var o=document.createElement('option');o.value=i;o.textContent=a.textContent.trim();sel.appendChild(o);});
  }
  var active=midLinks.findIndex(function(a){return a.classList.contains('active');});
  if(active>=0&&document.activeElement!==sel)sel.value=String(active);
 }
 if(subLinks.length>=12){
  var inp=$('jrsSubSearch');
  if(!inp){
   var lab2=document.createElement('label');lab2.textContent='小タブ検索 ';lab2.htmlFor='jrsSubSearch';
   inp=document.createElement('input');inp.id='jrsSubSearch';inp.type='search';
   inp.placeholder='名前を入力して選ぶ（'+subLinks.length+'件）';
   inp.setAttribute('list','jrsSubList');inp.setAttribute('aria-label','小タブを名前で検索');
   var dl=document.createElement('datalist');dl.id='jrsSubList';
   lab2.appendChild(inp);nav.appendChild(lab2);nav.appendChild(dl);
   inp.addEventListener('change',function(){
    var q=inp.value.trim();if(!q)return;
    var links=Array.prototype.slice.call(document.querySelectorAll('#subtabs a'));
    var hit=links.filter(function(a){return (a.dataset.jrsLabel||a.textContent.trim())===q;})[0]
      ||links.filter(function(a){return a.textContent.trim()===q;})[0];
    if(hit)hit.click();
   });
  }
  var seen={},labels=subLinks.map(function(a){
   var t=a.textContent.trim();var v=a.dataset.view||a.dataset.blview||a.getAttribute('href')||'';
   var label=seen[t]?t+'（'+v+'）':t;seen[t]=1;a.dataset.jrsLabel=label;return label;
  });
  var sig2=labels.join('|');
  var dl2=$('jrsSubList');
  if(dl2&&dl2.dataset.sig!==sig2){
   dl2.dataset.sig=sig2;dl2.innerHTML='';
   labels.forEach(function(t){var o=document.createElement('option');o.value=t;dl2.appendChild(o);});
   inp.placeholder='名前を入力して選ぶ（'+labels.length+'件）';
  }
 }
}
function menuWrap(id,btnId,label,top){
 var main=$('main');if(!main)return null;
 var wrap=$(id);
 if(!wrap){
  wrap=document.createElement('div');wrap.id=id;
  wrap.innerHTML='<button id="'+btnId+'" type="button" aria-expanded="false" aria-haspopup="true">'+label+'</button><div id="'+id.replace('Wrap','Menu')+'" hidden></div>';
  main.appendChild(wrap);
  $(btnId).addEventListener('click',function(){var m=$(id.replace('Wrap','Menu'));var o=m.hidden;m.hidden=!o;this.setAttribute('aria-expanded',String(o));});
  document.addEventListener('click',function(ev){if(!wrap.contains(ev.target))$(id.replace('Wrap','Menu')).hidden=true;});
 }
 return $(id.replace('Wrap','Menu'));
}
function ensureShare(){
 var menu=menuWrap('jrsShareWrap','jrsShareBtn','共有 ⋯');if(!menu)return;
 ['gfSaveImg','gfShareImg'].forEach(function(id){var el=$(id);if(el&&el.parentNode!==menu)menu.appendChild(el);});
}
function ensureLayer(){
 var ids=['showRivers','showLakes','showShade','showBasins','showTerrainWater','showDid','showLines'];
 var found=ids.map(function(id){return $(id);}).filter(Boolean);
 if(!found.length)return;
 var menu=menuWrap('jrsLayerWrap','jrsLayerBtn','レイヤー');if(!menu)return;
 found.forEach(function(el){var h=el.closest('label')||el;if(h.parentNode!==menu)menu.appendChild(h);});
}
function ensureSchemeFold(){
 if(page!=='region_map.html')return;
 var picker=document.querySelector('.geoSchemePicker');if(!picker||picker.dataset.jrsFold)return;
 var old=$('jrsSchemeFold');var wasOpen=old?old.open:true;if(old&&!old.contains(picker))old.remove();
 picker.dataset.jrsFold='1';
 var det=document.createElement('details');det.id='jrsSchemeFold';det.open=wasOpen;
 var sum=document.createElement('summary');
 function label(){var s=$('scheme');var t=s&&s.selectedOptions&&s.selectedOptions[0]?s.selectedOptions[0].textContent:'';sum.textContent='方式を選ぶ（現在：'+t+'）';}
 label();var s=$('scheme');if(s)s.addEventListener('change',label);
 picker.parentNode.insertBefore(det,picker);det.appendChild(sum);det.appendChild(picker);
}
function watchPanel(){
 var panel=$('panel');if(!panel||panel.dataset.jrsWatch)return;
 panel.dataset.jrsWatch='1';
 function sync(){
  if(!isPC())return;
  var has=!!panel.querySelector('h2');
  var was=document.body.classList.contains('jrs-panel-open');
  document.body.classList.toggle('jrs-panel-open',has);
  if(has&&!$('jrsPanelClose')){
   var b=document.createElement('button');b.id='jrsPanelClose';b.type='button';b.textContent='閉じる ×';
   b.title='右パネルを閉じて地図を広げる';
   b.addEventListener('click',function(){document.body.classList.remove('jrs-panel-open');setTimeout(resizeMap,60);});
   panel.insertBefore(b,panel.firstChild);
  }
  if(was!==has)setTimeout(resizeMap,60);
 }
 new MutationObserver(sync).observe(panel,{childList:true});sync();
}
function foldEl(el,summary,id){
 if(!el||el.dataset.jrsFold)return;
 el.dataset.jrsFold='1';
 var det=document.createElement('details');if(id)det.id=id;
 var sum=document.createElement('summary');sum.textContent=summary;
 el.parentNode.insertBefore(det,el);det.appendChild(sum);det.appendChild(el);
}
function stage3(){
 if(page==='compare.html'){
  foldEl($('catalogNote'),'ⓘ このページの説明','jrsCompareInfo');
  foldEl($('controls'),'条件を選ぶ（自治体・指標）','jrsCompareCtl');
 }
 if(page==='index.html'){
  var fb=$('geoFocusBar');if(fb)fb.style.display='none';
  var s=document.createElement('style');s.textContent='html,body{overflow-x:clip!important;max-width:100%}#geoHeader{max-width:100vw;box-sizing:border-box}';
  if(!$('jrsIndexFix')){s.id='jrsIndexFix';document.head.appendChild(s);}
 }
 if(page==='ai.html'){
  var fd=$('formDetails');if(fd)fd.open=false;
  document.querySelectorAll('.version').forEach(function(e){e.style.display='none';});
 }
}
function stage4(){
 /* ページ固有の旧版表示を精密に除去（履歴・告知・機能説明は残す） */
 var hideSel={ 'flows.html':'h1 .badge','changelog.html':'.wrap > .version','karte.html':'.topbar .version','coverage.html':'p.note .ver','ai.html':'.version' }[page];
 if(hideSel)document.querySelectorAll(hideSel).forEach(function(e){e.style.display='none';});
 if(page==='mesh.html'){var v=document.querySelector('header .ver');if(v&&v.dataset.jrsDone!=='1'){v.dataset.jrsDone='1';v.textContent='500m・250m切り替え対応／都道府県単位で遅延読み込み';}}
 if(page==='learn.html'){var d=document.querySelector('p.draft');if(d&&d.dataset.jrsDone!=='1'){d.dataset.jrsDone='1';d.textContent=d.textContent.replace(/（learn v[^）]*）/,'');}}
 if(page==='search.html'){document.querySelectorAll('p.note span[style]').forEach(function(e){if(/search v/.test(e.textContent))e.style.display='none';});}
 if(page==='flows.html'){document.querySelectorAll('.def').forEach(function(el){foldEl(el,'根拠・定義');});}
 /* 共通フッター（出典一覧／更新履歴／版） */
 if(!isMap&&!$('jrsFooter')){
  var f=document.createElement('footer');f.id='jrsFooter';
  f.innerHTML='<nav><a href="sources.html">出典一覧</a> <a href="changelog.html">更新履歴</a> <a href="learn.html">学ぶ</a> <span class="jrsFooterVer">'+VER+'</span></nav>';
  f.style.cssText='padding:14px 16px;font-size:12px;opacity:.85;display:flex;gap:14px;flex-wrap:wrap';
  if(page==='karte.html')f.className='noprint';
  document.body.appendChild(f);
 }
}
function ensureHeaderMenu(){
 /* 152: 上部は ホーム・比較・AI・カルテ・学ぶ・収録状況・更新履歴・メニュー・表示設定 のみ。
    自分の地域・お気に入り・自治体を探す・分野・地域・タブ畳み・誤り報告はメニュー内へ移し、
    機能は失わない（分野14件と地域は大タブからも辿れる。自治体を探すは検索欄でも代替可）。 */
 var nav=document.querySelector('#geoHeader nav');if(!nav)return;
 var det=$('jrsHeadMenu');
 if(!det){
  det=document.createElement('details');det.id='jrsHeadMenu';
  det.innerHTML='<summary>メニュー</summary><div id="jrsHeadMenuBody"></div>';
  var disp=$('jrsDispSet');
  if(disp&&disp.parentNode===nav)nav.insertBefore(det,disp);else nav.appendChild(det);
  document.addEventListener('click',function(ev){
   if(det.open&&!det.contains(ev.target))det.open=false;});
 }
 var body=$('jrsHeadMenuBody');
 var items=[
  nav.querySelector('a[href="area.html"]'),
  $('geoFavBtn'),$('muniSearchBtn'),$('ghThemeBtn'),
  nav.querySelector('a[href="region_map.html"]'),
  $('jrsTabsToggle'),$('ghReportBtn')
 ];
 /* 既にメニュー内にあるものも含め、決めた順に並べ直す（同じ順なら触らない） */
 var want=items.filter(Boolean);
 var cur=Array.prototype.slice.call(body.children);
 var same=cur.length===want.length&&cur.every(function(el,i){return el===want[i];});
 if(!same)want.forEach(function(el){body.appendChild(el);});
}
function ensureThemeBtn(){
 /* ui_common.js が無いページでも表示設定（黒⇔白）を使えるようにする。
    ui_common 側は既存 #themeBtn があれば作らないため二重にならない。 */
 if($('themeBtn'))return;
 var btn=document.createElement('button');
 btn.id='themeBtn';btn.type='button';
 btn.title='ページ全体の配色を黒⇔白で切り替える';
 function label(){btn.textContent=document.documentElement.getAttribute('data-theme')==='light'?'黒背景':'白背景';}
 label();
 btn.addEventListener('click',function(){
  var t=document.documentElement.getAttribute('data-theme')==='light'?'dark':'light';
  if(t==='light')document.documentElement.setAttribute('data-theme','light');
  else document.documentElement.removeAttribute('data-theme');
  try{localStorage.setItem('geo_theme',t);}catch(e){}
  label();
  if(window.__geoOnTheme)window.__geoOnTheme(t);
 });
 document.body.appendChild(btn);
}
function ensureHeaderStore(){
 /* 白背景・傾きを表示設定へ格納（PC・スマホ共通）。
    遅れて生成される部品もあるため organize のたびに確認する。 */
 var nav=document.querySelector('#geoHeader nav');if(!nav)return;
 ensureThemeBtn();
 var th=$('themeBtn'),ti=$('tiltCtl');
 if(th||ti){
  var det=$('jrsDispSet');
  if(!det){
   det=document.createElement('details');det.id='jrsDispSet';
   det.innerHTML='<summary>表示設定</summary><div id="jrsDispBody"></div>';
   nav.appendChild(det);
   document.addEventListener('click',function(ev){
    if(det.open&&!det.contains(ev.target))det.open=false;});
  }
  var db=$('jrsDispBody');
  [th,ti].forEach(function(el){if(el&&el.parentNode!==db)db.appendChild(el);});
 }
 /* 空になった操作行は場所を取らない */
 document.querySelectorAll('.geoBarCtl').forEach(function(w){
  var vis=[].some.call(w.children,function(c){return getComputedStyle(c).display!=='none';});
  w.style.display=vis?'':'none';
 });
}
function ensureHeaderOrder(){
 /* 上部の並びを固定する: ホーム・比較・AI・カルテ・学ぶ・収録状況・更新履歴・メニュー・表示設定 */
 var nav=document.querySelector('#geoHeader nav');if(!nav)return;
 var want=[];
 ['index.html','compare.html','ai.html','karte.html','learn.html','coverage.html','changelog.html']
  .forEach(function(h){var a=nav.querySelector('a[href="'+h+'"]:not([data-gh-menu])');if(a)want.push(a);});
 [$('jrsHeadMenu'),$('jrsDispSet')].forEach(function(el){if(el&&el.parentNode===nav)want.push(el);});
 var cur=Array.prototype.slice.call(nav.children);
 var same=cur.length===want.length&&cur.every(function(el,i){return el===want[i];});
 if(!same&&want.length)want.forEach(function(el){nav.appendChild(el);});
}
var scrolledActive=false;
function scrollActiveTab(){
 if(scrolledActive||!isPC())return;scrolledActive=true;
 ['tabs','midtabs','subtabs'].forEach(function(id){
  var row=$(id);if(!row)return;
  var a=row.querySelector('a.active');if(!a)return;
  if(row.scrollWidth>row.clientWidth+2)
   row.scrollLeft=Math.max(0,a.offsetLeft-(row.clientWidth-a.offsetWidth)/2);
 });
}
function organize(){
 unifyVersion();stage3();stage4();ensureHeaderStore();ensureHeaderMenu();ensureHeaderOrder();
 document.body.classList.toggle('jrs-compact',isPC());
 document.body.classList.add('jrs-p-'+page.replace('.html','').replace(/_/g,'-'));
 if(!isMap)return;
 if(!isPC()){document.body.classList.remove('jrs-ui');ensureTabNav();ensureInfo();return;}
 document.body.classList.add('jrs-ui');scrollActiveTab();
 var fb=$('geoFocusBar'),mn=$('main');if(fb&&mn&&fb.parentNode!==mn)mn.appendChild(fb);
 ensureTabsToggle();ensureHeaderMenu();ensureHeaderOrder();ensureTabNav();ensureDetail();ensureInfo();ensureShare();ensureLayer();ensureSchemeFold();watchPanel();
 if(window.__jrsUiTidyPage)try{window.__jrsUiTidyPage({page:page,menuWrap:menuWrap,$:$});}catch(e){}
}
var timer=null;
function schedule(){clearTimeout(timer);timer=setTimeout(organize,120);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',organize);else organize();
new MutationObserver(schedule).observe(document.body,{childList:true,subtree:false});
window.addEventListener('resize',schedule);
setTimeout(organize,800);setTimeout(organize,2500);setInterval(organize,2000);
})();

/* ===== Gemini60項目対応 (2026-12-29, JRS.ver.139) =====
   信頼性フッター（非公式・免責・出典/収録状況/更新履歴への導線・
   外部送信ゼロ明記）、引用テキストコピー、比較可能性ガード注記、
   印刷・フォーカス可視化・動き低減。データ・計算は変更しない。 */
(function(){
'use strict';
if(window.__jrsG60) return; window.__jrsG60=1;
var page=(location.pathname.split('/').pop()||'index.html').toLowerCase();
var VER='JRS.ver.162';
var css=''
+'#jrsTrust{padding:3px 10px;font-size:11.5px;line-height:1.5;opacity:.92;border-top:1px solid rgba(128,150,180,.35);margin-top:6px}'
+'#jrsTrust{display:flex;align-items:center;gap:12px;flex-wrap:nowrap;overflow-x:auto;white-space:nowrap;box-sizing:border-box;max-width:100%}'
+'#jrsTrust details{display:inline-block;position:relative}#jrsTrust summary{cursor:pointer;text-decoration:underline}'
+'#jrsTrust details>div{position:absolute;right:0;bottom:calc(100% + 8px);width:min(640px,92vw);white-space:normal;background:#101c30;color:#e8eef7;border:1px solid #35507a;border-radius:8px;padding:10px 12px;box-shadow:0 8px 24px rgba(0,0,0,.45);z-index:10005}'
+'html[data-theme="light"] #jrsTrust details>div{background:#fff;color:#16263f;border-color:#b9c9de}'
+'#jrsTrust nav{display:flex;gap:12px;flex-wrap:nowrap;align-items:center;margin:0}'
+'#jrsTrust a{color:inherit;text-decoration:underline}'
+'#jrsCiteBtn{min-height:28px;padding:4px 12px;border-radius:8px;cursor:pointer;font-family:inherit;font-size:12.5px;background:transparent;color:inherit;border:1px solid rgba(128,150,180,.6)}'
+':focus-visible{outline:3px solid #f2b705;outline-offset:2px}'
+'@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}'
+'table td,table th{font-variant-numeric:tabular-nums}'
+'#jrsGuardNote{font-size:12px;line-height:1.6;padding:8px 12px;margin:8px 0;border:1px solid rgba(242,183,5,.55);border-radius:8px}'
+'@media print{#geoHeader,#tabs,#midtabs,#subtabs,#jrsShareWrap,#jrsLayerWrap,#jrsTabsToggle,#geoFavPanel,#muniSearchPanel,button{display:none!important}body{background:#fff!important;color:#000!important}#jrsTrust{opacity:1}table{page-break-inside:auto}tr{page-break-inside:avoid}}';
var st=document.createElement('style');st.id='jrsG60Style';st.textContent=css;document.head.appendChild(st);
function citationText(){
 var t=(document.title||'JRS').replace(/\s+/g,' ').trim();
 // 引用日は固定日付にせず、コピーした日の日本時間の日付を入れる
 var d;
 try{d=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
 catch(e){var n=new Date(Date.now()+9*3600*1000);d=n.toISOString().slice(0,10);}
 return 'JRS（Japanese Regional Statistics）「'+t+'」'+location.href
  +'（'+d+'閲覧、'+VER+'）。数値の出典・定義・時点・分母は各指標の「この指標」と出典一覧（sources.html）を参照。欠測・秘匿・対象外は0ではありません。';
}
function ensureTrust(){
 if(document.getElementById('jrsTrust'))return;
 var f=document.createElement('footer');f.id='jrsTrust';
 f.innerHTML='<nav><a href="sources.html">出典・利用条件・免責</a>'
  +'<a href="coverage.html">データ収録状況・欠測一覧</a>'
  +'<a href="changelog.html">更新履歴</a>'
  +'<a href="learn.html">学ぶ（用語・読み方）</a>'
  +'<button id="jrsCiteBtn" type="button">引用テキストをコピー</button>'
  +'<span id="jrsCiteMsg" aria-live="polite"></span></nav>'
  +'<details><summary>利用条件</summary><div>JRSは公的機関の公式サービスではなく、個人が運営する独立系の地域統計サイトです。'
  +'数値は原典を加工・集計したもので、正確性は原典と各指標の注記でご確認ください。'
  +'欠測・秘匿・対象外は0で埋めていません。調査年・定義が異なる指標同士の比較には注意が必要です。'
  +'誤りを見つけたらヘッダーのメニュー「誤り報告」から報告文を作成できます。'
  +'お気に入り・現在地などの処理はこの端末の中だけで行い、外部へ送信しません（アクセス解析も行っていません）。</div></details>';
 document.body.appendChild(f);
 document.getElementById('jrsCiteBtn').addEventListener('click',function(){
  var msg=document.getElementById('jrsCiteMsg');var txt=citationText();
  function done(){msg.textContent='コピーしました';}
  if(navigator.clipboard&&navigator.clipboard.writeText){
   navigator.clipboard.writeText(txt).then(done,function(){msg.textContent=txt;});
  }else{msg.textContent=txt;}
 });
}
function ensureGuard(){
 if(page!=='compare.html'&&page!=='karte.html')return;
 if(document.getElementById('jrsGuardNote'))return;
 var anchor=document.querySelector('h1');if(!anchor)return;
 var d=document.createElement('div');d.id='jrsGuardNote';
 d.textContent='読み方の注意：相関は因果関係を示しません。調査年・定義（産業分類や会計基準の改定など）が異なる指標同士は単純比較できません。人口の少ない自治体では比率が極端な値になりやすいため、実数と母数（n）もあわせて確認してください。順位・偏差値は欠測・秘匿・対象外を除いた母数で計算しています。';
 anchor.parentNode.insertBefore(d,anchor.nextSibling);
}
function run(){ensureTrust();ensureGuard();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
setTimeout(run,900);
})();
