import {emptyBook,validate} from './records.js'

// Public demonstration only. This code is not an authentication mechanism.
export const demoPin='1234'
export function samplePicture(index,day,caption){
  const colors=['#1b55bb','#0d776b','#bb482e','#273767','#006889','#725094']
  const color=colors[index%colors.length]
  const art=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="600" height="600">
    <rect width="300" height="300" fill="${color}"/>
    <g transform="rotate(${index*32-30} 150 150)">
      <path d="M-100 90H400M30 -100V400" stroke="#fff" opacity=".72" stroke-width="5"/>
      <path d="M-100 226H400" stroke="#0c1a44" stroke-width="20"/>
      <path d="M-100 216H400" stroke="white" stroke-width="4"/>
      <g transform="translate(188 135) rotate(35)">
        <rect x="-16" width="32" height="165" rx="6" fill="#f9c484"/>
        <ellipse cy="8" rx="65" ry="74" fill="#181f3c"/>
        <ellipse rx="65" ry="74" fill="${index%2?'#ffbc42':'#ff5940'}"/>
      </g>
      <circle cx="73" cy="164" r="19" fill="#000" opacity=".25"/>
      <circle cx="70" cy="157" r="19" fill="white"/>
    </g></svg>`
  return {id:crypto.randomUUID(),day,caption,blob:new Blob([art],{type:'image/svg+xml'})}
}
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
  let gallery=['모임 준비','복식 연습','마지막 세트','주말 훈련','친선 경기','자유 연습'].map((title,i)=>samplePicture(i,book.events[Math.floor(i/3)].day,title))
  return {
    read:()=>structuredClone(book),
    write:data=>{book=validate(data);return structuredClone(book)},
    photos:()=>gallery.slice(),
    album:(add,remove)=>{gallery=[...add,...gallery.filter(p=>p.id!==remove)]}
  }
}
