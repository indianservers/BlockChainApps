import {useEffect,useState} from 'react';
export async function sha(value) {
  const bytes = typeof value==='string' ? new TextEncoder().encode(value) : value;
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),byte=>byte.toString(16).padStart(2,'0')).join('');
}
export function useLedger(name,seed) {
  const key='blockchain-lab:'+name;
  const read=()=>JSON.parse(localStorage.getItem(key)||'[]');
  const [blocks,setBlocks]=useState(read);
  useEffect(()=>{
    const refresh=event=>{if(event.key===key)setBlocks(read())};
    window.addEventListener('storage',refresh);
    if(seed.length) write(async chain=>chain.length?[]:seed).catch(error=>{
      console.warn('Unable to initialize the local ledger:',error.message);
    });
    return ()=>window.removeEventListener('storage',refresh);
  },[key]);
  async function write(operations) {
    return navigator.locks.request(key,async()=>{
      const chain=read();
      if(!await audit(chain))throw Error('Ledger integrity check failed.');
      for(const operation of await operations(chain)){
        const block={number:chain.length+1,previous:chain.at(-1)?.hash||'0'.repeat(64),timestamp:new Date().toISOString(),...operation};
        chain.push({...block,hash:await sha(JSON.stringify(block))});
      }
      localStorage.setItem(key,JSON.stringify(chain));
      setBlocks(chain);
      return chain.at(-1);
    });
  }
  return [blocks,(type,data,check)=>write(async chain=>{await check?.(chain);return [{type,data}];})];
}
export async function audit(blocks){
  return (await inspectLedger(blocks)).failedBlock===null;
}
export async function inspectLedger(blocks){
  if(!Array.isArray(blocks))return {checked:0,failedBlock:1};
  let previous='0'.repeat(64);
  for(const [index,entry] of blocks.entries()){
    if(!entry||typeof entry!=='object')return {checked:index+1,failedBlock:index+1};
    const {hash,...block}=entry;
    if(block.number!==index+1||block.previous!==previous||typeof block.type!=='string'||
      !block.data||typeof block.data!=='object'||!Number.isFinite(Date.parse(block.timestamp)))return {checked:index+1,failedBlock:index+1};
    if(await sha(JSON.stringify(block))!==hash)return {checked:index+1,failedBlock:index+1};
    previous=hash;
  }
  return {checked:blocks.length,failedBlock:null};
}
export function download(name,data,type='application/json'){
  const url=URL.createObjectURL(new Blob([data],{type}));
  Object.assign(document.createElement('a'),{href:url,download:name}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
