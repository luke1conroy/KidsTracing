import test from 'node:test'
import assert from 'node:assert/strict'
import {parseMissedReplies,replyKey,updateMissedReplies,pendingReplyIndices} from '../src/mandarin-missed-replies.ts'
test('missed replies persist, deduplicate, survive reorder and clear after correction',()=>{
 const a={prompt:'你好',choices:['你好','再见'],correct:0},b={prompt:'再见',choices:['你好','再见'],correct:1}
 let h=updateMissedReplies({},'chat',replyKey(a),false)
 h=updateMissedReplies(h,'chat',replyKey(a),false)
 h=parseMissedReplies(JSON.stringify(h))
 assert.deepEqual(pendingReplyIndices(h,'chat',[b,a]),[1])
 h=updateMissedReplies(h,'chat',replyKey(a),true)
 assert.deepEqual(pendingReplyIndices(h,'chat',[a,b]),[])
 assert.deepEqual(parseMissedReplies('broken'),{})
})
