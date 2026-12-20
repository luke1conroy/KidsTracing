import {parseCard,type LearningCard} from './mandarin-live-card.ts'
export type SavedCorrection=Pick<LearningCard,'hanzi'|'pinyin'|'english'|'correction'>
export function readCorrections(raw:string|null):SavedCorrection[]{
 try{
  const data:unknown=JSON.parse(raw??'[]')
  if(!Array.isArray(data))return []
  return data.slice(0,40).flatMap(v=>{
   const card=parseCard(JSON.stringify({...v,learnerHanzi:'',learnerPinyin:''}))
   return card&&card.correction.trim()?[toCorrection(card)]:[]
  })
 }catch{return []}
}
function toCorrection(c:LearningCard):SavedCorrection{
 return {hanzi:c.hanzi,pinyin:c.pinyin,english:c.english,correction:c.correction}
}
export function saveCorrection(old:SavedCorrection[],card:LearningCard):SavedCorrection[]{
 if(!card.correction.trim())return old
 return [toCorrection(card),...old.filter(c=>c.hanzi!==card.hanzi||c.correction!==card.correction)].slice(0,40)
}
export function reviewContext(saved:SavedCorrection[]):string{
 return JSON.stringify(saved.slice(0,3).map(c=>({hanzi:c.hanzi.slice(0,200),pinyin:c.pinyin.slice(0,300),english:c.english.slice(0,300),correction:c.correction.slice(0,400)})))
}
