// World Rules — physics helpers + tiny audio synth
import * as THREE from 'three';

// A body: { pos: Vector3 (bottom center), size: [w,h,d], vel: Vector3 }
export function aabbOf(pos, size) {
  return {
    min: [pos.x - size[0] / 2, pos.y, pos.z - size[2] / 2],
    max: [pos.x + size[0] / 2, pos.y + size[1], pos.z + size[2] / 2]
  };
}
export function overlaps(a, b) {
  return a.min[0] < b.max[0] && a.max[0] > b.min[0] &&
         a.min[1] < b.max[1] && a.max[1] > b.min[1] &&
         a.min[2] < b.max[2] && a.max[2] > b.min[2];
}

// Move body axis-by-axis against colliders (array of {min,max}).
// Returns { grounded, hitPlatform } — grounded when blocked while moving down.
export function moveBody(body, dt, colliders) {
  const res = { grounded: false, ground: null };
  const axes = ['x', 'y', 'z'];
  const ai = { x: 0, y: 1, z: 2 };
  for (const ax of axes) {
    const i = ai[ax];
    const delta = body.vel[ax] * dt;
    if (delta === 0) continue;
    body.pos[ax] += delta;
    for (const c of colliders) {
      let bb = aabbOf(body.pos, body.size);
      if (!overlaps(bb, c)) continue;
      if (delta > 0) body.pos[ax] = c.min[i] - (ax === 'y' ? body.size[1] : body.size[i] / 2) - 0.001 * (ax === 'y' ? 0 : 1);
      else body.pos[ax] = c.max[i] + (ax === 'y' ? 0 : body.size[i] / 2) + (ax === 'y' ? 0.001 : 0.001);
      if (ax === 'y') {
        if (delta < 0) { res.grounded = true; res.ground = c; }
        body.vel.y = 0;
      } else {
        body.vel[ax] = 0;
      }
    }
  }
  return res;
}

// Clamp body inside room, with optional open doorway on z=0 wall.
export function clampRoom(body, room, doorX, doorW, doorH, doorOpen) {
  const [w, h, d] = room;
  const hx = body.size[0] / 2, hz = body.size[2] / 2;
  if (body.pos.x < hx) { body.pos.x = hx; body.vel.x = 0; }
  if (body.pos.x > w - hx) { body.pos.x = w - hx; body.vel.x = 0; }
  if (body.pos.y < 0) { body.pos.y = 0; if (body.vel.y < 0) body.vel.y = 0; }
  if (body.pos.y > h - body.size[1]) { body.pos.y = h - body.size[1]; if (body.vel.y > 0) body.vel.y = 0; }
  const inDoor = doorOpen && Math.abs(body.pos.x - doorX) < doorW / 2 && body.pos.y < doorH;
  if (!inDoor) {
    if (body.pos.z < hz) { body.pos.z = hz; body.vel.z = 0; }
  }
  if (body.pos.z > d - hz) { body.pos.z = d - hz; body.vel.z = 0; }
}

// ---- audio ----
let ctx = null;
export function ensureAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  if (ctx && !ctx._amb) {
    ctx._amb = true;
    const m = ctx.createGain(); m.gain.value = 0.06; m.connect(ctx.destination);
    [55, 110.4, 165.7].forEach((f, i) => { const o = ctx.createOscillator(); o.type = i ? 'sine' : 'sawtooth'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = i ? 0.25 : 0.12; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; o.connect(lp); lp.connect(g); g.connect(m); o.start(); });
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) { l = l * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = l * 6; }
    const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true; const ng = ctx.createGain(); ng.gain.value = 0.5; ns.connect(ng); ng.connect(m); ns.start();
  }
}
function tone(freq, dur, type = 'sine', vol = 0.15, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + dur);
}
export const sfx = {
  jump: () => tone(300, 0.12, 'square', 0.06, 150),
  law: () => { tone(220, 0.25, 'sawtooth', 0.08, 440); tone(440, 0.3, 'sine', 0.06, 220); },
  pad: () => { tone(660, 0.15, 'sine', 0.12); setTimeout(() => tone(880, 0.2, 'sine', 0.12), 90); },
  door: () => tone(140, 0.7, 'sawtooth', 0.08, 180),
  throw: () => tone(500, 0.15, 'triangle', 0.08, -250),
  win: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.12), i * 130)); },
  deny: () => tone(160, 0.2, 'square', 0.08, -60)
};
