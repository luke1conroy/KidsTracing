import test from 'node:test'
import assert from 'node:assert/strict'
import {tutorTopics} from '../src/mandarin-tutor-curriculum.ts'
import {scenarios} from '../src/mandarin-scenarios.ts'
import {sentences} from '../src/mandarin-drills.ts'
test('expanded curriculum includes family and practical conversation topics',()=>{
 assert.ok(tutorTopics.length>=46)
 for(const name of ['Morning and bedtime','Talking with in-laws','Food preferences and allergies','At the airport','Telling a story'])assert.ok(tutorTopics.some(t=>t.name===name))
})
test('offline scenarios contain unique titles and valid bilingual answers',()=>{
 assert.equal(new Set(scenarios.map(s=>s.title)).size,scenarios.length)
 for(const s of scenarios)for(const t of s.turns){
  assert.equal(t.choices.length,3);assert.equal(t.choicePinyin.length,3)
  assert.ok(Number.isInteger(t.correct)&&t.correct>=0&&t.correct<3)
  assert.equal(t.choicePinyin[t.correct],t.replyPinyin)
  assert.equal(new Set(t.choices).size,3)
  assert.ok(t.prompt&&t.pinyin&&t.meaning&&t.reply&&t.note)
 }
})
test('expanded grammar drills have pinyin for every token',()=>{
 assert.ok(sentences.length>=16)
 for(const s of sentences){assert.equal(s.tokens.length,s.tokenPinyin.length);assert.ok(s.patternLabel&&s.english)}
})
