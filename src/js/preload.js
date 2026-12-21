// Bound retained media, including a decoded RGBA estimate for images.
function assetCache(budget,limit){
  const cache=new Map();
  let bytes=0;
  function touch(url){
    const item=cache.get(url);
    if(item){cache.delete(url);cache.set(url,item)}
    return item?.value;
  }
  function discard(url){
    const item=cache.get(url);
    if(item){bytes-=item.size;cache.delete(url)}
  }
  function keep(url,value){
    const size=value.size??value.naturalWidth*value.naturalHeight*4;
    if(!size||size>budget)return;
    discard(url);
    while(cache.size>=limit||bytes+size>budget)discard(cache.keys().next().value);
    cache.set(url,{value,size});bytes+=size;
  }
  return {touch,keep,discard};
}

// Only versioned, local release assets are eligible. file:// keeps native disk playback.
const preload=(()=>{
  const enabled=['http:','https:'].includes(location.protocol)&&typeof AbortController!=='undefined';
  const pending=new Map(),retryAt=new Map();
  const {touch,keep,discard}=assetCache(24*1024*1024,96);
  let queue=[],timer=0,idle=0,leaving=false;
  function capacity(){
    if(leaving||document.hidden||navigator.onLine===false||timeLocked())return 0;
    const c=navigator.connection;
    if(c?.saveData||/2g/.test(c?.effectiveType))return 0;
    return c?.effectiveType==='3g'||(c?.downlink>0&&c.downlink<1.5)?1:3;
  }
  function loadImage(url,signal){
    return new Promise((resolve,reject)=>{
      const pic=new Image();
      pic.fetchPriority='low';pic.decoding='async';
      pic.onload=()=>resolve(pic);
      pic.onerror=reject;
      signal.onabort=()=>{pic.removeAttribute('src');reject()};
      pic.src=url;
    });
  }
  async function loadSound(url,signal){
    const response=await fetch(url,{signal,priority:'low',cache:'force-cache',mode:'same-origin',redirect:'error'});
    if(!response.ok)throw Error();
    const blob=await response.blob();
    if(!blob.size||!/^audio\/|^application\/octet-stream/.test(blob.type))throw Error();
    return blob;
  }
  function pump(){
    const max=capacity();
    while(queue.length&&pending.size<max){
      const url=queue.shift();
      if(touch(url)||pending.has(url)||audioObj?.asset===url||radio?.asset===url)continue;
      const control=new AbortController(),signal=control.signal;
      const job={control};
      pending.set(url,job);
      const timeout=setTimeout(()=>control.abort(),15000);
      const load=url.startsWith('./art/')?loadImage:loadSound;
      job.ready=load(url,signal).then(value=>{
        if(!signal.aborted){keep(url,value);return value}
      }).catch(()=>{
        if(!job.cancelled)retryAt.set(url,Date.now()+30000);
      }).finally(()=>{
        clearTimeout(timeout);pending.delete(url);pump();
      });
    }
  }
  // A tap can join a running download, but never wait behind speculative work.
  // Return synchronously on hits and misses to preserve mobile user activation.
  function sound(url,play){
    const job=pending.get(url);
    if(!job||job.control.signal.aborted){
      queue=queue.filter(item=>item!==url);
      return play(touch(url));
    }
    job.playing=true;
    const timeout=setTimeout(()=>job.control.abort(),600);
    job.ready.then(value=>{clearTimeout(timeout);play(value)});
  }
  function schedule(delay=80){
    if(!enabled)return;
    clearTimeout(timer);
    if(idle)window.cancelIdleCallback?.(idle);
    queue=[];
    if(!capacity())return plan();
    timer=setTimeout(()=>{
      if(window.requestIdleCallback)idle=window.requestIdleCallback(plan,{timeout:350});
      else plan();
    },delay);
  }
  function plan(){
    idle=0;
    const max=capacity(),wanted=new Set();
    for(const [url,time] of retryAt)if(time<=Date.now())retryAt.delete(url);
    if(max){
      const add=url=>{
        if(/^\.\/(art|audio|music)\/[\w.-]+\?v=[a-f0-9]{12}$/.test(url)&&!retryAt.has(url))wanted.add(url);
      };
      const atlas=scene==='map'&&$('#atlas');
      if((!pop.open||lecture)&&(!atlas||atlas.complete)){
        for(const url of lessonAssets(max===1))add(url);
      }
      if(max>1&&songEnding()&&wantsMusic())add(nextSongUrl());
    }
    for(const [url,job] of pending){
      if(!job.playing&&!wanted.has(url)){
        job.cancelled=true;job.control.abort();
      }
    }
    queue=[...wanted].filter(url=>!touch(url)&&!pending.has(url));
    pump();
  }
  if(enabled){
    const refresh=()=>schedule();
    document.addEventListener('visibilitychange',refresh);
    // The atlas can still be downloading when the idle timer first fires.
    for(const event of ['load','error'])document.addEventListener(event,e=>{
      if(e.target.id==='atlas'&&scene==='map')schedule(650);
    },true);
    navigator.connection?.addEventListener?.('change',refresh);
    window.addEventListener('online',refresh);
    window.addEventListener('offline',refresh);
    window.addEventListener('pagehide',()=>{leaving=true;schedule()});
    window.addEventListener('pageshow',()=>{if(leaving){leaving=false;refresh()}});
  }
  return {schedule,sound,discard};
})();

// A prediction is read-only: use the same lesson order, cast and art as the renderer.
// Never run the exercise initializer here (it shuffles cards and updates progress).
function lessonAssets(slow){
  if(scene!=='map'&&scene!=='school')return [];
  const unit=unitAt(),r=yearProgress(),teacher=hosts[sel].role;
  const candidates=new Set();
  const add=url=>{
    if(url&&(!slow||candidates.size<6))candidates.add(url);
  };
  const clip=(text,role=teacher)=>{
    if(data.sound&&text&&Object.hasOwn(speechFiles,text))add(courseClip(text,role));
  };
  const art=markup=>{
    for(const match of markup.matchAll(/src="(\.\/art\/[^"]+)"/g))add(match[1]);
  };
  function intro(part,phase,index,preview){
    const rows=[...part.words,...part.lines];
    if(!phase)clip(part.note);
    if(slow)clip(rows[index][0],rowRole({part},index));
    add(img.sun0);
    if(!phase){
      const [,pose,props]=playMoment(part,0,-part.words.length,part.words[0]||part.lines[0]);
      add(img['sun'+pose]);art(props);
    }
    if(!slow)art(airForSet(sel));
    const end=Math.min(rows.length,index+(slow?2:preview?4:rows.length));
    for(let i=index;i<end;i++){
      clip(rows[i][0],rowRole({part},i));
      const [,pose,props]=playMoment(part,1,i-part.words.length,rows[i]);
      add(img['sun'+pose]);art(props);
    }
  }
  function game(part,g){
    if(!g)return;
    const key=g.check?'challenge':g.type;
    if((data.tutorials?.[key]||0)<3)clip(gameTips[key]);
    const lines=part.lines,answer=answerRole(g);
    clip(g.clue);clip(lines[g.ask]?.[0]);clip(lines[g.line]?.[0],answer);
    if(g.type==='quiz')clip('可以说');
    // Challenges shuffle questions and revisit mistakes. Follow the live order.
    const active=scene==='school'&&board.game===g&&!correct;
    const rounds=active&&g.rounds?board.rounds:g.rounds;
    const start=active?board.turn||0:0;
    for(const [clue,id,x,y,ask,voice] of rounds?.slice(start,start+(slow?1:3))||[]){
      const rows=g.rows||lines;
      clip(voice);clip(rows[ask]?.[0]);art(cueArt(clue));
      for(const n of [id,x,y])clip(rows[n]?.[0],answer);
    }
    for(const turn of g.turns||[]){
      const [ask,id]=Array.isArray(turn)?turn:[undefined,turn];
      clip(lines[ask]?.[0]);clip(lines[id]?.[0],answer);
    }
    for(const [id,icon] of g.choices||[]){clip(lines[id][0],answer);art(cueArt(icon))}
    for(const text of g.wrong||[])clip(text,answer);
    for(const text of g.tiles||[])clip(text);
    for(const id of g.lyrics||[])clip(lines[id]?.[0],lineRole(part,id));
    if(g.type==='count')for(const n of countChoices(g.total))clip(n);
    for(const id of [g.ref,g.moving,g.piece])if(Number.isInteger(id))add(img['piece'+id]);
    if(['read','hunt','mole','match','trail','place'].includes(g.type)){
      const rows=g.type==='place'?lines:part.words;
      const ids=g.words||g.order||Array.from({length:part.base},(_,i)=>i);
      for(const id of ids){
        const [en,,icon]=rows[id];
        clip(en);if(g.type!=='place')art(objectCard(en,icon));
      }
    }
  }
  function section(p,g){
    const part=unit.parts[p];
    if(!(r.seen&(1<<p))){
      const [phase,index]=r.marks[p]||[0,0];
      intro(part,phase,index,true);
    }else game(part,part.games[g]);
  }
  if(scene==='map'){
    const p=Math.max(0,nextPart(unit,r));
    add(img['site'+sel]);
    section(p,donePart(unit,r,p)?0:r.counts[p]);
    if(!slow)clip(unit.title);
  }else{
    const {part,g}=board;
    if(lecture&&lecture.phase<3)intro(lecture.part,lecture.phase,lecture.index,false);
    if(!slow||!lecture||lecture.phase>=2){
      if(!correct)game(part,board.game);
      if(correct&&!board.back&&!board.finish)section(run.p,run.g);
      else if(!slow&&!correct&&(!lecture||lecture.phase>=2))game(part,part.games[g+1]);
    }
  }
  if(!slow){
    for(const [word] of praiseWords)clip(word);
    clip(gameTips.rest);
  }
  return candidates;
}
