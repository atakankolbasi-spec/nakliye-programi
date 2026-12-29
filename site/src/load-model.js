// Dimensions in cm from front wall. Axle weights in kg for a coupled empty combination.
export const deck={length:1360,width:248,height:255};
export const trailers={
 'TENTELİ DORSE':[1360,248,255],'MEGA DORSE':[1360,248,300],
 'FRİGO':[1330,245,260],'LOWBED':[1300,250,320],'40 FT KONTEYNER':[1200,235,239]
};
export function selectDeck(name){
 if(!Object.hasOwn(trailers,name))throw Error('DORSE BULUNAMADI.');
 [deck.length,deck.width,deck.height]=trailers[name];
}
export const sample={pin:160,group:1067,base:370,hitch:330,front:5200,drive:4500,rear:4800,
 maxFront:7500,maxDrive:11500,maxRear:24000,maxTotal:40000};

export function validate(a){
 if(Object.keys(sample).some(k=>!Number.isFinite(a[k])||a[k]<=0||a[k]>200000)
    ||a.group<=a.pin||a.group>=deck.length||a.base>1000||a.hitch>1000)
   throw Error('ÖLÇÜLERİ VE TARTI DEĞERLERİNİ KONTROL EDİN. DORSE AKS MERKEZİ PİMİN ARKASINDA OLMALI.');
}
export function reactions(items,a,offset=0){
 validate(a);
 let mass=0,moment=0;
 for(const p of items){
   mass+=p.kg;
   moment+=p.kg*(p.x+offset+p.l/2-a.pin);
 }
 const trailer=moment/(a.group-a.pin);
 const king=mass-trailer,drive=king*a.hitch/a.base;
 const values=[a.front+king-drive,a.drive+drive,a.rear+trailer,a.front+a.drive+a.rear+mass];
 const limits=[a.maxFront,a.maxDrive,a.maxRear,a.maxTotal];
 const excess=values.map((v,i)=>Math.max(0,v-limits[i]));
 return {values,limits,excess,invalid:values.some(v=>v<=0),king};
}

export function arrange(m,a,mode='normal'){
 const rows=[...m.rows].sort((a,b)=>b.p.stop-a.p.stop);
 if(!rows.length||new Set(rows.map(r=>r.p.stop)).size!==rows.length)
   throw Error('BOŞALTMA SIRASINI KONTROL EDİN.');
 const items=[];
 let x=0,z=0,depth=0,start=0;
 function finishRow(){
   for(let j=start;j<items.length;j++)items[j].z+=(deck.width-z)/2;
   start=items.length;x+=depth;z=depth=0;
 }
 for(const r of rows){
   let {length:l,width:w,height:h,pallets:n,stop}=r.p;
   const turn=mode==='turn'||(mode==='compact'&&l<=deck.width&&
     Math.ceil(n/Math.floor(deck.width/l))*w<Math.ceil(n/Math.floor(deck.width/w))*l);
   if(turn)[l,w]=[w,l];
   if(![l,w,h,n,stop].every(v=>Number.isInteger(v)&&v>0)||stop>rows.length||!(r.kg>0))
     throw Error(r.o.code+' · PALET SAYISI, ÖLÇÜ, AĞIRLIK VE BOŞALTMA SIRASINI KONTROL EDİN.');
   if(h>deck.height||w>deck.width||l>deck.length)throw Error(r.o.code+' · PALET DORSE ÖLÇÜLERİNİ AŞIYOR.');
   if(items.length+n>500)throw Error('GÖRÜNTÜLEME SINIRI 500 PALET.');
   const pair=mode==='stacked'&&2*h<=deck.height;
   for(let j=0;j<n;j++){
     if(pair&&j%2===1){
       const base=items.length-1;
       items.push({...items[base],base});
       continue;
     }
     if(z+w>deck.width||depth&&depth!==l)finishRow();
     if(x+l>deck.length)throw Error(r.o.code+' · BU DİZİLİMDE YER KALMADI.');
     items.push({x,z,l,w,h,angle:turn?90:0,kg:r.kg/n,r});
     z+=w;depth=l;
   }
 }
 finishRow();
 const spare=deck.length-x;
 let offset=spare/2,stages=[],best=Infinity;
 if(a){
   // Keep drop order and search longitudinal translations for lower peak utilisation.
   const legs=[...rows].reverse().map(r=>items.filter(i=>i.r.p.stop>=r.p.stop));
   for(let d=0;d<=spare;d++){
     const loads=legs.map(leg=>reactions(leg,a,d));
     const peak=Math.max(...loads.flatMap(s=>s.values.slice(0,3).map((v,i)=>v/s.limits[i])));
     const score=peak+loads.reduce((sum,s)=>sum+(s.invalid?1e6:0)+s.excess.reduce((a,b)=>a+b,0),0);
     if(score<best){best=score;offset=d;stages=loads;}
   }
 }
 for(const p of items)p.x+=offset;
 return {items,stages,rows:rows.reverse(),offset,spare};
}

export function positionError(items,index,x,z){
 const {l,w,base}=items[index];
 if(base!=null)return 'ÖNCE İSTİFİ AYIRIN';
 if(items.some(p=>p.base===index))return 'ÜSTTEKİ PALETİ AYIRIN';
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<0||z<0||x+l>deck.length||z+w>deck.width)
   return 'DORSE DIŞI';
 if(items.some((p,j)=>j!==index&&p.base==null&&x<p.x+p.l&&x+l>p.x&&z<p.z+p.w&&z+w>p.z))
   return 'PALETLER ÇAKIŞIYOR';
 return '';
}

export function evaluatePlan({items,rows},a){
 const stages=a?rows.map(r=>reactions(items.filter(i=>i.r.p.stop>=r.p.stop),a)):[];
 const blocked=items.some(p=>items.some(q=>p.r.p.stop<q.r.p.stop&&q.x>=p.x+p.l&&
   p.z<q.z+q.w&&q.z<p.z+p.w));
 return {stages,blocked,front:Math.min(...items.map(p=>p.x)),
   back:deck.length-Math.max(...items.map(p=>p.x+p.l))};
}

function layoutKey(m){
 return JSON.stringify([m.t.vehicleId,m.vehicle?.trailer,m.rows.map(({o,p,kg})=>
   [o.id,kg,p.stop,p.pallets,p.length,p.width,p.height])]);
}
export function captureLayout(m,plan,profile,manual,selected){
 return {version:1,key:layoutKey(m),trailer:plan.trailer,positions:plan.items.map(({x,z,angle,base,kind})=>[x,z,angle||0,base??null,kind||'PALET']),profile,manual,selected};
}
export function restoreLayout(m,plan,saved){
 if(saved?.version!==1||saved.key!==layoutKey(m)||!Array.isArray(saved.positions)
   ||saved.positions.length!==plan.items.length)return false;
 const candidate=plan.items.map((p,i)=>{
   const pair=saved.positions[i];
   const angle=pair?.[2]??0,base=pair?.[3]??null;
   const {length,width}=p.r.p;
   return {...p,kind:pair?.[4]??'PALET',x:pair?.[0],z:pair?.[1],angle,base,
    l:angle%180?width:length,w:angle%180?length:width};
 });
 if(!validLayout(candidate))return false;
 if(saved.profile){
   try{validate(saved.profile);}catch{return false;}
 }
 plan.items=candidate;
 return true;
}
export function validLayout(items){
 const floor=items.map(p=>({...p,base:null}));
 const supports=new Set();
 return items.every((p,i)=>{
   if(!['PALET','SANDIK','KOLİ','RULO','MAKİNE'].includes(p.kind||'PALET'))return false;
   if(![0,90,180,270].includes(p.angle??0)||p.h>deck.height)return false;
   if(p.base==null){
     return !items.some((q,j)=>i!==j&&q.base==null&&p.x<q.x+q.l&&p.x+p.l>q.x&&p.z<q.z+q.w&&p.z+p.w>q.z)
       &&!positionError([floor[i]],0,p.x,p.z);
   }
   const b=items[p.base];
   if(!Number.isInteger(p.base)||!b||b.base!=null||supports.has(p.base))return false;
   supports.add(p.base);
   return p.x===b.x&&p.z===b.z&&p.w===b.w&&p.l===b.l&&p.h+b.h<=deck.height&&p.r===b.r;
 });
}
export function locate(items,index,patch){
 const current=items[index],p={...current,...patch};
 const test=items.slice();test[index]=p;
 const xs=new Set([current.x,0,deck.length-p.l]),zs=new Set([current.z,0,deck.width-p.w]);
 for(const q of items){xs.add(q.x+q.l);xs.add(q.x-p.l);zs.add(q.z+q.w);zs.add(q.z-p.w);}
 const byDistance=v=>(a,b)=>Math.abs(a-v)-Math.abs(b-v);
 const lanes=[...zs].sort(byDistance(p.z));
 for(const x of [...xs].sort(byDistance(p.x))){
   for(const z of lanes)if(!positionError(test,index,x,z))return {...p,x,z};
 }
}
export function changePallet(items,index,action){
 const p=items[index];
 if(items.some(q=>q.base===index))throw Error('ÖNCE ÜST PALETİ AYIRIN.');
 let next;
 if(action==='stack'){
   if(p.base!=null)next=locate(items,index,{base:null});
   else{
     const base=items.findIndex((q,j)=>j!==index&&q.base==null&&q.r===p.r&&q.w===p.w&&q.l===p.l&&
       q.h+p.h<=deck.height&&!items.some(o=>o.base===j));
     if(base<0)throw Error('AYNI SİPARİŞTE UYGUN TABAN VEYA YÜKSEKLİK YOK.');
     next={...p,base,x:items[base].x,z:items[base].z};
   }
 }else{
   if(p.base!=null)throw Error('ÖNCE İSTİFİ AYIRIN.');
   next=locate(items,index,{l:p.w,w:p.l,angle:((p.angle||0)+90)%360});
 }
 if(!next)throw Error('BOŞ YER BULUNAMADI.');
 return next;
}
export function metrics(items){
 const area=items.reduce((s,p)=>s+(p.base==null?p.l*p.w:0),0);
 const kg=items.reduce((s,p)=>s+p.kg,0);
 const centre=k=>items.reduce((s,p)=>s+p.kg*(p[k]+(k==='x'?p.l:p.w)/2),0)/kg;
 return {area,used:area/24000,free:(deck.width*deck.length-area)/24000,
   x:centre('x'),z:centre('z')-deck.width/2};
}
export function sequence(items,reverse){
 const ids=items.map((_,i)=>i).sort((i,j)=>{
   const a=items[i],b=items[j];
   return b.r.p.stop-a.r.p.stop||a.x-b.x||Number(a.base!=null)-Number(b.base!=null)||a.z-b.z;
 });
 return reverse?ids.reverse():ids;
}
// Count empty cells on aligned grids, never add overlapping alternatives.
export function extraSpaces(items){
 let best=0;
 for(const [l,w] of [[120,80],[80,120]]){
   const width=Math.floor(deck.width/w)*w;
   for(const start of [0,deck.length%l]){
     let count=0;
     for(let x=start;x+l<=deck.length;x+=l)
       for(let z=(deck.width-width)/2;z+w<=deck.width;z+=w)
         if(!items.some(q=>x<q.x+q.l&&x+l>q.x&&z<q.z+q.w&&z+w>q.z))count++;
     best=Math.max(best,count);
   }
 }
 return best;
}