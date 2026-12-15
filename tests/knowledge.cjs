// The supplied syllabus is independent of our word banks. Require practice, not
// just the presence of an English string in the guide's script.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {schoolUnits,revisions}=require('../scripts/course.cjs');
const source=fs.readFileSync(path.join(__dirname,'../一年级英语口语完整知识点.md'),'utf8');
const chapters=source.split(/^## \*\*Unit \d+\s+/m).slice(1);
const key=s=>s.toLowerCase().trim().replace(/[.!?]+$/,'');
assert.equal(chapters.length,12);
const sight=[
  "I|my|you|is|name|I'm", "a|an|I|have|new|my|is", "one|two|three|little|I'm|my|is|name",
  'like|too|and|black|one|the|I|new|my|is', 'this|yes|no|what','can|see',
  'he|she|for|here|sorry','come|go|to|in|very',
  "what|where's|let's|put|come|this|it's|is it|it|on|on the bed|in the pencil case|under the desk|behind the door",
  'in|on|under|behind','yes|no','please|what|want'
];
// These must be student utterances, not just questions, quiz options or animation cues.
const speaking=[
  "Hello, Andy.|What's your name?|My name is Sunny.|I'm Andy.|How are you?|I'm fine, thank you. And you?|Good afternoon.|Goodbye!",
  "Show me your book.|OK, my book.|I have a bag.|I have a pencil-case.|I have an eraser.|It is new.|I have a bag, a book, an eraser and a ruler.",
  "How many dogs do you have?|I have three dogs.|I have one cat.|Six.|I have three new pencils.|I have two erasers, five pencils and six books.",
  "I like green.|I have a new pencil. It is yellow.|It is red.|Book up.|Pencil down.|Rainbow smiling overhead.",
  "Do you have a plane?|Yes, I do.|No, I don't.|Is it a bus?|Yes, it is.|No, it isn't.|Here's my scooter.|I have a skip rope.|It's red.|It's new.|I like my skip rope.",
  "A monkey can swing.|A fish can swim.|A bird can fly.|A lion can run.|A rabbit can run.|An elephant can walk.|A kangaroo can jump far.|Can you jump?|Yes, I can.|No, I can't.|I can swim across the river.",
  "Who's this?|Who's that?|My grandpa.|Amy's mother.|I love my family.|Where are you?|Here I am.|One for grandma, one for me.",
  "This is my house.|Where is Amy?|She is in the bedroom.|Let's eat.|Let's play.|I wash my hands in the washroom.|I watch TV in the living-room.",
  "What is it?|It's a door.|It's a bed.|Where is the book?|It's under the chair.|It's green. It's on the bed.|It's red. It's under the chair.|mum|monkey|morning|room",
  "What do you see?|I see a picture.|I see a sink.|I see a toilet.|I see a closet.|Where is the bird?|It's in the closet.|It's on the closet.|It's under the closet.|It's behind the closet.",
  "I want a pet.|I want a dog.|Is it a bird?|No, it isn't.|Is it a turtle?|Yes, it is.|It can swim.|It goes quack.|It goes meow.|I can feed it.|up|under|mum|duck|jump",
  "I'm hungry.|I want the apple and the banana.|I want the cake and the milk.|I want the orange juice.|I want the ice cream.|What do you want?|A hamburger, please.|I want chicken and French fries, please."
];
assert.equal(schoolUnits[0].title,"Hello, I'm Andy");
assert.equal(schoolUnits[2].title,'Count from one to ten');
assert.equal(schoolUnits[5].title,'I can jump');
for(const u of [...schoolUnits,...revisions]){
  assert.doesNotMatch(JSON.stringify(u),/\brubber\b|Pull the string|辅音|元音|撇号|送气|助动词|复数|特指|🛖|🩷|🪽|🫧|🫣|🪑|🪁/i,u.id);
}
let tested=0,checks=0;
for(const [i,u] of schoolUnits.entries()){
  const table=chapters[i].split('**必会词汇**')[1].split('**')[0];
  const words=table.split(/\r?\n/).filter(s=>/^\|\s*[a-z]/i.test(s))
    .flatMap(s=>s.split('|')[1].replace(/\s*\(=.*\)/,'').split(/[,/]/)).map(key);
  assert.ok(words.length>=5,u.id);
  const practised=new Set(),spoken=new Set();
  for(const {part,game:t,p} of u.steps){
    if(['match','mole','hunt','place','read'].includes(t.type)){
      (t.words||Array.from({length:part.base},(_,j)=>j)).forEach(j=>practised.add(key(part.words[j][0])));
    }
    if(t.type==='trail')t.order.forEach(j=>practised.add(key(part.words[j][0])));
    if(t.type==='speak'){
      for(const turn of t.turns||t.choices?.map(([j])=>j)||[t.line]){
        spoken.add(part.lines[Array.isArray(turn)?turn[1]:turn][0]);
      }
    }
    assert.ok(part.lines.every(([en,zh,cue])=>en&&zh&&cue!==undefined),part.title);
  }
  for(const w of [...words,...sight[i].split('|')])assert.ok(practised.has(key(w)),u.id+' needs practice for '+w);
  for(const s of speaking[i].split('|'))assert.ok(spoken.has(s),u.id+' needs oral practice for '+s);
  tested+=words.length;
  const final=u.steps.at(-1).game;
  assert.ok(final.check&&final.rounds.length>=4);
  assert.ok(new Set(final.rounds.map(r=>final.rows[r[1]][2])).size>=2,u.id+' needs a mixed review');
  checks+=final.rounds.length;
  if(i%3===2)assert.match(revisions[(i+1)/3-1].place,/^复习/);
}
console.log('PASS',tested,'required word entries, sight words, oral targets, four reviews and',checks,'challenge questions');
