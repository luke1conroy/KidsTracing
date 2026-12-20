import test from 'node:test'
import assert from 'node:assert/strict'
import {scenarios} from '../src/mandarin-scenarios.ts'
import {sentences} from '../src/mandarin-drills.ts'
test('every conversation choice has a corresponding pinyin reading',()=>{
 for(const s of scenarios)for(const t of s.turns){
  assert.ok(t.pinyin.trim())
  assert.equal(t.choices.length,t.choicePinyin.length)
  assert.ok(t.choicePinyin.every(p=>p.trim()))
  assert.equal(t.choicePinyin[t.correct],t.replyPinyin)
 }
})
test('every sentence tile has pinyin and stable pattern label',()=>{
 for(const s of sentences){
  assert.equal(s.tokens.length,s.tokenPinyin.length)
  assert.ok(s.tokenPinyin.every(p=>p.trim()))
  assert.ok(s.patternLabel.includes(s.pattern.split(' + ')[0]))
 }
})
