const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const samples=new Float32Array(16000).fill(.2);
const source=fs.readFileSync(require('node:path').join(__dirname,'../dist/game.js'),"utf8").replace(/\ninit\(\);/,'\n');
const languages=[];
const auth='sk-dummysample';
const node={addEventListener(){},setAttribute(){},close(){},classList:{remove(){},add(){},toggle(){}}};
const ctx={languages,window:{addEventListener(){}},Image:class{},matchMedia:()=>({matches:false}),location:{hostname:'test'},document:{querySelector:()=>node,querySelectorAll:()=>[],addEventListener(){},body:node},btoa,performance,console,URL,Blob,AbortController,setTimeout,clearTimeout,clearInterval,assert,Buffer,
OfflineAudioContext:class{constructor(ch,len,sr){assert.equal(sr,16000)} async decodeAudioData(){return {duration:1,numberOfChannels:2,getChannelData(){return samples}}}},
FormData:class extends FormData{constructor(){super()}get(k){return ({aiKey:auth,aiService:"cn",rate:"0.85",rec:"auto"})[k]??super.get(k)}has(k){return k==="hints"}},
fetch:async(url,opt)=>{
 assert.equal(opt.headers.Authorization,'Bearer '+auth);
 assert.equal(opt.credentials,'omit');assert.equal(opt.redirect,'error');
 if(url==='https://api.deepseek.com/v1/tools/asr'){
  assert.ok(!opt.headers['Content-Type']);
  const file=opt.body.get("file");
  assert.equal(file.type,"audio/wav");
  const bytes=Buffer.from(await file.arrayBuffer());
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.readUInt32LE(24),16000);
  return {ok:true,json:()=>({text:"  Hello Sunny! "})};
 }
 const d=JSON.parse(opt.body);
 if(url==='https://api.deepseek.com/chat/completions'){
  assert.equal(d.model,"deepseek-flash");assert.equal(d.stream,false);
  assert.equal(d.thinking.type,"disabled");assert.ok(!('enable_thinking' in d));
  return {ok:true,json:()=>({choices:[{message:{content:'["Hi, Sunny!","你好呀！","Hi!","早上怎么说？"]'}}]})};
 }
 if(url==='https://api.deepseek.com/v1/tools/tts'){
  if(d.text==='fail')return {ok:false,status:401};
  assert.deepEqual(d,{text:'你好',voice_id:'stella',format:'wav'});
  return {ok:true,arrayBuffer:async()=>vm.runInNewContext('monoWav(new Float32Array(1200))',ctx)};
 }
 const host="https://dashscope.aliyuncs.com";
 const chatApi=host+"/compatible-mode/v1/chat/completions";
 if(d.model==="deepseek-v4.1-flash-1214"){
  assert.equal(url,chatApi);assert.equal(d.enable_thinking,false);assert.equal(d.stream,false);assert.equal(d.messages[0].role,'system');
  if(d.messages.at(-1).content==='能换个例子吗？'){
    assert.ok(d.messages[0].content.includes('"例句":["Hello!"]'));
  }
  return {ok:true,json:()=>({choices:[{message:{content:'["Hello!","你好！","Hi!","Good morning."]'}}]})}
 }
 if(d.model==="qwen3-asr-flash"){
  assert.equal(url,chatApi);languages.push(d.asr_options.language);assert.equal(d.asr_options.enable_itn,false);
  const r=d.messages[0].content[0].input_audio.data;assert.ok(r.startsWith("data:audio/wav;base64,"));
  const b=Buffer.from(r.split(",")[1],"base64");assert.equal(b.toString("ascii",0,4),"RIFF");assert.equal(b.readUInt32LE(24),16000);
  assert.equal(b.readUInt16LE(22),1);assert.equal(b.readUInt16LE(34),16);assert.equal(b.readUInt32LE(40),38400);assert.equal(b.readInt16LE(44+2*1600),6553);
  return {ok:true,json:()=>({choices:[{message:{content:" Hello, friend! "}}]})}
 }
 assert.equal(d.model,'qwen-audio-3.1-tts-plus');assert.equal(url,host+'/api/v1/services/audio/tts/SpeechSynthesizer');
 assert.equal(d.input.voice,"longanlingxin_v3.1");assert.ok(["zh","en"].includes(d.input.language_hints[0]));assert.ok(d.input.instruction);
 return {ok:true,json:()=>({output:{audio:{url:"http://bucket.oss-cn-beijing.aliyuncs.com/demo.wav"}}})}
}};
vm.runInNewContext(source+`
(async()=>{
let saved=''; save=()=>{saved=JSON.stringify(data)};map=()=>{};closePop=()=>{};toast=()=>{};
await saveSettings();assert.ok(presetActive());assert.ok(!saved.includes(aiKey));assert.ok(!saved.includes('aiKey'));
assert.equal(aiService,'cn');assert.equal(migrate({aiService:'sg'}).aiService,'cn');assert.ok(speechFiles['Good morning.']);assert.equal(configOn('asr'),true);
const signal=new AbortController().signal;
scene='school';
let r=await recognizeClip(new Blob(['fake']),signal);
scene='chat';
await recognizeClip(new Blob(['fake']),signal);
assert.equal(languages.length,2);assert.equal(languages[0],'en');assert.equal(languages[1],undefined);assert.equal(r.text,'Hello, friend!');
for(const cn of [false,true])assert.equal(await presetSpeech(cn?'你好':'Hello',cn,signal),'https://bucket.oss-cn-beijing.aliyuncs.com/demo.wav');
renderChat=()=>{};showLine(chatLine(0,0));
await sendChat('Good morning.');
assert.equal(chatLast[0],'Hello!');
assert.equal(parseTeacherReply('["","这是一个故事。"]')[1],'这是一个故事。');
assert.throws(()=>parseTeacherReply('["Wrong!","你错了","A","B"]'));
const followup="an eraser\\n\\n橡皮前面说 an，像说一块橡皮。\\n\\nan eraser\\n\\n橡皮前面加 an 怎么说？";
assert.equal(parseTeacherReply(followup)[0],"an eraser");
assert.throws(()=>parseTeacherReply(followup.replace("橡皮前面说","你错了")),/format/);
assert.throws(()=>parseTeacherReply(followup+"\\n多余内容"),/format/);
assert.throws(()=>parseTeacherReply('[broken'),/format/);
assert.throws(()=>parseTeacherReply('普通的一段文字'),/format/);
assert.equal(parseTeacherReply('["","小兔把星星挂在了灯塔上。","然后呢？","再讲一个"]')[0],'');
assert.equal(localTopic('3+4=?')[1].includes('7'),true);
assert.ok(localTopic('讲个故事')[1].includes('小兔'));
assert.ok(teacherPrompt().includes("已完成小节"));
assert.equal(askContext().info.已完成小节,0);
for(const u of schoolUnits.slice(0,3))data.year[u.id].counts[0]=u.parts[0].games.length;
assert.ok(askContext().info.练过的词.length>0);
assert.ok(askContext().info.建议.includes('已练过'));
await sendChat('我没听懂，能再简单一点吗？');
assert.ok(askContext().info.建议.includes('小步'));
assert.ok(teacherPrompt().includes('别复述上轮解释'));
assert.equal(teacherMode("这个很简单！"),"ask");
assert.equal(teacherMode("我要去公园，怎么用英语说？"),"translate");
assert.equal(teacherMode("讲讲这一课，我该怎么说？"),"lesson");
assert.equal(teacherMode("I don't understand."),"simplify");
await sendChat('能换个例子吗？');
assert.equal(chatNotice,'');
assert.ok(askContext().info.建议.includes('已练过'));
await sendChat('讲讲这一课，我该怎么说？');
assert.ok(teacherPrompt().includes('回到当前词句'));
await sendChat('I have a eraser.');
assert.ok(teacherPrompt().includes('不复述有误的句子'));
assert.equal(chatMode,'ask');
assert.ok(!JSON.stringify(data).includes("没听懂"));
await presetHear(new Blob(['fake']),signal,aiKey,aiService,'zh');
assert.ok(sensitive('My phone number is 1234567'));
aiService='deepseek';
assert.equal((await presetHear(new Blob(['fake']),signal)).text,'Hello Sunny!');
await sendChat('早上好');
assert.equal(chatLast[0],'Hi, Sunny!');
assert.ok((await presetSpeech('你好',true,signal)).startsWith('data:audio/wav;base64,UklGR'));
await assert.rejects(presetSpeech('fail',false,signal),e=>e.status===401);
await assert.rejects(presetCall('llm',{},signal,aiKey,'invalid'),/config/);
assert.ok(!JSON.stringify(data).includes(aiKey));
console.log('PASS browser model requests, key exclusion from storage, audio headers, English + Chinese TTS, chat');
})()
`,ctx).catch(e=>{console.error(e.stack.slice(-850));process.exitCode=1})
