const schoolGames={
  mole:['听音打地鼠','听英语，点举着对应牌子的小地鼠。没赶上就等它再出来！'],
  match:['词义连线','点英语和对应的图片，先点哪边都可以。'],
  hunt:['听音寻宝','听我说，点出对应的宝物，收齐这一组！'],
  build:['拼句小火车','听一听，按顺序点词块，把句子拼完整。'],
  reply:['接住对话','先点喇叭听一听，再选一句回答。'],
  count:['数数侦探','每个只数一次。选出正确的英文数字。'],
  trail:['听音接力','听清先后顺序，依次点选卡片。'],
  place:['方位捉迷藏','听位置提示，找出摆对了的那一幅图。'],
  read:['听音认词','听读音，找出对应的英文。需要时点提示看意思。'],
  quiz:['情境挑战','听线索，点喇叭听选项，再选一句英语。答错的题，稍后再挑战一次。'],
  song:['拍手歌谣','点跟着唱，跟着亮起的小圆点拍手。也可以一句句自己唱。'],
  speak:['轮到你说','用英语回应伙伴。可以先听示范，再试着自己说。']
};
function notebook(index){
  const u=unitAt(index),r=data.year[u.id];
  let n=0,line=0;
  modal(`<div class="modalTitle"><h2>${ic('book')}一年级 · 学习册</h2>${round('close','close','关闭')}</div>
    <div class="tabs unitTabs">${schoolUnits.map((_,i)=>button('album:'+i,bookLabel(i),index===i?'active':'')).join('')}</div>
    <div class="row"><b>${u.place} · ${esc(u.title)}</b>${starLine(r.stars)}<small>${r.pos} / ${u.steps.length} 关</small></div>
    <div class="chapterList">${u.parts.map((p,j)=>button('schoolStudy:'+index+':'+j,
      (donePart(u,r,j)?'🏅 ':'' )+(j+1)+' '+p.title+'<small>'+r.counts[j]+' / '+p.games.length+'</small>','chapterBtn')).join('')}</div>
    ${u.parts.map((p,j)=>`<h3>${j+1}　${p.title}</h3><div class="wordShelf">${p.words.map(([en,zh,icon])=>
      button('schoolWord:'+index+':'+n++,`<em>${objectCard(en,icon)}</em><span>${esc(en)}<small>${zh}</small></span>`,'vocabBtn')).join('')}</div>
      <details class="lessonNotes"><summary>听例句 · 共 ${p.lines.length} 句</summary>
        <p>${esc(p.note)}</p>${p.lines.map(([en,zh])=>button('schoolLine:'+index+':'+line++,ic('sound')+'<b>'+esc(en)+'</b><span>'+esc(zh)+'</span>','scriptRow')).join('')}
      </details>`).join('')}
    ${u.extra.length?'<details class="lessonNotes"><summary>拓展试听</summary>'+u.extra.map(([en,zh],i)=>button('schoolExtra:'+index+':'+i,ic('sound')+'<b>'+esc(en)+'</b><span>'+esc(zh)+'</span>','scriptRow')).join('')+'</details>':''}
    <div class="row"><small>点词卡或例句试听 · 每单元三颗星</small>${button('schoolStudy:'+index,r.pos===u.steps.length?'再玩一次':r.seen?'继续学习':'开始学习','primary')}</div>`,'schoolBook');
}
function reviewSchool(){teach(board.reviewPart??board.part,schoolCaption())}
function answerRole(game){
  return ['quiz','reply','speak'].includes(game.type)?'Sunny':hosts[sel].role;
}
function promptRole(b){
  return b.prompt?hosts[sel].role:answerRole(b.game);
}
function playQuestion(b,echo=[]){
  autoSpeak([...echo,...b.lines],i=>i<echo.length?answerRole(b.game):
    b.lines[i-echo.length]===b.model?promptRole(b):hosts[sel].role);
}
function schoolView(){
  enter('school');
  const u=unitAt(),r=yearProgress();
  const step=u.steps.find(x=>x.p===run.p&&x.g===run.g),{part,p,g,game}=step;
  const [name,guide]=game.check?['单元挑战','点喇叭听选项，自己说或点选答案。需要帮助就回看讲解。']:schoolGames[game.type];
  const instruction=guide+((game.check||game.type==='reply')&&!matchMedia('(pointer:coarse)').matches?' 也可按 V 说。':'');
  correct=false;
  board={...step,targets:[],picked:[],current:-1,lines:[]};
  initSchoolGame();
  app.innerHTML=backdrop()+`<section class="schoolStage">
    <header>${button('map',ic('home')+'回地图','hud')}
      <div class="schoolTrail"><b>${schoolCaption()} · ${u.place}</b>
      <span class="here">第 ${p+1} / ${u.parts.length} 段 · ${part.title}</span></div>
      <nav>${button('chat',ic('chat')+'问老师','hud pink')}${button('review',ic('book')+'回看讲解','hud')}${round('sound',data.sound?'sound':'mute',data.sound?'关闭声音':'开启声音','speaker')}</nav>
    </header>
    <div class="schoolPlay">
      <aside><div class="schoolTip"><b>${part.title}</b><div>${instruction}</div></div>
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
  const start=()=>{r.seen|=1<<p;r.marks[p]=null;save();playQuestion(board)};
  if(!(r.seen&(1<<p)))teach(part,schoolCaption(),start);
  else playQuestion(board);
}
function initSchoolGame(){
  const b=board,{game:t,part:{lines,words}}=b;
  const ids=t.words||Array.from({length:b.part.base},(_,i)=>i);
  if(t.type==='song'){b.verse=0;b.claps=0;return}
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
    const nums=['one','two','three','four','five','six','seven','eight','nine','ten'];
    b.options=mix(nums.slice(t.total<=5?0:5,t.total<=5?5:10));
    b.model=nums[t.total-1];
  }
  if(t.type==='trail')b.order=t.order;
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
  const {part:{lines,words},game:t}=b;
  b.turn=b.picked.length;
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
function finishTurn(answer){
  const b=board,t=b.game;
  if(!t.turns&&!b.rounds)return schoolWin(answer);
  b.picked.push(answer);
  if(b.picked.length===(t.turns||b.rounds).length)return schoolWin(answer);
  cancelMic();silence();chime('pick');
  prepareTurn(b);
  renderSchoolGame();
  $('#schoolFeedback').textContent='✓ '+answer;
  const echo=t.type==='quiz'?[answer]:[];
  playQuestion(b,echo);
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
  const question=!data.auto||!data.sound||b.reveal||placing?b.prompt:'听听看';
  return schoolPrompt(question)+
    `<div class="catchLine">${b.order.map((id,j)=>`<i>${j<hit?placing?ic('check'):b.part.words[id][2]:j+1}</i>`).join('')}</div>
     <div class="catchCards">${b.cards.map(id=>{
       const [en,label,icon]=b.part.words[id];
       return `<button data-a="pick:${id}" ${!placing&&b.picked.includes(id)?'disabled':''}>
         ${placing?'<span class="positionPic">'+locationScene(b.game.ref??0,b.game.moving??1,en)+'</span>':'<em>'+objectCard(en,icon)+'</em>'}<span>${label}</span></button>`;
     }).join('')}</div>
     <div class="schoolTools">${button('schoolSlow',ic('ear')+'慢速','link')}
       ${button('showClue',b.reveal?(list?'再听一次':'找一找「'+zh+'」'):'看提示','link')}</div>`;
}
function voiceControls(){
  return `<div class="voiceDock">${round('record','ear','只录音并回听','listenBack').replace('<button','<button id="recordAlt"')}
    ${button('listen',ic('mic')+'点我说','sky speak').replace('<button','<button id="listen"')}
    ${button('self','我读完了','self','自主跟读，不计语音识别')}</div>`;
}
function schoolMic(){
  return `<div class="micbar"><span id="heard" role="status"></span>
    ${button('readback',ic('ear')+'回听','link').replace('<button','<button hidden id="hearMine"')}</div>`;
}
function audibleChoice(action,hear,text,i){
  return '<div class="hearChoice">'+round(hear+':'+i,'sound','试听选项 '+(i+1),'demo')+
    button(action+':'+i,esc(text))+'</div>';
}
function renderSchoolGame(){
  const b=board,{game:t,part:{lines}}=b;
  const cue=()=>schoolPrompt(b.prompt,data.hints&&!t.check?lines[b.ask??t.ask][1]:'');
  const progress=()=>`<span class="turnCount">${b.turn>=b.total?'再试一次 · ':''}${b.turn+1} / ${(t.turns||b.rounds).length}</span>`;
  const choices=()=>`<div class="schoolChoices">${b.options.map((v,i)=>audibleChoice('pick','previewAnswer',v,i)).join('')}</div>`;
  const situation=clue=>'<div class="situation">'+round('hearScene','sound','听题目','demo')+'<b>'+esc(clue)+'</b></div>';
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
      html=progress()+(reading?schoolPrompt(hint?b.clue:'听听看'):(b.prompt?cue():'')+situation(b.clue))+
        choices()+(reading?button('showClue',hint?'慢速重听':'看提示','link'):'')+
        (t.check?button('listen',ic('mic')+'点我说','sky').replace('<button','<button id="listen"')+schoolMic():'');
      break;
    }
    case 'speak':
      const options=t.choices?`<div class="pickLine">${t.choices.map(([id,icon])=>
        button('pickLine:'+id,icon,b.choice===id?'selected':'',lines[id][1])).join('')}</div>`:'';
      html=((b.ask??t.ask)===undefined?'':cue())+options+`<div class="speakModel"><span>${t.turns?progress()+' ':''}请说　${esc(lines[b.choice??t.line][1])}</span>
        <div>${round('schoolModel','sound','听示范','demo')}
        <b id="answer" ${data.hints||b.reveal?'':'hidden'}>${esc(b.model)}</b>
        ${!data.hints&&!b.reveal?button('showClue','看示范','link'):''}${button('schoolSlow','慢速','link')}</div></div>
        ${voiceControls()}${schoolMic()}`;
      break;
  }
  $('#activity').innerHTML=html;
  if(t.type==='song')lyric(b);
}
function schoolRetry(msg){
  board.helpCount=(board.helpCount||0)+1;
  chime('no');
  $('#schoolFeedback').textContent=msg;
}
function schoolVoice(arr){
  if(correct||lecture||!board.targets.length)return;
  const hit=board.targets.find(v=>arr.some(x=>matches(x,v)));
  if(!hit){
    const retry=coachVoice(arr[0]);
    micUI('听到 “'+arr[0].slice(0,70)+'”');
    if(retry)return;
    return schoolRetry(board.game.check?'再想一想，可以点选答案或回看讲解。':'再听听示范，慢慢说一次。');
  }
  finishTurn(hit);
}
function schoolAction(k,i){
  const b=board,{game:t,part:{words,lines}}=b;
  if(lecture)return;
  if(k==='schoolNext'&&correct){
    if(b.finish)return schoolResult();
    if(b.back){map();return notebook(data.unit)}
    return schoolView();
  }
  if(correct||recording||decoding)return;
  if(t.type==='song')return songAction(k,b);
  if(k==='previewAnswer')return say(b.options[i],false,answerRole(t));
  if(k==='hearScene')return say(b.voice||t.clue);
  if(k==='schoolHear')return say(b.prompt||b.model,false,promptRole(b));
  if(k==='schoolSlow')return say(t.type==='speak'?b.model:b.prompt||b.model,true,t.type==='speak'?'Sunny':promptRole(b));
  if(k==='schoolModel')return say(b.model,false,'Sunny');
  if(k==='pickLine'){
    b.choice=i;b.model=lines[i][0];
    silence();renderSchoolGame();
    if(data.sound)say(b.model,false,'Sunny');
    return;
  }
  if(k==='still'){
    b.still=!b.still;renderSchoolGame();
    return;
  }
  if(k==='showClue'){
    b.reveal=true;renderSchoolGame();
    if(data.sound)say(t.type==='speak'?b.model:b.prompt||b.model,true,t.type==='speak'?'Sunny':promptRole(b));
    return;
  }
  $('#schoolFeedback').textContent='';
  if(k==='self'&&t.type==='speak')return finishTurn(b.model);
  if(k==='tick'){
    const at=b.picked.indexOf(i);
    if(at<0)b.picked.push(i);else b.picked.splice(at,1);
    chime('pick');renderSchoolGame();return;
  }
  if(t.type==='match'){
    if(b.picked.includes(i))return;
    if(k!=='left'&&k!=='right')return;
    if(k==='left'&&data.sound)say(words[i][0]);
    if(b.current<0||b.side===k){b.side=k;b.current=i}
    else{
      if(i!==b.current)return schoolRetry('再找找看，哪一张和它是一对？');
      b.picked.push(i);b.current=-1;chime('pick');
    }
    renderSchoolGame();
    if(b.picked.length===b.cards.length)schoolWin(words[i][0]);
    return;
  }
  if(k!=='pick')return;
  const j=b.picked.length;
  if(b.rounds){
    if(b.options[i]===b.model)return finishTurn(b.model);
    if(!b.missed&&j<b.total)b.rounds.push(b.rounds[j]);
    b.missed=true;
    const rows=t.type==='read'?words:t.rows||lines;
    const meaning=rows.find(([en])=>en===b.options[i])[1];
    if(data.sound)say(b.options[i],false,answerRole(t));
    return schoolRetry('你选的是“'+meaning+'”。再试一次吧！');
  }
  if(t.type==='reply'||t.type==='count'){
    if(b.options[i]===b.model)return schoolWin(b.model);
    return schoolRetry(t.type==='count'?'点一下数过的小伙伴做标记，再数一遍。':'想想对方在问什么，再选一句吧。');
  }
  if(t.type==='build'){
    if(b.picked.includes(i))return;
    if(data.sound&&(j+1<b.tiles.length||b.tiles[i]!==b.tiles[j]))say(b.tiles[i]);
    if(b.tiles[i]!==b.tiles[j])return schoolRetry('顺序不太对，点喇叭再听一句。');
    b.picked.push(i);chime('pick');renderSchoolGame();
    if(b.picked.length===b.tiles.length)schoolWin(b.model);
    return;
  }
  if(i!==b.order[j])return schoolRetry(b.reveal?'再听一遍，找找下一张。':'差一点！点「看提示」或回看老师的讲解。');
  b.picked.push(i);chime('pick');
  if(b.picked.length===b.order.length)return schoolWin(b.prompt);
  if(t.type!=='trail')b.reveal=false;
  if(t.type==='hunt'||t.type==='mole')b.prompt=words[b.order[j+1]][0];
  if(t.type==='place')b.prompt=lines[b.order[j+1]][0];
  b.lines=[b.prompt];
  renderSchoolGame();
  if(t.type!=='trail'&&data.sound&&data.auto)say(b.prompt);
}
function schoolWin(answer){
  if(correct)return;
  correct=true;cancelMic();silence();chime('yes');
  const b=board;
  stopSong();saveRound(b);
  const {last,star:newStar,finish}=b;
  const prize=b.game.prize||b.game.icon||(b.game.type==='build'?'🚂':b.part.words[b.picked.at(-1)]?.[2])||'⭐';
  const reward=b.game.choices?.find(([id])=>b.part.lines[id][0]===answer)?.[1]||prize;
  $('#trophy').textContent=reward;
  $('#trophy').classList.toggle('platter',Array.from(reward).length>2);
  const revisited=b.game.check?b.rounds.length-b.total:0;
  $('#activity').innerHTML=`<div class="schoolWon"><div>${newStar?ic('star'):ic('check')}</div>
    <h2>${newStar?'点亮一颗星！':last?'🏅 收到一枚贴纸！':'答对啦！'}</h2>
    <b>${esc(answer)}</b>
    ${b.game.check?`<span>单元挑战 · ${b.total} 题全部完成${revisited?'，其中 '+revisited+' 题已重练':''}</span>`:''}
    ${button('schoolNext',finish?'领取奖励':b.back?'回到目录':last?'下一段讲解':'继续','primary')}</div>`;
  $('#schoolFeedback').textContent='';
  if(data.sound&&b.game.type==='build')speakQueue(data.auto?[b.tiles.at(-1),answer]:[b.tiles.at(-1)]);
  else if(data.sound&&data.auto)say(answer,false,b.game.type==='song'?lineRole(b.part,b.game.lyrics.at(-1)):answerRole(b.game));
  if(last)confetti();
}
function schoolResult(){
  enter('schoolResult');
  const u=unitAt(),next=schoolUnits[data.unit+1],festival=revision<0&&(data.unit+1)%3===0;
  chime('win');confetti();
  app.innerHTML=backdrop()+`<section class="finish paper">${character(sel)}
    <h1>${u.place} · 完成！</h1>${revision<0?starLine(yearProgress().stars):'<h2>🏅 阶段奖章</h2>'}
    <p>学完 ${u.parts.length} 段小课堂，完成 ${u.steps.length} 关。去学习册听听例句吧！</p>
    <div class="row">${button('map','回到地图')+button('album',ic('book')+'学习册','sky')+
    (festival?button('revision:'+Math.floor(data.unit/3),'阶段复习','pink'):'')+
    (next?button('advanceUnit','下一单元','primary'):'')}</div></section>`;
}

// The buttons stay in place so a learner can wait, freeze the moles or use Tab.
function drawBurrows(b){
  const mole=`<svg class="mole" viewBox="0 0 112 80" aria-hidden="true">
    <g fill="#965138" stroke="#693526" stroke-width="3">
      <circle cx="23" cy="20" r="11"/><circle cx="89" cy="20" r="11"/>
      <path fill="#be7549" d="M12 79Q6 3 56 3T100 79"/>
    </g>
    <path fill="#ffe1ae" d="M27 79Q20 40 56 40T85 79"/>
    <g fill="#3a2533"><ellipse cx="36" cy="31" rx="4" ry="6"/><ellipse cx="76" cy="31" rx="4" ry="6"/>
      <path d="M47 40C44 31 68 31 65 40Q56 52 47 40"/></g>
    <g fill="white"><circle cx="37" cy="29" r="1.5"/><circle cx="77" cy="29" r="1.5"/></g>
    <g fill="#ffab89"><ellipse cx="26" cy="41" rx="7" ry="4"/><ellipse cx="86" cy="41" rx="7" ry="4"/></g>
    <path fill="none" stroke="#703125" stroke-width="2.5" d="M45 46Q56 56 67 46"/>
    </svg>`;
  const target=b.order[b.picked.length];
  const show=!data.sound||!data.auto||b.reveal;
  return schoolPrompt(show?b.prompt:'听听看')+
    `<div class="burrows ${b.still?'still':''}">
      ${b.cards.map((id,i)=>{
        const [en,zh,icon]=b.part.words[id],done=b.picked.includes(id);
        return `<button data-a="pick:${id}" style="--delay:-${i*.93}s" ${done?'disabled':''} aria-label="${zh}">
          ${done?ic('star'):`<span class="burrow"><span class="visitor">${mole}<b><em>${objectCard(en,icon)}</em>${zh}</b></span></span>`}
        </button>`;
      }).join('')}</div>
      <div class="schoolTools">${button('schoolSlow',ic('ear')+'慢速','link')}
       ${motionOK?button('still',b.still?'动起来':'停一下','link'):''}
       ${button('showClue',b.reveal?'找一找「'+b.part.words[target][1]+'」':'看提示','link')}</div>`;
}
