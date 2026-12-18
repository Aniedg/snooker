import { BALL_RADIUS as R, LX, SZ, POCKETS, castAimRay } from './engine.js';

const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
function clear(a,b,balls,ignore) {
  const x=b.x-a.x, z=b.z-a.z;
  return balls.every(o => {
    if (o===ignore || o.id==='cue') return true;
    const t=Math.max(0,Math.min(1,((o.x-a.x)*x+(o.z-a.z)*z)/(x*x+z*z || 1)));
    return Math.hypot(o.x-a.x-t*x,o.z-a.z-t*z)>=2*R-1e-6;
  });
}

// Rank open ghost-ball lines by cut, distance, position and scratch risk.
export function chooseShot(state, random=Math.random) {
  const balls=state.balls.filter(b=>b.active && !b.potting);
  const cue=balls.find(b=>b.id==='cue');
  const targets=balls.filter(b=>state.targetBallType==='nominate'
    ? !['cue','red'].includes(b.type) : b.type===state.targetBallType);
  const options=[];
  for(const b of targets) {
    const direct=Math.atan2(b.z-cue.z,b.x-cue.x);
    const d=distance(cue,b);
    for(const p of POCKETS) {
      const travel=distance(b,p), x=(p.x-b.x)/travel,z=(p.z-b.z)/travel;
      const ghost={x:b.x-2*R*x,z:b.z-2*R*z};
      const approach=distance(cue,ghost);
      const angle=Math.atan2(ghost.z-cue.z,ghost.x-cue.x);
      const cut=Math.cos(angle)*x+Math.sin(angle)*z;
      if(cut<0.42 || Math.abs(ghost.x)>LX-R || Math.abs(ghost.z)>SZ-R ||
        !clear(cue,ghost,balls,b) || !clear(b,p,balls,b)) continue;
      const speed=Math.sqrt(0.72*approach+(0.72*travel+0.32)/(0.96*cut)**2);
      if(speed>4.4) continue;
      const exit={x:ghost.x+0.55*(Math.cos(angle)-cut*x),z:ghost.z+0.55*(Math.sin(angle)-cut*z)};
      const risk=POCKETS.some(h=>distance(h,exit)<0.16);
      const value=['red','yellow','green','brown','blue','pink','black'].indexOf(b.type);
      options.push({type:b.type,angle,power:speed/4.5,score:6+cut*3-travel-approach*0.65+value*0.17-(risk?3:0)});
    }
    // Thin contacts for safety play, with enough pace to reach the object ball.
    for(const fraction of [-0.83,0.83,0]) {
      const angle=direct+Math.asin(fraction*2*R/Math.max(d,2*R));
      const hit=castAimRay(cue,angle,balls);
      if(hit.ball===b || (d<=2*R+1e-6 && !fraction))
        options.push({type:b.type,angle,power:Math.sqrt(0.72*d+1.05)/4.5,score:1+Math.abs(fraction)-d*0.25});
    }
    // Mirror the object across each cushion for a one-rail escape.
    for(const axis of ['x','z']) for(const sign of [-1,1]) {
      const edge=sign*((axis==='x'?LX:SZ)-R);
      const mirror={...b,[axis]:2*edge-b[axis]};
      const t=(edge-cue[axis])/(mirror[axis]-cue[axis]);
      const rail={x:cue.x+t*(mirror.x-cue.x),z:cue.z+t*(mirror.z-cue.z)};
      if(POCKETS.some(p=>distance(p,rail)<0.13) || !clear(cue,rail,balls,b) || !clear(rail,b,balls,b)) continue;
      options.push({type:b.type,angle:Math.atan2(rail.z-cue.z,rail.x-cue.x),power:0.55,score:-distance(cue,mirror)});
    }
    options.push({type:b.type,angle:direct,power:0.4,score:-10-d});
  }
  const best=options.sort((a,b)=>b.score-a.score)[0];
  if(!best) return null;
  const error=state.skill==='club'?0.018:0.004;
  return {...best,angle:best.angle+(random()+random()-1)*error};
}
