const allowed=['overview','orders','trips','fleet','drivers','customers','carriers','branches','finance','reports','mrn','loading','agenda','map'];
const fields={
 orders:'code branch origin destination weight date delivery',
 trips:'code owner executor origin destination status date',
 vehicles:'plate trailer branch capacity inspection insurance',
 drivers:'name branch licence expiry healthExpiry',
 customers:'name city kind', carriers:'name city terms', branches:'name city'
};
function rows(list,keys){
 return (list||[]).filter(x=>!x.archived).map(x=>Object.fromEntries(keys.split(' ').map(k=>[k,['string','number'].includes(typeof x[k])?x[k]:''])));
}
export function project(data,page){
 const d=JSON.parse(data['nakliye.preview.v1']||'{}');
 const list=k=>(d[k]||[]).filter(r=>!r.archived);
 const k=page==='fleet'?'vehicles':page;
 if(Object.hasOwn(fields,k))return rows(list(k),fields[k]);
 switch(page){
 case 'overview':return [{orders:list('orders').length,trips:list('trips').length,vehicles:list('vehicles').length}];
 case 'map':return rows(list('routeDetails'),'site address postal country gate dock hours');
 case 'loading':return list('orders').map(x=>({code:x.code,weight:x.weight,pallets:Number(x.paper?.pallets)||0}));
 case 'agenda':return rows(list('orders'),'date code delivery').sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 case 'reports':return [...new Set(list('trips').map(t=>t.status))].map(status=>({status,count:list('trips').filter(t=>t.status===status).length}));
 case 'finance':return [...rows(list('orders'),'code amount currency paid due').map(x=>({...x,kind:'SİPARİŞ'})),...rows(list('expenses'),'category amount currency date').map(x=>({...x,kind:'GİDER'})),...rows(list('trips'),'code cost currency date').map(x=>({...x,kind:'SEFER'}))];
 default:throw Error();
 }
}
export async function handle(req,base,secret){
 const h={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type','Cache-Control':'no-store'};
 const reply=(obj,status=200)=>Response.json(obj,{status,headers:h});
 if(req.method==='OPTIONS')return new Response(null,{headers:h});
 const auth=req.headers.get('authorization');
 if(req.method!=='POST'||!auth?.startsWith('Bearer '))return reply({},401);
 async function call(path,method='GET',body,bearer='Bearer '+secret){
   const r=await fetch(base+path,{method,headers:{apikey:secret,Authorization:bearer,'Content-Type':'application/json',Prefer:'return=representation'},body:body?JSON.stringify(body):undefined,redirect:'error'});
   if(!r.ok)throw Error();
   return r.json();
 }
 try{
   const {id}=await call('/auth/v1/user','GET',null,auth);
   if(!id)throw Error();
   const {action,username,password,screens,enabled,page}=await req.json();
   const db='/rest/v1/',staff=db+'nt_staff',space=db+'nt_space?';
   if(action==='read'){
     const [me]=await call(staff+'?select=company,username,screens&enabled=eq.true&person=eq.'+id);
     if(!me)return reply({},403);
     const result={username:me.username,screens:me.screens};
     if(!page)return reply(result);
     if(!allowed.includes(page)||!me.screens.includes(page))return reply({},403);
     const where='company=eq.'+me.company;
     result.rows=page==='mrn'?await call(db+'nt_watch?select=mrn,kind,active,checked,result&'+where):project((await call(space+'select=data&'+where))[0].data,page);
     return reply(result);
   }
   const [owner]=await call(space+'select=company&owner_id=eq.'+id);
   if(!owner)return reply({},403);
   const company=owner.company, filter='?company=eq.'+company;
   if(action==='list')return reply(await call(staff+filter+'&select=username,screens,enabled&order=username'));
   if(typeof username!=='string'||!/^[a-z][a-z0-9._-]{2,31}$/.test(username)||username==='admin'||typeof enabled!=='boolean'||!Array.isArray(screens)||!screens.every(s=>allowed.includes(s))||(!screens.length&&enabled))return reply({},400);
   if((password||action==='create')&&(typeof password!=='string'||password.trim().length<12||new TextEncoder().encode(password).length>72))return reply({},400);
   const target=staff+filter+'&username=eq.'+username;
   const [prev]=await call(target+'&select=person');
   if(action==='create'&&!prev){
     const user=await call('/auth/v1/admin/users','POST',{email:'nt.staff.'+username+'@example.com',email_confirm:true,password});
     await call(staff,'POST',{company,person:user.id,username,screens,enabled});
   }else if(action==='edit'&&prev){
     if(password)await call('/auth/v1/admin/users/'+prev.person,'PUT',{password});
     const changed=await call(target,'PATCH',{screens,enabled,changed:new Date().toISOString()});
     if(!changed.length)throw Error();
   }else return reply({},409);
   return reply({ok:true});
 }catch{return reply({},400)}
}
if(import.meta.main&&typeof Deno!=='undefined')Deno.serve(req=>handle(req,Deno.env.get('SUPABASE_URL'),Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')));
