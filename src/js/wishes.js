// Coordinates follow the canopy of the 1536 × 1024 painting. Lights are
// derived from the school record, so replaying a lesson can't earn extra lamps.
const wishIdeas=['一起去野餐','一起做蛋糕','一起看电影'];
// Centres and radii of leafy branch tips in the 1536 x 1024 painting.
const wishBoughs=[
  [414,178,89],[558,116,88],[678,156,87],[800,99,80],[922,138,92],[1080,171,90],
  [298,273,81],[470,247,78],[608,210,73],[737,212,71],[865,186,74],[1018,264,98],
  [1160,228,82],[1240,280,75],[209,394,75],[335,373,84],[474,330,87],
  [637,339,62],[812,326,62],[906,329,65],[1137,390,85],[1210,346,66],
  [1321,405,76],[239,485,58],[363,533,60],[514,554,53],[596,552,52],
  [933,559,50],[1010,540,55],[1120,528,69],[1256,489,62]
];
function wishLeaves(image){
  // Feather each tuft once. Rotate it as a unit around the inner end of its twig.
  return wishBoughs.map(([x,y,r],i)=>{
    const leaf=document.createElement('canvas');
    leaf.width=leaf.height=r*2;
    const ctx=leaf.getContext('2d');
    ctx.drawImage(image,x-r,y-r,r*2,r*2,0,0,r*2,r*2);
    const edge=ctx.createRadialGradient(r,r,0,r,r,r);
    edge.addColorStop(.52,'black');edge.addColorStop(1,'transparent');
    ctx.globalCompositeOperation='destination-in';
    ctx.fillStyle=edge;ctx.fillRect(0,0,2*r,2*r);
    const dx=(768-x)*.09,dy=y>460?-r:r*1.12;
    return (c,t)=>{
      const phase=1.48*t-x*.005+y*.003;
      const wind=.052*Math.sin(phase)+.017*Math.sin(2.4*t+i);
      c.save();
      c.translate(x+dx,y+dy);
      c.rotate(dy<0?-wind:wind);
      c.drawImage(leaf,-r-dx,-r-dy);
      c.restore();
    };
  });
}
// Narrow strips of open water, leaving the lighthouse, shore and tree roots still.
const wishWater=[
  [238,562,689],[18,534,704],[0,487,718],[78,427,737],[135,346,754],[142,252,772],
  [949,1297,689],[1003,1536,704],[1051,1536,721],[1088,1414,735],[1171,1428,752],[1258,1389,771]
];
function wishReflections(image){
  return wishWater.map(([x,right,y],i)=>{
    const w=right-x,strip=document.createElement('canvas');
    strip.width=w;strip.height=18;
    const ctx=strip.getContext('2d');
    ctx.drawImage(image,x,y-9,w,18,0,0,w,18);
    ctx.globalCompositeOperation='destination-in';
    for(const gradient of [ctx.createLinearGradient(0,0,0,18),ctx.createLinearGradient(0,0,w,0)]){
      gradient.addColorStop(0,'transparent');gradient.addColorStop(.18,'black');
      gradient.addColorStop(.82,'black');gradient.addColorStop(1,'transparent');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,w,18);
    }
    return (c,t)=>{
      const phase=t*1.42-y*.069+(i<6?0:1.2);
      const depth=(y-670)/105;
      c.drawImage(strip,x+(4+6*depth)*Math.sin(phase),y-9+(1+1.5*depth)*Math.cos(phase));
    };
  });
}
function wishRipples(c,t){
  c.save();
  wishWater.forEach(([left,right,y],i)=>{
    const depth=(y-675)/105;
    for(let j=0;j<6;j++){
      const phase=i*4.3+j*2.4;
      const swell=t*1.65+phase;
      const x=left+(right-left)*((j+.5)/6)+Math.sin(swell)*9;
      const h=y+5*Math.cos(phase)+Math.sin(swell*.8)*(1+depth);
      const w=(11+depth*17)*(1+.36*Math.cos(swell));
      const gold=Math.min(Math.abs(x-380),Math.abs(x-141))<46;
      c.globalAlpha=(.14+.46*(.5+.5*Math.sin(swell))**2)*(gold?1:.77);
      c.fillStyle=gold?'#ffefab':'#abf5ff';
      c.beginPath();
      c.moveTo(x-w,h+1);
      c.quadraticCurveTo(x,h-3-depth*2,x+w,h);
      c.quadraticCurveTo(x,h+1,x-w,h+1);
      c.fill();
    }
  });
  c.restore();
}
let wishFrame=0;
function stopWishBreeze(){
  if(wishFrame)cancelAnimationFrame(wishFrame);
  wishFrame=0;
}
function startWishBreeze(){
  const canvas=$('.wishBreeze'),image=$('.wishPainting img');
  if(!motionOK||!canvas||!image)return;
  function begin(){
    if(!canvas.isConnected||!image.naturalWidth)return;
    const c=canvas.getContext('2d');
    if(!c)return;
    const layers=[...wishLeaves(image),...wishReflections(image),...wishPendants()];
    let last=-Infinity;
    function paint(ms){
      if(!canvas.isConnected||!pop.open)return;
      wishFrame=requestAnimationFrame(paint);
      if(document.hidden||ms-last<40)return;
      last=ms;
      c.clearRect(0,0,1536,800);
      for(const sway of layers)sway(c,ms/1000);
      wishRipples(c,ms/1000);
    }
    paint(performance.now());
  }
  if(image.complete)begin();else image.addEventListener('load',begin,{once:true});
}
// Three lights per unit. Coordinates mark the suspension
// point, then the drop to the centre of the lamp and scale. Visible branches
// also have a top edge coordinate, measured across the limb from the knot.
const wishHangers=[
  [[692,99,78,.74],[790,65,71,.91],[893,130,76,.76]],
  [[406,168,73,.78],[523,122,83,.88],[608,187,80,.7]],
  [[997,168,77,.83],[1080,134,65,.72],[1161,195,85,.86]],
  [[721,207,91,.89],[809,179,65,.7],[933,254,70,.75]],
  [[294,253,75,.86],[380,297,66,.69],[470,291,94,.82]],
  [[1044,265,77,.9],[1144,306,78,.71],[1252,254,75,.8]],
  [[548,248,79,.69],[639,340,74,.85],[766,313,83,.76]],
  [[860,321,68,.77],[970,368,82,.7],[1099,355,77,.83]],
  [[192,386,76,.71],[275,357,67,.88],[345,390,90,.72]],
  [[1195,368,71,.84],[1269,396,102,.75],[1342,383,72,.71]],
  [[399,513,77,.82,401,495],[489,509,59,.73,501,486],[572,541,72,.94,568,501]],
  [[929,517,83,.9,926,476],[1025,502,77,.75,1008,484],[1081,474,73,.85,1077,455]]
].flat();
function wishPendants(){
  return Array.from(document.querySelectorAll('.wishPendant'),(pendant,i)=>{
    const [x,y,drop]=wishHangers[i];
    return (_,t)=>{
      // The wind arrives later at the far side of the canopy. Longer
      // pendulums lag behind the gust and oscillate more slowly.
      const wind=1.48*t-x*.005+y*.003-drop*.009;
      const swing=3.8*Math.sin(wind)+1.1*Math.sin(3.1*Math.sqrt(76/drop)*t+i);
      pendant.setAttribute('transform','rotate('+swing.toFixed(2)+')');
    };
  });
}
function wishBranchTie(dx,dy){
  const h=Math.hypot(dx,dy),angle=Math.atan2(dx,-dy)*180/Math.PI;
  // Show only the front of two coils, curling over the upper edge and
  // converging at the underside. The knot is also the pendulum's pivot.
  const wraps=[-3,2].map(x=>
    `M${x+1} ${-h} C${x-3} ${-h+1} ${x-3} -3 ${x} -1 L0 0`).join('');
  return `<g transform="rotate(${angle})" fill="none" stroke-linecap="round">
    <path d="${wraps}" stroke="#421b10" stroke-width="4.6" opacity=".75"/>
    <path d="${wraps}" stroke="url(#wishTwine)" stroke-width="2.7"/>
    <ellipse rx="4" ry="3.1" fill="url(#brass)" stroke="#613517"/>
  </g>`;
}
function starGarlands(total){
  const lights=wishHangers.map(([x,y,drop,size,topX,topY],i)=>{
    const on=i<total,cord=drop-39*size;
    // A loop wraps visible branches. Higher up, the cord disappears
    // into the dark underside of a leaf cluster.
    const knot=topX===undefined?'':wishBranchTie(topX-x,topY-y);
    return `<g transform="translate(${x} ${y})">${knot}
      <g class="wishPendant">
        <rect x="-1.55" width="3.1" height="${cord+1}" fill="url(#${knot?'brass':'wishCord'})"/>
        <g transform="translate(0 ${drop}) scale(${size})">
          <g class="wishLamp${on?' lit':''}" style="--lag:${i*.035}s;--phase:-${i*.41}s">
            ${on?'<circle class="wishLight" r="97" fill="url(#halo)"/>':''}
            <use href="#lampShape" y="4" fill="${on?'#b7510e':'#071332'}" opacity=".64"/>
            <circle cy="-36" r="4.2" stroke="url(#brass)" stroke-width="2.6" fill="none"/>
            <rect x="-7" y="-33" width="14" height="10" rx="3" fill="url(#brass)" stroke="#683f29" stroke-width="1.6"/>
            <use href="#lampShape" fill="url(#${on?'goldLamp':'blueLamp'})" stroke="url(#${on?'litRim':'coolRim'})" stroke-width="3.2"/>
            <path d="M-23 -5l12 -2q3 -1 5 -5l4 -9" stroke="${on?'white':'#c3f6ff'}" opacity=".84" stroke-width="3.6" fill="none" stroke-linecap="round"/>
            <path d="M14 16l1 8 -6 -3" stroke="${on?'#fffabb':'#82d5ff'}" opacity=".66" stroke-width="2.6" fill="none" stroke-linecap="round"/>
          </g>
        </g>
      </g>
    </g>`;
  }).join('');
  return `<svg viewBox="0 0 1536 1024" class="garlands" aria-hidden="true">
    <defs>
      <path id="lampShape" d="M-5 -26Q0 -37 5 -26L12 -13L27 -10Q38 -8 30 1L18 12L20 27Q21 36 12 31L0 24L-12 31Q-21 36 -20 27L-18 12L-30 1Q-38 -8 -27 -10L-12 -13Z"/>
      <linearGradient id="wishCord" x2="0" y2="1"><stop stop-color="#151f24" stop-opacity="0"/><stop offset=".31" stop-color="#966335"/><stop offset=".78" stop-color="#e6ae5d"/><stop offset="1" stop-color="#ffe599"/></linearGradient>
      <linearGradient id="wishTwine" x2="0" y2="1"><stop stop-color="#a56329"/><stop offset=".26" stop-color="#ffe593"/><stop offset=".76" stop-color="#eeb556"/><stop offset="1" stop-color="#9f501b"/></linearGradient>
      <linearGradient id="brass"><stop stop-color="#98501d"/><stop offset=".36" stop-color="#ffea94"/><stop offset=".7" stop-color="#e7a33e"/><stop offset="1" stop-color="#85411b"/></linearGradient>
      <radialGradient id="halo"><stop stop-color="#fffcc1"/><stop offset=".26" stop-color="#ffce39" stop-opacity=".82"/><stop offset=".56" stop-color="#ffa51c" stop-opacity=".32"/><stop offset="1" stop-color="#ff9414" stop-opacity="0"/></radialGradient>
      <linearGradient id="coolRim" x2=".25" y2="1"><stop stop-color="#fff2bd"/><stop offset=".52" stop-color="#88d4db"/><stop offset="1" stop-color="#4c83a5"/></linearGradient>
      <linearGradient id="litRim" x2=".25" y2="1"><stop stop-color="#fffdeb"/><stop offset=".6" stop-color="#fff68d"/><stop offset="1" stop-color="#ffb12e"/></linearGradient>
      <radialGradient id="blueLamp" cx=".42" cy=".32" r=".68"><stop stop-color="#5894ad" stop-opacity=".86"/><stop offset=".67" stop-color="#1d456d" stop-opacity=".9"/><stop offset="1" stop-color="#12244e"/></radialGradient>
      <radialGradient id="goldLamp" cx=".48" cy=".41" r=".6"><stop stop-color="#fffef1"/><stop offset=".52" stop-color="#fff57c"/><stop offset="1" stop-color="#ff9518"/></radialGradient>
    </defs>${lights}</svg>`;
}
function showWishTree(){
  const count=stars(),full=count===36,wish=full&&data.wish;
  const title=!full?'还差 '+(36-count)+' 颗星，就能许愿啦！':wish?.granted?'我的愿望实现啦！':wish?'我的小愿望':'整棵树都亮啦！';
  const note=wish?'“'+wish.text+'”':full?'许一个愿望，请家人帮你实现吧！':'每得一颗星，点亮一盏灯。集满后，家人帮你实现一个愿望。';
  const action=!full?button('close','继续加油','sky'):wish?.granted?button('close','谢谢家人','primary'):
    wish?button('wishParent','家长确认','sky'):button('wishWrite','许个愿望','primary');
  modal(`<div class="wishScene">
    <div class="wishPainting"><img src="${img['wish-tree']}" alt="海边的愿望树"><canvas class="wishBreeze" width="1536" height="800" aria-hidden="true"></canvas>${starGarlands(count)}</div>
    <header><div><h2>愿望树</h2><span>${ic('star')} ${count} / 36</span></div>${round('close','close','关闭愿望树')}</header>
    <div class="wishRibbon">${sunny(full?5:1)}
      <div><b>${esc(title)}</b><p>${esc(note)}</p></div>${action}</div>
  </div>`,'wishView');
  startWishBreeze();
  if(count)notes(full?[523,659,784,1046,1318,1568]:[784,988,1175],.115,.04);
}
function wishAction(k,i){
  if(!pop.open||stars()!==36||data.wish?.granted)return;
  if(k==='wishPick'){
    if($('#wishText')&&wishIdeas[i])$('#wishText').value=wishIdeas[i];
    return;
  }
  if(k==='wishSave'){
    const text=$('#wishText')?.value.trim();
    if(!text)return toast('选一个愿望，或者写下来吧。');
    data.wish={text,granted:false};
    save();return showWishTree();
  }
  if(k==='wishGrant'){
    const answer=$('#wishAnswer');
    if(!answer||!data.wish)return;
    if(Number(answer.value)!==Number(answer.dataset.product)){
      answer.select();return toast('请家长再算一次。');
    }
    data.wish.granted=true;save();return showWishTree();
  }
  const writing=k==='wishWrite';
  if(!writing&&!data.wish)return;
  const a=12+Math.floor(Math.random()*17),b=3+Math.floor(Math.random()*6);
  modal(`<div class="modalTitle"><h2>${ic('star')}${writing?'许一个小愿望':'愿望兑现卡'}</h2>${round('wishTree','close','返回愿望树')}</div>
    ${writing?`<p>和家人商量好，选一个或自己写。</p>
      <div class="row">${wishIdeas.map((s,j)=>button('wishPick:'+j,s)).join('')}</div>
      <input id="wishText" aria-label="我的愿望" autocomplete="off" maxlength="30" placeholder="我想……" value="${esc(data.wish?.text)}">
      <small>${db?'只在本机保存。':'本次关闭页面后不会保留。'}不要填写姓名、地址或电话。</small>
      <div class="row">${button('wishSave','挂上愿望','primary')}</div>`:
      `<p>36 盏灯全亮了！孩子的愿望是</p>
      <blockquote>${esc(data.wish.text)}</blockquote>
      <p>请家长在愿望实现后确认。每棵树只兑现一次。</p>
      <label for="wishAnswer">家长验证　${a} × ${b} = ?</label>
      <input id="wishAnswer" inputmode="numeric" maxlength="3" autocomplete="off" data-product="${a*b}">
      <div class="row">${button('wishWrite','修改愿望')+button('wishGrant',ic('check')+'已实现','primary')}</div>`}
    `,'wishCard');
  const field=$(writing?'#wishText':'#wishAnswer');
  field.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();wishAction(writing?'wishSave':'wishGrant')}
  };
}
