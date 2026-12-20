import {randomBytes, createHash} from 'node:crypto'
import {mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
const dir=join(homedir(),'.dsh-go-fixed')
const file=join(dir,'token.sha256')
mkdirSync(dir,{recursive:true,mode:0o700})
if(existsSync(file) && process.argv[2]!=='--rotate'){
  console.log('已有固定 Token，保持原值。如需作废旧值，请使用 --rotate。')
}else{
  const token=randomBytes(32).toString('hex')
  writeFileSync(file,createHash('sha256').update(token).digest('hex'),{mode:0o600,flag:process.argv[2]==='--rotate'?'w':'wx'})
  console.log('仅显示一次，请保存到密码管理器：\nhttp://127.0.0.1:3080/?token='+token)
}
