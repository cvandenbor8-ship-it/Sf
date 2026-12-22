import * as THREE from 'three';
import { isInsideTwoContainerWarehouses } from './warehouses';

/**
 * Remastered architectural facade styles for ALL non-warehouse Shanghai buildings,
 * modeled directly on the user's 4 reference images:
 *
 * 1. `creamStucco`  — Warm cream-beige peeling industrial stucco/plaster with dark rain grime
 *                     & horizontal riveted rusted steel trim bands (ref: 800abfd0-...png).
 *                     Used on the central harbor building (released from corrugated steel!)
 *                     and other non-warehouse corrugated-atlas walls outside the 2 container warehouses.
 * 2. `mossyPlaster` — Lower mossy weathered white-grey painted brick + concrete cornice ledge
 *                     + upper grimy cracked raw concrete plaster (ref: cf38e360-...png).
 *                     Used on atlas tiles (4,5), (6,6), and (0,0).
 * 3. `whiteTile`    — Off-white horizontal rectangular ceramic facade tiles with thin grey grout,
 *                     concrete roof parapet & dark charcoal baseboard plinth (ref: ccf017c6-...png).
 *                     Used on atlas tile (4,3).
 * 4. `twoToneBrick` — Upper weathered terracotta-red harbor brick + pale limestone belt course
 *                     + lower dark charred brown-grey brick plinth (ref: 39066043810_...jpg).
 *                     Used on atlas tiles (1,0) and (4,2).
 * 5. `flatRoof`     — Weathered dark tar-and-gravel / concrete flat roof slab for all non-warehouse roofs.
 */

type FacadeKind = 'creamStucco' | 'mossyPlaster' | 'whiteTile' | 'twoToneBrick' | 'flatRoof';

const REGIONS = {
  // Former corrugated regions outside the 2 container warehouses -> cream peeling stucco w/ riveted rust bands!
  corrA: { u0: 0.286, u1: 0.429, v0: 0.571, v1: 0.714 }, // (2,4)
  corrB: { u0: 0.714, u1: 0.857, v0: 0.857, v1: 1.000 }, // (5,6)
  corrC: { u0: 0.857, u1: 1.000, v0: 0.571, v1: 0.640 }, // (6,4 top only; keeps door metal below!)
  // Concrete/brick/plaster buildings -> mossy brick lower + concrete ledge + grimy cracked plaster upper!
  mossyA: { u0: 0.571, u1: 0.714, v0: 0.714, v1: 0.857 }, // (4,5)
  mossyB: { u0: 0.857, u1: 1.000, v0: 0.857, v1: 1.000 }, // (6,6)
  mossyC: { u0: 0.000, u1: 0.143, v0: 0.000, v1: 0.143 }, // (0,0)
  // South tiled building -> white horizontal ceramic tiles + dark charcoal plinth!
  tile: { u0: 0.571, u1: 0.714, v0: 0.429, v1: 0.571 }, // (4,3)
  // Perimeter & courtyard brick walls -> terracotta-red upper brick + concrete band + dark lower brick!
  brickA: { u0: 0.143, u1: 0.286, v0: 0.000, v1: 0.143 }, // (1,0)
  brickB: { u0: 0.571, u1: 0.714, v0: 0.286, v1: 0.429 }, // (4,2)
};

function inBox(cu: number, cv: number, b: { u0: number; u1: number; v0: number; v1: number }): boolean {
  return cu >= b.u0 && cu <= b.u1 && cv >= b.v0 && cv <= b.v1;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function fbm2(x: number, y: number): number {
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
    fx *= 2.04;
    fy *= 2.07;
    amp *= 0.5;
  }
  return v;
}

function tileableNoise(u: number, v: number, fx: number, fy: number, seed: number): number {
  const x = u * fx;
  const y = v * fy;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const tx = x - ix;
  const ty = y - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const wx = (n: number) => ((n % fx) + fx) % fx;
  const wy = (n: number) => ((n % fy) + fy) % fy;
  const a = hash2(wx(ix) + seed, wy(iy) - seed);
  const b = hash2(wx(ix + 1) + seed, wy(iy) - seed);
  const c = hash2(wx(ix) + seed, wy(iy + 1) - seed);
  const d = hash2(wx(ix + 1) + seed, wy(iy + 1) - seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function tileableFbm(u: number, v: number, fx: number, fy: number, seed: number): number {
  return (
    tileableNoise(u, v, fx, fy, seed) * 0.5 +
    tileableNoise(u, v, fx * 2, fy * 2, seed + 17.3) * 0.25 +
    tileableNoise(u, v, fx * 4, fy * 4, seed + 41.9) * 0.15 +
    tileableNoise(u, v, fx * 8, fy * 8, seed + 73.1) * 0.10
  );
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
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
  clampV = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = clampV ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(4, aniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1) Warm cream-beige peeling industrial stucco/plaster with horizontal riveted rusted steel bands
 *    modeled directly on ref image 800abfd0-...png!
 *    UV v maps vertically from ground y=2.51 (v=0 -> canvas bottom) to y=10.51 (v=1 -> canvas top),
 *    placing riveted rusted steel bands at: baseboard (y≈2.5..2.85), mid-story belt (y≈6.1..6.5),
 *    and roofline fascia (y≈10.05..10.5).
 */
function createCreamStuccoMaterial(aniso: number): THREE.MeshStandardMaterial {
  const size = 1024;
  const [ac, a] = makeCanvas(size, size);
  const [bc, b] = makeCanvas(size, size);
  const [rc, r] = makeCanvas(size, size);
  const [mc, m] = makeCanvas(size, size);

  const aImg = a.createImageData(size, size);
  const bImg = b.createImageData(size, size);
  const rImg = r.createImageData(size, size);
  const mImg = m.createImageData(size, size);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;
  const md = mImg.data;

  // Canvas y=0 is TOP (world y=10.51m), y=1023 is BOTTOM (world y=2.51m) -> 8.0m vertical span!
  const isBandAt = (worldY: number): { inBand: boolean; localT: number; belowDist: number } => {
    const bands: Array<[number, number]> = [
      [2.51, 2.86], // Baseboard rusted steel plinth
      [6.18, 6.56], // Mid-story horizontal rusted steel belt course
      [10.08, 10.51], // Upper parapet rusted steel fascia
    ];
    let belowDist = 99;
    for (const [y0, y1] of bands) {
      if (worldY >= y0 && worldY <= y1) {
        return { inBand: true, localT: (worldY - y0) / (y1 - y0), belowDist: 0 };
      }
      if (worldY < y0) {
        belowDist = Math.min(belowDist, y0 - worldY);
      }
    }
    return { inBand: false, localT: 0, belowDist };
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const worldY = 10.51 - v * 8.0;
    const band = isBandAt(worldY);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = (y * size + x) * 4;

      const nMacro = tileableFbm(u, v, 4, 4, 17.3);
      const nFine = tileableFbm(u, v, 18, 18, 43.1);
      const nPeel = tileableFbm(u, v, 8, 8, 79.4);
      const nStreak = tileableFbm(u, v, 28, 3, 107.9);
      const micro = hash2(x * 1.37 + 2.1, y * 1.29 - 5.3);

      if (band.inBand) {
        // Weathered riveted rusted steel band matching 800abfd0-...png
        const nRust = tileableFbm(u, v, 10, 4, 131.7);
        const rustAmt = smoothstep(0.32, 0.72, nRust * 0.65 + nFine * 0.35);
        let rr = 96 + (nMacro - 0.5) * 26 + (micro - 0.5) * 12;
        let gg = 78 + (nMacro - 0.5) * 22 + (micro - 0.5) * 10;
        let bb = 68 + (nMacro - 0.5) * 18 + (micro - 0.5) * 10;
        // Blend oxidized rust brown patches
        rr = rr * (1 - rustAmt * 0.65) + (112 + (nFine - 0.5) * 26) * (rustAmt * 0.65);
        gg = gg * (1 - rustAmt * 0.65) + (68 + (nFine - 0.5) * 18) * (rustAmt * 0.65);
        bb = bb * (1 - rustAmt * 0.65) + (48 + (nFine - 0.5) * 14) * (rustAmt * 0.65);

        // Beveled dark top/bottom edges of steel strip
        const edgeDist = Math.min(band.localT, 1 - band.localT);
        let bump = 186 + (nFine - 0.5) * 28 + (micro - 0.5) * 14;
        if (edgeDist < 0.14) {
          const bv = edgeDist / 0.14;
          rr *= 0.48 + bv * 0.52;
          gg *= 0.48 + bv * 0.52;
          bb *= 0.48 + bv * 0.52;
          bump = 96 + bv * 90;
        }
        let rough = 204 + rustAmt * 38;
        let metal = 112 * (1 - rustAmt * 0.72);

        // Raised domed steel rivets spaced along band (6 per 6m tile ≈ 1.0m apart!)
        const rivetFreq = 6;
        const rCell = (u * rivetFreq) % 1;
        const dx = (rCell - 0.5) * (size / rivetFreq);
        const dy = (band.localT - 0.5) * 48;
        const dRivet = Math.hypot(dx, dy);
        if (dRivet < 9.5) {
          if (dRivet < 6.4) {
            const dome = 1 - (dRivet / 6.4) * 0.42;
            const light = Math.max(0.45, Math.min(1.25, 0.96 - (dy / 6.4) * 0.28 - (dx / 6.4) * 0.14));
            rr = 148 * dome * light;
            gg = 136 * dome * light;
            bb = 128 * dome * light;
            bump = 244 - (dRivet / 6.4) * 32;
            rough = 132;
            metal = 190;
          } else {
            // Dark shadow ring + rust halo around rivet base
            rr *= 0.52;
            gg *= 0.46;
            bb *= 0.42;
            bump = 118;
            rough = 240;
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
        md[i] = md[i + 1] = md[i + 2] = clampByte(metal);
        md[i + 3] = 255;
        continue;
      }

      // Warm cream-beige industrial stucco/plaster body
      let rr = 194 + (nMacro - 0.5) * 28 + (nFine - 0.5) * 20 + (micro - 0.5) * 14;
      let gg = 186 + (nMacro - 0.5) * 26 + (nFine - 0.5) * 19 + (micro - 0.5) * 14;
      let bb = 169 + (nMacro - 0.5) * 24 + (nFine - 0.5) * 18 + (micro - 0.5) * 12;

      let bump = 148 + (nFine - 0.5) * 44 + (micro - 0.5) * 26;
      let rough = 228 + (nMacro - 0.5) * 20 + (micro - 0.5) * 12;

      // Flaking / peeling paint patches exposing darker raw grey cement plaster underneath (crisp jagged chip edges!)
      const nChipHi = tileableFbm(u, v, 24, 24, 177.3);
      const nChipLo = tileableFbm(u, v, 9, 9, 89.2);
      const peelVal = nPeel * 0.42 + nChipLo * 0.34 + nChipHi * 0.24;
      if (peelVal > 0.65) {
        const edge = smoothstep(0.65, 0.68, peelVal);
        const rawR = 136 + (nFine - 0.5) * 26 + (micro - 0.5) * 16;
        const rawG = 132 + (nFine - 0.5) * 25 + (micro - 0.5) * 16;
        const rawB = 123 + (nFine - 0.5) * 22 + (micro - 0.5) * 14;
        rr = rr * (1 - edge) + rawR * edge;
        gg = gg * (1 - edge) + rawG * edge;
        bb = bb * (1 - edge) + rawB * edge;
        // Crisp dark chipped paint-flake shadow border
        const rim = 1 - Math.abs(peelVal - 0.662) / 0.015;
        if (rim > 0) {
          rr *= 1 - rim * 0.36;
          gg *= 1 - rim * 0.36;
          bb *= 1 - rim * 0.36;
        }
        bump -= edge * 54;
        rough = 246;
      }

      // Vertical rainwater grime streaks pouring down from each rusted steel band above!
      if (band.belowDist < 1.35) {
        const fade = 1 - band.belowDist / 1.35;
        const streak = (0.35 + nStreak * 0.95) * fade * fade;
        const dark = Math.min(0.46, streak * 0.52);
        rr *= 1 - dark;
        gg *= 1 - dark * 1.03;
        bb *= 1 - dark * 1.08;
        // Crisp dark contact shadow right underneath steel trim ledge
        if (band.belowDist < 0.08) {
          const ao = 0.52 + (band.belowDist / 0.08) * 0.48;
          rr *= ao; gg *= ao; bb *= ao;
        }
      }

      // Ground splash grime near baseboard
      const groundDist = worldY - 2.86;
      if (groundDist >= 0 && groundDist < 0.75) {
        const gd = (1 - groundDist / 0.75) * (0.4 + nMacro * 0.6);
        rr *= 1 - gd * 0.24;
        gg *= 1 - gd * 0.24;
        bb *= 1 - gd * 0.22;
      }

      ad[i] = clampByte(rr);
      ad[i + 1] = clampByte(gg);
      ad[i + 2] = clampByte(bb);
      ad[i + 3] = 255;
      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(bump);
      bd[i + 3] = 255;
      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(rough);
      rd[i + 3] = 255;
      md[i] = md[i + 1] = md[i + 2] = 6;
      md[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);
  m.putImageData(mImg, 0, 0);

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso, true),
    bumpMap: finalizeTex(bc, false, aniso, true),
    bumpScale: 0.068,
    roughnessMap: finalizeTex(rc, false, aniso, true),
    metalnessMap: finalizeTex(mc, false, aniso, true),
    roughness: 1.0,
    metalness: 1.0,
    vertexColors: true,
    side: THREE.DoubleSide,
    envMapIntensity: 0.28,
  });
}

/**
 * 2) Mossy weathered white-grey painted brick lower story + projecting concrete cornice ledge
 *    + grimy cracked raw concrete plaster upper story (ref: cf38e360-...png!).
 *    UV v maps vertically from world y=2.51 to y=10.8m (8.29m span):
 *    - y=2.51..6.28m: mossy white-grey painted running-bond brick
 *    - y=6.28..6.86m: weathered concrete cornice belt ledge
 *    - y=6.86..10.8m: grimy cracked raw concrete plaster + roof staining
 */
function createMossyPlasterMaterial(aniso: number): THREE.MeshStandardMaterial {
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

  const brickCols = 32; // ~0.26m brick length across widened 8.4m tile (breaks up vertical streak repetition!)
  const cols = 32;
  const courseH = 0.088; // ~8.8cm brick course height in world meters!

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const worldY = 10.8 - v * 8.29;
    const inCornice = worldY >= 6.28 && worldY <= 6.86;
    const isBrick = worldY < 6.28;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = (y * size + x) * 4;

      const nMacro = tileableFbm(u, v, 4, 4, 21.7);
      const nMid = tileableFbm(u, v, 12, 12, 57.3);
      const nStreak = tileableFbm(u, v, 26, 3, 91.1);
      const nMoss = tileableFbm(u, v, 9, 6, 143.7);
      const micro = hash2(x * 1.41 + 1.9, y * 1.33 - 7.4);

      let rr: number;
      let gg: number;
      let bb: number;
      let bump: number;
      let rough: number;

      if (inCornice) {
        // Projecting weathered grey concrete cornice belt band
        const ct = (worldY - 6.28) / 0.58;
        rr = 158 + (nMacro - 0.5) * 28 + (nMid - 0.5) * 18 + (micro - 0.5) * 12;
        gg = 156 + (nMacro - 0.5) * 27 + (nMid - 0.5) * 18 + (micro - 0.5) * 12;
        bb = 150 + (nMacro - 0.5) * 26 + (nMid - 0.5) * 17 + (micro - 0.5) * 11;
        // Dark vertical rainwater drips on ledge face
        const drip = smoothstep(0.45, 0.85, nStreak) * (0.28 + (1 - ct) * 0.25);
        rr *= 1 - drip * 0.55;
        gg *= 1 - drip * 0.52;
        bb *= 1 - drip * 0.58;
        // Crisp top highlight lip & dark underside shadow line
        bump = 210 + (nMid - 0.5) * 24;
        if (ct < 0.14) {
          const sh = 0.36 + (ct / 0.14) * 0.64;
          rr *= sh; gg *= sh; bb *= sh;
          bump = 64 + (ct / 0.14) * 146;
        } else if (ct > 0.86) {
          const topSh = 0.68 + ((1 - ct) / 0.14) * 0.32;
          rr *= topSh; gg *= topSh; bb *= topSh;
        }
        rough = 224 + (micro - 0.5) * 18;
      } else if (isBrick) {
        // Lower mossy weathered white-grey painted brick wall!
        const rowF = (worldY - 2.51) / courseH;
        const rowIdx = Math.floor(rowF);
        const fy = rowF - rowIdx;
        const colShift = (rowIdx % 2) * 0.5;
        const colF = u * cols + colShift;
        const colIdx = Math.floor(colF);
        const fx = colF - colIdx;

        const isMortar = fy < 0.13 || fy > 0.94 || fx < 0.045 || fx > 0.955;
        const brickTint = (hash2(colIdx * 7.3 + 1.1, rowIdx * 13.7 - 3.9) - 0.5) * 26;

        if (isMortar) {
          rr = 86 + (nMid - 0.5) * 22 + (micro - 0.5) * 14;
          gg = 85 + (nMid - 0.5) * 21 + (micro - 0.5) * 14;
          bb = 80 + (nMid - 0.5) * 20 + (micro - 0.5) * 12;
          bump = 44 + (micro - 0.5) * 20;
          rough = 248;
        } else {
          rr = 166 + brickTint + (nMacro - 0.5) * 24 + (nMid - 0.5) * 18 + (micro - 0.5) * 14;
          gg = 165 + brickTint + (nMacro - 0.5) * 23 + (nMid - 0.5) * 18 + (micro - 0.5) * 14;
          bb = 160 + brickTint + (nMacro - 0.5) * 22 + (nMid - 0.5) * 17 + (micro - 0.5) * 13;
          bump = 158 + (nMid - 0.5) * 32 + (micro - 0.5) * 20;
          rough = 226 + (micro - 0.5) * 18;
        }

        // Heavy vertical dark moss/algae & damp soot streaks pouring down from cornice ledge!
        const distBelowCornice = 6.28 - worldY;
        const upperDrip = distBelowCornice < 2.2 ? (1 - distBelowCornice / 2.2) * 0.48 : 0;
        const lowerDamp = worldY < 3.4 ? (1 - (worldY - 2.51) / 0.89) * 0.36 : 0;
        const mossSignal = nMoss * 0.45 + nStreak * 0.42 + upperDrip + lowerDamp;
        const mossMask = smoothstep(0.56, 0.90, mossSignal);
        if (mossMask > 0.01) {
          const mR = 54 + (nMid - 0.5) * 16;
          const mG = 60 + (nMid - 0.5) * 18;
          const mB = 47 + (nMid - 0.5) * 14;
          const mm = mossMask * 0.84;
          rr = rr * (1 - mm) + mR * mm;
          gg = gg * (1 - mm) + mG * mm;
          bb = bb * (1 - mm) + mB * mm;
          rough = Math.max(rough, 242);
        }
        // Crisp dark contact shadow right under projecting cornice
        if (distBelowCornice < 0.22) {
          const ao = 0.40 + (distBelowCornice / 0.22) * 0.60;
          rr *= ao; gg *= ao; bb *= ao;
        }
      } else {
        // Upper grimy cracked raw concrete plaster wall!
        rr = 158 + (nMacro - 0.5) * 36 + (nMid - 0.5) * 24 + (micro - 0.5) * 16;
        gg = 155 + (nMacro - 0.5) * 35 + (nMid - 0.5) * 23 + (micro - 0.5) * 16;
        bb = 148 + (nMacro - 0.5) * 32 + (nMid - 0.5) * 22 + (micro - 0.5) * 15;
        bump = 144 + (nMid - 0.5) * 44 + (micro - 0.5) * 28;
        rough = 232 + (nMacro - 0.5) * 18;

        // Vertical rain & soot stains from roofline coping and around ledge base
        const stain = smoothstep(0.42, 0.82, nStreak) * 0.30;
        const nearTop = worldY > 9.6 ? (worldY - 9.6) / 1.2 * 0.38 : 0;
        const nearLedge = worldY < 7.45 ? (7.45 - worldY) / 0.59 * 0.26 : 0;
        const grime = Math.min(0.55, stain + nearTop * (0.4 + nStreak * 0.8) + nearLedge);
        rr *= 1 - grime;
        gg *= 1 - grime * 0.99;
        bb *= 1 - grime * 1.04;
      }

      void brickCols;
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

  // Branching hairline concrete cracks on the upper plaster zone (y = 0 .. 480 px!)
  a.lineCap = 'round';
  b.lineCap = 'round';
  for (let c = 0; c < 11; c++) {
    let cx = hash2(c * 5.1, 2.3) * size;
    let cy = hash2(c * 8.7, 9.1) * 440;
    let ang = Math.PI * 0.5 + (hash2(c, 4.4) - 0.5) * 1.1;
    a.strokeStyle = 'rgba(54, 52, 48, 0.52)';
    a.lineWidth = 1.0 + hash2(c, 6.6) * 1.2;
    b.strokeStyle = 'rgba(30, 30, 30, 0.72)';
    b.lineWidth = 2.0;
    a.beginPath(); a.moveTo(cx, cy);
    b.beginPath(); b.moveTo(cx, cy);
    for (let s = 0; s < 14; s++) {
      ang += (hash2(c * 17 + s, s * 2.9) - 0.5) * 0.85;
      cx += Math.cos(ang) * 16;
      cy += Math.sin(ang) * 16;
      if (cy > 470) break;
      a.lineTo(cx, cy);
      b.lineTo(cx, cy);
    }
    a.stroke();
    b.stroke();
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(ac, true, aniso, true),
    bumpMap: finalizeTex(bc, false, aniso, true),
    bumpScale: 0.072,
    roughnessMap: finalizeTex(rc, false, aniso, true),
    roughness: 1.0,
    metalness: 0.04,
    vertexColors: true,
    side: THREE.DoubleSide,
    envMapIntensity: 0.24,
  });
}

/**
 * 3) Off-white horizontal rectangular ceramic facade tiles with thin grey grout lines,
 *    weathered concrete parapet coping band at top, and dark charcoal concrete baseboard plinth
 *    modeled directly on ref image ccf017c6-...png!
 *    UV v maps vertically from world y=2.51 to y=8.70m (6.19m span).
 */
function createWhiteTileMaterial(aniso: number): THREE.MeshStandardMaterial {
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

  const tileCols = 16; // ~0.34m horizontal tile length at 5.4m tile width
  const tileRows = 44; // ~0.11m crisp horizontal ceramic course height

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const worldY = 8.70 - v * 6.19;
    const inPlinth = worldY < 3.30;
    const inParapet = worldY > 8.15;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = (y * size + x) * 4;

      const nMacro = tileableFbm(u, v, 4, 4, 37.2);
      const nStreak = tileableFbm(u, v, 24, 3, 61.9);
      const micro = hash2(x * 1.37 + 4.3, y * 1.29 - 2.1);

      let rr: number;
      let gg: number;
      let bb: number;
      let bump: number;
      let rough: number;

      if (inPlinth) {
        // Dark charcoal weathered concrete baseboard plinth (exact match to ccf017c6-...png!)
        rr = 66 + (nMacro - 0.5) * 20 + (micro - 0.5) * 14;
        gg = 67 + (nMacro - 0.5) * 20 + (micro - 0.5) * 14;
        bb = 66 + (nMacro - 0.5) * 19 + (micro - 0.5) * 13;
        const drip = worldY > 3.16 ? (worldY - 3.16) / 0.14 : 0;
        rr *= 1 - drip * 0.25;
        gg *= 1 - drip * 0.25;
        bb *= 1 - drip * 0.25;
        bump = 136 + (nMacro - 0.5) * 32 + (micro - 0.5) * 22;
        rough = 228 + (micro - 0.5) * 18;
      } else if (inParapet) {
        // Weathered grey concrete parapet band at top
        rr = 112 + (nMacro - 0.5) * 30 + (micro - 0.5) * 14;
        gg = 110 + (nMacro - 0.5) * 28 + (micro - 0.5) * 14;
        bb = 104 + (nMacro - 0.5) * 26 + (micro - 0.5) * 13;
        const streak = smoothstep(0.45, 0.82, nStreak) * 0.34;
        rr *= 1 - streak; gg *= 1 - streak; bb *= 1 - streak;
        bump = 152 + (nMacro - 0.5) * 34;
        rough = 232;
      } else {
        // Crisp off-white horizontal stacked ceramic facade tiles
        const ty = ((worldY - 3.30) / (8.15 - 3.30)) * tileRows;
        const rIdx = Math.floor(ty);
        const fy = ty - rIdx;
        const tx = u * tileCols;
        const cIdx = Math.floor(tx);
        const fx = tx - cIdx;

        const isGrout = fy < 0.095 || fy > 0.945 || fx < 0.025 || fx > 0.975;
        const tileTone = (hash2(cIdx * 5.7 + 1.3, rIdx * 11.1 - 3.7) - 0.5) * 10;

        if (isGrout) {
          rr = 132 + (micro - 0.5) * 14;
          gg = 131 + (micro - 0.5) * 14;
          bb = 126 + (micro - 0.5) * 12;
          bump = 62;
          rough = 238;
        } else {
          rr = 204 + tileTone + (nMacro - 0.5) * 14 + (micro - 0.5) * 7;
          gg = 202 + tileTone + (nMacro - 0.5) * 14 + (micro - 0.5) * 7;
          bb = 195 + tileTone + (nMacro - 0.5) * 13 + (micro - 0.5) * 7;
          // Subtle rain staining near top parapet & bottom plinth edge
          const topStain = worldY > 7.55 ? (worldY - 7.55) / 0.6 * (0.2 + nStreak * 0.45) : 0;
          const botStain = worldY < 3.65 ? (3.65 - worldY) / 0.35 * 0.14 : 0;
          const st = Math.min(0.28, topStain + botStain);
          rr *= 1 - st; gg *= 1 - st; bb *= 1 - st * 1.05;
          bump = 166 + (micro - 0.5) * 8;
          rough = 148 + (nMacro - 0.5) * 28; // Subtle ceramic satin sheen!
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
    map: finalizeTex(ac, true, aniso, true),
    bumpMap: finalizeTex(bc, false, aniso, true),
    bumpScale: 0.042,
    roughnessMap: finalizeTex(rc, false, aniso, true),
    roughness: 1.0,
    metalness: 0.08,
    vertexColors: true,
    side: THREE.DoubleSide,
    envMapIntensity: 0.34,
  });
}

/**
 * 4) Two-tone harbor brick masonry modeled directly on ref image 39066043810_...jpg:
 *    - Lower plinth (y=2.51..4.05m): dark weathered charred-brown & slate brick
 *    - Mid belt band (y=4.05..4.42m): pale weathered limestone/concrete sill course
 *    - Upper wall (y=4.42..10.8m): warm weathered terracotta-red running-bond harbor brick
 */
function createTwoToneBrickMaterial(aniso: number): THREE.MeshStandardMaterial {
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

  const cols = 18; // ~0.27m brick pitch across ~4.8m horizontal tile
  const courseH = 0.082; // ~8.2cm realistic brick height

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const worldY = 10.8 - v * 8.29;
    const inBelt = worldY >= 4.05 && worldY <= 4.42;
    const isLower = worldY < 4.05;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = (y * size + x) * 4;

      const nMacro = tileableFbm(u, v, 4, 4, 29.1);
      const nMid = tileableFbm(u, v, 14, 14, 67.8);
      const micro = hash2(x * 1.43 + 3.7, y * 1.31 - 5.9);

      let rr: number;
      let gg: number;
      let bb: number;
      let bump: number;
      let rough: number;

      if (inBelt) {
        const bt = (worldY - 4.05) / 0.37;
        rr = 166 + (nMacro - 0.5) * 28 + (nMid - 0.5) * 22 + (micro - 0.5) * 14;
        gg = 165 + (nMacro - 0.5) * 27 + (nMid - 0.5) * 22 + (micro - 0.5) * 14;
        bb = 158 + (nMacro - 0.5) * 25 + (nMid - 0.5) * 20 + (micro - 0.5) * 12;
        bump = 204 + (nMid - 0.5) * 28;
        if (bt < 0.16) {
          const ao = 0.48 + (bt / 0.16) * 0.52;
          rr *= ao; gg *= ao; bb *= ao;
          bump = 90 + (bt / 0.16) * 114;
        }
        rough = 228;
      } else {
        const rowF = (worldY - 2.51) / courseH;
        const rowIdx = Math.floor(rowF);
        const fy = rowF - rowIdx;
        const colShift = (rowIdx % 2) * 0.5;
        const colF = u * cols + colShift;
        const colIdx = Math.floor(colF);
        const fx = colF - colIdx;

        const isMortar = fy < 0.14 || fy > 0.94 || fx < 0.05 || fx > 0.95;
        const bVar = hash2(colIdx * 9.1 + 2.3, rowIdx * 15.7 - 4.1);
        const bTone = (bVar - 0.5) * 32;

        if (isMortar) {
          if (isLower) {
            rr = 104 + (nMid - 0.5) * 24;
            gg = 98 + (nMid - 0.5) * 22;
            bb = 90 + (nMid - 0.5) * 20;
          } else {
            rr = 158 + (nMid - 0.5) * 22;
            gg = 148 + (nMid - 0.5) * 20;
            bb = 132 + (nMid - 0.5) * 18;
          }
          bump = 42 + (micro - 0.5) * 20;
          rough = 248;
        } else if (isLower) {
          // Dark weathered brown / charcoal-plum lower brick plinth!
          const darkClinker = bVar > 0.72 ? 0.68 : 1.0;
          rr = (92 + bTone * 0.8 + (nMacro - 0.5) * 20 + (micro - 0.5) * 14) * darkClinker;
          gg = (62 + bTone * 0.5 + (nMacro - 0.5) * 16 + (micro - 0.5) * 12) * darkClinker;
          bb = (56 + bTone * 0.4 + (nMacro - 0.5) * 14 + (micro - 0.5) * 10) * darkClinker;
          bump = 160 + (nMid - 0.5) * 36 + (micro - 0.5) * 22;
          rough = 232 + (micro - 0.5) * 16;
          // Contact shadow right below concrete belt ledge
          const dBelt = 4.05 - worldY;
          if (dBelt < 0.20) {
            const ao = 0.46 + (dBelt / 0.20) * 0.54;
            rr *= ao; gg *= ao; bb *= ao;
          }
        } else {
          // Warm weathered terracotta-red upper harbor brick!
          const darkClinker = bVar > 0.90 ? 0.72 : 1.0;
          rr = (172 + bTone + (nMacro - 0.5) * 22 + (micro - 0.5) * 14) * darkClinker;
          gg = (100 + bTone * 0.58 + (nMacro - 0.5) * 16 + (micro - 0.5) * 12) * darkClinker;
          bb = (68 + bTone * 0.42 + (nMacro - 0.5) * 14 + (micro - 0.5) * 10) * darkClinker;
          bump = 162 + (nMid - 0.5) * 36 + (micro - 0.5) * 20;
          rough = 228 + (micro - 0.5) * 18;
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
    map: finalizeTex(ac, true, aniso, true),
    bumpMap: finalizeTex(bc, false, aniso, true),
    bumpScale: 0.068,
    roughnessMap: finalizeTex(rc, false, aniso, true),
    roughness: 1.0,
    metalness: 0.04,
    vertexColors: true,
    side: THREE.DoubleSide,
    envMapIntensity: 0.22,
  });
}

/**
 * 5) Weathered flat industrial tar-and-gravel / concrete roof slab for all non-warehouse buildings.
 */
function createFlatRoofMaterial(aniso: number): THREE.MeshStandardMaterial {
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

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const seamY = Math.min((v * 4) % 1, 1 - ((v * 4) % 1)) * 256;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = (y * size + x) * 4;
      const nMacro = tileableFbm(u, v, 5, 5, 53.7);
      const nMid = tileableFbm(u, v, 16, 16, 19.3);
      const micro = hash2(x * 1.49 + 1.1, y * 1.37 - 8.2);

      let rr = 96 + (nMacro - 0.5) * 30 + (nMid - 0.5) * 18 + (micro - 0.5) * 16;
      let gg = 95 + (nMacro - 0.5) * 29 + (nMid - 0.5) * 18 + (micro - 0.5) * 16;
      let bb = 90 + (nMacro - 0.5) * 26 + (nMid - 0.5) * 16 + (micro - 0.5) * 14;
      let bump = 136 + (nMid - 0.5) * 44 + (micro - 0.5) * 36;
      let rough = 228 + (nMacro - 0.5) * 24 + (micro - 0.5) * 16;

      // Subtle tarred roofing felt roll seam
      if (seamY < 4.5) {
        const s = 0.62 + (seamY / 4.5) * 0.38;
        rr *= s; gg *= s; bb *= s;
        bump = 64 + (seamY / 4.5) * 72;
        rough = 242;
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
    map: finalizeTex(ac, true, aniso, false),
    bumpMap: finalizeTex(bc, false, aniso, false),
    bumpScale: 0.055,
    roughnessMap: finalizeTex(rc, false, aniso, false),
    roughness: 1.0,
    metalness: 0.04,
    vertexColors: true,
    side: THREE.DoubleSide,
    envMapIntensity: 0.22,
  });
}

function isInsideRemasteredVehicle(cx: number, cy: number, cz: number): boolean {
  // Submarine (north harbor)
  if (cx >= -13.6 && cx <= -1.6 && cy >= -1.0 && cy <= 17.2 && cz >= -112.2 && cz <= -46.4) return true;
  // Harbor boats (west & mid docks)
  if (cx >= -54.5 && cx <= -48.6 && cy >= 0.4 && cy <= 4.9 && cz >= -20.3 && cz <= -9.0) return true;
  if (cx >= -34.9 && cx <= -23.6 && cy >= 0.4 && cy <= 4.9 && cz >= -3.1 && cz <= 2.9) return true;
  // Container trucks (mid & south — prevents (4,5) flatbed faces from turning into white brick strips!)
  if (cx >= 5.55 && cx <= 14.66 && cy >= 2.165 && cy <= 6.02 && cz >= 15.82 && cz <= 19.52) return true;
  if (cx >= 25.46 && cx <= 34.58 && cy >= 2.165 && cy <= 6.02 && cz >= 66.70 && cz <= 70.39) return true;
  // Office interior desks/pedestals & bookshelf (prevents (4,2) brickB pedestals from bleeding through desks!)
  if (cy >= 2.75 && cy <= 5.15) {
    if (cx >= -14.85 && cx <= -13.7 && cz >= 15.4 && cz <= 24.4) return true;
    if (cx >= -1.5 && cx <= -0.35 && cz >= 19.5 && cz <= 26.3) return true;
    if (cx >= -4.3 && cx <= -0.35 && cz >= 15.55 && cz <= 16.3) return true;
  }
  return false;
}

function classifyBuildingTriangle(
  va: THREE.Vector3,
  vb: THREE.Vector3,
  vc: THREE.Vector3,
  cu: number,
  cv: number,
  tmpE1: THREE.Vector3,
  tmpE2: THREE.Vector3,
  tmpN: THREE.Vector3
): FacadeKind | null {
  const cx = (va.x + vb.x + vc.x) / 3;
  const cy = (va.y + vb.y + vc.y) / 3;
  const cz = (va.z + vb.z + vc.z) / 3;

  // Never overwrite any triangle belonging to the remastered trucks, boats, or submarine!
  if (isInsideRemasteredVehicle(cx, cy, cz)) return null;

  tmpE1.subVectors(vb, va);
  tmpE2.subVectors(vc, va);
  tmpN.crossVectors(tmpE1, tmpE2);
  const len = tmpN.length();
  if (len < 1e-6) return null;
  const any = Math.abs(tmpN.y / len);

  // Never touch ground-level horizontal floors (handled by floors.ts)
  if (any > 0.85 && Math.abs(cy - 2.51) < 0.08) return null;

  const isRoof = any >= 0.45;

  // Released non-warehouse corrugated-atlas buildings (e.g. central harbor building!) -> cream stucco + riveted bands
  if (inBox(cu, cv, REGIONS.corrA) || inBox(cu, cv, REGIONS.corrB) || inBox(cu, cv, REGIONS.corrC)) {
    if (isInsideTwoContainerWarehouses(cx, cz)) return null; // Leave the 2 container warehouses to warehouses.ts!
    return isRoof ? 'flatRoof' : 'creamStucco';
  }

  if (inBox(cu, cv, REGIONS.mossyA) || inBox(cu, cv, REGIONS.mossyB) || inBox(cu, cv, REGIONS.mossyC)) {
    return isRoof ? 'flatRoof' : 'mossyPlaster';
  }

  if (inBox(cu, cv, REGIONS.tile)) {
    return isRoof ? 'flatRoof' : 'whiteTile';
  }

  if (inBox(cu, cv, REGIONS.brickA) || inBox(cu, cv, REGIONS.brickB)) {
    return isRoof ? 'flatRoof' : 'twoToneBrick';
  }

  return null;
}

/**
 * Strips ONLY the classic Shanghai non-warehouse building wall & roof triangles from the atlas mesh,
 * preserving the 2 container warehouses, collision, doors, windows, floors, roads, and Classic 2004 mode.
 */
export function stripClassicBuildingTriangles(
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

    if (classifyBuildingTriangle(va, vb, vc, cu, cv, e1, e2, n) !== null) {
      continue;
    }
    kept.push(i0, i1, i2);
  }

  const out = srcGeo.clone();
  out.setIndex(kept);
  return out;
}

function pushMacroColor(out: number[], p: THREE.Vector3, isRoof: boolean) {
  const nA = fbm2(p.x * 0.08 + 4.3, p.z * 0.08 - 2.9);
  const grime = 0.84 + nA * 0.22;
  const baseAO = isRoof ? 1.0 : 0.84 + smoothstep(2.5, 4.0, p.y) * 0.16;
  const v = Math.min(1, Math.max(0.66, grime * baseAO));
  out.push(v, v, v);
}

/**
 * Builds world-space remastered PBR meshes for ALL non-warehouse Shanghai buildings:
 * - Warm cream peeling stucco with riveted rusted steel bands (central harbor building & others)
 * - Mossy painted white-grey brick lower + concrete cornice + grimy cracked plaster upper
 * - Off-white horizontal ceramic facade tiles + dark charcoal baseboard plinth
 * - Two-tone terracotta-red upper brick + concrete belt course + dark lower brick plinth
 * - Weathered flat tar-and-gravel concrete roofs
 */
export function buildShanghaiBuildings(
  mapMeshes: THREE.Mesh[],
  aniso: number,
  receiveShadow: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'shanghai_buildings';

  const buckets: Record<FacadeKind, { pos: number[]; norm: number[]; uv: number[]; col: number[] }> = {
    creamStucco: { pos: [], norm: [], uv: [], col: [] },
    mossyPlaster: { pos: [], norm: [], uv: [], col: [] },
    whiteTile: { pos: [], norm: [], uv: [], col: [] },
    twoToneBrick: { pos: [], norm: [], uv: [], col: [] },
    flatRoof: { pos: [], norm: [], uv: [], col: [] },
  };

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();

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

      const kind = classifyBuildingTriangle(va, vb, vc, cu, cv, e1, e2, n);
      if (!kind) continue;
      n.normalize();

      const bk = buckets[kind];
      const useZ = Math.abs(n.x) >= Math.abs(n.z);

      for (const p of [va, vb, vc]) {
        bk.pos.push(p.x, p.y, p.z);
        bk.norm.push(n.x, n.y, n.z);

        const horiz = useZ ? p.z : p.x;
        if (kind === 'creamStucco') {
          bk.uv.push(horiz / 6.0, (p.y - 2.51) / 8.0);
        } else if (kind === 'mossyPlaster') {
          bk.uv.push(horiz / 8.4, (p.y - 2.15) / 8.65);
        } else if (kind === 'whiteTile') {
          // True south-dock wall spans y=2.15..9.27; pure linear V eliminates diagonal tile warping by doors/windows!
          bk.uv.push(horiz / 5.4, (p.y - 2.15) / 7.12);
        } else if (kind === 'twoToneBrick') {
          bk.uv.push(horiz / 4.8, (p.y - 2.51) / 8.28);
        } else {
          bk.uv.push(p.x * 0.14, p.z * 0.14);
        }

        pushMacroColor(bk.col, p, kind === 'flatRoof');
      }
    }
  }

  const mats: Record<FacadeKind, () => THREE.MeshStandardMaterial> = {
    creamStucco: () => createCreamStuccoMaterial(aniso),
    mossyPlaster: () => createMossyPlasterMaterial(aniso),
    whiteTile: () => createWhiteTileMaterial(aniso),
    twoToneBrick: () => createTwoToneBrickMaterial(aniso),
    flatRoof: () => createFlatRoofMaterial(aniso),
  };

  (Object.keys(buckets) as FacadeKind[]).forEach((kind) => {
    const bk = buckets[kind];
    if (bk.pos.length === 0) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(bk.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(bk.norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(bk.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(bk.col, 3));
    const mesh = new THREE.Mesh(geo, mats[kind]());
    mesh.name = `building_${kind}`;
    mesh.castShadow = receiveShadow;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
  });

  return group;
}
