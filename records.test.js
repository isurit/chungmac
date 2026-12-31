import test from 'node:test'
import assert from 'node:assert/strict'
import {newMemberNames,summary,emptyBook,validate,points} from './site/records.js'
test('half-year boundaries, tied leaders, minimum, paused points and invalid imports',()=>{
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
  assert.equal(r.rows[0].points,0)
  assert.equal(summary(b,2026,2,5).best[0].id,a)
  assert.equal(summary(b,2026,2,9).best.length,0)
  entries[0].w=0;entries[0].l=0
  assert.equal(points(b.events[0],entries[0]),0)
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
  for(const e of b.events)assert.equal(e.entries.reduce((sum,p)=>sum+p.w-p.l,0),0)
  b.members[0].name='가상 변경'
  demo.write(b)
  assert.notEqual(demoStore('2026-12-21').read().members[0].name,'가상 변경')
})

test('head-to-head results reverse by player and never infer matches from weekly totals',async()=>{
  const {headToHead,retainedMatches}=await import('./site/records.js')
  const {demoStore}=await import('./site/demo.js')
  const b=validate(demoStore('2026-12-21').read())
  for(const player of b.members){
    let wins=0,losses=0
    for(const opponent of b.members.filter(m=>m.id!==player.id)){
      const a=headToHead(b.events,player.id,opponent.id)
      const reverse=headToHead(b.events,opponent.id,player.id)
      assert.equal(a.wins,reverse.losses)
      assert.equal(a.losses,reverse.wins)
      assert.deepEqual(a.games.map(g=>g.for),reverse.games.map(g=>g.against))
      assert.equal(a.rate,a.games.length?a.wins/a.games.length:null)
      assert.deepEqual(a.games.map(g=>g.day),a.games.map(g=>g.day).sort().reverse())
      wins+=a.wins;losses+=a.losses
    }
    const rows=b.events.flatMap(e=>e.entries.filter(r=>r.id===player.id))
    assert.equal(wins,rows.reduce((sum,r)=>sum+r.w,0))
    assert.equal(losses,rows.reduce((sum,r)=>sum+r.l,0))
  }
  const e=b.events[0],{winner,loser}=e.matches[0]
  assert.equal(headToHead([{entries:e.entries}],winner,loser).games.length,0)
  assert.deepEqual(retainedMatches(e,e.entries),e.matches)
  const changed=e.entries.map(r=>r.id===winner?{...r,w:r.w+1}:r)
  assert.deepEqual(retainedMatches(e,changed),e.matches.filter(m=>m.winner!==winner&&m.loser!==winner))
  e.matches[0].loser=winner
  assert.throws(()=>validate(b))
})

test('plans start empty and support independent weekdays in the same month',()=>{
  const book=emptyBook()
  assert.deepEqual(book.plans,[])
  book.plans.push({day:'2030-01-02',title:'',time:''},{day:'2030-01-03',title:'친선전',time:'19:30'})
  validate(book)
  assert.equal(summary(book,2030,1).events.length,0)
  book.plans.push({...book.plans[0]})
  assert.throws(()=>validate(book))
  book.plans.pop()
  book.plans[0].time='25:00'
  assert.throws(()=>validate(book))
})

test('home shows latest past results, all members, zero points and verified awards',async()=>{
  const {latestReport}=await import('./site/report.js')
  const {demoStore}=await import('./site/demo.js')
  const b=demoStore('2026-12-21').read()
  assert.equal(latestReport(b,'2025-01-01'),null)
  b.events.reverse()
  const r=latestReport(b,'2026-12-21')
  assert.equal(r.day,'2026-12-19')
  assert.equal(r.rows.length,9)
  assert.equal(r.cumulative.length,12)
  assert.equal(r.issued,0)
  assert(r.cumulative.every(p=>p.total===0&&p.gain===0))
  assert.deepEqual(emptyBook().rules,{attendance:0,win:0,min:1})
  assert.equal(b.events.at(-1).attendance,10)
  assert.deepEqual(r.rows.map(p=>p.rank),[1,2,3,4,5,6,7,8,9])
  assert.deepEqual(r.awards.map(a=>a.title),['1위를 이겨라','완승왕','접전왕'])
  for(const player of r.cumulative){
    const history=b.events.flatMap(e=>e.entries.filter(x=>x.id===player.id).map(x=>points(e,x)))
    assert.equal(player.total,history.reduce((a,x)=>a+x,0))
  }
  assert.equal(latestReport(b,'2026-12-18').day,'2026-12-12')
  b.events.at(-1).matches=[]
  const partial=latestReport(b,'2026-12-21')
  assert.deepEqual(partial.awards,[])
  assert.deepEqual(partial.rows.slice(0,4).map(p=>p.rank),[1,1,1,4])
})

test('dues distinguish installments from annual payment and stay independent by year',async()=>{
  const {toggleDues,duesFor}=await import('./site/records.js')
  const {demoStore}=await import('./site/demo.js')
  const book=demoStore('2026-12-21').read()
  const m=book.members[0],other=book.members[1]
  const toggle=period=>toggleDues(m,2026,period)
  assert.equal(toggle('annual'),'none')
  assert.equal(toggle('first'),'first')
  assert.equal(toggle('second'),'both')
  assert.equal(duesFor(m,2026).annual,false)
  assert.equal(toggle('first'),'second')
  assert.equal(toggle('annual'),'annual')
  assert.deepEqual(duesFor(m,2026),{state:'annual',first:true,second:true,full:true,annual:true})
  assert.equal(toggle('second'),'first')
  assert.equal(duesFor(m,2025).state,'both')
  assert.equal(duesFor(other,2026).state,'annual')
  m.paidYears=[2024]
  assert.equal(duesFor(m,2024).full,true)
  assert.equal(toggleDues(m,2024,'first'),'second')
  validate(book)
  m.dues[2026]='invalid'
  assert.throws(()=>validate(book))
})

test('dues filters count each member once and prioritize fully unpaid members',async()=>{
  const {duesList}=await import('./site/records.js')
  const {demoStore}=await import('./site/demo.js')
  const members=demoStore('2026-12-21').read().members.filter(m=>m.active)
  const {counts,list}=duesList(members,2026,'unpaid')
  assert.deepEqual(counts,{all:11,unpaid:5,first:4,second:4,none:3,partial:2,full:6,annual:4})
  assert.equal(list.length,5)
  assert.deepEqual(list.map(r=>r.state==='none'),[true,true,true,false,false])
  assert.ok(duesList(members,2026,'first').list.every(r=>!r.first))
  assert.ok(duesList(members,2026,'second').list.every(r=>!r.second))
  assert.equal(duesList(members,2026,'unpaid',' 강하늘 ').list.length,0)
  assert.equal(duesList(members,2026,'annual',' 강하늘 ').list.length,1)
})

test('guest plays and retains history but is omitted from dues and member point totals',async()=>{
  const {duesList}=await import('./site/records.js')
  const {latestReport}=await import('./site/report.js')
  const b=emptyBook()
  const guest={id:crypto.randomUUID(),name:'초대 선수',active:true,guest:true,division:5,paidYears:[2025]}
  const member={id:crypto.randomUUID(),name:'선수',active:true,division:6}
  b.members=[guest,member]
  b.events=[{day:'2026-12-19',attendance:0,win:0,entries:[{id:guest.id,w:1,l:0},{id:member.id,w:0,l:1}],matches:[{winner:guest.id,loser:member.id,loserSets:0}]}]
  const report=latestReport(validate(b),'2026-12-22')
  assert.deepEqual(report.rows.map(r=>[r.id,r.rank,r.w,r.l]),[[member.id,1,0,1]])
  assert.equal(report.attendance,'2명 참석 (게스트 1명 포함)')
  assert.equal(report.matches,1)
  assert.equal(report.complete,true)
  assert.deepEqual(report.cumulative.map(r=>r.id),[member.id])
  assert.equal(duesList(b.members,2026,'unpaid').counts.all,1)
  guest.guest=false
  assert.equal(duesList(b.members,2025,'full').list[0].member.id,guest.id)
  guest.guest='false'
  assert.throws(()=>validate(b))
})
test('batch entry preserves existing names and accepts an unknown division',()=>{
  const b=emptyBook()
  b.members.push({id:crypto.randomUUID(),name:'기존',active:true,division:3})
  assert.deepEqual(newMemberNames(b.members,'기존, 신규, 신규\n추가'),['신규','추가'])
  b.members.push({id:crypto.randomUUID(),name:'신규',active:true,division:null})
  validate(b)
  assert.equal(b.members[0].division,3)
  for(const d of [-1,13,undefined,'']) {
    b.members[1].division=d
    assert.throws(()=>validate(b))
  }
})
test('private roster updates match by name and reject duplicate or unknown entries',async()=>{
  const {directoryChanges,phoneNumber}=await import('./site/directory.js')
  const b=emptyBook()
  b.members=['기존','선수'].map(name=>({name,id:crypto.randomUUID(),active:true,division:null}))
  const updates=directoryChanges(b.members,'기존 12(여10) 여 01000000000\n선수 선수 남 010-0000-0001')
  for(const m of b.members)Object.assign(m,updates.get(m.id))
  validate(b)
  assert.deepEqual(b.members.map(m=>m.division),[12,0])
  assert.equal(b.members[0].womenDivision,10)
  assert.equal(b.members[0].phone,'010-0000-0000')
  assert.throws(()=>phoneNumber('010-1234-123'))
  const row='기존 1 남 01000000000'
  for(const value of [row+'\n'+row,'누락 3 남 01000000000','기존 2(여3) 남 01000000000'])assert.throws(()=>directoryChanges(b.members,value))
})
