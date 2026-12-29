// Runs every isolated package test (one fresh page per test) + the starter arena in headless Chrome.
// Writes tests_report.json and tests_shots/*.jpg into the repo root.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.RND_ROOT || process.cwd();
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123/';
const SHOTS = path.join(ROOT, 'tests_shots');
const REPORT = path.join(ROOT, 'tests_report.json');
const TESTS = ['three', 'postprocessing', 'rapier', 'recast', 'gltf', 'meshopt', 'bvh'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}

const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});

const report = { when: new Date().toISOString(), browser: await browser.version(), gpu: null, tests: {}, ok: true };
fs.mkdirSync(SHOTS, { recursive: true });

// GPU string
try {
  const p = await browser.newPage();
  await p.goto('about:blank');
  report.gpu = await p.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return 'no-webgl';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  await p.close();
} catch (e) { report.gpu = 'unknown: ' + e.message; }

async function openPage(url, vw, vh) {
  const page = await browser.newPage();
  await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  return { page, errors };
}

for (const name of TESTS) {
  const entry = { ok: false };
  try {
    const { page, errors } = await openPage(`${BASE}tests.html?test=${name}`, 700, 760);
    await page.waitForFunction('window.__rnd && window.__rnd.done === true', { timeout: 120000 });
    const r = await page.evaluate(() => ({ ...window.__rnd }));
    const shot = path.join(SHOTS, `${name}.jpg`);
    await page.screenshot({ path: shot, type: 'jpeg', quality: 85 });
    Object.assign(entry, { ok: !!r.ok, ms: r.ms, result: r.result || null, errors: [...(r.errors || []), ...errors] });
    if (!r.ok) report.ok = false;
    await page.close();
  } catch (e) {
    entry.errors = [String((e && e.stack) || e)];
    report.ok = false;
  }
  report.tests[name] = entry;
  console.log(`TEST ${name}: ${entry.ok ? 'PASS' : 'FAIL'} ${JSON.stringify(entry.result || entry.errors).slice(0, 400)}`);
}

// ---- starter arena ----
try {
  const { page, errors } = await openPage(`${BASE}index.html`, 844, 390);
  await page.waitForFunction('window.__starter && window.__starter.ready === true', { timeout: 120000 });
  await page.waitForFunction('window.__starter.characterReady === true || window.__starter.errors.length > 0', { timeout: 120000 });
  await sleep(1200);
  const before = await page.evaluate(() => ({ ...window.__starter, position: { ...window.__starter.position } }));
  await page.keyboard.down('KeyW');
  await sleep(1200);
  const during = await page.evaluate(() => ({ ...window.__starter, position: { ...window.__starter.position } }));
  await page.screenshot({ path: path.join(SHOTS, 'starter_walk.jpg'), type: 'jpeg', quality: 88 });
  await page.keyboard.up('KeyW');
  await sleep(600);
  const after = await page.evaluate(() => ({ ...window.__starter, position: { ...window.__starter.position } }));
  const moved = Math.hypot(during.position.x - before.position.x, during.position.z - before.position.z);
  const starter = {
    ok: before.glbLoaded && moved > 0.4 && during.speed > 0.5 && !!during.anim && errors.length === 0,
    before: { position: before.position, anim: before.anim, calls: before.calls, triangles: before.triangles },
    during: { position: during.position, speed: during.speed, anim: during.anim, calls: during.calls, triangles: during.triangles, fps: during.fps },
    after: { position: after.position, anim: after.anim },
    moved: +moved.toFixed(2),
    animations: before.animations || [],
    errors: [...(before.errors || []), ...errors],
  };
  report.starter = starter;
  if (!starter.ok) report.ok = false;
  console.log('STARTER:', starter.ok ? 'PASS' : 'FAIL', JSON.stringify(starter).slice(0, 600));
  await page.close();
} catch (e) {
  report.starter = { ok: false, errors: [String((e && e.stack) || e)] };
  report.ok = false;
  console.log('STARTER FAIL', e.message);
}

fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
await browser.close();
console.log('REPORT ok=' + report.ok);
