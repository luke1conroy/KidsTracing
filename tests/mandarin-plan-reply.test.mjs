import test from 'node:test'
import assert from 'node:assert/strict'
import {matchesExampleReply} from '../src/mandarin-plan-reply.ts'
const q={choices:['还没有。','我很好。'],correct:0,replyPinyin:'Hái méiyǒu.'}
test('example checks tolerate punctuation, spacing and case',()=>{
 assert.equal(matchesExampleReply(q,'还 没有！'),true)
 assert.equal(matchesExampleReply(q,'hái méi yǒu'),true)
})
test('example checks reject empty or different replies and do not infer missing tones',()=>{
 for(const a of ['','。','我很好','hai meiyou','还没有，谢谢','Hǎi méiyǒu'])assert.equal(matchesExampleReply(q,a),false)
})
