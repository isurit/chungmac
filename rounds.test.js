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

test('guest results count in match totals but never occupy a standing or a shared rank',()=>{
  const members=['초대','가','나','다'].map((name,i)=>({name,id:crypto.randomUUID(),guest:i===0,division:4}))
  const day='2026-12-19',ids=members.map(m=>m.id)
  const draft={day,ids,target:2,attendance:0,win:0,scores:{}}
  for(const {left,right,key} of fixtures(draft))draft.scores[key]=ids.indexOf(left)<ids.indexOf(right)?[2,0]:[0,2]
  const event=settle(draft),book={members,events:[event]}
  const report=latestReport(book,day)
  assert.deepEqual(report.rows.map(r=>[r.name,r.rank,r.w,r.l]),[['가',1,2,1],['나',2,1,2],['다',3,0,3]])
  assert.match(announcement(report),/4명 참석 .*6경기/)
  assert.doesNotMatch(announcement(report).split('이벤트 어워드')[0],/초대/)
  delete event.matches
  for(const r of event.entries.slice(0,3)){r.w=2;r.l=1}
  assert.deepEqual(latestReport(book,day).rows.map(r=>r.rank),[1,1,3])
  for(const m of members)m.guest=true
  book.events=[settle(draft)]
  assert.deepEqual(latestReport(book,day).rows,[])
})
