import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {annual2026} from './site/annual.js'

test('2026 final points already include December; preserve tied ranks',()=>{
  const data=JSON.parse(readFileSync('site/annual-2026.json','utf8'))
  assert.equal(data.awards.length,14)
  assert.equal(data.december.length,4)
  assert.equal(data.december.reduce((s,row)=>s+row[1],0),40)
  const page=annual2026(data,'')
  assert.match(page,/>340P</)
  assert.match(page,/>340,000원</)
  assert.match(page,/공동 3위/)
  assert.match(page,/공동 8위/)
  assert.match(page,/공동 10위/)
  assert.doesNotMatch(page,/null|undefined|380,000원/)
})
