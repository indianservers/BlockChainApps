import {execFileSync} from 'node:child_process';
import {copyFile, mkdir} from 'node:fs/promises';

const base = '/' + (process.argv[2] || '/BlockChainApps').replace(/^\/+|\/+$/g, '');
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--base', base === '/' ? base : base + '/'], {stdio:'inherit'});

// Pages serves directory indexes for direct links and refreshes.
const routes = {
  certificates: ['issue','verify','records','institutions','explorer','reports'],
  voting: ['cast','results'],
  'supply-chain': ['traceability','manage','learning'],
  'land-registry': ['manage','audit'],
  donations: ['manage','audit'],
  'document-vault': ['manage','audit'],
};
for (const [app, pages] of Object.entries(routes)) {
  for (const page of ['', ...pages]) {
    const directory = ['dist', app, page].filter(Boolean).join('/');
    await mkdir(directory, {recursive:true});
    await copyFile('dist/index.html', directory + '/index.html');
  }
}
await copyFile('dist/index.html', 'dist/404.html');
