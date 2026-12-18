import * as THREE from 'three';
import type { GearMaterialSet } from './gearTextures';
import type { Team } from './types';

export interface SoldierRig {
  root: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  gunArm: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Sprite;
  hitMaterials: THREE.MeshStandardMaterial[];
  deathProgress: number; // 0 = alive upright, 1 = collapsed on ground
}

let cachedShadowTex: THREE.CanvasTexture | null = null;
function getSoftShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  cachedShadowTex = new THREE.CanvasTexture(c);
  cachedShadowTex.needsUpdate = true;
  return cachedShadowTex;
}

/**
 * Tactical operator rig modeled directly from the user's reference silhouette:
 * - Slate urban blue-grey camo (Alpha) / arid wolf-tan camo (Bravo)
 * - Matte olive-sage (Alpha) / coyote-brown (Bravo) FAST helmet w/ center spine, ARC rails, side light & ear-pro
 * - Thick gasketed ballistic goggles over dark half-face balaclava
 * - Contoured MOLLE plate carrier w/ arched padded shoulder straps, 3 mag pouches, centered GP pouch & flank pouches
 * - Heavy cobra-buckle duty belt w/ hip dump pouches
 * - Cargo pants w/ outer thigh pockets, drop-leg holster + twin thigh straps, molded knee pads & tall laced lug-sole boots
 */
export function buildSoldierRig(team: Team, flashTexture: THREE.Texture, gear: GearMaterialSet): SoldierRig {
  const root = new THREE.Group();
  const camoMat = (team === 'alpha' ? gear.alphaCamo : gear.bravoCamo).clone();
  const vestMat = (team === 'alpha' ? gear.vestAlpha : gear.vestBravo).clone();
  const helmetMat = (team === 'alpha' ? gear.helmetAlpha : gear.helmetBravo).clone();
  const visorMat = team === 'alpha' ? gear.visorAlpha : gear.visorBravo;
  const magTopMat = new THREE.MeshStandardMaterial({
    color: team === 'alpha' ? 0x3b4d5c : 0x453b31,
    roughness: 0.52,
    metalness: 0.35,
  });

  const hitMaterials = [camoMat, vestMat, helmetMat];

  // Subtle translucent ally chevron (minimal so operator silhouettes stay realistic)
  if (team === 'alpha') {
    const marker = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.14, 4),
      new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.72 })
    );
    marker.rotation.x = Math.PI;
    marker.position.y = 2.12;
    root.add(marker);
  }

  // =========================================================================
  // LOWER BODY — Pelvis, Cobra-buckle Duty Belt & 2-Segment Cargo Legs
  // =========================================================================
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.175, 0.21, 16), camoMat);
  pelvis.scale.set(1.12, 1.0, 0.76);
  pelvis.position.set(0, 0.91, 0);
  pelvis.castShadow = true;
  root.add(pelvis);

  // Heavy tactical duty belt + front cobra buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.198, 0.068, 18), gear.strapMat);
  belt.scale.set(1.12, 1.0, 0.79);
  belt.position.set(0, 0.985, 0);
  root.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.056, 0.036), gear.gunAnodized);
  buckle.position.set(0, 0.985, -0.155);
  root.add(buckle);

  // Rounded bulky hip dump/utility pouches (exact reference hip silhouette)
  for (const side of [-1, 1]) {
    const hipPouch = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.135, 0.145), vestMat);
    hipPouch.position.set(side * 0.205, 0.94, 0.01);
    hipPouch.rotation.z = side * -0.08;
    hipPouch.castShadow = true;
    root.add(hipPouch);
    const hipFlap = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.048, 0.148), helmetMat);
    hipFlap.position.set(side * 0.208, 0.988, 0.01);
    root.add(hipFlap);
  }
  // Small front-left belt pouch
  const frontBeltPouch = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.115, 0.072), vestMat);
  frontBeltPouch.position.set(0.11, 0.94, -0.14);
  root.add(frontBeltPouch);

  const buildArticulatedLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.118, 0.875, 0);

    // Sculpted baggy tactical cargo thigh
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.28, 8, 14), camoMat);
    thigh.scale.set(1.04, 1.0, 1.08);
    thigh.position.set(0, -0.205, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    // Outer thigh cargo flap pocket
    if (side === -1) {
      const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.165, 0.135), camoMat);
      cargoPocket.position.set(-0.088, -0.21, 0.01);
      hip.add(cargoPocket);
      const cargoFlap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.036, 0.14), helmetMat);
      cargoFlap.position.set(-0.09, -0.138, 0.01);
      hip.add(cargoFlap);
    } else {
      // Right-thigh drop-leg pistol holster + TWO wrapped horizontal retention straps!
      for (const sy of [-0.145, -0.24]) {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.014, 6, 16), gear.strapMat);
        strap.rotation.x = Math.PI / 2;
        strap.scale.set(1.04, 1.08, 1.0);
        strap.position.set(0, sy, 0);
        hip.add(strap);
      }
      const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.048), gear.strapMat);
      hanger.position.set(0.098, -0.075, 0.01);
      hip.add(hanger);
      const holster = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.17, 0.105), gear.kneePadMat);
      holster.position.set(0.112, -0.195, 0.005);
      hip.add(holster);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.065, 0.06), gear.gunAnodized);
      grip.position.set(0.112, -0.1, 0.02);
      grip.rotation.x = -0.35;
      hip.add(grip);
    }

    // Knee pivot
    const knee = new THREE.Group();
    knee.position.set(0, -0.425, 0);
    hip.add(knee);

    // Hard-shell molded charcoal knee pad (outer collar + smooth domed shell)
    const padRim = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.026, 12), gear.strapMat);
    padRim.rotation.x = Math.PI / 2;
    padRim.scale.set(0.92, 1.0, 1.15);
    padRim.position.set(0, 0.012, -0.076);
    knee.add(padRim);
    const padShell = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), gear.kneePadMat);
    padShell.scale.set(0.88, 1.08, 0.56);
    padShell.position.set(0, 0.012, -0.082);
    knee.add(padShell);
    // Knee pad retention strap wrapping behind leg
    const kneeStrap = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 6, 14), gear.strapMat);
    kneeStrap.rotation.x = Math.PI / 2;
    kneeStrap.position.set(0, 0.012, 0);
    knee.add(kneeStrap);

    // Bloused cargo pant lower leg tucked into boot shaft
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.076, 0.22, 8, 14), camoMat);
    shin.position.set(0, -0.155, 0.005);
    shin.castShadow = true;
    knee.add(shin);

    // Lower calf pocket on left leg
    if (side === -1) {
      const calfP = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.078), camoMat);
      calfP.position.set(-0.072, -0.175, 0);
      knee.add(calfP);
    }

    // Tall 8-inch matte slate-grey laced combat boot
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.064, 0.2, 14), gear.bootLeather);
    bootShaft.position.set(0, -0.305, 0);
    bootShaft.castShadow = true;
    knee.add(bootShaft);
    // Front lace panel
    const laceStrip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.15, 0.02), gear.strapMat);
    laceStrip.position.set(0, -0.31, -0.058);
    knee.add(laceStrip);
    // Rounded toe box + chunky lugged rubber outsole
    const footUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.13, 8, 12), gear.bootLeather);
    footUpper.rotation.x = Math.PI / 2;
    footUpper.scale.set(1.06, 1.0, 0.78);
    footUpper.position.set(0, -0.398, -0.062);
    footUpper.castShadow = true;
    knee.add(footUpper);
    const outsole = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.032, 0.255), gear.kneePadMat);
    outsole.position.set(0, -0.428, -0.062);
    knee.add(outsole);

    root.add(hip);
    return { hip, knee };
  };

  const leftLeg = buildArticulatedLeg(-1);
  const rightLeg = buildArticulatedLeg(1);

  // =========================================================================
  // UPPER BODY — Combat Shirt, Contoured Plate Carrier, Pouches & Straps
  // =========================================================================
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.99, 0);
  root.add(upperBody);

  // Athletic tapered upper torso (narrow waist -> broad rounded chest/shoulders)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.175, 0.5, 16), camoMat);
  torso.scale.set(1.08, 1.0, 0.7);
  torso.position.set(0, 0.265, 0);
  torso.castShadow = true;
  upperBody.add(torso);

  // Rounded trapezius collar blending shoulders cleanly into neck
  const trapCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.195, 0.11, 14), camoMat);
  trapCollar.scale.set(1.28, 1.0, 0.85);
  trapCollar.position.set(0, 0.525, 0);
  upperBody.add(trapCollar);

  // Contoured front & rear MOLLE ballistic plate carrier (angled upper cuts!)
  const plateShape = new THREE.Shape();
  plateShape.moveTo(-0.15, -0.19);
  plateShape.lineTo(0.15, -0.19);
  plateShape.lineTo(0.165, 0.08);
  plateShape.lineTo(0.125, 0.185);
  plateShape.lineTo(-0.125, 0.185);
  plateShape.lineTo(-0.165, 0.08);
  plateShape.closePath();
  const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.085,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  plateGeo.translate(0, 0, -0.0425);

  const plateF = new THREE.Mesh(plateGeo, vestMat);
  plateF.position.set(0, 0.275, -0.115);
  plateF.castShadow = true;
  upperBody.add(plateF);
  const plateB = new THREE.Mesh(plateGeo, vestMat);
  plateB.position.set(0, 0.275, 0.115);
  upperBody.add(plateB);

  // Padded arched olive-grey shoulder harness straps wrapping over collarbones
  for (const sx of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.042, 0.26), helmetMat);
    strap.position.set(sx * 0.128, 0.495, 0);
    upperBody.add(strap);
    const strapF = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.24, 0.036), helmetMat);
    strapF.position.set(sx * 0.132, 0.385, -0.155);
    strapF.rotation.x = 0.08;
    upperBody.add(strapF);
    // Quick-release sternum clip
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.025), gear.gunAnodized);
    clip.position.set(sx * 0.115, 0.37, -0.176);
    upperBody.add(clip);
  }

  // Smooth upper chest MOLLE admin/velcro patch panel
  const chestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.125, 0.022), helmetMat);
  chestPanel.position.set(0, 0.365, -0.172);
  upperBody.add(chestPanel);

  // 3 sculpted rifle magazine pouches side-by-side + navy/slate rifle mag tops sticking out!
  for (const px of [-0.098, 0, 0.098]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.135, 0.058), vestMat);
    pouch.position.set(px, 0.185, -0.182);
    upperBody.add(pouch);
    const magTop = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.062, 0.038), magTopMat);
    magTop.position.set(px, 0.265, -0.182);
    upperBody.add(magTop);
  }

  // Bulky horizontal GP / utility pouch centered directly over lower mag row (iconic reference detail!)
  const gpPouch = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.102, 0.068), helmetMat);
  gpPouch.position.set(-0.028, 0.145, -0.222);
  gpPouch.castShadow = true;
  upperBody.add(gpPouch);

  // Flank radio & utility pouches wrapping under arms
  for (const sx of [-1, 1]) {
    const flankPouch = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.138, 0.145), vestMat);
    flankPouch.position.set(sx * 0.195, 0.205, -0.02);
    upperBody.add(flankPouch);
  }

  // Compact hydration pack + flexible whip comms antenna on back
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.115), vestMat);
  pack.position.set(0, 0.295, 0.19);
  upperBody.add(pack);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.008, 0.42, 6), gear.strapMat);
  antenna.position.set(0.12, 0.58, 0.195);
  upperBody.add(antenna);

  // Rounded muscular shoulder deltoids + bicep zippered pockets (matching reference)
  for (const sx of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.104, 14, 12), camoMat);
    shoulder.position.set(sx * 0.242, 0.435, 0);
    upperBody.add(shoulder);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.112, 0.088), helmetMat);
    pocket.position.set(sx * 0.322, 0.365, -0.01);
    upperBody.add(pocket);
  }

  // =========================================================================
  // HEAD — FAST Helmet w/ Center Spine, ARC Rails, Light, Goggles & Gaiter
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.545, 0);
  upperBody.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.09, 0.12, 12), gear.strapMat);
  neck.position.set(0, 0.03, 0);
  headGroup.add(neck);

  // Head + charcoal half-face balaclava gaiter
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), gear.skin);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.set(0, 0.142, 0);
  head.castShadow = true;
  headGroup.add(head);

  const gaiter = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), gear.strapMat);
  gaiter.scale.set(0.94, 1.08, 1.01);
  gaiter.position.set(0, 0.132, -0.008);
  headGroup.add(gaiter);

  // Rounded olive-sage FAST ballistic helmet dome + rear skirt
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), helmetMat);
  helmet.scale.set(0.98, 1.02, 1.1);
  helmet.position.set(0, 0.175, 0.012);
  helmet.castShadow = true;
  headGroup.add(helmet);

  // Signature center retention ridge/strap arching straight over helmet crown (reference detail!)
  const crownStrap = new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.017, 6, 18, Math.PI * 0.72), gear.strapMat);
  crownStrap.rotation.y = Math.PI / 2;
  crownStrap.rotation.z = Math.PI * 0.14;
  crownStrap.position.set(0, 0.176, 0.01);
  headGroup.add(crownStrap);

  // Front rectangular NVG shroud + mount block
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.072, 0.036), gear.strapMat);
  shroud.position.set(0, 0.238, -0.142);
  shroud.rotation.x = -0.22;
  headGroup.add(shroud);
  const mountCore = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.044, 0.03), gear.gunAnodized);
  mountCore.position.set(0, 0.238, -0.158);
  headGroup.add(mountCore);

  // Side ARC rails + right-side helmet tactical light + ear-pro headset cups
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.155), gear.strapMat);
    rail.position.set(sx * 0.145, 0.195, -0.02);
    headGroup.add(rail);
    const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.044, 12), helmetMat);
    earCup.rotation.z = Math.PI / 2;
    earCup.position.set(sx * 0.132, 0.135, 0.022);
    headGroup.add(earCup);
  }
  const helmetLight = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.056, 10), gear.gunAnodized);
  helmetLight.rotation.x = Math.PI / 2;
  helmetLight.position.set(0.165, 0.205, -0.075);
  headGroup.add(helmetLight);

  // Thick contoured sage-grey ballistic goggles + dark curved glass lens
  const goggleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.218, 0.088, 0.058), gear.goggleFrame);
  goggleFrame.position.set(0, 0.152, -0.106);
  headGroup.add(goggleFrame);
  const goggleLens = new THREE.Mesh(new THREE.BoxGeometry(0.192, 0.062, 0.048), visorMat);
  goggleLens.position.set(0, 0.152, -0.118);
  headGroup.add(goggleLens);

  // =========================================================================
  // ARMS, GLOVED HANDS & DETAILED SHOULDERED CARBINE
  // =========================================================================
  const gunArm = new THREE.Group();
  gunArm.position.set(0.22, 0.39, -0.04);
  upperBody.add(gunArm);

  // Right shooting arm + gloved grip hand
  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.22, 6, 12), camoMat);
  rUpper.rotation.x = Math.PI * 0.36;
  rUpper.position.set(0.025, -0.065, -0.115);
  rUpper.castShadow = true;
  gunArm.add(rUpper);
  const rFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.21, 6, 12), camoMat);
  rFore.rotation.x = Math.PI * 0.49;
  rFore.rotation.z = 0.08;
  rFore.position.set(-0.015, -0.052, -0.275);
  gunArm.add(rFore);
  const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.072), gear.gloveLeather);
  rGlove.position.set(-0.036, -0.038, -0.365);
  gunArm.add(rGlove);

  // Left support arm reaching across chest to hold rifle handguard naturally
  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.22, 6, 12), camoMat);
  lUpper.rotation.x = Math.PI * 0.42;
  lUpper.rotation.z = -0.35;
  lUpper.position.set(-0.42, -0.055, -0.115);
  lUpper.castShadow = true;
  gunArm.add(lUpper);
  const lFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.28, 6, 12), camoMat);
  lFore.rotation.x = Math.PI * 0.48;
  lFore.rotation.z = 0.88;
  lFore.position.set(-0.22, -0.032, -0.38);
  gunArm.add(lFore);
  const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.05, 0.074), gear.gloveLeather);
  lGlove.position.set(-0.045, -0.01, -0.52);
  gunArm.add(lGlove);

  // Detailed scoped tactical carbine
  const rifleRec = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.084, 0.44), gear.gunAnodized);
  rifleRec.position.set(-0.04, 0.025, -0.34);
  rifleRec.castShadow = true;
  gunArm.add(rifleRec);
  const handguard = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.26, 12), gear.gunAnodized);
  handguard.rotation.x = Math.PI / 2;
  handguard.position.set(-0.04, 0.032, -0.6);
  gunArm.add(handguard);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.36, 12), gear.gunWornSteel);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(-0.04, 0.032, -0.82);
  gunArm.add(barrel);
  const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 12), gear.gunPolymer);
  optic.rotation.x = Math.PI / 2;
  optic.position.set(-0.04, 0.088, -0.34);
  gunArm.add(optic);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.16, 0.068), magTopMat);
  mag.position.set(-0.04, -0.08, -0.4);
  mag.rotation.x = 0.24;
  gunArm.add(mag);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.085, 0.21), gear.gunPolymer);
  stock.position.set(-0.04, 0.012, -0.06);
  gunArm.add(stock);
  const laser = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.075), gear.gunPolymer);
  laser.position.set(-0.012, 0.055, -0.58);
  gunArm.add(laser);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(-0.04, 0.032, -1.0);
  gunArm.add(muzzlePoint);

  const flashMat = new THREE.SpriteMaterial({
    map: flashTexture,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const muzzleFlash = new THREE.Sprite(flashMat);
  muzzleFlash.position.copy(muzzlePoint.position);
  muzzleFlash.scale.set(0.62, 0.62, 0.62);
  gunArm.add(muzzleFlash);

  // Grounded feathered AO contact shadow
  const shadowGeo = new THREE.PlaneGeometry(1.18, 1.18);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getSoftShadowTexture(),
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.028;
  root.add(contactShadow);

  return {
    root,
    upperBody,
    headGroup,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    gunArm,
    muzzlePoint,
    muzzleFlash,
    hitMaterials,
    deathProgress: 0,
  };
}
