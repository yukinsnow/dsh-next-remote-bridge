import http from 'node:http'
import {createHash,timingSafeEqual} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {once} from 'node:events'

export const name='dsh-next-remote-bridge'
export const inject=['webServer']
const host='127.0.0.1', port=3080
// SSH clients may dynamically allocate their local end of the tunnel.
function allowed(authority){
  const match=/^(?:127\.0\.0\.1|localhost|\[::1\]):([1-9]\d{0,4})$/.exec(authority)
  return match && Number(match[1])<=65535
}
const digestFile=join(homedir(),'.dsh-go-fixed','token.sha256')

function entry(ctx,base){
  const rows=[]
  ctx.emit(ctx.webServer,'webserver/entry-url',base,rows)
  for(const row of rows){
    const url=new URL(row.url)
    if(url.origin===base && url.searchParams.get('token')) return url.searchParams.get('token')
  }
  throw Error('Token provider unavailable')
}

function headers(input,upgrade){
  const result={...input}
  for(const key of ['connection','keep-alive','proxy-authorization','proxy-authenticate','proxy-connection','upgrade','te','trailer','transfer-encoding','forwarded']) delete result[key]
  for(const key of Object.keys(result)) if(key.startsWith('x-forwarded-')) delete result[key]
  if(upgrade) Object.assign(result,{connection:'Upgrade',upgrade:'websocket'})
  return result
}

export function apply(ctx){
  ctx.effect(async()=>{
    const clients=new Set()
    const server=http.createServer((req,res)=>relay(req,res))
    server.on('upgrade',(req,socket,head)=>relay(req,null,socket,head))
    server.on('connection',s=>{
      clients.add(s);s.once('close',()=>clients.delete(s));s.on('error',()=>s.destroy())
    })
    function relay(req,res,socket,head){
      const fail=code=>{
        if(socket) return socket.end(`HTTP/1.1 ${code} Error\r\nConnection: close\r\n\r\n`)
        if(res.headersSent) return res.destroy()
        res.writeHead(code,{'cache-control':'no-store',connection:'close'}).end()
      }
      const {host:authority,origin}=req.headers
      if(!allowed(authority)|| (origin!==undefined && origin!=='http://'+authority) || req.headers['sec-fetch-site']==='cross-site') return fail(403)
      if(!/^\/(?![\/\\])/.test(req.url)|| (socket && req.headers.upgrade?.toLowerCase()!=='websocket')) return fail(400)
      try{
        const target=new URL(ctx.webServer.getOrigin())
        if(target.protocol!=='http:'|| ![host,'localhost','[::1]'].includes(target.hostname)||Number(target.port)===port) return fail(503)
        const url=new URL(req.url,'http://'+authority)
        let path=req.url
        if(url.searchParams.has('token')){
          if(socket||req.method!=='GET'||!['/','/connect'].includes(url.pathname)||url.searchParams.getAll('token').length!==1) return fail(401)
          const expected=readFileSync(digestFile,'utf8').trim()
          const actual=createHash('sha256').update(url.searchParams.get('token')).digest()
          if(!/^[a-f0-9]{64}$/.test(expected)||!timingSafeEqual(actual,Buffer.from(expected,'hex'))) return fail(401)
          url.searchParams.set('token',entry(ctx,target.origin))
          path=url.pathname+url.search
        }
        // Keep the client authority: DSH signs cookies for this host and port.
        const out=http.request({hostname:target.hostname.replace(/[\[\]]/g,''),port:target.port||80,method:req.method,path,headers:headers(req.headers,socket),agent:false})
        const downstream=socket||res
        downstream.once('close',()=>out.destroy())
        out.on('error',()=>{if(!downstream.destroyed) fail(502)})
        out.on('response',reply=>{
          if(socket){reply.destroy();return fail(reply.statusCode)}
          reply.on('error',()=>res.destroy())
          const h=headers(reply.headers,false)
          h.connection='close'
          if(url.searchParams.has('token')){h['cache-control']='no-store';h['referrer-policy']='no-referrer'}
          res.writeHead(reply.statusCode,h);reply.pipe(res)
        })
        if(socket){
          out.on('upgrade',(reply,up,extra)=>{
            if(socket.destroyed) return up.destroy()
            up.on('error',()=>socket.destroy());up.once('close',()=>socket.destroy());socket.once('close',()=>up.destroy())
            socket.write('HTTP/1.1 101 Switching Protocols\r\n')
            for(let i=0;i<reply.rawHeaders.length;i+=2) socket.write(reply.rawHeaders[i]+': '+reply.rawHeaders[i+1]+'\r\n')
            socket.write('\r\n');if(extra.length)socket.write(extra);if(head.length)up.write(head)
            socket.pipe(up).pipe(socket)
          })
          out.end()
        }else req.pipe(out)
      }catch{return fail(503)}
    }
    server.listen({host,port,exclusive:true})
    try{await once(server,'listening')}catch(e){ctx.logger.warn('DSH NEXT Remote Bridge 3080 unavailable: '+e.code);return}
    server.on('error',e=>ctx.logger.warn('DSH NEXT Remote Bridge listener: '+e.code))
    return async()=>{
      const closed=new Promise(resolve=>server.close(resolve))
      for(const client of clients)client.destroy()
      await closed
    }
  },'DSH NEXT Remote Bridge loopback :3080')
}
