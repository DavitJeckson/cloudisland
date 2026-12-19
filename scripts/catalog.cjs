'use strict';
// A local, file:// compatible index for designers and course authors.
const fs = require('node:fs');
const path = require('node:path');
const { root } = require('./build.cjs');
const { pictures:art, speechPlan } = require('./course.cjs');
const lines = speechPlan().concat(require('./course.cjs').tips);
const songs = require('../assets/music/playlist.json');
const esc = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const masters = [
  ['grade1','一年级标题小字'],
  ['wish-tree','星星灯愿望树'],
  ['stroll','岛上散步 · 四组动作'],
  ['atlas','全年地图'], ['logo','标题'], ['guides-a','老师 1–6'], ['guides-b','老师 7–12'], ['sunny-year','Sunny 的六个动作'],
  ...[1,2,3].map(i=>['sets-'+i,'课堂背景 '+(4*i-3)+'–'+4*i]),
  ...[1,2,3,4,5].map(i=>['props-'+i,'道具 '+(16*i-16)+'–'+(16*i-1)]),
  ['props-class','课堂道具 80–104'],['props-actions','动作与道具 105–120'],['props-verbs','动作与颜色词组 121–136']
];
const picture = (set, ext) => ([key, desc]) => {
  const url = '../assets/' + set + '/' + key + ext;
  return `<a class="entry" href="${url}" target="_blank" rel="noopener"><img alt="" loading="lazy" src="${url}"><b>${esc(desc)}</b><code>${key + ext}</code></a>`;
};
const body = `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>云朵英语岛 · 素材索引</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:1280px;padding:28px;background:#f3f8fc;color:#193954;font:16px/1.55 system-ui,"Microsoft YaHei",sans-serif}
header{display:flex;align-items:center;min-height:200px;padding:36px;border-radius:24px;background:linear-gradient(100deg,#144f79 5%,#136088dd 37%,#186fa71a 84%),url(../assets/art/atlas.webp) center 51%/cover;color:white}
h1{font-size:clamp(26px,4vw,44px);margin:0}p{margin:.5rem 0}nav{display:flex;align-items:center;flex-wrap:wrap;gap:12px;position:sticky;top:0;background:#f3f8fcf7;padding:15px 0;z-index:1}
input,button,nav a{border:1px solid #cbdeea;border-radius:14px;background:white;padding:10px 16px;font:inherit;color:inherit}
input{flex:1;min-width:220px}a{text-decoration:none;color:inherit}a:hover,button:hover,button.on{background:#e1f7ff;box-shadow:0 3px 12px #23597d1c}
h2{margin:32px 0 14px;scroll-margin-top:116px}section{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:16px}
.entry{padding:12px;border-radius:16px;display:grid;gap:6px;background:white;border:1px solid #dbe8ee}
img{width:100%;height:143px;object-fit:contain;background:linear-gradient(135deg,#eafaff,#eceafa);border-radius:11px}b{margin-left:4px}code{color:#53758f;font-size:13px;margin-left:4px}
#sounds{grid-template-columns:repeat(auto-fill,minmax(296px,1fr));gap:8px}
button.entry{cursor:pointer;text-align:left;display:flex;align-items:center;gap:12px}button.on{background:#d5f8ec}button i{font-style:normal;color:#117dab}button span{flex:1}
[hidden]{display:none!important}audio{max-width:100%;height:36px}small{font-size:15px}#notice{color:#23678f;margin-bottom:12px}
</style>
<header><div><small>CLOUD ISLAND　/　制作资料</small><h1>云朵英语岛 · 素材索引</h1><p>点图片看原尺寸，点曲名或句子试听音乐、示范音和旁白。<br>请在解压后的项目文件夹中打开。</p></div></header>
<nav><input type="search" aria-label="查找素材" placeholder="输入角色、单词、句子或文件名…">
<a href="#game">游戏图 ${art.length}</a><a href="#original">原图 ${masters.length}</a><a href="#music">音乐 ${songs.length}</a><a href="#voices">语音 ${lines.length}</a><audio controls preload="none"></audio></nav>
<div id="notice" role="status"></div>
<h2 id="game">游戏图 · assets/art</h2><p>当前版本打包的地图、老师、课堂、主角和道具。语音保留原文件编号。</p>
<section>${art.map(picture('art','.webp')).join('\n')}</section>
<h2 id="original">美术原图 · assets/masters</h2><section>${masters.map(picture('masters','.png')).join('\n')}</section>
<h2 id="music">地图音乐 · assets/music</h2>
<section>${songs.map(({unit,title,en,file,fallback})=>`<button class="entry" type="button" data-clip="../assets/music/${file}" data-fallback="../assets/music/${fallback}"><i>▶</i><span>${esc(title)}<br>${esc(en)}<br>第 ${unit} 单元儿歌</span><code>${file}</code></button>`).join('')}</section>
<h2 id="voices">英语示范音与中文旁白 · assets/audio</h2>
<section id="sounds">${lines.map(({text:s,file,role}) => `<button class="entry" type="button" data-clip="../assets/audio/${file}"><i>▶</i><span>${role} · ${esc(s)}</span><code>${file}</code></button>`).join('\n')}</section>
<script>
const box = document.querySelector('input'), statusText = document.querySelector('#notice');
const entries = Array.from(document.querySelectorAll('.entry')), player = document.querySelector('audio');
box.oninput = () => {
  const query = box.value.trim().toLowerCase().replaceAll('’',"'");
  let count = 0;
  for (const node of entries) {
    node.hidden = !node.textContent.toLowerCase().includes(query);
    if(!node.hidden) count++;
  }
  for(const section of document.querySelectorAll('section')) {
    const hide = !section.querySelector('.entry:not([hidden])');
    section.hidden = hide;
    let title = section.previousElementSibling;
    if (title.tagName === 'P') { title.hidden = hide; title = title.previousElementSibling; }
    title.hidden = hide;
  }
  statusText.textContent = query ? '找到 ' + count + ' 条结果' : '';
};
let last;
document.addEventListener('click', event => {
  const btn = event.target.closest('[data-clip]');
  if (!btn) return;
  last?.classList.remove('on');
  last = btn;
  last.classList.add('on');
  player.src = btn.dataset.fallback && !player.canPlayType('audio/ogg; codecs="opus"')
    ? btn.dataset.fallback : btn.dataset.clip;
  player.play().catch(() => {statusText.textContent = '无法播放，请检查文件路径和浏览器声音权限。'});
});
player.onended = () => last?.classList.remove('on');
</script></html>`;
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/catalog.html'), body);
console.log('docs/catalog.html', art.length + masters.length + lines.length + songs.length, 'resources');
