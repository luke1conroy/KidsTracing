import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Capacitor} from '@capacitor/core'
import {radioTopics,type RadioTopic,type RadioCard,type RadioWord,type RadioPrefs,type RadioCitation,type RadioSegment,radioModelEligible,radioPrefsKey,readRadioPrefs,saveRadioPrefs,pickRadioTopic,offlineRadio,searchRadioPlaylist,readRadioQueue,radioQueueKey,appendRadioQueue,RADIO_QUEUE_MAX,markMission,RadioPlayback} from './mandarin-radio'
import {kokoroAvailable,checkKokoro,speakKokoro} from './mandarin-kokoro'
import {checkTutorVoice,checkEnglishHelp,speakTutorText,speakEnglishHelp,stopTutorVoice} from './mandarin-tutor-audio'
import {speakLine} from './mandarin-voice'
import {createRadioSpeaker} from './mandarin-radio-audio.ts'
import {tutorFailure} from './mandarin-instant-session'
import {useLocalMandarinSpeech} from './mandarin-local-speech'
import {type TokenUsage} from './mandarin-lesson-checkpoint'

export function MandarinRadio({profile,revision=[],verified=false,models=[],manualSol=false,send,connectionSetup,onOnlineOpen}:{profile:string;revision?:RadioWord[];verified?:boolean;models?:string[];manualSol?:boolean;connectionSetup?:ReactNode;onOnlineOpen?:()=>void;send?:(request:string)=>Promise<{text:string;usage?:TokenUsage;citations?:RadioCitation[]}>}){
 const [prefs,setPrefs]=useState<RadioPrefs>(()=>{try{return readRadioPrefs(localStorage.getItem(radioPrefsKey(profile)))}catch{return readRadioPrefs(null)}})
 const [topic,setTopic]=useState<RadioTopic>(()=>prefs.topics[0]??'life')
 const [saved,setSaved]=useState(()=>{try{return readRadioQueue(localStorage.getItem(radioQueueKey(profile)))}catch{return readRadioQueue(null)}})
 const [cards,setCards]=useState<RadioCard[]>(()=>saved.cards.length?saved.cards:offlineRadio(topic,revision))
 const [index,setIndex]=useState(0),idx=useRef(0)
 const [slow,setSlow]=useState(false),[english,setEnglish]=useState(true)
 const [playing,setPlaying]=useState(false),playingRef=useRef(false)
 const [status,setStatus]=useState('Ready to listen. No account or setup required.')
 const [audioError,setAudioError]=useState(false),[spoken,setSpoken]=useState(0)
 const [protectedCredits,setProtectedCredits]=useState(false)
 const [busy,setBusy]=useState(false),busyRef=useRef(false)
 const [showAnswer,setShowAnswer]=useState(false)
 const [usage,setUsage]=useState<TokenUsage|undefined>(),[requests,setRequests]=useState(0)
 const [blocked,setBlocked]=useState(false)
 const player=useRef(new RadioPlayback()).current,serial=useRef(0),active=useRef(true)
 const mic=useLocalMandarinSpeech()
 const present=cards[index]
 function progress(i:number){idx.current=i;setIndex(i);setShowAnswer(false)}
 function updatePrefs(next:RadioPrefs){
  setPrefs(next)
  try{saveRadioPrefs(localStorage,profile,next)}catch{setStatus('Could not save your radio settings. They are available in this session only.')}
 }
 function stop(reason='Paused. Resume to replay the current story.'){
  serial.current++;player.stop();playingRef.current=false;setPlaying(false)
  if(active.current)setStatus(reason)
 }
 useEffect(()=>{
  active.current=true
  const hidden=()=>{if(document.hidden){stop('Paused when app left the foreground.');void mic.cancel()}}
  document.addEventListener('visibilitychange',hidden)
  return()=>{active.current=false;serial.current++;player.stop();void mic.cancel();void stopTutorVoice();document.removeEventListener('visibilitychange',hidden)}
 },[])
 useEffect(()=>{setProtectedCredits(false);setBlocked(false)},[verified,models.join('|'),manualSol])
 function localPlaylist(next:RadioTopic){
  stop('Local sample loaded. This is language practice, not a news report.');setCards(offlineRadio(next,revision));progress(0)
 }
 function choose(next:RadioTopic){
  setTopic(next);setStatus('Topic selected for next search. Current queue unchanged.')
 }
 function toggle(t:RadioTopic){
  updatePrefs({...prefs,topics:prefs.topics.includes(t)?prefs.topics.filter(x=>x!==t):[...prefs.topics,t]})
 }
 async function start(at=idx.current,settings={slow,english,continuous:true},playlist=cards){
  if(!active.current||busyRef.current||!playlist[at]||document.hidden)return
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
 function playOffline(){
  const local=saved.cards.length?saved.cards:offlineRadio(topic,revision)
  const at=Math.max(0,local.findIndex(c=>c.id===cards[idx.current]?.id))
  setCards(local);progress(at);void start(at,{slow,english,continuous:true},local)
 }
 function testVoice(){
  const sample:RadioCard[]=[{id:'offline-voice-test',title:'Mandarin voice test',kind:'offline',hanzi:'你好！',pinyin:'Nǐ hǎo!',english:'Hello!',words:[],question:'',answer:''}]
  setCards(sample);progress(0);setTopic('life')
  void start(0,{slow:false,english:false,continuous:false},sample)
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
 async function generate(){
  if(!radioModelEligible({verified,models,manualSol})||!send||!protectedCredits||busyRef.current||blocked||playingRef.current||mic.phase!=='idle')return
  if(saved.cards.length>=RADIO_QUEUE_MAX){setStatus('Saved Radio is full. Delete selected stories before adding more.');return}
  if(topic==='custom'&&!prefs.custom.trim()){setStatus('Enter a custom topic in settings first.');return}
  busyRef.current=true;setBusy(true);setStatus('Searching actual sources for '+radioTopics.find(([id])=>id===topic)?.[1]+'…');setUsage(undefined)
  const ticket=++serial.current
  try{
   const result=await searchRadioPlaylist({verified,models,manualSol,creditsProtected:protectedCredits,consent:true},{topic,level:prefs.level,custom:topic==='custom'?prefs.custom:undefined,roster:topic==='armies'?prefs.roster:undefined},async body=>{setRequests(n=>n+1);return send(body)})
   if(active.current&&ticket===serial.current&&!document.hidden){
    const next=appendRadioQueue(saved,result.cards)
    localStorage.setItem(radioQueueKey(profile),JSON.stringify(next));setSaved(next)
    const previousId=cards[idx.current]?.id
    const nextIndex=next.cards.findIndex(c=>c.id===previousId)
    setCards(next.cards);progress(nextIndex>=0?nextIndex:0)
    const u=result.usage as TokenUsage|undefined
    if(u&&Number.isSafeInteger(u.inputTokens)&&Number.isSafeInteger(u.outputTokens)&&Number.isSafeInteger(u.totalTokens)&&u.inputTokens>=0&&u.outputTokens>=0&&u.totalTokens===u.inputTokens+u.outputTokens)setUsage(u)
    setStatus((next.cards.length-saved.cards.length)+' new sourced stories added. '+next.cards.length+' saved. Press Play Radio to listen.')
   }
  }catch(e){if(active.current&&ticket===serial.current){const f=tutorFailure(e);setStatus('No stories added. Existing stories are unchanged. '+(e instanceof Error&&e.message&&!('code' in e)?e.message:f.message));setBlocked(f.blocked)}}
  finally{busyRef.current=false;if(active.current)setBusy(false)}
 }
 function removeStory(id:string){
  if(playingRef.current||busyRef.current)return
  const next={version:1 as const,cards:saved.cards.filter(c=>c.id!==id)}
  try{localStorage.setItem(radioQueueKey(profile),JSON.stringify(next));setSaved(next);if(cards.some(c=>c.id===id)){setCards(next.cards.length?next.cards:offlineRadio(topic,revision));progress(Math.max(0,Math.min(idx.current,next.cards.length-1)))}setStatus('Selected saved story deleted.')}
  catch{setStatus('Could not delete the story; queue unchanged.')}
 }
 const locked=playing||busy||mic.phase!=='idle'
 return <section className="lab-radio">
 <div className="lab-card lab-radio-hero"><small className="lab-kicker">LISTEN AT YOUR PACE · SOURCE RADIO V1 · SEARCH + SAVED QUEUE</small><h2>Mandarin Radio</h2><p>Listen to saved sourced stories or offline practice. No account needed for playback. Set up while stationary; do not interact with the phone while driving.</p>
 <button className="lab-primary" disabled={busy||mic.phase!=='idle'} onClick={()=>playing?stop():playOffline()}>{playing?'⏸ Pause radio':'▶ Play Radio'}</button>
 <button disabled={locked} onClick={testVoice}>Sound check · Test Mandarin voice</button>
 <p><strong>{saved.cards.length} saved stories</strong> · {radioTopics.find(([id])=>id===topic)?.[1]} · {prefs.level}</p>
 {radioModelEligible({verified,models,manualSol})&&protectedCredits&&<><button className="lab-primary" disabled={locked||blocked} onClick={()=>void generate()}>Add new stories</button><small>Uses your plan allowance.</small></>}
 <p><small>Audio segments completed by the player: {spoken}. This cannot confirm phone sound output.</small></p>
 <div className="lab-radio-now" role="status">{status}</div>
 {audioError&&<p role="alert">Voice could not play. Try the local Mandarin test below.</p>}
 <details open={audioError||undefined}><summary>Can’t hear anything?</summary><p>Turn up media volume, check Bluetooth/headphone output, keep the app in the foreground. This test needs no account and speaks Mandarin only.</p><p>Use Sound check above to hear 你好.</p></details>
 </div>
 <section className="lab-card"><h3>{playing?'Listening':'Current story'} · {index+1} of {cards.length}</h3>
 {present&&<><span className="lab-radio-tag">{present.kind==='searched'?'Search-cited story · AI summary':present.kind==='source'?'Learner-supplied source · unverified':present.kind==='hobby'?'AI-generated hypothetical practice':'Offline practice · not current news'}</span><h2>{present.title}</h2>
 {present.citation&&<p><strong>Source:</strong> <a href={present.citation.url} target="_blank" rel="noopener noreferrer">{present.citation.title}</a><br/>Reported date: {present.reportedDate??'not stated'}. AI summary; check source for details.</p>}
 {present.source&&<p><strong>Date:</strong> {present.source.date}. <strong>Reference supplied by learner:</strong> {present.source.url}<br/>Not verified or fetched by this app. AI wording may be inaccurate.</p>}
 <p className="lab-pinyin" lang="zh-Latn-pinyin">{present.pinyin}</p><p className="lab-hanzi" lang="zh-Hans">{present.hanzi}</p><p>{present.english}</p>
 <div className="lab-radio-controls"><button disabled={busy||mic.phase!=='idle'||index===0} onClick={()=>step(-1)}>‹ Previous</button><button className="lab-primary" disabled={busy||mic.phase!=='idle'} onClick={()=>playing?stop():void start()}>{playing?'Pause':'▶ Play'}</button><button disabled={busy||mic.phase!=='idle'||index+1>=cards.length} onClick={()=>step(1)}>Next ›</button><button disabled={busy||mic.phase!=='idle'} onClick={()=>void start(index,{slow,english,continuous:false})}>Repeat story</button><button disabled={busy||mic.phase!=='idle'} aria-pressed={slow} onClick={changeSpeed}>{slow?'Slow ✓':'Slower'}</button><button disabled={busy} onClick={()=>{stop('Stopped.');void mic.cancel()}}>Stop</button></div>
 <label><input type="checkbox" checked={english} disabled={busy||mic.phase!=='idle'} onChange={changeEnglish}/> Spoken English meanings</label>
 {mic.available&&<div><button disabled={locked||playing} onClick={()=>void voiceCommand()}>Voice command · parked only</button><small> Local commands work between stories while paused. Continuous listening is not enabled. </small>{mic.phase!=='idle'&&<button onClick={()=>void mic.cancel()}>Cancel microphone</button>}</div>}
 <details><summary>Key words and optional comprehension (stationary)</summary>{present.words.map((w,i)=><div className="lab-skill" key={i}><strong lang="zh-Hans">{w.hanzi}</strong> · {w.pinyin} · {w.english}</div>)}
 {!!present.question&&<><p>{present.question}</p><button disabled={playing} onClick={()=>setShowAnswer(v=>!v)}>{showAnswer?'Hide answer':'Reveal answer'}</button>{showAnswer&&<p>{present.answer}</p>}</>}
 {present.mission&&<div><h4>Real-life mission</h4><p>{present.mission}</p><button disabled={locked||prefs.completed.includes(present.id)} onClick={()=>updatePrefs(markMission(prefs,present.id))}>{prefs.completed.includes(present.id)?'Practised ✓':'Mark practised'}</button><p><small>Self-rated practice, not a proficiency score.</small></p></div>}
 </details></>}
 <p><small>Audio uses local Kokoro or an installed offline voice. Screen-lock/background playback depends on your phone; this preview pauses when hidden.</small></p>
 </section>
 <section className="lab-card"><details><summary>Choose topics and interests</summary><label>Story topic <select value={topic} disabled={locked} onChange={e=>choose(e.target.value as RadioTopic)}>{radioTopics.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 <div className="lab-actions"><button disabled={locked} onClick={()=>localPlaylist(topic)}>Offline practice samples</button><button disabled={locked} onClick={()=>choose(pickRadioTopic(prefs))}>Surprise me from interests</button></div>
 <details><summary>My local interests and settings</summary><p>Only selections made by this learner are saved. No profile name, other learners or personal history are sent to ChatGPT.</p><div className="lab-radio-topics">{radioTopics.map(([id,label])=><label key={id}><input type="checkbox" disabled={locked} checked={prefs.topics.includes(id)} onChange={()=>toggle(id)}/> {label}</label>)}</div>
 <label>Language level <select value={prefs.level} disabled={locked} onChange={e=>updatePrefs({...prefs,level:e.target.value as RadioPrefs['level']})}>{['Beginner','Elementary','Intermediate','Advanced'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Custom topic (optional, no private details) <input maxLength={160} value={prefs.custom} disabled={locked} onChange={e=>updatePrefs({...prefs,custom:e.target.value})}/></label>
 <label>Owned miniature model names (optional) <textarea maxLength={300} value={prefs.roster} disabled={locked} onChange={e=>updatePrefs({...prefs,roster:e.target.value})}/></label><p><small>Only the selected custom topic or model list (for army ideas) is sent when you explicitly prepare a playlist. Army ideas are suggestions, not a legality or points check.</small></p>
 </details></details>
 </section>
 <section className="lab-card"><details onToggle={e=>{if(e.currentTarget.open)onOnlineOpen?.()}}><summary>Online setup · source search (optional)</summary><p>Connect once, choose interests/level and confirm credit protection. Each Add new stories press sends one request which may use hosted search and plan allowance. No automatic retries or paid fallback.</p>{connectionSetup}
 {!radioModelEligible({verified,models,manualSol})?<p>Offline Radio is ready now; no sign-in needed. To add real sourced stories, select Instant or explicitly choose eligible Sol Low if offered.</p>:<>
 {models[0]==='gpt-6.2-sol'&&<p>Using GPT-6.2 Sol · Low by your choice. This uses shared plan allowance, not unlimited Instant.</p>}
 <p>Confirm only after checking ChatGPT Settings → Usage: this app's limit is below 100% and app credit use is off.</p><button disabled={locked||protectedCredits} onClick={()=>setProtectedCredits(true)}>{protectedCredits?'Account allowance confirmed ✓':'Confirm account allowance'}</button>
 <p>Pressing Add new stories consents to sending your selected topic, level and optional relevant custom topic/model roster for this request.</p>
 </>}
 <p>Saved stories are local. Delete a selected story only when you choose.</p>
 {saved.cards.map(c=><p key={c.id}>{c.title} <button disabled={locked} onClick={()=>removeStory(c.id)}>Delete</button></p>)}
 <p><small>Requests initiated this session: {requests}. {usage?'Last response tokens: '+usage.totalTokens+'.':'No verified token count for the last request.'} This is not a monetary cost estimate; hosted search may consume plan usage.</small></p></details>
 </section>
 </section>
}
