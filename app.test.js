'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),path=require('node:path'),fs=require('node:fs'),os=require('node:os'),{randomUUID}=require('node:crypto');
const {Book,baseMenu}=require('./ledger'),{parse,number}=require('./parser'),{estimate,move}=require('./plan'),{start}=require('./server'),{openLink}=require('./link.cjs');
const dir=()=>fs.mkdtempSync(path.join(os.tmpdir(),'Tao18-'));
test('中文数字、普通话金额与小数',()=>{
 assert.deepEqual(['十','十二','二十三','三百零五','一百二','四千二','两','32','七点五'].map(number),[10,12,23,305,120,4200,2,32,7.5]);
 assert.equal(parse('买鸡蛋花九块五毛三分',baseMenu).entries[0].amount,953);
});
test('同句收入、支出及口述更正',()=>{
 const v=parse('今天鱼籽面卖了三十二碗，买鱼籽花一百二。更正，面是二十三碗',baseMenu);
 assert.deepEqual(v.entries.map(x=>[x.kind,x.label,x.qty,x.unit,x.amount]),[['sale','鱼籽炸酱面',23,'碗',41400],['buy','鱼籽',1,'笔',12000]]);
});
test('别名、陌生菜单、自主输入缺项、历史和退款分流',()=>{
 assert.equal(parse('卖了五份烧麦',baseMenu).entries[0].item,'fish');
 assert.equal(parse('热干面卖了几碗',baseMenu).entries[0].qty,null);
 assert.equal(parse('香椿饼三份',baseMenu).entries[0].item,'');
 assert.equal(parse('凉拌藕片卖了七盒',[...baseMenu,{id:'lotus',label:'凉拌藕片',unit:'盒',price:725}]).entries[0].amount,5075);
 for(const t of ['昨天三碗','退货两箱','明天卖三碗','取消一单'])assert.throws(()=>parse(t,baseMenu))
});
test('按独立逐行合计比对跨周日报、周报、30 天，原始演示流水 270 条',t=>{
 const b=new Book(dir(),null);t.after(()=>b.close());const s=b.state(b.active);
 assert.equal(new Set(s.rows.map(r=>r.day)).size,30);assert.equal(s.rows.length,270);
 assert.deepEqual([s.today.sales,s.today.buy,s.today.net],[83600,33400,50200]);
 for(const span of [1,7,30])for(const offset of [0,-1,-6,-19]){
  const end=move(s.day,offset),sum=b.state(b.active,end,span).summary;
  const rows=s.rows.filter(x=>Date.parse(end)-Date.parse(x.day)>=0&&Date.parse(end)-Date.parse(x.day)<span*86400000);
  const add=k=>rows.filter(r=>r.kind===k).reduce((a,r)=>a+r.amount,0);
  assert.deepEqual([sum.sales,sum.buy,sum.net,sum.count],[add('sale'),add('buy'),add('sale')-add('buy'),rows.length]);
 }
 console.log('近七日核对',b.state(b.active,s.day,7).summary)
});
test('甲日 33 乙日 27，雨天 30，较晚售罄 31，矛盾条件拒绝',t=>{
 const b=new Book(dir(),null);t.after(()=>b.close());const s=b.state(b.active),p={id:'roe',sold:30,similar:30,soldAt:'09:00',asks:6};
 assert.deepEqual([{}, {soldAt:'',asks:0,left:5},{weather:'rain'},{soldAt:'12:00'}].map(x=>estimate(s,{...p,...x}).qty),[33,27,30,31]);
 assert.throws(()=>estimate(s,{...p,left:5}));assert.equal(b.state(b.active).revision,s.revision);
 assert.throws(()=>b.action(b.active,'plan',p));
});
test('同日累计补差额，重复确认和重说不重记',t=>{
 const b=new Book(dir(),null);t.after(()=>b.close());const o=b.active,text='鱼籽面总共卖了三十碗，扫码二十六碗';
 const req=()=>({...b.parse(o,{text}),text,requestId:randomUUID()});const x=req();
 assert.equal(b.action(o,'commit',x).rows[0].qty,4);assert.equal(b.action(o,'commit',x).repeated,true);assert.equal(b.action(o,'commit',req()).added,0);
 assert.equal(b.state(o).today.sales,90800)
});
test('修改价格保留历史，过期确认、负数、缺项、金额异常均拦截，事务整批回滚',t=>{
 const b=new Book(dir(),null);t.after(()=>b.close());const o=b.active,text='热干面卖了三碗';
 const req=()=>({...b.parse(o,{text}),text,requestId:randomUUID()});const stale=req();
 b.action(o,'menu',{...baseMenu[2],price:777,revision:stale.revision});assert.throws(()=>b.action(o,'commit',stale));assert.equal(b.state(o).rows.find(x=>x.item==='dry').price,600);
 const initial=b.state(o).today;
 for(const entry of [{qty:-1},{amount:1},{qty:1.3},{item:'missing'},{unit:'包'},{kind:'buy',label:'',unit:'笔',qty:1,amount:1}]){
  const x=req();Object.assign(x.entries[0],entry);x.entries.unshift({kind:'buy',label:'油',unit:'斤',qty:2,amount:3300});
  assert.throws(()=>b.action(o,'commit',x));assert.deepEqual(b.state(o).today,initial)
 }
});
test('两端传入有效交易、折扣、撤销，口述销售与明日建议可反向读取，个人账隔离',t=>{
 const d=dir(),b=new Book(path.join(d,'18'),d),o=b.active,a=openLink('17',d),c=openLink('21',d);
 t.after(()=>{a.close();b.close();c.close()});
 const t0=b.state(o).day+' 08:30:00',lines=[{id:'roe',label:'鱼籽炸酱面',qty:2,price:1800,unit:'碗'},{id:'dry',label:'热干面',qty:1,price:600,unit:'碗'}];
 const p={id:'123',time:t0,status:'paid',paid:4200,lines};
 a.sale(p);a.sale(p);c.sale({...p,paid:3701});assert.equal(b.state(o).today.sales,7901);
 c.sale({...p,paid:3701,status:'refunded'});assert.equal(b.state(o).today.sales,4200);
 const own=b.login({name:'店主丙',mode:'create',password:randomUUID()});assert.equal(b.state(own).today.sales,0);
 const text='鱼籽面总共卖了五碗，扫码两碗';
 const x=b.action(o,'commit',{...b.parse(o,{text}),text,requestId:randomUUID()});assert.equal(x.rows[0].qty,3);
 assert.equal(c.sales().find(r=>r.source==='18').paid,5400);assert.equal(b.state(o).today.sales,9600);
 b.action(o,'plan',{id:'roe',weather:'normal'});assert.equal(a.plans()[0].qty,5);
 b.action(o,'void',{id:x.rows[0].id,revision:b.state(o).revision});assert.equal(c.sales().find(r=>r.source==='18').status,'cancelled');assert.equal(b.state(o).today.sales,4200);
 assert.throws(()=>b.action(o,'reset',{confirm:true,revision:b.state(o).revision}));
});
test('本地 HTTP 分账户、口令、Origin、并发、断线重试及重启恢复',async t=>{
 const d=dir();let app=await start({dir:d,link:null});t.after(async()=>await app.close());
 const query=async(op,p,cookie='',headers={})=>{
 const r=await fetch('http://127.0.0.1:'+app.port+'/api/'+op,{method:p?'POST':'GET',headers:{cookie,'content-type':'application/json',...headers},body:p?JSON.stringify(p):undefined});
 return {...await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}};
 const pass={name:'阿江',password:randomUUID()},a=await query('login',{mode:'create',...pass}),b=await query('login',{mode:'create',...pass,name:'秋叶'});
 assert.ok(a.cookie&&b.cookie);assert.equal((await query('login',{...pass,password:randomUUID()})).ok,false);
 const text='卖了四碗热干面',x=await query('parse',{text},a.cookie);
 const body={revision:x.revision,entries:x.entries,text,requestId:randomUUID()};assert.equal((await query('commit',body,b.cookie)).ok,false);
 assert.equal((await query('commit',body,a.cookie,{Origin:'https://not.local'})).ok,false);
 const answers=await Promise.all(Array.from({length:10},()=>query('commit',body,a.cookie)));
 assert.equal(answers.filter(x=>x.added===1).length,1);assert.equal(answers.filter(x=>x.repeated).length,9);
 assert.equal((await query('state',null,a.cookie)).today.sales,2400);assert.equal((await query('state',null,b.cookie)).today.sales,0);
 const dem=await query('state');await query('reset',{confirm:true,revision:dem.revision});assert.equal((await query('state',null,a.cookie)).today.sales,2400);
 await query('logout',{},a.cookie);assert.equal((await query('state',null,a.cookie)).owner,'演示账本');
 await app.close();app=await start({dir:d,link:null});const aa=await query('login',pass);
 assert.equal((await query('state',null,aa.cookie)).today.sales,2400);
});
test('静音、非 PCM 长度、超限音频拒绝',()=>{
 for(const b of [Buffer.alloc(1),Buffer.alloc(1120002),Buffer.alloc(32000)])assert.throws(()=>require('./asr').recognize(b));
});
