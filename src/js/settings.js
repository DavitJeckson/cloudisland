
const providers={llm:['LLM · 问老师','chat/completions','对话模型'],tts:['TTS · 中英朗读','audio/speech','语音合成模型'],asr:['ASR · 语音识别','audio/transcriptions','语音识别模型']};
// Fullscreen belongs to the document so native dialogs remain available.
let pageOnly=false,lockingScreen=false;
function screenActive(){
  return !!(document.fullscreenElement||document.webkitFullscreenElement||pageOnly);
}
function screenLabel(){
  return screenActive()?ic('shrink')+'退出全屏':ic('expand')+'全屏';
}
function wideHint(){
  return `<button type="button" class="wideHint" data-a="wideHint">${ic('expand')}建议全屏显示，效果更佳</button>`;
}
function syncScreen(){
  const active=screenActive();
  // Use the same desktop canvas for portrait previews and the landscape-lock fallback.
  const root=document.documentElement,portrait=innerHeight>=innerWidth;
  root.classList.toggle('portrait',portrait);
  root.classList.toggle('turn',portrait&&active);
  if(portrait){
    const width=1280,height=720;
    const scale=active?Math.min(innerHeight/width,innerWidth/height):innerWidth/width;
    root.style.setProperty('--desktop-width',width+'px');
    root.style.setProperty('--desktop-height',height+'px');
    root.style.setProperty('--fit',scale);
    root.style.setProperty('--preview-height',height*scale+'px');
  }
  const shortcut=$('.mapScreen');
  if(shortcut){
    shortcut.innerHTML=ic(active?'shrink':'expand');
    shortcut.title=active?'退出全屏':'全屏';
    shortcut.setAttribute('aria-label',shortcut.title);
  }
  const control=$('[data-a=fullscreen]');
  if(control)control.innerHTML=screenLabel();
  if(!active&&lockingScreen){
    lockingScreen=false;
    try{screen.orientation?.unlock?.()}catch{}
  }
}
async function toggleScreen(){
  const root=document.documentElement;
  const request=root.requestFullscreen||root.webkitRequestFullscreen;
  const exit=document.exitFullscreen||document.webkitExitFullscreen;
  if(screenActive()){
    try{if(!pageOnly)await exit.call(document)}
    catch{toast('请使用系统返回键或 Esc 退出全屏。')}
    pageOnly=false;
  }else{
    try{await request.call(root)}
    catch{pageOnly=true;toast('浏览器未开放全屏，已切换到铺满页面模式。')}
    if(screenActive()&&!pageOnly&&(navigator.maxTouchPoints||matchMedia('(pointer:coarse)').matches)&&screen.orientation?.lock){
      lockingScreen=true;
      screen.orientation.lock('landscape').catch(()=>{lockingScreen=false});
    }
  }
  syncScreen();
}
document.addEventListener('fullscreenchange',syncScreen);
document.addEventListener('webkitfullscreenchange',syncScreen);
window.addEventListener('resize',syncScreen);
let parentOK=false,pendingPage=0,parentProduct=0;
function parentGate(page){
  pendingPage=page;
  const a=12+Math.floor(Math.random()*17),b=3+Math.floor(Math.random()*6);
  parentProduct=a*b;
  const panel=$('#parentGate');
  panel.hidden=false;
  $('#gateQuestion').textContent='请家长计算 '+a+' × '+b+' = ?';
  $('#gateHint').textContent='';
  $('#gateAnswer').value='';
  $('#gateAnswer').focus();
  panel.scrollIntoView({block:'nearest'});
}
function settings(page=1){
parentOK=false;
if(scene==='chat'&&thinking){abortChat();renderChat()}
let checked=x=>x?' checked':'',selected=x=>x?' selected':'';
const options=(window.speechSynthesis?.getVoices()||[]).filter(v=>/^en/i.test(v.lang)).map(v=>`<option value="${esc(v.voiceURI)}"${selected(v.voiceURI===data.voice)}>${esc(v.name)} · ${esc(v.lang)}</option>`).join('');
modal(`<div class="modalTitle"><h2>${ic('gear')}游戏设置</h2>${button('fullscreen',screenLabel(),'screenToggle')}${round('close','close','取消')}</div>
<div class="tabs">${[[1,'声音与练习'],[0,'AI 服务'],[2,'其他接口'],[3,'学习记录'],[4,'对话记录'],[5,'护眼时间']].map(([i,x])=>button('tab:'+i,x,i===page?'active':'')).join('')}</div>
<div id="parentGate" hidden><label id="gateQuestion" for="gateAnswer"></label>
<input id="gateAnswer" type="text" inputmode="numeric" maxlength="3" autocomplete="off">${button('unlock','家长确认','sky')}<small id="gateHint" role="status"></small></div>
<form id="prefs" autocomplete="off">
<section class="pane" hidden>${presetForm()}</section><section class="pane"><div class="toggles">${[['sound','游戏声音'],['auto','自动朗读'],['hints','中文释义与示范'],['music','主地图音乐']].map(([k,z])=>`<label><input type="checkbox" name="${k}"${checked(data[k])}>${z}</label>`).join('')}</div>
<div class="musicLevel"><label for="musicVolume">背景音乐音量</label>
<input id="musicVolume" name="musicVolume" type="range" min="0" max="100" step="1" value="${data.musicVolume}">
<output for="musicVolume" id="musicPercent">${data.musicVolume}%</output></div>
 ${location.protocol==='file:'?'<p class="fileGuide">直接打开文件时，部分浏览器无法录音、保存进度或检测在线语音。建议家长使用 play/Start-Windows.cmd、本地启动脚本或 HTTPS 网站。没有麦克风也可点选或自主跟读。</p>':''}
<label>英语语速 <select name="rate">${[[.7,'慢速 · 0.7×'],[.85,'舒缓 · 0.85×'],[1,'正常 · 1×'],[1.1,'稍快 · 1.1×']].map(([v,t])=>`<option value="${v}" ${selected(data.rate===v)}>${t}</option>`).join('')}</select></label>
<label>英语示范声音<select name="voice"><option value="">优先使用课程角色配音</option><option value="builtin" ${selected(data.voice==='builtin')}>课程角色配音（离线）</option>${options}</select></label>
<label>默认口语模式<select name="rec"><option value="auto">浏览器识别（可能联网）</option><option value="record" ${selected(data.rec==='record')}>仅录音回听（本页临时使用）</option></select></label>
<p class="sub">优先使用课程角色配音。启用 AI 服务后，会用所选服务识别语音，朗读新生成的中英文回答。识别只比较听到的语句和示范，不能评定发音水平。</p></section>
<section class="pane" hidden><p class="sub">高级设置。「AI 服务」中填入的 Key 优先。此处仅用于其他 OpenAI 兼容服务。请使用允许浏览器跨域访问的完整接口地址，优先使用自管网关或短期、限额密钥。密钥默认在本浏览器记住，修改地址后需重新填写。</p>
${Object.entries(providers).map(([k,[name,path,hint]])=>`<fieldset><legend><label><input name="${k}On" type="checkbox"${checked(data[k].enabled)}>${name}</label></legend>
<label>完整地址<input name="${k}Url" type="text" placeholder="https://example.com/v1/${path}" value="${esc(data[k].url)}"></label><div class="fields"><label>模型 ID<input name="${k}Id" placeholder="${hint}" value="${esc(data[k].model||(k==='llm'?aliModels.llm:''))}"></label>${k==='tts'?`<label>音色 ID<input name="ttsVoice" placeholder="alloy" value="${esc(data.tts.voice)}"></label>`:''}<label>密钥（可选）<input type="password" name="${k}Key" autocomplete="new-password" placeholder="${keys[k]?'已记住 · 输入可替换':'可选'}"></label></div>${button('forgetCustom:'+Object.keys(providers).indexOf(k),'清除此接口的 Key','link')}</fieldset>`).join('')}
<p class="sub">启用后，对话文字、本课词句、练习进度摘要、朗读文本和录音会分别发送至对应服务。自定义识别需支持浏览器录制的 WebM、MP4 或 Ogg 音频。模型可能出错，请由家长选择可信服务并陪同使用。</p>
<label class="consent"><input type="checkbox" name="consent" ${checked(Object.keys(providers).some(k=>data[k].enabled))}>我已了解并同意启用的服务处理上述数据</label></section>
<section class="pane parentStudy" hidden><div id="reportList">
<label><input type="checkbox" name="unitLock"${checked(data.unitLock)}>单元锁定 · 按顺序学习</label>
<p class="sub">每学完一个单元，解锁下一个。每三个单元开放一次复习。取消勾选后可自由选课，已有进度保留。</p>
<label><input type="checkbox" name="autoReport"${checked(data.autoReport)}>单元结束后自动生成 AI 解读</label>
<p class="sub">已配置模型时，会发送课程词句及练习统计，可能计费。不发送录音、识别原文或聊天内容。未配置时仍有本机报告。</p>
<h3>单元学习报告</h3><div id="unitReports"></div>
<p class="sub">进度与报告仅存本机。导出只含进度，导入会清空本机报告和练习统计。</p>
<div class="row">${button('backup',ic('save')+'导出进度','link')+button('restore','导入进度','link')}</div><input type="file" id="import" accept=".json,application/json" hidden></div>
<div id="reportDetail" hidden></div></section>
<section class="pane" hidden><h3>问老师 · 对话记录</h3>
<p class="sub">只保存在本浏览器，包括打字和语音识别后的文字。不会保存录音或密钥，也不会随学习进度导出。删除立即生效。</p>
<div id="teacherHistory" aria-live="polite"></div></section>
<section class="pane" hidden><h3>护眼与每日学习时间</h3>${timeFields(limits||newLimits(Date.now()))}</section>
<div class="row savebar">${button('close','取消')+button('save','保存设置','primary')}</div><small id="formNotice" role="status"></small>
</form>`,'prefs');
$('#gateAnswer').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();setupAction('unlock')}};
setupAction('tab',page);bindPreset();
const audioFields=$('#prefs').elements;
audioFields.musicVolume.oninput=()=>{
  $('#musicPercent').value=audioFields.musicVolume.value+'%';
  syncMusic();
};
audioFields.sound.onchange=audioFields.music.onchange=syncMusic;
for(const k in providers){
  const fields=$('#prefs').elements;
  fields[k+'Url'].oninput=()=>{
    fields[k+'Key'].value='';
    fields[k+'Key'].placeholder=keys[k]&&fields[k+'Url'].value.trim()===data[k].url?'已记住 · 输入可替换':'可选';
  };
}
$('#prefs').onsubmit=e=>{e.preventDefault();saveSettings()};
$('#import').onchange=async e=>{let file=e.target.files[0];if(!file)return;try{
if(file.size>100000)throw Error();
const year=readProgress(JSON.parse(await file.text()));
if(!year)toast('这份旧文件没有一年级单元记录，现有进度已保留。');
else if(confirm('导入将替换进度并清空本机练习统计与报告，确定继续吗？')){resetReports();data.year=year;save();map();toast('进度已恢复。')}
}catch{toast('文件不符合本游戏的进度格式。')}e.target.value=''}
}
async function saveSettings(){
if(writingKeys)return;
const changedTime=parentOK&&Array.from($('#prefs').querySelectorAll('.timeFields input')).some(el=>el.value!==el.defaultValue);
const timeValues=changedTime&&readTimeFields($('#prefs'));
if(changedTime&&!timeValues){setupAction('tab',5);return toast(timeError)}
let form=new FormData($('#prefs')),val=k=>String(form.get(k)??'').trim(),configs={},any=false;
const service=val('aiService');
const secret=val('aiKey')||presetSecrets[service]||'';if(secret&&!validPresetKey(secret)){setupAction('tab',0);return toast('请使用所选服务的 API Key。')}

for(const k in providers){
let enabled=form.has(k+'On'),url=val(k+'Url'),model=val(k+'Id')||(k==='llm'?aliModels.llm:'');any||=enabled;
if(enabled&&(!url||!model)){setupAction('tab',2);return toast('请填写 '+k.toUpperCase()+' 的完整地址和模型 ID。')}
if(url){try{const u=new URL(url);if((u.protocol!=='https:'&&!(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))||u.username||u.password||u.search||u.hash)throw Error()}catch{setupAction('tab',2);return toast('请使用无密码、无查询参数的 HTTPS 或本机地址。')}}
configs[k]={enabled,url,model};if(k==='tts')configs[k].voice=val('ttsVoice')
}
if(any&&!form.has('consent')){setupAction('tab',2);return toast('请先确认自定义服务的数据使用说明。')}
const changes=[],nextKeys={};
if(secret!== (presetSecrets[service]||''))changes.push([service,'',secret]);
for(const k in providers){
  const url=configs[k].url;
  nextKeys[k]=val(k+'Key')||(url===data[k].url?keys[k]:'');
  if(nextKeys[k]!==keys[k]||(nextKeys[k]&&url!==data[k].url))changes.push([k,url,nextKeys[k]]);
}
let remembered=true;
if(changes.length){
  writingKeys=true;
  try{remembered=await writeCredentials(changes)}
  catch{remembered=false}
  finally{writingKeys=false}
}
const micChanged=secret!==aiKey||(!!secret&&service!==aiService)||val('rec')!==data.rec||
  configs.asr.enabled!==!!data.asr.enabled||configs.asr.enabled&&(configs.asr.url!==data.asr.url||configs.asr.model!==data.asr.model||keys.asr!==nextKeys.asr);
if(secret!==aiKey||aiService!==service)readings.clear();
presetSecrets[service]=secret;aiKey=secret;aiService=service;data.aiService=service;
for(const k of ['sound','auto','music','hints'])data[k]=form.has(k);
data.musicVolume=+val('musicVolume');
if(parentOK){
  data.unitLock=form.has('unitLock');
  data.autoReport=form.has('autoReport');
}
Object.assign(keys,nextKeys);
Object.assign(data,configs,{rate:+val('rate'),voice:val('voice'),rec:val('rec')});
if(micChanged)micAllowed=false;save();closePop(false);
if(scene==='map'||unitLocked(data.unit)||revision>=0&&reviewLocked(revision))map();else if(scene==='chat')renderChat();
if(timeValues)saveTimeFields(timeValues);
toast(!remembered?'未能记住本次 Key，仅本页有效。':presetActive()?aiServices[aiService]+' 已启用':'设置已保存')
}
function setupAction(k,i){
if(k==='unlock'){
  if(+$('#gateAnswer').value!==parentProduct){$('#gateHint').textContent='请家长再算一次。';return}
  parentOK=true;return setupAction('tab',pendingPage);
}
if(!parentOK&&k==='tab'&&i!==1)return parentGate(i);
if(!parentOK&&['backup','restore','testPreset','clearPreset'].includes(k))return;
if(k==='tab')$('#parentGate').hidden=true;
if(k==='fullscreen')return toggleScreen();if(k==='testPreset')return probePreset();if(k==='clearPreset')return forgetCredential($('#prefs').elements.aiService.value);
if(k==='forgetCustom')return forgetCredential(Object.keys(providers)[i]);
if(k==='tab'){pop.scrollTop=0;$$('.pane').forEach((p,j)=>p.hidden=i!==j);$$('.tabs button').forEach((b,j)=>b.classList.toggle('active',b.dataset.a==='tab:'+i))}
if(k==='tab')syncMusic();
if(k==='tab'&&i===4)loadTeacherHistory();
if(k==='tab'&&i===3)showReport();
if(parentOK&&k==='report'&&schoolUnits[i])return showReport(i);
if(parentOK&&k==='reports')return showReport();
if(parentOK&&k==='makeReport'&&schoolUnits[i])return generateReport(i);
if(k==='clearHistory'||k==='deleteHistory')return deleteTeacherHistory(k==='clearHistory',i);
if(k==='save')saveSettings();
if(k==='backup'){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'CloudIsland-v1',year:data.year})],{type:'application/json'}));a.download='CloudIsland-Progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
if(k==='restore')$('#import').click()
}
init();
