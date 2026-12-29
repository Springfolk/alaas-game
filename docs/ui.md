# Interface

Principle: a visual show, not explanation; portrait phone first. Styles in `index.html`, code in `src/ui/`.

## Look
- System look (HUD, prompts, lessons, notices, rest, title, pause, settings, the first press of inspect): dark glass panels, thin light lines, light text, gold for what is chosen (`.sys`, `.btn`, `.chip`, `.sel`; colours `--sy`, `--ln`, `--tx`). No backdrop blur anywhere.
- Birch-bark book, only for what is known: the journal with its map, the reading book ("Read more") and a post's riddle slip (`.book`, `.bark`, `.pane`). Drawn by Blender (`tools/bark-ui.py`: Cycles, PBR bark, stitched hide, wood) into `public/assets/ui/bark/*.webp`. Any size, nothing stretched: a frame (`cover`, `leaf`, `tag`, `slip`: fixed corners, edges repeating a whole number of stitches) over a seamless tile (`paper`, `white`, `hide`), the fold a repeated `spine`; `FRAMES` and `TILES` in the tool, `--k` in `index.html` the scale (a phone's stitches are finer).
- Rebuild: `blender -b --factory-startup -P tools/bark-ui.py -- <dir> [part …]` (~70 s), then `node tools/bark-ui.mjs <dir>`.
- Colours: blue = looking closer (inspect), green = the hands (do, and the next thing for them), gold = a place to go to.
- Names (`src/ui/names.js`, `docs/content.md`): Sakha 0.9 s, then a 0.5 s fade into the chosen language's. The fade belongs to the surface (prompt, stage, journal, toast: `fade(el)` drives `--nm`), so names drawn later in it never replay it.
- Glyphs: `src/ui/icons.js` (`icon`, `actIcon(act)` = an act's own tool, `glyph(control, touch)`, `MOUSE`).
- Scale: `--ui` (`UI.fit`): 1 up to 1600×900 and on phones, then with the screen (2560×1440: 1.6); every surface has `zoom: var(--ui)` (the finder marker: its parts).
- Select (`src/ui/select.js`, `.sel[data-sel]`): the current choice on a button, the list drops from it, the current one ticked. Language (`lang`: title, pause, stage, journal) and quality (`q`).
- Every surface and state is painted while loading (`src/ui/prewarm.js`); a new one must be added there, and be off again when the pass ends (`.cut`, `hud.clear()`).

## In play
| Surface | Shows |
|---|---|
| HUD (`src/ui/hud.js`, `#hud`) | desktop: a strip of dark glass along the foot with the keys for moving, hiding the interface (H) and pause and what they do, each lit gold while held; top left the journal itself, shut and small (`bark/mini.webp`), its name on the label, `Tab` and a count of what is new (`src/ui/news.js`: finds, jobs, riddles not looked at yet; in the journal each tab shows its own until its leaf is left); at the right a round map, north up, with the journal map's markers, the more important where two would overlap (paths, houses, posts, blue = marked; the destination at its rim with dashes to it from the player), its key `M`, and the hour under it. Phone: no keys, the map top left, a tap opens the journal's map. Hidden with a window, a framed work view or the time-lapse |
| Dot (`#dot`) | small and white; a green ring when the hands can do something |
| Look prompt (`#prompt`, `ui.setPrompt`) | the thing's name on top; under it, apart: blue lens + `E` = it can be looked at closer; green plate = the act's tool, its verb, the mouse glyph. Desktop: low in the screen, small and soft; touch: under the dot, on a soft dark shade. With nothing in view the plate alone, when what is carried can be used. Its parts are permanent elements; on touch it is words, not a button |
| Put-down hint (`#puthint`) | low on the right while something is carried: where it goes (down / back) + right mouse |
| Found by doing (`ui.discovered`) | notice between gold lines, right side: the thing's journal picture, its name, `Tab` = open the journal; waits until the rest chooser or time-lapse is over, goes when a window opens |
| Quiet line (`#murmur`, `ui.murmur({ sah, en, ru }, ms)`) | one italic line on no pane, low in the view (phones: under the corner buttons): a hint's words, the hour after a rest, the cranes' saying |
| Saying (`ui.toast`) | one italic line and its by-line, low in the view (phones: under the corner buttons) |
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
| `aim` | 2.5 s beside a thing without looking at it | no card: a ring round the nearest thing itself (`#teach-aim`) |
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
- First press (`peek()`): a system panel beside the thing (landscape: right; portrait: below): category, name, one line, the entry's saying (`say` in `views.json`), reference photographs as a strip, `E` / "Read more", the language select, the close button. Names of found things round it on the view (a tap goes there).
- "Read more" (`book()`): the birch book, full screen: the photograph with its credit and the strip on the left page (`showImg`), title, lead, text, facts, related and sources on the right; a phone: one page that scrolls. A picture still loading: its frame at its size with a turning ring (`arrive`, `.wait`). Opened from the journal it is a page of it (`ui.leaf`): the leaf turns there and, closed, back to the leaf as it was left (`shutLeaf`); Tab shuts the whole book.
- Turning: drag (mouse under the drawn cursor, finger, ← →), wheel = nearer / further, a slow turn of its own unless camera motion is low.
- Round a small thing the eye stops short of walls (thin long colliders, 16 cm clear) and of the ground.
- A thing indoors: the eye stays inside its room, clear of walls, cover and ceiling (`ROOMS` `free` in `src/interact/hints.js`).
- Names of found things round it (`ui.frame`): on their dots, nearest first, text to the right (left at the right edge), inside the free part, clear of the lesson and of each other, else hidden.
- `ui.layout()` gives the stage the part of the screen the pane leaves free; the pane's text scrolls inside it, its buttons stay in view.

| Kind (`Stage.open` → `s.mode`) | When | The view |
|---|---|---|
| `near` | a thing ≤ 1.5 m in radius | glides up to it and round to its baked side (0.55 s; along the line it was seen on when it stands more than ~110° behind); as near as its box fits the free part (`fitDist`); turned as far as `turn` leaves it clear, all round where `free`; over the eye: seen from below, orbit ±30°; `engine.closeLook`: the eye adapts fully, except with a fire (`userData.fire` light) in view |
| `out` | a thing over 1.5 m in radius (house, tree, fence), also with the player inside it | cut (dip to dark 0.4 s) to the baked side (`dir`), the whole of it framed (`dist` under 1 ignored); orbit all round where `free`; the eye rises over a house or a post in its way (`lift`) |
| `here` | an entry with a `cam` (in person too for a place, or a thing over the eye) | cuts to `cam`, its aim in the free part of the screen, and looks round |
| `photo` | an idea with no place (`photo`) | the view stays; its photograph fills the free part |

- From the journal or a related link the view goes to the entry's own thing (`pickThing`: `it` = index or a piece of its English label; `as` = another entry's thing); closing returns to the journal.
- `src/data/views.json`: one row per entry. `dir` [yaw°, elevation°], `turn` [left°, right°] and `free` are baked by `npm run bake-journal` (`fix` keeps `dir`). By hand: `at` [x, y, z] m and `size` [w, h, d] m = the box to frame where the look target is looser than the thing; `dist` scales the distance; `outside` = seen from outside its room; `lit` = close-up eye adaptation for a `cam` view; `cam` [x, y, z, yaw°, pitch°, fov°] (in person, a small thing beside the player: gone to at a glide).
- The body waits where it stood (`stage.body`); WASD, Esc, the close button return to it.

## Journal (`src/ui/journal.js`, `ui.showJournal(tab, here)`, `ui.j`)
- The book with four leaves behind its tabs: map (one whole sheet, no fold), finds, work, riddles; found / total; language select; close. Opening and shutting (`flip` in `src/ui/leaf.js`): the small journal of the play view (a phone: its button) flies to the middle and becomes the shut book, and back; three stills of the leather-bound book (`open0`–`open2.webp`, always in their own proportions) held a beat each while it glides to its place, its pages unfolding from there to the screen's shape, with `book-open` / `book-shut`; skipped with reduced motion. Between tabs a leaf turns (`src/ui/leaf.js`) with the old page on its front and the new one on its back, both as they really look.
- Map: the alaas drawn from above, north up (`map.webp`, 2048 px for 820 m; closer than 0.24 m a device pixel, 256 px squares at 0.2 / 0.1 / 0.05 m drawn in two workers for what is in view, `src/ui/maptiles.js`; no worker: the baked picture alone), the houses, pens and posts drawn from the placed models' bounds, the open shelters (smithy, saddle) round the thing they cover (`SHEDS`). Drag moves it, pinch / wheel / + − zoom (nearly the whole alaas to 10 cm a pixel), the arrow button centres on the player; opened in play it comes up round the player.
- Map moves: one canvas the size of its window (`redraw`: land, squares, houses, dashes), the markers over it moved as one layer; everything once a displayed frame (`frame`). Zoom glides to its goal, a drag let go runs on, the crosshair button glides to the player; at once with reduced motion. The box is measured once a showing, resize or rest, never per event.
- Markers: red location dot in a soft halo with a beam = the player and where they face; the rest are small painted drawings (`src/ui/mapmarks.js`): dark, one per category = a found thing (a house or place with its name); "?" = one that waits; green tool = a job, at each of its places at least 40 m apart; a round picture of its place = a hitching post: in colour with a blue horse badge = marked, a tap asks "Travel here?" (picture, two buttons; E or Enter, Esc) and takes you there from anywhere; in greys = still to find; gold map pin (tip on the spot) = the destination, with a dashed gold line to it from the player. Markers that would overlap give way to the more important one until zoomed in; a name sits below, above, right or left of its marker, wherever it covers no marker or name, else waits for a closer look (`label`).
- A marker chosen: a pane with its picture and name (a job: what the hands have made), a line saying what the buttons do, and labelled buttons: "Read more" (found: that thing on the stage, closing returns here); the rest: the gold "Show the way" (`game.guide.go`, again: off). A tap on the bare map puts the destination there.
- Along the foot the light strip (`drawFoot`): what the mouse and keys do on this leaf, Tab closes, L language; not on touch.
- New finds and jobs: a gold frame and "New" until their leaf has been left, a find also once its text was opened (`src/ui/news.js`); the leaf opens at the latest. While the "New find" notice is up the journal key (touch: a tap on it too) opens that find's text.
- A find opened from the journal, a link or the notice shows its text at once, the view staying where it is; the name and one line on the stage come first only in person (E).
- Finds: square pictures by kind (found: the thing as the stage shows it → its page; not found: the same in greys (`img.grey`) with "?" → its marker on the map).
- Work: a picture per job with glyphs and counts of what was made (`WORKS` in `work/list.js`) → its marker on the map. Under it the three things the job leads to (`steps`, pictures `ui/level/`): reached in colour, the others grey with how far they are; the 2nd and 3rd are announced with their picture as they are reached. Sacred acts have none.
- Riddles: at the top what a taabyryn is and four drawn steps (find a post, get its riddle, look closer at the thing it means, solved); nine slips, the reader's language with the Sakha (Latin letters in English) under it; "A hitching post to find" = not found yet, its post on the map; "What is it?" = in hand, a tap shows the answer's place on the map; solved = the answer's picture and name (`docs/interactions.md`).
- Keepsakes (`src/ui/keepsake.js`): under it a shelf of nine places, a wood carving of each answered riddle's thing (else its bare foot), turned by a drag or by hovering; a tap opens its page. The tenth place: the white cranes in greys; all nine solved (`save.cranes`), they fly to the meadow below home and dance there from then on (`HOME`, `src/nature/life/kytalyk.js`). Carved and rendered by `blender -b --factory-startup -P tools/blend/keepsakes.py -- <dir> [id …]` → `public/assets/ui/keep/<id>.webp`, 36 views in a row.
- Pictures: `public/assets/ui/journal/<id>.webp` (320 px), `work-<job>.webp`, `way-<post>.webp`: `npm run bake-journal`. `map.webp` (drawn in pigment on bark, edges faded out) + its extent in `src/data/journal.json`: `npm run bake-map` (after a change to the terrain; both it and the squares draw with `src/ui/mapdraw.js`).

## Rest (`#rest`, `ui.openRest()`)
- A panel with four small skies, each with its hour: morning, midday, evening, white night; the present one framed in gold; a tap sets off the time-lapse to that hour (`docs/interactions.md`), which ends on its name.

## Title and loading (`src/ui/loading.js`)
- Key art, the name; along the foot a thin gold line with a diamond at its head fills as the world loads (`--p`) and, full, is the start prompt. Under it: the part of the place being made (`T.load_*`), the per cent, and small mono lines of the real work (shaders, models, textures, workers; backend, tier, counts, MB). Language top right; version (`.ver`), source, credits and the ticket call beneath.
- The line moves by transforms with transitions (it keeps moving while the main thread builds); its shader count runs up to what the last load of this tier built (`localStorage` `alaas-load`).

## Pause (`#pause`, `game.pausePage`)
- Full screen over the dimmed world: tabs along the top (Settings, Controls, About), the page's rows, beside them what the chosen row does (`describe`) and, for graphics, what its value costs the graphics card and the processor in two bars of five (`COST`, `video.js`), Continue and Exit; the version and the keys along the foot. It opens on Settings.
- Settings: language; look speed, field of view, camera motion, look smoothing (each slider between two drawn extremes); invert Y (switch); volume; quality (reload note); frame rate (Adaptive, 30, 45, 60, 75, 90: `docs/smoothness.md`); under Advanced, always shown: the video options, each a name over a one-line hint.
- Video options (`src/engine/video.js`): resolution (50–100% of the screen's), adaptive resolution, shadow detail (512/1024/2048), shadow distance (35–150 m), ambient occlusion (not on low or phone: their sky light leaves the ground no texture slot), anti-aliasing (TRAA/FXAA/off; TRAA draws only near full resolution, FXAA under it), grass density, draw distance (forest rings), glow, lake reflection (off/low/high). They show the running preset's values; changing one makes the quality Custom (its preset + the options).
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
