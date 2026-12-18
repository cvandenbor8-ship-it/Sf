import * as THREE from 'three';

export interface GearMaterialSet {
  gunAnodized: THREE.MeshPhysicalMaterial;
  gunWornSteel: THREE.MeshPhysicalMaterial;
  gunChrome: THREE.MeshPhysicalMaterial;
  gunPolymer: THREE.MeshStandardMaterial;
  gunWood: THREE.MeshStandardMaterial;
  gunBakelite: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  gloveLeather: THREE.MeshStandardMaterial;
  camoSleeve: THREE.MeshStandardMaterial;
  scopeLens: THREE.MeshPhysicalMaterial;
  tritium: THREE.MeshStandardMaterial;
  alphaCamo: THREE.MeshStandardMaterial;
  bravoCamo: THREE.MeshStandardMaterial;
  vestAlpha: THREE.MeshStandardMaterial;
  vestBravo: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  visorAlpha: THREE.MeshPhysicalMaterial;
  visorBravo: THREE.MeshPhysicalMaterial;
  bootLeather: THREE.MeshStandardMaterial;
  goggleFrame: THREE.MeshStandardMaterial;
  kneePadMat: THREE.MeshStandardMaterial;
  strapMat: THREE.MeshStandardMaterial;
  helmetAlpha: THREE.MeshStandardMaterial;
  helmetBravo: THREE.MeshStandardMaterial;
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

function tex(c: HTMLCanvasElement, rx: number, ry: number, color: boolean, aniso: number): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Math.min(16, aniso);
  t.needsUpdate = true;
  return t;
}

function buildGunMetalTextures(aniso: number, baseHex: string, scratchAlpha: number) {
  const s = 512;
  const [ac, a] = makeCanvas(s, s);
  const [bc, b] = makeCanvas(s, s);
  const [rc, r] = makeCanvas(s, s);

  a.fillStyle = baseHex;
  a.fillRect(0, 0, s, s);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, s, s);
  r.fillStyle = '#626262';
  r.fillRect(0, 0, s, s);

  // Subtle oil mottling & parkerized grain
  for (let i = 0; i < 650; i++) {
    const x = hash2(i, 1) * s;
    const y = hash2(i, 2) * s;
    const rad = 4 + hash2(i, 3) * 18;
    const g = a.createRadialGradient(x, y, 0, x, y, rad);
    const v = 24 + Math.floor(hash2(i, 4) * 32);
    g.addColorStop(0, `rgba(${v},${v + 2},${v + 4},0.16)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = g;
    a.beginPath();
    a.arc(x, y, rad, 0, Math.PI * 2);
    a.fill();

    const rv = 68 + Math.floor(hash2(i, 5) * 90);
    r.fillStyle = `rgba(${rv},${rv},${rv},0.22)`;
    r.fillRect(x, y, rad, rad * 0.6);
  }

  // Fine directional machining lines
  for (let i = 0; i < 420; i++) {
    const y = hash2(i, 11) * s;
    a.strokeStyle = `rgba(175,182,190,${hash2(i, 12) * scratchAlpha})`;
    a.lineWidth = 0.7 + hash2(i, 13) * 0.8;
    a.beginPath();
    a.moveTo(0, y);
    a.lineTo(s, y + (hash2(i, 14) - 0.5) * 3);
    a.stroke();

    b.strokeStyle = `rgba(215,215,215,${hash2(i, 15) * 0.25})`;
    b.beginPath();
    b.moveTo(0, y);
    b.lineTo(s, y);
    b.stroke();
  }

  // Sharp micro edge-wear dings
  for (let i = 0; i < 70; i++) {
    const x = hash2(i, 21) * s;
    const y = hash2(i, 22) * s;
    const len = 4 + hash2(i, 23) * 22;
    const ang = hash2(i, 24) * Math.PI;
    a.strokeStyle = `rgba(195,202,210,${0.12 + hash2(i, 25) * 0.25})`;
    a.lineWidth = 1.0;
    a.beginPath();
    a.moveTo(x, y);
    a.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    a.stroke();

    r.strokeStyle = 'rgba(28,28,28,0.6)';
    r.beginPath();
    r.moveTo(x, y);
    r.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    r.stroke();
  }

  return {
    map: tex(ac, 1.5, 1.5, true, aniso),
    bumpMap: tex(bc, 1.5, 1.5, false, aniso),
    roughnessMap: tex(rc, 1.5, 1.5, false, aniso),
  };
}

function buildPolymerStipple(aniso: number) {
  const s = 256;
  const [ac, a] = makeCanvas(s, s);
  const [bc, b] = makeCanvas(s, s);
  a.fillStyle = '#1b1d20';
  a.fillRect(0, 0, s, s);
  b.fillStyle = '#505050';
  b.fillRect(0, 0, s, s);

  const step = 8;
  for (let y = 0; y < s; y += step) {
    for (let x = 0; x < s; x += step) {
      const off = ((y / step) % 2) * (step / 2);
      const px = (x + off) % s;
      a.fillStyle = hash2(x, y) > 0.5 ? '#26292e' : '#141619';
      a.fillRect(px, y, 4, 4);
      b.fillStyle = '#d4d4d4';
      b.fillRect(px, y, 4, 4);
    }
  }
  return {
    map: tex(ac, 3, 3, true, aniso),
    bumpMap: tex(bc, 3, 3, false, aniso),
  };
}

function buildLaminatedWood(aniso: number) {
  const s = 512;
  const [ac, a] = makeCanvas(s, s);
  const [bc, b] = makeCanvas(s, s);
  a.fillStyle = '#753d1d';
  a.fillRect(0, 0, s, s);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, s, s);

  for (let y = 0; y < s; y += 3) {
    const wave = Math.sin(y * 0.08) * 18 + Math.cos(y * 0.23) * 8;
    const r = Math.min(255, Math.max(0, 118 + wave));
    const g = Math.min(255, Math.max(0, 62 + wave * 0.58));
    const bl = Math.min(255, Math.max(0, 28 + wave * 0.32));
    a.strokeStyle = `rgb(${r},${g},${bl})`;
    a.lineWidth = 3.2;
    a.beginPath();
    a.moveTo(0, y);
    a.bezierCurveTo(s * 0.3, y + Math.sin(y * 0.05) * 14, s * 0.7, y - Math.cos(y * 0.04) * 14, s, y);
    a.stroke();

    const bv = Math.floor(110 + (wave + 26) * 1.4);
    b.strokeStyle = `rgb(${bv},${bv},${bv})`;
    b.beginPath();
    b.moveTo(0, y);
    b.lineTo(s, y);
    b.stroke();
  }
  return {
    map: tex(ac, 1.5, 1.5, true, aniso),
    bumpMap: tex(bc, 1.5, 1.5, false, aniso),
  };
}

function buildCamoFabric(aniso: number, palette: [string, string, string, string]) {
  const s = 512;
  const [ac, a] = makeCanvas(s, s);
  const [bc, b] = makeCanvas(s, s);
  a.fillStyle = palette[0];
  a.fillRect(0, 0, s, s);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, s, s);

  // Organic multi-scale digital/tiger tactical camo blobs
  for (let i = 0; i < 190; i++) {
    const col = palette[1 + (i % 3)];
    const x = hash2(i, 31) * s;
    const y = hash2(i, 32) * s;
    const w = 18 + hash2(i, 33) * 68;
    const h = 12 + hash2(i, 34) * 34;
    const rot = hash2(i, 35) * Math.PI;
    a.save();
    a.translate(x, y);
    a.rotate(rot);
    a.fillStyle = col;
    a.beginPath();
    a.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
    a.fill();
    a.restore();
  }

  // Ripstop fabric cross-hatch weave bump
  b.strokeStyle = 'rgba(220,220,220,0.22)';
  b.lineWidth = 1;
  for (let i = 0; i < s; i += 4) {
    b.beginPath(); b.moveTo(i, 0); b.lineTo(i, s); b.stroke();
    b.beginPath(); b.moveTo(0, i); b.lineTo(s, i); b.stroke();
  }
  return {
    map: tex(ac, 1.4, 1.4, true, aniso),
    bumpMap: tex(bc, 3, 3, false, aniso),
  };
}

function buildMolleVest(aniso: number, baseHex: string, strapHex: string) {
  const s = 256;
  const [ac, a] = makeCanvas(s, s);
  const [bc, b] = makeCanvas(s, s);
  a.fillStyle = baseHex;
  a.fillRect(0, 0, s, s);
  b.fillStyle = '#5a5a5a';
  b.fillRect(0, 0, s, s);

  // Horizontal MOLLE webbing rows with vertical bar-tack stitching
  for (let y = 12; y < s; y += 36) {
    a.fillStyle = strapHex;
    a.fillRect(0, y, s, 18);
    b.fillStyle = '#cfcfcf';
    b.fillRect(0, y, s, 18);
    a.fillStyle = 'rgba(0,0,0,0.45)';
    for (let x = 24; x < s; x += 36) {
      a.fillRect(x, y, 3, 18);
      b.fillStyle = '#202020';
      b.fillRect(x, y, 3, 18);
      b.fillStyle = '#cfcfcf';
    }
  }
  return {
    map: tex(ac, 1.5, 1.5, true, aniso),
    bumpMap: tex(bc, 1.5, 1.5, false, aniso),
  };
}

export function createGearMaterialSet(aniso: number): GearMaterialSet {
  const metalDark = buildGunMetalTextures(aniso, '#1d2126', 0.14);
  const metalWorn = buildGunMetalTextures(aniso, '#2f343b', 0.24);
  const poly = buildPolymerStipple(aniso);
  const wood = buildLaminatedWood(aniso);
  // Urban blue-grey marbled digital camo matching the user's exact reference image!
  const alphaC = buildCamoFabric(aniso, ['#3f5563', '#22303a', '#6d828f', '#2e3e4a']);
  // Arid wolf-tan & umber counterpart for crisp grounded Bravo enemy silhouette
  const bravoC = buildCamoFabric(aniso, ['#6a5846', '#3d3126', '#947e65', '#4f4034']);
  const sleeveC = buildCamoFabric(aniso, ['#3f5563', '#22303a', '#6d828f', '#2e3e4a']);
  // Matte olive-sage tactical rig (Alpha) & coyote-brown rig (Bravo)
  const vestA = buildMolleVest(aniso, '#4e544d', '#3a3f39');
  const vestB = buildMolleVest(aniso, '#5c4b3c', '#45372b');
  const gloveC = buildMolleVest(aniso, '#282c30', '#383d42');

  return {
    gunAnodized: new THREE.MeshPhysicalMaterial({
      map: metalDark.map,
      bumpMap: metalDark.bumpMap,
      bumpScale: 0.008,
      roughnessMap: metalDark.roughnessMap,
      roughness: 0.42,
      metalness: 0.88,
      anisotropy: 0.5,
      clearcoat: 0.18,
      clearcoatRoughness: 0.45,
      envMapIntensity: 1.5,
    }),
    gunWornSteel: new THREE.MeshPhysicalMaterial({
      map: metalWorn.map,
      bumpMap: metalWorn.bumpMap,
      bumpScale: 0.012,
      roughnessMap: metalWorn.roughnessMap,
      roughness: 0.34,
      metalness: 0.94,
      anisotropy: 0.7,
      envMapIntensity: 1.65,
    }),
    gunChrome: new THREE.MeshPhysicalMaterial({
      color: 0xaab2ba,
      roughness: 0.16,
      metalness: 0.98,
      envMapIntensity: 1.8,
    }),
    gunPolymer: new THREE.MeshStandardMaterial({
      map: poly.map,
      bumpMap: poly.bumpMap,
      bumpScale: 0.018,
      roughness: 0.76,
      metalness: 0.08,
    }),
    gunWood: new THREE.MeshStandardMaterial({
      map: wood.map,
      bumpMap: wood.bumpMap,
      bumpScale: 0.025,
      roughness: 0.48,
      metalness: 0.05,
    }),
    gunBakelite: new THREE.MeshStandardMaterial({
      color: 0x9b4b20,
      bumpMap: wood.bumpMap,
      bumpScale: 0.01,
      roughness: 0.38,
      metalness: 0.08,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xcfa957,
      roughness: 0.22,
      metalness: 0.96,
      envMapIntensity: 1.6,
    }),
    gloveLeather: new THREE.MeshStandardMaterial({
      map: gloveC.map,
      bumpMap: gloveC.bumpMap,
      bumpScale: 0.022,
      roughness: 0.78,
      metalness: 0.08,
    }),
    camoSleeve: new THREE.MeshStandardMaterial({
      map: sleeveC.map,
      bumpMap: sleeveC.bumpMap,
      bumpScale: 0.03,
      roughness: 0.92,
      metalness: 0.02,
    }),
    scopeLens: new THREE.MeshPhysicalMaterial({
      color: 0x163f54,
      roughness: 0.04,
      metalness: 0.9,
      clearcoat: 1.0,
      emissive: 0x091d28,
      emissiveIntensity: 0.45,
      envMapIntensity: 2.0,
    }),
    tritium: new THREE.MeshStandardMaterial({
      color: 0x5eff88,
      emissive: 0x3ce86c,
      emissiveIntensity: 1.6,
      roughness: 0.3,
    }),
    alphaCamo: new THREE.MeshStandardMaterial({
      map: alphaC.map,
      bumpMap: alphaC.bumpMap,
      bumpScale: 0.03,
      roughness: 0.88,
      metalness: 0.03,
    }),
    bravoCamo: new THREE.MeshStandardMaterial({
      map: bravoC.map,
      bumpMap: bravoC.bumpMap,
      bumpScale: 0.03,
      roughness: 0.88,
      metalness: 0.03,
    }),
    vestAlpha: new THREE.MeshStandardMaterial({
      map: vestA.map,
      bumpMap: vestA.bumpMap,
      bumpScale: 0.045,
      roughness: 0.74,
      metalness: 0.12,
    }),
    vestBravo: new THREE.MeshStandardMaterial({
      map: vestB.map,
      bumpMap: vestB.bumpMap,
      bumpScale: 0.045,
      roughness: 0.74,
      metalness: 0.12,
    }),
    skin: new THREE.MeshStandardMaterial({
      color: 0xc29372,
      roughness: 0.72,
      metalness: 0.0,
    }),
    visorAlpha: new THREE.MeshPhysicalMaterial({
      color: 0x162229,
      roughness: 0.06,
      metalness: 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      emissive: 0x050b0f,
      emissiveIntensity: 0.25,
      envMapIntensity: 2.2,
    }),
    visorBravo: new THREE.MeshPhysicalMaterial({
      color: 0x3b2214,
      roughness: 0.06,
      metalness: 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      emissive: 0x241008,
      emissiveIntensity: 0.35,
      envMapIntensity: 2.2,
    }),
    bootLeather: new THREE.MeshStandardMaterial({
      color: 0x4b5154,
      roughness: 0.72,
      metalness: 0.08,
    }),
    goggleFrame: new THREE.MeshStandardMaterial({
      color: 0x626866,
      roughness: 0.65,
      metalness: 0.1,
    }),
    kneePadMat: new THREE.MeshStandardMaterial({
      color: 0x3a4044,
      roughness: 0.42,
      metalness: 0.22,
    }),
    strapMat: new THREE.MeshStandardMaterial({
      color: 0x323632,
      roughness: 0.86,
      metalness: 0.04,
    }),
    helmetAlpha: new THREE.MeshStandardMaterial({
      color: 0x575d56,
      bumpMap: metalWorn.bumpMap,
      bumpScale: 0.006,
      roughness: 0.62,
      metalness: 0.14,
    }),
    helmetBravo: new THREE.MeshStandardMaterial({
      color: 0x63503e,
      bumpMap: metalWorn.bumpMap,
      bumpScale: 0.006,
      roughness: 0.62,
      metalness: 0.14,
    }),
  };
}
