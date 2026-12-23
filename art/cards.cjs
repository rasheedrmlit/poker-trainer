// Draws the deck: node art/cards.cjs <work dir>
// Full faces go to <work>/cards, small ones (index only) to <work>/cards as
// mini-*, and two large faces for the home picture to <work>/tmp.
// Then art/finish.py turns them into WebP. Court figures: art/courts, CC0.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const work = path.resolve(process.argv[2]);
const only = process.argv.slice(3);
const RED = '#c4122a', BLACK = '#15151a', NAVY = '#1d2f63', GOLD = '#dda32b';
const W = 250, H = 350;

// Index letters are strokes, in the squared style of printed cards.
const RANK = {
  A: 'M-270 460L-110 460M-200 450L0 -460L200 450M110 460L270 460M-120 130L120 130',
  2: 'M-225 -225C-245 -265 -200 -460 0 -460C 200 -460 225 -325 225 -225C225 -25 -225 160 -225 460L225 460L225 300',
  3: 'M-250 -320L-250 -460L200 -460L-110 -80C-100 -90 -50 -120 0 -120C200 -120 250 0 250 150C250 350 170 460 -30 460C-230 460 -260 300 -260 300',
  4: 'M50 460L250 460M150 460L150 -460L-300 175L-300 200L270 200',
  5: 'M170 -460L-175 -460L-210 -115C-210 -115 -200 -200 0 -200C100 -200 255 -80 255 120C255 320 180 460 -20 460C-220 460 -255 285 -255 285',
  6: 'M-250 100A250 250 0 0 1 250 100L250 210A250 250 0 0 1 -250 210L-250 -210A250 250 0 0 1 0 -460C150 -460 180 -400 200 -375',
  7: 'M-265 -320L-265 -460L265 -460C135 -200 -90 100 -90 460',
  8: 'M-1 -50A205 205 0 1 1 1 -50L-1 -50A255 255 0 1 0 1 -50Z',
  9: 'M250 -100A250 250 0 0 1 -250 -100L-250 -210A250 250 0 0 1 250 -210L250 210A250 250 0 0 1 0 460C-150 460 -180 400 -200 375',
  T: 'M-260 460L-260 -460M-50 0L-50 -310A150 150 0 0 1 250 -310L250 310A150 150 0 0 1 -50 310Z',
  J: 'M50 -460L250 -460M150 -460L150 250A100 100 0 0 1 -250 250L-250 220',
  Q: 'M-260 100C40 100 -40 460 260 460M-175 0L-175 -285A175 175 0 0 1 175 -285L175 285A175 175 0 0 1 -175 285Z',
  K: 'M-285 -460L-85 -460M-185 -460L-185 460M-285 460L-85 460M85 -460L285 -460M185 -440L-170 155M85 460L285 460M185 440L-10 -70'
};
const SUIT = {
  s: 'M0 -500C100 -250 355 -100 355 185A150 150 0 0 1 55 185A10 10 0 0 0 35 185C35 385 85 400 130 500L-130 500C-85 400 -35 385 -35 185A10 10 0 0 0 -55 185A150 150 0 0 1 -355 185C-355 -100 -100 -250 0 -500Z',
  h: 'M0 -300C0 -400 100 -500 200 -500C300 -500 400 -400 400 -250C400 0 0 400 0 500C0 400 -400 0 -400 -250C-400 -400 -300 -500 -200 -500C-100 -500 0 -400 0 -300Z',
  d: 'M-400 0C-350 0 0 -450 0 -500C0 -450 350 0 400 0C350 0 0 450 0 500C0 450 -350 0 -400 0Z',
  c: 'M30 150C35 385 85 400 130 500L-130 500C-85 400 -35 385 -30 150A10 10 0 0 0 -50 150A210 210 0 1 1 -124 -51A10 10 0 0 0 -110 -65A230 230 0 1 1 110 -65A10 10 0 0 0 124 -51A210 210 0 1 1 50 150A10 10 0 0 0 30 150Z'
};
const RANKS = Object.keys(RANK).sort();
const ink = suit => (suit === 'h' || suit === 'd' ? RED : BLACK);

const pip = (suit, x, y, size, flip) =>
  `<path d="${SUIT[suit]}" fill="${ink(suit)}" transform="translate(${x} ${y}) scale(${(flip ? -1 : 1) * size / 1000})"/>`;
const letter = (rank, suit, x, y, height, weight) =>
  `<path d="${RANK[rank]}" fill="none" stroke="${ink(suit)}" stroke-width="${weight}" stroke-linecap="square" stroke-miterlimit="1.5"
    transform="translate(${x} ${y}) scale(${height / 1000})"/>`;
const twice = art => art + `<g transform="rotate(180 ${W / 2} ${H / 2})">${art}</g>`;

// Rows are fractions of the way down the pip area; 0.5 and above are mirrored below.
const L = 98, R = 152, M = 125, TOP = 68, BOTTOM = 282;
const at = f => TOP + (BOTTOM - TOP) * f;
const PIPS = {
  2: [[M, 0], [M, 1]], 3: [[M, 0], [M, 0.5], [M, 1]],
  4: [[L, 0], [R, 0], [L, 1], [R, 1]],
  5: [[L, 0], [R, 0], [M, 0.5], [L, 1], [R, 1]],
  6: [[L, 0], [R, 0], [L, 0.5], [R, 0.5], [L, 1], [R, 1]],
  7: [[L, 0], [R, 0], [M, 0.25], [L, 0.5], [R, 0.5], [L, 1], [R, 1]],
  8: [[L, 0], [R, 0], [M, 0.25], [L, 0.5], [R, 0.5], [M, 0.75], [L, 1], [R, 1]],
  9: [[L, 0], [R, 0], [L, 1 / 3], [R, 1 / 3], [M, 0.5], [L, 2 / 3], [R, 2 / 3], [L, 1], [R, 1]],
  T: [[L, 0], [R, 0], [M, 1 / 6], [L, 1 / 3], [R, 1 / 3], [L, 2 / 3], [R, 2 / 3], [M, 5 / 6], [L, 1], [R, 1]]
};

function court(rank, suit) {
  const svg = fs.readFileSync(path.join(__dirname, 'courts', `${rank}${suit.toUpperCase()}.svg`), 'utf8');
  const inner = svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>'))
    .replace(/<rect width="239"[^>]*><\/rect>/, '')                 // its own card outline
    .replace(/<use xlink:href="#[SV][SHDC][JQK]"[^>]*><\/use>/g, '') // its own small index and pips
    .replace(/#44F/g, NAVY).replace(/#FC4/g, GOLD).replace(/"red"/g, `"${RED}"`).replace(/"black"/g, `"${BLACK}"`);
  const w = 164, h = 260;
  return `<svg x="${(W - w) / 2}" y="${(H - h) / 2}" width="${w}" height="${h}" viewBox="-82.4 -130.4 164.8 260.8" preserveAspectRatio="none">${inner}</svg>`;
}

function face(rank, suit) {
  const index = letter(rank, suit, 37, 55, 76, 128) + pip(suit, 37, 124, 48);
  if ('JQK'.includes(rank)) {
    const clear = '<path d="M0 0H70V148Q70 154 64 154H0Z" fill="#fff"/>';
    return court(rank, suit) + twice(clear + index);
  }
  if (rank === 'A') {
    const spade = suit === 's' ? `<g transform="translate(125 175)"><path d="${SUIT.s}" transform="translate(0 2) scale(.128)" fill="none" stroke="#fff" stroke-width="22"/>
      <path d="${SUIT.s}" transform="translate(0 6) scale(.058)" fill="#fff"/></g>` : '';
    return twice(index) + pip(suit, 125, 175, suit === 's' ? 158 : 118) + spade;
  }
  return twice(index) + PIPS[rank].map(([x, f]) => pip(suit, x, at(f), 43, f > 0.5)).join('');
}

// The same deck with a magnum index, for cards too small to show a picture.
const mini = (rank, suit) => twice(letter(rank, suit, 62, 78, 122, 142) + pip(suit, 62, 184, 76));

const BACK = `<defs><pattern id="p" width="32" height="32" patternUnits="userSpaceOnUse" x="13" y="15">
    <path d="M16 0L32 16 16 32 0 16Z" fill="none" stroke="#fff" stroke-width="2.4"/>
    <path d="M16 11L21 16 16 21 11 16Z" fill="#fff"/></pattern></defs>
  <rect x="13" y="13" width="224" height="324" rx="7" fill="#9c1226"/>
  <rect x="13" y="13" width="224" height="324" rx="7" fill="url(#p)"/>
  <rect x="13" y="13" width="224" height="324" rx="7" fill="none" stroke="#9c1226" stroke-width="5"/>`;

(async () => {
  const browser = await chromium.launch();
  const out = path.join(work, 'cards');
  fs.mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1000, height: 1400 } });
  const draw = async (art, width, file) => {
    await page.setViewportSize({ width, height: Math.round(width * 1.4) });
    await page.setContent(`<style>body{margin:0;background:#fff}svg{display:block}</style>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${width}" height="${Math.round(width * 1.4)}">${art}</svg>`);
    await page.screenshot({ path: file });
  };
  for (const suit of 'shdc') {
    for (const rank of RANKS) {
      if (only.length && !only.includes(rank + suit)) continue;
      await draw(face(rank, suit), 300, path.join(out, `card-${rank}${suit}.png`));
      await draw(mini(rank, suit), 130, path.join(out, `mini-${rank}${suit}.png`));
    }
  }
  await draw(BACK, 200, path.join(out, 'card-back.png'));
  await draw(face('A', 's'), 1000, path.join(work, 'tmp', 'card-As.png'));
  await draw(face('K', 'h'), 1000, path.join(work, 'tmp', 'card-Kh.png'));
  await browser.close();
})();
