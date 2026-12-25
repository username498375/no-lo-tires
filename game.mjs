import {body,rectangle,trapezoid,bounds,step} from './physics.mjs';
import {StackCamera} from './camera.mjs';
import {readBest,updateBest} from './records.mjs';
const $=id=>document.getElementById(id);
const canvas=$('canvas'), ctx=canvas.getContext('2d');
const W=420, TABLE_Y=460, TABLE_W=202, TABLE_H=22, FLOOR=580, DROP_HEIGHT=180;
const camera=new StackCamera({worldWidth:W,tableY:TABLE_Y,floorY:FLOOR,dropHeight:DROP_HEIGHT,maxObjectHeight:115});
const storage=(()=>{try{return window.localStorage;}catch{return null;}})();
let mode='solo',best=readBest(storage),recordAtStart=best;
const defs=[
  {kind:'book',name:'Libro',w:102,h:25,color:'#fd705e',mass:1.1},
  {kind:'box',name:'Caja de cereales',w:55,h:77,color:'#ffce45',mass:.65},
  {kind:'tissue',name:'Caja de pañuelos',w:92,h:34,color:'#62d4bb',mass:.5},
  {kind:'soap',name:'Pastilla de jabón',w:66,h:32,color:'#f6a1cb',mass:.65},
  {kind:'cup',name:'Taza',w:59,h:60,color:'#ffc95c',mass:.8,shape:(w,h)=>trapezoid(w,w*.77,h)},
  {kind:'pot',name:'Maceta',w:62,h:51,color:'#ff9464',mass:1.15,shape:(w,h)=>trapezoid(w,w*.65,h)},
  {kind:'clock',name:'Despertador',w:66,h:57,color:'#85b9fa',mass:.85,shape:(w,h)=>[{x:-w*.5,y:0},{x:-w*.37,y:-h*.37},{x:0,y:-h*.5},{x:w*.37,y:-h*.37},{x:w*.5,y:0},{x:w*.34,y:h*.5},{x:-w*.34,y:h*.5}]},
  {kind:'remote',name:'Mando a distancia',w:83,h:25,color:'#8685b7',mass:.6},
  {kind:'jar',name:'Bote de galletas',w:53,h:54,color:'#eea461',mass:1},
  {kind:'plate',name:'Plato',w:112,h:15,color:'#b0e9fa',mass:.8,shape:(w,h)=>trapezoid(w,w*.7,h)},
  {kind:'cushion',name:'Cojín',w:78,h:49,color:'#a7d96c',mass:.5,shape:(w,h)=>[{x:-w*.37,y:-h*.5},{x:w*.37,y:-h*.5},{x:w*.5,y:-h*.27},{x:w*.5,y:h*.27},{x:w*.37,y:h*.5},{x:-w*.37,y:h*.5},{x:-w*.5,y:h*.27},{x:-w*.5,y:-h*.27}]},
  {kind:'radio',name:'Radio',w:85,h:47,color:'#ffd27f',mass:1},
  {kind:'milk',name:'Cartón de leche',w:48,h:78,color:'#82cffa',mass:.85,shape:(w,h)=>[{x:-w*.25,y:-h*.5},{x:w*.25,y:-h*.5},{x:w*.5,y:-h*.24},{x:w*.5,y:h*.5},{x:-w*.5,y:h*.5},{x:-w*.5,y:-h*.24}]},
  {kind:'shoe',name:'Zapatilla',w:95,h:35,color:'#b8a0f4',mass:.7,shape:(w,h)=>[{x:-w*.5,y:-h*.1},{x:-w*.25,y:-h*.5},{x:w*.16,y:-h*.37},{x:w*.5,y:0},{x:w*.5,y:h*.5},{x:-w*.5,y:h*.5}]}
];
const ground=body({x:W/2,y:FLOOR+18,w:W+1600,h:36,fixed:true,kind:'floor'});
const table=()=>body({x:W/2,y:TABLE_Y+TABLE_H/2,w:TABLE_W,h:TABLE_H,fixed:true,kind:'table'});
const make=(d,x,y,angle=0)=>Object.assign(body({x,y,w:d.w,h:d.h,mass:d.mass,angle,kind:d.kind,vertices:d.shape?d.shape(d.w,d.h):rectangle(d.w,d.h)}),{def:d});
let bodies,ghost,bag=[],player=0,startPlayer=0,lastDrop=0,scores=[0,0],phase='aim',settled=0,elapsed=0,lossTime=0,lost=false,rounds=0,placed=0,acc=0,last=0;
let cw=1,ch=1,dpr=1,view={scale:1,offsetX:0,offsetY:0};
let direction=1,poseSample=[],sampleAt=0,impact=null,manualAim=false,drag=null;
function nextDef(){if(!bag.length){bag=[...defs];for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}}return bag.pop();}
function topOfPile(){return Math.min(TABLE_Y,...bodies.slice(1).map(b=>bounds(b).minY));}
function makeGhost(){
  camera.aim();manualAim=false;drag=null;const d=nextDef();direction=placed%2===0?1:-1;ghost=make(d,direction===1?52:W-52,0);
  placeGhostY();$('objectName').textContent=d.name;
}
function placeGhostY(){if(!ghost)return;const by=bounds(ghost);ghost.y+=topOfPile()-DROP_HEIGHT-by.maxY;}
function resetRound(next=false){
  if(mode==='duo'&&next){rounds++;startPlayer=1-startPlayer;}
  if(mode==='duo'&&!next&&rounds===0&&placed===0)startPlayer=0;
  bodies=[table()];player=mode==='duo'?startPlayer:0;lastDrop=player;
  phase='aim';settled=elapsed=lossTime=placed=0;lost=false;impact=null;recordAtStart=best;
  camera.reset();view=camera.view;makeGhost();$('result').hidden=true;syncUI();
}
function setMode(next){
  if(next===mode)return;
  if(phase!=='over'&&(placed>0||phase!=='aim')&&!confirm('¿Cambiar de modalidad y empezar una nueva partida?'))return;
  mode=next;
  // Duel victories are retained in the session; individual scores are independent.
  resetRound(false);
}
function canAim(){return phase==='aim'&&!camera.following;}
function syncUI(){
  const solo=mode==='solo';
  $('mode1').setAttribute('aria-pressed',String(solo));
  $('mode2').setAttribute('aria-pressed',String(!solo));
  $('soloScore').hidden=!solo;$('duoScore').hidden=solo;
  $('objectCount').hidden=solo;
  $('soloPoints').textContent=placed;
  $('soloBest').textContent=best;
  $('p1').classList.toggle('active',player===0&&phase!=='over');
  $('p2').classList.toggle('active',player===1&&phase!=='over');
  $('s1').textContent=scores[0]+(scores[0]===1?' victoria':' victorias');
  $('s2').textContent=scores[1]+(scores[1]===1?' victoria':' victorias');
  document.documentElement.style.setProperty('--accent',solo?'#946fd3':player?'#ca713d':'#477db2');
  const watching=camera.following&&phase!=='fall'&&phase!=='over';
  $('status').textContent=watching?'Siguiendo la caída…':phase==='aim'?(solo?'Tu turno':'Turno del jugador '+(player+1)):phase==='settling'?'Mantén el equilibrio…':phase==='fall'?'¡Al suelo!':solo?'Fin de la partida':'Fin de la ronda';
  $('count').textContent=placed;
  const can=canAim();$('drop').disabled=$('rotateL').disabled=$('rotateR').disabled=!can;
  $('objectName').hidden=!can;
  $('hint').textContent=can?'Arrastra para mover · gira y suelta':watching?'Siguiendo los objetos…':phase==='settling'?'Esperando a que la torre se estabilice…':phase==='fall'?'¡Cuidado!':'';
}
function drop(){
  if(!canAim()||!ghost)return;
  placeGhostY();camera.beginDrop(bounds(ghost).minY);view=camera.view;
  const b=ghost;ghost=null;drag=null;bodies.push(b);lastDrop=player;phase='settling';elapsed=settled=0;
  poseSample=bodies.slice(1).map(o=>({x:o.x,y:o.y,angle:o.angle}));sampleAt=0;syncUI();
}
function rotate(delta){
  if(!canAim()||!ghost)return;
  ghost.angle=(ghost.angle+delta+Math.PI*2)%(Math.PI*2);
  placeGhostY();clampGhostX();
}
function lose(fallen){
  if(lost)return;lost=true;phase='fall';lossTime=0;ghost=null;impact={x:Math.max(20,Math.min(W-20,fallen.x)),y:FLOOR};fallen.broken=['cup','pot','plate','jar'].includes(fallen.kind);syncUI();
  if(navigator.vibrate)navigator.vibrate([80,50,100]);
}
function finish(){
  phase='over';
  const solo=mode==='solo';
  if(solo){
    const newRecord=placed>recordAtStart;
    $('resultIcon').textContent=newRecord?'🏆':'⭐';
    $('resultKicker').textContent='RETO INDIVIDUAL';
    $('winner').textContent=newRecord?'¡Nuevo récord!':'¡Fin de la partida!';
    $('resultText').textContent=placed+(placed===1?' punto':' puntos')+' · Récord personal: '+best;
    $('again').textContent='Volver a jugar';
  }else{
    const winner=1-lastDrop;scores[winner]++;
    $('resultIcon').textContent='🏆';
    $('resultKicker').textContent='FIN DE LA RONDA';
    $('winner').textContent='¡Gana el jugador '+(winner+1)+'!';
    $('resultText').textContent='Al jugador '+(lastDrop+1)+' se le cayó un objeto al suelo. '+placed+(placed===1?' objeto apilado.':' objetos apilados.');
    $('again').textContent='Otra ronda';
  }
  $('result').hidden=false;syncUI();
}
function tick(dt){
  if(phase==='over')return;
  step([ground,...bodies],dt);
  const items=bodies.slice(1);
  // Landing, tipping and sliding onto the tabletop never end a round.
  // Only an actual contact with the floor is a loss.
  const fallen=!lost?items.find(b=>bounds(b).maxY>=FLOOR-1&&b.y>TABLE_Y+TABLE_H):null;
  if(fallen)lose(fallen);
  if(phase==='fall'){lossTime+=dt;if(lossTime>1.05&&(camera.endSettled||lossTime>2))finish();return;}
  if(phase==='settling'){
    elapsed+=dt;
    const stable=items.every(b=>Math.abs(b.vx)<13&&Math.abs(b.vy)<16&&Math.abs(b.omega)<.17);
    if(elapsed>.38&&stable)settled+=dt;else settled=0;
    let quiet=false;
    if(elapsed-sampleAt>=.65){
      quiet=elapsed>1.1&&items.every((b,i)=>Math.hypot(b.x-poseSample[i].x,b.y-poseSample[i].y)<2.8&&Math.abs(b.angle-poseSample[i].angle)<.075&&Math.hypot(b.vx,b.vy)<38&&Math.abs(b.omega)<.65);
      poseSample=items.map(o=>({x:o.x,y:o.y,angle:o.angle}));sampleAt=elapsed;
    }
    if(settled>.75||quiet){
      placed++;
      if(mode==='solo')best=updateBest(storage,best,placed);
      else player=1-player;
      phase='aim';makeGhost();syncUI();
    }
  }else if(phase==='aim'){
    placeGhostY();
    if(manualAim||drag||camera.following)return;
    const speed=Math.min(145,105+placed*2.7),g=bounds(ghost);
    const half=(g.maxX-g.minX)/2,lo=Math.max(42,half+8),hi=W-lo;
    ghost.x+=direction*speed*dt;
    if(ghost.x>=hi){ghost.x=hi;direction=-1;}
    else if(ghost.x<=lo){ghost.x=lo;direction=1;}
  }
}
function resize(){
  const br=canvas.getBoundingClientRect();cw=Math.max(1,br.width);ch=Math.max(1,br.height);
  dpr=Math.min(devicePixelRatio||1,2.5);canvas.width=Math.round(cw*dpr);canvas.height=Math.round(ch*dpr);
  camera.resize(cw,ch);view=camera.view;
}
new ResizeObserver(resize).observe(canvas);resize();

function updateView(dt){
  const wasFollowing=camera.following;
  const items=bodies.slice(1).map(b=>{const box=bounds(b);return {id:b,top:box.minY,bottom:box.maxY,vx:b.vx,vy:b.vy,omega:b.omega};});
  view=camera.update({phase,pileTop:topOfPile(),items,dt});
  if(wasFollowing!==camera.following)syncUI();
}
function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
function fillRound(x,y,w,h,r,fill,stroke=null,width=1.5){rr(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
function path(vertices){ctx.beginPath();vertices.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();}
function line(x1,y1,x2,y2,color,width=1.5){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
function circle(x,y,r,fill,stroke=null,width=1.5){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
function txt(text,x,y,size,color,weight=800){ctx.font=weight+' '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,x,y);}
const outline='#53456d',dark='#4f476b',ivory='#fff4d8';
function roundedPoly(vs,r=5){
  const n=vs.length;ctx.beginPath();
  for(let i=0;i<n;i++){
    const a=vs[(i+n-1)%n],b=vs[i],c=vs[(i+1)%n];
    const l1=Math.hypot(a.x-b.x,a.y-b.y),l2=Math.hypot(c.x-b.x,c.y-b.y),d=Math.min(r,l1*.29,l2*.29);
    const p={x:b.x+(a.x-b.x)*d/l1,y:b.y+(a.y-b.y)*d/l1},q={x:b.x+(c.x-b.x)*d/l2,y:b.y+(c.y-b.y)*d/l2};
    if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
    ctx.quadraticCurveTo(b.x,b.y,q.x,q.y);
  }
  ctx.closePath();
}
function face(x,y,scale=1){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  circle(-7,0,3.8,'#3f3458');circle(7,0,3.8,'#3f3458');circle(-8.1,-1.2,1.3,'#fff');circle(5.9,-1.2,1.3,'#fff');
  ctx.fillStyle='#ff91a1';ctx.beginPath();ctx.ellipse(-12,5,3.5,2.1,0,0,Math.PI*2);ctx.ellipse(12,5,3.5,2.1,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#4b365f';ctx.lineWidth=1.6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-3,4);ctx.quadraticCurveTo(0,8,3,4);ctx.stroke();ctx.restore();
}

function drawObject(b,aim=false){
  const d=b.def,w=b.w,h=b.h,x=-w/2,y=-h/2;
  ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);
  if(aim){ctx.shadowColor='#35574833';ctx.shadowBlur=6;ctx.shadowOffsetY=3;}
  roundedPoly(b.vertices,6);ctx.fillStyle=d.color;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2.2;ctx.lineJoin='round';ctx.stroke();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.save();roundedPoly(b.vertices,6);ctx.clip();
  const grad=ctx.createLinearGradient(x,y,x+w,y+h);grad.addColorStop(0,'#ffffff25');grad.addColorStop(.7,'#ffffff00');grad.addColorStop(1,'#213d3523');ctx.fillStyle=grad;ctx.fillRect(x,y,w,h);
  switch(d.kind){
    case 'book':
      fillRound(x+4,y+4,w-8,h-8,2,'#efe5c6');for(let i=0;i<4;i++)line(x+8,y+7+i*3,x+w-8,y+7+i*3,'#b8ab90',.7);
      ctx.fillStyle=d.color;ctx.fillRect(x,y,w,4);ctx.fillRect(x,y+h-4,w,4);ctx.fillRect(x,y,7,h);line(x+7,y+3,x+7,y+h-3,'#7b443f',1.8);face(10,0,.78);break;
    case 'box':
      fillRound(x+3,y+4,w-6,13,2,'#fadf88');txt('CRUJIS',0,y+11,8,'#794842',900);circle(0,7,17,'#f8e8a7','#b87945');circle(-7,8,4,'#c78c42');circle(5,2,4,'#c78c42');circle(3,14,4,'#c78c42');face(0,10,.72);line(x+2,y+h-8,x+w-3,y+h-8,'#b46c37',2);break;
    case 'tissue':
      fillRound(x+3,y+3,w-6,11,3,'#bed9cd');fillRound(-19,y+4,38,5,3,'#46766f');for(let i=0;i<3;i++)circle(x+13+i*33,9,3.8,'#e7f2e3');face(0,4,.85);break;
    case 'soap':
      fillRound(x+5,y+5,w-10,h-10,9,'#ecc6d3','#bb829d',1);face(0,0,.95);break;
    case 'cup':
      fillRound(x+1,y+1,w-2,7,3,'#f6d590');line(-w*.39,y+8,w*.39,y+8,'#956b38');circle(0,6,16,'#ffeaa1');face(0,7,1.08);break;
    case 'pot':
      ctx.fillStyle='#a96347';ctx.fillRect(x,y,w,10);line(x+1,y+11,w/2-1,y+11,'#854b37',1.8);face(0,4,1);break;
    case 'clock':
      circle(0,0,23,'#f2ebd8',dark,2);for(let i=0;i<12;i++){const a=i*Math.PI/6;line(Math.sin(a)*18,-Math.cos(a)*18,Math.sin(a)*20,-Math.cos(a)*20,dark,1);}
      line(0,0,0,-13,dark,2);line(0,0,10,4,dark,2);circle(0,0,2.4,'#bf644a');face(0,10,.65);break;
    case 'remote':
      fillRound(x+4,y+4,w-8,h-8,4,'#68797e');circle(x+12,0,5,'#c66d58');circle(x+27,0,4,'#ffe77b');for(let i=0;i<4;i++){fillRound(x+38+i*9,-4,6,8,2,['#ff93b9','#91d8eb','#f5e39e','#b9e8a7'][i]);}break;
    case 'jar':
      ctx.fillStyle='#ddc192';ctx.fillRect(x,y,w,10);for(let i=0;i<5;i++)line(x+5+i*10,y+2,x+5+i*10,y+8,'#aa8a5e',1);
      fillRound(x+5,y+15,w-10,26,4,'#ead3b0');circle(-8,1,6,'#ad7747');circle(7,7,6,'#ad7747');face(0,8,.78);for(const [a,b] of [[-10,-1],[-5,4],[4,6],[9,9]])circle(a,b,1.3,'#715446');break;
    case 'plate':
      ctx.fillStyle='#f0f3e8';ctx.fillRect(x,y,w,h*.4);line(x+4,y+4,w/2-4,y+4,'#97b9b6',1.8);line(x+15,y+h-2,w/2-15,y+h-2,'#7e9f9e',1.3);for(let i=-2;i<=2;i++)circle(i*12,1,1.9,'#73b5e3');break;
    case 'cushion':
      ctx.strokeStyle='#e2e6c6';ctx.setLineDash([3,3]);rr(x+6,y+5,w-12,h-10,10);ctx.stroke();ctx.setLineDash([]);for(const [a,b] of [[-17,-8],[17,-8],[-17,8],[17,8],[0,0]]){line(a-3,b,a+3,b,'#dbe6ca',1.5);line(a,b-3,a,b+3,'#dbe6ca',1.5);}face(0,1,1.12);break;
    case 'radio':
      fillRound(x+5,y+5,w*.47,h-10,5,'#8e775d',dark);for(let i=0;i<5;i++)line(x+10,y+11+i*6,x+35,y+11+i*6,'#dbc9a7',1.4);fillRound(2,y+7,w/2-8,10,2,'#92a7a0');circle(14,8,6,'#f0e2bd',dark);circle(28,8,4,'#f0e2bd',dark);face(-15,4,.65);break;
    case 'milk':
      ctx.fillStyle='#e8f1e9';ctx.fillRect(x,y+h*.32,w,h*.38);txt('LECHE',0,-2,8,'#466b7d',900);face(0,17,.8);break;
    case 'shoe':
      ctx.fillStyle='#eee6d4';ctx.fillRect(x,y+h-8,w,9);line(x,y+h-8,w/2,y+h-8,'#665d7a',1.3);for(let i=0;i<4;i++)line(-18+i*9,-7+i*.5,-12+i*9,-12+i*.5,'#f1e8e4',2.4);line(x+4,1,-17,2,'#76699e',2);face(27,2,.63);break;
  }
  if(b.broken){
    ctx.strokeStyle='#694564';ctx.lineWidth=2;ctx.lineJoin='round';ctx.beginPath();
    ctx.moveTo(-w*.1,-h*.5);ctx.lineTo(w*.07,-h*.16);ctx.lineTo(-w*.08,h*.08);ctx.lineTo(w*.13,h*.5);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-w*.08,h*.08);ctx.lineTo(-w*.32,h*.27);ctx.stroke();
  }
  ctx.restore();
  ctx.save();ctx.globalAlpha=.6;line(x+8,y+5,x+Math.min(w-8,20),y+5,'#fff8e6',2.2);ctx.restore();
  ctx.restore();
}
function renderRoom(){
  const sky=ctx.createLinearGradient(0,0,0,ch);sky.addColorStop(0,'#fef4d4');sky.addColorStop(.67,'#ffecdb');sky.addColorStop(1,'#f4d8cd');ctx.fillStyle=sky;ctx.fillRect(0,0,cw,ch);
  const horizon=view.offsetY+view.scale*FLOOR;
  if(horizon<ch){ctx.fillStyle='#efd3ac';ctx.fillRect(0,Math.max(0,horizon),cw,ch);line(0,horizon,cw,horizon,'#d8b27b',2);}
  // A quiet domestic setting, painted behind the play area.
  // The decoration is anchored to the room, not the camera.
  const windowSize=100*view.scale,wx=view.offsetX+W*.72*view.scale,wy=view.offsetY+210*view.scale;
  ctx.save();ctx.globalAlpha=.78;
  if(wy<ch&&wy+windowSize*1.1>0&&windowSize>20){
    const inset=6*view.scale;
    fillRound(wx,wy,windowSize,windowSize*1.1,10*view.scale,'#fffaf3','#d6ae9b',3*view.scale);
    fillRound(wx+inset,wy+inset,windowSize-2*inset,windowSize*1.1-2*inset,6*view.scale,'#bce7fe');
    ctx.fillStyle='#c9e6aa';ctx.beginPath();ctx.moveTo(wx+inset,wy+windowSize*.82);ctx.lineTo(wx+windowSize*.5,wy+windowSize*.42);ctx.lineTo(wx+windowSize-inset,wy+windowSize*.73);ctx.lineTo(wx+windowSize-inset,wy+windowSize*1.1-inset);ctx.lineTo(wx+inset,wy+windowSize*1.1-inset);ctx.fill();
    line(wx+windowSize/2,wy+inset,wx+windowSize/2,wy+windowSize*1.1-inset,'#fffaf1',4*view.scale);
    line(wx+inset,wy+windowSize*.55,wx+windowSize-inset,wy+windowSize*.55,'#fffaf1',4*view.scale);
  }
  const px=view.offsetX+W*.085*view.scale,py=view.offsetY+246*view.scale,r=15*view.scale;
  if(py+r>0&&py-r<ch){circle(px,py,r,'#fff5d4','#d2a88f',2*view.scale);line(px,py,px,py-r*.65,'#a98b8d',1.6*view.scale);line(px,py,px+r*.45,py+r*.25,'#a98b8d',1.6*view.scale);}
  ctx.restore();
}
function renderTable(){
  const x=W/2-TABLE_W/2,y=TABLE_Y;
  ctx.save();
  ctx.fillStyle='#ad77552c';ctx.beginPath();ctx.ellipse(W/2,FLOOR-1,TABLE_W*.73,9,0,0,Math.PI*2);ctx.fill();
  fillRound(x+14,y+TABLE_H-2,17,FLOOR-y-TABLE_H+2,3,'#f0a75d','#b5775b',2);
  fillRound(x+TABLE_W-31,y+TABLE_H-2,17,FLOOR-y-TABLE_H+2,3,'#f0a75d','#b5775b',2);
  fillRound(x+10,y+TABLE_H, TABLE_W-20,14,2,'#eba05b','#b5775b',1.5);
  fillRound(x,y,TABLE_W,TABLE_H,4,'#f3ae63','#a77459',2);
  fillRound(x+3,y+2,TABLE_W-6,6,2,'#ffe0a2');
  line(x+6,y+14,x+TABLE_W-6,y+14,'#c48756',1.4);
  ctx.restore();
}
function renderImpact(){
  if(phase!=='fall'||!impact)return;
  ctx.save();ctx.translate(impact.x,impact.y-27);const t=Math.min(1,lossTime/1.05);ctx.globalAlpha=Math.max(0,1-t*.7);
  for(let i=0;i<8;i++){const a=i*Math.PI/4+0.12,r=22+25*t;circle(Math.cos(a)*r,Math.sin(a)*r*.55,3.8*(1-t*.4),i%2?'#ffbd50':'#f18bb1');}
  txt('¡PUM!',0,-10-10*t,19,'#9b5b95',1000);ctx.restore();
}
function render(dt){
  updateView(dt);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);renderRoom();
  ctx.save();ctx.translate(view.offsetX,view.offsetY);ctx.scale(view.scale,view.scale);
  if(view.offsetY+TABLE_Y*view.scale<ch&&view.offsetY+FLOOR*view.scale>0)renderTable();
  for(const b of bodies.slice(1)){const box=bounds(b);if(view.offsetY+box.maxY*view.scale>=-10&&view.offsetY+box.minY*view.scale<=ch+10)drawObject(b);}
  renderImpact();
  if(canAim()&&ghost){
    const gb=bounds(ghost);
    ctx.save();ctx.strokeStyle='#986fba6d';ctx.lineWidth=1.8;ctx.setLineDash([4,7]);ctx.beginPath();ctx.moveTo(ghost.x,gb.maxY+6);ctx.lineTo(ghost.x,Math.min(TABLE_Y,topOfPile()+6));ctx.stroke();ctx.restore();
    // Two small motion marks communicate the object's automatic movement.
    if(!manualAim&&!drag){ctx.save();ctx.globalAlpha=.7;const edge=direction>0?gb.minX:gb.maxX;
    line(edge-direction*8,ghost.y-6,edge-direction*20,ghost.y-6,'#a17dc6',2.2);
    line(edge-direction*8,ghost.y+3,edge-direction*15,ghost.y+3,'#a17dc6',2.2);ctx.restore();}
    drawObject(ghost,true);
  }
  ctx.restore();
}
function loop(t){const frame=Math.min(.06,(t-(last||t))/1000);last=t;acc+=frame;let n=0;while(acc>=1/120&&n++<8){tick(1/120);acc-=1/120;}render(frame);requestAnimationFrame(loop);}
function clampGhostX(){
  if(!ghost)return;
  const g=bounds(ghost),left=ghost.x-g.minX,right=g.maxX-ghost.x;
  ghost.x=Math.max(8+left,Math.min(W-8-right,ghost.x));
}
function aimAt(clientX){
  if(!canAim()||!ghost)return;
  const r=canvas.getBoundingClientRect();
  manualAim=true;
  ghost.x=(clientX-r.left-view.offsetX)/view.scale;
  clampGhostX();
}
canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||!canAim())return;
  e.preventDefault();canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId};aimAt(e.clientX);
});
canvas.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId)aimAt(e.clientX);});
canvas.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  aimAt(e.clientX);drag=null;
  if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
});
canvas.addEventListener('pointercancel',()=>{drag=null;});
canvas.addEventListener('lostpointercapture',()=>{drag=null;});
$('mode1').addEventListener('click',()=>setMode('solo'));$('mode2').addEventListener('click',()=>setMode('duo'));
$('rotateL').addEventListener('click',()=>rotate(-Math.PI/6));$('rotateR').addEventListener('click',()=>rotate(Math.PI/6));
$('drop').addEventListener('click',drop);$('again').addEventListener('click',()=>resetRound(true));
$('restart').addEventListener('click',()=>{if(phase==='over')resetRound(true);else if(!placed&&phase==='aim'||confirm('¿Reiniciar esta ronda? El marcador se conserva.'))resetRound(false);});
window.addEventListener('keydown',e=>{
  if(!canAim())return;
  if(e.key==='q'){e.preventDefault();rotate(-Math.PI/6);}
  if(e.key==='e'){e.preventDefault();rotate(Math.PI/6);}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();manualAim=true;ghost.x+=e.key==='ArrowLeft'?-10:10;clampGhostX();}
  if(e.key==='ArrowDown'||e.key===' '&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();drop();}
});
resetRound();requestAnimationFrame(loop);
