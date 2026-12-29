/** Local recognition-based repetition grading. No audio analysis or inference. */
export type PracticeTarget={hanzi:string;pinyin:string;english:string;words:string[]}
export type WordMark={word:string;heard:string;status:'correct'|'missing'|'incorrect'}
export type PracticeGrade={words:WordMark[];extra:string;correct:number;total:number;score:number;perfect:boolean}
export type PracticeAttempt={correct:number;total:number;score:number}
export type ExerciseResult={first:PracticeAttempt;last:PracticeAttempt;attempts:number;missed:string[]}
export type PracticeHistory={version:1;days:Record<string,ExerciseResult[]>}
const han=/^\p{Script=Han}+$/u
const clean=(value:string)=>value.normalize('NFKC').replace(/[\p{P}\p{Z}\s]/gu,'')
export function parsePracticeTarget(value:unknown):PracticeTarget|undefined{
 if(!value||typeof value!=='object')return
 const x=value as Partial<PracticeTarget>
 if(typeof x.hanzi!=='string'||x.hanzi.length>70||typeof x.pinyin!=='string'||!x.pinyin.trim()||x.pinyin.length>160||typeof x.english!=='string'||!x.english.trim()||x.english.length>160||!Array.isArray(x.words)||!x.words.length||x.words.length>15)return
 const expected=clean(x.hanzi)
 if(!han.test(expected)||expected.length>50||!x.words.every(w=>typeof w==='string'&&han.test(w)&&w.length<=12)||x.words.join('')!==expected)return
 return {hanzi:x.hanzi,pinyin:x.pinyin,english:x.english,words:[...x.words]}
}
export function gradePractice(target:PracticeTarget,transcript:string):PracticeGrade|null{
 const recognized=clean(transcript)
 // If recognition produced no Chinese or mixed-script evidence, don't guess a grade.
 if(!recognized||!han.test(recognized)||recognized.length>150)return null
 const expected=Array.from(target.words.join('')), heard=Array.from(recognized)
 const n=expected.length,m=heard.length
 const d=Array.from({length:n+1},()=>Array<number>(m+1).fill(0))
 for(let i=0;i<=n;i++)d[i][0]=i
 for(let j=0;j<=m;j++)d[0][j]=j
 for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(expected[i-1]===heard[j-1]?0:1))
 const aligned=Array<string>(n).fill(''),extras:string[]=[]
 let i=n,j=m
 while(i||j){
  if(i&&j&&d[i][j]===d[i-1][j-1]+(expected[i-1]===heard[j-1]?0:1)){aligned[--i]=heard[--j];continue}
  if(i&&d[i][j]===d[i-1][j]+1){i--;continue}
  extras.unshift(heard[--j])
 }
 let offset=0
 const words=target.words.map((word):WordMark=>{
  const count=Array.from(word).length
  const recognizedWord=aligned.slice(offset,offset+count).join('')
  offset+=count
  return {word,heard:recognizedWord,status:recognizedWord===word?'correct':recognizedWord?'incorrect':'missing'}
 })
 const correct=words.filter(w=>w.status==='correct').length,total=words.length
 return {words,extra:extras.join(''),correct,total,score:Math.round(100*correct/total),perfect:correct===total&&!extras.length}
}
export const skipPractice=(text:string)=>/^(skip|skip this|continue|next|move on|跳过|下一句|继续)$/i.test(text.normalize('NFKC').trim().replace(/[\p{P}\p{Z}]+$/gu,''))
export type PracticeRun={target:PracticeTarget;grades:PracticeGrade[];ungraded:number}
export type PracticeStep={run:PracticeRun;state:'retry'|'complete'|'skip';grade?:PracticeGrade;reason:'matched'|'attempt-limit'|'ungraded'|'skipped'|'retry'}
export const startPractice=(target:PracticeTarget):PracticeRun=>({target,grades:[],ungraded:0})
export function practiceReply(run:PracticeRun,transcript:string):PracticeStep{
 if(skipPractice(transcript))return {run,state:'skip',reason:'skipped'}
 const grade=gradePractice(run.target,transcript)
 if(!grade){
  const next={...run,ungraded:run.ungraded+1}
  return {run:next,state:next.ungraded>=2?'skip':'retry',reason:'ungraded'}
 }
 const next={...run,grades:[...run.grades,grade],ungraded:0}
 return {run:next,grade,state:grade.perfect||next.grades.length>=3?'complete':'retry',reason:grade.perfect?'matched':next.grades.length>=3?'attempt-limit':'retry'}
}
export function summarizeExercise(run:PracticeRun):ExerciseResult|null{
 if(!run.grades.length)return null
 const first=run.grades[0],last=run.grades.at(-1)!
 const brief=({correct,total,score}:PracticeGrade)=>({correct,total,score})
 return {first:brief(first),last:brief(last),attempts:run.grades.length,missed:last.words.filter(w=>w.status!=='correct').map(w=>w.word)}
}
export function localPracticeDay(now=new Date()){
 return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
}
export const emptyPracticeHistory=():PracticeHistory=>({version:1,days:{}})
function validAttempt(x:unknown):x is PracticeAttempt{
 if(!x||typeof x!=='object')return false
 const a=x as PracticeAttempt
 return Number.isInteger(a.correct)&&Number.isInteger(a.total)&&a.total>=1&&a.total<=15&&a.correct>=0&&a.correct<=a.total&&a.score===Math.round(100*a.correct/a.total)
}
function validResult(x:unknown):x is ExerciseResult{
 if(!x||typeof x!=='object')return false
 const e=x as ExerciseResult
 return validAttempt(e.first)&&validAttempt(e.last)&&e.first.total===e.last.total&&Number.isInteger(e.attempts)&&e.attempts>=1&&e.attempts<=3&&Array.isArray(e.missed)&&e.missed.length<=15&&e.missed.every(w=>typeof w==='string'&&w.length<=12&&han.test(w))
}
export function parsePracticeHistory(raw:string|null):PracticeHistory{
 try{
  const x=JSON.parse(raw??'null')
  if(x?.version!==1||!x.days||typeof x.days!=='object'||Array.isArray(x.days))return emptyPracticeHistory()
  return {version:1,days:Object.fromEntries(Object.entries(x.days).filter(([day,values])=>/^\d{4}-\d\d-\d\d$/.test(day)&&Array.isArray(values)).sort(([a],[b])=>a.localeCompare(b)).slice(-30).map(([day,values])=>[day,(values as unknown[]).filter(validResult).slice(-200)]))}
 }catch{return emptyPracticeHistory()}
}
export function savePracticeResult(history:PracticeHistory,day:string,result:ExerciseResult):PracticeHistory{
 const next={...history.days,[day]:[...(history.days[day]??[]),result].slice(-200)}
 return {version:1,days:Object.fromEntries(Object.entries(next).sort(([a],[b])=>a.localeCompare(b)).slice(-30))}
}
export function practiceScorecard(results:readonly ExerciseResult[]){
 const total=results.reduce((n,r)=>n+r.last.total,0)
 const firstCorrect=results.reduce((n,r)=>n+r.first.correct,0),lastCorrect=results.reduce((n,r)=>n+r.last.correct,0)
 return {exercises:results.length,attempts:results.reduce((n,r)=>n+r.attempts,0),total,firstCorrect,lastCorrect,firstPct:total?Math.round(100*firstCorrect/total):0,lastPct:total?Math.round(100*lastCorrect/total):0}
}
export function latestFive(results:readonly ExerciseResult[]){
 const end=Math.floor(results.length/5)*5
 return end?practiceScorecard(results.slice(end-5,end)):null
}
/** English is spoken separately using a local English voice. Avoid mixed Han text. */
export type VoiceSegment={language:'zh'|'en';text:string;slow?:boolean}
export function englishHelp(text:string):VoiceSegment[]{
 const cleanText=text.replace(/\p{Script=Han}+/gu,' ').replace(/\s+/g,' ').trim()
 return cleanText.match(/.{1,190}(?:\s|$)|.{1,190}/g)?.map<VoiceSegment>(text=>({language:'en',text:text.trim()})).filter(s=>s.text.length>0)??[]
}
export async function playVoiceSegments(segments:readonly VoiceSegment[],speak:(segment:VoiceSegment,signal:AbortSignal)=>Promise<void>,signal:AbortSignal){
 for(const segment of segments){if(signal.aborted)return;await speak(segment,signal)}
}
const zhNumber=(n:number)=>{const a=['零','一','二','三','四','五','六','七','八','九'];if(n===100)return '一百';if(n<10)return a[n];return (n<20?'':a[Math.floor(n/10)])+'十'+(n%10?a[n%10]:'')}
export function gradeSegments(step:PracticeStep,english:boolean,scorecard:ReturnType<typeof practiceScorecard>|null=null):VoiceSegment[]{
 const s:VoiceSegment[]=[]
 if(step.grade){
  const g=step.grade
  s.push({language:'zh',text:(g.perfect?'很好！':'再加油！')+'识别正确'+zhNumber(g.correct)+'词，共'+zhNumber(g.total)+'词。'})
  if(english){
   s.push(...englishHelp(g.correct+' of '+g.total+' words matched. '+g.score+' percent.'+(g.extra?' I heard extra words.':'')))
   if(g.correct<g.total)s.push(...englishHelp('These words were missing or different.'))
  }
  if(g.correct<g.total)s.push({language:'zh',text:g.words.filter(w=>w.status!=='correct').map(w=>w.word).join('，')+'。',slow:true})
 }else if(step.reason==='ungraded'){
  s.push({language:'zh',text:'我没听清楚。'})
  if(english)s.push(...englishHelp('I could not reliably recognise Chinese. No score.'))
 }else if(step.reason==='skipped'){
  s.push({language:'zh',text:'好，我们继续。'})
  if(english)s.push(...englishHelp('Skipping this phrase.'))
 }
 if(step.state==='retry'){
  s.push({language:'zh',text:step.run.target.hanzi,slow:true})
  if(english)s.push(...englishHelp(step.run.target.english))
  s.push({language:'zh',text:'请再说一遍。'})
  if(english)s.push(...englishHelp('Please repeat the phrase.'))
 }else if(step.state==='complete'){
  if(!step.grade?.perfect){s.push({language:'zh',text:step.run.target.hanzi,slow:true});if(english)s.push(...englishHelp(step.run.target.english+' We will move on for now.'))}
  if(scorecard){
   s.push({language:'zh',text:'五个练习完成了。第一次，百分之'+zhNumber(scorecard.firstPct)+'。最后一次，百分之'+zhNumber(scorecard.lastPct)+'。'})
   if(english)s.push(...englishHelp('Five exercises finished. First attempts: '+scorecard.firstPct+' percent. Final attempts: '+scorecard.lastPct+' percent.'))
  }
 }else if(step.reason==='ungraded'){
  s.push({language:'zh',text:'我们继续。'})
  if(english)s.push(...englishHelp('Let us move on for now.'))
 }
 return s
}
