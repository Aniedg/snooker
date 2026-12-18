import { create } from 'zustand';
import { BALL_RADIUS, updatePhysics } from '../physics/engine.js';
import { nearestCuePlacement } from '../physics/placement.js';
import { playCueStrikeSound } from '../utils/audio.js';

// ─── Official Snooker Geometry ────────────────────────────────────────────────
// Table playing surface: 3.568m × 1.778m → we use 3.6 × 1.8 units

export const SPOTS = {
  yellow: { x: -1.05, z:  0.292 },
  green:  { x: -1.05, z: -0.292 },
  brown:  { x: -1.05, z:  0.0   },
  blue:   { x:  0.0,  z:  0.0   },
  pink:   { x:  0.89, z:  0.0   },
  black:  { x:  1.44, z:  0.0   },
};

export const COLOR_VALUES = {
  cue: 0, red: 1,
  yellow: 2, green: 3, brown: 4,
  blue: 5, pink: 6, black: 7,
};

// Ascending sequence for colour-ball clearance
const COLOUR_SEQUENCE = ['yellow', 'green', 'brown', 'blue', 'pink', 'black'];

// ─── Ball colours (calibrated to real snooker ball colours) ──────────────────
const BALL_COLORS = {
  cue:    '#f0f0f0',
  red:    '#c0102a',
  yellow: '#e8c000',
  green:  '#1a7a1a',
  brown:  '#7b4020',
  blue:   '#1a3a9a',
  pink:   '#e8729a',
  black:  '#181818',
};

// ─── Build initial ball array ─────────────────────────────────────────────────
function getInitialBalls() {
  const R = BALL_RADIUS;
  const rowSpacing = R * 2 * Math.sqrt(3) / 2; // equilateral triangle spacing

  const balls = [
    { id: 'cue',    type: 'cue',    color: BALL_COLORS.cue,    x: -1.16, z: 0.16,  y: 0, vx: 0, vz: 0, active: true, potting: false, scale: 1 },
    { id: 'yellow', type: 'yellow', color: BALL_COLORS.yellow, ...SPOTS.yellow,     y: 0, vx: 0, vz: 0, active: true, potting: false, scale: 1 },
    { id: 'green',  type: 'green',  color: BALL_COLORS.green,  ...SPOTS.green,      y: 0, vx: 0, vz: 0, active: true, potting: false, scale: 1 },
    { id: 'brown',  type: 'brown',  color: BALL_COLORS.brown,  ...SPOTS.brown,      y: 0, vx: 0, vz: 0, active: true, potting: false, scale: 1 },
    { id: 'blue',   type: 'blue',   color: BALL_COLORS.blue,   ...SPOTS.blue,       y: 0, vx: 0, vz: 0, active: true, potting: false, scale: 1 },
    { id: 'pink',   type: 'pink',   color: BALL_COLORS.pink,   ...SPOTS.pink,       y: 0, vx: 0, vz: 0, active: true, potting: false, scale: 1 },
    { id: 'black',  type: 'black',  color: BALL_COLORS.black,  ...SPOTS.black,      y: 0, vx: 0, vz: 0, active: true, potting: false, scale: 1 },
  ];

  // 15 reds in a 5-row triangle. Apex nearest the pink spot, extending towards black.
  const apexX = SPOTS.pink.x + R * 2 + 0.01;
  let n = 1;
  for (let row = 0; row < 5; row++) {
    const x = apexX + row * rowSpacing;
    for (let col = 0; col <= row; col++) {
      const z = (col - row / 2) * R * 2;
      balls.push({
        id: `red_${n++}`, type: 'red', color: BALL_COLORS.red,
        x, z, y: 0, vx: 0, vz: 0, active: true, potting: false, scale: 1,
      });
    }
  }

  return balls;
}

// ─── Store ────────────────────────────────────────────────────────────────────
export const useGameStore = create((set, get) => ({
  balls: getInitialBalls(),
  renderPreviousBalls: null,

  // Turn state
  turn: 1,
  scores: { 1: 0, 2: 0 },
  breaks: { 1: 0, 2: 0 },  // current break for each player

  // Target tracking
  // 'red' | 'nominate' | 'colour' | COLOUR_SEQUENCE member | 'gameover'
  targetBallType: 'red',
  nominatedColour: null,      // what colour the active player nominated after potting red
  cameraMode: 'aim',          // 'aim' | 'free'
  closeMissOccurred: false,

  // UI state
  gameState: 'placing',       // 'placing' | 'aiming' | 'moving' | 'nominating' | 'gameover'
  cueBallInHand: true,
  cueSpin: { x: 0, y: 0 },
  cueAngle: 0,          // pointing down the table initially
  cuePower: 0,
  shotStrokeFrame: 0,
  shotCuePosition: null,

  // Shot-analysis bookkeeping
  firstBallHit: null,
  pottedThisShot: [],

  // Current cue stroke only; no shot history is retained.
  shotAngle: 0,
  shotPower: 0,

  // Difficulty state
  difficulty: 'easy',

  // Log feed
  shotLog: [
    'Welcome! Player 1 — place the cue ball anywhere in the D, then aim and shoot.',
  ],

  // ── Actions ──────────────────────────────────────────────────────────────

  mode: 'local', skill: 'club', high: {1:0,2:0},
  startMatch: (mode, skill, difficulty) => {
    set({mode,skill,difficulty});
    get().resetGame();
  },
  finishFrame: winner => set({
    winner, gameState:'gameover',
    cueBallInHand:false, cameraMode:'aim',
  }),
  decideFoul: sendBack => set(s => s.gameState==='foul' ? {
    turn:sendBack ? 3-s.turn : s.turn, gameState:s.cueBallInHand?'placing':'aiming',
  } : {}),
  resetGame: () => set({
    winner:null, high:{1:0,2:0},
    balls: getInitialBalls(),
    renderPreviousBalls: null,
    turn: 1, scores: { 1: 0, 2: 0 }, breaks: { 1: 0, 2: 0 },
    targetBallType: 'red', nominatedColour: null, cameraMode: 'aim',
    closeMissOccurred: false,
    gameState: 'placing', cueBallInHand: true,
    cueAngle: 0, cuePower: 0,
    cueSpin: { x: 0, y: 0 },
    firstBallHit: null, pottedThisShot: [],
    shotAngle: 0,
    shotPower: 0,
    shotCuePosition: null,
    shotStrokeFrame: 0,
    shotLog: [get().mode==='practice'?'Practice: place the white in the D.':'Break off from the D.'],
  }),

  placeCueBall: (x, z) => {
    const placement = nearestCuePlacement(x, z, get().balls);
    if (!placement) return;
    set(s => ({
      balls: s.balls.map(b => b.id === 'cue'
        ? { ...b, ...placement, y: 0, vx: 0, vz: 0, active: true, potting: false, scale: 1 }
        : b),
    }));
  },

  confirmPlacement: () => {
    const balls = get().balls;
    const cue = balls.find(b => b.id === 'cue');
    const placement = nearestCuePlacement(cue?.x ?? -1.23, cue?.z ?? 0, balls);
    if (!placement) return;
    set({
      balls: balls.map(b => b.id === 'cue' ? { ...b, ...placement } : b),
      cueBallInHand: false,
      gameState: 'aiming',
    });
  },

  updateCueAngle: (angle) => set({ cueAngle: angle }),
  setPower: (p) => set({ cuePower: Math.max(0, Math.min(1, p)) }),
  setCameraMode: (mode) => set({ cameraMode: mode }),
  setCueSpin: (x, y) => set({ cueSpin: { x, y } }),
  recordCloseMiss: () => set({ closeMissOccurred: true }),

  setDifficulty: (diff) => set({ difficulty: diff }),
  shoot: () => {
    const { cueAngle, cuePower, cueSpin, gameState } = get();
    if (gameState !== 'aiming' || cuePower < 0.03) return;

    // Max speed ~4 m/s at full power, minimum ~0.3 m/s at 3% power
    const maxSpeed = 4.5;
    const speed = cuePower * maxSpeed;
    const shotCuePosition = get().balls.find(b => b.id === 'cue');


    set(s => ({
      balls: s.balls.map(b =>
        b.id === 'cue'
          ? {
              ...b,
              vx: Math.cos(cueAngle) * speed,
              vz: Math.sin(cueAngle) * speed,
              spinX: cueSpin.x,
              spinY: cueSpin.y,
              shotSpeed: speed,
              shotAngle: cueAngle,
            }
          : b
      ),
      gameState: 'moving',
      renderPreviousBalls: null,
      shotStrokeFrame: 0,
      shotCuePosition: shotCuePosition ? { x: shotCuePosition.x, z: shotCuePosition.z, spin: cueSpin } : null,
      cameraMode: 'aim',
      cueSpin: { x: 0, y: 0 },
      closeMissOccurred: false,
      firstBallHit: null,
      pottedThisShot: [],
      cuePower: 0,
          shotAngle: cueAngle,
      shotPower: cuePower,
    }));
  },

  // Called by physics engine when cue ball first contacts an object ball
  recordFirstCollision: (ball) => {
    if (get().firstBallHit === null) set({ firstBallHit: ball });
  },

  // Called by physics engine when a ball enters a pocket
  recordPot: (id, type) => {
    set(s => {
      if (s.pottedThisShot.some(b => b.id === id)) return {};
      return { pottedThisShot: [...s.pottedThisShot, { id, type }] };
    });
  },

  // ── Physics tick (called from useFrame) ──────────────────────────────────
  tickPhysics: (delta, audioCallbacks) => {
    const { gameState } = get();

    if (gameState !== 'moving') return;

    // Advance the cue to contact before the first ball movement.
    const { shotStrokeFrame, shotPower, shotCuePosition } = get();
    if (shotStrokeFrame < 4) {
      set({shotStrokeFrame:shotStrokeFrame+1});
      if (shotStrokeFrame===3) playCueStrikeSound(shotPower,shotCuePosition?.x ?? 0);
      return;
    }

    // Snapshot current balls before updating physics
    const currentBallsSnapshot = get().balls;

    const updatedBalls = updatePhysics(get().balls, delta, {
      onBallPot:           (id, type) => get().recordPot(id, type),
      onFirstCollision:    (ball)     => get().recordFirstCollision(ball),
      onBallCollisionAudio:   audioCallbacks.ballBall,
      onCushionCollisionAudio: audioCallbacks.ballCushion,
      onCloseMiss:         () => get().recordCloseMiss(),
    });

    set(s => ({
      renderPreviousBalls: currentBallsSnapshot,
      shotStrokeFrame: s.shotStrokeFrame + 1,
    }));

    const stillMoving = updatedBalls.some(
      b => b.active && (Math.hypot(b.vx, b.vz) > 0.004 || b.potting)
    );

    if (!stillMoving) {
      updatedBalls.forEach(b => { b.vx = 0; b.vz = 0; });
      set({
        balls: updatedBalls,
        gameState: 'evaluating',
      });
      // Defer evaluation one tick so React can flush the state update
      get().evaluateShot();
    } else {
      set({ balls: updatedBalls });
    }
  },

  // ── Nominate a colour (called from UI after player pots a red) ────────────
  nominateColour: (colour) => {
    set(s => ({
      nominatedColour: colour,
      targetBallType: colour,
      gameState: 'aiming',
      shotLog: [
        ...s.shotLog.slice(-15),
        `Player ${s.turn} nominated ${colour.toUpperCase()} — now pot it!`,
      ],
    }));
  },

  // ── Core rules evaluation ─────────────────────────────────────────────────
  evaluateShot: () => {
    const s = get();
    const { balls, turn, targetBallType, nominatedColour, firstBallHit, pottedThisShot, scores, breaks } = s;

    const cueBall = balls.find(b => b.id === 'cue');
    const cuePotted = !cueBall || !cueBall.active || cueBall.potting;
    if (s.mode === 'practice') {
      const objectsLeft = balls.some(b => b.id !== 'cue' && b.active && !b.potting);
      const spot = cuePotted ? nearestCuePlacement(-1.16, 0.16, balls) : null;
      set({
        balls: cuePotted && spot ? balls.map(b => b.id === 'cue'
          ? { ...b, ...spot, y: 0, vx: 0, vz: 0, active: true, potting: false, scale: 1, spinX: 0, spinY: 0 } : b) : balls,
        gameState: objectsLeft ? cuePotted ? 'placing' : 'aiming' : 'gameover',
        cueBallInHand: cuePotted && objectsLeft,
        cuePower: 0, cueSpin: { x: 0, y: 0 }, cameraMode: 'aim',
        shotLog: [...s.shotLog.slice(-15), objectsLeft
          ? cuePotted ? 'White potted. Place it in the D.' : s.pottedThisShot.length ? 'Ball potted.' : 'Play on.'
          : 'Table cleared.'],
      });
      return;
    }
    const redsOnTable = balls.filter(b => b.type === 'red' && b.active && !b.potting);
    const redsLeft = redsOnTable.length > 0;

    let foul = false;
    let foulValue = 0;
    const foulFor = (v) => { foul = true; foulValue = Math.max(foulValue, v, 4); };

    const logs = [];
    const log = (m) => logs.push(m);

    // ── Foul detection ────────────────────────────────────────────────────
    if (cuePotted) {
      foulFor(COLOR_VALUES[targetBallType] || 4);
      log('Foul: cue ball potted (in-off).');
    }

    if (!firstBallHit) {
      foulFor(COLOR_VALUES[targetBallType] || 4);
      log('Foul: no ball struck.');
    } else {
      // Wrong ball struck first
      if (targetBallType === 'red' && firstBallHit.type !== 'red') {
        foulFor(Math.max(COLOR_VALUES[firstBallHit.type], COLOR_VALUES['red']));
        log(`Foul: hit ${firstBallHit.type} first — red ball required.`);
      } else if (
        targetBallType !== 'red' && targetBallType !== 'nominate' &&
        firstBallHit.type !== targetBallType
      ) {
        // On a colour, player nominated a specific colour
        foulFor(Math.max(COLOR_VALUES[firstBallHit.type], COLOR_VALUES[targetBallType] || 4));
        log(`Foul: hit ${firstBallHit.type} first — ${targetBallType} required.`);
      }
    }

    const potted = pottedThisShot.filter(b => b.type !== 'cue');
    for (const ball of potted) {
      if (ball.type !== targetBallType) {
        foulFor(COLOR_VALUES[ball.type]);
        log('Foul: potted ' + ball.type + ' while on ' + targetBallType + '.');
      }
    }
    if (foul) foulFor(COLOR_VALUES[targetBallType] || 4);

    // ── Handle Foul ───────────────────────────────────────────────────────
    let nextBalls = [...balls];
    let nextScores = { ...scores };
    let nextBreaks = { ...breaks };
    let nextTurn = turn;
    let nextTarget = targetBallType;
    let nextGameState = 'aiming';
    let needsPlacement = false;
    let nextNominated = nominatedColour;

    if (foul) {
      const opp = turn === 1 ? 2 : 1;
      nextScores[opp] += foulValue;
      nextBreaks[turn] = 0; // break ends on foul
      nextTurn = opp;
      log(`Player ${opp} gets +${foulValue} (foul penalty).`);

      // Respawn all colours potted during the foul
      const coloursToRespawn = potted.filter(p => p.type !== 'red').sort((a,b)=>COLOR_VALUES[b.type]-COLOR_VALUES[a.type]);
      for (const c of coloursToRespawn) {
        nextBalls = respawnColour(c.type, nextBalls);
        log(`${c.type} respotted.`);
      }

      if (cuePotted) {
        needsPlacement = true;
        const spot = nearestCuePlacement(-1.16,0.16,nextBalls);
        nextBalls = nextBalls.map(b =>
          b.id === 'cue' ? { ...b, ...spot, y: 0, active: true, potting: false, scale: 1, vx: 0, vz: 0 } : b
        );
      }

      // Reset target
      nextTarget = redsLeft ? 'red' : getLowestColourLeft(nextBalls);
      nextNominated = null;
      nextGameState = 'foul';
      log(`Player ${nextTurn}'s turn. Target: ${nextTarget}.`);

    } else {
      // ── Legal shot ───────────────────────────────────────────────────
      const redsPotted    = potted.filter(p => p.type === 'red');

      if (targetBallType === 'red') {
        if (redsPotted.length > 0) {
          const pts = redsPotted.length;
          nextScores[turn] += pts;
          nextBreaks[turn] += pts;
          log(`Player ${turn} pots ${pts} red${pts > 1 ? 's' : ''}! +${pts}. Break: ${nextBreaks[turn]}.`);
          // Player must nominate a colour
          nextTarget = 'nominate';
          nextGameState = 'nominating';
          nextNominated = null;
        } else {
          log(`Player ${turn} missed. No pot.`);
          nextBreaks[turn] = 0;
          nextTurn = turn === 1 ? 2 : 1;
          nextTarget = 'red';
          nextNominated = null;
          log(`Player ${nextTurn}'s turn.`);
        }

      } else if (targetBallType !== 'red') {
        // Targeting a specific colour (nominated or clearance sequence)
        const pottedTarget = potted.find(p => p.type === targetBallType);

        if (pottedTarget) {
          const pts = COLOR_VALUES[targetBallType];
          nextScores[turn] += pts;
          nextBreaks[turn] += pts;
          log(`Player ${turn} pots ${targetBallType}! +${pts}. Break: ${nextBreaks[turn]}.`);

          // Determine if we're in red-colour alternation or final clearance
          if (redsLeft || nominatedColour) {
            // Colour is respotted; player goes back to targeting red (or yellow if no reds left)
            nextBalls = respawnColour(targetBallType, nextBalls);
            log(`${targetBallType} respotted.`);
            nextTarget = redsLeft ? 'red' : 'yellow';
            nextNominated = null;
            // Player retains the table
          } else {
            // Final colour clearance — colour stays in pocket
            const idx = COLOUR_SEQUENCE.indexOf(targetBallType);
            const nextColour = COLOUR_SEQUENCE[idx + 1];
            if (nextColour) {
              nextTarget = nextColour;
              log(`Next: ${nextColour}.`);
            } else {
              log('Black potted.');
            }
          }
        } else {
          log(`Player ${turn} missed ${targetBallType}. No pot.`);
          nextBreaks[turn] = 0;
          nextTurn = turn === 1 ? 2 : 1;
          nextTarget = redsLeft ? 'red' : getLowestColourLeft(nextBalls);
          nextNominated = null;
          log(`Player ${nextTurn}'s turn. Target: ${nextTarget}.`);
        }
      }
    }

    const high = {...s.high,[turn]:Math.max(s.high[turn],nextBreaks[turn])};
    const lastBlack = !redsLeft && !nominatedColour && targetBallType==='black';
    if (lastBlack && (foul || potted.length)) {
      if (nextScores[1] !== nextScores[2]) {
        set({balls:nextBalls,scores:nextScores,breaks:nextBreaks,high,shotLog:[...s.shotLog,...logs]});
        get().finishFrame(nextScores[1]>nextScores[2]?1:2);
        return;
      }
      nextBalls=nextBalls.map(b=>b.id==='cue'?{...b,active:false}:b);
      nextBalls=respawnColour('black',nextBalls.map(b=>b.type==='black'?{...b,active:false}:b));
      const spot=nearestCuePlacement(-1.16,0.16,nextBalls);
      nextBalls=nextBalls.map(b=>b.id==='cue'?{...b,...spot,active:true,y:0,scale:1,potting:false}:b);
      nextTurn=Math.random()<0.5?1:2;
      nextBreaks={1:0,2:0};
      nextTarget='black';
      nextGameState='placing';
      needsPlacement=true;
      log('Scores level. Re-spotted black. Play from the D.');
    }

    set({
      high, foulValue,
      cuePower:0, cueSpin:{x:0,y:0},
      balls: nextBalls,
      turn: nextTurn,
      scores: nextScores,
      breaks: nextBreaks,
      targetBallType: nextTarget,
      nominatedColour: nextNominated,
      gameState: nextGameState,
      cueBallInHand: needsPlacement,
      cameraMode: 'aim',
      shotLog: [...s.shotLog.slice(-15), ...logs],
    });
  },
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getLowestColourLeft(balls) {
  for (const c of COLOUR_SEQUENCE) {
    if (balls.some(b => b.type === c && b.active && !b.potting)) return c;
  }
  return 'black';
}

function isSpotFree(x, z, balls) {
  return !balls.some(b =>
    b.active && !b.potting &&
    Math.hypot(b.x - x, b.z - z) < BALL_RADIUS * 2.1
  );
}

function respawnColour(type, balls) {
  const spot = SPOTS[type];
  if (!spot) return balls;

  let rx = spot.x, rz = spot.z;
  if (!isSpotFree(spot.x, spot.z, balls)) {
    // Try all other spots, highest value first
    for (const c of [...COLOUR_SEQUENCE].reverse()) {
      const s = SPOTS[c];
      if (isSpotFree(s.x, s.z, balls)) { rx = s.x; rz = s.z; break; }
    }
    // Last resort: scan centre line towards top cushion
    if (!isSpotFree(rx, rz, balls)) {
      for (let tx = spot.x; tx < 1.72; tx += 0.02) {
        if (isSpotFree(tx, 0, balls)) { rx = tx; rz = 0; break; }
      }
    }
  }

  return balls.map(b =>
    b.type === type
      ? { ...b, x: rx, z: rz, y: 0, active: true, potting: false, scale: 1, vx: 0, vz: 0 }
      : b
  );
}
