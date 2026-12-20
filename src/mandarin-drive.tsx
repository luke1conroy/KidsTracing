import {useEffect,useRef,useState} from 'react'
import {mandarin} from './mandarin'
import {scenarios} from './mandarin-scenarios'
import {speakLine} from './mandarin-voice'
import {canPronounce,playLessonClip} from './pronunciation'
const pause=(ms:number,signal:AbortSignal)=>new Promise<void>(resolve=>{
 if(signal.aborted){resolve();return}
 const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve()}
 const timer=setTimeout(finish,ms)
 signal.addEventListener('abort',finish,{once:true})
})
function english(text:string,signal:AbortSignal):Promise<boolean>{
 if(canPronounce(text,'en'))return playLessonClip(text,'en',signal)
 return new Promise(resolve=>{
  if(signal.aborted||!('speechSynthesis' in window)){resolve(false);return}
  const synth=window.speechSynthesis
  const voice=synth.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith('en'))
  if(!voice){resolve(false);return}
  const u=new SpeechSynthesisUtterance(text);u.voice=voice;u.lang=voice.lang
  let done=false
  const finish=(ok:boolean)=>{if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',cancel);u.onend=null;u.onerror=null;resolve(ok)}
  const cancel=()=>{finish(false);synth.cancel()}
  const timer=setTimeout(cancel,12000)
  signal.addEventListener('abort',cancel,{once:true})
  u.onend=()=>finish(true);u.onerror=()=>finish(false)
  try{synth.speak(u)}catch{finish(false)}
 })
}
export function DriveLesson({misses}:{misses:Record<string,number>}){
 const [minutes,setMinutes]=useState(20)
 const [format,setFormat]=useState<'dialogue'|'words'>('dialogue')
 const [running,setRunning]=useState(false)
 const [message,setMessage]=useState('')
 const controller=useRef<AbortController|null>(null)
 const cursor=useRef(0)
 const queue=useRef<typeof mandarin>([])
 useEffect(()=>()=>{controller.current?.abort();controller.current=null},[])
 function stop(){controller.current?.abort();controller.current=null;setRunning(false);setMessage('Lesson stopped. Resume only when parked.')}
 async function start(){
  if(controller.current)return
  if(!queue.current.length)queue.current=mandarin.filter(c=>canPronounce(c.word,'zh')).sort((a,b)=>(misses[b.word]??0)-(misses[a.word]??0))
  const cards=queue.current
  if(!cards.length){setMessage('No bundled Mandarin audio available.');return}
  const control=new AbortController();controller.current=control
  const signal=control.signal
  const deadline=Date.now()+minutes*60000
  const timer=setTimeout(()=>control.abort(),minutes*60000)
  setRunning(true);setMessage('Audio lesson playing. Keep your attention on the road.')
  try{
   const turns=scenarios.flatMap(s=>s.turns as readonly (typeof scenarios[number]['turns'][number])[])
   while(!signal.aborted&&Date.now()<deadline){
    if(format==='dialogue'){
     const turn=turns[cursor.current%turns.length]
     const reply=turn.choices[turn.correct]
     const lines:[string,'zh'|'en',boolean][]=[[turn.prompt,'zh',false],[reply,'zh',false],[turn.meaning,'en',false],[turn.reply,'en',false],[turn.prompt,'zh',true],[reply,'zh',true]]
     let ok=true
     for(const [text,lang,slow] of lines){if(signal.aborted){ok=false;break}if(!await speakLine(text,lang,signal,slow)){ok=false;break}await pause(lang==='zh'?2200:900,signal)}
     if(!ok){if(!signal.aborted)setMessage('Dialogue audio unavailable. Check when parked.');break}
     await pause(3500,signal);if(!signal.aborted)cursor.current++;continue
    }
    const c=cards[cursor.current%cards.length]
    if(!await playLessonClip(c.word,'zh',signal)){if(!signal.aborted)setMessage('Audio playback unavailable. Check when parked.');break}
    await pause(1800,signal)
    await english(c.english,signal)
    await pause(1800,signal)
    if(!await playLessonClip(c.word,'zh',signal))break
    await pause(3500,signal)
    if(!signal.aborted)cursor.current++
   }
  }finally{
   clearTimeout(timer)
   if(controller.current===control){controller.current=null;setRunning(false);if(signal.aborted||Date.now()>=deadline)setMessage('Lesson finished.')}
  }
 }
 return <section className="lab-card"><h2>Drive & listen</h2><p>Set up while parked. Passive audio only: everyday dialogues at normal and slower speed, with English meanings, or vocabulary revision. No microphone, quizzes or screen interaction required during playback.</p><label>Lesson type <select disabled={running} value={format} onChange={e=>{setFormat(e.target.value==='words'?'words':'dialogue');cursor.current=0}}><option value="dialogue">Everyday conversations</option><option value="words">Vocabulary revision</option></select></label><label>Lesson length <select disabled={running} value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>{[10,20,30,45].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label><button onClick={()=>running?stop():void start()}>{running?'Stop lesson':'Start audio lesson'}</button><p role="status">{message}</p><p>Connect car Bluetooth before driving. Audio follows the device output. If English speech is unavailable, lessons play Mandarin only. Screen-lock and background playback depend on the device; do not troubleshoot while driving.</p></section>
}
