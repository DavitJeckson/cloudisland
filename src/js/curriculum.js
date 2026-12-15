// Stable IDs in the source are validated and resolved at build time.
const {schoolUnits,revisions}=lessonData;
for(const u of [...schoolUnits,...revisions]){
  u.steps=u.parts.flatMap((part,p)=>part.games.map((game,g)=>({part,p,game,g})));
}
const bookLabel=i=>(i<6?'上册':'下册')+' U'+(i%6+1);
