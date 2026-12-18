import test from 'node:test';
import assert from 'node:assert/strict';
import { BALL_RADIUS, POCKETS, LX, SZ, updatePhysics } from '../src/physics/engine.js';

function ball(x, z, vx = 0, vz = 0) {
  return { id: 'test', type: 'red', x, z, vx, vz, active: true };
}
function run(initial, frames = 180) {
  let b = initial;
  let pots = 0;
  for (let i = 0; i < frames; i++) {
    b = updatePhysics([b], 1 / 60, { onBallPot: () => pots++ })[0];
    if (!b.active) break;
  }
  return { b, pots };
}

for (const pk of POCKETS) {
  test(`${pk.id}: slow centre-line entry captures once`, () => {
    const inwardX = pk.kind === 'corner' ? -Math.sign(pk.x) / Math.SQRT2 : 0;
    const inwardZ = pk.kind === 'corner' ? -Math.sign(pk.z) / Math.SQRT2 : -Math.sign(pk.z);
    const start = pk.r + 0.055;
    const result = run(ball(pk.x + inwardX * start, pk.z + inwardZ * start,
      -inwardX * 0.3, -inwardZ * 0.3));
    assert.equal(result.pots, 1);
    assert.equal(result.b.active, false);
  });
  test(`${pk.id}: stationary centre outside mouth is not potted`, () => {
    const ux = pk.kind === 'corner' ? -Math.sign(pk.x) / Math.SQRT2 : 0;
    const uz = pk.kind === 'corner' ? -Math.sign(pk.z) / Math.SQRT2 : -Math.sign(pk.z);
    const result = run(ball(pk.x + ux * (pk.r + 0.004), pk.z + uz * (pk.r + 0.004)), 30);
    assert.equal(result.pots, 0);
  });
}

test('fast middle-pocket shot is captured without tunnelling', () => {
  const result = run(ball(0, -SZ + 0.18, 0, -4.5), 40);
  assert.equal(result.pots, 1);
});

for (const side of [-1, 1]) {
  const id = side < 0 ? 'ML' : 'MR';
  test(`${id}: rail-hugging ball rolls past the mouth at full speed`, () => {
    const { b } = run(ball(-0.8, side*(SZ-BALL_RADIUS), 4.5, 0), 16);
    assert.ok(b.active && !b.potting && b.x > 0.2);
    assert.ok(Math.abs(b.z-side*(SZ-BALL_RADIUS)) < 0.0001);
  });

  test(`${id}: shallow approach clips the jaw but a steeper cut drops`, () => {
    function approach(angle) {
      const dx = Math.cos(angle), dz = side*Math.sin(angle);
      return run(ball(-0.3*dx, side*SZ-0.3*dz, 2*dx, 2*dz), 30).b;
    }
    const miss = approach(Math.PI/6);
    assert.ok(miss.active && !miss.potting && miss.vz*side < 0);
    const pot = approach(Math.PI/3);
    assert.equal(pot.potTarget, id);
    assert.equal(pot.active, false);
  });

  test(`${id}: ball along the rail can still reach the far corner`, () => {
    const { b } = run(ball(-0.8, side*(SZ-BALL_RADIUS), 3.5, 0), 75);
    assert.equal(b.potTarget, side < 0 ? 'TL' : 'TR');
    assert.equal(b.active, false);
  });
}

test('parallel near miss stays on cloth', () => {
  const result = run(ball(-0.8, SZ - 0.09, 3.5, 0), 20);
  assert.equal(result.pots, 0);
  assert.ok(result.b.z < SZ);
  assert.ok(result.b.x < LX);
});

test('cushion rebound loses energy', () => {
  const initial = ball(0.5, 0, 4, 0);
  const after = updatePhysics([initial], 1 / 60)[0];
  const result = run(after, 30);
  assert.ok(Math.hypot(result.b.vx, result.b.vz) < 4);
});

test('ball collision transfers momentum without creating energy', () => {
  let balls = [ball(-0.1, 0, 1, 0), { ...ball(0, 0), id: 'other' }];
  for (let i = 0; i < 8; i++) balls = updatePhysics(balls, 1 / 60);
  const energy = balls.reduce((sum, b) => sum + b.vx ** 2 + b.vz ** 2, 0);
  assert.ok(energy <= 1.001);
  assert.ok(balls[1].vx > 0);
});

for (const side of [-1, 1]) {
  test(`middle jaw near miss on side ${side} rebounds`, () => {
    const result = run(ball(side * 0.085, -SZ + 0.08, 0, -1), 30);
    assert.equal(result.pots, 0);
    assert.ok(result.b.vz > 0);
  });
}

test('potted ball falls at full size before leaving the table', () => {
  const pk = POCKETS.find(p => p.id === 'ML');
  let b = ball(pk.x, pk.z);
  b = updatePhysics([b], 1 / 60)[0];
  assert.equal(b.potting, true);
  for (let i = 0; i < 5; i++) b = updatePhysics([b], 1 / 60)[0];
  assert.equal(b.scale, 1);
  assert.ok(b.y < 0);
  assert.equal(b.active, true);
});

test('sidespin changes cushion exit direction in a controlled range', () => {
  const rebound = spinX => {
    let cue = { ...ball(0.5, 0.7, 0, 2), id: 'cue', spinX, shotSpeed: 2, shotAngle: Math.PI / 2 };
    for (let i = 0; i < 8; i++) cue = updatePhysics([cue], 1 / 60)[0];
    return cue;
  };
  const left = rebound(-1);
  const right = rebound(1);
  assert.ok(right.vx - left.vx > 0.45);
  assert.ok(Math.abs(right.vx) < 0.5);
  assert.ok(Math.abs(left.vx) < 0.5);
});

test('follow and draw separate after cue-ball contact', () => {
  const afterContact = spinY => {
    let balls = [
      { ...ball(-0.1, 0, 2, 0), id: 'cue', spinY, shotSpeed: 2, shotAngle: 0 },
      { ...ball(0, 0), id: 'object' },
    ];
    for (let i = 0; i < 4; i++) balls = updatePhysics(balls, 1 / 60);
    return balls[0].vx;
  };
  assert.ok(afterContact(1) - afterContact(-1) > 0.45);
});

test('opposite side spin throws a contacted object ball in opposite directions',()=>{
  const impact = spinX => {
    let balls=[
      {...ball(-0.1,0,2,0),id:'cue',spinX,shotSpeed:2,shotAngle:0},
      {...ball(0,0),id:'object'},
    ];
    for(let i=0;i<4;i++) balls=updatePhysics(balls,1/60);
    return balls[1].vz;
  };
  assert.ok(impact(1)>0);
  assert.ok(impact(-1)<0);
  assert.ok(impact(1)-impact(-1)<0.2);
});
