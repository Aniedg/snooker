import test from 'node:test';
import assert from 'node:assert/strict';
import { useGameStore } from '../src/hooks/useGameStore.js';
import { BALL_RADIUS } from '../src/physics/engine.js';
import { nearestCuePlacement, validCuePlacement } from '../src/physics/placement.js';

function cueAndOthers() {
  const balls = useGameStore.getState().balls;
  return { cue: balls.find(b => b.id === 'cue'), balls };
}

test('initial cue ball is clear of brown', () => {
  useGameStore.getState().resetGame();
  const { cue, balls } = cueAndOthers();
  assert.equal(validCuePlacement(cue.x, cue.z, balls), true);
  assert.ok(Math.hypot(cue.x + 1.05, cue.z) > BALL_RADIUS * 2);
});

test('confirm repairs an exact overlap without a drag', () => {
  useGameStore.getState().resetGame();
  useGameStore.setState(s => ({ balls: s.balls.map(b => b.id === 'cue' ? { ...b, x: -1.05, z: 0 } : b) }));
  useGameStore.getState().confirmPlacement();
  const { cue, balls } = cueAndOthers();
  assert.equal(useGameStore.getState().gameState, 'aiming');
  assert.equal(validCuePlacement(cue.x, cue.z, balls), true);
});

test('clicking an occupied D spot chooses a legal nearby point', () => {
  useGameStore.getState().resetGame();
  useGameStore.getState().placeCueBall(-1.05, 0);
  const { cue, balls } = cueAndOthers();
  assert.equal(validCuePlacement(cue.x, cue.z, balls), true);
});

test('placement solver returns no point when D is completely blocked', () => {
  const blockers = [];
  for (let x = -1.35; x <= -1.05; x += 0.04) {
    for (let z = -0.3; z <= 0.3; z += 0.04) blockers.push({ id: `b${blockers.length}`, x, z, active: true });
  }
  assert.equal(nearestCuePlacement(-1.2, 0, blockers), null);
});
