import {useEffect,useRef,useState} from 'react'
import {instantTurn,type InstantGate} from './mandarin-instant-session'
import {type Message,type TutorTurn} from './mandarin-plan-conversation'
import {useLocalMandarinSpeech} from './mandarin-local-speech'
import {TutorAudio} from './mandarin-tutor-audio'

type Exchange={answer:string;turn:TutorTurn}
export function InstantChat({verified,models,lesson,send}:{verified:boolean;models:string[];lesson:string;send:(request:string)=>Promise<string>}){
 const [protectedCredits,setProtectedCredits]=useState(false)
 const [consent,setConsent]=useState(false)
 const [text,setText]=useState('')
 const [exchanges,setExchanges]=useState<Exchange[]>([])
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const active=useRef(true),pending=useRef(false),generation=useRef(0)
 const speech=useLocalMandarinSpeech()
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++}},[])
 useEffect(()=>{generation.current++;setExchanges([]);setText('');setError('');setConsent(false);setProtectedCredits(false)},[verified,models.join('|'),lesson])
 const allowed=verified&&models.length>0&&protectedCredits&&consent
 async function submit(){
  if(!allowed||pending.current||!text.trim()||speech.phase!=='idle')return
  const answer=text.trim(),ticket=generation.current
  const gate:InstantGate={verified,models,creditsProtected:protectedCredits,consent}
  const history:Message[]=exchanges.flatMap(e=>[{role:'user',content:e.answer},{role:'assistant',content:JSON.stringify(e.turn)}])
  pending.current=true;setBusy(true);setError('')
  try{
   const turn=await instantTurn(gate,lesson,history,answer,send)
   if(active.current&&ticket===generation.current){setExchanges(v=>[...v,{answer,turn}].slice(-30));setText('')}
  }catch{if(active.current&&ticket===generation.current)setError('Instant reply failed or plan usage is unavailable. Try again manually or continue offline. No paid fallback.')}
  finally{pending.current=false;if(active.current)setBusy(false)}
 }
 return <div className="lab-skill">
  <h3>Chat with Instant · experimental</h3>
  <p>One text reply at a time through your own ChatGPT plan. Audio recognition is on-device; the text and recent lesson messages are sent only when you press Send. Dynamic CosyVoice is not enabled. Responses can use bundled audio or an available offline Android voice.</p>
  {!verified||!models.length?<p>Connect ChatGPT and check Instant models above first. Offline practice is always available.</p>:<>
   <p>Instant model: {models[0]}. No model upgrade, external API key or automatic fallback.</p>
   <a href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener noreferrer">Open ChatGPT Usage settings</a>
   <label><input type="checkbox" disabled={busy} checked={protectedCredits} onChange={e=>setProtectedCredits(e.target.checked)}/> I checked my account: this app cannot use purchased credits (app limit below 100% if available, or app credit use disabled). If I cannot verify this, I will continue offline.</label>
   <label><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> I consent to sending this lesson's text to ChatGPT using my plan. Usage may count against my included app allowance.</label>
   {exchanges.map((e,i)=><div className="lab-bubble" key={i}><p><strong>You:</strong> {e.answer}</p><p lang="zh-Hans" className="lab-hanzi">{e.turn.mandarin}</p><p className="lab-pinyin">{e.turn.pinyin}</p><p>{e.turn.english}</p>{e.turn.correction&&<p><strong>Feedback:</strong> {e.turn.correction}</p>}{speech.phase==='idle'&&<TutorAudio text={e.turn.mandarin}/>}</div>)}
   <label>Your reply<textarea rows={2} maxLength={2000} value={text} disabled={busy||speech.phase!=='idle'} onChange={e=>setText(e.target.value)} placeholder="Say 你好 or type a Mandarin reply"/></label>
   {speech.available&&<div className="lab-actions">{speech.phase==='idle'?<button disabled={!allowed||busy} onClick={()=>void speech.start(setText,setError)}>Speak reply</button>:<><button disabled={speech.phase!=='listening'} onClick={()=>void speech.stop(setError)}>Stop and transcribe</button><button onClick={()=>void speech.cancel()}>Cancel</button></>}</div>}
   <button className="lab-primary" disabled={!allowed||busy||speech.phase!=='idle'||!text.trim()} onClick={()=>void submit()}>{busy?'Waiting for Instant…':'Send reply to Instant'}</button>
   <button disabled={busy||speech.phase!=='idle'} onClick={()=>{generation.current++;setExchanges([]);setText('');setError('')}}>Clear conversation</button>
   <small>Conversation history stays in this screen's memory, not local progress. Text feedback is not pronunciation scoring. No online requests happen until you press Send.</small>
  </>}
  {error&&<p role="status">{error}</p>}
 </div>
}
