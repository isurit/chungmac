const number=n=>n.toLocaleString('ko-KR')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const table=(label,headers,rows)=>`<table aria-label="${label}"><thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead>
<tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')}</tbody></table>`

export function annualContent(data,tab=false){
  const {members,awards,december,officers,joins}=data
  const roster=members.split(' ')
  function standings(label,list){
    const rows=list.map(([name,points])=>{
      const rank=list.findIndex(pair=>pair[1]===points)+1
      const tied=list.filter(pair=>pair[1]===points).length>1
      return [(tied?'공동 ':'')+rank+'위',name,points+'P']
    })
    return table(label,['순위','회원','포인트'],rows)
  }
  const total=awards.reduce((sum,row)=>sum+row[1],0)
  const links=Object.entries({points:'연간 포인트',league:'12월 입상',members:'회원',officers:'임원진'})
    .map(([id,label])=>tab?`<button type="button" data-do="jump" data-id="${id}">${label}</button>`:`<a href="#${id}">${label}</a>`).join('')
  return `<h1>2026년 결산</h1>
<dl><div><dt>등록 회원</dt><dd>32명</dd></div><div><dt>시상 대상</dt><dd>${awards.length}명</dd></div><div><dt>누적 포인트</dt><dd>${total}P</dd></div></dl>
<div class="annual-jumps" role="group" aria-label="결산 항목">${links}</div>
<div class="columns">
<section id="points"><h2>연간 포인트</h2>
<p>총 시상금 <strong>${number(total*1000)}원</strong> · 1P당 1,000원<br>공지 기준 계좌이체 예정</p>
${standings('2026년 최종 누적 포인트',awards)}
</section>
<div>
<section id="league"><h2>12월 자체 리그 입상자</h2>
<p>안쌤탁구클럽에서 12명이 풀리그와 토너먼트에 참가했습니다.</p>
${standings('12월 입상 포인트',december)}
<p>12월 입상 점수는 연간 합계에 다시 더하지 않습니다.</p></section>
<section id="members"><h2>회원 현황</h2>
<p>2025년 말 28명에서 <strong>32명</strong>으로 4명 늘었습니다. (14.3% 증가)</p>
${table('신규 가입과 재가입 인원',['연도','신규','재가입','합계'],[['2025년','2명','1명','3명'],['2026년','3명','2명','5명']])}
<p>2026년에는 5명이 가입하거나 복귀했고, 1명이 명단에서 빠졌습니다.</p>
<details open><summary>등록 회원 32명</summary><ul>${roster.map(n=>'<li>'+esc(n)+'</li>').join('')}</ul></details>
${joins?`<details><summary>가입·재가입 이력 8건</summary>${table('가입 이력',['연월','회원','구분'],joins)}</details>`:''}</section>
<section id="officers"><h2>2027년 임원진</h2>
${table('2027년 임원진',['직책','회원'],Object.entries(officers).map(([role,names])=>[role,names.replaceAll(' ',', ')]))}</section>
</div></div>
`
}

export function annual2026(data,css){
  return `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<title>2026년 결산 · 청맥</title>
<style>${css}</style></head>
<body id="top">
<header><a href="./">‹ 청맥 홈</a><span>2026. 12. 22. 정기총회 기준</span></header>
<main>
${annualContent(data)}</main><footer><a href="./">청맥 홈</a><a href="#top">맨 위로 ↑</a></footer></body></html>`
}
