import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import http from 'node:http'
import {randomUUID} from 'node:crypto'
process.env.USERPROFILE=process.env.HOME=mkdtempSync(join(tmpdir(),'fixed-test-'))
const print=console.log
let link
console.log=s=>link=s.split('\n').at(-1)
await import('./setup.js');console.log=print
const {apply}=await import('./index.js')
const root='http://127.0.0.1:3080'
let previous
for(let n=0;n<2;n++){
 const key=randomUUID()
 const backend=http.createServer((req,res)=>{
   if(!['127.0.0.1:3080','127.0.0.1:45678'].includes(req.headers.host)||new URL(req.url,root).searchParams.get('token')!==key) return res.writeHead(401).end()
   res.writeHead(200,{'set-cookie':'test=1; HttpOnly'}).end('ok')
 })
 backend.on('upgrade',(req,s)=>{s.on('error',()=>{});s.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n');s.pipe(s)})
 backend.listen(0,'127.0.0.1');await once(backend,'listening')
 const base='http://127.0.0.1:'+backend.address().port
 assert.notEqual(previous,base);previous=base
 let start
 apply({webServer:{getOrigin:()=>base},effect:fn=>start=fn,emit:(server,event,b,entries)=>{assert.equal(event,'webserver/entry-url');entries.push({url:b+'/?token='+key})},logger:{warn:assert.fail}})
 const stop=await start()
 try{
  for(const uri of [link,link.replace('/?','/connect?')]){
   const r=await fetch(uri);assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/HttpOnly/);assert.equal(await r.text(),'ok')
  }
  assert.equal((await fetch(link+'a')).status,401)
  assert.equal((await fetch(link+'&token=a')).status,401)
  assert.equal((await fetch(link,{headers:{origin:'http://example.org'}})).status,403)
  for(const [host,status] of [['127.0.0.1:45678',200],['example.org:3080',403]]){
   const [r]=await once(http.get(link,{headers:{host}}),'response');r.resume();assert.equal(r.statusCode,status)
  }
  const req=http.get(root+'/ws',{headers:{connection:'Upgrade',upgrade:'websocket'}})
  const [,s]=await once(req,'upgrade');s.write('ping');assert.equal(String((await once(s,'data'))[0]),'ping');s.destroy()
  print('PASS cycle',n+1,'HTTP /connect cookie invalid-token origin WS')
 }finally{await stop();backend.close()}
}
