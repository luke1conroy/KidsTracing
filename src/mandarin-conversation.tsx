import {useEffect,useRef,useState} from 'react'
import {scenarios} from './mandarin-scenarios'
import {speakLine} from './mandarin-voice'
import {transcriptMatch} from './mandarin-speech-match'
import {parseConversationHistory,recordConversation,recommendedConversation} from './mandarin-conversation-progress'
const titles=scenarios.map(s=>s.title)
const historyKey=(profile:string)=>'mandarinlab:conversation-history:v1:'+profile
function readHistory(profile:string){try{return parseConversationHistory(localStorage.getItem(historyKey(profile)))}catch{return {}}}
export function ConversationProgress({profile}:{profile:string}){
 const history=readHistory(profile),entries=Object.entries(history).filter(([title])=>titles.some(t=>t===title))
 const due=entries.filter(([,r])=>r.due<=Date.now()).length
 return <div className="lab-skill"><h3>Guided conversation progress</h3><p>{entries.length}/{titles.length} dialogues completed · {due} due for review</p>{entries.map(([title,r])=><p key={title}>{title}: {r.lastCorrect}/{r.lastTotal} last score · {r.attempts} completed {r.attempts===1?'session':'sessions'}</p>)}<p>Scores measure example-reply recall, not pronunciation.</p></div>
}
type Recognition={lang:string;continuous:boolean;interimResults:boolean;onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:((event:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void}
const speechWindow=window as Window & {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition}
export function ConversationDrill({onAnswer,profile='default'}:{onAnswer:()=>void;profile?:string}){
 const [history,setHistory]=useState(()=>readHistory(profile))
 const [storageError,setStorageError]=useState(false)
 const savedSession=useRef(false)
 const [scenario,setScenario]=useState(()=>recommendedConversation(titles,history,Date.now()))
 const suggested=recommendedConversation(titles,history,Date.now())
 function complete(title:string,correct:number,total:number){
  if(savedSession.current)return
  savedSession.current=true
  const next=recordConversation(history,title,correct,total,Date.now())
  setHistory(next)
  try{localStorage.setItem(historyKey(profile),JSON.stringify(next));setStorageError(false)}catch{setStorageError(true)}
  setFinished(true)
 }
 const [index,setIndex]=useState(0)
 const [answer,setAnswer]=useState<number|null>(null)
 const [score,setScore]=useState(0)
 const [finished,setFinished]=useState(false)
 const [error,setError]=useState('')
 const [autoPlay,setAutoPlay]=useState(false)
 const [speakFirst,setSpeakFirst]=useState(true)
 const [showChoices,setShowChoices]=useState(false)
 const [transcript,setTranscript]=useState('')
 const [recognising,setRecognising]=useState(false)
 const recognition=useRef<Recognition|null>(null)
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const SpeechRecognition=speechWindow.SpeechRecognition??speechWindow.webkitSpeechRecognition
 function cancelSpeech(){if(timer.current)clearTimeout(timer.current);timer.current=null;const r=recognition.current;recognition.current=null;if(r){r.onresult=null;r.onerror=null;r.onend=null;try{r.abort()}catch{}}}
 function stopListening(message=''){cancelSpeech();setRecognising(false);if(message)setError(message)}
 const audio=useRef<AbortController|null>(null)
 const s=scenarios[scenario]
 const q=s.turns[index]
 function matchesReply(words:string){return transcriptMatch(q.choices[q.correct],words)||(q.prompt==='你吃饭了吗？'&&['还没吃','没吃','还没','没有','我还没吃','我还没有吃饭','还没吃饭','我还没有','我没吃饭','还沒吃','還沒吃','還沒有'].some(reply=>transcriptMatch(reply,words)))}
 const [typed,setTyped]=useState('')
 useEffect(()=>()=>{audio.current?.abort();cancelSpeech()},[])
 function stop(){audio.current?.abort();audio.current=null}
 async function listen(text:string,slow=false){
  stop();setError('');const c=new AbortController();audio.current=c
  if(!await speakLine(text,'zh',c.signal,slow)&&!c.signal.aborted)setError('No audio for this phrase. Install a local Mandarin voice or generate the neural lesson pack.')
 }
 function reset(i:number){savedSession.current=false;cancelSpeech();setRecognising(false);setTranscript('');setTyped('');stop();setError('');setScenario(i);setIndex(0);setAnswer(null);setScore(0);setFinished(false);setShowChoices(false);if(autoPlay)void listen(scenarios[i].turns[0].prompt)}
 function recognise(){
  if(!SpeechRecognition||recognition.current||answer!==null)return
  stop();setError('');setTranscript('')
  try{
   const r=new SpeechRecognition();recognition.current=r;r.lang='zh-CN';r.continuous=false;r.interimResults=false
   r.onresult=e=>{if(recognition.current!==r)return;const words=e.results[0]?.[0]?.transcript??'';stopListening();setTranscript(words);if(matchesReply(words)){setAnswer(q.correct);setScore(n=>n+1);onAnswer()}else{setError(words?'Reply not matched. Try again or check the choices.':'No speech recognised. Try again.');setShowChoices(true)}}
   r.onerror=e=>{if(recognition.current!==r)return;const messages:Record<string,string>={'not-allowed':'Microphone permission denied. Check Android app permissions.','service-not-allowed':'Speech service unavailable. Try typing your reply.','network':'Speech service network error. Try again or type your reply.','no-speech':'No speech detected. Try again.','audio-capture':'Microphone unavailable. Check permissions and other apps.'};stopListening(messages[e.error]??('Speech recognition unavailable ('+e.error+'). Try typing your reply.'))}
   r.onend=()=>{if(recognition.current===r)stopListening('Listening ended. You can try again or type your reply.')}
   setRecognising(true);timer.current=setTimeout(()=>{if(recognition.current===r)stopListening('Listening timed out. Try again or type your reply.')},15000);r.start()
  }catch{cancelSpeech();setRecognising(false);setError('Microphone recognition unavailable. Use the reply choices.')}
 }
 return <section className="lab-card lab-conversation">
 <div className="lab-kicker">GUIDED PRACTICE · NO AI FEES</div><h2>{s.title}</h2><details className="lab-tutor-options"><summary>Change topic or audio settings</summary>
 <label>Conversation<select value={scenario} onChange={e=>reset(Number(e.target.value))}>{scenarios.map((item,i)=><option key={item.title} value={i}>{item.title}{history[item.title]?` · ${history[item.title].lastCorrect}/${history[item.title].lastTotal}`:' · New'}</option>)}</select></label>
 <p>Recommended: {titles[suggested]}</p><button disabled={scenario===suggested&&!finished} onClick={()=>reset(suggested)}>Choose recommended topic</button>
 <label className="lab-autoplay"><input type="checkbox" checked={autoPlay} onChange={e=>{setAutoPlay(e.target.checked);if(e.target.checked&&!finished)void listen(q.prompt);else stop()}}/> Automatically speak each turn</label><label className="lab-autoplay"><input type="checkbox" checked={speakFirst} onChange={e=>{setSpeakFirst(e.target.checked);setShowChoices(false)}}/> Speak before revealing choices</label></details>
 {finished?<div className="lab-tutor-finish"><h3>Conversation complete</h3><p>{score} of {s.turns.length} replies correct</p><p>{storageError?"Progress could not be saved.":"Progress saved on this device."}</p><button className="lab-primary" onClick={()=>reset(suggested)}>Next recommended topic</button><button onClick={()=>reset(scenario)}>Repeat conversation</button></div>:<><small>Turn {index+1} of {s.turns.length}</small><progress value={index+1} max={s.turns.length}/>
 <div className="lab-bubble"><small>Mandarin partner</small><p className="lab-pinyin" lang="zh-Latn-pinyin">{q.pinyin}</p><p className="lab-hanzi" lang="zh-Hans">{q.prompt}</p><p>{q.meaning}</p><div className="lab-actions"><button disabled={recognising} onClick={()=>void listen(q.prompt)}>▶ Listen</button><button disabled={recognising} onClick={()=>void listen(q.prompt,true)}>Slow</button></div></div>
 <p className="lab-kicker">YOUR REPLY</p><p>Say: <strong>{q.reply}</strong></p>{answer===null&&SpeechRecognition&&<><button className="lab-mic" onClick={()=>recognising?stopListening():recognise()}>{recognising?"Stop listening":"Tap to speak"}</button><small className="lab-tutor-note">Microphone recognition may use your device or browser speech service.</small></>}{transcript&&<p role="status">Recognised: {transcript}. {matchesReply(transcript)?"Matches the example reply.":"Different from the example; other valid replies may exist."}</p>}
 {answer===null&&<form onSubmit={e=>{e.preventDefault();stopListening();setTranscript(typed);if(matchesReply(typed)){setAnswer(q.correct);setScore(n=>n+1);onAnswer();setError('')}else{setError('Reply not matched. Try again or check the choices.');setShowChoices(true)}}}><label>Or type your Mandarin reply<input value={typed} onChange={e=>setTyped(e.target.value)} placeholder="输入中文" lang="zh-Hans"/></label><button disabled={!typed.trim()}>Check reply</button></form>}
 {speakFirst&&!showChoices&&answer===null?<div><button className="lab-secondary-wide" disabled={recognising} onClick={()=>setShowChoices(true)}>Show reply choices</button></div>:<div className="lab-replies">{q.choices.map((choice,i)=><button key={choice} disabled={answer!==null||recognising} onClick={()=>{setAnswer(i);onAnswer();if(i===q.correct)setScore(n=>n+1);if(autoPlay)void listen(q.choices[q.correct])}}><span className="lab-pinyin" lang="zh-Latn-pinyin">{q.choicePinyin[i]}</span><span lang="zh-Hans">{choice}</span></button>)}</div>}
 {answer!==null&&<div className="lab-bubble lab-feedback" role="status"><strong>{answer===q.correct?'Well done!':'Try this reply:'}</strong><p className="lab-pinyin">{q.replyPinyin}</p><p lang="zh-Hans">{q.choices[q.correct]}</p><p>{q.note}</p><button onClick={()=>void listen(q.choices[q.correct])}>▶ Hear reply</button><button className="lab-primary" onClick={()=>{cancelSpeech();setRecognising(false);setTranscript("");setTyped("");stop();setError('');if(index+1===s.turns.length)complete(s.title,score,s.turns.length);else{setIndex(i=>i+1);setAnswer(null);setShowChoices(false);if(autoPlay)void listen(s.turns[index+1].prompt)}}}>Continue</button></div>}
 </>}
 {error&&<p role="status">{error}</p>}
 {storageError&&<p role="status">Conversation progress could not be saved on this device.</p>}
 <small className="lab-tutor-note">Scripted role-play, not live AI. Scores measure example-reply recall, not pronunciation.</small>
 </section>
}
