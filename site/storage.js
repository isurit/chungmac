import {emptyBook,validate} from './records.js'
const request=req=>new Promise((resolve,reject)=>{
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
})
export async function openStore(){
  const req=indexedDB.open('chungmac-club-v1',1)
  req.onupgradeneeded=()=>{
    req.result.createObjectStore('records')
    req.result.createObjectStore('album',{keyPath:'id'})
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
  const photos=()=>request(db.transaction('album').objectStore('album').getAll())
  function album(add,remove){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('album','readwrite'),store=tx.objectStore('album')
      if(remove)store.delete(remove)
      for(const photo of add)store.add(photo)
      tx.oncomplete=()=>resolve()
      tx.onabort=()=>reject(tx.error)
    })
  }
  return {read,write,photos,album}
}

// Keep only the rendered pixels. Never retain the source filename or EXIF.
export async function imageBlob(file){
  const url=URL.createObjectURL(file)
  try{
    const img=new Image()
    img.src=url
    await img.decode()
    const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale))
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('image')),'image/jpeg',0.85))
  }finally{URL.revokeObjectURL(url)}
}
