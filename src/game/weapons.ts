import * as THREE from 'three';
import type { GearMaterialSet } from './gearTextures';
import type { WeaponId } from './types';

export interface WeaponViewModel {
  id: WeaponId;
  group: THREE.Group;
  bolt: THREE.Object3D;
  boltRestZ: number;
  mag: THREE.Object3D;
  magRestPos: THREE.Vector3;
  ejectionPoint: THREE.Object3D;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Sprite;
  basePos: THREE.Vector3;
  adsPos: THREE.Vector3;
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
  bevel = 0.0025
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
    bevelThickness: 0.003,
    bevelSize: 0.0025,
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
    bevelThickness: 0.0025,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  g.rotateY(Math.PI / 2);
  g.translate(-thick / 2, 0, 0);
  return g;
}

/**
 * Sculpted C-clamp gloved tactical left hand + ribbed carbon knuckle guards + camo forearm cuff.
 */
function addTacticalSupportHand(
  parent: THREE.Group,
  gear: GearMaterialSet,
  x: number,
  y: number,
  z: number
) {
  const hand = new THREE.Group();
  hand.position.set(x, y, z);

  // Tapered palm wrapping underneath rail
  addPart(hand, new THREE.BoxGeometry(0.068, 0.046, 0.092), gear.gloveLeather, -0.02, -0.024, 0, 0.14, 0.2, 0.1);
  // Knuckle armor bar
  addPart(hand, new THREE.BoxGeometry(0.026, 0.022, 0.088), gear.gunPolymer, 0.02, -0.014, 0, 0, 0, -0.2);

  // 4 curled articulated fingers gripping the right side rail
  for (let i = 0; i < 4; i++) {
    const fz = -0.032 + i * 0.021;
    addPart(hand, new THREE.CapsuleGeometry(0.0095, 0.032, 4, 8), gear.gloveLeather, 0.024, 0.008, fz, 0, 0, -0.35);
    addPart(hand, new THREE.CapsuleGeometry(0.0085, 0.024, 4, 8), gear.gloveLeather, 0.017, 0.03, fz, 0, 0, 0.48);
  }
  // Thumb braced forward along the left rail
  addPart(hand, new THREE.CapsuleGeometry(0.011, 0.046, 4, 8), gear.gloveLeather, -0.036, 0.024, -0.024, Math.PI * 0.4, 0.25, -0.4);

  // Wrist strap & tactical watch dial
  addPart(hand, new THREE.CylinderGeometry(0.038, 0.042, 0.042, 14), gear.gunPolymer, -0.056, -0.046, 0.062, Math.PI * 0.36, 0.54, 0.18);
  addPart(hand, new THREE.CylinderGeometry(0.014, 0.014, 0.01, 12), gear.gunWornSteel, -0.072, -0.012, 0.062, 0, 0, Math.PI * 0.38);

  // Tapered camo forearm sleeve extending naturally from bottom-left
  addPart(hand, new THREE.CylinderGeometry(0.044, 0.056, 0.36, 14), gear.camoSleeve, -0.155, -0.135, 0.2, Math.PI * 0.34, 0.58, 0.2);

  parent.add(hand);
}

function addTriggerHand(parent: THREE.Group, gear: GearMaterialSet, x: number, y: number, z: number) {
  const th = new THREE.Group();
  th.position.set(x, y, z);
  addPart(th, new THREE.BoxGeometry(0.058, 0.068, 0.076), gear.gloveLeather, 0.008, -0.01, 0, -0.24, 0, 0);
  // Trigger finger curved toward trigger
  addPart(th, new THREE.CapsuleGeometry(0.009, 0.036, 4, 8), gear.gloveLeather, 0.024, 0.012, -0.042, Math.PI * 0.46, 0, 0);
  // Right forearm cuff
  addPart(th, new THREE.CylinderGeometry(0.042, 0.054, 0.28, 12), gear.camoSleeve, 0.042, -0.088, 0.125, Math.PI * 0.32, -0.28, -0.1);
  parent.add(th);
}

/**
 * Builds ultra-detailed contoured PBR first-person weapon viewmodels with live
 * animated bolts/slides, removable magazines, brass ejection ports, and true ADS alignment.
 */
export function buildWeaponViewModels(flashTexture: THREE.Texture, gear: GearMaterialSet): Record<WeaponId, WeaponViewModel> {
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

  // =========================================================================
  // 1. M4A1 CARBINE (Contoured forged receiver, hollow carry handle, quad rail)
  // =========================================================================
  const m4 = new THREE.Group();
  // Sculpted upper/lower receiver silhouette (ExtrudeGeometry with flare & trigger guard)
  const m4RecGeo = extrudeProfile(
    [
      [-0.145, -0.018],
      [-0.145, 0.042],
      [0.115, 0.042],
      [0.122, 0.024],
      [0.105, -0.018],
      [0.032, -0.018],
      [0.02, -0.048],
      [-0.045, -0.048],
      [-0.055, -0.032],
      [-0.145, -0.032],
    ],
    0.046,
    0.003
  );
  addPart(m4, m4RecGeo, gear.gunAnodized, 0, 0, 0);
  // Rounded cylindrical upper receiver shoulder
  addPart(m4, new THREE.CylinderGeometry(0.023, 0.023, 0.25, 16), gear.gunAnodized, 0, 0.024, -0.015, Math.PI / 2);
  // Forward assist plunger & shell deflector
  addPart(m4, new THREE.CylinderGeometry(0.0085, 0.0095, 0.038, 10), gear.gunWornSteel, 0.03, 0.02, 0.055, Math.PI / 2, 0, -0.35);
  addPart(m4, new THREE.BoxGeometry(0.016, 0.024, 0.026), gear.gunWornSteel, 0.028, 0.022, 0.018);

  // Animated reciprocating brass bolt carrier visible inside ejection port
  const m4Bolt = new THREE.Group();
  m4Bolt.position.set(0.023, 0.022, -0.032);
  addPart(m4Bolt, new THREE.BoxGeometry(0.009, 0.016, 0.068), gear.brass, 0, 0, 0);
  addPart(m4Bolt, new THREE.BoxGeometry(0.052, 0.01, 0.016), gear.gunWornSteel, -0.023, 0.024, 0.13); // charging handle T-latch
  m4.add(m4Bolt);

  // Arched hollow M4A1 Carry Handle + elevation drum + tritium night-sight dots
  addPart(m4, makeCarryHandleGeo(), gear.gunAnodized, 0, 0.042, -0.02);
  addPart(m4, new THREE.CylinderGeometry(0.011, 0.011, 0.02, 12), gear.gunWornSteel, 0.018, 0.072, 0.052, 0, 0, Math.PI / 2);
  addPart(m4, new THREE.SphereGeometry(0.0028, 8, 8), gear.tritium, -0.008, 0.082, 0.048);
  addPart(m4, new THREE.SphereGeometry(0.0028, 8, 8), gear.tritium, 0.008, 0.082, 0.048);

  // Delta slip ring & KAC ventilated Picatinny quad-rail handguard
  addPart(m4, new THREE.CylinderGeometry(0.027, 0.03, 0.026, 18), gear.gunWornSteel, 0, 0.018, -0.155, Math.PI / 2);
  addPart(m4, new THREE.CylinderGeometry(0.026, 0.026, 0.245, 16), gear.gunAnodized, 0, 0.018, -0.29, Math.PI / 2);
  for (let i = 0; i < 11; i++) {
    const rz = -0.185 - i * 0.021;
    addPart(m4, new THREE.BoxGeometry(0.024, 0.012, 0.01), gear.gunWornSteel, 0, 0.046, rz);
    addPart(m4, new THREE.BoxGeometry(0.024, 0.012, 0.01), gear.gunWornSteel, 0, -0.01, rz);
    addPart(m4, new THREE.BoxGeometry(0.012, 0.024, 0.01), gear.gunWornSteel, -0.03, 0.018, rz);
    addPart(m4, new THREE.BoxGeometry(0.012, 0.024, 0.01), gear.gunWornSteel, 0.03, 0.018, rz);
  }
  // Free-float barrel, bayonet lug, A2 front sight tower & birdcage flash hider
  addPart(m4, new THREE.CylinderGeometry(0.0105, 0.0125, 0.25, 16), gear.gunWornSteel, 0, 0.018, -0.525, Math.PI / 2);
  addPart(m4, new THREE.CylinderGeometry(0.015, 0.014, 0.06, 14), gear.gunAnodized, 0, 0.018, -0.65, Math.PI / 2);
  const fspGeo = extrudeProfile(
    [
      [-0.012, 0],
      [0.014, 0],
      [0.008, 0.078],
      [-0.008, 0.078],
    ],
    0.018,
    0.002
  );
  addPart(m4, fspGeo, gear.gunAnodized, 0, 0.02, -0.465);
  addPart(m4, new THREE.CylinderGeometry(0.0022, 0.0022, 0.016, 8), gear.tritium, 0, 0.088, -0.465);

  // Removable curved ribbed STANAG magazine
  const m4Mag = new THREE.Group();
  m4Mag.position.set(0, -0.032, -0.062);
  addPart(m4Mag, makeCurvedMagGeo(0.155, -0.04, 0.062, 0.026), gear.gunWornSteel, 0, 0, 0);
  addPart(m4Mag, new THREE.BoxGeometry(0.029, 0.01, 0.066), gear.gunAnodized, 0, -0.156, -0.032, 0.22); // baseplate
  m4.add(m4Mag);

  // Contoured A2 pistol grip & adjustable SOPMOD crane stock
  const gripGeo = extrudeProfile(
    [
      [0.05, 0],
      [0.095, 0],
      [0.125, -0.105],
      [0.075, -0.11],
      [0.052, -0.04],
    ],
    0.031,
    0.003
  );
  addPart(m4, gripGeo, gear.gunPolymer, 0, -0.016, 0.005);
  addPart(m4, new THREE.CylinderGeometry(0.019, 0.019, 0.2, 14), gear.gunWornSteel, 0, 0.018, 0.21, Math.PI / 2);
  const stockGeo = extrudeProfile(
    [
      [0.17, -0.01],
      [0.32, 0.032],
      [0.32, -0.088],
      [0.24, -0.082],
      [0.17, -0.03],
    ],
    0.042,
    0.004
  );
  addPart(m4, stockGeo, gear.gunPolymer, 0, 0.01, 0);

  // Sculpted gloved hands
  addTacticalSupportHand(m4, gear, 0, -0.006, -0.295);
  addTriggerHand(m4, gear, 0.002, -0.058, 0.088);

  const m4Eject = new THREE.Object3D();
  m4Eject.position.set(0.038, 0.024, -0.032);
  m4.add(m4Eject);
  const m4Muzzle = new THREE.Object3D();
  m4Muzzle.position.set(0, 0.018, -0.69);
  m4.add(m4Muzzle);
  const m4Flash = makeFlash(0, 0.018, -0.73, 0.36);
  m4.add(m4Flash);

  // =========================================================================
  // 2. AK-74 (Stamped receiver, laminated Russian wood, bakelite banana mag)
  // =========================================================================
  const ak = new THREE.Group();
  const akRecGeo = extrudeProfile(
    [
      [-0.185, -0.026],
      [-0.185, 0.038],
      [0.105, 0.038],
      [0.105, -0.026],
    ],
    0.044,
    0.0025
  );
  addPart(ak, akRecGeo, gear.gunAnodized, 0, 0, 0);
  // Ribbed top dust cover
  addPart(ak, new THREE.CylinderGeometry(0.022, 0.022, 0.255, 14), gear.gunWornSteel, 0, 0.036, -0.022, Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    addPart(ak, new THREE.BoxGeometry(0.048, 0.007, 0.011), gear.gunAnodized, 0, 0.05, 0.04 - i * 0.046);
  }
  // Animated AK bolt carrier + hooked charging handle
  const akBolt = new THREE.Group();
  akBolt.position.set(0.026, 0.02, -0.06);
  addPart(akBolt, new THREE.BoxGeometry(0.012, 0.018, 0.088), gear.gunChrome, 0, 0, 0);
  addPart(akBolt, new THREE.CylinderGeometry(0.007, 0.0085, 0.034, 8), gear.gunChrome, 0.02, 0.002, -0.02, 0, 0, Math.PI / 2);
  ak.add(akBolt);

  // Rear tangent sight leaf
  addPart(ak, new THREE.BoxGeometry(0.028, 0.024, 0.054), gear.gunWornSteel, 0, 0.054, -0.175);
  // Laminated wood upper & lower handguards
  addPart(ak, new THREE.BoxGeometry(0.048, 0.04, 0.21), gear.gunWood, 0, -0.008, -0.295);
  addPart(ak, new THREE.CylinderGeometry(0.019, 0.019, 0.165, 14), gear.gunWood, 0, 0.038, -0.29, Math.PI / 2);
  // Gas tube + cleaning rod + long heavy barrel + iconic muzzle brake
  addPart(ak, new THREE.CylinderGeometry(0.0105, 0.0105, 0.22, 12), gear.gunWornSteel, 0, 0.038, -0.35, Math.PI / 2);
  addPart(ak, new THREE.CylinderGeometry(0.004, 0.004, 0.36, 8), gear.gunWornSteel, 0, -0.012, -0.46, Math.PI / 2);
  addPart(ak, new THREE.CylinderGeometry(0.011, 0.0125, 0.35, 14), gear.gunWornSteel, 0, 0.012, -0.54, Math.PI / 2);
  addPart(ak, new THREE.CylinderGeometry(0.016, 0.015, 0.072, 12), gear.gunAnodized, 0, 0.012, -0.71, Math.PI / 2);
  addPart(ak, new THREE.BoxGeometry(0.024, 0.054, 0.022), gear.gunAnodized, 0, 0.048, -0.625);
  addPart(ak, new THREE.SphereGeometry(0.0026, 8, 8), gear.tritium, 0, 0.068, -0.625);

  // Removable bakelite banana magazine
  const akMag = new THREE.Group();
  akMag.position.set(0, -0.028, -0.115);
  addPart(akMag, makeCurvedMagGeo(0.205, -0.092, 0.062, 0.027), gear.gunBakelite, 0, 0, 0);
  ak.add(akMag);

  // Sculpted wood grip & classic angled AK buttstock
  addPart(ak, gripGeo, gear.gunWood, 0, -0.018, 0.01);
  const akStockGeo = extrudeProfile(
    [
      [0.105, 0.034],
      [0.345, -0.006],
      [0.345, -0.112],
      [0.105, -0.022],
    ],
    0.038,
    0.004
  );
  addPart(ak, akStockGeo, gear.gunWood, 0, 0, 0);

  addTacticalSupportHand(ak, gear, 0, -0.012, -0.3);
  addTriggerHand(ak, gear, 0.002, -0.06, 0.092);

  const akEject = new THREE.Object3D();
  akEject.position.set(0.04, 0.02, -0.06);
  ak.add(akEject);
  const akMuzzle = new THREE.Object3D();
  akMuzzle.position.set(0, 0.012, -0.75);
  ak.add(akMuzzle);
  const akFlash = makeFlash(0, 0.012, -0.79, 0.44);
  ak.add(akFlash);

  // =========================================================================
  // 3. PSG-1 SNIPER RIFLE (Hensoldt scope w/ turrets, fluted heavy barrel)
  // =========================================================================
  const psg = new THREE.Group();
  const psgRecGeo = extrudeProfile(
    [
      [-0.2, -0.028],
      [-0.2, 0.042],
      [0.14, 0.042],
      [0.14, -0.028],
    ],
    0.048,
    0.003
  );
  addPart(psg, psgRecGeo, gear.gunAnodized, 0, 0, 0);
  const psgBolt = new THREE.Group();
  psgBolt.position.set(0.026, 0.022, -0.06);
  addPart(psgBolt, new THREE.BoxGeometry(0.01, 0.016, 0.072), gear.gunWornSteel, 0, 0, 0);
  psg.add(psgBolt);

  // Long fluted heavy match barrel & wide handguard
  addPart(psg, new THREE.CylinderGeometry(0.014, 0.0175, 0.6, 18), gear.gunWornSteel, 0, 0.012, -0.51, Math.PI / 2);
  addPart(psg, new THREE.BoxGeometry(0.052, 0.054, 0.3), gear.gunPolymer, 0, 0.004, -0.35);

  // Iconic Hensoldt telescopic optic + mount rings + turrets + coated blue lens
  addPart(psg, new THREE.BoxGeometry(0.026, 0.036, 0.032), gear.gunWornSteel, 0, 0.058, -0.115);
  addPart(psg, new THREE.BoxGeometry(0.026, 0.036, 0.032), gear.gunWornSteel, 0, 0.058, 0.025);
  addPart(psg, new THREE.CylinderGeometry(0.026, 0.026, 0.29, 22), gear.gunAnodized, 0, 0.092, -0.04, Math.PI / 2);
  addPart(psg, new THREE.CylinderGeometry(0.035, 0.028, 0.092, 22), gear.gunAnodized, 0, 0.092, -0.205, Math.PI / 2);
  addPart(psg, new THREE.CylinderGeometry(0.03, 0.03, 0.068, 22), gear.gunWornSteel, 0, 0.092, 0.105, Math.PI / 2);
  addPart(psg, new THREE.CylinderGeometry(0.011, 0.011, 0.03, 12), gear.gunWornSteel, 0, 0.125, -0.04);
  addPart(psg, new THREE.CylinderGeometry(0.011, 0.011, 0.03, 12), gear.gunWornSteel, 0.033, 0.092, -0.04, 0, 0, Math.PI / 2);
  addPart(psg, new THREE.CircleGeometry(0.026, 20), gear.scopeLens, 0, 0.092, 0.14);

  const psgMag = new THREE.Group();
  psgMag.position.set(0, -0.03, -0.115);
  addPart(psgMag, new THREE.BoxGeometry(0.03, 0.092, 0.064), gear.gunWornSteel, 0, -0.044, 0);
  psg.add(psgMag);

  // Target palm-shelf grip & cheek-riser sniper stock
  addPart(psg, gripGeo, gear.gunPolymer, 0, -0.018, 0.025);
  addPart(psg, new THREE.BoxGeometry(0.048, 0.012, 0.072), gear.gunWood, 0, -0.12, 0.112); // wooden palm shelf!
  addPart(psg, stockGeo, gear.gunPolymer, 0, 0.008, 0);

  addTacticalSupportHand(psg, gear, 0, -0.014, -0.34);
  addTriggerHand(psg, gear, 0.002, -0.06, 0.102);

  const psgEject = new THREE.Object3D();
  psgEject.position.set(0.042, 0.022, -0.06);
  psg.add(psgEject);
  const psgMuzzle = new THREE.Object3D();
  psgMuzzle.position.set(0, 0.012, -0.82);
  psg.add(psgMuzzle);
  const psgFlash = makeFlash(0, 0.012, -0.86, 0.54);
  psg.add(psgFlash);

  // =========================================================================
  // 4. BERETTA M92F SIDEARM (Reciprocating slide + open-top chrome barrel)
  // =========================================================================
  const m9 = new THREE.Group();
  addPart(m9, new THREE.BoxGeometry(0.03, 0.026, 0.195), gear.gunAnodized, 0, -0.002, -0.04);
  const m9Bolt = new THREE.Group();
  m9Bolt.position.set(0, 0.026, -0.055);
  addPart(m9Bolt, new THREE.BoxGeometry(0.036, 0.038, 0.225), gear.gunWornSteel, 0, 0, 0);
  addPart(m9Bolt, new THREE.SphereGeometry(0.0024, 8, 8), gear.tritium, -0.009, 0.024, 0.098);
  addPart(m9Bolt, new THREE.SphereGeometry(0.0024, 8, 8), gear.tritium, 0.009, 0.024, 0.098);
  m9.add(m9Bolt);

  addPart(m9, new THREE.CylinderGeometry(0.009, 0.009, 0.065, 14), gear.gunChrome, 0, 0.028, -0.185, Math.PI / 2);
  addPart(m9, new THREE.SphereGeometry(0.0026, 8, 8), gear.tritium, 0, 0.052, -0.16);
  addPart(m9, new THREE.BoxGeometry(0.032, 0.115, 0.048), gear.gunPolymer, 0, -0.068, 0.032, -0.2);

  const m9Mag = new THREE.Group();
  m9Mag.position.set(0, -0.072, 0.035);
  addPart(m9Mag, new THREE.BoxGeometry(0.024, 0.105, 0.038), gear.gunAnodized, 0, 0, 0, -0.2);
  m9.add(m9Mag);

  addTriggerHand(m9, gear, 0.004, -0.056, 0.042);
  addPart(m9, new THREE.BoxGeometry(0.058, 0.056, 0.082), gear.gloveLeather, -0.018, -0.068, 0.02, -0.1, 0.22, 0);
  addPart(m9, new THREE.CylinderGeometry(0.036, 0.046, 0.26, 12), gear.camoSleeve, -0.072, -0.132, 0.14, Math.PI * 0.42, 0.34);

  const m9Eject = new THREE.Object3D();
  m9Eject.position.set(0.03, 0.03, -0.04);
  m9.add(m9Eject);
  const m9Muzzle = new THREE.Object3D();
  m9Muzzle.position.set(0, 0.028, -0.225);
  m9.add(m9Muzzle);
  const m9Flash = makeFlash(0, 0.028, -0.265, 0.26);
  m9.add(m9Flash);

  return {
    m4a1: {
      id: 'm4a1',
      group: m4,
      bolt: m4Bolt,
      boltRestZ: -0.032,
      mag: m4Mag,
      magRestPos: m4Mag.position.clone(),
      ejectionPoint: m4Eject,
      muzzlePoint: m4Muzzle,
      muzzleFlash: m4Flash,
      basePos: new THREE.Vector3(0.21, -0.2, -0.35),
      adsPos: new THREE.Vector3(0.0, -0.095, -0.3),
    },
    ak74: {
      id: 'ak74',
      group: ak,
      bolt: akBolt,
      boltRestZ: -0.06,
      mag: akMag,
      magRestPos: akMag.position.clone(),
      ejectionPoint: akEject,
      muzzlePoint: akMuzzle,
      muzzleFlash: akFlash,
      basePos: new THREE.Vector3(0.21, -0.21, -0.37),
      adsPos: new THREE.Vector3(0.0, -0.078, -0.32),
    },
    psg1: {
      id: 'psg1',
      group: psg,
      bolt: psgBolt,
      boltRestZ: -0.06,
      mag: psgMag,
      magRestPos: psgMag.position.clone(),
      ejectionPoint: psgEject,
      muzzlePoint: psgMuzzle,
      muzzleFlash: psgFlash,
      basePos: new THREE.Vector3(0.23, -0.22, -0.34),
      adsPos: new THREE.Vector3(0.0, -0.105, -0.22),
    },
    m92f: {
      id: 'm92f',
      group: m9,
      bolt: m9Bolt,
      boltRestZ: -0.055,
      mag: m9Mag,
      magRestPos: m9Mag.position.clone(),
      ejectionPoint: m9Eject,
      muzzlePoint: m9Muzzle,
      muzzleFlash: m9Flash,
      basePos: new THREE.Vector3(0.2, -0.19, -0.42),
      adsPos: new THREE.Vector3(0.0, -0.062, -0.38),
    },
  };
}
