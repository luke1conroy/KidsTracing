import {gameLevel,gameStreak,achievements,rankTitle,weeklyQuests,weekSummary,speakingCount,type GameState} from './mandarin-game'
import {taskProgress,type DailyLog,type DailyTask} from './mandarin-daily'
import {skillLabels} from './mandarin-learning'
const icons:Record<DailyTask['skill'],string>={recall:'字',tones:'♫',sentences:'✎',listening:'◉',conversation:'話'}
export function GameHome({game,today,daily,onQuiz,onTask,onMap,onSpeak}:{game:GameState;today:string;daily:DailyLog;onQuiz:()=>void;onTask:(skill:DailyTask['skill'])=>void;onMap:()=>void;onSpeak:()=>void}){
 const level=gameLevel(game.xp),day=game.days[today],xp=day?.xp??0,streak=gameStreak(game,today)
 const completed=daily.plan.filter((t,i)=>taskProgress(daily,i)>=t.target).length
 const next=daily.plan.findIndex((t,i)=>taskProgress(daily,i)<t.target)
 const week=Array.from({length:7},(_,i)=>{const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-6+i);return {date:d.toISOString().slice(0,10),label:d.toLocaleDateString('en',{weekday:'short',timeZone:'UTC'})}})
 return <div className="lab-game-home">
  <section className="lab-game-hero"><div className="lab-game-eyebrow">YOUR MANDARIN JOURNEY</div><div className="lab-game-level"><div><h2>Level {level.level}</h2><strong className="lab-rank-title">{rankTitle(game.xp)}</strong><p>{game.xp} total XP · {100-level.progress} to next level</p></div><div className="lab-game-seal" aria-hidden="true">学</div></div><progress aria-label="Experience to next level" value={level.progress} max={100}/><div className="lab-game-metrics"><div><span aria-hidden="true">🔥</span><strong>{streak}</strong><small>day streak</small></div><div><span aria-hidden="true">⚡</span><strong>{xp}</strong><small>XP today</small></div><div><span aria-hidden="true">✓</span><strong>{completed}/4</strong><small>missions</small></div></div></section>
  <section className="lab-card lab-week"><h2>Keep your momentum</h2><div className="lab-week-grid">{week.map(w=><div key={w.date}><small>{w.label}</small><span className={game.days[w.date]?.xp?'active':''} aria-label={w.date+(game.days[w.date]?.xp?' practised':' no activity')}>{game.days[w.date]?.xp?'✓':'·'}</span></div>)}</div></section>
  <section className="lab-card lab-quest"><small className="lab-kicker">DAILY CHALLENGE</small><h2>Earn 100 XP</h2><p>{Math.min(xp,100)}/100 XP {xp>=100?'· Complete!':'· Keep going'}</p><progress value={Math.min(xp,100)} max={100} aria-label="Daily XP challenge"/><button className="lab-primary" onClick={onQuiz}>🎯 Start a quiz</button></section>
  <section className="lab-card lab-path"><small className="lab-kicker">TODAY’S MISSIONS</small><h2>Your learning path</h2><p>Four short activities · about 20 minutes</p>{daily.plan.map((t,i)=>{const count=taskProgress(daily,i),done=count>=t.target;return <div className={'lab-path-node'+(done?' done':i===next?' next':'')} key={i}><span className="lab-path-icon" aria-hidden="true">{done?'✓':icons[t.skill]}</span><div><strong>{t.skill==='conversation'?'Conversation':skillLabels[t.skill]}</strong><small>{count}/{t.target} answers · {t.minutes} min</small><progress value={count} max={t.target} aria-label={'Mission '+(i+1)}/></div><button onClick={()=>onTask(t.skill)}>{done?'Replay':'Start'}</button></div>})}{completed===daily.plan.length&&<p role="status">🌟 Daily missions complete!</p>}</section>
  <section className="lab-card lab-speaking-teaser"><small className="lab-kicker">DAILY SPEAKING MISSION</small><h2>🎙️ Find your voice</h2><p>{Math.min(3,speakingCount(game,today))}/3 different phrases practised · 5 XP per phrase</p><progress value={Math.min(3,speakingCount(game,today))} max={3} aria-label="Speaking mission progress"/><button className="lab-primary" onClick={onSpeak}>{speakingCount(game,today)>=3?'Practise more':'Start speaking →'}</button></section>
  <section className="lab-card lab-world-teaser"><small className="lab-kicker">YOUR ADVENTURE</small><h2>Journey through China</h2><p>Eleven worlds. Collect up to 33 stars by passing vocabulary challenges.</p><button className="lab-primary" onClick={onMap}>Explore learning map →</button></section>
  <WeeklyQuests game={game} today={today}/>
  <GameAchievements game={game} today={today}/>
 </div>
}
export function GameAchievements({game,today}:{game:GameState;today:string}){
 const badges=achievements(game,today)
 return <section className="lab-card lab-achievements"><h2>Achievements</h2><p>{badges.filter(b=>b.unlocked).length}/{badges.length} unlocked</p><div className="lab-achievement-grid">{badges.map(b=><div className={b.unlocked?'earned':'locked'} key={b.title}><span aria-hidden="true">{b.icon}</span><strong>{b.title}</strong><small>{b.unlocked?'Unlocked':b.description}</small></div>)}</div></section>
}

export function WeeklyQuests({game,today}:{game:GameState;today:string}){
 const quests=weeklyQuests(game,today)
 const week=weekSummary(game,today)
 const done=quests.filter(q=>q.value>=q.target).length
 const format=(s:string)=>new Date(s+'T12:00:00Z').toLocaleDateString('en-IE',{day:'numeric',month:'short',timeZone:'UTC'})
 return <section className="lab-card lab-weekly-quests"><small className="lab-kicker">WEEKLY QUESTS</small><h2>Build your skills</h2><p>{format(week.start)} – {format(week.end)} · {done}/4 complete</p>{quests.map(q=><div className={'lab-weekly-quest'+(q.value>=q.target?' complete':'')} key={q.id}><span className="lab-weekly-icon" aria-hidden="true">{q.value>=q.target?'✓':q.icon}</span><div><strong>{q.title}</strong><small>{q.description}</small><progress value={Math.min(q.value,q.target)} max={q.target} aria-label={q.title+' progress'}/></div><strong className="lab-weekly-count">{Math.min(q.value,q.target)}/{q.target}</strong></div>)}{done===quests.length&&<p role="status">🏆 All weekly quests complete!</p>}<small>Quests reset on Monday. Your lifetime XP and levels stay with you.</small></section>
}
