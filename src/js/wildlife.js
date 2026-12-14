// Road points are foot positions in the coordinate system of the painted atlas.
// Interpolate the bends once, then walk by distance rather than by waypoint index.
function footpath(points){
  const path=[{x:points[0][0],y:points[0][1],d:0}];
  for(let i=0;i<points.length-1;i++){
    const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];
    for(let j=1;j<=12;j++){
      const t=j/12;
      const at=k=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k])));
      const x=at(0),y=at(1),prev=path.at(-1);
      path.push({x,y,d:prev.d+Math.hypot(x-prev.x,y-prev.y)});
    }
  }
  const length=path.at(-1).d;
  function point(distance){
    const i=path.findIndex(p=>p.d>=Math.min(length,distance));
    if(i<=0)return path[0];
    const a=path[i-1],b=path[i],t=(distance-a.d)/(b.d-a.d);
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
  }
  return {length,point};
}
function islandActors(){
  const art={};
  for(const id of ['stroll','piece20','piece23','piece31']){
    art[id]=new Image();
    art[id].src=img[id];
  }
  const ducks=footpath([[1259,596],[1245,610],[1212,634],[1215,658],[1231,693],[1228,716],[1205,739],[1179,747],[1140,752]]);
  const walkers=[
    // The schoolgirl crosses the high bridge. The postman visits the toy shop.
    {row:0,size:68,speed:39,delay:1.7,pause:1.35,stride:42,road:footpath([[751,320],[780,316],[805,307],[833,303],[864,306],[894,315],[924,315]])},
    {row:1,size:64,speed:43,delay:4.8,pause:1.9,stride:38,road:footpath([[1147,316],[1193,306],[1248,320],[1276,347],[1263,377],[1212,417],[1200,451],[1223,492],[1214,512]])},
    {row:2,size:52,speed:76,delay:2,pause:2.25,stride:56,road:footpath([[735,531],[776,528],[808,516],[841,514],[871,517],[898,524],[936,527]])},
    // Turn together, keeping the same spacing even while resting at either end.
    ...[41,30,27].map((size,i)=>({row:3,size,speed:33,delay:2.4,pause:1.05,stride:28-i,
      road:{length:ducks.length-70,point:d=>ducks.point(d+70-i*35)}})),
    {row:4,size:46,speed:47,delay:2.5,pause:1.7,stride:31,road:footpath([[530,318],[478,307],[420,329],[401,355],[423,382],[461,409],[465,433],[435,478],[463,514],[482,561],[444,624],[463,670],[461,717]])}
  ];
  return {art,walkers};
}
function oval(c,x,y,w,h,color){
  c.fillStyle=color;
  c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
}
function walkerPoses({walkers},time){
  return walkers.map(({row,size,speed,delay,pause,stride,road})=>{
    const duration=road.length/speed,half=duration+pause;
    const phase=(time+delay)%(2*half),back=phase>=half;
    const step=phase%half,travel=Math.min(duration,step)*speed;
    const distance=back?road.length-travel:travel;
    const {x,y}=road.point(distance);
    const dx=road.point(distance+9).x-road.point(distance-9).x;
    const facing=(dx<0?-1:1)*(back?-1:1);
    const moving=step<duration,beat=travel/stride;
    const frame=moving?Math.floor(beat*4)%4:1;
    const hop=row===4?12*Math.abs(Math.sin(Math.PI*beat)):1.75*Math.abs(Math.sin(2*Math.PI*beat));
    const lift=moving?hop:1+Math.sin(time*3+delay);
    return {row,size,x,y,facing,frame,lift};
  });
}
function islandWalk(c,{art},time,sprites){
  const sheet=art.stroll;
  if(!sheet.naturalWidth)return;
  for(const {row,size,x,y,facing,frame,lift} of sprites.sort((a,b)=>a.y-b.y)){
    c.save();
    oval(c,x,y,size*.29-lift*.28,size*.074,'#73401855');
    c.translate(x,y-lift);c.scale(facing,1);
    if(row===4){
      if(art.piece20.naturalWidth)c.drawImage(art.piece20,-size/2,-size,size,size);
    }else{
      // Align each pose's feet and center of mass. Cells have different transparent margins.
      const left=[[106,104,105,104],[102,99,99,96],[102,99,99,98],[98,96,97,96]][row];
      const bottom=[186,186,162,172][row];
      c.drawImage(sheet,frame*189,row*189,189,189,-left[frame]*size/189,-bottom*size/189,size,size);
    }
    c.restore();
  }
  // Small butterflies visit the flowerbeds beside the lavender cottage.
  if(art.piece31.naturalWidth)for(let k=0;k<2;k++){
    const t=time+k*3.7,x=472+47*Math.sin(t*.76)+19*Math.sin(t*1.6),y=638+39*Math.cos(t*.92)+6*Math.sin(t*4.7);
    c.save();c.translate(x,y);c.rotate(.37*Math.cos(t*2));
    c.scale(.32+.68*Math.abs(Math.cos(10*t)),1);
    c.drawImage(art.piece31,-13,-12,26,24);c.restore();
  }
}
function splash(c,x,y,age,size){
  if(age<0||age>1)return;
  c.save();
  c.globalAlpha=1-age;c.lineWidth=2.8*size;c.strokeStyle='#faffff';
  c.beginPath();c.ellipse(x,y,(7+age*58)*size,(2+age*10)*size,0,0,Math.PI*2);c.stroke();
  for(let i=0;i<14;i++){
    const t=age*(1.25+.38*Math.sin(i*13));
    if(t>1)continue;
    const dx=(i%2?-1:1)*(6+44*t)*(.35+.65*(i%5)/4)*size;
    const dy=4*t*(1-t)*(13+(i*29)%25)*size;
    oval(c,x+dx,y-dy,size*2.6,size*3.9,i%3?'#ffffff':'#a9fbff');
  }
  c.restore();
}
function jumpFish(c,fish,t,x0,x1,water,height,size){
  if(!fish.naturalWidth||t<0||t>2.45)return;
  const duration=1.24,u=t/duration,direction=Math.sign(x1-x0);
  splash(c,x0,water,t-.06,.72*size/52);
  if(u<1){
    // A ballistic arc with the nose following the tangent of the flight path.
    const x=x0+(x1-x0)*u,y=water+size*.48-4*height*u*(1-u);
    c.save();
    c.beginPath();c.rect(0,0,1672,water);c.clip();
    c.translate(x,y);
    c.scale(direction,1);
    c.rotate(Math.atan2(4*height*(2*u-1),Math.abs(x1-x0))+.13);
    c.drawImage(fish,-size*.51,-size*.52,size,size);
    c.restore();
  }
  splash(c,x1,water,t-duration+.1,size/52);
}
function islandFish(c,{art},time){
  const t=time%42;
  jumpFish(c,art.piece23,t-2.5,1435,1600,917,105,55);
  jumpFish(c,art.piece23,t-3.02,1407,1542,915,85,37);
  jumpFish(c,art.piece23,t-13.3,8,71,249,62,36);
  jumpFish(c,art.piece23,t-23.7,1610,1415,912,116,59);
  jumpFish(c,art.piece23,t-34.9,371,221,919,101,46);
}
