import {useState} from 'react'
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
 const [raw,setRaw]=useState('')
 const [preview,setPreview]=useState<Summary|null>(null)
 const [status,setStatus]=useState('')
 const prompt='Act as my Mandarin tutor. Level: '+level+'. Topic: '+topic+'. Use natural standard Mandarin, slow speech, simplified characters, tone-marked pinyin and English explanations. Ask one question at a time, wait for my answer, correct grammar and explain tones without claiming precise pronunciation scoring. '+(share?'Known vocabulary: '+known.slice(0,30).join(', ')+'. Review: '+review.slice(0,20).join(', ')+'. Recent corrections: '+history.slice(0,3).flatMap(s=>s.corrections).slice(0,8).join('; ')+'. ':'')+'When I say finish, return only JSON matching this example, with actual vocabulary and corrections: '+JSON.stringify({version:1,sessionId:id,vocabulary:[{hanzi:'你好',pinyin:'nǐ hǎo',english:'hello'}],corrections:['Example correction']})
 async function copy(){try{localStorage.setItem(pendingKey,id);await navigator.clipboard.writeText(prompt);setStatus('Copied. Open ChatGPT, paste the prompt and start Voice.')}catch{setStatus('Select and copy the prompt manually.')}}
 function inspect(){try{const x=parse(raw,id);if(history.some(s=>s.sessionId===x.sessionId))throw Error('Session already saved.');setPreview(x);setStatus('Review the summary before saving.')}catch(e){setPreview(null);setStatus(e instanceof Error?e.message:'Invalid summary.')}}
 function save(){if(!preview||history.some(s=>s.sessionId===preview.sessionId))return;const next=[preview,...history].slice(0,100);try{localStorage.setItem(key,JSON.stringify(next));setHistory(next);setPreview(null);setRaw('');setStatus('Session saved locally.');const nextId=newId();setId(nextId);localStorage.setItem(pendingKey,nextId)}catch{setStatus('Could not save on this device.')}}
 return <section className="lab-card"><small className="lab-kicker">NO EXTRA API FEES</small><h2>Practise with ChatGPT</h2><p>Uses your existing ChatGPT access. Internet required. ChatGPT uses its own voice; available Mandarin recordings can be played here.</p><label>Topic <select value={topic} onChange={e=>setTopic(e.target.value)}>{topics.map(t=><option key={t}>{t}</option>)}</select></label><label>Level <select value={level} onChange={e=>setLevel(e.target.value)}>{['Beginner','Elementary','Intermediate'].map(t=><option key={t}>{t}</option>)}</select></label><label><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)}/> Include local learning progress in prompt</label><textarea aria-label="Tutor prompt" readOnly rows={8} value={prompt} style={{width:'100%'}}/><div className="lab-actions"><button onClick={()=>void copy()}>Copy tutor prompt</button><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Open ChatGPT</a></div><h3>Import session feedback</h3><textarea aria-label="Session JSON" rows={5} value={raw} onChange={e=>{setRaw(e.target.value);setPreview(null)}} style={{width:'100%'}}/><button onClick={inspect}>Review summary</button>{preview&&<div><p>{preview.vocabulary.length} vocabulary items</p>{preview.vocabulary.map((v,i)=><p key={i}>{v.hanzi} · {v.pinyin} · {v.english}</p>)}{preview.corrections.map((c,i)=><p key={i}>{c}</p>)}<button onClick={save}>Save session</button></div>}<p role="status">{status}</p><h3>Saved sessions ({history.length})</h3>{history.map(s=><details key={s.sessionId}><summary>{s.vocabulary.length} words · {s.corrections.length} corrections</summary>{s.vocabulary.map((v,i)=><div key={i}><p>{v.hanzi} · {v.pinyin} · {v.english}</p>{canPronounce(v.hanzi,'zh')&&<button onClick={()=>void playPronunciation(v.hanzi,'zh')}>Listen</button>}</div>)}{s.corrections.map((c,i)=><p key={i}>{c}</p>)}</details>)}</section>
}
