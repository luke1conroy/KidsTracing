import {test} from 'node:test'
import assert from 'node:assert/strict'
import {kokoroVoices,kokoroAudition,kokoroAvailable,speakKokoro,checkKokoro} from '../src/mandarin-kokoro.ts'
test('Kokoro audition uses only dedicated Chinese speakers and text',()=>{
 assert.equal(new Set(kokoroVoices.map(v=>v.id)).size,6)
 assert.ok(kokoroVoices.every(v=>v.id>=3&&v.id<=102))
 assert.match(kokoroAudition,/\p{Script=Han}/u)
})
test('non-Android preview cannot send speech to any fallback',async()=>{
 assert.equal(kokoroAvailable(),false)
 await assert.rejects(checkKokoro(),/Android experiment APK/)
 await assert.rejects(speakKokoro('你好',3,new AbortController().signal),/Android experiment APK/)
})
