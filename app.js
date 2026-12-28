'use strict';
const panel=$('panel');
let modal='',returnTo='',rightHeld=false,holdTime=0,previous=performance.now(),bank=0;
function save(){try{localStorage.kitefall4=JSON.stringify(cfg)}catch{}}
function write(id,v){const el=$(id);if(el.textContent!==String(v))el.textContent=v}
function updateCamera(){write('lock',cfg.locked?'Locked':'Free');$('camera').title=cfg.locked?'Unlock camera (Y)':'Lock camera (Y)';scaleView();save()}
function lockCamera(){cfg.locked=!cfg.locked;updateCamera()}
function refresh(){
 mode=$('drill').value;level=$('diff').selectedIndex;
 write('drillName',mode);write('diffName',$('diff').value);
 reset();cam={x:0,y:0};phase='ready';$('setup').hidden=false;$('live').hidden=true;
}
function start(){
 panel.close();modal='';returnTo='';refresh();phase='run';$('setup').hidden=true;$('live').hidden=false;
 if(cfg.locked)cam=point(player);
 bank=0;previous=performance.now();document.activeElement?.blur()
}
function hud(){
 const left=Math.max(0,Math.ceil(cfg.duration-elapsed));
 write('clockText',String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0'));
 write('dodged',stats.dodges);write('hits',stats.hits);
 if(phase==='ready')return;
 write('damage',stats.taken);write('stats',cfg.speed+' MS  ·  '+cfg.as.toFixed(2)+' AS');
 const wind=player.wind,cd=Math.max(0,player.ready-elapsed);
 write('state',aiming?'Select target':wind?'Windup':cd?'Recovering':'Attack ready');
 $('progress').style.width=100*clamp(wind?(elapsed-wind.start)/(wind.end-wind.start):1-cd*cfg.as,0,1)+'%';
 $('progress').style.background=wind?'#ffcd61':'#77ebdf';
}
const settingFields=[
 ['speed','Movement speed',280,550,5],['as','Attacks per second',.5,2.5,.05],['range','Attack range',350,750,25],
 ['wind','Windup (%)',10,40,1],['missile','Skillshot speed',900,2200,50],['duration','Drill length (s)',30,180,15],
 ['pan','Camera pan speed',500,3000,100],['cursor','Attack move on cursor'],['quick','Quick attack move on A'],['always','Always show attack range'],['locked','Lock camera']
];
function fields(){
 $('fields').replaceChildren();
 for(const [key,name,min,max,step] of settingFields){
   const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output'),group=document.createElement('span');
   label.textContent=name;input.setAttribute('aria-label',name);
   if(min){Object.assign(input,{type:'range',min,max,step,value:cfg[key]});out.textContent=cfg[key];group.append(input,out)}
   else{input.type='checkbox';input.checked=cfg[key];group.append(input)}
   input.oninput=()=>{
     cfg[key]=min?+input.value:input.checked;out.textContent=min?cfg[key]:'';
     updateCamera();updateKeys();
   };
   label.append(group);$('fields').append(label)
 }
}
function updateKeys(){
 document.querySelector('.keys span:nth-child(2)').innerHTML='<kbd>A</kbd> '+(cfg.quick?'':' + Click&nbsp; ')+'Attack move';
 const row=$('guide').querySelectorAll('p')[1];
 row.innerHTML=cfg.quick?'Quick attack move <b>A</b>':'Show range, then attack move <b>A + Left click</b>';
}
function show(id){
 returnTo=modal==='paused'&&id!=='paused'?'paused':'';
 modal=id;rightHeld=space=drag=aiming=false;
 if(phase==='run')phase='pause';
 if(id==='options')fields();
 if(id==='paused')write('summary',mode+'  ·  '+$('diff').value+'  ·  '+$('clockText').textContent+' remaining');
 if(id==='results'){
   const report=[['Dodged',stats.dodges],['Hits taken',stats.taken],['Arrows landed',stats.hits],['Targets cleared',stats.clears],['Attacks cancelled',stats.cancels],['Moved during recovery',stats.steps+' / '+stats.fired]];
   $('report').innerHTML=report.map(([label,val])=>'<p>'+label+'<b>'+val+'</b></p>').join('')
 }
 for(const s of panel.querySelectorAll('section'))s.hidden=s.id!==id;
 write('heading',({guide:'Controls',options:'Settings',paused:'Drill paused',results:'Drill complete'})[id]);
 if(!panel.open)panel.showModal()
}
function closePanel(){
 if(returnTo){show(returnTo);return}
 panel.close();modal='';
 if(phase==='pause'){phase='run';previous=performance.now()}
 else if(phase==='done')refresh();
 document.activeElement?.blur()
}
function leave(){panel.close();modal='';returnTo='';refresh()}
function pause(){if(phase==='run')show('paused')}
function fullscreen(){
 const action=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.();
 const fail=()=>{write('notice','Fullscreen unavailable in this window');setTimeout(()=>write('notice',''),2500)};
 if(!action)fail();else action.catch(fail)
}
for(const button of document.querySelectorAll('[data-show]'))button.onclick=()=>show(button.dataset.show);
$('defaults').onclick=()=>{cfg={...defaults};updateCamera();fields();updateKeys()};
$('camera').onclick=lockCamera;$('fullscreen').onclick=fullscreen;
$('start').onclick=$('restartBtn').onclick=$('retry').onclick=$('again').onclick=start;
$('pauseBtn').onclick=pause;$('exit').onclick=$('change').onclick=leave;
$('resume').onclick=$('closeBtn').onclick=closePanel;
panel.oncancel=e=>{e.preventDefault();closePanel()};
panel.onclick=e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.x||e.clientY<r.y||e.clientX>r.right||e.clientY>r.bottom)closePanel()}};
$('drill').onchange=$('diff').onchange=e=>{refresh();e.target.blur()};
function attackMove(){
 const f=pick(cursor);
 command('am',world(cursor),f);
}
function mouse(e){cursor={x:e.clientX,y:e.clientY}}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
 if(panel.open)return;
 e.preventDefault();mouse(e);
 const touch=e.pointerType==='touch';
 if(e.button===1){if(!cfg.locked)drag=true;return}
 if(phase==='ready'&&(touch||e.button===2||aiming)){
   const savedAim=aiming,p=world(cursor),target=foes.indexOf(pick(cursor));start();
   if(savedAim||e.shiftKey)command('am',p,foes[target]||null);
   else if(target>=0)command('attack',p,foes[target]);else{command('move',p);rightHeld=true;holdTime=.22}
   return
 }
 if(phase!=='run')return;
 if(e.button===0&&aiming){attackMove();return}
 if(e.button!==2&&!touch)return;
 if(aiming){aiming=false;return}
 if(e.shiftKey){attackMove();return}
 const f=pick(cursor);
 if(f)command('attack',world(cursor),f);
 else{command('move',world(cursor));rightHeld=true;holdTime=elapsed+.22}
});
window.addEventListener('pointermove',e=>{
 if(drag&&!cfg.locked){cam.x-=(e.clientX-cursor.x)/z;cam.y-=(e.clientY-cursor.y)/z/Y}
 mouse(e)
});
window.addEventListener('pointerup',e=>{if(e.button===2||e.pointerType==='touch')rightHeld=false;if(e.button===1)drag=false});
window.addEventListener('pointercancel',()=>{rightHeld=drag=false});
document.addEventListener('mouseleave',()=>{cursor={x:-1,y:-1};rightHeld=drag=false});
canvas.addEventListener('wheel',e=>{
 e.preventDefault();cfg.zoom=clamp(cfg.zoom*Math.exp(-Math.sign(e.deltaY)*.08),.86,1.8);scaleView();save()
},{passive:false});
window.addEventListener('keydown',e=>{
 if(panel.open||e.target.tagName==='SELECT'||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
 const key=/^[a-z]$/i.test(e.key)?'Key'+e.key.toUpperCase():e.code;
 if(!['KeyA','KeyS','KeyR','Space','KeyY','KeyF','KeyH','Escape','KeyP','Enter'].includes(key))return;
 e.preventDefault();
 if(key==='KeyA'){
   if(phase==='ready'){const p=world(cursor),i=foes.indexOf(pick(cursor));start();if(cfg.quick){command('am',p,foes[i]||null);return}}
   rightHeld=false;
   if(cfg.quick)attackMove();else aiming=true;
 }
 if(key==='KeyS'){rightHeld=false;command('stop')}
 if(key==='KeyR'||key==='Enter'&&phase==='ready')start();
 if(key==='KeyF')fullscreen();
 if(key==='KeyY')lockCamera();
 if(key==='KeyH')show('guide');
 if(key==='Space')space=true;
 if(key==='Escape'||key==='KeyP'){if(aiming)aiming=false;else pause()}
});
window.addEventListener('keyup',e=>{if(e.code==='Space')space=false});
window.addEventListener('blur',()=>{rightHeld=drag=space=false;pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('resize',resize);
function frame(t){
 const dt=clamp((t-previous)/1000,0,.5);previous=t;now=t/1000;
 if(phase==='run'){
   if(rightHeld&&elapsed>=holdTime&&cursor.x>=0){command('move',world(cursor));holdTime=elapsed+.1}
   bank+=dt;
   while(bank>=1/120){
     tick(1/120);bank-=1/120;
     if(elapsed+1e-8>=cfg.duration){phase='done';show('results');break}
   }
 }
 cameraStep(dt);hover=pick(cursor);
 canvas.classList.toggle('aim',aiming||!!hover);
 render();hud();requestAnimationFrame(frame)
}
resize();refresh();updateCamera();updateKeys();requestAnimationFrame(frame)
