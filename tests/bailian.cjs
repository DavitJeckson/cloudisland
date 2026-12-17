const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const samples=new Float32Array(16000).fill(.2);
const source=fs.readFileSync(require('node:path').join(__dirname,'../dist/game.js'),"utf8").replace(/\ninit\(\);/,'\n');
const languages=[];
const expectedSpeech=['你好','Yes, I like It!','喜欢呀！这个名字让我想起找线索的乐趣。你呢，你喜欢自己的名字吗？'];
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
  assert.equal(d.response_format.type,'json_object');assert.equal(d.model,"deepseek-flash");assert.equal(d.stream,false);
  assert.equal(d.thinking.type,"disabled");assert.ok(!('enable_thinking' in d));
  return {ok:true,json:()=>({choices:[{message:{content:'["Hi, Sunny!","你好呀！","Hi!","早上怎么说？"]'}}]})};
 }
 if(url==='https://api.deepseek.com/v1/tools/tts'){
  if(d.text==='fail')return {ok:false,status:401};
  assert.deepEqual(d,{text:expectedSpeech.shift(),voice_id:'stella',format:'wav'});
  return {ok:true,arrayBuffer:async()=>vm.runInNewContext('monoWav(new Float32Array(1200))',ctx)};
 }
 const host="https://dashscope.aliyuncs.com";
 const chatApi=host+"/compatible-mode/v1/chat/completions";
 if(d.model==="deepseek-v4.1-flash-1214"){
  assert.equal(d.response_format.type,'json_object');assert.equal(url,chatApi);assert.equal(d.enable_thinking,false);assert.equal(d.stream,false);assert.equal(d.messages[0].role,'system');
  if(d.messages.at(-1).content==='能换个例子吗？'){
    assert.ok(d.messages[0].content.includes('"例句":["Hello, Sunny!"]'));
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
 assert.ok(d.input.instruction.includes('代词 it 读 /ɪt/'));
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
assert.equal(chatLast[0],'Hello, Sunny!');
assert.equal(parseTeacherReply('["","这是一个故事。"]')[1],'这是一个故事。');
assert.throws(()=>parseTeacherReply('["Wrong!","你错了","A","B"]'));
const followup="an eraser\\n\\n橡皮前面说 an，像说一块橡皮。\\n\\nan eraser\\n\\n橡皮前面加 an 怎么说？";
assert.equal(parseTeacherReply(followup)[0],"an eraser");
assert.throws(()=>parseTeacherReply(followup.replace("橡皮前面说","你错了")),/blocked/);
assert.throws(()=>parseTeacherReply(followup+"\\n多余内容"),/format/);
assert.throws(()=>parseTeacherReply('[broken'),/format/);
assert.equal(parseTeacherReply('小兔去散步。\\n小熊也来了。')[1],'小兔去散步。小熊也来了。');
assert.equal(parseTeacherReply('小兔沿着河岸回家了。')[1],'小兔沿着河岸回家了。');
assert.equal(parseTeacherReply('Good morning!\\n早上好。')[0],'Good morning!');
assert.equal(parseTeacherReply('~~~json\\n{"en":"Hello!","zh":"你好！"}\\n~~~'.replaceAll('~',String.fromCharCode(96)))[1],'你好！');
assert.equal(parseTeacherReply([{type:'text',text:'{"zh":"夜里星星亮了。"}'}])[0],'');
assert.equal(parseTeacherReply('["Hello!","你好！","Hi","Hi"]')[1],'你好！');
assert.throws(()=>parseTeacherReply('  '),/empty/);
assert.throws(()=>parseTeacherReply('{"en":"Hello!","zh":"微信是多少？"}'),/blocked/);
assert.throws(()=>parseTeacherReply('{"unrelated":"没有回答"}'),/format/);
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
const example='Yes, I like it!',explanation='喜欢呀！这个名字让我想起找线索的乐趣。你呢，你喜欢自己的名字吗？';
assert.equal(deepseekSpeechText(example),'Yes, I like It!');
assert.equal(deepseekSpeechText('Is it OK? Take it, please.'),'Is It OK? Take It, please.');
assert.equal(deepseekSpeechText("It's IT, I-T, it’s, it'll, sit, kitten. I am with us."),"It's IT, I-T, it’s, it'll, sit, kitten. I am with us.");
assert.equal(deepseekSpeechText(explanation),explanation);
await presetSpeech(example,false,signal);
await presetSpeech(explanation,true,signal);
await assert.rejects(presetSpeech('fail',false,signal),e=>e.status===401);
await assert.rejects(presetCall('llm',{},signal,aiKey,'invalid'),/config/);
assert.ok(!JSON.stringify(data).includes(aiKey));

// Exercise actual send/parse paths using deterministic, in-memory responses.
assert.deepEqual(Array.from(parseTeacherReply('{"en":"Hello, Sunny!","zh":"你好！","replies":["Hi there!","Hello!"]}')).slice(2),['Hi there!','Hello!']);
assert.equal(imitation('','小船跟着星光回到了港口。','讲个故事'),'A boat!');
assert.ok(!replyOptions(['微信是多少？','<script>'],'Hi there!','你好').some(s=>s.includes('微信')||s.includes('<')));
const sent=[],responses=[];
request=async(type,payload,signal)=>{
  sent.push(JSON.parse(JSON.stringify(payload)));
  const next=responses.shift();
  if(next instanceof Error)throw next;
  return {json:async()=>({choices:[next]})};
};
const reply=(content,finish_reason='stop')=>({message:{content},finish_reason});
resetTeacherThread();
showLine(['','有问题可以问我噢。'],true);
for(let i=1;i<=15;i++){
  responses.push(reply(JSON.stringify({en:'',zh:'老师回答'+i})));
  await sendChat('问题'+i);
  assert.equal(chatNotice,'');
}
const history=sent.at(-1).messages.slice(1);
assert.equal(history.length,25);
for(let i=0;i<12;i++){
  assert.equal(history[i*2].role,'user');
  assert.equal(history[i*2].content,'问题'+(i+3));
  assert.equal(history[i*2+1].role,'assistant');
  assert.equal(JSON.parse(history[i*2+1].content).zh,'老师回答'+(i+3));
}
assert.equal(history.at(-1).content,'问题15');
assert.ok(!JSON.stringify(history).includes('有问题可以问我'));
for(const failure of [reply('  '),reply('{"zh":"半截'),reply('未说完','length'),Object.assign(Error('service'),{status:503})]){
  const count=sent.length;
  responses.push(failure,reply('{"en":"","zh":"小熊后来回家了。"}'));
  await sendChat('后来呢？');
  assert.equal(sent.length,count+2);
  assert.equal(chatLast[1],'小熊后来回家了。');
  assert.equal(chatNotice,'');
  assert.equal(JSON.stringify(sent.at(-1).messages.slice(1)),JSON.stringify(sent.at(-2).messages.slice(1)));
}
const before=JSON.stringify(chat);
responses.push(reply(''),reply(''));
await sendChat('继续说吧');
assert.ok(chatNotice.includes('没收到老师的回答'));
assert.equal(JSON.stringify(chat),before);
assert.equal($('#msg').value,'继续说吧');
for(const failure of [reply('','content_filter'),reply('你错了。'),Object.assign(Error('service'),{status:401}),Object.assign(Error('service'),{status:429})]){
  const count=sent.length;
  responses.push(failure);
  await sendChat('换个问题');
  assert.equal(sent.length,count+1);
  assert.ok(chatNotice);
  assert.equal(JSON.stringify(chat),before);
}
resetTeacherThread();
responses.push(reply(JSON.stringify({en:chatLine(sel)[0],zh:chatLine(sel)[1]})));
await sendChat('你好');
assert.equal(chat.at(-1).text,'Hello, Sunny!');
assert.notEqual(chat.at(-1).zh,chatLine(sel)[1]);
responses.push(reply(JSON.stringify({en:'A red balloon!',zh:'红色的气球。',replies:['A blue balloon!','I like red.']})));
await sendChat('红色气球');
assert.equal(chat.at(-1).choices.join('|'),'A blue balloon!|I like red.');
resetTeacherThread();
responses.push(reply('{"en":"Hi!","zh":"你好！"}'));
await sendChat('新对话');
assert.equal(sent.at(-1).messages.length,2);
console.log('PASS 15 turns, 12 complete pairs, JSON and text variants, retries, failures, new session');
console.log('PASS browser model requests, key exclusion from storage, audio headers, English + Chinese TTS, chat');
})()
`,ctx).catch(e=>{console.error(e.stack.slice(-850));process.exitCode=1})
