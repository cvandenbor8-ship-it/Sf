import * as THREE from 'three';

export type ContainerColorway = 'blue' | 'rustRed' | 'olive' | 'ochre';

export interface ContainerUnitSpec {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  rotated90: boolean; // true = long axis along Z
  color: ContainerColorway;
  serial: string;
}

/**
 * Complete, UV-verified inventory of all 15 individual 20ft shipping containers
 * inside the authentic classic Shanghai GLTF mesh (including stacked pairs,
 * flatbed-truck loads, east dock, north basin, AND indoor/building stacks).
 */
export const SHANGHAI_CONTAINERS: ContainerUnitSpec[] = [
  // Mid yard flatbed truck (1)
  { id: 'truck-mid', minX: 8.15, maxX: 14.24, minY: 3.48, maxY: 6.53, minZ: 16.13, maxZ: 19.18, rotated90: false, color: 'blue', serial: 'SFCU 402819 4' },
  // Mid yard stack (2) — blue bottom, weathered rust-red top
  { id: 'stack-mid-lo', minX: 10.16, maxX: 13.21, minY: 2.51, maxY: 5.56, minZ: 0.0, maxZ: 6.1, rotated90: true, color: 'blue', serial: 'SHGH 881042 1' },
  { id: 'stack-mid-hi', minX: 10.16, maxX: 13.21, minY: 5.56, maxY: 8.61, minZ: 0.0, maxZ: 6.1, rotated90: true, color: 'rustRed', serial: 'COSU 772905 3' },
  // East dock single (1) — olive
  { id: 'east-single', minX: 32.51, maxX: 35.56, minY: 2.51, maxY: 5.56, minZ: 13.92, maxZ: 20.02, rotated90: true, color: 'olive', serial: 'HLXU 204618 9' },
  // East-mid stack against building wall (2) — the exact grey stack from screenshot!
  { id: 'east-mid-lo', minX: 19.61, maxX: 22.66, minY: 2.51, maxY: 5.56, minZ: 14.22, maxZ: 20.32, rotated90: true, color: 'olive', serial: 'MSCU 631490 2' },
  { id: 'east-mid-hi', minX: 19.61, maxX: 22.66, minY: 5.56, maxY: 8.61, minZ: 14.22, maxZ: 20.32, rotated90: true, color: 'blue', serial: 'OOCU 945311 6' },
  // South flatbed truck (1) — rust-red
  { id: 'truck-south', minX: 25.87, maxX: 31.97, minY: 3.48, maxY: 6.53, minZ: 67.04, maxZ: 70.09, rotated90: false, color: 'rustRed', serial: 'MAEU 519234 7' },
  // North basin single (1) — blue
  { id: 'single-north', minX: -9.65, maxX: -3.56, minY: 2.51, maxY: 5.56, minZ: -28.75, maxZ: -25.7, rotated90: false, color: 'blue', serial: 'CMAU 318022 5' },
  // North basin cluster (3) — 2 bottom side-by-side + 1 top
  { id: 'north-c1', minX: -0.43, maxX: 5.66, minY: 2.51, maxY: 5.56, minZ: -37.29, maxZ: -34.24, rotated90: false, color: 'rustRed', serial: 'EVRU 612094 8' },
  { id: 'north-c2', minX: -0.43, maxX: 5.66, minY: 2.51, maxY: 5.56, minZ: -40.34, maxZ: -37.29, rotated90: false, color: 'olive', serial: 'YMLU 805113 4' },
  { id: 'north-c3', minX: -0.43, maxX: 5.66, minY: 5.56, maxY: 8.61, minZ: -40.34, maxZ: -37.29, rotated90: false, color: 'ochre', serial: 'HAPG 442917 0' },
  // Warehouse / building interior cluster (3) — distinct varied colors
  { id: 'bldg-c1', minX: 0.0, maxX: 3.05, minY: 2.51, maxY: 5.56, minZ: -20.32, maxZ: -14.22, rotated90: true, color: 'olive', serial: 'ZIMU 291085 6' },
  { id: 'bldg-c2', minX: 0.0, maxX: 3.05, minY: 5.56, maxY: 8.61, minZ: -20.32, maxZ: -14.22, rotated90: true, color: 'rustRed', serial: 'NYKU 774208 2' },
  { id: 'bldg-c3', minX: 3.05, maxX: 6.1, minY: 2.51, maxY: 5.56, minZ: -20.32, maxZ: -14.22, rotated90: true, color: 'ochre', serial: 'KLINE 55091 3' },
  // West courtyard stack (2) — blue bottom, weathered ochre top
  { id: 'stack-west-lo', minX: -35.56, maxX: -32.51, minY: 2.51, maxY: 5.56, minZ: 24.38, maxZ: 30.48, rotated90: true, color: 'blue', serial: 'APLU 109482 7' },
  { id: 'stack-west-hi', minX: -35.56, maxX: -32.51, minY: 5.56, maxY: 8.61, minZ: 24.38, maxZ: 30.48, rotated90: true, color: 'rustRed', serial: 'ONEU 667410 1' },
];

const PALETTES: Record<ContainerColorway, { base: string; mid: string; dark: string; patch: string; groove: number; frame: number }> = {
  blue: {
    base: '#284a80',
    mid: '#1f3b68',
    dark: '#142747',
    patch: '#335993',
    groove: 0x132645,
    frame: 0x203c68,
  },
  rustRed: {
    base: '#7a332a',
    mid: '#612720',
    dark: '#3d1712',
    patch: '#8f4136',
    groove: 0x3b1813,
    frame: 0x5c261f,
  },
  olive: {
    base: '#46544e',
    mid: '#35423d',
    dark: '#222b27',
    patch: '#53645c',
    groove: 0x222c28,
    frame: 0x394540,
  },
  ochre: {
    base: '#9b7b38',
    mid: '#7d612a',
    dark: '#4f3c18',
    patch: '#b08e45',
    groove: 0x4d3a18,
    frame: 0x735927,
  },
};

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/**
 * Generates high-detail 1024x512 weathered painted corrugated cargo steel PBR maps:
 * - Fine vertical trapezoidal corrugation shadows & ridge highlights
 * - Heavy top-down orange/brown rust bleeding & wet rain streaks
 * - Repainted patch rectangles (authentic used shipping container history)
 * - Lower-skirt mud/salt grime, bare-steel chipped scratches & forklift scuffs
 */
function createWeatheredSteelTextures(aniso: number, palette: { base: string; mid: string; dark: string; patch: string }, seed: number) {
  const w = 1024;
  const h = 512;
  const [ac, a] = makeCanvas(w, h);
  const [bc, b] = makeCanvas(w, h);
  const [rc, r] = makeCanvas(w, h);

  // Sun-faded chalky top -> richer mid -> dark wet grime base
  const bg = a.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, palette.base);
  bg.addColorStop(0.22, palette.mid);
  bg.addColorStop(0.8, palette.mid);
  bg.addColorStop(1, palette.dark);
  a.fillStyle = bg;
  a.fillRect(0, 0, w, h);

  b.fillStyle = '#808080';
  b.fillRect(0, 0, w, h);
  r.fillStyle = '#b4b4b4'; // weathered matte paint, NOT plastic glossy!
  r.fillRect(0, 0, w, h);

  // Ghosted repainted maintenance patches (subtle color variation!)
  for (let i = 0; i < 6; i++) {
    const px = hash2(i + seed, 9) * (w - 180);
    const py = 50 + hash2(i + seed, 10) * (h - 160);
    const pw = 65 + hash2(i + seed, 11) * 140;
    const ph = 40 + hash2(i + seed, 12) * 110;
    a.fillStyle = palette.patch;
    a.globalAlpha = 0.24;
    a.fillRect(px, py, pw, ph);
    a.globalAlpha = 1;
  }

  // Fine industrial corrugation sheet shading baked into albedo + bump
  const ribCount = 34;
  const ribW = w / ribCount;
  for (let i = 0; i < ribCount; i++) {
    const x = i * ribW;
    const g = a.createLinearGradient(x, 0, x + ribW, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.34)');
    g.addColorStop(0.18, 'rgba(255,255,255,0.08)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    g.addColorStop(0.82, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0.34)');
    a.fillStyle = g;
    a.fillRect(x, 0, ribW, h);

    const bgGrad = b.createLinearGradient(x, 0, x + ribW, 0);
    bgGrad.addColorStop(0, '#363636');
    bgGrad.addColorStop(0.22, '#cfcfcf');
    bgGrad.addColorStop(0.76, '#d4d4d4');
    bgGrad.addColorStop(1, '#363636');
    b.fillStyle = bgGrad;
    b.fillRect(x, 0, ribW, h);
  }

  // Heavy harbor rain drips & rust streaks bleeding down from top rail
  for (let i = 0; i < 420; i++) {
    const x = hash2(i + seed, 1) * w;
    const sw = 1.2 + hash2(i + seed, 2) * 8;
    const sh = 35 + hash2(i + seed, 3) * 320;
    const y = hash2(i + seed, 4) < 0.55 ? 0 : hash2(i + seed, 5) * h * 0.6;
    const isRust = hash2(i + seed, 6) < 0.42;
    const alpha = 0.08 + hash2(i + seed, 7) * 0.24;
    a.fillStyle = isRust
      ? `rgba(${104 + Math.floor(hash2(i, 8) * 36)}, ${52 + Math.floor(hash2(i, 8) * 20)}, 24, ${alpha})`
      : `rgba(14, 16, 18, ${alpha * 0.72})`;
    a.fillRect(x, y, sw, sh);

    if (isRust) {
      r.fillStyle = `rgba(235,235,235,${alpha * 0.9})`; // rust is dead-matte rough
      r.fillRect(x, y, sw, sh);
    }
  }

  // Lower skirt grime, sea-salt fade & rust patches
  for (let i = 0; i < 240; i++) {
    const x = hash2(i + seed, 21) * w;
    const y = h * 0.66 + hash2(i + seed, 22) * h * 0.34;
    const rad = 10 + hash2(i + seed, 23) * 42;
    const isRust = hash2(i + seed, 24) < 0.6;
    const grad = a.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, isRust ? 'rgba(98,48,24,0.34)' : 'rgba(26,28,28,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = grad;
    a.beginPath();
    a.arc(x, y, rad, 0, Math.PI * 2);
    a.fill();
  }

  // Bare-metal scrapes & chipped paint gouges (realistic forklift/crane wear!)
  for (let i = 0; i < 190; i++) {
    const x = hash2(i + seed, 31) * w;
    const y = hash2(i + seed, 32) * h;
    const len = 8 + hash2(i + seed, 33) * 44;
    const ang = (hash2(i + seed, 34) - 0.5) * 0.55;
    a.strokeStyle = hash2(i, 35) > 0.35 ? 'rgba(132,138,142,0.42)' : 'rgba(84,42,22,0.52)';
    a.lineWidth = 1.0 + hash2(i, 36) * 2.0;
    a.beginPath();
    a.moveTo(x, y);
    a.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    a.stroke();

    b.strokeStyle = 'rgba(245,245,245,0.45)';
    b.beginPath();
    b.moveTo(x, y);
    b.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    b.stroke();

    r.strokeStyle = 'rgba(85,85,85,0.65)';
    r.beginPath();
    r.moveTo(x, y);
    r.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    r.stroke();
  }

  // Micro surface speckling/pitting
  for (let i = 0; i < 900; i++) {
    const x = hash2(i + seed, 41) * w;
    const y = hash2(i + seed, 42) * h;
    a.fillStyle = hash2(i, 43) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
    a.fillRect(x, y, 3, 3);
  }

  const wrap = (c: HTMLCanvasElement, color: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = Math.min(16, aniso);
    t.needsUpdate = true;
    return t;
  };
  return { map: wrap(ac, true), bumpMap: wrap(bc, false), roughnessMap: wrap(rc, false) };
}

function createWeatheredHazardTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 48);
  ctx.fillStyle = '#c9a124'; // aged dull caution yellow (not neon)
  ctx.fillRect(0, 0, 256, 48);
  ctx.fillStyle = '#1c1d1f';
  for (let x = -48; x < 304; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 48);
    ctx.lineTo(x + 18, 48);
    ctx.lineTo(x + 36, 0);
    ctx.lineTo(x + 18, 0);
    ctx.closePath();
    ctx.fill();
  }
  // Scuffs & peeling grime over tape
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(42,28,18,0.42)' : 'rgba(120,126,132,0.32)';
    ctx.fillRect(hash2(i, 51) * 256, hash2(i, 52) * 48, 4 + hash2(i, 53) * 14, 2 + hash2(i, 54) * 10);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(16, aniso);
  t.needsUpdate = true;
  return t;
}

function createStencilDecalTexture(aniso: number, serial: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(218, 222, 224, 0.72)';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(serial, 14, 42);
  ctx.font = 'bold 14px monospace';
  ctx.fillText('22G1  MAX GR. 30,480 KG', 14, 72);
  ctx.fillText('TARE   2,230 KG  67.6 CU.M', 14, 96);
  // Subtle wear/chipping on painted letters
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.3 + hash2(i, 61) * 0.5})`;
    ctx.fillRect(hash2(i, 62) * 256, hash2(i, 63) * 128, 3 + hash2(i, 64) * 9, 2 + hash2(i, 65) * 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(16, aniso);
  t.needsUpdate = true;
  return t;
}

interface ColorMaterialBundle {
  panel: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  groove: THREE.MeshStandardMaterial;
}

export interface ContainerAssetPack {
  bundles: Record<ContainerColorway, ColorMaterialBundle>;
  darkPocket: THREE.MeshStandardMaterial;
  rustHardware: THREE.MeshStandardMaterial;
  hazardMat: THREE.MeshStandardMaterial;
  rubberSeal: THREE.MeshStandardMaterial;
  aniso: number;
}

export function createContainerAssetPack(aniso: number): ContainerAssetPack {
  const haz = createWeatheredHazardTexture(aniso);
  const bundles = {} as Record<ContainerColorway, ColorMaterialBundle>;
  let seed = 10;
  for (const key of Object.keys(PALETTES) as ContainerColorway[]) {
    const pal = PALETTES[key];
    const tex = createWeatheredSteelTextures(aniso, pal, seed);
    seed += 37;
    bundles[key] = {
      panel: new THREE.MeshStandardMaterial({
        map: tex.map,
        bumpMap: tex.bumpMap,
        bumpScale: 0.085,
        roughnessMap: tex.roughnessMap,
        roughness: 0.84,
        metalness: 0.38,
        envMapIntensity: 0.85,
      }),
      frame: new THREE.MeshStandardMaterial({
        color: pal.frame,
        bumpMap: tex.bumpMap,
        bumpScale: 0.028,
        roughnessMap: tex.roughnessMap,
        roughness: 0.78,
        metalness: 0.44,
        envMapIntensity: 0.9,
      }),
      groove: new THREE.MeshStandardMaterial({
        color: pal.groove,
        roughness: 0.9,
        metalness: 0.32,
      }),
    };
  }

  return {
    bundles,
    darkPocket: new THREE.MeshStandardMaterial({
      color: 0x0d0f12,
      roughness: 0.95,
      metalness: 0.08,
    }),
    rustHardware: new THREE.MeshStandardMaterial({
      color: 0x6f6860,
      roughness: 0.62,
      metalness: 0.72,
      envMapIntensity: 1.0,
    }),
    hazardMat: new THREE.MeshStandardMaterial({
      map: haz,
      roughness: 0.85,
      metalness: 0.05,
    }),
    rubberSeal: new THREE.MeshStandardMaterial({
      color: 0x1a1c1e,
      roughness: 0.95,
      metalness: 0.04,
    }),
    aniso,
  };
}

/**
 * Builds a realistic weathered 20ft corrugated steel shipping container:
 * - High-relief baked corrugated painted steel panels + fine-pitch 3D ribs (zero Lego look!)
 * - Heavy box-steel corner posts, rails, ISO corner castings & recessed twist-lock holes
 * - Weathered peeling hazard warning stripes, dark forklift pockets & upper lashing rings
 * - Double cargo doors w/ 4 rusted steel locking bars, cam keepers, handles, gasket & chipped ISO stencils
 */
export function buildSingleContainer(
  length: number,
  height: number,
  width: number,
  pack: ContainerAssetPack,
  color: ContainerColorway,
  serial: string,
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const mat = pack.bundles[color];
  const railH = 0.15;
  const postW = 0.155;

  // Main weathered corrugated hull (carries the high-res 1024x512 rust/scratch/corrugation PBR maps!)
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(length - postW * 0.55, height - railH * 0.55, width - 0.05),
    mat.panel
  );
  hull.castShadow = castShadow;
  hull.receiveShadow = true;
  g.add(hull);

  // Structural corner posts + ISO corner castings with recessed twist-lock holes
  const postGeo = new THREE.BoxGeometry(postW, height, postW);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, mat.frame);
      post.position.set(sx * (length / 2 - postW / 2), 0, sz * (width / 2 - postW / 2));
      post.castShadow = castShadow;
      post.receiveShadow = true;
      g.add(post);

      for (const sy of [-1, 1]) {
        const castBlock = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.145, 0.185), mat.frame);
        castBlock.position.set(sx * (length / 2 - 0.088), sy * (height / 2 - 0.068), sz * (width / 2 - 0.088));
        g.add(castBlock);
        const lockHole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.036, 0.06), pack.darkPocket);
        lockHole.position.set(sx * (length / 2 - 0.088), sy * (height / 2 - 0.068), sz * (width / 2 - 0.002));
        g.add(lockHole);
      }
    }
  }

  // Top & bottom horizontal side & end steel frame rails
  const sideRailGeo = new THREE.BoxGeometry(length - postW * 0.4, railH, 0.12);
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rail = new THREE.Mesh(sideRailGeo, mat.frame);
      rail.position.set(0, sy * (height / 2 - railH / 2), sz * (width / 2 - 0.056));
      rail.receiveShadow = true;
      g.add(rail);
    }
  }
  const endRailGeo = new THREE.BoxGeometry(0.12, railH, width - postW * 0.4);
  for (const sy of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(endRailGeo, mat.frame);
      rail.position.set(sx * (length / 2 - 0.056), sy * (height / 2 - railH / 2), 0);
      g.add(rail);
    }
  }

  // Subtle fine-pitch 3D steel seam ridges + upper lashing rings + weathered hazard tape + fork pockets
  const sideInnerLen = length - postW * 2.05;
  const ridgeCount = 34;
  const step = sideInnerLen / ridgeCount;
  const ribH = height - railH * 2.04;
  const ridgeGeo = new THREE.BoxGeometry(step * 0.46, ribH, 0.038);
  const hookGeo = new THREE.BoxGeometry(0.022, 0.062, 0.034);

  for (const sz of [-1, 1]) {
    for (let i = 0; i < ridgeCount; i++) {
      const rx = -sideInnerLen / 2 + step * (i + 0.5);
      const ridge = new THREE.Mesh(ridgeGeo, mat.panel);
      ridge.position.set(rx, 0, sz * (width / 2 - 0.018));
      ridge.receiveShadow = true;
      g.add(ridge);

      if (i % 4 === 2) {
        const hook = new THREE.Mesh(hookGeo, pack.rustHardware);
        hook.position.set(rx, height * 0.25, sz * (width / 2 + 0.008));
        g.add(hook);
      }
    }

    // Weathered yellow/black caution stripes on top rail corners
    const hazGeo = new THREE.PlaneGeometry(0.54, 0.092);
    for (const sx of [-1, 1]) {
      const haz = new THREE.Mesh(hazGeo, pack.hazardMat);
      haz.position.set(sx * (length / 2 - 0.52), height / 2 - railH * 0.52, sz * (width / 2 + 0.006));
      if (sz === -1) haz.rotation.y = Math.PI;
      g.add(haz);
    }

    // Twin recessed forklift pockets along lower skirt rail
    const pocketGeo = new THREE.BoxGeometry(0.58, 0.096, 0.05);
    for (const px of [-length * 0.16, length * 0.16]) {
      const pocket = new THREE.Mesh(pocketGeo, pack.darkPocket);
      pocket.position.set(px, -height / 2 + railH * 0.48, sz * (width / 2 - 0.012));
      g.add(pocket);
    }

    // Side stenciled serial markings near upper-right edge
    const sideStMat = new THREE.MeshBasicMaterial({
      map: createStencilDecalTexture(pack.aniso, serial),
      transparent: true,
      depthWrite: false,
    });
    const st = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), sideStMat);
    st.position.set(length * 0.34 * sz, height * 0.2, sz * (width / 2 + 0.008));
    if (sz === -1) st.rotation.y = Math.PI;
    g.add(st);
  }

  // Closed end (-X): subtle fine-pitch vertical ridges
  const endInnerW = width - postW * 2.0;
  const endCount = 15;
  const endStep = endInnerW / endCount;
  const endRidgeGeo = new THREE.BoxGeometry(0.038, ribH, endStep * 0.46);
  for (let i = 0; i < endCount; i++) {
    const rz = -endInnerW / 2 + endStep * (i + 0.5);
    const rib = new THREE.Mesh(endRidgeGeo, mat.panel);
    rib.position.set(-length / 2 + 0.018, 0, rz);
    rib.receiveShadow = true;
    g.add(rib);
  }

  // Door end (+X): twin cargo doors, black rubber gasket, 4 rusted locking bars, cam keepers & stencils
  const doorFaceX = length / 2 - 0.025;
  const gasket = new THREE.Mesh(new THREE.BoxGeometry(0.06, ribH, 0.042), pack.rubberSeal);
  gasket.position.set(doorFaceX + 0.006, 0, 0);
  g.add(gasket);

  const barGeo = new THREE.CylinderGeometry(0.018, 0.018, ribH * 0.96, 8);
  for (const bz of [-0.92, -0.34, 0.34, 0.92]) {
    const bar = new THREE.Mesh(barGeo, pack.rustHardware);
    bar.position.set(doorFaceX + 0.052, 0, bz);
    g.add(bar);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.046, 0.14), pack.rustHardware);
    handle.position.set(doorFaceX + 0.072, -0.38, bz + (bz > 0 ? -0.06 : 0.06));
    g.add(handle);
    for (const cy of [-ribH * 0.45, 0, ribH * 0.45]) {
      const cam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.062, 0.048), pack.rustHardware);
      cam.position.set(doorFaceX + 0.042, cy, bz);
      g.add(cam);
    }
  }

  const endStMat = new THREE.MeshBasicMaterial({
    map: createStencilDecalTexture(pack.aniso, serial),
    transparent: true,
    depthWrite: false,
  });
  const endSt = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.46), endStMat);
  endSt.position.set(doorFaceX + 0.036, height * 0.28, -endInnerW * 0.24);
  endSt.rotation.y = Math.PI / 2;
  g.add(endSt);

  return g;
}

/**
 * Removes ONLY the old flat shipping-container triangles from a visual BufferGeometry
 * clone by matching BOTH container bounding boxes AND container texture-atlas UV tiles.
 * Adjacent wooden building walls sharing a face plane stay 100% intact!
 */
export function stripClassicContainerTriangles(srcGeo: THREE.BufferGeometry, worldMatrix: THREE.Matrix4): THREE.BufferGeometry {
  const geo = srcGeo.clone();
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const idx = geo.getIndex();
  if (!pos || !idx) return geo;

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const pad = 0.09;

  const isContainerUv = (u: number, v: number): boolean => {
    // Classic Shanghai atlas container tiles ONLY (grey/olive sides, doors & BOTH roofs up to v=0.568).
    // Concrete floors sit at v >= 0.58 and wooden building walls at u < 0.45 so they stay 100% intact!
    return u >= 0.71 && u <= 0.998 && ((v >= 0.0 && v <= 0.32) || (v >= 0.33 && v <= 0.568));
  };

  const insideAny = (v: THREE.Vector3): boolean => {
    for (const c of SHANGHAI_CONTAINERS) {
      if (
        v.x >= c.minX - pad && v.x <= c.maxX + pad &&
        v.y >= c.minY - 0.04 && v.y <= c.maxY + pad &&
        v.z >= c.minZ - pad && v.z <= c.maxZ + pad
      ) {
        return true;
      }
    }
    return false;
  };

  const kept: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const i0 = idx.getX(i);
    const i1 = idx.getX(i + 1);
    const i2 = idx.getX(i + 2);
    va.fromBufferAttribute(pos, i0).applyMatrix4(worldMatrix);
    vb.fromBufferAttribute(pos, i1).applyMatrix4(worldMatrix);
    vc.fromBufferAttribute(pos, i2).applyMatrix4(worldMatrix);

    if (insideAny(va) && insideAny(vb) && insideAny(vc)) {
      if (!uv) continue;
      const cu = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
      const cv = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
      // Preserve wooden building walls (uv ~ 0.19..0.45, 0.58..0.72) that touch container edges!
      if (isContainerUv(cu, cv)) continue;
    }
    kept.push(i0, i1, i2);
  }

  geo.setIndex(kept);
  return geo;
}

/**
 * Builds all 16 weathered multi-color 20ft Shanghai shipping containers aligned
 * millimeter-perfectly onto the original classic map placements.
 */
export function buildShanghaiBlueContainers(aniso: number, castShadow: boolean): THREE.Group {
  const pack = createContainerAssetPack(aniso);
  const root = new THREE.Group();
  root.name = 'remastered-containers';

  for (const spec of SHANGHAI_CONTAINERS) {
    const wx = spec.maxX - spec.minX;
    const wy = spec.maxY - spec.minY;
    const wz = spec.maxZ - spec.minZ;
    const cx = (spec.minX + spec.maxX) / 2;
    const cz = (spec.minZ + spec.maxZ) / 2;
    const length = (spec.rotated90 ? wz : wx) + 0.022;
    const width = (spec.rotated90 ? wx : wz) + 0.022;
    const height = wy + 0.016;

    const box = buildSingleContainer(length, height, width, pack, spec.color, spec.serial, castShadow);
    box.position.set(cx, spec.minY + height * 0.5, cz);
    if (spec.rotated90) box.rotation.y = Math.PI / 2;
    root.add(box);
  }

  return root;
}
