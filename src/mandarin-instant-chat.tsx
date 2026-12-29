import {useEffect,useRef,useState} from 'react'
import {instantTurn,tutorFailure,type InstantGate} from './mandarin-instant-session'
import {type Message,type TutorTurn} from './mandarin-plan-conversation'
import {useLocalMandarinSpeech} from './mandarin-local-speech'
import {TutorAudio} from './mandarin-tutor-audio'

type Exchange={answer:string;turn:TutorTurn;opening?:boolean}
export function InstantChat({verified,models,lesson,send}:{verified:boolean;models:string[];lesson:string;send:(request:string)=>Promise<string>}){
 const [protectedCredits,setProtectedCredits]=useState(false)
 const [consent,setConsent]=useState(false)
 const [text,setText]=useState('')
 const [exchanges,setExchanges]=useState<Exchange[]>([])
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [blocked,setBlocked]=useState(false)
 const active=useRef(true),pending=useRef(false),generation=useRef(0)
 const speech=useLocalMandarinSpeech()
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++}},[])
 useEffect(()=>{generation.current++;setExchanges([]);setText('');setError('');setBlocked(false);setConsent(false);setProtectedCredits(false)},[verified,models.join('|'),lesson])
 const allowed=verified&&models.length>0&&protectedCredits&&consent&&!blocked
 async function submit(opening=false){
  if(!allowed||pending.current||speech.phase!=='idle'||(opening?exchanges.length>0:!text.trim()||exchanges.length===0))return
  const answer=opening?'Start the selected Mandarin lesson now. Greet me briefly and ask your first question.':text.trim(),ticket=generation.current
  const gate:InstantGate={verified,models,creditsProtected:protectedCredits,consent}
  const history:Message[]=exchanges.flatMap(e=>[{role:'user',content:e.answer},{role:'assistant',content:JSON.stringify(e.turn)}])
  pending.current=true;setBusy(true);setError('')
  try{
   const turn=await instantTurn(gate,lesson,history,answer,send)
   if(active.current&&ticket===generation.current){setExchanges(v=>[...v,{answer,turn,opening}].slice(-30));setText('')}
  }catch(e){if(active.current&&ticket===generation.current){const failure=tutorFailure(e);setError(failure.message);setBlocked(failure.blocked)}}
  finally{pending.current=false;if(active.current)setBusy(false)}
 }
 return <div className="lab-skill">
  <h3>Live Mandarin lesson</h3>
  {!verified||!models.length?<p>Connect ChatGPT and check tutor models above first. Offline practice is always available.</p>:<>
   <p>Using ChatGPT plan · {models[0]==='gpt-6.2-sol'?'GPT-6.2 Sol (Low reasoning)':'Instant'}</p>{models[0]==='gpt-6.2-sol'&&<small>Sol uses plan allowance. No automatic model switching or retries.</small>}
   <p><a href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener noreferrer">Open ChatGPT Usage settings</a></p>
   <label><input type="checkbox" disabled={busy} checked={protectedCredits} onChange={e=>setProtectedCredits(e.target.checked)}/> I verified in ChatGPT Usage settings that this app cannot spend purchased credits. If unsure, practise offline.</label>
   <label><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> Allow lesson text to be sent to ChatGPT using my plan.</label>
   {exchanges.length===0&&<><p>The tutor asks the first question. Listen, then speak or type your answer.</p><button className="lab-primary" disabled={!allowed||busy} onClick={()=>void submit(true)}>{busy?'Starting lesson…':'Start lesson'}</button>{!allowed&&!blocked&&<small>Confirm both settings above to start.</small>}</>}
   {exchanges.map((e,i)=><div className="lab-bubble" key={i}>{!e.opening&&<p><strong>You:</strong> {e.answer}</p>}<p lang="zh-Hans" className="lab-hanzi">{e.turn.mandarin}</p><p className="lab-pinyin">{e.turn.pinyin}</p><p>{e.turn.english}</p>{e.turn.correction&&<p><strong>Feedback:</strong> {e.turn.correction}</p>}{speech.phase==='idle'&&<TutorAudio text={e.turn.mandarin}/>}</div>)}
   {exchanges.length>0&&<><label>Your reply<textarea rows={2} maxLength={2000} value={text} disabled={busy||speech.phase!=='idle'} onChange={e=>setText(e.target.value)} placeholder="Say 你好 or type a Mandarin reply"/></label>
   {speech.available&&<div className="lab-actions">{speech.phase==='idle'?<button disabled={!allowed||busy} onClick={()=>void speech.start(setText,setError)}>Speak reply</button>:<><button disabled={speech.phase!=='listening'} onClick={()=>void speech.stop(setError)}>Stop and transcribe</button><button onClick={()=>void speech.cancel()}>Cancel</button></>}</div>}
   <button className="lab-primary" disabled={!allowed||busy||speech.phase!=='idle'||!text.trim()} onClick={()=>void submit()}>{busy?'Waiting for tutor…':'Send reply'}</button>
   <button disabled={busy||speech.phase!=='idle'} onClick={()=>{generation.current++;setExchanges([]);setText('');setError('')}} >End lesson</button></>}
   <small>Only Start lesson and Send reply call ChatGPT. Speech recognition is local; reply audio uses bundled clips or an installed device voice (not dynamic CosyVoice). Text feedback does not score pronunciation. This lesson history is temporary.</small>
  </>}
  {error&&<p role="status">{error}</p>}{blocked&&<p>New tutor requests are paused. Use offline practice, or resolve the issue and reconnect.</p>}
 </div>
}
