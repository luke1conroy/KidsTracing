import test from 'node:test'
import assert from 'node:assert/strict'
import {scenarios} from '../src/mandarin-scenarios.ts'
import {transcriptMatch} from '../src/mandarin-speech-match.ts'

test('guided conversations have unique titles and complete bilingual turns',()=>{
 assert.equal(new Set(scenarios.map(s=>s.title)).size,scenarios.length)
 for(const s of scenarios){
  assert.ok(s.turns.length>=2,s.title)
  for(const q of s.turns){
   for(const value of [q.prompt,q.pinyin,q.meaning,q.reply,q.replyPinyin,q.note])assert.ok(value.trim(),s.title)
   assert.equal(q.choices.length,q.choicePinyin.length)
   assert.equal(new Set(q.choices).size,q.choices.length)
   assert.ok(Number.isInteger(q.correct)&&q.correct>=0&&q.correct<q.choices.length)
   assert.equal(q.replyPinyin,q.choicePinyin[q.correct])
   assert.ok(transcriptMatch(q.choices[q.correct],q.choices[q.correct].replace(/[\p{P}]/gu,'')))
   for(let i=0;i<q.choices.length;i++)if(i!==q.correct)assert.equal(transcriptMatch(q.choices[q.correct],q.choices[i]),false)
  }
 }
})
