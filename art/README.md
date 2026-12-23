# Artwork

The table, chips, buttons, medallions and home picture are 3D renders. The
images the game ships are in `client/src/assets/art`; nothing here runs in
production. To change them, install Python 3.11 with `bpy==4.5.*` and `pillow`,
prepare a work directory, then:

    node art/cards.cjs <work>                 # card faces for the home picture (needs Playwright)
    python art/render.py <work> table         # also: chips, buttons, medallions, floor, hero
    python art/finish.py <work>               # tints the table per felt theme, writes WebP

Add `--draft` to a render for a quick half-size preview. `<work>/tmp` must hold:

- `bodoni.ttf` and `barlow.ttf`: Bodoni Moda Bold and Barlow Condensed Bold (SIL OFL)
- one 512x512 SVG per medallion, named as in `ENAMEL` in `render.py`

Felt colours come from `client/src/utils/feltThemes.js`. After adding a theme
there, run `finish.py` again so that it gets its table images.

## Credits

Medallion emblems are from [game-icons.net](https://game-icons.net) by Lorc,
Delapouite and contributors, licensed
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/): cyborg-face,
tiger-head, tortoise, beer-stein, eagle-head, burning-skull, stone-tower,
fox-head, phone, shark-bite, spades, queen-crown. They were extruded and
rendered in gold.
