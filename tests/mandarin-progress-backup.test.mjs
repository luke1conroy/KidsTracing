import test from 'node:test'
import assert from 'node:assert/strict'
import {createProgressBackup,parseProgressBackup,previewProgressBackup,restoreProgressBackup} from '../src/mandarin-progress-backup.ts'
class Storage {
 constructor(values={}){this.values=new Map(Object.entries(values));this.failKey=null}
 get length(){return this.values.size}
 key(i){return [...this.values.keys()][i]??null}
 getItem(key){return this.values.get(key)??null}
 setItem(key,value){if(key===this.failKey)throw Error('quota');this.values.set(key,value)}
 removeItem(key){this.values.delete(key)}
}
const profiles='mandarinlab:profiles:v1',review='mandarinlab:reviews:v1',other='mandarinlab:game:v1:p-new-1'
const fixture=()=>new Storage({
 [profiles]:JSON.stringify([{id:'p-new-1',name:'Luke'}]),
 [review]:JSON.stringify({'你好':{attempts:4,correct:3,due:123,interval:10}}),
 [other]:JSON.stringify({xp:25,days:{}}),
 'mandarinlab:voice-practice:v1:default':JSON.stringify({version:1,days:{}}),
 'mandarinlab:voice-checkpoints:v1:p-new-1':JSON.stringify({version:1,windows:[]}),
 'mandarinlab:live-corrections:v1:default':JSON.stringify([]),
 'mandarinlab:conversation-history:v1:p-new-1:difficulty':'Elementary',
 'mandarinlab:quiz-misses:v1:p-new-1:results':JSON.stringify([]),
 'kidstracing:completed:v1':JSON.stringify({'letters:A':true}),
 'mandarinlab:chatgpt:v1:default:pending':'session-a',
 'mandarinlab:chatgpt:v1:default:awaiting':'1',
 'mandarinlab:oauth:refresh_token':'not-exported',
 'account-auth':'not-exported'
})
test('exports all learners and tracing with an exact allowlist; excludes account/auth and transient state',()=>{
 const raw=createProgressBackup(fixture(),new Date('2026-12-30T00:00:00Z'))
 const b=parseProgressBackup(raw)
 assert.equal(Object.keys(b.entries).length,9)
 assert.equal(b.createdAt,'2026-12-30T00:00:00.000Z')
 assert.ok(!raw.includes('not-exported'))
 assert.ok(!raw.includes('pending'))
})
test('preview is read-only and restore preserves absent fields and other local learners',()=>{
 const target=new Storage({[profiles]:JSON.stringify([{id:'p-other-1',name:'Aaron'}]),[review]:'{}','account-auth':'existing'})
 const raw=createProgressBackup(fixture())
 const old=new Map(target.values)
 const p=previewProgressBackup(parseProgressBackup(raw),target)
 assert.ok(p.replaced>=1);assert.deepEqual(target.values,old)
 restoreProgressBackup(raw,target)
 assert.equal(target.getItem('account-auth'),'existing')
 assert.equal(JSON.parse(target.getItem(profiles)).length,2)
 assert.equal(JSON.parse(target.getItem(review))['你好'].correct,3)
})
test('full validation before writes, rejects unknown key, invalid JSON, schema, credential or prototype fields',()=>{
 const raw=createProgressBackup(fixture()),target=new Storage({[review]:'{}'})
 for(const mutate of [
  b=>b.entries['oauth']='secret',b=>b.entries[review]='{',b=>b.version=2,
  b=>b.entries[profiles]='[{"id":"invalid","name":"Luke"}]',
  b=>b.entries[review]='{"password":"secret"}',
  b=>b.entries[review]='{"__proto__":{}}',
  b=>b.entries[review]='[]']){
   const b=JSON.parse(raw);mutate(b);assert.throws(()=>restoreProgressBackup(JSON.stringify(b),target))
   assert.equal(target.getItem(review),'{}');assert.equal(target.length,1)
  }
})
test('quota failure rolls back overwritten and newly created keys',()=>{
 const source=fixture(),target=new Storage({[profiles]:'[]',[review]:'{}'})
 const old=new Map(target.values)
 target.failKey='mandarinlab:voice-practice:v1:default'
 assert.throws(()=>restoreProgressBackup(createProgressBackup(source),target),/original progress has been kept/)
 assert.deepEqual(target.values,old)
})
test('oversized backup rejected',()=>assert.throws(()=>parseProgressBackup('x'.repeat(5*1024*1024+1)),/larger/))
