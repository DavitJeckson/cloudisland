const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const samples=new Float32Array(16000).fill(.2);
const source=fs.readFileSync(require('node:path').join(__dirname,'../dist/game.js'),"utf8").replace(/\ninit\(\);/,'\n');
const auth='sk-dummysample';
const node={addEventListener(){},setAttribute(){},close(){},classList:{remove(){},add(){},toggle(){}}};
const ctx={window:{addEventListener(){}},Image:class{},matchMedia:()=>({matches:false}),location:{hostname:'test'},document:{querySelector:()=>node,querySelectorAll:()=>[],addEventListener(){},body:node},btoa,performance,console,URL,Blob,AbortController,setTimeout,clearTimeout,clearInterval,assert,Buffer,
OfflineAudioContext:class{constructor(ch,len,sr){assert.equal(sr,16000)} async decodeAudioData(){return {duration:1,numberOfChannels:2,getChannelData(){return samples}}}},
FormData:class{get(k){return ({aliKey:auth,aliArea:"cn",rate:"0.85",rec:"auto"})[k]}has(k){return k==="hints"}},
fetch:async(url,opt)=>{
 assert.equal(opt.headers.Authorization,'Bearer '+auth);
 assert.equal(opt.credentials,'omit');assert.equal(opt.redirect,'error');
 const d=JSON.parse(opt.body);
 const host="https://dashscope.aliyuncs.com";
 const chatApi=host+"/compatible-mode/v1/chat/completions";
 if(d.model==="qwen3.5-flash"){
  assert.equal(url,chatApi);assert.equal(d.enable_thinking,false);assert.equal(d.stream,false);assert.equal(d.messages[0].role,'system');
  return {ok:true,json:()=>({choices:[{message:{content:'["Hello!","你好！","Hi!","Good morning."]'}}]})}
 }
 if(d.model==="qwen3-asr-flash"){
  assert.equal(url,chatApi);assert.equal(d.asr_options.language,"en");assert.equal(d.asr_options.enable_itn,false);
  const r=d.messages[0].content[0].input_audio.data;assert.ok(r.startsWith("data:audio/wav;base64,"));
  const b=Buffer.from(r.split(",")[1],"base64");assert.equal(b.toString("ascii",0,4),"RIFF");assert.equal(b.readUInt32LE(24),16000);
  assert.equal(b.readUInt16LE(22),1);assert.equal(b.readUInt16LE(34),16);assert.equal(b.readUInt32LE(40),38400);assert.equal(b.readInt16LE(44+2*1600),6553);
  return {ok:true,json:()=>({choices:[{message:{content:" Hello, friend! "}}]})}
 }
 assert.equal(d.model,'qwen3-tts-flash');assert.equal(url,host+'/api/v1/services/aigc/multimodal-generation/generation');
 assert.equal(d.input.voice,d.input.language_type==="Chinese"?"Cherry":"Aiden");
 return {ok:true,json:()=>({output:{audio:{url:"http://bucket.oss-cn-beijing.aliyuncs.com/demo.wav"}}})}
}};
vm.runInNewContext(source+`
(async()=>{
let saved=''; save=()=>{saved=JSON.stringify(data)};map=()=>{};closePop=()=>{};toast=()=>{};
saveSettings();assert.ok(aliActive());assert.ok(!saved.includes(aliKey));assert.ok(!saved.includes('aliKey'));
assert.equal(aliArea,'cn');assert.ok(speechFiles['Good morning.']);assert.equal(configOn('asr'),true);
const signal=new AbortController().signal;
let r=await aliHear(new Blob(['fake']),signal);assert.equal(r.text,'Hello, friend!');
for(const cn of [false,true])assert.equal(await aliSpeech(cn?'你好':'Hello',cn,signal),'https://bucket.oss-cn-beijing.aliyuncs.com/demo.wav');
renderChat=()=>{};showLine(chatLine(0,0));
await sendChat('Good morning.');
assert.equal(chatLast[0],'Hello!');
assert.equal(chatOptions[1],'Good morning.');
assert.ok(sensitive('My phone number is 1234567'));
console.log('PASS browser model requests, key exclusion from storage, audio headers, English + Chinese TTS, chat');
})()
`,ctx).catch(e=>{console.error(e.stack.slice(-850));process.exitCode=1})
