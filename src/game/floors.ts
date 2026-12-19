import * as THREE from 'three';

/**
 * Exact UV bounds for the classic Shanghai horizontal floor tiles:
 * - Concrete Warehouse & Courtyard Floor (y=2.51): u:[0.715..0.847], v:[0.579..0.712] (581 horizontal tris; skips 69 vertical wall tris!)
 * - East Interior Tile Floor (y=2.51):             u:[0.419..0.563], v:[0.579..0.712] (168 horizontal tris)
 * - Main Office Raised Checkerboard Floor (y=2.82): u:[0.430..0.570], v:[0.298..0.430] (159 horizontal tris)
 * - Main Office Lobby Terrazzo Floor (y=2.82):     u:[0.430..0.570], v:[0.435..0.572] (28 horizontal tris; height-filtered so roofs untouched!)
 */
const WAREHOUSE_FLOOR_UV = { u0: 0.715, u1: 0.847, v0: 0.579, v1: 0.712 };
const OFFICE_FLOOR_UV = { u0: 0.419, u1: 0.563, v0: 0.579, v1: 0.712 };
const OFFICE_GRID_UV = { u0: 0.430, u1: 0.570, v0: 0.298, v1: 0.430 };
const OFFICE_LOBBY_UV = { u0: 0.430, u1: 0.570, v0: 0.435, v1: 0.572 };

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function fbm(x: number, y: number): number {
  let v = 0;
  let amp = 0.5;
  let fx = x;
  let fy = y;
  for (let o = 0; o < 4; o++) {
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    v += (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy) * amp;
    fx *= 2.02;
    fy *= 2.06;
    amp *= 0.5;
  }
  return v;
}

function tileableNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const tx = x - ix;
  const ty = y - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const w = (n: number) => ((n % freq) + freq) % freq;
  const a = hash2(w(ix) + seed, w(iy) - seed);
  const b = hash2(w(ix + 1) + seed, w(iy) - seed);
  const c = hash2(w(ix) + seed, w(iy + 1) - seed);
  const d = hash2(w(ix + 1) + seed, w(iy + 1) - seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function tileableFbm(u: number, v: number, baseFreq: number, seed: number): number {
  return (
    tileableNoise(u, v, baseFreq, seed) * 0.5 +
    tileableNoise(u, v, baseFreq * 2, seed + 17.3) * 0.25 +
    tileableNoise(u, v, baseFreq * 4, seed + 41.9) * 0.15 +
    tileableNoise(u, v, baseFreq * 8, seed + 73.1) * 0.10
  );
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

function finalizeTileTex(canvas: HTMLCanvasElement, isColor: boolean, aniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, aniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates seamless 1024×1024 industrial troweled warehouse & courtyard concrete slab PBR maps
 * matching classic Shanghai average tone rgb(138, 138, 134) with saw-cut expansion joints,
 * subtle aggregate pitting, trowel arcs, forklift dust tracks & matte oil-damp variation.
 */
function createWarehouseConcreteMaterial(aniso: number): THREE.MeshStandardMaterial {
  const size = 1024;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);
  const [rc, r] = makeCanvas(size, size);

  const aImg = a.createImageData(size, size);
  const bImg = b.createImageData(size, size);
  const rImg = r.createImageData(size, size);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  const slabs = 2; // 2×2 expansion-joint concrete bays per tile (~3.03m slabs!)
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const sy = v * slabs;
    const fy = sy - Math.floor(sy);
    const slabRow = Math.floor(sy);
    const jointDistY = Math.min(fy, 1 - fy) * (size / slabs);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const sx = u * slabs;
      const fx = sx - Math.floor(sx);
      const slabCol = Math.floor(sx);
      const jointDistX = Math.min(fx, 1 - fx) * (size / slabs);
      const jointDist = Math.min(jointDistX, jointDistY);

      const i = (y * size + x) * 4;
      const nMacro = tileableFbm(u, v, 4, 11.2);
      const nMid = tileableFbm(u, v, 12, 29.7);
      const nMicro = hash2(x * 1.13 + 7.1, y * 1.07 - 3.9);
      const slabTint = (hash2(slabCol * 5.7, slabRow * 9.3) - 0.5) * 9.0;

      let rr = 136 + slabTint + (nMacro - 0.5) * 26 + (nMid - 0.5) * 14 + (nMicro - 0.5) * 10;
      let gg = 136 + slabTint + (nMacro - 0.5) * 25 + (nMid - 0.5) * 14 + (nMicro - 0.5) * 10;
      let bb = 131 + slabTint * 0.9 + (nMacro - 0.5) * 24 + (nMid - 0.5) * 13 + (nMicro - 0.5) * 9;

      const damp = Math.max(0, nMacro - 0.58) * 1.4;
      rr -= damp * 14;
      gg -= damp * 14;
      bb -= damp * 12;

      const pit = nMid < 0.25 && nMicro < 0.22 ? 1.0 : 0.0;
      let bump = 138 + (nMid - 0.5) * 44 + (nMicro - 0.5) * 28 - pit * 46;
      let rough = 216 + (nMacro - 0.5) * 28 + (nMicro - 0.5) * 16 - damp * 32;

      if (jointDist < 5.5) {
        if (jointDist < 2.1) {
          rr *= 0.52;
          gg *= 0.52;
          bb *= 0.50;
          bump = 24;
          rough = 242;
        } else {
          const bevel = (jointDist - 2.1) / 3.4;
          const shade = 0.78 + bevel * 0.22;
          rr *= shade;
          gg *= shade;
          bb *= shade;
          bump *= 0.65 + bevel * 0.35;
        }
      }

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(bump);
      bd[i + 3] = 255;

      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(rough);
      rd[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  a.lineCap = 'round';
  for (let c = 0; c < 6; c++) {
    let cx = hash2(c * 3.1, 4.7) * size;
    let cy = hash2(c * 7.3, 1.9) * size;
    let ang = hash2(c, 9.1) * Math.PI * 2;
    a.strokeStyle = 'rgba(54, 52, 48, 0.34)';
    a.lineWidth = 1.2 + hash2(c, 2.3) * 0.9;
    b.strokeStyle = 'rgba(40, 40, 40, 0.5)';
    b.lineWidth = 2.0;
    a.beginPath(); a.moveTo(cx, cy);
    b.beginPath(); b.moveTo(cx, cy);
    for (let s = 0; s < 14; s++) {
      ang += (hash2(c * 13 + s, s * 3.7) - 0.5) * 0.9;
      cx += Math.cos(ang) * 18;
      cy += Math.sin(ang) * 18;
      a.lineTo(cx, cy);
      b.lineTo(cx, cy);
    }
    a.stroke();
    b.stroke();
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTileTex(ac, true, aniso),
    bumpMap: finalizeTileTex(bc, false, aniso),
    bumpScale: 0.048,
    roughnessMap: finalizeTileTex(rc, false, aniso),
    roughness: 0.90,
    metalness: 0.04,
    envMapIntensity: 0.24,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

/**
 * Generates seamless 1024×1024 warm taupe-grey commercial office floor tiles
 * matching classic Shanghai average tone rgb(133, 123, 117) with crisp grout joints.
 */
function createOfficeTileMaterial(aniso: number): THREE.MeshStandardMaterial {
  const size = 1024;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);
  const [rc, r] = makeCanvas(size, size);

  const aImg = a.createImageData(size, size);
  const bImg = b.createImageData(size, size);
  const rImg = r.createImageData(size, size);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  const tiles = 4;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ty = v * tiles;
    const fy = ty - Math.floor(ty);
    const row = Math.floor(ty);
    const distY = Math.min(fy, 1 - fy) * (size / tiles);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const tx = u * tiles;
      const fx = tx - Math.floor(tx);
      const col = Math.floor(tx);
      const distX = Math.min(fx, 1 - fx) * (size / tiles);
      const groutDist = Math.min(distX, distY);

      const i = (y * size + x) * 4;
      const tileTone = (hash2(col * 7.3 + 2.1, row * 11.7 - 5.3) - 0.5) * 14.0;
      const tileWarm = (hash2(col * 3.1 - 8.4, row * 4.9 + 6.2) - 0.5) * 6.0;
      const nMacro = tileableFbm(u, v, 8, 41.5);
      const speck = fbm(x * 0.08 + col * 19, y * 0.08 + row * 23);
      const micro = hash2(x * 1.37 + 3.1, y * 1.29 - 9.4);

      let rr = 135 + tileTone + tileWarm + (nMacro - 0.5) * 16 + (speck - 0.5) * 14 + (micro - 0.5) * 7;
      let gg = 125 + tileTone + (nMacro - 0.5) * 15 + (speck - 0.5) * 13 + (micro - 0.5) * 7;
      let bb = 118 + tileTone - tileWarm * 0.6 + (nMacro - 0.5) * 14 + (speck - 0.5) * 12 + (micro - 0.5) * 6;

      if (micro > 0.965) {
        rr *= 0.78;
        gg *= 0.78;
        bb *= 0.76;
      }

      let bump = 148 + (speck - 0.5) * 18 + (micro - 0.5) * 10;
      let rough = 176 + (nMacro - 0.5) * 34 + (micro - 0.5) * 18;

      if (groutDist < 4.5) {
        if (groutDist < 2.2) {
          rr = 76 + (micro - 0.5) * 12;
          gg = 72 + (micro - 0.5) * 12;
          bb = 68 + (micro - 0.5) * 12;
          bump = 26;
          rough = 244;
        } else {
          const bevel = (groutDist - 2.2) / 2.3;
          const sh = 0.84 + bevel * 0.16;
          rr *= sh;
          gg *= sh;
          bb *= sh;
          bump = 92 + bevel * 56;
          rough = 212 - bevel * 36;
        }
      }

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(bump);
      bd[i + 3] = 255;

      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(rough);
      rd[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  return new THREE.MeshStandardMaterial({
    map: finalizeTileTex(ac, true, aniso),
    bumpMap: finalizeTileTex(bc, false, aniso),
    bumpScale: 0.032,
    roughnessMap: finalizeTileTex(rc, false, aniso),
    roughness: 0.78,
    metalness: 0.06,
    envMapIntensity: 0.34,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

/**
 * Generates seamless 1024×1024 alternating checkerboard commercial raised-access office floor tiles
 * matching the classic main Shanghai office floor (smooth light grey alternating with dimpled darker grey
 * steel-rubber modular panels, crisp recessed seam borders, subtle foot-traffic scuffs, matte sheen).
 */
function createOfficeGridMaterial(aniso: number): THREE.MeshStandardMaterial {
  const size = 1024;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);
  const [rc, r] = makeCanvas(size, size);

  const aImg = a.createImageData(size, size);
  const bImg = b.createImageData(size, size);
  const rImg = r.createImageData(size, size);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  const tiles = 4;
  const tilePx = size / tiles;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ty = v * tiles;
    const fy = ty - Math.floor(ty);
    const row = Math.floor(ty);
    const localY = fy * tilePx;
    const distY = Math.min(fy, 1 - fy) * tilePx;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const tx = u * tiles;
      const fx = tx - Math.floor(tx);
      const col = Math.floor(tx);
      const localX = fx * tilePx;
      const distX = Math.min(fx, 1 - fx) * tilePx;
      const seamDist = Math.min(distX, distY);

      const isRibbed = (row + col) % 2 === 1;
      const i = (y * size + x) * 4;
      const tileTone = (hash2(col * 5.9 + 1.3, row * 8.3 - 4.7) - 0.5) * 9.0;
      const nMacro = tileableFbm(u, v, 6, 53.1);
      const speck = fbm(x * 0.09 + col * 17, y * 0.09 + row * 31);
      const micro = hash2(x * 1.31 + 2.7, y * 1.23 - 6.9);

      let rr: number;
      let gg: number;
      let bb: number;
      let bump: number;
      let rough: number;

      if (isRibbed) {
        const margin = 12;
        const insidePad =
          localX > margin && localX < tilePx - margin && localY > margin && localY < tilePx - margin;
        rr = 118 + tileTone + (nMacro - 0.5) * 14 + (speck - 0.5) * 12 + (micro - 0.5) * 8;
        gg = 121 + tileTone + (nMacro - 0.5) * 14 + (speck - 0.5) * 12 + (micro - 0.5) * 8;
        bb = 124 + tileTone + (nMacro - 0.5) * 13 + (speck - 0.5) * 11 + (micro - 0.5) * 8;
        bump = 128 + (micro - 0.5) * 26;
        rough = 226 + (micro - 0.5) * 20;

        if (insidePad) {
          const ribX = Math.sin((localX / tilePx) * Math.PI * 52) * 0.5 + 0.5;
          const ribY = Math.sin((localY / tilePx) * Math.PI * 18) * 0.5 + 0.5;
          const texVal = ribX * 0.72 + ribY * 0.28;
          const shade = 0.87 + texVal * 0.16;
          rr *= shade;
          gg *= shade;
          bb *= shade;
          bump = 92 + texVal * 82;
          rough = 236 - texVal * 18;
        } else if (seamDist > 4.5) {
          rr = 148 + tileTone + (micro - 0.5) * 7;
          gg = 150 + tileTone + (micro - 0.5) * 7;
          bb = 152 + tileTone + (micro - 0.5) * 7;
          bump = 166;
          rough = 198;
        }
      } else {
        rr = 158 + tileTone + (nMacro - 0.5) * 14 + (speck - 0.5) * 10 + (micro - 0.5) * 6;
        gg = 160 + tileTone + (nMacro - 0.5) * 14 + (speck - 0.5) * 10 + (micro - 0.5) * 6;
        bb = 161 + tileTone + (nMacro - 0.5) * 13 + (speck - 0.5) * 9 + (micro - 0.5) * 6;
        bump = 152 + (speck - 0.5) * 14 + (micro - 0.5) * 10;
        rough = 196 + (nMacro - 0.5) * 28 + (micro - 0.5) * 16;

        for (const cx of [18, tilePx - 18]) {
          for (const cy of [18, tilePx - 18]) {
            const d = Math.hypot(localX - cx, localY - cy);
            if (d < 4.2) {
              const s = 0.62 + (d / 4.2) * 0.38;
              rr *= s; gg *= s; bb *= s;
              bump = 48;
            }
          }
        }
      }

      if (seamDist < 4.2) {
        if (seamDist < 1.9) {
          rr = 66 + (micro - 0.5) * 10;
          gg = 68 + (micro - 0.5) * 10;
          bb = 70 + (micro - 0.5) * 10;
          bump = 22;
          rough = 246;
        } else {
          const bevel = (seamDist - 1.9) / 2.3;
          const sh = 0.80 + bevel * 0.20;
          rr *= sh; gg *= sh; bb *= sh;
          bump *= 0.68 + bevel * 0.32;
        }
      }

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(bump);
      bd[i + 3] = 255;

      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(rough);
      rd[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  return new THREE.MeshStandardMaterial({
    map: finalizeTileTex(ac, true, aniso),
    bumpMap: finalizeTileTex(bc, false, aniso),
    bumpScale: 0.036,
    roughnessMap: finalizeTileTex(rc, false, aniso),
    roughness: 0.86,
    metalness: 0.08,
    envMapIntensity: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

/**
 * Generates seamless 1024×1024 honed warm pale beige-grey terrazzo / commercial concrete landing floor
 * matching the classic floor seen right outside the main office doorway at y=2.82.
 */
function createOfficeLobbyMaterial(aniso: number): THREE.MeshStandardMaterial {
  const size = 1024;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);
  const [rc, r] = makeCanvas(size, size);

  const aImg = a.createImageData(size, size);
  const bImg = b.createImageData(size, size);
  const rImg = r.createImageData(size, size);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  const slabs = 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const sy = v * slabs;
    const fy = sy - Math.floor(sy);
    const distY = Math.min(fy, 1 - fy) * (size / slabs);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const sx = u * slabs;
      const fx = sx - Math.floor(sx);
      const distX = Math.min(fx, 1 - fx) * (size / slabs);
      const jointDist = Math.min(distX, distY);

      const i = (y * size + x) * 4;
      const nMacro = tileableFbm(u, v, 5, 71.3);
      const nMid = tileableFbm(u, v, 14, 19.7);
      const micro = hash2(x * 1.43 + 8.1, y * 1.37 - 4.2);

      let rr = 152 + (nMacro - 0.5) * 32 + (nMid - 0.5) * 18 + (micro - 0.5) * 9;
      let gg = 148 + (nMacro - 0.5) * 30 + (nMid - 0.5) * 17 + (micro - 0.5) * 9;
      let bb = 139 + (nMacro - 0.5) * 28 + (nMid - 0.5) * 16 + (micro - 0.5) * 8;

      if (micro > 0.968) {
        rr -= 28; gg -= 26; bb -= 24;
      } else if (micro < 0.024) {
        rr += 22; gg += 20; bb += 18;
      }

      let bump = 144 + (nMid - 0.5) * 24 + (micro - 0.5) * 14;
      let rough = 198 + (nMacro - 0.5) * 26 + (micro - 0.5) * 16;

      if (jointDist < 3.6) {
        if (jointDist < 1.6) {
          rr *= 0.62; gg *= 0.62; bb *= 0.60;
          bump = 32;
          rough = 240;
        } else {
          const bv = (jointDist - 1.6) / 2.0;
          const sh = 0.86 + bv * 0.14;
          rr *= sh; gg *= sh; bb *= sh;
          bump *= 0.72 + bv * 0.28;
        }
      }

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(bump);
      bd[i + 3] = 255;

      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(rough);
      rd[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);

  return new THREE.MeshStandardMaterial({
    map: finalizeTileTex(ac, true, aniso),
    bumpMap: finalizeTileTex(bc, false, aniso),
    bumpScale: 0.028,
    roughnessMap: finalizeTileTex(rc, false, aniso),
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 0.24,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

function classifyFloorTriangle(
  va: THREE.Vector3,
  vb: THREE.Vector3,
  vc: THREE.Vector3,
  cu: number,
  cv: number,
  tmpE1: THREE.Vector3,
  tmpE2: THREE.Vector3,
  tmpN: THREE.Vector3
): 'warehouse' | 'office' | 'officeGrid' | 'officeLobby' | null {
  const cy = (va.y + vb.y + vc.y) / 3;
  const isBaseY = Math.abs(cy - 2.51) <= 0.08;
  const isOfficeY = Math.abs(cy - 2.82) <= 0.08;
  if (!isBaseY && !isOfficeY) return null;

  tmpE1.subVectors(vb, va);
  tmpE2.subVectors(vc, va);
  tmpN.crossVectors(tmpE1, tmpE2);
  const len = tmpN.length();
  if (len < 1e-6 || tmpN.y / len <= 0.85) return null;

  if (isBaseY) {
    if (
      cu >= WAREHOUSE_FLOOR_UV.u0 &&
      cu <= WAREHOUSE_FLOOR_UV.u1 &&
      cv >= WAREHOUSE_FLOOR_UV.v0 &&
      cv <= WAREHOUSE_FLOOR_UV.v1
    ) {
      return 'warehouse';
    }
    if (
      cu >= OFFICE_FLOOR_UV.u0 &&
      cu <= OFFICE_FLOOR_UV.u1 &&
      cv >= OFFICE_FLOOR_UV.v0 &&
      cv <= OFFICE_FLOOR_UV.v1
    ) {
      return 'office';
    }
  } else if (isOfficeY) {
    if (
      cu >= OFFICE_GRID_UV.u0 &&
      cu <= OFFICE_GRID_UV.u1 &&
      cv >= OFFICE_GRID_UV.v0 &&
      cv <= OFFICE_GRID_UV.v1
    ) {
      return 'officeGrid';
    }
    if (
      cu >= OFFICE_LOBBY_UV.u0 &&
      cu <= OFFICE_LOBBY_UV.u1 &&
      cv >= OFFICE_LOBBY_UV.v0 &&
      cv <= OFFICE_LOBBY_UV.v1
    ) {
      return 'officeLobby';
    }
  }
  return null;
}

/**
 * Strips ONLY the classic upward-facing horizontal warehouse/courtyard & office floor triangles,
 * preserving all vertical walls and upper roofs sharing the same atlas tiles.
 */
export function stripClassicFloorTriangles(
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
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();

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

    if (classifyFloorTriangle(va, vb, vc, cu, cv, e1, e2, n) !== null) {
      continue;
    }
    kept.push(i0, i1, i2);
  }

  const out = srcGeo.clone();
  out.setIndex(kept);
  return out;
}

/**
 * Builds crisp world-space tiled PBR meshes for the warehouse/courtyard concrete floor,
 * east interior tile floor, main office checkerboard raised-grid floor, and lobby terrazzo floor.
 */
export function buildShanghaiFloors(
  mapMeshes: THREE.Mesh[],
  aniso: number,
  receiveShadow: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'shanghai_floors';

  const whPos: number[] = [];
  const whNorm: number[] = [];
  const whUv: number[] = [];

  const offPos: number[] = [];
  const offNorm: number[] = [];
  const offUv: number[] = [];

  const gridPos: number[] = [];
  const gridNorm: number[] = [];
  const gridUv: number[] = [];

  const lobbyPos: number[] = [];
  const lobbyNorm: number[] = [];
  const lobbyUv: number[] = [];

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();

  const whScale = 0.165;
  const offScale = 0.275;
  const gridScale = 0.270;
  const lobbyScale = 0.220;

  for (const mesh of mapMeshes) {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    const idx = geo.getIndex();
    if (!pos || !uv || !idx) continue;

    for (let i = 0; i < idx.count; i += 3) {
      const i0 = idx.getX(i);
      const i1 = idx.getX(i + 1);
      const i2 = idx.getX(i + 2);
      const cu = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
      const cv = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;

      va.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
      vb.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
      vc.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);

      const kind = classifyFloorTriangle(va, vb, vc, cu, cv, e1, e2, n);
      if (!kind) continue;

      if (kind === 'warehouse') {
        for (const p of [va, vb, vc]) {
          whPos.push(p.x, p.y + 0.004, p.z);
          whNorm.push(0, 1, 0);
          whUv.push(p.x * whScale, p.z * whScale);
        }
      } else if (kind === 'office') {
        for (const p of [va, vb, vc]) {
          offPos.push(p.x, p.y + 0.005, p.z);
          offNorm.push(0, 1, 0);
          offUv.push(p.x * offScale, p.z * offScale);
        }
      } else if (kind === 'officeGrid') {
        for (const p of [va, vb, vc]) {
          gridPos.push(p.x, p.y + 0.005, p.z);
          gridNorm.push(0, 1, 0);
          gridUv.push(p.x * gridScale, p.z * gridScale);
        }
      } else {
        for (const p of [va, vb, vc]) {
          lobbyPos.push(p.x, p.y + 0.005, p.z);
          lobbyNorm.push(0, 1, 0);
          lobbyUv.push(p.x * lobbyScale, p.z * lobbyScale);
        }
      }
    }
  }

  if (whPos.length > 0) {
    const whGeo = new THREE.BufferGeometry();
    whGeo.setAttribute('position', new THREE.Float32BufferAttribute(whPos, 3));
    whGeo.setAttribute('normal', new THREE.Float32BufferAttribute(whNorm, 3));
    whGeo.setAttribute('uv', new THREE.Float32BufferAttribute(whUv, 2));
    const whMesh = new THREE.Mesh(whGeo, createWarehouseConcreteMaterial(aniso));
    whMesh.name = 'floor_warehouse_concrete';
    whMesh.receiveShadow = receiveShadow;
    group.add(whMesh);
  }

  if (offPos.length > 0) {
    const offGeo = new THREE.BufferGeometry();
    offGeo.setAttribute('position', new THREE.Float32BufferAttribute(offPos, 3));
    offGeo.setAttribute('normal', new THREE.Float32BufferAttribute(offNorm, 3));
    offGeo.setAttribute('uv', new THREE.Float32BufferAttribute(offUv, 2));
    const offMesh = new THREE.Mesh(offGeo, createOfficeTileMaterial(aniso));
    offMesh.name = 'floor_office_tiles';
    offMesh.receiveShadow = receiveShadow;
    group.add(offMesh);
  }

  if (gridPos.length > 0) {
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPos, 3));
    gridGeo.setAttribute('normal', new THREE.Float32BufferAttribute(gridNorm, 3));
    gridGeo.setAttribute('uv', new THREE.Float32BufferAttribute(gridUv, 2));
    const gridMesh = new THREE.Mesh(gridGeo, createOfficeGridMaterial(aniso));
    gridMesh.name = 'floor_main_office_grid';
    gridMesh.receiveShadow = receiveShadow;
    group.add(gridMesh);
  }

  if (lobbyPos.length > 0) {
    const lobbyGeo = new THREE.BufferGeometry();
    lobbyGeo.setAttribute('position', new THREE.Float32BufferAttribute(lobbyPos, 3));
    lobbyGeo.setAttribute('normal', new THREE.Float32BufferAttribute(lobbyNorm, 3));
    lobbyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(lobbyUv, 2));
    const lobbyMesh = new THREE.Mesh(lobbyGeo, createOfficeLobbyMaterial(aniso));
    lobbyMesh.name = 'floor_office_lobby';
    lobbyMesh.receiveShadow = receiveShadow;
    group.add(lobbyMesh);
  }

  return group;
}
