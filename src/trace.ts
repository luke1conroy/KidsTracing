export const START=46, END=254, Y=100
export const TOLERANCE=36, MAX_ADVANCE=60
export type Point={x:number,y:number}
export type Stroke={a:Point,b:Point,samples?:Point[]}
const pt=(x:number,y:number)=>({x,y})
const line=(x:number,y:number,x2:number,y2:number):Stroke=>({a:pt(x,y),b:pt(x2,y2)})
export function cubic(a:Point,c:Point,d:Point,b:Point):Point[]{
 return Array.from({length:25},(_,i)=>{
 const t=i/24,u=1-t
 return pt(u*u*u*a.x+3*u*u*t*c.x+3*u*t*t*d.x+t*t*t*b.x,u*u*u*a.y+3*u*u*t*c.y+3*u*t*t*d.y+t*t*t*b.y)
 })
}
export function arc(...parts:Point[][]):Stroke{
 const samples=parts.flatMap((p,i)=>i?p.slice(1):p)
 return {a:samples[0],b:samples.at(-1)!,samples}
}
export const LINE:Stroke[]=[line(START,Y,END,Y)]
export const LETTER_A:Stroke[]=[line(150,29,91,148),line(150,29,209,148),line(113,104,187,104)]
export const LETTER_B:Stroke[]=[
 line(110,31,110,149),
 arc(cubic(pt(110,31),pt(227,25),pt(211,95),pt(110,87))),
 arc(cubic(pt(110,87),pt(232,76),pt(226,157),pt(110,149)))
]
export const LETTER_C:Stroke[]=[
 arc(cubic(pt(202,48),pt(171,13),pt(96,24),pt(96,88)),cubic(pt(96,88),pt(96,152),pt(167,165),pt(202,130)))
]
// 木 follows the regular-script order: 横 → 竖 → 撇 → 捺.
export const TREE:Stroke[]=[line(92,65,208,65),line(150,25,150,150),line(150,69,96,132),line(155,76,213,133)]

const cache=new WeakMap<Stroke,{points:Point[],lengths:number[],total:number}>()
const lerp=(a:Point,b:Point,t:number)=>pt(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)
function geometry(s:Stroke){
 const previous=cache.get(s)
 if(previous) return previous
 const points=s.samples??[s.a,s.b], lengths=[0]
 for(let i=1;i<points.length;i++)lengths[i]=lengths[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y)
 const result={points,lengths,total:lengths.at(-1)!}
 cache.set(s,result);return result
}
function span(lengths:number[],distance:number){
 const i=lengths.findIndex((length,j)=>j>0&&length>=distance)
 return i<1?lengths.length-1:i
}
export function pointOn(s:Stroke,t:number){
 const {points,lengths,total}=geometry(s)
 const distance=Math.min(1,Math.max(0,t))*total, i=span(lengths,distance)
 return lerp(points[i-1],points[i],(distance-lengths[i-1])/(lengths[i]-lengths[i-1]))
}
export function ink(s:Stroke,t=1){
 const points=geometry(s).points
 if(t===1)return points.map(p=>p.x+','+p.y).join(' ')
 const {lengths,total}=geometry(s),i=span(lengths,t*total)
 return [...points.slice(0,i),pointOn(s,t)].map(p=>p.x+','+p.y).join(' ')
}
export function direction(s:Stroke,t:number){
 const a=pointOn(s,t),b=pointOn(s,Math.min(1,t+0.07))
 return Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI
}
export function closeTo(p:Point,q:Point,tolerance:number){return Math.hypot(p.x-q.x,p.y-q.y)<=tolerance}
export function moveStroke(s:Stroke,progress:number,p:Point,tolerance:number){
 const {points,lengths,total}=geometry(s)
 let bestDistance=Infinity,bestProgress=progress
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)))
  const q=lerp(a,b,t), distance=Math.hypot(p.x-q.x,p.y-q.y)
  const candidate=(lengths[i-1]+(lengths[i]-lengths[i-1])*t)/total
  // At a loop closure or crossing, resolve geometric ties near the current progress.
  const tie=Math.abs(distance-bestDistance)<=0.01
  if(distance<bestDistance-0.01||(tie&&Math.abs(candidate-progress)<Math.abs(bestProgress-progress))){bestDistance=distance;bestProgress=candidate}
 }
 if(bestDistance>tolerance||(bestProgress-progress)*total>MAX_ADVANCE) return progress
 const next=Math.max(progress,bestProgress)
 return (1-next)*total<=7?1:next
}
export function nearStart(x:number,y:number){return closeTo(pt(x,y),LINE[0].a,TOLERANCE)}
export function advance(progress:number,x:number,y:number){return START+moveStroke(LINE[0],(progress-START)/(END-START),pt(x,y),TOLERANCE)*(END-START)}
