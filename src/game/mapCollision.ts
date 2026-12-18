import * as THREE from 'three';

export interface Tri {
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  cx: number; cy: number; cz: number;
  nx: number; ny: number; nz: number;
  minX: number; maxX: number;
  minY: number; maxY: number;
  minZ: number; maxZ: number;
}

export interface SolidBox {
  cx: number;
  cz: number;
  minY: number;
  maxY: number;
  halfX: number;
  halfZ: number;
  cosY: number;
  sinY: number;
}

export interface RayHit {
  distance: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface NavGrid {
  step: number;
  x0: number;
  z0: number;
  w: number;
  h: number;
  floors: Float32Array;
  reachable: Uint8Array;
  passMask: Uint8Array; // bit 0:+X, 1:-X, 2:+Z, 3:-Z
  wallPenalty: Float32Array; // higher cost hugging walls so bots glide down center of lanes
}

const CELL_SIZE = 4.0;

/**
 * Spatial-hashed triangle collider built directly from the loaded Shanghai GLTF mesh.
 * Handles accurate floor grounding, step-up curbs, sliding wall collisions, and fast bullet/LOS raycasts.
 */
export class MapCollider {
  public triangles: Tri[] = [];
  public solidBoxes: SolidBox[] = [];
  private grid = new Map<string, number[]>();
  public bounds = { minX: -50, maxX: 50, minY: -2, maxY: 18, minZ: -60, maxZ: 78 };

  public addSolidBox(cx: number, cz: number, minY: number, maxY: number, halfX: number, halfZ: number, rotY = 0) {
    this.solidBoxes.push({
      cx,
      cz,
      minY,
      maxY,
      halfX,
      halfZ,
      cosY: Math.cos(rotY),
      sinY: Math.sin(rotY),
    });
  }

  constructor(root: THREE.Object3D) {
    root.updateMatrixWorld(true);
    const va = new THREE.Vector3();
    const vb = new THREE.Vector3();
    const vc = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const norm = new THREE.Vector3();

    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const geo = obj.geometry;
      const pos = geo.getAttribute('position');
      if (!pos) return;
      const idx = geo.getIndex();
      const matrix = obj.matrixWorld;
      const count = idx ? idx.count : pos.count;

      for (let i = 0; i < count; i += 3) {
        const i0 = idx ? idx.getX(i) : i;
        const i1 = idx ? idx.getX(i + 1) : i + 1;
        const i2 = idx ? idx.getX(i + 2) : i + 2;

        va.fromBufferAttribute(pos, i0).applyMatrix4(matrix);
        vb.fromBufferAttribute(pos, i1).applyMatrix4(matrix);
        vc.fromBufferAttribute(pos, i2).applyMatrix4(matrix);

        e1.subVectors(vb, va);
        e2.subVectors(vc, va);
        norm.crossVectors(e1, e2);
        const len = norm.length();
        if (len < 1e-5) continue;
        norm.divideScalar(len);

        const tri: Tri = {
          ax: va.x, ay: va.y, az: va.z,
          bx: vb.x, by: vb.y, bz: vb.z,
          cx: vc.x, cy: vc.y, cz: vc.z,
          nx: norm.x, ny: norm.y, nz: norm.z,
          minX: Math.min(va.x, vb.x, vc.x),
          maxX: Math.max(va.x, vb.x, vc.x),
          minY: Math.min(va.y, vb.y, vc.y),
          maxY: Math.max(va.y, vb.y, vc.y),
          minZ: Math.min(va.z, vb.z, vc.z),
          maxZ: Math.max(va.z, vb.z, vc.z),
        };

        const ti = this.triangles.length;
        this.triangles.push(tri);

        if (tri.minX < minX) minX = tri.minX;
        if (tri.maxX > maxX) maxX = tri.maxX;
        if (tri.minY < minY) minY = tri.minY;
        if (tri.maxY > maxY) maxY = tri.maxY;
        if (tri.minZ < minZ) minZ = tri.minZ;
        if (tri.maxZ > maxZ) maxZ = tri.maxZ;

        const gx0 = Math.floor(tri.minX / CELL_SIZE);
        const gx1 = Math.floor(tri.maxX / CELL_SIZE);
        const gz0 = Math.floor(tri.minZ / CELL_SIZE);
        const gz1 = Math.floor(tri.maxZ / CELL_SIZE);

        for (let gz = gz0; gz <= gz1; gz++) {
          for (let gx = gx0; gx <= gx1; gx++) {
            const key = `${gx},${gz}`;
            let list = this.grid.get(key);
            if (!list) {
              list = [];
              this.grid.set(key, list);
            }
            list.push(ti);
          }
        }
      }
    });

    if (isFinite(minX)) {
      this.bounds = { minX, maxX, minY, maxY, minZ, maxZ };
    }
  }

  private getCellTriangles(minX: number, maxX: number, minZ: number, maxZ: number, out: Set<number>) {
    out.clear();
    const gx0 = Math.floor(minX / CELL_SIZE);
    const gx1 = Math.floor(maxX / CELL_SIZE);
    const gz0 = Math.floor(minZ / CELL_SIZE);
    const gz1 = Math.floor(maxZ / CELL_SIZE);
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const list = this.grid.get(`${gx},${gz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) out.add(list[i]);
      }
    }
  }

  private readonly tmpSet = new Set<number>();

  /**
   * Returns highest walkable floor Y below `maxCheckY` at (x, z), or null if over void.
   */
  public getFloorHeight(x: number, z: number, maxCheckY: number, minCheckY = -4): number | null {
    const gx = Math.floor(x / CELL_SIZE);
    const gz = Math.floor(z / CELL_SIZE);
    const list = this.grid.get(`${gx},${gz}`);
    if (!list) return null;

    let bestY: number | null = null;

    for (let i = 0; i < list.length; i++) {
      const t = this.triangles[list[i]];
      if (Math.abs(t.ny) < 0.52) continue; // ignore vertical walls
      if (x < t.minX - 0.02 || x > t.maxX + 0.02 || z < t.minZ - 0.02 || z > t.maxZ + 0.02) continue;
      if (t.minY > maxCheckY + 0.05 || t.maxY < minCheckY - 0.05) continue;

      // 2D barycentric in XZ
      const v0x = t.cx - t.ax, v0z = t.cz - t.az;
      const v1x = t.bx - t.ax, v1z = t.bz - t.az;
      const v2x = x - t.ax, v2z = z - t.az;
      const dot00 = v0x * v0x + v0z * v0z;
      const dot01 = v0x * v1x + v0z * v1z;
      const dot02 = v0x * v2x + v0z * v2z;
      const dot11 = v1x * v1x + v1z * v1z;
      const dot12 = v1x * v2x + v1z * v2z;
      const denom = dot00 * dot11 - dot01 * dot01;
      if (Math.abs(denom) < 1e-7) continue;
      const u = (dot11 * dot02 - dot01 * dot12) / denom;
      const v = (dot00 * dot12 - dot01 * dot02) / denom;
      if (u >= -0.01 && v >= -0.01 && u + v <= 1.01) {
        const y = t.ay + u * (t.cy - t.ay) + v * (t.by - t.ay);
        if (y <= maxCheckY && y >= minCheckY) {
          if (bestY === null || y > bestY) bestY = y;
        }
      }
    }

    // Solid container/crate tops guarantee walkable roofs even along edge seams
    for (let i = 0; i < this.solidBoxes.length; i++) {
      const b = this.solidBoxes[i];
      if (b.maxY > maxCheckY || b.maxY < minCheckY) continue;
      const dx = x - b.cx;
      const dz = z - b.cz;
      const lx = dx * b.cosY - dz * b.sinY;
      const lz = dx * b.sinY + dz * b.cosY;
      if (Math.abs(lx) <= b.halfX + 0.12 && Math.abs(lz) <= b.halfZ + 0.12) {
        if (bestY === null || b.maxY > bestY) bestY = b.maxY;
      }
    }
    return bestY;
  }

  /**
   * Resolves horizontal capsule/cylinder collisions against vertical walls & boxes
   * in the real Shanghai geometry, pushing `pos` smoothly along walls.
   */
  public resolveWalls(pos: THREE.Vector3, radius: number, height: number, stepHeight = 0.55): boolean {
    const minY = pos.y + stepHeight;
    const maxY = pos.y + height;
    this.getCellTriangles(pos.x - radius - 0.15, pos.x + radius + 0.15, pos.z - radius - 0.15, pos.z + radius + 0.15, this.tmpSet);

    let collided = false;
    const closest = new THREE.Vector3();
    const p = new THREE.Vector3();

    for (let iter = 0; iter < 3; iter++) {
      let pushed = false;
      for (const ti of this.tmpSet) {
        const t = this.triangles[ti];
        if (Math.abs(t.ny) > 0.68) continue; // skip floors & ceilings
        if (t.maxY < minY || t.minY > maxY) continue;
        if (pos.x + radius < t.minX || pos.x - radius > t.maxX || pos.z + radius < t.minZ || pos.z - radius > t.maxZ) continue;

        // Check several vertical sample slices along the player torso
        const samples = [minY + 0.1, pos.y + height * 0.55, maxY - 0.15];
        for (let s = 0; s < samples.length; s++) {
          const sy = samples[s];
          if (sy < t.minY - 0.05 || sy > t.maxY + 0.05) continue;
          p.set(pos.x, sy, pos.z);
          this.closestPointOnTriangle(p, t, closest);
          const dx = pos.x - closest.x;
          const dz = pos.z - closest.z;
          const distSq = dx * dx + dz * dz;
          if (distSq < radius * radius) {
            const dist = Math.sqrt(distSq);
            let nx = dx;
            let nz = dz;
            if (dist < 1e-4) {
              // Fallback to triangle horizontal normal
              const hlen = Math.hypot(t.nx, t.nz);
              if (hlen < 1e-4) continue;
              nx = t.nx / hlen;
              nz = t.nz / hlen;
            } else {
              nx /= dist;
              nz /= dist;
            }
            const push = radius - dist;
            pos.x += nx * push;
            pos.z += nz * push;
            collided = true;
            pushed = true;
          }
        }
      }
      if (!pushed) break;
    }

    // Solid OBB volume pushout against all containers & crates (impossible to clip inside!)
    for (let i = 0; i < this.solidBoxes.length; i++) {
      const b = this.solidBoxes[i];
      if (pos.y + height <= b.minY + 0.05) continue;
      if (pos.y >= b.maxY - stepHeight) continue;

      const dx = pos.x - b.cx;
      const dz = pos.z - b.cz;
      // Rotate into box local XZ space (inverse of Three.js Y rotation)
      const lx = dx * b.cosY - dz * b.sinY;
      const lz = dx * b.sinY + dz * b.cosY;
      const ex = b.halfX + radius;
      const ez = b.halfZ + radius;

      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        const penX = ex - Math.abs(lx);
        const penZ = ez - Math.abs(lz);
        let nlx = lx;
        let nlz = lz;
        if (penX < penZ) {
          nlx = lx >= 0 ? ex : -ex;
        } else {
          nlz = lz >= 0 ? ez : -ez;
        }
        // Rotate pushed position back to world XZ space
        pos.x = b.cx + (nlx * b.cosY + nlz * b.sinY);
        pos.z = b.cz + (-nlx * b.sinY + nlz * b.cosY);
        collided = true;
      }
    }

    // Clamp to playable Shanghai main harbor bounds (prevents walking into sea void)
    const minPlayX = -46;
    const maxPlayX = 48;
    const minPlayZ = -58;
    const maxPlayZ = 75;
    if (pos.x < minPlayX) { pos.x = minPlayX; collided = true; }
    if (pos.x > maxPlayX) { pos.x = maxPlayX; collided = true; }
    if (pos.z < minPlayZ) { pos.z = minPlayZ; collided = true; }
    if (pos.z > maxPlayZ) { pos.z = maxPlayZ; collided = true; }

    return collided;
  }

  /**
   * Checks if there is a low ceiling right above the player's head.
   */
  public getCeilingHeight(x: number, z: number, footY: number, maxHeadY: number): number | null {
    const gx = Math.floor(x / CELL_SIZE);
    const gz = Math.floor(z / CELL_SIZE);
    const list = this.grid.get(`${gx},${gz}`);
    if (!list) return null;

    let best: number | null = null;
    for (let i = 0; i < list.length; i++) {
      const t = this.triangles[list[i]];
      if (Math.abs(t.ny) < 0.65) continue;
      if (t.minY < footY + 0.9 || t.minY > maxHeadY) continue;
      if (x < t.minX || x > t.maxX || z < t.minZ || z > t.maxZ) continue;
      const v0x = t.cx - t.ax, v0z = t.cz - t.az;
      const v1x = t.bx - t.ax, v1z = t.bz - t.az;
      const v2x = x - t.ax, v2z = z - t.az;
      const dot00 = v0x * v0x + v0z * v0z;
      const dot01 = v0x * v1x + v0z * v1z;
      const dot02 = v0x * v2x + v0z * v2z;
      const dot11 = v1x * v1x + v1z * v1z;
      const dot12 = v1x * v2x + v1z * v2z;
      const denom = dot00 * dot11 - dot01 * dot01;
      if (Math.abs(denom) < 1e-7) continue;
      const u = (dot11 * dot02 - dot01 * dot12) / denom;
      const v = (dot00 * dot12 - dot01 * dot02) / denom;
      if (u >= 0 && v >= 0 && u + v <= 1) {
        const y = t.ay + u * (t.cy - t.ay) + v * (t.by - t.ay);
        if (y >= footY + 0.9 && y <= maxHeadY) {
          if (best === null || y < best) best = y;
        }
      }
    }
    return best;
  }

  /**
   * Flood-fills walkable ground from (startX, startZ) on a 2m grid, respecting step height
   * and blocking transitions through vertical walls. Also precomputes exact edge passability
   * bitmasks & wall-proximity penalties for instant zero-raycast A* bot pathfinding.
   */
  public computeReachableArea(startX: number, startZ: number): NavGrid {
    const step = 2.0;
    const x0 = -44;
    const x1 = 44;
    const z0 = -40;
    const z1 = 48;
    const w = Math.floor((x1 - x0) / step) + 1;
    const h = Math.floor((z1 - z0) / step) + 1;
    const total = w * h;
    const floors = new Float32Array(total);
    floors.fill(NaN);

    for (let iz = 0; iz < h; iz++) {
      for (let ix = 0; ix < w; ix++) {
        const y = this.getFloorHeight(x0 + ix * step, z0 + iz * step, 3.4, 1.7);
        if (y !== null) floors[iz * w + ix] = y;
      }
    }

    const reachable = new Uint8Array(total);
    const passMask = new Uint8Array(total);
    const wallPenalty = new Float32Array(total);
    const sx = Math.max(0, Math.min(w - 1, Math.round((startX - x0) / step)));
    const sz = Math.max(0, Math.min(h - 1, Math.round((startZ - z0) / step)));
    const startIdx = sz * w + sx;
    if (Number.isNaN(floors[startIdx])) {
      return { step, x0, z0, w, h, floors, reachable, passMask, wallPenalty };
    }

    const qx: number[] = [sx];
    const qz: number[] = [sz];
    reachable[startIdx] = 1;
    const orig = new THREE.Vector3();
    const dir = new THREE.Vector3();

    const dirs: Array<[number, number, number, number]> = [
      [1, 0, 1, 2],
      [-1, 0, 2, 1],
      [0, 1, 4, 8],
      [0, -1, 8, 4],
    ];
    let head = 0;
    while (head < qx.length) {
      const cx = qx[head];
      const cz = qz[head];
      head++;
      const cIdx = cz * w + cx;
      const cy = floors[cIdx];
      const wx = x0 + cx * step;
      const wz = z0 + cz * step;

      for (const [dx, dz, bit, oppBit] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nx >= w || nz < 0 || nz >= h) continue;
        const nIdx = nz * w + nx;
        const ny = floors[nIdx];
        if (Number.isNaN(ny) || Math.abs(ny - cy) > 0.68) continue;

        // If already tested as open, skip duplicate raycast
        if ((passMask[cIdx] & bit) !== 0) continue;

        orig.set(wx, Math.max(cy, ny) + 1.05, wz);
        dir.set(dx, 0, dz);
        if (this.raycast(orig, dir, step - 0.04) !== null) continue;

        passMask[cIdx] |= bit;
        passMask[nIdx] |= oppBit;

        if (!reachable[nIdx]) {
          reachable[nIdx] = 1;
          qx.push(nx);
          qz.push(nz);
        }
      }
    }

    // Score cells adjacent to walls/void so bots naturally steer through lane centers
    for (let iz = 0; iz < h; iz++) {
      for (let ix = 0; ix < w; ix++) {
        const idx = iz * w + ix;
        if (!reachable[idx]) continue;
        const mask = passMask[idx];
        let openCount = 0;
        if (mask & 1) openCount++;
        if (mask & 2) openCount++;
        if (mask & 4) openCount++;
        if (mask & 8) openCount++;
        if (openCount <= 2) wallPenalty[idx] = 2.6;
        else if (openCount === 3) wallPenalty[idx] = 0.85;
      }
    }

    return { step, x0, z0, w, h, floors, reachable, passMask, wallPenalty };
  }

  private findNearestReachable(grid: NavGrid, wx: number, wz: number): number {
    const cx = Math.max(0, Math.min(grid.w - 1, Math.round((wx - grid.x0) / grid.step)));
    const cz = Math.max(0, Math.min(grid.h - 1, Math.round((wz - grid.z0) / grid.step)));
    const direct = cz * grid.w + cx;
    if (grid.reachable[direct]) return direct;
    for (let r = 1; r <= 6; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = cx + dx;
          const nz = cz + dz;
          if (nx < 0 || nx >= grid.w || nz < 0 || nz >= grid.h) continue;
          const idx = nz * grid.w + nx;
          if (grid.reachable[idx]) return idx;
        }
      }
    }
    return -1;
  }

  /**
   * Fast A* pathfinding across the verified Shanghai walkable navgrid.
   * Returns smooth world-space corner waypoints around buildings & containers.
   */
  public findPath(grid: NavGrid, startX: number, startZ: number, goalX: number, goalZ: number): THREE.Vector3[] {
    const startIdx = this.findNearestReachable(grid, startX, startZ);
    const goalIdx = this.findNearestReachable(grid, goalX, goalZ);
    if (startIdx < 0 || goalIdx < 0 || startIdx === goalIdx) return [];

    const total = grid.w * grid.h;
    const gScore = new Float32Array(total);
    gScore.fill(Infinity);
    const fScore = new Float32Array(total);
    fScore.fill(Infinity);
    const cameFrom = new Int32Array(total);
    cameFrom.fill(-1);
    const inOpen = new Uint8Array(total);
    const closed = new Uint8Array(total);

    const gxGoal = goalIdx % grid.w;
    const gzGoal = Math.floor(goalIdx / grid.w);
    const open: number[] = [startIdx];
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot((startIdx % grid.w) - gxGoal, Math.floor(startIdx / grid.w) - gzGoal);
    inOpen[startIdx] = 1;

    const dirs: Array<[number, number, number]> = [
      [1, 0, 1],
      [-1, 0, 2],
      [0, 1, 4],
      [0, -1, 8],
    ];

    let found = false;
    let iters = 0;
    while (open.length > 0 && iters++ < 1200) {
      // Pick lowest fScore node
      let bestPos = 0;
      let bestF = fScore[open[0]];
      for (let i = 1; i < open.length; i++) {
        const f = fScore[open[i]];
        if (f < bestF) {
          bestF = f;
          bestPos = i;
        }
      }
      const cur = open[bestPos];
      open[bestPos] = open[open.length - 1];
      open.pop();
      inOpen[cur] = 0;

      if (cur === goalIdx) {
        found = true;
        break;
      }
      closed[cur] = 1;

      const cx = cur % grid.w;
      const cz = Math.floor(cur / grid.w);
      const mask = grid.passMask[cur];

      for (const [dx, dz, bit] of dirs) {
        if ((mask & bit) === 0) continue;
        const nx = cx + dx;
        const nz = cz + dz;
        const nIdx = nz * grid.w + nx;
        if (closed[nIdx] || !grid.reachable[nIdx]) continue;

        const tentative = gScore[cur] + 1 + grid.wallPenalty[nIdx];
        if (tentative < gScore[nIdx]) {
          cameFrom[nIdx] = cur;
          gScore[nIdx] = tentative;
          fScore[nIdx] = tentative + Math.hypot(nx - gxGoal, nz - gzGoal);
          if (!inOpen[nIdx]) {
            open.push(nIdx);
            inOpen[nIdx] = 1;
          }
        }
      }
    }

    if (!found) return [];

    // Reconstruct cell chain
    const chain: number[] = [];
    let cur = goalIdx;
    while (cur !== -1 && cur !== startIdx) {
      chain.push(cur);
      cur = cameFrom[cur];
    }
    chain.reverse();

    // Remove redundant collinear mid-points so bots glide cleanly around corners
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < chain.length; i++) {
      const idx = chain[i];
      const cx = idx % grid.w;
      const cz = Math.floor(idx / grid.w);
      if (i > 0 && i < chain.length - 1) {
        const p = chain[i - 1];
        const n = chain[i + 1];
        const dpx = cx - (p % grid.w);
        const dpz = cz - Math.floor(p / grid.w);
        const dnx = (n % grid.w) - cx;
        const dnz = Math.floor(n / grid.w) - cz;
        if (dpx === dnx && dpz === dnz) continue;
      }
      pts.push(new THREE.Vector3(grid.x0 + cx * grid.step, grid.floors[idx], grid.z0 + cz * grid.step));
    }
    return pts;
  }

  /**
   * Verifies a point sits on open flat ground with sufficient wall clearance and
   * is reachable from the main playable courtyard.
   */
  public getMinWallClearance(x: number, y: number, z: number, maxProbe = 8): number {
    const origin = new THREE.Vector3(x, y + 1.15, z);
    const dir = new THREE.Vector3();
    let minDist = maxProbe;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      dir.set(Math.cos(a), 0, Math.sin(a));
      const hit = this.raycast(origin, dir, maxProbe);
      if (hit && hit.distance < minDist) minDist = hit.distance;
    }
    return minDist;
  }

  public hasContinuousFloor(x: number, y: number, z: number, radius = 1.4, maxSlope = 0.45): boolean {
    return (
      this.getFloorHeight(x + radius, z, y + maxSlope, y - maxSlope) !== null &&
      this.getFloorHeight(x - radius, z, y + maxSlope, y - maxSlope) !== null &&
      this.getFloorHeight(x, z + radius, y + maxSlope, y - maxSlope) !== null &&
      this.getFloorHeight(x, z - radius, y + maxSlope, y - maxSlope) !== null
    );
  }

  /**
   * Fast Möller–Trumbore raycast against the spatial grid (both front & back faces since glTF is doubleSided).
   */
  public raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): RayHit | null {
    const endX = origin.x + dir.x * maxDist;
    const endZ = origin.z + dir.z * maxDist;
    const minX = Math.min(origin.x, endX) - 0.1;
    const maxX = Math.max(origin.x, endX) + 0.1;
    const minZ = Math.min(origin.z, endZ) - 0.1;
    const maxZ = Math.max(origin.z, endZ) + 0.1;

    // DDA cell walk along ray in XZ for O(distance) performance
    let gx = Math.floor(origin.x / CELL_SIZE);
    let gz = Math.floor(origin.z / CELL_SIZE);
    const gxEnd = Math.floor(endX / CELL_SIZE);
    const gzEnd = Math.floor(endZ / CELL_SIZE);

    const stepX = dir.x > 0 ? 1 : dir.x < 0 ? -1 : 0;
    const stepZ = dir.z > 0 ? 1 : dir.z < 0 ? -1 : 0;

    const tDeltaX = stepX !== 0 ? Math.abs(CELL_SIZE / dir.x) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(CELL_SIZE / dir.z) : Infinity;

    const nextGridX = stepX > 0 ? (gx + 1) * CELL_SIZE : gx * CELL_SIZE;
    const nextGridZ = stepZ > 0 ? (gz + 1) * CELL_SIZE : gz * CELL_SIZE;
    let tMaxX = stepX !== 0 ? Math.abs((nextGridX - origin.x) / dir.x) : Infinity;
    let tMaxZ = stepZ !== 0 ? Math.abs((nextGridZ - origin.z) / dir.z) : Infinity;

    let closestT = maxDist;
    let hitTri: Tri | null = null;
    let hitSign = 1;
    const visited = this.tmpSet;
    visited.clear();

    const maxSteps = 96;
    for (let s = 0; s < maxSteps; s++) {
      const list = this.grid.get(`${gx},${gz}`);
      if (list) {
        for (let i = 0; i < list.length; i++) {
          const ti = list[i];
          if (visited.has(ti)) continue;
          visited.add(ti);
          const t = this.triangles[ti];
          if (t.maxX < minX || t.minX > maxX || t.maxZ < minZ || t.minZ > maxZ) continue;
          const res = this.intersectTriangle(origin, dir, t, closestT);
          if (res !== null) {
            closestT = res.t;
            hitTri = t;
            hitSign = res.sign;
          }
        }
      }

      if (gx === gxEnd && gz === gzEnd) break;
      if (Math.min(tMaxX, tMaxZ) > closestT) break;

      if (tMaxX < tMaxZ) {
        tMaxX += tDeltaX;
        gx += stepX;
      } else {
        tMaxZ += tDeltaZ;
        gz += stepZ;
      }
    }

    if (!hitTri) return null;
    return {
      distance: closestT,
      point: new THREE.Vector3(
        origin.x + dir.x * closestT,
        origin.y + dir.y * closestT,
        origin.z + dir.z * closestT
      ),
      normal: new THREE.Vector3(hitTri.nx * hitSign, hitTri.ny * hitSign, hitTri.nz * hitSign),
    };
  }

  private intersectTriangle(orig: THREE.Vector3, dir: THREE.Vector3, t: Tri, maxT: number): { t: number; sign: number } | null {
    const e1x = t.bx - t.ax, e1y = t.by - t.ay, e1z = t.bz - t.az;
    const e2x = t.cx - t.ax, e2y = t.cy - t.ay, e2z = t.cz - t.az;

    const hx = dir.y * e2z - dir.z * e2y;
    const hy = dir.z * e2x - dir.x * e2z;
    const hz = dir.x * e2y - dir.y * e2x;

    const a = e1x * hx + e1y * hy + e1z * hz;
    if (a > -1e-6 && a < 1e-6) return null;

    const f = 1.0 / a;
    const sx = orig.x - t.ax, sy = orig.y - t.ay, sz = orig.z - t.az;
    const u = f * (sx * hx + sy * hy + sz * hz);
    if (u < 0 || u > 1) return null;

    const qx = sy * e1z - sz * e1y;
    const qy = sz * e1x - sx * e1z;
    const qz = sx * e1y - sy * e1x;
    const v = f * (dir.x * qx + dir.y * qy + dir.z * qz);
    if (v < 0 || u + v > 1) return null;

    const dist = f * (e2x * qx + e2y * qy + e2z * qz);
    if (dist > 0.05 && dist < maxT) {
      const dot = t.nx * dir.x + t.ny * dir.y + t.nz * dir.z;
      return { t: dist, sign: dot < 0 ? 1 : -1 };
    }
    return null;
  }

  private closestPointOnTriangle(p: THREE.Vector3, t: Tri, out: THREE.Vector3) {
    const abx = t.bx - t.ax, aby = t.by - t.ay, abz = t.bz - t.az;
    const acx = t.cx - t.ax, acy = t.cy - t.ay, acz = t.cz - t.az;
    const apx = p.x - t.ax, apy = p.y - t.ay, apz = p.z - t.az;

    const d1 = abx * apx + aby * apy + abz * apz;
    const d2 = acx * apx + acy * apy + acz * apz;
    if (d1 <= 0 && d2 <= 0) return out.set(t.ax, t.ay, t.az);

    const bpx = p.x - t.bx, bpy = p.y - t.by, bpz = p.z - t.bz;
    const d3 = abx * bpx + aby * bpy + abz * bpz;
    const d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) return out.set(t.bx, t.by, t.bz);

    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) {
      const v = d1 / (d1 - d3);
      return out.set(t.ax + v * abx, t.ay + v * aby, t.az + v * abz);
    }

    const cpx = p.x - t.cx, cpy = p.y - t.cy, cpz = p.z - t.cz;
    const d5 = abx * cpx + aby * cpy + abz * cpz;
    const d6 = acx * cpx + acy * cpy + acz * cpz;
    if (d6 >= 0 && d5 <= d6) return out.set(t.cx, t.cy, t.cz);

    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
      const w = d2 / (d2 - d6);
      return out.set(t.ax + w * acx, t.ay + w * acy, t.az + w * acz);
    }

    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
      const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
      return out.set(t.bx + w * (t.cx - t.bx), t.by + w * (t.cy - t.by), t.bz + w * (t.cz - t.bz));
    }

    const denom = 1.0 / (va + vb + vc);
    const v = vb * denom;
    const w = vc * denom;
    return out.set(
      t.ax + abx * v + acx * w,
      t.ay + aby * v + acy * w,
      t.az + abz * v + acz * w
    );
  }

  /**
   * Generates a crisp top-down tactical radar PNG data URL directly from the real Shanghai map geometry.
   */
  public bakeRadarTexture(): { url: string; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } } {
    const bounds = { minX: -46, maxX: 46, minZ: -58, maxZ: 76 };
    const w = 256;
    const h = Math.round(w * ((bounds.maxZ - bounds.minZ) / (bounds.maxX - bounds.minX)));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#0c1116';
    ctx.fillRect(0, 0, w, h);

    // Subtle tactical grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const toPx = (x: number) => ((x - bounds.minX) / (bounds.maxX - bounds.minX)) * w;
    const toPy = (z: number) => ((z - bounds.minZ) / (bounds.maxZ - bounds.minZ)) * h;

    // Pass 1: Walkable floor triangles
    ctx.fillStyle = '#2d3741';
    for (const t of this.triangles) {
      if (Math.abs(t.ny) < 0.7) continue;
      if (t.minY < 1.2 || t.maxY > 4.6) continue;
      ctx.beginPath();
      ctx.moveTo(toPx(t.ax), toPy(t.az));
      ctx.lineTo(toPx(t.bx), toPy(t.bz));
      ctx.lineTo(toPx(t.cx), toPy(t.cz));
      ctx.closePath();
      ctx.fill();
    }

    // Pass 2: Elevated buildings/containers (walls & roofs)
    ctx.fillStyle = '#4e5d6b';
    for (const t of this.triangles) {
      if (Math.abs(t.ny) < 0.7) continue;
      if (t.minY < 4.7 || t.maxY > 18) continue;
      ctx.beginPath();
      ctx.moveTo(toPx(t.ax), toPy(t.az));
      ctx.lineTo(toPx(t.bx), toPy(t.bz));
      ctx.lineTo(toPx(t.cx), toPy(t.cz));
      ctx.closePath();
      ctx.fill();
    }

    // Pass 3: Crisp walls / container edges
    ctx.strokeStyle = 'rgba(218, 224, 230, 0.35)';
    ctx.lineWidth = 0.85;
    for (const t of this.triangles) {
      if (Math.abs(t.ny) > 0.35) continue;
      if (t.maxY < 2.8 || t.minY > 7.5) continue;
      const sx = toPx(t.ax), sy = toPy(t.az);
      const ex = toPx(t.bx), ey = toPy(t.bz);
      if (Math.hypot(ex - sx, ey - sy) > 40) continue;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }

    return { url: canvas.toDataURL('image/png'), bounds };
  }
}
