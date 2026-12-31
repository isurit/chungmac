import test from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import {emptyBook} from './site/records.js'

test('only approved GitHub identity can read and update the live book',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.identities(user_id text,provider text,provider_id text);
    create function auth.uid() returns text language sql as $$select current_setting('cm.uid')$$;
    insert into auth.identities values ('owner','github','1'),('other','github','2'),('fake','email','1');`)
  await db.exec(readFileSync('club.sql','utf8'))
  await db.exec("insert into cm_private.owners values ('1'); set role anon")
  const read=()=>db.query('select data,rev from public.club_book')
  const write=()=>db.query("update public.club_book set rev=1 where rev=0 returning rev")
  await assert.rejects(read(),/permission denied/)
  await assert.rejects(write(),/permission denied/)
  for(const user of ['other','fake','owner']){
    await db.exec(`set role authenticated;set cm.uid='${user}'`)
    await assert.rejects(db.query("insert into cm_private.owners values ('2')"),/permission denied/)
    await assert.rejects(db.query('delete from public.club_book'),/permission denied/)
    if(user!=='owner'){
      assert.equal((await read()).rows.length,0)
      assert.equal((await write()).rows.length,0)
    }
  }
  assert.deepEqual((await read()).rows,[{data:(({rev,...data})=>data)(emptyBook()),rev:0}])
  assert.equal((await write()).rows.length,1)
  assert.equal((await write()).rows.length,0)
})

test('public projection excludes private fields, future results and writes',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  await db.exec(`create role anon;create role authenticated;create schema auth;
    create table auth.identities(user_id uuid,provider text,provider_id text);
    create function auth.uid() returns uuid language sql as $$select null::uuid$$;`)
  await db.exec(readFileSync('club.sql','utf8'))
  await db.exec(readFileSync('public-report.sql','utf8'))
  const {demoStore}=await import('./site/demo.js')
  const {validate}=await import('./site/records.js')
  const data=await demoStore('2024-06-30').read()
  data.events.push({...data.events[0],day:'9999-12-31'})
  for(const v of [data,data.rules,...data.members,...data.events,...data.plans,...data.events[0].entries,...data.events[0].matches])v.privateNote='secret'
  await db.exec(readFileSync('public-report.sql','utf8'))
  Object.assign(data.members[1],{gender:'여',womenDivision:6,phone:'010-0000-0000',division:12})
  data.members[2].division=0
  data.members[0].guest=true
  data.members[0].paidYears=[2019]
  const receiver=data.members[1]
  data.events[0].entries.find(r=>r.id===receiver.id).award=25
  data.pointLog=[{member:receiver.id,kind:'credit',amount:10,memo:'secret'},{member:receiver.id,kind:'purchase',amount:15,memo:'secret'}]
  data.cash=[{memo:'secret',amount:1234567}]
  await db.query('update public.club_book set data=$1',[JSON.stringify(data)])
  await db.exec('set role anon')
  const view=(await db.query('select * from public.club_report')).rows[0]
  validate(view)
  assert.equal(view.members[0].guest,true)
  assert.equal(view.members.find(m=>m.id===receiver.id).balance,20)
  assert.equal(view.members[0].balance,null)
  assert.equal(view.members[1].division,12)
  assert.equal(view.members[2].division,0)
  assert.doesNotMatch(JSON.stringify(view),/phone|gender|womenDivision|010-0000-0000/)
  assert.equal(view.members.length,data.members.length)
  assert.equal(view.events.length,data.events.length-1)
  assert.doesNotMatch(JSON.stringify(view),/secret|pointLog|purchase|cash|privateNote|paidYears|dues|9999-12/)
  assert.deepEqual(view.events[0].entries.map(e=>e.id),data.events[0].entries.map(e=>e.id))
  await assert.rejects(db.query('select * from public.club_book'),/permission denied/)
  await assert.rejects(db.query('delete from public.club_report'),/permission denied/)
})
