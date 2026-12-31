import {startClub} from './club.js'
import {recentReport,fetchReport} from './public-report.js'
import {liveStore} from './live.js'
const $=id=>document.getElementById(id)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date())
const table=(headers,rows)=>`<table><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table>`
function notice(text,error=false){
  $('notice').textContent=text
  $('notice').className=error?'error':''
}
const icons={
  홈:'M3 10 12 2.5 21 10v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z',
  회차:'M8 5H5v16h14V5h-3M8 3h8v4H8zM8 12h8M8 16h5',
  입출금:'M3 7h17l-4-4m4 14H3l4 4M3 17l4-4M20 7l-4 4',
  포인트:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM10 17V7h3a3 3 0 0 1 0 6h-3',
  회비:'M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h15V8M21 12h-5a2 2 0 0 0 0 4h5z',
  결산:'M6 3h12a2 2 0 0 1 2 2v16l-4-2-4 2-4-2-4 2V5a2 2 0 0 1 2-2ZM8 8h8M8 12h8M8 16h4',
  통계:'M4 20v-6h4v6zm6 0V9h4v11zm6 0V4h4v16z',
  일정:'M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M7 15h3',
  경기:'M2 5h20v14H2zM12 5v14M6 10h2v4H6m10-4h1v4',
  순위:'M8 20V4h8v16M2 20V10h6m8 3h6v7H2',
  전적:'M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5M12 14v5m-4 2h8m-6-2h4',
  회원:'M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 21a8 6 0 0 1 16 0',
  '회차 추가':'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0ZM8 12h8m-4-4v8'
}
async function launch(){
  let cloud=null
  if(CM_ADMIN){
    window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
    document.querySelector('header .home').onclick=()=>{if(!$('nav').children.length)location.replace('../')}
    cloud=await liveStore({$,notice})
  }else if(CM_URL){
    const auth=$('auth')
    auth.hidden=false
    auth.textContent='관리자'
    auth.setAttribute('aria-pressed','false')
    auth.onclick=()=>location.assign('live/'+location.hash)
    window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
    const key='chungmac:public:v1:'+CM_URL
    const cached=performance.getEntriesByType('navigation')[0]?.type==='reload'
      ?recentReport(key,Date.now()):null
    const status=document.createElement('small')
    status.setAttribute('role','status')
    status.textContent=cached?'최신 기록 확인 중':'기록 불러오는 중'
    auth.before(status)
    const show=report=>startClub({$,esc,notice,today,icons,table,cloud:{readOnly:true,read:()=>report}})
    const update=cached?await show(cached):null
    let fresh
    try{
      fresh=await fetchReport(CM_URL,CM_KEY,key)
    }catch(error){
      if(cached){
        status.textContent='이전 기록 표시 중'
        notice('최신 기록을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.',true)
        return
      }
      throw error
    }finally{
      if(fresh||!cached)status.remove()
    }
    if(!cached)return show(fresh)
    if(JSON.stringify(cached)!==JSON.stringify(fresh))update(fresh)
    return
  }
  if(CM_URL&&!cloud)return
  await startClub({$,esc,notice,today,icons,table,cloud})
}
launch().catch(()=>notice('저장소를 열지 못했습니다. 연결 상태를 확인하고 새로고침해 주세요.',true))
