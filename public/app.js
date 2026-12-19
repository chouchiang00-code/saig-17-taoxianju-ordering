'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)],screenEl=$('#body'),dlg=$('#dialog');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>(n/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}),ym=d=>d.slice(5).replace('-','月')+'日';
const glyphs={
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8',
 book:'M4 5c0-2 1-2 3-2h13v18H7c-2 0-3-1-3-3zM4 18c0-2 1-3 3-3h13M8 7h8m-8 4h6',
 chart:'M3 3v18h18M8 16v-4m5 4V6m5 10V9',
 prep:'M3 10h18a9 9 0 0 1-18 0M8 21h8M8 7c-3-2 2-3 0-5m4 5c-3-2 2-3 0-5m4 5c-3-2 2-3 0-5',
 check:'M4 12l5 5L20 6',user:'M8 7a4 4 0 1 1 8 0 4 4 0 0 1-8 0M4 21a8 8 0 0 1 16 0',
 arrow:'M4 12h16m-6-6 6 6-6 6',play:'M6 4v16l14-8z',up:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
 wallet:'M4 6h16v14H4zM4 6 17 2v4m3 5h-6v4h6',
 stop:'M6 6h12v12H6z',settings:'M3 6h9m4 0h5M3 18h4m4 0h10M12 4h4v4h-4zM7 16h4v4H7z',
 calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M9 15h6',shield:'M12 2 4 5v7q0 5 8 10 8-5 8-10V5zM8 12l3 3 5-6',
 close:'M5 5l14 14M5 19 19 5',plus:'M4 12h16M12 4v16',down:'M5 9l7 7 7-7'};
function icon(k){return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${glyphs[k]}"/></svg>`}
const tabs=[['entry','记一笔','mic'],['ledger','流水报表','chart'],['plan','明日备料','prep'],['check','语音设置','shield']];
let s,view='entry',span=1,end='',timer,busy=false,voice=null,draft=null,recording=false,planId='',planNo=0,rawText='',formText='',generation=0;
async function api(op,p){
 const isAudio=p instanceof ArrayBuffer;
 let r;try{r=await fetch('/api/'+op,p===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':isAudio?'application/octet-stream':'application/json'},body:isAudio?p:JSON.stringify(p)})}
 catch{throw Error('无法连接本机服务，请检查启动窗口后重试。')}
 const v=await r.json();if(!r.ok||!v.ok)throw Error(v.message||'没有完成，请重试');return v;
}
function toast(msg,bad=false){
 const el=$('#toast');el.textContent=msg;el.className=bad?'bad':'';el.hidden=false;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,bad?5800:3000);
}
function message(e){if(dlg.open&&$('#dialogErr'))$('#dialogErr').textContent=e.message;else toast(e.message,true)}
function modal(title,html){
 dlg.innerHTML=`<div class="line"><h2>${esc(title)}</h2><button data-act="close" class="x" aria-label="关闭">${icon('close')}</button></div>${html}<div id="dialogErr" role="alert"></div>`;
 if(!dlg.open)dlg.showModal()
}
function nav(){
 $('#nav').innerHTML=tabs.map(([k,t,i])=>`<button data-act="tab" data-v="${k}" ${view===k?'aria-current="page"':''}>${icon(i)}${t}</button>`).join('');
 $('#account').innerHTML=icon('user')+esc(s.owner)+icon('down');
 $('#foot').textContent=s.private?'独立店主账户 · 数据仅存本机':s.linked?'本机联动演示 · 仅限虚构账目':'模拟流水 · 价格供演示 · 本机离线';
}
async function refresh(){
 const seq=++generation;
 const state=await api('state?span='+span+(end?'&day='+encodeURIComponent(end):''));
 if(seq!==generation)return;
 if(s&&s.owner!==state.owner)forgetDraft();
 s=state;
 render();
}
function render(){
 nav();
 const headings={entry:'今天记点什么？',ledger:'流水与收支报表',plan:'明天备多少？',check:'离线语音设置'};
 const stamp=new Date(s.day+'T12:00:00+08:00').toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',weekday:'long'});
 screenEl.innerHTML=`<div class="head line"><div><div class="eyebrow"><i></i>${s.linked?'联动演示 · 已接入 #17 和 #21':s.private?'独立店主账本':'本机演示 · 模拟流水'} <span>·</span> ${s.day.replaceAll('-','.')} ${stamp}</div><h1>${headings[view]}</h1></div>
 <div class="actions">${s.linked?'<button data-act="refresh">同步流水</button>':''}<button class="ghost" data-act="menu">${icon('settings')}${s.linked?'共享菜单':'菜单与价格'}</button></div></div>
 ${view==='entry'?entryView():view==='ledger'?ledgerView():view==='plan'?planView():checkView()}`;
 screenEl.ariaBusy='false';
 if(draft&&view==='entry')editRows();
 if(view==='plan')recalculate().catch(message);
}
function entryView(){
 return `<div class="topgrid">
 <section class="voice">
 <div class="banner"><img src="/poster.svg" alt=""><div class="vtext"><strong>卖了多少，进了什么货？</strong>
 <p>一次可以说多笔，核对后再入账。</p>
 <div class="actions"><button class="record" data-act="mic" id="mic">${icon('mic')}开始录音</button>
 <button class="upload" data-act="file">${icon('up')}导入音频</button><input id="wav" type="file" accept="audio/*,.wav,.mp3" hidden></div>
 </div><small id="micInfo">中文离线识别　·　录音仅在本机处理</small></div>
 <div class="paper"><div class="line"><strong>口述原句</strong><div class="actions">${voice?'<button class="link" data-act="play">回听</button>':''}<button class="link" data-act="speak">试用合成语音</button><button class="link" data-act="clear">清空</button></div></div>
 <textarea maxlength="250" id="sentence" spellcheck="false" aria-label="口述原句" placeholder="说一笔或打字，例如“热干面卖了八碗，买糯米花了五十元”">${esc(formText)}</textarea>
 ${voice?`<details class="trace"><summary>本机识别 · ${voice.ms} 毫秒　查看记录</summary><p>${voice.model} · ${voice.backend}<br>音频 ${voice.seconds.toFixed(2)} 秒，${voice.cold?'首次加载':'已加载'}耗时 ${voice.loadMs} 毫秒<br>原始转写　${esc(voice.text)}<br>模型 SHA-256　${voice.sha256}</p></details>`:''}
 <div class="actions wrapline"><span class="muted">试一试</span>${['多笔更正','只补差额','进货'].map((t,i)=>`<button class="chip" data-act="sample" data-v="${i}">${t}</button>`).join('')}<button class="solid push" data-act="parse">核对明细 ${icon('arrow')}</button></div></div>
 </section>
 <aside><section class="card summary"><div class="line"><h2>${icon('wallet')}今日收支</h2><button class="link" data-act="tab" data-v="ledger">看周报 ${icon('arrow')}</button></div>
 <div class="largeNum"><small>销售实收（元）</small><b>${money(s.today.sales)}</b></div>
 <div class="duo"><div><small>进货支出</small><b>¥${money(s.today.buy)}</b></div><div><small>收支差额</small><b>¥${money(s.today.net)}</b></div></div>
 <p class="footnote">有效明细 ${s.today.count} 条 · 差额未扣除其他经营成本</p></section>
 <button class="planBtn" data-act="tab" data-v="plan"><span class="round">${icon('prep')}</span><span>明天备多少？<small>按销量、天气和余量试算</small></span>${icon('arrow')}</button></aside></div>
 <div id="work">${draft?confirmView():listView(s.rows.filter(x=>x.day===s.day).sort((a,b)=>Number(b.source==='18')-Number(a.source==='18')).slice(0,5),'今日流水',true)}</div>`;
}
function listView(rows,title,short=false){
 return `<section class="card records"><div class="line"><h2>${icon('book')}${title}</h2>${short?'<button class="link" data-act="tab" data-v="ledger">查看全部 '+icon('arrow')+'</button>':'<span class="muted">'+rows.length+' 条明细</span>'}</div>
 ${rows.length?`<div class="ltop"><span>日期 / 时间</span><span>项目</span><span>数量</span><span>来源</span><span>金额</span><span></span></div>
 ${rows.map(r=>`<details class="row ${r.status!=='paid'?'closed':''}"><summary><span>${esc(r.day.slice(5))}　${esc(r.time.slice(11,16))}</span><span><em class="${r.kind}">${r.kind==='sale'?'销售':'进货'}</em>${esc(r.label)}</span>
 <span>${r.qty} ${esc(r.unit)}</span><span>${r.source==='18'?'手动确认':r.source==='样例'?'模拟样例':'#'+esc(r.source)+' 自动'}</span><b>${r.status==='refunded'?'已退 ':r.status==='cancelled'?'撤销 ':r.kind==='sale'?'+':'−'}¥${money(r.amount)}</b>${icon('down')}</summary>
 <div class="inside"><p>${esc(r.text)}</p>${r.raw&&r.raw!==r.text?'<p>原始转写　'+esc(r.raw)+'</p>':''}
 <p>记录号　${esc(r.id)}　${r.price?'单价 ¥'+money(r.price):''} ${r.mode==='daily'?'全日总量扣除已记后补录':''}</p>
 ${r.source==='18'&&r.status==='paid'?`<button data-act="void" data-id="${esc(r.id)}" class="warn">撤销这笔</button>`:''}</div></details>`).join('')}`:'<p class="empty">这段时间还没有流水。记下第一笔，再回来查看。</p>'}</section>`;
}
function confirmView(){
 return `<section class="card review" id="review"><div class="line"><h2>${icon('check')}请核对这 ${draft.entries.length} 笔</h2><button class="link" data-act="cancel">取消核对</button></div>
 <p>“${esc(draft.text)}”</p>
 ${draft.hints.length?'<div class="hint">'+draft.hints.map(esc).join('<br>')+'</div>':''}
 ${draft.entries.map((e,i)=>`<div class="edit" data-index="${i}">
 <label>类别<select name="kind"><option value="sale">销售</option><option value="buy" ${e.kind==='buy'?'selected':''}>进货</option></select></label>
 ${e.kind==='sale'?`<label>菜品<select name="item"><option value="">请确认菜名</option>${options(e.item)}</select></label>
 <label>记账方式<select name="mode"><option value="extra">另记一笔</option><option value="daily" ${e.mode==='daily'?'selected':''}>全天总量</option></select></label>`:`<label>原料名称<input name="label" maxlength="24" value="${esc(e.label)}"></label><label>单位<input name="unit" maxlength="6" value="${esc(e.unit)}"></label>`}
 <label>数量<input type="number" step="any" min="0" name="qty" value="${esc(e.qty)}"></label>
 <label>${e.kind==='sale'?'本次记入（元）':'总价（元）'}<input type="number" step=".01" min="0" name="amount" value="${e.amount!=null?(e.amount/100).toFixed(2):''}" ${e.kind==='sale'?'readonly':''}></label>
 <button class="x" data-act="remove" data-v="${i}" aria-label="移除此行">${icon('close')}</button><p class="desc"></p></div>`).join('')}
 <div class="line"><button data-act="append">${icon('plus')}添一笔</button><button class="solid" data-act="commit">${icon('check')}确认入账</button></div></section>`;
}
function options(id){return s.menu.map(x=>`<option value="${esc(x.id)}" ${x.id===id?'selected':''}>${esc(x.label)} · ${esc(x.unit)}</option>`).join('')}
function editRows(){
 $$('.edit').forEach(row=>{
  const e=draft.entries[Number(row.dataset.index)],m=s.menu.find(x=>x.id===e.item),info=row.querySelector('.desc');
  if(e.kind==='buy'){info.textContent='记录本次进货总价。没有数量时可填 1 笔。';return}
  if(!m){info.textContent='请从菜单选择实际菜品，并核对数量。';return}
  const booked=s.rows.reduce((n,r)=>n+(r.day===s.day&&r.status==='paid'&&r.item===m.id&&r.unit===m.unit?r.qty:0),0);
  const extra=(e.qty||0)-(e.mode==='daily'?booked:0);
  const wrong=e.unit!==m.unit||e.amount!==m.price*e.qty;
  const amount=Math.max(0,extra)*m.price;
  row.querySelector('[name=amount]').value=(amount/100).toFixed(2);
  info.textContent='单价 ¥'+money(m.price)+' / '+m.unit+'　已记 '+booked+' '+m.unit+'　'+(extra>=0?'本次'+(e.mode==='daily'?'补':'另记')+' '+extra+' '+m.unit:'总数比已记少，请核对')+(wrong?'　原句单位或金额与菜单不符。请重新填写数量核准。':'');
  info.classList.toggle('error',wrong||extra<0);
 });
}
function drawReview(){
 $('#work').innerHTML=confirmView();editRows();
 $('#work').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function ledgerView(){
 const days=s.summary.days,peak=Math.max(...days.flatMap(d=>[d.sales,d.buy]),1),a=s.summary;
 return `<section class="card report"><div class="line"><div class="actions periods">${[[1,'日报'],[7,'周报 · 7 天'],[30,'30 天']].map(([n,label])=>`<button data-act="period" data-v="${n}" class="${span===n?'solid':'ghost'}">${label}</button>`).join('')}</div>
 <label class="date">截至<input type="date" id="end" value="${end||s.day}" max="${s.day}"></label></div>
 <div class="stats">${[['销售实收','¥'+money(a.sales)],['进货支出','¥'+money(a.buy)],['收支差额','¥'+money(a.net)],['有效明细',a.count+' 条']].map(p=>`<div><small>${p[0]}</small><b>${p[1]}</b></div>`).join('')}</div>
 ${span===1?'':`<div class="chartbar line"><h3>${days[0].day} 至 ${days.at(-1).day}</h3><small><i class="g"></i>实收　<i class="y"></i>进货</small></div>
 <div class="bars">${days.map((d,i)=>`<button data-act="day" data-v="${d.day}" title="${d.day} 销售 ¥${money(d.sales)} 进货 ¥${money(d.buy)}">
 <span><u style="height:${d.sales*100/peak}%"></u><u style="height:${d.buy*100/peak}%"></u></span><small>${span===7||i%5===0||i===29?d.day.slice(5):'　'}</small></button>`).join('')}</div>`}
 <div class="line flat"><small>按北京时间，撤销和全退冲回原日。排除 ${a.voided} 条，差额未扣除其他成本。${span>1?'点柱形查看当日。':''}</small><button data-act="export" class="link">导出明细 CSV</button></div></section>
 ${listView(reportRows(),'逐笔核对')}</div>`
}
function reportRows(){return s.rows.filter(r=>r.day>=s.summary.days[0].day&&r.day<=s.summary.days.at(-1).day)}
function planView(){
 if(!s.menu.some(m=>m.id===planId))planId=s.menu[0].id;
 return `<div class="topgrid calc">
 <section class="card"><div class="line"><h2>${icon('prep')}收工核对</h2><button class="link" data-act="actual">带入账本</button></div>
 <form id="planform"><label>选择菜品<select id="dish" name="id">${options(planId)}</select></label>
 <div class="line"><div class="actions scenarios"><button type="button" data-act="caseA">甲日 · 早售罄</button><button type="button" data-act="caseB">乙日 · 有剩余</button></div></div>
 <div class="fields"><label>当日销量<input name="sold" type="number" min="0"></label><label>同类日均销量<input name="similar" type="number" min="0" step="any"></label>
 <label>收工余量<input name="left" type="number" min="0" value="0"></label><label>售罄后询问（次）<input name="asks" type="number" min="0" value="0"></label>
 <label>售罄时间（可空）<input type="time" name="soldAt"></label><label>明日天气<select name="weather"><option value="normal">平常 × 1.00</option><option value="rain">下雨 × 0.90</option><option value="sun">晴好 × 1.05</option></select></label></div></form>
 <p class="footnote">手动选择天气。询问只作需求信号，不计销售。数量按所选菜品的销售单位填写，试算不会改变账目。</p></section>
 <section id="out" class="card" aria-live="polite">正在试算…</section></div>
 <section class="card explanation"><h2>备料规则</h2><p>用当天销量和最近 29 天内最多 7 个同类日均值估计基础量。同类日按明天是工作日或周末划分，只看有该菜同单位成交的日期。缺样本时用今天的销量。</p>
 <p>10 点前售罄按询问数的 35% 增补，10–12 点按 25%，之后按 15%。上限为基础量的 15%，均向上取整。未售罄按余量的一半向上取整下调。系数为演示假设，未用真实店铺数据校准。</p></section>`;
}
function planParams(){
 const p=Object.fromEntries(new FormData($('#planform')));
 for(const k of ['sold','similar','asks','left'])if(p[k]!=='')p[k]=Number(p[k]);else delete p[k];
 return p;
}
async function recalculate(){
 const gen=++planNo,out=$('#out');if(!out)return;
 out.innerHTML='<p>正在按当前条件试算…</p>';
 try{
  const p=planParams(),v=await api('preview',p);if(gen!==planNo||!out.isConnected)return;
  const f=$('#planform').elements;if(p.sold==null)f.sold.value=v.actual;if(p.similar==null)f.similar.value=v.mean;
  const old=s.plans.find(x=>x.id===v.id);
  out.innerHTML=`<div class="badge">${v.custom?'情景试算':'账本测算'} · ${v.day}</div><h2>${esc(v.label)}</h2><div class="result">${v.qty} <span>${esc(v.unit)}</span></div>
  <ol>${v.steps.map(x=>'<li>'+esc(x)+'</li>').join('')}</ol>
  <p class="footnote">同类日样本 · ${v.samples.length?v.samples.map(x=>x.day.slice(5)+' 售 '+x.qty).join('　'):'暂无，以今天为准'}</p>
  <button class="solid full" data-act="planSave" ${v.custom?'disabled':''}>${v.custom?'切回账本后才能保存':s.linked?'保存并同步至 #17 与 #21':'保存明日建议'}</button>
  ${old?'<p class="footnote">已保存 '+old.day+' 建议 '+old.qty+' '+esc(v.unit)+'</p>':''}`;
 }catch(e){if(gen===planNo)out.textContent=e.message}
}
function checkView(){
 return `<section class="card proof"><h2>本机语音识别</h2>
 <p>如只用文字记账，可跳过语音设置。在「记一笔」输入菜品和数量，核对明细后确认。</p>
 <p>如要录音，请在项目目录运行 <code>npm ci --ignore-scripts</code>。按 README 说明把 Paraformer 中文小型版的 model.int8.onnx 和 tokens.txt 放到 models 目录，重启服务。</p>
 <p>对着麦克风说“热干面卖了八碗”，结束录音后，在「本机识别」里核对转写。也可导入音频。合成语音示例另需 Windows 普通话语音包。</p></section>`;
}
function forgetDraft(){draft=null;formText='';rawText='';voice=null;AudioBook.forget()}
function openMenu(){
 modal(s.linked?'联动菜单':'菜单与价格',`<p>${s.linked?'联动时请在 #17 或 #21 调整菜单。':'鱼籽炸酱面 18 元、财鱼烧梅 12 元为历史参考价。其余为演示价，改价只影响新账。'}</p>
 ${s.menu.map(m=>`<div class="menuLine"><span>${esc(m.label)}</span><strong>¥${money(m.price)} / ${esc(m.unit)}</strong>${s.linked?'':`<button class="link" data-act="menuEdit" data-id="${esc(m.id)}">编辑</button>`}</div>`).join('')}
 ${s.linked?'':`<button class="solid full" data-act="menuEdit">${icon('plus')}新增菜品</button>`}`)
}
async function detect(file){
 $('#micInfo').textContent='正在本机识别…';$('#mic').disabled=true;
 try{const pcm=await AudioBook.prepare(file);voice=await api('recognize',pcm);formText=rawText=voice.text;draft=null;render();await parseDraft()}
 finally{if($('#mic')){$('#mic').disabled=false;$('#micInfo').textContent='中文离线识别　·　录音仅在本机处理'}}
}
async function parseDraft(){
 formText=$('#sentence').value.trim();
 if(!formText)throw Error('请先录音或填入一句账目。');
 const result=await api('parse',{text:formText});
 if(result.revision!==s.revision){await refresh();throw Error('账本已有更新，请再次核对。')}
 draft={...result,text:formText,raw:rawText,requestId:crypto.randomUUID()};drawReview()
}
function account(){
 modal('本机账本',`<p>正在使用「${esc(s.owner)}」。演示账本只放虚构数据。店主账户独立存储，不参与跨题联动。</p>
 ${s.private?'<button data-act="logout" class="solid full">退出并返回演示</button>':`<div id="auth"><label>店主账户名<input name="name" maxlength="18" autocomplete="off"></label>
 <label>本机密码（8 位以上）<input name="password" type="password" maxlength="80" autocomplete="off"></label>
 <div class="line"><button data-act="create">新建独立账本</button><button class="solid" data-act="login">登录</button></div></div>
 <p>密码不能找回。共用设备用完请退出。此演示未加密磁盘，请勿输入真实敏感信息。</p>
 ${!s.linked?'<button data-act="reset" class="warn">重置演示数据</button>':''}`}`)
}
function confirmAction(title,text,action,id=''){
 modal(title,`<p>${esc(text)}</p><div class="line"><button data-act="close">取消</button><button class="solid" data-act="${action}" data-id="${esc(id)}">确认</button></div>`);
}
function formValues(root){return Object.fromEntries([...root.querySelectorAll('[name]')].map(x=>[x.name,x.value.trim()]))}
function exportCSV(){
 const r=reportRows().map(x=>[x.id,x.day,x.source,x.label,x.qty,x.unit,(x.amount/100).toFixed(2),x.kind==='sale'?'销售':'进货',x.status,x.text]);
 const cell=v=>'"'+String(v).replace(/^\s*[=+\-@]/,"'$&").replaceAll('"','""')+'"';
 const url=URL.createObjectURL(new Blob(['\uFEFF'+[['记录号','日期','来源','项目','数量','单位','金额元','类型','状态','原句'],...r].map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const el=document.createElement('a');el.href=url;el.download='陶仙居流水-'+s.summary.days.at(-1).day+'.csv';el.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function click(b){
 const {act,v,id}=b.dataset;
 if(recording&&act!=='mic')throw Error('请先结束录音');
 switch(act){
 case 'close':dlg.close();return;
 case 'tab':view=v;if(v==='ledger')span=7;else span=1;end='';await refresh();if(draft&&view==='entry')editRows();window.scrollTo(0,0);return;
 case 'sample':forgetDraft();formText=['今天鱼籽面卖了三十二碗，买鱼籽花一百二。更正，面是二十三碗','今天鱼籽面总共卖了三十碗，扫码二十六碗','买了糯米十斤，花了五十元'][Number(v)];render();return;
 case 'clear':forgetDraft();render();return;
 case 'cancel':draft=null;render();return;
 case 'parse':return parseDraft();
 case 'speak':{
  const n=$('#micInfo');n.textContent='正在使用本机普通话语音包生成测试音频…';
  try{
   const res=await fetch('/api/sample',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
   if(!res.ok)throw Error((await res.json()).message);
   await detect(await res.blob());toast('系统合成样音已转写。点「回听」可收听原音。');
  }finally{if(n.isConnected)n.textContent='中文离线识别　·　录音仅在本机处理'}
  return;
 }
 case 'file':$('#wav').click();return;
 case 'play':return $('#playback').play();
 case 'mic':
  if(!recording){
   await AudioBook.begin(t=>$('#micInfo').textContent='正在录音　'+t+' 秒 / 30 秒',()=>$('#mic')?.click());recording=true;
   b.innerHTML=icon('stop')+'结束录音';b.classList.add('active');$('#micInfo').textContent='正在录音，请说出账目…';return
  }
  recording=false;b.innerHTML=icon('mic')+'开始录音';b.classList.remove('active');return detect(await AudioBook.stop());
 case 'remove':draft.entries.splice(Number(v),1);if(!draft.entries.length){draft=null;render()}else drawReview();return;
 case 'append':draft.entries.push({kind:'buy',qty:1,label:'',unit:'笔'});drawReview();return;
 case 'commit':{
  if($$('.edit .error').length)throw Error('请确认不一致的销售单位、价格或数量。');
  const r=await api('commit',draft);forgetDraft();await refresh();toast(r.added?'已记入 '+r.added+' 条明细':'这些销售已入账，未重复记入。');return;
 }
 case 'void':confirmAction('撤销这条明细？','这笔记录会保留撤销标记，日报、周报与备料建议将排除其金额和销量。','confirmVoid',id);return;
 case 'confirmVoid':await api('void',{id,revision:s.revision});dlg.close();draft=null;await refresh();toast('已撤销，原单仍可追溯。');return;
 case 'reset':return confirmAction('重置演示账本？','本次演示记录和菜单改动会被清除，重新生成近 30 天数据。独立账户不受影响。','confirmReset');
 case 'confirmReset':await api('reset',{confirm:true,revision:s.revision});dlg.close();forgetDraft();view='entry';span=1;end='';return refresh();
 case 'account':return account();
 case 'login':case 'create':case 'logout':{
  await api(act==='logout'?'logout':'login',act==='logout'?{}:{...formValues($('#auth')),mode:act});dlg.close();forgetDraft();view='entry';span=1;end='';return refresh();
 }
 case 'refresh':draft=null;await refresh();toast('已同步本机账本。');return;
 case 'period':span=Number(v);return refresh();
 case 'day':span=1;end=v;return refresh();
 case 'export':return exportCSV();
 case 'actual':return render();
 case 'caseA':case 'caseB':{
  const f=$('#planform').elements,early=act==='caseA';
  Object.entries({sold:30,similar:30,left:early?0:5,asks:early?6:0,soldAt:early?'09:00':'',weather:'normal'}).forEach(([k,val])=>f[k].value=val);
  return recalculate();
 }
 case 'planSave':await api('plan',{...planParams(),revision:s.revision});s=await api('state');toast(s.linked?'已保存并同步备料建议':'已保存当日的明日备料建议');return recalculate();
 case 'menu':return openMenu();
 case 'menuEdit':{
  const m=s.menu.find(x=>x.id===id);modal(m?'编辑菜品':'新增菜品',`<div id="editMenu"><label>菜名<input maxlength="24" name="label" value="${esc(m?.label)}"></label>
  <label>单位<input name="unit" maxlength="6" value="${esc(m?.unit||'份')}"></label><label>单价（元）<input type="number" min=".01" step=".01" name="price" value="${m?(m.price/100).toFixed(2):''}"></label>
  <button class="solid full" data-act="menuSave" data-id="${esc(id)}">保存</button></div>`);return
 }
 case 'menuSave':{
  const data=formValues($('#editMenu'));if(!/^\d+(\.\d{1,2})?$/.test(data.price))throw Error('请填写单价，最多两位小数');
  await api('menu',{...data,price:Math.round(Number(data.price)*100),id,revision:s.revision});draft=null;await refresh();return openMenu()
 }
 case 'rules':return modal('账本使用说明','<p>录音、上传音频或打字后，先检查品名、单位、数量及收支，再点「确认入账」。当日总数会扣掉该菜已有的同单位销量。若是额外销售请选择「另记一笔」。仅支持当天录入。</p><p>支持 35 秒以内的短音频，浏览器直接录音最多 30 秒。音频只在本机内存中处理，确认后的转写和手动调整内容随账目保存在本机。微信、支付、真实财务账户均未接入。</p><p>日报与周报按北京时间统计。联动订单请从原端退款或取消。独立店主账户不加入联动，演示数据仅供测试。</p>');
 }
}
async function guard(fn){
 if(busy)return;
 busy=true;document.body.setAttribute('aria-busy','true');
 try{await fn()}catch(e){message(e)}finally{busy=false;document.body.removeAttribute('aria-busy')}
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(b)guard(()=>click(b))});
document.addEventListener('input',ev=>{
 const el=ev.target;
 if(el.id==='sentence'){
  formText=el.value;if(draft){draft=null;$('#work').innerHTML='<p class="hint">原句已变，请重新核对明细。</p>'}
 }
 const row=el.closest('.edit');
 if(row&&draft){
  const i=Number(row.dataset.index),e=draft.entries[i],k=el.name;
  if(k==='kind'){draft.entries[i]=el.value==='buy'?{kind:'buy',label:'',qty:1,unit:'笔'}:{kind:'sale',item:'',mode:'extra',qty:1};drawReview();return}
  e[k]=k==='qty'?Number(el.value):k==='amount'?(/^\d+(\.\d{1,2})?$/.test(el.value)?Math.round(Number(el.value)*100):null):el.value;
  if(e.kind==='sale'&&['item','qty'].includes(k)){
   const m=s.menu.find(x=>x.id===e.item);e.unit=m?.unit;e.price=m?.price;e.amount=e.qty*(m?.price||0);
   if(k==='item')delete e.scan;
  }
  editRows();
 }
 if(el.closest('#planform')&&el.id!=='dish')recalculate().catch(message);
});
document.addEventListener('change',ev=>{
 const el=ev.target;
 if(el.id==='wav'&&el.files[0]){const f=el.files[0];el.value='';guard(()=>detect(f))}
 if(el.id==='dish'){planId=el.value;render()}
 if(el.id==='end'&&el.value){end=el.value;guard(refresh)}
});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
setInterval(async()=>{
 if(busy||recording||!s||document.hidden||dlg.open)return;
 try{
  const u=await api('state?span='+span+(end?'&day='+end:''));
  if(busy||recording||dlg.open)return;
  if(u.owner!==s.owner){forgetDraft();location.reload();return}
  if(!s.linked||u.revision===s.revision)return;
  if(draft||view==='plan'||view==='entry'&&formText||$('details[open]')){
   $('#foot').textContent='联动账本已有更新，请同步后核对';return;
  }
  s=u;render();
 }catch{}
},2500);
refresh().catch(e=>{screenEl.innerHTML='<section class="card"><h2>未能读取账本</h2><p>'+esc(e.message)+'</p><button data-act="refresh">重试</button></section>'});
