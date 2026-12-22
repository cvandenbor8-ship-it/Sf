import * as THREE from 'three';

/**
 * Final remastered prop & dockwork module for SF: Shanghai:
 * 1. Wooden dock floorings & wooden sideguards/railings around BOTH harbor boats
 *    and along the submarine quay — rebuilt directly from the exact GLTF triangles
 *    with crisp world-space weathered maritime timber PBR textures (0 gaps, 0 collision drift).
 * 2. All 9 ribbed 55-gallon industrial steel oil barrels (rolled hoops, chimes, bungs, rust PBR).
 * 3. Complete office interior models (7 desks w/ CRT monitors, keyboards, mice, PC towers,
 *    tucked swivel chairs, 3 desk phones, tall packed bookshelf, 3 wooden credenza cabinets,
 *    and 9 emissive twin-tube fluorescent ceiling fixtures — zero extra PointLights).
 */

const WOOD_DOCK_UV = { u0: 0.143, u1: 0.286, v0: 0.714, v1: 0.857 };
const BARREL_LIGHT_UV = { u0: 0.429, u1: 0.571, v0: 0.000, v1: 0.143 };
const BOOKSHELF_UV = { u0: 0.429, u1: 0.571, v0: 0.143, v1: 0.286 };
const OFFICE_PC_UV = { u0: 0.571, u1: 0.714, v0: 0.143, v1: 0.286 };
const OFFICE_PHONE_UV = { u0: 0.286, u1: 0.429, v0: 0.000, v1: 0.143 };
const OFFICE_CAB_UV = { u0: 0.000, u1: 0.143, v0: 0.286, v1: 0.429 };

function inUv(cu: number, cv: number, b: { u0: number; u1: number; v0: number; v1: number }): boolean {
  return cu >= b.u0 && cu <= b.u1 && cv >= b.v0 && cv <= b.v1;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const tx = x - ix;
  const ty = y - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm2(x: number, y: number): number {
  let v = 0;
  let amp = 0.5;
  let fx = x;
  let fy = y;
  for (let o = 0; o < 4; o++) {
    v += noise2(fx, fy) * amp;
    fx *= 2.02;
    fy *= 2.02;
    amp *= 0.5;
  }
  return v;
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

function finalizeTex(canvas: HTMLCanvasElement, srgb: boolean, aniso: number, repeat = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(4, aniso);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// 1. EXACT TRIANGLE CLASSIFIER & STRIPPER
// ============================================================================

function isHarborPropTriangle(
  va: THREE.Vector3,
  vb: THREE.Vector3,
  vc: THREE.Vector3,
  cu: number,
  cv: number
): boolean {
  // All wooden harbor dock floorings & wooden sideguards/railings around boats & submarine
  if (inUv(cu, cv, WOOD_DOCK_UV)) return true;

  const cx = (va.x + vb.x + vc.x) / 3;
  const cy = (va.y + vb.y + vc.y) / 3;
  const cz = (va.z + vb.z + vc.z) / 3;

  // All 9 oil barrels (y < 4.5) + 9 office ceiling fluorescent lights (y 6.8..7.2 inside office)
  if (inUv(cu, cv, BARREL_LIGHT_UV)) {
    if (cy < 4.5) return true;
    if (cy > 6.8 && cy < 7.2 && cx >= -15.0 && cx <= -0.2 && cz >= 15.4 && cz <= 30.2) return true;
  }

  // Office bookshelf (front + sides + top lid)
  if (inUv(cu, cv, BOOKSHELF_UV) && cx >= -4.3 && cx <= -0.2 && cz >= 15.4 && cz <= 16.3 && cy >= 2.7 && cy <= 5.2) {
    return true;
  }
  if (cu >= 0.429 && cu <= 0.571 && cv >= 0.286 && cv <= 0.429 && cx >= -4.3 && cx <= -0.2 && cz >= 15.4 && cz <= 16.3 && cy >= 4.9 && cy <= 5.15) {
    return true;
  }

  // Office west & east desk/monitor/PC clusters + under-desk drawer boxes (NEVER touch rooftop AC units above y=5.2!)
  if (
    (inUv(cu, cv, OFFICE_PC_UV) || (cu >= 0.571 && cu <= 0.714 && cv >= 0.286 && cv <= 0.429)) &&
    cy >= 2.75 &&
    cy <= 5.15
  ) {
    if (cx >= -15.05 && cx <= -13.7 && cz >= 15.4 && cz <= 24.4) return true;
    if (cx >= -1.5 && cx <= -0.2 && cz >= 19.5 && cz <= 26.3) return true;
  }

  // Office 3 desk phones
  if (inUv(cu, cv, OFFICE_PHONE_UV) && cx >= -15.0 && cx <= -0.2 && cz >= 15.4 && cz <= 26.5 && cy >= 3.8 && cy <= 4.3) {
    return true;
  }

  // Office south-wall wooden filing cabinets (NOT the office drop ceiling at y=7.08!)
  if (
    inUv(cu, cv, OFFICE_CAB_UV) &&
    cy >= 2.75 &&
    cy <= 4.85 &&
    cz >= 29.1 &&
    cz <= 30.25 &&
    cx >= -13.3 &&
    cx <= -3.0
  ) {
    return true;
  }

  return false;
}

export function stripClassicHarborPropTriangles(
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

    if (isHarborPropTriangle(va, vb, vc, cu, cv)) continue;
    kept.push(i0, i1, i2);
  }

  const out = srcGeo.clone();
  out.setIndex(kept);
  return out;
}

// ============================================================================
// 2. WEATHERED MARITIME TIMBER MATERIALS (Dock Floorings & Sideguards)
// ============================================================================

function createTimberMaterial(aniso: number, darkGuard: boolean): THREE.MeshStandardMaterial {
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

  const planks = darkGuard ? 5 : 8;
  const plankW = size / planks;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const pIdx = Math.floor(x / plankW);
      const localX = x - pIdx * plankW;
      const edgeDist = Math.min(localX, plankW - localX);

      // Transverse board butt joints staggered per plank
      const jointY = (hash2(pIdx * 5.7, 3.1) * 0.72 + 0.14) * size;
      const distJoint = Math.min(Math.abs(y - jointY), size - Math.abs(y - jointY));

      const seam = edgeDist < 3.2 || (!darkGuard && distJoint < 2.2);
      const bevel = Math.min(1, edgeDist / 9.0);
      const seed = hash2(pIdx * 11.3, 7.9);
      const tint = (seed - 0.5) * 18;

      // Elongated wood grain fibers running along plank length (Y)
      const grain = fbm2(u * 26 + seed * 7.3, v * 3.4 + seed * 2.1);
      const fine = noise2(u * 130 + seed * 13, v * 12);
      const moss = fbm2(u * 6.2 + 2.4, v * 6.2 - 1.8);
      const damp = Math.max(0, moss - 0.54) * 1.6;

      let cr: number;
      let cg: number;
      let cb: number;
      let bump: number;
      let rough: number;

      if (seam) {
        cr = darkGuard ? 24 : 30;
        cg = darkGuard ? 20 : 25;
        cb = darkGuard ? 16 : 20;
        bump = 24;
        rough = 238;
      } else {
        if (darkGuard) {
          // Deep creosote-weathered rough structural timber for sideguards, rails & dock curbs
          cr = 82 + tint + (grain - 0.5) * 32 + (fine - 0.5) * 16;
          cg = 64 + tint * 0.8 + (grain - 0.5) * 26 + (fine - 0.5) * 13;
          cb = 49 + tint * 0.6 + (grain - 0.5) * 20 + (fine - 0.5) * 11;
          rough = 205 + (grain - 0.5) * 34 - damp * 26;
        } else {
          // Sun-bleached weathered cedar/pine harbor boardwalk planks
          cr = 132 + tint + (grain - 0.5) * 38 + (fine - 0.5) * 18;
          cg = 109 + tint * 0.85 + (grain - 0.5) * 32 + (fine - 0.5) * 15;
          cb = 86 + tint * 0.7 + (grain - 0.5) * 26 + (fine - 0.5) * 13;
          rough = 192 + (grain - 0.5) * 36 - damp * 32;
        }

        // Subtle dark saltwater algae / damp weathering patches
        if (damp > 0) {
          cr = cr * (1 - damp * 0.28) + 46 * (damp * 0.28);
          cg = cg * (1 - damp * 0.22) + 56 * (damp * 0.22);
          cb = cb * (1 - damp * 0.28) + 40 * (damp * 0.28);
        }

        // Plank-edge wear & recessed crevice AO
        const ao = 0.64 + 0.36 * bevel;
        cr *= ao;
        cg *= ao;
        cb *= ao;
        bump = 110 + (grain - 0.5) * 58 + (fine - 0.5) * 28 + bevel * 32;

        // Oxidized iron deck nails/bolts near plank butt joints & periodic joists
        if (!darkGuard && (Math.abs(distJoint - 12) < 3.2 || Math.abs(y - size * 0.5) < 3.2)) {
          for (const bx of [plankW * 0.26, plankW * 0.74]) {
            const dy = Math.abs(distJoint - 12) < 3.2 ? distJoint - 12 : y - size * 0.5;
            const d = Math.hypot(localX - bx, dy);
            if (d < 3.0) {
              cr = 44;
              cg = 34;
              cb = 28;
              bump = 78;
              rough = 160;
            }
          }
        }
      }

      const idx = (y * size + x) * 4;
      ad[idx] = clampByte(cr);
      ad[idx + 1] = clampByte(cg);
      ad[idx + 2] = clampByte(cb);
      ad[idx + 3] = 255;
      bd[idx] = bd[idx + 1] = bd[idx + 2] = clampByte(bump);
      bd[idx + 3] = 255;
      rd[idx] = rd[idx + 1] = rd[idx + 2] = clampByte(rough);
      rd[idx + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    bumpMap: finalizeTex(bc, false, aniso),
    bumpScale: darkGuard ? 0.055 : 0.048,
    roughnessMap: finalizeTex(rc, false, aniso),
    roughness: 1.0,
    metalness: 0.04,
    vertexColors: true,
    side: THREE.DoubleSide,
    envMapIntensity: 0.26,
  });
}

function buildWoodenDocks(mapMeshes: THREE.Mesh[], aniso: number, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  group.name = 'harbor_wooden_docks';

  const deck = { pos: [] as number[], norm: [] as number[], uv: [] as number[], col: [] as number[] };
  const guard = { pos: [] as number[], norm: [] as number[], uv: [] as number[], col: [] as number[] };

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();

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
      if (!inUv(cu, cv, WOOD_DOCK_UV)) continue;

      va.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
      vb.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
      vc.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);

      e1.subVectors(vb, va);
      e2.subVectors(vc, va);
      n.crossVectors(e1, e2);
      const len = n.length();
      if (len < 1e-6) continue;
      n.divideScalar(len);

      const isFloor = Math.abs(n.y) > 0.72;
      const bk = isFloor ? deck : guard;
      const useZ = Math.abs(n.x) >= Math.abs(n.z);

      for (const p of [va, vb, vc]) {
        bk.pos.push(p.x, p.y, p.z);
        bk.norm.push(n.x, n.y, n.z);

        if (isFloor) {
          // Align dock planks cleanly perpendicular to ship/submarine piers
          const isWestPier = p.x < -40;
          if (isWestPier) {
            bk.uv.push(p.z * 0.44, p.x * 0.44);
          } else {
            bk.uv.push(p.x * 0.44, p.z * 0.44);
          }
        } else {
          // Horizontal timber rails & dock side bumper beams
          const horiz = useZ ? p.z : p.x;
          bk.uv.push(p.y * 0.78, horiz * 0.46);
        }

        // Subtle macro grime & damp contact AO near water edge / base
        const macro = 0.86 + fbm2(p.x * 0.11 + 2.1, p.z * 0.11 - 3.7) * 0.22;
        const baseAo = isFloor ? 1.0 : 0.80 + Math.min(1, Math.max(0, (p.y - 2.5) / 1.2)) * 0.20;
        const v = Math.min(1, Math.max(0.68, macro * baseAo));
        bk.col.push(v, v, v);
      }
    }
  }

  const addBucket = (
    bk: { pos: number[]; norm: number[]; uv: number[]; col: number[] },
    mat: THREE.MeshStandardMaterial,
    name: string,
    casts: boolean
  ) => {
    if (bk.pos.length === 0) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(bk.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(bk.norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(bk.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(bk.col, 3));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  addBucket(deck, createTimberMaterial(aniso, false), 'dock_wood_flooring', false);
  addBucket(guard, createTimberMaterial(aniso, true), 'dock_wood_sideguards', castShadow);
  return group;
}

// ============================================================================
// 3. ALL 9 RIBBED 55-GALLON INDUSTRIAL STEEL BARRELS
// ============================================================================

type BarrelTone = 'blue' | 'rustRed' | 'olive' | 'charcoal';

const SHANGHAI_BARRELS: Array<{ x: number; y: number; z: number; tone: BarrelTone; rot: number }> = [
  // East warehouse double
  { x: 31.16, y: 2.51, z: 19.55, tone: 'blue', rot: 0.4 },
  { x: 32.05, y: 2.51, z: 19.55, tone: 'rustRed', rot: 2.1 },
  // North warehouse double
  { x: 2.14, y: 2.51, z: -26.17, tone: 'olive', rot: 1.2 },
  { x: 3.03, y: 2.51, z: -26.17, tone: 'blue', rot: -0.7 },
  // East warehouse single
  { x: 28.36, y: 2.51, z: 24.53, tone: 'charcoal', rot: 0.9 },
  // North pier pair
  { x: -0.75, y: 2.76, z: -44.96, tone: 'rustRed', rot: 2.6 },
  { x: -9.72, y: 2.76, z: -44.96, tone: 'olive', rot: -1.3 },
  // North warehouse singles
  { x: 9.42, y: 2.51, z: -29.91, tone: 'charcoal', rot: 1.7 },
  { x: 9.42, y: 2.51, z: -39.85, tone: 'blue', rot: 0.2 },
];

function createBarrelMaterial(tone: BarrelTone, aniso: number): THREE.MeshStandardMaterial {
  const palettes: Record<BarrelTone, { base: [number, number, number]; band: [number, number, number] }> = {
    blue: { base: [44, 78, 114], band: [212, 206, 188] },
    rustRed: { base: [122, 48, 36], band: [204, 188, 146] },
    olive: { base: [74, 84, 58], band: [188, 174, 128] },
    charcoal: { base: [56, 60, 64], band: [196, 152, 46] },
  };
  const pal = palettes[tone];
  const w = 256;
  const h = 256;
  const [ac, a] = makeCanvas(w, h);
  const [bc, b] = makeCanvas(w, h);
  const [rc, r] = makeCanvas(w, h);

  const aImg = a.createImageData(w, h);
  const bImg = b.createImageData(w, h);
  const rImg = r.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const isBand = v > 0.40 && v < 0.54;
    const isHoop = Math.abs(v - 0.33) < 0.025 || Math.abs(v - 0.67) < 0.025 || v < 0.04 || v > 0.96;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const rustN = fbm2(u * 10 + 1.4, v * 8 + 3.2);
      const streak = fbm2(u * 28, v * 4.5);
      const rustMask = Math.max(
        0,
        Math.min(
          1,
          (rustN - 0.55) * 2.1 +
            (isHoop ? 0.38 : 0) +
            (v > 0.85 ? (v - 0.85) * 3.5 : 0) +
            (streak > 0.62 ? (streak - 0.62) * 1.4 : 0)
        )
      );

      let cr = isBand ? pal.band[0] : pal.base[0];
      let cg = isBand ? pal.band[1] : pal.base[1];
      let cb = isBand ? pal.band[2] : pal.base[2];
      const wear = (fbm2(u * 16, v * 16) - 0.5) * 22;
      cr = (cr + wear) * (1 - rustMask * 0.72) + 92 * (rustMask * 0.72);
      cg = (cg + wear) * (1 - rustMask * 0.78) + 48 * (rustMask * 0.78);
      cb = (cb + wear) * (1 - rustMask * 0.82) + 28 * (rustMask * 0.82);

      // Subtle dark scuff shading at bottom & rolled hoops
      if (v > 0.86) {
        const d = 1 - (v - 0.86) * 1.8;
        cr *= d;
        cg *= d;
        cb *= d;
      }

      const idx = (y * w + x) * 4;
      aImg.data[idx] = clampByte(cr);
      aImg.data[idx + 1] = clampByte(cg);
      aImg.data[idx + 2] = clampByte(cb);
      aImg.data[idx + 3] = 255;

      const bp = clampByte(128 + (isHoop ? 60 : 0) + (rustMask * 26) + wear * 0.5);
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bp;
      bImg.data[idx + 3] = 255;

      const rp = clampByte(115 + rustMask * 115 + (isBand ? 24 : 0));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rp;
      rImg.data[idx + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    bumpMap: finalizeTex(bc, false, aniso),
    bumpScale: 0.025,
    roughnessMap: finalizeTex(rc, false, aniso),
    roughness: 1.0,
    metalness: 0.52,
    envMapIntensity: 0.45,
  });
}

function buildBarrels(aniso: number, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  group.name = 'harbor_oil_barrels';

  // Exact Shanghai barrel profile: height 1.17m, outer radius 0.405m, rolled hoops & recessed lid
  const pts = [
    new THREE.Vector2(0.0, 0.02),
    new THREE.Vector2(0.39, 0.02),
    new THREE.Vector2(0.415, 0.0),
    new THREE.Vector2(0.415, 0.045),
    new THREE.Vector2(0.402, 0.055),
    new THREE.Vector2(0.402, 0.36),
    new THREE.Vector2(0.424, 0.39),
    new THREE.Vector2(0.402, 0.42),
    new THREE.Vector2(0.402, 0.74),
    new THREE.Vector2(0.424, 0.77),
    new THREE.Vector2(0.402, 0.80),
    new THREE.Vector2(0.402, 1.115),
    new THREE.Vector2(0.418, 1.125),
    new THREE.Vector2(0.418, 1.17),
    new THREE.Vector2(0.39, 1.17),
    new THREE.Vector2(0.388, 1.135),
    new THREE.Vector2(0.0, 1.135),
  ];
  const drumGeo = new THREE.LatheGeometry(pts, 20);
  const bungBigGeo = new THREE.CylinderGeometry(0.036, 0.038, 0.03, 10);
  const bungSmallGeo = new THREE.CylinderGeometry(0.02, 0.022, 0.026, 8);

  const mats: Record<BarrelTone, THREE.MeshStandardMaterial> = {
    blue: createBarrelMaterial('blue', aniso),
    rustRed: createBarrelMaterial('rustRed', aniso),
    olive: createBarrelMaterial('olive', aniso),
    charcoal: createBarrelMaterial('charcoal', aniso),
  };
  const bungMat = new THREE.MeshStandardMaterial({
    color: 0x383a3c,
    roughness: 0.48,
    metalness: 0.78,
    envMapIntensity: 0.55,
  });

  for (const spec of SHANGHAI_BARRELS) {
    const g = new THREE.Group();
    g.position.set(spec.x, spec.y, spec.z);
    g.rotation.y = spec.rot;

    const drum = new THREE.Mesh(drumGeo, mats[spec.tone]);
    drum.castShadow = castShadow;
    drum.receiveShadow = true;
    g.add(drum);

    const b1 = new THREE.Mesh(bungBigGeo, bungMat);
    b1.position.set(0.24, 1.145, 0.06);
    g.add(b1);
    const b2 = new THREE.Mesh(bungSmallGeo, bungMat);
    b2.position.set(-0.24, 1.143, -0.05);
    g.add(b2);

    group.add(g);
  }

  return group;
}

// ============================================================================
// 4. OFFICE INTERIOR MODELS (Desks, CRT PCs, Chairs, Bookshelf, Cabinets, Lights)
// ============================================================================

function createBookshelfFrontMaterial(aniso: number): THREE.MeshStandardMaterial {
  const w = 512;
  const h = 512;
  const [ac, a] = makeCanvas(w, h);
  // Crisp matte off-white back panel interior
  a.fillStyle = '#c8c6be';
  a.fillRect(0, 0, w, h);

  const rows = 4;
  const rowH = h / rows;
  const bookPalette = [
    '#2a4663', '#8b322c', '#3c6244', '#c59d43', '#d7d1c3',
    '#4b3d59', '#5a4332', '#2f5e66', '#a4562e', '#6f7378',
    '#2c2f33', '#b8b2a2',
  ];

  for (let r = 0; r < rows; r++) {
    const yBot = (r + 1) * rowH - 12;
    // Deep recessed shelf shadow
    const sh = a.createLinearGradient(0, r * rowH, 0, r * rowH + 34);
    sh.addColorStop(0, 'rgba(20, 22, 24, 0.55)');
    sh.addColorStop(1, 'rgba(20, 22, 24, 0)');
    a.fillStyle = sh;
    a.fillRect(0, r * rowH, w, 34);

    // Populate dense row of binders, hardcovers & archive boxes
    let x = 10;
    let bi = 0;
    while (x < w - 18) {
      const seed = hash2(bi * 3.1 + r * 17.7, 2.3);
      if (seed > 0.90 && x < w - 64) {
        // Horizontal gap for realism
        x += 18 + Math.round(hash2(bi, r) * 18);
        bi++;
        continue;
      }
      const bw = Math.round(12 + hash2(bi * 5.3, r * 9.1) * 19);
      const bh = Math.round(rowH * (0.58 + hash2(bi * 7.9, r * 3.7) * 0.25));
      const col = bookPalette[Math.floor(hash2(bi * 11.1, r * 13.7) * bookPalette.length)];
      a.fillStyle = col;
      a.fillRect(x, yBot - bh, bw - 1, bh);
      // Spine shading & title foil bands
      a.fillStyle = 'rgba(0,0,0,0.22)';
      a.fillRect(x + bw - 4, yBot - bh, 3, bh);
      a.fillStyle = 'rgba(255,248,225,0.45)';
      a.fillRect(x + 2, yBot - bh + 12, bw - 6, 4);
      if (hash2(bi, r + 5) > 0.45) {
        a.fillRect(x + 2, yBot - 22, bw - 6, 3);
      }
      x += bw;
      bi++;
    }

    // Shelf front lip
    a.fillStyle = '#dad8d0';
    a.fillRect(0, yBot, w, 12);
    a.fillStyle = 'rgba(0,0,0,0.28)';
    a.fillRect(0, yBot + 10, w, 2);
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso, false),
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.22,
  });
}

function createOfficeWoodMaterial(aniso: number, walnut: boolean): THREE.MeshStandardMaterial {
  const w = 256;
  const h = 256;
  const [ac, a] = makeCanvas(w, h);
  const img = a.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const g = fbm2(x / 18, y / 96);
      const f = noise2(x / 4, y / 28);
      const r0 = walnut ? 96 : 164;
      const g0 = walnut ? 66 : 132;
      const b0 = walnut ? 44 : 96;
      const idx = (y * w + x) * 4;
      img.data[idx] = clampByte(r0 + (g - 0.5) * 34 + (f - 0.5) * 14);
      img.data[idx + 1] = clampByte(g0 + (g - 0.5) * 26 + (f - 0.5) * 11);
      img.data[idx + 2] = clampByte(b0 + (g - 0.5) * 20 + (f - 0.5) * 9);
      img.data[idx + 3] = 255;
    }
  }
  a.putImageData(img, 0, 0);
  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    roughness: walnut ? 0.58 : 0.52,
    metalness: 0.04,
    envMapIntensity: 0.28,
  });
}

function createOfficeModels(aniso: number, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  group.name = 'harbor_office_interior';

  const deskOakMat = createOfficeWoodMaterial(aniso, false);
  const walnutMat = createOfficeWoodMaterial(aniso, true);
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x4b4f54,
    roughness: 0.52,
    metalness: 0.65,
    envMapIntensity: 0.45,
  });
  const beigePlasticMat = new THREE.MeshStandardMaterial({
    color: 0xc2bcb0,
    roughness: 0.64,
    metalness: 0.04,
    envMapIntensity: 0.22,
  });
  const darkPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x26292d,
    roughness: 0.68,
    metalness: 0.12,
    envMapIntensity: 0.22,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x11242b,
    emissive: 0x1d4e5e,
    emissiveIntensity: 0.62,
    roughness: 0.18,
    metalness: 0.25,
    envMapIntensity: 0.65,
  });
  const chairFabricMat = new THREE.MeshStandardMaterial({
    color: 0x2d3a46,
    roughness: 0.90,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });
  const shelfWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xd0cec6,
    roughness: 0.62,
    metalness: 0.18,
    envMapIntensity: 0.28,
  });
  const booksFrontMat = createBookshelfFrontMaterial(aniso);
  const tubeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fa,
    emissive: 0xdfe9f5,
    emissiveIntensity: 1.4,
    roughness: 0.35,
  });

  // Shared workstation geometries (local +X faces outward from wall into room)
  const deskTopGeo = new THREE.BoxGeometry(0.76, 0.045, 1.56);
  const modPanelGeo = new THREE.BoxGeometry(0.03, 0.56, 1.46);
  const pedGeo = new THREE.BoxGeometry(0.68, 0.68, 0.44);
  const legGeo = new THREE.BoxGeometry(0.68, 0.72, 0.05);
  const drawPullGeo = new THREE.BoxGeometry(0.025, 0.022, 0.14);
  const crtBodyGeo = new THREE.BoxGeometry(0.36, 0.34, 0.42);
  const crtBackGeo = new THREE.BoxGeometry(0.18, 0.24, 0.30);
  const crtScreenGeo = new THREE.PlaneGeometry(0.33, 0.26);
  crtScreenGeo.rotateY(Math.PI / 2);
  const crtBaseGeo = new THREE.BoxGeometry(0.22, 0.06, 0.22);
  const kbGeo = new THREE.BoxGeometry(0.16, 0.025, 0.44);
  const mouseGeo = new THREE.BoxGeometry(0.085, 0.026, 0.056);
  const pcGeo = new THREE.BoxGeometry(0.42, 0.46, 0.20);
  const phoneBaseGeo = new THREE.BoxGeometry(0.19, 0.065, 0.21);
  const phoneHandGeo = new THREE.BoxGeometry(0.06, 0.04, 0.20);

  // Compact ergonomic office chair geometries (tucked neatly beside desk)
  const seatGeo = new THREE.BoxGeometry(0.42, 0.06, 0.42);
  const backGeo = new THREE.BoxGeometry(0.055, 0.42, 0.38);
  const stemGeo = new THREE.CylinderGeometry(0.028, 0.032, 0.36, 8);
  const baseGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.035, 10);

  const floorY = 2.82;
  const addWorkstation = (wx: number, wz: number, facingEast: boolean, withPhone: boolean, phoneDz: number) => {
    const g = new THREE.Group();
    g.position.set(wx, floorY, wz);
    g.rotation.y = facingEast ? 0 : Math.PI;

    // Laminated oak desktop
    const top = new THREE.Mesh(deskTopGeo, deskOakMat);
    top.position.set(0, 0.74, 0);
    top.castShadow = castShadow;
    top.receiveShadow = true;
    g.add(top);

    // Modesty panel & steel side leg + drawer pedestal
    const mod = new THREE.Mesh(modPanelGeo, walnutMat);
    mod.position.set(-0.34, 0.44, 0);
    g.add(mod);
    const leg = new THREE.Mesh(legGeo, steelMat);
    leg.position.set(0, 0.36, -0.72);
    g.add(leg);
    const ped = new THREE.Mesh(pedGeo, steelMat);
    ped.position.set(0.01, 0.36, 0.50);
    ped.receiveShadow = true;
    g.add(ped);
    for (const dy of [0.22, 0.40, 0.58]) {
      const pull = new THREE.Mesh(drawPullGeo, beigePlasticMat);
      pull.position.set(0.36, dy, 0.50);
      g.add(pull);
    }

    // Classic beige CRT monitor & glowing dark-teal terminal screen
    const stand = new THREE.Mesh(crtBaseGeo, beigePlasticMat);
    stand.position.set(-0.14, 0.79, -0.04);
    g.add(stand);
    const crt = new THREE.Mesh(crtBodyGeo, beigePlasticMat);
    crt.position.set(-0.10, 0.98, -0.04);
    g.add(crt);
    const crtBack = new THREE.Mesh(crtBackGeo, beigePlasticMat);
    crtBack.position.set(-0.30, 0.97, -0.04);
    g.add(crtBack);
    const scr = new THREE.Mesh(crtScreenGeo, screenMat);
    scr.position.set(0.083, 0.99, -0.04);
    g.add(scr);

    // Keyboard & mouse
    const kb = new THREE.Mesh(kbGeo, beigePlasticMat);
    kb.position.set(0.21, 0.775, -0.04);
    g.add(kb);
    const ms = new THREE.Mesh(mouseGeo, beigePlasticMat);
    ms.position.set(0.22, 0.775, 0.30);
    g.add(ms);

    // Mini-tower PC chassis underneath
    const pc = new THREE.Mesh(pcGeo, beigePlasticMat);
    pc.position.set(-0.08, 0.23, -0.50);
    g.add(pc);

    // Optional desk phone
    if (withPhone) {
      const ph = new THREE.Mesh(phoneBaseGeo, darkPlasticMat);
      ph.position.set(0.08, 0.795, phoneDz);
      g.add(ph);
      const hs = new THREE.Mesh(phoneHandGeo, darkPlasticMat);
      hs.position.set(0.02, 0.84, phoneDz);
      g.add(hs);
    }

    // Rolling swivel office chair tucked neatly inside the desk opening
    const chair = new THREE.Group();
    chair.position.set(0.46, 0, -0.06);
    chair.rotation.y = (wz % 1.0) * 0.45 - 0.2;
    const cBase = new THREE.Mesh(baseGeo, darkPlasticMat);
    cBase.position.y = 0.04;
    chair.add(cBase);
    const cStem = new THREE.Mesh(stemGeo, steelMat);
    cStem.position.y = 0.24;
    chair.add(cStem);
    const cSeat = new THREE.Mesh(seatGeo, chairFabricMat);
    cSeat.position.y = 0.44;
    chair.add(cSeat);
    const cBack = new THREE.Mesh(backGeo, chairFabricMat);
    cBack.position.set(0.19, 0.68, 0);
    chair.add(cBack);
    g.add(chair);

    group.add(g);
  };

  // West wall: 4 desks along x = -14.52 facing East (+X), matching exact GLTF histogram
  addWorkstation(-14.52, 16.65, true, true, 0.56);
  addWorkstation(-14.52, 18.80, true, false, 0);
  addWorkstation(-14.52, 20.95, true, true, 0.56);
  addWorkstation(-14.52, 23.10, true, false, 0);

  // East wall: 3 desks along x = -0.72 facing West (-X), matching exact GLTF histogram
  addWorkstation(-0.72, 20.70, false, false, 0);
  addWorkstation(-0.72, 22.85, false, true, -0.56);
  addWorkstation(-0.72, 25.00, false, false, 0);

  // Tall white steel bookshelf packed with colorful books (x:-4.16..-0.30, y:2.82..5.01, z:15.54..16.15)
  const shelfW = 3.86;
  const shelfH = 2.19;
  const shelfD = 0.56;
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-2.23, floorY + shelfH * 0.5, 15.84);
  const shelfBody = new THREE.Mesh(new THREE.BoxGeometry(shelfW, shelfH, shelfD), shelfWhiteMat);
  shelfBody.castShadow = castShadow;
  shelfBody.receiveShadow = true;
  shelfGroup.add(shelfBody);
  const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(shelfW - 0.14, shelfH - 0.12), booksFrontMat);
  frontPlane.position.set(0, 0.02, shelfD * 0.5 + 0.008);
  shelfGroup.add(frontPlane);
  group.add(shelfGroup);

  // 3 Wooden filing credenzas along south wall (z: 29.26..30.18, y: 2.82..4.72)
  const addCabinet = (x0: number, x1: number) => {
    const cw = x1 - x0;
    const ch = 1.90;
    const cd = 0.86;
    const cx = (x0 + x1) * 0.5;
    const cz = 29.72;
    const cg = new THREE.Group();
    cg.position.set(cx, floorY, cz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.06, 0.10, cd - 0.08), darkPlasticMat);
    plinth.position.y = 0.05;
    cg.add(plinth);
    const body = new THREE.Mesh(new THREE.BoxGeometry(cw, ch - 0.14, cd), walnutMat);
    body.position.y = 0.10 + (ch - 0.14) * 0.5;
    body.castShadow = castShadow;
    body.receiveShadow = true;
    cg.add(body);
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.04, 0.045, cd + 0.04), deskOakMat);
    topCap.position.y = ch - 0.022;
    cg.add(topCap);

    // Recessed door seam + brushed steel handles
    const doors = Math.max(2, Math.round(cw / 0.92));
    for (let d = 0; d < doors; d++) {
      const dx = -cw * 0.5 + ((d + 0.5) / doors) * cw;
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.015, ch - 0.28, 0.015), darkPlasticMat);
      if (d > 0) {
        seam.position.set(-cw * 0.5 + (d / doors) * cw, ch * 0.52, -cd * 0.5 - 0.004);
        cg.add(seam);
      }
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.032), steelMat);
      handle.position.set(dx + (d % 2 === 0 ? 0.12 : -0.12), 1.08, -cd * 0.5 - 0.016);
      cg.add(handle);
    }
    group.add(cg);
  };
  addCabinet(-13.17, -11.27);
  addCabinet(-11.27, -9.38);
  addCabinet(-5.08, -3.18);

  // 9 Recessed/suspended twin-tube fluorescent ceiling lights inside office (y = 6.98)
  const trofferGeo = new THREE.BoxGeometry(0.42, 0.06, 2.86);
  const tubeGeo = new THREE.CylinderGeometry(0.028, 0.028, 2.66, 8);
  tubeGeo.rotateX(Math.PI / 2);
  for (const lx of [-12.69, -7.62, -2.52]) {
    for (const lz of [17.78, 22.86, 27.94]) {
      const fg = new THREE.Group();
      fg.position.set(lx, 7.01, lz);
      const frame = new THREE.Mesh(trofferGeo, steelMat);
      fg.add(frame);
      for (const tx of [-0.09, 0.09]) {
        const tube = new THREE.Mesh(tubeGeo, tubeMat);
        tube.position.set(tx, -0.04, 0);
        fg.add(tube);
      }
      group.add(fg);
    }
  }

  return group;
}

// ============================================================================
// PUBLIC BUILD EXPORT
// ============================================================================

export function buildShanghaiHarborProps(
  mapMeshes: THREE.Mesh[],
  aniso: number,
  castShadow: boolean
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'shanghai_harbor_props';
  root.add(buildWoodenDocks(mapMeshes, aniso, castShadow));
  root.add(buildBarrels(aniso, castShadow));
  root.add(createOfficeModels(aniso, castShadow));
  return root;
}
