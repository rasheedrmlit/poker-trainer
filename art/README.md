# Artwork

The table, chips, buttons, trophies and home picture are 3D renders; the cards are drawn. The
images the game ships are in `client/src/assets/art`; nothing here runs in
production. To change them, install Python 3.11 with `bpy==4.5.*` and `pillow`,
prepare a work directory, then:

    node art/cards.cjs <work>                 # the deck, and faces for the home picture (needs Playwright)
    python art/render.py <work> table         # also: chips, buttons, floor, hero, trophies
    python art/finish.py <work>               # tints the table per felt theme, writes WebP

Add `--draft` to a render for a quick half-size preview. `<work>/tmp` must hold
`bodoni.ttf` and `barlow.ttf`: Bodoni Moda Bold and Barlow Condensed Bold (SIL OFL).

Felt colours come from `client/src/utils/feltThemes.js`. After adding a theme
there, run `finish.py` again so that it gets its table images.

## Credits

Court figures in `courts/` are by Adrian Kennard (https://www.me.uk/cards/),
released as CC0, as are the shapes of the index letters and suits in
`cards.cjs`. They were recoloured and reset with a jumbo index.
