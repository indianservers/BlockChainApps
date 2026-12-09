import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=new URL((process.env.TEST_URL||'http://127.0.0.1:5173').replace(/\/$/,'')+'/');
const scenarios=[
 {path:'certificates',key:'certificates',title:'Verify a modified certificate',field:'Presented grade',button:'Check certificate',
  steps:[['A','The fingerprint matches grade A.'],['B','The fingerprint changed. The presented grade does not match']],hashes:true},
 {path:'voting',key:'voting',title:'Catch a duplicate vote',field:'Candidate for Voter 07',button:'Cast practice vote',
  steps:[['North','Vote recorded for North.'],['North','Duplicate blocked. Choose the other candidate'],['South','Duplicate blocked. Changing the candidate']]},
 {path:'supply-chain',key:'supply',title:'Send a batch through its next checkpoint',field:'Transfer to',initial:'Packaging Centre',button:'Attempt handoff',
  steps:[['Transporter','Handoff rejected.'],['Packaging Centre','Handoff accepted.']]},
 {path:'land-registry',key:'land-registry',title:'Approve a parcel transfer',field:'Registry action',button:'Apply registry action',
  steps:[['approve','Approval blocked.'],['request','Transfer requested.'],['approve','Owner history: Nila → Arun.']]},
 {path:'donations',key:'donations',title:'Reconcile a project payout',field:'Proposed payout in INR',button:'Check practice payout',
  steps:[['400','Payout rejected.'],['300','would leave ₹50.'],['350','The available balance is ₹0.']]},
 {path:'document-vault',key:'documents',title:'Spot a one-byte document change',field:'Document text to verify',button:'Compare fingerprints',
  steps:[['Meeting at noon.','Exact match.'],['Meeting at five.','change exactly one ASCII character.'],['Meeting at noon!','Fingerprint mismatch detected']],hashes:true,input:true},
];

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
const page=await browser.newPage({viewport:{width:390,height:844}});
page.setDefaultTimeout(12000);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
async function navigate(path=''){
 const response=await page.goto(new URL(path,base).href,{waitUntil:'commit'});
 assert.equal(response.status(),200);
}
try{
 await navigate();
 await page.getByRole('switch',{name:'Learn Blockchain'}).check();
 for(const scenario of scenarios){
  await navigate(scenario.path+'/');
  assert(await page.getByRole('switch',{name:'Learn Blockchain'}).isChecked());
  await page.getByRole('button',{name:'Open learning guide'}).click();
  const lesson=page.getByRole('dialog',{name:'Learn Blockchain'});
  if(scenario.key!=='documents')await lesson.getByLabel('Recorded transaction').locator('option').first().waitFor({state:'attached'});
  const snapshot=()=>page.evaluate(key=>localStorage.getItem('blockchain-lab:'+key),scenario.key);
  const before=await snapshot();

  await lesson.getByRole('button',{name:'Consensus demo'}).click();
  const broadcast=lesson.getByRole('button',{name:'Broadcast proposal'});
  if(scenario.key==='certificates'){
   for(const index of [3,4,5])await lesson.getByRole('checkbox',{name:'Validator '+index}).uncheck();
   await broadcast.click();
   await lesson.getByRole('heading',{name:'Consensus not reached'}).waitFor();
   await lesson.getByText('Practice chain tip: block #1',{exact:true}).waitFor();
   assert.equal(await lesson.getByText('Offline',{exact:true}).count(),3);
   await lesson.getByRole('checkbox',{name:'Validator 3'}).check();
   await broadcast.click();
   await lesson.getByRole('heading',{name:'Consensus reached',exact:true}).waitFor();
   await lesson.getByText('Practice chain tip: block #2',{exact:true}).waitFor();
   assert.equal(await lesson.getByText('Accept',{exact:true}).count(),3);
   for(const [proposal,reason] of [['wrong-parent','Reject: previous hash does not match'],['changed','Reject: block hash does not match its data']]){
    await lesson.getByLabel('Block proposal').selectOption(proposal);
    await broadcast.click();
    await lesson.getByText(reason,{exact:true}).first().waitFor();
    assert.equal(await lesson.getByText(reason,{exact:true}).count(),3);
    await lesson.getByRole('heading',{name:'Consensus not reached'}).waitFor();
   }
   await lesson.getByRole('button',{name:'Reset consensus demo'}).click();
   assert.equal(await lesson.getByRole('checkbox',{checked:true}).count(),5);
   assert.equal(await lesson.getByLabel('Block proposal').inputValue(),'valid');
  }
  await broadcast.click();
  await lesson.getByText(/5 of 5 validators accepted/).waitFor();

  await lesson.getByRole('button',{name:'Hands-on challenge'}).click();
  await lesson.getByRole('heading',{name:scenario.title,exact:true}).waitFor();
  const field=lesson.getByLabel(scenario.field,{exact:true});
  for(const [value,message] of scenario.steps){
   if(scenario.input)await field.fill(value);
   else await field.selectOption(value);
   await lesson.getByRole('button',{name:scenario.button,exact:true}).click();
   await lesson.getByText(message,{exact:false}).waitFor();
  }
  await lesson.getByRole('heading',{name:'Challenge complete',exact:true}).waitFor();
  if(scenario.hashes){
   const hashes=await lesson.locator('.learn-hashes code').allTextContents();
   assert.equal(hashes.length,2);
   assert.notEqual(hashes[0],hashes[1]);
   hashes.forEach(hash=>assert.match(hash,/^[a-f0-9]{64}$/));
  }
  assert.equal(await snapshot(),before);
  const bounds=await lesson.boundingBox();
  assert(bounds.x>=0&&bounds.x+bounds.width<=390);
  assert(await lesson.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth));
  await lesson.getByRole('button',{name:'Reset challenge'}).click();
  assert.equal(await lesson.getByRole('heading',{name:'Challenge complete',exact:true}).count(),0);
  assert.equal(await field.inputValue(),scenario.initial??scenario.steps[0][0]);
  await lesson.getByRole('button',{name:'Close learning guide'}).click();
 }
 assert.deepEqual(errors,[]);
 console.log('Consensus outcomes and all six hands-on challenges passed at '+base.href);
}catch(error){
 console.error('Learning activity check failed at '+page.url());
 throw error;
}finally{
 await browser.close();
}