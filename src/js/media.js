
let ac,utter=null,audioObj=null,controller=null,voiceSeq=0,mediaRec=null,stream=null,asrPending=null,recog=null,recTimer=0,micSession=0,blobURL='',recording=false,decoding=false;
const keys={llm:'',tts:'',asr:''};
function unlockAudio(){try{if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}}
function notes(arr,d=.115,vol=.055){if(!data.sound||!ac)return;arr.forEach((hz,i)=>{if(!hz)return;let t=ac.currentTime+i*d,o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.43);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.45)})}
function chime(type){notes(({pick:[620,830],yes:[660,880,1109],no:[350,277],start:[523,659,784,1046],win:[523,659,784,1046,880,1046,1318,1568]})[type]||[670])}
function configOn(t){return presetActive()||!!(data[t]?.enabled&&data[t].url&&data[t].model)}
async function request(t,payload,signal){
if(presetActive())return presetCall(t,payload,signal);
let opt=data[t],headers={},body=payload;if(keys[t])headers.Authorization='Bearer '+keys[t];
if(t!=='asr'){headers['Content-Type']='application/json';body=JSON.stringify(payload)}
const r=await fetch(opt.url,{method:'POST',headers,body,signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
if(!r.ok)throw Object.assign(Error('service'),{status:r.status});return r}
function silence(){mapReading=false;voiceSeq++;clearTimeout(guideTimer);if(utter&&window.speechSynthesis)try{speechSynthesis.cancel()}catch{}utter=null;controller?.abort();controller=null;
if(audioObj){audioObj.pause();if(audioObj.src.startsWith("blob:")&&audioObj.src!==blobURL)URL.revokeObjectURL(audioObj.src);audioObj=null}
app.classList.remove('talking')}
function say(text,slow=false,role){speakQueue([text],slow,{role})}
function autoSpeak(lines,role){if(data.auto&&data.sound){clearTimeout(guideTimer);guideTimer=setTimeout(()=>speakQueue(lines,false,{role}),230)}}
function speakQueue(lines,slow=false,hooks={}){if(recording||decoding)return;if(!data.sound){toast(scene==='map'?'请在「设置 → 声音与练习」中开启游戏声音。':'声音已关闭，可用右上角喇叭开启。');return}
silence();if(scene==='map'){mapReading=true;stopMusic()}const seq=voiceSeq;let i=0;
function playClip(a){
  if(hooks.playing)a.onplaying=()=>{if(seq===voiceSeq&&audioObj===a)hooks.playing()};
  if(hooks.progress)a.ontimeupdate=()=>{
    if(seq===voiceSeq&&audioObj===a&&a.duration>0)hooks.progress(a.currentTime/a.duration);
  };
  return a.play();
}
function next(){if(seq!==voiceSeq)return;let line=lines[i++];if(!line){app.classList.remove('talking');hooks.end?.();if(mapReading){mapReading=false;music()}return}
hooks.start?.(i-1);
const role=typeof hooks.role==='function'?hooks.role(i-1):hooks.role;
app.classList.add('talking');let chinese=/[\u3400-\u9fff]/.test(line),rate=slow?.56:chinese?.97:+data.rate;
let complete=()=>{if(seq===voiceSeq){utter=null;app.classList.remove('talking');setTimeout(next,hooks.gap??220)}};
function bundled(){
if(seq!==voiceSeq)return;
if(chinese&&!Object.hasOwn(speechFiles,line)){if(!hooks.optional)zhWarning();complete();return}
const parts=Object.hasOwn(speechFiles,line)?[line]:line.replace(/[.]$/,'').split(', ');
if(!parts.every(x=>Object.hasOwn(speechFiles,x))){if(!hooks.optional)voiceWarning();complete();return}
let j=0;
function playPart(){if(seq!==voiceSeq)return;if(j>=parts.length){audioObj=null;complete();return}
const url=courseClip(parts[j++],role);
function playAsset(blob){
  if(seq!==voiceSeq)return;
  const src=blob?URL.createObjectURL(blob):url;
  const a=audioObj=new Audio(src);
  a.asset=url;a.playbackRate=Math.max(.5,rate);
  function finish(failed){
    if(seq!==voiceSeq||audioObj!==a)return;
    if(blob)URL.revokeObjectURL(src);
    audioObj=null;
    if(!failed)return playPart();
    if(blob){preload.discard(url);return playAsset()}
    if(hooks.fail)return hooks.fail();
    if(!hooks.optional)voiceWarning();
    complete();
  }
  a.onended=()=>finish(false);
  a.onerror=()=>finish(true);
  playClip(a).catch(a.onerror);
}
preload.sound(url,playAsset);
}
playPart()
}
function native(){if(seq!==voiceSeq)return;try{
if(scene!=='chat'&&(chinese||hooks.bundled||!data.voice)&&Object.hasOwn(speechFiles,line))return bundled();
if(!window.speechSynthesis)throw Error();
let u=utter=new SpeechSynthesisUtterance(line);u.lang=chinese?'zh-CN':'en-US';u.rate=rate;u.pitch=chinese?1.04:1+(sel%3)*.035;
let all=speechSynthesis.getVoices(),matching=all.filter(v=>v.lang.toLowerCase().startsWith(chinese?'zh':'en'));
if((scene!=='chat'&&data.voice==='builtin'&&!chinese&&(Object.hasOwn(speechFiles,line)||line.replace(/[.]$/,'').split(', ').every(x=>Object.hasOwn(speechFiles,x))))||(!matching.length&&all.length)){utter=null;bundled();return}
let v=(!chinese&&matching.find(v=>v.voiceURI===data.voice))||matching.find(v=>/natural|online|xiaoxiao|samantha|jenny|google us/i.test(v.name))||matching.find(v=>v.lang===u.lang)||matching[0];if(v)u.voice=v;
let ended=false;const once=f=>{if(ended||seq!==voiceSeq)return;ended=true;f()};
u.onend=()=>once(complete);u.onerror=()=>once(bundled);speechSynthesis.speak(u)
}catch{bundled()}}
if(hooks.bundled&&Object.hasOwn(speechFiles,line))return bundled();
if(hooks.localOnly)return native();
// Keep the cast even when online conversation or recognition is enabled.
if(scene==='chat'&&Object.hasOwn(actorFiles[role||hosts[sel].role]||{},line))return bundled();
if(scene!=='chat'&&Object.hasOwn(speechFiles,line)&&(hooks.bundled||chinese||!data.voice||data.voice==='builtin'))return bundled();
if(presetActive()){
const c=controller=new AbortController(),timer=setTimeout(()=>c.abort(),10000);
const fallback=e=>{if(seq!==voiceSeq)return;if(audioObj){audioObj.pause();audioObj=null}
if(scene==='chat')teacherVoiceNotice();else if(Date.now()-warnAt>15000){toast(aiServices[aiService]+'朗读未完成（'+apiMessage(e)+'），本次使用本地声音。');warnAt=Date.now()}native()};
presetSpeech(line,chinese,c.signal).then(src=>{if(seq!==voiceSeq)return;let a=audioObj=new Audio(src);a.playbackRate=rate;a.onended=()=>{if(seq===voiceSeq){audioObj=null;complete()}};return playClip(a)}).catch(fallback).finally(()=>clearTimeout(timer))
}else if(configOn('tts')&&(!chinese||scene==='chat')){const c=controller=new AbortController(),timer=setTimeout(()=>c.abort(),12500);
request('tts',{model:data.tts.model,voice:data.tts.voice||'alloy',input:line,speed:rate,response_format:'mp3'},c.signal).then(r=>r.blob()).then(blob=>{
if(seq!==voiceSeq)return;let src=URL.createObjectURL(blob),a=audioObj=new Audio(src);a.onended=()=>{URL.revokeObjectURL(src);if(seq!==voiceSeq)return;audioObj=null;complete()};return a.play()
}).catch(()=>{if(seq===voiceSeq){if(audioObj){URL.revokeObjectURL(audioObj.src);audioObj=null}if(scene==='chat')teacherVoiceNotice();else toast('英语语音服务未响应，改用系统朗读。');native()}}).finally(()=>clearTimeout(timer))
}else native()}
next()}
let warnAt=0;function zhWarning(){if(scene==='chat')return teacherVoiceNotice();if(Date.now()-warnAt>45000){toast('此设备缺少中文语音，可阅读中文提示。');warnAt=Date.now()}}
function voiceWarning(){if(scene==='chat')return teacherVoiceNotice();if(Date.now()-warnAt>35000){toast('未能朗读。请检查设备语音包，或在设置中配置英语语音。');warnAt=Date.now()}if(scene==='school'&&!correct&&board.game&&!lecture){board.reveal=true;renderSchoolGame()}}
function micPrompt(fn){
if(micAllowed){fn();return}
modal(`<div class="modalTitle"><h2>${ic('mic')}开启麦克风</h2>${round('close','close','关掉')}</div><p>请先让家长确认。只用游戏里的名字，不要说出真实姓名、学校或地址。</p><p>${configOn('asr')?'语音会发给已设置的识别服务。':data.rec==='record'?'跟读录音只在本页临时回放。':'浏览器可能会联网处理语音。'}${configOn('llm')?'“问老师”会将对话、本课词句和练习进度摘要发给设置的服务。':''} 问老师的对话文字保存在本机，家长可在设置中管理。录音不保存。</p><div class="row">${button('close','暂不开启')+button('allow','允许本页使用','sky')}</div>`,'tiny');pendingMic=fn}
function micUI(msg=''){
  const busy=decoding||recording;
  $$('#activity button:not(#listen):not(#recordAlt), #sendline [data-a=send], .quickAnswers button, [data-a=imitate], [data-a=sayPal], [data-a=typeChat]').forEach(btn=>{
    if(busy&&!btn.disabled){btn.disabled=true;btn.dataset.micBusy='1'}
    else if(!busy&&btn.dataset?.micBusy){btn.disabled=false;delete btn.dataset.micBusy}
  });
  const alt=$('#recordAlt');
  if(alt){
    alt.disabled=decoding;
    alt.innerHTML=ic(recording?'stop':'ear');
    alt.title=recording?'说完了':'只录音并回听';
    alt.setAttribute('aria-label',alt.title);
  }
let el=$('#listen');if(el){el.disabled=decoding||(scene==='school'&&correct)||(scene==='chat'&&thinking);el.innerHTML=ic(recording?'stop':'mic')+(recording?'说完了':decoding?'识别中…':scene==='chat'?'说话':'点我说');el.classList.toggle('hearing',recording)}if($('#heard'))$('#heard').textContent=msg;app.classList.toggle('isRec',recording)}
function release(){clearTimeout(recTimer);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;recog=null;mediaRec=null;decoding=recording=false}
function cancelMic(){micSession++;asrPending?.abort();asrPending=null;if(recog)try{recog.abort()}catch{}if(mediaRec&&mediaRec.state!=='inactive')try{mediaRec.stop()}catch{}release();if(blobURL)URL.revokeObjectURL(blobURL);blobURL='';micUI();if($('#hearMine'))$('#hearMine').hidden=true}
function micFail(msg,attempted=true){
  release();micUI(msg);
  if(scene==='school'&&board.game?.type==='speak'){
    if(attempted)coachVoice('');
    else $('#schoolFeedback').textContent='没有麦克风？点「自主练习」跟读。';
  }
  if($('#recordAlt'))$('#recordAlt').hidden=false;
}
function listen(){if(timeLocked()||scene==='school'&&(correct||board.practising||board.rewarding||!board.targets?.length))return;if(recording){endRec();return}if(decoding)return;micPrompt(()=>startRec(false))}
function recordOnly(){if(recording)return endRec();if(decoding)return;micPrompt(()=>startRec(true))}
function endRec(){clearTimeout(recTimer);recording=false;decoding=true;micUI('正在听你的回答…');try{if(recog)recog.stop();else if(mediaRec)mediaRec.stop();else {cancelMic();return}}catch{micFail('请重新试一次。');return}
let id=micSession;recTimer=setTimeout(()=>{if(micSession===id&&decoding){cancelMic();micFail('等待时间太长了，试试录音回听吧。')}},16000)}
async function recognizeClip(blob,signal){
  // Let the service detect the question language. Classroom practice targets English.
  const language=scene==='chat'?undefined:'en';
  if(presetActive())return presetHear(blob,signal,aiKey,aiService,language);
  const fd=new FormData();
  fd.append('file',blob,'clip.'+(blob.type.includes('mp4')?'mp4':blob.type.includes('ogg')?'ogg':'webm'));
  fd.append('model',data.asr.model);
  if(language)fd.append('language',language);
  return (await request('asr',fd,signal)).json();
}
function startRec(only){
silence();cancelMic();let id=micSession;const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let upload=!only&&configOn('asr');
if(!only&&!upload&&SR&&data.rec!=='record'){
try{const r=recog=new SR();if(scene!=='chat')r.lang='en-US';r.continuous=false;r.interimResults=false;r.maxAlternatives=4;let returned=false;
r.onresult=e=>{if(id!==micSession||returned)return;returned=true;let arr=Array.from(e.results[0],v=>v.transcript.trim()).filter(Boolean);release();handleVoice(arr)};
r.onerror=e=>{if(id!==micSession||returned)return;returned=true;micFail(({'not-allowed':'请检查麦克风权限。','no-speech':'没听清，再说一遍吧。','audio-capture':'没有找到可用的麦克风。','network':'识别服务未连接，请录音回听或自主跟读。'})[e.error]||'暂时无法识别，可以录音回听。',!['not-allowed','service-not-allowed','audio-capture'].includes(e.error))};
r.onend=()=>{if(id===micSession&&!returned){returned=true;micFail('没听清，再说一遍吧。')}};
r.start();recording=true;micUI(scene==='chat'?'正在听，请说…':'正在听，请用英语说…');recTimer=setTimeout(()=>{if(id===micSession&&recording)endRec()},10000);return
}catch{recog=null}}
if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){micFail(scene==='chat'?'这里不能录音，可以打字提问。':'这里不能录音。可以自主练习或点选答案。',false);return}
decoding=true;micUI('请允许使用麦克风…');
navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).then(s=>{
if(id!==micSession){s.getTracks().forEach(t=>t.stop());return}stream=s;let chunks=[],m=mediaRec=new MediaRecorder(s);
m.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
m.onstop=async()=>{if(id!==micSession)return;clearTimeout(recTimer);s.getTracks().forEach(t=>t.stop());let blob=new Blob(chunks,{type:m.mimeType||'audio/webm'});release();if(!blob.size){micFail('没有录到声音，再试一次吧。');return}
blobURL=URL.createObjectURL(blob);if($('#hearMine'))$('#hearMine').hidden=false;
if(!upload){micUI(scene==='chat'?'已录音，回听后请用文字发送。':'已录音，听听自己的声音。');if(scene==='school')coachVoice('');replayBlob();return}
decoding=true;micUI('正在识别…');
let c=asrPending=new AbortController(),t=setTimeout(()=>c.abort(),16000);
try{const result=await recognizeClip(blob,c.signal);if(id!==micSession)return;if(!result.text?.trim())throw Error();decoding=false;handleVoice([result.text.trim()])}
catch(e){if(id===micSession)micFail(presetActive()?'识别未完成（'+apiMessage(e)+'），可回听或自主练习。':'没有识别成功，检查服务或回听后自主跟读。')}finally{clearTimeout(t);if(asrPending===c)asrPending=null}
};
m.onerror=()=>{if(id===micSession){cancelMic();micFail('录音失败，可自主跟读。')}};m.start();recording=true;decoding=false;micUI(upload?'正在听，说完请点「说完了」。':'录音回听模式，说完请点「说完了」。');recTimer=setTimeout(()=>{if(id===micSession&&recording)endRec()},10000)
}).catch(()=>{if(id===micSession)micFail('请允许麦克风权限，或用跟读和文字练习。',false)})}
function replayBlob(){if(!blobURL||recording||decoding)return;silence();audioObj=new Audio(blobURL);audioObj.play().catch(()=>micUI('无法自动回放，请再点一次回听。'))}
function norm(v){return v.toLowerCase().replace(/(miss|ms)\s*高/g,'miss gao').replace(/[’']/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\b(im|i m)\b/g,'i am').replace(/\bits\b/g,'it is').replace(/\byoure\b/g,'you are').replace(/\b(isnt|is not)\b/g,'is not').replace(/\b(heres|thats|whats|lets|id)\b/g,m=>({heres:'here is',thats:'that is',whats:'what is',lets:'let us',id:'i would'})[m]).replace(/\bdont\b/g,'do not').replace(/\bcolour\b/g,'color').replace(/\b(whos|wheres)\b/g,m=>m==='whos'?'who is':'where is').replace(/\b(10|[1-9])\b/g,m=>['','one','two','three','four','five','six','seven','eight','nine','ten'][+m]).replace(/\b(okay|ok)\b/g,'ok').replace(/\b(sonny|suny)\b/g,'sunny')
.replace(/\bmr\b/g,'mister').replace(/\bhes\b/g,'he is').replace(/\bshes\b/g,'she is')
.replace(/\b(miss|ms) (gao|gow|go|kao|gall)\b/g,'miss gao')
.replace(/\bmister (leo|leon|lio|lee o)\b/g,'mister leo')
.replace(/\bmister (gore|goar|gour|gower)\b/g,'mister gore')
.replace(/\b(koto|coto|cotto|kota|co toe|ko toe)\b/g,'koto')
.replace(/\b(cant|cannot)\b/g,'can not').replace(/\bto(o)?$/,'too').replace(/\bgood bye\b/g,'goodbye').replace(/\s+/g,' ').trim()}
// Do not turn a negative, a different number, or the wrong noun into a success.
function matches(raw,pattern){
  const clean=s=>norm(s).replace(/^(well |uh |um |oh )+/,'');
  const heard=clean(raw),target=clean(pattern);
  if(!heard||!target)return false;
  if(heard===target)return true;
  const words=target.split(' '),spoken=heard.split(' ');
  if(words.length<6)return false;
  const core=a=>a.filter(w=>!['a','an','the','and','is','am','are','my','your'].includes(w));
  const expected=core(words),actual=core(spoken);
  if(!expected.length||expected.join(' ')!==actual.join(' '))return false;
  let j=0;
  for(const word of words)if(word===spoken[j])j++;
  return j===spoken.length&&j>=words.length*.75;
}
function coachVoice(raw){
  if(board.game.type!=='speak')return false;
  board.attempts=Math.min(3,(board.attempts||0)+1);
  const self=$('#activity [data-a=self]');
  if(self){
    self.disabled=board.attempts<3;
    self.textContent='我读完了'+(self.disabled?' '+board.attempts+'/3':'');
    self.classList.toggle('encourage',!self.disabled);
  }
  const spoken=norm(raw).split(' '),answer=$('#answer');
  if(answer&&raw){
    answer.hidden=false;
    answer.innerHTML=board.model.split(' ').map(w=>{
      const ok=norm(w).split(' ').every(x=>spoken.includes(x));
      return ok?'<mark>'+esc(w)+'</mark>':esc(w);
    }).join(' ');
  }
  $('#schoolFeedback').textContent=board.attempts<3?'再练 '+(3-board.attempts)+' 次，就可以点「我读完了」。':'认真练了三次啦！可以点「我读完了」。';
  return true;
}
async function handleVoice(arr){
if(timeLocked())return;
lastInput=Date.now();
if(!arr.length)return micFail('没听清，再试试看。');
if(scene==='chat'){micUI();$('#msg').value=arr[0].slice(0,160);sendChat($('#msg').value,'voice');return}
if(scene==='school')return schoolVoice(arr);
}
