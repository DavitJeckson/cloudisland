// Each classroom has its own cursor, sticker and lecture bookmark.
// Replaying a completed classroom never erases a pupil's previous results.
const allCourses=[...schoolUnits,...revisions];
const freshRecord=u=>({v:2,pos:0,stars:0,finished:0,focus:0,counts:u.parts.map(()=>0),seen:0,marks:u.parts.map(()=>null)});
const newYear=()=>Object.fromEntries(allCourses.map(u=>[u.id,freshRecord(u)]));
const donePart=(u,r,p)=>r.counts[p]===u.parts[p].games.length;
const nextPart=(u,r)=>donePart(u,r,r.focus)?u.parts.findIndex((_,p)=>!donePart(u,r,p)):r.focus;
function readProgress(payload){
  if(payload.app!=='CloudIsland-v1')throw Error();
  if(!payload.year&&payload.progress?.length===6)return null;
  const year=newYear();
  function number(n,max){if(!Number.isSafeInteger(n)||n<0||n>max)throw Error('进度超出课程范围');return n}
  for(const [i,u] of allCourses.entries()){
    const old=payload.year[u.id],r=year[u.id];
    if(i>=12&&!old)continue;
    r.stars=number(old.stars,3);r.finished=number(old.finished,1e9);
    if(old.v===2){
      r.focus=number(old.focus,u.parts.length-1);
      r.seen=number(old.seen,(1<<u.parts.length)-1);
      u.parts.forEach((p,j)=>{
        r.counts[j]=number(old.counts[j],p.games.length);
        const mark=old.marks[j];
        if(mark)r.marks[j]=[number(mark[0],3),number(mark[1],p.words.length+p.lines.length-1)];
      });
      if(old.pos!==r.counts.reduce((s,n)=>s+n,0))throw Error('进度总数不一致');
    }else{
      // v1 had two releases with different lesson counts. Keep credit for the
      // proportion completed and retain historical stars and completions.
      const max=[18,19,24,21,22,23,18,19,27,17,22,18][i];
      const first=[8,9,10,8,8,9,8,8,9,7,8,8][i];
      number(old.taught,[6,6,7,7,7,7,6,6,9,6,7,6][i]);
      number(old.pos,max);
      let n=old.pos===max||(old.finished&&old.pos===first&&old.taught===3)?u.steps.length:Math.max(Math.min(old.pos,3),Math.floor(u.steps.length*old.pos/max));
      for(const [p,part] of u.parts.entries()){
        r.counts[p]=Math.min(n,part.games.length);n-=r.counts[p];
        if(r.counts[p]||old.taught>p)r.seen|=1<<p;
      }
    }
    r.pos=r.counts.reduce((s,n)=>s+n,0);
  }
  return year;
}
let revision=-1,run=null;
const unitAt=i=>i!==undefined?schoolUnits[i]:revision<0?schoolUnits[data.unit]:revisions[revision];
const yearProgress=()=>data.year[unitAt().id];
const schoolCaption=()=>revision<0?bookLabel(data.unit):'阶段复习';
function firstIncomplete(){
  const next=schoolUnits.findIndex(u=>data.year[u.id].pos<u.steps.length);
  return next<0?schoolUnits.length:next;
}
const unitLocked=i=>data.unitLock&&i>firstIncomplete();
const reviewLocked=i=>data.unitLock&&firstIncomplete()<3*(i+1);
function allowUnit(i){
  if(!schoolUnits[i])return false;
  if(!unitLocked(i))return true;
  toast('先学完第 '+(firstIncomplete()+1)+' 单元吧！');
  return false;
}
function beginSchool(section){
  if(revision<0&&!allowUnit(data.unit))return;
  const u=unitAt(),r=yearProgress(),remaining=nextPart(u,r);
  const p=section??Math.max(remaining,0);
  if(!u.parts[p])return;
  run={p,g:donePart(u,r,p)?0:r.counts[p],replay:remaining<0&&section===undefined,single:section!==undefined};
  r.focus=p;
  chime('start');schoolView();
}
function beginRevision(i){
  if(!revisions[i])return;
  if(reviewLocked(i))return toast('学完第 '+(3*i+1)+' 至 '+(3*i+3)+' 单元再来复习吧！');
  if(pop.open)closePop(false);
  revision=i;data.unit=3*i+2;beginSchool();
}
function saveRound(b){
  const u=unitAt(),r=yearProgress(),p=b.p;
  const before=r.pos;
  r.counts[p]=Math.max(r.counts[p],b.g+1);
  r.pos=r.counts.reduce((s,n)=>s+n,0);
  const done=u.parts.filter((_,j)=>donePart(u,r,j)).length;
  const earned=revision<0?[0,1,2,2,3][done]:0;
  b.star=earned>r.stars;
  r.stars=Math.max(r.stars,earned);
  b.last=b.g===b.part.games.length-1;
  b.finish=b.last&&(run.replay?p===u.parts.length-1:before<u.steps.length&&r.pos===u.steps.length);
  if(b.finish)r.finished++;
  if(!b.last)run.g++;
  else if(!b.finish){
    const next=run.replay?p+1:nextPart(u,r);
    if(next>=0){r.focus=next;run.p=next;run.g=r.counts[next]===u.parts[next].games.length?0:r.counts[next]}
    b.back=run.single||next<0;
  }
  save();
  if(b.finish&&revision<0)completeUnitReport(data.unit);
}
function revisionMenu(){
  modal(`<div class="modalTitle"><h2>${ic('medal')}阶段复习 · 集齐四枚奖章</h2>${round('close','close','关闭')}</div>
    <div class="festival">${revisions.map((u,i)=>button('revision:'+i,
      '<span>'+piece([0,11,48,34][i],'cardArt')+'</span><b>'+u.place+'</b><small>'+bookLabel(i*3)+'–U'+(i%2?6:3)+'</small>'+
      (reviewLocked(i)?ic('lock')+'待解锁':data.year[u.id].finished?ic('medal')+'已获奖章':'去挑战'),'festivalCard')).join('')}</div>`,'schoolBook');
}
