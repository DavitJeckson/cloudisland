
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s)),app=$('#app'),pop=$('#popup'),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const glyphs={
medal:`<g stroke-width="1.45">
  <path fill="#ff5664" stroke="#ca3051" d="M6.7 11 1.9 21l4.5-.9 2.1 3.1L12 15l3.5 8.2 2.1-3.1 4.5.9-4.8-10Z"/>
  <path stroke="#ffaba0" d="m7.1 14-2.2 4.6M16.9 14l2.2 4.6"/>
  <circle cx="12" cy="9.5" r="8.6" fill="#ffcf32" stroke="#e58010"/>
  <circle cx="12" cy="9.5" r="6.15" fill="#ffac12" stroke="#fff28b" stroke-width="1.15"/>
  <path stroke="#fffcce" d="M5.5 6.7a7.1 7.1 0 0 1 5-4.1"/>
  <path stroke="#a95209" stroke-width="2.65" d="m8.8 10 2.2 2.2 4.5-4.7"/>
  <path stroke="#fffef3" stroke-width="2.35" d="m8.8 9.35 2.2 2.2 4.5-4.7"/>
</g>`,
lock:'<rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0110 0v3M12 15v2"/>',
keyboard:'<rect x="1" y="5" width="22" height="14" rx="3"/><path d="M5 9h.1M9 9h.1M13 9h.1M17 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15.5h8"/>',
expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
shrink:'<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
sound:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5z" fill="currentColor"/><path d="M15 8q4 4 0 8m3-11q7 7 0 14"/>',
mute:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
mic:'<rect x="8.3" y="2" width="7.4" height="13" rx="3.7" fill="currentColor"/><path d="M4.5 11a7.5 7.5 0 0015 0M12 19v3m-4 0h8"/>',
book:'<path d="M12 6Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 2v14" fill="#78defb" stroke="#167bc0"/><path d="M6 9l2 .5m8 0 2-.5M6 13l2 .5m8 0 2-.5" stroke="white"/>',
gear:'<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M9 1h6l.55 3 1.65.8 3-.8 3 5-2.3 2v2l2.3 2-3 5-3-.8-1.65.8-.55 3H9l-.55-3-1.65-.8-3 .8-3-5 2.3-2v-2L.8 9l3-5 3 .8 1.65-.8z M8.3 12a3.7 3.7 0 1 0 7.4 0 3.7 3.7 0 1 0-7.4 0"/>',
star:'<path fill="#ffcd29" stroke="#eb8b11" stroke-width="1.65" d="M10.35 2.7q1.65-3 3.3 0l2.36 4.9 5.3.78q3.2.5.8 2.9l-3.95 3.85.94 5.25q.4 3.3-2.4 1.72L12 19.6l-4.7 2.5q-2.9 1.58-2.4-1.72l.94-5.25-3.95-3.85q-2.4-2.4.8-2.9l5.3-.78Z"/><path stroke="#fff49a" d="m5.5 10.65 4.2-.68 2-4.2"/>',
play:'<path d="M6 4.4Q6 2 8 3l13 8q1.5 1 0 2L8 21q-2 1-2-1.4z" stroke-width="1" fill="currentColor"/>',
clock:'<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>',
check:'<path d="m4 12 5 5L20 6" stroke-width="3"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
home:'<path d="m2 11 10-9 10 9m-18-1v11h5v-7h6v7h5V10"/>',
repeat:'<path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>',
chat:'<path d="M4 17Q2 15 2 11C2 0 22 0 22 11c0 6-7 9-13 8l-6 3z"/><path d="M7 11h.2m4.8 0h.2m4.8 0h.2" stroke-width="3"/>',
stop:'<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
ear:'<path d="M4 15v-4a8 8 0 0 1 16 0v4"/><rect x="2" y="12" width="5" height="8" rx="2" fill="currentColor"/><rect x="17" y="12" width="5" height="8" rx="2" fill="currentColor"/>',
hint:'<path d="M9 17q0-2-2.5-5a7 7 0 1 1 11 0Q15 15 15 17Zm1 4h4"/>',
save:'<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>'};
function ic(k){return `<svg class="ic i-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3" aria-hidden="true">${glyphs[k]||''}</svg>`}
function button(action,content,cls='',title=''){return `<button type="button" data-a="${esc(action)}" class="btn ${cls}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''}>${content}</button>`}
const round=(a,k,t,c='')=>button(a,ic(k),'round '+c,t);
const character=(i,cls='')=>`<img class="pal ${cls}" draggable="false" src="${img['guide'+i]}" alt="${hosts[i].name}">`;
const motionOK=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const mix=arr=>{const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function backdrop(){return `<div class="backdrop" style="background-image:url(${img['site'+sel]})"></div>`}
const defaults=()=>({unit:0,year:newYear(),unitLock:true,autoReport:true,learning:{},sound:true,music:true,musicVolume:75,auto:true,hints:true,rate:0.85,voice:'',llm:{model:aliModels.llm},tts:{},asr:{},rec:'auto'});
let data=defaults(),db=null,sel=0,scene='map',board={},correct=false,toastTimer,guideTimer,pendingMic=null,micAllowed=false;
function openDB(){return new Promise((ok,bad)=>{let r=indexedDB.open('CloudIslandClub',3);
r.onupgradeneeded=()=>{
  const database=r.result;
  if(!database.objectStoreNames.contains('player'))database.createObjectStore('player');
  if(!database.objectStoreNames.contains('teacherMessages'))database.createObjectStore('teacherMessages',{autoIncrement:true}).createIndex('session','session');
  database.createObjectStore('credentials',{keyPath:'slot'});
};
r.onerror=()=>bad(r.error);r.onsuccess=()=>{db=r.result;db.onversionchange=()=>{db.close();db=null};const g=db.transaction('player').objectStore('player').get('v1');g.onsuccess=()=>ok(g.result);g.onerror=()=>bad(g.error)}})}
function save(){
  if(!db)return;
  try{
    const tr=db.transaction('player','readwrite');
    tr.onabort=()=>toast('保存失败，请检查浏览器空间。');
    tr.objectStore('player').put(data,'v1');
    // Start committing before a rapid reload can abort a pending transaction.
    tr.commit?.();
  }catch(e){toast('当前无法存档，请检查浏览器权限。')}
}
document.addEventListener('visibilitychange',()=>{save();if(scene==='map')syncTowerClock();if(document.hidden){board.pauseFeedback?.();pauseLecture();stopSong();stopBurrows();silence();cancelMic();stopMusic()}else{if(!timeLocked())board.resumeFeedback?.();startBurrows();music()}});
window.addEventListener('pagehide',()=>{board.pauseFeedback?.();pauseLecture();stopSong();stopBurrows();save();cancelMic();silence();stopMusic()});
window.addEventListener('pageshow',e=>{if(e.persisted&&!document.hidden&&!timeLocked()){board.resumeFeedback?.();startBurrows()}});
pop.addEventListener('close',()=>{if(!burrowTimer)startBurrows()});
function toast(v){let el=$('#toasts');if(!el)return;if(pop.open){pop.append(el)}else document.body.append(el);el.textContent=v;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3400)}
function modal(content,cls=''){
  stopWishBreeze();stopAction();
  if($('#toasts'))document.body.append($('#toasts'));
  pop.className=cls;pop.innerHTML=content;if(!pop.open)pop.showModal();pop.scrollTop=0;
  syncMusic();preload.schedule();
}
function closePop(resumeMusic=true){stopWishBreeze();const leave=lecture?.onReady;if(lecture){stopLecture();lecture=null}stopProbe();pendingMic=null;silence();let t=$('#toasts');if(t)document.body.append(t);pop.close();pop.innerHTML='';preload.schedule();if(leave)return map();if(resumeMusic&&wantsMusic())music();else stopMusic()}
pop.addEventListener('cancel',e=>{e.preventDefault();if(lecture&&!$('.scriptPage').hidden)return lectureAction('script');closePop()});
pop.addEventListener('click',e=>{if(e.target===pop){let r=pop.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePop()}});
function stopAction(){
  stopSong();stopBurrows();clearTimeout(guideTimer);cancelMic();silence();abortChat();
  if(scene==='school'&&board.practising){
    clearTimeout(board.practiceTimer);board.practising=false;
    renderSchoolGame();$('#schoolFeedback').textContent='';
  }
}
function enter(name){
  if(scene==='school'){clearTimeout(board.rewardTimer);board.rewarding=false;board.pauseFeedback=board.resumeFeedback=null}
  stopIsland();
  stopAction();
  if(pop.open)closePop(false);
  scene=name;sel=data.unit;stopMusic();save();preload.schedule();
}
const stars=()=>schoolUnits.reduce((s,u)=>s+data.year[u.id].stars,0);
const starLine=n=>`<div class="starline">${[1,2,3].map(i=>`<span class="${n<i?'dim':''}">${ic('star')}</span>`).join('')}</div>`;
function soundBtns(){return round('sound',data.sound?'sound':'mute',data.sound?'关闭声音':'开启声音','speaker')+round('setup','gear','设置','gear')}
let confettiTimer=0;
function confetti(){clearTimeout(confettiTimer);let fx=$('#fx');fx.innerHTML=Array.from({length:45},(_,i)=>`<i style="left:${Math.random()*100}%;--d:${Math.random()*.7}s;--x:${Math.random()*180-90}px;background:${['#ffbc23','#ff597f','#47dcbd','#a490f5','#fff288'][i%5]}"></i>`).join('');confettiTimer=setTimeout(()=>fx.replaceChildren(),3000)}
function act(a){
if(timeLocked())return;
let [k,i,j]=a.split(':');if(i!=null)i=+i;if(j!=null)j=+j;
if(k==='wideHint')return toggleScreen();
if(scene==='school'&&(board.rewarding||board.practising)&&k!=='map')return;
if(k==='chat')return openChat();
if(lecture)return lectureAction(k,i);
if(['select','schoolStudy','schoolWord','schoolExtra','schoolLine','album'].includes(k)&&!allowUnit(i??data.unit))return;
switch(k){
case 'wishTree':return showWishTree();
case 'wishWrite':case 'wishPick':case 'wishSave':case 'wishParent':case 'wishGrant':return wishAction(k,i);
case 'select':if(i===data.unit)return beginSchool();selectUnit(i);chime('pick');return;
case 'begin':return beginSchool();
case 'map':return map();
case 'stickers':return stickerBook();
case 'album':return notebook(i??data.unit);
case 'festivals':return revisionMenu();
case 'revision':return beginRevision(i);
case 'advanceUnit':if(data.unit+1<schoolUnits.length){if(!allowUnit(data.unit+1))return;revision=-1;data.unit++;return beginSchool()}return map();
case 'schoolStudy':closePop(false);revision=-1;data.unit=i;return beginSchool(j);
case 'schoolWord':return say(unitAt(i).parts.flatMap(p=>p.words)[j][0],false,hosts[i].role);
case 'schoolExtra':return say(unitAt(i).extra[j][0],false,hosts[i].role);
case 'schoolLine':{
  for(const p of unitAt(i).parts){
    if(j<p.lines.length)return say(p.lines[j][0],false,lineRole(p,j,i));
    j-=p.lines.length;
  }
  return;
}
case 'review':return reviewSchool();
case 'sample':return say(unitAt().title);
case 'mapScreen':return toggleScreen();
case 'setup':return settings();
case 'sound':
  stopSong();
  data.sound=!data.sound;save();preload.schedule();
  if(!data.sound){silence();stopMusic();}else{music();chime('pick')}
  if(scene==='school'&&!correct&&['read','hunt','trail','mole','place'].includes(board.game.type)){
    renderSchoolGame();playQuestion(board);
  }
  $$('[data-a=sound]').forEach(el=>{el.innerHTML=ic(data.sound?'sound':'mute');el.title=data.sound?'关闭声音':'开启声音';el.setAttribute('aria-label',el.title)});return;
case 'close':return closePop();
case 'allow':{const f=pendingMic;micAllowed=true;closePop();return f?.()}
case 'listen':return listen();
case 'readback':return replayBlob();
case 'record':return recordOnly();
default:if(pop.open)return setupAction(k,i);if(scene==='chat')return chatAction(k,i);if(scene==='school')return schoolAction(k,i);
}}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-a]');
  if((!b&&scene!=='map')||b?.disabled)return;
  unlockAudio();
  if(b)act(b.dataset.a);
  music();
});
document.addEventListener('keydown',e=>{
  if(timeLocked())return;
  if(!e.repeat&&scene==='map')music();
  if(pop.open||e.target.closest('input,select,textarea'))return;if(e.key==='Escape'){if(scene==='chat')leaveTeacher();else if(scene!=='map')map()}if(e.key.toLowerCase()==='v'&&!e.repeat&&$('#listen')&&!$('#listen').disabled){e.preventDefault();unlockAudio();listen()}});
function migrate(saved){
  if(!saved)return defaults();
  const state={...defaults(),...saved};
  if(!Number.isInteger(state.musicVolume)||state.musicVolume<0||state.musicVolume>100)state.musicVolume=75;
  state.unitLock=saved.unitLock!==false;
  state.autoReport=saved.autoReport!==false;
  if(!saved.learning||typeof saved.learning!=='object')state.learning={};
  const old=Number.isInteger(saved.book);
  if(old)state.unit=saved.book===2?0:saved.book*6+saved.unit;
  if(!schoolUnits[state.unit])state.unit=0;
  // Legacy six-course records stay untouched in IndexedDB and never count toward the year.
  delete state.book;delete state.selected;delete state.aliArea;
  if(!Object.hasOwn(aiServices,state.aiService))state.aiService='cn';
  state.year=newYear();
  if(saved.year)for(const u of allCourses){
    if(!saved.year[u.id])continue;
    try{
      const year={...state.year,[u.id]:saved.year[u.id]};
      state.year[u.id]=readProgress({app:'CloudIsland-v1',year})[u.id];
    }catch{/* One unreadable unit must not reset the others. */}
  }
  return state;
}
async function init(){
  syncScreen();
  app.insertAdjacentHTML('afterend',wideHint());
  try{data=migrate(await openDB());aiService=Object.hasOwn(aiServices,data.aiService)?data.aiService:'cn'}catch(e){db=null}
  await restoreCredentials();
  await initLimits();
  map();
  tickLimits();
}
