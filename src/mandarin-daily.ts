import {recommendSkill,type Skill,type SkillStats} from './mandarin-learning.ts'
export type DailyTask={skill:Skill|'conversation';minutes:number;target:number}
export function localDate(date:Date):string{
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
}
export function dailyPlan(stats:SkillStats):DailyTask[]{
 const focus=recommendSkill(stats)
 return [{skill:'recall',minutes:5,target:5},{skill:focus,minutes:5,target:5},{skill:'listening',minutes:5,target:5},{skill:'conversation',minutes:5,target:2}]
}
export type DailyLog={date:string;plan:DailyTask[];counts:Record<string,number>}
export function newDailyLog(date:string,stats:SkillStats):DailyLog{
 return {date,plan:dailyPlan(stats),counts:{}}
}
export function taskProgress(log:DailyLog,index:number):number{
 const task=log.plan[index]
 if(!task)return 0
 const prior=log.plan.slice(0,index).filter(t=>t.skill===task.skill).reduce((sum,t)=>sum+t.target,0)
 return Math.max(0,Math.min(task.target,(log.counts[task.skill]??0)-prior))
}
export function logAnswer(log:DailyLog,skill:DailyTask['skill']):DailyLog{
 return {...log,counts:{...log.counts,[skill]:(log.counts[skill]??0)+1}}
}
