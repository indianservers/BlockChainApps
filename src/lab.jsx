import {appPath} from './routes';
import React,{cloneElement,createContext,useContext,useId,useRef,useState} from 'react';
import {audit} from './ledger';
import {Audit,Hero,Notice,Panel,Shell} from './ui';

export function Lab({base,title,theme,icon,description,workflow,blocks,children}){
 const working=appPath.endsWith('/manage');
 const auditing=appPath.endsWith('/audit');
 const workflowIcon=icon+'-workflow';
 const block=blocks.find(item=>String(item.number)===new URLSearchParams(location.search).get('block'));
 const nav=[['Dashboard',base,'dashboard'],[workflow,base+'/manage',workflowIcon],['Ledger Audit',base+'/audit','explorer']];
 return <Shell blocks={blocks} theme={theme} appIcon={icon} title={title} subtitle="Local Blockchain Lab" nav={nav}>
  <Hero title={working?workflow:title} description={description} kind={working?workflowIcon:auditing?'explorer':icon}/>
  {auditing?<Panel title="Ledger Audit" detail="Inspect SHA-256-linked transactions and test a modified copy." icon="explorer">{block&&<dl className="record-summary"><div><dt>Block #{block.number}</dt><dd>{block.type}</dd></div><div><dt>Recorded</dt><dd>{stamp(block)}</dd></div><div><dt>Transaction hash</dt><dd><code>{block.hash}</code></dd></div></dl>}<Audit blocks={blocks} responsive/></Panel>:children}
 </Shell>;
}

const FormErrors=createContext(null);

export function workflowUrl(base,action,params={}){
 const query=new URLSearchParams({action,...params});
 return base+'/manage?'+query;
}

export function Workflow({actions,children,onChange}){
 const [chosen,setChosen]=useState(new URLSearchParams(location.search).get('action'));
 const active=actions.find(action=>action[0]===chosen)?.[0]||actions[0][0];
 return <div className="lab-workflow">
  <div className="workflow-picker" role="group" aria-label="Choose a workflow">
   {actions.map(([id,label])=><button key={id} type="button" className={id===active?'':'secondary'} aria-pressed={id===active} onClick={()=>{if(id!==active){setChosen(id);onChange?.();}}}>{label}</button>)}
  </div>
  <div key={active}>{children(active)}</div>
 </div>;
}

export function Field({label,name,children,hint,problem,...props}){
 const id=useId();
 const validation=useContext(FormErrors);
 const field=name??children?.props.name;
 const error=validation&&validation.field===field?validation.message:problem;
 const attributes={'aria-labelledby':id,'aria-invalid':error?true:undefined,
  'aria-describedby':[hint&&id+'-hint',error&&id+'-error'].filter(Boolean).join(' ')||undefined};
 return <label><span id={id}>{label}</span>
  {children?cloneElement(children,attributes):<input name={name} required {...props} {...attributes}/>}
  {hint&&<small id={id+'-hint'}>{hint}</small>}
  {error&&<small id={id+'-error'} className="field-error" role="alert">{error}</small>}
 </label>;
}

export function fieldError(field,message){
 return Object.assign(new Error(message),{field});
}

export function LedgerForm({onSubmit,label,children,reset=true,disabled=false,clearOnChange=false,busyLabel='Processing…'}){
 const pending=useRef(false);
 const feedback=useRef(null);
 const [status,setStatus]=useState(null);
 const [busy,setBusy]=useState(false);
 function showError(error,form){
  setStatus({message:error.message,error:true,field:error.field});
  if(error.field){
   requestAnimationFrame(()=>form.elements.namedItem(error.field)?.focus());
  }else{
   requestAnimationFrame(()=>feedback.current?.focus());
  }
 }
 async function submit(event){
  event.preventDefault();
  if(pending.current||disabled)return;
  const form=event.currentTarget;
  const invalid=Array.from(form.elements).find(control=>control.willValidate&&!control.validity.valid);
  if(invalid){
   showError(fieldError(invalid.name,invalid.validationMessage),form);
   return;
  }
  pending.current=true;
  setBusy(true);
  setStatus(null);
  try{
   const response=await onSubmit(new FormData(form));
   if(reset)form.reset();
   setStatus(typeof response==='string'?{message:response}:response);
  }catch(error){showError(error,form);}
  finally{pending.current=false;setBusy(false);}
 }
 return <form className="lab-form" noValidate onSubmit={submit} onChange={event=>{if(clearOnChange||status?.field===event.target.name)setStatus(null)}}>
  <FormErrors.Provider value={status?.error&&status.field?status:null}>
   <div className="fields">{children}</div>
  </FormErrors.Provider>
  {(!disabled||!status)&&<button type="submit" className="wide" disabled={busy||disabled}>{busy?busyLabel:label}</button>}
  {status&&!status.field&&<div ref={feedback} tabIndex={-1}><Notice error={status.error}>{status.message}</Notice></div>}
  {status?.details&&<div className="form-result">{status.details}</div>}
  {status?.actions&&<div className="toolbar next-actions">{status.actions}</div>}
 </form>;
}

export function clean(value,field){
 const text=String(value??'').trim();
 if(!text)throw fieldError(field,'Enter a value for this field.');
 return text;
}

export async function checkChain(chain){
 if(!await audit(chain))throw Error('Ledger integrity check failed.');
}

export const stamp=block=>new Date(block.timestamp).toLocaleString();