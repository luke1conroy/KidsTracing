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
test('one local silence extension waits without model retry, then speaks next response',async()=>{
 let listens=0,replies=0,silences=0;const state=await runVoiceLoop('initial',{speak:async()=>{},listen:async()=>++listens===1?'':'我想喝水',reply:async answer=>{assert.equal(answer,'我想喝水');replies++;return 'next'},silence:()=>{silences++}},new AbortController().signal,1)
 assert.equal(state,'limit');assert.equal(listens,2);assert.equal(replies,1);assert.equal(silences,1)
})
test('repeated local silence cannot submit inference or spin forever',async()=>{let listens=0,replies=0;const state=await runVoiceLoop('initial',{speak:async()=>{},listen:async()=>{listens++;return ''},reply:async()=>{replies++;return 'next'},silence:()=>{}},new AbortController().signal);assert.equal(state,'silence');assert.equal(listens,2);assert.equal(replies,0)})
