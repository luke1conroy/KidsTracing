import React,{useEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {LINE,LETTER_A,LETTER_B,LETTER_C,TREE,pointOn,closeTo,moveStroke,ink,direction} from './trace'
import {chinesePractice,guidedCharacters,guidedWords,type ChineseMode} from './chinese-practice'
import mandarinLicense from './mandarin-license.txt?raw'
import licensedStrokeData from './mandarin-data.json?raw'
import {numberStrokes} from './numbers'
import {shapes} from './shapes'
import {celebrate,prepareCelebration,stopPendingCelebration} from './celebration'
import './style.css'

type Exercise='letter'|'letterB'|'letterC'|'shapes'|'chinese'|'numbers'
const licenseDownload='data:text/plain;charset=utf-8,'+encodeURIComponent(mandarinLicense)
const dataDownload='data:application/json;charset=utf-8,'+encodeURIComponent(licensedStrokeData)
type State={stroke:number;progress:number}
const progressKey='kidstracing:completed:v1'
function readCompletions():Record<string,true>{
 try{
  const saved:unknown=JSON.parse(localStorage.getItem(progressKey)??'{}')
  if(!saved||typeof saved!=='object'||Array.isArray(saved))return {}
  return Object.fromEntries(Object.entries(saved).filter(([id,value])=>/^(letters|numbers|shapes|chinese):/.test(id)&&value===true))
 }catch{return {}}
}
function App(){
 const el=useRef<SVGSVGElement>(null)
 const dialog=useRef<HTMLDialogElement>(null)
 const cardPicker=useRef<HTMLDialogElement>(null)
 const active=useRef<number|null>(null)
 const position=useRef<State>({stroke:0,progress:0})
 const [state,setState]=useState<State>(position.current)
 const [exercise,setExercise]=useState<Exercise>('letter')
 const [hint,setHint]=useState(false)
 const [sound,setSound]=useState(true)
 const [numberValue,setNumber]=useState(1)
 const [theme,setTheme]=useState('All topics')
 const [wordValue,setWord]=useState('一')
 const [chineseMode,setChineseMode]=useState<ChineseMode>('characters')
 const [shapeIndex,setShape]=useState(0)
 const [cardSearch,setCardSearch]=useState('')
 const [completed,setCompleted]=useState(readCompletions)
 useEffect(()=>{try{localStorage.setItem(progressKey,JSON.stringify(completed))}catch{}},[completed])
 const isChinese=exercise==='chinese'
 const isNumber=exercise==='numbers'
 const isShape=exercise==='shapes'
 const catalog=chineseMode==='characters'?guidedCharacters:guidedWords
 const themes=['All topics',...new Set(catalog.map(entry=>entry.theme))]
 const word=catalog.find(entry=>entry.word===wordValue)??catalog[0]
 const words=theme==='All topics'?catalog:catalog.filter(entry=>entry.theme===theme)
 const characters=[...word.word]
 const groups=useMemo(()=>chinesePractice(word.word),[word.word])
 const shape=shapes[shapeIndex]
 const letters={letter:{label:'A',strokes:LETTER_A},letterB:{label:'B',strokes:LETTER_B},letterC:{label:'C',strokes:LETTER_C}}
 const letter=exercise in letters?letters[exercise as keyof typeof letters]:null
 const strokes=useMemo(()=>letter?.strokes??(isChinese?groups.flat():isNumber?numberStrokes(numberValue):shape.strokes),[letter?.strokes,isChinese,groups,isNumber,numberValue,shape.strokes])
 const offsets=groups.map((_,i)=>groups.slice(0,i).reduce((sum,g)=>sum+g.length,0))
 const visibleCharacter=offsets.reduce((last,offset,i)=>state.stroke>=offset?i:last,0)
 const visibleStrokeOffset=isChinese?offsets[visibleCharacter]:0
 const visibleStrokes=isChinese?groups[visibleCharacter]:strokes
 const activeStrokeOnBoard=state.stroke-visibleStrokeOffset
 const treeDirections=['Across to the right','Straight down','Down to the left','Down to the right']
 const tolerance=isChinese?(characters[visibleCharacter]==='一'?32:24):isNumber?20:letter?25:32
 const done=strokes.length>0&&state.stroke===strokes.length
 useEffect(()=>{if(done&&!dialog.current?.open)dialog.current?.showModal()},[done])
 const current=strokes[state.stroke]
 function select(which:Exercise){setExercise(which);reset()}
 function selectChineseMode(mode:ChineseMode){
  if(chineseMode===mode)return
  setChineseMode(mode)
  setTheme('All topics')
  setWord(mode==='characters'?'一':guidedWords.find(item=>item.word==='你好')?.word??guidedWords[0].word)
  reset()
 }
 const start=current?pointOn(current,state.progress):null
 const deck=isNumber?Array.from({length:100},(_,i)=>({id:String(i+1),face:String(i+1),caption:''})):
  isChinese?catalog.map(item=>({id:item.word,face:item.word,caption:item.pinyin+' · '+item.english})):
  isShape?shapes.map((item,i)=>({id:String(i),face:item.name,caption:''})):
  Object.entries(letters).map(([id,item])=>({id,face:item.label,caption:''}))
 const selectedCard=isNumber?String(numberValue):isChinese?wordValue:isShape?String(shapeIndex):exercise
 const category=isNumber?'numbers':isChinese?'chinese':isShape?'shapes':'letters'
 const completionId=(id:string)=>category+':'+(isShape?(shapes[Number(id)]?.name??id):id)
 const completedNow=completed[completionId(selectedCard)]
 const normalize=(text:string)=>text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim()
 const searched=normalize(cardSearch)
 const visibleCards=searched?deck.filter(card=>isNumber?card.id.includes(searched):normalize(card.face+' '+card.caption).includes(searched)):deck
 function openCards(){
  if(!cardPicker.current?.open){setCardSearch('');cardPicker.current?.showModal()}
 }
 function pickCard(id:string){
  if(!cardPicker.current?.open)return
  cardPicker.current.close()
  if(isNumber)setNumber(Number(id))
  else if(isChinese){setTheme('All topics');setWord(id)}
  else if(isShape)setShape(Number(id))
  else setExercise(id as Exercise)
  reset()
 }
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
   if(stroke+1===strokes.length){
    const id=completionId(selectedCard)
    setCompleted(previous=>previous[id]?previous:{...previous,[id]:true})
    if(sound)celebrate()
   }
  }
  position.current=next===1?{stroke:stroke+1,progress:0}:{stroke,progress:next}
  setState(position.current)
 }
 function reset(){
  stopPendingCelebration()
  if(dialog.current?.open)dialog.current.close()
  active.current=null;position.current={stroke:0,progress:0};setState(position.current);setHint(false)
 }
 return <main className={isChinese?'chinese-mode':undefined}>
  <header className="controls">
   <div className="badge">✏️ KidsTracing</div>
   <button className="sound" type="button" aria-label="Celebration sound" aria-pressed={sound} onClick={()=>{if(!sound)prepareCelebration();else stopPendingCelebration();setSound(!sound)}}>Sound {sound?'on':'off'}</button>
  </header>
  <nav className="sections" aria-label="Choose an exercise">
   <button aria-pressed={!!letter} onPointerUp={e=>{if(e.pointerType==='touch'&&!letter)select('letter')}} onClick={()=>{if(!letter)select('letter')}}>Letters</button>
   <button aria-pressed={isNumber} onPointerUp={e=>{if(e.pointerType==='touch'&&!isNumber)select('numbers')}} onClick={()=>{if(!isNumber)select('numbers')}}>Numbers</button>
   <button aria-pressed={isChinese} onPointerUp={e=>{if(e.pointerType==='touch'&&!isChinese)select('chinese')}} onClick={()=>{if(!isChinese)select('chinese')}}>Chinese</button>
   <button aria-pressed={isShape} onPointerUp={e=>{if(e.pointerType==='touch'&&!isShape)select('shapes')}} onClick={()=>{if(!isShape)select('shapes')}}>Shapes</button>
  </nav>
  {letter&&<nav className="characters" aria-label="Choose a letter">
   {Object.entries(letters).map(([id,{label}])=><button key={id} aria-pressed={exercise===id} onPointerUp={e=>{if(e.pointerType==='touch')select(id as Exercise)}} onClick={()=>select(id as Exercise)}>{label}</button>)}
  </nav>}
  {isNumber&&<div className="pickers" aria-label="Number exercises">
   <label>Choose a number<select value={numberValue} onChange={e=>{setNumber(Number(e.target.value));reset()}}>
    {Array.from({length:100},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}
   </select></label>
  </div>}
  {isShape&&<div className="pickers">
   <label>Choose a shape<select value={shapeIndex} onChange={e=>{setShape(Number(e.target.value));reset()}}>
    {shapes.map((item,i)=><option key={item.name} value={i}>{item.name}</option>)}
   </select></label>
  </div>}
  {isChinese&&<nav className="chinese-modes" aria-label="Chinese practice">
   <button type="button" aria-pressed={chineseMode==='characters'} onClick={()=>selectChineseMode('characters')}>Characters</button>
   <button type="button" aria-pressed={chineseMode==='words'} onClick={()=>selectChineseMode('words')}>Words</button>
  </nav>}
  {isChinese&&<div className="pickers chinese-pickers">
   <label>Topic<select value={theme} onChange={e=>{
    const value=e.target.value
    setTheme(value)
    if(value!=='All topics'&&word.theme!==value){const next=catalog.find(entry=>entry.theme===value);if(next)setWord(next.word)}
    reset()
   }}>{themes.map(item=><option key={item}>{item}</option>)}</select></label>
   <label>{chineseMode==='characters'?'Chinese character':'Chinese word'}<select value={wordValue} onChange={e=>{setWord(e.target.value);reset()}}>
    {words.map(item=><option key={item.word} value={item.word}>{item.word} · {item.english}</option>)}
   </select></label>
  </div>}
  <button className="card-open" aria-haspopup="dialog" onClick={openCards}>Choose a card</button>
  <h1>{letter?'Trace the letter '+letter.label:isChinese?<span lang="zh-Hans" aria-label={word.word}>{characters.map((character,i)=><span key={i} className={characters.length>1&&i===visibleCharacter?'word-active':undefined}>{character}</span>)}</span>:isNumber?'Trace '+numberValue:'Trace: '+shape.name}</h1>
  {completedNow&&<span className="completion-badge" aria-label="Previously completed">★ Completed</span>}
  {isChinese&&<p className="translation"><span lang="zh-Latn-pinyin">{word.pinyin}</span><span lang="en">{word.english}</span></p>}
  {isChinese&&characters.length>1&&<p className="word-step" aria-live="polite">Character {visibleCharacter+1} of {characters.length}: <span lang="zh-Hans">{characters[visibleCharacter]}</span></p>}
  <p>{done?'You did it!':isChinese&&characters[visibleCharacter]==='木'?treeDirections[activeStrokeOnBoard]+'. Start at the green dot.':isNumber&&numberValue>=10?'Start at the green dot. Trace left to right.':'Start at the green dot. Follow the arrow.'}</p>
  <div className="card">
   <svg ref={el} viewBox={isChinese?'0 -27 300 234':'0 0 300 180'} aria-label="Trace from the green dot"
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
    {visibleStrokes.map((s,i)=><polyline key={'track'+i} points={ink(s)} fill="none" stroke="#b3a5db" strokeWidth={isChinese?7:9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 15"/>)}
    {visibleStrokes.map((s,i)=>{
     const p=i<activeStrokeOnBoard?1:i===activeStrokeOnBoard?state.progress:0
     return p>0?<polyline key={'ink'+i} points={ink(s,p)} fill="none" stroke="#208655" strokeWidth={isChinese?9:11} strokeLinecap="round" strokeLinejoin="round"/>:null
    })}
    {start&&current&&<g>
     <circle cx={start.x} cy={start.y} r="10" fill="#208655"/>
     <g transform={`translate(${start.x} ${start.y}) rotate(${direction(current,state.progress)})`}>
      <path d="M17 0h19m-7-7 7 7-7 7" className="arrow" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
     </g>
    </g>}
    {(letter||isShape&&strokes===LINE)&&<path d="m254 82 5.3 11 12.2 1.8-8.8 8.6 2 12.1-10.7-5.8-10.7 5.8 2-12.1-8.8-8.6 12.2-1.8z" transform={isShape?'translate(22 0)':'translate(0 1)'} fill={done?'#ffbf35':'#fff4cf'} stroke="#a46300" strokeWidth="2"/>}
   </svg>
  </div>
  <p className="result" role="status">{done?'⭐ Star earned!':hint?'Try the green dot.':visibleStrokes.length>1?`Stroke ${activeStrokeOnBoard+1} of ${visibleStrokes.length}`:'\u00a0'}</p>
  <button onPointerUp={e=>{if(e.pointerType==='touch')reset()}} onClick={reset}>Try again</button>
  <details className="credits"><summary>Stroke data and licence</summary><p>Chinese stroke guides are adapted from Make Me a Hanzi under the Arphic Public License for offline use.</p><p><a download="ARPHICPL.TXT" href={licenseDownload}>Download the licence</a> · <a download="mandarin-data.json" href={dataDownload}>Download the stroke data</a></p><pre>{mandarinLicense}</pre></details>
  <dialog ref={cardPicker} className="card-picker" aria-labelledby="card-picker-title">
   <div className="picker-header"><h2 id="card-picker-title">Choose a card</h2><button autoFocus type="button" className="picker-close" aria-label="Close cards" onClick={()=>cardPicker.current?.close()}>Close</button></div>
   {(isNumber||isChinese)&&<label className="card-search">{isNumber?'Find a number':chineseMode==='characters'?'Find a character':'Find a word'}
    <input type="search" inputMode={isNumber?'numeric':'search'} value={cardSearch} onChange={e=>setCardSearch(e.target.value)} placeholder={isNumber?'Try 25':'Try tree or mù'}/>
   </label>}
   <div className={`card-grid ${isChinese?'word-cards':''} ${isShape?'shape-cards':''}`}>
    {visibleCards.map(card=><button type="button" key={card.id} aria-pressed={selectedCard===card.id} onClick={()=>pickCard(card.id)}>
      <span lang={isChinese?'zh-Hans':undefined}>{card.face}</span>{completed[completionId(card.id)]&&<span className="card-star" role="img" aria-label="Completed">★</span>}{card.caption&&<small>{card.caption}</small>}
    </button>)}
   </div>
   {!visibleCards.length&&<p>No cards match. Try another search.</p>}
  </dialog>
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

