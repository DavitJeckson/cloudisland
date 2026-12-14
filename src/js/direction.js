// Each entry is an independent painted prop. Mirrors the 5 x 16 sprites in scripts/art.cjs.
const propsByName=[
  'bag','book','pencil','pencil-case','ruler','rubber','tooth','teddy bear',
  'plane','car','puzzle','train','scooter','skip rope','cap','watch',
  'cat','dog','lion','monkey','rabbit','elephant','kangaroo','fish',
  'bird','duck','mouse','frog','turtle','spider','caterpillar','butterfly',
  'grape','banana','apple','orange','cake','orange juice','milk','tea',
  'cookie','hamburger','ice-cream','noodles','boat','cloud','hot air balloon','balloon',
  'house','sofa','bed','kitchen','washroom','desk','chair','door',
  'closet','sink','toilet','table','fridge','tv','doll','mirror',
  'grandpa','grandma','father','mother','brother','sister','baby','puppy',
  'mr leo','miss gao','guest','bike','chicken','french fries','water','star'
];
const paintIndex=new Map(propsByName.map((name,i)=>[name,i]));
function objectCard(en,icon){
  if(en==='orange'&&icon==='🟠')return icon;
  const i=paintIndex.get(en.toLowerCase());
  return i===undefined?icon:piece(i,'cardArt');
}
function airForSet(i){
  const outdoor=[0,2,3,5,6,10,11].includes(i);
  return (outdoor?piece(45,'passingCloud'):'')+(i===0||i===11?piece(44,'passingBoat'):'')+
    (i===3?piece(46,'passingSky'):'')+
    Array.from({length:18},(_,j)=>`<i style="left:${j*71%100}%;top:${j*37%76}%;animation-delay:-${j*.42}s"></i>`).join('');
}
// Stage coordinates are relative to the space between the speaking characters.
function propScene(ids,action='arrive'){
  return `<div class="arrangement ${action}" style="--many:${ids.length}">${ids.map((id,i)=>
    `<span style="--i:${i}">${piece(id)}</span>`).join('')}</div>`;
}
function countScene(n,id){
  return `<div class="countParade"><b>${n}</b><div>${Array.from({length:n},(_,i)=>
    `<span style="--i:${i}">${piece(id)}</span>`).join('')}</div></div>`;
}
function balloonScene(colors){
  // Tint only the red pigment. Keep the white reflections bright, even for black.
  const pigments={red:[1,0,0],pink:[1,.41,.72],orange:[1,.46,0],yellow:[1,.91,0],
    green:[0,.79,.26],blue:[0,.39,1],purple:[.53,.05,.91],black:[.06,.06,.09]};
  return `<div class="arrangement balloonsYear">${[...new Set(colors)].map((color,i)=>{
    const matrix=pigments[color].map(x=>[x,1-x,0,0,0].join(' ')).join(' ');
    return `<svg width="0" height="0" style="position:absolute"><filter id="tint${i}" color-interpolation-filters="sRGB">
      <feColorMatrix values="${matrix} 0 0 0 1 0"/></filter></svg>
      <span style="--i:${i};filter:url(#tint${i})">${piece(47)}</span>`;
  }).join('')}</div>`;
}
function locationScene(ref,moving,position){
  const inner=position==='in'&&ref===0;
  return `<div class="locationDemo loc-${position}">${piece(ref,'anchorProp')}${piece(moving,'movingProp')}
    ${inner?'<div class="pocketMask">'+piece(0)+'</div>':''}
    ${ref===56&&position==='in'?'<div class="closetDoors">'+piece(56)+'</div>':''}</div>`;
}
function letterCard(step=1){
  return `<div class="visitorCard sign${step}">${sunny(1)}<b>Sunny</b>${step===1?piece(2,'signPencil'):''}
    ${step===2?'<i class="lanyard"></i>':''}</div>`;
}
function storyBook(open){
  return `<div class="storyBook ${open?'opening':'closing'}"><div class="leaf">${piece(16)}</div>
    <div class="cover">${piece(1)}<div class="leaf">${piece(17)}</div></div></div>`;
}
function caterpillarLunch(){
  return `<div class="lunch">${propScene([32,33,34,35,36],'snackTrain')}${piece(30,'eater')}</div>`;
}
const guideCue=[
  [[72,73],[2,0],[79,79,79]],[[0,1,2],[3,4,5],[1,6]],[[16,16,16],[17,17],[7,62]],
  [[47],[47],[47]],[[8,11],[12,15],[11]],[[18,22],[19,21],[23,24]],
  [[66,67,70],[64,65],[68,69]],[[48],[50,51],[61,71]],[[50,54],[0,1],[29,53]],
  [[49,56],[26,54],[26,57]],[[25,27],[20,28],[28]],[[30,34],[38,40],[41,42]]
];
// Two changes of action during the Chinese narration. Each pair refers to lines in
// the same part. For example, the teacher opens the book, closes it, then shows a tooth.
const introLines=[
  [[1,2],[0,1],[1,3]], [[1,2],[1,3],[1,2]], [[0,2],[0,2],[1,3]],
  [[1,2],[0,1],[0,2]], [[1,3],[1,3],[1,3]], [[1,3],[1,2],[0,1]],
  [[1,3],[1,3],[0,1]], [[1,2],[2,3],[2,4]], [[1,2],[2,3],[1,2]],
  [[1,2],[1,3],[0,2]], [[1,3],[2,3],[3,4]], [[2,3],[1,2],[1,2]]
];
function narrateScene(t,fraction){
  const beat=fraction<.32?0:fraction<.65?1:2;
  if(!motionOK||!beat||t.beat===beat)return;
  t.beat=beat;
  const line=introLines[sel][t.p][beat-1];
  const [,pose,art]=playMoment(sel,t.p,1,line,t.part.lines[line]);
  $('#filmKid').src=img['sun'+pose];
  $('#actionArt').innerHTML=art;
}
function playMoment(u,p,phase,line,[en]){
  const group=guideCue[u][p];
  if(phase===3)return ['together',5,propScene([79,79,79],'prizeBurst')];
  if(phase===0){
    const art=u===0&&p===1?letterCard(0):u===1&&p===2?storyBook(true):
      u===11&&p===0?caterpillarLunch():u===3?balloonScene(['red','green','blue','yellow']):
      u===8&&p===1?locationScene(0,1,'on'):u===9?locationScene(group[1],26,'behind'):propScene(group);
    return ['teacherSpeaks',u===0&&p===0?1:0,art];
  }
  const word=line<0,lower=en.toLowerCase(),known=paintIndex.get(lower);
  const child=!word&&(!/[?]$/.test(en)&&!/^Sunny!|^Show |^Put |^Open |^Close |^Introduce |^Look |^Let me |^Help!/.test(en));
  const speaker=child?'sunnySpeaks':'teacherSpeaks';
  let pose=child?2:0;
  if(/^(Here[,!]|Good morning|Hello|Hi)/.test(en))pose=1;
  if(/book|read/.test(lower))pose=4;
  if(/(what|look|here's|this is|it.s|i have|put your|show me|i want)/.test(lower))pose=3;
  if(/jump|great!|super!|thank you/i.test(en))pose=5;
  let art=known!==undefined?propScene([known]):'';
  const feature=(id,motion)=>propScene([id],motion);
  const phrase=propScene;
  const numbers=['one','two','three','four','five','six','seven','eight','nine','ten'];
  if(u===0){
    if(p===0)art=/Gao/.test(en)?feature(73,'welcome'):/Leo/.test(en)?feature(72,'welcome'):
      /morning/.test(en)?feature(44,'welcome'):letterCard(2);
    if(p===1)art=letterCard(word?line+3:1);
    if(p===2)art=phrase(Array.from({length:word?1:line===1?4:2},()=>79),'prizeBurst');
  }
  if(u===1){
    if(/open|close/.test(lower))art=storyBook(lower.startsWith('open'));
    else if(/book,/.test(lower))art=phrase([1,3,4],'packUp');
    else if(!art){
      const id=/tooth|me too/.test(lower)?6:/pencil-case/.test(lower)?3:/pencil/.test(lower)?2:/ruler/.test(lower)?4:/rubber/.test(lower)?5:/book/.test(lower)?1:0;
      art=feature(id,/new/.test(lower)?'brandNew':'arrive');
    }
  }
  if(u===2){
    const num=numbers.findIndex(n=>lower.includes(n))+1;
    if(word&&num)art=countScene(num,p===0?16:17);
    else if(!word){
      const amount=p===0?(line===0?5:3):p===1?(line===0?10:8):line<2?2:line<4?4:6;
      art=countScene(amount,p===0?16:p===1?17:line<2?7:line<4?62:2);
    }
  }
  if(u===3){
    let colors=lower.match(/purple|green|blue|yellow|red|orange|pink|black/g);
    art=balloonScene(colors||[p===0?'green':'pink']);
    if(/up!/.test(lower))art=art.replace('balloonsYear','balloonsYear signalFlag');
  }
  if(u===4&&word&&/^(red|green)$/.test(lower))art=balloonScene([lower]);
  if(u===4&&!word){
    const ids=p===0?[[8],[10],[11],[9,11,8]][line]:p===1?[[12],[12],[8],[8]][line]:[11];
    art=phrase(ids,line===3&&p===1?'rollAway':'toyTrack');
  }
  if(u===5){
    const id=/monkey|swing/.test(lower)?19:/rabbit/.test(lower)?20:/elephant|walk|help|thank/.test(lower)?21:/kangaroo|jump/.test(lower)?22:/fish|swim/.test(lower)?23:/bird|fly/.test(lower)?24:18;
    const move=({18:'scamper',19:'swingBranch',20:'bounceOver',21:'stroll',22:'bounceOver',23:'swimBy',24:'flyBy'})[id];
    art=feature(id,move);
  }
  if(u===6){
    if(/andy/.test(lower))art=feature(0);
    else if(p===2){
      const pair=word?(/tall|big/.test(lower)?[66]:[69]):line===0?[67,66]:line===1?[68,69]:[66,67,68,69];
      art=phrase(pair,word&&/small|short/.test(lower)?'little':line===0?'shortTall':line===1?'bigSmall':'family');
    }else if(!art){
      const ids=/grandpa/.test(lower)?[64,65]:/baby/.test(lower)?[70]:/father/.test(lower)?[66]:[67];
      art=phrase(ids,'family');
    }
  }
  if(u===7){
    const id=/bedroom|sleep|sammy/.test(lower)?50:/kitchen|cook|eat/.test(lower)?51:/wash/.test(lower)?52:/tv/.test(lower)?61:/living/.test(lower)?49:/house/.test(lower)?48:7;
    art=/wash the dog/.test(lower)?phrase([52,71],'washPup'):feature(id);
    if(p===1&&!word&&line<2)art=locationScene(50,68,'behind');
  }
  if(u===8||u===9){
    if(u===8&&p===1)art=locationScene(0,1,lower.match(/\b(in|on|under|behind)\b/)[0]);
    else if(u===8&&p===0&&line===1)art=feature(54,'mystery');
    else if(u===8&&p===2&&word&&/^(wall|floor)$/.test(lower))art=`<div class="pointOut ${lower}"></div>`;
    else if(u===8&&p===0&&/room/.test(lower))art=phrase([50,53,54]);
    else if(u===8&&p===0&&line>=3)art=locationScene(50,0,'on');
    else if(u===9&&p===0&&line===2)art=phrase([56,57,58]);
    else if(u===9&&p===2&&(lower.includes('scared')||line===1))art=feature(26,'mystery');
    else if(u===9&&p===2&&line===3)art=feature(26,'scamper');
    else if(!word&&(u===9&&p>0||u===8&&p===2)){
      const id=/closet/.test(lower)?56:/fridge/.test(lower)?60:/chair/.test(lower)?54:/door/.test(lower)?55:/desk/.test(lower)?53:/bag/.test(lower)?0:/sink/.test(lower)?57:59;
      const pos=lower.match(/\b(in|on|under|behind)\b/)?.[0]||'behind';
      art=/floor/.test(lower)?feature(29,'scamper'):locationScene(id,u===8?29:26,pos);
    }else if(!art)art=feature(/chair/.test(lower)?54:/sofa/.test(lower)?49:/floor/.test(lower)?29:48);
  }
  if(u===10){
    if(p===0&&!word)art=feature(line===1?27:25,'bounceOver');
    if(p===1){
      const id=/cat|furry/.test(lower)?16:/spider|scary/.test(lower)?29:/rabbit|fast/.test(lower)?20:28;
      art=feature(id,id===20?'scamper':id===28?'stroll':'arrive');
    }
    if(p===2)art=/feed/.test(lower)?phrase([28,34],'feeding'):
      feature(/pet/.test(lower)?71:28,line===1?'rollAway':'stroll');
  }
  if(u===11&&!word){
    if(p===0)art=line===0?feature(30,'stroll'):line===1?caterpillarLunch():line===2?feature(30,'nap'):feature(31,'flyBy');
    if(p===1)art=phrase([[37,38,39],[37],[38,40],[78]][line],'serve');
    if(p===2)art=phrase([[74],[41],[42],[38,41,42]][line],'serve');
  }
  return [speaker,pose,art||feature(group[0])];
}
