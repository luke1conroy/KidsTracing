import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {LINE,LETTER_A,TREE,pointOn,closeTo,moveStroke} from './trace'
import {celebrate,prepareCelebration,stopPendingCelebration} from './celebration'
import './style.css'

type Exercise='letter'|'line'|'chinese'|'tree'
type State={stroke:number;progress:number}
function App(){
 const el=useRef<SVGSVGElement>(null)
 const dialog=useRef<HTMLDialogElement>(null)
 const active=useRef<number|null>(null)
 const position=useRef<State>({stroke:0,progress:0})
 const [state,setState]=useState<State>(position.current)
 const [exercise,setExercise]=useState<Exercise>('letter')
 const [hint,setHint]=useState(false)
 const [sound,setSound]=useState(true)
 const isChinese=exercise==='chinese'||exercise==='tree'
 const strokes=exercise==='letter'?LETTER_A:exercise==='tree'?TREE:LINE
 const treeDirections=['Across to the right','Straight down','Down to the left','Down to the right']
 const tolerance=exercise==='letter'||exercise==='tree'?25:36
 const done=state.stroke===strokes.length
 useEffect(()=>{if(done&&!dialog.current?.open)dialog.current?.showModal()},[done])
 const current=strokes[state.stroke]
 function select(which:Exercise){setExercise(which);reset()}
 const start=current?pointOn(current,state.progress):null
 function coords(event:React.PointerEvent<SVGSVGElement>){
  const node=el.current
  const matrix=node?.getScreenCTM()
  if(!node||!matrix) return null
  const p=node.createSVGPoint()
  p.x=event.clientX;p.y=event.clientY
  return p.matrixTransform(matrix.inverse())
 }
 function apply(e:React.PointerEvent<SVGSVGElement>){
  if(e.pointerId!==active.current) return
  const {stroke,progress}=position.current
  const p=coords(e)
  if(!p||!strokes[stroke]) return
  const next=moveStroke(strokes[stroke],progress,p,tolerance)
  if(next===progress) return
  if(next===1){
   active.current=null
   if(sound&&stroke+1===strokes.length)celebrate()
  }
  position.current=next===1?{stroke:stroke+1,progress:0}:{stroke,progress:next}
  setState(position.current)
 }
 function reset(){
  stopPendingCelebration()
  if(dialog.current?.open)dialog.current.close()
  active.current=null;position.current={stroke:0,progress:0};setState(position.current);setHint(false)
 }
 return <main>
  <header className="controls">
   <div className="badge">✏️ KidsTracing</div>
   <button className="sound" type="button" aria-label="Celebration sound" aria-pressed={sound} onClick={()=>{if(!sound)prepareCelebration();else stopPendingCelebration();setSound(!sound)}}>Sound {sound?'on':'off'}</button>
  </header>
  <nav aria-label="Choose an exercise">
   <button aria-pressed={exercise==='letter'} onPointerUp={e=>{if(e.pointerType==='touch')select('letter')}} onClick={()=>select('letter')}>Letter A</button>
   <button aria-pressed={exercise==='line'} onPointerUp={e=>{if(e.pointerType==='touch')select('line')}} onClick={()=>select('line')}>Line</button>
   <button aria-pressed={isChinese} onPointerUp={e=>{if(e.pointerType==='touch'&&!isChinese)select('tree')}} onClick={()=>{if(!isChinese)select('tree')}}>Chinese</button>
  </nav>
  {isChinese&&<nav className="characters" aria-label="Choose a Chinese character">
   <button aria-pressed={exercise==='chinese'} onPointerUp={e=>{if(e.pointerType==='touch')select('chinese')}} onClick={()=>select('chinese')}><span lang="zh">一</span> · one</button>
   <button aria-pressed={exercise==='tree'} onPointerUp={e=>{if(e.pointerType==='touch')select('tree')}} onClick={()=>select('tree')}><span lang="zh">木</span> · tree</button>
  </nav>}
  <h1>{exercise==='letter'?'Trace the letter A':isChinese?<span lang="zh">{exercise==='tree'?'木':'一'}</span>:'Trace the line'}</h1>
  {isChinese&&<p className="translation"><span lang="zh-Latn-pinyin">{exercise==='tree'?'mù':'yī'}</span><span lang="en">{exercise==='tree'?'tree / wood':'one'}</span></p>}
  <p>{done?'You did it!':exercise==='tree'?treeDirections[state.stroke]+'. Start at the green dot.':'Start at the green dot. Follow the arrow.'}</p>
  <div className="card">
   <svg ref={el} viewBox="0 0 300 180" aria-label="Trace from the green dot"
   onPointerDown={e=>{
    if(active.current!==null||e.button!==0) return
    const s=strokes[position.current.stroke],p=coords(e)
    if(!p||!s) return
    if(!closeTo(p,pointOn(s,position.current.progress),tolerance)){setHint(true);return}
    if(sound)prepareCelebration()
    setHint(false);active.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId)
   }}
   onPointerMove={apply}
   onPointerUp={e=>{if(sound&&active.current===e.pointerId)prepareCelebration();apply(e);if(active.current===e.pointerId)active.current=null}}
   onPointerCancel={e=>{if(active.current===e.pointerId)active.current=null}}
   onLostPointerCapture={e=>{if(active.current===e.pointerId)active.current=null}}>
    {strokes.map(({a,b},i)=><line key={'track'+i} x1={a.x} x2={b.x} y1={a.y} y2={b.y} stroke="#b3a5db" strokeWidth="9" strokeLinecap="round" strokeDasharray="1 15"/>)}
    {strokes.map((s,i)=>{
     const p=i<state.stroke?1:i===state.stroke?state.progress:0
     const {x,y}=pointOn(s,p)
     return p>0?<line key={'ink'+i} x1={s.a.x} y1={s.a.y} x2={x} y2={y} stroke="#208655" strokeWidth="11" strokeLinecap="round"/>:null
    })}
    {start&&current&&<g>
     <circle cx={start.x} cy={start.y} r="10" fill="#208655"/>
     <g transform={`translate(${start.x} ${start.y}) rotate(${Math.atan2(current.b.y-current.a.y,current.b.x-current.a.x)*180/Math.PI})`}>
      <path d="M17 0h19m-7-7 7 7-7 7" className="arrow" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
     </g>
    </g>}
    <path d="m254 82 5.3 11 12.2 1.8-8.8 8.6 2 12.1-10.7-5.8-10.7 5.8 2-12.1-8.8-8.6 12.2-1.8z" transform={strokes.length===1?'translate(22 0)':'translate(0 1)'} fill={done?'#ffbf35':'#fff4cf'} stroke="#a46300" strokeWidth="2"/>
   </svg>
  </div>
  <p className="result" role="status">{done?'⭐ Star earned!':hint?'Try the green dot.':strokes.length>1?`Stroke ${state.stroke+1} of ${strokes.length}`:'\u00a0'}</p>
  <button onPointerUp={e=>{if(e.pointerType==='touch')reset()}} onClick={reset}>Try again</button>
  <dialog ref={dialog} className="reward" aria-labelledby="reward-title">
   <div className="burst" aria-hidden="true">{Array.from({length:16},(_,i)=><i key={i} style={{'--angle':i*22.5+'deg','--color':['#f4af25','#8b55e3','#e86876','#37a77a'][i%4],'--distance':(88+i%3*20)+'px'} as React.CSSProperties}/>)}</div>
   <svg className="reward-star" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 63.6 34.8 95 39.2 72 61.5 77.5 93 50 78 22.5 93 28 61.5 5 39.2 36.4 34.8Z" fill="#ffcd45" stroke="#ae6800" strokeWidth="4" strokeLinejoin="round"/></svg>
   <h2 id="reward-title">Great job!</h2>
   <p>You earned a star.</p>
   <button type="button" autoFocus onPointerUp={e=>{if(e.pointerType==='touch')reset()}} onClick={reset}>Trace again</button>
  </dialog>
 </main>
}
createRoot(document.getElementById('root')!).render(<App/>)

