import {test} from 'node:test'
import assert from 'node:assert/strict'
import {emptyStats,recordAnswer,recommendSkill,listeningOptions,skills} from '../src/mandarin-learning.ts'
test('recommendations establish a baseline and then select the weakest skill',()=>{
 let stats=emptyStats()
 assert.equal(recommendSkill(stats),'recall')
 for(const skill of skills)for(let i=0;i<5;i++)stats=recordAnswer(stats,skill,skill!=='tones')
 assert.equal(recommendSkill(stats),'tones')
 assert.deepEqual(stats.tones,{attempts:5,correct:0})
})
test('listening choices include the target exactly once and distinct meanings',()=>{
 const deck=['one','two','three','four','five','two'].map(english=>({english}))
 for(let i=0;i<deck.length;i++){
  const options=listeningOptions(deck,i)
  assert.equal(options.length,4)
  assert.equal(options.filter(c=>c.english===deck[i].english).length,1)
  assert.equal(new Set(options.map(c=>c.english)).size,4)
 }
 assert.deepEqual(listeningOptions([],0),[])
})
