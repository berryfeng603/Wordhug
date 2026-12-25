const reply=data=>Response.json(data,{headers:{'Cache-Control':'no-store'}})
const error=msg=>reply({error:msg})
// 时间限制（毫秒）。房间从第二位玩家加入时开始计时，回合从上一轮揭晓时开始计时。
const ROOM_MS=3600000,TURN_MS=180000,WAIT_MS=1800000,KEEP_MS=600000
// 房间已经关闭时返回原因，否则返回空字符串。done 表示本局已写出同一个词，不再计回合时间
function closedReason(d,done,now){
 if(!d.start)return d.made&&now>=d.made+WAIT_MS?'30 分钟内没有朋友加入，房间已关闭':''
 const end=d.start+ROOM_MS,turn=done?Infinity:d.t+TURN_MS
 if(now<Math.min(end,turn))return ''
 return turn<end?'有一方 3 分钟内没有出词，房间已关闭':'房间已到 60 分钟上限，自动关闭'
}
const valid=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x)
export default {async fetch(req,env){
 const u=new URL(req.url),path=u.pathname
 if(path!='/room'){
  let n=path==='/'?'index.html':path.slice(1)
  if(!Object.hasOwn(files,n))return new Response('404',{status:404})
  return new Response(files[n],{headers:{'Content-Type':n==='index.html'?'text/html;charset=utf-8':'application/javascript;charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
 }
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>1024)return error('请求无效')
 let {id,key,op,word,round,game}=await req.json().catch(()=>({}))||{}
 if(!valid(id)||!valid(key))return error('邀请无效，请重新打开邀请链接')
 const db=env.DB,sql=(s,...p)=>p.length?db.prepare(s).bind(...p):db.prepare(s),now=Date.now()
 if(op==='create'){
  await sql('CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY, data TEXT, v INTEGER, expires INTEGER)').run()
  await sql('DELETE FROM rooms WHERE expires<=?',now).run()
  let data={keys:[key],h:[],w:['',''],again:[false,false],game:1,clue:['',''],bond:['',''],made:now}
  await sql('INSERT OR IGNORE INTO rooms VALUES(?,?,0,?)',id,JSON.stringify(data),now+WAIT_MS+KEEP_MS).run()
 }
 for(let attempt=0;attempt<5;attempt++){
  let row=await sql('SELECT data,v FROM rooms WHERE id=? AND expires>?',id,now).first()
  if(!row)return error('房间已过期或链接不完整，请重新开房')
  let d=JSON.parse(row.data),i=d.keys.indexOf(key),dirty=false
  const last=d.h.at(-1),done=!!last&&sameWord(last[0],last[1]),why=closedReason(d,done,now)
  if(why)return reply({error:why,closed:true})
  if(i<0&&op==='join'&&d.keys.length===1){i=1;d.keys.push(key);dirty=true}
  if(i<0)return error('两个座位都有人啦，请用原来的浏览器重进')
  if(d.keys.length===2&&!d.start){d.start=d.t=now;dirty=true}
  if(!done&&d.again.some(Boolean)){d.again=[false,false];dirty=true}
  if(game===d.game&&op==='again'&&done&&!d.again[i]){
   dirty=true;d.again[i]=true
   if(d.again.every(Boolean)){d.game++;d.h=[];d.again=[false,false];d.clue=['',''];d.bond=['',''];d.t=now}
  }
  if(game===d.game&&op==='clue'&&done&&typeof word==='string'&&/^[0-5]{3}$/.test(word)){
   d.clue=d.clue||['','']
   if(d.clue[i]!==word){d.clue[i]=word;dirty=true}
  }
  if(game===d.game&&op==='bond'&&done&&typeof word==='string'&&/^[1-8]$/.test(word)){
   d.bond=d.bond||['','']
   if(!d.bond.every(Boolean)&&d.bond[i]!==word){d.bond[i]=word;dirty=true} // 双方都选好后不再改动
  }
  if(game===d.game&&op==='word'&&!done&&round===d.h.length&&!d.w[i]&&d.keys.length===2){
   let w=typeof word==='string'?word:''
   if(!/[^\s\p{C}]/u.test(w)||w.length>48)return error('请写一个简短的词')
   d.w[i]=w;dirty=true
   if(d.w.every(Boolean)){d.h.push(d.w);d.w=['',''];d.t=now}
  }
  if(dirty&&!(await sql('UPDATE rooms SET data=?,expires=?,v=v+1 WHERE id=? AND v=?',JSON.stringify(d),(d.start?d.start+ROOM_MS:now+WAIT_MS)+KEEP_MS,id,row.v).run()).meta.changes)continue
  const end=d.h.at(-1),over=!!end&&sameWord(end[0],end[1]),bond=over&&d.bond||['','']
  return reply({roomLeft:d.start?d.start+ROOM_MS-now:0,turnLeft:d.start&&!over?d.t+TURN_MS-now:0,
   bond:bond.every(Boolean)?bond:bond.map((v,k)=>k===i?v:''),picked:!!bond[1-i], // 双方都选好之前，不透露搭档的选择
   i,h:d.h,game:d.game,joined:d.keys.length===2,own:d.w[i],locked:!!d.w[1-i],again:d.again,clue:done&&d.clue||['','']})
 }
 return new Response(null,{status:503})
}}
