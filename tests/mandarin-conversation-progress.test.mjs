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

test('difficulty progression requires varied recent results and sufficient recall',async()=>{
 const {nextConversationLevel}=await import('../src/mandarin-conversation-progress.ts')
 const titles=['a','b','c','d','e','f']
 let h={}
 for(let i=0;i<20;i++)h=recordConversation(h,'a',3,3,now)
 assert.equal(nextConversationLevel('Beginner',h,titles),null)
 for(const title of titles)h=recordConversation(h,title,3,3,now)
 assert.equal(nextConversationLevel('Beginner',h,titles),'Elementary')
 assert.equal(nextConversationLevel('Elementary',h,titles),'Intermediate')
 assert.equal(nextConversationLevel('Intermediate',h,titles),null)
 h=recordConversation(h,'f',1,3,now)
 assert.equal(nextConversationLevel('Beginner',h,titles),null)
})
