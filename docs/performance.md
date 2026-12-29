# Performance

## Hard rules
- Nothing compiles in play: every shader and pipeline is built before "click to walk" (`docs/loading.md`); `npm run walkcheck` prints 0 shaders, 0 pipelines.
- Never add or remove lights or toggle `light.visible` at runtime: the light set is in every shader (multi-second freeze). Animate `intensity`.
- Light sets (`world.js`): nature `lights([sun])`; every model the homestead set (sun + two local lights from its own fires, `docs/materials.md`).
- A material that builds vertices in `positionNode` also does `positionPrevious.assign(<built position>)`, else TRAA loses its history and the mesh shimmers.
- Attributes upload only when marked (`Engine.init`, three r186 internals: recheck on upgrade; `?reupload` = three's own): an attribute rewritten in play is `DynamicDrawUsage` and gets `needsUpdate` after each write.
- Many of one thing: `Instances` (`src/engine/instances.js`), not three's `InstancedMesh`, which builds its shaders anew for every mesh. World matrices update once a frame (`worldMatrices`, `src/engine/matrices.js`), not per pass: hidden branches and things that have not moved are skipped, so hide what is not in use (`visible`), and read a hidden thing's place with `getWorldPosition`, not `matrixWorld`.
- ≤16 sampled textures per shader stage (WebGPU); the ground splat shares maps.
- Cut-out (`alphaTest`) homestead meshes draw after opaque ones: `world.js` gives them `renderOrder` 1 when unset, so leave it unset.
- A part that moves or hides after load: `userData.dynamic` (else it is merged; the merge watchdog warns).
- Objects not dynamic at the end of the load keep their local matrix (`merge.js`, `?nofreeze` off); one whose position, quaternion, scale or parent changes thaws before that frame's matrices. Write transforms through those, not `matrix`.
- Look-at raycast: every 3rd frame, only targets within reach; meshes over 1500 triangles test a 16³ grid (`src/interact/raycast.js`).
- Pure-CPU load work over ~50 ms: a worker job or a bake tool (`docs/loading.md`).
- Interface: every surface, state and paint style is drawn in `src/ui/prewarm.js`; no own layer (`will-change`) inside a rounded clip; no always-on backdrop blur.

## Tiers (`src/engine/tier.js`)
| Tier | Pixel ratio (dynamic floor) | Sun shadows | Textures | Also |
|---|---|---|---|---|
| `high` | ≤2 (1) | 2048, 150 m | 4096 | GTAO pre-pass; never picked by Auto |
| `medium` | ≤1.25 (0.6) | 2048, 90 m, watched | 2048 | one scene pass (colour + velocity), grass 0.7, ground grid 400 |
| `low` | ≤1, starts at 80% (0.6) | 1024, 55 m, lazy | 1024 | a phone's world on a laptop: no lake mirror, `leanEnv`, no glare, FXAA, grass 0.45, ground grid 320 |
| `verylow` | ≤0.8 (0.5) | 512, 35 m, lazy | 512 | office computers: grass 0.3, half the flowers, models to pictures from 32 m, parts under 6 px not drawn, ground grid 240 |
| `mobile` | native, starts at 67% (67%) | 1024, 55 m, lazy | 512 | FXAA instead of TRAA, anisotropy ≤4, atlases 1024, ≤4 pipeline compiles in flight, `release`, grass 0.45, ground grid 320 |
| `mobile` + `LITE` | native × 0.85, starts at 67% of native (67%) | 512, 45 m | 256 | uncompressed atlases 512, ≤2 compiles, grass 0.3 |

- The levels are one even ramp: triangles in a frame about 0.8 M (`verylow`), 1.1 M (`low`, phone), 2.5 M (`medium`); a new cost takes its step from `PRESETS`, never from a tier's name.
- Auto (default): phone or tablet → `mobile`, + `LITE` at ≤3 GB or <4 cores. Else by the chip's name (`chipTier`: cards, Apple → `medium`; recent built-in → `low`; old built-in, software → `verylow`), moved one level where a 0.25 s test (`gputest.js`, once a chip, `localStorage` `alaas-fit`) is clearly off it; at most `low` without WebGPU, under 6 cores, 4 GB or `maxTextureDimension2D` 8192. Play corrects it for the next load (`pacing.js` `fits` → `fitNote`): 40 s on a slower beat at the resolution floor → a level down, never tried again; 2 min with two thirds of the frame spare → up, `medium` at most. F3 shows the chip, the test and the next load's level. A change needs a reload. Custom: a preset with the player's video options on top (`src/engine/video.js`, `docs/ui.md`).
- No tier renders under half the screen's own resolution (`MIN_RES`).
- WebGPU wherever the browser gives an adapter, phones too; WebGL2 only with `?webgl`, without an adapter, or after 2 GPU losses within 2 min in the tab; after 4 the game stops with a message instead of reloading.
- Read the tier from `engine.tier` or `TIER` (set before the world builds: `grassDensity`, `forest`, `ground`, `texMax`, `lite` …); `engine.opts.quality` is `high|medium|low` (mobile, verylow → `low`).
- Lazy shadows (phones, low, very low; high as a dynamic-quality knob before the slower beat): each of the sun's two maps re-renders on a 1.5 m move or 8° turn (≤8/s, the far one ≤6/s), when the sun or a near crow moved (0.4 s, 1 s), else every 2 s; on phones never both in one frame (`src/engine/sunmaps.js`) but after a jump; the warm-up forces both each round; `?nolazy` off.
- Periodic work never lands whole in one frame: the running clock's sky light is baked a piece a frame into a spare map, copied over when whole, not beside a shadow map (`Engine.bakeSkySoon`); on phones none shares a frame with a refill of the tree lists (`Engine.busy`); a new one calls `Engine.did(name)`, so `?remotelog` names it beside a slow frame.
- Ground cover and near birds are drawn only in the view cone (`groundcover.js`, `flock.js`): three does not cull instanced draws.
- Watched shadows (medium): the maps re-render on any move or turn of the view or when a caster's world matrix, vertices, visibility, `castShadow` or layers change, else every 2 s; the lazy-shadow knob there caps them at 8/s, a view come to rest at once.
- Model impostors from max(110 m, 6× size); phones max(45 m, 3× size), the homestead atlas at full size. Models among the trees (`userData.amongTrees`) have none: not drawn past 170 m, phones 95 m. A house on the stage seen from outside keeps its real meshes (`hold`, `merge.js`).
- Phones (`mobile` tier or `isPhone()`): the adaptive rate starts at 30 fps (`docs/smoothness.md`: heat).

## Phone memory
- iOS closes two processes over their own limits when the phone runs short: Safari's GPU process past ~300 MB (the page sees a lost device), the page past ~1.5 GB (it reloads; twice = "A problem repeatedly occurred"). Memory is decided at boot (tier, `LITE`).
- Judge memory by the processes, not by summed textures and buffers (`docs/testing.md`: footprint, jetsam reports).
- A live shader module holds ~1 MB of the GPU process: `src/load/stream.js` keeps them weakly, remade from the program's code if another pipeline needs one (`?keepmodules` off).
- The `mobile` tier pans sounds by loudness: HRTF filters are ~40 MB.
- `TIER.release` closes each texture image once uploaded (WebKit keeps ImageBitmaps as IOSurfaces); ≤2 load workers on coarse-pointer or ≤4 GB devices.
- Indices go up 16-bit under 65536 vertices (`Engine.init`, three r186 internals: its WebGPU upload widens them; `?wideindex` off).
- Sounds are decoded at ≤48 kHz, on the phone tier 32 kHz and the looping beds 22 (`AudioScape.decode`), not at the device's rate.
- The `mobile` tier draws colour and normal maps (256 first, then 512, `LITE` too), arm maps (256) and the impostor atlases as GPU-compressed ASTC (an eighth of RGBA's memory; `src/load/astc.js`, `?noastc` off); a GPU without ASTC gets the WebP.
- Safari gives each GPU buffer whole 16 KB pages: vertex, index and uniform buffers up to 64 KB share 1 MB slabs (`src/engine/bufpool.js`, `?nopool` off).
- With `leanEnv` the sky's PMREM is 128 a face (read only blurred).
- Every tier: normal maps are two-channel (`materials.js`: z comes from x and y, so never read a normal map's blue); normals and 0–1 colours go to the GPU at 8 bits a channel (`src/engine/pack.js`, `?floatverts` off).
- Every tier but `high` draws a lighter mesh of each baked model geometry over 1500 triangles (≤2 mm off, loose straws and blades whole; `LIGHT` in `geocache.js`, `?fullgeo` off): a model's code never relies on vertex numbers of a `section()` or bucket geometry.
- Every tier: `src/load/release.js` drops the JS copy of uploaded vertex data after the build and after the warm-up (`?keepgeo` off); raycast meshes keep positions + index; dev warns on a freed array.
- `src/load/stream.js` empties each three `NodeBuilder` once its state is taken (`?keepbuilders` off).

## Boot guard and GPU loss (`tier.js`)
- A load marks `localStorage['alaas-boot5']` until ready or `pagehide` (unmarked while hidden). An unfinished mark under 10 min old, or "failed to start", steps Auto down to mobile + `LITE` at once, on a computer one level after two in a row (never to WebGL2).
- A load that finished at the step-down tries the full tier next: phones at most once a day, desktops at once. A phone that reports no memory (Safari) starts at the step-down. Choosing a quality resets it.
- A lost GPU device (also Safari's broken one: the first `createCommandEncoder` throw, or 5 thrown frames within 3 s) → `restoreLost`: a reload once the page is visible, same backend, at the player's spot (`resumeSpot`); a phone's steps down unless the page was just hidden; 3 losses in 2 min: WebGL2 for the tab.
- Play notes the player's spot in `sessionStorage` (`noteLive`); a phone page the browser closed under the player (`killed`) comes back at that spot on the stepped-down tier. F3 shows why the game last restarted (`lastRestart`).
- A load error on a broken device (`Engine.deviceBroken`: a new buffer maps 0 bytes) counts as a loss, not a failed start. `pagehide` (not into the back-forward cache) destroys the device.

## Cuts by tier
- `low`/`mobile`: the water samples the sky PMREM along the reflected ray (a dark horizon band for the treeline); sky light from two 64×32 panoramas baked on each `setSun` (`leanenv.js`, `?fullenv` off); ground normals from one tiling scale.
- `mobile`: a thin mid grass ring to 36 m, its blades growing out of the ground with distance; near blades and flowers ~half (`grass.js` `phone`); splat sets sampled only where shown (`ground.js` `lean`); model noise two octaves fewer (`tier.js` `octaves`); smoke 45% of the puffs (`yardlife/smoke.js`); forest thinned (`forest.js` `thin`).
- Every tier: the lake mirror hides parts whose reflected sight line misses the water or under ~3 reflection px; forest near/mid lists keep trees in the view cone, within 12 m or casting into it (refilled on a turn past ~11°); full trees to 34 m × `TIER.forest`; far grass chunks draw a coarser index (`userData.lite`); shadow proxies simplified in a worker (meshoptimizer, 1.5 cm, `LITE` 3.5 cm, wide models in 14 m cells, only the vertices still used are uploaded; `?fullshadow` exact); smoke noise from a baked texture, no puff drawn around the eye.
