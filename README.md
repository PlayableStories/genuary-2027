# Genuary 2027

William Wong's artworks for [Genuary](https://genuary.art/) 2027, a month of creative coding with one theme for each day of January.

- **Website:** https://playablestories.github.io/genuary-2027/
- **Official Genuary website:** https://genuary.art/
- **Official themes:** https://genuary.art/themes

## Add and publish a day

These steps use day 1. You only touch that day's folder and its entry in `data/entries.json`.

1. Start the preview with `node scripts/serve.mjs`.
2. Copy the example into the day's folder, or write your own `sketch.js`:
   ```sh
   cp templates/entry/sketch.js days/01/sketch.js
   ```
3. Open http://localhost:8027/genuary-2027/days/01/?preview and refresh as you work. `?preview` shows work that isn't published yet.
4. Put images, sounds and other files in `days/01/assets/`.
5. Save a thumbnail as `days/01/thumbnail.png` ([how](#thumbnails)).
6. Fill in the day's entry in `data/entries.json` and set its `status` to `published`.
7. Commit and push to `main`. The homepage, the day's page and the table below update themselves.

Use the `in-progress` status to mark a day you have started. The public page then says "Work in progress". Anyone who adds `?preview` to the address can see unfinished work, and the code is public too.

## Run it locally

You need [Node.js](https://nodejs.org/) 14.16 or later. There is nothing to install.

```sh
git clone https://github.com/PlayableStories/genuary-2027.git
cd genuary-2027
git config core.hooksPath .githooks   # once per clone
node scripts/serve.mjs
```

Then open http://localhost:8027/genuary-2027/. The preview rebuilds pages when you save `entries.json`.

To test on a phone, start it with `node scripts/serve.mjs --lan` and open the address it prints, with the phone on the same Wi-Fi. Anyone on that network can open the preview while it runs.

`node scripts/build.mjs` builds once and reports mistakes such as a missing thumbnail. The commit hook runs it for you, and GitHub runs it again before deploying. Don't edit any `index.html` by hand, because the build replaces it.

## Structure

```
index.html              Homepage (generated)
data/entries.json       Themes, credits and details for every day
data/site.json          Site title, introduction and addresses
days/01/ to days/31/
  index.html            The day's page (generated)
  sketch.js             The artwork
  style.css             Styles for this day only
  assets/               Files for this day only
templates/entry/        Working example to copy from
assets/                 Shared interface styles and scripts
scripts/build.mjs       Generates the pages and the table below
scripts/serve.mjs       Local preview
```

## Entry details

Every entry has `day`, `date`, `theme`, `credit`, `themeUrl`, `title`, `description`, `technologies`, `thumbnail`, `status` and `interactive`. The build also understands these optional fields:

- `statement`: artist's statement. Use a list of strings for several paragraphs.
- `instructions`: how to interact with the work.
- `thumbnailAlt`: describes the thumbnail for people who can't see it.
- `seed`: a number that fixes the first version visitors see.
- `controls`: limits the buttons shown. Choose from `playpause`, `restart`, `save`, `fullscreen` and `hide-ui`. Without it, every button the work supports appears. Use `[]` for none. Fullscreen opens with the interface hidden, as long as `hide-ui` is available.
- `display`: how the work is shown.

```json
"display": {
  "type": "module",
  "aspectRatio": "16 / 9",
  "background": "#000000",
  "fit": "contained"
}
```

`fit` can also be `full-bleed`, which fills the window and ignores the aspect ratio. `type` is one of:

- `module` (default): loads `sketch.js`.
- `iframe`: loads a complete page of your own, `artwork.html`. Add `"allow": "microphone"` or similar if it needs permissions. Play/pause and Save PNG aren't available.
- `media`: shows images or videos, for work made away from the screen:
  ```json
  "display": {
    "type": "media",
    "media": [
      { "type": "image", "src": "assets/photo.jpg", "alt": "Describe the photo" },
      { "type": "video", "src": "assets/film.mp4", "alt": "Describe the video" }
    ]
  }
  ```

### Artwork size

The artwork has a 16:9 frame unless you set `display.aspectRatio`, for example to `"1 / 1"` or `"9 / 16"`. It has no fixed pixel size: it grows to the largest size that fits the window with its controls and the bottom bar, and `sketch.js` receives the result as `width` and `height`. A 16:9 work is about 1354 × 761 in a 1440 × 900 window and 343 × 193 on a 375-pixel-wide phone. Save PNG uses the screen's density, up to twice those sizes.

Until a day is published, its page shows a labelled placeholder: a 1920 × 1080 generative sketch of the day number, from `assets/js/placeholder.js`. Setting the status to `published` replaces it with the artwork.

## Choosing a tool

You can use almost anything that runs in a browser, and each day can use something different.

| Tool | Good for |
| --- | --- |
| Canvas 2D (built in) | Drawing, patterns, pixels |
| [p5.js](https://p5js.org/) | Quick sketches, beginner-friendly |
| [Three.js](https://threejs.org/) | 3D scenes |
| GLSL / WebGL | Shaders, rich animated textures |
| SVG | Crisp line work, plotter files |
| Web Audio API | Sound and instruments |
| [Strudel](https://strudel.cc/) | Live-coded music |
| Photos or video | Work made away from the screen |

There are three ways to add a work, set by `display.type` in [Entry details](#entry-details):

- **`sketch.js`** is the usual way. Canvas, p5.js, Three.js, shaders, SVG and audio all fit here.
- **`artwork.html`** is a complete web page of your own. It suits Strudel, existing projects and web exports from other tools.
- **Images or video** are listed in `data/entries.json` and need no code.

Load libraries from a web address inside the day's sketch, as the examples below do, so there is nothing to install. If a tool needs a build step, such as React or TypeScript, build it first and put the finished files in the day's folder.

## Writing a sketch

`sketch.js` exports one function. It can be `async`. It receives:

- `container`, `width`, `height`, `pixelRatio`: where to draw, and its size.
- `seed`, `random()`, `createRandom(seed)`: repeatable random numbers. Regenerate puts the seed in the page address, so a version can be shared.
- `reducedMotion`: true if the visitor asked for less motion. Works with play and pause start paused for them.
- `signal`: pass it to `addEventListener` and the listener is removed for you.
- `announce(text)`: tells screen reader users about a change.

It returns an object with any of these, all optional:

- `play()` and `pause()`: start and stop the animation.
- `snapshot()`: return the canvas, or an image `Blob`, to save.
- `resize({ width, height, pixelRatio })`: called when the space changes.
- `destroy()`: stop loops and free resources. Called before a restart.

### Buttons

The page draws the buttons under the artwork. It decides which to show from what your sketch returns:

| Button | Appears | When pressed |
| --- | --- | --- |
| Regenerate | Always | Runs `create()` again with a new seed |
| Play/Pause | If you return both `play` and `pause` | Calls `pause()` or `play()` |
| Save PNG | If you return `snapshot` | Downloads the picture as a PNG |
| Fullscreen | If the browser allows it (iPhones don't) | Fills the screen |
| Hide interface | Always | Leaves only the artwork |

This small sketch gets Regenerate and Save PNG:

```js
export default function create({ container, width, height, random }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  container.append(canvas);

  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 200; i += 1) {
    ctx.fillRect(random() * width, random() * height, 8, 8);
  }

  return { snapshot: () => canvas };
}
```

Use the `random()` you are given instead of `Math.random()`. Each press of Regenerate then makes a new version and puts its seed in the page address, such as `?seed=42`, so anyone with that link gets the same random numbers. Without any randomness, Regenerate just restarts the sketch.

To show fewer buttons, list the ones you want in the day's `controls`. Regenerate is called `restart` there:

```json
"controls": ["save", "fullscreen", "hide-ui"]
```

### Sound

Start audio only from a click, tap or key press, as the example does.

### p5.js

Use p5's instance mode and load it inside the sketch, so only that day downloads it:

```js
import p5 from 'https://cdn.jsdelivr.net/npm/p5@2.4.0/lib/p5.esm.min.js';

export default function create({ container, width, height, seed }) {
  const sketch = new p5((p) => {
    p.setup = () => {
      p.createCanvas(width, height);
      p.randomSeed(seed);
      p.noiseSeed(seed);
    };
    p.draw = () => {
      p.background(255);
      p.circle(p.mouseX, p.mouseY, 80);
    };
  }, container);

  return {
    play: () => sketch.loop(),
    pause: () => sketch.noLoop(),
    resize: (size) => sketch.resizeCanvas(size.width, size.height),
    snapshot: () => container.querySelector('canvas'),
    destroy: () => sketch.remove(),
  };
}
```

In some browser languages, including UK English, p5 2.4.0 logs two 404 errors while looking for translated error messages. They don't affect the sketch.

### Three.js

```js
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js';

export default function create({ container, width, height, pixelRatio }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.z = 4;
  const geometry = new THREE.BoxGeometry();
  const material = new THREE.MeshNormalMaterial();
  const cube = new THREE.Mesh(geometry, material);
  scene.add(cube);
  container.append(renderer.domElement);

  const draw = () => renderer.render(scene, camera);
  const tick = () => { cube.rotation.y += 0.01; draw(); };
  const resize = (size) => {
    renderer.setPixelRatio(size.pixelRatio);
    renderer.setSize(size.width, size.height);
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    draw();
  };
  resize({ width, height, pixelRatio });
  const play = () => renderer.setAnimationLoop(tick);
  const pause = () => renderer.setAnimationLoop(null);
  play();

  return {
    play, pause, resize,
    snapshot: () => { draw(); return renderer.domElement; },
    destroy() { pause(); geometry.dispose(); material.dispose(); renderer.dispose(); },
  };
}
```

Keep the version number in the address, so a library update can't change a finished work.

## Thumbnails

Use the artwork's own PNG or JPG in any shape. The gallery crops it to a square around the centre, and the file itself stays as it is. It is also used for link previews on social media.

1. Open the day's page and press **Save PNG**, or take a screenshot.
2. Save the file as `days/01/thumbnail.png`.
3. Set `"thumbnail": "thumbnail.png"` in the day's entry.

Aim for at least 800 pixels on the shorter side. If the centre isn't the best part, crop the picture to a square yourself first.

## Entries

<!-- entries:start -->
| Day | Theme | Artwork | Status | Page | Code |
| --- | --- | --- | --- | --- | --- |
| 01 | No AI could do this. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/01/) | [Source](days/01/) |
| 02 | Y2K. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/02/) | [Source](days/02/) |
| 03 | A new tool in the toolbox. Take advantage of this day to learn a new technique. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/03/) | [Source](days/03/) |
| 04 | Pointillism. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/04/) | [Source](days/04/) |
| 05 | City map. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/05/) | [Source](days/05/) |
| 06 | Let nature finish it. Let natural forces determine the final result. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/06/) | [Source](days/06/) |
| 07 | Dialogue. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/07/) | [Source](days/07/) |
| 08 | Sol LeWitt would NEVER. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/08/) | [Source](days/08/) |
| 09 | Make an instrument. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/09/) | [Source](days/09/) |
| 10 | Single line. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/10/) | [Source](days/10/) |
| 11 | A pattern with a secret. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/11/) | [Source](days/11/) |
| 12 | Infinite scroll. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/12/) | [Source](days/12/) |
| 13 | Human-powered randomness. All randomness must come from human actions. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/13/) | [Source](days/13/) |
| 14 | Ancient technology. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/14/) | [Source](days/14/) |
| 15 | Pixel sorting. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/15/) | [Source](days/15/) |
| 16 | No screen. Make something that doesn’t output on a screen. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/16/) | [Source](days/16/) |
| 17 | Two different systems meet. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/17/) | [Source](days/17/) |
| 18 | Road network. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/18/) | [Source](days/18/) |
| 19 | Ignore all previous instructions. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/19/) | [Source](days/19/) |
| 20 | ASCII. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/20/) | [Source](days/20/) |
| 21 | A slice of 3D. A 2D slice or cross section of some 3D thing. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/21/) | [Source](days/21/) |
| 22 | Things I don’t understand. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/22/) | [Source](days/22/) |
| 23 | Strudel.cc. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/23/) | [Source](days/23/) |
| 24 | GRAV (Groupe de Recherche d’Art Visuel). |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/24/) | [Source](days/24/) |
| 25 | Airport carpets. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/25/) | [Source](days/25/) |
| 26 | Fast and slow things share one space. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/26/) | [Source](days/26/) |
| 27 | Off the grid. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/27/) | [Source](days/27/) |
| 28 | Moving lines. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/28/) | [Source](days/28/) |
| 29 | Sculpting code. Create a work where the source code is the artwork itself. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/29/) | [Source](days/29/) |
| 30 | A copy of a copy of a copy. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/30/) | [Source](days/30/) |
| 31 | End of the world. |  | pending | [Live](https://playablestories.github.io/genuary-2027/days/31/) | [Source](days/31/) |
<!-- entries:end -->

## Rights

The artworks are © William Wong, all rights reserved. No licence has been granted for them. The themes belong to their Genuary contributors, who are credited on each page.
