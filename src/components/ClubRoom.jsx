import { Environment, Lightformer } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';

const halfPi = Math.PI / 2;

// A leather-covered pocket iron wraps around the outside of the opening.
export function PocketIron({ pocket }) {
  const { x, z, r } = pocket;
  const profile = useMemo(() => {
    const shape = new THREE.Shape();
    const lip = r + 0.001;
    const outer = lip + 0.026;
    shape.moveTo(lip, 0);
    shape.absarc(0, 0, lip, 0, Math.PI, false);
    shape.lineTo(-outer, 0);
    shape.absarc(0, 0, outer, Math.PI, 0, true);
    shape.closePath();
    return shape;
  }, [r]);
  return <group rotation={[0,Math.atan2(x && Math.sign(x),Math.sign(z)),0]}>
    <mesh rotation={[halfPi,0,0]} position={[0,0.054,0]} castShadow receiveShadow>
      <extrudeGeometry args={[profile,{depth:0.073,bevelSize:0.002,bevelThickness:0.003,bevelSegments:4,curveSegments:24}]} />
      <meshStandardMaterial color="#744329" roughness={0.65} />
    </mesh>
    <mesh rotation={[halfPi,0,0]} position={[0,0.057,0]}>
      <torusGeometry args={[r+0.019,0.0012,6,48,Math.PI]} />
      <meshStandardMaterial color="#bf9460" roughness={0.75} />
    </mesh>
  </group>;
}

function Wall() {
  return <group position={[0,0,-5.2]}>
    <mesh position={[0,1.15,0]}>
      <planeGeometry args={[10.5,4.2]} />
      <meshStandardMaterial color="#314138" roughness={0.98} />
    </mesh>
    <mesh position={[0,-0.32,0.02]}>
      <boxGeometry args={[10.4,1.1,0.045]} />
      <meshStandardMaterial color="#38251c" />
    </mesh>
    {Array.from({length:17},(_,i)=><mesh key={i} position={[(i-8)*0.63,-0.31,0.055]}>
      <boxGeometry args={[0.043,1.08,0.038]} />
      <meshStandardMaterial color="#583926" />
    </mesh>)}
    <mesh position={[0,0.24,0.055]}>
      <boxGeometry args={[10.4,0.065,0.09]} />
      <meshStandardMaterial color="#724b30" roughness={0.42} />
    </mesh>
    {[-3.15,0,3.15].map(x=><group key={x} position={[x,0.87,0.13]}>
      <mesh><cylinderGeometry args={[0.065,0.088,0.21,20]} />
        <meshBasicMaterial color="#ffe1aa" toneMapped={false} /></mesh>
      {[-0.12,0.12].map(y=><mesh key={y} position={[0,y,0]}>
        <cylinderGeometry args={[0.09,0.09,0.035,20]} />
        <meshStandardMaterial color="#ad8351" metalness={0.55} roughness={0.38} /></mesh>)}
      <mesh position={[0,0,0.005]}>
        <planeGeometry args={[1.85,1.85]} />
        <shaderMaterial transparent depthWrite={false} vertexShader={`varying vec2 vUv;
          void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
          fragmentShader={`varying vec2 vUv;
          void main(){float a=max(0.,1.-2.*length(vUv-.5));gl_FragColor=vec4(1.,.68,.31,.24*a*a*a);}`} />
      </mesh>
    </group>)}
  </group>;
}

export default function ClubRoom() {
  return <>
    {[0,1,2,3].map(i=><group key={i} rotation={[0,i*halfPi,0]}><Wall /></group>)}
    <Environment resolution={128} frames={1} environmentIntensity={0.32}>
      {[-0.43,0.43].map(z=><Lightformer key={z} position={[0,2,z]} rotation={[halfPi,0,0]}
        scale={[3.5,0.26,1]} intensity={5} color="#fff9e9" />)}
      <Lightformer position={[0,0,-4]} scale={[6,0.8,1]} intensity={0.45} color="#e9c69b" />
    </Environment>
  </>;
}
