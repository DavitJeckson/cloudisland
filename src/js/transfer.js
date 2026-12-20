// Only copy named fields. Credentials, conversations, microphone content and the
// device's running clock are separate stores and never part of this file.
const transferVersion='CloudIsland-v2';
const transferLimit=2*1024*1024;
function transferCheck(ok){if(!ok)throw Error('无效的备份数据')}
function transferNumber(n,max=1e9){
  transferCheck(Number.isSafeInteger(n)&&n>=0&&n<=max);
  return n;
}
function transferText(s,max=256){
  transferCheck(typeof s==='string'&&s.length<=max&&!/[\u0000-\u001f]|sk-[a-z0-9_.-]{12,}/i.test(s));
  return s;
}
function transferFlags(obj,names){
  return Object.fromEntries(names.map(k=>{
    transferCheck(typeof obj[k]==='boolean');
    return [k,obj[k]];
  }));
}
function transferSettings(source){
  const settings=transferFlags(source,['sound','music','auto','hints','unitLock','autoReport']);
  transferCheck([.7,.85,1,1.1].includes(source.rate)&&['auto','record'].includes(source.rec));
  transferCheck(Object.hasOwn(aiServices,source.aiService));
  Object.assign(settings,{rate:source.rate,rec:source.rec,musicVolume:transferNumber(source.musicVolume,100),
    voice:transferText(source.voice),aiService:source.aiService});
  for(const k in providers){
    const service=source[k];
    const url=transferText(service.url,2048),model=transferText(service.model);
    transferCheck(!url||validServiceUrl(url));
    transferCheck(!service.enabled||url&&model);
    settings[k]={...transferFlags(service,['enabled']),url,model};
    if(k==='tts')settings[k].voice=transferText(service.voice);
  }
  return settings;
}
function transferStudy(a){
  const stats=newStudy();
  const counters=(row,names)=>Object.fromEntries(names.map(k=>[k,transferNumber(row[k])]));
  const label=text=>{
    transferText(text,512);
    transferCheck(text.split(' → ').every(s=>Object.hasOwn(speechFiles,s)));
    return text;
  };
  stats.serial=transferNumber(a.serial);
  for(const k of ['updated','completed'])if(a[k]!=null)stats[k]=transferNumber(a[k],8640000000000000);
  for(const k of ['help','chat'])stats[k]=counters(a[k],Object.keys(stats[k]));
  transferCheck(Array.isArray(a.sections)&&a.sections.length<=4);
  stats.sections=a.sections.map(row=>row===null?null:counters(row,['pick','miss','oral','asked','song']));
  stats.voice=a.voice.map(row=>({text:label(row.text),...counters(row,['top','alternate','miss','self'])}));
  stats.items=a.items.map(row=>{
    transferCheck(Object.hasOwn(schoolGames,row.type));
    return {type:row.type,text:label(row.text),...counters(row,['ok','miss','first','firstOK','helped','muted']),
      rechecked:row.rechecked===true,confusions:row.confusions.map(c=>({text:label(c.text),count:transferNumber(c.count)}))};
  });
  if(a.report){
    const r=a.report;
    const practice=r.practice.map(x=>({text:label(x.text),task:transferText(x.task,32),how:reportProse(x.how)}));
    transferCheck(practice.length>0&&practice.length<=3);
    stats.report={overview:reportProse(r.overview),speaking:reportProse(r.speaking),practice,
      at:transferNumber(r.at,8640000000000000),serial:transferNumber(r.serial,stats.serial)};
  }
  return stats;
}
function readTransfer(file){
  if(file.app==='CloudIsland-v1'){
    const year=readProgress(file);
    transferCheck(year);
    return {app:file.app,year};
  }
  transferCheck(file.app===transferVersion&&allCourses.every(u=>file.year[u.id]?.v===2));
  const year=readProgress({app:'CloudIsland-v1',year:file.year});
  const unit=transferNumber(file.unit,schoolUnits.length-1);
  const settings=transferSettings(file.settings);
  const time=checkedTimeValues(file.time.screen,file.time.daily);
  for(const obj of [time,file.learning,file.tutorials]){
    transferCheck(obj&&typeof obj==='object'&&!Array.isArray(obj));
  }
  const learning={},tutorials={};
  for(const {id} of schoolUnits)if(file.learning[id])learning[id]=transferStudy(file.learning[id]);
  for(const k of [...Object.keys(schoolGames),'challenge']){
    if(Object.hasOwn(file.tutorials,k))tutorials[k]=transferNumber(file.tutorials[k],3);
  }
  const wish=file.wish?{text:transferText(file.wish.text,30),...transferFlags(file.wish,['granted'])}:null;
  return {app:transferVersion,unit,year,settings,time,learning,tutorials,wish};
}
function makeTransfer(){
  const settings={...data,aiService};
  for(const k in providers){
    const {enabled=false,url='',model='',voice=''}=data[k];
    settings[k]={enabled,url,model,voice};
  }
  return readTransfer({app:transferVersion,year:data.year,unit:data.unit,settings,time:limits,
    learning:data.learning,tutorials:data.tutorials||{},wish:data.wish});
}
function downloadTransfer(){
  try{
    const file=new Blob([JSON.stringify(makeTransfer())],{type:'application/json'});
    transferCheck(file.size<=transferLimit);
    const a=document.createElement('a');
    a.href=URL.createObjectURL(file);
    a.download='CloudIsland-'+new Date().toISOString().slice(0,10)+'.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }catch{toast('导出失败，请检查接口配置和学习记录。')}
}
function transferPane(){
  return `<section class="pane transferPane" hidden>
    <h3>换电脑，继续学习</h3>
    <p>在原电脑导出 JSON 文件，再到新电脑导入。只导出已保存的设置，请先保存刚改过的内容。</p>
    <div class="row">${button('backup',ic('save')+'导出数据','sky')+button('restore',ic('book')+'导入数据','primary')}</div>
    <input type="file" id="import" accept=".json,application/json" hidden>
    <div id="importPreview" hidden></div>
    <p class="sub">包含课程和复习进度、贴纸、愿望、学习统计与报告、声音和练习偏好、护眼时长及 AI 接口配置。请妥善保管。</p>
    <p class="sub">不含 API Key、对话原文或录音。新电脑需单独填写 Key。当天用时、加时和休息锁定保留在各自设备上。</p>
  </section>`;
}
async function previewTransfer(input){
  const file=input.files[0],panel=$('#importPreview');
  input.value='';
  if(!file||!parentOK||writingKeys)return;
  panel.hidden=true;panel.replaceChildren();
  try{
    transferCheck(file.size<=transferLimit);
    const backup=readTransfer(JSON.parse(await file.text()));
    if(!parentOK||!panel.isConnected||!pop.open||timeLocked()||panel.closest('.pane').hidden)return;
    const {settings,year}=backup;
    const total=schoolUnits.reduce((n,u)=>n+year[u.id].stars,0);
    const completed=schoolUnits.filter(u=>year[u.id].pos===u.steps.length).length;
    const services=Object.keys(providers).filter(k=>settings?.[k].enabled);
    panel.innerHTML=`<h3>已完成 ${completed} 个单元 · ${total} 颗星</h3>
      <p>${settings?'将替换本机学习进度、愿望、统计、报告及设置。':'旧版进度文件。将替换进度并清空本机统计与报告，保留设置。'}建议先导出本机数据。</p>
      ${settings?`<p>当前单元 ${backup.unit+1} · ${aiServices[settings.aiService]} · 连续 ${backup.time.screen} 分钟 · 每日 ${backup.time.daily} 分钟</p>`:''}
      ${services.length?`<p>${services.map(k=>k.toUpperCase()+' '+esc(settings[k].url)).join('<br>')}</p>
        <label><input type="checkbox" id="importServices">信任并启用以上接口，允许处理对话、语音和学习摘要。未选时只导入配置。</label>`:''}
      <div class="row"><button type="button" class="btn" id="cancelImport">取消导入</button>
        <button type="button" class="btn primary" id="confirmImport">确认覆盖并导入</button></div>`;
    $('#cancelImport').onclick=()=>{panel.hidden=true;panel.replaceChildren()};
    $('#confirmImport').onclick=()=>applyTransfer(backup,$('#importServices')?.checked);
    panel.hidden=false;panel.scrollIntoView({block:'nearest'});
  }catch{if(panel.isConnected)toast('无法导入，请选择有效的云朵英语岛备份。原数据已保留。')}
}
async function applyTransfer(backup,enable){
  if(!parentOK||writingKeys||timeLocked()||!pop.open||$('#importPreview').closest('.pane').hidden)return;
  const {settings,year,unit,tutorials,learning,wish,time}=backup;
  const next={...data,year,learning:{}};
  if(settings){
    Object.assign(next,settings,{unit,tutorials,learning,wish});
    for(const k in providers)next[k]={...settings[k],enabled:!!enable&&settings[k].enabled};
    const voices=window.speechSynthesis?.getVoices()||[];
    if(next.voice!=='builtin'&&!voices.some(v=>v.voiceURI===next.voice))next.voice='';
  }
  writingKeys=true;
  try{
    if(!db)throw Error();
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('player','readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      tx.objectStore('player').put(next,'v1');
    });
  }catch{
    toast('未能保存到此浏览器，原数据已保留。请检查存储权限和可用空间。');return;
  }finally{writingKeys=false}
  resetReports();
  if(settings){
    for(const k in providers)if(data[k].url!==next[k].url)keys[k]='';
    aiService=next.aiService;aiKey=presetSecrets[aiService]||'';
    micAllowed=false;readings.clear();
  }
  data=next;
  map();
  if(time)saveTimeFields(time);
  toast(settings?'数据已导入。请在设置中检查 AI 服务和密钥。':'旧版进度已导入。');
}
