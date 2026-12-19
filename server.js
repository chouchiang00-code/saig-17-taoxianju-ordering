'use strict';
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),{randomUUID}=require('node:crypto'),{spawn}=require('node:child_process');
const {execFile}=require('node:child_process'),os=require('node:os');
const databaseId=folder=>require('node:crypto').createHash('sha256').update(path.resolve(folder)).digest('hex').slice(0,24);
const {Book}=require('./ledger'),{check,estimate}=require('./plan'),{recognize}=require('./asr');
const pageDir=path.join(__dirname,'public'),assets={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/audio.js':'audio.js','/mark.svg':'mark.svg','/poster.svg':'poster.svg'};
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'};
async function start({dir,port=0,link=process.env.TAO_LINK_DIR}={}){
 const folder=dir||path.join(link||__dirname,link?'18':'.local');
 const book=new Book(folder,link),sessions=new Map(),cookie='tao18_'+randomUUID().slice(0,6);
 let example;
 async function speak(){
  if(example)return example;
  const sample=path.join(__dirname,'samples/speech.json');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'T18-')),f=path.join(dir,'1.wav');
  try{
   await new Promise((resolve,reject)=>execFile('powershell.exe',['-NoProfile','-NonInteractive','-File',path.join(__dirname,'voice-test.ps1'),'-Cases',sample,'-OutDir',dir],{windowsHide:true,timeout:15000},err=>err?reject(err):resolve()));
   example=fs.readFileSync(f);return example;
  }catch{throw Error('无法生成样音，请检查系统普通话语音包，或直接录音、导入 WAV。')}
  finally{if(fs.existsSync(f))fs.unlinkSync(f);fs.rmdirSync(dir)}
 }
 const srv=http.createServer(async(req,res)=>{
  const send=(body,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body))};
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try{
   const expected='127.0.0.1:'+srv.address().port;
   check(req.headers.host===expected&&(!req.headers.origin||req.headers.origin==='http://'+expected),'请从本机启动入口访问');
   const url=new URL(req.url,'http://'+expected),key=url.pathname;
   if(Object.hasOwn(assets,key)){
    const f=path.join(pageDir,assets[key]),buf=fs.readFileSync(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]+'; charset=utf-8'});res.end(buf);return;
   }
   const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1),session=sessions.get(token);
   const owner=token&&session?.until>Date.now()?session.name:book.active;
   if(token&&session&&session.until<=Date.now())sessions.delete(token);
   if(key==='/api/health')return send({ok:true,service:'tao18',version:'1.0',linked:book.bus.enabled,store:databaseId(folder)});
   if(key==='/api/state'){
    const s=book.state(owner,url.searchParams.get('day'),Number(url.searchParams.get('span')||1));
    return send({ok:true,...s});
   }
   if(key==='/api/sample'&&req.method==='POST'&&req.headers['content-type']==='application/json'){
    const wav=await speak();res.writeHead(200,{'Content-Type':'audio/wav'});res.end(wav);return
   }
   if(req.method!=='POST'||!key.startsWith('/api/'))return send({ok:false,message:'找不到这个入口'},404);
   const op=key.slice(5),audio=op==='recognize',type=req.headers['content-type']?.split(';')[0];
   check(type===(audio?'application/octet-stream':'application/json'),'请用正确的输入格式');
   const chunks=[];let length=0;
   for await(const chunk of req){length+=chunk.length;check(length<=(audio?1120000:64000),'输入过长，请分次操作');chunks.push(chunk)}
   const body=Buffer.concat(chunks);
   if(audio){
    try{const result=recognize(body);return send({ok:true,...result})}catch(e){return send({ok:false,message:/^请录制|^没有听到|^未识别到/.test(e.message)?e.message:'本地语音模型不可用。请按 README 安装依赖并检查 models 目录下的模型和词表，可先用文字记账。'},422)}
   }
   const p=JSON.parse(body.toString('utf8'));
   if(op==='login'||op==='logout'){
    const name=op==='login'?book.login(p):'';
    if(token)sessions.delete(token);
    const id=randomUUID().replaceAll('-','');if(name)sessions.set(id,{name,until:Date.now()+8*3600000});
    res.setHeader('Set-Cookie',cookie+'='+(name?id:'')+'; Path=/api; HttpOnly; SameSite=Strict; Max-Age='+(name?28800:0));
    return send({ok:true});
   }
   if(op==='parse')return send({ok:true,...book.parse(owner,p)});
   if(op==='preview')return send({ok:true,...estimate(book.state(owner),p)});
   return send({ok:true,...book.action(owner,op,p)});
  }catch(e){const visible=e.status||(!e.code&&e.constructor===Error);send({ok:false,message:visible?e.message:'数据无效或处理失败，请核对后重试。'},e.status||400)}
 });
 try{await new Promise((resolve,reject)=>srv.once('error',reject).listen(port,'127.0.0.1',resolve))}
 catch(e){book.close();throw e}
 return {port:srv.address().port,close:async()=>{srv.closeAllConnections();await new Promise(resolve=>srv.close(resolve));book.close()}};
}
if(require.main===module){
 const args=process.argv.slice(2),opt=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
 const dir=opt('--data',undefined);
 function launch(port){
 const url='http://127.0.0.1:'+port+'/';
 function open(){if(args.includes('--open')&&process.platform==='win32')spawn(process.env.ComSpec,['/d','/c','start','',url],{windowsHide:true,stdio:'ignore'}).unref()}
 start({port,dir}).then(app=>{
  console.log('陶仙居 · 语音记账与备料建议   '+url+'\n'+(process.env.TAO_LINK_DIR?'联动演示':'独立演示')+'   按 Ctrl+C 关闭服务。');open();
  process.once('SIGINT',async()=>{await app.close()});
 }).catch(async e=>{
  if(['EADDRINUSE','EACCES'].includes(e.code)){
   try{const s=await (await fetch(url+'api/health',{redirect:'error',signal:AbortSignal.timeout(1800)})).json();if(s.service==='tao18'&&!s.linked&&!process.env.TAO_LINK_DIR&&s.store===databaseId(dir||path.join(__dirname,'.local'))){console.log('正在复用现有服务 '+url);open();return}}catch{}
   if(!args.includes('--port')&&port<65400)return launch(port===9338?9538:port+100);
   console.error('指定端口不可用，请用 --port 选择另一端口。');
  }else console.error('启动失败，请检查 Node.js 24 和当前目录写入权限。',e.message);
  process.exitCode=1;
 });
 }
 launch(Number(opt('--port',9238)));
}
module.exports={start};
