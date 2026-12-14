// All coordinates use the same 1672 × 941 atlas as the roads. Keep the scenery
// behind the walkers and the buttons, and share the island's animation clock.
function islandHouses(c,{art}){
  const atlas=art.atlas=$('#atlas');
  const props={};
  for(const name of ['bag','book','plane','monkey','grandpa','grandma','father','mother',
    'guest','desk','mouse','puppy','tea','caterpillar','butterfly']){
    const key='piece'+paintIndex.get(name);
    if(!art[key]){
      art[key]=new Image();
      art[key].src=img[key];
    }
    props[name]=art[key];
  }
  const {sin,cos,PI}=Math;
  function ease(x){
    x=Math.max(0,Math.min(x,1));
    return x*x*(3-2*x);
  }
  function during(t,start,end,fade){
    return ease((t-start)/fade)*ease((end-t)/fade);
  }
  function near(actor,x,y,radius){
    return ease(1-Math.hypot(actor.x-x,actor.y-y)/radius);
  }
  // Pivot at the bottom of a prop, so it stays planted while leaning.
  function prop(name,x,y,size,angle=0,flip=false){
    const a=props[name];
    if(!a.naturalWidth||size<=0)return;
    c.save();c.translate(x,y);c.rotate(angle);
    if(flip)c.scale(-1,1);
    c.drawImage(a,-size/2,-size,size,size);
    c.restore();
  }
  function glint(x,y,r){
    if(r<.1)return;
    c.save();c.translate(x,y);c.scale(r,r);
    c.beginPath();c.moveTo(0,-1.25);
    for(let i=0;i<4;i++){
      c.quadraticCurveTo(.09,-.09,1.25,0);
      c.rotate(PI/2);
    }
    c.fillStyle='#fffbd8';c.fill();
    c.restore();
  }

  // 2. Open your book! Swing the cover across the spine, then turn two pages.
  function treehouse(t){
    const phase=(t+.9)%8.7;
    const open=during(phase,.5,7,.9);
    c.save();c.translate(619,215);c.rotate(.14*sin(2.1*t));
    prop('bag',0,44,47);
    c.restore();
    c.save();c.translate(678-open*15,209);
    oval(c,0,1,18+open*17,4,'#54220d66');
    function leaf(width,rise,cover){
      if(Math.abs(width)<.02)return;
      c.save();c.scale(width,1);
      c.beginPath();c.moveTo(0,0);
      c.quadraticCurveTo(10,-7-rise,31,-4-rise);
      c.lineTo(31,-34-rise);c.quadraticCurveTo(13,-38-rise,0,-30);
      c.closePath();
      const shade=c.createLinearGradient(0,0,31,0);
      shade.addColorStop(0,cover?'#134382':'#d88e44');
      shade.addColorStop(.26,cover?'#276dba':'#ffe8af');
      shade.addColorStop(.82,cover?'#3a9bde':'#fffdeb');
      shade.addColorStop(1,cover?'#235591':'#ffdf8c');
      c.fillStyle=shade;
      c.lineWidth=cover?3:2;c.strokeStyle=cover?'#113e89':'#904822';
      c.stroke();c.fill();
      if(cover){
        c.strokeStyle='#ffc853';c.lineWidth=1.6;
        c.strokeRect(5,-29-rise,22,21);
        glint(16,-19-rise,7);
      }else{
        c.strokeStyle='#efa33b';c.lineWidth=2;
        for(let y=-23;y<=-10;y+=6){
          c.beginPath();c.moveTo(5,y);c.quadraticCurveTo(14,y-4-rise,25,y-3-rise);c.stroke();
          c.strokeStyle='#9dbdda';
        }
      }
      c.restore();
    }
    leaf(1.1,0,true);leaf(1,1,false);
    const hinge=cos(PI*open);
    leaf(hinge*1.1,10*sin(PI*open),true);
    if(hinge<0)leaf(hinge,10*sin(PI*open)+1,false);
    for(const at of [2,4.3]){
      const p=(phase-at)/1.35;
      if(p>0&&p<1)leaf(cos(PI*p),1+14*sin(PI*p),false);
    }
    c.restore();
  }

  // 4. Two balloons on the bandstand rise and descend on different lengths of string.
  function bandstand(t){
    function balloon(x,y,anchor,r,light,mid,dark){
      c.beginPath();c.moveTo(anchor,260);
      c.quadraticCurveTo((anchor+x)/2+9*sin(t*2),y+(260-y)*.62,x,y+r);
      c.lineWidth=2;c.strokeStyle='#ffecbf';c.stroke();
      const paint=c.createRadialGradient(x-r*.4,y-r*.55,0,x,y,1.2*r);
      paint.addColorStop(0,light);paint.addColorStop(.58,mid);paint.addColorStop(1,dark);
      oval(c,x,y+r*1.13,r*.17,r*.14,dark);
      oval(c,x,y,r,r*1.12,paint);c.strokeStyle=dark;c.lineWidth=1.1;c.stroke();
      c.save();c.translate(x-r*.4,y-r*.6);c.rotate(.78);
      oval(c,0,0,r*.17,r*.32,'#ffffffdf');c.restore();
    }
    balloon(1400+8*sin(1.3*t),197+36*cos(t*1.16),1384,14,'#d4ff98','#34dc6e','#00935c');
    balloon(1349+10*cos(t*1.18),180-47*sin(t*.87),1369,17,'#ffb4ac','#ff404b','#ca1239');
  }

  // 5. Keep the brass rim still while the spokes turn. A toy plane takes off
  // from behind the train roof and flies out over the sea.
  function toyShop(t){
    if(!atlas.naturalWidth)return;
    c.save();c.translate(1374,462);
    c.beginPath();c.arc(0,0,19.2,0,2*PI);c.clip();
    c.rotate(t*1.4+.55*sin(t*2));
    c.drawImage(atlas,1353,441,42,42,-21,-21,42,42);
    c.restore();
    const p=(t+1.1)%9.5;
    if(p>=4.6)return;
    const u=p/4.6;
    // Climb after clearing the completed rainbow lesson's longer nameplate.
    const arc=2*PI*(u-.08);
    const x=1448+280*u,y=383-64*sin(arc)-31*u;
    c.save();
    c.beginPath();c.moveTo(1360,270);c.lineTo(1672,270);c.lineTo(1672,470);
    c.lineTo(1510,470);c.lineTo(1506,357);c.lineTo(1454,330);
    c.lineTo(1420,331);c.lineTo(1370,354);c.closePath();c.clip();
    c.translate(x,y);c.rotate(-.48*cos(arc)-.08);
    const size=52-20*ease((u-.5)*2);
    prop('plane',0,size/2,size,0,true);
    oval(c,size*.4,0,1.8,3+9*Math.abs(sin(t*34)),'#fffcd19c');
    c.restore();
  }

  // 6. The monkey swings farther as the ginger cat approaches the hut.
  function hut(t,cat){
    const angle=(.41+.31*near(cat,936,527,102))*sin(t*2.68);
    oval(c,1020-43*sin(angle),461,16,3,'#5126135e');
    c.save();c.translate(1020,401);c.rotate(angle);
    prop('monkey',0,59,63,0,true);
    c.restore();
  }

  // 7. Parents and grandparents take turns at the two windows.
  function family(t){
    const phase=(t+2.6)%18,round=phase%9;
    const elders=phase>9;
    function windowGuest(name,x,y,delay){
      const up=during(round,.3+delay,7.9-delay,.9);
      if(!up)return;
      c.save();
      c.beginPath();c.roundRect(x-17,y-37,34,37,[15,15,0,0]);c.clip();
      c.globalAlpha=up;
      c.fillStyle='#a34928';c.fillRect(x-17,y-37,34,37);
      prop(name,x,y+16+34*(1-up)+sin(t*3+delay*4),51,.055*sin(t*2.3+delay));
      c.restore();
    }
    windowGuest(elders?'grandma':'mother',563,452,0);
    windowGuest(elders?'grandpa':'father',710,451,.63);
    const love=during(round,2,6.6,.75);
    if(!love)return;
    for(let i=0;i<2;i++){
      const u=((round-2)/2.3+i*.5)%1;
      c.save();c.translate(637+(i?11:-11)*u,391-u*42);
      c.globalAlpha=love*sin(PI*u);
      const scale=.72-.32*u;c.scale(scale,scale);
      c.beginPath();c.moveTo(0,12);
      c.bezierCurveTo(-28,-4,-10,-21,0,-10);
      c.bezierCurveTo(10,-21,28,-4,0,12);
      c.fillStyle='#ff4270';c.fill();c.strokeStyle='#fff3dd';c.lineWidth=2.6;c.stroke();
      c.restore();
    }
  }

  // 8. The two door panels slide apart to greet the passing rabbit.
  function cottage(t,rabbit){
    if(!atlas.naturalWidth)return;
    const welcome=Math.max(near(rabbit,426,425,157),during((t+7.5)%13,1,6,1.3));
    if(!welcome)return;
    c.save();
    c.beginPath();c.roundRect(301,425,37,50,[18,18,0,0]);c.clip();
    const room=c.createLinearGradient(0,425,0,475);
    room.addColorStop(0,'#612d25');room.addColorStop(1,'#ffaf53');
    c.fillStyle=room;c.fillRect(301,425,37,50);
    const step=ease((welcome-.48)/.5);
    if(!step)prop('guest',319,471,40,.07*sin(t*3),true);
    const slide=19*ease(welcome*1.7);
    c.drawImage(atlas,300,424,20,52,300-slide,424,20,52);
    c.drawImage(atlas,320,424,20,52,320+slide,424,20,52);
    c.restore();
    if(!step)return;
    oval(c,320,472,16,3,'#57290d55');
    prop('guest',319,471+4*step,40+14*step,.07*sin(t*3),true);
  }

  // 9. The book jumps from the floor onto the desk, then drops into the bag.
  function study(t){
    const p=(t+1.9)%10.8;
    const up=ease((p-1.5)/1.1),inBag=ease((p-5)/1.1);
    const x=240+51*up-49*inBag;
    const jump=sin(up*PI)+sin(inBag*PI);
    const y=694-37*up+37*inBag-36*jump;
    oval(c,291,695,26,4,'#6e381849');
    prop('desk',293,700,61);
    if(inBag<1)prop('book',x,y,32-16*ease((inBag-.8)*5),-.28+.45*up+.75*jump);
    const arrive=ease((p-3.5)/.8),leave=ease((p-8)/1.3);
    const pack=arrive-leave;
    if(pack){
      const pop=during(p,5.74,6.52,.38);
      prop('bag',240,698,pack*(47+6*pop),-.07*sin(p*4));
      glint(222,661,pop*9);
    }
    if(leave)prop('book',240,694,32*leave,-.28);
  }

  // 10. The cheese is part of the painting. Redraw just its silhouette in
  // front of the mouse so the animal can really hide behind it.
  function cheeseHouse(t){
    if(!atlas.naturalWidth)return;
    const p=(t+5.4)%11.8;
    const peek=during(p,.4,3.2,.84);
    const out=during(p,3.35,10.9,2.7);
    if(!peek&&!out)return;
    const running=out>0&&out<1;
    const x=722-119*out,y=698-25*peek-6*(running?Math.abs(sin(t*10)):0);
    oval(c,x,696,13,3,'#75391955');
    prop('mouse',x,y,42,.06*sin(t*5),p<7.3);
    c.save();
    c.beginPath();c.moveTo(683,670);c.lineTo(731,660);c.lineTo(747,667);
    c.lineTo(746,702);c.lineTo(682,710);c.closePath();c.clip();
    c.drawImage(atlas,680,656,70,56,680,656,70,56);
    c.restore();
  }

  // 11. The puppy wakes up in the shop window when the ducks come round.
  function petShop(t,duck){
    if(!atlas.naturalWidth)return;
    const awake=near(duck,1132,745,170);
    if(!awake)return;
    const jump=sin(PI*awake);
    c.save();c.beginPath();c.rect(950,633,49,49);c.clip();
    prop('puppy',975,715-34*awake-12*jump,51,-.1*sin(3*t));
    c.restore();
    c.drawImage(atlas,950,674,49,10,950,674,49,10);
    if(awake>.8){
      const glimmer=sin(t*2.8)**6*ease((awake-.8)/.2);
      glint(1053,563,8*glimmer);
    }
  }

  // 12. A hungry caterpillar visits the icing and turns into a butterfly.
  function cafe(t){
    prop('tea',1520,685,33);
    for(let i=0;i<2;i++){
      const u=(t*.47+i*.5)%1;
      c.save();c.globalAlpha=.8*sin(u*PI);
      const x=1517+6*sin(u*5),y=659-u*31;
      c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x-8,y-8,x+8,y-8,x+1,y-16);
      c.strokeStyle='#ffffef';c.lineWidth=2.6;c.stroke();c.restore();
    }
    const p=(t+.5)%13.5;
    const creep=ease(p/5.3),change=ease((p-5.4)/.72);
    const x=1335+63*creep,y=605-11*sin(PI*creep)-5*creep;
    if(change<1){
      const stretch=sin(p*9)*sin(PI*creep);
      prop('caterpillar',x+stretch*2,y,44-24*change+2*stretch,.1*stretch);
    }
    const burst=during(p,5.4,6.9,.72);
    if(burst){
      for(let i=0;i<6;i++){
        const a=i*PI/3,d=15+26*(p-5.4);
        glint(x+d*cos(a),y-20+.7*d*sin(a),burst*7);
      }
    }
    if(change){
      const fly=ease((p-6)/6.5);
      c.save();
      const rise=sin(PI*ease((fly-.26)/.74));
      c.translate(x+160*fly,y-16-35*rise+5*sin(t*4));
      c.rotate(.27*sin(t*2));c.scale(.37+.63*Math.abs(cos(9*t)),1);
      prop('butterfly',0,21,47*change*(1-ease((p-11.6)/1.15)));
      c.restore();
    }
  }

  return (time,visitors)=>{
    const cat=visitors.find(a=>a.row===2);
    const duck=visitors.find(a=>a.row===3),rabbit=visitors.find(a=>a.row===4);
    c.save();
    c.imageSmoothingQuality='high';
    treehouse(time);
    bandstand(time);
    toyShop(time);
    hut(time,cat);
    family(time);
    cottage(time,rabbit);
    study(time);
    cheeseHouse(time);
    petShop(time,duck);
    cafe(time);
    c.restore();
  };
}
