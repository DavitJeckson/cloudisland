
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
function el(){return {getContext(){return {createLinearGradient(){return {addColorStop(){}}}}},getBoundingClientRect(){return {x:1,y:2,width:3,height:4}},closest(){return el()},querySelector(){return el()},remove(){},animate(){return {}},value:'',textContent:'',innerHTML:'',dataset:{},addEventListener(){},disabled:false,open:false,classList:{contains(){return false},add(){},remove(){},toggle(){}},setAttribute(){},style:{},showModal(){this.open=true},close(){this.open=false},append(){},replaceChildren(){}}}
let nodes={},document={createElement(){return el()},addEventListener(){},body:el(),querySelector(s){return nodes[s]??=el()},querySelectorAll(s){return Array(12).fill(null).map(el)}};
class Audio {
  constructor(src){this.src=src;this.paused=true}
  async play(){this.paused=false}
  pause(){this.paused=true}
}
const context={Audio,document,Image:class{},location:{hostname:'test'},matchMedia:()=>({matches:false}),performance,requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},btoa,console,window:{addEventListener(){}},assert,setTimeout(fn){return fn},clearTimeout(){},setInterval(){},clearInterval(){},URL,AbortController,FormData,Blob,Math,Date,fetch:async()=>({ok:true,json:()=>({choices:[{message:{content:'["Wonderful! What color is it?","好呀！什么颜色？","Pink.","Blue."]'}}]})})}
const source=fs.readFileSync(require('node:path').join(__dirname,'../dist/game.js'),'utf8').replace(/\ninit\(\);/,'\n');
vm.runInNewContext(source+`
data.auto=data.sound=false;map();
assert.ok(data.unitLock);
for(const a of ['select:1','select:2','schoolStudy:4:0','album:3','revision:0','advanceUnit']){
  act(a);assert.equal(data.unit,0);assert.equal(scene,'map');assert.equal(revision,-1);
}
data.unitLock=false;
for(let i=0;i<schoolUnits.length;i++){
  selectUnit(i);
  openChat();assert.equal(chat.length,0);sendChat(chatLine(i)[2]);assert.equal(chat.length,2);
  map();
}
// Drive only the muted caption clock. Forward actions must leave it untouched.
function finishMutedCue(){
  assert.ok(lecture.playing && lecture.required && !data.sound);
  const {phase,index}=lecture;
  for(const a of ['teachSkip','teachMove','phase:3','phase:'+(phase+1)]){
    act(a);
    assert.ok(lecture && lecture.phase===phase && lecture.index===index && lecture.required);
  }
  assert.ok(!$('#teacherBtns').innerHTML.includes('teachMove'));
  assert.ok(!$('#teacherBtns').innerHTML.includes('teachSkip'));
  assert.ok($('#phase3').disabled);
  for(let n=phase?1:3;n>0;n--)lectureTimer();
}
function learnFirst(){
  assert.ok(lecture && pop.open);
  assert.equal(lecture.phase,0);
  for(const fraction of [.39,.75]){
    narrateScene(lecture,fraction);
    assert.ok(!$('#actionArt').innerHTML.includes('undefined'));
  }
  act('teachPlay');finishMutedCue();
  for(let phase=1;phase<=2;phase++){
    for(let index=0;index<lecture.rows.length;index++){
      assert.equal(lecture.phase,phase);assert.equal(lecture.index,index);
      assert.ok(!$('#actionArt').innerHTML.includes('undefined'));
      assert.ok($('#filmCaption').innerHTML.includes(esc(lecture.rows[index][0])));
      finishMutedCue();
    }
  }
  assert.equal(lecture.phase,3);act('teachMove');assert.ok(!pop.open);
}
${fs.readFileSync(require('node:path').join(__dirname,'school.cjs'),'utf8')}
assert.equal(matches("I'm not happy","I'm happy"),false);assert.equal(matches("It is my book","It's my book."),true);
data.llm={enabled:true,url:'https://example.invalid',model:'model'};openChat();sendChat('A red balloon.').then(()=>{assert.equal(chatLast[0],"Wonderful! What color is it?");console.log('mocked chat passed')})
`,context)
