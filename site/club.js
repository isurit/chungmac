import {latestReport} from './report.js'
import {demoStore,demoPin} from './demo.js'
import {duesList,duesFor,toggleDues,headToHead,retainedMatches,points,summary,validDay,validate} from './records.js'
import {openStore} from './storage.js'

export async function startClub({$,esc,notice,today,icons,table}){
  const panel=$('panel'),nav=$('nav')
  const demo=CM_DEMO
  const storage=CM_DEMO?demoStore(today):await openStore()
  let admin=!demo,login=false
  const auth=$('auth')
  const routes={home:'홈',schedule:'일정',members:'회원',records:'전적',stats:'통계'}
  const initial=location.hash==='#weekly'?'records':location.hash.slice(1)
  let book=await storage.read(),tab=Object.hasOwn(routes,initial)?routes[initial]:'홈',edit='',selected=today,year=today.slice(0,4),half=0,sort='points'
  if(demo){
    selected=book.events[0].day
    year=selected.slice(0,4)
  }
  let filter='전체',busy=false,dirty=false
  const button=(text,action,id='',cls='')=>`<button type="button" data-do="${action}" data-id="${id}" class="${cls}">${text}</button>`
  const primary=text=>`<button class="primary">${text}</button>`
  const options=(list,value)=>list.map(([id,label])=>`<option value="${id}" ${value==id?'selected':''}>${label}</option>`).join('')
  const number=(name,label,value,min=0)=>`<label>${label}<input name="${name}" type="number" inputmode="numeric" min="${min}" max="9999" required value="${value}"></label>`
  const fmt=day=>day.replaceAll('-','.')
  const pct=n=>n===null?'–':+(n*100).toFixed(1)+'%'
  const sorted=()=>[...book.members].sort((a,b)=>a.name.localeCompare(b.name,'ko'))
  const event=()=>book.events.find(e=>e.day===selected)
  const rules=()=>event()||book.rules
  const heading=(title,action='')=>`<div class="line"><h1>${title}</h1>${action}</div>`
  const empty=(title,body)=>`<div class="blank"><strong>${title}</strong><p>${body}</p></div>`
  const tools=()=>`<details><summary>배점과 통계 기준</summary>
    <form id="rules">${number('attendance','출석 1회당 점수',book.rules.attendance)}${number('win','1승당 점수',book.rules.win)}${number('min','최고 승률 최소 경기 수',book.rules.min,1)}
    ${primary('기준 저장')}</form><p>배점은 새 모임부터 적용합니다. 최소 경기 수는 모든 기간의 통계에 적용합니다.</p></details>`+(demo?'':`<details><summary>기록 백업 및 복원</summary><p>회원과 모임 기록, 배점을 포함합니다. 브라우저 데이터를 지우면 이 기기의 기록이 사라집니다.</p>
    ${button('백업 내려받기','backup')}<form id="restore"><label>백업 선택<input type="file" name="file" accept="application/json,.json" required></label>${primary('복원')}</form></details>`)
  function comparison(m){
    const pairs=sorted().filter(p=>p.id!==m.id).map(p=>({p,...headToHead(book.events,m.id,p.id)}))
      .filter(r=>admin||r.p.active||r.games.length)
      .sort((a,b)=>b.games.length-a.games.length)
    const pair=pairs.find(r=>r.p.id===opponent)||pairs[0]
    if(!pair)return empty('비교할 회원이 없습니다.','')
    const {p,games,wins,losses,rate}=pair
    const menu=options(pairs.map(r=>[r.p.id,esc(r.p.name)+' · '+r.games.length+'경기']),p.id)
    const title=`<div class="line"><h2>상대 전적</h2><select id="opponent" aria-label="상대 선택">${menu}</select></div>`
    if(!games.length)return title+empty('맞대결 기록이 없습니다.','상대가 기록된 경기만 집계합니다.')
    const totals=`<div class="versus">
      <div><b>${esc(m.name)}</b><strong>${wins}승</strong></div>
      <span>${games.length}경기</span>
      <div><b>${esc(p.name)}</b><strong>${losses}승</strong></div>
      <progress aria-label="${esc(m.name)} 승률" max="${games.length}" value="${wins}"></progress>
      <small>${esc(m.name)} 기준 · ${wins}승 ${losses}패 · 승률 ${pct(rate)}</small>
    </div>`
    return title+totals+table(['경기일','세트 스코어','결과'],games.map(g=>[
      fmt(g.day),g.for+' : '+g.against,`<b class="${g.won?'won':'lost'}">${g.won?'승':'패'}</b>`]))+
      '<p>두 선수의 대진이 기록된 경기만 집계합니다.</p>'
  }
  function historyFor(m){
    const records=book.events.filter(e=>e.entries.some(r=>r.id===m.id)).sort((a,b)=>b.day.localeCompare(a.day))
    if(!records.length)return '<p>저장한 출석 기록이 없습니다.</p>'
    return `<h2>참석 기록 · ${records.length}회</h2>`+table(['날짜','승','패','점수'],records.map(e=>{
      const row=e.entries.find(r=>r.id===m.id)
      return [button(fmt(e.day),'visit',e.day),row.w,row.l,points(e,row)]
    }))
  }
  const currentYear=Number(today.slice(0,4))
  let duesOpen=false,duesYear=currentYear
  const duesLabels={none:'미납',first:'상반기 납부',second:'하반기 납부',both:'분납 완료',annual:'연납 완료'}
  const duesFilters={unpaid:'미납 전체',first:'상반기 미납',second:'하반기 미납',none:'전액 미납',partial:'한 반기 납부',full:'완납',annual:'연납',all:'전체 회원'}
  const duesDetails={...duesLabels,first:'하반기 미납',second:'상반기 미납',none:'전액 미납'}
  function duesView(){
    return heading('회비 관리',button('회원 목록','members'))+
      `<div class="line dues-year">${button('이전 연도','duesYear','-1')}<b>${duesYear}년</b>${button('다음 연도','duesYear','1')}</div>
      <div class="line dues-summary"><select id="duesScope" aria-label="회원 범위"><option value="active">활동 회원</option><option value="all">휴면 포함</option></select>
      <div><b id="duesCounts"></b><small id="duesFull"></small></div></div>
      <div id="quickDues" role="group" aria-label="미납자 바로 보기">${['first','second','none'].map(key=>button(duesFilters[key]+'<b></b>','duesFilter',key)).join('')}</div>
      <div class="filters"><input id="duesSearch" type="search" placeholder="이름 검색" aria-label="이름 검색">
      <select id="duesStatus" aria-label="납부 상태">${options(Object.entries(duesFilters),'unpaid')}</select></div>
      <div class="line dues-result"><b id="duesResult" aria-live="polite"></b>${button('명단 복사','copyDues')}</div>
      <div id="duesFeedback" role="status"></div><div id="duesRows"></div>`
  }
  function currentDues(){
    const scope=book.members.filter(m=>m.active||$('duesScope').value==='all')
    return duesList(scope,duesYear,$('duesStatus').value,$('duesSearch').value)
  }
  function duesRows(){
    const {list,counts}=currentDues()
    const state=$('duesStatus').value
    $('duesCounts').textContent=`미납 ${counts.unpaid}명 · 완납 ${counts.full}명`
    $('duesFull').textContent=`총 ${counts.all}명 · 연납 ${counts.annual}명`
    for(const btn of $('quickDues').children){
      const key=btn.dataset.id
      btn.setAttribute('aria-pressed',String(state===key))
      btn.querySelector('b').textContent=counts[key]+'명'
    }
    $('duesResult').textContent=duesFilters[state]+' '+list.length+'명'
    panel.querySelector('[data-do=copyDues]').disabled=!list.length
    $('duesFeedback').textContent=''
    $('duesRows').innerHTML=list.map(r=>{
      const m=r.member
      const toggle=(period,label)=>`<button type="button" data-do="paid" data-period="${period}" data-id="${m.id}"
        aria-pressed="${r[period]}" aria-label="${esc(m.name)} ${label}">${r[period]?'✓ ':''}${label}</button>`
      return `<div class="row"><div class="line"><span><b>${esc(m.name)}</b> <small>${m.division}부 ${m.active?'':'· 휴면'}</small></span>
        <small class="${r.full?'settled':'unpaid'}">${duesDetails[r.state]}</small></div>
        <div class="dues-buttons">${toggle('first','상반기')}${toggle('second','하반기')}${toggle('annual','연납')}</div></div>`
    }).join('')||empty('조건에 맞는 회원이 없습니다.','이름이나 납부 상태를 확인하세요.')
  }
  function members(){
    const m=book.members.find(p=>p.id===edit)
    if(!admin)return heading('회원 명단',`<small>활동 회원 ${book.members.filter(m=>m.active).length}명</small>`)+
      '<input type="search" id="query" placeholder="이름 검색" aria-label="이름 검색"><div id="people"></div>'
    if(duesOpen)return duesView()
    if(edit)return heading(m?'회원 수정':'회원 추가',button('취소','cancel'))+`<form id="person">
      <label>회원 이름<input name="name" required maxlength="40" autocomplete="off" value="${esc(m?.name||'')}"></label>
      <label>부수<select name="division">${options(Array.from({length:11},(_,i)=>[i+1,(i+1)+'부']),m?.division||6)}</select></label>
      <label class="check"><input type="checkbox" name="active" ${m?.active===false?'':'checked'}>활동 중</label>
      ${primary(m?'수정 저장':'회원 등록')}</form>`+(m?historyFor(m)+button('회원 삭제','delete',m.id,'danger'):'')
    const active=book.members.filter(m=>m.active).length
    const counts={'전체':book.members.length,'활동':active,'휴면':book.members.length-active}
    const {counts:fees}=duesList(book.members.filter(m=>m.active),currentYear,'unpaid')
    return heading('회원 관리',button('＋ 회원 추가','edit','new','primary'))+
      `<button type="button" class="dues-link" data-do="dues"><b>${currentYear}년 회비 관리<small>활동 회원 기준</small></b><span>미납 ${fees.unpaid}명 보기 ›</span></button>
      <div class="filters"><input type="search" id="query" placeholder="이름 검색" aria-label="이름 검색">
      <select id="status" aria-label="회원 상태">${options(Object.entries(counts).map(([k,n])=>[k,k+' '+n+'명']),filter)}</select></div>
      <div id="people"></div>`+tools()
  }
  function people(){
    const query=$('query').value.trim().toLowerCase()
    const list=sorted().filter(m=>(admin||m.active)&&(filter==='전체'||m.active===(filter==='활동'))&&m.name.toLowerCase().includes(query))
    $('people').innerHTML=list.map(m=>`<div class="line row"><span><b>${esc(m.name)}</b> <small>${m.division}부 ${m.active?'':' · 휴면'}</small></span>${button('상세','profile',m.id)}${admin?button('수정','edit',m.id):''}</div>`).join('')||
      (book.members.length?empty('조건에 맞는 회원이 없습니다.','이름이나 회원 상태를 확인하세요.'):empty('첫 회원을 등록해 주세요.','등록한 회원은 모임 출석부에 자동으로 표시됩니다.'))
  }
  function byMeeting(){
    const entries=new Map((event()?.entries||[]).map(row=>[row.id,row]))
    const members=sorted().filter(m=>m.active||entries.has(m.id))
    const days=book.events.map(e=>e.day).sort().reverse()
    if(!admin){
      if(!days.length)return heading('모임 기록')+empty('모임 기록이 없습니다.','다음 기록을 기다려 주세요.')
      if(!event())selected=days[0]
      const session=event()
      const names=new Map(book.members.map(m=>[m.id,m.name]))
      const rows=[...session.entries].sort((a,b)=>b.w-a.w||a.l-b.l)
      return heading('모임별 전적',`<select id="history" aria-label="모임 선택">${options(days.map(d=>[d,fmt(d)]),selected)}</select>`)+
        `<p>${rows.length}명 출석 · 출석 ${session.attendance}점 · 1승 ${session.win}점</p>`+
        table(['회원','승','패','승률','점수'],rows.map(r=>[esc(names.get(r.id)),r.w,r.l,pct(r.w+r.l?r.w/(r.w+r.l):null),points(session,r)]))
    }
    const top=heading('출석·승패 입력')+`<div class="filters"><label>모임 날짜<input id="day" type="date" required value="${selected}"></label>
      <label>저장한 모임<select id="history">${options([['','날짜 선택'],...days.map(d=>[d,fmt(d)])],selected)}</select></label></div>`
    if(!members.length)return top+empty('활동 회원이 없습니다.','회원 메뉴에서 활동 회원을 등록하세요.')+button('회원 관리','tab','회원')
    return top+`<p>출석 ${rules().attendance}점 · 1승 ${rules().win}점</p><form id="weekly">
      <div class="sheet"><div class="scoreline legend"><span>참석 회원</span><span>승</span><span>패</span><span>점수</span></div>
      ${members.map(m=>{
        const rec=entries.get(m.id)
        return `<div class="scoreline" data-member="${m.id}"><label class="check"><input type="checkbox" ${rec?'checked':''}><span>${esc(m.name)}</span></label>${['w','l'].map((key,i)=>`<input type="number" name="${key}" aria-label="${esc(m.name)} ${i?'패':'승'}" min="0" max="9999" required inputmode="numeric" value="${rec?.[key]??0}" ${rec?'':'disabled'}>`).join('')}<output>–</output></div>`
      }).join('')}</div><div class="line savebar"><b id="total"></b>${primary('기록 저장')}</div></form>
      ${event()?button('이 모임 삭제','removeDay','','danger'):''}`
  }
  function totals(){
    const result=[]
    for(const line of panel.querySelectorAll('[data-member]')){
      const [check,w,l]=line.querySelectorAll('input')
      w.disabled=l.disabled=!check.checked
      const row={id:line.dataset.member,w:+w.value,l:+l.value}
      line.querySelector('output').value=check.checked?points(rules(),row):'–'
      if(check.checked)result.push(row)
    }
    $('total').textContent=result.length+'명 출석'
    return result
  }
  function stats(){
    const years=[...new Set([today.slice(0,4),...book.events.map(e=>e.day.slice(0,4))])].sort().reverse()
    if(!years.includes(year))year=years[0]
    const {rows,events,attendance,best}=summary(book,year,half)
    const top=heading('기간별 통계')+`<div class="filters"><select id="year" aria-label="연도">${options(years.map(y=>[y,y+'년']),year)}</select>
      <select id="half" aria-label="기간">${options([[0,'연간'],[1,'상반기'],[2,'하반기']],half)}</select></div>`
    if(!rows.length)return top+empty('이 기간에 기록한 모임이 없습니다.',admin?'전적의 모임별 메뉴에서 출석과 승패를 저장하세요.':'다른 기간을 선택해 주세요.')
    const names=list=>list.map(m=>esc(m.name)).join(', ')
    rows.sort((a,b)=>(b[sort]??-1)-(a[sort]??-1)||b.count-a.count||b.w-a.w)
    return top+`<div class="leaders"><div>참석왕 <strong>${names(attendance)}</strong>${attendance[0].count}회</div>
      <div>최고 승률 <strong>${names(best)||'해당 회원 없음'}</strong>${best.length?pct(best[0].rate):''}</div></div>
      <p>모임 ${events.length}회 · 최고 승률은 ${book.rules.min}경기 이상 참가한 회원 중 선정</p>
      <div class="line"><h2>회원별 기록</h2><select id="sort" aria-label="정렬">${options([['points','포인트순'],['count','출석순'],['rate','승률순'],['w','승수순']],sort)}</select></div>`+
      table(['회원','출석','승','패','승률','점수'],rows.map(r=>[esc(r.name),r.count,r.w,r.l,pct(r.rate),r.points]))
  }
  let recordMode=location.hash==='#weekly'?'meetings':'players',player=''
  function memberDetail(m){
    const totals={w:0,l:0,score:0,count:0}
    for(const meeting of book.events){
      const row=meeting.entries.find(r=>r.id===m.id)
      if(!row)continue
      totals.count++;totals.w+=row.w;totals.l+=row.l
      totals.score+=points(meeting,row)
    }
    const {w,l,score,count}=totals
    return heading(esc(m.name),button('회원 목록','profile'))+
      `<p>${m.division}부 · ${m.active?'활동 중':'휴면'} · ${count}회 참석</p>
      <div class="personal"><div>통산 전적<b>${w}승 ${l}패</b></div>
      <div>승률<b>${pct(w+l?w/(w+l):null)}</b></div>
      <div>누적 포인트<b>${score.toLocaleString('ko-KR')}P</b></div></div>
      <div class="actions">${button('상대 전적 보기','compare',m.id,'primary')}</div>`+historyFor(m)
  }
  function records(){
    const switcher=`<div class="record-switch" role="group" aria-label="전적 구분">
      <button data-do="recordMode" data-id="players" aria-pressed="${recordMode==='players'}">상대별</button>
      <button data-do="recordMode" data-id="meetings" aria-pressed="${recordMode==='meetings'}">모임별</button></div>`
    if(recordMode==='meetings')return switcher+byMeeting()
    const players=sorted().filter(m=>admin||m.active)
    const current=players.find(m=>m.id===player)||players[0]
    if(!current)return switcher+empty('등록된 회원이 없습니다.','')
    player=current.id
    return switcher+heading('전적',`<select id="player" aria-label="회원 선택">${options(players.map(m=>[m.id,esc(m.name)+' · '+m.division+'부']),player)}</select>`)+
      `<section id="comparison">${comparison(current)}</section>`
  }
  let profile='',opponent=''
  let planning=''
  function upcoming(){
    const plans=(book.plans||[]).filter(p=>p.day>=today&&!book.events.some(e=>e.day===p.day))
      .sort((a,b)=>a.day.localeCompare(b.day))
    const title=heading('모임 일정',admin?button('＋ 일정 추가','plan','new','primary'):'')
    if(!plans.length)return title+'<p>예정된 모임이 없습니다.</p>'
    return title+plans.map(p=>{
      const weekday='일월화수목금토'[new Date(p.day).getUTCDay()]
      return `<div class="row line plan"><span><b>${esc(p.title||'청맥 모임')}</b>
        <small>${fmt(p.day)} (${weekday}) ${p.time}</small></span>
        ${admin?button('수정','plan',p.day)+button('출석부','visit',p.day):''}</div>`
    }).join('')
  }
  function planForm(){
    const plan=book.plans?.find(p=>p.day===planning)
    return heading(plan?'일정 수정':'일정 추가',button('취소','plan'))+
      `<form id="plan"><label>모임 날짜<input type="date" name="day" min="${today}" value="${plan?.day||''}" required></label>
        <label>시작 시간 (선택)<input type="time" name="time" value="${plan?.time||''}"></label>
        <label>모임 이름 (선택)<input name="title" maxlength="40" placeholder="청맥 모임" value="${esc(plan?.title||'')}"></label>
        ${primary('일정 저장')}</form>`+(plan?button('일정 삭제','deletePlan',plan.day,'danger'):'')
  }
  function home(){
    const report=latestReport(book,today)
    if(!report)return heading('최근 모임')+empty('지난 모임 기록이 없습니다.','출석과 경기 결과를 저장하면 여기에 표시됩니다.')+button('모임 일정','tab','일정')
    const {day,rows,cumulative,complete,awards,issued}=report
    const [,m,d]=day.split('-').map(Number)
    const weekday='일월화수목금토'[new Date(day).getUTCDay()]
    const awardsList=awards.map(a=>`<div><dt>${a.title}</dt><dd><b>${a.names.map(esc).join(', ')}</b><small>${esc(a.note)}</small></dd></div>`).join('')
    const num=n=>n.toLocaleString('ko-KR')
    const diff=n=>n>0?'+'+n:n
    const podium=table(['순위','회원','승','패',...(complete?['득실']:[]),'획득 P'],
      rows.map(r=>[r.rank===1?'<span class="winner">1</span>':r.rank??'–',esc(r.name),r.w,r.l,...(complete?[diff(r.d)]:[]),num(r.gain)]))
    const ledger=table(['순위','회원','참석','이번 모임','누적 P'],
      cumulative.map(r=>[r.rank,esc(r.name),r.count+'회',r.gain?'+'+num(r.gain):'–',num(r.total)]))
    return `<article class="report">
      <h1>${m}월 ${d}일 (${weekday}) 모임</h1>
      <p>${rows.length}명 참석${complete?' · '+(rows.length*(rows.length-1)/2)+'경기':''} · 총 ${num(issued)}P 지급</p>
      <div class="jump">${button('순위표','jump','standings')}${button('전체 포인트','jump','balances')}${button('어워드','jump','awards')}</div>
      <section id="standings"><div class="line"><h2>순위표</h2></div>
        ${podium}
        <p>${complete?'승수가 같으면 맞대결 성적과 세트 득실 등을 반영합니다.':'승수가 많고 패수가 적은 순입니다. 승패가 같으면 공동 순위입니다.'}</p>
      </section>
      <section id="balances"><h2>전체 포인트 현황</h2>
        <p>첫 모임부터 ${fmt(day)}까지 · 회원 ${cumulative.length}명</p>${ledger}
      </section>
      <section id="awards"><h2>이벤트 어워드</h2>
        ${awardsList?'<dl>'+awardsList+'</dl>':'<p>전체 대진의 결과가 있어야 어워드를 선정할 수 있습니다.</p>'}
      </section>
      <div class="line">${button('모임 일정','tab','일정')}${button('맨 위로 ↑','jump','top')}</div>
    </article>`
  }
  function loginView(){
    return heading('관리자 모드')+`<form id="demo-login" autocomplete="off">
      <label>데모 비밀번호<input name="pin" type="password" autocomplete="off" inputmode="numeric" maxlength="4" required></label>
      ${primary('관리자 모드로 전환')}${button('취소','exitLogin')}</form>
      <p>시연용 화면입니다. 실제 비밀번호나 개인정보를 입력하지 마세요.</p>`
  }
  function render(){
    document.body.dataset.tab=tab
    document.body.classList.add('club')
    if(demo){
      auth.hidden=false
      auth.textContent=login?'취소':'관리자'
      auth.setAttribute('aria-pressed',String(admin))
      auth.title=admin?'관리자 모드 종료':'관리자 모드'
    }
    $('duesShortcut').hidden=!admin||duesOpen
    const tabs=['홈','일정','회원','전적','통계']
    nav.innerHTML=tabs.map(t=>button(`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><path d="${icons[t]}"/></svg>`+t,'tab',t)).join('')
    if(tabs.includes(tab))nav.children[tabs.indexOf(tab)].setAttribute('aria-current','page')
    const member=book.members.find(m=>m.id===profile&&(admin||m.active))
    panel.innerHTML=login?loginView():member?
      memberDetail(member):
      ({홈:home,일정:admin&&planning?planForm:upcoming,회원:members,전적:records,통계:stats})[tab]()
    if(admin&&$('duesRows'))duesRows()
    if($('people'))people()
    if($('weekly'))totals()
    dirty=false
  }
  function warn(){return !dirty||confirm('저장하지 않은 변경을 버리고 이동할까요?')}
  // Keep view state in this page only. Browser history never stores admin rights or form data.
  const session=crypto.randomUUID(),frames=[]
  let cursor=0,restoring=false,saved=false
  const savedNotice=()=>notice(demo?'데모에 반영했습니다.':'이 브라우저에 저장했습니다.')
  history.scrollRestoration='manual'
  const url=()=> '#'+Object.keys(routes).find(k=>routes[k]===tab)
  function snapshot(){
    const controls={}
    for(const id of ['query','duesSearch','duesScope','duesStatus']){
      if($(id))controls[id]=$(id).value
    }
    return {tab,profile,edit,login,planning,selected,year,half,sort,filter,recordMode,player,opponent,
      duesOpen,duesYear,controls,scroll:window.scrollY}
  }
  function remember(){frames[cursor]=snapshot()}
  function key(view){
    return [view.tab,view.profile,view.edit,view.login,view.planning,view.duesOpen,
      view.tab==='전적'?view.recordMode:''].join('|')
  }
  function reset(replace=false){
    if(!replace&&key(frames[cursor])!==key(snapshot())){
      cursor++
      frames.length=cursor
      history.pushState({session,cursor},'',url())
    }else history.replaceState({session,cursor},'',url())
    notice('')
    render()
    window.scrollTo(0,0)
    remember()
  }
  function restore(view){
    ;({tab,profile,edit,login,planning,selected,year,half,sort,filter,recordMode,player,opponent,duesOpen,duesYear}=view)
    if(!admin){edit='';planning='';duesOpen=false;filter='전체'}
    if(admin)login=false
    if(edit&&edit!=='new'&&!book.members.some(m=>m.id===edit))edit=''
    if(planning&&planning!=='new'&&!book.plans?.some(p=>p.day===planning))planning=''
    if(profile&&!book.members.some(m=>m.id===profile&&(admin||m.active)))profile=''
    notice('')
    render()
    for(const [id,value] of Object.entries(view.controls))if($(id))$(id).value=value
    if($('people'))people()
    if(admin&&$('duesRows'))duesRows()
    window.scrollTo(0,view.scroll)
    remember()
  }
  window.addEventListener('popstate',e=>{
    if(restoring){restoring=false;return}
    const target=e.state
    if(target?.session!==session||!frames[target.cursor]){
      if(!warn()){history.pushState({session,cursor},'',url());return}
      const route=location.hash.slice(1)
      tab=Object.hasOwn(routes,route)?routes[route]:'홈'
      profile=edit=planning='';login=duesOpen=false
      cursor=0;frames.length=0;reset(true);return
    }
    if(busy||!warn()){
      restoring=true
      history.go(cursor-target.cursor)
      return
    }
    if(!saved)remember()
    cursor=target.cursor
    restore(frames[cursor])
    if(saved){saved=false;savedNotice()}
  })
  function closeChild(){
    if(!warn())return
    dirty=false
    if(cursor>0){history.back();return}
    login=false;profile=edit=planning='';duesOpen=false
    reset(true)
  }
  async function save(change){
    const data=structuredClone(book)
    change(data)
    book=await storage.write(data,book.rev)
    const child=edit||planning
    edit='';planning='';dirty=false
    if(child&&cursor&&key(frames[cursor-1])===key(snapshot())){
      saved=true
      history.back()
      return
    }
    reset(true)
    savedNotice()
  }
  async function perform(fn){
    if(busy)return
    busy=true
    panel.inert=nav.inert=true
    try{await fn()}catch(e){
      notice(e.message==='conflict'?'다른 탭에서 먼저 저장했습니다. 새로고침 후 다시 입력하세요.':
        e.name==='QuotaExceededError'?'저장 공간이 부족합니다. 기록을 백업하고 공간을 확보하세요.':
        e.message==='invalid'||e.name==='SyntaxError'?'데이터 형식이 올바르지 않습니다. 입력값이나 백업을 확인하세요.':
        '처리하지 못했습니다. 입력값과 브라우저 저장 공간을 확인하세요.',true)
    }finally{busy=false;panel.inert=nav.inert=false}
  }
  async function handle(action,id,period){
    if(action==='jump'){
      if(id==='top')window.scrollTo(0,0)
      else $(id).scrollIntoView({block:'start'})
      return
    }
    if(demo&&['restore','upload','backup'].includes(action))return
    if(!admin&&!['profile','tab','visit','compare','recordMode','exitLogin'].includes(action))return
    if(action==='cancel'||action==='exitLogin'||(!id&&(action==='profile'||action==='plan'))){
      closeChild();return
    }
    if(action==='members'&&cursor&&frames[cursor-1].tab==='회원'&&!frames[cursor-1].edit&&!frames[cursor-1].profile){
      closeChild();return
    }
    if(action==='dues'||action==='members'){
      if(!warn())return
      tab='회원';profile='';edit='';planning=''
      duesOpen=action==='dues';duesYear=currentYear;reset();return
    }
    if(action==='duesFilter'&&duesOpen){
      $('duesStatus').value=$('duesStatus').value===id?'unpaid':id
      duesRows();return
    }
    if(action==='copyDues'&&duesOpen){
      const {list}=currentDues()
      const label=duesFilters[$('duesStatus').value]
      const text=[duesYear+'년 회비 · '+label+' '+list.length+'명',...list.map(r=>r.member.name+' · '+duesDetails[r.state])].join('\n')
      try{
        await navigator.clipboard.writeText(text)
        $('duesFeedback').textContent=list.length+'명의 명단을 복사했습니다.'
      }catch{
        $('duesFeedback').innerHTML='<label>명단을 길게 눌러 복사하세요.<textarea readonly rows="5">'+esc(text)+'</textarea></label>'
        $('duesFeedback').querySelector('textarea').select()
      }
      return
    }
    if(action==='duesYear'){
      const target=duesYear+Number(id)
      if(target<1000||target>9999)return
      duesYear=target
      document.querySelector('.dues-year b').textContent=duesYear+'년'
      $('duesFeedback').textContent=''
      duesRows();return
    }
    if(action==='paid'&&duesOpen){
      const data=structuredClone(book)
      const member=data.members.find(m=>m.id===id)
      if(period==='annual'&&duesFor(member,duesYear).annual&&!confirm(member.name+' 회원의 연납을 취소하고 두 반기를 모두 미납으로 바꿀까요?'))return
      const state=toggleDues(member,duesYear,period)
      book=await storage.write(data,book.rev)
      notice('');duesRows()
      $('duesFeedback').textContent=`${member.name} · ${duesYear}년 ${duesLabels[state]}`
      return
    }
    if(action==='profile'){profile=id;opponent='';reset();return}
    if(action==='plan'){
      if(!warn())return
      planning=id;reset();return
    }
    if(action==='deletePlan'){
      if(!confirm('이 일정을 삭제할까요?'))return
      await save(data=>{data.plans=data.plans.filter(p=>p.day!==id)})
      return
    }
    if(action==='compare'||action==='recordMode'){
      if(!warn())return
      if(action==='compare'){player=id;opponent=''}
      recordMode=action==='compare'?'players':id
      profile='';tab='전적';reset();return
    }
    if(action==='visit'){
      if(!warn())return
      profile='';planning='';selected=id;tab='전적';recordMode='meetings';edit='';reset()
    }else if(action==='tab'){
      if(!warn())return
      if(id==='전적')recordMode='players'
      if(id===tab&&(profile||edit||planning||duesOpen)&&cursor&&frames[cursor-1].tab===id){
        dirty=false;history.back();return
      }
      duesOpen=false;profile='';planning='';login=false;tab=id;edit='';reset()
    }else if(action==='edit'){
      if(!warn())return
      edit=id;reset()
      if(edit)$('person').elements.namedItem('name').focus()
    }else if(action==='delete'){
      const m=book.members.find(m=>m.id===id)
      if(book.events.some(e=>e.entries.some(r=>r.id===id))){
        if(confirm(m.name+' 회원의 연회비, 출석, 성적 기록도 모두 삭제됩니다. 혼자 출석한 모임도 삭제됩니다. 기록을 보존하려면 취소하고 활동 중을 해제하세요. 삭제할까요?')){
          await save(data=>{
            data.members=data.members.filter(p=>p.id!==id)
            for(const e of data.events){
              e.entries=e.entries.filter(r=>r.id!==id)
              if(e.matches)e.matches=retainedMatches(e,e.entries)
            }
            data.events=data.events.filter(e=>e.entries.length)
          })
        }
      }else if(confirm(m.name+' 회원과 연회비 기록을 삭제할까요?'))await save(data=>{data.members=data.members.filter(p=>p.id!==id)})
    }else if(action==='removeDay'){
      if(confirm(selected+' 모임의 출석, 성적과 포인트를 모두 삭제할까요?'))await save(data=>{data.events=data.events.filter(e=>e.day!==selected)})
    }else if(action==='backup'){
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([JSON.stringify(book)],{type:'application/json'}))
      link.download='청맥-'+today+'.json';link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),10000)
    }
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-do]')
    if(el&&!busy)remember()
    if(el)perform(()=>handle(el.dataset.do,el.dataset.id,el.dataset.period))
  })
  panel.addEventListener('input',e=>{
    if(admin&&e.target.id==='duesSearch')return duesRows()
    if(e.target.id==='query')return people()
    if(e.target.form&&!login)dirty=true
    if(e.target.form?.id==='weekly')totals()
  })
  panel.addEventListener('change',e=>{
    const {id,value}=e.target
    if(admin&&['duesScope','duesStatus'].includes(id))return duesRows()
    if(id==='player'){player=value;opponent='';render();return}
    if(id==='opponent'){
      opponent=value
      $('comparison').innerHTML=comparison(book.members.find(m=>m.id===player))
      $('opponent').focus({preventScroll:true})
      return
    }
    if(id==='status'){filter=value;people();return}
    if(id==='day'||id==='history'){
      if(!validDay(value)||!warn()){
        $('day').value=selected
        $('history').value=event()?selected:''
        return
      }
      selected=value
    }else if(id==='year')year=value
    else if(id==='half')half=+value
    else if(id==='sort')sort=value
    else return
    notice('');render()
  })
  panel.addEventListener('submit',e=>{
    e.preventDefault()
    const form=e.target,fields=new FormData(form),v=Object.fromEntries(fields)
    perform(async()=>{
      if(demo&&login&&form.id==='demo-login'){
        if(v.pin!==demoPin){
          form.reset()
          notice('데모 비밀번호가 맞지 않습니다.',true)
          return
        }
        admin=true;login=false;profile='';tab='회원';reset(true)
        return
      }
      if(!admin||demo&&['restore','upload'].includes(form.id))return
      if(form.id==='plan'){
        if(!validDay(v.day)||v.day<today)return notice('오늘 이후의 날짜를 선택하세요.',true)
        if(book.events.some(e=>e.day===v.day)||book.plans?.some(p=>p.day===v.day&&p.day!==planning)){
          return notice('이 날짜에는 이미 일정이나 출석 기록이 있습니다.',true)
        }
        await save(data=>{
          data.plans=(data.plans||[]).filter(p=>p.day!==planning)
          data.plans.push({day:v.day,time:v.time,title:v.title.trim()})
        })
      }else if(form.id==='person'){
        const name=v.name.trim()
        if(!name||book.members.some(m=>m.id!==edit&&m.name.toLowerCase()===name.toLowerCase()))return notice('이름을 입력하고 동명이인은 구분해 주세요.',true)
        const m={id:edit==='new'?crypto.randomUUID():edit,name,division:+v.division,active:!!v.active}
        filter='전체'
        await save(data=>{
          if(edit==='new')data.members.push(m)
          else data.members=data.members.map(p=>p.id===edit?{...p,...m}:p)
        })
      }else if(form.id==='weekly'){
        const entries=totals()
        if(!entries.length)return notice('참석한 회원을 한 명 이상 선택하세요.',true)
        const {attendance,win}=rules()
        const previous=event()
        const matches=previous?.matches?retainedMatches(previous,entries):[]
        if(previous?.matches&&matches.length<previous.matches.length&&!confirm('승패나 출석을 변경한 회원의 이날 상대 전적이 집계에서 빠집니다. 저장할까요?'))return
        await save(data=>{
          data.events=data.events.filter(e=>e.day!==selected)
          data.events.push({day:selected,attendance,win,entries,matches})
        })
      }else if(form.id==='rules'){
        await save(data=>{data.rules={attendance:+v.attendance,win:+v.win,min:+v.min}})
      }else if(form.id==='restore'){
        const data=validate(JSON.parse(await v.file.text()))
        if(confirm('현재 회원과 모임 기록을 백업의 회원 '+data.members.length+'명, 모임 '+data.events.length+'회로 교체할까요?')){
          await save(d=>{d.members=data.members;d.events=data.events;d.plans=data.plans||[];d.rules=data.rules})
        }
      }
    })
  })
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
  if(demo)auth.onclick=()=>{
    if(busy)return
    if(login){closeChild();return}
    if(!warn())return
    remember()
    const exiting=admin
    duesOpen=false;edit='';planning='';profile='';filter='전체'
    if(admin)admin=false
    else login=!login
    reset(exiting)
    if(login)$('demo-login').elements.namedItem('pin').focus()
  }
  else $('auth').insertAdjacentHTML('afterend','<small>이 브라우저에만 저장</small>')
  reset(true)
}
