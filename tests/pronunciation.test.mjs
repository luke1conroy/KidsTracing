import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'

const dir=new URL('../src/pronunciation-data/',import.meta.url)
const files=readdirSync(dir).filter(name=>/^clips-\d+\.json$/.test(name))
const entries=files.flatMap(name=>Object.entries(JSON.parse(readFileSync(new URL(name,dir),'utf8'))))
const clips=new Map(entries)
const wordSource=readFileSync(new URL('../src/mandarin.ts',import.meta.url),'utf8')
const words=[...wordSource.matchAll(/"word":"([^"]+)"/g)].map(match=>match[1])

test('the offline speech pack covers every uppercase letter, number and Mandarin lesson',()=>{
 const expected=[
  ...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ',letter=>'en:'+letter),
  ...Array.from({length:100},(_,i)=>'en:'+(i+1)),
  ...words.map(word=>'zh:'+word)
 ]
 assert.equal(clips.size,226)
 assert.equal(entries.length,clips.size)
 assert.deepEqual([...clips.keys()].sort(),expected.sort())
 assert.ok(clips.has('zh:猫'))
 assert.ok(clips.has('zh:你好'))
})

test('all bundled recordings are compact MP3s',()=>{
 assert.ok(files.length>0)
 for(const [key,base64] of clips){
  const audio=Buffer.from(base64,'base64')
  assert.equal(audio.toString('base64'),base64,key+': valid base64')
  assert.ok(audio.length>=400&&audio.length<20000,key+': reasonable clip size')
  assert.equal(audio[0],0xff,key+': MP3 sync byte')
  assert.equal(audio[1]&0xe0,0xe0,key+': MP3 frame sync')
 }
 assert.notEqual(clips.get('en:A'),clips.get('en:B'))
 assert.notEqual(clips.get('zh:猫'),clips.get('zh:狗'))
})
