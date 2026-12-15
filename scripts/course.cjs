// Load the data declarations without starting a browser or playing a sound.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root } = require('./build.cjs');
const source = name => fs.readFileSync(path.join(root, 'src/js', name + '.js'), 'utf8');
const lessonData=require('./compile.cjs');
const {schoolUnits,revisions,hosts,propsByName}=vm.runInNewContext(
  ['curriculum','island','direction'].map(source).join('\n')+'\n;({schoolUnits,revisions,hosts,propsByName})',
  {lessonData},{timeout:1500});
function collectLines(){
  const lines=new Set(['See you soon!','Good morning.','How are you?',"I'm Sunny.",'Great!','Good!','Super!']);
  for(const [i,u] of [...schoolUnits,...revisions].entries()){
    if(u.chat){
      lines.add(u.title);lines.add("I'm "+hosts[i].role+".");
      for(const [q,,a,b] of Object.values(u.chat))for(const en of [q,a,b])lines.add(en);
    }
    for(const [en] of u.extra)lines.add(en);
    for(const p of u.parts){
      lines.add(p.note);
      for(const [en] of [...p.words,...p.lines])lines.add(en);
      for(const g of p.games){
        for(const en of [...g.wrong||[],...g.alts||[],...g.tiles||[]])lines.add(en);
        if(g.clue)lines.add(g.clue);
        for(const r of g.rounds||[])lines.add(r[5]);
      }
    }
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
module.exports={schoolUnits,revisions,hosts,collectLines,art,pictures};
if (require.main === module) {
  const prompts = require('../assets/audio/prompts.json');
  const lines = collectLines();
  const missing = lines.filter(x => !prompts.includes(x));
  const unused = prompts.filter(x => !lines.includes(x));
  console.log(JSON.stringify({ covered: lines.length - missing.length, missing, archived: unused.length }, null, 2));
  if (missing.length) process.exitCode = 1;
}
