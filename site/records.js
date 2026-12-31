import {phoneNumber} from './directory.js'
import {checkPoints} from './points.js'
import {categories,periods} from './cash.js'
// Keep historical rates in the ledger until the club decides its points policy.
export const currentRates=Object.freeze({attendance:0,win:0})
export const emptyBook=()=>({version:1,rev:0,members:[],events:[],plans:[],rules:{...currentRates,min:1}})
export function validDay(day){
  return typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day
}
export function validate(book){
  function check(ok){if(!ok)throw Error('invalid')}
  const int=(n,min=0,max=9999)=>Number.isInteger(n)&&n>=min&&n<=max
  const rules=r=>int(r.attendance)&&int(r.win)
  check(book.version===1&&Array.isArray(book.members)&&Array.isArray(book.events)&&rules(book.rules)&&int(book.rules.min,1))
  const planned=new Set()
  check(Array.isArray(book.plans??[]))
  for(const p of book.plans??[]){
    check(validDay(p.day)&&!planned.has(p.day)&&typeof p.title==='string'&&p.title.length<=40)
    check(typeof p.time==='string'&&(!p.time||/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time)))
    planned.add(p.day)
  }
  const ids=new Set(),names=new Set(),days=new Set()
  for(const m of book.members){
    check(typeof m.id==='string'&&/^[a-f0-9-]{36}$/.test(m.id)&&!ids.has(m.id))
    check(typeof m.name==='string'&&m.name===m.name.trim()&&m.name.length>0&&m.name.length<=40&&!names.has(m.name.toLowerCase()))
    check((m.division===null||int(m.division,0,12))&&typeof m.active==='boolean')
    check(m.gender==null||['','남','여'].includes(m.gender))
    check(m.phone==null||typeof m.phone==='string'&&phoneNumber(m.phone)===m.phone)
    check(m.womenDivision==null||m.gender==='여'&&int(m.womenDivision,1,12))
    check(m.guest==null||typeof m.guest==='boolean'&&(!m.guest||m.active))
    const years=m.paidYears??[]
    check(Array.isArray(years)&&years.every(y=>int(y,1000,9999))&&new Set(years).size===years.length)
    if(m.dues!==undefined){
      check(m.dues&&typeof m.dues==='object'&&!Array.isArray(m.dues))
      for(const [year,state] of Object.entries(m.dues)){
        check(/^[1-9]\d{3}$/.test(year)&&['first','second','both','annual'].includes(state)&&!years.includes(+year))
      }
    }
    ids.add(m.id);names.add(m.name.toLowerCase())
  }
  for(const e of book.events){
    check(validDay(e.day)&&!days.has(e.day)&&rules(e)&&Array.isArray(e.entries)&&e.entries.length)
    check([2,3].includes(e.target??2))
    if(e.rates!==undefined)check(int(e.rates.win)&&int(e.rates.loss))
    days.add(e.day)
    const seen=new Set()
    for(const row of e.entries){
      check(ids.has(row.id)&&!seen.has(row.id)&&int(row.w)&&int(row.l))
      check(row.award==null||int(row.award,0,999999999))
      check(row.extra===undefined||int(row.extra,0,99999999))
      seen.add(row.id)
    }
    if(e.matches!==undefined){
      check(Array.isArray(e.matches))
      const remaining=new Map(e.entries.map(r=>[r.id,{...r}]))
      for(const {winner,loser,loserSets} of e.matches){
        check(winner!==loser&&seen.has(winner)&&seen.has(loser)&&int(loserSets,0,(e.target??2)-1))
        check(--remaining.get(winner).w>=0&&--remaining.get(loser).l>=0)
      }
    }
  }
  checkPoints(book,ids,validDay)
  const cash=book.cash===undefined?[]:book.cash
  check(Array.isArray(cash))
  const linked=new Set(),transactions=new Set()
  let opening=false
  for(const r of cash){
    check(typeof r.id==='string'&&/^[a-f0-9-]{36}$/.test(r.id)&&!transactions.has(r.id))
    transactions.add(r.id)
    check(validDay(r.day)&&+r.day.slice(0,4)>=1000&&int(r.amount,1,9999999999))
    check(Object.hasOwn(categories,r.kind)&&categories[r.kind].includes(r.category))
    check(typeof r.memo==='string'&&r.memo.length<=80)
    if(r.kind==='opening'){check(!opening);opening=true}
    if(r.member){
      const m=book.members.find(m=>m.id===r.member)
      const year=+r.day.slice(0,4)
      check(m&&!m.guest&&r.category==='회비'&&Object.hasOwn(periods,r.period))
      const paid=duesFor(m,year)
      const key=[m.id,year,r.period].join('/')
      check(!linked.has(key)&&paid[r.period]&&paid.annual===(r.period==='annual'))
      linked.add(key)
    }
  }
  return book
}
export const points=(_event,row)=>row.award??0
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

// Weekly totals cannot identify an opponent. Only explicit matches count.
export function headToHead(events,player,opponent){
  const games=[]
  for(const event of events){
    for(const {winner,loser,loserSets} of event.matches||[]){
      const won=winner===player&&loser===opponent
      if(!won&&!(winner===opponent&&loser===player))continue
      games.push({day:event.day,won,for:won?(event.target??2):loserSets,against:won?loserSets:(event.target??2)})
    }
  }
  games.sort((a,b)=>b.day.localeCompare(a.day))
  const wins=games.filter(g=>g.won).length
  return {games,wins,losses:games.length-wins,rate:games.length?wins/games.length:null}
}

export function retainedMatches(previous,entries){
  const now=new Map(entries.map(r=>[r.id,r]))
  const unchanged=new Set(previous.entries.filter(r=>{
    const current=now.get(r.id)
    return current&&r.w===current.w&&r.l===current.l
  }).map(r=>r.id))
  return previous.matches.filter(m=>unchanged.has(m.winner)&&unchanged.has(m.loser))
}

export function duesFor(member,year){
  const state=member.dues?.[year]??(member.paidYears?.includes(year)?'both':'none')
  const full=state==='both'||state==='annual'
  return {state,first:full||state==='first',second:full||state==='second',full,annual:state==='annual'}
}

export function toggleDues(member,year,period){
  const current=duesFor(member,year)
  let {first,second}=current
  let state
  if(period==='annual')state=current.annual?'none':'annual'
  else{
    if(period==='first')first=!first
    else if(period==='second')second=!second
    else throw Error('invalid')
    state=first&&second?'both':first?'first':second?'second':'none'
  }
  if(member.paidYears)member.paidYears=member.paidYears.filter(y=>y!==year)
  member.dues??={}
  if(state==='none')delete member.dues[year]
  else member.dues[year]=state
  return state
}

export function duesList(members,year,status,query=''){
  const search=query.trim().toLowerCase()
  const rows=members.filter(m=>!m.guest).map(member=>({member,...duesFor(member,year)}))
  const filters={
    all:()=>true,unpaid:r=>!r.full,first:r=>!r.first,second:r=>!r.second,
    none:r=>r.state==='none',partial:r=>r.first!==r.second,full:r=>r.full,annual:r=>r.annual
  }
  const counts=Object.fromEntries(Object.entries(filters).map(([key,test])=>[key,rows.filter(test).length]))
  const list=rows.filter(r=>filters[status](r)&&r.member.name.toLowerCase().includes(search))
  list.sort((a,b)=>(a.first+a.second)-(b.first+b.second)||a.member.name.localeCompare(b.member.name,'ko'))
  return {counts,list}
}

// Modify a cloned book so that the payment flag and transaction commit together.
export function changeCash(book,id,next){
  const rows=book.cash??=[]
  const old=rows.find(r=>r.id===id)
  const update=(r,remove)=>{
    if(!r?.member)return
    const m=book.members.find(m=>m.id===r.member)
    const year=+r.day.slice(0,4)
    const paid=duesFor(m,year)
    if(!remove&&(r.period==='annual'?paid.first||paid.second:paid[r.period]))throw Error('paid')
    toggleDues(m,year,r.period)
  }
  update(old,true)
  update(next,false)
  if(old)rows.splice(rows.indexOf(old),1)
  if(next)rows.unshift(next)
  validate(book)
}

export function newMemberNames(members,text){
  const known=new Set(members.map(m=>m.name.normalize().toLowerCase()))
  const names=[]
  for(const part of text.split(/[,，\r\n]/)){
    const name=part.trim().normalize()
    if(!name||known.has(name.toLowerCase()))continue
    if(name.length>40)throw Error('invalid')
    known.add(name.toLowerCase())
    names.push(name)
  }
  return names
}
