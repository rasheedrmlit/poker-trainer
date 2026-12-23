// Faces are drawn, as in animation: one sheet per expression, wrapped onto the head.
import * as THREE from 'three';
const W = 1024, H = 640;
const cache = {};
function sheet(key, draw) {
  if (cache[key]) return cache[key]; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return (cache[key] = t);
}
const both = (g, cx, dx, y, f) => { for (const s of [-1, 1]) { g.save(); g.translate(cx + s * dx, y); g.scale(s, 1); f(g, s); g.restore(); } };
const shape = (g, col, f) => { g.beginPath(); f(g); g.fillStyle = col; g.fill(); };

// One eye, drawn for the viewer's right side; the other is mirrored. +x is outward.
function eye(g, s, o) {
  const { w = 84, h = 102, iris = ['#2a0f08', '#8a3f12', '#ffb23c'], look = 0, open = 1, fierce = 0 } = o, top = -h * open, bot = h * 0.62;
  const outline = (q) => { q.moveTo(-w, 14 + fierce * 6); q.bezierCurveTo(-w * 0.82, top * 0.86 + fierce * 34, -w * 0.2, top + fierce * 16, w * 0.28, top * 0.99); q.bezierCurveTo(w * 0.78, top * 0.92, w * 1.02, top * 0.45, w * 1.05, -8); q.bezierCurveTo(w * 0.98, bot * 0.62, w * 0.52, bot, 0, bot); q.bezierCurveTo(-w * 0.5, bot * 0.98, -w * 0.9, bot * 0.6, -w, 14 + fierce * 6); };
  g.save(); g.beginPath(); outline(g); g.fillStyle = '#fffdf8'; g.fill(); g.clip();
  const ix = (o.dx ?? -4) + look * s, iy = -12, rx = w * 0.62, ry = h * 0.72, q = g.createLinearGradient(0, iy - ry, 0, iy + ry); q.addColorStop(0, iris[0]); q.addColorStop(0.42, iris[1]); q.addColorStop(1, iris[2]);
  shape(g, '#1a0a0a', (c) => c.ellipse(ix, iy, rx + 5, ry + 5, 0, 0, 7)); shape(g, q, (c) => c.ellipse(ix, iy, rx, ry, 0, 0, 7));
  if (o.slit) shape(g, '#14060a', (c) => c.ellipse(ix, iy, rx * 0.2, ry * 0.86, 0, 0, 7)); else shape(g, '#170806', (c) => c.ellipse(ix, iy - 2, rx * 0.46, ry * 0.5, 0, 0, 7));
  g.globalAlpha = 0.5; shape(g, iris[2], (c) => { c.ellipse(ix, iy + ry * 0.62, rx * 0.62, ry * 0.24, 0, 0, 7); }); g.globalAlpha = 0.34; shape(g, '#3a2350', (c) => { c.rect(-w * 1.2, top * 1.1, w * 2.6, h * 0.42 * open); }); g.globalAlpha = 1;
  g.scale(s, 1); shape(g, '#ffffff', (c) => c.ellipse(ix * s - rx * 0.36, iy - ry * 0.42, rx * 0.3, ry * 0.24, -0.3, 0, 7)); shape(g, '#ffffff', (c) => c.ellipse(ix * s + rx * 0.42, iy + ry * 0.36, rx * 0.14, ry * 0.11, 0, 0, 7)); g.restore();
  const L = o.lash || '#150a10';
  shape(g, L, (c) => { c.moveTo(-w - 4, 18 + fierce * 6); c.bezierCurveTo(-w * 0.84, top * 0.94 + fierce * 32, -w * 0.2, top - 9 + fierce * 16, w * 0.28, top * 1.07); c.bezierCurveTo(w * 0.86, top * 1.02, w * 1.12, top * 0.55, w * 1.42, top * 0.36); c.bezierCurveTo(w * 1.2, top * 0.2, w * 1.13, -14, w * 1.07, 4); c.bezierCurveTo(w * 0.98, top * 0.42, w * 0.7, top * 0.78, w * 0.26, top * 0.82); c.bezierCurveTo(-w * 0.2, top * 0.78 + fierce * 18, -w * 0.72, top * 0.6 + fierce * 32, -w - 4, 18 + fierce * 6); });
  g.strokeStyle = L; g.lineWidth = 6; g.beginPath(); g.moveTo(w * 0.98, bot * 0.32); g.quadraticCurveTo(w * 0.72, bot * 0.98, w * 0.05, bot + 3); g.stroke();
}
const shut = (g, w, up, col) => { g.strokeStyle = col; g.lineWidth = 15; g.beginPath(); g.moveTo(-w, up ? 22 : -4); g.quadraticCurveTo(0, up ? -46 : 34, w * 1.12, up ? 18 : -10); g.stroke(); };

// Malik: warm amber eyes, slit brow, easy grin.
export function hero(mood) {
  return sheet('hero-' + mood, (g) => {
    const cx = W / 2, dx = 172, y = 326, INK = '#1a0d10', LIP = '#5a2620';
    const brow = { calm: [0, 0], blink: [0, 0], run: [14, 6], shout: [22, 12], hurt: [-16, -6], happy: [-6, -16] }[mood];
    both(g, cx, dx, y, (c, s) => {
      if (mood === 'blink') shut(c, 72, false, INK); else if (mood === 'happy') shut(c, 74, true, INK); else if (mood === 'hurt') { c.strokeStyle = INK; c.lineWidth = 15; c.beginPath(); c.moveTo(-54, -44); c.lineTo(46, -4); c.lineTo(-54, 34); c.stroke(); }
      else eye(c, s, { open: mood === 'shout' ? 1.03 : mood === 'run' ? 0.92 : 0.98, fierce: mood === 'calm' ? 0.12 : 0.55, dx: -7 });
      const [a, l] = brow; shape(c, '#1c1218', (q) => { q.moveTo(-76, -128 + a + l); q.quadraticCurveTo(10, -188 + l, 112, -132 - a * 0.5 + l); q.quadraticCurveTo(20, -162 + l, -70, -98 + a + l); });
      if (s > 0) { c.save(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 9; c.strokeStyle = '#000'; c.beginPath(); c.moveTo(58, -196 + l); c.lineTo(68, -120 + l); c.stroke(); c.restore(); }
    });
    g.strokeStyle = 'rgba(82,34,28,.85)'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - 12, 432); g.quadraticCurveTo(cx + 2, 441, cx + 14, 431); g.stroke();
    const my = 508;
    if (mood === 'shout' || mood === 'happy') { const w = 62, h = mood === 'happy' ? 58 : 72; g.save(); g.beginPath(); g.moveTo(cx - w, my - 14); g.quadraticCurveTo(cx, my + 2, cx + w, my - 14); g.bezierCurveTo(cx + w * 0.8, my + h, cx - w * 0.8, my + h, cx - w, my - 14); g.fillStyle = '#531520'; g.fill(); g.clip(); shape(g, '#e8606a', (q) => q.ellipse(cx, my + h * 0.8, 40, 26, 0, 0, 7)); shape(g, '#fff', (q) => { q.moveTo(cx - w, my - 20); q.lineTo(cx + w, my - 20); q.lineTo(cx + w * 0.86, my + 6); q.quadraticCurveTo(cx, my + 16, cx - w * 0.86, my + 6); }); g.restore(); g.strokeStyle = LIP; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - w - 5, my - 18); g.quadraticCurveTo(cx, my + 2, cx + w + 5, my - 18); g.stroke(); }
    else if (mood === 'hurt') { g.strokeStyle = LIP; g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 42, my + 12); g.quadraticCurveTo(cx - 20, my - 16, cx, my + 4); g.quadraticCurveTo(cx + 20, my + 20, cx + 42, my - 4); g.stroke(); }
    else { g.strokeStyle = LIP; g.lineWidth = 8; g.beginPath(); g.moveTo(cx - 44, my + 1); g.quadraticCurveTo(cx + 6, my + 17, cx + 50, my - 13); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 13, my + 32); g.quadraticCurveTo(cx + 2, my + 36, cx + 16, my + 31); g.stroke(); }
  });
}
export function goblin() { return sheet('goblin', (g) => { const cx = W / 2; both(g, cx, 170, 268, (c, s) => { eye(c, s, { w: 80, h: 66, open: 0.9, fierce: 1.25, slit: 1, iris: ['#c04a00', '#ffb000', '#fff27a'], lash: '#14200c', dx: -10 }); shape(c, '#1c2c10', (q) => { q.moveTo(-104, -20); q.quadraticCurveTo(0, -96, 118, -112); q.quadraticCurveTo(10, -64, -92, 6); }); });
  g.save(); g.beginPath(); g.moveTo(cx - 178, 452); g.quadraticCurveTo(cx, 520, cx + 178, 452); g.bezierCurveTo(cx + 120, 590, cx - 120, 590, cx - 178, 452); g.fillStyle = '#3a0c18'; g.fill(); g.clip(); for (let i = -5; i <= 5; i++) { shape(g, '#fff6dc', (q) => { const x = cx + i * 32, y = 508 - i * i * 2.4; q.moveTo(x - 17, y - 24); q.lineTo(x + 17, y - 24); q.lineTo(x, y + 26); }); if (i < 5) shape(g, '#f2e2b8', (q) => { const x = cx + 16 + i * 32; q.moveTo(x - 15, 580); q.lineTo(x + 15, 580); q.lineTo(x, 530 - Math.abs(i) * 5); }); } g.restore(); g.strokeStyle = '#17240c'; g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 194, 438); g.quadraticCurveTo(cx, 526, cx + 194, 438); g.stroke(); }); }
export function slime() { return sheet('slime', (g) => { const cx = W / 2; both(g, cx, 148, 300, (c, s) => eye(c, s, { w: 66, h: 92, fierce: 0.75, open: 0.95, iris: ['#0a1440', '#1c5fd8', '#7df6ff'], lash: '#0a1c48' })); g.strokeStyle = '#0a1c48'; g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 52, 440); g.quadraticCurveTo(cx - 26, 468, cx, 446); g.quadraticCurveTo(cx + 26, 468, cx + 52, 440); g.stroke(); shape(g, '#fff', (q) => { q.moveTo(cx + 18, 457); q.lineTo(cx + 40, 452); q.lineTo(cx + 32, 480); }); }); }
export function bat() { return sheet('bat', (g) => { const cx = W / 2; both(g, cx, 160, 290, (c, s) => eye(c, s, { w: 78, h: 78, fierce: 1.15, open: 0.95, slit: 1, iris: ['#5a0018', '#f01844', '#ff9a5a'], lash: '#160a22' })); shape(g, '#1a0a22', (q) => { q.moveTo(cx - 13, 414); q.lineTo(cx + 13, 414); q.lineTo(cx, 430); }); g.strokeStyle = '#1a0a22'; g.lineWidth = 8; g.beginPath(); g.moveTo(cx - 80, 452); g.quadraticCurveTo(cx - 36, 490, cx, 462); g.quadraticCurveTo(cx + 36, 490, cx + 80, 452); g.stroke(); for (const s of [-1, 1]) shape(g, '#fff', (q) => { q.moveTo(cx + s * 32, 476); q.lineTo(cx + s * 64, 468); q.lineTo(cx + s * 46, 522); }); }); }
export function orc() { return sheet('orc', (g) => { const cx = W / 2; both(g, cx, 138, 282, (c, s) => { eye(c, s, { w: 62, h: 46, fierce: 1.2, open: 0.8, slit: 0, iris: ['#6a0800', '#ff5a10', '#ffd24a'], lash: '#141c10', dx: -8 }); shape(c, '#172010', (q) => { q.moveTo(-96, -4); q.quadraticCurveTo(-10, -62, 108, -88); q.quadraticCurveTo(100, -46, 20, -36); q.quadraticCurveTo(-40, -22, -88, 24); }); }); g.strokeStyle = '#172010'; g.lineWidth = 8; g.beginPath(); g.moveTo(cx - 26, 404); g.quadraticCurveTo(cx, 420, cx + 26, 404); g.stroke(); g.lineWidth = 11; g.beginPath(); g.moveTo(cx - 118, 506); g.quadraticCurveTo(cx, 452, cx + 118, 506); g.stroke(); g.lineWidth = 6; g.strokeStyle = '#a8563a'; g.beginPath(); g.moveTo(cx + 70, 190); g.lineTo(cx + 208, 392); g.stroke(); }); }
export function imp() { return sheet('imp', (g) => { const cx = W / 2; both(g, cx, 158, 262, (c, s) => { eye(c, s, { w: 80, h: 84, open: 0.92, fierce: 1.0, slit: 1, iris: ['#7a2a00', '#ffae00', '#fff79a'], lash: '#2a0a12', dx: -8 }); shape(c, '#2a0a12', (q) => { q.moveTo(-98, -34); q.quadraticCurveTo(0, -112, 116, -128); q.quadraticCurveTo(10, -80, -86, -6); }); });
  g.save(); g.beginPath(); g.moveTo(cx - 128, 430); g.quadraticCurveTo(cx + 10, 500, cx + 150, 408); g.bezierCurveTo(cx + 110, 560, cx - 80, 566, cx - 128, 430); g.fillStyle = '#4a0a18'; g.fill(); g.clip(); shape(g, '#ff7a5a', (q) => q.ellipse(cx + 6, 548, 58, 30, 0, 0, 7)); for (const x of [-92, -46, 0, 46, 92, 122]) shape(g, '#fff6e0', (q) => { const y = 452 - Math.abs(x) * 0.12; q.moveTo(cx + x - 19, y - 26); q.lineTo(cx + x + 19, y - 26); q.lineTo(cx + x, y + 34); }); g.restore(); g.strokeStyle = '#2a0a12'; g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 140, 420); g.quadraticCurveTo(cx + 10, 500, cx + 162, 396); g.stroke(); }); }
