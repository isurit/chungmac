export function phoneNumber(value){
  if(!/^[0-9 -]*$/.test(value))throw Error('phone')
  const digits=value.replace(/[ -]/g,'')
  if(!digits)return ''
  const parts=/^(01[016789])(\d{3,4})(\d{4})$/.exec(digits)
  if(!parts||parts[1]==='010'&&digits.length!==11)throw Error('phone')
  return parts.slice(1).join('-')
}

export function directoryChanges(members,text){
  const byName=new Map(members.map(m=>[m.name.normalize(),m]))
  const changes=new Map()
  for(const line of text.trim().split(/\r?\n/)){
    if(!line.trim())continue
    const fields=line.trim().split(/[\s,]+/)
    const [name,grade,gender,raw]=fields
    const member=byName.get(name.normalize())
    if(!member||changes.has(member.id)||fields.length!==4)throw Error('directory')
    const match=/^(선수|[1-9]|1[0-2])(?:\(여([1-9]|1[0-2])\))?$/.exec(grade)
    if(!match||!['남','여'].includes(gender)||match[2]&&gender!=='여')throw Error('directory')
    const phone=phoneNumber(raw)
    if(!phone)throw Error('phone')
    changes.set(member.id,{division:match[1]==='선수'?0:+match[1],womenDivision:match[2]?+match[2]:null,gender,phone})
  }
  if(!changes.size)throw Error('directory')
  return changes
}
