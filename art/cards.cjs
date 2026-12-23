// Draws the cards used in the home picture: node art/cards.cjs <work dir>
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const out = path.resolve(process.argv[2], 'tmp');
const source = fs.readFileSync(path.join(__dirname, '../client/src/components/Suit.jsx'), 'utf8');
const pip = suit => source.match(new RegExp(`${suit}: '([^']+)'`))[1];
const font = fs.readFileSync(path.join(__dirname, '../client/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2')).toString('base64');
const W = 1000;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: W * 1.4 } });
  for (const [rank, suit, color] of [['A', 's', '#14161c'], ['K', 's', '#14161c']]) {
    const svg = (size, style) => `<svg viewBox="0 0 100 100" width="${size}" height="${size}" fill="${color}" style="${style}"><path d="${pip(suit)}"/></svg>`;
    await page.setContent(`<style>@font-face{font-family:B;src:url(data:font/woff2;base64,${font})}body{margin:0;background:#fbf7ee;color:${color};font-family:B}</style>
      <div style="position:absolute;top:${W * 0.03}px;left:${W * 0.07}px;width:${W * 0.4}px;display:flex;flex-direction:column;align-items:center">
        <span style="font-size:${W * 0.62}px;line-height:.96">${rank}</span>${svg(W * 0.27, '')}</div>
      ${svg(W * 0.56, `position:absolute;right:${W * 0.06}px;bottom:${W * 0.07}px`)}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, `card-${rank}${suit}.png`) });
  }
  await browser.close();
})();
