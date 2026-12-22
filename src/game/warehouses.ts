import * as THREE from 'three';

/**
 * Exact 7×7 GLTF atlas UV bounds for the Shanghai warehouse corrugated walls & roofs:
 * - (0,5) North Warehouse gable roof + vertical end-gables (156 tris, y:10.7..15.2)
 * - (2,4) Main vertical corrugated warehouse walls + roof trim (1056 tris, y:2.5..13.5)
 * - (5,6) Secondary grey vertical corrugated warehouse/shed walls + caps (447 tris, y:2.5..10.3)
 * - (6,4) Top half ONLY (v <= 0.640): horizontal corrugated siding & shed roofs (717 tris; skips 20 door tris below v=0.640!)
 */
const ATLAS_REGIONS: Array<{ u0: number; u1: number; v0: number; v1: number }> = [
  { u0: 0.000, u1: 0.143, v0: 0.714, v1: 0.857 }, // (0,5) North warehouse rusty roof
  { u0: 0.286, u1: 0.429, v0: 0.571, v1: 0.714 }, // (2,4) Main corrugated warehouse walls
  { u0: 0.714, u1: 0.857, v0: 0.857, v1: 1.000 }, // (5,6) Grey vertical corrugated walls
  { u0: 0.857, u1: 1.000, v0: 0.571, v1: 0.640 }, // (6,4) Top corrugated siding & warehouse roofs (keeps door metal below!)
];

/**
 * STRICTLY the 2 warehouses that have shipping containers inside:
 * - North Warehouse (contains single-north, north-c1/c2/c3)
 * - East Warehouse  (contains east-single, east-mid-lo/hi)
 * Every other building on the map is handled by buildings.ts (brick, mossy plaster, cream stucco, ceramic tiles).
 */
export function isInsideTwoContainerWarehouses(cx: number, cz: number): boolean {
  const inNorthWarehouse = cx >= -11.5 && cx <= 11.5 && cz >= -42.0 && cz <= -24.5;
  const inEastWarehouse = cx >= 18.0 && cx <= 37.8 && cz >= 9.0 && cz <= 32.0;
  return inNorthWarehouse || inEastWarehouse;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function fbm2(x: number, y: number): number {
  let v = 0;
  let amp = 0.5;
  let fx = x;
  let fy = y;
  for (let o = 0; o < 4; o++) {
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    v += (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy) * amp;
    fx *= 2.04;
    fy *= 2.07;
    amp *= 0.5;
  }
  return v;
}

function tileableNoise(u: number, v: number, freqX: number, freqY: number, seed: number): number {
  const x = u * freqX;
  const y = v * freqY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const tx = x - ix;
  const ty = y - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const wx = (n: number) => ((n % freqX) + freqX) % freqX;
  const wy = (n: number) => ((n % freqY) + freqY) % freqY;
  const a = hash2(wx(ix) + seed, wy(iy) - seed);
  const b = hash2(wx(ix + 1) + seed, wy(iy) - seed);
  const c = hash2(wx(ix) + seed, wy(iy + 1) - seed);
  const d = hash2(wx(ix + 1) + seed, wy(iy + 1) - seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function tileableFbm(u: number, v: number, fx: number, fy: number, seed: number): number {
  return (
    tileableNoise(u, v, fx, fy, seed) * 0.5 +
    tileableNoise(u, v, fx * 2, fy * 2, seed + 17.3) * 0.25 +
    tileableNoise(u, v, fx * 4, fy * 4, seed + 41.9) * 0.15 +
    tileableNoise(u, v, fx * 8, fy * 8, seed + 73.1) * 0.10
  );
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalizeTex(canvas: HTMLCanvasElement, isColor: boolean, aniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(4, aniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates seamless 1024×1024 weathered vertical corrugated galvanized & rust-streaked steel
 * warehouse wall siding modeled directly on the user's first corrugated wall reference photo:
 * - Wider 5-panel staggered layout across ~8.7m tile (breaks up tiling while keeping ~19cm rib pitch!)
 * - Muted dusty zinc-grey, cool slate-galvanized, warm weathered tin, and subtle peeling chalky patch
 * - Realistic dark oxidized burnt-umber/sienna rust drips streaking down corrugation valleys
 *   (calibrated for golden-hour sunlight so rust never blows out into cartoonish bright orange!)
 */
function createCorrugatedWallMaterial(aniso: number): THREE.MeshStandardMaterial {
  const size = 1024;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);
  const [rc, r] = makeCanvas(size, size);
  const [mc, m] = makeCanvas(size, size);

  const aImg = a.createImageData(size, size);
  const bImg = b.createImageData(size, size);
  const rImg = r.createImageData(size, size);
  const mImg = m.createImageData(size, size);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;
  const md = mImg.data;

  const waves = 44; // ~19.8cm corrugation pitch at wallScale = 0.115
  const lapY = Math.round(size * 0.5);
  const lapShadow = 14;

  // 5 staggered overlapping sheets per tier for organic, non-repetitive warehouse cladding
  const topSplits = [0.0, 0.21, 0.39, 0.62, 0.81, 1.0];
  const botSplits = [0.0, 0.16, 0.44, 0.66, 0.85, 1.0];

  // Muted authentic galvanized zinc panel palettes (close luminance avoids striped zebra look!)
  const topStyles: Array<{ rgb: [number, number, number]; rust: number; whiteLower?: boolean }> = [
    { rgb: [110, 114, 115], rust: 0.08 },
    { rgb: [98, 108, 116], rust: -0.16, whiteLower: true }, // cool blue-grey zinc + faded chalky paint patch
    { rgb: [112, 108, 103], rust: 0.20 },
    { rgb: [104, 107, 108], rust: 0.00 },
    { rgb: [108, 102, 98], rust: 0.26 },
  ];
  const botStyles: Array<{ rgb: [number, number, number]; rust: number }> = [
    { rgb: [106, 101, 96], rust: 0.24 },
    { rgb: [112, 110, 107], rust: 0.02 },
    { rgb: [96, 108, 116], rust: -0.18 },
    { rgb: [108, 104, 99], rust: 0.14 },
    { rgb: [104, 108, 110], rust: -0.04 },
  ];

  const findPanel = (u: number, splits: number[]) => {
    for (let p = 0; p < splits.length - 1; p++) {
      if (u >= splits[p] && u <= splits[p + 1]) {
        return {
          idx: p,
          distLeft: (u - splits[p]) * size,
          distRight: (splits[p + 1] - u) * size,
        };
      }
    }
    return { idx: 0, distLeft: 0, distRight: size };
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const isTopTier = y < lapY;
    const tierV = isTopTier ? y / lapY : (y - lapY) / (size - lapY);
    const distBelowLap = isTopTier ? 999 : y - lapY;
    const distAboveLap = isTopTier ? lapY - y : 999;
    const splits = isTopTier ? topSplits : botSplits;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = (y * size + x) * 4;
      const panel = findPanel(u, splits);
      const style = isTopTier ? topStyles[panel.idx] : botStyles[panel.idx];

      // Deep crisp vertical corrugation wave
      const phase = u * waves * Math.PI * 2;
      const wave = Math.sin(phase);
      const waveSlope = Math.cos(phase);
      const valley = (1 - wave) * 0.5;

      // Multi-scale seamless weathering noise
      const nSpangle = tileableNoise(u, v, 84, 84, 12.4);
      const nMacro = tileableFbm(u, v, 4, 4, 29.7);
      const nStreak = tileableFbm(u, v, 34, 3, 73.1); // Vertical drip streaks
      const nStreakFine = tileableFbm(u, v, 72, 6, 117.3);
      const nPeel = tileableFbm(u, v, 16, 16, 151.9);
      const nSoot = tileableFbm(u, v, 5, 3, 211.7);
      const micro = hash2(x * 1.37 + 3.1, y * 1.29 - 9.4);

      let rr = style.rgb[0] + (nMacro - 0.5) * 24 + (nSpangle - 0.5) * 14 + (micro - 0.5) * 9;
      let gg = style.rgb[1] + (nMacro - 0.5) * 23 + (nSpangle - 0.5) * 14 + (micro - 0.5) * 9;
      let bb = style.rgb[2] + (nMacro - 0.5) * 22 + (nSpangle - 0.5) * 13 + (micro - 0.5) * 9;

      // Rib self-shading for rich tactile corrugated depth
      const ribShade = 0.78 + (wave * 0.5 + 0.5) * 0.30 + waveSlope * 0.05;
      rr *= ribShade;
      gg *= ribShade;
      bb *= ribShade;

      let bump = 128 + wave * 96 + (nSpangle - 0.5) * 12 + (micro - 0.5) * 8;
      let rough = 166 + valley * 28 + (nMacro - 0.5) * 32 + (micro - 0.5) * 14;
      let metal = 152 + (nSpangle - 0.5) * 34;

      // Subtle weathered chalky-grey paint patch on one upper panel (echoes Photo 1 without stark white stripes!)
      if (isTopTier && topStyles[panel.idx].whiteLower && tierV > 0.64) {
        const patchEdge = smoothstep(0.62, 0.67, tierV + (nPeel - 0.5) * 0.03);
        const peel = smoothstep(0.36, 0.64, nPeel + (tierV - 0.74) * 0.22);
        const wm = patchEdge * peel * 0.68;
        const wShade = 0.84 + (wave * 0.5 + 0.5) * 0.20;
        rr = rr * (1 - wm) + (152 + (nPeel - 0.5) * 18) * wShade * wm;
        gg = gg * (1 - wm) + (150 + (nPeel - 0.5) * 18) * wShade * wm;
        bb = bb * (1 - wm) + (140 + (nPeel - 0.5) * 16) * wShade * wm;
        rough = rough * (1 - wm) + 236 * wm;
        metal = metal * (1 - wm) + 20 * wm;
      }

      // Organic vertical oxidized rust drips concentrated in valleys, seams & lower sheet edges
      const seamRust =
        (panel.distLeft < 16 ? (1 - panel.distLeft / 16) * 0.30 : 0) +
        (panel.distRight < 16 ? (1 - panel.distRight / 16) * 0.24 : 0);
      const bottomEdgeRust = smoothstep(0.76, 1.0, tierV) * 0.26;
      const topLapDrip = distBelowLap < 44 ? (1 - distBelowLap / 44) * 0.24 : 0;

      const rustSignal =
        nStreak * 0.48 +
        nStreakFine * 0.26 +
        valley * 0.16 +
        style.rust * 0.8 +
        seamRust +
        bottomEdgeRust +
        topLapDrip;
      const rustMask = smoothstep(0.56, 0.80, rustSignal);

      if (rustMask > 0.01) {
        // Muted realistic oxidized iron-oxide brown / deep burnt sienna (reads photorealistic in golden hour!)
        const rTone = nPeel * 0.62 + nStreakFine * 0.38;
        const rustR = (76 + rTone * 46 + (micro - 0.5) * 14) * ribShade;
        const rustG = (40 + rTone * 22 + (micro - 0.5) * 10) * ribShade;
        const rustB = (25 + rTone * 13 + (micro - 0.5) * 8) * ribShade;
        const rm = rustMask * 0.86;
        rr = rr * (1 - rm) + rustR * rm;
        gg = gg * (1 - rm) + rustG * rm;
        bb = bb * (1 - rm) + rustB * rm;
        bump += (nPeel - 0.5) * 26 * rustMask;
        rough = rough * (1 - rm) + 242 * rm;
        metal = metal * (1 - rm) + 14 * rm;
      }

      // Subtle industrial grime & rain soot darkening
      const soot = smoothstep(0.46, 0.80, nSoot) * 0.26;
      rr *= 1 - soot;
      gg *= 1 - soot;
      bb *= 1 - soot;

      // Vertical panel overlap shadows
      if (panel.distLeft < 5.5) {
        const s = 0.56 + (panel.distLeft / 5.5) * 0.44;
        rr *= s; gg *= s; bb *= s;
        bump -= (1 - panel.distLeft / 5.5) * 40;
      } else if (panel.distRight < 3.0) {
        const s = 0.78 + (panel.distRight / 3.0) * 0.22;
        rr *= s; gg *= s; bb *= s;
      }

      // Crisp horizontal overlap lap seam (upper tier overhangs lower tier)
      if (!isTopTier && distBelowLap < lapShadow) {
        const s = 0.38 + (distBelowLap / lapShadow) * 0.62;
        rr *= s; gg *= s; bb *= s;
        if (distBelowLap < 3.0) {
          bump = 26;
          rough = 248;
        }
      } else if (isTopTier && distAboveLap < 4.0) {
        const s = 0.76 + (distAboveLap / 4.0) * 0.24;
        rr *= s; gg *= s; bb *= s;
        bump += 20 * (1 - distAboveLap / 4.0);
      }

      // Fastener rivet heads every ~2 corrugations just above the lap seam
      if (isTopTier && distAboveLap > 13 && distAboveLap < 27) {
        const waveCell = Math.floor(u * waves * 0.5);
        const cellU = u * waves * 0.5 - waveCell;
        const dxPx = (cellU - 0.25) * (size / (waves * 0.5));
        const dyPx = distAboveLap - 20.0;
        const dRivet = Math.hypot(dxPx, dyPx);
        if (dRivet < 5.5) {
          if (dRivet < 3.0) {
            rr = 142; gg = 140; bb = 136;
            bump = 230;
            rough = 136;
            metal = 200;
          } else {
            rr *= 0.66; gg *= 0.58; bb *= 0.50;
            bump = 96;
            rough = 238;
          }
        }
      }

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(bump);
      bd[i + 3] = 255;

      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(rough);
      rd[i + 3] = 255;

      md[i] = md[i + 1] = md[i + 2] = clampByte(metal);
      md[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);
  m.putImageData(mImg, 0, 0);

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    bumpMap: finalizeTex(bc, false, aniso),
    bumpScale: 0.13,
    roughnessMap: finalizeTex(rc, false, aniso),
    metalnessMap: finalizeTex(mc, false, aniso),
    roughness: 1.0,
    metalness: 1.0,
    vertexColors: true,
    side: THREE.DoubleSide,
    envMapIntensity: 0.44,
  });
}

/**
 * Generates seamless 1024×1024 heavily weathered corrugated steel warehouse roof
 * modeled directly on the user's second corrugated sheet-metal reference photo:
 * - Cohesive overlapping weathered sheets (muted olive-grey zinc, dark brown oxidized iron,
 *   moss/lichen grime patches, organic rust streaks & square galvanized washer-nails)
 * - Balanced luminance across sheets so large pitched & flat roofs avoid checkerboard repetition!
 */
function createCorrugatedRoofMaterial(aniso: number): THREE.MeshStandardMaterial {
  const size = 1024;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);
  const [rc, r] = makeCanvas(size, size);
  const [mc, m] = makeCanvas(size, size);

  const aImg = a.createImageData(size, size);
  const bImg = b.createImageData(size, size);
  const rImg = r.createImageData(size, size);
  const mImg = m.createImageData(size, size);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;
  const md = mImg.data;

  const waves = 40; // ~22.7cm corrugation pitch at roofScale = 0.11
  const colSplits = [0.0, 0.34, 0.67, 1.0];
  const rowSplits = [
    [0.0, 0.52, 1.0],
    [0.0, 0.41, 1.0],
    [0.0, 0.60, 1.0],
  ];

  // Cohesive weathered industrial sheet tones (eliminates harsh 2×2 chessboard!)
  const sheetStyles: Array<Array<{ rgb: [number, number, number]; rust: number; moss?: boolean }>> = [
    [
      { rgb: [86, 70, 58], rust: 0.30 },
      { rgb: [98, 92, 82], rust: 0.14 },
    ],
    [
      { rgb: [106, 104, 96], rust: 0.08 },
      { rgb: [94, 86, 76], rust: 0.22, moss: true },
    ],
    [
      { rgb: [92, 82, 72], rust: 0.20 },
      { rgb: [104, 100, 90], rust: 0.10, moss: true },
    ],
  ];

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = (y * size + x) * 4;

      const nMacro = tileableFbm(u, v, 4, 4, 41.3);
      const nStreak = tileableFbm(u, v, 32, 4, 83.7);
      const nRust = tileableFbm(u, v, 10, 10, 131.5);
      const nMoss = tileableFbm(u, v, 7, 7, 173.9);
      const micro = hash2(x * 1.43 + 7.1, y * 1.37 - 4.2);

      // Slightly ragged corroded overlap edges matching Photo 2
      const jagU = (nRust - 0.5) * 0.012;
      const jagV = (nRust - 0.5) * 0.009;
      const wu = ((u + jagU) % 1 + 1) % 1;
      const wv = ((v + jagV) % 1 + 1) % 1;

      let col = 0;
      for (let c = 0; c < colSplits.length - 1; c++) {
        if (wu >= colSplits[c] && wu <= colSplits[c + 1]) {
          col = c;
          break;
        }
      }
      const rSplits = rowSplits[col];
      let row = 0;
      for (let rw = 0; rw < rSplits.length - 1; rw++) {
        if (wv >= rSplits[rw] && wv <= rSplits[rw + 1]) {
          row = rw;
          break;
        }
      }
      const style = sheetStyles[col][row];

      const wave = Math.sin(u * waves * Math.PI * 2);
      const waveSlope = Math.cos(u * waves * Math.PI * 2);
      const valley = (1 - wave) * 0.5;
      const ribShade = 0.78 + (wave * 0.5 + 0.5) * 0.30 + waveSlope * 0.05;

      let rr = style.rgb[0] + (nMacro - 0.5) * 28 + (micro - 0.5) * 12;
      let gg = style.rgb[1] + (nMacro - 0.5) * 26 + (micro - 0.5) * 11;
      let bb = style.rgb[2] + (nMacro - 0.5) * 24 + (micro - 0.5) * 10;

      let rough = 198 + valley * 26 + (nMacro - 0.5) * 28;
      let metal = 98 + (nMacro - 0.5) * 42;

      // Lichen/moss grime patches inspired by Photo 2
      if (style.moss) {
        const mossMask = smoothstep(0.56, 0.80, nMoss) * 0.62;
        rr = rr * (1 - mossMask) + 64 * mossMask;
        gg = gg * (1 - mossMask) + 84 * mossMask;
        bb = bb * (1 - mossMask) + 56 * mossMask;
        rough = rough * (1 - mossMask) + 244 * mossMask;
        metal = metal * (1 - mossMask) + 12 * mossMask;
      }

      // Organic oxidized dark burnt-umber & sienna rust streaks
      const rustMask = smoothstep(0.42, 0.76, nStreak * 0.46 + nRust * 0.42 + valley * 0.14 + style.rust);
      if (rustMask > 0.01) {
        const rustBright = smoothstep(0.52, 0.86, nRust);
        const rR = 76 + rustBright * 40 + (micro - 0.5) * 14;
        const rG = 42 + rustBright * 20 + (micro - 0.5) * 10;
        const rB = 26 + rustBright * 10 + (micro - 0.5) * 8;
        const rm = rustMask * 0.82;
        rr = rr * (1 - rm) + rR * rm;
        gg = gg * (1 - rm) + rG * rm;
        bb = bb * (1 - rm) + rB * rm;
        rough = rough * (1 - rm) + 244 * rm;
        metal = metal * (1 - rm) + 14 * rm;
      }

      rr *= ribShade;
      gg *= ribShade;
      bb *= ribShade;

      let bump = 128 + wave * 96 + (nRust - 0.5) * 26 + (micro - 0.5) * 12;

      // Sheet overlap drop shadows (ragged seam edges)
      const dLeft = (wu - colSplits[col]) * size;
      const dRight = (colSplits[col + 1] - wu) * size;
      const dTop = (wv - rSplits[row]) * size;
      const dBot = (rSplits[row + 1] - wv) * size;
      const dEdge = Math.min(dLeft, dRight, dTop, dBot);
      if (dEdge < 12) {
        const s = 0.42 + (dEdge / 12) * 0.58;
        rr *= s; gg *= s; bb *= s;
        bump = dEdge < 3 ? 28 : bump * (0.68 + (dEdge / 12) * 0.32);
        rough = Math.max(rough, 240);
      }

      // Square galvanized roofing washer-nails along sheet overlap rows (Photo 2!)
      const nearRowTop = dTop > 18 && dTop < 36;
      if (nearRowTop) {
        const nailFreq = 9;
        const cellU = u * nailFreq - Math.floor(u * nailFreq);
        const dx = Math.abs((cellU - 0.5) * (size / nailFreq));
        const dy = Math.abs(dTop - 27);
        if (dx < 6.8 && dy < 6.8) {
          if (dx < 2.0 && dy < 2.0) {
            rr = 42; gg = 34; bb = 28;
            bump = 198;
          } else {
            rr = 148; gg = 146; bb = 138;
            bump = 232;
            rough = 152;
            metal = 185;
          }
        }
      }

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(bump);
      bd[i + 3] = 255;

      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(rough);
      rd[i + 3] = 255;

      md[i] = md[i + 1] = md[i + 2] = clampByte(metal);
      md[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);
  m.putImageData(mImg, 0, 0);

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    bumpMap: finalizeTex(bc, false, aniso),
    bumpScale: 0.14,
    roughnessMap: finalizeTex(rc, false, aniso),
    metalnessMap: finalizeTex(mc, false, aniso),
    roughness: 1.0,
    metalness: 1.0,
    vertexColors: true,
    side: THREE.DoubleSide,
    envMapIntensity: 0.42,
  });
}

function classifyWarehouseTriangle(
  va: THREE.Vector3,
  vb: THREE.Vector3,
  vc: THREE.Vector3,
  cu: number,
  cv: number,
  tmpE1: THREE.Vector3,
  tmpE2: THREE.Vector3,
  tmpN: THREE.Vector3
): 'wall' | 'roof' | null {
  let matched = false;
  for (const r of ATLAS_REGIONS) {
    if (cu >= r.u0 && cu <= r.u1 && cv >= r.v0 && cv <= r.v1) {
      matched = true;
      break;
    }
  }
  if (!matched) return null;

  const cx = (va.x + vb.x + vc.x) / 3;
  const cz = (va.z + vb.z + vc.z) / 3;
  if (!isInsideTwoContainerWarehouses(cx, cz)) return null;

  tmpE1.subVectors(vb, va);
  tmpE2.subVectors(vc, va);
  tmpN.crossVectors(tmpE1, tmpE2);
  const len = tmpN.length();
  if (len < 1e-6) return null;
  const any = Math.abs(tmpN.y / len);
  const cy = (va.y + vb.y + vc.y) / 3;

  // Never touch ground-level horizontal floor caps (handled by floors.ts)
  if (any > 0.85 && Math.abs(cy - 2.51) < 0.08) return null;

  return any >= 0.45 ? 'roof' : 'wall';
}

/**
 * Strips ONLY the classic Shanghai warehouse corrugated wall & roof triangles from the atlas mesh,
 * preserving collision, doors, windows, floors, and the Classic 2004 geometry untouched.
 */
export function stripClassicWarehouseTriangles(
  srcGeo: THREE.BufferGeometry,
  worldMatrix: THREE.Matrix4
): THREE.BufferGeometry {
  const pos = srcGeo.getAttribute('position');
  const uv = srcGeo.getAttribute('uv');
  const idx = srcGeo.getIndex();
  if (!pos || !uv || !idx) return srcGeo.clone();

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();

  const kept: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const i0 = idx.getX(i);
    const i1 = idx.getX(i + 1);
    const i2 = idx.getX(i + 2);
    const cu = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
    const cv = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;

    va.fromBufferAttribute(pos, i0).applyMatrix4(worldMatrix);
    vb.fromBufferAttribute(pos, i1).applyMatrix4(worldMatrix);
    vc.fromBufferAttribute(pos, i2).applyMatrix4(worldMatrix);

    if (classifyWarehouseTriangle(va, vb, vc, cu, cv, e1, e2, n) !== null) {
      continue;
    }
    kept.push(i0, i1, i2);
  }

  const out = srcGeo.clone();
  out.setIndex(kept);
  return out;
}

/**
 * Computes subtle world-space vertex color variation (ground-splash darkening near y=2.5m,
 * building-scale grime/rust tinting) to completely eliminate visible tiling across large walls & roofs.
 */
function pushMacroVertexColor(out: number[], p: THREE.Vector3, isWall: boolean) {
  const nA = fbm2(p.x * 0.085 + 3.1, p.z * 0.085 - 5.7);
  const nB = fbm2(p.x * 0.14 - p.y * 0.12 + 11.4, p.z * 0.14 + 2.9);
  const grime = 0.78 + nA * 0.28; // 0.78..1.06 subtle macro brightness modulation
  // Ground-contact splash & soot darkening near warehouse bases (y=2.5..4.2m)
  const baseAO = isWall ? 0.76 + smoothstep(2.5, 4.4, p.y) * 0.24 : 1.0;
  // Subtle warm rust / cool damp shift across zones
  const warmShift = (nB - 0.5) * 0.12;
  const r = Math.min(1, Math.max(0.55, (grime + warmShift) * baseAO));
  const g = Math.min(1, Math.max(0.55, (grime + warmShift * 0.2) * baseAO));
  const b = Math.min(1, Math.max(0.55, (grime - warmShift * 0.7) * baseAO));
  out.push(r, g, b);
}

/**
 * Builds crisp world-space triplanar PBR corrugated sheet-metal meshes for the Shanghai
 * warehouse walls & roofs modeled directly on the user's two rusted corrugated reference photos.
 */
export function buildShanghaiWarehouses(
  mapMeshes: THREE.Mesh[],
  aniso: number,
  receiveShadow: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'shanghai_warehouses';

  const wallPos: number[] = [];
  const wallNorm: number[] = [];
  const wallUv: number[] = [];
  const wallCol: number[] = [];

  const roofPos: number[] = [];
  const roofNorm: number[] = [];
  const roofUv: number[] = [];
  const roofCol: number[] = [];

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();

  // ~8.7m per tile on walls (5 staggered panels across, 2 tiers high, ~19.8cm corrugation pitch!)
  const wallScale = 0.115;
  // ~9.1m per tile on roofs (cohesive overlapping weathered sheets with ~22.7cm pitch!)
  const roofScale = 0.110;

  for (const mesh of mapMeshes) {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    const idx = geo.getIndex();
    if (!pos || !uv || !idx) continue;

    for (let i = 0; i < idx.count; i += 3) {
      const i0 = idx.getX(i);
      const i1 = idx.getX(i + 1);
      const i2 = idx.getX(i + 2);
      const cu = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
      const cv = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;

      va.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
      vb.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
      vc.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);

      const kind = classifyWarehouseTriangle(va, vb, vc, cu, cv, e1, e2, n);
      if (!kind) continue;

      n.normalize();

      if (kind === 'wall') {
        const useZ = Math.abs(n.x) >= Math.abs(n.z);
        for (const p of [va, vb, vc]) {
          wallPos.push(p.x, p.y, p.z);
          wallNorm.push(n.x, n.y, n.z);
          wallUv.push((useZ ? p.z : p.x) * wallScale, p.y * wallScale);
          pushMacroVertexColor(wallCol, p, true);
        }
      } else {
        const isSlopeX = Math.abs(n.x) >= Math.abs(n.z);
        for (const p of [va, vb, vc]) {
          roofPos.push(p.x, p.y, p.z);
          roofNorm.push(n.x, n.y, n.z);
          if (Math.abs(n.y) < 0.92) {
            const ridgeCoord = isSlopeX ? p.z : p.x;
            const slopeCoord = isSlopeX ? p.x : p.z;
            roofUv.push(ridgeCoord * roofScale, (slopeCoord * 0.72 + p.y * 0.68) * roofScale);
          } else {
            roofUv.push(p.x * roofScale, p.z * roofScale);
          }
          pushMacroVertexColor(roofCol, p, false);
        }
      }
    }
  }

  if (wallPos.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(wallNorm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(wallCol, 3));
    const mesh = new THREE.Mesh(geo, createCorrugatedWallMaterial(aniso));
    mesh.name = 'warehouse_corrugated_walls';
    mesh.castShadow = receiveShadow;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
  }

  if (roofPos.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(roofNorm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(roofUv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(roofCol, 3));
    const mesh = new THREE.Mesh(geo, createCorrugatedRoofMaterial(aniso));
    mesh.name = 'warehouse_corrugated_roofs';
    mesh.castShadow = receiveShadow;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
  }

  return group;
}
