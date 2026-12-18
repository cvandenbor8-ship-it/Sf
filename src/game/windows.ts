import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type WindowKind =
  | 'brickFactory'
  | 'wideFactory'
  | 'barredGrille'
  | 'darkGrid'
  | 'tealSash'
  | 'whiteGrid'
  | 'whiteTileSmall'
  | 'concreteBarred';

interface WindowPlacement {
  kind: WindowKind;
  center: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  normal: THREE.Vector3;
  width: number;
  height: number;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function fbm(x: number, y: number): number {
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
    fx *= 2.03;
    fy *= 2.07;
    amp *= 0.5;
  }
  return v;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function finalizeTex(canvas: HTMLCanvasElement, isColor: boolean, aniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Gritty weathered frame PBR material with chipped paint, oxidized rust edges,
 * mossy specks, roughness contrast, and fine micro-pitting (zero plastic/Roblox look).
 */
function createGrittyFrameMaterial(
  baseRgb: [number, number, number],
  rustRgb: [number, number, number],
  roughness: number,
  metalness: number,
  envMapIntensity: number,
  aniso: number,
  seed: number
): THREE.MeshStandardMaterial {
  const size = 512;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);
  const [rc, r] = makeCanvas(size, size);
  const aImg = a.createImageData(size, size);
  const bImg = b.createImageData(size, size);
  const rImg = r.createImageData(size, size);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const n1 = fbm(x * 0.035 + seed, y * 0.014 - seed);
      const n2 = fbm(x * 0.11 - seed, y * 0.11 + seed * 0.4);
      const grit = hash2(x * 0.91 + seed, y * 0.87 - seed);

      const chip = Math.min(1, Math.max(0, (n1 * 0.65 + n2 * 0.35 - 0.54) * 3.1));
      const moss = Math.min(0.55, Math.max(0, fbm(x * 0.055 + seed + 7, y * 0.055) - 0.60) * 2.2);
      const shade = 0.72 + n1 * 0.36 + (grit - 0.5) * 0.16;

      let rr = baseRgb[0] * shade;
      let gg = baseRgb[1] * shade;
      let bb = baseRgb[2] * shade;

      // Oxidized rust & peeling undercoat
      rr = rr * (1 - chip * 0.82) + rustRgb[0] * (chip * 0.82);
      gg = gg * (1 - chip * 0.82) + rustRgb[1] * (chip * 0.82);
      bb = bb * (1 - chip * 0.82) + rustRgb[2] * (chip * 0.82);

      // Damp soot/lichen buildup
      rr = rr * (1 - moss) + 46 * moss;
      gg = gg * (1 - moss) + 52 * moss;
      bb = bb * (1 - moss) + 38 * moss;

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(136 + (grit - 0.5) * 48 - chip * 62);
      bd[i + 3] = 255;

      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(188 + (1 - grit) * 28 + chip * 44);
      rd[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    bumpMap: finalizeTex(bc, false, aniso),
    bumpScale: 0.048,
    roughnessMap: finalizeTex(rc, false, aniso),
    roughness,
    metalness,
    envMapIntensity,
  });
}

/**
 * Soft contact-AO & rain-drip rust stain decal anchored directly against the masonry
 * wall around/beneath each window sill so the window looks physically built INTO the wall.
 */
function createWallGrimeStainMaterial(aniso: number): THREE.MeshStandardMaterial {
  const w = 256;
  const h = 256;
  const [ac, a] = makeCanvas(w, h);
  a.clearRect(0, 0, w, h);

  // Subtle dark contact AO ring around outer perimeter of window opening (occupies v: 0.14..0.76)
  a.strokeStyle = 'rgba(14, 15, 13, 0.52)';
  a.lineWidth = 18;
  a.strokeRect(22, 30, w - 44, h * 0.62);
  a.strokeStyle = 'rgba(16, 18, 15, 0.28)';
  a.lineWidth = 34;
  a.strokeRect(22, 30, w - 44, h * 0.62);

  // Heavy rain-drip soot & rust streaks bleeding down the masonry below the sill
  const sillY = 30 + h * 0.62;
  const botGrad = a.createLinearGradient(0, sillY - 4, 0, h);
  botGrad.addColorStop(0, 'rgba(20, 18, 14, 0.58)');
  botGrad.addColorStop(0.35, 'rgba(34, 30, 22, 0.26)');
  botGrad.addColorStop(1, 'rgba(34, 30, 22, 0)');
  a.fillStyle = botGrad;
  a.fillRect(18, sillY - 4, w - 36, h - sillY + 4);

  for (let i = 0; i < 38; i++) {
    const sx = 20 + hash2(i * 2.3, 1.7) * (w - 40);
    const sw = 2 + hash2(i, 4.1) * 7;
    const len = 18 + hash2(i, 6.7) * (h - sillY);
    const isRust = hash2(i, 9.3) > 0.62;
    const g = a.createLinearGradient(0, sillY - 2, 0, sillY + len);
    g.addColorStop(0, isRust ? 'rgba(66, 38, 20, 0.42)' : 'rgba(18, 22, 16, 0.36)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = g;
    a.fillRect(sx, sillY - 2, sw, len);
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    transparent: true,
    depthWrite: false,
    roughness: 0.96,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

/**
 * Generates ultra-realistic per-pane dirty industrial glass PBR texture matched
 * directly to the reference image (individual pane brightness variation, heavy
 * corner grime/putty buildup inside EVERY small pane, interior warehouse silhouettes,
 * sky reflections, hairline cracks, and optional wired mesh / boarded plywood).
 */
function createPerPaneGlassMaterial(opts: {
  w: number;
  h: number;
  tintRgb: [number, number, number];
  interiorRgb: [number, number, number];
  bays: number;
  subCols: number;
  upperRows: number;
  lowerRows: number;
  transomFrac: number; // fraction up from bottom; 0 = uniform grid
  wired?: boolean;
  boardedPanes?: Array<[number, number]>; // [col, row] patched with plywood
  seed: number;
  aniso: number;
}): THREE.MeshStandardMaterial {
  const { w, h, tintRgb, interiorRgb, bays, subCols, upperRows, lowerRows, transomFrac, wired, boardedPanes, seed, aniso } = opts;
  const [ac, a] = makeCanvas(w, h);
  const [rc, r] = makeCanvas(w, h);
  const [bc, b] = makeCanvas(w, h);

  const aImg = a.createImageData(w, h);
  const rImg = r.createImageData(w, h);
  const bImg = b.createImageData(w, h);
  const ad = aImg.data;
  const rd = rImg.data;
  const bd = bImg.data;

  const totalCols = bays * subCols;
  const transomY = transomFrac > 0 ? (1 - transomFrac) : 0; // in top-down canvas coords

  for (let y = 0; y < h; y++) {
    const vn = y / h; // 0=top, 1=bottom
    const inUpper = transomFrac > 0 && vn < transomY;
    const localV = transomFrac > 0
      ? (inUpper ? (vn / transomY) * upperRows : ((vn - transomY) / (1 - transomY)) * lowerRows)
      : vn * lowerRows;
    const rowIdx = Math.floor(localV) + (inUpper ? 0 : upperRows);
    const pv = localV - Math.floor(localV); // 0..1 inside individual pane

    for (let x = 0; x < w; x++) {
      const un = x / w;
      const i = (y * w + x) * 4;
      const localU = un * totalCols;
      const colIdx = Math.floor(localU);
      const pu = localU - colIdx;

      // Individual pane angular brightness & grime seed (real hand-set old glass!)
      const pSeed = hash2(colIdx * 13.7 + seed, rowIdx * 29.3 - seed);
      const pTilt = 0.80 + pSeed * 0.42;

      // Heavy dusty dirt & putty shadow hugging ALL 4 edges/corners of every small pane!
      const edgeU = Math.min(pu, 1 - pu);
      const edgeV = Math.min(pv, 1 - pv);
      const paneEdge = Math.pow(Math.max(0, 1 - Math.min(edgeU, edgeV) * 4.2), 1.65);
      const paneCorner = Math.pow(Math.max(0, 1 - Math.hypot(edgeU, edgeV) * 2.8), 1.9);
      const botPaneSilt = Math.pow(Math.max(0, (pv - 0.65) / 0.35), 1.5) * (0.45 + pSeed * 0.55);

      // Macro weathering across whole window
      const globalCorner = Math.pow(Math.max(0, 1 - Math.min(un, 1 - un, vn, 1 - vn) * 5.0), 1.4);
      const cloud = fbm(x * 0.022 + seed, y * 0.024 - seed * 0.6);
      const streak = fbm(x * 0.14 + seed * 0.4, y * 0.011);
      const fine = hash2(x * 0.8 + seed, y * 0.8 - seed);

      // Courtyard sky reflection across upper/diagonal regions + faint dark room depth behind
      const skyRefl = Math.max(0, 0.74 - vn * 0.88 + Math.sin(un * 5.2 + vn * 2.4 + pSeed * 0.6) * 0.16) * (0.30 + cloud * 0.38);
      const roomDepth = 0.20 + fbm(x * 0.014 + seed * 2, y * 0.018) * 0.42;

      // Grime intensity
      const grime = Math.min(1, paneEdge * 0.46 + paneCorner * 0.42 + botPaneSilt * 0.36 + globalCorner * 0.36 + (streak - 0.44) * 0.30 + cloud * 0.18);

      let rr = (interiorRgb[0] * roomDepth + tintRgb[0] * (0.34 + skyRefl * 0.92)) * pTilt;
      let gg = (interiorRgb[1] * roomDepth + tintRgb[1] * (0.36 + skyRefl * 0.96)) * pTilt;
      let bb = (interiorRgb[2] * roomDepth + tintRgb[2] * (0.40 + skyRefl * 1.02)) * pTilt;

      // Subtle dusty greenish-grey putty/moss grime veil inside each pane corner
      rr = rr * (1 - grime * 0.52) + 74 * (grime * 0.52);
      gg = gg * (1 - grime * 0.52) + 78 * (grime * 0.52);
      bb = bb * (1 - grime * 0.52) + 70 * (grime * 0.52);

      // Optional embedded industrial diamond wire safety mesh inside glass
      if (wired) {
        const d1 = Math.abs(((x + y) % 14) - 7);
        const d2 = Math.abs(((x - y + 1024) % 14) - 7);
        if (d1 < 0.9 || d2 < 0.9) {
          rr *= 0.64;
          gg *= 0.64;
          bb *= 0.64;
        }
      }

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      // Clean pane centers catch bright light crisply (~0.14); grimy corners stay diffuse (~0.78)
      const rv = clampByte(34 + grime * 168 + (fine - 0.5) * 18);
      rd[i] = rd[i + 1] = rd[i + 2] = rv;
      rd[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(128 + (fine - 0.5) * 18 + (streak - 0.5) * 28 - paneCorner * 42);
      bd[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  r.putImageData(rImg, 0, 0);
  b.putImageData(bImg, 0, 0);

  // Ghostly blurred industrial beams/columns reflected & behind glass
  a.save();
  a.fillStyle = 'rgba(10, 14, 16, 0.34)';
  a.fillRect(w * 0.14, 0, 18, h);
  a.fillRect(w * 0.51, 0, 26, h);
  a.fillRect(w * 0.82, 0, 16, h);
  a.fillRect(0, h * 0.58, w, 14);

  // Diagonal crisp skylight reflection streaks (matches reference lighting!)
  const refl = a.createLinearGradient(0, 0, w, h);
  refl.addColorStop(0.0, 'rgba(182, 198, 210, 0.20)');
  refl.addColorStop(0.24, 'rgba(140, 156, 166, 0.03)');
  refl.addColorStop(0.52, 'rgba(190, 206, 218, 0.16)');
  refl.addColorStop(0.76, 'rgba(110, 124, 134, 0.02)');
  refl.addColorStop(1.0, 'rgba(160, 174, 184, 0.09)');
  a.fillStyle = refl;
  a.fillRect(0, 0, w, h);

  // Dried vertical rain-drip streaks & bird/mineral splatters
  for (let i = 0; i < 65; i++) {
    const sx = hash2(seed + i * 1.9, 2.3) * w;
    const sw = 1 + hash2(seed + i, 3.7) * 4.5;
    const sh = h * (0.20 + hash2(seed + i, 5.1) * 0.72);
    const g = a.createLinearGradient(0, 0, 0, sh);
    g.addColorStop(0, 'rgba(118, 120, 112, 0.28)');
    g.addColorStop(1, 'rgba(118, 120, 112, 0)');
    a.fillStyle = g;
    a.fillRect(sx, 0, sw, sh);
  }

  // Hairline glass cracks in 2-3 panes for raw lived-in realism
  a.strokeStyle = 'rgba(205, 216, 222, 0.34)';
  a.lineWidth = 1.1;
  b.strokeStyle = 'rgba(235, 235, 235, 0.75)';
  b.lineWidth = 1.6;
  for (let c = 0; c < 3; c++) {
    const cx = (0.14 + hash2(seed + c, 11.7) * 0.72) * w;
    const cy = (0.14 + hash2(seed + c, 17.3) * 0.70) * h;
    for (const ctx of [a, b]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + (hash2(c, 21.1) - 0.5) * 48, cy + 28 + hash2(c, 23.7) * 34);
      ctx.lineTo(cx + (hash2(c, 29.3) - 0.5) * 78, cy + 56 + hash2(c, 31.1) * 40);
      ctx.stroke();
    }
  }

  // Optional weathered plywood-boarded panes (dark industrial warehouse variety!)
  if (boardedPanes) {
    const pw = w / totalCols;
    for (const [col, row] of boardedPanes) {
      const px = col * pw;
      const py = row * (h / lowerRows);
      const ph = h / lowerRows;
      a.fillStyle = '#5c4b39';
      a.fillRect(px + 2, py + 2, pw - 4, ph - 4);
      for (let s = 0; s < 14; s++) {
        a.fillStyle = `rgba(38, 28, 18, ${(0.12 + hash2(s + col, row) * 0.22).toFixed(2)})`;
        a.fillRect(px + 2, py + (ph / 14) * s, pw - 4, 2.5);
      }
      a.fillStyle = '#1f1914';
      for (const [nx, ny] of [[6, 6], [pw - 8, 6], [6, ph - 8], [pw - 8, ph - 8]]) {
        a.fillRect(px + nx, py + ny, 3, 3);
      }
      r.fillStyle = 'rgb(240,240,240)';
      r.fillRect(px + 2, py + 2, pw - 4, ph - 4);
    }
  }

  // Deep top/bottom overhang AO shadow
  const topAO = a.createLinearGradient(0, 0, 0, 34);
  topAO.addColorStop(0, 'rgba(8, 10, 11, 0.62)');
  topAO.addColorStop(1, 'rgba(8, 10, 11, 0)');
  a.fillStyle = topAO;
  a.fillRect(0, 0, w, 34);

  a.restore();

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    roughnessMap: finalizeTex(rc, false, aniso),
    bumpMap: finalizeTex(bc, false, aniso),
    bumpScale: 0.018,
    roughness: 0.72,
    metalness: 0.34,
    envMapIntensity: 0.96,
  });
}

/**
 * Helper to create a slim chamfered/beveled bar (instead of blocky sharp BoxGeometry!)
 * extruded along length so sunlight catches realistic angled steel/timber edges.
 */
function createBeveledBar(
  width: number,
  height: number,
  depth: number,
  bevel: number,
  mat: THREE.Material
): THREE.Mesh {
  const b = Math.min(bevel, width * 0.28, height * 0.28, depth * 0.32);
  const sh = new THREE.Shape();
  const hw = width * 0.5 - b;
  const hh = height * 0.5 - b;
  sh.moveTo(-hw, -hh);
  sh.lineTo(hw, -hh);
  sh.lineTo(hw, hh);
  sh.lineTo(-hw, hh);
  sh.closePath();

  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: Math.max(0.004, depth - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
  });
  geo.center();
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds a single window in local space (+Z outward) with genuinely DISTINCT
 * slim industrial architecture for each of the 8 Shanghai window styles.
 */
function buildWindowUnit(
  p: WindowPlacement,
  mats: {
    brownFrame: THREE.MeshStandardMaterial;
    sashGreen: THREE.MeshStandardMaterial;
    muntinDark: THREE.MeshStandardMaterial;
    charcoalSteel: THREE.MeshStandardMaterial;
    whiteFrame: THREE.MeshStandardMaterial;
    rustBar: THREE.MeshStandardMaterial;
    concreteSill: THREE.MeshStandardMaterial;
    darkReveal: THREE.MeshStandardMaterial;
    alumTrim: THREE.MeshStandardMaterial;
    timberTeal: THREE.MeshStandardMaterial;
    stainDecal: THREE.MeshStandardMaterial;
    brickGlass: THREE.MeshStandardMaterial;
    wideGlass: THREE.MeshStandardMaterial;
    barredGlass: THREE.MeshStandardMaterial;
    darkGlass: THREE.MeshStandardMaterial;
    tealGlass: THREE.MeshStandardMaterial;
    whiteGlass: THREE.MeshStandardMaterial;
    smallGlass: THREE.MeshStandardMaterial;
  },
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const w = p.width;
  const h = p.height;
  const basis = new THREE.Matrix4().makeBasis(p.right, p.up, p.normal);
  g.position.copy(p.center);
  g.quaternion.setFromRotationMatrix(basis);

  // Subtle baked wall contact-AO & rain/rust drip stain underneath sill (flush wall-mounted windows only)
  if (p.kind === 'brickFactory' || p.kind === 'whiteTileSmall' || p.kind === 'concreteBarred') {
    const stain = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.34, h + 0.62), mats.stainDecal);
    stain.position.set(0, -0.18, 0.008);
    g.add(stain);
  }

  const glassZ = 0.016;

  if (p.kind === 'brickFactory') {
    // === 1:1 Replica of Reference Image: Slim beveled brown casing + chipped slate-green 3-bay sash + razor-thin dark muntins ===
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.03, h - 0.03), mats.brickGlass);
    glass.position.z = glassZ;
    glass.receiveShadow = castShadow;
    g.add(glass);

    // Slim weathered rusty-brown outer masonry casing (NOT thick blocky Roblox planks!)
    const casingT = 0.056;
    const casingD = 0.044;
    const casingZ = glassZ + casingD * 0.42;

    const topBar = createBeveledBar(w + 0.02, casingT, casingD, 0.007, mats.brownFrame);
    topBar.position.set(0, h * 0.5 - casingT * 0.35, casingZ);
    g.add(topBar);

    for (const sx of [-1, 1]) {
      const side = createBeveledBar(casingT, h - 0.01, casingD, 0.007, mats.brownFrame);
      side.position.set(sx * (w * 0.5 - casingT * 0.35), 0, casingZ);
      g.add(side);
    }

    // Sloped projecting weathered sill (angled down 12° to shed rain!)
    const sill = createBeveledBar(w + 0.05, 0.050, 0.072, 0.008, mats.brownFrame);
    sill.position.set(0, -h * 0.5 + 0.018, glassZ + 0.030);
    sill.rotation.x = 0.21;
    g.add(sill);

    // Inner slim chipped slate-blue-green casement frame stepping neatly inward
    const innerW = w - casingT * 1.6;
    const innerH = h - casingT * 1.55;
    const sashZ = glassZ + 0.024;
    const sashT = 0.028;

    for (const sy of [innerH * 0.5 - sashT * 0.5, -innerH * 0.5 + sashT * 0.5]) {
      const b = createBeveledBar(innerW, sashT, 0.028, 0.004, mats.sashGreen);
      b.position.set(0, sy, sashZ - 0.002);
      g.add(b);
    }
    for (const sx of [-1, 1]) {
      const b = createBeveledBar(sashT, innerH, 0.028, 0.004, mats.sashGreen);
      b.position.set(sx * (innerW * 0.5 - sashT * 0.5), 0, sashZ - 0.002);
      g.add(b);
    }

    // Asymmetric horizontal transom rail (63.7% up from bottom!) & 2 slim vertical bay mullions
    const transomY = -h * 0.5 + h * 0.637;
    const transom = createBeveledBar(innerW, 0.038, 0.034, 0.005, mats.sashGreen);
    transom.position.set(0, transomY, sashZ + 0.002);
    g.add(transom);

    const bayW = innerW / 3;
    for (const bx of [-innerW * 0.5 + bayW, innerW * 0.5 - bayW]) {
      const mul = createBeveledBar(0.034, innerH, 0.034, 0.005, mats.sashGreen);
      mul.position.set(bx, 0, sashZ + 0.002);
      g.add(mul);
    }

    // Razor-slim dark-iron muntin grid (3 cols × upper 2 rows / lower 3 rows per bay)
    const muntinZ = glassZ + 0.014;
    const vmGeo = new THREE.BoxGeometry(0.011, innerH - 0.02, 0.016);
    for (let bay = 0; bay < 3; bay++) {
      const bLeft = -innerW * 0.5 + bay * bayW;
      for (let c = 1; c < 3; c++) {
        const vm = new THREE.Mesh(vmGeo, mats.muntinDark);
        vm.position.set(bLeft + (bayW / 3) * c, 0, muntinZ);
        g.add(vm);
      }
    }
    const hmGeo = new THREE.BoxGeometry(innerW - 0.02, 0.011, 0.016);
    const upperY = (transomY + 0.019 + innerH * 0.5 - sashT) * 0.5;
    const uBar = new THREE.Mesh(hmGeo, mats.muntinDark);
    uBar.position.set(0, upperY, muntinZ);
    g.add(uBar);
    const lowBot = -innerH * 0.5 + sashT;
    const lowTop = transomY - 0.019;
    for (let r = 1; r < 3; r++) {
      const lBar = new THREE.Mesh(hmGeo, mats.muntinDark);
      lBar.position.set(0, lowBot + ((lowTop - lowBot) / 3) * r, muntinZ);
      g.add(lBar);
    }
  } else if (p.kind === 'wideFactory') {
    // === Horizontal Industrial Strip Window: Charcoal steel frame, concrete lintel/sill & TILTED hopper vent ===
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), mats.wideGlass);
    glass.position.z = glassZ;
    g.add(glass);

    // Concrete lintel cap + projecting sloped concrete sill (distinct from brick windows!)
    const lintel = createBeveledBar(w + 0.06, 0.085, 0.066, 0.008, mats.concreteSill);
    lintel.position.set(0, h * 0.5 - 0.02, glassZ + 0.026);
    g.add(lintel);

    const sill = createBeveledBar(w + 0.08, 0.075, 0.086, 0.008, mats.concreteSill);
    sill.position.set(0, -h * 0.5 + 0.016, glassZ + 0.036);
    sill.rotation.x = 0.16;
    g.add(sill);

    for (const sx of [-1, 1]) {
      const jamb = createBeveledBar(0.048, h - 0.04, 0.048, 0.006, mats.charcoalSteel);
      jamb.position.set(sx * (w * 0.5 - 0.024), 0, glassZ + 0.018);
      g.add(jamb);
    }

    const innerW = w - 0.09;
    const innerH = h - 0.15;
    const cols = Math.max(4, Math.round(innerW / 0.58));
    for (let c = 1; c < cols; c++) {
      const x = -innerW * 0.5 + (innerW / cols) * c;
      const vm = new THREE.Mesh(new THREE.BoxGeometry(0.024, innerH, 0.026), mats.charcoalSteel);
      vm.position.set(x, 0, glassZ + 0.016);
      g.add(vm);
    }
    // Horizontal mid divider
    const hm = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.026, 0.028), mats.charcoalSteel);
    hm.position.set(0, innerH * 0.08, glassZ + 0.018);
    g.add(hm);

    // Center tilted-out openable factory hopper sash (authentic architectural character!)
    if (innerW > 1.4 && innerH > 0.9) {
      const hopW = innerW / cols;
      const hopH = innerH * 0.42;
      const hg = new THREE.Group();
      hg.position.set(0, -innerH * 0.42, glassZ + 0.022);
      hg.rotation.x = -0.22; // tilts outward at top
      const hfTop = new THREE.Mesh(new THREE.BoxGeometry(hopW, 0.028, 0.028), mats.sashGreen);
      hfTop.position.set(0, hopH, 0);
      hg.add(hfTop);
      for (const sx of [-1, 1]) {
        const hs = new THREE.Mesh(new THREE.BoxGeometry(0.024, hopH, 0.026), mats.sashGreen);
        hs.position.set(sx * (hopW * 0.5), hopH * 0.5, 0);
        hg.add(hs);
      }
      g.add(hg);
    }
  } else if (p.kind === 'barredGrille') {
    // === Security-Barred Warehouse Window: Dark masonry reveal + wired glass + forged iron bar cage ===
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), mats.barredGlass);
    glass.position.z = glassZ;
    g.add(glass);

    const sill = createBeveledBar(w + 0.06, 0.065, 0.078, 0.007, mats.concreteSill);
    sill.position.set(0, -h * 0.5 + 0.015, glassZ + 0.032);
    g.add(sill);

    for (const sx of [-1, 1]) {
      const jamb = createBeveledBar(0.052, h, 0.048, 0.006, mats.darkReveal);
      jamb.position.set(sx * (w * 0.5 - 0.026), 0, glassZ + 0.018);
      g.add(jamb);
    }
    const top = createBeveledBar(w, 0.052, 0.048, 0.006, mats.darkReveal);
    top.position.set(0, h * 0.5 - 0.026, glassZ + 0.018);
    g.add(top);

    // Forged protruding exterior iron bar cage
    const barZ = glassZ + 0.062;
    const innerW = w - 0.10;
    const innerH = h - 0.10;
    for (const ry of [innerH * 0.28, 0, -innerH * 0.28]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.026, 0.018), mats.rustBar);
      rail.position.set(0, ry, barZ - 0.01);
      g.add(rail);
      // Mounting stand-off brackets into masonry reveal
      for (const sx of [-1, 1]) {
        const brk = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.055), mats.rustBar);
        brk.position.set(sx * (w * 0.5 - 0.02), ry, glassZ + 0.032);
        g.add(brk);
      }
    }
    const barCount = Math.max(7, Math.round(innerW / 0.18));
    const barGeo = new THREE.CylinderGeometry(0.011, 0.011, innerH + 0.02, 8);
    for (let i = 1; i < barCount; i++) {
      const bar = new THREE.Mesh(barGeo, mats.rustBar);
      bar.position.set(-innerW * 0.5 + (innerW / barCount) * i, 0, barZ);
      g.add(bar);
    }
  } else if (p.kind === 'darkGrid') {
    // === Dark Warehouse Grid with Weathered Boarded-Up Panes ===
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), mats.darkGlass);
    glass.position.z = glassZ;
    g.add(glass);

    const frameT = 0.048;
    for (const sx of [-1, 1]) {
      const j = createBeveledBar(frameT, h, 0.046, 0.005, mats.charcoalSteel);
      j.position.set(sx * (w * 0.5 - frameT * 0.4), 0, glassZ + 0.02);
      g.add(j);
    }
    for (const sy of [-1, 1]) {
      const t = createBeveledBar(w, frameT, 0.052, 0.005, mats.charcoalSteel);
      t.position.set(0, sy * (h * 0.5 - frameT * 0.4), glassZ + 0.022);
      g.add(t);
    }
    const cols = Math.max(4, Math.round(w / 0.52));
    const rows = Math.max(2, Math.round(h / 0.52));
    for (let c = 1; c < cols; c++) {
      const vm = new THREE.Mesh(new THREE.BoxGeometry(0.022, h - 0.08, 0.026), mats.charcoalSteel);
      vm.position.set(-w * 0.5 + (w / cols) * c, 0, glassZ + 0.018);
      g.add(vm);
    }
    for (let r = 1; r < rows; r++) {
      const hm = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.022, 0.026), mats.charcoalSteel);
      hm.position.set(0, -h * 0.5 + (h / rows) * r, glassZ + 0.018);
      g.add(hm);
    }
  } else if (p.kind === 'tealSash') {
    // === Classic Green-Tinted Double-Hung Timber Sash Window ===
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), mats.tealGlass);
    glass.position.z = glassZ;
    g.add(glass);

    const frameT = 0.058;
    const sill = createBeveledBar(w + 0.06, 0.062, 0.078, 0.007, mats.timberTeal);
    sill.position.set(0, -h * 0.5 + 0.018, glassZ + 0.032);
    sill.rotation.x = 0.14;
    g.add(sill);
    const head = createBeveledBar(w + 0.04, frameT, 0.056, 0.006, mats.timberTeal);
    head.position.set(0, h * 0.5 - frameT * 0.35, glassZ + 0.024);
    g.add(head);
    for (const sx of [-1, 1]) {
      const jamb = createBeveledBar(frameT, h, 0.052, 0.006, mats.timberTeal);
      jamb.position.set(sx * (w * 0.5 - frameT * 0.35), 0, glassZ + 0.022);
      g.add(jamb);
    }
    const innerW = w - frameT * 1.4;
    const innerH = h - frameT * 1.4;
    // Overlapping meeting rail + sash lock latch
    const meeting = createBeveledBar(innerW, 0.048, 0.042, 0.005, mats.timberTeal);
    meeting.position.set(0, 0.04, glassZ + 0.030);
    g.add(meeting);
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.028), mats.rustBar);
    latch.position.set(0, 0.052, glassZ + 0.052);
    g.add(latch);

    // 3 vertical panes × 4 rows (slightly staggered upper/lower sash depth!)
    for (let c = 1; c < 3; c++) {
      const x = -innerW * 0.5 + (innerW / 3) * c;
      const upBar = new THREE.Mesh(new THREE.BoxGeometry(0.024, innerH * 0.5, 0.022), mats.timberTeal);
      upBar.position.set(x, innerH * 0.25 + 0.02, glassZ + 0.026);
      g.add(upBar);
      const loBar = new THREE.Mesh(new THREE.BoxGeometry(0.024, innerH * 0.5, 0.022), mats.timberTeal);
      loBar.position.set(x, -innerH * 0.25 + 0.02, glassZ + 0.016);
      g.add(loBar);
    }
    for (const ry of [innerH * 0.28, -innerH * 0.22]) {
      const hm = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.022, 0.022), mats.timberTeal);
      hm.position.set(0, ry, glassZ + 0.020);
      g.add(hm);
    }
  } else if (p.kind === 'whiteGrid') {
    // === Aged Peeling Off-White Steel/Wood Shopfront Window + Stone Sill ===
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), mats.whiteGlass);
    glass.position.z = glassZ;
    g.add(glass);

    const sill = createBeveledBar(w + 0.08, 0.072, 0.088, 0.008, mats.concreteSill);
    sill.position.set(0, -h * 0.5 + 0.016, glassZ + 0.038);
    sill.rotation.x = 0.14;
    g.add(sill);

    const frameT = 0.050;
    const head = createBeveledBar(w + 0.02, frameT, 0.048, 0.006, mats.whiteFrame);
    head.position.set(0, h * 0.5 - frameT * 0.35, glassZ + 0.020);
    g.add(head);
    for (const sx of [-1, 1]) {
      const j = createBeveledBar(frameT, h - 0.02, 0.048, 0.006, mats.whiteFrame);
      j.position.set(sx * (w * 0.5 - frameT * 0.35), 0, glassZ + 0.020);
      g.add(j);
    }
    const cols = Math.max(4, Math.round(w / 0.42));
    const rows = Math.max(3, Math.round(h / 0.42));
    for (let c = 1; c < cols; c++) {
      const vm = new THREE.Mesh(new THREE.BoxGeometry(0.020, h - 0.08, 0.022), mats.whiteFrame);
      vm.position.set(-w * 0.5 + (w / cols) * c, 0, glassZ + 0.018);
      g.add(vm);
    }
    for (let r = 1; r < rows; r++) {
      const hm = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.020, 0.022), mats.whiteFrame);
      hm.position.set(0, -h * 0.5 + (h / rows) * r, glassZ + 0.018);
      g.add(hm);
    }
  } else if (p.kind === 'concreteBarred') {
    // === Small Concrete-Wall Security Vent Window (Previously Missed!) ===
    const darkBack = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), mats.barredGlass);
    darkBack.position.z = glassZ;
    g.add(darkBack);

    const frameT = 0.056;
    const sill = createBeveledBar(w + 0.06, 0.065, 0.084, 0.007, mats.concreteSill);
    sill.position.set(0, -h * 0.5 + 0.012, glassZ + 0.036);
    g.add(sill);
    const top = createBeveledBar(w + 0.04, frameT, 0.054, 0.006, mats.darkReveal);
    top.position.set(0, h * 0.5 - frameT * 0.35, glassZ + 0.022);
    g.add(top);
    for (const sx of [-1, 1]) {
      const jamb = createBeveledBar(frameT, h, 0.054, 0.006, mats.darkReveal);
      jamb.position.set(sx * (w * 0.5 - frameT * 0.35), 0, glassZ + 0.022);
      g.add(jamb);
    }
    // Forged criss-cross vent bars
    const innerW = w - frameT * 1.4;
    const innerH = h - frameT * 1.4;
    const vCount = Math.max(4, Math.round(innerW / 0.16));
    const vGeo = new THREE.CylinderGeometry(0.011, 0.011, innerH, 8);
    for (let i = 1; i < vCount; i++) {
      const b = new THREE.Mesh(vGeo, mats.rustBar);
      b.position.set(-innerW * 0.5 + (innerW / vCount) * i, 0, glassZ + 0.044);
      g.add(b);
    }
    const hCount = Math.max(2, Math.round(innerH / 0.22));
    for (let i = 1; i < hCount; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.016, 0.018), mats.rustBar);
      b.position.set(0, -innerH * 0.5 + (innerH / hCount) * i, glassZ + 0.038);
      g.add(b);
    }
  } else {
    // === whiteTileSmall: Deep recessed aluminum transom window + tilted awning ===
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), mats.smallGlass);
    glass.position.z = glassZ;
    g.add(glass);

    const sill = createBeveledBar(w + 0.05, 0.048, 0.068, 0.005, mats.concreteSill);
    sill.position.set(0, -h * 0.5 + 0.012, glassZ + 0.028);
    g.add(sill);

    const frameT = 0.038;
    for (const sx of [-1, 1]) {
      const j = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, 0.038), mats.alumTrim);
      j.position.set(sx * (w * 0.5 - frameT * 0.35), 0, glassZ + 0.018);
      g.add(j);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, frameT, 0.038), mats.alumTrim);
    top.position.set(0, h * 0.5 - frameT * 0.35, glassZ + 0.018);
    g.add(top);
    const vm = new THREE.Mesh(new THREE.BoxGeometry(0.026, h - 0.06, 0.028), mats.alumTrim);
    vm.position.set(0, 0, glassZ + 0.018);
    g.add(vm);
  }

  return g;
}

function mapUvToWorld(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  uv0: THREE.Vector2,
  uv1: THREE.Vector2,
  uv2: THREE.Vector2,
  u: number,
  v: number
): THREE.Vector3 | null {
  const du1 = uv1.x - uv0.x;
  const dv1 = uv1.y - uv0.y;
  const du2 = uv2.x - uv0.x;
  const dv2 = uv2.y - uv0.y;
  const det = du1 * dv2 - du2 * dv1;
  if (Math.abs(det) < 1e-7) return null;
  const su = u - uv0.x;
  const sv = v - uv0.y;
  const b1 = (su * dv2 - sv * du2) / det;
  const b2 = (du1 * sv - dv1 * su) / det;
  const b0 = 1 - b1 - b2;
  return new THREE.Vector3()
    .addScaledVector(p0, b0)
    .addScaledVector(p1, b1)
    .addScaledVector(p2, b2);
}

/**
 * Merges coplanar adjacent fragments of standalone window tiles (fixing split
 * 2nd-floor & ground `wideFactory` 0.49m+1.04m and 2.40m+0.65m windows!).
 */
function mergeStandaloneRects(rawRects: Array<{
  kind: WindowKind;
  x0: number; x1: number; y0: number; y1: number; z0: number; z1: number;
  normal: THREE.Vector3;
}>): WindowPlacement[] {
  const used = new Array<boolean>(rawRects.length).fill(false);
  const out: WindowPlacement[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < rawRects.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const base = rawRects[i];
    let x0 = base.x0, x1 = base.x1, y0 = base.y0, y1 = base.y1, z0 = base.z0, z1 = base.z1;
    const alongX = Math.abs(base.normal.z) > Math.abs(base.normal.x);
    const planeCoord = alongX ? (z0 + z1) * 0.5 : (x0 + x1) * 0.5;

    // Grow cluster to absorb any touching split strips on the exact same plane & style
    let grew = true;
    while (grew) {
      grew = false;
      for (let j = 0; j < rawRects.length; j++) {
        if (used[j]) continue;
        const r = rawRects[j];
        if (r.kind !== base.kind) continue;
        if (r.normal.dot(base.normal) < 0.9) continue;
        const rPlane = alongX ? (r.z0 + r.z1) * 0.5 : (r.x0 + r.x1) * 0.5;
        if (Math.abs(rPlane - planeCoord) > 0.08) continue;

        const rU0 = alongX ? r.x0 : r.z0;
        const rU1 = alongX ? r.x1 : r.z1;
        const cU0 = alongX ? x0 : z0;
        const cU1 = alongX ? x1 : z1;
        const touchU = rU0 <= cU1 + 0.08 && rU1 >= cU0 - 0.08;
        const touchV = r.y0 <= y1 + 0.08 && r.y1 >= y0 - 0.08;
        if (!touchU || !touchV) continue;

        const nextSpan = Math.max(cU1, rU1) - Math.min(cU0, rU0);
        const nextH = Math.max(y1, r.y1) - Math.min(y0, r.y0);
        if (nextSpan > 4.2 || nextH > 3.2) continue;

        used[j] = true;
        x0 = Math.min(x0, r.x0); x1 = Math.max(x1, r.x1);
        y0 = Math.min(y0, r.y0); y1 = Math.max(y1, r.y1);
        z0 = Math.min(z0, r.z0); z1 = Math.max(z1, r.z1);
        grew = true;
      }
    }

    const width = alongX ? x1 - x0 : z1 - z0;
    const height = y1 - y0;
    if (width < 0.45 || height < 0.45) continue;

    const norm = base.normal.clone().setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(up, norm).normalize();
    out.push({
      kind: base.kind,
      center: new THREE.Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5),
      right,
      up: up.clone(),
      normal: norm,
      width,
      height,
    });
  }
  return out;
}

/**
 * Builds ALL 8 distinct Shanghai window styles across both ground & 2nd floors
 * (including previously missed concrete barred vent windows & split 2nd-floor
 * factory windows), with slim beveled steel frames, wall grime/AO decals, and
 * per-pane dirty reflective glass — batched by material for crisp mobile FPS.
 */
export function buildShanghaiWindows(
  meshes: THREE.Mesh[],
  aniso: number,
  castShadow: boolean
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'shanghai_windows';

  const mats = {
    brownFrame: createGrittyFrameMaterial([88, 72, 54], [68, 42, 24], 0.90, 0.14, 0.22, aniso, 11.7),
    sashGreen: createGrittyFrameMaterial([70, 92, 98], [110, 74, 46], 0.80, 0.44, 0.28, aniso, 27.3),
    muntinDark: createGrittyFrameMaterial([42, 50, 54], [84, 54, 34], 0.76, 0.58, 0.28, aniso, 41.9),
    charcoalSteel: createGrittyFrameMaterial([52, 56, 60], [92, 58, 36], 0.78, 0.54, 0.26, aniso, 33.1),
    whiteFrame: createGrittyFrameMaterial([176, 174, 166], [104, 88, 68], 0.86, 0.14, 0.22, aniso, 53.1),
    rustBar: createGrittyFrameMaterial([56, 48, 42], [112, 62, 30], 0.84, 0.62, 0.28, aniso, 67.5),
    concreteSill: createGrittyFrameMaterial([132, 130, 122], [86, 82, 74], 0.94, 0.04, 0.16, aniso, 71.9),
    darkReveal: createGrittyFrameMaterial([46, 48, 46], [72, 50, 32], 0.90, 0.22, 0.18, aniso, 83.3),
    alumTrim: createGrittyFrameMaterial([118, 122, 124], [82, 74, 62], 0.68, 0.62, 0.34, aniso, 91.7),
    timberTeal: createGrittyFrameMaterial([62, 82, 74], [88, 68, 44], 0.88, 0.08, 0.20, aniso, 97.1),
    stainDecal: createWallGrimeStainMaterial(aniso),

    brickGlass: createPerPaneGlassMaterial({
      w: 1024, h: 640, tintRgb: [104, 122, 130], interiorRgb: [24, 30, 34],
      bays: 3, subCols: 3, upperRows: 2, lowerRows: 3, transomFrac: 0.637, seed: 19.3, aniso,
    }),
    wideGlass: createPerPaneGlassMaterial({
      w: 768, h: 384, tintRgb: [86, 104, 114], interiorRgb: [20, 26, 30],
      bays: 5, subCols: 1, upperRows: 1, lowerRows: 2, transomFrac: 0.52, seed: 47.1, aniso,
    }),
    barredGlass: createPerPaneGlassMaterial({
      w: 512, h: 384, tintRgb: [72, 84, 88], interiorRgb: [14, 18, 20],
      bays: 2, subCols: 1, upperRows: 1, lowerRows: 2, transomFrac: 0, wired: true, seed: 61.7, aniso,
    }),
    darkGlass: createPerPaneGlassMaterial({
      w: 640, h: 384, tintRgb: [68, 78, 86], interiorRgb: [16, 20, 24],
      bays: 5, subCols: 1, upperRows: 0, lowerRows: 3, transomFrac: 0,
      boardedPanes: [[1, 1], [3, 2]], seed: 73.9, aniso,
    }),
    tealGlass: createPerPaneGlassMaterial({
      w: 512, h: 512, tintRgb: [82, 124, 112], interiorRgb: [24, 42, 38],
      bays: 3, subCols: 1, upperRows: 0, lowerRows: 4, transomFrac: 0, wired: true, seed: 83.7, aniso,
    }),
    whiteGlass: createPerPaneGlassMaterial({
      w: 512, h: 512, tintRgb: [96, 110, 120], interiorRgb: [22, 26, 30],
      bays: 4, subCols: 1, upperRows: 0, lowerRows: 4, transomFrac: 0, seed: 103.3, aniso,
    }),
    smallGlass: createPerPaneGlassMaterial({
      w: 384, h: 256, tintRgb: [78, 92, 98], interiorRgb: [18, 22, 26],
      bays: 2, subCols: 1, upperRows: 0, lowerRows: 1, transomFrac: 0, seed: 127.9, aniso,
    }),
  };

  const placements: WindowPlacement[] = [];
  const standaloneRaw: Array<{
    kind: WindowKind;
    x0: number; x1: number; y0: number; y1: number; z0: number; z1: number;
    normal: THREE.Vector3;
  }> = [];
  const seen = new Set<string>();

  const pushUnique = (p: WindowPlacement) => {
    const key = `${p.kind}|${p.center.x.toFixed(1)},${p.center.y.toFixed(1)},${p.center.z.toFixed(1)}|${Math.round(p.normal.x)},${Math.round(p.normal.z)}`;
    if (seen.has(key)) return;
    seen.add(key);
    placements.push(p);
  };

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const uv0 = new THREE.Vector2();
  const uv1 = new THREE.Vector2();
  const uv2 = new THREE.Vector2();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const tryOverlaySubRect = (
    kind: WindowKind,
    uMin: number, uMax: number, vMin: number, vMax: number,
    tuMin: number, tuMax: number, tvMin: number, tvMax: number,
    triNormal: THREE.Vector3
  ) => {
    if (tuMin > uMin + 0.006 || tuMax < uMax - 0.006 || tvMin > vMin + 0.006 || tvMax < vMax - 0.006) return;
    const bl = mapUvToWorld(p0, p1, p2, uv0, uv1, uv2, uMin, vMin);
    const br = mapUvToWorld(p0, p1, p2, uv0, uv1, uv2, uMax, vMin);
    const tl = mapUvToWorld(p0, p1, p2, uv0, uv1, uv2, uMin, vMax);
    const tr = mapUvToWorld(p0, p1, p2, uv0, uv1, uv2, uMax, vMax);
    if (!bl || !br || !tl || !tr) return;

    // Handle rotated atlas tiles (e.g. concreteBarred where u runs vertically!)
    const horizSpan = bl.distanceTo(br);
    const vertSpan = bl.distanceTo(tl);
    const isRotated = Math.abs(br.y - bl.y) > horizSpan * 0.6;
    const width = isRotated ? vertSpan : horizSpan;
    const height = isRotated ? horizSpan : vertSpan;
    if (width < 0.45 || height < 0.40 || width > 8 || height > 6) return;

    const center = new THREE.Vector3().add(bl).add(br).add(tl).add(tr).multiplyScalar(0.25);
    const norm = triNormal.clone().setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(up, norm).normalize();
    pushUnique({ kind, center, right, up: up.clone(), normal: norm, width, height });
  };

  for (const mesh of meshes) {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    const idx = geo.getIndex();
    if (!pos || !uv || !idx) continue;

    for (let i = 0; i < idx.count; i += 3) {
      const i0 = idx.getX(i);
      const i1 = idx.getX(i + 1);
      const i2 = idx.getX(i + 2);

      uv0.set(uv.getX(i0), uv.getY(i0));
      uv1.set(uv.getX(i1), uv.getY(i1));
      uv2.set(uv.getX(i2), uv.getY(i2));
      const cu = (uv0.x + uv1.x + uv2.x) / 3;
      const cv = (uv0.y + uv1.y + uv2.y) / 3;

      const isBrickTile = cu >= 0.562 && cu <= 0.715 && cv >= 0.716 && cv <= 0.858;
      const isWhiteTile = cu >= 0.562 && cu <= 0.715 && cv >= 0.432 && cv <= 0.572;
      const isConcreteTile = cu >= 0.002 && cu <= 0.140 && cv >= 0.002 && cv <= 0.150;
      const isWideWin = cu >= 0.142 && cu <= 0.285 && cv >= 0.572 && cv <= 0.648;
      const isBarredWin = cu >= 0.142 && cu <= 0.285 && cv >= 0.648 && cv <= 0.722;
      const isDarkGrid = cu >= 0.002 && cu <= 0.140 && cv >= 0.640 && cv <= 0.722;
      const isTealWin = cu >= 0.002 && cu <= 0.140 && cv >= 0.862 && cv <= 0.998;
      const isWhiteWin = cu >= 0.142 && cu <= 0.280 && cv >= 0.862 && cv <= 0.998;

      if (!isBrickTile && !isWhiteTile && !isConcreteTile && !isWideWin && !isBarredWin && !isDarkGrid && !isTealWin && !isWhiteWin) {
        continue;
      }

      p0.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
      p1.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
      p2.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);

      e1.subVectors(p1, p0);
      e2.subVectors(p2, p0);
      n.crossVectors(e1, e2).normalize();
      if (Math.abs(n.y) > 0.25) continue;

      const tuMin = Math.min(uv0.x, uv1.x, uv2.x);
      const tuMax = Math.max(uv0.x, uv1.x, uv2.x);
      const tvMin = Math.min(uv0.y, uv1.y, uv2.y);
      const tvMax = Math.max(uv0.y, uv1.y, uv2.y);

      if (isBrickTile) {
        tryOverlaySubRect('brickFactory', 0.6048, 0.6704, 0.7666, 0.8203, tuMin, tuMax, tvMin, tvMax, n);
        continue;
      }
      if (isWhiteTile) {
        tryOverlaySubRect('whiteTileSmall', 0.5955, 0.6300, 0.5195, 0.5432, tuMin, tuMax, tvMin, tvMax, n);
        tryOverlaySubRect('whiteTileSmall', 0.6465, 0.6800, 0.5195, 0.5432, tuMin, tuMax, tvMin, tvMax, n);
        continue;
      }
      if (isConcreteTile) {
        tryOverlaySubRect('concreteBarred', 0.0430, 0.0947, 0.0615, 0.0977, tuMin, tuMax, tvMin, tvMax, n);
        continue;
      }

      const kind: WindowKind = isWideWin
        ? 'wideFactory'
        : isBarredWin
          ? 'barredGrille'
          : isDarkGrid
            ? 'darkGrid'
            : isTealWin
              ? 'tealSash'
              : 'whiteGrid';

      standaloneRaw.push({
        kind,
        x0: Math.min(p0.x, p1.x, p2.x),
        x1: Math.max(p0.x, p1.x, p2.x),
        y0: Math.min(p0.y, p1.y, p2.y),
        y1: Math.max(p0.y, p1.y, p2.y),
        z0: Math.min(p0.z, p1.z, p2.z),
        z1: Math.max(p0.z, p1.z, p2.z),
        normal: n.clone(),
      });
    }
  }

  for (const mp of mergeStandaloneRects(standaloneRaw)) {
    pushUnique(mp);
  }

  // Batch all static window sub-meshes by material into ~12 draw calls for locked mobile FPS
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const toDispose = new Set<THREE.BufferGeometry>();
  for (const p of placements) {
    const unit = buildWindowUnit(p, mats, castShadow);
    unit.updateMatrixWorld(true);
    unit.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = obj.material as THREE.Material;
      const raw = obj.geometry;
      const geo = (raw.index ? raw.toNonIndexed() : raw.clone()).applyMatrix4(obj.matrixWorld);
      if (!geo.getAttribute('normal')) geo.computeVertexNormals();
      for (const attr of Object.keys(geo.attributes)) {
        if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') geo.deleteAttribute(attr);
      }
      let list = buckets.get(mat);
      if (!list) {
        list = [];
        buckets.set(mat, list);
      }
      list.push(geo);
      toDispose.add(raw);
    });
  }
  for (const raw of toDispose) raw.dispose();

  for (const [mat, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    const isGlass =
      mat === mats.brickGlass ||
      mat === mats.wideGlass ||
      mat === mats.barredGlass ||
      mat === mats.darkGlass ||
      mat === mats.tealGlass ||
      mat === mats.whiteGlass ||
      mat === mats.smallGlass;
    const isDecal = mat === mats.stainDecal;
    mesh.castShadow = castShadow && !isGlass && !isDecal;
    mesh.receiveShadow = castShadow && !isDecal;
    root.add(mesh);
  }

  return root;
}
