import * as THREE from 'three';

export interface PbrMaterialSet {
  concreteFloor: THREE.MeshStandardMaterial;
  asphaltRoad: THREE.MeshStandardMaterial;
  woodPlankPier: THREE.MeshStandardMaterial;
  woodWarehouseWall: THREE.MeshStandardMaterial;
  concreteBuilding: THREE.MeshStandardMaterial;
  corrugatedRoof: THREE.MeshStandardMaterial;
  crateWood: THREE.MeshStandardMaterial;
  containerGreen: THREE.MeshStandardMaterial;
  containerRust: THREE.MeshStandardMaterial;
  containerSlate: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  submarineHull: THREE.MeshStandardMaterial;
  submarineSail: THREE.MeshStandardMaterial;
  lighthouseStone: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  metalTrim: THREE.MeshStandardMaterial;
  flagRed: THREE.MeshStandardMaterial;
  boatWhite: THREE.MeshStandardMaterial;
  gunMetal: THREE.MeshStandardMaterial;
  gunPolymer: THREE.MeshStandardMaterial;
  gunWood: THREE.MeshStandardMaterial;
  gloveFabric: THREE.MeshStandardMaterial;
}

// Deterministic pseudo-random helper so procedural textures look sharp and consistent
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

function configTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function buildConcreteFloor(maxAniso: number): THREE.MeshStandardMaterial {
  const size = 512;
  const [ac, a] = makeCanvas(size, size);
  const [rc, r] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);

  a.fillStyle = '#736c61';
  a.fillRect(0, 0, size, size);
  r.fillStyle = '#d4d4d4'; // mostly matte concrete
  r.fillRect(0, 0, size, size);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);

  // Mottled weathering patches
  for (let i = 0; i < 420; i++) {
    const x = hash2(i, 1) * size;
    const y = hash2(i, 2) * size;
    const rad = 10 + hash2(i, 3) * 48;
    const shade = 82 + Math.floor(hash2(i, 4) * 58);
    const g = a.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(0, `rgba(${shade}, ${shade - 5}, ${shade - 12}, 0.24)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = g;
    a.beginPath();
    a.arc(x, y, rad, 0, Math.PI * 2);
    a.fill();

    const bg = b.createRadialGradient(x, y, 1, x, y, rad * 0.7);
    const bv = Math.floor(95 + hash2(i, 5) * 85);
    bg.addColorStop(0, `rgba(${bv},${bv},${bv},0.22)`);
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = bg;
    b.beginPath();
    b.arc(x, y, rad * 0.7, 0, Math.PI * 2);
    b.fill();
  }

  // Subtle wet puddle patches (darkened albedo + very low roughness for golden-hour specular glint!)
  for (let i = 0; i < 7; i++) {
    const x = 60 + hash2(i, 20) * (size - 120);
    const y = 60 + hash2(i, 21) * (size - 120);
    const rx = 28 + hash2(i, 22) * 58;
    const ry = 20 + hash2(i, 23) * 42;
    const ag = a.createRadialGradient(x, y, 4, x, y, Math.max(rx, ry));
    ag.addColorStop(0, 'rgba(38, 35, 32, 0.42)');
    ag.addColorStop(0.75, 'rgba(42, 39, 36, 0.18)');
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = ag;
    a.save();
    a.translate(x, y);
    a.scale(1, ry / rx);
    a.translate(-x, -y);
    a.beginPath();
    a.arc(x, y, rx, 0, Math.PI * 2);
    a.fill();
    a.restore();

    const rg = r.createRadialGradient(x, y, 4, x, y, Math.max(rx, ry));
    rg.addColorStop(0, 'rgba(28, 28, 28, 0.96)'); // glossy water puddle
    rg.addColorStop(0.7, 'rgba(65, 65, 65, 0.6)');
    rg.addColorStop(1, 'rgba(200, 200, 200, 0)');
    r.fillStyle = rg;
    r.save();
    r.translate(x, y);
    r.scale(1, ry / rx);
    r.translate(-x, -y);
    r.beginPath();
    r.arc(x, y, rx, 0, Math.PI * 2);
    r.fill();
    r.restore();
  }

  // Concrete slab expansion joints
  const slabs = 2;
  const step = size / slabs;
  a.strokeStyle = 'rgba(28, 25, 22, 0.72)';
  a.lineWidth = 4;
  b.strokeStyle = 'rgba(20, 20, 20, 0.95)';
  b.lineWidth = 6;
  for (let i = 0; i <= slabs; i++) {
    const p = i * step;
    a.beginPath(); a.moveTo(p, 0); a.lineTo(p, size); a.stroke();
    a.beginPath(); a.moveTo(0, p); a.lineTo(size, p); a.stroke();
    b.beginPath(); b.moveTo(p, 0); b.lineTo(p, size); b.stroke();
    b.beginPath(); b.moveTo(0, p); b.lineTo(size, p); b.stroke();
  }

  // Hairline cracks
  a.strokeStyle = 'rgba(30,27,24,0.35)';
  a.lineWidth = 1.2;
  for (let i = 0; i < 18; i++) {
    let cx = hash2(i, 40) * size;
    let cy = hash2(i, 41) * size;
    a.beginPath();
    a.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (hash2(i * 7 + s, 42) - 0.5) * 32;
      cy += (hash2(i * 7 + s, 43) - 0.5) * 32;
      a.lineTo(cx, cy);
    }
    a.stroke();
  }

  return new THREE.MeshStandardMaterial({
    map: configTex(ac, 14, 14, true, maxAniso),
    roughnessMap: configTex(rc, 14, 14, false, maxAniso),
    bumpMap: configTex(bc, 14, 14, false, maxAniso),
    bumpScale: 0.08,
    roughness: 0.92,
    metalness: 0.06,
    envMapIntensity: 0.95,
  });
}

function buildWoodPlanks(
  maxAniso: number,
  baseHex: string,
  darkHex: string,
  planks: number,
  repeatX: number,
  repeatY: number,
  roughness: number
): THREE.MeshStandardMaterial {
  const size = 512;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);
  const [rc, r] = makeCanvas(size, size);

  a.fillStyle = baseHex;
  a.fillRect(0, 0, size, size);
  b.fillStyle = '#909090';
  b.fillRect(0, 0, size, size);
  r.fillStyle = '#c8c8c8';
  r.fillRect(0, 0, size, size);

  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    const tone = (hash2(p, 11) - 0.5) * 34;
    a.fillStyle = baseHex;
    a.fillRect(0, y0, size, ph);
    a.fillStyle = tone > 0 ? `rgba(215,175,130,${tone / 210})` : `rgba(22,16,12,${-tone / 140})`;
    a.fillRect(0, y0, size, ph);

    // Longitudinal grain streaks
    for (let g = 0; g < 22; g++) {
      const gy = y0 + hash2(p * 30 + g, 12) * ph;
      a.strokeStyle = g % 2 === 0 ? 'rgba(28,18,10,0.22)' : 'rgba(210,170,120,0.09)';
      a.lineWidth = 1 + hash2(g, p) * 2.2;
      a.beginPath();
      a.moveTo(0, gy);
      a.bezierCurveTo(size * 0.33, gy + (hash2(g, 3) - 0.5) * 6, size * 0.66, gy + (hash2(g, 4) - 0.5) * 6, size, gy);
      a.stroke();

      b.strokeStyle = 'rgba(45,45,45,0.25)';
      b.lineWidth = 1.2;
      b.beginPath();
      b.moveTo(0, gy);
      b.lineTo(size, gy);
      b.stroke();
    }

    // Plank seam + bolt heads
    a.fillStyle = darkHex;
    a.fillRect(0, y0, size, 3.5);
    b.fillStyle = '#101010';
    b.fillRect(0, y0, size, 5);

    const jointX = hash2(p, 77) * size;
    a.fillRect(jointX, y0, 3, ph);
    b.fillRect(jointX, y0, 4, ph);

    // Damp wood gloss streaks
    const rv = Math.floor(110 + hash2(p, 91) * 95);
    r.fillStyle = `rgb(${rv},${rv},${rv})`;
    r.fillRect(0, y0 + 2, size, ph - 4);
  }

  return new THREE.MeshStandardMaterial({
    map: configTex(ac, repeatX, repeatY, true, maxAniso),
    bumpMap: configTex(bc, repeatX, repeatY, false, maxAniso),
    bumpScale: 0.11,
    roughnessMap: configTex(rc, repeatX, repeatY, false, maxAniso),
    roughness,
    metalness: 0.04,
    envMapIntensity: 0.75,
  });
}

function buildConcreteBuilding(maxAniso: number): THREE.MeshStandardMaterial {
  const size = 512;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);

  a.fillStyle = '#8b8376';
  a.fillRect(0, 0, size, size);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);

  // Subtle horizontal concrete block courses
  const rows = 16;
  const rh = size / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rh;
    const cols = 6;
    const cw = size / cols;
    const off = (row % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const shade = 116 + Math.floor(hash2(row, col) * 32);
      a.fillStyle = `rgb(${shade}, ${shade - 7}, ${shade - 15})`;
      a.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      b.fillStyle = `rgb(${120 + Math.floor(hash2(col, row) * 40)},120,120)`;
      b.fillRect(x + 2, y + 2, cw - 4, rh - 4);
    }
    a.fillStyle = 'rgba(35,31,27,0.52)';
    a.fillRect(0, y, size, 2.5);
    b.fillStyle = '#242424';
    b.fillRect(0, y, size, 3.5);
  }

  // Vertical rain grime streaks
  for (let i = 0; i < 48; i++) {
    const x = hash2(i, 5) * size;
    const w = 6 + hash2(i, 6) * 24;
    const h = 90 + hash2(i, 7) * 360;
    const g = a.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(30,28,24,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = g;
    a.fillRect(x, 0, w, h);
  }

  return new THREE.MeshStandardMaterial({
    map: configTex(ac, 3, 2, true, maxAniso),
    bumpMap: configTex(bc, 3, 2, false, maxAniso),
    bumpScale: 0.09,
    roughness: 0.9,
    metalness: 0.04,
  });
}

function buildContainerMat(maxAniso: number, baseRgb: [number, number, number]): THREE.MeshStandardMaterial {
  const size = 512;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);

  const [br, bg, bb] = baseRgb;
  a.fillStyle = `rgb(${br},${bg},${bb})`;
  a.fillRect(0, 0, size, size);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);

  // Sharp vertical corrugation ribs
  const ribs = 20;
  const rw = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * rw;
    const grad = a.createLinearGradient(x, 0, x + rw, 0);
    grad.addColorStop(0, `rgb(${Math.max(0, br - 28)},${Math.max(0, bg - 26)},${Math.max(0, bb - 24)})`);
    grad.addColorStop(0.35, `rgb(${Math.min(255, br + 20)},${Math.min(255, bg + 18)},${Math.min(255, bb + 14)})`);
    grad.addColorStop(0.75, `rgb(${br},${bg},${bb})`);
    grad.addColorStop(1, `rgb(${Math.max(0, br - 30)},${Math.max(0, bg - 28)},${Math.max(0, bb - 26)})`);
    a.fillStyle = grad;
    a.fillRect(x, 22, rw, size - 44);

    const bgrad = b.createLinearGradient(x, 0, x + rw, 0);
    bgrad.addColorStop(0, '#202020');
    bgrad.addColorStop(0.45, '#f0f0f0');
    bgrad.addColorStop(1, '#202020');
    b.fillStyle = bgrad;
    b.fillRect(x, 22, rw, size - 44);
  }

  // Steel frame rails top & bottom
  a.fillStyle = `rgb(${Math.max(0, br - 18)},${Math.max(0, bg - 18)},${Math.max(0, bb - 18)})`;
  a.fillRect(0, 0, size, 24);
  a.fillRect(0, size - 24, size, 24);

  // Rust edge streaks
  for (let i = 0; i < 65; i++) {
    const x = hash2(i, 31) * size;
    const y = hash2(i, 32) > 0.5 ? 20 : size - 55 - hash2(i, 33) * 40;
    const w = 6 + hash2(i, 34) * 26;
    const h = 14 + hash2(i, 35) * 45;
    a.fillStyle = `rgba(98, 52, 26, ${0.14 + hash2(i, 36) * 0.28})`;
    a.fillRect(x, y, w, h);
  }

  // Shipping stencil text
  a.fillStyle = 'rgba(232,226,210,0.62)';
  a.font = 'bold 28px monospace';
  a.fillText('SF-810', 36, 76);
  a.font = 'bold 16px monospace';
  a.fillText('SHANGHAI PORT', 36, 102);

  return new THREE.MeshStandardMaterial({
    map: configTex(ac, 1, 1, true, maxAniso),
    bumpMap: configTex(bc, 1, 1, false, maxAniso),
    bumpScale: 0.16,
    roughness: 0.58,
    metalness: 0.62,
    envMapIntensity: 0.85,
  });
}

function buildCrateMat(maxAniso: number): THREE.MeshStandardMaterial {
  const size = 512;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);

  a.fillStyle = '#735336';
  a.fillRect(0, 0, size, size);
  b.fillStyle = '#787878';
  b.fillRect(0, 0, size, size);

  // Horizontal inner planks
  for (let i = 0; i < 8; i++) {
    const y = i * 64;
    const shade = (hash2(i, 9) - 0.5) * 22;
    a.fillStyle = `rgb(${114 + shade},${82 + shade * 0.7},${52 + shade * 0.5})`;
    a.fillRect(0, y + 2, size, 60);
    a.fillStyle = '#2d1e12';
    a.fillRect(0, y, size, 4);
    b.fillStyle = '#222222';
    b.fillRect(0, y, size, 5);
  }

  // Heavy diagonal cross bracing
  a.strokeStyle = '#5c4128';
  a.lineWidth = 52;
  a.beginPath();
  a.moveTo(0, 0); a.lineTo(size, size);
  a.moveTo(size, 0); a.lineTo(0, size);
  a.stroke();

  b.strokeStyle = '#d8d8d8';
  b.lineWidth = 52;
  b.beginPath();
  b.moveTo(0, 0); b.lineTo(size, size);
  b.moveTo(size, 0); b.lineTo(0, size);
  b.stroke();

  // Outer frame boards
  a.strokeStyle = '#4e3620';
  a.lineWidth = 68;
  a.strokeRect(0, 0, size, size);
  b.strokeStyle = '#f0f0f0';
  b.lineWidth = 68;
  b.strokeRect(0, 0, size, size);

  // Authentic military stencil like reference image ("203-18 / THIS SIDE UP")
  a.fillStyle = 'rgba(22, 16, 12, 0.72)';
  a.font = 'bold 34px monospace';
  a.fillText('203-18', 78, 124);
  a.font = 'bold 20px monospace';
  a.fillText('THIS SIDE UP', 78, 412);

  return new THREE.MeshStandardMaterial({
    map: configTex(ac, 1, 1, true, maxAniso),
    bumpMap: configTex(bc, 1, 1, false, maxAniso),
    bumpScale: 0.14,
    roughness: 0.84,
    metalness: 0.05,
  });
}

function buildCorrugatedRoof(maxAniso: number): THREE.MeshStandardMaterial {
  const size = 256;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);
  const ribs = 16;
  const rw = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * rw;
    const g = a.createLinearGradient(x, 0, x + rw, 0);
    g.addColorStop(0, '#3e3d3a');
    g.addColorStop(0.45, '#68645d');
    g.addColorStop(1, '#32312e');
    a.fillStyle = g;
    a.fillRect(x, 0, rw, size);

    const bg = b.createLinearGradient(x, 0, x + rw, 0);
    bg.addColorStop(0, '#181818');
    bg.addColorStop(0.5, '#f0f0f0');
    bg.addColorStop(1, '#181818');
    b.fillStyle = bg;
    b.fillRect(x, 0, rw, size);
  }
  return new THREE.MeshStandardMaterial({
    map: configTex(ac, 4, 3, true, maxAniso),
    bumpMap: configTex(bc, 4, 3, false, maxAniso),
    bumpScale: 0.16,
    roughness: 0.62,
    metalness: 0.58,
  });
}

function buildSubmarineHull(maxAniso: number, withNumber: boolean): THREE.MeshStandardMaterial {
  const size = 512;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);

  a.fillStyle = '#252b31';
  a.fillRect(0, 0, size, size);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);

  // Welded steel hull plates
  a.strokeStyle = 'rgba(12,15,18,0.65)';
  a.lineWidth = 3;
  b.strokeStyle = '#303030';
  b.lineWidth = 4;
  for (let y = 0; y < size; y += 64) {
    a.beginPath(); a.moveTo(0, y); a.lineTo(size, y); a.stroke();
    b.beginPath(); b.moveTo(0, y); b.lineTo(size, y); b.stroke();
  }
  for (let x = 0; x < size; x += 96) {
    a.beginPath(); a.moveTo(x, 0); a.lineTo(x, size); a.stroke();
    b.beginPath(); b.moveTo(x, 0); b.lineTo(x, size); b.stroke();
  }

  // Ballast flood vents along hull side
  if (!withNumber) {
    a.fillStyle = '#0e1114';
    for (let i = 0; i < 12; i++) {
      a.fillRect(24 + i * 40, 210, 22, 10);
      a.fillRect(24 + i * 40, 232, 22, 10);
    }
    // White waterline draft marks
    a.fillStyle = 'rgba(220,224,228,0.45)';
    for (let i = 0; i < 6; i++) {
      a.fillRect(460, 280 + i * 16, 16, 4);
    }
  } else {
    // Iconic "810" on the submarine sail (matching the user's reference!)
    a.fillStyle = 'rgba(235, 238, 240, 0.88)';
    a.font = 'bold 118px sans-serif';
    a.textAlign = 'center';
    a.fillText('810', size / 2, 270);
    // Bridge window strip
    a.fillStyle = '#0a0e12';
    a.fillRect(72, 100, size - 144, 24);
  }

  // Subtle sea salt & wet sheen
  for (let i = 0; i < 160; i++) {
    const x = hash2(i, 61) * size;
    const y = hash2(i, 62) * size;
    a.fillStyle = `rgba(92, 106, 114, ${hash2(i, 63) * 0.14})`;
    a.fillRect(x, y, 8 + hash2(i, 64) * 32, 6 + hash2(i, 65) * 40);
  }

  return new THREE.MeshStandardMaterial({
    map: configTex(ac, withNumber ? 1 : 3, 1, true, maxAniso),
    bumpMap: configTex(bc, withNumber ? 1 : 3, 1, false, maxAniso),
    bumpScale: 0.08,
    roughness: 0.38,
    metalness: 0.82,
    envMapIntensity: 1.25,
  });
}

function buildGunMetalMat(maxAniso: number): THREE.MeshStandardMaterial {
  const size = 256;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);

  a.fillStyle = '#25292e';
  a.fillRect(0, 0, size, size);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);

  // Fine brushed directional machining scratches + metallic edge wear
  for (let i = 0; i < 380; i++) {
    const y = hash2(i, 71) * size;
    const v = 32 + Math.floor(hash2(i, 72) * 38);
    a.strokeStyle = `rgba(${v},${v + 2},${v + 4},0.35)`;
    a.beginPath(); a.moveTo(0, y); a.lineTo(size, y); a.stroke();
    const bv = 100 + Math.floor(hash2(i, 73) * 70);
    b.strokeStyle = `rgba(${bv},${bv},${bv},0.3)`;
    b.beginPath(); b.moveTo(0, y); b.lineTo(size, y); b.stroke();
  }
  return new THREE.MeshStandardMaterial({
    map: configTex(ac, 2, 2, true, maxAniso),
    bumpMap: configTex(bc, 2, 2, false, maxAniso),
    bumpScale: 0.015,
    roughness: 0.3,
    metalness: 0.9,
    envMapIntensity: 1.35,
  });
}

export function createPbrMaterialSet(maxAniso: number): PbrMaterialSet {
  return {
    concreteFloor: buildConcreteFloor(maxAniso),
    asphaltRoad: new THREE.MeshStandardMaterial({
      color: 0x3b3d40,
      bumpMap: buildConcreteFloor(maxAniso).bumpMap,
      bumpScale: 0.05,
      roughness: 0.88,
      metalness: 0.05,
    }),
    woodPlankPier: buildWoodPlanks(maxAniso, '#5c4632', '#1a120b', 10, 6, 3, 0.72),
    woodWarehouseWall: buildWoodPlanks(maxAniso, '#6b5139', '#21160d', 12, 3, 2, 0.84),
    concreteBuilding: buildConcreteBuilding(maxAniso),
    corrugatedRoof: buildCorrugatedRoof(maxAniso),
    crateWood: buildCrateMat(maxAniso),
    containerGreen: buildContainerMat(maxAniso, [58, 72, 56]),
    containerRust: buildContainerMat(maxAniso, [118, 64, 44]),
    containerSlate: buildContainerMat(maxAniso, [56, 68, 78]),
    darkTimber: new THREE.MeshStandardMaterial({ color: 0x3a2b1e, roughness: 0.86, metalness: 0.04 }),
    submarineHull: buildSubmarineHull(maxAniso, false),
    submarineSail: buildSubmarineHull(maxAniso, true),
    lighthouseStone: buildConcreteBuilding(maxAniso),
    windowGlass: new THREE.MeshStandardMaterial({
      color: 0x1a2832,
      roughness: 0.12,
      metalness: 0.9,
      emissive: 0x4b351e,
      emissiveIntensity: 0.25,
      envMapIntensity: 1.4,
    }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xffd58a,
      emissive: 0xffae42,
      emissiveIntensity: 2.6,
      roughness: 0.2,
    }),
    metalTrim: new THREE.MeshStandardMaterial({ color: 0x2c3035, roughness: 0.36, metalness: 0.86 }),
    flagRed: new THREE.MeshStandardMaterial({
      color: 0x8f221f,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
    boatWhite: new THREE.MeshStandardMaterial({ color: 0xc9c3b6, roughness: 0.62, metalness: 0.1 }),
    gunMetal: buildGunMetalMat(maxAniso),
    gunPolymer: new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.62, metalness: 0.14 }),
    gunWood: buildWoodPlanks(maxAniso, '#734424', '#2e180a', 8, 1, 1, 0.56),
    gloveFabric: new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.92, metalness: 0.04 }),
  };
}

/**
 * Builds a seamless periodic tileable value-noise DataTexture once at startup
 * so sky clouds and water waves avoid expensive per-pixel sin() hash loops.
 */
function createSeamlessNoiseTexture(size: number, seed: number): THREE.DataTexture {
  const grid = 16;
  const lattice = new Float32Array(grid * grid);
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand();

  const samplePeriodic = (u: number, v: number, freq: number): number => {
    const x = u * freq;
    const y = v * freq;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const sx = xf * xf * (3 - 2 * xf);
    const sy = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % freq) + freq) % freq;
    const y0 = ((yi % freq) + freq) % freq;
    const x1 = (x0 + 1) % freq;
    const y1 = (y0 + 1) % freq;
    const n = (gx: number, gy: number) => lattice[(gy % grid) * grid + (gx % grid)];
    const a = n(x0, y0);
    const b = n(x1, y0);
    const c = n(x0, y1);
    const d = n(x1, y1);
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  };

  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // 3-octave seamless fBm baked into R, higher-frequency detail in G
      const f1 =
        samplePeriodic(u, v, 4) * 0.55 +
        samplePeriodic(u, v, 8) * 0.30 +
        samplePeriodic(u, v, 16) * 0.15;
      const f2 =
        samplePeriodic(u + 0.37, v + 0.61, 8) * 0.55 +
        samplePeriodic(u + 0.19, v + 0.43, 16) * 0.45;
      const idx = (y * size + x) * 4;
      const r = Math.min(255, Math.max(0, Math.round(f1 * 255)));
      const g = Math.min(255, Math.max(0, Math.round(f2 * 255)));
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = r;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a seamless periodic tileable tangent-space wave normal map once at startup
 * so harbor water only needs 2 mipmapped texture lookups per pixel instead of 12
 * procedural noise evaluations every frame.
 */
function createSeamlessWaterNormalTexture(size: number): THREE.DataTexture {
  const heights = new Float32Array(size * size);
  const grid = 16;
  const lattice = new Float32Array(grid * grid);
  let s = 0x51a9c3d1;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand();

  const samplePeriodic = (u: number, v: number, freq: number, ox: number, oy: number): number => {
    const x = (u + ox) * freq;
    const y = (v + oy) * freq;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const sx = xf * xf * (3 - 2 * xf);
    const sy = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % freq) + freq) % freq;
    const y0 = ((yi % freq) + freq) % freq;
    const x1 = (x0 + 1) % freq;
    const y1 = (y0 + 1) % freq;
    const n = (gx: number, gy: number) => lattice[(gy % grid) * grid + (gx % grid)];
    const a = n(x0, y0);
    const b = n(x1, y0);
    const c = n(x0, y1);
    const d = n(x1, y1);
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      heights[y * size + x] =
        samplePeriodic(u, v, 4, 0.0, 0.0) * 0.48 +
        samplePeriodic(u, v, 8, 0.31, 0.17) * 0.28 +
        samplePeriodic(u, v, 16, 0.59, 0.73) * 0.16 +
        Math.sin((u * 6 + v * 2) * Math.PI * 2) * 0.04 +
        Math.sin((u * -4 + v * 10) * Math.PI * 2) * 0.04;
    }
  }

  const data = new Uint8Array(size * size * 4);
  const strength = 5.4;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xm] - heights[y * size + xp]) * strength;
      const dz = (heights[ym * size + x] - heights[yp * size + x]) * strength;
      const invLen = 1 / Math.hypot(dx, dz, 1);
      const idx = (y * size + x) * 4;
      data[idx] = Math.min(255, Math.max(0, Math.round((dx * invLen * 0.5 + 0.5) * 255)));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round((dz * invLen * 0.5 + 0.5) * 255)));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round((invLen * 0.5 + 0.5) * 255)));
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Dramatic Golden-Hour Shanghai cloud sky dome shader (inspired by the user's sunset harbor reference).
 * Uses a pre-baked seamless noise texture and renders AFTER opaque land/water (renderOrder = 2)
 * so hardware early-Z skips every pixel behind buildings, walls, ground, and harbor water.
 */
export function createGoldenHourSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(480, 28, 18);
  const cloudNoise = createSeamlessNoiseTexture(256, 0x9e3779b9);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    uniforms: {
      sunDir: { value: new THREE.Vector3(0.84, 0.19, -0.5).normalize() },
      zenithColor: { value: new THREE.Color(0x283647) },
      midColor: { value: new THREE.Color(0x6d747c) },
      horizonColor: { value: new THREE.Color(0xe6be8a) },
      sunColor: { value: new THREE.Color(0xfff0c8) },
      uNoise: { value: cloudNoise },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 sunDir;
      uniform vec3 zenithColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunColor;
      uniform sampler2D uNoise;
      uniform float uTime;
      varying vec3 vDir;

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 sky = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        sky = mix(sky, zenithColor, smoothstep(0.24, 0.85, h));

        // Layered cumulus cloud deck sampled from pre-baked seamless noise (2 taps total)
        if (d.y > 0.02) {
          vec2 cuv = d.xz / (d.y + 0.16) * 0.28 + vec2(uTime * 0.0012, 0.0);
          vec2 n1 = texture2D(uNoise, cuv).rg;
          float n2 = texture2D(uNoise, cuv * 2.15 + vec2(0.31, 0.57)).g;
          float cl = n1.r * 0.65 + n1.g * 0.35;
          float density = smoothstep(0.42, 0.78, cl * 0.75 + n2 * 0.25) * smoothstep(0.02, 0.2, d.y);
          float sunAmt = max(dot(d, sunDir), 0.0);
          vec3 cloudDark = vec3(0.32, 0.31, 0.33);
          vec3 cloudLit = mix(vec3(0.95, 0.83, 0.67), sunColor, pow(sunAmt, 3.0));
          vec3 cloudCol = mix(cloudDark, cloudLit, clamp(0.35 + pow(sunAmt, 1.4) * 0.85 + (1.0 - cl) * 0.3, 0.0, 1.0));
          sky = mix(sky, cloudCol, density * 0.86);
        }

        // Dramatic low sunset sun disc & wide golden atmospheric glow
        float sunAmt = max(dot(d, sunDir), 0.0);
        float sun2 = sunAmt * sunAmt;
        float sun6 = sun2 * sun2 * sun2;
        sky += vec3(1.0, 0.78, 0.48) * sun6 * 0.36;
        sky += vec3(1.0, 0.9, 0.68) * pow(sunAmt, 42.0) * 0.65;
        sky += vec3(1.0, 0.98, 0.92) * pow(sunAmt, 320.0) * 1.25;

        // Warm misty sea horizon band
        sky = mix(vec3(0.84, 0.71, 0.56), sky, smoothstep(-0.04, 0.08, d.y));
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Ultra-realistic Fresnel shimmering harbor water shader with golden sun-glint path
 * and deep slate-teal wave reflections.
 * - Uses 2 scrolling mipmapped normal-map taps instead of 12 per-pixel procedural noise loops.
 * - Renders AFTER all opaque land/buildings/vehicles (renderOrder = 1) so hardware early-Z
 *   skips 100% of occluded water pixels beneath the map.
 */
export function createRealisticHarborWater(): {
  mesh: THREE.Mesh;
  uniforms: { uTime: { value: number }; uSunDir: { value: THREE.Vector3 } };
} {
  const geo = new THREE.PlaneGeometry(640, 640, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const normalTex = createSeamlessWaterNormalTexture(256);
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.84, 0.19, -0.5).normalize() },
    uNormalMap: { value: normalTex },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthTest: true,
    depthWrite: true,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform sampler2D uNormalMap;
      varying vec3 vWorldPos;

      void main() {
        float dist = length(vWorldPos.xz);
        // Quick horizon fog-only path far beyond visibility blend
        if (dist > 292.0) {
          gl_FragColor = vec4(0.81, 0.68, 0.53, 1.0);
          return;
        }

        // Smoothly damp fine ripple contrast with distance to prevent horizon aliasing
        float distAtten = 1.0 / (1.0 + dist * 0.016);
        vec2 uv1 = vWorldPos.xz * 0.055 + vec2(uTime * 0.018, -uTime * 0.012);
        vec2 uv2 = mat2(0.80, -0.60, 0.60, 0.80) * (vWorldPos.xz * 0.095) + vec2(-uTime * 0.022, uTime * 0.015);
        vec2 n1 = texture2D(uNormalMap, uv1).rg * 2.0 - 1.0;
        vec2 n2 = texture2D(uNormalMap, uv2).rg * 2.0 - 1.0;
        vec2 ripple = (n1 * 0.62 + n2 * 0.38) * 0.62 * distAtten;
        vec3 N = normalize(vec3(ripple.x, 1.0, ripple.y));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 R = reflect(-V, N);

        // Fresnel effect: deep dark harbor blue-teal down, warm golden overcast sky at grazing angles
        float ndv = 1.0 - max(dot(N, V), 0.0);
        float ndv2 = ndv * ndv;
        float fresnel = clamp(ndv2 * ndv2 * 0.85 + 0.08, 0.0, 1.0);

        vec3 deepWater = vec3(0.045, 0.075, 0.095);
        vec3 skyRefl = mix(vec3(0.76, 0.62, 0.46), vec3(0.24, 0.30, 0.36), clamp(R.y * 2.2, 0.0, 1.0));
        vec3 col = mix(deepWater, skyRefl, fresnel);

        // Soft golden sunset sun glint sparkling across organic wind ripples
        vec3 H = normalize(uSunDir + V);
        float ndh = max(dot(N, H), 0.0);
        float spec = pow(ndh, 220.0) * 1.85 * (0.4 + 0.6 * distAtten);
        float broadGlow = pow(ndh, 20.0) * 0.28;
        col += vec3(1.0, 0.84, 0.58) * (spec + broadGlow);

        // Subtle dark ambient shadow ring near the northern submarine hull
        float subDist = length((vWorldPos.xz - vec2(-7.6, -79.3)) * vec2(0.085, 0.025));
        col *= mix(0.55, 1.0, smoothstep(0.55, 1.35, subDist));

        // Seamless horizon haze blend
        float fogF = smoothstep(85.0, 290.0, dist);
        col = mix(col, vec3(0.81, 0.68, 0.53), fogF * 0.90);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.35;
  mesh.renderOrder = 1;
  return { mesh, uniforms };
}
