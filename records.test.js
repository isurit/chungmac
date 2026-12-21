import test from 'node:test'
import assert from 'node:assert/strict'
import {summary,emptyBook,validate,points} from './site/records.js'
test('half-year boundaries, tied leaders, minimum, historic awards and invalid imports',()=>{
  const b=emptyBook()
  const [a,c]=[crypto.randomUUID(),crypto.randomUUID()]
  b.members=[a,c].map((id,i)=>({id,name:'선수'+i,active:!i,division:6}))
  const entries=[{id:a,w:2,l:2},{id:c,w:1,l:1}]
  b.events=['2026-06-30','2026-07-01','2026-12-31','2027-01-01'].map(day=>({day,entries,attendance:5,win:2}))
  validate(b)
  assert.equal(summary(b,2026,1).events.length,1)
  const r=summary(b,2026,2)
  assert.equal(r.attendance.length,2)
  assert.equal(r.best.length,2)
  assert.equal(r.rows[0].points,18)
  assert.equal(summary(b,2026,2,5).best[0].id,a)
  assert.equal(summary(b,2026,2,9).best.length,0)
  entries[0].w=0;entries[0].l=0
  assert.equal(points(b.events[0],entries[0]),5)
  assert.equal(summary(b,2026,2).best.length,1)
  b.events.push(b.events[0])
  assert.throws(()=>validate(b))
  b.events.pop()
  entries[1].w=-1
  assert.throws(()=>validate(b))
})

test('demo always starts with independent fixtures and no persisted edits',async()=>{
  const {demoStore}=await import('./site/demo.js')
  const demo=demoStore('2026-12-21')
  const b=validate(demo.read())
  assert.equal(b.events.length,10)
  assert.equal(b.members.length,12)
  assert.equal(demo.photos().length,6)
  for(const e of b.events)assert.equal(e.entries.reduce((sum,p)=>sum+p.w-p.l,0),0)
  b.members[0].name='가상 변경'
  demo.write(b)
  assert.notEqual(demoStore('2026-12-21').read().members[0].name,'가상 변경')
})
