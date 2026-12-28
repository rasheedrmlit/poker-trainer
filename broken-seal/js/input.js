// Keyboard, touch and gamepad folded into one set of buttons.
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'jump', KeyX: 'attack', KeyJ: 'attack', KeyK: 'attack', ShiftLeft: 'dash', ShiftRight: 'dash', KeyC: 'dash', KeyL: 'dash' };
const held = { left: new Set(), right: new Set(), down: new Set(), jump: new Set(), attack: new Set(), dash: new Set() };
const pressed = { jump: false, attack: false, dash: false, down: false }, rest = () => { for (const k in pressed) pressed[k] = false; };
const set = (b, src, on) => { if (on) { if (!held[b].size && b in pressed) pressed[b] = true; held[b].add(src); } else held[b].delete(src); };

export function listen(root, onMenu) {
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) onMenu('pause'); return; } if (e.code === 'KeyM') { if (!e.repeat) onMenu('mute'); return; }
    const b = KEYS[e.code]; if (!b) return; if (document.body.dataset.mode === 'play') e.preventDefault(); if (!e.repeat) set(b, e.code, true);
  });
  addEventListener('keyup', (e) => { const b = KEYS[e.code]; if (b) set(b, e.code, false); }); addEventListener('blur', clear);
  // Touch: thumbs can slide between left and right without lifting.
  const zones = [...root.querySelectorAll('[data-btn]')], at = new Map();
  const hit = (x, y, group) => zones.find((z) => { const r = z.getBoundingClientRect(), pad = 14; return (!group || z.dataset.group === group) && x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad; });
  const release = (id) => { const z = at.get(id); if (z) { set(z.dataset.btn, 't' + id, false); z.classList.remove('on'); at.delete(id); } };
  root.addEventListener('pointerdown', (e) => { const z = hit(e.clientX, e.clientY); if (!z) return; e.preventDefault(); at.set(e.pointerId, z); set(z.dataset.btn, 't' + e.pointerId, true); z.classList.add('on'); });
  addEventListener('pointermove', (e) => { const z = at.get(e.pointerId); if (!z) return; const n = hit(e.clientX, e.clientY, z.dataset.group); if (n && n !== z) { release(e.pointerId); at.set(e.pointerId, n); set(n.dataset.btn, 't' + e.pointerId, true); n.classList.add('on'); } });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => release(e.pointerId)); root.addEventListener('contextmenu', (e) => e.preventDefault());
}
export function clear() { for (const s of Object.values(held)) s.clear(); rest(); }

let padStart = false;
export function pad(onMenu) {
  let g; try { g = [...(navigator.getGamepads?.() || [])].find(Boolean); } catch { return; } if (!g) return; const b = (i) => !!g.buttons[i]?.pressed, x = g.axes[0] || 0;
  set('left', 'pad', x < -0.35 || b(14)); set('right', 'pad', x > 0.35 || b(15)); set('down', 'pad', (g.axes[1] || 0) > 0.6 || b(13)); set('jump', 'pad', b(0)); set('attack', 'pad', b(2) || b(7)); set('dash', 'pad', b(1) || b(5) || b(6)); if (b(9) && !padStart) onMenu('pause'); padStart = b(9);
}
export function read() { const i = { left: held.left.size > 0, right: held.right.size > 0, down: held.down.size > 0, jump: held.jump.size > 0, attack: held.attack.size > 0, jumpPressed: pressed.jump, attackPressed: pressed.attack, dash: held.dash.size > 0, dashPressed: pressed.dash, downPressed: pressed.down }; rest(); return i; }
// A short buzz on pads and phones that can.
export function rumble(k) { try { const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (g?.vibrationActuator) g.vibrationActuator.playEffect('dual-rumble', { duration: 60 + k * 160, strongMagnitude: k, weakMagnitude: Math.min(1, k * 0.8) }); else if (document.body.classList.contains('touch')) navigator.vibrate?.(15 + k * 45); } catch { /* not supported */ } }
