# rnd-sandbox — مختبر حزمة الـ3D الجديدة + المشروع الأولي (Starter)

ريبو تجريبي مستقل (لا علاقة له بـ jokerna). الغرض: إثبات أن حزمة التقنيات المختارة تشتغل **فعلياً** في متصفح حقيقي (Chrome headless + SwiftShader على GitHub Actions)، ثم تقديم هيكل مشروع ثلاثي الأبعاد جاهز للبناء عليه ومنشور على GitHub Pages.

- **الصفحة الرئيسية (ساحة الاختبار — Starter):** https://samskatim-dev.github.io/rnd-sandbox/
- **لوحة اختبارات الحزم:** https://samskatim-dev.github.io/rnd-sandbox/tests.html
- **آخر تقرير:** `tests_report.json` (يُحدَّث تلقائياً مع لقطات في `tests_shots/`)

## 0) نتيجة أول تشغيل كامل (2026-12-29 18:43Z — Chrome 159، SwiftShader بلا GPU)

| الاختبار | النتيجة | الأرقام |
|---|---|---|
| three r187 | PASS | WebGL2 ✓، 30 إطار، ~1.4ms/إطار، 3 draw calls/26 مثلث (مشهد تجريبي) |
| postprocessing 6.39.6 | PASS | مباشر 3 calls/إطار → Bloom(mipmapBlur) 20 calls/إطار (+17) → Bloom+SMAA 22 (+2)؛ ~15–20ms/إطار على SwiftShader |
| rapier3d-compat 0.21.0 | PASS | init 59ms، step 0.24ms؛ كرة سقطت واستقرت y=0.50؛ KinematicCharacterController بكبسولة استقرت y=0.82 وgrounded=true |
| recast-navigation 0.44.0 | PASS | init 40.5ms، bake 19ms (36 مثلث دخل)، استعلام 2ms، مسار 4 نقاط بطول 23.62م |
| gltf + mixer | PASS | تحميل GLB مضغوط Meshopt في 66.7ms: 13 SkinnedMesh، 17 عظمة، 15,992 مثلث، أنيميشن Idle/Walk/Run، العظام تتحرك ✓ |
| meshopt 1.3.0 | PASS | simplify: 36,288 ← 7,257 مؤشر (نسبة 0.20) بخطأ 0.00189 في 13ms؛ encoder/decoder roundtrip ✓ |
| three-mesh-bvh 0.10.1 | PASS | 600 شعاع: 419ms بدون BVH ← 5.3ms معه (≈79× أسرع)، بناء الـBVH 15ms |
| Starter (844×390) | PASS | الشخصية GLB تحمّل؛ W شغّل Run وقطع 4.1م/1.2ث ثم رجعت Idle؛ 35–37 draw call، ~32k مثلث، 20–27 fps على SwiftShader (قياس نسبي بلا GPU — ليس رقم هاتف) |

**الخلاصة: 7/7 اختبارات + الـStarter نجحت كلها.** (قبل التصحيح الأولي: 3 اختبارات فشلت بسبب شروط اختبار خاطئة عندنا لا بسبب المكتبات — صححناها؛ انظر سجل الـcommits.)

## 1) الحزمة المثبّتة (pinned)

| الحاجة | المكتبة | الإصدار |
|---|---|---|
| محرك العرض | three | 0.187.0 |
| فيزياء | @dimforge/rapier3d-compat | 0.21.0 |
| Post-processing | postprocessing (Bloom + SMAA) | 6.39.6 (peer: three < 0.188) |
| NavMesh | @recast-navigation/core + /generators + /three | 0.44.0 |
| glTF + أنيميشن | GLTFLoader + AnimationMixer + MeshoptDecoder (من three/addons) | r187 |
| تحسين/ضغط المجسمات | meshoptimizer | 1.3.0 |
| تصويب BVH | three-mesh-bvh | 0.10.1 |
| Bundler | vite | 8.4.6 |

`three` مثبّت بدقة على 0.187.0 وليس 0.188.0 لأن `postprocessing@6.39.6` يشترط `three >= 0.168.0 < 0.188.0`.

## 2) الاختبارات المعزولة (`tests.html?test=<name>`)

كل اختبار يُفتح في صفحة مستقلة (WebGL context جديد) داخل Chrome headless. `tools/run_tests.mjs` يجمع النتيجة + لقطة شاشة لكل اختبار ويكتب `tests_report.json`.

| الاختبار | ماذا يثبت |
|---|---|
| `three` | WebGL2 renderer، ظلال PCF، 30 إطار، `renderer.info` (draw calls + مثلثات)، استيراد GLTFLoader و MeshoptDecoder |
| `postprocessing` | EffectComposer + RenderPass + Bloom + SMAA، مقارنة draw calls قبل/بعد لكل إطار، زمن الإطار |
| `rapier` | `RAPIER.init()` (wasm مضمّن، بلا ملف .wasm خارجي)، كرة تسقط وتستقر على أرض، ثم KinematicCharacterController بكبسولة |
| `recast` | `generateSoloNavMesh` من هندسة three، زمن الـbake، `NavMeshQuery.computePath` بين نقطتين |
| `gltf` | تحميل GLB مضغوط بـMeshopt + MeshoptDecoder، SkinnedMesh، AnimationMixer يحرّك العظام |
| `meshopt` | `MeshoptSimplifier.simplify` يقلّل المثلثات + encoder/decoder roundtrip + جاهزية مشفّر three |
| `bvh` | تسريع Raycaster عبر `MeshBVH` (600 شعاع قبل/بعد) |

## 3) الـStarter (`index.html`)

ساحة اختبار قابلة للتشغيل على الموبايل (أفقية 844×390):

- أرض مربّعة بنسيج checker (لقراءة الحركة) + 5 صناديق تصادم + أرض فيزيائية.
- **كبسولة** تتحرك بفيزياء Rapier عبر `KinematicCharacterController` (autostep + snap-to-ground + منحدرات).
- **شخصية GLB مسرّجة** (Desert Soldier — CC BY 4.0) مع AnimationMixer وتبديل idle/walk/run حسب السرعة (crossfade 0.18s).
- ظلال PCF (mapSize 2048، كاميرا ظل مقيّدة حول اللاعب)، ضباب، ACES tone mapping، DPR مقيّد بـ2.
- تحكم: WASD/الأسهم + عصا لمس تحت-يسار (bottom-left) للموبايل، Shift للجري.
- HUD يعرض fps / draw calls / مثلثات / الموقع / السرعة / الأنيميشن الحالي.
- `window.__starter` يعرض الحالة كاملة لاختبار الـCI (الحركة، الأنيميشن، الأرقام).

### البنية

```
index.html               ساحة الاختبار (Starter)
tests.html               لوحة اختبارات الحزم
src/starter/main.js      كل منطق الـStarter (three + Rapier + GLTFLoader)
src/tests/*.test.js      اختبار معزول لكل حزمة
src/tests/main.js        موجّه الاختبارات (?test=)
tools/run_tests.mjs      مشغّل Puppeteer (Chrome headless) → tests_report.json + tests_shots/
.github/workflows/ci.yml npm install → build → اختبارات → commit التقرير → نشر Pages
public/models/           character.glb (ينزّله الـCI، غير مرفوع للريبو)
```

### تشغيل محلي (على جهاز فيه إنترنت)

```bash
npm install
mkdir -p public/models && curl -fsSL https://raw.githubusercontent.com/samskatim-dev/harat-syria/main/demo/assets/soldier_desert.glb -o public/models/character.glb
npm run dev       # http://localhost:5173
npm run build     # dist/ جاهز للـPages (base: './')
```

### البدء بمشروع جديد من هذا الهيكل

1. Fork أو نسخ الملفات الأساسية: `package.json`, `vite.config.js`, `index.html`, `src/starter/`.
2. بدّل `public/models/character.glb` بشخصيتك (GLB + أنيميشن بأسماء تحتوي idle/walk/run).
3. أبقِ `base` في `vite.config.js` على `'./'` ليعمل على GitHub Pages بأي اسم ريبو.
4. انشر: Pages → Source = GitHub Actions، والـworkflow الموجود يبني وينشر تلقائياً.

## 4) ملاحظات وحدود

- أرقام FPS على CI (SwiftShader بلا GPU) هي **مقاييس نسبية** فقط، ليست تجربة هاتف.
- `public/models/character.glb` غير مرفوع (ينزّله الـCI من ريبو harat-syria). الرخصة والإسناد في `CREDITS.md`.
- `@recast-navigation` يستخدم wasm عبر `@recast-navigation/wasm` (مضمّن في الـbundle عن طريق Vite).
- تكلفة الـpost-processing الحقيقية: Bloom مضمّف + SMAA ≈ +19 draw call/إطار فوق المشهد؛ على الموبايل يلزم قياس على جهاز حقيقي قبل اعتماده افتراضياً.
