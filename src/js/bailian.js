
const aliModels=Object.freeze({llm:'deepseek-v4.1-flash-1214',asr:'qwen3-asr-flash',tts:'qwen-audio-3.1-tts-plus'});
const aliHost={cn:'dashscope.aliyuncs.com',sg:'dashscope-intl.aliyuncs.com'};
const aliPaths={llm:'/compatible-mode/v1/chat/completions',asr:'/compatible-mode/v1/chat/completions',tts:'/api/v1/services/audio/tts/SpeechSynthesizer'};
const localBridge=location.hostname==='127.0.0.1'&&document.querySelector('meta[name="cloud-bridge"]')?.content==='local-v2';
let aliKey='',aliArea='cn',probeCtl=null;
const readings=new Map();
const aliActive=()=>Boolean(aliKey);
function apiMessage(err){
const code=err?.status;
return code===401?'Key 或地域不匹配':code===403?'无权调用此模型':code===429?'请求限流或额度不足':code===402?'账户余额不足':code===400?'模型参数或输入不被接受':code===404?'该地域未找到模型':err?.name==='AbortError'?'请求超时':code?'服务返回 '+code:err?.message==='audio'?'无法解码音频':err?.message==='format'?'返回格式异常':'网络或浏览器跨域限制'
}
async function aliCall(t,payload,signal,key=aliKey,area=aliArea){
if(!key||!Object.hasOwn(aliHost,area)||!Object.hasOwn(aliPaths,t))throw Error('config');
const url=localBridge?'/bailian/'+area+'/'+t:'https://'+aliHost[area]+aliPaths[t];
let body={...payload,model:aliModels[t]};
if(t==='llm'){body.enable_thinking=false;body.stream=false;body.max_tokens=500}
const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body),credentials:'omit',cache:'no-store',signal,referrerPolicy:'no-referrer',redirect:'error'});
if(!r.ok)throw Object.assign(Error('service'),{status:r.status});
return r
}
function monoWav(samples,rate=16000){
const b=new ArrayBuffer(44+samples.length*2),v=new DataView(b);
const put=(p,s)=>{for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i))};
put(0,'RIFF');v.setUint32(4,b.byteLength-8,true);put(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);put(36,'data');v.setUint32(40,b.byteLength-44,true);
for(let i=0;i<samples.length;i++)v.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);
let str='',bytes=new Uint8Array(b);for(let k=0;k<bytes.length;k+=8192)str+=String.fromCharCode(...bytes.subarray(k,k+8192));return 'data:audio/wav;base64,'+btoa(str)
}
async function transcode(blob){
try{let ctx=new OfflineAudioContext(1,1,16000),decoded=await ctx.decodeAudioData(await blob.arrayBuffer());if(decoded.duration<.09||decoded.duration>30)throw Error();
const x=decoded.getChannelData(0),y=new Float32Array(x.length+3200);y.set(x,1600);
if(decoded.numberOfChannels>1){let z=decoded.getChannelData(1);for(let i=0;i<z.length;i++)y[i+1600]=(x[i]+z[i])*.5}
return monoWav(y)}catch{throw Error('audio')}}
async function aliHear(blob,signal,key=aliKey,area=aliArea,language='en'){
const uri=await transcode(blob);
const r=await aliCall('asr',{messages:[{role:'user',content:[{type:'input_audio',input_audio:{data:uri}}]}],stream:false,asr_options:{language,enable_itn:false}},signal,key,area);
const text=(await r.json())?.choices?.[0]?.message?.content;
if(typeof text!=='string')throw Error('format');return {text:text.trim().slice(0,240)}
}
async function aliSpeech(text,chinese,signal,key=aliKey,area=aliArea,test=false){
const [base,pitch,style]=teacherVoices[hosts[sel].role];
const voice=base+'_v3.1',lang=chinese?'zh':'en';
const instruction=(chinese?'用标准普通话，吐字清晰，语速舒缓。':'用标准美式英语，发音准确清晰，语速稍慢，适合儿童跟读。')+style+'。';
const id=area+sel+lang+text,cached=readings.get(id);
if(!test&&cached&&Date.now()-cached.when<3600000)return cached.src;
const r=await aliCall('tts',{input:{text,voice,pitch,seed:321,format:'wav',sample_rate:24000,language_hints:[lang],instruction}},signal,key,area);
const audio=(await r.json())?.output?.audio;let src='';
if(audio?.url){let u=new URL(audio.url);if(!u.hostname.endsWith('.aliyuncs.com')||u.port||u.username||u.password||!['https:','http:'].includes(u.protocol))throw Error('format');u.protocol='https:';src=u.href}
else if(audio?.data){src='data:audio/wav;base64,'+audio.data}
else throw Error('format');
if(!test&&!signal.aborted&&key===aliKey){if(readings.size>120)readings.delete(readings.keys().next().value);readings.set(id,{src,when:Date.now()})}
return src
}
function aliForm(){return `<div class="keyPanel"><div class="row"><b>阿里云百炼</b><small>${aliActive()?'本页已启用':'一个 Key 开启三项能力'}</small></div>
<label>API Key<input id="aliSecret" name="aliKey" type="password" autocomplete="new-password" spellcheck="false" placeholder="粘贴百炼 sk- 开头的按量付费 Key"></label>
<label>服务地域<select name="aliArea"><option value="cn">北京（默认）</option><option value="sg" ${aliArea==='sg'?'selected':''}>新加坡</option></select></label>
<div class="modelList">${Object.entries(aliModels).map(([k,name])=>`<div><b>${({llm:'问老师',asr:'中英识别',tts:'中英朗读'})[k]}</b><span>${name}</span><small id="probe-${k}">待检测</small></div>`).join('')}</div>
<p class="sub">请家长操作。启用后，朗读文本、录音、对话、本课词句和练习进度摘要会${localBridge?'经本机转发':'直接发送'}到百炼，按账户计费。只用受限、短期 Key，不要输入真实姓名或学校。Key 仅在此页面使用，刷新即清除。</p>
<div class="row">${button('testAli','检测三项服务','link')+button('clearAli','清空并停用','link')}</div>
<small id="probeHint">检测可选，会用内置样例各请求一次，无需打开麦克风。</small></div>`}
function stopProbe(){probeCtl?.abort();probeCtl=null}
async function probeAli(){
const key=$('#aliSecret').value.trim(),area=$('#prefs').elements.aliArea.value;
if(!validAliKey(key))return toast('请先粘贴百炼 API Key。');
stopProbe();const c=probeCtl=new AbortController(),timer=setTimeout(()=>c.abort(),20000);
const btn=$('[data-a="testAli"]');btn.disabled=true;
const results=await Promise.all(Object.keys(aliModels).map(async t=>{
let el=$('#probe-'+t);el.textContent='检测中…';el.className='';
try{
if(t==='llm'){const p=await aliCall(t,{messages:[{role:'user',content:'Reply with the English word hello.'}]},c.signal,key,area);if(!(await p.json()).choices?.[0]?.message?.content)throw Error('format')}
if(t==='tts'){const url=await aliSpeech('Hello, friend!',false,c.signal,key,area,true);
await new Promise((resolve,reject)=>{const a=new Audio();const end=(ok)=>{a.onloadedmetadata=a.onerror=null;a.removeAttribute('src');ok?resolve():reject(Error('audio'))};c.signal.addEventListener('abort',()=>end(false),{once:true});a.onloadedmetadata=()=>end(true);a.onerror=()=>end(false);a.preload='metadata';a.src=url})}
if(t==='asr'){
  if(location.protocol==='file:'){el.className='issue';el.textContent='请用本机启动器检测';return false}
  const response=await fetch(speechFiles['Good morning.'],{signal:c.signal});
  if(!response.ok)throw Error('audio');
  const sample=await aliHear(await response.blob(),c.signal,key,area);
  if(!sample.text)throw Error('format')
}
if(probeCtl===c){el.textContent='可用';el.className='fine'}return true
}catch(e){if(probeCtl===c){el.className='issue';el.textContent=apiMessage(e)}return false}
}));
clearTimeout(timer);if(probeCtl!==c)return;btn.disabled=false;probeCtl=null;$('#probeHint').textContent=results.every(Boolean)?'三项检测通过。点击下方「保存设置」即可启用。':'请检查地域、模型权限或网络。受跨域限制时，可用电脑本地启动包。'
}
const validAliKey=s=>/^sk-[A-Za-z0-9_~.=-]{6,220}$/.test(s);
function clearAli(){
stopProbe();aliKey='';readings.clear();$('#aliSecret').value='';micAllowed=false;$('#probeHint').textContent='本页 Key 已清除，百炼已停用。';
$$('.modelList small').forEach(el=>el.textContent='未启用');$('.keyPanel .row small').textContent='未启用';$$('[data-a="testAli"]').forEach(el=>el.disabled=false)
}
