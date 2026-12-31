import {ranking} from './league.js'
import {points} from './records.js'

function place(rows,equal){
  let rank=0
  return rows.map((row,i)=>{
    if(!i||!equal(row,rows[i-1]))rank=i+1
    return {...row,rank}
  })
}

export function latestReport(book,today){
  const events=book.events.filter(e=>e.day<=today).sort((a,b)=>b.day.localeCompare(a.day))
  if(!events.length)return null
  const latest=events[0]
  const totals=new Map(book.members.map(m=>[m.id,{...m,count:0,total:0,gain:0}]))
  for(const e of events)for(const r of e.entries){
    const member=totals.get(r.id)
    member.count++
    member.total+=points(e,r)
    if(e===latest)member.gain=points(e,r)
  }
  const cumulative=place([...totals.values()].filter(m=>!m.guest).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'ko')),(a,b)=>a.total===b.total)
  const players=latest.entries.map(r=>({...totals.get(r.id),w:r.w,l:r.l}))
  const ids=new Map(players.map((r,i)=>[r.id,i]))
  const target=latest.target??2
  const scores={}
  for(const m of latest.matches||[]){
    const a=ids.get(m.winner),b=ids.get(m.loser)
    scores[[Math.min(a,b),Math.max(a,b)].join('-')]=a<b?[target,m.loserSets]:[m.loserSets,target]
  }
  const n=players.length
  const complete=n>1&&Object.keys(scores).length===n*(n-1)/2&&players.every(p=>p.w+p.l===n-1)
  // Score the full field first so guest matches still count toward wins and tie-breaks.
  const ordered=complete?ranking({players,scores}):
    players.filter(p=>p.w+p.l).sort((a,b)=>b.w-a.w||a.l-b.l)
  const ranked=place(ordered.filter(p=>!p.guest),(a,b)=>!complete&&a.w===b.w&&a.l===b.l)
  const rows=[...ranked,...players.filter(p=>!p.guest&&!p.w&&!p.l)]
  const matches=players.reduce((sum,p)=>sum+p.w,0)
  const attendance=n+'명 참석'+(n>rows.length?' (게스트 '+(n-rows.length)+'명 포함)':'')
  const awards=[]
  if(complete){
    const challengers=latest.matches.filter(m=>m.loser===rows[0]?.id).map(m=>totals.get(m.winner).name)
    if(challengers.length)awards.push({title:'1위를 이겨라',names:challengers,note:rows[0].name+' 상대 승리'})
    for(const [sets,title,note] of [[0,'완승왕',target+':0'],[target-1,'접전왕',target+':'+(target-1)]]){
      const wins=new Map()
      for(const match of latest.matches)if(match.loserSets===sets)wins.set(match.winner,(wins.get(match.winner)||0)+1)
      const max=Math.max(0,...wins.values())
      if(max)awards.push({title,names:ordered.filter(p=>wins.get(p.id)===max).map(p=>p.name),note:note+' 승리 '+max+'회'})
    }
  }
  return {day:latest.day,attendance,matches,rows,cumulative,complete,awards,issued:rows.reduce((s,r)=>s+r.gain,0)}
}
