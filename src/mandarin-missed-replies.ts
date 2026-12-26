export type MissedReplies=Record<string,string[]>
export function parseMissedReplies(raw:string|null):MissedReplies{
 try{
 const v=JSON.parse(raw??'{}')
 if(!v||typeof v!=='object'||Array.isArray(v))return {}
 return Object.fromEntries(Object.entries(v).slice(0,200).filter(([k,a])=>k.length<=120&&Array.isArray(a)).map(([k,a])=>[k,[...new Set((a as unknown[]).filter((x):x is string=>typeof x==='string'&&x.length>0&&x.length<=1000))].slice(0,100)]))
 }catch{return {}}
}
export function replyKey(turn:{prompt:string;choices:readonly string[];correct:number}){return turn.prompt+'\n'+turn.choices[turn.correct]}
export function updateMissedReplies(history:MissedReplies,title:string,key:string,correct:boolean):MissedReplies{
 const current=history[title]??[]
 const next=correct?current.filter(x=>x!==key):[...new Set([...current,key])]
 return {...history,[title]:next}
}
export function pendingReplyIndices(history:MissedReplies,title:string,turns:readonly {prompt:string;choices:readonly string[];correct:number}[]){
 const keys=new Set(history[title]??[])
 return turns.flatMap((turn,i)=>keys.has(replyKey(turn))?[i]:[])
}
