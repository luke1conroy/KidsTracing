import {LINE,TREE} from './trace.ts'
import type {Point,Stroke} from './trace.ts'
import {mandarin,mandarinStrokes} from './mandarin.ts'

export type ChineseMode='characters'|'words'
const countingOrder = [...'一二三四五六七八九十']
const singleCharacters = mandarin.filter(item=>[...item.word].length===1)
export const guidedCharacters = [
 ...countingOrder.flatMap(character=>singleCharacters.filter(item=>item.word===character)),
 ...singleCharacters.filter(item=>!countingOrder.includes(item.word)&&item.word!=='百')
  .sort((a,b)=>mandarinStrokes(a.word).length-mandarinStrokes(b.word).length),
 ...singleCharacters.filter(item=>item.word==='百'),
]
export const guidedWords=mandarin.filter(item=>[...item.word].length>1)
const enlarged=(p:Point):Point=>({x:150+(p.x-150)*1.32,y:90+(p.y-90)*1.32})
const cache=new Map<string,Stroke[][]>()

export function chinesePractice(word:string):Stroke[][]{
 const saved=cache.get(word)
 if(saved)return saved
 const groups=[...word].map(character=>(character==='一'?LINE:character==='木'?TREE:mandarinStrokes(character)).map(stroke=>{
  const a=enlarged(stroke.a),b=enlarged(stroke.b)
  return {a,b,samples:stroke.samples?.map(enlarged)}
 }))
 cache.set(word,groups)
 return groups
}
