import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'msedge'});
const page = await browser.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const origin = process.env.TEST_URL || 'http://127.0.0.1:5173';
async function route(path, text) {
  await page.goto(origin + path);
  await page.getByText(text, {exact:true}).first().waitFor();
}
const learningToggle=()=>page.getByRole('switch',{name:'Learn Blockchain'});
async function checkLesson(storageKey,action){
  const lesson=page.getByRole('dialog',{name:'Learn Blockchain'});
  await lesson.getByRole('heading',{name:'See what was recorded'}).waitFor();
  const select=lesson.getByLabel('Recorded transaction');
  assert.match(await select.locator('option:checked').textContent(),new RegExp(action,'i'));
  const recorded=await page.evaluate(key=>localStorage.getItem(key),'blockchain-lab:'+storageKey);
  const blocks=JSON.parse(recorded);
  assert.equal(await select.inputValue(),blocks.at(-1).hash);
  await lesson.getByRole('button',{name:'Next'}).click();
  await lesson.getByText(blocks.at(-1).hash,{exact:true}).waitFor();
  await lesson.getByRole('button',{name:'Next'}).click();
  await lesson.getByText(blocks.at(-1).previous,{exact:true}).waitFor();
  await lesson.getByRole('button',{name:'Safe tampering demo'}).click();
  await lesson.getByLabel('Practice note to add to block #1').fill('Changed by the test learner');
  await lesson.getByRole('button',{name:'Apply change to copy'}).click();
  await lesson.getByRole('heading',{name:'Block #1 has a fingerprint mismatch'}).waitFor();
  await lesson.getByRole('heading',{name:'Block #2 has a broken link'}).waitFor();
  const hashes=await lesson.locator('.learn-hashes code').allTextContents();
  assert.notEqual(hashes[0],hashes[1]);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),'blockchain-lab:'+storageKey),recorded);
  await lesson.getByRole('button',{name:'Reset demo'}).click();
  assert.equal(await lesson.getByRole('heading',{name:'Block #2 has a broken link'}).count(),0);
  await lesson.getByRole('button',{name:'Close learning guide'}).click();
  await learningToggle().uncheck();
}
async function checkAudit(){
  await page.getByRole('button',{name:'Validate ledger'}).click();
  await page.getByText('Ledger hash chain is intact.').waitFor();
  await page.getByRole('button',{name:'Simulate tampering'}).click();
  await page.getByText('Hash mismatch detected in the ledger copy.').waitFor();
}
try {
  await page.goto(origin);
  await page.getByRole('heading',{name:/Experience Blockchain/}).waitFor();
  assert.equal(await page.locator('.portalgrid img.app-icon').count(),6);
  assert.equal(await page.locator('.portal-objects img.app-icon').count(),6);
  const favicon = await page.request.get(new URL(await page.locator('link[rel="icon"]').getAttribute('href'),origin).href);
  assert(favicon.ok());
  assert.match(favicon.headers()['content-type'],/image\/png/);
  for(const [name,path] of [['Academic Certificate Verification','/certificates'],['Blockchain Voting System','/voting'],['Supply Chain Tracking','/supply-chain'],['Land Title & Ownership Registry','/land-registry'],['Donation Transparency Tracker','/donations'],['Document Timestamp & Integrity Vault','/document-vault']]) {
    await page.getByRole('link',{name:new RegExp(name)}).click();
    await page.waitForURL(origin+path);
    await page.getByRole('link',{name:'Applications',exact:true}).click();
    await page.waitForURL(origin+'/');
  }
  await route('/certificates/institutions','Registered Institutions');
  await page.getByPlaceholder('Institution name').fill('QA Institute');
  await page.getByRole('button',{name:'Register Institution'}).click();
  await page.getByRole('cell',{name:'QA Institute'}).waitFor();
  await route('/certificates/issue','Student Name');
  await page.locator('select[name="institution"]').selectOption('QA Institute');
  await page.getByLabel('Student Name').fill('QA Student');
  await learningToggle().check();
  await page.getByRole('button',{name:'Generate & Issue Certificate'}).click();
  await checkLesson('certificates','Issued');
  const downloadButton = page.getByRole('button',{name:'Download PDF'});
  await downloadButton.waitFor();
  const [pdf] = await Promise.all([page.waitForEvent('download'),downloadButton.click()]);
  assert.equal((await readFile(await pdf.path())).subarray(0,5).toString(),'%PDF-');
  const [exported] = await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export record'}).click()]);
  const {payload} = JSON.parse(await readFile(await exported.path(),'utf8'));
  assert.equal(payload.institution,'QA Institute');
  await route('/certificates/verify','Verification Result');
  await page.locator('input[type=file]').setInputFiles({name:'different.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-other')});
  await page.getByText('No issued PDF matches this file hash.').waitFor();
  await page.locator('input[type=file]').setInputFiles(await pdf.path());
  await page.getByText('Certificate Verified — Authentic against the local ledger.').waitFor();
  await page.getByRole('button',{name:'Search by Certificate ID',exact:true}).click();
  await page.getByRole('textbox',{name:'Certificate ID',exact:true}).fill('UNRELATED');
  await page.getByRole('button',{name:'Simulate modification'}).click();
  await page.getByText('Certificate data modified. Signature validation failed.').waitFor();
  await route('/certificates/records','Certificates');
  await page.getByRole('textbox',{name:'Search certificates'}).fill('unknown student');
  await page.getByText('No records found.').waitFor();
  await page.getByRole('textbox',{name:'Search certificates'}).fill('QA Student');
  await page.getByRole('link',{name:payload.id}).click();
  await page.getByRole('button',{name:'Verify Certificate',exact:true}).click();
  await page.getByText('Certificate Verified — Authentic against the local ledger.').waitFor();
  page.on('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Revoke Certificate'}).click();
  await page.getByText('Certificate revoked.',{exact:true}).waitFor();
  await page.reload();
  await page.getByRole('button',{name:'Verify Certificate',exact:true}).click();
  await page.getByText('Certificate revoked.',{exact:true}).waitFor();
  await route('/certificates/explorer','Blockchain Explorer');
  await checkAudit();

  await route('/voting/cast','Voter Verification');
  await page.getByRole('radio',{name:'Select Aarav Sharma'}).check();
  await learningToggle().check();
  await page.getByRole('button',{name:'Cast My Vote'}).click();
  await checkLesson('voting','Vote cast');
  await page.getByText('Vote Successfully Recorded!').waitFor();
  await page.getByRole('button',{name:'Cast My Vote'}).click();
  await page.getByText('This voter has already voted in this election.').waitFor();
  await route('/voting','Elections Dashboard');
  await page.getByRole('button',{name:'View Manifesto'}).first().click();
  await page.getByRole('dialog').getByText('Upgrade campus facilities').waitFor();
  await page.getByRole('dialog').getByRole('button',{name:'Close'}).click();
  await page.getByRole('button',{name:'Manage Elections'}).click();
  await page.getByPlaceholder('Election title').fill('QA Election');
  await page.getByPlaceholder('Description').fill('Browser verification');
  await page.getByPlaceholder('Voter IDs, comma-separated').fill(', ,');
  await page.getByRole('button',{name:'Create & Open Election'}).click();
  await page.getByText('Enter a title, a description, and at least one voter ID.').waitFor();
  await page.getByPlaceholder('Voter IDs, comma-separated').fill('QA-1, QA-2');
  await page.getByRole('button',{name:'Create & Open Election'}).click();
  const qaElection=page.locator('article.election').filter({hasText:'QA Election'});
  await qaElection.getByRole('link',{name:'Vote Now'}).click();
  const castUrl=page.url();
  assert.equal(await page.getByRole('combobox',{name:'Voter ID'}).inputValue(),'QA-1');
  await page.getByRole('radio',{name:'Select Priya Verma'}).check();
  await page.getByRole('button',{name:'Cast My Vote'}).click();
  await page.getByText('Vote Successfully Recorded!').waitFor();
  await page.getByRole('combobox',{name:'Voter ID'}).selectOption('QA-2');
  await page.getByRole('radio',{name:'Select Rohan Mehta'}).check();
  await page.getByRole('button',{name:'Cast My Vote'}).click();
  await page.getByText('Vote Successfully Recorded!').waitFor();
  await route('/voting','Elections Dashboard');
  await page.getByRole('button',{name:'Manage Elections'}).click();
  await qaElection.getByRole('button',{name:'Close'}).click();
  await qaElection.getByRole('link',{name:'Results'}).click();
  await page.getByText('100.00%',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Open Audit'}).click();
  await checkAudit();
  await page.getByRole('button',{name:'Ledger Explorer',exact:true}).click();
  await page.getByRole('cell',{name:'Election closed'}).waitFor();
  await page.goto(castUrl);
  await page.getByRole('radio',{name:'Select Aarav Sharma'}).check();
  assert(await page.getByRole('button',{name:'Cast My Vote'}).isDisabled());

  await route('/supply-chain/manage','Product Registration');
  await page.getByLabel('Product Name').fill('QA Apples');
  await page.getByLabel('Quantity (kg)').fill('Infinity');
  await page.getByRole('button',{name:'Register Product'}).click();
  await page.getByText('Quantity must be a finite number greater than zero.').waitFor();
  await learningToggle().check();
  await page.getByLabel('Quantity (kg)').fill('125');
  await page.getByRole('button',{name:'Register Product'}).click();
  await checkLesson('supply','Batch registered');
  await page.getByText('Batch registered on the local ledger.').waitFor();
  await page.getByRole('button',{name:'Transfer Ownership'}).click();
  await page.getByText('Ownership transfer on the local ledger.').waitFor();
  await page.getByRole('button',{name:'Transfer Ownership'}).click();
  await page.getByText('Only the current owner role can update this batch.').waitFor();
  await page.getByRole('button',{name:'Packaging Centre',exact:true}).click();
  await page.getByLabel('Location',{exact:true}).fill('QA Checkpoint');
  await page.getByRole('button',{name:'Add Update'}).click();
  await page.getByText('Status updated on the local ledger.').waitFor();
  const batchId=await page.getByRole('textbox',{name:'Batch ID'}).inputValue();
  await page.getByRole('textbox',{name:'Batch ID'}).fill('missing');
  await page.getByRole('button',{name:'Verify',exact:true}).click();
  await page.getByText('No valid batch record found.').waitFor();
  await page.getByRole('textbox',{name:'Batch ID'}).fill(batchId.toLowerCase());
  await page.getByRole('button',{name:'Verify',exact:true}).click();
  await page.getByText('Batch record verified against the local ledger.').waitFor();
  assert.equal(await page.getByRole('textbox',{name:'Batch ID'}).inputValue(),batchId);
  await route('/supply-chain','Supply Chain Dashboard');
  await page.getByRole('textbox',{name:'Search shipments'}).fill('QA Apples');
  await page.getByRole('link',{name:new RegExp(batchId)}).click();
  const checkpoint=page.getByRole('button',{name:/QA Checkpoint/});
  await checkpoint.click();
  await page.getByRole('cell',{name:'Status updated'}).waitFor();
  await checkpoint.click();
  await page.getByRole('combobox',{name:'Product batch'}).selectOption('RCE-1023');
  await page.getByRole('heading',{name:'Organic Rice'}).waitFor();
  await route('/supply-chain/learning','Blockchain Transaction Explorer');
  await checkAudit();

  await route('/','Learn Blockchain');
  for(const app of ['Land Title & Ownership Registry','Donation Transparency Tracker','Document Timestamp & Integrity Vault']){
    await page.getByRole('link',{name:new RegExp(app)}).click();
    await page.getByRole('heading',{name:app}).waitFor();
    await page.getByRole('link',{name:'Applications',exact:true}).click();
    await page.waitForURL(origin+'/');
  }

  const panel=name=>page.locator('section.panel').filter({has:page.getByRole('heading',{name,exact:true})});
  const workflow=label=>page.getByRole('group',{name:'Choose a workflow'}).getByRole('button',{name:label,exact:true});
  await route('/land-registry/manage?action=review','Registrar Review');
  await page.getByText('There are no transfers awaiting review.').waitFor();
  await workflow('Register parcel').click();
  const registration=panel('Register Parcel');
  await registration.getByRole('button',{name:'Register Parcel'}).click();
  assert.equal(await registration.getByLabel('Parcel ID').getAttribute('aria-invalid'),'true');
  await registration.getByLabel('Parcel ID').fill('QA-PARCEL');
  await registration.getByLabel('Property address').fill('12 River Road');
  await learningToggle().check();
  await registration.getByLabel('Initial owner').fill('Demo Seller');
  await registration.getByRole('button',{name:'Register Parcel'}).click();
  await checkLesson('land-registry','Title registered');
  await page.getByText('Title registered on the local ledger.').waitFor();
  await page.getByRole('link',{name:'View ownership history'}).click();
  await page.getByLabel('Search parcels').fill('river road');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await page.getByRole('link',{name:'Request transfer',exact:true}).click();
  const transfer=panel('Request Transfer');
  assert.equal(await transfer.getByLabel('Parcel ID').inputValue(),'QA-PARCEL');
  assert.equal(await transfer.getByLabel('Recorded seller').inputValue(),'Demo Seller');
  await transfer.getByLabel('New buyer').fill('Demo Seller');
  await transfer.getByRole('button',{name:'Request Transfer'}).click();
  await page.getByText('The buyer must differ from the current owner.').waitFor();
  await transfer.getByLabel('New buyer').fill('Demo Buyer');
  await transfer.getByRole('button',{name:'Request Transfer'}).click();
  await page.getByText('Transfer requested. It is ready for registrar review.').waitFor();
  await page.getByRole('link',{name:'Open registrar queue'}).click();
  await page.getByRole('button',{name:'Review transfer for QA-PARCEL'}).click();
  await page.getByRole('heading',{name:'Confirm ownership transfer'}).waitFor();
  await page.getByRole('button',{name:'Approve Transfer'}).click();
  await page.getByText('Transfer approved. Ownership history has been updated.').waitFor();
  await page.getByRole('link',{name:'View ownership history'}).click();
  await page.locator('.record-timeline').getByText('Transfer approved',{exact:true}).waitFor();
  await page.locator('.record-timeline').getByRole('link',{name:/Block #/}).last().click();
  await page.getByText('Transaction hash',{exact:true}).first().waitFor();
  await checkAudit();
  await page.getByText('First failing block').waitFor();

  await route('/donations/manage?action=project','Create Project');
  await panel('Create Project').getByLabel('Project name').fill('QA Project');
  await panel('Create Project').getByRole('button').click();
  await page.getByText('Project created.',{exact:true}).waitFor();
  await workflow('Record donation').click();
  await learningToggle().check();
  await panel('Record Donation').getByLabel('Donor name or alias').fill('QA Donor');
  await panel('Record Donation').getByLabel('Amount (INR)').fill('250.50');
  await panel('Record Donation').getByRole('button').click();
  await checkLesson('donations','Donation recorded');
  await page.getByText(/Donation recorded as D-/).waitFor();
  await page.getByRole('link',{name:'Allocate this donation'}).click();
  const allocation=panel('Allocate Donation');
  assert.match(await allocation.getByLabel('Donation',{exact:true}).inputValue(),/^D-/);
  await allocation.getByText('Available: ₹250.50',{exact:true}).waitFor();
  await allocation.getByLabel('Project',{exact:true}).selectOption({label:'QA Project'});
  await allocation.getByLabel('Amount (INR)').fill('251');
  await allocation.getByText('Amount exceeds the unallocated donation balance.').waitFor();
  await allocation.getByRole('button').click();
  await allocation.getByLabel('Amount (INR)').fill('250.50');
  await allocation.getByRole('button').click();
  await page.getByText('Donation allocated to the project.').waitFor();
  await page.getByRole('link',{name:'Record project spending'}).click();
  const disbursement=panel('Record Disbursement');
  await disbursement.getByLabel('Amount (INR)').fill('50.25');
  await disbursement.getByLabel('Receipt reference').fill('QA-RECEIPT');
  await disbursement.getByLabel('Spending purpose').fill('Library supplies');
  await disbursement.getByRole('button').click();
  await page.getByText('Disbursement and receipt recorded.').waitFor();
  await page.getByRole('link',{name:'View receipt record'}).click();
  await page.getByRole('row',{name:/QA Project/}).filter({hasText:'₹200.25'}).waitFor();
  const donationLedger=panel('Donation & Receipt Ledger');
  await donationLedger.getByLabel('Transaction type').selectOption('Disbursement recorded');
  await donationLedger.getByRole('button',{name:'Apply filters'}).click();
  await donationLedger.getByText('QA-RECEIPT',{exact:false}).first().waitFor();
  await page.setViewportSize({width:390,height:844});
  await donationLedger.getByText('Record details',{exact:true}).click();
  await donationLedger.locator('.mobile-records').getByText('QA-RECEIPT',{exact:false}).waitFor();
  await page.setViewportSize({width:1280,height:720});
  await route('/donations/audit','Ledger Audit');
  await checkAudit();

  await page.goto(origin);
  await learningToggle().check();
  await page.getByRole('link',{name:/Document Timestamp & Integrity Vault/}).click();
  assert(await learningToggle().isChecked());
  await page.getByRole('button',{name:'Open learning guide'}).click();
  await page.getByText('No transactions yet').waitFor();
  await page.getByRole('button',{name:'Safe tampering demo'}).click();
  await page.getByRole('button',{name:'Apply change to copy'}).click();
  await page.getByRole('heading',{name:'Block #2 has a broken link'}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('blockchain-lab:documents')),null);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog',{name:'Learn Blockchain'}).waitFor({state:'hidden'});
  await route('/document-vault/manage','Register a New Document');
  const file=contents=>({name:'example.txt',mimeType:'text/plain',buffer:Buffer.from(contents)});
  const registerFile=panel('Register a New Document');
  await registerFile.getByLabel('Document ID').fill('QA-DOC');
  await registerFile.getByLabel('File to register').setInputFiles(file('first version'));
  await registerFile.getByRole('button',{name:'Register Fingerprint'}).click();
  await checkLesson('documents','Fingerprint registered');
  await page.getByText('Fingerprint recorded for QA-DOC.').waitFor();
  await page.getByRole('link',{name:'View version history'}).click();
  await page.getByRole('link',{name:'Add version',exact:true}).click();
  const version=panel('Register a Version');
  await version.getByText('Next version: v2').waitFor();
  await version.getByLabel('File to register').setInputFiles(file('second version'));
  await version.getByRole('button',{name:'Register Fingerprint'}).click();

  await page.getByText('Fingerprint recorded for QA-DOC.').waitFor();
  await version.getByRole('link',{name:'Verify a copy',exact:true}).click();
  const verifyFile=panel('Verify a Copy');
  assert.equal(await verifyFile.getByLabel('Document ID (optional)',{exact:true}).inputValue(),'QA-DOC');
  await verifyFile.getByLabel('File to verify').setInputFiles(file('first version'));
  await verifyFile.getByRole('button',{name:'Verify File'}).click();
  await page.getByText('Exact fingerprint match found.').waitFor();
  await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin});
  await verifyFile.getByRole('button',{name:'Copy fingerprint'}).click();
  await verifyFile.getByText('Fingerprint copied.').waitFor();
  const [receipt]=await Promise.all([page.waitForEvent('download'),verifyFile.getByRole('button',{name:'Download verification receipt'}).click()]);
  const receiptData=JSON.parse(await readFile(await receipt.path(),'utf8'));
  assert.equal(receiptData.documentId,'QA-DOC');
  assert.equal(receiptData.version,1);
  assert.match(receiptData.fingerprint,/^[0-9a-f]{64}$/);
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),receiptData.fingerprint);
  await verifyFile.getByLabel('File to verify').setInputFiles(file('modified version'));
  await verifyFile.getByRole('button',{name:'Verify File'}).click();
  await page.getByText('This file does not match any selected fingerprint.').waitFor();
  await verifyFile.getByLabel('Document ID (optional)',{exact:true}).fill('MISSING');
  await verifyFile.getByRole('button',{name:'Verify File'}).click();
  await page.getByText('No versions exist for that document ID.').waitFor();
  await route('/document-vault?document=QA-DOC','Document Version History');
  await page.getByText('Latest · v2',{exact:true}).waitFor();
  await page.getByText('Older versions (1)',{exact:true}).click();
  await page.getByRole('cell',{name:'v1',exact:true}).waitFor();
  await route('/document-vault/audit','Ledger Audit');
  await checkAudit();

  const routes = [
    ['/','Experience Blockchain'],
    ['/certificates','Issuance Trends'], ['/certificates/issue','Student Name'], ['/certificates/verify','Verification Result'],
    ['/certificates/records','Certificates'], ['/certificates/institutions','Registered Institutions'], ['/certificates/explorer','Blockchain Explorer'], ['/certificates/reports','Issuance Trends'],
    ['/voting','Elections Dashboard'], ['/voting/cast','Voter Verification'], ['/voting/results','Vote Distribution'],
    ['/supply-chain','Supply Chain Dashboard'], ['/supply-chain/traceability','Product Journey Timeline'], ['/supply-chain/manage','Product Registration'], ['/supply-chain/learning','Blockchain Transaction Explorer'],
    ['/land-registry','Parcel Register'], ['/land-registry/manage','Register Parcel'], ['/land-registry/audit','Ledger Audit'],
    ['/donations','Project Balances'], ['/donations/manage','Record Donation'], ['/donations/audit','Ledger Audit'],
    ['/document-vault','Document Version History'], ['/document-vault/manage','Register a New Document'], ['/document-vault/audit','Ledger Audit']
  ];
  await mkdir('test-results',{recursive:true});
  for(const [width,height] of [[1440,900],[390,844]]) {
    await page.setViewportSize({width,height});
    for(const [path,heading] of routes) {
      await page.goto(origin+path);
      await page.getByText(heading,{exact:path!=='/'}).first().waitFor();
      await page.locator('img.object-icon').evaluateAll(icons=>Promise.all(icons.map(icon=>icon.decode())));
      if(path!=='/') {
        await page.locator('footer').waitFor();
        assert(await page.locator('main .panelhead img.object-icon').count()>0,path+' is missing panel artwork');
        const menu = page.getByRole('navigation');
        const menuLinks = menu.getByRole('link');
        if(width===390&&/^\/(land-registry|donations|document-vault)/.test(path)) assert(await menu.evaluate(nav=>nav.scrollWidth<=nav.clientWidth),path+' clips mobile navigation');
        assert.equal(await menu.locator('a > img.object-icon').count(),await menuLinks.count());
        assert.equal(await menu.locator('[aria-current="page"]').getAttribute('href'),path);
      }
      await page.screenshot({path:'test-results/'+width+'-'+(path.slice(1).replaceAll('/','-')||'portal')+'.png',fullPage:true});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),path+' overflow at '+width);
    }
  }
  // Damage an isolated test ledger, then verify a new write cannot extend it.
  await page.evaluate(()=>{
    const key='blockchain-lab:land-registry';
    const chain=JSON.parse(localStorage.getItem(key));
    chain[0].data.owner='Modified owner';
    localStorage.setItem(key,JSON.stringify(chain));
  });
  await route('/land-registry/manage','Register Parcel');
  const ledgerSize=await page.evaluate(()=>JSON.parse(localStorage.getItem('blockchain-lab:land-registry')).length);
  await registration.getByLabel('Parcel ID').fill('BLOCKED-PARCEL');
  await registration.getByLabel('Property address').fill('1 Test Lane');
  await registration.getByLabel('Initial owner').fill('Test Owner');
  await registration.getByRole('button',{name:'Register Parcel'}).click();
  await page.getByText('Ledger integrity check failed.').waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('blockchain-lab:land-registry')).length),ledgerSize);
  await route('/land-registry/audit','Ledger Audit');
  await page.getByRole('button',{name:'Validate ledger'}).click();
  await page.getByText('Hash mismatch detected in the ledger copy.').waitFor();
  await page.evaluate(()=>{
    const key='blockchain-lab:documents';
    const chain=JSON.parse(localStorage.getItem(key));
    chain[0].data.filename='Changed file name';
    localStorage.setItem(key,JSON.stringify(chain));
  });
  await route('/document-vault/manage?action=verify','Verify a Copy');
  await verifyFile.getByLabel('File to verify').setInputFiles(file('first version'));
  await verifyFile.getByRole('button',{name:'Verify File'}).click();
  await verifyFile.getByText('Ledger integrity check failed.').waitFor();
  assert.deepEqual(errors,[]);
  console.log('All six application workflows and responsive navigation checks passed.');
} catch(error) {
  console.error('Browser check failed at',page.url());
  throw error;
} finally {
  await browser.close();
}
