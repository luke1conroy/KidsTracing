import {useEffect,useRef,useState} from 'react'
import {instantTurn,tutorFailure,type InstantGate} from './mandarin-instant-session'
import {type Message,type TutorTurn} from './mandarin-plan-conversation'
import {useLocalMandarinSpeech} from './mandarin-local-speech'
import {TutorAudio,checkTutorVoice,openTutorVoiceInstaller,speakTutorText,stopTutorVoice,checkCosyVoice,checkEnglishHelp,speakEnglishHelp} from './mandarin-tutor-audio'
import {kokoroAvailable,kokoroVoices,kokoroAudition,checkKokoro,speakKokoro} from './mandarin-kokoro'
import {runVoiceLoop} from './mandarin-voice-loop'
import {type PracticeRun,type PracticeStep,type PracticeHistory,type PracticeGrade,type PracticeTarget,type VoiceSegment,startPractice,practiceReply,summarizeExercise,localPracticeDay,parsePracticeHistory,savePracticeResult,practiceScorecard,latestFive,gradeSegments,englishHelp,playVoiceSegments} from './mandarin-graded-lesson'

import {type LessonClock,type LessonWindow,type CheckpointHistory,type CheckpointChoice,type TokenUsage,newClock,resumeClock,pauseClock,elapsedMs,checkpointDue,newWindow,recordReply,recordRequest,completeRequest,markDuration,windowSummary,parseCheckpointHistory,saveWindow,dayXp,checkpointChoice,wantsSuggestions,suggestionChoice,WINDOW_MS} from './mandarin-lesson-checkpoint'

type Exchange={answer:string;turn:TutorTurn;opening?:boolean}
type LessonFrame={turn:TutorTurn;step?:PracticeStep;options?:boolean;chosen?:PracticeTarget}
type Completion={answer:string;modelPrompt:string;step:PracticeStep;card:ReturnType<typeof practiceScorecard>|null;spoken?:boolean}
type VoicePhase='idle'|'checking'|'speaking'|'listening'|'thinking'|'pausing'|'checkpoint'
const openingText='Start the selected Mandarin lesson now. Greet me briefly and ask your first question.'
export function InstantChat({verified,models,lesson,profile='default',send,onLessonActive,onLessonComplete}:{profile?:string;verified:boolean;models:string[];lesson:string;send:(request:string)=>Promise<{text:string;usage?:TokenUsage}>;onLessonActive?:(active:boolean)=>void;onLessonComplete?:(result:{replies:number;corrections:string[]})=>void}){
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
 const [englishAudio,setEnglishAudio]=useState(true)
 const practiceKey='mandarinlab:voice-practice:v1:'+profile
 const [practiceHistory,setPracticeHistory]=useState<PracticeHistory>(()=>{try{return parsePracticeHistory(localStorage.getItem(practiceKey))}catch{return parsePracticeHistory(null)}})
 const practiceHistoryRef=useRef(practiceHistory)
 const practiceRun=useRef<PracticeRun|null>(null)
 const frameRef=useRef<LessonFrame|null>(null)
 const pendingCompletion=useRef<Completion|null>(null)
 const [practiceTarget,setPracticeTarget]=useState<PracticeTarget|null>(null)
 const [lastGrade,setLastGrade]=useState<{target:PracticeTarget;grade:PracticeGrade;heard:string}|null>(null)
 const [practiceNote,setPracticeNote]=useState('')
 const checkpointKey='mandarinlab:voice-checkpoints:v1:'+profile
 const [checkpointHistory,setCheckpointHistory]=useState<CheckpointHistory>(()=>{try{return parseCheckpointHistory(localStorage.getItem(checkpointKey))}catch{return parseCheckpointHistory(null)}})
 const checkpointHistoryRef=useRef(checkpointHistory)
 const idCounter=useRef(0), sessionId=useRef(Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10))
 const newId=()=>sessionId.current+'-'+(++idCounter.current)
 const [windowState,setWindowState]=useState<LessonWindow>(()=>newWindow(sessionId.current+'-0'))
 const windowRef=useRef(windowState)
 const clockRef=useRef<LessonClock>(newClock())
 const [elapsed,setElapsed]=useState(0)
 const [checkpointCard,setCheckpointCard]=useState<LessonWindow|null>(null)
 const checkpointRef=useRef<LessonWindow|null>(null)
 const decisionRef=useRef<CheckpointChoice|null>(null)
 const finishRequested=useRef(false)
 const deferredAnswer=useRef<{answer:string;opening:boolean;modelPrompt:string}|null>(null)
 const optionsPresented=useRef(false)
 function persistWindow(w:LessonWindow){
  windowRef.current=w;setWindowState(w)
  const next=saveWindow(checkpointHistoryRef.current,w);checkpointHistoryRef.current=next;setCheckpointHistory(next)
  try{localStorage.setItem(checkpointKey,JSON.stringify(next))}catch{setPracticeNote('Progress saved for this session only. Device storage unavailable.')}
 }
 function updateWindow(w:LessonWindow){persistWindow(markDuration(w,elapsedMs(clockRef.current,performance.now())))}
 function closeWindow(){
  clockRef.current=pauseClock(clockRef.current,performance.now())
  const w=markDuration(windowRef.current,clockRef.current.elapsed,true)
  setElapsed(w.durationMs);persistWindow(w);return w
 }
 function nextWindow(){
  clockRef.current=newClock();const w=newWindow(newId());windowRef.current=w;setWindowState(w);setElapsed(0)
  checkpointRef.current=null;setCheckpointCard(null);decisionRef.current=null
 }
 function checkpointTap(choice:CheckpointChoice){
  if(voicePhase==='checkpoint'){decisionRef.current=choice;void speech.cancel();return}
  if(voicePhase==='idle'&&checkpointRef.current){
   if(choice==='finish'){endLesson();return}
   nextWindow();void startVoice()
  }
 }
 const preflighting=useRef(false)
 const voiceRun=useRef<AbortController|null>(null)
 const active=useRef(true),pending=useRef(false),generation=useRef(0)
 const speech=useLocalMandarinSpeech()
 const flowActive=voicePhase!=='idle'
 useEffect(()=>{
  if(!flowActive)return
  const timer=window.setInterval(()=>{if(!checkpointRef.current)setElapsed(elapsedMs(clockRef.current,performance.now()))},500)
  return()=>window.clearInterval(timer)
 },[flowActive])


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
  pauseVoice();generation.current++;historyRef.current=[];setExchanges([]);setText('');setError('');setBlocked(false);setConsent(false);setProtectedCredits(false);setCosyToken('');practiceRun.current=null;frameRef.current=null;pendingCompletion.current=null;setPracticeTarget(null);setLastGrade(null);setPracticeNote('');deferredAnswer.current=null;optionsPresented.current=false
  if(windowRef.current.replies||windowRef.current.requests.length||elapsedMs(clockRef.current,performance.now())>0)closeWindow()
  nextWindow()
 },[verified,models.join('|'),lesson])
 async function requestTurn(answer:string,opening=false,modelPrompt=answer):Promise<TutorTurn|null>{
  if(!allowed||!active.current||pending.current||!answer.trim()||answer.length>2000)return null
  const ticket=generation.current
  const gate:InstantGate={verified,models,creditsProtected:protectedCredits,consent}
  const history:Message[]=historyRef.current.flatMap(e=>[{role:'user',content:e.answer},{role:'assistant',content:JSON.stringify(e.turn)}])
  pending.current=true;setBusy(true);setError('')
  try{
   const turn=await instantTurn(gate,lesson,history,modelPrompt,async request=>{
    const id=newId(),windowId=windowRef.current.id
    updateWindow(recordRequest(windowRef.current,id))
    const result=await send(request)
    if(active.current&&ticket===generation.current&&windowRef.current.id===windowId)updateWindow(completeRequest(windowRef.current,id,result.usage))
    return result.text
   })
   if(!active.current||ticket!==generation.current)return null
   const next=[...historyRef.current,{answer,turn,opening}].slice(-30)
   historyRef.current=next;setExchanges(next);setText('')
   frameRef.current={turn};pendingCompletion.current=null;deferredAnswer.current=null;optionsPresented.current=false
   practiceRun.current=turn.practice?startPractice(turn.practice):null
   setPracticeTarget(turn.practice??null);setPracticeNote('')
   if(turn.practice)setLastGrade(null)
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
  try{const r=await openTutorVoiceInstaller();setVoiceStatus(r.installer?'Install Chinese (China) or English speech data, return here, then check the voice again.':'In Android Settings, find text-to-speech and install Chinese (China) or English.')}
  catch{setVoiceStatus('Open Android Settings, search for text-to-speech and install Chinese (China) or English.')}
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
   const enEngine=englishAudio?await checkEnglishHelp():null
   if(!current())return
   if(englishAudio&&!enEngine){setVoiceStatus('No installed offline English voice. Install English speech data or turn off Spoken English before starting.');return}
   finishRequested.current=false
   clockRef.current=resumeClock(clockRef.current,performance.now())
   const speakSegment=async (segment:VoiceSegment,s:AbortSignal)=>{
    if(!current())return
    if(segment.language==='en'){
     if(!enEngine)throw Error('Offline English voice not available.')
     await speakEnglishHelp(segment.text,s,enEngine);return
    }
    if(voiceEngine==='kokoro'){const m=await speakKokoro(segment.text,kokoroSid,s,segment.slow);if(m&&current())setVoiceStatus(`Local speech started in ${m.playbackStartMs} ms`)}
    else await speakTutorText(segment.text,s,segment.slow,voiceEngine==='cosy'?cosyToken:undefined)
   }
   const speakAll=async (segments:VoiceSegment[])=>{
    if(!current())return
    setQuietPrompt(false);setVoicePhase('speaking')
    await playVoiceSegments(segments,speakSegment,signal)
   }
   const listenOnce=async (s:AbortSignal,phase:VoicePhase='listening')=>{
    if(!current())return ''
    setVoicePhase(phase)
    let transcript='',failure=''
    await speech.start(value=>{transcript=value},message=>{failure=message})
    if(s.aborted||!current())return ''
    if(failure&&!(phase==='checkpoint'&&decisionRef.current))throw Error(failure)
    return transcript
   }
   async function guardCheckpoint():Promise<'none'|'continue'|'pause'|'finish'>{
    if(!current())return 'pause'
    if(!checkpointRef.current&&!checkpointDue(clockRef.current,performance.now()))return 'none'
    const card=checkpointRef.current??closeWindow()
    checkpointRef.current=card;setCheckpointCard(card);setElapsed(card.durationMs)
    const summary=windowSummary(card)
    const segments:VoiceSegment[]=[{language:'zh',text:'五分钟到了！你得了'+summary.xp+'分。'+(summary.score===null?'这次没有跟读分数。':'识别词语正确率百分之'+summary.score+'。')}]
    if(englishAudio)segments.push(...englishHelp('Five minutes finished. '+summary.xp+' experience points. '+(summary.score===null?'No scored repeat attempts yet.':summary.correct+' of '+summary.total+' target words matched, '+summary.score+' percent.') ))
    if(summary.missed.length){
     if(englishAudio)segments.push(...englishHelp('Words to review:'))
     segments.push({language:'zh',text:summary.missed.map(([word])=>word).join('，')+'。',slow:true})
    }
    segments.push({language:'zh',text:'想继续五分钟，还是结束？'})
    if(englishAudio)segments.push(...englishHelp('Say continue for another five minutes, or finish.'))
    await speakAll(segments)
    if(!current())return 'pause'
    decisionRef.current=null
    const transcript=await listenOnce(signal,'checkpoint')
    if(!current())return 'pause'
    const decision=decisionRef.current??checkpointChoice(transcript);decisionRef.current=null
    if(decision==='finish'){finishRequested.current=true;return 'finish'}
    if(decision==='continue'){nextWindow();clockRef.current=resumeClock(clockRef.current,performance.now());return 'continue'}
    setVoiceStatus('Five-minute scorecard saved. Choose Continue or Finish when ready.')
    return 'pause'
   }
   async function sendGuarded(answer:string,opening=false,modelPrompt=answer):Promise<LessonFrame|null>{
    deferredAnswer.current={answer,opening,modelPrompt}
    const decision=await guardCheckpoint()
    if(decision==='pause'||decision==='finish'||!current())return null
    setVoicePhase('thinking')
    deferredAnswer.current=null
    const turn=await requestTurn(answer,opening,modelPrompt)
    return turn&&current()?frameRef.current:null
   }
   async function continueAfterPractice(completion:Completion):Promise<LessonFrame|null>{
    if(!completion.spoken){await speakAll(gradeSegments(completion.step,englishAudio,completion.card));if(!current())return null;completion.spoken=true}
    if(!current())return null
    return sendGuarded(completion.answer,false,completion.modelPrompt)
   }
   let first:LessonFrame|null
   if(pendingCompletion.current)first=await continueAfterPractice(pendingCompletion.current)
   else if(deferredAnswer.current){const d=deferredAnswer.current;first=await sendGuarded(d.answer,d.opening,d.modelPrompt)}
   else if(frameRef.current)first=frameRef.current
   else{
    setVoicePhase('thinking')
    const turn=historyRef.current.at(-1)?.turn
    first=turn?(frameRef.current??{turn}):await sendGuarded(openingText,true)
   }
   if(!first||!current()){if(finishRequested.current)endLesson();return}
   const outcome=await runVoiceLoop(first,{
    speak:async (frame)=>{
     if(!current())return
     if(frame.step){await speakAll(gradeSegments(frame.step,englishAudio));return}
     const t=frame.turn
     if(frame.options){
      const examples=t.suggestions
      const segments:VoiceSegment[]=[]
      if(examples){
       examples.forEach((p,i)=>{
        segments.push({language:'zh',text:(i?'第二个选项。':'第一个选项。')+p.hanzi,slow:true})
        if(englishAudio)segments.push(...englishHelp('Option '+(i?'two: ':'one: ')+p.english))
       })
       segments.push({language:'zh',text:'请选择一个，或者自己回答。'})
       if(englishAudio)segments.push(...englishHelp('Say option one, option two, or give your own answer.'))
      }else{
       segments.push({language:'zh',text:'这次没有例句。请自己回答。'})
       if(englishAudio)segments.push(...englishHelp('No example choices are available. Give your own answer.'))
      }
      await speakAll(segments)
      if(current())optionsPresented.current=!!examples
      return
     }
     const segments:VoiceSegment[]=frame.chosen?[]:[{language:'zh',text:t.mandarin}]
     if(englishAudio&&!frame.chosen)segments.push(...englishHelp(t.english))
     const p=practiceRun.current?.target
     if(p){
      segments.push({language:'zh',text:p.hanzi,slow:true})
      if(englishAudio)segments.push(...englishHelp(p.english))
      segments.push({language:'zh',text:'请跟我说一遍。'})
      if(englishAudio)segments.push(...englishHelp('Please repeat the Chinese phrase.'))
     }else if(t.suggestions){
      if(englishAudio)segments.push(...englishHelp('Say options for two examples, or answer in your own words.'))
      else segments.push({language:'zh',text:'想听选项，就说选项。'})
     }
     await speakAll(segments)
    },
    checkpoint:()=>guardCheckpoint(),
    listen:async s=>listenOnce(s),
    silence:()=>{if(current())setQuietPrompt(true)},
    reply:async transcript=>{
     if(!current())return null
     setQuietPrompt(false);setText(transcript)
     const practice=practiceRun.current
     if(!practice){
      const turn=frameRef.current?.turn??historyRef.current.at(-1)?.turn
      if(turn&&wantsSuggestions(transcript)){
       const next={turn,options:true};frameRef.current=next;return next
      }
      const choice=suggestionChoice(transcript,optionsPresented.current)
      if(turn?.suggestions&&choice!==null){
       const target=turn.suggestions[choice]
       practiceRun.current=startPractice(target);setPracticeTarget(target);setLastGrade(null);setPracticeNote('Try saying this possible answer.')
       const next={turn,chosen:target};frameRef.current=next;return next
      }
      updateWindow(recordReply(windowRef.current,{id:newId(),recognized:true,improvedWords:0}))
      return sendGuarded(transcript)
     }
     // Only an explicit model phrase can be scored. A retry is local, with no tutor request.
     const step=practiceReply(practice,transcript)
     practiceRun.current=step.run
     if(step.grade){
      const previousBest=practice.grades.length?Math.max(...practice.grades.map(g=>g.correct)):step.grade.correct
      updateWindow(recordReply(windowRef.current,{id:newId(),recognized:true,grade:step.grade,improvedWords:Math.max(0,step.grade.correct-previousBest)}))
      setLastGrade({target:practice.target,grade:step.grade,heard:transcript});setPracticeNote(step.grade.perfect?'Matched the practice phrase.':step.state==='complete'?'Moving on after three scored attempts.':'Listen and try the phrase again.')}
     else setPracticeNote(step.reason==='ungraded'?'Recognition was unclear; no score.':'Practice skipped.')
     if(step.state==='retry'){
      const turn=frameRef.current?.turn??historyRef.current.at(-1)?.turn
      if(!turn)return null
      const next={turn,step};frameRef.current=next;return next
     }
     let card:ReturnType<typeof practiceScorecard>|null=null
     if(step.state==='complete'){
      const result=summarizeExercise(step.run)
      if(result){
       const day=localPracticeDay(),next=savePracticeResult(practiceHistoryRef.current,day,result)
       practiceHistoryRef.current=next;setPracticeHistory(next)
       try{localStorage.setItem(practiceKey,JSON.stringify(next))}catch{setPracticeNote('Practice score saved for this session only. Device storage unavailable.')}
       const results=next.days[day]
       if(results.length%5===0)card=practiceScorecard(results.slice(-5))
      }
     }
     practiceRun.current=null;setPracticeTarget(null)
     const modelPrompt=step.state==='skip'?'The repeat exercise was skipped. Continue the conversation with a different short question.':
      'I finished the local repeat exercise. Recognised words: '+transcript.slice(0,1000)+'. '+(step.grade?.perfect?'The practice phrase matched.':'The practice attempt limit was reached.')+' Continue the conversation with a different short question.'
     const completion={answer:transcript,modelPrompt,step,card};pendingCompletion.current=completion
     return continueAfterPractice(completion)
    }
   },signal,120)
   if(finishRequested.current||outcome==='finished'){endLesson();return}
   if(current()&&outcome==='limit')setVoiceStatus('Voice conversation paused at the safety turn limit. Resume when you are ready.')
   if(current()&&outcome==='silence')setVoiceStatus('No speech heard after waiting. Tap Continue when ready.')
  }catch(e){if(current())setVoiceStatus(e instanceof Error?e.message:'Voice conversation stopped. Resume or type your reply.')}
  finally{
   if(voiceRun.current===run){
    clockRef.current=pauseClock(clockRef.current,performance.now())
    if(active.current){if(!windowRef.current.closed&& (windowRef.current.replies||windowRef.current.requests.length||clockRef.current.elapsed>0))updateWindow(windowRef.current);setElapsed(clockRef.current.elapsed);setVoicePhase('idle')}
    voiceRun.current=null
   }
  }
 }
 function endLesson(){
  const completed=historyRef.current.filter(e=>!e.opening)
  if(completed.length)onLessonComplete?.({replies:completed.length,corrections:completed.map(e=>e.turn.correction).filter(Boolean).slice(-30)})
  if(!windowRef.current.closed&&(windowRef.current.replies||windowRef.current.requests.length||elapsedMs(clockRef.current,performance.now())>0))closeWindow()
  pauseVoice();generation.current++;historyRef.current=[];setExchanges([]);setText('');setError('');setVoiceStatus('');setShowText(false);setQuietPrompt(false);practiceRun.current=null;frameRef.current=null;pendingCompletion.current=null;setPracticeTarget(null);setLastGrade(null);setPracticeNote('');deferredAnswer.current=null;optionsPresented.current=false;nextWindow()
 }
 const phaseLabel:Record<VoicePhase,string>={idle:'',checking:'Getting your microphone and voice ready…',speaking:'Your tutor is speaking',listening:'Your tutor is listening',thinking:'Preparing a reply',pausing:'Pausing…',checkpoint:'Five-minute checkpoint — continue or finish'}
 const latest=exchanges.at(-1)
 const todaysExercises=practiceHistory.days[localPracticeDay()]??[]
 const dailyScore=practiceScorecard(todaysExercises),fiveScore=latestFive(todaysExercises)
 const displayCard=checkpointCard??(!flowActive&&!exchanges.length?checkpointHistory.windows.filter(w=>w.closed).at(-1)??null:null)
 const shownWindow=windowSummary(displayCard??windowState),todayPoints=dayXp(checkpointHistory)
 const minutes=Math.floor(elapsed/60000),seconds=String(Math.floor(elapsed/1000)%60).padStart(2,'0')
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
    <div className="lab-voice-header"><span>LIVE LESSON · {minutes}:{seconds}</span><span>{todayPoints} XP today</span></div><progress value={Math.min(elapsed,WINDOW_MS)} max={WINDOW_MS} aria-label="Five minute lesson progress"/>
    <div className={'lab-voice-orb '+voicePhase} aria-hidden="true"><span>{voicePhase==='listening'?'◉':voicePhase==='speaking'?'≈':'你'}</span></div>
    <strong className="lab-voice-phase" role="status">{flowActive?phaseLabel[voicePhase]:exchanges.length?'Lesson paused':'Ready to talk'}</strong>
    <p className="lab-voice-helper">{quietPrompt?'Take your time. I’m still listening.':voicePhase==='listening'?'Speak Chinese or ask for help in English. Pause naturally when you finish.':voicePhase==='speaking'?'Listen, then answer when the tutor stops.':voicePhase==='thinking'?'Your reply is on its way.':!flowActive?'One tap to begin. No send button during a voice lesson.':''}</p>
    {latest&&<div className="lab-voice-current">
     {!latest.opening&&<p className="lab-voice-learner">You: {latest.answer}</p>}
     <p lang="zh-Hans" className="lab-hanzi">{latest.turn.mandarin}</p><p className="lab-pinyin">{latest.turn.pinyin}</p><p>{latest.turn.english}</p>
     {latest.turn.correction&&<p className="lab-voice-correction"><strong>Tip:</strong> {latest.turn.correction}</p>}
    </div>}
    {latest?.turn.suggestions&&!practiceTarget&&<section className="lab-voice-practice"><small>TWO POSSIBLE ANSWERS</small><p>Say “options” to hear both, then say option one or two to practise it, or answer in your own words.</p><ol>{latest.turn.suggestions.map((p,i)=><li key={i}><strong lang="zh-Hans">{p.hanzi}</strong><p className="lab-pinyin">{p.pinyin}</p><p>{p.english}</p></li>)}</ol></section>}
    {practiceTarget&&<section className="lab-voice-practice"><small>REPEAT THIS PHRASE</small><p lang="zh-Hans" className="lab-hanzi">{practiceTarget.hanzi}</p><p className="lab-pinyin">{practiceTarget.pinyin}</p><p>{practiceTarget.english}</p><small>Speak the phrase or say “skip”.</small></section>}
    {lastGrade&&<section className="lab-voice-practice" aria-label="Recognition-based practice score"><small>LATEST SCORED ATTEMPT · WORD MATCH</small><strong className="lab-practice-score">{lastGrade.grade.score}% · {lastGrade.grade.correct}/{lastGrade.grade.total} words</strong><p>Target: <span lang="zh-Hans">{lastGrade.target.hanzi}</span></p><p className="lab-pinyin">{lastGrade.target.pinyin}</p><p>Heard: {lastGrade.heard}</p><ul className="lab-word-marks">{lastGrade.grade.words.map((word,i)=><li className={'lab-word-'+word.status} key={i}><span lang="zh-Hans">{word.word}</span><small>{word.status==='correct'?'✓ Matched':word.status==='missing'?'Missing':'Heard '+word.heard}</small></li>)}</ul>{lastGrade.grade.extra&&<p>Extra recognised text: {lastGrade.grade.extra}</p>}<small>Matches recognised words only, not pronunciation or tones. Recognition can be wrong.</small></section>}
    {practiceNote&&<p className="lab-voice-helper" role="status">{practiceNote}</p>}
    <section className="lab-voice-practice"><small>TODAY'S PRACTICE</small><p>{dailyScore.exercises} phrases completed · {dailyScore.attempts} scored attempts{dailyScore.exercises?' · '+dailyScore.lastPct+'% final word match':''}</p><progress value={todaysExercises.length%5|| (todaysExercises.length?5:0)} max={5} aria-label="Five-exercise scorecard progress"/>{fiveScore&&<div><strong>Latest five-phrase scorecard</strong><p>First attempts: {fiveScore.firstPct}% · Final attempts: {fiveScore.lastPct}%</p><p>{fiveScore.attempts} attempts · {fiveScore.lastCorrect}/{fiveScore.total} target words matched on final attempts.</p></div>}<small>Saved on this device for this learner.</small></section>
    <section className="lab-voice-practice"><small>{displayCard?'LAST LESSON SCORECARD':'CURRENT FIVE-MINUTE LESSON'}</small><strong className="lab-practice-score">{shownWindow.xp} XP</strong><p>{shownWindow.replies} recognised replies · {shownWindow.scoredAttempts} scored repeat attempts</p><p>{shownWindow.score===null?'No graded word matches yet.':shownWindow.score+'% recognised word match · '+shownWindow.correct+'/'+shownWindow.total+' target words'}</p><p>{shownWindow.perfectRepeats} exact repeats · {shownWindow.improvedWords} improved word matches</p>{shownWindow.missed.length>0&&<p>Review: {shownWindow.missed.map(([w,n])=>w+' ('+n+')').join(' · ')}</p>}<small>+1 XP per recognised learning reply, +2 per improved word beyond your previous best in the same repeat. No pronunciation score is invented.</small><p>Guarded text requests: {shownWindow.requests} · completed: {shownWindow.completedRequests}</p><p>{shownWindow.reportedTokens===null?'Provider token counts unavailable.':shownWindow.reportedTokens.toLocaleString()+' tokens reported for '+shownWindow.usageReplies+'/'+shownWindow.completedRequests+' completed replies.'}</p><small>These counts are not a monetary charge estimate; failed or unreported requests may not include token data.</small></section>
    {!speech.available&&<p role="status">The microphone recognition engine is not available in this build. You can practise offline or type, but this is not a working voice lesson.</p>}
    {error&&<p role="alert" className="lab-voice-warning">{error}</p>}
    {!flowActive&&voiceStatus&&<p role="status" className="lab-voice-warning">{voiceStatus}</p>}
    {blocked&&<p>New tutor requests are paused. Check account usage or continue offline.</p>}
    {!flowActive&&<label className="lab-voice-language"><input type="checkbox" checked={englishAudio} disabled={busy||auditioning||checkingVoice} onChange={e=>setEnglishAudio(e.target.checked)}/> Speak English meanings and feedback</label>}
    <div className="lab-voice-controls">
     {checkpointCard&&(voicePhase==='checkpoint'||voicePhase==='idle')?<><button className="lab-primary" disabled={voicePhase==='idle'&&!canStart} onClick={()=>checkpointTap('continue')}>Continue five minutes</button><button onClick={()=>checkpointTap('finish')}>Finish lesson</button></>:<>{flowActive?<button className="lab-primary" disabled={voicePhase==='pausing'} onClick={pauseVoice}>Pause</button>:<button className="lab-primary" disabled={!canStart} onClick={()=>void startVoice()}>{exchanges.length?'Continue lesson':'Start voice lesson'}</button>}{(exchanges.length>0||flowActive)&&<button onClick={endLesson}>End lesson</button>}</>}
    </div>
    {!flowActive&&exchanges.length>0&&<details><summary>Conversation transcript</summary>{exchanges.map((e,i)=><div className="lab-bubble" key={i}>{!e.opening&&<p><strong>You:</strong> {e.answer}</p>}<p lang="zh-Hans" className="lab-hanzi">{e.turn.mandarin}</p><p className="lab-pinyin">{e.turn.pinyin}</p><p>{e.turn.english}</p>{e.turn.correction&&<p>{e.turn.correction}</p>}<TutorAudio text={e.turn.mandarin} cosyToken={voiceEngine==='cosy'?cosyToken:undefined} kokoroSid={voiceEngine==='kokoro'?kokoroSid:undefined}/></div>)}</details>}
    {!flowActive&&!checkpointCard&&<button className="lab-voice-secondary" disabled={busy} onClick={()=>setShowText(x=>!x)}>{showText?'Hide typing':'Type instead'}</button>}
    {!flowActive&&!checkpointCard&&showText&&<div><label>Your reply<textarea rows={2} maxLength={2000} value={text} disabled={busy||speech.phase!=='idle'} onChange={e=>setText(e.target.value)} placeholder="Type a reply or question (not graded)"/></label><button disabled={!allowed||busy||checkingVoice||speech.phase!=='idle'||!text.trim()} onClick={()=>void requestTurn(text.trim())}>{busy?'Waiting…':'Send reply'}</button></div>}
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
    <button onClick={()=>void installVoice()}>Install offline voice data</button>
   </details>
   <button disabled={busy||checkingVoice||auditioning} onClick={()=>void checkVoice()}>{checkingVoice?'Checking…':'Check voice'}</button>
   {voiceStatus&&<p role="status">{voiceStatus}</p>}<small>Microphone stays local. Scores compare recognised text with an explicit practice phrase, not pronunciation or tones. Set up audio before driving; never interact with the screen while driving.</small>
   {protectedCredits&&consent&&<button disabled={busy} onClick={()=>{setConsent(false);setProtectedCredits(false)}}>Review plan consent again</button>}
  </details>}
 </div>
}
