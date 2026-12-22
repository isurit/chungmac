import {annual2026,annualContent} from './site/annual.js'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const url=process.env.SUPABASE_URL||'',key=process.env.SUPABASE_PUBLISHABLE_KEY||''
if((url||key)&&(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||!/^sb_publishable_[\w-]+$/.test(key))) throw Error('Invalid public Supabase configuration')
if(process.env.GITHUB_ACTIONS==='true'&&!url)throw Error('Missing production configuration')
const yearData=JSON.parse(readFileSync('site/annual-2026.json','utf8'))
const annualTab=process.env.SHOW_ANNUAL_TAB==='false'?'':annualContent(yearData,true)
async function bundle(admin){
  const demo=!url
  const dir=admin?'dist/live':'dist'
  mkdirSync(dir,{recursive:true})
  let html=readFileSync('site/index.html','utf8')
  if(!demo)html=html.replace("connect-src 'none'",'connect-src '+url).replace('<body>','<body class="club"><noscript>자바스크립트를 켜 주세요.</noscript>')
  if(!demo&&!admin)html=html.replace('<title>',`<link rel="preconnect" href="${url}" crossorigin>\n<title>`)
  if(admin)html=html.replace('<title>청맥</title>','<title>청맥 운영</title>')
  cpSync('site/paddle.webp',dir+'/paddle.webp')
  cpSync('site/style.css',dir+'/style.css')
  await build({entryPoints:['site/app.js'],bundle:true,minify:true,outfile:dir+'/app.js',define:{CM_ANNUAL_HTML:JSON.stringify(annualTab),CM_ADMIN:JSON.stringify(admin),CM_DEMO:JSON.stringify(demo),CM_URL:JSON.stringify(demo?'':url),CM_KEY:JSON.stringify(demo?'':key)}})
  const version=createHash('sha256').update(readFileSync(dir+'/app.js')).digest('hex').slice(0,16)
  writeFileSync(dir+'/index.html',html.replace('src="app.js"',`src="app.js?v=${version}"`))
}
await bundle(false)
if(url)await bundle(true)

writeFileSync('dist/2026.html',annual2026(yearData,readFileSync('site/annual.css','utf8')))
