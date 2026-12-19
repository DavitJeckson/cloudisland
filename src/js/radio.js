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
// Preview the draft while the map sound pane is visible. Closing without
// saving automatically restores the stored settings on the same player.
function musicPreview(){
  if(scene!=='map'||!pop.open||!pop.classList.contains('prefs')||timeLocked())return null;
  const fields=$('#prefs').elements;
  return fields.musicVolume.closest('.pane').hidden?null:fields;
}
function wantsMusic(preview=musicPreview()){
  if(document.hidden||mapReading)return false;
  if(preview)return preview.sound.checked&&preview.music.checked;
  if(!data.music||!data.sound)return false;
  if(timeLocked())return limitMode==='rest'&&!restSpeaking;
  return pop.open?pop.classList.contains('wishView')||pop.classList.contains('wishCard'):scene==='map';
}
function syncMusic(){
  if(wantsMusic())music();else stopMusic();
}
function music(){
  const preview=musicPreview();
  if(!wantsMusic(preview))return;
  if(!radio){
    radio=new Audio();
    nextTrack();
    const format=radio.canPlayType?.('audio/ogg; codecs="opus"')?'file':'fallback';
    radio.src=islandSongs[songIndex][format];
    radio.onended=()=>{
      nextTrack();
      radio.src=islandSongs[songIndex][format];
      music();
    };
  }
  const level=(preview?preview.musicVolume.valueAsNumber:data.musicVolume)/100;
  if(radio.volume!==level)radio.volume=level;
  if(!radio.paused)return;
  radio.play().catch(error=>{
    // If audible autoplay is blocked, the next map click or key will retry.
    if(error.name!=='NotAllowedError'&&error.name!=='AbortError')console.warn('地图音乐播放失败',error);
  });
}
function stopMusic(){
  radio?.pause();
}
