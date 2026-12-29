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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101820);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(3, 2.6, 4.5);
  camera.lookAt(0, 0.5, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(4, 8, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: 0x3a4a3a, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xcc3333, roughness: 0.4, metalness: 0.1 }));
  box.position.y = 0.5;
  box.castShadow = true;
  scene.add(box);

  const gl = renderer.getContext();
  const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  let gpu = 'unknown';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch (e) { /* ignore */ }

  let frames = 0;
  const t0 = performance.now();
  for (let i = 0; i < 30; i++) {
    box.rotation.y += 0.05;
    renderer.render(scene, camera);
    frames++;
  }
  const frameMs = (performance.now() - t0) / frames;
  const info = {
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
  };

  return {
    ok: isWebGL2 && frames === 30 && info.triangles > 0 && info.calls > 0 && typeof GLTFLoader === 'function' && typeof MeshoptDecoder === 'object',
    three: 'r' + THREE.REVISION,
    isWebGL2,
    gpu,
    frames,
    frameMs: +frameMs.toFixed(2),
    info,
    imports: { GLTFLoader: typeof GLTFLoader, MeshoptDecoder: typeof MeshoptDecoder, MeshoptDecoderReady: typeof MeshoptDecoder.ready },
  };
}
