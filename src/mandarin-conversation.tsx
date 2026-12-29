import {useEffect,useRef,useState} from 'react'
import {scenarios} from './mandarin-scenarios'
import {speakLine} from './mandarin-voice'
import {matchesExampleReply} from './mandarin-plan-reply'
import {useLocalMandarinSpeech} from './mandarin-local-speech'
import {parseConversationHistory,recordConversation,recommendedConversation,nextConversationLevel,conversationLevels,type ConversationLevel} from './mandarin-conversation-progress'
import {parseMissedReplies,replyKey,updateMissedReplies,pendingReplyIndices} from './mandarin-missed-replies'
const titles=scenarios.map(s=>s.title)
const missedKey=(profile:string)=>'mandarinlab:missed-replies:v1:'+profile
function readMissed(profile:string){try{return parseMissedReplies(localStorage.getItem(missedKey(profile)))}catch{return {}}}
const historyKey=(profile:string)=>'mandarinlab:conversation-history:v1:'+profile
function levelKey(profile:string,level:ConversationLevel){return historyKey(profile)+':level:'+level}
function readLevelHistory(profile:string,level:ConversationLevel){try{return parseConversationHistory(localStorage.getItem(levelKey(profile,level)))}catch{return {}}}
function readDifficulty(profile:string):ConversationLevel{try{const v=localStorage.getItem(historyKey(profile)+':difficulty');return conversationLevels.find(l=>l===v)??'Beginner'}catch{return 'Beginner'}}
function readHistory(profile:string){try{return parseConversationHistory(localStorage.getItem(historyKey(profile)))}catch{return {}}}
export function ConversationProgress({profile}:{profile:string}){
 const history=readHistory(profile),entries=Object.entries(history).filter(([title])=>titles.some(t=>t===title))
 const due=entries.filter(([,r])=>r.due<=Date.now()).length
 return <div className="lab-skill"><h3>Guided conversation progress</h3><p>{entries.length}/{titles.length} dialogues completed · {due} due for review</p>{entries.map(([title,r])=><p key={title}>{title}: {r.lastCorrect}/{r.lastTotal} last score · {r.attempts} completed {r.attempts===1?'session':'sessions'}</p>)}<p>Scores measure example-reply recall, not pronunciation.</p></div>
}
export function ConversationDrill({onAnswer,profile='default'}:{onAnswer:()=>void;profile?:string}){
 const [history,setHistory]=useState(()=>readHistory(profile))
 const [storageError,setStorageError]=useState(false)
 const savedSession=useRef(false)
 const [scenario,setScenario]=useState(()=>recommendedConversation(titles,history,Date.now()))
 const suggested=recommendedConversation(titles,history,Date.now())
 function complete(title:string,correct:number,total:number){
  if(savedSession.current)return
  savedSession.current=true
  const next=recordConversation(history,title,correct,total,Date.now())
  setHistory(next)
  try{localStorage.setItem(historyKey(profile),JSON.stringify(next));setStorageError(false)}catch{setStorageError(true)}
  const levelNext=recordConversation(levelHistory,title,correct,total,Date.now())
  setLevelHistory(levelNext)
  try{localStorage.setItem(levelKey(profile,difficulty),JSON.stringify(levelNext))}catch{setStorageError(true)}
  setFinished(true)
 }
 const [index,setIndex]=useState(0)
 const [answer,setAnswer]=useState<number|null>(null)
 const [score,setScore]=useState(0)
 const [finished,setFinished]=useState(false)
 const [missed,setMissed]=useState<number[]>([])
 const [persistentMissed,setPersistentMissed]=useState(()=>readMissed(profile))
 const missedRef=useRef(persistentMissed)
 function saveReplyResult(correct:boolean){const next=updateMissedReplies(missedRef.current,s.title,replyKey(q),correct);missedRef.current=next;setPersistentMissed(next);try{localStorage.setItem(missedKey(profile),JSON.stringify(next))}catch{setStorageError(true)}}
 const [review,setReview]=useState<number[]|null>(null)
 const [reviewPosition,setReviewPosition]=useState(0)
 const [reviewDone,setReviewDone]=useState(false)
 const [reviewMissed,setReviewMissed]=useState<number[]>([])
 const [error,setError]=useState('')
 const [autoPlay,setAutoPlay]=useState(false)
 const [speakFirst,setSpeakFirst]=useState(true)
 const [difficulty,setDifficulty]=useState<ConversationLevel>(()=>readDifficulty(profile))
 const [levelHistory,setLevelHistory]=useState(()=>readLevelHistory(profile,readDifficulty(profile)))
 const nextLevel=nextConversationLevel(difficulty,levelHistory,titles)
 function changeDifficulty(level:ConversationLevel){setDifficulty(level);setLevelHistory(readLevelHistory(profile,level));try{localStorage.setItem(historyKey(profile)+':difficulty',level)}catch{setStorageError(true)}setShowTranslation(false);setShowReplyHint(false)}
 const [showTranslation,setShowTranslation]=useState(false)
 const [showReplyHint,setShowReplyHint]=useState(false)
 const [showChoices,setShowChoices]=useState(false)
 const [transcript,setTranscript]=useState('')
 const [checkedDifferent,setCheckedDifferent]=useState(false)
 const speech=useLocalMandarinSpeech()
 const recognising=speech.phase!=='idle'
 function cancelSpeech(){void speech.cancel()}
 const audio=useRef<AbortController|null>(null)
 const s=scenarios[scenario]
 const turnIndex=review?review[reviewPosition]:index
 const q=s.turns[turnIndex]
 const pending=pendingReplyIndices(persistentMissed,s.title,s.turns)
 const pendingCount=scenarios.reduce((n,item)=>n+pendingReplyIndices(persistentMissed,item.title,item.turns).length,0)
 function startSavedReview(i:number){reset(i);const turns=pendingReplyIndices(missedRef.current,scenarios[i].title,scenarios[i].turns);if(!turns.length)return;setReview(turns);if(autoPlay)void listen(scenarios[i].turns[turns[0]].prompt)}
 useEffect(()=>()=>{audio.current?.abort()},[])
 function stop(){audio.current?.abort();audio.current=null}
 async function listen(text:string,slow=false){
  stop();setError('');const c=new AbortController();audio.current=c
  if(!await speakLine(text,'zh',c.signal,slow)&&!c.signal.aborted)setError('No audio for this phrase. Install a local Mandarin voice or generate the neural lesson pack.')
 }
 function reset(i:number){setMissed([]);setReview(null);setReviewPosition(0);setReviewDone(false);setReviewMissed([]);savedSession.current=false;cancelSpeech();setTranscript('');setCheckedDifferent(false);stop();setError('');setScenario(i);setIndex(0);setAnswer(null);setScore(0);setFinished(false);setShowChoices(false);setShowTranslation(false);setShowReplyHint(false);if(autoPlay)void listen(scenarios[i].turns[0].prompt)}
 function checkReply(words:string){
  if(!words.trim()||answer!==null)return
  setTranscript(words);setCheckedDifferent(false);setError('')
  if(matchesExampleReply(q,words)){
   setAnswer(q.correct);saveReplyResult(true)
   if(!review){setScore(n=>n+1);onAnswer()}
  }else{setCheckedDifferent(true);setShowChoices(true)}
 }
 function recognise(){
  if(!speech.available||recognising||answer!==null)return
  stop();setError('');setTranscript('')
  void speech.start(checkReply,message=>{setError(message);setShowChoices(true)})
 }
 return <section className="lab-card lab-conversation">
 <div className="lab-kicker">{difficulty.toUpperCase()} · GUIDED CHAT</div><h2>Let's talk</h2><p>Practise everyday Mandarin, one conversation at a time.</p>
 <label>Difficulty<select value={difficulty} disabled={recognising||(!finished&&(index>0||answer!==null))||!!review&&!reviewDone} onChange={e=>changeDifficulty(e.target.value as ConversationLevel)}><option>Beginner</option><option>Elementary</option><option>Intermediate</option></select></label><p>{difficulty==='Beginner'?'English question and reply hints are shown.':difficulty==='Elementary'?'Translate the question yourself, then use the English reply target.':'Understand the question and attempt a reply before revealing English help. This is guided practice, not free conversation.'} Pinyin remains visible.</p><label>Conversation<select value={scenario} disabled={recognising} onChange={e=>reset(Number(e.target.value))}>{scenarios.map((item,i)=><option key={item.title} value={i}>{item.title}{history[item.title]?` · ${history[item.title].lastCorrect}/${history[item.title].lastTotal}`:' · New'}</option>)}</select></label>
 <p>Recommended next: {titles[suggested]}</p>{pendingCount>0&&<div className="lab-bubble"><strong>{pendingCount} saved replies to revise</strong><p>Missed replies stay here across app restarts. Correct replies remove them from this list.</p>{pending.length>0&&<button disabled={recognising} onClick={()=>startSavedReview(scenario)}>Revise {pending.length} saved replies in this conversation</button>}<button disabled={recognising} onClick={()=>startSavedReview(scenarios.findIndex(item=>pendingReplyIndices(persistentMissed,item.title,item.turns).length>0))}>Practise next saved reply set</button></div>}{nextLevel&&(!review||reviewDone)&&(finished||(index===0&&answer===null&&!recognising))&&<div className="lab-bubble"><strong>Ready for {nextLevel}?</strong><p>You have demonstrated strong example-reply recall across at least six different conversations at this level. You can try fewer English hints or keep practising here.</p><button onClick={()=>{changeDifficulty(nextLevel);reset(suggested)}}>Try {nextLevel}</button></div>}<button disabled={recognising||scenario===suggested&&!finished} onClick={()=>reset(suggested)}>Practise recommended dialogue</button>
 {(finished&&!review)||reviewDone?<><h3>{reviewDone?'Revision complete':'Conversation complete'}</h3>{finished&&<p>{score} of {s.turns.length} replies correct in the original lesson.</p>}{(reviewDone?reviewMissed:missed).length>0&&<button className="lab-primary" onClick={()=>{const pending=reviewDone?reviewMissed:missed;setReview([...pending]);setReviewPosition(0);setReviewDone(false);setReviewMissed([]);setAnswer(null);setShowChoices(false);setShowTranslation(false);setShowReplyHint(false);setTranscript('');setCheckedDifferent(false);setError('');if(autoPlay)void listen(s.turns[pending[0]].prompt)}}>Revise {(reviewDone?reviewMissed:missed).length} missed replies</button>}{reviewDone&&reviewMissed.length===0&&<p>All selected replies corrected!</p>}<button onClick={()=>reset(scenario)}>Repeat conversation</button></>:<>
 <label className="lab-autoplay"><input type="checkbox" checked={autoPlay} disabled={recognising} onChange={e=>{setAutoPlay(e.target.checked);if(e.target.checked)void listen(q.prompt);else stop()}}/> Automatically speak each turn</label><label className="lab-autoplay"><input type="checkbox" checked={speakFirst} disabled={recognising} onChange={e=>{setSpeakFirst(e.target.checked);setShowChoices(false)}}/> Speak before revealing choices</label><small>{review?'Revision':'Turn'} {review?reviewPosition+1:index+1} of {review?review.length:s.turns.length}</small><progress value={review?reviewPosition+1:index+1} max={review?review.length:s.turns.length}/>
 <div className="lab-bubble"><small>Mandarin partner</small><p className="lab-pinyin" lang="zh-Latn-pinyin">{q.pinyin}</p><p className="lab-hanzi" lang="zh-Hans">{q.prompt}</p>{difficulty==='Beginner'||showTranslation||answer!==null?<p>{q.meaning}</p>:<button onClick={()=>setShowTranslation(true)}>Show English translation</button>}<div className="lab-actions"><button disabled={recognising} onClick={()=>void listen(q.prompt)}>▶ Listen</button><button disabled={recognising} onClick={()=>void listen(q.prompt,true)}>Slow</button></div></div>
 <p className="lab-kicker">YOUR REPLY</p>{difficulty!=='Intermediate'||showReplyHint||answer!==null||showChoices?<p>Say: <strong>{q.reply}</strong></p>:<><p>Think of a suitable reply in Mandarin.</p><button onClick={()=>setShowReplyHint(true)}>Reveal reply target</button></>}{answer===null&&<>
 {speech.available?<div className="lab-actions">{!recognising?<button onClick={recognise}>Speak your reply</button>:<><button disabled={speech.phase!=='listening'} onClick={()=>void speech.stop(setError)}>{speech.phase==='preparing'?'Preparing microphone…':speech.phase==='finishing'?'Checking reply…':'Stop and check'}</button><button onClick={()=>{cancelSpeech();setError('Recognition cancelled.')}}>Cancel</button></>}<small>Android on-device recognition only. Requires installed Chinese speech data.</small></div>:<small>On-device recognition isn't available here. Type or select a reply.</small>}
 <label>Or type your Mandarin reply<input disabled={recognising} maxLength={2000} value={transcript} onChange={e=>{setTranscript(e.target.value);setCheckedDifferent(false);setError('')}} placeholder="Chinese characters or tone-marked pinyin"/></label>
 <button disabled={recognising||!transcript.trim()} onClick={()=>checkReply(transcript)}>Check reply</button>
 </>}{transcript&&answer!==null&&<p role="status">Your reply: {transcript}</p>}{checkedDifferent&&answer===null&&!recognising&&<div className="lab-bubble lab-feedback" role="status"><strong>Different from the example. Try again.</strong><p>Other valid Mandarin replies may exist.</p><p lang="zh-Hans">{q.choices[q.correct]}</p><p className="lab-pinyin">{q.replyPinyin}</p><p>{q.note}</p><button disabled={recognising} onClick={()=>void listen(q.choices[q.correct])}>Hear example</button></div>}
 {speakFirst&&!showChoices&&answer===null?<div><p>Say your reply aloud in Mandarin before checking the options.</p><button disabled={recognising} className="lab-primary" onClick={()=>setShowChoices(true)}>I have spoken · show choices</button></div>:<div className="lab-replies">{q.choices.map((choice,i)=><button key={choice} disabled={answer!==null||recognising} onClick={()=>{setAnswer(i);saveReplyResult(i===q.correct);if(!review){onAnswer();if(i===q.correct)setScore(n=>n+1);else setMissed(v=>v.includes(turnIndex)?v:[...v,turnIndex])}else if(i!==q.correct)setReviewMissed(v=>v.includes(turnIndex)?v:[...v,turnIndex]);if(autoPlay)void listen(q.choices[q.correct])}}><span className="lab-pinyin" lang="zh-Latn-pinyin">{q.choicePinyin[i]}</span><span lang="zh-Hans">{choice}</span></button>)}</div>}
 {answer!==null&&<div className="lab-bubble lab-feedback" role="status"><strong>{answer===q.correct?'Well done!':'Try this reply:'}</strong><p className="lab-pinyin">{q.replyPinyin}</p><p lang="zh-Hans">{q.choices[q.correct]}</p><p>{q.note}</p><button onClick={()=>void listen(q.choices[q.correct])}>▶ Hear reply</button><button className="lab-primary" onClick={()=>{cancelSpeech();setTranscript("");setCheckedDifferent(false);stop();setError('');setShowTranslation(false);setShowReplyHint(false);if(review){if(reviewPosition+1===review.length)setReviewDone(true);else{setReviewPosition(v=>v+1);setAnswer(null);setShowChoices(false);if(autoPlay)void listen(s.turns[review[reviewPosition+1]].prompt)}}else if(index+1===s.turns.length)complete(s.title,score,s.turns.length);else{setIndex(i=>i+1);setAnswer(null);setShowChoices(false);if(autoPlay)void listen(s.turns[index+1].prompt)}}}>Continue</button></div>}
 </>}
 {error&&<p role="status">{error}</p>}
 {storageError&&<p role="status">Conversation progress could not be saved on this device.</p>}
 <small>Guided offline role-play. Speak aloud first, then check your answer. Results reflect selected or exactly matched text replies, not pronunciation.</small>
 </section>
}
