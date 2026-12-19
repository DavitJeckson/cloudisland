// Each marker is aligned with the front path of a painted destination in atlas.png.
const hosts=[
  ['洛洛','Lolo',17.6,31.6],['松松','Pip',38.6,31.6],['橘子','Tango',61.8,31.6],['朵朵','Dot',82.5,31.6],
  ['巴迪','Buddy',83.1,53.5],['虎宝','Toby',61.7,53.5],['蜜糖','Honey',38.1,53.5],['栗栗','Hazel',16.8,53.5],
  ['绵绵','Mimi',16,77.2],['奇奇','Scout',38,77.2],['团团','Bamboo',62,77.2],['曲奇','Cookie',84.5,77.2]
].map(([name,role,x,y])=>({name,role,x,y}));
const piece=(i,cls='')=>`<img class="piece ${cls}" data-piece="${i}" src="${img['piece'+i]}" alt="" draggable="false">`;
const sunny=(i,cls='')=>`<img class="sunnyYear ${cls}" src="${img['sun'+i]}" alt="Sunny" draggable="false">`;
function phoneUnits(){
  return `<div class="mapTabs" aria-label="切换选课视图">
    ${['上册','下册','全岛地图'].map((t,i)=>button('mapTab:'+i,t)).join('')}</div>
    <div class="phoneStops">${schoolUnits.map((u,i)=>`<button data-a="phoneUnit:${i}" style="background-image:url(${img['site'+i]})">
      ${character(i)}<strong>${i+1}</strong><span>${u.place}</span>${unitLocked(i)?'<b class="lockMark">'+ic('lock')+'待解锁</b>':starLine(data.year[u.id].stars)}
    </button>`).join('')}</div>`;
}
function switchMapTab(tab){
  $('.islandYear').classList.toggle('atlasView',tab===2);
  $$('.mapTabs button').forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===tab)));
  $$('.phoneStops button').forEach((btn,i)=>btn.hidden=Math.floor(i/6)!==tab);
}
function map(){
  if(scene==='chat')clearChat();
  if(unitLocked(data.unit))data.unit=firstIncomplete();
  revision=-1;enter('map');
  app.innerHTML=`<div class="world islandYear">
    <header class="tophud"><div class="islandBrand"><img class="logo" src="${img.logo}" alt="云朵英语岛"><img class="gradeLogo" src="${img.grade1}" alt="一年级"></div>
      <nav>${button('wishTree',ic('star')+'<b>'+stars()+'</b><small>/ 36</small>','hud count','查看全岛星星')+
      button('festivals',ic('star')+'复习','hud')+button('album',ic('book')+'学习册','hud')+button('chat',ic('chat')+'问老师','hud pink')+round('mapScreen',screenActive()?'shrink':'expand',screenActive()?'退出全屏':'全屏','mapScreen')+round('setup','gear','设置','gear')}</nav>
    </header>
    ${phoneUnits()}
    <div class="mapField">
    <img class="island" id="atlas" src="${img.atlas}" alt="云朵英语岛，十二个学习地点" draggable="false">
    <canvas id="tide" aria-hidden="true" width="1672" height="941"></canvas>
    <div class="mapMotion" aria-hidden="true">
      ${piece(45,'northCloud')}${piece(45,'eastCloud')}${piece(45,'westCloud')}
      ${piece(46,'skyBalloon')}<div class="harbor">${piece(44)}</div>
      <i class="lampBeam"></i><i class="lampLight"></i>
      <i class="trainLight"></i>
    </div>
    ${towerClock()}

    <section class="stops" aria-label="一年级十二单元">${schoolUnits.map((unit,i)=>{
      const {x,y}=hosts[i],r=data.year[unit.id];
      return `<button data-a="select:${i}" class="spot${unitLocked(i)?' locked':''}" style="left:${x}%;top:${y}%" aria-label="${i+1} ${unit.place}，${unitLocked(i)?'待解锁':'已获 '+r.stars+' 星'}">
        <span class="hit"></span><span class="label"><strong>${i+1}</strong>${unit.place}${unitLocked(i)?ic('lock'):r.finished?ic('check'):''}</span>
        ${r.stars?starLine(r.stars):''}</button>`;
    }).join('')}</section>
    </div>
    <section id="unitDock" class="dock paper" aria-live="polite"></section>
    ${db?'':'<small class="noStore">浏览器未开放存档，仅本次有效</small>'}</div>`;
  switchMapTab(Math.floor(sel/6));
  selectUnit(sel);
  startIsland();
  music();
}
function selectUnit(index){
  if(!allowUnit(index))return;
  silence();
  data.unit=sel=index;
  const unit=unitAt(),r=yearProgress(),step=unit.parts[nextPart(unit,r)];
  $$('.phoneStops button').forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)));
  $$('.stops .spot').forEach((el,i)=>{
    el.classList.toggle('chosen',i===index);
    el.setAttribute('aria-pressed',String(i===index));
  });
  $('#unitDock').innerHTML=`<div class="buddy">${character(sel,'bob')}</div>
    <div class="intro"><div class="kicker"><span>${bookLabel(sel)}</span>${esc(unit.title)}</div>
      <div class="headline"><h1>${unit.place}</h1>${round('sample','sound','听听本课英语','demo')}</div></div>
    <div class="progressInfo">${step?`<b>${step.title} · ${r.pos}/${unit.steps.length}</b><progress max="${unit.steps.length}" value="${r.pos}"></progress>`:starLine(r.stars)}</div>
    ${button('album:'+sel,'选小节','hud chapters')}
    ${button('begin',ic('play')+(!step?'再玩一次':r.pos||r.seen||r.marks.some(Boolean)?'继续学习':'开始学习'),'primary start')}`;
  save();
}
// The painted clock has fixed hands. Cover just the dial inside its gold rim.
function towerClock(){
  const ticks=Array.from({length:12},(_,i)=>i%3
    ? `<path d="M0 -23v3" transform="rotate(${30*i})" stroke="#a86024" stroke-width="1.65"/>`
    : `<circle cy="-21.5" r="2.15" fill="#ce711a" transform="rotate(${30*i})"/>`);
  return `<svg id="towerClock" viewBox="-27 -27 54 54" preserveAspectRatio="none" role="img" stroke-linecap="round">
    <defs><radialGradient id="dialIvory"><stop offset=".72" stop-color="#fffef0"/><stop offset="1" stop-color="#ffe5a3"/></radialGradient></defs>
    <circle r="26.8" fill="url(#dialIvory)"/>${ticks.join('')}
    <path id="hourHand" d="M0 1V-12.5" stroke="#5d321c" stroke-width="4"/>
    <path id="minuteHand" d="M0 1V-18" stroke="#54301d" stroke-width="2.7"/>
    <path id="secondHand" d="M0 4V-20" stroke="#e54a23" stroke-width="1.35"/>
    <circle r="3" fill="#8a4119"/><circle r="1.4" fill="#ffcc4c"/>
  </svg>`;
}
let islandFrame=0,clockTimer=0;
function syncTowerClock(){
  clearTimeout(clockTimer);
  if(document.hidden||scene!=='map'||!$('#towerClock'))return;
  const now=new Date(),seconds=now.getSeconds(),minutes=now.getMinutes()+seconds/60;
  const hours=now.getHours()%12+minutes/60;
  $('#hourHand').setAttribute('transform',`rotate(${hours*30})`);
  $('#minuteHand').setAttribute('transform',`rotate(${minutes*6})`);
  $('#secondHand').setAttribute('transform',`rotate(${seconds*6})`);
  $('#towerClock').setAttribute('aria-label','电脑本地时间 '+now.toTimeString().slice(0,8));
  clockTimer=setTimeout(syncTowerClock,1000-now.getMilliseconds());
}
function stopIsland(){
  clearTimeout(clockTimer);
  clockTimer=0;
  if(islandFrame)cancelAnimationFrame(islandFrame);
  islandFrame=0;
}
// Each strip stays in open water on the atlas, clear of the rocks and little islands.
// The foreground has longer, deeper crests than the distant sea.
const seaBands=[
  [209,859,485],[605,848,439],[1000,864,454],
  [-26,883,230],[177,907,216],[34,940,189],[260,875,154],
  [1324,884,201],[1497,905,214],[1345,936,188],[1579,869,122],
  [-12,152,109],[-14,236,91],[-16,296,59],[-16,449,67],[-12,589,75],[-8,697,51],
  [1554,148,146],[1604,237,98],[1633,303,62],[1609,448,91],[1614,596,91],[1630,699,67]
];
function prepareWaves(c){
  function tint(x,width,color){
    const gradient=c.createLinearGradient(x,0,x+width,0);
    gradient.addColorStop(0,'transparent');
    gradient.addColorStop(.5,color);
    gradient.addColorStop(1,'transparent');
    return gradient;
  }
  return seaBands.map(([x,y,width])=>({
    x,y,width,shade:tint(x,width,'rgba(0,111,177,.47)'),foam:tint(x,width,'rgba(247,255,255,.97)')
  }));
}
function drawSeaWaves(c,waves,t){
  c.save();
  waves.forEach(({x,y,width,shade,foam},i)=>{
    const far=y<800,phase=t*(far ? .28 : .22)+i*.37,cycle=phase%1;
    const depth=far ? .72 : 1,travel=depth*(44*cycle-22);
    // Fade each wave in and out while it travels toward shore.
    const strength=Math.sin(cycle*Math.PI)**2;
    c.beginPath();
    for(let j=0;j<=32;j++){
      const u=j/32,angle=u*9+i*3.1;
      const px=x+u*width+depth*12*Math.sin(t+i);
      const py=y-travel+depth*(4*Math.sin(angle+t*1.65)+2*Math.sin(angle*2.2-t));
      if(!j)c.moveTo(px,py);else c.lineTo(px,py);
    }
    c.globalAlpha=strength;
    c.strokeStyle=shade;c.lineWidth=13*depth;
    c.stroke();
    c.strokeStyle=foam;c.lineWidth=4*depth;
    c.stroke();
  });
  c.restore();
}
// Rolling surf follows the front beach, with turquoise troughs below each foamy edge.
function drawBreakers(c,t,surfStep=7){
  c.save();
  for(let front=0;front<3;front++){
    const cycle=(t*.19+front/3)%1;
    const alpha=Math.min(1,cycle*6,(1-cycle)*5);
    const crest=x=>944-cycle*93+6*Math.sin(x*.043+t*1.8)+3*Math.sin(x*.088-t*2.3)
      +3*Math.sin(x*.014+t)+1.25*Math.sin(x*.21+t*3);
    const left=0,right=1672;
    const y0=944-cycle*93;
    const gradient=c.createLinearGradient(0,y0-6,0,y0+21);
    gradient.addColorStop(0,'#aaffef');
    gradient.addColorStop(.3,'#16cecf');
    gradient.addColorStop(.66,'#0385b7');
    gradient.addColorStop(1,'#0084bc00');
    c.beginPath();
    for(let x=left;x<=right;x+=4)c.lineTo(x,crest(x));
    c.globalAlpha=alpha*.86;c.lineWidth=3.8;c.strokeStyle='#fafff7';c.stroke();
    c.lineTo(right,y0+24);c.lineTo(left,y0+24);c.closePath();
    c.globalAlpha=alpha*.61;c.fillStyle=gradient;c.fill();
    // Small foam beads break up the rolling edge.
    for(let x=left;x<right;x+=surfStep){
      const sea=Math.sin(x*.046+t*1.55);
      if(sea<-.58)continue;
      const px=x+3*Math.cos(t*2+x);
      c.globalAlpha=alpha*(.48+.36*sea);
      oval(c,px,crest(px)+2*Math.sin(t*4+x),3.4+sea,2.6+sea,'#fff');
      if(sea>.26)oval(c,px-3,crest(px)+5+3*Math.sin(t*3+x),1.9,1.4,'#cbffff');
    }
  }
  c.restore();
}
const lightSea=()=>matchMedia('(pointer:coarse)').matches||((window.navigator?.hardwareConcurrency||8)<=4);
function startIsland(){
  const light=lightSea();
  syncTowerClock();
  const canvas=$('#tide'),c=canvas.getContext('2d'),actors=islandActors();
  const houses=islandHouses(c,actors);
  function village(t){
    const visitors=walkerPoses(actors,t);
    houses(t,visitors);
    islandWalk(c,actors,t,visitors);
  }
  if(!motionOK){
    Promise.allSettled(Object.values(actors.art).map(image=>image.decode())).then(()=>{
      if(canvas.isConnected)village(0);
    });
    return;
  }
  const waves=prepareWaves(c);
  // Segments break at the two bridges. Lateral offsets keep the glints in the channel.
  const streams=[
    [[869,137,17],[866,196,22],[837,219,11],[851,246,12],[824,259,14],[813,284,17]],
    [[825,329,12],[830,358,12],[863,375,11],[851,407,12],[834,418,14],[844,445,14],[817,461,14],[813,496,16]],
    [[838,544,13],[831,572,12],[854,589,13],[863,621,12],[827,634,13],[813,662,13],[838,683,17],[847,727,19],[814,752,22],[801,804,34]]
  ];
  const drops=streams.map(path=>path.flatMap(([x,y,w],j)=>{
    if(!j)return [];
    const [x0,y0,w0]=path[j-1];
    return Array.from({length:Math.round((y-y0)*.54)},()=>({x,y,w,x0,y0,w0,s:Math.random()*2-1,offset:Math.random(),speed:(48+Math.random()*35)/(y-y0)}));
  })).flat();
  const ripples=Array.from({length:light?150:430},(_,i)=>{
    const bank=i%5;
    const y=bank===0?82+Math.random()*42:bank<=2?858+Math.random()*80:160+Math.random()*612;
    const x=bank<=2?Math.random()*1672:bank===3?Math.random()*37:1635+Math.random()*37;
    return {x,y,o:Math.random()*6.28,w:3+Math.random()*16};
  }).filter(({x,y})=>y>130||x<154||x>1500||x>413&&x<1275&&y<91);
  let last=0,elapsed=0;
  const stroke=(x,y,dx,dy,alpha,width)=>{
    c.globalAlpha=alpha;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.stroke();
  };
  function frame(ms){
    islandFrame=requestAnimationFrame(frame);
    if(document.hidden||pop.open||timeLocked()||!canvas.offsetWidth||ms-last<(light?63:32))return;
    if(last)elapsed+=Math.min(ms-last,100)*.001;
    last=ms;
    const t=elapsed;
    c.clearRect(0,0,1672,941);c.lineCap='round';c.strokeStyle='#fff';
    drawSeaWaves(c,waves,t);
    drawBreakers(c,t,light?18:7);
    for(const {x,y,w,o} of ripples){
      const phase=t*1.9+o,life=Math.max(0,Math.sin(phase)),xx=x+Math.sin(phase)*9,yy=y+Math.cos(t*1.5+o)*4;
      stroke(xx,yy,w*life,.8,.8*life,1.8);
      if(w>16&&life>.78)stroke(xx+w*.5,yy-5,0,10,(life-.78)*4,1.8);
    }
    for(const d of drops){
      const f=(d.offset+t*d.speed)%1,dx=d.x-d.x0,dy=d.y-d.y0;
      stroke(d.x0+dx*f+d.s*(d.w0+(d.w-d.w0)*f),d.y0+dy*f,dx*.15,dy*.15,.87*Math.sin(f*Math.PI),1.9);
    }
    c.fillStyle='#fff';
    for(const [x,y,w] of [[866,196,28],[852,247,16],[856,403,20],[852,616,21],[844,725,24],[806,802,42]]){
      for(let i=0;i<20;i++){
        const f=(t*1.2+i*.31)%1;
        c.globalAlpha=1-f;c.beginPath();c.arc(x+Math.cos(i*4.5)*w*(1+f*.35),y-14*f*(1-f)*3+4*Math.sin(i),1.2+(i%4)*.76,0,Math.PI*2);c.fill();
      }
    }
    for(const [x,y] of [[230,324],[1340,339]]){
      for(let i=0;i<4;i++){
        const f=(t*.34+i*.25)%1;
        c.globalAlpha=.7*(1-f);c.beginPath();c.arc(x+f*23+5*Math.sin(3*f+i),y-f*58,3+f*11,0,Math.PI*2);c.fill();
      }
    }
    c.globalAlpha=1;
    village(t);
    islandFish(c,actors,t);
  }
  islandFrame=requestAnimationFrame(frame);
}
