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
  tex.anisotropy = Math.min(4, aniso);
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
 * Generates seamless 1024×1024 grimy, dark, heavily rusted industrial perforated steel plank grating
 * PBR maps (map, bumpMap, roughnessMap, metalnessMap) modeled on the user's mezzanine decking
 * reference photos: parallel longitudinal steel planks with deep recessed drainage channels,
 * staggered rows of paired oval drainage slots with raised punched lips, anti-slip embossed dimples,
 * and a transverse bolted steel splice/joiner strip — weathered with heavy iron-oxide rust,
 * dark grease/oil stains, soot, and scuffed worn edges on high-traffic ribs.
 */
function createWarehouseSteelGratingMaterial(aniso: number): THREE.MeshStandardMaterial {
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

  const planks = 6; // 6 steel decking planks across ~2.78m tile (~0.46m wide each)
  const plankW = size / planks;
  const gapHalf = 7.5; // Dark shadow gap between planks (15px wide channel)
  const lipBevel = 6.0; // Folded sheet-steel side bevel flanking each gap

  const slotCols = 3; // 3 columns of paired slots per plank
  const slotRows = 12; // 12 staggered rows along tile length
  const rowH = size / slotRows;
  const innerMargin = 19.0;
  const usableW = plankW - innerMargin * 2;
  const colW = usableW / slotCols;

  // Transverse solid steel splice/joiner strip centered at y = 0.5
  const spliceY = size * 0.5;
  const spliceHalfH = 22.0;
  const joistButtHalfH = 4.0; // Subtle cross-seam at y = 0 / 1 where plank ends butt

  const smoothstep = (edge0: number, edge1: number, x: number): number => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const distSplice = Math.abs(y - spliceY);
    const inSplice = distSplice < spliceHalfH;
    const distButt = Math.min(y, size - y);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = (y * size + x) * 4;

      const plankIdx = Math.floor(x / plankW);
      const localX = x - plankIdx * plankW;
      const distGap = Math.min(localX, plankW - localX);

      // Multi-scale seamless weathering noise
      const nMacro = tileableFbm(u, v, 3, 14.7);
      const nRustBase = tileableFbm(u, v, 5, 67.3);
      const nRustDetail = tileableFbm(u, v, 14, 109.1);
      const nOil = tileableFbm(u, v, 4, 211.8);
      const nStreak = tileableNoise(u, v * 0.25, 24, 33.4);
      const micro = hash2(x * 1.41 + 5.3, y * 1.33 - 2.7);
      const plankVar = (hash2(plankIdx * 13.7 + 1.9, 4.3) - 0.5);
      const plankRustBias = (hash2(plankIdx * 7.1 + 9.2, 17.5) - 0.5) * 0.22;

      // Dark weathered gunmetal steel base (NOT clean silver!)
      let baseR = 66 + plankVar * 14 + (nMacro - 0.5) * 18 + (nStreak - 0.5) * 12 + (micro - 0.5) * 10;
      let baseG = 68 + plankVar * 13 + (nMacro - 0.5) * 17 + (nStreak - 0.5) * 11 + (micro - 0.5) * 10;
      let baseB = 70 + plankVar * 12 + (nMacro - 0.5) * 16 + (nStreak - 0.5) * 10 + (micro - 0.5) * 10;

      // Subtle steel brushing lines running along plank length (Y)
      const brush = (hash2(Math.floor(x * 0.8), 11.1) - 0.5) * 8;
      baseR += brush * 0.6;
      baseG += brush * 0.6;
      baseB += brush * 0.6;

      let bump = 132 + (micro - 0.5) * 12 + (nRustDetail - 0.5) * 18;
      let rough = 152 + (nMacro - 0.5) * 38 + (micro - 0.5) * 20;
      let metal = 186 + (nMacro - 0.5) * 30; // ~0.73 bare steel base

      // Compute rust mask (heavier near plank seam channels, splice plate edges, and organic patches)
      const seamProximity = 1.0 - smoothstep(gapHalf, gapHalf + 38, distGap);
      const spliceProximity = 1.0 - smoothstep(spliceHalfH, spliceHalfH + 46, distSplice);
      const buttProximity = 1.0 - smoothstep(joistButtHalfH, joistButtHalfH + 26, distButt);
      const rawRust =
        nRustBase * 0.62 +
        nRustDetail * 0.38 +
        plankRustBias +
        seamProximity * 0.28 +
        spliceProximity * 0.24 +
        buttProximity * 0.16;
      let rustMask = smoothstep(0.46, 0.72, rawRust);

      // Feature mask overrides for perforations, raised rims, embossed dimples, and splice strip
      let isHole = false;
      let lipBoost = 0;
      let dimpleBoost = 0;
      let isSplicePlate = false;
      let boltShade = 0;

      if (inSplice) {
        isSplicePlate = true;
        const edgeDist = spliceHalfH - distSplice;
        // Raised flat-beveled transverse splice/joiner plate
        bump = 178 + (micro - 0.5) * 10;
        baseR = 76 + (nMacro - 0.5) * 18 + (micro - 0.5) * 10;
        baseG = 77 + (nMacro - 0.5) * 17 + (micro - 0.5) * 10;
        baseB = 78 + (nMacro - 0.5) * 16 + (micro - 0.5) * 10;
        // Slight bevel and dark shadow seam along top & bottom edges of splice strip
        if (edgeDist < 3.5) {
          const bv = edgeDist / 3.5;
          baseR *= 0.42 + bv * 0.58;
          baseG *= 0.42 + bv * 0.58;
          baseB *= 0.42 + bv * 0.58;
          bump = 64 + bv * 114;
          rustMask = Math.max(rustMask, (1 - bv) * 0.78);
        }
        // Subtle worn scuffed sheen along center of walkway splice strip
        const scuffed = smoothstep(0.55, 0.85, nMacro) * 0.5;
        baseR += scuffed * 22;
        baseG += scuffed * 22;
        baseB += scuffed * 20;
        rough = 140 - scuffed * 30 + (micro - 0.5) * 18;
        metal = 196;

        // 2 hex bolt/rivet heads per plank on the splice plate
        for (const bOff of [plankW * 0.28, plankW * 0.72]) {
          const dBolt = Math.hypot(localX - bOff, y - spliceY);
          if (dBolt < 11.5) {
            if (dBolt < 6.8) {
              // Raised hex bolt head
              const dome = 1 - (dBolt / 6.8) * 0.35;
              boltShade = dome;
              bump = 238 - (dBolt / 6.8) * 28;
              baseR = 92 * dome;
              baseG = 84 * dome;
              baseB = 76 * dome;
              rough = 158;
              metal = 165;
              rustMask = Math.max(rustMask, 0.35);
            } else {
              // Dark washer groove + rust ring around bolt
              const wFade = (dBolt - 6.8) / 4.7;
              baseR *= 0.52 + wFade * 0.48;
              baseG *= 0.46 + wFade * 0.54;
              baseB *= 0.42 + wFade * 0.58;
              bump = 110 + wFade * 68;
              rustMask = Math.max(rustMask, 0.82 * (1 - wFade));
            }
          }
        }
      } else if (distGap < gapHalf + lipBevel) {
        // Dark recessed shadow channel between planks showing oily subfloor
        if (distGap < gapHalf) {
          isHole = true;
          const subN = 0.5 + (micro - 0.5) * 0.5;
          baseR = 11 + subN * 8;
          baseG = 10 + subN * 6;
          baseB = 9 + subN * 5;
          bump = 6;
          rough = 250;
          metal = 4;
          rustMask = 0;
        } else {
          // Bent vertical steel lip edge flanking each gap
          const t = (distGap - gapHalf) / lipBevel;
          const shade = 0.52 + t * 0.54;
          baseR *= shade;
          baseG *= shade;
          baseB *= shade;
          bump = 52 + t * 88;
          rough = 195 - t * 38;
          rustMask = Math.max(rustMask, (1 - t) * 0.65);
        }
      } else if (distButt < joistButtHalfH) {
        // Butt seam at tile edge over structural joist
        const t = distButt / joistButtHalfH;
        baseR *= 0.38 + t * 0.5;
        baseG *= 0.36 + t * 0.5;
        baseB *= 0.34 + t * 0.5;
        bump = 46 + t * 84;
        rustMask = Math.max(rustMask, 0.68);
      } else if (localX >= innerMargin && localX <= plankW - innerMargin) {
        // Perforated zone: paired oval/rectangular drainage slots & raised anti-slip dimples
        const colF = (localX - innerMargin) / colW;
        const colIdx = Math.floor(colF);
        const cx = (colF - colIdx - 0.5) * colW; // relative to column center

        const rowShift = (colIdx % 2) * (rowH * 0.5);
        const ryWrap = (y + rowShift) % rowH;
        const cy = ryWrap - rowH * 0.5;

        // Subtle longitudinal rib groove separating the 3 slot columns
        const colEdgeDist = colW * 0.5 - Math.abs(cx);
        if (colEdgeDist < 3.0) {
          const g = colEdgeDist / 3.0;
          baseR *= 0.88 + g * 0.12;
          baseG *= 0.88 + g * 0.12;
          baseB *= 0.88 + g * 0.12;
          bump -= (1 - g) * 18;
        }

        // Paired vertical rounded slots (two side-by-side cutouts matching photo!)
        const slotDx = Math.abs(Math.abs(cx) - 7.8); // slot centers at x = ±7.8
        const slotHalfW = 3.7;
        const slotHalfH = 16.5; // straight body +/- cap radius
        const dyClamped = Math.max(0, Math.abs(cy) - (slotHalfH - slotHalfW));
        const slotDist = Math.hypot(slotDx, dyClamped) - slotHalfW;

        if (slotDist < 0) {
          // Deep dark punched drainage slot revealing dark subfloor below
          isHole = true;
          const depthDark = Math.min(1, -slotDist / 2.2);
          baseR = 14 - depthDark * 5 + (micro - 0.5) * 4;
          baseG = 12 - depthDark * 5 + (micro - 0.5) * 4;
          baseB = 11 - depthDark * 4 + (micro - 0.5) * 4;
          bump = 6;
          rough = 248;
          metal = 2;
          rustMask = 0;
        } else if (slotDist < 4.5) {
          // Raised punched lip rim around slot — scuffed steel edge catches light!
          const lip = 1 - Math.abs(slotDist - 1.6) / 2.9;
          lipBoost = Math.max(0, lip);
          bump += lipBoost * 62;
          // Rust creeps inside slot punched cut-edges where galvanizing broke
          rustMask = Math.max(rustMask, (1 - slotDist / 4.5) * 0.34);
        }

        // Raised anti-slip embossed dimple bosses centered vertically between slot pairs
        const cyDimple = ((y + rowShift + rowH * 0.5) % rowH) - rowH * 0.5;
        const dDimple = Math.hypot(cx, cyDimple);
        if (!isHole && dDimple < 7.2) {
          const dm = 1 - dDimple / 7.2;
          if (dDimple > 4.2) {
            // Subtle shadow ring at base of embossed dimple
            bump -= 22 * (1 - Math.abs(dDimple - 5.7) / 1.5);
            baseR *= 0.84;
            baseG *= 0.84;
            baseB *= 0.84;
          } else {
            // Raised worn top of anti-slip button
            dimpleBoost = Math.min(1, dm * 1.45);
            bump += dimpleBoost * 52;
          }
        }
      }

      if (!isHole) {
        // Apply oxidized iron-oxide rust patches (deep dark burnt sienna -> dusty brown-orange)
        if (rustMask > 0.01) {
          const rTone = tileableFbm(u, v, 10, 88.4);
          const rustR = 82 + rTone * 54 + (micro - 0.5) * 16;
          const rustG = 38 + rTone * 28 + (micro - 0.5) * 10;
          const rustB = 19 + rTone * 14 + (micro - 0.5) * 8;
          const rm = rustMask * 0.90;
          baseR = baseR * (1 - rm) + rustR * rm;
          baseG = baseG * (1 - rm) + rustG * rm;
          baseB = baseB * (1 - rm) + rustB * rm;
          // Flaky rough matte oxide
          bump += (nRustDetail - 0.5) * 32 * rustMask;
          rough = rough * (1 - rm) + 238 * rm;
          metal = metal * (1 - rm) + 18 * rm;
        }

        // Raised worn steel highlights on punched slot lips & embossed dimples (boot traffic scuffs)
        if ((lipBoost > 0 || dimpleBoost > 0) && boltShade === 0) {
          const wear = Math.max(lipBoost, dimpleBoost) * (1 - rustMask * 0.65);
          baseR += wear * 34;
          baseG += wear * 35;
          baseB += wear * 36;
          rough -= wear * 44;
          metal += wear * 42;
        }

        // Heavy dark grease, motor oil, and warehouse soot pools
        const oilMask = smoothstep(0.50, 0.78, nOil);
        if (oilMask > 0.01 && !isSplicePlate) {
          const dark = 1 - oilMask * 0.56;
          baseR *= dark;
          baseG *= dark * 0.97;
          baseB *= dark * 0.92;
          // Oil gives a very subtle damp satin sheen on dark greasy pools while soot stays matte
          const dampOil = smoothstep(0.66, 0.86, nOil);
          rough = rough * (1 - dampOil * 0.35) + 112 * (dampOil * 0.35);
          metal = metal * (1 - oilMask * 0.55) + 46 * (oilMask * 0.55);
        } else if (oilMask > 0.01 && isSplicePlate) {
          const dark = 1 - oilMask * 0.38;
          baseR *= dark;
          baseG *= dark * 0.98;
          baseB *= dark * 0.95;
        }

        // Subtle dark grime buildup near edges of every plank channel
        if (distGap >= gapHalf && distGap < gapHalf + 26) {
          const edgeGrime = 1 - (distGap - gapHalf) / 26;
          baseR *= 1 - edgeGrime * 0.32;
          baseG *= 1 - edgeGrime * 0.34;
          baseB *= 1 - edgeGrime * 0.36;
          rough = Math.max(rough, 210);
        }
      }

      ad[i] = clampByte(baseR);
      ad[i + 1] = clampByte(baseG);
      ad[i + 2] = clampByte(baseB);
      ad[i + 3] = 255;

      bd[i] = bd[i + 1] = bd[i + 2] = clampByte(bump);
      bd[i + 3] = 255;

      rd[i] = rd[i + 1] = rd[i + 2] = clampByte(rough);
      rd[i + 3] = 255;

      md[i] = md[i + 1] = md[i + 2] = clampByte(metal);
      md[i + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, 0);
  b.putImageData(bImg, 0, 0);
  r.putImageData(rImg, 0, 0);
  m.putImageData(mImg, 0, 0);

  // Diagonal forklift/boot scuff scratches on canvas for authentic lived-in warehouse wear
  a.lineCap = 'round';
  b.lineCap = 'round';
  r.lineCap = 'round';
  for (let s = 0; s < 42; s++) {
    const sx = hash2(s * 5.7, 3.1) * size;
    const sy = hash2(s * 9.3, 8.7) * size;
    const ang = (hash2(s * 2.1, 13.4) - 0.5) * 1.1 + Math.PI * 0.5;
    const len = 24 + hash2(s * 4.3, 17.9) * 78;
    const ex = sx + Math.cos(ang) * len;
    const ey = sy + Math.sin(ang) * len;
    const bright = hash2(s, 21.3) > 0.45;
    a.strokeStyle = bright ? 'rgba(128, 128, 126, 0.22)' : 'rgba(22, 18, 15, 0.28)';
    a.lineWidth = 0.8 + hash2(s, 6.2) * 1.4;
    a.beginPath(); a.moveTo(sx, sy); a.lineTo(ex, ey); a.stroke();
    r.strokeStyle = bright ? 'rgba(96, 96, 96, 0.35)' : 'rgba(230, 230, 230, 0.30)';
    r.lineWidth = 1.2;
    r.beginPath(); r.moveTo(sx, sy); r.lineTo(ex, ey); r.stroke();
    b.strokeStyle = 'rgba(80, 80, 80, 0.26)';
    b.lineWidth = 1.1;
    b.beginPath(); b.moveTo(sx, sy); b.lineTo(ex, ey); b.stroke();
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTileTex(ac, true, aniso),
    bumpMap: finalizeTileTex(bc, false, aniso),
    bumpScale: 0.088,
    roughnessMap: finalizeTileTex(rc, false, aniso),
    metalnessMap: finalizeTileTex(mc, false, aniso),
    roughness: 1.0,
    metalness: 1.0,
    envMapIntensity: 0.52,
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
  const offScale = 0.360;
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
    const offMesh = new THREE.Mesh(offGeo, createWarehouseSteelGratingMaterial(aniso));
    offMesh.name = 'floor_warehouse_steel_grating';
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
