// The actor on screen and the audio renderer share this casting rule.
function teacherLine(part,line){
  if(line<0)return true;
  const en=part.lines[line][0];
  return part.games.some(g=>g.ask===line||g.turns?.some(t=>Array.isArray(t)&&t[0]===line))||
    /\?$|^(Show|Look|Come|Put|Swim|Fly|Jump|Sunny|Open|Close|Count|Book up|Pencil down)\b/.test(en);
}
function lineRole(part,line,unit=sel){
  return teacherLine(part,line)?hosts[unit].role:'Sunny';
}
function rowRole(t,index){
  return lineRole(t.part,index-t.part.words.length);
}
function courseClip(text,role=hosts[sel].role){
  return actorFiles[role]?.[text]??actorFiles.Sunny[text]??speechFiles[text];
}
