import {createWatch,watchRequest} from './mrn-watch.mjs';
import {handleQuery} from './mrn-query.mjs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve(process.argv.includes('--dist')?'dist':'.');
const port = Number(process.env.PORT || 4173);
const watch=createWatch(process.argv.includes('--dist')?{notify:async()=>false}:{file:resolve(root,'../.nakliye-yerel/mrn-watch.json')});
setInterval(()=>watch.step().catch(()=>console.error('MRN TAKİP DOSYASI KONTROL EDİLMELİ')),3000).unref();
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.json':'application/json'};
const server = createServer(async (req,res) => {
  try {
    if(req.url==='/api/mrn/watch') return await watchRequest(req,res,port,watch);
    if(req.url==='/api/mrn') return await handleQuery(req,res,port);
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    let file = resolve(root,`.${pathname}`);
    if (file!==root && !file.startsWith(root+sep)) { res.writeHead(403); res.end(); return; }
    const relative = file.slice(root.length).split(/[\\/]/).filter(Boolean);
    if(relative.some(p=>p.startsWith('.') || ['node_modules','tests','scripts'].includes(p))) {res.writeHead(404);res.end();return;}
    if ((await stat(file)).isDirectory()) file = resolve(file,'index.html');
    const content = await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});
    res.end(req.method==='HEAD'?undefined:content);
  } catch { res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('BULUNAMADI'); }
});
server.listen(port,'127.0.0.1',()=>console.log(`PREVIEW http://127.0.0.1:${port}`));
