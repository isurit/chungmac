import {emptyBook,validate} from './records.js'

// Public demonstration only. This code is not an authentication mechanism.
export const demoPin='1234'
export function demoStore(today){
  let book=emptyBook()
  book.members=['강하늘','윤가람','한솔','송보라','이새봄','박단비','최민준','김이든','오유진','정바다','류은호','문서진']
    .map((name,i)=>({id:crypto.randomUUID(),name,division:3+i%6,active:i!==11}))
  const year=Number(today.slice(0,4))
  book.members.forEach((m,i)=>{
    m.dues={}
    if(i%4!==2)m.dues[year-1]='both'
    if(i<8)m.dues[year]=i<4?'annual':i<6?'both':i===6?'first':'second'
  })
  const last=new Date(today+'T00:00:00Z')
  last.setUTCDate(last.getUTCDate()-(last.getUTCDay()+1)%7)
  for(let i=0;i<10;i++){
    const day=new Date(last.getTime()-i*7*86400000).toISOString().slice(0,10)
    const entries=book.members.filter((m,j)=>m.active&&(!j||(j+i)%4!==0)).map(m=>({id:m.id,w:0,l:0}))
    const matches=[]
    for(let j=0;j<entries.length;j++)for(let k=j+1;k<entries.length;k++){
      const first=(j*7+k*3+i*5)%11<5
      const winner=entries[first?j:k],loser=entries[first?k:j]
      winner.w++
      loser.l++
      matches.push({winner:winner.id,loser:loser.id,loserSets:(i+j+k)%2})
    }
    book.events.push({day,attendance:10,win:1,entries,matches})
  }
  return {
    read:()=>structuredClone(book),
    write:data=>{book=validate(data);return structuredClone(book)}
  }
}
