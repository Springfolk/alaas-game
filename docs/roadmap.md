# Roadmap

Planned, not built. No people, no hunting, sacred acts explained never played (`AGENTS.md`). ★ = suggested first wave.

## 1.3: the living alaas (in progress; delete each line as it lands)
| Area | Plan |
|---|---|
| Sky | ray-marched cumulus drawn a strip a frame into a panorama that drifts by reprojection; the sky pixel reads textures only |
| Light | morning, day, evening, white night: `Engine.setSun`, chosen by resting at a hearth; no new shader |
| Travel | hitching posts (сэргэ) round the alaas: found by touching, then ridden to from the map |
| Riddles | nine birch-bark slips, each an attested таабырын; the answer is a thing of the homestead, given by looking at it |
| Interface | a birch-bark book: Blender-rendered bark, stitching and wood; map, finds, work, riddles as its leaves |
| Sound | hooves, bark pages, evening and night birds, the quench and bark folding: recordings only |
| Budget | no tier slower than 1.2.0, first load not over 1.2.0's by more than 1.5 MB |

## Forest — animals
- ★ Squirrel (тииҥ): runs up a larch, chatters, drops a cone; forest edge.
- Hare (куобах): meadow edge at dusk, bolts when approached.
- Fox (саһыл): trots the treeline far off, stops, looks, leaves.
- Elk (тайах): rare silhouette at first/last light, gone if approached.
- ★ Bear signs only (clawed bark, dug anthill), never the bear; card on respect for Эһэ.
- ★ Woodpecker (тоҥсоҕой): drumming you can trace to a trunk, chips falling.
- Capercaillie / hazel grouse: flushes from the undergrowth.
- ★ Cuckoo (кэҕэ): calling deep in the forest; card (summer, fate).
- Owl: on a branch, head follows you.

## Forest — acts and places
- ★ Mushrooms to pick; card on what Sakha eat and don't.
- Cones / nuts to gather (check fit).
- Larch resin (сымала) to scrape, chewed as gum; card.
- Birch sap: tapped birch, birch-bark cup; card.
- ★ Spirit-of-place larch with ribbons (Аан Дархан); explained only.
- Hunter's lean-to / unused trap as objects; card on Баай Байанай customs.
- Clearing with a fallen giant, moss, light shafts; a place to sit.

## Forest — atmosphere
- Canopy wind waves, trunks creaking, sound leading the gust.
- Light shafts, drifting seeds and pollen in gaps.
- Mosquito and gnat clouds by damp hollows.
- Ground cover: ferns, moss, lingonberry, needles, game trails.
- Distant thunder and a passing summer shower (large).

## Lake — animals
- Fish rises with ripple rings: more variety.
- ★ Ducks with ducklings in a line, dabbing and diving.
- ★ Swan pair (куба) far out, never disturbed; card (sacred bird).
- Grebe diving and resurfacing elsewhere.
- ★ Heron / crane wading the shallows, slow strike.
- Muskrat V-wake crossing.
- Frogs at evening, plop on approach.
- Dragonflies and water striders by the reeds.

## Lake — acts and objects
- Stone skimming: against the lake's etiquette (`docs/actions.md`); maintainer to decide.
- Look into the water: fish shadows; card on lake fish (мунду, собо) and мунха, explained only.
- ★ Dugout / birch-bark boat (тыы) on the shore; card; sit-in later.
- Wash hands / splash at the edge.

## Lake — atmosphere
- ★ Morning mist burning off.
- ★ Swaying reeds and water lilies, pads moving in your wake.
- ★ Wind ripples and a better reflection (the lake reads flat).
- Lapping, reed rustle, distant loons.

## Both
- Day–night cycle or a chosen time of day: dawn mist and cuckoo, midday buzz, evening frogs and owl, white night.
- ★ Animal sightings logged as journal "seen" entries, found through the finder.

## Work (`docs/actions.md`)
- Rake the mown grass into бугул and build a stack (the scythe job stops at the swath).
- Dry the мунду on a сибиэ (хохту); carry the тымтай home.
- Milk the mares at the сэлэ (foals tethered) before the kymys is churned.
- Sew a тууйас or ыаҕас with the awl and horsehair (the тордуйа needs no sewing).
- Кии (dry dung) gathered for the түптэ.
- Own sounds for the quench and bark folding (they borrow `water-pour` and `ribbon`).

## Open items
- Loading: shader builds dominate; untried levers: building hidden things after the fade, smaller graphs, node-builder patches.
- Urasa bench hides read dark and sparse.
- Near trees cast no sun shadow (≈90 more draws).
- Far forest not hidden by haze (haze too thin).
- Balagan alcove curtain: vec3 colour + alphaTest, so it casts no shadow (`docs/models.md`).
- Choron: add the arch band (сарбынньах ойуу) beside the combed ribs, with a line in its card.
- Ornament motif names in Sakha (сүрэх ойуу, муос ойуу?): maintainer to confirm (`docs/patterns.md`).
- Key art: a higher or golden-light variant if wanted; the title overlaps the left haystacks at 720p.
- Kites are silent (no free recording).
