import {useState} from 'react'
import {mandarin} from './mandarin'
import {canPronounce,playPronunciation,stopPronunciation} from './pronunciation'
import {listeningOptions} from './mandarin-learning'

const available=mandarin.filter(c=>canPronounce(c.word,'zh'))
export function ListeningDrill({onAnswer}:{onAnswer:(correct:boolean)=>void}){
 const [index,setIndex]=useState(0)
 const [heard,setHeard]=useState(false)
 const [answer,setAnswer]=useState<string|null>(null)
 const [error,setError]=useState('')
 const [score,setScore]=useState(0)
 const [finished,setFinished]=useState(false)
 const [offset,setOffset]=useState(0)
 const count=Math.min(10,available.length)
 const targetIndex=(offset+index)%Math.max(1,available.length)
 const target=available[targetIndex]
 const options=listeningOptions(available,targetIndex)
 async function listen(){
  if(!target)return
  setError('')
  if(await playPronunciation(target.word,'zh'))setHeard(true)
  else setError('Audio could not play. Try again.')
 }
 if(!target||options.length<2)return <section className="lab-card"><p>Not enough bundled recordings for this exercise.</p></section>
 if(finished)return <section className="lab-card"><h2>Listening session complete</h2><p>{score} of {count} correct</p><button onClick={()=>{setOffset(n=>(n+count)%available.length);setIndex(0);setHeard(false);setAnswer(null);setScore(0);setError('');setFinished(false)}}>Next session</button></section>
 return <section className="lab-card">
  <small>Listening · {index+1}/{count}</small>
  <h2>What did you hear?</h2>
  <button onClick={()=>void listen()}>Play Mandarin audio</button>
  {error&&<p role="status">{error}</p>}
  <div className="lab-actions">{options.map(option=><button key={option.word} disabled={!heard||answer!==null} onClick={()=>{setAnswer(option.word);const correct=option.word===target.word;if(correct)setScore(n=>n+1);onAnswer(correct)}}>{option.english}</button>)}</div>
  {answer!==null&&<div role="status"><p>{answer===target.word?'Correct!':'Correct answer: '+target.english}</p><p className="lab-hanzi" lang="zh-Hans">{target.word}</p><p>{target.pinyin}</p><button onClick={()=>{stopPronunciation();if(index+1===count)setFinished(true);else{setIndex(n=>n+1);setHeard(false);setAnswer(null);setError('')}}}>Next</button></div>}
 </section>
}
