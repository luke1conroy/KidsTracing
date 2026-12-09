let context:AudioContext|undefined
let cancelPending:(()=>void)|undefined

/** Unlock playback within a genuine touch or click; the reward itself may happen on a move. */
export function prepareCelebration(){
 try{
  context??=new AudioContext()
  if(context.state==='suspended') void context.resume().catch(()=>{})
 }catch{
  // Visual feedback still works without Web Audio.
 }
}

export function stopPendingCelebration(){cancelPending?.();cancelPending=undefined}

export function celebrate(){
 const audio=context
 if(!audio) return
 if(audio.state!=='running'){
  stopPendingCelebration()
  const play=()=>{
   stopPendingCelebration()
   void audio.resume().then(()=>{if(audio.state==='running')playBurst(audio)}).catch(()=>{})
  }
  document.addEventListener('pointerup',play,{capture:true,once:true})
  const timer=window.setTimeout(()=>stopPendingCelebration(),1200)
  cancelPending=()=>{clearTimeout(timer);document.removeEventListener('pointerup',play,true)}
  return
 }
 playBurst(audio)
}

function playBurst(audio:AudioContext){
 const start=audio.currentTime+0.012
 const duration=0.16
 const burst=audio.createBuffer(1,Math.ceil(audio.sampleRate*duration),audio.sampleRate)
 const samples=burst.getChannelData(0)
 for(let i=0;i<samples.length;i++){
  const position=i/samples.length
  samples[i]=(Math.random()*2-1)*Math.min(1,position*55)*(1-position)**3
 }
 const noise=audio.createBufferSource(), tone=audio.createBiquadFilter(), level=audio.createGain()
 noise.buffer=burst;tone.type='bandpass';tone.frequency.value=720;tone.Q.value=0.6
 level.gain.value=0.10
 noise.connect(tone).connect(level).connect(audio.destination)
 noise.start(start)
 for(const [delay,hz] of [[0.08,784],[0.16,988],[0.25,1175]]){
  const t=start+delay, oscillator=audio.createOscillator(), gain=audio.createGain()
  oscillator.type='sine'; oscillator.frequency.value=hz
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(0.055,t+0.019)
  gain.gain.exponentialRampToValueAtTime(0.001,t+0.18)
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start(t);oscillator.stop(t+0.19)
 }
}
