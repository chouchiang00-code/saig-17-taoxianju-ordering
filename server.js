'use strict';
const http=require('node:http'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {Kitchen,need,fail}=require('./kitchen');
const qr=require('./vendor/qrcode');
const loop='127.0.0.1';
const ip4=s=>typeof s==='string'&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(s);
function addresses(){
 return Object.values(os.networkInterfaces()).flat().filter(i=>i.family==='IPv4'&&!i.internal&&ip4(i.address)).map(i=>i.address);
}
function code(url){
 const matrix=qr(0,'M'); matrix.addData(url);matrix.make();
 const side=matrix.getModuleCount(),paths=[];
 for(let i=0;i<side;i++)for(let j=0;j<side;j++)if(matrix.isDark(i,j))paths.push('M'+(j+4)+' '+(i+4)+'h1v1h-1z');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side+8} ${side+8}" width="${(side+8)*8}" height="${(side+8)*8}" shape-rendering="crispEdges"><rect fill="white" width="100%" height="100%"/><path fill="#103d37" d="${paths.join('')}"/></svg>`;
}
const assets=new Map(['base.css','common.js','food.js','shop.js','owner.js','shop.html','owner.html'].map(name=>[name,fs.readFileSync(path.join(__dirname,'public',name),'utf8')]));
const mime={js:'text/javascript',css:'text/css',html:'text/html'};
async function bodyOf(req){
 need(req.headers['content-type']?.split(';')[0].trim()==='application/json','请使用 JSON。',415);
 const chunks=[];let size=0;
 for await (const chunk of req){size+=chunk.length;need(size<=65536,'内容太长。',413);chunks.push(chunk)}
 let body;
 try{body=JSON.parse(Buffer.concat(chunks).toString())}catch{fail('数据格式不正确。')}
 need(body&&typeof body==='object'&&!Array.isArray(body),'请核对提交内容。');return body;
}
function listener(owner,ctx){
 return http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
  function send(status,type,text){res.writeHead(status,{'Content-Type':type+'; charset=utf-8'});res.end(text)}
  function json(data,status=200){send(status,'application/json',JSON.stringify(data))}
  try{
   const port=owner?ctx.ownerPort:ctx.port;
   const hosts=['localhost',loop,...(owner?[]:ctx.ips)].map(h=>h+':'+port);
   need(hosts.includes(req.headers.host),'请从本机入口或页面二维码访问。',403);
   if(!owner&&ctx.ips.length)need(req.socket.remoteAddress===loop||ip4(req.socket.remoteAddress),'仅限局域网访问。',403);
   need(!req.headers.origin||req.headers.origin==='http://'+req.headers.host,'请在原页面操作。',403);
   const url=new URL(req.url,'http://'+req.headers.host),route=url.pathname;
   const key=req.method+' '+route,k=ctx.k;
   if(key==='GET /favicon.ico')return send(204,'image/x-icon','');
   if(key==='GET /api/health')return json({ok:true,app:'txj17',role:owner?'owner':'shop',version:'1.0.0',port:ctx.port,ownerPort:ctx.ownerPort,lan:!!ctx.ips.length,linked:k.linked});
   if(owner&&key==='GET /api/qr.svg'){
    const host=url.searchParams.get('host')||loop;
    need([loop,...ctx.ips].includes(host),'该地址当前不可用。');
    return send(200,'image/svg+xml',code('http://'+host+':'+ctx.port+'/s'));
   }
   if(req.method==='GET'&&!route.startsWith('/api/')){
    const name=(route==='/'||owner&&route==='/kitchen'||!owner&&route==='/s')?(owner?'owner.html':'shop.html'):route.slice(1);
    need(assets.has(name)&&!(owner?/shop/:/owner/).test(name),'入口不存在。',404);
    const data=owner?assets.get(name):assets.get(name).replace('__SCAN__',()=>k.visit().visit);
    return send(200,mime[name.split('.').pop()],data);
   }
   const params=req.method==='POST'?await bodyOf(req):Object.fromEntries(url.searchParams);
   const api=owner?{
    'GET /api/board':()=>({...k.board(),ips:ctx.ips,port:ctx.port}),
    'POST /api/edit':()=>k.edit(params),'POST /api/seen':()=>k.seen(params.ids),
    'POST /api/stage':()=>k.stage(params),'POST /api/reset':()=>k.reset(params),
    'POST /api/flush':()=>k.flush()
   }:{
    'POST /api/visit':()=>k.visit(),'POST /api/recommend':()=>k.recommend(params.q),
    'POST /api/quote':()=>k.quote(params),'POST /api/order':()=>k.order(params),
    'GET /api/receipt':()=>k.receipt(params.requestId)
   };
   api['GET /api/menu']=()=>k.menu();
   need(Object.hasOwn(api,key),'请检查入口与操作权限。',403);
   json({ok:true,...api[key]()});
  }catch(e){
   if(!res.writableEnded)json({ok:false,message:e.http?e.message:'暂时无法读取账本，请稍后重试。',...e.extra},e.http||500);
  }
 });
}
function bind(s,port,host){
 return new Promise((resolve,reject)=>{s.once('error',reject);s.listen(port,host,()=>resolve(s.address().port))});
}
async function start({port=0,ownerPort=0,lan=false,dir=path.join(__dirname,'.local'),linkDir=process.env.TAO_LINK_DIR||''}={}){
 const ips=lan?addresses():[];
 if(lan&&!ips.length)throw Error('未找到私人局域网地址，请先连接 Wi-Fi，或使用本机启动。');
 const ctx={ips},owner=listener(true,ctx),customer=listener(false,ctx);
 const close=async()=>{
  await Promise.all([owner,customer].map(s=>new Promise(resolve=>{if(!s.listening)return resolve();s.close(resolve);s.closeAllConnections()})));
  if(ctx.k){ctx.k.close();ctx.k=null}
 };
 try{
  ctx.ownerPort=await bind(owner,ownerPort,loop);
  ctx.port=await bind(customer,port,lan?'0.0.0.0':loop);
  ctx.k=new Kitchen(linkDir?path.resolve(linkDir,'17'):dir,linkDir);
  ctx.k.flush();
  return {port:ctx.port,ownerPort:ctx.ownerPort,ips,close};
 }catch(e){await close();throw e}
}
function open(url){
 if(!process.argv.includes('--open')||process.env.TAO17_NO_OPEN==='1'||process.platform!=='win32')return;
 require('node:child_process').spawnSync(process.env.ComSpec,['/d','/c','start','""',url],{windowsHide:true,windowsVerbatimArguments:true,timeout:6000});
}
async function main(){
 const argv=process.argv.slice(2),option=(key,value)=>argv.includes(key)?argv[argv.indexOf(key)+1]:value;
 let port=Number(option('--port',9137)),ownerPort=Number(option('--owner-port',9237));
 const lan=argv.includes('--lan'),auto=!argv.includes('--port')&&!argv.includes('--owner-port');
 if(![port,ownerPort].every(p=>Number.isInteger(p)&&p>0&&p<65536)||port===ownerPort)throw Error('请指定两个不同的有效端口。');
 let app;
 while(!app){
  try{app=await start({port,ownerPort,lan,dir:option('--data',undefined)})}
  catch(e){
   if(!auto||!['EADDRINUSE','EACCES'].includes(e.code)||ownerPort>65335)throw e;
   // 9337 和 9437 专供三题联动。两个端口一起切换，扫码地址随顾客端更新。
   port=port===9137?9537:port+200;ownerPort=port+100;
  }
 }
 const home='http://'+loop+':'+app.ownerPort+'/',shop='http://'+loop+':'+app.port+'/';
 console.log(['陶仙居 · 扫码点单  #17','店主  '+home,'后厨  '+home+'kitchen','顾客  '+shop,...app.ips.map(ip=>'同网扫码  http://'+ip+':'+port+'/s'),'保留本窗口。Ctrl+C 关闭服务。'].join('\n'));
 open(home);process.once('SIGINT',()=>app.close());process.once('SIGTERM',()=>app.close());
}
if(require.main===module)main().catch(e=>{console.error('启动失败。'+e.message);process.exitCode=1});
module.exports={start};
