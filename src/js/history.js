// The transcript is separate from the player's progress and from the short model context.
let teacherSession='',historyUnavailable=false;
function newTeacherSession(){
  teacherSession=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
}
function recordTeacherLine(line){
  if(!db||!teacherSession)return;
  const failed=()=>{
    if(!historyUnavailable)toast('本机无法保存对话，请检查浏览器存储空间。');
    historyUnavailable=true;
  };
  try{
    const tx=db.transaction('teacherMessages','readwrite');
    tx.onabort=failed;
    tx.objectStore('teacherMessages').add({
      session:teacherSession,at:Date.now(),teacher:hosts[sel].name,
      topic:unitAt().place+(classroom?' · '+askContext().part.title:' · 地图'),
      me:!!line.me,text:line.full||line.text,zh:line.zh||''
    });
    tx.commit?.();
  }catch{failed()}
}
function loadTeacherHistory(){
  const panel=$('#teacherHistory');
  if(!panel||!parentOK)return;
  const failed=()=>{panel.textContent='暂时无法读取本机对话记录。请检查浏览器存储权限。'};
  if(!db)return failed();
  panel.textContent='正在读取…';
  try{
    const read=db.transaction('teacherMessages').objectStore('teacherMessages').getAll();
    read.onerror=failed;
    read.onsuccess=()=>{
      if(!parentOK||panel!==$('#teacherHistory'))return;
      const groups=new Map();
      for(const line of read.result){
        if(!groups.has(line.session))groups.set(line.session,[]);
        groups.get(line.session).push(line);
      }
      if(!groups.size){panel.textContent='本机还没有对话记录。';return}
      const date=new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeStyle:'short'});
      panel.innerHTML=`<div class="row"><b>共 ${groups.size} 次对话</b>${button('clearHistory','清空全部','link')}</div>`+
        [...groups.values()].reverse().map((lines,i)=>{
          const first=lines[0];
          return `<details class="historySession"><summary>${esc(date.format(first.at))} · ${esc(first.teacher)}老师
            <small>${esc(first.topic)} · ${lines.length} 条</small></summary>
            ${lines.map(l=>`<p><b>${l.me?'孩子':esc(l.teacher)+'老师'}</b> ${esc([l.text,l.zh].filter(Boolean).join(' '))}</p>`).join('')}
            ${button('deleteHistory:'+i,'删除这次对话','link')}</details>`;
        }).join('');
      panel.sessions=[...groups.keys()].reverse();
    };
  }catch{failed()}
}
function deleteTeacherHistory(all,index){
  const panel=$('#teacherHistory');
  const session=panel?.sessions?.[index];
  if(!parentOK||!db||!panel||(!all&&!session))return;
  if(!confirm(all?'确定清空本机全部对话记录吗？删除后无法恢复。':'确定删除这次对话吗？删除后无法恢复。'))return;
  const failed=()=>toast('未能删除，请重试。');
  try{
    const tx=db.transaction('teacherMessages','readwrite'),store=tx.objectStore('teacherMessages');
    if(all)store.clear();
    else{
      const lookup=store.index('session').openCursor(session);
      lookup.onsuccess=()=>{const cursor=lookup.result;if(cursor){cursor.delete();cursor.continue()}};
    }
    tx.onabort=failed;
    tx.oncomplete=()=>{
      if(scene==='chat'&&(all||teacherSession===session)){
        resetTeacherThread();
        renderChat();
      }
      if(panel===$('#teacherHistory'))loadTeacherHistory();
    };
  }catch{failed()}
}
