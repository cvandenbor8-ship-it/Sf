import * as THREE from 'three';

type SurfaceKind = 'road' | 'concrete';

interface SurfaceBuffers {
  color: Uint8ClampedArray;
  roughness: Uint8ClampedArray;
  height: Uint8ClampedArray;
}

const TEXTURE_SIZE = 1024;

// Integer hash: deterministic, fast, and stable across browsers.
function hash2(x: number, y: number): number {
  let n = Math.imul((x | 0) ^ 0x9e3779b9, 0x85ebca6b);
  n = Math.imul(n ^ ((y | 0) + 0x27d4eb2d), 0xc2b2ae35);
  n ^= n >>> 16;
  n = Math.imul(n, 0x7feb352d);
  n ^= n >>> 15;
  return (n >>> 0) / 4294967295;
}

function makeSurfaceBuffers(kind: SurfaceKind): SurfaceBuffers {
  const size = TEXTURE_SIZE;
  const color = new Uint8ClampedArray(size * size * 4);
  const roughness = new Uint8ClampedArray(size * size * 4);
  const height = new Uint8ClampedArray(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const macro = hash2(x >> 6, y >> 6);
      const medium = hash2(x >> 3, y >> 3);
      const grain = hash2(x, y);
      const fine = hash2(x * 3 + 17, y * 5 + 29);

      if (kind === 'road') {
        // Dense, cool charcoal asphalt with visible aggregate at close range.
        const value = 48 + (macro - 0.5) * 16 + (medium - 0.5) * 23 + (grain - 0.5) * 18;
        color[i] = Math.max(20, Math.min(92, value + 1));
        color[i + 1] = Math.max(21, Math.min(94, value + 2));
        color[i + 2] = Math.max(22, Math.min(98, value + 4));
        roughness[i] = roughness[i + 1] = roughness[i + 2] = 208 + Math.round(fine * 43);
        height[i] = height[i + 1] = height[i + 2] = Math.max(48, Math.min(220,
          118 + (macro - 0.5) * 42 + (medium - 0.5) * 58 + (grain - 0.5) * 48));
      } else {
        // Weathered poured concrete: mineral-grey, slightly warm, with fine aggregate.
        const value = 119 + (macro - 0.5) * 22 + (medium - 0.5) * 17 + (grain - 0.5) * 12;
        color[i] = Math.max(76, Math.min(164, value + 2));
        color[i + 1] = Math.max(76, Math.min(162, value + 1));
        color[i + 2] = Math.max(74, Math.min(158, value - 2));
        roughness[i] = roughness[i + 1] = roughness[i + 2] = 198 + Math.round(fine * 48);
        height[i] = height[i + 1] = height[i + 2] = Math.max(72, Math.min(198,
          126 + (macro - 0.5) * 34 + (medium - 0.5) * 34 + (grain - 0.5) * 24));
      }
      color[i + 3] = roughness[i + 3] = height[i + 3] = 255;
    }
  }

  return { color, roughness, height };
}

function canvasFromPixels(pixels: Uint8ClampedArray): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create floor texture canvas.');
  const data = ctx.createImageData(TEXTURE_SIZE, TEXTURE_SIZE);
  data.data.set(pixels);
  ctx.putImageData(data, 0, 0);
  return canvas;
}

function configureTexture(
  pixels: Uint8ClampedArray,
  maxAniso: number,
  color: boolean
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvasFromPixels(pixels));
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = Math.min(16, maxAniso);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function addRoadWear(buffers: SurfaceBuffers) {
  const colorCanvas = canvasFromPixels(buffers.color);
  const heightCanvas = canvasFromPixels(buffers.height);
  const c = colorCanvas.getContext('2d')!;
  const h = heightCanvas.getContext('2d')!;

  // Irregular old asphalt repairs, blended into the surrounding aggregate.
  for (let i = 0; i < 13; i++) {
    const x = 70 + hash2(i, 2) * 884;
    const y = 70 + hash2(i, 3) * 884;
    const rx = 22 + hash2(i, 4) * 74;
    const ry = 12 + hash2(i, 5) * 38;
    c.save();
    c.translate(x, y);
    c.rotate((hash2(i, 6) - 0.5) * 1.2);
    c.fillStyle = `rgba(20, 23, 25,${0.12 + hash2(i, 7) * 0.13})`;
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    h.strokeStyle = 'rgba(25,25,25,0.28)';
    h.lineWidth = 3;
    h.beginPath();
    h.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    h.stroke();
  }

  // Fine branching cracks and subtle rubber scuff trails.
  for (let i = 0; i < 22; i++) {
    let x = 35 + hash2(i, 21) * 954;
    let y = 35 + hash2(i, 22) * 954;
    c.strokeStyle = 'rgba(14,16,18,0.48)';
    c.lineWidth = 0.8 + hash2(i, 23) * 1.4;
    h.strokeStyle = 'rgba(32,32,32,0.8)';
    h.lineWidth = 2;
    c.beginPath(); h.beginPath();
    c.moveTo(x, y); h.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (hash2(i * 13 + s, 24) - 0.5) * 38;
      y += (hash2(i * 13 + s, 25) - 0.5) * 34;
      c.lineTo(x, y); h.lineTo(x, y);
    }
    c.stroke(); h.stroke();
  }

  for (let i = 0; i < 7; i++) {
    const x = 60 + hash2(i, 31) * 900;
    const y = 60 + hash2(i, 32) * 900;
    c.strokeStyle = 'rgba(100,105,108,0.10)';
    c.lineWidth = 5 + hash2(i, 33) * 8;
    c.beginPath();
    c.moveTo(x - 70, y - 5);
    c.bezierCurveTo(x - 20, y - 10, x + 24, y + 8, x + 88, y + 2);
    c.stroke();
  }

  const color = c.getImageData(0, 0, TEXTURE_SIZE, TEXTURE_SIZE).data;
  const height = h.getImageData(0, 0, TEXTURE_SIZE, TEXTURE_SIZE).data;
  buffers.color = new Uint8ClampedArray(color);
  buffers.height = new Uint8ClampedArray(height);
}

function addConcreteWear(buffers: SurfaceBuffers) {
  const colorCanvas = canvasFromPixels(buffers.color);
  const heightCanvas = canvasFromPixels(buffers.height);
  const c = colorCanvas.getContext('2d')!;
  const h = heightCanvas.getContext('2d')!;

  // Fine pitting, mineral flecks and small aggregate inclusions.
  for (let i = 0; i < 1800; i++) {
    const x = hash2(i, 51) * TEXTURE_SIZE;
    const y = hash2(i, 52) * TEXTURE_SIZE;
    const r = 0.35 + hash2(i, 53) * 1.8;
    const light = hash2(i, 54) > 0.52;
    c.fillStyle = light ? 'rgba(220,218,208,0.16)' : 'rgba(48,47,44,0.13)';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    h.fillStyle = light ? 'rgba(225,225,225,0.25)' : 'rgba(30,30,30,0.24)';
    h.beginPath(); h.arc(x, y, r, 0, Math.PI * 2); h.fill();
  }

  // Hairline shrinkage cracks with occasional branching.
  for (let i = 0; i < 15; i++) {
    let x = 35 + hash2(i, 61) * 954;
    let y = 35 + hash2(i, 62) * 954;
    c.strokeStyle = 'rgba(48,45,40,0.38)';
    c.lineWidth = 0.8 + hash2(i, 63) * 1.1;
    h.strokeStyle = 'rgba(28,28,28,0.72)';
    h.lineWidth = 1.6;
    c.beginPath(); h.beginPath();
    c.moveTo(x, y); h.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (hash2(i * 17 + s, 64) - 0.5) * 30;
      y += (hash2(i * 17 + s, 65) - 0.5) * 28;
      c.lineTo(x, y); h.lineTo(x, y);
    }
    c.stroke(); h.stroke();
  }

  // Subtle saw-cut expansion joints: not a bold checkerboard pattern.
  for (const p of [256, 768]) {
    c.strokeStyle = 'rgba(42,40,36,0.34)';
    c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(p, 0); c.lineTo(p, TEXTURE_SIZE); c.stroke();
    h.strokeStyle = 'rgba(18,18,18,0.65)';
    h.lineWidth = 3;
    h.beginPath(); h.moveTo(p, 0); h.lineTo(p, TEXTURE_SIZE); h.stroke();
  }

  buffers.color = new Uint8ClampedArray(c.getImageData(0, 0, TEXTURE_SIZE, TEXTURE_SIZE).data);
  buffers.height = new Uint8ClampedArray(h.getImageData(0, 0, TEXTURE_SIZE, TEXTURE_SIZE).data);
}

function createSurfaceMaterial(kind: SurfaceKind, maxAniso: number): THREE.MeshStandardMaterial {
  const buffers = makeSurfaceBuffers(kind);
  if (kind === 'road') addRoadWear(buffers);
  else addConcreteWear(buffers);

  const material = new THREE.MeshStandardMaterial({
    map: configureTexture(buffers.color, maxAniso, true),
    roughnessMap: configureTexture(buffers.roughness, maxAniso, false),
    bumpMap: configureTexture(buffers.height, maxAniso, false),
    bumpScale: kind === 'road' ? 0.045 : 0.032,
    roughness: kind === 'road' ? 0.94 : 0.9,
    metalness: 0.015,
    envMapIntensity: 0.45,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return material;
}

/**
 * Builds render-only floor overlays from the imported Shanghai mesh.
 * The atlas UV regions are deliberately narrow: the asphalt road patch and
 * the concrete slab patch only. Upward-facing triangles are required, so
 * walls, container sides, doors, indoor vertical surfaces and timber are left alone.
 */
export function buildShanghaiFloorOverlays(
  meshes: THREE.Mesh[],
  maxAniso: number,
  enableShadows: boolean
): { group: THREE.Group; roadTriangles: number; concreteTriangles: number } {
  const group = new THREE.Group();
  group.name = 'Shanghai road and concrete material overlays';

  const roadPositions: number[] = [];
  const roadUvs: number[] = [];
  const roadNormals: number[] = [];
  const concretePositions: number[] = [];
  const concreteUvs: number[] = [];
  const concreteNormals: number[] = [];

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const world = new THREE.Vector3();

  let roadTriangles = 0;
  let concreteTriangles = 0;

  for (const mesh of meshes) {
    const geometry = mesh.geometry;
    const position = geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    const uv = geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
    if (!position || !uv) continue;

    mesh.updateWorldMatrix(true, false);
    const index = geometry.getIndex();
    const triangleCount = index ? Math.floor(index.count / 3) : Math.floor(position.count / 3);

    for (let tri = 0; tri < triangleCount; tri++) {
      const ia = index ? index.getX(tri * 3) : tri * 3;
      const ib = index ? index.getX(tri * 3 + 1) : tri * 3 + 1;
      const ic = index ? index.getX(tri * 3 + 2) : tri * 3 + 2;

      a.fromBufferAttribute(position, ia).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(position, ib).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(position, ic).applyMatrix4(mesh.matrixWorld);

      ab.subVectors(b, a);
      ac.subVectors(c, a);
      normal.crossVectors(ab, ac).normalize();
      if (normal.y < 0.92) continue;

      const ua = uv.getX(ia), va = uv.getY(ia);
      const ub = uv.getX(ib), vb = uv.getY(ib);
      const uc = uv.getX(ic), vc = uv.getY(ic);
      const minU = Math.min(ua, ub, uc), maxU = Math.max(ua, ub, uc);
      const minV = Math.min(va, vb, vc), maxV = Math.max(va, vb, vc);
      const centerU = (ua + ub + uc) / 3;
      const centerV = (va + vb + vc) / 3;

      // Road asphalt atlas island: lower-left street section of the original Shanghai atlas.
      const isRoad = minU >= 0.0 && maxU <= 0.29 &&
        minV >= 0.42 && maxV <= 0.57 &&
        centerU >= 0.0 && centerU <= 0.29 &&
        centerV >= 0.42 && centerV <= 0.57;
      // Concrete slab atlas island spans a wider UV patch; keep every vertex inside that island.
      const isConcrete = minU >= 0.42 && maxU <= 0.58 &&
        minV >= 0.43 && maxV <= 0.57 &&
        centerU >= 0.42 && centerU <= 0.58 &&
        centerV >= 0.43 && centerV <= 0.56;
      if (!isRoad && !isConcrete) continue;

      const positions = isRoad ? roadPositions : concretePositions;
      const uvs = isRoad ? roadUvs : concreteUvs;
      const normals = isRoad ? roadNormals : concreteNormals;
      for (const point of [a, b, c]) {
        // Tiny normal offset avoids z-fighting without changing the map's collision or shape.
        world.copy(point).addScaledVector(normal, 0.008);
        positions.push(world.x, world.y, world.z);
        // World-space mapping keeps texture scale consistent across differently sized floor polygons.
        uvs.push(world.x / (isRoad ? 5.2 : 4.4), world.z / (isRoad ? 5.2 : 4.4));
        normals.push(normal.x, normal.y, normal.z);
      }
      if (isRoad) roadTriangles++;
      else concreteTriangles++;
    }
  }

  const addOverlay = (
    name: string,
    positions: number[],
    uvs: number[],
    normals: number[],
    material: THREE.MeshStandardMaterial
  ) => {
    if (positions.length === 0) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.computeBoundingSphere();
    const overlay = new THREE.Mesh(geometry, material);
    overlay.name = name;
    overlay.castShadow = false;
    overlay.receiveShadow = enableShadows;
    overlay.renderOrder = 2;
    group.add(overlay);
  };

  addOverlay('Shanghai high-detail asphalt road', roadPositions, roadUvs, roadNormals, createSurfaceMaterial('road', maxAniso));
  addOverlay('Shanghai high-detail concrete floors', concretePositions, concreteUvs, concreteNormals, createSurfaceMaterial('concrete', maxAniso));

  group.visible = false;
  return { group, roadTriangles, concreteTriangles };
}
