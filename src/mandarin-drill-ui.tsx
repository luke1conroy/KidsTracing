import {useState} from 'react'
import {sentences,toneQuestions,toneLabels,sentenceMatches,tileOrder} from './mandarin-drills'
import {canPronounce,playPronunciation} from './pronunciation'

function prioritiseTones(errors:Record<string,number>){
 const weight=(tone:number)=>Object.entries(errors).reduce((sum,[pair,count])=>sum+(pair.startsWith(tone+':')?count:0),0)
 return [...toneQuestions].sort((a,b)=>weight(b.tone)-weight(a.tone))
}

export function ToneDrill({onAnswer,toneErrors}:{toneErrors:Record<string,number>;onAnswer:(correct:boolean,expected:number,selected:number)=>void}){
 const [index,setIndex]=useState(0)
 const [answer,setAnswer]=useState<number|null>(null)
 const [correct,setCorrect]=useState(0)
 const [finished,setFinished]=useState(false)
 const [questions,setQuestions]=useState(()=>prioritiseTones(toneErrors))
 const q=questions[index]
 if(finished)return <section className="lab-card"><h2>Session complete</h2><p>{correct} of {questions.length} correct</p><button onClick={()=>{setQuestions(prioritiseTones(toneErrors));setIndex(0);setAnswer(null);setCorrect(0);setFinished(false)}}>Practise again</button></section>
 return <section className="lab-card">
  <small>Tone recognition · {index+1}/{questions.length}</small>
  <h2 lang="zh-Latn-pinyin">{q.pinyin}</h2>
  <p>Which tone does the pinyin mark represent?</p>
  {canPronounce(q.hanzi,'zh')&&<button onClick={()=>void playPronunciation(q.hanzi,'zh')}>Listen</button>}
  <div className="lab-actions">{toneLabels.map((label,i)=><button key={i} disabled={answer!==null} onClick={()=>{setAnswer(i);onAnswer(i===q.tone,q.tone,i);if(i===q.tone)setCorrect(n=>n+1)}}>{label}</button>)}</div>
  {answer!==null&&<div role="status"><p>{answer===q.tone?'Correct!':'Correct answer: '+toneLabels[q.tone]}</p><p lang="zh-Hans">{q.hanzi} · <span lang="en">{q.meaning}</span></p><button onClick={()=>{if(index===questions.length-1)setFinished(true);else{setIndex(i=>i+1);setAnswer(null)}}}>Next</button></div>}
  <p>Third tone is often low in connected speech. This drill tests written tone recognition, not spoken accuracy.</p>
 </section>
}

export function SentenceDrill({onAnswer,grammarErrors}:{grammarErrors:Record<string,number>;onAnswer:(correct:boolean,pattern:string)=>void}){
 const [index,setIndex]=useState(0)
 const [chosen,setChosen]=useState<number[]>([])
 const [checked,setChecked]=useState(false)
 const [score,setScore]=useState(0)
 const [finished,setFinished]=useState(false)
 const [questions,setQuestions]=useState(()=>[...sentences].sort((a,b)=>(grammarErrors[b.pattern]??0)-(grammarErrors[a.pattern]??0)))
 const q=questions[index]
 const order=tileOrder(q.tokens.length,index+1)
 const matches=sentenceMatches(q.tokens,chosen.map(i=>q.tokens[i]))
 if(finished)return <section className="lab-card"><h2>Session complete</h2><p>{score} of {questions.length} correct on the first submitted attempt.</p><button onClick={()=>{setQuestions([...sentences].sort((a,b)=>(grammarErrors[b.pattern]??0)-(grammarErrors[a.pattern]??0)));setIndex(0);setChosen([]);setChecked(false);setScore(0);setFinished(false)}}>Practise again</button></section>
 return <section className="lab-card">
  <small>Sentence builder · {index+1}/{questions.length}</small>
  <h2>{q.english}</h2>
  <p>Tap the Chinese words in order.</p>
  <div className="lab-answer" aria-label="Your sentence">{chosen.length?chosen.map((id,i)=><button lang="zh-Hans" key={id} disabled={checked} onClick={()=>setChosen(ids=>ids.filter((_,j)=>j!==i))}><span className="lab-pinyin" lang="zh-Latn-pinyin">{q.tokenPinyin[id]}</span><span>{q.tokens[id]}</span></button>):<span>Build your sentence here</span>}</div>
  <div className="lab-actions">{order.map(id=><button lang="zh-Hans" key={id} disabled={checked||chosen.includes(id)} onClick={()=>setChosen(ids=>[...ids,id])}><span className="lab-pinyin" lang="zh-Latn-pinyin">{q.tokenPinyin[id]}</span><span>{q.tokens[id]}</span></button>)}</div>
  {!checked?<div className="lab-actions"><button onClick={()=>setChosen([])}>Clear</button><button disabled={chosen.length!==q.tokens.length} onClick={()=>{setChecked(true);onAnswer(matches,q.pattern);if(matches)setScore(n=>n+1)}}>Check</button></div>:<div role="status"><p>{matches?'Correct!':'Not quite. Here is the target sentence:'}</p><p className="lab-hanzi" lang="zh-Hans">{q.tokens.join('')}</p><p lang="zh-Latn-pinyin">{q.pinyin}</p><p>{q.patternLabel}</p><button onClick={()=>{if(index===questions.length-1)setFinished(true);else{setIndex(i=>i+1);setChosen([]);setChecked(false)}}}>Next</button></div>}
  <p>Say the completed sentence aloud. Other natural translations may exist; this exercise practises the target pattern.</p>
 </section>
}
