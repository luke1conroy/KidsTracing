import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sentences,toneQuestions,toneLabels,sentenceMatches,tileOrder} from '../src/mandarin-drills.ts'

test('tone questions cover all five categories',()=>{
 assert.deepEqual([...new Set(toneQuestions.map(q=>q.tone))].sort(),[0,1,2,3,4])
 assert.equal(toneLabels.length,5)
})
test('sentence grading requires exact target order and length',()=>{
 for(const q of sentences){
  assert.equal(sentenceMatches(q.tokens,[...q.tokens]),true)
  assert.equal(sentenceMatches(q.tokens,q.tokens.slice(1)),false)
  assert.equal(sentenceMatches(q.tokens,[...q.tokens].reverse()),false)
 }
})
test('tile order is a nonidentity permutation for multi-token sentences',()=>{
 for(let length=2;length<=8;length++)for(let seed=0;seed<20;seed++){
  const order=tileOrder(length,seed)
  const expected=Array.from({length},(_,i)=>i)
  assert.deepEqual([...order].sort((a,b)=>a-b),expected)
  assert.notDeepEqual(order,expected)
 }
})
