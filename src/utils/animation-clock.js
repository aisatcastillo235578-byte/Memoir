import gsap from 'gsap';

// Drive the existing GSAP transforms with a shared presentation clock rather
// than changing its global ticker policy (the sunrise has a wall-clock contract).
const active=new Set();let listening=false;
function tick(){
 const now=performance.now();
 for(const item of [...active]){
  const elapsed=Math.max(0,(now-item.previous)/1000);item.previous=now;
  if(item.paused||(typeof document!=='undefined'&&document.hidden))continue;
  const animation=item.animation,duration=animation.totalDuration();
  // Bound a stall to 100 ms without stretching an entire mechanical sequence
  // past interaction deadlines on software renderers with sparse frames.
  const delta=item.wallTime?elapsed:Math.min(elapsed,.1);
  const previous=animation.totalTime();let next=Math.min(duration,previous+delta*animation.timeScale());
  // Retain meaningful presentation poses even when one sparse tick crosses
  // most of a sequence. Other elapsed time is never reduced to frame counts.
  for(const mark of item.checkpoints){
   const point=typeof mark==='string'?animation.labels?.[mark]:mark*duration;
   if(Number.isFinite(point)&&point>previous+1e-6&&point<next)next=point;
  }
  animation.totalTime(next,false);
  if(animation.totalTime()>=duration)active.delete(item);
 }
 if(!active.size&&listening){gsap.ticker.remove(tick);listening=false;}
}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{const now=performance.now();for(const item of active)item.previous=now;});
function own(animation,wallTime=false,checkpoints=[]){
 if(typeof document==='undefined')return animation;
 const item={animation,wallTime,checkpoints,paused:false,previous:performance.now()};
 // Park GSAP's root-clock advancement; public pause/play and seeking remain usable.
 animation.pause();
 animation.paused=function(value){if(!arguments.length)return item.paused;item.paused=Boolean(value);return animation;};
 const kill=animation.kill.bind(animation);
 animation.kill=(...args)=>{active.delete(item);const result=kill(...args);if(!active.size&&listening){gsap.ticker.remove(tick);listening=false;}return result;};
 active.add(item);
 if(!listening){listening=true;gsap.ticker.add(tick);}
 return animation;
}
function to(target,vars,wallTime=false,checkpoints=[]){
 // Preserve GSAP's synchronous zero-duration contract for reduced motion.
 if(vars.duration===0)return gsap.to(target,vars);
 return own(gsap.to(target,{...vars,paused:typeof document!=='undefined'}),wallTime,checkpoints);
}
export const wallClockTo=(target,vars)=>to(target,vars,true);
export default {
 utils:gsap.utils,
 to,
 // Mechanical/UI sequences have duration contracts, not physics integration.
 timeline:(vars,{wallTime=false,checkpoints=[]}={})=>own(gsap.timeline({...vars,paused:typeof document!=='undefined'}),wallTime,checkpoints),
};
