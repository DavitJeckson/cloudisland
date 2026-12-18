// Keep one element across tracks and map visits, including browsers that grant
// playback permission per element. A lesson pauses the song at its current time.
let radio=null,songIndex=0,mapReading=false;
function music(){
  if(scene!=='map'||!data.music||!data.sound||pop.open||document.hidden||mapReading)return;
  if(!radio){
    radio=new Audio();
    const format=radio.canPlayType?.('audio/ogg; codecs="opus"')?'file':'fallback';
    radio.src=islandSongs[songIndex][format];
    radio.volume=.33;
    radio.onended=()=>{
      songIndex=(songIndex+1)%islandSongs.length;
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
