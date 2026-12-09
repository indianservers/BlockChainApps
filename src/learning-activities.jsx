import React,{useId,useRef,useState} from 'react';
import {inspectLedger,sealBlock,sha} from './ledger';

const validatorCount=5;
const quorum=Math.floor(validatorCount/2)+1;
const initialValidators=()=>Array(validatorCount).fill(true);
const proposals=[
 ['valid','Valid block'],
 ['changed','Data changed after hashing'],
 ['wrong-parent','Valid hash, wrong previous link'],
];

async function practiceProposal(kind){
 const timestamp='2025-01-01T00:00:00.000Z';
 const anchor=await sealBlock({number:1,previous:'0'.repeat(64),timestamp,type:'Practice ledger opened',data:{network:'Classroom demo'}});
 const candidate=await sealBlock({
  number:2,previous:kind==='wrong-parent'?'f'.repeat(64):anchor.hash,
  timestamp,type:'Practice transfer',data:{amount:25},
 });
 if(kind==='changed')return [anchor,{...candidate,data:{amount:250}}];
 return [anchor,candidate];
}

export function ConsensusDemo(){
 const [proposal,setProposal]=useState('valid');
 const [online,setOnline]=useState(initialValidators);
 const [result,setResult]=useState(null);
 const [busy,setBusy]=useState(false);
 const pending=useRef(false);
 async function run(event){
  event.preventDefault();
  if(pending.current)return;
  pending.current=true;
  setBusy(true);
  setResult(null);
  try{
   const chain=await practiceProposal(proposal);
   const votes=await Promise.all(online.map(async connected=>{
    if(!connected)return 'Offline';
    const copy=structuredClone(chain);
    const {failedBlock}=await inspectLedger(copy);
    if(failedBlock===null)return 'Accept';
    return copy[1].previous!==copy[0].hash?'Reject: previous hash does not match':'Reject: block hash does not match its data';
   }));
   const accepted=votes.filter(vote=>vote==='Accept').length;
   const committed=accepted>=quorum?chain:chain.slice(0,1);
   setResult({votes,accepted,tip:committed.at(-1),hash:chain[1].hash});
  }catch{
   setResult({error:'The practice round could not run. Try again.'});
  }finally{
   pending.current=false;
   setBusy(false);
  }
 }
 function reset(){
  setProposal('valid');
  setOnline(initialValidators());
  setResult(null);
 }
 return <>
  <h3>Reach consensus on a proposed block</h3>
  <p>Five simulated validators start from the same chain tip. Set which validators are online, then broadcast a block. Each online validator checks its own copy. The practice network accepts the block only if at least {quorum} of {validatorCount} validators accept it.</p>
  <form onSubmit={run}>
   <fieldset className="learn-activity-fields" disabled={busy}>
    <label className="learn-field">Block proposal
     <select value={proposal} onChange={event=>{setProposal(event.target.value);setResult(null);}}>
      {proposals.map(([value,label])=><option key={value} value={value}>{label}</option>)}
     </select>
    </label>
    <fieldset className="learn-validators">
     <legend>Online validators</legend>
     {online.map((connected,index)=><label key={index}>
      <input type="checkbox" checked={connected} onChange={event=>{
       setOnline(online.map((value,position)=>position===index?event.target.checked:value));
       setResult(null);
      }}/> Validator {index+1}
     </label>)}
    </fieldset>
    <div className="learn-step-actions learn-activity-actions">
     <button>{busy?'Checking proposal…':'Broadcast proposal'}</button>
     <button type="button" className="secondary" onClick={reset}>Reset consensus demo</button>
    </div>
   </fieldset>
  </form>
  {result?.error&&<p className="learn-error" role="status">{result.error}</p>}
  {result?.votes&&<div className="learn-detail" role="status">
   <h3>{result.accepted>=quorum?'Consensus reached':'Consensus not reached'}</h3>
   <p>{result.accepted} of {validatorCount} validators accepted. {result.accepted>=quorum?'The proposal joined the practice chain.':'The proposal stays outside the practice chain.'}</p>
   <ul className="learn-round-votes">
    {result.votes.map((vote,index)=><li key={index}><strong>Validator {index+1}</strong><span>{vote}</span></li>)}
   </ul>
   <small>Proposed block hash</small><code>{result.hash}</code><p className="learn-activity-note">Practice chain tip: block #{result.tip.number}</p>
  </div>}
  <p className="learn-activity-note">This fixed-majority lesson runs entirely in the browser and leaves the app’s saved ledger untouched. Actual networks follow their own consensus protocols.</p>
 </>;
}

const challenges={
 certificate:{
  title:'Verify a modified certificate',
  goal:'Anya’s recorded grade is A. Compare the original, then change the presented grade and verify it again.',
  initial:'A',label:'Presented grade',button:'Check certificate',
  options:[['A','A'],['B','B'],['C','C']],
  async attempt(grade,previous){
   const payload={student:'Anya',grade:'A'};
   const recorded=await sha(JSON.stringify(payload));
   const presented=await sha(JSON.stringify({...payload,grade}));
   const matched=recorded===presented;
   const complete=!matched&&!!previous?.matched;
   const message=matched?'The fingerprint matches grade A. Try a different grade.':complete?'The fingerprint changed. The presented grade does not match the recorded certificate.':'The fingerprint changed. Check grade A first to establish the baseline.';
   return {matched:matched||previous?.matched,complete,message,hashes:[recorded,presented]};
  },
 },
 vote:{
  title:'Catch a duplicate vote',
  goal:'Cast a sample vote as Voter 07. Then try casting a different ballot with the same voter ID.',
  initial:'North',label:'Candidate for Voter 07',button:'Cast practice vote',
  options:[['North','North'],['South','South']],
  attempt(choice,previous){
   if(!previous?.recorded)return {recorded:choice,message:'Vote recorded for '+choice+'. Change the candidate and try voting as Voter 07 again.'};
   const changed=choice!==previous.recorded;
   return {recorded:previous.recorded,complete:changed,message:changed?'Duplicate blocked. Changing the candidate does not create a new voter ID.':'Duplicate blocked. Choose the other candidate to finish the challenge.'};
  },
 },
 supply:{
  title:'Send a batch through its next checkpoint',
  goal:'The Farmer currently owns batch M-12. Try skipping the next checkpoint, then choose the valid handoff.',
  initial:'Packaging Centre',label:'Transfer to',button:'Attempt handoff',
  options:[['Packaging Centre','Packaging Centre'],['Transporter','Transporter'],['Retailer','Retailer']],
  attempt(next,previous){
   if(next!=='Packaging Centre')return {blocked:true,message:'Handoff rejected. The Packaging Centre must receive M-12 before later checkpoints.'};
   if(!previous?.blocked)return {message:'The Packaging Centre is the next checkpoint. Try a later checkpoint first, then return to this handoff.'};
   return {complete:true,message:'Handoff accepted. The Packaging Centre now owns M-12 in the practice history.'};
  },
 },
 land:{
  title:'Approve a parcel transfer',
  goal:'Nila owns parcel P-09. Record a transfer request to Arun, then approve it and check the owner history.',
  initial:'approve',label:'Registry action',button:'Apply registry action',
  options:[['approve','Approve transfer to Arun'],['request','Request transfer from Nila to Arun']],
  attempt(action,previous){
   if(action==='request')return {requested:true,message:'Transfer requested. Nila remains the recorded owner until approval.'};
   if(!previous?.requested)return {message:'Approval blocked. The registrar needs a pending request first. Current owner: Nila.'};
   return {complete:true,message:'Transfer approved. Owner history: Nila → Arun. The original title is still in the history.'};
  },
 },
 donation:{
  title:'Reconcile a project payout',
  goal:'A project received a ₹1,000 allocation and has already spent ₹650. Try a payout above its balance, then disburse exactly what remains.',
  initial:'400',label:'Proposed payout in INR',button:'Check practice payout',
  options:[['400','₹400'],['350','₹350'],['300','₹300']],
  attempt(amount,previous){
   const available=1000-650;
   const payout=Number(amount);
   if(payout>available)return {blocked:true,message:'Payout rejected. The project has ₹350 available.'};
   if(!previous?.blocked)return {message:'That amount fits. Try an amount above the balance first to see the ledger rule in action.'};
   if(payout!==available)return {blocked:true,message:'A ₹300 payout would leave ₹50. Choose the amount that closes the balance exactly.'};
   return {complete:true,message:'Payout accepted. ₹650 + ₹350 = ₹1,000. The available balance is ₹0.'};
  },
 },
 document:{
  title:'Spot a one-byte document change',
  goal:'The vault recorded “Meeting at noon.” Verify the original text, then change one ASCII character and compare again.',
  initial:'Meeting at noon.',label:'Document text to verify',button:'Compare fingerprints',
  async attempt(text,previous){
   const original='Meeting at noon.';
   const recorded=await sha(original);
   const presented=await sha(text);
   const changed=recorded!==presented;
   const encoder=new TextEncoder();
   const originalBytes=encoder.encode(original);
   const presentedBytes=encoder.encode(text);
   const oneChange=presentedBytes.length===originalBytes.length&&originalBytes.filter((byte,index)=>byte!==presentedBytes[index]).length===1;
   const complete=!!previous?.matched&&changed&&oneChange;
   const message=!changed?'Exact match. Change one character and compare again.':complete?'Fingerprint mismatch detected after changing one character.':previous?.matched?'The fingerprint changed. For this challenge, change exactly one ASCII character.':'The fingerprint changed. Compare the original text first, then make a one-character edit.';
   return {matched:!changed||previous?.matched,complete,message,hashes:[recorded,presented]};
  },
 },
};

export function AppChallenge({appIcon}){
 const challenge=challenges[appIcon];
 const headingId=useId();
 const fieldId=useId();
 const [value,setValue]=useState(challenge.initial);
 const [result,setResult]=useState(null);
 const [busy,setBusy]=useState(false);
 const pending=useRef(false);
 async function apply(event){
  event.preventDefault();
  if(pending.current||result?.complete)return;
  pending.current=true;
  setBusy(true);
  try{setResult(await challenge.attempt(value,result));}
  catch{setResult({message:'The practice action could not complete. Try again.'});}
  finally{pending.current=false;setBusy(false);}
 }
 function reset(){
  setValue(challenge.initial);
  setResult(null);
 }
 return <section aria-labelledby={headingId}>
  <h3 id={headingId}>{challenge.title}</h3>
  <p>{challenge.goal}</p>
  <form onSubmit={apply}>
   <fieldset className="learn-activity-fields" disabled={busy}>
    <label className="learn-field"><span id={fieldId}>{challenge.label}</span>
     {challenge.options?<select aria-labelledby={fieldId} value={value} disabled={result?.complete} onChange={event=>setValue(event.target.value)}>
      {challenge.options.map(([key,label])=><option key={key} value={key}>{label}</option>)}
     </select>:<textarea aria-labelledby={fieldId} rows={3} maxLength={160} value={value} disabled={result?.complete} onChange={event=>setValue(event.target.value)}/>}
    </label>
    <div className="learn-step-actions learn-activity-actions">
     <button disabled={result?.complete}>{busy?'Checking…':challenge.button}</button>
     <button type="button" className="secondary" onClick={reset}>Reset challenge</button>
    </div>
   </fieldset>
  </form>
  {result&&<div className="learn-detail" role="status">
   {result.complete&&<h3>Challenge complete</h3>}
   <p>{result.message}</p>
   {result.hashes&&<dl className="learn-hashes">
    <dt>Recorded fingerprint</dt><dd><code>{result.hashes[0]}</code></dd>
    <dt>Presented fingerprint</dt><dd><code>{result.hashes[1]}</code></dd>
   </dl>}
  </div>}
  <p className="learn-activity-note">Practice data stays in this challenge. Reset any time to start again.</p>
 </section>;
}