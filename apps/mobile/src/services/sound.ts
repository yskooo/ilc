import { Platform } from 'react-native';

let enabled = true;
let context:AudioContext | undefined;
let last = 0;
const browser = Platform.OS==='web' && typeof window!=='undefined';
if (browser) {
  try { enabled=localStorage.getItem('ilc-sounds')!=='off'; } catch {}
}
export function soundsEnabled(){return enabled;}
export function changeSounds(value:boolean){
  enabled=value;
  if (browser) {
    try { localStorage.setItem('ilc-sounds',value?'on':'off'); } catch {}
    if(value) unlock();
  }
}
function unlock(){
  if (!enabled || !browser || !window.AudioContext) return;
  try {
    context ??= new AudioContext();
    if(context.state==='suspended') void context.resume().catch(()=>{});
  } catch {}
}
function tone(frequency:number, delay:number, decay:number, volume:number){
  if (!context || !enabled) return;
  const osc=context.createOscillator(), gain=context.createGain();
  const start=context.currentTime+delay;
  osc.frequency.value=frequency;
  gain.gain.setValueAtTime(.0001,start);
  gain.gain.exponentialRampToValueAtTime(volume,start+.008);
  gain.gain.exponentialRampToValueAtTime(.0001,start+decay);
  osc.connect(gain); gain.connect(context.destination);
  osc.start(start); osc.stop(start+decay+.01);
}
export function installSounds(){
  if (!browser) return;
  const hover=(e:PointerEvent)=>{
    if(!enabled || !context || e.pointerType!=='mouse' || Date.now()-last<200) return;
    const tile=(e.target as Element)?.closest?.('[data-motion="tile"],[data-motion="video"],[data-motion="pill"]');
    if(!tile || (e.relatedTarget instanceof Node && tile.contains(e.relatedTarget))) return;
    last=Date.now();
    tone(784,0,.065,.018);
  };
  window.addEventListener('pointerup',unlock,true);
  window.addEventListener('keydown',unlock,true);
  window.addEventListener('pointerover',hover);
  return ()=>{
    window.removeEventListener('pointerup',unlock,true);
    window.removeEventListener('keydown',unlock,true);
    window.removeEventListener('pointerover',hover);
  };
}
export async function celebrate(){
  if (!enabled) return;
  if(browser){
    [659.25,830.61,987.77,1318.51].forEach((f,i)=>tone(f,i*.085,.60,.075));
    return;
  }
  const {Audio}=require('expo-av') as typeof import('expo-av');
  const {sound}=await Audio.Sound.createAsync(require('../../assets/reward.wav'),{shouldPlay:true});
  sound.setOnPlaybackStatusUpdate(status=>{
    if(status.isLoaded && status.didJustFinish) void sound.unloadAsync();
  });
}
