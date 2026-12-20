import {useState} from 'react'
import {scenarios} from './mandarin-scenarios'
export function ConversationDrill({onAnswer}:{onAnswer:()=>void}){
 const [scenario,setScenario]=useState(0)
 const [index,setIndex]=useState(0)
 const [answer,setAnswer]=useState<number|null>(null)
 const [score,setScore]=useState(0)
 const [finished,setFinished]=useState(false)
 const [hint,setHint]=useState(false)
 const s=scenarios[scenario]
 const q=s.turns[index]
 function reset(i:number){setScenario(i);setIndex(0);setAnswer(null);setScore(0);setFinished(false);setHint(false)}
 return <section className="lab-card">
 <h2>Conversation practice</h2><p>Scripted role-play · offline</p>
 <nav aria-label="Conversation scenario">{scenarios.map((item,i)=><button key={item.title} aria-pressed={i===scenario} onClick={()=>reset(i)}>{item.title}</button>)}</nav>
 {finished?<><h3>Scenario complete</h3><p>{score} of {s.turns.length} replies correct</p><button onClick={()=>reset(scenario)}>Repeat scenario</button></>:<>
 <small>Turn {index+1}/{s.turns.length}</small>
 <p className="lab-hanzi" lang="zh-Hans">{q.prompt}</p>
 <button onClick={()=>setHint(v=>!v)}>{hint?'Hide translation':'Show translation'}</button>
 {hint&&<p>{q.pinyin} · {q.meaning}</p>}
 <p>Say this aloud, then select the matching reply: <strong>{q.reply}</strong></p>
 <div className="lab-actions">{q.choices.map((choice,i)=><button lang="zh-Hans" key={choice} disabled={answer!==null} onClick={()=>{setAnswer(i);onAnswer();if(i===q.correct)setScore(n=>n+1)}}>{choice}</button>)}</div>
 {answer!==null&&<div role="status"><p>{answer===q.correct?'Correct!':'Correct reply:'}</p><p lang="zh-Hans">{q.choices[q.correct]}</p><p>{q.replyPinyin}</p><p>{q.note}</p><button onClick={()=>{if(index+1===s.turns.length)setFinished(true);else{setIndex(i=>i+1);setAnswer(null);setHint(false)}}}>Next</button></div>}
 </>}
 <p>This activity checks selected replies, not speech. It is not a live AI conversation.</p>
 </section>
}
