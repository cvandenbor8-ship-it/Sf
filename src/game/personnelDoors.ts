import * as THREE from 'three';

export interface PersonnelDoorSpec {
  id: string;
  cx: number;
  minY: number;
  cz: number;
  width: number;
  height: number;
  rotY: number; // local +Z faces outward along door normal
}

/**
 * Complete UV-verified inventory of all 7 single steel personnel doors
 * (22 exact triangles in atlas tile u:[0.855..0.990], v:[0.648..0.712]).
 * Remodeled strictly after the uploaded commercial steel personnel door
 * reference while preserving the classic Shanghai slate blue-grey steel color.
 */
export const SHANGHAI_PERSONNEL_DOORS: PersonnelDoorSpec[] = [
  { id: 'mid-central-s', cx: 7.62, minY: 2.51, cz: 9.14, width: 1.92, height: 2.74, rotY: 0 },
  { id: 'east-tile-1', cx: 24.38, minY: 2.15, cz: 58.42, width: 1.52, height: 2.44, rotY: Math.PI * 0.5 },
  { id: 'east-tile-2', cx: 24.38, minY: 2.15, cz: 48.26, width: 1.52, height: 2.44, rotY: Math.PI * 0.5 },
  { id: 'south-tile-1', cx: 12.70, minY: 2.15, cz: 46.74, width: 1.52, height: 2.44, rotY: Math.PI },
  { id: 'south-tile-2f', cx: 17.78, minY: 5.20, cz: 51.82, width: 1.52, height: 2.44, rotY: Math.PI },
  { id: 'north-central', cx: 2.54, minY: 2.51, cz: -4.06, width: 1.92, height: 2.74, rotY: Math.PI },
  { id: 'west-quay', cx: -36.58, minY: 2.51, cz: 17.78, width: 1.92, height: 2.74, rotY: Math.PI * 0.5 },
];

export interface OfficeDoorSpec {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isOpenBox: boolean;
  rotY: number;
}

/**
 * Exact UV-verified inventory of all 5 classic weathered rusty-steel office/warehouse doors
 * in atlas tile u:[0.01..0.10], v:[0.39..0.43] (3 ajar double-sided interior/office doors + 2 closed corridor doors).
 */
export const SHANGHAI_OFFICE_DOORS: OfficeDoorSpec[] = [
  { id: 'east-office', minX: 20.930, maxX: 21.082, minY: 2.51, maxY: 5.05, minZ: 8.636, maxZ: 10.160, isOpenBox: true, rotY: Math.PI * 0.5 },
  { id: 'north-office', minX: 10.160, maxX: 11.756, minY: 2.51, maxY: 5.05, minZ: -29.021, maxZ: -28.868, isOpenBox: true, rotY: 0 },
  { id: 'se-office', minX: 27.026, maxX: 27.178, minY: 2.51, maxY: 5.05, minZ: 30.480, maxZ: 32.004, isOpenBox: true, rotY: Math.PI * 0.5 },
  { id: 'mid-wh-closed', minX: 11.735, maxX: 13.665, minY: 2.51, maxY: 5.25, minZ: -9.144, maxZ: -9.144, isOpenBox: false, rotY: Math.PI },
  { id: 'west-corridor', minX: -7.112, maxX: -7.112, minY: 2.51, maxY: 5.25, minZ: -3.505, maxZ: -1.575, isOpenBox: false, rotY: Math.PI * 0.5 },
];

export interface LouveredOfficeDoorSpec {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isOpenBox: boolean;
  rotY: number;
  latchSide: -1 | 1;
}

/**
 * Exact UV-verified inventory of all 3 white/cool-grey louvered office doors with upper dark glass window
 * (19 exact triangles in atlas tile u:[0.045..0.100], v:[0.590..0.645]).
 */
export const SHANGHAI_LOUVERED_DOORS: LouveredOfficeDoorSpec[] = [
  { id: 'main-office-open', minX: -6.807, maxX: -6.655, minY: 2.815, maxY: 5.558, minZ: 13.310, maxZ: 15.240, isOpenBox: true, rotY: -Math.PI * 0.5, latchSide: -1 },
  { id: 'west-office-open', minX: -17.170, maxX: -15.240, minY: 2.815, maxY: 5.558, minZ: 26.975, maxZ: 27.127, isOpenBox: true, rotY: 0, latchSide: -1 },
  { id: 'south-office-closed', minX: -8.585, maxX: -6.655, minY: 2.815, maxY: 5.558, minZ: 30.480, maxZ: 30.480, isOpenBox: false, rotY: Math.PI, latchSide: -1 },
];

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
    fx *= 2.04;
    fy *= 2.08;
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
  tex.anisotropy = Math.min(16, aniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates ultra-crisp 1024×1024 painted steel personnel door PBR textures
 * matching the classic Shanghai slate blue-grey steel color (rgb ~91, 108, 114)
 * with realistic micro-stipple powder coat, subtle weathered damp kick patina,
 * fine edge chips, handle smudge, and crisp shadow AO.
 */
function createPersonnelDoorMaterial(aniso: number): THREE.MeshStandardMaterial {
  const w = 1024;
  const h = 1024;
  const [ac, a] = makeCanvas(w, h);
  const [bc, b] = makeCanvas(w, h);
  const [rc, r] = makeCanvas(w, h);

  const baseR = 88;
  const baseG = 106;
  const baseB = 113;

  const aImg = a.createImageData(w, h);
  const bImg = b.createImageData(w, h);
  const rImg = r.createImageData(w, h);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  for (let y = 0; y < h; y++) {
    const vn = y / h;
    const botGrime = Math.pow(Math.max(0, (vn - 0.62) / 0.38), 1.45);
    const topShade = vn < 0.045 ? 0.72 + (vn / 0.045) * 0.28 : 1.0;

    for (let x = 0; x < w; x++) {
      const un = x / w;
      const i = (y * w + x) * 4;

      const stipple = hash2(x * 1.19 + 17.3, y * 1.13 - 9.7);
      const patch = fbm(x * 0.011 + 5.1, y * 0.013 - 2.9);
      const grit = fbm(x * 0.045 - 8.3, y * 0.045 + 11.7);

      const edgeDist = Math.min(un, 1 - un);
      const sideAO = edgeDist < 0.03 ? 0.68 + (edgeDist / 0.03) * 0.32 : 1.0;

      // Subtle rust & dirt blotching only near bottom kick zone & lower edge
      const rust = Math.max(0, botGrime * (patch * 0.75 + grit * 0.45) - 0.38) * 1.5;
      const dampPatch = Math.max(0, (botGrime * 0.9 + (patch - 0.52) * 0.35)) * 0.26;
      const chip = Math.max(0, grit - 0.72) * botGrime * 0.9;

      const shade = topShade * sideAO * (0.91 + (patch - 0.5) * 0.14 + (stipple - 0.5) * 0.09 - dampPatch);
      let rr = baseR * shade;
      let gg = baseG * shade;
      let bb = baseB * shade;

      // Soft lower scuff dust & oxidized warm edge patina
      const rm = Math.min(0.65, rust * 0.48 + chip * 0.35);
      rr = rr * (1 - rm) + 92 * rm;
      gg = gg * (1 - rm) + 64 * rm;
      bb = bb * (1 - rm) + 46 * rm;

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(132 + (stipple - 0.5) * 34 - rm * 42);
      bd[i + 3] = 255;

      // Satin-matte painted commercial steel door (0.64..0.90)
      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(162 + (1 - stipple) * 26 + botGrime * 38 + rm * 42);
      rd[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  // Subtle vertical rain & top frame shadow wash
  for (let s = 0; s < 26; s++) {
    const sx = hash2(s * 3.1, 1.9) * w;
    const sw = 2 + hash2(s, 4.7) * 14;
    const g = a.createLinearGradient(0, 0, 0, h * (0.18 + hash2(s, 7.1) * 0.35));
    g.addColorStop(0, 'rgba(18, 24, 26, 0.24)');
    g.addColorStop(1, 'rgba(18, 24, 26, 0)');
    a.fillStyle = g;
    a.fillRect(sx, 0, sw, h * 0.55);
  }

  // Light fingertip wear smudge around left-side handle zone
  const hg = a.createRadialGradient(w * 0.14, h * 0.53, 12, w * 0.14, h * 0.53, 110);
  hg.addColorStop(0, 'rgba(16, 22, 24, 0.28)');
  hg.addColorStop(1, 'rgba(16, 22, 24, 0)');
  a.fillStyle = hg;
  a.fillRect(0, h * 0.38, 240, 280);

  // Scuffed kick-zone horizontal marks along bottom
  for (let k = 0; k < 22; k++) {
    const kx = hash2(k, 12.1) * w;
    const ky = h * (0.82 + hash2(k, 14.3) * 0.16);
    a.fillStyle = `rgba(38, 42, 40, ${(0.12 + hash2(k, 16.9) * 0.18).toFixed(2)})`;
    a.fillRect(kx, ky, 18 + hash2(k, 18.7) * 55, 2 + hash2(k, 19.9) * 3);
  }

  const botAO = a.createLinearGradient(0, h, 0, h - 52);
  botAO.addColorStop(0, 'rgba(14, 16, 14, 0.52)');
  botAO.addColorStop(1, 'rgba(14, 16, 14, 0)');
  a.fillStyle = botAO;
  a.fillRect(0, h - 52, w, 52);

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    bumpMap: finalizeTex(bc, false, aniso),
    bumpScale: 0.032,
    roughnessMap: finalizeTex(rc, false, aniso),
    roughness: 0.72,
    metalness: 0.42,
    envMapIntensity: 0.38,
  });
}

/**
 * Generates crisp 1024×1024 weathered industrial steel office/warehouse door PBR textures.
 */
function createWeatheredOfficeDoorMaterial(aniso: number): THREE.MeshStandardMaterial {
  const w = 1024;
  const h = 1024;
  const [ac, a] = makeCanvas(w, h);
  const [bc, b] = makeCanvas(w, h);
  const [rc, r] = makeCanvas(w, h);

  const aImg = a.createImageData(w, h);
  const bImg = b.createImageData(w, h);
  const rImg = r.createImageData(w, h);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  for (let y = 0; y < h; y++) {
    const vn = y / h;
    const botRust = Math.pow(Math.max(0, (vn - 0.56) / 0.44), 1.35);
    const topAO = vn < 0.05 ? 0.72 + (vn / 0.05) * 0.28 : 1.0;

    for (let x = 0; x < w; x++) {
      const un = x / w;
      const i = (y * w + x) * 4;
      const edgeAO = Math.min(un, 1 - un) < 0.04 ? 0.70 + (Math.min(un, 1 - un) / 0.04) * 0.30 : 1.0;

      const stip = hash2(x * 1.17 + 4.3, y * 1.11 - 6.1);
      const patch = fbm(x * 0.012 + 2.7, y * 0.014 - 4.1);
      const grit = fbm(x * 0.048 - 7.1, y * 0.048 + 9.3);

      let rr = 96 * topAO * edgeAO + (patch - 0.5) * 28 + (stip - 0.5) * 10;
      let gg = 92 * topAO * edgeAO + (patch - 0.5) * 26 + (stip - 0.5) * 10;
      let bb = 84 * topAO * edgeAO + (patch - 0.5) * 22 + (stip - 0.5) * 9;

      const rustMask = Math.min(1, Math.max(0, (botRust * 0.92 + (patch - 0.45) * 0.55) * (0.45 + grit * 0.75) - 0.28) * 1.55);
      rr = rr * (1 - rustMask * 0.72) + 104 * (rustMask * 0.72);
      gg = gg * (1 - rustMask * 0.72) + 62 * (rustMask * 0.72);
      bb = bb * (1 - rustMask * 0.72) + 40 * (rustMask * 0.72);

      if (Math.abs(vn - 0.50) < 0.012) {
        const s = 0.62 + (Math.abs(vn - 0.50) / 0.012) * 0.38;
        rr *= s; gg *= s; bb *= s;
      }

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(132 + (stip - 0.5) * 32 - rustMask * 38);
      bd[i + 3] = 255;

      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(188 + (patch - 0.5) * 32 + rustMask * 48);
      rd[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  for (let s = 0; s < 30; s++) {
    const sx = hash2(s * 2.9, 5.1) * w;
    const sw = 2 + hash2(s, 3.7) * 14;
    const g = a.createLinearGradient(0, 0, 0, h * (0.28 + hash2(s, 8.1) * 0.45));
    g.addColorStop(0, 'rgba(26, 22, 18, 0.28)');
    g.addColorStop(1, 'rgba(26, 22, 18, 0)');
    a.fillStyle = g;
    a.fillRect(sx, 0, sw, h * 0.72);
  }
  a.strokeStyle = 'rgba(22, 20, 18, 0.52)';
  a.lineWidth = 4;
  a.strokeRect(72, 68, w - 144, h * 0.36);
  a.strokeRect(72, h * 0.56, w - 144, h * 0.36);

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    bumpMap: finalizeTex(bc, false, aniso),
    bumpScale: 0.042,
    roughnessMap: finalizeTex(rc, false, aniso),
    roughness: 0.84,
    metalness: 0.38,
    envMapIntensity: 0.28,
  });
}

/**
 * Generates crisp 1024×1024 satin off-white / cool-grey painted steel office door PBR textures.
 */
function createLouveredOfficeDoorMaterial(aniso: number): THREE.MeshStandardMaterial {
  const w = 1024;
  const h = 1024;
  const [ac, a] = makeCanvas(w, h);
  const [bc, b] = makeCanvas(w, h);
  const [rc, r] = makeCanvas(w, h);

  const aImg = a.createImageData(w, h);
  const bImg = b.createImageData(w, h);
  const rImg = r.createImageData(w, h);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  for (let y = 0; y < h; y++) {
    const vn = y / h;
    const botScuff = Math.pow(Math.max(0, (vn - 0.72) / 0.28), 1.5);
    const topAO = vn < 0.04 ? 0.82 + (vn / 0.04) * 0.18 : 1.0;

    for (let x = 0; x < w; x++) {
      const un = x / w;
      const i = (y * w + x) * 4;
      const edgeDist = Math.min(un, 1 - un);
      const sideAO = edgeDist < 0.03 ? 0.80 + (edgeDist / 0.03) * 0.20 : 1.0;

      const stip = hash2(x * 1.15 + 3.1, y * 1.09 - 7.3);
      const patch = fbm(x * 0.011 + 8.3, y * 0.012 - 2.1);

      const shade = topAO * sideAO * (0.94 + (patch - 0.5) * 0.09 + (stip - 0.5) * 0.04 - botScuff * 0.14);
      ad[i] = clampByte(190 * shade);
      ad[i + 1] = clampByte(194 * shade);
      ad[i + 2] = clampByte(198 * shade);
      ad[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(130 + (stip - 0.5) * 20);
      bd[i + 3] = 255;

      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(162 + (patch - 0.5) * 24 + botScuff * 38);
      rd[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  for (let k = 0; k < 18; k++) {
    const kx = hash2(k, 3.3) * w;
    const ky = h * (0.86 + hash2(k, 5.7) * 0.12);
    a.fillStyle = `rgba(68, 70, 72, ${(0.08 + hash2(k, 8.9) * 0.14).toFixed(2)})`;
    a.fillRect(kx, ky, 16 + hash2(k, 11.1) * 48, 2 + hash2(k, 13.7) * 3);
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    bumpMap: finalizeTex(bc, false, aniso),
    bumpScale: 0.018,
    roughnessMap: finalizeTex(rc, false, aniso),
    roughness: 0.64,
    metalness: 0.24,
    envMapIntensity: 0.34,
  });
}

function createDoorSafetyStickerMaterial(aniso: number): THREE.MeshStandardMaterial {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#dde5ee';
  ctx.beginPath();
  ctx.roundRect(10, 10, 108, 108, 18);
  ctx.fill();
  ctx.fillStyle = '#2b5f9e';
  ctx.beginPath();
  ctx.roundRect(18, 18, 92, 68, 12);
  ctx.fill();
  ctx.fillStyle = '#e8eef5';
  ctx.fillRect(32, 34, 64, 10);
  ctx.fillRect(32, 52, 46, 8);
  ctx.fillRect(32, 66, 54, 8);
  ctx.fillStyle = '#475569';
  ctx.fillRect(24, 94, 80, 10);
  return new THREE.MeshStandardMaterial({
    map: finalizeTex(c, true, aniso),
    transparent: true,
    roughness: 0.42,
    metalness: 0.05,
    envMapIntensity: 0.3,
  });
}

/**
 * Builds the sleek circular-rose brushed stainless curved lever handle & lower
 * Euro keyhole cylinder matching the commercial steel personnel door reference.
 */
function buildPersonnelLeverAndLock(
  steelMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  scale: number,
  pointRight = true
): THREE.Group {
  const g = new THREE.Group();
  const dx = pointRight ? 1 : -1;

  const rosePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.034 * scale, 0.0),
    new THREE.Vector2(0.034 * scale, 0.008 * scale),
    new THREE.Vector2(0.028 * scale, 0.013 * scale),
    new THREE.Vector2(0.018 * scale, 0.014 * scale),
    new THREE.Vector2(0.015 * scale, 0.025 * scale),
    new THREE.Vector2(0.0, 0.025 * scale),
  ];
  const roseGeo = new THREE.LatheGeometry(rosePts, 28);
  roseGeo.rotateX(Math.PI * 0.5);
  const rose = new THREE.Mesh(roseGeo, steelMat);
  g.add(rose);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0.024 * scale),
    new THREE.Vector3(0, 0, 0.064 * scale),
    new THREE.Vector3(dx * 0.024 * scale, 0, 0.088 * scale),
    new THREE.Vector3(dx * 0.095 * scale, 0, 0.090 * scale),
    new THREE.Vector3(dx * 0.185 * scale, 0, 0.087 * scale),
  ]);
  const lever = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.014 * scale, 16, false), steelMat);
  g.add(lever);

  const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.014 * scale, 14, 10), steelMat);
  tipCap.position.set(dx * 0.185 * scale, 0, 0.087 * scale);
  g.add(tipCap);

  // Separate circular lower Euro-cylinder keyhole escutcheon (just like the reference photo!)
  const keyRoseGeo = new THREE.CylinderGeometry(0.024 * scale, 0.026 * scale, 0.011 * scale, 22);
  keyRoseGeo.rotateX(Math.PI * 0.5);
  const keyRose = new THREE.Mesh(keyRoseGeo, steelMat);
  keyRose.position.set(0, -0.098 * scale, 0.005 * scale);
  g.add(keyRose);

  const cyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013 * scale, 0.013 * scale, 0.008 * scale, 18).rotateX(Math.PI * 0.5),
    darkMat
  );
  cyl.position.set(0, -0.098 * scale, 0.011 * scale);
  g.add(cyl);

  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.0035 * scale, 0.024 * scale, 0.004 * scale), darkMat);
  slot.position.set(0, -0.104 * scale, 0.014 * scale);
  g.add(slot);

  return g;
}

/**
 * Builds the brushed-aluminum overhead hydraulic door closer + articulated
 * dual-link scissor arm mounted at the top-right (hinge side) of the door leaf.
 */
function buildOverheadDoorCloser(
  silverMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  scale: number
): THREE.Group {
  const g = new THREE.Group();

  // Main beveled rectangular brushed-silver closer body
  const bodyShape = new THREE.Shape();
  const bw = 0.28 * scale;
  const bh = 0.082 * scale;
  const r = 0.008 * scale;
  bodyShape.moveTo(-bw * 0.5 + r, -bh * 0.5);
  bodyShape.lineTo(bw * 0.5 - r, -bh * 0.5);
  bodyShape.quadraticCurveTo(bw * 0.5, -bh * 0.5, bw * 0.5, -bh * 0.5 + r);
  bodyShape.lineTo(bw * 0.5, bh * 0.5 - r);
  bodyShape.quadraticCurveTo(bw * 0.5, bh * 0.5, bw * 0.5 - r, bh * 0.5);
  bodyShape.lineTo(-bw * 0.5 + r, bh * 0.5);
  bodyShape.quadraticCurveTo(-bw * 0.5, bh * 0.5, -bw * 0.5, bh * 0.5 - r);
  bodyShape.lineTo(-bw * 0.5, -bh * 0.5 + r);
  bodyShape.quadraticCurveTo(-bw * 0.5, -bh * 0.5, -bw * 0.5 + r, -bh * 0.5);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.064 * scale,
    bevelEnabled: true,
    bevelThickness: 0.006 * scale,
    bevelSize: 0.005 * scale,
    bevelSegments: 2,
  });
  const body = new THREE.Mesh(bodyGeo, silverMat);
  g.add(body);

  // Dark vertical spindle cap on top of closer body
  const spindle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012 * scale, 0.012 * scale, 0.032 * scale, 12),
    darkMat
  );
  spindle.position.set(-0.085 * scale, bh * 0.5 + 0.014 * scale, 0.036 * scale);
  g.add(spindle);

  // Upper mounting shoe bracket on the top door frame header
  const shoe = new THREE.Mesh(
    new THREE.BoxGeometry(0.095 * scale, 0.042 * scale, 0.048 * scale),
    silverMat
  );
  shoe.position.set(0.02 * scale, bh * 0.5 + 0.086 * scale, 0.022 * scale);
  g.add(shoe);

  // Articulated dual-link scissor arm extending left to elbow then back to frame shoe
  const arm1Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.085 * scale, bh * 0.5 + 0.026 * scale, 0.036 * scale),
    new THREE.Vector3(-0.36 * scale, bh * 0.5 + 0.078 * scale, 0.064 * scale),
  ]);
  const arm1 = new THREE.Mesh(new THREE.TubeGeometry(arm1Curve, 6, 0.009 * scale, 8, false), silverMat);
  g.add(arm1);

  const arm2Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.36 * scale, bh * 0.5 + 0.078 * scale, 0.064 * scale),
    new THREE.Vector3(0.02 * scale, bh * 0.5 + 0.086 * scale, 0.036 * scale),
  ]);
  const arm2 = new THREE.Mesh(new THREE.TubeGeometry(arm2Curve, 6, 0.008 * scale, 8, false), silverMat);
  g.add(arm2);

  // Elbow pivot pin
  const elbow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012 * scale, 0.012 * scale, 0.024 * scale, 10),
    darkMat
  );
  elbow.position.set(-0.36 * scale, bh * 0.5 + 0.078 * scale, 0.064 * scale);
  g.add(elbow);

  return g;
}

/**
 * Adds a sleek brushed-steel barrel hinge with dark knuckle rings & domed caps.
 */
function buildBarrelHinge(
  steelMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  scale: number
): THREE.Group {
  const g = new THREE.Group();
  const r = 0.014 * scale;
  const h = 0.16 * scale;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), steelMat));
  for (const ry of [-0.032 * scale, 0.032 * scale]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.09, r * 1.09, 0.009 * scale, 12), darkMat);
    ring.position.y = ry;
    g.add(ring);
  }
  for (const sy of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), steelMat);
    cap.position.y = sy * (h * 0.5);
    g.add(cap);
  }
  return g;
}

/**
 * Builds all 7 remodeled commercial steel personnel doors matching the uploaded
 * reference while preserving the classic Shanghai slate blue-grey steel color.
 */
export function buildShanghaiPersonnelDoors(aniso: number, castShadow: boolean): THREE.Group {
  const root = new THREE.Group();
  root.name = 'shanghai_personnel_doors';

  const doorMat = createPersonnelDoorMaterial(aniso);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x4b5c63,
    roughness: 0.72,
    metalness: 0.44,
    envMapIntensity: 0.34,
  });
  const shadowGapMat = new THREE.MeshStandardMaterial({
    color: 0x161a1d,
    roughness: 0.92,
    metalness: 0.1,
    envMapIntensity: 0.1,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xbac2c8,
    roughness: 0.30,
    metalness: 0.88,
    envMapIntensity: 0.82,
  });
  const silverCloserMat = new THREE.MeshStandardMaterial({
    color: 0xd0d4d8,
    roughness: 0.28,
    metalness: 0.82,
    envMapIntensity: 0.78,
  });
  const sensorMat = new THREE.MeshStandardMaterial({
    color: 0xcbc9c2,
    roughness: 0.62,
    metalness: 0.08,
    envMapIntensity: 0.25,
  });

  for (const spec of SHANGHAI_PERSONNEL_DOORS) {
    const g = new THREE.Group();
    g.name = `personnel_${spec.id}`;
    g.position.set(spec.cx, spec.minY + spec.height * 0.5, spec.cz);
    g.rotation.y = spec.rotY;

    const w = spec.width;
    const h = spec.height;
    const frameW = Math.min(0.115, w * 0.072);
    const frameD = 0.085;
    const gap = 0.014;
    const leafW = w - (frameW + gap) * 2;
    const leafH = h - frameW - gap - 0.032;
    const leafY = -h * 0.5 + 0.032 + leafH * 0.5;
    const sc = Math.min(1.2, w / 1.48);

    // Solid dark shadow-gap backing plate (seals doorway cleanly behind leaf & zero light leak)
    const backing = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.036), shadowGapMat);
    backing.position.z = 0.018;
    g.add(backing);

    // Outer stepped steel box frame (left jamb, right jamb, top header)
    const jambGeo = new THREE.BoxGeometry(frameW, h, frameD);
    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(jambGeo, frameMat);
      jamb.position.set(sx * (w * 0.5 - frameW * 0.5), 0, frameD * 0.5);
      jamb.castShadow = castShadow;
      jamb.receiveShadow = castShadow;
      g.add(jamb);

      // Subtle dark anchor-bolt caps along inner jamb face (exact detail from reference!)
      for (const ry of [0.34, 0.04, -0.28]) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.012, 8).rotateX(Math.PI * 0.5), shadowGapMat);
        bolt.position.set(sx * (w * 0.5 - frameW * 0.5), h * ry, frameD + 0.002);
        g.add(bolt);
      }
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(w, frameW, frameD), frameMat);
    header.position.set(0, h * 0.5 - frameW * 0.5, frameD * 0.5);
    header.castShadow = castShadow;
    header.receiveShadow = castShadow;
    g.add(header);

    // Brushed aluminum bottom threshold kick strip (exact match to reference!)
    const threshold = new THREE.Mesh(new THREE.BoxGeometry(w - frameW * 1.4, 0.034, frameD + 0.022), steelMat);
    threshold.position.set(0, -h * 0.5 + 0.017, frameD * 0.5 + 0.004);
    g.add(threshold);

    // Heavy flush powder-coated steel door leaf
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.044), doorMat);
    leaf.position.set(0, leafY, 0.056);
    leaf.castShadow = castShadow;
    leaf.receiveShadow = castShadow;
    g.add(leaf);

    // Left-side sleek circular-rose brushed stainless curved lever + lower Euro cylinder lock
    const lever = buildPersonnelLeverAndLock(steelMat, shadowGapMat, sc);
    lever.position.set(-leafW * 0.5 + 0.115 * sc, -h * 0.03, 0.078);
    g.add(lever);

    // Top-right brushed silver hydraulic overhead door closer + articulated scissor arm
    const closer = buildOverheadDoorCloser(silverCloserMat, shadowGapMat, sc);
    closer.position.set(leafW * 0.5 - 0.24 * sc, leafY + leafH * 0.5 - 0.11 * sc, 0.076);
    g.add(closer);

    // Top-left magnetic door contact security sensor box (exact match to reference!)
    const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.052 * sc, 0.165 * sc, 0.040 * sc), sensorMat);
    sensor.position.set(-leafW * 0.5 + 0.046 * sc, leafY + leafH * 0.5 - 0.105 * sc, 0.092);
    g.add(sensor);
    const sensorTrim = new THREE.Mesh(new THREE.BoxGeometry(0.030 * sc, 0.135 * sc, 0.010 * sc), shadowGapMat);
    sensorTrim.position.set(-leafW * 0.5 + 0.046 * sc, leafY + leafH * 0.5 - 0.105 * sc, 0.112);
    g.add(sensorTrim);

    // 3 slim brushed-steel barrel hinges along the RIGHT outer frame edge
    for (const ry of [0.36, 0.0, -0.34]) {
      const hg = buildBarrelHinge(steelMat, shadowGapMat, sc);
      hg.position.set(w * 0.5 - frameW - gap * 0.5, leafY + leafH * ry, 0.084);
      g.add(hg);
    }

    root.add(g);
  }

  // === 5 Classic Weathered Steel Office / Warehouse Doors (3 ajar + 2 closed) ===
  const officeDoorMat = createWeatheredOfficeDoorMaterial(aniso);
  const officeFrameMat = new THREE.MeshStandardMaterial({
    color: 0x3b3833,
    roughness: 0.78,
    metalness: 0.48,
    envMapIntensity: 0.28,
  });
  const agedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x8f9294,
    roughness: 0.38,
    metalness: 0.82,
    envMapIntensity: 0.62,
  });

  for (const spec of SHANGHAI_OFFICE_DOORS) {
    const cx = (spec.minX + spec.maxX) * 0.5;
    const cy = (spec.minY + spec.maxY) * 0.5;
    const cz = (spec.minZ + spec.maxZ) * 0.5;
    const spanX = spec.maxX - spec.minX;
    const spanZ = spec.maxZ - spec.minZ;
    const w = Math.max(spanX, spanZ);
    const h = spec.maxY - spec.minY;
    const thickness = spec.isOpenBox ? Math.max(0.08, Math.min(spanX, spanZ)) : 0.095;
    const sc = Math.min(1.15, w / 1.48);

    const g = new THREE.Group();
    g.name = `office_door_${spec.id}`;
    g.position.set(cx, cy, cz);
    g.rotation.y = spec.rotY;

    const frameW = 0.085;
    const leafW = w - frameW * 1.4;
    const leafH = h - 0.08;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, thickness * 0.72), officeDoorMat);
    leaf.castShadow = castShadow;
    leaf.receiveShadow = castShadow;
    g.add(leaf);

    for (const sx of [-1, 1]) {
      const stile = new THREE.Mesh(new THREE.BoxGeometry(frameW * 0.78, h, thickness * 1.02), officeFrameMat);
      stile.position.set(sx * (w * 0.5 - frameW * 0.39), 0, 0);
      stile.castShadow = castShadow;
      g.add(stile);
    }
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(w, 0.075, thickness * 1.05), officeFrameMat);
    topCap.position.set(0, h * 0.5 - 0.037, 0);
    g.add(topCap);
    const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.24, thickness * 0.84), officeFrameMat);
    kickPlate.position.set(0, -h * 0.5 + 0.14, 0);
    g.add(kickPlate);

    for (const faceDir of spec.isOpenBox ? [-1, 1] : [1]) {
      const zFace = faceDir * (thickness * 0.36);

      const bar = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.96, 0.085, 0.044), officeFrameMat);
      bar.position.set(0, 0.02, zFace + faceDir * 0.024);
      g.add(bar);

      const pushBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015 * sc, 0.015 * sc, leafW * 0.62, 10).rotateZ(Math.PI * 0.5),
        agedSteelMat
      );
      pushBar.position.set(0, 0.02, zFace + faceDir * 0.076);
      g.add(pushBar);
      for (const px of [-leafW * 0.28, leafW * 0.28]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012 * sc, 0.014 * sc, 0.056, 8).rotateX(Math.PI * 0.5),
          agedSteelMat
        );
        post.position.set(px, 0.02, zFace + faceDir * 0.048);
        g.add(post);
      }

      for (const py of [0.56, -0.56]) {
        const railTop = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.78, 0.036, 0.018), officeFrameMat);
        railTop.position.set(0, py + 0.34, zFace + faceDir * 0.010);
        g.add(railTop);
        const railBot = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.78, 0.036, 0.018), officeFrameMat);
        railBot.position.set(0, py - 0.34, zFace + faceDir * 0.010);
        g.add(railBot);
      }

      for (const ry of [0.34, 0.0, -0.34]) {
        const hg = buildBarrelHinge(agedSteelMat, shadowGapMat, sc * 0.9);
        hg.position.set(w * 0.5 - frameW * 0.25, h * ry, zFace + faceDir * 0.022);
        g.add(hg);
      }
    }

    root.add(g);
  }

  // === 3 Classic White/Cool-Grey Louvered Office Doors with Upper Dark Glass Window ===
  const louveredLeafMat = createLouveredOfficeDoorMaterial(aniso);
  const louveredEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xb2b6ba,
    roughness: 0.68,
    metalness: 0.26,
    envMapIntensity: 0.30,
  });
  const gasketMat = new THREE.MeshStandardMaterial({
    color: 0x22262b,
    roughness: 0.78,
    metalness: 0.14,
    envMapIntensity: 0.18,
  });
  const obsGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x101c26,
    roughness: 0.09,
    metalness: 0.18,
    reflectivity: 0.85,
    clearcoat: 0.7,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.88,
  });
  const louverSlatMat = new THREE.MeshStandardMaterial({
    color: 0xa2a7ac,
    roughness: 0.56,
    metalness: 0.36,
    envMapIntensity: 0.38,
  });
  const louverFrameMat = new THREE.MeshStandardMaterial({
    color: 0x8e9399,
    roughness: 0.60,
    metalness: 0.32,
    envMapIntensity: 0.34,
  });
  const stickerMat = createDoorSafetyStickerMaterial(aniso);

  for (const spec of SHANGHAI_LOUVERED_DOORS) {
    const cx = (spec.minX + spec.maxX) * 0.5;
    const cy = (spec.minY + spec.maxY) * 0.5;
    const cz = (spec.minZ + spec.maxZ) * 0.5;
    const spanX = spec.maxX - spec.minX;
    const spanZ = spec.maxZ - spec.minZ;
    const w = Math.max(spanX, spanZ);
    const h = spec.maxY - spec.minY;
    const thickness = spec.isOpenBox ? Math.max(0.09, Math.min(spanX, spanZ)) : 0.095;
    const sc = Math.min(1.15, w / 1.56);

    const g = new THREE.Group();
    g.name = `louvered_door_${spec.id}`;
    g.position.set(cx, cy, cz);
    g.rotation.y = spec.rotY;

    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, h, thickness), louveredLeafMat);
    leaf.castShadow = castShadow;
    leaf.receiveShadow = castShadow;
    g.add(leaf);

    const edgeThick = 0.042;
    for (const sx of [-1, 1]) {
      const stile = new THREE.Mesh(new THREE.BoxGeometry(edgeThick, h, thickness + 0.008), louveredEdgeMat);
      stile.position.set(sx * (w * 0.5 - edgeThick * 0.5), 0, 0);
      g.add(stile);
    }
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(w, 0.046, thickness + 0.010), louveredEdgeMat);
    topCap.position.set(0, h * 0.5 - 0.023, 0);
    g.add(topCap);

    const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.18, thickness + 0.008), agedSteelMat);
    kickPlate.position.set(0, -h * 0.5 + 0.11, 0);
    g.add(kickPlate);

    const winW = w * 0.68;
    const winH = h * 0.41;
    const winY = h * 0.175;
    const bezelT = 0.046;

    const louvW = w * 0.52;
    const louvH = h * 0.255;
    const louvY = -h * 0.255;
    const louvBezel = 0.036;

    for (const faceDir of spec.isOpenBox ? [1, -1] : [1]) {
      const zFace = faceDir * (thickness * 0.5);

      const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), obsGlassMat);
      glass.position.set(0, winY, zFace + faceDir * 0.008);
      if (faceDir < 0) glass.rotation.y = Math.PI;
      g.add(glass);

      for (const sy of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(winW + bezelT * 2, bezelT, 0.028), gasketMat);
        rail.position.set(0, winY + sy * (winH * 0.5 + bezelT * 0.42), zFace + faceDir * 0.012);
        g.add(rail);
      }
      for (const sx of [-1, 1]) {
        const stile = new THREE.Mesh(new THREE.BoxGeometry(bezelT, winH, 0.028), gasketMat);
        stile.position.set(sx * (winW * 0.5 + bezelT * 0.42), winY, zFace + faceDir * 0.012);
        g.add(stile);
      }

      const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.145 * sc, 0.145 * sc), stickerMat);
      sticker.position.set(
        spec.latchSide * (winW * 0.5 - 0.115 * sc),
        winY - winH * 0.5 + 0.115 * sc,
        zFace + faceDir * 0.011
      );
      if (faceDir < 0) sticker.rotation.y = Math.PI;
      g.add(sticker);

      const ventBack = new THREE.Mesh(new THREE.PlaneGeometry(louvW, louvH), shadowGapMat);
      ventBack.position.set(0, louvY, zFace + faceDir * 0.004);
      if (faceDir < 0) ventBack.rotation.y = Math.PI;
      g.add(ventBack);

      for (const sy of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(louvW + louvBezel * 2, louvBezel, 0.030), louverFrameMat);
        rail.position.set(0, louvY + sy * (louvH * 0.5 + louvBezel * 0.42), zFace + faceDir * 0.014);
        g.add(rail);
      }
      for (const sx of [-1, 1]) {
        const stile = new THREE.Mesh(new THREE.BoxGeometry(louvBezel, louvH, 0.030), louverFrameMat);
        stile.position.set(sx * (louvW * 0.5 + louvBezel * 0.42), louvY, zFace + faceDir * 0.014);
        g.add(stile);
      }

      const numSlats = 8;
      const slatStep = (louvH - 0.04) / numSlats;
      for (let s = 0; s < numSlats; s++) {
        const sy = louvY - louvH * 0.5 + 0.02 + slatStep * (s + 0.5);
        const slat = new THREE.Mesh(new THREE.BoxGeometry(louvW - 0.012, 0.016, 0.048), louverSlatMat);
        slat.position.set(0, sy, zFace + faceDir * 0.014);
        slat.rotation.x = faceDir * 0.58;
        g.add(slat);
      }

      const lx = spec.latchSide * (w * 0.5 - 0.145 * sc);
      const pointRightLocal = spec.latchSide < 0 ? faceDir > 0 : faceDir < 0;
      const lever = buildPersonnelLeverAndLock(steelMat, shadowGapMat, sc * 0.72, pointRightLocal);
      lever.position.set(lx, -h * 0.03, zFace);
      if (faceDir < 0) lever.rotation.y = Math.PI;
      g.add(lever);

      const hx = -spec.latchSide * (w * 0.5 - 0.018);
      for (const ry of [0.35, 0.0, -0.35]) {
        const hg = buildBarrelHinge(agedSteelMat, shadowGapMat, sc * 0.85);
        hg.position.set(hx, h * ry, zFace + faceDir * 0.016);
        g.add(hg);
      }
    }

    root.add(g);
  }

  return root;
}

/**
 * Removes ONLY the 22 exact triangles of the 7 single steel personnel doors,
 * leaving wooden doors, garage doors, walls, and Classic 2004 untouched.
 */
export function stripClassicPersonnelDoorTriangles(
  srcGeo: THREE.BufferGeometry,
  worldMatrix: THREE.Matrix4
): THREE.BufferGeometry {
  const pos = srcGeo.getAttribute('position');
  const uv = srcGeo.getAttribute('uv');
  const idx = srcGeo.getIndex();
  if (!pos || !idx) return srcGeo.clone();

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();

  const isDoorUv = (u: number, v: number) =>
    u >= 0.855 && u <= 0.990 && v >= 0.648 && v <= 0.712;

  const isOfficeDoorUv = (u: number, v: number) =>
    u >= 0.005 && u <= 0.125 && v >= 0.375 && v <= 0.440;

  const isLouveredDoorUv = (u: number, v: number) =>
    u >= 0.042 && u <= 0.105 && v >= 0.585 && v <= 0.648;

  const insideAny = (v: THREE.Vector3) => {
    for (const d of SHANGHAI_PERSONNEL_DOORS) {
      const alongZ = Math.abs(Math.sin(d.rotY)) > 0.7;
      const halfSpan = d.width * 0.5 + 0.08;
      const dx = Math.abs(v.x - d.cx);
      const dz = Math.abs(v.z - d.cz);
      const hitXZ = alongZ ? dx <= 0.14 && dz <= halfSpan : dx <= halfSpan && dz <= 0.14;
      if (hitXZ && v.y >= d.minY - 0.06 && v.y <= d.minY + d.height + 0.06) return true;
    }
    return false;
  };

  const insideAnyOfficeDoor = (v: THREE.Vector3) => {
    for (const d of SHANGHAI_OFFICE_DOORS) {
      if (
        v.x >= d.minX - 0.05 && v.x <= d.maxX + 0.05 &&
        v.y >= d.minY - 0.06 && v.y <= d.maxY + 0.06 &&
        v.z >= d.minZ - 0.05 && v.z <= d.maxZ + 0.05
      ) {
        return true;
      }
    }
    return false;
  };

  const insideAnyLouveredDoor = (v: THREE.Vector3) => {
    for (const d of SHANGHAI_LOUVERED_DOORS) {
      if (
        v.x >= d.minX - 0.05 && v.x <= d.maxX + 0.05 &&
        v.y >= d.minY - 0.06 && v.y <= d.maxY + 0.06 &&
        v.z >= d.minZ - 0.05 && v.z <= d.maxZ + 0.05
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
    if (uv) {
      const cu = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
      const cv = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
      if (isDoorUv(cu, cv)) {
        va.fromBufferAttribute(pos, i0).applyMatrix4(worldMatrix);
        vb.fromBufferAttribute(pos, i1).applyMatrix4(worldMatrix);
        vc.fromBufferAttribute(pos, i2).applyMatrix4(worldMatrix);
        if (insideAny(va) && insideAny(vb) && insideAny(vc)) continue;
      } else if (isOfficeDoorUv(cu, cv)) {
        va.fromBufferAttribute(pos, i0).applyMatrix4(worldMatrix);
        vb.fromBufferAttribute(pos, i1).applyMatrix4(worldMatrix);
        vc.fromBufferAttribute(pos, i2).applyMatrix4(worldMatrix);
        if (insideAnyOfficeDoor(va) && insideAnyOfficeDoor(vb) && insideAnyOfficeDoor(vc)) continue;
      } else if (isLouveredDoorUv(cu, cv)) {
        va.fromBufferAttribute(pos, i0).applyMatrix4(worldMatrix);
        vb.fromBufferAttribute(pos, i1).applyMatrix4(worldMatrix);
        vc.fromBufferAttribute(pos, i2).applyMatrix4(worldMatrix);
        if (insideAnyLouveredDoor(va) && insideAnyLouveredDoor(vb) && insideAnyLouveredDoor(vc)) continue;
      }
    }
    kept.push(i0, i1, i2);
  }

  const out = srcGeo.clone();
  out.setIndex(kept);
  return out;
}
