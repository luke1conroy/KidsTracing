export type ConversationResult={attempts:number;correct:number;total:number;lastCorrect:number;lastTotal:number;due:number;interval:number}
export type ConversationHistory=Record<string,ConversationResult>
const DAY=86400000
export function parseConversationHistory(raw:string|null):ConversationHistory{
 try{
  const data:unknown=JSON.parse(raw??'{}')
  if(!data||typeof data!=='object'||Array.isArray(data))return {}
  return Object.fromEntries(Object.entries(data).filter(([title,r])=>title.length<=120&&r&&typeof r==='object'&&['attempts','correct','total','lastCorrect','lastTotal','due','interval'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.attempts>0&&r.total>=r.correct&&r.lastTotal>0&&r.lastCorrect<=r.lastTotal&&r.interval<=30))
 }catch{return {}}
}
export function recordConversation(history:ConversationHistory,title:string,correct:number,total:number,now:number):ConversationHistory{
 if(!Number.isSafeInteger(correct)||!Number.isSafeInteger(total)||correct<0||total<1||correct>total)return history
 const previous=history[title]
 const interval=correct===total?Math.min(30,Math.max(1,(previous?.interval??0)*2)):0
 return {...history,[title]:{attempts:(previous?.attempts??0)+1,correct:(previous?.correct??0)+correct,total:(previous?.total??0)+total,lastCorrect:correct,lastTotal:total,due:now+interval*DAY,interval}}
}
export function recommendedConversation(titles:readonly string[],history:ConversationHistory,now:number):number{
 const due=titles.map((title,i)=>({i,r:history[title]})).filter(x=>x.r&&x.r.due<=now).sort((a,b)=>a.r.lastCorrect/a.r.lastTotal-b.r.lastCorrect/b.r.lastTotal||a.r.due-b.r.due)
 if(due.length)return due[0].i
 const unseen=titles.findIndex(t=>!history[t])
 if(unseen>=0)return unseen
 return titles.map((title,i)=>({i,due:history[title].due})).sort((a,b)=>a.due-b.due)[0]?.i??0
}

export const conversationLevels=['Beginner','Elementary','Intermediate'] as const
export type ConversationLevel=typeof conversationLevels[number]
export function nextConversationLevel(level:ConversationLevel,results:ConversationHistory,titles:readonly string[]):ConversationLevel|null{
 const index=conversationLevels.indexOf(level)
 if(index<0||index>=conversationLevels.length-1)return null
 const entries=[...new Set(titles)].map(t=>results[t]).filter(r=>r&&r.lastTotal>0)
 const total=entries.reduce((n,r)=>n+r.lastTotal,0)
 const correct=entries.reduce((n,r)=>n+r.lastCorrect,0)
 if(entries.length<6||total<18||correct/total<.85||entries.filter(r=>r.lastCorrect/r.lastTotal>=.8).length<6)return null
 return conversationLevels[index+1]
}
