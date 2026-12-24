import test from 'node:test'
import assert from 'node:assert/strict'
import {difficultyRecommendation} from '../src/mandarin-tutor-progress.ts'
import {tutorTopics} from '../src/mandarin-tutor-curriculum.ts'
const records=tutorTopics.slice(0,12).map((t,i)=>({sessionId:'session-'+i,lesson:{topic:t.name,level:'Beginner',minutes:5}}))
const words=Array.from({length:20},()=>({attempts:5,correct:4}))
test('advancement requires topic coverage, distinct vocabulary evidence and recall accuracy',()=>{
 assert.equal(difficultyRecommendation(records,'Beginner',words).ready,true)
 assert.equal(difficultyRecommendation(records.slice(0,11),'Beginner',words).ready,false)
 assert.equal(difficultyRecommendation(records,'Beginner',words.slice(0,19)).ready,false)
 assert.equal(difficultyRecommendation(records,'Beginner',words.map(()=>({attempts:5,correct:3}))).ready,false)
 assert.equal(difficultyRecommendation(records,'Elementary',words).ready,false)
})
test('invalid ratings and highest difficulty cannot trigger advancement',()=>{
 assert.equal(difficultyRecommendation(records,'Beginner',Array.from({length:20},()=>({attempts:1,correct:2}))).ready,false)
 assert.equal(difficultyRecommendation(records,'Intermediate',words).nextLevel,undefined)
 assert.equal(difficultyRecommendation([],'Beginner',[]).accuracy,0)
})
