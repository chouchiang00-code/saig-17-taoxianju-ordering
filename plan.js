'use strict';
const now=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,19).replace('T',' ');
const move=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const weekend=day=>[0,6].includes(new Date(day+'T00:00:00Z').getUTCDay());
function check(ok,msg){if(!ok)throw Error(msg)}
function date(day){check(typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)&&Date.parse(day+'T00:00:00Z')>0&&move(day,0)===day,'日期无效');return day}
function report(rows,end,n=1){
 const days=Array.from({length:n},(_,i)=>({day:move(end,i-n+1),sales:0,buy:0,net:0,count:0,voided:0}));
 const picked=rows.filter(r=>r.day>=days[0].day&&r.day<=end);
 for(const row of picked){
  const d=days.find(x=>x.day===row.day);
  if(row.status!=='paid'){d.voided++;continue}
  if(row.kind==='sale')d.sales+=row.amount;else d.buy+=row.amount;
  d.net=d.sales-d.buy;d.count++;
 }
 const sum=k=>days.reduce((a,b)=>a+b[k],0);
 return {days,sales:sum('sales'),buy:sum('buy'),net:sum('net'),count:sum('count'),voided:sum('voided')};
}
function estimate(s,p){
 const m=s.menu.find(x=>x.id===p.id);check(m,'请选择有效菜品');
 const day=move(s.day,1),unit=m.unit,history={};
 for(const r of s.rows)if(r.kind==='sale'&&r.item===m.id&&r.unit===m.unit&&r.status==='paid')history[r.day]=(history[r.day]||0)+r.qty;
 const samples=Array.from({length:29},(_,i)=>move(s.day,-i-1)).filter(d=>weekend(d)===weekend(day)&&history[d]!=null).slice(0,7).map(d=>({day:d,qty:history[d]}));
 const actual=history[s.day]||0,mean=samples.length?Math.round(samples.reduce((n,x)=>n+x.qty,0)/samples.length*10)/10:actual;
 const {left=0,asks=0,soldAt='',weather='normal'}=p;
 const sold=p.sold??actual,similar=p.similar??mean;
 for(const v of [sold,left,asks])check(Number.isInteger(v)&&v>=0&&v<=100000,'销量、余量和询问请填 0 到 100000 之间的整数');
 check(Number.isFinite(similar)&&similar>=0&&similar<=100000,'相似日均值无效');
 check(typeof soldAt==='string'&&(!soldAt||/^([01]\d|2[0-3]):[0-5]\d$/.test(soldAt)),'售罄时间应为 24 小时制');
 check(!soldAt||left===0,'有余料时请清空售罄时间');
 check(soldAt||!asks,'有售罄后询问时请先补充售罄时间');
 const factor=({rain:0.9,normal:1,sun:1.05})[weather];check(typeof factor==='number','请选择天气');
 const base=Math.round(sold*.6+similar*.4);
 const rate=!soldAt?0:soldAt<'10:00'?.35:soldAt<'12:00'?.25:.15;
 const delta=soldAt?Math.min(Math.ceil(base*.15),Math.ceil(asks*rate)):-Math.ceil(left/2);
 const qty=Math.max(0,Math.round((base+delta)*factor));
 const steps=[
  '今天 '+sold+' × 60% ＋ 同类日均 '+similar+' × 40%，取整得 '+base+' '+unit,
  soldAt?soldAt+' 售罄，'+asks+' 次询问按 '+Math.round(rate*100)+'% 向上取整，上限按基数的 15% 取整，增加 '+delta+' '+unit:'收工多备 '+left+' '+unit+'，下调一半并向上取整，减少 '+(-delta)+' '+unit,
  '调整后 '+Math.max(0,base+delta)+' × 天气系数 '+factor+'，取整得 '+qty+' '+unit];
 return {id:m.id,label:m.label,day,unit,actual,mean,base,delta,qty,factor,samples,steps,reason:steps.join('。'),custom:sold!==actual||similar!==mean};
}
module.exports={now,move,check,date,report,estimate};
