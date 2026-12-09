export const START=46, END=254, Y=100
export const TOLERANCE=36, MAX_ADVANCE=60
export type Point={x:number,y:number}
export type Stroke={a:Point,b:Point}
const pt=(x:number,y:number)=>({x,y})
export const LINE:Stroke[]=[{a:pt(START,Y),b:pt(END,Y)}]
export const LETTER_A:Stroke[]=[
 {a:pt(150,29),b:pt(91,148)},
 {a:pt(150,29),b:pt(209,148)},
 {a:pt(113,104),b:pt(187,104)}
]
// 木 follows the standard regular-script order: 横 → 竖 → 撇 → 捺.
export const TREE:Stroke[]=[
 {a:pt(92,65),b:pt(208,65)},
 {a:pt(150,25),b:pt(150,150)},
 {a:pt(150,69),b:pt(96,132)},
 {a:pt(155,76),b:pt(213,133)}
]
export function pointOn(s:Stroke,t:number){return pt(s.a.x+(s.b.x-s.a.x)*t,s.a.y+(s.b.y-s.a.y)*t)}
export function closeTo(p:Point,q:Point,tolerance:number){return Math.hypot(p.x-q.x,p.y-q.y)<=tolerance}
export function moveStroke(s:Stroke,progress:number,p:Point,tolerance:number){
 const dx=s.b.x-s.a.x,dy=s.b.y-s.a.y,length=Math.hypot(dx,dy)
 const t=((p.x-s.a.x)*dx+(p.y-s.a.y)*dy)/(length*length)
 const next=Math.max(progress,Math.min(1,t))
 if(!closeTo(p,pointOn(s,Math.min(1,Math.max(0,t))),tolerance)||(next-progress)*length>MAX_ADVANCE) return progress
 return (1-next)*length<=7?1:next
}
export function nearStart(x:number,y:number){return closeTo(pt(x,y),LINE[0].a,TOLERANCE)}
export function advance(progress:number,x:number,y:number){return START+moveStroke(LINE[0],(progress-START)/(END-START),pt(x,y),TOLERANCE)*(END-START)}

