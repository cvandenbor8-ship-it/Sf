import * as THREE from 'three';

// The building sits along the direct line between the two trucks.
// Select its complete wall footprint along that corridor, not an arbitrary half-building box.
const TRUCK_A = new THREE.Vector2(10.10, 17.65);
const TRUCK_B = new THREE.Vector2(30.02, 68.56);
const CORRIDOR_RADIUS = 9.25;
const Z_MIN = 27.0, Z_MAX = 72.0;
const Y_MIN = 2.55, Y_MAX = 12.15;

function target(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): boolean {
  const e = new THREE.Vector3().subVectors(b, a);
  const f = new THREE.Vector3().subVectors(c, a);
  const normal = new THREE.Vector3().crossVectors(e, f);
  const len = normal.length();
  if (len < 1e-7 || Math.abs(normal.y / len) > 0.28) return false;
  const x = (a.x + b.x + c.x) / 3;
  const y = (a.y + b.y + c.y) / 3;
  const z = (a.z + b.z + c.z) / 3;
  if (y < Y_MIN || y > Y_MAX || z < Z_MIN || z > Z_MAX) return false;
  const p = new THREE.Vector2(x, z);
  const ab = new THREE.Vector2().subVectors(TRUCK_B, TRUCK_A);
  const ap = new THREE.Vector2().subVectors(p, TRUCK_A);
  const t = THREE.MathUtils.clamp(ap.dot(ab) / ab.lengthSq(), 0, 1);
  const nearest = TRUCK_A.clone().addScaledVector(ab, t);
  return p.distanceTo(nearest) <= CORRIDOR_RADIUS;
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function smoothNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const tx = x - ix, ty = y - iy;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = hash2(ix + seed, iy - seed), b = hash2(ix + 1 + seed, iy - seed);
  const c = hash2(ix + seed, iy + 1 - seed), d = hash2(ix + 1 + seed, iy + 1 - seed);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, sx), THREE.MathUtils.lerp(c, d, sx), sy);
}
function fbm(x: number, y: number): number {
  return smoothNoise(x * 1.2, y * 1.2, 11) * .48 +
    smoothNoise(x * 3.8, y * 3.8, 29) * .27 +
    smoothNoise(x * 12.5, y * 12.5, 47) * .16 +
    smoothNoise(x * 39, y * 39, 71) * .09;
}
function makeWallMaterial(aniso: number): THREE.MeshStandardMaterial {
  // Irregular old rendered-plaster/concrete finish. No repeating brick/block pattern.
  const size = 2048;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = bumpCanvas.width = bumpCanvas.height = roughCanvas.width = roughCanvas.height = size;
  const colorCtx = colorCanvas.getContext('2d')!;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const roughCtx = roughCanvas.getContext('2d')!;
  const color = colorCtx.createImageData(size, size);
  const bump = bumpCtx.createImageData(size, size);
  const rough = roughCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const broad = fbm(u * 5.2, v * 3.0);
      const mid = fbm(u * 27.0, v * 19.0);
      const fine = hash2(x * 1.31 + 4.7, y * 1.17 - 8.2);
      const grain = hash2(x * 3.71, y * 3.13);
      const rain = Math.pow(Math.max(0, smoothNoise(u * 38 + 17, v * 2.2, 83) - .56), 2) * 3.8;
      const damp = Math.max(0, smoothNoise(u * 15 + 3, v * 5 + 9, 107) - .57);
      const soot = Math.max(0, smoothNoise(u * 34 + 51, v * 7 + 4, 131) - .69);
      const i = (y * size + x) * 4;
      const tone = 151 + (broad - .5) * 36 + (mid - .5) * 17 + (fine - .5) * 8 + (grain - .5) * 3 - damp * 33 - soot * 47 - rain * (1 - v * .55);
      color.data[i] = Math.max(25, Math.min(225, tone + 5));
      color.data[i + 1] = Math.max(25, Math.min(225, tone + 3));
      color.data[i + 2] = Math.max(25, Math.min(225, tone - 3));
      color.data[i + 3] = 255;
      const height = 145 + (broad - .5) * 26 + (mid - .5) * 58 + (fine - .5) * 32 - damp * 34 - soot * 27;
      bump.data[i] = bump.data[i + 1] = bump.data[i + 2] = Math.max(18, Math.min(235, height));
      bump.data[i + 3] = 255;
      const r = 220 - damp * 35 + (fine - .5) * 15 + (mid - .5) * 12;
      rough.data[i] = rough.data[i + 1] = rough.data[i + 2] = Math.max(120, Math.min(250, r));
      rough.data[i + 3] = 255;
    }
  }
  colorCtx.putImageData(color, 0, 0);
  bumpCtx.putImageData(bump, 0, 0);
  roughCtx.putImageData(rough, 0, 0);
  // Fine hairline cracks and localized flaking; subtle enough to read as real plaster.
  for (let k = 0; k < 95; k++) {
    let x = hash2(k, 2.1) * size, y = hash2(k, 4.7) * size;
    colorCtx.strokeStyle = k % 3 === 0 ? 'rgba(42,35,29,.28)' : 'rgba(226,216,198,.20)';
    colorCtx.lineWidth = .7 + hash2(k, 7.9) * 1.8;
    colorCtx.beginPath(); colorCtx.moveTo(x, y);
    for (let s = 0; s < 8; s++) {
      x += (hash2(k * 13 + s, 9.3) - .5) * 10;
      y += 3 + hash2(k * 17 + s, 12.1) * 7;
      colorCtx.lineTo(x, y);
    }
    colorCtx.stroke();
  }
  const tex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = Math.min(16, aniso);
    t.needsUpdate = true;
    return t;
  };
  return new THREE.MeshStandardMaterial({
    map: tex(colorCanvas, true), bumpMap: tex(bumpCanvas, false), bumpScale: .035,
    roughnessMap: tex(roughCanvas, false), roughness: .94, metalness: .015,
    side: THREE.DoubleSide, envMapIntensity: .22
  });
}

function chineseSign(aniso: number, text: string): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 320;
  const x = c.getContext('2d')!;
  x.fillStyle = '#35110e'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#8d211b'; x.fillRect(8, 8, c.width - 16, c.height - 16);
  x.fillStyle = '#a52a21'; x.fillRect(18, 18, c.width - 36, c.height - 36);
  x.strokeStyle = '#b99a69'; x.lineWidth = 5; x.strokeRect(26, 26, c.width - 52, c.height - 52);
  // Weathered enamel, small scratches and soot along the lower edge.
  for (let i = 0; i < 180; i++) {
    x.fillStyle = i % 2 ? 'rgba(35,12,8,.22)' : 'rgba(224,190,145,.13)';
    x.fillRect(hash2(i, 2) * c.width, hash2(i, 5) * c.height, 2 + hash2(i, 8) * 18, 1 + hash2(i, 9) * 3);
  }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 190px "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
  x.fillStyle = '#e2d0a6'; x.shadowColor = '#260b08'; x.shadowBlur = 4;
  x.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(16, aniso); t.minFilter = THREE.LinearMipmapLinearFilter;
  return new THREE.MeshStandardMaterial({ map: t, roughness: .88, metalness: .07 });
}

export function stripClassicShanghaiTargetWallTriangles(src: THREE.BufferGeometry, world: THREE.Matrix4): THREE.BufferGeometry {
  const p = src.getAttribute('position'), idx = src.getIndex();
  if (!p || !idx) return src.clone();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), keep: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    a.fromBufferAttribute(p, idx.getX(i)).applyMatrix4(world);
    b.fromBufferAttribute(p, idx.getX(i + 1)).applyMatrix4(world);
    c.fromBufferAttribute(p, idx.getX(i + 2)).applyMatrix4(world);
    if (!target(a, b, c)) keep.push(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2));
  }
  const out = src.clone(); out.setIndex(keep); return out;
}

export function buildShanghaiTargetWalls(meshes: THREE.Mesh[], aniso: number, shadows: boolean): THREE.Group {
  const root = new THREE.Group(); root.name = 'shanghai_target_warehouse_walls';
  const ps: number[] = [], ns: number[] = [], uv: number[] = [];
  const faces = new Map<string, { area: number; nx: number; nz: number; minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number }>();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const e = new THREE.Vector3(), f = new THREE.Vector3(), n = new THREE.Vector3();
  for (const mesh of meshes) {
    const p = mesh.geometry.getAttribute('position'), idx = mesh.geometry.getIndex();
    if (!p || !idx) continue;
    for (let i = 0; i < idx.count; i += 3) {
      a.fromBufferAttribute(p, idx.getX(i)).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(p, idx.getX(i + 1)).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(p, idx.getX(i + 2)).applyMatrix4(mesh.matrixWorld);
      if (!target(a, b, c)) continue;
      e.subVectors(b, a); f.subVectors(c, a); n.crossVectors(e, f);
      const area = n.length() * .5; n.normalize(); if (n.y < 0) n.negate();
      for (const v of [a, b, c]) {
        ps.push(v.x, v.y, v.z); ns.push(n.x, n.y, n.z);
        uv.push((Math.abs(n.x) > Math.abs(n.z) ? v.z : v.x) * .28, v.y * .28);
      }
      const key = Math.abs(n.x) > Math.abs(n.z) ? (n.x > 0 ? 'xp' : 'xn') : (n.z > 0 ? 'zp' : 'zn');
      const q = faces.get(key) || { area: 0, nx: 0, nz: 0, minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, minY: Infinity, maxY: -Infinity };
      q.area += area; q.nx += n.x * area; q.nz += n.z * area;
      for (const v of [a, b, c]) {
        q.minX = Math.min(q.minX, v.x); q.maxX = Math.max(q.maxX, v.x);
        q.minZ = Math.min(q.minZ, v.z); q.maxZ = Math.max(q.maxZ, v.z);
        q.minY = Math.min(q.minY, v.y); q.maxY = Math.max(q.maxY, v.y);
      }
      faces.set(key, q);
    }
  }
  if (ps.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const wall = new THREE.Mesh(g, makeWallMaterial(aniso));
    wall.name = 'warehouse_rebuilt_realistic_plaster'; wall.castShadow = shadows; wall.receiveShadow = true; root.add(wall);
  }
  // One dimensional enamel sign on each substantial exterior face (two signs on the warehouse).
  const signFaces = [...faces.entries()].filter(([, q]) => q.area > 1.5).sort((a, b) => b[1].area - a[1].area).slice(0, 2);
  for (let i = 0; i < signFaces.length; i++) {
    const [, face] = signFaces[i];
    const normal = new THREE.Vector3(face.nx, 0, face.nz).normalize();
    const span = Math.abs(normal.x) > .5 ? face.maxZ - face.minZ : face.maxX - face.minX;
    const width = Math.min(4.4, Math.max(2.8, span * .48));
    const y = Math.min(face.maxY - .8, Math.max(face.minY + 1.7, 7.9));
    const center = new THREE.Vector3((face.minX + face.maxX) * .5, y, (face.minZ + face.maxZ) * .5).addScaledVector(normal, .12);
    const board = new THREE.Mesh(new THREE.BoxGeometry(width, .94, .13), chineseSign(aniso, i === 0 ? '上海仓库' : '货物仓储'));
    board.name = i === 0 ? 'warehouse_chinese_red_sign_front' : 'warehouse_chinese_red_sign_side';
    board.position.copy(center); board.rotation.y = Math.atan2(normal.x, normal.z);
    board.castShadow = shadows; board.receiveShadow = true; root.add(board);
  }
  return root;
}
