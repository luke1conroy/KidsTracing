import type {Stroke} from './trace'
import hanzi from './mandarin-data.json' with {type:'json'}

export type MandarinEntry = {word:string; pinyin:string; english:string; theme:string}

export const mandarin: readonly MandarinEntry[] = [
 {"word":"一","pinyin":"yī","english":"one","theme":"Numbers"},
 {"word":"木","pinyin":"mù","english":"tree / wood","theme":"Nature"},
 {"word":"二","pinyin":"èr","english":"two","theme":"Numbers"},
 {"word":"三","pinyin":"sān","english":"three","theme":"Numbers"},
 {"word":"四","pinyin":"sì","english":"four","theme":"Numbers"},
 {"word":"五","pinyin":"wǔ","english":"five","theme":"Numbers"},
 {"word":"六","pinyin":"liù","english":"six","theme":"Numbers"},
 {"word":"七","pinyin":"qī","english":"seven","theme":"Numbers"},
 {"word":"八","pinyin":"bā","english":"eight","theme":"Numbers"},
 {"word":"九","pinyin":"jiǔ","english":"nine","theme":"Numbers"},
 {"word":"十","pinyin":"shí","english":"ten","theme":"Numbers"},
 {"word":"百","pinyin":"bǎi","english":"hundred","theme":"Numbers"},
 {"word":"妈妈","pinyin":"māma","english":"mum","theme":"Family"},
 {"word":"爸爸","pinyin":"bàba","english":"dad","theme":"Family"},
 {"word":"哥哥","pinyin":"gēge","english":"older brother","theme":"Family"},
 {"word":"姐姐","pinyin":"jiějie","english":"older sister","theme":"Family"},
 {"word":"弟弟","pinyin":"dìdi","english":"younger brother","theme":"Family"},
 {"word":"妹妹","pinyin":"mèimei","english":"younger sister","theme":"Family"},
 {"word":"爷爷","pinyin":"yéye","english":"dad’s dad","theme":"Family"},
 {"word":"奶奶","pinyin":"nǎinai","english":"dad’s mum","theme":"Family"},
 {"word":"家人","pinyin":"jiārén","english":"family","theme":"Family"},
 {"word":"朋友","pinyin":"péngyou","english":"friend","theme":"Family"},
 {"word":"人","pinyin":"rén","english":"person","theme":"Body"},
 {"word":"手","pinyin":"shǒu","english":"hand","theme":"Body"},
 {"word":"口","pinyin":"kǒu","english":"mouth","theme":"Body"},
 {"word":"耳朵","pinyin":"ěrduo","english":"ear","theme":"Body"},
 {"word":"眼睛","pinyin":"yǎnjing","english":"eye","theme":"Body"},
 {"word":"鼻子","pinyin":"bízi","english":"nose","theme":"Body"},
 {"word":"头","pinyin":"tóu","english":"head","theme":"Body"},
 {"word":"脚","pinyin":"jiǎo","english":"foot","theme":"Body"},
 {"word":"牙","pinyin":"yá","english":"tooth","theme":"Body"},
 {"word":"脸","pinyin":"liǎn","english":"face","theme":"Body"},
 {"word":"猫","pinyin":"māo","english":"cat","theme":"Animals"},
 {"word":"狗","pinyin":"gǒu","english":"dog","theme":"Animals"},
 {"word":"鸟","pinyin":"niǎo","english":"bird","theme":"Animals"},
 {"word":"鱼","pinyin":"yú","english":"fish","theme":"Animals"},
 {"word":"牛","pinyin":"niú","english":"cow","theme":"Animals"},
 {"word":"马","pinyin":"mǎ","english":"horse","theme":"Animals"},
 {"word":"羊","pinyin":"yáng","english":"sheep","theme":"Animals"},
 {"word":"兔子","pinyin":"tùzi","english":"rabbit","theme":"Animals"},
 {"word":"熊猫","pinyin":"xióngmāo","english":"panda","theme":"Animals"},
 {"word":"鸭子","pinyin":"yāzi","english":"duck","theme":"Animals"},
 {"word":"水","pinyin":"shuǐ","english":"water","theme":"Food and drink"},
 {"word":"米饭","pinyin":"mǐfàn","english":"rice","theme":"Food and drink"},
 {"word":"面条","pinyin":"miàntiáo","english":"noodles","theme":"Food and drink"},
 {"word":"苹果","pinyin":"píngguǒ","english":"apple","theme":"Food and drink"},
 {"word":"香蕉","pinyin":"xiāngjiāo","english":"banana","theme":"Food and drink"},
 {"word":"牛奶","pinyin":"niúnǎi","english":"milk","theme":"Food and drink"},
 {"word":"鸡蛋","pinyin":"jīdàn","english":"egg","theme":"Food and drink"},
 {"word":"面包","pinyin":"miànbāo","english":"bread","theme":"Food and drink"},
 {"word":"西瓜","pinyin":"xīguā","english":"watermelon","theme":"Food and drink"},
 {"word":"日","pinyin":"rì","english":"sun","theme":"Nature"},
 {"word":"月","pinyin":"yuè","english":"moon","theme":"Nature"},
 {"word":"山","pinyin":"shān","english":"mountain","theme":"Nature"},
 {"word":"火","pinyin":"huǒ","english":"fire","theme":"Nature"},
 {"word":"花","pinyin":"huā","english":"flower","theme":"Nature"},
 {"word":"草","pinyin":"cǎo","english":"grass","theme":"Nature"},
 {"word":"雨","pinyin":"yǔ","english":"rain","theme":"Nature"},
 {"word":"雪","pinyin":"xuě","english":"snow","theme":"Nature"},
 {"word":"风","pinyin":"fēng","english":"wind","theme":"Nature"},
 {"word":"红","pinyin":"hóng","english":"red","theme":"Colours and sizes"},
 {"word":"蓝","pinyin":"lán","english":"blue","theme":"Colours and sizes"},
 {"word":"绿","pinyin":"lǜ","english":"green","theme":"Colours and sizes"},
 {"word":"黄","pinyin":"huáng","english":"yellow","theme":"Colours and sizes"},
 {"word":"黑","pinyin":"hēi","english":"black","theme":"Colours and sizes"},
 {"word":"白","pinyin":"bái","english":"white","theme":"Colours and sizes"},
 {"word":"大","pinyin":"dà","english":"big","theme":"Colours and sizes"},
 {"word":"小","pinyin":"xiǎo","english":"small","theme":"Colours and sizes"},
 {"word":"高","pinyin":"gāo","english":"tall","theme":"Colours and sizes"},
 {"word":"长","pinyin":"cháng","english":"long","theme":"Colours and sizes"},
 {"word":"书","pinyin":"shū","english":"book","theme":"Home and school"},
 {"word":"笔","pinyin":"bǐ","english":"pen","theme":"Home and school"},
 {"word":"门","pinyin":"mén","english":"door","theme":"Home and school"},
 {"word":"桌子","pinyin":"zhuōzi","english":"table","theme":"Home and school"},
 {"word":"椅子","pinyin":"yǐzi","english":"chair","theme":"Home and school"},
 {"word":"床","pinyin":"chuáng","english":"bed","theme":"Home and school"},
 {"word":"学校","pinyin":"xuéxiào","english":"school","theme":"Home and school"},
 {"word":"书包","pinyin":"shūbāo","english":"schoolbag","theme":"Home and school"},
 {"word":"老师","pinyin":"lǎoshī","english":"teacher","theme":"Home and school"},
 {"word":"灯","pinyin":"dēng","english":"lamp","theme":"Home and school"},
 {"word":"走","pinyin":"zǒu","english":"walk","theme":"Actions"},
 {"word":"跑","pinyin":"pǎo","english":"run","theme":"Actions"},
 {"word":"跳","pinyin":"tiào","english":"jump","theme":"Actions"},
 {"word":"看","pinyin":"kàn","english":"look","theme":"Actions"},
 {"word":"听","pinyin":"tīng","english":"listen","theme":"Actions"},
 {"word":"吃","pinyin":"chī","english":"eat","theme":"Actions"},
 {"word":"喝","pinyin":"hē","english":"drink","theme":"Actions"},
 {"word":"坐","pinyin":"zuò","english":"sit","theme":"Actions"},
 {"word":"写","pinyin":"xiě","english":"write","theme":"Actions"},
 {"word":"画","pinyin":"huà","english":"draw","theme":"Actions"},
 {"word":"你好","pinyin":"nǐ hǎo","english":"hello","theme":"Everyday words"},
 {"word":"谢谢","pinyin":"xièxie","english":"thank you","theme":"Everyday words"},
 {"word":"再见","pinyin":"zàijiàn","english":"goodbye","theme":"Everyday words"},
 {"word":"早上","pinyin":"zǎoshang","english":"morning","theme":"Everyday words"},
 {"word":"晚上","pinyin":"wǎnshang","english":"evening","theme":"Everyday words"},
 {"word":"今天","pinyin":"jīntiān","english":"today","theme":"Everyday words"},
 {"word":"明天","pinyin":"míngtiān","english":"tomorrow","theme":"Everyday words"},
 {"word":"快乐","pinyin":"kuàilè","english":"happy","theme":"Everyday words"},
 {"word":"玩具","pinyin":"wánjù","english":"toy","theme":"Everyday words"},
 {"word":"汽车","pinyin":"qìchē","english":"car","theme":"Everyday words"}
]

const medians: Record<string,number[][][]> = hanzi.medians
const cache = new Map<string,Stroke[]>()

/** Map the source's up-axis coordinates to screen coordinates, preserving proportions and source stroke order. */
export function mandarinStrokes(word:string):Stroke[]{
 const existing = cache.get(word)
 if(existing) return existing
 const characters=[...word]
 if(!characters.length||characters.some(c=>!Object.hasOwn(medians,c))) return []
 const cell=characters.length===1?150:125
 const side=(300-cell*characters.length)/2
 const result=characters.flatMap((character,index)=>medians[character].map(stroke=>{
  const scale=cell/1024
  const samples=stroke.map(([x,y])=>({x:side+cell*index+x*scale,y:90+(388-y)*scale}))
  return {a:samples[0],b:samples.at(-1)!,samples}
 }))
 cache.set(word,result)
 return result
}
