/* 本地导出。使用 ZIP Store + UTF-8，无需安装依赖。 */
(function(root){
'use strict';
const {names,canvas,modeLabels,copy,combined}=root.Series;
function name(i){return (i<3?['海报01','海报02','菜单'][i]:'图文0'+(i-2))+'_'+names[i].split(' · ').pop()}
const encoder=new TextEncoder();
const bytes=s=>encoder.encode(s);
function save(blob,title){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=title;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
const asSVG=xml=>new Blob([xml],{type:'image/svg+xml;charset=utf-8'});
const textBlob=t=>new Blob(['\ufeff'+t],{type:'text/plain;charset=utf-8'});
async function png(i,d){
 const src=URL.createObjectURL(asSVG(canvas(i,d))),img=new Image();
 try{
  await document.fonts.ready;img.src=src;await img.decode();
  const c=document.createElement('canvas');c.width=i<3?2400:1440;c.height=i<2?3394:i===2?3394:1920;
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0,c.width,c.height);
  return await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('浏览器未能生成图片，请改用 SVG。')),'image/png'));
 }finally{URL.revokeObjectURL(src)}
}
function printFile(i,d,bleed=false){
 const w=i===2?297:420,h=i===2?420:594,b=bleed?6:0;
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>陶仙居_${name(i)}${bleed?'_3mm出血':''}</title>
 <style>@page{size:${w+b}mm ${h+b}mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}html,body,svg{display:block;print-color-adjust:exact;-webkit-print-color-adjust:exact}body{width:${w+b}mm;height:${h+b}mm;overflow:hidden}svg{width:100%;height:100%}@media screen{body{background:#555;width:min(94vw,68vh);height:auto;margin:auto;overflow:auto}svg{height:auto}}</style><body>${canvas(i,d,bleed)}</body></html>`;
}
function print(i,d,bleed){
 const win=window.open('','_blank');if(!win)throw Error('请允许本地弹出窗口，或使用导出整套中的打印页。');
 win.document.write(printFile(i,d,bleed));win.document.close();win.focus();
 win.document.fonts.ready.then(()=>win.print());
}
const table=Array.from({length:256},(_,x)=>{for(let k=0;k<8;k++)x=(x>>>1)^((x&1)?0xEDB88320:0);return x>>>0});
function crc32(arr){let x=-1;for(const b of arr)x=(x>>>8)^table[(x^b)&255];return (x^-1)>>>0}
function zip(entries){
 const blocks=[],index=[];let offset=0,size=0;
 for(const [title,raw] of entries){
  const n=bytes(title),v=typeof raw==='string'?bytes(raw):raw,local=new Uint8Array(30),central=new Uint8Array(46);
  const write=(arr,pos,val,width=2)=>{for(let k=0;k<width;k++)arr[pos+k]=val>>>(8*k)&255};
  write(local,0,0x04034b50,4);write(local,4,20);write(local,6,0x800);
  const d=new Date();write(local,10,d.getHours()<<11|d.getMinutes()<<5|d.getSeconds()>>1);write(local,12,(d.getFullYear()-1980)<<9|(d.getMonth()+1)<<5|d.getDate());
  write(local,14,crc32(v),4);write(local,18,v.length,4);write(local,22,v.length,4);write(local,26,n.length);
  write(central,0,0x02014b50,4);write(central,4,20);central.set(local.subarray(4),6);write(central,42,offset,4);
  blocks.push(local,n,v);index.push(central,n);size+=46+n.length;offset+=30+n.length+v.length;
 }
 const end=new Uint8Array(22),view=new DataView(end.buffer);
 view.setUint32(0,0x06054b50,true);view.setUint16(8,entries.length,true);view.setUint16(10,entries.length,true);view.setUint32(12,size,true);view.setUint32(16,offset,true);
 return new Blob([...blocks,...index,end],{type:'application/zip'});
}
async function bundle(d,onlyPosts,progress=()=>{}){
 const entries=[];
 for(let i=onlyPosts?3:0;i<names.length;i++){
  progress('生成 '+names[i]+'…');
  if(!onlyPosts)entries.push(['可编辑画稿/'+name(i)+'.svg',canvas(i,d)]);
  if(i<3){
   for(const bleed of [false,true])entries.push(['原尺寸打印/'+name(i)+(bleed?'_3mm出血':'_成品')+'.html',printFile(i,d,bleed)]);
  }else{
   entries.push(['小红书/'+name(i)+'.png',new Uint8Array(await (await png(i,d)).arrayBuffer())]);
   entries.push(['小红书/'+name(i)+'.txt','\ufeff'+copy(i,d)]);
  }
 }
 entries.push(['小红书/整组配文.txt','\ufeff'+combined(d)]);
 if(!onlyPosts)entries.push(['价格记录.json',JSON.stringify(d.mode==='hide'?{mode:'hide'}:d,null,2)]);
 entries.push(['使用前请读.txt','\ufeff陶仙居 · 过早画报\n'+modeLabels[d.mode]+'。图片由 AI 生成，非实景。历史价和试算价不得用作当前报价。请店主确认后再发布。\n'+(onlyPosts?'':'用 Chrome 或 Edge 打开原尺寸打印页，按 Ctrl + P，选择另存为 PDF 或印刷设备，比例 100%，边距无，关闭页眉页脚，保留背景。请核对纸张面积。打开 SVG 可进排版软件继续编辑。')]);
 return zip(entries);
}
root.Press={name,save,asSVG,textBlob,png,print,printFile,zip,bundle};
})(typeof window==='object'?window:globalThis);
