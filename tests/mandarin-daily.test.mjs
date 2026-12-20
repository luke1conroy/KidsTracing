import {test} from 'node:test'
import assert from 'node:assert/strict'
import {emptyStats} from '../src/mandarin-learning.ts'
import {newDailyLog,logAnswer,taskProgress,localDate} from '../src/mandarin-daily.ts'
test('daily plan totals twenty minutes and does not double count repeated skills',()=>{
 let log=newDailyLog('2026-12-20',emptyStats())
 assert.equal(log.plan.reduce((n,t)=>n+t.minutes,0),20)
 assert.equal(log.plan[0].skill,'recall')
 assert.equal(log.plan[1].skill,'recall')
 for(let i=0;i<6;i++)log=logAnswer(log,'recall')
 assert.equal(taskProgress(log,0),5)
 assert.equal(taskProgress(log,1),1)
 assert.equal(taskProgress(log,2),0)
})
test('date is based on local calendar',()=>assert.equal(localDate(new Date(2026,11,20,23,59)),'2026-12-20'))
