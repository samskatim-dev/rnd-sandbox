# CREDITS — rnd-sandbox

## 3D asset used in tests + starter arena (not committed to the repo; fetched by CI)

| File | Model | Author / source | License | Modifications |
|---|---|---|---|---|
| `public/models/character.glb` (downloaded from `samskatim-dev/harat-syria` `demo/assets/soldier_desert.glb`) | Desert Soldier — skinned character, 17 bones, Idle/Walk/Run | vinish.dev — https://vinish.dev/free-3d-models/soldiers (file: https://vinish-models.pages.dev/soldiers/desert-soldier.glb) | **CC BY 4.0** — https://creativecommons.org/licenses/by/4.0/ | textures resized to 512 + WebP, geometry/animation compressed with Meshopt (skeleton and animations kept) |

**CC BY 4.0 attribution (required):**
"Desert Soldier" by vinish.dev (https://vinish.dev/free-3d-models/), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modified: textures resized to 512×512 and re-encoded as WebP; geometry and animation compressed with Meshopt.

## Libraries (npm, pinned in package.json)

three 0.187.0 — MIT · @dimforge/rapier3d-compat 0.21.0 — Apache-2.0 · postprocessing 6.39.6 — Zlib ·
@recast-navigation/core 0.44.0 — MIT · @recast-navigation/generators 0.44.0 — MIT · @recast-navigation/three 0.44.0 — MIT ·
three-mesh-bvh 0.10.1 — MIT · meshoptimizer 1.3.0 — MIT · Vite 8.4.6 — MIT
