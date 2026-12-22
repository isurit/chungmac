import {validate} from './records.js'

export function recentReport(key,now){
  try{
    const {saved,report}=JSON.parse(sessionStorage.getItem(key))
    if(Number.isFinite(saved)&&now>=saved&&now-saved<300000)return validate(report)
  }catch{} // Storage may be unavailable or contain an older schema.
  return null
}

export async function fetchReport(url,apiKey,key){
  const response=await fetch(url+'/rest/v1/club_report?select=version,members,events,plans,rules',{
    headers:{apikey:apiKey},credentials:'omit',cache:'no-store'
  })
  if(!response.ok)throw Error('report unavailable')
  const [data]=await response.json()
  const report=validate(data)
  try{sessionStorage.setItem(key,JSON.stringify({saved:Date.now(),report}))}catch{}
  return report
}
