// Separate from player progress, chat history and exported files. The browser
// holds the non-extractable key too, so this is not a boundary against same-origin JS.
const presetSecrets=Object.create(null);
let writingKeys=false;

async function sealCredential(slot,scope,value){
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12)),encoder=new TextEncoder();
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(slot+'|'+scope)},key,encoder.encode(value));
  return {slot,scope,key,iv,cipher};
}
async function restoreCredentials(){
  if(!db)return;
  try{
    const rows=await new Promise((resolve,reject)=>{
      const req=db.transaction('credentials').objectStore('credentials').getAll();
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    for(const {slot,scope,key,iv,cipher} of rows){
      const preset=Object.hasOwn(aiServices,slot);
      if(!preset&&(!Object.hasOwn(keys,slot)||scope!==data[slot]?.url))continue;
      try{
        const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,
          additionalData:new TextEncoder().encode(slot+'|'+scope)},key,cipher);
        const value=new TextDecoder().decode(plain);
        if(preset)presetSecrets[slot]=value;
        else keys[slot]=value;
      }catch{toast('有一项 API Key 无法读取，请在设置中重新填写。')}
    }
    aiKey=presetSecrets[aiService]||'';
  }catch{toast('本机无法读取 API Key，请在设置中重新填写。')}
}
async function writeCredentials(changes){
  if(!db)return false;
  const rows=await Promise.all(changes.map(([slot,scope,value])=>value?sealCredential(slot,scope,value):{slot}));
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('credentials','readwrite');
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error);
    const store=tx.objectStore('credentials');
    try{
      for(const row of rows){
        if(row.cipher)store.put(row);
        else store.delete(row.slot);
      }
    }catch(err){tx.abort();reject(err)}
  });
  return true;
}
async function forgetCredential(slot){
  if(!parentOK||writingKeys)return;
  const preset=Object.hasOwn(aiServices,slot);
  if(!preset&&!Object.hasOwn(keys,slot))return;
  const form=$('#prefs');
  const input=form.elements[preset?'aiKey':slot+'Key'];
  writingKeys=true;
  stopProbe();
  try{
    await writeCredentials([[slot]]);
    if(preset){
      delete presetSecrets[slot];
      if(slot===aiService){aiKey='';readings.clear();micAllowed=false}
    }else{
      keys[slot]='';
      if(slot==='asr')micAllowed=false;
    }
    if(form===$('#prefs')&&(!preset||form.elements.aiService.value===slot)){
      input.value='';
      if(preset)form.elements.aiService.onchange();
      else input.placeholder='可选';
    }
    toast('已清除该服务的 API Key。');
  }catch{toast('未能清除已保存的 Key，请检查浏览器存储权限。')}
  finally{writingKeys=false}
}
