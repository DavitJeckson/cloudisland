// Runs in the same browser simulation as tests/game.cjs.
assert.equal(schoolUnits.length,12);
assert.equal(new Set(schoolUnits.map(u=>u.id)).size,12);
assert.equal(hosts.length,12);
assert.equal(new Set(hosts.map(h=>h.x+','+h.y)).size,12);
const backup={app:'CloudIsland-v1',progress:Array.from({length:6},()=>({pos:4}))};
assert.equal(readProgress(backup),null);
const old=migrate({lessons:backup.progress,book:1,unit:4,year:{'2-5':{pos:3,taught:1,stars:1,finished:0}}});
assert.equal(old.unit,10);assert.equal(old.year['2-5'].pos,3);assert.equal(old.lessons[0].pos,4);
assert.equal(migrate({book:2,unit:4}).unit,0);
assert.equal(migrate(old).unit,10);
assert.ok(!app.innerHTML.includes('场景冒险'));
const seen=new Set();
let games=0,lectures=0;
for(let cycle=0;cycle<2;cycle++){
  selectUnit(0);act('begin');
  for(const [id,unit] of schoolUnits.entries()){
    assert.equal(unitAt(),unit);
    assert.equal(unit.parts.length,3);
    const record=yearProgress();
    assert.equal(record.pos,0);
    for(let n=0;n<unit.steps.length;n++){
      const {game,part,p,g}=board;
      const goal=game.type;
      seen.add(goal);
      assert.equal(scene,'school');
      assert.equal(record.pos,n);
      if(!g){
        assert.ok(lecture?.onReady);
        assert.ok(speechFiles[lecture.part.note]);
        for(const row of lecture.rows)assert.ok(speechFiles[row[0]],row[0]);
        if(!id&&!n){act('teachMove');act('teachExit');assert.equal(scene,'map');act('begin');assert.equal(lecture.phase,0)}
        learnFirst();lectures++;
      }else assert.ok(!lecture);
      assert.equal(record.taught,p+1);
      if(!cycle&&n===1){act('map');act('begin');assert.ok(!lecture);assert.equal(record.pos,n)}
      assert.ok(!app.innerHTML.includes('undefined')&&!$('#activity').innerHTML.includes('undefined'));
      board.lines.forEach(en=>assert.ok(speechFiles[en],en));
      function checkReview(){
        const before=JSON.stringify(board);
        act('review');assert.ok(pop.open);assert.ok(!lecture.onReady);
        closePop();
        assert.equal(JSON.stringify(board),before);assert.equal(record.pos,n);
      }
      if(goal==='match'){
        act('left:0');act('right:1');assert.equal(board.picked.length,0);
        for(const i of board.cards){
          act('left:'+i);act('right:'+i);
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
      }else if(goal==='speak'){
        handleVoice(['wrong answer']);assert.ok(!correct);
        checkReview();
        if(game.choices){
          const [id,icon]=game.choices.at(-1);
          if(cycle){act('pickLine:'+id);act('self')}else handleVoice([part.lines[id][0]]);
          assert.equal($('#trophy').textContent,icon);
        }else if(cycle)act('self');else handleVoice([board.model]);
      }else {
        act('pick:'+board.order[1]);assert.equal(board.picked.length,0);
        act('showClue');
        for(const i of board.order){
          assert.ok(speechFiles[board.prompt],board.prompt);
          act('pick:'+i);
        }
      }
      assert.equal(correct,true,[unit.id,n,goal].join(' '));
      assert.equal(record.pos,n+1);
      act('schoolNext');games++;
    }
    assert.equal(record.stars,3);assert.equal(record.finished,cycle+1);
    assert.equal(scene,'schoolResult');
    if(id<11)act('advanceUnit');else act('map');
  }
}
assert.equal(seen.size,9);assert.equal(lectures,72);
assert.equal(stars(),36);
const full=JSON.parse(JSON.stringify({...backup,year:data.year}));
assert.deepEqual(readProgress(full),data.year);
full.year['1-1'].pos=999;
assert.throws(()=>readProgress(full));
assert.equal(matches("I have 6 new pencils","I have six new pencils."),true);
assert.equal(matches("No, I do not","No, I don't."),true);

// Verify the order and length of the automatic introduction independently of native speech.
let originalQueue=speakQueue,said=[];
speakQueue=(lines,slow,hooks)=>{said.push(lines);lines.forEach((_,i)=>hooks?.start(i));hooks?.end()};
data.auto=data.sound=true;
selectUnit(0);act('begin');
const demo=lecture.rows.map(r=>r[0]);
assert.deepEqual(said,[[lecture.part.note],demo,demo]);
assert.ok(lecture.phase===3&&pop.open);
act('teachMove');
assert.ok(!lecture && !pop.open);
speakQueue=(lines,slow,hooks)=>hooks.fail();
act('review');assert.equal(lecture.playing,false);
act('teachExit');act('map');
data.auto=data.sound=false;speakQueue=originalQueue;
console.log('PASS',games,'grade-one activities,',lectures,'teacher introductions, voice, review, replay and v1 import');
