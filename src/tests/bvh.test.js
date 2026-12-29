import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';

THREE.Mesh.prototype.raycast = acceleratedRaycast;

export async function run() {
  const geometry = new THREE.TorusKnotGeometry(1, 0.35, 280, 32);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster();
  const tris = geometry.index.count / 3;

  // aimed rays: from (0,0,3) toward random points inside the knot's bounding ball
  const rays = [];
  let seed = 12345;
  const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const origin = new THREE.Vector3(0, 0, 3);
  for (let i = 0; i < 600; i++) {
    const target = new THREE.Vector3((rand() - 0.5) * 1.6, (rand() - 0.5) * 1.6, (rand() - 0.5) * 1.6);
    rays.push(target.sub(origin).normalize());
  }

  let hits = 0;
  const t0 = performance.now();
  for (const r of rays) {
    raycaster.set(origin, r);
    raycaster.firstHitOnly = false;
    if (raycaster.intersectObject(mesh, false).length) hits++;
  }
  const plainMs = performance.now() - t0;

  const bvh0 = performance.now();
  geometry.boundsTree = new MeshBVH(geometry);
  const bvhBuildMs = performance.now() - bvh0;

  let hitsBvh = 0;
  const t1 = performance.now();
  for (const r of rays) {
    raycaster.set(origin, r);
    raycaster.firstHitOnly = true;
    if (raycaster.intersectObject(mesh, false).length) hitsBvh++;
  }
  const bvhMs = performance.now() - t1;

  return {
    ok: hits > 50 && hits === hitsBvh && bvhMs <= plainMs,
    triangles: Math.floor(tris),
    rays: rays.length,
    hits,
    hitsBvh,
    plainMs: +plainMs.toFixed(1),
    bvhMs: +bvhMs.toFixed(1),
    bvhBuildMs: +bvhBuildMs.toFixed(1),
    speedup: +(plainMs / Math.max(bvhMs, 0.01)).toFixed(2),
  };
}
