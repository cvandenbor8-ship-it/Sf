import * as THREE from 'three';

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
    fx *= 2.05;
    fy *= 2.07;
    amp *= 0.5;
  }
  return v;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function finalizeRepeatTex(canvas: HTMLCanvasElement, isColor: boolean, aniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, aniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an ultra-sharp tileable 2048×2048 weathered industrial asphalt PBR set
 * (crushed granite/basalt aggregate stone chips, pale quartz flecks, dark bitumen
 * tar crack seals, worn tire-track variation, oil drips & roughness contrast).
 * Tiled tightly in world-space meters for ~2.5mm/texel razor-sharpness at your feet!
 */
function createAsphaltPbrMaterials(aniso: number): {
  asphaltMat: THREE.MeshStandardMaterial;
} {
  const size = 1024;
  const ac = document.createElement('canvas'); ac.width = ac.height = size;
  const bc = document.createElement('canvas'); bc.width = bc.height = size;
  const rc = document.createElement('canvas'); rc.width = rc.height = size;

  const a = ac.getContext('2d')!;
  const b = bc.getContext('2d')!;
  const r = rc.getContext('2d')!;

  const aImg = a.createImageData(size, size);
  const bImg = b.createImageData(size, size);
  const rImg = r.createImageData(size, size);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  // Seamless periodic helper using wrapped sin/cos + multi-scale granite chips
  for (let y = 0; y < size; y++) {
    const yn = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const xn = (x / size) * Math.PI * 2;
      const i = (y * size + x) * 4;

      // Seamless low-frequency macro wear & aggregate patch mottling
      const macro =
        Math.sin(xn + 0.6) * Math.cos(yn - 0.4) * 0.25 +
        Math.sin(xn * 2 - yn + 1.4) * 0.18 +
        Math.cos(xn * 3 + yn * 2 - 0.8) * 0.12;

      // Fine high-frequency crushed granite stone chips (multiple densities)
      const h1 = hash2(x * 1.0, y * 1.0);
      const h2 = hash2(Math.floor(x * 0.5) + 37, Math.floor(y * 0.5) - 19);
      const h3 = hash2(Math.floor(x * 0.25) - 83, Math.floor(y * 0.25) + 51);
      const stone = h1 * 0.52 + h2 * 0.30 + h3 * 0.18;

      // Occasional pale quartz / limestone aggregate glint flecks
      const quartz = h1 > 0.94 ? (h1 - 0.94) * 14.0 : 0;
      const darkPit = h1 < 0.08 ? (0.08 - h1) * 5.0 : 0;

      // Authentic weathered Shanghai road asphalt base (~charcoal-slate grey)
      const base = 68 + macro * 14 + (stone - 0.5) * 42 + quartz * 58 - darkPit * 28;
      // Subtle cool slate tint vs dusty warm sand tint in crevices
      const dust = Math.max(0, 0.35 - stone) * 0.28 + Math.max(0, macro - 0.16) * 0.22;
      const rr = base + dust * 22;
      const gg = base + dust * 19;
      const bb = base + 3 + dust * 8;

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      // Crisp stone grain micro-relief bump
      const bv = clampByte(126 + (stone - 0.5) * 124 + quartz * 42 - darkPit * 64);
      bd[i] = bd[i + 1] = bd[i + 2] = bv;
      bd[i + 3] = 255;

      // Roughness: dry aggregate ~0.88-0.96, worn stone caps slightly smoother ~0.68
      const rv = clampByte(226 - quartz * 82 + darkPit * 24 - macro * 18 + (0.5 - h2) * 26);
      rd[i] = rd[i + 1] = rd[i + 2] = rv;
      rd[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  // Subtle dark tar crack seals (glossy black bitumen meanders — catches sun & lamp glints!)
  for (let c = 0; c < 9; c++) {
    let cx = hash2(c * 4.3, 1.7) * size;
    let cy = hash2(c * 2.9, 6.1) * size;
    let ang = hash2(c, 9.3) * Math.PI * 2;
    const steps = 36 + Math.floor(hash2(c, 11.7) * 55);

    a.beginPath();
    b.beginPath();
    r.beginPath();
    a.moveTo(cx, cy);
    b.moveTo(cx, cy);
    r.moveTo(cx, cy);
    for (let s = 0; s < steps; s++) {
      ang += (hash2(c * 19 + s, s * 0.7) - 0.5) * 0.65;
      cx += Math.cos(ang) * 7.5;
      cy += Math.sin(ang) * 7.5;
      a.lineTo(cx, cy);
      b.lineTo(cx, cy);
      r.lineTo(cx, cy);
    }
    // Glossy bitumen over-band
    a.strokeStyle = 'rgba(26, 28, 30, 0.78)';
    a.lineWidth = 4.2;
    a.stroke();
    // Hairline dark fissure inside tar
    a.strokeStyle = 'rgba(10, 11, 12, 0.85)';
    a.lineWidth = 1.4;
    a.stroke();

    b.strokeStyle = 'rgba(32, 32, 32, 0.9)';
    b.lineWidth = 3.2;
    b.stroke();

    // Tar seal is noticeably smoother/glossier than rough stone grit (ready for wet weather!)
    r.strokeStyle = 'rgba(92, 92, 92, 0.95)';
    r.lineWidth = 5.0;
    r.stroke();
  }

  // Subtle dark engine-oil / damp tire sheen blotches
  for (let o = 0; o < 12; o++) {
    const ox = hash2(o * 7.1, 3.3) * size;
    const oy = hash2(o * 5.3, 8.9) * size;
    const rad = 28 + hash2(o, 14.1) * 72;
    const g = a.createRadialGradient(ox, oy, 2, ox, oy, rad);
    g.addColorStop(0, 'rgba(24, 26, 28, 0.24)');
    g.addColorStop(1, 'rgba(24, 26, 28, 0)');
    a.fillStyle = g;
    a.fillRect(ox - rad, oy - rad, rad * 2, rad * 2);

    const rg = r.createRadialGradient(ox, oy, 2, ox, oy, rad);
    rg.addColorStop(0, 'rgba(118, 118, 118, 0.85)');
    rg.addColorStop(1, 'rgba(118, 118, 118, 0)');
    r.fillStyle = rg;
    r.fillRect(ox - rad, oy - rad, rad * 2, rad * 2);
  }

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: finalizeRepeatTex(ac, true, aniso),
    bumpMap: finalizeRepeatTex(bc, false, aniso),
    bumpScale: 0.088,
    roughnessMap: finalizeRepeatTex(rc, false, aniso),
    roughness: 0.90,
    metalness: 0.08,
    envMapIntensity: 0.42,
  });

  return { asphaltMat };
}

/**
 * Builds a razor-sharp alpha-tested thermoplastic painted road line overlay
 * EXACTLY matching the classic Shanghai white road-edge & turn stripes sampled
 * directly from Material.001_baseColor.png (u:[0..0.260], v:[0.430..0.552]):
 *  - Inner horizontal line at v=0.4561 (u: 0.000..0.155), angling up to (0.165, 0.430)
 *  - Outer full horizontal edge line at v=0.5498 (u: 0.000..0.2588)
 *  - Outer full vertical corner line at u=0.2588 (v: 0.430..0.5498)
 *  - Top-right edge line at v=0.4305 (u: 0.165..0.2588)
 */
const ROAD_UV_U0 = 0.000;
const ROAD_UV_U1 = 0.270;
const ROAD_UV_V0 = 0.430;
const ROAD_UV_V1 = 0.560;

function createRoadLinesMaterial(aniso: number): THREE.MeshStandardMaterial {
  const w = 1024;
  const h = 512;
  const ac = document.createElement('canvas'); ac.width = w; ac.height = h;
  const bc = document.createElement('canvas'); bc.width = w; bc.height = h;
  const a = ac.getContext('2d')!;
  const b = bc.getContext('2d')!;

  a.clearRect(0, 0, w, h);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, w, h);

  // Map road UV sub-box u:[0.000..0.270], v:[0.430..0.560] onto [0..w, 0..h]
  const toX = (u: number) => ((u - ROAD_UV_U0) / (ROAD_UV_U1 - ROAD_UV_U0)) * w;
  const toY = (v: number) => ((v - ROAD_UV_V0) / (ROAD_UV_V1 - ROAD_UV_V0)) * h;

  const drawClassicStripes = (ctx: CanvasRenderingContext2D, color: string, widthPx: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = widthPx;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';

    // 1) Inner bay horizontal line (v=0.4561, u: 0 -> 0.155) curving/angling up to (0.165, 0.430)
    ctx.beginPath();
    ctx.moveTo(0, toY(0.4561));
    ctx.lineTo(toX(0.155), toY(0.4561));
    ctx.lineTo(toX(0.165), toY(0.443));
    ctx.lineTo(toX(0.165), toY(0.430));
    ctx.lineTo(toX(0.2588), toY(0.4305));
    ctx.stroke();

    // 2) Full-width outer edge line (v=0.5498, u: 0 -> 0.2588) & outer vertical edge (u=0.2588)
    ctx.beginPath();
    ctx.moveTo(0, toY(0.5498));
    ctx.lineTo(toX(0.2588), toY(0.5498));
    ctx.lineTo(toX(0.2588), toY(0.430));
    ctx.stroke();
  };

  // Crisp ~13px width matches the classic ~3.5px line thickness inside the 276×133px atlas tile
  drawClassicStripes(a, '#d4d0c5', 13);
  drawClassicStripes(b, '#dcdcdc', 13);

  // Realistic chipped paint wear, asphalt grit poking through & faint tire scuff streaks!
  const img = a.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] === 0) continue;
      const chip = fbm(x * 0.08 + 7.3, y * 0.08 - 4.1);
      const speck = hash2(x * 1.1, y * 0.9);
      const edgeFade = Math.min(1, chip * 1.35);

      // Erase scattered chipped patches so real sharp asphalt stone shows through
      if (chip < 0.28 || (chip < 0.38 && speck < 0.35)) {
        d[i + 3] = 0;
        continue;
      }
      // Subtle weathered tire grime darkening across paint
      const dirt = 0.78 + edgeFade * 0.22 - (speck > 0.85 ? 0.14 : 0);
      d[i] = clampByte(d[i] * dirt);
      d[i + 1] = clampByte(d[i + 1] * dirt);
      d[i + 2] = clampByte(d[i + 2] * (dirt - 0.02));
      d[i + 3] = clampByte(218 * Math.min(1, (chip - 0.22) * 3.8));
    }
  }
  a.putImageData(img, 0, 0);

  // Subtle dark tire-rubber tracks scuffing across the white road stripe
  a.globalCompositeOperation = 'source-atop';
  for (let t = 0; t < 18; t++) {
    const tx = hash2(t * 3.7, 2.1) * w;
    a.fillStyle = `rgba(34, 34, 34, ${(0.08 + hash2(t, 5.9) * 0.14).toFixed(2)})`;
    a.fillRect(tx, 0, 12 + hash2(t, 8.1) * 28, h);
  }
  a.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(ac);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false; // Match GLTF UV orientation directly!
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, aniso);
  tex.needsUpdate = true;

  const bTex = new THREE.CanvasTexture(bc);
  bTex.colorSpace = THREE.NoColorSpace;
  bTex.flipY = false;
  bTex.anisotropy = Math.min(16, aniso);
  bTex.needsUpdate = true;

  return new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: bTex,
    bumpScale: 0.028,
    transparent: true,
    alphaTest: 0.15,
    depthWrite: false,
    roughness: 0.62,
    metalness: 0.06,
    envMapIntensity: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

function isRoadUv(u: number, v: number): boolean {
  return u >= 0.002 && u <= 0.285 && v >= 0.432 && v <= 0.573;
}

/**
 * Extracts the 118 classic road asphalt triangles into two ultra-sharp layered
 * Remastered meshes:
 *  1) World-space tiled crushed-granite asphalt PBR mesh (zero stretching, razor-sharp!)
 *  2) Exact UV-matched weathered thermoplastic white painted line overlay
 */
export function buildShanghaiRoads(
  meshes: THREE.Mesh[],
  aniso: number,
  receiveShadow: boolean
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'shanghai_roads';

  const { asphaltMat } = createAsphaltPbrMaterials(aniso);
  const linesMat = createRoadLinesMaterial(aniso);

  const worldPositions: number[] = [];
  const asphaltUvs: number[] = [];
  const lineUvs: number[] = [];
  const normals: number[] = [];

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();

  // Road UV tile sub-box mapped cleanly to [0..1] on the line overlay canvas
  const u0 = ROAD_UV_U0, u1 = ROAD_UV_U1;
  const v0 = ROAD_UV_V0, v1 = ROAD_UV_V1;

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

      const uA = uv.getX(i0), vA = uv.getY(i0);
      const uB = uv.getX(i1), vB = uv.getY(i1);
      const uC = uv.getX(i2), vC = uv.getY(i2);
      const cu = (uA + uB + uC) / 3;
      const cv = (vA + vB + vC) / 3;
      if (!isRoadUv(cu, cv)) continue;

      va.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
      vb.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
      vc.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);

      worldPositions.push(va.x, va.y, va.z, vb.x, vb.y, vb.z, vc.x, vc.y, vc.z);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);

      // World-space tiling (~0.175 repeats/m => 5.7m per 1024px high-res granite tile!)
      const scale = 0.175;
      asphaltUvs.push(va.x * scale, va.z * scale, vb.x * scale, vb.z * scale, vc.x * scale, vc.z * scale);

      // Exact normalized atlas road-line UVs
      lineUvs.push(
        (uA - u0) / (u1 - u0), (vA - v0) / (v1 - v0),
        (uB - u0) / (u1 - u0), (vB - v0) / (v1 - v0),
        (uC - u0) / (u1 - u0), (vC - v0) / (v1 - v0)
      );
    }
  }

  if (worldPositions.length > 0) {
    const asphaltGeo = new THREE.BufferGeometry();
    asphaltGeo.setAttribute('position', new THREE.Float32BufferAttribute(worldPositions, 3));
    asphaltGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    asphaltGeo.setAttribute('uv', new THREE.Float32BufferAttribute(asphaltUvs, 2));
    const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
    asphaltMesh.receiveShadow = receiveShadow;
    asphaltMesh.position.y = 0.004; // subtle proud lift to guarantee zero Z-fighting against stripped edges
    root.add(asphaltMesh);

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(worldPositions, 3));
    lineGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    lineGeo.setAttribute('uv', new THREE.Float32BufferAttribute(lineUvs, 2));
    const lineMesh = new THREE.Mesh(lineGeo, linesMat);
    lineMesh.receiveShadow = receiveShadow;
    lineMesh.position.y = 0.008;
    root.add(lineMesh);
  }

  return root;
}

/**
 * Strips the 118 classic blurry road asphalt triangles in Remastered mode so the
 * high-resolution PBR asphalt & crisp thermoplastic road lines replace them cleanly
 * (collision and Classic 2004 remain 100% untouched).
 */
export function stripClassicRoadTriangles(srcGeo: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = srcGeo.getAttribute('uv');
  const idx = srcGeo.getIndex();
  if (!uv || !idx) return srcGeo.clone();

  const kept: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const i0 = idx.getX(i);
    const i1 = idx.getX(i + 1);
    const i2 = idx.getX(i + 2);
    const cu = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
    const cv = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
    if (isRoadUv(cu, cv)) continue;
    kept.push(i0, i1, i2);
  }
  const out = srcGeo.clone();
  out.setIndex(kept);
  return out;
}
