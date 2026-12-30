import {validRadioReviews,validRadioAssessments} from './mandarin-radio-interactive.ts'
import {validateRadioPrefs,validRadioQueue} from './mandarin-radio.ts'
/** Versioned, local-only progress snapshot. No account credentials or transient chat state. */
export const MAX_BACKUP_BYTES=5*1024*1024
const PROFILE='(?:default|p-[a-z0-9-]{1,100})'
const profilePattern=/^p-[a-z0-9-]{1,100}$/
const FORMAT='mandarinlab-progress-backup'
const exactProfiles='mandarinlab:profiles:v1'
const tracing='kidstracing:completed:v1'
const match=(key:string,pattern:string)=>new RegExp('^mandarinlab:'+pattern+'$').test(key)
type Kind='profiles'|'tracing'|'object'|'array'|'level'|'minutes'|'topic'
function kind(key:string):Kind|null{
 if(key===exactProfiles)return 'profiles'
 if(key===tracing)return 'tracing'
 if(match(key,'(?:reviews|skills):v1(?::'+PROFILE+')?'))return 'object'
 if(match(key,'(?:game|rewards|daily|tone-errors|grammar-errors|missed-replies|speaking-rating|voice-practice|voice-checkpoints):v1:'+PROFILE))return 'object'
 if(match(key,'radio:v1:'+PROFILE)||match(key,'radio-queue:v1:'+PROFILE)||match(key,'radio-review:v1:'+PROFILE)||match(key,'radio-assessment:v1:'+PROFILE))return 'object'
 if(match(key,'quiz-misses:v1:'+PROFILE+'(?::schedule)?'))return 'object'
 if(match(key,'quiz-misses:v1:'+PROFILE+':results')||match(key,'live-corrections:v1:'+PROFILE))return 'array'
 if(match(key,'conversation-history:v1:'+PROFILE+'(?::level:(?:Beginner|Elementary|Intermediate))?'))return 'object'
 if(match(key,'conversation-history:v1:'+PROFILE+':difficulty'))return 'level'
 if(match(key,'chatgpt:v1:'+PROFILE))return 'array'
 if(match(key,'chatgpt:v1:'+PROFILE+':revision'))return 'object'
 if(match(key,'chatgpt:v1:'+PROFILE+':level'))return 'level'
 if(match(key,'chatgpt:v1:'+PROFILE+':topic'))return 'topic'
 if(match(key,'chatgpt:v1:'+PROFILE+':minutes'))return 'minutes'
 return null
}
const record=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const byteLength=(s:string)=>new TextEncoder().encode(s).length
function requireValue(ok:unknown,message='Invalid progress data in backup.'):asserts ok {if(!ok)throw new Error(message)}
function validateNested(x:unknown,depth=0){
 requireValue(depth<=15)
 if(x===null||typeof x==='boolean')return
 if(typeof x==='string'){requireValue(x.length<=20000);return}
 if(typeof x==='number'){requireValue(Number.isFinite(x));return}
 requireValue(typeof x==='object')
 if(Array.isArray(x)){requireValue(x.length<=10000);x.forEach(v=>validateNested(v,depth+1));return}
 requireValue(record(x))
 const pairs=Object.entries(x)
 requireValue(pairs.length<=10000)
 for(const [k,v] of pairs){
  requireValue(k.length<=2000&&!['__proto__','constructor','prototype'].includes(k))
  // Reject unexpected secret/audio fields rather than silently exporting them.
  requireValue(!/^(?:access[_-]?token|refresh[_-]?token|id[_-]?token|authorization|api[_-]?key|password|secret|raw[_-]?audio|audio[_-]?bytes)$/i.test(k))
  validateNested(v,depth+1)
 }
}
type Learner={id:string;name:string}
function profiles(raw:string):Learner[]{
 const a:unknown=JSON.parse(raw)
 requireValue(Array.isArray(a)&&a.length<=100)
 const ids=new Set<string>()
 for(const p of a){requireValue(record(p)&&Object.keys(p).length===2&&typeof p.id==='string'&&profilePattern.test(p.id)&&!ids.has(p.id)&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=40);ids.add(p.id)}
 return a as Learner[]
}
const nonnegative=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0
const fields=(v:unknown,keys:string[])=>record(v)&&keys.every(k=>nonnegative(v[k]))
function validateEntry(key:string,raw:unknown):asserts raw is string{
 const k=kind(key);requireValue(k!==null&&typeof raw==='string','Backup contains an unsupported field.')
 requireValue(byteLength(raw)<=MAX_BACKUP_BYTES)
 if(k==='level'){requireValue(['Beginner','Elementary','Intermediate','Advanced'].includes(raw));return}
 if(k==='minutes'){requireValue(/^\d{1,2}$/.test(raw)&&Number(raw)>0&&Number(raw)<=60);return}
 if(k==='topic'){requireValue(raw.length>0&&raw.length<=200);return}
 if(k==='profiles'){profiles(raw);return}
 const x:unknown=JSON.parse(raw)
 requireValue(k==='array'?Array.isArray(x):record(x))
 validateNested(x)
 if(/:reviews:v1(?::|$)|:chatgpt:v1:[^:]+:revision$/.test(key))
  requireValue(record(x)&&Object.values(x).every(v=>fields(v,['due','interval','attempts','correct'])))
 if(/:skills:v1(?::|$)/.test(key))
  requireValue(record(x)&&Object.values(x).every(v=>fields(v,['attempts','correct'])))
 if(/:game:v1:/.test(key))requireValue(record(x)&&nonnegative(x.xp)&&record(x.days)&&Object.values(x.days).every(d=>fields(d,['xp','answers','correct','quizzes'])))
 if(/:rewards:v1:/.test(key))requireValue(record(x)&&['sound','vibration','celebrations'].every(k=>typeof x[k]==='boolean'))
 if(/:daily:v1:/.test(key))requireValue(record(x)&&typeof x.date==='string'&&Array.isArray(x.plan)&&record(x.counts))
 if(/:radio:v1:/.test(key))requireValue(validateRadioPrefs(x))
 if(/:radio-queue:v1:/.test(key))requireValue(validRadioQueue(x))
 if(/:radio-review:v1:/.test(key))requireValue(validRadioReviews(x))
 if(/:radio-assessment:v1:/.test(key))requireValue(validRadioAssessments(x))
 if(/:voice-practice:v1:/.test(key))requireValue(record(x)&&x.version===1&&record(x.days)&&Object.values(x.days).every(Array.isArray))
 if(/:voice-checkpoints:v1:/.test(key))requireValue(record(x)&&x.version===1&&Array.isArray(x.windows)&&x.windows.every(w=>record(w)&&typeof w.id==='string'&&typeof w.day==='string'&&typeof w.closed==='boolean'&&Array.isArray(w.replyIds)&&Array.isArray(w.requests)&&record(w.missed)&&fields(w,['durationMs','replies','scoredAttempts','correctWords','targetWords','perfectRepeats','improvedWords','xp'])))
 if(/:speaking-rating:v1:/.test(key))requireValue(record(x)&&Object.values(x).every(v=>v==='practice'||v==='comfortable'))
 if(/:conversation-history:v1:/.test(key))requireValue(record(x)&&Object.values(x).every(v=>fields(v,['attempts','correct','total','lastCorrect','lastTotal','due','interval'])))
 if(/:quiz-misses:v1:[^:]+:schedule$/.test(key))requireValue(record(x)&&Object.values(x).every(v=>fields(v,['due','interval'])))
 if(/:quiz-misses:v1:[^:]+:results$/.test(key))requireValue(Array.isArray(x)&&x.every(v=>fields(v,['correct','total'])&&record(v)&&typeof v.date==='string'))
 if(/:live-corrections:v1:/.test(key))requireValue(Array.isArray(x)&&x.every(v=>record(v)&&['hanzi','pinyin','english','correction'].every(k=>typeof v[k]==='string')))
 if(/:chatgpt:v1:[^:]+$/.test(key))requireValue(Array.isArray(x)&&x.every(v=>record(v)&&v.version===1&&typeof v.sessionId==='string'&&Array.isArray(v.vocabulary)&&Array.isArray(v.corrections)))
 if(k==='tracing')requireValue(record(x)&&Object.entries(x).every(([id,v])=>/^(letters|numbers|shapes|chinese):/.test(id)&&v===true))
 if(/:(?:tone-errors|grammar-errors|quiz-misses):v1:[^:]+$/.test(key))
  requireValue(record(x)&&Object.values(x).every(v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0))
}
export type ProgressBackup={format:typeof FORMAT;version:1;createdAt:string;entries:Record<string,string>}
export type ProgressStorage=Pick<Storage,'length'|'key'|'getItem'|'setItem'|'removeItem'>
export function parseProgressBackup(raw:string):ProgressBackup{
 requireValue(byteLength(raw)<=MAX_BACKUP_BYTES,'Backup is larger than 5 MB.')
 const v:unknown=JSON.parse(raw)
 requireValue(record(v)&&Object.keys(v).length===4&&v.format===FORMAT&&v.version===1&&typeof v.createdAt==='string'&&Number.isFinite(Date.parse(v.createdAt))&&record(v.entries),'Not a supported Mandarin Lab backup.')
 const pairs=Object.entries(v.entries);requireValue(pairs.length<=1024)
 const entries:Record<string,string>=Object.create(null)
 for(const [k,r] of pairs){validateEntry(k,r);entries[k]=r}
 return {format:FORMAT,version:1,createdAt:v.createdAt,entries}
}
export function createProgressBackup(storage:ProgressStorage,now=new Date()):string{
 const entries:Record<string,string>=Object.create(null)
 for(let i=0;i<storage.length;i++){
  const k=storage.key(i);if(!k||!kind(k))continue
  const r=storage.getItem(k);if(r===null)continue
  validateEntry(k,r);entries[k]=r
 }
 const raw=JSON.stringify({format:FORMAT,version:1,createdAt:now.toISOString(),entries})
 parseProgressBackup(raw)
 return raw
}
function mergedEntries(backup:ProgressBackup,storage:ProgressStorage){
 const entries={...backup.entries}
 if(exactProfiles in entries){
  // Restoring one backup must not hide a learner created since that backup.
  const current=profiles(storage.getItem(exactProfiles)??'[]')
  const merged=new Map([...current,...profiles(entries[exactProfiles])].map(p=>[p.id,p]))
  entries[exactProfiles]=JSON.stringify([...merged.values()])
  validateEntry(exactProfiles,entries[exactProfiles])
 }
 return entries
}
export function previewProgressBackup(backup:ProgressBackup,storage:ProgressStorage){
 const entries=mergedEntries(backup,storage)
 const pairs=Object.entries(entries)
 return {createdAt:backup.createdAt,fields:pairs.length,replaced:pairs.filter(([k,v])=>storage.getItem(k)!==null&&storage.getItem(k)!==v).length,additionalLearners:profiles(entries[exactProfiles]??'[]').length,includesTracing:tracing in entries}
}
/** Revalidate before mutation, preserve keys absent from the backup, undo writes on quota/access error. */
export function restoreProgressBackup(raw:string,storage:ProgressStorage){
 const entries=mergedEntries(parseProgressBackup(raw),storage)
 const before=Object.entries(entries).map(([k,v])=>({k,v,old:storage.getItem(k)}))
 const written:typeof before=[]
 try{for(const entry of before){if(entry.old!==entry.v){storage.setItem(entry.k,entry.v);written.push(entry)}}}
 catch{
  let rollbackFailed=false
  for(const entry of written.reverse())try{if(entry.old===null)storage.removeItem(entry.k);else storage.setItem(entry.k,entry.old)}catch{rollbackFailed=true}
  throw new Error(rollbackFailed?'Restore could not finish or fully undo its changes. Keep your backup file and try again.':'Restore failed; original progress has been kept.')
 }
}
