import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import app from './worker/index.js'
const directory=process.env.DATA_DIR||'./data'
mkdirSync(directory,{recursive:true})
const db=new DatabaseSync(directory+'/rooms.sqlite')
db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY, data TEXT, v INTEGER, expires INTEGER); CREATE INDEX IF NOT EXISTS room_expiry ON rooms(expires)')
const cleanup=()=>db.prepare('DELETE FROM rooms WHERE expires<=?').run(Date.now())
cleanup()
setInterval(cleanup,600000).unref()
const DB={prepare(query){
 const stmt=db.prepare(query)
 let args=[]
 return {bind(...values){args=values;return this},first(){return stmt.get(...args)},run(){return {meta:stmt.run(...args)}}}
}}
const port=Number(process.env.PORT||3000)
createServer(async(req,res)=>{
 try{
  if(!['GET','POST','HEAD'].includes(req.method)){res.writeHead(405).end();return}
  let size=0
  const chunks=[]
  for await (const chunk of req){
   size+=chunk.length
   if(size>1024){res.writeHead(413).end();return}
   chunks.push(chunk)
  }
  const data=Buffer.concat(chunks)
  const r=await app.fetch(new Request('http://localhost'+req.url,{method:req.method,headers:{'content-type':req.headers['content-type']||'','content-length':String(data.length)},body:req.method==='POST'?data:undefined}),{DB})
  res.writeHead(r.status,Object.fromEntries(r.headers))
  res.end(Buffer.from(await r.arrayBuffer()))
 }catch{res.writeHead(500).end()}
}).listen(port,process.env.HOST||'0.0.0.0',()=>console.log('Wordhug http://localhost:'+port))
