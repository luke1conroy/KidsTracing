import {normalizeMandarin} from './mandarin-speech-match.ts'
export type ExampleReply={choices:readonly string[];correct:number;replyPinyin:string}

/** Strict example recall, not semantic or pronunciation judgement. */
export function matchesExampleReply(q:ExampleReply,answer:string):boolean{
 const normalized=normalizeMandarin(answer)
 return normalized.length>0&&(normalized===normalizeMandarin(q.choices[q.correct]??'')||normalized===normalizeMandarin(q.replyPinyin))
}
