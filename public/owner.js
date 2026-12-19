'use strict';
const kitchen=location.pathname==='/kitchen';
const pages={home:'扫码收单',menu:'菜单管理',history:'订单记录'};
const route=()=>kitchen?'kitchen':Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'home';
let data,reading=false,writing=false,seq=0,host='',showClosed=false;
const active=o=>['new','making'].includes(o.status);
const qrUrl=()=>'http://'+host+':'+data.port+'/s';
function nav(){
 $('#nav').innerHTML=kitchen?'<a href="/">回店主端</a>':Object.entries(pages).map(([key,name])=>`<a href="#${key}" ${route()===key?'aria-current="page"':''}>${name}</a>`).join('');
 $('#tagline').innerHTML=kitchen?'<span class="dotLabel">后厨收单</span>':'<a class="soft button" href="/kitchen" target="_blank" rel="noopener">后厨大屏 ↗</a>';
 if(data)render();
}
function qr(){
 if(!host)host=data.ips[0]||'127.0.0.1';
 return `<aside><article class="scan box">
 <div class="between"><h2>${icon('qr')}点单码</h2><button class="link" data-do="enlarge">放大</button></div>
 <img class="qr" alt="点单地址二维码" src="/api/qr.svg?host=${host}">
 ${data.ips.length>1?`<label>选择同网地址<select id="ip">${data.ips.map(x=>`<option ${host===x?'selected':''}>${x}</option>`).join('')}</select></label>`:''}
 <strong>${data.ips.length?'手机连同一局域网后扫码':'仅供本机演示'}</strong><p class="dim">${data.ips.length?'请先确认这是可信的演示网络。':'手机扫码请关闭此服务，在可信私有网络中运行 node server.js --lan。'}</p>
 <a class="main full button" href="http://127.0.0.1:${data.port}/s" target="_blank" rel="noopener">打开顾客端 ↗</a>
 <p class="addr">${qrUrl()}</p>
 </article>
 <div class="box info"><h3>怎么收单？</h3><p>保持本页或后厨大屏打开。顾客确认后自动出现小票。出餐后，点「完成取餐」记一笔模拟成交。</p>
 ${data.linked?'联动模式下，完成取餐和退款同步到共用账本。':'<button class="link" data-do="reset">重置独立演示</button>'}</div></aside>`;
}
function ticket(o,history=false){
 const btn=(status,label,cls)=>`<button class="${cls}" data-do="stage" data-status="${status}" data-id="${o.id}">${label}</button>`;
 const qty=o.lines.reduce((a,i)=>a+i.qty,0);
 return `<article class="box bill ticket ${o.mode==='打包'?'carry':''}" data-ticket="${o.id}" ${o.seen?'':'data-await="1"'}>
 <div class="between"><div class="row"><b class="number">${o.num}</b><strong class="modeTag">${o.mode}</strong></div><span class="pill">${stageName[o.status]}</span></div>
 <div class="between dim"><span>${history?o.time:clock(o.at)}</span><span>${qty} 件 ${o.memberId?'· '+o.memberId:''}</span></div>
 <div class="lines">${o.lines.map(l=>`<div><span><strong>${h(l.label)}</strong> <small>${fmt(l.price)}</small>${l.supplier?'<small> · 代售 '+h(l.supplier)+'</small>':''}</span><b>× ${l.qty} ${h(l.unit)}</b></div>`).join('')}</div>
 ${o.remark?`<p class="note">备注　${h(o.remark)}</p>`:''}
 <div class="between"><b>合计</b><strong class="sum">${money(o.total)}</strong></div>
 <p class="time">${o.seen?'打开至回执 '+seconds(o.seen-o.opened)+' · 送单至回执 '+seconds(o.seen-o.at):'等待后厨显示回执'}</p>
 ${o.sync?`<p class="pill">${o.sync==='done'?'联动账本已同步':'等待重试同步'}</p>`:''}
 <div class="row foot">${active(o)?btn('cancelled','取消','link danger')+(o.status==='new'?btn('making','开始做','soft'):'')+btn('paid','完成取餐','main'):o.status==='paid'?btn('refunded','全额退款','soft danger'):''}<button class="link" data-do="trace" data-id="${o.id}">明细</button></div>
 </article>`;
}
function tickets(){
 const list=data.orders.filter(active).reverse();
 return `<div class="queue">${list.map(o=>ticket(o)).join('')||`<div class="box noOrders"><i>${icon('note')}</i><h2>等待第一张新单</h2><p>顾客确认后，这里会自动显示取餐号和菜品。</p></div>`}</div>`;
}
function render(){
 const view=route(),pending=data.orders.filter(o=>o.sync==='pending').length;
 $('#syncMode').textContent=data.linked?'#17 · #18 · #21 本机联动':'独立演示';
 let title='',sub='',tools='',board='';
 if(view==='home'||view==='kitchen'){
  title='后厨收单';sub='待制作 '+data.orders.filter(o=>o.status==='new').length+'　·　制作中 '+data.orders.filter(o=>o.status==='making').length;
  tools='<span class="dotLabel">自动收单</span>';
  board=kitchen?tickets():`<div class="adminLayout">${qr()}<div>${tickets()}</div></div>`;
 }else if(view==='menu'){
  title='今日菜单';sub=data.items.filter(on).length+' 道在售　·　共 '+data.items.length+' 道';
  tools=`<button class="main" data-do="add">${icon('plus')}新增菜品</button>`;
  board=`<div class="callout">${data.linked?'联动菜单 · 与熟客端共用菜名、价格和供应。代售、预售由熟客端设置。':'示例菜单 · 初始鱼籽面 18 元、财鱼烧梅 12 元是 2024 年报道参考价，其余为虚构演示价。'}</div>
  <section class="menuAdmin">${data.items.map(i=>{
   const plan=data.plans.find(p=>p.id===i.id);
   return `<article class="box adminItem" data-item="${h(i.id)}">
    <div class="between"><h2>${h(i.label)}</h2><span class="pill ${on(i)?'':'pause'}">${i.statusLabel?h(i.statusLabel)+' · ':''}${h(tag(i))}</span></div>
    <div class="price">${money(i.price)} <small> / ${h(i.unit)}</small></div>
    <p class="dim">${h(i.note||'暂未填写说明')}${i.supplier?' · 代售 '+h(i.supplier):''}</p>
    ${plan?`<details><summary>备料建议 · ${h(plan.day)}　${plan.qty} ${h(i.unit)}</summary><p>${h(plan.reason)}</p></details>`:''}
    <div class="row buttons"><button class="soft" data-do="edit" data-id="${h(i.id)}">${icon('edit')}编辑改价</button>
    <button class="${on(i)?'light danger':'main'}" data-do="toggle" data-id="${h(i.id)}">${on(i)?'标售罄':'重新开售'}</button></div>
   </article>`;
  }).join('')}</section>`;
 }else{
  title='订单记录';const completed=data.orders.filter(o=>o.status==='paid');
  sub='共 '+data.orders.length+' 单　·　已取餐 '+completed.length+' 单　·　成交 '+money(completed.reduce((a,o)=>a+o.total,0));
  board=`<p class="callout">按成交时菜单留存小票。仅「已取餐」计入成交，取消与全退均不计。${data.linked?'':'取消后请根据备料余量手动调库存。'}</p><div class="archive">${data.orders.map(o=>ticket(o,true)).join('')||'<p>还没有小票。</p>'}</div>`;
 }
 $('#top').innerHTML=`<div class="between pageHead"><div><p class="over">${data.linked?'本机联动':'独立演示'}</p><h1>${title}</h1><div class="dim">${sub}</div></div>${tools}</div>
 ${pending?`<div class="alert between">${pending} 笔待同步 <button data-do="flush">重试同步</button></div>`:''}`;
 $('#board').innerHTML=board;
}
async function refresh(){
 if(reading||writing)return;
 const n=seq;reading=true;
 try{
  const res=await api('board');
  if(n!==seq)return;
  network(true);if(JSON.stringify(res)!==JSON.stringify(data)){data=res;render()}
  if(['home','kitchen'].includes(route())&&!document.hidden){
   const ids=$$('[data-await]').slice(0,100).map(e=>e.dataset.ticket);
   if(ids.length){
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    if(n===seq&&!document.hidden&&['home','kitchen'].includes(route()))await api('seen',{ids});
   }
  }
 }catch{network(false)}finally{reading=false}
}
async function write(action,payload,message){
 if(writing)return;
 writing=true;seq++;const btn=$('#body button[type=submit]');if(btn)btn.disabled=true;
 try{
  await api(action,payload);$('#dlg').close();toast(message);
  data=await api('board');network(true);render();
 }catch(e){problem(e)}
 finally{writing=false;if(btn)btn.disabled=false}
}
function edit(i){
 const initial=i||{revision:0,label:'',unit:'份',price:0,enabled:true,status:'open',note:'',stock:null};
 show(i?'编辑菜品与价格':'新增菜品',`<form id="editor">
 <label>菜品名称<input required name="label" maxlength="24" value="${h(initial.label)}" placeholder="例如 香干炸酱面"></label>
 <div class="pair"><label>单价（元）<input required name="price" inputmode="decimal" value="${i?(i.price/100).toFixed(2):''}" placeholder="12.00"></label>
 <label>销售单位<input required name="unit" maxlength="6" value="${h(initial.unit)}"></label></div>
 <label>做法或口味（选填）<input maxlength="60" name="note" value="${h(initial.note)}" placeholder="例如 鱼汤浸糯米，财鱼肉入馅"></label>
 ${data.linked?'':`<label>可售数量，留空不限量<input name="stock" inputmode="numeric" placeholder="0 表示卖完了" value="${initial.stock??''}"></label>`}
 <label>供应状态<select name="status">${[...new Set(['open','sold',initial.status])].map(s=>`<option value="${s}" ${s===initial.status&&initial.enabled?'selected':''}>${({open:'在售',sold:'售罄',agency:'代售',waiting:'待售',preorder:'预售'})[s]}</option>`).join('')}<option value="off" ${!initial.enabled?'selected':''}>下架</option></select></label>
 <p class="dim">店内演示价，保存后顾客需重新确认旧购物车。已成交的小票保持原价。</p><button type="submit" class="main full">保存到菜单</button></form>`);
 const f=$('#editor');
 f.onsubmit=e=>{
  e.preventDefault();const v=Object.fromEntries(new FormData(f));
  if(!/^\d{1,4}(\.\d{1,2})?$/.test(v.price)||Number(v.price)<=0)return problem(Error('金额需大于 0，最多两位小数。'));
  if(v.stock&&!/^\d{1,4}$/.test(v.stock))return problem(Error('请填写 0 至 9999 的整数或留空。'));
  const stock=v.stock?Number(v.stock):null;
  if(stock===0&&v.status==='open')return problem(Error('剩余 0 无法开售，请改数量或设售罄。'));
  write('edit',{...initial,...v,expectedStock:initial.stock,generation:data.generation,stock,price:Math.round(Number(v.price)*100),enabled:v.status!=='off',status:v.status==='off'?'sold':v.status},'菜单已更新');
 };
}
let confirmAction;
function confirm(title,body,text,fn){
 confirmAction=fn;
 show(title,`<p>${h(body)}</p><div class="row end"><button class="soft" data-do="close">先不改</button><button class="main" type="submit" data-do="confirm">${h(text)}</button></div>`);
}
listen(async(action,b)=>{
 const key=b.dataset.id,i=data?.items.find(x=>x.id===key),o=data?.orders.find(x=>x.id===key);
 switch(action){
 case 'retry':return refresh();
 case 'enlarge':return show(data.ips.length?'手机同网扫码':'本机测试二维码',`<div class="scan"><img src="/api/qr.svg?host=${host}" alt="扫码点单"><p>${qrUrl()}</p></div>`);
 case 'reset':{const generation=data.generation;return confirm('重置独立演示？','将清空本机独立演示的全部小票与改价，恢复六道示例菜。联动账本保持原样。','确认重置',()=>write('reset',{generation,confirm:true},'已恢复示例菜单'))}
 case 'add':return edit();
 case 'edit':return edit(i);
 case 'toggle':{
  if(!on(i)&&i.stock===0)return edit(i);
  const payload={...i,expectedStock:i.stock,generation:data.generation,status:on(i)?'sold':'open',enabled:true};
  if(!on(i)&&data.linked&&i.status!=='sold')return confirm('转为在售？',i.label+' 将在联动菜单中直接开售，原有状态会被替换。','确认开售',()=>write('edit',payload,'已开售'));
  return write('edit',payload,on(i)?'已标售罄，旧单将被拦截':'已恢复供应');
 }
 case 'stage':{
  const status=b.dataset.status;
  const next=()=>write('stage',{id:key,status},'小票已更新');
  if(status==='cancelled'||status==='refunded')return confirm(status==='cancelled'?'取消这笔订单？':'确认全额退款？',o.num+' · '+money(o.total)+'。原始记录保留，不计入成交。'+(data.linked?'':'请根据实际备料手动恢复库存。'),'确认操作',next);
  return next();
 }
 case 'confirm':return confirmAction();
 case 'flush':return write('flush',{},'已重新核对待同步订单');
 case 'trace':return show('小票 '+o.num,`<p class="dim">${o.id}</p><div class="box"><p>${clock(o.opened)}　打开点单页</p>${o.history.map(e=>`<p>${clock(e.at)}　${stageName[e.status]}</p>`).join('')}<p>${o.seen?clock(o.seen)+'　后厨显示回执':'后厨尚未显示'}</p></div>
 ${o.lines.map(l=>`<div class="bagLine"><span>${h(l.label)}<small>单价 ${money(l.price)} × ${l.qty} ${h(l.unit)} · 菜单 v${l.revision}</small></span><b>${money(l.qty*l.price)}</b></div>`).join('')}<div class="between summary">原单金额<strong>${money(o.total)}</strong></div><p class="dim">打开至回执按服务器时间计算，从页面请求开始，到后厨显示后自动回执为止。扫码对焦和微信跳转时间需另测。</p>`);
 }
});
document.addEventListener('change',e=>{if(e.target.id==='ip'){host=e.target.value;render()}});
window.addEventListener('hashchange',nav);document.addEventListener('visibilitychange',refresh);
brand(kitchen?'后厨大屏':'门店工作台');nav();refresh();setInterval(refresh,700);
