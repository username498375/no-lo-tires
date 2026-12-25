import test from 'node:test';
import assert from 'node:assert/strict';
import {RECORD_KEY} from '../records.mjs';

// Minimal browser harness: executes the actual game module, its controls,
// animations, physics, scoreboard and injected local storage without dependencies.
const elements=new Map(),storage=new Map(),handlers=new Map();
let callback,clock=1;
function element(id){
  if(elements.has(id))return elements.get(id);
  const listeners=new Map(),attrs=new Map(),classes=new Set();
  const o={id,hidden:false,disabled:false,textContent:'',attrs,listeners,
    classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},
    setAttribute:(k,v)=>attrs.set(k,v),
    addEventListener:(k,fn)=>listeners.set(k,fn),
    click(){if(!this.disabled)listeners.get('click')?.({})},
    fire:(k,e)=>listeners.get(k)?.(e),
    getBoundingClientRect:()=>({width:360,height:530,left:0,top:0}),
    setPointerCapture(){},hasPointerCapture:()=>true,releasePointerCapture(){},
    getContext(){return new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(target,key)=>target[key]??(()=>{}),set:(target,key,val)=>{target[key]=val;return true;}});}
  };
  elements.set(id,o);return o;
}
globalThis.document={getElementById:element,documentElement:{style:{setProperty(){}}}};
globalThis.window={localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},addEventListener:(k,fn)=>handlers.set(k,fn)};
globalThis.devicePixelRatio=1;
globalThis.ResizeObserver=class{observe(){}};
globalThis.requestAnimationFrame=fn=>{callback=fn;};
globalThis.confirm=()=>true;
if(!globalThis.navigator)Object.defineProperty(globalThis,'navigator',{value:{}});
const oldRandom=Math.random;Math.random=()=>.5;
await import('../game.mjs');
function frames(n){for(let i=0;i<n;i++){clock+=1000/60;callback(clock);}}
function aim(x){element('canvas').fire('pointerdown',{isPrimary:true,clientX:x,pointerId:1,preventDefault(){}});element('canvas').fire('pointerup',{clientX:x,pointerId:1});}
function place(x){aim(x);element('drop').click();}
function text(id){return String(element(id).textContent);}
test('start in solo with no additional click; stable pieces score exactly one point',()=>{
  frames(2);
  assert.equal(element('mode1').attrs.get('aria-pressed'),'true');
  assert.equal(element('duoScore').hidden,true);assert.equal(text('soloPoints'),'0');
  place(180);assert.equal(text('soloPoints'),'0');assert.equal(element('drop').disabled,true);
  frames(480);
  assert.equal(text('soloPoints'),'1');assert.equal(text('soloBest'),'1');assert.equal(storage.get(RECORD_KEY),'1');
  assert.equal(text('status'),'Tu turno');
});
test('solo loss keeps earlier points and displays correct result; replay resets only the score',()=>{
  place(0);frames(480);
  assert.equal(element('result').hidden,false);assert.equal(text('soloPoints'),'1');
  assert.equal(text('winner'),'¡Nuevo récord!');
  assert.match(text('resultText'),/1 punto/);
  element('again').click();frames(2);
  assert.equal(text('soloPoints'),'0');assert.equal(text('soloBest'),'1');assert.equal(element('result').hidden,true);
});
test('duel toggles in one click, alternates turns and credits the correct winner',()=>{
  element('mode2').click();frames(2);
  assert.equal(element('mode2').attrs.get('aria-pressed'),'true');
  assert.equal(element('soloScore').hidden,true);assert.equal(text('status'),'Turno del jugador 1');
  place(180);frames(480);
  assert.equal(text('count'),'1');assert.equal(text('status'),'Turno del jugador 2');
  place(0);frames(480);
  assert.equal(element('result').hidden,false);
  assert.equal(text('winner'),'¡Gana el jugador 1!');assert.equal(text('s1'),'1 victoria');assert.equal(text('s2'),'0 victorias');
  assert.equal(storage.get(RECORD_KEY),'1');
  element('again').click();frames(2);
  assert.equal(text('status'),'Turno del jugador 2');assert.equal(text('s1'),'1 victoria');
  element('mode1').click();frames(2);assert.equal(text('soloBest'),'1');assert.equal(text('soloPoints'),'0');
});
test.after(()=>{Math.random=oldRandom;});
