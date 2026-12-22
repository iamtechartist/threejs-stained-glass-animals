# Stained Glass Animals (three.js)

A ruined cathedral at sunset, its floor under water. The rose window breaks into panes, the panes fly together into a stag, and the stag leaps down the hall. A fox, a hare, a heron and a flock of swallows, all made of leaded glass, are already there.

## [See it live in your browser →](https://iamtechartist.github.io/threejs-stained-glass-animals/)

Nothing to install. Open the link and press Enter (or Enter without sound).

[![A stag made of stained glass leaps from a glowing rose window across a ruined, flooded cathedral at sunset, above a glass heron, fox and hare. Click to see it live.](docs/preview.jpg)](https://iamtechartist.github.io/threejs-stained-glass-animals/)

MIT License · by [Techartist](https://iamtechartist.com/)

## Controls

- **Hall, Nave, Water, Above, Tour** (or keys `1` to `5`): the five views. Tour goes round the hall by itself.
- **Drag** to look around, scroll or pinch to move closer.
- **Stag** (or `S`): call the stag out of the rose window.
- **Click or tap the water** to send rings across it.
- **Sound button** (or `M`): sound on and off.

Add `?skip` to the address to go straight in without the loading screen, with the sound off.

## How it works

- **The light** (`src/light.js`): the sun stands behind the rose window, so the color of the light at any point is read from a picture of that wall as the sun sees it. Each animal also throws moving patches of its own panes on the floor and walls.
- **The glass** (`src/mats.js`): every pane has its own tint, tilt and thickness, held in raised lead that turns gold when the light is behind it.
- **The stag** (`src/stag.js`): its body is cut along the lead into 1,377 panes. They lift off the rose, fly together, and come apart again into the far window.
- **The other animals** (`src/animals.js`): each one travels exactly one stride for each turn of its walk cycle, so its feet stay where they land and tell the water where to ripple.
- **The water** (`src/water.js`): a mirror picture of the hall, the lit stones underneath, and a small wave simulation that anything touching the water disturbs.
- **The air** (`src/post.js`): a march through the dusty air gathers the same colored light, which gives the shafts from the windows.
- **The sea outside** (`src/outside.js`) and **the plants** (`src/flora.js`): built in code as real geometry.
- **The sound** (`src/sound.js`): made in code with Web Audio. Every footfall on the water rings a small glass bell.

## Run it

```
npm install
npm run dev        # http://localhost:5173
npm run build      # static files in dist/
```

It needs Node 20.19 or newer. It uses three.js 0.188 and Vite, and nothing else. It runs on WebGL 2, so any current browser will do.

## Credits

The animals and the stone pieces were modeled in Tripo. The fox, hare, heron and stag were rigged and animated in Blender.

## License

MIT, see [LICENSE](LICENSE). It covers the code, the 3D models and the textures: use them, change them and ship them, in personal or commercial work. Keep the license file with any copy you pass on.

The Techartist name and logo (the loading screen in `index.html` and the icons in `public/`) are not part of the license. Put your own in before you publish something built on this.
