import test from 'node:test'
import assert from 'node:assert/strict'
import {runVoiceLoop} from '../src/mandarin-voice-loop.ts'
test('a spoken reply automatically sends one turn only after tutor audio ends',async()=>{
 const order=[];const controller=new AbortController()
 const state=await runVoiceLoop('first',{speak:async t=>{order.push('speak:'+t)},listen:async()=>{order.push('listen');return '你好'},reply:async text=>{order.push('reply:'+text);return 'second'}},controller.signal,1)
 assert.equal(state,'limit');assert.deepEqual(order,['speak:first','listen','reply:你好','speak:second'])
})
test('silence never sends or retries',async()=>{
 let calls=0
 const state=await runVoiceLoop('first',{speak:async()=>{},listen:async()=> '  ',reply:async()=>{calls++;return 'next'}},new AbortController().signal)
 assert.equal(state,'silence');assert.equal(calls,0)
})
test('pause during playback never opens the microphone',async()=>{
 let calls=0;const controller=new AbortController()
 const state=await runVoiceLoop('first',{speak:async()=>controller.abort(),listen:async()=>{calls++;return 'hello'},reply:async()=>{calls++;return 'next'}},controller.signal)
 assert.equal(state,'paused');assert.equal(calls,0)
})
test('pause during recognition discards its late result',async()=>{
 let calls=0;const controller=new AbortController()
 const state=await runVoiceLoop('first',{speak:async()=>{},listen:async()=>{controller.abort();return 'hello'},reply:async()=>{calls++;return 'next'}},controller.signal)
 assert.equal(state,'paused');assert.equal(calls,0)
})
test('pause during inference stops further playback and requests',async()=>{
 let calls=0;const controller=new AbortController()
 const state=await runVoiceLoop('first',{speak:async()=>{calls++},listen:async()=> 'hello',reply:async()=>{controller.abort();return 'next'}},controller.signal)
 assert.equal(state,'paused');assert.equal(calls,1)
})
test('errors propagate without automatically retrying',async()=>{
 let calls=0
 await assert.rejects(runVoiceLoop('first',{speak:async()=>{},listen:async()=> 'hello',reply:async()=>{calls++;throw Error('quota')}},new AbortController().signal))
 assert.equal(calls,1)
})
