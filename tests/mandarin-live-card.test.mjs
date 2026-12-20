import test from 'node:test'
import assert from 'node:assert/strict'
import {parseCard} from '../src/mandarin-live-card.ts'
const card={hanzi:'你好',pinyin:'Nǐ hǎo',english:'Hello',correction:'',learnerHanzi:'',learnerPinyin:''}
test('accepts a complete bilingual card',()=>assert.deepEqual(parseCard(JSON.stringify(card)),card))
test('rejects missing pinyin or translation',()=>{
 for(const key of ['pinyin','english','hanzi'])assert.equal(parseCard(JSON.stringify({...card,[key]:''})),null)
 assert.equal(parseCard(JSON.stringify({...card,learnerHanzi:'你好'})),null)
 assert.equal(parseCard('not json'),null)
})
