// The play is a full-screen modal, so returning from a review restores the untouched puzzle.
let lecture=null,lectureTimer=0;
function teach(part,caption,onReady=null){
  const rows=[...part.words,...part.lines];
  lecture={part,rows,onReady,required:!!onReady,phase:0,index:0,playing:false,p:unitAt().parts.indexOf(part)};
  const mark=onReady&&yearProgress().marks[lecture.p];
  if(mark)[lecture.phase,lecture.index]=mark;
  modal(`<div class="film set${sel}">
    <div class="setPainting" style="background-image:url(${img['site'+sel]})"></div>
    <div class="setAir" aria-hidden="true">${airForSet(sel)}</div>
    <header>${button('teachExit',onReady?ic('home')+'回地图':ic('close')+'返回练习','hud')}
      <div class="filmTitle"><small>${esc(caption)}</small><b>${esc(part.title)}</b></div>
      <nav>${button('script',ic('book')+'看台词','hud')}${button('chat',ic('chat')+'问老师','hud pink')}</nav></header>
    <div id="filmCast">
      <div class="performer guideActor">${character(sel)}<b>${hosts[sel].name}老师 · ${hosts[sel].role}</b></div>
      <div id="actionArt" aria-hidden="true"></div>
      <div class="performer pupilActor"><img class="sunnyYear" id="filmKid" src="${img.sun0}" alt="Sunny"><b>小太阳 · Sunny</b></div>
    </div>
    <div id="filmCaption" aria-live="polite"></div>
    <footer class="paper">
      <div class="actBar">${['老师讲解','第一遍 · 仔细听','第二遍 · 跟着读','去闯关'].map((s,i)=>`<button type="button" data-a="phase:${i}" id="phase${i}">${s}</button>`).join('')}</div>
      <div class="filmTools">
        <div id="reel"></div>
        <div id="teacherBtns"></div>
      </div>
    </footer>
    <section class="scriptPage paper" hidden>
      <div class="modalTitle"><h2>${esc(part.title)} · 台词本</h2>${button('script','回到动画','sky')}</div>
      <p>${esc(part.note)}</p>
      ${rows.map(([en,zh],i)=>button('teachHear:'+i,ic('sound')+'<b>'+esc(en)+'</b><span>'+esc(zh)+'</span>','scriptRow')).join('')}
    </section>
  </div>${wideHint()}`,'cinema');
  if(data.auto&&(data.sound||lecture.required)&&lecture.phase!==3)playLecture();
  else drawLecture();
}
function drawLecture(){
  const t=lecture,{phase,index,playing,part,rows}=t;
  const done=phase===3,wordCount=part.words.length;
  for(let j=0;j<4;j++){
    const el=$('#phase'+j);
    el.disabled=t.required&&!done&&j>=phase;
    el.classList.toggle('done',j<phase);
    el.classList.toggle('now',j===phase);
  }
  const [en,zh]=rows[index];
  const [speaker,pose,art]=playMoment(part,phase,index-wordCount,rows[index]);
  const key=phase+'-'+index;
  if(key!==t.shot){
    // A bookmark points to the current cue, never the next one. Only finishing
    // both passes unlocks the section, even if the pupil replays it immediately.
    if(t.required){
      const record=yearProgress();
      if(done){
        record.seen|=1<<t.p;
        record.marks[t.p]=null;
        t.required=false;
      }else record.marks[t.p]=[phase,index];
      save();
    }
    $('.film').classList.remove('paused');
    t.shot=key;preload.schedule();
    $('#filmCast').className=speaker;
    $('#filmKid').src=img['sun'+pose];
    $('#actionArt').innerHTML=art;
    const caption=$('#filmCaption');
    caption.className=speaker+(phase===0?' explanation':en.length>30?' longLine':'');
    caption.innerHTML=`<div>${phase===0?esc(part.note):done?'准备好了吗？':`<b>${esc(en)}</b><small>${esc(zh)}</small>`}</div>
      ${data.sound&&!done?round('teachReplay','sound','重听这句','mini'):''}`;
  }
  $('#reel').innerHTML=done||phase===0?'<b class="selfTip">无麦可自主练习 3 次，再点「我读完了」</b>':
    `<b>${index<wordCount?'认词':'读句子'}　${index+1} / ${rows.length}</b><div>${rows.map((_,i)=>'<i class="'+(i<=index?'filled':'')+'"></i>').join('')}</div>`;
  const label=done?(t.onReady?'开始闯关':'返回练习'):phase===0?'读第一遍':index<rows.length-1?'下一句':phase===1?'读第二遍':'读完了';
  const controls=(t.required?'<span class="firstLesson">首次学习，请看完讲解</span>':
      !done?button('teachSkip','跳过讲解','skipCue'):'')+
    (phase&&!done?button('teachBack','上一句','backCue'):'')+
    (data.sound||t.required?button('teachPlay',ic(playing?'stop':'play')+
      (playing?'暂停':done?'再听一遍':data.sound?'自动播放':'播放动画'),'sky'):'')+
    (t.required||playing&&!phase?'':button('teachMove',label,'primary'));
  if(t.controls!==controls){$('#teacherBtns').innerHTML=controls;t.controls=controls}
}
function stopLecture(){
  clearTimeout(lectureTimer);silence();
  if(lecture)lecture.playing=false;
}
function pauseLecture(){
  if(!lecture)return;
  stopLecture();drawLecture();
  $('.film').classList.add('paused');
}
function nextCue(t){
  if(t.phase&&t.index+1<t.rows.length)t.index++;
  else {t.index=0;t.phase++}
}
// A muted or unavailable track still presents each caption for reading time.
// Use the lecture timer so pause, leaving the page and rest breaks stop it too.
function playCaption(t,single){
  const words=t.rows[t.index][0].trim().split(/\s+/).length;
  const duration=t.phase?Math.max(2000,words*420+950)+(t.phase===2?850:0):
    Math.max(4000,t.part.note.length*240);
  const beats=t.phase?1:3;
  let beat=0;
  function step(){
    if(lecture!==t||!t.playing)return;
    if(++beat<beats){
      narrateScene(t,beat/beats);
      lectureTimer=setTimeout(step,duration/beats);
      return;
    }
    if(!single)nextCue(t);
    if(!single&&t.phase<3)return playLecture();
    t.playing=false;drawLecture();
  }
  drawLecture();
  lectureTimer=setTimeout(step,duration/beats);
}
function playLecture(single=false){
  const t=lecture;
  if(!t||(!data.sound&&!t.required))return;
  if(t.phase===3){t.phase=0;t.index=0}
  t.shot='';t.beat=0;
  $('.film').classList.remove('paused');
  t.playing=true;
  if(!data.sound)return playCaption(t,single);
  const first=t.index;
  const lines=t.phase?t.rows.slice(first).map(r=>r[0]):[t.part.note];
  function fail(){
    if(t!==lecture||!t.playing)return;
    if(!t.required){pauseLecture();toast('声音暂时没有播完。可以看动画，点下一句跟读。');return}
    clearTimeout(lectureTimer);silence();
    if(!t.warned){toast('这句暂时没有声音，请跟着字幕看。');t.warned=true}
    playCaption(t,single);
  }
  speakQueue(single?lines.slice(0,1):lines,false,{
    role:i=>t.phase?rowRole(t,first+i):hosts[sel].role,
    bundled:!data.voice||data.voice==='builtin',
    progress:t.phase===0?fraction=>narrateScene(t,fraction):null,
    gap:t.phase===2?1050:300,
    start(i){
      clearTimeout(lectureTimer);
      lectureTimer=setTimeout(fail,t.phase?20000:32000);
      t.index=first+i;drawLecture();
    },
    fail,
    end(){
      if(t!==lecture)return;
      clearTimeout(lectureTimer);
      if(!single)nextCue(t);
      if(!single&&t.phase<3)playLecture();
      else {t.playing=false;drawLecture()}
    }
  });
}
function lectureAction(k,i){
  const t=lecture;
  if(t.required&&(k==='teachSkip'||k==='teachMove'||k==='phase'&&i>=t.phase))return;
  if(k==='teachSkip'||(k==='phase'&&i===3)){
    stopLecture();lecture=null;closePop();t.onReady?.();return;
  }
  if(k==='phase'){
    stopLecture();t.phase=i;t.index=0;t.shot='';
    if(data.auto&&(data.sound||t.required))playLecture();else drawLecture();
    return;
  }
  if(k==='teachExit')return closePop();
  if(k==='script'){
    const page=$('.scriptPage');
    $$('.film header, .film footer, #filmCaption').forEach(el=>el.inert=page.hidden);
    if(page.hidden){
      t.resume=t.playing;
      if(t.resume)pauseLecture();
      page.hidden=false;page.scrollTop=0;
      $('.scriptPage button')?.focus?.();
    }else{
      silence();page.hidden=true;
      $('.film header [data-a=script]')?.focus?.();
      if(t.resume)playLecture();
    }
    return;
  }
  if(k==='teachHear'){
    if(!data.sound)return toast('声音已关，可以看文字跟读。');
    return say(t.rows[i][0],false,rowRole(t,i));
  }
  if(k==='teachReplay'){const once=!t.playing;stopLecture();t.shot='';return playLecture(once)}
  if(k==='teachPlay')return t.playing?pauseLecture():playLecture();
  if(k==='teachBack'){
    stopLecture();
    if(t.index)t.index--;
    else if(t.phase){t.phase--;t.index=t.phase?t.rows.length-1:0}
    drawLecture();return;
  }
  if(k!=='teachMove')return;
  const resume=t.playing;
  stopLecture();
  if(t.phase<3){
    nextCue(t);
    if(resume&&t.phase<3)return playLecture();
    drawLecture();return;
  }
  lecture=null;closePop();t.onReady?.();
}
