import {emptyBook,validate} from './records.js'
const request=req=>new Promise((resolve,reject)=>{
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
})
export async function openStore(){
  const req=indexedDB.open('chungmac-club-v1',1)
  req.onupgradeneeded=()=>{
    req.result.createObjectStore('records')
  }
  const db=await request(req)
  const read=async()=>validate(await request(db.transaction('records').objectStore('records').get('club'))||emptyBook())
  function write(book,rev){
    validate(book)
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('records','readwrite')
      const store=tx.objectStore('records')
      const get=store.get('club')
      get.onsuccess=()=>{
        if((get.result?.rev??0)!==rev){reject(Error('conflict'));tx.abort();return}
        book.rev=rev+1
        store.put(book,'club')
      }
      tx.oncomplete=()=>resolve(book)
      tx.onabort=()=>reject(tx.error||Error('abort'))
    })
  }
  return {read,write}
}
