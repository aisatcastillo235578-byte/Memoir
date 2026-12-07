import assert from 'node:assert/strict';
import raw from 'gsap';
const gsap=raw.gsap||raw;
const listeners=new Map(),descriptor=Object.getOwnPropertyDescriptor(performance,'now');
let now=0;
globalThis.document={hidden:false,addEventListener:(type,callback)=>listeners.set(type,callback)};
Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
const {default:clock}=await import('../../src/utils/animation-clock.js');
try{
 const state={x:0},steps=[];
 const timeline=clock.timeline({onComplete:()=>steps.push('complete')},{wallTime:true});
 timeline.to(state,{x:10,duration:1,ease:'none'}).call(()=>steps.push('grab')).to(state,{x:20,duration:1,ease:'none'});
 gsap.ticker.sleep();
 for(const stamp of [500,1500,2500]){now=stamp;gsap.ticker.tick();gsap.ticker.sleep();}
 assert.equal(state.x,20,'Sparse foreground frames must preserve the two-second mechanical duration');
 assert.deepEqual(steps,['grab','complete'],'Crossed callbacks must fire exactly once and in order');
 const hidden={x:0};const second=clock.timeline({},{wallTime:true}).to(hidden,{x:10,duration:1,ease:'none'});
 gsap.ticker.sleep();document.hidden=true;now+=10000;listeners.get('visibilitychange')();
 gsap.ticker.tick();gsap.ticker.sleep();assert.equal(hidden.x,0);
 document.hidden=false;listeners.get('visibilitychange')();now+=500;gsap.ticker.tick();gsap.ticker.sleep();assert.equal(hidden.x,5,'Background time must not fast-forward a resumed scene');
 second.kill();
 for(const [start,end]of [[0,1],[1,0]]){
  const paper={progress:start};clock.to(paper,{progress:end,duration:.8,ease:'none'},true,[.5]);gsap.ticker.sleep();
  now+=2000;gsap.ticker.tick();gsap.ticker.sleep();assert.equal(paper.progress,.5,'A sparse tick must retain a shared-paper frame in either direction');
  now+=2000;gsap.ticker.tick();gsap.ticker.sleep();assert.equal(paper.progress,end,'The next tick must finish, not resume frame-count timing');
 }
 const killed={x:0};const third=clock.timeline({},{wallTime:true}).to(killed,{x:1,duration:1});third.kill();now+=1000;gsap.ticker.tick();gsap.ticker.sleep();assert.equal(killed.x,0);
 console.log('PASS: sparse foreground timeline, ordered callbacks, hidden-tab suspension and cancellation');
}finally{gsap.ticker.sleep();delete globalThis.document;if(descriptor)Object.defineProperty(performance,'now',descriptor);else delete performance.now;}
