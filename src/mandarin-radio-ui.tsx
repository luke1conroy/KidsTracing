import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Capacitor} from '@capacitor/core'
import {radioTopics,type RadioTopic,type RadioCard,type RadioWord,type RadioPrefs,type RadioJobPort,type RadioJobStatus,type RadioSegment,radioModelEligible,radioPrefsKey,readRadioPrefs,saveRadioPrefs,prepareSearchRadio,mergeRadioJob,readRadioQueue,radioQueueKey,saveSourceQueue,appendRadioQueue,RADIO_QUEUE_MAX,RadioPlayback} from './mandarin-radio'
import {kokoroAvailable,checkKokoro,speakKokoro} from './mandarin-kokoro'
import {checkTutorVoice,checkEnglishHelp,speakTutorText,speakEnglishHelp,stopTutorVoice} from './mandarin-tutor-audio'
import {speakLine} from './mandarin-voice'
import {createRadioSpeaker} from './mandarin-radio-audio.ts'
import {tutorFailure} from './mandarin-instant-session'
import {useLocalMandarinSpeech} from './mandarin-local-speech'
import {type TokenUsage} from './mandarin-lesson-checkpoint'

export function MandarinRadio({profile,verified=false,models=[],manualSol=false,jobs,connectionSetup,onOnlineOpen}:{profile:string;revision?:RadioWord[];verified?:boolean;models?:string[];manualSol?:boolean;connectionSetup?:ReactNode;onOnlineOpen?:()=>void;jobs?:RadioJobPort}){
 const [prefs,setPrefs]=useState<RadioPrefs>(()=>{try{return readRadioPrefs(localStorage.getItem(radioPrefsKey(profile)))}catch{return readRadioPrefs(null)}})
 const [topic,setTopic]=useState<RadioTopic>(()=>prefs.topics[0]??'football')
 const [saved,setSaved]=useState(()=>{try{return readRadioQueue(localStorage.getItem(radioQueueKey(profile)))}catch{return readRadioQueue(null)}})
 const cards=saved.cards
 const savedRef=useRef(saved);savedRef.current=saved
 const [index,setIndex]=useState(0),idx=useRef(0)
 const [slow,setSlow]=useState(false),[english,setEnglish]=useState(true)
 const [playing,setPlaying]=useState(false),playingRef=useRef(false)
 const [status,setStatus]=useState(saved.cards.length?'Saved real stories are ready to play.':'No sourced stories yet. Choose a topic to add real stories.')
 const [setupOpen,setSetupOpen]=useState(false)
 const [audioError,setAudioError]=useState(false),[spoken,setSpoken]=useState(0)
 const [protectedCredits,setProtectedCredits]=useState(false)
 const [busy,setBusy]=useState(false),busyRef=useRef(false)
 const [jobId,setJobId]=useState<string|undefined>(),[jobPhase,setJobPhase]=useState<RadioJobStatus['phase']>('idle')
 const starting=useRef(false),polling=useRef(false),failedSave=useRef<string|undefined>(undefined),jobsRef=useRef(jobs);jobsRef.current=jobs
 const [showAnswer,setShowAnswer]=useState(false)
 const [usage,setUsage]=useState<TokenUsage|undefined>(),[requests,setRequests]=useState(0)
 const [blocked,setBlocked]=useState(false)
 const player=useRef(new RadioPlayback()).current,serial=useRef(0),active=useRef(true)
 const mic=useLocalMandarinSpeech()
 const testAbort=useRef<AbortController|null>(null)
 const present=cards[index]
 const eligible=radioModelEligible({verified,models,manualSol})&&protectedCredits&&!!jobs
 function progress(i:number){idx.current=i;setIndex(i);setShowAnswer(false)}
 function updatePrefs(next:RadioPrefs){
  setPrefs(next)
  try{saveRadioPrefs(localStorage,profile,next)}catch{setStatus('Could not save your radio settings. They are available in this session only.')}
 }
 function stop(reason='Paused. Resume to replay the current story.'){
  serial.current++;player.stop();testAbort.current?.abort();testAbort.current=null;playingRef.current=false;setPlaying(false)
  if(active.current)setStatus(reason)
 }
 useEffect(()=>{
  active.current=true
  const hidden=()=>{if(document.hidden){if(playingRef.current)stop('Audio paused when app left the foreground.');void mic.cancel()}}
  document.addEventListener('visibilitychange',hidden)
  return()=>{active.current=false;serial.current++;player.stop();testAbort.current?.abort();void mic.cancel();void stopTutorVoice();document.removeEventListener('visibilitychange',hidden)}
 },[])
 useEffect(()=>{setProtectedCredits(false);setBlocked(false)},[verified,models.join('|'),manualSol])
 function toggle(t:RadioTopic){
  updatePrefs({...prefs,topics:prefs.topics.includes(t)?prefs.topics.filter(x=>x!==t):[...prefs.topics,t]})
 }
 async function start(at=idx.current,settings={slow,english,continuous:true},playlist=cards){
  if(!active.current||busyRef.current||playlist[at]?.kind!=='searched'||!playlist[at]?.citation||document.hidden)return
  const ticket=++serial.current
  player.stop();playingRef.current=true;setPlaying(true);setAudioError(false);setSpoken(0);setStatus('Starting local voice. The first story may take a few seconds…')
  let completed=0,skippedEnglish=false
  const update=(message:string)=>{if(active.current&&ticket===serial.current)setStatus(message)}
  try{
   const speak=createRadioSpeaker({
    android:Capacitor.getPlatform()==='android',
    hasKokoro:kokoroAvailable,
    checkKokoro:async()=> (await checkKokoro()).available,
    checkDeviceChinese:checkTutorVoice,
    checkEnglish:checkEnglishHelp,
    kokoro:(text,signal,slower)=>speakKokoro(text,3,signal,slower),
    deviceChinese:speakTutorText,
    english:speakEnglishHelp,
    browser:speakLine,
    report:update,
    englishSkipped:()=>{skippedEnglish=true},
    segmentDone:()=>{completed++;if(active.current&&ticket===serial.current)setSpoken(completed)}
   })
   await player.play(playlist,at,settings,speak,i=>{if(active.current&&ticket===serial.current)progress(i)})
   if(active.current&&ticket===serial.current)setStatus(completed?('Finished '+completed+' audio segments.'+(skippedEnglish?' English audio was unavailable; Mandarin continued.':'')+' If you heard nothing, check media volume or Bluetooth.'):'No audio played. Try the voice test.')
  }catch(e){if(active.current&&ticket===serial.current){setAudioError(true);setStatus((e instanceof Error?e.message:'Local audio could not complete.')+' Check media volume / Bluetooth; use Test Mandarin voice below.')}}
  finally{if(active.current&&ticket===serial.current){playingRef.current=false;setPlaying(false)}}
 }
 function playSaved(){if(cards.length)void start(idx.current)}
 async function testVoice(){
  if(playingRef.current||busyRef.current||mic.phase!=='idle')return
  const control=new AbortController();testAbort.current=control
  playingRef.current=true;setPlaying(true);setStatus('Sound check only · speaking 你好. No story added.')
  try{
   const speak=createRadioSpeaker({android:Capacitor.getPlatform()==='android',hasKokoro:kokoroAvailable,checkKokoro:async()=> (await checkKokoro()).available,checkDeviceChinese:checkTutorVoice,checkEnglish:checkEnglishHelp,kokoro:(text,signal,slower)=>speakKokoro(text,3,signal,slower),deviceChinese:speakTutorText,english:speakEnglishHelp,browser:speakLine,report:setStatus,englishSkipped:()=>{},segmentDone:()=>{}})
   await speak({language:'zh',text:'你好！',slow:false},control.signal)
   if(!control.signal.aborted&&active.current)setStatus('Sound check completed by player. Check media volume if silent.')
  }catch{if(!control.signal.aborted&&active.current)setStatus('Sound check failed. Check local voice and media output.')}
  finally{if(testAbort.current===control){testAbort.current=null;playingRef.current=false;setPlaying(false)}}
 }
 function step(delta:number){
  const next=idx.current+delta
  if(next<0||next>=cards.length){stop('No more stories in that direction.');return}
  const resume=playingRef.current;progress(next);if(resume)void start(next)
 }
 function changeSpeed(){
  const next=!slow;setSlow(next);if(playingRef.current)void start(idx.current,{slow:next,english,continuous:true})
 }
 function changeEnglish(){
  const next=!english;setEnglish(next);if(playingRef.current)void start(idx.current,{slow,english:next,continuous:true})
 }
 async function voiceCommand(){
  if(playingRef.current||busyRef.current||!mic.available||mic.phase!=='idle')return
  const ticket=serial.current
  setStatus('Listening for next, previous, repeat, slower, play or stop. Commands are local and for stationary use only.')
  let heard='',failure=''
  await mic.start(v=>{heard=v},e=>{failure=e})
  if(!active.current||ticket!==serial.current||document.hidden)return
  if(failure){setStatus(failure);return}
  const command=heard.toLowerCase().replace(/[\p{P}\s]/gu,'')
  if(['next','nextstory','下一条','下一个','下一篇'].includes(command)){const next=idx.current+1;if(cards[next]){progress(next);void start(next)}else setStatus('No next story is available.')}
  else if(['previous','previousstory','上一条','上一个','上一篇'].includes(command)){const next=idx.current-1;if(cards[next]){progress(next);void start(next)}else setStatus('No previous story is available.')}
  else if(['repeat','replay','再听一遍','再说一遍','重复'].includes(command)){void start(idx.current,{slow,english,continuous:false})}
  else if(['slower','slow','慢一点','慢点'].includes(command)){setSlow(true);void start(idx.current,{slow:true,english,continuous:false})}
  else if(['play','continue','start','继续','开始','播放'].includes(command)){void start()}
  else if(['stop','pause','停止','暂停'].includes(command))stop('Stopped.')
  else setStatus('Command not recognised. Use the controls while stationary.')
 }
 async function pollRadio(){
  const port=jobsRef.current
  if(!port||!active.current||document.hidden||polling.current||starting.current)return
  polling.current=true
  try{
   const job=await port.status()
   if(!active.current)return
   setJobPhase(job.phase);setJobId(job.id)
   if(job.phase==='idle'){busyRef.current=false;setBusy(false);return}
   if(job.phase==='other'){busyRef.current=true;setBusy(true);setStatus('A bulletin belongs to another learner. Switch to that learner to collect it.');return}
   if(job.phase==='running'){busyRef.current=true;setBusy(true);setStatus('Generating your requested sourced bulletin. You can switch apps or lock your phone.');return}
   if(!job.id)return
   if(job.phase==='failed'){
    busyRef.current=false;setBusy(false)
    const f=tutorFailure({code:job.code});setBlocked(f.blocked);setStatus('No stories added. Existing stories unchanged. '+f.message)
    await port.ack(job.id);setJobId(undefined);setJobPhase('idle');return
   }
   if(job.phase==='completed'){
    busyRef.current=false;setBusy(false)
    if(failedSave.current===job.id)return
    let next
    try{next=mergeRadioJob(savedRef.current,job)}
    catch(e){
     if(e instanceof Error&&e.message.includes('full')){failedSave.current=job.id;setStatus('A completed bulletin is saved safely. Delete a selected old story then tap Collect saved bulletin.');return}
     setStatus('No valid sourced stories returned. Existing stories unchanged.');await port.ack(job.id);return
    }
    const prior=savedRef.current
    try{saveSourceQueue(localStorage,profile,next)}
    catch{failedSave.current=job.id;setStatus('Bulletin ready but local queue save failed. Tap Collect saved bulletin to retry saving (no AI request).');return}
    savedRef.current=next;setSaved(next)
    const previousId=prior.cards[idx.current]?.id,nextIndex=next.cards.findIndex(c=>c.id===previousId)
    progress(nextIndex>=0?nextIndex:0)
    const usage=job.reply?.usage as TokenUsage|undefined
    if(usage&&Number.isSafeInteger(usage.inputTokens)&&Number.isSafeInteger(usage.outputTokens)&&Number.isSafeInteger(usage.totalTokens)&&usage.totalTokens===usage.inputTokens+usage.outputTokens)setUsage(usage)
    setStatus((next.cards.length-prior.cards.length)+' new sourced stories added. '+next.cards.length+' saved. Tap a title or Play.')
    try{await port.ack(job.id);setJobId(undefined);setJobPhase('idle')}catch{failedSave.current=job.id;setStatus('Stories saved. Tap Collect saved bulletin to finish acknowledgement (no AI request).')}
   }
  }catch{if(active.current)setStatus('Could not read the background bulletin status. Existing stories unchanged.')}
  finally{polling.current=false}
 }
 useEffect(()=>{
  if(!jobs)return
  const resume=()=>{if(!document.hidden)void pollRadio()}
  const timer=window.setInterval(resume,1200)
  document.addEventListener('visibilitychange',resume);resume()
  return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',resume)}
 },[profile,!!jobs])
 async function generate(selected:RadioTopic|'mix'){
  if(selected!=='mix')setTopic(selected)
  if(!eligible){setSetupOpen(true);onOnlineOpen?.();setStatus('Connect your account and confirm allowance. Then tap Generate again. No search sent.');return}
  if(!jobs||busyRef.current||starting.current||blocked||playingRef.current||mic.phase!=='idle'||document.hidden||jobPhase!=='idle')return
  if(savedRef.current.cards.length>=RADIO_QUEUE_MAX){setStatus('Saved Radio is full. Delete selected stories before adding more.');return}
  if(selected==='custom'&&!prefs.custom.trim()){setStatus('Enter a custom topic in settings first.');return}
  starting.current=true;busyRef.current=true;setBusy(true);setStatus('Starting your requested bulletin…');setUsage(undefined)
  try{
   const request=prepareSearchRadio({verified,models,manualSol,creditsProtected:protectedCredits,consent:true},{topic:selected,topics:selected==='mix'?prefs.topics.filter(t=>t!=='custom'||!!prefs.custom.trim()):undefined,level:prefs.level,custom:prefs.custom,roster:prefs.roster})
   const result=await jobs.start(JSON.stringify(request));setJobId(result.id);setJobPhase('running');setRequests(n=>n+1)
   setStatus('Generating in background. You can switch apps or lock your phone; return to collect the saved stories.')
  }catch(e){setStatus('Could not start background Radio. No automatic retry. '+tutorFailure(e).message);busyRef.current=false;setBusy(false)}
  finally{starting.current=false;void pollRadio()}
 }
 async function cancelGeneration(){
  if(!jobs||!jobId||jobPhase!=='running')return
  try{await jobs.cancel(jobId);setStatus('Cancellation requested. Usage already consumed may still count.');await pollRadio()}
  catch{setStatus('Could not cancel; use the Android notification or return to check status.')}
 }
 function removeStory(id:string){
  if(playingRef.current||busyRef.current)return
  const next={version:1 as const,cards:saved.cards.filter(c=>c.id!==id)}
  try{localStorage.setItem(radioQueueKey(profile),JSON.stringify(next));savedRef.current=next;setSaved(next);if(cards.some(c=>c.id===id)){progress(Math.max(0,Math.min(idx.current,next.cards.length-1)))}setStatus('Selected saved story deleted.')}
  catch{setStatus('Could not delete the story; queue unchanged.')}
 }
 const locked=playing||busy||mic.phase!=='idle'
 return <section className="lab-radio radio-source-only">
 <div className="lab-card lab-radio-hero"><small className="lab-kicker">SOURCE ONLY · RADIO V2.3 · BACKGROUND BULLETIN</small><h2>Mandarin Radio</h2>
 <p><strong>{cards.length} saved real {cards.length===1?'story':'stories'}</strong> · {prefs.level}</p>
 <button className="lab-primary" disabled={locked||blocked||jobPhase!=='idle'} onClick={()=>void generate('mix')}>{busy?'Searching actual sources…':'＋ Generate my radio'}</button>
 {jobPhase==='running'&&<button onClick={()=>void cancelGeneration()}>Cancel generation</button>}
 {jobPhase==='completed'&&<button onClick={()=>{failedSave.current=undefined;void pollRadio()}}>Collect saved bulletin</button>}
 <small>{prefs.topics.length?'Mix of your saved interests':'General news mix · Irish, world and Premier League'}</small>
 <details><summary>Or search one topic</summary><div className="radio-topic-chips">{radioTopics.map(([id,label])=><button key={id} disabled={locked||blocked||jobPhase!=='idle'} aria-pressed={topic===id} onClick={()=>void generate(id)}>{id==='football'?'Premier League':id==='world'?'World News':id==='irish'?'Irish News':id==='local'?'Limerick':id==='painting'?'40K Painting':id==='armies'?'40K Armies':label}</button>)}</div></details>
 <small>Each Generate or topic tap searches once using your plan allowance. No imaginary stories.</small>
 <div className="lab-radio-now" role="status">{status}</div>
 {!cards.length&&<p>No sourced stories yet. Generate my radio or tap a topic. Saved stories can be replayed offline.</p>}
 </div>
 {present?.kind==='searched'&&present.citation&&<section className="lab-card radio-current"><small className="lab-kicker">{playing?'LISTENING':'CURRENT STORY'} · {index+1} OF {cards.length}</small><h2>{present.title}</h2>
 <p className="radio-source-link"><a href={present.citation.url} target="_blank" rel="noopener noreferrer">{present.citation.title}</a> · {present.reportedDate??'Date not stated'} · AI summary</p>
 <div className="lab-radio-controls"><button disabled={busy||mic.phase!=='idle'||index===0} onClick={()=>step(-1)}>‹ Previous</button><button className="lab-primary" disabled={busy||mic.phase!=='idle'} onClick={()=>playing?stop():playSaved()}>{playing?'Pause':'▶ Play'}</button><button disabled={busy||mic.phase!=='idle'||index+1>=cards.length} onClick={()=>step(1)}>Next ›</button><button disabled={busy||mic.phase!=='idle'} onClick={()=>void start(index,{slow,english,continuous:false})}>Repeat</button><button disabled={busy||mic.phase!=='idle'} aria-pressed={slow} onClick={changeSpeed}>{slow?'Slow ✓':'Slower'}</button><button disabled={busy||mic.phase!=='idle'} aria-pressed={english} onClick={changeEnglish}>{english?'English ✓':'Chinese only'}</button><button disabled={busy} onClick={()=>{stop('Stopped.');void mic.cancel()}}>Stop</button></div>
 <details><summary>Read Chinese, pinyin and English</summary><p className="lab-hanzi" lang="zh-Hans">{present.hanzi}</p><p className="lab-pinyin" lang="zh-Latn-pinyin">{present.pinyin}</p><p>{present.english}</p>
 {present.words.map((w,i)=><p key={i}><strong lang="zh-Hans">{w.hanzi}</strong> · {w.pinyin} · {w.english}</p>)}
 {!!present.question&&<><p>{present.question}</p><button disabled={playing} onClick={()=>setShowAnswer(v=>!v)}>{showAnswer?'Hide answer':'Reveal answer'}</button>{showAnswer&&<p>{present.answer}</p>}</>}
 </details></section>}
 {cards.length>0&&<section className="lab-card"><h3>Saved stories · {cards.length}</h3><div className="radio-queue">{cards.map((c,i)=>c.kind==='searched'&&c.citation&&<div className="radio-queue-row" key={c.id}><button disabled={busy||mic.phase!=='idle'} aria-current={index===i} onClick={()=>{progress(i);void start(i)}}><strong>{i+1}. {c.title}</strong><small>{c.reportedDate??'Date not stated'} · Sourced</small></button><button disabled={locked} onClick={()=>removeStory(c.id)} aria-label={'Delete '+c.title}>Delete</button></div>)}</div></section>}
 <section className="lab-card"><details open={setupOpen} onToggle={e=>{setSetupOpen(e.currentTarget.open);if(e.currentTarget.open)onOnlineOpen?.()}}><summary>Account & preferences</summary>{connectionSetup}
 {!radioModelEligible({verified,models,manualSol})?<p>Connect once and choose an eligible model. Tap a topic again after setup.</p>:<>
 {models[0]==='gpt-6.2-sol'&&<small>Sol Low uses shared plan allowance.</small>}
 <p>Confirm only after checking ChatGPT Settings → Usage: this app's limit is below 100% and app credit use is off.</p><button disabled={locked||protectedCredits} onClick={()=>{setProtectedCredits(true);setSetupOpen(false);setStatus('Account allowance confirmed. Tap Generate my radio to search real stories.')}}>{protectedCredits?'Account allowance confirmed ✓':'Confirm account allowance'}</button>
 </>}
 <label>Language level <select value={prefs.level} disabled={locked} onChange={e=>updatePrefs({...prefs,level:e.target.value as RadioPrefs['level']})}>{['Beginner','Elementary','Intermediate','Advanced'].map(x=><option key={x}>{x}</option>)}</select></label>
 <div className="radio-topic-chips">{radioTopics.map(([id,label])=><button key={id} aria-pressed={prefs.topics.includes(id)} disabled={locked} onClick={()=>toggle(id)}>{label}</button>)}</div>
 <label>Custom topic <input maxLength={160} value={prefs.custom} disabled={locked} onChange={e=>updatePrefs({...prefs,custom:e.target.value})}/></label>
 <label>Owned miniature model names (optional) <textarea maxLength={300} value={prefs.roster} disabled={locked} onChange={e=>updatePrefs({...prefs,roster:e.target.value})}/></label>
 <small>Requests initiated this session: {requests}. {usage?'Last response tokens: '+usage.totalTokens+'.':'No verified token count.'} Hosted search may consume plan allowance.</small></details>
 <details><summary>Sound and voice controls</summary><button disabled={locked} onClick={testVoice}>Sound check · Test Mandarin voice</button>
 {mic.available&&cards.length>0&&<div><button disabled={locked||playing} onClick={()=>void voiceCommand()}>Voice command · parked only</button>{mic.phase!=='idle'&&<button onClick={()=>void mic.cancel()}>Cancel microphone</button>}</div>}
 <p>Set up while stationary. Check media volume and Bluetooth if silent. Generation can continue in background after starting; audio and microphone pause when hidden. Android may interrupt a bulletin if the app is force-stopped or the device restricts background work. Do not interact with the phone while driving.</p><small>Audio segments completed: {spoken}; this cannot confirm audible output.</small></details>
 {audioError&&<p role="alert">Voice failed. Open Sound and voice controls.</p>}
 </section>
 </section>
}
