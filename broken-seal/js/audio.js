// All sound is synthesised: no audio files. Music is a small step sequencer.
let ac, master, music, fx, noise, timer = 0, song = null, step = 0, next = 0, muted = false;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(comp);
  music = ac.createGain(); music.gain.value = 0.42; music.connect(master); fx = ac.createGain(); fx.gain.value = 0.7; fx.connect(master);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  if (song) next = ac.currentTime + 0.1;
}
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.02); }
export function hush(q) { if (music) music.gain.setTargetAtTime(q ? 0.12 : 0.42, ac.currentTime, 0.1); }

function tone(f0, f1, dur, { type = 'square', vol = 0.2, at = 0, out = fx, attack = 0.004, cut = 0 } = {}) {
  if (!ac) return; const t = Math.max(ac.currentTime, at || ac.currentTime), o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let n = o; if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); n = f; } n.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(dur, { vol = 0.2, at = 0, freq = 2000, type = 'lowpass', to = 0, out = fx } = {}) {
  if (!ac) return; const t = Math.max(ac.currentTime, at || ac.currentTime), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
const tune = (notes, gap, o = {}) => { if (ac) notes.forEach((n, i) => tone(hz(n), hz(n), o.len || gap * 1.8, { type: 'triangle', vol: 0.26, ...o, at: ac.currentTime + i * gap })); };
let chain = 0, chainT = 0;
const FX = {
  jump: () => tone(300, 680, 0.17, { type: 'triangle', vol: 0.3 }), land: () => hiss(0.07, { vol: 0.1, freq: 700 }),
  throw: () => { tone(900, 420, 0.18, { type: 'sine', vol: 0.13 }); hiss(0.2, { vol: 0.1, freq: 1200, to: 4200, type: 'bandpass' }); },
  coin: () => { const n = ac?.currentTime || 0; chain = n - chainT < 0.6 ? Math.min(chain + 1, 9) : 0; chainT = n; const k = 83 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][chain]; tune([k, k + 5], 0.055, { vol: 0.17, len: 0.16 }); },
  page: () => tune([72, 76, 79, 84, 88, 91], 0.075, { vol: 0.26, len: 0.4 }), life: () => tune([76, 79, 88, 84, 86, 91], 0.09), power: () => tune([67, 71, 74, 79, 83], 0.06, { type: 'square', vol: 0.12 }),
  stomp: () => { tone(340, 90, 0.14, { vol: 0.25, type: 'triangle' }); hiss(0.08, { vol: 0.25, freq: 1500 }); }, kill: () => tone(560, 130, 0.24, { type: 'sawtooth', vol: 0.12, cut: 1800 }),
  hit: () => tone(220, 110, 0.13, { vol: 0.16 }), bones: () => [0, 1, 2, 3].forEach((i) => tone(900 - i * 130, 700, 0.05, { vol: 0.12, at: (ac?.currentTime || 0) + i * 0.045 })), clang: () => { tone(1900, 1850, 0.28, { vol: 0.09 }); tone(2670, 2600, 0.22, { vol: 0.07 }); },
  puff: () => hiss(0.16, { vol: 0.16, freq: 1800, to: 300 }), hurt: () => { tone(420, 140, 0.28, { type: 'sawtooth', vol: 0.2, cut: 1500 }); hiss(0.1, { vol: 0.18, freq: 900 }); }, die: () => tune([72, 71, 67, 64, 60, 55], 0.12, { vol: 0.26 }), over: () => tune([64, 62, 60, 55], 0.24, { len: 0.6 }),
  respawn: () => tune([60, 67, 72], 0.08, { vol: 0.2 }), checkpoint: () => tune([67, 72, 76, 79], 0.09, { vol: 0.24, len: 0.4 }), spring: () => tone(170, 900, 0.32, { type: 'triangle', vol: 0.32 }), bump: () => tone(200, 320, 0.09, { vol: 0.18 }), thud: () => tone(130, 80, 0.08, { vol: 0.2 }),
  break: () => { hiss(0.2, { vol: 0.35, freq: 2600, to: 300 }); tone(180, 60, 0.12, { vol: 0.2 }); }, roar: () => { tone(150, 48, 1.1, { type: 'sawtooth', vol: 0.32, cut: 700, attack: 0.08 }); tone(97, 40, 1.2, { type: 'square', vol: 0.2, cut: 500, attack: 0.1 }); hiss(1.1, { vol: 0.3, freq: 900, to: 200 }); },
  fire: () => hiss(0.4, { vol: 0.25, freq: 500, to: 1800, type: 'bandpass' }), flap: () => hiss(0.35, { vol: 0.25, freq: 400, to: 150 }), slam: () => { tone(110, 30, 0.45, { type: 'sine', vol: 0.6 }); hiss(0.3, { vol: 0.35, freq: 500 }); }, bosshit: () => { tone(500, 90, 0.35, { type: 'sawtooth', vol: 0.24, cut: 1800 }); hiss(0.15, { vol: 0.3, freq: 2400 }); },
  crack: () => { hiss(0.09, { vol: 0.2, freq: 1400 }); tone(210, 150, 0.08, { vol: 0.12 }); }, crumble: () => { hiss(0.3, { vol: 0.22, freq: 900, to: 200 }); tone(120, 50, 0.2, { type: 'sine', vol: 0.25 }); }, swing: () => { hiss(0.22, { vol: 0.26, freq: 900, to: 4500, type: 'bandpass' }); tone(700, 260, 0.18, { type: 'triangle', vol: 0.14 }); },
  bossdead: () => { FX.roar(); tune([60, 64, 67, 72, 76, 79, 84], 0.12, { len: 0.5 }); }, win: () => tune([67, 72, 76, 79, 76, 79, 84], 0.11, { len: 0.42, vol: 0.28 }), tap: () => tune([79, 84], 0.05, { vol: 0.16, len: 0.12 }),
};
// Every power has its own voice.
const now = () => ac?.currentTime || 0, SHOT = {
  comet: () => { tone(1250, 620, 0.12, { type: 'square', vol: 0.09, cut: 3800 }); tone(1900, 1300, 0.08, { type: 'sine', vol: 0.08 }); }, ember: () => { hiss(0.22, { vol: 0.24, freq: 700, to: 2200, type: 'bandpass' }); tone(260, 120, 0.16, { type: 'sawtooth', vol: 0.13, cut: 900 }); },
  frost: () => { tone(2300, 1500, 0.16, { type: 'triangle', vol: 0.13 }); tone(3100, 2700, 0.2, { type: 'sine', vol: 0.06, at: now() + 0.03 }); hiss(0.1, { vol: 0.08, freq: 6000, type: 'highpass' }); }, storm: () => { hiss(0.18, { vol: 0.28, freq: 5200, to: 700 }); tone(1500, 110, 0.2, { type: 'sawtooth', vol: 0.15, cut: 3200 }); tone(90, 45, 0.25, { type: 'sine', vol: 0.3 }); },
  gale: () => { for (let i = 0; i < 3; i++) hiss(0.16, { vol: 0.15, freq: 1100 + i * 500, to: 4200, type: 'bandpass', at: now() + i * 0.03 }); }, moon: () => { tone(620, 930, 0.22, { type: 'sine', vol: 0.18 }); tone(930, 1240, 0.24, { type: 'sine', vol: 0.09, at: now() + 0.05 }); },
};
Object.assign(FX, {
  dash: () => { hiss(0.2, { vol: 0.3, freq: 700, to: 5200, type: 'bandpass' }); tone(380, 820, 0.12, { type: 'triangle', vol: 0.16 }); }, walljump: () => { hiss(0.06, { vol: 0.2, freq: 1200 }); tone(360, 800, 0.17, { type: 'triangle', vol: 0.3 }); }, pound: () => tone(820, 420, 0.16, { type: 'triangle', vol: 0.18 }),
  quake: () => { tone(150, 34, 0.32, { type: 'sine', vol: 0.55 }); hiss(0.2, { vol: 0.32, freq: 900, to: 200 }); }, thump: () => { tone(120, 36, 0.3, { type: 'sine', vol: 0.45 }); hiss(0.16, { vol: 0.22, freq: 600 }); }, spin: () => { for (let i = 0; i < 3; i++) hiss(0.15, { vol: 0.15, freq: 900 + i * 500, to: 3800, type: 'bandpass', at: now() + i * 0.1 }); tone(520, 1040, 0.34, { type: 'sine', vol: 0.12 }); },
  notice: () => { tone(880, 880, 0.05, { vol: 0.07 }); tone(1320, 1320, 0.09, { vol: 0.07, at: now() + 0.05 }); }, chain: (e) => tune([72 + Math.min(12, e.n * 2), 79 + Math.min(12, e.n * 2)], 0.06, { vol: 0.16, len: 0.18 }),
  kick: () => { tone(620, 240, 0.12, { type: 'square', vol: 0.12 }); hiss(0.08, { vol: 0.2, freq: 2400 }); }, knock: () => { tone(900, 500, 0.07, { type: 'triangle', vol: 0.18 }); hiss(0.04, { vol: 0.12, freq: 1800 }); }, toss: () => hiss(0.14, { vol: 0.14, freq: 900, to: 2400, type: 'bandpass' }), draw: () => tone(1500, 2300, 0.12, { type: 'sine', vol: 0.07 }),
  squeak: () => { tone(1900, 2700, 0.09, { type: 'triangle', vol: 0.09 }); tone(2700, 1900, 0.12, { type: 'triangle', vol: 0.07, at: now() + 0.09 }); }, grunt: () => tone(130, 78, 0.24, { type: 'sawtooth', vol: 0.2, cut: 600 }), fade: () => tone(700, 260, 0.35, { type: 'sine', vol: 0.09 }), wail: () => { tone(340, 760, 0.3, { type: 'sine', vol: 0.15 }); hiss(0.4, { vol: 0.1, freq: 700, to: 2200, type: 'bandpass' }); },
  shoot: (e) => SHOT[e.kind]?.(), pop: () => { tone(760, 300, 0.09, { type: 'triangle', vol: 0.14 }); hiss(0.07, { vol: 0.1, freq: 3000 }); }, blast: () => { hiss(0.28, { vol: 0.3, freq: 1500, to: 180 }); tone(170, 50, 0.22, { type: 'sine', vol: 0.35 }); }, hop: () => tone(300, 420, 0.06, { type: 'triangle', vol: 0.09 }),
  freeze: () => tune([96, 91, 86, 98], 0.035, { type: 'sine', vol: 0.12, len: 0.22 }), shatter: () => { hiss(0.28, { vol: 0.25, freq: 5200, type: 'highpass' }); [2600, 3300, 2100, 3900].forEach((f, i) => tone(f, f * 0.9, 0.12, { type: 'triangle', vol: 0.08, at: now() + i * 0.035 })); }, lost: () => tune([79, 74, 67], 0.06, { type: 'square', vol: 0.09 }),
  lob: () => { tone(280, 560, 0.2, { type: 'triangle', vol: 0.18 }); hiss(0.14, { vol: 0.12, freq: 900, to: 2400, type: 'bandpass' }); }, erupt: () => { hiss(0.22, { vol: 0.28, freq: 900, to: 220 }); tone(130, 260, 0.12, { type: 'sawtooth', vol: 0.15, cut: 700 }); }, burst: () => { FX.slam(); hiss(0.5, { vol: 0.32, freq: 1600, to: 200 }); }, rumble: () => { tone(48, 60, 0.85, { type: 'sawtooth', vol: 0.32, cut: 170, attack: 0.15 }); hiss(0.8, { vol: 0.16, freq: 240 }); },
  croak: () => { for (let i = 0; i < 5; i++) tone(120 - i * 5, 82, 0.05, { type: 'sawtooth', vol: 0.28, cut: 900, at: now() + i * 0.05 }); }, lick: () => { tone(190, 900, 0.14, { type: 'triangle', vol: 0.26 }); hiss(0.1, { vol: 0.2, freq: 1300 }); }, blub: () => tone(280, 720, 0.12, { type: 'sine', vol: 0.26 }), hiss: () => { hiss(0.55, { vol: 0.24, freq: 5200, type: 'highpass' }); for (let i = 0; i < 6; i++) tone(1500 - i * 60, 900, 0.03, { vol: 0.06, at: now() + i * 0.05 }); }, spit: () => { hiss(0.14, { vol: 0.24, freq: 2600, to: 700, type: 'bandpass' }); tone(420, 180, 0.12, { type: 'triangle', vol: 0.18 }); }, webbed: () => { hiss(0.25, { vol: 0.2, freq: 700 }); tone(260, 130, 0.25, { type: 'triangle', vol: 0.2 }); },
  screech: () => { tone(1450, 2100, 0.12, { type: 'sawtooth', vol: 0.12, cut: 4200 }); tone(2100, 1050, 0.45, { type: 'sawtooth', vol: 0.13, cut: 4200, at: now() + 0.11 }); }, roll: () => { tone(66, 88, 1.1, { type: 'triangle', vol: 0.36, attack: 0.1 }); hiss(1.1, { vol: 0.2, freq: 420 }); }, punch: () => { tone(90, 210, 0.3, { type: 'sawtooth', vol: 0.2, cut: 700 }); hiss(0.35, { vol: 0.26, freq: 500, to: 2600, type: 'bandpass' }); }, refill: () => {},
});
export const play = (name, e = {}) => { if (ac) FX[name]?.(e); };

// chords as semitone roots, melody in scale steps over 32 sixteenths; '.' rests
const SONGS = {
  woods: { bpm: 112, swing: 0.16, root: 60, chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], lead: ['4.5.7...9.7.5.4.2.4.5...4.......', '9.7.9...c.b.9.7.5.7.9...7.......'], drum: ['k..k..k.k..k....', '....s.......s..s', 'h.hhh.hhh.hhh.hh'], voice: 'triangle' },
  caves: { bpm: 92, swing: 0.2, root: 57, chords: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], lead: ['c...a.7...5...7.3...5.7.........', '7...a.c...e...c.a...7.5.........'], drum: ['k.....k...k.....', '....s.......s...', 'h..hh..hh..hh.hh'], voice: 'sine' },
  marsh: { bpm: 88, swing: 0.24, root: 62, chords: [[0, 3, 7], [5, 9, 12], [10, 14, 17], [0, 3, 7]], lead: ['7...a.9.7...5...3.5.7...a.......', 'c...a.7...9.7...5.3.0...........'], drum: ['k.....k..k......', '....s.......s...', 'h.h..hh.h.h..hh.'], voice: 'triangle' },
  sky: { bpm: 120, swing: 0.1, root: 65, chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], lead: ['7...4.7.b...9.7.c...b.9.7.......', '9.b.c...e...c.b.9...7...4.......'], drum: ['k...k...k...k.k.', '....s.......s...', 'h.hhh.hhh.hhh.hh'], voice: 'triangle' },
  canyon: { bpm: 104, swing: 0.12, root: 50, chords: [[0, 4, 7], [1, 5, 8], [0, 4, 7], [10, 13, 17]], lead: ['0.1.4.5.4.1.0...4.5.7.8.7.5.4...', '7.8.a.c.a.8.7...5.4.1...0.......'], drum: ['k..k..k.k..k.kk.', '......s.....s.ss', 'h..hh..hh..hh.h.'], voice: 'sawtooth' },
  snow: { bpm: 96, swing: 0.14, root: 64, chords: [[0, 4, 7], [4, 7, 11], [9, 12, 16], [5, 9, 12]], lead: ['7.b.e...b...7...9.c.e...........', 'c.b.9...7...4...2.4.7...........'], drum: ['k.......k.k.....', '....s.......s...', 'hhh.h.h.hhh.h.h.'], voice: 'sine' },
  ruins: { bpm: 100, swing: 0.18, root: 57, chords: [[0, 4, 7], [0, 4, 7], [5, 8, 12], [1, 5, 8]], lead: ['7.8.7.5.4...5...7...8.b.c.......', 'c.b.8.7.8...7.5.4.5.4.1.0.......'], drum: ['k..k..k..k..k...', '...s..s....s..s.', 'h.hh.hh.h.hh.hh.'], voice: 'triangle' },
  crypt: { bpm: 84, swing: 0.2, root: 53, chords: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 11, 14]], lead: ['c...b...c...7...8...7.5.7.......', '3...5...7...c...b...8...7.......'], drum: ['k.......k..k....', '........s.......', 'h...h.h.h...h.h.'], voice: 'sine' },
  forge: { bpm: 132, swing: 0.04, root: 52, chords: [[0, 3, 7], [0, 3, 7], [3, 7, 10], [5, 8, 12]], lead: ['0.0.3.5.6.5.3.0.0.0.3.5.7...a...', 'c.a.7.6.5.3.0...3.5.6.5.3...0...'], drum: ['k.k.k..kk.k.k..k', 's...s..ss...s.s.', 'h.h.hhh.h.h.hhhh'], voice: 'sawtooth' },
  keep: { bpm: 126, swing: 0.08, root: 55, chords: [[0, 3, 7], [0, 3, 7], [8, 12, 15], [7, 11, 14]], lead: ['0.3.7.5.3...2.0.3.5.7...8.7.5.3.', '7.8.a.c.a...8.7.8...7...5.3.2...'], drum: ['k..kk..kk.k.k...', '....s.......s.ss', 'hhh.hhh.hhh.hhhh'], voice: 'sawtooth' },
  duel: { bpm: 134, swing: 0.06, root: 57, chords: [[0, 3, 7], [5, 8, 12], [8, 12, 15], [7, 11, 14]], lead: ['7.7.c...b.c.a.8.7...5.7.3.......', 'c.c.f...e.f.d.c.b...8.b.7.......'], drum: ['k..kk...k..kk.k.', '....s..s....s...', 'hhh.hhh.hhh.hhhh'], voice: 'square' },
  boss: { bpm: 146, swing: 0, root: 52, chords: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [6, 9, 13]], lead: ['0.0.c.0.b.0.8.7.0.0.8.7.6.7.8.b.', 'c.c.b.8.7.8.b.c.d...c...b...8...'], drum: ['k.k.k.k.k.k.kkk.', '....s.......s..s', 'h.h.h.h.h.h.hhhh'], voice: 'sawtooth' },
};
export function setSong(name) { if (song === SONGS[name]) return; song = SONGS[name] || null; step = 0; if (ac) next = ac.currentTime + 0.12; timer ||= setInterval(pump, 40); }
function pump() {
  if (!ac || !song || ac.state !== 'running') return; if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.16) { note(song, step, next); const d = 15 / song.bpm; next += d * (step % 2 ? 1 - song.swing : 1 + song.swing); step++; }
}
function note(s, i, at) {
  const bar = Math.floor(i / 16), b = i % 16, ch = s.chords[bar % 4], o = { at, out: music }, [k, sn, h] = s.drum;
  if (k[b] === 'k') tone(150, 42, 0.17, { ...o, type: 'sine', vol: 0.75 }); if (sn[b] === 's') { hiss(0.13, { ...o, vol: 0.28, freq: 1900, type: 'highpass' }); tone(220, 140, 0.08, { ...o, type: 'triangle', vol: 0.25 }); } if (h[b] === 'h') hiss(0.035, { ...o, vol: b % 4 === 2 ? 0.13 : 0.07, freq: 7500, type: 'highpass' });
  if ('k..k..k...k..k..'[b] === 'k') tone(hz(s.root - 24 + ch[0] + (b === 13 ? 7 : 0)), hz(s.root - 24 + ch[0] + (b === 13 ? 7 : 0)), 0.24, { ...o, type: 'square', vol: 0.26, cut: 420 });
  if (b % 4 === 2 || b === 11) ch.forEach((n) => tone(hz(s.root + n), hz(s.root + n), 0.16, { ...o, type: 'triangle', vol: 0.09 }));
  if (Math.floor(bar / 4) % 3 !== 2 || s === SONGS.boss || s === SONGS.duel) { const c = s.lead[Math.floor(bar / 2) % 2][i % 32]; if (c !== '.') { const n = s.root + 12 + parseInt(c, 16); tone(hz(n), hz(n), 0.27, { ...o, type: s.voice, vol: s.voice === 'sawtooth' || s.voice === 'square' ? 0.1 : 0.22, cut: 2400, attack: 0.012 }); } }
}
