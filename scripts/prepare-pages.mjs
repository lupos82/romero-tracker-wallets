// Run after npm run build to copy the generated static site into GitHub Pages /docs.
import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist=path.join(root,'dist'), docs=path.join(root,'docs');
for(const f of ['index.html','account-sync.js','account-sync.css','firebase-config.js'])if(!existsSync(path.join(dist,f)))throw Error('Missing build file: '+f);
mkdirSync(docs,{recursive:true});cpSync(dist,docs,{recursive:true});writeFileSync(path.join(docs,'.nojekyll'),'');console.log('GitHub Pages ready in docs/.');
