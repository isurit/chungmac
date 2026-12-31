import test from 'node:test'
import assert from 'node:assert/strict'
import {emptyBook,validate,summary} from './site/records.js'
import {applyAwards,account} from './site/points.js'
import {latestReport} from './site/report.js'
import {withResult,draftFrom,settle} from './site/rounds.js'

const ids=[crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()]
const [a,b,g]=ids
const day='2027-01-03'
const book={...emptyBook(),members:ids.map((id,i)=>({id,name:'선수'+i,division:null,active:true,guest:id===g}))}
const draft={ids,day,target:2,attendance:0,win:0,scores:{[a+'/'+b]:[2,1],[a+'/'+g]:[0,2],[b+'/'+g]:[0,2]}}
const event=applyAwards(settle(draft),{win:5,loss:1},{[a]:2,[g]:5},new Set([g]))
const result=withResult(book,event)
test('per-round rates, bonus, guest exclusion and replacement on correction',()=>{
  validate(result)
  assert.deepEqual(event.entries.map(r=>r.award),[8,2,0])
  assert.equal(latestReport(result,day).issued,10)
  assert.equal(summary(result,2027,1).rows.find(r=>r.id===a).points,8)
  const edit=draftFrom(event)
  edit.scores[a+'/'+b]=[1,2]
  const corrected=withResult(result,applyAwards(settle(edit),edit.rates,edit.bonus,new Set([g])))
  assert.equal(account(corrected,a).balance,4)
  assert.equal(account(corrected,a).list.length,1)
  assert.equal(account(result,a).balance,8)
})
test('purchase changes only available points and corrections cannot overdraw',()=>{
  const purchase={id:crypto.randomUUID(),member:a,kind:'purchase',day,amount:7,memo:'탁구공'}
  const after=validate({...result,pointLog:[purchase]})
  assert.equal(account(after,a).balance,1)
  assert.equal(latestReport(after,day).issued,10)
  assert.equal(after.cash,undefined)
  assert.throws(()=>validate({...after,events:[]}),/overdrawn/)
  assert.throws(()=>validate({...after,pointLog:[{...purchase,day:'2027-01-02'}]}),/overdrawn/)
  assert.throws(()=>validate({...after,pointLog:[purchase,purchase]}),/invalid/)
  assert.throws(()=>validate({...after,pointLog:[{...purchase,amount:0}]}),/invalid/)
})
