'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const bytes = file => fs.readFileSync(path.join(root, file));
const read = file => bytes(file).toString('utf8').replace(/\r\n/g, '\n');
// These files form one classic script, with shared top-level bindings.
// The last file calls init(). Preserve the order when adding a module.
const modules = [
  'curriculum', 'practice', 'bailian', 'media', 'radio', 'main', 'island', 'wishes', 'wildlife', 'houses',
  'direction', 'roles', 'teacher', 'school', 'songs', 'history', 'credentials', 'chat', 'reports', 'limits', 'transfer', 'preload', 'settings'
];
const sheets = ['main', 'scene', 'school', 'cinema', 'wishes', 'limits'];

// Paths are relative to index.html so the same release works over file:// and HTTP.
function versioned(file, content) {
  const hash = require('node:crypto').createHash('sha256').update(content).digest('hex').slice(0, 12);
  return './' + file + '?v=' + hash;
}
function publishAsset(file) {
  const source = path.join(root, 'assets', file);
  const target = path.join(root, 'dist', file);
  const content = fs.readFileSync(source);
  if (!content.length) throw new Error('Empty asset ' + file);
  // A page refresh rebuilds the preview. Leave unchanged media alone during playback.
  if (!fs.existsSync(target) || !content.equals(fs.readFileSync(target))) {
    fs.writeFileSync(target, content);
  }
  return versioned(file, content);
}

// Some static servers don't serve byte ranges. Chrome then treats Ogg as a
// stream (duration = Infinity). Opus granules count 48 kHz samples.
function songDuration(file) {
  const audio = bytes('assets/music/' + file);
  const head = audio.indexOf('OpusHead'), tail = audio.lastIndexOf('OggS');
  if (head < 0 || tail < head || tail + 14 > audio.length) return undefined;
  return (Number(audio.readBigUInt64LE(tail + 6)) - audio.readUInt16LE(head + 10)) / 48000;
}

function build() {
  for (const folder of ['art', 'audio', 'music']) {
    fs.mkdirSync(path.join(root, 'dist', folder), { recursive: true });
  }
  const {art, speechPlan,schoolUnits,revisions,tips} = require('./course.cjs');
  const images = Object.fromEntries(art.map(name => [name, publishAsset('art/' + name + '.webp')]));
  const audio = Object.create(null);
  const plan = speechPlan();
  const actors = Object.create(null);
  const lines = JSON.parse(read('assets/audio/prompts.json'));
  const seen = new Set();
  lines.forEach((line, i) => {
    if (!line || typeof line !== 'string' || seen.has(line)) {
      throw new Error('Invalid or duplicated prompt at index ' + i);
    }
    seen.add(line);
  });
  for (const {file,text,role} of plan) {
    if (!seen.has(text)) throw Error('Missing prompt: '+text);
    const url = publishAsset('audio/'+file);
    audio[text] ??= url;
    (actors[role] ??= Object.create(null))[text] = url;
  }
  for(const {text,file} of tips)audio[text]=publishAsset('audio/'+file);
  const songs = JSON.parse(read('assets/music/playlist.json')).map(({file, fallback}) => ({
    seconds: songDuration(file),
    file: publishAsset('music/' + file), fallback: publishAsset('music/' + fallback)
  }));
  const styles = sheets.map(f => read('src/styles/' + f + '.css')).join('\n');
  const script = [
    "'use strict';",
    'const lessonData='+JSON.stringify({schoolUnits,revisions},(k,v)=>k==='steps'?undefined:v)+';',
    'const teacherVoices=' + read('assets/audio/cast.json') + ';',
    'const actorFiles=' + JSON.stringify(actors) + ';',
    'const speechFiles=' + JSON.stringify(audio) + ';',
    'const gameTips=' + read('assets/audio/tips.json') + ';',
    'const img=' + JSON.stringify(images) + ';',
    'const islandSongs=' + JSON.stringify(songs) + ';',
    ...modules.map(f => read('src/js/' + f + '.js'))
  ].join('\n');
  new vm.Script(script, { filename: 'dist/game.js', displayErrors: false });
  fs.writeFileSync(path.join(root, 'dist/game.js'), script);
  fs.writeFileSync(path.join(root, 'dist/game.css'), styles);
  const page = read('src/template.html')
    .replace('./favicon.svg', publishAsset('favicon.svg'))
    .replace('./game.js', versioned('game.js', script))
    .replace('./game.css', versioned('game.css', styles));
  fs.writeFileSync(path.join(root, 'dist/index.html'), page);
  console.log('dist/index.html', art.length, 'images,', plan.length+tips.length, 'speech clips and', songs.length, 'songs');
}
module.exports = { build, root };
if (require.main === module) build();
