import * as THREE from 'three';
import { init, NavMeshQuery } from '@recast-navigation/core';
import { generateSoloNavMesh, mergePositionsAndIndices } from '@recast-navigation/generators';

export async function run() {
  const t0 = performance.now();
  await init();
  const initMs = performance.now() - t0;

  const floor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.5, 20));
  floor.position.y = -0.25;
  const wall1 = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 8));
  wall1.position.set(0, 1, -2);
  const wall2 = new THREE.Mesh(new THREE.BoxGeometry(6, 2, 1));
  wall2.position.set(4, 1, 3);
  const meshes = [floor, wall1, wall2];
  for (const m of meshes) m.updateMatrixWorld(true);

  const sources = meshes.map((m) => ({
    positions: m.geometry.attributes.position.array,
    indices: m.geometry.index.array,
  }));

  const bake0 = performance.now();
  const [positions, indices] = mergePositionsAndIndices(sources);
  const gen = generateSoloNavMesh(positions, indices, {
    cs: 0.2, ch: 0.2, walkableSlopeAngle: 45, walkableHeight: 2, walkableClimb: 0.5, walkableRadius: 0.5,
    maxEdgeLen: 12, maxSimplificationError: 1.3, minRegionArea: 8, mergeRegionArea: 20,
    maxVertsPerPoly: 6, detailSampleDist: 6, detailSampleMaxError: 1,
  });
  const bakeMs = performance.now() - bake0;

  if (!gen.success || !gen.navMesh) {
    return { ok: false, initMs: +initMs.toFixed(1), bakeMs: +bakeMs.toFixed(1), error: gen.error || 'navmesh generation failed' };
  }

  const query = new NavMeshQuery(gen.navMesh);
  const q0 = performance.now();
  const res = query.computePath({ x: -8, y: 0.1, z: -8 }, { x: 8, y: 0.1, z: 8 });
  const queryMs = performance.now() - q0;
  let pathLength = 0;
  for (let i = 1; i < res.path.length; i++) {
    const a = res.path[i - 1];
    const b = res.path[i];
    pathLength += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }

  return {
    ok: res.success && res.path.length >= 2 && pathLength > 10,
    initMs: +initMs.toFixed(1),
    bakeMs: +bakeMs.toFixed(1),
    queryMs: +queryMs.toFixed(2),
    inputTriangles: indices.length / 3,
    pathSuccess: res.success,
    pathPoints: res.path.length,
    pathLength: +pathLength.toFixed(2),
  };
}
