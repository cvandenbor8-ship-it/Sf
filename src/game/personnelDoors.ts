import * as THREE from 'three';

/**
 * Small single-leaf personnel doors recovered from the original Shanghai mesh.
 * Inventory is derived from the exact UV island used by the original blue-grey
 * door texture (20 triangles, seven separate façade faces), not guessed map points.
 */
export interface PersonnelDoorSpec {
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  rotY: number;
}

export const SHANGHAI_PERSONNEL_DOORS: PersonnelDoorSpec[] = [
  { id: 'west-courtyard', x: -36.576, y: 3.882, z: 17.780, width: 1.930, height: 2.744, rotY: Math.PI * 0.5 },
  { id: 'south-mid', x: 2.540, y: 3.882, z: -4.064, width: 1.930, height: 2.744, rotY: Math.PI },
  { id: 'mid-courtyard', x: 7.620, y: 3.882, z: 9.144, width: 1.930, height: 2.744, rotY: 0 },
  { id: 'east-north-1', x: 24.384, y: 3.374, z: 58.420, width: 1.524, height: 2.438, rotY: Math.PI * 0.5 },
  { id: 'east-north-2', x: 24.384, y: 3.374, z: 48.260, width: 1.524, height: 2.438, rotY: Math.PI * 0.5 },
  { id: 'central-north', x: 12.700, y: 3.374, z: 46.736, width: 1.524, height: 2.438, rotY: Math.PI },
  { id: 'upper-level', x: 17.780, y: 6.422, z: 51.816, width: 1.524, height: 2.438, rotY: Math.PI },
];

// Exact original atlas island: u 0.857..0.988, v 0.650..0.709.
// It is the blue-grey steel leaf with the peephole and handle seen in the supplied
// in-game screenshot. This island occurs on seven separate façade planes (20 tris).
const DOOR_U_MIN = 0.853;
const DOOR_U_MAX = 0.995;
const DOOR_V_MIN = 0.649;
const DOOR_V_MAX = 0.710;

export function stripClassicPersonnelDoorTriangles(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = source.getAttribute('uv');
  const index = source.getIndex();
  if (!uv || !index) return source;

  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    const cu = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3;
    const cv = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3;
    const isPersonnelDoor =
      [a, b, c].every((vertex) =>
        uv.getX(vertex) >= DOOR_U_MIN && uv.getX(vertex) <= DOOR_U_MAX &&
        uv.getY(vertex) >= DOOR_V_MIN && uv.getY(vertex) <= DOOR_V_MAX
      ) && cu >= DOOR_U_MIN && cu <= DOOR_U_MAX && cv >= DOOR_V_MIN && cv <= DOOR_V_MAX;
    if (!isPersonnelDoor) kept.push(a, b, c);
  }

  const result = source.clone();
  result.setIndex(kept);
  result.computeBoundingSphere();
  return result;
}

function makeDoorLeafMaterial(aniso: number): THREE.MeshStandardMaterial {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, w, h * 0.18);
  grad.addColorStop(0, '#405a69');
  grad.addColorStop(0.28, '#526d7c');
  grad.addColorStop(0.62, '#4b6574');
  grad.addColorStop(1, '#354c5a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine powder-coat grain and restrained outdoor weathering.
  for (let i = 0; i < 14500; i++) {
    const x = (i * 1973) % w;
    const y = (i * 7919) % h;
    const alpha = 0.025 + ((i * 37) % 100) / 2400;
    ctx.fillStyle = i % 2 ? `rgba(220,230,232,${alpha})` : `rgba(12,22,28,${alpha})`;
    ctx.fillRect(x, y, 1 + (i % 3), 1 + (i % 2));
  }
  // Fine vertical rain trails; keep the door blue-grey, not bright cobalt.
  for (let i = 0; i < 30; i++) {
    const x = (i * 83 + 17) % w;
    const length = 100 + ((i * 47) % 330);
    const stain = ctx.createLinearGradient(0, 0, 0, length);
    stain.addColorStop(0, 'rgba(20,29,34,0.22)');
    stain.addColorStop(1, 'rgba(20,29,34,0)');
    ctx.fillStyle = stain;
    ctx.fillRect(x, 0, 1 + (i % 3), length);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, aniso);
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    map,
    color: 0xffffff,
    roughness: 0.76,
    metalness: 0.32,
    envMapIntensity: 0.32,
  });
}

function makeMetal(color: number, roughness = 0.48): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.72, roughness });
}

function addPersonnelDoor(
  root: THREE.Group,
  spec: PersonnelDoorSpec,
  mats: {
    leaf: THREE.MeshStandardMaterial;
    frame: THREE.MeshStandardMaterial;
    gasket: THREE.MeshStandardMaterial;
    hardware: THREE.MeshStandardMaterial;
    darkHardware: THREE.MeshStandardMaterial;
    glass: THREE.MeshStandardMaterial;
    sill: THREE.MeshStandardMaterial;
  },
  castShadow: boolean,
): void {
  const g = new THREE.Group();
  g.position.set(spec.x, spec.y, spec.z);
  g.rotation.y = spec.rotY;
  root.add(g);

  const w = spec.width;
  const h = spec.height;
  const frameW = 0.065;
  const frameD = 0.075;
  const leafW = w - frameW * 2.2;
  const leafH = h - frameW * 1.9;

  const addBox = (width: number, height: number, depth: number, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };

  // Recessed dark reveal, steel frame, and one-piece door leaf.
  addBox(w, h, 0.045, mats.gasket, 0, 0, -0.010);
  addBox(frameW, h, frameD, mats.frame, -w * 0.5 + frameW * 0.5, 0, 0.018);
  addBox(frameW, h, frameD, mats.frame, w * 0.5 - frameW * 0.5, 0, 0.018);
  addBox(w, frameW, frameD, mats.frame, 0, h * 0.5 - frameW * 0.5, 0.018);
  addBox(w, frameW * 0.92, frameD, mats.frame, 0, -h * 0.5 + frameW * 0.46, 0.018);
  addBox(leafW, leafH, 0.055, mats.leaf, 0, 0, 0.048);

  // Narrow perimeter return and lower kick edge.
  addBox(0.012, leafH - 0.04, 0.008, mats.hardware, -leafW * 0.5 + 0.012, 0, 0.079);
  addBox(0.012, leafH - 0.04, 0.008, mats.hardware, leafW * 0.5 - 0.012, 0, 0.079);
  addBox(leafW - 0.035, 0.018, 0.009, mats.hardware, 0, -leafH * 0.5 + 0.018, 0.080);

  // Three side hinges, visible on the left edge.
  for (const hy of [-h * 0.34, 0, h * 0.34]) {
    addBox(0.045, 0.16, 0.035, mats.darkHardware, -leafW * 0.5 + 0.012, hy, 0.092);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.17, 10), mats.hardware);
    pin.position.set(-leafW * 0.5 + 0.012, hy, 0.115);
    pin.castShadow = castShadow;
    g.add(pin);
  }

  // Lever handle and separate lock cylinder.
  const handleX = -leafW * 0.5 + 0.19;
  const handleY = -h * 0.16;
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.018, 20), mats.hardware);
  rose.rotation.x = Math.PI * 0.5;
  rose.position.set(handleX, handleY, 0.091);
  g.add(rose);
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 12), mats.hardware);
  lever.rotation.z = Math.PI * 0.5;
  lever.position.set(handleX + 0.105, handleY, 0.118);
  g.add(lever);
  const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.018, 16), mats.darkHardware);
  lock.rotation.x = Math.PI * 0.5;
  lock.position.set(handleX, handleY - 0.105, 0.092);
  g.add(lock);
  const keySlot = addBox(0.006, 0.022, 0.004, mats.hardware, handleX, handleY - 0.105, 0.104);

  // Small peephole with a metal bezel and dark glass.
  const eyeY = h * 0.24;
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 24), mats.hardware);
  eyeRing.position.set(-0.02, eyeY, 0.091);
  g.add(eyeRing);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.027, 16, 10), mats.glass);
  eye.scale.z = 0.35;
  eye.position.set(-0.02, eyeY, 0.096);
  g.add(eye);

  // Surface-mounted hydraulic door closer and articulated arm.
  addBox(0.31, 0.055, 0.065, mats.hardware, 0.13, h * 0.5 - 0.16, 0.095);
  addBox(0.22, 0.018, 0.018, mats.hardware, -0.10, h * 0.5 - 0.105, 0.112);
  addBox(0.018, 0.055, 0.018, mats.hardware, -0.20, h * 0.5 - 0.13, 0.112);

  // Aluminium threshold and small fastener heads.
  addBox(leafW + 0.02, 0.025, 0.10, mats.sill, 0, -h * 0.5 + 0.006, 0.052);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 10), mats.hardware);
      bolt.rotation.x = Math.PI * 0.5;
      bolt.position.set(sx * (w * 0.5 - frameW * 0.5), sy * (h * 0.5 - frameW * 0.5), 0.061);
      g.add(bolt);
    }
  }
  void keySlot;
}

export function buildShanghaiPersonnelDoors(aniso: number, castShadow: boolean): THREE.Group {
  const root = new THREE.Group();
  root.name = 'Shanghai verified small personnel doors';
  const mats = {
    leaf: makeDoorLeafMaterial(aniso),
    frame: makeMetal(0x303b43, 0.62),
    gasket: new THREE.MeshStandardMaterial({ color: 0x171d22, roughness: 0.96, metalness: 0.05 }),
    hardware: makeMetal(0x89949a, 0.36),
    darkHardware: makeMetal(0x333c42, 0.54),
    glass: new THREE.MeshStandardMaterial({ color: 0x18272e, metalness: 0.35, roughness: 0.18 }),
    sill: makeMetal(0x707b80, 0.68),
  };
  for (const spec of SHANGHAI_PERSONNEL_DOORS) addPersonnelDoor(root, spec, mats, castShadow);
  return root;
}
