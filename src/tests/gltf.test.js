import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export async function run() {
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 640;
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(1);
  renderer.setSize(640, 640, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x12161c);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(2.2, 1.6, 3.2);
  camera.lookAt(0, 0.9, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(3, 6, 4);
  scene.add(sun);

  const url = new URL('models/character.glb', document.baseURI).href;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const t0 = performance.now();
  const gltf = await loader.loadAsync(url);
  const loadMs = performance.now() - t0;

  scene.add(gltf.scene);

  let skinned = 0, meshes = 0, triangles = 0, bones = 0;
  const box = new THREE.Box3().setFromObject(gltf.scene);
  gltf.scene.traverse((o) => {
    if (o.isSkinnedMesh) skinned++;
    if (o.isBone) bones++;
    if (o.isMesh) {
      meshes++;
      const g = o.geometry;
      const n = g.index ? g.index.count : g.attributes.position.count;
      triangles += Math.floor(n / 3);
    }
  });

  const animations = gltf.animations.map((a) => `${a.name} (${a.duration.toFixed(2)}s)`);
  const mixer = new THREE.AnimationMixer(gltf.scene);
  let boneMoved = false;
  if (gltf.animations.length) {
    const action = mixer.clipAction(gltf.animations[0]);
    action.play();
    let bone = null;
    gltf.scene.traverse((o) => { if (!bone && o.isBone) bone = o; });
    const before = bone ? bone.quaternion.toArray() : null;
    mixer.update(0.4);
    gltf.scene.updateMatrixWorld(true);
    const after = bone ? bone.quaternion.toArray() : null;
    boneMoved = !!(before && after && before.some((v, i) => Math.abs(v - after[i]) > 1e-4));
  }

  renderer.render(scene, camera);

  return {
    ok: skinned > 0 && gltf.animations.length > 0 && boneMoved,
    loadMs: +loadMs.toFixed(1),
    skinnedMeshes: skinned,
    meshes,
    bones,
    triangles,
    animations,
    boneMoved,
    height: +(box.max.y - box.min.y).toFixed(2),
    calls: renderer.info.render.calls,
  };
}
