import test from 'node:test'
import assert from 'node:assert/strict'
import {parsePracticeTarget,gradePractice,startPractice,practiceReply,summarizeExercise,emptyPracticeHistory,savePracticeResult,parsePracticeHistory,practiceScorecard,latestFive,gradeSegments,englishHelp,playVoiceSegments} from '../src/mandarin-graded-lesson.ts'
import {parseTutorTurn,createPlanRequest} from '../src/mandarin-plan-conversation.ts'
import {runVoiceLoop} from '../src/mandarin-voice-loop.ts'
const target={hanzi:'我想喝水。',pinyin:'Wǒ xiǎng hē shuǐ.',english:'I want to drink water.',words:['我','想','喝','水']}
const turn={mandarin:'你想喝什么？',pinyin:'Nǐ xiǎng hē shénme?',english:'What would you like to drink?',correction:''}
test('only an explicit correctly segmented model phrase enables scoring; valid free answers remain conversational',()=>{
 assert.equal(parseTutorTurn(JSON.stringify(turn)).practice,undefined)
 assert.deepEqual(parseTutorTurn(JSON.stringify({...turn,practice:target})).practice,target)
 for(const practice of [{...target,words:['我','想','吃']},{...target,hanzi:'English'}, {hanzi:'你好',words:['你','好']}]){
  assert.equal(parseTutorTurn(JSON.stringify({...turn,practice})).practice,undefined)
 }
 assert.equal(parsePracticeTarget(null),undefined)
 const request=createPlanRequest({sharing:true,models:['instant']},'instant','drinks',[],'我喝茶')
 assert.match(request.instructions,/Accept valid alternative answers/)
 assert.match(request.instructions,/Never grade an open-ended answer/)
 assert.equal(request.model,'instant');assert.equal(request.store,false)
})
test('actual recognised word marks show omission and substitution, with clear denominator',()=>{
 const g=gradePractice(target,'我想水')
 assert.equal(g.score,75);assert.equal(g.correct,3);assert.equal(g.total,4);assert.equal(g.words[2].status,'missing')
 const wrong=gradePractice(target,'我想喝茶')
 assert.equal(wrong.words[3].status,'incorrect');assert.equal(wrong.words[3].heard,'茶')
 assert.equal(gradePractice(target,'我 想 喝 水！').perfect,true)
 const extra=gradePractice(target,'我真的想喝水')
 assert.equal(extra.score,100);assert.equal(extra.perfect,false);assert.equal(extra.extra,'真的')
})
test('multi-character words are marked exactly; Unicode punctuation is ignored',()=>{
 const p={hanzi:'我喜欢中国',pinyin:'Wǒ xǐhuan Zhōngguó',english:'I like China',words:['我','喜欢','中国']}
 const g=gradePractice(p,'我喜中国。')
 assert.equal(g.words[1].status,'incorrect');assert.equal(g.words[1].heard,'喜')
 assert.equal(g.correct,2);assert.equal(g.score,67)
})
test('unclear recognition and silence have no grade; skip and retry limits are finite',()=>{
 assert.equal(gradePractice(target,''),null)
 assert.equal(gradePractice(target,'I want water'),null)
 let p=startPractice(target)
 let step=practiceReply(p,'water')
 assert.equal(step.grade,undefined);assert.equal(step.state,'retry');assert.equal(step.run.grades.length,0)
 step=practiceReply(step.run,'help')
 assert.equal(step.state,'skip');assert.equal(step.run.grades.length,0)
 assert.equal(practiceReply(p,'skip').state,'skip')
 for(let i=0;i<3;i++){step=practiceReply(p,'我想茶');p=step.run;assert.equal(step.state,i===2?'complete':'retry')}
 assert.equal(p.grades.length,3);assert.equal(summarizeExercise(p).attempts,3)
})
test('five completed exercises preserve first and final word scores and per-learner data is independently serializable',()=>{
 let h=emptyPracticeHistory()
 for(let i=0;i<5;i++){
  const p=practiceReply(startPractice(target),'我想水')
  const q=practiceReply(p.run,'我想喝水')
  h=savePracticeResult(h,'2026-12-29',summarizeExercise(q.run))
 }
 const parsed=parsePracticeHistory(JSON.stringify(h))
 const card=latestFive(parsed.days['2026-12-29'])
 assert.equal(card.exercises,5);assert.equal(card.attempts,10);assert.equal(card.firstPct,75);assert.equal(card.lastPct,100)
 assert.equal(card.total,20);assert.equal(card.lastCorrect,20)
 assert.equal(latestFive(parsed.days['2026-12-29'].slice(0,4)),null)
 assert.deepEqual(parsePracticeHistory('bad'),emptyPracticeHistory())
 assert.equal(practiceScorecard([]).exercises,0)
})
test('English helper, correct Mandarin model and spoken feedback precede mic; local retry sends no model call',async()=>{
 const order=[];let calls=0,run=startPractice(target),finished=false
 const controller=new AbortController()
 const state=await runVoiceLoop({segments:[{language:'zh',text:'请跟我说。'},...englishHelp('Please repeat the phrase.')]},{
  speak:async frame=>playVoiceSegments(frame.segments,async s=>{order.push(s.language+':'+s.text)},controller.signal),
  listen:async()=>{order.push('mic');return run.grades.length?'我想喝水':'我想水'},
  reply:async transcript=>{
   const step=practiceReply(run,transcript);run=step.run
   if(step.state==='complete'){calls++;finished=true;return {segments:gradeSegments(step,true)}}
   return {segments:gradeSegments(step,true)}
  }
 },controller.signal,2)
 assert.equal(state,'limit');assert.ok(finished);assert.equal(calls,1)
 assert.equal(order[0],'zh:请跟我说。');assert.match(order[1],/^en:Please repeat/);assert.equal(order[2],'mic')
 const mic2=order.lastIndexOf('mic')
 assert.ok(order.slice(3,mic2).some(s=>s==='zh:我想喝水。'))
 assert.ok(order.slice(3,mic2).some(s=>s.startsWith('en:3 of 4 words matched')))
 assert.equal(order[mic2-1],'en:Please repeat the phrase.')
 assert.ok(order.slice(mic2+1).some(s=>s.startsWith('en:4 of 4 words matched')))
})
test('cancellation during Chinese speech never starts English or microphone',async()=>{
 const controller=new AbortController();let speech=0,listens=0
 const state=await runVoiceLoop('first',{
   speak:async()=>playVoiceSegments([{language:'zh',text:'你好'},{language:'en',text:'Hello'}],async()=>{speech++;controller.abort()},controller.signal),
   listen:async()=>{listens++;return ''},reply:async()=>null
 },controller.signal)
 assert.equal(state,'paused');assert.equal(speech,1);assert.equal(listens,0)
 const segments=englishHelp('The word 水 means water. '+ 'a '.repeat(200))
 assert.ok(segments.every(s=>s.language==='en'&&s.text.length<=200&&!/\p{Script=Han}/u.test(s.text)))
})
