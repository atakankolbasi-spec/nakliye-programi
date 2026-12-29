// Isometric projection, in centimetres. The door is at the right end.
export function scene(canvas,items,shape,tone){
 const g=canvas.getContext('2d');
 const pt=(x,y,z)=>[158+x*.87-y*.46,345+x*.14+y*.36-z*.94];
 function face(points,color){
   g.beginPath();
   points.forEach(([x,y,z],i)=>g[i?'lineTo':'moveTo'](...pt(x,y,z)));
   g.closePath();g.fillStyle=color;g.fill();g.strokeStyle='#0007';g.lineWidth=1.3;g.stroke();
 }
 function block(x,y,z,l,w,h,c){
   face([[x,y+w,z],[x+l,y+w,z],[x+l,y+w,z+h],[x,y+w,z+h]],c[0]);
   face([[x+l,y,z],[x+l,y+w,z],[x+l,y+w,z+h],[x+l,y,z+h]],c[1]);
   face([[x,y,z+h],[x+l,y,z+h],[x+l,y+w,z+h],[x,y+w,z+h]],c[2]);
 }
 const metal=['#998566','#514739','#ffedcb'];
 const paint=[['#bf853d','#78461c','#ffd084'],['#118a83','#115454','#54d7c5'],['#628fbe','#284c73','#a2cbf4']][tone%3];
 g.clearRect(0,0,canvas.width,canvas.height);
 block(0,0,-25,1360,248,25,['#91816c','#494542','#40362d']);
 for(let i=0;i<1360;i+=120)block(i,0,0,2,248,1,metal);
 for(let i=0;i<=1340;i+=67)block(i,242,0,12,6,5,metal);
 for(const {x,y,length:l,width:w,height:h} of items){
   if(shape==='VARİL'||shape==='BORU'){
     const pipe=shape==='BORU';
     const point=(i,d)=>{
       const a=i*Math.PI/16;
       return pipe?[x+l*d,y+w*(1+Math.cos(a))/2,h*(1+Math.sin(a))/2]:[x+l*(1+Math.cos(a))/2,y+w*(1+Math.sin(a))/2,h*d];
     };
     for(let i=0;i<32;i++){
       const a=(i+.5)*Math.PI/16;
       if(pipe?Math.cos(a)+Math.sin(a)<0:Math.cos(a)*.53+Math.sin(a)<0)continue;
       face([point(i,0),point(i+1,0),point(i+1,1),point(i,1)],pipe?metal[1+Math.round(Math.sin(a))]:paint[1+Math.round(-Math.sin(a))]);
     }
     const end=Array.from({length:32},(_,i)=>point(i,1));face(end,pipe?metal[0]:paint[2]);
     if(pipe)face(end.map(([X,Y,Z])=>[X,y+w/2+(Y-y-w/2)*.8,h/2+(Z-h/2)*.8]),'#14161b');
   }else if(shape==='MAKİNE'){
     block(x,y,0,l,w,h*.3,metal);block(x+l*.08,y+w*.1,h*.3,l*.45,w*.8,h*.7,paint);
     block(x+l*.55,y+w*.2,h*.3,l*.38,w*.6,h*.4,metal);
   }else{
     block(x,y,0,l,w,h*.1,metal);block(x,y,h*.1,l,w,h*.9,paint);
     for(const k of [.2,.78])block(x+l*k,y,h*.1,l*.03,w,h*.902,shape==='SANDIK'?metal:['#323531','#424239','#888876']);
   }
 }
}
export function animate(plan,input,index){
 const area=document.querySelectorAll('.deck')[index],canvas=area.querySelector('canvas'),status=area.querySelector('span');
 const button=area.querySelector('button');
 let remaining=plan.items.length;
 function draw(){
   scene(canvas,plan.items.slice(0,remaining),input.shape,Number(input.tone));
   status.textContent=remaining+' / '+plan.items.length+' ADET';
 }
 draw();
 let timer;
 button.onclick=()=>{
   if(timer){clearInterval(timer);timer=null;button.textContent='DEVAM ET';return}
   if(!remaining)remaining=plan.items.length;
   button.textContent='DURAKLAT';
   timer=setInterval(()=>{
     if(!area.isConnected){clearInterval(timer);return}
     remaining--;draw();
     if(!remaining){clearInterval(timer);timer=null;button.textContent='TEKRAR OYNAT'}
   },Math.max(120,Math.min(700,6000/plan.items.length)));
 };
 area.querySelector('button:last-child').onclick=()=>{
   clearInterval(timer);timer=null;remaining=plan.items.length;draw();button.textContent='BOŞALTMAYI OYNAT';
 };
}