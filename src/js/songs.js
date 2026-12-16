// One beat clock drives a soft original accompaniment. The current lyric
// follows the recorded voice, even at a different playback speed.
let songTimer=0;
const beatLength=460;
function drum(accent){
  if(!data.sound||!ac)return;
  const tone=ac.createOscillator(),amp=ac.createGain(),now=ac.currentTime;
  tone.type=accent?'sine':'triangle';
  tone.frequency.setValueAtTime(accent?160:340,now);
  tone.frequency.exponentialRampToValueAtTime(accent?58:145,now+.09);
  amp.gain.setValueAtTime(accent?.115:.045,now);
  amp.gain.exponentialRampToValueAtTime(.0001,now+.135);
  tone.connect(amp);amp.connect(ac.destination);tone.start(now);tone.stop(now+.14);
}
function clapSpark(){
  if(!motionOK)return;
  $('.schoolPlay .actor .pal')?.animate([{transform:'translateY(0)'},{transform:'translateY(-8%) rotate(-6deg)'},{transform:'translateY(0)'}],320);
  const pad=$('[data-a=clap]');
  const note=document.createElement('span');
  note.className='clapNote';note.innerHTML=piece(102,'cardArt');
  pad.append(note);
  note.addEventListener('animationend',()=>note.remove(),{once:true});
}
function stopSong(){
  clearInterval(songTimer);songTimer=0;
  const control=$('[data-a="sing"]');
  if(control)control.textContent='跟着唱';
}
function drawSong(){
  return '<div class="beatStrip">'+[1,2,3,4].map(i=>'<i>'+i+'</i>').join('')+'</div>'+
    '<div class="lyrics"></div><div class="row">'+button('sing','跟着唱','sky')+button('clap',piece(96,'cardArt')+' 拍手','primary')+
    button('verse','下一句')+'</div>';
}
function lyric(b){
  const [en,zh]=b.part.lines[b.game.lyrics[b.verse]];
  $('.lyrics').innerHTML='<b>'+en.split(' ').map(w=>'<span>'+esc(w)+'</span>').join(' ')+'</b><small>'+esc(zh)+'</small>';
  $('[data-a="verse"]').textContent=b.verse+1===b.game.lyrics.length?'唱完啦':'下一句';
}
function songAction(k,b){
  if(k==='clap'){
    notes([784,988],.055,.045);
    $('#schoolFeedback').innerHTML=piece(96,'cardArt')+' × '+(++b.claps);
    if(songTimer&&b.beatAt!=null){
      const phase=(performance.now()-b.beatAt)%beatLength;
      if(Math.min(phase,beatLength-phase)<=155){
        $('#schoolFeedback').innerHTML+='　跟上节拍啦！';
        clapSpark();
      }
    }
    return;
  }
  const playing=!!songTimer;
  silence();stopSong();
  if(k==='verse'){
    if(b.verse+1===b.game.lyrics.length)return schoolWin(b.part.lines[b.game.lyrics[b.verse]][0]);
    b.verse++;lyric(b);return;
  }
  if(k!=='sing'||playing)return;
  const tunes=[[523,659,784,659,587,659,523,392],[392,440,523,587,659,587,523,440],[523,587,659,784,880,784,659,587]];
  const tune=tunes[sel%3];
  let beat=0;
  const tick=()=>{
    if(board!==b||pop.open||correct)return stopSong();
    $$('.beatStrip i').forEach((el,i)=>el.classList.toggle('lit',beat%4===i));
    b.beatAt=performance.now();drum(beat%2===0);
    notes([tune[beat%8]],.1,.026);
    if(!(beat%4))notes([tune[beat%8]/2],.1,.023);
    beat++;
  };
  $('[data-a="sing"]').textContent='暂停';
  tick();songTimer=setInterval(tick,beatLength);
  if(!data.sound)return;
  const first=b.verse;
  speakQueue(b.game.lyrics.slice(first).map(i=>b.part.lines[i][0]),false,{
    bundled:true,gap:480,role:i=>lineRole(b.part,b.game.lyrics[first+i]),
    start(i){b.verse=first+i;lyric(b)},
    progress(f){
      const words=$$('.lyrics span');
      words.forEach((el,i)=>el.classList.toggle('lit',i<=Math.floor(f*words.length)));
    },
    fail:stopSong,end:stopSong
  });
}
