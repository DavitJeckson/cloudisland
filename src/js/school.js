const unitAt=(i=data.unit)=>schoolUnits[i];
const yearProgress=()=>data.year[unitAt().id];
const schoolCaption=()=>'第 '+(data.unit+1)+' 单元';
const schoolGames={
  mole:['听音打地鼠','听英语，点举着对应牌子的小地鼠。没赶上就等它再出来！'],
  match:['词义连线','先点左边的英语，再连到右边的意思。'],
  hunt:['听音寻宝','听我说，点出对应的宝物，收齐这一组！'],
  build:['拼句小火车','听一听，按顺序点词块，把句子拼完整。'],
  reply:['接住对话','听伙伴说话，选一句接上。也可以按 V 直接说。'],
  count:['数数侦探','每个只数一次。选出正确的英文数字。'],
  trail:['听音接力','听清先后顺序，依次点选卡片。'],
  place:['书包捉迷藏','听位置指令，找出书摆对了的那一幅图。'],
  speak:['轮到你说','用英语回应伙伴，点亮这一段的星星！']
};
function notebook(index){
  const u=unitAt(index),r=data.year[u.id];
  let n=0;
  modal(`<div class="modalTitle"><h2>${ic('book')}一年级 · 学习册</h2>${round('close','close','关闭')}</div>
    <div class="tabs unitTabs">${schoolUnits.map((_,i)=>button('album:'+i,'单元 '+(i+1),index===i?'active':'')).join('')}</div>
    <div class="row"><b>${u.place} · ${esc(u.title)}</b>${starLine(r.stars)}<small>${r.pos} / ${u.steps.length} 关</small></div>
    ${u.parts.map((p,j)=>`<h3>${j+1}　${p.title}</h3><div class="wordShelf">${p.words.map(([en,zh,icon])=>
      button('schoolWord:'+index+':'+n++,`<em>${objectCard(en,icon)}</em><span>${esc(en)}<small>${zh}</small></span>`,'vocabBtn')).join('')}</div>`).join('')}
    <div class="row"><small>点词卡试听 · 完成一段得一星</small>${button('schoolStudy:'+index,r.pos===u.steps.length?'再玩一次':r.taught?'继续学习':'开始学习','primary')}</div>`,'schoolBook');
}
function beginSchool(){
  const r=yearProgress();
  if(r.pos===unitAt().steps.length){r.pos=0;r.taught=0}
  chime('start');
  schoolView();
}
function reviewSchool(){teach(board.part,schoolCaption())}
function schoolView(){
  enter('school');
  const u=unitAt(),r=yearProgress();
  if(r.pos===u.steps.length)return schoolResult();
  const step=u.steps[r.pos],{part,p,g,game}=step;
  const [name,guide]=schoolGames[game.type];
  const instruction=game.choices?'选一张图跟读，也可以直接说出你喜欢的那一句！':guide;
  correct=false;
  board={...step,targets:[],picked:[],current:-1,lines:[]};
  initSchoolGame();
  app.innerHTML=backdrop()+`<section class="schoolStage">
    <header>${button('map',ic('home')+'回地图','hud')}
      <div class="schoolTrail"><b>${schoolCaption()} · ${u.place}</b>
      ${u.parts.map((section,i)=>`<span class="${i===p?'here':i<p?'done':''}">${i<p?ic('check'):i+1} ${section.title}</span>`).join('')}</div>
      <nav>${button('review',ic('book')+'回看讲解','hud')}${round('sound',data.sound?'sound':'mute',data.sound?'关闭声音':'开启声音','speaker')}</nav>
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
  const start=()=>{r.taught=p+1;save();autoSpeak(board.lines)};
  if(r.taught!==p+1)teach(part,schoolCaption(),start);
  else autoSpeak(board.lines);
}
function initSchoolGame(){
  const b=board,{game:t,part:{lines,words}}=b;
  const ids=words.map((_,i)=>i);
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
    b.tiles=b.model.split(' ');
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
  b.lines=[b.prompt||b.model].filter(Boolean);
}
// These activities update only the board. The modal pauses sound without replacing the board.
function schoolPrompt(en,zh=''){
  return `<div class="schoolPrompt">${round('schoolHear','sound','重听','demo')}<div>${esc(en)}${zh?'<small>'+esc(zh)+'</small>':''}</div></div>`;
}
function drawPairs(b){
  const words=b.part.words, height=words.length*100;
  function column(left){
    return (left?b.cards:b.order).map(id=>{
      const [en,zh,icon]=words[id],done=b.picked.includes(id);
      return `<button data-a="${left?'left':'right'}:${id}" class="${left&&b.current===id?'lit':''}" ${done?'disabled':''}>
        ${left?ic('sound')+esc(en):'<em>'+objectCard(en,icon)+'</em>'+zh}</button>`;
    }).join('');
  }
  return `<div class="pairField"><div>${column(true)}</div>
    <svg viewBox="0 0 100 ${height}" preserveAspectRatio="none" aria-hidden="true">
    ${b.picked.map((id,j)=>`<line x1="0" x2="100" y1="${b.cards.indexOf(id)*100+50}" y2="${b.order.indexOf(id)*100+50}"
      stroke="${['#1bad93','#499cec','#ff9e3c','#926ada','#f26490'][j]}" vector-effect="non-scaling-stroke" stroke-width="5"/>`).join('')}</svg>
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
         ${placing?'<span class="positionPic">'+locationScene(0,1,en)+'</span>':'<em>'+objectCard(en,icon)+'</em>'}<span>${label}</span></button>`;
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
function renderSchoolGame(){
  const b=board,{game:t,part:{lines}}=b;
  const cue=()=>schoolPrompt(b.prompt,data.hints?lines[t.ask][1]:'');
  const choices=()=>`<div class="schoolChoices">${b.options.map((v,i)=>button('pick:'+i,esc(v))).join('')}</div>`;
  let html;
  switch(t.type){
    case 'match':html=drawPairs(b);break;
    case 'mole':html=drawBurrows(b);break;
    case 'hunt':case 'place':case 'trail':html=drawCollection(b);break;
    case 'build':{
      const slots=b.tiles.map((word,i)=>`<i class="${i<b.picked.length?'filled':''}">${i<b.picked.length?esc(word):i+1}</i>`).join('');
      html=schoolPrompt(lines[t.line][1])+`<div class="trainSlots">${slots}</div>
        <div class="schoolChoices">${b.cards.map(id=>`<button class="btn" data-a="pick:${id}" ${b.picked.includes(id)?'disabled':''}>${esc(b.tiles[id])}</button>`).join('')}</div>
        ${button('showClue',b.reveal?esc(b.model):ic('hint')+'看原句','link')}`;
      break;
    }
    case 'count':
      html=cue()+`<div class="countPad">${Array.from({length:t.total},(_,i)=>button('tick:'+i,piece(t.piece,'cardArt'),b.picked.includes(i)?'counted':'','标记第 '+(i+1)+' 个')).join('')}</div>`+choices();break;
    case 'reply':
      html=cue()+(t.clue?'<p>'+t.clue+'</p>':'')+choices()+button('listen',ic('mic')+'点我说','sky').replace('<button','<button id="listen"')+schoolMic();break;
    case 'speak':
      const options=t.choices?`<div class="pickLine">${t.choices.map(([id,icon])=>
        button('pickLine:'+id,icon,b.choice===id?'selected':'',lines[id][1])).join('')}</div>`:'';
      html=(t.ask===undefined?'':cue())+options+`<div class="speakModel"><span>请说　${esc(lines[b.choice??t.line][1])}</span>
        <div>${round('schoolModel','sound','听示范','demo')}
        <b id="answer" ${data.hints||b.reveal?'':'hidden'}>${esc(b.model)}</b>
        ${!data.hints&&!b.reveal?button('showClue','看示范','link'):''}${button('schoolSlow','慢速','link')}</div></div>
        ${voiceControls()}${schoolMic()}`;
      break;
  }
  $('#activity').innerHTML=html;
}
function schoolRetry(msg){
  chime('no');
  $('#schoolFeedback').textContent=msg;
}
function schoolVoice(arr){
  if(correct||lecture||!board.targets.length)return;
  const hit=board.targets.find(v=>arr.some(x=>matches(x,v)));
  if(!hit){
    micUI('听到 “'+arr[0].slice(0,70)+'”');
    return schoolRetry('再听听示范，慢慢说一次。');
  }
  schoolWin(hit);
}
function schoolAction(k,i){
  const b=board,{game:t,part:{words,lines}}=b;
  if(lecture)return;
  if(k==='schoolNext'&&correct)return schoolView();
  if(correct||recording||decoding)return;
  if(k==='schoolHear')return say(b.prompt||b.model);
  if(k==='schoolSlow')return say(t.type==='speak'?b.model:b.prompt||b.model,true);
  if(k==='schoolModel')return say(b.model);
  if(k==='pickLine'){
    b.choice=i;b.model=lines[i][0];
    silence();renderSchoolGame();
    if(data.sound)say(b.model);
    return;
  }
  if(k==='still'){
    b.still=!b.still;renderSchoolGame();
    return;
  }
  if(k==='showClue'){
    b.reveal=true;renderSchoolGame();
    if(data.sound)say(t.type==='speak'?b.model:b.prompt||b.model,true);
    return;
  }
  $('#schoolFeedback').textContent='';
  if(k==='self'&&t.type==='speak')return schoolWin(b.model);
  if(k==='tick'){
    const at=b.picked.indexOf(i);
    if(at<0)b.picked.push(i);else b.picked.splice(at,1);
    chime('pick');renderSchoolGame();return;
  }
  if(t.type==='match'){
    if(b.picked.includes(i))return;
    if(k==='left'){
      b.current=i;
      if(data.sound)say(words[i][0]);
    }else if(k==='right'){
      if(b.current<0)return schoolRetry('先点左边的英语吧。');
      if(i!==b.current)return schoolRetry('再找找看，右边哪个意思和它相同？');
      b.picked.push(i);b.current=-1;chime('pick');
    }
    renderSchoolGame();
    if(b.picked.length===words.length)schoolWin(words[i][0]);
    return;
  }
  if(k!=='pick')return;
  const j=b.picked.length;
  if(t.type==='reply'||t.type==='count'){
    if(b.options[i]===b.model)return schoolWin(b.model);
    return schoolRetry(t.type==='count'?'点一下数过的小伙伴做标记，再数一遍。':'想想对方在问什么，再选一句吧。');
  }
  if(t.type==='build'){
    if(b.picked.includes(i))return;
    if(b.tiles[i]!==b.tiles[j])return schoolRetry('顺序不太对，点喇叭再听一句。');
    b.picked.push(i);chime('pick');renderSchoolGame();
    if(b.picked.length===b.tiles.length)schoolWin(b.model);
    return;
  }
  if(i!==b.order[j])return schoolRetry('差一点！点「看提示」或回看老师的讲解。');
  b.picked.push(i);chime('pick');
  if(b.picked.length===b.order.length)return schoolWin(b.prompt);
  b.reveal=false;
  if(t.type==='hunt'||t.type==='mole')b.prompt=words[b.order[j+1]][0];
  if(t.type==='place')b.prompt=lines[b.order[j+1]][0];
  renderSchoolGame();
  if(t.type!=='trail'&&data.sound&&data.auto)say(b.prompt);
}
function schoolWin(answer){
  if(correct)return;
  correct=true;cancelMic();silence();chime('yes');
  const b=board,r=yearProgress(),last=b.g===b.part.games.length-1;
  r.pos++;
  if(last)r.stars=Math.max(r.stars,b.p+1);
  const finish=r.pos===unitAt().steps.length;
  if(finish)r.finished++;
  save();
  const prize=b.game.prize||b.game.icon||(b.game.type==='build'?'🚂':b.part.words[b.picked.at(-1)]?.[2])||'⭐';
  const reward=b.game.choices?.find(([id])=>b.part.lines[id][0]===answer)?.[1]||prize;
  $('#trophy').textContent=reward;
  $('#trophy').classList.toggle('platter',Array.from(reward).length>2);
  $('#activity').innerHTML=`<div class="schoolWon"><div>${last?ic('star'):ic('check')}</div>
    <h2>${last?'点亮一颗星！':'答对啦！'}</h2>
    <b>${esc(answer)}</b>
    ${button('schoolNext',finish?'领取奖励':last?'下一段讲解':'继续','primary')}</div>`;
  $('#schoolFeedback').textContent='';
  if(data.sound&&data.auto)say(answer);
  if(last)confetti();
}
function schoolResult(){
  enter('schoolResult');
  const u=unitAt(),next=schoolUnits[data.unit+1];
  chime('win');confetti();
  app.innerHTML=backdrop()+`<section class="finish paper">${character(sel)}
    <h1>${u.place} · 单元完成！</h1>${starLine(yearProgress().stars)}
    <p>${u.parts.map(p=>p.title).join('　·　')}</p>
    <div class="row">${button('map','回到地图')+button('album',ic('book')+'学习册','sky')+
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
