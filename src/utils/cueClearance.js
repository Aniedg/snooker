import { BALL_RADIUS, LX, SZ } from '../physics/engine.js';

// Keep the tip on the cue ball while lifting the shaft above any rail it crosses.
export function cueClearance(x, z, angle, pullback = 0) {
  const tipOffset = BALL_RADIUS + 0.005 + pullback;
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  let firstRail = Infinity;
  for (let d = tipOffset; d <= tipOffset + 1.5; d += 0.005) {
    if (Math.abs(x - d * dx) >= LX - 0.002 || Math.abs(z - d * dz) >= SZ - 0.002) {
      firstRail = d;
      break;
    }
  }
  // A rail shot contacts the upper half of the cue ball, as with a raised butt.
  const tipY = firstRail <= tipOffset + 0.006 ? 0.062 :
    firstRail < 0.25 ? BALL_RADIUS + 0.017 : BALL_RADIUS;
  const requiredSlope = firstRail < Infinity ? (0.056 + 0.015 - tipY) / firstRail : 0;
  const elevation = Math.atan(Math.max(0.08, requiredSlope + 0.02));
  return { tipOffset, tipY, elevation };
}
