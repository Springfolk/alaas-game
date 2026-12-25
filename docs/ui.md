# Interface

Principle: a visual show, not explanation; portrait phone first. Styles in `index.html`, code in `src/ui/`.

## Look
- A birch-bark book, drawn by Blender (`tools/bark-ui.py`: Cycles, PBR bark, stitched hide, wood) into `public/assets/ui/bark/*.webp`, stretched as nine-slice borders: `.bark` (sewn inner-bark leaf: card, stage pane), `.book` (the bound book: journal, pause; portrait: one `.bark` leaf), `.pane` (white-bark slip: prompt, lesson, toast, rest, riddle), `.btn` (light wash; primary = wood `plate`), tabs `tag`, the round close (`.win-close`). No backdrop blur anywhere.
- Rebuild: `blender -b --factory-startup -P tools/bark-ui.py -- <dir> [part …]` (~70 s), then `node tools/bark-ui.mjs <dir>`.
- Colours: blue = looking closer (inspect), green = the hands (do, and the next thing for them), gold = a place to go to.
- Names (`src/ui/names.js`, `docs/content.md`): Sakha 0.9 s, then a 0.5 s fade into the chosen language's. The fade belongs to the surface (prompt, stage, journal, toast: `fade(el)` drives `--nm`), so names drawn later in it never replay it.
- Glyphs: `src/ui/icons.js` (`icon`, `actIcon(act)` = an act's own tool, `glyph(control, touch)`, `MOUSE`).
- Scale: `--ui` (`UI.fit`): 1 up to 1600×900 and on phones, then with the screen (2560×1440: 1.6); every surface has `zoom: var(--ui)` (the finder marker: its parts).
- Select (`src/ui/select.js`, `.sel[data-sel]`): the current choice on a button, the list drops from it, the current one ticked. Language (`lang`: title, pause, stage, journal) and quality (`q`).
- Every surface and state is painted while loading (`src/ui/prewarm.js`); a new one must be added there.

## In play
| Surface | Shows |
|---|---|
| Dot | dot; larger and blue on a thing; a green ring when the hands can do something |
| Look prompt (`#prompt`, `ui.setPrompt`) | the thing's name on top; under it, apart: blue lens + `E` = it can be looked at closer; green plate = the act's tool, its verb, the mouse glyph. Desktop: low in the screen, small and soft; touch: under the dot, on a soft dark shade. With nothing in view the plate alone, when what is carried can be used. Its parts are permanent elements; on touch it is words, not a button |
| Put-down hint (`#puthint`) | low on the right while something is carried: where it goes (down / back) + right mouse |
| Found by doing (`ui.discovered`) | bark slip, top right: the thing's journal picture in a gold ring and its name, 2.6 s |
| Quiet line (`#murmur`, `ui.murmur({ sah, en, ru }, ms)`) | one italic line on no pane, low in the view (phones: under the corner buttons): a hint's words, the hour after a rest, the cranes' saying |
| Saying (`ui.toast`) | bark caption: one italic line and its by-line, low in the view (phones: under the corner buttons) |
| Finder marker (`#guide`) | gold diamond + metres over the destination set on the journal's map, at the edge with an arrow |
| Touch (`src/ui/touch.js`) | stick left; right: the hand (green square, the act's tool), the eye (blue, round), put down, jump, crouch; journal and pause top right. A drag that starts on a button looks and presses nothing. A touch on the view only looks |

## Lessons (`src/ui/teach.js`, `#teach`)
- One control at a time, at the moment it is first needed, drawn (keys and mouse, or the phone's stick, drag and buttons), with its word from `CONTROLS`; gone once done, for good (`save.taught`). Top centre; on a phone top left.
- On a phone the real stick or button gets a ring, and `look` / `turn` slide a finger across the view (`#teach-ghost`).
- `game.teach.note(id)` = the player did it (taught or not). Off with `?auto` unless `?teach`.

| Lesson | When | Done by |
|---|---|---|
| `look` | the walk begins | turning the view |
| `walk` | after `look` | walking 3 m |
| `aim` | 2.5 s beside a thing without looking at it | the dot on a thing |
| `read` | a thing with a card is in view | inspecting |
| `turn` | the stage is open | dragging the thing |
| `do` | the hands can do something (its own tool drawn) | doing it |
| `put` | carrying for 2.5 s | putting down |
| `back` | 2.5 s into a framed work view (there only `do` and `back`) | leaving it |
| `journal` | something is found after a first `read` or `do`, nothing in view | opening it |
| `pause` | after `journal` | shown 9 s, once |

- A lesson shown 8 s gives way to another that waits and comes back later.

## Inspect stage (`src/ui/stage.js`, `ui.showEntry`)
- The view leaves the body and goes to the thing in the live world; no copy, render target or shader.
- Bark leaf beside the thing (landscape: right; portrait: below): category, name, one line, the entry's saying (`say` in `views.json`), reference photographs as a strip (a tap puts one in the pane, again: full screen), `E` / "Read more" (the reading sheet: title, lead, the photographs (a tap: full screen), text, facts, related, sources), the language select, the close button. Names of found things round it on the view (a tap goes there).
- Turning: drag (mouse under the drawn cursor, finger, ← →), wheel = nearer / further, a slow turn of its own unless camera motion is low.
- Round a small thing the eye stops short of walls (thin long colliders, 16 cm clear) and of the ground.
- A thing indoors: the eye stays inside its room, clear of walls, cover and ceiling (`ROOMS` `free` in `src/interact/hints.js`).
- Names of found things round it (`ui.frame`): on their dots, nearest first, text to the right (left at the right edge), inside the free part, clear of the lesson and of each other, else hidden.
- `ui.layout()` gives the stage the part of the screen the pane leaves free; the pane's text scrolls inside it, its buttons stay in view.

| Kind (`Stage.open` → `s.mode`) | When | The view |
|---|---|---|
| `near` | a thing ≤ 1.5 m in radius | glides up to it and round to its baked side (0.55 s; along the line it was seen on when it stands more than ~110° behind); as near as its box fits the free part (`fitDist`); turned as far as `turn` leaves it clear, all round where `free`; over the eye: seen from below, orbit ±30°; `engine.closeLook`: the eye adapts fully, except with a fire (`userData.fire` light) in view |
| `out` | a house, tree, fence, seen from outside | cut (dip to dark 0.4 s) to the baked side (`dir`), framed whole; orbit all round where `free` |
| `here` | inside the thing, or an entry with a `cam` (in person too when the thing is over the eye) | stays (or cuts to `cam`, its aim in the free part of the screen) and looks round |
| `photo` | an idea with no place (`photo`) | the view stays; its photograph fills the free part |

- From the journal or a related link the view goes to the entry's own thing (`pickThing`: `it` = index or a piece of its English label; `as` = another entry's thing); closing returns to the journal.
- `src/data/views.json`: one row per entry. `dir` [yaw°, elevation°], `turn` [left°, right°] and `free` are baked by `npm run bake-journal` (`fix` keeps `dir`). By hand: `at` [x, y, z] m and `size` [w, h, d] m = the box to frame where the look target is looser than the thing; `dist` scales the distance; `outside` = seen from outside its room; `lit` = close-up eye adaptation for a `cam` view; `cam` [x, y, z, yaw°, pitch°, fov°] (in person, a small thing beside the player: gone to at a glide).
- The body waits where it stood (`stage.body`); WASD, Esc, the close button return to it.

## Journal (`src/ui/journal.js`, `ui.showJournal(tab, here)`, `ui.j`)
- The book with four leaves behind its tabs: map, finds, work, riddles; a leaf turns between them (`turn()`); found / total; language select; close.
- Map: the alaas drawn from above, north up (`map.webp`, 2048 px for 820 m; closer than 0.3 m a device pixel, 256 px squares at 0.2 / 0.1 / 0.05 m drawn in a worker for what is in view, `src/ui/maptiles.js`, each shown only once decoded (one that fails twice, or no worker: the baked picture); the layer is its own only while it moves, so it is drawn sharp at rest), the houses, pens and posts drawn from the placed models' bounds, the open shelters (smithy, saddle) round the thing they cover (`SHEDS`). Drag moves it, pinch / wheel / + − zoom (nearly the whole alaas to 10 cm a pixel), the arrow button centres on the player; opened in play it comes up round the player.
- Map moves: mouse and touch events only change `view`; `paint()` writes it once a displayed frame; the map's box is measured once a showing, resize or rest, never per event. The centre-on-me button carries the "my location" crosshair.
- Markers: red location dot in a soft halo with a beam = the player and where they face; blue dot = a found thing (a house or place with its name); gold "?" = one that waits; green square with its tool = a job, at each of its places at least 40 m apart; red round with a horse = a marked hitching post, a pale one with a post = one still to find; gold map pin (tip on the spot) = the destination. Markers that would overlap give way to the more important one until zoomed in; a name sits below, above, right or left of its marker, wherever it covers no marker or name, else waits for a closer look (`label`).
- A marker chosen: a pane with its picture and name (a job: what the hands have made), the eye (found: that thing on the stage, closing returns here) and the gold navigation-arrow button = be led there (`game.guide.go`, again: off). A tap on the bare map puts the destination there.
- Finds: square pictures by kind (found: the thing as the stage shows it → the stage; not found: a dim blur with "?" → its marker on the map).
- Work: a picture per job with glyphs and counts of what was made (`WORKS` in `work/list.js`) → its marker on the map.
- Riddles: nine slips, Sakha with the reader's language under it; blank with a post = not found yet, an eye = in hand, the answer's picture = solved (`docs/interactions.md`).
- Pictures: `public/assets/ui/journal/<id>.webp` (320 px), `<id>.s.webp` (20 px), `work-<job>.webp`: `npm run bake-journal`. `map.webp` (drawn in pigment on bark, edges faded out) + its extent in `src/data/journal.json`: `npm run bake-map` (after a change to the terrain; both it and the squares draw with `src/ui/mapdraw.js`).

## Rest (`#rest`, `ui.openRest()`)
- A slip with four small skies: morning, midday, evening, white night; the present one framed in gold; a tap sets off the time-lapse to that light (`docs/interactions.md`), which ends on its name.

## Title and loading (`src/ui/loading.js`)
- Key art, the name; along the foot a roll of birch bark opens as the world loads and, open, is the start button. Under it: the part of the place being made (`T.load_*`), the per cent, and small mono lines of the real work (shaders, models, textures, workers; backend, tier, counts, MB). Language top right; version (`.ver`), source, credits and the ticket call beneath.
- The roll moves by transforms with transitions (it keeps moving while the main thread builds); its shader count runs up to what the last load of this tier built (`localStorage` `alaas-load`).

## Pause (`#pause`, `game.pausePage`)
- The book, the version small in its head. Left: Continue (large), Settings, Controls, About, Exit (on a phone also language and volume). Right: the chosen page; it opens on Settings. A phone shows one page at a time and opens on the list, a page's back button returns to it.
- Settings: language; look speed, field of view, camera motion, look smoothing (each slider between two drawn extremes); invert Y (switch); volume; quality (reload note); frame rate (Adaptive, 30, 45, 60, 75, 90: `docs/smoothness.md`); under Advanced, always shown: the video options, each a name over a one-line hint.
- Video options (`src/engine/video.js`): resolution (50–100% of the screen's), adaptive resolution, shadow detail (512/1024/2048), shadow distance (45–150 m), ambient occlusion (not on low or phone: their sky light leaves the ground no texture slot), anti-aliasing (TRAA/FXAA/off), grass density, draw distance (forest rings), glow, lake reflection (off/low/high). They show the running preset's values; changing one makes the quality Custom (its preset + the options).
- Applied at once: resolution, adaptive resolution, frame rate, shadow distance, lake reflection low ↔ high. The rest (built with the world or the post chain) and any other preset: the reload note, pinned at the foot of the settings page under the scrolling list.
- Controls: every control drawn (keys and mouse, or on a phone its stick, drag and buttons) with what it does.
- About: Springfolk mark, links, licence.

## UI API (`game.ui`)
- `showEntry(id, { mode: 'peek'|'full', kind })` (`game.read` opens stage and card together); `close()`; `open` = `'card'|'journal'|null`, `modal`, `mode`, `current`.
- `scroll(dy)`; `setImage(i)`; `enlarge()`; `layout()` → `stage.area`; `frame()` moves the names on the stage; `fit()` sets `--ui`.
- `toast(html, ms)`; `discovered(id)`; `setPrompt(label, { act, read, put })` (`act`, `put`: the act objects); `langSelect(up)`; `showJournal(tab, here, sel)` (`sel`: a riddle).
- `onAction('close'|'learn'|'more'|'open', id, it, back)`: buttons, journal tiles, card links, stage names → `main.js`.
- `game.stage`: `on`, `open`, `close`, `orbit`, `zoomBy`. `game.paused`, `game.pausePage(id)`.
- Title: `#startbtn`, `#load-pct` (per cent), `#title.ready` once the start button is open.
- Settings ids → `save.settings`: `s-sens`, `s-fov`, `s-vol`, `s-inv` `invertY`, `s-motion`, `s-smooth`; selects `fps`, `q` → `quality` (auto/high/medium/low/mobile/custom), `v-<option>` → `video` (on preset `videoBase`), `lang` → `save.lang`.
