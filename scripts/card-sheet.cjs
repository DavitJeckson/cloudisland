// Pack all existing piece IDs into one independently loadable fallback for the books.
const {execFileSync}=require('node:child_process');
const {art}=require('./course.cjs');
const path=require('node:path');
const {root}=require('./build.cjs');
const size=96, cols=12, rows=12;
const files=art.filter(k=>/^piece\d+$/.test(k));
if(files.length>cols*rows)throw Error('Increase card sheet grid');
const cells=files.map(key=>execFileSync('ffmpeg',[
  '-v','error','-i',path.join(root,'assets/art',key+'.webp'),
  '-vf',`scale=${size}:${size}:force_original_aspect_ratio=decrease:flags=lanczos,format=rgba,pad=${size}:${size}:(ow-iw)/2:(oh-ih)/2:color=black@0`,
  '-f','rawvideo','-pix_fmt','rgba','-'
]));
execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba',
  '-video_size',size+'x'+size,'-i','-','-vf',`tile=${cols}x${rows}:color=black@0`,
  '-frames:v','1','-c:v','libwebp','-quality','90',path.join(root,'assets/art/cards.webp')
],{input:Buffer.concat(cells)});
