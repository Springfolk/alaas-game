# Audio

Real recordings only (no synthesis). `src/audio/audio.js` (`AudioScape`) plays `public/audio/*.ogg` (Opus) listed in `public/audio/manifest.json`.

- Rebuild: `node tools/fetch-audio.mjs [name …]`: downloads sources (cached in `node_modules/.cache/audio-src`), trims, RMS-normalises, bakes equal-power loop crossfades, slices footsteps, encodes Opus (64 kbps mono, 96 kbps stereo). Sources and cuts are tables in that file; credits in `docs/credits.md`.

| Layer | How |
|---|---|
| Beds | `wind-larch` (forest ring), `birch` (forest edge, sacred birch), `breeze` + `insects` (meadow), `birds` (always, more in forest), `mosquito` (near water/forest), `lake` (panner at the nearest shore point); gains follow distance from `ALAAS`/`LAKE` and a slow gust random walk |
| Low sun | below 26° elevation, full at 4°: breeze and insects fall, mosquitoes rise, `lark` gives way to `snipe` (`dusk` in `CALLS`) |
| Calls | `snipe` (overhead, low sun only), `cuckoo`, `thrush`, `crow` (forest ring), `lark` (overhead), `horse`, `cow` (far pasture, ≥110 m away): random gaps, HRTF panner + distance lowpass |
| Bird calls | from `src/nature/life/birds.js` via `shot()`: `crane`/`crane-2` while the crane pair passes within ~320 m, and from the white cranes of the far meadow (`kytalyk.js`) every 28–60 s and as they dance, `crow` when a homestead crow takes off, `swallow` (quiet) as the winter balagan's swallows fly out of or into its door |
| Woodpecker | one roll cut from `woodpecker` as the bird drums, from where it clings (`woodpecker.js`) |
| Time-lapse | `aloft` 0–1 (`src/interact/passage.js`): the outside opens even from indoors, more wind, calls up to 6× as often round the camera, beds up to 1.22× as fast |
| Indoors | inside a house pad (`urasa`, `balagan`, `mogol-urasa`) or `engine.exposureTarget > 0.7`: outside bus lowpassed to ~650 Hz and −55 %, `room` tone fades in |
| Fire | `fire` loop at every interactable with entry `ohokh` / `uot-ichchite`; muffled from another room |
| Steps | `step(surface, speed)`: a sprite per surface (`grass dirt forest mud wood`, `water` → mud); random slice, never one of the last two, pitch/gain/filter jitter, alternating L/R; `speed > 2.6` = run |
| Hints | `src/interact/hints.js`: `wood-lay` (low pitch, a log settling) at the hearth, 1.8 s slices of `lake` (the weir), `thrush` from ripe berries |
| Shots | `play(name, pos?, { vol, rate }?)`: `page` (a leaf), `book-open` / `book-shut` (the journal's cover), `ride` (a horse trotting on grass), `quench`, `discover` (one khomus pluck), `fire-feed`, `ribbon`, `pour`, `water-pour`, `churn`, `door`, `gate`, `bellows`, `bench`, `wood-take`, `wood-lay`, `chop`, `chop-stuck`, `swish` + `scythe`, `anvil`, `khomus` (18 s phrase; `sustain()` while held), `khomus-pluck`. Variants `name-2` picked at random. Gain per name in `SHOTS` (default 0.75), 0.82–1× gain and 0.94–1.05× pitch jitter (not music); a shot at the ear moves 0.6 m down |

- Shot loudness: hand foley (sit, wood, ribbon) ≈ −30…−25 LUFS, the rest ≈ −26…−23, `khomus` −17.
- No held creaks or hinge squeals (they read as cartoonish); no cow bells (not traditional: distant lowing instead).
- Shared sounds: bark folding and a post's slip play `ribbon` (cloth); a riddle solved, `khomus-pluck`; the last one, `khomus`.
- Opus in Ogg: Chrome, Firefox, Safari 18.4+.
- The context suspends while the page is hidden and resumes on return (visibility, pageshow, focus) or the next touch/key (iOS leaves it `interrupted` after sleep or a tab switch).
