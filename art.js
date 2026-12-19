/* 陶仙居 · 过早画报 | 原创分层矢量画稿。各食物采用 1000 × 1000 局部坐标。 */
(function(root){
'use strict';
const ink='#142d37', paper='#fff2d7', gold='#ffbf41', jade='#00695e', red='#cc3a23', black='#3e211e', peach='#ef9853', moss='#99c24c';
const n=x=>Math.round(10*x)/10;
const attr=(c,s,w)=>`fill="${c}"${s?' stroke="'+s+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"':''}`;
const p=(d,c='none',s,w=3)=>`<path d="${d}" ${attr(c,s,w)}/>`;
const line=(d,s,w)=>p(d,'none',s,w);
const oval=(x,y,rx,ry,c,s,w=3)=>`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" ${attr(c,s,w)}/>`;
const dot=(x,y,q,c,s,w=2)=>oval(x,y,q,q,c,s,w);
const box=(x,y,a,b,r,c,s,w=3)=>`<rect x="${x}" y="${y}" width="${a}" height="${b}" rx="${r}" ${attr(c,s,w)}/>`;
const g=(t,html,tag='')=>`<g transform="${t}"${tag?' data-layer="'+tag+'"':''}>${html}</g>`;
const at=(x,y,k=1,ang=0)=>`translate(${n(x)} ${n(y)}) rotate(${n(ang)}) scale(${k})`;
const many=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join('');
function rand(seed){return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)}
const star=(x,y,q,c)=>g(at(x,y,q),p('M0 -1 Q.11 -.11 .75 0 Q.11 .11 0 1 Q-.11 .11 -.75 0 Q-.11 -.11 0 -1',c));
function carp(c=red,bg=paper){
 return p('M-72 0Q-25 -51 41 -8Q67 -13 77 -35Q76 -13 64 0Q76 13 77 35Q67 13 41 8Q-25 51 -72 0Z',c)+
 p('M-32 -20 Q-20 -41 17 -31L6 -18 M-6 17Q-1 34 23 34L19 10',c)+dot(-48,-4,5,bg)+dot(-49,-4,2,c)+
 line('M-35 -17Q-22 0 -35 17M-19 -16Q-4 -10 -19 -4Q-4 3 -19 10M-1 -11Q14 -4 -1 3Q14 9 -1 14M18 -7Q31 0 18 7',bg,2.8);
}
function waves(width,height,col,step=60,w=3){
 return many(height,j=>many(width,i=>g(at((i-(j%2)*.5)*step,j*step*.30,step/60),many(4,k=>line(`M${-30+7*k} 0a${30-7*k} ${30-7*k} 0 0 1 ${60-14*k} 0`,col,w)))));
}
function sun(x,y,r,c){
 return dot(x,y,r,c)+many(32,i=>g(at(x,y,1,i*11.25),line(`M0 -${r+13} v-${i%2?22:42}`,c,i%2?4:5)));
}
function onion(x,y,k,ang){
 return g(at(x,y,k,ang),p('M-13 4L-10 -11Q3 -23 16 -10L12 5Q0 17 -13 4',jade,ink,1.8)+oval(2,-8,13,8,moss,ink,1.8)+oval(2,-8,7.5,4,jade)+line('M-9 -1L-9 3',paper,1.8));
}
function beads(x,y,q,c=red){
 return dot(x,y,q,c,black,Math.max(1.5,q*.16))+oval(x-q*.28,y-q*.36,q*.31,q*.19,'#ffdb85')+line(`M${n(x-q*.1)} ${n(y+q*.68)}q${n(q*.42)} 0 ${n(q*.71)} -${n(q*.4)}`,'#9e351a',q*.13);
}
function steam(x,y,k,c){
 return g(at(x,y,k),p('M-14 0C-79 -75 45 -105 5 -189C82 -101 -37 -68 -14 0Z',c)+p('M39 -26C-2 -79 81 -80 47 -149C112 -79 25 -79 39 -26Z',c));
}
function noodles(seed=12){
 const r=rand(seed), strand=(d,sz,c)=>line(d,black,sz+6)+line(d,c,sz)+line(d,'#ffe195',sz*.22);
 let art=oval(512,910,393,48,ink)+oval(514,920,263,24,'#081f2a')+
 p('M314 825L326 914Q502 966 675 914L688 825',paper,ink,9)+line('M326 896Q502 947 675 896',jade,9)+
 p('M42 518 Q54 800 327 895 Q500 951 673 895 Q946 800 958 518Z',paper,ink,11)+
 p('M63 584 Q109 801 332 890 Q483 934 652 897 Q374 917 250 727Z','#edaf5e')+
 p('M48 554C140 770 859 770 952 554Q927 756 695 865Q502 933 305 865Q89 759 48 554Z',jade,ink,6)+
 line('M65 617 C210 813 793 813 935 617',gold,6)+line('M145 742 Q500 1000 855 742',paper,8)+
 g(at(480,819,1.08),carp(paper,jade))+
 g(at(696,783,.87,-17),carp(paper,jade))+g(at(278,778,.82,19),carp(paper,jade))+
 many(3,i=>line(`M${356-i*6} ${805+i*11}q17 6 26 4M${579-i*4} ${808+i*11}q17 1 27 -5`,paper,3))+
 oval(500,522,462,203,paper,ink,11)+oval(500,520,433,176,jade,ink,5)+oval(500,526,411,153,black,ink,5);
 const base=art;
 art='';
 for(let j=0;j<6;j++){
  const x=[351,601,270,661,421,482][j],y=[471,464,541,543,578,528][j];
  for(let i=0;i<5;i++){
   const w=179-i*18,h=96-i*13;
   const d=`M${x+w} ${y} C${x+w+15} ${y-h*1.38} ${x-w-10} ${y-h*1.29} ${x-w} ${y+4} S${x+w-13} ${y+h*1.28} ${x+w-11} ${y-8}`;
   art+=strand(d,14,i%3===1?'#e38327':gold);
  }
 }
 for (let i=0;i<8;i++){
  let x=156+Math.floor(r()*108),y=501+n(r()*96);
  art+=strand(`M${x} ${y}c84 ${n(150-r()*280)} 278 ${n(r()*80-36)} 404 ${n(60-r()*85)}t210 -40`,13,i%3===0?peach:gold);
 }
 art+=p('M224 458Q216 404 306 416Q355 360 443 402Q461 341 544 377Q631 347 668 404Q858 381 804 483Q845 526 709 541 Q676 594 573 561 Q500 613 418 558 Q327 597 310 535 Q180 542 224 458Z','#762c1b',black,6);
 for(let i=0;i<202;i++){
  const t=r()*Math.PI*2,d=Math.sqrt(r()),x=513+Math.cos(t)*277*d,y=466+Math.sin(t)*100*d;
  art+=beads(x,y,6+r()*9,['#dc511e','#ff842c','#b9411b','#ed6020'][i%4]);
 }
 art+=many(29,i=>{let t=r()*Math.PI*2;return onion(483+Math.cos(t)*(219+100*r()),484+Math.sin(t)*(68+44*r()),.6+r()*.55,r()*360)});
 const topping=art;
 // 提起的面与木筷分前后两层，避免透视断裂。
 const stick=(x,y,xx,yy)=>p(`M${x} ${y}L${xx} ${yy} l8 25 L${x+6} ${y+14} q-13 2 -6 -14Z`,ink,ink,4)+line(`M${x+11} ${y+4}L${xx-5} ${yy+6}`,peach,4);
 art=stick(338,167,957,7);
 for(let i=0;i<10;i++){
   let a=423+i*15,b=124-i*3,x=399+22*i;
   let d=`M${a+16} ${b+24} C${a+33} ${b-43} ${a-12} ${b-27} ${a-5} ${b+35} C${a+33} ${b+116} ${a-33} ${b+143} ${a} 335 C${a+53} 468 ${x-82} 490 ${x+30} 546`;
   art+=strand(d,14,i%3===0?'#f28a20':gold);
 }
 art+=stick(354,208,983,41);
 for(let i=0;i<6;i++){
   let a=436+i*21,b=139-i*5;
   let d=`M${a-16} ${b+23} Q${a-20} ${b+4} ${a-1} ${b+3} C${a+40} ${b-4} ${a-20} ${b+94} ${a+8} 270 S${a-32} 411 ${a+29} 454`;
   art+=strand(d,14,i%2===0?'#f0a328':gold);
 }
 art+=many(36,i=>beads(437+134*r(),115+370*r(),6+4*r(),i%2?'#e75416':'#ec7921'))+many(5,i=>onion(444+r()*120,170+i*65,.74,360*r()));
 art+=many(66,i=>{let a=r()*6.283,d=Math.sqrt(r());return beads(455+Math.cos(a)*99*d,518+Math.sin(a)*43*d,6+r()*7,i%2?'#d5511e':'#fc862a')});
 return g('',base,'青花面碗')+g('',topping,'鱼籽炸酱')+g('',art,'挑面');
}
function dumpling(seed=0){
 const r=rand(seed+9);
 let art=p('M-153 -47C-196 -5 -172 101 -143 140C-87 193 101 188 146 131C175 88 190 22 154 -49L104 -101L-97 -107Z',paper,ink,9)+
 p('M-150 -47Q-179 56 -126 121Q-93 164 -10 157Q88 165 128 126Q96 186 -20 175Q-156 186 -164 88Q-184 15 -150 -47Z','#f8ae48')+
 many(9,i=>{
   let x=-128+i*32,y=84+Math.sin(i*.41)*60;
   return p(`M${x} ${y}q${n(-19+r()*24)} -92 ${n(-12+r()*32)} -156 q-35 33 0 156Z`,['#ef9947','#ffd980','#ffe1a2'][i%3])+line(`M${x+8} ${y-13}q-10 -33 -6 -90`,i%3?'#d6772c':black,3)
 });
 const bx='M-140 -36Q-226 -90 -169 -115 Q-172 -181 -124 -155 Q-110 -209 -74 -166Q-39 -225 -3 -175Q28 -202 60 -168Q112 -203 124 -147Q182 -179 175 -116Q222 -98 159 -50Q101 -1 9 0 Q-91 2 -140 -36Z';
 art+=p(bx,'#ffc954',ink,8)+oval(1,-99,152,69,'#944323',black,5);
 for(let i=0;i<185;i++){
  let t=6.283*r(),d=Math.sqrt(r()),x=Math.cos(t)*138*d,y=-112+Math.sin(t)*63*d;
  art+=g(at(x,y,.72+r()*.5,r()*178),oval(0,0,13,6,['#ffc556','#ffe08e','#b7642d','#dd8b3e',paper,'#d67c1c'][i%6],black,1.8));
 }
 art+=many(11,i=>onion(-90+184*r(),-147+r()*65,.5+r()*.35,r()*160));
 art+=p('M-149 -32 Q-210 -75 -167 -118 Q-137 -124 -131 -85 Q-107 -127 -78 -60 Q-54 -106 -31 -76Q-10 -112 24 -58 Q65 -123 91 -71 Q124 -100 141 -83Q160 -139 182 -102 Q201 -74 149 -18Q100 14 27 -18Q-28 18 -79 -22Q-120 -13 -149 -32Z',paper,ink,6)+
 line('M-155 -80q25 0 34 37M-118 -84Q-87 -52 -82 -30M-61 -72Q-39 -38 -23 -30M4 -69L-4 -32M59 -76L31 -35M117 -67L94 -24M165 -85L137 -34',peach,9);
 return art;
}
function steamer(){
 const r=rand(14);
 let art=oval(500,908,422,57,ink)+p('M44 536L58 779 C93 996 915 989 945 779 L956 537Z','#c26426',black,11)+
 oval(500,542,457,203,gold,black,9)+oval(500,542,424,168,'#874125',black,7);
 art+=many(15,i=>line(`M${150+45*i} 622l44 -159`,'#c6742d',20));
 art+=g(at(500,382,1.03,0),dumpling(2),'后排烧梅')+
 g(at(282,543,1.12,-9),dumpling(3),'左侧烧梅')+g(at(688,543,1.10,6),dumpling(1),'右侧烧梅');
 art+=p('M45 530 C41 779 965 797 956 532 L947 785C915 999 98 996 58 777Z','#e88a2c',black,9)+
 p('M48 538C86 739 896 777 956 532L953 610 C861 826 125 801 50 611Z',gold,black,6)+
 p('M53 711C108 928 937 941 949 710L947 757C922 989 91 981 55 749Z',gold,black,6);
 for(let i=0;i<38;i++){
   let t=Math.floor(111+r()*677),x=(t-500)/437,y=785+28*r()-87*x*x;
   art+=line(`M${t} ${n(y)}q24 ${n(-7*x)} 51 ${n(-19*x)}`,'#b45021',3)
 }
 art+=many(3,i=>g(at([172,500,832][i],[732,788,740][i],1,[18,1,-18][i]),box(-14,-82,28,176,8,paper,black,5)+line('M1 -70V80',peach,5)));
 art+=g(at(500,808,.84),oval(0,0,116,60,red,black,6)+carp(paper,red));
 return art;
}
function storefront(){
 let art=p('M84 802V305L502 115L915 303V814Z',paper,ink,10);
 art+=many(12,i=>line(`M${115+i*70} 324v480`,'#f2bf70',5));
 art+=p('M25 306L486 66Q500 57 518 66L977 306L946 354L500 126L56 355Z',red,ink,8)+
 line('M64 313L500 93L935 313',gold,7)+box(159,342,682,400,2,ink)+box(240,214,520,126,2,jade,ink,6)+box(252,226,496,102,0,'none',gold,4)+
 many(16,i=>p(`M${102+50*i} 364l${(i-8)*7} 114q28 32 57 0l${(8-i)*7-7} -114Z`,i%2?paper:red,ink,3))+
 many(5,i=>box(173+i*136,504,111,130,1,'#f6b64c',ink,5))+
 many(5,i=>line(`M${231+i*136} 593l25 -49M${255+i*136} 592l12 -23`,paper,5))+
 box(110,643,772,47,5,red,ink,8)+box(137,691,727,116,2,jade,ink,6)+many(26,i=>line(`M${152+i*28} 699v103`,'#0b5049',6))+
 many(2,i=>g(at(89+820*i,560,.9),line('M0 -202v370',ink,7)+box(-36,-100,72,200,35,red,ink,6)+many(5,j=>line(`M-33 ${-66+j*32}h66`,gold,4))+
 g(at(0,0,.44,-90),carp(paper,red))))+line('M28 814H969',ink,12)+line('M89 844H905',ink,4);
 return art;
}
root.Art={ink,paper,gold,jade,red,black,peach,moss,p,line,oval,dot,box,g,at,many,star,carp,waves,onion,beads,steam,sun,noodles,dumpling,steamer,storefront};
})(typeof window==='object'?window:globalThis);
