/* meshdata圧縮チャンク用デコーダ（2026-12-24）
   形式: 元のRHSリテラル(JSON互換テキスト)をraw DEFLATE(level9)圧縮し、
   RFC1924 base85で文字列化したもの。外部ライブラリ・CDN不使用、file://可。
   解凍はDEFLATE(RFC1951)仕様に基づく自前実装（9ビット表引き＋逐次復号）。 */
var __MESH_B85="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;<=>?@^_`{|}~";
var __MESH_B85REV=null;
function __meshB85Decode(s){
  if(!__MESH_B85REV){__MESH_B85REV=new Int16Array(128).fill(-1);
    for(var i=0;i<85;i++)__MESH_B85REV[__MESH_B85.charCodeAt(i)]=i;}
  var n=s.length,out=new Uint8Array((n/5)*4),o=0,rev=__MESH_B85REV;
  for(var i=0;i<n;i+=5){
    var v=rev[s.charCodeAt(i)];
    v=v*85+rev[s.charCodeAt(i+1)];
    v=v*85+rev[s.charCodeAt(i+2)];
    v=v*85+rev[s.charCodeAt(i+3)];
    v=v*85+rev[s.charCodeAt(i+4)];
    if(v<0)throw new Error("base85 decode error");
    out[o++]=(v>>>24)&255;out[o++]=(v>>>16)&255;out[o++]=(v>>>8)&255;out[o++]=v&255;
  }
  return out;
}
var __MESH_REV9=null;
function __meshInflate(src){
  var LENBASE=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
  var LENEXT=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
  var DISTBASE=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
  var DISTEXT=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  var CLENORDER=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
  if(!__MESH_REV9){__MESH_REV9=new Uint16Array(512);
    for(var r=0;r<512;r++){var x=r,y=0;for(var b=0;b<9;b++){y=(y<<1)|(x&1);x>>=1;}__MESH_REV9[r]=y;}}
  var pos=0,bitbuf=0,bitcnt=0,srclen=src.length;
  function refill(){
    while(bitcnt<15&&pos<srclen){bitbuf|=src[pos++]<<bitcnt;bitcnt+=8;}
  }
  function bits(n){
    refill();
    if(bitcnt<n)throw new Error("inflate: unexpected end");
    var v=bitbuf&((1<<n)-1);bitbuf>>>=n;bitcnt-=n;return v;
  }
  /* lengthsから、9ビット表引きテーブルと逐次復号用テーブルを作る。
     表引きエントリは (symbol<<4)|codeLength、未登録は0、9ビット超の符号は-1 */
  function build(lengths){
    var max=0,i;
    for(i=0;i<lengths.length;i++)if(lengths[i]>max)max=lengths[i];
    var blCount=new Array(max+1).fill(0);
    for(i=0;i<lengths.length;i++)if(lengths[i])blCount[lengths[i]]++;
    var nextCode=new Array(max+1).fill(0),code=0;
    for(i=1;i<=max;i++){code=(code+blCount[i-1])<<1;nextCode[i]=code;}
    var table={},fast=new Int32Array(512);
    for(i=0;i<lengths.length;i++){
      var len=lengths[i];
      if(!len)continue;
      var c=nextCode[len]++;
      table[(len<<16)|c]=i;
      if(len<=9){
        var base=c<<(9-len),span=1<<(9-len),entry=(i<<4)|len;
        for(var k=0;k<span;k++)fast[base+k]=entry;
      }else{
        fast[c>>(len-9)]=-1;
      }
    }
    return {table:table,fast:fast,max:max};
  }
  function decode(h){
    refill();
    var entry=h.fast[__MESH_REV9[bitbuf&511]];
    if(entry>0){
      var len=entry&15;
      if(bitcnt<len)throw new Error("inflate: unexpected end");
      bitbuf>>>=len;bitcnt-=len;
      return entry>>4;
    }
    var code=0;
    for(var l=1;l<=h.max;l++){
      code=(code<<1)|bits(1);
      var sym=h.table[(l<<16)|code];
      if(sym!==undefined)return sym;
    }
    throw new Error("inflate: bad huffman code");
  }
  var out=new Uint8Array(1<<20),olen=0;
  function ensure(extra){
    if(olen+extra<=out.length)return;
    var n=out.length;
    while(n<olen+extra)n*=2;
    var nb=new Uint8Array(n);nb.set(out.subarray(0,olen));out=nb;
  }
  var fixedLit=null,fixedDist=null;
  function fixedTables(){
    if(fixedLit)return;
    var lit=new Array(288),dist=new Array(32),i;
    for(i=0;i<144;i++)lit[i]=8;
    for(i=144;i<256;i++)lit[i]=9;
    for(i=256;i<280;i++)lit[i]=7;
    for(i=280;i<288;i++)lit[i]=8;
    for(i=0;i<32;i++)dist[i]=5;
    fixedLit=build(lit);fixedDist=build(dist);
  }
  var finalBlock=0;
  while(!finalBlock){
    finalBlock=bits(1);
    var type=bits(2);
    if(type===0){
      /* 先読みした分を巻き戻し、次のバイト境界へ合わせる */
      pos=Math.ceil((pos*8-bitcnt)/8);
      bitbuf=0;bitcnt=0;
      if(pos+4>srclen)throw new Error("inflate: stored block truncated");
      var slen=src[pos]|(src[pos+1]<<8);pos+=4;
      ensure(slen);
      out.set(src.subarray(pos,pos+slen),olen);olen+=slen;pos+=slen;
      continue;
    }
    var litH,distH;
    if(type===1){
      fixedTables();litH=fixedLit;distH=fixedDist;
    }else if(type===2){
      var hlit=bits(5)+257,hdist=bits(5)+1,hclen=bits(4)+4;
      var clen=new Array(19).fill(0);
      for(var i=0;i<hclen;i++)clen[CLENORDER[i]]=bits(3);
      var clenH=build(clen);
      var lengths=new Array(hlit+hdist).fill(0),idx=0;
      while(idx<lengths.length){
        var sym=decode(clenH);
        if(sym<16){lengths[idx++]=sym;}
        else if(sym===16){
          var rep=3+bits(2),prev=lengths[idx-1];
          while(rep--)lengths[idx++]=prev;
        }else if(sym===17){
          var rep17=3+bits(3);
          while(rep17--)lengths[idx++]=0;
        }else{
          var rep18=11+bits(7);
          while(rep18--)lengths[idx++]=0;
        }
      }
      litH=build(lengths.slice(0,hlit));
      distH=build(lengths.slice(hlit));
    }else{
      throw new Error("inflate: reserved block type");
    }
    for(;;){
      var s=decode(litH);
      if(s<256){
        ensure(1);out[olen++]=s;
      }else if(s===256){
        break;
      }else{
        var li=s-257;
        if(li>=29)throw new Error("inflate: bad length symbol");
        var length=LENBASE[li]+(LENEXT[li]?bits(LENEXT[li]):0);
        var ds=decode(distH);
        if(ds>=30)throw new Error("inflate: bad distance symbol");
        var dist=DISTBASE[ds]+(DISTEXT[ds]?bits(DISTEXT[ds]):0);
        if(dist>olen)throw new Error("inflate: distance too far");
        ensure(length);
        if(dist>=length){
          out.set(out.subarray(olen-dist,olen-dist+length),olen);olen+=length;
        }else{
          for(var k=0;k<length;k++){out[olen]=out[olen-dist];olen++;}
        }
      }
    }
  }
  return out.subarray(0,olen);
}
function __meshUnpack(s){
  var bytes=__meshInflate(__meshB85Decode(s));
  var text;
  if(typeof TextDecoder!=="undefined"){
    text=new TextDecoder("utf-8").decode(bytes);
  }else{
    var bin="",CH=32768;
    for(var i=0;i<bytes.length;i+=CH)
      bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+CH));
    text=decodeURIComponent(escape(bin));
  }
  return JSON.parse(text);
}
