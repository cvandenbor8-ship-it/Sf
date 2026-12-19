import * as THREE from 'three';

const WATER_Y = -0.35;

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  aniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeatX !== 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY !== 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX !== 1 || repeatY !== 1) tex.repeat.set(repeatX, repeatY);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, aniso);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// 1. STEALTH ATTACK SUBMARINE (Reference: images__4__beda0804.jpeg)
//    Clean hydro-sculpted dark matte hull, rounded sail + mast array,
//    NO rear rudder fin, NO sail dive planes, NO boxy top slab!
// ============================================================================

const SUB_HALF_LEN = 32.1;
const SUB_MAX_R = 4.62;
const SUB_HULL_Y = 0.24;
const SUB_Y_SCALE = 0.85;

/** Shared radial profile for submarine hull AND waterline foam so boarding planks & wake hug flush. */
function subHullRadius(t: number): number {
  if (t < 0.24) {
    const u = Math.max(0, t / 0.24);
    return SUB_MAX_R * Math.pow(Math.sin(u * Math.PI * 0.5), 0.56);
  }
  if (t > 0.72) {
    const u = Math.max(0.002, (1 - t) / 0.28);
    return SUB_MAX_R * Math.pow(u, 0.58);
  }
  return SUB_MAX_R;
}

function createSubmarineMaterials(aniso: number): {
  hullMat: THREE.MeshStandardMaterial;
  sailMat: THREE.MeshStandardMaterial;
  darkSteelMat: THREE.MeshStandardMaterial;
  mastSleeveMat: THREE.MeshStandardMaterial;
  foamMat: THREE.MeshBasicMaterial;
} {
  const w = 1024;
  const h = 1024;
  const [ac, a] = makeCanvas(w, h);
  const [bc, b] = makeCanvas(w, h);
  const [rc, r] = makeCanvas(w, h);

  // Dark slate-charcoal anechoic tile hull base
  a.fillStyle = '#2d3238';
  a.fillRect(0, 0, w, h);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, w, h);
  r.fillStyle = '#d2d2d2';
  r.fillRect(0, 0, w, h);

  // Fine staggered rubber anechoic tiles with natural mottled wear
  const tileW = 48;
  const tileH = 24;
  for (let row = 0; row < h / tileH; row++) {
    const offX = (row % 2) * (tileW * 0.5);
    for (let col = -1; col <= w / tileW; col++) {
      const tx = col * tileW + offX;
      const ty = row * tileH;
      const n = hash2(col * 3.7, row * 7.1);
      // Subtle dark-slate anechoic rubber tile variation (softened for real-life stealth look)
      const v = 42 + n * 16;
      const bShift = 3 + hash2(col + 19, row * 2.1) * 4;
      a.fillStyle = `rgb(${clampByte(v)}, ${clampByte(v + 2)}, ${clampByte(v + bShift)})`;
      a.fillRect(tx + 0.5, ty + 0.5, tileW - 1, tileH - 1);

      // Soft hairline tile seam (zero loud checkerboard!)
      a.strokeStyle = 'rgba(18, 22, 26, 0.34)';
      a.lineWidth = 1;
      a.strokeRect(tx + 0.5, ty + 0.5, tileW - 1, tileH - 1);

      const bv = clampByte(114 + n * 38);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(tx + 1, ty + 1, tileW - 2, tileH - 2);
      b.strokeStyle = '#383838';
      b.lineWidth = 1.4;
      b.strokeRect(tx + 0.5, ty + 0.5, tileW - 1, tileH - 1);

      // Slightly wet sheen variation along hull flanks
      const rv = clampByte(178 + n * 52);
      r.fillStyle = `rgb(${rv},${rv},${rv})`;
      r.fillRect(tx + 1, ty + 1, tileW - 2, tileH - 2);
    }
  }

  // Welded structural ring ribs along hull circumference
  for (let i = 0; i < 14; i++) {
    const sy = (i / 14) * h;
    a.fillStyle = 'rgba(14, 16, 20, 0.58)';
    a.fillRect(0, sy, w, 2.5);
    a.fillStyle = 'rgba(130, 140, 150, 0.16)';
    a.fillRect(0, sy + 2.5, w, 1.5);
    b.fillStyle = '#404040';
    b.fillRect(0, sy, w, 3);
  }

  // Organic salt-spray bleaching & light rust streaks
  for (let i = 0; i < 360; i++) {
    const px = hash2(i * 2.1, 4.7) * w;
    const py = hash2(i * 5.3, 1.9) * h;
    const rad = 14 + hash2(i, 9.3) * 52;
    const g = a.createRadialGradient(px, py, 2, px, py, rad);
    if (i % 7 === 0) {
      g.addColorStop(0, 'rgba(92, 58, 38, 0.22)');
      g.addColorStop(1, 'rgba(92, 58, 38, 0)');
    } else {
      g.addColorStop(0, 'rgba(134, 144, 154, 0.18)');
      g.addColorStop(1, 'rgba(134, 144, 154, 0)');
    }
    a.fillStyle = g;
    a.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // Subtle flood-vent louver slots & painted white tactical hatch circles/lines
  a.fillStyle = 'rgba(10, 12, 15, 0.85)';
  for (let v = 0; v < 22; v++) {
    const vx = 40 + v * 44;
    a.fillRect(vx, h * 0.24, 18, 6);
    a.fillRect(vx, h * 0.74, 18, 6);
  }
  a.strokeStyle = 'rgba(208, 214, 220, 0.48)';
  a.lineWidth = 2.6;
  a.beginPath();
  a.moveTo(0, h * 0.36); a.lineTo(w, h * 0.36);
  a.moveTo(0, h * 0.64); a.lineTo(w, h * 0.64);
  a.stroke();

  // Sail tactical paint canvas (matte stealth slate + subtle panel lines + hull number "572")
  const [sc, s] = makeCanvas(512, 512);
  s.fillStyle = '#252a30';
  s.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    const px = hash2(i * 3.1, 8.2) * 512;
    const py = hash2(i * 6.7, 2.3) * 512;
    const rad = 10 + hash2(i, 4.9) * 34;
    const g = s.createRadialGradient(px, py, 1, px, py, rad);
    g.addColorStop(0, i % 5 === 0 ? 'rgba(84, 58, 40, 0.16)' : 'rgba(110, 118, 128, 0.13)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    s.fillStyle = g;
    s.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  s.strokeStyle = 'rgba(12, 14, 18, 0.62)';
  s.lineWidth = 2;
  s.strokeRect(48, 220, 76, 175); // recessed crew access door seam
  s.font = 'bold 54px Arial, sans-serif';
  s.fillStyle = 'rgba(205, 212, 218, 0.56)';
  s.fillText('572', 220, 148);

  // Hull-hugging feathered waterline foam derived directly from subHullRadius(t) at WATER_Y
  const [fc, f] = makeCanvas(512, 1024);
  f.clearRect(0, 0, 512, 1024);
  const foamW = 20.0;
  const foamL = 72.0;
  const pxPerM = 512 / foamW;
  const waterlineDy = (WATER_Y - SUB_HULL_Y) / SUB_Y_SCALE;

  for (let y = 0; y < 1024; y++) {
    const yn = y / 1024; // 0 = bow (-Z), 1 = stern (+Z)
    const worldZ = (yn - 0.5) * foamL;
    const t = (worldZ + SUB_HALF_LEN) / (SUB_HALF_LEN * 2);
    const inHull = t >= -0.02 && t <= 1.02;
    const r = inHull ? subHullRadius(Math.max(0, Math.min(1, t))) : 0;
    const waterlineR = r > Math.abs(waterlineDy) ? Math.sqrt(r * r - waterlineDy * waterlineDy) : 0;
    const halfBeamPx = waterlineR * pxPerM;

    if (halfBeamPx <= 1.5 && (t < -0.03 || t > 1.04)) continue;
    const bowWave = t >= -0.03 && t < 0.20 ? Math.pow(1 - Math.abs(t - 0.06) / 0.14, 1.5) : 0;
    const sternTrail = t > 0.78 && t <= 1.05 ? Math.pow((t - 0.78) / 0.27, 0.9) : 0;
    const outerSpread = 14 + bowWave * 28 + sternTrail * 20;
    const endFade = Math.min(1, yn / 0.05) * Math.min(1, (1 - yn) / 0.06);

    for (let x = 0; x < 512; x += 2) {
      const dist = Math.abs(x - 256);
      const d = dist - halfBeamPx;
      if (d < -10 || d > outerSpread * 1.25) continue;

      const n1 = hash2(x * 0.13, y * 0.07);
      const n2 = hash2(x * 0.31 + 17, y * 0.19 - 9);
      const froth = n1 * 0.55 + n2 * 0.45;
      let alpha = 0;

      if (d >= -6 && d <= outerSpread && halfBeamPx > 2) {
        const outerFade = 1 - Math.max(0, d) / outerSpread;
        const innerFade = d < 0 ? (d + 6) / 6 : 1;
        alpha = Math.pow(outerFade, 1.75) * innerFade * endFade * (0.20 + froth * 0.48 + bowWave * 0.18);
      } else if (t > 0.90 && t < 1.04 && dist < 28) {
        alpha = (1 - dist / 28) * sternTrail * (0.16 + froth * 0.36) * endFade;
      }
      if (alpha > 0.035) {
        f.fillStyle = `rgba(224, 234, 240, ${Math.min(0.68, alpha).toFixed(3)})`;
        f.fillRect(x, y, 2, 1.5);
      }
    }
  }

  return {
    hullMat: new THREE.MeshStandardMaterial({
      map: finalizeTex(ac, true, aniso, 2, 3),
      bumpMap: finalizeTex(bc, false, aniso, 2, 3),
      bumpScale: 0.05,
      roughnessMap: finalizeTex(rc, false, aniso, 2, 3),
      roughness: 0.78,
      metalness: 0.26,
      envMapIntensity: 0.34,
    }),
    sailMat: new THREE.MeshStandardMaterial({
      map: finalizeTex(sc, true, aniso),
      bumpMap: finalizeTex(bc, false, aniso, 1, 1),
      bumpScale: 0.025,
      roughness: 0.74,
      metalness: 0.28,
      envMapIntensity: 0.36,
    }),
    darkSteelMat: new THREE.MeshStandardMaterial({
      color: 0x1e2228,
      roughness: 0.46,
      metalness: 0.65,
      envMapIntensity: 0.52,
    }),
    mastSleeveMat: new THREE.MeshStandardMaterial({
      color: 0x5c7269,
      roughness: 0.52,
      metalness: 0.36,
      envMapIntensity: 0.40,
    }),
    foamMat: new THREE.MeshBasicMaterial({
      map: finalizeTex(fc, true, aniso),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  };
}

/**
 * Builds a sleek lofted airfoil conning tower (sail) with a gently flared base fillet
 * that melts organically into the curved hull — zero hard corners or boxy extrusions!
 */
function createSubSailGeometry(): THREE.BufferGeometry {
  const levels = 14;
  const ring = 32;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= levels; i++) {
    const t = i / levels; // 0 = base blending into hull (y=3.1), 1 = sail crown (y=10.3)
    const y = 3.1 + t * 7.2;
    // Dramatic smooth curved dorsal base flare for first 25% of height
    const flare = t < 0.28 ? Math.pow(1 - t / 0.28, 2.2) : 0;
    const taper = 1 - t * 0.14;
    const halfW = 1.24 * taper + flare * 0.92;
    const halfL = 4.65 * taper + flare * 1.95;

    for (let j = 0; j <= ring; j++) {
      const ang = (j / ring) * Math.PI * 2;
      // NACA-inspired symmetrical airfoil shape: fuller rounded nose (-Z), sleeker trailing edge (+Z)
      const s = Math.sin(ang);
      const c = Math.cos(ang);
      const thicknessMod = c < 0 ? 1.0 - 0.12 * (-c) : 1.0 - 0.38 * c;
      const x = s * halfW * thicknessMod;
      const z = c * halfL;
      positions.push(x, y, z);
      uvs.push(j / ring, t);
    }
  }

  const stride = ring + 1;
  for (let i = 0; i < levels; i++) {
    for (let j = 0; j < ring; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      // Outward CCW winding: (b - a) x (c - a) faces away from sail centerline
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSubmarine(aniso: number, castShadow: boolean): THREE.Group {
  const g = new THREE.Group();
  g.name = 'sub_shanghai';
  // Exact classic placement: cx=-7.60, cz=-79.28, length=64.39m, bow facing -Z north
  g.position.set(-7.60, 0, -79.28);

  const { hullMat, sailMat, darkSteelMat, mastSleeveMat, foamMat } = createSubmarineMaterials(aniso);

  // 1) Seamless hydrodynamic teardrop pressure hull (64 radial x 56 stations)
  const pts: THREE.Vector2[] = [];
  const steps = 56;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -SUB_HALF_LEN + t * (SUB_HALF_LEN * 2);
    const r = subHullRadius(t);
    pts.push(new THREE.Vector2(Math.max(0.02, r), y));
  }
  const hullGeo = new THREE.LatheGeometry(pts, 64);
  hullGeo.rotateX(Math.PI / 2); // Lathe +Y -> +Z (bow at -Z, stern at +Z)
  // Subtle oval flattened deck spine + gentle broad aft upper shoulder so boarding planks sit flush!
  const hp = hullGeo.getAttribute('position');
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i);
    let y = hp.getY(i);
    const z = hp.getZ(i);
    y *= SUB_Y_SCALE;
    if (z > 12 && y > 0.5) {
      const aftBlend = Math.min(1, (z - 12) / 14) * Math.min(1, (y - 0.5) / 2.2);
      const shoulder = Math.exp(-Math.pow((Math.abs(x) - 3.2) / 1.8, 2));
      hp.setX(i, x * (1 + aftBlend * 0.09 * shoulder));
    }
    if (y > 2.8 && Math.abs(z) < 22) {
      const flatBlend = Math.min(1, (y - 2.8) / 1.2) * Math.max(0, 1 - Math.abs(x) / 3.4);
      y -= flatBlend * 0.14;
    }
    hp.setY(i, y);
  }
  hullGeo.computeVertexNormals();

  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = SUB_HULL_Y;
  hull.castShadow = castShadow;
  hull.receiveShadow = true;
  g.add(hull);

  // Flush rounded escape hatches + tiny cleats along upper deck spine
  for (const hz of [-19.4, 5.8, 11.2]) {
    const coaming = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.98, 0.28, 24), sailMat);
    coaming.position.set(0, 3.92, hz);
    g.add(coaming);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.82, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), darkSteelMat);
    lid.scale.set(1, 0.32, 1);
    lid.position.set(0, 4.02, hz);
    g.add(lid);
  }

  // 2) Sculpted airfoil sail/conning tower (clean sides — NO sail dive planes, NO rear rudder fin!)
  const sail = new THREE.Mesh(createSubSailGeometry(), sailMat);
  sail.position.set(0, 0, -5.2);
  sail.castShadow = castShadow;
  sail.receiveShadow = true;
  g.add(sail);

  // Rounded dark roof cap closing the top of the sail cleanly (recessed bridge cockpit look)
  const capShape = new THREE.Shape();
  const capPts = 32;
  for (let j = 0; j < capPts; j++) {
    const ang = (j / capPts) * Math.PI * 2;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const tMod = c < 0 ? 1.0 - 0.12 * (-c) : 1.0 - 0.38 * c;
    const x = s * 1.06 * tMod;
    const z = c * 3.98;
    if (j === 0) capShape.moveTo(x, z);
    else capShape.lineTo(x, z);
  }
  capShape.closePath();
  const capGeo = new THREE.ExtrudeGeometry(capShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 });
  capGeo.rotateX(Math.PI / 2);
  const sailCap = new THREE.Mesh(capGeo, darkSteelMat);
  sailCap.position.set(0, 10.34, -5.2);
  g.add(sailCap);

  // Recessed curved bridge cockpit rim lip + delicate navigation lights
  const bridgeWell = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.62, 0.38, 20), new THREE.MeshStandardMaterial({ color: 0x0d1014, roughness: 0.92 }));
  bridgeWell.scale.set(1.0, 1, 1.35);
  bridgeWell.position.set(0, 10.38, -6.9);
  g.add(bridgeWell);

  // Tiny authentic curved tubular cockpit grab railing (replaces blocky box!)
  const railPts = [
    new THREE.Vector3(-0.72, 10.92, -6.2),
    new THREE.Vector3(-0.76, 10.92, -7.25),
    new THREE.Vector3(0, 10.92, -7.9),
    new THREE.Vector3(0.76, 10.92, -7.25),
    new THREE.Vector3(0.72, 10.92, -6.2),
  ];
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 24, 0.025, 6, false), darkSteelMat));
  for (const rp of railPts) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.56, 6), darkSteelMat);
    st.position.set(rp.x, 10.64, rp.z);
    g.add(st);
  }

  // Subtle recessed red/green sidelights
  const portLight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshBasicMaterial({ color: 0xe83428 }));
  portLight.position.set(-1.02, 9.55, -7.85);
  g.add(portLight);
  const stbdLight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshBasicMaterial({ color: 0x2ec85c }));
  stbdLight.position.set(1.02, 9.55, -7.85);
  g.add(stbdLight);

  // 3) Twin tall tapered periscope / photonics / radar mast array (exact reference silhouette!)
  const masts: Array<{ x: number; z: number; h: number; r: number; sleeve: boolean }> = [
    { x: -0.44, z: -4.2, h: 6.2, r: 0.13, sleeve: true },
    { x: 0.44, z: -4.2, h: 6.2, r: 0.13, sleeve: true },
    { x: 0.0, z: -5.4, h: 4.5, r: 0.16, sleeve: false },
    { x: -0.34, z: -3.2, h: 3.3, r: 0.11, sleeve: false },
    { x: 0.34, z: -3.2, h: 3.9, r: 0.12, sleeve: false },
    { x: 0.0, z: -6.8, h: 2.3, r: 0.06, sleeve: false },
  ];
  for (const m of masts) {
    const baseH = m.sleeve ? m.h * 0.5 : m.h;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(m.r * 0.9, m.r * 1.16, baseH, 12), darkSteelMat);
    base.position.set(m.x, 10.25 + baseH * 0.5, m.z);
    base.castShadow = castShadow;
    g.add(base);
    if (m.sleeve) {
      const topH = m.h * 0.5;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(m.r * 0.68, m.r * 0.86, topH, 12), mastSleeveMat);
      top.position.set(m.x, 10.25 + baseH + topH * 0.5, m.z);
      g.add(top);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(m.r * 1.18, m.r * 1.18, 0.22, 12), darkSteelMat);
      collar.position.set(m.x, 10.25 + baseH, m.z);
      g.add(collar);
    }
  }
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.22), darkSteelMat);
  radarBar.position.set(0, 14.62, -5.4);
  g.add(radarBar);

  // 4) Hull-hugging feathered waterline foam collar right at WATER_Y + 0.04
  const foamGeo = new THREE.PlaneGeometry(20.0, 72.0);
  foamGeo.rotateX(-Math.PI / 2);
  const foam = new THREE.Mesh(foamGeo, foamMat);
  foam.position.set(0, WATER_Y + 0.04, 0.0);
  g.add(foam);

  return g;
}

// ============================================================================
// 2. CENTER-CONSOLE HARBOR BOATS (Reference: images__6__f782cdde.jpeg)
//    FIXED outward-facing hull winding + inner liner + curved windshield
//    + arched T-top + sculpted Yamaha-style outboard!
// ============================================================================

function createBoatMaterials(aniso: number): {
  navyGelcoatMat: THREE.MeshPhysicalMaterial;
  whiteGelcoatMat: THREE.MeshPhysicalMaterial;
  nonSkidMat: THREE.MeshStandardMaterial;
  vinylMat: THREE.MeshStandardMaterial;
  stainlessMat: THREE.MeshStandardMaterial;
  windshieldMat: THREE.MeshPhysicalMaterial;
  canvasMat: THREE.MeshStandardMaterial;
  outboardMat: THREE.MeshPhysicalMaterial;
  rubRailMat: THREE.MeshStandardMaterial;
  decalMat: THREE.MeshBasicMaterial;
  dashMat: THREE.MeshBasicMaterial;
  outboardDecalMat: THREE.MeshBasicMaterial;
  foamMat: THREE.MeshBasicMaterial;
} {
  // Subtle diamond non-skid fiberglass sole
  const [nc, nCtx] = makeCanvas(256, 256);
  nCtx.fillStyle = '#dad8d1';
  nCtx.fillRect(0, 0, 256, 256);
  nCtx.fillStyle = '#c4c1b8';
  for (let y = 0; y < 256; y += 14) {
    for (let x = 0; x < 256; x += 14) {
      nCtx.beginPath();
      nCtx.moveTo(x + 7, y + 1);
      nCtx.lineTo(x + 13, y + 7);
      nCtx.lineTo(x + 7, y + 13);
      nCtx.lineTo(x + 1, y + 7);
      nCtx.closePath();
      nCtx.fill();
    }
  }

  // Marine vinyl stitched upholstery
  const [vc, vCtx] = makeCanvas(256, 256);
  vCtx.fillStyle = '#d4cfc5';
  vCtx.fillRect(0, 0, 256, 256);
  vCtx.strokeStyle = 'rgba(130, 122, 110, 0.35)';
  vCtx.lineWidth = 2;
  for (let x = 32; x < 256; x += 32) {
    vCtx.beginPath(); vCtx.moveTo(x, 0); vCtx.lineTo(x, 256); vCtx.stroke();
  }

  // Crisp hull registration + CARAVELLE script decal
  const [dc, dCtx] = makeCanvas(1024, 192);
  dCtx.clearRect(0, 0, 1024, 192);
  dCtx.font = 'bold 44px Arial, sans-serif';
  dCtx.fillStyle = 'rgba(234, 240, 248, 0.94)';
  dCtx.fillText('SH 4824 ST', 78, 92);
  dCtx.font = 'italic bold 66px Georgia, serif';
  dCtx.fillStyle = 'rgba(240, 244, 250, 0.94)';
  dCtx.fillText('CARAVELLE', 600, 124);
  dCtx.fillStyle = 'rgba(218, 226, 236, 0.72)';
  dCtx.fillRect(36, 30, 952, 6);

  // Helm dashboard instrument gauge + GPS chartplotter panel
  const [hc, hCtx] = makeCanvas(512, 256);
  hCtx.fillStyle = '#181c22';
  hCtx.fillRect(0, 0, 512, 256);
  // Glowing marine GPS map screen
  hCtx.fillStyle = '#17384d';
  hCtx.fillRect(184, 52, 148, 104);
  hCtx.strokeStyle = '#5f6b78';
  hCtx.lineWidth = 6;
  hCtx.strokeRect(184, 52, 148, 104);
  hCtx.strokeStyle = '#4ad2b8';
  hCtx.lineWidth = 3;
  hCtx.beginPath(); hCtx.moveTo(205, 130); hCtx.lineTo(255, 96); hCtx.lineTo(310, 74); hCtx.stroke();
  // Round chrome-bezel tachometer & speedometer
  for (const gx of [96, 412]) {
    hCtx.beginPath(); hCtx.arc(gx, 104, 46, 0, Math.PI * 2); hCtx.fillStyle = '#0e1116'; hCtx.fill();
    hCtx.lineWidth = 6; hCtx.strokeStyle = '#aeb6bf'; hCtx.stroke();
    hCtx.beginPath(); hCtx.moveTo(gx, 104); hCtx.lineTo(gx + 26, 80); hCtx.lineWidth = 3; hCtx.strokeStyle = '#e04f3d'; hCtx.stroke();
  }
  // Toggle switch row
  for (let s = 0; s < 6; s++) {
    hCtx.fillStyle = '#8b939d';
    hCtx.fillRect(160 + s * 34, 198, 12, 22);
  }

  // Yamaha-style outboard side decal
  const [oc, oCtx] = makeCanvas(256, 128);
  oCtx.clearRect(0, 0, 256, 128);
  oCtx.fillStyle = '#d4dae2';
  oCtx.font = 'bold 30px Arial, sans-serif';
  oCtx.fillText('YAMAHA', 58, 56);
  oCtx.font = 'italic bold 42px Arial, sans-serif';
  oCtx.fillText('200', 84, 102);
  oCtx.fillStyle = '#c8342d';
  oCtx.fillRect(28, 66, 200, 6);

  // Delicate translucent hull-hugging waterline ripple derived directly from boatHullHalfBeam(t)
  const [fc, fCtx] = makeCanvas(256, 512);
  fCtx.clearRect(0, 0, 256, 512);
  const fW = 8.2;
  const fL = 14.8;
  const pxPerM = 256 / fW;
  for (let y = 0; y < 512; y++) {
    const yn = y / 512;
    const z = (yn - 0.5) * fL;
    const t = (z + 5.38) / 10.76;
    if (t < -0.02 || t > 1.03) continue;
    const clampedT = Math.max(0, Math.min(1, t));
    const hwWater = boatHullHalfBeam(clampedT) * 0.66 * pxPerM;
    const endFade = Math.min(1, (t + 0.02) / 0.10) * Math.min(1, (1.03 - t) / 0.10);
    for (let x = 0; x < 256; x += 2) {
      const dist = Math.abs(x - 128) - hwWater;
      if (dist < -4 || dist > 16) continue;
      const n = hash2(x * 0.21, y * 0.13);
      const outer = dist >= 0 ? Math.pow(Math.max(0, 1 - dist / 16), 1.9) : (dist + 4) / 4;
      const a = outer * endFade * (0.14 + n * 0.26);
      if (a > 0.03) {
        fCtx.fillStyle = `rgba(218, 228, 236, ${Math.min(0.38, a).toFixed(3)})`;
        fCtx.fillRect(x, y, 2, 1.5);
      }
    }
  }

  return {
    navyGelcoatMat: new THREE.MeshPhysicalMaterial({
      color: 0x0f254a,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.62,
    }),
    whiteGelcoatMat: new THREE.MeshPhysicalMaterial({
      color: 0xdcdbd6,
      roughness: 0.30,
      metalness: 0.04,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.42,
    }),
    nonSkidMat: new THREE.MeshStandardMaterial({
      map: finalizeTex(nc, true, aniso, 3, 6),
      bumpMap: finalizeTex(nc, false, aniso, 3, 6),
      bumpScale: 0.025,
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.18,
    }),
    vinylMat: new THREE.MeshStandardMaterial({
      map: finalizeTex(vc, true, aniso, 2, 1),
      bumpMap: finalizeTex(vc, false, aniso, 2, 1),
      bumpScale: 0.02,
      roughness: 0.68,
      metalness: 0.02,
      envMapIntensity: 0.18,
    }),
    stainlessMat: new THREE.MeshStandardMaterial({
      color: 0xd8dde3,
      roughness: 0.18,
      metalness: 0.92,
      envMapIntensity: 0.92,
    }),
    windshieldMat: new THREE.MeshPhysicalMaterial({
      color: 0x16222d,
      roughness: 0.08,
      metalness: 0.16,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      envMapIntensity: 0.95,
    }),
    canvasMat: new THREE.MeshStandardMaterial({
      color: 0x16263d,
      roughness: 0.90,
      metalness: 0.02,
      envMapIntensity: 0.14,
      side: THREE.DoubleSide,
    }),
    outboardMat: new THREE.MeshPhysicalMaterial({
      color: 0x262d36,
      roughness: 0.32,
      metalness: 0.42,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.56,
    }),
    rubRailMat: new THREE.MeshStandardMaterial({
      color: 0x181c22,
      roughness: 0.80,
      metalness: 0.08,
      envMapIntensity: 0.20,
    }),
    decalMat: new THREE.MeshBasicMaterial({
      map: finalizeTex(dc, true, aniso),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    dashMat: new THREE.MeshBasicMaterial({ map: finalizeTex(hc, true, aniso) }),
    outboardDecalMat: new THREE.MeshBasicMaterial({
      map: finalizeTex(oc, true, aniso),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    foamMat: new THREE.MeshBasicMaterial({
      map: finalizeTex(fc, true, aniso),
      transparent: true,
      depthWrite: false,
      opacity: 0.26,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  };
}

/**
 * Generates a sleek flared deep-V boat hull shell with **VERIFIED OUTWARD** CCW normals!
 * Local -Z = sharp flared bow, local +Z = flat transom stern.
 */
function boatHullHalfBeam(t: number, inset = 0): number {
  const beamEnv = Math.pow(Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5), 0.72);
  const sternTaper = t > 0.72 ? 1 - (t - 0.72) * 0.14 : 1;
  return Math.max(0.02, 2.72 * beamEnv * sternTaper - inset);
}

/**
 * Generates a sleek flared deep-V boat hull shell with **VERIFIED OUTWARD** CCW normals!
 * Exact classic Shanghai pier-contact dimensions: halfLen=5.38, max beam=5.44 (hwTop=2.72),
 * sheerY=2.42..2.84, chineY=1.98..2.34, keelY=-0.68..
 */
function createBoatHullBand(isUpperWhite: boolean, inset = 0, reverseWinding = false): THREE.BufferGeometry {
  const stations = 20;
  const halfLen = 5.38;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= stations; i++) {
    const t = i / stations; // 0 = bow (-Z), 1 = stern (+Z)
    const z = -halfLen + t * (halfLen * 2);
    const hwTop = boatHullHalfBeam(t, inset);

    const sheerY = 2.42 + Math.pow(1 - t, 1.4) * 0.42;
    const chineY = 1.98 + Math.pow(1 - t, 1.35) * 0.36;
    const keelY = isUpperWhite ? chineY : -0.68 + Math.pow(1 - t, 1.6) * 0.44;

    const hwMid = isUpperWhite ? hwTop * 0.92 : hwTop * 0.78;
    const hwBot = isUpperWhite ? hwTop * 0.88 : hwTop * 0.50;
    const pts: Array<[number, number, number]> = isUpperWhite
      ? [
          [-hwTop, sheerY, z],
          [-hwMid, (sheerY + chineY) * 0.5, z],
          [-hwBot, chineY, z],
          [hwBot, chineY, z],
          [hwMid, (sheerY + chineY) * 0.5, z],
          [hwTop, sheerY, z],
        ]
      : [
          [-hwTop, chineY, z],
          [-hwMid, (chineY + keelY) * 0.46, z],
          [0, keelY, z],
          [hwMid, (chineY + keelY) * 0.46, z],
          [hwTop, chineY, z],
        ];

    for (let j = 0; j < pts.length; j++) {
      positions.push(pts[j][0], pts[j][1], pts[j][2]);
      uvs.push(t, j / (pts.length - 1));
    }
  }

  const ring = isUpperWhite ? 6 : 5;
  for (let i = 0; i < stations; i++) {
    for (let j = 0; j < ring - 1; j++) {
      if (isUpperWhite && j === 2) continue;
      const a = i * ring + j;
      const b = a + 1;
      const c = (i + 1) * ring + j;
      const d = c + 1;
      if (!reverseWinding) {
        indices.push(a, b, c, b, d, c);
      } else {
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildHarborBoat(
  name: string,
  cx: number,
  cz: number,
  rotY: number,
  mats: ReturnType<typeof createBoatMaterials>,
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  // Exact dock-flush waterline elevation so gunwales meet the wooden piers with zero gap
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY; // Local -Z = bow

  const halfLen = 5.38;

  // 1) Solid outward-facing Navy deep-V hull + White flared freeboard + tightened White inner liner
  const lowerHull = new THREE.Mesh(createBoatHullBand(false), mats.navyGelcoatMat);
  lowerHull.castShadow = castShadow;
  lowerHull.receiveShadow = true;
  g.add(lowerHull);

  const upperOuter = new THREE.Mesh(createBoatHullBand(true, 0, false), mats.whiteGelcoatMat);
  upperOuter.castShadow = castShadow;
  upperOuter.receiveShadow = true;
  g.add(upperOuter);

  const upperInner = new THREE.Mesh(createBoatHullBand(true, 0.22, true), mats.whiteGelcoatMat);
  upperInner.receiveShadow = true;
  g.add(upperInner);

  // Thick rounded white gunwale cap & sleek black rubber rub-rail along navy/white seam line
  for (const side of [-1, 1]) {
    const capPts: THREE.Vector3[] = [];
    const rubPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const z = -halfLen + t * (halfLen * 2);
      const hwCap = Math.max(0.03, boatHullHalfBeam(t, 0.11));
      const hwRub = Math.max(0.03, boatHullHalfBeam(t, -0.01));
      const sheerY = 2.42 + Math.pow(1 - t, 1.4) * 0.42;
      const chineY = 1.98 + Math.pow(1 - t, 1.35) * 0.36;
      capPts.push(new THREE.Vector3(side * hwCap, sheerY, z));
      rubPts.push(new THREE.Vector3(side * hwRub, chineY, z));
    }
    const capTube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(capPts), 28, 0.125, 8, false),
      mats.whiteGelcoatMat
    );
    capTube.castShadow = castShadow;
    g.add(capTube);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rubPts), 28, 0.056, 8, false), mats.rubRailMat));
  }

  // Solid transom stern panel (navy lower hull + crisp white upper cap)
  const transW = boatHullHalfBeam(1, 0.06);
  const transNavyShape = new THREE.Shape();
  transNavyShape.moveTo(-transW, 2.00);
  transNavyShape.lineTo(-transW * 0.78, -0.22);
  transNavyShape.lineTo(0, -0.58);
  transNavyShape.lineTo(transW * 0.78, -0.22);
  transNavyShape.lineTo(transW, 2.00);
  transNavyShape.closePath();
  const transNavy = new THREE.Mesh(
    new THREE.ExtrudeGeometry(transNavyShape, { depth: 0.28, bevelEnabled: false }),
    mats.navyGelcoatMat
  );
  transNavy.position.set(0, 0, halfLen - 0.28);
  g.add(transNavy);

  const transWhiteShape = new THREE.Shape();
  transWhiteShape.moveTo(-transW - 0.02, 2.44);
  transWhiteShape.lineTo(-transW - 0.02, 1.98);
  transWhiteShape.lineTo(transW + 0.02, 1.98);
  transWhiteShape.lineTo(transW + 0.02, 2.44);
  transWhiteShape.closePath();
  const transom = new THREE.Mesh(
    new THREE.ExtrudeGeometry(transWhiteShape, { depth: 0.30, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }),
    mats.whiteGelcoatMat
  );
  transom.position.set(0, 0, halfLen - 0.28);
  transom.castShadow = castShadow;
  g.add(transom);

  // Recessed interior non-skid diamond deck sole sampled strictly INSIDE the curved hull profile!
  const deckShape = new THREE.Shape();
  const dSteps = 14;
  for (let i = 0; i <= dSteps; i++) {
    const t = 0.07 + (i / dSteps) * 0.87;
    const z = -halfLen + t * (halfLen * 2);
    const hw = Math.max(0.08, 0.74 * boatHullHalfBeam(t) - 0.06);
    if (i === 0) deckShape.moveTo(hw, z);
    else deckShape.lineTo(hw, z);
  }
  for (let i = dSteps; i >= 0; i--) {
    const t = 0.07 + (i / dSteps) * 0.87;
    const z = -halfLen + t * (halfLen * 2);
    const hw = Math.max(0.08, 0.74 * boatHullHalfBeam(t) - 0.06);
    deckShape.lineTo(-hw, z);
  }
  deckShape.closePath();
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.14, bevelEnabled: false });
  deckGeo.rotateX(Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo, mats.nonSkidMat);
  deck.position.y = 1.78;
  deck.receiveShadow = true;
  g.add(deck);

  // Crisp hull registration + CARAVELLE decals curved directly onto the flared navy hull surface!
  for (const side of [-1, 1]) {
    const segs = 16;
    const zStart = -0.55;
    const zEnd = 4.25;
    const dGeo = new THREE.PlaneGeometry(zEnd - zStart, 0.56, segs, 1);
    const dp = dGeo.getAttribute('position');
    for (let i = 0; i < dp.count; i++) {
      const localX = dp.getX(i); // along hull length
      const localY = dp.getY(i); // height offset around mid-stripe
      const worldY = 1.48 + localY;
      // On +X side, PlaneGeometry rotated +PI/2 maps +localX -> -Z; on -X side, -PI/2 maps +localX -> +Z
      const worldZ = side === 1 ? (zStart + zEnd) * 0.5 - localX : (zStart + zEnd) * 0.5 + localX;
      const t = Math.max(0.05, Math.min(0.99, (worldZ + halfLen) / (halfLen * 2)));
      const hwTop = boatHullHalfBeam(t);
      const chineY = 1.98 + Math.pow(1 - t, 1.35) * 0.36;
      const keelY = -0.68 + Math.pow(1 - t, 1.6) * 0.44;
      const midY = (chineY + keelY) * 0.46;
      const frac = Math.max(0, Math.min(1, (worldY - midY) / Math.max(0.1, chineY - midY)));
      const hwAtY = hwTop * (0.78 + frac * 0.22);
      dp.setXYZ(i, side * (hwAtY + 0.032), worldY, worldZ);
    }
    dGeo.computeVertexNormals();
    const decal = new THREE.Mesh(dGeo, mats.decalMat);
    g.add(decal);
  }

  // 2) Continuous Brushed Stainless Bow Safety Pulpit Rail
  const bowPts = [
    new THREE.Vector3(-2.14, 2.86, 0.55),
    new THREE.Vector3(-2.22, 2.96, -1.75),
    new THREE.Vector3(-1.38, 3.08, -3.85),
    new THREE.Vector3(0, 3.16, -5.06),
    new THREE.Vector3(1.38, 3.08, -3.85),
    new THREE.Vector3(2.22, 2.96, -1.75),
    new THREE.Vector3(2.14, 2.86, 0.55),
  ];
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bowPts), 36, 0.032, 8, false), mats.stainlessMat));
  for (const p of bowPts) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.52, 8), mats.stainlessMat);
    post.position.set(p.x, p.y - 0.26, p.z);
    g.add(post);
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.03, 10), mats.stainlessMat);
    flange.position.set(p.x, p.y - 0.50, p.z);
    g.add(flange);
  }
  for (const side of [-1, 1]) {
    for (const cz2 of [-3.2, 4.35]) {
      const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.05, 0.30), mats.stainlessMat);
      cleat.position.set(side * (cz2 < 0 ? 1.68 : 2.34), cz2 < 0 ? 2.66 : 2.48, cz2);
      g.add(cleat);
    }
  }

  // 3) Sculpted Beveled Center Console + Curved Wrap-Around Tinted Windshield
  const consoleShape = new THREE.Shape();
  consoleShape.moveTo(-0.68, -0.82);
  consoleShape.lineTo(0.68, -0.82);
  consoleShape.quadraticCurveTo(0.84, -0.82, 0.84, -0.60);
  consoleShape.lineTo(0.84, 0.76);
  consoleShape.lineTo(-0.84, 0.76);
  consoleShape.lineTo(-0.84, -0.60);
  consoleShape.quadraticCurveTo(-0.84, -0.82, -0.68, -0.82);
  const consoleGeo = new THREE.ExtrudeGeometry(consoleShape, {
    depth: 1.42,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  consoleGeo.rotateX(-Math.PI / 2);
  const consoleMesh = new THREE.Mesh(consoleGeo, mats.whiteGelcoatMat);
  consoleMesh.position.set(0, 1.76, 0.14);
  consoleMesh.castShadow = castShadow;
  g.add(consoleMesh);

  for (const side of [-1, 1]) {
    const hatchFrame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.88, 0.64), new THREE.MeshStandardMaterial({ color: 0xbcbab3, roughness: 0.5 }));
    hatchFrame.position.set(side * 0.885, 2.38, 0.16);
    g.add(hatchFrame);
    const latch = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 10), mats.stainlessMat);
    latch.rotation.z = Math.PI / 2;
    latch.position.set(side * 0.905, 2.44, 0.36);
    g.add(latch);
  }

  const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.46), mats.dashMat);
  dash.position.set(0, 3.04, 0.96);
  dash.rotation.x = -0.35;
  g.add(dash);

  const wsGeo = new THREE.CylinderGeometry(0.78, 0.84, 0.74, 24, 1, true, Math.PI * 0.45, Math.PI * 1.10);
  const ws = new THREE.Mesh(wsGeo, mats.windshieldMat);
  ws.position.set(0, 3.60, 0.14);
  ws.rotation.x = -0.10;
  g.add(ws);
  const rimPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI * 0.45 + (i / 16) * Math.PI * 1.10;
    rimPts.push(new THREE.Vector3(Math.sin(a) * 0.78, 3.97, 0.14 + Math.cos(a) * 0.78));
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts), 20, 0.022, 6, false), mats.stainlessMat));

  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.026, 10, 24), mats.rubRailMat);
  wheel.position.set(-0.26, 2.86, 1.12);
  wheel.rotation.x = 0.46;
  g.add(wheel);
  for (let s = 0; s < 3; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.23, 6), mats.stainlessMat);
    spoke.position.set(-0.26, 2.86, 1.12);
    spoke.rotation.order = 'XYZ';
    spoke.rotation.x = 0.46;
    spoke.rotation.z = (s / 3) * Math.PI * 2;
    g.add(spoke);
  }
  const throttle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 6), mats.stainlessMat);
  throttle.position.set(0.35, 3.00, 1.04);
  throttle.rotation.x = -0.3;
  g.add(throttle);

  // Upholstered helm bench, tapered curved bow casting pad & stern jump seat
  const helmSeat = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.22, 0.60), mats.vinylMat);
  helmSeat.position.set(0, 2.62, 2.04);
  g.add(helmSeat);
  const helmBack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.52, 12), mats.vinylMat);
  helmBack.rotation.z = Math.PI / 2;
  helmBack.position.set(0, 3.00, 2.30);
  g.add(helmBack);
  for (const lx of [-0.68, 0.68]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.84, 8), mats.stainlessMat);
    leg.position.set(lx, 2.20, 2.04);
    g.add(leg);
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lx, 2.60, 2.12),
      new THREE.Vector3(lx, 2.68, 2.32),
      new THREE.Vector3(lx, 3.00, 2.32),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 8, 0.024, 6, false), mats.stainlessMat));
  }

  // Tapered triangular bow cushion tucked strictly inside the curved bow hull!
  const bowPadShape = new THREE.Shape();
  bowPadShape.moveTo(0, -4.18);
  bowPadShape.quadraticCurveTo(1.06, -3.15, 1.30, -2.06);
  bowPadShape.lineTo(-1.30, -2.06);
  bowPadShape.quadraticCurveTo(-1.06, -3.15, 0, -4.18);
  const bowPadGeo = new THREE.ExtrudeGeometry(bowPadShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  bowPadGeo.rotateX(Math.PI / 2);
  const bowPad = new THREE.Mesh(bowPadGeo, mats.vinylMat);
  bowPad.position.set(0, 1.98, 0);
  g.add(bowPad);

  const sternPad = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.20, 0.70), mats.vinylMat);
  sternPad.position.set(0, 2.02, 4.44);
  g.add(sternPad);

  // 4) Cambered Navy Sunbrella T-Top Canopy + Welded Aluminum A-Frame Legs
  const topGeo = new THREE.PlaneGeometry(2.62, 3.46, 12, 8);
  topGeo.rotateX(-Math.PI / 2);
  const tp = topGeo.getAttribute('position');
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i);
    const z = tp.getZ(i);
    const arch = (1 - (x / 1.31) ** 2) * 0.12 + (1 - (z / 1.73) ** 2) * 0.06;
    tp.setY(i, arch);
  }
  topGeo.computeVertexNormals();
  const tTop = new THREE.Mesh(topGeo, mats.canvasMat);
  tTop.position.set(0, 4.86, 0.68);
  tTop.castShadow = castShadow;
  g.add(tTop);

  const tLoopPts = [
    new THREE.Vector3(-1.31, 4.84, -1.04),
    new THREE.Vector3(1.31, 4.84, -1.04),
    new THREE.Vector3(1.31, 4.84, 2.40),
    new THREE.Vector3(-1.31, 4.84, 2.40),
  ];
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tLoopPts, true, 'catmullrom', 0.18), 32, 0.034, 8, true), mats.stainlessMat));

  for (const side of [-1, 1]) {
    const fwdLeg = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.96, 1.78, -0.45),
      new THREE.Vector3(side * 1.02, 3.42, -0.35),
      new THREE.Vector3(side * 1.05, 4.84, -0.15),
    ]);
    const aftLeg = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.96, 1.78, 1.32),
      new THREE.Vector3(side * 1.02, 3.42, 1.46),
      new THREE.Vector3(side * 1.05, 4.84, 1.72),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(fwdLeg, 12, 0.036, 8, false), mats.stainlessMat));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(aftLeg, 12, 0.036, 8, false), mats.stainlessMat));
    const brace = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.02, 3.60, -0.32),
      new THREE.Vector3(side * 1.05, 4.44, 1.66),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(brace, 6, 0.024, 6, false), mats.stainlessMat));
  }
  for (const rx of [-0.84, -0.28, 0.28, 0.84]) {
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.34, 8), mats.stainlessMat);
    holder.position.set(rx, 5.00, 2.42);
    holder.rotation.x = -0.38;
    g.add(holder);
  }
  const eBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.44), mats.whiteGelcoatMat);
  eBox.position.set(0, 4.70, 0.60);
  g.add(eBox);
  const anchorMast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.64, 8), mats.stainlessMat);
  anchorMast.position.set(0, 5.24, 0.68);
  g.add(anchorMast);
  const vhfWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.016, 1.54, 6), mats.whiteGelcoatMat);
  vhfWhip.position.set(1.08, 5.56, 0.48);
  vhfWhip.rotation.x = -0.18;
  g.add(vhfWhip);

  // 5) Sculpted Charcoal Yamaha-Style 200hp Outboard Motor (extended shaft reaching harbor water)
  const motor = new THREE.Group();
  motor.position.set(0, 1.96, 5.56);
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(-0.36, 0);
  cowlShape.lineTo(0.36, 0);
  cowlShape.lineTo(0.38, 0.72);
  cowlShape.quadraticCurveTo(0.36, 1.08, 0, 1.12);
  cowlShape.quadraticCurveTo(-0.36, 1.08, -0.38, 0.72);
  cowlShape.closePath();
  const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
    depth: 0.98,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 4,
  });
  cowlGeo.translate(0, 0, -0.49);
  const cowl = new THREE.Mesh(cowlGeo, mats.outboardMat);
  cowl.position.set(0, 0.14, 0.18);
  cowl.castShadow = castShadow;
  motor.add(cowl);
  for (const side of [-1, 1]) {
    const oDec = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.34), mats.outboardDecalMat);
    oDec.position.set(side * 0.435, 0.68, 0.18);
    oDec.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
    motor.add(oDec);
  }
  const tilt = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.34), mats.outboardMat);
  tilt.position.set(0, 0.02, -0.14);
  motor.add(tilt);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.28, 12), mats.outboardMat);
  shaft.scale.set(0.75, 1, 1.45);
  shaft.position.set(0, -1.04, 0.14);
  motor.add(shaft);
  const cavPlate = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.04, 0.70), mats.outboardMat);
  cavPlate.position.set(0, -1.94, 0.24);
  motor.add(cavPlate);
  const torpedo = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.66, 12), mats.outboardMat);
  torpedo.rotation.x = Math.PI / 2;
  torpedo.position.set(0, -2.18, 0.24);
  motor.add(torpedo);
  for (let b = 0; b < 3; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.11), mats.stainlessMat);
    const a = (b / 3) * Math.PI * 2;
    blade.position.set(Math.sin(a) * 0.12, -2.18 + Math.cos(a) * 0.12, 0.61);
    blade.rotation.z = -a;
    blade.rotation.y = 0.45;
    motor.add(blade);
  }
  g.add(motor);

  // 6) Soft feathered waterline foam ripple collar right at world WATER_Y + 0.04
  const foamGeo = new THREE.PlaneGeometry(8.2, 14.8);
  foamGeo.rotateX(-Math.PI / 2);
  const foam = new THREE.Mesh(foamGeo, mats.foamMat);
  foam.position.set(0, WATER_Y + 0.04, 0.18);
  g.add(foam);

  return g;
}

// ============================================================================
// 3. SINOTRUK HOWO CAB-OVER-ENGINE FLATBED CONTAINER TRUCKS
//    (Reference: images__5__90d4e11f.jpeg)
//    Sculpted rounded cab, LatheGeometry tires & deep-dish rims,
//    real wheel arches, panoramic curved windshield + interior seats,
//    red-framed side underrun bars, flush under SHANGHAI_CONTAINERS!
// ============================================================================

function createTruckMaterials(aniso: number): {
  cabPaintMat: THREE.MeshPhysicalMaterial;
  fairingDecalMat: THREE.MeshBasicMaterial;
  chassisMat: THREE.MeshStandardMaterial;
  bumperMat: THREE.MeshStandardMaterial;
  grilleMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  redBarMat: THREE.MeshStandardMaterial;
  alumMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  tailRedMat: THREE.MeshStandardMaterial;
  plateMat: THREE.MeshBasicMaterial;
  deckMat: THREE.MeshStandardMaterial;
  twistLockMat: THREE.MeshStandardMaterial;
} {
  // Seamless metallic pewter-taupe micro-flake automotive lacquer PBR texture
  const [cc, cCtx] = makeCanvas(512, 512);
  cCtx.fillStyle = '#5f5b52';
  cCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const px = hash2(i * 1.7, 3.1) * 512;
    const py = hash2(i * 4.3, 8.9) * 512;
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(18,16,14,0.055)';
    cCtx.fillRect(px, py, 2, 2);
  }
  const cabTex = finalizeTex(cc, true, aniso, 1, 1);
  cabTex.wrapS = THREE.RepeatWrapping;
  cabTex.wrapT = THREE.RepeatWrapping;

  // Aerodynamic roof fairing stencil ("中国重汽")
  const [fc, fCtx] = makeCanvas(512, 256);
  fCtx.clearRect(0, 0, 512, 256);
  fCtx.font = 'bold 92px "Noto Sans SC", "Microsoft YaHei", sans-serif';
  fCtx.textAlign = 'center';
  fCtx.textBaseline = 'middle';
  fCtx.fillStyle = 'rgba(242, 244, 248, 0.94)';
  fCtx.fillText('中国重汽', 256, 128);

  // Shanghai blue commercial plate ("沪B·48219")
  const [pc, pCtx] = makeCanvas(256, 96);
  pCtx.fillStyle = '#17408b';
  pCtx.fillRect(0, 0, 256, 96);
  pCtx.strokeStyle = '#e5ebf4';
  pCtx.lineWidth = 5;
  pCtx.strokeRect(5, 5, 246, 86);
  pCtx.font = 'bold 42px Arial, sans-serif';
  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';
  pCtx.fillStyle = '#eef2f7';
  pCtx.fillText('沪B·48219', 128, 50);

  // Multi-rib radial heavy commercial truck tire tread texture
  const [tc, tCtx] = makeCanvas(256, 128);
  tCtx.fillStyle = '#252628';
  tCtx.fillRect(0, 0, 256, 128);
  tCtx.fillStyle = '#0e0f11';
  for (let row = 0; row < 4; row++) {
    tCtx.fillRect(0, 14 + row * 28, 256, 11);
  }
  for (let x = 0; x < 256; x += 20) {
    tCtx.fillRect(x, 0, 5, 128);
  }
  // Faint road dust scuff
  tCtx.fillStyle = 'rgba(130, 122, 110, 0.14)';
  for (let i = 0; i < 400; i++) {
    tCtx.fillRect(hash2(i, 1.3) * 256, hash2(i, 4.9) * 128, 4, 2);
  }

  return {
    cabPaintMat: new THREE.MeshPhysicalMaterial({
      map: cabTex,
      roughness: 0.56,
      metalness: 0.28,
      clearcoat: 0.18,
      clearcoatRoughness: 0.36,
      envMapIntensity: 0.32,
    }),
    fairingDecalMat: new THREE.MeshBasicMaterial({
      map: finalizeTex(fc, true, aniso),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    chassisMat: new THREE.MeshStandardMaterial({
      color: 0x222427,
      roughness: 0.86,
      metalness: 0.26,
      envMapIntensity: 0.20,
    }),
    bumperMat: new THREE.MeshStandardMaterial({
      color: 0x57544c,
      roughness: 0.56,
      metalness: 0.22,
      envMapIntensity: 0.30,
    }),
    grilleMat: new THREE.MeshStandardMaterial({
      color: 0x1b1d20,
      roughness: 0.86,
      metalness: 0.14,
      envMapIntensity: 0.18,
    }),
    glassMat: new THREE.MeshPhysicalMaterial({
      color: 0x182128,
      roughness: 0.08,
      metalness: 0.16,
      transparent: true,
      opacity: 0.74,
      envMapIntensity: 0.96,
    }),
    chromeMat: new THREE.MeshStandardMaterial({
      color: 0xdfe3e8,
      roughness: 0.14,
      metalness: 0.94,
      envMapIntensity: 0.94,
    }),
    redBarMat: new THREE.MeshStandardMaterial({
      color: 0x9b2824,
      roughness: 0.52,
      metalness: 0.22,
      envMapIntensity: 0.30,
    }),
    alumMat: new THREE.MeshStandardMaterial({
      color: 0xbdc2c8,
      roughness: 0.36,
      metalness: 0.76,
      envMapIntensity: 0.62,
    }),
    rubberMat: new THREE.MeshStandardMaterial({
      map: finalizeTex(tc, true, aniso, 2, 1),
      bumpMap: finalizeTex(tc, false, aniso, 2, 1),
      bumpScale: 0.055,
      roughness: 0.92,
      metalness: 0.04,
      envMapIntensity: 0.15,
    }),
    rimMat: new THREE.MeshStandardMaterial({
      color: 0xb4babf,
      roughness: 0.32,
      metalness: 0.78,
      envMapIntensity: 0.62,
    }),
    headlightMat: new THREE.MeshStandardMaterial({
      color: 0xf6f3ea,
      emissive: 0xfff0cc,
      emissiveIntensity: 0.38,
      roughness: 0.10,
      metalness: 0.22,
    }),
    amberMat: new THREE.MeshStandardMaterial({
      color: 0xe68b1e,
      emissive: 0xb55d0a,
      emissiveIntensity: 0.22,
      roughness: 0.24,
      metalness: 0.15,
    }),
    tailRedMat: new THREE.MeshStandardMaterial({
      color: 0x9e1d1a,
      emissive: 0x5c0c0a,
      emissiveIntensity: 0.32,
      roughness: 0.28,
      metalness: 0.12,
    }),
    plateMat: new THREE.MeshBasicMaterial({ map: finalizeTex(pc, true, aniso) }),
    deckMat: new THREE.MeshStandardMaterial({
      color: 0x393632,
      roughness: 0.88,
      metalness: 0.20,
      envMapIntensity: 0.18,
    }),
    twistLockMat: new THREE.MeshStandardMaterial({
      color: 0xb98c28,
      roughness: 0.56,
      metalness: 0.36,
      envMapIntensity: 0.30,
    }),
  };
}

/**
 * Photorealistic rounded-shoulder radial truck tire + true concave deep-dish steel rim!
 */
function createHeavyWheel(
  mats: ReturnType<typeof createTruckMaterials>,
  isDual: boolean,
  castShadow: boolean
): THREE.Group {
  const w = new THREE.Group();
  const offsets = isDual ? [-0.18, 0.18] : [0];

  // LatheGeometry rounded-shoulder commercial tire cross-section
  const tirePts = [
    new THREE.Vector2(0.31, -0.14),
    new THREE.Vector2(0.47, -0.155),
    new THREE.Vector2(0.54, -0.125),
    new THREE.Vector2(0.54, 0.125),
    new THREE.Vector2(0.47, 0.155),
    new THREE.Vector2(0.31, 0.14),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 32);
  tireGeo.rotateZ(Math.PI / 2);

  // Concave deep-dish stamped silver steel wheel rim cross-section
  const rimPts = [
    new THREE.Vector2(0.08, -0.05),
    new THREE.Vector2(0.18, -0.05),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.31, 0.125),
    new THREE.Vector2(0.32, 0.14),
    new THREE.Vector2(0.32, -0.14),
    new THREE.Vector2(0.24, -0.08),
    new THREE.Vector2(0.08, -0.05),
  ];
  const rimGeo = new THREE.LatheGeometry(rimPts, 28);
  rimGeo.rotateZ(Math.PI / 2);

  for (const ox of offsets) {
    const tire = new THREE.Mesh(tireGeo, mats.rubberMat);
    tire.position.x = ox;
    tire.castShadow = castShadow;
    tire.receiveShadow = true;
    w.add(tire);

    const rim = new THREE.Mesh(rimGeo, mats.rimMat);
    rim.position.x = ox;
    w.add(rim);
  }

  // Outer raised hubcap + ring of 10 hex lug nuts (facing +X)
  const hubX = isDual ? 0.30 : 0.06;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.14, 16), mats.chassisMat);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = hubX + 0.02;
  w.add(hub);

  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 6), mats.chromeMat);
    nut.rotation.z = Math.PI / 2;
    nut.position.set(hubX + 0.03, Math.cos(ang) * 0.21, Math.sin(ang) * 0.21);
    w.add(nut);
  }
  return w;
}

function buildContainerTruck(
  name: string,
  cx: number,
  cz: number,
  roadY: number,
  facingEast: boolean,
  mats: ReturnType<typeof createTruckMaterials>,
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(cx, roadY, cz);
  g.rotation.y = facingEast ? Math.PI : 0; // Local -X faces forward

  const cabW = 2.48;

  // 1) Full C-channel twin steel chassis frame rails + crossmembers + driveshaft
  for (const rz of [-0.46, 0.46]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(8.55, 0.28, 0.13), mats.chassisMat);
    rail.position.set(0.06, 0.92, rz);
    rail.castShadow = castShadow;
    g.add(rail);
  }
  for (const mx of [-3.6, -1.8, 0.2, 2.2, 4.1]) {
    const xm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.22, 1.04), mats.chassisMat);
    xm.position.set(mx, 0.90, 0);
    g.add(xm);
  }
  const driveshaft = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 4.8, 10), mats.chassisMat);
  driveshaft.rotation.z = Math.PI / 2;
  driveshaft.position.set(0.15, 0.72, 0);
  g.add(driveshaft);

  // Rear axle housings & central differential pumpkins
  for (const ax of [1.78, 3.04]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.18, 10), mats.chassisMat);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(ax, 0.54, 0);
    g.add(axle);
    const diff = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mats.chassisMat);
    diff.position.set(ax, 0.54, 0);
    g.add(diff);
  }

  // 2) Heavy flatbed deck seated flush beneath SHANGHAI_CONTAINERS (local y=1.31 -> world 3.46, container at 3.48)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.38, 0.18, 3.02), mats.deckMat);
  deck.position.set(1.22, 1.22, 0);
  deck.castShadow = castShadow;
  deck.receiveShadow = true;
  g.add(deck);
  for (const side of [-1, 1]) {
    const rub = new THREE.Mesh(new THREE.BoxGeometry(6.42, 0.16, 0.08), mats.chassisMat);
    rub.position.set(1.22, 1.23, side * 1.50);
    g.add(rub);
  }
  for (const bx of [-1.85, 4.22]) {
    for (const bz of [-1.42, 1.42]) {
      const twist = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), mats.twistLockMat);
      twist.position.set(bx, 1.32, bz);
      g.add(twist);
    }
  }
  // Rear bumper & multi-chamber tail-light bar
  const rearBump = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 2.68), mats.chassisMat);
  rearBump.position.set(4.36, 0.80, 0);
  g.add(rearBump);
  for (const side of [-1, 1]) {
    const redL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.30), mats.tailRedMat);
    redL.position.set(4.44, 0.80, side * 1.02);
    g.add(redL);
    const ambL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.14), mats.amberMat);
    ambL.position.set(4.44, 0.80, side * 1.26);
    g.add(ambL);
  }

  // 3) Sculpted Beveled Sinotruk Howo Cab-Over-Engine Body (ZERO raw cube silhouette!)
  const cabShape = new THREE.Shape();
  // Side profile: front faces -X, rear faces +X, bottom around wheel arches
  cabShape.moveTo(-4.36, 1.06);
  cabShape.lineTo(-4.36, 2.18);
  cabShape.lineTo(-4.18, 3.24); // gently sloped aerodynamic A-pillar!
  cabShape.quadraticCurveTo(-4.08, 3.44, -3.86, 3.44);
  cabShape.lineTo(-2.14, 3.44);
  cabShape.quadraticCurveTo(-2.04, 3.44, -2.04, 3.30);
  cabShape.lineTo(-2.04, 1.08);
  cabShape.lineTo(-2.36, 1.08);
  // Real sculpted wheel-arch cutout over front steering wheel!
  cabShape.absarc(-3.08, 0.62, 0.66, 0.25, Math.PI - 0.25, false);
  cabShape.lineTo(-4.36, 1.06);

  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: cabW - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 4,
  });
  cabGeo.translate(0, 0, -(cabW - 0.16) * 0.5);
  const cab = new THREE.Mesh(cabGeo, mats.cabPaintMat);
  cab.castShadow = castShadow;
  cab.receiveShadow = true;
  g.add(cab);

  // Dark inner wheel-well arch liners + black molded fender arch lips
  for (const side of [-1, 1]) {
    const flare = new THREE.Mesh(
      new THREE.TorusGeometry(0.67, 0.065, 8, 22, Math.PI * 0.88),
      mats.chassisMat
    );
    flare.position.set(-3.08, 0.64, side * (cabW * 0.5 - 0.02));
    flare.rotation.z = Math.PI * 0.06;
    g.add(flare);

    // Molded dark recessed step-well backing housing + twin perforated aluminum tread steps
    const stepWell = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.22), mats.chassisMat);
    stepWell.position.set(-3.98, 0.80, side * (cabW * 0.5 - 0.14));
    g.add(stepWell);
    for (const sy of [0.60, 0.88]) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.12), mats.alumMat);
      step.position.set(-3.98, sy, side * (cabW * 0.5 - 0.01));
      g.add(step);
    }
    // Side door window framed by thin dark rubber weather-strip seal
    const wFrame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.86, 0.04), mats.grilleMat);
    wFrame.position.set(-3.56, 2.74, side * (cabW * 0.5 - 0.01));
    g.add(wFrame);
    const wGlass = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.76, 0.05), mats.glassMat);
    wGlass.position.set(-3.56, 2.74, side * (cabW * 0.5));
    g.add(wGlass);
    // Physical door seam cutline & black vertical door pull handle
    const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.016, 1.85, 0.025), mats.grilleMat);
    doorSeam.position.set(-2.90, 2.02, side * (cabW * 0.5 + 0.008));
    g.add(doorSeam);
    const handlePocket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.03), mats.grilleMat);
    handlePocket.position.set(-3.04, 1.72, side * (cabW * 0.5 + 0.012));
    g.add(handlePocket);
    // Amber door side turn indicator
    const amb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.04), mats.amberMat);
    amb.position.set(-2.34, 1.54, side * (cabW * 0.5 + 0.02));
    g.add(amb);
  }

  // Swept aerodynamic roof deflector fairing matching reference photo ("中国重汽")
  const fairShape = new THREE.Shape();
  fairShape.moveTo(-3.96, 3.44);
  fairShape.quadraticCurveTo(-3.18, 4.38, -2.06, 4.44);
  fairShape.lineTo(-2.06, 3.44);
  fairShape.closePath();
  const fairGeo = new THREE.ExtrudeGeometry(fairShape, {
    depth: cabW - 0.24,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  fairGeo.translate(0, 0, -(cabW - 0.24) * 0.5);
  const fairing = new THREE.Mesh(fairGeo, mats.cabPaintMat);
  fairing.castShadow = castShadow;
  g.add(fairing);

  // Exact quadratic curve tangent & outward normal at t=0.45 (+bevel 0.04 + 0.015 clearance)
  const fairDec = new THREE.Mesh(new THREE.PlaneGeometry(1.70, 0.50), mats.fairingDecalMat);
  fairDec.position.set(-3.22, 4.16, 0);
  fairDec.rotation.order = 'YXZ';
  fairDec.rotation.y = -Math.PI / 2;
  fairDec.rotation.x = -1.04;
  g.add(fairDec);

  // Sloped panoramic dark tinted windshield + weather-strip gasket + wipers + interior seats!
  const wsGasket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.04, cabW - 0.18), mats.grilleMat);
  wsGasket.position.set(-4.33, 2.74, 0);
  wsGasket.rotation.z = -0.16;
  g.add(wsGasket);
  const wsGlass = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.94, cabW - 0.28), mats.glassMat);
  wsGlass.position.set(-4.34, 2.74, 0);
  wsGlass.rotation.z = -0.16;
  g.add(wsGlass);
  // Twin wipers resting at windshield cowl
  for (const wz of [-0.52, 0.44]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.032, 0.72), mats.grilleMat);
    wiper.position.set(-4.44, 2.34, wz);
    wiper.rotation.x = 0.18;
    g.add(wiper);
  }
  // Contoured interior seats & steering wheel silhouetted behind tinted glass
  for (const sz of [-0.62, 0.62]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.48), mats.chassisMat);
    seat.position.set(-3.98, 2.52, sz);
    g.add(seat);
    const headrest = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.26, 10), mats.chassisMat);
    headrest.rotation.x = Math.PI / 2;
    headrest.position.set(-3.98, 2.94, sz);
    g.add(headrest);
  }

  // Front fascia: recessed multi-slat radiator grille, chrome eyebrow, Sinotruk triangle emblem
  const grilleRecess = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.58, 1.48), mats.grilleMat);
  grilleRecess.position.set(-4.40, 1.56, 0);
  g.add(grilleRecess);
  for (let s = 0; s < 3; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.048, 1.38), mats.bumperMat);
    slat.position.set(-4.42, 1.38 + s * 0.17, 0);
    g.add(slat);
  }
  const chromeBrow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 1.50), mats.chromeMat);
  chromeBrow.position.set(-4.42, 1.88, 0);
  g.add(chromeBrow);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 3), mats.chromeMat);
  badge.rotation.z = Math.PI / 2;
  badge.position.set(-4.44, 2.02, 0);
  g.add(badge);

  // Heavy wrap-around contoured front bumper + blue Shanghai license plate + fog lights
  const bumpShape = new THREE.Shape();
  bumpShape.moveTo(-4.52, 0.54);
  bumpShape.lineTo(-4.52, 1.00);
  bumpShape.quadraticCurveTo(-4.48, 1.08, -4.34, 1.08);
  bumpShape.lineTo(-4.18, 1.08);
  bumpShape.lineTo(-4.18, 0.52);
  bumpShape.closePath();
  const bumpGeo = new THREE.ExtrudeGeometry(bumpShape, {
    depth: cabW + 0.04,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  bumpGeo.translate(0, 0, -(cabW + 0.04) * 0.5);
  const bumper = new THREE.Mesh(bumpGeo, mats.bumperMat);
  bumper.castShadow = castShadow;
  g.add(bumper);

  // Recessed lower bumper air intake slot under license plate
  const lowIntake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 1.32), mats.grilleMat);
  lowIntake.position.set(-4.54, 0.60, 0);
  g.add(lowIntake);

  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.20), mats.plateMat);
  plate.position.set(-4.58, 0.84, 0);
  plate.rotation.y = -Math.PI / 2;
  g.add(plate);

  // Stacked vertical chrome-bezel crystal headlight pods + corner air gills + round fog lights
  for (const side of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.50, 0.34), mats.chassisMat);
    bezel.position.set(-4.42, 1.46, side * 1.04);
    g.add(bezel);
    const lensHi = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.20, 0.28), mats.headlightMat);
    lensHi.position.set(-4.43, 1.56, side * 1.04);
    g.add(lensHi);
    const lensDiv = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.28), mats.chromeMat);
    lensDiv.position.set(-4.435, 1.44, side * 1.04);
    g.add(lensDiv);
    const lensAmb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.28), mats.amberMat);
    lensAmb.position.set(-4.43, 1.33, side * 1.04);
    g.add(lensAmb);
    // Vertical dark aerodynamic corner wind-deflector gill flanking the grille
    const gill = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.14), mats.grilleMat);
    gill.position.set(-4.42, 1.94, side * 1.12);
    g.add(gill);
    const fogRing = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.05, 14), mats.chromeMat);
    fogRing.rotation.z = Math.PI / 2;
    fogRing.position.set(-4.55, 0.76, side * 0.94);
    g.add(fogRing);
    const fogLens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12), mats.headlightMat);
    fogLens.rotation.z = Math.PI / 2;
    fogLens.position.set(-4.55, 0.76, side * 0.94);
    g.add(fogLens);
  }

  // Commercial dual-arm steel tubular side mirrors + front curb mirror
  for (const side of [-1, 1]) {
    const arm = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.18, 3.06, side * (cabW * 0.5)),
      new THREE.Vector3(-4.34, 3.06, side * (cabW * 0.5 + 0.36)),
      new THREE.Vector3(-4.34, 2.28, side * (cabW * 0.5 + 0.36)),
      new THREE.Vector3(-4.18, 2.28, side * (cabW * 0.5)),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(arm, 14, 0.024, 6, false), mats.chassisMat));
    const mMain = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.20), mats.chassisMat);
    mMain.position.set(-4.34, 2.78, side * (cabW * 0.5 + 0.38));
    g.add(mMain);
    const mSub = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.20, 0.18), mats.chassisMat);
    mSub.position.set(-4.34, 2.38, side * (cabW * 0.5 + 0.38));
    g.add(mSub);
  }
  const curbArm = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.16, 3.30, cabW * 0.44),
    new THREE.Vector3(-4.54, 3.34, cabW * 0.5 + 0.14),
    new THREE.Vector3(-4.56, 3.16, cabW * 0.5 + 0.14),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curbArm, 10, 0.018, 6, false), mats.chassisMat));
  const curbMirror = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), mats.chassisMat);
  curbMirror.position.set(-4.56, 3.14, cabW * 0.5 + 0.14);
  g.add(curbMirror);

  // 4) Closed Red-Framed Side Underrun Safety Guard (matches reference photo cleanly!)
  for (const side of [-1, 1]) {
    const bz = side * 1.36;
    // Closed rectangular industrial-red outer border posts (no dangling stubs!)
    for (const bx of [-1.42, -0.35, 0.72]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.05), mats.redBarMat);
      post.position.set(bx, 0.67, bz);
      g.add(post);
      // Black steel mounting bracket hanger connecting neatly up to flatbed underside
      const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.06), mats.chassisMat);
      hanger.position.set(bx, 1.00, bz - side * 0.06);
      g.add(hanger);
    }
    for (const by of [0.47, 0.87]) {
      const redRail = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.06, 0.05), mats.redBarMat);
      redRail.position.set(-0.35, by, bz);
      g.add(redRail);
    }
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.075, 0.045), mats.alumMat);
    midBar.position.set(-0.35, 0.67, bz + side * 0.01);
    g.add(midBar);
  }

  // Ribbed aluminum fuel tank tucked neatly inboard inside chassis frame & underrun bar
  const fuel = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.48, 0.50), mats.alumMat);
  fuel.position.set(-0.26, 0.72, -0.92);
  g.add(fuel);
  for (const sx of [-0.62, 0.10]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.51, 0.53), mats.chassisMat);
    strap.position.set(sx, 0.72, -0.92);
    g.add(strap);
  }
  const airTank = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.90, 14), mats.chassisMat);
  airTank.rotation.z = Math.PI / 2;
  airTank.position.set(-0.42, 0.76, 0.90);
  g.add(airTank);

  // Rear molded tandem axle fender arcs & rubber mudflaps
  for (const side of [-1, 1]) {
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.78), mats.rubberMat);
    flap.position.set(3.64, 0.44, side * 1.05);
    g.add(flap);
    const mudCover = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.07, 0.84), mats.chassisMat);
    mudCover.position.set(2.41, 1.12, side * 1.05);
    g.add(mudCover);
  }

  // 5) Photorealistic Commercial Wheels (LatheGeometry radial tires + deep-dish rims + 10 lug nuts)
  const wheelY = 0.54;
  const wheelSpecs: Array<{ x: number; z: number; dual: boolean }> = [
    { x: -3.08, z: -1.16, dual: false },
    { x: -3.08, z: 1.16, dual: false },
    { x: 1.78, z: -1.04, dual: true },
    { x: 1.78, z: 1.04, dual: true },
    { x: 3.04, z: -1.04, dual: true },
    { x: 3.04, z: 1.04, dual: true },
  ];
  for (const ws of wheelSpecs) {
    const wheel = createHeavyWheel(mats, ws.dual, castShadow);
    wheel.rotation.y = ws.z > 0 ? -Math.PI / 2 : Math.PI / 2;
    wheel.position.set(ws.x, wheelY, ws.z);
    g.add(wheel);
  }

  return g;
}

// ============================================================================
// PUBLIC BUILD & STRIP EXPORTS
// ============================================================================

export function buildShanghaiVehicles(aniso: number, castShadow: boolean): THREE.Group {
  const root = new THREE.Group();
  root.name = 'shanghai_vehicles';

  // 1) Stealth Attack Submarine (1 unit, bow facing -Z north)
  root.add(buildSubmarine(aniso, castShadow));

  // 2) Center-Console Harbor Boats (2 units)
  const boatMats = createBoatMaterials(aniso);
  root.add(buildHarborBoat('boat_west', -51.55, -14.63, 0, boatMats, castShadow));
  root.add(buildHarborBoat('boat_mid', -29.24, -0.09, -Math.PI / 2, boatMats, castShadow));

  // 3) Sinotruk Howo Cab-Over Flatbed Container Trucks (2 units)
  const truckMats = createTruckMaterials(aniso);
  root.add(buildContainerTruck('truck_mid', 10.10, 17.65, 2.15, false, truckMats, castShadow));
  root.add(buildContainerTruck('truck_south', 30.02, 68.56, 2.15, true, truckMats, castShadow));

  return root;
}

function inBox(
  x: number, y: number, z: number,
  x0: number, x1: number, y0: number, y1: number, z0: number, z1: number
): boolean {
  return x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
}

function isRoadUv(u: number, v: number): boolean {
  return u >= 0.002 && u <= 0.285 && v >= 0.432 && v <= 0.573;
}

function isSubmarineUv(u: number, v: number): boolean {
  return u >= 0.27 && u <= 0.56 && v >= 0.72 && v <= 1.00;
}

function isBoatUv(u: number, v: number): boolean {
  return u >= 0.85 && u <= 1.00 && v >= 0.72 && v <= 0.87;
}

export function stripClassicVehicleTriangles(
  srcGeo: THREE.BufferGeometry,
  worldMatrix: THREE.Matrix4
): THREE.BufferGeometry {
  const pos = srcGeo.getAttribute('position');
  const uv = srcGeo.getAttribute('uv');
  const idx = srcGeo.getIndex();
  if (!pos || !uv || !idx) return srcGeo.clone();

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();

  const kept: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const i0 = idx.getX(i);
    const i1 = idx.getX(i + 1);
    const i2 = idx.getX(i + 2);

    const cu = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
    const cv = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;

    va.fromBufferAttribute(pos, i0).applyMatrix4(worldMatrix);
    vb.fromBufferAttribute(pos, i1).applyMatrix4(worldMatrix);
    vc.fromBufferAttribute(pos, i2).applyMatrix4(worldMatrix);
    const cx = (va.x + vb.x + vc.x) / 3;
    const cy = (va.y + vb.y + vc.y) / 3;
    const cz = (va.z + vb.z + vc.z) / 3;

    if (isSubmarineUv(cu, cv) && inBox(cx, cy, cz, -13.6, -1.6, -1.0, 17.2, -112.2, -46.4)) {
      continue;
    }

    if (
      isBoatUv(cu, cv) &&
      (inBox(cx, cy, cz, -54.5, -48.6, 0.4, 4.9, -20.3, -9.0) ||
        inBox(cx, cy, cz, -34.9, -23.6, 0.4, 4.9, -3.1, 2.9))
    ) {
      continue;
    }

    if (!isRoadUv(cu, cv)) {
      const inTruckMid = inBox(cx, cy, cz, 5.55, 14.66, 2.165, 6.02, 15.82, 19.52);
      const inTruckSouth = inBox(cx, cy, cz, 25.46, 34.58, 2.165, 6.02, 66.70, 70.39);
      if (inTruckMid || inTruckSouth) {
        continue;
      }
    }

    kept.push(i0, i1, i2);
  }

  const out = srcGeo.clone();
  out.setIndex(kept);
  return out;
}
