import {createClient} from '@supabase/supabase-js'
import {validate} from './records.js'

export async function liveStore({$,notice}){
  const home=location.origin+location.pathname
  const db=createClient(CM_URL,CM_KEY,{auth:{
    flowType:'pkce',storage:sessionStorage,storageKey:'chungmac-live',
    detectSessionInUrl:false,persistSession:true
  }})
  const logout=async()=>{
    try{await db.auth.signOut({scope:'local'})}
    finally{sessionStorage.removeItem('chungmac-live');location.replace(home)}
  }
  const gate=(message='')=>{
    $('panel').innerHTML='<h1>청맥 관리자 로그인</h1><p>등록한 GitHub 계정으로 로그인해 주세요.</p><button class="primary" id="githubLogin">GitHub로 로그인</button>'
    if(message)notice(message,true)
    $('githubLogin').onclick=async()=>{
      const {error}=await db.auth.signInWithOAuth({provider:'github',options:{redirectTo:home}})
      if(error)notice('GitHub 로그인을 시작하지 못했습니다.',true)
    }
    return null
  }
  const query=new URLSearchParams(location.search)
  if(query.has('code')||query.has('error')){
    history.replaceState(null,'',home)
    if(!query.has('code'))return gate('로그인을 취소했거나 완료하지 못했습니다.')
    const {error}=await db.auth.exchangeCodeForSession(query.get('code'))
    if(error)return gate('로그인이 만료됐습니다. 다시 로그인해 주세요.')
  }
  if(!(await db.auth.getSession()).data.session)return gate()
  const decode=row=>validate({...row.data,rev:row.rev})
  const {data,error}=await db.from('club_book').select('data,rev').eq('id',1).maybeSingle()
  if(error||!data){
    await db.auth.signOut({scope:'local'})
    return gate(error?'저장소 연결을 확인해 주세요.':'청맥 관리자로 등록된 계정만 사용할 수 있습니다.')
  }
  db.auth.onAuthStateChange(event=>{
    if(event==='SIGNED_OUT')location.replace(home)
  })
  return {
    logout,read:()=>decode(data),
    async write(book,rev){
      const {members,events,plans=[],rules,version}=validate(book)
      const result=await db.from('club_book').update({data:{members,events,plans,rules,version},rev:rev+1})
        .eq('id',1).eq('rev',rev).select('data,rev').maybeSingle()
      if(result.error)throw result.error
      if(!result.data)throw Error('conflict')
      return decode(result.data)
    }
  }
}
