/* JRS 共通出力部品 (2026-12-30, JRS.ver.143)
   L出力強化：CSV・JSON・画像・引用文で、出典・時点・定義・分母を一緒に持ち出す。
   外部送信はしない（端末内での保存・コピーのみ）。 */
(function(){
'use strict';
if(window.JRSExport)return;
function todayJST(){
 try{return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
 catch(e){return new Date(Date.now()+9*3600*1000).toISOString().slice(0,10);}
}
function version(){
 var el=document.querySelector('.version');
 var m=el&&el.textContent.match(/JRS\.ver\.\d+/);
 return m?m[0]:'JRS.ver.143';
}
function citation(title,extra){
 var t=String(title||document.title||'JRS').replace(/\s+/g,' ').trim();
 var lines=['JRS（Japanese Regional Statistics）「'+t+'」'+location.href
  +'（'+todayJST()+'閲覧、'+version()+'）。'];
 (extra||[]).forEach(function(x){if(x)lines.push(String(x));});
 lines.push('数値の出典・時点・定義・分母は、出力ファイル内の各指標の欄と出典一覧（sources.html）を参照。欠測・秘匿・対象外は0ではありません。');
 return lines.join('\n');
}
function metaHeader(title,extra){
 return citation(title,extra).split('\n').map(function(x){return '# '+x;}).join('\n')+'\n';
}
function download(name,text,type){
 var a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([text],{type:type||'text/plain;charset=utf-8'}));
 a.download=name;a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},4000);
}
function downloadBlob(name,blob){
 var a=document.createElement('a');
 a.href=URL.createObjectURL(blob);a.download=name;a.click();
 setTimeout(function(){URL.revokeObjectURL(a.href);},4000);
}
function copyText(text,msgEl){
 function done(){if(msgEl)msgEl.textContent='引用文をコピーしました';}
 function fail(){if(msgEl)msgEl.textContent=text;
  else if(window.prompt)window.prompt('この引用文をコピーしてください',text);}
 if(navigator.clipboard&&navigator.clipboard.writeText){
  navigator.clipboard.writeText(text).then(done,fail);
 }else fail();
}
function wrapText(ctx,text,maxW){
 var out=[];
 String(text||'').split('\n').forEach(function(para){
  var line='';
  for(var i=0;i<para.length;i++){
   var ch=para[i];
   if(ctx.measureText(line+ch).width>maxW&&line){out.push(line);line=ch;}
   else line+=ch;
  }
  out.push(line);
 });
 return out;
}
/* 画像の下に題名・出典・引用文を焼き込んでPNG保存する。
   draw(ctx,w,h) は上の画像領域（高さh）へ描く関数。 */
function savePngWithCaption(filename,width,imgH,draw,captionLines){
 var scale=2,pad=18;
 var measure=document.createElement('canvas').getContext('2d');
 measure.font='13px sans-serif';
 var lines=[];
 (captionLines||[]).forEach(function(x){
  wrapText(measure,String(x),width-pad*2).forEach(function(y){lines.push(y);});
 });
 var capH=lines.length?lines.length*19+pad*2:pad;
 var c=document.createElement('canvas');
 c.width=width*scale;c.height=(imgH+capH)*scale;
 var ctx=c.getContext('2d');ctx.scale(scale,scale);
 var light=document.documentElement.getAttribute('data-theme')==='light';
 ctx.fillStyle=light?'#ffffff':'#0e1a29';ctx.fillRect(0,0,width,imgH+capH);
 try{draw(ctx,width,imgH);}catch(e){}
 ctx.fillStyle=light?'#16324a':'#d7e5f2';
 ctx.font='13px sans-serif';ctx.textBaseline='top';
 lines.forEach(function(x,i){ctx.fillText(x,pad,imgH+pad+i*19);});
 if(c.toBlob)c.toBlob(function(b){if(b)downloadBlob(filename,b);},'image/png');
 else download(filename,c.toDataURL('image/png'),'image/png');
}
function svgImage(svgEl){
 return new Promise(function(resolve,reject){
  var clone=svgEl.cloneNode(true);
  var vb=(svgEl.getAttribute('viewBox')||'').split(/\s+/).map(Number);
  var w=vb.length===4?vb[2]:svgEl.clientWidth||600;
  var h=vb.length===4?vb[3]:svgEl.clientHeight||400;
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
  clone.setAttribute('width',w);clone.setAttribute('height',h);
  var light=document.documentElement.getAttribute('data-theme')==='light';
  clone.setAttribute('color',light?'#16324a':'#d7e5f2');
  clone.setAttribute('style','color:'+(light?'#16324a':'#d7e5f2')+';font-family:sans-serif');
  var url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],
   {type:'image/svg+xml;charset=utf-8'}));
  var img=new Image();
  img.onload=function(){resolve({img:img,w:w,h:h,url:url});};
  img.onerror=function(){URL.revokeObjectURL(url);reject(new Error('SVGを画像化できませんでした'));};
  img.src=url;
 });
}
/* SVG群（地図・グラフ）を縦に並べ、見出しと引用文付きでPNG保存 */
function saveSvgsPng(filename,items,captionLines){
 var jobs=items.filter(function(x){return x&&x.svg;}).map(function(x){
  return svgImage(x.svg).then(function(r){r.title=x.title||'';return r;});
 });
 if(!jobs.length)return Promise.reject(new Error('保存できる図がありません'));
 return Promise.all(jobs).then(function(rs){
  var width=760,pad=18,headH=24;
  var heights=rs.map(function(r){
   var w=Math.min(width-pad*2,r.w*1.6);
   return {w:w,h:r.h*w/r.w};
  });
  var imgH=heights.reduce(function(s,x){return s+x.h+headH+12;},pad);
  savePngWithCaption(filename,width,imgH,function(ctx){
   var y=pad,light=document.documentElement.getAttribute('data-theme')==='light';
   ctx.fillStyle=light?'#16324a':'#d7e5f2';ctx.font='bold 15px sans-serif';ctx.textBaseline='top';
   rs.forEach(function(r,i){
    ctx.fillText(r.title||'',pad,y);y+=headH;
    ctx.drawImage(r.img,pad,y,heights[i].w,heights[i].h);
    y+=heights[i].h+12;URL.revokeObjectURL(r.url);
   });
  },captionLines);
 });
}
/* Canvas（地図・グラフ）を引用文付きでPNG保存 */
function saveCanvasPng(filename,canvas,captionLines){
 if(!canvas||!canvas.width)return Promise.reject(new Error('保存できる図がありません'));
 var width=Math.min(1100,Math.max(640,canvas.clientWidth||canvas.width));
 var imgH=Math.round(width*(canvas.height/canvas.width));
 savePngWithCaption(filename,width,imgH,function(ctx,w,h){
  ctx.drawImage(canvas,0,0,w,h);
 },captionLines);
 return Promise.resolve();
}
window.JRSExport={
 todayJST:todayJST,version:version,citation:citation,metaHeader:metaHeader,
 download:download,downloadBlob:downloadBlob,copyText:copyText,
 saveSvgsPng:saveSvgsPng,saveCanvasPng:saveCanvasPng,
 savePngWithCaption:savePngWithCaption
};
})();
