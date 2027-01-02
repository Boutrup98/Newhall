// Simulation, missions, races, camera and the main loop.
'use strict';
const $ = i => document.getElementById(i), clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), money = n => '$' + Math.round(n).toLocaleString('en-US');
const KEY = 'newhall.save.2', MAPV = 3;
const G = {
  S: null, mode: 'menu', t: 0, cam: { h: 0, x: 0, z: 0, k: 1 }, inp: { steer: 0, gas: 0, brake: 0, hand: 0 }, p: null, traffic: [], puffs: [], skids: [], mission: null, race: null, bars: [], flying: [], waypoint: null, route: null, lane: null, past: [], show: null, flat: false, cut: null, routeT: 0, shake: 0, hot: [1, .14, .02], wrecks: [],
  file: 0, // the saved game that is open, see FILES
  save() { this.S.played = Date.now(); FILES.put(FILES.key(this.file), JSON.stringify(this.race && this.race.bet ? { ...this.S, money: this.S.money + this.race.bet.stake } : this.S) /* a high stakes race that is cut off is not lost */); },
  load(i = this.file) { try { return JSON.parse(localStorage.getItem(FILES.key(i))); } catch (e) { return null; } },
  fresh() { return { v: MAPV, time: 18, wx: WX.fresh(), money: 500, jobs: 0, cars: [{ k: 'pico', paint: 0, cond: 100 }], cur: 0, homes: [0], at: 0, edges: [], ramps: [], done: {}, fans: 0, posts: [], sound: true, music: true, theme: 'orange', level: 'normal', kmh: 1 }; }
};
// The saved games. The open one is saved while you play, the others wait. File 1 is the place where the only game was kept before there were files
const FILES = {
  n: 8, key: i => i ? KEY + '.' + (i + 1) : KEY, pic: (i, id) => 'newhall.pic.' + (i ? (i + 1) + '.' : '') + id,
  init() { try { G.file = clamp(Math.floor(+localStorage.getItem('newhall.file')) || 0, 0, this.n - 1); } catch (e) {} if (!G.load()) { const i = this.latest(); if (i >= 0) this.use(i); } },
  // The phone gives the game a limited room (about 5 MB). When it is full, old photos from Social make way, first those of the files that have waited longest, so that a saved game always fits
  put(k, v) { for (;;) try { localStorage.setItem(k, v); return true; } catch (e) { if (!this.drop(k)) return false; } },
  drop(not) { const A = this.all().map((s, i) => [s, i]).filter(q => q[0]).sort((a, b) => (a[1] === G.file) - (b[1] === G.file) || (a[0].played || 0) - (b[0].played || 0)); for (const [s, i] of A) for (const q of [...(s.posts || [])].reverse()) { const k = this.pic(i, q.id); if (k !== not && localStorage.getItem(k) !== null) { localStorage.removeItem(k); return true; } } return false; },
  use(i) { G.file = i; pics.clear(); G.snap = null; try { localStorage.setItem('newhall.file', i); } catch (e) {} },
  all() { return [...Array(this.n).keys()].map(i => G.load(i)); },
  free() { return this.all().findIndex(s => !s); },
  latest() { const A = this.all(); let b = -1; A.forEach((s, i) => { if (s && (b < 0 || (s.played || 0) > (A[b].played || 0))) b = i; }); return b; },
  // Puts the open game away: what is going on in the street stops, and everything you own is saved
  close() { if (G.S) G.save(); G.race = G.mission = G.waypoint = G.cut = G.fill = null; G.bars = []; G.wrecks = []; G.route = G.lane = null; G.pic = ''; G.S = null; },
  open(i) { this.close(); this.use(i); resume(); },
  fresh(i) { const was = G.S || G.load(); this.close(); this.use(i); newGame(was); },
  // false when the phone has no room left for it
  copy(i) { G.save(); if (!this.put(this.key(i), JSON.stringify(G.S))) return false; try { for (const q of G.S.posts || []) { const v = localStorage.getItem(this.pic(G.file, q.id)); if (v) localStorage.setItem(this.pic(i, q.id), v); } } catch (e) {} return true; }, // photos only as long as there is room
  remove(i) { try { for (const q of (G.load(i) || {}).posts || []) localStorage.removeItem(this.pic(i, q.id)); localStorage.removeItem(this.key(i)); } catch (e) {} if (i === G.file) { G.S = null; this.use(Math.max(0, this.latest())); } },
};
// The five in a high stakes race. Their cars are about as fast as yours, as in every race, so that the driving decides
const ROLLERS = { cars: 'lince monarch oni kurve ronin grand regent orso tsubame tengu saetta falke celeste' };
// Difficulty. Rivals drive as fast as you do (see learn), a little faster or slower to get to their own place around you: the first one wants to be lead metres ahead of you at the start and end metres at the finish,
// the others follow gap metres apart. up, down: how much faster or slower they may go for it, line: how much of the best line they use, prize: in races, slack and spare: time for a job, as a part of what a good driver needs and in seconds
const LEVELS = {
  easy: { name: 'Easy', lead: 20, end: -26, gap: 15, up: .03, down: .12, line: .4, prize: 1 },
  normal: { name: 'Normal', lead: 32, end: -8, gap: 15, up: .06, down: .09, line: .7, prize: 1.2, slack: 1.45, spare: 12 },
  hard: { name: 'Hard', lead: 42, end: 5, gap: 14, up: .09, down: .06, line: 1, prize: 1.4, slack: 1.2, spare: 6 } }, level = () => LEVELS[G.S.level] || LEVELS.normal;
const CG = MAP.cg, RACES = { // prize: about 500 for each km, cars: what the rivals can turn up in, ease: metres that they give away at the finish, or take when it is below 0
  r2: { name: 'Twin Bridges', way: [[1125, 1182], [1494, 1223], [1876, 1269], [1867, 1359], [1763, 1348], [1745, 1524], [1478, 1539], [1323, 1551], [1325, 1412], [1186, 1454], [1152, 1326], [865, 1272], [836, 1169], [1125, 1182]], laps: 2, prize: 2600, ease: -4, cars: 'kite sora dt gekko strom berg tarn warden' },
  r5: { name: 'Dockside Circuit', way: [[2034, 1972], [2231, 1923], [2392, 1744], [2436, 1687], [2258, 1669], [2232, 1847], [1993, 1865], [1820, 1825], [1804, 1997], [2034, 1972]], laps: 2, prize: 1700, ease: 4, cars: 'sora dt gekko strom hayate berg tarn highland summit regent' },
  r6: { name: 'Drift Park', track: 1, laps: 3, prize: 1700, cars: 'kurve ronin sora hayate tarn gekko oni tsubame tengu grand' }, // on the race track
  r7: { name: 'Park Run', way: [[1972, 1369], [1981, 1280], [2085, 1290], [2189, 1300], [2198, 1211], [2207, 1121], [2312, 1132], [2416, 1142], [2407, 1232], [2398, 1321], [2294, 1311], [2285, 1401], [2276, 1490], [2172, 1480], [2067, 1469], [2076, 1380], [1972, 1369]], laps: 3, prize: 2250, ease: 5, cars: 'kite sora dt gekko strom hayate tsubame berg warden' }, // around the city park, from City Motors
  r8: { name: 'Palm Beach', way: [[2716, 1353], [2664, 1529], [2593, 1612], [2485, 1601], [2371, 1590], [2380, 1501], [2276, 1490], [2285, 1401], [2389, 1411], [2398, 1321], [2529, 1335], [2602, 1342], [2620, 1163], [2719, 1173], [2716, 1353]], laps: 2, prize: 1600, ease: -14, cars: 'sora gekko strom hayate tsubame ronin tengu grand tarn orso' }, // along the beach front, from the pier
  r9: { name: 'Shopping Spree', way: [[1637, 1607], [1736, 1617], [1840, 1627], [1849, 1538], [1858, 1448], [1754, 1438], [1763, 1348], [1867, 1359], [1876, 1269], [1885, 1179], [1781, 1169], [1772, 1259], [1652, 1246], 'north', 'south', [1644, 1515], [1637, 1607]], laps: 2, prize: 1650, ease: -6, cars: 'kite sora dt gekko strom hayate tsubame berg warden' }, // through Weaver St, from Dock St
  r10: { name: 'Airport Dash', way: [[2112, 1021], [2216, 1032], [2321, 1042], [2312, 1132], [2416, 1142], [2493, 1150], [2460, 1056], [2629, 1073], [2634, 1030], [2654, 659], 'Terminal Dr', [2576, 492], [2144, 483], [2240, 743], [2112, 1021]], laps: 2, prize: 2450, ease: 12, cars: 'sora dt gekko strom hayate berg tarn highland summit regent' }, // over both bridges to the airport and past the terminal
  r11: { name: 'Harvest Run', way: [[1968, 469], [2021, 656], [1799, 650], [1743, 452], [1179, 401], [1287, 202], [1742, 189], [1864, 461], [1968, 469]], laps: 2, prize: 2250, ease: 8, cars: 'sora dt gekko strom hayate berg tarn highland summit warden' }, // farm roads and the two bridges in the north
  r12: { name: 'Harbor Run', way: [[1323, 1551], [1478, 1539], [1644, 1515], [1637, 1607], [1736, 1617], [1840, 1627], [1820, 1825], [1804, 1997], [1519, 1858], [1299, 1861], [1308, 1689], [1186, 1715], [1192, 1556], [1323, 1551]], laps: 2, prize: 2100, ease: 0, cars: 'kite sora dt gekko strom hayate tsubame berg tarn warden' }, // from the homes over the river, along the quay and back
  r13: { name: 'Lake Run', way: [[801, 840], [805, 1026], [1120, 1076], [1115, 759], [1275, 753], [1229, 631], [560, 640], [599, 1004], [801, 840]], laps: 2, prize: 2450, ease: -14, cars: 'sora dt gekko strom hayate berg tarn highland summit regent' }, // around the lake between the homes and out past the farms
};
const raceRoute = D => D.track ? MAP.lapPath(D.laps) : W.path(D.way, D.laps || 1), halfRoad = (x, z) => { if (MAP.trackD(x, z) < 9) return MAP.TRACK.w; if (RIVERSIDE.onStreet(x, z, 1)) { const e = W.nearestEdge(x, z); if (!e || e.d > e.e.w) return RIVERSIDE.STREET.w; } const e = W.nearestEdge(x, z); return !e ? 7 : e.e.kind === 'hwy' && e.d > 4 ? MAP.SIDE.w : e.e.w; };
// The five rivals of a race are new every time: their cars, colors and parts. They are chosen when the card of the race opens, so that the cars are ready at the start
const among = L => L[Math.floor(Math.random() * L.length)], shuffled = L => L.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
let lineup = null, lastCars = []; // lastCars: who drove in the race before
function rivals(id, bet) {
  const Q = bet ? ROLLERS : RACES[id], my = G.S.cars[G.S.cur], all = shuffled(Q.cars.split(' ')).filter(k => k !== my.k), cars = [...all.filter(k => !lastCars.includes(k)), ...all.filter(k => lastCars.includes(k))].slice(0, 5).sort((a, b) => CARS.list[b].top - CARS.list[a].top), P = shuffled(CARS.PAINT.map((_, i) => i).filter(i => i !== my.paint)), any = (L, none) => Math.random() < none ? 0 : 1 + Math.floor(Math.random() * (L.length - 1));
  const opp = cars.map((k, i) => [k, P[i], any(CARS.LIVERIES, .2), among([0, 4, 7].filter(c => c !== P[i])), Math.floor(Math.random() * CARS.RIMS.length), any(CARS.SPOILERS, .25), any(CARS.KITS, .35), any(CARS.NEON, .35)]); opp.forEach(o => CARS.fetch(o[0])); return lineup = { id, bet: !!bet, opp };
}
// Cars ----------------------------------------------------------------------
const hurt = () => G.race ? .65 * .4 : .65; // how much a crash damages a car: 1 is hard
function mkCar(k, paint, x, z, h) { const s = CARS.list[k]; return { k, s: { ...s }, paint, x, z, h, y: 0, vx: 0, vz: 0, vy: 0, w: 0, cond: 100, roll: 0, pitch: 0, lean: 0, slip: 0, air: 0, wheel: 0 }; }
function ownCar(x, z, h) { const o = G.S.cars[G.S.cur]; CARS.fetch(o.k); const c = mkCar(o.k, o.paint, x, z, h); c.s.acc *= 1 + .12 * (o.eng || 0); c.s.top *= 1 + .04 * (o.eng || 0); c.s.grip *= 1 + .1 * (o.tyre || 0); c.cond = o.cond; c.own = o; c.lv = CARS.livery(o.k, o.livery, o.paint, o.lcol); return c; }
// How hard a car brakes, in m/s2 on a dry road: better tyres stop sooner
const braking = s => 20 * (.6 + .4 * s.grip / 7.4), wetBrake = () => .55 + .45 * WX.grip();
const kmh = v => 3.6 * v * (.72 + .007 * v); // metres per second to the number on the speedometer. Seen from above low speeds look slower and high speeds faster than they are, so below 120 km/h the car goes faster than the number says, and above it slower
const speed = c => Math.hypot(c.vx, c.vz);
const pull = (s, v) => s.acc + (2.2 + .28 * s.acc) * clamp(1 - v / 28, 0, 1); // the low gears: extra pull from standing still, gone at about 90 km/h. The small cars gain the most
const SMOKE = 40; // condition: below this the car smokes and gets slower, above it the damage does not matter
function stepCar(c, i, dt, assist) {
  const f = [Math.cos(c.h), Math.sin(c.h)], r = [-f[1], f[0]]; let vf = c.vx * f[0] + c.vz * f[1], vl = c.vx * r[0] + c.vz * r[1]; const s = c.s, g = W.ground(c.x, c.z), off = c.off2 || 0, onG = c.y <= g + .06;
  if (onG) {
    const k = c.cond < SMOKE ? .65 + .35 * c.cond / SMOKE : 1, suv = CARS.list[c.k] && CARS.list[c.k].kind === 'SUV'; let top = s.top * k * (c.boost || 1) * (1 - (suv ? 0 : .3 * off)); // an SUV drives on dirt and grass as fast as on the road
    const dry = c === G.p && empty(), N = c === G.p && c.nosOn ? NOS[c.own.nos] : null; if (N) top *= N.top; if (i.gas && !(dry && vf > 9)) vf += pull(s, vf) * (c.push || 1) * (dry ? .4 : N ? N.acc : 1) * (1 - (vf / top) * Math.abs(vf / top)) * i.gas * dt; else vf -= Math.sign(vf) * Math.min(Math.abs(vf) * .35, 1.4 + Math.abs(vf) * .06) * dt; // off the gas the car rolls on
    if (i.brake) vf = vf > .6 ? Math.max(0, vf - braking(s) * (c.brk || 1) * wetBrake() * dt) : Math.max(-9, vf - 9 * dt);
    // Drifting: the handbrake lets the rear go, and the car keeps moving the way it was going while the nose turns in. With gas and steering the slide goes on after you let go
    const an = Math.atan2(vl, Math.max(.1, vf)), more = i.gas && Math.abs(i.steer) > .25 && Math.abs(an) > .12; let sl = c.slide || 0; sl = !assist || vf < 5 ? 0 : clamp(sl + (i.hand ? 7 : more ? -.75 : -1.7) * dt, 0, 1); c.slide = sl; if (i.hand) vf -= vf * (assist ? .22 : .45) * dt;
    const was = vf * vf + vl * vl, gr = s.grip * (1 - (suv ? .1 : .35) * off) * WX.grip() * (Math.abs(vl) > 6 ? .55 : 1) * (1 - sl) + 1.8 * sl; vl *= Math.exp(-gr * dt); if (sl > 0 && vf > 0) vf = Math.sqrt(vf * vf + Math.max(0, was - vf * vf - vl * vl) * .55); c.slip = Math.abs(vl);
    const tgt = i.steer * s.turn * clamp(Math.abs(vf) / 8, 0, 1) / (1 + (vf / 46) ** 2) * (vf < -.3 ? -1 : 1) * (1 + .3 * sl + (i.hand ? .15 : 0)) * (sl > 0 && i.steer * vl < 0 ? clamp(1 - (Math.abs(an) - .75) / .35, .05, 1) : 1); /* it does not spin round */ c.w += (tgt - c.w) * Math.min(1, 11 * dt); c.h += c.w * dt;
    if (assist && Math.abs(i.steer) < .12 && vf > 6 && !i.hand && sl < .3) { const n = MAP.trackD(c.x, c.z) < 7 ? { d: 0, e: MAP.TRACK, h: MAP.trackHead(c.x, c.z) } : W.nearestEdge(c.x, c.z); if (n && n.d < n.e.w + 3) { let d = wrap(n.h - c.h); if (d > Math.PI / 2) d -= Math.PI; if (d < -Math.PI / 2) d += Math.PI; if (Math.abs(d) < .42) c.h += d * Math.min(1, 3.6 * dt); } }
    const hv = c.h - c.w * dt * sl, F = [Math.cos(hv), Math.sin(hv)]; c.vx = F[0] * vf - F[1] * vl; c.vz = F[1] * vf + F[0] * vl;
  }
  c.x += c.vx * dt; c.z += c.vz * dt;
  const g2 = W.ground(c.x, c.z);
  if (g2 > c.y + .95) { c.x -= c.vx * dt * 1.5; c.z -= c.vz * dt * 1.5; c.vx *= -.3; c.vz *= -.3; }
  else if (c.y > g2 + .06 || c.vy > 1.2 || c.air > 0) { const y0 = c.y; c.vy -= 21 * dt; c.y += c.vy * dt; c.air += dt; if (c.y <= g2) { c.y = g2; if (c.air > .25) { c.landed = c.air; if (c === G.p) { G.shake = .4; SND.fx('hit'); } for (let k = 0; k < 6; k++) puff(c.x, .4, c.z, 0xe9ddf5, 1.2); } c.vy = g2 > .1 ? clamp((g2 - y0) / dt, 0, 11) : 0; /* still on the ramp: keep going up */ c.air = 0; } }
  else { const v = (g2 - c.y) / dt; c.vy = g2 > .1 ? clamp(v, 0, 11) : 0; c.y = g2; c.air = 0; }
  c.pitch += ((c.y > .1 ? clamp(c.vy * .045, -.35, .4) : 0) - c.pitch) * Math.min(1, 9 * dt); c.lean += (clamp(-c.w * Math.abs(vf) * .0032, -.13, .13) - c.lean) * Math.min(1, 8 * dt);
}
function collide(c) {
  let hit = 0;
  for (const o of [1.45, -1.45]) {
    const F = [Math.cos(c.h), Math.sin(c.h)], x = c.x + F[0] * o, z = c.z + F[1] * o, R = 1.2;
    const test = s => {
      if (s.H < c.y) return; const ex = x - s.x, ez = z - s.z, u = ex * s.cs + ez * s.sn, v = -ex * s.sn + ez * s.cs, pu = clamp(u, -s.hx, s.hx), pv = clamp(v, -s.hz, s.hz); let du = u - pu, dv = v - pv, d = Math.hypot(du, dv); if (d >= R) return;
      if (d < 1e-4) { const a = s.hx - Math.abs(u), b = s.hz - Math.abs(v); if (a < b) du = Math.sign(u) || 1, dv = 0, d = -a; else du = 0, dv = Math.sign(v) || 1, d = -b; } else { du /= d; dv /= d; }
      const dx = du * s.cs - dv * s.sn, dz = du * s.sn + dv * s.cs, pen = R - d; c.x += dx * pen; c.z += dz * pen; const vn = c.vx * dx + c.vz * dz; if (vn < 0) { hit = Math.max(hit, -vn); c.vx -= 1.25 * vn * dx; c.vz -= 1.25 * vn * dz; }
      c.h += clamp((F[0] * dz - F[1] * dx) * o * Math.min(pen, .4) * .3, -.09, .09); c.hx = s.x + pu * s.cs - pv * s.sn; c.hz = s.z + pu * s.sn + pv * s.cs;
    };
    W.near(x, z).forEach(test); G.bars.forEach(test); G.wrecks.forEach(test);
  }
  if (hit > 6) { const d = (hit - 5) * .55 * hurt(); c.cond = Math.max(0, c.cond - d); for (let k = 0; k < 5; k++) spark(c.hx, c.y + .8, c.hz); if (c === G.p) { G.shake = Math.min(.8, hit * .035); SND.fx('hit'); } }
}
function carCar(a, b, mb = 1) {
  for (const p of [1.35, -1.35]) for (const q of [1.35, -1.35]) {
    const ax = a.x + Math.cos(a.h) * p, az = a.z + Math.sin(a.h) * p, bx = b.x + Math.cos(b.h) * q, bz = b.z + Math.sin(b.h) * q; let dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz) || .01; if (d > 2.35 || Math.abs((a.y || 0) - (b.y || 0)) > 1.4) continue; dx /= d; dz /= d; const pen = 2.35 - d, t = mb / (1 + mb);
    a.x += dx * pen * t; a.z += dz * pen * t; b.x -= dx * pen * (1 - t); b.z -= dz * pen * (1 - t); const rv = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz; if (rv < 0) { const j = -1.3 * rv / (1 + 1 / mb); a.vx += j * dx; a.vz += j * dz; b.vx -= j / mb * dx; b.vz -= j / mb * dz; b.knock = 1.4; if (rv < -5) { for (let k = 0; k < 4; k++) spark((ax + bx) / 2, 1, (az + bz) / 2); if (a === G.p) { a.cond = Math.max(0, a.cond + rv * .22 * hurt()); G.shake = .3; SND.fx('hit'); } } }
  }
}
const puff = (x, y, z, c, s = 1, l = .7) => G.puffs.length < 90 && G.puffs.push({ x: x + Math.random() - .5, y, z: z + Math.random() - .5, vx: (Math.random() - .5) * 3, vy: 1.5, vz: (Math.random() - .5) * 3, c, s: s * (.6 + Math.random() * .6), l, L: l });
const spark = (x, y, z) => G.puffs.length < 110 && G.puffs.push({ x, y, z, vx: (Math.random() - .5) * 16, vy: 5 * Math.random(), vz: (Math.random() - .5) * 16, c: 0xffc531, s: .28, l: .35, L: .35 });
// Traffic -----------------------------------------------------
const lane = (e, f, s, o) => MAP.at(e, f ? s : e.len - s, f ? o : -o); // s along the way you drive, o to the right
// who drives where: off-roaders upstate, expensive cars among the houses
const EVERYDAY = ['pico', 'pico', 'kite', 'strom', 'dt', 'sora', 'regent', 'berg', 'tarn'], TRAFFIC = { city: [...EVERYDAY, 'gekko', 'hayate', 'tengu', 'tsubame', 'grand'], lux: ['monarch', 'summit', 'grand', 'regent', 'hayate', 'monarch', 'grand', 'kurve', 'strom', 'berg'], farm: [...EVERYDAY, 'block', 'warden', 'warden', 'berg', 'tarn', 'summit'], res: [...EVERYDAY, 'regent', 'monarch', 'highland', 'summit', 'grand'] };
const real = n => (Math.sqrt(.5184 + .028 * n / 3.6) - .72) / .014; // the other way round: from the number on the speedometer to metres per second
const cruise = e => real(e.sp * 3.6) * (.85 + Math.random() * .3); // what the others drive on a road, by the number, so that it fits your own speedometer
function spawnTraffic(t, far) {
  const p = G.p, E = W.edgesNear(p.x, p.z, 190); for (let k = 0; k < 14 && E.length; k++) { const e = E[Math.floor(Math.random() * E.length)], z = MAP.at(e, e.len / 2); if (e.kind === 'lane' && Math.random() < .6 || e.kind === 'res' && Math.random() < .35 || e.s1 - e.s0 < 14) continue; const f = Math.random() < .5; if (shut(e, f)) continue; const s = e.s0 + 4 + Math.random() * (e.s1 - e.s0 - 8), o = e.lanes[Math.floor(Math.random() * e.lanes.length)], q = lane(e, f, s, o), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < (far ? 100 : 35) || d > 200 || G.traffic.some(c => c !== t && c.live && Math.abs(c.x - q.x) + Math.abs(c.z - q.z) < 14)) continue; Object.assign(t, mkCar(any(TRAFFIC[MAP.zoneAt(q.x, q.z)] || TRAFFIC.city), Math.floor(Math.random() * 8), q.x, q.z, f ? q.h : q.h + Math.PI), { e, f, d: s, o, sp: cruise(e), v: real(e.sp * 3.6) * .8, ox: 0, oz: 0, rx: q.x, rz: q.z, turn: null, knock: 0, live: true }); return; } t.live = false;
}
const shut = (e, f) => e.works !== undefined && !!e.works === !!f, open = l => { const o = l.filter(q => !shut(q.e, q.f)); return o.length ? o : l; }; // nobody else drives where the road is dug up
const oncoming = (t, n, h) => (t.wait || 0) < 5 && [G.p, ...G.traffic].some(c => c !== t && c.live !== false && speed(c) > 1 && dist(c, n) < Math.max(42, speed(c) * 3.5) && Math.cos(c.h - h) < -.6 && (c.x - n.x) * Math.cos(h) + (c.z - n.z) * Math.sin(h) > -8); // somebody comes the other way: no left turn at a traffic light
function stepTraffic(t, dt) {
  if (!t.live && G.traffic.indexOf(t) >= DAY.traffic(G.S.time)) return;
  if (!t.live || dist(t, G.p) > 225) return spawnTraffic(t, true);
  if (t.knock > 0) { t.knock -= dt; t.x += t.vx * dt; t.z += t.vz * dt; const k = Math.exp(-2.2 * dt); t.vx *= k; t.vz *= k; collide(t); t.v = 0; t.ox = t.x - t.rx; t.oz = t.z - t.rz; return; }
  let block = false; const F = [Math.cos(t.h), Math.sin(t.h)]; for (const o of [G.p, ...G.traffic]) { if (o === t || !o || o.live === false || t.hold > 3 && o !== G.p) continue; const dx = o.x - t.x, dz = o.z - t.z, a = dx * F[0] + dz * F[1], b = Math.abs(-dx * F[1] + dz * F[0]); if (a > 1 && a < 5 + t.v * .8 && b < 2.3) { block = true; break; } }
  t.hold = !t.turn ? 0 : t.hold > 3 ? t.hold : block ? (t.hold || 0) + dt : 0; // two cars that wait for each other in a crossing: after three seconds one drives on
  t.v += ((block ? 0 : t.turn ? Math.min(t.sp, t.turn.v) : t.sp * (1 - .2 * WX.st.wet)) - t.v) * Math.min(1, (block ? 5 : 1.6) * dt); let x, z, h;
  if (!t.turn) {
    const e = t.e, end = e.len - (t.f ? e.len - e.s1 : e.s0), n = W.nodes[t.f ? e.b : e.a]; let left = 1e9;
    if (n.lit) { const a = n.arms.find(q => q.e === e && q.f !== t.f), s = W.signal(n, a, G.t), l = e.len - a.line - 3.6 - t.d; if (l > -1.5 && (s === 0 || s === 1 && l > t.v * 1.6)) { left = Math.max(0, l); t.v = Math.min(t.v, Math.sqrt(12 * left)); } } // stops at the line, unless it is too late for that
    t.d += Math.min(left, t.v * dt);
    if (t.d > end) { const id = t.f ? e.b : e.a, n = W.nodes[id], o = open(n.arms.filter(q => q.e !== e)), A = lane(e, t.f, end, t.o), ha = t.f ? A.h : A.h + Math.PI, fit = o.filter(q => { const hh = Math.atan2(Math.sin(q.ang - ha), Math.cos(q.ang - ha)); return Math.abs(hh) < 2.2; }).filter(q => !n.lit || Math.sin(q.ang - ha) > -.5 || !oncoming(t, n, ha)), pickN = (e.kind === 'hwy' && Math.random() < .75 && fit.find(q => q.e.kind === 'hwy')) || fit[Math.floor(Math.random() * fit.length)] || (n.lit ? null : o[0] || n.arms[0]); if (!pickN) { t.d = end; t.v = 0; t.wait = (t.wait || 0) + dt; return; } t.wait = 0; /* waits in the crossing to turn left */ const e2 = pickN.e, f2 = pickN.f, st = f2 ? e2.s0 : e2.len - e2.s1, no = e2.lanes.length > 1 && e.lanes.length > 1 ? t.o : e2.lanes[Math.floor(Math.random() * e2.lanes.length)], B = lane(e2, f2, st, no), hb = f2 ? B.h : B.h + Math.PI, l = Math.hypot(B.x - A.x, B.z - A.z), k = l * .4, bend = Math.abs(wrap(hb - ha)); t.turn = { P: [A.x, A.z], M: [A.x + Math.cos(ha) * k, A.z + Math.sin(ha) * k], M2: [B.x - Math.cos(hb) * k, B.z - Math.sin(hb) * k], Q: [B.x, B.z], t: 0, l: l * (1 + bend * .1) + .1, v: bend < .35 ? 30 : 6.5, e: e2, f: f2, d: st, o: no }; }
    const q = lane(e, t.f, t.d, t.o); x = q.x; z = q.z; h = t.f ? q.h : q.h + Math.PI;
  }
  if (t.turn) { const q = t.turn; q.t = Math.min(1, q.t + t.v * dt / q.l); const a = q.t, m = 1 - a, B2 = i => m * m * m * q.P[i] + 3 * m * m * a * q.M[i] + 3 * m * a * a * q.M2[i] + a * a * a * q.Q[i], D = i => m * m * (q.M[i] - q.P[i]) + 2 * m * a * (q.M2[i] - q.M[i]) + a * a * (q.Q[i] - q.M2[i]); x = B2(0); z = B2(1); h = Math.atan2(D(1), D(0)); if (a >= 1) { t.e = q.e; t.f = q.f; t.d = q.d; t.o = q.o; t.sp = cruise(q.e); t.turn = null; } }
  const k = Math.exp(-1.6 * dt); t.ox *= k; t.oz *= k; t.rx = x; t.rz = z; t.x = x + t.ox; t.z = z + t.oz; t.h += wrap(h - t.h) * Math.min(1, 9 * dt); t.vx = Math.cos(h) * t.v; t.vz = Math.sin(h) * t.v;
}
// The car stays out of the water: the shore works like a soft wall. If it lands in the water after a jump, it goes back to the last dry place
function keepDry(p) {
  if (p.y > .15) return; const F = [Math.cos(p.h), Math.sin(p.h)], wet = [2.1, -2.1, 0].map(o => W.inWater(p.x + F[0] * o, p.z + F[1] * o)); if (!wet.includes(true)) { p.dry = [p.x, p.z, p.h]; return; }
  if (wet[2] && p.dry && Math.hypot(p.x - p.dry[0], p.z - p.dry[1]) > 5) { for (let i = 0; i < 12; i++) puff(p.x, .5, p.z, 0xb8dcec, 1.5, 1); [p.x, p.z, p.h] = p.dry; p.vx = p.vz = p.w = p.vy = p.y = 0; p.landed = 0; SND.fx('hit'); snapCam(); return; }
  let nx = 0, nz = 0; for (const [i, o] of [[0, 2.1], [1, -2.1], [2, 0]]) if (wet[i]) for (let k = 0; k < 12; k++) { const c = Math.cos(k * .5236), s = Math.sin(k * .5236); for (const r of [1.2, 3]) if (!W.inWater(p.x + F[0] * o + c * r, p.z + F[1] * o + s * r)) { nx += c; nz += s; } }
  const l = Math.hypot(nx, nz); if (l < .5) { if (!p.dry) { const n = W.nearestEdge(p.x, p.z); p.dry = [n.x, n.z, n.h]; } p.x = p.dry[0]; p.z = p.dry[1]; p.vx *= -.2; p.vz *= -.2; return; } nx /= l; nz /= l; const vn = p.vx * nx + p.vz * nz; if (vn < 0) { p.vx -= 1.15 * vn * nx; p.vz -= 1.15 * vn * nz; if (vn < -5) { SND.fx('tap'); for (let i = 0; i < 4; i++) puff(p.x - nx * 2, .4, p.z - nz * 2, 0xb8dcec, 1.1); } }
  for (let i = 0; i < 12 && [2.1, -2.1, 0].some(o => W.inWater(p.x + F[0] * o, p.z + F[1] * o)); i++) { p.x += nx * .15; p.z += nz * .15; }
}
// Too slow over the ramp: the car drops into the hole of a roadwork, loses most of its speed and takes some damage
function fallIn(p) {
  const deep = p.y < -.25 && !!W.works.length; if (deep && !p.inHole) { p.vx *= .4; p.vz *= .4; p.cond = Math.max(5, p.cond - 6 * hurt()); G.shake = .7; SND.fx('hit'); for (let i = 0; i < 10; i++) puff(p.x, .4, p.z, 0x6b5640, 1.4); } if (deep) p.landed = 0; /* no bonus for this jump */ p.inHole = deep;
}
// How much speed you keep when you hit something, and the color of what flies off it
const SOFT = { fence: .95, fenceB: .95, lantern: .94, sunA: .985, sunB: .985, sunC: .985, volley: .98, boards: .97, tcone: .985, tboard: .97, meter: .98, bags: .985, cartons: .98, fruit: .97, news: .96, cafe: .96, can: .96, steelcan: .95, bins: .95, crate: .95, barrels: .92, pallets: .92, planter: .88 }, BITS = { fence: [0x8a6a4a, 0xb09a7c], fenceB: [0x7c7266, 0xb09a7c], sunA: [0xe2574c, 0xf4efe4], sunB: [0x2f8fa8, 0xf4efe4], sunC: [0xf0b440, 0xf4efe4], boards: [0xe2574c, 0xf0b440], bags: [0x2a2d33, 0xe4e4de], cartons: [0xc9a677], fruit: [0xe8871e, 0xe8871e, 0xc0392b], crate: [0xa87c4c], pallets: [0xa87c4c], planter: [0x4a7a34, 0xe8485c, 0x5a4030], cafe: [0xc8402c, 0xf2eee2], news: [0xe9e6da, 0xe9e6da], mailbox: [0xe9e6da], bins: [0x3f8356], bench: [0x9a6a3c], benchB: [0xb98a58] };
function knockProps(dt) {
  const c = G.p, v = speed(c); for (const k of W.knockNear(c.x, c.z, 4)) { if (k.down || k.t === 'none' || Math.abs(k.x - c.x) > 4 || Math.abs(k.z - c.z) > 4 || c.y > 1) continue; let d = dist(k, c); if (k.len) { const a = c.x - k.x, b = c.z - k.z, C = Math.cos(k.h), S = Math.sin(k.h); if (Math.abs(a * C + b * S) > k.len + .6 || Math.abs(b * C - a * S) > 1.9) continue; d = 1; } if (d < 2 && v > 3) { k.down = 1; k.vx = c.vx * 1.15; k.vz = c.vz * 1.15; k.vy = 5 + v * .16; k.y = .1; k.r = 0; G.flying.push(k); { const q = SOFT[k.t] || .93; c.vx *= q; c.vz *= q; } SND.fx(SOFT[k.t] > .96 ? 'tap' : 'hit'); for (const col of BITS[k.t] || []) for (let i = 0; i < 3; i++) puff(k.x, .6 + i * .3, k.z, col, .45, .7); for (let i = 0; i < 4; i++) spark(k.x, 1, k.z); if (k.t.startsWith('hydrant')) for (let i = 0; i < 14; i++) puff(k.x, 1 + i * .3, k.z, 0x8fd8f0, .8, 1.3); } }
  for (const k of G.flying) { if (k.y <= 0 && Math.abs(k.vy) < 1) { k.back = (k.back || 0) + dt; if (k.back > 40 && dist(k, c) > 120) { k.down = 0; k.x = k.ix; k.z = k.iz; k.back = 0; k.gone = 1; } continue; } k.vy -= 22 * dt; k.x += k.vx * dt; k.z += k.vz * dt; k.y += k.vy * dt; k.r += dt * 7; if (k.y < 0) { k.y = 0; k.vy *= -.35; k.vx *= .6; k.vz *= .6; if (Math.abs(k.vy) < 1.5) { k.vy = 0; k.r = Math.PI / 2; } } }
  G.flying = G.flying.filter(k => !k.gone || (k.gone = 0));
}
// Races -----------------------------------------------------------------------
function startRace(id, bet) { // bet: { stake, pot } in a high stakes race
  const D = { ...RACES[id], opp: (lineup && lineup.id === id && lineup.bet === !!bet ? lineup : rivals(id, bet)).opp }, P = raceRoute(D); lineup = null; lastCars = D.opp.map(o => o[0]); G.mission = null; G.bars = P.bars.map(b => ({ x: b.x, z: b.z, r: b.r, hw: b.hw, hx: .6, hz: b.hw, cs: Math.cos(b.r), sn: Math.sin(b.r), H: 1.4 })); G.waypoint = null; G.traffic.forEach(t => t.live = false);
  P.all = P.len; if (!D.track) P.len -= 26; { const q = W.pathAt(P, P.len); P.end = { x: q.x, z: q.z }; } if (!D.track) P.out = afterFinish(P); // the finish is on the street before the last crossing
  const put = (c, s, o) => { const q = W.pathAt(P, s); c.x = q.x - Math.sin(q.h) * o; c.z = q.z + Math.cos(q.h) * o; c.h = q.h; c.vx = c.vz = c.w = 0; c.y = 0; c.prog = s; c.off = o; return c; };
  G.p = ownCar(0, 0, 0);
  const slot = i => D.track ? [P.from - 10 - i * 6, i % 2 ? 2.7 : -2.7] : [20 - (i >> 1) * 7, i % 2 ? 2.6 : -2.6]; /* on the track: the places painted on it */ put(G.p, ...slot(D.opp.length)); /* you start at the back */ const L = level(); if (bet) G.S.money -= bet.stake; P.line = racingLine(P.pts, L.line, 1); P.look = racingLine(P.pts, .7, 1); /* for the arrows */ P.ref = lineSpeed(P.line, P.step, G.p.s, 46); /* how fast your car should be at each point. What you really do with it is R.pace */ CARS.undress(); const opp = D.opp.map(([k, c, livery, lcol, rim, spoiler, kit, neon], i) => { const a = mkCar(k, c, 0, 0, 0); a.look = { rim, spoiler, kit, neon }; a.lv = CARS.livery(k, livery, c, lcol); CARS.dress(k, a.look); a.stuck = 0; const Y = G.p.s; a.s.top = clamp(a.s.top, Y.top * (.98 - i * .008), Y.top * (1.01 - i * .008)); a.s.acc = clamp(a.s.acc, Y.acc * .97, Y.acc * 1.02); a.s.turn = a.turn = Math.max(a.s.turn, Y.turn) * 1.1; a.s.grip = Math.max(a.s.grip, Y.grip) * 1.1; /* as good as your car, so that the driving decides, and nitrous is a real gain */ a.nr = i; a.beat = i * 1.9 + Math.random(); a.lane = [-1, .8, -.3, 1.1, .2][i % 5]; return put(a, ...slot(i)); }); /* rows of two, the fastest in front */
  G.race = { id, D, P, L, bet, opp, pace: (G.S.pace || {})[id] || (G.S.pace || {}).all || 1.1, t: -3.6, pos: D.opp.length + 1, gate: 0, last: 9 }; G.mode = 'race'; snapCam(); UI.hud(true); UI.hush(); /* no banner: the name is on the right already */
}
function progress(c, P) { let bd = 1e9, bs = c.prog, bq; for (let s = c.prog - 6; s < c.prog + 34; s += 2) { if (s < 0 || s > P.len) continue; const q = W.pathAt(P, s), d = Math.hypot(q.x - c.x, q.z - c.z); if (d < bd) bd = d, bs = s, bq = q; } if (bq) bs += clamp((c.x - bq.x) * Math.cos(bq.h) + (c.z - bq.z) * Math.sin(bq.h), -1, 1); c.offTrack = bd; if (bd < 22) c.prog = bs; if (P.len - c.prog < 3) c.prog = P.len; }
// The best line through a route: as straight as the road allows, so wide before a corner, close to the inside and wide again. mix: how much of it to use
function racingLine(pts, mix = 1, solid) { // solid: keep clear of barriers, lamps and walls
  const n = pts.length, X = new Float64Array(n), Z = new Float64Array(n), O = new Float64Array(n), W1 = pts.map(p => Math.max(1, halfRoad(p.x, p.z) - 2.2)), nx = pts.map(p => -Math.sin(p.h)), nz = pts.map(p => Math.cos(p.h)); pts.forEach((p, i) => { X[i] = p.x; Z[i] = p.z; });
  const free = side => { const F = pts.map((p, i) => { let o = W1[i]; if (solid) for (; o > .5; o -= .6) { const x = p.x + nx[i] * (o + .7) * side, z = p.z + nz[i] * (o + .7) * side, c = { x, z, h: p.h, y: 0, vx: 0, vz: 0, s: {} }; collide(c); if (Math.abs(c.x - x) + Math.abs(c.z - z) < .01) break; } return o; }); return F.map((w, i) => Math.min(...F.slice(Math.max(0, i - 2), i + 3))); }, R1 = free(1), L1 = free(-1), D = (A, j) => A[j - 1] - 2 * A[j] + A[j + 1];
  for (let r = 0; r < 500; r++) for (let i = 2; i < n - 2; i++) { const g = nx[i] * (D(X, i - 1) - 2 * D(X, i) + D(X, i + 1)) + nz[i] * (D(Z, i - 1) - 2 * D(Z, i) + D(Z, i + 1)), o = clamp(O[i] - g * .27, -L1[i], R1[i]); X[i] += nx[i] * (o - O[i]); Z[i] += nz[i] * (o - O[i]); O[i] = o; }
  const L = pts.map((p, i) => ({ x: p.x + nx[i] * O[i] * mix, z: p.z + nz[i] * O[i] * mix, l: L1[i], r: R1[i] })); L.forEach((q, i) => { const a = L[Math.max(0, i - 2)], b = L[Math.min(n - 1, i + 2)], d = Math.hypot(b.x - a.x, b.z - a.z) || 1, h1 = Math.atan2(q.z - a.z, q.x - a.x), h2 = Math.atan2(b.z - q.z, b.x - q.x); q.h = Math.atan2(b.z - a.z, b.x - a.x); q.k = i > 1 && i < n - 2 ? Math.abs(wrap(h2 - h1)) / (d / 2) : 0; }); return L;
}
// How fast a car can be at each point of a line, with braking in time for what comes
function lineSpeed(L, step, s, corner) {
  const g = WX.grip(), v = new Float32Array(L.length), dec = 1.63 * braking(s) * wetBrake(); for (let i = L.length - 1; i >= 0; i--) { const k = Math.max(L[i].k, 1e-4); let u = Math.min(90, Math.sqrt(corner * g * s.grip / 8.9 / k)); for (let r = 0; r < 4; r++) u = Math.min(u, .92 * s.turn / (1 + (u / 46) ** 2) / k); v[i] = i < L.length - 1 ? Math.min(u, Math.sqrt(v[i + 1] ** 2 + dec * step)) : u; } return v;
}
// Seconds a good driver needs from one place to another
function driveTime(a, b, s) {
  const G2 = W.gps(a.x, a.z, b.x, b.z), P = []; for (let i = 1; i < G2.length; i++) { const p = G2[i - 1], q = G2[i], d = Math.hypot(q.x - p.x, q.z - p.z), m = Math.max(1, Math.round(d / 4)); for (let j = 0; j < m; j++) P.push({ x: p.x + (q.x - p.x) * j / m, z: p.z + (q.z - p.z) * j / m }); } if (P.length < 8) return 5;
  P.forEach((p, i) => { const u = P[Math.max(0, i - 2)], v = P[Math.min(P.length - 1, i + 2)]; p.h = Math.atan2(v.z - u.z, v.x - u.x); }); const L = racingLine(P), V = lineSpeed(L, 4, s, 40); let v = 0, t = 0; for (let i = 1; i < L.length; i++) { const d = Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z), acc = pull(s, v) * Math.max(0, 1 - (v / s.top) ** 2); v = Math.min(V[i], Math.sqrt(v * v + 2 * acc * d)); t += d / Math.max(2, v); } return t;
}
const jobTime = (a, b, car, d, easy) => { const L = level(); return L.slack ? driveTime(a, b, CARS.list[car]) * L.slack + L.spare : easy; };
// The road after the finish line: a race that ends where it starts goes on along its route, another one takes the road that goes straight on
function afterFinish(P) {
  const E = P.pts[P.pts.length - 1], loop = Math.hypot(P.start.x - E.x, P.start.z - E.z) < 20, n = MAP.nodeAt(E.x, E.z), arm = loop ? null : n.arms.map(h => { const p = MAP.at(h.e, h.f ? 12 : h.e.len - 12); return { h, d: Math.abs(wrap(Math.atan2(p.z - n.z, p.x - n.x) - E.h)) }; }).sort((a, b) => a.d - b.d)[0].h, out = [];
  for (let s = 0; s <= 120; s += 3) { const t = P.len + s, o = t - P.all; let q; if (o <= 0) q = W.pathAt(P, t); else if (loop) q = W.pathAt(P, o); else { const l = Math.min(o, arm.e.len), p = MAP.at(arm.e, arm.f ? l : arm.e.len - l, (arm.f ? 1 : -1) * MAP.side(arm.e)); q = { x: p.x, z: p.z, h: arm.f ? p.h : p.h + Math.PI }; } out.push({ x: q.x, z: q.z, h: q.h, w: halfRoad(q.x, q.z) }); } return out;
}
const outAt = (P, s) => P.out[Math.max(0, Math.min(P.out.length - 1, Math.round(s / 3)))];
// A rival that has finished drives to its own place and waits there: the first one furthest away, two next to each other, and you have the road behind them
const ROWS = [80, 71, 62];
function parkRival(a, R, dt) {
  const P = R.P, v = speed(a), left = ROWS[a.slot >> 1] - (a.past = (a.past || 0) + v * dt); if (a.still || left < .5 || (left < 3 && v < 1)) { a.still = 1; a.vx *= Math.exp(-9 * dt); a.vz *= Math.exp(-9 * dt); a.w = 0; a.x += a.vx * dt; a.z += a.vz * dt; return; }
  const q = outAt(P, a.past + 5 + v * .3), d = R.over && a.past < (R.past || 0) + 6, off = (d ? -(R.side || 1) : a.slot % 2 ? -1 : 1) * Math.min(d ? 4 : 3.2, q.w - 2.2), /* past you on the other side of the road */ tx = q.x - Math.sin(q.h) * off, tz = q.z + Math.cos(q.h) * off, want = Math.min(26, Math.sqrt(2 * 13 * left)), e = wrap(Math.atan2(tz - a.z, tx - a.x) - a.h);
  a.boost = a.push = 1; a.brk = 1.3; stepCar(a, { steer: clamp(e * 2.6, -1, 1), gas: v < want - 1.5 ? .7 : 0, brake: v > want ? 1 : 0, hand: 0 }, dt); collide(a);
}
// Where a car is across the road: metres to the right of the middle of the route
const across = (c, P) => { const m = P.pts[clamp(Math.round(c.prog / P.step), 0, P.pts.length - 1)]; return -Math.sin(m.h) * (c.x - m.x) + Math.cos(m.h) * (c.z - m.z); };
// How fast you take the corners, compared with a careful driver in the same car. The rivals learn it while you race, and the game remembers it for each race, so that they are as good as you in the city and on the track
function learn(R, dt) {
  const p = G.p, i = Math.round(p.prog / R.P.step), u = R.P.ref[i], v = speed(p); if (!u || u > p.s.top * .8 || v < 8 || p.offTrack > 9 || R.over) return;
  R.pace = clamp(R.pace + clamp(v / u - R.pace, -.1, .1) * dt * 1.5, .8, 1.7); // a crash counts only a little
}
// A rival. Each one wants its own place in the field around you, and that place moves back and forth, so they attack, fall back and attack again. It passes slower cars on the side with room
function drive(a, R, dt) {
  if (a.fin) return parkRival(a, R, dt);
  const v = speed(a), P = R.P, T = P.line, n = T.length - 1, at = s => Math.min(n, Math.max(0, Math.round(s / P.step))), L = 5 + v * .3, i = at(a.prog + L), q = T[i], m = P.pts[i], o0 = -Math.sin(m.h) * (q.x - m.x) + Math.cos(m.h) * (q.z - m.z), q2 = T[at(a.prog + L + 14)], lo = -Math.min(q.l, q2.l), hi = Math.min(q.r, q2.r), me = across(a, P), cars = [G.p, ...R.opp];
  const E = R.L, aim = E.lead + (E.end - (R.D.ease || 0) - E.lead) * Math.min(1, G.p.prog / P.len) - a.nr * E.gap + 9 * Math.sin(R.t * .2 + a.beat), need = G.p.prog + aim - a.prog, m0 = 1 + clamp(need * .004, -E.down, E.up); let push = m0, off = clamp(o0 + a.lane, lo, hi), vmax = P.ref[at(a.prog + v * .06)] * R.pace;
  const free = (o, c) => o >= lo && o <= hi && !cars.some(k => k !== a && k !== c && k.prog - a.prog > -5 && k.prog - a.prog < 11 && Math.abs(across(k, P) - o) < 2.4);
  if (a.pass) { const c = a.pass.c, g = c.prog - a.prog; a.pass.t -= dt; if (g < -6.5 || g > 32 || a.pass.t < 0 || c.fin || c === G.p && need < -6) a.pass = null; /* it is your turn to be in front */ }
  if (!a.pass) { let c = null, near = 1e9; for (const k of cars) { const g = k.prog - a.prog; if (k !== a && !k.fin && g > 1 && g < near && g < 9 + v * .18 + Math.max(0, v - speed(k)) * 1.3 && Math.abs(across(k, P) - off) < 2.7) c = k, near = g; }
    if (c) { const o = across(c, P), S = [o - 3, o + 3].filter(x => free(x, c)).sort((x, y) => Math.abs(x - off) + Math.abs(x - me) * .5 - Math.abs(y - off) - Math.abs(y - me) * .5); if (S.length && need > (c === G.p ? -2 : -12)) a.pass = { c, s: Math.sign(S[0] - o), t: 5 }; else if (near < 5 + v * .12) vmax = Math.min(vmax, speed(c) + (near - 5) * .8); } } // no room: it waits behind instead of pushing
  if (a.pass) { const c = a.pass.c, o = across(c, P), x = o + 3 * a.pass.s; if (x < lo - .5 || x > hi + .5) a.pass = null; else { off = clamp(x, lo, hi); push = Math.max(push, 1) + .03; if (c.prog - a.prog > 4 && Math.abs(me - o) < 2.2 && c.prog - a.prog < 4.5 + Math.max(0, v - speed(c)) * .5) vmax = Math.min(vmax, speed(c) + 1); } }
  for (const c of cars) { const g = c.prog - a.prog; if (c === a || Math.abs(g) > 5.5) continue; const o = across(c, P); if (Math.abs(off - o) < 2.9) off = clamp(o + (me >= o ? 2.9 : -2.9), lo, hi); } // next to another car it keeps its distance
  const tx = m.x - Math.sin(m.h) * off, tz = m.z + Math.cos(m.h) * off, e = wrap(Math.atan2(tz - a.z, tx - a.x) - a.h); a.s.turn = a.turn * Math.max(1, R.pace * 1.08); /* who goes faster through a corner must be able to turn there */ a.brk = Math.max(1, R.pace); a.boost = push; a.push = 1 + (push - 1) * 1.6; vmax *= push;
  const steer = 2 * v * Math.sin(e) / Math.max(4, Math.hypot(tx - a.x, tz - a.z)) * (1 + (v / 46) ** 2) / a.s.turn * 1.1, k = { steer: clamp(steer, -1, 1), gas: v < vmax ? 1 : 0, brake: v > vmax + .8 ? 1 : 0, hand: 0 }; stepCar(a, k, dt); collide(a); progress(a, P);
  a.stuck = v < 2 ? a.stuck + dt : 0; if (a.stuck > 2 || a.offTrack > 20) { const z = W.pathAt(P, a.prog + 2); a.x = z.x; a.z = z.z; a.h = z.h; a.vx = a.vz = 0; a.stuck = 0; a.pass = null; }
}
function resetToTrack() { const p = G.p, q = W.pathAt(G.race.P, p.prog); p.x = q.x; p.z = q.z; p.h = q.h; p.vx = p.vz = p.vy = p.y = 0; snapCam(); }
// Black marks behind the wheels while the car slides, and smoke. A mark is laid every couple of metres, and it fades away after a while
const MARK = { stay: 30, fade: 30, age: 0, seen: 0 }; // seconds that a mark stays dark, and that it takes to disappear. In rain the time goes up to twice as fast
function fadeMarks(dt) {
  MARK.age += dt * (1 + (WX.st.rain || 0)); const S = G.skids; let n = 0; while (n < S.length && MARK.age - S[n].t > MARK.stay + MARK.fade) n++; if (n) { S.splice(0, n); skidDirty = true; }
  if (S.length && MARK.age - S[0].t > MARK.stay && MARK.age - MARK.seen > .25) { MARK.seen = MARK.age; skidDirty = true; }
}
// Is the car on grass, sand or a field? n is the nearest street
const softGround = (p, n) => { const z = MAP.zoneAt(p.x, p.z); return z === 'city' || z === 'port' || MAP.lakePath(p.x, p.z) < 2.6 || MAP.onTrack(p.x, p.z) || MAP.tarmac(p.x, p.z, 1) || z === 'air' && n.d < 34 && Math.abs(MAP.AIR.L(p.x, p.z)[1] + 78.5) < 10 && MAP.AIR.L(p.x, p.z)[0] > -92 && MAP.AIR.L(p.x, p.z)[0] < 20 || MAP.onPier(p.x, p.z) || W.toPier(p.x, p.z, 0) ? 0 : z === 'lux' && (MAP.inland(p.x, p.z) || n.d < n.e.w + 11.5) ? 0 : n.d > n.e.w + 2 ? 1 : 0; };
// Soft tracks where the tyres press the ground down: they follow the color of the ground, get wider in a slide, and fade away
const TRACKS = { stay: 10, fade: 10, max: 420, L: [] }, SOIL = { grass: 0x16240a, field: 0x2a1a0c, sand: 0x4a381e };
const soilAt = (x, z) => { const k = MAP.zoneAt(x, z); return k === 'lux' || MAP.shore(x, z) < 11 || MAP.lakeD(x, z) < 6 ? 'sand' : k === 'farm' ? 'field' : 'grass'; };
function softTracks(p) {
  const L = TRACKS.L; let n = 0; while (n < L.length && MARK.age - L[n].t > TRACKS.stay + TRACKS.fade) n++; if (n) { L.splice(0, n); skidDirty = true; } if (L.length && MARK.age - L[0].t > TRACKS.stay && MARK.age - MARK.seen > .25) { MARK.seen = MARK.age; skidDirty = true; }
  if (p.y > .1 || !softGround(p, W.nearestEdge(p.x, p.z))) { p.tr = null; return; } const F = [Math.cos(p.h), Math.sin(p.h)], at = [-.8, .8].map(v => [p.x - F[0] * 1.35 - F[1] * v, p.z - F[1] * 1.35 + F[0] * v]), M = p.tr; if (!M) { p.tr = at; return; }
  const d = Math.hypot(at[0][0] - M[0][0], at[0][1] - M[0][1]); if (d > 7) { p.tr = at; return; } if (d < 1.1) return; const c = soilAt(p.x, p.z), sl = clamp((p.slip - 2) / 7, 0, 1); at.forEach((q, i) => { const o = M[i], l = Math.hypot(q[0] - o[0], q[1] - o[1]); L.push({ x: (q[0] + o[0]) / 2, z: (q[1] + o[1]) / 2, h: Math.atan2(q[1] - o[1], q[0] - o[0]), l: l / 2 + .02, c, sl, k: skN++, t: MARK.age }); }); p.tr = at; if (L.length > TRACKS.max) L.splice(0, L.length - TRACKS.max); skidDirty = true;
}
function drawTracks(a) { const n = TRACKS.L.length, dark = G.style && G.style.emis > .35; TRACKS.L.forEach((s, i) => { const f = Math.min(1, (i + 20) / 100 + (n < TRACKS.max - 80 ? 1 : 0)) * clamp(1 - (MARK.age - s.t - TRACKS.stay) / TRACKS.fade, 0, 1), y = .05 + (s.k % 9) * .001, c = dark ? 0x050604 : SOIL[s.c]; flatQ(a, s.x, y, s.z, s.h, s.l, .34 + s.sl * .2, c, 10, (.2 + s.sl * .12) * f, 0); flatQ(a, s.x, y + .01, s.z, s.h, s.l, .19 + s.sl * .14, c, 10, (.26 + s.sl * .15) * f, 0); }); }
function tyreMarks(p) {
  if (p.slip < 3 || p.y > .1) { p.marks = null; return; } const soft = !!p.tr, F = [Math.cos(p.h), Math.sin(p.h)], al = Math.min(.85, .35 + (p.slip - 3) * .1), at = [[-1.35, -.8], [-1.35, .8], ...(p.slip > 9 ? [[1.3, -.8], [1.3, .8]] : [])].map(([u, v]) => [p.x + F[0] * u - F[1] * v, p.z + F[1] * u + F[0] * v]), M = p.marks;
  if (soft) p.marks = null; /* no rubber on grass and sand: softTracks() */ else if (!M || M.length !== at.length) { p.marks = at; } else { const d = Math.hypot(at[0][0] - M[0][0], at[0][1] - M[0][1]); if (d > 7) p.marks = at; else if (d > 1.7) { at.forEach((q, i) => { const o = M[i], l = Math.hypot(q[0] - o[0], q[1] - o[1]); G.skids.push({ x: (q[0] + o[0]) / 2, z: (q[1] + o[1]) / 2, h: Math.atan2(q[1] - o[1], q[0] - o[0]), l: l / 2 + .01, a: i > 1 ? al * .5 : al, k: skN++, t: MARK.age }); }); p.marks = at; if (G.skids.length > 520) G.skids.splice(0, G.skids.length - 520); skidDirty = true; } }
  if (Math.random() < .55) { const o = Math.random() < .5 ? -.8 : .8; puff(p.x - F[0] * 1.6 - F[1] * o, .3, p.z - F[1] * 1.6 + F[0] * o, soft ? { grass: 0x8a8460, field: 0xa8865c, sand: 0xd8c496 }[soilAt(p.x, p.z)] : 0xe4e1e8, 1.9, 1); }
}
function stepRace(dt) {
  const R = G.race, p = G.p;
  const before = Math.ceil(-R.t); R.t += dt; if (R.t < 0) { const n = Math.ceil(-R.t); if (n < R.last && n <= 3) { R.last = n; UI.count(n); SND.fx('count'); } return; }
  if (!R.go) { R.go = 1; UI.count('Go'); SND.fx('go'); }
  progress(p, R.P); learn(R, dt); R.opp.forEach(a => drive(a, R, dt)); R.opp.forEach((a, i) => { carCar(p, a); for (let k = i + 1; k < R.opp.length; k++) carCar(a, R.opp[k]); });
  if (!R.over) { const n = R.D.laps || 1, l = R.P.track ? R.P.lap : R.P.all / n, k = n - Math.ceil((R.P.len - p.prog) / l - 1e-6); if (k > (R.lapN || 0)) { const t = R.t - (R.lapT || 0); R.lapN = k; R.lapT = R.t; R.lapLast = t; if (n === 1 || k > 1 || R.P.track) R.lapBest = Math.min(R.lapBest || 1e9, t); /* in a street race with laps the first one is shorter, so it does not count */ R.lapShow = R.t + 3.5; } }
  if (!R.over) R.pos = 1 + R.opp.filter(a => a.prog > p.prog || (a.fin && !p.fin)).length;
  R.opp.forEach(a => { if (a.prog >= R.P.len && !a.fin) { a.fin = 1; a.slot = R.home = R.home == null ? 0 : R.home + 1; } });
  if (!R.over && p.prog >= R.P.len) { R.over = 1; (G.S.pace = G.S.pace || {})[R.id] = G.S.pace.all = Math.round(R.pace * 100) / 100; G.bars = []; /* the roads open again */ const win = R.pos === 1; G.snap = url => { G.pic = url; }; SND.fx(win || !R.bet && R.pos < 4 ? 'win' : 'lose'); UI.burst(win ? 'Winner' : ['', '', '2nd', '3rd', '4th', '5th', '6th'][R.pos]); setTimeout(() => { if (G.race === R) endRace(win); }, 1500); }
}
// After the finish the car brakes by itself. Where the race ends at its own start, it follows the road round the corner
function rollOut(R, p, dt) {
  const P = R.P; p.brk = 1.3; R.past = (R.past || 0) + speed(p) * dt; if (R.past > 38) { const k = Math.exp(-3 * dt); p.vx *= k; p.vz *= k; } /* stop before the others */ const q = outAt(P, R.past + 8), nx = -Math.sin(q.h), nz = Math.cos(q.h); if (!R.side) { const o = outAt(P, 0); R.side = -Math.sin(o.h) * (p.x - o.x) + Math.cos(o.h) * (p.z - o.z) < 0 ? -1 : 1; R.cond = p.cond; } p.cond = R.cond; // you keep to your side, and nothing can happen to the car any more
  const o = R.side * Math.min(3.2, q.w - 2.4); return clamp(wrap(Math.atan2(q.z + nz * o - p.z, q.x + nx * o - p.x) - p.h) * 3, -1, 1);
}
function endRace(win) {
  const R = G.race, S = G.S, p = G.p, id = R.id; UI.count(''); if (p.own) p.own.cond = p.cond; G.bars = []; G.race = null; p.roll = 0; const lap = []; if (R.lapBest && R.over) { const B = S.laps = S.laps || {}, rec = !B[id] || R.lapBest < B[id]; if (rec) B[id] = +R.lapBest.toFixed(2); lap.push([lapName(id), fmt(R.lapBest) + (rec ? ', new record' : '')]); }
  G.mode = 'drive'; const q = W.pathAt(R.P, R.P.len - 6); const back = () => { if (dist(p, q) > 90) { p.x = q.x; p.z = q.z; p.h = q.h; } p.vx = p.vz = 0; p.y = 0; snapCam(); };
  if (R.bet) { // the winner takes it all; leaving before the start costs nothing
    const { stake, pot } = R.bet; if (!R.go) S.money += stake; else say(win ? 'What a race! ' + money(pot) + ' is yours.' : "You win some, you lose some. I'll find you another race.", 0, 'kit');
    if (win) S.money += pot; const F = win ? gainRows(1000) : R.go && (!R.over || R.pos > R.opp.length) ? gainRows(-100) : { rows: [] }; if (win) post('Won a high stakes race', F.got, G.pic); G.pic = ''; G.save(); back();
    return UI.result({ car: myCar(), title: win ? 'You won' : 'Not this time', rows: [...(win ? [['Prize', money(pot)], ['Time', fmt(R.t)], ...lap] : [['Position', R.pos + ' of ' + (R.opp.length + 1)], ['Stake', R.go ? '-' + money(stake) : 'Paid back']]), ...F.rows], lost: !win });
  }
  if (win) {
    const pay = racePrize(id, 1, R.L), first = !S.done[id]; S.money += pay; S.done[id] = (S.done[id] || 0) + 1; const F = gainRows(LIKED[id] * (first ? 1 : .5)); post('Won ' + R.D.name, F.got, G.pic); G.pic = ''; G.save();
    back(); UI.result({ car: myCar(), title: 'You won', rows: [['Prize', money(pay)], ['Time', fmt(R.t)], ...lap, ...F.rows] });
  } else { const pay = R.over ? racePrize(id, R.pos, R.L) : 0; S.money += pay; let l = pay ? [['Prize', money(pay)], ['Time', fmt(R.t)], ...lap] : [['Position', R.pos + ' of ' + (R.opp.length + 1)], ...lap]; if (R.go && (!R.over || R.pos > R.opp.length)) l.push(...gainRows(-100).rows); /* only the last place costs followers, and so does leaving */ G.pic = ''; G.save(); back(); UI.result({ car: myCar(), title: pay ? ['', '', 'Second place', 'Third place'][R.pos] : 'Not this time', rows: l, lost: !pay }); }
}
const fmt = t => Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60).toFixed(1);
// Social, the app where people follow you. Good driving gives followers, the last place or a lost job costs some, and more followers give better pay.
// S.fans: how many, S.posts: the newest first, S.best: your top speed. The photos are taken from the game and kept beside the save
const FANS = [[0, 0], [4000, .1], [15000, .2], [50000, .35], [150000, .5]], LIKED = { r7: 400, r2: 400, r8: 500, r9: 500, r10: 600, r11: 500, r12: 500, r13: 500, r5: 700, r6: 700 }, pics = new Map();
const fanStep = () => { let i = 0; while (FANS[i + 1] && G.S.fans >= FANS[i + 1][0]) i++; return i; }, boost = () => 1 + FANS[fanStep()][1], signed = n => (n < 0 ? '' : '+') + n.toLocaleString('en-US');
function gain(n) { const S = G.S; n = Math.max(-S.fans, Math.round(n * (1 + Math.min(2, S.fans / 10000)) / 10) * 10); S.fans += n; return n; } // a loss is a minus, and nobody goes below zero
function gainRows(n) { const got = gain(n); return { got, rows: got ? [['Followers', signed(got)]] : [] }; }
const picKey = id => FILES.pic(G.file, id), picOf = q => { if (q.img) return q.img; if (!pics.has(q.id)) { let v = ''; try { v = localStorage.getItem(picKey(q.id)) || ''; } catch (e) {} pics.set(q.id, v); } return pics.get(q.id); };
function keepPic(id, url) { pics.set(id, url); FILES.put(picKey(id), url); }
function post(t, n, pic) { // pic: a file, a photo that is already taken, or nothing: then it is taken now
  const S = G.S, q = { id: S.postN = (S.postN || 0) + 1, t, n, likes: Math.round(n * (5 + Math.random() * 3)) }; if (pic && pic.startsWith('img/')) q.img = pic; else if (pic) keepPic(q.id, pic); else { pics.set(q.id, ''); G.snap = url => keepPic(q.id, url); }
  S.posts.unshift(q); for (const o of S.posts.splice(12)) { pics.delete(o.id); try { localStorage.removeItem(picKey(o.id)); } catch (e) {} }
}
function takePhoto() { // right after a frame is drawn: the part of the picture around the car
  const f = G.snap, c = $('view'), h = c.height * .74, w = Math.min(c.width, h * 1.4), o = document.createElement('canvas'); G.snap = null; o.width = 560; o.height = 400;
  try { o.getContext('2d').drawImage(c, (c.width - w) / 2, c.height * (G.show ? .1 : .22), w, h, 0, 0, 560, 400); f(o.toDataURL('image/jpeg', .8)); } catch (e) {}
}
function topSpeed(p) { // a new top speed is posted when you slow down again
  const S = G.S, v = kmh(speed(p)); if (!p.own || G.mission) { G.rec = 0; return; } if (v > (S.best || 150) + 10) G.rec = Math.max(G.rec || 0, v); if (!G.rec || v > G.rec * .97) return;
  const k = Math.round(G.rec); G.rec = 0; S.best = k; const n = gain(60); post(k + ' km/h on ' + street, n); UI.toast(k + ' km/h', signed(n) + ' followers'); G.save();
}
// Jobs --------------------------------------------------------------------------
function spot(minD, maxD, from) { for (let k = 0; k < 400; k++) { const e = W.edges[Math.floor(Math.random() * W.edges.length)]; if (e.kind === 'hwy' || e.s1 - e.s0 < 30 || e.works !== undefined) continue; const s = e.s0 + 10 + Math.random() * (e.s1 - e.s0 - 20), sd = Math.random() < .5 ? 1 : -1, p = MAP.at(e, s, sd * e.lanes[0]), t = { x: p.x, z: p.z, name: e.name }, d = dist(t, from); if (Math.abs(MAP.riverDist(p.x, p.z)) > 34 && d > minD && d < maxD) return t; } return { ...W.loc.home, name: 'Linden Way' }; }
const roadLen = t => MAP.length(W.gps(W.loc.garage.x, W.loc.garage.z, t.x, t.z));
const any = a => a[Math.floor(Math.random() * a.length)], cname = k => CARS.list[k].name;
// Every car turns up in one kind of job: cheaper ones to pick up, nicer ones to deliver, rare ones to find. Never the same one twice in a row
const JOBCARS = { pickup: 'pico kite sora dt gekko berg block tarn warden', delivery: 'strom hayate tengu tsubame summit highland regent grand kurve', locate: 'ronin oni lince monarch orso saetta falke celeste' }, lastJob = {};
const jobPick = t => { const k = any(JOBCARS[t].split(' ').filter(k => k !== lastJob[t])); CARS.fetch(k); return lastJob[t] = k; };
// What a job needs: Henry writes about it first, and it starts when you say yes
const OFFER = {
  delivery() { const t = spot(260, 1350, W.loc.garage), d = roadLen(t); return { type: 'delivery', car: jobPick('delivery'), paint: Math.floor(Math.random() * 8), t, d, base: 450 + d * .5 }; },
  pickup() { const t = spot(260, 1200, W.loc.garage), d = roadLen(t); return { type: 'pickup', car: jobPick('pickup'), paint: Math.floor(Math.random() * 8), t, d, base: 550 + d * .5 }; },
  locate() { const t = any(W.alleys.filter(a => dist(a, W.loc.garage) > 130 && dist(a, W.loc.garage) < 1300 && dist(a, G.lastFind || { x: -999, z: 0 }) > 60)); G.lastFind = t; return { type: 'locate', car: jobPick('locate'), paint: 4 + Math.floor(Math.random() * 3), t: { x: t.x, z: t.z, h: t.h, name: W.nearestEdge(t.x, t.z).e.name }, base: 1100 }; },
};
const JOBS = {
  fetch(o) { G.mission = { type: 'delivery', fetch: o, title: 'Get the ' + cname(o.car), sub: "It's at City Motors", target: { ...W.loc.garage } }; UI.toast(G.mission.title, G.mission.sub); }, // first to the garage in your own car
  delivery(o = OFFER.delivery()) { const { t, d, car } = o; park(); G.p = mkCar(car, o.paint, W.loc.garage.x, W.loc.garage.z, W.loc.garage.h); snapCam(); G.mission = { type: 'delivery', car, paint: o.paint, title: 'Deliver the ' + cname(car), sub: 'Bring it to ' + t.name, target: t, time: 0, t0: 0, base: o.base }; G.mission.time = G.mission.t0 = jobTime(W.loc.garage, t, car, d, d / 14 + 25); UI.toast(G.mission.title, G.mission.sub); },
  pickup(o = OFFER.pickup()) { const { t, d, car, paint } = o; G.mission = { type: 'pickup', phase: 0, car, paint, title: 'Pick up a ' + cname(car), sub: "It's parked on " + t.name, target: t, d, base: o.base }; G.wrecks = [ghost(car, paint, t.x, t.z, 0)]; UI.toast(G.mission.title, G.mission.sub); },
  locate(o = OFFER.locate()) { const { t, car } = o, an = Math.random() * 6.28, r = 75 * Math.random(); G.mission = { type: 'locate', car, paint: o.paint, title: 'Find the ' + cname(car), sub: 'Last seen near ' + t.name, target: null, hide: t, zone: { x: t.x + Math.cos(an) * r, z: t.z + Math.sin(an) * r, r: 125 }, base: o.base, beep: 0 }; G.wrecks = [ghost(car, o.paint, t.x, t.z, t.h)]; UI.toast(G.mission.title, G.mission.sub); G.waypoint = null; },
};
// Henry at City Motors writes now and then while you drive around without a job. Unanswered jobs go away after a while.
const HENRY = {
  delivery: [(c, s) => `A customer wants the ${c} back today. It's here at City Motors. No scratches, please.`, (c, s) => `The ${c} is ready. Can you drive it over to ${s}? The owner is waiting.`, (c, s) => `I have a ${c} here that needs to go to ${s}. Take good care of it.`],
  pickup: [(c, s) => `There's a ${c} parked on ${s}. Can you bring it here to me?`, (c, s) => `I just bought a ${c}. It's on ${s}. Drive it to City Motors for me.`],
  locate: [(c, s) => `Someone lost a ${c} near ${s}. Find it and bring it to me.`, (c, s) => `A ${c} is missing. It was last seen near ${s}. It's locked, so I'll send you the code.`],
};
function say(text, more, to = 'chat') { const C = G.S[to] || (G.S[to] = []); /* chat: Henry, kit: Kit, zoey: Zoey */ C.push({ text, t: DAY.text(G.S.time), ...more }); if (C.length > 24) C.shift(); }
function makeJob(type, not) { // a job, and how Henry writes about it
  const k = type || any(['delivery', 'pickup', 'locate'].filter(k => k !== not)), o = OFFER[k](), c = cname(o.car), km = (o.d / 1000).toFixed(1) + ' km';
  return { o, text: any(HENRY[k])(c, o.t.name), more: { open: true, pay: Math.round(o.base * boost() / 10) * 10, job: k === 'delivery' ? 'Delivery to ' + o.t.name : k === 'pickup' ? 'Pickup on ' + o.t.name : 'Find a ' + c, info: k === 'delivery' ? km + ', full pay without damage' : k === 'pickup' ? km + ' back to City Motors' : 'Somewhere near ' + o.t.name } };
}
const SLOT = { henry: ['offer', 'chat'], kit: ['bet', 'kit'], zoey: ['tip', 'zoey'] }, NAMES = { henry: 'Henry', kit: 'Kit', zoey: 'Zoey' }; // where the open offer and the chat of each of them are kept
function gotMessage(who, { o, text, more }) { // the message arrives, and you can answer it for a while
  const S = G.S; S[SLOT[who][0]] = { ...o, left: 240, seen: false }; if (who === 'kit') S.lastBet = o.id; else if (who === 'zoey') { S.lastTip = o.k; if (o.t) S.lastSpot = o.t.name; } else S.lastOffer = o.type; say(text, more, SLOT[who][1]); G.pill = 8; G.from = who; G.save();
}
function offerJob(type) { gotMessage('henry', makeJob(type, G.S.lastOffer)); SND.fx('beep'); }
function closeOffer(st) { const c = (G.S.chat || []).find(c => c.open); if (c) { c.open = false; c.st = st; } G.S.offer = null; G.henry = 50 + Math.random() * 100; G.save(); }
function answer(yes) { const o = G.S.offer; if (!o || G.mission) return; say(yes ? 'On my way' : 'Not now', { me: 1 }); closeOffer(yes ? 'Accepted' : ''); if (yes) JOBS[o.type === 'delivery' ? 'fetch' : o.type](o); }
function stepHenry(dt) { const S = G.S; if (G.mission) return; if (S.offer) { G.pill -= dt; if ((S.offer.left -= dt) < 0) closeOffer('Too late'); } else if ((G.henry -= dt) < 0) offerJob(); }
// Kit writes about high stakes races when you have some money: you pay a stake, and the winner gets three times as much
const KIT = [(n, a, b) => `High stakes race on ${n}. Bring ${a}. The winner gets ${b}.`, (n, a, b) => `There's one spot left on ${n}. It costs ${a}, and first place pays ${b}.`, (n, a, b) => `Five fast drivers want to race for money on ${n}. ${a} in, ${b} if you win. Are you in?`], STAKES = [1500, 2000, 3000, 4000, 5000, 7500, 10000];
const BETMIN = STAKES[0] / .4;
function makeBet(id, not) {
  const k = id || any(Object.keys(RACES).filter(k => k !== not)), can = STAKES.filter(v => v <= G.S.money * .4).slice(-2), stake = any(can.length ? can : [STAKES[0]]), pot = stake * 3;
  return { o: { id: k, stake, pot }, text: any(KIT)(RACES[k].name, money(stake), money(pot)), more: { open: true, pay: pot, job: RACES[k].name, info: 'Stake ' + money(stake) + ', 5 rivals' } };
}
function offerBet(id) { gotMessage('kit', makeBet(id, G.S.lastBet)); SND.fx('beep'); }
function closeBet(st) { const c = (G.S.kit || []).find(c => c.open); if (c) { c.open = false; c.st = st; } G.S.bet = null; G.kitT = 240 + Math.random() * 240; G.save(); }
function answerBet(yes) { const o = G.S.bet; if (!o || G.mission || yes && G.S.money < o.stake) return; say(yes ? "I'm in" : 'Not now', { me: 1 }, 'kit'); closeBet(yes ? 'Accepted' : ''); if (yes) { const { id, stake, pot } = o; G.waypoint = null; G.mission = { type: 'bet', id, stake, pot, title: 'High stakes race', sub: RACES[id].name, target: { ...racePoint(id), name: RACES[id].name } }; UI.toast(G.mission.title, G.mission.sub); } }
function dropBet() { G.mission = null; say("OK, I'll give your spot to someone else.", 0, 'kit'); G.save(); }
function stepKit(dt) { const S = G.S; if (G.mission) return; if (S.bet) { if (!S.offer) G.pill -= dt; if ((S.bet.left -= dt) < 0) closeBet('Too late'); } else if ((G.kitT -= dt) < 0 && !S.offer && S.money >= BETMIN) offerBet(); }
const ghost = (k, paint, x, z, h) => ({ ...mkCar(k, paint, x, z, h), hx: 2.4, hz: 1.2, cs: Math.cos(h), sn: Math.sin(h), H: 1.4, wreck: 1 });
// Gas. A tank lasts about ten minutes with your foot down, less in a fast car. Only your own cars use it, and not in a race.
// Without gas the car still rolls slowly, so that you can always get to a station
const tank = o => o.gas == null ? 1 : o.gas, thirst = o => (CARS.list[o.k].top / 51) ** 1.5, empty = () => !!(G.p && G.p.own && !G.race && tank(G.p.own) <= 0);
const gasPrice = o => Math.ceil((1 - tank(o)) * 50 * thirst(o));
function useGas(dt) {
  const o = G.p.own, was = o && tank(o); if (!o || G.fill) return; o.gas = Math.max(0, was - dt / 600 * thirst(o) * (G.inp.gas ? 1 : speed(G.p) > 1 ? .3 : 0));
  if (was > .2 && o.gas <= .2) UI.toast('Low on gas', 'Gas stations are on your map'); if (was > 0 && !o.gas) UI.toast('Out of gas', 'Drive slowly to a gas station');
}
const pump = () => { const q = G.p, Y = W.loc.gas.find(Y => dist(Y, q) < 16); if (!Y) return null; const dx = q.x - Y.x, dz = q.z - Y.z, u = dx * Math.cos(Y.a) + dz * Math.sin(Y.a), v = dz * Math.cos(Y.a) - dx * Math.sin(Y.a); return Math.abs(u) < 7 && v > -9 && v < 10 ? Y : null; };
function fillUp() { // you pay for what goes in, and get as much as you have money for
  const S = G.S, o = G.p.own, all = gasPrice(o), pay = Math.min(all, S.money); if (pay < 1 || G.fill) return; S.money -= pay; G.fill = { to: Math.min(1, tank(o) + (1 - tank(o)) * pay / all) }; SND.fx('tap');
}
function stepFill(dt) { const o = G.p.own; G.inp.gas = 0; G.p.vx *= .8; G.p.vz *= .8; G.p.w = 0; o.gas = Math.min(G.fill.to, tank(o) + dt * .55); if (o.gas >= G.fill.to) { G.fill = null; SND.fx('cash'); G.save(); } }
function park() { if (G.p.own) G.p.own.cond = G.p.cond; }
const jobCar = M => { const o = M.fetch || M; return { k: o.car, paint: o.paint }; }, myCar = () => { const { k, paint, rim, livery, lcol, spoiler, neon, kit } = G.S.cars[G.S.cur]; return { k, paint, neon: neon || 0, kit: kit || 0, rim: rim || 0, livery: livery || 0, lcol, spoiler: spoiler || 0 }; };
function finishJob(pay, rows, own, then, clean) { const S = G.S, car = jobCar(G.mission); pay = Math.round(pay * boost() / 10) * 10; const F = gainRows(clean ? 120 : 40); if (clean) post((G.mission.kind ? 'Found the ' : 'Delivered the ') + cname(G.mission.car), F.got, G.pic); G.pic = ''; S.money += pay; S.jobs++; { const k = G.mission.kind || G.mission.type; S.done[k] = (S.done[k] || 0) + 1; } G.mission = null; G.wrecks = []; if (own) { const o = own === true ? { x: G.p.x, z: G.p.z, h: G.p.h } : own; G.p = ownCar(o.x, o.z, o.h); snapCam(); } G.save(); say(any(['Nice work. ', 'Perfect. ', 'Thanks. ']) + money(pay) + ' is yours.'); G.save(); SND.fx('cash'); UI.result({ car, title: 'Job done', rows: [...rows, ['Paid', money(pay)], ...F.rows] }, then); }
function failJob(why) { const M = G.mission, F = gainRows(-100); G.mission = null; G.wrecks = []; if (!G.p.own) { G.p = ownCar(G.p.x, G.p.z, G.p.h); } G.waypoint = null; say(/wreck/.test(why) ? 'You wrecked it? Then there is no money.' : "Never mind, I'll find someone else."); SND.fx('lose'); UI.result({ car: jobCar(M), title: 'Job lost', rows: [['Reason', why], ...F.rows], lost: 1 }); }
// You get into the car you were sent for. Now it has to go to City Motors
function takeCar(M, x, z, h) {
  park(); M.phase = 1; M.target = { ...W.loc.garage }; M.time = M.t0 = jobTime({ x, z }, W.loc.garage, M.car, M.d, M.d / 13 + 26); M.title = 'Drive it to the garage'; M.sub = 'Keep it clean'; G.wrecks = []; G.p = mkCar(M.car, M.paint, x, z, h); snapCam(); G.route = G.lane = null; UI.toast(M.title, M.sub); SND.fx('gate');
}
function stepMission(dt) {
  const M = G.mission, p = G.p; if (!M || M.type === 'bet') return; // you start a high stakes race yourself, at the start line
  if (M.time !== undefined) { M.time -= dt; if (M.time < -25) return failJob('Too late'); }
  if (!p.own && p.cond < 25) return failJob('The car is wrecked');
  if (M.type === 'locate') { const d = dist(p, M.hide); M.sig = clamp(5 - Math.floor(d / 24), 0, 5); M.beep -= dt; if (M.sig > 0 && M.beep < 0) { SND.fx('beep'); M.beep = 1.5 - M.sig * .25; } return; }
  if (M.target && !M.pic && dist(p, M.target) < (bringing() ? 22 : 14)) { M.pic = 1; G.snap = url => { G.pic = url; }; }
  if (M.target && !bringing() && dist(p, M.target) < 9 && speed(p) < 3.5) {
    if (M.type === 'pickup' && !M.phase) { const n = W.nearestEdge(p.x, p.z); takeCar(M, p.x, p.z, Math.cos(n.h - p.h) > 0 ? n.h : n.h + Math.PI); return; }
    payJob(true);
  }
}
function payJob(own, then) {
  const M = G.mission, p = G.p, late = M.time < 0, c = p.cond / 100, pay = M.base * (.4 + .6 * c) * (late ? .6 : 1) + (late ? 0 : Math.min(200, M.time * 6)); finishJob(pay, [['Condition', Math.round(p.cond) + '%'], ['Delivery', late ? 'Late' : 'On time']], own, then, !late && p.cond >= 95);
}
// Homes: S.homes are the ones you own, in the order you bought them, S.at the one you were in last. Your cars fill the parking spaces of the newest home first
const owns = i => G.S.homes.includes(i), homeSite = () => W.loc.homes[G.S.at] || W.loc.yard, spaces = () => G.S.homes.reduce((n, i) => n + HOMES[i].cars.length, 0);
const parkedAt = new Map();
// What you get for a car: half of what the car, its engine, tyres and nitrous cost, less the repair it needs
// Nitrous, by level: how long a full bottle lasts in seconds, and what it does to top speed and acceleration. It fills itself again while you drive
const NOS = [null, { t: 2.5, top: 1.1, acc: 1.7 }, { t: 4, top: 1.13, acc: 1.9 }, { t: 6, top: 1.16, acc: 2.1 }], NOSFILL = 25;
function stepNos(p, dt, hold) {
  const N = p.own && NOS[p.own.nos || 0], was = p.nosOn; if (!N) { p.nosOn = false; return; } if (p.nos == null) p.nos = 1; if (!G.inp.nos) p.nosOut = false;
  p.nosOn = !!(G.inp.nos && !hold && !G.fill && !empty() && !p.nosOut && p.nos > 0 && G.p.y < .3); if (!p.nosOn) { p.nos = Math.min(1, p.nos + dt / NOSFILL); return; }
  G.inp.gas = 1; p.nos = Math.max(0, p.nos - dt / N.t); if (!p.nos) p.nosOut = true; if (!was) SND.fx('nos'); // an empty bottle stays off until you let go of the button
}
const worth = c => Math.max(100, Math.round((CARS.list[c.k].price / 2 + [0, 250, 750, 1500][c.eng || 0] + [0, 200, 600, 1200][c.tyre || 0] + [0, 400, 1200, 2400][c.nos || 0] - (100 - c.cond) * 5) / 10) * 10);
function parked() { let n = 0; const out = [], S = G.S; for (const i of [...S.homes].reverse()) for (const q of W.loc.homes[i].slots) { const o = S.cars[n], here = o && n !== S.cur; n++; q.s.H = here ? 1.6 : -1; if (!here) continue; const id = [o.k, o.paint, o.livery, o.lcol].join(); let c = parkedAt.get(q); if (!c || c.id !== id) parkedAt.set(q, c = Object.assign(mkCar(o.k, o.paint, q.x, q.z, q.h), { id, wreck: 1, y: .1, lv: CARS.livery(o.k, o.livery, o.paint, o.lcol) })); out.push(c); } return out; }
// Markers -----------------------------------------------------------------------
const PLACE = [1, .5, .25], racePrize = (id, place = 1, L = level()) => Math.round(RACES[id].prize * L.prize * boost() * (G.S.done[id] ? .5 : 1) * (PLACE[place - 1] || 0) / 10) * 10; // what a place pays now: second half and third a quarter of a win, and all of it half after your first win
const lapName = id => { const w = RACES[id].way; return !w || w[0].join() === w[w.length - 1].join() ? 'Best lap' : 'Best time'; }; // a race from one place to another has no laps
const starts = {}, racePoint = id => starts[id] = starts[id] || (() => { if (RACES[id].track) return MAP.TRACK.grid; const w = RACES[id].way[0], n = MAP.nodeAt(w[0], w[1]); return { x: n.x, z: n.z }; })();
function markers() {
  const S = G.S; if (!S || G.race) return []; const m = []; const M = G.mission; const gas = W.loc.gas.map(Y => ({ x: Y.x, z: Y.z, k: 'gas', c: 0xffc21f, label: Y.name })); if (M) { if (G.p && G.p.own && tank(G.p.own) <= .2) m.push(...gas); if (M.target) m.push({ ...M.target, k: 'goal', c: 0x35e0d0 }); return m; }
  m.push(...gas, ...W.loc.homes.map(Y => ({ x: Y.x, z: Y.z, home: Y.home, k: owns(Y.home) ? 'home' : 'sale', c: 0x19b5a5, label: Y.name })), ...W.loc.dealers.map(d => ({ x: d.x, z: d.z, k: 'garage', c: 0xffc531, label: d.name, sells: d.sells })), ...Object.keys(RACES).map((k, i) => ({ ...racePoint(k), k, icon: String(i + 1), c: 0xff4f5e, label: RACES[k].name }))); if (S.dare && S.dare.t) m.push({ ...S.dare.t, k: 'goal', c: 0x35e0d0, label: S.dare.t.name }); return m;
}
function context() {
  const p = G.p; if (G.mode === 'race') return G.race.go && !G.race.over && p.offTrack > 24 ? { t: 'Back to track', f: resetToTrack } : null; if (G.mode !== 'drive') return null; const M = G.mission;
  if (M && M.type === 'locate' && dist(p, M.hide) < 9) return { t: 'Unlock the car', f: () => { if (!M.lock) { M.lock = { code: String(1000 + Math.floor(Math.random() * 9000)) }; say('The code is ' + M.lock.code); } UI.keypad(M.lock, jobCar(M), left => { M.base += Math.round(300 * Math.min(1, left * 2)); M.d = roadLen(M.hide); M.zone = null; M.kind = 'locate'; M.type = 'pickup'; takeCar(M, M.hide.x, M.hide.z, M.hide.h); }); } }; // from here on it is a car to bring back, like any pickup
  if (p.own && !G.fill && tank(p.own) < .98 && G.S.money > 0 && speed(p) < 6 && pump()) return { t: 'Fill up, ' + '$' + Math.min(gasPrice(p.own), G.S.money), f: fillUp };
  if (M && M.type === 'bet' && dist(p, M.target) < 10 && speed(p) <= 9) return { t: 'Join race', f: () => UI.race(M.id, M) };
  if (M || speed(p) > 9) return null; for (const m of markers()) if (dist(p, m) < 10) return RACES[m.k] ? { t: 'Join race', f: () => UI.race(m.k) } : m.k === 'sale' ? { t: 'See this home', f: () => UI.homes(m.home) } : null; return null;
}
function begin(id, bet) { UI.fade(() => startRace(id, bet)); }
// Discovery ----------------------------------------------------------------------
let street = '', area = '', areaN = 0; const STREET = () => street;
function discover() {
  const p = G.p, S = G.S, n = W.nearestEdge(p.x, p.z); if (RIVERSIDE.onStreet(p.x, p.z) && n.d > n.e.w) { if (street !== RIVERSIDE.STREET.name) UI.street(street = RIVERSIDE.STREET.name); } else if (MAP.trackD(p.x, p.z) < 8) { if (street !== 'Drift Park') UI.street(street = 'Drift Park'); } else if (MAP.tarmac(p.x, p.z) && n.d > n.e.w) { if (street !== 'Airport') UI.street(street = 'Airport'); } else if (n.d < 9 && n.e.name !== street) { street = n.e.name; UI.street(street); }
  p.off2 = softGround(p, n); // sand and grass
  if (n.d < n.e.w + 2 && !S.edges.includes(n.e.id)) { const s = n.s / n.e.len; if (s > .3 && s < .7) { const a = Math.floor(S.edges.length / W.edges.length * 10 + 1e-6); S.edges.push(n.e.id); const b = Math.floor(S.edges.length / W.edges.length * 10 + 1e-6); if (b > a) { S.money += 400; SND.fx('cash'); UI.toast(b * 10 + '% of Newhall discovered', 'Bonus ' + money(400)); } G.save(); } }
  const ar = { city: 'City', port: 'Port', res: 'Residential', farm: 'Upstate', lux: 'Beachfront', air: 'Airport' }[MAP.zoneAt(p.x, p.z)]; if (ar && ar !== area) { if (area && G.mode === 'drive') { if (++areaN > 45) { area = ar; areaN = 0; UI.toast(ar); } } else area = ar; } else areaN = 0;
  if (p.landed) { const t = p.landed; p.landed = 0; const r = W.ramps.find(r => dist(r, p) < 60); if (r && t > .5 && !S.ramps.includes(r.id)) { S.ramps.push(r.id); S.money += 150; post('Jump, ' + r.name, gain(100)); SND.fx('cash'); UI.toast(r.name, 'Jump ' + S.ramps.length + ' of ' + W.ramps.length + ', bonus ' + money(150)); G.save(); } }
}
function toWorld(x, z, h) { G.p = ownCar(x, z, h); G.mode = 'drive'; G.race = null; G.mission = null; G.wrecks = []; G.bars = []; G.traffic.forEach(t => spawnTraffic(t)); snapCam(); G.route = G.lane = null; G.past = []; UI.hud(true); }
function start() { UI.theme(G.S.theme); G.pill = 0; G.kitT = 90 + Math.random() * 90; G.henry = G.S.jobs ? 20 + Math.random() * 60 : 16; const Y = homeSite(), p = Y.at(0, 7); toWorld(p.x, p.z, Y.a + Math.PI / 2); ZOEY.begin(); }
// Home and the three dealers: the door opens when you come close, and short scenes show the car driving in and out. A tap skips them.
let door = 0, site = null; // the closest of them, and how far its door is open
const atShop = () => !!site && !!site.kind, atWork = () => site === W.loc.shop, bringing = () => !!G.mission && (!!G.mission.fetch || (G.mission.type === 'pickup' && !!G.mission.phase));
function setSite(Y) { if (site !== Y) { site = Y; door = 0; } return Y; }
const inYard = p => { const Y = site || W.loc.yard, o = Y.at(0, 0), x = p.x - o.x, z = p.z - o.z, c = Math.cos(Y.a), s = Math.sin(Y.a); return { u: x * c + z * s, v: -x * s + z * c, a: wrap(p.h - Y.a + Math.PI / 2) }; }; // a = 0 is straight into the garage
function garageDoor(dt) {
  const C = G.cut, p = G.p; let open = 0; if (!C) setSite([...W.loc.homes, ...W.loc.dealers].reduce((a, d) => dist(p, d.at(0, 1.5)) < dist(p, a.at(0, 1.5)) ? d : a)); if (C) open = C.out ? C.t > .25 : !C.shut; else if (G.mode === 'drive' && (!G.mission || (atWork() && bringing())) && dist(p, site.at(0, 1.5)) < 40 && !(site.home >= 0 && !owns(site.home))) { const q = inYard(p); open = Math.abs(q.u) < 8 && q.v < 17 && q.v > -5 && (Math.abs(q.a) < 1.2 || (q.v < 5 && p.vx * Math.sin(site.a) - p.vz * Math.cos(site.a) > .3)); const Y = site, d = Y.at(0, -4), to = Math.abs(wrap(Math.atan2(d.z - p.z, d.x - p.x) - p.h)), fwd = p.vx * Math.cos(p.h) + p.vz * Math.sin(p.h), back = p.vx * Math.sin(Y.a) - p.vz * Math.cos(Y.a);
    // it takes over when you drive towards the door, or roll against it any other way
    if (q.v > -5 && ((q.v < 6 && Math.abs(q.u) < 7 && Math.abs(q.a) < 1.2 && to < .6 && fwd > .4) || (Math.abs(q.u) < 3.4 && q.v < (Math.abs(q.a) > 1.2 ? -1.2 : 1) && back > .3))) driveIn(); }
  door = clamp(door + (open ? dt : -dt) / .7, 0, 1);
}
function scene(C) { G.cut = { t: 0, s: 0, ...C }; G.mode = 'cut'; G.route = G.lane = null; G.p.w = G.p.lean = G.p.roll = G.p.pitch = 0; UI.scene(true); }
function arrive() { // what waits behind the door
  if (!atShop()) { G.S.at = site.home; return UI.home(); } if (!bringing()) return UI.garage(); if (G.mission.fetch) { JOBS.delivery(G.mission.fetch); UI.hush(); return driveOut(W.loc.shop); } const e = site.at(0, 7); payJob({ x: e.x, z: e.z, h: site.a + Math.PI / 2 }, () => driveOut(W.loc.shop));
}
function driveIn() {
  const p = G.p, Y = site, q = inYard(p); if (G.cut || Math.abs(q.a) > 1.4 || q.v < -4) { G.mode = 'cut'; return UI.fade(arrive); }
  const l = Math.max(2, (q.v + 3) * .8), F = [Math.cos(p.h) * l, Math.sin(p.h) * l], e = Y.at(0, -3), N = [Math.sin(Y.a) * l, -Math.cos(Y.a) * l], P = []; // a smooth curve to the door, then straight in
  for (let i = 0; i <= 24; i++) { const t = i / 24, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = 3 * t2 - 2 * t3, d = t3 - t2; P.push({ x: a * p.x + b * F[0] + c * e.x + d * N[0], z: a * p.z + b * F[1] + c * e.z + d * N[1] }); } P.push(Y.at(0, -10));
  scene({ P, v: Math.max(3, speed(p)), h0: p.h });
}
function driveOut(Y = homeSite()) { setSite(Y); const a = Y.at(0, -10); Object.assign(G.p, { x: a.x, z: a.z, h: Y.a + Math.PI / 2, vx: 0, vz: 0, y: 0 }); door = 0; scene({ out: 1, P: [a, Y.at(0, 7)], v: 0 }); }
function endScene() {
  const C = G.cut; if (!C || C.done) return; if (!C.out) { C.done = 1; UI.fade(() => { G.cut = null; door = 0; UI.scene(false); arrive(); }); return; }
  const Y = site, p = G.p, e = Y.at(0, 7), h = Y.a + Math.PI / 2; Object.assign(p, { x: e.x, z: e.z, h, vx: Math.cos(h) * 5, vz: Math.sin(h) * 5, w: 0 }); G.cut = null; G.mode = 'drive'; snapCam(); UI.scene(false); if (G.mission) UI.toast(G.mission.title, G.mission.sub); // the job, once you are outside
}
function stepScene(dt) {
  const C = G.cut, p = G.p; C.t += dt; if (C.done) { p.vx = p.vz = 0; return; } let L = 0; for (let i = 1; i < C.P.length; i++) L += dist(C.P[i - 1], C.P[i]);
  const left = L - C.s, wait = C.out ? C.t < .75 : door < .85 && left < 10.8, top = wait ? 0 : C.out ? 5.5 : Math.min(7, Math.sqrt(5 * left) + .25); C.v += clamp(top - C.v, -14 * dt, 5 * dt); C.s = Math.min(L, C.s + C.v * dt);
  let s = C.s, i = 1; while (i < C.P.length - 1 && s > dist(C.P[i - 1], C.P[i])) s -= dist(C.P[i - 1], C.P[i++]); const a = C.P[i - 1], b = C.P[i], k = s / (dist(a, b) || 1), h = Math.atan2(b.z - a.z, b.x - a.x);
  p.x = a.x + (b.x - a.x) * k; p.z = a.z + (b.z - a.z) * k; p.h += wrap(h - p.h) * Math.min(1, 9 * dt); p.vx = Math.cos(p.h) * C.v; p.vz = Math.sin(p.h) * C.v;
  if (left < .05 || C.t > 9) { if (C.out) endScene(); else if (!C.shut) { C.shut = C.t; p.vx = p.vz = C.v = 0; } } if (C.shut && C.t - C.shut > .85) endScene();
}
function newGame(was) { G.S = G.fresh(); if (was) for (const k of ['sound', 'music', 'theme', 'level', 'notes', 'asked']) if (was[k] !== undefined) G.S[k] = was[k]; /* your settings stay */ SND.set(G.S.sound, G.S.music); start(); G.save(); driveOut(); UI.help(); }
// cars from before version 0.19 become the new car closest to them
const OLD = { salon: 'kurve', tourer: 'kurve', pomelo: 'pico', kestrel: 'sora', dorado: 'ronin', sable: 'strom', vanta: 'lince' };
function resume() { const S = G.S = G.load(); for (const c of S.cars) c.k = OLD[c.k] || c.k; if (S.offer && !CARS.list[S.offer.car]) S.offer = null; if (S.bet && !RACES[S.bet.id]) { S.bet = null; (S.kit || []).forEach(c => c.open = false); } /* a race that is gone */ delete S.cap; if (S.best && !S.kmh) S.best = Math.round(S.best * .9); S.kmh = 1; /* the speedometer showed 11 % too much before 0.39 */ if (S.done && S.done.pink) { S.done.r5 = S.done.r5 || S.done.pink; delete S.done.pink; } S.homes = S.homes || [0]; S.at = S.at || 0; if (S.fans === undefined) { S.posts = []; S.fans = 60 * (S.jobs || 0); for (const k in LIKED) if ((S.done || {})[k]) S.fans += LIKED[k] * (1 + (S.done[k] - 1) * .5); S.fans = Math.round(S.fans / 10) * 10; } if (S.time === undefined) S.time = 18; if ((S.v || 0) < MAPV) { S.v = MAPV; S.edges = []; S.ramps = []; S.done = {}; } SND.set(S.sound, S.music); start(); NOTES.arrive(); G.save(); setSite(homeSite()); door = 0; UI.home(); } // you wake up at home
// Camera and frame --------------------------------------------------------------------
function snapCam() { G.cam.h = G.p.h; G.cam.x = G.p.x; G.cam.z = G.p.z; G.cam.up = undefined; G.cam.to = null; }
// Lets c[k] trail a moving target. Worked out for the exact time that went by, so that the view glides on when the phone skips a picture
function trail(c, k, to, rate, dt, turn) { const d = turn ? wrap : v => v, P = c.to = c.to || {}, was = P[k] === undefined ? to : P[k], v = dt > 0 ? d(to - was) / dt / rate : 0; c[k] = to + (d(c[k] - was) + v) * Math.exp(-rate * dt) - v; P[k] = to; }
function view(dt) {
  if (G.cut) { // from above the gate, looking at the garage
    const Y = site, C = G.cut, k = C.out ? 1 : clamp(C.t / .9, 0, 1), t = k * k * (3 - 2 * k), e = Y.at(C.out ? 7 : -5, 15), q = Y.at(C.out ? -1 : 0, C.out ? 0 : -3), n = { eye: [e.x, 12.5, e.z], at: [q.x, .6, q.z], fov: .74 }; if (t >= 1) return { ...n, focus: [G.p.x, 1, G.p.z] }; const v = chase(dt), m = (a, b) => a.map((x, i) => x + (b[i] - x) * t); return { eye: m(v.eye, n.eye), at: m(v.at, n.at), fov: v.fov + (n.fov - v.fov) * t, focus: v.focus, cut: 1 };
  }
  return chase(dt);
}
// Is a building between the car at p and a camera d metres behind it, h metres up? c, s: the way the camera looks
function hidden(p, c, s, d, h) {
  for (let t = .06; t < 1.01; t += .047) { const x = p.x - c * d * t, z = p.z - s * d * t, y = h * t; for (const q of W.near(x, z)) { if (q.H + 1.6 < y || (q.hx < 2.4 || q.hz < 2.4) && q.H < 12.5) continue; const a = x - q.x, b = z - q.z; if (Math.abs(a * q.cs + b * q.sn) < q.hx + 1.4 && Math.abs(-a * q.sn + b * q.cs) < q.hz + 1.4) return true; } if (y > 3.8 && y < 5.8) for (const q of W.wings) { const a = x - q.x, b = z - q.z; if (Math.abs(a * q.cs + b * q.sn) < q.hx + .9 && Math.abs(-a * q.sn + b * q.cs) < q.hz + .9) return true; } } return false;
}
function chase(dt) {
  const as = GFX.canvas.clientWidth / Math.max(1, GFX.canvas.clientHeight), por = as < 1; G.shake = Math.max(0, G.shake - dt * 1.6); const j = () => (Math.random() - .5) * G.shake * 1.4;
  const p0 = G.p, p = ahead > 0 ? { ...p0, x: p0.x + p0.vx * ahead, z: p0.z + p0.vz * ahead, h: p0.h + p0.w * ahead } : p0, v = speed(p), c = G.cam; let hh = p.h; if (p0.slide > 0 && v > 5) hh += wrap(Math.atan2(p.vz, p.vx) - p.h) * p0.slide; /* in a drift you look where the car is going, so that you see it from the side */ c.n = (c.n || 0) + ((p.nosOn ? 1 : 0) - (c.n || 0)) * Math.min(1, 3 * dt); const lead = (.12 - .09 * c.n) * Math.min(1, 26 / Math.max(1, v)) /* never so far that the car ends up behind the speedometer; nitrous: the car jumps ahead on the screen */, vx = p.vx * lead, vz = p.vz * lead; trail(c, 'h', hh, 3.6, dt, 1); trail(c, 'x', p.x + vx, 18.2, dt); trail(c, 'z', p.z + vz, 18.2, dt); c.k += (1 + Math.min(v, 48) * .005 + clamp(v - 30, 0, 26) * .003 /* a little higher at speed. Any more and the car looks slow */ - c.k) * Math.min(1, 1.5 * dt);
  const F = [Math.cos(c.h), Math.sin(c.h)], K = c.k * (por ? 1.28 : 1), B = 18 * K, H = 31 * K, A = (por ? 4 : 7); /* behind a building the camera leans over, so that it looks down on the car: up is 0 as usual, 1 straight from above */ let up = 0; while (up < 1 && hidden(p, F[0], F[1], B * (1 - .93 * up), H)) up += .125; c.up = c.up === undefined ? up : c.up + (up - c.up) * Math.min(1, (up > c.up ? 11 : 1.8) * dt); const Q = B * (1 - .93 * c.up); return { eye: [c.x - F[0] * Q + j(), H + j(), c.z - F[1] * Q + j()], at: [c.x + F[0] * (A - 5.5 * c.up), 0, c.z + F[1] * (A - 5.5 * c.up)], fov: .82, focus: [p.x, p.y + 1, p.z], cut: 1 };
}
const flatQ = (a, x, y, z, h, l, w, col, mat, al, ch) => { const c = Math.cos(h), s = Math.sin(h), P = (u, v) => [x + c * u - s * v, y, z + s * u + c * v], q = ch ? [P(-l, -w), P(0, -w * .0), P(-l, w), P(-l * 1.6, 0)] : [P(-l, w), P(l, w), P(l, -w), P(-l, -w)], U = [[-1, -1], [1, -1], [1, 1], [-1, 1]], C = GFX.hex(col); for (const i of [0, 1, 2, 0, 2, 3]) a.push(...q[i], 0, 1, 0, ...C, mat, ...U[i], al, 0); };
let dynB, arrowB, arrowKey = '', skidB, skidDirty = true, lampNear = [], lampN = 0, showroom = null, ahead = 0; const rgb = CARS.paints.map(h => GFX && GFX.hex(h));
// The route: orange arrows on the road, in your lane, with a dark edge so they show on any surface
// Your lane along the route as points one metre apart. Corners are rounded, and r counts the metres left to the goal so nothing slides on the road.
function lanePath(past, R, off) {
  const A = [...past, ...R], O = []; let L = 0; for (let i = 1; i < A.length; i++) L += dist(A[i - 1], A[i]); let s = 0, nx = L % 1; const total = L;
  for (let i = 1; i < A.length && O.length < 190; i++) { const a = A[i - 1], b = A[i], l = dist(a, b); while (nx <= s + l && O.length < 190) { const t = l ? (nx - s) / l : 0; O.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, r: Math.round(total - nx) }); nx++; } s += l; }
  const soft = (Q, w) => Q.map((q, i) => { const k = Math.min(w, i, Q.length - 1 - i); let x = 0, z = 0; for (let m = i - k; m <= i + k; m++) { x += Q[m].x; z += Q[m].z; } return { x: x / (2 * k + 1), z: z / (2 * k + 1), r: q.r }; }); let P = soft(soft(O, 8), 7);
  const turn = Q => Q.forEach((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)]; q.h = Math.atan2(b.z - a.z, b.x - a.x); }); turn(P); P = P.map(q => ({ x: q.x - Math.sin(q.h) * off, z: q.z + Math.cos(q.h) * off, r: q.r })); turn(P); return P;
}
function project(R) { // where the car is along R: segment and share of it
  const p = G.p; let l = 0, o = { i: 1, t: 0, d: 1e9 }; for (let i = 1; i < R.length && i < 80 && l < 60; i++) { const a = R[i - 1], b = R[i], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z); if (d < o.d - .01) o = { i, t, d }; l += Math.hypot(dx, dz); } return o;
}
function driven() { // the last 22 m of route behind the car, so a corner keeps its shape while you are in it
  if (!G.route || G.route.length < 2) return []; const q = project(G.route), a = G.route[q.i - 1], b = G.route[q.i], B = [...G.past, ...G.route.slice(0, q.i), { x: a.x + (b.x - a.x) * q.t, z: a.z + (b.z - a.z) * q.t }]; let l = 0, i = B.length - 1; while (i > 0 && l < 22) { l += dist(B[i], B[i - 1]); i--; } return B.slice(i);
}
function chevron(a, q, k, C, al, y, e) { // an open arrowhead: two arms that meet at the tip
  const c = Math.cos(q.h), n = Math.sin(q.h), P = (u, v) => [q.x + c * u - n * v, y, q.z + n * u + c * v], w = 1.05 + k * .8, t = .95 + k, b = -.35 - k * .2, th = .85 + k * 1.7;
  for (const g of [1, -1]) { const Q = g > 0 ? [P(b, w), P(t, 0), P(t - th, 0), P(b - th, w)] : [P(b - th, -w), P(t - th, 0), P(t, 0), P(b, -w)]; for (const j of [0, 1, 2, 0, 2, 3]) a.push(...Q[j], 0, 1, 0, ...C, 16, e, 0, al, 0); }
}
// The arrows go from their own color to red when it is time to brake, by your own brakes, tyres and the rain. Each one shows how much too fast you are for that place: a little over is a little red,
// and the color fades back while you slow down. urge: how much you need to brake right now, 0 to 1
const RED = [1, .01, .022], ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }; let urge = 0;
function brakeHere(C, v, room, dt) { // C: the way ahead, { k: how sharp, d: metres to the next point, q: an arrow or nothing }. room: how much more than a careful speed is fine: a race road is free to cut corners on
  const s = G.p.s, g = WX.grip(), dec = 2 * (braking(s) * wetBrake() * .85 + 2), U = []; let u = 90, l = 0, now = 90;
  for (let i = C.length - 1; i >= 0; i--) { const k = Math.max(C[i].k, 1e-4); let w = Math.min(90, Math.sqrt(60 * g * s.grip / 8.9 / k)); for (let r = 0; r < 4; r++) w = Math.min(w, .92 * s.turn / (1 + (w / 46) ** 2) / k); U[i] = u = Math.min(room * w, Math.sqrt(u * u + dec * C[i].d)); }
  for (let i = 0; i < C.length && l < v * .45; l += C[i++].d) now = Math.min(now, U[i]); // half a second to react
  urge += ((v > 12 ? ease((v - now + 5) / 10) : 0) - urge) * Math.min(1, dt * 6); C.forEach((c, i) => { if (c.q) c.q.red = Math.round(urge * ease((v - U[i] + 5) / 13) * 16) / 16; });
}
function guide(dt = 1) { // made again only when an arrow comes, goes or changes color
  const P = [], GAP = 6; if (G.mode !== 'race' && G.mode !== 'drive') ; else if (G.race) { const R = G.race, e = Math.min(R.P.len, G.p.prog + 95); for (let s = Math.ceil((G.p.prog + 6) / GAP) * GAP; s < e; s += GAP) { const q = W.pathAt(R.P, s), b = W.pathAt(R.P, Math.max(0, s - 1.5)), c = W.pathAt(R.P, Math.min(R.P.len, s + 1.5)); P.push({ x: q.x, z: q.z, s, h: Math.atan2(c.z - b.z, c.x - b.x) }); }
    if (P.length && G.p.s && R.t > 0) { const T = R.P.look, st = R.P.step, C = []; let j = 0; for (let i = Math.ceil((G.p.prog + 3) / st); i < T.length && i * st < G.p.prog + 190; i++) { const c = { k: T[i].k, d: st, q: null }; if (j < P.length && P[j].s <= i * st) c.q = P[j++]; C.push(c); } brakeHere(C, speed(G.p), 1.5, dt); } }
  else if (G.lane) { const L = G.lane; let k = 0, d = 1e9; for (let i = 0; i < L.length && i < 80; i++) { const e = dist(L[i], G.p); if (e < d) d = e, k = i; } for (let i = k + 6; i < L.length && i < k + 95; i++) if (L[i].r % GAP === 0) P.push(L[i]);
    if (P.length && G.p.s) { const C = []; for (let i = k + 3; i < L.length - 1 && i < k + 150; i++) { const a = L[Math.max(0, i - 4)], b = L[Math.min(L.length - 1, i + 4)]; C.push({ k: Math.abs(wrap(b.h - a.h)) / Math.max(1, dist(a, b)), d: 1, q: i >= k + 6 && i < k + 95 && L[i].r % GAP === 0 ? L[i] : null }); } brakeHere(C, speed(G.p), 1.2, dt); } }

  const e = .9 / (G.style ? G.style.expo : 1), n = P.length, q0 = P[0], q1 = P[n - 1], key = n ? [n, q0.x, q0.z, q1.x, q1.z, P[n >> 1].x, P[n >> 1].z, G.hot, e.toFixed(2), P.map(q => q.red || 0).join()].join() : ''; if (key === arrowKey) return; arrowKey = key; const a = []; for (const dark of [1, 0]) P.forEach((q, i) => chevron(a, q, dark ? .16 : 0, dark ? [0, 0, 0] : q.red ? G.hot.map((c, j) => c + (RED[j] - c) * q.red) : G.hot, Math.min(1, (n - i) / (n * .5)) * (dark ? .55 : 1), dark ? .26 : .29, dark ? 1 : e));
  arrowB.set(a);
}
// The car on its own, for the garage and home screens
// The car picker: a slowly turning platform. Changing car gives it a push, and a finger can turn it.
// In the workshop the camera glides to the part you look at, and the car turns so that it can be seen.
const SHOT = { car: { eye: [0, 3.75, 11], at: [0, .2, 0], fov: .575 }, hub: { eye: [-.9, 1.5, 9], at: [-1, .8, 0], fov: .52 }, colour: { eye: [0, 2.9, 9], at: [0, .28, 0], fov: .56 }, kit: { eye: [0, 2.1, 8.8], at: [0, .16, 0], fov: .56 }, neon: { eye: [0, 2.6, 9.4], at: [0, .1, 0], fov: .56 }, livery: { eye: [0, 3.9, 8.6], at: [0, .12, 0], fov: .56 }, spoiler: { eye: [-.2, 2.5, 8], at: [0, .3, 0], fov: .54 }, rims: { eye: [-.2, 1.5, 7.2], at: [.1, .28, 0], fov: .52 } };
function shot(s) {
  if (!s.part) return SHOT.car; if (SHOT[s.part]) { const q = SHOT[s.part], t = /colour|livery|spoiler|neon|kit/.test(s.part) ? Math.max(0, CARS.at(s.k).high + (s.part === 'spoiler' ? .22 : 0) - 1.4) : 0, k = 1 + t * .4; return t ? { eye: q.eye.map(v => v * k), at: [q.at[0], q.at[1] + t * .55, q.at[2]], fov: q.fov } : q; } /* further away from tall cars */ const c = CARS.at(s.k), a = s.want, P = (x, z) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
  if (s.part === 'tyre') { const [x, z] = P(c.wx, c.wz); return { eye: [x + 1.5, 1.2, z + 3.6], at: [x + .3, .46, z - .2], fov: .62 }; }
  if (s.part === 'engine') { const [x, z] = P(c.hood, 0); return { eye: [x + 1.1, 2.9, z + 6], at: [x - .3, 1.25, z - .3], fov: .6 }; }
  return { eye: [.6, 2.3, 8.6], at: [.2, .42, .2], fov: .56 };
}
// s: the car in front (k, paint, rim), part: what the camera looks at, want: an angle to turn back to
let shown = null;
function drawTable(dt) {
  const s = G.show, S = DAY.style(12); S.shadow = false; S.wet = S.rain = 0; S.bloom = .05; S.fogC = [.03, .03, .035]; S.fogD = 9e9; S.expo = 1.4; GFX.setStyle(S);
  const fixed = s.want != null, k = 1 - Math.exp(-4.5 * dt), mix = (a, b) => a + (b - a) * k, wide = Math.max(1, 2.1 / (innerWidth / innerHeight));
  if (!s.hold) { s.a += dt * ((fixed ? 0 : .22 * Math.max(0, s.idle)) + s.push); s.push *= Math.exp(-3.2 * dt); s.idle = Math.min(1, s.idle + dt); if (fixed && s.idle > 0) s.a += wrap(s.want - s.a) * (1 - Math.exp(-4 * dt)); }
  const T = shot(s), F = T.fov * (s.part === 'hub' || s.part === 'rims' ? wide : 1), V = s.cam = s.cam ? { eye: s.cam.eye.map((v, i) => mix(v, T.eye[i])), at: s.cam.at.map((v, i) => mix(v, T.at[i])), fov: mix(s.cam.fov, F) } : { ...T, fov: F }, hubbed = s.part === 'hub';
  s.lo = mix(s.lo || 0, hubbed ? 1 : 0); s.x = mix(s.x || 0, hubbed ? .7 : 0);
  const M = GFX.model, P = CARS.props, items = [{ buf: P.floor, m: M(0, 0, 0) }], glowItems = [], blobs = [], one = [1, 1, 1], on = (buf, x, y, z, h, c) => items.push({ buf, m: M(s.x + x * Math.cos(s.a) - z * Math.sin(s.a), y, x * Math.sin(s.a) + z * Math.cos(s.a), s.a + h, 0, 0, c), tint: one });
  const H0 = CARS.show(s.k), late = !H0 && !CARS.ready(s.k) && shown && (CARS.show(shown.k) || CARS.ready(shown.k)) ? shown : s; if (late === s) shown = { k: s.k, paint: s.paint, rim: s.rim, livery: s.livery, lcol: s.lcol, spoiler: s.spoiler, neon: s.neon, kit: s.kit }; // the last car stays until the next one is built
  const b = late.k, m = M(s.x, -.21 * s.lo, 0, s.a, 0, 0, CARS.SC), H = CARS.show(b); const lv = CARS.livery(b, late.livery, late.paint, late.lcol), sp = (H || CARS.ready(b)) && CARS.spoiler(b, late.spoiler, !!H); if (sp) items.push({ buf: sp, m, tint: rgb[late.paint], lv }); if (late.kit && (H || CARS.ready(b))) items.push({ buf: CARS.kit(b, late.kit, !!H), m, tint: rgb[late.paint], lv }); items.push({ buf: P.table, m: M(s.x, -.4 * s.lo, 0, s.a) }, { buf: H ? H.body : CARS.buf[CARS.ready(b) ? b : b + '-lo'], m, tint: rgb[late.paint], lv }, { buf: CARS.rims(b, late.rim), m, tint: one }); blobs.push({ buf: P.blob, m: M(s.x, -.19, 0, s.a) }); glowItems.push({ buf: P.pool, m: M(s.x, -.4 * s.lo, 0) }); if (late.neon) glowItems.push(CARS.neonAt(b, late.neon, s.x, .05 - .21 * s.lo, 0, s.a, 3)); // lo: on the first screen the turntable is down in the floor
  if (s.part === 'engine') on(P.engine, CARS.at(s.k).hood, 1.42, 0, 0, .82); if (s.part === 'repair') on(P.tools, .5, .02, 1.95, -.3, .8); if (s.part === 'nos') on(P.nos, .5, .02, 1.95, -.3, .8);
  G.view = { eye: V.eye, at: V.at, fov: V.fov, time: 0, ground: [], walls: [], mirror: [], glows: [], glowItems, blobs, items, cut: 1, studio: 1, glass: H ? [{ buf: H.glass, m }] : [] }; GFX.render(G.view);
}
// a whole garden fence as one mesh
let frameN = 0; const fenceOf = S => { const m = new GFX.Mesh(); for (const k of S.p) ITEMS.bake(m, k.t, k.ix - S.x, k.iz - S.z, k.h); return m.build(); };
function draw(dt) {
  frameN++;
  if (G.flat) return; // a full page map covers the world
  if (G.show) return drawTable(dt);
  const v = view(dt), items = [], gl = [], blobs = [], cx = v.at[0], cz = v.at[2], C = (c0, sh) => { const live = !c0.wreck && ahead > 0, c = live ? { x: c0.x + (c0.vx || 0) * ahead, z: c0.z + (c0.vz || 0) * ahead, y: c0.y, h: c0.h + (c0.w || 0) * ahead, pitch: c0.pitch, roll: c0.roll, lean: c0.lean, s: c0.s, paint: c0.paint, wreck: c0.wreck } : c0; const m = GFX.model(c.x, c.y + (c.roll ? 1.0 * (1 - Math.cos(c.roll)) : 0) + .01, c.z, c.h, c.pitch, c.roll + c.lean, CARS.SC); const O = c0.own || c0.look, lod = c0 !== G.p || !CARS.ready(c0.s.body) ? '-lo' : ''; if (c.y < 2.5) blobs.push({ buf: CARS.props.blob, m: GFX.model(c.x, c.y, c.z, c.h) }); items.push({ mirror: Math.abs(c.x - cx) + Math.abs(c.z - cz) < 60, lo: CARS.buf[c.s.body + '-lo'], buf: c0.look ? CARS.dress(c.s.body, c0.look) : CARS.buf[c.s.body + lod], m, tint: rgb[c.paint], lv: c0.lv }); if (!lod) { const sp = CARS.spoiler(c.s.body, c0.own ? c0.own.spoiler : 0); if (sp) items.push({ buf: sp, m, tint: rgb[c.paint], lv: c0.lv }); if (c0.own && c0.own.kit) items.push({ buf: CARS.kit(c.s.body, c0.own.kit), m, tint: rgb[c.paint], lv: c0.lv }); } if (c0.own) items.push({ buf: CARS.rims(c.s.body, c0.own.rim), m, tint: [1, 1, 1] }); if (!c.wreck && !c.roll) { gl.push(CARS.coneAt(c.s.body, c.x, c.z, c.h)); if (O && O.neon && G.style && G.style.emis > .2) gl.push(CARS.neonAt(c.s.body, O.neon, c.x, .235, c.z, c.h)); } };
  const near = (o, r) => Math.abs(o.x - cx) < r && Math.abs(o.z - cz) < r, far = 95;
  for (const k of W.knockNear(cx, cz, 100)) if (near(k, k.t === 'lamp' || k.t === 'light' ? 75 : 55)) { if (k.set && !k.set.p.some(q => q.down)) { const S = k.set; if (S.seen !== frameN) { S.seen = frameN; items.push({ buf: S.buf = S.buf || fenceOf(S), m: GFX.model(S.x, 0, S.z, 0) }); } continue; } let b = k.t; if (b === 'light') { const s = k.down ? 3 : W.signal(k.n, k.a, G.t); b += k.w + '' + s; if (s < 3 && G.style && G.style.emis > .2) gl.push({ buf: CARS.props['shine' + s], m: GFX.model(k.gx, 0, k.gz, k.h) }); } if (b !== 'none') items.push({ buf: CARS.props[b], m: GFX.model(k.x, k.y || 0, k.z, k.h, k.down ? k.r : 0) }); }
  if (G.style && G.style.emis > .2 && near(LIGHTHOUSE, 150)) for (const s of [0, Math.PI]) gl.push({ buf: CARS.props.sweep, m: GFX.model(LIGHTHOUSE.x, LIGHTHOUSE.y, LIGHTHOUSE.z, G.t * LIGHTHOUSE.turn + s) }, { buf: CARS.props.sweepG, m: GFX.model(LIGHTHOUSE.x, .4, LIGHTHOUSE.z, G.t * LIGHTHOUSE.turn + s) }); // two beams, and their shine on the ground
  for (const w of FIELDS.mills) if (near(w, 100) && Math.hypot(w.x - v.eye[0], w.y - v.eye[1], w.z - v.eye[2]) > 9 * w.k) items.push({ buf: CARS.props.rotor, m: GFX.model(w.x, w.y, w.z, w.h, 0, w.a + G.t * w.v / w.k, w.k) }); // the windmills turn
  showroom = showroom || W.display.map(d => Object.assign(mkCar(d.car, d.paint, d.x, d.z, d.h), { wreck: 1, y: d.y })); showroom.forEach(c => near(c, 90) && C(c)); if (G.S) parked().forEach(c => near(c, 90) && C(c));

  if (G.p) {
    C(G.p); if (G.p.nosOn) { const c = G.p, x = c.x + c.vx * ahead, z = c.z + c.vz * ahead, k = .85 + Math.random() * .3; const h = c.h + c.w * ahead; gl.push({ buf: CARS.props.flame, m: GFX.model(x, 0, z, h, 0, 0, k, 1, 1) }); items.push({ buf: CARS.props.fire, m: GFX.model(x - Math.cos(h) * 2.15 * (1 - k), 0, z - Math.sin(h) * 2.15 * (1 - k), h, 0, 0, k, 1, 1), noShadow: 1 }); } G.wrecks.forEach(c => C(c)); if (G.race) G.race.opp.forEach(c => near(c, 130) && C(c)); else { G.traffic.forEach(t => t.live && near(t, 110) && C(t)); }
    for (const b of G.bars) if (near(b, 100)) items.push({ buf: CARS.props.barrier, m: GFX.model(b.x, 0, b.z, b.r, 0, 0, 1, 1, b.hw / 7.7) });
    for (const Y of [...W.loc.homes, ...W.loc.dealers]) if (near(Y.door, 90)) { const d = Y.door, k = Y === site ? door : 0; items.push({ buf: CARS.props.door, m: GFX.model(d.x, 3 * k, d.z, d.h, 0, 0, 1, Math.max(.03, 1 - k), 1) }); }
    if (!G.cut) for (const m of markers()) if (m.k !== 'gas' && near(m, 110)) { gl.push({ buf: CARS.props.disc, m: GFX.model(m.x, 0, m.z, 0, 0, 0, 7 + Math.sin(G.t * 4), 1) }); items.push({ buf: CARS.props.arrow, m: GFX.model(m.x, 6 + Math.sin(G.t * 3) * .6, m.z, G.t * 1.5), noShadow: 1 }); }
    if (G.race && !G.race.P.track) { // the finish; the race track has its own gate
      const e = G.race.P.end, q = W.pathAt(G.race.P, G.race.P.len - 1), w = halfRoad(e.x, e.z), o = w + .75, night = G.style && G.style.emis > .5;
      if (near(e, 120) && G.race.P.len - G.p.prog < 220) /* only on the last lap */ items.push({ buf: night ? CARS.props.beamN : CARS.props.beam, m: GFX.model(e.x, 0, e.z, q.h, 0, 0, 1, 1, o + .28), noShadow: 1 }, { buf: CARS.props.line, m: GFX.model(e.x, 0, e.z, q.h, 0, 0, 1, 1, w - .15), noShadow: 1 }, ...[-o, o].map(o => ({ buf: CARS.props.pillar, m: GFX.model(e.x - Math.sin(q.h) * o, 0, e.z + Math.cos(q.h) * o, q.h) })));
    }
  }
  const dy = []; guide(dt);
  for (const q of G.puffs) { const r = q.s * (q.c === 0xffc531 ? 1 : 1.8 - q.l / q.L); flatQ(dy, q.x, q.y + .3, q.z, 0, r, r, q.c, 9, Math.min(1, q.l / q.L * 1.6), 0); }
  dynB.set(dy); if (skidDirty) { const a = []; drawTracks(a); const n = G.skids.length; G.skids.forEach((s, i) => flatQ(a, s.x, .05 + (s.k % 9) * .002, s.z, s.h, s.l, .21, 0x08070a, 10, s.a * Math.min(1, (i + 20) / 140 + (n < 440 ? 1 : 0)) * Math.max(0, Math.min(1, 1 - (MARK.age - s.t - MARK.stay) / MARK.fade)), 0)); skidB.set(a); skidDirty = false; }
  const src = G.p ? G.p : { x: cx, z: cz }, ls = lampN++ % 8 ? lampNear : lampNear = W.knockNear(src.x, src.z, 70).filter(k => k.lx !== undefined && !k.down && Math.abs(k.lx - src.x) < 70 && Math.abs(k.lz - src.z) < 70).sort((a, b) => (a.lx - src.x) ** 2 + (a.lz - src.z) ** 2 - (b.lx - src.x) ** 2 - (b.lz - src.z) ** 2).slice(0, 6), lamps = new Float32Array(18); for (let i = 0; i < 6; i++) lamps.set(ls[i] ? [ls[i].lx, 6, ls[i].lz] : [src.x, -999, src.z], i * 3);
  const hp = G.p && !G.p.roll ? [G.p.x + G.p.vx * ahead + Math.cos(G.p.h) * 2.2, G.p.y + .75, G.p.z + G.p.vz * ahead + Math.sin(G.p.h) * 2.2, 1] : [0, 0, 0, 0], hd = G.p ? [Math.cos(G.p.h), -.06, Math.sin(G.p.h)] : [1, 0, 0];
  GFX.look(v); const vis = W.stream(cx, cz, far + 40, cx + (G.p ? G.p.vx * 1.6 : 0), cz + (G.p ? G.p.vz * 1.6 : 0)).sort((a, b) => Math.hypot(a.x - v.eye[0], a.z - v.eye[2]) - Math.hypot(b.x - v.eye[0], b.z - v.eye[2]));
  GFX.setStyle(G.style = !G.S ? DAY.style(21.8) : WX.light(DAY.style(G.S.time)));
  G.view = { ...v, blobs, lamps, headP: hp, headD: hd, time: G.t, ground: [...vis.map(c => c.s), W.base], soft: W.soft, walls: vis.map(c => c.c), mirror: vis.filter(c => Math.hypot(c.x - cx, c.z - cz) < 125).map(c => c.c), glows: vis.map(c => c.g), items, glowItems: gl, dyn: dynB, arrows: arrowB, skid: skidB }; GFX.render(G.view);
}
let acc = 0, last = 0, hudT = 0, skN = 0;
function tick(dt) {
  G.t += dt;
  for (const q of G.puffs) { q.x += q.vx * dt; q.y = Math.max(.1, q.y + q.vy * dt); q.z += q.vz * dt; q.vx *= .96; q.vz *= .96; q.l -= dt; if (q.c === 0xffc531) q.vy -= 18 * dt; } G.puffs = G.puffs.filter(q => q.l > 0);
  if (G.p && G.mode !== 'menu') garageDoor(dt); if (G.cut) { stepScene(dt); G.traffic.forEach(t => stepTraffic(t, dt)); return; }
  if (G.mode !== 'drive' && G.mode !== 'race') return; G.S.time = (G.S.time + dt * DAY.RATE) % 24; WX.step(G.S, dt); const p = G.p, R = G.race; const hold = R && (R.t < 0 || R.over);
  if (G.fill) stepFill(dt); else if (!R) useGas(dt);
  stepNos(p, dt, hold);
  { stepCar(p, hold ? { steer: R.over ? rollOut(R, p, dt) : 0, gas: 0, brake: R.over && speed(p) > 1 ? 1 : 0, hand: 0 } : G.inp, dt, true); collide(p); keepDry(p); knockProps(dt); fallIn(p); }
  tyreMarks(p); softTracks(p); fadeMarks(dt);
  if (WX.st.wet > .4 && p.y < .1 && speed(p) > 11 && Math.random() < .5 * WX.st.wet) { const f = [Math.cos(p.h), Math.sin(p.h)], o = Math.random() < .5 ? .8 : -.8; puff(p.x - f[0] * 2.2 - f[1] * o, .3, p.z - f[1] * 2.2 + f[0] * o, 0xd8e0ea, .55 + speed(p) * .012, .45); }
  if (p.cond < SMOKE && Math.random() < .12) puff(p.x + Math.cos(p.h) * 1.8, 1.2, p.z + Math.sin(p.h) * 1.8, 0x5a4a72, .9, 1);
  if (R) stepRace(dt); else { G.traffic.forEach(t => { stepTraffic(t, dt); if (t.live && Math.abs(t.x - p.x) < 7 && Math.abs(t.z - p.z) < 7) carCar(p, t); }); stepMission(dt); if (G.mode === 'drive') { stepHenry(dt); stepKit(dt); ZOEY.step(dt); discover(); if (G.p.y < .3) topSpeed(G.p); } }
}
function gpsTick() { if (G.mode !== 'drive') return; const past = driven(); const M = G.mission; let t = M ? M.target || (M.zone && !(M.sig > 0) ? M.zone : null) : G.waypoint; if (!M && G.waypoint && dist(G.p, G.waypoint) < 14) G.waypoint = t = null; const R = G.route, p = G.p, q = t && R && R.length > 1 && dist(R[R.length - 1], t) < 1 ? MAP.rest(R, p.x, p.z, 60) : null;
  if (q && q.d < 12 && Math.cos(q.h - p.h) > -.3) G.route = q.R; /* still on the route: keep it, so that the arrows stay where they are */ else { G.route = t ? W.gps(p.x, p.z, t.x, t.z, p.h) : null; if (G.route && G.route.length > 1 && dist(G.route[0], p) < .01) { const n = W.nearestEdge(p.x, p.z); if (n.d < n.e.w + 3 && n.e.kind !== 'hwy') G.route[0] = { x: n.x, z: n.z }; } }
  const A = past[past.length - 2], B = past[past.length - 1], C = G.route, fits = C && C.length > 1 && A && dist(B, C[0]) < 5 && (B.x - A.x) * (C[1].x - C[0].x) + (B.z - A.z) * (C[1].z - C[0].z) >= 0; G.past = fits ? past : []; G.lane = G.route && G.route.length > 1 ? lanePath(G.past, G.route, 2.3) : null; }
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; UI.pad(); acc += dt; let n = 0; while (acc >= 1 / 60 && n++ < 6) { tick(1 / 60); acc -= 1 / 60; } if (n >= 6) acc = 0; ahead = (G.mode === 'drive' || G.mode === 'race' || G.cut) && !(G.race && G.race.t < 0) ? acc : 0;
  if (G.race && G.race.t < 0 && !G.flat && !G.show) W.prepare(G.race.P, 6); if (now - G.routeT > 400) { G.routeT = now; gpsTick(); } draw(dt); if (G.snap) takePhoto(); if (now - hudT > 66) { hudT = now; UI.update(); }
  const live = G.mode === 'drive' || G.mode === 'race' || !!G.cut; SND.engine(G.p ? speed(G.p) : 0, G.inp.gas, G.p ? Math.max(0, G.p.slip - 3) : 0, live, G.p ? G.p.s.top : 50); SND.tick(G.mode === 'race'); SND.rain(G.S && live ? WX.st.rain : 0);
  AUTO.step(dt);
}
// Automatic graphics: watch the real frame rate, then trade resolution first and effects second.
const AUTO = {
  sum: 0, n: 0, good: 0, on: true, warm: 90,
  load() { try { const g = JSON.parse(localStorage.getItem('newhall.gfx')); if (g) { this.mode = g.mode; if (g.v === 2 || g.mode !== 'auto') { GFX.setTier(g.t); GFX.setQuality(g.q); } } } catch (e) {} this.mode = this.mode || 'auto'; },
  save() { try { localStorage.setItem('newhall.gfx', JSON.stringify({ v: 2, /* 2: drawing got much lighter in 0.38, so a level that was set automatically before that is found again */ mode: this.mode, t: GFX.getTier(), q: GFX.getQuality() })); } catch (e) {} },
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
  FILES.init(); UI.theme((G.load() || {}).theme, 1);
  try { await Promise.race([Promise.all(['800 40px Montserrat', '500 20px "Instrument Sans"', '600 20px "Instrument Sans"', 'italic 800 40px "Sofia Sans XC"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  AUTO.load(); CARS.init(); W.build(); W.warm(); dynB = new GFX.Buf(null, true); arrowB = new GFX.Buf(null, true); skidB = new GFX.Buf(null, true); G.traffic = Array.from({ length: 16 }, () => ({ live: false })); UI.init(); if (G.load()) resume(); else newGame(); $('load').remove(); NOTES.back(); requestAnimationFrame(frame);
}
