import test from 'node:test'
import assert from 'node:assert/strict'
import {readLesson,topicProgress} from '../src/mandarin-tutor-progress.ts'
import {tutorTopics} from '../src/mandarin-tutor-curriculum.ts'
const lesson={topic:tutorTopics[0].name,level:'Beginner',minutes:5}
test('lesson context validates known choices only',()=>{
 assert.deepEqual(readLesson(lesson),lesson)
 assert.equal(readLesson({...lesson,minutes:999}),undefined)
 assert.equal(readLesson({...lesson,topic:'invented'}),undefined)
})
test('recommendation uses least practised topic at selected level and ignores duplicate and legacy records',()=>{
 const records=[{sessionId:'a',lesson},{sessionId:'a',lesson},{sessionId:'b'},{sessionId:'c',lesson:{...lesson,level:'Intermediate'}}]
 const p=topicProgress(records,'Beginner')
 assert.equal(p.covered,1)
 assert.equal(p.counts[lesson.topic],1)
 assert.equal(p.recommended,tutorTopics[1].name)
 assert.equal(topicProgress(records,'Elementary').covered,0)
})
