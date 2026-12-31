export const pointKinds={credit:'개별 적립',purchase:'구매 사용'}
export const formatP=n=>n.toLocaleString('ko-KR')+'P'

// Round awards live with the result. The private ledger holds only other movements.
export function account(book,id){
  const list=[]
  for(const event of book.events){
    const row=event.entries.find(r=>r.id===id)
    if(row?.award)list.push({day:event.day,amount:row.award,kind:'round',memo:'월례회 적립'})
  }
  for(const entry of book.pointLog||[])if(entry.member===id)list.push(entry)
  list.sort((a,b)=>b.day.localeCompare(a.day))
  let earned=0,spent=0
  for(const row of list){
    if(row.kind==='purchase')spent+=row.amount
    else earned+=row.amount
  }
  return {list,earned,spent,balance:earned-spent}
}

export function checkPoints(book,ids,validDay){
  const log=book.pointLog===undefined?[]:book.pointLog
  if(!Array.isArray(log))throw Error('invalid')
  const seen=new Set()
  for(const r of log){
    if(typeof r.id!=='string'||!/^[a-f0-9-]{36}$/.test(r.id)||seen.has(r.id)||!ids.has(r.member)||
      !validDay(r.day)||!Object.hasOwn(pointKinds,r.kind)||!Number.isInteger(r.amount)||r.amount<1||r.amount>99999999||
      typeof r.memo!=='string'||!r.memo.trim()||r.memo.length>80)throw Error('invalid')
    seen.add(r.id)
  }
  for(const id of new Set(log.map(r=>r.member))){
    const {list}=account(book,id)
    let balance=0
    for(const row of list.sort((a,b)=>a.day.localeCompare(b.day)||(a.kind==='purchase')-(b.kind==='purchase'))){
      balance+=row.kind==='purchase'?-row.amount:row.amount
      if(balance<0)throw Error('overdrawn')
    }
  }
}

export function applyAwards(event,rates,bonus,excluded){
  const entries=event.entries.map(row=>{
    const extra=excluded.has(row.id)?0:bonus[row.id]??0
    const award=excluded.has(row.id)?0:row.w*rates.win+row.l*rates.loss+extra
    return {...row,extra,award}
  })
  return {...event,rates,entries}
}

export function pointPanel({book,person,editing,esc,today,button}){
  const member=book.members.find(m=>m.id===person&&!m.guest)
  if(!member){
    const members=book.members.filter(m=>!m.guest).map(m=>({...m,...account(book,m.id)}))
      .sort((a,b)=>b.balance-a.balance||a.name.localeCompare(b.name,'ko'))
    const total=k=>formatP(members.reduce((s,m)=>s+m[k],0))
    return `<section class="cash-box"><small>회원 ${members.length}명 · 사용 가능 포인트</small><strong>${total('balance')}</strong>
      <div class="line"><span>총 적립 ${total('earned')}</span><span>총 사용 ${total('spent')}</span></div></section>
      <div class="line"><h2>회원별 잔액</h2>${button('월례회 정산','tab','회차')}</div>
      <input type="search" id="pointSearch" placeholder="회원 이름 검색" aria-label="회원 이름 검색">
      <div id="pointPeople">${members.map(m=>button(`<span>${esc(m.name)}${m.active?'':' · 휴면'}<small>적립 ${formatP(m.earned)} · 사용 ${formatP(m.spent)}</small></span><b>${formatP(m.balance)} ›</b>`,'pointPerson',m.id,'cash-row')).join('')}</div>`
  }
  const {list,earned,spent,balance}=account(book,person)
  const old=list.find(r=>r.id===editing)
  const kind=old?.kind||editing
  const header=`<div class="line"><h2>${esc(member.name)}</h2>${button('회원별 잔액','pointPerson')}</div>
    <section class="cash-box"><small>사용 가능 포인트</small><strong>${formatP(balance)}</strong>
    <div class="line"><span>적립 ${formatP(earned)}</span><span>사용 ${formatP(spent)}</span></div></section>`
  if(Object.hasOwn(pointKinds,kind))return header+`<form id="pointForm" class="cash-box">
    <div class="line"><b>${pointKinds[kind]} ${old?'수정':''}</b>${button('취소','pointEdit')}</div>
    <label>포인트(P)<input type="number" inputmode="numeric" min="1" max="99999999" name="amount" required value="${old?.amount??''}"></label>
    <label>날짜<input type="date" max="${today}" name="day" required value="${old?.day||today}"></label>
    <label>${kind==='purchase'?'구매 품목':'적립 사유'}<input name="memo" maxlength="80" required value="${esc(old?.memo||'')}" placeholder="${kind==='purchase'?'예) 탁구공 1상자':'예) 기존 잔액 이월'}"></label>
    <small>통장 잔액은 바뀌지 않습니다. 품목과 사유는 관리자만 볼 수 있습니다.</small>
    <button class="primary">${pointKinds[kind]} 저장</button>${old?button('기록 삭제','pointDelete',old.id,'danger'):''}</form>`
  return header+`<div class="cash-actions">${button('＋ 개별 적립','pointEdit','credit')}${button('− 구매 사용','pointEdit','purchase','primary')}</div>
    <h2>적립·사용 내역</h2>`+(list.map(r=>`<div class="line point-log"><span>${esc(r.memo)}<small>${r.day} · ${pointKinds[r.kind]||'월례회'}</small></span>
    <b>${r.kind==='purchase'?'−':'+'}${formatP(r.amount)}</b>${r.kind==='round'?button('회차','visit',r.day):button('수정','pointEdit',r.id)}</div>`).join('')||'<p>아직 적립하거나 사용한 포인트가 없습니다.</p>')
}
