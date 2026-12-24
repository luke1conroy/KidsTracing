import test from 'node:test'
import assert from 'node:assert/strict'
import {tutorTopics,tutorLevels,tutorDurations,lessonInstructions} from '../src/mandarin-tutor-curriculum.ts'

test('curriculum includes unique objectives, groups and legacy topics',()=>{
 assert.ok(tutorTopics.length>=20)
 assert.equal(new Set(tutorTopics.map(t=>t.name)).size,tutorTopics.length)
 for(const name of ['Ordering food','Family and home','Shopping','Travel','Daily routines','Free conversation']) assert.ok(tutorTopics.some(t=>t.name===name))
 for(const topic of tutorTopics){assert.ok(topic.group.length);assert.ok(topic.goal.length>20)}
})
test('every lesson has a goal, difficulty, time and adaptive practice instructions',()=>{
 for(const topic of tutorTopics)for(const level of tutorLevels)for(const duration of tutorDurations){
  const text=lessonInstructions(topic.name,level,duration)
  assert.ok(text.includes(topic.goal))
  assert.ok(text.includes('about '+duration+' minutes'))
  assert.match(text,/warm-up/)
  assert.match(text,/recall check/)
  assert.match(text,/If I struggle/)
 }
 assert.notEqual(lessonInstructions('Ordering food','Beginner',5),lessonInstructions('Ordering food','Intermediate',5))
 assert.match(lessonInstructions('unknown','unknown',999),/about 5 minutes/)
})
