import {test} from 'node:test'
import assert from 'node:assert/strict'
import {transcriptMatch} from '../src/mandarin-speech-match.ts'
test('ignores punctuation and spaces but not missing words',()=>{
 assert.equal(transcriptMatch('我想喝水。','我 想喝水！'),true)
 assert.equal(transcriptMatch('我想喝水','我喝水'),false)
 assert.equal(transcriptMatch('',''),false)
})
