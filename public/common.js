'use strict';
const $=(sel,el=document)=>el.querySelector(sel);
const $$=(sel,el=document)=>[...el.querySelectorAll(sel)];
const h=str=>String(str??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const money=c=>'¥'+(Number(c)/100).toFixed(2);
const fmt=c=>money(c).replace(/\.00$/,'');
const clock=ms=>new Date(ms+28800000).toISOString().slice(11,19);
const seconds=ms=>(ms/1000).toFixed(2)+' 秒';
const on=i=>!!i&&i.enabled&&['open','agency'].includes(i.status)&&i.stock!==0;
const stageName={new:'待制作',making:'制作中',paid:'已取餐',cancelled:'已取消',refunded:'已退款'};
const tag=i=>!i?.enabled?'已下架':i.status==='sold'?'已售罄':i.status==='waiting'?'待售':i.status==='preorder'?'熟客端预售':i.status==='agency'?'代售':i.stock==null?'在售':'余 '+i.stock+' '+i.unit;
const id=()=>{const a=crypto.getRandomValues(new Uint8Array(16));a[6]=a[6]&15|64;a[8]=a[8]&63|128;return Array.from(a,(n,i)=>([4,6,8,10].includes(i)?'-':'')+n.toString(16).padStart(2,'0')).join('')};
const icons={
 clock:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Zm0 4v5l3 2',
 done:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Zm-4 9 3 3 5-6',
 expand:'M3 9V4h5M16 4h5v5M3 15v5h5m8 0h5v-5',
 shrink:'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6',
 back:'M20 12H4m7-7-7 7 7 7',screen:'M3 4h18v13H3zM8 21h8m-4-4v4',
 pen:'M4 4h16v12h-9l-6 5v-5H4zM8 8h8m-8 4h5',
 play:'M6 4v16l13-8Z',list:'M4 6h.5M9 6h11M4 12h.5M9 12h11M4 18h.5M9 18h11',
 arrow:'M4 12h16m-6-6 6 6-6 6',bag:'M4 8h16l1 13H3L4 8Zm4 2V6a4 4 0 1 1 8 0v4',micro:'M9 4a3 3 0 0 1 6 0v8a3 3 0 0 1-6 0zM5 10v2a7 7 0 1 0 14 0v-2M12 19v3',note:'M5 3h14v18l-4-2-3 2-3-2-4 2V3zm4 5h6m-6 5h4',
 bowl:'M2 12h20c-1 6-5 8-10 8S3 18 2 12Zm7 10h6M8 8c-3-2 3-3 0-5m5 5c-3-2 3-3 0-5m5 5c-3-2 3-3 0-5',
 talk:'M6 18H2V4h20v14H12l-6 4v-4Zm1-7h.1M12 11h.1m4.9 0h.1',close:'M5 5l14 14M19 5 5 19',plus:'M12 5v14M5 12h14',minus:'M5 12h14',ok:'M4 12l5 5L20 6',sound:'M4 9h4l6-5v16l-6-5H4zM18 9q3 3 0 6m2-10q6 7 0 14',edit:'M4 16 16 4l4 4L8 20H4zm9-9 4 4',qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14v3h3v4m4-7v3m0 4h.1m-7 0h.1'
};
const icon=name=>`<svg class="ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
function brand(role){
 $('#brand').innerHTML=`<i>${icon('bowl')}</i><div>陶仙居<small>${role}</small></div>`;
}
let toastHandle;
function toast(msg){
 const el=$('#toast');el.textContent=msg;el.hidden=false;
 clearTimeout(toastHandle);toastHandle=setTimeout(()=>el.hidden=true,3400);
}
function show(title,content,wide=false){
 const dlg=$('#dlg');
 dlg.classList.toggle('wide',wide);
 dlg.innerHTML=`<div class="between dlgHead"><h2 id="dlgTitle">${h(title)}</h2><button data-do="close" class="circle soft" aria-label="关闭">${icon('close')}</button></div><div id="body">${content}</div><p role="alert" id="error"></p>`;
 if(!dlg.open)dlg.showModal();
 dlg.scrollTop=0;
}
function problem(e){
 const message=e.message||'当前无法操作，请重试。';
 if($('#dlg').open){$('#error').textContent=message;$('#error').scrollIntoView({block:'nearest'})}
 else toast(message);
}
async function api(path,body){
 let res,result;
 try{
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),8000);
  try{res=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},signal:ctl.signal,body:JSON.stringify(body)}:{cache:'no-store',signal:ctl.signal});result=await res.json()}
  finally{clearTimeout(timer)}
 }catch{throw Object.assign(Error('网络中断，请核对本机服务或 Wi-Fi 后重试。'),{offline:true})}
 if(!result.ok)throw Object.assign(Error(result.message),{...result,status:res.status});
 return result;
}
function network(ok){
 const n=$('#network');if(!n)return;
 n.hidden=ok;
}
function listen(cb){
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-do]');if(!b||b.disabled)return;
  e.preventDefault();
  try{
   if(b.dataset.do==='close'){$('#dlg').close();return}
   if(b.dataset.do==='reload'){location.reload();return}
   await cb(b.dataset.do,b);
  }catch(err){problem(err)}
 });
}
