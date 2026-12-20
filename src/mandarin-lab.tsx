import {useEffect,useState} from 'react'
import {guidedCharacters,guidedWords} from './chinese-practice'
import {canPronounce,playPronunciation,stopPronunciation} from './pronunciation'
import './mandarin-lab.css'
import {ToneDrill,SentenceDrill} from './mandarin-drill-ui'
import {ListeningDrill} from './mandarin-listening'
import {emptyStats,recordAnswer,recommendSkill,skills,skillLabels,type Skill,type SkillStats} from './mandarin-learning'

const deck=[...guidedWords,...guidedCharacters]
type Review={due:number;interval:number;attempts:number;correct:number}
type Progress=Record<string,Review>
const key='mandarinlab:reviews:v1'
const day=86400000
const statsKey='mandarinlab:skills:v1'
function loadStats():SkillStats{
 const result=emptyStats()
 try{
  const saved=JSON.parse(localStorage.getItem(statsKey)??'{}')
  for(const skill of skills){
   const value=saved?.[skill]
   if(value&&Number.isSafeInteger(value.attempts)&&Number.isSafeInteger(value.correct)&&value.correct>=0&&value.attempts>=value.correct)result[skill]=value
  }
 }catch{}
 return result
}
function load():Progress{
 try{
  const value=JSON.parse(localStorage.getItem(key)??'{}')
  if(!value||typeof value!=='object'||Array.isArray(value))return {}
  return Object.fromEntries(Object.entries(value).filter(([id,r])=>{
   const v=r as Review|null
   return deck.some(c=>c.word===id)&&v&&[v.due,v.interval,v.attempts,v.correct].every(Number.isFinite)
  })) as Progress
 }catch{return {}}
}
export function MandarinLab({onExit}:{onExit:()=>void}){
 const [progress,setProgress]=useState(load)
 const [mode,setMode]=useState<Skill|'dashboard'>('recall')
 const [stats,setStats]=useState(loadStats)
 const recommended=recommendSkill(stats)
 function report(skill:Skill,correct:boolean){setStats(s=>recordAnswer(s,skill,correct))}
 useEffect(()=>{try{localStorage.setItem(statsKey,JSON.stringify(stats))}catch{setStorageHint('Progress could not be saved on this device.')}},[stats])
 const [now,setNow]=useState(Date.now)
 const [revealedId,setRevealedId]=useState<string|null>(null)
 const [direction,setDirection]=useState<'english'|'chinese'>('english')
 const [audioHint,setAudioHint]=useState('')
 const [storageHint,setStorageHint]=useState('')
 const due=deck.filter(c=>progress[c.word]&&progress[c.word].due<=now).sort((a,b)=>progress[a.word].due-progress[b.word].due)
 const fresh=deck.filter(c=>!progress[c.word])
 const card=due[0]??fresh[0]
 const revealed=!!card&&revealedId===card.word
 function setRevealed(value:boolean){setRevealedId(value&&card?card.word:null)}
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(progress))}catch{setStorageHint('Progress could not be saved on this device.')}},[progress])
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
 return <main className="mandarin-lab">
  <header><button type="button" onClick={onExit}>‹ KidsTracing</button><h1>Mandarin Lab</h1></header>
  <nav aria-label="Learning activity">{([["recall","Vocabulary"],["tones","Tones"],["sentences","Sentences"],["listening","Listening"],["dashboard","Progress"]] as const).map(([id,label])=><button key={id} aria-pressed={mode===id} onClick={()=>{stopPronunciation();setMode(id)}}>{label}</button>)}</nav>
  {mode==='dashboard'?<section className="lab-card"><h2>Your progress</h2><p>Recommended next: {skillLabels[recommended]}</p><button onClick={()=>setMode(recommended)}>Practise recommended skill</button>{skills.map(skill=>{const s=stats[skill];const percent=s.attempts?Math.round(s.correct/s.attempts*100):0;return <div key={skill} className="lab-skill"><p>{skillLabels[skill]} · {s.attempts?percent+'% correct':'Not practised'} ({s.attempts} attempts)</p><progress aria-label={skillLabels[skill]+' accuracy'} value={percent} max={100}/></div>})}<p>Recommendations establish a five-answer baseline for each skill, then prioritise the lowest recorded accuracy. Vocabulary scores are self-rated.</p></section>:mode==='listening'?<ListeningDrill onAnswer={correct=>report('listening',correct)}/>:mode==='tones'?<ToneDrill onAnswer={correct=>report('tones',correct)}/>:mode==='sentences'?<SentenceDrill onAnswer={correct=>report('sentences',correct)}/>:<>
  <p>Recall the answer aloud before revealing it. Rate yourself to schedule your next review.</p>
  <div className="lab-stats"><span>Studied: {Object.keys(progress).length}/{deck.length}</span><span>Due: {due.length}</span><span>New: {fresh.length}</span></div>
  <nav aria-label="Recall direction">
   <button aria-pressed={direction==='english'} onClick={()=>{setDirection('english');setRevealed(false)}}>English → Chinese</button>
   <button aria-pressed={direction==='chinese'} onClick={()=>{setDirection('chinese');setRevealed(false)}}>Chinese → English</button>
  </nav>
  {card?<section className="lab-card" key={card.word}>
   <small>{progress[card.word]?'Review':'New word'}</small>
   <h2 lang={direction==='chinese'?'zh-Hans':'en'}>{direction==='english'?card.english:card.word}</h2>
   {revealed?<div aria-live="polite"><p className="lab-hanzi" lang="zh-Hans">{card.word}</p><p lang="zh-Latn-pinyin">{card.pinyin}</p><p>{card.english}</p></div>:<button onClick={()=>setRevealed(true)}>Reveal answer</button>}
   {(revealed||direction==='chinese')&&canPronounce(card.word,'zh')&&<button onClick={()=>void listen()}>Listen</button>}
   {audioHint&&<p role="status">{audioHint}</p>}
   {revealed&&<div className="lab-actions"><button onClick={()=>grade(false)}>Again · 1 min</button><button onClick={()=>grade(true)}>Got it</button></div>}
  </section>:<section className="lab-card"><h2>All caught up</h2><p>Come back when your next review is due.</p></section>}
  <p>Self-rated recall, not automatic pronunciation scoring. Progress stays on this device.</p>
  </>}
  {storageHint&&<p role="status">{storageHint}</p>}
 </main>
}
