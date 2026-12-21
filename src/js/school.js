const schoolGames={
  mole:['听音打地鼠','听一听，打中它三次！'],
  match:['词义连线','把英语和图或中文配对。'],
  hunt:['听音寻宝','听一听，点宝物。'],
  build:['拼句小火车','听句子，按顺序点词块。'],
  reply:['接住对话','听问题，选一句回答。'],
  count:['数数侦探','点着数，再选数字。'],
  trail:['听音接力','听一组，按顺序点卡片。'],
  place:['方位捉迷藏','听位置，选对图。'],
  read:['听音认词','听读音，找单词。'],
  quiz:['情境挑战','听线索，选一句。'],
  song:['拍手歌谣','跟着亮点拍手唱。'],
  speak:['轮到你说','听示范，再自己说。']
};
// One permanent sticker per completed lesson. Derive ownership from the
// existing progress so that imports and replays never duplicate rewards.
const stickerPieces=[
  [80,44,102,79],[0,3,4,90],[16,17,7,2],[47,134,82,46],
  [8,12,14,11],[18,20,23,84],[67,64,69,94],[48,55,50,71],
  [53,87,89,19],[26,60,24,88],[28,31,25,27],[30,37,41,42]
];
// The sprite is independent of each WebP request and uses the same piece IDs.
function restoreCard(event){
  const el=event.target;
  if(!el.matches?.('.schoolBook img.piece, img.piece.cardArt'))return;
  const id=Number(el.dataset.piece);
  if(!Number.isInteger(id)||id<0||id>=propsByName.length)return;
  const tile=document.createElement('span');
  tile.className=el.className+' sheetPiece';
  tile.style.backgroundImage='url("'+img.cards+'")';
  tile.style.backgroundPosition=(id%12*100/11)+'% '+(Math.floor(id/12)*100/11)+'%';
  tile.setAttribute('aria-hidden','true');
  el.replaceWith(tile);
}
pop.addEventListener('error',restoreCard,true);
app.addEventListener('error',restoreCard,true);
function stickerBook(){
  let count=0;
  const pages=schoolUnits.map((unit,i)=>{
    const cards=unit.parts.map((part,j)=>{
      const earned=donePart(unit,data.year[unit.id],j);
      if(earned)count++;
      return button('schoolStudy:'+i+':'+j,
        (earned?piece(stickerPieces[i][j]):ic(unitLocked(i)?'lock':'star'))+'<span>'+esc(part.title)+'</span>',
        'sticker '+(earned?'collected':'waiting'),part.title+(earned?'，已收集，重新练习':'，去收集'));
    });
    return '<h3>'+(i+1)+' · '+unit.place+'</h3><div class="stickerRow">'+cards.join('')+'</div>';
  });
  modal('<div class="modalTitle"><h2>'+ic('star')+'云朵贴纸簿 '+count+' / 48</h2>'+round('close','close','关闭')+
    '</div><div class="row">'+button('album',ic('book')+'学习册','sky')+'<b>每学完一小节，收集一张贴纸</b></div>'+pages.join(''),'schoolBook');
}
function notebook(index){
  if(!allowUnit(index))return;
  const u=unitAt(index),r=data.year[u.id];
  let n=0,line=0;
  modal(`<div class="modalTitle"><h2>${ic('book')}一年级 · 学习册</h2>${button('stickers',ic('star')+'贴纸簿','hud')}${round('close','close','关闭')}</div>
    <div class="tabs unitTabs">${schoolUnits.map((_,i)=>button('album:'+i,(unitLocked(i)?ic('lock'):'')+bookLabel(i),index===i?'active':'')).join('')}</div>
    <div class="row"><b>${u.place} · ${esc(u.title)}</b>${starLine(r.stars)}<small>${r.pos} / ${u.steps.length} 关</small></div>
    <div class="chapterList">${u.parts.map((p,j)=>button('schoolStudy:'+index+':'+j,
      (donePart(u,r,j)?piece(stickerPieces[index][j],'cardArt'):'' )+(j+1)+' '+p.title+'<small>'+r.counts[j]+' / '+p.games.length+'</small>','chapterBtn')).join('')}</div>
    ${u.parts.map((p,j)=>`<h3>${j+1}　${p.title}</h3><div class="wordShelf">${p.words.map(([en,zh,icon])=>
      button('schoolWord:'+index+':'+n++,`<em>${objectCard(en,icon)||ic('sound')}</em><span>${esc(en)}<small>${zh}</small></span>`,'vocabBtn')).join('')}</div>
      <details class="lessonNotes"><summary>听例句 · 共 ${p.lines.length} 句</summary>
        <p>${esc(p.note)}</p>${p.lines.map(([en,zh])=>button('schoolLine:'+index+':'+line++,ic('sound')+'<b>'+esc(en)+'</b><span>'+esc(zh)+'</span>','scriptRow')).join('')}
      </details>`).join('')}
    ${u.extra.length?'<details class="lessonNotes"><summary>拓展试听</summary>'+u.extra.map(([en,zh],i)=>button('schoolExtra:'+index+':'+i,ic('sound')+'<b>'+esc(en)+'</b><span>'+esc(zh)+'</span>','scriptRow')).join('')+'</details>':''}
    <div class="row"><small>点词卡或例句试听 · 每单元三颗星</small>${button('schoolStudy:'+index,r.pos===u.steps.length?'再玩一次':r.seen?'继续学习':'开始学习','primary')}</div>`,'schoolBook');
}
function reviewSchool(){studyHelp('review');teach(board.reviewPart??board.part,schoolCaption())}
function answerRole(game){
  return ['quiz','reply','speak'].includes(game.type)?'Sunny':hosts[sel].role;
}
function promptRole(b){
  return b.prompt?hosts[sel].role:answerRole(b.game);
}
// Relay clips are already in the offline vocabulary pack. A new group starts
// only after the pupil has picked every card in the current one.
function relayGroup(b){
  const n=b.picked.length;
  b.groupStart=n;
  const size=n===0?2:3;
  b.lines=b.order.slice(n,n+size).map(id=>b.part.words[id][0]);
  b.prompt=b.lines[0];
}
function playExercise(b,slow=false){
  if(!data.sound)return say(b.prompt||b.model);
  const relay=b.game.type==='trail';
  const targets=relay?'.catchLine i':'.trainSlots i';
  const mark=i=>{
    $$(targets).forEach((el,j)=>el.classList.toggle('listening',i===j));
    if(!relay)$$('.schoolChoices [data-a^="pick:"]').forEach(el=>{
      el.classList.toggle('listening',+el.dataset.a.split(':')[1]===i);
    });
  };
  const first=b.picked.length,offset=first-b.groupStart;
  speakQueue(relay?b.lines.slice(offset):[b.model],slow,{
    bundled:true,role:hosts[sel].role,gap:relay?380:100,
    start(i){mark(relay?first+i:0)},
    progress(f){if(!relay)mark(Math.min(b.tiles.length-1,Math.floor(f*b.tiles.length)))},
    end(){mark(-1)}
  });
}
function startExercise(b){
  const key=b.game.check?'challenge':b.game.type;
  const counts=data.tutorials??={};
  const played=counts[key]||0;
  if(!data.sound||played>=3)return playQuestion(b);
  const next=()=>{if(board===b&&!correct&&scene==='school'&&!pop.open)playQuestion(b)};
  speakQueue([gameTips[key]],false,{bundled:true,fail:next,end:next,playing(){
    if(counts[key]!==played+1){counts[key]=played+1;save()}
  }});
}
function playQuestion(b){
  if(timeLocked()||document.hidden||b.rewarding)return;
  if(['build','trail'].includes(b.game.type)){
    if(data.auto&&data.sound){
      clearTimeout(guideTimer);
      guideTimer=setTimeout(()=>{if(board===b&&!correct&&!pop.open)playExercise(b)},230);
    }
    return;
  }
  autoSpeak(b.lines,i=>b.lines[i]===b.model?promptRole(b):hosts[sel].role);
}
function schoolView(){
  if(revision<0&&!allowUnit(data.unit))return map();
  enter('school');
  const u=unitAt(),r=yearProgress();
  const step=u.steps.find(x=>x.p===run.p&&x.g===run.g),{part,p,g,game}=step;
  const [name,guide]=game.check?['单元挑战','说一说，或点选答案。']:schoolGames[game.type];
  const instruction=(!data.sound&&['read','hunt','mole','place','trail','build','reply','quiz'].includes(game.type)
    ?'看提示，点答案。':guide)+((game.check||game.type==='reply')&&!matchMedia('(pointer:coarse)').matches?'<br>按 V 也能说。':'');
  correct=false;
  board={...step,targets:[],picked:[],current:-1,lines:[]};
  initSchoolGame();
  app.innerHTML=backdrop()+`<section class="schoolStage">
    <header>${button('map',ic('home')+'回地图','hud')}
      <div class="schoolTrail"><b>${schoolCaption()}${revision<0?' · '+u.place:''}</b>
      <span class="here">${revision<0?'第 '+(p+1)+' / '+u.parts.length+' 段 · ':''}${part.title}</span></div>
      <nav>${button('chat',ic('chat')+'问老师','hud pink')}${button('review',ic('book')+'回看讲解','hud')}${round('sound',data.sound?'sound':'mute',data.sound?'关闭声音':'开启声音','speaker')}</nav>
    </header>
    <div class="schoolPlay">
      <aside><div class="schoolTip"><b>${revision<0?part.title:name}</b><div>${instruction}</div></div>
        <div class="actor">${character(sel,'bob')}<span>${hosts[sel].name} · ${hosts[sel].role}</span><div id="trophy"></div></div></aside>
      <section class="schoolCard paper">
        <div class="schoolHeading"><b>${ic(game.type==='speak'?'mic':game.type==='hunt'?'ear':'star')}${name}</b>
          <div class="steps">${part.games.map((_,i)=>`<i class="${i<g?'done':i===g?'now':''}"></i>`).join('')}</div>
          <small>第 ${g+1} / ${part.games.length} 关</small></div>
        <div id="activity"></div>
        <div id="schoolFeedback" role="status"></div>
      </section>
    </div></section>`;
  renderSchoolGame();
  if(!(r.seen&(1<<p)))teach(part,schoolCaption(),()=>startExercise(board));
  else startExercise(board);
}
const numberWords=['one','two','three','four','five','six','seven','eight','nine','ten'];
const countChoices=total=>total<=5?numberWords.slice(0,5):numberWords.slice(5);
function initSchoolGame(){
  const b=board,{game:t,part:{lines,words}}=b;
  const ids=t.words||Array.from({length:b.part.base},(_,i)=>i);
  if(t.type==='song'){b.verse=0;b.claps=0;return}
  if(t.type==='mole'){b.hits=0;b.still=!motionOK}
  b.cards=mix(ids);
  b.order=mix(ids);
  b.model=lines[t.line]?.[0];
  b.prompt=lines[t.ask]?.[0];
  if(t.type==='speak'||t.type==='reply')b.targets=[b.model,...(t.alts||[])];
  if(t.choices){
    b.choice=t.line;
    b.targets=t.choices.map(([id])=>lines[id][0]);
  }
  if(t.type==='reply')b.options=mix([b.model,...t.wrong]);
  if(t.type==='build'){
    b.tiles=t.tiles;
    b.cards=mix(b.tiles.map((_,i)=>i));
  }
  if(t.type==='count'){
    b.options=mix(countChoices(t.total));
    b.model=numberWords[t.total-1];
  }
  if(t.type==='trail'){b.order=t.order;return relayGroup(b)}
  if(t.type==='hunt'||t.type==='mole')b.prompt=words[b.order[0]][0];
  if(t.type==='place')b.prompt=lines[b.order[0]][0];
  if(t.type==='read'||t.type==='quiz'){
    b.rounds=t.type==='quiz'?(t.check?mix(t.rounds):[...t.rounds]):mix(ids).map(id=>
      [words[id][1],id,...mix(ids.filter(i=>i!==id)).slice(0,2)]);
    b.total=b.rounds.length;
  }
  if(b.rounds||t.turns)return prepareTurn(b);
  b.lines=[t.clue,b.prompt||b.model].filter(Boolean);
}
// Work on a per-game queue. Missed items return once at the end, without changing
// the source lesson, progress on the island, or the state saved during a review.
function prepareTurn(b){
  if(b.game.rounds)preload.schedule();
  const {part:{lines,words},game:t}=b;
  b.turn=b.picked.length;b.hintTarget=null;
  b.reveal=false;
  b.missed=false;b.attempts=0;
  if(t.turns){
    const turn=t.turns[b.turn];
    [b.ask,b.choice]=Array.isArray(turn)?turn:[undefined,turn];
    b.model=lines[b.choice][0];
    b.targets=[b.model];
    b.prompt=lines[b.ask]?.[0];
    b.lines=[b.prompt||b.model];
  }else{
    const reading=t.type==='read',rows=reading?words:t.rows||lines;
    const [clue,id,x,y,ask,voice]=b.rounds[b.turn];
    b.clue=clue;
    b.ask=ask;
    b.model=rows[id][0];
    b.options=mix([id,x,y]).map(i=>rows[i][0]);
    b.prompt=reading?b.model:rows[ask]?.[0];
    if(t.check){
      b.reviewPart=unitAt().parts[rows[id][2]];
      b.targets=[b.model];
    }
    b.voice=voice;
    b.lines=[voice,b.prompt].filter(Boolean);
  }
}
const praiseWords=[['Super!','太棒啦！'],['Great!','真厉害！'],['Good!','做得好！']];
let praiseIndex=0;
// One queue owns the whole feedback interval. A question never speaks the previous answer.
function praise(b,after,answer){
  const [en,zh]=praiseWords[praiseIndex++%praiseWords.length];
  const {game:t}=b,teacher=hosts[sel].role;
  const lines=[en],roles=[teacher];
  if(answer){
    if(t.type==='quiz'){
      $('#activity').innerHTML=`<div class="answerRecap">
        <div>${cueArt(b.clue)}</div><span>可以说</span><strong>${esc(answer)}</strong></div>`;
      if(data.auto){lines.push(b.voice,'可以说');roles.push(teacher,teacher)}
    }
    if(t.type==='build'){lines.push(b.tiles.at(-1));roles.push(teacher)}
    if(data.auto){
      lines.push(answer);
      roles.push(t.type==='song'?lineRole(b.part,t.lyrics.at(-1)):answerRole(t));
    }
  }
  cancelMic();silence();stopBurrows();
  b.rewarding=true;
  const panel=$('#schoolFeedback');
  panel.innerHTML=ic('star')+en+'　'+zh;panel.classList.add('praising');
  const paused=$$('#activity button:not(:disabled)');
  paused.forEach(el=>el.disabled=true);
  const start=performance.now();
  function finish(){
    if(!b.rewarding)return;
    clearTimeout(b.rewardTimer);
    b.rewarding=false;b.pauseFeedback=b.resumeFeedback=null;
    if(board!==b||scene!=='school')return;
    paused.forEach(el=>el.disabled=false);
    panel.classList.remove('praising');panel.textContent='';
    after?.();
  }
  const done=()=>{
    clearTimeout(b.rewardTimer);
    b.rewardTimer=setTimeout(finish,Math.max(lines.length>1?320:120,850-(performance.now()-start)));
  };
  if(!data.sound)return done();
  // Only stalled playback needs a timeout. Long clips at the slow rate keep it alive.
  function watch(){
    clearTimeout(b.rewardTimer);
    b.rewardTimer=setTimeout(()=>{
      if(board!==b||!b.rewarding)return;
      silence();done();
    },5000);
  }
  // A break or a hidden tab interrupts audio. Resume at the interrupted clip,
  // without silently advancing the question or awarding the answer twice.
  let current=0;
  function play(){
    b.resumeFeedback=null;
    const offset=current;
    speakQueue(lines.slice(offset),false,{bundled:true,role:i=>roles[offset+i],gap:160,
      start(i){current=offset+i;watch()},progress:watch,end:done,optional:true});
  }
  b.pauseFeedback=()=>{
    clearTimeout(b.rewardTimer);
    b.resumeFeedback=play;
  };
  play();
}
function finishTurn(answer){
  const b=board,t=b.game;
  if(!t.turns&&!b.rounds)return schoolWin(answer);
  b.picked.push(answer);
  if(b.picked.length===(t.turns||b.rounds).length)return schoolWin(answer);
  praise(b,()=>{
    prepareTurn(b);
    renderSchoolGame();
    playQuestion(b);
  },t.type==='quiz'?answer:null);
}
// These activities update only the board. The modal pauses sound without replacing the board.
function schoolPrompt(en,zh=''){
  return `<div class="schoolPrompt">${round('schoolHear','sound','重听','demo')}<div>${esc(en)}${zh?'<small>'+esc(zh)+'</small>':''}</div></div>`;
}
function drawPairs(b){
  const words=b.part.words, height=b.cards.length*100;
  function column(left){
    return (left?b.cards:b.order).map(id=>{
      const [en,zh,icon]=words[id],done=b.picked.includes(id);
      return `<button data-a="${left?'left':'right'}:${id}" class="${b.side===(left?'left':'right')&&b.current===id?'lit':''}" ${done?'disabled':''}>
        ${left?ic('sound')+esc(en):'<em>'+objectCard(en,icon)+'</em>'+zh}</button>`;
    }).join('');
  }
  return `<div class="pairField"><div>${column(true)}</div>
    <svg viewBox="0 0 100 ${height}" preserveAspectRatio="none" aria-hidden="true">
    ${b.picked.map((id,j)=>`<line x1="0" x2="100" y1="${b.cards.indexOf(id)*100+50}" y2="${b.order.indexOf(id)*100+50}"
      stroke="${['#1bad93','#499cec','#ff9e3c','#926ada','#f26490','#15b3cd'][j]}" vector-effect="non-scaling-stroke" stroke-width="5"/>`).join('')}</svg>
    <div>${column(false)}</div></div>`;
}
function drawCollection(b){
  const type=b.game.type,hit=b.picked.length,placing=type==='place',list=type==='trail';
  const [,zh]=b.part.words[b.order[hit]];
  const show=!data.auto||!data.sound||b.reveal||placing;
  const question=!show?'听听看':list?b.lines.slice(hit-b.groupStart).join(' → '):b.prompt;
  return schoolPrompt(question)+
    `<div class="catchLine">${b.order.map((id,j)=>`<i>${j<hit?placing?ic('check'):objectCard(b.part.words[id][0],b.part.words[id][2]):j+1}</i>`).join('')}</div>
     <div class="catchCards">${b.cards.map(id=>{
       const [en,label,icon]=b.part.words[id];
       return `<button data-a="pick:${id}" ${!placing&&b.picked.includes(id)?'disabled':''}>
         ${placing?'<span class="positionPic">'+locationScene(b.game.ref??0,b.game.moving??1,en)+'</span>':'<em>'+objectCard(en,icon)+'</em>'}<span>${label}</span></button>`;
     }).join('')}</div>
     <div class="schoolTools">${button('schoolSlow',ic('ear')+'慢速','link')}
       ${button('showClue',b.reveal?(list?'再听一次':'找一找「'+zh+'」'):'看提示','link')}</div>`;
}
function voiceControls(){
  const ready=board.attempts>=3;
  return `<div class="voiceDock">${round('record','ear','只录音并回听','listenBack').replace('<button','<button id="recordAlt"')}
    ${button('listen',ic('mic')+'点我说','sky speak').replace('<button','<button id="listen"')}
    ${button('soloRead','自主练习','soloRead link','无麦克风时，自己读一遍')}
    <button type="button" data-a="self" class="btn self${ready?' encourage':''}" ${ready?'':'disabled'}>我读完了${ready?'':' '+(board.attempts||0)+'/3'}</button></div>`;
}
function schoolMic(){
  return `<div class="micbar"><span id="heard" role="status"></span>
    ${button('readback',ic('ear')+'回听','link').replace('<button','<button hidden id="hearMine"')}</div>`;
}
function audibleChoice(action,hear,text,i,initial=false){
  const label=initial&&/^[a-z]/i.test(text)?'<strong class="wordStart">'+esc(text[0])+'</strong>'+esc(text.slice(1)):esc(text);
  return '<div class="hearChoice">'+round(hear+':'+i,'sound','试听选项 '+(i+1),'demo')+
    button(action+':'+i,'<span>'+label+'</span>')+'</div>';
}
function readingClue(b){
  const [en,zh,icon]=b.part.words[b.rounds[b.turn][1]];
  const first=/^[a-z]/i.test(en)?'<strong class="wordStart">'+esc(en[0])+'…</strong>':'';
  return '<div class="schoolPrompt">'+round('schoolHear','sound','重听','demo')+
    objectCard(en,icon)+esc(zh)+first+'</div>';
}
function renderSchoolGame(){
  const b=board,{game:t,part:{lines}}=b;
  const cue=()=>schoolPrompt(b.prompt,data.hints&&!t.check?lines[b.ask??t.ask][1]:'');
  const progress=()=>`<span class="turnCount">${b.turn>=b.total?'再试一次 · ':''}${b.turn+1} / ${(t.turns||b.rounds).length}</span>`;
  const choices=(initial=false)=>`<div class="schoolChoices">${b.options.map((v,i)=>audibleChoice('pick','previewAnswer',v,i,initial)).join('')}</div>`;
  const situation=clue=>'<div class="situation">'+round('hearScene','sound','听题目','demo')+'<b>'+cueArt(clue)+'</b></div>';
  let html;
  switch(t.type){
    case 'song':html=drawSong();break;
    case 'match':html=drawPairs(b);break;
    case 'mole':html=drawBurrows(b);break;
    case 'hunt':case 'place':case 'trail':html=drawCollection(b);break;
    case 'build':{
      const slots=b.tiles.map((word,i)=>`<i class="${i<b.picked.length?'filled':''}">${i<b.picked.length?esc(word):i+1}</i>`).join('');
      html=schoolPrompt(lines[t.line][1])+`<div class="trainSlots">${slots}<b>${esc(t.punctuation)}</b></div>
        <div class="schoolChoices">${b.cards.map(id=>`<button class="btn" data-a="pick:${id}" ${b.picked.includes(id)?'disabled':''}>${esc(b.tiles[id])}</button>`).join('')}</div>
        ${button('showClue',b.reveal?esc(b.model):ic('hint')+'看原句','link')}`;
      break;
    }
    case 'count':
      html=cue()+`<div class="countPad">${Array.from({length:t.total},(_,i)=>button('tick:'+i,piece(t.piece,'cardArt'),b.picked.includes(i)?'counted':'','标记第 '+(i+1)+' 个')).join('')}</div>`+choices();break;
    case 'reply':
      html=cue()+(t.clue?situation(t.clue):'')+choices()+button('listen',ic('mic')+'点我说','sky').replace('<button','<button id="listen"')+schoolMic();break;
    case 'read':case 'quiz':{
      const reading=t.type==='read',hint=b.reveal||!data.auto||!data.sound;
      html=progress()+(reading?(hint?readingClue(b):schoolPrompt('听听看')):(b.prompt?cue():'')+situation(b.clue))+
        choices(reading&&hint)+(reading&&data.sound?button('showClue',hint?'慢速重听':'看提示','link'):'')+
        (t.check?button('listen',ic('mic')+'点我说','sky').replace('<button','<button id="listen"')+schoolMic():'');
      break;
    }
    case 'speak':
      const options=t.choices?`<div class="pickLine">${t.choices.map(([id,icon])=>
        button('pickLine:'+id,cueArt(icon),b.choice===id?'selected':'',lines[id][1])).join('')}</div>`:'';
      html=((b.ask??t.ask)===undefined?'':cue())+options+`<div class="speakModel"><span>${t.turns?progress()+' ':''}请说　${esc(lines[b.choice??t.line][1])}</span>
        <div>${round('schoolModel','sound','听示范','demo')}
        <b id="answer" ${data.hints||b.reveal?'':'hidden'}>${esc(b.model)}</b>
        ${!data.hints&&!b.reveal?button('showClue','看示范','link'):''}${button('schoolSlow','慢速','link')}</div></div>
        ${voiceControls()}${schoolMic()}`;
      break;
  }
  $('#activity').innerHTML=html;
  if(t.type==='song')lyric(b);
  if(t.type==='mole')startBurrows();
}
function guideCard(b){
  const {game:t,part:{words}}=b;
  let target,word;
  if(t.type==='match'&&b.current>=0){
    target=(b.side==='left'?'right:':'left:')+b.current;
    word=words[b.current][0];
  }else if(t.type==='read'){
    target='pick:'+b.options.indexOf(b.model);word=b.model;
  }else if(['trail','hunt','mole'].includes(t.type)){
    const id=b.order[b.picked.length];
    target='pick:'+id;word=words[id][0];
  }else if(t.type==='build'){
    word=b.tiles[b.picked.length];
    target='pick:'+b.tiles.findIndex((s,i)=>s===word&&!b.picked.includes(i));
  }else return;
  if(b.hintTarget!==target){b.hintTarget=target;b.misses=0}
  if(++b.misses<2)return;
  $('#activity [data-a="'+target+'"]')?.classList.add('tryThis');
  if(data.sound)say(word,true,hosts[sel].role);
}
function schoolRetry(msg){
  guideCard(board);
  board.helpCount=(board.helpCount||0)+1;
  chime('no');
  $('#schoolFeedback').textContent=msg;
}
function schoolVoice(arr){
  if(correct||lecture||board.rewarding||board.practising||timeLocked()||!board.targets.length)return;
  const hit=board.targets.find(v=>matches(arr[0],v))||board.targets.find(v=>arr.some(x=>matches(x,v)));
  if(arr.some(s=>s.trim()))studyVoice(hit||board.model,hit?(matches(arr[0],hit)?'top':'alternate'):'miss');
  if(!hit){
    const retry=coachVoice(arr[0]);
    micUI('听到 “'+arr[0].slice(0,70)+'”');
    if(retry)return;
    return schoolRetry(board.game.check?'点选答案，或回看讲解。':'再听听，慢慢说。');
  }
  finishTurn(hit);
}
function schoolAction(k,i){
  const b=board,{game:t,part:{words,lines}}=b;
  if(lecture||b.rewarding||b.practising)return;
  if(k==='schoolNext'&&correct){
    if(b.finish)return schoolResult();
    if(b.back){map();return notebook(data.unit)}
    return schoolView();
  }
  if(correct||recording||decoding)return;
  if(k==='showClue')studyHelp('hint');
  if(['schoolHear','schoolSlow','schoolModel','previewAnswer','hearScene'].includes(k))studyHelp('listen');
  if(t.type==='song')return songAction(k,b);
  if(k==='previewAnswer')return say(b.options[i],false,answerRole(t));
  if(k==='hearScene')return say(b.voice||t.clue);
  if((k==='schoolHear'||k==='schoolSlow')&&['trail','build'].includes(t.type))return playExercise(b,k==='schoolSlow');
  if(k==='schoolHear')return say(b.prompt||b.model,false,promptRole(b));
  if(k==='schoolSlow')return say(t.type==='speak'?b.model:b.prompt||b.model,true,t.type==='speak'?'Sunny':promptRole(b));
  if(k==='schoolModel')return say(b.model,false,'Sunny');
  if(k==='pickLine'){
    if(b.choice!==i)b.attempts=0;
    $('#schoolFeedback').textContent='';
    b.choice=i;b.model=lines[i][0];
    silence();renderSchoolGame();
    if(data.sound)say(b.model,false,'Sunny');
    return;
  }
  if(k==='still'&&t.type==='mole'&&motionOK){
    b.still=!b.still;
    $('[data-a=still]').textContent=b.still?'动起来':'停一下';
    startBurrows();
    return;
  }
  if(k==='showClue'){
    b.reveal=true;renderSchoolGame();
    if(data.sound&&['trail','build'].includes(t.type))return playExercise(b,true);
    if(data.sound)say(t.type==='speak'?b.model:b.prompt||b.model,true,t.type==='speak'?'Sunny':promptRole(b));
    return;
  }
  if(k==='pick'&&t.type==='mole')return hitBurrow(b,i);
  $('#schoolFeedback').textContent='';
  if(k==='soloRead'&&t.type==='speak'){
    silence();b.practising=true;
    $('#answer').hidden=false;
    $('#schoolFeedback').textContent='请自己读一遍，读出声音哦！';
    $$('#activity button').forEach(el=>el.disabled=true);
    b.practiceTimer=setTimeout(()=>{
      b.practising=false;
      if(scene!=='school'||board!==b||timeLocked())return;
      renderSchoolGame();coachVoice('');
    },Math.max(2000,b.model.split(/\s+/).length*500));
    return;
  }
  if(k==='self'&&t.type==='speak'){
    if(!(b.attempts>=3))return;
    studyVoice(b.model,'self');return finishTurn(b.model);
  }
  if(k==='tick'){
    const at=b.picked.indexOf(i);
    if(at<0)b.picked.push(i);else b.picked.splice(at,1);
    chime('pick');renderSchoolGame();return;
  }
  if(t.type==='match'){
    if(b.picked.includes(i))return;
    if(k!=='left'&&k!=='right')return;
    if(k==='left'&&data.sound)say(words[i][0]);
    if(b.current<0||b.side===k){if(b.current!==i)b.hintTarget=null;b.side=k;b.current=i}
    else{
      studyPick(words[b.current][0],i===b.current,words[i][0]);
      if(i!==b.current)return schoolRetry('再找找看，哪一张和它是一对？');
      b.picked.push(i);b.current=-1;chime('pick');
    }
    renderSchoolGame();
    if(b.picked.length===b.cards.length)schoolWin(words[i][0]);
    else if(b.current<0)praise(b);
    return;
  }
  if(k!=='pick')return;
  const j=b.picked.length;
  if(b.rounds){
    studyPick(b.model,b.options[i]===b.model,b.options[i]);
    if(b.options[i]===b.model)return finishTurn(b.model);
    if(!b.missed&&j<b.total)b.rounds.push(b.rounds[j]);
    b.missed=true;
    const rows=t.type==='read'?words:t.rows||lines;
    const meaning=rows.find(([en])=>en===b.options[i])[1];
    if(data.sound)say(b.options[i],false,answerRole(t));
    return schoolRetry('你选的是“'+meaning+'”。再试一次吧！');
  }
  if(t.type==='reply'||t.type==='count'){
    studyPick(b.model,b.options[i]===b.model,b.options[i]);
    if(b.options[i]===b.model)return schoolWin(b.model);
    return schoolRetry(t.type==='count'?'点一个，数一个。':'再想想，选一句。');
  }
  if(t.type==='build'){
    if(b.picked.includes(i))return;
    studyPick(b.model,b.tiles[i]===b.tiles[j],b.tiles[i]===b.tiles[j]?'':b.tiles[j]+' → '+b.tiles[i]);
    if(data.sound&&(j+1<b.tiles.length||b.tiles[i]!==b.tiles[j]))say(b.tiles[i]);
    if(b.tiles[i]!==b.tiles[j])return schoolRetry('顺序不太对，点喇叭再听一句。');
    b.picked.push(i);chime('pick');renderSchoolGame();
    if(b.picked.length===b.tiles.length)schoolWin(b.model);
    return;
  }
  studyPick(t.type==='place'?b.prompt:words[b.order[j]][0],i===b.order[j],words[i][0]);
  if(i!==b.order[j])return schoolRetry(b.reveal?'再找找下一张。':'差一点！点「看提示」。');
  b.picked.push(i);chime('pick');
  if(b.picked.length===b.order.length)return schoolWin(t.type==='trail'?lines[t.ask][0]:b.prompt);
  if(t.type==='trail'){
    if(b.picked.length===b.groupStart+b.lines.length){
      praise(b,()=>{relayGroup(b);renderSchoolGame();playQuestion(b)});
    }else{
      b.prompt=words[b.order[j+1]][0];
      renderSchoolGame();
    }
    return;
  }
  praise(b,()=>{
    b.reveal=false;
    b.prompt=t.type==='hunt'?words[b.order[j+1]][0]:lines[b.order[j+1]][0];
    b.lines=[b.prompt];
    renderSchoolGame();playQuestion(b);
  });
}
function schoolWin(answer){
  if(correct)return;
  if(board.game.type==='song')captureStudy((a,s)=>s.song++);
  correct=true;cancelMic();silence();chime('yes');
  const b=board;
  stopSong();saveRound(b);preload.schedule();
  const {last,star:newStar,finish}=b;
  const sticker=last&&revision<0?piece(stickerPieces[sel][b.p],'cardArt'):'';
  const prize=b.game.prize||b.game.icon||(b.game.type==='build'?'🚂':b.part.words[b.picked.at(-1)]?.[2])||'⭐';
  const reward=b.game.choices?.find(([id])=>b.part.lines[id][0]===answer)?.[1]||prize;
  $('#trophy').innerHTML=sticker||cueArt(reward);
  $('#trophy').classList.toggle('platter',!sticker&&Array.from(reward).length>2);
  const revisited=b.game.check?b.rounds.length-b.total:0;
  const result=`<div class="schoolWon"><div>${newStar?ic('star'):ic('check')}</div>
    <h2>${newStar?'点亮一颗星！':sticker?'收到一张贴纸！':'答对啦！'}</h2>
    ${sticker&&newStar?'<span>收到了「'+esc(b.part.title)+'」贴纸！</span>':''}
    <b>${esc(answer)}</b>
    ${b.game.check?`<span>单元挑战 · ${b.total} 题全部完成${revisited?'，其中 '+revisited+' 题已重练':''}</span>`:''}
    ${button('schoolNext',finish?'领取奖励':b.back?'回到目录':last?'下一段讲解':'继续','primary')}</div>`;
  const quiz=b.game.type==='quiz';
  if(!quiz)$('#activity').innerHTML=result;
  praise(b,()=>{
    if(quiz)$('#activity').innerHTML=result;
    if(last)confetti();
  },answer);
}

function schoolResult(){
  enter('schoolResult');
  const u=unitAt(),next=schoolUnits[data.unit+1],festival=revision<0&&(data.unit+1)%3===0;
  chime('win');confetti();
  app.innerHTML=backdrop()+`<section class="finish paper">${character(sel)}
    <h1>${u.place} · 完成！</h1>${revision<0?starLine(yearProgress().stars):'<h2>'+ic('medal')+' 阶段奖章</h2>'}
    <p>学完 ${u.parts.length} 段小课堂，完成 ${u.steps.length} 关。去学习册听听例句吧！</p>
    ${revision<0?'<small>家长可在「设置 → 学习记录」查看单元报告。</small>':''}
    <div class="row">${button('map','回到地图')+button('album',ic('book')+'学习册','sky')+
    (revision<0&&stars()===36?button('wishTree',ic('star')+'愿望树','primary'):'')+
    (festival?button('revision:'+Math.floor(data.unit/3),'阶段复习','pink'):'')+
    (next?button('advanceUnit','下一单元','primary'):'')}</div></section>`;
}

// Keep a single clock for the whole field. Only raised buttons accept hits.
let burrowTimer=0;
const burrowButton=id=>$('#activity [data-a="pick:'+id+'"]');
function stopBurrows(){
  clearTimeout(burrowTimer);burrowTimer=0;
}
function startBurrows(){
  if(scene!=='school'||correct||board.rewarding||timeLocked()||board.game?.type!=='mole'||pop.open||document.hidden)return;
  stopBurrows();
  const b=board,target=b.order[b.picked.length];
  if(b.still){
    for(const id of b.cards){
      const btn=burrowButton(id);
      btn.style.order='';btn.disabled=false;
      btn.classList.remove('struck');
    }
    return;
  }
  // Every wave contains the target. Move it to a different hole on each visit.
  const slots=mix(b.cards);
  const pos=slots.indexOf(target);
  if(pos===b.lastHole){
    const other=(pos+1+Math.floor(Math.random()*(slots.length-1)))%slots.length;
    [slots[pos],slots[other]]=[slots[other],slots[pos]];
  }
  b.lastHole=slots.indexOf(target);
  slots.forEach((id,i)=>{
    const btn=burrowButton(id);
    btn.disabled=true;btn.style.order=i;
    btn.classList.remove('struck');
  });
  const others=mix(b.cards.filter(id=>id!==target)).slice(0,Math.random()<.5?1:2);
  const visitors=mix([target,...others]);
  function rise(){
    burrowButton(visitors.pop()).disabled=false;
    burrowTimer=visitors.length
      ?setTimeout(rise,130+Math.random()*170)
      :setTimeout(()=>lowerBurrows(b),1550+Math.random()*550);
  }
  rise();
}
function lowerBurrows(b){
  stopBurrows();
  for(const id of b.cards)burrowButton(id).disabled=true;
  burrowTimer=setTimeout(startBurrows,380+Math.random()*240);
}
function hitBurrow(b,id){
  const btn=burrowButton(id);
  if(!btn||btn.disabled||pop.open||document.hidden)return;
  studyPick(b.prompt,id===b.order[b.picked.length],b.part.words[id][0]);
  if(id!==b.order[b.picked.length]){
    if(!b.still)btn.disabled=true;
    return schoolRetry('再听听，找找另一个。小星星还在哦！');
  }
  b.hits++;
  b.misses=0;btn.classList.remove('tryThis');
  if(b.hits<3){
    chime('pick');
    $('#moleMeter').innerHTML=moleMeter(b);
    $('#schoolFeedback').textContent='打中了！再打 '+(3-b.hits)+' 次。';
    if(!b.still){
      btn.classList.add('struck');
      lowerBurrows(b);
    }
    return;
  }
  stopBurrows();
  b.picked.push(id);
  if(b.picked.length===b.order.length)return schoolWin(b.prompt);
  $('#moleMeter').innerHTML=starLine(3)+'<b>3 / 3</b>';
  praise(b,()=>{
    b.hits=0;b.reveal=false;
    b.prompt=b.part.words[b.order[b.picked.length]][0];
    b.lines=[b.prompt];
    renderSchoolGame();playQuestion(b);
  });
}
function moleMeter(b){
  return '<span>目标 '+(b.picked.length+1)+' / '+b.order.length+'</span>'+starLine(b.hits)+'<b>'+b.hits+' / 3</b>';
}
function drawBurrows(b){
  const target=b.order[b.picked.length];
  const show=!data.sound||!data.auto||b.reveal;
  return `<div class="moleHead">${schoolPrompt(show?b.prompt:'听听看')}
      <div id="moleMeter" role="status">${moleMeter(b)}</div></div>
    <div class="burrows">
      ${b.cards.map(id=>{
        const [en,zh,icon]=b.part.words[id];
        return `<button data-a="pick:${id}" disabled aria-label="${esc(zh)}">
          <span class="burrow"><span class="visitor"><em>${objectCard(en,icon)}</em><b>${esc(zh)}</b></span></span>
          ${ic('star')}
        </button>`;
      }).join('')}</div>
      <div class="schoolTools">${button('schoolSlow',ic('ear')+'慢速','link')}
       ${motionOK?button('still',b.still?'动起来':'停一下','link'):''}
       ${button('showClue',b.reveal?'找一找「'+b.part.words[target][1]+'」':'看提示','link')}</div>`;
}
