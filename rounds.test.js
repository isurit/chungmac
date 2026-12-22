import test from 'node:test'
import assert from 'node:assert/strict'
import {demoStore} from './site/demo.js'
import {latestReport} from './site/report.js'
import {headToHead,summary,validate} from './site/records.js'
import {announcement,draftFrom,fixtures,settle,withResult} from './site/rounds.js'

for(const target of [2,3])test('round robin to post and correction, first to '+target,()=>{
  const day='2026-12-21'
  const book=demoStore(day).read()
  const ids=book.members.slice(0,5).map(m=>m.id)
  const draft={day,ids,target,attendance:10,win:1,scores:{}}
  const games=fixtures(draft)
  assert.equal(new Set(games.map(g=>[g.left,g.right].sort().join('/'))).size,10)
  assert.throws(()=>settle(draft))
  games.forEach((g,i)=>draft.scores[g.key]=i%2?[target,0]:[target-1,target])
  const event=settle(draft)
  const data=validate(withResult(book,event))
  assert.equal(book.events.length,10)
  assert.equal(data.events.length,11)
  assert.deepEqual(settle(draftFrom(event)),event)
  const report=latestReport(data,day)
  assert.equal(report.issued,0)
  assert.equal(report.complete,true)
  assert.match(announcement(report),/총 0P/)
  assert(report.awards.some(a=>a.note.startsWith(target+':'+(target-1))))
  const {left,right,key}=games[0]
  const first=headToHead(data.events,left,right).games[0]
  assert.deepEqual([first.for,first.against],[target-1,target])
  draft.scores[key]=[target,0]
  const corrected=validate(withResult(data,settle(draft)))
  assert.equal(corrected.events.length,11)
  assert.equal(headToHead(corrected.events,left,right).games[0].won,true)
  const points=b=>summary(b,2026,2).rows.find(r=>r.id===left).points
  assert.equal(points(corrected),0)
  assert.equal(points(data),0)
  draft.scores[key]=[target,target]
  assert.throws(()=>settle(draft))
})
