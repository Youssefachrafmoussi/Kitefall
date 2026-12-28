'use strict';
const $=id=>document.getElementById(id),canvas=$('field'),ctx=canvas.getContext('2d',{alpha:false});
const back=new Image(),sheet=new Image();back.src='forest.webp';sheet.src='units.webp';
let W,H,dpr,z,now=0,cam={x:0,y:0},cursor={x:-1,y:-1},space=false,drag=false,hover=null;
const Y=.72,TAU=Math.PI*2;
function resize(){
 W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
 scaleView();
}
function scaleView(){z=Math.max(H/1860,W/4350)*cfg.zoom}
function project(p){return {x:W*.5+(p.x-cam.x)*z,y:H*.5+(p.y-cam.y)*z*Y}}
function world(p){return {x:cam.x+(p.x-W*.5)/z,y:cam.y+(p.y-H*.5)/z/Y}}
function pick(p){
 let choice=null,d=Infinity;
 for(const f of foes)if(!f.dead){
   const q=project(f),v=Math.hypot((q.x-p.x)*1.17,q.y-p.y-80*z);
   if(v<Math.max(14,101*z)&&v<d){choice=f;d=v}
 }
 return choice;
}
function cameraStep(dt){
 if(phase==='ready'){cam={x:0,y:0};return}
 if(phase!=='run')return;
 if(cfg.locked||space){cam=point(player)}
 else if(!drag&&cursor.x>=0&&cursor.y>=0){
   const speed=cfg.pan*dt/cfg.zoom;
   cam.x+=speed*((cursor.x>=W-10)-(cursor.x<10));
   cam.y+=speed*((cursor.y>=H-10)-(cursor.y<10))/Y;
 }
 cam.x=clamp(cam.x,-4500,4500);cam.y=clamp(cam.y,-.59*cam.x-900,-.59*cam.x+900)
}
function ellipse(x,y,rx,ry,col,edge='',w=1){
 if(!Number.isFinite(rx)||!Number.isFinite(ry)||rx<=0||ry<=0)return;
 ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);
 if(col){ctx.fillStyle=col;ctx.fill()}
 if(edge){ctx.strokeStyle=edge;ctx.lineWidth=w;ctx.stroke()}
}
function glow(x,y,r,color){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
}
function line(x,y,a,b,color,w){
 ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
}
// Cache an extended strip once. Keep the playable diagonal intact and blend
// the two ends in lane-relative coordinates, away from the center of the drill.
const tile=document.createElement('canvas'),slope=.59*Y,period=3790;
back.onload=prepareLane;
if(back.complete&&back.naturalWidth)prepareLane();
function prepareLane(){
 const ratio=back.width/4400,tw=Math.round(period*ratio),th=Math.ceil(4810*ratio);
 tile.width=tw;tile.height=th;
 const c=tile.getContext('2d',{alpha:false});
 c.fillStyle='#061419';c.fillRect(0,0,tw,th);
 // A strip of the canopy fills the distant woods past the edges of the road.
 for(let i=0;i<4;i++){
   c.save();c.translate(i*tw/4+(i%2?tw/4:0),0);c.scale(i%2?-1:1,1);
   for(let j=0;j<8;j++){
     c.save();c.translate(0,(j+(j%2))*th/8);c.scale(1,j%2?-1:1);
     c.drawImage(back,65,0,375,227,0,0,tw/4+.5,th/8+.5);c.restore();
   }
   c.restore()
 }
 // Feather overlapping landscape panels in the direction of the lane.
 const patch=document.createElement('canvas');patch.width=back.width;patch.height=back.height;
 const g=patch.getContext('2d');g.drawImage(back,0,0);
 g.globalCompositeOperation='destination-in';
 for(const [w,h,fade] of [[back.width,0,.097],[0,back.height,.11]]){
   const ramp=g.createLinearGradient(0,0,w,h);
   ramp.addColorStop(0,'transparent');ramp.addColorStop(fade,'black');ramp.addColorStop(1-fade,'black');ramp.addColorStop(1,'transparent');
   g.fillStyle=ramp;g.fillRect(0,0,back.width,back.height);
 }
 for(const offset of [tw/2,0]){
   for(let j=-1;j<2;j++){
     c.save();c.translate(j*tw+offset+back.width/2,th/2);c.transform(1,slope,0,1,0,0);
     c.drawImage(patch,-back.width/2,-back.height/2);c.restore();
   }
 }
 const fog=c.createLinearGradient(0,0,0,th);
 fog.addColorStop(0,'#03141afa');fog.addColorStop(.21,'#04131a9e');fog.addColorStop(.35,'transparent');
 fog.addColorStop(.65,'transparent');fog.addColorStop(.79,'#04131a9e');fog.addColorStop(1,'#03141afa');
 c.fillStyle=fog;c.fillRect(0,0,tw,th);
}
function terrain(){
 if(!back.naturalWidth||tile.width===300)return;
 const c=project({x:0,y:0}),w=4400*z,h=w*941/1672;
 const l=c.x-w/2,t=c.y-h/2,step=period*z;
 ctx.save();ctx.translate(c.x,c.y);ctx.transform(1,-slope,0,1,0,0);
 const top=(cam.y*Y+slope*cam.x)*z;
 const half=(H+slope*W)*.5+1;
 const sy=Math.max(0,(top-half)/z+2405),ey=Math.min(4810,(top+half)/z+2405);
 ctx.fillStyle='#061419';ctx.fillRect(-c.x,top-half,W,2*half);
 if(ey>sy)for(let i=-2;i<=2;i++){
   const x=-w/2+i*step;
   if(x+c.x>W||x+c.x+step<0)continue;
   ctx.drawImage(tile,0,sy/4810*tile.height,tile.width,(ey-sy)/4810*tile.height,x,(sy-2405)*z,step+.6,(ey-sy)*z);
 }
 ctx.restore();
 for(let i=0;i<78;i++){
   const repeat=Math.round(cam.x/period);
   const x=l+repeat*step+w*((i*.618)%1)+10*Math.sin(i+now*.65),y=t-repeat*step*slope+h*((i*.73)%1)+9*Math.cos(i+now*.5);
   if(x<0||y<0||x>W||y>H)continue;
   ctx.globalAlpha=.38+.34*Math.sin(i*3+now*1.6);glow(x,y,6,'#ffe888');ellipse(x,y,1.3,1.3,'#fff5b0')
 }
 ctx.globalAlpha=1
}
const atlas=[
 [[0,0,195,204,95],[201,0,419,200,321],[420,0,660,204,539]],
 [[0,205,202,414,98],[205,205,427,414,318],[433,205,660,415,564]],
 [[0,417,179,650,94],[193,421,411,650,311],[414,420,660,651,567]]
];
function unitArt(u){
 const me=u===player,mage=u.role==='mage',p=project(u),s=z,selected=order?.selected===u||hover===u;
 const wind=u.wind||u.melee||telegraphs.some(t=>t.source===u);
 const pose=wind||(me&&elapsed-(u.release??-1)<.095)?2:u.walking&&Math.sin(u.walk*.6)>-.38?1:0;
 const row=me?0:mage?2:1,box=atlas[row][pose],k=sheet.naturalWidth/660;
 const height=me?201:mage?188:196;
 const bob=mage?12+7*Math.sin(now*3):u.walking?Math.abs(Math.sin(u.walk*.6))*9:Math.sin(now*2)*2;
 ctx.save();ctx.translate(p.x,p.y);ctx.scale(s,s);
 ellipse(6,0,96,39,'#00121868');ellipse(0,0,69,27,'#02111870');
 if(me||selected)ellipse(0,0,91,91*Y,me?'#30d8e017':'#df51411f',me?'#7ffff4':'#ffb888',me?3.5:5);
 if(wind)glow(0,-68,158,me?'#49ffedaa':'#ff832ab0');
 if(sheet.naturalWidth){
   const ratio=height/(box[3]-box[1]);
   ctx.save();ctx.scale(u.side*(me?1:-1),1);
   if(u.hit>elapsed)ctx.filter='brightness(1.9)';
   ctx.drawImage(sheet,box[0]*k,box[1]*k,(box[2]-box[0])*k,(box[3]-box[1])*k,(box[0]-box[4])*ratio,-height-bob+8,(box[2]-box[0])*ratio,height);
   ctx.restore()
 }
 ctx.restore();
 const width=Math.max(43,(me?220:179)*s),h=Math.max(7,18*s);
 const x=Math.round(p.x-width/2),y=Math.round(p.y-(height+37)*s-h);
 ctx.fillStyle='#071114';ctx.fillRect(x-2,y-2,width+4,h+4);
 ctx.strokeStyle=me?'#f8e9b5':'#170f11';ctx.lineWidth=1;ctx.strokeRect(x-2.5,y-2.5,width+5,h+5);
 ctx.fillStyle=me?'#68e372':'#ef504c';ctx.fillRect(x,y,width*(me?1:u.hp/6),h);
 ctx.fillStyle='#ffffff55';ctx.fillRect(x,y,width*(me?1:u.hp/6),2);
 const n=me?10:6;for(let i=1;i<n;i++)line(x+width*i/n,y,x+width*i/n,y+h,'#0613179c',1);
 if(me){
   const v=p.x,a=y-12+Math.sin(now*3)*2;
   ctx.beginPath();ctx.moveTo(v-11,a-9);ctx.lineTo(v,a-6);ctx.lineTo(v+11,a-9);ctx.lineTo(v,a+3);ctx.closePath();
   ctx.fillStyle='#ffe486';ctx.fill();ctx.strokeStyle='#49341a';ctx.stroke()
   if(u.wind||u.ready>elapsed){
     const prog=u.wind?(elapsed-u.wind.start)/(u.wind.end-u.wind.start):1-(u.ready-elapsed)*cfg.as;
     ctx.fillStyle='#03101a';ctx.fillRect(x-2,y+h+2,width+4,5);ctx.fillStyle=u.wind?'#ffcd61':'#53e4e6';ctx.fillRect(x,y+h+3,width*prog,3)
   }
 }
}
function ground(){
 const p=project(player);
 if(aiming||cfg.always){
   const r=(cfg.range+player.r)*z;
   ellipse(p.x,p.y,r,r*Y,'#00cec620','#9bfffae6',1.8);
   ellipse(p.x,p.y,r-4,(r-4)*Y,'','#42bdbfa1',1)
 }
 if(marker){
   const a=project(marker),t=(elapsed-marker.t)/.42,c=marker.type==='move'?'#86ff7c':'#ff8752';
   ctx.save();ctx.translate(a.x,a.y);ctx.scale(z,z*Y);ctx.globalAlpha=1-t*t;
   ellipse(0,0,30+t*80,30+t*80,'',c,4);
   for(let j=0;j<4;j++){
     ctx.rotate(Math.PI/2);const d=18+28*(1-t);
     ctx.beginPath();ctx.moveTo(d,0);ctx.lineTo(d+28,-16);ctx.lineTo(d+28,16);ctx.closePath();ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#0c3325';ctx.lineWidth=2;ctx.stroke()
   }
   ctx.restore()
 }
 for(const t of telegraphs){
   // Floating-point subtraction can make the first frame slightly negative.
   const q=project(t.area?t.target:t),a=clamp(1-(t.end-elapsed)/t.duration,0,1);
   ctx.save();ctx.translate(q.x,q.y);ctx.scale(z,z*Y);
   if(t.area){
     ellipse(0,0,165,165,'#a81b1c50','#ff714b',5);ellipse(0,0,165*a,165*a,'#ff583e68','#ffc18f',3)
   }else{
     ctx.rotate(t.angle);const g=ctx.createLinearGradient(0,0,2350,0);
     g.addColorStop(0,'#ec270873');g.addColorStop(.6,'#ff474436');g.addColorStop(1,'#ff4c4100');
     ctx.fillStyle=g;ctx.fillRect(0,-43,2350,86);
     for(const i of [-43,43])line(0,i,2150,i,'#ff9b72bb',3);
     line(0,0,a*1050,0,'#ffd399c9',5)
   }
   ctx.restore()
 }
 for(const f of foes)if(f.melee){const q=project(f);ellipse(q.x,q.y,z*154,z*154*Y,'#ff451e51','#ff9156',2)}
}
function effects(){
 for(const b of bolts){
   const p=project(b),fire=!b.target,w=fire?42:16;
   if(fire)ellipse(p.x,p.y,43*z,43*z*Y,"#36120b60");
   ctx.save();ctx.translate(p.x,p.y-(fire?22:76)*z);ctx.scale(z,z);ctx.rotate(Math.atan2(b.dy*Y,b.dx));
   const g=ctx.createLinearGradient(-230,0,0,0);
   g.addColorStop(0,'transparent');g.addColorStop(.7,fire?'#ff4415':'#28cdfb');g.addColorStop(1,fire?'#ffdd88':'#ddffff');
   ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-230,0);ctx.lineTo(0,-w);ctx.lineTo(0,w);ctx.fill();
   glow(0,0,w*2.7,fire?'#ff4f11':'#40eeff');ellipse(0,0,w*1.2,w,fire?'#ff7220':'#baffff');ellipse(3,0,w*.85,w*.55,'#fffde6');
   ctx.restore()
 }
 for(const e of fx){
   const p=project(e),t=(elapsed-e.t)/e.duration;
   ctx.save();ctx.translate(p.x,p.y);ctx.globalAlpha=1-t*t;
   if(e.kind==='text'){
     ctx.font='bold 16px Arial';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#111';ctx.fillStyle=e.color;
     ctx.strokeText(e.text,0,-260*z-20-35*t);ctx.fillText(e.text,0,-260*z-20-35*t)
   }else{
     ctx.scale(z,z);
     if(e.kind==='burst'){ctx.translate(0,-90);for(let i=0;i<9;i++){ctx.rotate(TAU/9);line(30+t*65,0,62+t*90,0,e.color,6*(1-t))}}
     else{const r=(e.kind==='blast'?165:126)*(.55+.6*t);ellipse(0,0,r,r*Y,'#ff994040',e.color,8*(1-t))}
   }
   ctx.restore()
 }
 if(flash>elapsed){ctx.strokeStyle='rgba(255,73,39,'+(flash-elapsed)*2+')';ctx.lineWidth=28;ctx.strokeRect(0,0,W,H)}
}
function render(){
 ctx.setTransform(dpr,0,0,dpr,0,0);
 terrain();ground();
 [player,...foes].filter(u=>!u.dead).sort((a,b)=>a.y-b.y).forEach(unitArt);
 effects()
}
