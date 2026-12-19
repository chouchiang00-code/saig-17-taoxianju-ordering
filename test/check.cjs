'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'..'),{start}=require('../server'),{classify,mask,guard}=require('../analysis');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'评价临时-'));
const fakeNumber='138'+'0'.repeat(8);
const checks=[];function check(test,actual,expected){assert.deepEqual(actual,expected,test);checks.push({test,actual})}
const extra=[
 ['好评','鱼籽一咬就爆开，香得很，值了！'],['差评','味道不错，可惜说了不要葱还是加了一把。'],['中评','还行吧，个人更喜欢细一点的面。'],['差评','饭盒底下全是汤，油也漏了。'],['中评','要是有小份装就好了。'],
 ['差评','真快啊，早饭生生等成了午饭。'],['差评','烧卖少装两个，其他的都挺好。'],['好评','烧麦没漏装，面也好吃。'],['差评','我一大早赶去竟然又扑空了。'],['好评','麻酱挂得住，味道蛮地道。'],
 ['中评','配送还行，分量有点少。'],['差评','给我的是鸡肉，我买的明明是牛肉。'],['好评','给同事带了一份，大家说蛮好。'],['差评','问了两次都没人理，太失望了。'],['中评','鱼籽面可以单独放酱吗？']
];
(async()=>{
 let app=await start({dir});
 const api=async(op,p)=>await(await fetch('http://127.0.0.1:'+app.port+'/api/'+op,p?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)}:{})).json();
 try{
 const seed=(await api('state')).rows;
 check('固定集条数',seed.length,50);
 const test=seed.map(r=>({id:r.sample,body:r.body,ref:r.ref,detected:r.detected,match:r.ref===r.detected,cues:r.cues}));
 const metrics=list=>({total:list.length,correct:list.filter(x=>x.match).length,errors:list.filter(x=>!x.match)});
 const fresh=extra.map(([ref,body])=>{const r=classify(mask(body));return {body,ref,detected:r.label,match:r.label===ref,cues:r.cues}});
 check('五十条分类至少四十五条正确',metrics(test).correct>=45,true);
 check('初稿均通过预检查',seed.filter(r=>guard(r.draft)).length,0);
 const addDataset=fs.readFileSync(path.join(root,'samples','extra.tsv'),'utf8').trim().split(/\r?\n/).slice(1);
 const additional=addDataset.map(row=>{const [id,ref,text]=row.split('\t'),r=classify(mask(text));return {id,ref,text,...r,ok:r.label===ref}});
 const accuracy=additional.filter(i=>i.ok).length;
 check('额外二十四条回归',accuracy,24);
 check('分隔号码、住址、未授权赔付均拦截',['请致电 １３８·００００·００００','某某路12号3楼','免费送一碗面','无条件给您退钱','会帮您补足漏发的菜品','承诺明天一定有货'].every(x=>guard(x)),true);
 check('漏装和漏汤分开',[classify('袋里漏了两份香菇烧卖').concerns,classify('面很香，但酱漏了一袋子。').concerns],[['少餐漏装'],['打包渗漏']]);
 check('先夸后批',classify('面不错，打包漏了一份烧麦').label,'差评');
 check('隐私和赔付拦截',['电话 '+fakeNumber,'给您退款','已经核实过了','加我微信','换成好评就送您一张券'].every(x=>guard(x)),true);
 const input='味道挺香，鱼籽面少装一碗，电话 '+fakeNumber;
 const v=await api('import',{text:input+'\n'+input});check('同文去重和差评即时提醒',[v.added,v.alerts],[1,1]);
 const r=(await api('state')).rows[0];check('导入前已脱敏',r.body.includes(fakeNumber),false);
 const p={id:r.id,revision:r.revision,draft:r.draft};
 check('未经预览不得确认',(await api('send',{...p,confirmed:true})).ok,false);
 check('拦截敏感草稿',(await api('preview',{...p,draft:'请拨 '+fakeNumber+' 查询'})).ok,false);
 const x=(await api('preview',p)).review;check('取消成功',(await api('cancel',x)).ok,true);
 check('取消后令牌无效',(await api('send',{...x,confirmed:true})).ok,false);
 check('取消后回执数',(await api('state')).rows.filter(i=>i.receipt).length,0);
 const y=(await api('preview',p)).review;
 check('不能替换预览内容',(await api('send',{...y,confirmed:true,draft:'另一段回复'})).ok,false);
 const save=await api('save',{...p,draft:'很抱歉，麻烦您在订单页联系我们，我们会把小票和餐品一起核对。'});check('草稿可修改',save.ok,true);
 check('保存后旧确认失效',(await api('send',{...y,confirmed:true})).ok,false);
 const q=(await api('state')).rows[0];
 const z=(await api('preview',{id:q.id,revision:q.revision,draft:q.draft})).review;
 check('必须显式确认',(await api('send',z)).ok,false);
 const res=await Promise.all(Array.from({length:10},()=>api('send',{...z,confirmed:true})));
 check('并发确认十次仅一次成功',res.filter(i=>i.ok).length,1);
 await app.close();app=await start({dir});check('重开保留回执',(await api('state')).rows.filter(i=>i.receipt).length,1);
 const item=seed.find(x=>x.label==='好评');
 await api('correct',{id:item.id,revision:item.revision,label:'差评'});
 check('人工改判不得沿用原自动建议',(await api('preview',{id:item.id,revision:item.revision+1,draft:item.draft})).ok,false);
 check('无授权重置拒绝',(await api('reset',{})).ok,false);await api('reset',{confirmed:true});
 check('仅重置临时账本',(await api('state')).rows.length,50);
 const results={node:process.version,stamp:new Date(),fixed:metrics(test),extra:metrics(fresh),test,fresh,checks};
 console.log('通过',checks.length,'固定集',results.fixed.correct,'独立补充集',results.extra.correct,results.extra.errors);
 }finally{await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
