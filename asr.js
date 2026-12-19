'use strict';
// 16 kHz mono 16-bit raw PCM. Never write microphone data to disk.
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const base=path.join(__dirname,'models');
const files={'model.int8.onnx':'3ef6c19369b912f7caf3cef8e545c5ccd1a33d9d7ec792a46668dc41c4b229ec','tokens.txt':'4b2d964e18b9cf139b473003b6698fb2ed9a2a5ec55b93daa677b28f578897aa'};
let engine;
function load(){
 if(engine)return engine;
 for(const [file,hash] of Object.entries(files)){
  const bytes=fs.readFileSync(path.join(base,file));
  if(crypto.createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('模型校验失败');
 }
 const {OfflineRecognizer}=require('sherpa-onnx-node');
 engine=new OfflineRecognizer({featConfig:{sampleRate:16000,featureDim:80},modelConfig:{
  paraformer:{model:path.join(base,'model.int8.onnx')},tokens:path.join(base,'tokens.txt'),numThreads:2,provider:'cpu',debug:0},decodingMethod:'greedy_search'});
 return engine;
}
function recognize(buffer){
 if(!Buffer.isBuffer(buffer)||buffer.length%2||buffer.length<6400||buffer.length>16000*2*35)throw Error('请录制 0.2 至 35 秒的单声道语音');
 const samples=new Float32Array(buffer.length/2);let peak=0;
 for(let i=0;i<samples.length;i++){samples[i]=buffer.readInt16LE(i*2)/32768;peak=Math.max(peak,Math.abs(samples[i]))}
 if(peak<0.003)throw Error('没有听到声音，请检查麦克风后重录');
 const cold=!engine,t0=performance.now(),e=load(),stream=e.createStream(),t1=performance.now();
 stream.acceptWaveform({samples,sampleRate:16000});e.decode(stream);
 const text=e.getResult(stream).text.trim();
 if(!text)throw Error('未识别到内容，请靠近麦克风说话');
 return {text,model:'Paraformer 中文小型版 INT8 · 2024-03-09',backend:'sherpa-onnx 2.0.4 / CPU',ms:Math.round(performance.now()-t0),loadMs:Math.round(t1-t0),cold,seconds:samples.length/16000,sha256:files['model.int8.onnx']};
}
module.exports={recognize};
