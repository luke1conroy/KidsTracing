export type GameDay={xp:number;answers:number;correct:number;quizzes:number}
export type GameState={xp:number;days:Record<string,GameDay>}
export const emptyGame=():GameState=>({xp:0,days:{}})
const validNumber=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0
const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
export function readGame(raw:string|null):GameState{
 try{
  const v=JSON.parse(raw??'null')
  if(!v||!validNumber(v.xp)||!v.days||typeof v.days!=='object'||Array.isArray(v.days))return emptyGame()
  const entries=Object.entries(v.days).filter(([date,d])=>{const x=d as GameDay;return validDate(date)&&x&&validNumber(x.xp)&&validNumber(x.answers)&&validNumber(x.correct)&&validNumber(x.quizzes)&&x.correct<=x.answers}).sort(([a],[b])=>a.localeCompare(b)).slice(-400)
  return {xp:v.xp,days:Object.fromEntries(entries) as GameState['days']}
 }catch{return emptyGame()}
}
export function earn(game:GameState,date:string,event:'correct'|'attempt'|'quiz'):GameState{
 if(!validDate(date))return game
 const points=event==='correct'?10:event==='attempt'?3:20
 const old=game.days[date]??{xp:0,answers:0,correct:0,quizzes:0}
 const next={xp:old.xp+points,answers:old.answers+Number(event!=='quiz'),correct:old.correct+Number(event==='correct'),quizzes:old.quizzes+Number(event==='quiz')}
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
 return [{title:'First steps',icon:'🌱',description:'Earn your first XP',unlocked:game.xp>0},{title:'Century',icon:'⚡',description:'Earn 100 XP',unlocked:game.xp>=100},{title:'Quiz explorer',icon:'🎯',description:'Finish a quiz',unlocked:days.some(d=>d.quizzes>0)},{title:'Consistent learner',icon:'🔥',description:'Practise three days in a row',unlocked:Object.keys(game.days).some(d=>gameStreak(game,d)>=3)},{title:'Mandarin explorer',icon:'🏮',description:'Earn 500 XP',unlocked:game.xp>=500}]
}
