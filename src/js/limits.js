// Wall-clock deadlines must survive reloads and time spent away from the tab.
// Keep them apart from the child's exportable school record.
const minute=60000,breakLength=5*minute,protectedRest=2*minute,mapIdle=30000;
const limitKey='CloudIsland.time.v1';
let limits,limitMode='',shield,restSpeaking=false,lastInput=0,localClock=false;
const timeLocked=()=>!!limitMode;
function midnight(now){
  const day=new Date(now);
  return day.setHours(0,0,0,0);
}
function newLimits(now){
  return {screen:20,daily:90,day:midnight(now),used:0,extra:0,continuous:0,
    until:0,at:now,away:0,studyUntil:0,mapInput:0};
}
function chargeTime(s,now){
  const today=midnight(now);
  if(s.day!==today){s.day=today;s.used=0;s.extra=0}
  if((s.until&&now>=s.until)||(s.away&&now-s.away>=breakLength)){
    s.until=0;s.continuous=0;s.at=now;
  }
  const cap=(s.daily+s.extra)*minute;
  if(!s.away&&!s.until&&s.used<cap){
    const study=Math.max(0,Math.min(now,s.studyUntil)-Math.max(s.at,today));
    s.used=Math.min(cap,s.used+study);
    // Settle the previous interval before accepting new input. A delayed
    // timer or the first click after a pause must never bill the idle gap.
    const end=s.mapInput?Math.min(now,s.mapInput+mapIdle):now;
    if(s.mapInput&&now-s.mapInput>=breakLength)s.continuous=0;
    else s.continuous+=Math.max(0,end-s.at);
    if(s.continuous>=s.screen*minute)s.until=now+breakLength;
  }
  s.at=now;
  return s.until?'rest':s.used>=cap?'daily':'';
}
function studyDeadline(now){
  if(timeLocked()||document.hidden)return 0;
  if(pop.open){
    if(lecture||pop.classList.contains('schoolBook'))return now+minute;
    return 0;
  }
  if(scene==='chat')return now+minute;
  if(scene!=='school'||correct)return 0;
  return lastInput+minute;
}
function loadClock(){
  try{return JSON.parse(localStorage.getItem(limitKey))}catch{return null}
}
function persistClock(){
  if(localClock){
    try{localStorage.setItem(limitKey,JSON.stringify(limits));return}catch{localClock=false}
  }
  if(db)try{
    const tx=db.transaction('player','readwrite');
    tx.objectStore('player').put(limits,limitKey);tx.commit?.();
  }catch{}
}
async function initLimits(){
  const now=Date.now();
  let old=loadClock();
  try{localStorage.setItem(limitKey,JSON.stringify(old||newLimits(now)));localClock=true}catch{}
  if(!localClock&&db)old=await new Promise(resolve=>{
    const read=db.transaction('player').objectStore('player').get(limitKey);
    read.onsuccess=()=>resolve(read.result);read.onerror=()=>resolve(null);
  });
  limits={...newLimits(now),...old};
  // A closed browser may never deliver pagehide.
  if(!limits.away&&now-limits.at>5000)limits.away=limits.at;
  if(limits.away&&now-limits.away>=breakLength)limits.continuous=0;
  persistClock();
  lastInput=limits.mapInput||now;
  shield=document.createElement('dialog');
  shield.className='timeShield';
  shield.setAttribute('aria-labelledby','limitTitle');
  document.body.append(shield);
  shield.oncancel=e=>e.preventDefault();
  shield.onclick=e=>{
    if(!e.target.closest('button')){music();return}
    const action=e.target.closest('button').dataset.limit;
    if(action)parentTimeAction(action);
  };
  const input=()=>{
    if(timeLocked()||document.hidden)return;
    lastInput=Date.now();
    if(limits.mapInput&&lastInput-limits.mapInput>=mapIdle)tickLimits();
  };
  for(const event of ['pointerdown','pointermove','wheel','keydown','input'])document.addEventListener(event,input,{passive:true});
  document.addEventListener('visibilitychange',()=>tickLimits(document.hidden));
  window.addEventListener('pagehide',()=>tickLimits(true));
  window.addEventListener('pageshow',()=>tickLimits());
  window.addEventListener('storage',e=>{
    if(e.key!==limitKey||!e.newValue)return;
    limits=JSON.parse(e.newValue);
    if(!document.hidden)displayLimit(limits.until>Date.now()?'rest':limits.used>=(limits.daily+limits.extra)*minute?'daily':'');
  });
  setInterval(()=>{if(!document.hidden)tickLimits()},500);
}
function tickLimits(away=document.hidden,change){
  if(!limits)return;
  const now=Date.now();
  if(localClock)limits=loadClock()||limits;
  let mode=chargeTime(limits,now);
  if(change){
    change(limits,now);
    mode=chargeTime(limits,now);
  }
  limits.away=away?(limits.away||now):0;
  limits.studyUntil=away||mode?0:studyDeadline(now);
  if(!mode&&scene==='map'&&!pop.open){
    if(!limits.mapInput)lastInput=now;
    limits.mapInput=lastInput;
  }else limits.mapInput=0;
  persistClock();
  if(!away)displayLimit(mode);
  else restSpeaking=false;
}
function timeFields(s){
  return `<div class="timeFields">
    <label>连续看屏幕（分钟）<input name="screenLimit" type="number" inputmode="numeric" min="1" max="120" value="${s.screen}"></label>
    <label>每天学习（分钟）<input name="dailyLimit" type="number" inputmode="numeric" min="1" max="720" value="${s.daily}"></label>
    </div><p class="sub">今天已学习 ${Math.floor(s.used/minute)} 分钟，已加时 ${s.extra} 分钟。小游戏静置 1 分钟后暂停学习计时。</p>
    <p class="sub">主地图不计学习时间。无操作 30 秒后暂停看屏幕计时，满 5 分钟清零连续看屏幕时间。</p>
    <p class="sub">每次休息 5 分钟。前 2 分钟不能结束，修改设置也不会取消本次休息。每天零点重置学习额度。</p>`;
}
function readTimeFields(root){
  const screen=+root.querySelector('[name=screenLimit]').value;
  const daily=+root.querySelector('[name=dailyLimit]').value;
  return checkedTimeValues(screen,daily);
}
function checkedTimeValues(screen,daily){
  return Number.isInteger(screen)&&screen>=1&&screen<=120&&Number.isInteger(daily)&&daily>=1&&daily<=720?{screen,daily}:null;
}
const timeError='请输入整数。连续看屏幕 1–120 分钟，每天学习 1–720 分钟。';
function saveTimeFields(values){
  tickLimits(document.hidden,s=>Object.assign(s,values));
}
let timeAnswer=0;
function parentTimeAction(action){
  const now=Date.now(),rest=limitMode==='rest';
  const panel=$('#timePanel');
  if(action==='back'){panel.hidden=true;panel.innerHTML='';timeAnswer=0;return}
  if(action==='settings'||action==='extend'||action==='resume'){
    if(action==='resume'&&(!rest||limits.until-now>breakLength-protectedRest))return;
    const a=12+Math.floor(Math.random()*17),b=3+Math.floor(Math.random()*6);
    timeAnswer=a*b;
    panel.hidden=false;
    panel.innerHTML=`<label>请家长计算　${a} × ${b} = ?
      <input id="timeAnswer" type="text" inputmode="numeric" autocomplete="off" maxlength="3"></label>
      <div class="row"><button class="btn" data-limit="back">返回</button>
      <button class="btn sky" data-limit="confirm" data-task="${action}">家长确认</button></div><small role="status"></small>`;
    $('#timeAnswer').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();parentTimeAction('confirm')}};
    $('#timeAnswer').focus();
    return;
  }
  if(action==='save'){
    const values=readTimeFields(panel);
    if(!values){panel.querySelector('small').textContent=timeError;return}
    parentTimeAction('back');saveTimeFields(values);return;
  }
  if(action!=='confirm'||!timeAnswer)return;
  if(+$('#timeAnswer').value!==timeAnswer){panel.querySelector('small').textContent='请家长再算一次。';return}
  const task=panel.querySelector('[data-task]').dataset.task;
  timeAnswer=0;
  if(task==='settings'){
    panel.innerHTML=timeFields(limits)+`<div class="row"><button class="btn" data-limit="back">取消</button>
      <button class="btn sky" data-limit="save">保存时间设置</button></div><small role="status"></small>`;
    return;
  }
  parentTimeAction('back');
  tickLimits(false,(s,t)=>{
    if(task==='resume'&&s.until>t&&s.until-t<=breakLength-protectedRest){s.until=0;s.continuous=0}
    if(task==='extend'&&!s.until&&s.used>=(s.daily+s.extra)*minute)s.extra+=20;
  });
}
function displayLimit(mode){
  if(limitMode!==mode){
    limitMode=mode;timeAnswer=0;restSpeaking=false;preload.schedule();
    if(!mode){
      shield.close();shield.innerHTML='';lastInput=Date.now();
      silence();stopMusic();startBurrows();
      if(pop.open&&pop.classList.contains('wishView'))startWishBreeze();
      if(!document.hidden)board.resumeFeedback?.();
      if(!pop.open&&scene==='school'&&!correct)playQuestion(board);
      music();return;
    }
    board.pauseFeedback?.();pauseLecture();stopAction();stopMusic();stopProbe();stopWishBreeze();
    if(scene==='chat')renderChat();
    if(pop.open&&pop.classList.contains('prefs'))closePop(false);
    const rest=mode==='rest';
    shield.innerHTML=`<div class="pauseScene">${piece(45)}${ic('clock')}</div>
      <h2 id="limitTitle">${rest?'让眼睛休息一下':'今天的学习时间到啦'}</h2>
      <p>${rest?'请休息一会，看看远处的风景。':'先去放松一下吧，明天再来。'}</p>
      <b id="timeLeft"></b><p id="timeHint"></p>
      <div class="row"><button class="btn" data-limit="settings">${ic('gear')}家长设置</button>
      <button class="btn sky" data-limit="${rest?'resume':'extend'}">${rest?'家长结束休息':'家长加时 20 分钟'}</button></div>
      <div id="timePanel" hidden></div>`;
    if(!shield.open)shield.showModal();
    if(rest&&data.sound){
      restSpeaking=true;
      const done=()=>{restSpeaking=false;music()};
      speakQueue([gameTips.rest],false,{bundled:true,end:done,fail:done});
    }
  }
  if(mode==='rest'){
    const seconds=Math.max(0,Math.ceil((limits.until-Date.now())/1000));
    const wait=Math.max(0,seconds-(breakLength-protectedRest)/1000);
    $('#timeLeft').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    $('#timeHint').textContent=wait?'再休息 '+wait+' 秒，家长可提前结束。':'休息结束后会自动返回。';
    shield.querySelector('[data-limit=resume]').disabled=wait>0;
    music();
  }else if(mode==='daily'){
    $('#timeLeft').textContent='今日已学 '+Math.floor(limits.used/minute)+' 分钟';
    $('#timeHint').textContent='每次加时都需要家长确认。';
  }
}
