import {appPath,appUrl} from '../../src/routes';
import React,{useState} from 'react';
import {useLedger} from '../../src/ledger';
import {Field,Lab,LedgerForm,Workflow,clean,fieldError,stamp,workflowUrl} from '../../src/lab';
import {Action,Notice,Panel,Pill,Stats,Table} from '../../src/ui';

const base=appUrl('/land-registry');
const seed=[
 {type:'Title registered',data:{id:'PAR-1042',address:'18 Banyan Lane, Hyderabad',owner:'Meera Rao'}},
 {type:'Title registered',data:{id:'PAR-1089',address:'52 Lakeview Road, Hyderabad',owner:'Aarav Sen'}},
 {type:'Transfer requested',data:{id:'PAR-1042',seller:'Meera Rao',buyer:'Dev Patel'}},
 {type:'Transfer approved',data:{id:'PAR-1042',request:3,buyer:'Dev Patel'}},
];

function titles(chain){
 const records=new Map();
 for(const block of chain){
  const {type,data}=block;
  if(type==='Title registered')records.set(data.id,{...data,pending:null});
  const title=records.get(data.id);
  if(type==='Transfer requested'&&title)title.pending=block;
  if(type==='Transfer approved'&&title){title.owner=data.buyer;title.pending=null;}
 }
 return records;
}

export default function LandRegistry(){
 const [blocks,append]=useLedger('land-registry',seed);
 const records=titles(blocks);
 const query=new URLSearchParams(location.search).get('parcel')?.trim().toUpperCase();
 const title=query?records.get(query):null;
 const params=new URLSearchParams(location.search);
 const search=params.get('search')||'';
 const chosenParcel=records.get(params.get('parcel'));
 const [review,setReview]=useState(null);
 const pending=[...records.values()].filter(item=>item.pending);
 const selected=pending.find(item=>item.pending.number===review);
 const visible=[...records.values()].filter(item=>[item.id,item.address,item.owner].some(value=>value.toLowerCase().includes(search.trim().toLowerCase())));
 const recordUrl=id=>base+'?parcel='+encodeURIComponent(id);
 const actions=[['register','Register parcel'],['transfer','Request transfer'],['review','Registrar review']];

 const management=appPath.endsWith('/manage');
 async function register(fields){
  const data={id:clean(fields.get('parcel'),'parcel').toUpperCase(),address:clean(fields.get('address'),'address'),owner:clean(fields.get('owner'),'owner')};
  await append('Title registered',data,chain=>{
   if(titles(chain).has(data.id))throw fieldError('parcel','This parcel ID is already registered.');
  });
  return {message:'Title registered on the local ledger.',actions:<a href={recordUrl(data.id)}>View ownership history</a>};
 }
 async function request(fields){
  const data={id:clean(fields.get('parcel'),'parcel').toUpperCase(),seller:clean(fields.get('seller'),'seller'),buyer:clean(fields.get('buyer'),'buyer')};
  await append('Transfer requested',data,chain=>{
   const current=titles(chain).get(data.id);
   if(!current)throw fieldError('parcel','Select a registered parcel.');
   if(current.owner.toLowerCase()!==data.seller.toLowerCase())throw fieldError('seller','The seller must match the recorded parcel owner.');
   if(current.pending)throw fieldError('parcel','This parcel already has a pending transfer.');
   if(data.seller.toLowerCase()===data.buyer.toLowerCase())throw fieldError('buyer','The buyer must differ from the current owner.');
  });
  return {message:'Transfer requested. It is ready for registrar review.',actions:<><a href={recordUrl(data.id)}>View ownership history</a><a href={workflowUrl(base,'review')}>Open registrar queue</a></>};
 }
 async function approve(){
  const {id,pending:request}=selected;
  await append('Transfer approved',{id,request:request.number,buyer:request.data.buyer},chain=>{
   if(titles(chain).get(id)?.pending?.number!==request.number)throw Error('This request was already processed. Review the updated queue.');
  });
  return {message:'Transfer approved. Ownership history has been updated.',actions:<a href={recordUrl(id)}>View ownership history</a>};
 }
 const [transferParcel,setTransferParcel]=useState(chosenParcel?.id||'');
 const seller=records.get(transferParcel)?.owner||'';
 return <Lab base={base} title="Land Title & Ownership Registry" theme="terra" icon="land" description="Register a demo parcel, approve title transfers, and trace its chain of ownership." workflow="Manage Titles" blocks={blocks}>
 {management?<Workflow actions={actions}>{active=>{
  if(active==='register')return <Panel title="Register Parcel" icon="land-workflow"><LedgerForm label="Register Parcel" onSubmit={register}>
   <Field label="Parcel ID" name="parcel" maxLength={36}/><Field label="Property address" name="address" maxLength={140}/><Field label="Initial owner" name="owner" maxLength={90}/>
  </LedgerForm></Panel>;
  if(active==='transfer')return <Panel title="Request Transfer" icon="traceability"><LedgerForm label="Request Transfer" onSubmit={request} reset={false}>
   <Field label="Parcel ID"><select name="parcel" required value={transferParcel} onChange={event=>setTransferParcel(event.target.value)}><option value="">Choose a parcel</option>{[...records.values()].map(item=><option key={item.id} value={item.id} disabled={Boolean(item.pending)}>{item.id} · {item.address}</option>)}</select></Field>
   <Field label="Recorded seller" name="seller" value={seller} readOnly/>
   <Field label="New buyer" name="buyer" maxLength={90}/>
  </LedgerForm></Panel>;
  return <Panel title="Registrar Review" icon="verify">
   <Table headers={['Parcel','Seller','Buyer','Requested','Review']} mobileColumns={[0,2,4]} empty="There are no transfers awaiting review." rows={pending.map(item=>[
    item.id,item.owner,item.pending.data.buyer,stamp(item.pending),
    <button type="button" className="secondary" onClick={()=>setReview(item.pending.number)} aria-label={'Review transfer for '+item.id}>Review transfer</button>,
   ])}/>
   {review!==null&&<section className="review-summary">
    {selected&&<><h3>Confirm ownership transfer</h3><dl className="record-summary">
     <div><dt>Property</dt><dd>{selected.address}</dd></div><div><dt>Current owner</dt><dd>{selected.owner}</dd></div><div><dt>Proposed owner</dt><dd>{selected.pending.data.buyer}</dd></div>
    </dl></>}
    <LedgerForm key={review} label="Approve Transfer" onSubmit={approve} disabled={!selected}/>
   </section>}
  </Panel>;
 }}</Workflow>:<>
  <Stats items={[[ 'Registered parcels',records.size,'land','#b17338'],['Pending transfers',pending.length,'land-workflow','#a64e2c'],['Approved transfers',blocks.filter(block=>block.type==='Transfer approved').length,'verify','#9d6a28']]}/>
  <Panel title="Parcel Register" icon="land" action={<Action href={base+'/manage'} icon="land-workflow">Manage Titles</Action>}>
   <form className="toolbar" action={base}><input name="search" aria-label="Search parcels" placeholder="Parcel ID, address, or owner" defaultValue={search}/><button>Search</button>{(search||query)&&<a href={base}>Clear search</a>}</form>
   <Table headers={['Parcel','Address','Current owner','Title status','Next action']} mobileColumns={[0,2,4]} rows={visible.map(item=>[
    <a href={recordUrl(item.id)+'#ownership-history'}>{item.id}</a>,item.address,item.owner,
    <Pill tone={item.pending?'neutral':'success'}>{item.pending?'Transfer pending':'Registered'}</Pill>,
    item.pending?'Awaiting review':<a href={workflowUrl(base,'transfer',{parcel:item.id})}>Request transfer</a>,
   ])}/>
  </Panel>
  {query&&<div id="ownership-history"><Panel title="Ownership History" detail={query} icon="explorer">
   {title?<><p>Current owner <Pill>{title.owner}</Pill></p>
    <ol className="record-timeline">{blocks.filter(block=>block.data.id===query).map(block=><li key={block.number}>
     <div><b>{block.type}</b><p>{block.data.seller?block.data.seller+' → '+block.data.buyer:block.data.buyer||block.data.owner}</p></div>
     <div><time dateTime={block.timestamp}>{stamp(block)}</time> <a href={base+'/audit?block='+block.number}>Block #{block.number}</a></div>
    </li>)}</ol>
   </>:<Notice error>Parcel ID was not found.</Notice>}
  </Panel></div>}
 </>}
 <p className="muted lab-note">Educational simulation. Parcel IDs and approvals apply to this browser’s demo ledger.</p>
 </Lab>;
}
