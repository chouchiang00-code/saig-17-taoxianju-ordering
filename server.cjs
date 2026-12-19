'use strict';
const fs=require('node:fs'), path=require('node:path'), http=require('node:http');
const {DatabaseSync}=require('node:sqlite');
const {spawn}=require('node:child_process');
require('./art.js');
require('./series.js');
const {check,data}=globalThis.Series;
const assets=new Set(['index.html','art.js','series.js','layout.css','export.js','studio.js']);
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.pdf':'application/pdf','.png':'image/png'};

function openStore(dir){
  fs.mkdirSync(dir,{recursive:true});
  const db=new DatabaseSync(path.join(dir,'poster20.sqlite'));
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS price_sets(
      name TEXT PRIMARY KEY CHECK(name IN ('ref','draft')),
      prices TEXT NOT NULL CHECK(json_valid(prices)), saved_at TEXT NOT NULL
    );`);
  db.prepare("INSERT OR IGNORE INTO price_sets VALUES ('ref',?,datetime('now'))").run(JSON.stringify(data().prices));
  return db;
}

function start({port=9240,dir=path.join(__dirname,'.local')}={}){
  const db=openStore(dir);
  const server=http.createServer(async(req,res)=>{
    const host='127.0.0.1:'+server.address().port;
    function send(code,body={},mime='application/json'){
      res.writeHead(code,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','X-Frame-Options':'DENY'});
      res.end(mime==='application/json'?JSON.stringify(body):body);
    }
    if(req.headers.host!==host||!req.url.startsWith('/'))return send(403);
    let name;
    try{name=decodeURIComponent(req.url.split('?')[0].slice(1))||'index.html'}catch{return send(400)}
    if(name!=='api/prices'){
      if(!['GET','HEAD'].includes(req.method)||!assets.has(name))return send(404);
      return fs.readFile(path.resolve(__dirname,name),(err,body)=>
        err?send(404):send(200,body,types[path.extname(name)]||'text/plain'));
    }
    try{
      if(req.method==='GET'){
        const rows=db.prepare('SELECT name,prices FROM price_sets').all();
        const result={};
        for(const row of rows)result[row.name]=check({mode:row.name,prices:JSON.parse(row.prices)});
        return send(200,result);
      }
      if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return send(403);
      let prices;
      try{
        let raw='';
        for await(const chunk of req){raw+=chunk;if(raw.length>256)throw Error()}
        prices=JSON.parse(raw);
        check({mode:'draft',prices});
      }catch{return send(400)}
      db.prepare(`INSERT INTO price_sets VALUES('draft',?,datetime('now'))
        ON CONFLICT(name) DO UPDATE SET prices=excluded.prices,saved_at=excluded.saved_at`).run(JSON.stringify(prices));
      return send(200,{ok:true});
    }catch{return send(503)}
  });
  server.once('close',()=>db.close());
  return new Promise((resolve,reject)=>{
    function listen(){
      server.once('error',failed);
      server.listen(port,'127.0.0.1');
    }
    function failed(err){
      // 9340 属于陶仙居联动面板。
      if(['EADDRINUSE','EACCES'].includes(err.code)&&port>0&&port<65400){
        port+=100;if(port===9340)port=9440;
        return listen();
      }
      db.close();reject(err);
    }
    server.once('listening',()=>{
      server.off('error',failed);
      resolve({url:'http://127.0.0.1:'+server.address().port+'/',server});
    });
    listen();
  });
}
module.exports={start,openStore};
if(require.main===module){
  start().then(({url,server})=>{
    console.log('陶仙居 · 过早画报（本机 SQLite） '+url+'   按 Ctrl+C 退出');
    process.once('SIGINT',()=>server.close());
    if(process.argv.includes('--open')&&process.platform==='win32'){
      const child=spawn(path.join(process.env.SystemRoot,'System32','rundll32.exe'),
        ['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore',detached:true});
      child.on('error',()=>console.log('请在浏览器中打开 '+url));child.unref();
    }
  }).catch(err=>{console.error('本机画报服务启动失败',err.code);process.exitCode=1});
}
