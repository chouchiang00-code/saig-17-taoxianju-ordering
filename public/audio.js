'use strict';
const AudioBook=(()=>{
 let stream,recorder,ctx,chunks=[],start=0,clock,url;
 async function begin(onTick,onLimit){
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('当前浏览器无法录音。请用本机 Chrome 或 Edge，或选择音频文件。');
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false});
   recorder=new MediaRecorder(stream);chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   recorder.start(500);start=performance.now();
   clock=setInterval(()=>{const t=Math.floor((performance.now()-start)/1000);onTick(t);if(t>=30){clearInterval(clock);onLimit()}},200);
  }catch(e){cleanup();throw Error('未获取麦克风。请检查权限和设备，也可导入音频或输入文字。')}
 }
 function cleanup(){clearInterval(clock);stream?.getTracks().forEach(t=>t.stop());stream=null}
 function stop(){
  clearInterval(clock);
  return new Promise((resolve,reject)=>{
   if(!recorder||recorder.state==='inactive'){cleanup();reject(Error('录音中断，请重录。'));return}
   recorder.onstop=()=>{cleanup();resolve(new Blob(chunks,{type:recorder.mimeType}))};recorder.stop();
  });
 }
 async function prepare(file){
  if(file.size>12*1024*1024)throw Error('音频超过 12 MB，请改用短音频。');
  let raw;try{
   ctx=new AudioContext();raw=await ctx.decodeAudioData(await file.arrayBuffer());
  }catch{throw Error('无法解码，请使用浏览器支持的 WAV 或 MP3 文件。')}finally{if(ctx)await ctx.close()}
  if(raw.duration>35||raw.duration<.2)throw Error('请使用 0.2 至 35 秒的音频。');
  const offline=new OfflineAudioContext(1,Math.round(raw.duration*16000),16000),src=offline.createBufferSource();src.buffer=raw;src.connect(offline.destination);src.start();
  const mono=(await offline.startRendering()).getChannelData(0),pcm=new Int16Array(mono.length);
  for(let i=0;i<mono.length;i++)pcm[i]=Math.round(Math.max(-1,Math.min(1,mono[i]))*32767);
  forget();url=URL.createObjectURL(file);document.querySelector('#playback').src=url;
  return pcm.buffer;
 }
 function forget(){const a=document.querySelector('#playback');a.pause();a.removeAttribute('src');if(url)URL.revokeObjectURL(url);url=null;chunks=[]}
 window.addEventListener('pagehide',()=>{cleanup();forget()});
 return {begin,stop,prepare,forget};
})();
