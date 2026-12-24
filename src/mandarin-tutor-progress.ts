import {tutorTopics,tutorLevels,tutorDurations} from './mandarin-tutor-curriculum.ts'
export type LessonContext={topic:string;level:string;minutes:number}
export type LessonRecord={sessionId:string;lesson?:LessonContext}
export function readLesson(value:unknown):LessonContext|undefined{
 if(!value||typeof value!=='object')return undefined
 const v=value as Record<string,unknown>
 if(!tutorTopics.some(t=>t.name===v.topic)||!tutorLevels.some(l=>l===v.level)||!tutorDurations.some(m=>m===v.minutes))return undefined
 return {topic:v.topic as string,level:v.level as string,minutes:v.minutes as number}
}
export function topicProgress(records:readonly LessonRecord[],level:string){
 const counts:Record<string,number>=Object.fromEntries(tutorTopics.map(t=>[t.name,0]))
 const seen=new Set<string>()
 for(const record of records){
  const lesson=readLesson(record.lesson)
  if(!lesson||lesson.level!==level||seen.has(record.sessionId))continue
  seen.add(record.sessionId);counts[lesson.topic]++
 }
 const covered=tutorTopics.filter(t=>counts[t.name]>0).length
 const recommended=tutorTopics.reduce((best,t)=>counts[t.name]<counts[best.name]?t:best,tutorTopics[0])
 return {counts,covered,total:tutorTopics.length,recommended:recommended.name}
}
