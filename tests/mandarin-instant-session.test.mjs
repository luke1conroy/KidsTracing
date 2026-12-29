import test from 'node:test'
import assert from 'node:assert/strict'
import {instantTurn,prepareInstant} from '../src/mandarin-instant-session.ts'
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
