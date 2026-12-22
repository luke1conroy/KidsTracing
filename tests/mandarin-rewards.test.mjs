import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readRewards,defaultRewards} from '../src/mandarin-rewards.ts'
test('reward sounds and vibration are opt-in',()=>{
 assert.deepEqual(readRewards(null),defaultRewards)
 assert.deepEqual(readRewards('invalid'),defaultRewards)
 assert.deepEqual(readRewards('{"sound":"true","vibration":1}'),defaultRewards)
})
test('explicit reward settings survive storage and allow reduced feedback',()=>{
 const preferences={sound:true,vibration:true,celebrations:false}
 assert.deepEqual(readRewards(JSON.stringify(preferences)),preferences)
 assert.deepEqual(readRewards('{"celebrations":false}'),{sound:false,vibration:false,celebrations:false})
})
