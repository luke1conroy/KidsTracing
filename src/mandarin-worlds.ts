export const worlds=[
 {id:'greetings',title:'First words',hanzi:'你好',pinyin:'nǐ hǎo',icon:'👋',theme:'Greetings',minimum:6},
 {id:'numbers',title:'Number market',hanzi:'数字',pinyin:'shùzì',icon:'🔢',theme:'Numbers',minimum:10},
 {id:'family',title:'Family village',hanzi:'家庭',pinyin:'jiātíng',icon:'🏡',theme:'Family',minimum:10},
 {id:'home',title:'At home',hanzi:'家',pinyin:'jiā',icon:'🛋️',theme:'At home',minimum:6},
 {id:'food',title:'Food street',hanzi:'美食',pinyin:'měishí',icon:'🥟',theme:'Food and drink',minimum:9},
 {id:'daily',title:'Conversation square',hanzi:'聊天',pinyin:'liáotiān',icon:'💬',theme:'Daily conversation',minimum:6},
 {id:'shopping',title:'Shopping district',hanzi:'购物',pinyin:'gòuwù',icon:'🛍️',theme:'Shopping',minimum:6},
 {id:'transport',title:'Travel station',hanzi:'交通',pinyin:'jiāotōng',icon:'🚆',theme:'Transport',minimum:8},
 {id:'directions',title:'City explorer',hanzi:'方向',pinyin:'fāngxiàng',icon:'🧭',theme:'Directions',minimum:8},
 {id:'time',title:'Daily routines',hanzi:'时间',pinyin:'shíjiān',icon:'🕒',theme:'Time',minimum:8},
 {id:'feelings',title:'Express yourself',hanzi:'感受',pinyin:'gǎnshòu',icon:'🌟',theme:'Feelings',minimum:8}
] as const
export type World=typeof worlds[number]
export type WorldResult={topic?:string;correct:number;total:number;challenge?:boolean}
export function challengeStars(result:WorldResult,world:World):number{
 if(!result.challenge||result.topic!==world.theme||!Number.isInteger(result.total)||!Number.isInteger(result.correct)||result.total<world.minimum||result.correct<0||result.correct>result.total)return 0
 const ratio=result.correct/result.total
 return ratio===1?3:ratio>=.9?2:ratio>=.8?1:0
}
export function worldProgress(results:readonly WorldResult[]){
 let previous=true
 return worlds.map(world=>{
  const stars=results.reduce((best,r)=>Math.max(best,challengeStars(r,world)),0)
  const unlocked=previous||stars>0
  previous=previous&&stars>0
  return {world,stars,unlocked}
 })
}
export function chooseChallenge<T extends {id:string;theme?:string}>(pool:readonly T[],world:World):T[]{
 const unique=new Map<string,T>()
 for(const item of pool)if(item.theme===world.theme&&item.id.startsWith('word:')&&!unique.has(item.id))unique.set(item.id,item)
 return [...unique.values()].slice(0,world.minimum)
}
