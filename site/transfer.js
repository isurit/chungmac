import {validDay} from './records.js'

function scoreRows(text,day){
  const rows=new Map()
  const lines=text.trim().replace(/(?:^|\s+)(\d+)\s*[:：]/g,'\n$1:').trim().split('\n')
  for(const line of lines){
    const match=/^(\d+):\s*(.+)$/.exec(line)
    if(!match)throw Error('1: 2 0 처럼 번호 뒤에 점수를 붙여넣으세요.')
    const number=Number(match[1])
    if(rows.has(number))throw Error(number+'번 행이 중복됐습니다.')
    const cells=match[2].trim().split(/\s+/)
    if(cells.some(s=>!/^[-_0-3]$/.test(s)))throw Error(number+'번 행에 잘못된 점수가 있습니다.')
    rows.set(number,cells)
  }
  const count=rows.size
  if(count<2||count>16)throw Error('2~16명의 점수표를 붙여넣으세요.')
  for(let i=1;i<=count;i++){
    if(!rows.has(i))throw Error(i+'번 행이 빠졌습니다.')
    if(rows.get(i).length!==count-1)throw Error(i+'번 행에는 본인을 제외한 점수 '+(count-1)+'개가 필요합니다.')
  }
  const scores=[]
  let target=0
  for(let a=1;a<=count;a++)for(let b=a+1;b<=count;b++){
    const x=Number(rows.get(a)[b-2]),y=Number(rows.get(b)[a-1])
    if(Number.isNaN(x)&&Number.isNaN(y))continue
    const high=Math.max(x,y)
    if(![2,3].includes(high)||x===y||target&&target!==high)
      throw Error(a+'번과 '+b+'번의 점수 또는 경기 방식을 확인하세요.')
    target=high
    scores.push([a,b,x,y])
  }
  if(!scores.length)throw Error('완료된 경기가 없습니다.')
  return {day,count,target,scores}
}

export function parseResults(text,selectedDay){
  if(text.length>20000)throw Error('내용이 너무 깁니다. 점수표만 복사해 주세요.')
  if(!text.trim().startsWith("{")){
    if(!validDay(selectedDay))throw Error("회차 날짜를 선택하세요.")
    return scoreRows(text,selectedDay)
  }
  let data
  try{data=JSON.parse(text)}catch{throw Error('Dashboard에서 복사한 결과 전체를 붙여넣어 주세요.')}
  if(data?.version!=='chungmac-1')throw Error('슈퍼리그의 Stringify 버튼을 이용해 주세요.')
  const {day,target,count,scores}=data
  if(!validDay(day)||![2,3].includes(target)||!Number.isInteger(count)||count<2||count>16)
    throw Error('날짜, 경기 방식 또는 참가 인원이 올바르지 않습니다.')
  if(!Array.isArray(scores)||!scores.length||scores.length>count*(count-1)/2)
    throw Error('경기 수를 확인해 주세요.')
  const pairs=new Set()
  for(const row of scores){
    if(!Array.isArray(row)||row.length!==4||!row.every(Number.isInteger))throw Error('경기별 점수 형식이 잘못됐습니다.')
    const [a,b,x,y]=row
    if(a===b||Math.min(a,b)<1||Math.max(a,b)>count)throw Error('선수 번호가 명단과 맞지 않습니다.')
    if(x===y||Math.min(x,y)<0||Math.max(x,y)!==target)throw Error(a+'번과 '+b+'번의 점수를 확인해 주세요.')
    const key=Math.min(a,b)+'/'+Math.max(a,b)
    if(pairs.has(key))throw Error('같은 대진이 두 번 들어 있습니다.')
    pairs.add(key)
  }
  return {day,target,count,scores}
}

export function importDraft(data,ids,base,rules){
  if(ids.length!==data.count||new Set(ids).size!==ids.length||ids.some(id=>!id))
    throw Error('선수 번호마다 서로 다른 회원을 선택하세요.')
  const {day,target}=data
  const same=base&&base.day===day&&base.target===target&&base.ids.length===ids.length&&ids.every(id=>base.ids.includes(id))
  const scores=same?{...base.scores}:{}
  let changes=0
  for(const [a,b,x,y] of data.scores){
    const key=ids[a-1]+'/'+ids[b-1]
    if(scores[key]&&(scores[key][0]!==x||scores[key][1]!==y))changes++
    scores[key]=[x,y]
    scores[ids[b-1]+'/'+ids[a-1]]=[y,x]
  }
  const {attendance,win}=base||rules
  return {draft:{day,target,ids,scores,attendance,win},changes,replacing:!!base&&!same}
}

// Rows show the row player's sets, in the original scoreboard order.
export function scorePreview({count,scores},base){
  const grid=Array.from({length:count},()=>Array(count).fill(null))
  const wins=Array(count).fill(0),losses=Array(count).fill(0)
  for(const [a,b,x,y] of scores){
    grid[a-1][b-1]=x
    grid[b-1][a-1]=y
    wins[(x>y?a:b)-1]++
    losses[(x>y?b:a)-1]++
  }
  const previous=(i,j)=>base?.scores[base.ids[i]+'/'+base.ids[j]]
  const changed=(i,j)=>{
    const old=previous(i,j)
    return !!old&&grid[i][j]!==null&&(grid[i][j]!==old[0]||grid[j][i]!==old[1])
  }
  return {grid,wins,losses,previous,changed}
}
