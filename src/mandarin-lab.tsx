import {useEffect,useRef,useState} from 'react'
import {ProgressBackup} from './mandarin-progress-backup-ui'
import {guidedCharacters,guidedWords} from './chinese-practice'
import {canPronounce,playPronunciation,stopPronunciation,hasCosyVoice} from './pronunciation'
import './mandarin-lab.css'
import {readGame,earn,earnSpeaking,emptyGame,gameLevel,gameStreak,type GameState} from './mandarin-game'
import {GameHome,GameAchievements} from './mandarin-game-ui'
import {readRewards,defaultRewards,rewardFeedback,type RewardPreferences} from './mandarin-rewards'
import {sentences} from './mandarin-drills'
import {ToneDrill,SentenceDrill} from './mandarin-drill-ui'
import {localDate,newDailyLog,logAnswer,type DailyLog,type DailyTask} from './mandarin-daily'
import {DriveLesson} from './mandarin-drive'
import {SpeakingDrill,SpeakingProgress} from './mandarin-speaking'
import {parseCheckpointHistory} from './mandarin-lesson-checkpoint'
import {PlanSignIn} from './mandarin-plan-sign-in'
import {ChatGPTTutor} from './mandarin-chatgpt'
import {ConversationDrill,ConversationProgress} from './mandarin-conversation'
import {MixedQuiz,QuizProgress,WorldMap} from './mandarin-quiz'
import {ListeningDrill} from './mandarin-listening'
import {emptyStats,recordAnswer,recommendSkill,skills,skillLabels,type Skill,type SkillStats} from './mandarin-learning'

const deck=[...guidedWords,...guidedCharacters]
type LabMode=Skill|'dashboard'|'conversation'|'daily'|'tutor'|'speaking'|'drive'|'live'|'learn'|'chat'|'voicecheck'|'quiz'|'worlds'|'radio'
const learnActivities=[['worlds','Journey through China','Collect stars across eleven themed worlds'],['quiz','Mixed quiz','Ten scored questions and mistake revision'],['recall','Vocabulary','Remember useful words'],['tones','Tones','Recognise the four tones'],['sentences','Sentences','Build everyday phrases'],['listening','Listening','Understand spoken Mandarin'],['speaking','Speaking','Practise saying phrases'],['voicecheck','Voice check','Listen to numbers and compare pronunciation']] as const
const chatActivities=[['live','Voice lesson','Speak naturally with your Mandarin tutor'],['conversation','Guided chat','Everyday dialogues, offline'],['radio','Mandarin Radio','Bilingual stories, local listening and hobby topics']] as const
type Review={due:number;interval:number;attempts:number;correct:number}
type Progress=Record<string,Review>
const key='mandarinlab:reviews:v1'
const day=86400000
const statsKey='mandarinlab:skills:v1'
function loadStats(storageKey:string):SkillStats{
 const result=emptyStats()
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey)??'{}')
  for(const skill of skills){
   const value=saved?.[skill]
   if(value&&Number.isSafeInteger(value.attempts)&&Number.isSafeInteger(value.correct)&&value.correct>=0&&value.attempts>=value.correct)result[skill]=value
  }
 }catch{}
 return result
}
function load(storageKey:string):Progress{
 try{
  const value=JSON.parse(localStorage.getItem(storageKey)??'{}')
  if(!value||typeof value!=='object'||Array.isArray(value))return {}
  return Object.fromEntries(Object.entries(value).filter(([id,r])=>{
   const v=r as Review|null
   return deck.some(c=>c.word===id)&&v&&[v.due,v.interval,v.attempts,v.correct].every(Number.isFinite)
  })) as Progress
 }catch{return {}}
}
function Learner({onExit,profile,onSwitch}:{onExit:()=>void;profile:string;onSwitch:()=>void}){
 const reviewKey=profile==='default'?key:key+':'+profile
 const skillKey=profile==='default'?statsKey:statsKey+':'+profile
 const [progress,setProgress]=useState(()=>load(reviewKey))
 const [mode,setMode]=useState<LabMode>('daily')
 const [challengeWorld,setChallengeWorld]=useState<string|undefined>(undefined)
 const gameKey='mandarinlab:game:v1:'+profile
 const [game,setGame]=useState(()=>{try{return readGame(localStorage.getItem(gameKey))}catch{return emptyGame()}})
 const gameRef=useRef(game)
 const rewardsKey='mandarinlab:rewards:v1:'+profile
 const [rewards,setRewards]=useState(()=>{try{return readRewards(localStorage.getItem(rewardsKey))}catch{return {...defaultRewards}}})
 const [levelNotice,setLevelNotice]=useState<number|null>(null)
 const [xpNotice,setXpNotice]=useState<{amount:number;serial:number}|null>(null)
 const serial=useRef(0)
 const xpTimer=useRef<ReturnType<typeof setTimeout>|null>(null)
 function changeRewards(next:RewardPreferences){
  setRewards(next)
  try{localStorage.setItem(rewardsKey,JSON.stringify(next))}catch{setStorageHint('Reward preferences could not be saved.')}
  if(!next.celebrations){setLevelNotice(null);setXpNotice(null)}
 }
 function publishReward(next:GameState,event:'correct'|'attempt'|'quiz'|'speaking'){
  const old=gameRef.current
  if(next===old)return
  gameRef.current=next;setGame(next)
  const previousLevel=gameLevel(old.xp).level,level=gameLevel(next.xp).level
  if(rewards.celebrations){
   setXpNotice({amount:next.xp-old.xp,serial:++serial.current})
   if(xpTimer.current)clearTimeout(xpTimer.current)
   xpTimer.current=setTimeout(()=>setXpNotice(null),1300)
   if(level>previousLevel)setLevelNotice(level)
  }
  if(level>previousLevel)rewardFeedback('level',rewards)
  else if(event!=='attempt')rewardFeedback(event==='speaking'?'correct':event,rewards)
 }
 function award(event:'correct'|'attempt'|'quiz'){publishReward(earn(gameRef.current,localDate(new Date()),event),event)}
 function awardSpeaking(phrase:string){if(sentences.some(s=>s.tokens.join('')===phrase))publishReward(earnSpeaking(gameRef.current,localDate(new Date()),phrase),'speaking')}
 useEffect(()=>()=>{if(xpTimer.current)clearTimeout(xpTimer.current)},[])
 useEffect(()=>{try{localStorage.setItem(gameKey,JSON.stringify(game))}catch{setStorageHint('Game progress could not be saved on this device.')}},[game])
 const [stats,setStats]=useState(()=>loadStats(skillKey))
 const dailyKey='mandarinlab:daily:v1:'+profile
 const [daily,setDaily]=useState<DailyLog>(()=>{
  const date=localDate(new Date())
  try{
   const saved=JSON.parse(localStorage.getItem(dailyKey)??'null')
   if(saved?.date===date&&Array.isArray(saved.plan)&&saved.plan.length===4&&saved.plan.every((t:DailyTask)=>t&&[...skills,'conversation'].includes(t.skill)&&t.minutes===5&&Number.isInteger(t.target)&&t.target>0&&t.target<=5)&&saved.counts&&typeof saved.counts==='object')return saved
  }catch{}
  return newDailyLog(date,stats)
 })
 const toneKey='mandarinlab:tone-errors:v1:'+profile
 const [toneErrors,setToneErrors]=useState<Record<string,number>>(()=>{
  try{return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(toneKey)??'{}')).filter(([k,v])=>/^[0-4]:[0-4]$/.test(k)&&typeof v==='number'&&Number.isSafeInteger(v)&&v>0)) as Record<string,number>}catch{return {}}
 })
 useEffect(()=>{try{localStorage.setItem(toneKey,JSON.stringify(toneErrors))}catch{setStorageHint('Progress could not be saved on this device.')}},[toneErrors])
 const grammarKey='mandarinlab:grammar-errors:v1:'+profile
 const [grammarErrors,setGrammarErrors]=useState<Record<string,number>>(()=>{
  try{return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(grammarKey)??'{}')).filter(([k,v])=>k.length<=500&&typeof v==='number'&&Number.isSafeInteger(v)&&v>0)) as Record<string,number>}catch{return {}}
 })
 useEffect(()=>{try{localStorage.setItem(grammarKey,JSON.stringify(grammarErrors))}catch{setStorageHint('Progress could not be saved on this device.')}},[grammarErrors])
 const recommended=recommendSkill(stats)
 function track(skill:DailyTask['skill']){
  const date=localDate(new Date())
  setDaily(d=>logAnswer(d.date===date?d:newDailyLog(date,stats),skill))
 }
 useEffect(()=>{try{localStorage.setItem(dailyKey,JSON.stringify(daily))}catch{setStorageHint('Progress could not be saved on this device.')}},[daily])
 function report(skill:Skill,correct:boolean){award(correct?'correct':'attempt');track(skill);setStats(s=>recordAnswer(s,skill,correct))}
 useEffect(()=>{try{localStorage.setItem(skillKey,JSON.stringify(stats))}catch{setStorageHint('Progress could not be saved on this device.')}},[stats])
 const [now,setNow]=useState(Date.now)
 const [revealedId,setRevealedId]=useState<string|null>(null)
 const [direction,setDirection]=useState<'english'|'chinese'>('english')
 const [audioHint,setAudioHint]=useState('')
 const [storageHint,setStorageHint]=useState('')
 const today=localDate(new Date(now))
 useEffect(()=>{if(daily.date!==today)setDaily(newDailyLog(today,stats))},[today,daily.date,stats])
 const due=deck.filter(c=>progress[c.word]&&progress[c.word].due<=now).sort((a,b)=>progress[a.word].due-progress[b.word].due)
 const fresh=deck.filter(c=>!progress[c.word])
 const card=due[0]??fresh[0]
 const revealed=!!card&&revealedId===card.word
 function setRevealed(value:boolean){setRevealedId(value&&card?card.word:null)}
 useEffect(()=>{try{localStorage.setItem(reviewKey,JSON.stringify(progress))}catch{setStorageHint('Progress could not be saved on this device.')}},[progress])
 useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>{window.clearInterval(timer);stopPronunciation()}},[])
 function grade(correct:boolean){
  if(!card||!revealed)return
  report('recall',correct)
  const old=progress[card.word]
  const interval=correct?Math.min(30,Math.max(1,(old?.interval??0)*2)):0
  const time=Date.now()
  setProgress(p=>({...p,[card.word]:{interval,due:time+(correct?interval*day:60000),attempts:(old?.attempts??0)+1,correct:(old?.correct??0)+Number(correct)}}))
  setNow(time);setRevealed(false);setAudioHint('');stopPronunciation()
 }
 async function listen(){
  if(!card)return
  setAudioHint('')
  if(!(await playPronunciation(card.word,'zh')))setAudioHint('Audio unavailable on this device.')
 }
 const radioRevision=()=>{
  const counts=Object.fromEntries(Object.entries(progress).map(([word,r])=>[word,Math.max(0,r.attempts-r.correct)]))
  try{const h=parseCheckpointHistory(localStorage.getItem('mandarinlab:voice-checkpoints:v1:'+profile))
   for(const w of h.windows)for(const [word,n] of Object.entries(w.missed))counts[word]=(counts[word]??0)+n
  }catch{}
  return deck.filter(c=>counts[c.word]>0).sort((a,b)=>counts[b.word]-counts[a.word]).slice(0,3).map(c=>({hanzi:c.word,pinyin:c.pinyin,english:c.english}))
 }
 const activeGroup=mode==='radio'?'radio':learnActivities.some(([id])=>id===mode)?'learn':chatActivities.some(([id])=>id===mode)?'chat':mode
 function navigate(next:LabMode){stopPronunciation();setChallengeWorld(undefined);setMode(next==='chat'?'live':next);window.scrollTo({top:0,behavior:'instant'})}
 return <main className="mandarin-lab lab-mobile">
  <header className="lab-topbar"><button type="button" onClick={onExit} aria-label="Return to KidsTracing">‹ Kids</button><div><small>LEARN MANDARIN</small><h1>Mandarin Lab</h1></div><button onClick={onSwitch} aria-label="Switch learner">Profile</button></header>
  {xpNotice&&<div className="lab-xp-toast" key={xpNotice.serial} aria-hidden="true">+{xpNotice.amount} XP</div>}
  {levelNotice!==null&&<div className="lab-level-banner" role="status"><span aria-hidden="true">🏆</span><div><strong>Level {levelNotice} unlocked!</strong><small>Excellent progress. Keep learning at your own pace.</small></div><button aria-label="Dismiss level celebration" onClick={()=>setLevelNotice(null)}>×</button></div>}
  <nav className="lab-bottom-nav" aria-label="Main navigation">{([['daily','Today','⌂'],['learn','Learn','▤'],['chat','Chat','◉'],['radio','Radio','📻'],['drive','Drive','▷'],['dashboard','Progress','▥']] as const).map(([id,label,icon])=><button key={id} aria-current={activeGroup===id?'page':undefined} onClick={()=>navigate(id)}><span aria-hidden="true">{icon}</span><span>{label}</span></button>)}</nav>
  {mode!=='daily'&&<div className="lab-game-strip"><span>⚡ Level {gameLevel(game.xp).level}</span><span>{game.xp} XP</span><span>🔥 {gameStreak(game,today)} days</span></div>}
  {(activeGroup==='learn'||activeGroup==='chat')&&mode!==activeGroup&&<button className="lab-back" onClick={()=>navigate(activeGroup)}>‹ All {activeGroup==='learn'?'learning activities':'chat activities'}</button>}
  {mode==='learn'||mode==='chat'?<section className="lab-card lab-menu"><small className="lab-kicker">{mode==='learn'?'PRACTISE AT YOUR PACE':'CONVERSATION'}</small><h2>{mode==='learn'?'Choose a skill':'Choose your tutor'}</h2><div className="lab-menu-items">{(mode==='learn'?learnActivities:chatActivities).map(([id,title,description])=><button key={id} onClick={()=>navigate(id)}><span><strong>{title}</strong><small>{description}</small></span><span aria-hidden="true">›</span></button>)}</div></section>:mode==='worlds'?<WorldMap profile={profile} onChallenge={id=>{navigate('quiz');setChallengeWorld(id)}}/>:mode==='quiz'?<MixedQuiz profile={profile} initialWorld={challengeWorld} onMap={()=>navigate('worlds')} onAnswer={correct=>award(correct?'correct':'attempt')} onComplete={()=>award('quiz')}/>:mode==='voicecheck'?<section className="lab-card"><small className="lab-kicker">VOICE QUALITY</small><h2>Listen to the teacher</h2><p>{hasCosyVoice?'CosyVoice candidate recordings':'Original recordings — CosyVoice not included in this build'}</p><p>Check isolated numbers and natural phrases. A native speaker should verify pronunciation.</p>{[['一','yī','One'],['二','èr','Two'],['三','sān','Three'],['四','sì','Four'],['五','wǔ','Five'],['二十二','èr shí èr','Twenty-two'],['你好','nǐ hǎo','Hello'],['我想喝水','wǒ xiǎng hē shuǐ','I want to drink water']].map(([word,pinyin,english])=><div className="lab-skill" key={word}><p className="lab-pinyin">{pinyin}</p><p className="lab-hanzi" lang="zh-Hans">{word}</p><p>{english}</p><div className="lab-actions"><button disabled={!canPronounce(word,'zh')} onClick={()=>void playPronunciation(word,'zh')}>Listen</button><button disabled={!canPronounce(word+' [slow]','zh')} onClick={()=>void playPronunciation(word+' [slow]','zh')}>Slow</button></div></div>)}</section>:mode==='live'?<ChatGPTTutor profile={profile} onGuided={()=>navigate('conversation')} known={deck.filter(c=>progress[c.word]?.correct>0).map(c=>c.word)} review={deck.filter(c=>progress[c.word]&&progress[c.word].attempts>progress[c.word].correct).map(c=>c.word)}/>:mode==='radio'?<PlanSignIn radio profile={profile} lesson="Mandarin Radio" onOffline={()=>navigate('drive')} revision={radioRevision()}/>:mode==='drive'?<DriveLesson misses={Object.fromEntries(Object.entries(progress).map(([word,r])=>[word,Math.max(0,r.attempts-r.correct)]))}/>:mode==='speaking'?<SpeakingDrill profile={profile} practised={game.days[today]?.speaking??[]} onPractised={awardSpeaking}/>:mode==='daily'?<GameHome game={game} today={today} daily={daily} onQuiz={()=>navigate('quiz')} onTask={navigate} onMap={()=>navigate('worlds')} onSpeak={()=>navigate('speaking')}/>:mode==='conversation'?<ConversationDrill profile={profile} onAnswer={()=>{track('conversation');award('attempt')}}/>:mode==='dashboard'?<section className="lab-card"><h2>Your progress</h2><details className="lab-reward-settings"><summary>Game feedback settings</summary><label><input type="checkbox" checked={rewards.sound} onChange={e=>changeRewards({...rewards,sound:e.target.checked})}/> Reward sounds</label><label><input type="checkbox" checked={rewards.vibration} onChange={e=>changeRewards({...rewards,vibration:e.target.checked})}/> Vibration (where supported)</label><label><input type="checkbox" checked={rewards.celebrations} onChange={e=>changeRewards({...rewards,celebrations:e.target.checked})}/> XP and level-up celebrations</label><p>Sound and vibration are optional and off by default.</p></details><GameAchievements game={game} today={today}/><QuizProgress profile={profile}/><ConversationProgress profile={profile}/><SpeakingProgress profile={profile}/><button onClick={()=>navigate('quiz')}>Practise a quiz</button><p>Recommended next: {skillLabels[recommended]}</p><button onClick={()=>setMode(recommended)}>Practise recommended skill</button>{skills.map(skill=>{const s=stats[skill];const percent=s.attempts?Math.round(s.correct/s.attempts*100):0;return <div key={skill} className="lab-skill"><p>{skillLabels[skill]} · {s.attempts?percent+'% correct':'Not practised'} ({s.attempts} attempts)</p><progress aria-label={skillLabels[skill]+' accuracy'} value={percent} max={100}/></div>})}<h3>Sentence patterns to revisit</h3>{Object.entries(grammarErrors).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([pattern,count])=><p key={pattern}>{sentences.find(s=>s.pattern===pattern)?.patternLabel??pattern} · {count} missed attempts</p>)}{!Object.keys(grammarErrors).length&&<p>No sentence mistakes recorded yet.</p>}<button onClick={()=>setMode('sentences')}>Practise sentences</button><h3>Tone recognition mistakes</h3>{Object.entries(toneErrors).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([pair,count])=>{const [expected,selected]=pair.split(':');return <p key={pair}>Expected {expected==='0'?'neutral tone':'tone '+expected}, selected {selected==='0'?'neutral tone':'tone '+selected} · {count} mistakes</p>})}{!Object.keys(toneErrors).length&&<p>No tone recognition mistakes recorded yet.</p>}<button onClick={()=>setMode('tones')}>Practise tones</button><h3>Vocabulary to revisit</h3>{deck.filter(c=>progress[c.word]&&progress[c.word].attempts>progress[c.word].correct).sort((a,b)=>(progress[b.word].attempts-progress[b.word].correct)-(progress[a.word].attempts-progress[a.word].correct)).slice(0,10).map(c=><div className="lab-skill" key={c.word}><p lang="zh-Hans">{c.word} · {c.pinyin} · {c.english}</p><p>{progress[c.word].attempts-progress[c.word].correct} missed recalls</p><button onClick={()=>{setProgress(p=>({...p,[c.word]:{...p[c.word],due:0}}));setRevealedId(null);setMode('recall')}}>Queue for review</button></div>)}{!deck.some(c=>progress[c.word]&&progress[c.word].attempts>progress[c.word].correct)&&<p>No missed vocabulary recalls recorded yet.</p>}<p>Recommendations establish a five-answer baseline for each skill, then prioritise the lowest recorded accuracy. Vocabulary scores are self-rated.</p></section>:mode==='listening'?<ListeningDrill onAnswer={correct=>report('listening',correct)}/>:mode==='tones'?<ToneDrill toneErrors={toneErrors} onAnswer={(correct,expected,selected)=>{report('tones',correct);if(!correct){const pair=expected+':'+selected;setToneErrors(old=>({...old,[pair]:(old[pair]??0)+1}))}}}/>:mode==='sentences'?<SentenceDrill grammarErrors={grammarErrors} onAnswer={(correct,pattern)=>{report('sentences',correct);if(!correct)setGrammarErrors(old=>({...old,[pattern]:(old[pattern]??0)+1}))}}/>:<>
  <p>Recall the answer aloud before revealing it. Rate yourself to schedule your next review.</p>
  <div className="lab-stats"><span>Studied: {Object.keys(progress).length}/{deck.length}</span><span>Due: {due.length}</span><span>New: {fresh.length}</span></div>
  <nav aria-label="Recall direction">
   <button aria-pressed={direction==='english'} onClick={()=>{setDirection('english');setRevealed(false)}}>English → Chinese</button>
   <button aria-pressed={direction==='chinese'} onClick={()=>{setDirection('chinese');setRevealed(false)}}>Chinese → English</button>
  </nav>
  {card?<section className="lab-card" key={card.word}>
   <small>{progress[card.word]?'Review':'New word'}</small>
   {direction==='chinese'&&<p className="lab-pinyin" lang="zh-Latn-pinyin">{card.pinyin}</p>}<h2 lang={direction==='chinese'?'zh-Hans':'en'}>{direction==='english'?card.english:card.word}</h2>
   {revealed?<div aria-live="polite"><p className="lab-pinyin" lang="zh-Latn-pinyin">{card.pinyin}</p><p className="lab-hanzi" lang="zh-Hans">{card.word}</p><p>{card.english}</p></div>:<button onClick={()=>setRevealed(true)}>Reveal answer</button>}
   {(revealed||direction==='chinese')&&canPronounce(card.word,'zh')&&<button onClick={()=>void listen()}>Listen</button>}
   {audioHint&&<p role="status">{audioHint}</p>}
   {revealed&&<div className="lab-actions"><button onClick={()=>grade(false)}>Again · 1 min</button><button onClick={()=>grade(true)}>Got it</button></div>}
  </section>:<section className="lab-card"><h2>All caught up</h2><p>Come back when your next review is due.</p></section>}
  <p>Self-rated recall, not automatic pronunciation scoring. Progress stays on this device.</p>
  </>}
  {storageHint&&<p role="status">{storageHint}</p>}
 </main>
}

type Profile={id:string;name:string}
const profileKey='mandarinlab:profiles:v1'
function readProfiles():Profile[]{
 try{
  const saved=JSON.parse(localStorage.getItem(profileKey)??'[]')
  if(Array.isArray(saved))return [{id:'default',name:'Learner 1'},...saved.filter(p=>p&&typeof p.id==='string'&&/^p-[a-z0-9-]+$/.test(p.id)&&typeof p.name==='string'&&p.name.trim())]
 }catch{}
 return [{id:'default',name:'Learner 1'}]
}
export function MandarinLab({onExit}:{onExit:()=>void}){
 const [profiles,setProfiles]=useState(readProfiles)
 const [selected,setSelected]=useState<string|null>(null)
 const [name,setName]=useState('')
 const [error,setError]=useState('')
 function add(){
  const clean=name.trim()
  if(!clean)return
  const id='p-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)
  const next=[...profiles,{id,name:clean}]
  try{localStorage.setItem(profileKey,JSON.stringify(next.filter(p=>p.id!=='default')))}
  catch{setError('Could not save a new learner on this device.');return}
  setProfiles(next);setName('');setError('');setSelected(id)
 }
 if(selected)return <Learner key={selected} profile={selected} onExit={onExit} onSwitch={()=>{stopPronunciation();setSelected(null)}}/>
 return <main className="mandarin-lab"><header><button onClick={onExit}>‹ KidsTracing</button><h1>Choose learner</h1></header>
 <p>Each learner has separate vocabulary reviews and skill scores on this device.</p>
 <div className="lab-actions">{profiles.map(p=><button key={p.id} onClick={()=>setSelected(p.id)}>{p.name}</button>)}</div>
 <form onSubmit={e=>{e.preventDefault();add()}}><label>New learner <input value={name} maxLength={40} onChange={e=>setName(e.target.value)}/></label><button disabled={!name.trim()}>Add learner</button></form>
 {error&&<p role="status">{error}</p>}
 <ProgressBackup/>
 <p>Local profiles are not password-protected accounts. Existing Mandarin progress belongs to Learner 1.</p></main>
}
