/* 过早画报的画板与文案。HTML、SVG、PNG 和 PDF 都由同一套画板生成。 */
(function(root){
'use strict';
const {ink:I,paper:P,gold:G,jade:J,red:R,black:B,peach:O,moss:M,p,line,oval,dot,box,g,at,many,star,carp,waves,onion,beads,steam,sun,noodles,dumpling,steamer,storefront}=root.Art;
const serif="'Noto Serif SC','Source Han Serif SC Heavy','Source Han Serif SC','STZhongsong','Songti SC','SimSun',serif";
const sans="'Noto Sans SC','Microsoft YaHei','PingFang SC','Heiti SC',sans-serif";
const num="Georgia,'Times New Roman',serif";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const tx=(x,y,size,s,c=I,anchor='start',family=sans,weight=700,ls=0)=>`<text x="${x}" y="${y}" font-size="${size}" font-family="${family}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${ls}" fill="${c}">${esc(s)}</text>`;
const mid=(y,size,s,c=I,f=serif,weight=900,ls=0)=>tx(600,y,size,s,c,'middle',f,weight,ls);
const right=(x,y,size,s,c=I,f=sans,w=700,ls=0)=>tx(x,y,size,s,c,'end',f,w,ls);
const main=(y,size,s,fill=P,shade=I)=>tx(606,y+9,size,s,shade,'middle',serif,900,4)+mid(y,size,s,fill,serif,900,4);
const horiz=(y,c,x1=68,x2=1132,w=3)=>line(`M${x1} ${y}H${x2}`,c,w);
const dishes=['鱼籽炸酱面','财鱼烧梅','牛肉炸酱面','香干炸酱面','热干面','香菇烧麦'];
const units=['碗','份','碗','碗','碗','份'];
const initial=[1800,1200,null,null,null,null];
const names=['海报一 · 鱼籽炸酱面','海报二 · 财鱼烧梅','过早菜单','封面 · 汉口过早','拌面 · 先翻碗底','烧梅 · 细看一口','老店 · 始于花楼街','搭配 · 一碗和一笼','到店 · 先问三件事'];
const dependencies=[[0],[1],[0,1,2,3,4,5],[],[0],[1],[],[0,1],[]];
const modeLabels={ref:'2024 年报道参考价',draft:'试算价',store:'店主核对价',hide:'无价版'};
const data=()=>({mode:'ref',prices:initial.slice()});
function cents(s){
 const x=String(s).trim();
 if(!x)return null;
 if(!/^(?:0|[1-9]\d{0,2})(?:\.\d{1,2})?$/.test(x))throw Error('请填 0.01 至 999.99 元，最多两位小数。');
 const [a,b='']=x.split('.'),v=Number(a)*100+Number(b.padEnd(2,'0'));
 if(v<1)throw Error('价格须大于零，暂不标价请留空。');return v;
}
function check(d){
 if(!d||!Object.hasOwn(modeLabels,d.mode)||!Array.isArray(d.prices)||d.prices.length!==6||
 d.prices.some(x=>x!==null&&(!Number.isInteger(x)||x<1||x>99999))||!d.prices[0]||!d.prices[1])throw Error('数据不完整，请检查两款招牌的单价。');
 if(d.mode==='ref'&&d.prices.some((x,i)=>x!==initial[i]))throw Error('历史价固定，改价请用试算模式。');
 return d;
}
function money(v){return v%100===0?String(v/100):(v/100).toFixed(2)}
function badge(d,i){return d.mode==='hide'||!d.prices[i]?'请询店员':'¥'+money(d.prices[i])+' / '+units[i]}
function priceNote(d){return ({ref:'2024 年报道参考价，现价请询店员',draft:'仅供改价试算，非实际售价',store:'当日供应情况请询店员',hide:'当日供应和价格请询店员'})[d.mode]}
function titlebar(i,light=true,extra='武 汉  ·  汉 口'){
 const c=light?P:I;
 return g('',oval(117,97,53,35,c)+g(at(117,97,.53),carp(light?I:R,c))+tx(188,120,64,'陶仙居',c,'start',serif,900,4)+
 tx(429,108,32,extra,c,'start',sans,600,2)+right(1132,108,33,i<3?'汉派面点   /   '+['壹','贰','菜单'][i]:'过早手帖   /   0'+(i-2)+'   ·   06',c,sans,700,1)+horiz(158,c),'品牌与期号');
}
function band(h,light=true,label='图案为创意示意'){
 const c=light?P:I;
 return g('',horiz(h-127,c)+tx(68,h-58,30,'汉 口 过 早   ·   陶 仙 居',c,'start',sans,700,2)+
 right(887,h-58,29,label,c,sans,600,1)+box(914,h-100,218,63,31,'none',c,3)+tx(1023,h-57,34,'AI 生成图',c,'middle',sans,800,1),'AI 生成标识');
}
const cached=[noodles(),steamer()];
function plate(i,x,y,k=1,rot=0){return g(at(x,y,k,rot),cached[i],i?'财鱼烧梅插画':'鱼籽炸酱面插画')}
function poster(i,d,h){
 const bg=i?J:R, food=i?'财鱼烧梅':'鱼籽炸酱面';
 let html=back(bg,h)+titlebar(i)+main(390,i?204:190,food)+mid(489,51,i?'鱼汤浸糯米，财鱼肉入馅。':'鲤鱼籽，拌进武汉热干面。',P,sans,700,3);
 html+=i?sun(600,953,349,'#e4a442')+plate(1,104,439,.99)+steam(385,733,.76,P)+steam(584,618,.57,P)+steam(787,706,.78,P)+
 star(190,689,28,G)+star(1021,792,36,G)+star(950,636,17,P)
 :sun(595,981,343,'#f7822e')+plate(0,122,506,.94)+star(205,716,39,G)+star(351,584,18,P)+star(981,787,27,P)+
 onion(282,781,1.41,38)+onion(763,771,1.62,-45)+beads(400,700,18,G)+beads(870,834,14,G)+beads(373,663,10,G);
 const footer=h-222, price=d.mode==='hide'?['趁 热 拌','趁 热 尝'][i]:badge(d,i);
 html+=box(68,footer-69,1064,135,14,P)+tx(104,footer-13,37,i?'一笼热气，藏着鱼鲜':'翻一翻，颗颗裹上面条',I,'start',serif,900,1)+
 tx(105,footer+39,27,priceNote(d),I,'start',sans,600,1)+right(1092,footer+24,price.length>9?66:76,price,R,sans,900);
 return html+band(h);
}
const back=(c,h)=>box(-24,-24,1248,Math.ceil(h)+48,0,c);
function menu(d,h){
 let html=back(P,h)+titlebar(2,false)+tx(65,333,156,'过早菜单',I,'start',serif,900,3)+
 right(1129,276,33,d.mode==='hide'?'今日价请询店员':modeLabels[d.mode],R,sans,800,2)+right(1129,334,29,'供应与规格请在点单前确认',I,sans,600)+horiz(385,I);
 html+=many(2,i=>{
  let x=68+i*548,center=x+258,c=i?J:R;
  return box(x,425,516,680,25,c)+
  (i?steam(x+255,518,.35,P)+steam(x+166,549,.33,P)+steam(x+350,550,.32,P):star(x+114,561,20,P)+star(x+386,570,14,P))+
  plate(i,x+37,i?447:467,.442)+tx(center,965,i?67:65,dishes[i],P,'middle',serif,900,3)+
  tx(center,1052,d.mode==='hide'?38:54,d.mode==='hide'?(i?'鱼汤浸糯米，鱼肉入馅':'鲤鱼籽拌武汉热干面'):badge(d,i),P,'middle',sans,800,2);
 });
 html+=tx(68,1200,52,'还想吃点什么？',J,'start',serif,900)+right(1132,1198,31,'以下为老店报道中的其他面点，现售请询店员',I,sans,600)+horiz(1240,I)+
 many(4,k=>{
  let x=68+(k%2)*553,y=1320+Math.floor(k/2)*106;
  return tx(x,y,45,dishes[2+k],I,'start',serif,900)+right(x+505,y,35,d.mode==='hide'?(k===3?'蒸点':'面食'):badge(d,2+k),R,sans,700)
 })+horiz(1470,I)+mid(1535,33,'含鱼类等食材，有忌口请在点单前告知店员。',I,sans,650,1)+band(h,false,'菜品插画仅供参考');
 return html;
}
function stamp(n,x,y,r,c,bg){
 return g(at(x,y,1,r),box(-63,-46,126,92,12,'none',c,5)+box(-53,-36,106,72,9,'none',c,2)+tx(0,16,40,n,c,'middle',serif,900,2));
}
function social(i,d,h){
 let html='', price=d.mode!=='hide', foot;
 if(i===3){
  html=back(R,h)+titlebar(i)+main(392,200,'汉口过早')+mid(496,58,'一碗鱼籽面，一笼财鱼烧梅',P,sans,750,3);
  html+=dot(601,971,423,G)+plate(1,467,499,.731)+plate(0,4,634,.799)+star(311,637,34,P)+star(1063,1289,22,G)+
  g(at(911,1293,1,-7),box(-173,-82,346,164,8,I)+tx(0,-13,41,'翻 开 这 本',P,'middle',sans,750)+tx(0,52,56,'过早手帖',G,'middle',serif,900,6))+band(h);
 }
 if(i===4){
  html=back(G,h)+titlebar(i,false)+tx(63,357,144,'先从碗底',I,'start',serif,900,5)+tx(64,529,145,'翻一筷子',I,'start',serif,900,5)+
  g(at(938,388,1,-10),dot(0,0,134,R)+dot(0,0,121,'none',P,3)+tx(0,-16,50,'鱼 籽',P,'middle',serif,900)+tx(0,50,54,'炸酱面',P,'middle',serif,900));
  html+=tx(69,625,47,'把鱼籽酱和热干面拌开，',I,'start',sans,720)+tx(69,696,47,'再尝颗粒裹着面条的口感。',I,'start',sans,720)+
  g(at(1036,654,1,-7),carp(R,G))+plate(0,278,price?713:685,price ? .60 : .763)+star(238,912,44,R)+star(990,1067,36,R)+beads(422,986,19)+onion(764,953,1.8,23);
  if(price)html+=priceStrip(d,0,1386);html+=band(h,false);
 }
 if(i===5){
  html=back(J,h)+titlebar(i)+main(372,153,'烧梅里的鱼')+mid(480,56,'财鱼肉入馅，鱼汤泡糯米。',P,sans,720,2)+
  dot(590,908,369,G)+g(at(593,917,2.10,-6),dumpling(1))+steam(350,710,.82,P)+steam(751,613,.52,P)+
  star(141,776,38,G)+star(975,1160,33,G)+star(1048,793,19,P);
  html+=price?priceStrip(d,1,1383):mid(1402,49,'看看薄皮里，藏了多少粒糯米。',P,sans,700);html+=band(h);
 }
 if(i===6){
  html=back(P,h)+titlebar(i,false)+tx(65,399,245,'1992',R,'start',num,700,2)+tx(735,306,54,'花楼街的',I,'start',serif,900,4)+tx(735,390,68,'早点铺',I,'start',serif,900,4)+
  dot(609,880,352,G)+g(at(108,410,.981),storefront()+tx(500,299,77,'陶 仙 居',P,'middle',serif,900,4),'意象门楼')+
  stamp('汉口',1015,578,9,R)+mid(1353,52,'陶师傅在花楼街开店的那一年。',I,serif,900)+mid(1426,36,'老店故事据 2024 年人物报道整理',I,sans,600)+band(h,false,'门楼为创意想象');
 }
 if(i===7){
  const total=money(d.prices[0]+d.prices[1]);
  html=back(P,h)+titlebar(i,false)+tx(63,354,152,'两个人过早',I,'start',serif,900,2)+
  tx(70,476,50,'各挑一样，分着尝。',J,'start',sans,750,1)+stamp('搭配',1039,467,-8,R)+
  box(69,548,1062,362,24,R)+box(69,945,1062,362,24,J)+plate(0,82,548,.362)+plate(1,705,912,.394)+
  tx(482,707,89,'鱼籽面',P,'start',serif,900,2)+tx(486,812,56,price?badge(d,0):'一碗，趁热拌',P,'start',sans,700)+
  tx(135,1107,89,'财鱼烧梅',P,'start',serif,900,2)+tx(139,1211,56,price?badge(d,1):'一份，慢慢尝',P,'start',sans,700);
  html+=price?tx(68,1404,37,priceNote(d),I,'start',sans,650)+right(1130,1418,total.length>6?55:68,'合计 ¥'+total,R,sans,900):mid(1412,44,'份量与当天供应，请先问店员。',I,sans,750);html+=band(h,false);
 }
 if(i===8){
  html=back(I,h)+titlebar(i)+main(363,148,'出发前，',P,R)+main(548,150,'先问三件事',P,R)+
   many(3,j=>{
    const y=639+234*j;
    return box(68,y,1064,204,26,[P,G,P][j])+tx(113,y+137,109,'0'+(j+1),R,'start',num,700)+
     tx(324,y+86,57,['今天去哪家店？','几点能点到？','还有鱼籽面吗？'][j],I,'start',serif,900)+
     tx(328,y+155,38,['核对店名、地址和路线。','问清今天的营业时段。','想尝烧梅，也问问每份的数量。'][j],I,'start',sans,650)
   })+mid(1422,41,'老报道里写的地址和价格，出发前再确认。',P,sans,700)+band(h);
 }
 return html;
}
function priceStrip(d,i,y){
 return box(68,y-67,1064,116,15,P,I,4)+tx(99,y+5,32,priceNote(d),I,'start',sans,700)+right(1096,y+12,54,badge(d,i),R,sans,900);
}
function canvas(i,d=data(),bleed=false){
 check(d);if(!Number.isInteger(i)||i<0||i>8)throw Error('找不到画稿。');
 const w=i<2?420:i===2?297:1200,h=i<2?594:i===2?420:1600,a=1200/w,H=1200*h/w,b=bleed&&i<3?3:0;
 const art=i<2?poster(i,d,H):i===2?menu(d,H):social(i,d,H);
 const u=i<3?'mm':'';
 return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${names[i]}" width="${w+2*b}${u}" height="${h+2*b}${u}" viewBox="${-b*a} ${-b*a} ${1200+2*b*a} ${H+2*b*a}"><title>陶仙居 · ${names[i]} · AI 生成图</title><desc>AI 生成的原创矢量插画，非实摄。${dependencies[i].length?esc(priceNote(d)):''}</desc>${art}</svg>`;
}
const notes=[
 ['来武汉，翻开这本过早手帖','到汉口，先学会一句武汉话——“过早”，就是吃早饭。\\n\\n这本手帖讲陶仙居的两样面点。鱼籽藏在拌面里，财鱼藏在烧梅里。往后翻，看看两样鱼鲜怎么走上同一张早餐桌。'],
 ['鱼籽面，从碗底翻起','吃鱼籽炸酱面，可以先从碗底挑起一筷子，轻轻抖散，让酱裹住面条。\\n\\n老店的人物报道里，陶师傅把鲤鱼籽和武汉热干面的做法放到了一起。你吃拌面，习惯先尝酱，还是先拌匀？'],
 ['财鱼烧梅，鱼在哪一层？','烧梅，也有人写作烧麦。看见上头一粒粒糯米，你猜鱼藏在哪儿？\\n\\n据老店报道，财鱼肉包进馅里，糯米还会先浸鱼汤，再上笼蒸。等热气稍散，掰开看看馅与米粒。'],
 ['花楼街，故事从这里讲起','1992 年，店主在花楼街开了店。开店前，他曾在武汉的老字号学做面点。\\n\\n一碗面、一笼烧梅，把这些旧手艺端上了过早的桌子。故事据 2024 年人物报道整理。插画是对旧街小店的想象，不是实景门头。'],
 ['两个人过早，怎么搭？','想尝两样，可以点一碗鱼籽炸酱面，再问问财鱼烧梅一份有几只。两人分着尝，一边是酱裹面条，一边是糯米藏馅。\\n\\n份量、现价和当日供应请在点餐时核对。'],
 ['出发去过早，先问三件事','把陶仙居写进汉口过早路线之前，先核对店名和今天营业的地址，再问开门时段，最后问想吃的面点还有没有。\\n\\n老报道能讲清来历，却代替不了今天的菜单。转给一起过早的人，出门前再确认一遍。']
];
function copy(i,d){
 check(d);const [title,body]=notes[i-3];let prices='';
 if(d.mode!=='hide'&&dependencies[i].length){
   prices='\n\n'+dependencies[i].map(j=>dishes[j]+' '+money(d.prices[j])+' 元 / '+units[j]).join('，');
   if(i===7)prices+='，合计 '+money(d.prices[0]+d.prices[1])+' 元';
   prices+='。'+priceNote(d)+'。';
 }
 return title+'\n\n'+body.replaceAll('\\n','\n')+prices+'\n\n图为 AI 生成插画，非实景拍摄。\n#武汉过早 #汉口 #陶仙居 '+['#鱼籽炸酱面','#鱼籽炸酱面','#财鱼烧梅','#老汉口','#武汉小吃','#武汉旅行'][i-3];
}
function combined(d){
 return '武汉过早手帖｜一碗面，一笼烧梅\n\n“过早”就是吃早饭。来汉口，跟着这组六张画，认识陶仙居的鱼籽炸酱面和财鱼烧梅。\n\n'+notes.slice(1).map(([title,body],k)=>'0'+(k+2)+'  '+title+'\n'+body.replaceAll('\\n','\n')).join('\n\n')+(d.mode==='hide'?'':'\n\n'+priceNote(d)+'。')+'\n\n图片均为 AI 生成插画，非实景拍摄。\n#武汉过早 #汉口 #陶仙居 #鱼籽炸酱面 #财鱼烧梅';
}
root.Series={canvas,data,cents,money,check,names,dishes,units,modeLabels,dependencies,copy,combined,esc};
})(typeof window==='object'?window:globalThis);
