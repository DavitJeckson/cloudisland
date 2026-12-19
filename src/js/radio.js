// Keep one element across tracks and map visits, including browsers that grant
// playback permission per element. A lesson pauses the song at its current time.
let radio=null,songIndex=-1,mapReading=false,songBag=[];
function nextTrack(){
  if(!songBag.length){
    songBag=mix(islandSongs.map((_,i)=>i));
    if(songBag.length>1&&songBag.at(-1)===songIndex){
      [songBag[0],songBag[songBag.length-1]]=[songBag.at(-1),songBag[0]];
    }
  }
  songIndex=songBag.pop();
}
function wantsMusic(){
  if(!data.music||!data.sound||document.hidden||mapReading)return false;
  if(timeLocked())return limitMode==='rest'&&!restSpeaking;
  return pop.open?['wishView','wishCard'].includes(pop.className):scene==='map';
}
function music(){
  if(!wantsMusic())return;
  if(!radio){
    radio=new Audio();
    nextTrack();
    const format=radio.canPlayType?.('audio/ogg; codecs="opus"')?'file':'fallback';
    radio.src=islandSongs[songIndex][format];
    radio.volume=.52;
    radio.onended=()=>{
      nextTrack();
      radio.src=islandSongs[songIndex][format];
      music();
    };
  }
  if(!radio.paused)return;
  radio.play().catch(error=>{
    // If audible autoplay is blocked, the next map click or key will retry.
    if(error.name!=='NotAllowedError'&&error.name!=='AbortError')console.warn('地图音乐播放失败',error);
  });
}
function stopMusic(){
  radio?.pause();
}
