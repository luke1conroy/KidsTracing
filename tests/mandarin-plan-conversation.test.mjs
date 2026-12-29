import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlanRequest,collectPlanTurn,parseTutorTurn} from '../src/mandarin-plan-conversation.ts'
const turn={mandarin:'你想喝什么？',pinyin:'Nǐ xiǎng hē shénme?',english:'What would you like to drink?',correction:''}
const connection={sharing:true,models:['available-model']}
test('requires granted plan permission and discovered model; never builds stored requests',()=>{
 assert.throws(()=>createPlanRequest({...connection,sharing:false},'available-model','Lesson',[],'Hello'),/permission/)
 assert.throws(()=>createPlanRequest(connection,'unknown','Lesson',[],'Hello'),/available model/)
 const req=createPlanRequest(connection,'available-model','Ordering food',[],'Hello')
 assert.equal(req.store,false)
 assert.equal(req.stream,true)
 assert.equal(req.input[0].role,'user')
 assert.equal(req.input[0].content,'Hello')
 assert.throws(()=>createPlanRequest(connection,'available-model','Lesson',[],'x'.repeat(2001)))
})
test('completed stream yields bilingual turn; incomplete or failed stream never does',()=>{
 const json=JSON.stringify(turn)
 const events=[{type:'response.output_text.delta',delta:json.slice(0,20)},{type:'response.output_text.delta',delta:json.slice(20)}]
 assert.deepEqual(collectPlanTurn([...events,{type:'response.completed'}]),turn)
 assert.throws(()=>collectPlanTurn(events),/interrupted/)
 assert.throws(()=>collectPlanTurn([...events,{type:'response.incomplete'}]),/did not complete/)
 assert.throws(()=>collectPlanTurn([...events,{type:'response.failed',response:{error:{code:'subscription_sharing_usage_limit_exceeded'}}}]),/no paid fallback/)
})
test('malformed or overlong tutor turns are rejected',()=>{
 assert.throws(()=>parseTutorTurn('{}'))
 assert.throws(()=>parseTutorTurn(JSON.stringify({...turn,mandarin:'Hello'})))
 assert.throws(()=>parseTutorTurn(JSON.stringify({...turn,mandarin:'你'.repeat(201)})))
 assert.deepEqual(parseTutorTurn(JSON.stringify(turn)),turn)
})
test('spoken tutor addresses learner meaning and models corrections aloud',()=>{const r=createPlanRequest(connection,'available-model','Lesson objective: tea',[],'Could you say that in Chinese?');assert.match(r.instructions,/specific detail/);assert.match(r.instructions,/SPOKEN Mandarin/);assert.match(r.instructions,/Chinese or English/);assert.match(r.instructions,/lesson objective/i);assert.equal(r.store,false)})
