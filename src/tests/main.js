const log = document.getElementById('log');
const params = new URLSearchParams(location.search);
const name = params.get('test') || 'three';

window.__rnd = { test: name, done: false, ok: false, errors: [] };

window.addEventListener('error', (e) => window.__rnd.errors.push('error: ' + e.message));
window.addEventListener('unhandledrejection', (e) => {
  window.__rnd.errors.push('rejection: ' + ((e.reason && e.reason.message) || e.reason));
});

const loaders = {
  three: () => import('./three.test.js'),
  postprocessing: () => import('./postprocessing.test.js'),
  rapier: () => import('./rapier.test.js'),
  recast: () => import('./recast.test.js'),
  gltf: () => import('./gltf.test.js'),
  meshopt: () => import('./meshopt.test.js'),
  bvh: () => import('./bvh.test.js'),
};

const t0 = performance.now();
try {
  const loader = loaders[name];
  if (!loader) throw new Error('unknown test: ' + name);
  const mod = await loader();
  const result = await mod.run();
  window.__rnd.result = result;
  window.__rnd.ok = result && result.ok !== false;
} catch (e) {
  window.__rnd.errors.push(String((e && e.stack) || e));
  window.__rnd.ok = false;
}
window.__rnd.ms = Math.round(performance.now() - t0);
window.__rnd.done = true;
window.__rnd.ready = true;
log.textContent = name + ' :: ' + (window.__rnd.ok ? 'PASS' : 'FAIL') + ' (' + window.__rnd.ms + 'ms)\n' + JSON.stringify(window.__rnd.result || null, null, 2) + (window.__rnd.errors.length ? '\nERRORS:\n' + window.__rnd.errors.join('\n') : '');
