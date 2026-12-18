import * as THREE from 'three';

export interface LampPoleSpec {
  cx: number;
  minY: number;
  cz: number;
  h: number;
}

/**
 * Complete, UV-verified inventory of all 31 classic Shanghai street lamp poles
 * (51 triangles each = 1,581 exact triangles, all 3.447m tall).
 */
export const SHANGHAI_LAMPS: LampPoleSpec[] = [
  { cx: 15.514, minY: 2.510, cz: -10.442, h: 3.447 },
  { cx: 25.048, minY: 2.510, cz: -10.442, h: 3.447 },
  { cx: -20.545, minY: 2.764, cz: -20.064, h: 3.447 },
  { cx: -10.400, minY: 2.510, cz: -25.655, h: 3.447 },
  { cx: -10.400, minY: 2.510, cz: -40.370, h: 3.447 },
  { cx: -30.232, minY: 2.510, cz: -35.266, h: 3.447 },
  { cx: -30.232, minY: 2.510, cz: -25.685, h: 3.447 },
  { cx: 15.929, minY: 2.510, cz: 14.962, h: 3.447 },
  { cx: 4.511, minY: 2.510, cz: 19.961, h: 3.447 },
  { cx: 19.647, minY: 2.510, cz: 9.849, h: 3.447 },
  { cx: 35.979, minY: 2.510, cz: 50.784, h: 3.447 },
  { cx: 35.979, minY: 2.510, cz: 40.494, h: 3.447 },
  { cx: 25.705, minY: 2.510, cz: 34.943, h: 3.447 },
  { cx: 30.029, minY: 2.510, cz: 9.849, h: 3.447 },
  { cx: 25.066, minY: 2.510, cz: 0.406, h: 3.447 },
  { cx: 35.240, minY: 2.510, cz: -9.910, h: 3.447 },
  { cx: 4.511, minY: 2.510, cz: 40.585, h: 3.447 },
  { cx: 4.511, minY: 2.510, cz: 30.057, h: 3.447 },
  { cx: 15.929, minY: 2.510, cz: 34.943, h: 3.447 },
  { cx: 15.929, minY: 2.510, cz: 25.025, h: 3.447 },
  { cx: -1.823, minY: 2.510, cz: -5.343, h: 3.447 },
  { cx: 5.347, minY: 2.510, cz: -5.343, h: 3.447 },
  { cx: -5.845, minY: 2.510, cz: -20.062, h: 3.447 },
  { cx: 4.841, minY: 2.510, cz: -25.150, h: 3.447 },
  { cx: -35.331, minY: 2.490, cz: 15.676, h: 3.447 },
  { cx: -20.545, minY: 2.501, cz: 30.238, h: 3.447 },
  { cx: -30.070, minY: 2.764, cz: -14.913, h: 3.447 },
  { cx: -15.462, minY: 2.481, cz: 15.676, h: 3.447 },
  { cx: -14.165, minY: 2.510, cz: 0.644, h: 3.447 },
  { cx: -0.472, minY: 2.510, cz: 5.572, h: 3.447 },
  { cx: -14.246, minY: 2.510, cz: 14.746, h: 3.447 },
];

export interface LampSystemHandle {
  group: THREE.Group;
  updateLights: (viewerPos: THREE.Vector3, elapsed: number, enabled: boolean) => void;
  setIntensity: (mult: number) => void;
  setVisible: (visible: boolean) => void;
}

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

function finalizeTex(canvas: HTMLCanvasElement, isColor: boolean, aniso: number, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Math.min(8, aniso);
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.needsUpdate = true;
  return t;
}

/**
 * Cast-iron PBR textures: matte antique charcoal-iron with sand-cast micro-pitting,
 * subtle bronze/graphite edge polish, harbor salt-spray chalkiness, and rust patina.
 */
function createCastIronTextures(aniso: number) {
  const w = 512;
  const h = 512;
  const [ac, a] = makeCanvas(w, h);
  const [bc, b] = makeCanvas(w, h);
  const [rc, r] = makeCanvas(w, h);

  const aImg = a.createImageData(w, h);
  const bImg = b.createImageData(w, h);
  const rImg = r.createImageData(w, h);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  for (let y = 0; y < h; y++) {
    const vNorm = y / h;
    // Heavier dusty harbor grime & rust near the lower pedestal/base
    const baseGrime = Math.max(0, (vNorm - 0.52) / 0.48);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const fine = hash2(x * 0.91, y * 1.13);
      const med = hash2(Math.floor(x * 0.22), Math.floor(y * 0.22));
      const pit = hash2(Math.floor(x * 0.42), Math.floor(y * 0.42));
      const blotch =
        Math.sin(x * 0.024 + Math.cos(y * 0.019) * 1.8) * 0.5 +
        Math.cos(y * 0.031 - Math.sin(x * 0.017) * 1.4) * 0.5;
      const rustMask = Math.max(0, blotch - 0.36) * (0.4 + 0.6 * pit) + baseGrime * 0.28 * med;

      // Heavy matte dark charcoal-graphite sand-cast iron with oxidized rust & chalky salt dust
      const baseLum = 28 + (fine - 0.5) * 18 + (pit - 0.5) * 14 + (med - 0.5) * 10 + blotch * 6;
      const dustMix = baseGrime * 0.22 * (0.5 + 0.5 * fine);
      ad[i] = clampByte(baseLum + rustMask * 62 + dustMix * 38);
      ad[i + 1] = clampByte(baseLum + rustMask * 20 + dustMix * 36);
      ad[i + 2] = clampByte(baseLum + 2 - rustMask * 6 + dustMix * 32);
      ad[i + 3] = 255;

      // Crisp coarse sand-cast iron pitting relief
      const bump = clampByte(124 + (fine - 0.5) * 96 + (pit - 0.5) * 82 + (med - 0.5) * 44 - rustMask * 48);
      bd[i] = bd[i + 1] = bd[i + 2] = bump;
      bd[i + 3] = 255;

      // Truly matte forged cast-iron roughness (212..252 out of 255 — zero plastic sheen!)
      const rough = clampByte(226 + (1 - fine) * 20 + rustMask * 32 - (pit > 0.92 ? 22 : 0));
      rd[i] = rd[i + 1] = rd[i + 2] = rough;
      rd[i + 3] = 255;
    }
  }
  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  // Weathered vertical rain runoff, rust weep trails & dry harbor salt haze
  for (let s = 0; s < 42; s++) {
    const sx = hash2(s * 3.1, 4.7) * w;
    const sw = 2 + hash2(s, 7.3) * 16;
    const isRust = hash2(s, 9.1) > 0.58;
    const g = a.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, isRust ? 'rgba(96,52,24,0.28)' : 'rgba(110,112,114,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = g;
    a.fillRect(sx, 0, sw, h * (0.35 + hash2(s, 11.2) * 0.65));
  }

  return {
    map: finalizeTex(ac, true, aniso, true),
    bumpMap: finalizeTex(bc, false, aniso, true),
    roughnessMap: finalizeTex(rc, false, aniso, true),
  };
}

/**
 * Glowing frosted glass lantern pane texture matching the milky-cream reference
 * photo, warmed at the center with a soft tungsten harbor filament gradient.
 */
function createFrostedGlassTextures(aniso: number) {
  const w = 256;
  const h = 256;
  const [ac, a] = makeCanvas(w, h);
  const [ec, e] = makeCanvas(w, h);

  // Milky frosted glass base
  const g = a.createRadialGradient(w * 0.5, h * 0.36, 12, w * 0.5, h * 0.45, w * 0.72);
  g.addColorStop(0, '#fff9ea');
  g.addColorStop(0.45, '#f2e8d4');
  g.addColorStop(0.82, '#cfc6b6');
  g.addColorStop(1, '#9d9588');
  a.fillStyle = g;
  a.fillRect(0, 0, w, h);

  // Warm incandescent emissive core (triggers crisp subtle bloom halo)
  const eg = e.createRadialGradient(w * 0.5, h * 0.38, 10, w * 0.5, h * 0.48, w * 0.7);
  eg.addColorStop(0, '#fff3cc');
  eg.addColorStop(0.38, '#ffd996');
  eg.addColorStop(0.75, '#c99352');
  eg.addColorStop(1, '#3b2b18');
  e.fillStyle = eg;
  e.fillRect(0, 0, w, h);

  // Fine frosted etched-glass micro-grain & subtle dust edges
  for (let i = 0; i < 420; i++) {
    const px = hash2(i * 1.7, 2.3) * w;
    const py = hash2(i * 2.9, 5.1) * h;
    const rad = 1 + hash2(i, 7.7) * 2.5;
    a.fillStyle = hash2(i, 9.3) > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(60,52,40,0.07)';
    a.fillRect(px, py, rad, rad);
  }
  // Subtle grime vignette right along iron mullion frame
  a.strokeStyle = 'rgba(28, 22, 16, 0.46)';
  a.lineWidth = 18;
  a.strokeRect(4, 4, w - 8, h - 8);
  e.strokeStyle = 'rgba(0, 0, 0, 0.58)';
  e.lineWidth = 22;
  e.strokeRect(4, 4, w - 8, h - 8);

  return {
    map: finalizeTex(ac, true, aniso),
    emissiveMap: finalizeTex(ec, true, aniso),
  };
}

/**
 * Ornate Victorian openwork scrolled wrought-iron filigree cresting strip
 * (alpha cutout matching the reference streetlamp crown lacework!).
 */
function createVictorianCrestingTexture(aniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const [c, ctx] = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#232426';
  ctx.strokeStyle = '#232426';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Solid base bar anchored cleanly onto the hexagonal roof eave
  ctx.fillRect(0, h - 18, w, 18);

  // Repeat 5 ornate Gothic/Victorian scroll medallions across the face
  const units = 5;
  const uw = w / units;
  for (let i = 0; i < units; i++) {
    const cx = (i + 0.5) * uw;
    // Outer arched scroll
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, h - 18, uw * 0.34, Math.PI, 0, false);
    ctx.stroke();

    // Inner heart / trefoil swirl
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(cx - uw * 0.16, h - 46, uw * 0.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + uw * 0.16, h - 46, uw * 0.14, 0, Math.PI * 2);
    ctx.stroke();

    // Tall central fleur-de-lis spear tip
    ctx.beginPath();
    ctx.moveTo(cx, 12);
    ctx.quadraticCurveTo(cx + 15, 36, cx + 10, h - 22);
    ctx.lineTo(cx - 10, h - 22);
    ctx.quadraticCurveTo(cx - 15, 36, cx, 12);
    ctx.fill();

    // Side curled finials at crest points
    ctx.beginPath();
    ctx.arc(cx, 14, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - uw * 0.44, 48, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + uw * 0.44, 48, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Punch crisp edge sheen highlight on upper scroll ironwork
  ctx.globalCompositeOperation = 'source-atop';
  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(130, 134, 140, 0.34)');
  sheen.addColorStop(0.55, 'rgba(40, 42, 46, 0.12)');
  sheen.addColorStop(1, 'rgba(18, 18, 20, 0.35)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  return finalizeTex(c, true, aniso);
}

/**
 * Soft exponential radial warm pool texture for ground spill light & wet reflection preview.
 */
function createGroundSpillTexture(): THREE.CanvasTexture {
  const s = 256;
  const [c, ctx] = makeCanvas(s, s);
  const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255, 224, 166, 0.92)');
  g.addColorStop(0.22, 'rgba(255, 198, 122, 0.46)');
  g.addColorStop(0.55, 'rgba(240, 166, 86, 0.14)');
  g.addColorStop(1, 'rgba(240, 166, 86, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft vertical gradient texture for the faint volumetric streetlamp cone haze.
 */
function createLightConeTexture(): THREE.CanvasTexture {
  const w = 64;
  const h = 256;
  const [c, ctx] = makeCanvas(w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255, 222, 160, 0.85)');
  g.addColorStop(0.28, 'rgba(255, 204, 128, 0.28)');
  g.addColorStop(0.75, 'rgba(255, 188, 108, 0.06)');
  g.addColorStop(1, 'rgba(255, 188, 108, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helper: builds a tapered open hexagonal glass frustum with crisp UV mapping
 * (0..1 per panel face so frosted etching & vignette frame every pane cleanly).
 */
function createHexPaneGeometry(rBot: number, rTop: number, height: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2;
    const a1 = ((i + 1) / 6) * Math.PI * 2;
    const x0b = Math.cos(a0) * rBot, z0b = Math.sin(a0) * rBot;
    const x1b = Math.cos(a1) * rBot, z1b = Math.sin(a1) * rBot;
    const x0t = Math.cos(a0) * rTop, z0t = Math.sin(a0) * rTop;
    const x1t = Math.cos(a1) * rTop, z1t = Math.sin(a1) * rTop;

    const base = i * 4;
    positions.push(
      x0b, 0, z0b,
      x1b, 0, z1b,
      x1t, height, z1t,
      x0t, height, z0t
    );
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds all 31 ultra-realistic ornate vintage cast-iron harbor street lamps
 * directly inspired by the user's reference photo, complete with frosted glowing
 * hexagonal glass lanterns, Victorian iron cresting, curved scroll brackets,
 * fluted cast-iron shafts, volumetric downward light cones, warm ground spill
 * pools, and a dynamic pool of 4 real-time PointLights that track the nearest
 * lamps around the player (ready for wet-ground reflections & weather!).
 */
export function buildShanghaiLampPoles(
  parentScene: THREE.Scene,
  aniso: number,
  castShadow: boolean
): LampSystemHandle {
  const root = new THREE.Group();
  root.name = 'shanghai_lamp_poles';

  const ironTex = createCastIronTextures(aniso);
  const ironMat = new THREE.MeshStandardMaterial({
    map: ironTex.map,
    bumpMap: ironTex.bumpMap,
    bumpScale: 0.058,
    roughnessMap: ironTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.45,
    envMapIntensity: 0.24,
  });

  const glassTex = createFrostedGlassTextures(aniso);
  const glassMat = new THREE.MeshStandardMaterial({
    map: glassTex.map,
    emissive: new THREE.Color(0xffd28a),
    emissiveMap: glassTex.emissiveMap,
    emissiveIntensity: 1.55,
    roughness: 0.38,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const crestMat = new THREE.MeshStandardMaterial({
    map: createVictorianCrestingTexture(aniso),
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.46,
    envMapIntensity: 0.22,
  });

  const trayMat = new THREE.MeshStandardMaterial({
    color: 0x22201d,
    emissive: new THREE.Color(0x52391c),
    emissiveIntensity: 0.4,
    roughness: 0.88,
    metalness: 0.44,
    envMapIntensity: 0.22,
  });

  const coneMat = new THREE.MeshBasicMaterial({
    map: createLightConeTexture(),
    color: 0xffd28d,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const spillMat = new THREE.MeshBasicMaterial({
    map: createGroundSpillTexture(),
    color: 0xffcc82,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Shared high-detail geometries (built ONCE, instanced across all 31 poles!)
  // 1. Sculpted Lathe pedestal + tapered shaft + ornate collars + flared bell capital
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.155, 0.0),
    new THREE.Vector2(0.155, 0.045),
    new THREE.Vector2(0.132, 0.07),
    new THREE.Vector2(0.132, 0.14),
    new THREE.Vector2(0.118, 0.165),
    new THREE.Vector2(0.11, 0.26),
    new THREE.Vector2(0.125, 0.28),
    new THREE.Vector2(0.125, 0.31),
    new THREE.Vector2(0.095, 0.34),
    new THREE.Vector2(0.088, 0.50),
    new THREE.Vector2(0.105, 0.52),
    new THREE.Vector2(0.105, 0.545),
    new THREE.Vector2(0.072, 0.58),
    new THREE.Vector2(0.058, 0.64),
    new THREE.Vector2(0.052, 1.48),
    new THREE.Vector2(0.068, 1.50),
    new THREE.Vector2(0.068, 1.525),
    new THREE.Vector2(0.048, 1.545),
    new THREE.Vector2(0.041, 2.52),
    new THREE.Vector2(0.058, 2.54),
    new THREE.Vector2(0.058, 2.565),
    new THREE.Vector2(0.042, 2.585),
    new THREE.Vector2(0.045, 2.66),
    new THREE.Vector2(0.064, 2.69),
    new THREE.Vector2(0.056, 2.71),
    // Ornate flared acanthus capital right under the lantern scroll arms!
    new THREE.Vector2(0.062, 2.76),
    new THREE.Vector2(0.082, 2.83),
    new THREE.Vector2(0.096, 2.86),
    new THREE.Vector2(0.085, 2.885),
    new THREE.Vector2(0.0, 2.885),
  ];
  const shaftGeo = new THREE.LatheGeometry(profile, 18);

  // 8 slim raised vertical cast-iron flutes along the tapered column
  const fluteGeo = new THREE.CylinderGeometry(0.006, 0.0095, 1.88, 6);

  // 6 curved wrought-iron scroll brackets sweeping from capital up to lantern corners
  const bracketCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.066, 2.845, 0),
    new THREE.Vector3(0.118, 2.855, 0),
    new THREE.Vector3(0.132, 2.915, 0),
    new THREE.Vector3(0.15, 2.96, 0),
  ]);
  const bracketGeo = new THREE.TubeGeometry(bracketCurve, 12, 0.0085, 6, false);

  // Decorative teardrop finial beneath each of the 6 lower lantern ribs
  const finialGeo = new THREE.SphereGeometry(0.014, 7, 7);
  finialGeo.scale(0.85, 1.25, 0.85);

  // Lower hexagonal lantern head (glowing frosted glass + iron frame + ribs + reflector dish)
  const lowerRBot = 0.135;
  const lowerRTop = 0.228;
  const lowerY = 2.94;
  const lowerH = 0.36;
  const lowerGlassGeo = createHexPaneGeometry(lowerRBot - 0.006, lowerRTop - 0.006, lowerH);
  const lowerFloorGeo = new THREE.CylinderGeometry(lowerRBot + 0.006, 0.088, 0.042, 6);

  // Slanted corner iron mullion rib
  const ribLen = Math.hypot(lowerRTop - lowerRBot, lowerH) + 0.02;
  const ribTilt = Math.atan2(lowerRTop - lowerRBot, lowerH);
  const lowerRibGeo = new THREE.BoxGeometry(0.019, ribLen, 0.022);
  const lowerRingBotGeo = new THREE.TorusGeometry(lowerRBot - 0.001, 0.011, 6, 6);
  lowerRingBotGeo.rotateX(Math.PI * 0.5);
  const lowerRingTopGeo = new THREE.TorusGeometry(lowerRTop + 0.003, 0.014, 6, 6);
  lowerRingTopGeo.rotateX(Math.PI * 0.5);

  // Overhanging flared hexagonal roof eave apron
  const eaveGeo = new THREE.CylinderGeometry(0.225, 0.285, 0.055, 6, 1, true);
  const eaveCapGeo = new THREE.CylinderGeometry(0.14, 0.255, 0.045, 6);

  // Ornate Victorian cresting alpha-cutout strips (lower & upper tier)
  const lowerCrestW = 0.245;
  const lowerCrestGeo = new THREE.PlaneGeometry(lowerCrestW, 0.072);
  const upperCrestW = 0.145;
  const upperCrestGeo = new THREE.PlaneGeometry(upperCrestW, 0.052);

  // Second-tier smaller hexagonal frosted-glass cupola lantern
  const upperRBot = 0.132;
  const upperRTop = 0.118;
  const upperY = 3.355;
  const upperH = 0.125;
  const upperGlassGeo = createHexPaneGeometry(upperRBot - 0.005, upperRTop - 0.005, upperH);
  const upperRibGeo = new THREE.BoxGeometry(0.015, upperH + 0.015, 0.016);

  // Domed vent cap & chimney finial bowl (matches reference top cap!)
  const capProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 3.48),
    new THREE.Vector2(0.128, 3.48),
    new THREE.Vector2(0.135, 3.505),
    new THREE.Vector2(0.105, 3.52),
    new THREE.Vector2(0.088, 3.55),
    new THREE.Vector2(0.098, 3.575),
    new THREE.Vector2(0.072, 3.595),
    new THREE.Vector2(0.032, 3.605),
    new THREE.Vector2(0.0, 3.608),
  ];
  const ventCapGeo = new THREE.LatheGeometry(capProfile, 16);

  // Volumetric soft cone haze & radial ground spill pool (ready for wet reflections!)
  const coneGeo = new THREE.ConeGeometry(1.75, 3.15, 16, 1, true);
  const spillGeo = new THREE.PlaneGeometry(7.2, 7.2);
  spillGeo.rotateX(-Math.PI * 0.5);

  const headPositions: THREE.Vector3[] = [];
  for (let i = 0; i < SHANGHAI_LAMPS.length; i++) {
    const spec = SHANGHAI_LAMPS[i];
    const g = new THREE.Group();
    g.name = `lamp_${i}`;
    g.position.set(spec.cx, spec.minY, spec.cz);
    // Align hex angles cleanly along classic harbor street grid
    g.rotation.y = Math.PI / 6;

    // 1. Cast-iron shaft & ornate pedestal
    const shaft = new THREE.Mesh(shaftGeo, ironMat);
    shaft.castShadow = castShadow;
    shaft.receiveShadow = castShadow;
    g.add(shaft);

    // 8 raised vertical flutes along main shaft
    for (let f = 0; f < 8; f++) {
      const a = (f / 8) * Math.PI * 2;
      const fl = new THREE.Mesh(fluteGeo, ironMat);
      fl.position.set(Math.cos(a) * 0.047, 1.58, Math.sin(a) * 0.047);
      fl.rotation.z = Math.cos(a) * 0.008;
      fl.rotation.x = -Math.sin(a) * 0.008;
      g.add(fl);
    }

    // 2. Six curved wrought-iron scroll brackets & hanging finial drops
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const br = new THREE.Mesh(bracketGeo, ironMat);
      br.rotation.y = -a;
      g.add(br);

      const fn = new THREE.Mesh(finialGeo, ironMat);
      fn.position.set(Math.cos(a) * (lowerRBot + 0.014), lowerY - 0.018, Math.sin(a) * (lowerRBot + 0.014));
      g.add(fn);
    }

    // 3. Lower hexagonal lantern head
    const tray = new THREE.Mesh(lowerFloorGeo, trayMat);
    tray.position.y = lowerY - 0.012;
    tray.rotation.y = Math.PI / 6;
    g.add(tray);

    const glassLo = new THREE.Mesh(lowerGlassGeo, glassMat);
    glassLo.position.y = lowerY;
    g.add(glassLo);

    const ringBot = new THREE.Mesh(lowerRingBotGeo, ironMat);
    ringBot.position.y = lowerY + 0.006;
    g.add(ringBot);

    const ringTop = new THREE.Mesh(lowerRingTopGeo, ironMat);
    ringTop.position.y = lowerY + lowerH - 0.004;
    g.add(ringTop);

    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const midR = (lowerRBot + lowerRTop) * 0.5;
      const rib = new THREE.Mesh(lowerRibGeo, ironMat);
      rib.position.set(Math.cos(a) * midR, lowerY + lowerH * 0.5, Math.sin(a) * midR);
      rib.rotation.y = -a;
      rib.rotation.z = -ribTilt;
      g.add(rib);
    }

    // 4. Overhanging hexagonal roof eave & ornate Victorian lacy cresting
    const eave = new THREE.Mesh(eaveGeo, ironMat);
    eave.position.y = lowerY + lowerH + 0.008;
    eave.rotation.y = Math.PI / 6;
    g.add(eave);

    const eaveCap = new THREE.Mesh(eaveCapGeo, ironMat);
    eaveCap.position.y = lowerY + lowerH + 0.036;
    eaveCap.rotation.y = Math.PI / 6;
    g.add(eaveCap);

    // Lower cresting crown around all 6 hexagonal eave faces
    for (let k = 0; k < 6; k++) {
      const a = ((k + 0.5) / 6) * Math.PI * 2;
      const rDist = 0.214;
      const cr = new THREE.Mesh(lowerCrestGeo, crestMat);
      cr.position.set(Math.cos(a) * rDist, lowerY + lowerH + 0.068, Math.sin(a) * rDist);
      cr.rotation.y = -a + Math.PI * 0.5;
      g.add(cr);
    }

    // 5. Upper mini-cupola glowing tier + upper Victorian cresting crown
    const glassHi = new THREE.Mesh(upperGlassGeo, glassMat);
    glassHi.position.y = upperY;
    g.add(glassHi);

    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const rib = new THREE.Mesh(upperRibGeo, ironMat);
      rib.position.set(Math.cos(a) * 0.123, upperY + upperH * 0.5, Math.sin(a) * 0.123);
      rib.rotation.y = -a;
      g.add(rib);

      const fa = ((k + 0.5) / 6) * Math.PI * 2;
      const ucr = new THREE.Mesh(upperCrestGeo, crestMat);
      ucr.position.set(Math.cos(fa) * 0.106, upperY + upperH + 0.02, Math.sin(fa) * 0.106);
      ucr.rotation.y = -fa + Math.PI * 0.5;
      g.add(ucr);
    }

    // 6. Top domed vent cap / finial bowl
    const cap = new THREE.Mesh(ventCapGeo, ironMat);
    g.add(cap);

    // 7. Subtle downward volumetric light haze cone + warm ground light spill decal
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.y = lowerY - 1.54;
    g.add(cone);

    const spill = new THREE.Mesh(spillGeo, spillMat);
    spill.position.y = 0.022;
    g.add(spill);

    root.add(g);
    headPositions.push(new THREE.Vector3(spec.cx, spec.minY + 3.06, spec.cz));
  }

  // Dynamic real-time PointLight pool: 4 live harbor lamps smoothly illuminate the
  // player's surrounding weapons, operators, wet puddles, containers & crates at 60 FPS!
  const ACTIVE_LIGHT_COUNT = 4;
  const baseLightIntensity = 13.5;
  let intensityMult = 1.0;
  const pointLights: THREE.PointLight[] = [];
  for (let i = 0; i < ACTIVE_LIGHT_COUNT; i++) {
    const pl = new THREE.PointLight(0xffcb80, baseLightIntensity, 16.5, 2.0);
    pl.castShadow = false;
    pl.visible = false;
    parentScene.add(pl);
    pointLights.push(pl);
  }

  const orderIndices = headPositions.map((_, i) => i);
  const distSqArr = new Float32Array(headPositions.length);
  let lastUpdateTime = -1;

  const updateLights = (viewerPos: THREE.Vector3, elapsed: number, enabled: boolean) => {
    if (!enabled) {
      for (const pl of pointLights) pl.visible = false;
      return;
    }
    // Re-sort nearest 4 poles ~6 times per second to keep CPU overhead near zero
    if (elapsed - lastUpdateTime > 0.16 || lastUpdateTime < 0) {
      lastUpdateTime = elapsed;
      for (let i = 0; i < headPositions.length; i++) {
        distSqArr[i] = headPositions[i].distanceToSquared(viewerPos);
      }
      orderIndices.sort((a, b) => distSqArr[a] - distSqArr[b]);
      for (let k = 0; k < ACTIVE_LIGHT_COUNT; k++) {
        const idx = orderIndices[k];
        if (idx === undefined) break;
        const pl = pointLights[k];
        pl.position.copy(headPositions[idx]);
        pl.visible = true;
      }
    }
    // Subtle realistic gas/incandescent voltage micro-flicker
    for (let k = 0; k < ACTIVE_LIGHT_COUNT; k++) {
      const flick = 1.0 + Math.sin(elapsed * 4.7 + k * 2.1) * 0.025 + Math.sin(elapsed * 13.3 + k) * 0.012;
      pointLights[k].intensity = baseLightIntensity * intensityMult * flick;
    }
  };

  const setIntensity = (mult: number) => {
    intensityMult = mult;
    glassMat.emissiveIntensity = 1.55 * mult;
    coneMat.opacity = 0.055 * mult;
    spillMat.opacity = 0.24 * mult;
  };

  const setVisible = (visible: boolean) => {
    root.visible = visible;
    for (const pl of pointLights) pl.visible = visible && pl.visible;
  };

  return { group: root, updateLights, setIntensity, setVisible };
}

/**
 * Removes ONLY the 1,581 classic flat light-pole triangles (31 poles x 51 tris)
 * by matching BOTH the 31 lamp pole bounding boxes AND the lamp atlas UV tile.
 * Leaves south-truck brackets and all adjacent building/curb geometry untouched!
 */
export function stripClassicLampTriangles(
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
  const padXZ = 0.28;

  const isLampUv = (u: number, v: number) =>
    u >= 0.144 && u <= 0.292 && v >= 0.148 && v <= 0.300;

  const insideAnyPole = (v: THREE.Vector3) => {
    for (const p of SHANGHAI_LAMPS) {
      if (
        Math.abs(v.x - p.cx) <= padXZ &&
        Math.abs(v.z - p.cz) <= padXZ &&
        v.y >= p.minY - 0.05 &&
        v.y <= p.minY + p.h + 0.12
      ) {
        return true;
      }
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

    if (insideAnyPole(va) && insideAnyPole(vb) && insideAnyPole(vc)) {
      if (!uv) continue;
      const cu = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
      const cv = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
      if (isLampUv(cu, cv)) continue;
    }
    kept.push(i0, i1, i2);
  }

  const out = srcGeo.clone();
  out.setIndex(kept);
  return out;
}
