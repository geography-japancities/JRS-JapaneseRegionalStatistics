// D群（県民計算・家計・物価・労働・生活系 詳細分類）アドオン
// economy.html 本体への組み込みは <script src="economy_d_addon.js"></script> の1行のみ。
// 既存小タブへ指標を追加する方式のため、新規小タブは作らない。
// 各タブの元データ読み込み後に economy_d_<tab>_data.js を遅延読み込みしてマージする。
(function(){
 var PATCH={
  kenmin:'economy_d_kenmin_data.js',
  municipal:'economy_d_municipal_data.js',
  resas:'economy_d_resas_data.js',
  kakei:'economy_d_kakei_data.js',
  cpi:'economy_d_cpi_data.js',
  roudou:'economy_d_roudou_data.js',
  seikatsu:'economy_d_seikatsu_data.js'
 };
 if(typeof TABS==='undefined'||typeof ensureData!=='function')return;
 var promises={};
 function mergePatch(tab,data,patch){
  if(!data||!patch||data._dMerged)return data;
  data._dMerged=1;
  var oldYears=data.years.slice();
  var years=oldYears.slice();
  (patch.years||[]).forEach(function(y){if(years.indexOf(y)<0)years.push(y);});
  years.sort(function(a,b){return a-b;});
  var oldIdx={},newIdx={};
  oldYears.forEach(function(y,i){oldIdx[y]=i;});
  years.forEach(function(y,i){newIdx[y]=i;});
  function remapEntity(e){
   if(!e)return e;
   var st=Array(years.length).fill(3);
   (e.st||[]).forEach(function(v,i){if(oldYears[i]!==undefined)st[newIdx[oldYears[i]]]=v;});
   e.st=st;
   e.f=e.f||{};
   Object.keys(e.f).forEach(function(f){
    var a=Array(years.length).fill(null),src=e.f[f]||[];
    src.forEach(function(v,i){if(oldYears[i]!==undefined)a[newIdx[oldYears[i]]]=v;});
    e.f[f]=a;
   });
   return e;
  }
  ['muni','cityAgg','pref'].forEach(function(store){
   data[store]=data[store]||{};
   Object.keys(data[store]).forEach(function(c){remapEntity(data[store][c]);});
  });
  if(data.national)remapEntity(data.national);
  data.years=years;
  data.yearMeta=data.yearMeta||{};
  if(patch.yearMeta)Object.keys(patch.yearMeta).forEach(function(y){
   var add=patch.yearMeta[y]||{},cur=data.yearMeta[y]||{};
   data.yearMeta[y]={
    survey:add.survey||cur.survey||'',
    date:add.date||cur.date,
    note:((cur.note||'')+(add.note?((cur.note?' ':'')+add.note):''))||undefined
   };
  });
  data.fields=data.fields||[];
  (patch.fields||[]).forEach(function(f){if(data.fields.indexOf(f)<0)data.fields.push(f);});
  var byKey={};
  data.metrics.forEach(function(m){byKey[m.key]=m;});
  (patch.metrics||[]).forEach(function(m){
   if(byKey[m.key]){
    if(m.replace){Object.keys(m).forEach(function(k){if(k!=='replace')byKey[m.key][k]=m[k];});}
   }else{
    var mm={};Object.keys(m).forEach(function(k){if(k!=='replace')mm[k]=m[k];});
    data.metrics.push(mm);byKey[mm.key]=mm;
    [mm.num,mm.den].forEach(function(f){if(f&&data.fields.indexOf(f)<0)data.fields.push(f);});
   }
  });
  function putEntity(store,code,src){
   var e;
   if(store==='national'){
    if(!data.national)data.national={name:src.name||'全国',pref:'00',st:Array(years.length).fill(3),f:{}};
    e=data.national;
   }else{
    data[store]=data[store]||{};
    if(!data[store][code]){
     data[store][code]={name:src.name||code,pref:src.pref||code.slice(0,2),
      st:Array(years.length).fill(3),f:{}};
    }
    e=data[store][code];
    if(src.name&&!e.name)e.name=src.name;
    if(src.pref&&!e.pref)e.pref=src.pref;
   }
   e.f=e.f||{};
   if(src.st)Object.keys(src.st).forEach(function(y){
    if(newIdx[y]!==undefined)e.st[newIdx[y]]=src.st[y];
   });
   if(src.f)Object.keys(src.f).forEach(function(f){
    if(!e.f[f])e.f[f]=Array(years.length).fill(null);
    var vals=src.f[f]||{};
    Object.keys(vals).forEach(function(y){
     if(newIdx[y]!==undefined)e.f[f][newIdx[y]]=vals[y];
    });
    if(data.fields.indexOf(f)<0)data.fields.push(f);
   });
  }
  ['muni','cityAgg','pref'].forEach(function(store){
   var srcs=(patch.entities||{})[store]||{};
   Object.keys(srcs).forEach(function(c){putEntity(store,c,srcs[c]);});
  });
  if(patch.entities&&patch.entities.national)putEntity('national','00',patch.entities.national);
  if(patch.mapNoteAppend&&data.mapNote&&data.mapNote.indexOf(patch.mapNoteAppend)<0){
   data.mapNote=data.mapNote+' '+patch.mapNoteAppend;
  }else if(patch.mapNoteAppend&&!data.mapNote)data.mapNote=patch.mapNoteAppend;
  if(patch.noDataNote)data.noDataNote=patch.noDataNote;
  if(patch.rankScope)data.rankScope=patch.rankScope;
  if(patch.prefStatus){
   data.prefStatus=data.prefStatus||{};
   Object.keys(patch.prefStatus).forEach(function(pc){data.prefStatus[pc]=patch.prefStatus[pc];});
  }
  if(patch.defaultYear&&typeof curYearIdx!=='undefined'&&curYearIdx===null){
   var di=years.indexOf(patch.defaultYear);
   if(di>=0)curYearIdx=di;
  }
  return data;
 }
 var origEnsure=ensureData;
 ensureData=function(tab){
  var p=origEnsure(tab);
  if(!PATCH[tab])return p;
  return p.then(function(data){
   if(data&&data._dMerged)return data;
   if(!promises[tab]){
    promises[tab]=loadScript(PATCH[tab]).then(function(){
     var all=window.ECONOMY_D_PATCHES||{};
     return mergePatch(tab,data,all[tab]);
    });
   }
   return promises[tab].then(function(){return data;});
  });
 };
 // 小さい方が優れているD群指標の色反転を追加
 if(window.GB&&typeof window.GB.invert==='function'&&!window.GB._dInvert){
  var origInvert=window.GB.invert;
  var re=/負債|住宅ローン|非消費支出|直接税|社会保険料|価格水準|小売価格|平均価格|症状|傷病|ストレス|こころの状態.*(悪い|点数)|睡眠.*不足|健診を受けなかった|手助けや見守り|日常生活に影響|有訴|通院|喫煙|毎日飲酒|エンゲル|食料費割合|完全失業率|物価地域差|消費者物価 前年比|家賃・地代を支払|育児にかかった費用/;
  window.GB.invert=function(label){return origInvert(label)||re.test(label||'');};
  window.GB._dInvert=1;
 }
 // RESAS都道府県パネル: 旧注記を差し替え、産業中分類表を都道府県にも表示
 if(typeof prefPanelHtml==='function'&&!window._dPrefPanel){
  var origPrefPanel=prefPanelHtml;
  prefPanelHtml=function(data,pc,yi){
   return Promise.resolve(origPrefPanel(data,pc,yi)).then(function(h){
    if(typeof curTab==='undefined'||curTab!=='resas')return h;
    h=h.replace('産業中分類別の内訳は市区町村のみ収録しています（都道府県は大分類別付加価値額まで）。',
      '産業中分類別（38分類）の付加価値額・移輸出入収支額・修正特化係数・影響力係数・感応度係数は都道府県単位でも収録しています（D群追加）。特化係数（通常版）は公表値から算出した2次データです。');
    var e=data.pref&&data.pref[pc];
    if(!e||!data.industries)return h;
    var get=function(prefix,i){
     var arr=e.f&&e.f[prefix+'_'+String(i+1).padStart(2,'0')];
     return arr?arr[yi]:null;
    };
    var rows=data.industries.map(function(name,i){
     return {name:name,av:get('ind_av',i),tb:get('ind_tb',i),ms:get('ind_ms',i),
      sd:get('ind_sd',i),inf:get('ind_inf',i),sen:get('ind_sen',i)};
    });
    if(rows.every(function(r){return r.av===null||r.av===undefined;}))return h;
    rows.sort(function(a,b){return (b.av==null?-Infinity:b.av)-(a.av==null?-Infinity:a.av);});
    var cell=function(v,dec){return (v===null||v===undefined)?'―':fmt(v,dec);};
    h+='<h3>産業中分類別（'+data.years[yi]+'年・付加価値額の多い順）</h3>'
     +'<div style="overflow-x:auto"><table><tr><td class="k">産業</td><td>付加価値額（億円）</td><td>移輸出入収支額（億円）</td><td>修正特化係数</td><td>特化係数（算出）</td><td>影響力係数</td><td>感応度係数</td></tr>'
     +rows.map(function(r){
       return '<tr><td class="k">'+escS(r.name)+'</td><td>'+cell(r.av,2)+'</td><td>'+cell(r.tb,2)
        +'</td><td>'+cell(r.ms,3)+'</td><td>'+cell(r.sd,3)+'</td><td>'+cell(r.inf,3)+'</td><td>'+cell(r.sen,3)+'</td></tr>';
      }).join('')
     +'</table></div><p class="note">付加価値額・移輸出入収支額・修正特化係数・影響力係数・感応度係数はRESAS公表値（1次データ）、特化係数（通常版）は公表値から算出した2次データ。'
     +escS(data.attribution||'')+'</p>';
    return h;
   });
  };
  window._dPrefPanel=1;
 }
 var drawer=document.getElementById('docsDrawer');
 if(drawer&&!document.getElementById('dGroupDocs')){
  var sec=document.createElement('div');sec.id='dGroupDocs';
  sec.innerHTML='<h3>経済計算・家計・物価・労働・生活 詳細分類（対象地域限定・D群）</h3><dl>'
   +'<dt>置き場所</dt><dd>D群は新規小タブを作らず、既存の「県民計算」「市町村民計算」「地域経済循環（RESAS）」「家計調査（調査市町村）」「物価（県庁所在市等）」「労働・賃金（都道府県）」「生活・健康（都道府県・21大都市）」各小タブへ分類詳細指標を追加した。対象範囲は指標ごとに異なり、凡例（地図左上の操作・凡例パネル）と各指標の定義欄に対象地域・年次・出典表を明記する。対象外・秘匿・非公表は0で埋めず無色＋「対象外／データなし」表示。</dd>'
   +'<dt>県民・市町村民計算</dt><dd>県民計算は内閣府付表「経済活動別県内総生産および要素所得（名目）」2011〜2023年度（47都道府県＋政令指定都市6市）から、活動別の雇用者報酬・営業余剰/混合所得・要素所得と労働分配率（2次）を追加。市町村民計算は岐阜県42市町村・岡山県27市町村（2011〜2023年度）、千葉市市民経済計算（2011〜2022年度、2023年度以降は推計終了）、神戸市区内GDP（平成23年基準の旧基準・別指標、2011〜2019年度）を追加した。山梨・奈良・鳥取・島根は原典Excelを取得できず灰色のまま。相模原・堺・北九州・熊本等の市民経済計算と東京23区等の区別計算は公式原典を確認できず未収録。各都道府県公表の基本勘定表群（制度部門別勘定等）は47県で形式が異なり一括取得経路がないため未収録（部分収録は県間比較を誤らせるため）。</dd>'
   +'<dt>RESAS</dt><dd>都道府県の産業中分類38×付加価値額・移輸出入収支額・修正特化係数・影響力係数・感応度係数（2010・2013・2015・2018・2020・2022年）を追加し、市区町村と同粒度にした。特化係数（通常版）は公表値から算出した2次データ。出典表記は既存RESAS注記と同じ。</dd>'
   +'<dt>家計調査</dt><dd>52市（県庁所在市・政令指定都市等、東京都区部含む）の品目分類（第4-1表）、貯蓄・負債現在高（貯蓄・負債編）、用途中分類・勤労者収入内訳・非消費支出内訳（第1-1表）、総世帯（第2・11・12表）を2020〜2025年で追加。品目は代表品目に絞り、3年平均ランキング相当は品目別支出の3年平均（2次）として用意した。単身世帯は詳細結果表に52市別表がないため収録していない。標本推計値で52市でも集計世帯数が小さく、品目別は特に標本誤差が大きい。</dd>'
   +'<dt>物価</dt><dd>消費者物価指数年平均第3表の中分類前年比（52市、2021〜2025年）、小売物価統計調査（動向編）の代表銘柄年平均価格（県庁所在市＋人口15万以上の市）、消費者物価地域差指数2020年分（47都道府県＋52市、10大費目）を追加。指数水準は各都市2020年=100で都市間水準比較はできず、前年比のみ比較可能。価格水準は銘柄・単位を指標名と定義欄に明記し、調査区分により対象市が品目ごとに異なる。</dd>'
   +'<dt>労働・賃金</dt><dd>労働力調査都道府県別モデル推計値の四半期平均は完全失業率のみを四半期別指標（2020年〜2026年7〜9月期）として追加し、年平均とは混ぜていない。就業者数等の四半期系列は年平均既収録と重なるため代表に限定した。賃金構造基本統計調査は都道府県×産業大分類、年齢階級、男女別、職種大分類、特掲職種、短時間労働者、新規学卒者、企業規模5〜9人の表を2020〜2025年で追加。企業規模10〜99人／100〜999人／1,000人以上の都道府県×産業クロスは都道府県別表では確認できなかった。秘匿セルは欠測で0ではない。</dd>'
   +'<dt>生活・健康</dt><dd>国民生活基礎調査の世帯票・健康票都道府県表群（47都道府県＋21大都市）から代表指標を追加し、詳細指標は2022・2025年の2年分（2019年は既収録9指標のみ）。有訴者率・通院者率の年齢5歳階級別率も追加したが、年齢調整率は標準人口の置き方で変わるため算出せず階級別率そのものを収録した。標本推計値で、割合は千人推計値等から算出する2次指標を含む（定義欄参照）。所得・貯蓄・介護は都道府県別公表がないため収録していない。</dd>'
   +'<dt>正確性</dt><dd>公表値はそのまま1次データ、比率・分配率・格差・3年平均等は定義を明記した2次データ。年代・基準の異なる値は時点・基準を明記し、黙って接続していない。既存家計調査の大費目で交際費内訳の同名項目に上書きされていた値は、分類コード階層で再抽出して是正した。</dd>'
   +'</dl>';
  drawer.appendChild(sec);
 }
 // ハッシュ直リンクでD群タブが初期表示されていた場合は、パッチ適用後に再描画する
 if(typeof curTab!=='undefined'&&PATCH[curTab]&&typeof draw==='function'){
  setTimeout(function(){try{draw();}catch(e){}},0);
 }
})();
