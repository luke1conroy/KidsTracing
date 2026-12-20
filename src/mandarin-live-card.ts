export type LearningCard={hanzi:string;pinyin:string;english:string;correction:string;learnerHanzi:string;learnerPinyin:string}
export function parseCard(raw:string):LearningCard|null{
 try{
  const c=JSON.parse(raw) as LearningCard
  const fields=['hanzi','pinyin','english','correction','learnerHanzi','learnerPinyin'] as const
  if(!c||!fields.every(k=>typeof c[k]==='string'&&c[k].length<=2000)||!c.hanzi.trim()||!c.pinyin.trim()||!c.english.trim())return null
  if(c.learnerHanzi.trim()&&!c.learnerPinyin.trim())return null
  return c
 }catch{return null}
}
