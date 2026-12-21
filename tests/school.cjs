// Runs in the same browser simulation as tests/game.cjs.
// Advance just the muted praise pause in this synchronous traversal.
const realPraise=praise;
praise=(b,next)=>{
  const savedTimer=setTimeout;
  try{
    setTimeout=fn=>fn();
    realPraise(b,next);
  }finally{setTimeout=savedTimer}
};
// Simulate cache pressure without downloading media.
{
  const cache=assetCache(12,2);
  cache.keep('a',{size:2});cache.keep('b',{size:2});cache.touch('a');
  cache.keep('c',{size:2});
  assert.ok(!cache.touch('b')&&cache.touch('a'));
  cache.keep('pic',{naturalWidth:3,naturalHeight:1});
  assert.ok(cache.touch('pic')&&!cache.touch('a')&&!cache.touch('c'));
  cache.discard('pic');assert.ok(!cache.touch('pic'));
}
function checkPlan(){
  const progress=JSON.stringify(yearProgress()),before=JSON.stringify(board);
  const muted=lessonAssets(false);
  assert.ok([...muted].every(url=>url.startsWith('./art/')));
  data.sound=true;
  const plan=lessonAssets(false);
  assert.ok(lessonAssets(true).size<=6);
  assert.ok(plan.has(courseClip(gameTips.rest)));
  assert.ok([...plan].every(url=>url.startsWith('./art/')||url.startsWith('./audio/')));
  if(lecture)assert.ok(plan.has(courseClip(lecture.part.note)));
  if(!lecture&&!correct&&board.game.type==='quiz'){
    assert.ok(plan.has(courseClip('可以说')));
    assert.ok(plan.has(courseClip(board.voice)));
  }
  if(correct&&board.last&&!board.back&&!board.finish&&!(yearProgress().seen&(1<<run.p))){
    assert.ok(plan.has(courseClip(unitAt().parts[run.p].note)));
  }
  data.sound=false;
  assert.equal(JSON.stringify(yearProgress()),progress);
  assert.equal(JSON.stringify(board),before);
}
function practiceThree(){
  while(!(board.attempts>=3)){
    const before=board.picked.length;
    act('self');assert.equal(board.picked.length,before);assert.ok(!correct);
    coachVoice('');
  }
  act('self');
}
assert.equal(schoolUnits.length,12);
assert.equal(new Set(schoolUnits.map(u=>u.id)).size,12);
assert.equal(hosts.length,12);
assert.equal(new Set(hosts.map(h=>h.x+','+h.y)).size,12);
assert.notEqual(courseClip("Hello, I'm Andy.",'Sunny'),courseClip("Hello, I'm Andy.",'Lolo'));
for(const [i,u] of allCourses.entries()){
  const host=hosts[i<12?i:(i-12)*3+2].role;
  for(const p of u.parts){
    assert.ok(actorFiles[host][p.note]);
    for(const [en,,cue] of p.words)assert.doesNotMatch(objectCard(en,cue),/\p{Extended_Pictographic}|undefined/u);
    for(const [,,cue] of p.lines)assert.doesNotMatch(practiceArt(cue),/\p{Extended_Pictographic}|undefined/u);
    for(const [en] of p.words)assert.ok(actorFiles[host][en],host+' '+en);
    p.lines.forEach(([en],j)=>{
      const role=teacherLine(p,j)?host:'Sunny';
      assert.ok(actorFiles[role][en],role+' '+en);
    });
  }
  for(const [q,,a,b] of Object.values(u.chat||{})){
    assert.ok(actorFiles[host][q] && actorFiles.Sunny[a] && actorFiles.Sunny[b]);
  }
}
const backup={app:'CloudIsland-v1',progress:Array.from({length:6},()=>({pos:4}))};
assert.equal(readProgress(backup),null);
const old=migrate({lessons:backup.progress,book:1,unit:4,year:{'2-5':{pos:3,taught:1,stars:1,finished:0}}});
assert.equal(old.unit,10);assert.equal(old.year['2-5'].pos,3);assert.equal(old.lessons[0].pos,4);
assert.equal(migrate({book:2,unit:4}).unit,0);
assert.equal(migrate(old).unit,10);
assert.ok(!app.innerHTML.includes('场景冒险'));
const seen=new Set();
data.unitLock=true;
let games=0,lectures=0;
for(let cycle=0;cycle<2;cycle++){
  selectUnit(0);act('begin');
  for(const [id,unit] of allCourses.entries()){
    if(id>=12)act('revision:'+(id-12));
    assert.equal(unitAt(),unit);
    assert.equal(unit.parts.length,id>=12?1:4);
    const record=yearProgress();
    assert.equal(record.pos,cycle?unit.steps.length:0);
    for(let n=0;n<unit.steps.length;n++){
      const {game,part,p,g}=board;
      const goal=game.type;
      seen.add(goal);
      assert.equal(scene,'school');
      assert.equal(record.pos,cycle?unit.steps.length:n);
      if(!g&&!cycle){
        assert.ok(lecture?.onReady);
        assert.ok(speechFiles[lecture.part.note]);
        for(const row of lecture.rows)assert.ok(speechFiles[row[0]],row[0]);
        if(!id&&!n){
          act('teachPlay');finishMutedCue();act('teachExit');assert.equal(scene,'map');
          act('begin');assert.equal(lecture.phase,1);assert.equal(record.seen,0);act('phase:0');
        }
        checkPlan();learnFirst();lectures++;
      }else assert.ok(!lecture);
      assert.ok(record.seen&(1<<p));
      if(!cycle&&id<12&&n===1){act('map');act('begin');assert.ok(!lecture);assert.equal(record.pos,n)}
      assert.ok(!app.innerHTML.includes('undefined')&&!$('#activity').innerHTML.includes('undefined'));
      checkPlan();
      board.lines.forEach(en=>assert.ok(speechFiles[en],en));
      function checkReview(){
        const before=JSON.stringify(board);
        act('review');assert.ok(pop.open);assert.ok(!lecture.onReady);
        if(game.check)assert.ok(lecture.part.lines.some(row=>row[0]===board.model));
        closePop();
        assert.equal(JSON.stringify(board),before);assert.equal(record.pos,cycle?unit.steps.length:n);
      }
      if(board.options){
        const html=$('#activity').innerHTML;
        for(const [i,v] of board.options.entries()){
          assert.ok(speechFiles[v],v);
          assert.ok(html.includes('data-a="previewAnswer:'+i+'"'),goal+' preview '+i);
        }
      }
      if(goal==='song'){
        act('sing');act('clap');assert.equal(board.claps,1);
        act('sing');checkReview();
        for(const _ of game.lyrics)act('verse');
      }else if(goal==='match'){
        act(cycle?'right:0':'left:0');act(cycle?'left:1':'right:1');assert.equal(board.picked.length,0);
        for(const i of board.cards){
          if(cycle){act('right:'+i);act('left:'+i)}else{act('left:'+i);act('right:'+i)}
          if(board.picked.length===1)checkReview();
        }
      }else if(goal==='build'){
        act('pick:1');assert.equal(board.picked.length,0);
        board.tiles.forEach((_,i)=>act('pick:'+i));
      }else if(goal==='reply'||goal==='count'){
        act('pick:'+board.options.findIndex(v=>v!==board.model));assert.ok(!correct);
        if(goal==='count'){
          for(let i=0;i<game.total;i++)act('tick:'+i);
          assert.equal(board.picked.length,game.total);
        }
        if(!cycle&&goal==='reply')handleVoice([board.model]);
        else act('pick:'+board.options.indexOf(board.model));
      }else if(goal==='quiz'||goal==='read'){
        const length=board.total;
        assert.ok(length>=2);
        const first=board.model;
        const wrong=board.options.findIndex(x=>x!==first);
        act('pick:'+wrong);act('pick:'+wrong);
        assert.equal(board.rounds.length,length+1);
        if(goal==='quiz')assert.ok(speechFiles[board.voice]);
        assert.equal(board.turn,0);assert.ok(!correct);
        checkReview();
        for(let j=0;j<=length;j++){
          assert.equal(new Set(board.options).size,3);
          assert.ok(!correct);assert.equal(record.pos,cycle?unit.steps.length:n);
          if(j===length)assert.equal(board.model,first);
          board.options.forEach(s=>assert.ok(speechFiles[s],s));
          if(board.prompt)assert.ok(speechFiles[board.prompt],board.prompt);
          if(game.check&&!cycle)handleVoice([board.model]);
          else act('pick:'+board.options.indexOf(board.model));
        }
      }else if(goal==='speak'){
        handleVoice(['wrong answer']);assert.ok(!correct);
        checkReview();
        if(game.turns){
          for(const [j,turn] of game.turns.entries()){
            const [ask,line]=Array.isArray(turn)?turn:[undefined,turn];
            assert.equal(board.model,part.lines[line][0]);
            assert.equal(board.prompt,part.lines[ask]?.[0]);
            assert.ok(!correct);assert.equal(record.pos,cycle?unit.steps.length:n);
            if(j===1)checkReview();
            if(cycle)practiceThree();else handleVoice([board.model]);
          }
        }else if(game.choices){
          const [id,icon]=game.choices.at(-1);
          if(cycle){act('pickLine:'+id);practiceThree()}else handleVoice([part.lines[id][0]]);
          assert.equal($('#trophy').textContent,icon);
        }else if(cycle)practiceThree();else handleVoice([board.model]);
      }else if(goal==='mole'){
        // Stop the waves for deterministic keyboard play in the simulated DOM.
        act('still');assert.ok(board.still);
        for(const [j,id] of board.order.entries()){
          const other=board.order[(j+1)%board.order.length];
          assert.equal(board.hits,0);
          assert.equal(board.prompt,part.words[id][0]);
          act('pick:'+id);
          act('pick:'+other);
          assert.equal(board.hits,1);
          act('showClue');checkReview();
          act('pick:'+id);
          assert.equal(board.hits,2);
          assert.equal(board.picked.length,j);
          assert.equal(correct,false);
          act('pick:'+id);
          assert.equal(board.picked.length,j+1);
          assert.equal(correct,j+1===board.order.length);
        }
      }else {
        act('pick:'+board.order[1]);assert.equal(board.picked.length,0);
        act('showClue');
        for(const i of board.order){
          assert.ok(speechFiles[board.prompt],board.prompt);
          if(goal==='trail'){
            assert.ok(board.lines.length>=2&&board.lines.length<=3);
            assert.equal(board.lines[board.picked.length-board.groupStart],board.prompt);
          }else assert.equal(board.lines.at(-1),board.prompt,goal+' current audio after unmuting');
          if(goal==='trail')assert.equal(board.reveal,true);
          act('pick:'+i);
        }
      }
      assert.equal(correct,true,[unit.id,n,goal].join(' '));
      if(!cycle&&n+1<unit.steps.length)assert.ok(record.stars<3);
      assert.equal(record.pos,cycle?unit.steps.length:n+1);
      checkPlan();act('schoolNext');games++;
    }
    assert.equal(record.stars,id<12?3:0);assert.equal(record.finished,cycle+1);
    assert.equal(scene,'schoolResult');
    if(id<11)act('advanceUnit');else act('map');
  }
}
assert.equal(seen.size,12);
assert.equal(lectures,allCourses.reduce((n,u)=>n+u.parts.length,0));
assert.equal(stars(),36);
assert.equal(Object.keys(data.learning).length,12);
for(const i of schoolUnits.keys()){
  const e=unitEvidence(i);
  assert.ok(e.a.completed&&e.items.length&&e.voice.self&&e.voice.miss);
  assert.equal(e.total.ok+e.total.miss,e.sections.reduce((sum,s)=>sum+(s.pick||0),0));
  assert.ok(e.total.firstOK<=e.total.first&&e.total.first<=e.total.ok+e.total.miss);
  assert.ok(e.items.every(x=>typeof x.text==='string'&&x.text.length));
  assert.ok(reportDetail(i).includes(e.u.place));
  assert.ok(!JSON.stringify(reportRequest(e)).includes('wrong answer'));
}
assert.ok(!JSON.stringify(data.learning).includes('wrong answer'));
// Exercise the portable format with a full school year, including actual mistakes.
limits={...newLimits(Date.now()),daily:55,used:1024,extra:20};
const portable=makeTransfer();
const imported=readTransfer(JSON.parse(JSON.stringify(portable)));
assert.deepEqual(imported.year,data.year);
assert.deepEqual(imported.learning,portable.learning);
assert.equal(imported.time.daily,55);
assert.ok(!('extra' in imported.time||'used' in imported.time));
assert.equal(imported.settings.musicVolume,data.musicVolume);
assert.equal(imported.settings.rec,data.rec);
assert.throws(()=>readTransfer({...portable,unit:12}));
assert.throws(()=>readTransfer({...portable,time:{daily:9999,screen:20}}));
assert.throws(()=>readTransfer({...portable,settings:{...portable.settings,musicVolume:101}}));
assert.throws(()=>readTransfer({...portable,settings:{...portable.settings,llm:{enabled:true,url:'https://example.org/?key=secret',model:'test'}}}));
assert.throws(()=>readTransfer({...portable,app:'unknown-format'}));
limits=undefined;
assert.equal(data.unitLock,true);
assert.ok(!reviewLocked(3));
assert.throws(()=>parseReport({choices:[{message:{content:{overview:'表现积极',speaking:'样本不足',practice:[{id:999,how:'跟着读'}]}}}]},[]));
console.log('PASS 12 unit reports, all activity counters, privacy and invalid model evidence');
const full=JSON.parse(JSON.stringify({...backup,year:data.year}));
assert.deepEqual(readProgress(full),data.year);
full.year['1-1'].pos=999;
assert.throws(()=>readProgress(full));
assert.equal(matches("I have 6 new pencils","I have six new pencils."),true);
assert.equal(matches("No, I do not","No, I don't."),true);
assert.equal(matches("No I cannot","No, I can't."),true);
assert.equal(matches("I can","I can't."),false);
// Both legacy layouts preserve all twelve records, including earned stars.
assert.equal(new Set(stickerPieces.flat()).size,48);
assert.equal(new Set(schoolUnits[0].parts[3].words.map(([en,,icon])=>objectCard(en,icon))).size,4);
assert.notEqual(objectCard("I'm",""),objectCard("my",""));
const previous=JSON.parse(JSON.stringify(data.year));
const lastPositions=[8,9,10,8,8,9,8,8,9,7,8,8];
for(const [i,u] of schoolUnits.entries())previous[u.id]={pos:lastPositions[i],taught:3,stars:3,finished:1};
data.year=readProgress({...backup,year:previous});
assert.equal(stars(),36);assert.equal(yearProgress().finished,1);
selectUnit(0);act('begin');assert.ok(!lecture);act('map');
assert.ok(matches("Here, Mister Leon","Here, Mr Leo."));
assert.ok(matches("Here, Miss Gow","Here, Miss Gao."));
assert.ok(matches("She's in the bedroom.","She is in the bedroom."));
assert.ok(matches("I have a bag, book, an eraser and a ruler.","I have a bag, a book, an eraser and a ruler."));
assert.ok(!matches("I have a bag, a book, a pencil and a ruler.","I have a bag, a book, an eraser and a ruler."));
assert.ok(!matches("I like the blue one.","I like the black one."));
for(const [i,u] of schoolUnits.entries()){
  selectUnit(i);openChat();
  const start=chatLine(i),a=localLine(start[2]),b=localLine(start[3]);
  assert.notEqual(a[0],b[0],u.id);map();
}
data.year=newYear();selectUnit(0);
act('schoolStudy:0:2');assert.equal(lecture.p,2);
act('teachPlay');
while(lecture.phase<2)finishMutedCue();
finishMutedCue();act('teachExit');act('begin');
assert.equal(lecture.phase,2);assert.equal(lecture.index,1);
act('teachSkip');assert.ok(lecture.required);assert.equal(board.p,2);
act('teachPlay');
while(lecture.phase<3)finishMutedCue();
assert.equal(yearProgress().seen,4);
act('teachMove');act('review');act('phase:2');act('teachMove');
assert.equal(lecture.index,1);act('teachSkip');assert.ok(!lecture);act('map');
data.year=newYear();
// Verify the order and length of the automatic introduction independently of native speech.
let originalQueue=speakQueue,said=[];
speakQueue=(lines,slow,hooks)=>{said.push(lines);hooks?.playing?.();lines.forEach((_,i)=>hooks?.start?.(i));hooks?.end?.()};
data.auto=data.sound=true;
selectUnit(0);act('begin');
const demo=lecture.rows.map(r=>r[0]);
assert.deepEqual(said,[[lecture.part.note],demo,demo]);
assert.ok(lecture.phase===3&&pop.open);
act('teachMove');
assert.ok(!lecture && !pop.open);
for(let i=0;i<3;i++)schoolView();
assert.equal(said.filter(x=>x[0]===gameTips.match).length,3);
assert.equal(data.tutorials.match,3);
assert.deepEqual(Object.keys(schoolGames).filter(key=>!speechFiles[gameTips[key]]),[]);
speakQueue=(lines,slow,hooks)=>hooks.fail();
act('review');assert.equal(lecture.playing,false);
act('teachExit');act('map');
data.auto=data.sound=false;speakQueue=originalQueue;
console.log('PASS',games,'grade-one activities,',lectures,'teacher introductions, voice, review, replay and v1 import');
