
const aliModels=Object.freeze({llm:'deepseek-v4.1-flash-1214',asr:'qwen3-asr-flash',tts:'qwen-audio-3.1-tts-plus'});
const aliHost={cn:'dashscope.aliyuncs.com'};
const aliPaths={llm:'/compatible-mode/v1/chat/completions',asr:'/compatible-mode/v1/chat/completions',tts:'/api/v1/services/audio/tts/SpeechSynthesizer'};
const deepPaths={llm:'/chat/completions',asr:'/v1/tools/asr',tts:'/v1/tools/tts'};
const deepModels={llm:'deepseek-flash',asr:'自动识别语种',tts:'海星 / 暗潮'};
const aiServices={cn:'阿里云百炼（北京）',deepseek:'DeepSeek'};
const localBridge=location.hostname==='127.0.0.1'&&document.querySelector('meta[name="cloud-bridge"]')?.content==='local-v2';
let aiKey='',aiService='cn',probeCtl=null;
const readings=new Map();
const presetActive=()=>Boolean(aiKey);
function apiMessage(err){
const code=err?.status;
return code===401?'Key 与所选服务不匹配':code===403?'无权调用此模型':code===429?'请求限流或额度不足':code===402?'账户余额不足':code===400?'模型参数或输入不被接受':code===404?'服务或模型不可用':err?.name==='AbortError'?'请求超时':code?'服务返回 '+code:err?.message==='audio'?'无法解码音频':err?.message==='format'?'返回格式异常':'网络或浏览器跨域限制'
}
async function presetCall(t,payload,signal,key=aiKey,service=aiService){
  if(!key||!Object.hasOwn(aiServices,service)||!Object.hasOwn(aliPaths,t))throw Error('config');
  const deep=service==='deepseek';
  const url=deep
    ?(localBridge?'/deepseek/'+t:'https://api.deepseek.com'+deepPaths[t])
    :(localBridge?'/bailian/'+service+'/'+t:'https://'+aliHost[service]+aliPaths[t]);
  const headers={Authorization:'Bearer '+key};
  let body;
  if(deep&&t==='asr'){
    body=new FormData();
    body.append('file',new Blob([payload],{type:'audio/wav'}),'speech.wav');
  }else{
    headers['Content-Type']='application/json';
    const params=deep?{...payload}:{...payload,model:aliModels[t]};
    if(t==='llm'){
      if(deep){params.model=deepModels.llm;params.thinking={type:'disabled'}}
      else params.enable_thinking=false;
      params.response_format={type:'json_object'};
      params.stream=false;params.max_tokens=500;
    }
    body=JSON.stringify(params);
  }
  const r=await fetch(url,{method:'POST',headers,body,credentials:'omit',cache:'no-store',signal,referrerPolicy:'no-referrer',redirect:'error'});
  if(!r.ok)throw Object.assign(Error('service'),{status:r.status});
  return r;
}
function monoWav(samples,rate=16000){
const b=new ArrayBuffer(44+samples.length*2),v=new DataView(b);
const put=(p,s)=>{for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i))};
put(0,'RIFF');v.setUint32(4,b.byteLength-8,true);put(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);put(36,'data');v.setUint32(40,b.byteLength-44,true);
for(let i=0;i<samples.length;i++)v.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);
return b
}
function wavURI(b){
let str='',bytes=new Uint8Array(b);for(let k=0;k<bytes.length;k+=8192)str+=String.fromCharCode(...bytes.subarray(k,k+8192));return 'data:audio/wav;base64,'+btoa(str)
}
async function transcode(blob){
try{let ctx=new OfflineAudioContext(1,1,16000),decoded=await ctx.decodeAudioData(await blob.arrayBuffer());if(decoded.duration<.09||decoded.duration>30)throw Error();
const x=decoded.getChannelData(0),y=new Float32Array(x.length+3200);y.set(x,1600);
if(decoded.numberOfChannels>1){let z=decoded.getChannelData(1);for(let i=0;i<z.length;i++)y[i+1600]=(x[i]+z[i])*.5}
return monoWav(y)}catch{throw Error('audio')}}
async function presetHear(blob,signal,key=aiKey,service=aiService,language){
  const wav=await transcode(blob);
  const deep=service==='deepseek';
  const payload=deep?wav:{messages:[{role:'user',content:[{type:'input_audio',input_audio:{data:wavURI(wav)}}]}],stream:false,asr_options:{language,enable_itn:false}};
  const r=await presetCall('asr',payload,signal,key,service);
  const result=await r.json();
  const text=deep?result?.text:result?.choices?.[0]?.message?.content;
  if(typeof text!=='string')throw Error('format');
  return {text:text.trim().slice(0,240)};
}
// Both DeepSeek voices sometimes spell lowercase "it" as I-T. Title case
// disambiguates the pronoun without merging words or changing the transcript.
function deepseekSpeechText(text){
  return text.replace(/\bit\b(?!['’](?:s|ll|d)\b)/g,'It');
}
async function presetSpeech(text,chinese,signal,key=aiKey,service=aiService,test=false){
  const [base,pitch,style]=teacherVoices[hosts[sel].role];
  const lang=chinese?'zh':'en',deep=service==='deepseek';
  const id=service+sel+lang+text,cached=readings.get(id);
  if(!test&&cached&&Date.now()-cached.when<3600000)return cached.src;
  let src;
  if(deep){
    const voice_id=base==='xunanchuan'?'tide':'stella';
    const r=await presetCall('tts',{text:deepseekSpeechText(text),voice_id,format:'wav'},signal,key,service);
    const wav=await r.arrayBuffer();
    const ascii=i=>String.fromCharCode(...new Uint8Array(wav,i,4));
    if(wav.byteLength<=44||wav.byteLength>4194304||ascii(0)!=='RIFF'||ascii(8)!=='WAVE')throw Error('audio');
    src=wavURI(wav);
  }else{
    const voice=base+'_v3.1';
    const instruction=(chinese?'用标准普通话，吐字清晰，语速舒缓。':'用标准美式英语，发音准确清晰，语速自然，适合儿童跟读。')+
      '英文单词按语义自然连读，代词 it 读 /ɪt/，am、us 等普通单词不要拼读字母。只有字母练习或确实需要逐字母读的缩写才拼读。'+style+'。';
    const r=await presetCall('tts',{input:{text,voice,pitch,seed:321,format:'wav',sample_rate:24000,language_hints:[lang],instruction}},signal,key,service);
    const audio=(await r.json())?.output?.audio;
    if(audio?.url){
      const u=new URL(audio.url);
      if(!u.hostname.endsWith('.aliyuncs.com')||u.port||u.username||u.password||!['https:','http:'].includes(u.protocol))throw Error('format');
      u.protocol='https:';src=u.href;
    }else if(audio?.data)src='data:audio/wav;base64,'+audio.data;
    else throw Error('format');
  }
  if(!test&&!signal.aborted&&key===aiKey&&service===aiService){
    if(readings.size>=(deep?16:120))readings.delete(readings.keys().next().value);
    readings.set(id,{src,when:Date.now()});
  }
  return src;
}
const probeNote='检测可选。使用内置样例各请求一次，可能产生费用，无需麦克风。';
function presetModels(service){
  return Object.entries(service==='deepseek'?deepModels:aliModels).map(([k,name])=>
    `<div><b>${({llm:'问老师',asr:'中英识别',tts:'中英朗读'})[k]}</b><span>${name}</span><small id="probe-${k}">待检测</small></div>`).join('');
}
function presetForm(){return `<div class="keyPanel">
<label>AI 服务<select name="aiService">${Object.entries(aiServices).map(([id,name])=>`<option value="${id}" ${id===aiService?'selected':''}>${name}</option>`).join('')}</select></label>
<label>API Key<input id="aiSecret" name="aiKey" type="password" autocomplete="new-password" spellcheck="false" placeholder="粘贴所选服务的 API Key"></label>
<small id="keyStatus">${presetActive()?aiServices[aiService]+' 已启用':'只需一个 Key，模型和声音已配好。'}</small>
<div class="modelList">${presetModels(aiService)}</div>
<p class="sub">请家长操作。启用后，朗读文本、录音、对话、本课词句和练习进度摘要会${localBridge?'经本机转发':'直接发送'}到所选服务，按账户计费。请使用短期、限额 Key。保存后本浏览器默认记住 Key。共用设备请在使用后清除。</p>
<div class="row">${button('testPreset','检测三项服务','link')+button('clearPreset','清除此服务的 Key','link')}</div>
<small id="probeHint" role="status">${probeNote}</small></div>`}
function bindPreset(){
  const input=$('#aiSecret'),select=$('#prefs').elements.aiService;
  input.value='';
  function reset(){
    stopProbe();
    $('[data-a="testPreset"]').disabled=false;
    $('.modelList').innerHTML=presetModels(select.value);
    $('#probeHint').textContent=probeNote;
    const saved=!!presetSecrets[select.value];
    input.placeholder=saved?'已记住 · 输入新 Key 可替换':'粘贴'+aiServices[select.value]+'的 API Key';
    $('#keyStatus').textContent=input.value?'保存设置后启用。':saved?
      (aiService===select.value?'已启用。':'已记住此服务的 Key，保存设置后切换。'):'只需一个 Key，模型和声音已配好。';
  }
  input.oninput=reset;
  select.onchange=()=>{
    // Never carry a credential to another provider.
    input.value='';reset();
  };
  reset();
}
function stopProbe(){probeCtl?.abort();probeCtl=null}
async function probePreset(){
const service=$('#prefs').elements.aiService.value;
const key=$('#aiSecret').value.trim()||presetSecrets[service]||'';
if(!validPresetKey(key))return toast('请先粘贴所选服务的 API Key。');
stopProbe();const c=probeCtl=new AbortController(),timer=setTimeout(()=>c.abort(),20000);
const btn=$('[data-a="testPreset"]');btn.disabled=true;
const results=await Promise.all(Object.keys(aliModels).map(async t=>{
let el=$('#probe-'+t);el.textContent='检测中…';el.className='';
try{
if(t==='llm'){
  const p=await presetCall(t,{messages:[{role:'user',content:'用 JSON 对象问好，格式为 {"en":"Hello!","zh":"你好！"}'}]},c.signal,key,service);
  await readTeacherReply(p);
}
if(t==='tts'){const url=await presetSpeech('Hello, friend!',false,c.signal,key,service,true);
if(c.signal.aborted)return false;
await new Promise((resolve,reject)=>{const a=new Audio();const end=(ok)=>{a.onloadedmetadata=a.onerror=null;a.removeAttribute('src');ok?resolve():reject(Error('audio'))};c.signal.addEventListener('abort',()=>end(false),{once:true});a.onloadedmetadata=()=>end(true);a.onerror=()=>end(false);a.preload='metadata';a.src=url})}
if(t==='asr'){
  if(location.protocol==='file:'){el.className='issue';el.textContent='请用本机启动器检测';return false}
  const response=await fetch(speechFiles['Good morning.'],{signal:c.signal});
  if(!response.ok)throw Error('audio');
  const sample=await presetHear(await response.blob(),c.signal,key,service,'en');
  if(!sample.text)throw Error('format')
}
if(probeCtl===c){el.textContent='可用';el.className='fine'}return true
}catch(e){if(probeCtl===c){el.className='issue';el.textContent=t==='llm'?teacherError(e):apiMessage(e)}return false}
}));
clearTimeout(timer);if(probeCtl!==c)return;btn.disabled=false;probeCtl=null;$('#probeHint').textContent=results.every(Boolean)?'三项检测通过。点击下方「保存设置」即可启用。':'请检查服务、Key、权限或网络。受跨域限制时，可用电脑本地启动包。'
}
const validPresetKey=s=>/^sk-[A-Za-z0-9_~.=-]{6,220}$/.test(s);
