import './build-map.mjs';
import { mkdir, cp, writeFile } from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for (const f of ['index.html','telefon.html','telefon-sw.js','telefon.json','mrn.html','v5.html','harita.html','surucu.html','evrak.html','dorse.html','src','assets']) await cp(f,`dist/${f}`,{recursive:true});
await writeFile('dist/.nojekyll','');
console.log('STATIC PREVIEW BUILT IN dist/');
