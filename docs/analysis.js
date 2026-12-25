// 结果分析。全部在浏览器本地运行，不调用模型。
// insights(rows,{clues,me,demo}) 返回结果页 HTML。
// rows：[[橘花花的词, 紫团子的词], …]；clues：两人对“当时怎么想到的”的回答；me：0 或 1 表示联机座位，-1 表示同屏。
const insights=(()=>{
const NAMES=['橘花花','紫团子'],TONE=['orange','purple']
const q=w=>'「'+esc(w)+'」',clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),sum=a=>a.reduce((x,y)=>x+y,0)

/* ---------- 词语归类 ---------- */
const LEX=THEMES.map(t=>({zh:t.w.split(' ').map(foldWord),ch:new Set(foldWord(t.c)),en:new Set(t.en.split(' '))}))
const HAN=/\p{Script=Han}/u
const stems=t=>[t,t.replace(/ies$/,'y'),t.replace(/es$/,''),t.replace(/s$/,''),t.replace(/l?ing$/,''),t.replace(/ing$/,'e')]
function classify(word){
 const w=foldWord(word).trim()
 let best=null
 LEX.forEach((l,t)=>l.zh.forEach(z=>{
  // 单字和英文词条只做整词匹配，避免“大学”被识别成“大”
  const hit=z===w||(z.length>1&&HAN.test(z)&&w.includes(z))
  if(hit&&(!best||z.length>best.len))best={t,len:z.length,v:1}
 }))
 if(best)return best
 const tokens=w.match(/[a-z]+/g)||[]
 for(const tk of tokens.reverse())for(const s of stems(tk)){const t=LEX.findIndex(l=>l.en.has(s));if(t>=0)return {t,v:1}}
 // 中文词的中心字通常在后面，所以从最后一个字往前找
 for(const c of Array.from(w).reverse()){const t=LEX.findIndex(l=>l.ch.has(c));if(t>=0)return {t,v:Array.from(w).length===1?1:.5}}
 return null
}
const units=w=>{const f=foldWord(w);return new Set([...(f.match(/\p{Script=Han}/gu)||[]),...(f.match(/[a-z]{3,}/g)||[])])}
const shares=(x,y)=>{const u=units(y);return [...units(x)].some(c=>u.has(c))}

/* ---------- 说明文字 ---------- */
const FN={
 T:{n:'思考',d:'条件、因果、方法',opp:'F'},
 F:{n:'情感',d:'感受、关系、价值',opp:'T'},
 S:{n:'感觉',d:'具体事物、经验',opp:'N'},
 N:{n:'直觉',d:'含义、可能性',opp:'S'}}
const TYPES={
 T1:['外倾思考型','看到一个词，你倾向于先想它怎么运作、需要什么条件、会带来什么结果。你信任事实和可以执行的步骤，也愿意把自己的推理讲出来。','能把模糊的想法变成具体做法，讨论问题时条理清楚。','讨论进入细节后，可能会忽略对方当时的心情。'],
 'T-1':['内倾思考型','你倾向于先在心里弄清概念之间的关系，再给出答案。你更在意一个说法是否准确，不急着让别人马上同意。','能独立思考，容易发现一个说法里不一致的地方。','推理过程常常没有说出来，别人只听到结论，会觉得突然。'],
 T0:['思考型','你倾向于用条件、因果和方法来连接两个词。面对问题时，你会先找原因和可行的做法。','能把问题拆开，逐项处理。','可能较晚才注意到自己和对方的感受。'],
 F1:['外倾情感型','你倾向于从人和关系的角度理解词语，会想到一个词给大家带来的感受。你通常能较快察觉气氛的变化，并愿意作出回应。','能让别人感到被理解，适合协调不同的意见。','照顾别人的期待时，可能会晚一点才说出自己的需要。'],
 'F-1':['内倾情感型','你有清楚的个人好恶和价值判断，只是不一定会立刻说出来。一个词常常先引起你内心的感受，然后才变成答案。','对重要的人和事投入很深，知道什么对自己有意义。','别人不一定看得出你在意什么，需要你直接告诉他们。'],
 F0:['情感型','你倾向于先判断一件事对人意味着什么、值不值得在意。你的联想常常与感受和关系有关。','重视人的处境，做决定时会考虑每个人的感受。','遇到需要取舍的事，可能会因为顾虑关系而拖延。'],
 S1:['外倾感觉型','你注意眼前真实存在的东西，例如食物、地点和正在做的事。你的联想多来自亲身经验，喜欢直接参与和尝试。','观察细致，适应现场变化较快，懂得享受当下。','对暂时看不到结果的长期计划，可能缺少耐心。'],
 'S-1':['内倾感觉型','你会记住事物留给自己的具体印象。同一个词会让你想起自己的记忆、习惯和身体感受，别人未必有同样的画面。','记得细节，重视稳定和熟悉的做法，做事可靠。','遇到突然的改变时，需要多一点时间适应。'],
 S0:['感觉型','你倾向于从看得见、摸得着的事物出发。比起抽象的概念，具体的场景更容易让你产生联想。','描述清楚，关注事实和细节。','可能会较少谈到事情背后的含义或长远变化。'],
 N1:['外倾直觉型','你容易从一个词想到多种可能，并很快转到新的话题。你对新的人、地方和想法感兴趣，喜欢先尝试再调整。','想法多，能发现别人没注意到的联系。','同时开始的事情较多，后续的细节可能没有人跟进。'],
 'N-1':['内倾直觉型','你容易从具体的词想到背后的含义或长期的走向。你心里可能已经有一个完整的想法，但中间的步骤没有说出来。','能抓住主题，愿意思考长远的问题。','别人不一定跟得上你的联想，需要你补充中间的步骤。'],
 N0:['直觉型','你倾向于寻找词语背后的含义和可能性，不太停留在字面意思上。','能跳出眼前的信息，提出新的角度。','可能会跳过具体的事实和执行细节。']}
const GROW={
 T:'这一局里，你较少使用条件和因果来联想。做重要决定时，可以把理由、代价和备选方案写下来再选。',
 F:'这一局里，你较少从感受和关系出发。讨论事情时，可以多问一句“这件事让你感觉怎么样”，也说说自己的感受。',
 S:'这一局里，你较少想到具体的事物和经验。有了想法以后，可以补上时间、地点和第一步要做的事。',
 N:'这一局里，你较少离开眼前的事物去想含义和可能性。可以试着问自己：如果没有限制，还可以怎么做？'}
const CARE={
 T:['先说明背景和目的，TA 更容易进入讨论。','先听 TA 讲完事情经过，再问要不要一起想办法。','给出理由和例子，对事不对人。'],
 F:['先聊近况和感受，再谈具体的事情。','先承认 TA 的感受，不要马上给建议。','先说明你在意这段关系，再说不同的看法。'],
 S:['讲具体的例子、时间和地点，少用笼统的说法。','陪 TA 做一件具体的事，例如吃饭或散步。','拿出实际发生的例子来谈，一次只谈一件事。'],
 N:['给 TA 留出讨论各种可能的时间，不要太早要求定论。','问问 TA 怎么看这件事的意义，以及以后想怎么做。','先谈共同的目标，再谈做法上的差别。']}
const ARCH={
 天真者:['希望生活安心、简单','你容易留意让人安心的事物，例如自然、节日、休息或家。','可能会回避令人不快的信息，等问题变大才处理。'],
 凡人:['希望有归属感','你重视日常生活和身边的人，说的话容易让人产生共鸣。','为了合群，可能会把自己不同的意见藏起来。'],
 英雄:['希望证明自己的能力','你重视通过行动取得结果。','可能不愿承认自己累了，或不习惯请人帮忙。'],
 照顾者:['希望照顾和保护别人','你会留意别人的处境。','可能把别人的事放在前面，忽略自己的休息。'],
 探索者:['希望保有自由和新的体验','你愿意尝试没去过的方向。','遇到重复或受约束的情况，可能会想离开。'],
 反抗者:['希望改变不合理的规则','你不愿意接受理所当然的说法。','反对得太快时，别人可能听不到你真正想要的东西。'],
 爱人者:['希望建立亲密的联系','你重视投入和亲近。','可能过于在意对方的反应。'],
 创造者:['希望做出有个人特点的东西','你重视表达自己的看法。','可能因为要求太高，迟迟不愿意给别人看。'],
 愚者:['希望享受当下、让气氛轻松','你会主动寻找有趣的部分。','可能用玩笑带过需要认真谈的事。'],
 智者:['希望弄清事情的真相','你习惯先理解再行动。','可能想得太久，错过行动的时机。'],
 魔法师:['希望把想象变成现实','你相信事情可以变得不同。','可能低估实现想法所需要的时间和资源。'],
 统治者:['希望事情有秩序、可以掌握','你重视稳定和结果。','可能管得太细，不放心把事情交给别人。']}
const PAIRS={
 TT:['两个重视逻辑的人','你们都会先看原因和做法，讨论问题时效率高。','两人都可能急着解决问题，忘记先问对方的感受。'],
 FF:['两个重视感受的人','你们都会留意对方的心情，容易觉得被理解。','两人都可能因为怕对方不高兴，把不满放在心里。'],
 SS:['两个重视具体经验的人','你们都从真实的事物出发，容易在吃什么、玩什么、怎么做上达成一致。','两人都可能停在熟悉的选择里，较少讨论长远的变化。'],
 NN:['两个重视可能性的人','你们都喜欢谈含义和新想法，一个话题可以延伸很远。','想法多而执行少时，需要有人负责写下具体的安排。'],
 TF:['一个先看条件，一个先看感受','你们关注同一件事的不同方面。一方能理清做法，另一方能照顾到人的处境。','一方讲道理时，另一方可能觉得没有被理解。可以约定先听完感受，再讨论办法。'],
 SN:['一个先看事实，一个先看可能','一方提供细节和经验，另一方提供新的角度，合作时信息更完整。','一方会觉得对方不切实际，另一方会觉得对方想得太窄。可以先列事实，再各提一个新想法。'],
 TS:['一个重视推理，一个重视经验','你们都比较务实，一方分析原因，一方提供实际例子。','两人都可能较少谈感受。遇到压力时，可以主动说出自己的心情。'],
 TN:['一个找方法，一个找可能','一方提出新的方向，另一方判断怎样实现，适合一起策划事情。','讨论可能停留在概念上。结束前可以定一个具体的下一步。'],
 FS:['一个重视感受，一个重视体验','你们容易通过共同的活动增进感情，例如一起吃饭或出门。','较难的问题可能被轻松的活动盖过去，需要专门留时间谈。'],
 FN:['一个重视感受，一个重视含义','你们容易谈到比较深的话题，例如关系、理想和生活的意义。','两人都可能较少考虑预算、时间等现实条件。']}
const pairKey=(x,y)=>PAIRS[x+y]?x+y:y+x
const AXES=[
 {k:'abs',l:'具体',r:'抽象',b:'解释水平理论把思考分为具体和抽象两种水平。',lo:'你多用具体的人、物和场景来联想，表达容易让人听懂。',hi:'你多用概念和感受来概括两个词，关注它们的共同含义。'},
 {k:'div',l:'集中',r:'多样',b:'吉尔福德区分了聚合思维和发散思维。',lo:'你的词集中在少数几个主题上，会沿着一条思路继续想。',hi:'你的词分布在多个主题上，会从不同方向寻找联系。'},
 {k:'jump',l:'逐步延伸',r:'大幅跳跃',b:'梅德尼克的远距联想理论关注两个概念之间的距离。',lo:'你的新词多与上一轮的字或主题直接相关，思路连贯，容易跟上。',hi:'你的新词常常离开上一轮的字和主题，会找到较远的联系。'},
 {k:'toward',l:'沿用自己的思路',r:'靠近搭档的思路',b:'沟通适应理论研究人们怎样在交流中向对方靠近。',lo:'你更常延续自己上一轮的词，对自己的方向比较有把握。',hi:'你更常接着搭档的词往下想，会主动调整来配合对方。'}]
const BIG=[['O','开放性','对新经验、艺术和观念的兴趣'],['C','尽责性','对目标、计划和条件的重视'],['E','外向性','对人群、活动和刺激的兴趣'],['A','宜人性','对关系和配合的重视'],['N','情绪敏感度','对情绪和身体状态的留意']]
const ASK=['想到了具体的画面或经历','心里先有了感受','分析了两个词的因果或条件','突然想到，或想到背后的含义','在猜搭档会写什么']
const ASK_FN=['S','F','T','N',null]

/* ---------- 单人分析 ---------- */
// 选三个最值得追问的轮次：优先选词典不认识的词，其次均匀分布
function slots(rows,k){
 const n=rows.length
 if(n===1)return [0]
 const seen=new Set(),c=[]
 for(let i=0;i<n;i++){const f=foldWord(rows[i][k]);if(!seen.has(f)){seen.add(f);c.push(i)}}
 const inner=c.filter(i=>i>0),unknown=inner.filter(i=>!classify(rows[i][k])),known=inner.filter(i=>!unknown.includes(i)),pick=unknown.slice(0,3)
 for(const f of [.5,0,.99,.25,.75]){if(pick.length>=3||!known.length)break;const i=known[Math.floor(f*known.length)];if(!pick.includes(i))pick.push(i)}
 if(pick.length<3&&!pick.includes(0))pick.push(0)
 return pick.sort((a,b)=>a-b)
}
function study(rows,k,clue){
 const n=rows.length,tags=rows.map(r=>r.map(classify)),fn={T:0,F:0,S:0,N:0},big={O:[],C:[],E:[],A:[],N:[]},arch={},archEv={},byTheme=new Map(),seen=new Map(),unknown=[],ev=[]
 let att=0,abs=0,W=0
 rows.forEach((r,i)=>{
  const key=foldWord(r[k]),t=tags[i][k]
  if(seen.has(key)){seen.get(key).push(i);return}
  seen.set(key,[i])
  if(!t){unknown.push(i);return}
  const th=THEMES[t.t],v=t.v*(n>1&&i===n-1?.5:1) // 最后的共同答案两人相同，权重减半
  W+=v;ev.push({i,t:t.t,v})
  for(const f in th.f)fn[f]+=th.f[f]*v
  att+=th.e*v;abs+=th.a*v
  for(const b of th.o)big[b].push(i)
  th.r.forEach((a,j)=>{arch[a]=(arch[a]||0)+v*(j?.6:1);(archEv[a]=archEv[a]||[]).push(i)})
  byTheme.set(t.t,[...(byTheme.get(t.t)||[]),i])
 })
 // 逐轮联想类型，参考荣格词语联想实验对反应方式的分类
 const moves={borrow:[],keep:[],glyph:[],same:[],cross:[],open:[]}
 let toward=0,partnerMoves=[]
 const past=n?new Set([foldWord(rows[0][k])]):new Set()
 for(let i=1;i<n;i++){
  const w=rows[i][k],own=rows[i-1][k],par=rows[i-1][1-k],c=tags[i][k]?.t,co=tags[i-1][k]?.t,cp=tags[i-1][1-k]?.t
  let type,dir=0
  if(sameWord(w,par)){type='borrow';dir=1}
  else if(past.has(foldWord(w))){type='keep';dir=-1}
  else if(shares(w,own)||shares(w,par)){type='glyph';dir=shares(w,par)-shares(w,own)}
  else if(c!==undefined&&(c===co||c===cp)){type='same';dir=(c===cp)-(c===co)}
  else type=c===undefined?'open':'cross'
  moves[type].push(i);toward+=dir;if(dir>0)partnerMoves.push(i)
  past.add(foldWord(w))
 }
 const m=Math.max(0,n-1),slot=slots(rows,k);let answered=0
 slot.forEach((i,s)=>{
  const a=Number(clue[s]||0)
  if(!a)return
  answered++
  const f=ASK_FN[a-1]
  if(f)fn[f]+=2;else{att+=1;toward+=1}
 })
 const total=sum(Object.values(fn)),known=ev.length,score=known+answered*2
 const share={};for(const f in fn)share[f]=total?fn[f]/total:0
 const order=Object.keys(fn).sort((a,b)=>share[b]-share[a])
 const e=att/(W+1),att3=e>.12?1:e<-.12?-1:0
 const tie=total>0&&share[order[0]]-share[order[1]]<.04
 const kinds=byTheme.size
 const axes={
  abs:known?50+50*clamp(abs/(W+1),-1,1):null,
  div:known>=2?100*(kinds-1+.5)/(known-1+1):null,
  jump:m>=2?100*(moves.cross.length+moves.open.length+.5)/(m+1):null,
  toward:m>=2||answered?50+50*clamp(toward/(m+1),-1,1):null}
 const archetype=Object.keys(arch).sort((a,b)=>arch[b]-arch[a])[0]
 const motifs=[...byTheme].filter(x=>x[1].length>=2).sort((a,b)=>b[1].length-a[1].length)
 const repeats=[...seen.values()].filter(v=>v.length>1&&!(v.length===2&&v[1]===n-1&&v[0]===n-2))
 return {k,n,m,tags,fn,share,order,tie,att:att3,total,known,score,unknown,ev,byTheme,moves,partnerMoves,axes,archetype,archEv,motifs,repeats,big,slot,answered,seen,
  type:total?TYPES[order[0]+(tie?0:att3)]:null}
}

/* ---------- 双人关系 ---------- */
// 名称、给对方带来的、想对 TA 说的话、可以一起做的小事。顺序对应选项 1 到 8
const ROLES=[
 ['守护者','先想到人和感受，愿意站到对方身边','谢谢你总是顾着我的感受，有你在我很安心。','问问 TA 最近有没有累的时候，然后替 TA 分担一件小事。'],
 ['聆听者','把感受放在心里慢慢体会，能接住没说完的话','谢谢你愿意听我说，跟你讲话不用假装没事。','留十分钟只听 TA 说，不打断，也不急着给建议。'],
 ['军师','先看条件和办法，能陪对方把难题拆开','谢谢你在我没主意的时候，陪我一起想办法。','请 TA 说一件拿不定主意的事，一起列出两个选择。'],
 ['解忧者','安静地把事情想清楚，让混乱变得有头绪','谢谢你帮我把心里的一团乱理清楚。','把自己最近想明白的一件事讲给 TA 听，也说说是怎么想通的。'],
 ['同行者','留意眼前真实的快乐，会拉着对方一起去体验','谢谢你陪我去做那些小事，平常的日子也变得好玩。','约 TA 去吃一样东西或走一段路，这周就去。'],
 ['避风港','记得细节，也珍惜熟悉的一切，让人觉得踏实','谢谢你一直都在，想到你我就觉得踏实。','说出一件自己一直记得、TA 可能已经忘了的小事。'],
 ['点灯人','总能想到新的可能，让对方看见别的路','谢谢你让我看见，原来事情还可以这样。','跟 TA 说一件 TA 能做到、但还没试过的事。'],
 ['知音','会去想词语背后的意思，也容易懂对方没说出口的话','谢谢你懂我，有些话不用说完你就明白。','告诉 TA，哪句话或哪件事让自己觉得被懂得。']]
const ROLE_AT={F:0,T:2,S:4,N:6}
// 主导功能决定大类，内外倾决定其中一种；内外倾不明显时，看这一局是否常靠近搭档。两人结果相同时，第二位换成同类的另一种
function rolesOf(P){
 const r=P.map(p=>ROLE_AT[p.order[0]]+((p.att||((p.axes.toward??50)>50?-1:1))<0?1:0))
 if(r[0]===r[1])r[1]^=1
 return r
}
function relation(rows,P,o){
 const names=o.me>=0?NAMES.map((n,k)=>k===o.me?'你':'TA'):NAMES,both=P.every(p=>p.type),r=rolesOf(P),picks=(o.bonds||['','']).map(Number)
 let out='<section class="portrait bond"><h3>你们是彼此的谁</h3>'
 const order=o.me===1?[1,0]:[0,1]
 if(both){
  out+=order.map(k=>{
   const p=P[k],R=ROLES[r[k]],top=p.order[0],why=p.ev.filter(e=>(THEMES[e.t].f[top]||0)>0).sort((a,b)=>b.v-a.v).slice(0,2).map(e=>e.i).sort((a,b)=>a-b)
   return '<div class="is p'+k+'"><p class="role">'+names[k]+'是'+names[1-k]+'的'+R[0]+'</p><p>这一局里，'+names[k]+R[1]+'。</p>'+(why.length?'<small>来自'+why.map(i=>cite(rows,k,i)).join('、')+'</small>':'')+'</div>'
  }).join('')
  out+='<h4>送给彼此的小任务</h4><ul>'+order.map(k=>'<li><strong>'+names[k]+'：</strong>'+(o.me===1-k?ROLES[r[k]][3].replace(/ ?TA ?/g,'你'):ROLES[r[k]][3])+'</li>').join('')+'</ul>'
 }else out+='<p>这一局的线索还不够判断。先回答下面的补充问题，这里会给出你们的关系。</p>'
 if(o.demo)return out+'</section>'
 out+='<h4>在你心里，TA 是你的谁？</h4>'
 if(picks.every(Boolean)){
  const said=k=>ROLES[picks[k]-1]
  out+='<p>两人都选好了，一起揭晓：</p>'+order.map(k=>'<div class="is p'+k+'"><small>'+names[k]+'想对'+names[1-k]+'说</small><p class="role">你是我的'+said(k)[0]+'</p><p>'+said(k)[2]+'</p></div>').join('')
  const hit=both?[0,1].filter(k=>picks[k]-1===r[1-k]).length:0
  return out+'<p>'+(picks[0]===picks[1]?'你们给了对方同一个位置，这也是一次“碰上”。':hit===2?'你们的选择都和这一局的结果一样。':hit?'有一个选择和这一局的结果一样。':'你们心里的答案和这一局的结果不同。说说看，是哪件事让你这样选？')+'</p></section>'
 }
 if(o.closed)return out+'<p>房间已关闭，这一局没有揭晓。你们可以当面告诉对方。</p></section>'
 const k=o.me>=0?o.me:picks[0]?1:0
 out+='<p>'+(o.me>=0?(picks[k]?'已选好，等 TA 选完一起揭晓。揭晓前可以修改。':o.wait?'TA 已经选好了，就等你。':'各选一个，两人都选好才会一起揭晓。'):k?'橘花花已经选好并藏起来了。请把手机交给紫团子来选。':'请橘花花先选，别让对方看到。两人都选好才会一起揭晓。')+'</p>'
 return out+'<div class="pick">'+ROLES.map((R,v)=>'<button type="button" data-ask="b'+k+v+'" aria-pressed="'+(picks[k]===v+1)+'" onclick="pickBond('+k+','+(v+1)+')">'+R[0]+'</button>').join('')+'</div></section>'
}

/* ---------- 组件 ---------- */
const bar=(label,desc,v,tone)=>'<div class="fn"><span>'+label+'<small>'+desc+'</small></span><div class="meter" role="img" aria-label="'+label+' '+Math.round(v*100)+'%"><u class="'+tone+'" style="width:'+Math.round(v*100)+'%"></u></div><em>'+Math.round(v*100)+'%</em></div>'
const fold=(title,body)=>'<details><summary>'+title+'</summary>'+body+'</details>'
const cite=(rows,k,i)=>'第 '+(i+1)+' 轮'+q(rows[i][k])
const level=p=>p.score<3?'线索较少':p.score<7?'线索中等':'线索较多'
const typeName=p=>!p.type?'等待补充线索':p.tie?FN[p.order[0]].n+'与'+FN[p.order[1]].n+'并列':p.type[0]

function hero(rows,P,me){
 const cell=p=>'<div class="'+TONE[p.k]+'"><small>'+NAMES[p.k]+(me===p.k?'（你）':'')+'</small><h2>'+typeName(p)+'</h2>'+(p.archetype?'<p>原型：'+p.archetype+'</p>':'')+'<p class="tags">'+p.order.filter(f=>p.share[f]>=.15).slice(0,3).map(f=>'<span>'+FN[f].n+' '+Math.round(p.share[f]*100)+'%</span>').join('')+'</p></div>'
 const ok=P.every(p=>p.type),pr=ok&&PAIRS[pairKey(P[0].order[0],P[1].order[0])]
 return '<section class="hero"><div class="duo">'+P.map(cell).join('')+'</div><p>'+(pr?'<strong>'+pr[0]+'</strong><br>':'')+rows.length+' 轮后，两人都想到了'+q(rows.at(-1)[0])+'</p></section>'
}
function questions(rows,p,opt,clue){
 if(opt.demo)return ''
 if(opt.me>=0&&opt.me!==p.k)return '<p class="tip">'+(p.answered?'TA 已回答 '+p.answered+' 个补充问题，结果已更新。':'TA 在自己的手机上回答补充问题后，这里会自动更新。')+'</p>'
 const body=p.slot.map((i,s)=>'<fieldset><legend>'+(i?'第 '+(i+1)+' 轮，从'+rows[i-1].map(q).join('和')+'想到'+q(rows[i][p.k])+'时：':'开局写下'+q(rows[0][p.k])+'时：')+'</legend>'+ASK.map((t,a)=>'<button type="button" data-ask="'+p.k+s+a+'" aria-pressed="'+(Number(clue[s])===a+1)+'" onclick="answerClue('+p.k+','+s+','+(a+1)+')">'+t+'</button>').join('')+'</fieldset>').join('')
 return '<div class="ask"><h4>回答 '+p.slot.length+' 个问题，让结果更贴近你</h4><small>词典只能识别主题，不知道你当时怎么想。你的回答会直接计入上面的结果，权重高于词典。'+(opt.me>=0?'回答会同步给搭档。':'请'+NAMES[p.k]+'本人回答。')+'</small>'+fold(p.answered?'已回答 '+p.answered+' / '+p.slot.length+'，可以修改':'开始回答',body)+'</div>'
}
function styleText(p){
 const list=AXES.filter(a=>p.axes[a.k]!==null).map(a=>({a,v:p.axes[a.k]})).sort((x,y)=>Math.abs(y.v-50)-Math.abs(x.v-50)).filter(o=>Math.abs(o.v-50)>=8).slice(0,2)
 return list.length?list.map(o=>'<p>'+(o.v<50?o.a.lo:o.a.hi)+'</p>').join(''):'<p>'+(p.n<3?'轮次较少，暂时看不出固定的思考方式。':'你在具体与抽象、坚持与配合之间比较平衡，会根据词语调整思路。')+'</p>'
}
function bigFive(rows,p){
 const rowsOut=BIG.map(([key,name,desc])=>{
  const list=[...p.big[key]]
  if(key==='A')for(const i of p.partnerMoves)if(!list.includes(i))list.push(i)
  const r=list.length/Math.max(3,p.seen.size),lv=r>=.4?'较多':r>=.15?'有一些':'较少'
  return '<tr><th>'+name+'<small>'+desc+'</small></th><td><strong>'+lv+'</strong>'+(list.length?'<small>'+[...new Set(list.map(i=>q(rows[i][p.k])))].slice(0,3).join('')+'</small>':'')+'</td></tr>'
 }).join('')
 return '<p>大五人格是目前心理学研究中使用较多的人格模型。下表只统计本局的词与哪些维度有关，不是量表得分。</p><table>'+rowsOut+'</table>'
}
function association(rows,p){
 const M=[['borrow','使用搭档刚说过的词'],['keep','重复自己说过的词'],['glyph','沿用上一轮的字'],['same','留在上一轮的主题'],['cross','转到另一个主题'],['open','词典未识别的联系']]
 let out='<p>荣格用词语联想实验观察人的反应方式。他会留意重复的词和反复出现的主题，因为它们可能与当事人在意的事有关。</p>'
 if(p.m)out+='<table>'+M.filter(x=>p.moves[x[0]].length).map(([key,name])=>'<tr><th>'+name+'</th><td><strong>'+p.moves[key].length+' 次</strong><small>'+p.moves[key].slice(0,2).map(i=>cite(rows,p.k,i)).join('、')+'</small></td></tr>').join('')+'</table>'
 if(p.motifs.length){const [t,v]=p.motifs[0];out+='<p>“'+THEMES[t].n+'”出现得最多，包括'+v.slice(0,4).map(i=>q(rows[i][p.k])).join('、')+'。最近的生活里，有没有与它相关的事？</p>'}
 if(p.repeats.length){const v=p.repeats[0];out+='<p>你在第 '+v.map(i=>i+1).join('、')+' 轮都写了'+q(rows[v[0]][p.k])+'。你是在坚持这个答案，还是它对你有特别的意义？</p>'}
 if(p.ev.length)out+='<small>识别到的主题：'+[...p.byTheme].map(([t,v])=>THEMES[t].n+'（'+v.map(i=>esc(rows[i][p.k])).join('、')+'）').join('；')+'。</small>'
 if(p.unknown.length)out+='<small>词典未识别：'+p.unknown.map(i=>q(rows[i][p.k])).join('')+'。这些词没有计入结果。</small>'
 return out
}
function portrait(rows,p,opt,clue){
 const top=p.order[0],aux=p.order[1],low=p.order[3],you=NAMES[p.k]
 let out='<section class="portrait '+TONE[p.k]+'"><small>'+you+(opt.me===p.k?'（你）':'')+' · 本局性格倾向 · '+level(p)+'</small>'
 if(!p.type)return out+'<h3>还不能判断倾向</h3><p>词典没有识别出这些词的主题：'+p.unknown.map(i=>q(rows[i][p.k])).join('')+'。回答下面的问题后，这里会给出分析。</p>'+questions(rows,p,opt,clue)+fold('联想记录',association(rows,p))+'</section>'
 const top2=p.ev.map(o=>({i:o.i,s:(THEMES[o.t].f[top]||0)*o.v})).filter(o=>o.s>0).sort((a,b)=>b.s-a.s).slice(0,3).map(o=>o.i).sort((a,b)=>a-b)
 out+='<h3>'+typeName(p)+'</h3><p>'+p.type[1]+'</p>'
 if(p.tie)out+='<p>'+FN[aux].n+'的线索与'+FN[top].n+'差不多，你也会关注'+FN[aux].d+'。</p>'
 else if(p.share[aux]>=.2)out+='<p>辅助功能是'+FN[aux].n+'，说明你也会关注'+FN[aux].d+'。</p>'
 if(top2.length)out+='<p class="tip">主要依据：'+top2.map(i=>cite(rows,p.k,i)).join('、')+(p.answered?'，以及你的 '+p.answered+' 个回答':'')+'</p>'
 else if(p.answered)out+='<p class="tip">主要依据：你的 '+p.answered+' 个回答</p>'
 out+='<h4>荣格的四种心理功能</h4>'+p.order.map(f=>bar(FN[f].n,FN[f].d,p.share[f],TONE[p.k])).join('')
 out+=questions(rows,p,opt,clue)
 out+='<h4>优势</h4><p>'+p.type[2]+'</p><h4>容易忽略的地方</h4><p>'+p.type[3]+'</p>'
 if(p.score>=3)out+='<p>'+GROW[FN[top].opp!==aux&&p.share[FN[top].opp]<.2?FN[top].opp:low]+'</p>'
 if(p.archetype){const a=ARCH[p.archetype];out+='<h4>原型：'+p.archetype+'</h4><p>核心动机：'+a[0]+'。'+a[1]+'</p><small>相关的词：'+p.archEv[p.archetype].slice(0,4).map(i=>q(rows[i][p.k])).join('')+'</small><p>阴影（自己不容易察觉的一面）：'+a[2]+'</p>'}
 out+='<h4>认知方式</h4>'+styleText(p)
 const c=CARE[top]
 out+='<h4>给朋友的相处建议</h4><ul><li><strong>聊天时：</strong>'+c[0]+'</li><li><strong>TA 心情不好时：</strong>'+c[1]+'</li><li><strong>意见不同时：</strong>'+c[2]+'</li>'+(p.att?'<li><strong>需要答复时：</strong>'+(p.att>0?'可以当面讨论，TA 习惯边说边想。':'提前告诉 TA，留一点独自考虑的时间。')+'</li>':'')+'</ul>'
 out+=fold('大五人格线索',bigFive(rows,p))+fold('词语联想记录',association(rows,p))
 return out+'</section>'
}

/* ---------- 双人分析 ---------- */
function together(rows,P){
 const n=rows.length,[A,B]=P,both=P.every(p=>p.type)
 let out='<section class="portrait"><h3>你们之间</h3>'
 if(both){const r=PAIRS[pairKey(A.order[0],B.order[0])];out+='<p><strong>'+r[0]+'。</strong>'+r[1]+'</p><p>'+r[2]+'</p>'}
 const ax=AXES.filter(a=>A.axes[a.k]!==null&&B.axes[a.k]!==null)
 if(ax.length){
  out+='<h4>认知方式对照</h4><div class="key"><span class="orange"></span>橘花花<span class="purple"></span>紫团子</div>'
  out+=ax.map(a=>'<div class="axis"><div class="ends"><span>'+a.l+'</span><span>'+a.r+'</span></div><div class="line" role="img" aria-label="'+a.l+'到'+a.r+'，橘花花 '+Math.round(A.axes[a.k])+'，紫团子 '+Math.round(B.axes[a.k])+'"><u class="orange" style="left:'+A.axes[a.k]+'%"></u><u class="purple" style="left:'+B.axes[a.k]+'%"></u></div></div>').join('')
  const g=ax.map(a=>({a,d:A.axes[a.k]-B.axes[a.k]})).sort((x,y)=>Math.abs(y.d)-Math.abs(x.d))[0]
  out+='<p>'+(Math.abs(g.d)>=12?'差别最大的一项：橘花花更偏向“'+(g.d<0?g.a.l:g.a.r)+'”，紫团子更偏向“'+(g.d<0?g.a.r:g.a.l)+'”。':'这几项都很接近，你们这一局的思考方式相似。')+'</p>'
 }
 if(n>2){
  const [x,y]=P.map(p=>p.partnerMoves.length)
  out+='<h4>谁在靠近谁</h4><p>橘花花有 '+x+' 次接着搭档的字或主题往下想，紫团子有 '+y+' 次。'+(x===y?(x?'两人的调整次数相同。':'两人大多沿着各自的方向走，最后仍然找到了同一个词。'):(x>y?NAMES[0]:NAMES[1])+'这一局作出的调整更多。')+'</p>'
 }
 const apart=[],near=[]
 for(let i=0;i<n-1;i++){const [x,y]=A.tags[i];if(x&&y)(x.t===y.t?near:apart).push(i)}
 if(apart.length||near.length){
  out+='<h4>值得回看的轮次</h4>'
  if(apart.length){const i=apart.find(i=>i>0)??apart[0];out+='<p><strong>想法不同：第 '+(i+1)+' 轮。</strong>'+(i?'面对同样的'+rows[i-1].map(q).join('和')+'，':'开局时，')+'橘花花写了'+q(rows[i][0])+'（'+THEMES[A.tags[i][0].t].n+'），紫团子写了'+q(rows[i][1])+'（'+THEMES[A.tags[i][1].t].n+'）。</p>'}
  if(near.length){const i=near.at(-1);out+='<p><strong>想法接近：第 '+(i+1)+' 轮。</strong>'+rows[i].map(q).join('和')+'都属于“'+THEMES[A.tags[i][0].t].n+'”。</p>'}
 }
 // 乔哈里视窗：把公开、盲点、隐藏、未知四个区域换成可以直接聊的问题
 const common=[...A.byTheme.keys()].filter(t=>B.byTheme.has(t)&&!(A.byTheme.get(t).every(i=>i===n-1)&&B.byTheme.get(t).every(i=>i===n-1)))
 const lowBoth=['T','F','S','N'].sort((f,g)=>(A.share[f]+B.share[f])-(A.share[g]+B.share[g]))[0]
 const jump=P.map(p=>p.moves.cross[0]??p.moves.open[0]??(n>1?n-1:0))
 const cell=(t,d,b)=>'<div><strong>'+t+'</strong><small>'+d+'</small><p>'+b+'</p></div>'
 out+='<h4>用乔哈里视窗聊一聊</h4><div class="johari">'
  +cell('公开区','双方都知道',common.length?'你们都想到了“'+common.slice(0,2).map(t=>THEMES[t].n).join('”和“')+'”。你们平时也常聊这些吗？':'你们的主题重合很少。各说一个自己最近常想的事。')
  +cell('盲点区','朋友看得到，自己未必知道','看完对方的结果，各说一个真实例子，证明哪一条说对了，哪一条说错了。')
  +cell('隐藏区','只有自己知道',P.map((p,k)=>NAMES[k]+'：说说'+(jump[k]?'第 '+(jump[k]+1)+' 轮':'开局')+'为什么写'+q(rows[jump[k]][k])+'。').join('<br>'))
  +cell('未知区','双方都还不清楚',both?'你们都较少用到'+FN[lowBoth].n+'（'+FN[lowBoth].d+'）。下一局可以都从这个角度想一轮。':'再玩一局，从一个没聊过的主题开始。')+'</div>'
 return out+'</section>'
}
const method='<section class="portrait"><details><summary>结果是怎么得出的</summary><p>程序把每个词归入 '+THEMES.length+' 个主题，再按固定规则换算成四种心理功能、内外倾和其他线索。同一个词只计一次，最后的共同答案权重减半。你们的补充回答权重更高。</p><p>“你们是彼此的谁”由主导功能和内外倾决定，是帮你们打开话题的游戏称呼，不是对关系的评判。</p><p>参考的理论：荣格的心理类型和词语联想实验、受荣格影响的十二原型、大五人格、吉尔福德的发散思维、梅德尼克的远距联想、解释水平理论、沟通适应理论和乔哈里视窗。</p><p>这些换算规则没有经过心理测量验证。一局游戏的词数很少，也会受到话题、心情和猜测对方的影响。百分比表示本局线索的分布，不代表你的长期性格，也不能用于诊断、招聘或评价他人。</p></details></section>'

return (rows,opt={})=>{
 if(!rows.length||!sameWord(rows.at(-1)[0],rows.at(-1)[1]))return ''
 const o={me:-1,demo:false,...opt},clues=opt.clues||['',''],P=[0,1].map(k=>study(rows,k,clues[k]||''))
 const first=o.me===1?1:0 // 联机时先显示自己的分析
 return hero(rows,P,o.me)+relation(rows,P,o)+portrait(rows,P[first],o,clues[first]||'')+portrait(rows,P[1-first],o,clues[1-first]||'')+together(rows,P)+method
}
})()

/* ---------- 补充问题 ---------- */
// clues[k] 是三位字符串，每位 0 表示未回答，1 到 5 对应选项。
let clues=['',''],clueGame=0
// bonds[k] 是第 k 位玩家为搭档选的称呼，1 到 8；bondWait 表示联机时搭档已经选好
let bonds=['',''],bondWait=false
function setClue(old,slot,value){const a=(old||'000').padEnd(3,'0').split('');a[slot]=String(value);return a.join('')}
function drawReport(){
 const box=document.querySelector('#report')
 if(!box)return
 const open=Array.from(box.querySelectorAll('details'),d=>d.open),focus=document.activeElement?.dataset?.ask
 const at=focus&&document.activeElement.getBoundingClientRect().top
 box.innerHTML=insights(h,{clues,bonds,wait:bondWait,closed:remote&&roomClosed,me:remote?side:-1})
 box.querySelectorAll('details').forEach((d,i)=>{d.open=!!open[i]})
 const el=focus&&box.querySelector('[data-ask="'+focus+'"]')
 if(el){el.focus({preventScroll:true});scrollBy(0,el.getBoundingClientRect().top-at)}
}
function answerClue(k,slot,value){
 clues[k]=setClue(clues[k],slot,value)
 drawReport()
 if(remote)sendClue(clues[k])
}
function pickBond(k,value){
 bonds[k]=String(value)
 drawReport()
 if(remote)sendBond(bonds[k])
}
