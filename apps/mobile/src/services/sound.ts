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
  if (!enabled || !browser) return;
  try {
    const Audio=window.AudioContext||(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!Audio)return;
    if(!context||context.state==='closed')context=new Audio({latencyHint:'interactive'});
    if(context.state!=='running')void context.resume().catch(()=>{});
  } catch {}
}
function tone(frequency:number, delay:number, decay:number, volume:number){
  if (!context || !enabled || context.state==='closed') return;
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
    if(enabled&&context&&context.state!=='running')unlock();
    if(!enabled || !context || e.pointerType!=='mouse' || Date.now()-last<200) return;
    const tile=(e.target as Element)?.closest?.('[role="button"],[role="tab"],[role="switch"],[role="link"],button');
    if(!tile || (e.relatedTarget instanceof Node && tile.contains(e.relatedTarget))) return;
    last=Date.now();
    tone(740,0,.17,.092);tone(1109,.04,.14,.045);
  };
  const click=(e:MouseEvent)=>{
    if(!enabled||!(e.target instanceof Element))return;
    const control=e.target.closest('[role="button"],[role="tab"],[role="link"],[role="switch"],button');
    if(!control||control.getAttribute('aria-disabled')==='true')return;
    unlock();
    tone(554,0,.19,.17);
    tone(831,.045,.22,.11);
  };
  window.addEventListener('click',click,true);
  window.addEventListener('pointerdown',unlock,true);
  window.addEventListener('touchend',unlock,true);
  window.addEventListener('pointerup',unlock,true);
  window.addEventListener('keydown',unlock,true);
  window.addEventListener('pointerover',hover,true);
  return ()=>{
    window.removeEventListener('click',click,true);
    window.removeEventListener('pointerdown',unlock,true);
    window.removeEventListener('touchend',unlock,true);
    window.removeEventListener('pointerup',unlock,true);
    window.removeEventListener('keydown',unlock,true);
    window.removeEventListener('pointerover',hover,true);
  };
}
export async function celebrate(){
  if (!enabled) return;
  if(browser){
    unlock();
    [659.25,830.61,987.77,1318.51].forEach((f,i)=>tone(f,i*.105,.70,.14));
    return;
  }
  const {Audio}=require('expo-av') as typeof import('expo-av');
  const {sound}=await Audio.Sound.createAsync(require('../../assets/reward.wav'),{shouldPlay:true});
  sound.setOnPlaybackStatusUpdate(status=>{
    if(status.isLoaded && status.didJustFinish) void sound.unloadAsync();
  });
}

let tapSound:import('expo-av').Audio.Sound|undefined;
let preparing=false;
export async function nativeTap(){
  if(browser||!enabled||preparing||Date.now()-last<110)return;
  last=Date.now();
  preparing=true;
  try{
    if(!tapSound){
      const {Audio}=require('expo-av') as typeof import('expo-av');
      tapSound=(await Audio.Sound.createAsync(require('../../assets/tap.wav'))).sound;
    }
    if(enabled)await tapSound.replayAsync();
  }catch{/* Device audio may be unavailable. */}finally{preparing=false}
}
