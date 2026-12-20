// Only course labels and counters belong here. Never store ASR transcripts or chat text.
function newStudy(){
  return {serial:0,items:[],voice:[],sections:[],help:{hint:0,review:0,listen:0},
    chat:{typed:0,quick:0,voice:0,answers:0,repeat:0,lesson:0,example:0,simplify:0,translate:0,ask:0}};
}
function captureStudy(change){
  if(revision>=0)return;
  const a=data.learning[unitAt().id]??=newStudy();
  const part=classroom?.lecture?.part||classroom?.board.part||board.part;
  const p=unitAt().parts.indexOf(part);
  a.sections??=[];
  const section=a.sections[p]??={pick:0,miss:0,oral:0,asked:0,song:0};
  change(a,section);
  a.serial++;
  a.updated=Date.now();
  save();
}
function studyChat(key){
  if(!classroom)return; // Free conversation on the map is not unit evidence.
  captureStudy((a,s)=>{
    a.chat[key]++;
    if(['typed','quick','voice'].includes(key)){a.chat[chatMode]++;s.asked++}
  });
}
const supportedTurns=new WeakSet();
function studyHelp(key){
  captureStudy(a=>a.help[key]++);
  if(key!=='listen')supportedTurns.add(board);
}
function studyVoice(text,result){
  captureStudy((a,s)=>{
    if(result!=='self')s.oral++;
    let row=a.voice.find(r=>r.text===text);
    if(!row)a.voice.push(row={text,top:0,alternate:0,miss:0,self:0});
    row[result]++;
  });
}
function studyPick(text,ok,other){
  const type=board.game.type;
  captureStudy((a,s)=>{
    s.pick++;
    if(!ok)s.miss++;
    let row=a.items.find(r=>r.text===text&&r.type===type);
    if(!row)a.items.push(row={type,text,ok:0,miss:0,first:0,firstOK:0,helped:0,muted:0,confusions:[]});
    const helped=supportedTurns.has(board)||board.reveal||type==='read'&&(!data.sound||!data.auto);
    if(!board.failedTargets?.includes(text)){
      row.first++;
      if(ok)row.firstOK++;
      if(ok&&!helped&&row.miss&&type!=='mole'&&type!=='build')row.rechecked=true;
    }
    if(helped)row.helped++;
    if(!data.sound)row.muted++;
    if(ok){
      row.ok++;
      supportedTurns.delete(board);
      if(board.failedTargets)board.failedTargets=board.failedTargets.filter(t=>t!==text);
    }else{
      row.miss++;
      row.rechecked=false;
      board.failedTargets??=[];
      if(!board.failedTargets.includes(text))board.failedTargets.push(text);
      if(other){
        let mistake=row.confusions.find(c=>c.text===other);
        if(!mistake)row.confusions.push(mistake={text:other,count:0});
        mistake.count++;
      }
    }
  });
}
const studyTotals=(rows,keys)=>Object.fromEntries(keys.map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]));
const pickTotals=rows=>studyTotals(rows,['ok','miss','first','firstOK','helped','muted']);
const fraction=(n,total)=>total?n+' / '+total+'（'+Math.round(n*100/total)+'%）':'暂无样本';
function unitEvidence(i){
  const u=schoolUnits[i],r=data.year[u.id],a=data.learning[u.id]||newStudy();
  const voice=studyTotals(a.voice,['top','alternate','miss','self']);
  const words=new Map(u.parts.flatMap(p=>p.words.map(([en,zh])=>[en,zh])));
  const vocab=Array.from(words,([en,zh])=>{
    const rows=a.items.filter(x=>x.text===en&&['match','read','hunt','mole','trail','count'].includes(x.type));
    const t=pickTotals(rows);
    // Three hits on a single moving target aren't three different tests of knowledge.
    const level=!rows.length?'未单测':t.miss?(rows.some(x=>x.miss&&!x.rechecked)?'建议复练':'再测答对'):rows.length>=2&&!t.helped?'多种题型答对':'证据有限';
    return {en,zh,level,...t};
  });
  const tasks=[...new Set(a.items.map(x=>x.type))].map(type=>({
    name:schoolGames[type][0],...pickTotals(a.items.filter(x=>x.type===type))
  }));
  const items=[
    ...a.items.map(x=>({task:schoolGames[x.type][0],text:x.text,miss:x.miss,hit:x.ok,help:x.helped,rechecked:x.rechecked,
      confused:x.confusions.slice().sort((x,y)=>y.count-x.count)[0]?.text})),
    ...a.voice.map(x=>({task:'语音匹配',text:x.text,miss:x.miss,hit:x.top+x.alternate,self:x.self}))
  ].sort((x,y)=>y.miss-x.miss||y.hit-x.hit);
  const sections=u.parts.map((p,j)=>({title:p.title,done:r.counts[j],total:p.games.length,...a.sections?.[j]}));
  return {u,r,a,words:vocab,voice,tasks,items,sections,total:pickTotals(a.items)};
}
const reportJobs=new Map(),reportErrors=new Map();
function completeUnitReport(i){
  const a=data.learning[schoolUnits[i].id];
  if(!a)return;
  a.completed=Date.now();save();
  if(configOn('llm')&&data.autoReport)generateReport(i);
}
function reportRequest(e){
  const {u,a,items,voice,tasks,words}=e;
  const evidence={单元:u.place,小节:e.sections,任务:tasks,口语:voice,问老师:a.chat,辅助:a.help,
    词汇:words.map(x=>[x.en,x.level,x.ok,x.miss]),练习:items.map((x,id)=>({id,...x}))};
  return {model:data.llm.model||aliModels.llm,stream:false,temperature:.2,messages:[
    {role:'system',content:`你是一年级英语教研老师。只根据提供的单元统计，为家长写简洁中立的中文学习报告。
任务 ok/miss 是点选正确/失误次数，firstOK/first 是首选正确/首选机会，helped 为带提示，muted 为静音。拼句按词块、打地鼠按点击计，勿当成独立知识点。confused 是常见误选。语音 top/alternate/miss 是首选匹配/仅候选匹配/未匹配，self 仅自主确认，识别受设备环境影响，不是发音评分。问老师仅有使用计数，ask 是普通互动，不能据此推测对话内容、学习态度或能力。
小节 done/total 为通关进度，pick/miss 为点击/失误次数，asked 为发言次数，oral 为语音样本数，song 为完成歌谣次数。rechecked 为曾失误后重新出题时无额外提示首选答对。区分历史失误和再测结果。指出有证据的表现、仍需验证的具体词句和家长可操作的复练方法。没有失误时建议换情境验证。证据不足明确说明。禁止虚构数值、进步趋势、等级、排名、性格、诊断或发音评价。数量由系统展示，不在文字里写统计数字。
只输出 JSON 对象 {"overview":"结合题型与词汇的表现和局限，至多100字","speaking":"口语证据与互动观察，至多80字","practice":[{"id":练习中的整数id,"how":"针对该词句给家长一个可执行的亲子练习与观察方法，至多70字"}]}。practice 选一至三项，优先选择有失误的内容。`},
    {role:'user',content:JSON.stringify(evidence)}
  ]};
}
function reportProse(s){
  if(typeof s!=='string'||!/[一-龥]/.test(s)||s.length>220||/[<>%％]|百分之|智商|多动症|学习障碍|发音[准标]|已经掌握全部|https?:|sk-/i.test(s))throw Error();
  return s.trim();
}
function parseReport(body,items){
  const choice=body?.choices?.[0];
  if(!choice||['length','content_filter'].includes(choice.finish_reason))throw Error();
  const content=choice.message?.content;
  const v=typeof content==='string'?JSON.parse(content.trim().replace(/^```(?:json)?\s*|\s*```$/gi,'')):content;
  if(!Array.isArray(v?.practice)||v.practice.length<1||v.practice.length>3)throw Error();
  const used=new Set();
  const practice=v.practice.map(({id,how})=>{
    if(!Number.isInteger(id)||!items[id]||used.has(id))throw Error();
    used.add(id);
    return {text:items[id].text,task:items[id].task,how:reportProse(how)};
  });
  return {overview:reportProse(v.overview),speaking:reportProse(v.speaking),practice};
}
async function generateReport(i){
  const e=unitEvidence(i),{u,a,r,items}=e;
  if(!configOn('llm')||r.pos!==u.steps.length||!items.length||reportJobs.has(i))return;
  const c=new AbortController(),serial=a.serial;
  reportJobs.set(i,c);reportErrors.delete(i);refreshReport(i);
  const timer=setTimeout(()=>c.abort(),30000);
  try{
    const response=await request('llm',reportRequest(e),c.signal);
    const result=parseReport(await response.json(),items);
    if(data.learning[u.id]!==a||reportJobs.get(i)!==c||c.signal.aborted)return;
    a.report={...result,serial,at:Date.now()};
    save();
  }catch{
    if(reportJobs.get(i)===c)reportErrors.set(i,'AI 解读未生成，请检查连接或稍后重试。本机统计仍可查看。');
  }finally{
    clearTimeout(timer);
    if(reportJobs.get(i)===c){reportJobs.delete(i);refreshReport(i)}
  }
}
function resetReports(){
  for(const c of reportJobs.values())c.abort();
  reportJobs.clear();reportErrors.clear();data.learning={};
}

function reportList(){
  return schoolUnits.map((u,i)=>{
    const r=data.year[u.id],a=data.learning[u.id];
    const tag=reportJobs.has(i)?'生成中':a?.report?'AI 解读':r.pos===u.steps.length?'已完成':unitLocked(i)?'待解锁':r.pos||a?'学习中':'未开始';
    return button('report:'+i,character(i)+'<span><b>'+(i+1)+' · '+esc(u.place)+'</b><small>'+r.pos+' / '+u.steps.length+' 关 · '+r.stars+' 星</small></span><strong>'+tag+' ›</strong>','reportLink','第 '+(i+1)+' 单元学习报告');
  }).join('');
}
function reportAI(i,e){
  const {a,r,u,items}=e,v=a.report;
  const active=reportJobs.has(i);
  const ready=r.pos===u.steps.length&&items.length;
  const status=active?'正在生成，关闭设置后仍会继续。':reportErrors.get(i)||
    (!ready?'完成单元并有练习样本后可生成解读。':!configOn('llm')?'尚未启用 AI 服务，可先看本机统计。':
    v?.serial!==a.serial&&v?'解读后有新练习，可更新。':'');
  return `<section class="reportAI"><h3>AI 家长解读</h3>
    ${v?`<small>${new Date(v.at).toLocaleString('zh-CN')} · AI 建议仅供参考</small>
    <p>${esc(v.overview)}</p><p>${esc(v.speaking)}</p>
    ${v.practice.map(x=>'<p><b>'+esc(x.task)+' · '+esc(x.text)+'</b><br>'+esc(x.how)+'</p>').join('')}`:''}
    ${status?'<p role="status">'+esc(status)+'</p>':''}
    ${ready&&configOn('llm')&&!active?button('makeReport:'+i,v?'更新 AI 解读':'生成 AI 解读','sky')+'<small> 使用已保存的服务，可能计费。</small>':''}</section>`;
}
function reportGrid(head,rows){
  return '<table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(row=>'<tr>'+row.map(s=>'<td>'+esc(s)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
function reportDetail(i){
  const e=unitEvidence(i),{u,r,a,words,voice:v,total:t,items,tasks}=e;
  const c=a.chat,n=v.top+v.alternate+v.miss,errors=items.filter(x=>x.miss&&!x.rechecked),tested=words.filter(w=>w.ok+w.miss);
  const metric=(label,val)=>'<div><small>'+label+'</small><b>'+val+'</b></div>';
  const empty='<p>这部分还没有可评估的记录。</p>';
  return `<div class="reportHead">${button('reports','返回列表','link')}<b>第 ${i+1} 单元 · ${esc(u.place)}</b></div>
    <div class="metrics">${metric('完成关卡',r.pos+' / '+u.steps.length)+metric('点选首次答对',fraction(t.firstOK,t.first))+
      metric('有单测的词条',tested.length+' / '+words.length)+metric('语音首选匹配',fraction(v.top,n))}</div>
    <p class="sub">${a.updated?'本机累计，含重玩。最近练习 '+new Date(a.updated).toLocaleString('zh-CN'):'暂无本机练习数据。旧进度和导入记录不推算表现。'}</p>
    <div id="reportAnalysis" data-unit="${i}">${reportAI(i,e)}</div>
    <h3>优先复练</h3>
    ${errors.length?reportGrid(['任务','目标','未匹配或点错','常见误选'],errors.map(x=>[x.task,x.text,x.miss,x.confused||'—'])):
      '<p>'+(items.some(x=>x.hit)?'暂无待复练项目。可换个场景再试。':'样本不足，暂不判断。')+'</p>'}
    <h3>小节记录</h3>
    ${reportGrid(['小节','通关','点错 / 点选','语音','提问'],e.sections.map(x=>[x.title,x.done+' / '+x.total,(x.miss||0)+' / '+(x.pick||0),x.oral||0,x.asked||0]))}
    <p class="sub">歌谣完成 ${e.sections.reduce((sum,x)=>sum+(x.song||0),0)} 次，只记录参与。旧版和导入进度可能没有明细。</p>
    <h3>听说与自主练习</h3>
    <p>语音首选匹配 ${v.top} 次，仅其他候选匹配 ${v.alternate} 次，未匹配 ${v.miss} 次。自主确认 ${v.self} 次。</p>
    <p class="sub">只比较识别文字与可接受答案。设备、环境和表达方式都可能影响结果，不能据此评价发音。无识别结果、回听和自主确认不进分母。</p>
    ${a.voice.length?'<details><summary>逐句查看</summary>'+reportGrid(['目标句','首选','候选','未匹配','自主'],a.voice.map(x=>[x.text,x.top,x.alternate,x.miss,x.self]))+'</details>':''}
    <h3>词汇表现</h3>
    <p>${['多种题型答对','再测答对','建议复练','证据有限','未单测'].map(k=>k+' '+words.filter(w=>w.level===k).length+' 项').join('，')}。</p>
    <details><summary>查看全部 ${words.length} 个词条</summary>${reportGrid(['词条','点对 / 点错','观察'],words.map(x=>[x.en+' · '+x.zh,x.ok+' / '+x.miss,x.level]))}</details>
    <p class="sub">至少两种认词题型都点对且未使用提示，才标为“多种题型答对”。误选后重新出题，未用提示就一次答对，标为“再测答对”。不以打地鼠连击判断再测。点选不能证明会独立说出。</p>
    <h3>游戏与学习支持</h3>
    ${tasks.length?reportGrid(['题型','首次答对','总点错','有辅助'],tasks.map(x=>[x.name,x.firstOK+' / '+x.first,x.miss,x.helped])):empty}
    <p>点提示 ${a.help.hint} 次，回看讲解 ${a.help.review} 次，主动点听 ${a.help.listen} 次。静音点选 ${t.muted} 次。</p>
    <p class="sub">拼句按词块、打地鼠按有效点击计。连续重试只算一次首次机会，错题再出计新机会。有辅助指看过提示、回看讲解或显示认词线索的点选。歌谣参与不评分。</p>
    <h3>课内问老师</h3>
    <p>孩子发言 ${c.typed+c.quick+c.voice} 次，老师回应 ${c.answers} 次。语音 ${c.voice} 次，打字 ${c.typed} 次，快捷选答 ${c.quick} 次，点跟读 ${c.repeat} 次。</p>
    <p>请求讲解 ${c.lesson} 次，简化 ${c.simplify} 次，举例 ${c.example} 次，翻译 ${c.translate} 次，其他 ${c.ask} 次。</p>
    <p class="sub">按关键词归类，次数只反映使用情况。不含地图聊天和阶段复习。原文可在「对话记录」查看。</p>`;
}
function showReport(i){
  const list=$('#reportList'),detail=$('#reportDetail');
  if(!parentOK||!list||!detail)return;
  list.hidden=i!==undefined;detail.hidden=!list.hidden;
  if(list.hidden)detail.innerHTML=reportDetail(i);
  else {detail.innerHTML='';$('#unitReports').innerHTML=reportList()}
  detail.closest('.pane').scrollTop=0;
  pop.scrollTop=0;
}
function refreshReport(i){
  if(!parentOK||!pop.open)return;
  const el=$('#reportAnalysis');
  if(el&&+el.dataset.unit===i)el.innerHTML=reportAI(i,unitEvidence(i));
  if($('#unitReports'))$('#unitReports').innerHTML=reportList();
}
