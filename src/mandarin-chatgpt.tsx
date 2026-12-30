import {useEffect,useState} from 'react'
import {PlanSignIn} from './mandarin-plan-sign-in'
import {PlanConversationPreview} from './mandarin-plan-preview'
import {TutorAudio} from './mandarin-tutor-audio'
import {tutorTopics,tutorLevels,tutorDurations,lessonInstructions} from './mandarin-tutor-curriculum'
import {readLesson,topicProgress,difficultyRecommendation,progressionTargets,type LessonContext} from './mandarin-tutor-progress'
const topics=tutorTopics.map(t=>t.name as string)
type Summary={version:1;sessionId:string;vocabulary:{hanzi:string;pinyin:string;english:string}[];corrections:string[];lesson?:LessonContext}
export function parse(raw:string,id?:string):Summary{
 if(raw.length>20000)throw Error('Summary is too large.')
 const x=JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''))
 const valid=(v:unknown)=>typeof v==='string'&&v.trim().length>0&&v.length<=500
 if(x?.version!==1||typeof x.sessionId!=='string'||!/^session-[a-z0-9-]+$/.test(x.sessionId)|| (id&&x.sessionId!==id)||!Array.isArray(x.vocabulary)||x.vocabulary.length>30||!x.vocabulary.every((v:any)=>v&&valid(v.hanzi)&&valid(v.pinyin)&&valid(v.english))||!Array.isArray(x.corrections)||x.corrections.length>30||!x.corrections.every(valid))throw Error('Invalid summary or session ID.')
 return {version:1,sessionId:x.sessionId,vocabulary:x.vocabulary.map((v:any)=>({hanzi:v.hanzi,pinyin:v.pinyin,english:v.english})),corrections:x.corrections,lesson:readLesson(x.lesson)}
}
export function ChatGPTTutor({profile,known,review,onGuided}:{profile:string;known:string[];review:string[];onGuided?:()=>void}){
 const key='mandarinlab:chatgpt:v1:'+profile
 const [history,setHistory]=useState<Summary[]>(()=>{try{const x=JSON.parse(localStorage.getItem(key)??'[]');return Array.isArray(x)?x.slice(0,100).map(v=>parse(JSON.stringify(v))):[]}catch{return []}})
 const [topic,setTopic]=useState(()=>{try{const v=localStorage.getItem(key+':topic');return v&&topics.includes(v)?v:topics[0]}catch{return topics[0]}})
 const levels:readonly string[]=tutorLevels
 const [adaptiveChallenge,setAdaptiveChallenge]=useState(true)
 const [level,setLevel]=useState(()=>{try{const v=localStorage.getItem(key+':level');return v&&levels.includes(v)?v:levels[0]}catch{return levels[0]}})
 const [minutes,setMinutes]=useState(()=>{try{const n=Number(localStorage.getItem(key+':minutes'));return tutorDurations.some(m=>m===n)?n:5}catch{return 5}})
 const objective=tutorTopics.find(t=>t.name===topic)?.goal??tutorTopics[0].goal
 const [lessonActive,setLessonActive]=useState(false)
 const [practiceMode,setPracticeMode]=useState<'ai'|'offline'|'external'>('ai')
 const [tab,setTab]=useState<'practice'|'import'|'review'>('practice')
 useEffect(()=>{try{localStorage.setItem(key+':topic',topic);localStorage.setItem(key+':level',level);localStorage.setItem(key+':minutes',String(minutes))}catch{}},[key,topic,level,minutes])
 function markHandoff(){try{localStorage.setItem(key+':awaiting','1');const existing=readPendingLesson();if(!existing)localStorage.setItem(key+':lesson',JSON.stringify({sessionId:id,lesson:{topic,level,minutes}}))}catch{}setTab('import')}
 function readPendingLesson(){try{const x=JSON.parse(localStorage.getItem(key+':lesson')??'null');return x?.sessionId===id?readLesson(x.lesson):undefined}catch{return undefined}}
 const coverage=topicProgress(history,level)

 const [share,setShare]=useState(false)
 const pendingKey=key+':pending'
 function newId(){return 'session-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}
 const [id,setId]=useState(()=>{try{const saved=localStorage.getItem(pendingKey);if(saved&&/^session-[a-z0-9-]+$/.test(saved)&&!history.some(s=>s.sessionId===saved))return saved}catch{}return newId()})
 useEffect(()=>{try{localStorage.setItem(pendingKey,id)}catch{setStatus('Could not persist pending session. Keep this screen open until import.')}},[id,pendingKey])
 const revisionKey=key+':revision'
 type Rating={due:number;interval:number;attempts:number;correct:number}
 const [ratings,setRatings]=useState<Record<string,Rating>>(()=>{try{const saved=JSON.parse(localStorage.getItem(revisionKey)??'{}');return Object.fromEntries(Object.entries(saved).filter(([k,v])=>{const x=v as Rating;return k.startsWith('word:')&&x&&[x.due,x.interval,x.attempts,x.correct].every(Number.isFinite)&&x.interval>=0&&x.correct>=0&&x.attempts>=x.correct})) as Record<string,Rating>}catch{return {}}})
 const [revealed,setRevealed]=useState('')
 const [clock,setClock]=useState(Date.now)
 useEffect(()=>{const timer=window.setInterval(()=>setClock(Date.now()),30000);return()=>window.clearInterval(timer)},[])
 const words=Array.from(new Map([...history].reverse().flatMap(s=>s.vocabulary).map(v=>['word:'+v.hanzi+'|'+v.pinyin,v] as const)).entries())
 const levelWordKeys=new Set(history.filter(s=>s.lesson?.level===level).flatMap(s=>s.vocabulary.map(v=>'word:'+v.hanzi+'|'+v.pinyin)))
 const progression=difficultyRecommendation(history,level,words.filter(([k])=>levelWordKeys.has(k)&&!!ratings[k]).map(([k])=>ratings[k]))
 const queue=words.filter(([k])=>!ratings[k]||ratings[k].due<=clock).sort(([a],[b])=>(ratings[a]?.due??0)-(ratings[b]?.due??0))
 const current=queue[0]
 function rate(correct:boolean){
  if(!current||revealed!==current[0])return
  const k=current[0],old=ratings[k],interval=correct?Math.min(30,Math.max(1,(old?.interval??0)*2)):0
  const next={...ratings,[k]:{due:Date.now()+(correct?interval*86400000:60000),interval,attempts:(old?.attempts??0)+1,correct:(old?.correct??0)+Number(correct)}}
  try{localStorage.setItem(revisionKey,JSON.stringify(next));setRatings(next);setRevealed('');setClock(Date.now())}catch{setStatus('Could not save revision progress.')}
 }
 const [raw,setRaw]=useState('')
 const [preview,setPreview]=useState<Summary|null>(null)
 const [status,setStatus]=useState('')
 const prompt='Act as my Mandarin tutor. Level: '+level+'. Topic: '+topic+'. '+lessonInstructions(topic,level,minutes)+' Use natural standard Mandarin, slow speech, simplified characters, tone-marked pinyin and English explanations. Ask one question at a time, wait for my answer, correct grammar and explain tones without claiming precise pronunciation scoring. '+(share?'Known vocabulary: '+known.slice(0,30).join(', ')+'. Review: '+review.slice(0,20).join(', ')+'. Previously missed imported words: '+words.filter(([k])=>ratings[k]&&ratings[k].attempts>ratings[k].correct).slice(0,15).map(([,v])=>v.hanzi).join(', ')+'. Recent corrections: '+history.slice(0,3).flatMap(s=>s.corrections).slice(0,8).join('; ')+'. ':'')+'When I say finish, return only JSON matching this example, with actual vocabulary and corrections: '+JSON.stringify({version:1,sessionId:id,vocabulary:[{hanzi:'你好',pinyin:'nǐ hǎo',english:'hello'}],corrections:['Example correction']})
 async function copy(){try{localStorage.setItem(pendingKey,id);await navigator.clipboard.writeText(prompt);markHandoff();setStatus('Copied. Open ChatGPT, paste the prompt and start Voice.')}catch{setStatus('Select and copy the prompt manually.')}}
 async function sharePrompt(){
  try{localStorage.setItem(pendingKey,id);await navigator.share({title:'Mandarin tutor practice',text:prompt});markHandoff();setStatus('Prompt shared. Start a conversation in ChatGPT if selected.')}
  catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setStatus('Sharing unavailable. Copy the prompt and open ChatGPT instead.')}
 }
 async function pasteSummary(){
  try{const value=await navigator.clipboard.readText();setRaw(value);setPreview(null);inspect(value)}
  catch{setStatus('Clipboard access unavailable. Long-press the summary field and paste manually.')}
 }
 async function copyFinish(){
  try{await navigator.clipboard.writeText('Finish this Mandarin lesson now. Return only the version 1 JSON summary requested at the start of this conversation, with sessionId '+id+'. Include only vocabulary we actually practised and corrections discussed.');setStatus('Finish request copied. Paste it in the same ChatGPT conversation.')}
  catch{setStatus('In the same ChatGPT conversation, say: Finish and return my JSON session summary.')}
 }
 function inspect(value=raw){try{const x=parse(value,id);if(history.some(s=>s.sessionId===x.sessionId))throw Error('Session already saved.');setPreview(x);setStatus('Review the summary before saving.')}catch(e){setPreview(null);setStatus(e instanceof Error?e.message:'Invalid summary.')}}
 function saveLive(result:{replies:number;corrections:string[]}){
  if(result.replies<1)return
  const completed:Summary={version:1,sessionId:newId(),vocabulary:[],corrections:result.corrections.map(c=>c.trim().slice(0,500)).filter(Boolean).slice(0,30),lesson:readLesson({topic,level,minutes})}
  const next=[completed,...history].slice(0,100)
  try{localStorage.setItem(key,JSON.stringify(next));setHistory(next);setStatus('Voice lesson saved locally · '+result.replies+' replies.')}catch{setStatus('Could not save this lesson on the phone.')}
 }
 function save(){if(!preview||history.some(s=>s.sessionId===preview.sessionId))return;const lesson=readPendingLesson();const next=[{...preview,lesson},...history].slice(0,100);try{localStorage.setItem(key,JSON.stringify(next));setHistory(next);setPreview(null);setRaw('');setStatus('Session saved locally.');setId(newId());setTab('review');try{localStorage.removeItem(key+':awaiting');localStorage.removeItem(key+':lesson')}catch{}}catch{setStatus('Could not save on this device.')}}
 return <section className="lab-card">
 <h2>{lessonActive?'Your Mandarin lesson':'Talk with your Mandarin tutor'}</h2>
 {!lessonActive&&<><p>{history.length} saved sessions · {words.length} words · {queue.length} due for review</p>
 <nav className="lab-actions" aria-label="Tutor activities">
  {([['practice','Practise'],['import','Import'],['review','Revise']] as const).map(([id,label])=><button key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}
 </nav></>}
 {tab==='practice'&&<>
  {!lessonActive&&<details className="lab-voice-settings"><summary>Other practice modes</summary><nav className="lab-actions" aria-label="Practice mode">{([['ai','AI tutor'],['offline','Offline speaking'],['external','ChatGPT voice']] as const).map(([id,label])=><button key={id} aria-pressed={practiceMode===id} onClick={()=>setPracticeMode(id)}>{label}</button>)}</nav>{onGuided&&<button onClick={onGuided}>Offline guided dialogues</button>}</details>}
  {practiceMode==='offline'?<PlanConversationPreview lesson={lessonInstructions(topic,level,minutes)}/>:<>
  <div className="lab-game-strip"><strong>{topic}</strong><span>{level} · {practiceMode==='ai'?'5 min checkpoints':minutes+' min'}</span></div>
  {!lessonActive&&<details className="lab-voice-settings"><summary>Change lesson topic or level</summary>
  {readPendingLesson()&&<div className="lab-skill"><p>A lesson is already awaiting feedback. Import it before starting another.</p><button onClick={()=>setTab('import')}>Return to pending lesson</button><button onClick={()=>{if(window.confirm('Discard this pending lesson? Its summary can no longer be imported.')){try{localStorage.removeItem(key+':awaiting');localStorage.removeItem(key+':lesson')}catch{}setId(newId());setRaw('');setPreview(null);setStatus('Ready for a new lesson.')}}}>Discard pending lesson</button></div>}
  <details><summary>Learning progress and recommendations</summary><div className="lab-skill"><strong>{coverage.covered} / {coverage.total} topics practised at {level.toLowerCase()} level</strong><progress value={coverage.covered} max={coverage.total} aria-label="Topics practised"/><p>Recommended next: {coverage.recommended}</p><button onClick={()=>setTopic(coverage.recommended)}>Choose recommended topic</button><small>Based on saved lesson coverage, not fluency or mastery.</small></div>
  <div className="lab-skill"><h4>Difficulty recommendation</h4>{progression.nextLevel?<><p>{progression.ready?'You could try '+progression.nextLevel.toLowerCase()+' practice.':'Keep practising at '+level.toLowerCase()+' level.'}</p><p>{progression.covered}/{progressionTargets.topics} topic target · {progression.reviewed}/{progressionTargets.words} distinct reviewed words · {progression.attempts?Math.round(progression.accuracy*100)+'% self-rated recall':'No recall results yet'} (target 80%)</p>{progression.ready&&<button disabled={!!readPendingLesson()} onClick={()=>{if(progression.nextLevel){setLevel(progression.nextLevel);setTopic(topicProgress(history,progression.nextLevel).recommended)}}}>Try {progression.nextLevel}</button>}</>:<p>Continue intermediate practice across new topics and weak vocabulary.</p>}<small>These are adjustable learning suggestions, not certified fluency scores. Vocabulary ratings are self-reported and may include practice at other levels.</small></div></details>

  <label>Topic <select value={topic} onChange={e=>setTopic(e.target.value)}>{Array.from(new Set(tutorTopics.map(t=>t.group))).map(g=><optgroup key={g} label={g}>{tutorTopics.filter(t=>t.group===g).map(t=><option key={t.name} value={t.name}>{t.name}{coverage.counts[t.name]>0?' · practised':''}</option>)}</optgroup>)}</select></label>
  <label>Starting level <select value={level} onChange={e=>setLevel(e.target.value)}>{levels.map(t=><option key={t}>{t}</option>)}</select></label><label><input type="checkbox" checked={adaptiveChallenge} onChange={e=>setAdaptiveChallenge(e.target.checked)}/> Adaptive challenge: harder questions when independent answers show understanding</label><small>Conversation adapts from meaning, vocabulary and grammar in recent answers; repeat word-match scores are not fluency or pronunciation tests. Turn off to keep the selected level. Live voice checkpoints are every five active minutes.</small>
  <p>{objective}</p>
  {practiceMode!=='ai'&&<label>Practice time <select value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>{tutorDurations.map(m=><option key={m} value={m}>{m} minutes</option>)}</select></label>}
  </details>}
  {practiceMode==='ai'?<PlanSignIn profile={profile} lesson={lessonInstructions(topic,level,5)+(adaptiveChallenge?' Adaptive challenge: use the selected starting level, and after several independent meaningful replies showing vocabulary, grammar and comprehension, gradually ask one step harder questions (up to intermediate). If the learner struggles, simplify and offer examples; never infer proficiency from repetition matches or speech recognition. Avoid frequent difficulty swings.':' Keep questions at the selected level; do not raise difficulty unless I explicitly ask.')} onOffline={()=>setPracticeMode('offline')} onLessonActive={setLessonActive} onLessonComplete={saveLive}/>:<>
  <p>Use ChatGPT's own voice in the separate ChatGPT app. Copy the lesson instructions before opening it.</p>
  <label><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)}/> Include local learning progress in prompt</label>
  <details><summary>Preview or manually copy tutor instructions</summary><textarea aria-label="Tutor prompt" readOnly rows={8} value={prompt} style={{width:'100%'}}/></details>
  <div className="lab-actions"><button disabled={!!readPendingLesson()} onClick={()=>void copy()}>Copy tutor prompt</button>{typeof navigator.share==='function'&&<button disabled={!!readPendingLesson()} onClick={()=>void sharePrompt()}>Share prompt…</button>}</div>
  <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer" onClick={markHandoff}>Open ChatGPT</a>
  <p>Paste the copied instructions in a new ChatGPT conversation and start Voice.</p>
  </>}</>}
 </>}
 {tab==='import'&&<>
  <h3>Return from your lesson</h3>
  {readPendingLesson()&&<p>Lesson: {readPendingLesson()?.topic} · {readPendingLesson()?.level}</p>}
  <p>In the same ChatGPT conversation, ask for your JSON summary. Copy the summary, then come back here.</p>
  <div className="lab-actions"><button onClick={()=>void copyFinish()}>Copy finish request</button><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Open ChatGPT</a></div>
  <textarea aria-label="Session JSON" placeholder="Paste your session summary here" rows={5} value={raw} onChange={e=>{setRaw(e.target.value);setPreview(null)}} style={{width:'100%'}}/>
  <div className="lab-actions"><button onClick={()=>void pasteSummary()}>Paste and review</button><button onClick={()=>inspect()}>Review pasted text</button></div>
  {preview&&<div><p>{preview.vocabulary.length} vocabulary items · {preview.corrections.length} corrections</p>{preview.vocabulary.map((v,i)=><p key={i}>{v.hanzi} · {v.pinyin} · {v.english}</p>)}{preview.corrections.map((c,i)=><p key={i}>{c}</p>)}<button onClick={save}>Save and revise</button></div>}
 </>}
 {tab==='review'&&<>
  <h3>Personalised revision</h3><p>{queue.length} due · self-rated recall · works offline</p>
  {current?<div className="lab-skill"><p>Say the Mandarin for:</p><h3>{current[1].english}</h3>{revealed===current[0]?<><p className="lab-hanzi" lang="zh-Hans">{current[1].hanzi}</p><p className="lab-pinyin">{current[1].pinyin}</p><TutorAudio text={current[1].hanzi}/><div className="lab-actions"><button onClick={()=>rate(false)}>Again · 1 min</button><button onClick={()=>rate(true)}>Got it</button></div></>:<button onClick={()=>setRevealed(current[0])}>Reveal answer</button>}</div>:<p>{words.length?'All caught up. Come back when a review is due.':'Import tutor feedback to create your own revision deck.'}</p>}
  <h3>Recent corrections to practise</h3>{Array.from(new Set(history.flatMap(s=>s.corrections))).slice(0,10).map(c=><p key={c}>{c}</p>)}
  <details><summary>Saved sessions ({history.length})</summary>{history.map(s=><details key={s.sessionId}><summary>{s.lesson?s.lesson.topic+' · '+s.lesson.level+' · ':''}{s.vocabulary.length} words · {s.corrections.length} corrections</summary>{s.vocabulary.map((v,i)=><div key={i}><p>{v.hanzi} · {v.pinyin} · {v.english}</p><TutorAudio text={v.hanzi}/></div>)}{s.corrections.map((c,i)=><p key={i}>{c}</p>)}</details>)}</details>
  <p>Recordings are preferred. If none exists, an installed offline Android Mandarin voice may be used.</p>
 </>}
 {status&&<p role="status">{status}</p>}
 </section>
}
