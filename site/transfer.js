import {validDay} from './records.js'

export function parseResults(text){
  if(text.length>20000)throw Error('내용이 너무 깁니다. 청맥 결과만 복사해 주세요.')
  let data
  try{data=JSON.parse(text)}catch{throw Error('Dashboard에서 복사한 결과 전체를 붙여넣어 주세요.')}
  if(data?.version!=='chungmac-1')throw Error('슈퍼리그의 청맥 결과 복사 버튼을 이용해 주세요.')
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
