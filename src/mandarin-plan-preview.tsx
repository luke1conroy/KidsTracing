import {useEffect,useRef,useState} from 'react'
import {Capacitor,registerPlugin} from '@capacitor/core'
import {createPlanRequest,parseTutorTurn,type Message,type TutorTurn} from './mandarin-plan-conversation'
import {TutorAudio} from './mandarin-tutor-audio'
import {scenarios} from './mandarin-scenarios'
import {matchesExampleReply} from './mandarin-plan-reply'

type LocalSpeech={available():Promise<{available:boolean}>;checkPermissions():Promise<{microphone:string}>;requestPermissions():Promise<{microphone:string}>;listen():Promise<{transcript:string}>;stop():Promise<void>;cancel():Promise<void>}
const localSpeech=registerPlugin<LocalSpeech>('LocalMandarinSpeech')

/** Local interaction preview only. Never invokes a provider. */
export function PlanConversationPreview({lesson}:{lesson:string}){
 const [active,setActive]=useState(false)
 const [scenario,setScenario]=useState(0)
 const [history,setHistory]=useState<Message[]>([])
 const [answer,setAnswer]=useState('')
 const [turn,setTurn]=useState<TutorTurn|null>(null)
 const [error,setError]=useState('')
 const [index,setIndex]=useState(0)
 const [feedback,setFeedback]=useState<'match'|'retry'|'revealed'|null>(null)
 const [matched,setMatched]=useState(0)
 const [speechAvailable,setSpeechAvailable]=useState(false)
 const [speechPhase,setSpeechPhase]=useState<'idle'|'preparing'|'listening'|'finishing'>('idle')
 const speechToken=useRef(0)
 const speechBusy=useRef(false)
 useEffect(()=>{
  if(Capacitor.getPlatform()!=='android'||!Capacitor.isPluginAvailable('LocalMandarinSpeech'))return
  let active=true
  void localSpeech.available().then(r=>{if(active)setSpeechAvailable(r.available)}).catch(()=>{})
  return()=>{active=false;speechToken.current++;if(speechBusy.current){speechBusy.current=false;void localSpeech.cancel().catch(()=>{})}}
 },[])
 const script=scenarios[scenario].turns
 const q=script[index]
 function question(i:number):TutorTurn{
  const q=script[i]
  return parseTutorTurn(JSON.stringify({mandarin:q.prompt,pinyin:q.pinyin,english:q.meaning,correction:''}))
 }
 function start(){
  const initial=question(0)
  setActive(true);setHistory([{role:'assistant',content:JSON.stringify(initial)}]);setTurn(initial);setIndex(0)
  setAnswer('');setError('');setFeedback(null);setMatched(0)
 }
 function check(value=answer){
  if(!active||!q||!value.trim()||feedback==='match'||feedback==='revealed')return
  try{
   // Exercise the bounded builder; deliberately discard the request.
   createPlanRequest({sharing:true,models:['local-preview']},'local-preview',lesson,history,value.trim())
   const match=matchesExampleReply(q,value)
   setFeedback(match?'match':'retry');setError('')
  }catch{setError('Could not prepare the preview reply. Try a shorter answer.')}
 }
 async function speak(){
  if(!speechAvailable||speechBusy.current||!q||feedback==='match'||feedback==='revealed')return
  speechBusy.current=true
  const token=++speechToken.current
  setSpeechPhase('preparing');setError('');setFeedback(null);setAnswer('')
  try{
   let permission=await localSpeech.checkPermissions()
   if(token!==speechToken.current)return
   if(permission.microphone!=='granted')permission=await localSpeech.requestPermissions()
   if(token!==speechToken.current)return
   if(permission.microphone!=='granted')throw Error('Microphone permission denied. Type your reply instead.')
   setSpeechPhase('listening')
   const result=await localSpeech.listen()
   if(token!==speechToken.current)return
   setAnswer(result.transcript);check(result.transcript)
  }catch(e){if(token===speechToken.current)setError(e instanceof Error?e.message:'On-device speech could not finish. Try again or type your reply.')}
  finally{if(token===speechToken.current){speechBusy.current=false;setSpeechPhase('idle')}}
 }
 async function stopSpeech(){
  if(speechPhase!=='listening')return
  setSpeechPhase('finishing')
  const token=speechToken.current
  try{await localSpeech.stop()}catch{if(token===speechToken.current)setError('Could not stop listening. Wait for the result or cancel.')}
 }
 async function cancelSpeech(){
  const token=++speechToken.current
  setSpeechPhase('finishing')
  try{await localSpeech.cancel()}catch{}
  finally{if(token===speechToken.current){speechBusy.current=false;setSpeechPhase('idle');setError('Recognition cancelled.')}}
 }
 function next(){
  if(!q||!feedback||feedback==='retry')return
  const i=index+1
  const reply=i<script.length?question(i):parseTutorTurn(JSON.stringify({mandarin:'练习结束了。',pinyin:'Liànxí jiéshù le.',english:'Practice is finished.',correction:''}))
  setHistory([...history,{role:'user',content:feedback==='match'?answer.trim():'(Example revealed)'},{role:'assistant',content:JSON.stringify(reply)}])
  if(feedback==='match')setMatched(n=>n+1)
  setTurn(reply);setIndex(i);setAnswer('');setFeedback(null);setError('')
 }
 function close(){setActive(false);setHistory([]);setTurn(null);setAnswer('');setError('');setFeedback(null)}
 return <div className="lab-skill">
  <h3>In-app conversation preview</h3>
  <p>Practise a scripted conversation offline. This checks example replies, not open-ended AI responses or pronunciation. No replies are sent by the app.</p>
  <label>Offline role-play<select value={scenario} disabled={active} onChange={e=>setScenario(Number(e.target.value))}>{scenarios.map((s,i)=><option key={s.title} value={i}>{s.title}</option>)}</select></label>
  {!active?<button onClick={start}>Try conversation preview</button>:<>
   <p>{q?'Turn '+(index+1)+' / '+script.length:'Conversation complete'}</p>
   <progress value={index} max={script.length} aria-label="Completed conversation turns"/>
   {history.slice(0,-1).map((m,i)=>{
    if(m.role==='user')return <p key={i}><strong>You:</strong> {m.content}</p>
    const previous=parseTutorTurn(m.content)
    return <div key={i}><p lang="zh-Hans">{previous.mandarin}</p><p className="lab-pinyin">{previous.pinyin}</p><p>{previous.english}</p></div>
   })}
   {turn&&<div className="lab-bubble"><p lang="zh-Hans" className="lab-hanzi">{turn.mandarin}</p><p className="lab-pinyin">{turn.pinyin}</p><p>{turn.english}</p>{speechPhase==='idle'&&<TutorAudio text={turn.mandarin}/>}</div>}
   {q?<>
    <p>Reply in Mandarin: <strong>{q.reply}</strong></p>
    <label>Your reply<textarea rows={2} maxLength={2000} value={answer} disabled={speechPhase!=='idle'||feedback==='match'||feedback==='revealed'} onChange={e=>{setAnswer(e.target.value);setFeedback(null);setError('')}} placeholder="Type Chinese characters or tone-marked pinyin"/></label>
    {speechAvailable?<div className="lab-actions">
     {speechPhase==='idle'?<button disabled={feedback==='match'||feedback==='revealed'} onClick={()=>void speak()}>Speak reply · on device</button>:<>
      <button disabled={speechPhase!=='listening'} onClick={()=>void stopSpeech()}>{speechPhase==='preparing'?'Preparing microphone…':speechPhase==='finishing'?'Checking reply…':'Stop and check'}</button>
      <button onClick={()=>void cancelSpeech()}>Cancel</button>
     </>}
     <small>Uses Android on-device speech only. Requires installed Mandarin recognition data.</small>
    </div>:<small>On-device recognition is unavailable here. Type your reply or use your keyboard's Mandarin dictation. Keyboard speech processing depends on device settings.</small>}
    {feedback!=='match'&&feedback!=='revealed'&&<div className="lab-actions"><button disabled={speechPhase!=='idle'||!answer.trim()} onClick={()=>check()}>Check reply</button><button disabled={speechPhase!=='idle'} onClick={()=>setFeedback('revealed')}>Show example</button></div>}
    {feedback&&<div className="lab-bubble lab-feedback" role="status">
     <strong>{feedback==='match'?'✓ Matches the example!':feedback==='retry'?'Different from the example. Try again.':'Example reply'}</strong>
     {feedback==='retry'&&<p>Other valid Mandarin replies may exist. This preview checks the provided example only.</p>}
     <p lang="zh-Hans" className="lab-hanzi">{q.choices[q.correct]}</p><p className="lab-pinyin">{q.replyPinyin}</p><p>{q.note}</p>
     <TutorAudio text={q.choices[q.correct]}/>
     {feedback==='retry'?<button onClick={()=>{setAnswer('');setFeedback(null)}}>Try again</button>:<button className="lab-primary" onClick={next}>{index+1===script.length?'Finish':'Continue'}</button>}
    </div>}
   </>:<p>{matched} / {script.length} example replies matched before moving on. No AI request made.</p>}
   <div className="lab-actions"><button disabled={speechPhase!=='idle'} onClick={start}>Restart preview</button><button disabled={speechPhase!=='idle'} onClick={close}>Choose another dialogue</button></div>
  </>}
  {error&&<p role="status">{error}</p>}
 </div>
}
