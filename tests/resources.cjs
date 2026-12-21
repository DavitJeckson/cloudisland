const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { root } = require('../scripts/build.cjs');
const { speechPlan, collectLines, schoolUnits, art } = require('../scripts/course.cjs');
const prompts = require('../assets/audio/prompts.json');
const read = f => fs.readFileSync(path.join(root, f));
// Keep the grade-one vocabulary and sentence targets independent from the game definitions.
// Each requirement must appear in the corresponding unit's two-pass teacher material.
const syllabus = [
  ["Good morning.|Here, Mr Leo.|Here, Miss Gao.|Super!|Good!|OK!|Great!", "What's your name?|My name is Sunny.|I'm Sunny.|How are you?|I'm fine, thank you. And you?"],
  ['bag|book|pencil|pencil-case|ruler|eraser|new|have','I have a book.|I have a new bag.|Show me your ruler.|Open your book.|Close your book.|Me too!'],
  ['one|two|three|four|five|six|seven|eight|nine|ten|dog|teddy bear|cat|doll','How many cats?|I have six new pencils.'],
  ['purple|blue|green|yellow|orange|red|pink|black',"What colour is it?|It's green.|I like pink.|Are you OK?|I'm OK.|Sorry, Bobby."],
  ['plane|car|puzzle|train|scooter|skip rope|cap|watch',"Do you have a scooter?|Yes, I do.|No, I don't.|Here's my plane.|I have a train.|It's red and green.|It's new.|I like my train."],
  ['lion|monkey|rabbit|elephant|kangaroo|fish|bird|run|jump|walk|swim|fly|swing',"Andy is a monkey.|A fish can swim.|Jump like a kangaroo.|Let me help you.|Thank you."],
  ['grandpa|grandma|father|mother|sister|brother|baby|short|tall|big|small',"Who's this?|My mother.|Amy's mother.|Andy's bag"],
  ['house|living-room|bedroom|kitchen|washroom|sleep|eat|cook|play|wash|watch TV',"Where's Sammy?|In the bedroom.|Let's play.|This is the kitchen."],
  ['room|bed|desk|chair|door|floor|in|on|under|behind',"What is it?|It's a chair.|It's the bag.|It's on the floor.|It's under the desk.|It's behind the door.|It's in the bag.|Put your book in your bag.|Put your book on your bag.|Put your book under your bag.|Put your book behind your bag."],
  ['sofa|closet|sink|toilet|table|fridge',"Where is it?|It's under the table.|It's behind the chair.|It's on the fridge.|It's in the closet.|I'm scared!"],
  ['spider|duck|mouse|frog|turtle|feed|furry|scary|fast|slow',"Is it a duck?|Yes, it is.|No, it isn't.|I want a turtle.|Cats are furry.|Spiders are scary.|Rabbits are fast.|Turtles are slow."],
  ['apple|ice-cream|noodles|tea|cookie|milk|orange|orange juice|hamburger|chicken|French fries|water|grape|cake|banana','What do you want?|I want orange juice.|Milk, a hamburger and an ice-cream, please.']
];
for (const [i,[bank,examples]] of syllabus.entries()) {
  const u=schoolUnits[i];
  const words=u.parts.flatMap(p=>p.words.map(w=>w[0]));
  const lines=u.parts.flatMap(p=>p.lines.map(row=>row[0]));
  for (const w of bank.split('|')) assert.ok(words.includes(w)||lines.includes(w),u.id+' missing '+w);
  for (const s of examples.split('|')) assert.ok(lines.some(en=>en.includes(s)),u.id+' missing '+s);
  for (const {part,game} of u.steps) {
    if (game.type==='trail') {
      let remaining=part.lines[game.ask][0].toLowerCase();
      for (const id of game.order) {
        const word=part.words[id][0].toLowerCase();
        const at=remaining.indexOf(word);
        assert.ok(at>=0,u.id+' sequence mismatch '+word);
        remaining=remaining.slice(at+word.length);
      }
    }
  }
}
console.log('PASS grade-one core vocabulary, model sentences and listening sequences');
assert.equal(new Set(art).size,173);
assert.ok(art.includes('grade1'));
assert.ok(art.includes('wish-tree'));
assert.ok(art.includes('cards'));
const songs = require('../assets/music/playlist.json');
assert.deepEqual(songs.map(track=>track.unit),schoolUnits.map((_,i)=>i+1));
const tracks=songs.flatMap(({file,fallback})=>[file,fallback]);
assert.deepEqual(fs.readdirSync(path.join(root,'dist/music')).sort(),[...tracks].sort());
const plan=speechPlan();
const {tips}=require('../scripts/course.cjs');
assert.deepEqual(fs.readdirSync(path.join(root,'dist/audio')).filter(f=>f.endsWith('.mp3')).sort(),
  plan.concat(tips).map(({file})=>file).sort(), 'Published speech files must match the current course and guide manifest');
assert.equal(tips.length,14);
const connectors=plan.filter(x=>x.text==='可以说');
assert.deepEqual(connectors.map(x=>x.role),Array.from(require('../scripts/course.cjs').hosts,h=>h.role));
assert.equal(new Set(connectors.map(({file})=>read('assets/audio/'+file).toString('base64'))).size,12);
for(const {file} of connectors)assert.deepEqual(read('assets/audio/'+file),read('dist/audio/'+file));
for(const {file} of tips)assert.ok(read('assets/audio/'+file).length>2500);
for(const {unit,file,fallback} of songs){
  assert.ok(file.startsWith('u'+String(unit).padStart(2,'0')+'-') && file.endsWith('.ogg'),file);
  assert.equal(fallback,file.replace(/\.ogg$/,'.mp3'));
  const bytes=read('assets/music/'+file);
  assert.ok(bytes.length>100000 && bytes.toString('ascii',0,4)==='OggS' && bytes.subarray(0,100).includes('OpusHead'),file);
  const mp3=read('assets/music/'+fallback);
  assert.ok(mp3.length>100000 && mp3.toString('ascii',0,3)==='ID3',fallback);
}
for (const key of art) {
  const bytes = read('assets/art/' + key + '.webp');
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', key);
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', key);
}
assert.equal(new Set(prompts).size, prompts.length);
const speech=collectLines();
for (const line of ['Three.', 'Eight.', 'Green.', "He's in the bedroom."]) assert.ok(speech.includes(line), line);
for (const line of speech) assert.ok(prompts.includes(line), 'Missing speech clip for ' + line);
for (const [i, line] of prompts.entries()) {
  const data = read('assets/audio/' + i + '.mp3');
  assert.ok(data.length > 256 && (data.toString('ascii', 0, 3) === 'ID3' || (data[0] === 255 && (data[1] & 224) === 224)), line);
}
console.log('PASS', schoolUnits.length, 'unit structures,', art.length, 'art links,', prompts.length, 'audio keys and headers');

// The contents of dist/ must work as a self-contained, relocatable release.
const page = read('dist/index.html').toString();
const versioned = file => './'+file+'?v='+require('node:crypto').createHash('sha256')
  .update(read('dist/'+file)).digest('hex').slice(0,12);
assert.ok(page.includes('href="'+versioned('game.css')+'"') && page.includes('src="'+versioned('game.js')+'"'));
assert.ok(page.includes('<link rel="icon" type="image/svg+xml" sizes="any" href="'+versioned('favicon.svg')+'">'));
assert.ok(read('dist/favicon.svg').equals(read('assets/favicon.svg')));
assert.doesNotMatch(page, /<style|<script>|data:|base64|\.\.\//i);
assert.ok(!fs.existsSync(path.join(root, 'index.html')));
const script = read('dist/game.js').toString();
assert.doesNotMatch(script, /data:(?:image\/webp|audio\/mpeg)|base64,[A-Za-z0-9+/]{100}|radioSwitch|toggleSong/);
const cast=require('../assets/audio/cast.json');
assert.equal(Object.keys(cast).length,13);
assert.equal(new Set(plan.map(row=>row.file)).size,plan.length);
for(const {role,file} of plan){
  assert.ok(cast[role],role);
  const data=read('assets/audio/'+file);
  assert.ok(data.length>2500 && data.toString('ascii',0,3)==='ID3',file);
}
const media = [
  ...art.map(key=>'art/'+key+'.webp'),
  ...plan.concat(tips).map(({file})=>'audio/'+file),
  ...tracks.map(file=>'music/'+file)
];
for (const asset of media) {
  assert.ok(script.includes('"'+versioned(asset)+'"'), 'Missing URL '+asset);
  assert.ok(read('dist/'+asset).equals(read('assets/'+asset)), 'Copy mismatch '+asset);
}
console.log('PASS root page, external JS, CSS and', media.length, 'published media files');

// Check the preview handler in memory, without opening a network port.
const preview = require('../scripts/dev.cjs');
for (const [method, url, expected, mime] of [
  ['GET', '/', 200, 'text/html'], ['GET', '/game.js?v=1', 200, 'text/javascript'],
  ['GET', versioned('favicon.svg').slice(1), 200, 'image/svg+xml'], ['GET', '/other.svg', 404],
  ['GET', '/game.css', 200, 'text/css'], ['GET', '/art/atlas.webp', 200, 'image/webp'],
  ['GET', '/music/u01-hello.ogg', 200, 'audio/ogg'],
  ['HEAD', '/music/u12-yummy.mp3', 200, 'audio/mpeg'],
  ['GET', '/music/jump.mp3', 404],
  ['GET', '/audio/'+prompts.indexOf('Good morning.')+'.mp3', 200, 'audio/mpeg'],
  ['GET', '/audio/'+plan.find(x=>x.file.includes('-')).file, 200, 'audio/mpeg'],
  ['GET', '/.env', 404], ['GET', '/../src/js/main.js', 404], ['GET', '/dist/../src/js/main.js', 404],
  ['GET', '/music/missing.mp3', 404], ['GET', '/dist/index.html', 404], ['POST', '/', 404]
]) {
  let done = false;
  const file = url==='/'?'index.html':url.slice(1).split('?')[0];
  preview({ method, url }, {
    setHeader() {},
    writeHead(status, headers) {
      assert.equal(status, expected, url);
      if (mime) assert.equal(headers['Content-Type'].split(';')[0], mime);
      return this;
    },
    end(body) {
      if (expected === 200 && method === 'GET') assert.ok(body.equals(read('dist/'+file)));
      else assert.equal(body, undefined);
      done = true;
    }
  });
  assert.ok(done);
}
console.log('PASS local preview routes');
