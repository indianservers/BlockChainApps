import {appPath,appUrl} from '../../src/routes';
import React from 'react';
import {useLedger} from '../../src/ledger';
import {Field,Lab,LedgerForm,clean,stamp} from '../../src/lab';
import {Action,Panel,Pill,Stats,Table} from '../../src/ui';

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
 if(!match)throw Error('Enter a rupee amount with up to two decimal places.');
 const amount=Number(match[1])*100+Number((match[2]||'').padEnd(2,'0'));
 if(!amount)throw Error('Enter an amount greater than zero.');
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
 const projectFilter=new URLSearchParams(location.search).get('project');
 function selector(label,name,entries){
  return <Field label={label}><select name={name} required defaultValue=""><option value="" disabled>Select {label.toLowerCase()}</option>{entries.map(([key,text])=><option key={key} value={key}>{text}</option>)}</select></Field>;
 }
 function amount(){return <Field label="Amount (INR)" name="amount" inputMode="decimal" maxLength={11}/>;}
 async function createProject(fields){
  const name=clean(fields.get('name'));
  const id='P-'+crypto.randomUUID().slice(0,8).toUpperCase();
  await append('Project created',{id,name},chain=>{
   if([...balances(chain).projects.values()].some(project=>project.name.toLowerCase()===name.toLowerCase()))throw Error('A project with this name already exists.');
  });
  return 'Project created.';
 }
 async function receive(fields){
  const data={id:'D-'+crypto.randomUUID().slice(0,8).toUpperCase(),donor:clean(fields.get('donor')),amount:amountFrom(fields.get('amount'))};
  await append('Donation recorded',data);
  return 'Donation recorded as '+data.id+'.';
 }
 async function allocate(fields){
  const data={donation:clean(fields.get('donation')),project:clean(fields.get('project')),amount:amountFrom(fields.get('amount'))};
  await append('Donation allocated',data,chain=>{
   const current=balances(chain),donation=current.donations.get(data.donation);
   if(!donation||!current.projects.has(data.project))throw Error('Select an existing donation and project.');
   if(data.amount>donation.amount-donation.allocated)throw Error('Amount exceeds the unallocated donation balance.');
  });
  return 'Donation allocated to the project.';
 }
 async function disburse(fields){
  const data={project:clean(fields.get('project')),amount:amountFrom(fields.get('amount')),receipt:clean(fields.get('receipt')).toUpperCase(),purpose:clean(fields.get('purpose'))};
  await append('Disbursement recorded',data,chain=>{
   const project=balances(chain).projects.get(data.project);
   if(!project||data.amount>project.allocated-project.spent)throw Error('Amount exceeds the project’s available balance.');
   if(chain.some(block=>block.type==='Disbursement recorded'&&block.data.receipt===data.receipt))throw Error('This receipt reference has already been used.');
  });
  return 'Disbursement and receipt recorded.';
 }
 const projectOptions=[...projects.values()].map(project=>[project.id,project.name]);
 const transactions=blocks.filter(block=>block.data.amount&&(!projectFilter||block.data.project===projectFilter));
 return <Lab base={base} title="Donation Transparency Tracker" theme="ocean" icon="donation" description="Follow every recorded donation from receipt through allocation to project spending." workflow="Manage Funds" blocks={blocks}>
 {management?<div className="grid halves">
  <Panel title="Record Donation" icon="donation-workflow"><LedgerForm label="Record Donation" onSubmit={receive}><Field label="Donor name or alias" name="donor" maxLength={90}/>{amount()}</LedgerForm></Panel>
  <Panel title="Create Project" icon="institutions"><LedgerForm label="Create Project" onSubmit={createProject}><Field label="Project name" name="name" maxLength={100}/></LedgerForm></Panel>
  <Panel title="Allocate Donation" icon="analytics"><LedgerForm label="Allocate Donation" onSubmit={allocate}>
   {selector('Donation','donation',[...donations.values()].filter(d=>d.amount>d.allocated).map(d=>[d.id,d.id+' · '+d.donor+' · '+money(d.amount-d.allocated)]))}
   {selector('Project','project',projectOptions)}{amount()}
  </LedgerForm></Panel>
  <Panel title="Record Disbursement" icon="donation-workflow"><LedgerForm label="Record Disbursement" onSubmit={disburse}>
   {selector('Project','project',projectOptions)}{amount()}<Field label="Receipt reference" name="receipt" maxLength={75}/><Field label="Spending purpose" name="purpose" maxLength={150}/>
  </LedgerForm></Panel>
 </div>:<>
  <Stats items={[[ 'Donations received',money(received),'donation','#147bae'],['Unallocated donations',money(received-allocated),'donation-workflow','#03847d'],['Allocated to projects',money(allocated),'analytics','#346dc4'],['Disbursed',money(spent),'verify','#3c7b50']]}/>
  <Panel title="Project Balances" icon="donation" action={<Action href={base+'/manage'} icon="donation-workflow">Manage Funds</Action>}>
   <Table headers={['Project','Allocated','Disbursed','Available']} rows={[...projects.values()].map(p=>[<a href={base+'?project='+encodeURIComponent(p.id)}>{p.name}</a>,money(p.allocated),money(p.spent),money(p.allocated-p.spent)])}/>
  </Panel>
  <Panel title="Donation & Receipt Ledger" detail={projectFilter?projects.get(projectFilter)?.name:undefined} icon="explorer" action={projectFilter&&<a href={base}>Show all</a>}>
   <Table headers={['Transaction','Donor or project','Amount','Receipt or reference','Recorded']} rows={[...transactions].reverse().map(b=>[<Pill tone="neutral">{b.type}</Pill>,b.data.donor||projects.get(b.data.project)?.name,money(b.data.amount),b.data.receipt?<span title={b.data.purpose}>{b.data.receipt}<small className="receipt-purpose">{b.data.purpose}</small></span>:b.data.donation||b.data.id,stamp(b)])}/>
  </Panel>
 </>}
 <p className="muted lab-note">Demo amounts in INR. The tracker records entries and receipt references in this browser.</p>
 </Lab>;
}