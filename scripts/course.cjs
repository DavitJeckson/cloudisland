// Load the data declarations without starting a browser or playing a sound.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root } = require('./build.cjs');
const source = name => fs.readFileSync(path.join(root, 'src/js', name + '.js'), 'utf8');
const {schoolUnits,hosts,chats,chatLine,propsByName} = vm.runInNewContext(
  ['curriculum','island','chat','direction'].map(source).join('\n')+
    '\n;({schoolUnits,hosts,chats,chatLine,propsByName})', {}, {timeout:1500}
);
function collectLines(){
  const lines=new Set(['See you soon!','In the bag.','Yes, I do.']);
  for(const [i,u] of schoolUnits.entries()){
    lines.add(u.title);
    lines.add("I'm "+hosts[i].role+".");
    for(const p of u.parts){
      lines.add(p.note);
      for(const [en] of [...p.words,...p.lines])lines.add(en);
      for(const game of p.games)for(const wrong of game.wrong||[])lines.add(wrong);
    }
    chats[i].forEach((_,j)=>{
      const [q,,a,b]=chatLine(i,j);
      for(const s of [q,a,b])lines.add(s);
    });
  }
  return [...lines];
}
const poses=['待机','打招呼','回答','指物','看书','庆祝'];
const pictures=[['logo','游戏标题'],['atlas','全年十二单元地图'],['stroll','岛上散步 · 四组动作'],
  ...hosts.map(({name,role},i)=>['guide'+i,name+'老师 · '+role]),
  ...schoolUnits.map((u,i)=>['site'+i,'第 '+(i+1)+' 单元 · '+u.place]),
  ...poses.map((pose,i)=>['sun'+i,'Sunny · '+pose]),
  ...propsByName.map((word,i)=>['piece'+i,word])];
const art=pictures.map(([key])=>key);
module.exports={schoolUnits,hosts,collectLines,art,pictures};
if (require.main === module) {
  const prompts = require('../assets/audio/prompts.json');
  const lines = collectLines();
  const missing = lines.filter(x => !prompts.includes(x));
  const unused = prompts.filter(x => !lines.includes(x));
  console.log(JSON.stringify({ covered: lines.length - missing.length, missing, archived: unused.length }, null, 2));
  if (missing.length) process.exitCode = 1;
}
