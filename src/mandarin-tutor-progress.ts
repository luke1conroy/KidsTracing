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

export type RecallEvidence={attempts:number;correct:number}
export const progressionTargets={topics:12,words:20,accuracy:0.8} as const
/** A conservative practice suggestion, not a proficiency assessment. */
export function difficultyRecommendation(records:readonly LessonRecord[],level:string,evidence:readonly RecallEvidence[]){
 const coverage=topicProgress(records,level)
 const valid=evidence.filter(v=>Number.isSafeInteger(v.attempts)&&Number.isSafeInteger(v.correct)&&v.attempts>0&&v.correct>=0&&v.correct<=v.attempts)
 const attempts=valid.reduce((sum,v)=>sum+v.attempts,0)
 const correct=valid.reduce((sum,v)=>sum+v.correct,0)
 const accuracy=attempts?correct/attempts:0
 const index=tutorLevels.findIndex(l=>l===level)
 const nextLevel=index>=0?tutorLevels[index+1]:undefined
 const ready=!!nextLevel&&coverage.covered>=progressionTargets.topics&&valid.length>=progressionTargets.words&&accuracy>=progressionTargets.accuracy
 return {covered:coverage.covered,reviewed:valid.length,attempts,accuracy,ready,nextLevel}
}
