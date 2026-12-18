import { RoundedBox } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import { POCKETS, CUSHIONS, LX, SZ, CORNER_MOUTH, MIDDLE_MOUTH, CORNER_OFFSET, MIDDLE_OFFSET } from '../physics/engine';

// Re-export constants used outside the engine
const TABLE_W = LX * 2;  // total felt play area width (X)
const TABLE_D = SZ * 2; // total felt play area depth (Z)

// Local +Z points out of the table. The leather runs from the two jaw
// tips around the back of the pocket, leaving the cloth side open.
const railInset = 0.028;
const railWidth = 0.108;
const middleTrim = 0.015;
const leatherBevel = 0.003;

function PocketBack({ pocket }) {
  const { x, z, r, kind } = pocket;
  const yaw = Math.atan2(Math.sign(x), Math.sign(z));
  const profile = useMemo(() => {
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const jaw = CUSHIONS.find(seg => seg.jaw && Math.hypot(seg.x1-x, seg.z1-z) < r+0.001);
    const width = Math.abs((jaw.x2-x)*cos - (jaw.z2-z)*sin);
    const depth = (jaw.x2-x)*sin + (jaw.z2-z)*cos;
    const corner = kind === 'corner';
    const offset = Math.abs(z)-SZ;
    // Project the inner and outer edges of the cut timber into this frame.
    const end = d => corner
      ? [(CORNER_MOUTH+d)/Math.SQRT2, (d-CORNER_MOUTH-2*offset)/Math.SQRT2]
      : [MIDDLE_MOUTH+middleTrim, d-offset];
    const [u,v] = end(railInset);
    const [a,b] = end(railInset+railWidth);
    const shape = new THREE.Shape();
    // The bevel expands into the opening along the vertical face.
    const lip = r + leatherBevel;
    shape.moveTo(-u,v);
    shape.lineTo(-width,depth);
    shape.bezierCurveTo(-width,depth+r*0.78, -r*0.65,lip, 0,lip);
    shape.bezierCurveTo(r*0.65,lip, width,depth+r*0.78, width,depth);
    shape.lineTo(u,v);
    shape.lineTo(a,b);
    const back = r+0.032;
    shape.bezierCurveTo(a,back, a*0.55,back, 0,back);
    shape.bezierCurveTo(-a*0.55,back, -a,back, -a,b);
    shape.closePath();
    return shape;
  }, [x,z,r,kind,yaw]);

  return <group rotation={[0,yaw,0]}>
    <mesh position={[0,0.051,0]} rotation={[Math.PI/2,0,0]} castShadow receiveShadow>
      <extrudeGeometry args={[profile,{depth:0.076,bevelSize:leatherBevel,bevelThickness:0.004,bevelSegments:5,curveSegments:24}]} />
      <meshStandardMaterial color="#99613b" roughness={0.68} />
    </mesh>
  </group>;
}

export default function Table() {
  // ── Canvas-texture felt ───────────────────────────────────────────────────
  const feltTexture = useMemo(() => {
    const W = 2048, H = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Felt background: rich tournament deep green
    ctx.fillStyle = '#14633e';
    ctx.fillRect(0, 0, W, H);

    // Subtle directional nap grain
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0,   'rgba(0,0,0,0.08)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.04)');
    grad.addColorStop(1,   'rgba(0,0,0,0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Fine, deterministic baize variation; the markings are drawn over it below.
    const image = ctx.getImageData(0, 0, W, H);
    let grainSeed = 19347;
    for (let i = 0; i < image.data.length; i += 4) {
      grainSeed ^= grainSeed << 13;
      grainSeed ^= grainSeed >>> 17;
      grainSeed ^= grainSeed << 5;
      const grain = ((grainSeed >>> 0) % 9) - 4;
      image.data[i] = Math.max(0, image.data[i] + grain);
      image.data[i + 1] = Math.max(0, image.data[i + 1] + grain);
      image.data[i + 2] = Math.max(0, image.data[i + 2] + grain);
    }
    ctx.putImageData(image, 0, 0);

    // ── Coordinate transform: world (x,z) → canvas pixels ───────────────
    // World X goes from -1.755 to +1.755 (total 3.51); map to 0..W
    // World Z goes from -0.876 to +0.876 (total 1.752); map to 0..H
    // NOTE: The felt mesh is rotated -π/2 around X, so world-X maps to canvas-X
    //       and world-Z maps to canvas-Y.
    const toC = (worldX, worldZ) => [
      (worldX + 1.755) / 3.51 * W,
      (worldZ + 0.876) / 1.752 * H,
    ];

    // ── Baulk line (at worldX = -1.05) ─────────────────────────────────
    // In canvas coordinates this is a vertical line at a fixed canvas-X
    const [bCx] = toC(-1.05, 0);
    const [, bCy0] = toC(0, -0.876);
    const [, bCy1] = toC(0,  0.876);
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bCx, bCy0);
    ctx.lineTo(bCx, bCy1);
    ctx.stroke();

    // ── "D" semi-circle (opening toward baulk end, i.e., left in canvas) ──
    // Centre of D is on the baulk line at z=0. Radius = 0.292 m
    const [dcx, dcy] = toC(-1.05, 0);
    // Radius in canvas Y pixels (Z-axis)
    const drY = (0.292 / 1.752) * H;
    // The D opens toward the baulk end (lower worldX, lower canvas-X).
    // In canvas coords we draw an arc that bulges to the LEFT (lower canvas-X).
    ctx.beginPath();
    ctx.arc(dcx, dcy, drY, Math.PI * 0.5, Math.PI * 1.5); // left-side arc in canvas (bulging left)
    ctx.stroke();

    // ── Colour spots ────────────────────────────────────────────────────
    const spotsData = [
      { x: -1.05, z:  0.292, color: '#e8c000' },   // yellow (right of D)
      { x: -1.05, z:  0,     color: '#7b4020' },   // brown (centre of D)
      { x: -1.05, z: -0.292, color: '#1a7a1a' },   // green (left of D)
      { x:  0,    z:  0,     color: '#1a3a9a' },   // blue (centre spot)
      { x:  0.89, z:  0,     color: '#e87298' },   // pink
      { x:  1.44, z:  0,     color: '#181818' },   // black
    ];
    spotsData.forEach(({ x, z, color }) => {
      const [cx, cy] = toC(x, z);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 16;
    tex.repeat.set(1 / TABLE_W, 1 / TABLE_D);
    tex.offset.set(0.5, 0.5);
    return tex;
  }, []);


  // Circular notches are sampled from the same capture circles used by physics.
  const feltShape = useMemo(() => {
    const shape = new THREE.Shape();
    const byId = Object.fromEntries(POCKETS.map(pk => [pk.id, pk]));
    const arc = (pk, from, to) => {
      for (let i = 1; i <= 12; i++) {
        const angle = from + (to - from) * i / 12;
        shape.lineTo(pk.x + pk.r * Math.cos(angle), pk.z + pk.r * Math.sin(angle));
      }
    };
    const ca = Math.atan2(CORNER_OFFSET, CORNER_MOUTH + CORNER_OFFSET);
    const ma = Math.atan2(MIDDLE_OFFSET, MIDDLE_MOUTH);
    shape.moveTo(-LX + CORNER_MOUTH, -SZ);
    shape.lineTo(-MIDDLE_MOUTH, -SZ);
    arc(byId.ML, Math.PI - ma, ma);
    shape.lineTo(LX - CORNER_MOUTH, -SZ);
    arc(byId.TL, Math.PI - ca, Math.PI / 2 + ca);
    shape.lineTo(LX, SZ - CORNER_MOUTH);
    arc(byId.TR, 3 * Math.PI / 2 - ca, Math.PI + ca);
    shape.lineTo(MIDDLE_MOUTH, SZ);
    arc(byId.MR, -ma, -Math.PI + ma);
    shape.lineTo(-LX + CORNER_MOUTH, SZ);
    arc(byId.BR, -ca, -Math.PI / 2 + ca);
    shape.lineTo(-LX, -SZ + CORNER_MOUTH);
    arc(byId.BL, Math.PI / 2 - ca, ca);
    shape.closePath();
    return shape;
  }, []);

  const cushionColor = '#125334';
  const woodTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#64331d';
    ctx.fillRect(0, 0, 512, 128);
    let seed = 7351;
    for (let n = 0; n < 90; n++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const y = seed % 128;
      ctx.strokeStyle = n % 4 ? 'rgba(14,5,2,0.11)' : 'rgba(196,130,74,0.12)';
      ctx.lineWidth = 0.4 + (seed % 3) * 0.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(150, y + Math.sin(n) * 3, 330, y - Math.cos(n) * 3, 512, y);
      ctx.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, []);

  return (
    <group>
      {/* ── Outer room floor (snooker hall atmosphere) ────────────────── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.86, 0]} receiveShadow>
        <planeGeometry args={[20, 12]} />
        <meshStandardMaterial color="#272223" roughness={0.95} metalness={0} />
      </mesh>

      {/* ── Table slate bed (green felt playing surface with cutouts) ── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <shapeGeometry args={[feltShape]} />
        <meshStandardMaterial
          map={feltTexture}
          roughness={0.88}
          metalness={0.0}
          color="#ffffff"
        />
      </mesh>

      {/* Recessed leather throats sit below the actual cloth cutouts. */}
      {POCKETS.map(pk => (
        <group key={pk.id} position={[pk.x, 0, pk.z]}>
          <PocketBack pocket={pk} />
          <mesh position={[0, -0.074, 0]}>
            <cylinderGeometry args={[pk.r, pk.r * 0.86, 0.15, 32, 1, true]} />
            <meshStandardMaterial color="#110b06" roughness={1} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.151, 0]}>
            <cylinderGeometry args={[pk.r * 0.87, pk.r * 0.87, 0.004, 32]} />
            <meshBasicMaterial color="#030302" />
          </mesh>
        </group>
      ))}

      {/* Rail noses, jaws and wooden backs share the collision segments. */}
      {CUSHIONS.map((seg, i) => {
        const dx = seg.x2 - seg.x1;
        const dz = seg.z2 - seg.z1;
        const length = Math.hypot(dx, dz);
        const angle = -Math.atan2(dz, dx);
        const x = (seg.x1 + seg.x2) / 2;
        const z = (seg.z1 + seg.z2) / 2;
        const outerX = Math.abs(dx) < 0.0001 ? Math.sign(x) : 0;
        const outerZ = Math.abs(dz) < 0.0001 ? Math.sign(z) : 0;
        // Keep the visible jaw face on the collision line. Put the entire
        // thickness on the timber side, away from the pocket centre.
        let faceX = outerX, faceZ = outerZ;
        if (seg.jaw) {
          const pocket = POCKETS.find(p => Math.hypot(seg.x1-p.x, seg.z1-p.z) < p.r+0.001);
          const sign = Math.sign((x-pocket.x)*(-dz) + (z-pocket.z)*dx);
          faceX = -dz * sign / length;
          faceZ = dx * sign / length;
        }
        // Leave room for the flared middle jaws at the centre ends only.
        const trim = outerZ ? middleTrim : 0;
        const timberLength = length - trim;
        const timberOffset = (outerZ-outerX)*(railInset+railWidth/2);
        return (
          <group key={i}>
            <RoundedBox position={[x + faceX * 0.018, 0.023, z + faceZ * 0.018]}
              rotation={[0, angle, 0]} args={[length, 0.044, 0.036]}
              radius={seg.jaw ? 0.005 : 0.002} smoothness={3} castShadow receiveShadow>
              <meshStandardMaterial color={cushionColor} roughness={0.9} />
            </RoundedBox>
            {!seg.jaw && (
              <mesh position={[x + outerX * 0.005, 0.043, z + outerZ * 0.005]}
                rotation={[0, angle, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.006, 0.006, length, 8]} />
                <meshStandardMaterial color="#175e39" roughness={0.9} />
              </mesh>
            )}
            {!seg.jaw && (
              <group position={[x+Math.sign(x)*trim/2,0,z]} rotation={[0,angle,0]}>
                <RoundedBox position={[0,0.02,timberOffset]}
                  args={[timberLength,0.072,railWidth]} radius={0.006} smoothness={3} castShadow receiveShadow>
                  <meshPhysicalMaterial map={woodTexture} roughness={0.44} clearcoat={0.35} clearcoatRoughness={0.27} />
                </RoundedBox>
                <mesh position={[0,0.0562,(outerZ-outerX)*0.115]}>
                  <boxGeometry args={[timberLength-0.012,0.0006,0.002]} />
                  <meshStandardMaterial color="#bd9054" metalness={0.45} roughness={0.38} />
                </mesh>
                <mesh position={[0,-0.086,(outerZ-outerX)*0.073]} castShadow>
                  <boxGeometry args={[timberLength,0.144,0.11]} />
                  <meshStandardMaterial color="#392013" map={woodTexture} roughness={0.52} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}

      {/* ── Table slate body (the thick wooden cabinet) ────────────────── */}
      <mesh position={[0, -0.25, 0]} receiveShadow castShadow>
        <boxGeometry args={[3.38, 0.48, 1.62]} />
        <meshStandardMaterial color="#281406" roughness={0.35} metalness={0.05} />
      </mesh>

      {/* ── Table legs ───────────────────────────────────────────────── */}
      {[
        [-TABLE_W / 2 + 0.08, -TABLE_D / 2 + 0.08],
        [ TABLE_W / 2 - 0.08, -TABLE_D / 2 + 0.08],
        [-TABLE_W / 2 + 0.08,  TABLE_D / 2 - 0.08],
        [ TABLE_W / 2 - 0.08,  TABLE_D / 2 - 0.08],
        [0, -TABLE_D / 2 + 0.08],
        [0,  TABLE_D / 2 - 0.08],
      ].map(([lx, lz], i) => (
        <mesh key={`leg${i}`} position={[lx, -0.78, lz]} castShadow>
          <cylinderGeometry args={[0.055, 0.045, 1.04, 16]} />
          <meshStandardMaterial color="#1e0d06" roughness={0.3} metalness={0.05} />
        </mesh>
      ))}

    </group>
  );
}
