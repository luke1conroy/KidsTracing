export const toneQuestions = [
 {hanzi:'妈',pinyin:'mā',tone:1,meaning:'mother'},
 {hanzi:'麻',pinyin:'má',tone:2,meaning:'hemp'},
 {hanzi:'马',pinyin:'mǎ',tone:3,meaning:'horse'},
 {hanzi:'骂',pinyin:'mà',tone:4,meaning:'scold'},
 {hanzi:'吗',pinyin:'ma',tone:0,meaning:'question particle'},
 {hanzi:'书',pinyin:'shū',tone:1,meaning:'book'},
 {hanzi:'人',pinyin:'rén',tone:2,meaning:'person'},
 {hanzi:'水',pinyin:'shuǐ',tone:3,meaning:'water'},
 {hanzi:'去',pinyin:'qù',tone:4,meaning:'go'},
] as const

export const toneLabels = ['Neutral · light','1 · high and level','2 · rising','3 · low/dipping','4 · falling']

export const sentences = [
 {english:'I want to drink water.',pinyin:'Wǒ xiǎng hē shuǐ.',tokens:['我','想','喝','水'],pattern:'Subject + 想 + action'},
 {english:'I want to eat.',pinyin:'Wǒ xiǎng chī fàn.',tokens:['我','想','吃饭'],pattern:'Subject + 想 + action'},
 {english:'I am learning Chinese.',pinyin:'Wǒ zài xué Zhōngwén.',tokens:['我','在','学','中文'],pattern:'Subject + 在 + action'},
 {english:'Where are you going?',pinyin:'Nǐ qù nǎr?',tokens:['你','去','哪儿'],pattern:'Subject + verb + question word'},
 {english:'Have you eaten?',pinyin:'Nǐ chī fàn le ma?',tokens:['你','吃饭','了','吗'],pattern:'Statement + 吗'},
 {english:'I like this.',pinyin:'Wǒ xǐhuan zhège.',tokens:['我','喜欢','这个'],pattern:'Subject + 喜欢 + object'},
 {english:'I do not understand.',pinyin:'Wǒ tīng bu dǒng.',tokens:['我','听','不','懂'],pattern:'Verb + 不 + result'},
 {english:'Please speak a little more slowly.',pinyin:'Qǐng shuō màn yìdiǎn.',tokens:['请','说','慢','一点'],pattern:'请 + request'},
] as const

export function sentenceMatches(expected:readonly string[],actual:readonly string[]):boolean{
 return expected.length===actual.length&&expected.every((token,i)=>token===actual[i])
}
export function tileOrder(length:number,seed:number):number[]{
 const ids=Array.from({length},(_,i)=>i)
 // Deterministic rotation and reversal; keep token identities separate.
 if(length<2)return ids
 const offset=((seed%length)+length)%length
 const result=[...ids.slice(offset),...ids.slice(0,offset)].reverse()
 if(result.every((id,i)=>id===i))return [...ids.slice(1),ids[0]]
 return result
}
