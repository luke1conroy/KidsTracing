export type GameDay={xp:number;answers:number;correct:number;quizzes:number;speaking?:string[]}
export type GameState={xp:number;days:Record<string,GameDay>}
export const emptyGame=():GameState=>({xp:0,days:{}})
const validNumber=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0
const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
export function readGame(raw:string|null):GameState{
 try{
  const v=JSON.parse(raw??'null')
  if(!v||!validNumber(v.xp)||!v.days||typeof v.days!=='object'||Array.isArray(v.days))return emptyGame()
  const entries=Object.entries(v.days).filter(([date,d])=>{const x=d as GameDay;return validDate(date)&&x&&validNumber(x.xp)&&validNumber(x.answers)&&validNumber(x.correct)&&validNumber(x.quizzes)&&x.correct<=x.answers}).sort(([a],[b])=>a.localeCompare(b)).slice(-400)
  return {xp:v.xp,days:Object.fromEntries(entries.map(([date,raw])=>{const d=raw as GameDay;const speaking=Array.isArray(d.speaking)?[...new Set(d.speaking.filter(p=>typeof p==='string'&&p.length>0&&p.length<=100))].slice(0,100):[];return [date,{xp:d.xp,answers:d.answers,correct:d.correct,quizzes:d.quizzes,...(speaking.length?{speaking}:{})}]})) as GameState['days']}
 }catch{return emptyGame()}
}
export function earn(game:GameState,date:string,event:'correct'|'attempt'|'quiz'):GameState{
 if(!validDate(date))return game
 const points=event==='correct'?10:event==='attempt'?3:20
 const old=game.days[date]??{xp:0,answers:0,correct:0,quizzes:0}
 const next={...old,xp:old.xp+points,answers:old.answers+Number(event!=='quiz'),correct:old.correct+Number(event==='correct'),quizzes:old.quizzes+Number(event==='quiz')}
 return {xp:game.xp+points,days:Object.fromEntries(Object.entries({...game.days,[date]:next}).sort(([a],[b])=>a.localeCompare(b)).slice(-400))}
}
export function gameLevel(xp:number){return {level:1+Math.floor(xp/100),progress:xp%100}}
export function previousDate(date:string){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10)}
export function gameStreak(game:GameState,today:string){
 if(!validDate(today))return 0
 let date=game.days[today]?.xp?today:previousDate(today),count=0
 while(game.days[date]?.xp&&count<400){count++;date=previousDate(date)}
 return count
}
export function achievements(game:GameState,today:string){
 const days=Object.values(game.days)
 return [{title:'First steps',icon:'🌱',description:'Earn your first XP',unlocked:game.xp>0},{title:'Century',icon:'⚡',description:'Earn 100 XP',unlocked:game.xp>=100},{title:'Quiz explorer',icon:'🎯',description:'Finish a quiz',unlocked:days.some(d=>d.quizzes>0)},{title:'Consistent learner',icon:'🔥',description:'Practise three days in a row',unlocked:Object.keys(game.days).some(d=>gameStreak(game,d)>=3)},{title:'Mandarin explorer',icon:'🏮',description:'Earn 500 XP',unlocked:game.xp>=500},{title:'Speaking explorer',icon:'🎙️',description:'Practise three different spoken phrases in a day',unlocked:days.some(d=>(d.speaking?.length??0)>=3)}]
}

export function rankTitle(xp:number):string{
 const level=gameLevel(xp).level
 return level>=20?'Mandarin champion':level>=10?'Mandarin adventurer':level>=5?'Confident explorer':level>=2?'Language explorer':'New learner'
}
export function weekSummary(game:GameState,today:string){
 if(!validDate(today))return {start:'',end:'',xp:0,correct:0,quizzes:0,activeDays:0}
 const start=new Date(today+'T12:00:00Z')
 start.setUTCDate(start.getUTCDate()-((start.getUTCDay()+6)%7))
 const days=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setUTCDate(d.getUTCDate()+i);return d.toISOString().slice(0,10)})
 const result={start:days[0],end:days[6],xp:0,correct:0,quizzes:0,activeDays:0}
 for(const date of days){
  if(date>today)continue
  const d=game.days[date]
  if(!d)continue
  result.xp+=d.xp;result.correct+=d.correct;result.quizzes+=d.quizzes;result.activeDays+=Number(d.xp>0)
 }
 return result
}
export function weeklyQuests(game:GameState,today:string){
 const w=weekSummary(game,today)
 return [
 {id:'xp',title:'Power up',icon:'⚡',description:'Earn 300 XP this week',value:w.xp,target:300},
 {id:'correct',title:'Accuracy explorer',icon:'🎯',description:'Get 25 answers correct',value:w.correct,target:25},
 {id:'quiz',title:'Quiz champion',icon:'🏆',description:'Finish 3 quizzes',value:w.quizzes,target:3},
 {id:'days',title:'Find your rhythm',icon:'📅',description:'Practise on 3 different days',value:w.activeDays,target:3}
 ]
}

export function speakingCount(game:GameState,date:string):number{return game.days[date]?.speaking?.length??0}
export function earnSpeaking(game:GameState,date:string,phrase:string):GameState{
 if(!validDate(date)||typeof phrase!=='string'||!phrase.trim()||phrase.length>100)return game
 const old=game.days[date]??{xp:0,answers:0,correct:0,quizzes:0}
 const speaking=old.speaking??[]
 if(speaking.includes(phrase)||speaking.length>=100)return game
 return {xp:game.xp+5,days:Object.fromEntries(Object.entries({...game.days,[date]:{...old,xp:old.xp+5,speaking:[...speaking,phrase]}}).sort(([a],[b])=>a.localeCompare(b)).slice(-400))}
}
