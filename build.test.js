import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,appendFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'

test('a changed script gets a new URL on both entry pages',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'chungmac-build-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  cpSync('site',join(cwd,'site'),{recursive:true})
  cpSync('build.js',join(cwd,'build.mjs'))
  symlinkSync(resolve('node_modules'),join(cwd,'node_modules'),'dir')
  function urls(){
    execFileSync(process.execPath,['build.mjs'],{cwd,env:{...process.env,
      SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture'}})
    return ['dist','dist/live'].map(dir=>readFileSync(join(cwd,dir,'index.html'),'utf8').match(/<script defer src="([^"]+)"/)[1])
  }
  const before=urls()
  appendFileSync(join(cwd,'site/app.js'),'\nwindow.testBuild = true\n')
  urls().forEach((url,i)=>assert.notEqual(url,before[i]))
})
