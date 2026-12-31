export const categories={
  opening:['전년도 이월금'],
  income:['회비','찬조금','참가비','이자','기타 입금'],
  expense:['대관료','탁구용품','식비','대회 참가비','기타 지출']
}
export const periods={first:'상반기',second:'하반기',annual:'연납'}
export const won=n=>n.toLocaleString('ko-KR')+'원'
export function balance(rows,year){
  let opening=0,income=0,expense=0
  const list=[]
  for(const r of rows){
    const y=Number(r.day.slice(0,4))
    if(y>year)continue
    if(y===year)list.push(r)
    if(y<year||r.kind==='opening')opening+=r.kind==='expense'?-r.amount:r.amount
    else if(r.kind==='income')income+=r.amount
    else expense+=r.amount
  }
  list.sort((a,b)=>b.day.localeCompare(a.day))
  return {opening,income,expense,total:opening+income-expense,list}
}
export function cashView({rows,year,today,editor,members,esc,button,options}){
  const {opening,income,expense,total,list}=balance(rows,year)
  const old=rows.find(r=>r.id===editor)
  const kind=old?.kind||editor
  const titles={opening:'이월금',income:'입금',expense:'지출'}
  const start=rows.find(r=>r.kind==='opening')
  if(kind){
    const day=old?.day||(year===+today.slice(0,4)?today:year+'-01-01')
    const items=categories[kind]
    return `<form id="cashForm" class="cash-box">
      <div class="line"><b>${titles[kind]} ${old?'수정':'등록'}</b>${button('취소','cashEdit')}</div>
      ${kind==='opening'?'<small>전임 총무에게 받은 금액을 한 번만 입력하세요. 올해 수입에서 제외하고 잔액에 더합니다.</small>':''}
      <label>금액(원)<input name="amount" inputmode="numeric" type="text" required maxlength="13" pattern="[0-9,]+" placeholder="0" value="${old?won(old.amount).slice(0,-1):''}"></label>
      <label>거래일<input name="day" type="date" min="${year}-01-01" max="${year}-12-31" required value="${day}"></label>
      ${items.length>1?`<label>항목<select name="category">${options(items.map(c=>[c,c]),old?.category)}</select></label>`:''}
      ${kind==='income'?`<div id="cashDues" ${old&&old.category!=='회비'?'hidden':''}>
        <label>납부 회원<select name="member">${options([['','연결 안 함'],...members.filter(m=>!m.guest).map(m=>[m.id,esc(m.name)])],old?.member)}</select></label>
        <label>납부 기간<select name="period">${options(Object.entries(periods),old?.period||(+day.slice(5,7)>6?'second':'first'))}</select></label>
        <small>회원을 선택하면 ${year}년 납부 현황도 바뀝니다. 이미 납부로 표시했다면 연결 없이 메모에 이름을 적으세요.</small>
      </div>`:''}
      <label>메모 (선택)<input name="memo" maxlength="80" placeholder="${kind==='opening'?'전임 총무 인수금':kind==='expense'?'예) 1월 정기 모임':'예) 입금자 이름'}" value="${esc(old?.memo||'')}"></label>
      <button class="primary">${titles[kind]} 저장</button>
      ${old?button('이 기록 삭제','cashDelete',old.id,'cash-delete'):''}
    </form>`
  }
  return `<section class="cash-box">
    <small>${year}년 장부 잔액</small><strong>${won(total)}</strong>
    <div class="cash-totals"><div>이월<b>${won(opening)}</b></div><div>수입<b class="cash-in">${won(income)}</b></div><div>지출<b class="cash-out">${won(expense)}</b></div></div>
    ${!start?button('전년도 이월금 등록','cashEdit','opening'):start.day.slice(0,4)<String(year)?'<small>지난해 말 잔액을 자동으로 이월했습니다.</small>':''}
    <div class="cash-actions">${button('＋ 입금','cashEdit','income','primary')}${button('− 지출','cashEdit','expense')}</div>
  </section>
  <div class="line"><h2>거래 내역 · ${list.length}건</h2></div>
  ${list.map(r=>{
    const who=r.member?members.find(m=>m.id===r.member).name+' · '+periods[r.period]:r.category
    const out=r.kind==='expense'
    return button(`<span>${esc(who)}<small>${r.day.slice(5).replace('-','.')} · ${r.member?'회비':titles[r.kind]}${r.memo?' · '+esc(r.memo):''}</small></span><b class="${out?'cash-out':'cash-in'}">${out?'−':'+'}${won(r.amount)} ›</b>`,'cashEdit',r.id,'cash-row')
  }).join('')||'<p>아직 입력한 거래가 없습니다.</p>'}`
}
