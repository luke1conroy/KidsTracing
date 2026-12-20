import {test} from 'node:test'
import assert from 'node:assert/strict'
import {scenarios} from '../src/mandarin-scenarios.ts'
test('each scripted turn has a valid distinct set of replies and feedback',()=>{
 for(const scenario of scenarios){
  assert.ok(scenario.turns.length>0)
  for(const turn of scenario.turns){
   assert.ok(turn.prompt&&turn.pinyin&&turn.meaning&&turn.reply&&turn.replyPinyin&&turn.note)
   assert.ok(Number.isInteger(turn.correct)&&turn.correct>=0&&turn.correct<turn.choices.length)
   assert.equal(new Set(turn.choices).size,turn.choices.length)
  }
 }
})
