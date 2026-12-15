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
  'curriculum', 'practice', 'bailian', 'media', 'radio', 'main', 'island', 'wildlife', 'houses',
  'direction', 'teacher', 'school', 'songs', 'chat', 'settings'
];
const sheets = ['main', 'scene', 'school', 'cinema'];

// Paths are relative to index.html so the same release works over file:// and HTTP.
function publishAsset(file) {
  const source = path.join(root, 'assets', file);
  const target = path.join(root, 'dist', file);
  const content = fs.readFileSync(source);
  if (!content.length) throw new Error('Empty asset ' + file);
  // A page refresh rebuilds the preview. Leave unchanged media alone during playback.
  if (!fs.existsSync(target) || !content.equals(fs.readFileSync(target))) {
    fs.writeFileSync(target, content);
  }
  return './' + file;
}

function build() {
  for (const folder of ['art', 'audio', 'music']) {
    fs.mkdirSync(path.join(root, 'dist', folder), { recursive: true });
  }
  const {art, collectLines,schoolUnits,revisions} = require('./course.cjs');
  const images = Object.fromEntries(art.map(name => [name, publishAsset('art/' + name + '.webp')]));
  const audio = Object.create(null);
  const include = new Set(collectLines());
  const lines = JSON.parse(read('assets/audio/prompts.json'));
  const seen = new Set();
  lines.forEach((line, i) => {
    if (!line || typeof line !== 'string' || seen.has(line)) {
      throw new Error('Invalid or duplicated prompt at index ' + i);
    }
    seen.add(line);
    if (include.has(line)) audio[line] = publishAsset('audio/' + i + '.mp3');
  });
  if (Object.keys(audio).length !== include.size) throw Error('Missing voice clips. Run npm run assets:check.');
  const songs = JSON.parse(read('assets/music/playlist.json')).map(({file}) => publishAsset('music/' + file));
  const styles = sheets.map(f => read('src/styles/' + f + '.css')).join('\n');
  const script = [
    "'use strict';",
    'const lessonData='+JSON.stringify({schoolUnits,revisions},(k,v)=>k==='steps'?undefined:v)+';',
    'const speechFiles=' + JSON.stringify(audio) + ';',
    'const img=' + JSON.stringify(images) + ';',
    'const islandSongs=' + JSON.stringify(songs) + ';',
    ...modules.map(f => read('src/js/' + f + '.js'))
  ].join('\n');
  new vm.Script(script, { filename: 'dist/game.js', displayErrors: false });
  fs.writeFileSync(path.join(root, 'dist/game.js'), script);
  fs.writeFileSync(path.join(root, 'dist/game.css'), styles);
  fs.copyFileSync(path.join(root, 'src/template.html'), path.join(root, 'dist/index.html'));
  console.log('dist/index.html', art.length, 'images,', include.size, 'speech clips and', songs.length, 'songs');
}
module.exports = { build, root };
if (require.main === module) build();
