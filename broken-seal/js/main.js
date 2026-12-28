import { World, STEP, ENEMY, WEAPON } from './sim.js';
import { loadBosses } from './bosses.js';
import { LEVELS } from './levels.js';
import { View } from './view.js';
import * as snd from './audio.js';
import * as input from './input.js';

const $ = (id) => document.getElementById(id), body = document.body;
const view = new View($('stage')), chapters = LEVELS.map((f) => f());
let world, chapter = 0, lives = 3, mode = 'title', acc = 0, last = 0, clock = 0, freeze = 0, hud = '', resultAt = 0;

// Progress is kept by place, so chapters can move without losing anyone's pages.
const KEY = 'broken-seal'; let save = { pages: {}, best: {}, muted: false };
try {
  const now = localStorage.getItem(KEY), old = !now && JSON.parse(localStorage.getItem('runaway-storybook') || 'null'); if (now) save = { ...save, ...JSON.parse(now) };
  if (old) { save.muted = !!old.muted; ['woods', 'caves', 'keep'].forEach((k, i) => { if (old.best?.[i]) { save.best[k] = old.best[i]; save.pages[k] = old.pages?.[i] || 0; } }); }
} catch { /* storage blocked: play without saving */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* same */ } };
const time = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

function setMode(m) {
  mode = m; body.dataset.mode = m; input.clear(); snd.hush(m === 'pause');
  if (m === 'play') document.activeElement?.blur?.(); // so Space jumps instead of pressing a button
  const first = { title: 'play', chapters: 'back', pause: 'resume', result: 'next', over: 'retry' }[m]; if (first) $(first).focus({ preventScroll: true });
}
const NUM = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], key = (i) => chapters[i].theme;
const pieces = () => chapters.filter((c) => save.best[c.theme]).length, nextUp = () => chapters.findIndex((c) => !save.best[c.theme]);
// The seal: a ring of ten pieces, gold where a chapter is finished.
function seal(el, fresh = -1) {
  const p = (a, r) => (50 + Math.sin(a) * r).toFixed(1) + ' ' + (50 - Math.cos(a) * r).toFixed(1);
  el.innerHTML = chapters.map((c, i) => { const a = i / 10 * 6.2832 + 0.035, b = (i + 1) / 10 * 6.2832 - 0.035, m = (a + b) / 2; return `<path class="${save.best[c.theme] ? 'on' : ''}${i === fresh ? ' new' : ''}" d="M${p(a, 46)}A46 46 0 0 1 ${p(b, 46)}L${p(b, 27)}L${p(m, 23)}L${p(a, 27)}Z"/>`; }).join('') + '<path class="core" d="m50 33 5 11 12 1.500-9 8 2.500 12L50 59.500 39.500 65.500 42 53.500l-9-8L45 44Z"/>';
}
function toChapters() {
  chapters.forEach((c, i) => { const b = $('list').children[i], n = save.pages[c.theme] || 0, t = save.best[c.theme]; b.classList.toggle('done', !!t); b.querySelector('small').textContent = t ? `${n} of 3 pages, ${time(t)}` : 'Not finished'; });
  $('count').textContent = pieces() === 10 ? 'All ten seal pieces found' : `${pieces()} of 10 seal pieces found`; seal($('seal-list')); setMode('chapters'); $('chapters').scrollTop = 0;
}
function toTitle() {
  chapter = 0; world = new World(chapters[0]); view.load(world, 'woods'); view.stage(true); snd.setSong('woods'); setMode('title');
  const n = nextUp(); $('play').textContent = n < 0 ? 'Play again' : pieces() ? 'Continue' : 'Play';
}
function start(i, fresh = true) {
  if (fresh) lives = 3; chapter = i; const c = chapters[i], power = fresh ? null : world?.p.power; world = new World(c, { lives, power }); view.stage(false); view.load(world, c.theme); snd.setSong(c.theme); hud = '';
  $('card-n').textContent = 'Chapter ' + NUM[i]; $('card-t').textContent = c.name; $('card-s').textContent = c.intro; const k = $('card'); k.classList.remove('go'); void k.offsetWidth; k.classList.add('go'); $('tip').classList.remove('go'); $('boss').hidden = true; acc = 0; setMode('play');
}
function finish() {
  const k = key(chapter), had = pieces(); save.pages[k] = Math.max(save.pages[k] || 0, world.pageCount); save.best[k] = Math.min(save.best[k] || 1e9, world.time); store(); lives = world.lives;
  const end = chapter === LEVELS.length - 1, left = 10 - pieces(), miss = 3 - world.pageCount, isNew = pieces() > had; seal($('seal-res'), isNew ? chapter : -1);
  $('res-t').textContent = end && !left ? 'The seal is whole again' : `${chapters[chapter].name}, finished`;
  $('res-s').textContent = end && !left ? 'Malik closes the cover, sets it back on Grandma Rose’s shelf, and leaves the lamp on. Just in case.' : (left ? `${isNew ? 'Malik picks up a piece of the seal. ' : ''}${left} more to find.` : 'The seal is holding.') + (miss ? ` ${miss} missing ${miss === 1 ? 'page is' : 'pages are'} still out there.` : ' Every missing page is back.');
  $('res-pages').textContent = `${world.pageCount} of 3`; $('res-stars').textContent = `${world.coinCount}`; $('res-kills').textContent = `${world.kills}`; $('res-chain').textContent = `${world.bestChain}`; $('res-time').textContent = time(world.time); $('next').textContent = end ? 'Back to the start' : 'Next chapter'; setMode('result');
}
// A short line the first time each power turns up in a visit.
const told = new Set(); function tell(kind) { const W = WEAPON[kind]; if (!W || told.has(kind)) return; told.add(kind); $('tip-n').textContent = W.name; $('tip-s').textContent = W.tip + (told.size === 1 ? '. Hold the button to keep firing.' : '.'); const k = $('tip'); k.dataset.kind = kind; k.classList.remove('go'); void k.offsetWidth; k.classList.add('go'); }
// In the first chapter a move is explained just before the spot that wants it.
const HINTS = [[8, 'Combo', 'Keep throwing: every third yo-yo is a full circle.'], [22, 'Dash', 'Nothing can hurt you mid-dash.', 'C or Shift. ', 'Double arrow. '], [73, 'Shellback', 'Stomp it, then kick the shell into the goblins.'], [167, 'Wall jump', 'Lean on a wall and jump, side to side.'], [174, 'Ground pound', 'Loose bricks below. Hit them hard.', 'Down in mid-air. ', 'Down arrow in mid-air. ']], hinted = new Set(); let hintAt = 0;
function hint() { if (chapter || !world.p.ground || world.time < 4 || clock < hintAt) return; const x = world.p.x, i = HINTS.findIndex((h, n) => !hinted.has(n) && x > h[0] && x < h[0] + (n ? 9 : 14)); if (i < 0) return; hinted.add(i); hintAt = clock + 5; const [, n, s, k = '', t = ''] = HINTS[i], q = $('tip'); $('tip-n').textContent = n; $('tip-s').textContent = (body.classList.contains('touch') ? t : k) + s; q.dataset.kind = 'move'; q.classList.remove('go'); void q.offsetWidth; q.classList.add('go'); }
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C3 14.500 2 10.500 2 7.800 2 4.800 4.300 3 6.800 3 9 3 11 4.200 12 6.200 13 4.200 15 3 17.200 3 19.700 3 22 4.800 22 7.800 22 10.500 21 14.500 12 21Z"/></svg>';
function drawHud() {
  const p = world.p, boss = world.enemies.find((e) => ENEMY[e.type].boss && !e.dead), k = [p.hearts, p.power, world.lives, world.coinCount, world.pages.map((q) => +q.got).join(''), boss?.hp].join(); if (k === hud) return; hud = k;
  $('hearts').innerHTML = [0, 1, 2].map((i) => `<i class="${i < p.hearts ? 'full' : ''}">${HEART}</i>`).join(''); $('hearts').setAttribute('aria-label', `${p.hearts} hearts`); const W = WEAPON[p.power]; $('power').hidden = !W; if (W) { $('power').dataset.kind = p.power; $('power-name').textContent = W.name; }
  $('lives').textContent = world.lives; $('stars').textContent = world.coinCount; world.pages.forEach((q, i) => $('pages').children[i].classList.toggle('got', q.got)); $('boss').hidden = !boss; if (boss) { $('boss-name').textContent = ENEMY[boss.type].name; $('boss-hp').style.width = boss.hp / ENEMY[boss.type].hp * 100 + '%'; }
}
function onEvents() {
  for (const e of world.events) {
    view.on(e); snd.play(e.type, e); if (e.type === 'power') tell(e.kind);
    if (e.type === 'boss') { snd.setSong(chapter < 4 ? 'duel' : 'boss'); $('boss-hp').style.width = '100%'; } if (e.type === 'bossdead') { snd.setSong(key(chapter)); freeze = 0.25; } if (e.type === 'respawn') snd.setSong(chapters[chapter].theme);
    if (e.type === 'kill' || e.type === 'stomp') freeze = Math.max(freeze, 0.045); if (e.type === 'bosshit') freeze = Math.max(freeze, e.light ? 0.02 : 0.09); if (e.type === 'hurt') freeze = 0.09;
    const buzz = { hurt: 0.8, bosshit: e.light ? 0.15 : 0.6, quake: 0.55, kill: 0.25, stomp: 0.2, die: 1, bossdead: 1, slam: 0.5 }[e.type]; if (buzz) input.rumble(buzz); if (e.type === 'quake') freeze = Math.max(freeze, 0.05); if (e.type === 'chain') $('chain-n').textContent = e.n;
    if (e.type === 'win') resultAt = 2.3; if (e.type === 'over') setMode('over');
  }
  world.events.length = 0;
}
// The rules run at a fixed 120 steps a second; the screen may not. Everything that moves is drawn between its last two steps.
const movers = []; const moving = (f) => { f(world.p); for (const l of [world.enemies, world.shots, world.items, world.platforms]) for (const o of l) f(o); for (const e of world.enemies) if (e.fists) e.fists.forEach(f); };
function mark() { moving((o) => { o._x = o.x; o._y = o.y; }); }
function between(k) { movers.length = 0; moving((o) => { if (o._x === undefined) return; const dx = o.x - o._x, dy = o.y - o._y; if (Math.abs(dx) + Math.abs(dy) > 1.2 || !dx && !dy) return; movers.push([o, o.x, o.y]); o.x = o._x + dx * k; o.y = o._y + dy * k; }); }
function settle() { for (const [o, x, y] of movers) { o.x = x; o.y = y; } }
function loop(now) {
  requestAnimationFrame(loop); const raw = now - last, dt = Math.min(0.05, raw / 1000 || 0); last = now; input.pad(menu); if (mode === 'pause') return;
  clock += dt; if (raw < 200) view.watch(raw);
  if (mode === 'play') {
    if (freeze > 0) freeze -= dt; else { acc += dt; let i = null; while (acc >= STEP) { i = i ? { ...i, jumpPressed: false, attackPressed: false, dashPressed: false, downPressed: false } : input.read(); mark(); world.step(i); acc -= STEP; if (world.events.length) { onEvents(); if (mode !== 'play' || freeze > 0) { acc = 0; break; } } } }
    drawHud(); hint(); const n = world.chain; $('chain').hidden = n < 2; if (n >= 2) $('chain-t').style.transform = `scaleX(${Math.max(0, world.chainT / 2.4)})`; if (world.state === 'won' && world.stateT > resultAt) finish();
  } else if (mode === 'result') { world.step({}); world.events.length = 0; }
  if (mode === 'play') between(acc / STEP); view.frame(freeze > 0 ? dt * 0.15 : dt, clock); if (mode === 'play') settle(); pointer();
}
function menu(what) {
  if (what === 'mute') { save.muted = !save.muted; store(); showMute(); } if (what === 'pause') { if (mode === 'play') setMode('pause'); else if (mode === 'pause') setMode('play'); }
}
function showMute() { snd.setMuted(save.muted); for (const b of document.querySelectorAll('.mute')) { b.setAttribute('aria-pressed', save.muted); b.textContent = save.muted ? 'Sound off' : 'Sound on'; } }

input.listen($('touch'), menu); addEventListener('pointerdown', () => snd.unlock()); addEventListener('keydown', () => snd.unlock()); addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') body.classList.add('touch'); });
if (matchMedia('(pointer: coarse)').matches) body.classList.add('touch');
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') setMode('pause'); }); addEventListener('blur', () => { if (mode === 'play') setMode('pause'); });
const click = (id, f) => $(id).addEventListener('click', () => { snd.unlock(); snd.play('tap'); f(); });
$('list').innerHTML = chapters.map((c, i) => `<button style="--c:${['#2f7d32', '#a8521f', '#3b45a8', '#b03a78', '#b3372a', '#1f6f9c', '#8a6414', '#23635c', '#4a4560', '#8f2150'][i]}"><b>${i + 1}</b><span>${c.name}<small></small></span></button>`).join('');
[...$('list').children].forEach((b, i) => b.addEventListener('click', () => { snd.unlock(); snd.play('tap'); start(i); }));
click('play', () => start(Math.max(0, nextUp()))); click('pick', toChapters); click('back', toTitle);
click('pause', () => menu('pause')); click('resume', () => setMode('play')); click('restart', () => start(chapter)); click('quit', toTitle); click('next', () => (chapter + 1 < LEVELS.length ? start(chapter + 1, false) : toTitle())); click('again', () => start(chapter)); click('retry', () => start(chapter)); click('leave', toTitle);
document.querySelectorAll('.mute').forEach((b) => b.addEventListener('click', () => menu('mute')));
showMute(); toTitle(); $('loading').remove(); requestAnimationFrame((t) => { last = t; loop(t); });
// In portrait a boss can wander past the edge; an arrow says which way.
let offWas = 0; const pointer = () => { const o = mode === 'play' ? view.off || 0 : 0; if (o !== offWas) { offWas = o; $('off').hidden = !o; $('off').dataset.side = o; } };
window.storybook = { ready: loadBosses(), get world() { return world; }, view, start, get mode() { return mode; }, drawHud };
