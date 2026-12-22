import {test} from 'node:test'
import assert from 'node:assert/strict'
import {liveTopics,openingInstruction} from '../src/mandarin-live-topics.ts'
test('live role-play topics have distinct stable identifiers and opening goals',()=>{
 assert.equal(liveTopics.length,7)
 assert.equal(new Set(liveTopics.map(t=>t.id)).size,liveTopics.length)
 for(const topic of liveTopics){
  const instruction=openingInstruction(topic.id,'slow')
  assert.ok(instruction.includes(topic.goal))
  assert.match(instruction,/extra slowly/)
  assert.match(instruction,/Never invent pronunciation errors/)
  assert.match(instruction,/learning card/)
 }
})
test('unrecognised settings fall back to a safe predefined beginner topic',()=>{
 assert.equal(openingInstruction('unknown','unknown'),openingInstruction('everyday','natural'))
 assert.match(openingInstruction('food','natural'),/natural beginner pace/)
})
