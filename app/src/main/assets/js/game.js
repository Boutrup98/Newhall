// Simulation, missions, races, camera and the main loop.
'use strict';
const $ = i => document.getElementById(i), clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), money = n => '$' + Math.round(n).toLocaleString('en-US');
const KEY = 'newhall.save.1', DEBT = 6000;
const G = {
  S: null, mode: 'title', t: 0, cam: { h: 0, x: 0, z: 0, k: 1 }, inp: { steer: 0, gas: 0, brake: 0, hand: 0 }, p: null, traffic: [], peds: [], puffs: [], skids: [], mission: null, race: null, bars: [], flying: [], waypoint: null, route: null, routeT: 0, shake: 0, wrecks: [],
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.S)); } catch (e) {} },
  load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } },
  fresh(look) { return { v: 1, look, stage: 'new', money: 40, debt: 0, rep: 0, jobs: 0, cars: [], cur: 0, cap: 1, edges: [], ramps: [], done: {}, sound: true, music: true }; }
};
const RACES = {
  jason: { name: 'First race', corners: [[6, 5], [2, 5], [2, 4], [4, 4], [4, 3], [7, 3], [7, 0], [1, 0]], opp: [['sable', 7, .99, 'jason']] },
  r1: { name: 'Market Loop', at: [3, 3], corners: [[3, 3], [3, 5], [5, 5], [5, 2], [3, 2], [3, 3]], laps: 2, prize: 600, opp: [['pomelo', 2, .9], ['corvid', 4, .88], ['pomelo', 5, .84]] },
  r2: { name: 'Riverside Run', at: [0, 6], corners: [[0, 6], [7, 6], [7, 3], [4, 3], [4, 1], [1, 1]], prize: 800, opp: [['pomelo', 6, .95], ['corvid', 3, .92], ['hauler', 1, .92]] },
  benny: { name: 'Rank 6: Benny "Brakes"', at: [1, 5], corners: [[1, 5], [2, 5], [2, 4], [3, 4], [3, 2], [4, 2], [4, 1], [6, 1], [6, 3], [5, 3], [5, 5], [3, 5], [3, 6], [1, 6], [1, 5]], prize: 1500, opp: [['pomelo', 6, 1.02, 'benny']] },
  pink: { name: 'Pink slip', corners: [[6, 4], [6, 2], [4, 2], [4, 0], [6, 0], [6, 4]], laps: 1, prize: 1200, opp: [['kestrel', 3, .9, 'rider']] },
};
// Cars ----------------------------------------------------------------------
function mkCar(k, paint, x, z, h) { const s = CARS.list[k]; return { k, s: { ...s }, paint, x, z, h, y: 0, vx: 0, vz: 0, vy: 0, w: 0, cond: 100, roll: 0, pitch: 0, lean: 0, slip: 0, air: 0, wheel: 0 }; }
function ownCar(x, z, h) { const o = G.S.cars[G.S.cur], c = mkCar(o.k, o.paint, x, z, h); c.s.acc *= 1 + .12 * (o.eng || 0); c.s.top *= 1 + .05 * (o.eng || 0); c.s.grip *= 1 + .1 * (o.tyre || 0); c.cond = o.cond; c.own = o; return c; }
const speed = c => Math.hypot(c.vx, c.vz);
function stepCar(c, i, dt, assist) {
  const f = [Math.cos(c.h), Math.sin(c.h)], r = [-f[1], f[0]]; let vf = c.vx * f[0] + c.vz * f[1], vl = c.vx * r[0] + c.vz * r[1]; const s = c.s, g = W.ground(c.x, c.z), onG = c.y <= g + .06;
  if (onG) {
    const k = .62 + .38 * c.cond / 100, top = s.top * k * (c.boost || 1);
    if (i.gas) vf += s.acc * (1 - (vf / top) * Math.abs(vf / top)) * i.gas * dt; else vf -= vf * .35 * dt;
    if (i.brake) vf = vf > .6 ? Math.max(0, vf - 27 * dt) : Math.max(-9, vf - 9 * dt);
    if (i.hand) vf -= vf * .45 * dt;
    const gr = s.grip * (i.hand ? .2 : Math.abs(vl) > 6 ? .55 : 1); vl *= Math.exp(-gr * dt); c.slip = Math.abs(vl);
    const tgt = i.steer * s.turn * clamp(Math.abs(vf) / 8, 0, 1) / (1 + (vf / 46) ** 2) * (vf < -.3 ? -1 : 1) * (i.hand ? 1.45 : 1); c.w += (tgt - c.w) * Math.min(1, 11 * dt); c.h += c.w * dt;
    if (assist && Math.abs(i.steer) < .12 && vf > 6 && !i.hand) { const n = Math.round(c.h / (Math.PI / 2)) * Math.PI / 2, d = n - c.h; if (Math.abs(d) < .42) c.h += d * Math.min(1, 3.2 * dt); }
    const F = [Math.cos(c.h), Math.sin(c.h)]; c.vx = F[0] * vf - F[1] * vl; c.vz = F[1] * vf + F[0] * vl;
  }
  c.x += c.vx * dt; c.z += c.vz * dt;
  const g2 = W.ground(c.x, c.z);
  if (g2 > c.y + .95) { c.x -= c.vx * dt * 1.5; c.z -= c.vz * dt * 1.5; c.vx *= -.3; c.vz *= -.3; }
  else if (c.y > g2 + .06 || c.vy > 1.2) { c.vy -= 21 * dt; c.y += c.vy * dt; c.air += dt; if (c.y <= g2) { c.y = g2; if (c.air > .25) { c.landed = c.air; if (c === G.p) { G.shake = .4; SND.fx('hit'); } for (let k = 0; k < 6; k++) puff(c.x, .4, c.z, 0xe9ddf5, 1.2); } c.vy = 0; c.air = 0; } }
  else { const v = (g2 - c.y) / dt; c.vy = g2 > .1 ? clamp(v, 0, 11) : 0; c.y = g2; c.air = 0; }
  c.pitch += ((c.y > .1 ? clamp(c.vy * .045, -.35, .4) : 0) - c.pitch) * Math.min(1, 9 * dt); c.lean += (clamp(-c.w * Math.abs(vf) * .0032, -.13, .13) - c.lean) * Math.min(1, 8 * dt);
}
function collide(c) {
  let hit = 0;
  for (const o of [1.45, -1.45]) {
    const F = [Math.cos(c.h), Math.sin(c.h)], x = c.x + F[0] * o, z = c.z + F[1] * o, R = 1.2;
    const test = s => {
      if (s.h < c.y) return; const px = clamp(x, s.x0, s.x1), pz = clamp(z, s.z0, s.z1); let dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); if (d >= R) return;
      if (d < 1e-4) { const m = [[x - s.x0, -1, 0], [s.x1 - x, 1, 0], [z - s.z0, 0, -1], [s.z1 - z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; dx = m[1]; dz = m[2]; d = -m[0]; } else { dx /= d; dz /= d; }
      const pen = R - d; c.x += dx * pen; c.z += dz * pen; const vn = c.vx * dx + c.vz * dz; if (vn < 0) { hit = Math.max(hit, -vn); c.vx -= 1.25 * vn * dx; c.vz -= 1.25 * vn * dz; }
      c.h += clamp((F[0] * dz - F[1] * dx) * o * Math.min(pen, .4) * .3, -.09, .09); c.hx = px; c.hz = pz;
    };
    W.near(x, z).forEach(test); G.bars.forEach(test); G.wrecks.forEach(test);
  }
  if (hit > 6) { const d = (hit - 5) * .55; c.cond = Math.max(0, c.cond - d); for (let k = 0; k < 5; k++) spark(c.hx, c.y + .8, c.hz); if (c === G.p) { G.shake = Math.min(.8, hit * .035); SND.fx('hit'); } }
}
function carCar(a, b, mb = 1) {
  for (const p of [1.35, -1.35]) for (const q of [1.35, -1.35]) {
    const ax = a.x + Math.cos(a.h) * p, az = a.z + Math.sin(a.h) * p, bx = b.x + Math.cos(b.h) * q, bz = b.z + Math.sin(b.h) * q; let dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz) || .01; if (d > 2.35 || Math.abs((a.y || 0) - (b.y || 0)) > 1.4) continue; dx /= d; dz /= d; const pen = 2.35 - d, t = mb / (1 + mb);
    a.x += dx * pen * t; a.z += dz * pen * t; b.x -= dx * pen * (1 - t); b.z -= dz * pen * (1 - t); const rv = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz; if (rv < 0) { const j = -1.3 * rv / (1 + 1 / mb); a.vx += j * dx; a.vz += j * dz; b.vx -= j / mb * dx; b.vz -= j / mb * dz; b.knock = 1.4; if (rv < -5) { for (let k = 0; k < 4; k++) spark((ax + bx) / 2, 1, (az + bz) / 2); if (a === G.p) { a.cond = Math.max(0, a.cond + rv * .22); G.shake = .3; SND.fx('hit'); } } }
  }
}
const puff = (x, y, z, c, s = 1, l = .7) => G.puffs.length < 90 && G.puffs.push({ x: x + Math.random() - .5, y, z: z + Math.random() - .5, vx: (Math.random() - .5) * 3, vy: 1.5, vz: (Math.random() - .5) * 3, c, s: s * (.6 + Math.random() * .6), l, L: l });
const spark = (x, y, z) => G.puffs.length < 110 && G.puffs.push({ x, y, z, vx: (Math.random() - .5) * 16, vy: 5 * Math.random(), vz: (Math.random() - .5) * 16, c: 0xffc531, s: .28, l: .35, L: .35 });
// Traffic and pedestrians -----------------------------------------------------
function spawnTraffic(t, far) {
  const p = G.p; for (let k = 0; k < 12; k++) { const e = W.edges[Math.floor(Math.random() * W.edges.length)], rev = Math.random() < .5, a = rev ? e.b : e.a, b = rev ? e.a : e.b, A = W.nodes[a], B = W.nodes[b], s = 12 + Math.random() * (e.len - 24), x = A.x + (B.x - A.x) * s / e.len, z = A.z + (B.z - A.z) * s / e.len, d = Math.hypot(x - p.x, z - p.z); if (d < (far ? 95 : 35) || d > 190) continue; const ks = ['corvid', 'mulebox', 'pomelo', 'hauler', 'kestrel', 'corvid']; Object.assign(t, mkCar(ks[Math.floor(Math.random() * 6)], Math.floor(Math.random() * 8), x, z, 0), { a, b, e, d: s, sp: 9 + Math.random() * 4, v: 9, ox: 0, oz: 0, spin: 0, turn: null, knock: 0, live: true }); return; } t.live = false;
}
function stepTraffic(t, dt) {
  if (!t.live || dist(t, G.p) > 210) return spawnTraffic(t, true);
  if (t.knock > 0) { t.knock -= dt; t.x += t.vx * dt; t.z += t.vz * dt; const k = Math.exp(-2.2 * dt); t.vx *= k; t.vz *= k; collide(t); t.v = 0; t.ox = t.x - t.rx; t.oz = t.z - t.rz; t.stall = 1; return; }
  let block = false; const F = [Math.cos(t.h), Math.sin(t.h)]; for (const o of [G.p, ...G.traffic]) { if (o === t || !o || o.live === false) continue; const dx = o.x - t.x, dz = o.z - t.z, a = dx * F[0] + dz * F[1], b = Math.abs(-dx * F[1] + dz * F[0]); if (a > 1 && a < 5 + t.v * .8 && b < 2.3) { block = true; break; } }
  t.v += ((block ? 0 : t.turn ? 7 : t.sp) - t.v) * Math.min(1, (block ? 5 : 1.6) * dt); let x, z, h; const A = W.nodes[t.a], B = W.nodes[t.b], L = t.e.len, u = [(B.x - A.x) / L, (B.z - A.z) / L];
  if (!t.turn) {
    t.d += t.v * dt; if (t.d > L - 10) { const o = B.e.filter(q => q[0] !== t.a), n = o[Math.floor(Math.random() * o.length)] || B.e[0], C = W.nodes[n[0]], v = [(C.x - B.x) / n[1].len, (C.z - B.z) / n[1].len], P = [B.x - u[0] * 10 - u[1] * 3.1, B.z - u[1] * 10 + u[0] * 3.1], Q = [B.x + v[0] * 10 - v[1] * 3.1, B.z + v[1] * 10 + v[0] * 3.1], st = u[0] === v[0] && u[1] === v[1]; t.turn = { P, Q, M: st ? [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2] : u[0] ? [Q[0], P[1]] : [P[0], Q[1]], t: 0, l: Math.hypot(Q[0] - P[0], Q[1] - P[1]) * 1.1, n }; }
    x = A.x + u[0] * t.d - u[1] * 3.1; z = A.z + u[1] * t.d + u[0] * 3.1; h = Math.atan2(u[1], u[0]);
  }
  if (t.turn) { const q = t.turn; q.t = Math.min(1, q.t + t.v * dt / q.l); const m = 1 - q.t, B2 = i => m * m * q.P[i] + 2 * m * q.t * q.M[i] + q.t * q.t * q.Q[i], D = i => m * (q.M[i] - q.P[i]) + q.t * (q.Q[i] - q.M[i]); x = B2(0); z = B2(1); h = Math.atan2(D(1), D(0)); if (q.t >= 1) { t.a = t.b; t.b = q.n[0]; t.e = q.n[1]; t.d = 10; t.turn = null; } }
  const k = Math.exp(-1.6 * dt); t.ox *= k; t.oz *= k; t.rx = x; t.rz = z; t.x = x + t.ox; t.z = z + t.oz; t.h += wrap(h - t.h) * Math.min(1, 9 * dt); t.vx = Math.cos(h) * t.v; t.vz = Math.sin(h) * t.v;
}
function spawnPed(p, far) { const c = G.p, e = W.edges[Math.floor(Math.random() * W.edges.length)], A = W.nodes[e.a], s = 14 + Math.random() * (e.len - 28), o = Math.random() < .5 ? 9.8 : -9.8, v = A.x === W.nodes[e.b].x, x = v ? A.x + o : A.x + s, z = v ? A.z + s : A.z + o, d = Math.hypot(x - c.x, z - c.z); if (d < (far ? 60 : 10) || d > 120) return; Object.assign(p, { live: 1, x, z, bx: x, bz: z, v, lo: (v ? A.z : A.x) + 13, hi: (v ? A.z : A.x) + e.len - 13, dir: Math.random() < .5 ? 1 : -1, sp: 1.2 + Math.random(), k: 'p' + Math.floor(Math.random() * 5), hop: 0, h: 0, ph: Math.random() * 9 }); }
function stepPed(p, dt) {
  if (!p.live || dist(p, G.p) > 130) return spawnPed(p, G.t > 1);
  const c = G.p, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), v = speed(c), ax = dx * c.vx + dz * c.vz;
  if (p.x < 0 || p.z < 0 || p.x > 630 || p.z > 540) { p.live = 0; return; }
  if (d < 4 + v * .28 && v > 4 && ax > 0) { const s = Math.sign(-dx * c.vz + dz * c.vx) || 1, k = 13 * dt; p.x += -c.vz / v * s * k; p.z += c.vx / v * s * k; p.hop = .35; p.h = Math.atan2(c.vx * s, -c.vz * s); return; }
  p.hop = Math.max(0, p.hop - dt); if (d < 2.4) { p.x += dx / (d || 1) * .3; p.z += dz / (d || 1) * .3; }
  const m = p.sp * p.dir * dt; if (p.v) { p.z += m; p.x += (p.bx - p.x) * dt; if (p.z > p.hi) p.dir = -1; if (p.z < p.lo) p.dir = 1; p.h = p.dir * Math.PI / 2; } else { p.x += m; p.z += (p.bz - p.z) * dt; if (p.x > p.hi) p.dir = -1; if (p.x < p.lo) p.dir = 1; p.h = p.dir > 0 ? 0 : Math.PI; }
}
function knockProps(dt) {
  const c = G.p, v = speed(c); for (const k of W.knock) { if (k.down || Math.abs(k.x - c.x) > 3 || Math.abs(k.z - c.z) > 3 || c.y > 1) continue; const d = dist(k, c); if (d < 2 && v > 3) { k.down = 1; k.vx = c.vx * 1.15; k.vz = c.vz * 1.15; k.vy = 5 + v * .16; k.y = .1; k.r = 0; G.flying.push(k); c.vx *= .93; c.vz *= .93; SND.fx('hit'); for (let i = 0; i < 4; i++) spark(k.x, 1, k.z); if (k.t === 'hydrant') for (let i = 0; i < 14; i++) puff(k.x, 1 + i * .3, k.z, 0x8fd8f0, .8, 1.3); } }
  for (const k of G.flying) { if (k.y <= 0 && Math.abs(k.vy) < 1) { k.back = (k.back || 0) + dt; if (k.back > 40 && dist(k, c) > 120) { k.down = 0; k.x = k.ix; k.z = k.iz; k.back = 0; k.gone = 1; } continue; } k.vy -= 22 * dt; k.x += k.vx * dt; k.z += k.vz * dt; k.y += k.vy * dt; k.r += dt * 7; if (k.y < 0) { k.y = 0; k.vy *= -.35; k.vx *= .6; k.vz *= .6; if (Math.abs(k.vy) < 1.5) { k.vy = 0; k.r = Math.PI / 2; } } }
  G.flying = G.flying.filter(k => !k.gone || (k.gone = 0));
}
// Races -----------------------------------------------------------------------
function startRace(id) {
  const D = RACES[id], P = W.path(D.corners, D.laps || 1); G.mission = null; G.bars = P.bars; G.waypoint = null; G.traffic.forEach(t => t.live = false);
  const put = (c, s, o) => { const q = W.pathAt(P, s); c.x = q.x - Math.sin(q.h) * o; c.z = q.z + Math.cos(q.h) * o; c.h = q.h; c.vx = c.vz = c.w = 0; c.y = 0; c.prog = s; c.off = o; return c; };
  if (id === 'jason') { G.p = mkCar('sable', 0, 0, 0, 0); G.p.s.top = 45; } else G.p = ownCar(0, 0, 0);
  put(G.p, 16, 2.6); G.p.own = G.p.own || null; const opp = D.opp.map(([k, c, sk, who], i) => { const a = mkCar(k, c, 0, 0, 0); a.skill = sk; a.who = who; a.stuck = 0; if (id !== 'jason') { a.s.top = Math.max(a.s.top, G.p.s.top * .97); a.s.acc = Math.max(a.s.acc, G.p.s.acc * .95); } return put(a, i % 2 ? 9 : 16 - Math.floor(i / 2) * 7, i === 1 ? 2.6 : -2.6); });
  if (opp[2]) put(opp[2], 9, -2.6);
  G.race = { id, D, P, opp, t: -3.6, pos: 1, gate: 0, last: 9 }; G.mode = 'race'; snapCam(); UI.hud(true); UI.toast(D.name, D.laps > 1 ? D.laps + ' laps' : 'First to the finish'); if (id === 'jason') G.race.crashS = P.len - (372 - 90);
}
function progress(c, P) { let bd = 1e9, bs = c.prog; for (let s = c.prog - 6; s < c.prog + 34; s += 2) { if (s < 0 || s > P.len) continue; const q = W.pathAt(P, s), d = Math.hypot(q.x - c.x, q.z - c.z); if (d < bd) bd = d, bs = s; } c.offTrack = bd; if (bd < 22) c.prog = bs; if (P.len - c.prog < 3) c.prog = P.len; }
function drive(a, R, dt) {
  const v = speed(a), P = R.P, L = 7 + v * .42, q = W.pathAt(P, a.prog + L), p = G.p; let off = a.off * (.5 + .5 * Math.sin(a.prog * .012 + a.paint)); const gap = p.prog - a.prog; if (gap > 2 && gap < 16) { const o = -Math.sin(q.h) * (p.x - q.x) + Math.cos(q.h) * (p.z - q.z); if (Math.abs(o - off) < 2.6) off = o > 0 ? o - 3.4 : o + 3.4; } off = clamp(off, -5, 5);
  const tx = q.x - Math.sin(q.h) * off, tz = q.z + Math.cos(q.h) * off, e = wrap(Math.atan2(tz - a.z, tx - a.x) - a.h); let vmax = 99;
  for (const k of P.pts) if (k.c && k.s > a.prog - 2 && k.s < a.prog + 90) { const d = Math.max(0, k.s - a.prog - 7); vmax = Math.min(vmax, Math.sqrt((a.who === 'benny' ? 12.5 : 14.5) ** 2 + 2 * (a.who === 'benny' ? 15 : 21) * d)); }
  a.boost = a.skill * clamp(1 + gap * .005, .8, 1.13); if (a.who === 'jason' && gap < -14) a.boost = .62;
  const i = { steer: clamp(e * 2.6, -1, 1), gas: v < vmax ? 1 : 0, brake: v > vmax + 1.5 ? 1 : 0, hand: 0 }; stepCar(a, i, dt); collide(a); progress(a, P);
  a.stuck = v < 2 ? a.stuck + dt : 0; if (a.stuck > 2 || a.offTrack > 20) { const z = W.pathAt(P, a.prog + 2); a.x = z.x; a.z = z.z; a.h = z.h; a.vx = a.vz = 0; a.stuck = 0; }
}
function resetToTrack() { const p = G.p, q = W.pathAt(G.race.P, p.prog); p.x = q.x; p.z = q.z; p.h = q.h; p.vx = p.vz = p.vy = p.y = 0; snapCam(); }
function stepRace(dt) {
  const R = G.race, p = G.p; if (R.script) return stepCrash(dt);
  const before = Math.ceil(-R.t); R.t += dt; if (R.t < 0) { const n = Math.ceil(-R.t); if (n < R.last && n <= 3) { R.last = n; UI.count(n); SND.fx('count'); } return; }
  if (!R.go) { R.go = 1; UI.count('Go'); SND.fx('go'); }
  progress(p, R.P); if (!R.over) R.opp.forEach(a => drive(a, R, dt)); R.opp.forEach((a, i) => { carCar(p, a); for (let k = i + 1; k < R.opp.length; k++) carCar(a, R.opp[k]); });
  R.pos = 1 + R.opp.filter(a => a.prog > p.prog || (a.fin && !p.fin)).length; const nx = R.P.corners.findIndex((c, i) => R.P.pts.filter(q => q.c)[i].s > p.prog); if (nx !== R.gate) { if (R.gate !== undefined && R.t > 1) SND.fx('gate'); R.gate = nx; }
  R.opp.forEach(a => { if (a.prog >= R.P.len) a.fin = 1; });
  if (R.crashS && p.prog > R.crashS) { const a = R.opp[0]; R.script = { t: 0, x: p.x, z: p.z, v: Math.max(30, speed(p)), a, az: a.z, ax: p.x + 7 }; p.h = Math.PI; a.h = Math.PI; UI.hud(false); return; }
  if (!R.over && p.prog >= R.P.len) { R.over = 1; const win = R.pos === 1; SND.fx(win ? 'win' : 'lose'); UI.burst(win ? 'Winner' : ['', '', '2nd', '3rd', '4th'][R.pos]); setTimeout(() => endRace(win), 1500); }
}
// The scripted end of the first race
function stepCrash(dt) {
  const C = G.race.script, p = G.p, a = C.a; dt *= C.t > .6 && !C.land ? .62 : 1; C.t += dt; const e = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }; p.x -= C.v * dt; a.x = p.x + .8 + (C.ax - p.x) * 0 + 6 * (1 - e(C.t / .7)); if (C.land) a.x = C.jx -= C.v * dt * 1.2, 0;
  const dst = p.x - 305; if (C.k === undefined) C.k = 0; C.k = clamp(1 - (dst - 8) / 34, 0, 1); p.z = C.z + (-4.6 - C.z) * e(C.k); a.z = C.k > 0 ? Math.max(p.z + 2.7, C.k > .95 ? 0 : -99) : C.az + (Math.max(p.z + 2.7, -1) - C.az) * e(C.t / .7); a.h = Math.PI + (C.k > 0 && C.k < 1 ? .12 : 0); if (C.k > .05 && C.k < .9) { if (!C.hit) { C.hit = 1; SND.fx('hit'); } G.shake = .35; spark(p.x, 1, p.z + 1.2); }
  if (p.x <= 295 && !C.air) C.air = .001, C.vy = 10; if (!C.air) { p.y = W.ground(p.x, p.z); p.pitch = p.y > .1 ? .25 : 0; }
  else if (!C.land) { C.air += dt; C.vy -= 15 * dt; p.y = Math.max(0, p.y + C.vy * dt); p.pitch = .25 - C.air * .4; p.roll = Math.min(Math.PI, C.air * 2.4); if (p.y <= 0 && C.air > .5) { C.land = 1; C.jx = a.x; p.roll = Math.PI; p.pitch = 0; SND.fx('crash'); G.shake = 1.2; for (let i = 0; i < 30; i++) puff(p.x, 1, p.z, i % 3 ? 0xc8c0b8 : 0xffc531, 2.2, 1.2); } }
  else { C.v *= Math.exp(-2.6 * dt); p.h += C.v * .03 * dt; spark(p.x, .3, p.z); C.land += dt; if (C.land > 2.4 && !C.end) { C.end = 1; G.crashAt = { x: p.x, z: p.z }; endRace(false); } }
}
function endRace(win) {
  const R = G.race, S = G.S, p = G.p, id = R.id; UI.count(''); if (p.own) p.own.cond = p.cond; G.bars = []; G.race = null; p.roll = 0;
  if (id === 'jason') return UI.fade(() => STORY('crash', () => { S.stage = 'free'; S.debt = DEBT; S.cars = [{ k: 'pomelo', paint: 5, cond: 100 }]; S.cur = 0; G.save(); toWorld(W.loc.home.x - 12, W.loc.home.z, 0); UI.toast('Act 1: Pay it back', "Drive to Henry's Autos. Follow the arrows."); UI.help(); }));
  G.mode = 'drive'; const q = W.pathAt(R.P, R.P.len - 6); const back = () => { if (dist(p, q) > 25) { p.x = q.x; p.z = q.z; p.h = q.h; } p.vx = p.vz = 0; p.y = 0; snapCam(); };
  if (win) {
    let pay = R.D.prize; const first = !S.done[id]; if (!first && id !== 'pink') pay = Math.round(pay * .5); S.money += pay; if (first || id === 'pink') S.rep++; S.done[id] = (S.done[id] || 0) + 1; G.save();
    const fin = () => { back(); UI.result('You won', [[id === 'pink' ? "Henry's cut for the car you won" : 'Prize', money(pay)], ['Time', fmt(R.t)]], checkStory); }; if (id === 'benny' && first) STORY('bennyOut', fin); else fin();
  } else { let l = [['Position', R.pos + ' of ' + (R.opp.length + 1)]]; if (id === 'pink') { S.debt += 300; S.money = S.money; l.push(["Henry's lost stake", '+$300 debt']); G.save(); } back(); UI.result('Not this time', l, checkStory); }
}
const fmt = t => Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60).toFixed(1);
// Jobs --------------------------------------------------------------------------
function spot(minD, maxD, from) { for (let k = 0; k < 200; k++) { const e = W.edges[Math.floor(Math.random() * W.edges.length)], A = W.nodes[e.a], B = W.nodes[e.b], v = A.x === B.x, s = 20 + Math.random() * (e.len - 40), o = Math.random() < .5 ? 3.4 : -3.4, q = { x: v ? A.x + o : A.x + s, z: v ? A.z + s : A.z + o, name: e.name }, d = dist(q, from); if (d > minD && d < maxD) return q; } return { x: 90, z: 40, name: 'Quill St' }; }
const JOBS = {
  delivery(k) { const t = spot(200, 480, W.loc.henry), car = k || ['corvid', 'kestrel', 'dorado', 'sable'][Math.floor(Math.random() * 4)]; const d = Math.abs(t.x - W.loc.henry.x) + Math.abs(t.z - W.loc.henry.z); park(); G.p = mkCar(car, Math.floor(Math.random() * 8), W.loc.henry.x, W.loc.henry.z, Math.PI / 2); snapCam(); G.mission = { type: 'delivery', title: 'Deliver the ' + CARS.list[car].name, sub: 'Bring it to ' + t.name + '. No scratches.', target: t, time: d / 11 + 22, t0: d / 11 + 22, base: 500 + d * .9 }; UI.toast(G.mission.title, G.mission.sub); },
  pickup() { const t = spot(220, 480, W.loc.henry), car = ['dorado', 'mulebox', 'kestrel', 'hauler'][Math.floor(Math.random() * 4)]; const d = Math.abs(t.x - W.loc.henry.x) + Math.abs(t.z - W.loc.henry.z); G.mission = { type: 'pickup', phase: 0, car, paint: Math.floor(Math.random() * 8), title: 'Pick up a ' + CARS.list[car].name, sub: "It's parked on " + t.name, target: t, d, base: 600 + d * .9 }; G.wrecks = [ghost(car, G.mission.paint, t.x, t.z, 0)]; UI.toast(G.mission.title, G.mission.sub); },
  locate() { const a = W.alleys.filter(a => dist(a, W.loc.henry) > 130 && dist(a, G.lastFind || { x: -999, z: 0 }) > 60), t = a[Math.floor(Math.random() * a.length)], car = ['dorado', 'kestrel', 'vanta', 'sable'][Math.floor(Math.random() * 4)], n = W.nearestEdge(t.x, t.z).e.name, an = Math.random() * 6.28, r = 35 * Math.random(); G.lastFind = t; G.mission = { type: 'locate', car, title: 'Find the lost ' + CARS.list[car].name, sub: 'Last seen off the road near ' + n, target: null, hide: t, zone: { x: t.x + Math.cos(an) * r, z: t.z + Math.sin(an) * r, r: 75 }, base: 1100, beep: 0 }; G.wrecks = [ghost(car, 4 + Math.floor(Math.random() * 3), t.x, t.z, t.h)]; UI.toast(G.mission.title, G.mission.sub); G.waypoint = null; },
};
const ghost = (k, paint, x, z, h) => ({ ...mkCar(k, paint, x, z, h), x0: x - 1.6, x1: x + 1.6, z0: z - 1.6, z1: z + 1.6, h2: h, wreck: 1, get h() { return h; }, hs: h });
function park() { if (G.p.own) G.p.own.cond = G.p.cond; }
function finishJob(pay, rows, own) { const S = G.S; pay = Math.round(pay / 10) * 10; S.money += pay; S.jobs++; if (S.jobs % 2 === 0) S.rep++; S.done[G.mission.type] = (S.done[G.mission.type] || 0) + 1; G.mission = null; G.wrecks = []; if (own) { const o = own === true ? { x: G.p.x, z: G.p.z, h: G.p.h } : own; G.p = ownCar(o.x, o.z, o.h); snapCam(); } G.save(); SND.fx('cash'); UI.result('Job done', [...rows, ['Paid', money(pay)]], checkStory); }
function failJob(why) { const M = G.mission; G.mission = null; G.wrecks = []; if (!G.p.own) { G.p = ownCar(G.p.x, G.p.z, G.p.h); } G.waypoint = null; SND.fx('lose'); UI.result('Job lost', [['Reason', why]], checkStory); }
function stepMission(dt) {
  const M = G.mission, p = G.p; if (!M) return;
  if (M.time !== undefined) { M.time -= dt; if (M.time < -25) return failJob('The customer gave up waiting'); }
  if (!p.own && p.cond < 25) return failJob('The car is wrecked');
  if (M.type === 'locate') { const d = dist(p, M.hide); M.sig = clamp(5 - Math.floor(d / 24), 0, 5); M.beep -= dt; if (M.sig > 0 && M.beep < 0) { SND.fx('beep'); M.beep = 1.5 - M.sig * .25; } return; }
  if (M.target && dist(p, M.target) < 9 && speed(p) < 3.5) {
    if (M.type === 'pickup' && !M.phase) { park(); const g = M; M.phase = 1; M.target = { ...W.loc.henry }; M.time = M.t0 = M.d / 10 + 24; M.title = "Drive it to Henry's"; M.sub = 'Keep it clean'; G.wrecks = []; const h = Math.round(p.h / (Math.PI / 2)) * Math.PI / 2; G.p = mkCar(g.car, g.paint, p.x, p.z, h); snapCam(); UI.toast(M.title, M.sub); SND.fx('gate'); return; }
    const late = M.time < 0, c = p.cond / 100, pay = M.base * (.4 + .6 * c) * (late ? .6 : 1) + (late ? 0 : Math.min(200, M.time * 6)); finishJob(pay, [['Condition', Math.round(p.cond) + '%'], ['Delivery', late ? 'Late' : 'On time']], true);
  }
}
function checkStory() { const S = G.S; if (S.stage !== 'free') return; if (S.debt <= DEBT / 2 && !S.done.half) { S.done.half = 1; G.save(); return STORY('half', () => { G.mode = 'drive'; UI.hud(true); snapCam(); }); } if (S.debt <= 0 && S.done.benny && !S.done.act2) { S.done.act2 = 1; S.cap = 2; G.save(); STORY('act2', () => { G.mode = 'drive'; UI.hud(true); snapCam(); UI.toast('Act 1 complete', 'You can now own two cars'); }); } }
// Markers -----------------------------------------------------------------------
const racePoint = id => { const [i, j] = RACES[id].at, n = W.nodes[W.N(i, j)]; return { x: n.x, z: n.z }; };
const bennyOpen = () => G.S.done.r1 && G.S.done.r2;
function markers() {
  const S = G.S; if (!S || S.stage !== 'free' || G.race) return []; const m = []; const M = G.mission; if (M) { if (M.target) m.push({ ...M.target, k: 'goal', c: 0x35e0d0 }); return m; }
  m.push({ ...W.loc.henry, k: 'henry', icon: 'H', c: 0xffc531, label: "Henry's Autos" }, { ...(S.done.act2 ? { x: 530, z: 220 } : W.loc.home), k: 'home', icon: '⌂', c: 0x19b5a5, label: S.done.act2 ? 'Your flat' : "Kit's place" }, { ...racePoint('r1'), k: 'r1', icon: '1', c: 0xff4f5e, label: 'Market Loop' }, { ...racePoint('r2'), k: 'r2', icon: '2', c: 0xff4f5e, label: 'Riverside Run' }, { ...racePoint('benny'), k: 'benny', icon: '6', c: 0xff8a3d, label: 'Benny, rank 6' });
  if (S.rep >= 2) m.push({ x: W.loc.meet.x, z: W.loc.meet.z, k: 'pink', icon: 'P', c: 0xff7ab8, label: 'Pink slips' }); return m;
}
function context() {
  const p = G.p; if (G.mode === 'race') return G.race.go && !G.race.over && !G.race.script && p.offTrack > 24 ? { t: 'Back to track', f: resetToTrack } : null; if (G.mode !== 'drive') return null; const M = G.mission;
  if (M && M.type === 'locate' && dist(p, M.hide) < 9) return { t: 'Free the car', f: () => UI.bolts(ok => { if (ok) { G.S.done.found = 1; finishJob(M.base + 300 * (ok > 14 ? 1 : ok / 14), [['Found', CARS.list[M.car].name], ['Clamp removed', ok > 14 ? 'Fast' : 'Slow']], false); } }) };
  if (M || speed(p) > 9) return null; for (const m of markers()) if (dist(p, m) < 10) return { henry: { t: 'Enter lot', f: () => UI.henry() }, home: { t: 'Go inside', f: () => UI.home() }, r1: { t: 'Join race', f: () => UI.race('r1') }, r2: { t: 'Join race', f: () => UI.race('r2') }, benny: bennyOpen() ? { t: 'Challenge Benny', f: () => UI.race('benny') } : { t: 'Benny', f: () => UI.locked() }, pink: { t: 'Pink slip race', f: () => UI.race('pink') } }[m.k]; return null;
}
function begin(id) { UI.fade(() => { if (id === 'benny' && !G.S.done.bennyIn) { G.S.done.bennyIn = 1; STORY('bennyIn', () => startRace('benny')); } else startRace(id); }); }
// Discovery ----------------------------------------------------------------------
let street = '';
function discover() {
  const p = G.p, S = G.S, n = W.nearestEdge(p.x, p.z); if (n.d < 9 && n.e.name !== street) { street = n.e.name; UI.street(street); }
  if (n.d < 9 && !S.edges.includes(n.e.id)) { const A = W.nodes[n.e.a], s = Math.hypot(n.x - A.x, n.z - A.z) / n.e.len; if (s > .35 && s < .65) { const a = Math.floor(S.edges.length / W.edges.length * 4 + 1e-6); S.edges.push(n.e.id); const b = Math.floor(S.edges.length / W.edges.length * 4 + 1e-6); if (b > a) { S.money += 400; S.rep++; SND.fx('cash'); UI.toast(b * 25 + '% of Old Town discovered', 'Bonus ' + money(400)); } G.save(); } }
  if (p.landed) { const t = p.landed; p.landed = 0; const r = W.ramps.find(r => dist(r, p) < 60); if (r && t > .5 && !S.ramps.includes(r.id)) { S.ramps.push(r.id); S.money += 150; SND.fx('cash'); UI.toast(r.name, 'Jump ' + S.ramps.length + ' of ' + W.ramps.length + ', bonus ' + money(150)); G.save(); } }
}
// Scenes ---------------------------------------------------------------------------
function STORY(id, cb) {
  const s = SCENES[id]; G.mode = 'cine'; UI.hud(false); const L = { ...W.loc, crash: G.crashAt || { x: 262, z: -4 }, benny: racePoint('benny') }, o = L[s.cam];
  const base = { home: [21, 5.5, 9, -4, 3.2, -9], meet: [2, 8, 24, 0, 1.5, -6], crash: [9, 5, 13, -1, .8, 0], henry: [22, 8, 17, -4, 2, -6], benny: [8.5, 4, 8.5, 0, 1.2, 0] }[s.cam];
  G.cine = { o, base, cars: s.cars.map(([w, x, z, h, k, c, flip]) => { const a = mkCar(k, c, L[w].x + x, L[w].z + z, h); if (flip) a.roll = Math.PI; return a; }), peds: s.peds ? Array.from({ length: 16 }, (_, i) => ({ k: 'p' + i % 5, x: o.x + Math.cos(i * 2.4) * (5 + i * .55), z: o.z + Math.sin(i * 2.4) * (4 + i * .5) + 1, h: i * 2.4 + Math.PI, ph: i, hop: 0 })) : [], t: 0, smoke: s.cam === 'crash' };
  UI.dialog(s.lines, () => UI.fade(() => { G.cine = null; cb(); }));
}
function toWorld(x, z, h) { G.p = ownCar(x, z, h); G.mode = 'drive'; G.race = null; G.mission = null; G.wrecks = []; G.bars = []; G.traffic.forEach(t => spawnTraffic(t)); G.peds.forEach(p => p.live = 0); snapCam(); UI.hud(true); }
function newGame(look) { G.S = G.fresh(look); G.p = mkCar('sable', 0, 0, 0, 0); G.save(); STORY('arrive', () => STORY('meet', () => { startRace('jason'); UI.help(); })); }
function resume() { const S = G.S = G.load(); SND.set(S.sound, S.music); if (S.stage !== 'free') return newGame(S.look); toWorld(W.loc.home.x - 12, W.loc.home.z, 0); checkStory(); }
// Camera and frame --------------------------------------------------------------------
function snapCam() { G.cam.h = G.p.h; G.cam.x = G.p.x; G.cam.z = G.p.z; }
function view(dt) {
  const as = GFX.canvas.clientWidth / Math.max(1, GFX.canvas.clientHeight), por = as < 1; G.shake = Math.max(0, G.shake - dt * 1.6); const j = () => (Math.random() - .5) * G.shake * 1.4;
  if (G.mode === 'title' || !G.p || (G.mode === 'menu' && !G.S)) { const a = G.t * .05, c = [310, 0, 220]; return { eye: [c[0] + Math.cos(a) * 150, 62, c[2] + Math.sin(a) * 120], at: [c[0] + Math.cos(a + .9) * 40, 0, c[2] + Math.sin(a + .9) * 40], fov: por ? 1.05 : .8 }; }
  if (G.cine) { const C = G.cine, b = C.base, d = Math.sin(C.t * .16) * 3, k = por ? 1.25 : 1; return { eye: [C.o.x + b[0] * k + d + j(), b[1] * k, C.o.z + b[2] * k], at: [C.o.x + b[3] + d * .4, b[4] - (por ? 2 : 0), C.o.z + b[5]], fov: por ? .95 : .72 }; }
  const p0 = G.p, p = ahead > 0 && !(G.race && G.race.script) ? { ...p0, x: p0.x + p0.vx * ahead, z: p0.z + p0.vz * ahead, h: p0.h + p0.w * ahead } : p0, v = speed(p), c = G.cam; let hh = p.h; if (G.race && G.race.script) hh = Math.PI; const vx = p.vx * .12, vz = p.vz * .12; c.h += wrap(hh - c.h) * Math.min(1, 3.4 * dt); c.x += (p.x + vx - c.x) * Math.min(1, 14 * dt); c.z += (p.z + vz - c.z) * Math.min(1, 14 * dt); c.k += (1 + v * .008 - c.k) * Math.min(1, 1.5 * dt);
  if (G.race && G.race.script) { const l = G.race.script.air ? 1 : 0; c.x = p.x; c.z = p.z; const k = .62; return { eye: [p.x + 15 * k + j(), 17 * k + p.y * .3, p.z + 14 * k + j()], at: [p.x - 5, p.y * .6 + 1, p.z], fov: .85 }; }
  const F = [Math.cos(c.h), Math.sin(c.h)], K = c.k * (por ? 1.28 : 1), B = 18 * K, H = 31 * K, A = por ? 4 : 7; return { eye: [c.x - F[0] * B + j(), H + j(), c.z - F[1] * B + j()], at: [c.x + F[0] * A, 0, c.z + F[1] * A], fov: .82, focus: [p.x, p.y + 1, p.z], cut: 1 };
}
const flatQ = (a, x, y, z, h, l, w, col, mat, al, ch) => { const c = Math.cos(h), s = Math.sin(h), P = (u, v) => [x + c * u - s * v, y, z + s * u + c * v], q = ch ? [P(-l, -w), P(0, -w * .0), P(-l, w), P(-l * 1.6, 0)] : [P(-l, w), P(l, w), P(l, -w), P(-l, -w)], U = [[-1, -1], [1, -1], [1, 1], [-1, 1]], C = GFX.hex(col); for (const i of [0, 1, 2, 0, 2, 3]) a.push(...q[i], 0, 1, 0, ...C, mat, ...U[i], al, 0); };
let dynB, skidB, skidDirty = true, lampNear = [], lampN = 0, showroom = null, ahead = 0; const rgb = CARS.paints.map(h => GFX && GFX.hex(h));
function draw(dt) {
  const v = view(dt), items = [], gl = [], blobs = [], cx = v.at[0], cz = v.at[2], C = (c0, sh) => { const live = !G.cine && !c0.wreck && ahead > 0, c = live ? { x: c0.x + (c0.vx || 0) * ahead, z: c0.z + (c0.vz || 0) * ahead, y: c0.y, h: c0.h + (c0.w || 0) * ahead, hs: c0.hs, pitch: c0.pitch, roll: c0.roll, lean: c0.lean, s: c0.s, paint: c0.paint, wreck: c0.wreck } : c0; const m = GFX.model(c.x, c.y + (c.roll ? 1.0 * (1 - Math.cos(c.roll)) : 0) + .01, c.z, c.hs !== undefined ? c.hs : c.h, c.pitch, c.roll + c.lean, CARS.SC); const lod = c0 !== G.p && !G.cine && Math.hypot(c.x - cx, c.z - cz) > 30 ? '-lo' : ''; if (c.y < 2.5) blobs.push({ buf: CARS.props.blob, m: GFX.model(c.x, c.y, c.z, c.hs !== undefined ? c.hs : c.h) }); items.push({ mirror: Math.abs(c.x - cx) + Math.abs(c.z - cz) < 60, lo: CARS.buf[c.s.body + '-lo'], buf: CARS.buf[c.s.body + lod], m, tint: rgb[c.paint] }); if (!c.wreck && !c.roll) gl.push({ buf: CARS.props.cone, m: GFX.model(c.x, 0, c.z, c.h) }); };
  const near = (o, r) => Math.abs(o.x - cx) < r && Math.abs(o.z - cz) < r, far = G.mode === 'title' || G.cine || (G.race && G.race.script) ? 230 : 95;
  for (const k of W.knock) if (!(k.t !== 'lamp' && G.mode === 'title') && near(k, k.t === 'lamp' ? 75 : 55)) items.push({ buf: CARS.props[k.t], m: GFX.model(k.x, k.y || 0, k.z, k.h, k.down ? k.r : 0) });
  showroom = showroom || W.display.map((d, i) => Object.assign(mkCar(['kestrel', 'dorado', 'sable', 'vanta'][i], [2, 1, 0, 5][i], d.x, d.z, d.h), { wreck: 1 })); showroom.forEach(c => near(c, 90) && C(c));
  const ped = p => { const w = Math.abs(Math.sin(G.t * 9 + p.ph)); items.push({ buf: CARS.props[p.k], m: GFX.model(p.x, p.hop ? .7 * Math.sin(p.hop / .35 * 3.1) + .1 : w * .12, p.z, p.h, 0, 0, 1.05) }); };
  if (G.cine) { G.cine.cars.forEach(c => C(c)); G.cine.peds.forEach(ped); if (G.cine.smoke && Math.random() < .3) puff(G.cine.o.x + 1, 1.2, G.cine.o.z, 0x8f82a6, 1.4, 1.6); }
  else if (G.mode !== 'title' && G.p) {
    if (!G.race || true) C(G.p); G.wrecks.forEach(c => C(c)); if (G.race) G.race.opp.forEach(c => near(c, 130) && C(c)); else { G.traffic.forEach(t => t.live && near(t, 110) && C(t)); } G.peds.forEach(p => p.live && near(p, 70) && ped(p));
    for (const b of G.bars) if (near(b, 100)) items.push({ buf: CARS.props.barrier, m: GFX.model(b.x, 0, b.z, b.v ? 0 : Math.PI / 2) });
    for (const m of markers()) if (near(m, 110)) { gl.push({ buf: CARS.props.disc, m: GFX.model(m.x, 0, m.z, 0, 0, 0, 7 + Math.sin(G.t * 4), 1) }); items.push({ buf: CARS.props.arrow, m: GFX.model(m.x, 6 + Math.sin(G.t * 3) * .6, m.z, G.t * 1.5), noShadow: 1 }); }
    if (G.race && !G.race.script) { const e = G.race.P.end, q = W.pathAt(G.race.P, G.race.P.len - 1); if (near(e, 120)) items.push({ buf: CARS.props.beam, m: GFX.model(e.x, 0, e.z, q.h), noShadow: 1 }, ...[-8, 8].map(o => ({ buf: CARS.props.pillar, m: GFX.model(e.x - Math.sin(q.h) * o, 0, e.z + Math.cos(q.h) * o, 0) }))); }
  }
  const dy = []; if (G.mode === 'race' && !G.race.script || G.mode === 'drive') { const pts = G.race ? null : G.route; if (G.race) for (let k = 0; k < 9; k++) { const s = Math.ceil(G.p.prog / 11) * 11 + 11 + k * 11; if (s < G.race.P.len) { const q = W.pathAt(G.race.P, s); flatQ(dy, q.x, .3, q.z, q.h, 2, 2, 0x35e0d0, 10, .75 - k * .06, 1); } } else if (pts) { let acc = 0, nxt = 12, n = 0; for (let i = 1; i < pts.length && n < 8; i++) { const a = pts[i - 1], b = pts[i], l = dist(a, b), h = Math.atan2(b.z - a.z, b.x - a.x); while (nxt < acc + l && n < 8) { const t = (nxt - acc) / l; flatQ(dy, a.x + (b.x - a.x) * t, .3, a.z + (b.z - a.z) * t, h, 1.7, 1.7, 0xff4d7a, 10, .85 - n * .08, 1); nxt += 12; n++; } acc += l; } } }
  for (const q of G.puffs) { const r = q.s * (q.c === 0xffc531 ? 1 : 1.8 - q.l / q.L); flatQ(dy, q.x, q.y + .3, q.z, 0, r, r, q.c, 9, Math.min(1, q.l / q.L * 1.6), 0); }
  dynB.set(dy); if (skidDirty) { const a = []; for (const s of G.skids) flatQ(a, s.x, .05 + (s.k % 9) * .002, s.z, s.h, s.l, .22, 0x17101f, 10, .5, 0); skidB.set(a); skidDirty = false; }
  const src = G.cine ? G.cine.o : G.mode !== 'title' && G.p ? G.p : { x: cx, z: cz }, ls = lampN++ % 8 ? lampNear : lampNear = W.knock.filter(k => k.lx !== undefined && !k.down && Math.abs(k.lx - src.x) < 70 && Math.abs(k.lz - src.z) < 70).sort((a, b) => (a.lx - src.x) ** 2 + (a.lz - src.z) ** 2 - (b.lx - src.x) ** 2 - (b.lz - src.z) ** 2).slice(0, 6), lamps = new Float32Array(18); for (let i = 0; i < 6; i++) lamps.set(ls[i] ? [ls[i].lx, 6, ls[i].lz] : [src.x, -999, src.z], i * 3);
  const hp = G.p && !G.cine && G.mode !== 'title' && !G.p.roll ? [G.p.x + G.p.vx * ahead + Math.cos(G.p.h) * 2.2, G.p.y + .75, G.p.z + G.p.vz * ahead + Math.sin(G.p.h) * 2.2, 1] : [0, 0, 0, 0], hd = G.p ? [Math.cos(G.p.h), -.06, Math.sin(G.p.h)] : [1, 0, 0];
  const vis = W.chunks.filter(c => Math.hypot(c.x - cx, c.z - cz) < far + 40).sort((a, b) => Math.hypot(a.x - v.eye[0], a.z - v.eye[2]) - Math.hypot(b.x - v.eye[0], b.z - v.eye[2]));
  G.view = { ...v, blobs, lamps, headP: hp, headD: hd, time: G.t, ground: vis.map(c => c.s), walls: vis.map(c => c.c), mirror: vis.filter(c => Math.hypot(c.x - cx, c.z - cz) < 125).map(c => c.c), glows: vis.map(c => c.g), items, glowItems: gl, dyn: dynB, skid: skidB }; GFX.render(G.view);
}
let acc = 0, last = 0, hudT = 0, skN = 0;
function tick(dt) {
  G.t += dt; if (G.cine) G.cine.t += dt;
  for (const q of G.puffs) { q.x += q.vx * dt; q.y = Math.max(.1, q.y + q.vy * dt); q.z += q.vz * dt; q.vx *= .96; q.vz *= .96; q.l -= dt; if (q.c === 0xffc531) q.vy -= 18 * dt; } G.puffs = G.puffs.filter(q => q.l > 0);
  if (G.mode !== 'drive' && G.mode !== 'race') return; const p = G.p, R = G.race; const hold = R && (R.t < 0 || R.over);
  if (!(R && R.script)) { stepCar(p, hold ? { steer: 0, gas: 0, brake: R.over && speed(p) > 1 ? 1 : 0, hand: 0 } : G.inp, dt, true); collide(p); knockProps(dt); }
  if (p.slip > 4.5 && p.y < .1 && !(R && R.script)) { const F = [Math.cos(p.h), Math.sin(p.h)]; for (const o of [-.85, .85]) { const x = p.x - F[0] * 1.5 - F[1] * o, z = p.z - F[1] * 1.5 + F[0] * o; G.skids.push({ x, z, h: Math.atan2(p.vz, p.vx), l: speed(p) * dt * .62 + .1, k: skN++ }); } if (G.skids.length > 260) G.skids.splice(0, 2); skidDirty = true; if (Math.random() < .3) puff(p.x - F[0] * 2, .4, p.z - F[1] * 2, 0xe9ddf5, .9); }
  if (p.cond < 40 && Math.random() < .12) puff(p.x + Math.cos(p.h) * 1.8, 1.2, p.z + Math.sin(p.h) * 1.8, 0x5a4a72, .9, 1);
  if (R) stepRace(dt); else { G.traffic.forEach(t => { stepTraffic(t, dt); if (t.live && Math.abs(t.x - p.x) < 7 && Math.abs(t.z - p.z) < 7) carCar(p, t); }); stepMission(dt); if (G.mode === 'drive') discover(); }
  G.peds.forEach(q => stepPed(q, dt));
}
function gpsTick() { if (G.mode !== 'drive') return; const M = G.mission; let t = M ? M.target || (M.zone && !(M.sig > 0) ? M.zone : null) : G.waypoint; if (!M && !t && !G.S.jobs && !G.S.met) t = W.loc.henry; if (!M && G.waypoint && dist(G.p, G.waypoint) < 14) G.waypoint = t = null; G.route = t ? W.gps(G.p.x, G.p.z, t.x, t.z) : null; }
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; UI.pad(); acc += dt; let n = 0; while (acc >= 1 / 60 && n++ < 6) { tick(1 / 60); acc -= 1 / 60; } if (n >= 6) acc = 0; ahead = (G.mode === 'drive' || G.mode === 'race') && !(G.race && (G.race.t < 0 || G.race.script)) ? acc : 0;
  if (now - G.routeT > 400) { G.routeT = now; gpsTick(); } draw(dt); if (now - hudT > 66) { hudT = now; UI.update(); }
  const live = G.mode === 'drive' || (G.mode === 'race' && !(G.race.script && G.race.script.land)); SND.engine(G.p ? speed(G.p) : 0, G.inp.gas, G.p ? Math.max(0, G.p.slip - 3) : 0, live); SND.tick(G.mode === 'race');
  AUTO.step(dt);
}
// Automatic graphics: watch the real frame rate, then trade resolution first and effects second.
const AUTO = {
  sum: 0, n: 0, good: 0, on: true, warm: 90,
  load() { try { const g = JSON.parse(localStorage.getItem('newhall.gfx')); if (g) { this.mode = g.mode; GFX.setTier(g.t); GFX.setQuality(g.q); } } catch (e) {} this.mode = this.mode || 'auto'; },
  save() { try { localStorage.setItem('newhall.gfx', JSON.stringify({ mode: this.mode, t: GFX.getTier(), q: GFX.getQuality() })); } catch (e) {} },
  set(m) { this.mode = m; const i = ['low', 'medium', 'high'].indexOf(m); GFX.setTier(i < 0 ? 1 : i); GFX.setQuality(1); this.n = this.sum = 0; this.warm = 30; this.save(); },
  step(dt) {
    if ((G.mode === 'drive' || G.mode === 'race') && dt > 0 && dt < .1) this.avg = (this.avg || dt) * .97 + dt * .03;
    if (this.mode !== 'auto' || (G.mode !== 'drive' && G.mode !== 'race') || dt <= 0 || dt >= .1) return; if (this.warm-- > 0) return;
    this.sum += dt; if (++this.n < 50) return; const ms = this.sum / this.n * 1000; this.sum = this.n = 0; const t = GFX.getTier(), q = GFX.getQuality();
    if (ms > 18.8) { if (q > .8) GFX.setQuality(q - (ms > 26 ? .25 : .13)); else if (t > 0) { GFX.setTier(t - 1); GFX.setQuality(1); } else if (q > .62) GFX.setQuality(q - .12); else return; this.warm = 25; this.save(); }
  }
};
async function boot() {
  if (!GFX) { $('load').textContent = 'This phone or browser has no WebGL 2, which Newhall needs.'; return; }
  try { await Promise.race([Promise.all([document.fonts.load('800 40px Montserrat')]), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  AUTO.load(); CARS.init(); W.build(); W.knock.forEach(k => { k.ix = k.x; k.iz = k.z; }); dynB = new GFX.Buf(null, true); skidB = new GFX.Buf(null, true); G.traffic = Array.from({ length: 16 }, () => ({ live: false })); G.peds = Array.from({ length: 22 }, () => ({ live: 0 })); UI.init(); $('load').remove(); UI.title(); requestAnimationFrame(frame);
}
