/** Foreground active five-minute checkpoints, local score/XP accounting, and
 * explicit hands-free choices. No model or network code. */
import {type PracticeGrade,type PracticeTarget,parsePracticeTarget,localPracticeDay} from './mandarin-graded-lesson.ts'
export const WINDOW_MS=5*60*1000
export type LessonClock={elapsed:number;resumedAt:number|null}
export const newClock=():LessonClock=>({elapsed:0,resumedAt:null})
export function elapsedMs(c:LessonClock,now:number){return c.elapsed+(c.resumedAt===null?0:Math.max(0,now-c.resumedAt))}
export function resumeClock(c:LessonClock,now:number):LessonClock{return c.resumedAt===null?{...c,resumedAt:now}:c}
export function pauseClock(c:LessonClock,now:number):LessonClock{return {elapsed:elapsedMs(c,now),resumedAt:null}}
export const checkpointDue=(c:LessonClock,now:number)=>elapsedMs(c,now)>=WINDOW_MS
export type CheckpointChoice='continue'|'finish'
function command(text:string){return text.normalize('NFKC').toLowerCase().trim().replace(/[\p{P}\p{Z}\s]/gu,'')}
export function checkpointChoice(text:string):CheckpointChoice|null{
 const t=command(text)
 if(['continue','yes','yescontinue','keepgoing','carryon','anotherfive','继续','好','好的','再来五分钟'].includes(t))return 'continue'
 if(['finish','stop','no','end','endlesson','stoplesson','no thanks'.replace(/\s/g,''),'结束','停止','不继续','今天到这里'].includes(t))return 'finish'
 return null
}
export function wantsSuggestions(text:string){
 return ['options','choices','examples','suggestions','help','givemeoptions','givemechoices','whatcanisay','whatshouldisay','howdoianswer','选项','怎么回答','我该怎么说','给我选项'].includes(command(text))
}
export function suggestionChoice(text:string,presented:boolean):0|1|null{
 const t=command(text)
 if(['optionone','option1','choiceone','choice1','firstoption','第一个选项','选项一'].includes(t)||(presented&&['one','1','first','一','第一个'].includes(t)))return 0
 if(['optiontwo','option2','choicetwo','choice2','secondoption','第二个选项','选项二'].includes(t)||(presented&&['two','2','second','二','第二个'].includes(t)))return 1
 return null
}
export function parseSuggestions(value:unknown):[PracticeTarget,PracticeTarget]|undefined{
 if(!Array.isArray(value)||value.length!==2)return
 const a=parsePracticeTarget(value[0]),b=parsePracticeTarget(value[1])
 if(!a||!b||a.words.join('')===b.words.join(''))return
 return [a,b]
}
export type TokenUsage={inputTokens:number;outputTokens:number;totalTokens:number}
export function parseTokenUsage(value:unknown):TokenUsage|null{
 if(!value||typeof value!=='object')return null
 const v=value as TokenUsage
 if(![v.inputTokens,v.outputTokens,v.totalTokens].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000)||v.inputTokens+v.outputTokens!==v.totalTokens)return null
 return {inputTokens:v.inputTokens,outputTokens:v.outputTokens,totalTokens:v.totalTokens}
}
type ReplyEvent={id:string;recognized:boolean;grade?:PracticeGrade;improvedWords:number}
type RequestEvent={id:string;completed:boolean;usage:TokenUsage|null}
export type LessonWindow={
 id:string;day:string;durationMs:number;closed:boolean;
 replyIds:string[];replies:number;scoredAttempts:number;correctWords:number;targetWords:number;
 perfectRepeats:number;improvedWords:number;xp:number;missed:Record<string,number>;requests:RequestEvent[]
}
export function newWindow(id:string,day=localPracticeDay()):LessonWindow{
 return {id,day,durationMs:0,closed:false,replyIds:[],replies:0,scoredAttempts:0,correctWords:0,targetWords:0,perfectRepeats:0,improvedWords:0,xp:0,missed:{},requests:[]}
}
export function recordReply(w:LessonWindow,event:ReplyEvent):LessonWindow{
 if(w.closed||!event.recognized||w.replyIds.includes(event.id)||w.replyIds.length>=300)return w
 const g=event.grade
 const improved=g?Math.max(0,Math.min(g.correct,Math.floor(event.improvedWords))):0
 const missed={...w.missed}
 if(g)for(const m of g.words)if(m.status!=='correct')missed[m.word]=(missed[m.word]??0)+1
 return {...w,replyIds:[...w.replyIds,event.id],replies:w.replies+1,scoredAttempts:w.scoredAttempts+(g?1:0),correctWords:w.correctWords+(g?.correct??0),targetWords:w.targetWords+(g?.total??0),
 perfectRepeats:w.perfectRepeats+(g?.perfect?1:0),improvedWords:w.improvedWords+improved,xp:w.xp+1+2*improved,missed}
}
export function recordRequest(w:LessonWindow,id:string):LessonWindow{
 if(w.closed||w.requests.length>=300||w.requests.some(x=>x.id===id))return w
 return {...w,requests:[...w.requests,{id,completed:false,usage:null}]}
}
export function completeRequest(w:LessonWindow,id:string,usage:unknown):LessonWindow{
 if(w.closed)return w
 const at=w.requests.findIndex(x=>x.id===id)
 if(at<0||w.requests[at].completed)return w
 return {...w,requests:w.requests.map((r,i)=>i===at?{...r,completed:true,usage:parseTokenUsage(usage)}:r)}
}
export function markDuration(w:LessonWindow,durationMs:number,closed=false):LessonWindow{
 return {...w,durationMs:Math.max(w.durationMs,Math.round(durationMs)),closed:w.closed||closed}
}
export function windowSummary(w:LessonWindow){
 const completed=w.requests.filter(r=>r.completed),available=completed.filter(r=>r.usage!==null)
 return {replies:w.replies,scoredAttempts:w.scoredAttempts,score:w.targetWords?Math.round(100*w.correctWords/w.targetWords):null,correct:w.correctWords,total:w.targetWords,perfectRepeats:w.perfectRepeats,improvedWords:w.improvedWords,xp:w.xp,
 missed:Object.entries(w.missed).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5),
 requests:w.requests.length,completedRequests:completed.length,usageReplies:available.length,reportedTokens:available.length?available.reduce((n,r)=>n+r.usage!.totalTokens,0):null}
}
export type CheckpointHistory={version:1;windows:LessonWindow[]}
export const emptyCheckpointHistory=():CheckpointHistory=>({version:1,windows:[]})
function nonNegative(value:unknown):value is number{return Number.isSafeInteger(value)&&Number(value)>=0}
function validWindow(value:unknown):value is LessonWindow{
 if(!value||typeof value!=='object')return false
 const w=value as LessonWindow
 if(typeof w.id!=='string'||w.id.length>120||typeof w.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(w.day)||typeof w.closed!=='boolean'||!['durationMs','replies','scoredAttempts','correctWords','targetWords','perfectRepeats','improvedWords','xp'].every(k=>nonNegative((w as unknown as Record<string,unknown>)[k]))||w.targetWords<w.correctWords||w.scoredAttempts>w.replies||w.perfectRepeats>w.scoredAttempts||w.xp!==w.replies+2*w.improvedWords)return false
 if(!Array.isArray(w.replyIds)||w.replyIds.length!==w.replies||w.replyIds.length>300||new Set(w.replyIds).size!==w.replyIds.length||!w.replyIds.every(x=>typeof x==='string'&&x.length<=120))return false
 if(!w.missed||typeof w.missed!=='object'||Array.isArray(w.missed)||!Object.entries(w.missed).every(([k,v])=>/^\p{Script=Han}{1,12}$/u.test(k)&&nonNegative(v)))return false
 if(!Array.isArray(w.requests)||w.requests.length>300||new Set(w.requests.map(x=>x?.id)).size!==w.requests.length||!w.requests.every(r=>r&&typeof r.id==='string'&&r.id.length<=120&&typeof r.completed==='boolean'&&(r.usage===null||(r.completed&&!!parseTokenUsage(r.usage)))))return false
 return true
}
export function parseCheckpointHistory(raw:string|null):CheckpointHistory{
 try{
  const x=JSON.parse(raw??'null')
  if(x?.version!==1||!Array.isArray(x.windows))return emptyCheckpointHistory()
  const records=new Map<string,LessonWindow>()
  for(const w of x.windows.filter(validWindow).slice(-200))records.set(w.id,w)
  return {version:1,windows:[...records.values()]}
 }catch{return emptyCheckpointHistory()}
}
/** Upsert same window ID; repeated checkpoint/pause saves never award XP twice. */
export function saveWindow(history:CheckpointHistory,w:LessonWindow):CheckpointHistory{
 return {version:1,windows:[...history.windows.filter(x=>x.id!==w.id),w].slice(-200)}
}
export function dayXp(history:CheckpointHistory,day=localPracticeDay()){
 return history.windows.filter(w=>w.day===day).reduce((n,w)=>n+w.xp,0)
}
