'use strict';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const btn=(act,title,cls='',extra='')=>`<button data-do="${act}" class="${cls}" ${extra}>${title}</button>`;
const tag=l=>`<span class="tag ${l==='好评'?'good':l==='差评'?'bad':'mid'}">${l}</span>`;
const modal=$('#modal'),screen=$('#screen'),titles={inbox:'外卖口碑簿',stats:'从留言到改进',proof:'逐条核对分类'};
let rows=[],active,filter='全部',view='inbox',search='',review=null,busy=false,timer,missOnly=false,version='',stamp='',poll=false;
const edits=new Map(),item=()=>rows.find(r=>r.id===active),code=r=>r.sample?'样本 '+r.sample:'现场 '+r.id;
const urgent=r=>r.label==='差评'&&!r.read&&!r.receipt;
const pass=(r,k)=>k==='全部'||(k==='未读差评'?urgent(r):k==='已回执'?!!r.receipt:k==='待确认'?!r.receipt:k===r.label);
const visible=()=>rows.filter(r=>pass(r,filter)&&[r.body,r.concerns.join(' '),r.receipt,code(r)].join(' ').includes(search));
function toast(t){const el=$('#toast');clearTimeout(timer);el.textContent=t;el.hidden=false;timer=setTimeout(()=>el.hidden=true,3800)}
function show(title,body){modal.innerHTML=`<h2>${title}</h2>${body}<p class="error" role="alert"></p>`;if(!modal.open)modal.showModal()}
async function api(op,p){
 const r=await fetch('/api/'+op,p?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)}:{cache:'no-store'});
 const data=await r.json();if(!data.ok)throw Error(data.message);return data;
}
function loadData(data){
 rows=data.rows.sort((a,b)=>a.sample&&b.sample?a.sample.localeCompare(b.sample):b.id-a.id);
 version=data.version;stamp=data.clock.slice(0,10).replaceAll('-','.');
 if(!item())active=(rows.find(urgent)||rows[0])?.id;
 for(const [id,x] of edits)if(!rows.some(r=>r.id===id&&r.revision===x.rev))edits.delete(id);
}
async function reload(){loadData(await api('state'));draw()}
function draw(){
 $('#heading').textContent=titles[view];$('#stamp').textContent='店主工作台　/　'+stamp;
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.do===view));
 if(view==='proof')return proof();if(view==='stats')return stats();
 if(!visible().some(r=>r.id===active))active=visible()[0]?.id;
 const counts=['全部','未读差评','待确认','已回执'];
 screen.innerHTML=`<section class="stats">${counts.map((x,i)=>btn('filter',`<b>${rows.filter(r=>pass(r,x)).length}</b>${['总评价','未读差评','待确认','模拟回执'][i]}`,i===1?'urgent':'',`data-value="${x}"`)).join('')}</section>
 <div class="grid"><section><div class="listhead"><input id="search" type="search" aria-label="搜索评价" placeholder="搜菜品、问题或回执号" value="${esc(search)}"><div class="tabs">${['全部','好评','中评','差评','已回执',...(['未读差评','待确认'].includes(filter)?[filter]:[])].map(x=>btn('filter',x,x===filter?'active':'',`data-value="${x}"`)).join('')}</div></div>
 <div class="list" id="reviews"></div></section><section id="detail"></section></div>`;
 list();detail();
}
function list(){
 const box=$('#reviews'),top=box.scrollTop;
 box.innerHTML=visible().map(r=>btn('select',`<div class="rowtop">${tag(r.label)} <b>${esc(r.concerns[0])}</b><small>${urgent(r)?'● 未读':r.receipt?'已回执':code(r)}</small></div><p>${esc(r.body)}</p>`,r.id===active?'chosen':'',`data-id="${r.id}"`)).join('')||'<p class="empty">暂无匹配评价</p>';
 box.scrollTop=top;
}
function detail(){
 const r=item(),host=$('#detail');
 if(!r){host.innerHTML='<p class="empty">请选择评价，或切换筛选条件。</p>';return}
 const value=edits.get(r.id)?.text??r.draft;
 host.innerHTML=`<div class="line"><div class="ops">${tag(r.label)}<span class="muted">${code(r)} · 仅供测试</span></div>
 ${r.receipt?tag('已回执'):`<select id="correct" aria-label="店主复核分类"><option value="">复核分类</option><option>好评</option><option>中评</option><option>差评</option></select>`}</div>
 <blockquote>${esc(r.body)}</blockquote>
 <div class="line"><span class="muted">录入于 ${esc(r.stamp)}${r.corrected?' · 已人工复核':''}</span>${urgent(r)?btn('read','标为已读','light'):''}</div>
 <div class="context"><p><b>${r.mixed?'同时有肯定和投诉　':''}${esc(r.concerns.join(' · '))}</b></p>
 <p>判断依据　${esc(r.cues.map(x=>'「'+x+'」').join(' '))}</p><p>店内跟进　${esc(r.action)}</p></div>
 ${r.receipt?`<h2>模拟回执</h2><div class="notice"><b>${esc(r.receipt)}</b>　${esc(r.sent)}<p>${esc(r.final)}</p></div><p class="sub">已由店主确认，仅在本机记一条回执，未向平台发送。</p>`:
 `<div class="line"><h2>回复草稿</h2><span class="muted">${esc(r.source)}</span></div>
 <textarea class="reply" id="draft" aria-label="回复草稿" maxlength="260">${esc(value)}</textarea>
 <div class="line"><div class="ops">${btn('restore','恢复建议','light')+btn('rewrite','本机 Qwen 润色','light')}</div><small id="count">${value.length} / 260</small></div>
 <p class="sub">${r.corrected?'已调整分类，请核对并修改原稿。':''}请核查人名、地址及承诺。预览时执行本机隐私检查。</p>
 <div class="ops save">${btn('save','保存草稿')+btn('preview','预览并确认 →','green')}</div>`}
 <details ${r.receipt?'open':''}><summary>处理记录 · ${r.events.length} 条</summary>${r.events.map(e=>`<p class="sub">${esc(e.stamp)}　${esc(e.event)}</p>`).join('')}</details>`;
}
function proof(){
 const test=rows.filter(r=>r.ref),mistakes=test.filter(r=>r.detected!==r.ref),n=test.length-mistakes.length;
 screen.innerHTML=`<section class="paper"><div class="label">固定的模拟样本　/　不含现场导入</div><div class="line"><h2 class="headline">${n} / ${test.length}　${(100*n/test.length).toFixed(1)}%</h2>${btn('miss',missOnly?'显示全部':'只看错例 '+mistakes.length)}</div><p>每条先从正文计算分类，再与参考标签比较。人工改判不计入原始准确率。</p><p class="sub">这是开发样本回测。反讽、方言和省略语仍可能误判，请店主复核。</p>
 ${(missOnly?mistakes:test).map(r=>`<div class="proofrow"><span>${esc(r.sample)}　参考 ${tag(r.ref)}　预测 ${tag(r.detected)}</span><p>${esc(r.body)}</p>${btn('jump','查看','light','data-id="'+r.id+'"')}</div>`).join('')||'<div class="empty">本组暂无错例</div>'}</section>`;
}
function stats(){
 const count=new Map(),bad=rows.filter(r=>r.label==='差评');
 for(const r of bad)for(const topic of r.concerns)count.set(topic,(count.get(topic)||0)+1);
 screen.innerHTML=`<div class="grid"><section class="paper"><div class="label">需要先处理</div><h2 class="headline">${rows.filter(urgent).length} 条未读差评</h2><p>当前共 ${bad.length} 条差评，含店主改判。多问题会分别计入。</p><br>${btn('filter','查看未读差评','green','data-value="未读差评"')}<p class="sub">仅分析本机模拟数据，不能推断实际经营。</p></section><section class="paper"><h2>差评涉及哪些环节</h2>
 ${[...count].sort((a,b)=>b[1]-a[1]).map(([t,n])=>`<div class="topic"><div class="line"><b>${esc(t)} · ${n} 条</b>${btn('topic','看原文 →','light','data-key="'+esc(t)+'"')}</div><div class="bar"><b data-width="${n/bad.length}"></b></div><p class="sub">${esc(bad.find(r=>r.concerns[0]===t)?.action||'对照原文核查')}</p></div>`).join('')||'<p>暂无差评。</p>'}</section></div>`;
 document.querySelectorAll('.bar b').forEach(el=>el.style.width=100*Number(el.dataset.width)+'%');
}
async function action(a,b){
 const r=item(),p=r?{id:r.id,revision:r.revision}:{};
 if(a==='reload'){await reload();toast('已同步本机记录');return}
 if(titles[a]){view=a;draw();return}
 if(['jump','filter','topic'].includes(a)){
  filter=b.dataset.value||(a==='topic'?'差评':'全部');search=b.dataset.key||'';view='inbox';active=Number(b.dataset.id)||visible()[0]?.id;draw();return;
 }
 if(a==='miss'){missOnly=!missOnly;return proof()}
 if(a==='select'){active=Number(b.dataset.id);list();detail();if(innerWidth<721)$('#detail').scrollIntoView();return}
 if(a==='add'){
  show('导入模拟评价',`<p>每行一条，单次最多 100 条。请勿输入真实顾客信息。重复内容仅保留一条。</p><input type="file" id="file" accept=".txt,.tsv" aria-label="选择测试文本"><textarea id="incoming" rows="5" placeholder="例如　面不错，打包漏了一份烧麦"></textarea>${btn('sample','填入试用文本','light')}<div class="ops">${btn('close','取消')+btn('import','导入并分类','green')}</div>`);return
 }
 if(a==='sample'){$('#incoming').value='面不错，打包漏了一份烧麦。\n特地来吃鱼籽面，到店才知道卖完了。\n烧梅皮薄馅足，过早很合胃口。';return}
 if(a==='close'){modal.close();review=null;return}
 if(a==='import'){
  const out=await api(a,{text:$('#incoming').value});modal.close();active=out.id;view='inbox';filter='全部';search='';await reload();
  toast('新增 '+out.added+' 条 · '+(out.alerts?'请优先查看 '+out.alerts+' 条差评':'没有新增差评'));return
 }
 if(a==='reset')return show('重置本机演示？',`<p>将清除本轮新增的模拟评价、草稿和回执，恢复 50 条测试样本。此操作无法撤销。</p><div class="ops">${btn('close','取消')+btn('resetNow','确认重置','green')}</div>`);
 if(a==='resetNow'){await api('reset',{confirmed:true});modal.close();edits.clear();active=null;filter='全部';search='';view='inbox';return reload()}
 if(a==='restore'){$('#draft').value=r.seed;$('#draft').dispatchEvent(new Event('input',{bubbles:true}));return}
 if(a==='preview'){
   const result=await api('preview',{...p,draft:$('#draft').value});review=result.review;edits.delete(active);
   await reload();
   show('店主确认回复',`<p class="sub">原评价　${esc(r.body)}</p><div class="notice">${esc(review.draft)}</div><p>自动筛查未发现已知风险。请再次核对隐私和处理承诺。确认后生成本机模拟回执，不会发到外卖平台。</p><div class="ops">${btn('cancel','取消，继续修改')+btn('send','确认模拟发送','green')}</div>`);return
 }
 if(a==='send'||a==='cancel'){
   let v;
   try{v=await api(a,{...review,confirmed:a==='send'})}
   catch(e){modal.close();review=null;await reload();throw e}
   modal.close();review=null;
   filter='全部';search='';await reload();toast(v.receipt?'本机已记录 · '+v.receipt:'已取消，未发送');return
 }
 if(a==='rewrite'){
   if(edits.has(active))throw Error('请先保存编辑内容。本机模型将基于规则建议另拟回复。');
   b.textContent='本机润色中…';toast('正在请求本机模型，最长约 35 秒');
 }
 if(a==='correct'||a==='read'){
   if(edits.has(active))throw Error('请先保存草稿。');
   if(a==='correct'){p.label=b.value;filter='全部';search=''}
 }
 if(a==='save')p.draft=$('#draft').value;
 await api(a,p);edits.delete(active);await reload();toast(a==='rewrite'?'已生成本机模型候选，仍需店主确认':'记录已更新');
}
async function run(a,b){
 if(busy)return;busy=true;const old=b.textContent;b.disabled=true;
 try{await action(a,b)}catch(e){
   if(modal.open)$('#modal .error').textContent=e.message;else toast(e.message);
   if(a==='rewrite')b.textContent=old;
 }finally{b.disabled=false;busy=false}
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-do]');if(b)run(b.dataset.do,b)});
document.addEventListener('input',e=>{
 if(e.target.id==='search'){search=e.target.value.trim();active=visible()[0]?.id;list();detail()}
 if(e.target.id==='draft'){edits.set(active,{text:e.target.value,rev:item().revision});$('#count').textContent=e.target.value.length+' / 260'}
});
document.addEventListener('change',async e=>{
 if(e.target.id==='correct'&&e.target.value)run('correct',e.target);
 if(e.target.id==='file'&&e.target.files.length){
   const f=e.target.files[0];if(f.size>100000){$('#modal .error').textContent='请分批导入小于 100 KB 的文本。';return}
   const lines=(await f.text()).split(/\r?\n/);$('#incoming').value=f.name.endsWith('.tsv')?lines.filter(x=>x&&!x.startsWith('编号\t')).map(x=>x.split('\t').at(-1)).join('\n'):lines.join('\n');
 }
});
modal.addEventListener('cancel',e=>{if(review){e.preventDefault();run('cancel',$('[data-do=cancel]'))}});
setInterval(async()=>{
 if(poll||busy||modal.open||document.hidden||!version)return;poll=true;
 try{const data=await api('state');if(!busy&&!modal.open&&data.version!==version&&data.rows.some(r=>urgent(r)&&!rows.some(x=>r.id===x.id&&urgent(x)))){
   toast('新差评待处理，请查看未读差评。');if(!edits.size){loadData(data);draw()}
 }}catch{}finally{poll=false}
},2500);
reload().catch(()=>{screen.textContent='收件箱暂时打不开，请确认服务后点刷新。'});
