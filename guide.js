'use strict';
// 本地菜单检索，所有候选由此刻的菜单和库存计算，绝不代替顾客结账。
const alias={鱼籽炸酱面:['鱼籽面','鱼籽杂酱面','鱼籽','鱼子面','鱼仔面'],财鱼烧梅:['财鱼','烧梅'],牛肉炸酱面:['牛肉面','牛肉'],香菇烧麦:['香菇'],桂花米酒:['米酒','桂花']};
const normalize=s=>s.replace(/烧麦|烧卖/g,'烧梅').replaceAll('杂酱','炸酱').replace(/\s+/g,'').toLowerCase();
const yuan=n=>'¥'+(n/100).toFixed(2);
function number(w){
 if(/^\d/.test(w))return Number(w);
 const digit=v=>'零一二三四五六七八九'.indexOf(v.replace('两','二'));
 const [a,b]=w.split('十');
 return b===undefined?digit(a):(a?digit(a):1)*10+(b?digit(b):0);
}
function ask(raw,items){
 const q=normalize(raw),budget=q.match(/(\d+(?:\.\d{1,2})?|[一二两三四五六七八九十]{1,3})(元|块)/)||q.match(/预算(\d+(?:\.\d{1,2})?)/);
 const max=budget?Math.round(number(budget[1])*100):Infinity;
 const avoid=/不吃鱼|不要鱼|不想吃鱼|不爱鱼|不吃海鲜|不爱吃鱼/.test(q),noBeef=/不吃牛|不要牛/.test(q);
 const ok=i=>['open','agency'].includes(i.status)&&i.stock!==0;
 const pool=items.filter(i=>ok(i)&&i.price<=max&&!(avoid&&/鱼|虾|蟹/.test(i.label+i.note))&&!(noBeef&&i.label.includes('牛')));
 const options=pool.filter(i=>i.unit!=='杯'||/喝|饮|酒/.test(q));
 const matched=[];
 for(const i of items){
  const names=[normalize(i.label),...(alias[i.label]||[]).map(normalize)].sort((a,b)=>b.length-a.length);
  const word=names.find(s=>q.includes(s))||(i.label==='鱼籽炸酱面'&&/[碗份]面/.test(q)?'面':null);
  if(!word)continue;
  const index=q.indexOf(word);
  if(matched.some(m=>m.end>index&&m.start<=index))continue;
  const before=q.slice(0,index).match(/([一二两三四五六七八九十\d]+)(碗|份|杯|笼|个|盒|包)?$/);
  matched.push({item:i,qty:before?number(before[1]):1,start:index,end:index+word.length});
 }
 // 一条较短的别名可能已被完整菜名覆盖。
 const hits=matched.filter(x=>!matched.some(m=>m!==x&&m.start<=x.start&&m.end>=x.end&&m.end-m.start>x.end-x.start));
 const reason=[budget?'预算 '+yuan(max):'',avoid?'排除注明鱼虾蟹的菜品':'',noBeef?'排除牛肉':'','按实时菜单筛选'].filter(Boolean);
 function reply(text,choices=[],intent='菜单问答',bundle=false){
  const lines=choices.map(x=>x.item?x:{item:x,qty:1});
  const cents=lines.reduce((a,x)=>a+x.item.price*x.qty,0);
  return {intent,text,reason:reason.join(' · '),lines,bundle,total:bundle?cents:null};
 }
 if(/过敏|忌口|素食|纯素|麸质/.test(q))return reply('原料和共用厨具情况需要当面问店主。请先确认，再决定点哪样。',[],'成分待确认');
 if(/开店|几年|来历|历史|陶师傅|故事/.test(q))return reply('据 2024 年公开采访，店主在 1992 年开店，把鲤鱼籽和热干面做法结合起来。今天供应以菜单为准。');
 if(/营业时间|几点|地址|在哪|几点钟/.test(q))return reply('这份示例菜单没有核实现在的门店地址、营业时间或出餐时间，请问店主。');
 if(!avoid&&!noBeef&&hits.length){
  const unavailable=hits.filter(x=>!ok(x.item)||x.item.stock!=null&&x.item.stock<x.qty);
  if(unavailable.length){
   const names=unavailable.map(x=>x.item.label).join('、');
   const alternatives=options.filter(i=>!hits.some(x=>x.item.id===i.id)).slice(0,2);
   return reply(names+' 目前无法按要求供应。'+(alternatives.length?'还可以看看这些，换菜由你决定。':'请改数量，或问店主。'),alternatives,'供应变化');
  }
  if(hits.some(x=>!Number.isInteger(x.qty)||x.qty<1||x.qty>99))return reply('每道菜一次能选 1 到 99 个销售单位，请调整数量。');
  const total=hits.reduce((a,x)=>a+x.item.price*x.qty,0);
  if(total<=max){
   const text=hits.map(x=>{const i=x.item;return i.label+'按'+i.unit+'卖，'+yuan(i.price)+' / '+i.unit+'。'+(i.note?i.note+'。':'')}).join(' ');
   return reply(text+(hits.length>1||hits[0].qty>1?'合计 '+yuan(total)+'。':''),hits,'匹配实时菜单',true);
  }
  return reply('这份组合要 '+yuan(total)+'，超出预算。下面是单点可选项。',options.slice(0,3),'预算替换');
 }
 const kind=/烧梅|蒸|糯|软/.test(q)?/烧梅|烧麦|蒸|糯|软/:/面/.test(q)?/面/:/喝|饮|酒/.test(q)?/酒|饮|杯/:null;
 const ranked=options.map((i,j)=>({i,score:(kind&&kind.test(i.label+i.note+i.unit)?10:0)+([...new Set(q)].filter(c=>(i.label+i.note).includes(c)).length)-j/100})).sort((a,b)=>b.score-a.score).map(x=>x.i);
 if(!ranked.length)return reply('当前没有符合条件的在售餐品，可以换个预算或问店主。',[],'暂无匹配');
 if(/搭配|搭个|套餐|配着|组合|加个|一起/.test(q)){
  const pairs=[];
  for(const a of pool)for(const b of pool){
   if(a.unit==='碗'&&b.unit!=='碗'&&a.price+b.price<=max)pairs.push([a,b]);
  }
  if(pairs.length){
   const [a,b]=pairs[0];
   return reply('一碗'+a.label+'配一'+b.unit+b.label+'，合计 '+yuan(a.price+b.price)+'。',pairs[0],'搭配建议',true);
  }
 }
 const pick=ranked[0];
 return reply((avoid||noBeef?'只按菜单文字筛选，具体配料请问店主。':'')+(budget?'预算内可选':'可以试试')+pick.label+'，'+(pick.note||'目前有售')+'。下方可单独加菜。',ranked.slice(0,3),'当日推荐');
}
module.exports={ask};
