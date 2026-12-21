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
