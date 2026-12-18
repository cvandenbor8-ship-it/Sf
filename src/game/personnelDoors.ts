import * as THREE from 'three';

export interface PersonnelDoorSpec {
  id: string;
  cx: number;
  minY: number;
  cz: number;
  width: number;
  height: number;
  rotY: number;
}

/**
 * UV- and position-verified inventory from the original Shanghai GLTF.
 * Target atlas tile: u:[0.827..0.898], v:[0.219..0.290].
 * 17 exact original door faces are replaced; house-door variants and all
 * other door/garage-door atlas regions are intentionally left alone.
 */
export const SHANGHAI_PERSONNEL_DOORS: PersonnelDoorSpec[] = [
  { id: 'north-west-lower', cx: 11.685, minY: 2.51, cz: -6.10, width: 3.05, height: 3.05, rotY: Math.PI },
  { id: 'north-west-upper', cx: 11.685, minY: 5.56, cz: -6.10, width: 3.05, height: 3.05, rotY: Math.PI },
  { id: 'east-upper-west-face', cx: 34.035, minY: 2.51, cz: -13.92, width: 3.05, height: 3.05, rotY: 0 },
  { id: 'east-upper-east-face', cx: 34.035, minY: 2.51, cz: -20.02, width: 3.05, height: 3.05, rotY: Math.PI },
  { id: 'mid-east-west-lower', cx: 21.135, minY: 2.51, cz: -14.22, width: 3.05, height: 3.05, rotY: 0 },
  { id: 'mid-east-east-lower', cx: 21.135, minY: 2.51, cz: -20.32, width: 3.05, height: 3.05, rotY: Math.PI },
  { id: 'mid-east-west-upper', cx: 21.135, minY: 5.56, cz: -14.22, width: 3.05, height: 3.05, rotY: 0 },
  { id: 'mid-east-east-upper', cx: 21.135, minY: 5.56, cz: -20.32, width: 3.05, height: 3.05, rotY: Math.PI },
  { id: 'west-yard-side', cx: -3.56, minY: 2.51, cz: 27.225, width: 3.05, height: 3.05, rotY: Math.PI * 0.5 },
  { id: 'south-building-west-low', cx: -0.43, minY: 2.51, cz: 35.765, width: 3.05, height: 3.05, rotY: -Math.PI * 0.5 },
  { id: 'south-building-west-high', cx: -0.43, minY: 2.51, cz: 38.815, width: 3.05, height: 3.05, rotY: -Math.PI * 0.5 },
  { id: 'south-building-east-low', cx: 5.66, minY: 2.51, cz: 35.765, width: 3.05, height: 3.05, rotY: Math.PI * 0.5 },
  { id: 'south-building-east-high', cx: 5.66, minY: 2.51, cz: 38.815, width: 3.05, height: 3.05, rotY: Math.PI * 0.5 },
  { id: 'south-building-west-upper', cx: -0.43, minY: 5.56, cz: 38.815, width: 3.05, height: 3.05, rotY: -Math.PI * 0.5 },
  { id: 'south-building-east-upper', cx: 5.66, minY: 5.56, cz: 38.815, width: 3.05, height: 3.05, rotY: Math.PI * 0.5 },
  { id: 'north-west-far-lower', cx: -34.035, minY: 2.51, cz: -24.38, width: 3.05, height: 3.05, rotY: 0 },
  { id: 'north-west-far-upper', cx: -34.035, minY: 5.56, cz: -24.38, width: 3.05, height: 3.05, rotY: 0 },
];

function makeSteelTextures(anisotropy: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = bumpCanvas.width = bumpCanvas.height = size;
  const c = colorCanvas.getContext('2d')!;
  const b = bumpCanvas.getContext('2d')!;
  c.fillStyle = '#536b79';
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);

  // Fine powder-coated grain and restrained weathering, not rusty container camo.
  for (let i = 0; i < 9800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 78 + Math.random() * 54;
    c.fillStyle = `rgba(${v},${v + 12},${v + 18},${0.025 + Math.random() * 0.075})`;
    c.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 3);
    const relief = 95 + Math.random() * 65;
    b.fillStyle = `rgba(${relief},${relief},${relief},0.18)`;
    b.fillRect(x, y, 1.5, 1.5);
  }
  for (let i = 0; i < 34; i++) {
    const x = Math.random() * size;
    const h = 70 + Math.random() * 310;
    const g = c.createLinearGradient(x, 0, x + 3, h);
    g.addColorStop(0, 'rgba(25,34,40,0.28)');
    g.addColorStop(0.55, 'rgba(25,34,40,0.08)');
    g.addColorStop(1, 'rgba(25,34,40,0)');
    c.fillStyle = g;
    c.fillRect(x, 0, 1 + Math.random() * 3, h);
  }
  const edge = c.createLinearGradient(0, 0, size, 0);
  edge.addColorStop(0, 'rgba(17,25,30,0.42)');
  edge.addColorStop(0.08, 'rgba(17,25,30,0)');
  edge.addColorStop(0.92, 'rgba(17,25,30,0)');
  edge.addColorStop(1, 'rgba(17,25,30,0.42)');
  c.fillStyle = edge;
  c.fillRect(0, 0, size, size);

  const color = new THREE.CanvasTexture(colorCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.anisotropy = Math.min(8, anisotropy);
  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.anisotropy = Math.min(8, anisotropy);
  return { color, bump };
}

function addBox(g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

function addCylinder(g: THREE.Group, radius: number, depth: number, x: number, y: number, z: number, mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 24), mat);
  mesh.rotation.x = Math.PI * 0.5;
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

function buildDoorUnit(
  spec: PersonnelDoorSpec,
  m: {
    leaf: THREE.MeshStandardMaterial;
    inset: THREE.MeshStandardMaterial;
    frame: THREE.MeshStandardMaterial;
    trim: THREE.MeshStandardMaterial;
    steel: THREE.MeshStandardMaterial;
    dark: THREE.MeshStandardMaterial;
    glass: THREE.MeshStandardMaterial;
  },
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const w = spec.width;
  const h = spec.height;
  const frameT = 0.105;
  const leafW = w - 0.30;
  const leafH = h - 0.22;
  const leafZ = 0.012;
  const frontZ = leafZ + 0.048;

  const core = addBox(g, leafW, leafH, 0.105, 0, 0, leafZ, m.frame);
  core.castShadow = castShadow;
  core.receiveShadow = castShadow;
  addBox(g, frameT, h - 0.04, 0.17, -w * 0.5 + frameT * 0.5, 0, 0, m.frame);
  addBox(g, frameT, h - 0.04, 0.17, w * 0.5 - frameT * 0.5, 0, 0, m.frame);
  addBox(g, w - 0.04, frameT, 0.17, 0, h * 0.5 - frameT * 0.5, 0, m.frame);
  addBox(g, w - 0.04, frameT * 0.82, 0.18, 0, -h * 0.5 + frameT * 0.41, 0.015, m.trim);

  const slab = addBox(g, leafW, leafH, 0.075, 0, 0, leafZ + 0.012, m.leaf);
  slab.castShadow = castShadow;
  slab.receiveShadow = castShadow;
  addBox(g, leafW - 0.20, leafH - 0.26, 0.012, 0, 0.015, frontZ + 0.010, m.inset);

  // Pressed panel seams and a low kick plate.
  const panelW = leafW - 0.34;
  const panelH = leafH - 0.46;
  for (const x of [-panelW * 0.5, panelW * 0.5]) addBox(g, 0.018, panelH, 0.012, x, 0.015, frontZ + 0.020, m.trim);
  for (const y of [-panelH * 0.5, panelH * 0.5]) addBox(g, panelW, 0.018, 0.012, 0, y + 0.015, frontZ + 0.020, m.trim);
  addBox(g, leafW - 0.12, 0.16, 0.018, 0, -leafH * 0.5 + 0.13, frontZ + 0.026, m.trim);

  // Three visible stainless hinges on the left stile.
  const hingeX = -leafW * 0.5 + 0.012;
  for (const y of [-leafH * 0.34, 0, leafH * 0.34]) {
    addBox(g, 0.085, 0.18, 0.018, hingeX, y, frontZ + 0.022, m.steel);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 16), m.steel);
    barrel.position.set(hingeX + 0.015, y, frontZ + 0.042);
    g.add(barrel);
  }

  // Peephole, lock cylinder and brushed lever handle.
  const eyeX = -leafW * 0.22;
  const eyeY = leafH * 0.29;
  addCylinder(g, 0.071, 0.024, eyeX, eyeY, frontZ + 0.035, m.steel);
  addCylinder(g, 0.046, 0.028, eyeX, eyeY, frontZ + 0.052, m.glass);
  const handleX = leafW * 0.31;
  addBox(g, 0.09, 0.25, 0.018, handleX, -0.02, frontZ + 0.030, m.steel);
  addCylinder(g, 0.034, 0.025, handleX, -0.16, frontZ + 0.050, m.dark);
  addCylinder(g, 0.023, 0.03, handleX, -0.16, frontZ + 0.066, m.steel);
  addBox(g, 0.19, 0.028, 0.032, handleX - 0.045, -0.035, frontZ + 0.064, m.steel);
  addBox(g, 0.045, 0.032, 0.035, handleX - 0.13, -0.035, frontZ + 0.064, m.steel);

  // Hydraulic closer body and two-piece arm above the leaf.
  addBox(g, 0.43, 0.075, 0.085, -0.02, leafH * 0.5 - 0.11, frontZ + 0.055, m.steel);
  addBox(g, 0.31, 0.025, 0.025, 0.20, leafH * 0.5 - 0.075, frontZ + 0.075, m.steel);
  const arm = addBox(g, 0.23, 0.022, 0.022, 0.31, leafH * 0.5 - 0.13, frontZ + 0.075, m.steel);
  arm.rotation.z = -0.20;

  for (const x of [-w * 0.5 + 0.055, w * 0.5 - 0.055]) {
    for (const y of [-h * 0.5 + 0.18, h * 0.5 - 0.18]) addCylinder(g, 0.012, 0.012, x, y, 0.094, m.steel);
  }

  g.position.set(spec.cx, spec.minY + h * 0.5, spec.cz);
  g.rotation.y = spec.rotY;
  g.position.x += Math.sin(spec.rotY) * 0.065;
  g.position.z += Math.cos(spec.rotY) * 0.065;
  return g;
}

export function buildShanghaiPersonnelDoors(anisotropy: number, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Shanghai remastered personnel doors';
  const textures = makeSteelTextures(anisotropy);
  const m = {
    leaf: new THREE.MeshStandardMaterial({ map: textures.color, bumpMap: textures.bump, bumpScale: 0.018, roughness: 0.76, metalness: 0.36, envMapIntensity: 0.38 }),
    inset: new THREE.MeshStandardMaterial({ color: 0x526a78, roughness: 0.82, metalness: 0.28 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x303b43, roughness: 0.78, metalness: 0.42 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x71818a, roughness: 0.74, metalness: 0.32 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9ca9ad, metalness: 0.82, roughness: 0.28 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1b252b, metalness: 0.62, roughness: 0.35 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x101b22, metalness: 0.45, roughness: 0.16 }),
  };
  for (const spec of SHANGHAI_PERSONNEL_DOORS) {
    const door = buildDoorUnit(spec, m, castShadow);
    door.name = spec.id;
    door.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = castShadow;
        child.receiveShadow = castShadow;
      }
    });
    group.add(door);
  }
  return group;
}

/**
 * Removes only triangles from the target UV tile and the 17 exact door planes.
 * UV alone is not enough: all three transformed vertices must also lie on a
 * verified original face, protecting nearby facade surfaces and other doors.
 */
export function stripClassicPersonnelDoorTriangles(srcGeo: THREE.BufferGeometry, worldMatrix: THREE.Matrix4): THREE.BufferGeometry {
  const pos = srcGeo.getAttribute('position');
  const uv = srcGeo.getAttribute('uv');
  const idx = srcGeo.getIndex();
  if (!pos || !uv || !idx) return srcGeo.clone();

  const p = new THREE.Vector3();
  const cos = SHANGHAI_PERSONNEL_DOORS.map((d) => Math.cos(d.rotY));
  const sin = SHANGHAI_PERSONNEL_DOORS.map((d) => Math.sin(d.rotY));
  const kept: number[] = [];

  const matches = (point: THREE.Vector3, d: PersonnelDoorSpec, c: number, s: number) => {
    const dx = point.x - d.cx;
    const dz = point.z - d.cz;
    const localX = dx * c - dz * s;
    const localZ = dx * s + dz * c;
    return Math.abs(localX) <= d.width * 0.5 + 0.012 &&
      Math.abs(localZ) <= 0.018 &&
      point.y >= d.minY - 0.012 &&
      point.y <= d.minY + d.height + 0.012;
  };

  for (let i = 0; i < idx.count; i += 3) {
    const ids = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
    const cu = (uv.getX(ids[0]) + uv.getX(ids[1]) + uv.getX(ids[2])) / 3;
    const cv = (uv.getY(ids[0]) + uv.getY(ids[1]) + uv.getY(ids[2])) / 3;
    let remove = cu >= 0.824 && cu <= 0.901 && cv >= 0.216 && cv <= 0.293;
    if (remove) {
      remove = SHANGHAI_PERSONNEL_DOORS.some((d, n) => {
        for (const id of ids) {
          p.fromBufferAttribute(pos, id).applyMatrix4(worldMatrix);
          if (!matches(p, d, cos[n], sin[n])) return false;
        }
        return true;
      });
    }
    if (!remove) kept.push(ids[0], ids[1], ids[2]);
  }

  const out = srcGeo.clone();
  out.setIndex(kept);
  return out;
}
