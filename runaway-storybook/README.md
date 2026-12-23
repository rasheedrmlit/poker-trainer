# Malik's Runaway Storybook

A 3D side-scrolling platformer for the browser. Three chapters, five kinds of creature and a dragon.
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

- `js/sim.js`: all game rules (movement, creatures, the dragon). No drawing, runs in Node.
- `js/levels.js`: the three chapters. Speeds and jump height are constants at the top of `sim.js`.
- `tools/hero.mjs`, `tools/foes.mjs`: Malik and the creatures, sculpted as smooth blended surfaces with skeletons.
- `js/models/`: the baked meshes. Generated; after changing a sculpt run `npm run sculpt` (or `node tools/bake.mjs goblin` for one).
- `js/toon.js`: anime shading, ink outlines, scarf and cape cloth. `js/faces.js`: the drawn faces and expressions.
- `js/hero.js`, `js/creatures.js`: how each figure moves. `js/props.js`, `js/scenery.js`: items and the three worlds.
- `js/view.js`: camera, lighting, particles. `js/audio.js`: effects and music.
- `vendor/`: three.js r180 (MIT).

## Test

    npm test

A search plays every chapter with the same buttons a person has. It fails if a chapter cannot be finished on one life, or if a hidden page is out of reach. Run it after editing a level.
