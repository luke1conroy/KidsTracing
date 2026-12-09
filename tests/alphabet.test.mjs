import {test} from 'node:test'
import assert from 'node:assert/strict'
import {alphabet} from '../src/alphabet.ts'
import {LETTER_A,LETTER_B,LETTER_C,moveStroke,pointOn} from '../src/trace.ts'

test('all twenty-six capital letters have cards and preserve the original A–C IDs',()=>{
 assert.equal(Object.values(alphabet).map(x=>x.label).join(''),'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
 assert.equal(alphabet.letter.strokes,LETTER_A)
 assert.equal(alphabet.letterB.strokes,LETTER_B)
 assert.equal(alphabet.letterC.strokes,LETTER_C)
})

test('all letters have safe on-board strokes and can finish from sparse touch samples',()=>{
 for(const {label,strokes} of Object.values(alphabet)){
  assert.ok(strokes.length>0)
  for(const [i,s] of strokes.entries()){
   for(const p of s.samples??[s.a,s.b]){
    assert.ok(p.x>0&&p.x<300&&p.y>0&&p.y<180)
   }
   let progress=0
   for(let j=0;j<=24;j++)progress=moveStroke(s,progress,pointOn(s,j/24),25)
   assert.equal(progress,1,`${label} stroke ${i+1}`)
  }
 }
})
