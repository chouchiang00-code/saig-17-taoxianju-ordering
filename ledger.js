'use strict';
const {DatabaseSync}=require('node:sqlite'),{randomUUID,createHash,scryptSync,timingSafeEqual}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),{openLink}=require('./link.cjs'),{now,move,check,date,report,estimate}=require('./plan'),{parse}=require('./parser');
const baseMenu=[['roe','鱼籽炸酱面','碗',1800],['fish','财鱼烧梅','份',1200],['dry','热干面','碗',600],['beef','牛肉炸酱面','碗',1600],['rice','香菇烧麦','份',800],['drink','桂花米酒','杯',500]].map(([id,label,unit,price])=>({id,label,unit,price,enabled:true}));
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function value(t,n){check(typeof t==='string'&&t.trim().length&&t.length<=n&&!/[\p{Cc}<>]/u.test(t),'请填完整信息，不使用控制符或尖括号');return t.trim()}
function demo(day){
 const rows=[];
 for(let i=29;i>=0;i--){
  const d=move(day,-i),counts=[i?25+(i*13%11):26,12+i*3%10,9+i*7%15,5+i*3%5,5+i*5%12,10+i*3%13];
  baseMenu.forEach((m,j)=>rows.push({day:d,time:d+' 0'+(6+j%4)+':1'+j+':00',source:'样例',kind:'sale',id:'MOCK-'+d+'-'+j,item:m.id,label:m.label,qty:counts[j],unit:m.unit,amount:m.price*counts[j],price:m.price,status:'paid',text:!i&&!j?'演示扫码汇总，26 碗已记':'模拟销售 · '+m.label}));
  [['鱼籽',16000+i*80],['糯米',5400+i*50],['面条',12000+i*70]].forEach(([label,amount],j)=>rows.push({day:d,time:d+' 05:2'+j+':00',source:'样例',id:'PO-'+d+'-'+j,kind:'buy',label,qty:1,unit:'笔',amount,status:'paid',text:'模拟进货 · '+label}));
 }
 return rows;
}
function imported(orders){
 return orders.filter(o=>o.source!=='18').flatMap(o=>{
  const full=o.lines.reduce((n,l)=>n+l.price*l.qty,0);let due=o.paid,subtotal=0;
  return o.lines.map((l,i)=>{
   subtotal+=l.price*l.qty;
   const amount=i===o.lines.length-1?due:Math.round(subtotal*o.paid/(full||1))-(o.paid-due);due-=amount;
   return {id:o.source+'/'+o.id+'/'+i,order:o.id,day:o.time.slice(0,10),time:o.time,source:o.source,kind:'sale',item:l.id,label:l.label,qty:l.qty,unit:l.unit,price:l.price,amount,status:o.status,text:'#'+o.source+' 自动入账 · '+o.id};
  });
 });
}
class Book{
 constructor(dir,link=process.env.TAO_LINK_DIR){
  fs.mkdirSync(dir,{recursive:true});const db=this.db=new DatabaseSync(path.join(dir,'陶仙居记账.sqlite'));
  db.exec('PRAGMA busy_timeout=5000;CREATE TABLE IF NOT EXISTS owners(name TEXT PRIMARY KEY,salt TEXT,key BLOB); CREATE TABLE IF NOT EXISTS accounts(owner TEXT PRIMARY KEY,book TEXT NOT NULL);');
  this.bus=openLink('18',link,db);this.active=this.bus.enabled?'联动演示':'演示账本';
  this.tx(()=>{if(!this.read(this.active))this.write(this.active,this.seed(this.active))});
 }
 tx(fn){
  this.db.exec('BEGIN IMMEDIATE');try{const v=fn();this.db.exec('COMMIT');return v}catch(e){this.db.exec('ROLLBACK');throw e}
 }
 close(){this.bus.close();this.db.close()}
 seed(owner){return {version:randomUUID(),menu:baseMenu,rows:owner==='演示账本'?demo(now().slice(0,10)):[],plans:[],requests:{}}}
 read(owner){const r=this.db.prepare('SELECT book FROM accounts WHERE owner=?').get(owner);return r?JSON.parse(r.book):null}
 write(owner,b){this.db.prepare('INSERT INTO accounts VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET book=excluded.book').run(owner,JSON.stringify(b))}
 login({mode,name,password}){
  name=value(name,18);check(!['演示账本','联动演示'].includes(name)&&typeof password==='string'&&password.length>=8&&password.length<=80,'自建账户需用独立名称，密码 8 至 80 位');
  const old=this.db.prepare('SELECT * FROM owners WHERE name=?').get(name),salt=old?.salt||randomUUID(),key=scryptSync(password,salt,32);
  if(mode==='create'){
   check(!old,'这个账户已存在，请直接登录');
   this.tx(()=>{this.db.prepare('INSERT INTO owners VALUES(?,?,?)').run(name,salt,key);this.write(name,this.seed(name))});
  }else check(old&&timingSafeEqual(old.key,key),'账户或密码有误');
  return name;
 }
 state(owner,end,n=1,b=this.read(owner)){
  const linked=owner==='联动演示'&&this.bus.enabled,day=now().slice(0,10);
  const menu=linked?this.bus.menu():b.menu;
  const rows=[...b.rows,...linked?imported(this.bus.sales()):[]].sort((a,b)=>b.time.localeCompare(a.time));
  const plans=linked?this.bus.plans():b.plans;
  check([1,7,30].includes(n),'请选择日报、七天周报或三十天');
  const revision=hash([owner,b.version,day,menu,rows,plans]);
  return {owner,private:owner!==this.active,linked,day,menu,rows,plans,revision,today:report(rows,day),summary:report(rows,end?date(end):day,n)};
 }
 parse(owner,p){
  const state=this.state(owner),res=parse(p.text,state.menu);
  for(const e of res.entries)if(e.kind==='sale'&&e.item){
   const existing=state.rows.filter(r=>r.day===state.day&&r.status==='paid'&&r.item===e.item&&r.unit===e.unit);
   e.booked=existing.reduce((n,r)=>n+r.qty,0);e.auto=existing.filter(r=>['17','21'].includes(r.source)||r.text.startsWith('演示扫码')).reduce((n,r)=>n+r.qty,0);
   if(e.mode==='daily')res.hints.push('今天已记 '+e.booked+' '+e.unit+'，确认后只记差额。');
   else if(e.auto)res.hints.push('含扫码等自动入账 '+e.auto+' '+e.unit+'，请核对是额外销售还是全日总数。');
   if(Number.isFinite(e.scan)&&e.scan!==e.auto)res.hints.push('口述扫码量和已导入量不同，请先核对已有记录。');
  }
  return {...res,revision:state.revision};
 }
 action(owner,op,p){
  return this.tx(()=>{
   const b=this.read(owner),s=this.state(owner,null,1,b),t=now(),key='r/'+p.requestId;
   if(op==='commit'){
    check(typeof p.requestId==='string'&&/^[\w-]{8,80}$/.test(p.requestId),'缺少本次请求编号');
    if(b.requests[key]){check(b.requests[key]===hash(p),'同一编号不可变更内容');return {repeated:true,added:0}}
   }
   if(op!=='plan'||p.revision)check(s.revision===p.revision,'账本已变化，请刷新后重新核对。');
   let result={};
   if(op==='reset'){
    check(owner==='演示账本'&&p.confirm===true,'只能重置独立演示账本');this.write(owner,this.seed(owner));return {reset:true};
   }
   if(op==='commit'){
    check(Array.isArray(p.entries)&&p.entries.length>0&&p.entries.length<=16,'每次可核对 1 到 16 条明细');
    const text=value(p.text,300),raw=p.raw?value(p.raw,300):'',added=[],seen=new Set();
    for(const e of p.entries){
     const sale=e.kind==='sale',m=sale?s.menu.find(x=>x.id===e.item):null;
     check(sale||e.kind==='buy','请确认销售或进货');
     check(!sale||m&&m.unit===e.unit,'菜品或单位与当前菜单不符，请手动核对');
     check(!sale||['extra','daily'].includes(e.mode),'请确认本次数量或全天总数');
     check(typeof e.qty==='number'&&Number.isFinite(e.qty)&&Math.abs(e.qty*1000-Math.round(e.qty*1000))<1e-8,'数量最多三位小数');
     check(typeof e.qty==='number'&&e.qty>0&&e.qty<=99999&&(!sale||Number.isInteger(e.qty)),'请补全数量，销售仅记正整数');
     let qty=e.qty;
     if(sale){
      check(!seen.has(e.item),'同一道菜请合并为一条或分次确认');seen.add(e.item);
      if(e.mode==='daily'){
       const today=s.rows.filter(r=>r.kind==='sale'&&r.item===e.item&&r.unit===e.unit&&r.status==='paid'&&r.day===s.day);
       if(Number.isFinite(e.scan)){
        const auto=today.filter(r=>['17','21'].includes(r.source)||r.text.startsWith('演示扫码')).reduce((n,r)=>n+r.qty,0);
        check(e.scan===auto,'扫码量与现有账本不符，请先同步数据或调整口述内容。');
       }
       qty-=today.reduce((n,r)=>n+r.qty,0);
       check(qty>=0,'总量小于已记销量，请核对明细或先撤销错单。');
       if(!qty)continue;
      }
     }
     const amount=sale?qty*m.price:e.amount;
     if(sale&&e.mode==='extra'&&e.amount!==m.price*e.qty)throw Error('销售金额和菜单价不同，请核对数量或更新菜单价格。');
     check(Number.isSafeInteger(amount)&&amount>0&&amount<=1e9,'请核对金额，需大于零，最多两位小数');
     const row={id:randomUUID(),kind:e.kind,item:m?.id,label:m?.label||value(e.label,24),unit:m?.unit||value(e.unit,6),qty,amount,price:m?.price,status:'paid',source:'18',day:s.day,time:t,text,raw,mode:e.mode||'',requestId:p.requestId};
     if(s.linked&&sale)this.share(row);
     added.push(row);
    }
    b.requests[key]=hash(p);b.rows.push(...added);result={added:added.length,rows:added};
   }else if(op==='void'){
    const row=b.rows.find(x=>x.id===p.id&&x.source==='18');
    check(row&&row.status==='paid','只能撤销本账户录入且尚未撤销的流水');
    row.status='cancelled';row.closedAt=t;if(s.linked&&row.kind==='sale')this.share(row);
   }else if(op==='menu'){
    check(!s.linked,'请在 #17 或 #21 管理共享菜单');
    const item=p.id?b.menu.find(m=>m.id===p.id):{id:randomUUID(),enabled:true};
    check(item&&Number.isInteger(p.price)&&p.price>0&&p.price<=9999999,'请核对单价，最多两位小数');
    const label=value(p.label,24),unit=value(p.unit,6);
    check(!b.menu.some(x=>x.id!==item.id&&x.label===label),'已有同名菜品');
    if(item.unit!==unit)b.plans=b.plans.filter(x=>x.id!==item.id);
    Object.assign(item,{label,unit,price:p.price});
    if(!p.id){check(b.menu.length<40,'每本最多 40 道菜品');b.menu.push(item)}
   }else if(op==='plan'){
    const v=estimate(s,p);check(!v.custom,'情景试算不写入正式建议，请先带入账本');
    const plan={id:p.id,day:v.day,qty:v.qty,reason:v.reason};
    if(s.linked)this.bus.plan(plan);else b.plans=[...b.plans.filter(x=>x.id!==p.id),plan];
    result={...plan,plan};
   }else throw Error('操作不存在');
   this.write(owner,b);return result;
  });
 }
 share(row){this.bus.sale({id:row.id,time:row.time,lines:[{id:row.item,label:row.label,unit:row.unit,qty:row.qty,price:row.price}],paid:row.amount,status:row.status,memberId:''})}
}
module.exports={Book,baseMenu,demo};
