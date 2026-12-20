import {useEffect,useRef,useState} from 'react'
import {speakLine} from './mandarin-voice'
type Reply={hanzi:string;pinyin:string;english:string;correction:string;learnerPinyin:string}
type Turn={role:'user'|'assistant';text:string;reply?:Reply;pinyin?:string}
function parseReply(raw:string):Reply{
 const v=JSON.parse(raw) as Reply
 if(!v||!['hanzi','pinyin','english','correction','learnerPinyin'].every(k=>typeof v[k as keyof Reply]==='string')||!v.hanzi.trim()||!v.pinyin.trim()||!v.english.trim())throw new Error('Tutor reply missing pinyin or translation. Please try again.')
 return v
}
export function TutorChat(){
 const [token,setToken]=useState('')
 const [consent,setConsent]=useState(false)
 const [message,setMessage]=useState('')
 const [turns,setTurns]=useState<Turn[]>([])
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const audio=useRef<AbortController|null>(null)
 async function listen(text:string,slow=false){audio.current?.abort();const c=new AbortController();audio.current=c;if(!await speakLine(text,'zh',c.signal,slow)&&!c.signal.aborted)setError('No local Mandarin voice available.')}
 const request=useRef<AbortController|null>(null)
 useEffect(()=>()=>{request.current?.abort();audio.current?.abort()},[])
 const enabled=import.meta.env.DEV&&['localhost','127.0.0.1'].includes(location.hostname)
 async function send(){
  const text=message.trim()
  if(!enabled||!consent||!token.trim()||!text||text.length>1000||request.current)return
  const controller=new AbortController()
  request.current=controller;setBusy(true);setError('')
  const history:Turn[]=[]
  let size=0
  for(const turn of turns.slice(-8).reverse()){
   if(turn.text.length>3000||size+turn.text.length>8000)break
   history.unshift({role:turn.role,text:turn.text});size+=turn.text.length
  }
  try{
   const response=await fetch('/api/tutor',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token.trim()},body:JSON.stringify({message:text,history}),signal:controller.signal})
   if(!response.ok)throw new Error(response.status===429?'Daily request allowance reached, disabled, or tutor busy.':response.status===401?'Incorrect local access token.':'Tutor unavailable. Check the local backend configuration.')
   const data=await response.json()
   if(typeof data.reply!=='string'||!data.reply.trim())throw new Error('No tutor response.')
   const reply=parseReply(data.reply)
   setTurns(old=>[...old,{role:'user',text,pinyin:reply.learnerPinyin},{role:'assistant',text:data.reply,reply}].slice(-40) as Turn[])
   setMessage('')
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Request failed.')}
  finally{if(request.current===controller){request.current=null;setBusy(false)}}
 }
 return <section className="lab-card">
 <h2>AI tutor · developer preview</h2>
 {!enabled?<p>Available only in the local development browser. Android and production deployment are not configured. Offline conversation practice is still available.</p>:<>
 <p>Messages and recent conversation context are sent to the configured AI provider. Requests may incur API charges. Do not enter personal information. Chat and token are held in memory only.</p>
 <label><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/> Enable online tutor requests for this session</label>
 <p><label>Local tutor access token <input type="password" autoComplete="off" value={token} disabled={busy} onChange={e=>setToken(e.target.value)}/></label></p>
 <div aria-live="polite" className="lab-chat">{turns.map((turn,i)=><div key={i} className="lab-chat-turn"><strong>{turn.role==='user'?'You':'Tutor'}</strong>{turn.reply?<><p className="lab-pinyin">{turn.reply.pinyin}</p><p className="lab-hanzi" lang="zh-Hans">{turn.reply.hanzi}</p><p>{turn.reply.english}</p>{turn.reply.correction&&<p>{turn.reply.correction}</p>}<button onClick={()=>void listen(turn.reply!.hanzi)}>▶ Listen</button><button onClick={()=>void listen(turn.reply!.hanzi,true)}>Slow</button></>:<>{turn.pinyin&&<p className="lab-pinyin">{turn.pinyin}</p>}<p>{turn.text}</p></>}</div>)}</div>
 <form onSubmit={e=>{e.preventDefault();void send()}}><label>Practise Mandarin<textarea value={message} maxLength={1000} disabled={busy} onChange={e=>setMessage(e.target.value)} placeholder="Nǐ hǎo! (Hello)"/></label><button disabled={busy||!consent||!token.trim()||!message.trim()}>{busy?'Waiting…':'Send'}</button></form>
 <button disabled={busy} onClick={()=>{audio.current?.abort();setTurns([]);setError('')}}>Clear conversation</button>
 {error&&<p role="status">{error}</p>}
 </>}
 </section>
}
