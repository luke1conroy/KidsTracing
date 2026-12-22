import {test} from 'node:test'
import assert from 'node:assert/strict'
import {emptyGame,earn,readGame,gameLevel,gameStreak,achievements,weekSummary,weeklyQuests,rankTitle} from '../src/mandarin-game.ts'
test('XP rewards practice, correct answers and completed quizzes independently',()=>{
 let game=emptyGame()
 game=earn(game,'2026-12-22','attempt')
 game=earn(game,'2026-12-22','correct')
 game=earn(game,'2026-12-22','quiz')
 assert.deepEqual(game,{xp:33,days:{'2026-12-22':{xp:33,answers:2,correct:1,quizzes:1}}})
 assert.deepEqual(readGame(JSON.stringify(game)),game)
 assert.deepEqual(gameLevel(100),{level:2,progress:0})
 assert.deepEqual(gameLevel(265),{level:3,progress:65})
})
test('streak handles year boundaries and a day not yet practised',()=>{
 let game=emptyGame()
 for(const date of ['2026-12-30','2026-12-31','2027-01-01'])game=earn(game,date,'correct')
 assert.equal(gameStreak(game,'2027-01-01'),3)
 assert.equal(gameStreak(game,'2027-01-02'),3)
 assert.equal(gameStreak(game,'2027-01-03'),0)
 assert.equal(achievements(game,'2027-01-03').find(a=>a.title==='Consistent learner').unlocked,true)
})
test('malformed dates and storage are handled without awarding points',()=>{
 const game=emptyGame()
 assert.equal(earn(game,'2026-02-30','correct'),game)
 assert.deepEqual(readGame('bad json'),game)
 assert.deepEqual(readGame('{"xp":-2,"days":{}}'),game)
 assert.equal(gameStreak(game,'bad date'),0)
})

test('weekly quests reset on Mondays and handle a year boundary',()=>{
 let game=emptyGame()
 for(const date of ['2026-12-27','2026-12-28','2026-12-31','2027-01-03','2027-01-04'])game=earn(game,date,'correct')
 game=earn(game,'2027-01-03','quiz')
 assert.deepEqual(weekSummary(game,'2027-01-03'),{start:'2026-12-28',end:'2027-01-03',xp:50,correct:3,quizzes:1,activeDays:3})
 assert.equal(weekSummary(game,'2027-01-04').xp,10)
 assert.equal(weeklyQuests(game,'2027-01-03').find(q=>q.id==='days').value,3)
 assert.equal(weeklyQuests(game,'2027-01-04').find(q=>q.id==='days').value,1)
 assert.equal(game.xp,70)
 assert.equal(rankTitle(0),'New learner')
 assert.equal(rankTitle(400),'Confident explorer')
 assert.equal(rankTitle(1900),'Mandarin champion')
})
