import * as THREE from 'three';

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
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    const matches = [a, b, c].every((v) =>
      uv.getX(v) >= DOOR_U_MIN && uv.getX(v) <= DOOR_U_MAX &&
      uv.getY(v) >= DOOR_V_MIN && uv.getY(v) <= DOOR_V_MAX
    );
    if (!matches) kept.push(a, b, c);
  }
  const result = source.clone();
  result.setIndex(kept);
  result.computeBoundingSphere();
  return result;
}

function standard(color: number, metalness: number, roughness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 0.65 });
}

function createPaintMaterial(aniso: number): THREE.MeshStandardMaterial {
  const width = 1024, height = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return standard(0x465e6b, 0.48, 0.58);

  const base = ctx.createLinearGradient(0, 0, width, height);
  base.addColorStop(0, '#536b77');
  base.addColorStop(0.22, '#4d6571');
  base.addColorStop(0.68, '#465e6a');
  base.addColorStop(1, '#3e5662');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  // Restrained powder-coated steel grain. Subtle enough to read as paint, not noise.
  let seed = 19371;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 18000; i++) {
    const x = rand() * width, y = rand() * height;
    const alpha = 0.012 + rand() * 0.028;
    ctx.fillStyle = rand() > 0.5 ? `rgba(225,232,232,${alpha})` : `rgba(8,18,24,${alpha})`;
    ctx.fillRect(x, y, 1 + rand() * 2, 1 + rand() * 2);
  }

  // Gentle vertical weathering and a few very fine, non-repeating rain marks.
  for (let i = 0; i < 42; i++) {
    const x = rand() * width;
    const length = 70 + rand() * 420;
    const streak = ctx.createLinearGradient(x, 0, x + 3, length);
    streak.addColorStop(0, 'rgba(17,28,34,0.12)');
    streak.addColorStop(0.65, 'rgba(17,28,34,0.035)');
    streak.addColorStop(1, 'rgba(17,28,34,0)');
    ctx.fillStyle = streak;
    ctx.fillRect(x, 0, 1 + rand() * 2, length);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(12, aniso);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  return new THREE.MeshStandardMaterial({
    map,
    color: 0xffffff,
    metalness: 0.42,
    roughness: 0.61,
    envMapIntensity: 0.5,
  });
}

function addBox(
  parent: THREE.Group,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
  castShadow: boolean,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCylinderBetween(
  parent: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  segments = 16,
): THREE.Mesh {
  const delta = new THREE.Vector3().subVectors(end, start);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), segments), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addHinge(
  door: THREE.Group,
  x: number,
  y: number,
  z: number,
  steel: THREE.Material,
  dark: THREE.Material,
  castShadow: boolean,
): void {
  // A real butt hinge: two leaves on opposite sides of the knuckle, with a vertical pin.
  addBox(door, [0.072, 0.19, 0.012], [x + 0.038, y, z], steel, castShadow);
  addBox(door, [0.072, 0.19, 0.012], [x - 0.038, y, z], steel, castShadow);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.205, 16), dark);
  pin.position.set(x, y, z + 0.012);
  pin.castShadow = castShadow;
  door.add(pin);
  for (const offset of [-0.061, 0, 0.061]) {
    const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.052, 16), steel);
    knuckle.position.set(x, y + offset, z + 0.014);
    knuckle.castShadow = castShadow;
    door.add(knuckle);
  }
}

function addDoorCloser(
  door: THREE.Group,
  w: number,
  h: number,
  steel: THREE.Material,
  dark: THREE.Material,
  castShadow: boolean,
): void {
  // Compact hydraulic closer mounted on the upper rail, with a proper articulated arm.
  const bodyX = w * 0.17;
  const bodyY = h * 0.5 - 0.13;
  addBox(door, [0.31, 0.066, 0.073], [bodyX, bodyY, 0.104], dark, castShadow);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.018, 20), steel);
  cap.rotation.z = Math.PI / 2;
  cap.position.set(bodyX + 0.16, bodyY, 0.105);
  door.add(cap);
  const pivotA = new THREE.Vector3(bodyX - 0.04, bodyY + 0.035, 0.15);
  const pivotB = new THREE.Vector3(-w * 0.20, h * 0.5 - 0.025, 0.19);
  const pivotC = new THREE.Vector3(-w * 0.31, h * 0.5 - 0.025, 0.19);
  addCylinderBetween(door, pivotA, pivotB, 0.012, steel, 12);
  addCylinderBetween(door, pivotB, pivotC, 0.010, steel, 12);
  for (const p of [pivotA, pivotB, pivotC]) {
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), dark);
    joint.position.copy(p);
    door.add(joint);
  }
}

function addPersonnelDoor(root: THREE.Group, spec: PersonnelDoorSpec, mats: {
  leaf: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  stainless: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
}, castShadow: boolean): void {
  const door = new THREE.Group();
  door.position.set(spec.x, spec.y, spec.z + 0.012);
  door.rotation.y = spec.rotY;
  root.add(door);

  const w = spec.width, h = spec.height;
  const frame = 0.072;
  const leafW = w - frame * 2.15;
  const leafH = h - frame * 2.05;
  const front = 0.075;
  const hingeX = -leafW * 0.5 + 0.018;
  const handleX = leafW * 0.5 - 0.17;

  // Deep shadow reveal, steel frame and continuous EPDM weather seal.
  addBox(door, [w, h, 0.035], [0, 0, -0.025], mats.rubber, castShadow);
  addBox(door, [frame, h, 0.105], [-w * 0.5 + frame * 0.5, 0, 0.025], mats.frame, castShadow);
  addBox(door, [frame, h, 0.105], [w * 0.5 - frame * 0.5, 0, 0.025], mats.frame, castShadow);
  addBox(door, [w, frame, 0.105], [0, h * 0.5 - frame * 0.5, 0.025], mats.frame, castShadow);
  addBox(door, [w, frame * 0.85, 0.105], [0, -h * 0.5 + frame * 0.43, 0.025], mats.frame, castShadow);

  // One-piece powder-coated leaf with a subtle pressed perimeter and lower kick plate.
  addBox(door, [leafW, leafH, 0.066], [0, 0, 0.048], mats.leaf, castShadow);
  const edge = 0.018;
  addBox(door, [leafW - 0.10, edge, 0.009], [0, leafH * 0.5 - 0.11, 0.087], mats.trim, castShadow);
  addBox(door, [leafW - 0.10, edge, 0.009], [0, -leafH * 0.5 + 0.11, 0.087], mats.trim, castShadow);
  addBox(door, [edge, leafH - 0.20, 0.009], [-leafW * 0.5 + 0.05, 0, 0.087], mats.trim, castShadow);
  addBox(door, [edge, leafH - 0.20, 0.009], [leafW * 0.5 - 0.05, 0, 0.087], mats.trim, castShadow);

  // Brushed stainless kick plate with softly recessed fasteners.
  const kickH = Math.min(0.22, leafH * 0.11);
  addBox(door, [leafW * 0.88, kickH, 0.012], [0, -leafH * 0.5 + kickH * 0.62, 0.091], mats.stainless, castShadow);
  for (const x of [-leafW * 0.40, leafW * 0.40]) {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 12), mats.darkMetal);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(x, -leafH * 0.5 + kickH * 0.62, 0.101);
    door.add(screw);
  }

  // Three correctly separated butt hinges on the LEFT edge; the handle is on the RIGHT.
  for (const fraction of [-0.34, 0, 0.34]) {
    addHinge(door, hingeX, h * fraction, 0.095, mats.stainless, mats.darkMetal, castShadow);
  }

  // Modern satin-stainless lever set on the opposite edge (not a round knob).
  const handleY = -h * 0.12;
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.018, 28), mats.stainless);
  rose.rotation.x = Math.PI / 2;
  rose.position.set(handleX, handleY, 0.098);
  door.add(rose);
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.085, 16), mats.darkMetal);
  spindle.rotation.x = Math.PI / 2;
  spindle.position.set(handleX, handleY, 0.112);
  door.add(spindle);
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.19, 16), mats.stainless);
  lever.rotation.z = Math.PI / 2;
  lever.position.set(handleX - 0.095, handleY, 0.137);
  door.add(lever);
  const leverTip = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), mats.stainless);
  leverTip.position.set(handleX - 0.19, handleY, 0.137);
  door.add(leverTip);

  // Separate euro-cylinder escutcheon and keyway beneath the lever.
  const lockRing = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.014, 24), mats.stainless);
  lockRing.rotation.x = Math.PI / 2;
  lockRing.position.set(handleX, handleY - 0.105, 0.098);
  door.add(lockRing);
  const keyCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.018, 20), mats.darkMetal);
  keyCylinder.rotation.x = Math.PI / 2;
  keyCylinder.position.set(handleX, handleY - 0.105, 0.108);
  door.add(keyCylinder);
  addBox(door, [0.004, 0.014, 0.003], [handleX, handleY - 0.105, 0.12], mats.stainless, castShadow);

  // Flush peephole: dark optical glass, machined bezel and retaining ring.
  const eyeY = h * 0.245;
  const eyeBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.012, 32), mats.stainless);
  eyeBezel.rotation.x = Math.PI / 2;
  eyeBezel.position.set(0, eyeY, 0.091);
  door.add(eyeBezel);
  const eyeGlass = new THREE.Mesh(new THREE.SphereGeometry(0.026, 20, 12), mats.glass);
  eyeGlass.scale.z = 0.30;
  eyeGlass.position.set(0, eyeY, 0.103);
  door.add(eyeGlass);

  addDoorCloser(door, leafW, leafH, mats.stainless, mats.darkMetal, castShadow);

  // Continuous threshold and discreet perimeter gasket reveal.
  addBox(door, [leafW + 0.018, 0.024, 0.11], [0, -h * 0.5 + 0.014, 0.047], mats.stainless, castShadow);
}

export function buildShanghaiPersonnelDoors(aniso: number, castShadow: boolean): THREE.Group {
  const root = new THREE.Group();
  root.name = 'Shanghai realistic steel personnel doors';
  const mats = {
    leaf: createPaintMaterial(aniso),
    frame: standard(0x303b42, 0.58, 0.66),
    trim: standard(0x64737a, 0.62, 0.48),
    stainless: standard(0x9ca6aa, 0.82, 0.31),
    darkMetal: standard(0x30383d, 0.68, 0.44),
    rubber: standard(0x151b1f, 0.05, 0.94),
    glass: standard(0x10212a, 0.72, 0.12),
  };
  for (const spec of SHANGHAI_PERSONNEL_DOORS) addPersonnelDoor(root, spec, mats, castShadow);
  return root;
}
