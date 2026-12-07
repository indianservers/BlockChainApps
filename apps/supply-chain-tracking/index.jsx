import {appPath,appUrl} from '../../src/routes';
import React,{useState} from 'react';
import {Boxes,CalendarDays,Factory,Route,Sprout,Store,Truck,Users} from 'lucide-react';
import {Audit,BlockTable,Donut,Fields,Hero,Notice,Panel,Pill,QR,Shell,Stats,Table,Trend} from '../../src/ui';
import {audit,useLedger} from '../../src/ledger';
const base=appUrl('/supply-chain');
const nav=[['Dashboard',base,'dashboard'],['Traceability',base+'/traceability','traceability'],['Update & Verify',base+'/manage','update'],['Learning',base+'/learning','learning']];
const roles=['Farmer','Packaging Centre','Transporter','Retailer','Consumer'];
const icons=[Sprout,Factory,Truck,Store,Users];
const stages=['Registered','Processed','In Transit','At Retailer','Delivered'];
const actors=['Ramesh Farm','FreshPack Agro','GreenMove Logistics','NatureMart Stores','Demo Consumer'];
const towns=['Kurnool, AP','Kurnool, AP','Vijayawada, AP','Hyderabad, TS','Hyderabad, TS'];
const products=['Banganapalli Mangoes','Organic Rice','Fresh Milk','Organic Vegetables','Arabica Coffee','Medicines'];
const ids=['BNG-MNG-1024','RCE-1023','MLK-1022','VEG-1021','CFE-1020','MED-1019'];
const seed=products.flatMap((name,i)=>[{type:'Batch registered',data:{id:ids[i],name,variety:i===0?'Banganapalli':name,quantity:String(500-i*75),source:towns[0],stage:0,location:towns[0]}},...Array.from({length:[4,2,4,2,1,0][i]},(_,j)=>({type:'Ownership transfer',data:{id:ids[i],stage:j+1,location:towns[j+1]}}))]);
const illustrations = import.meta.glob('./art/*.png', {eager:true, query:'?url', import:'default'});
const thumbnails = ['farmer','packing','transport','retail','consumer'];
const artwork = name => illustrations['./art/'+name+'.png'];
function Mango(){return <img className="mango" src={artwork('mango')} alt="Banganapalli mangoes"/>}
function MapArt(){return <div className="map"><svg viewBox="0 0 520 190" role="img" aria-label="Illustrative route from Kurnool through Vijayawada to Hyderabad"><rect width="520" height="190" fill="#e4f3df"/><path d="M0 28Q95 11 99 82T230 100 340 122 520 80" fill="none" stroke="#a1d7f0" strokeWidth="12"/>{Array.from({length:12},(_,i)=><path key={i} d={`M${i*51-50} 0l70 65-30 56 90 69 M0 ${i*20}l160 -30 110 52 250 -14`} fill="none" stroke="#fff" opacity=".8" strokeWidth="1.6"/>)}<path d="M65 145Q145 179 238 115T445 39" fill="none" stroke="#5e3df5" strokeWidth="4" strokeDasharray="7 6"/>{[[65,145,'Kurnool','#069658'],[241,114,'Vijayawada','#2368ff'],[445,39,'Hyderabad','#d42353']].map(([x,y,name,color])=><g key={name}><circle cx={x} cy={y} r="8" stroke="white" strokeWidth="3" fill={color}/><text x={x} y={y-13} textAnchor="middle" fill="#12243d" fontWeight="700" fontSize="14">{name}</text></g>)}</svg><small>Illustrative shipment route</small></div>}
export default function Supply(){
 const [blocks,append]=useLedger('supply',seed);const page=appPath.split('/')[2]||'dashboard';
 const [id,setId]=useState(new URLSearchParams(location.search).get('batch')||ids[0]),[role,setRole]=useState(0),[search,setSearch]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(false),[verified,setVerified]=useState(null),[expanded,setExpanded]=useState(null);
 const registrations=blocks.filter(b=>b.type==='Batch registered');
 const latestUpdate=(chain,batchId)=>chain.findLast(b=>b.data.id===batchId&&b.type!=='Batch verified');
 const shipments=registrations.map(b=>({...b.data,...latestUpdate(blocks,b.data.id).data}));
 const recent=search ? shipments.filter(x=>(x.name+x.id).toLowerCase().includes(search.toLowerCase())) : shipments.slice(0,3);
 const batch=shipments.find(x=>x.id===id),history=blocks.filter(x=>x.data.id===id);
 const journey=history.filter(b=>b.type!=='Batch verified');
 const href=id=>location.origin+base+'/traceability?batch='+encodeURIComponent(id);
 function notify(msg,bad=false){setError(bad);setMessage(msg)}
 async function submit(e,type){e.preventDefault();const form=e.currentTarget;const input=Object.fromEntries(new FormData(form));try{
 if(type==='Batch registered'){
 if(role!==0)throw Error('Select the Farmer role to register a batch.');
 if(!Number.isFinite(Number(input.quantity))||Number(input.quantity)<=0)throw Error('Quantity must be a finite number greater than zero.');
 const newId='BATCH-'+crypto.randomUUID().slice(0,8).toUpperCase();await append(type,{...input,id:newId,stage:0,location:input.source});setId(newId);
 }else{
 if(!batch)throw Error('Select an existing batch.');
 const stage=type==='Ownership transfer'?role+1:role;
 await append(type,{id,stage,location:input.location||towns[stage],note:input.note||''},chain=>{
 const latest=latestUpdate(chain,id);if(latest?.data.stage!==role)throw Error('Only the current owner role can update this batch.');
 if(!roles[stage])throw Error('This batch has reached the final owner.');
 })}
 setVerified(null);notify(type+' on the local ledger.');
 }catch(e){notify(e.message,true)}}
 const selector=<select aria-label="Product batch" value={id} onChange={e=>{setId(e.target.value);setExpanded(null);notify('');setVerified(null)}}><option value={id} hidden={!batch}>{batch?.name||id}</option>{shipments.filter(x=>x.id!==id).map(x=><option key={x.id} value={x.id}>{x.name} · {x.id}</option>)}</select>;
 const breakdown=stages.map((name,i)=>({name,value:shipments.filter(x=>x.stage===i).length,color:['#72c7ae','#8ac6f5','#2684fa','#8645e6','#10ad58'][i]}));
 async function verify(e){
  e.preventDefault();
  setVerified(null);
  const x=shipments.find(x=>x.id===id.trim().toUpperCase());
  try{
   if(!x)throw Error('No valid batch record found.');
   const latest=latestUpdate(blocks,x.id);
   await append('Batch verified',{id:x.id,stage:x.stage,location:x.location},async chain=>{
    if(latestUpdate(chain,x.id)?.hash!==latest.hash)throw Error('Batch changed. Please verify again.');
    if(!await audit(chain))throw Error('No valid batch record found.');
   });
   setId(x.id);
   setVerified(x);
   notify('Batch record verified against the local ledger.');
  }catch(e){notify(e.message,true)}
 }
 return <Shell blocks={blocks} theme="green" title="Supply Chain Tracking" subtitle="Farm to Consumer" nav={nav}><Hero title={page==='dashboard'?'Supply Chain Dashboard':page==='traceability'?'Product Journey / Traceability':page==='manage'?'Update & Verify Product':'Blockchain Learning'} description={page==='dashboard'?'Blockchain tracking from farm to consumer':page==='traceability'?'Track a product batch from farm to consumer on blockchain':'Explore product records, ownership and verification on the local blockchain'} kind={page==='traceability'?'traceability':page==='manage'?'update':page==='learning'?'learning':'supply'}/>
 {page==='dashboard'&&<><Stats items={[[ 'Total Batches',shipments.length,'explorer','#0cb14c'],['In-Transit Products',breakdown[2].value,'supply','#2386ee'],['Verified Products',new Set(blocks.filter(b=>b.type==='Batch verified').map(b=>b.data.id)).size,'verify','#10ad60'],['Delivered Products',breakdown[4].value,'verify','#009683']]}/><Panel title="Stakeholders in Network" icon="institutions"><div className="roles">{roles.map((x,i)=>{const Icon=icons[i];return <div key={x}><Icon/><b>{x}</b><strong>{blocks.some(b=>b.data.stage===i)?1:0}</strong></div>})}</div></Panel><div className="grid shipment-grid"><Panel title="Shipment Map" icon="traceability"><MapArt/></Panel><Panel title="Recent Shipments" icon="supply"><input placeholder="Search by product or batch ID" aria-label="Search shipments" value={search} onChange={e=>setSearch(e.target.value)}/><div className="shipment-list">{recent.map(x=><a href={href(x.id)} key={x.id} title={x.name}><Boxes size={19}/><span><b>{x.id}</b><small>{x.name}</small><Pill tone={x.stage===2?'neutral':'success'}>{stages[x.stage]}</Pill></span><span aria-hidden="true">›</span></a>)}{!recent.length&&<p className="muted">No matching shipments.</p>}</div></Panel></div><Panel title="Batch Analytics" icon="analytics"><div className="grid halves"><Donut label="Total Batches" data={breakdown}/><Trend data={registrations.map((b,i)=>({name:'#'+b.number,value:i+1}))}/></div></Panel></>}
 {page==='traceability'&&<><Panel title="Product Batch" icon="explorer" action={selector}>{batch?<><div className="product">{batch.id===ids[0]?<Mango/>:<Boxes size={52}/>}<div><h2>{batch.name}</h2><p>Batch ID <b>{batch.id}</b></p><p>Variety: {batch.variety} · Qty: {batch.quantity} kg</p></div><div><QR value={href(batch.id)}/><small>Scan to track</small></div></div><div className="toolbar"><Pill>Status: {stages[batch.stage]}</Pill><Pill tone="neutral">Owner: {actors[batch.stage]}</Pill><small>{batch.source}</small></div></>:<p>Batch not found.</p>}</Panel><Panel title="Product Journey Timeline" icon="traceability"><ol className="timeline journey">{journey.map(b=>{return <li key={b.number}><button className="secondary journeybutton" onClick={()=>setExpanded(expanded===b.number?null:b.number)} aria-expanded={expanded===b.number}><img className="stage-thumb" src={artwork(thumbnails[b.data.stage])} alt=""/><span><b>{b.data.stage+1}. {roles[b.data.stage]}</b><small>{actors[b.data.stage]} · {b.data.location}</small></span><span><CalendarDays size={14}/> {new Date(b.timestamp).toLocaleString()}</span><Pill>{stages[b.data.stage]}</Pill></button>{expanded===b.number&&<BlockTable blocks={[b]}/>}</li>})}</ol></Panel><div className="grid halves"><Panel title="Shipment Route" icon="traceability"><MapArt/></Panel><Panel title="Ownership Handoffs" icon="explorer"><Table headers={['From','To','Block']} rows={history.filter(b=>b.type==='Ownership transfer').map(b=>[actors[b.data.stage-1],actors[b.data.stage],'#'+b.number])}/></Panel></div></>}
 {page==='manage'&&<><Panel title="Select Your Role (Participant Action)" icon="institutions"><div className="roles">{roles.map((x,i)=>{const Icon=icons[i];return <button className={'secondary '+(role===i?'picked':'')} key={x} onClick={()=>setRole(i)}><Icon/>{x}</button>})}</div></Panel><div className="grid management-grid"><Panel title="Product Registration" icon="explorer"><form onSubmit={e=>submit(e,'Batch registered')}><Fields items={[[ 'Product Name','name','Banganapalli Mangoes'],['Variety','variety','Banganapalli'],['Quantity (kg)','quantity','500'],['Source (Farm)','source','Ramesh Farm, Kurnool, AP']]}/><button className="wide">Register Product</button></form></Panel><div><Panel title="Transfer Ownership" icon="traceability"><form onSubmit={e=>submit(e,'Ownership transfer')}><div className="toolbar">{selector}<Pill tone="neutral">To {roles[role+1]||'Final owner'}</Pill></div><input name="note" placeholder="Handover note (optional)"/><button className="wide">Transfer Ownership</button></form></Panel><Panel title="Add Status Update" icon="supply"><form key={role} onSubmit={e=>submit(e,'Status updated')}><Fields items={[[ 'Location','location',towns[role]],['Update','note','Shipment checkpoint']]}/><button className="wide">Add Update</button></form></Panel></div><Panel title="Verify Batch ID" icon="update"><form className="toolbar" onSubmit={verify}><input value={id} onChange={e=>setId(e.target.value)} aria-label="Batch ID"/><button>Verify</button></form>{batch&&<QR value={href(batch.id)}/>}</Panel><Panel title="Product Verification Result" icon="verify"><Notice error={error}>{message||'Enter a batch ID to verify its recorded history.'}</Notice>{verified&&<div className="product">{verified.id===ids[0]&&<Mango/>}<div><b>{verified.name}</b><p>{verified.id} · {stages[verified.stage]}</p><small>Verification covers the recorded data. The physical product requires independent checks.</small></div></div>}</Panel></div><Panel title="Blockchain Transaction History" icon="explorer"><BlockTable blocks={history}/></Panel></>}
 {page==='learning'&&<Panel title="Blockchain Transaction Explorer" icon="explorer"><Audit blocks={blocks}/></Panel>}
 </Shell>
}
