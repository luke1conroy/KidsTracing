import {useEffect,useState} from 'react'
import {canPronounce,playPronunciation} from './pronunciation'
const topics=['Ordering food','Family and home','Shopping','Travel','Daily routines','Free conversation']
type Summary={version:1;sessionId:string;vocabulary:{hanzi:string;pinyin:string;english:string}[];corrections:string[]}
export function parse(raw:string,id?:string):Summary{
 if(raw.length>20000)throw Error('Summary is too large.')
 const x=JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''))
 const valid=(v:unknown)=>typeof v==='string'&&v.trim().length>0&&v.length<=500
 if(x?.version!==1||typeof x.sessionId!=='string'||!/^session-[a-z0-9-]+$/.test(x.sessionId)|| (id&&x.sessionId!==id)||!Array.isArray(x.vocabulary)||x.vocabulary.length>30||!x.vocabulary.every((v:any)=>v&&valid(v.hanzi)&&valid(v.pinyin)&&valid(v.english))||!Array.isArray(x.corrections)||x.corrections.length>30||!x.corrections.every(valid))throw Error('Invalid summary or session ID.')
 return {version:1,sessionId:x.sessionId,vocabulary:x.vocabulary.map((v:any)=>({hanzi:v.hanzi,pinyin:v.pinyin,english:v.english})),corrections:x.corrections}
}
export function ChatGPTTutor({profile,known,review}:{profile:string;known:string[];review:string[]}){
 const key='mandarinlab:chatgpt:v1:'+profile
 const [history,setHistory]=useState<Summary[]>(()=>{try{const x=JSON.parse(localStorage.getItem(key)??'[]');return Array.isArray(x)?x.slice(0,100).map(v=>parse(JSON.stringify(v))):[]}catch{return []}})
 const [topic,setTopic]=useState(topics[0])
 const [level,setLevel]=useState('Beginner')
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
 const prompt='Act as my Mandarin tutor. Level: '+level+'. Topic: '+topic+'. Use natural standard Mandarin, slow speech, simplified characters, tone-marked pinyin and English explanations. Ask one question at a time, wait for my answer, correct grammar and explain tones without claiming precise pronunciation scoring. '+(share?'Known vocabulary: '+known.slice(0,30).join(', ')+'. Review: '+review.slice(0,20).join(', ')+'. Previously missed imported words: '+words.filter(([k])=>ratings[k]&&ratings[k].attempts>ratings[k].correct).slice(0,15).map(([,v])=>v.hanzi).join(', ')+'. Recent corrections: '+history.slice(0,3).flatMap(s=>s.corrections).slice(0,8).join('; ')+'. ':'')+'When I say finish, return only JSON matching this example, with actual vocabulary and corrections: '+JSON.stringify({version:1,sessionId:id,vocabulary:[{hanzi:'你好',pinyin:'nǐ hǎo',english:'hello'}],corrections:['Example correction']})
 async function copy(){try{localStorage.setItem(pendingKey,id);await navigator.clipboard.writeText(prompt);setStatus('Copied. Open ChatGPT, paste the prompt and start Voice.')}catch{setStatus('Select and copy the prompt manually.')}}
 async function sharePrompt(){
  try{localStorage.setItem(pendingKey,id);await navigator.share({title:'Mandarin tutor practice',text:prompt});setStatus('Prompt shared. Start a conversation in ChatGPT if selected.')}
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
 function save(){if(!preview||history.some(s=>s.sessionId===preview.sessionId))return;const next=[preview,...history].slice(0,100);try{localStorage.setItem(key,JSON.stringify(next));setHistory(next);setPreview(null);setRaw('');setStatus('Session saved locally.');setId(newId())}catch{setStatus('Could not save on this device.')}}
 return <section className="lab-card"><small className="lab-kicker">NO EXTRA API FEES</small><h2>Practise with ChatGPT</h2><p>Uses your existing ChatGPT access. Internet required. ChatGPT uses its own voice; available Mandarin recordings can be played here.</p><label>Topic <select value={topic} onChange={e=>setTopic(e.target.value)}>{topics.map(t=><option key={t}>{t}</option>)}</select></label><label>Level <select value={level} onChange={e=>setLevel(e.target.value)}>{['Beginner','Elementary','Intermediate'].map(t=><option key={t}>{t}</option>)}</select></label><label><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)}/> Include local learning progress in prompt</label><textarea aria-label="Tutor prompt" readOnly rows={8} value={prompt} style={{width:'100%'}}/><div className="lab-actions"><button onClick={()=>void copy()}>Copy tutor prompt</button><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Open ChatGPT</a>{typeof navigator.share==='function'&&<button onClick={()=>void sharePrompt()}>Share prompt…</button>}</div><p>Paste the prompt into ChatGPT, then start Voice. At the end, ask for the session summary in the same conversation.</p><button onClick={()=>void copyFinish()}>Copy finish request</button><h3>Import session feedback</h3><textarea aria-label="Session JSON" rows={5} value={raw} onChange={e=>{setRaw(e.target.value);setPreview(null)}} style={{width:'100%'}}/><div className="lab-actions"><button onClick={()=>void pasteSummary()}>Paste and review</button><button onClick={()=>inspect()}>Review pasted text</button></div>{preview&&<div><p>{preview.vocabulary.length} vocabulary items</p>{preview.vocabulary.map((v,i)=><p key={i}>{v.hanzi} · {v.pinyin} · {v.english}</p>)}{preview.corrections.map((c,i)=><p key={i}>{c}</p>)}<button onClick={save}>Save session</button></div>}<p role="status">{status}</p><h3>Personalised revision</h3><p>{words.length} imported words · {queue.length} due · self-rated recall</p>{current?<div className="lab-skill"><p>Say the Mandarin for:</p><h3>{current[1].english}</h3>{revealed===current[0]?<><p className="lab-hanzi" lang="zh-Hans">{current[1].hanzi}</p><p className="lab-pinyin">{current[1].pinyin}</p>{canPronounce(current[1].hanzi,'zh')&&<button onClick={()=>void playPronunciation(current[1].hanzi,'zh')}>Listen</button>}<div className="lab-actions"><button onClick={()=>rate(false)}>Again · 1 min</button><button onClick={()=>rate(true)}>Got it</button></div></>:<button onClick={()=>setRevealed(current[0])}>Reveal answer</button>}</div>:<p>{words.length?'All caught up. Come back when a review is due.':'Import tutor feedback to create your own revision deck.'}</p>}<h3>Recent corrections to practise</h3>{Array.from(new Set(history.flatMap(s=>s.corrections))).slice(0,10).map(c=><p key={c}>{c}</p>)}<h3>Saved sessions ({history.length})</h3>{history.map(s=><details key={s.sessionId}><summary>{s.vocabulary.length} words · {s.corrections.length} corrections</summary>{s.vocabulary.map((v,i)=><div key={i}><p>{v.hanzi} · {v.pinyin} · {v.english}</p>{canPronounce(v.hanzi,'zh')&&<button onClick={()=>void playPronunciation(v.hanzi,'zh')}>Listen</button>}</div>)}{s.corrections.map((c,i)=><p key={i}>{c}</p>)}</details>)}</section>
}
