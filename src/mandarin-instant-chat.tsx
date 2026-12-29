import {useEffect,useRef,useState} from 'react'
import {instantTurn,tutorFailure,type InstantGate} from './mandarin-instant-session'
import {type Message,type TutorTurn} from './mandarin-plan-conversation'
import {useLocalMandarinSpeech} from './mandarin-local-speech'
import {TutorAudio,checkTutorVoice,openTutorVoiceInstaller,speakTutorText,stopTutorVoice,checkCosyVoice} from './mandarin-tutor-audio'
import {kokoroAvailable,kokoroVoices,kokoroAudition,checkKokoro,speakKokoro} from './mandarin-kokoro'
import {runVoiceLoop} from './mandarin-voice-loop'

type Exchange={answer:string;turn:TutorTurn;opening?:boolean}
type VoicePhase='idle'|'checking'|'speaking'|'listening'|'thinking'|'pausing'
const openingText='Start the selected Mandarin lesson now. Greet me briefly and ask your first question.'
export function InstantChat({verified,models,lesson,send}:{verified:boolean;models:string[];lesson:string;send:(request:string)=>Promise<string>}){
 const [protectedCredits,setProtectedCredits]=useState(false)
 const [consent,setConsent]=useState(false)
 const [text,setText]=useState('')
 const [exchanges,setExchanges]=useState<Exchange[]>([])
 const historyRef=useRef<Exchange[]>([])
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [blocked,setBlocked]=useState(false)
 const [voicePhase,setVoicePhase]=useState<VoicePhase>('idle')
 const [voiceStatus,setVoiceStatus]=useState('')
 const [voiceEngine,setVoiceEngine]=useState<'device'|'cosy'|'kokoro'>('device')
 const [kokoroSid,setKokoroSid]=useState(3)
 const [auditioning,setAuditioning]=useState(false)
 const auditionRun=useRef<AbortController|null>(null)
 const [cosyToken,setCosyToken]=useState('')
 const [checkingVoice,setCheckingVoice]=useState(false)
 const voiceRun=useRef<AbortController|null>(null)
 const active=useRef(true),pending=useRef(false),generation=useRef(0)
 const speech=useLocalMandarinSpeech()
 const flowActive=voicePhase!=='idle'
 const allowed=verified&&models.length>0&&protectedCredits&&consent&&!blocked
 function pauseVoice(){
  if(!voiceRun.current||voiceRun.current.signal.aborted)return
  voiceRun.current.abort();setVoicePhase('pausing')
  void speech.cancel();void stopTutorVoice()
 }
 useEffect(()=>{
  active.current=true
  const onHidden=()=>{if(document.hidden)pauseVoice()}
  document.addEventListener('visibilitychange',onHidden)
  return()=>{active.current=false;generation.current++;voiceRun.current?.abort();auditionRun.current?.abort();void speech.cancel();void stopTutorVoice();document.removeEventListener('visibilitychange',onHidden)}
 },[])
 useEffect(()=>{
  pauseVoice();generation.current++;historyRef.current=[];setExchanges([]);setText('');setError('');setBlocked(false);setConsent(false);setProtectedCredits(false);setCosyToken('')
 },[verified,models.join('|'),lesson])
 async function requestTurn(answer:string,opening=false):Promise<TutorTurn|null>{
  if(!allowed||!active.current||pending.current||!answer.trim()||answer.length>2000)return null
  const ticket=generation.current
  const gate:InstantGate={verified,models,creditsProtected:protectedCredits,consent}
  const history:Message[]=historyRef.current.flatMap(e=>[{role:'user',content:e.answer},{role:'assistant',content:JSON.stringify(e.turn)}])
  pending.current=true;setBusy(true);setError('')
  try{
   const turn=await instantTurn(gate,lesson,history,answer,send)
   if(!active.current||ticket!==generation.current)return null
   const next=[...historyRef.current,{answer,turn,opening}].slice(-30)
   historyRef.current=next;setExchanges(next);setText('')
   return turn
  }catch(e){if(active.current&&ticket===generation.current){const failure=tutorFailure(e);setError(failure.message);setBlocked(failure.blocked)};return null}
  finally{pending.current=false;if(active.current)setBusy(false)}
 }
 async function checkVoice(){
  if(checkingVoice||flowActive||busy||auditioning)return
  setCheckingVoice(true);setVoiceStatus('')
  try{
   await stopTutorVoice()
   if(voiceEngine==='kokoro'){const result=await checkKokoro();setVoiceStatus(`Local Kokoro ready · model load ${result.loadMs} ms`);return}
   const ready=voiceEngine==='cosy'?await checkCosyVoice(cosyToken):await checkTutorVoice()
   setVoiceStatus(ready?(voiceEngine==='cosy'?'Local CosyVoice connected.':'Offline Mandarin voice ready.'):(voiceEngine==='cosy'?'Local CosyVoice is not ready. Start the computer service and connect USB.':'No offline Mandarin voice installed. Tap Install Mandarin voice.'))
  }catch(e){setVoiceStatus(e instanceof Error?e.message:'Voice check failed.')}
  finally{if(active.current)setCheckingVoice(false)}
 }
 async function audition(){
  if(auditionRun.current||flowActive||busy||checkingVoice)return
  const run=new AbortController();auditionRun.current=run;setAuditioning(true);setVoiceStatus('Generating a local Mandarin sample…')
  try{await stopTutorVoice();const result=await speakKokoro(kokoroAudition,kokoroSid,run.signal);if(result&&!run.signal.aborted&&active.current)setVoiceStatus(`Kokoro · ${result.playbackStartMs} ms until playback · ${result.audioSeconds.toFixed(1)} s speech · synthesis ${result.synthesisMs} ms`)}
  catch(e){if(!run.signal.aborted&&active.current)setVoiceStatus(e instanceof Error?e.message:'Local speech failed.')}
  finally{if(auditionRun.current===run){auditionRun.current=null;if(active.current)setAuditioning(false)}}
 }
 async function installVoice(){
  try{const r=await openTutorVoiceInstaller();setVoiceStatus(r.installer?'Install Chinese (China), return here, then check the voice again.':'In Android Settings, find text-to-speech and install Chinese (China).')}
  catch{setVoiceStatus('Open Android Settings, search for text-to-speech and install Chinese (China).')}
 }
 async function startVoice(){
  if(!allowed||pending.current||voiceRun.current||checkingVoice||auditionRun.current||!speech.available||speech.phase!=='idle')return
  const run=new AbortController();voiceRun.current=run;setVoicePhase('checking');setError('');setVoiceStatus('')
  const signal=run.signal,ticket=generation.current
  const current=()=>active.current&&!signal.aborted&&ticket===generation.current
  try{
   await stopTutorVoice()
   const ready=voiceEngine==='kokoro'?(await checkKokoro()).available:voiceEngine==='cosy'?await checkCosyVoice(cosyToken,signal):await checkTutorVoice()
   if(!current())return
   if(!ready){setVoiceStatus(voiceEngine==='cosy'?'Local CosyVoice is not ready. Start the service and connect USB.':'No offline Mandarin voice installed. Tap Install Mandarin voice.');return}
   setVoicePhase('thinking')
   const first=historyRef.current.at(-1)?.turn??await requestTurn(openingText,true)
   if(!first||!current())return
   const outcome=await runVoiceLoop(first,{
    speak:async (turn,s)=>{if(!current())return;setVoicePhase('speaking');if(voiceEngine==='kokoro'){const m=await speakKokoro(turn.mandarin,kokoroSid,s);if(m&&current())setVoiceStatus(`Local speech started in ${m.playbackStartMs} ms`)}else await speakTutorText(turn.mandarin,s,false,voiceEngine==='cosy'?cosyToken:undefined)},
    listen:async s=>{
     if(!current())return ''
     setVoicePhase('listening')
     let transcript='',failure=''
     await speech.start(value=>{transcript=value},message=>{failure=message})
     if(s.aborted||!current())return ''
     if(failure)throw Error(failure)
     return transcript
    },
    reply:async transcript=>{if(!current())return null;setVoicePhase('thinking');setText(transcript);return requestTurn(transcript)}
   },signal)
   if(current()&&outcome==='limit')setVoiceStatus('Voice conversation paused after 20 replies. Resume when you are ready.')
   if(current()&&outcome==='silence')setVoiceStatus('No speech detected. Resume voice or type your reply.')
  }catch(e){if(current())setVoiceStatus(e instanceof Error?e.message:'Voice conversation stopped. Resume or type your reply.')}
  finally{
   if(voiceRun.current===run){voiceRun.current=null;if(active.current)setVoicePhase('idle')}
  }
 }
 function endLesson(){
  pauseVoice();generation.current++;historyRef.current=[];setExchanges([]);setText('');setError('');setVoiceStatus('')
 }
 const phaseLabel:Record<VoicePhase,string>={idle:'',checking:'Checking voice…',speaking:'Tutor is speaking…',listening:'Your turn — speak Mandarin, then pause',thinking:'Tutor is thinking…',pausing:'Pausing…'}
 return <div className="lab-skill">
  <h3>Live Mandarin conversation</h3>
  {kokoroAvailable()&&<details><summary>Try local Mandarin neural voices · no ChatGPT usage</summary><p lang="zh-Hans">{kokoroAudition}</p><label>Chinese voice<select value={kokoroSid} disabled={auditioning||flowActive||checkingVoice||busy} onChange={e=>setKokoroSid(Number(e.target.value))}>{kokoroVoices.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select></label><button disabled={auditioning||flowActive||checkingVoice||busy} onClick={()=>void audition()}>{auditioning?'Generating or speaking…':'Listen to example'}</button>{auditioning&&<button onClick={()=>{auditionRun.current?.abort();setVoiceStatus('Playback paused.')}}>Stop sample</button>}<small>Repeat to compare warm latency. No network voice service is used.</small>{voiceStatus&&(!verified||!models.length)&&<p role="status">{voiceStatus}</p>}</details>}
  {!verified||!models.length?<p>Connect ChatGPT and check tutor models above first. Offline practice is always available.</p>:<>
   <p>Using ChatGPT plan · {models[0]==='gpt-6.2-sol'?'GPT-6.2 Sol (Low reasoning)':'Instant'}</p>
   <details open={!protectedCredits||!consent}><summary>Usage and privacy</summary>
    <p><a href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener noreferrer">Open ChatGPT Usage settings</a></p>
    <p><label><input type="checkbox" disabled={busy||flowActive||auditioning} checked={protectedCredits} onChange={e=>setProtectedCredits(e.target.checked)}/> I verified this app cannot spend purchased credits.</label></p>
    <p><label><input type="checkbox" disabled={busy||flowActive||auditioning} checked={consent} onChange={e=>setConsent(e.target.checked)}/> Allow lesson text, including recognised replies in voice mode, to be sent to ChatGPT using my plan.</label></p>
    <small>No paid fallback or automatic retries. Voice mode sends one request per recognised answer; microphone audio stays on-device.</small>
   </details>
   <details open={!flowActive&&exchanges.length===0}><summary>Voice setup</summary>
    <p><label><input type="radio" name="live-voice" checked={voiceEngine==='device'} disabled={flowActive||busy||checkingVoice||auditioning} onChange={()=>{setVoiceEngine('device');setVoiceStatus('')}}/> Offline Android Mandarin voice</label></p>
    <p><label><input type="radio" name="live-voice" checked={voiceEngine==='cosy'} disabled={flowActive||busy||checkingVoice||auditioning} onChange={()=>{setVoiceEngine('cosy');setVoiceStatus('')}}/> Local CosyVoice (computer via USB)</label></p>
    {kokoroAvailable()&&<p><label><input type="radio" name="live-voice" checked={voiceEngine==='kokoro'} disabled={flowActive||busy||checkingVoice||auditioning} onChange={()=>{setVoiceEngine('kokoro');setVoiceStatus('')}}/> Local Kokoro Mandarin (experimental, no computer)</label></p>}
    {voiceEngine==='kokoro'?<p>Uses the chosen Chinese voice above. No voice-server charges; select another engine manually if needed.</p>:voiceEngine==='cosy'?<><p>Run the local CosyVoice service on your computer and connect USB with adb reverse. Only the tutor's Mandarin text is sent to that local service.</p><label>Local pairing code<input type="password" autoComplete="off" maxLength={128} value={cosyToken} disabled={flowActive||busy||checkingVoice||auditioning} onChange={e=>setCosyToken(e.target.value)}/></label></>:<button disabled={flowActive||busy||checkingVoice||auditioning} onClick={()=>void installVoice()}>Install Mandarin voice</button>}
    <button disabled={flowActive||busy||checkingVoice||auditioning} onClick={()=>void checkVoice()}>{checkingVoice?'Checking…':'Check voice'}</button>
   </details>
   {!speech.available&&<p>On-device Mandarin recognition is not available on this phone. You can type instead.</p>}
   {flowActive?<><p role="status"><strong>{phaseLabel[voicePhase]}</strong></p><button className="lab-primary" disabled={voicePhase==='pausing'} onClick={pauseVoice}>Pause voice conversation</button></>:<>
    <button className="lab-primary" disabled={!allowed||busy||checkingVoice||auditioning||!speech.available||speech.phase!=='idle'||(voiceEngine==='cosy'&&!cosyToken.trim())} onClick={()=>void startVoice()}>{exchanges.length?'Resume voice conversation':'Start voice conversation'}</button>
    <small>Hands-free: listen to the tutor, speak naturally, then pause. Your recognised reply is sent automatically.</small>
    {exchanges.length===0&&<button disabled={!allowed||busy||checkingVoice||auditioning} onClick={()=>void requestTurn(openingText,true)}>Start text lesson</button>}
   </>}
   {voiceStatus&&<p role="status">{voiceStatus}</p>}
   {exchanges.map((e,i)=><div className="lab-bubble" key={i}>{!e.opening&&<p><strong>You:</strong> {e.answer}</p>}<p lang="zh-Hans" className="lab-hanzi">{e.turn.mandarin}</p><p className="lab-pinyin">{e.turn.pinyin}</p><p>{e.turn.english}</p>{e.turn.correction&&<p><strong>Feedback:</strong> {e.turn.correction}</p>}{!flowActive&&speech.phase==='idle'&&<TutorAudio text={e.turn.mandarin} cosyToken={voiceEngine==='cosy'?cosyToken:undefined} kokoroSid={voiceEngine==='kokoro'?kokoroSid:undefined}/>}</div>)}
   {exchanges.length>0&&!flowActive&&<><label>Your reply<textarea rows={2} maxLength={2000} value={text} disabled={busy||speech.phase!=='idle'} onChange={e=>setText(e.target.value)} placeholder="Say 你好 or type a Mandarin reply"/></label>
    {speech.available&&<div className="lab-actions">{speech.phase==='idle'?<button disabled={!allowed||busy||checkingVoice||auditioning} onClick={()=>void speech.start(setText,setError)}>Speak to type</button>:<><button disabled={speech.phase!=='listening'} onClick={()=>void speech.stop(setError)}>Stop and transcribe</button><button onClick={()=>void speech.cancel()}>Cancel</button></>}</div>}
    <button disabled={!allowed||busy||checkingVoice||speech.phase!=='idle'||!text.trim()} onClick={()=>void requestTurn(text.trim())}>{busy?'Waiting for tutor…':'Send reply'}</button>
   </>}
   {(exchanges.length>0||flowActive)&&<button disabled={busy||flowActive||speech.phase!=='idle'} onClick={endLesson}>End lesson</button>}
   <small>Text feedback does not score pronunciation. This lesson history is temporary.</small>
  </>}
  {error&&<p role="status">{error}</p>}{blocked&&<p>New tutor requests are paused. Use offline practice, or resolve the issue and reconnect.</p>}
 </div>
}
