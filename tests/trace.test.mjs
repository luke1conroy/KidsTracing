import {test} from 'node:test'
import assert from 'node:assert/strict'
import {START,END,Y,nearStart,advance} from '../src/trace.ts'
test('start is forgiving but not at the finish',()=>{assert.equal(nearStart(START+10,Y+15),true);assert.equal(nearStart(END,Y),false)})
test('tracing through a small wobble earns the star',()=>{let p=START;for(let x=START;x<=END+12;x+=12)p=advance(p,x,Y+(x%2===0?18:-12));assert.equal(p,END)})
test('a jump to the end or an off-track swipe is ignored',()=>{assert.equal(advance(START,END,Y),START);assert.equal(advance(START,START+22,Y+45),START)})
test('moving backward does not erase the trace',()=>{assert.equal(advance(START+25,START,Y),START+25)})

test('all three letter strokes progress without accepting jumps',async()=>{
 const {LETTER_A,moveStroke,pointOn}=await import('../src/trace.ts')
 for(const stroke of LETTER_A){
  assert.equal(moveStroke(stroke,0,stroke.b,25),0)
  let p=0;for(let i=1;i<=12;i++)p=moveStroke(stroke,p,pointOn(stroke,i/12),25)
  assert.equal(p,1)
 }
})
test('木 follows horizontal, vertical, left falling, right falling',async()=>{
 const {TREE,moveStroke,pointOn}=await import('../src/trace.ts')
 assert.deepEqual(TREE.map(({a,b})=>[Math.sign(b.x-a.x),Math.sign(b.y-a.y)]),[[1,0],[0,1],[-1,1],[1,1]])
 for(const stroke of TREE){
  assert.equal(moveStroke(stroke,0,stroke.b,25),0)
  let p=0;for(let i=1;i<=12;i++)p=moveStroke(stroke,p,pointOn(stroke,i/12),25)
  assert.equal(p,1)
 }
})
test('B and C follow curves without allowing shortcuts',async()=>{
 const {LETTER_B,LETTER_C,pointOn,moveStroke,ink}=await import('../src/trace.ts')
 for(const stroke of [...LETTER_B.slice(1),...LETTER_C]){
  assert.ok(ink(stroke).split(' ').length>16)
  assert.equal(moveStroke(stroke,0,stroke.b,25),0)
  let p=0;for(let i=1;i<=26;i++)p=moveStroke(stroke,p,pointOn(stroke,i/26),25)
  assert.equal(p,1)
 }
})
test('a sparse pointer stream can finish a closed digit at its shared start/end',async()=>{
 const {numberStrokes}=await import('../src/numbers.ts')
 const {pointOn,moveStroke}=await import('../src/trace.ts')
 for(const stroke of numberStrokes(100).slice(1)){
  let p=0;for(let i=0;i<=24;i++)p=moveStroke(stroke,p,pointOn(stroke,i/24),20)
  assert.equal(p,1)
 }
})
