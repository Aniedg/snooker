import { BALL_RADIUS, LX, SZ } from '../physics/engine.js';

// Keep the tip on the cue ball while lifting the shaft above any rail it crosses.
export function cueClearance(x, z, angle, pullback = 0, vertical = 0) {
  const dx = -Math.cos(angle), dz = -Math.sin(angle);
  const rail = (value, direction, limit) => Math.abs(direction)<1e-8 ? Infinity
    : (limit - Math.sign(direction)*value) / Math.abs(direction);
  const gap = Math.max(0.012,Math.min(rail(x,dx,LX),rail(z,dz,SZ)));
  const tipY = BALL_RADIUS + vertical * 0.011;
  // Pivot about the contact line, so drawing back never changes the elevation.
  const slope = Math.max(0.055,(0.053-tipY)/Math.max(0.01,gap-0.005),
    (0.065-tipY)/(gap+0.021));
  return {tipOffset:BALL_RADIUS+0.0045+pullback,tipY,elevation:Math.atan(slope)};
}
