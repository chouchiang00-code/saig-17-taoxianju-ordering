'use strict';
const $=s=>document.querySelector(s);
const S=Series,E=Press;
const intro={
 posters:['门店系列　/　01','一碗面，一笼烧梅','两张 A2 竖版。点画稿看细节，改一次价格就能同步更新。'],
 menu:['店主编辑　/　02','改好一处，核对整套','先试算，再检查所有含价位置。当前改动只保留在本页。'],
 posts:['汉口过早手帖　/　03','六张图，讲一顿过早','3:4 竖图，每张有独立文案，也可以按顺序发布整组。点图看手机预览。'],
 facts:['印前核对　/　04','九张画稿，逐张查标识','按当前状态检查成图内的文字标识。点任意图放大核对，打印前再看尺寸和色彩。']
};
let current=S.data(),tab='posters',working=false,pending=false,tm;
let reference=S.data();
async function prices(options){
 const response=await fetch('/api/prices',{...options,signal:AbortSignal.timeout(5000)});
 if(!response.ok)throw Error('请检查本机画报服务。');
 return response.json();
}
const message=(s,sticky=false)=>{clearTimeout(tm);const m=$('#message');m.hidden=false;m.textContent=s;if(!sticky)tm=setTimeout(()=>m.hidden=true,4600)};
$('#symbol').innerHTML='<svg viewBox="0 0 160 110">'+Art.oval(80,55,79,50,Art.red)+Art.g(Art.at(80,55,.8),Art.carp(Art.paper,Art.red))+'</svg>';
function button(act,label,i=-1,primary=false){
 return `<button data-act="${act}" data-i="${i}" class="${primary?'primary':''}">${label}</button>`;
}
function card(i){
 return `<article class="card">
 <button class="sheet" data-act="view" aria-label="查看${S.names[i]}" data-i="${i}">${S.canvas(i,current)}</button>
 <div class="title"><h3>${S.names[i]}</h3><small>${i<2?'A2 · 竖版':i===2?'A3 · 竖版':'1440 × 1920'}</small></div>
 <div class="control">${i<3?button('print','打印 / PDF',i,true)+button('svg','画稿 SVG ↓',i)+button('view','印刷选项',i):button('view','看图与配文',i,true)+button('png','图片 PNG ↓',i)}</div></article>`;
}
function paint(t){
 if(!Object.hasOwn(intro,t))return;
 tab=t;
 for(const key of Object.keys(intro))$('#'+key).hidden=key!==tab;
 for(const b of document.querySelectorAll('nav button')){b.removeAttribute('aria-current');if(b.dataset.tab===tab)b.setAttribute('aria-current','page')}
 ['eyebrow','heading','sub'].forEach((k,i)=>$('#'+k).textContent=intro[tab][i]);
 $('#mode').textContent=S.modeLabels[current.mode]+(tab==='menu'?' · 当前稿':'　改价 →');
 const view={posters:'#posterGallery',menu:'#menuGallery',posts:'#postGallery'};
 for(const k of Object.keys(view))$(view[k]).replaceChildren();$('#sourceList').replaceChildren();
 if(tab==='posters')$('#posterGallery').innerHTML=[0,1].map(card).join('');
 if(tab==='menu')$('#menuGallery').innerHTML=card(2);
 if(tab==='posts')$('#postGallery').innerHTML=[3,4,5,6,7,8].map(card).join('');
 if(tab==='facts'){
  $('#sourceList').innerHTML=S.names.map((label,i)=>{
   const raw=S.canvas(i,current),marked=raw.includes('>AI 生成图</text>');
   return `<div><button class="sheet" data-act="view" data-i="${i}" aria-label="检查${label}">${raw}</button><b>${E.name(i).split('_')[0]}</b><span>${marked?'✓ 有 AI 标识':'需补标识'}</span></div>`;
  }).join('');
 }
}
function fields(){
 $('#prices').innerHTML=S.dishes.map((dish,i)=>`<label><b>${dish}</b><input type="text" inputmode="decimal" name="p${i}" value="${current.prices[i]===null?'':S.money(current.prices[i])}" autocomplete="off" maxlength="8" placeholder="请询店员" aria-label="${dish}"><small>元 / ${S.units[i]}</small></label>`).join('');
 $('#editor').elements.mode.value=current.mode;$('#confirmed').checked=current.mode==='store';modeHint();
}
function modeHint(){
 const choice=$('#editor').elements.mode.value;
 $('#priceHint').textContent={ref:'两项来自 2024 年报道。输入新单价后自动切换到试算。',draft:'头两项必须填写。其他价格可留空，画稿将显示「请询店员」。',hide:'不在图片和配文中列价。单价留在当前编辑页，可随时改回。',store:'请先核实菜品和价格。未填单价的菜品将显示「请询店员」。'}[choice];
 $('#attest').hidden=choice!=='store';
 for(const el of document.querySelectorAll('#prices input'))el.disabled=choice==='hide';
}
function sync(next){
 S.check(next);
 const old=current,changed=S.names.map((_,i)=>i).filter(i=>S.canvas(i,old)!==S.canvas(i,next)||(i>=3&&S.copy(i,old)!==S.copy(i,next)));
 const deltas=S.dishes.flatMap((dish,i)=>{
  let a=old.prices[i],b=next.prices[i],fmt=v=>v===null?'询价':S.money(v)+' 元';
  return a===b?[]:[dish+'　'+fmt(a)+' → '+fmt(b)];
 });
 current=next;pending=false;fields();paint('menu');
 $('#warning').textContent='';
 $('#audit').innerHTML=changed.length?`<b>更新 ${changed.length} 张</b>　${S.modeLabels[next.mode]}<br>${deltas.join('<br>')}${next.mode==='hide'?'':`<div>面一碗 ＋ 烧梅一份　${S.money(next.prices[0]+next.prices[1])} 元</div>`}<ul>${changed.map(i=>`<li>${S.names[i]}${i>=3?'（含配文）':''}</li>`).join('')}</ul>`:'没有需要更新的物料。';
}
function markPending(e){
 if(e.target.name==='mode'&&e.target.value==='ref'){
  for(const [i,x] of S.data().prices.entries())$('#editor').elements['p'+i].value=x?S.money(x):'';
 }
 if(e.target.name==='mode'&&e.target.value==='hide'){
  for(const [i,x] of current.prices.entries())$('#editor').elements['p'+i].value=x?S.money(x):'';
 }
 if(e.target.name?.startsWith('p')&&$('#editor').elements.mode.value==='ref')$('#editor').elements.mode.value='draft';
 if(e.target.id!=='confirmed')$('#confirmed').checked=false;
 pending=true;modeHint();
 $('#warning').textContent='更改尚未应用，请先更新整套物料。';
}
$('#editor').addEventListener('input',markPending);
$('#editor').addEventListener('submit',e=>{
 e.preventDefault();const f=e.target;
 try{
  const mode=f.elements.mode.value;
  if(mode==='store'&&!$('#confirmed').checked)throw Error('请先核实价格并勾选确认，或改用试算。');
  const prices=mode==='ref'?S.data().prices:S.dishes.map((name,i)=>{
   try{const v=S.cents(f.elements['p'+i].value);if(v===null&&i<2)throw Error('需要一个单价。');return v}
   catch(err){f.elements['p'+i].focus();throw Error(name+'　'+err.message)}
  });
  sync({mode,prices});message('更新完成。按需重新导出，原文件仍保留。');
 }catch(err){$('#warning').textContent=err.message}
});
function detail(i){
 const whole=i===-1,print=i>=0&&i<3,copy=whole?S.combined(current):!print?S.copy(i,current):'';
 $('#modalTitle').textContent=whole?'整组发布文案':S.names[i];
 const options=print?`<h2>${i===2?'A3 竖版':'A2 竖版'}</h2><p>成品 ${i===2?'297 × 420':'420 × 594'} mm<br>每边 3 mm 出血后 ${i===2?'303 × 426':'426 × 600'} mm</p>
 <div class="control">${button('print','打印 / PDF',i,true)}${button('bleed','含出血打印',i)}</div>
 <div class="control">${button('svg','SVG 源文件 ↓',i)}${button('bleedSvg','出血 SVG ↓',i)}${button('png','预览 PNG ↓',i)}</div>
 <p class="detail">印刷请用 PDF 或 SVG。打印时选原尺寸、无边距，关闭页眉页脚，开启背景。先核对尺寸和字形。画稿下方固定保留 AI 标识。</p>`:
 `<h2>${whole?'一篇发六图':'单张配文'}</h2><p class="detail">点击复制后可继续在发布平台调整。请确认餐品和版权标识。</p>
 <textarea id="caption" aria-label="文案" readonly>${S.esc(copy)}</textarea>
 <div class="control">${button('copy','复制文案',i,true)}${whole?'':button('png','PNG ↓',i)}${button('txt','文案 TXT ↓',i)}</div>
 <div id="copyState" role="status"></div>`;
 $('#body').innerHTML=`<div class="split"><div><div class="art ${print?'':'mobile'}">${S.canvas(whole?3:i,current)}</div>
 ${whole?'':`<div class="control">${button('view','← 上一张',i===0?2:i===3?8:i-1)}${button('view','下一张 →',i===2?0:i===8?3:i+1)}</div>`}</div>
 <section><div class="stack">${S.modeLabels[current.mode]}　·　${print?'可编辑矢量画稿':'1440 × 1920 PNG'}</div>${options}</section></div>`;
 if(!$('#view').open)$('#view').showModal();$('#view').scrollTop=0;
}
async function action(act,i){
 if(act==='close')return $('#view').close();
 if(act==='goEdit')return paint('menu');
 if(act==='reset'){sync(reference);return}
 if(pending){paint('menu');$('#warning').textContent='当前有未应用的编辑。请先更新或还原示例。';$('#warning').scrollIntoView({block:'center'});return}
 if(act==='saveDraft'){
   if(current.mode==='hide')return message('无价稿不会写入金额，原有草稿保持不变。');
   await prices({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(current.prices)});
   return message('已保存本机草稿。读取时按试算价显示。');
 }
 if(act==='loadDraft'){
   const before=current,{draft}=await prices();
   if(!draft)return message('还没有保存过本机草稿。');
   if(pending||current!==before)return message('当前稿已变化，请重新读取。');
   sync(draft);return message('已读取上次草稿，请重新核对价格。');
 }
 if(act==='view'||act==='combined')return detail(act==='combined'?-1:i);
 if(act==='copy'){
  const box=$('#caption');box.focus();box.select();let ok=false;
  try{await navigator.clipboard.writeText(box.value);ok=true}
  catch{try{ok=document.execCommand('copy')}catch{}}
  $('#copyState').textContent=ok?'文案已复制。':'已选中文案，请复制选中的文字。';return;
 }
 if(act==='txt')return E.save(E.textBlob($('#caption').value),i===-1?'整组配文.txt':E.name(i)+'.txt');
 if(act==='print'||act==='bleed')return E.print(i,current,act==='bleed');
 if(act==='svg'||act==='bleedSvg')return E.save(E.asSVG(S.canvas(i,current,act==='bleedSvg')),E.name(i)+(act==='bleedSvg'?'_含出血':'')+'.svg');
 if(working)return;
 const snapshot=current;
 try{
  working=true;$('#export').disabled=true;
  if(act==='png'){E.save(await E.png(i,snapshot),E.name(i)+'.png');return}
  if(act==='bundle'||act==='postsZip'){
   const blob=await E.bundle(snapshot,act==='postsZip',s=>message(s,true));
   E.save(blob,(act==='bundle'?'过早画报':'小红书图文')+'_'+S.modeLabels[snapshot.mode]+'.zip');
   message('下载已生成，版本为「'+S.modeLabels[snapshot.mode]+'」。');
  }
 }finally{working=false;$('#export').disabled=false}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.tab)return paint(b.dataset.tab);
 if(!b.dataset.act)return;
 action(b.dataset.act,Number(b.dataset.i)).catch(err=>{if($('#view').open)$('#view').close();message('操作未完成。'+err.message+' 请重试。')});
});
fields();paint('posters');
$('#audit').textContent='仅在本机编辑。下方将列出本次受影响的物料。';
if(location.protocol==='http:'&&location.hostname==='127.0.0.1'){
 prices().then(({ref})=>{
   reference=S.check(ref);$('#draftControls').hidden=false;
   intro.menu[2]='改价后先更新整套物料，再按需保存本机草稿。每次保存会替换上次草稿。';
   if(tab==='menu')$('#sub').textContent=intro.menu[2];
 }).catch(()=>message('无法读取本机价格库，请先导出稿件。'));
}
