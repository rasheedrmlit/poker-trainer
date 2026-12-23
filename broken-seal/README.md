# Malik and the Broken Seal

A 3D side-scrolling platformer for the browser. Ten chapters, seven kinds of creature and three bosses.
Each chapter returns one piece of the seal and hides three pages.
Everything on screen is sculpted in code and every sound is synthesised, so there are no art or audio files.

## Play

    npm start        # then open the address it prints

There is no build step. Any static file server works; opening `index.html` straight from disk does not, because browsers block modules there.

| | Keyboard | Gamepad |
|---|---|---|
| Run | Arrows or A / D | Stick or d-pad |
| Jump (hold for height) | Space, Up, W, Z | A |
| Throw yo-yo | X, J, K, Shift | X, B or right trigger |
| Drop through a book | Down + jump | Down + A |
| Pause, mute | Esc or P, M | Start |

On phones and tablets, touch buttons appear on their own.

## Files

- `js/sim.js`: all game rules (movement, ice, wind, flame vents, creatures, bosses). No drawing, runs in Node.
- `js/levels.js`: the ten chapters, built from short commands (`ground`, `crumb`, `slick`, `wind`, `jet`, `mover`, `foe`). Speeds and jump height are constants at the top of `sim.js`.
- `tools/hero.mjs`, `tools/foes.mjs`: Malik and the creatures, sculpted as smooth blended surfaces with skeletons.
- `js/models/`: the baked meshes. Generated; after changing a sculpt run `npm run sculpt` (or `node tools/bake.mjs goblin` for one).
- `js/toon.js`: anime shading, ink outlines, scarf and cape cloth. `js/faces.js`: the drawn faces and expressions.
- `js/hero.js`, `js/creatures.js`: how each figure moves. `js/props.js`: items and hazards.
- `js/scenery.js`: land, sky, and each place's colours (`THEMES`). `js/places.js`: what stands in the seven middle chapters.
- `js/view.js`: camera, lighting, particles. `js/audio.js`: effects and music.
- `vendor/`: three.js r180 (MIT).

## Test

    npm test

A search plays every chapter with the same buttons a person has. It fails if a chapter cannot be finished on one life, or if a hidden page is out of reach. Run it after editing a level. It takes about a minute and a half on four cores; `node --test test/chapter6.test.mjs` runs one chapter.
