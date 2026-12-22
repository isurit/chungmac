import test from 'node:test'
import assert from 'node:assert/strict'
import {emptyBook} from './site/records.js'
import {recentReport,fetchReport} from './site/public-report.js'

test('public snapshot expires after five minutes and must be valid',t=>{
  let value
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:()=>value}})
  t.after(()=>delete globalThis.sessionStorage)
  const report=emptyBook()
  value=JSON.stringify({saved:1000,report})
  assert.deepEqual(recentReport('test',300999),report)
  assert.equal(recentReport('test',301000),null)
  assert.equal(recentReport('test',999),null)
  value=JSON.stringify({saved:1000,report:{}})
  assert.equal(recentReport('test',1001),null)
  value='{'
  assert.equal(recentReport('test',1001),null)
})

test('only validated public responses replace the snapshot',async t=>{
  const report=emptyBook()
  let data=[report],saved
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{setItem:(_,v)=>saved=v}})
  t.after(()=>delete globalThis.sessionStorage)
  t.mock.method(globalThis,'fetch',async()=>Response.json(data))
  const read=()=>fetchReport('https://example.invalid','fixture','test')
  assert.deepEqual(await read(),report)
  assert.deepEqual(JSON.parse(saved).report,report)
  const before=saved
  data=[{}]
  await assert.rejects(read())
  assert.equal(saved,before)
})
