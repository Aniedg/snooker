// ─── Snooker Physics Engine ────────────────────────────────────────────────
// Table playing surface in world units: 3.6 wide (X), 1.8 deep (Z)
// Origin at table center. X increases toward "top" (black end), Z is lateral.

export const BALL_RADIUS = 0.02625; // 52.5mm / 2 → scale: 1 unit = ~1m

// Shared table geometry. Every visible cushion and jaw is rendered from these segments.
export const LX = 1.755;
export const SZ = 0.876;
// Width between the cushion noses, measured across the entrance.
// The middle shelf leaves cloth under a ball travelling parallel to the rail.
export const CORNER_MOUTH = 0.098 / Math.SQRT2;
export const MIDDLE_MOUTH = 0.092 / 2;
export const CORNER_OFFSET = 0.016;
export const MIDDLE_OFFSET = 0.055;
export const CORNER_RADIUS = Math.hypot(CORNER_MOUTH + CORNER_OFFSET, CORNER_OFFSET);
export const MIDDLE_RADIUS = Math.hypot(MIDDLE_MOUTH, MIDDLE_OFFSET);

export const POCKETS = [
  ...[-1, 1].flatMap(xSide => [-1, 1].map(zSide => ({
    id: `${xSide < 0 ? 'B' : 'T'}${zSide < 0 ? 'L' : 'R'}`,
    kind: 'corner', x: xSide * (LX + CORNER_OFFSET),
    z: zSide * (SZ + CORNER_OFFSET), r: CORNER_RADIUS,
  }))),
  ...[-1, 1].map(zSide => ({
    id: zSide < 0 ? 'ML' : 'MR', kind: 'middle',
    x: 0, z: zSide * (SZ + MIDDLE_OFFSET), r: MIDDLE_RADIUS,
  })),
];

export const CUSHIONS = [
  ...[-1, 1].flatMap(side => [
    { x1: -LX + CORNER_MOUTH, z1: side * SZ, x2: -MIDDLE_MOUTH, z2: side * SZ },
    { x1: MIDDLE_MOUTH, z1: side * SZ, x2: LX - CORNER_MOUTH, z2: side * SZ },
  ]),
  ...[-1, 1].map(side => ({
    x1: side * LX, z1: -SZ + CORNER_MOUTH,
    x2: side * LX, z2: SZ - CORNER_MOUTH,
  })),
  ...[-1, 1].flatMap(xs => [-1, 1].flatMap(zs => [
    { jaw: true, x1: xs * (LX - CORNER_MOUTH), z1: zs * SZ,
      x2: xs * (LX - CORNER_MOUTH + 0.038), z2: zs * (SZ + 0.038) },
    { jaw: true, x1: xs * LX, z1: zs * (SZ - CORNER_MOUTH),
      x2: xs * (LX + 0.038), z2: zs * (SZ - CORNER_MOUTH + 0.038) },
  ])),
  ...[-1, 1].flatMap(zs => [-1, 1].map(xs => ({
    jaw: true, x1: xs * MIDDLE_MOUTH, z1: zs * SZ,
    x2: xs * (MIDDLE_MOUTH + 0.008), z2: zs * (SZ + 0.037),
  }))),
];

// ─── Physics constants ────────────────────────────────────────────────────────
const RESTITUTION_BALL    = 0.96;  // ball-ball elastic coefficient
const RESTITUTION_CUSHION = 0.74;  // cushion bounce (felt absorbs energy)
const FRICTION_DECEL      = 0.36;  // m/s² rolling deceleration (felt friction)
const MIN_SPEED           = 0.006; // below this → ball fully stops

// ─── Helpers ─────────────────────────────────────────────────────────────────
function closestPointOnSegment(px, pz, seg) {
  const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
  const l2 = dx * dx + dz * dz;
  if (l2 === 0) return { x: seg.x1, z: seg.z1 };
  const t = Math.max(0, Math.min(1, ((px - seg.x1) * dx + (pz - seg.z1) * dz) / l2));
  return { x: seg.x1 + t * dx, z: seg.z1 + t * dz };
}

// ─── Main physics update (called from useFrame) ───────────────────────────────
export function updatePhysics(balls, delta, callbacks = {}) {
  const {
    onBallPot = () => {},
    onFirstCollision = () => {},
    onBallCollisionAudio = () => {},
    onCushionCollisionAudio = () => {},
    onCloseMiss = () => {},
  } = callbacks;

  // Work on mutable copies
  let bs = balls.map(b => ({ ...b }));

  const SUB = 8; // fixed 1/480s when the driver runs at 60Hz
  const dt = delta / SUB;

  for (let step = 0; step < SUB; step++) {

    // ── 1. Integrate positions + rolling friction ────────────────────────
    for (const b of bs) {
      if (!b.active) continue;

      if (b.potting) {
        const t = (b.potProgress || 0) + dt;
        b.potProgress = t;
        const pk = POCKETS.find(pocket => pocket.id === b.potTarget);
        if (pk) {
          // The throat wall contains a fast entry while gravity takes over.
          const u = Math.min(1,t/0.105);
          const drift = t*(1-u)**2;
          b.x = pk.x + (b.entryX-pk.x)*(1-u)**2 + b.potVX*drift;
          b.z = pk.z + (b.entryZ-pk.z)*(1-u)**2 + b.potVZ*drift;
        }
        b.y = -0.5 * 9.8 * t * t;
        b.scale = 1;
        b.vx = 0;
        b.vz = 0;
        if (t >= 0.23) {
          b.active = false;
          b.potting = false;
          onBallPot(b.id, b.type);
        }
        continue;
      }

      b.x += b.vx * dt;
      b.z += b.vz * dt;
      if (b.spinX) b.spinX *= Math.exp(-0.48 * dt);
      if (b.spinY) b.spinY *= Math.exp(-0.48 * dt);

      // Rolling friction: constant deceleration, stops cleanly
      const spd = Math.hypot(b.vx, b.vz);
      if (spd < MIN_SPEED) {
        b.vx = 0; b.vz = 0;
      } else {
        const decel = FRICTION_DECEL * dt;
        if (spd <= decel) {
          b.vx = 0; b.vz = 0;
        } else {
          const k = (spd - decel) / spd;
          b.vx *= k; b.vz *= k;
        }
      }
    }

    // ── 2. Cushion collisions ────────────────────────────────────────────
    for (const b of bs) {
      if (!b.active || b.potting) continue;

      for (const seg of CUSHIONS) {
        const cp = closestPointOnSegment(b.x, b.z, seg);
        const dx = b.x - cp.x, dz = b.z - cp.z;
        const dist = Math.hypot(dx, dz);

        if (dist < BALL_RADIUS && dist > 0.00001) {
          const nx = dx / dist, nz = dz / dist;
          // Push out
          const overlap = BALL_RADIUS - dist;
          b.x += nx * overlap;
          b.z += nz * overlap;
          // Reflect velocity
          const vn = b.vx * nx + b.vz * nz;
          if (vn < 0) {
            b.vx -= (1 + RESTITUTION_CUSHION) * vn * nx;
            b.vz -= (1 + RESTITUTION_CUSHION) * vn * nz;

            // Tangential slip from retained sidespin; transfer consumes spin.
            if (b.id === 'cue' && Math.abs(b.spinX || 0) > 0.001) {
              const tx = -nz, tz = nx;
              const slip = b.spinX * Math.min(0.43, Math.abs(vn) * 0.24);
              b.vx += tx * slip;
              b.vz += tz * slip;
              b.spinX *= 0.43;
            }

            onCushionCollisionAudio(Math.abs(vn), b.x);
          }
        }
      }
    }

    // ── 3. Ball–ball collisions ──────────────────────────────────────────
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i];
      if (!a.active || a.potting) continue;

      for (let j = i + 1; j < bs.length; j++) {
        const b = bs[j];
        if (!b.active || b.potting) continue;

        const dx = b.x - a.x, dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minD = BALL_RADIUS * 2;

        if (dist < minD && dist > 0.00001) {
          const nx = dx / dist, nz = dz / dist;
          const overlap = (minD - dist) / 2;
          a.x -= nx * overlap; a.z -= nz * overlap;
          b.x += nx * overlap; b.z += nz * overlap;

          const rvx = b.vx - a.vx, rvz = b.vz - a.vz;
          const vn  = rvx * nx + rvz * nz;
          if (vn < 0) {
            const imp = -(1 + RESTITUTION_BALL) * vn / 2;
            a.vx -= imp * nx; a.vz -= imp * nz;
            b.vx += imp * nx; b.vz += imp * nz;

            // Rotation transfers at the contact: follow/draw changes cue-ball
            // travel, and side spin gives the object ball a small throw.
            const cueBall = a.id === 'cue' ? a : b.id === 'cue' ? b : null;
            const objectBall = cueBall === a ? b : a;
            if (cueBall) {
              if (Math.abs(cueBall.spinY || 0) > 0.001) {
                const kick = cueBall.spinY * Math.min(0.8, (cueBall.shotSpeed || 0) * 0.28);
                cueBall.vx += Math.cos(cueBall.shotAngle) * kick;
                cueBall.vz += Math.sin(cueBall.shotAngle) * kick;
                cueBall.spinY = 0;
              }
              if (Math.abs(cueBall.spinX || 0) > 0.001) {
                const throwSpeed = cueBall.spinX * Math.min(0.085, Math.abs(vn) * 0.045);
                const tx = -Math.sin(cueBall.shotAngle), tz = Math.cos(cueBall.shotAngle);
                objectBall.vx += tx * throwSpeed;
                objectBall.vz += tz * throwSpeed;
                cueBall.vx -= tx * throwSpeed;
                cueBall.vz -= tz * throwSpeed;
                cueBall.spinX *= 0.65;
              }
            }

            // Track first object ball the cue ball touches
            if (a.id === 'cue') onFirstCollision(b);
            if (b.id === 'cue') onFirstCollision(a);
            onBallCollisionAudio(Math.abs(vn), (a.x + b.x) / 2);
          }
        } else if ((a.id === 'cue' || b.id === 'cue') && dist < minD * 1.008 && dist > minD) {
          onCloseMiss();
        }
      }
    }

    // ── 4. Pocket detection ──────────────────────────────────────────────
    for (const b of bs) {
      if (!b.active || b.potting) continue;
      for (const pk of POCKETS) {
        const distToPocket = Math.hypot(b.x - pk.x, b.z - pk.z);
        if (distToPocket < pk.r * 1.06 && distToPocket >= pk.r) {
          onCloseMiss();
        }
        if (distToPocket <= pk.r) {
          b.potting   = true;
          b.potTarget = pk.id;
          b.potProgress = 0;
          b.entryX = b.x;
          b.entryZ = b.z;
          b.potVX = b.vx;
          b.potVZ = b.vz;
          b.vx = 0; b.vz = 0;
          break;
        }
      }
    }
  }

  return bs;
}

// ─── Aiming Raycast ──────────────────────────────────────────────────────────
// Returns first intersection along the aim ray (either a ball or a cushion).
export function castAimRay(cueBall, angle, balls) {
  const dx = Math.cos(angle), dz = Math.sin(angle);

  let bestDist = Infinity;
  let result = null;

  // Check each object ball
  for (const b of balls) {
    if (!b.active || b.potting || b.id === 'cue') continue;
    // Offset distance from cue ball to nearest point on ray-ball circle
    const ox = b.x - cueBall.x, oz = b.z - cueBall.z;
    const proj = ox * dx + oz * dz;
    if (proj <= 0) continue; // behind us

    const perpSq = ox * ox + oz * oz - proj * proj;
    const R2 = (BALL_RADIUS * 2) ** 2;
    if (perpSq >= R2) continue; // miss

    const hitDist = proj - Math.sqrt(R2 - perpSq);
    if (hitDist > 0 && hitDist < bestDist) {
      bestDist = hitDist;
      const cx = cueBall.x + hitDist * dx;
      const cz = cueBall.z + hitDist * dz;
      // Normal from ghost-ball centre to target ball centre
      const nd = Math.hypot(b.x - cx, b.z - cz);
      const normalX = (b.x - cx) / nd, normalZ = (b.z - cz) / nd;
      // Cue-ball deflection (90° rule approximation for equal mass elastic)
      const dot = dx * normalX + dz * normalZ;
      let cdx = dx - dot * normalX, cdz = dz - dot * normalZ;
      const cLen = Math.hypot(cdx, cdz);
      if (cLen > 0.001) { cdx /= cLen; cdz /= cLen; }

      result = {
        type: 'ball', ball: b, distance: hitDist,
        cx, cz,
        targetDeflectX: normalX, targetDeflectZ: normalZ,
        cueDeflectX: cdx, cueDeflectZ: cdz,
      };
    }
  }

  // Check cushion segments
  for (const seg of CUSHIONS) {
    const x3 = seg.x1, z3 = seg.z1;
    const sdx = seg.x2 - seg.x1, sdz = seg.z2 - seg.z1;
    const denom = dx * sdz - dz * sdx;
    if (Math.abs(denom) < 0.00001) continue;

    const t = ((x3 - cueBall.x) * sdz - (z3 - cueBall.z) * sdx) / denom;
    const u = ((x3 - cueBall.x) * dz   - (z3 - cueBall.z) * dx)  / denom;
    if (t > 0.001 && u >= 0 && u <= 1) {
      const adjT = t - BALL_RADIUS; // ghost-ball touches cushion face
      if (adjT > 0 && adjT < bestDist) {
        bestDist = adjT;
        result = {
          type: 'cushion',
          distance: adjT,
          cx: cueBall.x + adjT * dx,
          cz: cueBall.z + adjT * dz,
        };
      }
    }
  }

  return result || {
    type: 'none',
    distance: 3.5,
    cx: cueBall.x + 3.5 * dx,
    cz: cueBall.z + 3.5 * dz,
  };
}
