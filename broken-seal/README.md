# Malik and the Broken Seal

A 3D side-scrolling platformer for the browser. Ten chapters, seven kinds of creature, six shooting power-ups and a different boss at the end of every chapter.
Each chapter returns one piece of the seal and hides three pages.
Everything on screen is sculpted in code and every sound is synthesised, so there are no art or audio files.

## Play

    npm start        # then open the address it prints

There is no build step. Any static file server works; opening `index.html` straight from disk does not, because browsers block modules there.

| | Keyboard | Gamepad |
|---|---|---|
| Run | Arrows or A / D | Stick or d-pad |
| Jump (hold for height) | Space, Up, W, Z | A |
| Throw yo-yo; hold to keep firing a power-up | X, J, K, Shift | X, B or right trigger |
| Drop through a book | Down + jump | Down + A |
| Pause, mute | Esc or P, M | Start |

On phones and tablets, touch buttons appear on their own.

Power-ups come out of the star boxes. Malik holds one at a time, picking up another swaps it, and a hit costs the power before it costs a heart.

| Power | What it does |
|---|---|
| Comet | Quick shots, straight ahead |
| Ember | Fireballs that bounce and burst |
| Frost | Freezes creatures solid; the next hit shatters them |
| Storm | Lightning that goes through everything, shields too |
| Gale | Three wind blades that also cut enemy shots |
| Moon | Crescents that seek out the nearest creature |

A stomp or the yo-yo takes two points off a boss, a shot takes one. There is always a power-up box at the arena gate, and it refills after a lost life.

## Files

- `js/sim.js`: all game rules (movement, ice, wind, flame vents, creatures, weapons, bosses). No drawing, runs in Node.
- `js/levels.js`: the ten chapters, built from short commands (`ground`, `crumb`, `slick`, `wind`, `jet`, `mover`, `foe`, and `den` for a boss arena). Speeds and jump height are constants at the top of `sim.js`.
- `tools/hero.mjs`, `tools/foes.mjs`, `tools/bosses.mjs`: Malik, the creatures and the bosses, sculpted as smooth blended surfaces with skeletons.
- `js/models/`: the baked meshes. Generated; after changing a sculpt run `npm run sculpt` (or `node tools/bake.mjs yeti` for one).
- `js/toon.js`: anime shading, ink outlines, scarf and cape cloth. `js/faces.js`: the drawn faces and expressions.
- `js/hero.js`, `js/creatures.js`, `js/bosses.js`: how each figure moves. `js/props.js`: items, shots and hazards.
- `js/scenery.js`: land, sky, and each place's colours (`THEMES`). `js/places.js`: what stands in the seven middle chapters. `js/dens.js`: the landmark in each boss arena.
- `js/view.js`: camera, lighting, particles. `js/audio.js`: effects and music.
- `vendor/`: three.js r180 (MIT).

## Test

    npm test

A search plays every chapter with the same buttons a person has. It fails if a chapter cannot be finished on one life, or if a hidden page is out of reach. Run it after editing a level. It takes about a minute and a half on four cores; `node --test test/chapter6.test.mjs` runs one chapter.
