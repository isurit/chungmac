import test from 'node:test'
import assert from 'node:assert/strict'
import {balance} from './site/cash.js'
import {emptyBook,changeCash,duesFor,validate} from './site/records.js'

const entry=(kind,category,amount)=>({id:crypto.randomUUID(),day:'2026-12-31',kind,category,amount,memo:''})
test('manual opening is counted once and the next year inherits the net balance',()=>{
  const b=emptyBook()
  validate(b)
  const rows=[entry('opening','전년도 이월금',1000000),entry('income','찬조금',60000),entry('expense','식비',12500)]
  for(const r of rows)changeCash(b,r.id,r)
  const {opening,income,expense,total}=balance(b.cash,2026)
  assert.deepEqual([opening,income,expense,total],[1000000,60000,12500,1047500])
  assert.deepEqual(balance(b.cash,2027),{opening:total,total,income:0,expense:0,list:[]})
  for(const r of [entry('opening','전년도 이월금',1),entry('income','회비',-1),entry('expense','회비',100)]){
    assert.throws(()=>changeCash(structuredClone(b),r.id,r),/invalid/)
  }
})
test('payments link once, edits and removal preserve the other half',()=>{
  const b=emptyBook(),m={id:crypto.randomUUID(),division:1,name:'회원',active:true}
  b.members.push(m)
  const pay=period=>({...entry('income','회비',60000),member:m.id,period})
  const first=pay('first'),second=pay('second')
  changeCash(b,first.id,first)
  changeCash(b,second.id,second)
  assert.equal(duesFor(m,2026).state,'both')
  for(const p of ['first','annual'])assert.throws(()=>changeCash(structuredClone(b),'',pay(p)),/paid/)
  changeCash(b,first.id,{...first,amount:80000})
  changeCash(b,second.id,null)
  assert.equal(duesFor(m,2026).state,'first')
  changeCash(b,first.id,{...first,period:'annual'})
  assert.equal(duesFor(m,2026).state,'annual')
  changeCash(b,first.id,null)
  assert.equal(duesFor(m,2026).state,'none')
})
