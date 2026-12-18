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

const textureLoader = new THREE.TextureLoader();

function loadPbrTexture(url: string, maxAniso: number, isColor: boolean): THREE.Texture {
  const texture = textureLoader.load(url);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = Math.min(16, maxAniso);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

function createSurfaceMaterial(kind: SurfaceKind, maxAniso: number): THREE.MeshStandardMaterial {
  if (kind === 'road') {
    // GenPBR M-11: seamless, CC0 asphalt with real crushed-stone aggregate and oil wear.
    return new THREE.MeshStandardMaterial({
      map: loadPbrTexture('https://genpbr.com/materials/asphalt/albedo.webp', maxAniso, true),
      normalMap: loadPbrTexture('https://genpbr.com/materials/asphalt/normal.webp', maxAniso, false),
      roughnessMap: loadPbrTexture('https://genpbr.com/materials/asphalt/roughness.webp', maxAniso, false),
      roughness: 0.9,
      metalness: 0,
      normalScale: new THREE.Vector2(0.7, 0.7),
      bumpScale: 0,
      envMapIntensity: 0.35,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  }

  // Meshy / ambientCG exposed-aggregate concrete: real pebble aggregate, PBR normal and roughness.
  return new THREE.MeshStandardMaterial({
    map: loadPbrTexture('https://cdn.meshy.ai/landing-assets/textures/concrete/exposed-aggregate-concrete/exposed-aggregate-concrete-2k.jpg', maxAniso, true),
    normalMap: loadPbrTexture('https://cdn.meshy.ai/ti_w%3A3840%2Cq%3A75/landing-assets/textures/concrete/exposed-aggregate-concrete/exposed-aggregate-concrete-normal.webp', maxAniso, false),
    roughnessMap: loadPbrTexture('https://cdn.meshy.ai/ti_w%3A3840%2Cq%3A75/landing-assets/textures/concrete/exposed-aggregate-concrete/exposed-aggregate-concrete-roughness.webp', maxAniso, false),
    roughness: 0.93,
    metalness: 0,
    normalScale: new THREE.Vector2(0.8, 0.8),
    envMapIntensity: 0.32,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

function createRoadMarkingMask(atlas: THREE.Texture): THREE.CanvasTexture | null {
  const image = atlas.image as CanvasImageSource & { width?: number; height?: number };
  const width = image?.width || 0, height = image?.height || 0;
  if (!width || !height) return null;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  // Retain only the faded white paint inside the original road atlas island.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const u = x / width, v = 1 - y / height;
      const insideRoad = u >= 0.0 && u <= 0.29 && v >= 0.42 && v <= 0.57;
      const luminance = data[i] * 0.30 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
      const neutral = Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) < 30;
      const paint = insideRoad && neutral && luminance > 150;
      const coverage = paint ? Math.min(255, Math.max(0, (luminance - 140) * 3)) : 0;
      // Three.js alphaMap samples the green channel (not the canvas alpha channel).
      data[i] = data[i + 1] = data[i + 2] = coverage;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const mask = new THREE.CanvasTexture(canvas);
  mask.wrapS = THREE.ClampToEdgeWrapping;
  mask.wrapT = THREE.ClampToEdgeWrapping;
  // Match the source GLTF atlas orientation so its original road paint lines land exactly.
  mask.flipY = atlas.flipY;
  mask.colorSpace = THREE.NoColorSpace;
  mask.needsUpdate = true;
  return mask;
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
  enableShadows: boolean,
  atlasTexture?: THREE.Texture | null
): { group: THREE.Group; roadTriangles: number; concreteTriangles: number } {
  const group = new THREE.Group();
  group.name = 'Shanghai road and concrete material overlays';

  const roadPositions: number[] = [];
  const roadUvs: number[] = [];
  const roadNormals: number[] = [];
  const markPositions: number[] = [];
  const markUvs: number[] = [];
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

      const vertices = [
        { point: a.clone(), uv: new THREE.Vector2(uv.getX(ia), uv.getY(ia)) },
        { point: b.clone(), uv: new THREE.Vector2(uv.getX(ib), uv.getY(ib)) },
        { point: c.clone(), uv: new THREE.Vector2(uv.getX(ic), uv.getY(ic)) },
      ];

      // Clip each map triangle to the actual road/concrete UV island.
      // This prevents a large source triangle from painting outside its original floor patch.
      const clip = (
        input: typeof vertices,
        axis: 'x' | 'y',
        bound: number,
        keepGreater: boolean
      ) => {
        const output: typeof vertices = [];
        if (!input.length) return output;
        const coord = (v: typeof vertices[number]) => axis === 'x' ? v.uv.x : v.uv.y;
        for (let i = 0; i < input.length; i++) {
          const current = input[i];
          const next = input[(i + 1) % input.length];
          const cv = coord(current), nv = coord(next);
          const currentInside = keepGreater ? cv >= bound : cv <= bound;
          const nextInside = keepGreater ? nv >= bound : nv <= bound;
          if (currentInside) output.push(current);
          if (currentInside !== nextInside) {
            const t = (bound - cv) / (nv - cv);
            output.push({
              point: current.point.clone().lerp(next.point, t),
              uv: current.uv.clone().lerp(next.uv, t),
            });
          }
        }
        return output;
      };

      const clipToRect = (rect: [number, number, number, number]) => {
        let poly = vertices;
        poly = clip(poly, 'x', rect[0], true);
        poly = clip(poly, 'x', rect[1], false);
        poly = clip(poly, 'y', rect[2], true);
        poly = clip(poly, 'y', rect[3], false);
        return poly;
      };

      const appendPolygon = (poly: typeof vertices, kind: SurfaceKind) => {
        if (poly.length < 3) return;
        const positions = kind === 'road' ? roadPositions : concretePositions;
        const uvs = kind === 'road' ? roadUvs : concreteUvs;
        const normals = kind === 'road' ? roadNormals : concreteNormals;
        for (let fan = 1; fan < poly.length - 1; fan++) {
          const triPoints = [poly[0], poly[fan], poly[fan + 1]];
          for (const vertex of triPoints) {
            world.copy(vertex.point).addScaledVector(normal, 0.001);
            positions.push(world.x, world.y, world.z);
            // 4 m world-space repeat gives the aggregate a believable real-world grain size.
            uvs.push(world.x / 4.0, world.z / 4.0);
            normals.push(normal.x, normal.y, normal.z);
            if (kind === 'road') {
              markPositions.push(world.x, world.y + 0.0002, world.z);
              markUvs.push(vertex.uv.x, vertex.uv.y);
            }
          }
          if (kind === 'road') roadTriangles++;
          else concreteTriangles++;
        }
      };

      appendPolygon(clipToRect([0.0, 0.29, 0.42, 0.57]), 'road');
      appendPolygon(clipToRect([0.42, 0.58, 0.43, 0.56]), 'concrete');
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

  addOverlay('Shanghai photographic PBR asphalt road skin', roadPositions, roadUvs, roadNormals, createSurfaceMaterial('road', maxAniso));
  addOverlay('Shanghai exposed-aggregate concrete skin', concretePositions, concreteUvs, concreteNormals, createSurfaceMaterial('concrete', maxAniso));

  // A separate paint pass restores the original road-line geometry after the asphalt skin covers the old atlas.
  const markingMask = atlasTexture ? createRoadMarkingMask(atlasTexture) : null;
  if (markingMask && markPositions.length) {
    const markingGeometry = new THREE.BufferGeometry();
    markingGeometry.setAttribute('position', new THREE.Float32BufferAttribute(markPositions, 3));
    markingGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(markUvs, 2));
    markingGeometry.computeBoundingSphere();
    const markingMaterial = new THREE.MeshBasicMaterial({
      color: 0xe6e2d7,
      alphaMap: markingMask,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      side: THREE.DoubleSide,
    });
    const markings = new THREE.Mesh(markingGeometry, markingMaterial);
    markings.name = 'Shanghai restored original road paint markings';
    markings.renderOrder = 4;
    markings.castShadow = false;
    markings.receiveShadow = false;
    group.add(markings);
  }

  group.visible = true;
  return { group, roadTriangles, concreteTriangles };
}
