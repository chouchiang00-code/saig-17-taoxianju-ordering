'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite'),{classify,guard,mask}=require('./analysis'),{localModel}=require('./local-model');
const samples=fs.readFileSync(path.resolve(__dirname,'samples/reviews.tsv'),'utf8').trim().split(/\r?\n/).slice(1).map(row=>row.split('\t'));
const now=()=>new Date(Date.now()+28800000).toISOString().slice(0,19).replace('T',' ');
function check(v,message,status=400){if(!v)throw Object.assign(Error(message),{status})}
function start({port=0,dir=path.resolve(__dirname,'.local')}={}){
 fs.mkdirSync(dir,{recursive:true});
 const db=new DatabaseSync(path.join(dir,'口碑簿.sqlite')),ai=localModel(),tokens=new Map();
 db.exec('PRAGMA busy_timeout=4000;CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY AUTOINCREMENT,sample TEXT,body TEXT UNIQUE,stamp TEXT,draft TEXT,source TEXT,revision INTEGER,read INTEGER,final TEXT,receipt TEXT,sent TEXT,corrected TEXT);CREATE TABLE IF NOT EXISTS log(id INTEGER,stamp TEXT,event TEXT)');
 const query=(s,...a)=>db.prepare(s).all(...a),one=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a);
 function tx(fn){db.exec('BEGIN IMMEDIATE');try{const x=fn();db.exec('COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}}
 function log(id,event){run('INSERT INTO log VALUES(?,?,?)',id,now(),event)}
 function add(text,sample=null){
  const body=mask(text.trim());check(body&&body.length<=600,'每条评价须为 1–600 字');
  const old=one('SELECT id FROM items WHERE body=?',body);if(old)return {duplicate:true,id:old.id};
  const a=classify(body),r=run("INSERT INTO items(sample,body,stamp,draft,source,revision,read) VALUES(?,?,?,?,'本机规则',1,0)",sample,body,now(),a.draft);
  log(r.lastInsertRowid,'已导入 · '+a.label+(a.label==='差评'?' · 提醒店主':''));return {id:r.lastInsertRowid,bad:a.label==='差评'};
 }
 function reset(){tx(()=>{db.exec('DELETE FROM items;DELETE FROM log');for(const [id,,text] of samples)add(text,id)});tokens.clear()}
 if(!one('SELECT id FROM items'))reset();
 function state(){
  const rows=query('SELECT * FROM items ORDER BY id DESC').map(r=>{
   const a=classify(r.body),ref=r.sample?samples.find(x=>x[0]===r.sample)[1]:null;
   return {...r,...a,detected:a.label,label:r.corrected||a.label,seed:a.draft,draft:r.draft,ref,events:query('SELECT stamp,event FROM log WHERE id=? ORDER BY rowid DESC',r.id)};
  });
  return {rows,clock:now(),version:one('SELECT max(rowid) AS v FROM log').v+'-'+rows[0].id};
 }
 function revision(p){
  const r=one('SELECT * FROM items WHERE id=?',p.id);
  check(r&&!r.receipt&&r.revision===p.revision,'已回执或记录有更新，请刷新核对。',409);return r;
 }
 function update(p,op){
  const r=revision(p);let draft=String(p.draft??r.draft).trim();
  if(op==='read'){run('UPDATE items SET read=1,revision=revision+1 WHERE id=?',r.id);log(r.id,'店主已查看提醒');return {}}
  if(op==='correct'){
   check(['好评','中评','差评'].includes(p.label),'请选择分类');
   run('UPDATE items SET corrected=?,read=0,revision=revision+1 WHERE id=?',p.label,r.id);log(r.id,'店主复核为'+p.label+' · 请同步检查草稿');return {};
  }
  if(op==='preview'||op==='save'){
   check(!guard(draft),guard(draft));
   if(op==='preview'&&r.corrected&&r.corrected!==classify(r.body).label&&r.source!=='店主编辑')check(draft!==r.draft,'分类已改判，请修改原稿后重新预览。');
   const source=draft===r.draft?r.source:'店主编辑';
   const change=op==='save'||draft!==r.draft;
   if(change){run('UPDATE items SET draft=?,source=?,revision=revision+1 WHERE id=?',draft,source,r.id);log(r.id,'保存草稿 · '+source)}
   if(op==='save')return {};
   const token=randomUUID();
   for(const [k,v] of tokens)if(v.id===r.id||Date.now()>v.until)tokens.delete(k);
   const review={id:r.id,revision:r.revision+Number(change),draft,until:Date.now()+120000};
   tokens.set(token,review);return {review:{...review,token}};
  }
  check(op==='send'||op==='cancel','操作不存在',404);
  const t=tokens.get(p.token);check(t&&t.id===r.id&&t.revision===p.revision&&t.draft===r.draft&&t.until>=Date.now(),'预览失效，请再核对一次。',409);
  if(op==='cancel'){tokens.delete(p.token);log(r.id,'取消确认 · 未发送');return {}}
  check(p.confirmed===true&&p.draft===t.draft&&!guard(t.draft),'需要店主确认原稿，修改后须重新预览。',409);
  const receipt='LOCAL-'+randomUUID().slice(0,8).toUpperCase();
  run('UPDATE items SET read=1,final=?,receipt=?,sent=?,revision=revision+1 WHERE id=?',r.draft,receipt,now(),r.id);
  tokens.delete(p.token);log(r.id,'店主已确认 · 本机模拟回执 '+receipt);return {receipt};
 }
 let working=false;
 async function rewrite(p){
  const r=revision(p),a=classify(r.body);check(!r.corrected||r.corrected===a.label,'分类已改判，请由店主手动调整回复。');check(!working,'本机正在润色，请稍后再试。',409);
  working=true;
  try{
   const result=await ai.generate([{role:'system',content:'你是武汉陶仙居店主。仅把所给草稿改写成自然、克制、针对具体问题的中文回复，40到90字。只根据草稿，不猜当前库存和原因，不留联系方式，必须保留原稿的具体餐品名和原有动作，不添加新动作或事实。绝不加入客服或补足、补发、退款等动作，不能声称已经核实，不求好评。只输出一个含reply字符串的JSON对象。'},{role:'user',content:a.draft}],{type:'object',properties:{reply:{type:'string'}},required:['reply']});
   const draft=result.plan.reply?.trim();check(!guard(draft)&&draft.length>=12&&!['小票','装袋','门口','取餐','封口','照片','分装','售罄','口味','明天'].some(x=>draft.includes(x)&&!a.draft.includes(x)),'模型草稿未通过检查，已保留原稿。');
   tx(()=>{revision(p);run('UPDATE items SET draft=?,source=?,revision=revision+1 WHERE id=?',draft,result.model,r.id);log(r.id,'润色候选 · '+result.model)});
   return {model:result.model};
  }catch(e){if(e.status)throw e;throw Object.assign(Error('本机模型不可用或超时，原稿保留，可直接编辑。'),{status:503})}finally{working=false}
 }
 const server=http.createServer(async(req,res)=>{
  const respond=(status,x)=>{res.writeHead(status,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(x))};
  try{
   res.setHeader('Cache-Control','no-store');res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
   check(req.headers.host==='127.0.0.1:'+req.socket.localPort&&(!req.headers.origin||req.headers.origin==='http://'+req.headers.host),'仅限本机同源操作',403);
   const url=req.url.split('?')[0];
   if(req.method==='GET'&&['/','/app.js','/style.css','/seal.svg'].includes(url)){
    const f=url==='/'?'index.html':url.slice(1);res.setHeader('Content-Type',({html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'})[f.split('.')[1]]+';charset=utf-8');return res.end(fs.readFileSync(path.join(__dirname,'public',f)));
   }
   if(url==='/api/state'&&req.method==='GET')return respond(200,{ok:true,...state()});
   check(req.method==='POST'&&url.startsWith('/api/')&&req.headers['content-type']?.startsWith('application/json'),'仅支持本机 JSON 操作',400);
   let raw='';req.setEncoding('utf8');for await(const c of req){raw+=c;check(raw.length<80000,'请分批导入。')}
   let p;try{p=JSON.parse(raw)}catch{check(false,'无法读取输入。')}
   check(p&&typeof p==='object','输入为空');
   const op=url.slice(5);let output={};
   if(op==='import'){
    check(typeof p.text==='string','请输入模拟评价。');
    const texts=p.text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);check(texts.length&&texts.length<=100,'每批 1–100 条，每行一条。');
    const items=tx(()=>texts.map(t=>add(t)));output={id:(items.find(i=>i.bad)||items[0]).id,added:items.filter(i=>!i.duplicate).length,alerts:items.filter(i=>i.bad).length};
   }else if(op==='reset'){check(p.confirmed===true,'请确认重置');reset()}
   else if(op==='rewrite')output=await rewrite(p);
   else output=tx(()=>update(p,op));
   respond(200,{ok:true,...output});
  }catch(e){respond(e.status||500,{ok:false,message:e.status?e.message:'本机账本暂不可用，请重新打开。'})}
 });
 return new Promise((resolve,reject)=>{
  server.once('error',e=>{db.close();reject(e)});
  server.listen(port,'127.0.0.1',()=>resolve({port:server.address().port,close:async()=>{ai.close();server.closeAllConnections();await new Promise(r=>server.close(r));db.close()}}))
 });
}
module.exports={start};
async function launch(){
 for(let port=Number(process.env.TAO19_PORT||9239);;port+=100){
  try{return await start({port,dir:process.env.TAO19_DATA||undefined})}
  catch(e){if(process.env.TAO19_PORT||!['EADDRINUSE','EACCES'].includes(e.code)||port>=65400)throw e}
 }
}
if(require.main===module)launch().then(app=>{
 const url='http://127.0.0.1:'+app.port+'/';console.log('陶仙居 · 口碑簿  '+url+'   关闭请按 Ctrl+C');
 if(process.argv.includes('--open')&&process.env.TAO19_NO_OPEN!=='1')require('node:child_process').spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'}).on('error',()=>console.log('请手动打开上面的网址'));
 process.on('SIGINT',()=>app.close());
}).catch(e=>{console.error('启动失败',e.message);process.exitCode=1});
