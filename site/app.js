import {startClub} from './club.js'
import {createClient} from '@supabase/supabase-js'
import {saturday,games,ranking} from './league.js'

const db=CM_URL&&!location.search.includes('local=1')?createClient(CM_URL,CM_KEY,{auth:{persistSession:false,detectSessionInUrl:false}}):null
const $=id=>document.getElementById(id)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let rounds=[],staff=null,day='',tab='일정',editing=null,picks=[],game=-1,busy=false,loaded=false,refreshing=false
const current=()=>rounds.find(r=>r.day===day)
const admin=()=>staff?.role==='admin'
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date())
const dates=Array.from({length:13},(_,i)=>saturday(new Date(Date.UTC(+today.slice(0,4),+today.slice(5,7)-1+i,1)).toISOString().slice(0,7))).filter(d=>d>=today).slice(0,12)
const date=d=>Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일 (토)'
const btn=(text,act,id='',cls='')=>`<button type="button" class="${cls}" data-act="${act}" data-id="${id}">${text}</button>`
const submit=text=>`<button class="primary">${text}</button>`
const table=(headers,rows)=>`<table><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table>`
function notice(text,error=false){
  $('notice').textContent=text
  $('notice').className=error?'error':''
}
function schedule(){
  const list=[...new Set([...dates,...rounds.map(r=>r.day)])].sort()
  return '<h2>정기전 일정</h2>'+list.map(d=>{
    const r=rounds.find(r=>r.day===d)
    return `<div class="line row"><b>${d.slice(0,4)}년 ${date(d)}</b>${r?btn(r.locked?'결과 보기':'경기 보기','open',d):'<small>예정</small>'}</div>`
  }).join('')
}
function members(){
  const m=editing
  return `<h2>${m?'회원 수정':'회원 추가'}</h2>
    <p>참가자를 확정하면 경기표에 이름과 부수가 공개됩니다. 공개할 수 있는 별명을 입력하세요.</p>
    <form id="member"><label>공개 이름<input name="name" maxlength="40" required value="${esc(m?.name||'')}"></label>
    <label>부수<input name="division" type="number" required min="1" max="11" value="${m?.division||6}"></label>
    ${m?'<label class="check"><input type="checkbox" name="active" '+(m.active?'checked':'')+'>활동 중</label>':''}
    ${submit(m?'저장':'회원 추가')}${m?btn('취소','cancel'):''}</form>
    <h2>회원 ${staff.members.length}명</h2>`+staff.members.map(p=>`<div class="line row"><span>${esc(p.name)} · ${p.division}부 ${p.active?'':'(휴면)'}</span>${btn('수정','edit',p.id)}</div>`).join('')
}
function roster(){
  return `<h2>참가자 선택</h2><p>선택한 순서로 대진을 짭니다. 확정하면 이름과 부수가 공개됩니다.</p>
  ${staff.members.filter(m=>m.active).map(m=>`<label class="row check"><input type="checkbox" value="${m.id}" ${picks.includes(m.id)?'checked':''}>${esc(m.name)} · ${m.division}부</label>`).join('')||'<p>회원 메뉴에서 활동 회원을 먼저 등록하세요.</p>'}
  <div class="actions">${btn('참가자 확정','roster','','primary')}${btn('취소','cancel')}</div>`
}
function stats(){
  const map=new Map()
  for(const r of rounds.filter(r=>r.locked)){
    for(const p of ranking(r)){
      const t=map.get(p.id)||{name:p.name,w:0,l:0,d:0}
      t.w+=p.w;t.l+=p.l;t.d+=p.d
      map.set(p.id,t)
    }
  }
  const list=[...map.values()].sort((a,b)=>b.w-a.w||b.d-a.d)
  return '<h2>누적 전적</h2><p>결과를 확정한 회차만 집계합니다.</p>'+(list.length?table(['선수','승','패','승률','세트 득실'],list.map(p=>[esc(p.name),p.w,p.l,Math.round(100*p.w/(p.w+p.l))+'%',p.d])):'<p>아직 확정한 경기가 없습니다.</p>')
}
function matches(r){
  const all=games(r), done=Object.keys(r.scores).length
  let html=`<div class="line"><h2>${tab==='순위'?(r.locked?'최종 순위':'현재 순위'):'대진표'}</h2>
  <select aria-label="회차" id="round">${rounds.map(q=>`<option ${q.day===day?'selected':''}>${q.day}</option>`).join('')}</select></div>`
  if(!all.length)html+='<p>참가자를 확정하면 대진표와 순위가 표시됩니다.</p>'
  if(staff&&!done)html+=btn('참가자 선택','pick')
  if(!all.length)return html
  html+=`<p>${r.players.length}명 · ${2*r.target-1}판 ${r.target}선승 · ${done} / ${all.length}경기 완료</p>`
  if(tab==='순위'){
    html+=table(['순위','선수','부수','승','패','득실'],ranking(r).map((p,i)=>[done?i+1:'–',esc(p.name),p.division,p.w,p.l,p.d]))
  }else{
    html+=all.map(({a,b,score},i)=>{
      const label=score?score.join(' : '):staff&&!r.locked?'입력':'–'
      const choices=Array.from({length:r.target},(_,i)=>[r.target,i])
      const opts=[...choices,...choices.map(([x,y])=>[y,x]).reverse()]
      return `<div class="game"><small>${i+1}</small><span>${esc(r.players[a].name)}</span>
      ${staff&&!r.locked?btn(label,'game',i):'<strong>'+label+'</strong>'}<span>${esc(r.players[b].name)}</span>
      ${game===i?`<div class="choices">${opts.map(s=>btn(s.join(' : '),'score',s.join(','))).join('')}${score?btn('점수 지우기','clear'):''}</div>`:''}</div>`
    }).join('')
  }
  if(admin()&&done===all.length)html+='<div class="actions">'+(r.locked?btn('다시 열기','reopen'):btn('결과 확정','confirm','','primary'))+'</div>'
  return html
}
const icons={
  주간:'M4 3h16v18H4zM8 8l1 1 2-3m2 2h3M8 14l1 1 2-3m2 2h3',
  통계:'M4 20v-6h4v6zm6 0V9h4v11zm6 0V4h4v16z',
  앨범:'M3 4h18v16H3zM3 17l5-5 4 4 4-6 5 7M10 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  일정:'M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M7 15h3',
  경기:'M2 5h20v14H2zM12 5v14M6 10h2v4H6m10-4h1v4',
  순위:'M8 20V4h8v16M2 20V10h6m8 3h6v7H2',
  전적:'M3 4v16h18M6 15l5-6 4 3 6-7',
  회원:'M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 21a8 6 0 0 1 16 0',
  '회차 추가':'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0ZM8 12h8m-4-4v8'
}
function render(){
  const r=current(), matchTab=['경기','순위','참가자'].includes(tab)
  const d=matchTab&&r?r.day:dates[0]
  $('headline').innerHTML=`<b>${d.slice(0,4)}년 · ${matchTab&&r?(r.locked?'결과 확정':'정기전'):'다음 정기전'}</b><h1>${date(d)}</h1><span>${matchTab&&r?r.players.length+'명 참가':'매월 네 번째 토요일'}</span>`
  $('auth').hidden=!db
  $('auth').textContent=staff?'로그아웃':tab==='로그인'?'취소':'운영진 로그인'
  const tabs=['일정','경기','순위','전적',...(staff?['회원']:[]),...(admin()?['회차 추가']:[])]
  document.body.dataset.tab=tab
  $('nav').innerHTML=tabs.map(t=>{
    const icon=`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><path d="${icons[t]}"/></svg>`
    const active=t===(tab==='참가자'?'경기':tab)
    return btn(icon+t,'tab',t).replace('<button',active?'<button aria-current="page"':'<button')
  }).join('')
  $('panel').innerHTML=tab==='일정'?schedule():tab==='로그인'?
    '<h2>운영진 로그인</h2><form id="login"><label>이메일<input name="email" type="email" autocomplete="username" required></label><label>비밀번호<input name="password" type="password" autocomplete="current-password" required></label>'+submit('로그인')+'</form>':
    tab==='회원'?members():tab==='참가자'?roster():tab==='회차 추가'?
    `<h2>정기전 추가</h2><form id="create"><label>경기 월<input type="month" name="month" value="${dates[0].slice(0,7)}" required></label><label>경기 방식<select name="target"><option value="2">3판 2선승</option><option value="3">5판 3선승</option></select></label>${submit('네 번째 토요일에 추가')}</form>`:
    tab==='전적'?stats():r?matches(r):'<p>아직 등록된 회차가 없습니다.</p>'
}
function go(t){
  if(tab!==t)window.scrollTo(0,0)
  tab=t;game=-1;editing=null
  if(db&&loaded)notice('')
  render()
}
async function rpc(op,args={}){
  const {data,error}=await db.rpc('cm_manage',{op,args})
  if(error)throw error
  return data
}
let version=0
async function load(){
  const request=++version
  const {data,error}=await db.from('cm_rounds').select('*').order('day',{ascending:false})
  if(request!==version)return
  if(error)throw error
  if(staff)staff=await rpc('list')
  if(request!==version)return
  rounds=data.map(r=>({...r,day:r.day.slice(0,10)}))
  if(!current())day=rounds.find(r=>r.day<=today)?.day||rounds.at(-1)?.day||''
  loaded=true
}
async function sync(){
  if(!db||busy||refreshing||game>=0||!['경기','순위','전적','일정'].includes(tab))return
  refreshing=true
  const old=JSON.stringify(rounds)
  try{
    await load()
    if(!busy&&game<0&&['경기','순위','전적','일정'].includes(tab)){
      if(old!==JSON.stringify(rounds))render()
      if($('notice').textContent.startsWith('연결 오류'))notice('')
    }
  }catch{notice('연결 오류로 최신 기록을 불러오지 못했습니다. 자동으로 다시 시도합니다.',true)}
  finally{refreshing=false}
}
async function run(fn){
  if(busy)return
  busy=true;version++
  $('panel').inert=true
  notice('처리 중…')
  try{await fn()}catch(e){
    const conflict=e.message==='conflict'
    if(conflict){
      try{await load();go('경기')}catch{loaded=false}
    }
    notice(conflict?'다른 기기에서 먼저 수정했습니다. 최신 기록을 확인한 뒤 다시 입력하세요.':
      e.code==='23505'?'같은 이름이나 같은 달의 회차가 이미 있습니다.':
      e.message==='staff only'?'운영진으로 등록된 계정만 이용할 수 있습니다.':
      tab==='로그인'?'로그인하지 못했습니다. 계정과 연결 상태를 확인하세요.':
      '저장 결과를 확인하지 못했습니다. 새로고침 후 기록을 확인하세요.',true)
  }finally{busy=false;$('panel').inert=false}
}
async function save(op,args,next='경기'){
  await rpc(op,args)
  if(op==='create')day=args.day
  await load()
  go(next)
  notice('저장했습니다.')
}
if(!db){
  startClub({$,esc,notice,today,schedule,icons,table,next:dates[0],date}).catch(()=>notice('저장소를 열지 못했습니다. 일반 브라우저에서 다시 열어 주세요.',true))
}else{
$('auth').onclick=()=>run(async()=>{
  if(staff){
    staff=null;go('일정')
    await db.auth.signOut({scope:'local'})
  }else go(tab==='로그인'?'일정':'로그인')
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  const v=Object.fromEntries(new FormData(e.target))
  run(async()=>{
    if(e.target.id==='login'){
      const {error}=await db.auth.signInWithPassword(v)
      if(error)throw error
      try{staff=await rpc('list');await load()}
      catch(err){staff=null;await db.auth.signOut({scope:'local'});throw err}
      go('경기')
    }else if(e.target.id==='member'){
      await save('member',{...editing,...v,active:!!v.active},'회원')
    }else if(e.target.id==='create')await save('create',{day:saturday(v.month),target:v.target})
  })
})
document.addEventListener('change',e=>{
  if(e.target.id==='round'){day=e.target.value;go(tab)}
  if(tab==='참가자'&&e.target.type==='checkbox'){
    picks=picks.filter(id=>id!==e.target.value)
    if(e.target.checked)picks.push(e.target.value)
  }
})
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-act]')
  if(!button||busy)return
  const {act,id}=button.dataset,r=current()
  if(act==='tab'){go(id);sync();return}
  if(act==='open'){day=id;go('경기');return}
  if(act==='cancel')return go(tab==='회원'?'회원':'경기')
  if(act==='edit'){editing=staff.members.find(m=>m.id===id);render();$('member').elements.namedItem('name').focus();return}
  if(act==='pick'){picks=r.players.map(p=>p.id).filter(id=>staff.members.some(m=>m.id===id&&m.active));return go('참가자')}
  if(act==='game'){
    game=game===+id?-1:+id
    render()
    document.querySelector('.choices')?.parentElement.scrollIntoView({block:'nearest'})
    return
  }
  const base={day,rev:r.rev}
  if(act==='roster'){
    if(picks.length<2)return notice('두 명 이상 선택하세요.',true)
    return run(()=>save(act,{...base,ids:picks}))
  }
  if(act==='score'||act==='clear'){
    const {a,b}=games(r)[game], [x,y]=id.split(',')
    return run(()=>save('score',{...base,a,b,x,y,clear:act==='clear'}))
  }
  if(['confirm','reopen'].includes(act))run(()=>save(act,base))
})
render()
  db.channel('matches').on('postgres_changes',{event:'*',schema:'public',table:'cm_rounds'},sync).subscribe()
  sync()
  setInterval(sync,30000)
  window.addEventListener('focus',sync)
  document.querySelector('footer').insertAdjacentHTML('beforeend',' · <a href="?local=1">이 기기 기록</a>')
}
