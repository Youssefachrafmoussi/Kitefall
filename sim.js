'use strict';
const defaults={speed:345,as:1.4,range:550,wind:22,missile:1450,duration:60,pan:1200,cursor:true,always:false,quick:false,locked:true,zoom:1};
let cfg={...defaults};
try{Object.assign(cfg,JSON.parse(localStorage.kitefall4||'{}'))}catch{}
const clamp=(x,l,h)=>Math.max(l,Math.min(x,h)),len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),point=({x,y})=>({x,y});
const inLane=(x,y)=>{
  // Convex lane, so the straight segment between any two legal positions stays walkable.
  x=clamp(x,-4250,4250);
  return {x,y:clamp(y,-.59*x-587,-.59*x+587)};
};
const levels=[{rate:2.1,cast:.58,speed:210},{rate:1.5,cast:.39,speed:256},{rate:1.08,cast:.31,speed:290},{rate:.79,cast:.24,speed:320}];
let mode='Mixed',level=1,phase='ready',player,foes,stats,order,aiming,bolts,telegraphs,fx,marker,elapsed,nextCast,castId,flash;
function unit(x,y,role,side){
 return {x,y,role,side,r:role==='player'?60:55,hp:6,walk:0,walking:false,ready:0,hit:0,dead:0,wind:null};
}
function reset(){
 player=unit(-236,144,'player',1);
 foes=[unit(300,-222,mode==='Dodge'?'mage':'guard',-1),unit(630,48,mode==='Kiting'?'guard':'mage',-1)];
 stats={dodges:0,hits:0,taken:0,cancels:0,fired:0,steps:0,moved:0,clears:0};
 elapsed=castId=flash=0;nextCast=.65;bolts=[];telegraphs=[];fx=[];order=marker=null;aiming=false;
}
const rangeTo=e=>cfg.range+player.r+e.r;
function effect(p,kind,color,text='',duration=.45){fx.push({...point(p),kind,color,text,t:elapsed,duration})}
function turn(u,p){if(Math.abs(u.x-p.x)>5)u.side=p.x>=u.x?1:-1}
function move(u,to,speed,dt,stop=0){
 const d=len(u,to),step=Math.min(speed*dt,d-stop);
 if(step<=0)return;
 turn(u,to);const q=inLane(u.x+(to.x-u.x)*step/d,u.y+(to.y-u.y)*step/d);
 const traveled=len(u,q);Object.assign(u,q);u.walk+=traveled/25;u.walking=traveled>.001;
 if(u===player){stats.moved+=traveled;if(u.stepDue&&elapsed<u.ready){stats.steps++;u.stepDue=false}}
}
function cancel(){
 if(!player.wind)return;
 player.wind=null;stats.cancels++;effect(player,'text','#ffd599','Cancelled',.5)
}
function command(type,pos=player,direct=null){
 aiming=false;
 if(type==='stop'){order=marker=null;cancel();return}
 const dest=inLane(pos.x,pos.y);
 if(type==='move'||(direct&&player.wind&&direct!==player.wind.target))cancel();
 order={type,dest,direct,selected:direct};
 marker={...dest,t:elapsed,type};
 if(type==='am'&&!direct)order.selected=acquire(dest);
 if(type==='am'&&player.wind&&order.selected!==player.wind.target)cancel();
}
function acquire(dest){
 let best=Infinity,target=null;
 for(const f of foes){
   if(f.dead||len(player,f)>rangeTo(f)+.01)continue;
   const d=len(cfg.cursor?dest:player,f);
   if(d<best){best=d;target=f}
 }
 return target;
}
function act(dt){
 const p=player;p.walking=false;
 if(p.wind){
   const f=p.wind.target;
   if(f.dead)p.wind=null;
   else if(elapsed+1e-8>=p.wind.end){
     p.ready=p.wind.start+1/cfg.as;p.wind=null;
     p.stepDue=true;p.release=elapsed;stats.fired++;
     bolts.push({...point(p),target:f,kind:'arrow',speed:2350,born:elapsed});
   }else return;
 }
 if(!order)return;
 let f=order.direct;
 if(f?.dead){if(order.type==='attack'){order=null;return}f=order.direct=null}
 if(order.type==='am'&&!f){
   f=order.selected;
   if(!f||f.dead||len(p,f)>rangeTo(f)+.01)f=order.selected=acquire(order.dest);
 }
 if(!f){
   move(p,order.dest,cfg.speed,dt);
   if(len(p,order.dest)<.1)order=null;
   return;
 }
 turn(p,f);
 if(len(p,f)>rangeTo(f)+.01)move(p,f,cfg.speed,dt,rangeTo(f));
 else if(elapsed+1e-8>=p.ready)p.wind={target:f,start:elapsed,end:elapsed+cfg.wind/100/cfg.as};
}
function hurt(){
 stats.taken++;flash=elapsed+.22;player.hit=elapsed+.13;effect(player,'text','#ffab92','Hit');
}
function enemies(dt){
 const lv=levels[level];
 for(const [i,f] of foes.entries()){
   f.walking=false;
   if(f.dead){
     if(elapsed>=f.dead){
       const dir=player.x>0?-1:1;
       Object.assign(f,unit(...Object.values(inLane(player.x+dir*(760+i*180),player.y-dir*430+(i?365:-120))),f.role,-dir));
       effect(f,'burst','#ffb277')
     }
     continue;
   }
   turn(f,player);
   if(f.melee){
     if(elapsed>=f.melee){
       if(len(f,player)<213)hurt();else stats.dodges++;
       effect(f,'ring','#ff8c63');f.melee=0;f.ready=elapsed+1.05
     }
   }else if(f.role==='guard'){
     if(f.ready-elapsed>.75)continue;
     if(len(f,player)<158&&elapsed>=f.ready)f.melee=elapsed+.34;
     else move(f,player,len(f,player)>1120?Math.max(440,cfg.speed+65):lv.speed-(i?23:0),dt,120);
   }else if(!telegraphs.some(t=>t.source===f)){
     const d=len(f,player);
     if(d>1040)move(f,player,d>1240?Math.max(490,cfg.speed+100):325,dt,1000);
     else if(d<430)move(f,inLane(f.x+(f.x-player.x),f.y+(f.y-player.y)),155,dt);
     else if(i===1&&len(f,foes[0])<280)move(f,inLane(f.x+240,f.y+360),170,dt);
   }
 }
 const [a,b]=foes;
 if(!a.dead&&!b.dead&&len(a,b)<135&&!b.melee&&!telegraphs.some(t=>t.source===b)){
   const d=len(a,b)||1;Object.assign(b,inLane(a.x+135*(b.x-a.x)/d,a.y+135*(b.y-a.y)/d))
 }
 if(mode==='Kiting'||elapsed<nextCast)return;
 const casters=foes.filter(f=>f.role==='mage'&&!f.dead&&len(f,player)<1470);
 if(!casters.length)return;
 const f=casters[castId%casters.length],area=castId%4===2;
 const lead=castId%3===1&&order&&player.walking?Math.min(.95,130/(len(player,order.dest)||1)):0;
 const target={x:player.x+lead*((order?.dest.x||0)-player.x),y:player.y+lead*((order?.dest.y||0)-player.y)};
 const angle=Math.atan2(target.y-f.y,target.x-f.x);
 const duration=area?lv.cast+.5:lv.cast;
 telegraphs.push({...point(f),target,source:f,angle,area,duration,end:elapsed+duration});
 nextCast=elapsed+lv.rate;castId++;
}
function projectiles(dt){
 for(let i=telegraphs.length-1;i>=0;i--){
   const t=telegraphs[i];
   if(t.source.dead){telegraphs.splice(i,1);continue}
   if(elapsed<t.end)continue;
   if(t.area){
     if(len(t.target,player)<208)hurt();else stats.dodges++;
     effect(t.target,'blast','#ff8154');
   }else bolts.push({...point(t),kind:'fire',dx:Math.cos(t.angle),dy:Math.sin(t.angle),speed:cfg.missile,travel:0});
   telegraphs.splice(i,1)
 }
 for(let i=bolts.length-1;i>=0;i--){
   const b=bolts[i],s=b.speed*dt;
   if(b.target){
     const f=b.target,d=len(f,b);
     if(f.dead){bolts.splice(i,1);continue}
     b.dx=(f.x-b.x)/(d||1);b.dy=(f.y-b.y)/(d||1);
     if(d<s+f.r){
       f.hit=elapsed+.12;f.hp--;stats.hits++;effect(f,'burst','#ffec98','',.26);
       if(f.hp<=0){stats.clears++;f.dead=elapsed+1.45;f.melee=0;effect(f,'ring','#ffce79');effect(f,'text','#fff0ad','+1',.7)}
       bolts.splice(i,1);continue;
     }
   }
   b.x+=s*b.dx;b.y+=s*b.dy;
   if(!b.target){
     b.travel+=s;
     if(len(player,b)<player.r+43){hurt();bolts.splice(i,1)}
     else if(b.travel>2350){stats.dodges++;bolts.splice(i,1)}
   }
 }
}
function tick(dt){
 elapsed+=dt;act(dt);enemies(dt);projectiles(dt);
 if(marker&&elapsed-marker.t>.42)marker=null;
 for(let i=fx.length-1;i>=0;i--)if(elapsed-fx[i].t>fx[i].duration)fx.splice(i,1)
}
