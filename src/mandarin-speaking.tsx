import {useEffect,useRef,useState} from 'react'
import {transcriptMatch} from './mandarin-speech-match'
import {sentences} from './mandarin-drills'
import {speakLine} from './mandarin-voice'
type Recognition={lang:string;continuous:boolean;interimResults:boolean;onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:((event:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void}
const speechWindow=window as Window & {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition}
type SpeakingRating='practice'|'comfortable'
type SpeakingHistory=Record<string,SpeakingRating>
const speakingKey=(profile:string)=>'mandarinlab:speaking-rating:v1:'+profile
function readRatings(profile:string):SpeakingHistory{
 try{
  const raw:unknown=JSON.parse(localStorage.getItem(speakingKey(profile))??'{}')
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return {}
  return Object.fromEntries(Object.entries(raw).filter(([phrase,rating])=>sentences.some(s=>s.tokens.join('')===phrase)&&(rating==='practice'||rating==='comfortable')))
 }catch{return {}}
}
export function SpeakingProgress({profile}:{profile:string}){
 const history=readRatings(profile)
 const comfortable=Object.values(history).filter(r=>r==='comfortable').length
 const practice=Object.values(history).filter(r=>r==='practice').length
 return <div className="lab-skill"><h3>Speaking self-assessment</h3><p>{comfortable} of {sentences.length} phrases marked comfortable · {practice} need practice</p><p>These are your own ratings, not automated pronunciation scores.</p></div>
}
export function SpeakingDrill({profile='default',practised=[],onPractised}:{profile?:string;practised?:readonly string[];onPractised?:(phrase:string)=>void}){
 const [ratings,setRatings]=useState(()=>readRatings(profile))
 const [saveError,setSaveError]=useState(false)
 const [index,setIndex]=useState(()=>{const i=sentences.findIndex(s=>!practised.includes(s.tokens.join(''))&&ratings[s.tokens.join('')]==='practice');const fresh=sentences.findIndex(s=>!practised.includes(s.tokens.join('')));return i>=0?i:fresh>=0?fresh:0})
 function rate(value:SpeakingRating){
  const next={...ratings,[q.tokens.join('')]:value}
  setRatings(next)
  try{localStorage.setItem(speakingKey(profile),JSON.stringify(next));setSaveError(false)}catch{setSaveError(true)}
 }
 function move(i:number){stopReference();clearClip();setTranscript('');setError('');setIndex(i)}
 function nextReview(){const order=Array.from({length:sentences.length},(_,i)=>(index+i+1)%sentences.length);const fresh=order.filter(i=>!practised.includes(sentences[i].tokens.join('')));const next=fresh.find(i=>ratings[sentences[i].tokens.join('')]==='practice');move(next??fresh[0]??order.find(i=>ratings[sentences[i].tokens.join('')]==='practice')??order[0])}
 const reference=useRef<AbortController|null>(null)
 const [playing,setPlaying]=useState(false)
 function stopReference(){reference.current?.abort();reference.current=null;setPlaying(false)}
 async function listenReference(slow=false){
  if(status!=='idle'||recognising)return
  stopReference();setError('');const c=new AbortController();reference.current=c;setPlaying(true)
  try{const ok=await speakLine(q.tokens.join(''),'zh',c.signal,slow);if(!ok&&!c.signal.aborted)setError('Reference pronunciation is unavailable on this device.')}
  finally{if(reference.current===c){reference.current=null;setPlaying(false)}}
 }
 useEffect(()=>()=>{reference.current?.abort();reference.current=null},[])
 const [status,setStatus]=useState<'idle'|'starting'|'recording'>('idle')
 const [url,setUrl]=useState('')
 const [error,setError]=useState('')
 const recorder=useRef<MediaRecorder|null>(null)
 const stream=useRef<MediaStream|null>(null)
 const alive=useRef(true)
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const clip=useRef('')
 const [transcript,setTranscript]=useState('')
 const [recognising,setRecognising]=useState(false)
 const recognition=useRef<Recognition|null>(null)
 const speechTimer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const SpeechRecognition=speechWindow.SpeechRecognition??speechWindow.webkitSpeechRecognition
 useEffect(()=>()=>{if(speechTimer.current)clearTimeout(speechTimer.current);const r=recognition.current;recognition.current=null;if(r){r.onresult=null;r.onerror=null;r.onend=null;r.abort()}},[])
 function recognise(){
  if(!SpeechRecognition||recognition.current||status!=='idle')return
  stopReference();setError('');setTranscript('')
  try{
   const r=new SpeechRecognition();recognition.current=r
   r.lang='zh-CN';r.continuous=false;r.interimResults=false
   r.onresult=e=>{if(alive.current)setTranscript(e.results[0]?.[0]?.transcript??'')}
   r.onerror=e=>{if(alive.current)setError('Speech recognition: '+e.error)}
   r.onend=()=>{if(speechTimer.current)clearTimeout(speechTimer.current);recognition.current=null;if(alive.current)setRecognising(false)}
   setRecognising(true);r.start();speechTimer.current=setTimeout(()=>r.abort(),15000)
  }catch{if(speechTimer.current)clearTimeout(speechTimer.current);recognition.current=null;setRecognising(false);setError('Speech recognition could not start.')}
 }
 const q=sentences[index]
 function clearClip(){if(clip.current)URL.revokeObjectURL(clip.current);clip.current='';setUrl('')}
 function stop(){if(recorder.current?.state==='recording')recorder.current.stop()}
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;if(timer.current)clearTimeout(timer.current);stop();stream.current?.getTracks().forEach(t=>t.stop());if(clip.current)URL.revokeObjectURL(clip.current)}},[])
 async function start(){
  if(status!=='idle')return
  stopReference();setError('');setStatus('starting');clearClip()
  try{
   if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw new Error('Recording is not supported on this device.')
   const media=await navigator.mediaDevices.getUserMedia({audio:true})
   if(!alive.current){media.getTracks().forEach(t=>t.stop());return}
   stream.current=media
   const r=new MediaRecorder(media);recorder.current=r
   const chunks:Blob[]=[]
   r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   r.onstop=()=>{
    if(timer.current)clearTimeout(timer.current)
    media.getTracks().forEach(t=>t.stop());stream.current=null;recorder.current=null
    if(!alive.current)return
    if(chunks.length){clip.current=URL.createObjectURL(new Blob(chunks,{type:r.mimeType}));setUrl(clip.current)}
    setStatus('idle')
   }
   r.start();setStatus('recording');timer.current=setTimeout(stop,15000)
  }catch(e){stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(alive.current){setError(e instanceof Error?e.message:'Microphone unavailable.');setStatus('idle')}}
 }
 return <section className="lab-card"><small className="lab-kicker">SPEAKING MISSION</small><h2>Find your voice</h2><div className="lab-speaking-mission"><span aria-hidden="true">🎙️</span><div><strong>{Math.min(3,practised.length)}/3 phrases today</strong><small>{practised.length>=3?'Mission complete!':'Listen, repeat and mark three different phrases practised.'}</small><progress value={Math.min(3,practised.length)} max={3} aria-label="Daily speaking mission"/></div></div><label>Choose a phrase <select value={index} disabled={status!=='idle'||recognising} onChange={e=>move(Number(e.target.value))}>{sentences.map((s,i)=><option key={s.english} value={i}>{s.english}{ratings[s.tokens.join('')]==='practice'?' · Revise':ratings[s.tokens.join('')]==='comfortable'?' · Comfortable':''}</option>)}</select></label><p>{q.english}</p><p className="lab-pinyin" lang="zh-Latn-pinyin">{q.pinyin}</p><p className="lab-hanzi" lang="zh-Hans">{q.tokens.join('')}</p><p>Listen to the example, repeat it aloud, then compare your own recording. Recordings stay in memory and are not uploaded or scored.</p>
 <div className="lab-actions"><button disabled={status!=='idle'||recognising} onClick={()=>void listenReference()}>Listen to example</button><button disabled={status!=='idle'||recognising} onClick={()=>void listenReference(true)}>Slow example</button>{playing&&<button onClick={stopReference}>Stop example</button>}</div>
 <button disabled={status==='starting'||recognising} onClick={()=>status==='recording'?stop():void start()}>{status==='recording'?'Stop recording':status==='starting'?'Waiting for microphone…':'Record (up to 15 seconds)'}</button>
 {url&&<audio controls src={url}/>}
 <p>Optional speech recognition may send microphone audio to your browser or device speech service. It is not guaranteed to work offline.</p>
 {SpeechRecognition?<button disabled={status!=='idle'} onClick={()=>recognising?recognition.current?.abort():recognise()}>{recognising?'Stop recognition':'Recognise Mandarin speech'}</button>:<p>Automatic speech recognition is unavailable on this device. Use recording or manual transcript comparison.</p>}
 <label>Optional transcript comparison (type what you said or paste a transcript)<input value={transcript} onChange={e=>setTranscript(e.target.value)}/></label>
 {transcript.trim()&&<p role="status">{transcriptMatch(q.tokens.join(''),transcript)?'Text matches the target.':'Text differs from the target.'} This checks written words only, not pronunciation or tones.</p>}
 {error&&<p role="status">{error}</p>}
 {onPractised&&<div className="lab-speaking-check"><p>After saying this phrase aloud, mark your practice complete. You earn 5 XP for each different phrase per day, regardless of confidence.</p><button className="lab-primary" disabled={status!=='idle'||recognising||playing||practised.includes(q.tokens.join(''))} onClick={()=>onPractised(q.tokens.join(''))}>{practised.includes(q.tokens.join(''))?'✓ Practised today':'I said it aloud · +5 XP'}</button></div>}<h3>How did that feel?</h3><p>Rate your own speaking after listening and repeating. Your rating does not measure tone accuracy.</p>
 <div className="lab-actions"><button disabled={status!=='idle'||recognising} aria-pressed={ratings[q.tokens.join('')]==='practice'} onClick={()=>rate('practice')}>Needs more practice</button><button disabled={status!=='idle'||recognising} aria-pressed={ratings[q.tokens.join('')]==='comfortable'} onClick={()=>rate('comfortable')}>Comfortable</button></div>
 {saveError&&<p role="status">Could not save your rating on this device.</p>}
 <button disabled={status!=='idle'||recognising} onClick={nextReview}>Next recommended phrase</button>
 <button disabled={status!=='idle'||recognising} onClick={()=>move((index+1)%sentences.length)}>Next sentence</button>
 </section>
}
