import { World, STEP } from './sim.js';
import { LEVELS } from './levels.js';
import { View } from './view.js';
import * as snd from './audio.js';
import * as input from './input.js';

const $ = (id) => document.getElementById(id), body = document.body;
const view = new View($('stage')), chapters = LEVELS.map((f) => f());
let world, chapter = 0, lives = 3, mode = 'title', acc = 0, last = 0, clock = 0, freeze = 0, hud = '', resultAt = 0;

let save = { pages: {}, best: {}, done: 0, muted: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem('runaway-storybook') || '{}') }; } catch { /* storage blocked: play without saving */ }
const store = () => { try { localStorage.setItem('runaway-storybook', JSON.stringify(save)); } catch { /* same */ } };
const time = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

function setMode(m) {
  mode = m; body.dataset.mode = m; input.clear(); snd.hush(m === 'pause');
  if (m === 'play') document.activeElement?.blur?.(); // so Space jumps instead of pressing a button
  const first = { title: 'play', pause: 'resume', result: 'next', over: 'retry' }[m]; if (first) $(first).focus({ preventScroll: true });
}
function toTitle() {
  chapter = 0; world = new World(chapters[0]); view.load(world, 'woods'); view.stage(true); snd.setSong('woods'); setMode('title');
  [...document.querySelectorAll('[data-chapter]')].forEach((b, i) => { const n = save.pages[i] || 0; b.querySelector('small').textContent = save.best[i] ? `${n} of 3 pages, ${time(save.best[i])}` : 'Not finished yet'; });
}
function start(i, fresh = true) {
  if (fresh) lives = 3; chapter = i; const c = chapters[i], comet = !fresh && world?.p.comet; world = new World(c, { lives, comet }); view.stage(false); view.load(world, c.theme); snd.setSong(c.theme); hud = '';
  $('card-n').textContent = 'Chapter ' + ['one', 'two', 'three'][i]; $('card-t').textContent = c.name; $('card-s').textContent = c.intro; const k = $('card'); k.classList.remove('go'); void k.offsetWidth; k.classList.add('go'); $('boss').hidden = true; acc = 0; setMode('play');
}
function finish() {
  save.pages[chapter] = Math.max(save.pages[chapter] || 0, world.pageCount); save.best[chapter] = Math.min(save.best[chapter] || 1e9, world.time); store(); lives = world.lives;
  const end = chapter === LEVELS.length - 1, all = world.pageCount === 3; $('res-t').textContent = end ? 'The storybook is whole again' : `${chapters[chapter].name}, finished`;
  $('res-s').textContent = end ? 'Malik closes the cover, sets it back on Grandma Rose’s shelf, and leaves the lamp on. Just in case.' : all ? 'Every missing page is back where it belongs.' : `${3 - world.pageCount} missing ${world.pageCount === 2 ? 'page is' : 'pages are'} still out there.`;
  $('res-pages').textContent = `${world.pageCount} of 3`; $('res-stars').textContent = `${world.coinCount}`; $('res-kills').textContent = `${world.kills}`; $('res-time').textContent = time(world.time); $('next').textContent = end ? 'Back to the cover' : 'Next chapter'; setMode('result');
}
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C3 14.500 2 10.500 2 7.800 2 4.800 4.300 3 6.800 3 9 3 11 4.200 12 6.200 13 4.200 15 3 17.200 3 19.700 3 22 4.800 22 7.800 22 10.500 21 14.500 12 21Z"/></svg>';
function drawHud() {
  const p = world.p, boss = world.enemies.find((e) => e.type === 'dragon' && !e.dead), k = [p.hearts, p.comet, world.lives, world.coinCount, world.pages.map((q) => +q.got).join(''), boss?.hp].join(); if (k === hud) return; hud = k;
  $('hearts').innerHTML = [0, 1, 2].map((i) => `<i class="${i < p.hearts ? 'full' : ''}">${HEART}</i>`).join(''); $('hearts').setAttribute('aria-label', `${p.hearts} hearts`); $('comet').hidden = !p.comet;
  $('lives').textContent = world.lives; $('stars').textContent = world.coinCount; world.pages.forEach((q, i) => $('pages').children[i].classList.toggle('got', q.got)); $('boss').hidden = !boss; if (boss) $('boss-hp').style.width = boss.hp / 9 * 100 + '%';
}
function onEvents() {
  for (const e of world.events) {
    view.on(e); snd.play(e.type);
    if (e.type === 'boss') snd.setSong('boss'); if (e.type === 'bossdead') { snd.setSong('keep'); freeze = 0.25; } if (e.type === 'respawn') snd.setSong(chapters[chapter].theme);
    if (e.type === 'kill' || e.type === 'stomp') freeze = Math.max(freeze, 0.045); if (e.type === 'bosshit' || e.type === 'hurt') freeze = 0.09;
    if (e.type === 'win') resultAt = 2.3; if (e.type === 'over') setMode('over');
  }
  world.events.length = 0;
}
function loop(now) {
  requestAnimationFrame(loop); const raw = now - last, dt = Math.min(0.05, raw / 1000 || 0); last = now; input.pad(menu); if (mode === 'pause') return;
  clock += dt; if (raw < 200) view.watch(raw);
  if (mode === 'play') {
    if (freeze > 0) freeze -= dt; else { acc += dt; let i = null; while (acc >= STEP) { i = i ? { ...i, jumpPressed: false, attackPressed: false } : input.read(); world.step(i); acc -= STEP; if (world.events.length) { onEvents(); if (mode !== 'play' || freeze > 0) { acc = 0; break; } } } }
    drawHud(); if (world.state === 'won' && world.stateT > resultAt) finish();
  } else if (mode === 'result') { world.step({}); world.events.length = 0; }
  view.frame(freeze > 0 ? dt * 0.15 : dt, clock);
}
function menu(what) {
  if (what === 'mute') { save.muted = !save.muted; store(); showMute(); } if (what === 'pause') { if (mode === 'play') setMode('pause'); else if (mode === 'pause') setMode('play'); }
}
function showMute() { snd.setMuted(save.muted); for (const b of document.querySelectorAll('.mute')) { b.setAttribute('aria-pressed', save.muted); b.textContent = save.muted ? 'Sound off' : 'Sound on'; } }

input.listen($('touch'), menu); addEventListener('pointerdown', () => snd.unlock()); addEventListener('keydown', () => snd.unlock()); addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') body.classList.add('touch'); });
if (matchMedia('(pointer: coarse)').matches) body.classList.add('touch');
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') setMode('pause'); }); addEventListener('blur', () => { if (mode === 'play') setMode('pause'); });
const click = (id, f) => $(id).addEventListener('click', () => { snd.unlock(); snd.play('tap'); f(); });
click('play', () => start(0)); document.querySelectorAll('[data-chapter]').forEach((b, i) => b.addEventListener('click', () => { snd.unlock(); snd.play('tap'); start(i); }));
click('pause', () => menu('pause')); click('resume', () => setMode('play')); click('restart', () => start(chapter)); click('quit', toTitle); click('next', () => (chapter + 1 < LEVELS.length ? start(chapter + 1, false) : toTitle())); click('again', () => start(chapter)); click('retry', () => start(chapter)); click('leave', toTitle);
document.querySelectorAll('.mute').forEach((b) => b.addEventListener('click', () => menu('mute')));
showMute(); toTitle(); $('loading').remove(); requestAnimationFrame((t) => { last = t; loop(t); });
window.storybook = { get world() { return world; }, view, start, get mode() { return mode; }, drawHud };
