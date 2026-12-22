import * as THREE from 'three';
import type { GearMaterialSet } from './gearTextures';
import type { WeaponFinish, WeaponSpec } from './catalog';

export interface WeaponViewModel {
  id: string;
  group: THREE.Group;
  bolt: THREE.Object3D;
  boltRestZ: number;
  leftBolt?: THREE.Object3D;
  leftBoltRestZ?: number;
  mag: THREE.Object3D;
  magRestPos: THREE.Vector3;
  ejectionPoint: THREE.Object3D;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Sprite;
  leftMuzzleFlash?: THREE.Sprite;
  barrelSpinObj?: THREE.Object3D;
  basePos: THREE.Vector3;
  adsPos: THREE.Vector3;
  swingPivot?: THREE.Group;
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

function extrudeProfile(
  pts: Array<[number, number]>,
  thickness: number,
  bevel = 0.0022
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  g.rotateY(Math.PI / 2);
  g.translate(-thickness / 2, 0, 0);
  return g;
}

function makeCarryHandleGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.095, 0);
  s.lineTo(0.088, 0);
  s.lineTo(0.088, 0.048);
  s.lineTo(0.068, 0.061);
  s.lineTo(-0.072, 0.061);
  s.lineTo(-0.095, 0.043);
  s.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-0.062, 0.011);
  hole.lineTo(0.048, 0.011);
  hole.lineTo(0.048, 0.042);
  hole.lineTo(-0.056, 0.042);
  hole.closePath();
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  g.rotateY(Math.PI / 2);
  g.translate(-0.0125, 0, 0);
  return g;
}

function makeCurvedMagGeo(height: number, curve: number, width: number, thick: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(width, 0);
  s.quadraticCurveTo(width + curve * 0.55, -height * 0.52, width + curve, -height);
  s.lineTo(curve, -height);
  s.quadraticCurveTo(curve * 0.55, -height * 0.52, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0018,
    bevelSegments: 2,
  });
  g.rotateY(Math.PI / 2);
  g.translate(-thick / 2, 0, 0);
  return g;
}

interface FinishMaterials {
  gold: THREE.MeshStandardMaterial;
  goldDark: THREE.MeshStandardMaterial;
  blackMatte: THREE.MeshStandardMaterial;
  tan: THREE.MeshStandardMaterial;
  olive: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  silver: THREE.MeshStandardMaterial;
  sharkBlade: THREE.MeshStandardMaterial;
  gasGreen: THREE.MeshStandardMaterial;
  smokeCan: THREE.MeshStandardMaterial;
  smokeBand: THREE.MeshStandardMaterial;
  flashBody: THREE.MeshStandardMaterial;
  fragOlive: THREE.MeshStandardMaterial;
}

let cachedFinishes: FinishMaterials | null = null;
function getFinishMaterials(): FinishMaterials {
  if (cachedFinishes) return cachedFinishes;
  cachedFinishes = {
    gold: new THREE.MeshStandardMaterial({
      color: 0xf4c430,
      metalness: 0.94,
      roughness: 0.2,
      emissive: 0x3a2600,
      emissiveIntensity: 0.24,
    }),
    goldDark: new THREE.MeshStandardMaterial({
      color: 0xb8860b,
      metalness: 0.88,
      roughness: 0.34,
    }),
    blackMatte: new THREE.MeshStandardMaterial({
      color: 0x1a1e24,
      metalness: 0.62,
      roughness: 0.42,
    }),
    tan: new THREE.MeshStandardMaterial({
      color: 0xa68e68,
      metalness: 0.2,
      roughness: 0.62,
    }),
    olive: new THREE.MeshStandardMaterial({
      color: 0x4b583e,
      metalness: 0.24,
      roughness: 0.62,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xd9e0e8,
      metalness: 0.95,
      roughness: 0.16,
    }),
    silver: new THREE.MeshStandardMaterial({
      color: 0xaeb7c2,
      metalness: 0.86,
      roughness: 0.28,
    }),
    sharkBlade: new THREE.MeshStandardMaterial({
      color: 0x627c92,
      metalness: 0.72,
      roughness: 0.26,
    }),
    gasGreen: new THREE.MeshStandardMaterial({
      color: 0x6d7d2e,
      metalness: 0.28,
      roughness: 0.56,
    }),
    smokeCan: new THREE.MeshStandardMaterial({
      color: 0x5d6770,
      metalness: 0.35,
      roughness: 0.52,
    }),
    smokeBand: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      metalness: 0.1,
      roughness: 0.45,
    }),
    flashBody: new THREE.MeshStandardMaterial({
      color: 0x46525c,
      metalness: 0.62,
      roughness: 0.38,
    }),
    fragOlive: new THREE.MeshStandardMaterial({
      color: 0x3d4f32,
      metalness: 0.35,
      roughness: 0.58,
    }),
  };
  return cachedFinishes;
}

function pickPalette(finish: WeaponFinish, gear: GearMaterialSet) {
  const f = getFinishMaterials();
  switch (finish) {
    case 'gold':
      return { body: f.gold, accent: f.goldDark, furn: gear.gunPolymer, metal: f.goldDark, barrel: f.gold };
    case 'black':
      return { body: f.blackMatte, accent: gear.gunWornSteel, furn: gear.gunPolymer, metal: gear.gunWornSteel, barrel: f.blackMatte };
    case 'wood':
      return { body: gear.gunAnodized, accent: gear.gunWornSteel, furn: gear.gunWood, metal: gear.gunWornSteel, barrel: gear.gunAnodized };
    case 'tan':
      return { body: f.tan, accent: gear.gunPolymer, furn: f.tan, metal: gear.gunWornSteel, barrel: f.blackMatte };
    case 'olive':
      return { body: f.olive, accent: gear.gunPolymer, furn: f.olive, metal: gear.gunWornSteel, barrel: f.blackMatte };
    case 'chrome':
      return { body: f.chrome, accent: gear.gunWornSteel, furn: gear.gunPolymer, metal: f.silver, barrel: f.chrome };
    case 'silver':
      return { body: f.silver, accent: gear.gunWornSteel, furn: gear.gunPolymer, metal: f.chrome, barrel: f.silver };
    case 'polymer':
      return { body: gear.gunPolymer, accent: gear.gunWornSteel, furn: gear.gunPolymer, metal: gear.gunAnodized, barrel: f.blackMatte };
    case 'shark':
      return { body: f.sharkBlade, accent: f.silver, furn: gear.gunPolymer, metal: f.chrome, barrel: f.sharkBlade };
    default:
      return { body: gear.gunAnodized, accent: gear.gunWornSteel, furn: gear.gunPolymer, metal: gear.gunWornSteel, barrel: gear.gunWornSteel };
  }
}

function addTacticalSupportHand(parent: THREE.Group, gear: GearMaterialSet, x: number, y: number, z: number) {
  const hand = new THREE.Group();
  hand.position.set(x, y, z);
  addPart(hand, new THREE.BoxGeometry(0.068, 0.046, 0.092), gear.gloveLeather, -0.02, -0.024, 0, 0.14, 0.2, 0.1);
  addPart(hand, new THREE.BoxGeometry(0.026, 0.022, 0.088), gear.gunPolymer, 0.02, -0.014, 0, 0, 0, -0.2);
  for (let i = 0; i < 4; i++) {
    const fz = -0.032 + i * 0.021;
    addPart(hand, new THREE.CapsuleGeometry(0.0095, 0.032, 4, 8), gear.gloveLeather, 0.024, 0.008, fz, 0, 0, -0.35);
    addPart(hand, new THREE.CapsuleGeometry(0.0085, 0.024, 4, 8), gear.gloveLeather, 0.017, 0.03, fz, 0, 0, 0.48);
  }
  addPart(hand, new THREE.CapsuleGeometry(0.011, 0.046, 4, 8), gear.gloveLeather, -0.036, 0.024, -0.024, Math.PI * 0.4, 0.25, -0.4);
  addPart(hand, new THREE.CylinderGeometry(0.038, 0.042, 0.042, 12), gear.gunPolymer, -0.056, -0.046, 0.062, Math.PI * 0.36, 0.54, 0.18);
  addPart(hand, new THREE.CylinderGeometry(0.044, 0.056, 0.34, 12), gear.camoSleeve, -0.155, -0.135, 0.2, Math.PI * 0.34, 0.58, 0.2);
  parent.add(hand);
}

function addTriggerHand(parent: THREE.Group, gear: GearMaterialSet, x: number, y: number, z: number, mirror = false) {
  const th = new THREE.Group();
  th.position.set(x, y, z);
  const s = mirror ? -1 : 1;
  addPart(th, new THREE.BoxGeometry(0.058, 0.068, 0.076), gear.gloveLeather, 0.008 * s, -0.01, 0, -0.24, 0, 0);
  addPart(th, new THREE.CapsuleGeometry(0.009, 0.036, 4, 8), gear.gloveLeather, 0.024 * s, 0.012, -0.042, Math.PI * 0.46, 0, 0);
  addPart(th, new THREE.CylinderGeometry(0.042, 0.054, 0.28, 12), gear.camoSleeve, 0.042 * s, -0.088, 0.125, Math.PI * 0.32, -0.28 * s, -0.1 * s);
  parent.add(th);
}

function addScope(group: THREE.Group, mat: THREE.Material, gear: GearMaterialSet, y: number, z: number, long = false) {
  const len = long ? 0.29 : 0.16;
  const r = long ? 0.021 : 0.018;
  addPart(group, new THREE.BoxGeometry(0.022, 0.028, 0.022), mat, 0, y - 0.022, z - len * 0.26);
  addPart(group, new THREE.BoxGeometry(0.022, 0.028, 0.022), mat, 0, y - 0.022, z + len * 0.26);
  addPart(group, new THREE.CylinderGeometry(r, r, len, 14), mat, 0, y, z, Math.PI / 2);
  addPart(group, new THREE.CylinderGeometry(r * 1.24, r, 0.048, 14), mat, 0, y, z - len * 0.56, Math.PI / 2);
  addPart(group, new THREE.CylinderGeometry(r * 1.15, r, 0.042, 14), mat, 0, y, z + len * 0.56, Math.PI / 2);
  addPart(group, new THREE.CircleGeometry(r * 1.1, 14), gear.scopeLens, 0, y, z + len * 0.56 + 0.023);
  addPart(group, new THREE.CylinderGeometry(0.01, 0.01, 0.018, 10), gear.gunWornSteel, 0, y + r + 0.008, z);
  addPart(group, new THREE.CylinderGeometry(0.01, 0.01, 0.018, 10), gear.gunWornSteel, r + 0.008, y, z, 0, 0, Math.PI / 2);
}

/**
 * Lazy archetype-driven PBR viewmodel builder for all 91 Soldier Front weapons,
 * including brushed 24k Golden UZI, dual-wield sidearms/SMGs, spinning M134, melees & throwables.
 */
export function buildSingleWeaponViewModel(
  spec: WeaponSpec,
  flashTexture: THREE.Texture,
  gear: GearMaterialSet
): WeaponViewModel {
  const pal = pickPalette(spec.finish, gear);
  const f = getFinishMaterials();

  const makeFlash = (x: number, y: number, z: number, scale: number) => {
    const mat = new THREE.SpriteMaterial({
      map: flashTexture,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, scale);
    return sp;
  };

  const g = new THREE.Group();
  let bolt: THREE.Object3D = new THREE.Object3D();
  let leftBolt: THREE.Object3D | undefined;
  let mag: THREE.Object3D = new THREE.Object3D();
  let muzzleX = 0;
  let muzzleY = 0.022;
  let muzzleZ = -0.66;
  let flashScale = 0.36;
  const ejectionPos = new THREE.Vector3(0.032, 0.022, -0.02);
  let basePos = new THREE.Vector3(0.22, -0.205, -0.39);
  let adsPos = new THREE.Vector3(0.0, -0.118, -0.28);
  let barrelSpinObj: THREE.Object3D | undefined;
  let leftMuzzleFlash: THREE.Sprite | undefined;
  let swingPivot: THREE.Group | undefined;

  const arch = spec.archetype;

  if (arch === 'ar_m4') {
    const recGeo = extrudeProfile(
      [[-0.145, -0.018], [-0.145, 0.042], [0.115, 0.042], [0.122, 0.024], [0.105, -0.018], [0.032, -0.018], [0.02, -0.048], [-0.045, -0.048], [-0.055, -0.032], [-0.145, -0.032]],
      0.046
    );
    addPart(g, recGeo, pal.body, 0, 0, 0);
    addPart(g, new THREE.CylinderGeometry(0.023, 0.023, 0.25, 14), pal.body, 0, 0.024, -0.015, Math.PI / 2);
    bolt = new THREE.Group();
    bolt.position.set(0.023, 0.022, -0.032);
    addPart(bolt, new THREE.BoxGeometry(0.009, 0.016, 0.068), gear.brass, 0, 0, 0);
    addPart(bolt, new THREE.BoxGeometry(0.052, 0.01, 0.016), pal.metal, -0.023, 0.024, 0.13);
    g.add(bolt);
    if (spec.hasScope) {
      addScope(g, pal.accent, gear, 0.072, -0.01, false);
    } else {
      addPart(g, makeCarryHandleGeo(), pal.body, 0, 0.042, -0.02);
      addPart(g, new THREE.SphereGeometry(0.0028, 6, 6), gear.tritium, -0.008, 0.082, 0.048);
      addPart(g, new THREE.SphereGeometry(0.0028, 6, 6), gear.tritium, 0.008, 0.082, 0.048);
    }
    addPart(g, new THREE.CylinderGeometry(0.027, 0.027, 0.24, 14), pal.furn, 0, 0.018, -0.285, Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const rz = -0.19 - i * 0.034;
      addPart(g, new THREE.BoxGeometry(0.056, 0.012, 0.012), pal.metal, 0, 0.018, rz);
      addPart(g, new THREE.BoxGeometry(0.022, 0.01, 0.012), pal.metal, 0, 0.045, rz);
    }
    addPart(g, new THREE.CylinderGeometry(0.0105, 0.0125, 0.24, 12), pal.barrel, 0, 0.018, -0.52, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.015, 0.014, 0.055, 12), pal.body, 0, 0.018, -0.64, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.016, 0.068, 0.022), pal.metal, 0, 0.05, -0.45);
    addPart(g, new THREE.BoxGeometry(0.038, 0.115, 0.048), pal.furn, 0, -0.072, 0.088, -0.34);
    addPart(g, new THREE.CylinderGeometry(0.016, 0.016, 0.18, 10), pal.metal, 0, 0.018, 0.19, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.042, 0.105, 0.14), pal.furn, 0, -0.008, 0.26);
    mag = addPart(g, makeCurvedMagGeo(0.175, -0.032, 0.058, 0.028), pal.metal, 0, -0.028, -0.112);
    addTacticalSupportHand(g, gear, -0.01, -0.014, -0.295);
    addTriggerHand(g, gear, 0.01, -0.076, 0.09);
    muzzleY = 0.018;
    muzzleZ = -0.675;
    flashScale = 0.36;
  } else if (arch === 'ar_ak') {
    const akRec = extrudeProfile(
      [[-0.14, -0.024], [-0.14, 0.042], [0.11, 0.042], [0.11, -0.024], [0.02, -0.024], [0.01, -0.046], [-0.045, -0.046], [-0.14, -0.024]],
      0.044
    );
    addPart(g, akRec, pal.body, 0, 0, 0);
    addPart(g, new THREE.CylinderGeometry(0.023, 0.023, 0.24, 12, 1, false, 0, Math.PI), pal.body, 0, 0.034, -0.01, Math.PI / 2, Math.PI / 2);
    bolt = new THREE.Group();
    bolt.position.set(0.025, 0.026, -0.04);
    addPart(bolt, new THREE.BoxGeometry(0.01, 0.018, 0.078), f.silver, 0, 0, 0);
    addPart(bolt, new THREE.CylinderGeometry(0.0055, 0.0055, 0.032, 8), f.silver, 0.018, 0.002, -0.015, 0, 0, Math.PI / 2);
    g.add(bolt);
    addPart(g, new THREE.BoxGeometry(0.046, 0.046, 0.21), pal.furn, 0, 0.008, -0.25);
    addPart(g, new THREE.CylinderGeometry(0.013, 0.013, 0.2, 10), pal.furn, 0, 0.042, -0.24, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.011, 0.013, 0.3, 12), pal.barrel, 0, 0.014, -0.49, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.016, 0.015, 0.06, 12), pal.accent, 0, 0.014, -0.64, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.024, 0.046, 0.032), pal.accent, 0, 0.032, -0.4);
    addPart(g, new THREE.BoxGeometry(0.02, 0.052, 0.02), pal.accent, 0, 0.046, -0.585);
    mag = addPart(g, makeCurvedMagGeo(0.21, -0.062, 0.064, 0.028), spec.finish === 'gold' ? f.gold : pal.metal, 0, -0.025, -0.105);
    addPart(g, new THREE.BoxGeometry(0.038, 0.112, 0.048), pal.furn, 0, -0.072, 0.078, -0.32);
    addPart(g, new THREE.BoxGeometry(0.042, 0.095, 0.23), pal.furn, 0, -0.018, 0.22, -0.08);
    if (spec.hasScope) {
      addScope(g, f.blackMatte, gear, 0.082, 0.01, false);
    } else {
      addPart(g, new THREE.BoxGeometry(0.026, 0.024, 0.032), pal.accent, 0, 0.052, -0.13);
    }
    addTacticalSupportHand(g, gear, -0.01, -0.015, -0.255);
    addTriggerHand(g, gear, 0.01, -0.074, 0.082);
    muzzleY = 0.014;
    muzzleZ = -0.68;
    flashScale = 0.42;
    basePos = new THREE.Vector3(0.225, -0.212, -0.39);
  } else if (arch === 'ar_bullpup') {
    addPart(g, new THREE.BoxGeometry(0.052, 0.086, 0.44), pal.body, 0, 0.008, 0.03);
    addPart(g, new THREE.BoxGeometry(0.048, 0.062, 0.22), pal.furn, 0, 0.01, -0.24);
    addPart(g, new THREE.CylinderGeometry(0.012, 0.014, 0.26, 12), pal.barrel, 0, 0.018, -0.44, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.016, 0.015, 0.05, 10), pal.accent, 0, 0.018, -0.57, Math.PI / 2);
    bolt = addPart(g, new THREE.BoxGeometry(0.012, 0.018, 0.06), f.silver, 0.028, 0.024, 0.08);
    if (spec.hasScope) {
      addScope(g, pal.accent, gear, 0.086, -0.06, false);
    } else {
      addPart(g, new THREE.BoxGeometry(0.028, 0.044, 0.28), pal.body, 0, 0.07, -0.06);
      addPart(g, new THREE.SphereGeometry(0.0028, 6, 6), gear.tritium, 0, 0.095, 0.06);
    }
    mag = addPart(g, makeCurvedMagGeo(0.165, -0.028, 0.055, 0.028), pal.metal, 0, -0.034, 0.14);
    addPart(g, new THREE.BoxGeometry(0.036, 0.11, 0.048), pal.furn, 0, -0.072, -0.05, -0.28);
    addPart(g, new THREE.BoxGeometry(0.028, 0.095, 0.036), pal.furn, 0, -0.068, -0.21, 0.08);
    addTacticalSupportHand(g, gear, -0.012, -0.032, -0.22);
    addTriggerHand(g, gear, 0.01, -0.076, -0.04);
    muzzleY = 0.018;
    muzzleZ = -0.6;
    flashScale = 0.36;
  } else if (arch === 'ar_scar_g3') {
    addPart(g, new THREE.BoxGeometry(0.056, 0.084, 0.38), pal.body, 0, 0.012, -0.02);
    addPart(g, new THREE.BoxGeometry(0.06, 0.012, 0.36), pal.accent, 0, 0.058, -0.06);
    addPart(g, new THREE.BoxGeometry(0.048, 0.056, 0.24), pal.furn, 0, 0.008, -0.26);
    addPart(g, new THREE.CylinderGeometry(0.0125, 0.014, 0.3, 12), pal.barrel, 0, 0.018, -0.5, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.018, 0.016, 0.06, 12), pal.accent, 0, 0.018, -0.65, Math.PI / 2);
    bolt = addPart(g, new THREE.BoxGeometry(0.028, 0.014, 0.045), f.silver, 0.032, 0.026, -0.14);
    mag = addPart(g, new THREE.BoxGeometry(0.03, 0.165, 0.066), pal.metal, 0, -0.095, -0.11, 0.08);
    addPart(g, new THREE.BoxGeometry(0.042, 0.11, 0.05), pal.furn, 0, -0.072, 0.08, -0.32);
    addPart(g, new THREE.BoxGeometry(0.048, 0.096, 0.24), pal.furn, 0, 0.002, 0.27);
    if (spec.hasScope) {
      addScope(g, f.blackMatte, gear, 0.094, -0.02, false);
    } else {
      addPart(g, new THREE.BoxGeometry(0.026, 0.026, 0.03), pal.metal, 0, 0.072, 0.09);
      addPart(g, new THREE.BoxGeometry(0.018, 0.046, 0.022), pal.metal, 0, 0.068, -0.38);
    }
    addTacticalSupportHand(g, gear, -0.01, -0.018, -0.26);
    addTriggerHand(g, gear, 0.01, -0.076, 0.085);
    muzzleY = 0.018;
    muzzleZ = -0.685;
    flashScale = 0.4;
  } else if (arch === 'smg_uzi') {
    addPart(g, new THREE.BoxGeometry(0.054, 0.078, 0.29), pal.body, 0, 0.012, -0.03);
    addPart(g, new THREE.BoxGeometry(0.042, 0.014, 0.26), pal.accent, 0, 0.052, -0.02);
    bolt = new THREE.Group();
    bolt.position.set(0, 0.064, -0.02);
    addPart(bolt, new THREE.BoxGeometry(0.028, 0.022, 0.036), pal.metal, 0, 0, 0);
    g.add(bolt);
    addPart(g, new THREE.CylinderGeometry(0.021, 0.023, 0.042, 12), pal.accent, 0, 0.022, -0.19, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.012, 0.013, 0.17, 12), pal.barrel, 0, 0.022, -0.28, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.034, 0.028, 0.022), pal.accent, 0, 0.064, -0.145);
    addPart(g, new THREE.BoxGeometry(0.034, 0.028, 0.026), pal.accent, 0, 0.064, 0.092);
    addPart(g, new THREE.BoxGeometry(0.044, 0.125, 0.062), pal.furn, 0, -0.075, -0.005, -0.12);
    mag = addPart(g, new THREE.BoxGeometry(0.032, 0.21, 0.044), spec.finish === 'gold' ? f.gold : pal.metal, 0, -0.155, 0.004, -0.12);
    addPart(g, new THREE.BoxGeometry(0.048, 0.038, 0.135), pal.furn, 0, -0.03, -0.115);
    addPart(g, new THREE.BoxGeometry(0.036, 0.018, 0.16), pal.metal, 0, -0.032, 0.09);
    if (spec.finish === 'gold') {
      addPart(g, new THREE.BoxGeometry(0.058, 0.022, 0.18), f.goldDark, 0, 0.014, -0.04);
      addPart(g, new THREE.SphereGeometry(0.0032, 6, 6), gear.tritium, -0.01, 0.076, 0.092);
      addPart(g, new THREE.SphereGeometry(0.0032, 6, 6), gear.tritium, 0.01, 0.076, 0.092);
    }
    addTacticalSupportHand(g, gear, -0.016, -0.042, -0.135);
    addTriggerHand(g, gear, 0.01, -0.076, 0.01);
    muzzleY = 0.022;
    muzzleZ = -0.375;
    flashScale = 0.34;
    basePos = new THREE.Vector3(0.205, -0.195, -0.36);
    adsPos = new THREE.Vector3(0.0, -0.115, -0.27);
  } else if (arch === 'smg_mp5') {
    addPart(g, new THREE.CylinderGeometry(0.024, 0.024, 0.3, 14), pal.body, 0, 0.022, -0.03, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.044, 0.044, 0.24), pal.body, 0, -0.002, -0.02);
    bolt = addPart(g, new THREE.CylinderGeometry(0.006, 0.006, 0.032, 8), f.silver, -0.028, 0.036, -0.19, 0, 0, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.046, 0.046, 0.19), pal.furn, 0, 0.002, -0.22);
    const barrelLen = spec.suppressed ? 0.28 : 0.15;
    const barrelR = spec.suppressed ? 0.02 : 0.012;
    addPart(g, new THREE.CylinderGeometry(barrelR, barrelR, barrelLen, 12), f.blackMatte, 0, 0.018, -0.32 - (spec.suppressed ? 0.06 : 0), Math.PI / 2);
    addPart(g, new THREE.TorusGeometry(0.018, 0.004, 6, 12), pal.accent, 0, 0.052, -0.29);
    mag = addPart(g, makeCurvedMagGeo(0.185, -0.045, 0.046, 0.025), pal.metal, 0, -0.024, -0.125);
    addPart(g, new THREE.BoxGeometry(0.038, 0.11, 0.046), pal.furn, 0, -0.072, 0.075, -0.28);
    addPart(g, new THREE.BoxGeometry(0.038, 0.072, 0.16), pal.furn, 0, -0.002, 0.21);
    addTacticalSupportHand(g, gear, -0.01, -0.022, -0.225);
    addTriggerHand(g, gear, 0.01, -0.076, 0.08);
    muzzleY = 0.018;
    muzzleZ = spec.suppressed ? -0.525 : -0.415;
    flashScale = spec.suppressed ? 0.14 : 0.3;
    basePos = new THREE.Vector3(0.21, -0.2, -0.37);
  } else if (arch === 'smg_p90') {
    addPart(g, new THREE.BoxGeometry(0.062, 0.118, 0.44), pal.body, 0, 0.0, 0.02);
    mag = addPart(g, new THREE.BoxGeometry(0.054, 0.028, 0.28), gear.scopeLens, 0, 0.068, -0.07);
    addPart(g, new THREE.BoxGeometry(0.034, 0.052, 0.08), pal.accent, 0, 0.095, -0.14);
    bolt = addPart(g, new THREE.BoxGeometry(0.014, 0.014, 0.036), f.silver, 0.036, 0.028, -0.12);
    addPart(g, new THREE.CylinderGeometry(0.013, 0.013, 0.12, 12), f.blackMatte, 0, 0.018, -0.25, Math.PI / 2);
    addTacticalSupportHand(g, gear, -0.012, -0.042, -0.15);
    addTriggerHand(g, gear, 0.01, -0.068, -0.02);
    muzzleY = 0.018;
    muzzleZ = -0.33;
    flashScale = 0.28;
    basePos = new THREE.Vector3(0.205, -0.2, -0.36);
  } else if (arch === 'smg_kriss') {
    addPart(g, new THREE.BoxGeometry(0.056, 0.075, 0.34), pal.body, 0, 0.022, -0.05);
    addPart(g, new THREE.BoxGeometry(0.052, 0.135, 0.115), pal.furn, 0, -0.058, -0.125, 0.24);
    mag = addPart(g, new THREE.BoxGeometry(0.03, 0.17, 0.046), pal.metal, 0, -0.145, -0.16, 0.28);
    bolt = addPart(g, new THREE.BoxGeometry(0.018, 0.016, 0.042), f.silver, -0.032, 0.028, -0.08);
    addPart(g, new THREE.CylinderGeometry(0.014, 0.014, 0.16, 12), f.blackMatte, 0, 0.016, -0.28, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.042, 0.09, 0.19), pal.furn, 0, 0.008, 0.2);
    addPart(g, new THREE.BoxGeometry(0.038, 0.11, 0.046), pal.furn, 0, -0.072, 0.06, -0.26);
    addTacticalSupportHand(g, gear, -0.012, -0.068, -0.16);
    addTriggerHand(g, gear, 0.01, -0.076, 0.065);
    muzzleY = 0.016;
    muzzleZ = -0.38;
    flashScale = 0.32;
    basePos = new THREE.Vector3(0.21, -0.2, -0.36);
  } else if (arch === 'smg_thompson') {
    addPart(g, new THREE.BoxGeometry(0.052, 0.056, 0.32), gear.gunAnodized, 0, 0.018, -0.02);
    bolt = addPart(g, new THREE.CylinderGeometry(0.007, 0.007, 0.038, 8), f.silver, 0, 0.052, 0.0, 0, 0, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.012, 0.014, 0.24, 12), gear.gunAnodized, 0, 0.022, -0.28, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.046, 0.042, 0.18), gear.gunWood, 0, -0.012, -0.24);
    addPart(g, new THREE.BoxGeometry(0.046, 0.096, 0.24), gear.gunWood, 0, -0.022, 0.24, -0.14);
    addPart(g, new THREE.BoxGeometry(0.038, 0.11, 0.048), gear.gunWood, 0, -0.074, 0.08, -0.3);
    mag = addPart(g, new THREE.BoxGeometry(0.032, 0.2, 0.052), gear.gunAnodized, 0, -0.105, -0.115);
    addTacticalSupportHand(g, gear, -0.01, -0.034, -0.23);
    addTriggerHand(g, gear, 0.01, -0.078, 0.085);
    muzzleY = 0.022;
    muzzleZ = -0.42;
    flashScale = 0.36;
  } else if (arch === 'smg_dual' || arch === 'pistol_dual') {
    const isSmg = arch === 'smg_dual';
    const buildSide = (side: -1 | 1) => {
      const gun = new THREE.Group();
      gun.position.set(side * 0.21, -0.02, 0);
      addPart(gun, new THREE.BoxGeometry(0.04, isSmg ? 0.068 : 0.042, isSmg ? 0.24 : 0.19), pal.body, 0, 0.018, -0.03);
      const b = addPart(gun, new THREE.BoxGeometry(0.044, isSmg ? 0.034 : 0.028, isSmg ? 0.16 : 0.15), pal.accent, 0, 0.034, -0.03);
      if (spec.suppressed) {
        addPart(gun, new THREE.CylinderGeometry(0.016, 0.016, 0.16, 10), f.blackMatte, 0, 0.028, -0.2, Math.PI / 2);
      } else {
        addPart(gun, new THREE.CylinderGeometry(0.01, 0.01, 0.08, 10), pal.barrel, 0, 0.028, -0.17, Math.PI / 2);
      }
      addPart(gun, new THREE.BoxGeometry(0.036, 0.11, 0.048), pal.furn, 0, -0.056, 0.04, -0.22);
      if (isSmg) addPart(gun, new THREE.BoxGeometry(0.028, 0.17, 0.038), pal.metal, 0, -0.145, 0.06, -0.22);
      addTriggerHand(gun, gear, 0.005 * side, -0.058, 0.048, side === -1);
      g.add(gun);
      return b;
    };
    leftBolt = buildSide(-1);
    bolt = buildSide(1);
    mag = new THREE.Object3D();
    muzzleX = 0.21;
    muzzleY = 0.008;
    muzzleZ = spec.suppressed ? -0.3 : -0.23;
    leftMuzzleFlash = makeFlash(-0.21, 0.008, muzzleZ, 0.24);
    g.add(leftMuzzleFlash);
    flashScale = 0.24;
    basePos = new THREE.Vector3(0, -0.185, -0.36);
    adsPos = new THREE.Vector3(0, -0.15, -0.33);
  } else if (arch === 'sniper_bolt' || arch === 'sniper_semi' || arch === 'sniper_barrett') {
    const isHeavy = arch === 'sniper_barrett';
    const isBolt = arch === 'sniper_bolt';
    const lenScale = isHeavy ? 1.18 : 1.0;
    addPart(g, new THREE.BoxGeometry(0.056, 0.072, 0.36 * lenScale), pal.body, 0, 0.012, -0.02);
    addPart(g, new THREE.BoxGeometry(0.048, 0.048, 0.3), pal.furn, 0, -0.004, -0.27);
    addPart(g, new THREE.CylinderGeometry(isHeavy ? 0.019 : 0.013, isHeavy ? 0.022 : 0.016, 0.56 * lenScale, 14), pal.barrel, 0, 0.02, -0.58 * lenScale, Math.PI / 2);
    if (isHeavy) {
      addPart(g, new THREE.BoxGeometry(0.068, 0.036, 0.11), pal.accent, 0, 0.02, -0.88 * lenScale);
      addPart(g, new THREE.BoxGeometry(0.036, 0.048, 0.06), pal.metal, 0, -0.042, -0.44);
    } else if (spec.suppressed) {
      addPart(g, new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12), f.blackMatte, 0, 0.02, -0.82, Math.PI / 2);
    } else {
      addPart(g, new THREE.CylinderGeometry(0.018, 0.016, 0.075, 12), pal.accent, 0, 0.02, -0.84, Math.PI / 2);
    }
    bolt = new THREE.Group();
    bolt.position.set(0.032, 0.024, 0.02);
    addPart(bolt, new THREE.BoxGeometry(0.012, 0.018, 0.08), f.silver, 0, 0, 0);
    if (isBolt || isHeavy) {
      addPart(bolt, new THREE.CylinderGeometry(0.005, 0.005, 0.048, 8), f.silver, 0.022, -0.008, 0.01, 0, 0, Math.PI / 2.2);
      addPart(bolt, new THREE.SphereGeometry(0.011, 8, 8), f.blackMatte, 0.045, -0.012, 0.01);
    }
    g.add(bolt);
    addScope(g, f.blackMatte, gear, 0.092, -0.03, true);
    mag = addPart(g, new THREE.BoxGeometry(0.034, isHeavy ? 0.13 : 0.105, isHeavy ? 0.095 : 0.068), pal.metal, 0, -0.072, -0.105);
    addPart(g, new THREE.BoxGeometry(0.042, 0.112, 0.05), pal.furn, 0, -0.072, 0.085, -0.32);
    addPart(g, new THREE.BoxGeometry(0.048, 0.105, 0.28), pal.furn, 0, -0.004, 0.27);
    addTacticalSupportHand(g, gear, -0.012, -0.024, -0.27);
    addTriggerHand(g, gear, 0.01, -0.076, 0.09);
    muzzleY = 0.02;
    muzzleZ = isHeavy ? -1.06 : -0.9;
    flashScale = isHeavy ? 0.65 : 0.5;
    basePos = new THREE.Vector3(0.225, -0.215, -0.38);
    adsPos = new THREE.Vector3(0.0, -0.092, -0.22);
  } else if (arch === 'shotgun_pump' || arch === 'shotgun_auto' || arch === 'shotgun_double') {
    const isDouble = arch === 'shotgun_double';
    const isAuto = arch === 'shotgun_auto';
    addPart(g, new THREE.BoxGeometry(isDouble ? 0.072 : 0.056, 0.074, isDouble ? 0.22 : 0.34), pal.body, 0, 0.012, -0.01);
    if (isDouble) {
      addPart(g, new THREE.CylinderGeometry(0.017, 0.019, 0.44, 12), pal.barrel, -0.019, 0.026, -0.32, Math.PI / 2);
      addPart(g, new THREE.CylinderGeometry(0.017, 0.019, 0.44, 12), pal.barrel, 0.019, 0.026, -0.32, Math.PI / 2);
      addPart(g, new THREE.BoxGeometry(0.064, 0.036, 0.22), pal.furn, 0, -0.008, -0.22);
      mag = new THREE.Object3D();
    } else {
      addPart(g, new THREE.CylinderGeometry(0.017, 0.019, 0.5, 12), pal.barrel, 0, 0.028, -0.38, Math.PI / 2);
      addPart(g, new THREE.CylinderGeometry(0.015, 0.015, 0.42, 10), pal.accent, 0, -0.006, -0.33, Math.PI / 2);
      addPart(g, new THREE.BoxGeometry(0.056, 0.048, 0.165), pal.furn, 0, -0.012, -0.28);
      bolt = addPart(g, new THREE.BoxGeometry(0.014, 0.022, 0.068), f.silver, 0.03, 0.024, -0.02);
      mag = isAuto && spec.magSize >= 15
        ? addPart(g, new THREE.CylinderGeometry(0.088, 0.088, 0.064, 18), f.blackMatte, 0, -0.105, -0.11, Math.PI / 2)
        : new THREE.Object3D();
    }
    addPart(g, new THREE.BoxGeometry(0.044, 0.095, 0.25), pal.furn, 0, -0.022, 0.22, -0.16);
    addPart(g, new THREE.BoxGeometry(0.042, 0.11, 0.048), pal.furn, 0, -0.072, 0.085, -0.3);
    addTacticalSupportHand(g, gear, -0.01, -0.032, -0.27);
    addTriggerHand(g, gear, 0.01, -0.076, 0.09);
    muzzleY = 0.026;
    muzzleZ = isDouble ? -0.56 : -0.65;
    flashScale = 0.58;
    basePos = new THREE.Vector3(0.22, -0.21, -0.38);
  } else if (arch === 'mg_gatling') {
    addPart(g, new THREE.CylinderGeometry(0.086, 0.088, 0.24, 14), f.blackMatte, 0, 0.0, 0.02, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.068, 0.088, 0.048), gear.gunWornSteel, 0, 0.108, -0.01);
    const cluster = new THREE.Group();
    cluster.position.set(0, 0.0, -0.36);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      addPart(cluster, new THREE.CylinderGeometry(0.013, 0.013, 0.56, 8), gear.gunWornSteel, Math.cos(ang) * 0.044, Math.sin(ang) * 0.044, 0, Math.PI / 2);
    }
    addPart(cluster, new THREE.CylinderGeometry(0.064, 0.064, 0.028, 12), f.blackMatte, 0, 0, -0.18, Math.PI / 2);
    addPart(cluster, new THREE.CylinderGeometry(0.064, 0.064, 0.028, 12), f.blackMatte, 0, 0, 0.14, Math.PI / 2);
    g.add(cluster);
    barrelSpinObj = cluster;
    mag = addPart(g, new THREE.BoxGeometry(0.11, 0.14, 0.16), f.olive, -0.125, -0.095, 0.02);
    addTacticalSupportHand(g, gear, -0.03, 0.085, -0.02);
    addTriggerHand(g, gear, 0.012, -0.06, 0.16);
    muzzleY = 0;
    muzzleZ = -0.68;
    flashScale = 0.62;
    basePos = new THREE.Vector3(0.24, -0.24, -0.4);
    adsPos = new THREE.Vector3(0.18, -0.21, -0.36);
  } else if (arch === 'mg_dp28' || arch === 'mg_belt') {
    const isPan = arch === 'mg_dp28';
    addPart(g, new THREE.BoxGeometry(0.068, 0.088, 0.36), pal.body, 0, 0.016, -0.02);
    addPart(g, new THREE.CylinderGeometry(0.014, 0.016, 0.44, 12), pal.barrel, 0, 0.024, -0.42, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(0.062, 0.056, 0.22), pal.accent, 0, 0.018, -0.26);
    bolt = addPart(g, new THREE.BoxGeometry(0.022, 0.018, 0.05), f.silver, 0.042, 0.026, -0.04);
    mag = isPan
      ? addPart(g, new THREE.CylinderGeometry(0.115, 0.115, 0.032, 18), f.blackMatte, 0, 0.082, -0.08)
      : addPart(g, new THREE.BoxGeometry(0.095, 0.145, 0.11), f.olive, 0, -0.105, -0.095);
    if (spec.hasScope) addScope(g, f.blackMatte, gear, 0.098, -0.01, false);
    addPart(g, new THREE.BoxGeometry(0.046, 0.1, 0.25), pal.furn, 0, -0.008, 0.26);
    addPart(g, new THREE.BoxGeometry(0.042, 0.11, 0.05), pal.furn, 0, -0.072, 0.085, -0.32);
    addTacticalSupportHand(g, gear, -0.014, -0.028, -0.25);
    addTriggerHand(g, gear, 0.01, -0.076, 0.09);
    muzzleY = 0.024;
    muzzleZ = -0.66;
    flashScale = 0.48;
    basePos = new THREE.Vector3(0.23, -0.22, -0.39);
  } else if (arch === 'pistol_auto' || arch === 'pistol_revolver' || arch === 'pistol_luger') {
    const isRev = arch === 'pistol_revolver';
    const isLuger = arch === 'pistol_luger';
    addPart(g, new THREE.BoxGeometry(0.038, 0.04, 0.175), pal.body, 0, 0.01, -0.025);
    if (isRev) {
      mag = addPart(g, new THREE.CylinderGeometry(0.028, 0.028, 0.056, 12), pal.body, 0, 0.028, -0.015, Math.PI / 2);
      addPart(g, new THREE.CylinderGeometry(0.013, 0.014, 0.2, 12), pal.barrel, 0, 0.038, -0.14, Math.PI / 2);
      addPart(g, new THREE.BoxGeometry(0.016, 0.02, 0.19), pal.accent, 0, 0.052, -0.14);
      bolt = addPart(g, new THREE.BoxGeometry(0.012, 0.024, 0.022), pal.metal, 0, 0.048, 0.062);
    } else if (isLuger) {
      addPart(g, new THREE.CylinderGeometry(0.01, 0.013, 0.18, 12), pal.barrel, 0, 0.032, -0.13, Math.PI / 2);
      bolt = addPart(g, new THREE.BoxGeometry(0.048, 0.022, 0.036), pal.metal, 0, 0.044, 0.022);
      mag = new THREE.Object3D();
    } else {
      bolt = addPart(g, new THREE.BoxGeometry(0.041, 0.032, 0.19), pal.body, 0, 0.036, -0.038);
      addPart(bolt, new THREE.SphereGeometry(0.0028, 6, 6), gear.tritium, -0.009, 0.02, 0.088);
      addPart(bolt, new THREE.SphereGeometry(0.0028, 6, 6), gear.tritium, 0.009, 0.02, 0.088);
      if (spec.suppressed) {
        addPart(g, new THREE.CylinderGeometry(0.018, 0.018, 0.18, 12), f.blackMatte, 0, 0.034, -0.22, Math.PI / 2);
      } else {
        addPart(g, new THREE.CylinderGeometry(0.0095, 0.0095, 0.06, 10), pal.barrel, 0, 0.034, -0.14, Math.PI / 2);
      }
      mag = addPart(g, new THREE.BoxGeometry(0.028, 0.11, 0.042), pal.metal, 0, -0.06, 0.042, -0.22);
    }
    addPart(g, new THREE.BoxGeometry(0.036, 0.125, 0.052), pal.furn, 0, -0.065, 0.042, -0.26);
    addTriggerHand(g, gear, 0.006, -0.068, 0.05);
    muzzleY = 0.034;
    muzzleZ = spec.suppressed ? -0.32 : isRev ? -0.25 : -0.185;
    flashScale = spec.suppressed ? 0.14 : isRev ? 0.42 : 0.25;
    basePos = new THREE.Vector3(0.185, -0.175, -0.34);
    adsPos = new THREE.Vector3(0.0, -0.09, -0.26);
  } else if (arch.startsWith('melee_')) {
    swingPivot = new THREE.Group();
    g.add(swingPivot);
    if (arch === 'melee_katana') {
      addPart(swingPivot, new THREE.CylinderGeometry(0.017, 0.017, 0.22, 10), f.blackMatte, 0, -0.06, 0.02, 0.25);
      addPart(swingPivot, new THREE.CylinderGeometry(0.046, 0.046, 0.012, 14), f.goldDark, 0, 0.045, -0.01, 0.25);
      const bladeGeo = extrudeProfile([[0, 0], [0.028, 0.02], [0.042, 0.56], [0.012, 0.66], [0, 0.58]], 0.008, 0.001);
      addPart(swingPivot, bladeGeo, f.chrome, 0, 0.04, -0.02, -0.32, 0, 0);
    } else if (arch === 'melee_hatchet') {
      addPart(swingPivot, new THREE.BoxGeometry(0.024, 0.36, 0.042), gear.gunWood, 0, 0.04, 0, -0.18);
      const headGeo = extrudeProfile([[-0.03, 0.02], [0.06, 0.06], [0.14, 0.09], [0.14, -0.06], [0.06, -0.03], [-0.03, -0.02]], 0.018, 0.002);
      addPart(swingPivot, headGeo, gear.gunWornSteel, 0, 0.17, -0.04, 0, Math.PI / 2, 0);
    } else if (arch === 'melee_machete') {
      addPart(swingPivot, new THREE.BoxGeometry(0.026, 0.14, 0.036), gear.gunPolymer, 0, -0.04, 0, -0.2);
      const mGeo = extrudeProfile([[-0.015, 0], [0.036, 0], [0.056, 0.34], [0.022, 0.42], [-0.018, 0.38]], 0.009, 0.001);
      addPart(swingPivot, mGeo, f.blackMatte, 0, 0.02, -0.02, -0.28, 0, 0);
    } else if (arch === 'melee_shark') {
      addPart(swingPivot, new THREE.CylinderGeometry(0.016, 0.018, 0.13, 10), gear.gunPolymer, 0, -0.04, 0, -0.28);
      const sGeo = extrudeProfile([[-0.015, 0], [0.032, 0], [0.046, 0.14], [0.018, 0.28], [-0.016, 0.18], [-0.028, 0.12], [-0.015, 0.06]], 0.01, 0.001);
      addPart(swingPivot, sGeo, f.sharkBlade, 0, 0.02, -0.02, -0.45, 0, 0);
    } else {
      addPart(swingPivot, new THREE.CylinderGeometry(0.017, 0.017, 0.13, 10), gear.gunPolymer, 0, -0.035, 0, -0.3);
      addPart(swingPivot, new THREE.BoxGeometry(0.052, 0.012, 0.028), gear.gunWornSteel, 0, 0.025, -0.018, -0.3);
      const kGeo = extrudeProfile([[-0.012, 0], [0.024, 0], [0.028, 0.18], [0.004, 0.26], [-0.012, 0.19]], 0.008, 0.001);
      addPart(swingPivot, kGeo, gear.gunWornSteel, 0, 0.025, -0.02, -0.36, 0, 0);
    }
    addTriggerHand(swingPivot, gear, 0.008, -0.045, 0.01);
    basePos = new THREE.Vector3(0.22, -0.19, -0.36);
    adsPos = basePos.clone();
    flashScale = 0.001;
  } else {
    swingPivot = new THREE.Group();
    g.add(swingPivot);
    if (arch === 'nade_frag') {
      addPart(swingPivot, new THREE.SphereGeometry(0.052, 14, 12), f.fragOlive, 0, 0, 0);
      addPart(swingPivot, new THREE.CylinderGeometry(0.018, 0.02, 0.045, 10), gear.gunWornSteel, 0, 0.056, 0);
      addPart(swingPivot, new THREE.BoxGeometry(0.012, 0.088, 0.024), gear.gunWornSteel, 0.036, 0.022, 0, 0, 0, 0.32);
    } else if (arch === 'nade_pineapple') {
      addPart(swingPivot, new THREE.SphereGeometry(0.05, 10, 8), f.fragOlive, 0, 0, 0);
      for (const ry of [-0.022, 0, 0.022]) {
        addPart(swingPivot, new THREE.TorusGeometry(0.049, 0.006, 6, 10), f.blackMatte, 0, ry, 0, Math.PI / 2);
      }
      addPart(swingPivot, new THREE.CylinderGeometry(0.018, 0.02, 0.048, 10), gear.gunWornSteel, 0, 0.058, 0);
    } else if (arch === 'nade_gas') {
      addPart(swingPivot, new THREE.CylinderGeometry(0.042, 0.042, 0.145, 14), f.gasGreen, 0, 0, 0);
      addPart(swingPivot, new THREE.CylinderGeometry(0.044, 0.044, 0.022, 14), f.gold, 0, 0.022, 0);
      addPart(swingPivot, new THREE.CylinderGeometry(0.018, 0.022, 0.034, 10), gear.gunWornSteel, 0, 0.088, 0);
    } else if (arch === 'nade_smoke') {
      addPart(swingPivot, new THREE.CylinderGeometry(0.042, 0.042, 0.145, 14), f.smokeCan, 0, 0, 0);
      addPart(swingPivot, new THREE.CylinderGeometry(0.044, 0.044, 0.022, 14), f.smokeBand, 0, 0.022, 0);
      addPart(swingPivot, new THREE.CylinderGeometry(0.018, 0.022, 0.034, 10), gear.gunWornSteel, 0, 0.088, 0);
    } else {
      addPart(swingPivot, new THREE.CylinderGeometry(0.038, 0.038, 0.138, 12), f.flashBody, 0, 0, 0);
      addPart(swingPivot, new THREE.CylinderGeometry(0.041, 0.041, 0.014, 12), f.silver, 0, 0.032, 0);
      addPart(swingPivot, new THREE.CylinderGeometry(0.041, 0.041, 0.014, 12), f.silver, 0, -0.032, 0);
      addPart(swingPivot, new THREE.CylinderGeometry(0.018, 0.02, 0.034, 10), gear.gunWornSteel, 0, 0.084, 0);
    }
    addPart(swingPivot, new THREE.TorusGeometry(0.018, 0.003, 6, 12), f.silver, -0.026, 0.068, 0.02);
    addTriggerHand(swingPivot, gear, 0.024, -0.032, 0.012);
    basePos = new THREE.Vector3(0.21, -0.19, -0.34);
    adsPos = basePos.clone();
    flashScale = 0.001;
  }

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(muzzleX, muzzleY, muzzleZ);
  g.add(muzzlePoint);

  const ejectionPoint = new THREE.Object3D();
  ejectionPoint.position.copy(ejectionPos);
  g.add(ejectionPoint);

  const muzzleFlash = makeFlash(muzzleX, muzzleY, muzzleZ, flashScale);
  g.add(muzzleFlash);

  // Raise hip-fire resting height into the crisp lower-right frame of the 58° weapon camera
  if (spec.category === 'melee') {
    basePos.set(0.20, -0.115, -0.36);
    adsPos.copy(basePos);
  } else if (spec.throwKind) {
    basePos.set(0.19, -0.105, -0.34);
    adsPos.copy(basePos);
  } else if (spec.dualWield) {
    basePos.y += 0.068;
  } else {
    basePos.y += 0.065;
  }

  return {
    id: spec.id,
    group: g,
    bolt,
    boltRestZ: bolt.position.z,
    leftBolt,
    leftBoltRestZ: leftBolt?.position.z,
    mag,
    magRestPos: mag.position.clone(),
    ejectionPoint,
    muzzlePoint,
    muzzleFlash,
    leftMuzzleFlash,
    barrelSpinObj,
    basePos,
    adsPos,
    swingPivot,
  };
}
