import test from 'node:test'
import assert from 'node:assert/strict'
import {WINDOW_MS,newClock,resumeClock,pauseClock,elapsedMs,checkpointDue,newWindow,recordReply,recordRequest,completeRequest,markDuration,windowSummary,saveWindow,parseCheckpointHistory,emptyCheckpointHistory,dayXp,checkpointChoice,wantsSuggestions,suggestionChoice,parseSuggestions,parseTokenUsage} from '../src/mandarin-lesson-checkpoint.ts'
import {gradePractice} from '../src/mandarin-graded-lesson.ts'
import {runVoiceLoop} from '../src/mandarin-voice-loop.ts'
import {parseTutorTurn,createPlanRequest} from '../src/mandarin-plan-conversation.ts'
const phrase={hanzi:'我想喝水。',pinyin:'Wǒ xiǎng hē shuǐ.',english:'I want to drink water.',words:['我','想','喝','水']}
const alternative={hanzi:'我想喝茶。',pinyin:'Wǒ xiǎng hē chá.',english:'I want to drink tea.',words:['我','想','喝','茶']}
test('five active minutes accumulates only running time and resets on explicit next window',()=>{
 let c=resumeClock(newClock(),1000)
 c=pauseClock(c,121000)
 assert.equal(elapsedMs(c,900000),120000)
 c=resumeClock(c,1000000)
 assert.equal(checkpointDue(c,1179999),false)
 assert.equal(checkpointDue(c,1180000),true)
 c=pauseClock(c,1180050)
 assert.equal(c.elapsed,WINDOW_MS+50)
 assert.equal(checkpointDue(newClock(),2000000),false)
})
test('voice checkpoint waits until tutor finishes, no inference or mic before explicit decision; continue replays question locally',async()=>{
 const order=[];let checks=0
 const result=await runVoiceLoop('question',{speak:async t=>{order.push('speak:'+t)},checkpoint:async()=>{
  order.push('summary+choice')
  return ++checks===1?'continue':'finish'
 },listen:async()=>{order.push('listen');return '你好'},reply:async()=>{order.push('request');return 'next'}},new AbortController().signal)
 assert.equal(result,'finished')
 assert.deepEqual(order,['speak:question','summary+choice','speak:question','listen','request','speak:next','summary+choice'])
})
test('silence/unknown choice at checkpoint pauses without more speech, listening or inference',async()=>{
 let listen=0,reply=0
 assert.equal(await runVoiceLoop('question',{speak:async()=>{},checkpoint:async()=>checkpointChoice('')?'continue':'pause',listen:async()=>{listen++;return 'hello'},reply:async()=>{reply++;return null}},new AbortController().signal),'paused')
 assert.equal(listen,0);assert.equal(reply,0)
 assert.equal(checkpointChoice('Continue!'),'continue')
 assert.equal(checkpointChoice('继续。'),'continue')
 assert.equal(checkpointChoice('finish'),'finish')
 assert.equal(checkpointChoice('perhaps'),null)
})
test('interruption at checkpoint prevents replay and microphone',async()=>{
 const c=new AbortController();let speak=0,listen=0
 const outcome=await runVoiceLoop('question',{speak:async()=>{speak++},checkpoint:async()=>{c.abort();return 'continue'},listen:async()=>{listen++;return 'hello'},reply:async()=>null},c.signal)
 assert.equal(outcome,'paused');assert.equal(speak,1);assert.equal(listen,0)
})
test('XP and recognition grades are distinct; repeated events and window upserts never double count',()=>{
 let w=newWindow('first','2026-12-30')
 w=recordReply(w,{id:'ordinary',recognized:true,improvedWords:0})
 assert.equal(windowSummary(w).score,null);assert.equal(w.xp,1)
 const g=gradePractice(phrase,'我想水'),q=gradePractice(phrase,'我想喝水')
 w=recordReply(w,{id:'a',recognized:true,grade:g,improvedWords:0})
 const replay=recordReply(w,{id:'a',recognized:true,grade:g,improvedWords:2})
 assert.equal(replay,w)
 w=recordReply(w,{id:'b',recognized:true,grade:q,improvedWords:1})
 const x=windowSummary(w)
 assert.equal(x.replies,3);assert.equal(x.scoredAttempts,2);assert.equal(x.correct,7);assert.equal(x.total,8);assert.equal(x.score,88);assert.equal(x.xp,5);assert.deepEqual(x.missed,[['喝',1]])
 w=markDuration(w,WINDOW_MS,true)
 assert.equal(recordReply(w,{id:'after',recognized:true,improvedWords:0}),w)
 let h=saveWindow(emptyCheckpointHistory(),w);h=saveWindow(h,w)
 let w2=recordReply(newWindow('second','2026-12-30'),{id:'one',recognized:true,improvedWords:0})
 h=saveWindow(h,w2)
 assert.equal(dayXp(parseCheckpointHistory(JSON.stringify(h)),'2026-12-30'),6)
 assert.equal(h.windows.length,2)
})
test('usage tokens are optional, strictly numeric, per completed request and never a money estimate',()=>{
 let w=newWindow('test')
 w=recordRequest(w,'r');w=recordRequest(w,'r');w=completeRequest(w,'r',{inputTokens:20,outputTokens:10,totalTokens:30})
 w=completeRequest(w,'r',{inputTokens:200,outputTokens:100,totalTokens:300})
 w=recordRequest(w,'s');w=completeRequest(w,'s',undefined);w=recordRequest(w,'t')
 assert.equal(windowSummary(w).requests,3);assert.equal(windowSummary(w).completedRequests,2);assert.equal(windowSummary(w).usageReplies,1)
 assert.equal(windowSummary(w).reportedTokens,30)
 assert.equal(parseTokenUsage({inputTokens:1,outputTokens:2,totalTokens:9}),null)
 assert.equal(parseTokenUsage({inputTokens:'1',outputTokens:2,totalTokens:3}),null)
 assert.equal(parseTokenUsage(null),null)
})
test('only two validated distinct contextual suggestions are shown; no substitution for a free answer',()=>{
 assert.deepEqual(parseSuggestions([phrase,alternative]),[phrase,alternative])
 assert.equal(parseSuggestions([phrase,phrase]),undefined)
 assert.equal(parseSuggestions([phrase,{...alternative,words:['wrong']}]),undefined)
 const base={mandarin:'你想喝什么？',pinyin:'Nǐ xiǎng hē shénme?',english:'What would you like to drink?',correction:''}
 assert.deepEqual(parseTutorTurn(JSON.stringify({...base,suggestions:[phrase,alternative]})).suggestions,[phrase,alternative])
 assert.equal(parseTutorTurn(JSON.stringify({...base,practice:phrase,suggestions:[phrase,alternative]})).suggestions,undefined)
 assert.equal(suggestionChoice('one',false),null)
 assert.equal(suggestionChoice('one',true),0)
 assert.equal(suggestionChoice('option two',false),1)
 assert.equal(suggestionChoice('我想喝咖啡',true),null)
 assert.equal(wantsSuggestions('options!'),true)
 assert.equal(wantsSuggestions('我想喝咖啡'),false)
 const request=createPlanRequest({sharing:true,models:['instant']},'instant','drinks',[],'我想喝咖啡')
 assert.match(request.instructions,/examples, not required answers/)
 assert.equal(request.input.length,1);assert.equal(request.model,'instant');assert.equal(request.store,false)
})
