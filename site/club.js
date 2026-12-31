import {phoneNumber,directoryChanges} from './directory.js'
import {applyAwards,account,formatP,pointPanel,pointKinds} from './points.js'
import {cashView,categories,won} from './cash.js'
import {annualLabels} from './annual.js'
import {burst,emblem,place,symbol} from './court.js'
import {parseResults,importDraft,scorePreview} from './transfer.js'
import {announcement,draftFrom,fixtures,settle,withResult} from './rounds.js'
import {latestReport} from './report.js'
import {demoStore,demoPin} from './demo.js'
import {newMemberNames,changeCash,currentRates,duesList,duesFor,toggleDues,headToHead,retainedMatches,points,summary,validDay,validate} from './records.js'
import {openStore} from './storage.js'

export async function startClub({$,esc,notice,today,icons,table,cloud}){
  const panel=$('panel'),nav=$('nav')
  const demo=CM_DEMO
  const storage=cloud??(CM_DEMO?demoStore(today):await openStore())
  let admin=!demo&&!cloud?.readOnly,login=false
  const auth=$('auth')
  const publicRoutes={home:'홈',schedule:'일정',members:'회원',records:'전적',stats:'통계',...(CM_ANNUAL_HTML?{annual:'결산'}:{})}
  const routes={...publicRoutes,rounds:'회차',dues:'회비',cash:'입출금',points:'포인트'}
  const visibleTabs=()=>Object.values(admin?routes:publicRoutes)
  const resolveTab=route=>{
    const main=route.split('/')[0]
    return Object.hasOwn(admin?routes:publicRoutes,main)?routes[main]:'홈'
  }
  function annualSelection(route){
    const part=route.split('/')[1]
    return Object.hasOwn(annualLabels,part)?part:'points'
  }
  const initial=location.hash.slice(1)
  let annualPart=annualSelection(initial)
  let book=await storage.read(),tab=resolveTab(initial),edit='',selected=today,year=today.slice(0,4),half=0,sort='points'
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
  const heading=(title,action='')=>`<div class="line"><h1>${!admin&&icons[tab]?symbol(icons[tab]):''}${title}</h1>${action}</div>`
  const empty=(title,body)=>`<div class="blank"><strong>${title}</strong><p>${body}</p></div>`
  const tools=()=>`<details><summary>배점과 통계 기준</summary>
    <form id="rules">${number('min','최고 승률 최소 경기 수',book.rules.min,1)}
    ${primary('기준 저장')}</form><p>승패 배점은 월례회 정산 화면에서 회차마다 정합니다. 최소 경기 수는 모든 기간의 통계에 적용합니다.</p></details>`+(demo?'':`<details><summary>기록 백업 및 복원</summary><p>회원, 회차, 포인트와 입출금 기록을 포함합니다. 브라우저 데이터를 지우면 이 기기의 기록이 사라집니다.</p>
    ${button('백업 내려받기','backup')}<form id="restore"><label>백업 선택<input type="file" name="file" accept="application/json,.json" required></label>${primary('복원')}</form></details>`)
  const kind=m=>m?.guest?'게스트':m?.active===false?'휴면':'활동'
  const divisionLabel=m=>m.division===null?'부수 없음':m.division===0?'선수':m.division+'부'
  const divisions=Array.from({length:12},(_,i)=>[i+1,(i+1)+'부'])
  function contacts(m){
    if(!admin)return ''
    const fields=[m.gender,m.womenDivision?'여'+m.womenDivision+'부':'',m.phone?`<a href="tel:${esc(m.phone)}">${esc(m.phone)}</a>`:''].filter(Boolean)
    return fields.length?`<small class="member-contact">${fields.join(' · ')}</small>`:''
  }
  const playerName=m=>esc(m.name)+(m.guest?' · 게스트':'')
  const scoreName=m=>esc(m.name)+(m.guest?'<small class="guest-label">게스트</small>':'')
  function comparison(m){
    const pairs=sorted().filter(p=>p.id!==m.id).map(p=>({p,...headToHead(book.events,m.id,p.id)}))
      .filter(r=>admin||r.p.active||r.games.length)
      .sort((a,b)=>b.games.length-a.games.length)
    const pair=pairs.find(r=>r.p.id===opponent)||pairs[0]
    if(!pair)return empty('비교할 회원이 없습니다.','')
    const {p,games,wins,losses,rate}=pair
    const menu=options(pairs.map(r=>[r.p.id,playerName(r.p)+' · '+r.games.length+'경기']),p.id)
    const title=`<div class="line"><h2>${admin?'상대 전적':'상대 선수'}</h2><select id="opponent" aria-label="상대 선택">${menu}</select></div>`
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
      (admin?'<p>두 선수의 대진이 기록된 경기만 집계합니다.</p>':'')
  }
  function historyFor(m){
    const records=book.events.filter(e=>e.entries.some(r=>r.id===m.id)).sort((a,b)=>b.day.localeCompare(a.day))
    if(!records.length)return '<p>저장한 출석 기록이 없습니다.</p>'
    return `<h2>참석 기록 · ${records.length}회</h2>`+table(['날짜','승','패','포인트'],records.map(e=>{
      const row=e.entries.find(r=>r.id===m.id)
      return [admin?button(fmt(e.day),'visit',e.day):fmt(e.day),row.w,row.l,points(e,row)]
    }))
  }
  const currentYear=Number(today.slice(0,4))
  let duesYear=currentYear,cashYear=currentYear,cashEditor=''
  let pointPerson='',pointEdit=''
  const hasPoints=id=>account(book,id).list.length>0
  const available=m=>admin||demo?account(book,m.id).balance:m.balance
  function balanceLabel(m){
    const value=available(m)
    return Number.isSafeInteger(value)?formatP(value):'–'
  }
  function pointsView(){
    return heading('포인트 관리')+pointPanel({book,person:pointPerson,editing:pointEdit,esc,today,button})
  }
  const cashRows=()=>book.cash||[]
  const linkedCash=id=>cashRows().some(r=>r.member===id)
  const duesLabels={none:'미납',first:'상반기 납부',second:'하반기 납부',both:'분납 완료',annual:'연납 완료'}
  const duesFilters={unpaid:'미납 전체',first:'상반기 미납',second:'하반기 미납',none:'전액 미납',partial:'한 반기 납부',full:'완납',annual:'연납',all:'전체 회원'}
  const duesDetails={...duesLabels,first:'하반기 미납',second:'상반기 미납',none:'전액 미납'}
  function yearBar(y,action){
    return `<div class="line dues-year">${button('이전 연도',action,'-1')}<b>${y}년</b>${button('다음 연도',action,'1')}</div>`
  }
  function bankView(){
    return heading('입출금 장부')+yearBar(cashYear,'cashYear')+
      cashView({rows:cashRows(),year:cashYear,today,editor:cashEditor,members:sorted(),esc,button,options})
  }
  function duesView(){
    const top=heading('회비 관리',button('입출금 장부','tab','입출금'))+yearBar(duesYear,'duesYear')
    return top+`<div class="line dues-summary"><select id="duesScope" aria-label="회원 범위"><option value="active">활동 회원</option><option value="all">휴면 포함</option></select>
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
      return `<div class="row"><div class="line"><span><b>${esc(m.name)}</b> <small>${divisionLabel(m)} ${m.active?'':'· 휴면'}</small></span>
        <small class="${r.full?'settled':'unpaid'}">${duesDetails[r.state]}</small></div>
        <div class="dues-buttons">${toggle('first','상반기')}${toggle('second','하반기')}${toggle('annual','연납')}</div></div>`
    }).join('')||empty('조건에 맞는 회원이 없습니다.','이름이나 납부 상태를 확인하세요.')
  }
  function members(){
    const m=book.members.find(p=>p.id===edit)
    const counts={'전체':book.members.length,'활동':0,'휴면':0,'게스트':0}
    for(const member of book.members)counts[kind(member)]++
    if(!admin)return heading('회원 명단',`<small>활동 회원 ${counts.활동}명${counts.게스트?' · 게스트 '+counts.게스트+'명':''}</small>`)+
      '<input type="search" id="query" placeholder="이름 검색" aria-label="이름 검색"><div id="people"></div>'
    if(edit)return heading(m?'회원 수정':'회원 추가',button('취소','cancel'))+`<form id="person">
      <label>회원 이름<input name="name" required maxlength="40" autocomplete="off" value="${esc(m?.name||'')}"></label>
      <label>부수<select name="division"><option value="">없음</option>${options([[0,'선수'],...divisions],m?.division??-1)}</select></label>
      <fieldset class="member-private"><legend>관리자 전용</legend>
        <label>성별<select name="gender">${options([['','미등록'],['남','남'],['여','여']],m?.gender||'')}</select></label>
        <label>여자부 부수<select name="womenDivision"><option value="">없음</option>${options(divisions,m?.womenDivision??-1)}</select></label>
        <label>전화번호<input type="tel" autocomplete="off" name="phone" maxlength="15" value="${esc(m?.phone||'')}"></label>
      </fieldset>
      <label>분류<select name="kind">${options([['활동','활동 회원'],['휴면','휴면 회원'],['게스트','게스트 (초대 선수)']],kind(m))}</select></label>
      ${primary(m?'수정 저장':'회원 등록')}</form>`+(m?historyFor(m)+button('회원 삭제','delete',m.id,'danger'):'')
    const {counts:fees}=duesList(book.members.filter(m=>m.active),currentYear,'unpaid')
    return heading('회원 관리',button('＋ 회원 추가','edit','new','primary'))+
      `<button type="button" class="dues-link" data-do="tab" data-id="회비"><b>${currentYear}년 회비 관리<small>활동 회원 기준</small></b><span>미납 ${fees.unpaid}명 보기 ›</span></button>
      <div class="filters"><input type="search" id="query" placeholder="이름 검색" aria-label="이름 검색">
      <select id="status" aria-label="회원 상태">${options(Object.entries(counts).map(([k,n])=>[k,k+' '+n+'명']),filter)}</select></div>
      <details><summary>회원 일괄 등록</summary><form id="batchMembers">
        <label>회원 이름<textarea name="names" rows="5" required placeholder="쉼표 또는 줄바꿈으로 구분하세요."></textarea></label>
        <small>이미 등록한 이름은 건너뜁니다. 새 회원은 활동 회원으로 등록하고 부수는 없음으로 둡니다.</small>
        ${primary('새 회원 등록')}</form></details>
      <details><summary>기존 회원 정보 일괄 수정</summary><form id="directory" autocomplete="off">
        <label>이름 · 부수 · 성별 · 전화번호<textarea rows="5" name="rows" required spellcheck="false" autocorrect="off" autocomplete="off"></textarea></label>
        <small>한 줄에 한 명씩 공백으로 구분하세요. 부수는 숫자, 9(여6) 또는 선수로 입력하세요. 이름이 정확히 일치하는 회원만 수정합니다.</small>
        ${primary('회원 정보 반영')}</form></details>
      <div id="people"></div>`+tools()
  }
  function people(){
    const query=$('query').value.trim().toLowerCase()
    const list=sorted().filter(m=>(admin||m.active)&&(filter==='전체'||kind(m)===filter)&&m.name.toLowerCase().includes(query))
    $('people').innerHTML=list.map(m=>!admin?
      button(`<span><b>${esc(m.name)}</b> <small>${divisionLabel(m)}${m.guest?' · 게스트':''}</small></span><span>${m.guest?'기록 보기':'잔액 '+balanceLabel(m)} <span aria-hidden="true">›</span></span>`,'profile',m.id,'member-link'):
      `<div class="line row"><span><b>${esc(m.name)}</b> <small>${divisionLabel(m)}${kind(m)==='활동'?'':' · '+kind(m)}</small>${contacts(m)}</span>${button('상세','profile',m.id)}${button('수정','edit',m.id)}</div>`).join('')||
      (book.members.length?empty('조건에 맞는 회원이 없습니다.','이름이나 회원 상태를 확인하세요.'):empty('첫 회원을 등록해 주세요.','등록한 회원은 모임 출석부에 자동으로 표시됩니다.'))
  }
  // A draft lives in this demo session. Only published events feed the member views.
  const drafts=new Map()
  const published=day=>book.events.find(e=>e.day===day)
  const gameLabel=n=>(2*n-1)+'판 '+n+'선승'
  const gameCount=n=>n*(n-1)/2
  function importView(){
    return heading('점수 붙여넣기',button('취소','cancel'))+
      `<p>Stringify에서 복사한 점수를 붙여넣으세요. 미입력 칸은 기존 점수를 유지합니다.</p>
      <form id="transfer"><label>회차 날짜<input id="transferDay" type="date" value="${selected}" required></label>
      <textarea id="transferText" aria-label="경기 결과" placeholder="1: 2 0&#10;2: 1 2&#10;3: 2 0" required maxlength="20000" spellcheck="false" autocomplete="off"></textarea>
      <div id="mapping" class="score-board" aria-live="polite"></div><div class="savebar"><button class="primary" disabled>한 번에 입력</button></div></form>`
  }
  function transferBase(day){
    return drafts.get(day)||(published(day)?draftFrom(published(day)):null)
  }
  function transferData(){
    const data=parseResults($('transferText').value.trim(),$('transferDay').value)
    const base=transferBase(data.day)
    if(base?.ids.length&&base.target!==data.target)return {data,warning:'이 회차는 '+gameLabel(base.target)+'입니다. 점수표와 날짜를 확인하세요.'}
    if(base?.ids.length&&base.ids.length!==data.count)return {data,warning:'이 회차는 '+base.ids.length+'명, 점수표는 '+data.count+'명입니다. 날짜나 참석자를 확인하세요.'}
    return {data,base}
  }
  function scoreTable(grid,target,changed,labels){
    const numbers=grid.map((_,i)=>i+1)
    const rows=grid.map((row,i)=>{
      const cells=row.map((value,j)=>{
        if(i===j)return '<td class="self" aria-label="본인"></td>'
        const style=[value===target?'won':'',changed(i,j)?'different':''].join(' ')
        return `<td><button type="button" data-cell="${i}-${j}" class="${style}" aria-label="${i+1}번 대 ${j+1}번, ${value===null?'미입력':value+'세트'}">${value??'–'}</button></td>`
      }).join('')
      return `<tr><th scope="row">${labels?.[i]??i+1}</th>${cells}</tr>`
    }).join('')
    return `<div class="score-scroll"><table aria-label="${labels?'결과 입력 점수표':'붙여넣은 점수표'}" >
        <thead><tr><th scope="col">번호</th>${numbers.map(n=>`<th scope="col">${n}</th>`).join('')}</tr></thead>
        <tbody>${rows}</tbody></table></div>`
  }
  function bindScores(area,onPick){
    const table=area.querySelector("table")
    table.onclick=e=>{
      const cell=e.target.closest('[data-cell]')
      if(!cell)return
      const [i,j]=cell.dataset.cell.split('-').map(Number)
      table.querySelectorAll('.picked').forEach(el=>el.classList.remove('picked'))
      for(const [r,c] of [[i+1,j+1],[j+1,i+1],[i+1,0],[0,j+1]])table.rows[r].cells[c].classList.add('picked')
      onPick(i,j)
    }
  }
  function previewTransfer(){
    const submit=$('transfer').querySelector('.savebar button')
    submit.disabled=true
    const area=$('mapping')
    area.replaceChildren()
    if(!$('transferText').value.trim())return
    let parsed
    try{parsed=transferData()}catch(error){area.textContent=error.message;return}
    const {data,base,warning}=parsed
    const {day,target,count,scores}=data
    const members=new Map([...book.members,...(base?.guests||[])].map(m=>[m.id,m.name]))
    const {grid,wins,losses,previous,changed}=scorePreview(data,base)
    const name=i=>members.get(base?.ids[i])||''
    const changes=scores.filter(([a,b])=>changed(a-1,b-1)).length
    area.innerHTML=`<div class="line"><strong>점수표</strong><small>${count}명 · ${scores.length}/${gameCount(count)}경기</small></div>
      <p>${fmt(day)} · ${gameLabel(target)}</p>
      ${warning?'<p class="changed-note">'+esc(warning)+'</p>':''}
      ${scoreTable(grid,target,changed)}
      <p id="scorePair" role="status">칸을 누르면 두 선수의 점수를 함께 볼 수 있습니다.</p>
      ${changes?`<p class="changed-note">기존 점수와 다른 ${changes}경기에 주황색 밑줄을 표시했습니다.</p>`:''}
      <details><summary>선수별 승패${base?.ids.length?' · 참석 순서':''}</summary>
      <p>${warning?'붙여넣은 점수만 집계했습니다.':base?.ids.length?'기존 참석 순서대로 입력합니다.':'명단이 없어 번호로 임시 선수를 만듭니다.'}</p>
      ${wins.map((w,i)=>`<div class="line row"><b>${i+1}번 ${esc(name(i))}</b><span>${w}승 ${losses[i]}패</span></div>`).join('')}</details>`
    bindScores(area,(i,j)=>{
      const pair=grid[i][j]===null?'미입력':grid[i][j]+' : '+grid[j][i]
      const old=previous(i,j)
      const note=old&&(changed(i,j)||grid[i][j]===null)?' · 기존 '+old.join(' : ')+(grid[i][j]===null?' 유지':''):''
      $('scorePair').textContent=`${i+1}번 ${name(i)}  ${pair}  ${j+1}번 ${name(j)}${note}`
    })
    submit.disabled=!!warning
  }
  function applyTransfer(){
    const {data,base,warning}=transferData()
    if(warning)return notice(warning,true)
    const guests=base?.ids.length?base.guests||[]:Array.from({length:data.count},(_,i)=>({
      id:crypto.randomUUID(),name:data.day.replaceAll('-','').slice(2)+' · '+(i+1)+'번',active:false,division:6
    }))
    const ids=base?.ids.length?base.ids:guests.map(m=>m.id)
    const {draft,changes}=importDraft(data,ids,base,currentRates)
    if(changes&&!confirm('점수가 다른 '+changes+'경기를 복사한 결과로 바꿀까요?'))return
    drafts.set(data.day,{...draft,guests,rates:base?.rates,bonus:base?.bonus})
    goRound('games',data.day,true)
    notice(data.scores.length+'경기를 입력했습니다.')
  }
  function includeGuests(draft){
    return {...book,members:book.members.concat((draft.guests||[]).filter(m=>draft.ids.includes(m.id)))}
  }
  function roundList(){
    const active=[...drafts.values()].sort((a,b)=>b.day.localeCompare(a.day))
    const history=[...book.events].sort((a,b)=>b.day.localeCompare(a.day))
    const row=(day,note,action,label)=>`<div class="line row"><span><b>${fmt(day)}</b><small>${note}</small></span>${button(label,action,day)}</div>`
    return heading('회차 관리',button('＋ 회차 생성','roundNew','','primary'))+
      button('점수 붙여넣기','roundImport',today)+
      '<h2>진행 중</h2>'+(active.length?active.map(d=>{
        const count=fixtures(d).filter(g=>g.score).length
        return row(d.day,(published(d.day)?'수정 중 · ':'')+d.ids.length+'명 · '+count+'/'+gameCount(d.ids.length)+'경기','visit','이어하기')
      }).join(''):'<p>진행 중인 회차가 없습니다.</p>')+
      '<h2>게시한 회차</h2>'+history.map(e=>row(e.day,e.entries.length+'명 · '+gameLabel(e.target??2),'roundPublished','결과 보기')).join('')
  }
  function roundView(){
    if(planning==='import')return importView()
    if(planning==='new')return heading('회차 생성',button('취소','cancel'))+`<form id="newRound">
      <label>회차 날짜<input type="date" name="day" required value="${selected}"></label>
      <label>경기 방식<select name="target">${options([2,3].map(n=>[n,gameLabel(n)]),2)}</select></label>
      <p>참석자끼리 한 번씩 경기합니다.<br>정산할 때 승패 배점과 추가 포인트를 입력하세요.</p>
      ${primary('참석자 지정')}</form>`
    const d=drafts.get(selected),old=published(selected)
    if(!planning||(!d&&!old))return roundList()
    if(planning==='published')return old?resultView(book,old,true):roundList()
    if(!d)return roundList()
    const members=sorted().filter(m=>m.active||d.ids.includes(m.id)).concat(d.guests||[])
    const names=new Map(members.map(m=>[m.id,esc(m.name)]))
    d.guests?.forEach((m,i)=>names.set(m.id,'선수 '+(i+1)))
    const n=d.ids.length
    const top=title=>heading(title,button('회차 목록','roundList'))+`<p>${fmt(selected)} · ${gameLabel(d.target)}</p>`
    if(planning==='roster'||n<2){
      return top('참석자 지정')+`<div class="line"><b id="rosterCount">${n}명 · ${gameCount(n)}경기</b>${button(n===members.length?'전체 해제':'전체 선택','roundAll')}</div>
        <p>선택한 순서대로 대진표 번호가 매겨집니다.</p>
        <div class="roster">${members.map(m=>`<label class="check"><input type="checkbox" value="${m.id}" ${d.ids.includes(m.id)?'checked':''}><span>${esc(m.name)} <small>${divisionLabel(m)}${m.guest?' · 게스트':''}</small></span><b class="roster-number">${d.ids.indexOf(m.id)+1||''}</b></label>`).join('')}</div>
        <div class="actions">${button('대진표 생성','roundGames','','primary')}${button('초안 삭제','roundDiscard','','danger')}</div>`
    }
    const list=fixtures(d),count=list.filter(g=>g.score).length
    if(planning==='preview'&&count===list.length){
      const e=scored(d)
      return resultView(withResult(includeGuests(d),e),e,false)
    }
    const grid=d.ids.map(a=>d.ids.map(b=>d.scores[a+'/'+b]?.[0]??null))
    const labels=d.ids.map((id,i)=>d.guests?.some(m=>m.id===id)?i+1:(i+1)+' '+names.get(id))
    return top('결과 입력')+`<div class="line">${button('참석자 변경','roundRoster')}<b id="progress">${count} / ${list.length}경기</b></div>
      <div class="actions">${button('점수 붙여넣기','roundImport')}</div>
      <progress id="completion" value="${count}" max="${list.length}"></progress>
      <div id="gameBoard" class="score-board">
        ${scoreTable(grid,d.target,()=>false,labels)}
        <div id="gameEditor">칸을 눌러 점수를 입력하거나 수정하세요.</div>
      </div>
      <div class="savebar line"><b id="remaining"></b>${button('정산하기','roundPreview','','primary')}</div>`
  }
  function scored(d){
    const excluded=new Set([...book.members.filter(m=>m.guest),...(d.guests||[])].map(m=>m.id))
    return applyAwards(settle(d),d.rates||{win:0,loss:0},d.bonus||{},excluded)
  }
  function awardInputs(e,rows){
    return `<section class="cash-box" id="awardInputs">
      <h2>이번 회차 배점</h2>
      <div class="cash-actions">${number('win','1승당 P',e.rates.win)}${number('loss','1패당 P',e.rates.loss)}</div>
      <p>승패에 따라 자동 계산합니다. 추가로 지급할 점수만 오른쪽에 입력하세요. 게스트는 적립에서 제외합니다.</p>
      ${rows.filter(r=>!r.guest&&!drafts.get(selected).guests?.some(g=>g.id===r.id)).map(r=>{
        const entry=e.entries.find(x=>x.id===r.id)
        return `<label class="point-entry point-log"><span>${esc(r.name)} · ${r.w}승 ${r.l}패<small id="auto-${r.id}">기본 ${r.gain-entry.extra}P · 합계 ${r.gain}P</small></span>
          <input type="number" min="0" max="99999999" inputmode="numeric" required name="${r.id}" aria-label="${esc(r.name)} 추가 포인트" value="${entry.extra}"></label>`
      }).join('')}
      <div class="line"><b>지급 합계</b><strong id="issued">${formatP(rows.reduce((s,r)=>s+r.gain,0))}</strong></div>
    </section>`
  }
  function readAwards(){
    const inputs=[...$('awardInputs').querySelectorAll('input')]
    const bad=inputs.find(el=>!el.validity.valid)
    const publish=panel.querySelector('[data-do=roundPublish]')
    if(publish)publish.disabled=!!bad
    if(bad)return
    const [win,loss,...extras]=inputs
    const d=drafts.get(selected)
    d.rates={win:+win.value,loss:+loss.value}
    d.bonus=Object.fromEntries(extras.map(el=>[el.name,+el.value]))
    const {entries}=scored(d)
    for(const r of entries){
      if($('auto-'+r.id))$('auto-'+r.id).textContent='기본 '+(r.award-r.extra)+'P · 합계 '+r.award+'P'
      $('gain-'+r.id).textContent=r.award
    }
    $('issued').textContent=formatP(entries.reduce((sum,r)=>sum+r.award,0))
  }
  function resultView(data,e,done){
    const report=latestReport(data,e.day)
    const {rows,awards,issued}=report
    const scores=table(['순위','회원','승','패','득실','획득 P'],rows.map(r=>[r.rank??'–',scoreName(r),r.w,r.l,r.d??'–',`<span id="gain-${r.id}">${r.gain}</span>`]))
    const pending=e.day>today
    return heading(done?'게시한 결과':'정산 확인',button('회차 목록','roundList'))+
      `<p>${fmt(e.day)} · ${rows.length}명 · ${e.matches?.length||0}경기</p>
      ${done?`<div class="personal"><div>1승당<b>${e.rates?.win??0}P</b></div><div>1패당<b>${e.rates?.loss??0}P</b></div><div>지급 합계<b>${issued}P</b></div></div>${button('회원별 포인트','tab','포인트')}`:awardInputs(e,rows)}
      <h2>순위표</h2>${scores}<h2>이벤트 어워드</h2>
      ${awards.map(a=>`<p><b>${a.title}</b> · ${a.names.map(esc).join(', ')}<br><small>${esc(a.note)}</small></p>`).join('')||'<p>해당하는 기록이 없습니다.</p>'}`+
      (done?`<h2>밴드 공지</h2><textarea readonly id="band" aria-label="밴드 공지">${esc(announcement(report))}</textarea>
        <div class="actions">${button('밴드 공지 복사','roundCopy','','primary')}${button('홈 보기','tab','홈')}</div><p id="copyResult" role="status"></p>
        <div class="actions">${button('결과·배점 수정','roundEdit')}${button('회차 삭제','removeDay','','danger')}</div>`:
        `<p>${pending?'회차 당일부터 게시할 수 있습니다.':'게시하면 전적과 통계에 반영되고 홈에는 가장 최근 회차가 표시됩니다.'}</p>
        <div class="actions">${button('결과 수정','roundGames')}${pending?'':button('결과 게시','roundPublish','','primary')}</div>`)
  }
  function goRound(stage='',day=today,replace=false){
    tab='회차';planning=stage;selected=day;profile=edit='';dirty=false
    reset(replace)
  }
  function updateRoster(){
    const draft=drafts.get(selected)
    const boxes=[...panel.querySelectorAll('.roster input')]
    const ids=boxes.filter(el=>el.checked).map(el=>el.value)
    draft.ids=[...draft.ids.filter(id=>ids.includes(id)),...ids.filter(id=>!draft.ids.includes(id))]
    boxes.forEach(box=>{
      box.closest('label').querySelector('.roster-number').textContent=draft.ids.indexOf(box.value)+1||''
    })
    panel.querySelector('[data-do=roundAll]').textContent=ids.length===boxes.length?'전체 해제':'전체 선택'
    $('rosterCount').textContent=ids.length+'명 · '+gameCount(ids.length)+'경기'
  }
  function bindGameBoard(){
    const d=drafts.get(selected),board=$('gameBoard'),editor=$('gameEditor')
    const choices=Array.from({length:d.target},(_,i)=>[d.target,i])
    choices.push(...choices.map(([x,y])=>[y,x]).reverse())
    bindScores(board,(i,j)=>{
      const left=d.ids[i],right=d.ids[j],score=d.scores[left+'/'+right]
      const label=k=>esc(board.querySelector('tbody').rows[k].cells[0].textContent)
      editor.innerHTML=`<b>${label(i)} 대 ${label(j)}</b><div class="actions">
        ${choices.map(pair=>`<button type="button" data-score="${pair.join('-')}" aria-pressed="${pair.join('-')===score?.join('-')}">${pair.join(' : ')}</button>`).join('')}
        ${score?'<button type="button" data-score="">지우기</button>':''}</div>`
      editor.onclick=e=>{
        const choice=e.target.closest('[data-score]')
        if(!choice)return
        const value=choice.dataset.score
        const pair=value?value.split('-').map(Number):undefined
        d.scores[left+'/'+right]=pair
        d.scores[right+'/'+left]=pair?.slice().reverse()
        for(const [r,c] of [[i,j],[j,i]]){
          const cell=board.querySelector(`[data-cell="${r}-${c}"]`)
          const points=d.scores[d.ids[r]+'/'+d.ids[c]]?.[0]
          cell.textContent=points??'–'
          cell.classList.toggle('won',points===d.target)
          cell.setAttribute('aria-label',`${r+1}번 대 ${c+1}번, ${points==null?'미입력':points+'세트'}`)
        }
        updateGames()
        editor.textContent='칸을 눌러 점수를 입력하거나 수정하세요.'
        board.querySelector(`[data-cell="${i}-${j}"]`).focus({preventScroll:true})
      }
      editor.scrollIntoView({block:'nearest'})
    })
  }
  function updateGames(){
    const d=drafts.get(selected),list=fixtures(d)
    const count=list.filter(g=>g.score).length
    $('progress').textContent=count+' / '+list.length+'경기'
    $('completion').value=count
    $('remaining').textContent=count===list.length?'입력 완료':(list.length-count)+'경기 남음'
    panel.querySelector('[data-do=roundPreview]').disabled=count!==list.length
  }
  async function manageRound(action,id){
    if(!warn())return
    const d=drafts.get(selected)
    if(action==='roundImport')return goRound('import',id||selected)
    if(action==='roundList')return goRound()
    if(action==='roundNew')return goRound('new',drafts.has(today)||published(today)?'':today)
    if(action==='roundPublished')return goRound('published',id)
    if(action==='visit'){
      const draft=drafts.get(id)
      return goRound(draft?(draft.ids.length>=2?'games':'roster'):published(id)?'published':'new',id)
    }
    if(action==='roundCopy'){
      try{await navigator.clipboard.writeText($('band').value);$('copyResult').textContent='복사했습니다. 밴드에 붙여넣어 주세요.'}
      catch{$('band').select();$('copyResult').textContent='선택한 공지를 직접 복사해 주세요.'}
      return
    }
    if(action==='roundEdit'){
      if(!d)drafts.set(selected,draftFrom(published(selected)))
      return goRound('games',selected)
    }
    if(!d)return goRound()
    if(action==='roundDiscard'&&confirm('이 회차의 초안을 삭제할까요?')){
      drafts.delete(selected);goRound('',today,true)
    }
    if(action==='roundAll'){
      const boxes=[...panel.querySelectorAll('.roster input')]
      const all=boxes.every(el=>el.checked)
      boxes.forEach(el=>el.checked=!all)
      updateRoster()
    }
    if(action==='roundRoster')goRound('roster',selected)
    if(action==='roundGames'){
      if(d.ids.length<2)return notice('참석자를 두 명 이상 선택하세요.',true)
      goRound('games',selected)
    }
    if(action==='roundPreview')goRound('preview',selected)
    if(action==='roundPublish'&&selected<=today){
      if(published(selected)&&!confirm('기존 결과를 수정하고 전적을 다시 계산할까요?'))return
      const result=scored(d)
      book=await storage.write(withResult(includeGuests(d),result),book.rev)
      drafts.delete(selected)
      goRound('published',result.day,true)
      notice('결과를 게시했습니다.')
    }
  }
  const resultColumns=()=>admin?['승','패']:['승패']
  const resultCells=r=>admin?[r.w,r.l]:[r.w+'승 '+r.l+'패']
  function stats(){
    const years=[...new Set([today.slice(0,4),...book.events.map(e=>e.day.slice(0,4))])].sort().reverse()
    if(!years.includes(year))year=years[0]
    const {rows,events,attendance,best}=summary(book,year,half)
    const top=heading('기간별 통계')+`<div class="filters"><select id="year" aria-label="연도">${options(years.map(y=>[y,y+'년']),year)}</select>
      <select id="half" aria-label="기간">${options([[0,'연간'],[1,'상반기'],[2,'하반기']],half)}</select></div>`
    if(!rows.length)return top+empty('이 기간에 기록한 모임이 없습니다.',admin?'회차 관리에서 결과를 게시하세요.':'다른 기간을 선택해 주세요.')
    const names=list=>list.map(m=>esc(m.name)).join(', ')
    rows.sort((a,b)=>(b[sort]??-1)-(a[sort]??-1)||b.count-a.count||b.w-a.w)
    return top+`<div class="leaders"><div>참석왕 <strong>${names(attendance)}</strong>${attendance[0].count}회</div>
      <div>최고 승률 <strong>${names(best)||'해당 회원 없음'}</strong>${best.length?pct(best[0].rate):''}</div></div>
      <p>모임 ${events.length}회 · 최고 승률은 ${book.rules.min}경기 이상 참가한 회원 중 선정</p>
      <div class="line"><h2>회원별 기록</h2><select id="sort" aria-label="정렬">${options([['points','포인트순'],['count','참석순'],['rate','승률순'],['w','승수순']],sort)}</select></div>`+
      table(['회원','참석',...resultColumns(),'승률','포인트'],rows.map(r=>[scoreName(r),r.count,...resultCells(r),pct(r.rate),r.points]))
  }
  let player=''
  function memberDetail(m){
    const totals={w:0,l:0,score:0,count:0}
    for(const meeting of book.events){
      const row=meeting.entries.find(r=>r.id===m.id)
      if(!row)continue
      totals.w+=row.w;totals.l+=row.l
      if(admin){totals.count++;totals.score+=points(meeting,row)}
    }
    const {w,l,score,count}=totals
    return heading(esc(m.name),button('회원 목록','profile'))+
      `<p>${divisionLabel(m)} · ${kind(m)==='활동'?'활동 중':kind(m)}${admin?' · '+count+'회 참석':''}</p>${contacts(m)}
      <div class="personal"><div>통산 전적<b>${w}승 ${l}패</b></div>
      <div>승률<b>${pct(w+l?w/(w+l):null)}</b></div>
      ${admin?`<div>월례회 누적<b>${score.toLocaleString('ko-KR')}P</b></div>`:''}</div>
      ${m.guest?'':`<div class="line cash-box"><b>사용 가능 포인트　${balanceLabel(m)}</b>${admin?button('포인트 관리','pointPerson',m.id):''}</div>`}
      <div class="actions">${button('상대 전적 보기','compare',m.id,'primary')}</div>`+(admin?historyFor(m):'')
  }
  function records(){
    const players=sorted().filter(m=>admin||m.active)
    const current=players.find(m=>m.id===player)||players[0]
    if(!current)return empty('등록된 회원이 없습니다.','')
    player=current.id
    return heading(admin?'전적':'기준 선수',`<select id="player" aria-label="회원 선택">${options(players.map(m=>[m.id,playerName(m)+' · '+divisionLabel(m)]),player)}</select>`)+
      `<section id="comparison">${comparison(current)}</section>`
  }
  let profile='',opponent=''
  let planning=''
  function upcoming(){
    const plans=(book.plans||[]).filter(p=>(admin||p.day>=today)&&!book.events.some(e=>e.day===p.day))
      .sort((a,b)=>a.day.localeCompare(b.day))
    const title=heading('모임 일정',admin?button('＋ 일정 추가','plan','new','primary'):'')
    const future=plans.filter(p=>p.day>=today)
    const past=plans.filter(p=>p.day<today).reverse()
    const rows=list=>list.map(p=>{
      const weekday='일월화수목금토'[new Date(p.day).getUTCDay()]
      return `<div class="row line plan"><span><b>${esc(p.title||'청맥 모임')}</b>
        <small>${fmt(p.day)} (${weekday}) ${p.time}</small></span>
        ${admin?button('수정','plan',p.day)+button(drafts.has(p.day)?'이어하기':'회차 생성','visit',p.day):''}</div>`
    }).join('')
    return title+(future.length?rows(future):'<p>예정된 모임이 없습니다.</p>')+
      (past.length?heading('지난 모임')+rows(past):'')
  }
  function planForm(){
    const plan=book.plans?.find(p=>p.day===planning)
    return heading(plan?'일정 수정':'일정 추가',button('취소','plan'))+
      `<form id="plan"><label>모임 날짜<input type="date" name="day" value="${plan?.day||''}" required></label>
        <label>시작 시간 (선택)<input type="time" name="time" value="${plan?.time||''}"></label>
        <label>모임 이름 (선택)<input name="title" maxlength="40" placeholder="청맥 모임" value="${esc(plan?.title||'')}"></label>
        ${primary('일정 저장')}</form>`+(plan?button('일정 삭제','deletePlan',plan.day,'danger'):'')
  }
  let reportPart='standings'
  function annual(){
    return `<article class="annual"><small>2026. 12. 22. 정기총회 기준</small>${CM_ANNUAL_HTML}
      <div class="actions">${button('맨 위로 ↑','jump','top')}</div></article>`
  }
  function home(){
    const report=latestReport(book,today)
    if(!report&&!admin)return upcoming()+`<div class="actions">${button('회원 '+book.members.filter(m=>kind(m)==='활동').length+'명 보기','tab','회원','primary')}</div><h2>최근 모임 결과</h2><p>아직 게시된 경기 결과가 없습니다.</p>`
    if(!report)return heading('최근 모임')+empty('지난 모임 기록이 없습니다.','출석과 경기 결과를 저장하면 여기에 표시됩니다.')+button('모임 일정','tab','일정')
    const {day,rows,cumulative,complete,awards,issued}=report
    const [,m,d]=day.split('-').map(Number)
    const weekday='일월화수목금토'[new Date(day).getUTCDay()]
    const awardsList=awards.map(a=>`<div>${admin?'':emblem(a.title)}<dt>${a.title}${admin?'':burst}</dt><dd><b>${a.names.map(esc).join(', ')}</b><small>${esc(a.note)}</small></dd></div>`).join('')
    const num=n=>n.toLocaleString('ko-KR')
    const diff=n=>n>0?'+'+n:n
    const showDiff=admin&&complete
    const podium=table(['순위','회원',...resultColumns(),...(showDiff?['득실']:[]),admin?'획득 P':'포인트'],
      rows.map(r=>[!admin?place(r.rank):r.rank===1?'<span class="winner">1</span>':r.rank??'–',scoreName(r),...resultCells(r),...(showDiff?[diff(r.d)]:[]),num(r.gain)]))
    const ledger=table(['순위','회원',...(admin?['참석']:[]),admin?'이번 모임':'이번',admin?'누적 P':'누적','잔액'],
      cumulative.map(r=>[r.rank,scoreName(r),...(admin?[r.count+'회']:[]),num(r.gain),num(r.total),balanceLabel(r)]))
    if(!admin){
      const parts=[['standings','순위표'],['balances','전체 포인트'],['awards','수상자']]
      const choices=parts.map(([id,label])=>`<button type="button" data-do="report" data-id="${id}" aria-pressed="${reportPart===id}">${emblem(id)}${label}</button>`).join('')
      const content={
        standings:podium+`<p>${complete?'승수가 같으면 맞대결 결과와 세트 득실 등을 반영합니다.':'승수가 많고 패수가 적은 순입니다. 승패가 같으면 공동 순위입니다.'}</p>`,
        balances:'<p>첫 모임부터 '+fmt(day)+'까지 · 회원 '+cumulative.length+'명</p>'+ledger+'<p>순위는 월례회 누적 점수 기준입니다. 잔액은 지금 사용할 수 있는 포인트입니다.</p>',
        awards:awardsList?'<dl>'+awardsList+'</dl>':'<p>모든 경기 결과가 있어야 수상자를 정할 수 있습니다.</p>'
      }
      return `<article class="report">
        <h1 class="meeting-title"><time datetime="${day}">${day.slice(0,4)}년 ${m}월 ${d}일 (${weekday})</time> 모임</h1>
        <p>${rows.length}명 참석${complete?' · '+(rows.length*(rows.length-1)/2)+'경기':''} · 총 ${num(issued)}포인트</p>
        <div class="report-parts" role="group" aria-label="모임 결과">${choices}</div>
        <section id="${reportPart}" aria-live="polite">${content[reportPart]}</section>
      </article>`
    }
    return `<article class="report">
      <h1>${m}월 ${d}일 (${weekday}) 모임</h1>
      <p>${rows.length}명 참석${complete?' · '+(rows.length*(rows.length-1)/2)+'경기':''} · 총 ${num(issued)}P</p>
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
    const changedTab=document.body.dataset.tab!==tab||document.body.classList.contains('reader')===admin
    document.body.classList.toggle('reader',!admin)
    document.body.dataset.tab=tab
    document.body.classList.add('club')
    if(demo){
      auth.hidden=false
      auth.textContent=login?'취소':'관리자'
      auth.setAttribute('aria-pressed',String(admin))
      auth.title=admin?'관리자 모드 종료':'관리자 모드'
    }
    const tabs=visibleTabs()
    nav.innerHTML=tabs.map(t=>button(`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><path d="${icons[t]}"/></svg>`+t,'tab',t)).join('')
    if(tabs.includes(tab))nav.children[tabs.indexOf(tab)].setAttribute('aria-current','page')
    const member=book.members.find(m=>m.id===profile&&(admin||m.active))
    panel.innerHTML=login?loginView():member?
      memberDetail(member):
      ({홈:home,회차:admin?roundView:home,회비:admin?duesView:home,입출금:admin?bankView:home,포인트:admin?pointsView:home,일정:admin&&planning?planForm:upcoming,회원:members,전적:records,통계:stats,결산:annual})[tab]()
    if(!admin&&changedTab){
      nav.querySelector('[aria-current]')?.classList.add('entering')
    }
    if(panel.querySelector('.annual')){
      for(const control of panel.querySelectorAll('[data-do=annualPart]')){
        const active=control.dataset.id===annualPart
        control.setAttribute('aria-pressed',String(active))
        $(control.dataset.id).hidden=!active
      }
    }
    if(admin&&$('duesRows'))duesRows()
    if($('people'))people()
    if($('completion')){updateGames();bindGameBoard()}
    dirty=false
  }
  function warn(){return !dirty||confirm('저장하지 않은 변경을 버리고 이동할까요?')}
  // Keep view state in this page only. Browser history never stores admin rights or form data.
  const session=crypto.randomUUID(),frames=[]
  let cursor=0,restoring=false,saved=false
  const savedNotice=()=>notice(cloud?'저장했습니다.':demo?'데모에 반영했습니다.':'이 브라우저에 저장했습니다.')
  history.scrollRestoration='manual'
  const url=()=>tab==='결산'&&annualPart!=='points'
    ?'#annual/'+annualPart:'#'+Object.keys(routes).find(k=>routes[k]===tab)
  function snapshot(){
    const controls={}
    for(const id of ['query','duesSearch','duesScope','duesStatus']){
      if($(id))controls[id]=$(id).value
    }
    return {tab,reportPart,annualPart,profile,edit,login,planning,selected,year,half,sort,filter,player,opponent,
      duesYear,cashYear,cashEditor,pointPerson,pointEdit,controls,scroll:window.scrollY}
  }
  function remember(){frames[cursor]=snapshot()}
  function key(view){
    return [view.tab,view.tab==='포인트'?view.pointPerson:'',view.tab==='홈'?view.reportPart:view.tab==='결산'?view.annualPart:'',view.profile,view.edit,view.login,view.planning,view.tab==='회차'?view.selected:''].join('|')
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
    ;({tab,reportPart,annualPart,profile,edit,login,planning,selected,year,half,sort,filter,player,opponent,duesYear,cashYear,cashEditor,pointPerson,pointEdit}=view)
    if(cashEditor&&!Object.hasOwn(categories,cashEditor)&&!cashRows().some(r=>r.id===cashEditor))cashEditor=''
    if(!admin){edit='';planning='';filter='전체';if(!visibleTabs().includes(tab))tab='홈'}
    if(pointEdit&&!Object.hasOwn(pointKinds,pointEdit)&&!book.pointLog?.some(r=>r.id===pointEdit&&r.member===pointPerson))pointEdit=''
    if(admin)login=false
    if(edit&&edit!=='new'&&!book.members.some(m=>m.id===edit))edit=''
    if(tab==='일정'&&planning&&planning!=='new'&&!book.plans?.some(p=>p.day===planning))planning=''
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
      tab=resolveTab(route)
      annualPart=annualSelection(route)
      profile=edit=planning='';login=false
      cursor=0;frames.length=0;reset(true);return
    }
    if(busy||!warn()){
      restoring=true
      history.go(cursor-target.cursor)
      return
    }
    // Published or discarded drafts no longer have editable steps to go back to.
    const direction=Math.sign(target.cursor-cursor)
    let next=target.cursor
    while(direction&&frames[next+direction]){
      const frame=frames[next]
      if(frame.tab!=='회차'||!['games','roster','preview'].includes(frame.planning)||drafts.has(frame.selected))break
      next+=direction
    }
    if(next!==target.cursor){
      dirty=false
      history.go(next-target.cursor)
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
    login=false;profile=edit=planning=''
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
      notice(e.message==='phone'?'휴대전화 번호의 형식과 자릿수를 확인하세요.':
        e.message==='directory'?'이름이 명단과 다르거나 중복됐습니다. 부수와 성별을 포함해 한 줄에 한 명씩 입력하세요.':
        e.message==='overdrawn'?'사용 가능한 포인트가 부족합니다. 적립일과 사용 내역을 확인하세요.':e.message==='paid'?'이미 납부한 기간입니다. 회원별 납부 현황을 확인하세요.':e.message==='conflict'?'다른 기기나 탭에서 먼저 저장했습니다. 새로고침 후 다시 입력하세요.':
        e.name==='QuotaExceededError'?'저장 공간이 부족합니다. 기록을 백업하고 공간을 확보하세요.':
        e.message==='invalid'||e.name==='SyntaxError'?'데이터 형식이 올바르지 않습니다. 입력값이나 백업을 확인하세요.':
        '처리하지 못했습니다. 입력값과 브라우저 저장 공간을 확인하세요.',true)
    }finally{busy=false;panel.inert=nav.inert=false}
  }
  async function handle(action,id,period){
    if(action==='report'&&!admin&&tab==='홈'){
      if(id===reportPart)return
      reportPart=id
      reset()
      requestAnimationFrame(()=>panel.querySelector('.report-parts [aria-pressed=true]')?.focus({preventScroll:true}))
      return
    }
    if(action==='annualPart'&&tab==='결산'&&Object.hasOwn(annualLabels,id)){
      if(id===annualPart)return
      annualPart=id
      reset()
      requestAnimationFrame(()=>panel.querySelector('.annual-jumps [aria-pressed=true]')?.focus({preventScroll:true}))
      return
    }
    if(action==='jump'){
      if(id==='top')window.scrollTo(0,0)
      else $(id).scrollIntoView({block:'start'})
      return
    }
    if(demo&&['restore','upload','backup'].includes(action))return
    if(!admin&&!['profile','tab','compare','exitLogin'].includes(action))return
    if(admin&&(action.startsWith('round')||action==='visit'))return manageRound(action,id)
    if(action==='cancel'||action==='exitLogin'||(!id&&(action==='profile'||action==='plan'))){
      closeChild();return
    }
    if(action==='pointPerson'){
      if(!warn())return
      if(id&&!book.members.some(m=>m.id===id&&!m.guest))return
      tab='포인트';profile=planning=edit='';pointPerson=id;pointEdit='';reset();return
    }
    if(tab==='포인트'&&action==='pointEdit'){
      if(!warn())return
      pointEdit=id;reset(true);return
    }
    if(tab==='포인트'&&action==='pointDelete'){
      const old=book.pointLog?.find(r=>r.id===id&&r.member===pointPerson)
      if(old&&confirm(pointKinds[old.kind]+' '+formatP(old.amount)+' 기록을 삭제할까요?'))return savePoint(null)
      return
    }
    if(tab==='입출금'&&action==='cashYear'){
      const target=cashYear+Number(id)
      if(target<1000||target>9999||!warn())return
      cashYear=target;cashEditor='';reset(true);return
    }
    if(tab==='입출금'&&action==='cashEdit'){
      if(!warn())return
      cashEditor=id;reset(true)
      return
    }
    if(tab==='입출금'&&action==='cashDelete'){
      const old=cashRows().find(r=>r.id===id)
      if(!old||!confirm(old.category+' '+won(old.amount)+' 기록을 삭제할까요?'+(old.member?' 연결한 회비 납부도 취소됩니다.':'')))return
      return saveCash(id,null)
    }
    if(action==='duesFilter'&&tab==='회비'){
      $('duesStatus').value=$('duesStatus').value===id?'unpaid':id
      duesRows();return
    }
    if(action==='copyDues'&&tab==='회비'){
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
      if(!warn())return
      duesYear=target
      document.querySelector('.dues-year b').textContent=duesYear+'년'
      $('duesFeedback').textContent=''
      duesRows();return
    }
    if(action==='paid'&&tab==='회비'){
      const data=structuredClone(book)
      const member=data.members.find(m=>m.id===id)
      if(!member||member.guest)return
      if(cashRows().some(r=>r.member===id&&+r.day.slice(0,4)===duesYear&&(r.period===period||period==='annual'||r.period==='annual')))return notice('장부에 연결한 납부입니다. 입출금 탭에서 수정하세요.',true)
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
    if(action==='compare'){
      if(!warn())return
      player=id;opponent=''
      profile='';tab='전적';reset();return
    }
    if(action==='tab'){
      if(!visibleTabs().includes(id)||!warn())return
      if(id==='홈')reportPart='standings'
      if(id==='결산')annualPart='points'
      if(id==='회비'){
        if(tab==='회비')return
        duesYear=currentYear
      }
      if(id==='포인트')pointPerson=pointEdit=''
      if(id==='입출금'){cashYear=currentYear;cashEditor=''}
      if(id==='회차')return goRound()
      if(id===tab&&(profile||edit||planning)&&cursor&&frames[cursor-1].tab===id){
        dirty=false;history.back();return
      }
      profile='';planning='';login=false;tab=id;edit='';reset()
    }else if(action==='edit'){
      if(!warn())return
      edit=id;reset()
      if(edit)$('person').elements.namedItem('name').focus()
    }else if(action==='delete'){
      if(hasPoints(id))return notice('포인트 기록이 있습니다. 회원을 휴면으로 바꿔 주세요.',true)
      if(linkedCash(id))return notice('회비 입금 내역이 있는 회원입니다. 기록을 보존하려면 휴면으로 바꾸세요.',true)
      if([...drafts.values()].some(d=>d.ids.includes(id)))return notice('진행 중인 회차에서 참석자를 먼저 제외하세요.',true)
      const m=book.members.find(m=>m.id===id)
      if(book.events.some(e=>e.entries.some(r=>r.id===id))){
        if(confirm(m.name+' 회원의 연회비, 출석, 성적 기록도 모두 삭제됩니다. 혼자 출석한 모임도 삭제됩니다. 기록을 보존하려면 취소하고 분류를 휴면 회원으로 바꾸세요. 삭제할까요?')){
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
      if(confirm(selected+' 회차의 초안, 출석, 성적과 포인트를 모두 삭제할까요?')){
        book=await storage.write({...book,events:book.events.filter(e=>e.day!==selected)},book.rev)
        drafts.delete(selected);goRound('',today,true)
      }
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
  async function savePoint(next){
    const data=structuredClone(book)
    data.pointLog=(data.pointLog||[]).filter(r=>r.id!==pointEdit||r.member!==pointPerson)
    if(next)data.pointLog.unshift(next)
    book=await storage.write(validate(data),book.rev)
    pointEdit='';reset(true);savedNotice()
  }
  async function saveCash(id,next){
    const data=structuredClone(book)
    changeCash(data,id,next)
    book=await storage.write(data,book.rev)
    cashEditor=''
    reset(true);savedNotice()
  }
  panel.addEventListener('input',e=>{
    if(admin&&e.target.closest('#awardInputs'))return readAwards()
    if(admin&&e.target.id==='pointSearch'){
      for(const row of $('pointPeople').children)row.hidden=!row.textContent.includes(e.target.value.trim())
      return
    }
    if(admin&&e.target.form?.id==='cashForm'&&e.target.name==='amount'){
      const field=e.target
      const raw=field.value.replaceAll(',','')
      if(/^\d{1,10}$/.test(raw)){
        const before=field.value.slice(0,field.selectionStart).replaceAll(',','').length
        field.value=Number(raw).toLocaleString('ko-KR')
        const pos=field.value.length-(raw.length-before)-Math.floor((raw.length-before)/3)
        field.setSelectionRange(Math.max(0,pos),Math.max(0,pos))
      }
    }
    if(admin&&['transferText','transferDay'].includes(e.target.id)){dirty=!!e.target.value;previewTransfer();return}
    if(admin&&e.target.id==='duesSearch')return duesRows()
    if(e.target.id==='query')return people()
    if(e.target.form&&!login)dirty=true

  })
  panel.addEventListener('change',e=>{
    if(admin&&e.target.form?.id==='cashForm'&&e.target.name==='category'&&$('cashDues'))$('cashDues').hidden=e.target.value!=='회비'
    const {id,value}=e.target
    if(admin&&tab==='회차'&&e.target.matches('.roster input'))return updateRoster()
    if(admin&&['duesScope','duesStatus'].includes(id))return duesRows()
    if(id==='player'){player=value;opponent='';render();return}
    if(id==='opponent'){
      opponent=value
      $('comparison').innerHTML=comparison(book.members.find(m=>m.id===player))
      $('opponent').focus({preventScroll:true})
      return
    }
    if(id==='status'){filter=value;people();return}
    if(id==='year')year=value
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
      if(form.id==='pointForm'&&tab==='포인트'){
        if(!book.members.some(m=>m.id===pointPerson&&!m.guest))return
        const old=book.pointLog?.find(r=>r.id===pointEdit&&r.member===pointPerson)
        const kind=old?.kind||pointEdit
        if(!v.memo.trim()||v.day>today)return notice('날짜와 입력 내용을 확인하세요.',true)
        const next={id:old?.id||crypto.randomUUID(),member:pointPerson,kind,amount:+v.amount,day:v.day,memo:v.memo.trim()}
        if(book.pointLog?.some(r=>r.id!==next.id&&r.member===pointPerson&&r.kind===kind&&r.amount===next.amount&&r.day===v.day&&r.memo===next.memo)&&!confirm('같은 기록이 있습니다. 한 건 더 저장할까요?'))return
        return savePoint(next)
      }
      if(form.id==='cashForm'&&tab==='입출금'){
        const old=cashRows().find(r=>r.id===cashEditor)
        const kind=old?.kind||cashEditor
        const amount=Number(v.amount.replaceAll(',',''))
        if(!Number.isInteger(amount)||amount<1||amount>9999999999)return notice('금액은 1원부터 9,999,999,999원까지 입력하세요.',true)
        if(!validDay(v.day)||+v.day.slice(0,4)!==cashYear)return notice('선택한 연도의 거래일을 입력하세요.',true)
        const next={id:old?.id||crypto.randomUUID(),day:v.day,kind,amount,category:v.category||categories[kind][0],memo:v.memo.trim()}
        if(next.category==='회비'&&v.member){next.member=v.member;next.period=v.period}
        if(old?.member&&(old.member!==next.member||old.period!==next.period)&&!confirm('기존에 연결한 회비 납부를 취소하고 수정할까요?'))return
        if(cashRows().some(r=>r.id!==next.id&&r.day===next.day&&r.category===next.category&&r.amount===amount&&r.member===next.member&&r.memo===next.memo)&&!confirm('같은 날짜에 비슷한 거래가 있습니다. 한 건 더 저장할까요?'))return
        return saveCash(next.id,next)
      }
      if(form.id==='directory'&&tab==='회원'){
        const changes=directoryChanges(book.members,v.rows)
        if(!confirm('기존 회원 '+changes.size+'명의 부수, 성별, 전화번호를 수정할까요? 성별과 여자부 부수, 전화번호는 관리자만 볼 수 있습니다.'))return
        return save(data=>{
          for(const m of data.members)if(changes.has(m.id))Object.assign(m,changes.get(m.id))
        })
      }
      if(form.id==='batchMembers'&&tab==='회원'){
        const names=newMemberNames(book.members,v.names)
        if(!names.length)return notice('추가할 새 회원이 없습니다.')
        if(!confirm('활동 회원 '+names.length+'명을 부수 없음으로 등록할까요?\n'+names.join(', ')))return
        filter='전체'
        return save(data=>{
          for(const name of names)data.members.push({id:crypto.randomUUID(),name,active:true,division:null})
        })
      }
      if(form.id==='transfer')return applyTransfer()
      if(form.id==='newRound'){
        if(!validDay(v.day)||!['2','3'].includes(v.target))return notice('날짜와 경기 방식을 확인하세요.',true)
        if(drafts.has(v.day)||published(v.day))return notice('같은 날짜의 회차가 있습니다. 회차 관리에서 기존 회차를 열어 주세요.',true)
        drafts.set(v.day,{day:v.day,target:+v.target,ids:[],scores:{},...currentRates})
        goRound('roster',v.day,true);return
      }
      if(form.id==='plan'){
        if(!validDay(v.day))return notice('올바른 모임 날짜를 선택해 주세요.',true)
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
        if(v.kind==='게스트'&&hasPoints(edit))return notice('포인트 기록을 보존하려면 휴면으로 바꿔 주세요.',true)
        if(v.kind==='게스트'&&linkedCash(edit))return notice('회비 입금과 연결된 회원은 게스트로 바꿀 수 없습니다.',true)
        if(v.womenDivision&&v.gender!=='여')return notice('성별과 여자부 부수를 확인하세요.',true)
        const m={gender:v.gender,phone:phoneNumber(v.phone),womenDivision:+v.womenDivision||null,id:edit==='new'?crypto.randomUUID():edit,name,division:v.division?+v.division:null,active:v.kind!=='휴면',guest:v.kind==='게스트'}
        filter='전체'
        await save(data=>{
          if(edit==='new')data.members.push(m)
          else data.members=data.members.map(p=>p.id===edit?{...p,...m}:p)
        })
      }else if(form.id==='rules'){
        await save(data=>{data.rules.min=+v.min})
      }else if(form.id==='restore'){
        const data=validate(JSON.parse(await v.file.text()))
        if(confirm('현재 포인트·입출금 장부와 회원·모임 기록을 백업 내용으로 교체합니다. 회원 '+data.members.length+'명, 모임 '+data.events.length+'회가 있습니다. 복원할까요?')){
          await save(d=>{d.members=data.members;d.events=data.events;d.plans=data.plans||[];d.rules=data.rules;d.cash=data.cash||[];d.pointLog=data.pointLog||[]})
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
    edit='';planning='';profile='';filter='전체'
    if(admin){admin=false;if(!visibleTabs().includes(tab))tab='홈'}
    else login=!login
    reset(exiting)
    if(login)$('demo-login').elements.namedItem('pin').focus()
  }
  else if(cloud&&!cloud.readOnly){
    auth.hidden=false
    auth.textContent='회원 화면'
    auth.setAttribute('aria-pressed','true')
    auth.onclick=()=>{
      if(busy||!warn())return
      if(drafts.size&&!confirm('잠그면 게시하지 않은 회차 초안이 사라집니다. 잠글까요?'))return
      dirty=false
      location.replace('../'+(Object.values(publicRoutes).includes(tab)?location.hash:''))
    }
  }
  else if(!cloud)$('auth').insertAdjacentHTML('afterend','<small>이 브라우저에만 저장</small>')
  reset(true)
  if(cloud?.readOnly)return fresh=>{
    const view=snapshot()
    book=fresh
    restore(view)
  }
}
