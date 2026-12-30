import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initialRadioPrefs,validateRadioPrefs,readRadioPrefs,saveRadioPrefs,pickRadioTopic,markMission,radioPrefsKey,validateNewsSource,parseRadioPlaylist,prepareRadioRequest,radioModelEligible,makeRadioPlaylist,offlineRadio,radioSegments,RadioPlayback} from '../src/mandarin-radio.ts'
import {createProgressBackup,restoreProgressBackup} from '../src/mandarin-progress-backup.ts'
const gate={verified:true,models:['chat-latest'],creditsProtected:true,consent:true}
const sources={date:'2026-01-01',url:'https://example.org/news/story',facts:'The learner says a team played a match. No score was given.'}
const response=JSON.stringify({cards:[{title:'A match',hanzi:'球队参加了比赛。',pinyin:'Qiúduì cānjiā le bǐsài.',english:'The team played a match.',words:[{hanzi:'球队',pinyin:'qiúduì',english:'team'}],question:'What is 球队?',answer:'Team'}]})
const searchCard={title:'A match',sentences:[{hanzi:'球队参加了比赛。',pinyin:'Qiúduì cānjiā le bǐsài.',english:'The team played a match.'},{hanzi:'球迷们很高兴。',pinyin:'Qiúmímén hěn gāoxìng.',english:'The fans were very happy.'}],words:[{hanzi:'球队',pinyin:'qiúduì',english:'team'}],question:'What is 球队?',answer:'Team',sourceUrl:'https://example.org/article',reportedDate:'2026-01-01'}
const citations=[{url:searchCard.sourceUrl,title:'Example'}]
const searchReply=(c=searchCard)=>({text:JSON.stringify({cards:[c]}),citations})
class MemoryStorage{m=new Map();get length(){return this.m.size}key(i){return [...this.m.keys()][i]??null}getItem(k){return this.m.get(k)??null}setItem(k,v){this.m.set(k,v)}removeItem(k){this.m.delete(k)}}
test('interest preferences opt in and are isolated by learner; backup validates exact allowlist',()=>{
 const storage=new MemoryStorage(),a={...initialRadioPrefs(),topics:['painting','armies'],roster:'Model A; Model B',custom:'cafe'}
 assert.deepEqual(initialRadioPrefs().topics,[])
 assert.equal(pickRadioTopic(a,()=>0.8),'armies')
 saveRadioPrefs(storage,'p-one',a)
 assert.deepEqual(readRadioPrefs(storage.getItem(radioPrefsKey('p-two'))),initialRadioPrefs())
 storage.setItem('mandarinlab:radio:transcript:p-one','secret audio')
 const raw=createProgressBackup(storage)
 assert.ok(raw.includes('Model A'));assert.ok(!raw.includes('secret audio'))
 const restored=new MemoryStorage();restoreProgressBackup(raw,restored)
 assert.deepEqual(readRadioPrefs(restored.getItem(radioPrefsKey('p-one'))),a)
 assert.equal(validateRadioPrefs({...a,secret:'key'}),false)
 assert.equal(validateRadioPrefs({...a,topics:['painting','painting']}),false)
 assert.deepEqual(readRadioPrefs('bad'),initialRadioPrefs())
 const completed=markMission(a,'offline-life')
 assert.equal(markMission(completed,'offline-life'),completed)
})
test('date and plain public HTTPS reference required; invalid and future news rejected',()=>{
 assert.equal(validateNewsSource(sources,new Date('2026-01-02')).date,'2026-01-01')
 for(const source of [{...sources,date:'2027-01-01'},{...sources,date:'2026-02-31'},{...sources,url:'http://example.org'},{...sources,url:'https://a:b@example.org'},{...sources,url:'https://127.0.0.1/x'},{...sources,url:'https://example.org?a=token'},{...sources,facts:'a'.repeat(281)},{...sources,date:''}])
  assert.throws(()=>validateNewsSource(source,new Date('2026-01-02')))
})
test('network generation is one guarded Instant call; no calls on refusal, malformed source, or unselected/unsupported model',async()=>{
 let count=0
 const send=async body=>{count++;const parsed=JSON.parse(body);assert.equal(parsed.store,false);assert.equal(parsed.stream,true);assert.equal(parsed.model,'chat-latest');assert.ok(parsed.instructions.includes('untrusted lesson data'));assert.ok(!JSON.stringify(parsed).includes('example.org'));return{text:response,usage:{totalTokens:2}}}
 for(const f of [{...gate,consent:false},{...gate,creditsProtected:false},{...gate,verified:false},{...gate,models:[]},{...gate,models:['gpt-6.2-sol']},{...gate,models:['gpt-6.3-astra'],manualSol:true}])
  await assert.rejects(makeRadioPlaylist(f,{topic:'painting',level:'Beginner'},send))
 await assert.rejects(makeRadioPlaylist(gate,{topic:'world',level:'Beginner'},send))
 assert.equal(count,0)
 const r=await makeRadioPlaylist(gate,{topic:'football',level:'Beginner',source:sources},send)
 assert.equal(count,1);assert.equal(r.cards[0].kind,'source');assert.deepEqual(r.cards[0].source,sources)
 const h=await makeRadioPlaylist(gate,{topic:'painting',level:'Beginner'},send)
 assert.equal(count,2);assert.equal(h.cards[0].kind,'hobby');assert.equal(h.cards[0].source,undefined)
 let failures=0;await assert.rejects(makeRadioPlaylist(gate,{topic:'painting',level:'Beginner'},async()=>{failures++;throw Error('failed')}));assert.equal(failures,1)
})
test('only chosen topic/custom/roster sent; bounded output and source records are app-owned',()=>{
 const roster='owned model name',custom='private other topic'
 let r=prepareRadioRequest(gate,{topic:'painting',level:'Beginner',roster,custom})
 assert.ok(!JSON.stringify(r).includes(roster));assert.ok(!JSON.stringify(r).includes(custom))
 r=prepareRadioRequest(gate,{topic:'armies',level:'Beginner',roster})
 assert.ok(JSON.stringify(r).includes(roster));assert.ok(r.instructions.includes('hypothetical'))
 const x=JSON.parse(response);x.cards[0].source={url:'https://fake.example'}
 const parsed=parseRadioPlaylist(JSON.stringify(x),sources)
 assert.equal(parsed[0].source.url,sources.url)
 x.cards[0].hanzi='English only';assert.throws(()=>parseRadioPlaylist(JSON.stringify(x)))
 assert.throws(()=>parseRadioPlaylist(JSON.stringify({cards:[...JSON.parse(response).cards,...JSON.parse(response).cards]}),sources))
 assert.throws(()=>parseRadioPlaylist('x'.repeat(10001)))
})
test('offline stories and review, local segments and missions require no network',()=>{
 const c=offlineRadio('life');assert.equal(c.length,3);assert.ok(c[0].mission)
 assert.ok(offlineRadio('irish').every(x=>x.kind==='offline'&&!x.source))
 assert.equal(offlineRadio('review',[{hanzi:'模型',pinyin:'móxíng',english:'model'}])[0].hanzi,'模型。')
 const p=radioSegments(c[0],true,false)
 assert.ok(p.every(s=>s.language==='zh'&&s.slow))
 assert.ok(radioSegments(c[0],false,true).some(s=>s.language==='en'))
 const long=radioSegments({...c[0],english:'word '.repeat(88)},false,true)
 assert.ok(long.filter(x=>x.language==='en').every(x=>x.text.length<=200));assert.ok(long.filter(x=>x.language==='en').length>=3);assert.equal(long.filter(x=>x.language==='en').map(x=>x.text).join(' '),'word '.repeat(88).trim())
})
test('cancel, skip and replay serialize local playback and never play stale segments',async()=>{
 const p=new RadioPlayback(),cards=offlineRadio('life')
 const spoken=[],indices=[]
 let began;const ready=new Promise(r=>began=r)
 const speaker=(s,signal)=>{spoken.push(s.text);began();return new Promise(resolve=>{if(signal.aborted)resolve();else signal.addEventListener('abort',resolve,{once:true})})}
 const first=p.play(cards,0,{slow:false,english:true,continuous:true},speaker,i=>indices.push(i))
 await ready
 const second=p.play(cards,1,{slow:true,english:false,continuous:false},async s=>{spoken.push(s.text);assert.equal(s.slow,true)},i=>indices.push(i))
 await Promise.all([first,second])
 assert.deepEqual(indices,[0,1]);assert.equal(spoken[0],cards[0].hanzi);assert.equal(spoken[1],cards[1].hanzi)
 assert.ok(!spoken.includes(cards[0].english))
 const p2=new RadioPlayback(),s2=[]
 let b;const start=new Promise(r=>b=r)
 const playing=p2.play(cards,0,{slow:false,english:true,continuous:true},async(s,signal)=>{s2.push(s.text);b();await new Promise(r=>signal.addEventListener('abort',r,{once:true}))},()=>{})
 await start;p2.stop();await playing;assert.equal(s2.length,1)
})
test('app exposes Radio with independent guarded connection, cancels playback when leaving',()=>{
 const lab=readFileSync(new URL('../src/mandarin-lab.tsx',import.meta.url),'utf8')
 const sign=readFileSync(new URL('../src/mandarin-plan-sign-in.tsx',import.meta.url),'utf8')
 const ui=readFileSync(new URL('../src/mandarin-radio-ui.tsx',import.meta.url),'utf8')
 assert.match(lab,/\['radio','Radio'/);assert.match(lab,/mode==='radio'\?<PlanSignIn radio/)
 assert.match(sign,/radio&&<MandarinRadio/);assert.match(sign,/!radio&&\(kokoroAvailable/)
 assert.match(ui,/document.addEventListener\('visibilitychange',hidden\)/);assert.match(ui,/player.stop\(\)/)
 assert.match(ui,/prepareSearchRadio/);assert.match(ui,/jobs.start/);assert.match(ui,/SOURCE ONLY/);assert.doesNotMatch(ui,/offlineRadio|AI-generated hypothetical practice|Offline practice samples/)
})

test('Sol Low is an explicit manual choice, not a fallback; one request after independent credit and playlist consent',async()=>{
 const sol={...gate,models:['gpt-6.2-sol'],manualSol:true}
 let calls=0
 const send=async body=>{calls++;assert.equal(JSON.parse(body).model,'gpt-6.2-sol');return{text:response}}
 for(const rejected of [{...sol,manualSol:false},{...sol,verified:false},{...sol,creditsProtected:false},{...sol,consent:false},{...sol,models:[]},{...sol,models:['gpt-6.2-sol','chat-latest']}])await assert.rejects(makeRadioPlaylist(rejected,{topic:'painting',level:'Beginner'},send))
 assert.equal(calls,0);assert.equal(radioModelEligible(sol),true)
 await makeRadioPlaylist(sol,{topic:'painting',level:'Beginner'},send);assert.equal(calls,1)
})
test('Radio distinguishes eligible Sol Low from unavailable model, offline always mounted',()=>{
 const sign=readFileSync(new URL('../src/mandarin-plan-sign-in.tsx',import.meta.url),'utf8')
 const ui=readFileSync(new URL('../src/mandarin-radio-ui.tsx',import.meta.url),'utf8')
 assert.match(sign,/radio&&<MandarinRadio/);assert.match(sign,/solAvailable\?/);assert.doesNotMatch(sign,/solAvailable&&!radio/)
 assert.match(sign,/setRadioSolOptIn\(false\)/);assert.match(sign,/Saved sourced Radio stories can be replayed offline/)
 assert.match(ui,/No sourced stories yet/);assert.match(ui,/app credit use is off/)
})

test('native Radio adapter speaks Mandarin before checking English and skips unavailable English without stopping',async()=>{
 const {createRadioSpeaker}=await import('../src/mandarin-radio-audio.ts')
 const calls=[],signal=new AbortController().signal
 const speak=createRadioSpeaker({android:true,hasKokoro:()=>true,checkKokoro:async()=>{calls.push('check-zh');return true},checkDeviceChinese:async()=>{throw Error('unexpected')},checkEnglish:async()=>{calls.push('check-en');throw Error('missing English')},kokoro:async text=>{calls.push(text)},deviceChinese:async()=>{throw Error('unexpected')},english:async()=>{throw Error('unexpected')},browser:async()=>false,report:()=>{},englishSkipped:()=>calls.push('skip'),segmentDone:()=>calls.push('done')})
 await speak({language:'zh',text:'你好',slow:false},signal)
 await speak({language:'en',text:'hello',slow:false},signal)
 await speak({language:'zh',text:'谢谢',slow:false},signal)
 assert.deepEqual(calls,['check-zh','你好','done','check-en','skip','谢谢','done'])
})
test('native Radio adapter checks local fallback once, no replay after failed speech, aborted calls are ignored',async()=>{
 const {createRadioSpeaker}=await import('../src/mandarin-radio-audio.ts')
 const calls=[],abort=new AbortController(),ports={android:true,hasKokoro:()=>true,checkKokoro:async()=>{throw Error('model failed')},checkDeviceChinese:async()=>true,checkEnglish:async()=>null,kokoro:async()=>{throw Error('unexpected')},deviceChinese:async(text,signal,slow)=>{calls.push([text,slow]);throw Error('play failed')},english:async()=>{},browser:async()=>false,report:()=>{},englishSkipped:()=>{},segmentDone:()=>{throw Error('unexpected')}}
 const speak=createRadioSpeaker(ports)
 await assert.rejects(speak({language:'zh',text:'你好',slow:true},abort.signal),/play failed/)
 abort.abort();await speak({language:'zh',text:'谢谢',slow:false},abort.signal)
 assert.deepEqual(calls,[['你好',true]])
})
test('one-tap offline setup and local diagnostic visible before optional online controls',()=>{
 const ui=readFileSync(new URL('../src/mandarin-radio-ui.tsx',import.meta.url),'utf8')
 const sign=readFileSync(new URL('../src/mandarin-plan-sign-in.tsx',import.meta.url),'utf8')
 assert.ok(ui.indexOf('Generate my radio')<ui.indexOf('Account & preferences'))
 assert.match(ui,/Test Mandarin voice/);assert.match(ui,/Audio segments completed/);assert.match(ui,/createRadioSpeaker/)
 assert.match(sign,/connectionSetup=\{connection\}/);assert.match(sign,/radioOnlineRequested/)
})

test('native Radio adapter is wired to local Capacitor media plugins, no hosted provider',()=>{
 const ui=readFileSync(new URL('../src/mandarin-radio-ui.tsx',import.meta.url),'utf8')
 const native=readFileSync(new URL('../scripts/android-local-tts/LocalKokoroVoicePlugin.java',import.meta.url),'utf8')
 const bridge=readFileSync(new URL('../src/mandarin-kokoro.ts',import.meta.url),'utf8')
 assert.match(ui,/kokoro:\(text,signal,slower\)=>speakKokoro\(text,3,signal,slower\)/)
 assert.match(ui,/deviceChinese:speakTutorText/);assert.match(ui,/english:speakEnglishHelp/)
 assert.match(bridge,/LocalKokoroVoice/);assert.match(native,/CapacitorPlugin\(name = "LocalKokoroVoice"\)/)
 assert.match(native,/USAGE_MEDIA/);assert.match(native,/setOnCompletionListener/)
})

test('real search all topics with adaptive level, native evidence required, no fallback or repeat',async()=>{
 const {prepareSearchRadio,searchRadioPlaylist,parseSearchRadio,radioTopics}=await import('../src/mandarin-radio.ts')
 for(const [topic] of radioTopics){const req=prepareSearchRadio(gate,{topic,level:'Beginner',custom:'café'});assert.match(req.instructions,/hosted web search/);assert.match(req.instructions,/score and scorer names/);assert.equal(JSON.parse(req.input[0].content).topic,topic)}
 const req=prepareSearchRadio(gate,{topic:'football',level:'Advanced'});assert.match(req.instructions,/nuanced interpretation/)
 let calls=0
 const cited=searchReply()
 await assert.rejects(searchRadioPlaylist({...gate,creditsProtected:false},{topic:'football',level:'Beginner'},async()=>{calls++;return cited}));assert.equal(calls,0)
 const r=await searchRadioPlaylist(gate,{topic:'football',level:'Beginner'},async()=>{calls++;return cited});assert.equal(calls,1);assert.equal(r.cards[0].kind,'searched')
 assert.throws(()=>parseSearchRadio({...cited,citations:[]}))
 assert.throws(()=>parseSearchRadio({...cited,citations:[{url:'https://other.example/article',title:'Other'}]}))
 await assert.rejects(searchRadioPlaylist(gate,{topic:'football',level:'Beginner'},async()=>{calls++;throw Error('unsupported')}));assert.equal(calls,2)
})
test('source queue append dedupes; versioned backup preserves sources independently per learner',async()=>{
 const {parseSearchRadio,appendRadioQueue,radioQueueKey,readRadioQueue,validRadioQueue}=await import('../src/mandarin-radio.ts')
 const cited=searchReply()
 const cards=parseSearchRadio(cited);const q=appendRadioQueue({version:1,cards:[]},cards)
 assert.equal(appendRadioQueue(q,cards).cards.length,1);assert.ok(validRadioQueue(q))
 const storage=new MemoryStorage();storage.setItem(radioQueueKey('p-one'),JSON.stringify(q));assert.equal(readRadioQueue(storage.getItem(radioQueueKey('p-two'))).cards.length,0)
 const raw=createProgressBackup(storage);assert.ok(raw.includes('example.org'));const restored=new MemoryStorage();restoreProgressBackup(raw,restored);assert.deepEqual(readRadioQueue(restored.getItem(radioQueueKey('p-one'))),q)
})

test('Source-only player never manufactures starter content and topics directly request a source',()=>{
 const ui=readFileSync(new URL('../src/mandarin-radio-ui.tsx',import.meta.url),'utf8')
 assert.match(ui,/const cards=saved.cards/);assert.doesNotMatch(ui,/offlineRadio|setCards\(|AI-generated hypothetical practice/)
 assert.match(ui,/onClick=\{\(\)=>void generate\(id\)\}/);assert.match(ui,/onClick=\{\(\)=>void generate\('mix'\)\}/)
 assert.match(ui,/if\(!eligible\)/);assert.match(ui,/No search sent/)
 assert.match(ui,/if\(!jobs\|\|busyRef.current/);assert.match(ui,/Read Chinese, pinyin and English/)
})
test('real queue retained from mixed legacy data; hypothetical content hidden, original preserved on write',async()=>{
 const {parseSearchRadio,readRadioQueue,saveSourceQueue,radioQueueKey}=await import('../src/mandarin-radio.ts')
 const cited=searchReply()
 const real=parseSearchRadio(cited)[0];const mixed=JSON.stringify({version:1,cards:[{...real,id:'old-fiction',kind:'hobby'},real]})
 const storage=new MemoryStorage();const key=radioQueueKey('p-one');storage.setItem(key,mixed)
 const queue=readRadioQueue(storage.getItem(key));assert.deepEqual(queue.cards,[real]);assert.equal(storage.getItem(key),mixed)
 saveSourceQueue(storage,'p-one',queue);assert.equal(storage.getItem(key+':legacy-hidden'),mixed)
 assert.deepEqual(readRadioQueue(null).cards,[])
})
test('Generate my radio uses actual selected interests or general news mix with one request',async()=>{
 const {prepareSearchRadio,searchRadioPlaylist}=await import('../src/mandarin-radio.ts')
 const req=prepareSearchRadio(gate,{topic:'mix',topics:['football','painting'],level:'Beginner'})
 assert.deepEqual(JSON.parse(req.input[0].content).topics,['football','painting']);assert.match(req.instructions,/Premier League/);assert.match(req.instructions,/painting techniques/)
 const defaults=prepareSearchRadio(gate,{topic:'mix',level:'Beginner'});assert.deepEqual(JSON.parse(defaults.input[0].content).topics,['irish','world','football'])
 let calls=0;await assert.rejects(searchRadioPlaylist(gate,{topic:'mix',level:'Beginner'},async()=>{calls++;return {text:'{"cards":[]}',citations:[]}}));assert.equal(calls,1)
})

test('background handoff merges once even if acknowledgement fails and resumes with same native job',async()=>{
 const {parseSearchRadio,mergeRadioJob}=await import('../src/mandarin-radio.ts')
 const cited=searchReply()
 const existing={version:1,cards:parseSearchRadio({...cited,text:cited.text.replace('A match','Original story')})}
 const job={phase:'completed',id:'12345678-1234-1234-1234-123456789abc',reply:cited,storyFormat:'aligned-v1'}
 const saved=mergeRadioJob(existing,job);assert.equal(saved.cards.length,2)
 const again=mergeRadioJob(saved,job);assert.deepEqual(again,saved)
 assert.throws(()=>mergeRadioJob(existing,{...job,phase:'failed'}));assert.equal(existing.cards.length,1)
 assert.throws(()=>mergeRadioJob(existing,{...job,reply:{...cited,citations:[]}}))
})
test('native Radio foreground job is user-initiated, one request, bounded, and queue saved before ack',()=>{
 const ui=readFileSync(new URL('../src/mandarin-radio-ui.tsx',import.meta.url),'utf8')
 const service=readFileSync(new URL('../scripts/android-plan-auth/android/RadioBackgroundService.java',import.meta.url),'utf8')
 const plugin=readFileSync(new URL('../scripts/android-plan-auth/android/MandarinPlanAuthPlugin.java',import.meta.url),'utf8')
 const installer=readFileSync(new URL('../scripts/install-android-plan-auth.py',import.meta.url),'utf8')
 assert.match(ui,/jobs.start\(JSON.stringify\(request\)\)/);assert.match(ui,/saveSourceQueue\(localStorage,profile,next\)/)
 assert.ok(ui.indexOf('saveSourceQueue(localStorage,profile,next)')<ui.lastIndexOf('port.ack(job.id)'))
 assert.match(ui,/if\(document.hidden\)\{if\(playingRef.current\|\|reviewAbort.current/);assert.match(ui,/setInterval\(resume,1200\)/)
 assert.match(service,/START_NOT_STICKY/);assert.match(service,/FOREGROUND_SERVICE_TYPE_DATA_SYNC/);assert.match(service,/wake.acquire\(LIMIT_MS\)/);assert.match(service,/wake.release\(\)/)
 assert.match(service,/current.transport.radioSearch\(/);assert.equal((service.match(/\.radioSearch\(/g)||[]).length,1)
 assert.match(service,/TUTOR_RADIO_INTERRUPTED/);assert.match(service,/job.transport.cancel\(\)/);assert.match(plugin,/hasWindowFocus\(\)/)
 assert.match(installer,/android:exported="false"/);assert.match(installer,/android:foregroundServiceType="dataSync"/)
})

test('Radio playback is Mandarin, English explanation, Mandarin repeat; optional between-track action',async()=>{
 const cards=offlineRadio('life'),parts=radioSegments(cards[0],false,true)
 assert.equal(parts[0].language,'zh');assert.equal(parts[0].text,cards[0].hanzi);assert.equal(parts.at(-1).text,cards[0].hanzi);assert.ok(parts.slice(1,-1).every(s=>s.language==='en'))
 const queue=new RadioPlayback(),visits=[],spoken=[],choices=['repeat','next','stop']
 await queue.play(cards,0,{slow:false,english:true,continuous:true},async s=>spoken.push(s.text),i=>visits.push(i),async()=>choices.shift())
 assert.deepEqual(visits,[0,0,1]);assert.equal(spoken[0],cards[0].hanzi)
})
test('voice grammar is exact: no accidental generation and explicit topic/custom/mix only',async()=>{
 const {parseRadioCommand}=await import('../src/mandarin-radio-interactive.ts')
 assert.deepEqual(parseRadioCommand('Generate Premier League'),{kind:'generate',topic:'football'})
 assert.deepEqual(parseRadioCommand('generate news for world news'),{kind:'generate',topic:'world'})
 assert.deepEqual(parseRadioCommand('生成英超'),{kind:'generate',topic:'football'})
 assert.deepEqual(parseRadioCommand('generate my radio'),{kind:'generate',topic:'mix'})
 assert.deepEqual(parseRadioCommand('review story'),{kind:'review'})
 for(const x of ['football','the speaker says generate football','I might generate football','generate anything','constructor',''])assert.equal(parseRadioCommand(x),null)
})
test('review grades only exact sourced vocabulary retrieval; opinions and facts not falsely graded; history isolated and backed up',async()=>{
 const {reviewQuestions,markRadioReview,radioReviewKey,readRadioReviews,validRadioReviews,missedRadioWords}=await import('../src/mandarin-radio-interactive.ts')
 const {parseSearchRadio}=await import('../src/mandarin-radio.ts')
 const cited=searchReply()
 const card=parseSearchRadio(cited)[0],q=reviewQuestions(card,'Beginner')[0]
 assert.equal(q.word.hanzi,'球队');assert.deepEqual(reviewQuestions({...card,kind:'offline'},'Beginner'),[])
 assert.deepEqual(reviewQuestions({...card,words:[{hanzi:'不在文中',pinyin:'x',english:'not present'}]},'Advanced'),[])
 const history=readRadioReviews(null),bad=markRadioReview(history,card,q,'你好',1)
 assert.equal(bad.entry.score,0);assert.equal(bad.entry.xp,0);assert.equal(missedRadioWords(bad.history).length,1)
 const good=markRadioReview(bad.history,card,q,'球队',2);assert.equal(good.entry.score,100);assert.equal(good.entry.xp,1);assert.equal(missedRadioWords(good.history).length,0)
 const repeat=markRadioReview(good.history,card,q,'球队',3);assert.equal(repeat.entry.xp,0)
 const unknown=markRadioReview(history,card,q,'team',1);assert.equal(unknown.entry.score,null);assert.ok(validRadioReviews(repeat.history))
 const storage=new MemoryStorage();storage.setItem(radioReviewKey('p-one'),JSON.stringify(repeat.history));assert.equal(readRadioReviews(storage.getItem(radioReviewKey('p-two'))).attempts.length,0)
 const backup=createProgressBackup(storage),restored=new MemoryStorage();restoreProgressBackup(backup,restored);assert.deepEqual(readRadioReviews(restored.getItem(radioReviewKey('p-one'))),repeat.history)
})
test('UI has optional parked voice windows, review, no source calls from review and background generation remains guarded',()=>{
 const ui=readFileSync(new URL('../src/mandarin-radio-ui.tsx',import.meta.url),'utf8')
 assert.match(ui,/Voice control · parked/);assert.match(ui,/Review story/);assert.match(ui,/v.windows>=6/);assert.match(ui,/Date.now\(\)>v.expires/)
 assert.match(ui,/8000/);assert.match(ui,/if\(playingRef.current\|\|reviewAbort.current\|\|voiceRef.current.enabled\)/)
 assert.match(ui,/async\(i,signal\)=>/);assert.match(ui,/parseRadioCommand\(await listenLocal/)
 const review=ui.slice(ui.indexOf('async function reviewStory'),ui.indexOf('async function pollRadio'))
 assert.doesNotMatch(review,/jobs.start|prepareSearchRadio|generate\(/)
 assert.match(review,/no automatic semantic grade/);assert.match(review,/assessRadioAnswer/);assert.match(review,/Personal grammar/)
})

test('AI Radio review uses one guarded text-only assessment per explicit answer, accepts contextual opinion and uncertainty',async()=>{
 const {prepareRadioAssessment,assessRadioAnswer,parseRadioAssessment,saveRadioAssessment,readRadioAssessments,radioAssessmentKey}=await import('../src/mandarin-radio-interactive.ts')
 const {parseSearchRadio}=await import('../src/mandarin-radio.ts')
 const cited=searchReply()
 const card=parseSearchRadio(cited)[0],body=prepareRadioAssessment(gate,card,'personal','你喜欢谁？','我喜欢球队。')
 assert.match(body.instructions,/any personal preference is valid/);assert.equal(body.tools,undefined);assert.equal(body.store,false)
 const result=JSON.stringify({score:80,feedbackZh:'很好。',feedbackEn:'Good; add a reason.',modelZh:'我喜欢这支球队。',pinyin:'Wǒ xǐhuan zhè zhī qiúduì.',modelEn:'I like this team.',missed:['球队'],retry:true})
 let calls=0
 await assert.rejects(assessRadioAnswer({...gate,creditsProtected:false},card,'fact','Who scored?','你好',async()=>{calls++;return{text:result}}));assert.equal(calls,0)
 const grading=await assessRadioAnswer(gate,card,'personal','你喜欢谁？','我喜欢球队。',async request=>{calls++;assert.ok(!JSON.parse(request).tools);return{text:result}})
 assert.equal(calls,1);assert.equal(grading.score,80);assert.equal(parseRadioAssessment(result.replace('"score":80','"score":null'),card).score,null)
 assert.throws(()=>parseRadioAssessment(result.replace('["球队"]','["unverified"]'),card))
 const storage=new MemoryStorage(),history=saveRadioAssessment(readRadioAssessments(null),card,'personal',1,grading)
 storage.setItem(radioAssessmentKey('p-one'),JSON.stringify(history));const restored=new MemoryStorage();restoreProgressBackup(createProgressBackup(storage),restored);assert.deepEqual(readRadioAssessments(restored.getItem(radioAssessmentKey('p-one'))),history)
 await assert.rejects(assessRadioAnswer(gate,card,'personal','问','你好',async()=>{calls++;throw Error('network')}));assert.equal(calls,2)
})


test('new sourced stories use complete aligned sentences, joined once for whole-story reading and unchanged audio order',async()=>{
 const {parseSearchRadio,prepareSearchRadio,radioSegments,radioTopics}=await import('../src/mandarin-radio.ts')
 const c=parseSearchRadio(searchReply())[0]
 assert.deepEqual(c.sentences,searchCard.sentences)
 assert.equal(c.hanzi,'球队参加了比赛。球迷们很高兴。')
 assert.equal(c.pinyin,'Qiúduì cānjiā le bǐsài. Qiúmímén hěn gāoxìng.')
 assert.equal(c.english,'The team played a match. The fans were very happy.')
 const parts=radioSegments(c,false,true);assert.equal(parts[0].text,c.hanzi);assert.equal(parts.at(-1).text,c.hanzi)
 assert.equal(parts.slice(1,-1).map(s=>s.text).join(' '),c.english)
 assert.deepEqual(radioSegments(c,false,false).map(s=>s.language),['zh','zh'])
 const req=prepareSearchRadio(gate,{topic:'mix',topics:radioTopics.map(([t])=>t),level:'Advanced',custom:'café'})
 assert.match(req.instructions,/Translate every sentence in full/);assert.match(req.instructions,/NEVER substitute a summary/);assert.ok(req.instructions.length<=5000)
 for(const sentences of [undefined,[],[{...searchCard.sentences[0],english:''}],[{...searchCard.sentences[0],pinyin:''}],[{...searchCard.sentences[0],hanzi:c.hanzi}],Array(5).fill(searchCard.sentences[0]),[{...searchCard.sentences[0],unknown:'invalid'}]])assert.throws(()=>parseSearchRadio(searchReply({...searchCard,sentences})))
})
test('legacy saved English and pending pre-upgrade results are preserved without fabricated alignment; new-format jobs require alignment',async()=>{
 const {parseSearchRadio,mergeRadioJob,validRadioQueue,readRadioQueue,radioQueueKey}=await import('../src/mandarin-radio.ts')
 const oldReply=searchReply({...JSON.parse(response).cards[0],title:'Legacy',sourceUrl:searchCard.sourceUrl,reportedDate:searchCard.reportedDate})
 assert.throws(()=>parseSearchRadio(oldReply))
 const job={phase:'completed',id:'87654321-1234-1234-1234-123456789abc',reply:oldReply}
 const legacy=mergeRadioJob({version:1,cards:[]},job);assert.equal(legacy.cards.length,1);assert.equal(legacy.cards[0].sentences,undefined);assert.equal(legacy.cards[0].english,'The team played a match.')
 assert.throws(()=>mergeRadioJob({version:1,cards:[]},{...job,storyFormat:'aligned-v1'}))
 const aligned=parseSearchRadio(searchReply())[0],queue={version:1,cards:[...legacy.cards,aligned]}
 assert.ok(validRadioQueue(queue));assert.deepEqual(readRadioQueue(JSON.stringify(queue)),queue)
 for(const field of ['hanzi','pinyin','english'])assert.equal(validRadioQueue({version:1,cards:[{...aligned,[field]:aligned[field]+' extra'}]}),false)
 const storage=new MemoryStorage();storage.setItem(radioQueueKey('default'),JSON.stringify(queue));const exported=createProgressBackup(storage);const restored=new MemoryStorage();restoreProgressBackup(exported,restored);assert.deepEqual(readRadioQueue(restored.getItem(radioQueueKey('default'))),queue)
 const service=readFileSync(new URL('../scripts/android-plan-auth/android/RadioBackgroundService.java',import.meta.url),'utf8');assert.match(service,/put\("storyFormat","aligned-v1"\)/)
})
