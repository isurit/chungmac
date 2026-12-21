import test from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import {ranking,games,saturday} from './site/league.js'

test('rotation, tiebreak and fourth Saturday',()=>{
  assert.equal(saturday('2026-12'),'2026-12-26')
  for(let n=2;n<=33;n++){
    const all=games({players:Array(n).fill({}),scores:{}})
    assert.equal(new Set(all.map(({a,b})=>[a,b].sort().join())).size,n*(n-1)/2)
  }
  assert.deepEqual(ranking({players:[{},{},{}],scores:{'0-1':[2,0],'1-2':[2,1],'0-2':[1,2]}}).map(p=>p.i),[0,2,1])
})

test('public access, staff, score validation, version conflict, lock and archive',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  await db.exec(`create role anon; create role authenticated; create schema auth;
  create table auth.users(id uuid primary key); create publication supabase_realtime;
  create function auth.uid() returns uuid language sql as $$select current_setting('cm.uid')::uuid$$;`)
  await db.exec(readFileSync('schema.sql','utf8'))
  const uid=i=>'00000000-0000-4000-8000-00000000000'+i
  await db.exec(`insert into auth.users values('${uid(1)}'),('${uid(2)}'),('${uid(3)}');
    insert into cm.staff values('${uid(1)}','admin'),('${uid(2)}','operator'); set role anon;`)
  const day='2026-12-26'
  const call=async(op,args={})=>(await db.query('select public.cm_manage($1,$2) as result',[op,JSON.stringify({day,...args})])).rows[0].result
  await db.query('select * from cm_rounds')
  await assert.rejects(call('list'),/permission denied/)
  await assert.rejects(db.query('select * from cm.members'),/permission denied/)
  const login=i=>db.exec(`set role authenticated; set cm.uid='${uid(i)}'`)
  await login(3)
  await assert.rejects(call('list'),/staff only/)
  await login(2)
  await assert.rejects(call('create',{target:2}),/admin only/)
  for(const name of ['A','B']) await call('member',{name,division:5})
  const ids=(await call('list')).members.map(m=>m.id)
  await login(1)
  await call('create',{target:2})
  await call('roster',{ids,rev:0})
  await assert.rejects(call('confirm',{rev:1}),/incomplete/)
  await login(2)
  const score={a:1,b:0,x:1,y:2,rev:1}
  await assert.rejects(call('score',{...score,x:2}),/invalid score/)
  await call('score',score)
  await assert.rejects(call('score',score),/conflict/)
  await assert.rejects(db.query('update cm_rounds set locked=true'),/permission denied/)
  await login(1)
  await call('confirm',{rev:2})
  await assert.rejects(call('score',{...score,rev:3}),/locked/)
  await call('reopen',{rev:3})
  await db.exec('reset role')
  assert.deepEqual((await db.query('select snapshot from cm.archive')).rows[0].snapshot.scores,{'0-1':[2,1]})
})
