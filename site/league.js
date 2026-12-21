export function saturday(month){
  const d=new Date(month+'-22T00:00:00Z')
  d.setUTCDate(28-d.getUTCDay())
  return d.toISOString().slice(0,10)
}

export function games({players,scores}){
  const ids=players.map((_,i)=>i), result=[]
  if(ids.length%2) ids.push(null)
  for(let j=1;j<ids.length;j++){
    for(let i=0;i<ids.length/2;i++){
      const a=ids[i], b=ids.at(-1-i)
      if(a===null || b===null) continue
      const score=scores[[Math.min(a,b),Math.max(a,b)].join('-')]
      result.push({a,b,score:a>b && score ? [...score].reverse():score})
    }
    ids.splice(1,0,ids.pop())
  }
  return result
}

export function ranking(round){
  const rows=round.players.map((p,i)=>({...p,i,w:0,l:0,d:0,f:0,mw:0,md:0}))
  const done=games(round).filter(g=>g.score)
  for(const {a,b,score:[x,y]} of done){
    rows[x>y?a:b].w++
    rows[x>y?b:a].l++
    rows[a].d+=x-y
    rows[b].d+=y-x
    rows[a].f+=x
    rows[b].f+=y
  }
  for(const {a,b,score:[x,y]} of done){
    if(rows[a].w!==rows[b].w) continue
    rows[x>y?a:b].mw++
    rows[a].md+=x-y
    rows[b].md+=y-x
  }
  return rows.sort((a,b)=>b.w-a.w||b.mw-a.mw||b.md-a.md||b.d-a.d||b.f-a.f||a.division-b.division||a.i-b.i)
}
