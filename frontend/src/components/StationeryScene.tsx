import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

type StationerySceneProps = { onComplete: () => void; onActivate?: () => void; onCollectionSelect?: (category: string) => void; onCollectionHover?: (category: string | null) => void; kitOpen?: boolean };
type PageRig = { pivot: THREE.Group; start: number; mesh: THREE.Mesh | null };

const pixelObjects = [
  { name: 'notebook', category: 'Archival Paper', pixels: ['.XXXXXX.','XXBBBBXX','XXBYBBXX','XXBYBBXX','XXBBBBXX','XXBBBBXX','XXBBBBXX','.XXXXXX.'] },
  { name: 'pencil', category: 'Fine Writing', pixels: ['......XX','.....XYY','....XYYX','...XBBX.','..XBBX..','.XBBX...','XBBX....','XX......'] },
  { name: 'scissors', category: 'Studio Tools', pixels: ['XX....XX','XGX..XGX','.XX..XX.','..XXXX..','...XX...','..XBBX..','.XB..BX.','XX....XX'] },
];
const pixelColors: Record<string, string> = { X: '#1A237E', B: '#4D56B0', Y: '#E5B96A', G: '#6E9C81' };

function PixelObject({ pixels, category, onSelect, onHover }: { pixels: string[]; category: string; onSelect?: (category: string) => void; onHover?: (category: string | null) => void }) {
  const [hovered, setHovered] = useState(false);
  const leaveTimer = useRef<number | null>(null);
  useEffect(() => () => { if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current); }, []);

  return <group scale={hovered ? 1.08 : 1}>
    {pixels.flatMap((row, y) => [...row].map((pixel, x) => pixelColors[pixel] ? (
      <mesh key={`${x}-${y}`} position={[(x - 3.5) * 0.12, (7 - y) * 0.12, 0]} onClick={(event) => { event.stopPropagation(); onSelect?.(category); }} onPointerOver={() => { if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current); setHovered(true); onHover?.(category); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { onHover?.(null); if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current); leaveTimer.current = window.setTimeout(() => { setHovered(false); document.body.style.cursor = ''; }, 70); }}>
        <boxGeometry args={[0.12, 0.12, 0.19]} />
        <meshStandardMaterial color={pixelColors[pixel]} emissive={hovered ? '#d89c2b' : '#000000'} emissiveIntensity={hovered ? 1.15 : 0} roughness={0.7} />
      </mesh>
    ) : null))}
    <mesh position={[0, 0, 0.3]} onClick={(event) => { event.stopPropagation(); onSelect?.(category); }} onPointerOver={(event) => { event.stopPropagation(); if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current); setHovered(true); onHover?.(category); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { onHover?.(null); if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current); leaveTimer.current = window.setTimeout(() => { setHovered(false); document.body.style.cursor = ''; }, 70); }}>
      <boxGeometry args={[1.28, 1.28, 0.12]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  </group>;
}

const INTRO_KEY = 'stilo-hero-intro-seen-v16';
const INTRO_DURATION = 10800;

function roundedBookShape(width: number, height: number, radius: number) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function createCoverTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1400;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#20266f';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = 0.12;
    context.strokeStyle = '#aeb4ee';
    context.lineWidth = 1;
    for (let offset = -1400; offset < 1800; offset += 11) {
      context.beginPath();
      context.moveTo(offset, 0);
      context.lineTo(offset + 1400, 1400);
      context.stroke();
    }
    context.globalAlpha = 1;
    context.strokeStyle = '#c79b5b';
    context.lineWidth = 5;
    context.strokeRect(55, 55, 790, 1290);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#e7cb91';
    context.font = '600 105px Georgia, serif';
    context.fillText('Stilo', 450, 700);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createPaperTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1200;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#fbf7ef';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = 'rgba(77, 86, 176, .2)';
    context.lineWidth = 2;
    for (let y = 180; y < 1160; y += 62) {
      context.beginPath();
      context.moveTo(60, y);
      context.lineTo(730, y);
      context.stroke();
    }
    context.strokeStyle = 'rgba(181, 107, 79, .32)';
    context.beginPath();
    context.moveTo(130, 0);
    context.lineTo(130, 1200);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createWritingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1200;
  const context = canvas.getContext('2d');
  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#20266f';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = 'italic 140px Georgia, serif';
    context.fillText('Stilo', 384, 450);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function BookAnimation({ onComplete, onActivate, onCollectionSelect, onCollectionHover, kitOpen = false }: StationerySceneProps) {
  const book = useRef<THREE.Group>(null);
  const coverPivot = useRef<THREE.Group>(null);
  const pen = useRef<THREE.Group>(null);
  const kit = useRef<THREE.Group>(null);
  const stroke = useRef<THREE.LineSegments>(null);
  const writingMaterial = useRef<THREE.MeshStandardMaterial>(null);
  const { camera, size, invalidate } = useThree();
  const startAt = useRef<number | null>(null);
  const frameMetrics = useRef<{ last: number; samples: Record<string, number[]>; reported: boolean }>({ last: 0, samples: { signing: [], closing: [] }, reported: false });
  const finished = useRef(sessionStorage.getItem(INTRO_KEY) === 'true');
  const hover = useRef({ active: false, x: 0, y: 0 });
  const kitAnimationStart = useRef<number | null>(null);
  const lastPageBend = useRef(new WeakMap<THREE.Mesh, number>());
  const collectionHoverTimer = useRef<number | null>(null);
  const pages = useRef<PageRig[]>([]);
  const coverTexture = useMemo(createCoverTexture, []);
  const paperTexture = useMemo(createPaperTexture, []);
  const writingTexture = useMemo(createWritingTexture, []);
  const coverShape = useMemo(() => roundedBookShape(3.04, 4.66, 0.13), []);
  const coverExtrude = useMemo(() => ({ depth: 0.11, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.035, bevelThickness: 0.025, curveSegments: 6 }), []);
  const coverGeometry = useMemo(() => {
    const geometry = new THREE.ExtrudeGeometry(coverShape, coverExtrude);
    geometry.translate(1.52, 0, -0.055);
    return geometry;
  }, [coverShape, coverExtrude]);
  const points = useMemo(() => {
    const strokes = [
      [[-0.72,0.72],[-0.87,0.78],[-0.99,0.70],[-0.96,0.57],[-0.75,0.49],[-0.72,0.37],[-0.85,0.31],[-1.00,0.36]],
      [[-0.55,0.75],[-0.55,0.32],[-0.45,0.31]], [[-0.65,0.60],[-0.45,0.60]],
      [[-0.31,0.58],[-0.31,0.32]], [[-0.31,0.76],[-0.31,0.74]],
      [[-0.12,0.78],[-0.12,0.32],[0.00,0.31]],
      [[0.22,0.58],[0.09,0.54],[0.06,0.42],[0.12,0.32],[0.25,0.32],[0.32,0.43],[0.29,0.54],[0.22,0.58]],
      [[-0.85,-0.30],[-0.64,-0.16],[-0.56,-0.38],[-0.35,-0.22],[-0.22,-0.39],[0.03,-0.20],[0.16,-0.34],[0.37,-0.18],[0.53,-0.29],[0.80,-0.20]],
    ];
    return strokes.slice(-1).map(stroke => new THREE.CatmullRomCurve3(stroke.map(([x,y]) => new THREE.Vector3(x,y,0.18))).getPoints(100));
  }, []);
  const strokeGeometry = useMemo(() => {
    const segments = points.flatMap(path => path.slice(1).flatMap((point, i) => [path[i], point]));
    const geometry = new THREE.BufferGeometry().setFromPoints(segments);
    geometry.setDrawRange(0, 0);
    return geometry;
  }, [points]);
  // Keep the closed book in the open right side of the hero on ultrawide screens.
  // The previous 3.4 world-unit cap pulled it back toward the headline on wide layouts.
  const parkedX = Math.max(2, Math.min(5.8, size.width / size.height * 2.4));
  const handleCollectionHover = (category: string | null) => {
    if (collectionHoverTimer.current !== null) window.clearTimeout(collectionHoverTimer.current);
    if (category) {
      onCollectionHover?.(category);
      return;
    }
    collectionHoverTimer.current = window.setTimeout(() => onCollectionHover?.(null), 110);
  };

  useEffect(() => () => {
    document.body.style.cursor = '';
    if (collectionHoverTimer.current !== null) window.clearTimeout(collectionHoverTimer.current);
    coverTexture.dispose();
    paperTexture.dispose();
    writingTexture.dispose();
    coverGeometry.dispose();
    strokeGeometry.dispose();
  }, [coverTexture, paperTexture, writingTexture, coverGeometry, strokeGeometry]);

  useEffect(() => { kitAnimationStart.current = null; invalidate(); }, [kitOpen, invalidate]);

  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.aspect = size.width / size.height;
      camera.updateProjectionMatrix();
    }
  }, [camera, size]);

  useFrame((state, delta) => {
    if (!book.current || !coverPivot.current) return;
    // Demand rendering can resume after a long pause; limit the first step so
    // pointer interactions and reopening the book do not jump to their target.
    delta = Math.min(delta, 1 / 30);
    const targetY = (kitOpen ? -0.22 : -0.07) + (hover.current.active ? hover.current.x * 0.06 : 0);
    const targetX = (kitOpen ? -0.72 : 0.025) - (hover.current.active ? hover.current.y * 0.05 : 0);
    book.current.rotation.y = THREE.MathUtils.damp(book.current.rotation.y, targetY, 7, delta);
    book.current.rotation.x = THREE.MathUtils.damp(book.current.rotation.x, targetX, 7, delta);
    if (finished.current) {
      const targetCover = kitOpen ? -Math.PI : 0;
      coverPivot.current.rotation.y = THREE.MathUtils.damp(coverPivot.current.rotation.y, targetCover, 5, delta);
      const targetPosition = parkedX + (kitOpen ? 0.75 : 0);
      book.current.position.x = THREE.MathUtils.damp(book.current.position.x, targetPosition, 5, delta);
      const targetScale = kitOpen ? 0.60 : 0.72;
      book.current.scale.setScalar(THREE.MathUtils.damp(book.current.scale.x, targetScale, 5, delta));
      if (pen.current) {
        // Let the pen travel away from the page as the cover closes, then rest beside it.
        const penTargetX = kitOpen ? 2.65 : 2.35;
        pen.current.visible = true;
        pen.current.position.x = THREE.MathUtils.damp(pen.current.position.x, penTargetX, 5, delta);
        pen.current.position.y = THREE.MathUtils.damp(pen.current.position.y, 0.04, 5, delta);
        pen.current.position.z = THREE.MathUtils.damp(pen.current.position.z, 0.54, 5, delta);
        pen.current.rotation.z = THREE.MathUtils.damp(pen.current.rotation.z, -Math.PI / 2, 5, delta);
      }
      if (kit.current) {
        kit.current.visible = kitOpen || kit.current.scale.x > 0.02;
        const kitScale = THREE.MathUtils.damp(kit.current.scale.x, kitOpen ? 1 : 0, 6, delta);
        kit.current.scale.setScalar(kitScale);
        if (kitOpen) {
          if (kitAnimationStart.current === null) kitAnimationStart.current = state.clock.elapsedTime;
          const t = state.clock.elapsedTime - kitAnimationStart.current;
          kit.current.children.forEach((item, index) => {
            item.position.y = Math.sin(t * 4 + index) * 0.05 * Math.max(0, 1 - t / 2);
          });
          if (t < 2) invalidate();
        }
      }
      if (Math.abs(coverPivot.current.rotation.y - targetCover) > 0.002 || Math.abs(book.current.position.x - targetPosition) > 0.002 || Math.abs(book.current.scale.x - targetScale) > 0.002 || (kit.current && Math.abs(kit.current.scale.x - (kitOpen ? 1 : 0)) > 0.002) || Math.abs(book.current.rotation.y - targetY) > 0.002 || Math.abs(book.current.rotation.x - targetX) > 0.002 || (pen.current && (Math.abs(pen.current.position.x - (kitOpen ? 2.65 : 2.35)) > 0.002 || Math.abs(pen.current.position.y - 0.04) > 0.002 || Math.abs(pen.current.rotation.z + Math.PI / 2) > 0.002))) invalidate();
      return;
    }
    if (startAt.current === null) startAt.current = state.clock.elapsedTime;
    const elapsed = (state.clock.elapsedTime - startAt.current) * 1000;
    if (new URLSearchParams(window.location.search).has('measureIntro')) {
      const now = performance.now();
      const metrics = frameMetrics.current;
      const frameMs = metrics.last ? now - metrics.last : 0;
      const phase = elapsed >= 6100 && elapsed < 9000 ? 'signing' : elapsed >= 9000 && elapsed < INTRO_DURATION ? 'closing' : null;
      if (phase && frameMs > 0) metrics.samples[phase].push(frameMs);
      metrics.last = now;
      if (elapsed >= INTRO_DURATION && !metrics.reported) {
        metrics.reported = true;
        for (const [name, samples] of Object.entries(metrics.samples)) {
          const sorted = [...samples].sort((a, b) => a - b);
          const average = samples.reduce((sum, value) => sum + value, 0) / (samples.length || 1);
          console.info('[intro-metrics]', name, JSON.stringify({ frames: samples.length, avgMs: Number(average.toFixed(1)), fps: average ? Number((1000 / average).toFixed(1)) : 0, p95Ms: Number((sorted[Math.floor((sorted.length - 1) * 0.95)] || 0).toFixed(1)), maxMs: Number((sorted[sorted.length - 1] || 0).toFixed(1)), over33ms: samples.filter(value => value > 33.3).length }));
        }
      }
    }
    const ease = (value: number) => {
      const p = THREE.MathUtils.clamp(value, 0, 1);
      return p * p * (3 - 2 * p);
    };
    const mix = (from: number, to: number, amount: number) => THREE.MathUtils.lerp(from, to, ease(amount));

    book.current.position.x = mix(parkedX, 0, elapsed / 1050);
    book.current.position.z = mix(0, 0.45, elapsed / 1050);
    const scale = mix(0.72, 1.02, elapsed / 1050);
    book.current.scale.setScalar(scale);
    coverPivot.current.rotation.y = -Math.PI * ease((elapsed - 950) / 1050);

    pages.current.forEach(({ pivot, start, mesh }) => {
      const progress = ease((elapsed - start) / 650);
      const closing = ease((elapsed - 8800) / 600);
      pivot.rotation.y = -Math.PI * progress * (1 - closing);
      pivot.position.z = 0.14 + Math.sin(progress * Math.PI) * 0.06;
      if (mesh) {
        const position = mesh.geometry.attributes.position;
        const bend = Math.sin(progress * Math.PI) * (1 - closing) * 0.42;
        if (lastPageBend.current.get(mesh) !== bend) {
          for (let i = 0; i < position.count; i++) {
            const u = (position.getX(i) + 1.42) / 2.84;
            position.setZ(i, Math.sin(u * Math.PI) * bend);
          }
          position.needsUpdate = true;
          mesh.geometry.computeVertexNormals();
          lastPageBend.current.set(mesh, bend);
        }
      }
    });

    const titleProgress = ease((elapsed - 5200) / 900);
    const signing = THREE.MathUtils.clamp((elapsed - 6800) / 1400, 0, 1);
    if (writingMaterial.current) writingMaterial.current.opacity = titleProgress;
    // Reveal existing geometry rather than uploading the entire page texture on every frame.
    strokeGeometry.setDrawRange(0, Math.min(100, Math.floor(signing * 100)) * 2);
    if (pen.current && titleProgress > 0) {
      const sample = signing * 100;
      const segment = Math.min(99, Math.floor(sample));
      const transition = ease((elapsed - 6100) / 700);
      const signaturePoint = points[0][segment].clone().lerp(points[0][segment + 1], sample - segment);
      const point = signing > 0 ? signaturePoint : new THREE.Vector3(mix(0.48, points[0][0].x, transition), mix(0.55, points[0][0].y, transition), 0.18);
      pen.current.visible = true;
      pen.current.rotation.z = -0.32;
      pen.current.position.set(point.x + Math.cos(-0.32) * 1.48, point.y + Math.sin(-0.32) * 1.48, point.z);
    }

    const close = ease((elapsed - 8800) / 650);
    if (stroke.current) stroke.current.visible = close < 0.05;
    if (close > 0) coverPivot.current.rotation.y = -Math.PI * (1 - close);
    const returnProgress = ease((elapsed - 9450) / 1350);
    if (returnProgress > 0) {
      book.current.position.x = THREE.MathUtils.lerp(0, parkedX, returnProgress);
      book.current.position.z = THREE.MathUtils.lerp(0.45, 0, returnProgress);
      book.current.scale.setScalar(THREE.MathUtils.lerp(1.02, 0.72, returnProgress));
    }
    // Start moving the pen immediately after signing, independently of the cover.
    if (pen.current && elapsed > 8100) {
      const penReturn = ease((elapsed - 8100) / (INTRO_DURATION - 8100));
      const end = points[0][points[0].length - 1];
      pen.current.position.set(
        THREE.MathUtils.lerp(end.x + Math.cos(-0.32) * 1.48, 2.35, penReturn),
        THREE.MathUtils.lerp(end.y + Math.sin(-0.32) * 1.48, 0.04, penReturn),
        THREE.MathUtils.lerp(end.z, 0.54, penReturn),
      );
      pen.current.rotation.z = THREE.MathUtils.lerp(-0.32, -Math.PI / 2, penReturn);
    }

    if (elapsed >= INTRO_DURATION && !finished.current) {
      finished.current = true;
      onComplete();
    } else if (!finished.current) {
      invalidate();
    }
  });

  return (
    <group
      ref={book}
      position={[parkedX, 0, 0]}
      scale={finished.current ? 0.72 : 1}
      rotation={[0.025, -0.07, 0]}
      onClick={(event) => {
        if (!finished.current) return;
        event.stopPropagation();
        onActivate?.();
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        hover.current.active = true;
        document.body.style.cursor = 'pointer';
        invalidate();
      }}
      onPointerMove={(event) => {
        if (!hover.current.active) return;
        hover.current.x = THREE.MathUtils.clamp(event.point.x / 2, -1, 1);
        hover.current.y = THREE.MathUtils.clamp(event.point.y / 2.5, -1, 1);
        invalidate();
      }}
      onPointerOut={() => {
        hover.current.active = false;
        document.body.style.cursor = '';
        invalidate();
      }}
    >
      <mesh position={[0, 0, -0.16]}>
        <boxGeometry args={[3.04, 4.66, 0.16]} />
        <meshStandardMaterial color="#20266f" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0, -0.04]}>
        <boxGeometry args={[2.9, 4.48, 0.18]} />
        <meshStandardMaterial color="#e9dfce" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0, 0.07]}>
        <boxGeometry args={[2.84, 4.42, 0.025]} />
        <meshStandardMaterial color="#fbf7ef" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0, 0.105]}>
        <planeGeometry args={[2.84, 4.42]} />
        <meshStandardMaterial map={paperTexture} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, 0.13]}>
        <planeGeometry args={[2.84, 4.42]} />
        <meshStandardMaterial ref={writingMaterial} map={writingTexture} transparent opacity={finished.current ? 1 : 0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-1.52, 0, -0.02]}>
        <boxGeometry args={[0.18, 4.62, 0.22]} />
        <meshStandardMaterial color="#18205e" roughness={0.72} />
      </mesh>

      <group ref={coverPivot} position={[-1.52, 0, 0.12]}>
        <mesh geometry={coverGeometry}>
          <meshStandardMaterial color="#20266f" roughness={0.8} />
        </mesh>
        <mesh position={[1.52, 0, 0.086]}>
          <planeGeometry args={[2.88, 4.5]} />
          <meshStandardMaterial map={coverTexture} roughness={0.82} />
        </mesh>
        <mesh position={[1.52, 0, -0.086]} rotation-y={Math.PI}>
          <planeGeometry args={[2.88, 4.5]} />
          <meshStandardMaterial color="#f7f0e4" roughness={0.95} />
        </mesh>
      </group>

      {[0, 1, 2].map((index) => (
        <group
          key={index}
          ref={(node) => {
            if (node) pages.current[index] = { pivot: node, start: 2250 + index * 800, mesh: node.children[0] as THREE.Mesh };
          }}
          position={[-1.42, 0, 0.14 + index * 0.018]}
        >
          <mesh position={[1.42, 0, 0]}>
            <planeGeometry args={[2.84, 4.42, 24, 1]} />
          <meshStandardMaterial map={paperTexture} roughness={0.95} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      <lineSegments ref={stroke} geometry={strokeGeometry} renderOrder={10} frustumCulled={false}>
        <lineBasicMaterial color="#20266f" depthTest={false} />
      </lineSegments>
      <group ref={kit} position={[0, -0.8, 0.32]} scale={0} visible={false}>
        {pixelObjects.map((item, index) => (
          <group key={item.name} position={[(index - 1) * 1.6, 0, index * 0.1]} rotation={[1.0, (index - 1) * 0.08, (index - 1) * -0.1]}>
            <PixelObject pixels={item.pixels} category={item.category} onSelect={onCollectionSelect} onHover={handleCollectionHover} />
          </group>
        ))}
      </group>
      <group ref={pen} visible={finished.current} position={[1.42, -0.18, 0.48]} rotation-z={-0.78}>
        <mesh rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.065, 0.065, 2.4, 12]} />
          <meshStandardMaterial color="#20266f" roughness={0.48} metalness={0.12} />
        </mesh>
        <mesh position={[-1.34, 0, 0]} rotation-z={Math.PI / 2}>
          <coneGeometry args={[0.07, 0.28, 8]} />
          <meshStandardMaterial color="#c79b5b" metalness={0.58} roughness={0.42} />
        </mesh>
        <mesh position={[0.7, 0, 0]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.073, 0.073, 0.09, 12]} />
          <meshStandardMaterial color="#c79b5b" metalness={0.58} roughness={0.42} />
        </mesh>
      </group>
      <mesh position={[-1.12, -2.61, 0.1]} rotation-z={-0.07}>
        <boxGeometry args={[0.075, 0.78, 0.025]} />
        <meshStandardMaterial color="#b56b4f" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.85]}>
        <planeGeometry args={[3.1, 4.8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export default function StationeryScene({ onComplete, onActivate, onCollectionSelect, onCollectionHover, kitOpen }: StationerySceneProps) {
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lowPowerDevice = navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency < 4;
    const smallViewport = window.matchMedia('(max-width: 1023px)').matches;
    if (sessionStorage.getItem(INTRO_KEY) === 'true' || reducedMotion || connection?.saveData || lowPowerDevice || smallViewport) {
      sessionStorage.setItem(INTRO_KEY, 'true');
      onComplete();
    }
  }, [onComplete]);

  return (
    <div className="pointer-events-none absolute inset-0 z-[2] hidden lg:block" aria-hidden="true">
      <div className="pointer-events-auto absolute inset-0">
      <Canvas frameloop="demand" camera={{ position: [0, 0.9, 13.4], fov: 35 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}>
        <ambientLight intensity={1.25} />
        <directionalLight position={[-4, 6, 8]} intensity={2.2} color="#fff0d7" />
        <directionalLight position={[4, -2, 5]} intensity={0.7} color="#aeb4ee" />
        <BookAnimation kitOpen={kitOpen} onActivate={onActivate} onCollectionSelect={onCollectionSelect} onCollectionHover={onCollectionHover} onComplete={() => {
          sessionStorage.setItem(INTRO_KEY, 'true');
          onComplete();
        }} />
      </Canvas>
      </div>
    </div>
  );
}
