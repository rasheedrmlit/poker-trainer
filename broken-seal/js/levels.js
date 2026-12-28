import { T } from './sim.js';

// Small level-building kit. Heights are the y of the surface you stand on.
class Builder {
  constructor(w, meta) {
    Object.assign(this, meta, { w, h: 20, grid: new Array(w * 20).fill(T.AIR), contents: {}, coins: [], pages: [], enemies: [], platforms: [], springs: [], checkpoints: [], jets: [], winds: [], ice: [] });
    this.spawn = { x: 3.5, y: 3 };
  }
  set(x, y, t) { if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.grid[y * this.w + x] = t; return this; }
  fill(x, y, w, h, t) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) this.set(x + i, y + j, t); return this; }
  ground(x0, x1, top) { return this.fill(x0, 0, x1 - x0, top, T.GROUND); }
  plank(x, top, n) { return this.fill(x, top - 1, n, 1, T.PLANK); }
  crumb(x, top, n) { return this.fill(x, top - 1, n, 1, T.CRUMBLE); }
  slick(x0, x1) { this.ice.push([x0, x1]); return this; }
  jet(x, y, period = 3, phase = 0, h = 3.4) { this.jets.push({ x: x + 0.5, y, period, phase, h }); return this; }
  wind(x0, x1, y1, up = 9) { this.winds.push({ x0, x1, y0: -2, y1, up }); return this; }
  // Everything that isn't ground is lava.
  lava() { for (let x = 0; x < this.w; x++) if (this.grid[x] === T.AIR) this.set(x, 0, T.LAVA); return this; }
  brick(x, y, n = 1) { return this.fill(x, y, n, 1, T.BRICK); }
  box(x, y, what = 'coin') { this.contents[x + ',' + y] = what; return this.set(x, y, T.MYSTERY); }
  surface(x) { for (let y = this.h - 1; y >= 0; y--) { const t = this.grid[y * this.w + x]; if (t === T.GROUND || t === T.STONE) return y + 1; } return 0; }
  row(x, y, n) { for (let i = 0; i < n; i++) this.coins.push([x + i + 0.5, y + 0.6]); return this; }
  arc(x, y, n, rise = 2) { for (let i = 0; i < n; i++) this.coins.push([x + i + 0.5, y + 0.6 + Math.sin((i + 0.5) / n * Math.PI) * rise]); return this; }
  page(x, y) { this.pages.push([x + 0.5, y + 0.8]); return this; }
  foe(type, x, y, elite) { this.enemies.push({ type, x: x + 0.5, y: y ?? this.surface(x), elite }); return this; }
  // A golden creature: bigger, tougher, carrying `prize`.
  chief(type, x, prize, y) { return this.foe(type, x, y, prize); }
  // Two hanging walls to climb by jumping from one to the other, stars all the way up and a box at the top.
  shaft(x, y, what = 'heart') { this.fill(x, y, 1, 7, T.STONE).fill(x + 4, y, 1, 7, T.STONE).box(x + 2, y + 9, what); for (let i = 0; i < 4; i++) this.coins.push([x + 2.5, y + 0.6 + i * 2]); return this; }
  // Stars under a brick floor, for anyone who lands on it hard enough.
  trove(x, top) { this.fill(x, top - 3, 3, 3, T.AIR).brick(x, top - 1, 3); for (let i = 0; i < 6; i++) this.coins.push([x + 0.5 + i % 3, top - 2.4 + Math.floor(i / 3) * 0.8]); return this; }
  mover(ax, ay, bx, by, period, w = 3, phase = 0) { this.platforms.push({ ax, ay, bx, by, period, w, phase }); return this; }
  spring(x, power) { this.springs.push({ x: x + 0.5, y: this.surface(x), power }); return this; }
  lantern(x) { this.checkpoints.push({ x: x + 0.5, y: this.surface(x) }); return this; }
  // The guardian's ground: a lantern, two full boxes, then a flat arena with shelves [offset, height, width].
  den(x0, floor, boss, power, shelves = [[5, 4, 3], [20, 4, 3]]) {
    this.lantern(x0 - 11).box(x0 - 8, floor + 3, 'heart').box(x0 - 7, floor + 3, power).row(x0 - 5, floor, 3); this.arena = { x0, x1: x0 + 28, mid: x0 + 14, floor, boss };
    for (const [x, y, n] of shelves) this.plank(x0 + x, floor + y, n); return this.exit(x0 + 14);
  }
  exit(x) { this.goal = { x: x + 0.5, y: this.surface(x) }; return this; }
}

function woods() {
  const b = new Builder(234, { theme: 'woods', name: 'The Whispering Wood', intro: 'The seal on Grandma Rose’s grimoire is broken. Its creatures are loose.' });
  b.ground(0, 26, 3).row(9, 3, 4).box(14, 6, 'comet').brick(17, 6).box(18, 6, 'heart').brick(19, 6).foe('slime', 21);
  b.ground(29, 44, 3).arc(25, 4, 5).foe('goblin', 36).ground(38, 44, 5).row(39, 5, 4);
  b.ground(47, 60, 4).arc(43, 6, 5).foe('goblin', 52).foe('slime', 57);
  b.brick(50, 7, 2).box(52, 7).brick(53, 7, 2).plank(52, 11, 3).page(53, 11);
  b.plank(62, 6, 3).row(62, 6, 3).plank(67, 7, 3).row(67, 7, 3).foe('bat', 66, 10);
  b.ground(72, 92, 4).lantern(74).foe('goblin', 80).foe('goblin', 84).box(78, 7, 'ember').box(82, 7).box(84, 7);
  b.ground(87, 92, 6).row(88, 6, 3);
  b.ground(96, 118, 3).arc(91, 7, 6, 1).spring(99).row(99, 8, 1).row(99, 10, 1).plank(102, 11, 6).row(102, 11, 5).page(107, 11);
  b.foe('slime', 105).foe('slime', 109).foe('bat', 112, 8).fill(114, 3, 1, 2, T.STONE);
  b.mover(121, 4, 128, 4, 5).arc(120, 5, 8, 1.4);
  b.ground(131, 146, 4).lantern(132).foe('goblin', 137).foe('slime', 141).brick(137, 7, 5).box(139, 7, 'heart').foe('bat', 143, 9);
  b.ground(150, 154, 5).arc(146, 6, 4).ground(157, 160, 7).row(157, 7, 3).ground(163, 165, 9).page(163, 13).row(163, 9, 2);
  b.ground(168, 234, 4).foe('goblin', 173).foe('goblin', 176).row(170, 4, 8).den(193, 4, 'treant', 'ember');
  b.foe('shellback', 76).foe('shellback', 100).foe('thornbud', 145).chief('goblin', 187, 'comet').shaft(171, 7).trove(177, 4);
  return b;
}

function marsh() {
  const b = new Builder(248, { theme: 'marsh', name: 'Lantern Marsh', intro: 'Loose stones sink underfoot. Keep moving, and follow the lamps.' });
  b.ground(0, 20, 3).row(6, 3, 5).foe('slime', 13).box(10, 6).box(11, 6).foe('goblin', 17);
  b.crumb(22, 3, 3).row(22, 3, 3).ground(27, 39, 3).foe('slime', 31).foe('wraith', 36, 6);
  b.crumb(41, 4, 3).row(41, 4, 3).crumb(46, 5, 3).row(46, 5, 3).crumb(51, 4, 3).row(51, 4, 3).foe('bat', 49, 9);
  b.ground(56, 73, 3).lantern(57).foe('goblin', 63).foe('slime', 68).box(61, 6, 'gale').brick(62, 6, 2).box(64, 6);
  b.plank(64, 10, 2).plank(68, 12, 3).page(69, 12);
  b.crumb(75, 4, 2).crumb(79, 6, 2).crumb(83, 8, 2).row(75, 4, 2).row(79, 6, 2).row(83, 8, 2).ground(87, 91, 8).row(87, 8, 4);
  b.ground(94, 113, 4).foe('wraith', 100, 7).foe('slime', 103).foe('goblin', 108).box(98, 7, 'heart').spring(111, 27).plank(104, 13, 5).row(104, 13, 4).page(104, 13);
  b.crumb(114, 4, 16).arc(114, 4, 16, 1).foe('bat', 122, 9);
  b.ground(132, 150, 4).lantern(133).foe('wraith', 140, 7).foe('orc', 145).box(138, 7, 'ember').box(139, 7);
  b.mover(153, 5, 159, 5, 5).arc(152, 6, 8, 1).ground(163, 171, 5).foe('goblin', 166).foe('goblin', 169);
  b.crumb(173, 7, 2).crumb(177, 9, 2).crumb(173, 12, 2).page(173, 12).row(177, 9, 2);
  b.ground(181, 248, 4).foe('slime', 185).foe('wraith', 188, 7).row(184, 4, 7).den(207, 4, 'toad', 'gale');
  b.foe('thornbud', 71).foe('shellback', 97).chief('slime', 192, 'heart').shaft(189, 7, 'frost');
  return b;
}

function caves() {
  const b = new Builder(242, { theme: 'caves', name: 'The Crystal Hollow', intro: 'Down the well and under the hill, the old bones are restless.' });
  b.ground(0, 18, 3).row(7, 3, 5).foe('skeleton', 14).box(10, 6).box(11, 6, 'heart');
  b.ground(21, 34, 4).foe('bat', 24, 9).fill(27, 4, 2, 1, T.SPIKE).arc(25, 5, 6).foe('skeleton', 32);
  b.ground(37, 41, 6).ground(44, 48, 8).row(37, 6, 4).row(44, 8, 4).foe('slime', 46);
  b.ground(51, 70, 4).foe('skeleton', 57).foe('skeleton', 63).foe('bat', 60, 9).brick(55, 7, 3).box(58, 7, 'storm').brick(59, 7, 3).row(55, 8, 7);
  b.fill(66, 4, 4, 5, T.STONE).plank(63, 7, 3).row(66, 9, 4);
  b.ground(70, 74, 4).lantern(72);
  b.mover(77.5, 4, 77.5, 9, 4).mover(83, 9, 83, 4, 4).row(76, 8, 3).ground(86, 98, 6).foe('orc', 93).box(89, 9, 'moon').box(90, 9);
  b.plank(80, 13, 2).page(80, 13);
  b.fill(98, 0, 6, 1, T.LAVA).plank(100, 7, 2).row(100, 7, 2).ground(104, 122, 5).foe('slime', 108).foe('slime', 110).foe('skeleton', 113);
  b.fill(116, 5, 3, 1, T.SPIKE).arc(114, 6, 7).spring(120, 27).plank(113, 13, 6).row(113, 13, 5).page(113, 13);
  b.fill(122, 0, 20, 1, T.LAVA).mover(125, 5, 132, 5, 5.5).mover(135, 7, 140, 5, 5, 3, 0.25).arc(124, 6, 10, 1).foe('bat', 131, 10);
  b.ground(142, 160, 5).lantern(143).foe('orc', 151).foe('bat', 154, 10).brick(147, 8, 2).box(149, 8, 'heart').brick(150, 8, 2);
  b.ground(156, 160, 7).ground(163, 166, 9).ground(169, 172, 7).row(163, 9, 3).row(169, 7, 3).foe('bat', 168, 12);
  b.plank(172, 11, 3).page(173, 11);
  b.ground(175, 242, 4).foe('skeleton', 179).foe('skeleton', 183).row(177, 4, 8).den(201, 4, 'spider', 'moon', [[3, 3, 3], [22, 3, 3]]);
  b.foe('shellback', 53).foe('thornbud', 89).chief('skeleton', 187, 'heart').shaft(181, 7, 'comet').trove(186, 4);
  return b;
}

function sky() {
  const b = new Builder(250, { theme: 'sky', name: 'The Cloud Stair', intro: 'Step off the edge and the wind will carry you. Mostly.' });
  b.ground(0, 15, 4).row(7, 4, 5).foe('slime', 11).wind(16.5, 21, 12).row(18, 6, 1).row(18, 8, 1).row(18, 10, 1).plank(11, 12, 3).page(11, 12);
  b.plank(23, 10, 4).row(23, 10, 4).ground(30, 43, 5).foe('goblin', 35).foe('bat', 38, 10).box(36, 8, 'moon').box(37, 8);
  b.mover(46, 5, 51, 8, 5).arc(45, 7, 7, 2).ground(55, 67, 7).foe('goblin', 60).foe('goblin', 64).brick(59, 10, 2).box(61, 10, 'heart');
  b.wind(68, 72, 12).wind(76, 80, 12).row(69, 9, 2).row(77, 9, 2).plank(73, 13, 2).page(73, 13).foe('bat', 74, 11);
  b.ground(84, 98, 7).lantern(85).foe('slime', 90).foe('skeleton', 94).box(89, 10).box(90, 10);
  b.crumb(100, 8, 2).crumb(104, 10, 2).crumb(108, 12, 2).row(100, 8, 2).row(104, 10, 2).row(108, 12, 2);
  b.ground(112, 124, 12).foe('goblin', 117).foe('bat', 120, 16).row(114, 12, 6);
  b.ground(127, 149, 4).lantern(129).foe('orc', 137).foe('goblin', 143).foe('bat', 140, 9).box(134, 7, 'gale').box(135, 7);
  b.wind(150, 155, 13).row(152, 6, 1).row(152, 8, 1).row(152, 10, 1).plank(157, 13, 4).row(157, 13, 3).page(159, 13);
  b.ground(158, 166, 6).foe('bat', 162, 10).mover(169, 7, 175, 9, 5).arc(168, 9, 8, 1);
  b.ground(179, 250, 5).foe('goblin', 185).foe('skeleton', 189).row(182, 5, 8).den(208, 5, 'griffin', 'storm', [[6, 4, 3], [19, 4, 3]]);
  b.foe('shellback', 114).foe('thornbud', 147).chief('goblin', 194, 'moon').shaft(189, 8);
  return b;
}

function canyon() {
  const b = new Builder(196, { theme: 'canyon', name: 'The Warlord’s Camp', intro: 'Orc drums in the canyon. Somebody has to ask them to stop.' });
  b.ground(0, 19, 3).row(6, 3, 5).foe('goblin', 11).foe('goblin', 15).box(9, 6).box(10, 6, 'heart').ground(19, 25, 5).row(19, 5, 4);
  b.ground(28, 45, 4).foe('imp', 36).foe('goblin', 41).plank(32, 8, 3).plank(36, 11, 4).row(37, 11, 3).page(36, 11);
  b.ground(48, 51, 6).ground(54, 57, 8).row(48, 6, 3).row(54, 8, 3).foe('bat', 53, 12).ground(60, 71, 5).lantern(61).foe('imp', 68);
  b.ground(71, 89, 4).fill(74, 4, 2, 1, T.SPIKE).arc(72, 5, 6).foe('orc', 81).brick(79, 7, 2).box(81, 7, 'ember').brick(82, 7, 2).spring(87, 27).plank(79, 13, 5).row(80, 13, 4).page(79, 13);
  b.crumb(91, 5, 3).crumb(96, 6, 3).row(91, 5, 3).row(96, 6, 3).foe('bat', 95, 11);
  b.ground(101, 123, 4).foe('goblin', 105).foe('goblin', 107).foe('orc', 113).ground(119, 123, 6).foe('imp', 121).plank(109, 8, 2).plank(113, 11, 2).plank(117, 13, 3).row(117, 13, 2).page(119, 13);
  b.mover(126, 6, 131, 6, 4.5).arc(125, 7, 7, 1);
  b.ground(135, 196, 4).lantern(138).box(141, 7, 'heart').box(142, 7, 'storm').row(143, 4, 3);
  b.arena = { x0: 148, x1: 176, mid: 162, floor: 4, boss: 'warlord' };
  b.plank(154, 8, 3).plank(167, 8, 3).exit(162);
  b.foe('shellback', 103).foe('thornbud', 64).foe('shellback', 30).chief('imp', 119, 'heart').trove(143, 4);
  return b;
}

function snow() {
  const b = new Builder(258, { theme: 'snow', name: 'The Frostbite Pass', intro: 'Ice does not care which way you meant to go.' });
  b.ground(0, 20, 3).slick(8, 20).row(9, 3, 6).foe('slime', 15).box(6, 6).box(7, 6);
  b.ground(23, 41, 4).slick(25, 38).foe('goblin', 34).fill(30, 4, 1, 1, T.SPIKE).arc(28, 5, 5).foe('slime', 38);
  b.ground(44, 48, 6).slick(44, 48).ground(51, 55, 8).slick(51, 55).row(44, 6, 4).row(51, 8, 4).foe('bat', 53, 12).plank(47, 12, 2).page(47, 12);
  b.ground(58, 77, 4).lantern(60).foe('orc', 70).foe('imp', 75).box(65, 7, 'heart').box(66, 7, 'frost');
  b.mover(80, 4, 80, 9, 4.2).mover(85, 9, 91, 9, 4.5).row(79, 9, 2).arc(84, 10, 8, 1);
  b.ground(95, 111, 8).slick(96, 109).foe('slime', 100).foe('slime', 104).foe('skeleton', 107).plank(100, 12, 4).row(101, 12, 3).page(100, 12);
  b.ground(114, 118, 6).slick(114, 118).ground(121, 124, 4).slick(121, 124).row(114, 6, 4).foe('bat', 119, 11);
  b.ground(127, 151, 4).lantern(128).slick(132, 148).foe('goblin', 136).foe('orc', 143).box(134, 7, 'comet').box(135, 7).spring(149, 27).plank(142, 13, 5).row(143, 13, 4).page(142, 13);
  b.ground(154, 157, 6).crumb(160, 7, 3).crumb(165, 7, 3).row(160, 7, 3).row(165, 7, 3).foe('bat', 163, 12);
  b.mover(170, 7, 176, 7, 5).arc(169, 8, 8, 1);
  b.ground(181, 258, 4).slick(184, 197).foe('skeleton', 188).foe('goblin', 192).foe('imp', 197).row(185, 4, 8).den(217, 4, 'yeti', 'ember');
  b.foe('shellback', 62).foe('thornbud', 110).chief('goblin', 202, 'storm').shaft(198, 7);
  return b;
}

function ruins() {
  const b = new Builder(254, { theme: 'ruins', name: 'The Sunken City', intro: 'A thousand years of sand, and the floor is only just holding.' });
  b.ground(0, 16, 3).row(6, 3, 5).foe('skeleton', 12).box(8, 6).box(9, 6);
  b.crumb(16, 3, 6).ground(23, 37, 4).fill(28, 4, 1, 2, T.STONE).foe('imp', 33).box(31, 7, 'frost').box(32, 7);
  b.ground(40, 43, 6).row(40, 6, 3).crumb(45, 8, 2).crumb(49, 10, 2).plank(53, 12, 3).row(53, 12, 2).page(55, 12);
  b.ground(46, 61, 4).foe('skeleton', 51).foe('goblin', 57).ground(61, 65, 6).lantern(62);
  b.mover(68, 6, 68, 11, 4).mover(73, 11, 73, 6, 4).row(67, 9, 2).row(72, 9, 2);
  b.ground(77, 93, 6).foe('skeleton', 82).foe('orc', 88).brick(80, 9, 2).box(82, 9, 'heart').brick(83, 9, 2).foe('bat', 86, 12).plank(86, 13, 3).page(87, 13);
  b.crumb(93, 6, 13).arc(94, 6, 11, 1).foe('bat', 100, 11);
  b.ground(107, 125, 5).lantern(108).foe('goblin', 113).foe('imp', 122).fill(116, 5, 2, 1, T.SPIKE).arc(114, 6, 6);
  b.ground(128, 132, 8).ground(135, 139, 11).row(128, 8, 4).foe('imp', 137).crumb(141, 14, 2).crumb(145, 14, 2).page(145, 14);
  b.ground(142, 160, 5).lantern(143).foe('skeleton', 150).foe('orc', 156).box(147, 8, 'moon').box(148, 8);
  b.mover(163, 6, 170, 8, 5).arc(162, 8, 9, 1).crumb(174, 8, 2).crumb(178, 6, 2).row(174, 8, 2).row(178, 6, 2);
  b.ground(182, 254, 4).foe('skeleton', 188).foe('imp', 194).row(184, 4, 8).den(213, 4, 'golem', 'comet');
  b.foe('shellback', 110).foe('thornbud', 60).chief('skeleton', 198, 'heart').shaft(195, 7, 'ember');
  return b;
}

function crypt() {
  const b = new Builder(200, { theme: 'crypt', name: 'The Hollow King’s Crypt', intro: 'He was buried with his crown. He would like his visitors, too.' });
  b.ground(0, 19, 3).row(6, 3, 5).foe('skeleton', 12).foe('wraith', 17, 6).box(9, 6).box(10, 6);
  b.ground(22, 37, 3).foe('wraith', 27, 6).foe('skeleton', 33).box(29, 6, 'heart').fill(25, 3, 1, 1, T.SPIKE);
  b.ground(40, 43, 5).ground(46, 49, 7).row(40, 5, 3).row(46, 7, 3).foe('bat', 45, 11);
  b.ground(52, 67, 4).lantern(53).foe('skeleton', 58).foe('wraith', 63, 7).plank(56, 8, 3).plank(60, 11, 3).page(61, 11).row(56, 8, 3);
  b.crumb(69, 5, 3).crumb(74, 7, 3).plank(79, 9, 2).row(69, 5, 3).row(74, 7, 3).row(79, 9, 2).foe('wraith', 77, 11);
  b.ground(83, 101, 6).spring(85, 27).plank(88, 14, 4).row(88, 14, 3).page(90, 14).foe('goblin', 91).foe('orc', 96).box(93, 9, 'gale').box(94, 9);
  b.mover(104, 6, 109, 6, 4.5).arc(103, 7, 7, 1);
  b.ground(113, 131, 5).lantern(114).foe('skeleton', 119).foe('skeleton', 121).foe('wraith', 125, 8).ground(127, 131, 8).plank(122, 12, 3).page(122, 12);
  b.crumb(133, 7, 2).ground(137, 200, 4).lantern(141).box(144, 7, 'heart').box(145, 7, 'moon').row(146, 4, 3);
  b.arena = { x0: 151, x1: 177, mid: 164, floor: 4, boss: 'king' };
  b.plank(156, 8, 3).plank(169, 8, 3).exit(164);
  b.foe('thornbud', 100).foe('shellback', 116).chief('wraith', 140, 'storm', 6);
  return b;
}

function forge() {
  const b = new Builder(254, { theme: 'forge', name: 'The Ember Forge', intro: 'Watch the vents. They glow a moment before they roar.' });
  b.ground(0, 19, 3).row(6, 3, 3).jet(11, 3, 3).jet(15, 3, 3, 1.5).box(8, 6, 'heart');
  b.ground(22, 37, 4).foe('imp', 33).jet(27, 4, 3).box(24, 7, 'frost').box(25, 7).ground(40, 42, 5).ground(45, 48, 6).jet(46, 6, 3.2, 1).row(40, 5, 2);
  b.ground(51, 65, 4).lantern(52).foe('goblin', 57).foe('orc', 61).plank(54, 8, 3).plank(58, 11, 3).page(59, 11);
  b.mover(68, 5, 74, 5, 5).jet(71, 0.7, 3.4, 0, 7).arc(68, 6, 7, 1);
  b.ground(78, 93, 5).foe('imp', 84).foe('skeleton', 88).jet(81, 5, 3).box(86, 8, 'heart').spring(91, 27).plank(84, 14, 5).row(85, 14, 4).page(84, 14);
  b.crumb(95, 6, 3).crumb(100, 7, 3).crumb(105, 8, 3).row(95, 6, 3).row(100, 7, 3).row(105, 8, 3).foe('bat', 102, 12);
  b.ground(110, 127, 6).lantern(111).jet(115, 6, 3).foe('orc', 119).foe('imp', 125).plank(116, 10, 2).plank(119, 13, 3).page(120, 13).box(113, 9, 'storm');
  b.mover(130, 6, 130, 11, 4).mover(135, 11, 141, 11, 4.5).row(129, 11, 2).arc(134, 12, 8, 1).foe('bat', 138, 15);
  b.ground(145, 161, 8).foe('imp', 152).foe('goblin', 157).jet(148, 8, 3).jet(154, 8, 3, 1.5).ground(164, 167, 6).row(164, 6, 3);
  b.ground(170, 254, 4).lantern(171).foe('goblin', 177).foe('imp', 184).jet(180, 4, 3).jet(187, 4, 3, 1).foe('orc', 193).box(175, 7, 'heart').row(196, 4, 4).den(213, 4, 'wyrm', 'frost');
  b.foe('shellback', 173).foe('thornbud', 126).chief('imp', 198, 'gale').shaft(196, 7);
  return b.lava();
}

function keep() {
  const b = new Builder(188, { theme: 'keep', name: 'The Dragon’s Keep', intro: 'One piece of the seal is left. The dragon is lying on it.' });
  b.ground(0, 16, 3).row(7, 3, 5).foe('goblin', 12).fill(16, 0, 4, 1, T.LAVA).arc(15, 4, 6);
  b.ground(20, 36, 3).foe('orc', 27).box(24, 6, 'ember').box(25, 6).foe('goblin', 33).fill(30, 3, 2, 1, T.STONE);
  b.fill(36, 0, 18, 1, T.LAVA).ground(39, 41, 4).ground(44, 46, 6).ground(49, 51, 5).row(39, 4, 2).row(44, 6, 2).row(49, 5, 2).foe('bat', 47, 9);
  b.plank(45, 11, 3).plank(41, 9, 2).page(46, 11);
  b.ground(54, 74, 4).lantern(55).foe('skeleton', 60).foe('orc', 65).foe('imp', 73, 6).fill(69, 4, 2, 1, T.SPIKE).brick(60, 7, 2).box(62, 7, 'heart').brick(63, 7, 2).row(60, 8, 5);
  b.ground(72, 74, 6);
  b.fill(74, 0, 24, 1, T.LAVA).mover(77, 6, 83, 6, 4.5).mover(87, 6, 87, 10, 4).mover(91, 9, 96, 6, 5).arc(76, 7, 8, 1).foe('bat', 85, 12);
  b.plank(88, 13, 3).page(89, 13);
  b.ground(98, 122, 5).lantern(99).foe('goblin', 105).foe('goblin', 107).foe('skeleton', 110).fill(112, 5, 2, 2, T.STONE).foe('orc', 117).box(108, 8, 'gale').box(109, 8);
  b.fill(122, 0, 6, 1, T.LAVA).plank(124, 7, 2).row(124, 7, 2);
  b.ground(128, 146, 5).fill(131, 5, 2, 1, T.SPIKE).foe('skeleton', 135).foe('orc', 140).foe('bat', 137, 11).foe('wraith', 137, 8).spring(143, 27).plank(137, 13, 5).row(138, 13, 4).page(137, 13);
  b.ground(146, 188, 4).lantern(149).box(152, 7, 'heart').box(153, 7, 'moon').row(155, 4, 3);
  b.arena = { x0: 159, x1: 181, mid: 170, floor: 4, boss: 'dragon' };
  b.plank(165, 7, 3).plank(172, 7, 3);
  b.exit(170);
  b.foe('shellback', 102).foe('thornbud', 145).chief('orc', 118, 'storm').trove(155, 4);
  return b;
}

export const LEVELS = [woods, marsh, caves, sky, canyon, snow, ruins, crypt, forge, keep];
