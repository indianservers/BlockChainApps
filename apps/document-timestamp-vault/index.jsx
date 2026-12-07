import {appPath,appUrl} from '../../src/routes';
import React,{useRef,useState} from 'react';
import {sha,useLedger} from '../../src/ledger';
import {Field,Lab,LedgerForm,checkChain,clean,stamp} from '../../src/lab';
import {Action,Notice,Panel,Pill,Stats,Table} from '../../src/ui';

const base=appUrl('/document-vault');

export default function DocumentVault(){
 const [blocks,append]=useLedger('documents',[]);
 const [result,setResult]=useState(null);
 const [checking,setChecking]=useState(false);
 const verifyPending=useRef(false);
 const documents=[...new Set(blocks.map(block=>block.data.id))];
 const management=appPath.endsWith('/manage');
 const active=new URLSearchParams(location.search).get('document')?.trim().toUpperCase();
 async function register(fields){
  const id=clean(fields.get('document')).toUpperCase();
  const file=fields.get('file');
  if(!file?.name)throw Error('Choose a file to register.');
  const digest=await sha(await file.arrayBuffer());
  await append('Fingerprint registered',{id,digest,filename:file.name,bytes:file.size},chain=>{
   if(chain.some(block=>block.data.id===id&&block.data.digest===digest))throw Error('These exact bytes are already registered for this document ID.');
  });
  return 'Fingerprint recorded for '+id+'.';
 }
 async function verify(event){
  event.preventDefault();
  if(verifyPending.current)return;
  verifyPending.current=true;
  setChecking(true);
  setResult(null);
  try{
   const fields=new FormData(event.currentTarget);
   const file=fields.get('file');
   if(!file?.name)throw Error('Choose a copy to verify.');
   const id=String(fields.get('document')||'').trim().toUpperCase();
   const digest=await sha(await file.arrayBuffer());
   await checkChain(blocks);
   const candidates=blocks.filter(block=>!id||block.data.id===id);
   const matches=candidates.filter(block=>block.data.digest===digest);
   setResult({digest,matches,message:matches.length?'Exact fingerprint match found.':id&&!candidates.length?'No versions exist for that document ID.':'This file does not match any selected fingerprint.'});
  }catch(error){setResult({message:error.message,matches:[]});}
  finally{setChecking(false);verifyPending.current=false;}
 }
 function history(entries){
  return <Table headers={['Document','Version','File','SHA-256 fingerprint','Recorded']} rows={entries.map(block=>[<a href={base+'?document='+encodeURIComponent(block.data.id)}>{block.data.id}</a>,'v'+blocks.filter(item=>item.number<=block.number&&item.data.id===block.data.id).length,block.data.filename,<code title={block.data.digest}>{block.data.digest.slice(0,18)}…</code>,stamp(block)])}/>;
 }
 return <Lab base={base} title="Document Timestamp & Integrity Vault" theme="indigo" icon="document" description="Timestamp an exact file fingerprint, verify a copy, and inspect its version history." workflow="Register & Verify" blocks={blocks}>
 {management?<div className="grid halves">
  <Panel title="Register a Version" detail="Reuse a document ID to add a new version." icon="document-workflow"><LedgerForm label="Register Fingerprint" onSubmit={register}><Field label="Document ID" name="document" defaultValue={active||''} maxLength={60}/><Field label="File to register" name="file" type="file"/></LedgerForm></Panel>
  <Panel title="Verify a Copy" detail="Compare the uploaded file’s SHA-256 with recorded fingerprints." icon="verify">
   <form className="lab-form" onSubmit={verify}><div className="fields">
    <Field label="Document ID (optional)"><input name="document" defaultValue={active||''} maxLength={60}/></Field>
    <Field label="File to verify" name="file" type="file"/>
   </div><button className="wide" disabled={checking}>{checking?'Checking…':'Verify File'}</button></form>
   {result&&<><Notice error={!result.matches.length}>{result.message}</Notice>{result.digest&&<code className="file-digest">{result.digest}</code>}{!!result.matches.length&&history(result.matches)}</>}
  </Panel>
 </div>:<>
  <Stats items={[[ 'Documents',documents.length,'document','#6551c5'],['Fingerprints recorded',blocks.length,'document-workflow','#4767cb'],['Documents with versions',documents.filter(id=>blocks.filter(b=>b.data.id===id).length>1).length,'records','#8645b1']]}/>
  <Panel title="Document Version History" detail={active||'Search by document ID to see its timeline.'} icon="document" action={<Action href={base+'/manage'+(active?'?document='+encodeURIComponent(active):'')} icon="document-workflow">Register & Verify</Action>}>
   <form className="toolbar" action={base}><input name="document" aria-label="Find document ID" placeholder="Find document ID" defaultValue={active||''}/><button>Find History</button>{active&&<a href={base}>Show all</a>}</form>
   {blocks.length?history(blocks.filter(block=>!active||block.data.id===active).reverse()):<p className="muted">Register a file to start its version history.</p>}
  </Panel>
 </>}
 <p className="muted lab-note">Files are hashed in your browser. The ledger stores the fingerprint, document ID, file name, size, and local timestamp.</p>
 </Lab>;
}