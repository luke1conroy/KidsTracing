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
 {english:'I want to drink water.',pinyin:'Wǒ xiǎng hē shuǐ.',tokens:['我','想','喝','水'],tokenPinyin:["wǒ","xiǎng","hē","shuǐ"],pattern:'Subject + 想 + action',patternLabel:'Subject + 想 (xiǎng) + action'},
 {english:'I want to eat.',pinyin:'Wǒ xiǎng chī fàn.',tokens:['我','想','吃饭'],tokenPinyin:["wǒ","xiǎng","chī fàn"],pattern:'Subject + 想 + action',patternLabel:'Subject + 想 (xiǎng) + action'},
 {english:'I am learning Chinese.',pinyin:'Wǒ zài xué Zhōngwén.',tokens:['我','在','学','中文'],tokenPinyin:["wǒ","zài","xué","Zhōngwén"],pattern:'Subject + 在 + action',patternLabel:'Subject + 在 (zài) + action'},
 {english:'Where are you going?',pinyin:'Nǐ qù nǎr?',tokens:['你','去','哪儿'],tokenPinyin:["nǐ","qù","nǎr"],pattern:'Subject + verb + question word',patternLabel:'Subject + verb + question word'},
 {english:'Have you eaten?',pinyin:'Nǐ chī fàn le ma?',tokens:['你','吃饭','了','吗'],tokenPinyin:["nǐ","chī fàn","le","ma"],pattern:'Statement + 吗',patternLabel:'Statement + 吗 (ma)'},
 {english:'I like this.',pinyin:'Wǒ xǐhuan zhège.',tokens:['我','喜欢','这个'],tokenPinyin:["wǒ","xǐhuan","zhège"],pattern:'Subject + 喜欢 + object',patternLabel:'Subject + 喜欢 (xǐhuan) + object'},
 {english:'I do not understand.',pinyin:'Wǒ tīng bu dǒng.',tokens:['我','听','不','懂'],tokenPinyin:["wǒ","tīng","bu","dǒng"],pattern:'Verb + 不 + result',patternLabel:'Verb + 不 (bu) + result'},
 {english:'Please speak a little more slowly.',pinyin:'Qǐng shuō màn yìdiǎn.',tokens:['请','说','慢','一点'],tokenPinyin:["qǐng","shuō","màn","yìdiǎn"],pattern:'请 + request',patternLabel:'请 (qǐng) + request'},
 {"english":"I went to the supermarket yesterday.","pinyin":"Wǒ zuótiān qù le chāoshì.","tokens":["我","昨天","去","了","超市"],"tokenPinyin":["wǒ","zuótiān","qù","le","chāoshì"],"pattern":"Time + completed action + 了","patternLabel":"Time + completed action + 了 (le)"},
 {"english":"I will go to work tomorrow.","pinyin":"Wǒ míngtiān yào shàngbān.","tokens":["我","明天","要","上班"],"tokenPinyin":["wǒ","míngtiān","yào","shàngbān"],"pattern":"Time + 要 + action","patternLabel":"Time + 要 (yào) + action"},
 {"english":"This one is cheaper than that one.","pinyin":"Zhège bǐ nàge piányi.","tokens":["这个","比","那个","便宜"],"tokenPinyin":["zhège","bǐ","nàge","piányi"],"pattern":"A + 比 + B + adjective","patternLabel":"A + 比 (bǐ) + B + adjective"},
 {"english":"I am learning Chinese because it is interesting.","pinyin":"Wǒ xué Zhōngwén, yīnwèi hěn yǒuyìsi.","tokens":["我","学","中文","因为","很","有意思"],"tokenPinyin":["wǒ","xué","Zhōngwén","yīnwèi","hěn","yǒuyìsi"],"pattern":"Statement + 因为 + reason","patternLabel":"Statement + 因为 (yīnwèi) + reason"},
 {"english":"Can you help me?","pinyin":"Nǐ néng bāng wǒ ma?","tokens":["你","能","帮","我","吗"],"tokenPinyin":["nǐ","néng","bāng","wǒ","ma"],"pattern":"能 + verb + 吗","patternLabel":"能 (néng) + verb + 吗 (ma)"},
 {"english":"I have never been to Beijing.","pinyin":"Wǒ méi qù guo Běijīng.","tokens":["我","没","去","过","北京"],"tokenPinyin":["wǒ","méi","qù","guo","Běijīng"],"pattern":"没 + verb + 过","patternLabel":"没 (méi) + verb + 过 (guo)"},
 {"english":"Let's go together.","pinyin":"Wǒmen yìqǐ qù ba.","tokens":["我们","一起","去","吧"],"tokenPinyin":["wǒmen","yìqǐ","qù","ba"],"pattern":"一起 + action + 吧","patternLabel":"一起 (yìqǐ) + action + 吧 (ba)"},
 {"english":"Please wait a moment.","pinyin":"Qǐng děng yíxià.","tokens":["请","等","一下"],"tokenPinyin":["qǐng","děng","yíxià"],"pattern":"请 + verb + 一下","patternLabel":"请 (qǐng) + verb + 一下 (yíxià)"},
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
