<p align="center">
  <a href="https://springfolk.itch.io/alaas"><img src="docs/img/banner.webp" width="100%" alt="Алаас: the summer homestead in the morning, the birch-bark urasa and the serge with its ribbons, under the taiga"></a>
</p>

<p align="center">
  <b>Киин Саха сирин алааһыгар сайылык</b><br>
  Step into a Sakha summer homestead in Central Yakutia. A little museum, and a little game.
</p>

<h3 align="center"><a href="https://springfolk.itch.io/alaas">▶&nbsp; Play on itch.io</a></h3>

<p align="center">
  Free, in your browser, on a computer or a phone. No account needed.<br>
  <sub>Doesn't load? <a href="https://springfolk.github.io/alaas-game/">Play it on GitHub Pages</a> instead.</sub>
</p>

<p align="center">
  <a href="https://springfolk.itch.io/alaas"><img src="docs/img/trailer.webp" width="100%" alt="The game in motion: the urasa across the meadow grass, the hearth fire inside, carved чороон cups, the serge and its explainer card, then the lake through the shore grass under the taiga"></a><br>
  <sub><a href="https://github.com/Springfolk/alaas-game/releases/download/v1.4.0/Alaas-trailer.mp4">Download the trailer with sound</a> (1080p, 53 MB)</sub>
</p>

An alaas is a round meadow with a lake, hidden in the taiga. Sakha families have kept horses and cattle in
such places for centuries, and every summer they moved to a homestead like this one. Walk through it, look at
anything that catches your eye and find out what it is, in Sakha, English or Russian.

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/img/serge.webp" alt="Three carved serge posts in the yard before the birch-bark urasa, the storehouse behind them"><br><sub>The yard and its serge, the hitching posts</sub></td>
    <td width="33%" align="center"><img src="docs/img/urasa-inside.webp" alt="Inside the urasa: the hearth frame with its fire, benches round the wall and the birch-bark cover on its poles"><br><sub>By the fire in the urasa</sub></td>
    <td width="33%" align="center"><img src="docs/img/evening.webp" alt="The sun going down behind the taiga, its light on the still lake"><br><sub>Evening on the lake</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/img/cranes.webp" alt="Two white cranes dancing in the meadow grass, one in the air with its black-tipped wings open"><br><sub>White cranes, dancing</sub></td>
    <td width="33%" align="center"><img src="docs/img/card.webp" alt="The birch-bark reading book open at the serge, its text in Sakha with two photographs"><br><sub>Every thing has its story</sub></td>
    <td width="33%" align="center"><img src="docs/img/journal.webp" alt="The journal open at its finds: pictures of what has been found, the rest in grey with a question mark"><br><sub>The journal keeps what you find</sub></td>
  </tr>
</table>

## What you can do
- **Look closer.** 62 things and ideas to discover, from the birch-bark urasa to the kymys cups, with 78 photographs and drawings.
- **Lend a hand.** Mow hay with a Sakha scythe, split firewood, set a fish trap, churn kymys, fold a birch-bark
  vessel, watch a knife being forged.
- **Be a good guest.** Feed the fire, share kymys with it, tie a ribbon on the serge, play the khomus. Sacred
  rites are explained, never turned into a game.
- **Wander.** Find nine hitching posts, solve the riddle each one holds, and ride between them.
- **Slow down.** Sit on a bench and let the day pass, or look for the white cranes. Whoever sees them dance will be happy.

## Controls
| Computer | |
|---|---|
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>, mouse | walk, look around |
| <kbd>Shift</kbd> · <kbd>Space</kbd> · <kbd>C</kbd> | run · jump or climb over · crouch |
| Left button · right button | do or use · put down |
| <kbd>E</kbd> | look closer, again to read more |
| <kbd>Tab</kbd> · <kbd>M</kbd> | journal · map |
| <kbd>L</kbd> · <kbd>H</kbd> · <kbd>P</kbd> | language · hide the interface · pause and settings |

**On a phone**, your left thumb walks and a drag anywhere else looks around. Buttons for everything else appear when you need them.

**A two-page guide to print or share** (PDF): [Сахалыы](docs/guide/alaas-guide-sah.pdf) · [English](docs/guide/alaas-guide-en.pdf) · [Русский](docs/guide/alaas-guide-ru.pdf)

## Play offline
- **Windows, macOS, Linux:** get the app from the [latest release](https://github.com/Springfolk/alaas-game/releases/latest).
  It isn't signed yet, so the first time choose right-click → Open on a Mac, or More info → Run anyway on Windows.
- **Phone or tablet:** open the [GitHub Pages version](https://springfolk.github.io/alaas-game/) and choose *Add to Home Screen* or
  *Install*. Open it once online, and after that it works without a connection.

<details>
<summary><b>It runs slowly, or not at all?</b></summary>
<br>

An up-to-date Chrome, Edge or Safari works best. The game uses WebGPU where the browser has it and WebGL 2 elsewhere,
and picks its quality to suit your device; you can lower it in the settings (<kbd>P</kbd>). Still stuck?
[Tell us](https://github.com/Springfolk/alaas-game/issues/new/choose) which device and browser you have.
</details>

## Help make it better
If you know Sakha life and something is wrong or missing, please say so: open an
[issue](https://github.com/Springfolk/alaas-game/issues/new/choose) or write to hello@springfolk.co. Corrections are credited.

Code is welcome too. The game is made with [three.js](https://threejs.org) and [Vite](https://vite.dev), and everything it
needs is in the repository (Node 20.19+ or 22.12+):

```sh
npm install
npm run dev        # http://127.0.0.1:5190
```

[`CONTRIBUTING.md`](CONTRIBUTING.md) has the checks and content rules, [`AGENTS.md`](AGENTS.md) a map of the docs. The newest
work is playable on the [canary build](https://springfolk.github.io/alaas-game/canary/).

## Credits and licences
Made by [Springfolk](https://springfolk.co), with AI assistance under human direction and review. The Sakha texts are written and
checked by hand, never machine-translated.

- **Code:** [MIT](LICENSE).
- **Texts and original art:** CC BY-SA 4.0.
- **Photographs, sounds, textures and fonts by others** keep their own free licences, listed with their authors in [`docs/credits.md`](docs/credits.md).
- **The Springfolk name and logo:** all rights reserved.
