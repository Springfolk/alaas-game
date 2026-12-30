# Release

| Where | What | How |
|---|---|---|
| [springfolk.itch.io/alaas](https://springfolk.itch.io/alaas) | the main address | `npm run itch`, by hand |
| [GitHub Pages](https://springfolk.github.io/alaas-game/) | the fallback, and `canary/` | on every push (`.github/workflows/pages.yml`) |
| [GitHub releases](https://github.com/Springfolk/alaas-game/releases) | desktop installers | `npm run desktop`, by hand |

1. `npm version <v> --no-git-tag-version` on `canary`, then a PR `canary` → `main`; once merged, `git push origin origin/main:canary` (after a fetch) so that `canary` has the merge commit.
2. On `main`: `npm run desktop`, then `gh release create v<v> --draft`, upload `desktop/out/Alaas-<v>-*.{dmg,exe,AppImage}`, publish.
3. On `main`: `npm run itch`.

## itch.io
- `npm run itch` builds with relative paths (itch.io serves the game from a changing folder) into `.cache/itch` and pushes it with [butler](https://itch.io/docs/butler/) to `springfolk/alaas:html5`, the version from `package.json`. `npm run itch -- --dry-run` lists the files, sends nothing.
- Needs butler on the `PATH`, signed in once: `butler login`.
- The first push makes a new upload: on the *Edit game* page tick "This file will be played in the browser" for it and remove the old ZIP.
- itch.io has no API for the page itself: description, pictures, tags and embed options are edited on the site; its pictures: `docs/img/itch/` (`cover.jpg` the cover, `wide.jpg` the wide cover, `logo.png` the logo), the social image `public/og.jpg`. The trailer's YouTube thumbnail: `docs/img/youtube-thumbnail.jpg` (`wide.jpg` cropped to 16:9).
- Limits for a browser game: 1000 files, folders counted (`FEW_FILES`: the code in one file, the phones' first textures in another; the tool stops over the limit), 500 MB unpacked, 200 MB a file.
- Progress on itch.io and on GitHub Pages is separate (`localStorage` is per address).
