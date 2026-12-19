'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const {mkdirSync}=require('node:fs');
const path=require('node:path');
const {ask}=require('./guide');
const time=ms=>new Date(ms+8*3600_000).toISOString().slice(0,19).replace('T',' ');
const uuid=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/i.test(s);
function fail(message,code=400,extra={}){throw Object.assign(new Error(message),{http:code,extra})}
function need(ok,...args){if(!ok)fail(...args)}
function clean(v,n,min=0){
 need(typeof v==='string'&&v.trim().length>=min&&v.trim().length<=n&&!/[\x00-\x1f\x7F<>]/.test(v.trim()),'请核对输入格式和长度，不能含尖括号或控制字符。');
 return v.trim();
}
function integer(v,max,min=0){need(Number.isSafeInteger(v)&&v>=min&&v<=max,'请核对数量和价格。');return v}
const on=i=>!!i&&i.enabled&&['open','agency'].includes(i.status)&&i.stock!==0;
const presets=[
 ['roe','鱼籽炸酱面','碗',1800,'鲤鱼籽拌热干面，酱香带颗粒'],
 ['fish','财鱼烧梅','份',1200,'财鱼入馅，糯米吸足了鱼汤'],
 ['dry','热干面','碗',600,'芝麻酱拌面，经典过早'],
 ['beef','牛肉炸酱面','碗',1600,'牛肉配炸酱，浓郁咸香'],
 ['rice','香菇烧麦','份',800,'香菇配糯米，软糯鲜香'],
 ['drink','桂花米酒','杯',500,'带桂花香的甜饮，含酒精']
];
class Kitchen{
 constructor(dir,linkDir=''){
  this.linked=!!linkDir;
  if(dir!==':memory:')mkdirSync(dir,{recursive:true});
  this.db=new DatabaseSync(dir===':memory:'?dir:path.join(dir,this.linked?'linked17.sqlite':'order17.sqlite'));
  this.db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS menu(id TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS visits(id TEXT PRIMARY KEY, at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS orders(num INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, request TEXT UNIQUE NOT NULL, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS meta(id TEXT PRIMARY KEY, value TEXT);');
  this.bus=require('./link.cjs').openLink('17',linkDir,this.db);
  if(!this.get('SELECT * FROM meta WHERE id=?','generation'))this.transaction(()=>this.seed());
 }
 run(sql,...p){return this.db.prepare(sql).run(...p)}
 get(sql,...p){return this.db.prepare(sql).get(...p)}
 all(sql,...p){return this.db.prepare(sql).all(...p)}
 transaction(f){this.db.exec('BEGIN IMMEDIATE');try{const result=f();this.db.exec('COMMIT');return result}catch(e){this.db.exec('ROLLBACK');throw e}}
 get generation(){return this.get("SELECT value FROM meta WHERE id='generation'").value}
 seed(){
  this.run("INSERT OR REPLACE INTO meta VALUES('generation',?)",randomUUID());
  if(!this.linked)for(const [id,label,unit,price,note] of presets)this.store({id,label,unit,price,note,revision:1,enabled:true,status:'open',stock:null,supplier:''});
 }
 store(i){this.run('INSERT INTO menu VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',i.id,JSON.stringify(i))}
 items(){
  const menu=this.linked?this.bus.menu():this.all('SELECT data FROM menu ORDER BY rowid').map(r=>JSON.parse(r.data));
  return menu.map(i=>({...i,stock:i.stock??null}));
 }
 menu(){return {generation:this.generation,linked:this.linked,items:this.items()}}
 board(){
  const orders=this.all('SELECT data FROM orders ORDER BY num DESC').map(r=>JSON.parse(r.data));
  return {...this.menu(),orders,plans:this.bus.plans()};
 }
 edit(p){
  return this.transaction(()=>{
   if(p.generation)need(p.generation===this.generation,'演示已重置，请刷新。',409);
   const items=this.items(),old=items.find(i=>i.id===p.id);
   need(old?old.revision===p.revision:!p.id&&p.revision===0,'菜单已变化，请重新打开该菜品。',409);
   need(old||items.length<40,'本店最多保留 40 道菜，含下架。');
   if(old&&!this.linked&&p.expectedStock!==undefined)need(old.stock===p.expectedStock,'可售数量已变化，请重新打开并核对库存。',409);
   const input={...old,...p},label=clean(input.label,24,1);
   need(!items.some(i=>i.id!==p.id&&i.label.normalize('NFKC').toLowerCase()===label.normalize('NFKC').toLowerCase()),'菜单里已经有这个名字了。');
   const item={id:p.id||undefined,label,unit:clean(input.unit,6,1),price:integer(input.price,999999,1),note:clean(input.note??'',60),revision:p.revision,
    enabled:input.enabled??true,status:input.status??'open',supplier:input.status==='agency'?clean(input.supplier,24,1):''};
   need(typeof item.enabled==='boolean'&&['open','waiting','agency','preorder','sold'].includes(item.status),'请核对上下架和销售状态。');
   if(this.linked){
    need(input.stock==null,'联动菜单由店主控制供应，暂不支持限量。');
    try{return {item:this.bus.save(item)}}catch(e){fail('联动菜单未保存，请刷新后核对名称、供应状态及版本。',409)}
   }
   need(['open','sold'].includes(item.status),'独立点单仅接收在售或售罄设置。');
   item.stock=input.stock==null?null:integer(input.stock,9999);
   if(item.stock===0)item.status='sold';
   item.id ||= randomUUID();item.revision++;
   this.store(item);return {item};
  });
 }
 visit(){
  const visit=randomUUID(),at=Date.now();
  this.run('DELETE FROM visits WHERE at<?',at-24*3600_000);
  this.run('INSERT INTO visits VALUES(?,?)',visit,at);
  return {visit,at};
 }
 recommend(q){return ask(clean(q,100,1),this.items().filter(i=>i.enabled))}
 quote(p){
  need(Array.isArray(p.lines)&&p.lines.length>0&&p.lines.length<=40,'请先选择菜品。');
  const menu=new Map(this.items().map(i=>[i.id,i])),seen=new Set(),diff=[],lines=[];
  let total=0;
  for(const l of p.lines){
   need(l&&typeof l.id==='string'&&!seen.has(l.id),'菜品重复或缺少编号。');seen.add(l.id);
   const i=menu.get(l.id),qty=integer(l.qty,99,1);
   let reason='';
   if(!on(i))reason=!i?.enabled?'已下架':i.status==='preorder'?'仅预售，请去熟客端预订':i.status==='waiting'?'暂未开售':'已售罄';
   else if(i.stock!=null&&qty>i.stock)reason='仅剩 '+i.stock+' '+i.unit;
   else if(l.price!==i.price)reason='价格已调整';
   else if(l.revision!==i.revision||l.label!==i.label||l.unit!==i.unit)reason='菜品资料已更新';
   if(reason){diff.push({id:l.id,reason,item:i});continue}
   total+=qty*i.price;
   lines.push({id:i.id,label:i.label,price:i.price,unit:i.unit,revision:i.revision,qty,supplier:i.supplier||''});
  }
  if(diff.length)fail('菜单已变化，请重新核对。',409,{diff});
  need(total<=1e9,'单笔金额过大，请分单。');
  return {lines,total};
 }
 put(o){this.run('UPDATE orders SET data=? WHERE id=?',JSON.stringify(o),o.id)}
 getOrder(id){
  const row=this.get('SELECT data FROM orders WHERE id=?',clean(id,64,1));
  need(row,'取餐号不存在，演示可能已被重置。',404);return JSON.parse(row.data);
 }
 receipt(requestId){
  need(uuid(requestId),'请核对凭据。');
  const row=this.get('SELECT data FROM orders WHERE request=?',requestId);
  need(row,'没有找到这张小票。',404);return {order:JSON.parse(row.data)};
 }
 order(p){
  return this.transaction(()=>{
   const {requestId,visit,mode}=p;
   need(uuid(requestId)&&uuid(visit),'点单凭据无效，请重新扫码。');
   const prev=this.get('SELECT data FROM orders WHERE request=?',requestId);
   if(prev){const order=JSON.parse(prev.data);need(order.visit===visit,'此单号已被使用。',409);return {order,replay:true}}
   const v=this.get('SELECT at FROM visits WHERE id=?',visit);
   need(v&&Date.now()-v.at<86400_000,'页面已过期，请重新扫码。',410);
   need(['堂食','打包'].includes(mode),'请选择堂食或打包。');
   const remark=clean(p.remark??'',60),memberId=p.memberId||'';
   need(memberId===''||(this.linked&&['M001','M002'].includes(memberId)),'请选择模拟会员或散客。');
   const {lines,total}=this.quote(p);
   if(p.total!==undefined)need(total===p.total,'订单金额已变化，请重新核对。',409);
   if(!this.linked){
    const current=new Map(this.items().map(i=>[i.id,i]));
    for(const l of lines){
     const i=current.get(l.id);
     if(i.stock===null)continue;
     i.stock-=l.qty;if(!i.stock){i.status='sold';i.revision++}
     this.store(i);
    }
   }
   const at=Date.now(),id='TX17-'+randomUUID();
   const num=this.run('INSERT INTO orders(id,request,data) VALUES(?,?,?)',id,requestId,'{}').lastInsertRowid;
   const order={id,num:'A'+String(num).padStart(3,'0'),requestId,visit,opened:v.at,at,time:time(at),mode,memberId,lines,remark,total,status:'new',seen:null,history:[{at,status:'new'}],sync:''};
   this.put(order);return {order};
  });
 }
 seen(ids){
  need(Array.isArray(ids)&&ids.length<=100,'回执数量有误。');
  return this.transaction(()=>{
   const now=Date.now();
   return {seen:ids.map(id=>{const o=this.getOrder(id);if(!o.seen){o.seen=now;this.put(o)}return {id,seen:o.seen}})};
  });
 }
 flush(){
  if(!this.linked)return {pending:0};
  let pending=0;
  const list=this.all("SELECT data FROM orders WHERE json_extract(data,'$.sync')='pending' ORDER BY num");
  for(const row of list){
   const o=JSON.parse(row.data);
   const record={id:o.id,time:time(o.paidAt),memberId:o.memberId,lines:o.lines.map(({id,label,qty,unit,price})=>({id,label,qty,unit,price})),paid:o.total,status:'paid'};
   try{
    // 退款可能紧随离线成交，先重放对应原单。两步都以相同源单号幂等。
    if(o.status==='paid'||!o.syncedPaid)this.bus.sale(record);
    if(o.status==='refunded')this.bus.sale({...record,status:'refunded'});
    o.sync='done';o.syncedPaid=true;
    this.run("UPDATE orders SET data=? WHERE id=? AND data=?",JSON.stringify(o),o.id,row.data);
   }catch{pending++}
  }
  return {pending};
 }
 stage(p){
  const o=this.transaction(()=>{
   const order=this.getOrder(p.id);
   if(order.status===p.status)return order;
   const steps={new:['making','paid','cancelled'],making:['paid','cancelled'],paid:['refunded']};
   need(steps[order.status]?.includes(p.status),'这张小票状态已变化，请刷新。',409);
   const at=Date.now();
   order.seen ||= at;order.status=p.status;order.history.push({at,status:p.status});
   if(p.status==='paid')order.paidAt=at;
   if(this.linked&&['paid','refunded'].includes(p.status))order.sync='pending';
   this.put(order);return order;
  });
  if(o.sync==='pending')this.flush();
  return {order:this.getOrder(o.id)};
 }
 reset(p){
  need(!this.linked&&p.confirm===true&&p.generation===this.generation,'仅允许清空当前独立演示。',409);
  this.transaction(()=>{this.db.exec('DELETE FROM orders;DELETE FROM menu;DELETE FROM visits;');this.seed()});
  return this.menu();
 }
 close(){this.db.close();this.bus.close()}
}
module.exports={Kitchen,fail,need,time};
