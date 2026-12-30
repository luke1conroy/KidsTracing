import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Capacitor} from '@capacitor/core'
import {radioTopics,type RadioTopic,type RadioCard,type RadioWord,type RadioPrefs,type NewsSource,type RadioSegment,radioModelEligible,radioPrefsKey,readRadioPrefs,saveRadioPrefs,pickRadioTopic,offlineRadio,validateNewsSource,makeRadioPlaylist,markMission,RadioPlayback} from './mandarin-radio'
import {kokoroAvailable,checkKokoro,speakKokoro} from './mandarin-kokoro'
import {checkTutorVoice,checkEnglishHelp,speakTutorText,speakEnglishHelp,stopTutorVoice} from './mandarin-tutor-audio'
import {speakLine} from './mandarin-voice'
import {createRadioSpeaker} from './mandarin-radio-audio.ts'
import {tutorFailure} from './mandarin-instant-session'
import {useLocalMandarinSpeech} from './mandarin-local-speech'
import {type TokenUsage} from './mandarin-lesson-checkpoint'

export function MandarinRadio({profile,revision=[],verified=false,models=[],manualSol=false,send,connectionSetup,onOnlineOpen}:{profile:string;revision?:RadioWord[];verified?:boolean;models?:string[];manualSol?:boolean;connectionSetup?:ReactNode;onOnlineOpen?:()=>void;send?:(request:string)=>Promise<{text:string;usage?:TokenUsage}>}){
 const [prefs,setPrefs]=useState<RadioPrefs>(()=>{try{return readRadioPrefs(localStorage.getItem(radioPrefsKey(profile)))}catch{return readRadioPrefs(null)}})
 const [topic,setTopic]=useState<RadioTopic>(()=>prefs.topics[0]??'life')
 const [cards,setCards]=useState<RadioCard[]>(()=>offlineRadio(topic,revision))
 const [index,setIndex]=useState(0),idx=useRef(0)
 const [slow,setSlow]=useState(false),[english,setEnglish]=useState(true)
 const [playing,setPlaying]=useState(false),playingRef=useRef(false)
 const [status,setStatus]=useState('Ready to listen. No account or setup required.')
 const [audioError,setAudioError]=useState(false),[spoken,setSpoken]=useState(0)
 const [consent,setConsent]=useState(false),[protectedCredits,setProtectedCredits]=useState(false)
 const [busy,setBusy]=useState(false),busyRef=useRef(false)
 const [showAnswer,setShowAnswer]=useState(false)
 const [news,setNews]=useState(false)
 const [sourceDate,setSourceDate]=useState(''),[sourceUrl,setSourceUrl]=useState(''),[sourceFacts,setSourceFacts]=useState('')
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
 useEffect(()=>{setConsent(false);setProtectedCredits(false);setBlocked(false)},[verified,models.join('|'),manualSol])
 function localPlaylist(next:RadioTopic){
  stop('Local sample loaded. This is language practice, not a news report.');setCards(offlineRadio(next,revision));progress(0)
 }
 function choose(next:RadioTopic){
  setTopic(next);setConsent(false);setNews(false);localPlaylist(next)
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
  const local=offlineRadio(topic,revision)
  setCards(local);progress(0);void start(0,{slow,english,continuous:true},local)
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
  if(!radioModelEligible({verified,models,manualSol})||!send||!consent||!protectedCredits||busyRef.current||blocked||playingRef.current||mic.phase!=='idle')return
  let source:NewsSource|undefined
  try{if(news)source=validateNewsSource({date:sourceDate,url:sourceUrl,facts:sourceFacts})}
  catch(e){setStatus((e as Error).message);return}
  if(!news&&(topic==='irish'||topic==='world')){setStatus('For a real news story, enter a dated source and your own short factual summary.');return}
  if(topic==='custom'&&!prefs.custom.trim()){setStatus('Enter a custom topic first.');return}
  busyRef.current=true;setBusy(true);setStatus('Preparing your playlist using one eligible text request…');setUsage(undefined)
  const ticket=++serial.current
  try{
   const result=await makeRadioPlaylist({verified,models,manualSol,creditsProtected:protectedCredits,consent},{topic,level:prefs.level,custom:topic==='custom'?prefs.custom:undefined,roster:topic==='armies'?prefs.roster:undefined,source},async body=>{setRequests(n=>n+1);return send(body)})
   if(active.current&&ticket===serial.current&&!document.hidden){
    setCards(result.cards);progress(0)
    const u=result.usage as TokenUsage|undefined
    if(u&&Number.isSafeInteger(u.inputTokens)&&Number.isSafeInteger(u.outputTokens)&&Number.isSafeInteger(u.totalTokens)&&u.inputTokens>=0&&u.outputTokens>=0&&u.totalTokens===u.inputTokens+u.outputTokens)setUsage(u)
    setStatus('Playlist prepared. Play, skip or replay locally without further text requests.')
   }
  }catch(e){
   if(active.current&&ticket===serial.current){const f=tutorFailure(e);setStatus(f.message);setBlocked(f.blocked)}
  }finally{busyRef.current=false;if(active.current){setBusy(false);setConsent(false)}}
 }
 const locked=playing||busy||mic.phase!=='idle'
 return <section className="lab-radio">
 <div className="lab-card lab-radio-hero"><small className="lab-kicker">LISTEN AT YOUR PACE · SIMPLE PLAYER PREVIEW</small><h2>Mandarin Radio</h2><p>Listen now. No account needed for offline stories. Set up while stationary; do not interact with the phone while driving.</p>
 <button className="lab-primary" disabled={busy||mic.phase!=='idle'} onClick={()=>playing?stop():playOffline()}>{playing?'⏸ Pause radio':'▶ Play offline story'}</button>
 <button disabled={locked} onClick={testVoice}>Sound check · Test Mandarin voice</button>
 <p><small>Audio segments completed by the player: {spoken}. This cannot confirm phone sound output.</small></p>
 <div className="lab-radio-now" role="status">{status}</div>
 {audioError&&<p role="alert">Voice could not play. Try the local Mandarin test below.</p>}
 <details open={audioError||undefined}><summary>Can’t hear anything?</summary><p>Turn up media volume, check Bluetooth/headphone output, keep the app in the foreground. This test needs no account and speaks Mandarin only.</p><p>Use Sound check above to hear 你好.</p></details>
 </div>
 <section className="lab-card"><h3>{playing?'Listening':'Current story'} · {index+1} of {cards.length}</h3>
 {present&&<><span className="lab-radio-tag">{present.kind==='source'?'Learner-supplied source · unverified':present.kind==='hobby'?'AI-generated hypothetical practice':'Offline practice · not current news'}</span><h2>{present.title}</h2>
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
 <div className="lab-actions"><button disabled={locked} onClick={()=>localPlaylist(topic)}>Load offline sample</button><button disabled={locked} onClick={()=>choose(pickRadioTopic(prefs))}>Surprise me from interests</button></div>
 <details><summary>My local interests and settings</summary><p>Only selections made by this learner are saved. No profile name, other learners or personal history are sent to ChatGPT.</p><div className="lab-radio-topics">{radioTopics.map(([id,label])=><label key={id}><input type="checkbox" disabled={locked} checked={prefs.topics.includes(id)} onChange={()=>toggle(id)}/> {label}</label>)}</div>
 <label>Language level <select value={prefs.level} disabled={locked} onChange={e=>updatePrefs({...prefs,level:e.target.value as RadioPrefs['level']})}>{['Beginner','Elementary','Intermediate','Advanced'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Custom topic (optional, no private details) <input maxLength={160} value={prefs.custom} disabled={locked} onChange={e=>updatePrefs({...prefs,custom:e.target.value})}/></label>
 <label>Owned miniature model names (optional) <textarea maxLength={300} value={prefs.roster} disabled={locked} onChange={e=>updatePrefs({...prefs,roster:e.target.value})}/></label><p><small>Only the selected custom topic or model list (for army ideas) is sent when you explicitly prepare a playlist. These are hypothetical tabletop ideas, not current rules or a legal points list.</small></p>
 </details></details>
 </section>
 <section className="lab-card"><details onToggle={e=>{if(e.currentTarget.open)onOnlineOpen?.()}}><summary>Create new stories with ChatGPT (optional)</summary><p>1. Connect your account and select an eligible model. 2. Choose a topic above. 3. Confirm your app limit and prepare one playlist. No extra inference while listening.</p>{connectionSetup}
 <label><input type="checkbox" checked={news} disabled={locked} onChange={e=>{setNews(e.target.checked);setConsent(false)}}/> Real news or a real match recap from my own dated source</label>
 {news&&<div><p>There is no automatic headline feed in this preview. Paste your own short factual summary from a dated source. No article scraping, automatic browsing or invented news.</p><label>Date <input type="date" disabled={locked} value={sourceDate} onChange={e=>{setSourceDate(e.target.value);setConsent(false)}}/></label><label>Plain HTTPS source link <input type="url" maxLength={300} disabled={locked} value={sourceUrl} onChange={e=>{setSourceUrl(e.target.value);setConsent(false)}}/></label><label>Up to 280 characters of your own summary <textarea maxLength={280} value={sourceFacts} disabled={locked} onChange={e=>{setSourceFacts(e.target.value);setConsent(false)}}/></label></div>}
 {!radioModelEligible({verified,models,manualSol})?<p>Offline Radio is ready now; no sign-in needed. To prepare new stories, check model availability above and use Instant or explicitly choose eligible Sol Low if offered.</p>:<>
 {models[0]==='gpt-6.2-sol'&&<p>Using GPT-6.2 Sol · Low by your choice. This uses shared plan allowance, not unlimited Instant.</p>}
 <label><input type="checkbox" checked={protectedCredits} disabled={locked} onChange={e=>setProtectedCredits(e.target.checked)}/> I checked ChatGPT Settings → Usage: this app's limit is below 100% and app credit use is off.</label>
 <label><input type="checkbox" checked={consent} disabled={locked} onChange={e=>setConsent(e.target.checked)}/> Send selected topic, level, optional model names or my short news facts to my ChatGPT account for this one playlist. Source link stays local.</label>
 <button className="lab-primary" disabled={locked||!consent||!protectedCredits||blocked||!send} onClick={()=>void generate()}>{busy?'Preparing…':'Prepare one playlist'}</button>
 </>}
 <p><small>Requests initiated this session: {requests}. {usage?'Last response tokens: '+usage.totalTokens+'.':'No verified token count for the last request.'} This is not a monetary cost estimate.</small></p></details>
 </section>
 </section>
}
