import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mandarin,mandarinStrokes} from '../src/mandarin.ts'
import {moveStroke,pointOn} from '../src/trace.ts'
import raw from '../src/mandarin-data.json' with {type:'json'}

test('Mandarin has 100 distinct lessons, all with labels and complete geometry',()=>{
 assert.equal(mandarin.length,100)
 assert.equal(new Set(mandarin.map(x=>x.word)).size,100)
 assert.deepEqual(mandarin.slice(0,2).map(x=>x.word),['一','木'])
 for(const lesson of mandarin){
  const paths=mandarinStrokes(lesson.word)
  assert.ok(lesson.theme&&lesson.pinyin&&lesson.english)
  assert.equal(paths.length,[...lesson.word].reduce((n,c)=>n+raw.medians[c].length,0),lesson.word)
  for(const path of paths){
   let p=0
   for(let i=1;i<=12;i++)p=moveStroke(path,p,pointOn(path,i/12),16)
   assert.equal(p,1,lesson.word)
   for(const {x,y} of path.samples) assert.ok(x>=0&&x<=300&&y>=0&&y<=180,lesson.word)
  }
 }
})

test('Chinese strokes preserve source direction and word order',()=>{
 const tree=mandarinStrokes('木')
 assert.deepEqual(tree.map(({a,b})=>[Math.sign(b.x-a.x),Math.sign(b.y-a.y)]),[[1,-1],[1,1],[-1,1],[1,1]])
 assert.equal(mandarinStrokes('你好').length,13)
 assert.ok(mandarinStrokes('你好').slice(0,7).every(s=>s.a.x<150))
 assert.ok(mandarinStrokes('你好').slice(7).every(s=>s.a.x>150))
})
