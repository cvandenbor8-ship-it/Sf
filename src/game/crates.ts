import * as THREE from 'three';

export type CrateTone = 'drabTimber' | 'sootCrate' | 'saltWood';

export interface CrateUnitSpec {
  id: string;
  cx: number;
  minY: number;
  cz: number;
  size: number;
  rotY: number;
  tone: CrateTone;
}

function cube(
  id: string,
  minX: number,
  minY: number,
  minZ: number,
  size: number,
  rotY: number,
  tone: CrateTone
): CrateUnitSpec {
  return {
    id,
    cx: minX + size * 0.5,
    minY,
    cz: minZ + size * 0.5,
    size,
    rotY,
    tone,
  };
}

/**
 * Complete, UV-verified inventory of all 40 wooden crates in the authentic
 * classic Shanghai GLTF mesh (336 triangles in UV tile u:[0.008..0.135], v:[0.155..0.292]).
 * Every crate matches its exact classic size (1.63m, 1.22m, or 0.89m) and rotation.
 */
export const SHANGHAI_CRATES: CrateUnitSpec[] = [
  // #1 East Pier cluster (5 crates, base y=2.76)
  cube('pier-e-s-lo', 35.78, 2.76, -25.15, 1.22, Math.PI * 0.5, 'drabTimber'),
  cube('pier-e-s-hi', 35.78, 3.98, -25.15, 1.22, -Math.PI * 0.5, 'saltWood'),
  cube('pier-e-m-lo', 35.78, 2.76, -26.78, 1.63, 0, 'sootCrate'),
  cube('pier-e-m-hi', 35.78, 4.39, -26.37, 1.22, Math.PI, 'drabTimber'),
  cube('pier-e-n-lo', 35.78, 2.76, -27.99, 1.22, Math.PI * 0.5, 'sootCrate'),

  // #2 West Mid cluster (3 crates, base y=2.51, includes both 0.89m small crates)
  cube('west-mid-lo', -10.16, 2.51, 0.0, 1.63, 0, 'drabTimber'),
  cube('west-mid-hi', -10.16, 4.14, 0.0, 0.89, Math.PI * 0.5, 'saltWood'),
  cube('west-mid-side', -8.53, 2.51, 0.0, 0.89, Math.PI, 'sootCrate'),

  // #3/#11 NE Pier cluster (3 crates, base y=2.76)
  cube('pier-ne-s', 35.78, 2.76, -45.72, 1.63, Math.PI * 0.5, 'drabTimber'),
  cube('pier-ne-n', 35.78, 2.76, -47.35, 1.63, 0, 'saltWood'),
  cube('pier-ne-top', 35.78, 4.39, -46.25, 1.63, Math.PI, 'sootCrate'),

  // #4 NW Yard cluster (3 crates, base y=2.51)
  cube('nw-yard-w', -28.65, 2.51, -27.03, 1.63, Math.PI, 'saltWood'),
  cube('nw-yard-e-lo', -27.03, 2.51, -27.03, 1.63, 0, 'drabTimber'),
  cube('nw-yard-e-hi', -27.03, 4.14, -27.03, 1.63, Math.PI * 0.5, 'sootCrate'),

  // #5/#25 Bldg Front cluster (3 crates directly beside warehouse containers)
  cube('bldg-front-w', 1.83, 2.51, -14.22, 1.22, Math.PI * 0.5, 'saltWood'),
  cube('bldg-front-e-lo', 3.05, 2.51, -14.22, 1.63, 0, 'drabTimber'),
  cube('bldg-front-e-hi', 3.45, 4.14, -14.22, 1.22, Math.PI, 'sootCrate'),

  // #6 East Bldg cluster (2 crates, base y=2.51)
  cube('bldg-east-s', 18.69, 2.51, -11.79, 1.63, Math.PI, 'sootCrate'),
  cube('bldg-east-n', 19.1, 2.51, -13.0, 1.22, 0, 'drabTimber'),

  // #7/#19 Mid North cluster (3 crates, base y=2.51)
  cube('mid-north-w', 6.91, 2.51, -6.71, 1.63, 0, 'drabTimber'),
  cube('mid-north-e', 8.53, 2.51, -6.71, 1.63, Math.PI * 0.5, 'saltWood'),
  cube('mid-north-top', 7.45, 4.14, -6.71, 1.63, Math.PI, 'sootCrate'),

  // #8/#10 Rotated stack (2 crates, base y=2.76; top rotated +9.15 deg)
  cube('pier-rot-lo', 26.46, 2.76, -52.65, 1.63, 0, 'drabTimber'),
  {
    id: 'pier-rot-hi',
    cx: 27.275,
    minY: 4.39,
    cz: -51.68,
    size: 1.63,
    rotY: 0.1597,
    tone: 'saltWood',
  },

  // 16 Standalone crates
  cube('single-09', 9.11, 2.76, -52.65, 1.63, Math.PI * 0.5, 'sootCrate'),
  cube('single-12', 0.0, 2.51, -27.33, 1.63, 0, 'drabTimber'),
  cube('single-13', -21.95, 2.76, -14.9, 1.63, Math.PI, 'saltWood'),
  cube('single-14', 3.45, 2.51, 10.16, 1.63, 0, 'drabTimber'),
  cube('single-15', -6.71, 2.76, -42.27, 1.63, Math.PI * 0.5, 'sootCrate'),
  cube('single-16', -9.65, 2.51, -38.08, 1.63, 0, 'saltWood'),
  cube('single-17', -11.79, 2.51, -37.19, 1.63, Math.PI, 'drabTimber'),
  cube('single-18', 35.99, 2.51, -11.79, 1.63, Math.PI * 0.5, 'drabTimber'),
  cube('single-20', 33.93, 2.51, -3.35, 1.63, 0, 'sootCrate'),
  cube('single-21', 20.32, 2.51, 0.0, 1.63, Math.PI, 'saltWood'),
  cube('single-22', -3.66, 2.51, 3.45, 1.63, Math.PI * 0.5, 'drabTimber'),
  cube('single-23', -16.87, 2.51, 19.8, 1.63, 0, 'sootCrate'),
  cube('single-24', -25.4, 2.51, 28.85, 1.63, Math.PI, 'saltWood'),
  cube('single-26', 34.34, 2.51, -4.57, 1.22, Math.PI * 0.5, 'drabTimber'),
  cube('single-27', 28.55, 2.51, 10.46, 1.63, 0, 'saltWood'),
  cube('single-28', -35.56, 2.51, 22.76, 1.63, Math.PI, 'sootCrate'),
];

interface WoodPalette {
  base: [number, number, number];
  seam: string;
  dust: string;
  stencilText: string;
}

/**
 * Gritty, desaturated, weathered harbor-freight timber palettes matching
 * the realistic worn industrial look of the shipping containers.
 */
const WOOD_PALETTES: Record<CrateTone, WoodPalette> = {
  drabTimber: {
    base: [104, 86, 66],
    seam: '#16110c',
    dust: 'rgba(140, 134, 122, 0.24)',
    stencilText: 'SH-09A // 195 KG',
  },
  sootCrate: {
    base: [84, 68, 52],
    seam: '#100c09',
    dust: 'rgba(118, 112, 102, 0.22)',
    stencilText: 'DOCK 4 // NO HOOK',
  },
  saltWood: {
    base: [118, 104, 86],
    seam: '#1b1610',
    dust: 'rgba(158, 152, 142, 0.26)',
    stencilText: 'LOT 41 // KEEP DRY',
  },
};

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function vnoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number): number {
  return (
    vnoise(x, y) * 0.52 +
    vnoise(x * 2.03 + 11.7, y * 2.11 + 5.3) * 0.28 +
    vnoise(x * 4.17 + 23.1, y * 4.09 + 19.4) * 0.14 +
    vnoise(x * 8.31 + 3.9, y * 8.23 + 31.2) * 0.06
  );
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

/**
 * Generates ultra-realistic rough-sawn industrial wood planks directly via
 * multi-octave fBM grain, anisotropic wood pores, growth knots, baked corner
 * wear/chamfer AO, weathered stencil markings painted *under* rain/scratches,
 * algae/dirt splash, rust-bleed nail trails, and optional carved hand-grip cutout.
 */
function paintUltraWoodPlank(
  a: CanvasRenderingContext2D,
  b: CanvasRenderingContext2D,
  r: CanvasRenderingContext2D,
  y0: number,
  h: number,
  w: number,
  pal: WoodPalette,
  seed: number,
  opts: { isBottom?: boolean; isLid?: boolean; stencil?: string; hasGrip?: boolean }
) {
  const aImg = a.createImageData(w, h);
  const bImg = b.createImageData(w, h);
  const rImg = r.createImageData(w, h);
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  // Individual scrap-board tone shift
  const shift = (hash2(seed, 1.7) - 0.5) * 30;
  const br = pal.base[0] + shift;
  const bg = pal.base[1] + shift * 0.89;
  const bb = pal.base[2] + shift * 0.78;

  // Organic wood knots (1–2 per board)
  const knotCount = opts.isLid ? 2 : 1 + Math.floor(hash2(seed, 4.1) * 2);
  const knots = Array.from({ length: knotCount }, (_, k) => ({
    x: w * 0.14 + hash2(seed + k * 9.3, 3.1) * w * 0.72,
    y: h * 0.22 + hash2(seed + k * 4.7, 7.9) * h * 0.56,
    rx: 14 + hash2(seed + k, 11.2) * 24,
    ry: 6 + hash2(seed + k, 15.6) * 11,
  }));

  for (let py = 0; py < h; py++) {
    const vNorm = py / h;
    // Deep recessed top/bottom plank bevel + sunlit upper lip
    const topAO = vNorm < 0.09 ? 0.62 + (vNorm / 0.09) * 0.38 : 1.0;
    const botAO = vNorm > 0.86 ? 0.58 + ((1 - vNorm) / 0.14) * 0.42 : 1.0;
    const lipBoost = vNorm >= 0.07 && vNorm <= 0.12 ? 1.08 : 1.0;
    const bottomDirt = opts.isBottom ? Math.max(0, (vNorm - 0.22) / 0.78) : 0;

    for (let px = 0; px < w; px++) {
      const uNorm = px / w;
      const idx = (py * w + px) * 4;

      // Warp fibers around knots organically
      let kyWarp = 0;
      let knotCore = 0;
      for (const kn of knots) {
        const dx = (px - kn.x) / kn.rx;
        const dy = (py - kn.y) / kn.ry;
        const d2 = dx * dx + dy * dy;
        if (d2 < 6.5) {
          kyWarp += Math.exp(-d2 * 0.58) * (py >= kn.y ? 1 : -1) * kn.ry * 0.95;
          if (d2 < 1.25) knotCore = Math.max(knotCore, 1.0 - d2 / 1.25);
        }
      }

      // Continuous multi-octave fBM turbulence (NO uniform stripes!)
      const warp = (fbm(px * 0.008 + seed * 0.7, py * 0.025 + seed * 0.3) - 0.5) * 18.0;
      const wy = py + kyWarp + warp;

      const rings = fbm(px * 0.0045 + seed, wy * 0.115);
      const fiberFine = vnoise(px * 0.04 + seed * 2.1, wy * 0.78);
      const pores = hash2(Math.floor(px * 0.28 + seed * 5), Math.floor(wy * 1.15));
      const grit = hash2(px * 0.79 + seed, py * 0.93 - seed);
      const grimePatch = fbm(px * 0.015 + seed * 3.1, py * 0.022 + seed * 1.4);

      // Subtle vertical corner edge darkening + raw chipped bevel at board ends
      const distEdge = Math.min(uNorm, 1 - uNorm);
      const endAO = distEdge < 0.07 ? 0.56 + (distEdge / 0.07) * 0.44 : 1.0;

      // Saw-tooth micro-ridge + dark pore flecks
      const poreDip = pores > 0.9 ? (pores - 0.9) * 3.2 : 0;
      const grainShade =
        0.74 +
        rings * 0.36 +
        (fiberFine - 0.5) * 0.22 -
        poreDip * 0.45 +
        (grit - 0.5) * 0.16;

      let shade = grainShade * topAO * botAO * lipBoost * endAO;
      shade *= 1.0 - knotCore * 0.68;

      // Damp soot/mildew blotches
      const stain = Math.max(0, grimePatch - 0.48) * 0.62;
      const dirtFactor = bottomDirt * (0.34 + grimePatch * 0.22 + grit * 0.12);
      shade *= Math.max(0.28, 1.0 - stain - dirtFactor);

      // Subtle dusty grey + slight dockside olive-mildew near bottom plank edges
      const greyMix = 0.14 + stain * 0.36 + bottomDirt * 0.26;
      const lum = (br + bg + bb) / 3;
      const rCol = (br * (1 - greyMix) + (lum - bottomDirt * 4) * greyMix) * shade;
      const gCol = (bg * (1 - greyMix) + (lum + bottomDirt * 2) * greyMix) * shade;
      const bCol = (bb * (1 - greyMix) + (lum - 4) * greyMix) * shade;

      ad[idx] = clampByte(rCol);
      ad[idx + 1] = clampByte(gCol);
      ad[idx + 2] = clampByte(bCol);
      ad[idx + 3] = 255;

      // Deep realistic surface relief
      const bump = clampByte(
        118 +
          rings * 54 +
          (fiberFine - 0.5) * 52 -
          poreDip * 78 +
          (grit - 0.5) * 44 -
          knotCore * 68
      );
      bd[idx] = bd[idx + 1] = bd[idx + 2] = bump;
      bd[idx + 3] = 255;

      // Ultra-matte industrial roughness (208..250/255)
      const rough = clampByte(222 + (grit - 0.5) * 24 + bottomDirt * 22 - rings * 14);
      rd[idx] = rd[idx + 1] = rd[idx + 2] = rough;
      rd[idx + 3] = 255;
    }
  }

  a.putImageData(aImg, 0, y0);
  b.putImageData(bImg, 0, y0);
  r.putImageData(rImg, 0, y0);

  // Baked chipped industrial stencil (painted UNDER rain streaks & scratches so it feels truly old!)
  if (opts.stencil) {
    a.save();
    const [sc, sctx] = makeCanvas(w, h);
    sctx.fillStyle = 'rgba(18, 15, 12, 0.72)';
    sctx.font = `bold ${Math.round(h * 0.28)}px monospace`;
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText(opts.stencil, w * 0.5, h * 0.44);
    sctx.fillRect(w * 0.26, h * 0.64, w * 0.48, 3);
    sctx.font = `bold ${Math.round(h * 0.13)}px monospace`;
    sctx.fillText('SHANGHAI HARBOR FREIGHT', w * 0.5, h * 0.77);

    // Chip paint realistically off the stencil
    sctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 120; i++) {
      const sx = hash2(seed + i * 2.3, 1.9) * w;
      const sy = hash2(seed + i * 1.7, 3.7) * h;
      sctx.fillRect(sx, sy, 2 + hash2(seed + i, 5.1) * 18, 1 + hash2(seed + i, 7.3) * 5);
    }
    a.drawImage(sc, 0, y0);
    a.restore();
  }

  // Heavy vertical dirty rainwater & rust runoff drips
  const dripCount = opts.isLid ? 12 : 24;
  for (let i = 0; i < dripCount; i++) {
    const dx = hash2(seed + i * 3.7, 41.2) * w;
    const dw = 2 + hash2(seed + i, 44.8) * 16;
    const isRust = hash2(seed + i, 47.1) > 0.72;
    const dg = a.createLinearGradient(0, y0, 0, y0 + h);
    if (isRust) {
      dg.addColorStop(0, 'rgba(84, 42, 20, 0.34)');
      dg.addColorStop(0.55, 'rgba(66, 32, 14, 0.14)');
      dg.addColorStop(1, 'rgba(66, 32, 14, 0)');
    } else {
      dg.addColorStop(0, 'rgba(20, 17, 13, 0.42)');
      dg.addColorStop(0.75, 'rgba(24, 20, 16, 0.12)');
      dg.addColorStop(1, 'rgba(24, 20, 16, 0)');
    }
    a.fillStyle = dg;
    a.fillRect(dx, y0, dw, h * (0.4 + hash2(seed + i, 51.3) * 0.6));
  }

  // Oil / tar smudges & concrete dust scuffs
  const blotches = opts.isBottom ? 16 : 9;
  for (let i = 0; i < blotches; i++) {
    const bx = hash2(seed + i * 5.9, 55.1) * w;
    const by = y0 + hash2(seed + i * 3.3, 59.7) * h;
    const rad = 22 + hash2(seed + i, 63.4) * 64;
    const g = a.createRadialGradient(bx, by, 2, bx, by, rad);
    g.addColorStop(0, 'rgba(20, 16, 12, 0.40)');
    g.addColorStop(1, 'rgba(20, 16, 12, 0)');
    a.fillStyle = g;
    a.fillRect(bx - rad, by - rad, rad * 2, rad * 2);
  }
  a.fillStyle = pal.dust;
  for (let i = 0; i < 12; i++) {
    const sx = hash2(seed + i * 6.7, 67.2) * w;
    const sy = y0 + hash2(seed + i * 4.1, 71.5) * h;
    a.fillRect(sx, sy, 20 + hash2(seed + i, 73.9) * 72, 4 + hash2(seed + i, 76.1) * 16);
  }

  // Forklift gouges & pale splintered timber gashes (cuts across stencil!)
  for (let i = 0; i < 24; i++) {
    const sx = hash2(seed + i * 7.3, 81.2) * w;
    const sy = y0 + hash2(seed + i * 2.9, 85.4) * h;
    const len = 18 + hash2(seed + i, 87.7) * 74;
    const ang = (hash2(seed + i, 89.3) - 0.5) * 0.28;
    a.save();
    a.translate(sx, sy);
    a.rotate(ang);
    a.fillStyle = `rgba(178, 162, 138, ${(0.18 + hash2(seed + i, 91.1) * 0.24).toFixed(3)})`;
    a.fillRect(0, 0, len, 1.4 + hash2(seed + i, 93.4) * 1.4);
    a.fillStyle = 'rgba(18, 14, 10, 0.46)';
    a.fillRect(0, 1.9, len * 0.92, 1.2);
    a.restore();

    b.save();
    b.translate(sx, sy);
    b.rotate(ang);
    b.fillStyle = 'rgba(24,24,24,0.72)';
    b.fillRect(0, 0, len, 2.5);
    b.restore();
  }

  // Deep dry timber splits / checks along grain
  for (let i = 0; i < 4; i++) {
    const cx = hash2(seed + i * 11.1, 95.3) * (w * 0.65);
    const cy = y0 + h * 0.12 + hash2(seed + i * 8.2, 97.6) * h * 0.76;
    const clen = 56 + hash2(seed + i, 99.1) * 168;
    a.fillStyle = 'rgba(14, 10, 7, 0.78)';
    a.fillRect(cx, cy, clen, 2);
    b.fillStyle = '#121212';
    b.fillRect(cx, cy, clen, 2.8);
  }

  // Carved bean-shaped hand-grip cutout baked cleanly into the wood PBR maps (zero protruding blocks!)
  if (opts.hasGrip) {
    const gx = w * 0.5;
    const gy = y0 + h * 0.48;
    const gw = w * 0.115;
    const gh = h * 0.175;

    const traceGrip = (ctx: CanvasRenderingContext2D, ox: number, oy: number, scale: number) => {
      const rw = gw * scale;
      const rh = gh * scale;
      ctx.beginPath();
      ctx.moveTo(gx + ox - rw * 0.82, gy + oy - rh * 0.78);
      ctx.quadraticCurveTo(gx + ox, gy + oy - rh * 1.15, gx + ox + rw * 0.82, gy + oy - rh * 0.78);
      ctx.quadraticCurveTo(gx + ox + rw * 1.1, gy + oy - rh * 0.45, gx + ox + rw * 0.96, gy + oy + rh * 0.45);
      ctx.quadraticCurveTo(gx + ox + rw * 0.78, gy + oy + rh * 1.05, gx + ox + rw * 0.36, gy + oy + rh * 0.9);
      ctx.quadraticCurveTo(gx + ox, gy + oy + rh * 0.65, gx + ox - rw * 0.36, gy + oy + rh * 0.9);
      ctx.quadraticCurveTo(gx + ox - rw * 0.78, gy + oy + rh * 1.05, gx + ox - rw * 0.96, gy + oy + rh * 0.45);
      ctx.quadraticCurveTo(gx + ox - rw * 1.1, gy + oy - rh * 0.45, gx + ox - rw * 0.82, gy + oy - rh * 0.78);
      ctx.closePath();
    };

    // Subtle darkened finger-wear grime halo around cutout
    const fg = a.createRadialGradient(gx, gy, gh * 0.5, gx, gy, gw * 1.65);
    fg.addColorStop(0, 'rgba(18, 13, 9, 0.42)');
    fg.addColorStop(1, 'rgba(18, 13, 9, 0)');
    a.fillStyle = fg;
    a.fillRect(gx - gw * 1.7, gy - gh * 2.2, gw * 3.4, gh * 4.4);

    // Sunlit inner lower wood edge thickness catching light inside carved lip
    traceGrip(a, 0, 5, 1.04);
    a.fillStyle = 'rgba(154, 130, 102, 0.62)';
    a.fill();

    // Dark recessed carved wood side wall
    traceGrip(a, 0, 0, 1.03);
    a.fillStyle = '#241a12';
    a.fill();

    // Deep pitch-dark interior shadow cavity
    traceGrip(a, 0, -2, 0.88);
    a.fillStyle = '#090705';
    a.fill();

    // Deep recess in bump map & max matte roughness inside hole
    traceGrip(b, 0, 0, 1.04);
    b.fillStyle = '#050505';
    b.fill();

    traceGrip(r, 0, 0, 1.04);
    r.fillStyle = '#ffffff';
    r.fill();
  }

  // Deep recessed horizontal plank seam shadow bars
  a.fillStyle = pal.seam;
  a.fillRect(0, y0, w, 5);
  a.fillRect(0, y0 + h - 8, w, 8);
  b.fillStyle = '#151515';
  b.fillRect(0, y0, w, 6);
  b.fillRect(0, y0 + h - 8, w, 8);

  // Subtle countersunk rusted iron nail heads & vertical rust bleed at board ends (flush, zero blocky lumps!)
  if (!opts.isLid) {
    const nailXs = [18, w - 18];
    const nailYs = [y0 + h * 0.28, y0 + h * 0.72];
    for (const nx of nailXs) {
      for (const ny of nailYs) {
        const rg = a.createLinearGradient(0, ny, 0, ny + 48);
        rg.addColorStop(0, 'rgba(82, 38, 18, 0.72)');
        rg.addColorStop(1, 'rgba(82, 38, 18, 0)');
        a.fillStyle = rg;
        a.fillRect(nx - 4.5, ny, 9, 48);

        // Dark recessed dimple halo
        a.fillStyle = 'rgba(14, 10, 8, 0.72)';
        a.beginPath();
        a.arc(nx, ny, 5.2, 0, Math.PI * 2);
        a.fill();

        a.fillStyle = '#25201c';
        a.beginPath();
        a.arc(nx, ny, 3.6, 0, Math.PI * 2);
        a.fill();
        a.fillStyle = '#5a5047';
        a.beginPath();
        a.arc(nx - 0.9, ny - 0.9, 1.4, 0, Math.PI * 2);
        a.fill();

        b.fillStyle = '#121212';
        b.beginPath();
        b.arc(nx, ny, 4.6, 0, Math.PI * 2);
        b.fill();
      }
    }
  }
}

function finalizeTexture(canvas: HTMLCanvasElement, isColor: boolean, aniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  tex.needsUpdate = true;
  return tex;
}

function makeBandMat(
  w: number,
  h: number,
  pal: WoodPalette,
  seed: number,
  aniso: number,
  opts: { isBottom?: boolean; stencil?: string; hasGrip?: boolean }
): THREE.MeshStandardMaterial {
  const [ac, a] = makeCanvas(w, h);
  const [bc, b] = makeCanvas(w, h);
  const [rc, r] = makeCanvas(w, h);
  paintUltraWoodPlank(a, b, r, 0, h, w, pal, seed, opts);
  return new THREE.MeshStandardMaterial({
    map: finalizeTexture(ac, true, aniso),
    bumpMap: finalizeTexture(bc, false, aniso),
    bumpScale: 0.11,
    roughnessMap: finalizeTexture(rc, false, aniso),
    roughness: 0.96,
    metalness: 0.03,
    envMapIntensity: 0.12,
  });
}

function createWoodMaterialSet(tone: CrateTone, aniso: number, seed: number) {
  const pal = WOOD_PALETTES[tone];

  // Top lid texture (512x512 — 3 wide dirty industrial freight boards)
  const [tac, ta] = makeCanvas(512, 512);
  const [tbc, tb] = makeCanvas(512, 512);
  const [trc, tr] = makeCanvas(512, 512);
  for (let p = 0; p < 3; p++) {
    const py = Math.floor((p * 512) / 3);
    const ph = p === 2 ? 512 - py : Math.floor(512 / 3);
    paintUltraWoodPlank(ta, tb, tr, py, ph, 512, pal, seed + 101 + p * 13.7, { isLid: true });
  }
  ta.strokeStyle = 'rgba(14,11,8,0.68)';
  ta.lineWidth = 20;
  ta.strokeRect(10, 10, 492, 492);

  const lidMat = new THREE.MeshStandardMaterial({
    map: finalizeTexture(tac, true, aniso),
    bumpMap: finalizeTexture(tbc, false, aniso),
    bumpScale: 0.095,
    roughnessMap: finalizeTexture(trc, false, aniso),
    roughness: 0.96,
    metalness: 0.03,
    envMapIntensity: 0.14,
  });

  // High-res 768x192 plank bands per tier (crisp close-up wood fibers & zero floating decals!)
  const bw = 768;
  const bh = 192;
  const topPlain = makeBandMat(bw, bh, pal, seed + 3.1, aniso, {});
  const topGrip = makeBandMat(bw, bh, pal, seed + 9.4, aniso, { hasGrip: true });
  const midPlain = makeBandMat(bw, bh, pal, seed + 21.7, aniso, {});
  const midStencil = makeBandMat(bw, bh, pal, seed + 29.2, aniso, { stencil: pal.stencilText });
  const lowPlain = makeBandMat(bw, bh, pal, seed + 43.5, aniso, {});
  const botGrime = makeBandMat(bw, bh, pal, seed + 61.8, aniso, { isBottom: true });

  return { lidMat, topPlain, topGrip, midPlain, midStencil, lowPlain, botGrime };
}

/**
 * Builds all 40 ultra-realistic weathered industrial harbor cargo crates at
 * exact classic positions, sizes (1.63m/1.22m/0.89m), and rotations.
 * Clean architectural 4-plank silhouettes with overhanging fitted lids and
 * flush-baked hand-grip cutouts, rusted nails, and chipped stencils — zero
 * protruding brown corner blocks or floating decals.
 */
export function buildShanghaiWoodenCrates(aniso: number, castShadow: boolean): THREE.Group {
  const root = new THREE.Group();
  root.name = 'shanghai_wooden_crates';

  const woodSets: Record<CrateTone, ReturnType<typeof createWoodMaterialSet>> = {
    drabTimber: createWoodMaterialSet('drabTimber', aniso, 11.4),
    sootCrate: createWoodMaterialSet('sootCrate', aniso, 47.9),
    saltWood: createWoodMaterialSet('saltWood', aniso, 83.2),
  };

  const grooveMat = new THREE.MeshStandardMaterial({
    color: 0x15100c,
    roughness: 0.99,
    metalness: 0.03,
  });

  // Clean outer margins (+0.8%–1.6%) prevent any mobile depth-buffer z-fighting
  const coreGeo = new THREE.BoxGeometry(0.972, 0.916, 0.972);
  const lidGeo = new THREE.BoxGeometry(1.016, 0.094, 1.016);
  const lidRimGeo = new THREE.BoxGeometry(0.986, 0.018, 0.986);
  const plankGeo = new THREE.BoxGeometry(1.004, 0.222, 1.004);
  const skidGeo = new THREE.BoxGeometry(0.984, 0.022, 0.984);

  // Per-tone material arrays for BoxGeometry [+X, -X, +Y, -Y, +Z, -Z]
  const topMats: Record<CrateTone, THREE.Material[]> = {} as Record<CrateTone, THREE.Material[]>;
  const midMats: Record<CrateTone, THREE.Material[]> = {} as Record<CrateTone, THREE.Material[]>;
  for (const tone of ['drabTimber', 'sootCrate', 'saltWood'] as CrateTone[]) {
    const ws = woodSets[tone];
    topMats[tone] = [ws.topPlain, ws.topPlain, grooveMat, grooveMat, ws.topGrip, ws.topGrip];
    midMats[tone] = [ws.midStencil, ws.midStencil, grooveMat, grooveMat, ws.midPlain, ws.midPlain];
  }

  const addShadows = (m: THREE.Mesh) => {
    m.castShadow = castShadow;
    m.receiveShadow = castShadow;
    return m;
  };

  for (let i = 0; i < SHANGHAI_CRATES.length; i++) {
    const spec = SHANGHAI_CRATES[i];
    const ws = woodSets[spec.tone];
    const g = new THREE.Group();
    g.name = `crate_${spec.id}`;
    g.position.set(spec.cx, spec.minY, spec.cz);
    g.rotation.y = spec.rotY;
    g.scale.setScalar(spec.size);

    // 1. Dark shadowed inner core (creates real deep recessed plank seam gaps)
    const core = addShadows(new THREE.Mesh(coreGeo, grooveMat));
    core.position.y = 0.458;
    g.add(core);

    const skid = new THREE.Mesh(skidGeo, grooveMat);
    skid.position.y = 0.011;
    g.add(skid);

    // 2. Four stacked physical timber plank tiers (bottom -> top)
    const tiers: Array<{ y: number; mat: THREE.Material | THREE.Material[] }> = [
      { y: 0.794, mat: topMats[spec.tone] },
      { y: 0.57, mat: midMats[spec.tone] },
      { y: 0.346, mat: ws.lowPlain },
      { y: 0.122, mat: ws.botGrime },
    ];
    for (let p = 0; p < 4; p++) {
      const jitter = (hash2(i * 3.1, p * 5.7) - 0.5) * 0.005;
      const band = addShadows(new THREE.Mesh(plankGeo, tiers[p].mat));
      band.position.y = tiers[p].y;
      band.scale.set(1 + jitter, 1, 1 - jitter * 0.8);
      g.add(band);
    }

    // 3. Fitted overhanging thick top lid + recessed shadow gap beneath lip
    const lidRim = new THREE.Mesh(lidRimGeo, grooveMat);
    lidRim.position.y = 0.916;
    g.add(lidRim);

    const lid = addShadows(new THREE.Mesh(lidGeo, ws.lidMat));
    lid.position.y = 0.96;
    g.add(lid);

    root.add(g);
  }

  return root;
}

/**
 * Removes ONLY the 336 classic flat X-brace wooden crate triangles from the
 * visual geometry using exact UV-atlas tile bounds (leaving collision geometry
 * and Classic 2004 geometry completely untouched).
 */
export function stripClassicCrateTriangles(
  sourceGeo: THREE.BufferGeometry,
  _matrixWorld?: THREE.Matrix4
): THREE.BufferGeometry {
  const posAttr = sourceGeo.getAttribute('position');
  const uvAttr = sourceGeo.getAttribute('uv');
  if (!posAttr || !uvAttr) return sourceGeo.clone();

  const srcIdx = sourceGeo.getIndex();
  const triCount = srcIdx ? srcIdx.count / 3 : posAttr.count / 3;

  const isCrateUv = (u: number, v: number) =>
    u >= 0.004 && u <= 0.146 && v >= 0.148 && v <= 0.298;

  const kept: number[] = [];
  let removed = 0;

  for (let t = 0; t < triCount; t++) {
    const i0 = srcIdx ? srcIdx.getX(t * 3) : t * 3;
    const i1 = srcIdx ? srcIdx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = srcIdx ? srcIdx.getX(t * 3 + 2) : t * 3 + 2;

    const u0 = uvAttr.getX(i0), v0 = uvAttr.getY(i0);
    const u1 = uvAttr.getX(i1), v1 = uvAttr.getY(i1);
    const u2 = uvAttr.getX(i2), v2 = uvAttr.getY(i2);

    const cu = (u0 + u1 + u2) / 3;
    const cv = (v0 + v1 + v2) / 3;

    if (
      isCrateUv(cu, cv) &&
      isCrateUv(u0, v0) &&
      isCrateUv(u1, v1) &&
      isCrateUv(u2, v2)
    ) {
      removed++;
      continue;
    }

    kept.push(i0, i1, i2);
  }

  if (removed === 0) return sourceGeo.clone();

  const out = sourceGeo.clone();
  out.setIndex(kept);
  return out;
}
