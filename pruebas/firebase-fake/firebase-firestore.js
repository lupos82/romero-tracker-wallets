// Firestore simulado: un documento por usuario guardado en localStorage («__fake_doc»).
// Con localStorage «__fake_offline» = 1, el servidor no responde (como sin conexión).
export const initializeFirestore=()=>({}), memoryLocalCache=()=>({});
export const doc=(db,col,id)=>({path:col+'/'+id});
export const serverTimestamp=()=>Date.now();
const read=()=>{const s=localStorage.getItem('__fake_doc');return s?JSON.parse(s):null;};
const snap=d=>({exists:()=>!!d,data:()=>d});
export async function getDocFromServer(){ if(localStorage.getItem('__fake_offline')) throw {code:'unavailable',message:'offline'}; return snap(read()); }
export async function runTransaction(db,fn){
  if(localStorage.getItem('__fake_offline')) throw {code:'unavailable'};
  let next=null; await fn({get:async()=>snap(read()),set:(ref,v)=>{next=v;}});
  if(next){ localStorage.setItem('__fake_doc',JSON.stringify(next)); window.__writes=(window.__writes||0)+1; }
}
