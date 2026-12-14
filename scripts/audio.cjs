// Optional. Generate all clips or a list of zero-based clip IDs with FFmpeg + Flite.
// No external API calls. Read the reviewed prompt list to keep clip IDs stable.
const { execFile } = require('node:child_process');
const run = require('node:util').promisify(execFile);
const path = require('node:path');
const fs = require('node:fs');
const { root } = require('./build.cjs');
const lines = require('../assets/audio/prompts.json');
const pronunciation = require('../assets/audio/pronunciations.json');
const cwd = path.join(root, 'work', 'audio');
fs.mkdirSync(cwd, { recursive: true });
const args = process.argv.slice(2);
const isChinese = line => /[\u3400-\u9fff]/.test(line);
const ids = args.length ? [...new Set(args.map(Number))] : lines.map((_, i) => i).filter(i => !isChinese(lines[i]));
for (const id of ids) {
  if (!Number.isInteger(id) || !lines[id]) throw Error('Unknown prompt index ' + id);
  if (isChinese(lines[id])) throw Error('Flite is English only. Use scripts/voices.ps1 for Chinese narration.');
}

async function generate(id) {
  const text = lines[id];
  fs.writeFileSync(path.join(cwd, id + '.txt'), pronunciation[text] || text);
  await run('ffmpeg', [
    '-nostdin', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i',
    `flite=textfile=${id}.txt:voice=slt`,
    '-af', 'highpass=f=95,volume=1.9,alimiter=limit=0.9,apad=pad_dur=0.12',
    '-ar', '16000', '-b:a', '48k', id + '.mp3'
  ], { cwd });
}
let cursor = 0;
async function worker() {
  while (cursor < ids.length) await generate(ids[cursor++]);
}
Promise.all(Array.from({ length: 4 }, worker)).then(() => {
  console.log(ids.length, 'clips written under work/audio. Review before copying into assets/audio.');
}).catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
