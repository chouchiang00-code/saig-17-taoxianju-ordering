'use strict';
const numeral='[0-9零〇一二两三四五六七八九十百千万点.]+';
const qtyRe=new RegExp('('+numeral+')(公斤|千克|斤|克|袋|份|个|包|盒|笼|杯|碗|件|瓶|箱|把|桶|盘|碟|打|根|两)','g');
const amountRe=new RegExp('('+numeral+')(?:元|块钱|块)(?:('+numeral+')(?:角|毛)(?:('+numeral+')分)?|('+numeral+')分)?','g');
const saleRe=/卖(?:了|掉|出|出去)?|售出|销售|收入|收了|收款|卖到|出了/;
const buyRe=/进货|进了|买进|买了?|采购|支出|花费|花(?=[了0-9一二三四五六七八九十两])|付了?|购入|进来|购进/;
const norm=a=>a.normalize('NFKC').toLowerCase().replace(/[\s，。！？；,!?、;：:]/g,'').replace(/今天|今日|今早|早上|上午|中午|下午/g,'');
function number(t){
 if(!t)return NaN;
 t=t.replace(/两/g,'二').replace(/〇/g,'零').replace(/[零一二三四五六七八九]/g,c=>'零一二三四五六七八九'.indexOf(c)).replace('点','.');
 if(/^\d+(\.\d+)?$/.test(t))return Number(t);
 if(!/^([0-9]*[万千百十])+\d*$/.test(t))return NaN;
 let val=0,pre=Infinity,last=1;
 for(const m of t.matchAll(/(\d*)([万千百十])/g)){
  const scale={万:10000,千:1000,百:100,十:10}[m[2]];
  if(scale>=pre)return NaN;
  pre=last=scale;val+=Number(m[1]||1)*scale;
 }
 const rest=t.match(/\d*$/)[0];
 return val+Number(rest)*(rest.length===1&&last>10?last/10:1);
}
const money=(n)=>Math.round(n*100);
const same={'鱼籽炸酱面':['鱼籽面','鱼子面','鱼子炸酱面','鱼子杂酱面','鱼籽杂酱面','鱼仔面','鱼子酱面','鱼籽酱面','鱼子乍酱面'],'财鱼烧梅':['才鱼烧梅','财鱼烧麦','才鱼烧麦','财鱼烧卖','才鱼烧卖','柴鱼烧麦','财鱼烧满','才鱼烧满','财鱼烧煤','鲆鱼烧梅','烧梅','烧卖','烧麦'],'热干面':['热甘面','热干绵'],'牛肉炸酱面':['牛肉杂酱面','牛肉面'],'香菇烧麦':['香菇烧梅','香菇烧卖','香菇烧满','香菇烧买'],'桂花米酒':['米酒']};
function parse(text,menu){
 const source=norm(text);
 if(!source||source.length>250)throw Error('请说出品名与数量，单次最多 250 字');
 if(/昨天|上周|明天|前天|退了|退款|退货|退单|作废|不要记|没卖|取消|负数|-\d/.test(source))throw Error('这里只补录今天的正向流水。更正历史单请从明细操作。');
 const all=menu.flatMap(m=>[m.label,...same[m.label]||[]].map((name,index)=>({...m,word:norm(name),index}))).sort((a,b)=>b.word.length-a.word.length||a.index-b.index);
 const entries=[],hints=[];
 function addPart(raw){
  const part=norm(raw);if(!part)return;
  if(/^(更正|改为|改成|不对|纠正|说错了)/.test(part)){
   const q=[...part.matchAll(qtyRe)].at(-1),cost=[...part.matchAll(amountRe)].at(-1),food=all.find(m=>part.includes(m.word));
   let choices=entries.filter(x=>food?x.item===food.id:q?x.unit===q[2]:true);
   if(choices.length!==1||(!q&&!cost)){hints.push('未能定位要更正的明细，请手工核对。');return}
   const e=choices[0];if(q){e.qty=number(q[1]);if(e.price)e.amount=e.price*e.qty}
   if(cost)e.amount=money(number(cost[1]));
   e.corrected=true;hints.push('已应用口述更正，原句保留在明细中。');return;
  }
  const product=all.find(m=>part.includes(m.word));
  const kind=buyRe.test(part)&&!saleRe.test(part.replace(/烧卖/g,'烧梅'))?'buy':'sale';
  let quantities=[...part.matchAll(qtyRe)],q=quantities[0],costs=[...part.matchAll(amountRe)],total=costs.at(-1);
  const qty=q?number(q[1]):null;
  let amount=total?money(number(total[1]))+10*(number(total[2])||0)+(number(total[3]||total[4])||0):null;
  if(!total){
   const verbal=part.match(new RegExp('(?:一共|合计|收款?|花费|花(?=[了0-9一二三四五六七八九十两])|付了?|共花|支出|收入)(?:了)?('+numeral+')$'));
   if(verbal)amount=money(number(verbal[1]));
  }
  if(total&&qty&&(/每[斤份碗杯箱袋个笼]|单价/.test(part)||new RegExp(numeral+'(?:元|块)(?:一[斤份碗杯箱袋个笼])').test(part)))amount=money(number(total[1])*qty);
  if(kind==='buy'){
   let label=part.replace(/进货|采购|买进|买了?|进了?|购进|购入|支出|付了?|一共|合计|总共|又|再|新鲜|花费了?|花了|花(?=[0-9一二三四五六七八九十两])|共花|共|价格|单价|钱/g,'').replace(qtyRe,'').replace(amountRe,'').replace(new RegExp(numeral+'$'),'').replace(/鱼子|鱼仔/g,'鱼籽').replace(/每[斤份袋个公斤]+/g,'');
   entries.push({kind,label,qty:q?qty:1,unit:q?q[2]:'笔',amount,original:part});
   if(!q)hints.push('进货没有口述数量，暂按 1 笔记录。');
   return;
  }
  const whole=/总共|一共卖|全部|共卖|累计|总计|总销量|卖了共|扫码|总数|合计卖/.test(part);
  const scan=part.match(new RegExp('扫码(?:卖了|已记|有|记了)?('+numeral+')'));
  const ref=product&&part.includes(product.word)?product:null;
  if(!ref)hints.push('菜品不明确，请从菜单选择后再确认。');
  if(!q)hints.push('未识别到销售数量，请补全。');
  if(q&&ref&&q[2]!==ref.unit)hints.push('口述单位「'+q[2]+'」与菜单「'+ref.unit+'」不一致，请手动换算。');
  if(ref&&ref.index>0)hints.push('按菜单将「'+ref.word+'」匹配到「'+ref.label+'」，请核对。');
  entries.push({kind,item:ref?.id||'',label:ref?.label||'',qty,unit:q?q[2]:ref?.unit||'',amount:amount??(qty&&ref?qty*ref.price:null),price:ref?.price||0,mode:whole?'daily':'extra',scan:scan?number(scan[1]):undefined,original:part});
 }
 // 语音模型可能不加标点。先找已经说完的数量或金额，再识别下一个动作。
 let s=source.replace(/(更正|纠正|说错了|不对|改成|改为)/g,'|$1')
 .replace(/(公斤|千克|碗|份|杯|袋|个|斤|笼|盒|元|块钱|块)(?=(?:然后|又|再)?(?:买|采购|进了|进货|购进|卖出|卖了|售出|收入|支出))/g,'$1|');
 for(const m of all){
  if(!m.word||m.word.length<2||/^[\d]+$/.test(m.word))continue;
  const name=m.word.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&');
  s=s.replace(new RegExp('(碗|份|杯|袋|个|斤|笼|盒|元|块钱|块)(?='+name+'(?:卖|售|收入|出|共|[0-9一二三四五六七八九十两]))','g'),'$1|');
 }
 for(const p of s.split('|'))addPart(p.replace(/^(?:然后|又|再)/,''));
 if(!entries.length)throw Error('请重新说明销售或进货，示例「热干面卖了五碗」。');
 return {entries,hints:[...new Set(hints)]};
}
module.exports={parse,number};
