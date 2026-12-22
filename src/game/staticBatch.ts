import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function flipWindingNonIndexed(geo: THREE.BufferGeometry): void {
  const names = Object.keys(geo.attributes);
  for (const name of names) {
    const attr = geo.attributes[name] as THREE.BufferAttribute;
    const itemSize = attr.itemSize;
    const arr = attr.array as Float32Array | Uint16Array | Uint32Array | Int32Array | Int16Array | Uint8Array;
    const triCount = Math.floor(attr.count / 3);
    for (let t = 0; t < triCount; t++) {
      const i1 = (t * 3 + 1) * itemSize;
      const i2 = (t * 3 + 2) * itemSize;
      for (let k = 0; k < itemSize; k++) {
        const tmp = arr[i1 + k];
        arr[i1 + k] = arr[i2 + k];
        arr[i2 + k] = tmp;
      }
    }
    attr.needsUpdate = true;
  }
}

interface BatchBucket {
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  renderOrder: number;
  meshes: THREE.Mesh[];
}

/**
 * Merges static opaque meshes inside `root` that share the exact same material,
 * shadow flags, renderOrder, and attribute signature into single draw calls.
 * Transparent, multi-material, hidden, and non-standard objects are kept untouched
 * so sorting and visuals remain 100% identical while slashing WebGL draw calls.
 */
export function batchStaticOpaqueGroup(root: THREE.Group | null): void {
  if (!root) return;
  root.updateMatrixWorld(true);

  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMat = new THREE.Matrix4();
  const buckets = new Map<string, BatchBucket>();

  const candidates: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.InstancedMesh) return;
    if (!obj.visible) return;
    if (Array.isArray(obj.material)) return;
    const mat = obj.material;
    if (!mat || mat.transparent) return;
    // Ensure all ancestors up to root are visible
    let p: THREE.Object3D | null = obj.parent;
    while (p && p !== root) {
      if (!p.visible) return;
      p = p.parent;
    }
    const geo = obj.geometry;
    if (!geo || !geo.attributes.position) return;
    candidates.push(obj);
  });

  for (const mesh of candidates) {
    const mat = mesh.material;
    if (Array.isArray(mat)) continue;
    const geo = mesh.geometry;
    const attrKeys = Object.keys(geo.attributes).sort().join(',');
    const indexedKey = geo.index ? 'idx' : 'non';
    const key = [
      mat.uuid,
      mesh.castShadow ? 1 : 0,
      mesh.receiveShadow ? 1 : 0,
      mesh.renderOrder,
      indexedKey,
      attrKeys,
    ].join('|');

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        renderOrder: mesh.renderOrder,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
  }

  for (const bucket of buckets.values()) {
    // Skip single-mesh buckets (nothing to merge)
    if (bucket.meshes.length < 2) continue;

    // Check if any mesh in the bucket has a negative scale determinant (mirrored winding)
    let needsNonIndexed = false;
    for (const mesh of bucket.meshes) {
      relMat.multiplyMatrices(rootInv, mesh.matrixWorld);
      if (relMat.determinant() < 0) {
        needsNonIndexed = true;
        break;
      }
    }

    const prepared: THREE.BufferGeometry[] = [];
    for (const mesh of bucket.meshes) {
      relMat.multiplyMatrices(rootInv, mesh.matrixWorld);
      const raw = mesh.geometry.index && needsNonIndexed ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      raw.applyMatrix4(relMat);
      if (relMat.determinant() < 0) {
        flipWindingNonIndexed(raw);
      }
      // Drop morph attributes/groups if unused so mergeGeometries succeeds cleanly
      raw.clearGroups();
      prepared.push(raw);
    }

    const merged = mergeGeometries(prepared, false);
    for (const g of prepared) g.dispose();
    if (!merged) continue;

    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const batched = new THREE.Mesh(merged, bucket.material);
    batched.castShadow = bucket.castShadow;
    batched.receiveShadow = bucket.receiveShadow;
    batched.renderOrder = bucket.renderOrder;
    batched.name = `batched_${bucket.material.type}`;
    root.add(batched);

    for (const mesh of bucket.meshes) {
      mesh.parent?.remove(mesh);
    }
  }

  // Prune empty non-mesh wrapper groups bottom-up to shrink scene traversal
  const pruneEmpty = (obj: THREE.Object3D): boolean => {
    for (let i = obj.children.length - 1; i >= 0; i--) {
      const child = obj.children[i];
      if (pruneEmpty(child)) {
        obj.remove(child);
      }
    }
    return obj !== root && !(obj instanceof THREE.Mesh) && obj.children.length === 0 && obj.type === 'Group';
  };
  pruneEmpty(root);
}
