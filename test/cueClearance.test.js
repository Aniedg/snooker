import test from 'node:test';
import assert from 'node:assert/strict';
import { BALL_RADIUS, LX, SZ } from '../src/physics/engine.js';
import { cueClearance } from '../src/utils/cueClearance.js';

for (const [name, x, z, angle] of [
  ['baulk end', -LX + BALL_RADIUS, 0, 0],
  ['black end', LX - BALL_RADIUS, 0, Math.PI],
  ['near side', 0, SZ - BALL_RADIUS, -Math.PI / 2],
  ['far side', 0, -SZ + BALL_RADIUS, Math.PI / 2],
]) {
  test(`cue stays above ${name} rail`, () => {
    const cue = cueClearance(x, z, angle);
    for (let d = cue.tipOffset; d < cue.tipOffset + 1.5; d += 0.005) {
      const px = x - d * Math.cos(angle);
      const pz = z - d * Math.sin(angle);
      if (Math.abs(px) >= LX || Math.abs(pz) >= SZ) {
        const y = cue.tipY + d * Math.tan(cue.elevation);
        assert.ok(y >= 0.056 + 0.005, `${name} cue at ${d.toFixed(3)} is below rail`);
      }
    }
  });
}

test('open table keeps a low cue', () => {
  const cue = cueClearance(0, 0, 0);
  assert.ok(cue.elevation < 0.15);
  assert.equal(cue.tipY, BALL_RADIUS);
});
