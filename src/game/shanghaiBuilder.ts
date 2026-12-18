import * as THREE from 'three';
import type { PbrMaterialSet } from './pbrTextures';

export interface RebuiltShanghaiResult {
  group: THREE.Group;
  alphaSpawns: THREE.Vector3[];
  bravoSpawns: THREE.Vector3[];
  waypoints: THREE.Vector3[];
  flagMesh: THREE.Mesh;
  flagBasePos: Float32Array;
  boats: THREE.Group[];
  submarine: THREE.Group;
  lighthouseBeam: THREE.Mesh;
  lanternLights: THREE.PointLight[];
}

const GROUND_Y = 2.0;

/**
 * Rebuilds the iconic Special Force / Soldier Front SHANGHAI dockyard map from scratch
 * using high-detail PBR architecture faithful to the original overhead layout and
 * golden-hour waterfront composition.
 */
export function buildRemasteredShanghai(mats: PbrMaterialSet, enableShadows: boolean): RebuiltShanghaiResult {
  const group = new THREE.Group();
  const lanternLights: THREE.PointLight[] = [];

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    yBottom: number,
    z: number,
    mat: THREE.Material,
    ry = 0,
    castShadow = true
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, yBottom + h * 0.5, z);
    if (ry) m.rotation.y = ry;
    m.castShadow = castShadow && enableShadows;
    m.receiveShadow = enableShadows;
    group.add(m);
    return m;
  };

  // --- Helper: Shipping Container (composite framed corrugated box with corner castings & lock bars) ---
  const addContainer = (x: number, yBottom: number, z: number, ry: number, mat: THREE.Material, length = 6.2, height = 2.65, width = 2.48) => {
    const c = new THREE.Group();
    c.position.set(x, yBottom, z);
    c.rotation.y = ry;

    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), mat);
    body.position.y = height * 0.5;
    body.castShadow = enableShadows;
    body.receiveShadow = enableShadows;
    c.add(body);

    // Top/bottom steel edge rails
    const railGeo = new THREE.BoxGeometry(width + 0.08, 0.14, length + 0.08);
    const botRail = new THREE.Mesh(railGeo, mats.metalTrim);
    botRail.position.y = 0.07;
    c.add(botRail);
    const topRail = new THREE.Mesh(railGeo, mats.metalTrim);
    topRail.position.y = height - 0.07;
    c.add(topRail);

    // Vertical end corner posts & door lock bars
    const postGeo = new THREE.BoxGeometry(0.16, height, 0.16);
    for (const sx of [-width / 2, width / 2]) {
      for (const sz of [-length / 2, length / 2]) {
        const post = new THREE.Mesh(postGeo, mats.metalTrim);
        post.position.set(sx, height * 0.5, sz);
        c.add(post);
      }
    }
    const barGeo = new THREE.CylinderGeometry(0.025, 0.025, height - 0.3, 6);
    for (const bx of [-0.45, -0.15, 0.15, 0.45]) {
      const bar = new THREE.Mesh(barGeo, mats.metalTrim);
      bar.position.set(bx, height * 0.5, length / 2 + 0.04);
      c.add(bar);
    }
    group.add(c);
  };

  // --- Helper: Wooden Cargo Crate with timber edge framing ---
  const addCrate = (size: number, x: number, yBottom: number, z: number, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mats.crateWood);
    m.position.set(x, yBottom + size * 0.5, z);
    m.rotation.y = ry;
    m.castShadow = enableShadows;
    m.receiveShadow = enableShadows;
    group.add(m);
  };

  // --- Helper: Recessed Industrial Window ---
  const addWindow = (parent: THREE.Group, w: number, h: number, x: number, y: number, z: number, ry = 0) => {
    const win = new THREE.Group();
    win.position.set(x, y, z);
    win.rotation.y = ry;

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.16, h - 0.16), mats.windowGlass);
    glass.position.z = 0.04;
    win.add(glass);

    // Outer frame + mullions + concrete/wood sill
    const topF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.12, 0.14), mats.darkTimber);
    topF.position.set(0, h / 2, 0.05);
    win.add(topF);
    const botF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.16, 0.22), mats.darkTimber);
    botF.position.set(0, -h / 2, 0.07);
    win.add(botF);
    for (const sx of [-w / 2, w / 2, 0]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.12), mats.darkTimber);
      m.position.set(sx, 0, 0.05);
      win.add(m);
    }
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.11), mats.darkTimber);
    midBar.position.set(0, 0, 0.05);
    win.add(midBar);
    parent.add(win);
  };

  // --- Helper: Vintage Harbor Bulkhead Wall Lantern ---
  const addLantern = (x: number, y: number, z: number, withLight = false) => {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 8), mats.metalTrim);
    cap.position.y = 0.22;
    lg.add(cap);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mats.lampGlow);
    bulb.position.y = 0.08;
    lg.add(bulb);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.1, 8), mats.metalTrim);
    base.position.y = -0.04;
    lg.add(base);
    group.add(lg);
    if (withLight) {
      const pt = new THREE.PointLight(0xffb454, 4.5, 13, 1.8);
      pt.position.set(x, y, z);
      group.add(pt);
      lanternLights.push(pt);
    }
  };

  // --- Helper: Wooden Pier Section with deep pilings & railings ---
  const addPier = (w: number, d: number, x: number, z: number, railings: Array<'n' | 's' | 'e' | 'w'> = []) => {
    // Timber deck surface flush at GROUND_Y
    const deck = addBox(w, 0.42, d, x, GROUND_Y - 0.42, z, mats.woodPlankPier, 0, true);
    deck.receiveShadow = enableShadows;

    // Support pilings plunging into water below Y=-0.5
    const pileH = GROUND_Y + 2.4;
    const stepX = Math.max(3.2, w / Math.max(1, Math.round(w / 4.2)));
    const stepZ = Math.max(3.2, d / Math.max(1, Math.round(d / 4.2)));
    for (let px = x - w / 2 + 0.35; px <= x + w / 2 - 0.2; px += stepX) {
      for (const pz of [z - d / 2 + 0.35, z + d / 2 - 0.35]) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, pileH, 8), mats.darkTimber);
        pile.position.set(px, GROUND_Y - pileH * 0.5 - 0.1, pz);
        pile.castShadow = enableShadows;
        group.add(pile);
      }
    }
    for (let pz = z - d / 2 + stepZ; pz <= z + d / 2 - stepZ + 0.2; pz += stepZ) {
      for (const px of [x - w / 2 + 0.35, x + w / 2 - 0.35]) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, pileH, 8), mats.darkTimber);
        pile.position.set(px, GROUND_Y - pileH * 0.5 - 0.1, pz);
        pile.castShadow = enableShadows;
        group.add(pile);
      }
    }

    // Timber railings along exposed water edges
    const addRailEdge = (len: number, ex: number, ez: number, alongX: boolean) => {
      const rw = alongX ? len : 0.16;
      const rd = alongX ? 0.16 : len;
      addBox(rw, 0.11, rd, ex, GROUND_Y + 0.96, ez, mats.darkTimber, 0, true);
      addBox(rw, 0.08, rd, ex, GROUND_Y + 0.5, ez, mats.darkTimber, 0, false);
      const count = Math.max(2, Math.round(len / 2.2));
      for (let i = 0; i <= count; i++) {
        const t = -len / 2 + (len * i) / count;
        const postX = alongX ? ex + t : ex;
        const postZ = alongX ? ez : ez + t;
        addBox(0.18, 1.08, 0.18, postX, GROUND_Y, postZ, mats.darkTimber, 0, true);
      }
    };

    if (railings.includes('n')) addRailEdge(w, x, z - d / 2 + 0.12, true);
    if (railings.includes('s')) addRailEdge(w, x, z + d / 2 - 0.12, true);
    if (railings.includes('e')) addRailEdge(d, x + w / 2 - 0.12, z, false);
    if (railings.includes('w')) addRailEdge(d, x - w / 2 + 0.12, z, false);
  };

  // =========================================================================
  // 1. MAIN SHANGHAI CONCRETE COURTYARD & QUAY FOUNDATION (matches overhead map)
  // =========================================================================
  const quayDrop = GROUND_Y + 1.8;
  // South-Central main concrete slab (player spawn POV & mid yard)
  addBox(46, quayDrop, 32, -4, -1.8, 16, mats.concreteFloor, 0, false);
  // Central lane connecting south yard to north basin
  addBox(28, quayDrop, 26, -6, -1.8, -12, mats.concreteFloor, 0, false);
  // East warehouse quay platform
  addBox(18, quayDrop, 22, 16, -1.8, 2, mats.concreteFloor, 0, false);
  // West asphalt street courtyard (distinct curve road from overhead PNG)
  addBox(26, quayDrop, 38, -28, -1.8, 14, mats.concreteFloor, 0, false);
  // Asphalt road strip along the west courtyard (slightly +0.025 Y to avoid Z-fighting)
  addBox(8.5, 0.05, 32, -26, GROUND_Y - 0.02, 16, mats.asphaltRoad, 0, false);
  addBox(18, 0.05, 8.5, -18, GROUND_Y - 0.02, 4, mats.asphaltRoad, 0, false);

  // Stone sea-wall edge trim along concrete water perimeter
  addBox(0.55, 0.45, 22, 24.8, GROUND_Y - 0.25, 2, mats.metalTrim, 0, false);

  // =========================================================================
  // 2. WOODEN HARBOR PIERS & BASIN WALKWAYS (exact match to overhead PNG & POV!)
  // =========================================================================
  // Right-foreground pier framing the iconic submarine view
  addPier(15, 26, 26, 17, ['w', 'e']);
  // East submarine mooring pier wrapping out toward the submarine
  addPier(22, 5.2, 21, -8, ['n', 's']);
  addPier(6.2, 16, 29.5, 0, ['e']);
  // South-east corner pier connecting back to concrete quay
  addPier(24, 5.0, 14, 30, ['s']);
  // North basin wooden dock loop around the two moored boats
  addPier(34, 5.6, -4, -36, ['n', 's']);
  addPier(5.4, 24, -20, -24, ['w', 'e']);
  addPier(5.4, 24, 12, -24, ['w', 'e']);
  // Narrow central boat jetty
  addPier(3.6, 10, -4, -20, ['w', 'e']);

  // =========================================================================
  // 3. ICONIC WOODEN GABLED HARBOR WAREHOUSE (center-right waterfront landmark!)
  // =========================================================================
  const buildGabledWarehouse = (x: number, z: number, ry = 0) => {
    const wh = new THREE.Group();
    wh.position.set(x, GROUND_Y, z);
    wh.rotation.y = ry;

    const w = 11.2, h = 6.2, d = 14.5;
    // Main timber plank structure
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.woodWarehouseWall);
    body.position.y = h * 0.5;
    body.castShadow = enableShadows;
    body.receiveShadow = enableShadows;
    wh.add(body);

    // Gable triangular ends (using ExtrudeGeometry)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-w / 2, 0);
    gableShape.lineTo(w / 2, 0);
    gableShape.lineTo(0, 3.6);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: d, bevelEnabled: false });
    gableGeo.translate(0, h, -d / 2);
    const gable = new THREE.Mesh(gableGeo, mats.woodWarehouseWall);
    gable.castShadow = enableShadows;
    gable.receiveShadow = enableShadows;
    wh.add(gable);

    // Overhanging pitched corrugated metal roof
    const slopeLen = Math.hypot(w / 2 + 0.6, 3.7);
    const slopeAngle = Math.atan2(3.7, w / 2 + 0.6);
    const roofGeo = new THREE.BoxGeometry(slopeLen, 0.24, d + 1.2);
    const leftRoof = new THREE.Mesh(roofGeo, mats.corrugatedRoof);
    leftRoof.position.set(-(w / 4 + 0.25), h + 1.85, 0);
    leftRoof.rotation.z = slopeAngle;
    leftRoof.castShadow = enableShadows;
    wh.add(leftRoof);
    const rightRoof = new THREE.Mesh(roofGeo, mats.corrugatedRoof);
    rightRoof.position.set(w / 4 + 0.25, h + 1.85, 0);
    rightRoof.rotation.z = -slopeAngle;
    rightRoof.castShadow = enableShadows;
    wh.add(rightRoof);

    // Timber corner trim & horizontal floor band
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.28, d + 0.24), mats.darkTimber);
    band.position.y = 3.2;
    wh.add(band);

    // Recessed windows on south & west faces (visible from player spawn!)
    addWindow(wh, 2.2, 1.45, -2.5, 4.6, d / 2);
    addWindow(wh, 2.2, 1.45, 2.6, 4.6, d / 2);
    addWindow(wh, 2.2, 1.45, 2.6, 1.8, d / 2);
    // Heavy wooden warehouse door
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.45, 0.16), mats.darkTimber);
    door.position.set(-2.5, 1.22, d / 2 + 0.04);
    wh.add(door);

    addWindow(wh, 2.2, 1.45, -w / 2, 4.6, -3.2, -Math.PI / 2);
    addWindow(wh, 2.2, 1.45, -w / 2, 4.6, 3.2, -Math.PI / 2);
    addWindow(wh, 2.2, 1.45, w / 2, 4.6, 0, Math.PI / 2);

    // Foundation timber plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.5, d + 0.4), mats.darkTimber);
    plinth.position.y = 0.25;
    wh.add(plinth);

    group.add(wh);
  };
  buildGabledWarehouse(12.2, -1.8, 0);
  addLantern(9.2, GROUND_Y + 3.2, 5.75, true);

  // =========================================================================
  // 4. INDUSTRIAL CONCRETE BUILDINGS (West & North-West flanks matching POV!)
  // =========================================================================
  const buildConcreteWarehouse = (w: number, h: number, d: number, x: number, z: number, winFace: 'e' | 's' | 'n') => {
    const bg = new THREE.Group();
    bg.position.set(x, GROUND_Y, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.concreteBuilding);
    body.position.y = h * 0.5;
    body.castShadow = enableShadows;
    body.receiveShadow = enableShadows;
    bg.add(body);

    // Roof parapet cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.4, d + 0.35), mats.metalTrim);
    cap.position.y = h + 0.15;
    bg.add(cap);

    if (winFace === 'e') {
      addWindow(bg, 2.4, 1.5, w / 2, 2.2, 2.5, Math.PI / 2);
      addWindow(bg, 2.4, 1.5, w / 2, 2.2, -3.5, Math.PI / 2);
      addWindow(bg, 2.4, 1.5, w / 2, 5.4, 2.5, Math.PI / 2);
      addWindow(bg, 2.4, 1.5, w / 2, 5.4, -3.5, Math.PI / 2);
    } else if (winFace === 's') {
      addWindow(bg, 2.8, 1.5, -3.2, 2.2, d / 2);
      addWindow(bg, 2.8, 1.5, 3.2, 2.2, d / 2);
      addWindow(bg, 2.8, 1.5, -3.2, 5.2, d / 2);
      addWindow(bg, 2.8, 1.5, 3.2, 5.2, d / 2);
    } else {
      addWindow(bg, 2.8, 1.5, 0, 4.8, -d / 2, Math.PI);
    }
    group.add(bg);
  };

  // Left-foreground concrete building from the golden-hour POV!
  buildConcreteWarehouse(12, 8.8, 16, -6.5, 22, 'e');
  addLantern(-0.2, GROUND_Y + 3.0, 17.5, true);
  // Low concrete building ahead-left behind the stacked containers
  buildConcreteWarehouse(16, 7.2, 10, -13, -1.5, 's');
  // Far-west industrial block flanking the asphalt road
  buildConcreteWarehouse(10, 9.2, 28, -36, 12, 'e');
  // South boundary concrete warehouse wall
  buildConcreteWarehouse(28, 7.6, 8, -16, 36, 'n');
  // North-west warehouse behind basin
  buildConcreteWarehouse(14, 8.2, 14, -22, -18, 'e');

  // =========================================================================
  // 5. STACKED SHIPPING CONTAINERS (authentic green / rust / slate ribs!)
  // =========================================================================
  // Iconic double-stacked containers right behind the player spawn sightline (matches POV!)
  addContainer(-4.6, GROUND_Y, 6.2, Math.PI / 2, mats.containerGreen);
  addContainer(-4.6, GROUND_Y + 2.65, 6.2, Math.PI / 2, mats.containerRust);
  // Mid-yard tactical container pair (classic Shanghai peek battle lane!)
  addContainer(3.5, GROUND_Y, 1.5, 0.08, mats.containerGreen, 5.8, 2.65, 2.48);
  addContainer(-16.5, GROUND_Y, 12.0, 0, mats.containerSlate);
  addContainer(-22.5, GROUND_Y, -6.0, Math.PI / 2, mats.containerRust);
  addContainer(0.5, GROUND_Y, -12.0, 0, mats.containerGreen);
  addContainer(-12.0, GROUND_Y, -24.0, Math.PI / 2, mats.containerSlate);

  // =========================================================================
  // 6. WOODEN CARGO CRATE CLUSTERS (authentic "203-18" cover spots!)
  // =========================================================================
  // Right-foreground pier crate stack (matching Golden-Hour POV!)
  addCrate(2.0, 21.8, GROUND_Y, 13.8, 0.04);
  addCrate(1.8, 22.0, GROUND_Y + 2.0, 13.6, -0.08);
  addCrate(1.65, 20.4, GROUND_Y, 15.2, 0.12);
  // Crate beside left-foreground concrete wall
  addCrate(1.9, 1.2, GROUND_Y, 18.2, 0.02);
  addCrate(1.4, 1.2, GROUND_Y, 20.0, -0.06);
  // Mid-pier & flank cover crates
  addCrate(1.75, 24.5, GROUND_Y, 23.0, 0.06);
  addCrate(1.6, 24.6, GROUND_Y + 1.75, 23.1, -0.1);
  addCrate(1.8, -1.5, GROUND_Y, 10.5, 0.15);
  addCrate(1.7, 7.2, GROUND_Y, 14.5, -0.05);
  addCrate(1.85, -18.5, GROUND_Y, 20.5, 0.04);
  addCrate(1.65, -24.5, GROUND_Y, 2.0, 0.1);
  addCrate(1.8, 4.0, GROUND_Y, -16.0, -0.08);

  // =========================================================================
  // 7. WAVING RED HARBOR PENNANT FLAGPOLE (right side of pier!)
  // =========================================================================
  const poleX = 25.5;
  const poleZ = 10.5;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 7.8, 8), mats.metalTrim);
  pole.position.set(poleX, GROUND_Y + 3.9, poleZ);
  pole.castShadow = enableShadows;
  group.add(pole);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mats.lampGlow);
  finial.position.set(poleX, GROUND_Y + 7.85, poleZ);
  group.add(finial);

  const flagGeo = new THREE.PlaneGeometry(2.6, 1.45, 10, 4);
  flagGeo.translate(1.3, 0, 0);
  const flagMesh = new THREE.Mesh(flagGeo, mats.flagRed);
  flagMesh.position.set(poleX + 0.06, GROUND_Y + 6.95, poleZ);
  group.add(flagMesh);
  const flagBasePos = new Float32Array((flagGeo.attributes.position.array as Float32Array).slice());

  // =========================================================================
  // 8. REMODELED SUBMARINE "810" (massive eastern waterfront hero asset!)
  // =========================================================================
  const submarine = new THREE.Group();
  submarine.position.set(46, -0.15, -4);
  submarine.rotation.y = Math.PI * 0.5; // Broadside view facing the dock & player!

  // Smooth tapered cylindrical steel hull using LatheGeometry
  const hullPts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -24),
    new THREE.Vector2(1.4, -21),
    new THREE.Vector2(2.8, -16),
    new THREE.Vector2(3.8, -8),
    new THREE.Vector2(3.95, 2),
    new THREE.Vector2(3.85, 10),
    new THREE.Vector2(3.2, 16),
    new THREE.Vector2(1.9, 20),
    new THREE.Vector2(0.01, 22),
  ];
  const hullGeo = new THREE.LatheGeometry(hullPts, 28);
  hullGeo.rotateX(Math.PI / 2); // align along Z axis
  const hull = new THREE.Mesh(hullGeo, mats.submarineHull);
  hull.scale.set(1.0, 0.86, 1.0);
  hull.position.y = 0.6;
  hull.castShadow = enableShadows;
  hull.receiveShadow = enableShadows;
  submarine.add(hull);

  // Flat upper casing deck walkway
  const deckStrip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 28), mats.metalTrim);
  deckStrip.position.set(0, 3.65, -1);
  submarine.add(deckStrip);

  // Conning tower / Sail with iconic "810" hull number!
  const sail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.2, 9.5), mats.submarineSail);
  sail.position.set(0, 6.2, 2.2);
  sail.castShadow = enableShadows;
  submarine.add(sail);
  // Rounded leading cap on sail
  const sailNose = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 6.2, 16), mats.submarineHull);
  sailNose.position.set(0, 6.2, 6.95);
  submarine.add(sailNose);

  // Fairwater diving planes sticking out both sides of the sail
  const divePlane = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.28, 1.8), mats.metalTrim);
  divePlane.position.set(0, 6.8, 2.8);
  submarine.add(divePlane);

  // Dual periscopes, radar mast, and tall whip antenna
  const mastConfigs: Array<[number, number, number, number]> = [
    [-0.5, 11.4, 3.6, 0.14],
    [0.5, 10.6, 2.2, 0.11],
    [0.0, 12.1, 0.8, 0.09],
    [-0.65, 10.2, 0.1, 0.06],
  ];
  for (const [mx, mh, mz, mr] of mastConfigs) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(mr, mr * 1.15, mh, 10), mats.metalTrim);
    mast.position.set(mx, 9.2 + (mh - 6.5) * 0.5, mz);
    submarine.add(mast);
  }
  // Stern rudder tail fin
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 3.2), mats.metalTrim);
  tailFin.position.set(0, 2.4, -20.5);
  submarine.add(tailFin);

  group.add(submarine);

  // =========================================================================
  // 9. HARBOR LIGHTHOUSE (far breakwater silhouette glowing in golden sunset!)
  // =========================================================================
  const lh = new THREE.Group();
  lh.position.set(78, 0, -28);
  const rockBase = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 7.8, 2.4, 12), mats.concreteBuilding);
  rockBase.position.y = 0.6;
  lh.add(rockBase);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 3.1, 14.5, 14), mats.lighthouseStone);
  tower.position.y = 8.4;
  lh.add(tower);
  const lanternRoom = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 2.6, 12), mats.lampGlow);
  lanternRoom.position.y = 16.8;
  lh.add(lanternRoom);
  const dome = new THREE.Mesh(new THREE.ConeGeometry(2.7, 2.6, 12), mats.metalTrim);
  dome.position.y = 19.3;
  lh.add(dome);

  // Subtle rotating volumetric light cone
  const beamGeo = new THREE.ConeGeometry(4.2, 42, 16, 1, true);
  beamGeo.rotateZ(-Math.PI / 2);
  beamGeo.translate(21, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe49c,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const lighthouseBeam = new THREE.Mesh(beamGeo, beamMat);
  lighthouseBeam.position.y = 16.8;
  lh.add(lighthouseBeam);
  group.add(lh);

  // =========================================================================
  // 10. TWO MOORED HARBOR BOATS (exact match to overhead PNG north basin!)
  // =========================================================================
  const buildBoat = (x: number, z: number, ry: number): THREE.Group => {
    const b = new THREE.Group();
    b.position.set(x, -0.08, z);
    b.rotation.y = ry;
    const bHull = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.35, 7.2), mats.boatWhite);
    bHull.position.y = 0.55;
    bHull.castShadow = enableShadows;
    b.add(bHull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.05, 2.8, 4), mats.boatWhite);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1, 0.45, 1);
    bow.position.set(0, 0.65, 4.9);
    b.add(bow);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.6, 2.8), mats.boatWhite);
    cabin.position.set(0, 1.9, -0.6);
    b.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.18, 3.2), mats.containerGreen);
    roof.position.set(0, 2.75, -0.6);
    b.add(roof);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 0.15), mats.windowGlass);
    glass.position.set(0, 2.1, 0.8);
    b.add(glass);
    group.add(b);
    return b;
  };
  const boats = [
    buildBoat(-4, -27.5, Math.PI * 0.5),
    buildBoat(3.5, -31, -0.25),
  ];

  // =========================================================================
  // 11. VERIFIED SPAWNS & TACTICAL WAYPOINTS
  // =========================================================================
  // Player spawns right at the iconic Golden-Hour POV looking toward warehouse + submarine!
  const alphaSpawns = [
    new THREE.Vector3(10.5, GROUND_Y, 24.5), // Iconic POV spot!
    new THREE.Vector3(6.0, GROUND_Y, 26.5),
    new THREE.Vector3(15.5, GROUND_Y, 23.0),
    new THREE.Vector3(12.0, GROUND_Y, 19.5),
  ];

  const bravoSpawns = [
    new THREE.Vector3(-14.0, GROUND_Y, -18.0),
    new THREE.Vector3(-6.0, GROUND_Y, -35.0),
    new THREE.Vector3(4.0, GROUND_Y, -35.0),
    new THREE.Vector3(-25.0, GROUND_Y, 20.0),
  ];

  const waypoints = [
    new THREE.Vector3(10.5, GROUND_Y, 24.5),
    new THREE.Vector3(13.5, GROUND_Y, 14.0),
    new THREE.Vector3(4.5, GROUND_Y, 10.5),
    new THREE.Vector3(-0.5, GROUND_Y, 10.0),
    new THREE.Vector3(0.5, GROUND_Y, 2.5),
    new THREE.Vector3(2.0, GROUND_Y, -8.5),
    new THREE.Vector3(-12.0, GROUND_Y, 8.0),
    new THREE.Vector3(-25.0, GROUND_Y, 16.0),
    new THREE.Vector3(-24.0, GROUND_Y, 4.0),
    new THREE.Vector3(-12.0, GROUND_Y, -12.0),
    new THREE.Vector3(-19.5, GROUND_Y, -24.0),
    new THREE.Vector3(-4.0, GROUND_Y, -35.5),
    new THREE.Vector3(11.5, GROUND_Y, -24.0),
    new THREE.Vector3(20.0, GROUND_Y, -8.0),
    new THREE.Vector3(24.0, GROUND_Y, 16.0),
  ];

  return {
    group,
    alphaSpawns,
    bravoSpawns,
    waypoints,
    flagMesh,
    flagBasePos,
    boats,
    submarine,
    lighthouseBeam,
    lanternLights,
  };
}
