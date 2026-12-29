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
export function InstantChat({verified,models,lesson,send,onLessonActive,onLessonComplete}:{verified:boolean;models:string[];lesson:string;send:(request:string)=>Promise<string>;onLessonActive?:(active:boolean)=>void;onLessonComplete?:(result:{replies:number;corrections:string[]})=>void}){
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
 const [voiceEngine,setVoiceEngine]=useState<'device'|'cosy'|'kokoro'>(()=>kokoroAvailable()?'kokoro':'device')
 const [kokoroSid,setKokoroSid]=useState(3)
 const [auditioning,setAuditioning]=useState(false)
 const auditionRun=useRef<AbortController|null>(null)
 const [cosyToken,setCosyToken]=useState('')
 const [checkingVoice,setCheckingVoice]=useState(false)
 const [showText,setShowText]=useState(false)
 const [quietPrompt,setQuietPrompt]=useState(false)
 const preflighting=useRef(false)
 const voiceRun=useRef<AbortController|null>(null)
 const active=useRef(true),pending=useRef(false),generation=useRef(0)
 const speech=useLocalMandarinSpeech()
 const flowActive=voicePhase!=='idle'
 useEffect(()=>{onLessonActive?.(flowActive);return()=>onLessonActive?.(false)},[flowActive,onLessonActive])
 const allowed=verified&&models.length>0&&protectedCredits&&consent&&!blocked
 function pauseVoice(){
  if(!voiceRun.current||voiceRun.current.signal.aborted)return
  voiceRun.current.abort();setVoicePhase('pausing')
  void speech.cancel();void stopTutorVoice()
 }
 useEffect(()=>{
  active.current=true
  const onHidden=()=>{if(document.hidden&&!preflighting.current)pauseVoice()}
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
  const run=new AbortController();voiceRun.current=run;setVoicePhase('checking');setError('');setVoiceStatus('');setQuietPrompt(false)
  const signal=run.signal,ticket=generation.current
  const current=()=>active.current&&!signal.aborted&&ticket===generation.current
  try{
   preflighting.current=true
   try{await speech.prepare()}finally{preflighting.current=false}
   if(!current()||document.hidden)return
   await stopTutorVoice()
   const ready=voiceEngine==='kokoro'?(await checkKokoro()).available:voiceEngine==='cosy'?await checkCosyVoice(cosyToken,signal):await checkTutorVoice()
   if(!current())return
   if(!ready){setVoiceStatus(voiceEngine==='cosy'?'Local CosyVoice is not ready. Start the service and connect USB.':'No offline Mandarin voice installed. Tap Install Mandarin voice.');return}
   setVoicePhase('thinking')
   const first=historyRef.current.at(-1)?.turn??await requestTurn(openingText,true)
   if(!first||!current())return
   const outcome=await runVoiceLoop(first,{
    speak:async (turn,s)=>{if(!current())return;setQuietPrompt(false);setVoicePhase('speaking');if(voiceEngine==='kokoro'){const m=await speakKokoro(turn.mandarin,kokoroSid,s);if(m&&current())setVoiceStatus(`Local speech started in ${m.playbackStartMs} ms`)}else await speakTutorText(turn.mandarin,s,false,voiceEngine==='cosy'?cosyToken:undefined)},
    listen:async s=>{
     if(!current())return ''
     setVoicePhase('listening')
     let transcript='',failure=''
     await speech.start(value=>{transcript=value},message=>{failure=message})
     if(s.aborted||!current())return ''
     if(failure)throw Error(failure)
     return transcript
    },
    silence:()=>{if(current())setQuietPrompt(true)},
    reply:async transcript=>{if(!current())return null;setQuietPrompt(false);setVoicePhase('thinking');setText(transcript);return requestTurn(transcript)}
   },signal)
   if(current()&&outcome==='limit')setVoiceStatus('Voice conversation paused after 20 replies. Resume when you are ready.')
   if(current()&&outcome==='silence')setVoiceStatus('No speech heard after waiting. Tap Continue when ready.')
  }catch(e){if(current())setVoiceStatus(e instanceof Error?e.message:'Voice conversation stopped. Resume or type your reply.')}
  finally{
   if(voiceRun.current===run){voiceRun.current=null;if(active.current)setVoicePhase('idle')}
  }
 }
 function endLesson(){
  const completed=historyRef.current.filter(e=>!e.opening)
  if(completed.length)onLessonComplete?.({replies:completed.length,corrections:completed.map(e=>e.turn.correction).filter(Boolean).slice(-30)})
  pauseVoice();generation.current++;historyRef.current=[];setExchanges([]);setText('');setError('');setVoiceStatus('');setShowText(false);setQuietPrompt(false)
 }
 const phaseLabel:Record<VoicePhase,string>={idle:'',checking:'Getting your microphone and voice ready…',speaking:'Your tutor is speaking',listening:'Your tutor is listening',thinking:'Preparing a reply',pausing:'Pausing…'}
 const latest=exchanges.at(-1)
 const canStart=allowed&&!busy&&!checkingVoice&&!auditioning&&speech.available&&speech.phase==='idle'&&!(voiceEngine==='cosy'&&!cosyToken.trim())
 return <div className="lab-voice-lesson">
  {!verified||!models.length?<p className="lab-voice-helper">Connect your ChatGPT account first. Local voice uses no paid speech service.</p>:<>
   {(!protectedCredits||!consent)&&<section className="lab-voice-consent">
    <strong>Before your first voice lesson</strong>
    <p>Only recognised text goes to ChatGPT. Your audio stays on this phone.</p>
    <p><a href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener noreferrer">Check ChatGPT usage settings</a></p>
    <label><input type="checkbox" disabled={busy||flowActive||auditioning} checked={protectedCredits} onChange={e=>setProtectedCredits(e.target.checked)}/> Purchased credits are disabled for this app.</label>
    <label><input type="checkbox" disabled={busy||flowActive||auditioning} checked={consent} onChange={e=>setConsent(e.target.checked)}/> Allow recognised lesson text to use my ChatGPT plan.</label>
    <small>No paid fallback or automatic model retry.</small>
   </section>}
   <section className="lab-voice-stage" aria-label="Voice lesson">
    <div className="lab-voice-header"><span>LIVE LESSON</span><span>{exchanges.filter(e=>!e.opening).length} exchanges</span></div>
    <div className={'lab-voice-orb '+voicePhase} aria-hidden="true"><span>{voicePhase==='listening'?'◉':voicePhase==='speaking'?'≈':'你'}</span></div>
    <strong className="lab-voice-phase" role="status">{flowActive?phaseLabel[voicePhase]:exchanges.length?'Lesson paused':'Ready to talk'}</strong>
    <p className="lab-voice-helper">{quietPrompt?'Take your time. I’m still listening.':voicePhase==='listening'?'Speak Chinese or ask for help in English. Pause naturally when you finish.':voicePhase==='speaking'?'Listen, then answer when the tutor stops.':voicePhase==='thinking'?'Your reply is on its way.':!flowActive?'One tap to begin. No send button during a voice lesson.':''}</p>
    {latest&&<div className="lab-voice-current">
     {!latest.opening&&<p className="lab-voice-learner">You: {latest.answer}</p>}
     <p lang="zh-Hans" className="lab-hanzi">{latest.turn.mandarin}</p><p className="lab-pinyin">{latest.turn.pinyin}</p><p>{latest.turn.english}</p>
     {latest.turn.correction&&<p className="lab-voice-correction"><strong>Tip:</strong> {latest.turn.correction}</p>}
    </div>}
    {!speech.available&&<p role="status">The microphone recognition engine is not available in this build. You can practise offline or type, but this is not a working voice lesson.</p>}
    {error&&<p role="alert" className="lab-voice-warning">{error}</p>}
    {!flowActive&&voiceStatus&&<p role="status" className="lab-voice-warning">{voiceStatus}</p>}
    {blocked&&<p>New tutor requests are paused. Check account usage or continue offline.</p>}
    <div className="lab-voice-controls">
     {flowActive?<button className="lab-primary" disabled={voicePhase==='pausing'} onClick={pauseVoice}>Pause</button>:<button className="lab-primary" disabled={!canStart} onClick={()=>void startVoice()}>{exchanges.length?'Continue lesson':'Start voice lesson'}</button>}
     {(exchanges.length>0||flowActive)&&<button onClick={endLesson}>End lesson</button>}
    </div>
    {!flowActive&&exchanges.length>0&&<details><summary>Conversation transcript</summary>{exchanges.map((e,i)=><div className="lab-bubble" key={i}>{!e.opening&&<p><strong>You:</strong> {e.answer}</p>}<p lang="zh-Hans" className="lab-hanzi">{e.turn.mandarin}</p><p className="lab-pinyin">{e.turn.pinyin}</p><p>{e.turn.english}</p>{e.turn.correction&&<p>{e.turn.correction}</p>}<TutorAudio text={e.turn.mandarin} cosyToken={voiceEngine==='cosy'?cosyToken:undefined} kokoroSid={voiceEngine==='kokoro'?kokoroSid:undefined}/></div>)}</details>}
    {!flowActive&&<button className="lab-voice-secondary" disabled={busy} onClick={()=>setShowText(x=>!x)}>{showText?'Hide typing':'Type instead'}</button>}
    {!flowActive&&showText&&<div><label>Your reply<textarea rows={2} maxLength={2000} value={text} disabled={busy||speech.phase!=='idle'} onChange={e=>setText(e.target.value)} placeholder="Type a reply or question"/></label><button disabled={!allowed||busy||checkingVoice||speech.phase!=='idle'||!text.trim()} onClick={()=>void requestTurn(text.trim())}>{busy?'Waiting…':'Send reply'}</button></div>}
   </section>
  </>}
  {!flowActive&&<details className="lab-voice-settings"><summary>Voice & troubleshooting</summary>
   <p>{speech.bundled?'Bundled Chinese and English recognition · no Android language download.':'Android on-device recognition (phone dependent).'}</p>
   <p>Voice engine: <strong>{voiceEngine==='kokoro'?'Local Mandarin neural voice':voiceEngine==='cosy'?'Local CosyVoice':'Android voice'}</strong></p>
   {kokoroAvailable()&&<><label>Chinese voice<select value={kokoroSid} disabled={auditioning||checkingVoice||busy} onChange={e=>setKokoroSid(Number(e.target.value))}>{kokoroVoices.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select></label><button disabled={auditioning||checkingVoice||busy} onClick={()=>void audition()}>{auditioning?'Speaking sample…':'Listen to example'}</button>{auditioning&&<button onClick={()=>{auditionRun.current?.abort();setVoiceStatus('Playback paused.')}}>Stop sample</button>}</>}
   <details><summary>Alternative engines</summary><p><label><input type="radio" name="live-voice" checked={voiceEngine==='device'} disabled={busy||checkingVoice||auditioning} onChange={()=>setVoiceEngine('device')}/> Android Mandarin voice</label></p>
    <p><label><input type="radio" name="live-voice" checked={voiceEngine==='cosy'} disabled={busy||checkingVoice||auditioning} onChange={()=>setVoiceEngine('cosy')}/> CosyVoice (computer via USB)</label></p>
    {kokoroAvailable()&&<p><label><input type="radio" name="live-voice" checked={voiceEngine==='kokoro'} disabled={busy||checkingVoice||auditioning} onChange={()=>setVoiceEngine('kokoro')}/> Bundled Kokoro</label></p>}
    {voiceEngine==='cosy'&&<label>Local pairing code<input type="password" autoComplete="off" maxLength={128} value={cosyToken} onChange={e=>setCosyToken(e.target.value)}/></label>}
    {voiceEngine==='device'&&<button onClick={()=>void installVoice()}>Install Mandarin voice</button>}
   </details>
   <button disabled={busy||checkingVoice||auditioning} onClick={()=>void checkVoice()}>{checkingVoice?'Checking…':'Check voice'}</button>
   {voiceStatus&&<p role="status">{voiceStatus}</p>}<small>Microphone stays local. Written hints are not a pronunciation score.</small>
   {protectedCredits&&consent&&<button disabled={busy} onClick={()=>{setConsent(false);setProtectedCredits(false)}}>Review plan consent again</button>}
  </details>}
 </div>
}
