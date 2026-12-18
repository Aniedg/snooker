import { Line } from '@react-three/drei';
import { useGameStore } from '../hooks/useGameStore';
import { BALL_RADIUS, castAimRay } from '../physics/engine';
import { cueClearance } from '../utils/cueClearance';

// The cue stick scene (rendered every frame reading store directly)
export default function Cue() {
  const gameState     = useGameStore(s => s.gameState);
  const cueAngle      = useGameStore(s => s.cueAngle);
  const cuePower      = useGameStore(s => s.cuePower);
  const balls         = useGameStore(s => s.balls);
  const cueBallInHand = useGameStore(s => s.cueBallInHand);
  const difficulty    = useGameStore(s => s.difficulty);
  const shotAngle = useGameStore(s => s.shotAngle);
  const shotPower = useGameStore(s => s.shotPower);
  const shotStrokeFrame = useGameStore(s => s.shotStrokeFrame);
  const shotCuePosition = useGameStore(s => s.shotCuePosition);

  const computer = useGameStore(s=>s.mode==='solo' && s.turn===2);
  const isAiming = gameState === 'aiming' && !cueBallInHand;

  const spin=useGameStore(s=>s.cueSpin);
  const strikeElapsed = shotStrokeFrame / 60;
  const isStriking = gameState === 'moving' && strikeElapsed < 0.22 && shotCuePosition;
  if (!isAiming && !isStriking) return null;

  const liveCue = balls.find(b => b.id === 'cue');
  const cue = isStriking && liveCue ? { ...liveCue, ...shotCuePosition } : liveCue;
  if (!cue || !cue.active) return null;

  // Set parameters depending on mode
  let activeAngle = cueAngle;
  let activePower = cuePower;

  if (isStriking) {
    activeAngle = shotAngle;
    activePower = shotStrokeFrame <= 4
      ? shotPower * (1 - (shotStrokeFrame / 4) ** 2)
      : 0.26 * ((shotStrokeFrame - 4) / 9) ** 2;
  }

  const pullback = activePower * 0.19;
  const contact = isStriking ? shotCuePosition.spin : spin;
  const side = contact.x * 0.011;
  const px = cue.x - Math.sin(activeAngle)*side;
  const pz = cue.z + Math.cos(activeAngle)*side;
  const { tipOffset, tipY, elevation } = cueClearance(px,pz,activeAngle,pullback,contact.y);

  // Aiming ray
  const hit = castAimRay(cue, activeAngle, balls);

  const aimLine = [
    [cue.x, BALL_RADIUS, cue.z],
    [hit.cx, BALL_RADIUS, hit.cz],
  ];

  return (
    <group>
      {/* ── Cue stick body ─────────────────────────────────────────── */}
      <group
        position={[px, tipY, pz]}
        rotation={[0, -activeAngle, -elevation]}
      >
        <group position={[-tipOffset, 0, 0]}>
          {/* Short ivory ferrule and rounded, chalked leather tip. */}
          <mesh position={[-0.0075, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.0056, 0.0053, 0.009, 16]} />
            <meshStandardMaterial color="#e2ded2" roughness={0.47} metalness={0} />
          </mesh>
          <mesh position={[-0.0025, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.0054, 0.0054, 0.0015, 16]} />
            <meshStandardMaterial color="#5c574b" roughness={0.95} />
          </mesh>
          <mesh position={[0.0005, 0, 0]} scale={[0.68, 1, 1]} castShadow>
            <sphereGeometry args={[0.0054, 16, 12]} />
            <meshStandardMaterial color="#41667a" roughness={0.96} metalness={0} />
          </mesh>

          {/* Ash shaft tapers naturally toward the tip. */}
          <mesh position={[-0.526, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.010, 0.0055, 1.028, 16]} />
            <meshStandardMaterial color="#c69b61" roughness={0.62} metalness={0.0} />
          </mesh>

          {/* Fine dark splice and ivory trim at the shaft joint. */}
          <mesh position={[-0.994, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.0097, 0.0097, 0.012, 12]} />
            <meshStandardMaterial color="#2b1a10" roughness={0.58} />
          </mesh>
          {/* Joint collar */}
          <mesh position={[-1.044, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.010, 0.0105, 0.008, 12]} />
            <meshStandardMaterial color="#b9a780" roughness={0.38} metalness={0.5} />
          </mesh>

          {/* Butt (wood/veneer) extending from x = -1.048 to -1.5 (length 0.45) */}
          <mesh position={[-1.273, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.015, 0.0105, 0.45, 16]} />
            <meshStandardMaterial color="#392416" roughness={0.55} metalness={0.0} />
          </mesh>
          <mesh position={[-1.48, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.015, 0.015, 0.038, 12]} />
            <meshStandardMaterial color="#151310" roughness={0.9} />
          </mesh>
        </group>
      </group>

      {/* ── Aiming guides (only visible in Easy Mode) ───────────────── */}
      {difficulty === 'easy' && !computer && isAiming && (
        <>
          {/* ── Aiming guide line (dashed) ──────────────────────────────── */}
          <Line
            points={aimLine}
            color="#ffffff"
            lineWidth={1.2}
            dashed
            dashSize={0.035}
            gapSize={0.025}
            opacity={0.65}
            transparent
          />

          {/* ── Ghost ball at impact point ───────────────────────────────── */}
          <mesh position={[hit.cx, BALL_RADIUS, hit.cz]}>
            <sphereGeometry args={[BALL_RADIUS, 16, 16]} />
            <meshBasicMaterial color="#ffffff" wireframe opacity={0.28} transparent />
          </mesh>

          {/* ── Deflection rays (only when hitting a ball) ──────────────── */}
          {hit.type === 'ball' && (() => {
            const L = 0.3;
            return (
              <>
                {/* Target ball path */}
                <Line
                  points={[
                    [hit.ball.x, BALL_RADIUS, hit.ball.z],
                    [hit.ball.x + hit.targetDeflectX * L, BALL_RADIUS, hit.ball.z + hit.targetDeflectZ * L],
                  ]}
                  color="#ff3b30"
                  lineWidth={1.8}
                  opacity={0.75}
                  transparent
                />
                {/* Cue ball rebound path */}
                <Line
                  points={[
                    [hit.cx, BALL_RADIUS, hit.cz],
                    [hit.cx + hit.cueDeflectX * L, BALL_RADIUS, hit.cz + hit.cueDeflectZ * L],
                  ]}
                  color="#ffd60a"
                  lineWidth={1.8}
                  opacity={0.75}
                  transparent
                />
              </>
            );
          })()}
        </>
      )}
    </group>
  );
}
