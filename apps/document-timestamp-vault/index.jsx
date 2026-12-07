import {appPath,appUrl} from '../../src/routes';
import React,{useRef,useState} from 'react';
import {audit,download,sha,useLedger} from '../../src/ledger';
import {Field,Lab,LedgerForm,Workflow,clean,fieldError,stamp,workflowUrl} from '../../src/lab';
import {Action,Panel,Pill,Stats,Table} from '../../src/ui';

const base=appUrl('/document-vault');
const actions=[['register','Register new document'],['version','Add a version'],['verify','Verify a copy']];

function FileDrop(props){
 const input=useRef(null);
 const [file,setFile]=useState(null);
 function drop(event){
  event.preventDefault();
  const first=event.dataTransfer.files[0];
  if(!first)return;
  const transfer=new DataTransfer();
  transfer.items.add(first);
  input.current.files=transfer.files;
  input.current.dispatchEvent(new Event('change',{bubbles:true}));
  setFile(first);
 }
 return <span className="file-drop" onDragOver={event=>event.preventDefault()} onDrop={drop}>
  <span>Drop a file here or choose one</span>
  <input {...props} ref={input} type="file" required onChange={event=>setFile(event.target.files[0]||null)}/>
  {file&&<small>{file.name} · {new Intl.NumberFormat().format(file.size)} bytes</small>}
 </span>;
}

function Fingerprint({digest}){
 const [status,setStatus]=useState('');
 async function copy(){
  try{await navigator.clipboard.writeText(digest);setStatus('Fingerprint copied.');}
  catch{setStatus('Select the fingerprint to copy it.');}
 }
 return <><code className="file-digest">{digest}</code><button type="button" className="secondary" onClick={copy}>Copy fingerprint</button>{status&&<small role="status"> {status}</small>}</>;
}

export default function DocumentVault(){
 const [blocks,append]=useLedger('documents',[]);
 const documents=new Map();
 for(const block of blocks){
  const id=block.data.id;
  const versions=documents.get(id)||[];
  versions.push({...block,version:versions.length+1});
  documents.set(id,versions);
 }
 const management=appPath.endsWith('/manage');
 const active=new URLSearchParams(location.search).get('document')?.trim().toUpperCase();
 const [documentId,setDocumentId]=useState(active||'');
 const historyUrl=id=>base+'?document='+encodeURIComponent(id);
 async function register(fields,addingVersion){
  const id=clean(fields.get('document'),'document').toUpperCase();
  const file=fields.get('file');
  if(!file?.name)throw fieldError('file','Choose a file to register.');
  const digest=await sha(await file.arrayBuffer());
  await append('Fingerprint registered',{id,digest,filename:file.name,bytes:file.size},chain=>{
   const versions=chain.filter(block=>block.data.id===id);
   if(addingVersion&&!versions.length)throw fieldError('document','Choose an existing document.');
   if(!addingVersion&&versions.length)throw fieldError('document','This ID already exists. Use Add a version.');
   if(versions.some(block=>block.data.digest===digest))throw fieldError('file','These exact bytes are already registered for this document ID.');
  });
  return {message:'Fingerprint recorded for '+id+'.',actions:<><a href={historyUrl(id)}>View version history</a><a href={workflowUrl(base,'verify',{document:id})}>Verify a copy</a></>};
 }
 async function verify(fields){
  const file=fields.get('file');
  if(!file?.name)throw fieldError('file','Choose a copy to verify.');
  const id=String(fields.get('document')||'').trim().toUpperCase();
  if(!await audit(blocks))return {error:true,message:'Ledger integrity check failed.'};
  const digest=await sha(await file.arrayBuffer());
  const candidates=id?documents.get(id):[...documents.values()].flat();
  if(!candidates)return {error:true,message:'No versions exist for that document ID.',details:<Fingerprint digest={digest}/>};
  const matches=candidates.filter(block=>block.data.digest===digest);
  if(!matches.length)return {error:true,message:'This file does not match any selected fingerprint.',details:<Fingerprint digest={digest}/>};
  return {message:'Exact fingerprint match found.',details:<>
   <Fingerprint digest={digest}/>
   <ul className="verification-matches">{matches.map(block=><li key={block.number}>
    <b>{block.data.id} · v{block.version}</b><time dateTime={block.timestamp}>{stamp(block)}</time>
    <a href={historyUrl(block.data.id)}>Version history</a>
    <button type="button" className="secondary" onClick={()=>download('verification-receipt.json',JSON.stringify({
     documentId:block.data.id,version:block.version,fingerprint:digest,recordedAt:block.timestamp,localTimestamp:stamp(block),
    },null,2))}>Download verification receipt</button>
   </li>)}</ul>
  </>};
 }
 function history(entries){
  return <Table headers={['Version','File','Fingerprint','Recorded']} mobileColumns={[0,1]} rows={entries.map(block=>[
   'v'+block.version,block.data.filename,<Fingerprint digest={block.data.digest}/>,stamp(block),
  ])}/>;
 }
 const visible=[...documents].filter(([id])=>!active||id===active);
 return <Lab base={base} title="Document Timestamp & Integrity Vault" theme="indigo" icon="document" description="Timestamp an exact file fingerprint, verify a copy, and inspect its version history." workflow="Register & Verify" blocks={blocks}>
 {management?<Workflow actions={actions}>{choice=>{
  if(choice==='verify')return <Panel title="Verify a Copy" detail="Compare the file’s SHA-256 with recorded fingerprints." icon="verify">
   <LedgerForm label="Verify File" busyLabel="Checking fingerprint…" onSubmit={verify} reset={false} clearOnChange>
    <Field label="Document ID (optional)"><input name="document" defaultValue={active||''} maxLength={60}/></Field>
    <Field label="File to verify" hint="The file is hashed locally in your browser."><FileDrop name="file"/></Field>
   </LedgerForm>
  </Panel>;
  if(choice==='version')return <Panel title="Register a Version" icon="document-workflow">
   {documents.size?<LedgerForm label="Register Fingerprint" busyLabel="Hashing file…" reset={false} onSubmit={fields=>register(fields,true)}>
    <Field label="Document ID" hint={documents.has(documentId)?'Next version: v'+(documents.get(documentId).length+1):undefined}>
     <select name="document" value={documents.has(documentId)?documentId:''} required onChange={event=>setDocumentId(event.target.value)}>
      <option value="">Choose an existing document</option>{[...documents.keys()].map(id=><option key={id}>{id}</option>)}
     </select>
    </Field>
    <Field label="File to register" hint="The file is hashed locally in your browser."><FileDrop name="file"/></Field>
   </LedgerForm>:<p>Register a new document before adding a version.</p>}
  </Panel>;
  return <Panel title="Register a New Document" icon="document-workflow">
   <LedgerForm label="Register Fingerprint" busyLabel="Hashing file…" reset={false} onSubmit={fields=>register(fields,false)}>
    <Field label="Document ID" name="document" maxLength={60}/>
    <Field label="File to register" hint="The file is hashed locally in your browser."><FileDrop name="file"/></Field>
   </LedgerForm>
  </Panel>;
 }}</Workflow>:<>
  <Stats items={[[ 'Documents',documents.size,'document','#6551c5'],['Fingerprints recorded',blocks.length,'document-workflow','#4767cb'],['Documents with versions',[...documents.values()].filter(versions=>versions.length>1).length,'records','#8645b1']]}/>
  <Panel title="Document Version History" detail={active||undefined} icon="document" action={<Action href={base+'/manage'} icon="document-workflow">Register & Verify</Action>}>
   <form className="toolbar" action={base}><input name="document" aria-label="Find document ID" placeholder="Find document ID" defaultValue={active||''}/><button>Find History</button>{active&&<a href={base}>Show all</a>}</form>
   {!visible.length&&<p className="muted">{active?'No versions exist for that document ID.':'Register a file to start its version history.'}</p>}
   {visible.map(([id,versions])=>{
    const latest=versions.at(-1);
    return <section className="document-group" key={id}>
     <h3><a href={historyUrl(id)}>{id}</a> <Pill>Latest · v{latest.version}</Pill></h3>
     {history([latest])}
     {versions.length>1&&<details><summary>Older versions ({versions.length-1})</summary>{history(versions.slice(0,-1).reverse())}</details>}
     <div className="toolbar"><a href={workflowUrl(base,'version',{document:id})}>Add version</a><a href={workflowUrl(base,'verify',{document:id})}>Verify a copy</a></div>
    </section>;
   })}
  </Panel>
 </>}
 <p className="muted lab-note">Files are hashed in your browser. The ledger stores the fingerprint, document ID, file name, size, and local timestamp.</p>
 </Lab>;
}
