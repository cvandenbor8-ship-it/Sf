import * as THREE from 'three';

/**
 * Shanghai personnel-door replacement.
 * World-space openings are intentionally unchanged; only the door asset is rebuilt.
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
    const isDoor = [a, b, c].every((v) =>
      uv.getX(v) >= DOOR_U_MIN && uv.getX(v) <= DOOR_U_MAX &&
      uv.getY(v) >= DOOR_V_MIN && uv.getY(v) <= DOOR_V_MAX
    );
    if (!isDoor) kept.push(a, b, c);
  }
  const geometry = source.clone();
  geometry.setIndex(kept);
  geometry.computeBoundingSphere();
  return geometry;
}

function mat(color: number, metalness: number, roughness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 0.72 });
}

function paint(aniso: number): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d');
  if (!ctx) return mat(0x526a76, 0.5, 0.58);

  const base = ctx.createLinearGradient(0, 0, 160, 2048);
  base.addColorStop(0, '#5b7079');
  base.addColorStop(0.18, '#536a75');
  base.addColorStop(0.56, '#4d6571');
  base.addColorStop(1, '#425965');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1024, 2048);

  // Fine, subtle enamel stipple and restrained age marks.
  let seed = 420731;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 26000; i++) {
    const alpha = 0.008 + random() * 0.025;
    ctx.fillStyle = random() > 0.5
      ? `rgba(225,232,232,${alpha})`
      : `rgba(9,20,27,${alpha})`;
    ctx.fillRect(random() * 1024, random() * 2048, 1 + random() * 1.5, 1 + random() * 2.5);
  }
  for (let i = 0; i < 24; i++) {
    const x = random() * 1024;
    const length = 90 + random() * 500;
    const streak = ctx.createLinearGradient(x, 0, x + 2, length);
    streak.addColorStop(0, 'rgba(20,30,36,0.10)');
    streak.addColorStop(1, 'rgba(20,30,36,0)');
    ctx.fillStyle = streak;
    ctx.fillRect(x, 0, 1 + random() * 2, length);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(16, aniso);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshStandardMaterial({
    map: texture, metalness: 0.38, roughness: 0.64, envMapIntensity: 0.58,
  });
}

function box(
  parent: THREE.Group,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
  shadow: boolean,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(
  parent: THREE.Group,
  radius: number,
  length: number,
  position: [number, number, number],
  material: THREE.Material,
  axis: 'x' | 'y' | 'z' = 'y',
  segments = 20,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, segments), material);
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addPressedLeaf(parent: THREE.Group, width: number, height: number, depth: number, enamel: THREE.Material, trim: THREE.Material, shadow: boolean): void {
  // A single thick, bevel-edged steel skin with a real recessed centre panel.
  const outer = new THREE.Shape();
  outer.moveTo(-width / 2, -height / 2);
  outer.lineTo(width / 2, -height / 2);
  outer.lineTo(width / 2, height / 2);
  outer.lineTo(-width / 2, height / 2);
  outer.closePath();

  const inset = new THREE.Path();
  const px = width * 0.105, py = height * 0.105;
  inset.moveTo(-width / 2 + px, -height / 2 + py);
  inset.lineTo(-width / 2 + px, height / 2 - py);
  inset.lineTo(width / 2 - px, height / 2 - py);
  inset.lineTo(width / 2 - px, -height / 2 + py);
  inset.closePath();
  outer.holes.push(inset);

  const skin = new THREE.ExtrudeGeometry(outer, {
    depth, bevelEnabled: true, bevelSegments: 3, steps: 1,
    bevelSize: 0.009, bevelThickness: 0.008, curveSegments: 2,
  });
  skin.computeVertexNormals();
  const shell = new THREE.Mesh(skin, enamel);
  shell.position.z = 0.035;
  shell.castShadow = shadow;
  shell.receiveShadow = true;
  parent.add(shell);

  // Recessed inner field sits behind the rolled perimeter, not on top as trim strips.
  box(parent, [width - px * 2 - 0.018, height - py * 2 - 0.018, 0.018],
    [0, 0, 0.047], enamel, shadow);

  // A shallow pressed inner bead catches light around the recessed field.
  const innerW = width - px * 2 - 0.055;
  const innerH = height - py * 2 - 0.055;
  const bead = 0.012;
  box(parent, [innerW, bead, 0.012], [0, innerH / 2, 0.064], trim, shadow);
  box(parent, [innerW, bead, 0.012], [0, -innerH / 2, 0.064], trim, shadow);
  box(parent, [bead, innerH, 0.012], [-innerW / 2, 0, 0.064], trim, shadow);
  box(parent, [bead, innerH, 0.012], [innerW / 2, 0, 0.064], trim, shadow);
}

function addHingePair(parent: THREE.Group, x: number, y: number, shadow: boolean, steel: THREE.Material, dark: THREE.Material): void {
  // Barrel is centred on the door/frame seam; each leaf is mounted flush to its own face.
  for (const face of [-1, 1]) {
    const surfaceZ = face > 0 ? 0.108 : 0.035;
    box(parent, [0.105, 0.17, 0.012], [x - 0.045, y, surfaceZ + face * 0.007], steel, shadow);
    box(parent, [0.105, 0.17, 0.012], [x + 0.045, y, surfaceZ + face * 0.007], steel, shadow);
    for (const dx of [-0.075, 0.075]) {
      cylinder(parent, 0.0065, 0.008, [x + dx, y, surfaceZ + face * 0.015], dark, 'z', 10);
    }
  }
  cylinder(parent, 0.014, 0.205, [x, y, 0.0715], dark, 'y', 20);
  for (const offset of [-0.064, 0, 0.064]) {
    cylinder(parent, 0.021, 0.052, [x, y + offset, 0.0715], steel, 'y', 20);
  }
}

function addLeverSet(parent: THREE.Group, x: number, y: number, face: number, steel: THREE.Material, dark: THREE.Material, shadow: boolean): void {
  // Opposed, through-bolted lever furniture. Every part is referenced to the actual skin face.
  const skinZ = face > 0 ? 0.107 : 0.035;
  const outward = (distance: number) => skinZ + face * distance;
  cylinder(parent, 0.052, 0.018, [x, y, outward(0.012)], steel, 'z', 28);
  cylinder(parent, 0.014, 0.078, [x, y, outward(0.045)], dark, 'z', 18);
  cylinder(parent, 0.013, 0.205, [x + 0.088, y, outward(0.069)], steel, 'x', 18);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 10), steel);
  tip.position.set(x + 0.19, y, outward(0.069));
  tip.castShadow = shadow;
  parent.add(tip);

  // Euro-profile cylinder and keyway beneath the lever.
  cylinder(parent, 0.031, 0.016, [x, y - 0.105, outward(0.012)], steel, 'z', 24);
  cylinder(parent, 0.017, 0.018, [x, y - 0.105, outward(0.027)], dark, 'z', 20);
  box(parent, [0.004, 0.015, 0.003], [x, y - 0.105, outward(0.037)], steel, shadow);
}

function addCloser(parent: THREE.Group, width: number, height: number, face: number, steel: THREE.Material, dark: THREE.Material, shadow: boolean): void {
  // Proper compact surface closer, mounted above the leaf with a two-piece articulated arm.
  const bx = -width * 0.16;
  const by = height * 0.5 - 0.105;
  box(parent, [0.27, 0.058, 0.064], [bx, by, face * 0.108], dark, shadow);
  cylinder(parent, 0.027, 0.02, [bx + 0.14, by, face * 0.108], steel, 'x', 20);
  const a = new THREE.Vector3(bx - 0.04, by + 0.03, face * 0.15);
  const b = new THREE.Vector3(width * 0.12, height * 0.5 - 0.018, face * 0.15);
  const c = new THREE.Vector3(width * 0.28, height * 0.5 - 0.018, face * 0.15);
  const link = (start: THREE.Vector3, end: THREE.Vector3, radius: number) => {
    const delta = new THREE.Vector3().subVectors(end, start);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 14), steel);
    rod.position.copy(start).add(end).multiplyScalar(0.5);
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    rod.castShadow = shadow;
    parent.add(rod);
  };
  link(a, b, 0.011);
  link(b, c, 0.009);
  for (const p of [a, b, c]) {
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10), dark);
    joint.position.copy(p);
    parent.add(joint);
  }
}

function addDoor(root: THREE.Group, spec: PersonnelDoorSpec, materials: {
  enamel: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  stainless: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
}, shadow: boolean): void {
  const door = new THREE.Group();
  door.name = `Shanghai personnel door ${spec.id}`;
  door.position.set(spec.x, spec.y, spec.z + 0.012);
  door.rotation.y = spec.rotY;
  root.add(door);

  const w = spec.width, h = spec.height;
  const frame = 0.075;
  const leafW = w - frame * 2.1;
  const leafH = h - frame * 2.0;
  const face = 1;

  // Deep, dark opening reveal and a separate welded steel frame.
  box(door, [w, h, 0.045], [0, 0, -0.035], materials.rubber, shadow);
  box(door, [frame, h, 0.12], [-w / 2 + frame / 2, 0, 0.018], materials.frame, shadow);
  box(door, [frame, h, 0.12], [w / 2 - frame / 2, 0, 0.018], materials.frame, shadow);
  box(door, [w, frame, 0.12], [0, h / 2 - frame / 2, 0.018], materials.frame, shadow);
  box(door, [w, frame * 0.9, 0.12], [0, -h / 2 + frame * 0.45, 0.018], materials.frame, shadow);

  // The actual leaf is now a formed, bevel-edged pressed-steel panel, not a flat box.
  addPressedLeaf(door, leafW, leafH, 0.064, materials.enamel, materials.trim, shadow);

  // Folded steel edge returns and a separate brushed kick plate.
  box(door, [0.024, leafH - 0.03, 0.025], [-leafW / 2 + 0.012, 0, 0.067], materials.frame, shadow);
  box(door, [0.024, leafH - 0.03, 0.025], [leafW / 2 - 0.012, 0, 0.067], materials.frame, shadow);
  const kickH = Math.min(0.19, leafH * 0.095);
  box(door, [leafW * 0.84, kickH, 0.014], [0, -leafH / 2 + kickH * 0.58, 0.116], materials.stainless, shadow);
  for (const x of [-leafW * 0.36, leafW * 0.36]) {
    for (const side of [-1, 1]) cylinder(door, 0.006, 0.006, [x, -leafH / 2 + kickH * 0.58, 0.116 + side * 0.009], materials.dark, 'z', 10);
  }

  // Correct physical layout, viewed from the front: hinges RIGHT, lever/lock LEFT.
  // Hardware is modelled on BOTH faces so the visible side is never accidentally blank
  // when a particular map wall faces the opposite direction.
  const hingeX = leafW / 2 - 0.018;
  for (const fraction of [-0.36, 0, 0.36]) {
    addHingePair(door, hingeX, h * fraction, shadow, materials.stainless, materials.dark);
  }
  const handleX = -leafW / 2 + 0.17;
  const handleY = -h * 0.12;
  addLeverSet(door, handleX, handleY, 1, materials.stainless, materials.dark, shadow);
  addLeverSet(door, handleX, handleY, -1, materials.stainless, materials.dark, shadow);

  // Small, flush optical peephole with a machined rim on both sides.
  const eyeY = h * 0.245;
  for (const side of [-1, 1]) {
    cylinder(door, 0.039, 0.014, [0, eyeY, side > 0 ? 0.116 : 0.026], materials.stainless, 'z', 32);
    cylinder(door, 0.025, 0.016, [0, eyeY, side > 0 ? 0.132 : 0.010], materials.glass, 'z', 24);
  }

  // A closer on the exterior face only; the arm is linked to the frame-side pivot.
  addCloser(door, leafW, leafH, face, materials.stainless, materials.dark, shadow);

  // Continuous threshold and small sill nosing.
  box(door, [leafW + 0.035, 0.026, 0.13], [0, -h / 2 + 0.012, 0.025], materials.stainless, shadow);
}

export function buildShanghaiPersonnelDoors(aniso: number, castShadow: boolean): THREE.Group {
  const root = new THREE.Group();
  root.name = 'Shanghai fully rebuilt pressed-steel personnel doors';
  const materials = {
    enamel: paint(aniso),
    frame: mat(0x303d44, 0.58, 0.68),
    trim: mat(0x6a7b82, 0.62, 0.5),
    stainless: mat(0x9ca6aa, 0.84, 0.3),
    dark: mat(0x273238, 0.72, 0.42),
    rubber: mat(0x10171b, 0.03, 0.95),
    glass: mat(0x0d2028, 0.78, 0.14),
  };
  for (const spec of SHANGHAI_PERSONNEL_DOORS) addDoor(root, spec, materials, castShadow);
  return root;
}
