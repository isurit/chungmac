export const emptyBook=()=>({version:1,rev:0,members:[],events:[],rules:{attendance:10,win:1,min:1}})
export function validDay(day){
  return typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day
}
export function validate(book){
  function check(ok){if(!ok)throw Error('invalid')}
  const int=(n,min=0,max=9999)=>Number.isInteger(n)&&n>=min&&n<=max
  const rules=r=>int(r.attendance)&&int(r.win)
  check(book.version===1&&Array.isArray(book.members)&&Array.isArray(book.events)&&rules(book.rules)&&int(book.rules.min,1))
  const ids=new Set(),names=new Set(),days=new Set()
  for(const m of book.members){
    check(typeof m.id==='string'&&/^[a-f0-9-]{36}$/.test(m.id)&&!ids.has(m.id))
    check(typeof m.name==='string'&&m.name===m.name.trim()&&m.name.length>0&&m.name.length<=40&&!names.has(m.name.toLowerCase()))
    check(int(m.division,1,11)&&typeof m.active==='boolean')
    ids.add(m.id);names.add(m.name.toLowerCase())
  }
  for(const e of book.events){
    check(validDay(e.day)&&!days.has(e.day)&&rules(e)&&Array.isArray(e.entries)&&e.entries.length)
    days.add(e.day)
    const seen=new Set()
    for(const row of e.entries){
      check(ids.has(row.id)&&!seen.has(row.id)&&int(row.w)&&int(row.l))
      seen.add(row.id)
    }
  }
  return book
}
export const points=(event,row)=>event.attendance+row.w*event.win
export function summary(book,year,half,min=book.rules.min){
  const events=book.events.filter(e=>e.day.slice(0,4)===String(year)&&(!half||(e.day.slice(5,7)<='06'?1:2)===half))
  const totals=new Map(book.members.map(m=>[m.id,{...m,count:0,w:0,l:0,points:0}]))
  for(const e of events)for(const row of e.entries){
    const t=totals.get(row.id)
    t.count++;t.w+=row.w;t.l+=row.l;t.points+=points(e,row)
  }
  const rows=[...totals.values()].filter(r=>r.count)
  for(const r of rows)r.rate=r.w+r.l?r.w/(r.w+r.l):null
  function leaders(key,all){
    const max=Math.max(...all.map(r=>r[key]))
    return all.filter(r=>r[key]===max)
  }
  return {events,rows,attendance:leaders('count',rows),best:leaders('rate',rows.filter(r=>r.w+r.l>=min))}
}
