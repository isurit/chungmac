import {createClient} from '@supabase/supabase-js'
import {validate} from './records.js'
import {demoPin} from './demo.js'

// The local PIN is a screen lock. Only the GitHub session and database policy grant access.
function unlock({$,notice},logout){
  $('panel').innerHTML=`<form id="unlock" class="access" autocomplete="off">
    <h1>관리자 로그인</h1>
    <label>관리자 번호<input type="password" inputmode="numeric" autocomplete="off"
      required maxlength="4" placeholder="숫자 4자리"></label>
    <button class="primary">로그인</button>
    <button type="button" id="signout">로그아웃</button>
    <a href="../">회원 화면으로</a>
  </form>`
  $('signout').onclick=logout
  const form=$('unlock'),input=form.querySelector('input')
  return new Promise(resolve=>{
    form.onsubmit=e=>{
      e.preventDefault()
      const ok=input.value===demoPin
      input.value=''
      if(!ok){
        notice('관리자 번호가 맞지 않습니다.',true)
        input.focus()
        return
      }
      notice('')
      form.inert=true
      resolve()
    }
  })
}

export async function liveStore({$,notice}){
  const home=location.origin+location.pathname
  const storeKey='chungmac-live'
  const remembered='chungmac-remember'
  let storage=localStorage.getItem(remembered)==='yes'?localStorage:sessionStorage
  const db=createClient(CM_URL,CM_KEY,{auth:{
    flowType:'pkce',storageKey:storeKey,
    storage:{
      getItem:k=>storage.getItem(k),
      setItem:(k,v)=>storage.setItem(k,v),
      removeItem:k=>storage.removeItem(k)
    },
    detectSessionInUrl:false,persistSession:true
  }})
  const logout=async()=>{
    try{await db.auth.signOut({scope:'local'})}
    finally{
      sessionStorage.removeItem(storeKey)
      localStorage.removeItem(storeKey)
      localStorage.removeItem(remembered)
      location.replace('../')
    }
  }
  const gate=(message='')=>{
    $('panel').innerHTML=`<div class="access"><h1>청맥 관리자 로그인</h1>
      <p>등록한 GitHub 계정으로 로그인해 주세요.</p>
      <label class="check"><input type="checkbox" id="remember">이 기기에서 로그인 유지</label>
      <small>개인 기기에서만 선택하세요. 다음부터 관리자 번호로 열 수 있습니다.</small>
      <button class="primary" id="githubLogin">GitHub로 로그인</button><a href="../">회원 화면으로</a></div>`
    $('remember').checked=storage===localStorage
    if(message)notice(message,true)
    $('githubLogin').onclick=async()=>{
      const keep=$('remember').checked
      if(keep)localStorage.setItem(remembered,'yes')
      else localStorage.removeItem(remembered)
      storage=keep?localStorage:sessionStorage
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
  await unlock({$,notice},logout)
  const decode=row=>validate({...row.data,rev:row.rev})
  const {data,error}=await db.from('club_book').select('data,rev').eq('id',1).maybeSingle()
  if(error||!data){
    await db.auth.signOut({scope:'local'})
    localStorage.removeItem(remembered)
    storage=sessionStorage
    return gate(error?'저장소 연결을 확인해 주세요.':'청맥 관리자로 등록된 계정만 사용할 수 있습니다.')
  }
  db.auth.onAuthStateChange(event=>{
    if(event==='SIGNED_OUT')location.replace(home)
  })
  return {
    logout,read:()=>decode(data),
    async write(book,rev){
      const {members,events,plans=[],cash=[],pointLog=[],rules,version}=validate(book)
      const result=await db.from('club_book').update({data:{members,events,plans,cash,pointLog,rules,version},rev:rev+1})
        .eq('id',1).eq('rev',rev).select('data,rev').maybeSingle()
      if(result.error)throw result.error
      if(!result.data)throw Error('conflict')
      return decode(result.data)
    }
  }
}
