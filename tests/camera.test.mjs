import test from 'node:test';
import assert from 'node:assert/strict';
import {StackCamera} from '../camera.mjs';
import {readBest,updateBest,RECORD_KEY} from '../records.mjs';
const settle=(camera,phase,pileTop,items=[],n=120)=>{
  for(let i=0;i<n;i++)camera.update({phase,pileTop,items,dt:1/60});
  return camera.view;
};
const create=(width=360,height=530)=>{const camera=new StackCamera();camera.resize(width,height);return camera;};
test('fixed scale, smooth ascent, sufficient release height on tall stacks',()=>{
  const c=create(),base=c.view,top=-420;
  const first=c.update({phase:'aim',pileTop:top,items:[],dt:1/60});
  assert.equal(first.scale,base.scale);assert.ok(first.offsetY>base.offsetY);
  assert.ok(first.offsetY<c.aimTarget(top));
  const high=settle(c,'aim',top);
  assert.equal(high.scale,base.scale);assert.ok(high.offsetY>base.offsetY+400);
  const tallestGhostTop=top-180-115;
  assert.ok(c.projectY(tallestGhostTop)>=c.topSafe-1);
  assert.ok(c.projectY(top)<c.height*.92);
  assert.ok(c.projectY(460)>c.height);
});
test('camera stays fixed during ordinary release, after an immediate tap',()=>{
  const c=create();
  c.update({phase:'aim',pileTop:160,items:[],dt:1/60});
  c.beginDrop(160-180-115);
  const v=c.view;
  for(let i=0;i<60;i++)c.update({phase:'settling',pileTop:160,items:[{id:'piece',bottom:100,vy:35,vx:0,omega:0}],dt:1/60});
  assert.equal(c.view.offsetY,v.offsetY);assert.equal(c.view.scale,v.scale);
  assert.ok(c.projectY(160-180-115)>=c.topSafe-1);
});
test('follow triggers only near bottom with meaningful downward velocity, not on stable hidden blocks',()=>{
  const c=create();settle(c,'aim',-420);
  c.beginDrop(-420-180-115);
  const initial=c.view.offsetY;
  const y=(c.height*.87-initial)/c.scale;
  c.update({phase:'settling',pileTop:-420,items:[{id:'a',bottom:y,vy:100,vx:0,omega:0}],dt:1/60});
  assert.equal(c.following,false);
  const y2=(c.height*.91-initial)/c.scale;
  c.update({phase:'settling',pileTop:-420,items:[{id:'slow',bottom:550,vy:7,vx:0,omega:0},{id:'a',bottom:y2,vy:120,vx:0,omega:0}],dt:1/60});
  assert.equal(c.following,true);assert.equal(c.followId,'a');assert.ok(c.view.offsetY<initial);
  assert.equal(c.view.scale,c.baseScale);
});
test('follow tracks further falling, and safe landing returns camera to active pile without game-over',()=>{
  const c=create();settle(c,'aim',-420);
  c.beginDrop(-420-180-115);
  const initial=c.offsetY;
  settle(c,'settling',-420,[{id:'a',bottom:450,vy:110,vx:0,omega:0}],90);
  assert.ok(c.following);assert.ok(c.offsetY<initial);assert.ok(c.offsetY>=c.baseOffset-.35);
  c.aim();
  settle(c,'aim',-420,[{id:'a',bottom:460,vy:6,vx:0,omega:0}],120);
  assert.equal(c.following,false);assert.ok(Math.abs(c.offsetY-initial)<1);
});
test('late movement during aim can be followed and clears after settling safely',()=>{
  const c=create();settle(c,'aim',-300);
  c.update({phase:'aim',pileTop:-300,items:[{id:'a',bottom:450,vy:100,vx:0,omega:0}],dt:1/60});
  assert.ok(c.following);
  settle(c,'aim',-300,[{id:'a',bottom:450,vy:6,vx:0,omega:0}],90);
  assert.equal(c.following,false);assert.ok(Math.abs(c.offsetY-c.aimTarget(-300))<1);
});
test('end view fits reasonably tall towers, pans to floor for extreme height',()=>{
  const moderate=create();settle(moderate,'aim',50);
  settle(moderate,'fall',120,[]);
  assert.ok(moderate.scale<=moderate.baseScale);
  assert.ok(moderate.scale>=moderate.baseScale*.72);
  assert.ok(moderate.projectY(580)<moderate.height);
  assert.ok(moderate.endSettled);
  const tall=create();settle(tall,'aim',-2000);
  settle(tall,'fall',-2000,[]);
  assert.equal(tall.scale,tall.baseScale);assert.ok(Math.abs(tall.offsetY-tall.baseOffset)<1);
  assert.ok(tall.projectY(580)<tall.height);
});
test('mobile resize adjusts scale only for viewport, preserves world visibility',()=>{
  const c=create(340,460);settle(c,'aim',-600);
  c.resize(340,400);settle(c,'aim',-600);
  assert.ok(c.scale>0);assert.ok(c.projectY(-600-180-115)>=c.topSafe-1);
  assert.ok(c.projectY(-600)<c.height);
});
test('solo record uses one exclusive key and survives reload, storage failure is safe',()=>{
  const values=new Map([['other-app','keep']]);const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  assert.equal(readBest(storage),0);assert.equal(updateBest(storage,0,3),3);
  assert.equal(readBest(storage),3);assert.equal(updateBest(storage,3,2),3);
  assert.equal(values.get(RECORD_KEY),'3');assert.equal(values.get('other-app'),'keep');
  const denied={getItem(){throw Error()},setItem(){throw Error()}};
  assert.equal(readBest(denied),0);assert.equal(updateBest(denied,0,4),4);
  values.set(RECORD_KEY,'-1');assert.equal(readBest(storage),0);
});

test('actual physics: view follows a missed high drop before floor contact',async()=>{
  const {body,bounds,step}=await import('../physics.mjs');
  const c=create(360,530),floor=body({x:210,y:598,w:2020,h:36,fixed:true});
  const table=body({x:210,y:471,w:202,h:22,fixed:true});
  const stack=Array.from({length:8},(_,i)=>body({x:210,y:460-27.5-i*55,w:90,h:55,mass:1}));
  const pileTop=20;
  settle(c,'aim',pileTop);
  const piece=body({x:45,y:pileTop-180-20,w:42,h:40,mass:1});
  c.beginDrop(bounds(piece).minY);
  const initialOffset=c.offsetY;
  let followBeforeImpact=false,impact=false;
  for(let i=0;i<500;i++){
    step([floor,table,...stack,piece],1/120);
    const all=[...stack,piece],items=all.map(b=>({id:b,bottom:bounds(b).maxY,vy:b.vy,vx:b.vx,omega:b.omega}));
    const groundHit=bounds(piece).maxY>=579&&piece.y>482;
    if(groundHit){impact=true;break;}
    c.update({phase:'settling',pileTop:Math.min(460,...all.map(b=>bounds(b).minY)),items,dt:1/120});
    if(c.followId===piece)followBeforeImpact=true;
  }
  assert.ok(followBeforeImpact);assert.ok(impact);
  assert.ok(c.offsetY<initialOffset-50);assert.equal(c.scale,c.baseScale);
});
