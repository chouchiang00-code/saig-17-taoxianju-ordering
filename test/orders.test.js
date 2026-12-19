'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Kitchen}=require('../kitchen'),{start}=require('../server');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const work=()=>fs.mkdtempSync(path.join(process.env.TAO17_TEST_DIR||os.tmpdir(),'陶仙居17-'));
function kitchen(t){
 const k=new Kitchen(':memory:');t.after(()=>k.close());return k;
}
function order(k,args={}){return {mode:'堂食',requestId:randomUUID(),visit:k.visit().visit,lines:[{...k.items()[0],qty:1}],...args}}
test('改价与售罄一起返回，顾客重新确认 38 元',t=>{
 const k=kitchen(t),[a,b]=k.items(),old=order(k,{lines:[{...a,qty:2},{...b,qty:1}]});
 assert.equal(k.quote(old).total,4800);
 const changed=k.edit({...a,price:1900}).item;k.edit({...b,status:'sold'});
 assert.throws(()=>k.order(old),e=>e.http===409&&e.extra.diff.length===2);
 assert.equal(k.board().orders.length,0);
 assert.equal(k.order({...old,lines:[{...changed,qty:2}]}).order.total,3800);
});
test('历史成交名称和价格守恒，退单不再允许重做',t=>{
 const k=kitchen(t),x=k.order(order(k)).order;
 k.stage({id:x.id,status:'paid'});k.edit({...k.items()[0],label:'鱼籽面',price:2450,unit:'大碗'});
 const row=k.getOrder(x.id);
 assert.deepEqual([row.total,row.lines[0].label,row.lines[0].unit],[1800,'鱼籽炸酱面','碗']);
 k.stage({id:x.id,status:'refunded'});assert.throws(()=>k.stage({id:x.id,status:'paid'}));
});
test('分精度校验与异常数量、重复项、伪造报价均拦截',t=>{
 const k=kitchen(t),a=k.edit({...k.items()[0],price:987}).item,r={...a,qty:3};
 for(const lines of [[{...r,qty:0}],[{...r,qty:1.5}],[r,r],[{...r,price:1}],[],[{...r,revision:0}]])assert.throws(()=>k.order(order(k,{lines})));
 assert.throws(()=>k.order(order(k,{lines:[r],total:2})));
 assert.equal(k.order(order(k,{lines:[r]})).order.total,2961);assert.equal(k.board().orders.length,1);
});
test('新增、改名、停用、防重名和过期表单',t=>{
 const k=kitchen(t),v=k.edit({revision:0,label:'糯米鸡',unit:'只',price:700,stock:2}).item;
 assert.throws(()=>k.edit({...v,label:'热干面'}));
 const old=order(k,{lines:[{...v,qty:1}]});k.order(old);
 assert.throws(()=>k.edit({...v,expectedStock:2,price:950}));
 k.edit({...v,enabled:false,stock:1});assert.throws(()=>k.edit(v));
 assert.throws(()=>k.order({...old,requestId:randomUUID()}));
});
test('本地问答识别武汉口语、预算、做法、别名和单位',t=>{
 const k=kitchen(t);
 for(const q of ['两碗鱼籽面加一份烧卖','2碗鱼籽杂酱面加1份烧麦','两碗面加一份烧梅'])assert.equal(k.recommend(q).total,4800);
 assert.match(k.recommend('鱼籽面怎么做').text,/鲤鱼籽/);assert.match(k.recommend('烧麦按个卖吗').text,/按份/);
 assert.equal(k.recommend('二十块怎么搭配').total,1800);
 assert.equal(k.recommend('鱼籽过敏').lines.length,0);
 assert.ok(k.recommend('不吃鱼的过早').lines.every(x=>!x.item.label.includes('鱼')));
 k.edit({...k.items()[0],status:'sold'});assert.ok(k.recommend('鱼籽面').lines.every(x=>x.item.id!=='roe'));
});
test('重置后旧扫码凭据不可用，不串单',t=>{
 const k=kitchen(t),o=order(k);k.order(o);
 k.reset({confirm:true,generation:k.generation});
 assert.equal(k.board().orders.length,0);assert.throws(()=>k.order(o));
});
test('重启仍能按原单号找回，重复提交只生成一张小票',()=>{
 const dir=work(),first=new Kitchen(dir);const orig=order(first),old=first.order(orig).order;first.close();
 const k=new Kitchen(dir);try{assert.equal(k.order(orig).order.id,old.id);assert.equal(k.receipt(old.requestId).order.num,old.num);assert.equal(k.board().orders.length,1)}finally{k.close()}
});
test('联动账本与独立隔离，共用菜单变动、预售阻断、完成及退款同步',t=>{
 const dir=work(),k=new Kitchen(dir,dir),bus=require('../link.cjs').openLink('21',dir);
 t.after(()=>{bus.close();k.close()});
 const stale=order(k);bus.save({...bus.menu()[0],price:1910,status:'preorder'});assert.throws(()=>k.order(stale));
 k.edit({...k.items()[0],status:'open'});assert.equal(bus.menu()[0].status,'open');
 const o=k.order(order(k,{memberId:'M002'})).order;
 assert.equal(bus.sales().length,0);
 k.stage({id:o.id,status:'paid'});k.stage({id:o.id,status:'paid'});
 assert.deepEqual([bus.sales().length,bus.sales()[0].paid,bus.sales()[0].memberId],[1,1910,'M002']);
 k.stage({id:o.id,status:'refunded'});assert.equal(bus.sales()[0].status,'refunded');
 assert.throws(()=>k.reset({confirm:true,generation:k.generation}));
});
test('联动故障时，成交后再退款，恢复后同一单号只冲回一次',t=>{
 const dir=work(),k=new Kitchen(dir,dir);t.after(()=>k.close());
 const o=k.order(order(k)).order,send=k.bus.sale;k.bus.sale=()=>{throw Error('测试中断')};
 assert.equal(k.stage({id:o.id,status:'paid'}).order.sync,'pending');
 assert.equal(k.stage({id:o.id,status:'refunded'}).order.sync,'pending');
 k.bus.sale=send;k.flush();k.flush();assert.equal(k.bus.sales().length,1);assert.equal(k.bus.sales()[0].status,'refunded');
});
test('HTTP 顾客权限、跨站拒绝、最后一碗十人争抢、同单重放',async t=>{
 const app=await start({dir:':memory:',linkDir:''});t.after(()=>app.close());
 const shop='http://127.0.0.1:'+app.port+'/api/',owner='http://127.0.0.1:'+app.ownerPort+'/api/';
 const send=async(path,p,headers={})=>(await fetch(path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(p)})).json();
 const menu=await (await fetch(shop+'menu')).json();
 const patch={...menu.items[0],stock:1};
 assert.equal((await send(shop+'edit',patch)).ok,false);assert.equal((await send(owner+'edit',patch,{origin:'http://example.invalid'})).ok,false);
 assert.equal((await fetch(shop+'board')).status,403);
 const a=(await send(owner+'edit',patch)).item;
 const inputs=await Promise.all(Array.from({length:10},async()=>({requestId:randomUUID(),visit:(await send(shop+'visit',{})).visit,mode:'打包',lines:[{...a,qty:1}]})));
 const results=await Promise.all(inputs.map(p=>send(shop+'order',p)));
 assert.equal(results.filter(r=>r.ok).length,1);
 const winner=inputs[results.findIndex(r=>r.ok)];
 const replay=await Promise.all(Array.from({length:10},()=>send(shop+'order',winner)));
 assert.ok(replay.every(x=>x.ok&&x.replay));
 const state=await (await fetch(owner+'board')).json();assert.equal(state.orders.length,1);
 assert.equal(state.items[0].status,'sold');assert.equal(state.items[0].stock,0);
});
