import test from 'node:test'
import assert from 'node:assert/strict'
import {instantTurn,prepareInstant,tutorFailure} from '../src/mandarin-instant-session.ts'
const allowed={verified:true,models:['instant-eligible'],creditsProtected:true,consent:true}
const reply=JSON.stringify({mandarin:'你好！',pinyin:'Nǐ hǎo!',english:'Hello!',correction:''})
test('closed gates never send requests',async()=>{
 let calls=0
 for(const gate of [{...allowed,verified:false},{...allowed,models:[]},{...allowed,creditsProtected:false},{...allowed,consent:false}]){
  await assert.rejects(instantTurn(gate,'lesson',[],'你好',async()=>{calls++;return reply}))
 }
 assert.equal(calls,0)
})
test('one explicit turn uses the discovered model and never stores provider history',async()=>{
 let requests=[]
 const result=await instantTurn(allowed,'lesson',[],'你好',async raw=>{requests.push(JSON.parse(raw));return reply})
 assert.equal(result.english,'Hello!');assert.equal(requests.length,1);assert.equal(requests[0].model,'instant-eligible');assert.equal(requests[0].store,false);assert.equal(requests[0].stream,true)
})
test('invalid replies and rejected transport do not retry',async()=>{
 let count=0
 for(const send of [async()=>{count++;return '{}'},async()=>{count++;throw Error('quota')}])await assert.rejects(instantTurn(allowed,'lesson',[],'你好',send))
 assert.equal(count,2)
})
test('limits history to last twelve messages',()=>{
 const history=Array.from({length:30},(_,i)=>({role:i%2?'assistant':'user',content:String(i)}))
 const request=prepareInstant(allowed,'lesson',history,'你好');assert.equal(request.input.length,13);assert.equal(request.input[0].content,'18')
})

test('explicit Sol option still needs both consent gates; no automatic fallback',async()=>{
 const sol={...allowed,models:['gpt-6.2-sol']};let requests=[]
 const send=async raw=>{requests.push(JSON.parse(raw));return reply}
 await assert.rejects(instantTurn({...sol,creditsProtected:false},'lesson',[],'你好',send))
 await assert.rejects(instantTurn({...sol,consent:false},'lesson',[],'你好',send))
 assert.equal(requests.length,0)
 await instantTurn(sol,'lesson',[],'你好',send)
 assert.equal(requests.length,1);assert.equal(requests[0].model,'gpt-6.2-sol')
})

test('diagnostics retain safe native codes and pause rejected or exhausted usage',()=>{
 assert.equal(tutorFailure({code:'TUTOR_HTTP_400_ERROR_subscription_sharing_unsupported_capability_param_max_output_tokens'}).blocked,true)
 assert.equal(tutorFailure({code:'TUTOR_STREAM_FAILED_subscription_sharing_usage_limit_exceeded'}).blocked,true)
 assert.equal(tutorFailure({code:'TUTOR_TIMEOUT'}).blocked,false)
 assert.ok(!tutorFailure({code:'access token secret'}).message.includes('secret'))
})
test('invalid model reply returns a safe diagnostic without further requests',async()=>{
 await assert.rejects(instantTurn(allowed,'lesson',[],'你好',async()=> 'not json'),{code:'TUTOR_INVALID_REPLY'})
})

test('unexpected response formats pause further requests and show only a safe diagnostic',()=>{
 for(const code of ['TUTOR_CONTENT_TYPE_PLAIN','TUTOR_CONTENT_JSON_RESPONSE_COMPLETED','TUTOR_CONTENT_HTML']){
  const result=tutorFailure({code});assert.equal(result.blocked,true);assert.ok(result.message.includes(code));assert.ok(result.message.includes('response format'))
 }
})
