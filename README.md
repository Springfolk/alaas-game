<p align="center">
  <img src="docs/img/banner.webp" width="100%" alt="Алаас: the alaas lake, its meadow and the summer homestead with the birch-bark urasa, under the taiga">
</p>

<p align="center">
  <b>Киин Саха сирин алааһыгар сайылык</b><br>
  An interactive museum: a first-person walk through a Sakha summer homestead in Central Yakutia.
</p>

<h3 align="center">
  <a href="https://springfolk.github.io/alaas-game/">▶ Play in your browser</a>
</h3>
<p align="center"><sub>Free, no install, no account. Desktop and phone. Or <a href="#play-offline">download it to play offline</a>.</sub></p>

<p align="center">
  <a href="https://springfolk.github.io/alaas-game/"><img src="docs/img/trailer.webp" width="100%" alt="The game in motion: the urasa across the meadow grass, the hearth fire inside, carved чороон cups, the serge and its explainer card, then the lake through the shore grass under the taiga"></a>
</p>

<p align="center">
  <a href="https://github.com/Springfolk/alaas-game/releases/latest"><img src="https://img.shields.io/github/v/release/Springfolk/alaas-game?label=release&color=3a82aa&labelColor=21160f" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/code-MIT-3a82aa?labelColor=21160f" alt="Code: MIT">
  <img src="https://img.shields.io/badge/content-CC%20BY--SA%204.0-3a82aa?labelColor=21160f" alt="Content: CC BY-SA 4.0">
  <img src="https://img.shields.io/badge/three.js-r186-5f8f37?labelColor=21160f&logo=threedotjs&logoColor=white" alt="three.js r186">
  <img src="https://img.shields.io/badge/renderer-WebGPU-5f8f37?labelColor=21160f" alt="Renderer: WebGPU">
  <img src="https://img.shields.io/badge/languages-%D0%A1%D0%B0%D1%85%D0%B0%D0%BB%D1%8B%D1%8B%20%C2%B7%20English%20%C2%B7%20%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-b08a4a?labelColor=21160f" alt="Languages: Sakha, English, Russian">
  <img src="https://img.shields.io/badge/backend-none-b08a4a?labelColor=21160f" alt="No backend">
</p>

<p align="center">
  <a href="https://springfolk.github.io/alaas-game/"><b>Play</b></a> · <a href="#quick-start"><b>Run locally</b></a> · <a href="https://github.com/Springfolk/alaas-game/releases"><b>Releases</b></a> · <a href="CONTRIBUTING.md"><b>Contributing</b></a> · <a href="docs/credits.md"><b>Credits</b></a>
</p>

Алаас is an interactive museum, a first-person walk through a traditional Sakha summer homestead (сайылык) in an alaas, the
round meadow-and-lake hollow in the taiga where Sakha families have kept horses and cattle for centuries.
It is told from the Sakha point of view: the birch-bark urasa, the balagan with its hearth, the serge
hitching posts, the kymys and the fire's spirit are shown as a living culture, in its own words — Sakha
first, then English and Russian, picked from your browser's language. You walk, look and learn.

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/img/lake.webp" alt="The alaas lake seen over the shore grass, the taiga mirrored in it under a summer sky"><br><sub>The alaas lake from its shore</sub></td>
    <td width="33%" align="center"><img src="docs/img/serge.webp" alt="Three carved serge posts in the yard before the birch-bark urasa, the storehouse behind them"><br><sub>Serge hitching posts before the urasa</sub></td>
    <td width="33%" align="center"><img src="docs/img/balagan.webp" alt="The balagan interior: the clay оһох hearth burning, shelves of dishes, the open east door"><br><sub>The balagan, lit by its оһох hearth</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/img/urasa-inside.webp" alt="Inside the urasa: the hearth frame with its fire, benches round the wall and the birch-bark cover on its poles"><br><sub>Inside the urasa: the fire, the benches, the bark cover</sub></td>
    <td width="33%" align="center"><img src="docs/img/choron.webp" alt="Three carved birch чороон cups on a low board in the urasa, a birch-bark vessel before them and the hearth fire behind"><br><sub>Carved чороон cups for kymys</sub></td>
    <td width="33%" align="center"><img src="docs/img/card.webp" alt="The serge seen close, its explainer card open in Sakha with two reference photos"><br><sub>Explainer cards: Sakha first, then English, Russian</sub></td>
  </tr>
</table>

## Features
- **52 explainer cards** in Sakha, English and Russian, with sources and 72 reference images. Look at a
  thing, press E for a short note, E again for the full read; the journal collects what you have found and hints at where the rest are.
- **Hands-on acts** done with respect, with the mouse buttons (or a hand button on a phone), apart from
  reading: feed the fire, tie a ribbon on the serge, sprinkle and drink kymys as a guest, carry water, lay
  firewood, sit on the орон, pick дьэдьэн, play the khomus. Sacred rites are only explained: the museum never has you perform them.
- **Work with your hands**: take the axe from the block and split larch rounds along their cracks, then
  carry the billets by the armful to the woodpile or a fire; set the wicker туу in the lake weir and come
  back for the мунду; mow the meadow with the old Sakha scythe; work the dasher in the kymys sack; blow the bellows and forge a knife blank at the smithy; warm, fold and peg a birch-bark тордуйа and
  fill it with дьэдьэн; bring dry wood from the forest.
- **A living alaas**: procedural larch, birch and pine taiga, wind in the grass, birds, insects, a lake
  with reflections, a physical sky with drifting cloud shadows, and real field recordings.
- **Runs in the browser**: three.js WebGPURenderer with TSL shaders, an adaptive frame rate (30–90), no backend, no
  account. Progress stays in your browser.

## Browser support
| | |
|---|---|
| Chrome, Edge (desktop) | WebGPU |
| Safari (macOS, iOS) | WebGPU |
| Phones | touch controls, a lighter `mobile` tier, an adaptive frame rate |
| Anything without WebGPU | WebGL2 fallback (force it with `?webgl`) |

The quality tier is picked from the device (Settings → Quality changes it).

## Play offline
- **Windows, macOS, Linux**: download the app from the [latest release](https://github.com/Springfolk/alaas-game/releases/latest)
  (`.exe`, `.dmg` for Apple silicon or Intel, `.AppImage`). The builds are unsigned: on macOS open it the first
  time with right-click → Open; on Windows choose More info → Run anyway.
- **Phones, tablets, Chromebooks, any browser**: open the game and use the browser's *Install* or *Add to Home
  Screen*. Once it has loaded online, the installed app keeps everything it needs and starts without a connection.

## Quick start
```sh
npm install
npm run dev        # http://127.0.0.1:5190
npm run build      # static site in dist/
```
Node 20.19+ or 22.12+. The textures, audio and images are in the repository; no download step is needed.

## Controls
| Key | Action |
|---|---|
| W A S D · mouse | walk · look |
| Shift · Space · C | run · jump / vault · crouch |
| left button or F · right button or Q | do (hold where the work asks) · put down |
| E | look closer, then read |
| 1 2 3 | choose a ribbon |
| Tab · M · L | journal · map · language |
| H | hide or show the interface |
| P · F3 | pause and settings (keeps the mouse) · frame-rate meter |
| Esc | pause (releases the mouse) |

Phones: the left thumb walks (push the stick to its rim to run), a drag anywhere else looks, a tap on a thing does it; the hand, eye and put-down buttons do, look closer and put down.

## Project structure
| Path | What |
|---|---|
| `src/main.js` | boot, loading, the frame loop and the E flow |
| `src/engine/` | renderer, sky, sun, post-processing, device tiers, draw-call merging |
| `src/world/` | terrain, ground and `layout.js`, where everything stands |
| `src/models/` | one module per building or yard piece |
| `src/nature/` | forest, grass, lake and wildlife |
| `src/interact/` · `src/ui/` · `src/audio/` | hands-on acts · cards, journal, touch · soundscape |
| `src/data/` | explainer entries and reference images |
| `desktop/` | the Electron desktop app |
| `tools/` | asset fetchers, texture bakers and headless checks |
| `docs/` | how it all works ([`AGENTS.md`](AGENTS.md) has the map) |

## Contributing
Contributions are welcome, from code to Sakha-language corrections. If you know Sakha life and
something is wrong or missing, open an [issue](https://github.com/Springfolk/alaas-game/issues/new/choose) or write
to hello@springfolk.co; corrections are credited. For pull requests, read [`CONTRIBUTING.md`](CONTRIBUTING.md)
first: it lists the checks to run and the content rules. The newest work is playable on the
[canary build](https://springfolk.github.io/alaas-game/canary/).

## Credits and licences
- **Built with AI assistance** under human direction and review. Sakha texts are written and checked by hand, never machine-translated.
- **Code**: MIT, © Springfolk ([`LICENSE`](LICENSE)).
- **Original content** (explainer and interface texts, the project's own baked textures): CC BY-SA 4.0.
- **Third-party assets** keep their own licences: CC0 textures from Poly Haven and ambientCG, CC0 and
  CC BY-SA field recordings, reference images from Wikimedia Commons (public domain, CC0, CC BY and
  CC BY-SA), Open Sans and Noto Serif (SIL OFL 1.1). Each is listed with its author in
  [`docs/credits.md`](docs/credits.md).
- **Springfolk name and logo** (`public/assets/ui/springfolk-logo.svg`): all rights reserved, not covered by the licences above.
- Built with [three.js](https://threejs.org) and [Vite](https://vite.dev).
