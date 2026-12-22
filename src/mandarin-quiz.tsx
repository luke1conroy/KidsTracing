import {useEffect,useRef,useState} from 'react'
import {adultVocabulary as mandarin} from './mandarin-adult-vocabulary'
import {toneQuestions,toneLabels,sentences} from './mandarin-drills'
import {canPronounce,playPronunciation,stopPronunciation} from './pronunciation'
type Question={id:string;prompt:string;options:string[];answer:string;hanzi:string;pinyin:string;english:string;audio?:boolean;theme?:string;level?:number}
function shuffle<T,>(items:readonly T[]):T[]{const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function questions():Question[]{
 const words=mandarin.flatMap(w=>{
  const others=shuffle(mandarin.filter(x=>x.theme===w.theme&&x.english!==w.english&&x.word!==w.word))
  const options=shuffle([...new Set([w.english,...others.map(x=>x.english)])].slice(0,4))
  if(options.length!==4)return []
  const base={theme:w.theme,level:1,hanzi:w.word,pinyin:w.pinyin,english:w.english,options,answer:w.english}
  return [{...base,id:'word:'+w.word,prompt:'What does this word mean?'},...(canPronounce(w.word,'zh')?[{...base,id:'audio:'+w.word,prompt:'Listen and choose the meaning.',audio:true,level:2}]:[])]
 })
 const tones=toneQuestions.map(t=>({level:2,id:'tone:'+t.hanzi,prompt:'Which tone is marked in this pinyin?',options:[...toneLabels],answer:toneLabels[t.tone],hanzi:t.hanzi,pinyin:t.pinyin,english:t.meaning}))
 const gaps=sentences.map(s=>{const i=1;const answer=s.tokens[i];return {level:3,id:'gap:'+s.english,prompt:s.english+' — '+s.tokens.map((t,j)=>j===i?'□':t).join(' '),options:shuffle([answer,...shuffle([...new Set(sentences.flatMap(x=>[...x.tokens]))].filter(t=>t!==answer&&!s.tokens.some(x=>x===t))).slice(0,3)]),answer,hanzi:s.tokens.join(''),pinyin:s.pinyin,english:s.english}})
 return [...words,...tones,...gaps]
}
type Misses=Record<string,number>
type Review={due:number;interval:number}
function readReviews(key:string):Record<string,Review>{try{return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(key)??'{}')).filter(([k,v])=>k.length<200&&v!==null&&typeof v==='object'&&Number.isFinite((v as Review).due)&&Number.isFinite((v as Review).interval))) as Record<string,Review>}catch{return {}}}
type QuizResult={correct:number;total:number;date?:string;topic?:string;level?:number}
function dateKey(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function streak(results:QuizResult[]){const dates=new Set(results.map(r=>r.date));const d=new Date();if(!dates.has(dateKey(d)))d.setDate(d.getDate()-1);let n=0;while(dates.has(dateKey(d))){n++;d.setDate(d.getDate()-1)}return n}
function readResults(key:string):QuizResult[]{try{const a=JSON.parse(localStorage.getItem(key)??'[]');return Array.isArray(a)?a.filter(x=>x&&Number.isInteger(x.correct)&&Number.isInteger(x.total)&&x.total>0&&x.correct>=0&&x.correct<=x.total).slice(-365):[]}catch{return []}}
function load(key:string):Misses{try{return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(key)??'{}')).filter(([k,v])=>k.length<200&&typeof v==='number'&&Number.isSafeInteger(v)&&v>0)) as Misses}catch{return {}}}
function session(misses:Misses,level:number,topic:string,reviews:Record<string,Review>={}){const pool=shuffle(questions().filter(q=>(q.level??1)<=level&&(topic==='Mixed'||q.theme===topic)));const weak=pool.filter(q=>misses[q.id]||(reviews[q.id]&&reviews[q.id].due<=Date.now())).sort((a,b)=>(misses[b.id]??0)-(misses[a.id]??0)).slice(0,4);const used=new Set(weak.map(q=>q.id));const result=[...weak];for(const prefix of ['word:','audio:','tone:','gap:']){const q=pool.find(q=>q.id.startsWith(prefix)&&!used.has(q.id));if(q){result.push(q);used.add(q.id)}}return shuffle([...result,...pool.filter(q=>!used.has(q.id)).slice(0,10-result.length)])}
export function MixedQuiz({profile,onAnswer,onComplete}:{profile:string;onAnswer?:(correct:boolean)=>void;onComplete?:()=>void}){
 const answered=useRef(false),advanced=useRef(false)
 const [combo,setCombo]=useState(0)
 const key='mandarinlab:quiz-misses:v1:'+profile
 const [misses,setMisses]=useState(()=>load(key))
 const reviewKey=key+':schedule'
 const [reviews,setReviews]=useState(()=>readReviews(reviewKey))
 useEffect(()=>{try{localStorage.setItem(reviewKey,JSON.stringify(reviews))}catch{}},[reviewKey,reviews])
 const resultKey=key+':results'
 const [results,setResults]=useState(()=>readResults(resultKey))
 const [level,setLevel]=useState(()=>results.filter(x=>x.correct/x.total>=.8).length>=4?3:results.filter(x=>x.correct/x.total>=.8).length>=2?2:1)
 const [topic,setTopic]=useState('Mixed')
 const curriculum=['Greetings','Numbers','Family','At home','Food and drink','Daily conversation','Shopping']
 const mastered=new Set(results.filter(r=>r.total>=4&&r.correct/r.total>=.8&&r.topic).map(r=>r.topic))
 const [study,setStudy]=useState(false)
 const [items,setItems]=useState(()=>session(misses,level,topic,reviews))
 const [index,setIndex]=useState(0),[selected,setSelected]=useState<string|null>(null),[score,setScore]=useState(0),[hint,setHint]=useState(false),[audioError,setAudioError]=useState(false),[storageError,setStorageError]=useState(false),[skipped,setSkipped]=useState(0)
 const q=items[index]
 useEffect(()=>{answered.current=false;advanced.current=false},[index,items])
 useEffect(()=>()=>stopPronunciation(),[])
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(misses))}catch{setStorageError(true)}},[key,misses])
 function answer(value:string){if(selected!==null||!q||answered.current)return;answered.current=true;setSelected(value);const correct=value===q.answer;onAnswer?.(correct);setCombo(n=>correct?n+1:0);setReviews(old=>{const interval=correct?Math.min(30,Math.max(1,(old[q.id]?.interval??0)*2)):0;return {...old,[q.id]:{interval,due:Date.now()+(correct?interval*86400000:60000)}}});setScore(s=>s+Number(correct));setMisses(m=>{const next={...m};if(correct){if(next[q.id]>1)next[q.id]--;else delete next[q.id]}else next[q.id]=(next[q.id]??0)+1;return next})}
 function next(skip=false){if(advanced.current||!q||(!skip&&!answered.current))return;advanced.current=true;if(index===items.length-1){if(items.length-skipped-Number(skip)>0)onComplete?.();const nextResults=[...results,{correct:score,total:items.length-skipped-Number(skip),date:dateKey(new Date()),topic,level}].slice(-365);setResults(nextResults);try{localStorage.setItem(resultKey,JSON.stringify(nextResults))}catch{setStorageError(true)}}stopPronunciation();setIndex(i=>i+1);setSelected(null);setHint(false);setAudioError(false)}
 function restart(nextLevel=level,nextTopic=topic){answered.current=false;advanced.current=false;setCombo(0);setStudy(false);setLevel(nextLevel);setTopic(nextTopic);setItems(session(misses,nextLevel,nextTopic,reviews));setIndex(0);setSelected(null);setScore(0);setSkipped(0);setHint(false);setAudioError(false)}
 if(study)return <section className="lab-card"><small className="lab-kicker">LEARN BEFORE THE QUIZ</small><h2>{topic==='Mixed'?'Today’s vocabulary':topic}</h2><p>Read and listen, then test yourself.</p>{[...new Map(items.filter(q=>q.theme).map(q=>[q.hanzi,q])).values()].map(q=><div className="lab-skill" key={q.hanzi}><p className="lab-pinyin">{q.pinyin}</p><p className="lab-hanzi">{q.hanzi}</p><p>{q.english}</p><button disabled={!canPronounce(q.hanzi,'zh')} onClick={()=>void playPronunciation(q.hanzi,'zh')}>Listen</button></div>)}<button onClick={()=>{stopPronunciation();setStudy(false)}}>Start quiz</button></section>
 return <section className="lab-card"><small className="lab-kicker">DAILY QUIZ · OFFLINE</small><p>Level {level} · {topic}</p><p>{streak(results)} day quiz streak · {Object.values(reviews).filter(r=>r.due<=Date.now()).length} scheduled reviews due</p>{index===0&&selected===null&&<><button onClick={()=>setStudy(true)}>Study vocabulary first</button><details><summary>Beginner learning pathway</summary>{curriculum.map((t,i)=><button key={t} onClick={()=>{restart(1,t);setStudy(true)}}>{i+1}. {t} {mastered.has(t)?'✓ Passed':'· Not passed yet'}</button>)}</details></>}{index===0&&selected===null&&<div className="lab-actions"><label>Topic <select value={topic} onChange={e=>restart(level,e.target.value)}>{['Mixed',...new Set(mandarin.map(w=>w.theme))].map(t=><option key={t}>{t}</option>)}</select></label><label>Difficulty <select value={level} onChange={e=>restart(Number(e.target.value),topic)}><option value={1}>1 · Vocabulary</option><option value={2}>2 · Listening and tones</option><option value={3}>3 · Sentences</option></select></label></div>}{!q?<><div className="lab-quiz-finish"><span aria-hidden="true">{score>=items.length-skipped&&score>0?'🏆':'🌟'}</span><h2>{score}/{items.length-skipped} correct</h2><p>{items.length-skipped>0?score*10+(items.length-skipped-score)*3+20:0} XP earned this quiz</p></div><p>{Object.keys(misses).length} questions queued for revision.</p><p>{skipped} skipped · {results.length} recent quizzes completed</p><p>Learning streak: {streak(results)} days</p><p>{items.length-skipped>0&&score===items.length-skipped?'Excellent — try another quiz.':items.length-skipped>0&&score/(items.length-skipped)>=.8?'Good progress — revisit your mistakes.':'Keep practising — missed questions will return.'}</p>{results.length>0&&<p>Recent accuracy: {Math.round(100*results.reduce((a,x)=>a+x.correct,0)/results.reduce((a,x)=>a+x.total,0))}%</p>}<button onClick={()=>restart(items.length-skipped>0&&score/(items.length-skipped)>=.8?Math.min(3,level+1):level)}>Start next quiz</button></>:<><div className="lab-quiz-score"><span>Question {index+1}/{items.length}</span><strong>🔥 {combo} combo</strong><span>✓ {score}</span></div><progress value={index} max={items.length} aria-label="Quiz progress"/><h2>{q.prompt}</h2>{!q.audio&&!q.id.startsWith('gap:')&&<p className="lab-hanzi">{q.id.startsWith('tone:')?q.pinyin:q.hanzi}</p>}{q.audio&&<button onClick={async()=>setAudioError(!(await playPronunciation(q.hanzi,'zh')))}>Listen again</button>}{audioError&&<p role="status">Audio unavailable. Use the pinyin hint or skip.</p>}{!q.id.startsWith('tone:')&&(!q.id.startsWith('gap:')||selected!==null)&&<button onClick={()=>setHint(h=>!h)}>{hint?'Hide pinyin':'Show pinyin hint'}</button>}{hint&&<p className="lab-pinyin">{q.pinyin}</p>}<div className="lab-menu-items">{q.options.map(o=><button className={selected===null?'':o===q.answer?'lab-quiz-correct':selected===o?'lab-quiz-wrong':''} key={o} disabled={selected!==null} onClick={()=>answer(o)}><span>{o}</span>{selected!==null&&o===q.answer&&<span>✓</span>}{selected===o&&o!==q.answer&&<span>✗</span>}</button>)}</div>{selected!==null?<div className={selected===q.answer?'lab-quiz-result correct':'lab-quiz-result retry'} aria-live="polite"><h3>{selected===q.answer?'Correct! +10 XP':'Keep learning! +3 XP'}</h3>{selected!==q.answer&&<p>Correct answer: {q.answer}</p>}<p className="lab-pinyin">{q.pinyin}</p><p className="lab-hanzi">{q.hanzi}</p><p>{q.english}</p>{canPronounce(q.hanzi,'zh')&&<button onClick={()=>void playPronunciation(q.hanzi,'zh')}>Hear correct answer</button>}<button onClick={()=>next()}>Continue</button></div>:audioError&&<button onClick={()=>{setSkipped(s=>s+1);next(true)}}>Skip unavailable audio</button>}</>}{storageError&&<p role="status">Quiz revision could not be saved.</p>}</section>
}

export function QuizProgress({profile}:{profile:string}){
 const key='mandarinlab:quiz-misses:v1:'+profile
 const results=readResults(key+':results'),misses=load(key)
 const total=results.reduce((a,r)=>a+r.total,0),correct=results.reduce((a,r)=>a+r.correct,0)
 return <div className="lab-skill"><h3>Quiz progress</h3><p>{streak(results)} day streak · {results.length} recent quizzes</p><p>{total?Math.round(correct/total*100)+'% correct':'No completed quizzes yet'} · {Object.keys(misses).length} questions to revise</p><progress value={correct} max={total||1} aria-label="Recent quiz accuracy"/>{results.slice(-7).reverse().map((r,i)=><p key={i}>{r.date??'Earlier quiz'} · {r.correct}/{r.total} correct</p>)}</div>
}
