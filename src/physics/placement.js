import { BALL_RADIUS } from './engine.js';

const D_X = -1.05;
const D_RADIUS = 0.292;
const CLEARANCE = BALL_RADIUS * 2 + 0.001;

export function validCuePlacement(x, z, balls) {
  if (x > D_X || Math.hypot(x - D_X, z) > D_RADIUS) return false;
  return balls.every(ball => ball.id === 'cue' || !ball.active || ball.potting ||
    Math.hypot(x - ball.x, z - ball.z) >= CLEARANCE);
}

export function nearestCuePlacement(x, z, balls) {
  if (validCuePlacement(x, z, balls)) return { x, z };
  let nearest = null;
  let best = Infinity;
  // Dense enough to clear a 52.5 mm ball, deterministic for exact overlaps.
  for (let gx = D_X - D_RADIUS; gx <= D_X + 0.00001; gx += 0.008) {
    for (let gz = -D_RADIUS; gz <= D_RADIUS; gz += 0.008) {
      if (!validCuePlacement(gx, gz, balls)) continue;
      const distance = (gx - x) ** 2 + (gz - z) ** 2;
      if (distance < best) {
        best = distance;
        nearest = { x: gx, z: gz };
      }
    }
  }
  return nearest;
}
