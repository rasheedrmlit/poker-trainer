import { T } from './sim.js';

// Small level-building kit. Heights are the y of the surface you stand on.
class Builder {
  constructor(w, meta) {
    Object.assign(this, meta, { w, h: 20, grid: new Array(w * 20).fill(T.AIR), contents: {}, coins: [], pages: [], enemies: [], platforms: [], springs: [], checkpoints: [] });
    this.spawn = { x: 3.5, y: 3 };
  }
  set(x, y, t) { if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.grid[y * this.w + x] = t; return this; }
  fill(x, y, w, h, t) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) this.set(x + i, y + j, t); return this; }
  ground(x0, x1, top) { return this.fill(x0, 0, x1 - x0, top, T.GROUND); }
  plank(x, top, n) { return this.fill(x, top - 1, n, 1, T.PLANK); }
  brick(x, y, n = 1) { return this.fill(x, y, n, 1, T.BRICK); }
  box(x, y, what = 'coin') { this.contents[x + ',' + y] = what; return this.set(x, y, T.MYSTERY); }
  surface(x) { for (let y = this.h - 1; y >= 0; y--) { const t = this.grid[y * this.w + x]; if (t === T.GROUND || t === T.STONE) return y + 1; } return 0; }
  row(x, y, n) { for (let i = 0; i < n; i++) this.coins.push([x + i + 0.5, y + 0.6]); return this; }
  arc(x, y, n, rise = 2) { for (let i = 0; i < n; i++) this.coins.push([x + i + 0.5, y + 0.6 + Math.sin((i + 0.5) / n * Math.PI) * rise]); return this; }
  page(x, y) { this.pages.push([x + 0.5, y + 0.8]); return this; }
  foe(type, x, y) { this.enemies.push({ type, x: x + 0.5, y: y ?? this.surface(x) }); return this; }
  mover(ax, ay, bx, by, period, w = 3, phase = 0) { this.platforms.push({ ax, ay, bx, by, period, w, phase }); return this; }
  spring(x, power) { this.springs.push({ x: x + 0.5, y: this.surface(x), power }); return this; }
  lantern(x) { this.checkpoints.push({ x: x + 0.5, y: this.surface(x) }); return this; }
  exit(x) { this.goal = { x: x + 0.5, y: this.surface(x) }; return this; }
}

function woods() {
  const b = new Builder(186, { theme: 'woods', name: 'The Whispering Wood', intro: 'The seal on Grandma Rose’s grimoire is broken. Its creatures are loose.' });
  b.ground(0, 26, 3).row(9, 3, 4).box(14, 6).brick(17, 6).box(18, 6, 'heart').brick(19, 6).foe('slime', 21);
  b.ground(29, 44, 3).arc(25, 4, 5).foe('goblin', 36).ground(38, 44, 5).row(39, 5, 4);
  b.ground(47, 60, 4).arc(43, 6, 5).foe('goblin', 52).foe('slime', 57);
  b.brick(50, 7, 2).box(52, 7).brick(53, 7, 2).plank(52, 11, 3).page(53, 11);
  b.plank(62, 6, 3).row(62, 6, 3).plank(67, 7, 3).row(67, 7, 3).foe('bat', 66, 10);
  b.ground(72, 92, 4).lantern(74).foe('goblin', 80).foe('goblin', 84).box(78, 7, 'comet').box(82, 7).box(84, 7);
  b.ground(87, 92, 6).row(88, 6, 3);
  b.ground(96, 118, 3).arc(91, 7, 6, 1).spring(99).row(99, 8, 1).row(99, 10, 1).plank(102, 11, 6).row(102, 11, 5).page(107, 11);
  b.foe('slime', 105).foe('slime', 109).foe('bat', 112, 8).fill(114, 3, 1, 2, T.STONE);
  b.mover(121, 4, 128, 4, 5).arc(120, 5, 8, 1.4);
  b.ground(131, 146, 4).lantern(132).foe('goblin', 137).foe('slime', 141).brick(137, 7, 5).box(139, 7, 'heart').foe('bat', 143, 9);
  b.ground(150, 154, 5).arc(146, 6, 4).ground(157, 160, 7).row(157, 7, 3).ground(163, 165, 9).page(163, 13).row(163, 9, 2);
  b.ground(168, 186, 4).foe('goblin', 173).foe('goblin', 176).row(170, 4, 8).exit(181);
  return b;
}

function caves() {
  const b = new Builder(196, { theme: 'caves', name: 'The Crystal Hollow', intro: 'Down the well and under the hill, the old bones are restless.' });
  b.ground(0, 18, 3).row(7, 3, 5).foe('skeleton', 14).box(10, 6).box(11, 6, 'heart');
  b.ground(21, 34, 4).foe('bat', 24, 9).fill(27, 4, 2, 1, T.SPIKE).arc(25, 5, 6).foe('skeleton', 32);
  b.ground(37, 41, 6).ground(44, 48, 8).row(37, 6, 4).row(44, 8, 4).foe('slime', 46);
  b.ground(51, 70, 4).foe('skeleton', 57).foe('skeleton', 63).foe('bat', 60, 9).brick(55, 7, 3).box(58, 7, 'comet').brick(59, 7, 3).row(55, 8, 7);
  b.fill(66, 4, 4, 5, T.STONE).plank(63, 7, 3).row(66, 9, 4);
  b.ground(70, 74, 4).lantern(72);
  b.mover(77.5, 4, 77.5, 9, 4).mover(83, 9, 83, 4, 4).row(76, 8, 3).ground(86, 98, 6).foe('orc', 93).box(89, 9).box(90, 9);
  b.plank(80, 13, 2).page(80, 13);
  b.fill(98, 0, 6, 1, T.LAVA).plank(100, 7, 2).row(100, 7, 2).ground(104, 122, 5).foe('slime', 108).foe('slime', 110).foe('skeleton', 113);
  b.fill(116, 5, 3, 1, T.SPIKE).arc(114, 6, 7).spring(120, 27).plank(113, 13, 6).row(113, 13, 5).page(113, 13);
  b.fill(122, 0, 20, 1, T.LAVA).mover(125, 5, 132, 5, 5.5).mover(135, 7, 140, 5, 5, 3, 0.25).arc(124, 6, 10, 1).foe('bat', 131, 10);
  b.ground(142, 160, 5).lantern(143).foe('orc', 151).foe('bat', 154, 10).brick(147, 8, 2).box(149, 8, 'heart').brick(150, 8, 2);
  b.ground(156, 160, 7).ground(163, 166, 9).ground(169, 172, 7).row(163, 9, 3).row(169, 7, 3).foe('bat', 168, 12);
  b.plank(172, 11, 3).page(173, 11);
  b.ground(175, 196, 4).foe('skeleton', 179).foe('skeleton', 183).row(177, 4, 8).exit(190);
  return b;
}

function keep() {
  const b = new Builder(188, { theme: 'keep', name: 'The Dragon’s Keep', intro: 'The last chapter is still being written. Finish it, Malik.' });
  b.ground(0, 16, 3).row(7, 3, 5).foe('goblin', 12).fill(16, 0, 4, 1, T.LAVA).arc(15, 4, 6);
  b.ground(20, 36, 3).foe('orc', 27).box(24, 6, 'comet').box(25, 6).foe('goblin', 33).fill(30, 3, 2, 1, T.STONE);
  b.fill(36, 0, 18, 1, T.LAVA).ground(39, 41, 4).ground(44, 46, 6).ground(49, 51, 5).row(39, 4, 2).row(44, 6, 2).row(49, 5, 2).foe('bat', 47, 9);
  b.plank(45, 11, 3).plank(41, 9, 2).page(46, 11);
  b.ground(54, 74, 4).lantern(55).foe('skeleton', 60).foe('orc', 65).fill(69, 4, 2, 1, T.SPIKE).brick(60, 7, 2).box(62, 7, 'heart').brick(63, 7, 2).row(60, 8, 5);
  b.ground(72, 74, 6);
  b.fill(74, 0, 24, 1, T.LAVA).mover(77, 6, 83, 6, 4.5).mover(87, 6, 87, 10, 4).mover(91, 9, 96, 6, 5).arc(76, 7, 8, 1).foe('bat', 85, 12);
  b.plank(88, 13, 3).page(89, 13);
  b.ground(98, 122, 5).lantern(99).foe('goblin', 105).foe('goblin', 107).foe('skeleton', 110).fill(112, 5, 2, 2, T.STONE).foe('orc', 117).box(108, 8, 'comet').box(109, 8);
  b.fill(122, 0, 6, 1, T.LAVA).plank(124, 7, 2).row(124, 7, 2);
  b.ground(128, 146, 5).fill(131, 5, 2, 1, T.SPIKE).foe('skeleton', 135).foe('orc', 140).foe('bat', 137, 11).spring(143, 27).plank(137, 13, 5).row(138, 13, 4).page(137, 13);
  b.ground(146, 188, 4).lantern(149).box(152, 7, 'heart').box(153, 7, 'comet').row(155, 4, 3);
  b.arena = { x0: 159, x1: 181, mid: 170, floor: 4 };
  b.plank(165, 7, 3).plank(172, 7, 3);
  b.exit(170);
  return b;
}

export const LEVELS = [woods, caves, keep];
