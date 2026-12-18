import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../hooks/useGameStore';
import { BALL_RADIUS } from '../physics/engine';
import { interpolationAlpha } from '../physics/renderState';

const _rollAxis = new THREE.Vector3();

export default function Ball({ id, color }) {
  const meshRef = useRef();
  const shadow = useRef();

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const state = useGameStore.getState();
    const ball = state.balls.find(b => b.id === id);
    if (!ball) return;
    const previous = state.gameState === 'moving'
      ? state.renderPreviousBalls?.find(b => b.id === id) : null;
    const alpha = previous ? interpolationAlpha : 1;

    meshRef.current.visible = ball.active;
    meshRef.current.position.set(
      previous ? previous.x + (ball.x - previous.x) * alpha : ball.x,
      (previous ? (previous.y ?? 0) + ((ball.y ?? 0) - (previous.y ?? 0)) * alpha : (ball.y ?? 0)) + BALL_RADIUS,
      previous ? previous.z + (ball.z - previous.z) * alpha : ball.z,
    );
    shadow.current.visible=ball.active && !ball.potting;
    shadow.current.position.set(meshRef.current.position.x,0.00035,meshRef.current.position.z);
    meshRef.current.scale.setScalar(ball.scale ?? 1);

    // Visual rolling rotation (no-slip: ω = v / r)
    const spd = Math.hypot(ball.vx, ball.vz);
    if (spd > 0.001) {
      const omega = spd / BALL_RADIUS;
      _rollAxis.set(-ball.vz, 0, ball.vx).normalize();
      meshRef.current.rotateOnWorldAxis(_rollAxis, omega * Math.min(delta, 0.05));
    }
  });

  return (
    <>
    <mesh ref={shadow} rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[BALL_RADIUS*3,BALL_RADIUS*3]} />
      <shaderMaterial transparent depthWrite={false}
        vertexShader={`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`varying vec2 vUv;void main(){float r=length(vUv-.5);gl_FragColor=vec4(.005,.012,.006,.68*(1.-smoothstep(.05,.48,r)));}`} />
    </mesh>
    <mesh ref={meshRef} castShadow receiveShadow position={[0, -10, 0]}>
      <sphereGeometry args={[BALL_RADIUS, 48, 48]} />
      <meshPhysicalMaterial
        color={color}
        roughness={0.13}
        metalness={0.0}
        clearcoat={0.72}
        clearcoatRoughness={0.12}
        reflectivity={0.6}
        envMapIntensity={0.85}
      />
    </mesh>
    </>
  );
}
