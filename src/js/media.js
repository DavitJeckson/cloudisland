
let ac,utter=null,audioObj=null,controller=null,voiceSeq=0,mediaRec=null,stream=null,asrPending=null,recog=null,recTimer=0,micSession=0,blobURL='',recording=false,decoding=false;
const keys={llm:'',tts:'',asr:''};
function unlockAudio(){try{if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}}
function notes(arr,d=.115,vol=.055){if(!data.sound||!ac)return;arr.forEach((hz,i)=>{if(!hz)return;let t=ac.currentTime+i*d,o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.43);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.45)})}
function chime(type){notes(({pick:[620,830],yes:[660,880,1109],no:[350,277],start:[523,659,784,1046],win:[523,659,784,1046,880,1046,1318,1568]})[type]||[670])}
function configOn(t){return aliActive()||!!(data[t]?.enabled&&data[t].url&&data[t].model)}
async function request(t,payload,signal){
if(aliActive())return aliCall(t,payload,signal);
let opt=data[t],headers={},body=payload;if(keys[t])headers.Authorization='Bearer '+keys[t];
if(t!=='asr'){headers['Content-Type']='application/json';body=JSON.stringify(payload)}
const r=await fetch(opt.url,{method:'POST',headers,body,signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
if(!r.ok)throw Error('HTTP '+r.status);return r}
function silence(){mapReading=false;voiceSeq++;clearTimeout(guideTimer);if(utter&&window.speechSynthesis)try{speechSynthesis.cancel()}catch{}utter=null;controller?.abort();controller=null;
if(audioObj){audioObj.pause();if(audioObj.src.startsWith("blob:")&&audioObj.src!==blobURL)URL.revokeObjectURL(audioObj.src);audioObj=null}
app.classList.remove('talking')}
function say(text,slow=false){speakQueue([text],slow)}
function autoSpeak(lines){if(data.auto&&data.sound){clearTimeout(guideTimer);guideTimer=setTimeout(()=>speakQueue(lines),230)}}
function speakQueue(lines,slow=false,hooks={}){if(recording||decoding)return;if(!data.sound){toast('声音已关闭，可用右上角喇叭开启。');return}
silence();if(scene==='map'){mapReading=true;stopMusic()}const seq=voiceSeq;let i=0;
function playClip(a){
  if(hooks.progress)a.ontimeupdate=()=>{
    if(seq===voiceSeq&&audioObj===a&&a.duration>0)hooks.progress(a.currentTime/a.duration);
  };
  return a.play();
}
function next(){if(seq!==voiceSeq)return;let line=lines[i++];if(!line){app.classList.remove('talking');hooks.end?.();if(mapReading){mapReading=false;music()}return}
hooks.start?.(i-1);
app.classList.add('talking');let chinese=/[\u3400-\u9fff]/.test(line),rate=slow?.67:chinese?.97:+data.rate;
let complete=()=>{if(seq===voiceSeq){utter=null;app.classList.remove('talking');setTimeout(next,hooks.gap??220)}};
function bundled(){
if(seq!==voiceSeq)return;
if(chinese&&!Object.hasOwn(speechFiles,line)){zhWarning();complete();return}
const parts=Object.hasOwn(speechFiles,line)?[line]:line.replace(/[.]$/,'').split(', ');
if(!parts.every(x=>Object.hasOwn(speechFiles,x))){voiceWarning();complete();return}
let j=0;
function playPart(){if(seq!==voiceSeq)return;if(j>=parts.length){audioObj=null;complete();return}
const a=audioObj=new Audio(speechFiles[parts[j++]]);a.playbackRate=Math.max(.7,rate);a.onended=playPart;
const failed=()=>{if(seq!==voiceSeq||audioObj!==a)return;audioObj=null;if(hooks.fail)return hooks.fail();voiceWarning();complete()};
a.onerror=failed;playClip(a).catch(failed)}
playPart()
}
function native(){if(seq!==voiceSeq)return;try{
if((chinese||hooks.bundled||!data.voice)&&Object.hasOwn(speechFiles,line))return bundled();
if(!window.speechSynthesis)throw Error();
let u=utter=new SpeechSynthesisUtterance(line);u.lang=chinese?'zh-CN':'en-US';u.rate=rate;u.pitch=chinese?1.04:1+(sel%3)*.035;
let all=speechSynthesis.getVoices(),matching=all.filter(v=>v.lang.toLowerCase().startsWith(chinese?'zh':'en'));
if((data.voice==='builtin'&&!chinese&&(Object.hasOwn(speechFiles,line)||line.replace(/[.]$/,'').split(', ').every(x=>Object.hasOwn(speechFiles,x))))||!matching.length){utter=null;bundled();return}
let v=(!chinese&&matching.find(v=>v.voiceURI===data.voice))||matching.find(v=>/natural|online|xiaoxiao|samantha|jenny|google us/i.test(v.name))||matching.find(v=>v.lang===u.lang)||matching[0];if(v)u.voice=v;
let ended=false;const once=f=>{if(ended||seq!==voiceSeq)return;ended=true;f()};
u.onend=()=>once(complete);u.onerror=()=>once(bundled);speechSynthesis.speak(u)
}catch{bundled()}}
if(aliActive()){
const c=controller=new AbortController(),timer=setTimeout(()=>c.abort(),10000);
const fallback=e=>{if(seq!==voiceSeq)return;if(audioObj){audioObj.pause();audioObj=null}
if(Date.now()-warnAt>15000){toast('百炼朗读未完成（'+apiMessage(e)+'），本次使用本地声音。');warnAt=Date.now()}native()};
aliSpeech(line,chinese,c.signal).then(src=>{if(seq!==voiceSeq)return;let a=audioObj=new Audio(src);a.playbackRate=rate;a.onended=()=>{if(seq===voiceSeq){audioObj=null;complete()}};return playClip(a)}).catch(fallback).finally(()=>clearTimeout(timer))
}else if(configOn('tts')&&!chinese){const c=controller=new AbortController(),timer=setTimeout(()=>c.abort(),12500);
request('tts',{model:data.tts.model,voice:data.tts.voice||'alloy',input:line,speed:rate,response_format:'mp3'},c.signal).then(r=>r.blob()).then(blob=>{
if(seq!==voiceSeq)return;let src=URL.createObjectURL(blob),a=audioObj=new Audio(src);a.onended=()=>{URL.revokeObjectURL(src);if(seq!==voiceSeq)return;audioObj=null;complete()};return a.play()
}).catch(()=>{if(seq===voiceSeq){if(audioObj){URL.revokeObjectURL(audioObj.src);audioObj=null}toast('英语语音服务未响应，改用系统朗读。');native()}}).finally(()=>clearTimeout(timer))
}else native()}
next()}
let warnAt=0;function zhWarning(){if(Date.now()-warnAt>45000){toast('此设备缺少中文语音，可阅读中文提示。');warnAt=Date.now()}}
function voiceWarning(){if(Date.now()-warnAt>35000){toast('未能朗读。请检查设备语音包，或在设置中配置英语语音。');warnAt=Date.now()}if(scene==='school'&&!correct&&board.game&&!lecture){board.reveal=true;renderSchoolGame()}}
function micPrompt(fn){
if(micAllowed){fn();return}
modal(`<div class="modalTitle"><h2>${ic('mic')}开启麦克风</h2>${round('close','close','关掉')}</div><p>请先让家长确认。只用游戏里的名字，不要说出真实姓名、学校或地址。</p><p>${configOn('asr')?'语音会发给已设置的识别服务。':data.rec==='record'?'跟读录音只在本页临时回放。':'浏览器可能会联网处理语音。'}${configOn('llm')?'对话屋会将对话文字发给设置的对话服务。':''} 游戏不会把录音或对话存入存档。</p><div class="row">${button('close','暂不开启')+button('allow','允许本页使用','sky')}</div>`,'tiny');pendingMic=fn}
function micUI(msg=''){let el=$('#listen');if(el){el.disabled=decoding||(scene==='school'&&correct)||(scene==='chat'&&thinking);el.innerHTML=ic(recording?'stop':'mic')+(recording?'说完了':decoding?'识别中…':scene==='chat'?'说英语':'点我说');el.classList.toggle('hearing',recording)}if($('#heard'))$('#heard').textContent=msg;app.classList.toggle('isRec',recording)}
function release(){clearTimeout(recTimer);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;recog=null;mediaRec=null;decoding=recording=false}
function cancelMic(){micSession++;asrPending?.abort();asrPending=null;if(recog)try{recog.abort()}catch{}if(mediaRec&&mediaRec.state!=='inactive')try{mediaRec.stop()}catch{}release();if(blobURL)URL.revokeObjectURL(blobURL);blobURL='';micUI();if($('#hearMine'))$('#hearMine').hidden=true}
function micFail(msg){release();micUI(msg);if($('#recordAlt'))$('#recordAlt').hidden=false}
function listen(){if(scene==='school'&&(correct||!board.targets?.length))return;if(recording){endRec();return}if(decoding)return;micPrompt(()=>startRec(false))}
function recordOnly(){if(recording||decoding)return;micPrompt(()=>startRec(true))}
function endRec(){clearTimeout(recTimer);recording=false;decoding=true;micUI('正在听你的回答…');try{if(recog)recog.stop();else if(mediaRec)mediaRec.stop();else {cancelMic();return}}catch{micFail('请重新试一次。');return}
let id=micSession;recTimer=setTimeout(()=>{if(micSession===id&&decoding){cancelMic();micFail('等待时间太长了，试试录音回听吧。')}},16000)}
function startRec(only){
silence();cancelMic();let id=micSession;const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let upload=!only&&configOn('asr');
if(!only&&!upload&&SR&&data.rec!=='record'){
try{const r=recog=new SR();r.lang='en-US';r.continuous=false;r.interimResults=false;r.maxAlternatives=4;let returned=false;
r.onresult=e=>{if(id!==micSession||returned)return;returned=true;let arr=Array.from(e.results[0],v=>v.transcript.trim()).filter(Boolean);release();handleVoice(arr)};
r.onerror=e=>{if(id!==micSession||returned)return;returned=true;micFail(({'not-allowed':'请检查麦克风权限。','no-speech':'没听清，再说一遍吧。','audio-capture':'没有找到可用的麦克风。','network':'识别服务未连接，请录音回听或自主跟读。'})[e.error]||'暂时无法识别，可以录音回听。')};
r.onend=()=>{if(id===micSession&&!returned){returned=true;micFail('没听清，再说一遍吧。')}};
r.start();recording=true;micUI('正在听，请用英语说…');recTimer=setTimeout(()=>{if(id===micSession&&recording)endRec()},10000);return
}catch{recog=null}}
if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){micFail('此环境没有麦克风功能，可自主跟读或打字。');return}
decoding=true;micUI('请允许使用麦克风…');
navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).then(s=>{
if(id!==micSession){s.getTracks().forEach(t=>t.stop());return}stream=s;let chunks=[],m=mediaRec=new MediaRecorder(s);
m.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
m.onstop=async()=>{if(id!==micSession)return;clearTimeout(recTimer);s.getTracks().forEach(t=>t.stop());let blob=new Blob(chunks,{type:m.mimeType||'audio/webm'});release();if(!blob.size){micFail('没有录到声音，再试一次吧。');return}
blobURL=URL.createObjectURL(blob);if($('#hearMine'))$('#hearMine').hidden=false;
if(!upload){micUI(scene==='chat'?'已录音，回听后请用文字或选句发送。':'已录音。回听后，点「我读完了」继续。');replayBlob();return}
decoding=true;micUI('正在识别…');let fd=new FormData();fd.append('file',blob,'clip.'+(blob.type.includes('mp4')?'mp4':blob.type.includes('ogg')?'ogg':'webm'));fd.append('model',data.asr.model);fd.append('language','en');
let c=asrPending=new AbortController(),t=setTimeout(()=>c.abort(),16000);
try{let result=aliActive()?await aliHear(blob,c.signal):await (await request('asr',fd,c.signal)).json();if(id!==micSession)return;if(!result.text?.trim())throw Error();decoding=false;handleVoice([result.text.trim()])}
catch(e){if(id===micSession)micFail(aliActive()?'识别未完成（'+apiMessage(e)+'），可回听或自主练习。':'没有识别成功，检查服务或回听后自主跟读。')}finally{clearTimeout(t);if(asrPending===c)asrPending=null}
};
m.onerror=()=>{if(id===micSession){cancelMic();micFail('录音失败，可自主跟读。')}};m.start();recording=true;decoding=false;micUI(upload?'正在听，说完请点停止。':'录音回听模式，说完请点停止。');recTimer=setTimeout(()=>{if(id===micSession&&recording)endRec()},10000)
}).catch(()=>{if(id===micSession)micFail('请允许麦克风权限，或用跟读和文字练习。')})}
function replayBlob(){if(!blobURL||recording||decoding)return;silence();audioObj=new Audio(blobURL);audioObj.play().catch(()=>micUI('无法自动回放，请再点一次回听。'))}
function norm(v){return v.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\b(im|i m)\b/g,'i am').replace(/\bits\b/g,'it is').replace(/\byoure\b/g,'you are').replace(/\b(isnt|is not)\b/g,'is not').replace(/\b(heres|thats|whats|lets|id)\b/g,m=>({heres:'here is',thats:'that is',whats:'what is',lets:'let us',id:'i would'})[m]).replace(/\bdont\b/g,'do not').replace(/\bcolour\b/g,'color').replace(/\b(whos|wheres)\b/g,m=>m==='whos'?'who is':'where is').replace(/\b(10|[1-9])\b/g,m=>['','one','two','three','four','five','six','seven','eight','nine','ten'][+m]).replace(/\b(okay|ok)\b/g,'ok').replace(/\bsonny\b/g,'sunny').replace(/\bto(o)?$/,'too').replace(/\bgood bye\b/g,'goodbye').replace(/\s+/g,' ').trim()}
function matches(raw,pattern){let a=norm(raw),b=norm(pattern);if(!a||!b)return false;if(a===b)return true;let strip=x=>x.replace(/^(well |uh |um |oh )+/,'');return strip(a)===strip(b)}
async function handleVoice(arr){
if(!arr.length)return micFail('没听清，再试试看。');
if(scene==='chat'){micUI();$('#msg').value=arr[0].slice(0,160);sendChat($('#msg').value);return}
if(scene==='school')return schoolVoice(arr);
}
