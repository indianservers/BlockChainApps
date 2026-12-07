import {LearningControls} from './learning';
import {appPath,appUrl} from './routes';
import React,{Suspense,lazy} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowRight} from 'lucide-react';
import {AppIcon} from './icons';
import './style.css';
const apps=[
 ['certificates','Academic Certificate Verification','Issue and verify academic credentials using digital signatures.',lazy(()=>import('../apps/certificate-verification')),'blue','certificate'],
 ['voting','Blockchain Voting System','Cast a demo ballot and audit the results on a local ledger.',lazy(()=>import('../apps/blockchain-voting')),'violet','vote'],
 ['supply-chain','Supply Chain Tracking','Follow products and ownership from farm to consumer.',lazy(()=>import('../apps/supply-chain-tracking')),'green','supply'],
 ['land-registry','Land Title & Ownership Registry','Register parcels, approve transfers, and trace ownership history.',lazy(()=>import('../apps/land-title-registry')),'terra','land'],
 ['donations','Donation Transparency Tracker','Follow donations from receipt and allocation to project spending.',lazy(()=>import('../apps/donation-transparency')),'ocean','donation'],
 ['document-vault','Document Timestamp & Integrity Vault','Timestamp document fingerprints and verify copies against recorded versions.',lazy(()=>import('../apps/document-timestamp-vault')),'indigo','document']
];
const App=apps.find(([route])=>appPath.split('/')[1]===route)?.[3];
function Portal() {
  return <div className="portal">
    <header><AppIcon name="lab"/> Blockchain Applications Lab <small>Indian Servers & AIMER Society</small></header>
    <LearningControls/>
    <section className="portalhero">
      <div>
        <h1>Experience Blockchain<br/>in the Real World</h1>
        <p>Explore how blockchain works through six interactive applications.</p>
      </div>
      <div className="portal-objects" aria-hidden="true">
        {apps.map(([route,,,,,icon])=><AppIcon key={route} name={icon} size={120}/>)}
      </div>
    </section>
    <div className="portalgrid">
      {apps.map(([route,title,description,,color,icon])=><a className={'panel '+color} key={route} href={appUrl(route)}>
        <div className="app-card-art"><AppIcon name={icon} size={128}/></div>
        <h2>{title}</h2>
        <p>{description}</p>
        <strong>Launch Application <ArrowRight size={15}/></strong>
      </a>)}
    </div>
    <footer><span>Powered by <b>Indian Servers & AIMER Society</b></span></footer>
  </div>;
}
createRoot(document.getElementById('root')).render(<Suspense fallback={<main>Loading application…</main>}>{App?<App/>:<Portal/>}</Suspense>);