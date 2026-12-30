/** Foreground turn-taking. No inference retry, silence or empty transcript submission.
 * A local silence retry gives a learner thinking time without spending a model turn.
 */
export type VoiceLoopPorts<T>={
 speak:(turn:T,signal:AbortSignal)=>Promise<void>
 listen:(signal:AbortSignal)=>Promise<string>
 reply:(transcript:string)=>Promise<T|null>
 silence?:()=>void
 checkpoint?:(turn:T,signal:AbortSignal)=>Promise<'none'|'continue'|'pause'|'finish'>
}
export async function runVoiceLoop<T>(initial:T,ports:VoiceLoopPorts<T>,signal:AbortSignal,maxReplies=20):Promise<'paused'|'silence'|'limit'|'finished'>{
 let turn=initial
 for(let count=0;count<=maxReplies;count++){
  if(signal.aborted)return 'paused'
  await ports.speak(turn,signal)
  if(signal.aborted)return 'paused'
  if(ports.checkpoint){
   const decision=await ports.checkpoint(turn,signal)
   if(signal.aborted||decision==='pause')return 'paused'
   if(decision==='finish')return 'finished'
   if(decision==='continue'){await ports.speak(turn,signal);if(signal.aborted)return 'paused'}
  }
  if(count===maxReplies)return 'limit'
  let transcript=(await ports.listen(signal)).trim()
  if(signal.aborted)return 'paused'
  if(!transcript&&ports.silence){
   ports.silence()
   if(signal.aborted)return 'paused'
   transcript=(await ports.listen(signal)).trim()
  }
  if(signal.aborted)return 'paused'
  if(!transcript)return 'silence'
  const next=await ports.reply(transcript)
  if(signal.aborted||next===null)return 'paused'
  turn=next
 }
 return 'limit'
}
