# Architecture

| Path | Role |
|---|---|
| `src/main.js` | `Game`: boot, title, frame loop, focus (raycast ≤3.4 m, else a zone), do → act, put down, E → inspect (`docs/interactions.md`), save |
| `src/input.js` · `src/player.js` | keys, mouse, touch (`active` = locked or touch live) · body: walk 10:00 / run 5:30 min/km, both as fast crouched, crouch (setting off at a run stands up), jump, vault over 0.3–1.3 m, wall sliding, footfall-synced bob/sway/roll, run FOV kick |
| `src/util.js` | seeded random (`mulberry32`, `hash2`), value noise/`fbm`, `clamp`/`lerp`/`smooth`/`ease`/`damp`, yaw vectors, `urlFlag` |
| `src/engine/engine.js` | `Engine`: WebGPURenderer, `SunLight` cascades with cloud shadows (512² `cloudMap`, re-rendered 4×/s or on a texel move), sun by air mass, PMREM sky light, aerial haze (`scene.fogNode`), metered eye adaptation |
| `src/engine/sky.js` | Perez/Preetham clear sky (turbidity 1.9), `cloudField` = where the cumulus stand (also the cloud shadows), `updateSky` haze colours, `airSun`/`airSky`/`airDir` for smoke |
| `src/engine/clouds.js` | cumulus ray-marched into an azimuth × elevation panorama, one of 144 strips a frame; two panoramas cross-fade every ~16 s and drift by reprojection between (`HURRY` during the time-lapse); its noise from `billows.js` in a worker |
| `src/world/daytime.js` · `ways.js` | sun, eye, tint and lake mist by the hour, the running clock, the four hours a rest goes to · the nine hitching posts |
| `src/engine/tier.js` · `pacing.js` | tiers, boot guard (`docs/performance.md`) · frame pacing, dynamic quality (`docs/smoothness.md`) |
| `src/engine/merge.js` · `lod.js` | after the homestead (`?nomerge` off): a depth-only shadow proxy per model (layer 2); impostors per cluster (8 azimuths, one instanced draw, also in the lake mirror); parts under ~2.5 px → layer 30 (moving ones sized where they are); casters under 6 px cast no shadow |
| `src/engine/post.js` | [GTAO, high] → TRAA (phones, low levels, and any under ~0.85 of the screen's own resolution: FXAA at the end, a second chain, `Engine.chain`) → sharpen → glare → time-of-day tint, AgX look → vignette, grain; 64×36 luminance meter every 0.15 s |
| `src/engine/interiors.js` | sky occlusion inside urasa, balagan (+ khoton), ampaar, from `layout.js` placements |
| `src/engine/sunmaps.js` | phones: the sun's two shadow maps drawn in separate frames |
| `src/engine/pack.js` · `bufpool.js` | 8-bit normals and colours, packed before a geometry's first draw · small GPU buffers in shared slabs |
| `src/engine/materials.js` · `master.js` · `leanenv.js` | `pbr(id)`/`maps(id)`/`tex()` for `public/assets/tex/<id>/` (diff, nor, arm) · master materials, homestead light set (`docs/materials.md`) · low/mobile sky light |
| `src/world/terrain.js` · `ground.js` | pure height/forest/splat functions (hollow, lake, homestead pads) · warped ground grid (4×4 tiles) + splat material |
| `src/world/layout.js` · `world.js` | every placement, the start spot · builds terrain, models, nature; colliders, floors, interactables, updaters |
| `src/world/trail.js` | the game trail of the north forest: ground, grass, trees and ground cover keep to it |
| `src/models/*.js` | one module per placed thing (`docs/models.md`) |
| `src/nature/*.js` | after the models: `forest.js` + `trees/` (larch/birch/pine, impostors, canopy, deadwood, `groundcover.js`; `?trees`, `?noforest`), `grass.js` (blades, flowers, shore plants; `natureField`/`natureWind`), `lake.js` (planar mirror), `life.js` + `life/` (far birds `birds.js`, crows, kites and ducks `flock.js`, the white cranes `kytalyk.js`, the woodpecker `woodpecker.js`, insects, motes, lake ripples) |
| `src/load/*` | loading (`docs/loading.md`); `offline.js` + `public/sw.js`, `desktop/` (`docs/offline.md`) |
| `src/interact/*` | hitching posts and riddles (`ways.js`), resting (`rest-until.js`, its time-lapse `passage.js`), carrying, sitting, berries, rites, world hints for the next step (`hints.js`); `work/` jobs (`docs/interactions.md`, `docs/actions.md`) |
| `src/ui/*` | HUD, stage, prompt, card, journal, its turning leaf and cover, map marks, toasts, title, cursor, finder, lessons, phone controls, prewarm; `i18n.js` strings and controls list (`docs/ui.md`) |
| `src/audio/audio.js` | `AudioScape` (`docs/audio.md`) |
| `index.html` · `public/assets/ui/` | all interface styles · key art, logo, self-hosted Open Sans + Noto Serif (`fonts.css`), journal pictures, bark pictures (`docs/ui.md`) |
| `src/data/` | `entries`, `hints`, `images`, `riddles` (`docs/content.md`) · `views`, `journal` (`docs/ui.md`) · `tex-sizes` |

## Conventions
- North −Z, east +X; models face east (+X) locally (Sakha doors face east). Player yaw 0 looks −Z (`util.js` `fwd*`, `right*`, `yawTo`).
- Ground height: `world.groundAt()` (knows floors), not `terrain.height()`. The drawn ground is this tier's grid, linear over its cells (~1.5 m at the homestead on desktop, coarser on phones and far out; `ground-data.js` `drawnHeight`), up to ~10 cm off the terrain; `world.drawnAt()` = it, raised by models' `rests` (earth floors; `y(lx, lz)` = exact height; `loose` = for things set down in play only, a mat on a floor) and floors.
- Ground contact (`src/world/settle.js`, once at load after the homestead, `?nosettle` off): meshes with `userData.ground` ('grime' = a yard `Bucket` built with `{ drape: true }`, or the model-frame level they stand on) follow `drawnAt` without floors vertex by vertex in a load worker (`settle-data.js`; full to 0.35 m over their reference, none past 0.8 m); objects with `userData.rest` drop as one onto it. Models build over the true terrain or their level floor; no per-tier tuning. Loose things in play rest on `drawnAt` too (`src/interact/rest.js`).
- Camera layers: 1 = near grass, flowers, near trees, life (the lake mirror and the shadow cascades skip it); 2 = shadow proxies; 30 = culled. The loader's `collect()` builds all of them.
- Sun: `setSun` = `moveSun` (cheap, every frame) + clouds + `bakeSky` (sky light on things). `Engine.pass` = how fast the sky's time runs (1 in play).
- Eye adaptation (`Engine.update`): `closeLook` = full adaptation up to 24×; `adaptFast` (s) = at once; both set by the stage. During `closeLook` inside the balagan its door fill light moves beside the eye (`balagan.js` `update`).
- Player settings (`save.settings`): `sens`, `invertY`, `fov` (run adds ≤7.5°), `motion` 0–1 (bob, sway, roll, FOV kick; 0 = steady), `smooth` 0–1 (mouse look; touch always 0.3, let go on faster drags).
- The grass mask is writable in play: `world._field.mask.mow(minX, minZ, maxX, maxZ, inside)`, `mask.tall(x, z)`; blades and ground read it every frame. Channels: path, cut by the player (stubble, straw ground, no flowers, a sharp edge), grazed or mown, bare soil. `mask.open(x, z, r)`: meadow, cut or not.
- Grass blades stay ≥ ~1.3–1.6 px wide (`natureWind.px`): far blades widen and thin out; meadow blades are lit two-sided towards the sun; flowers and shore plants transmit backlight (`LeafLighting`).
- Frame step: dt ≤ 0.25 s; the player steps ≤ 1/30 s (`Game.stepPlayer`), look input once.
