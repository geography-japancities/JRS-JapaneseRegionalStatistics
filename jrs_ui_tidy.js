/* JRS UI整理 共通部品 (2026-12-29, JRS.ver.133)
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
var VER='JRS.ver.133';
var page=(location.pathname.split('/').pop()||'index.html').toLowerCase();
var MAP_PAGES=['census.html','economy.html','housing.html','finance.html','agriculture.html','medical.html','education.html','facility.html','tourism.html','traffic.html','environment.html','energy.html','terrain.html','landuse.html','disaster.html','landprice.html','region_map.html'];
var isMap=MAP_PAGES.indexOf(page)>=0;
function isPC(){return window.innerWidth>700;}
function $(id){return document.getElementById(id);}
function resizeMap(){try{var m=window.map;if(m){if(m.resize)m.resize();if(m.invalidateSize)m.invalidateSize();}}catch(e){}window.dispatchEvent(new Event('resize'));}

var css=''
/* 版表示はヘッダー1箇所のみ: 旧版表示の残骸（「版」ピル等）を全ページで消す */
+'#geoUiVer,.geoVer,.geoMobileMapVer,details.ver-fold{display:none!important}'
/* 下部固定ボタンはヘッダーへ格納。開くパネルはヘッダー直下に出す */
+'#geoFavPanel,#muniSearchPanel{top:54px!important;bottom:auto!important;z-index:10003!important}'
+'#geoHeader nav #geoFavBtn,#geoHeader nav #muniSearchBtn,#geoHeader nav #themeBtn{position:static!important;min-height:44px;padding:0 7px;border:none;background:none;box-shadow:none;border-radius:8px;color:inherit;font-size:13px;white-space:nowrap;cursor:pointer;font-family:inherit}'
+'#geoHeader nav #tiltCtl{display:inline-flex;align-items:center;gap:2px;font-size:12px;white-space:nowrap}'
+'#geoHeader nav #tiltCtl button{min-height:30px;padding:0 6px}'
+'#jrsFooter .jrsFooterVer{display:none}'
+'@media (max-width:700px){#jrsFooter .jrsFooterVer{display:inline}}'
+'@media (min-width:701px){'
/* ヘッダー: 全ページ共通で1行コンパクト化 */
+'body.jrs-compact #geoHeader{padding:2px 8px!important;gap:6px}'
+'body.jrs-compact #geoHeader .gh-search{max-width:420px}'
+'body.jrs-compact #geoHeader .gh-search input{min-height:30px!important;font-size:14px;padding:0 10px}'
+'body.jrs-compact #geoHeader nav a,body.jrs-compact #geoHeader .gh-themeBtn,body.jrs-compact #geoHeader .gh-logo{min-height:30px!important}'
+'body.jrs-compact #geoHeader nav a,body.jrs-compact #geoHeader .gh-themeBtn{padding:0 7px;font-size:13px}'
+'body.jrs-compact #geoHeader nav #geoFavBtn,body.jrs-compact #geoHeader nav #muniSearchBtn,body.jrs-compact #geoHeader nav #themeBtn{min-height:30px}'
+'body.jrs-compact #geoHeader .gh-logo img{width:22px;height:22px}'
+'body.jrs-compact #geoHeader .gh-brand b{font-size:15px}'
+'body.jrs-compact #geoHeader .gh-brand small{display:none}'
/* 大・中・小タブ: 折り返し2行をやめ横スクロール1行に（縦タブ時は対象外） */
+'body.jrs-compact:not(.geo-vtabs) #tabs,body.jrs-compact:not(.geo-vtabs) #subtabs{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;padding:2px 6px!important;gap:2px!important;scrollbar-width:none;min-height:0!important;height:auto!important}'
+'body.jrs-compact:not(.geo-vtabs) #tabs::-webkit-scrollbar,body.jrs-compact:not(.geo-vtabs) #subtabs::-webkit-scrollbar{display:none}'
+'body.jrs-compact:not(.geo-vtabs) #tabs a{flex:1 1 auto;min-width:max-content;min-height:26px!important;height:26px;padding:1px 5px!important;font-size:12.5px!important;line-height:1.25}'
+'body.jrs-compact:not(.geo-vtabs) #subtabs a{flex:1 1 auto;min-width:max-content;min-height:22px!important;height:22px;padding:1px 5px!important;font-size:12px!important;line-height:1.25}'
/* 中タブは地図ページのみ（learn/compareの#midtabsは別部品のため除外） */
+'body.jrs-ui:not(.geo-vtabs) #midtabs{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;padding:2px 6px!important;gap:2px!important;scrollbar-width:none;min-height:0!important;height:auto!important}'
+'body.jrs-ui:not(.geo-vtabs) #midtabs::-webkit-scrollbar{display:none}'
+'body.jrs-ui:not(.geo-vtabs) #midtabs a{flex:1 1 auto;min-width:max-content;min-height:24px!important;height:24px;padding:1px 5px!important;font-size:12.5px!important;line-height:1.25}'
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
+'#jrsPanelClose{float:right;margin:0 0 6px 8px}'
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
+'body.jrs-ui #ctlScheme{order:-2!important}'
+'}';
var st=document.createElement('style');st.id='jrsUiTidyStyle';st.textContent=css;document.head.appendChild(st);

function ensureTabsToggle(){
 if($('jrsTabsToggle')||!$('tabs'))return;
 var nav=document.querySelector('#geoHeader nav');if(!nav)return;
 var b=document.createElement('button');b.id='jrsTabsToggle';b.type='button';b.className='gh-themeBtn';
 b.title='大・中・小タブの帯を畳んで地図を大きくする／戻す';
 function label(){var c=document.body.classList.contains('jrs-tabs-closed');b.textContent=c?'タブを開く ▾':'タブを畳む ▴';b.setAttribute('aria-expanded',String(!c));}
 b.addEventListener('click',function(){document.body.classList.toggle('jrs-tabs-closed');label();setTimeout(resizeMap,60);});
 nav.appendChild(b);label();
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
}
function ensureInfo(){
 var docs=$('docsBtn');if(!docs)return;
 if(docs.textContent.indexOf('この指標')<0)docs.textContent='ⓘ この指標（出典・定義）';
 var metric=$('metric');
 if(metric&&docs.parentNode!==metric.parentNode)metric.parentNode.appendChild(docs);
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
 if(!$('jrsFooter')){
  var f=document.createElement('footer');f.id='jrsFooter';
  f.innerHTML='<nav><a href="sources.html">出典一覧</a> <a href="changelog.html">更新履歴</a> <a href="learn.html">学ぶ</a> <span class="jrsFooterVer">'+VER+'</span></nav>';
  f.style.cssText='padding:14px 16px;font-size:12px;opacity:.85;display:flex;gap:14px;flex-wrap:wrap';
  if(page==='karte.html')f.className='noprint';
  document.body.appendChild(f);
 }
}
function ensureHeaderStore(){
 /* 下部固定ボタン（お気に入り／自治体を探す）と白背景・傾きをヘッダーへ格納。
    遅れて生成される部品もあるため organize のたびに確認する。 */
 var nav=document.querySelector('#geoHeader nav');if(!nav)return;
 ['geoFavBtn','muniSearchBtn'].forEach(function(id){
  var el=$(id);if(el&&el.parentNode!==nav)nav.appendChild(el);
 });
 if(isPC()){
  ['themeBtn','tiltCtl'].forEach(function(id){
   var el=$(id);if(el&&el.parentNode!==nav)nav.appendChild(el);
  });
 }
 /* 空になった操作行は場所を取らない */
 document.querySelectorAll('.geoBarCtl').forEach(function(w){
  var vis=[].some.call(w.children,function(c){return getComputedStyle(c).display!=='none';});
  w.style.display=vis?'':'none';
 });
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
 unifyVersion();stage3();stage4();ensureHeaderStore();
 document.body.classList.toggle('jrs-compact',isPC());
 document.body.classList.add('jrs-p-'+page.replace('.html','').replace(/_/g,'-'));
 if(!isMap)return;
 if(!isPC()){document.body.classList.remove('jrs-ui');return;}
 document.body.classList.add('jrs-ui');scrollActiveTab();
 var fb=$('geoFocusBar'),mn=$('main');if(fb&&mn&&fb.parentNode!==mn)mn.appendChild(fb);
 ensureTabsToggle();ensureDetail();ensureInfo();ensureShare();ensureLayer();ensureSchemeFold();watchPanel();
 if(window.__jrsUiTidyPage)try{window.__jrsUiTidyPage({page:page,menuWrap:menuWrap,$:$});}catch(e){}
}
var timer=null;
function schedule(){clearTimeout(timer);timer=setTimeout(organize,120);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',organize);else organize();
new MutationObserver(schedule).observe(document.body,{childList:true,subtree:false});
window.addEventListener('resize',schedule);
setTimeout(organize,800);setTimeout(organize,2500);setInterval(organize,2000);
})();
