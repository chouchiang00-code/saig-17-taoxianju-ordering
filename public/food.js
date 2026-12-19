'use strict';
// 原创 SVG 菜品示意图，所有形状均由固定几何参数绘制。
function food(key){
 const plate='#fff7dc',line='#37776d';
 let state=159;
 const next=()=>{state=(state*48271)%2147483647;return state/2147483647};
 const loop=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const E=(x,y,rx,ry,c,s='',w=1)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${s||'none'}" stroke-width="${w}"/>`;
 const P=(d,c,s='',w=1)=>`<path d="${d}" fill="${c}" stroke="${s||'none'}" stroke-linecap="round" stroke-width="${w}"/>`;
 const sauce=(n,x,y,rx,ry,palette,size)=>loop(n,()=>{
  const r=Math.sqrt(next()),t=next()*6.283,u=x+Math.cos(t)*r*rx,v=y+Math.sin(t)*r*ry;
  return E(u,v,size*(.65+next()*.4),size*.8,palette[Math.floor(next()*palette.length)]);
 });
 const shadow=E(90,140,58,10,'#10342b1f');
 let body;
 if(key==='fish'||key==='rice'){
  const buns=[[61,73],[116,72],[88,108]];
  body=E(90,108,78,40,'#9d4827')+P('M12 80v28c0 44 156 44 156 0V80Z','#cc7534')+E(90,83,78,45,'#f4b960','#a15926',3)+E(90,83,68,36,'#b06127','#ffdb91',3)+
   buns.map(([x,y])=>`<g transform="translate(${x} ${y})">`+P('M-30-10Q-30 29 0 27Q30 29 30-10L4-18Z','#edb263','#8f4a24',1.6)+
   loop(6,i=>P(`M${-28+i*10}-8q-3 16 4 26l6-25`,'#ffe6ab'))+
   loop(10,i=>E(Math.cos(i*.628)*26,-10+Math.sin(i*.628)*12,8,7,'#fff2c7'))+E(0,-10,22,10,'#884322')+
   sauce(46,0,-10,21,10,key==='rice'?['#a86739','#5a3426','#d7a261']:['#e49c43','#c8632e','#f1c876'],3)+sauce(10,2,-11,19,9,['#458151'],2.8)+'</g>').join('')+
   P('M18 117q69 42 144 0','none','#ffd483',3);
 }else if(key==='drink'){
  body=P('M45 53l10 75c5 25 65 25 70 0l10-75Z','#d99029','#995934',3)+P('M52 60l10 63c3 18 52 18 56 0l9-63Z','#ffdf91')+E(90,53,46,22,plate,'#995934',3)+E(90,54,39,17,'#efae4e')+sauce(69,91,54,35,14,['#fff3d1','#cf6822','#ffde89'],3)+P('M93 35Q81 26 90 12M77 36Q64 27 71 20','none','#f3be6c',4)+P('M72 112h35m-27-8h20','none','#cb7133',3);
 }else{
  body=E(90,135,34,10,'#dbb570','#814422',2)+P('M12 78q6 59 78 59t78-59Z',plate,'#975a37',2.5)+P('M21 106q70 46 138 0','none',line,3)+P('M28 116q62 39 124 0','none',line,2)+E(90,78,78,37,plate,line,3)+E(90,78,68,30,'#cb6b23','#d19d4f',2)+
   loop(22,i=>E(48+next()*82,69+next()*17,14+next()*13,8+next()*6,'none',['#f8b546','#ffda7b','#d99032'][i%3],4))+
   E(90,68,47,21,key==='dry'?'#c87724':'#873519')+
   sauce(84,89,67,42,20,key==='beef'?['#8d3a23','#b96033','#662d1e']:key==='dry'?['#d28b31','#ffcc63','#a4602a']:['#b13316','#fa7b29','#cb4014','#fdac37'],key==='beef'?6:3.6)+
   sauce(23,62,66,25,14,['#3c743c','#a3b846','#478e47'],3.5)+
   P('M105 61l57-49M109 65l61-41','none','#913d23',4)+P('M106 60l55-49M110 64l60-41','none','#ebae64',1.4);
 }
 return `<svg aria-hidden="true" viewBox="0 0 180 165" class="food">${shadow}${body}</svg>`;
}
