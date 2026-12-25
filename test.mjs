import app from './worker/index.js'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
let db=new DatabaseSync(':memory:')
let DB={prepare(sql){let st=db.prepare(sql),args=[];return {bind(...a){args=a;return this},first(){return st.get(...args)},run(){return {meta:st.run(...args)}}}}}
let call=async(k,op='read',word='',round=0,game=1)=> (await app.fetch(new Request('https://game/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:k.repeat(32),id:'0'.repeat(32),op,word,round,game})}),{DB})).json()
assert.equal((await call('a','create')).joined,false)
assert.equal((await call('b','join')).i,1)
assert.ok((await call('c','join')).error)
await call('a','word','上班')
assert.equal(JSON.stringify(await call('b')).includes('上班'),false)
assert.equal((await call('a','join')).own,'上班')
await call('b','word','自由')
await call('b','word','自由')
assert.equal((await call('a')).own,'')
await Promise.all([call('a','word','海',1),call('b','word','海',1)])
assert.deepEqual((await call('b')).h,[['上班','自由'],['海','海']])
await call('b','again');assert.equal((await call('a','again')).game,2)
for(let i=0;i<12;i++)await Promise.all([call('a','word','左',i,2),call('b','word','右',i,2)])
assert.equal((await call('a')).h.length,12)
console.log('PASS')
import vm from 'node:vm'
import fs from 'node:fs'
function client(search=''){
 let main={querySelector(){return {}},querySelectorAll:()=>[]},c=vm.createContext({ROOM_SERVER:true,document:{querySelector:()=>main},location:{origin:'https://game',search},history:{replaceState(){}},URLSearchParams,crypto,AbortController,scrollTo(){},clearTimeout(){},setTimeout(){},fetch:(p,o)=>app.fetch(new Request('https://game'+p,o),{DB})})
 let run=s=>vm.runInContext(s,c)
 for(let f of ['fold.js','lexicon.js','analysis.js','index.html','live.js']){let s=fs.readFileSync('docs/'+f,'utf8');run(f==='index.html'?s.split('<script>')[1].split('</script>')[0]:s)}
 return {run,main}
}
let a=client();a.run('enter()');await new Promise(r=>setImmediate(r));let b=client('?room='+a.run('room'))
await b.run("sync('join')");await a.run('sync()')
for(let x of [a,b])await x.run("sync('word','同频')")
await a.run('sync()')
for(let x of [a,b])assert.match(x.main.innerHTML,/碰上啦/)
console.log('client PASS')
assert.equal((await call('a','again','',12,2)).again[0],false)
for(let i=12;i<100;i++)await Promise.all([call('a','word','左',i,2),call('b','word','右',i,2)])
assert.equal((await call('a')).h.length,100)
for(let k of ['a','b'])await call(k,'word','归来',100,2)
assert.equal((await call('a','again','',101,2)).again[0],true)
for(let x of [a,b])await x.run("sync('again')")
await a.run("sync()")
for(let i=0;i<16;i++){
 let [l,r]=[['A','B'],['Ａ','A'],['雨 天','雨天'],['旅行','旅游']][i%4]
 await Promise.all([a.run("sync('word','"+l+"')"),b.run("sync('word','"+r+"')")])
 await Promise.all([a.run("sync()"),b.run("sync()")])
 for(let x of [a,b]){
  assert.match(x.main.innerHTML,new RegExp('第 '+(i+2)+' 轮'))
  assert.doesNotMatch(x.main.innerHTML,/本局性格|碰上啦/)
 }
}
for(let x of [a,b])await x.run("sync('word','云')")
await a.run('sync()')
for(let x of [a,b]){
 assert.match(x.main.innerHTML,/第 17 轮，碰上啦/)
 assert.equal(x.main.innerHTML.match(/本局性格/g).length,2)
}
let c=client()
c.run("h=Array.from({length:100},()=>['茶','水']);reveal()")
assert.match(c.main.innerHTML,/开始下一轮/)
c.run("h.push(['茶水','茶水']);reveal()")
assert.match(c.main.innerHTML,/第 101 轮，碰上啦/)
c.run('demo()')
assert.doesNotMatch(c.run("insights([['<img>','<img>']])"),/<img>/)
console.log('PASS online 12->13, 16->17, 100->101, pass-and-play, exact match, portraits')
assert.equal((c.main.innerHTML.match(/class="portrait (orange|purple)"/g)||[]).length,2)
for(const text of ['荣格的四种心理功能','原型：','认知方式对照','给朋友的相处建议','大五人格线索','用乔哈里视窗聊一聊'])assert.ok(c.main.innerHTML.includes(text),text)
assert.equal(c.run("insights([['花','草']])"),'')
// 相同词判断：大小写与繁简相同，空格、全半角、近义词不同
for(const [x,y] of [['Love','lOVE'],['ａ','Ａ'],['臺灣','台湾'],['頭髮','头发'],['後來','后来'],['裏面','裡面'],['憂鬱','忧郁'],['著急','着急']])assert.equal(c.run(`sameWord('${x}','${y}')`),true,x+y)
for(const [x,y] of [['A','Ａ'],['雨 天','雨天'],['旅行','旅游'],['未来','末来']])assert.equal(c.run(`sameWord('${x}','${y}')`),false,x+y)
// 繁体、英文大小写不影响分析
assert.equal(c.run("insights([['旅遊','LOVE'],['夢想','夢想']])").replaceAll('旅遊','旅游').replaceAll('夢想','梦想').replaceAll('LOVE','love'),c.run("insights([['旅游','love'],['梦想','梦想']])"))
// 每种功能都能成为主导，补充回答会改变结果
const lead=(w,clue='')=>c.run(`insights([['${w[0]}','甲'],['${w[1]}','乙'],['${w[2]}','${w[2]}']],{clues:['${clue}','']})`).match(/<h2>(.*?)<\/h2>/)[1]
assert.match(lead(['预算','计划','钱']),/思考/)
assert.match(lead(['开心','爱情','想念']),/情感/)
assert.match(lead(['咖啡','桌子','红色']),/感觉/)
assert.match(lead(['宇宙','梦想','魔法']),/直觉/)
assert.match(lead(['预算','计划','钱'],'222'),/情感/)
// 词典不认识的词：先提示线索不足，回答后给出结果
assert.match(lead(['呃呃','嘟嘟','哒哒']),/等待补充线索/)
assert.match(lead(['呃呃','嘟嘟','哒哒'],'100'),/感觉/)
// 联机时只能回答自己的问题
const own=c.run("insights([['甲','乙'],['云','云']],{me:1})")
assert.match(own,/answerClue\(1,/);assert.doesNotMatch(own,/answerClue\(0,/)
assert.doesNotMatch(c.run("insights([['<img src=x>','<b>'],['呃<i>','呃<i>']])"),/<img|<b>|<i>/)
console.log('profile PASS')
let staticClient=client()
staticClient.run("globalThis.ROOM_SERVER=false;location.pathname='/wordhug/';home()")
assert.doesNotMatch(staticClient.main.innerHTML,/创建房间/)
assert.match(staticClient.main.innerHTML,/传手机玩/)
assert.match(staticClient.run("globalThis.ONLINE_HOME='https://example.org/';onlineButton()"),/前往联机版/)
console.log('Pages PASS')

// 服务器：大小写与繁简相同即揭晓；补充回答只在揭晓后接受，新一局清空
{
 const id='1'.repeat(32),req=async(k,op,word='',round=0,game=1)=>(await app.fetch(new Request('https://game/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:k.repeat(32),id,op,word,round,game})}),{DB})).json()
 await req('a','create');await req('b','join')
 assert.deepEqual((await req('a','clue','120')).clue,['',''])
 await req('a','word','Cat');await req('b','word','臺北')
 await req('a','word','貓',1);await req('b','word','猫',1)
 assert.deepEqual((await req('a','clue','120')).clue,['120',''])
 assert.deepEqual((await req('a','clue','9<x')).clue,['120',''])
 assert.deepEqual((await req('b','clue','400')).clue,['120','400'])
 assert.deepEqual((await req('b','read')).h.at(-1),['貓','猫'])
 await req('a','again');const next=await req('b','again')
 assert.equal(next.game,2);assert.deepEqual(next.clue,['',''])
 console.log('identical words and clues PASS')
}

// 时间限制：回合 3 分钟、房间 60 分钟、邀请 30 分钟；互选称呼在双方都选好前保密
{
 const real=Date.now;let skip=0;Date.now=()=>real()+skip
 const MIN=60000,room=n=>{const id=String(n).repeat(32);return async(k,op='read',word='',round=0,game=1)=>(await app.fetch(new Request('https://game/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:k.repeat(32),id,op,word,round,game})}),{DB})).json()}
 let r=room(2);await r('a','create');skip+=29*MIN;assert.equal((await r('a')).joined,false)
 assert.equal((await r('b','join')).joined,true)
 await r('a','word','海');skip+=3*MIN-1000;assert.ok(!(await r('a')).closed)
 skip+=2000;let end=await r('b','word','山');assert.ok(end.closed);assert.match(end.error,/3 分钟/);assert.ok((await r('a')).closed)
 r=room(3);await r('a','create');skip+=31*MIN;end=await r('b','join');assert.ok(end.closed);assert.match(end.error,/30 分钟/)
 r=room(4);await r('a','create');await r('b','join')
 for(let i=0;i<29;i++){skip+=2*MIN;await r('a','word','左',i);assert.equal((await r('b','word','右',i)).h.length,i+1)}
 skip+=2*MIN+1000;end=await r('a');assert.ok(end.closed);assert.match(end.error,/60 分钟/)
 r=room(5);await r('a','create');await r('b','join');await r('a','bond','1');assert.deepEqual((await r('a')).bond,['',''])
 await r('a','word','云');await r('b','word','云');skip+=10*MIN;assert.ok(!(await r('a')).closed) // 出结果后不计回合时间
 await r('a','bond','9');await r('a','bond','2');let view=await r('b');assert.deepEqual(view.bond,['','']);assert.equal(view.picked,true)
 await r('b','bond','8');assert.deepEqual((await r('a')).bond,['2','8']);await r('a','bond','3');assert.deepEqual((await r('b')).bond,['2','8'])
 await r('a','again');view=await r('b','again');assert.equal(view.game,2);assert.deepEqual(view.bond,['','']);assert.ok(view.turnLeft>179000)
 skip+=51*MIN;assert.match((await r('a')).error,/3 分钟|60 分钟/)
 Date.now=real
 const two=c.run("insights([['旅行','爱情'],['云','云']],{bonds:['1','2']})");assert.match(two,/你是我的守护者/);assert.match(two,/你是我的聆听者/)
 assert.doesNotMatch(c.run("insights([['旅行','爱情'],['云','云']],{bonds:['1','']})"),/你是我的|aria-pressed="true"/)
 c.run('home()');assert.match(c.main.innerHTML,/每回合 3 分钟/);assert.match(c.main.innerHTML,/每个房间 60 分钟/)
 console.log('time limits and bonds PASS')
}
