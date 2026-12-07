import {appPath,appUrl} from '../../src/routes';
import React,{useState} from 'react';
import {useLedger} from '../../src/ledger';
import {Field,Lab,LedgerForm,Workflow,clean,fieldError,stamp,workflowUrl} from '../../src/lab';
import {Action,Panel,Pill,Table} from '../../src/ui';

const base=appUrl('/donations');
const seed=[
 {type:'Project created',data:{id:'P-010',name:'Community Reading Room'}},
 {type:'Project created',data:{id:'P-020',name:'Rainwater Harvesting'}},
 {type:'Donation recorded',data:{id:'D-010',donor:'Ananya Sharma',amount:1250000}},
 {type:'Donation allocated',data:{donation:'D-010',project:'P-010',amount:800000}},
 {type:'Disbursement recorded',data:{project:'P-010',amount:320000,receipt:'REC-BOOKS-001',purpose:'Books and library supplies'}},
];
const rupees=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});
const money=cents=>rupees.format(cents/100);

function amountFrom(value){
 const match=/^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(String(value).trim());
 if(!match)throw fieldError('amount','Enter a rupee amount with up to two decimal places.');
 const amount=Number(match[1])*100+Number((match[2]||'').padEnd(2,'0'));
 if(!amount)throw fieldError('amount','Enter an amount greater than zero.');
 return amount;
}

function balances(chain){
 const projects=new Map(),donations=new Map();
 const totals={received:0,allocated:0,spent:0};
 for(const {type,data} of chain){
  if(type==='Project created')projects.set(data.id,{...data,allocated:0,spent:0});
  if(type==='Donation recorded'){donations.set(data.id,{...data,allocated:0});totals.received+=data.amount;}
  if(type==='Donation allocated'){projects.get(data.project).allocated+=data.amount;donations.get(data.donation).allocated+=data.amount;totals.allocated+=data.amount;}
  if(type==='Disbursement recorded'){projects.get(data.project).spent+=data.amount;totals.spent+=data.amount;}
 }
 return {projects,donations,...totals};
}

export default function Donations(){
 const [blocks,append]=useLedger('donations',seed);
 const {projects,donations,received,allocated,spent}=balances(blocks);
 const management=appPath.endsWith('/manage');
 const params=new URLSearchParams(location.search);
 const projectFilter=params.get('project')||'';
 const selectedProject=projects.get(projectFilter);
 const [donationId,setDonationId]=useState(params.get('donation')||'');
 const [projectId,setProjectId]=useState(projectFilter);
 const [amountValue,setAmountValue]=useState('');
 const actions=[['receive','Record donation'],['project','Create project'],['allocate','Allocate donation'],['disburse','Record disbursement']];
 const filterUrl=values=>base+'?'+new URLSearchParams(values);
 function selector(label,name,entries,selection={}){
  return <Field label={label}><select name={name} required {...(selection.value===undefined?{defaultValue:''}:selection)}><option value="" disabled>Select {label.toLowerCase()}</option>{entries.map(([key,text])=><option key={key} value={key}>{text}</option>)}</select></Field>;
 }
 function amount(limit,message){
  let overLimit=false;
  try{overLimit=limit!==undefined&&amountFrom(amountValue)>limit;}catch{}
  return <Field label="Amount (INR)" name="amount" inputMode="decimal" maxLength={11}
   hint={limit!==undefined?'Available: '+money(limit):undefined}
   problem={overLimit?message:undefined} onChange={event=>setAmountValue(event.target.value)}/>;
 }
 async function createProject(fields){
  const name=clean(fields.get('name'),'name');
  const id='P-'+crypto.randomUUID().slice(0,8).toUpperCase();
  await append('Project created',{id,name},chain=>{
   if([...balances(chain).projects.values()].some(project=>project.name.toLowerCase()===name.toLowerCase()))throw fieldError('name','A project with this name already exists.');
  });
  return {message:'Project created.',actions:<a href={filterUrl({project:id})}>View project</a>};
 }
 async function receive(fields){
  const data={id:'D-'+crypto.randomUUID().slice(0,8).toUpperCase(),donor:clean(fields.get('donor'),'donor'),amount:amountFrom(fields.get('amount'))};
  await append('Donation recorded',data);
  return {message:'Donation recorded as '+data.id+'.',actions:<><a href={workflowUrl(base,'allocate',{donation:data.id})}>Allocate this donation</a><a href={filterUrl({search:data.id})}>View donation record</a></>};
 }
 async function allocate(fields){
  const data={donation:clean(fields.get('donation'),'donation'),project:clean(fields.get('project'),'project'),amount:amountFrom(fields.get('amount'))};
  await append('Donation allocated',data,chain=>{
   const current=balances(chain),donation=current.donations.get(data.donation);
   if(!donation||!current.projects.has(data.project))throw Error('Select an existing donation and project.');
   if(data.amount>donation.amount-donation.allocated)throw fieldError('amount','Amount exceeds the unallocated donation balance.');
  });
  setAmountValue('');
  setDonationId('');
  return {message:'Donation allocated to the project.',actions:<><a href={filterUrl({project:data.project})}>View project</a><a href={workflowUrl(base,'disburse',{project:data.project})}>Record project spending</a></>};
 }
 async function disburse(fields){
  const data={project:clean(fields.get('project'),'project'),amount:amountFrom(fields.get('amount')),receipt:clean(fields.get('receipt'),'receipt').toUpperCase(),purpose:clean(fields.get('purpose'),'purpose')};
  await append('Disbursement recorded',data,chain=>{
   const project=balances(chain).projects.get(data.project);
   if(!project||data.amount>project.allocated-project.spent)throw fieldError('amount','Amount exceeds the project’s available balance.');
   if(chain.some(block=>block.type==='Disbursement recorded'&&block.data.receipt===data.receipt))throw fieldError('receipt','This receipt reference has already been used.');
  });
  setAmountValue('');
  return {message:'Disbursement and receipt recorded.',actions:<a href={filterUrl({project:data.project,search:data.receipt})}>View receipt record</a>};
 }
 const projectOptions=[...projects.values()].map(project=>[project.id,project.name]);
 const donationOptions=[...donations.values()].filter(d=>d.amount>d.allocated).map(d=>[d.id,d.id+' · '+d.donor+' · '+money(d.amount-d.allocated)]);
 const donation=donations.get(donationId);
 const project=projects.get(projectId);
 const search=params.get('search')||'';
 const type=params.get('type')||'';
 const date=params.get('date')||'';
 const transactionTypes=['Donation recorded','Donation allocated','Disbursement recorded'];
 const transactions=blocks.filter(block=>{
  const {data}=block;
  const donor=donations.get(data.donation)?.donor;
  const searchable=[data.id,data.receipt,data.donation,data.donor,donor,data.purpose,projects.get(data.project)?.name];
  const localDate=new Date(block.timestamp).toLocaleDateString('sv-SE');
  return data.amount&&(!projectFilter||data.project===projectFilter)&&(!type||block.type===type)&&
   (!date||localDate===date)&&(!search||searchable.some(value=>value?.toLowerCase().includes(search.trim().toLowerCase())));
 });
 return <Lab base={base} title="Donation Transparency Tracker" theme="ocean" icon="donation" description="Follow every recorded donation from receipt through allocation to project spending." workflow="Manage Funds" blocks={blocks}>
 {management?<Workflow actions={actions} onChange={()=>setAmountValue('')}>{active=>{
  if(active==='receive')return <Panel title="Record Donation" icon="donation-workflow"><LedgerForm label="Record Donation" onSubmit={receive}><Field label="Donor name or alias" name="donor" maxLength={90}/>{amount()}</LedgerForm></Panel>;
  if(active==='project')return <Panel title="Create Project" icon="institutions"><LedgerForm label="Create Project" onSubmit={createProject}><Field label="Project name" name="name" maxLength={100}/></LedgerForm></Panel>;
  if(active==='allocate')return <Panel title="Allocate Donation" icon="analytics"><LedgerForm label="Allocate Donation" onSubmit={allocate}>
   {selector('Donation','donation',donationOptions,{value:donationOptions.some(([id])=>id===donationId)?donationId:'',onChange:event=>setDonationId(event.target.value)})}
   {selector('Project','project',projectOptions)}{amount(donation?donation.amount-donation.allocated:undefined,'Amount exceeds the unallocated donation balance.')}
  </LedgerForm></Panel>;
  return <Panel title="Record Disbursement" icon="donation-workflow"><LedgerForm label="Record Disbursement" onSubmit={disburse}>
   {selector('Project','project',projectOptions,{value:projectId,onChange:event=>setProjectId(event.target.value)})}
   {amount(project?project.allocated-project.spent:undefined,'Amount exceeds the project’s available balance.')}
   <Field label="Receipt reference" name="receipt" maxLength={75}/><Field label="Spending purpose" name="purpose" maxLength={150}/>
  </LedgerForm></Panel>;
 }}</Workflow>:<>
  <Panel title="Funds Flow" icon="analytics">
   <ol className="fund-flow">{[['Received',received],['Unallocated',received-allocated],['Allocated',allocated],['Disbursed',spent]].map(([label,value])=><li key={label}><span>{label}</span><strong>{money(value)}</strong></li>)}</ol>
   <small>Received funds are split between unallocated and allocated amounts. Disbursed funds are spending from allocations.</small>
  </Panel>
  <Panel title="Project Balances" icon="donation" action={<Action href={base+'/manage'} icon="donation-workflow">Manage Funds</Action>}>
   <Table headers={['Project','Allocated','Disbursed','Available']} mobileColumns={[0,3]} rows={[...projects.values()].map(p=>[<a href={filterUrl({project:p.id})+'#project-transactions'}>{p.name}</a>,money(p.allocated),money(p.spent),money(p.allocated-p.spent)])}/>
  </Panel>
  <div id="project-transactions"><Panel title="Donation & Receipt Ledger" detail={selectedProject?.name} icon="explorer">
   {selectedProject&&<dl className="record-summary">
    <div><dt>Allocated</dt><dd>{money(selectedProject.allocated)}</dd></div><div><dt>Disbursed</dt><dd>{money(selectedProject.spent)}</dd></div><div><dt>Available</dt><dd>{money(selectedProject.allocated-selectedProject.spent)}</dd></div>
   </dl>}
   <form className="ledger-filters" action={base+'#project-transactions'}>
    <label>Project<select name="project" defaultValue={projectFilter}><option value="">All projects</option>{projectOptions.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    <label>Transaction type<select name="type" defaultValue={type}><option value="">All transactions</option>{transactionTypes.map(name=><option key={name}>{name}</option>)}</select></label>
    <label>Date<input type="date" name="date" defaultValue={date}/></label>
    <label>Donor or reference<input name="search" defaultValue={search}/></label>
    <div className="toolbar"><button>Apply filters</button>{(projectFilter||type||date||search)&&<a href={base+'#project-transactions'}>Clear filters</a>}</div>
   </form>
   <Table headers={['Transaction','Donor or project','Amount','Receipt or reference','Recorded']} mobileColumns={[0,2]} rows={[...transactions].reverse().map(b=>[
    <Pill tone="neutral">{b.type}</Pill>,b.data.donor||projects.get(b.data.project)?.name,money(b.data.amount),
    b.data.receipt?<span>{b.data.receipt}<small className="receipt-purpose">{b.data.purpose}</small></span>:
    b.data.donation?<a href={filterUrl({search:b.data.donation})+'#project-transactions'}>{b.data.donation}</a>:b.data.id,stamp(b),
   ])}/>
  </Panel></div>
 </>}
 <p className="muted lab-note">Demo amounts in INR. The tracker records entries and receipt references in this browser.</p>
 </Lab>;
}
