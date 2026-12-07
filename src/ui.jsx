import {LearningControls} from './learning';
import {appPath,appUrl,currentUrl} from './routes';
import React,{useEffect,useState} from 'react';
import {ArrowUpRight,ShieldCheck,UserRound} from 'lucide-react';
import {AppIcon,Icon} from './icons';
import {Area,AreaChart,CartesianGrid,Cell,Pie,PieChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import QRCode from 'qrcode';
export function Shell({theme,title,subtitle,nav,children,blocks,side=false,appIcon=theme==='blue'?'certificate':theme==='violet'?'vote':'supply'}){

 const links=<nav aria-label={title}>{nav.map(([label,url,icon])=><a key={url} className={currentUrl===url?'active':''} aria-current={currentUrl===url?'page':undefined} href={url}><Icon name={icon}/>{label}</a>)}</nav>;
 const brand=<a className="brand" href={nav[0][1]}><AppIcon name={appIcon}/><span>{title}{subtitle&&<small>{subtitle}</small>}</span></a>;
 return <div className={'shell '+theme+(side?' side':'')} data-page={appPath.split('/')[2]||'dashboard'} >{side&&<aside>{brand}{links}<div className="asideart"><AppIcon name="certificate" size={92}/><b>Blockchain for<br/>Trusted Education</b></div></aside>}<div className="surface"><header>{side?<div><b>{nav.find(x=>x[1]===currentUrl)?.[0].replace(/^Dashboard$/,'Certificates Dashboard')||'Certificates Dashboard'}</b><small>Academic credential management</small></div>:brand}{theme==='violet'&&links}<div className="account"><a href={appUrl('/')} title="Back to Applications" aria-label="Applications"><Icon name="apps"/><span>Applications</span></a><Icon name="bell" className="notification-icon"/><span className="avatar"><UserRound size={17}/></span><span>{side?'Dr. Arjun Mehta':'Demo User'}<small>{side?'Administrator':'Local Demo'}</small></span></div></header><LearningControls blocks={blocks} appIcon={appIcon}/>{!side&&theme!=='violet'&&links}<main>{children}</main><footer><span><Icon name={appIcon} size={17}/>{title}</span><span>Powered by <b>Indian Servers & AIMER Society</b></span></footer></div></div>
}
export function Hero({title,description,kind}){return <section className="hero"><div><h1>{title}</h1><p>{description}</p></div><Icon name={kind} size={112} className="hero-object"/></section>}
export function Panel({title,detail,icon,action,children,className=''}){return <section className={'panel '+className}><div className="panelhead">{icon&&<Icon name={icon} size={22}/>}<div><h2>{title}</h2>{detail&&<small>{detail}</small>}</div>{action}</div>{children}</section>}
export function Stats({items}){return <div className="stats">{items.map(([name,value,icon,color,note])=><article className="stat" key={name} style={{'--stat':color}}><span className="statIcon"><Icon name={icon} size={26}/></span><div><small>{name}</small><strong>{value}</strong>{note&&<span className="statNote">{note}</span>}</div></article>)}</div>}
export function Pill({children,tone='success'}){return <span className={'pill '+tone}>{children}</span>}
export function Table({headers,rows,mobileColumns,empty='No records found.'}){
 if(!rows.length)return <p className="muted">{empty}</p>;
 return <>
  <div className={'tablewrap'+(mobileColumns?' responsive-table':'')}><table><thead><tr>{headers.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{row.map((item,j)=><td key={j}>{item}</td>)}</tr>)}</tbody></table></div>
  {mobileColumns&&<ul className="mobile-records">{rows.map((row,i)=><li key={i}>
   <dl>{mobileColumns.map(j=><React.Fragment key={j}><dt>{headers[j]}</dt><dd>{row[j]}</dd></React.Fragment>)}</dl>
   <details><summary>Record details</summary><dl>{headers.map((header,j)=>!mobileColumns.includes(j)&&<React.Fragment key={j}><dt>{header}</dt><dd>{row[j]}</dd></React.Fragment>)}</dl></details>
  </li>)}</ul>}
 </>;
}
export function Trend({data}){const id=React.useId();return <div className="chart"><ResponsiveContainer><AreaChart data={data} margin={{left:-23,right:8,top:8}}><defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="var(--accent)" stopOpacity=".43"/><stop offset="1" stopColor="var(--accent)" stopOpacity=".025"/></linearGradient></defs><CartesianGrid vertical={false} stroke="#e5eaf4"/><XAxis dataKey="name" tickLine={false} axisLine={false}/><YAxis allowDecimals={false} tickLine={false} axisLine={false}/><Tooltip/><Area type="monotone" dataKey="value" stroke="var(--accent)" strokeWidth={2} dot={{r:3,fill:'var(--accent)',stroke:'#fff'}} fill={'url(#'+id+')'}/></AreaChart></ResponsiveContainer></div>}
export function Donut({data,label}){const sum=data.reduce((n,x)=>n+x.value,0);return <div className="donut"><div><ResponsiveContainer width="100%" height={145}><PieChart><Pie data={sum?data:[{name:'No records',value:1,color:'#e4eaf6'}]} dataKey="value" innerRadius="69%" outerRadius="95%" startAngle={90} endAngle={-270} stroke="none">{(sum?data:[{color:'#e4eaf6'}]).map((x,i)=><Cell key={i} fill={x.color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer><span><b>{sum}</b><small>{label}</small></span></div><ul>{data.map(x=><li key={x.name}><i style={{background:x.color}}/>{x.name}<b>{x.value}</b></li>)}</ul></div>}
export function QR({value}){const [png,set]=useState('');useEffect(()=>{let active=true;QRCode.toDataURL(value,{margin:1,width:240}).then(p=>{if(active)set(p)}).catch(()=>set(''));return()=>{active=false}},[value]);return png&&<img className="qr" src={png} alt="Verification QR code"/>}
export function Fields({items}){return <div className="fields">{items.map(([label,name,value='',options])=><label key={name}>{label}{options?<select name={name} defaultValue={value}>{options.map(o=><option key={o}>{o}</option>)}</select>:<input name={name} defaultValue={value} required/>}</label>)}</div>}
export function Notice({children,error=false}){return children&&<div role="status" className={'notice '+(error?'error':'')}><ShieldCheck size={19}/>{children}</div>}
export function Action({href,icon,children}){return <a className="action" href={href}><Icon name={icon} size={22}/>{children}<ArrowUpRight size={16}/></a>}
export function BlockTable({blocks,responsive}){return <Table mobileColumns={responsive?[0,2]:undefined} headers={['Block','Transaction hash','Action','Timestamp','Status']} rows={[...blocks].reverse().map(b=>['#'+b.number,<code title={b.hash}>{b.hash.slice(0,20)}…</code>,b.type,new Date(b.timestamp).toLocaleString(),<Pill>Recorded</Pill>])}/>}
export function Audit({blocks,responsive=false}){
 const [result,setResult]=useState(null);
 const [busy,setBusy]=useState(false);
 async function run(simulated){
  setBusy(true);
  try{
   const {inspectLedger}=await import('./ledger');
   const copy=structuredClone(blocks);
   if(simulated&&copy.length)copy[0].data={modified:true};
   setResult({...await inspectLedger(copy),simulated,time:new Date(),source:blocks});
  }finally{setBusy(false)}
 }
 const current=result?.source===blocks?result:null;
 return <>
  <div className="toolbar"><button disabled={busy} onClick={()=>run(false)}>Validate ledger</button><button className="secondary" onClick={()=>run(true)} disabled={busy||!blocks.length}>Simulate tampering</button></div>
  {current&&<div className="audit-result"><Notice error={current.failedBlock!==null}>{current.failedBlock===null?'Ledger hash chain is intact.':'Hash mismatch detected in the ledger copy.'}</Notice>
   <dl><dt>Check</dt><dd>{current.simulated?'Simulated tampering':'Current ledger'}</dd><dt>Blocks checked</dt><dd>{current.checked}</dd><dt>Checked at</dt><dd>{current.time.toLocaleString()}</dd>{current.failedBlock!==null&&<><dt>First failing block</dt><dd>#{current.failedBlock}</dd></>}</dl>
  </div>}
  <BlockTable blocks={blocks} responsive={responsive}/>
 </>;
}
