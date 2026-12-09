import { LETTER_A, LETTER_B, LETTER_C, arc, cubic } from './trace.ts'
import type { Point, Stroke } from './trace.ts'

const p = (x:number,y:number):Point => ({x,y})
function points(...coords:number[]):Point[]{
 return Array.from({length:coords.length/2},(_,i)=>p(coords[2*i],coords[2*i+1]))
}
function pen(...coords:number[]):Stroke{
 const samples=points(...coords)
 return {a:samples[0],b:samples.at(-1)!,samples}
}
const bezier=(...coords:number[])=>{
 const [a,c,d,b]=points(...coords)
 return cubic(a,c,d,b)
}
const round=()=>arc(
 bezier(150,29,100,29,87,56,87,90),
 bezier(87,90,87,129,114,151,150,151),
 bezier(150,151,186,151,213,129,213,90),
 bezier(213,90,213,56,200,29,160,29)
)
export type AlphabetLetter={label:string;strokes:Stroke[]}
const glyphs:Record<string,Stroke[]>={
 A:LETTER_A,
 B:LETTER_B,
 C:LETTER_C,
 D:[pen(100,30,100,150),arc(bezier(100,30,184,30,212,51,212,90),bezier(212,90,212,129,184,150,100,150))],
 E:[pen(106,30,106,150),pen(106,30,204,30),pen(106,89,185,89),pen(106,150,204,150)],
 F:[pen(106,30,106,150),pen(106,30,204,30),pen(106,89,185,89)],
 G:[arc(bezier(201,49,174,11,94,27,94,88),bezier(94,88,92,145,143,169,193,137),bezier(193,137,203,128,203,113,203,96),points(203,96,156,96))],
 H:[pen(99,30,99,150),pen(201,30,201,150),pen(99,90,201,90)],
 I:[pen(107,30,193,30),pen(150,30,150,150),pen(107,150,193,150)],
 J:[pen(123,30,206,30),arc(points(179,30,179,109),bezier(179,109,179,159,102,171,94,122))],
 K:[pen(99,30,99,150),pen(203,30,99,95),pen(127,78,209,150)],
 L:[pen(107,30,107,150,204,150)],
 M:[pen(88,150,88,30,150,106,212,30,212,150)],
 N:[pen(96,150,96,30,204,150,204,30)],
 O:[round()],
 P:[pen(103,30,103,150),arc(bezier(103,30,160,26,204,33,204,64),bezier(204,64,204,94,159,100,103,96))],
 Q:[round(),pen(163,110,216,157)],
 R:[pen(103,30,103,150),arc(bezier(103,30,160,26,204,33,204,64),bezier(204,64,204,94,159,100,103,96)),pen(147,96,207,150)],
 S:[arc(bezier(196,42,148,5,85,41,108,66),bezier(108,66,119,84,172,87,193,109),bezier(193,109,229,154,137,170,102,137))],
 T:[pen(91,30,209,30),pen(150,30,150,150)],
 U:[arc(points(98,30,98,106),bezier(98,106,98,167,202,167,202,106),points(202,106,202,30))],
 V:[pen(91,30,150,150,209,30)],
 W:[pen(70,30,105,150,150,71,195,150,230,30)],
 X:[pen(95,30,205,150),pen(205,30,95,150)],
 Y:[pen(91,30,150,92),pen(209,30,150,92),pen(150,92,150,150)],
 Z:[pen(97,30,203,30,97,150,203,150)],
}
export const alphabet:Record<string,AlphabetLetter>=Object.fromEntries(
 Object.entries(glyphs).map(([label,strokes])=>[label==='A'?'letter':'letter'+label,{label,strokes}])
)

