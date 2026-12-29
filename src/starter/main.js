import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const state = { ready: false, glbLoaded: false, errors: [] };
window.__starter = state;

const hud = document.getElementById('hud');
const errBox = document.getElementById('err');
function reportError(msg) {
  state.errors.push(String(msg));
  errBox.style.display = 'block';
  errBox.textContent = state.errors.slice(-4).join('\n');
}

window.addEventListener('error', (e) => reportError(e.message));
window.addEventListener('unhandledrejection', (e) => reportError((e.reason && e.reason.message) || e.reason));

// ---------- renderer / scene ----------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1117);
scene.fog = new THREE.Fog(0x0d1117, 26, 70);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 4.2, 7.5);

scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x1a211c, 1.0));
const sun = new THREE.DirectionalLight(0xfff2dc, 2.8);
sun.position.set(14, 22, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -14;
sun.shadow.camera.right = 14;
sun.shadow.camera.top = 14;
sun.shadow.camera.bottom = -14;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 60;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
scene.add(sun);
scene.add(sun.target);

// ---------- ground (checker texture so motion reads clearly) ----------
function makeChecker() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#4b5a4d'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#3f4d42'; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(80, 80);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(160, 160),
  new THREE.MeshStandardMaterial({ map: makeChecker(), roughness: 0.95, metalness: 0.0 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ---------- physics ----------
await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
world.createCollider(RAPIER.ColliderDesc.cuboid(80, 0.5, 80).setTranslation(0, -0.5, 0));

// obstacles: fixed boxes (visual + collider from the same list)
const boxes = [
  { x: 4, z: -4, w: 1.2, h: 1.2, d: 1.2, color: 0x9a4a3a },
  { x: -5, z: -2, w: 2.0, h: 0.8, d: 2.0, color: 0x3d5a80 },
  { x: 0, z: -8, w: 6.0, h: 0.6, d: 0.8, color: 0x6b6f5a },
  { x: -3, z: 5, w: 1.0, h: 2.0, d: 1.0, color: 0x7a6a45 },
  { x: 6, z: 3, w: 1.4, h: 0.9, d: 1.4, color: 0x4f6b52 },
];
const boxMatCache = new Map();
for (const b of boxes) {
  const mat = boxMatCache.get(b.color) || new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.75 });
  boxMatCache.set(b.color, mat);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
  mesh.position.set(b.x, b.h / 2, b.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  world.createCollider(RAPIER.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2).setTranslation(b.x, b.h / 2, b.z));
}

// ---------- character capsule + Rapier character controller ----------
const CAPSULE_RADIUS = 0.35;
const CAPSULE_HALF_HEIGHT = 0.5; // total height = 2 * (0.5 + 0.35) = 1.7 m
const CHARACTER_HEIGHT = 2 * (CAPSULE_HALF_HEIGHT + CAPSULE_RADIUS);

const charBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1.1, 0));
const charCollider = world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, CAPSULE_RADIUS), charBody);
const charController = world.createCharacterController(0.02);
charController.enableAutostep(0.45, 0.2, true);
charController.enableSnapToGround(0.4);
charController.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
charController.setMinSlopeSlideAngle((35 * Math.PI) / 180);
charController.setApplyImpulsesToDynamicBodies(true);

// visual fallback capsule (hidden once the GLB character loads)
const placeholder = new THREE.Mesh(
  new THREE.CapsuleGeometry(CAPSULE_RADIUS, CAPSULE_HALF_HEIGHT * 2, 8, 16),
  new THREE.MeshStandardMaterial({ color: 0x8899aa, roughness: 0.5 })
);
placeholder.castShadow = true;
scene.add(placeholder);

// ---------- rigged GLB character ----------
const playerRoot = new THREE.Group();
scene.add(playerRoot);
let mixer = null;
let actions = { idle: null, walk: null, run: null };
let currentAction = null;
let modelReady = false;

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
try {
  const gltf = await loader.loadAsync(new URL('models/character.glb', document.baseURI).href);
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
  });
  // normalise height to the capsule
  const box = new THREE.Box3().setFromObject(model);
  const h = box.max.y - box.min.y;
  const scale = h > 0 ? CHARACTER_HEIGHT / h : 1;
  model.scale.setScalar(scale);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  playerRoot.add(model);

  mixer = new THREE.AnimationMixer(model);
  const find = (re) => gltf.animations.find((a) => re.test(a.name));
  const clips = {
    idle: find(/idle/i) || gltf.animations[0],
    walk: find(/walk/i) || gltf.animations[1] || gltf.animations[0],
    run: find(/run/i) || find(/sprint/i) || gltf.animations[2] || gltf.animations[0],
  };
  for (const key of ['idle', 'walk', 'run']) {
    if (clips[key]) {
      actions[key] = mixer.clipAction(clips[key]);
      actions[key].enabled = true;
    }
  }
  if (actions.idle) { actions.idle.play(); currentAction = actions.idle; }
  modelReady = true;
  state.glbLoaded = true;
  state.animations = gltf.animations.map((a) => a.name);
  placeholder.visible = false;
} catch (e) {
  reportError('character.glb failed: ' + ((e && e.message) || e));
}

function setAction(name) {
  const next = actions[name];
  if (!next || next === currentAction) return;
  next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(0.18).play();
  if (currentAction) currentAction.fadeOut(0.18);
  currentAction = next;
}

// ---------- input ----------
const keys = new Set();
window.addEventListener('keydown', (e) => { keys.add(e.code); });
window.addEventListener('keyup', (e) => { keys.delete(e.code); });
window.addEventListener('blur', () => keys.clear());

const stick = document.getElementById('stick');
const knob = document.getElementById('knob');
const stickVec = { x: 0, y: 0 };
let stickPointer = null;
function setStickFromEvent(e) {
  const r = stick.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  let dx = (e.clientX - cx) / (r.width / 2);
  let dy = (e.clientY - cy) / (r.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  stickVec.x = dx; stickVec.y = dy;
  knob.style.transform = `translate(${dx * 33}px, ${dy * 33}px)`;
}
stick.addEventListener('pointerdown', (e) => { stickPointer = e.pointerId; stick.setPointerCapture(e.pointerId); setStickFromEvent(e); e.preventDefault(); });
stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickPointer) setStickFromEvent(e); });
const endStick = (e) => {
  if (e.pointerId !== stickPointer) return;
  stickPointer = null; stickVec.x = 0; stickVec.y = 0; knob.style.transform = 'translate(0, 0)';
};
stick.addEventListener('pointerup', endStick);
stick.addEventListener('pointercancel', endStick);

function inputVector() {
  let x = 0, y = 0; // y: forward = +1
  if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  x += stickVec.x;
  y += -stickVec.y; // stick up = forward
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y, len: Math.min(len, 1) };
}

// ---------- loop ----------
const WALK_SPEED = 2.6;
const RUN_SPEED = 5.2;
let vy = 0;
let facing = 0; // yaw
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();
let fpsAcc = 0, fpsFrames = 0, fps = 0, hudT = 0;
const tmpDir = new THREE.Vector3();

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);

  const inp = inputVector();
  const running = keys.has('ShiftLeft') || keys.has('ShiftRight') || inp.len > 0.92;
  const speed = inp.len > 0.05 ? (running ? RUN_SPEED : WALK_SPEED) * inp.len : 0;

  // world-space direction: camera looks down -z from +z, so forward = -z
  tmpDir.set(inp.x, 0, -inp.y);
  if (tmpDir.lengthSq() > 1e-6) tmpDir.normalize();

  vy = Math.max(vy - 9.81 * dt, -30);
  const desired = { x: tmpDir.x * speed * dt, y: vy * dt, z: tmpDir.z * speed * dt };
  charController.computeColliderMovement(charCollider, desired);
  const mv = charController.computedMovement();
  const pos = charBody.translation();
  const next = { x: pos.x + mv.x, y: pos.y + mv.y, z: pos.z + mv.z };
  charBody.setNextKinematicTranslation(next);
  const grounded = charController.computedGrounded();
  if (grounded && vy < 0) vy = 0;

  world.step();

  const p = charBody.translation();
  const feetY = p.y - CAPSULE_HALF_HEIGHT - CAPSULE_RADIUS;
  playerRoot.position.set(p.x, feetY, p.z);
  placeholder.position.set(p.x, p.y, p.z);

  if (speed > 0.05) {
    facing = Math.atan2(tmpDir.x, tmpDir.z);
  }
  // shortest-arc yaw smoothing
  let diff = facing - playerRoot.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  playerRoot.rotation.y += diff * Math.min(1, dt * 12);

  if (speed > RUN_SPEED * 0.72) setAction('run');
  else if (speed > 0.05) setAction('walk');
  else setAction('idle');
  if (mixer) mixer.update(dt);
  const actionName = currentAction && currentAction.getClip() ? currentAction.getClip().name : null;

  // camera follows behind (+z side fixed)
  camTarget.set(p.x, p.y + 1.4, p.z);
  camera.position.lerp(new THREE.Vector3(p.x, p.y + 3.4, p.z + 6.8), Math.min(1, dt * 4));
  camera.lookAt(camTarget);
  sun.target.position.set(p.x, 0, p.z);
  sun.position.set(p.x + 14, 22, p.z + 10);

  renderer.render(scene, camera);

  // hud + state
  fpsAcc += dt; fpsFrames++;
  if (fpsAcc >= 0.5) { fps = fpsFrames / fpsAcc; fpsAcc = 0; fpsFrames = 0; }
  hudT += dt;
  if (hudT > 0.25) {
    hudT = 0;
    hud.textContent = `fps ${fps.toFixed(0)}  calls ${renderer.info.render.calls}  tris ${renderer.info.render.triangles}\npos ${p.x.toFixed(1)}, ${p.z.toFixed(1)}  speed ${speed.toFixed(1)}  anim ${actionName || '-'}`;
  }
  state.position = { x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3) };
  state.speed = +speed.toFixed(2);
  state.anim = actionName;
  state.grounded = grounded;
  state.calls = renderer.info.render.calls;
  state.triangles = renderer.info.render.triangles;
  state.fps = +fps.toFixed(1);
  state.characterReady = modelReady;

  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

state.ready = true;
requestAnimationFrame(frame);
