import {valid,parseRows} from '../src/mrn-model.js';

const endpoint='https://ec.europa.eu/taxation_customs/dds2/mrn/mrn_list.jsp';
const clean=html=>html.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ')
  .replace(/&amp;/gi,'&').replace(/&#(\d{1,5});/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g,' ').trim();

export function readTransit(html,number){
 const body=html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
 const refs=[...body.matchAll(/[?&](?:amp;)?MRN=([a-z0-9]{18})\b/gi)];
 if(refs.some(m=>m[1].toUpperCase()!==number)) throw Error('mismatch');
 if(/No information found that satisfies the request\./i.test(clean(body))) return {status:'empty'};
 const lines=[];
 for(const row of body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)){
   const cells=[...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi)].map(m=>clean(m[1]));
   if(!/^transit$/i.test(cells[0])) continue;
   if(!cells[1]||!cells[2]||!cells[3]) throw Error('incomplete');
   lines.push(cells.slice(0,4).join(' '));
 }
 const count=clean(body).match(/(\d+)\s+results?\s+match(?:es)? your search/i);
 if(!lines.length||count&&Number(count[1])!==lines.length) throw Error('format');
 const rows=lines.join('\n');
 parseRows(rows);
 return {status:'ok',rows};
}

export async function lookup(number,request=fetch){
 if(typeof number!=='string'||!valid(number)) return {status:'invalid'};
 try{
   const url=new URL(endpoint);
   url.search=new URLSearchParams({Lang:'en',MRN:number});
   const response=await request(url,{signal:AbortSignal.timeout(12000),redirect:'error',cache:'no-store'});
   if(!response.ok) return {status:response.status===429?'busy':'offline'};
   const html=await response.text();
   try{return readTransit(html,number)}catch{return {status:'format'}}
 }catch{return {status:'offline'}}
}

let available=0;
export async function handleQuery(req,res,port){
 const reply=(status,result)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(result))};
 const host='127.0.0.1:'+port;
 if(req.method!=='POST'||req.headers.host!==host||req.headers.origin!=='http://'+host||
    req.headers['content-type']!=='application/json'||!(Number(req.headers['content-length'])<=80))
   return reply(403,{status:'blocked'});
 let number;
 try{
   let raw='';
   for await(const chunk of req)raw+=chunk;
   number=JSON.parse(raw).number;
   if(typeof number!=='string'||!valid(number))throw Error();
 }catch{return reply(400,{status:'invalid'})}
 if(Date.now()<available)return reply(429,{status:'busy'});
 available=Date.now()+2000;
 return reply(200,await lookup(number));
}