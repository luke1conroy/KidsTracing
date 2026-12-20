export type Skill='recall'|'tones'|'sentences'|'listening'
export type SkillScore={attempts:number;correct:number}
export type SkillStats=Record<Skill,SkillScore>
export const skills:Skill[]=['recall','tones','sentences','listening']
export const skillLabels:Record<Skill,string>={recall:'Vocabulary',tones:'Tones',sentences:'Sentences',listening:'Listening'}
export function emptyStats():SkillStats{
 return {recall:{attempts:0,correct:0},tones:{attempts:0,correct:0},sentences:{attempts:0,correct:0},listening:{attempts:0,correct:0}}
}
export function recordAnswer(stats:SkillStats,skill:Skill,correct:boolean):SkillStats{
 const previous=stats[skill]
 return {...stats,[skill]:{attempts:previous.attempts+1,correct:previous.correct+Number(correct)}}
}
export function recommendSkill(stats:SkillStats):Skill{
 // Establish a small baseline before prioritising the weakest observed skill.
 return [...skills].sort((a,b)=>{
  const x=stats[a],y=stats[b]
  if(x.attempts<5||y.attempts<5)return Math.min(x.attempts,5)-Math.min(y.attempts,5)
  return x.correct/x.attempts-y.correct/y.attempts
 })[0]
}
export function listeningOptions<T extends {english:string}>(deck:readonly T[],index:number):T[]{
 const target=deck[index]
 if(!target)return []
 const others=deck.filter(c=>c.english!==target.english)
 const options=[target]
 for(let offset=0;offset<others.length&&options.length<4;offset++){
  const candidate=others[(index*3+offset)%others.length]
  if(!options.some(c=>c.english===candidate.english))options.push(candidate)
 }
 const shift=index%options.length
 return [...options.slice(shift),...options.slice(0,shift)]
}
