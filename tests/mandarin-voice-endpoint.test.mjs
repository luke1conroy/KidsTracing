import test from 'node:test'
import assert from 'node:assert/strict'
import {voiceEndpoint} from '../src/mandarin-voice-endpoint.ts'
test('requires a clean HTTPS origin',()=>{
 assert.equal(voiceEndpoint('https://tutor.example.com/'),'https://tutor.example.com/api/voice')
 for(const v of [undefined,'','http://example.com','https://user:pass@example.com','https://example.com/path','https://example.com/?x=1','https://example.com/#x'])assert.equal(voiceEndpoint(v),null)
})
