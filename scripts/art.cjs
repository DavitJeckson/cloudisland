// Optional offline asset build. Crop only the reviewed sprite sheets and encode WebP.
'use strict';
const {execFileSync}=require('node:child_process');
const path=require('node:path'),fs=require('node:fs');
const {root}=require('./build.cjs');
const dir=path.join(root,'work','year-art');
fs.mkdirSync(dir,{recursive:true});
function sheet(name,key,cols,rows,offset=0){
  const file=path.join(root,'assets/masters',name+'.png');
  const [width,height]=['width','height'].map((_,i)=>fs.readFileSync(file).readUInt32BE(16+i*4));
  const isSprite=key!=='site'&&key!=='atlas';
  // Find the least occupied line between neighbors to allow for hand-drawn margins.
  const alpha=isSprite?execFileSync('ffmpeg',['-v','error','-i',file,'-vf','alphaextract','-f','rawvideo','-pix_fmt','gray','-'],{maxBuffer:8e6}):null;
  function seam(xAxis,n,start,end){
    const size=xAxis?width:height,count=xAxis?cols:rows,mid=Math.round(size*n/count);
    if(!alpha||!n||n===count)return mid;
    let best=Infinity,cut=mid;
    const radius=Math.floor(size/count*.11);
    for(let d=-radius;d<=radius;d++){
      let cost=Math.abs(d)/100;
      for(let j=start;j<end;j++)if(alpha[xAxis?j*width+mid+d:(mid+d)*width+j]>100)cost++;
      if(cost<best){best=cost;cut=mid+d}
    }
    return cut;
  }
  for(let y=0;y<rows;y++){
    const top=seam(false,y,0,width),end=seam(false,y+1,0,width);
    for(let x=0;x<cols;x++){
      const left=seam(true,x,top,end),right=seam(true,x+1,top,end);
      const out=key+(key==='atlas'?'':offset+y*cols+x);
      const pad=key==='site'?4:0;
      const crop='crop='+(right-left-2*pad)+':'+(end-top-2*pad)+':'+(left+pad)+':'+(top+pad)+':exact=1';
      const filter=name==='props-verbs'?crop+",format=rgba,lut=a='if(lt(val,54),0,val)'":crop;
      execFileSync('ffmpeg',['-nostdin','-v','error','-y','-i',file,'-vf',filter,'-c:v','libwebp','-quality',key==='atlas'?'96':'92',path.join(dir,out+'.webp')]);
    }
  }
  console.log(name+' -> '+cols*rows+' '+key);
}
execFileSync('ffmpeg',['-nostdin','-v','error','-y','-i',path.join(root,'assets/masters/grade1.png'),
  '-vf','scale=384:-1:flags=lanczos','-c:v','libwebp','-quality','96',path.join(dir,'grade1.webp')]);
execFileSync('ffmpeg',['-nostdin','-v','error','-y','-i',path.join(root,'assets/masters/logo.png'),
  '-vf','scale=960:-1:flags=lanczos','-c:v','libwebp','-quality','96',path.join(dir,'logo.webp')]);
execFileSync('ffmpeg',['-nostdin','-v','error','-y','-i',path.join(root,'assets/masters/stroll.png'),
  '-vf','scale=756:756:flags=lanczos','-c:v','libwebp','-quality','94',path.join(dir,'stroll.webp')]);
execFileSync('ffmpeg',['-nostdin','-v','error','-y','-i',path.join(root,'assets/masters/wish-tree.png'),
  '-c:v','libwebp','-quality','93',path.join(dir,'wish-tree.webp')]);
sheet('atlas','atlas',1,1);
sheet('guides-a','guide',3,2);
sheet('guides-b','guide',3,2,6);
sheet('sunny-year','sun',3,2);
for(let i=0;i<3;i++)sheet('sets-'+(i+1),'site',2,2,4*i);
for(let i=0;i<5;i++)sheet('props-'+(i+1),'piece',4,4,16*i);
sheet('props-class','piece',5,5,80);
sheet('props-actions','piece',4,4,105);
sheet('props-verbs','piece',4,4,121);
console.log('Review under work/year-art before copying into assets/art.');
