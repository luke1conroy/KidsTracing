import {test} from 'node:test'
import assert from 'node:assert/strict'
import {worlds,worldProgress,chooseChallenge,challengeStars} from '../src/mandarin-worlds.ts'
const w=worlds[0]
const result=(correct,total=6)=>({topic:w.theme,correct,total,challenge:true})
test('worlds open in order after actual challenge passes',()=>{
 assert.equal(worldProgress([]).filter(x=>x.unlocked).length,1)
 assert.equal(worldProgress([result(4)])[1].unlocked,false)
 assert.equal(worldProgress([result(5)])[1].unlocked,true)
 assert.equal(worldProgress([result(5)])[2].unlocked,false)
 assert.equal(worldProgress([{...result(6),challenge:false}])[0].stars,0)
})
test('stars reward accuracy and disallow tiny quizzes',()=>{
 assert.equal(challengeStars(result(5),w),1)
 assert.equal(challengeStars(result(6),w),3)
 assert.equal(challengeStars(result(1,1),w),0)
 assert.equal(challengeStars({...result(6),topic:'Mixed'},w),0)
 assert.equal(challengeStars({topic:'Numbers',correct:9,total:10,challenge:true},worlds[1]),2)
})
test('challenge questions are unique and theme-specific',()=>{
 const pool=[{id:'word:1',theme:w.theme},{id:'word:1',theme:w.theme},{id:'audio:2',theme:w.theme},{id:'word:3',theme:'Other'},...Array.from({length:10},(_,i)=>({id:'word:'+(i+4),theme:w.theme}))]
 const selected=chooseChallenge(pool,w)
 assert.equal(selected.length,w.minimum)
 assert.equal(new Set(selected.map(q=>q.id)).size,w.minimum)
 assert.ok(selected.every(q=>q.theme===w.theme&&q.id.startsWith('word:')))
})
