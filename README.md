# Blockchain Applications Lab

Run `npm install` and `npm run dev`. Open http://localhost:5173.

| Folder | Entry |
| --- | --- |
| apps/certificate-verification | /certificates |
| apps/blockchain-voting | /voting |
| apps/supply-chain-tracking | /supply-chain |
| apps/land-title-registry | /land-registry |
| apps/donation-transparency | /donations |
| apps/document-timestamp-vault | /document-vault |

The land registry models parcel registration, transfer requests, and registrar approval. The donation tracker reconciles recorded donations, project allocations, and disbursements in INR. The document vault hashes uploaded bytes in the browser and records version fingerprints without storing file contents. Each app has a local ledger audit page.

The original references guide the dashboard layouts, colors, and workflow screens. Each application has its own route module and ledger namespace. The portal is at the root route.

This browser demo stores SHA-256-linked records in localStorage and serializes writes with the Web Locks API. Use a current browser on localhost or HTTPS for Web Crypto. Certificate issuance uses Web Crypto ECDSA, and uploaded PDFs are compared to the exact-file hash recorded at issuance. Demo voting exposes the voter IDs on recorded ballots. Supply-chain roles model ownership and the route is illustrative.

Run `npm run build` for the deployable Vite output. The Vercel rewrite serves the entry page on direct route requests.

With the development server running, run `npm run test:e2e` with Edge installed. Set `BROWSER_CHANNEL` to test another Playwright-supported browser channel. Screenshots are written to the ignored `test-results` folder.

The six apps run as educational simulations in a single browser. Worker consensus, IndexedDB, camera scanning, a shared explorer, and the full administrative feature list from the attached brief are outside the implemented scope.