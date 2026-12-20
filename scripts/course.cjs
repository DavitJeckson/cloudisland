// Load the data declarations without starting a browser or playing a sound.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root } = require('./build.cjs');
const source = name => fs.readFileSync(path.join(root, 'src/js', name + '.js'), 'utf8');
const lessonData=require('./compile.cjs');
const {schoolUnits,revisions,hosts,propsByName,teacherLine}=vm.runInNewContext(
  ['curriculum','island','roles','direction'].map(source).join('\n')+'\n;({schoolUnits,revisions,hosts,propsByName,teacherLine})',
  {lessonData},{timeout:1500});
function speechPlan(){
  const ids=new Map(require('../assets/audio/prompts.json').map((s,i)=>[s,i]));
  const entries=new Map(),primary=new Set();
  function add(role,text){
    const id=ids.get(text);
    if(!text)throw Error('Missing line in '+role);
    const key=role+':'+text;
    if(entries.has(key))return;
    const file=primary.has(text)?id+'-'+role+'.mp3':id+'.mp3';
    entries.set(key,{role,text,file});
    primary.add(text);
  }
  const child=text=>add('Sunny',text);
  for(const [i,u] of [...schoolUnits,...revisions].entries()){
    const teacher=text=>add(hosts[i<12?i:(i-12)*3+2].role,text);
    teacher('可以说');
    if(u.chat){
      teacher(u.title);teacher("I'm "+hosts[i].role+".");
      teacher('See you soon!');teacher('Great!');
      ['Good morning.','How are you?', "I'm Sunny.",'Good!','Super!'].forEach(child);
      for(const [q,,a,b] of Object.values(u.chat)){teacher(q);child(a);child(b)}
    }
    for(const [en] of u.extra)teacher(en);
    for(const p of u.parts){
      teacher(p.note);
      for(const [en] of p.words)teacher(en);
      p.lines.forEach(([en],line)=>(teacherLine(p,line)?teacher:child)(en));
      for(const g of p.games){
        for(const en of [...g.wrong||[],...g.alts||[]])child(en);
        for(const en of g.tiles||[])teacher(en);
        if(g.clue)teacher(g.clue);
        if(g.type==='count')for(const n of 'one two three four five six seven eight nine ten'.split(' '))teacher(n);
        if(g.type==='speak'||g.type==='reply'){
          for(const turn of g.turns||[g.line])child(p.lines[Array.isArray(turn)?turn[1]:turn][0]);
        }
        for(const r of g.rounds||[]){
          teacher(r[5]);
          const rows=g.rows||p.lines;
          if(r[4]!=null)teacher(rows[r[4]][0]);
          for(const id of r.slice(1,4))child(rows[id][0]);
        }
      }
    }
  }
  return [...entries.values()];
}
const tips=Object.entries(require('../assets/audio/tips.json')).map(([key,text],i)=>
  ({key,text,file:i+'-Guide.mp3',role:'游戏旁白'}));
const collectLines=()=>[...new Set(speechPlan().map(t=>t.text))];
const poses=['待机','打招呼','回答','指物','看书','庆祝'];
const pictures=[['logo','游戏标题'],['grade1','一年级标题小字'],['atlas','全年十二单元地图'],['wish-tree','星星灯愿望树'],['stroll','岛上散步 · 四组动作'],
  ...hosts.map(({name,role},i)=>['guide'+i,name+'老师 · '+role]),
  ...schoolUnits.map((u,i)=>['site'+i,'第 '+(i+1)+' 单元 · '+u.place]),
  ...poses.map((pose,i)=>['sun'+i,'Sunny · '+pose]),
  ...propsByName.map((word,i)=>['piece'+i,word]),['cards','学习册和贴纸簿备用图集']];
const art=pictures.map(([key])=>key);
module.exports={speechPlan,schoolUnits,revisions,hosts,collectLines,art,pictures,tips};
if (require.main === module) {
  const prompts = require('../assets/audio/prompts.json');
  const lines = collectLines();
  const missing = lines.filter(x => !prompts.includes(x));
  const files=speechPlan().concat(tips).map(item=>item.file);
  const missingFiles=files.filter(file=>!fs.existsSync(path.join(root,'assets/audio',file)));
  const unused = prompts.filter(x => !lines.includes(x));
  console.log(JSON.stringify({ covered: lines.length - missing.length, clips:files.length, missingFiles, missing, archived: unused.length }, null, 2));
  if (missing.length||missingFiles.length) process.exitCode = 1;
}
