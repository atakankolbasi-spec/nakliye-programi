
const canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),box=document.querySelector('section'),btn=document.querySelector('button'),im=new Image(),buf=document.createElement('canvas'),b=buf.getContext('2d');buf.width=buf.height=1254;
const S=(x,a,d)=>{let n=Math.max(0,Math.min(1,(x-a)/d));return n*n*(3-2*n)};
function glow(x,y,w,h,rgb,p){if(p<=0)return;c.save();c.translate(x,y);c.scale(w,h);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba('+rgb+','+Math.min(p,1)+')');g.addColorStop(.25,'rgba('+rgb+','+Math.min(p*.47,1)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()}
function draw(t){
let fade=S(t,0,.55),lit=S(t,.93,.18),rise=S(t,.13,1.18),title=S(t,1.35,.58),end=S(t,3.25,.85);
c.clearRect(0,0,1254,1254);c.globalCompositeOperation='source-over';c.globalAlpha=.07*fade+.93*rise;c.drawImage(im,0,0,1254,976,0,0,1254,976);c.globalAlpha=title;c.drawImage(im,0,976,1254,278,0,976+18*(1-title),1254,278);c.globalAlpha=1;
c.globalCompositeOperation='screen';
for(const [i,x] of [408,627,842].entries()){let f=S(t,.15+i*.115,.12);glow(x,211,86,56,'255,125,10',f*.85);glow(x,211,32,8,'255,201,65',f);glow(x,211,116,2,'255,147,23',.7*f)}
let flash=lit*(1-S(t,1.11,.55));
for(let x of [412,841]){
glow(x,731,242,156,'126,193,255',.24*lit+.72*flash);glow(x,732,126,35,'198,232,255',.54*lit+.57*flash);glow(x,733,365,3,'153,215,255',.32*lit+.68*flash);glow(x,733,34,17,'255,255,255',flash);
}
if(t>1.1&&t<3.15){
let x=-480+(t-1.1)*1130;
b.clearRect(0,0,1254,1254);b.globalCompositeOperation='source-over';b.drawImage(im,0,0);b.globalCompositeOperation='destination-in';let g=b.createLinearGradient(x,0,x+375,120);
for(let [a,m] of [[0,0],[.37,.23],[.5,.93],[.58,.44],[.8,.1],[1,0]])g.addColorStop(a,'rgba(255,255,255,'+m+')');
b.fillStyle=g;b.fillRect(0,0,1254,1254);c.drawImage(buf,0,0);c.drawImage(buf,0,0);
}
const small=innerHeight<=600,H=innerHeight,W=innerWidth,sz=Math.min(W*.88,H*.82,810),dest=small?Math.min(W*.42,H*.77):Math.min(H*.39,W*.72,345),targetY=small?H*.54:(H-box.offsetHeight-dest*.92)/2+dest*.5;
canvas.style.width=(sz*(1.04-.04*S(t,0,3))*(1-end)+dest*end)+'px';canvas.style.top=(H*.53*(1-end)+targetY*end)+'px';canvas.style.left=(50-(small?25:0)*end)+'%';canvas.style.transform='translate(-50%,-50%)';
let f=S(t,3.67,.55);box.style.opacity=f;box.style.visibility=f?'visible':'hidden';box.style.top=(small?H*.53-box.offsetHeight/2:targetY+dest*.414)+16*(1-f)+'px';box.style.transform='translateX(-50%)';
btn.textContent=t>=4.2?'↻　TEKRAR İZLE':'ATLA　 ›';
}
const snd=new Audio('motor.wav'),go=document.querySelector('#go'),mute=document.querySelector('#mute');
snd.volume=.74;
let running=false;
mute.onclick=()=>{if(sustu)return sesAc();snd.muted=!snd.muted;mute.textContent=snd.muted?'SESİ AÇ':'SESİ KAPAT'};
let start,raf,done=false;
function tick(now){let t=sustu?(now-start)/1000:snd.ended?5:snd.currentTime;draw(t);if(t<4.45)raf=requestAnimationFrame(tick);else finish()}
let sustu=false,bitis;
function sesAc(){if(!sustu||done)return;snd.currentTime=Math.min((performance.now()-start)/1000,4.4);snd.muted=false;snd.play().then(()=>{sustu=false;mute.textContent='SESİ KAPAT'},()=>{})}
function play(){go.hidden=true;running=true;snd.currentTime=0;sustu=false;
 snd.muted=false;snd.play().catch(()=>{sustu=true;start=performance.now();mute.textContent='SESİ AÇ'});
 cancelAnimationFrame(raf);done=false;start=performance.now();raf=requestAnimationFrame(tick);clearTimeout(bitis);bitis=setTimeout(finish,6500)}
addEventListener('pointerdown',e=>{if(e.target!==mute)sesAc()},true);addEventListener('keydown',sesAc,true);
function finish(){
 if(done)return;
 if(parent!==window && location.origin!=='null')parent.postMessage('truck-v8-finished',location.origin);
 go.hidden=true;snd.pause();cancelAnimationFrame(raf);done=true;draw(5)}
go.onclick=play;btn.onclick=()=>done?play():finish();window.onresize=()=>{if(done)finish()};im.onerror=finish;snd.onerror=finish;im.onload=()=>{if(done)return;play()};window.onresize=()=>{if(done)finish();else if(!running)draw(2.98)};im.src='logo.png';
