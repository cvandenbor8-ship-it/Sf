import * as THREE from 'three';

export type GarageDoorStyle = 'anthraciteDouble' | 'royalBlueSingle';

export interface GarageDoorSpec {
  id: string;
  cx: number;
  minY: number;
  cz: number;
  width: number;
  height: number;
  depth: number;
  rotY: number; // local +Z is primary front face
  doubleSided: boolean;
  recessedOffset?: number; // shifts single-sided recessed doors forward along +normal so backing never clips
  style: GarageDoorStyle;
  uvTile: 'shutter' | 'doubleDoor';
}

/**
 * Complete UV-verified inventory of Shanghai garage doors:
 * - 8 rolling-shutter bays (10 faces, 22 exact triangles in u:[0.289..0.420], v:[0.438..0.569])
 *   -> styled after the royal-cobalt blue vertical-ribbed garage door reference.
 * - 4 closed recessed double doors (10 exact triangles in u:[0.715..0.846], v:[0.722..0.853])
 *   -> styled after the anthracite slate-grey double side-hinged door with lever handle.
 */
export const SHANGHAI_GARAGE_DOORS: GarageDoorSpec[] = [
  // === 8 Rolling-Shutter Garage Bays -> Royal Cobalt Blue Vertical-Ribbed ===
  { id: 'mid-north', cx: 17.78, minY: 2.51, cz: -1.52, width: 5.08, height: 4.06, depth: 0.16, rotY: 0, doubleSided: true, style: 'royalBlueSingle', uvTile: 'shutter' },
  { id: 'east-truck', cx: 33.02, minY: 2.51, cz: 10.82, width: 5.08, height: 4.06, depth: 0.34, rotY: 0, doubleSided: true, style: 'royalBlueSingle', uvTile: 'shutter' },
  { id: 'mid-south', cx: 22.86, minY: 2.51, cz: 29.82, width: 5.08, height: 4.06, depth: 0.34, rotY: Math.PI, doubleSided: true, style: 'royalBlueSingle', uvTile: 'shutter' },
  { id: 'se-side', cx: 37.08, minY: 2.15, cz: 63.5, width: 5.08, height: 4.06, depth: 0.16, rotY: -Math.PI * 0.5, doubleSided: false, style: 'royalBlueSingle', uvTile: 'shutter' },
  { id: 'east-depot', cx: 42.16, minY: 2.51, cz: 48.26, width: 5.08, height: 3.71, depth: 0.16, rotY: -Math.PI * 0.5, doubleSided: false, style: 'royalBlueSingle', uvTile: 'shutter' },
  { id: 'south-1', cx: 27.94, minY: 2.15, cz: 77.72, width: 5.08, height: 4.06, depth: 0.16, rotY: Math.PI, doubleSided: false, style: 'royalBlueSingle', uvTile: 'shutter' },
  { id: 'south-2', cx: 17.78, minY: 2.15, cz: 77.72, width: 5.08, height: 4.06, depth: 0.16, rotY: Math.PI, doubleSided: false, style: 'royalBlueSingle', uvTile: 'shutter' },
  { id: 'south-3', cx: 7.62, minY: 2.15, cz: 77.72, width: 5.08, height: 4.06, depth: 0.16, rotY: Math.PI, doubleSided: false, style: 'royalBlueSingle', uvTile: 'shutter' },

  // === 4 Closed Recessed Double Doors -> Anthracite Slate-Grey Double Hinged + Lever Handle ===
  // East Quay recessed square doorway (facing +X, exact door in user screenshot)
  { id: 'east-quay-double', cx: 28.96, minY: 2.51, cz: -7.11, width: 4.06, height: 4.06, depth: 0.14, rotY: Math.PI * 0.5, doubleSided: false, recessedOffset: 0.08, style: 'anthraciteDouble', uvTile: 'doubleDoor' },
  // NW recessed bay (facing +X)
  { id: 'nw-double', cx: -30.99, minY: 2.51, cz: -27.94, width: 5.08, height: 4.06, depth: 0.14, rotY: Math.PI * 0.5, doubleSided: false, recessedOffset: 0.08, style: 'anthraciteDouble', uvTile: 'doubleDoor' },
  // Mid-West recessed bay (facing +X)
  { id: 'mid-west-double', cx: -7.62, minY: 2.51, cz: -12.70, width: 5.08, height: 4.06, depth: 0.14, rotY: Math.PI * 0.5, doubleSided: false, recessedOffset: 0.08, style: 'anthraciteDouble', uvTile: 'doubleDoor' },
  // SW recessed bay (facing -Z)
  { id: 'sw-double', cx: -27.94, minY: 2.51, cz: 30.99, width: 5.08, height: 4.06, depth: 0.14, rotY: Math.PI, doubleSided: false, recessedOffset: 0.08, style: 'anthraciteDouble', uvTile: 'doubleDoor' },
];

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function finalizeTex(canvas: HTMLCanvasElement, isColor: boolean, aniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates clean, fine powder-coated architectural painted steel PBR textures
 * matching both references (rich royal cobalt blue & slate anthracite grey), with
 * subtle outdoor weathering, contact AO, and crisp micro-stipple — NOT rusty
 * shipping-container blotches.
 */
function createDoorPaintMaterial(style: GarageDoorStyle, aniso: number): THREE.MeshStandardMaterial {
  const w = 1024;
  const h = 1024;
  const [ac, a] = makeCanvas(w, h);
  const [bc, b] = makeCanvas(w, h);
  const [rc, r] = makeCanvas(w, h);

  const isBlue = style === 'royalBlueSingle';
  // Classic Shanghai shutter tone (warm weathered pewter-taupe steel) vs slate anthracite grey
  const baseR = isBlue ? 112 : 76;
  const baseG = isBlue ? 105 : 96;
  const baseB = isBlue ? 91 : 110;
  const seed = isBlue ? 61.3 : 23.9;

  const aImg = a.createImageData(w, h);
  const bImg = b.createImageData(w, h);
  const rImg = r.createImageData(w, h);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  for (let y = 0; y < h; y++) {
    const vn = y / h;
    // Gentle top overhang shadow & light road-splash dust along bottom 14%
    const topShade = vn < 0.055 ? 0.72 + (vn / 0.055) * 0.28 : 1.0;
    const sunFade = Math.max(0, 1 - vn * 2.1) * 0.045;
    const botDust = Math.pow(Math.max(0, (vn - 0.80) / 0.20), 1.6);

    for (let x = 0; x < w; x++) {
      const un = x / w;
      const i = (y * w + x) * 4;

      // Fine powder-coat orange-peel stipple (stronger on anthracite reference!)
      const stipple = hash2(x * 1.13 + seed, y * 1.07 - seed);
      const stipple2 = hash2(Math.floor(x * 0.5) + seed * 2, Math.floor(y * 0.5) - seed);
      const grain = (stipple * 0.65 + stipple2 * 0.35 - 0.5) * (isBlue ? 0.06 : 0.11);

      // Soft low-frequency outdoor tone variation (never blotchy container camo)
      const cloud =
        Math.sin(x * 0.0085 + seed) * Math.cos(y * 0.0075 - seed * 0.5) * 0.5 +
        Math.sin(x * 0.021 - y * 0.015 + seed) * 0.25;

      // Side jamb contact AO
      const edgeDist = Math.min(un, 1 - un);
      const sideAO = edgeDist < 0.024 ? 0.70 + (edgeDist / 0.024) * 0.30 : 1.0;

      // Crisp center split darkening on anthracite double door
      const centerDist = Math.abs(un - 0.5);
      const seamAO = !isBlue && centerDist < 0.009 ? 0.45 + (centerDist / 0.009) * 0.55 : 1.0;

      const shade = topShade * sideAO * seamAO * (1 + grain + cloud * 0.032 - botDust * 0.14);
      let rr = baseR * shade + 24 * sunFade;
      let gg = baseG * shade + 28 * sunFade;
      let bb = baseB * shade + 34 * sunFade;

      // Faint realistic lower sill dust/grime only near the concrete ground
      const dustAmt = botDust * (isBlue ? 0.22 : 0.18);
      rr = rr * (1 - dustAmt) + 124 * dustAmt;
      gg = gg * (1 - dustAmt) + 122 * dustAmt;
      bb = bb * (1 - dustAmt) + 116 * dustAmt;

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      // Crisp fine powder-coat micro-relief
      const bAmp = isBlue ? 24 : 46;
      const bVal = clampByte(128 + (stipple * 0.7 + stipple2 * 0.3 - 0.5) * bAmp + cloud * 8);
      bd[i] = bd[i + 1] = bd[i + 2] = bVal;
      bd[i + 3] = 255;

      // Painted steel roughness (royal blue slight satin sheen, anthracite stippled matte)
      const rBase = isBlue ? 148 : 178;
      const rVal = clampByte(rBase + (1 - stipple) * 26 + botDust * 36);
      rd[i] = rd[i + 1] = rd[i + 2] = rVal;
      rd[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  // Subtle vertical rain runoff under top rail
  for (let i = 0; i < 24; i++) {
    const sx = hash2(seed + i * 2.9, 3.1) * w;
    const sw = 3 + hash2(seed + i, 5.7) * 16;
    const len = h * (0.14 + hash2(seed + i, 8.3) * 0.36);
    const g = a.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, isBlue ? 'rgba(54, 42, 30, 0.20)' : 'rgba(18, 22, 26, 0.16)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    a.fillStyle = g;
    a.fillRect(sx, 0, sw, len);
  }

  // Soft top header shadow & bottom contact AO
  const topAO = a.createLinearGradient(0, 0, 0, 56);
  topAO.addColorStop(0, 'rgba(8, 10, 14, 0.48)');
  topAO.addColorStop(1, 'rgba(8, 10, 14, 0)');
  a.fillStyle = topAO;
  a.fillRect(0, 0, w, 56);

  const botAO = a.createLinearGradient(0, h, 0, h - 58);
  botAO.addColorStop(0, 'rgba(14, 14, 12, 0.50)');
  botAO.addColorStop(1, 'rgba(14, 14, 12, 0)');
  a.fillStyle = botAO;
  a.fillRect(0, h - 58, w, 58);

  // Subtle brushed fingertip smudge behind anthracite lever handle
  if (!isBlue) {
    const hg = a.createRadialGradient(w * 0.455, h * 0.51, 8, w * 0.455, h * 0.51, 68);
    hg.addColorStop(0, 'rgba(20, 24, 28, 0.22)');
    hg.addColorStop(1, 'rgba(20, 24, 28, 0)');
    a.fillStyle = hg;
    a.fillRect(w * 0.36, h * 0.42, 180, 180);
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    bumpMap: finalizeTex(bc, false, aniso),
    bumpScale: isBlue ? 0.025 : 0.042,
    roughnessMap: finalizeTex(rc, false, aniso),
    roughness: isBlue ? 0.78 : 0.72,
    metalness: isBlue ? 0.34 : 0.34,
    envMapIntensity: isBlue ? 0.28 : 0.32,
  });
}

/**
 * Generates weathered off-white/cream painted timber-clad lintel header texture
 * matching the top trim of the royal-blue Hörmann garage door reference.
 */
function createLintelMaterial(aniso: number): THREE.MeshStandardMaterial {
  const w = 512;
  const h = 128;
  const [ac, a] = makeCanvas(w, h);
  const [bc, b] = makeCanvas(w, h);

  a.fillStyle = '#dddcd4';
  a.fillRect(0, 0, w, h);
  b.fillStyle = '#909090';
  b.fillRect(0, 0, w, h);

  // Fine mineral grain & slight dusty top/bottom darkening
  for (let i = 0; i < 3200; i++) {
    const x = hash2(i, 1.3) * w;
    const y = hash2(i, 2.7) * h;
    const v = 195 + hash2(i, 4.1) * 42;
    a.fillStyle = `rgba(${Math.round(v)},${Math.round(v - 2)},${Math.round(v - 6)},0.14)`;
    a.fillRect(x, y, 2, 2);
  }

  // Two crisp horizontal siding plank grooves (matching reference photo lintel!)
  for (const gy of [42, 86]) {
    a.fillStyle = 'rgba(72, 70, 64, 0.35)';
    a.fillRect(0, gy, w, 3);
    a.fillStyle = 'rgba(255, 255, 250, 0.35)';
    a.fillRect(0, gy + 3, w, 2);
    b.fillStyle = 'rgba(40, 40, 40, 0.9)';
    b.fillRect(0, gy, w, 4);
  }

  const botShadow = a.createLinearGradient(0, h, 0, h - 22);
  botShadow.addColorStop(0, 'rgba(30, 32, 36, 0.38)');
  botShadow.addColorStop(1, 'rgba(30, 32, 36, 0)');
  a.fillStyle = botShadow;
  a.fillRect(0, h - 22, w, 22);

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso),
    bumpMap: finalizeTex(bc, false, aniso),
    bumpScale: 0.032,
    roughness: 0.88,
    metalness: 0.04,
    envMapIntensity: 0.18,
  });
}

/**
 * Builds a single-draw-call, razor-sharp 3D trapezoidal corrugated vertical steel
 * door panel with crisp flat & angled normals so sunlight catches every rib edge
 * accurately (matching both reference photos with zero stretched UVs or Z-fighting!).
 */
function buildCorrugatedPanelGeometry(
  width: number,
  height: number,
  ribCount: number,
  ribDepth: number,
  valleyFrac: number,
  bevelFrac: number,
  uvStart = 0,
  uvEnd = 1
): THREE.BufferGeometry {
  // Profile x offsets within one pitch [0..1] -> [flat left, down bevel, valley flat, up bevel, flat right]
  const vStart = 0.5 - valleyFrac * 0.5;
  const vEnd = 0.5 + valleyFrac * 0.5;
  const p0 = Math.max(0.01, vStart - bevelFrac);
  const p3 = Math.min(0.99, vEnd + bevelFrac);

  const profile: Array<[number, number]> = [];
  for (let i = 0; i < ribCount; i++) {
    const pitch = width / ribCount;
    const xBase = -width * 0.5 + i * pitch;
    profile.push([xBase, ribDepth]);
    profile.push([xBase + p0 * pitch, ribDepth]);
    profile.push([xBase + vStart * pitch, 0]);
    profile.push([xBase + vEnd * pitch, 0]);
    profile.push([xBase + p3 * pitch, ribDepth]);
  }
  profile.push([width * 0.5, ribDepth]);

  const positions: number[] = [];
  const uvs: number[] = [];
  const y0 = -height * 0.5;
  const y1 = height * 0.5;

  // Non-indexed quads so every flat/bevel face gets a razor-sharp architectural normal!
  for (let s = 0; s < profile.length - 1; s++) {
    const [xA, zA] = profile[s];
    const [xB, zB] = profile[s + 1];
    const uA = uvStart + ((xA + width * 0.5) / width) * (uvEnd - uvStart);
    const uB = uvStart + ((xB + width * 0.5) / width) * (uvEnd - uvStart);

    // Triangle 1: A0 -> B0 -> B1
    positions.push(xA, y0, zA, xB, y0, zB, xB, y1, zB);
    uvs.push(uA, 0, uB, 0, uB, 1);

    // Triangle 2: A0 -> B1 -> A1
    positions.push(xA, y0, zA, xB, y1, zB, xA, y1, zA);
    uvs.push(uA, 0, uB, 1, uA, 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a rounded pill (stadium) ExtrudeGeometry centered at (0, 0).
 */
function createPillPlateGeometry(width: number, height: number, depth: number, bevel = 0.006): THREE.BufferGeometry {
  const r = width * 0.5;
  const straight = Math.max(0.001, height - width);
  const sh = new THREE.Shape();
  sh.absarc(0, straight * 0.5, r, 0, Math.PI, false);
  sh.absarc(0, -straight * 0.5, r, Math.PI, Math.PI * 2, false);
  sh.closePath();

  const geo = new THREE.ExtrudeGeometry(sh, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 18,
  });
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the sleek, smoothly curved brushed-stainless lever handle & oval escutcheon
 * matching the anthracite double-hinged door reference (zero blocky boxes!).
 */
function buildSmoothLeverHandle(
  steelMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  scale: number
): THREE.Group {
  const g = new THREE.Group();

  // Smooth beveled stadium/pill escutcheon backplate
  const plateGeo = createPillPlateGeometry(0.068 * scale, 0.255 * scale, 0.011 * scale, 0.005 * scale);
  const plate = new THREE.Mesh(plateGeo, steelMat);
  g.add(plate);

  // Subtle recessed mounting screw heads top & bottom
  const screwGeo = new THREE.CylinderGeometry(0.0065 * scale, 0.0065 * scale, 0.006 * scale, 12);
  screwGeo.rotateX(Math.PI * 0.5);
  for (const sy of [0.104 * scale, -0.104 * scale]) {
    const s = new THREE.Mesh(screwGeo, darkMat);
    s.position.set(0, sy, 0.0155 * scale);
    g.add(s);
  }

  // Turned circular spindle collar/boss (LatheGeometry rotated to face +Z)
  const collarPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.025 * scale, 0.0),
    new THREE.Vector2(0.025 * scale, 0.009 * scale),
    new THREE.Vector2(0.020 * scale, 0.015 * scale),
    new THREE.Vector2(0.017 * scale, 0.026 * scale),
    new THREE.Vector2(0.0, 0.026 * scale),
  ];
  const collarGeo = new THREE.LatheGeometry(collarPts, 24);
  collarGeo.rotateX(Math.PI * 0.5);
  const collar = new THREE.Mesh(collarGeo, steelMat);
  collar.position.set(0, 0.042 * scale, 0.014 * scale);
  g.add(collar);

  // Smooth curved ergonomic cylindrical lever handle (sweeps out, bends 90° left across left leaf)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.042 * scale, 0.028 * scale),
    new THREE.Vector3(0, 0.042 * scale, 0.068 * scale),
    new THREE.Vector3(-0.022 * scale, 0.042 * scale, 0.092 * scale),
    new THREE.Vector3(-0.090 * scale, 0.042 * scale, 0.096 * scale),
    new THREE.Vector3(-0.188 * scale, 0.042 * scale, 0.095 * scale),
    new THREE.Vector3(-0.205 * scale, 0.042 * scale, 0.092 * scale),
  ]);
  const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.0155 * scale, 16, false);
  const lever = new THREE.Mesh(tubeGeo, steelMat);
  g.add(lever);

  // Smooth hemispherical tip cap on the lever end
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0155 * scale, 16, 12), steelMat);
  cap.position.set(-0.205 * scale, 0.042 * scale, 0.092 * scale);
  g.add(cap);

  // Euro-profile keyhole cylinder (round upper ring + vertical teardrop slot)
  const cylGeo = new THREE.CylinderGeometry(0.0155 * scale, 0.0155 * scale, 0.008 * scale, 18);
  cylGeo.rotateX(Math.PI * 0.5);
  const cyl = new THREE.Mesh(cylGeo, darkMat);
  cyl.position.set(0, -0.048 * scale, 0.016 * scale);
  g.add(cyl);

  const slotGeo = createPillPlateGeometry(0.016 * scale, 0.044 * scale, 0.007 * scale, 0.002 * scale);
  const slot = new THREE.Mesh(slotGeo, darkMat);
  slot.position.set(0, -0.059 * scale, 0.014 * scale);
  g.add(slot);

  // Tiny inner bright chrome cylinder face & dark keyway slit
  const innerCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0115 * scale, 0.0115 * scale, 0.004 * scale, 16).rotateX(Math.PI * 0.5),
    steelMat
  );
  innerCyl.position.set(0, -0.048 * scale, 0.020 * scale);
  g.add(innerCyl);

  const keySlit = new THREE.Mesh(new THREE.BoxGeometry(0.0035 * scale, 0.022 * scale, 0.003 * scale), darkMat);
  keySlit.position.set(0, -0.051 * scale, 0.022 * scale);
  g.add(keySlit);

  return g;
}

/**
 * Builds the smooth rounded lower-center black lock knob & chrome keyhole above it
 * matching the royal-blue Hörmann garage door reference (zero blocky boxes!).
 */
function buildSmoothBlueDoorLock(
  darkLockMat: THREE.MeshStandardMaterial,
  chromeMat: THREE.MeshStandardMaterial,
  scale: number
): THREE.Group {
  const g = new THREE.Group();

  // Domed circular matte-black rosette collar seated against the vertical ribs
  const knobPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.058 * scale, 0.0),
    new THREE.Vector2(0.058 * scale, 0.016 * scale),
    new THREE.Vector2(0.051 * scale, 0.030 * scale),
    new THREE.Vector2(0.044 * scale, 0.042 * scale),
    new THREE.Vector2(0.038 * scale, 0.054 * scale),
    new THREE.Vector2(0.0, 0.054 * scale),
  ];
  const knobGeo = new THREE.LatheGeometry(knobPts, 28);
  knobGeo.rotateX(Math.PI * 0.5);
  const knob = new THREE.Mesh(knobGeo, darkLockMat);
  g.add(knob);

  // Subtle metallic grip trim ring around the knob cap
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.041 * scale, 0.004 * scale, 10, 28),
    chromeMat
  );
  ring.position.set(0, 0, 0.045 * scale);
  g.add(ring);

  // Smooth pill-shaped horizontal recessed thumb-latch bar on knob face
  const gripGeo = createPillPlateGeometry(0.022 * scale, 0.068 * scale, 0.016 * scale, 0.004 * scale);
  gripGeo.rotateZ(Math.PI * 0.5);
  const grip = new THREE.Mesh(gripGeo, darkLockMat);
  grip.position.set(0, -0.002 * scale, 0.050 * scale);
  g.add(grip);

  // Small brushed chrome keyhole bezel directly above the round knob
  const bezelGeo = createPillPlateGeometry(0.026 * scale, 0.066 * scale, 0.009 * scale, 0.003 * scale);
  const bezel = new THREE.Mesh(bezelGeo, chromeMat);
  bezel.position.set(0, 0.095 * scale, 0.0);
  g.add(bezel);

  const keySlot = new THREE.Mesh(new THREE.BoxGeometry(0.005 * scale, 0.030 * scale, 0.005 * scale), darkLockMat);
  keySlot.position.set(0, 0.095 * scale, 0.012 * scale);
  g.add(keySlot);

  return g;
}

/**
 * Adds a sleek brushed-steel barrel hinge with dark knuckle rings & domed caps.
 */
function buildBarrelHinge(steelMat: THREE.MeshStandardMaterial, darkMat: THREE.MeshStandardMaterial, scale: number): THREE.Group {
  const g = new THREE.Group();
  const r = 0.017 * scale;
  const h = 0.22 * scale;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), steelMat);
  g.add(barrel);

  // Knuckle separation rings
  for (const ry of [-0.042 * scale, 0.042 * scale]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.07, r * 1.07, 0.011 * scale, 14), darkMat);
    ring.position.y = ry;
    g.add(ring);
  }
  // Domed end caps
  for (const sy of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), steelMat);
    cap.position.y = sy * (h * 0.5);
    g.add(cap);
  }
  // Slim mounting strap back toward jamb
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.038 * scale, h * 0.92, 0.012 * scale), steelMat);
  strap.position.set(0, 0, -r * 0.7);
  g.add(strap);
  return g;
}

/**
 * Builds one front-facing detailed garage/double door face (`signZ = +1` or `-1`).
 */
function buildDoorFaceDetail(
  g: THREE.Group,
  spec: GarageDoorSpec,
  signZ: number,
  faceMat: THREE.MeshStandardMaterial,
  frameMat: THREE.MeshStandardMaterial,
  steelMat: THREE.MeshStandardMaterial,
  darkLockMat: THREE.MeshStandardMaterial,
  lintelMat: THREE.MeshStandardMaterial,
  castShadow: boolean
) {
  const w = spec.width;
  const h = spec.height;
  const zSurf = signZ * (spec.depth * 0.5);
  const isBlue = spec.style === 'royalBlueSingle';

  // Local sub-group flipped 180° around Y for rear faces so handles/ribs stay right-handed!
  const fg = new THREE.Group();
  fg.position.z = zSurf;
  if (signZ < 0) fg.rotation.y = Math.PI;
  g.add(fg);

  const frameW = isBlue ? 0.11 : 0.145;
  const frameD = 0.088;
  const lintelH = isBlue ? 0.28 : 0;
  const innerW = w - frameW * 2;
  const innerH = h - frameW - lintelH;
  const panelCenterY = -h * 0.5 + innerH * 0.5 + 0.055;

  // Heavy outer steel perimeter box frame (left jamb, right jamb, top header, bottom rail)
  const jambGeo = new THREE.BoxGeometry(frameW, h - lintelH, frameD);
  for (const sx of [-1, 1]) {
    const jamb = new THREE.Mesh(jambGeo, frameMat);
    jamb.position.set(sx * (w * 0.5 - frameW * 0.5), -lintelH * 0.5, 0.014);
    jamb.castShadow = castShadow;
    jamb.receiveShadow = castShadow;
    fg.add(jamb);
  }
  const topHeader = new THREE.Mesh(new THREE.BoxGeometry(w, frameW, frameD), frameMat);
  topHeader.position.set(0, h * 0.5 - lintelH - frameW * 0.5, 0.014);
  topHeader.castShadow = castShadow;
  topHeader.receiveShadow = castShadow;
  fg.add(topHeader);

  // Clean bottom steel kick rail + dark weather seal strip
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.068, 0.062), frameMat);
  botRail.position.set(0, -h * 0.5 + 0.044, 0.012);
  botRail.receiveShadow = castShadow;
  fg.add(botRail);

  const seal = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.032, 0.046), darkLockMat);
  seal.position.set(0, -h * 0.5 + 0.016, 0.008);
  fg.add(seal);

  if (isBlue) {
    // === Royal-Cobalt Blue Vertical-Ribbed Overhead/Tilt Door (Reference 2) ===
    const panelGeo = buildCorrugatedPanelGeometry(innerW, innerH, 28, 0.034, 0.42, 0.09, 0, 1);
    const panel = new THREE.Mesh(panelGeo, faceMat);
    panel.position.set(0, panelCenterY, -0.002);
    panel.castShadow = castShadow;
    panel.receiveShadow = castShadow;
    fg.add(panel);

    // Crisp weathered white/cream top lintel siding header band above the blue frame
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, lintelH, 0.115), lintelMat);
    lintel.position.set(0, h * 0.5 - lintelH * 0.5, 0.026);
    lintel.castShadow = castShadow;
    lintel.receiveShadow = castShadow;
    fg.add(lintel);

    // Smooth lower-center black lock knob + brushed chrome keyhole
    const lock = buildSmoothBlueDoorLock(darkLockMat, steelMat, 1.32);
    lock.position.set(0, -h * 0.27, 0.026);
    fg.add(lock);
  } else {
    // === Anthracite Slate-Grey Double Side-Hinged Door (Reference 1) ===
    const leafGap = 0.026;
    const leafW = (innerW - leafGap) * 0.5;
    const leafGeoLeft = buildCorrugatedPanelGeometry(leafW, innerH, 9, 0.044, 0.36, 0.08, 0, 0.495);
    const leafGeoRight = buildCorrugatedPanelGeometry(leafW, innerH, 9, 0.044, 0.36, 0.08, 0.505, 1);

    const leftLeaf = new THREE.Mesh(leafGeoLeft, faceMat);
    leftLeaf.position.set(-(leafW * 0.5 + leafGap * 0.5), panelCenterY, -0.004);
    leftLeaf.castShadow = castShadow;
    leftLeaf.receiveShadow = castShadow;
    fg.add(leftLeaf);

    const rightLeaf = new THREE.Mesh(leafGeoRight, faceMat);
    rightLeaf.position.set(leafW * 0.5 + leafGap * 0.5, panelCenterY, -0.004);
    rightLeaf.castShadow = castShadow;
    rightLeaf.receiveShadow = castShadow;
    fg.add(rightLeaf);

    // Thin dark recessed split seam between the two hinged leaves
    const seam = new THREE.Mesh(new THREE.BoxGeometry(leafGap + 0.006, innerH + 0.02, 0.022), darkLockMat);
    seam.position.set(0, panelCenterY, 0.006);
    fg.add(seam);

    // Slim meeting-stile edge bars on both leaves (clean architectural finish)
    for (const sx of [-1, 1]) {
      const stile = new THREE.Mesh(new THREE.BoxGeometry(0.055, innerH, 0.052), frameMat);
      stile.position.set(sx * (leafGap * 0.5 + 0.028), panelCenterY, 0.018);
      stile.receiveShadow = castShadow;
      fg.add(stile);
    }

    // 6 sleek brushed-steel barrel hinges (2 high, 1 low on each outer jamb)
    const hingeYs = [
      panelCenterY + innerH * 0.40,
      panelCenterY + innerH * 0.20,
      panelCenterY - innerH * 0.40,
    ];
    for (const sx of [-1, 1]) {
      for (const hy of hingeYs) {
        const hg = buildBarrelHinge(steelMat, darkLockMat, 1.05);
        hg.position.set(sx * (innerW * 0.5 - 0.006), hy, 0.044);
        fg.add(hg);
      }
    }

    // Smooth curved brushed-stainless lever handle & pill escutcheon on the LEFT leaf
    const leverScale = Math.min(1.22, w / 3.6);
    const lever = buildSmoothLeverHandle(steelMat, darkLockMat, leverScale);
    lever.position.set(-0.18, panelCenterY - innerH * 0.02, 0.042);
    fg.add(lever);
  }
}

/**
 * Builds all 12 upgraded garage & double doors across Shanghai:
 * - 8 rolling-shutter bays -> royal cobalt blue vertical-ribbed Hörmann style
 * - 4 closed recessed double doors -> anthracite slate-grey hinged lever style
 */
export function buildShanghaiGarageDoors(aniso: number, castShadow: boolean): THREE.Group {
  const root = new THREE.Group();
  root.name = 'shanghai_garage_doors';

  const anthraciteMat = createDoorPaintMaterial('anthraciteDouble', aniso);
  const blueMat = createDoorPaintMaterial('royalBlueSingle', aniso);
  const lintelMat = createLintelMaterial(aniso);

  const anthraciteFrameMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d58,
    roughness: 0.74,
    metalness: 0.34,
    envMapIntensity: 0.30,
  });

  const blueFrameMat = new THREE.MeshStandardMaterial({
    color: 0x524c43,
    roughness: 0.78,
    metalness: 0.34,
    envMapIntensity: 0.28,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xbac2c8,
    roughness: 0.32,
    metalness: 0.88,
    envMapIntensity: 0.78,
  });

  const darkLockMat = new THREE.MeshStandardMaterial({
    color: 0x15171a,
    roughness: 0.52,
    metalness: 0.42,
    envMapIntensity: 0.28,
  });

  for (const spec of SHANGHAI_GARAGE_DOORS) {
    const g = new THREE.Group();
    g.name = `garage_${spec.id}`;
    const off = spec.recessedOffset ?? 0;
    const ox = Math.sin(spec.rotY) * off;
    const oz = Math.cos(spec.rotY) * off;
    g.position.set(spec.cx + ox, spec.minY + spec.height * 0.5, spec.cz + oz);
    g.rotation.y = spec.rotY;

    const faceMat = spec.style === 'royalBlueSingle' ? blueMat : anthraciteMat;
    const frameMat = spec.style === 'royalBlueSingle' ? blueFrameMat : anthraciteFrameMat;

    // Solid inner core backing so zero light leaks through the door thickness
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width, spec.height, spec.depth * 0.96),
      frameMat
    );
    backing.castShadow = castShadow;
    backing.receiveShadow = castShadow;
    g.add(backing);

    buildDoorFaceDetail(g, spec, 1, faceMat, frameMat, steelMat, darkLockMat, lintelMat, castShadow);
    if (spec.doubleSided) {
      buildDoorFaceDetail(g, spec, -1, faceMat, frameMat, steelMat, darkLockMat, lintelMat, castShadow);
    }

    root.add(g);
  }

  return root;
}

/**
 * Removes ONLY the exact classic rolling-shutter triangles (22 tris across 8 bays)
 * and closed recessed double-door triangles (10 tris across 4 doors), leaving
 * adjacent walls, open door leaves, and Classic 2004 mode untouched.
 */
export function stripClassicGarageDoorTriangles(
  srcGeo: THREE.BufferGeometry,
  worldMatrix: THREE.Matrix4
): THREE.BufferGeometry {
  const pos = srcGeo.getAttribute('position');
  const uv = srcGeo.getAttribute('uv');
  const idx = srcGeo.getIndex();
  if (!pos || !idx) return srcGeo.clone();

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();

  const isShutterUv = (u: number, v: number) =>
    u >= 0.285 && u <= 0.425 && v >= 0.432 && v <= 0.576;

  const isDoubleDoorUv = (u: number, v: number) =>
    u >= 0.712 && u <= 0.848 && v >= 0.720 && v <= 0.856;

  const matchDoorTile = (v: THREE.Vector3, tile: 'shutter' | 'doubleDoor') => {
    for (const d of SHANGHAI_GARAGE_DOORS) {
      if (d.uvTile !== tile) continue;
      const halfSpan = d.width * 0.5 + 0.14;
      const halfThick = d.depth * 0.5 + 0.24;
      const alongZ = Math.abs(Math.sin(d.rotY)) > 0.7;
      const dx = Math.abs(v.x - d.cx);
      const dz = Math.abs(v.z - d.cz);
      const hitXZ = alongZ ? dx <= halfThick && dz <= halfSpan : dx <= halfSpan && dz <= halfThick;
      if (hitXZ && v.y >= d.minY - 0.08 && v.y <= d.minY + d.height + 0.08) return true;
    }
    return false;
  };

  const kept: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const i0 = idx.getX(i);
    const i1 = idx.getX(i + 1);
    const i2 = idx.getX(i + 2);
    va.fromBufferAttribute(pos, i0).applyMatrix4(worldMatrix);
    vb.fromBufferAttribute(pos, i1).applyMatrix4(worldMatrix);
    vc.fromBufferAttribute(pos, i2).applyMatrix4(worldMatrix);

    if (uv) {
      const cu = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
      const cv = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
      if (
        isShutterUv(cu, cv) &&
        matchDoorTile(va, 'shutter') &&
        matchDoorTile(vb, 'shutter') &&
        matchDoorTile(vc, 'shutter')
      ) {
        continue;
      }
      if (
        isDoubleDoorUv(cu, cv) &&
        matchDoorTile(va, 'doubleDoor') &&
        matchDoorTile(vb, 'doubleDoor') &&
        matchDoorTile(vc, 'doubleDoor')
      ) {
        continue;
      }
    }
    kept.push(i0, i1, i2);
  }

  const out = srcGeo.clone();
  out.setIndex(kept);
  return out;
}
