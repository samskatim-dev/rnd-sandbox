import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect } from 'postprocessing';

export async function run() {
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 640;
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(1);
  renderer.setSize(640, 640, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0d12);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(3, 2.4, 4.5);
  camera.lookAt(0, 0.5, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(4, 8, 3);
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: 0x2a3230, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const emissive = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 24), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffaa33, emissiveIntensity: 6 }));
  emissive.position.set(0, 0.7, 0);
  scene.add(emissive);

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: 0x4488ff, roughness: 0.35, metalness: 0.4 }));
  box.position.set(1.4, 0.45, -0.6);
  scene.add(box);

  renderer.info.reset();
  renderer.render(scene, camera);
  const direct = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };

  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, new BloomEffect({ mipmapBlur: true, intensity: 1.4, luminanceThreshold: 0.55 }), new SMAAEffect()));

  renderer.info.reset();
  const t0 = performance.now();
  for (let i = 0; i < 10; i++) {
    box.rotation.y += 0.08;
    composer.render(0.016);
  }
  const frameMs = (performance.now() - t0) / 10;
  const withFx = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  const size = renderer.getSize(new THREE.Vector2());

  return {
    ok: withFx.calls > 0 && withFx.triangles > 0 && withFx.calls <= Math.max(direct.calls * 2, 4) && size.x === 640,
    direct,
    withFx,
    callsRatio: +(withFx.calls / Math.max(direct.calls, 1)).toFixed(2),
    frameMs: +frameMs.toFixed(2),
  };
}
