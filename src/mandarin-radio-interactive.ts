import type {RadioCard,RadioTopic,RadioWord,RadioPrefs} from './mandarin-radio.ts'
import {gradePractice,type PracticeTarget} from './mandarin-graded-lesson.ts'
export type RadioCommand={kind:'next'|'previous'|'repeat'|'stop'|'play'|'review'|'slower'}|{kind:'generate';topic:RadioTopic|'mix'}
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu,'')
export function parseRadioCommand(value:string):RadioCommand|null{
 const t=normalize(value)
 const exact:Record<string,RadioCommand['kind']>={next:'next',nextstory:'next',下一条:'next',下一个:'next',previous:'previous',previousstory:'previous',上一条:'previous',repeat:'repeat',repeatstory:'repeat',replay:'repeat',重复:'repeat',再听一遍:'repeat',stop:'stop',stopradio:'stop',pause:'stop',停止:'stop',暂停:'stop',play:'play',continue:'play',继续:'play',播放:'play',reviewstory:'review',review:'review',复习故事:'review',复习:'review',slower:'slower',slow:'slower',慢一点:'slower'}
 const kind=Object.hasOwn(exact,t)?exact[t]:undefined;if(kind&&kind!=='generate')return {kind}
 const topics:Record<string,RadioTopic|'mix'>={myradio:'mix',radio:'mix',news:'mix',我的电台:'mix',电台:'mix',football:'football',premierleague:'football',英超:'football',足球:'football',worldnews:'world',世界新闻:'world',国际新闻:'world',irishnews:'irish',爱尔兰新闻:'irish',limerick:'local',利默里克:'local',rugby:'rugby',橄榄球:'rugby',warhammer:'painting',40k:'painting',painting:'painting',战锤:'painting',模型涂装:'painting',armies:'armies',40karmies:'armies',军队:'armies',custom:'custom',自定义:'custom'}
 const match=t.match(/^(?:generatenewsfor|generatestoriesfor|generate|生成)(.+)$/)
 if(match&&Object.hasOwn(topics,match[1]))return {kind:'generate',topic:topics[match[1]]}
 return null
}
export type ReviewQuestion={word:RadioWord;target:PracticeTarget}
export function reviewQuestions(card:RadioCard,level:RadioPrefs['level']):ReviewQuestion[]{
 if(card.kind!=='searched'||!card.citation)return []
 const words=card.words.filter(w=>/^\p{Script=Han}{1,12}$/u.test(w.hanzi)&&card.hanzi.includes(w.hanzi)&&w.english.trim()&&w.english.length<=160&&w.pinyin.trim()&&w.pinyin.length<=160)
 const sorted=[...new Map(words.map(w=>[w.hanzi,w])).values()].sort((a,b)=>level==='Beginner'?a.hanzi.length-b.hanzi.length:b.hanzi.length-a.hanzi.length)
 return sorted.slice(0,level==='Beginner'?1:2).map(word=>({word,target:{hanzi:word.hanzi,pinyin:word.pinyin,english:word.english,words:[word.hanzi]}}))
}
export type RadioReviewAttempt={day:string;storyId:string;word:RadioWord;attempt:number;score:number|null;xp:number}
export type RadioReviewHistory={version:1;attempts:RadioReviewAttempt[]}
export const radioReviewKey=(profile:string)=>'mandarinlab:radio-review:v1:'+profile
function validWord(v:unknown):v is RadioWord{if(!v||typeof v!=='object')return false;const x=v as RadioWord;return typeof x.hanzi==='string'&&/^\p{Script=Han}{1,12}$/u.test(x.hanzi)&&typeof x.pinyin==='string'&&x.pinyin.trim().length>0&&x.pinyin.length<=160&&typeof x.english==='string'&&x.english.trim().length>0&&x.english.length<=160&&Object.keys(x).length===3}
export function validRadioReviews(v:unknown):v is RadioReviewHistory{
 if(!v||typeof v!=='object')return false
 const x=v as RadioReviewHistory
 return x.version===1&&Object.keys(x).length===2&&Array.isArray(x.attempts)&&x.attempts.length<=1000&&x.attempts.every(a=>a&&Object.keys(a).length===6&&typeof a.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(a.day)&&typeof a.storyId==='string'&&a.storyId.length<=80&&validWord(a.word)&&Number.isInteger(a.attempt)&&a.attempt>=1&&a.attempt<=3&&(a.score===null||a.score===0||a.score===100)&&[0,1].includes(a.xp)&&(a.xp===0||a.score===100))
}
export function readRadioReviews(raw:string|null):RadioReviewHistory{try{const x=JSON.parse(raw??'null');if(validRadioReviews(x))return x}catch{}return {version:1,attempts:[]}}
export function markRadioReview(history:RadioReviewHistory,card:RadioCard,q:ReviewQuestion,answer:string,attempt:number,now=new Date()){
 const grade=gradePractice(q.target,answer)
 const score=grade?grade.score:null
 const day=now.toISOString().slice(0,10)
 const xp=score===100&&!history.attempts.some(a=>a.day===day&&a.storyId===card.id&&a.word.hanzi===q.word.hanzi&&a.xp===1)?1:0
 const entry:RadioReviewAttempt={day,storyId:card.id,word:q.word,attempt,score,xp}
 const next={version:1 as const,attempts:[...history.attempts,entry].slice(-1000)}
 return {entry,history:next,correct:!!grade&&grade.correct===grade.total}
}
export function missedRadioWords(history:RadioReviewHistory){
 const words=new Map<string,RadioWord>()
 for(const attempt of history.attempts)if(attempt.score===0)words.set(attempt.word.hanzi,attempt.word);else if(attempt.score===100)words.delete(attempt.word.hanzi)
 return [...words.values()]
}
