function onlineButton(){
 if(globalThis.ROOM_SERVER)return btn('双人在线 · 创建房间','enter()')
 if(/^https:\/\//.test(globalThis.ONLINE_HOME||''))return btn('双人在线 · 前往联机版','location.href=globalThis.ONLINE_HOME')
 return ''
}
let myClue=''
// 自己的回答以本机为准，搭档的回答以服务器为准。返回是否需要更新结果
function receiveClues(d){
 if(clueGame!==d.game){clueGame=d.game;myClue=''}
 let before=clues.join('|'),next=[...(d.clue||['',''])]
 if(myClue)next[d.i]=myClue
 clues=next
 return before!==clues.join('|')
}
async function sendClue(value){
 myClue=value
 while(busy)await new Promise(r=>setTimeout(r,60))
 if(myClue===value&&same())sync('clue',value) // 连续点击时只发送最后一次
}
let room='',key='',state=null,timer,signature='',busy=false
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
function enter(id){
 room=id||uid()
 key=uid()
 let returning=false
 try{let saved=localStorage.getItem('seat'+room);returning=!!saved;key=saved||key;localStorage.setItem('seat'+room,key)}catch{}
 history.replaceState(null,'','?room='+room)
 if(id&&returning){show(art+'<p>正在回到原来的座位…</p>');sync('join');return}
 if(id)show(art+'<h2>有人想和你碰个词</h2><p>各写一个词，两人锁定后自动揭晓。<br>接着用这两个词，找下一个联想。</p>'+btn('加入双人房间','sync("join")'.replaceAll('"',"'"))+'<small>连续两小时无操作后房间过期，请勿填写隐私。</small>')
 else {show(art+'<p>正在准备两个座位…</p>');sync('create')}
}
const statusLine='<small id="net" role="status"></small>'
async function sync(op='read',word=''){
 if(busy)return
 busy=true;clearTimeout(timer)
 let next='read',delay=3000,controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8500)
 try{
  let r=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,id:room,key,word,game:state?.game,round:state?.h.length}),signal:controller.signal})
  if(!r.ok)throw Error()
  let d=await r.json()
  if(d.error){if(same()&&state){next=null;return}if(op==='word'&&d.error.includes('简短')){document.querySelector('#net').textContent=d.error;return}
   next=null;show(art+'<p>'+esc(d.error)+'</p>'+btn('回到首页','location.href=base'));return}
  state=d;remote=true;h=d.h;side=d.i
  let redraw=receiveClues(d)
  try{if(!same())localStorage.setItem('lastDuo',room);else if(localStorage.getItem('lastDuo')===room)localStorage.removeItem('lastDuo')}catch{}
  let sig=[d.game,d.joined,h.length,d.own,...d.again].join('|')
  if(sig!==signature){renderRoom();signature=sig}else if(redraw&&same())drawReport()
  let net=document.querySelector('#net')
  if(net)net.textContent=!d.joined?'等待朋友加入 · 自动更新':d.own?'已锁定，等对方写完自动揭晓':d.locked?'对方已锁定 · 等你出词':'双方都锁定后，自动揭晓'
  if(same())delay=3500
 }catch{
  next=op;delay=3000
  let net=document.querySelector('#net')
  if(!net){m.insertAdjacentHTML('beforeend',statusLine);net=document.querySelector('#net')}
  net.textContent='连接中断，正在重试…'
 }finally{
  clearTimeout(timeout);busy=false
  if(next)timer=setTimeout(()=>sync(next,word),document.hidden?6500:delay)
 }
}
function renderRoom(){
 let d=state
 if(!d.joined)return show('<small>橘花花 · 双人房间</small>'+art+'<h2>把另一个座位留给 TA</h2><p>把邀请链接私发给朋友，只需一次。<br>保持这个页面打开，TA 加入就开局。</p>'+copyBox(base+'?room='+room)+statusLine+'<p><small>连续两小时无操作后过期 · 先加入的朋友占座<br>服务器临时保存出词，请勿填写隐私。</small></p>')
 if(same())return result()
 show('<small>第 '+(h.length+1)+' 轮　·　你是'+(side?'紫团子':'橘花花')+'</small>'+art+(h.length?'<small>上一轮揭晓 · 橘花花 × 紫团子</small>'+pair(h.at(-1),h.length)+'<h3>这两个词让你想到什么？</h3>':'<h2>随口说一个词吧</h2>')+(d.own?'<section>我的词　<strong>'+esc(d.own)+'</strong></section>':'<form><input required autocomplete=off maxlength=12 placeholder="写下一个词" aria-label="你的词">'+btn('锁定我的词','')+'</form>')+statusLine+(h.length?'<details><summary>回看联想路线</summary>'+trail()+'</details>':''))
 if(!d.own)m.querySelector('form').onsubmit=async e=>{
  e.preventDefault();let field=m.querySelector('input'),w=field.value
  if(!/[^\s\p{C}]/u.test(w))return
  field.disabled=true
  while(busy)await new Promise(r=>setTimeout(r,60))
  if(field.isConnected){await sync('word',w);field.disabled=false}
 }
}
function result(demo=false){
 if(!same())return
 show('<small>'+(demo?'玩法示例 · ':'')+'双人默契纪念卡</small><h1>'+('第 '+h.length+' 轮，碰上啦！')+'</h1>'+art+pair(h.at(-1),'♡')+(h.at(-1)[0]===h.at(-1)[1]?'':'<small>大小写或繁简写法不同，按同一个词处理。</small>')+(remote?(state.again[side]?'<p>等 TA 同意再来一局…</p>':btn(state.again[1-side]?'TA 邀你再玩 · 接受':'原房再来一局', "sync('again')")):'')+'<div id="report">'+insights(h,{clues,me:remote?side:-1,demo})+'</div>'+(demo?'<p>「挣钱」可能是通往自由的办法，「痛苦」也许来自上班时的不自由。你会怎么想？</p>':'')+'<h3>我们的联想路线</h3>'+trail()+'<p>可以截图保存最上方的双人结果卡，或分享首页让朋友开新局。</p>'+btn('分享游戏首页','invite()')+btn('回首页再玩','location.href=base'))
}
let id=new URLSearchParams(location.search).get('room')
if(globalThis.ROOM_SERVER&&id&&/^[a-f0-9]{32}$/.test(id))enter(id);else {home()
 if(globalThis.ROOM_SERVER)try{let last=localStorage.getItem('lastDuo')||Object.keys(localStorage).reverse().find(k=>/^seat[a-f0-9]{32}$/.test(k))?.slice(4)
 if(last&&/^[a-f0-9]{32}$/.test(last))m.insertAdjacentHTML('beforeend',btn('回到上次的房间', "enter('"+last+"')"))}catch{}
}
