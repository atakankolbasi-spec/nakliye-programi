import {storage as localStorage} from './bridge.js';
const $=id=>document.getElementById(id),scene=$('scene'),mini=$('mini'),views=[...document.querySelectorAll('nav button')];
let ctx,W,H,S,A,B,C,D,X,Y,hits=[],sel=0,angle=.49,pitch=.365,zoom=1,frame;
function init(el,yaw,tilt){
 ctx=el.getContext('2d');W=el.clientWidth;H=el.clientHeight;const d=Math.max(2,devicePixelRatio);
 if(el.width!==W*d||el.height!==H*d){el.width=W*d;el.height=H*d}
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,W,H);ctx.lineJoin='round';A=Math.cos(yaw);B=Math.sin(yaw);C=Math.cos(tilt);D=Math.sin(tilt);
 const w=Math.abs(A)*14.9+Math.abs(B)*3.45,h=(Math.abs(B)*14.3+Math.abs(A)*2.65)*D+4.55*C;
 S=el===mini?H/2.02:zoom*Math.min(W/w,(H-74)/h);
 X=W/2;Y=el===mini?H*.52+S*.55:H*.5+S*1.75*C;
}
let scale;
function P(x,z,y){if(scale){x*=scale[0];z*=scale[1];y*=scale[2];}if(camera)return projectBay(camera,x,z,y);return [X+(x*A-z*B)*S,Y+((x*B+z*A)*D-y*C)*S]}
function path(points){let p=new Path2D();points.forEach((v,i)=>p[i?'lineTo':'moveTo'](...P(...v)));return p}
function line(points,color,width=1,dash=[]){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke(path(points));ctx.setLineDash([])}
function face(points,fill,edge,width=.6){const p=path(points);p.closePath();ctx.fillStyle=fill;ctx.fill(p);if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke(p)}return p}
function grad(x,z,y,h,colors){const [u,v]=P(x,z,y+h),g=ctx.createLinearGradient(0,v,0,v+Math.max(1,S*h*C));colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g}
const metal=['#eee6cf','#77716b','#383939','#18191b','#a59984'];
function box(x,z,y,w,d,h,top,side,end=side,edge='#0007',record=-1){
 const r=x+w,s=z+d,t=y+h,a=B>0?r:x,b=A>0?s:z;
 const f=(points,fill)=>{const p=face(points,fill,edge);if(record>=0)hits.push([p,record])};
 f([[a,z,y],[a,s,y],[a,s,t],[a,z,t]],end);
 f([[x,b,y],[r,b,y],[r,b,t],[x,b,t]],side);
 f([[x,z,t],[r,z,t],[r,s,t],[x,s,t]],top);
}
function wheel(x,z,outer=true){
 const [u,v]=P(x,z,.51);
 ctx.save();ctx.transform(A*S,B*D*S,0,C*S,u,v);
 function disk(r,fill,stroke){ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.lineWidth=.009;ctx.strokeStyle=stroke;ctx.stroke()}}
 if(!outer){disk(.51,'#111113','#292727');ctx.restore();return;}
 if(atlas.naturalWidth){
   ctx.beginPath();ctx.arc(0,0,.518,0,2*Math.PI);ctx.clip();
   const h=atlas.naturalWidth/2;
   ctx.drawImage(atlas,h,0,h,h,-.52,-.52,1.04,1.04);
   ctx.restore();return;
 }
 disk(.51,'#08090b','#454341');disk(.47,'#121316','#343537');disk(.43,'#101012','#060709');disk(.33,'#090909','#43413e');
 const g=ctx.createLinearGradient(-.25,-.2,.25,.2);['#fff2cd','#78706a','#f0e8dc','#36373b','#83786a'].forEach((c,i)=>g.addColorStop(i/4,c));disk(.306,g,'#bab2a9');disk(.263,'#383837','#040404');disk(.235,g);
 for(let i=0;i<10;i++){ctx.rotate(Math.PI/5);ctx.save();ctx.translate(.184,0);disk(.034,'#151516','#bbb4a6');ctx.restore();ctx.save();ctx.translate(.11,0);disk(.014,'#ddd7ca','#272628');ctx.restore()}
 disk(.085,'#3a3836','#e4ccaa');disk(.053,g);ctx.restore()
}
function rearPallet(i,x,z,y){
 const p=plan.items[i],a=x+1.155,b=z+.76,t=y+1.25;
 const tone=color(p.r),hot=sel===i;
 function panel(points,fill){
   const shape=face(points,fill,'#17130fcc');
   hits.push([shape,i]);
 }
 // Resolve inner faces at the vanishing point before painting the rear face.
 const centre=(deck.width/200-1.24)/scale[1];
 const inner=z>centre?z:b;
 if(z>centre||b<centre)panel([[x,inner,y],[x,inner,t],[a,inner,t],[a,inner,y]],'#34302c');
 if(P(a,z,t)[1]>camera.top+382*camera.s)
   panel([[x,z,t],[x,b,t],[a,b,t],[a,z,t]],tone);
 panel([[a,b,y],[a,z,y],[a,z,y+.145],[a,b,y+.145]],'#b18455');
 for(const q of [z+.052,z+.422])
   face([[a,q,y+.025],[a,q+.275,y+.025],[a,q+.275,y+.115],[a,q,y+.115]],'#24170e');
 panel([[a,b,t],[a,z,t],[a,z,y+.145],[a,b,y+.145]],tone);
 if((p.kind||'PALET')==='PALET'&&['#59efde','#ffd691'].includes(tone)){
   surface([a,b,t],[a,z,t],[a,b,y+.145],[tone==='#59efde'?629:2,629,622,622]);
 }else{
   const [u,v]=P(a,(z+b)/2,y+.66);
   ctx.fillStyle='#151515';ctx.textAlign='center';ctx.font='bold 12px Segoe UI';
   ctx.fillText(p.kind||'PALET',u,v,Math.abs(P(a,z,y)[0]-P(a,b,y)[0]));
 }
 if(hot)line([[a,b,t],[a,z,t],[a,z,y],[a,b,y],[a,b,t]],'#39fff2',2.5);
}
function cargo(i,x,z,y,detail=false){
 if(camera?.id===3)return rearPallet(i,x,z,y);
 const kind=plan.items[i].kind||'PALET';
 const tone=color(plan.items[i].r),k='#3affed';
 const blue=tone==='#59efde';
 const w=1.155,d=.76,h=1.105,t=y+1.25;
 const cols=!['#59efde','#ffd691'].includes(tone)?[tone,tone,'#444451','#242432']:blue?['#087377','#218e92','#04525b','#063b42']:['#c57d2b','#d99b47','#965312','#693711'];
 box(x,z,y,w,d,.145,'#e8bc7d','#996332','#ad7841','#553115');
 const b=z+(A>0?d:0),a=x+(B>0?w:0);
 for(let j=0;j<2;j++){
  const x1=x+.13+j*.525,z1=z+.095+j*.34;
  face([[x1,b,y+.03],[x1+.36,b,y+.03],[x1+.36,b,y+.112],[x1,b,y+.112]],'#241608');
  face([[a,z1,y+.03],[a,z1+.25,y+.03],[a,z1+.25,y+.112],[a,z1,y+.112]],'#261709')
 }
 if(kind==='RULO'){
   const ring=(j,level,radius=1)=>[x+w/2+radius*w*.48*Math.cos(j*Math.PI/20),z+d/2+radius*d*.48*Math.sin(j*Math.PI/20),level];
   for(let j=0;j<40;j++){
     const theta=(j+.5)*Math.PI/20;
     if(B*Math.cos(theta)+A*Math.sin(theta)<0)continue;
     const f=face([ring(j,y+.145),ring(j+1,y+.145),ring(j+1,t),ring(j,t)],'hsl(37 25% '+(48+32*Math.cos(theta-1.9))+'%)');
     if(!detail)hits.push([f,i]);
   }
   for(const r of [1,.86,.7,.54,.38,.2]){
     const f=face(Array.from({length:40},(_,j)=>ring(j,t,r)),r===.2?'#151618':'#d5c4ac',i===sel?'#58f4eb':'#605446');
     if(!detail)hits.push([f,i]);
   }
   return;
 }
 if(kind!=='PALET'){
   const tint=kind==='MAKİNE'?'#687581':kind==='KOLİ'?'#ae7a46':'#b8976b';
   box(x,z,y+.145,w,d,h,tint,grad(x,b,y+.145,h,[tint,'#423b32',tint]),tint,sel===i?k:'#111',detail?-1:i);
   for(const f of [.08,.92])line([[x+w*f,b,y+.145],[x+w*f,b,t],[x+w*f,z+d-(b-z),t]],'#201e1d',2);
   if(kind==='SANDIK')line([[x,b,y+.145],[x+w,b,t],[x,b,t],[x+w,b,y+.145]],'#eabf83',3);
   return;
 }
 box(x,z,y+.145,w,d,h,cols[1],grad(x+w/2,b,y+.145,h,cols),grad(a,z+d/2,y+.145,h,[cols[2],cols[1],cols[3],cols[2]]),'#0a0c0da6',detail?-1:i);
 for(let j=1;j<4;j++){
 const v=t-j*h/4;line([[x,b,v],[x+w,b,v]],'#130e0999',1);line([[a,z,v],[a,z+d,v]],'#130e0999',1);
 }
 for(const f of [.22,.5,.78]){
 const q=x+w*f;line([[q,b,y+.15],[q,b,t],[q,z+d-(b-z),t]],f===.5?'#32231077':'#17191abf',f===.5?.7:2);
 line([[q+.013,b,y+.15],[q+.013,b,t],[q+.013,z+d-(b-z),t]],'#fff6',.65)
 }
 line([[x,z+d/2,t],[x+w,z+d/2,t]],'#34312b99',.8);
 for(let j=0;j<21;j++){
 const v=t-.05-j*.048;line([[x,b,v],[x+w*.38,b,v-.025*Math.sin(i+j)],[x+w,b,v-.03]],j%5===0?'#ffffff4b':'#ffffff19',.5);
 line([[a,z,v],[a,z+d,v+.04*Math.sin(i+j)]],'#ffffff27',.6);
 }
 line([[x,b,t],[x+w,b,t]],'#fff9',1);line([[a,z,t],[a,z+d,t]],'#ffffff80',1);

 const start=P(x,z,t),stop=P(x+w,z+d,t),film=ctx.createLinearGradient(start[0],start[1],stop[0],stop[1]);
 ['#0a0b0c66','#fff4','#ffffff05','#fff1','#ffffff65','#fff2','#04080a55'].forEach((c,j)=>film.addColorStop(j/6,c));
 face([[x,z,t],[x+w,z,t],[x+w,z+d,t],[x,z+d,t]],film,'#090909cc',1.1);
 const u=P(x,b,t),v=P(x+w,b,t-.32),wrap=ctx.createLinearGradient(...u,...v);
 ['#0008','#fffa','#fff1','#0003','#fff6','#fff0','#0007'].forEach((c,j)=>wrap.addColorStop(j/6,c));
 face([[x,b,t],[x+w,b,t],[x+w,b,y+.145],[x,b,y+.145]],wrap,'#1118',.7);
 for(let j=0;j<7;j++){
 const f=(j+.3)/7;line([[x+.02,b,t-.9*f],[x+.34,b,t-.9*f-.11],[x+.81,b,t-.9*f-.09],[x+w,b,t-.9*f-.18]],'#fff3',.55)
 }
 line([[x+.015,z+.01,t],[x+w-.02,z+.01,t],[x+w-.02,z+d-.01,t]],'#fff9',1);
 const q=x+.55,r=t-.13;
 const dir=(plan.items[i].angle||0)*Math.PI/180;
 const mid=x+w/2,centre=z+d/2;
 const arrow=(a,b)=>[mid+a*Math.cos(dir)-b*Math.sin(dir),centre+a*Math.sin(dir)+b*Math.cos(dir),t+.01];
 face([arrow(.16,0),arrow(-.11,.11),arrow(-.11,-.11)],'#171c20aa');
 face([[q,b,r],[q+.26,b,r],[q+.26,b,r-.18],[q,b,r-.18]],'#f0ebdb');
 for(let j=0;j<11;j++)line([[q+.02+j*.02,b,r-.05],[q+.02+j*.02,b,r-.135]],'#292929',j%3?.55:1.3);
 if(atlas.naturalWidth&&['#59efde','#ffd691'].includes(tone)){
   const offset=blue?629:2;
   const map=[offset,629,622,622];
   surface([x,b,t],[x+w,b,t],[x,b,y+.145],map,null,.98);
   surface([a,z,t],[a,z+d,t],[a,z,y+.145],[offset,635,440,599],null,.92);
   surface([x,z,t],[x+w,z,t],[x,z+d,t],[offset+30,768,528,305],null,.76);
   face([[a,z,t],[a,z+d,t],[a,z+d,y+.145],[a,z,y+.145]],'#0a090b39','#181717b0');
   line([[x,b,t],[x+w,b,t]],'#fff7e79a',.9);
   line([[a,z,t],[a,z+d,t]],'#fff8ecac',.9);
   for(let j=0;j<5;j++){
     const v=y+.153+h*((j*.19+.061*i)%1);
     line([[x,b,v],[x+w*.42,b,v+.025],[x+w,b,v+.044]],'#ffffff52',.65);
   }
   for(const v of [.01,.133])line([[x,b,y+v],[x+w,b,y+v]],'#eebd7d',1.1);
 }
 if(sel===i&&!detail){
 ctx.shadowBlur=13;ctx.shadowColor=k;
 line([[x,z,t],[x+w,z,t],[x+w,z+d,t],[x,z+d,t],[x,z,t]],k,2.5);
 for(const e of [x,x+w])line([[e,b,t],[e,b,y],[a,b,y]],k,2);
 line([[a,z,t],[a,z,y],[a,z+d,y],[a,z+d,t]],k,2);ctx.shadowBlur=0;
 }
}
function label(x,z,y,text,color){
 const [u,v]=P(x,z,y);ctx.font='bold '+(W<600?11:14)+'px Segoe UI';ctx.textAlign='center';const w=ctx.measureText(text).width+20;
 const left=Math.min(W-w-5,Math.max(4,u-w/2));ctx.fillStyle='#080c0eea';ctx.beginPath();ctx.roundRect(left,v-14,w,28,6);ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=.8;ctx.stroke();ctx.fillStyle=color;ctx.fillText(text,left+w/2,v+5)
}
function lamp(x,z,y,color,r=12){
 r*=Math.min(1,S/64);const [u,v]=P(x,z,y),g=ctx.createRadialGradient(u,v,0,u,v,r);
 g.addColorStop(0,'#fff6e0');g.addColorStop(.11,color);g.addColorStop(.26,color+'5a');g.addColorStop(1,color+'00');
 ctx.fillStyle=g;ctx.fillRect(u-r,v-r,2*r,2*r);
}
// Each mapped face uses the same orthographic camera and local scale as its hit geometry.
const atlas=new Image();
atlas.onload=draw;
function expandScene(){
 const active=document.querySelector('section').classList.toggle('expanded');
 $('expand').setAttribute('aria-pressed',active);
 $('expand').textContent=active?'✕　PLANA DÖN':'⛶　TAM EKRAN';
 document.body.classList.toggle('wide',active);
 for(const item of document.querySelectorAll('header,#start,aside,#timeline,.summary,.more,.detail,#axles,#drops'))item.inert=active;
 if(active)scene.focus({preventScroll:true});else $('expand').focus({preventScroll:true});
}
$('expand').onclick=expandScene;
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!drag&&document.body.classList.contains('wide'))expandScene();
});
atlas.src=new URL('../assets/rig-materials.png',import.meta.url).href;
function surface(origin,right,bottom,rect,clip,alpha=1){
 if(!atlas.naturalWidth)return;
 const [u,v]=P(...origin),[rx,ry]=P(...right),[bx,by]=P(...bottom);
 if(Math.abs((rx-u)*(by-v)-(ry-v)*(bx-u))<.1)return;
 ctx.save();ctx.transform(rx-u,ry-v,bx-u,by-v,u,v);
 if(clip){
   ctx.beginPath();
   clip.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
   ctx.closePath();ctx.clip();
 }
 const unit=atlas.naturalWidth/1254;
 ctx.globalAlpha=alpha;
 ctx.drawImage(atlas,...rect.map(n=>n*unit),0,0,1,1);ctx.restore();
}
function glow(x,z,y,rx,ry,color,opacity){
 const [u,v]=P(x,z,y);
 ctx.save();ctx.translate(u,v);ctx.scale(rx*S,ry*S);
 const g=ctx.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,color);g.addColorStop(.22,color+'92');g.addColorStop(1,color+'00');
 ctx.globalAlpha=opacity;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
function studio(){
 const floor=ctx.createLinearGradient(0,0,0,H);
 ['#070809','#141315','#25211e','#100f10'].forEach((c,i)=>floor.addColorStop(i/3,c));
 ctx.fillStyle=floor;ctx.fillRect(0,0,W,H);
 for(const f of [.08,.39,.69,.95]){
   const x=f*W,y=H*.052;
   ctx.save();ctx.translate(x,y);ctx.rotate(-.082);
   ctx.save();ctx.transform(1,0,-.45,1,0,0);ctx.scale(W*.115,H*.65);
   const g=ctx.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,'#ffcd8744');g.addColorStop(1,'#ffae4d00');
   ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
   ctx.shadowColor='#ff9b28';ctx.shadowBlur=20;ctx.fillStyle='#ffdf9d';
   ctx.fillRect(-W*.035,0,W*.07,3);ctx.fillStyle='#fff9e2';ctx.fillRect(-W*.032,0,W*.064,1.5);ctx.restore();
 }
 if(D>.98)return;
 const near=A>0?1:-1;
 for(let j=0;j<13;j++){
   const x=-9.4+j*1.33;
   glow(x,near,0,1.6,.53,'#010102',.85);
   glow(x,near*1.75,-.34,.49,1.48,'#ffaa43',.15);
   glow(x,near*1.75,-.36,.14,1.16,'#ffdc93',.19);
   if(W>650){
     const [u,v]=P(x,near*1.75,-.36);
     ctx.fillStyle='#ffce7814';
     for(let i=0;i<39;i++){
       const dy=Math.cos(j+i*94)*S*.88;
       ctx.fillRect(u+Math.sin(i*12+j)*S*.17,v+dy,S*.13,.7);
     }
   }
 }
 for(const z of [-.94,.94])glow(7.42,z,-.48,.39,1.05,'#ff260d',.46);
}
function cabin(side){
 const z=side*1.19;
 const profile=[ [.025,.985],[.024,.61],[.06,.44],[.13,.20],[.19,.09],[.28,.05],[.51,.02],[.94,.01],[.99,.47],[.99,.99] ];
 const paint=['#e0d8ce','#858281','#363438','#1b1819','#373336','#141414'];
 const top=(x,y)=>[x,z,y];
 box(-9.4,-.95,.49,4.23,1.9,.44,'#555','#101010','#121317');
 box(-7.78,-1.14,.32,1.4,2.28,.78,'#999',grad(-7,z,.32,.78,metal),'#262428');
 for(let j=0;j<3;j++)line([[-7.66+j*.54,z,.34],[-7.66+j*.54,z,1.08]],'#0b0b0c',3);

 const plane=profile.map(([u,v])=>top(-10.15+3.28*u,4.05-3.58*v));
 const rear=plane.map(([x,,y])=>[x,-z,y]);
 for(let i=0;i<plane.length-1;i++){
   const j=i+1;
   face([plane[i],plane[j],rear[j],rear[i]],i<7?grad(-9,z,2.97,1.56,['#090b0c','#413e3e','#585352','#211e1c','#806e54']):grad(-7,z,.4,3.65,paint),'#0a0b0c');
 }
 for(const k of [-1,1]){
   line([[-9.18,k*.89,3.91],[-8.47,k*.89,3.995],[-7.1,k*.89,4.015]],'#c8b8a7',1.25);
   line([[-8.59,k*.71,4.03],[-7.15,k*.71,4.032]],'#1a1714',3);
 }
 for(let j=0;j<5;j++)line([[-6.908,-1.1,1.47+j*.48],[-6.908,1.1,1.47+j*.48]],'#18171b',2);
 face(plane,grad(-8,z,.5,3.6,paint),'#d8c7b5',1);
 surface(top(-10.15,4.05),top(-6.87,4.05),top(-10.15,.47),[0,0,626,625],profile);
 for(let i=5;i>=0;i--)wheel(-8.42,z-side*.065*i,i===0);
 lamp(-9.99,z,.79,'#ffba63',14);
 lamp(-9.42,z,2.47,'#ffac3a',9);
}
function targetBox(p,x,z){
 const r=x+p.l/100,s=z+p.w/100,h=1.31+p.h/100;
 for(const y of [1.31,h])face([[x,z,y],[r,z,y],[r,s,y],[x,s,y]],'#25ffeb22','#45ffef',1.6);
 for(const u of [x,r])for(const v of [z,s])line([[u,v,1.31],[u,v,h]],'#45ffef',1.4);
 line([[p.x/100-6.8+p.l/200,p.z/100-1.24+p.w/200,1.35],[x+p.l/200,z+p.w/200,1.35]],'#5cfff0',3,[3,6]);
}
// Fixed camera plates use 1672 x 941 reference coordinates. All pallet geometry is in metres.
let photo=4,camera=null,lastCamera=null;
const plates=[null,...['bay-top','bay-side','bay-rear','loading-bay'].map(name=>{
 const img=new Image();
 img.onload=draw;
 img.src=new URL('../assets/'+name+'.png',import.meta.url).href;
 return img;
})];
function cameraFrame(){
 const s=Math.min(W/1672,H/941)*zoom;
 return {id:photo,s,left:(W-1672*s)/2,top:(H-941*s)/2};
}
function projectBay(cam,x,z,y){
 const t=(x+6.8)*100/deck.length,v=(z+1.24)*100/deck.width;
 const height=(y-1.30)*100/deck.height;
 const point=(a,b)=>[cam.left+a*cam.s,cam.top+b*cam.s];
 if(cam.id===1)return point(325+1275*t,322+280*v);
 if(cam.id===2)return point(305+1316*t,521+23*v-height*(232+25*v));
 if(cam.id===3){
   const depth=1/(1+1.87*(1-t));
   return point(836+(0.5-v)*740*depth,382+depth*(245-567*height));
 }
 const u=t/(1.28-.28*t);
 const farX=420+1118*u,nearX=263+1027*u;
 const farY=382+166*u,nearY=430+275*u;
 const vertical=(234+72*u+v*(61+91*u))*100/deck.height;
 return [cam.left+cam.s*(farX+(nearX-farX)*v),
   cam.top+cam.s*(farY+(nearY-farY)*v-(y-1.30)*vertical)];
}
function studioMove(d,dx,dy,p){
 const x=d.from.x/100-6.8+p.l/200,z=d.from.z/100-1.24+p.w/200;
 const project=(a,b)=>projectBay(d.cam,a,b,1.3+p.h/200);
 const [u,v]=project(x,z);
 let a=x,b=z;
 for(let i=0;i<5;i++){
   const [U,V]=project(a,b),[r,s]=project(a+.01,b),[q,t]=project(a,b+.01);
   const det=(r-U)*(t-V)-(q-U)*(s-V);
   if(Math.abs(det)<1e-6)break;
   a+=.01*((u+dx-U)*(t-V)-(v+dy-V)*(q-U))/det;
   b+=.01*((v+dy-V)*(r-U)-(u+dx-U)*(s-V))/det;
 }
 return [(a-x)*100,(b-z)*100];
}
function drawBay(){
 camera=cameraFrame();
 lastCamera=camera;
 const {s}=camera;
 ctx.fillStyle='#070605';ctx.fillRect(0,0,W,H);
 ctx.drawImage(plates[photo],camera.left,camera.top,s*1672,s*941);
 if(photo===2)return;
 for(let j=0;j<11;j++)for(let k=0;k<3;k++){
   const x=-6.8+j*deck.length/1100,z=-1.24+k*deck.width/300;
   const r=x+deck.length/1100-.015,b=z+deck.width/300-.015;
   line([[x,z,1.3],[r,z,1.3],[r,b,1.3],[x,b,1.3],[x,z,1.3]],'#ffbd4ccc',1.4,[7,5]);
 }
}
function contact(p){
 const x=p.x/100-6.8,z=p.z/100-1.24;
 ctx.save();ctx.shadowColor='#000';ctx.shadowBlur=18;
 face([[x,z,1.3],[x+p.l/100,z,1.3],[x+p.l/100,z+p.w/100,1.3],[x,z+p.w/100,1.3]],'#170b04bb');
 ctx.restore();
}
function draw(){
 if(!plan||!scene.clientWidth||scene.clientHeight<=74)return;
 init(scene,angle,pitch);hits=[];
 camera=null;
 const sx=deck.length/1360,sz=deck.width/248,near=A>0?1:-1;
 lastCamera=null;
 if(plates[photo]?.naturalWidth){
   pixels=S;drawBay();
 }else{
 studio();
 if(D<.99&&B>=0){
   S=Math.min(S*.94,zoom*W/(18.35*Math.abs(A)+3.65*Math.abs(B)));X+=1.63*A*S;Y+=1.58*B*D*S;
   cabin(A>0?1:-1);
 }
 pixels=S;

 scale=[sx,sz,1];
 ctx.shadowColor='#000';ctx.shadowBlur=28;face([[-6.8,-1.24,0],[6.8,-1.24,0],[6.8,1.24,0],[-6.8,1.24,0]],'#030405be');ctx.shadowBlur=0;
 if(D<.99&&B>=0)for(let j=5;j>=0;j--)wheel(-5.94/sx,near*(1.19-j*.07),j===0);
 const roof=1.28+deck.height/100;
 if(D<.99){
 for(const k of [-near,near]){
  const z=k*1.16;
  for(let n=0;n<3;n++){const x=(profile?.group??(deck.length-293))/100/sx-6.8+(n-1)*1.23;for(let j=5;j>=0;j--)wheel(x,z-k*j*.073,j===0)}
  if(B<0)box(-4.96,k*.9-.08,0,.15,.16,1.12,'#ddd',grad(-4.9,k*.9,0,1.12,metal),'#151515');if(B<0)box(-5.09,k*.9-.16,0,.4,.32,.06,'#514e47','#101010')
 }
 box(-6.7,-.82,.83,13.4,1.64,.35,'#18191a','#19191c');
 for(const k of [-1,1])for(let n=0;n<2;n++){
   const y=.32+n*.34;
   box(-4.4,k*1.14,y,6.1,.06,.115,'#c1b8ac',grad(-4.4,k*1.14,y,.115,metal),'#191919');
   line([[-4.4,k*1.16,y+.11],[1.7,k*1.16,y+.11]],'#efd6ab',1);
 }
 for(let x of [-4.4,-1,1.64])box(x,near*1.18,.31,.09,.06,.8,'#999',grad(x,near,0,.8,metal))
 }
 box(-6.8,-1.24,1.08,13.6,2.48,.2,'#655846','#88817a','#4b4a48');
 for(let j=0;j<34;j++){const x=-6.77+j*.4;face([[x,near*1.24,1.13],[x+.37,near*1.24,1.13],[x+.37,near*1.24,1.21],[x,near*1.24,1.21]],j%3?'#9c8e78':'#89291b')}
 for(let j=0;j<16;j++){const z=-1.22+j*.152;line([[-6.78,z,1.29],[6.78,z,1.29]],'#251e18aa',.7)}
 const far=-near*1.22;
 for(let j=0;j<12;j++){
 const x=-6.52+j*1.17;
 lamp(x,near*1.245,1.085,'#ff9c24',11);ctx.save();ctx.globalAlpha=.21;lamp(x,near*1.26,0,'#f7a34c',22);ctx.restore();

 line([[x,near*1.245,1.085],[x+.09,near*1.245,1.085]],'#ff9d32',2.4)}

 if(D<.99){
 box(-6.8,far-.025,1.28,13.6,.05,roof-1.28,'#d4c7ae',grad(0,far,1.28,roof-1.28,['#191617','#39322a','#242122','#171618','#110e0c']),'#888');
 for(let j=0;j<=17;j++){const x=-6.8+j*.8;line([[x,far,1.28],[x,far,roof]],'#161718',5);line([[x,far,1.28],[x,far,roof]],'#948676',1.6)}
 for(let i=0;i<6;i++){
   const x=-5.85+i*2.28;
   glow(x,far,roof-.32,.88,.89,'#ffae4a',.36);
   lamp(x,far,roof-.13,'#ffb547',20);
   line([[x-.115,far,roof-.13],[x+.115,far,roof-.13]],'#ffecbc',2.2);
 }
 box(-6.8,far-.047,roof-.03,13.6,.094,.094,'#ffdfa3',grad(0,far,roof-.03,.094,metal));
 for(let j=0;j<7;j++)line([[6.79,far,1.3+j*.4],[6.82,far,1.3+j*.4]],'#ffebcd',1.8);
 if(B>-.1){
   box(-6.84,-1.24,1.28,.05,2.48,roof-1.28,'#bbb','#242525',grad(-6.8,0,1.28,roof-1.28,['#131414','#514334','#292828','#0c0c0d']));
   for(let j=0;j<12;j++){
    const h=1.33+(roof-1.33)*j/12;
    line([[-6.785,-1.22,h],[-6.785,1.22,h]],'#0e0c0b',1.3);
    line([[-6.785,-1.22,h+.024],[-6.785,1.22,h+.024]],'#867969',.7);
   }
   box(-6.85,-1.25,roof,.1,2.5,.09,'#cdcaca','#131313','#5d5c5e');
 }
 }
 if(D<.99){
 for(let n=0;n<10;n++){
 const y=1.33+.242*n;line([[-6.8,far,y],[6.8,far,y]],'#ffffff0f',1)
 }
 }
 for(let i=0;i<11;i++)for(let j=0;j<3;j++){
   const x=-6.75+i*1.23,z=-1.20+j*.81;
   line([[x,z,1.295],[x+1.17,z,1.295],[x+1.17,z+.75,1.295],[x,z+.75,1.295],[x,z,1.295]],'#fdcd75aa',1,[5,5]);
 }
 scale=null;
 }
 const items=plan.items.map(({x,z,l,w},j)=>({x:x/100-6.8,z:z/100-1.24,j,depth:(x+l/2)*B+(z+w/2)*A+(plan.items[j].base!=null?1:0)})).filter(p=>!preview||preview.has(p.j));
 if(camera)for(const {j} of items)if(plan.items[j].base==null)contact(plan.items[j]);
 for(const {x,z,j} of items.sort((a,b)=>a.depth-b.depth)){
   const {l,w,h,base}=plan.items[j];
   scale=[l/120,w/80,h/125];
   cargo(j,x/scale[0]+.022,z/scale[1]+.02,(1.30+(base==null?0:plan.items[base].h/100))/scale[2]);
   scale=null;
 }
 if(!camera&&B>0&&D<.99){
   scale=[sx,sz,1];
   box(6.74,-1.21,.39,.13,2.42,.58,'#56524c','#242424','#181719');
   box(6.78,-1.2,.28,.14,2.4,.125,'#bfb7a4','#242424',grad(6.8,0,.28,.125,metal));
   box(6.87,-.36,.52,.04,.72,.24,'#292729','#555',grad(6.9,0,.52,.24,metal));
   for(let i=0;i<12;i++)line([[6.88,-1.2+i*.21,1.16],[6.88,-1.18+i*.21,1.16]],'#fff4c7',1.6);
   for(const z of [-.94,.94]){
    box(6.85,z-.21,.6,.08,.42,.14,'#5f2720','#ff543c','#ff3b25');
    lamp(6.93,z,.67,'#ff2411',19);
    for(let i=0;i<6;i++)line([[6.95,z-.17+i*.061,.64],[6.95,z-.17+i*.061,.71]],'#fff9d9',1.65);
    ctx.save();ctx.globalAlpha=.32;lamp(6.96,z,0,'#ff3519',27);ctx.restore();
   }
   scale=null;
 }
 const selected=plan.items[sel];
 if(!drag&&!preview&&D<.98&&Math.abs(A)>.45&&photo!==2){
   const x=selected.x/100-6.8+selected.l/200,z=selected.z/100-1.24+selected.w/200;
   const y=1.3+selected.h/100+(selected.base==null?0:plan.items[selected.base].h/100);
   line([[x,z,y],[x,z,y+.85]],'#43fff1',1.5);
   label(x,z,y+.85,'P-'+(sel+1),'#50fff3');
   const rear=deck.length-selected.l;
   if(!positionError(plan.items,sel,rear,selected.z)&&rear-selected.x>selected.l)
     targetBox(selected,rear/100-6.8,selected.z/100-1.24);
 }
 if(camera?.id===1){
   for(const {x,z,j} of items){
     const p=plan.items[j];
     if(plan.items.some(q=>q.base===j))continue;
     const [u,v]=P(x+p.l/200,z+p.w/200,1.3);
     ctx.fillStyle='#070a0ddb';ctx.font='bold '+(W<650?10:14)+'px Segoe UI';
     ctx.textAlign='center';ctx.textBaseline='middle';
     const n=String(j+1)+(p.base!=null?'²':'');
     const w=ctx.measureText(n).width+5;
     ctx.fillRect(u-w/2,v-9,w,18);ctx.fillStyle=j===sel?'#62fff4':'#fff3df';
     ctx.fillText(n,u,v);ctx.textBaseline='alphabetic';
   }
 }
 if(!camera){
  const z=near*1.66;line([[-6.8,z,.03],[6.8,z,.03]],'#dcbb7d99',1);
 for(const x of [-6.8,6.8])line([[x,z-.16,.03],[x,z+.16,.03]],'#f3cf91',1.5);
 if(W>620&&Math.abs(A)>.4)label(0,z,.03,fixed(deck.length/100)+' M','#ffda9e');
 }
 if(drag?.error&&drag.target){
   const x=drag.target.x/100-6.8,z=drag.target.z/100-1.24;
   const r=x+plan.items[sel].l/100,s=z+plan.items[sel].w/100;
   face([[x,z,1.31],[r,z,1.31],[r,s,1.31],[x,s,1.31]],'#ff494977','#ff8585',3);
 }
 camera=null;init(mini,.62,.42);
 const {l,w,h}=plan.items[sel];
 const ratio=Math.max(l/120,w/80,h/125);
 scale=[l/120/ratio,w/80/ratio,h/125/ratio];
 cargo(sel,-.585,-.3875,0,true);scale=null;
}
function cameraName(){
 const active=views[photo].textContent;
 $('cameraLabel').textContent=active;
 scene.setAttribute('aria-label',active+' • '+([2,3].includes(photo)?'TAŞIMAK İÇİN ÜSTTEN GÖRÜNÜMÜ SEÇİN':'OK TUŞLARIYLA PALETİ TAŞI'));
 views.forEach((v,j)=>v.setAttribute('aria-pressed',j===photo));
}
$('earlierView').onclick=()=>view((photo+4)%5);
$('laterView').onclick=()=>view((photo+1)%5);
cameraName();
function view(i){
 photo=i;cameraName();$('backStudio').hidden=i===4;
 $('studio').classList.toggle('on',i===4);
 if(photo){
   cancelAnimationFrame(frame);
   [angle,pitch]=[null,[0,Math.PI/2],[0,.035],[Math.PI/2,.08],[.49,.365]][i];
   zoom=1;views.forEach((v,j)=>v.classList.toggle('on',j===i));draw();return;
 }
 cancelAnimationFrame(frame);const [a,b]=[[.49,.365],[0,Math.PI/2],[0,.035],[Math.PI/2,.08]][i];zoom=1;
 angle%=2*Math.PI;
 views.forEach((el,j)=>el.classList.toggle('on',i===j));
 const x=angle,y=pitch,start=performance.now();
 function render(now){const t=matchMedia('(prefers-reduced-motion:reduce)').matches?1:1-(1-Math.min(1,(now-start)/450))**3;angle=x+(a-x)*t;pitch=y+(b-y)*t;draw();if(t<1)frame=requestAnimationFrame(render)}
 frame=requestAnimationFrame(render)
}
views.slice(0,4).forEach((v,i)=>v.onclick=()=>view(i));$('reset').onclick=()=>view(4);
 $('studio').onclick=$('backStudio').onclick=()=>view(4);
$('plus').onclick=()=>{zoom=Math.min(2.2,zoom+.15);draw()};$('minus').onclick=()=>{zoom=Math.max(.6,zoom-.15);draw()};
let drag=null,pixels,undo=[],manual=false,over=false;
const point=p=>({x:p.x,z:p.z});
function hit(e){
 const c=scene.getContext('2d');c.save();c.resetTransform();
 const item=hits.slice().reverse().find(([p])=>c.isPointInPath(p,e.offsetX,e.offsetY));
 c.restore();return item?.[1];
}
function record(i,from){
 const p=plan.items[i];
 if(p.x===from.x&&p.z===from.z)return;
 undo.push({i,from,manual});manual=true;
 $('undo').disabled=false;saveLayout();
}
function update(message=''){
 const {stages,blocked,front,back}=evaluatePlan(plan,profile);
 plan.stages=stages;
 const warn=stages.some(s=>s.invalid||s.excess.some(v=>v>1e-6));
 $('notice').textContent=(over?'ARAÇ KAPASİTESİ AŞILDI • ':'')+'ÖN BOŞLUK '+fmt(front)+' CM • '+(plan.items.some(p=>p.base!=null)?'İKİ KAT':'TEK KAT')+' • '+
  (warn?'AKS VEYA TOPLAM YÜK UYARISI ↓':profile?'AKS TAHMİNİ':'AKS HESABI YAPILMADI')+
  (blocked?' • BOŞALTMA YOLU KAPALI':'');
 $('notice').className=over||warn||blocked?'bad':'';
 document.querySelector('.stats>div:nth-child(2) b').innerHTML=fmt(back)+' <em>CM</em>';
 $('move').textContent=message||(manual?'ELLE YERLEŞİM':'PALETİ TAŞI • BOŞ ALANI SÜRÜKLEYEREK DÖNDÜR');
 $('move').className=drag?.error?'bad':'';
 $('live').hidden=!profile;
 $('demo').hidden=!!profile;
 if(profile){
   renderAxles();
   const s=stages[0];
   $('live').dataset.kind=Object.keys(sample).every(k=>profile[k]===sample[k])?'ÖRNEK':'TAHMİN';
   $('live').innerHTML=['ÖN AKS','TAHRİK','DORSE GRUBU'].map((label,i)=>
    `<div class="${s.excess[i]>1e-6||s.values[i]<=0?'bad':''}">${label}<b>${fmt(s.values[i])} KG</b><meter min="0" max="${s.limits[i]}" value="${s.values[i]}"></meter></div>`).join('');
 }
 choose(sel);
}
function finish(cancel){
 if(!drag)return;
 const {i,from,error}=drag;
 drag=null;
 if(i==null)return;
 if(cancel||error)Object.assign(plan.items[i],from);
 else record(i,from);
 update(cancel?'TAŞIMA İPTAL EDİLDİ':error?error+' • ESKİ YERİNE DÖNDÜ':'');
}
$('undo').onclick=()=>{
 finish(true);
 const last=undo.pop();
 if(!last)return;
 sel=last.i;manual=last.manual;
 Object.assign(plan.items[sel],last.from);
 $('undo').disabled=!undo.length;
 update('SON TAŞIMA GERİ ALINDI');saveLayout();
 scene.focus({preventScroll:true});
};
scene.onpointerdown=e=>{
 if(!plan||drag||e.button!==0)return;
 if(preview){stopPreview();update();}
 cancelAnimationFrame(frame);
 const i=hit(e);
 scene.setPointerCapture(e.pointerId);
 drag={cam:lastCamera,id:e.pointerId,startX:e.clientX,startY:e.clientY,angle,pitch,pixels,i};
 if(i!=null){drag.from=point(plan.items[i]);choose(i);}
};
function movePointer(e){
 const d=drag;
 if(!d||d.id!==e.pointerId)return;
 const dx=e.clientX-d.startX,dy=e.clientY-d.startY;
 if(!d.moving&&Math.hypot(dx,dy)<4)return;
 d.moving=true;
 if(d.i==null){
  if(photo){photo=0;cameraName();}$('backStudio').hidden=false;$('studio').classList.remove('on');angle=d.angle+dx*.008;pitch=Math.max(.025,Math.min(Math.PI/2,d.pitch-dy*.007));
  views.forEach((v,i)=>v.classList.toggle('on',i===0));draw();return;
 }
 if(viewer)return;
 if(d.pitch<.2){d.error='TAŞIMAK İÇİN ÜSTTEN VEYA STÜDYO GÖRÜNÜMÜNE GEÇİN';update(d.error);return;}
 const a=Math.cos(d.angle),b=Math.sin(d.angle),v=dy/Math.sin(d.pitch);
 const snap=(n,max)=>Math.abs(n)<5?0:Math.abs(n-max)<5?max:Math.round(n);
 const p=plan.items[d.i];
 const [mx,mz]=d.cam?studioMove(d,dx,dy,p):[(dx*a+v*b)*100/d.pixels,(v*a-dx*b)*100/d.pixels];
 const x=snap(d.from.x+mx,deck.length-p.l);
 const z=snap(d.from.z+mz,deck.width-p.w);
 d.error=positionError(plan.items,d.i,x,z);
 d.target={x,z};
 Object.assign(p,d.error?d.from:d.target);
 update(d.error||('ÖNDEN '+x+' CM • YANDAN '+z+' CM'));
}
scene.onpointermove=movePointer;
scene.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return;
 movePointer(e);
 finish(false);
};
scene.onpointercancel=scene.onlostpointercapture=e=>{if(drag?.id===e.pointerId)finish(true);};
window.addEventListener('blur',()=>finish(true));
window.addEventListener('keydown',e=>{if(e.key==='Escape')finish(true);});
scene.onkeydown=e=>{
 if(!plan||drag||viewer||preview)return;
 if([2,3].includes(photo)&&e.key.startsWith('Arrow')){e.preventDefault();$('move').textContent='TAŞIMAK İÇİN ÜSTTEN VEYA STÜDYO GÖRÜNÜMÜNE GEÇİN';return;}
 const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
 if(!delta)return;
 e.preventDefault();
 const p=plan.items[sel],from=point(p),step=e.shiftKey?10:1;
 const x=p.x+delta[0]*step,z=p.z+delta[1]*step;
 const reason=positionError(plan.items,sel,x,z);
 if(!reason){Object.assign(p,{x,z});record(sel,from);}
 update(reason||('ÖNDEN '+x+' CM • YANDAN '+z+' CM'));
};

new ResizeObserver(draw).observe(scene);

import {seed} from './data.js';
import {trialKey} from './loading-hub.js';
import {companyKey} from './dispatch.js';
import {shipment} from './paper-model.js';
import {esc} from './paper-templates.js';
import {arrange,sample,evaluatePlan,positionError,validate,captureLayout,restoreLayout,deck,trailers,selectDeck,metrics,changePallet,sequence,extraSpaces} from './load-model.js';

const params=new URLSearchParams(location.search),company=params.get('firma'),trip=params.get('sefer');
const trial=params.has('deneme');
const form=document.querySelector('#axles form');
let plan,profile,key;
const fmt=n=>n.toLocaleString('tr-TR',{maximumFractionDigits:2});
const color=r=>['#59efde','#ffd691','#bda6ff','#ff9f91','#bcea81'][(r.p.stop-1)%5];
const fields={
 pin:'DORSE ÖNÜNDEN PİME · CM',group:'DORSE ÖNÜNDEN AKS GRUBU MERKEZİNE · CM',
 base:'ÇEKİCİ AKS ARALIĞI · CM',hitch:'ÖN AKSTAN BAĞLANTI PİMİNE · CM',
 front:'BOŞ ÖN AKS · KG',drive:'BOŞ TAHRİK AKSI · KG',rear:'BOŞ DORSE AKS GRUBU · KG',
 maxFront:'ÖN AKS SINIRI · KG',maxDrive:'TAHRİK SINIRI · KG',maxRear:'DORSE AKS GRUBU SINIRI · KG',maxTotal:'TOPLAM SINIR · KG'
};
$('fields').innerHTML=Object.entries(fields).map(([k,label])=>
 `<label>${label}<input type="number" name="${k}" min="1" max="200000" required></label>`).join('');
$('edit').href='./evrak.html?'+new URLSearchParams({firma:company,sefer:trip});
function choose(i){
 const {items}=plan;
 sel=(i+items.length)%items.length;
 const {r,kg,l,w,h}=items[sel];
 const values={id:String(sel+1).padStart(2,'0')+' / '+items.length,code:r.o.code,
   origin:r.o.origin,dest:r.o.destination,goods:r.p.goods,client:r.customer,stop:r.p.stop,
   size:[l,w,h].join(' × ')+' CM',mass:'≈ '+fmt(kg)+' KG'};
 for(const [k,v] of Object.entries(values))$(k).textContent=v||'—';
 document.body.style.setProperty('--tone',color(r));
 document.querySelectorAll('.data').forEach((el,n)=>el.classList.toggle('active',plan.rows[n]===r));
 renderMetrics();
 $('spots').innerHTML=items.map((p,j)=>`<i class="${j===sel?'picked':''}" style="background:${color(p.r)};left:${p.x*100/deck.length}%;top:${p.z*100/deck.width}%;width:${p.l*100/deck.length}%;height:${p.w*100/deck.width}%"></i>`).join('');
 draw();
}
$('prev').onclick=()=>choose(sel-1);
$('next').onclick=()=>choose(sel+1);

function renderAxles(){
 const labels=['ÖN AKS','TAHRİK AKSI','DORSE AKS GRUBU','TOPLAM'];
 const example=Object.keys(sample).every(k=>profile[k]===sample[k]);
 $('result').innerHTML='<p>'+(example?'ÖRNEK DEĞERLER':'GİRİLEN DEĞERLER')+' • AKS GRUBU TOPLAMDIR. TEK TEK DORSE AKSLARI HESAPLANMAZ.</p>'+
 plan.stages.map(({values,limits,excess,invalid},i)=>
  `<h2>${i?i+'. BOŞALTMA SONRASI':'ÇIKIŞ'}</h2>`+
  (invalid?'<p class="bad">GEÇERSİZ YÜK DAĞILIMI</p>':'')+
  '<div class="loads">'+values.map((v,j)=>`<div class="${excess[j]>1e-6||v<=0?'bad':''}">${labels[j]}<b>${fmt(v)} KG</b>SINIR ${fmt(limits[j])} KG
  ${excess[j]>1e-6?'<b>AŞIM '+fmt(Math.ceil(excess[j]-1e-6))+' KG</b>':''}</div>`).join('')+'</div>').join('');
}
let snapshot,workspace,manifest;
const requiredFields={stop:'BOŞALTMA SIRASI',pallets:'PALET SAYISI',length:'BOY · CM',width:'EN · CM',height:'YÜKSEKLİK · CM'};
const repair=$('repair');
function syncWorkspace(next){
 if(localStorage.getItem(key)!==snapshot)throw Error('SEFER DEĞİŞTİ. SAYFAYI YENİLEYİN.');
 const json=JSON.stringify(next);
 localStorage.setItem(key,json);
 snapshot=json;
 workspace=next;
}
const viewer=params.has('surucu');
$('hubReturn').hidden=viewer;
if(trial){$('share').hidden=true;$('edit').hidden=true;}
$('trailer').disabled=viewer;
document.body.classList.toggle('viewer',viewer);
const fixed=v=>v.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
let preview=null,timer=null,reverse=false;
for(const k of Object.keys(trailers))$('trailer').add(new Option(k,k));
function confirmAction(title,info,fn){
 $('question').textContent=title;$('explain').textContent=info;
 $('cancel').onclick=()=>$('ask').close();
 $('yes').onclick=()=>{$('ask').close();fn();};
 $('ask').showModal();
}
function historyList(){
 $('past').replaceChildren(new Option('PLAN GEÇMİŞİ',''));
 const t=workspace.trips.find(t=>t.id===trip);
 (t.plans||[]).forEach((v,i)=>$('past').add(new Option((i+1)+' • '+new Date(v.at).toLocaleString('tr-TR'),String(i))));
 $('restore').disabled=!t.plans?.length;
}
$('restore').onclick=()=>{
 if(!$('past').value)return;
 const old=workspace.trips.find(t=>t.id===trip).plans[Number($('past').value)];
 confirmAction('PLANI GERİ YÜKLE','MEVCUT PLAN GEÇMİŞTE KORUNACAK.',()=>{
   const previous=plan.trailer;
   try{
     selectDeck(old.trailer||'TENTELİ DORSE');
     const test=makePlan(manifest,null,old.strategy);
     if(!restoreLayout(manifest,test,old))throw Error();
     const next=structuredClone(workspace),t=next.trips.find(t=>t.id===trip);
     t.plans.unshift({...t.loadPlan,at:Date.now()});t.plans=t.plans.slice(0,15);
     t.loadPlan=old;syncWorkspace(next);form.reset();refresh(null);
   }catch{selectDeck(previous);$('move').textContent='ESKİ PLAN BU YÜK İÇİN AÇILAMADI.';}
 });
};
function editPallet(action){
 if(!plan||viewer||drag)return;
 stopPreview();
 const i=sel,p=plan.items[i];
 function apply(){
   try{
     if(!plan||plan.items[i]!==p)return;
     const next=changePallet(plan.items,i,action);
     undo.push({i,from:{...p},manual});manual=true;Object.assign(p,next);
     $('undo').disabled=false;update();saveLayout();
   }catch(e){$('move').textContent=e.message;}
 }
 if(action==='stack'&&p.base==null)confirmAction('İKİNCİ KATA YERLEŞTİR',
 'BU YÜK İSTİFLENEBİLİR Mİ? AYNI SİPARİŞTEN EŞİT TABANLI BİR PALET SEÇİLİR. DAYANIM VE SABİTLEME KONTROL EDİLMEZ.',apply);
 else apply();
}
$('kind').disabled=viewer;
$('kind').onchange=()=>{
 if(!plan||viewer||drag)return;
 stopPreview();
 const p=plan.items[sel];
 undo.push({i:sel,from:{...p},manual});manual=true;
 p.kind=$('kind').value;$('undo').disabled=false;
 update('DIŞ ÖLÇÜLER ESAS ALINIR');saveLayout();
};
$('rotate').onclick=()=>editPallet('rotate');
$('stack').onclick=()=>editPallet('stack');
function pause(){
 clearInterval(timer);timer=null;$('play').textContent='▶';
}
function stopPreview(){
 pause();preview=null;$('exit').hidden=true;
 if(plan){$('step').value=reverse?0:plan.items.length;$('counter').textContent=plan.items.length+' / '+plan.items.length;draw();}
}
function step(n){
 if(!plan)return;
 const ids=sequence(plan.items,reverse);
 n=Math.min(n,ids.length);$('step').value=n;
 preview=new Set(reverse?ids.slice(n):ids.slice(0,n));
 $('counter').textContent=n+' / '+ids.length;$('exit').hidden=false;
 $('move').textContent='ÖNİZLEME • AKS VE TOPLAMLAR TAM YÜKE AİT';
 choose(ids[Math.max(n-1,0)]);
 if(n===ids.length)pause();
}
$('step').oninput=()=>{pause();step(+$('step').value);};
$('reverse').onclick=()=>{
 pause();reverse=!reverse;$('mode').textContent=reverse?'BOŞALTMA':'YÜKLEME';
 $('reverse').textContent=reverse?'YÜKLEME':'BOŞALTMA';step(0);
};
$('play').onclick=()=>{
 if(timer){pause();return;}
 if(!preview||+$('step').value===plan.items.length)step(0);
 $('play').textContent='Ⅱ';timer=setInterval(()=>step(+$('step').value+1),650);
};
$('exit').onclick=()=>{stopPreview();update();};
$('share').onclick=()=>{
 if(!plan||viewer)return;
 confirmAction('SÜRÜCÜYE GÖNDER • YEREL DENEME','PLAN YALNIZCA ATANAN SÜRÜCÜNÜN AYNI TARAYICIDAKİ DENEME EKRANINDA GÖRÜNÜR. TELEFONA BİLDİRİM GİTMEZ.',()=>{
   if(!plan||!manifest.driver){$('saved').textContent='SÜRÜCÜ ATAMASI GEREKLİ.';return;}
   if(!saveLayout(true))return;
   $('saved').textContent='✓ AYNI TARAYICIDA PAYLAŞILDI • ';
   const link=document.createElement('a');
   link.href='./surucu.html?'+new URLSearchParams({firma:company,surucu:manifest.t.driverId});
   link.target='_blank';link.rel='noopener';link.textContent='SÜRÜCÜ EKRANI ↗';$('saved').append(link);
 });
};
$('pdf').onclick=()=>{
 if(!plan)return;
 stopPreview();update();
 const ids=sequence(plan.items,false);
 $('printout').innerHTML='<h2>3B YÜKLEME PLANI • '+esc(manifest.t.code)+' • '+esc(plan.trailer)+'</h2><p>'+
 esc(document.querySelector('.meta').textContent)+' • ÖRNEK PLAN • GERÇEK SEVKTE KULLANILMAZ</p>'+
 '<img alt="DORSE" src="'+scene.toDataURL()+'"><p>'+esc($('notice').textContent)+'</p>'+
 '<table><thead><tr><th>SIRA</th><th>PALET</th><th>SİPARİŞ</th><th>BOŞALTMA</th><th>ÖNDEN / YANDAN CM</th><th>ÖLÇÜ CM</th><th>KG</th><th>TABAN</th></tr></thead><tbody>'+
 ids.map((j,i)=>{
   const p=plan.items[j];
   return '<tr>'+[i+1,'P-'+(j+1)+' '+(p.kind||'PALET'),p.r.o.code,p.r.p.stop,p.x+' / '+p.z,[p.l,p.w,p.h].join(' × '),fmt(p.kg),p.base==null?'ZEMİN':'P-'+(p.base+1)].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>';
 }).join('')+'</tbody></table>';
 $('printout').querySelector('img').decode().then(()=>window.print());
};
function makePlan(m,a,mode='normal'){
 const result=arrange(m,a,mode);
 result.strategy=mode;result.trailer=$('trailer').value;
 return result;
}
function renderMetrics(){
 const {items}=plan,p=items[sel],v=metrics(items);
 $('kind').value=p.kind||'PALET';
 $('stack').textContent=p.base==null?'▱ İSTİFLE':'▱ AYIR';
 $('free').textContent=fixed(v.free)+' LDM';
 $('angle').textContent='P-'+(sel+1)+' • '+(p.angle||0)+'°'+(p.base==null?'':' • P-'+(p.base+1)+' ÜSTÜ');
 document.querySelector('.stats>div:last-child b').innerHTML=fixed(v.used)+' <em>LDM</em>';
 const pct=Math.round(v.area/(deck.width*deck.length)*100);
 const gauge=document.querySelector('.gauge');
 gauge.style.background='conic-gradient(#ffc469 '+pct+'%,#414348 0)';gauge.firstChild.textContent='%'+pct;
 const kg=manifest.vehicle?.capacity*1000-manifest.totals.kg;
 const extras=workspace.orders.filter(o=>!o.archived&&o.type==='PARSİYEL'&&o.branch===manifest.t.owner&&
   !workspace.trips.some(t=>t.orderIds.includes(o.id))&&o.destination===manifest.t.destination&&o.weight*1000<=kg);
 $('detailSize').textContent=[p.l,p.w,p.h].join(' × ')+' CM • '+fmt(p.kg)+' KG';
 const spaces=extraSpaces(items);
 const cards=[['DORSE İÇİ',[deck.length,deck.width,deck.height].join(' × ')+' CM'],
   ['KALAN AĞIRLIK',Number.isFinite(kg)?fmt(kg)+' KG':'—'],['BOŞ EURO PALET YERİ',spaces+' ADET'],
   ['YÜK MERKEZİ','ÖNDEN '+fmt(v.x)+' CM'],['YAN DENGE',Math.abs(v.z)<.01?'ORTADA':fmt(Math.abs(v.z))+' CM '+(v.z>0?'SAĞDA':'SOLDA')]];
 $('capacity').hidden=viewer;
 $('capacity').innerHTML=cards.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+
   '<p>AYNI VARIŞ VE TONAJ İÇİN ADAYLAR • '+esc(extras.map(o=>o.code).join(', ')||'YOK')+
   ' • PALET YERİ SADECE TABAN TAHMİNİDİR. ROTA, AĞIRLIK VE AKS KONTROLÜ GEREKİR.</p>';
}
function saveLayout(share=false){
 if(viewer)return;
 if(!plan||drag)return;
 try{
   const next=structuredClone(workspace);
   const t=next.trips.find(t=>t.id===trip);
   if(t.loadPlan){
     (t.plans??=[]).unshift({...t.loadPlan,at:Date.now()});t.plans=t.plans.slice(0,15);
   }
   t.loadPlan=captureLayout(manifest,plan,profile,manual,sel);
   t.loadPlan.strategy=plan.strategy;
   if(share)t.sharedPlan={driver:t.driverId,layout:t.loadPlan};
   syncWorkspace(next);historyList();
   $('saved').className='';
   $('saved').textContent='✓ '+t.code+' • BU TARAYICIDA KAYDEDİLDİ';return true;
 }catch(e){
   $('saved').className='bad';
   $('saved').textContent='KAYDEDİLEMEDİ • '+(e.name==='Error'?e.message:'TARAYICI DEPOLAMASINI KONTROL EDİN.');
 }
}
function goToPlan(){
 const target=repair.hidden?$('start'):repair;
 history.replaceState(null,'','#start');
 target.focus({preventScroll:true});
 target.scrollIntoView({block:'start'});
}
$('return').onclick=$('returnBottom').onclick=goToPlan;
function showRepair(m){
 const sampleOrders=seed(company).orders;
 const samples=m.rows.map(({o})=>sampleOrders.find(r=>r.id===o.id&&r.code===o.code)?.paper);
 $('samplePallets').hidden=!samples.every(Boolean);
 $('repairRows').innerHTML=m.rows.map(({o,p},i)=>
  `<fieldset><legend>${esc(o.code)} • ${esc(o.origin)} → ${esc(o.destination)}</legend>`+
   Object.entries(requiredFields).map(([k,label])=>`<label>${label}<input required name="${i}-${k}" type="number" min="1" max="${k==='stop'?m.rows.length:9999}" value="${esc(p[k])}"></label>`).join('')+'</fieldset>').join('');
 $('samplePallets').onclick=()=>{
   const used=new Set(m.rows.map((_,i)=>Number(repair.elements[i+'-stop'].value)));
   samples.forEach((p,i)=>{
     for(const k of Object.keys(requiredFields)){
       const input=repair.elements[i+'-'+k];
       if(input.value)continue;
       if(k!=='stop')input.value=p[k];
       else{
         const n=used.has(p.stop)?samples.map((_,j)=>j+1).find(n=>!used.has(n)):p.stop;
         if(n){input.value=n;used.add(n);}
       }
     }
   });
 };
 repair.hidden=false;
 $('repairError').textContent='';
}
repair.onsubmit=e=>{
 e.preventDefault();
 try{
   const next=structuredClone(workspace),m=shipment(next,trip);
   m.rows.forEach(({o},i)=>{
     o.paper??={};
     for(const k of Object.keys(requiredFields))o.paper[k]=Number(repair.elements[i+'-'+k].value);
   });
   const mode=$('strategy').value;
   if(mode==='stacked'&&!confirm('TÜM YÜKLER İSTİFLENEBİLİR Mİ?'))return;
   arrange(shipment(next,trip),null,mode);
   syncWorkspace(next);
   refresh(null,true);
   goToPlan();
 }catch(err){
   $('repairError').textContent=err.name==='Error'?err.message:'PALET BİLGİLERİ KAYDEDİLEMEDİ.';
 }
};
function refresh(a,auto=false){
 if(document.body.classList.contains('wide'))expandScene();
 pause();preview=null;$('exit').hidden=true;
 repair.hidden=true;
 $('saved').textContent='';
 $('saved').className='';
 manifest=null;
 drag=null;manual=false;undo=[];$('undo').disabled=true;
 profile=a;plan=null;
 $('plan').hidden=true;
 $('notice').className='';
 $('result').textContent='AKS TAHMİNİ İÇİN ÖLÇÜLERİ VE SINIRLARI GİRİN.';
 try{
   key=trial?trialKey(company,trip):companyKey(company);
   const raw=localStorage.getItem(key);
   if(trial&&!raw)throw Error('DENEME BULUNAMADI.');
   const data=raw===null?seed(company):JSON.parse(raw);
   if(data.companyId!==company||data.version!==1)throw Error('FİRMA VERİSİ AÇILAMADI.');
   const m=shipment(data,trip),{t,vehicle,totals}=m;
   document.querySelector('.meta').textContent=[t.code,t.origin+' → '+t.destination,vehicle?.trailer].join('  •  ');
   snapshot=raw;workspace=data;manifest=m;
   if(viewer){
     if(!t.sharedPlan||params.get('surucu')!==t.driverId||t.sharedPlan.driver!==t.driverId)throw Error('PAYLAŞILAN PLAN BULUNAMADI.');
     t.loadPlan=t.sharedPlan.layout;
   }
   const trailer=auto?$('trailer').value:t.loadPlan?.trailer||t.model||params.get('model')||'TENTELİ DORSE';
   $('trailer').value=trailer;selectDeck(trailer);
   const mode=auto?$('strategy').value:t.loadPlan?.strategy||'normal';
   $('strategy').value=mode;
   try{plan=makePlan(m,a,mode);}catch(e){
     if(mode==='normal'||auto)throw e;
     plan=makePlan(m,a);
   }
   historyList();
   $('step').max=plan.items.length;
   $('step').value=reverse?0:plan.items.length;
   $('counter').textContent=plan.items.length+' / '+plan.items.length;
   if(!auto&&t.loadPlan){
     if(restoreLayout(m,plan,t.loadPlan)){
       manual=!!t.loadPlan.manual;
       profile=t.loadPlan.profile||null;
       if(profile)for(const k of Object.keys(sample))form.elements[k].value=profile[k];
       $('saved').textContent='✓ '+t.code+' • KAYITLI PLAN AÇILDI';
     }else{
       if(viewer)throw Error('PAYLAŞILAN PLAN GÜNCEL DEĞİL.');
       $('saved').className='bad';
       $('saved').textContent='KAYITLI PLAN BU YÜKLE UYUŞMUYOR. YENİ OTOMATİK YERLEŞİM GÖSTERİLİYOR.';
     }
   }
   const {rows,items,offset,spare}=plan;
   const pct=Math.round(totals.ldm*2.4/13.6/2.48*100);
   const stats=[['PALET',items.length,'ADET'],['ARKA BOŞLUK',spare-offset,'CM'],['YÜK AĞIRLIĞI',totals.kg,'KG'],['HACİM',totals.volume,'M³'],['KULLANILAN ALAN',totals.ldm,'LDM']];
   document.querySelector('.stats').innerHTML=stats.map(([label,v,u],i)=>`<div>${i?'':'<div title="TABAN DOLULUĞU" class="gauge" style="background:conic-gradient(#ffc469 '+pct+'%,#414348 0)"><span>%'+pct+'</span></div>'}<div><small>${label}</small><b>${fmt(v)} <em>${u}</em></b></div></div>`).join('');
   $('drops').innerHTML=rows.map(r=>`<button class="data" style="--t:${color(r)}"><span>${r.p.stop}</span><b>${esc(r.o.code)}</b><span>${esc(r.o.origin)} → ${esc(r.o.destination)}</span><span>${r.p.pallets} PALET</span><span>${fmt(r.kg)} KG</span><span>${fmt(r.ldm)} LDM</span></button>`).join('');
   document.querySelectorAll('.data').forEach((el,j)=>el.onclick=()=>choose(items.findIndex(p=>p.r===rows[j])));
   $('plan').hidden=false;
   $('strategySlot').append($('strategy'));
   $('retry').hidden=true;
   over=totals.kg>vehicle?.capacity*1000;
   const last=t.loadPlan?.selected;
   sel=!auto&&Number.isInteger(last)&&items[last]?last:items.length-1;
   update();
   if(auto||(!t.loadPlan&&(trial||params.has('model'))))saveLayout();
 }catch(e){
   if(!viewer&&manifest&&!plan){
     try{arrange(manifest);}catch{showRepair(manifest);}
   }
   plan=null;$('plan').hidden=true;
   document.querySelector('.setup').prepend($('strategy'));$('retry').hidden=false;
   $('notice').className='bad';
   $('notice').textContent=$('result').textContent=e.name==='Error'?e.message:'SEFER VERİLERİ AÇILAMADI.';
 }
}
function recalc(auto=false){
 const a=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,Number(v)]));
 if(!plan&&!auto&&$('strategy').value==='stacked'){applyStrategy();return;}
 if(auto||!plan){refresh(a,true);return;}
 try{validate(a);profile=a;update();saveLayout();}
 catch(e){if(!manual&&$('strategy').value!=='stacked'){refresh(a,true);return;}profile=null;update();$('result').textContent=e.message;}
}
form.onsubmit=e=>{e.preventDefault();recalc();};
function clearProfile(){
 profile=null;
 $('result').textContent='AKS TAHMİNİ İÇİN ÖLÇÜLERİ VE SINIRLARI GİRİN.';
 if(plan)update();
}
form.oninput=clearProfile;
$('example').onclick=()=>{
 for(const [k,v] of Object.entries(sample))form.elements[k].value=v;
 clearProfile();
};
$('demo').onclick=()=>{$('example').click();recalc();};
function runAuto(){
 if([...new FormData(form).values()].every(v=>!v))refresh(null,true);
 else if(form.reportValidity())recalc(true);
};
function applyStrategy(){
 if(viewer)return;
 if($('strategy').value==='stacked')
   confirmAction('İKİ KATLI DİZİLİM','TÜM YÜKLERİN İSTİFLENEBİLİR OLDUĞUNU DOĞRULAYIN. TABAN DAYANIMI HESAPLANMAZ.',runAuto);
 else runAuto();
}
$('auto').onclick=$('retry').onclick=applyStrategy;
$('trailer').onchange=()=>{
 if(viewer)return;
 if($('strategy').value==='stacked')$('strategy').value='normal';
 form.reset();refresh(null,true);
};
window.addEventListener('storage',e=>{if(!e.key||e.key===key){form.reset();refresh(null);}});
refresh(null);
