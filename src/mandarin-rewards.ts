export type RewardPreferences={sound:boolean;vibration:boolean;celebrations:boolean}
export const defaultRewards:RewardPreferences={sound:false,vibration:false,celebrations:true}
export function readRewards(raw:string|null):RewardPreferences{
 try{const v=JSON.parse(raw??'null');return {sound:v?.sound===true,vibration:v?.vibration===true,celebrations:v?.celebrations!==false}}catch{return {...defaultRewards}}
}
type RewardKind='correct'|'quiz'|'level'
let context:AudioContext|undefined
export function rewardFeedback(kind:RewardKind,preferences:RewardPreferences){
 if(typeof window==='undefined'||document.hidden)return
 if(preferences.vibration&&typeof navigator.vibrate==='function'){try{navigator.vibrate(kind==='correct'?20:[30,40,50])}catch{}}
 if(!preferences.sound||typeof AudioContext==='undefined')return
 try{
  context??=new AudioContext()
  const ctx=context
  const play=()=>{
   if(ctx.state!=='running')return
   const notes=kind==='correct'?[660,880]:kind==='quiz'?[523,659,784]:[523,659,784,1047]
   const start=ctx.currentTime
   notes.forEach((frequency,i)=>{
    const oscillator=ctx.createOscillator(),gain=ctx.createGain(),t=start+i*.095
    oscillator.type='sine';oscillator.frequency.value=frequency
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.045,t+.015);gain.gain.exponentialRampToValueAtTime(.0001,t+.12)
    oscillator.connect(gain);gain.connect(ctx.destination)
    oscillator.start(t);oscillator.stop(t+.13);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()}
   })
  }
  if(ctx.state==='running')play();else void ctx.resume().then(play).catch(()=>{})
 }catch{}
}
