// Each entry is an independent painted prop. Mirrors the sprite sheets in scripts/art.cjs.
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
  'mr leo','miss gao','guest','bike','chicken','french fries','water','star',
  'sunrise','afternoon','rainbow','rain','bridge','bus','shoes','box','picture','clock',
  'open book','books','badge','magnifier','gift','medal','clap','thumbs up','yarn','lettuce',
  'sleep','paw','music','hungry','chopsticks',
  'hand up','me','point','look','scared','sorry','bored','can',
  'wall','river','handshake','kite','palette','scales','heart','hourglass',
  'run','walk','jump','swim','swing','fly','stand up','sit down',
  'floor','wardrobe','high kite','tail','a yellow cat','a red dog','a blue eraser','a green book'
];
const paintIndex=new Map(propsByName.map((name,i)=>[name,i]));
function pictureFor(en){
  const name=en.toLowerCase();
  return paintIndex.get(name)??({eraser:5,erasers:5,pencils:2,here:105,'here!':105,i:106,"i'm":106,my:0,you:107,your:107,see:108,pet:101,feed:99,open:90,close:1,'have fun':79,'a house':48,'a plane':8,'a bird':24,'the bird':24,'on the bed':50,'under the desk':53,'behind the door':55,'in the pencil case':3,room:48,bedroom:50,'living-room':49,juice:37,'watch tv':61})[name];
}
// The curriculum keeps compact cue codes. Resolve them only for display.
const cuePieces={
  '🌅':80,'🙋':105,'👨‍🏫':72,'👩‍🏫':73,'🌤':81,'🚢':44,'🏷':92,'👉':107,'📛':92,'🚀':79,'👍':97,'👌':97,'🌟':79,'☀':81,
  '🎒':0,'📘':1,'✏':2,'✨':79,'👝':3,'📏':4,'🧽':5,'📖':90,'📕':1,'🐶':17,'🧸':7,'🐱':16,'🎎':62,'🐾':101,'📚':91,'👀':108,'🐈':16,
  '❤':119,'🌈':82,'📗':136,'🎈':47,'🙏':110,'🎨':117,'💚':119,'✈':8,'🚗':9,'🧩':10,'🚂':11,'🚌':85,'🛴':12,'➰':13,'🧢':14,'⌚':15,'🐒':19,
  '🌧':83,'🙅':110,'🦁':18,'🐰':20,'🐘':21,'💪':112,'🐦':24,'🏃':121,'🚶':122,'🐟':23,'🏊':124,'🌉':84,'🌊':114,'🐇':20,
  '👨':66,'👩':67,'👦':68,'👧':69,'👶':70,'👴':64,'👵':65,'👇':107,'🐭':26,'☝':105,'🏠':48,'🎁':94,'⚖':118,'🙈':19,'🤝':115,
  '🛋':49,'🛏':50,'🍳':51,'🚿':52,'📥':87,'👣':122,'💤':100,'🍽':59,'🥘':51,'💦':57,'📺':61,'⏳':120,'😴':111,'🎉':95,'⭐':79,'📝':53,
  '🚪':55,'🔎':93,'🧱':113,'🕰':89,'🕷':29,'📦':87,'🖼':88,'🚰':57,'🚽':58,'🧊':60,'😨':109,'🏡':48,'🦆':25,'🐸':27,'🐢':28,'🥬':99,
  '🧶':98,'💬':25,'🎵':102,'🍇':32,'🍌':33,'🍎':34,'🍊':35,'🍰':36,'😋':103,'🧃':37,'🍵':39,'🥛':38,'💧':78,'🍪':40,'🍜':43,
  '🍔':41,'🍦':42,'🍗':76,'🍟':77,'👟':86,'🥢':104,'⏰':89,'🏅':95,'👏':96,'🎭':10,'🧍':127,'风筝':116,'袋鼠':22,'椅子':54
};
const cuePaint={'🟣':'9750d1','🔵':'2686ed','🟢':'34bd58','🟡':'ffdb32','🟠':'ff8627','🔴':'ef3d3d','💗':'ff85bb','⚫':'292234','🟫':'ab6846'};
const cueLetters={'🟰':'=','➕':'+','⬆':'↑','⬇':'↓','🆘':'SOS','✅':'✓','❌':'×','❓':'?','🔤':'ABC','↔':'⟷','➡':'→','↘':'&#8600;&#65038;','🔁':'↻','💭':'…'};
function cueArt(value){
  const combined={'🟡🐱':133,'🔴🐶':134,'🔵🧽':135,'🟢📗':136,'🧍⬆️':127,'椅子⬇️':128};
  if(combined[value]!==undefined)return piece(combined[value],'cardArt');
  return esc(String(value)).replace(/\uFE0F/g,'').replace(/👨‍🏫|👩‍🏫|风筝|袋鼠|椅子|\p{Extended_Pictographic}/gu,key=>{
    if(key==='🚀'||key==='👌')return praiseCard(key==='🚀');
    if(cuePieces[key]!==undefined)return piece(cuePieces[key],'cardArt');
    if(cuePaint[key])return '<span class="paintDot" style="--ink:#'+cuePaint[key]+'"></span>';
    if(cueLetters[key])return '<span class="signLetter">'+cueLetters[key]+'</span>';
    return sunny(key==='👋'?1:5,'cardArt');
  });
}
// Small silhouette cues for words that used to share artwork.
function praiseCard(rocket){
  const shape=rocket?
    '<g transform="rotate(34 32 32)" stroke="#854526" stroke-width="2.5" stroke-linejoin="round"><path fill="#ffb331" d="M24 45Q24 57 32 62Q41 55 40 45Z"/><path fill="#ff694c" d="M21 31Q9 35 11 51L25 44H39L53 51Q55 35 43 31Z"/><path fill="#fff5d7" d="M32 2Q12 19 24 47H40Q52 19 32 2Z"/><path fill="#ff6351" d="M32 2Q25 8 23 16H41Q39 8 32 2Z"/><circle fill="#4dc9ec" cx="32" cy="28" r="7"/><path d="M29 27L31 25" stroke="white" stroke-linecap="round"/></g>':
    '<g stroke="#93491d" stroke-width="2.5" stroke-linejoin="round"><path fill="#ffcc77" fill-rule="evenodd" d="M23 54Q4 47 7 32Q9 22 21 24L16 13Q14 6 20 6Q25 6 30 21L30 8Q30 1 36 2Q41 3 40 22L47 11Q52 6 55 12Q57 15 51 24L55 21Q62 21 59 28L52 40Q49 49 44 54ZM18 34C15 42 27 46 31 39C35 32 22 27 18 34Z"/><rect x="20" y="51" width="27" height="10" rx="4" fill="#47b893"/></g>';
  return '<svg class="cardArt" viewBox="0 0 64 64" aria-hidden="true">'+shape+'</svg>';
}
function objectCard(en,icon){
  if(en==='far'||en==='across'){
    const scene=en==='far'
      ?'<path fill="#8fd26a" d="M1 48Q18 31 33 39Q49 30 63 40V56H1Z"/><path fill="#f7ce83" d="M8 56L49 35H54L22 56Z"/><path fill="#fff1b3" stroke="#a85527" stroke-width="2" d="M44 26H59V36H44Z"/><path fill="#ef6350" d="M40 27L51 17L63 27Z"/><circle fill="#ffb32d" cx="10" cy="41" r="7"/>'
      :'<path fill="#52bcee" d="M17 4Q30 19 17 34T17 60H46Q33 48 46 34T46 4Z"/><path stroke="#fff" stroke-width="3" fill="none" d="M26 41q4-4 8 0t8 0M23 49q4-4 8 0t8 0"/>';
    return '<svg class="cardArt" viewBox="0 0 64 64" aria-hidden="true">'+scene+
      '<path stroke="#663e26" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="#ffbf39" d="'+
      (en==='far'?'M5 23L29 11L26 5L42 8L34 23L31 17L8 29Z':'M4 22H46V14L61 26L46 38V30H4Z')+'"/></svg>';
  }
  if(en==='Super!'||en==='OK!')return praiseCard(en==='Super!');
  if(en==='my')return '<span class="myBag">'+piece(0,'cardArt')+'<b>Sunny</b></span>';
  if(en==='orange'&&icon==='🟠')return cueArt(icon);
  if(en==='Goodbye!'||en==='Hi!')return sunny(1,'cardArt');
  if(/^[A-Z], /.test(en))return '<span class="signLetter">'+esc(en.replaceAll(', ',''))+'</span>';
  const i=pictureFor(en);
  return i===undefined?cueArt(icon):piece(i,'cardArt');
}
function airForSet(i){
  const outdoor=[0,2,3,5,6,10,11].includes(i);
  return (outdoor?piece(45,'passingCloud'):'')+(i===0||i===11?piece(44,'passingBoat'):'')+
    (i===3?piece(46,'passingSky'):'')+
    Array.from({length:18},(_,j)=>`<i style="left:${j*71%100}%;top:${j*37%76}%;animation-delay:-${j*.42}s"></i>`).join('');
}
// Stage coordinates are relative to the space between the speaking characters.
function propScene(ids,action='arrive',counts){
  return `<div class="arrangement ${action}" style="--many:${ids.length}">${ids.map((id,i)=>
    `<span style="--i:${i}">${piece(id)}${counts?`<b class="itemCount">${counts[i]}</b>`:''}</span>`).join('')}</div>`;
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
function storyBook(open){
  return `<div class="storyBook ${open?'opening':'closing'}"><div class="leaf">${piece(16)}</div>
    <div class="cover">${piece(1)}<div class="leaf">${piece(17)}</div></div></div>`;
}
function caterpillarLunch(){
  return `<div class="lunch">${propScene([32,33,34,35,36],'snackTrain')}${piece(30,'eater')}</div>`;
}
function narrateScene(t,fraction){
  const beat=fraction<.32?0:fraction<.65?1:2;
  if(!motionOK||!beat||t.beat===beat)return;
  t.beat=beat;
  const line=Math.floor((t.part.lines.length-1)*beat/2);
  const [,pose,art]=playMoment(t.part,1,line,t.part.lines[line]);
  $('#filmKid').src=img['sun'+pose];
  $('#actionArt').innerHTML=art;
}
function practiceArt(cue){
  if(typeof cue==='number')return propScene([cue]);
  if(Array.isArray(cue))return propScene(cue);
  if(typeof cue==='string')return '<div class="sceneSign">'+cueArt(cue)+'</div>';
  if(cue.pos)return locationScene(cue.ref,cue.moving,cue.pos);
  if(cue.n)return countScene(cue.n,cue.id);
  if(cue.items)return propScene(cue.items,cue.action,cue.counts);
  return propScene([cue.id],cue.action);
}
function playMoment(part,phase,line,[en,,cue]){
  if(phase===3)return ['together',5,propScene([79,79,79],'prizeBurst')];
  if(!phase)return ['teacherSpeaks',3,practiceArt(part.lines[0][2])];
  const word=line<0,lower=en.toLowerCase();
  const guide=teacherLine(part,line);
  let pose=/^(Hi|Good|Hello|Here)/.test(en)?1:/jump|fun|love|great/i.test(en)?5:guide?0:2;
  let art=practiceArt(word?(pictureFor(en)??cue):cue);
  if(/^good morning/i.test(en))art=practiceArt('🌅');
  if(/^here[!,]/i.test(en))art=practiceArt('🙋');
  if(/^sorry, bobby/i.test(en))art=propScene([21,47],'welcome');
  if(/^(open|close)( your book)?\.?$/i.test(en))art=storyBook(lower.startsWith('open'));
  if(/^a (little caterpillar|grape,)/i.test(en))art=caterpillarLunch();
  if(['colours','like','rainbow'].includes(part.id)){
    const colors=lower.match(/\b(purple|green|blue|yellow|red|orange|pink|black)\b/g);
    if(colors&&(!word||colors[0]===lower)&&!lower.includes('pencil'))art=balloonScene(colors);
  }
  if(word&&/^(in|on|under|behind)$/.test(lower)){
    const game=part.games.find(g=>g.type==='place');
    if(game)art=locationScene(game.ref,game.moving,lower);
  }
  if(word&&/^\d+$/.test(cue)&&/^(one|two|three|four|five|six|seven|eight|nine|ten)$/.test(lower))art=countScene(+cue,16);
  return [guide?'teacherSpeaks':'sunnySpeaks',pose,art];
}
