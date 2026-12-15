// Only the build needs Node. The browser gets ordinary data and works on file://.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.join(__dirname,'../src/curriculum');
const ids=Array.from({length:12},(_,i)=> (i<6?'1-':'2-')+(i%6+1));
const unique=a=>new Set(a).size===a.length;
function compile(id){
  const unit=JSON.parse(fs.readFileSync(path.join(dir,id+'.json'),'utf8'));
  const {words,lines,stages}=unit;
  function valid(ok,what){assert.ok(ok,id+' invalid '+what)}
  const prop=k=>valid(Number.isInteger(k)&&k>=0&&k<80,'prop '+k);
  valid(unit.id===id&&unique(stages.map(s=>s.id)),'unit or section ID');
  const spokenChinese=s=>typeof s==='string'&&/[\u3400-\u9fff]/.test(s);
  if(ids.includes(id)){
    for(const branch of ['start','first','second']){
      const row=unit.chat?.[branch];
      valid(Array.isArray(row)&&row.length===4&&row.every(s=>typeof s==='string'&&s.trim())&&
        spokenChinese(row[1])&&row[2]!==row[3],'chat '+branch);
    }
  }
  for(const [en,zh,cue] of Object.values(lines)){
    valid(en&&zh&&cue!=null,en);
    if(typeof cue==='number')prop(cue);
    else if(Array.isArray(cue))cue.forEach(prop);
    else if(cue.items){cue.items.forEach(prop);if(cue.counts)valid(cue.items.length===cue.counts.length,en)}
    else if(cue.pos){prop(cue.ref);prop(cue.moving);valid(['in','on','under','behind'].includes(cue.pos),en)}
    else if(typeof cue!=='string')prop(cue.id);
  }
  for(const [word,zh,icon] of Object.values(words))valid(word&&zh&&icon,word);
  for(const s of stages)valid(s.lines.length&&s.lines.every(k=>Object.hasOwn(lines,k))&&s.games.length,s.id+' stage content');
  const all=stages.flatMap((s,p)=>s.lines.map(k=>[...lines[k].slice(0,2),p,k]));
  const parts=stages.map(s=>{
    const wordIds=[...new Set([...s.words,...s.games.flatMap(g=>g.words||[])])];
    valid(wordIds.every(k=>words[k])&&unique(s.lines)&&s.note&&s.title,s.id);
    function index(list,k){const n=list.indexOf(k);valid(n>=0,s.id+' reference '+k);return n}
    const line=k=>index(s.lines,k);
    const games=s.games.map(g=>{
      const t={...g},bank=g.words||s.words;
      valid(['build','reply','match','read','place','trail','count','mole','hunt','speak','quiz','song'].includes(g.type),g.type);
      if(g.words)t.words=bank.map(k=>index(wordIds,k));
      if(['match','read','place','trail','mole','hunt'].includes(g.type)){
        valid(bank.length>=3&&bank.length<=6&&unique(bank.map(k=>words[k][0]))&&unique(bank.map(k=>words[k][1])),s.id+' word choices');
      }
      if(g.line)t.line=line(g.line);
      if(g.ask)t.ask=line(g.ask);
      if(g.type==='place'){
        prop(g.ref);prop(g.moving);
        bank.forEach((k,n)=>valid(lines[s.lines[n]][2].pos===k,s.id+' position'));
      }
      if(g.type==='count'){prop(g.piece);valid(g.total>=1&&g.total<=10,s.id)}
      if(g.type==='reply')valid(g.ask&&g.line&&g.wrong?.length===2&&spokenChinese(g.clue),s.id+' reply');
      if(g.wrong){
        t.wrong=g.wrong.map(k=>lines[k][0]);
        valid(unique([lines[g.line][0],...t.wrong]),s.id+' answers');
      }
      if(g.order){
        t.order=g.order.map(k=>index(bank,k));
        valid(unique(t.order),s.id+' trail');
      }
      if(g.turns){
        t.turns=g.turns.map(k=>Array.isArray(k)?k.map(line):line(k));
        t.line=Array.isArray(t.turns[0])?t.turns[0][1]:t.turns[0];
      }
      if(g.lyrics)t.lyrics=g.lyrics.map(line);
      if(g.type==='build'){
        const [,sentence,punctuation]=lines[g.line][0].match(/^(.+?)([.!?]?)$/);
        t.tiles=sentence.split(' ');t.punctuation=punctuation;
        valid(t.tiles.length>=2&&t.tiles.length<=4,s.id+' train length');
      }
      if(g.rounds){
        if(g.check)t.rows=all.map(row=>row.slice(0,3));
        const ref=k=>g.check?index(all.map(r=>r[3]),k):line(k);
        t.rounds=g.rounds.map(({clue,voice,answer,other,ask})=>{
          valid(clue&&spokenChinese(voice)&&other.length===2&&unique([answer,...other].map(k=>lines[k][0])),s.id+' quiz');
          return [clue,ref(answer),...other.map(ref),ask?ref(ask):null,voice];
        });
      }
      return t;
    });
    return {id:s.id,title:s.title,note:s.note,words:wordIds.map(k=>words[k]),base:s.words.length,lines:s.lines.map(k=>lines[k]),games};
  });
  return {id,place:unit.place,title:unit.title,parts,extra:unit.extra||[],chat:unit.chat};
}
const schoolUnits=ids.map(compile);
const revisions=[1,2,3,4].map(i=>compile('revision-'+i));
module.exports={schoolUnits,revisions};
