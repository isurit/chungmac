import {build} from 'esbuild'
import {cpSync,mkdirSync} from 'node:fs'
// Production integrations stay off until a separate release is requested.
const demo=true
const url=demo?'':process.env.SUPABASE_URL||'',key=demo?'':process.env.SUPABASE_PUBLISHABLE_KEY||''
if((url||key)&&(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||!/^sb_publishable_[\w-]+$/.test(key))) throw Error('Invalid public Supabase configuration')
mkdirSync('dist',{recursive:true})
for(const file of ['index.html','style.css']) cpSync('site/'+file,'dist/'+file)
await build({entryPoints:['site/app.js'],bundle:true,minify:true,outfile:'dist/app.js',define:{CM_DEMO:JSON.stringify(demo),CM_URL:JSON.stringify(url),CM_KEY:JSON.stringify(key)}})
