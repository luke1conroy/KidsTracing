import {test} from 'node:test'
import assert from 'node:assert/strict'
import {guidedCharacters,guidedWords,chinesePractice} from '../src/chinese-practice.ts'
import {mandarinStrokes} from '../src/mandarin.ts'
import {pointOn,moveStroke} from '../src/trace.ts'
test('the two decks preserve 100 entries and start characters with a one-stroke lesson',()=>{
 const full=[...guidedCharacters,...guidedWords]
 assert.equal(full.length,100)
 assert.equal(new Set(full.map(item=>item.word)).size,100)
 assert.ok(guidedCharacters.every(item=>[...item.word].length===1))
 assert.ok(guidedWords.every(item=>[...item.word].length>1))
 assert.equal(guidedCharacters[0].word,'一')
 assert.equal(chinesePractice('一')[0].length,1)
})
test('every word uses one large board per character and preserves source stroke order',()=>{
 for(const item of guidedWords){
  const groups=chinesePractice(item.word)
  assert.equal(groups.length,[...item.word].length)
  groups.forEach((group,i)=>{
   const raw=mandarinStrokes([...item.word][i])
   assert.equal(group.length,raw.length)
   group.forEach((s,j)=>{
    assert.ok(Math.abs((s.a.x-150)-(raw[j].a.x-150)*1.32)<1e-10)
    for(const p of s.samples??[s.a,s.b])assert.ok(p.x>=0&&p.x<=300&&p.y>=-27&&p.y<=207)
    let progress=0
    for(let k=0;k<=24;k++)progress=moveStroke(s,progress,pointOn(s,k/24),24)
    assert.equal(progress,1,`${item.word} character ${i+1}, stroke ${j+1}`)
   })
  })
 }
})

test('Chinese counting cards go 1–10 before other characters; hundred stays available',()=>{
 assert.equal(guidedCharacters.slice(0,10).map(item=>item.word).join(''),'一二三四五六七八九十')
 assert.notEqual(guidedCharacters[10].word,'百')
 assert.ok(guidedCharacters.some(item=>item.word==='百'))
})
