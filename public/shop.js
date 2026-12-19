'use strict';
const keep=(key,v)=>{try{if(v===undefined)return JSON.parse(sessionStorage.getItem('tx17'+key));sessionStorage.setItem('tx17'+key,JSON.stringify(v))}catch{return null}};
let data,loading=false,category='全部',mode='堂食',memberId='',remark='',cart=[],savedQuote=null,receipt=null;
let pending=keep('pending'),ticketId=keep('ticket'),busy=false,lastAsk='';
let visit=$('meta[name=visit]').content;
const item=k=>data?.items.find(i=>i.id===k),line=k=>cart.find(i=>i.id===k);
const total=()=>cart.reduce((a,i)=>a+i.price*i.qty,0),count=()=>cart.reduce((a,i)=>a+i.qty,0);
const labelFor=i=>[i.statusLabel,tag(i)].filter(Boolean).join(' · ');
const kinds={roe:'面食',dry:'面食',beef:'面食',fish:'烧梅',rice:'烧梅',drink:'饮品'};
const artKeys=new Set(Object.keys(kinds));
const foodById=new Map([...artKeys].map(k=>[k,food(k)]));
function quantity(i){
 const n=line(i.id)?.qty||0;
 return `<div class="counter">${n?`<button class="circle soft" data-do="minus" data-id="${h(i.id)}" aria-label="减一${h(i.unit+i.label)}">${icon('minus')}</button><b>${n}</b>`:''}<button class="circle add" data-do="plus" data-id="${h(i.id)}" aria-label="加一${h(i.unit+i.label)}">${icon('plus')}</button></div>`;
}
function renderList(){
 const active=data.items.filter(i=>i.enabled);
 const options=['全部',...new Set(active.map(i=>kinds[i.id]||'其他'))];
 if(!options.includes(category))category='全部';
 $('#tabs').innerHTML=options.map(x=>`<button data-do="kind" aria-pressed="${category===x}" data-kind="${x}">${x}</button>`).join('');
 $('#list').innerHTML=active.filter(i=>category==='全部'||(kinds[i.id]||'其他')===category).map(i=>
  `<article class="dish ${on(i)?'':'out'} ${line(i.id)?'chosen':''}" data-key="${h(i.id)}"><div class="thumb ${h(i.id)}">${foodById.get(i.id)||icon('bowl')}</div><div class="dishName">
    <h3>${h(i.label)}</h3><p>${h(i.note||'具体做法请问店主')}</p>
    ${i.statusLabel||i.supplier||i.stock!=null||!on(i)?`<p class="pill">${h(labelFor(i))}${i.supplier?' · '+h(i.supplier):''}</p>`:''}
    ${i.statusNote?`<p>${h(i.statusNote)}</p>`:''}
   <div class="between priceRow"><span class="price">${fmt(i.price)}<small> / ${h(i.unit)}</small></span>${on(i)?quantity(i):''}</div></div></article>`).join('')||'<section class="box"><h3>正在备餐</h3><p>暂无已上架菜品，请稍后再来看看。</p></section>';
 renderBasket();
}
function modes(){
 return ['堂食','打包'].map(x=>`<button data-do="mode" data-mode="${x}" aria-pressed="${x===mode}">${icon(x==='堂食'?'bowl':'bag')}${x}</button>`).join('');
}
function issue(i){
 const cur=item(i.id);
 if(!on(cur))return tag(cur);
 if(cur.stock!=null&&cur.stock<i.qty)return '仅剩 '+cur.stock+' '+cur.unit;
 if(cur.price!==i.price)return money(i.price)+' → '+money(cur.price);
 if(cur.revision!==i.revision||cur.label!==i.label||cur.unit!==i.unit)return cur.label+' · '+cur.unit+'，资料有变动';
 return '';
}
const HAS=()=>cart.some(i=>issue(i));
function bagLines(){
 return cart.map(i=>`<div class="bagLine"><span>${h(i.label)}<small>${money(i.price)} × ${i.qty} ${h(i.unit)}</small>${i.supplier?'<small>代售 · '+h(i.supplier)+'</small>':''}</span><strong>${money(i.price*i.qty)}</strong></div>`).join('');
}
function renderBasket(){
 $('#modes').innerHTML=modes();
 const dirty=HAS();
 $('#notice').hidden=!dirty;
 $('#notice').innerHTML=dirty?'<button class="alert" data-do="review">菜单有变化，点这里核对差异</button>':'';
 $('#basket').innerHTML=`<section class="box bill"><div class="between"><h2>${icon('bag')}已选 · ${count()}</h2>${cart.length?'<button class="link" data-do="clear">清空</button>':''}</div>${bagLines()||'<p class="empty">点菜名旁的加号，把想吃的放进来。</p>'}
 <div class="between summary"><span>${mode}合计</span><strong>${money(total())}</strong></div>
 <button class="main full" data-do="review" ${cart.length?'':'disabled'}>${dirty?'核对变动':cart.length?'核对订单':'先选一道菜'}${icon('arrow')}</button></section>`;
 $('#bottom').innerHTML=`<div class="between"><div class="basketAmount">${icon('bag')}<span><strong>${money(total())}</strong><small>${count()} 件 · ${mode}</small></span></div><button data-do="review" ${cart.length?'':'disabled'}>${dirty?'核对变动':cart.length?'核对订单':'请先选菜'}${icon('arrow')}</button></div>`;
}
function add(items){
 if(pending)return retryLater();
 for(const x of items){
  const i=item(x.item.id),old=line(x.item.id);
  if(!on(i)||i.revision!==x.item.revision||(old&&issue(old)))throw Error('这道菜有变化，请重新查看菜单。');
  const n=(old?.qty||0)+x.qty;
  if(n>99||i.stock!=null&&n>i.stock)throw Error(i.label+'最多可点 '+Math.min(99,i.stock??99)+' '+i.unit);
 }
 for(const x of items){
  const old=line(x.item.id);if(old)old.qty+=x.qty;else cart.push({...x.item,qty:x.qty});
 }
 renderList();
}
function refreshChanges(){
 const next=cart.flatMap(i=>{
  const cur=item(i.id);
  return on(cur)?[{...cur,qty:Math.min(i.qty,cur.stock??99)}]:[];
 });
 const detail=cart.filter(issue).map(i=>{
  const dest=next.find(x=>x.id===i.id);
  return `<div class="change"><strong>${h(i.label)}</strong><p>${h(issue(i))} · ${dest?'调整为 '+dest.qty+' '+h(dest.unit):'移除'}</p></div>`;
 }).join('');
 $('#delta').innerHTML=`<div class="alert"><b>还没有下单，请核对变动</b>${detail}</div><div class="between summary">原合计 ${money(total())}<b>调整后 ${money(next.reduce((a,i)=>a+i.qty*i.price,0))}</b></div>
 <button class="main full" data-do="agree">${next.length?'接受变动，再核对订单':'移除失效菜品，回菜单'}</button>`;
 $('#confirmArea').hidden=true;
 savedQuote=next;
}
function review(){
 if(pending)return retryLater();
 if(!cart.length)return;
 show('核对订单',`<div class="modes">${modes()}</div>
 ${bagLines()}<div class="between summary"><b>合计</b><strong>${money(total())}</strong></div>
 <div id="delta"></div>
 <div id="confirmArea"><label>口味或打包备注（选填）<input id="remark" maxlength="60" value="${h(remark)}" placeholder="例如 少辣、分开装"></label>
 <div class="chips">${['不辣','少辣','不要葱','分开装'].map(x=>`<button data-do="remark" class="soft">${x}</button>`).join('')}</div>
 ${data.linked?`<label>模拟会员（自愿选择）<select id="member">${['','M001','M002'].map(v=>`<option value="${v}" ${memberId===v?'selected':''}>${v?v+' · 结账计入复购':'散客 · 不计入复购'}</option>`).join('')}</select></label>`:''}
 <p class="dim">堂食与打包同价。确认后直接送到后厨，无线上支付。</p>
 <button id="submit" class="main full" data-do="order">确认${mode} · ${money(total())}</button></div>`);
 if(HAS())refreshChanges();
}
function retryLater(){
 show('确认订单结果',`<p>刚才的请求可能已经送达。请使用原单号重试，避免重复点单。</p>
 <button class="main full" data-do="sendAgain">查单或按原单重试</button>`);
}
async function submit(again){
 if(busy)return;
 if(!again&&HAS())return refreshChanges();
 if(!pending){
  pending={requestId:id(),visit,mode,remark,memberId,lines:cart.map(i=>({...i})),total:total()};
  keep('pending',pending);
 }
 busy=true;
 $('#body').innerHTML='<p class="empty">正在送至后厨…</p>';
 try{
  const {order}=await api('order',pending);
  pending=null;keep('pending',null);
  cart=[];remark='';memberId='';savedQuote=null;
  ticketId=order.requestId;keep('ticket',ticketId);receipt=order;
  $('#dlg').close();renderList();drawTicket();window.scrollTo(0,0);
 }catch(e){
  if(e.offline||e.status>=500)return retryLater();
  ({lines:cart,mode,remark,memberId}=pending);
  pending=null;keep('pending',null);
  if(e.status===410){show('订单未送达','<p>本次点单页已过期，请重新扫码。</p><button data-do="reload" class="main full">重新打开菜单</button>');return}
  if(e.diff)for(const d of e.diff){const p=data.items.findIndex(x=>x.id===d.id);if(p>=0)data.items[p]=d.item||{...data.items[p],enabled:false}}
  renderList();review();problem(e);
 }finally{busy=false}
}
function ticketBody(){
 const o=receipt;
 const step=['new','making','paid'].indexOf(o.status);
 const track=step<0?'':`<span class="track">${['已下单','制作中','已取餐'].map((label,index)=>`<span class="${step>=index?'filled':''}">${label}</span>`).join('')}</span>`;
 return `<div class="ticketTop"><div><small>取餐号　·　${o.mode}</small><h2>${o.num}</h2></div><div><b>${o.status==='new'?o.seen?'后厨已收到':'等待后厨回执':stageName[o.status]}</b>
 <p>${clock(o.at)} · ${money(o.total)}</p></div></div>${track}`;
}
function drawTicket(){
 $('#status').hidden=!receipt;
 if(!receipt)return;
 $('#status').innerHTML=`<button class="box bill" data-do="history">${ticketBody()}</button>`;
 if($('#details'))$('#details').innerHTML=details();
}
function details(){
 const o=receipt;
 return ticketBody()+o.lines.map(l=>`<div class="bagLine"><span>${h(l.label)} × ${l.qty} ${h(l.unit)}<small>${h(l.supplier)}</small></span><b>${money(l.qty*l.price)}</b></div>`).join('')+
 `<p>${o.remark?'备注 · '+h(o.remark):'无备注'}</p><p class="dim">${o.seen?'后厨显示于 '+clock(o.seen)+'，从打开菜单到回执 '+seconds(o.seen-o.opened):'小票已写入，等待后厨页面回执。'}</p>
 <p class="dim">如需改动请告知店主取餐号。仅显示本窗口最近一单。</p>`;
}
function guide(){
 show('问问过早小帮手',`<form id="guide"><label for="ask">想吃什么？也可以问做法、价格</label>
 <div class="row"><input id="ask" maxlength="100" placeholder="比如 两碗鱼籽面加一份烧卖" required value="${h(lastAsk)}"><button class="main">问问</button></div>
 <div class="chips">${['鱼籽面怎么做','烧梅按个卖吗','20 元内搭配','初来过早吃什么'].map(q=>`<button type="button" class="soft" data-do="ask">${q}</button>`).join('')}</div></form>
 <div id="answer" aria-live="polite"></div><small>本机菜单检索和搭配建议 · 不会自动下单</small>`);
 $('#guide').onsubmit=e=>{e.preventDefault();query()};
 if(lastAsk)query();
}
let response,queryNum=0;
async function query(){
 const out=$('#answer'),number=++queryNum;
 try{
  lastAsk=$('#ask').value.trim();
  $('#error').textContent='';out.textContent='正在核对菜单…';
  const ans=await api('recommend',{q:lastAsk});
  if(!out.isConnected||number!==queryNum)return;
  response=ans;
  out.innerHTML=`<div class="reply"><div class="between"><strong>${h(ans.intent)}</strong><button class="link" data-do="speak">${icon('sound')}听推荐</button></div><p>${h(ans.text)}</p><small>${h(ans.reason)}</small></div>
  ${ans.lines.map(({item:i,qty},j)=>`<div class="bagLine"><span>${h(i.label)} × ${qty} ${h(i.unit)}<small>${money(qty*i.price)}${i.supplier?' · 代售 '+h(i.supplier):''}</small></span><button data-do="match" data-n="${j}" class="soft">加入</button></div>`).join('')}
  ${ans.bundle&&ans.lines.length>1?`<button class="main full" data-do="bundle">一起加入 · ${money(ans.total)}</button>`:''}`;
 }catch(e){out.textContent='';problem(e)}
}
function speak(){
 const s=window.speechSynthesis,v=s?.getVoices().find(x=>x.localService&&/^zh/i.test(x.lang));
 if(!v)throw Error('没有可用的本机中文语音，请阅读上方文字。');
 s.cancel();const line=new SpeechSynthesisUtterance(response.text.replace(/¥(\d+\.\d+)/g,'$1 元'));line.voice=v;line.lang=v.lang;
 line.onerror=()=>problem(Error('本机朗读不可用，请看文字推荐。'));s.speak(line);
}
async function refresh(){
 if(loading||busy)return;
 loading=true;
 try{
  const state=await api('menu');
  if(busy)return;
  network(true);
  if(data&&state.generation!==data.generation){
   cart=[];pending=null;ticketId=null;receipt=null;memberId='';remark='';lastAsk='';
   keep('pending',null);keep('ticket',null);$('#dlg').close();drawTicket();visit=(await api('visit',{})).visit;toast('演示已重置，请重新选菜。');
  }
  if(JSON.stringify(data)!==JSON.stringify(state)){
   data=state;renderList();
   if($('#dlg').open&&$('#delta')&&HAS())refreshChanges();
   if($('#dlg').open&&$('#answer')&&response){$('#answer').textContent='菜单刚刚更新，请再次提问。';response=null}
  }
  if(ticketId){
   const key=ticketId;
   try{
    const result=await api('receipt?requestId='+encodeURIComponent(key));
    if(key===ticketId&&JSON.stringify(result.order)!==JSON.stringify(receipt)){receipt=result.order;drawTicket()}
   }catch(e){if(e.status===404&&key===ticketId){ticketId=null;receipt=null;keep('ticket',null);drawTicket()}else throw e}
  }
 }catch{network(false)}finally{loading=false}
}
document.addEventListener('input',e=>{if(e.target.id==='remark')remark=e.target.value;if(e.target.id==='member')memberId=e.target.value});
function large(flag){
 document.body.classList.toggle('large',flag);
 $('#large').textContent=flag?'标准字号':'大字点单';
 $('#large').setAttribute('aria-pressed',String(flag));keep('large',flag);
}
listen(async(action,b)=>{
 switch(action){
 case 'retry':return refresh();
 case 'large':return large(!document.body.classList.contains('large'));
 case 'mode':mode=b.dataset.mode;renderBasket();if($('#dlg').open)review();return;
 case 'kind':category=b.dataset.kind;return renderList();
 case 'plus':return add([{item:item(b.dataset.id),qty:1}]);
 case 'minus':{const l=line(b.dataset.id);if(l&&!--l.qty)cart=cart.filter(i=>i!==l);return renderList()}
 case 'clear':cart=[];return renderList();
 case 'review':return review();
 case 'agree':cart=savedQuote;savedQuote=null;renderList();if(cart.length)return review();$('#dlg').close();return;
 case 'remark':{const words=new Set(remark.split('，').filter(Boolean));words.add(b.textContent);remark=$('#remark').value=[...words].join('，').slice(0,60);return}
 case 'order':return submit(false);
 case 'sendAgain':return submit(true);
 case 'history':if(pending)return retryLater();if(!receipt)return toast('本窗口还没有可查看的小票。');return show('最近一单','<div id="details">'+details()+'</div>');
 case 'guide':return guide();
 case 'ask':$('#ask').value=b.textContent;return query();
 case 'speak':return speak();
 case 'bundle':case 'match':add(action==='bundle'?response.lines:[response.lines[+b.dataset.n]]);$('#dlg').close();toast('已加入，请核对后再下单。');return;
 }
});
$('#dlg').addEventListener('cancel',e=>{if(busy)e.preventDefault()});
$('#dlg').addEventListener('close',()=>window.speechSynthesis?.cancel());
brand('扫码点单');
$('#receiptLink').insertAdjacentHTML('afterbegin',icon('note'));
$('#guideOpen').insertAdjacentHTML('afterbegin',icon('talk'));
$('#art').innerHTML=`<div class="steam">
 <svg viewBox="0 0 100 50" fill="none" stroke="#ffda88" stroke-width="2.4" stroke-linecap="round">
  <path d="M22 41C4 22 32 23 20 8M43 47C25 25 58 24 43 3M65 41C49 26 75 23 65 12"/>
 </svg></div>${foodById.get('roe')}<div class="sideDish">${foodById.get('fish')}</div>`;
large(!!keep('large'));
refresh().then(()=>{if(pending&&data)retryLater()});
setInterval(refresh,850);
