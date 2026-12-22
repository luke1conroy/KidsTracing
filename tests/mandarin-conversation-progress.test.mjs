import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseConversationHistory,recordConversation,recommendedConversation} from '../src/mandarin-conversation-progress.ts'
const now=1000000000, day=86400000
test('missed conversations are due immediately and perfect replies expand review intervals',()=>{
 let h=recordConversation({},'Food',1,3,now)
 assert.equal(h.Food.due,now)
 assert.equal(recommendedConversation(['Home','Food'],h,now),1)
 h=recordConversation(h,'Food',3,3,now)
 assert.equal(h.Food.due,now+day)
 assert.equal(recommendedConversation(['Home','Food'],h,now),0)
 h=recordConversation(h,'Food',3,3,now+day)
 assert.equal(h.Food.interval,2)
 assert.equal(h.Food.correct,7)
 assert.equal(h.Food.total,9)
 assert.deepEqual(parseConversationHistory(JSON.stringify(h)),h)
})
test('invalid persisted results are ignored',()=>{
 assert.deepEqual(parseConversationHistory('broken'),{})
 assert.deepEqual(parseConversationHistory('{"Food":{"attempts":1}}'),{})
 assert.deepEqual(recordConversation({},'Food',4,3,now),{})
})
test('lower-scoring due conversations take priority',()=>{
 let h=recordConversation({},'Home',2,3,now)
 h=recordConversation(h,'Food',0,3,now)
 assert.equal(recommendedConversation(['Home','Food'],h,now),1)
})
