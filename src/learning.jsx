import React,{useEffect,useId,useRef,useState} from 'react';
import {BookOpen,ChevronLeft,ChevronRight,FlaskConical,Network,Target,X} from 'lucide-react';
import {inspectLedger,sealBlock,transactionRecorded} from './ledger';
import {AppChallenge,ConsensusDemo} from './learning-activities';

const preferenceKey='blockchain-lab:learning-mode';
const lessons={
 certificate:'A certificate issuance block records the credential and its cryptographic evidence. A later revocation adds a new record to the same history.',
 vote:'A recorded vote becomes a ledger entry. The voting app separately checks eligibility and prevents a second vote from the same voter.',
 supply:'Registration, ownership transfers, and shipment updates build a batch history one event at a time.',
 land:'An approved transfer changes the current owner while preserving the earlier registration and request.',
 donation:'Donation, allocation, and disbursement records make it possible to trace a project’s balance.',
 document:'A file fingerprint lets the vault compare exact bytes. The block hash links that fingerprint record to the rest of the ledger.',
};
const genesis='0'.repeat(64);
const steps=['Transaction','Block hash','Previous link'];

function readPreference(){
 try{return localStorage.getItem(preferenceKey)==='on';}
 catch{return false;}
}

function Walkthrough({blocks,selected,setSelected}){
 const [step,setStep]=useState(0);
 const block=blocks.find(entry=>entry.hash===selected)||blocks.at(-1);
 if(!block)return <div className="learn-empty"><b>No transactions yet</b><p>Record an action in this app to see it here. You can try the tampering demo with a sample chain now.</p></div>;
 return <>
  <label className="learn-field">Recorded transaction
   <select value={block.hash} onChange={event=>{setSelected(event.target.value);setStep(0);}}>
    {[...blocks].reverse().map(entry=><option key={entry.hash} value={entry.hash}>#{entry.number} · {entry.type}</option>)}
   </select>
  </label>
  <ol className="learn-steps" aria-label="Walkthrough steps">
   {steps.map((label,index)=><li key={label}><button type="button" className="secondary" aria-current={step===index?'step':undefined} onClick={()=>setStep(index)}>{index+1}. {label}</button></li>)}
  </ol>
  <div className="learn-detail">
   {step===0&&<><h3>See what was recorded</h3><p>The app stored this action as block #{block.number} on {new Date(block.timestamp).toLocaleString()}.</p><pre>{JSON.stringify(block.data,null,2)}</pre></>}
   {step===1&&<><h3>Read the block’s fingerprint</h3><p>SHA-256 turns the block’s number, time, action, data, and previous hash into a 64-character fingerprint. Changing any of those inputs changes the fingerprint.</p><code>{block.hash}</code></>}
   {step===2&&<><h3>Follow the link to the previous block</h3><p>{block.number===1?'This is the first block. Its previous hash is represented by 64 zeroes.':'This value must match the fingerprint of block #'+(block.number-1)+'. Verifying the ledger checks the link and recalculates each block’s fingerprint.'}</p><code>{block.previous}</code></>}
  </div>
  <div className="learn-step-actions">
   <button type="button" className="secondary" disabled={step===0} onClick={()=>setStep(step-1)}><ChevronLeft size={15}/> Back</button>
   <button type="button" disabled={step===steps.length-1} onClick={()=>setStep(step+1)}>Next <ChevronRight size={15}/></button>
  </div>
 </>;
}

async function sampleLedger(){
 const timestamp=new Date().toISOString();
 const first=await sealBlock({number:1,previous:genesis,timestamp,type:'Sample record created',data:{description:'Original record'}});
 const second=await sealBlock({number:2,previous:first.hash,timestamp,type:'Sample record linked',data:{description:'A later record'}});
 return [first,second];
}

function TamperingDemo({blocks}){
 const [note,setNote]=useState('Edited in the practice copy');
 const [result,setResult]=useState(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function simulate(event){
  event.preventDefault();
  if(busy)return;
  setBusy(true);
  setResult(null);
  setError('');
  try{
   const sample=blocks.length<2;
   const copy=sample?await sampleLedger():structuredClone(blocks);
   const baseline=await inspectLedger(copy);
   if(baseline.failedBlock!==null)throw Error('The current ledger already fails validation. Check its audit screen before trying this lesson.');
   const [first,successor]=copy;
   const {hash:before,...original}=first;
   copy[0]={...first,data:{...first.data,learningNote:note.trim()}};
   const mismatch=await inspectLedger(copy);
   copy[0]=await sealBlock({...original,data:copy[0].data});
   const brokenLink=await inspectLedger(copy);
   setResult({before,after:copy[0].hash,expected:successor.previous,mismatch:mismatch.failedBlock,brokenLink:brokenLink.failedBlock});
  }catch(cause){setError(cause.message);}
  finally{setBusy(false);}
 }
 return <>
  <h3>Change a block in a practice copy</h3>
  <p>{blocks.length<2?'A two-block sample shows how a change affects the next link.':'The demo copies this app’s ledger and edits the first block.'} Changes disappear when you close the lesson. Your saved transactions stay intact.</p>
  <form onSubmit={simulate} className="learn-demo-form">
   <label className="learn-field">Practice note to add to block #1
    <input value={note} onChange={event=>{setNote(event.target.value);setResult(null);setError('');}} maxLength={140} required disabled={busy}/>
   </label>
   <div className="learn-step-actions">
    <button disabled={busy||!note.trim()}>{busy?'Checking…':'Apply change to copy'}</button>
    <button type="button" className="secondary" disabled={busy} onClick={()=>{setNote('Edited in the practice copy');setResult(null);setError('');}}>Reset demo</button>
   </div>
  </form>
  {error&&<p className="learn-error" role="status">{error}</p>}
  {result&&<div className="learn-detail" role="status">
   <h3>Block #{result.mismatch} has a fingerprint mismatch</h3>
   <dl className="learn-hashes">
    <dt>Original hash</dt><dd><code>{result.before}</code></dd>
    <dt>Recalculated hash</dt><dd><code>{result.after}</code></dd>
   </dl>
   <h3>Block #{result.brokenLink} has a broken link</h3>
   <p>Even after replacing block #1’s stored hash, block #2 still points to the original fingerprint.</p>
   <code>{result.expected}</code>
  </div>}
 </>;
}

export function LearningControls({blocks,appIcon}){
 const [enabled,setEnabled]=useState(readPreference);
 const [opened,setOpened]=useState(false);
 const [view,setView]=useState('walkthrough');
 const [selected,setSelected]=useState('');
 const dialog=useRef(null);
 const titleId=useId();
 const inApp=Array.isArray(blocks);

 useEffect(()=>{
  function sync(event){
   if(event.key===preferenceKey||event.key===null){
    const next=readPreference();
    setEnabled(next);
    if(!next)setOpened(false);
   }
  }
  window.addEventListener('storage',sync);
  return()=>window.removeEventListener('storage',sync);
 },[]);

 useEffect(()=>{
  if(!enabled||!inApp)return;
  function showTransaction(event){
   setSelected(event.detail.hash);
   setView('walkthrough');
   setOpened(true);
  }
  window.addEventListener(transactionRecorded,showTransaction);
  return()=>window.removeEventListener(transactionRecorded,showTransaction);
 },[enabled,inApp]);

 useEffect(()=>{
  const panel=dialog.current;
  if(opened&&!panel.open)panel.showModal();
  if(!opened&&panel?.open)panel.close();
 },[opened]);

 function toggle(event){
  const next=event.target.checked;
  setEnabled(next);
  if(!next)setOpened(false);
  try{localStorage.setItem(preferenceKey,next?'on':'off');}catch{}
 }

 return <>
  <div className="learn-bar">
   <label className="learn-toggle"><BookOpen size={16}/> <span>Learn Blockchain</span><input type="checkbox" role="switch" checked={enabled} onChange={toggle}/></label>
   {enabled&&(inApp?<button type="button" className="secondary" onClick={()=>{setView('walkthrough');setSelected('');setOpened(true);}}>Open learning guide</button>:<small>Choose any app to explore its transactions, try consensus, and solve a challenge.</small>)}
  </div>
  {inApp&&<dialog ref={dialog} className="learn-dialog" aria-labelledby={titleId} onClose={()=>setOpened(false)}>
   {opened&&<>
    <div className="learn-dialog-head">
     <div><h2 id={titleId}>Learn Blockchain</h2><small>Browser-local blockchain simulation</small></div>
     <button className="secondary" type="button" aria-label="Close learning guide" onClick={()=>setOpened(false)}><X size={19}/></button>
    </div>
    <p className="learn-context">{lessons[appIcon]}</p>
    <div className="learn-views" role="group" aria-label="Learning activities">
     <button type="button" className="secondary" aria-pressed={view==='walkthrough'} onClick={()=>setView('walkthrough')}><BookOpen size={15}/> Transaction walkthrough</button>
     <button type="button" className="secondary" aria-pressed={view==='tamper'} onClick={()=>setView('tamper')}><FlaskConical size={15}/> Safe tampering demo</button>
     <button type="button" className="secondary" aria-pressed={view==='consensus'} onClick={()=>setView('consensus')}><Network size={15}/> Consensus demo</button>
     <button type="button" className="secondary" aria-pressed={view==='challenge'} onClick={()=>setView('challenge')}><Target size={15}/> Hands-on challenge</button>
    </div>
    {view==='walkthrough'&&<Walkthrough key={selected} blocks={blocks} selected={selected} setSelected={setSelected}/>}
    {view==='tamper'&&<TamperingDemo blocks={blocks}/>}
    {view==='consensus'&&<ConsensusDemo/>}
    {view==='challenge'&&<AppChallenge appIcon={appIcon}/>}
   </>}
  </dialog>}
 </>;
}