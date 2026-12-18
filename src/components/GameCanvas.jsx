import { useRef, useCallback, useEffect, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore } from '../hooks/useGameStore';
import { BALL_RADIUS } from '../physics/engine';
import { setInterpolationAlpha } from '../physics/renderState';
import Table from './Table';
import ClubRoom from './ClubRoom';
import Ball from './Ball';
import Cue from './Cue';
import {
  playBallCollisionSound,
  playCushionCollisionSound,
  playPocketDropSound,
} from '../utils/audio';

// ─── Physics driver (runs inside R3F frame loop) ─────────────────────────────
function PhysicsController() {
  const accumulator = useRef(0);
  useFrame((_, delta) => {
    if (useGameStore.getState().gameState !== 'moving') {
      accumulator.current = 0;
      setInterpolationAlpha(1);
      return;
    }
    accumulator.current = Math.min(accumulator.current + delta, 0.1);
    const fixedStep = 1 / 60;
    let count = 0;
    while (accumulator.current >= fixedStep && count++ < 6) {
      useGameStore.getState().tickPhysics(fixedStep, {
        ballBall: playBallCollisionSound,
        ballCushion: playCushionCollisionSound,
      });
      accumulator.current -= fixedStep;
    }
    setInterpolationAlpha(accumulator.current / fixedStep);
  });
  return null;
}

// ─── Pocket-drop sound watcher ───────────────────────────────────────────────
function PocketDropWatcher() {
  const balls   = useGameStore(s => s.balls);
  const prevRef = useRef({});

  useEffect(() => {
    balls.forEach(b => {
      if (prevRef.current[b.id] !== false && !b.active && b.id !== 'cue') {
        playPocketDropSound(b.x);
      }
      prevRef.current[b.id] = b.active;
    });
  }, [balls]);

  return null;
}

// ─── Overhead Spotlight with Target pointing straight down ───────────────────
function SpotLightWithTarget({ x }) {
  const [target, setTarget] = useState(null);
  return (
    <group>
      <object3D ref={setTarget} position={[x, 0, 0]} />
      {target && (
        <spotLight
          position={[x, 1.9, 0]}
          target={target}
          angle={0.65}
          penumbra={0.7}
          intensity={6.2}
          decay={2}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0003}
          shadow-camera-near={0.1}
          shadow-camera-far={5}
        />
      )}
    </group>
  );
}

// Low camera follows the cue direction; free mode lets the player orbit at table level.
function CameraController() {
  const { camera } = useThree();
  const posRef = useRef(new THREE.Vector3(-3.2, 0.55, 0));
  const targetRef = useRef(new THREE.Vector3());
  const cameraMode = useGameStore(s => s.cameraMode);

  useEffect(() => {
    camera.position.set(-3.2, 0.55, 0);
    camera.updateProjectionMatrix();
  }, [camera]);

  useEffect(() => {
    if (cameraMode === 'aim') posRef.current.copy(camera.position);
  }, [camera, cameraMode]);

  useFrame(() => {
    const { balls, gameState, cueAngle, cameraMode } = useGameStore.getState();
    if ((cameraMode !== 'aim' || gameState === 'nominating') && gameState !== 'moving') return;
    const cue = balls.find(b => b.id === 'cue');
    if (!cue) return;
    const moving = gameState === 'moving' && useGameStore.getState().shotStrokeFrame>4;
    const distance = moving ? 2.6 : 1.9;
    const height = moving ? 0.7 : 0.42;
    const behind = cueAngle + Math.PI;
    posRef.current.lerp(new THREE.Vector3(
      cue.x + distance * Math.cos(behind), height,
      cue.z + distance * Math.sin(behind),
    ), moving ? 0.04 : 0.06);
    camera.position.copy(posRef.current);
    targetRef.current.lerp(new THREE.Vector3(cue.x, BALL_RADIUS * 0.5, cue.z), 0.1);
    camera.lookAt(targetRef.current);
  });
  return null;
}

// ─── Main canvas + input ─────────────────────────────────────────────────────
export default function GameCanvas() {
  // ── State selectors ──────────────────────────────────────────────────────
  const gameState      = useGameStore(s => s.gameState);
  const cameraMode     = useGameStore(s => s.cameraMode);
  const balls          = useGameStore(s => s.balls);
  const computer = useGameStore(s=>s.mode==='solo' && s.turn===2);
  const placeCueBall   = useGameStore(s => s.placeCueBall);
  const updateCueAngle = useGameStore(s => s.updateCueAngle);
  const startCharging  = useGameStore(s => s.startCharging);
  const stopCharging   = useGameStore(s => s.stopCharging);

  // ── Input tracking refs (never trigger re-renders) ────────────────────────
  const dragRef      = useRef(null); // { mode, startX, startZ, startAngle, startPower }
  const pointerDownRef = useRef(false);

  // ── Pointer handlers on the invisible table plane ─────────────────────────
  const onPointerDown = useCallback((e) => {
    if (gameState !== 'aiming' && gameState !== 'placing') return;
    e.stopPropagation();

    if (gameState === 'placing') {
      placeCueBall(e.point.x, e.point.z);
      return;
    }

    // Record start of aim drag
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startAngle: useGameStore.getState().cueAngle,
      startPower: 0,
      mode: 'angle', // start by rotating angle
    };
    pointerDownRef.current = true;
    e.target.setPointerCapture(e.pointerId);
    startCharging();
  }, [gameState, startCharging, placeCueBall]);

  const onPointerMove = useCallback((e) => {
    if (!pointerDownRef.current || !dragRef.current) return;

    const dy = e.clientY - dragRef.current.startY;
    if (dy > 6 || dragRef.current.mode==='power') {
      dragRef.current.mode='power';
      useGameStore.getState().setPower(Math.max(0,dy-6)/180);
    }
    const dx = e.clientX - dragRef.current.startX;

    // Horizontal drag → orbit aim angle
    const sensitivity = e.shiftKey ? 0.00015 : 0.0035; // radians per pixel
    const newAngle = dragRef.current.startAngle + dx * sensitivity;
    updateCueAngle(newAngle);
  }, [updateCueAngle]);

  const onPointerUp = useCallback(() => {
    if (!pointerDownRef.current) return;
    pointerDownRef.current = false;
    stopCharging();
    if (dragRef.current?.mode==='power') useGameStore.getState().shoot();
    dragRef.current = null;
  }, [stopCharging]);

  // Prevent browser scroll from eating drag events
  useEffect(() => {
    const prevent = (e) => { if (pointerDownRef.current) e.preventDefault(); };
    window.addEventListener('pointermove', prevent, { passive: false });
    return () => window.removeEventListener('pointermove', prevent);
  }, []);

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <Canvas
        shadows
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
        camera={{ position: [-3.2, 0.55, 0], fov: 42, near: 0.01, far: 30 }}
      >
        {/* ── Environment ──────────────────────────────────────────────── */}
        <color attach="background" args={['#0a0d0b']} />
        <fog attach="fog" args={['#101511', 3.8, 12]} />

        {/* ── Lighting ─────────────────────────────────────────────────── */}
        <hemisphereLight args={["#fff8e9","#90705a",0.72]} />

        {/* Three overhead pendant lights — pointing straight down */}
        {[-1.1, 0, 1.1].map((x, i) => (
          <SpotLightWithTarget key={i} x={x} />
        ))}

        {/* ── Camera ───────────────────────────────────────────────────── */}
        <CameraController />
        <OrbitControls
          enabled={(cameraMode === 'free' || gameState === 'nominating') && gameState !== 'moving'}
          target={balls.find(b => b.id === 'cue') ? [balls.find(b => b.id === 'cue').x, BALL_RADIUS * 0.5, balls.find(b => b.id === 'cue').z] : [0, 0, 0]}
          makeDefault
          minPolarAngle={1.05}
          maxPolarAngle={Math.PI / 2 - 0.05}
          minDistance={0.4}
          maxDistance={4.5}
        />

        {/* ── Physics & sounds ─────────────────────────────────────────── */}
        <PhysicsController />
        <PocketDropWatcher />

        {/* ── Scene ────────────────────────────────────────────────────── */}
        <ClubRoom />
        <Table />

        {balls.map(ball => (
          <Ball key={ball.id} id={ball.id} color={ball.color} type={ball.type} />
        ))}

        <Cue />

        {/* ── Invisible interaction plane at cue-ball height (only in aiming/placing and cameraMode === aim) ── */}
        {!computer && cameraMode === 'aim' && ['aiming','placing'].includes(gameState) && (
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, BALL_RADIUS * 0.5, 0]}
            visible={false}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={()=>{pointerDownRef.current=false; dragRef.current=null; stopCharging();}}
          >
            <planeGeometry args={[12, 8]} />
            <meshBasicMaterial />
          </mesh>
        )}
      </Canvas>
    </div>
  );
}
