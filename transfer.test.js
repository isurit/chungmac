import test from 'node:test'
import assert from 'node:assert/strict'
import {parseResults,importDraft} from './site/transfer.js'
import {settle} from './site/rounds.js'

const rules={attendance:10,win:1}
const ids=['a','b','c']
const parse=(edits={})=>parseResults(JSON.stringify({
  version:'chungmac-1',day:'2026-12-20',target:2,count:3,scores:[[2,1,0,2],[3,2,1,2],[1,3,2,1]],...edits
}))
test('reversed fixture order, partial corrections, old points and input isolation',()=>{
  const {draft}=importDraft(parse(),ids,null,rules)
  assert.deepEqual(settle(draft).entries.map(r=>r.w),[2,1,0])
  const patch=parse({scores:[[1,2,1,2]]})
  const out=importDraft(patch,ids,draft,{win:10,attendance:20})
  assert.equal(out.changes,1)
  assert.equal(out.draft.win,1)
  assert.deepEqual(settle(out.draft).entries.map(r=>r.w),[1,2,0])
  assert.deepEqual(settle(draft).entries.map(r=>r.w),[2,1,0])
  assert.throws(()=>importDraft(patch,['a','a','b'],draft,rules))
})
test('changed format does not reuse old scores',()=>{
  const {draft}=importDraft(parse(),ids,null,rules)
  const next=importDraft(parse({target:3,scores:[[1,2,3,2]]}),ids,draft,rules)
  assert.equal(next.replacing,true)
  assert.throws(()=>settle(next.draft))
})
test('reject malformed, repeated and invalid scores',()=>{
  for(const edits of [{day:'2026-02-30'},{count:17},{version:'other'},{scores:[]},
    {scores:[[1,2,2,1],[2,1,1,2]]},{scores:[[1,1,0,2]]},{scores:[[4,2,2,0]]},
    {scores:[[1,2,2,2]]},{scores:[[1,2,3,0]]},{scores:[[1,2,0,null]]}])assert.throws(()=>parse(edits))
  assert.throws(()=>parseResults('{bad'))
})
