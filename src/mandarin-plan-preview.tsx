import {useState} from 'react'
import {createPlanRequest,parseTutorTurn,type Message,type TutorTurn} from './mandarin-plan-conversation'
import {TutorAudio} from './mandarin-tutor-audio'
import {scenarios} from './mandarin-scenarios'

/** Local interaction preview only. Never invokes a provider. */
export function PlanConversationPreview({lesson}:{lesson:string}){
 const [active,setActive]=useState(false)
 const [history,setHistory]=useState<Message[]>([])
 const [answer,setAnswer]=useState('')
 const [turn,setTurn]=useState<TutorTurn|null>(null)
 const [error,setError]=useState('')
 const [index,setIndex]=useState(0)
 const script=scenarios[0].turns
 function question(i:number):TutorTurn{
  const q=script[i]
  return parseTutorTurn(JSON.stringify({mandarin:q.prompt,pinyin:q.pinyin,english:q.meaning,correction:''}))
 }
 function start(){setActive(true);setHistory([{role:'assistant',content:JSON.stringify(question(0))}]);setTurn(question(0));setIndex(0);setAnswer('');setError('')}
 function send(){
  if(!active||!answer.trim()||index>=script.length)return
  try{
   // Exercise the same bounded request builder; deliberately discard the request.
   createPlanRequest({sharing:true,models:['local-preview']},'local-preview',lesson,history,answer.trim())
   const q=script[index]
   const feedback='Example reply: '+q.choices[q.correct]+' · '+q.replyPinyin+'. '+q.note
   const next=index+1
   const reply=next<script.length?question(next):parseTutorTurn(JSON.stringify({mandarin:'练习结束了。',pinyin:'Liànxí jiéshù le.',english:'Practice is finished.',correction:''}))
   reply.correction=feedback
   setHistory([...history,{role:'user',content:answer.trim()},{role:'assistant',content:JSON.stringify(reply)}])
   setTurn(reply);setIndex(next);setAnswer('');setError('')
  }catch{setError('Could not prepare the preview reply. Try a shorter answer.')}
 }
 return <div className="lab-skill">
  <h3>In-app conversation preview</h3>
  <p>Offline scripted demonstration of the future tutor interface. Uses a fixed home dialogue, not AI; your answers are not evaluated or sent anywhere.</p>
  {!active?<button onClick={start}>Try conversation preview</button>:<>
   <p>{Math.min(index+1,script.length)} / {script.length} practice turns</p>
   {history.filter(m=>m.role==='user').map((m,i)=><p key={i}><strong>You:</strong> {m.content}</p>)}
   {turn&&<div className="lab-bubble"><p lang="zh-Hans" className="lab-hanzi">{turn.mandarin}</p><p className="lab-pinyin">{turn.pinyin}</p><p>{turn.english}</p>{turn.correction&&<p>{turn.correction}</p>}<TutorAudio text={turn.mandarin}/></div>}
   {index<script.length?<><label>Your reply<textarea rows={2} maxLength={2000} value={answer} onChange={e=>setAnswer(e.target.value)}/></label><button disabled={!answer.trim()} onClick={send}>Send practice reply</button></>:<p>Preview complete. No AI request made.</p>}
   <button onClick={start}>Restart preview</button><button onClick={()=>{setActive(false);setHistory([]);setTurn(null);setAnswer('');setError('')}}>Close preview</button>
  </>}
  {error&&<p role="status">{error}</p>}
 </div>
}
