import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {annual2026} from './site/annual.js'

test('2026 final points already include December; preserve tied ranks',()=>{
  const data=JSON.parse(readFileSync('site/annual-2026.json','utf8'))
  assert.deepEqual(Object.keys(data).sort(),['awards','december','members','officers'])
  const members=new Set(data.members.split(' '))
  assert.equal(members.size,32)
  assert.equal(new Set(data.awards.map(([name])=>name)).size,14)
  for(const [name,points] of data.december)assert(data.awards.some(([n,p])=>name===n&&p>=points))
  for(const [name] of data.awards)assert(members.has(name))
  for(const names of Object.values(data.officers))for(const name of names.split(' '))assert(members.has(name))
  assert.equal(data.awards.length,14)
  assert.equal(data.december.length,4)
  assert.equal(data.december.reduce((s,row)=>s+row[1],0),40)
  const page=annual2026(data,'')
  assert.match(page,/>340P</)
  assert.match(page,/>340,000원</)
  assert.match(page,/공동 3위/)
  assert.match(page,/공동 8위/)
  assert.match(page,/공동 10위/)
  assert.doesNotMatch(page,/null|undefined|380,000원|가입·재가입 이력|2026.01/)
})

test('annual sections have distinct controls instead of scroll jumps',async()=>{
  const {annualContent}=await import('./site/annual.js')
  const data=JSON.parse(readFileSync('site/annual-2026.json','utf8'))
  const html=annualContent(data,true)
  assert.doesNotMatch(html,/data-do="jump"/)
  for(const id of ['points','league','members','officers']){
    assert(html.includes(`data-do="annualPart" data-id="${id}" aria-controls="${id}"`))
    assert(html.includes(`<section id="${id}">`))
  }
})
