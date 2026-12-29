import test from 'node:test'
import assert from 'node:assert/strict'
import {SpeechSessionGate} from '../src/mandarin-speech-session.ts'

test('rapid repeated start cannot create a second microphone session',()=>{
 const gate=new SpeechSessionGate()
 const first=gate.begin()
 assert.notEqual(first,null)
 assert.equal(gate.begin(),null)
 assert.equal(gate.finish(first),true)
 assert.notEqual(gate.begin(),first)
})
test('cancel invalidates pending permission and recognition callbacks',()=>{
 const gate=new SpeechSessionGate()
 const first=gate.begin(), cancelled=gate.cancel()
 assert.equal(gate.isCurrent(first),false)
 assert.equal(gate.finish(first),false)
 assert.equal(gate.begin(),null)
 assert.equal(gate.finish(cancelled),true)
 const next=gate.begin()
 assert.equal(gate.isCurrent(next),true)
 assert.equal(gate.finish(cancelled),false)
})
