import {games} from './league.js'
import {latestReport} from './report.js'

export function fixtures(draft){
  return games({players:draft.ids,scores:{}}).map(({a,b})=>{
    const left=draft.ids[a],right=draft.ids[b]
    const key=left+'/'+right
    return {left,right,key,score:draft.scores[key]}
  })
}
export function draftFrom(event){
  const ids=event.entries.map(r=>r.id)
  const target=event.target??2
  const scores={}
  for(const {winner,loser,loserSets} of event.matches||[]){
    scores[winner+'/'+loser]=[target,loserSets]
    scores[loser+'/'+winner]=[loserSets,target]
  }
  return {day:event.day,ids,target,scores,rates:event.rates,bonus:Object.fromEntries(event.entries.map(r=>[r.id,r.extra??0])),attendance:event.attendance,win:event.win}
}
export function settle(draft){
  const {day,target,attendance,win,ids}=draft
  const rows=new Map(ids.map(id=>[id,{id,w:0,l:0}]))
  if(rows.size<2||rows.size!==ids.length||![2,3].includes(target))throw Error('invalid')
  const matches=fixtures(draft).map(({left,right,score})=>{
    if(!Array.isArray(score)||score.length!==2||!score.every(n=>Number.isInteger(n)&&n>=0)||Math.max(...score)!==target||score[0]===score[1])throw Error('invalid')
    const [winner,loser]=score[0]>score[1]?[left,right]:[right,left]
    rows.get(winner).w++
    rows.get(loser).l++
    return {winner,loser,loserSets:Math.min(...score)}
  })
  return {day,target,attendance,win,entries:[...rows.values()],matches}
}
export function withResult(book,event){
  return {...book,events:[event,...book.events.filter(e=>e.day!==event.day)]}
}
export function announcement(report){
  const {day,rows,awards,cumulative,issued}=report
  return ['[청맥] '+day+' 경기 결과',rows.length+'명 참석 · '+rows.reduce((total,r)=>total+r.w,0)+'경기 · 총 '+issued+'P',
    '', '🏓 순위표',...rows.map(r=>r.rank+'위 '+r.name+'  '+r.w+'승 '+r.l+'패  '+r.gain+'P'),
    '', '🏆 이벤트 어워드',...awards.map(a=>a.title+' · '+a.names.join(', ')+' ('+a.note+')'),
    '', '누적 포인트',...cumulative.map(r=>r.rank+'위 '+r.name+'  '+r.total+'P')].join('\n')
}
