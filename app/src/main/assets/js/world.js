// Builds Newhall on top of the road map: ground, streets, buildings, trees, props and what cars bump into.
// The city is made in 70 m pieces as you drive, so the phone only holds what is around you.
'use strict';
const W = (() => {
  let seed = 90210; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rr = (a, b) => a + R() * (b - a), pick = a => a[Math.floor(R() * a.length)], M = MAP, hyp = Math.hypot;

  // Solids: rotated boxes in a spatial hash -------------------------------------
  const CELL = 30, grid = new Map(), gk = (a, b) => a * 512 + b, none = [], blocks = [];
  function solid(x, z, hx, hz, a = 0, H = 5) { const s = { x, z, hx, hz, cs: Math.cos(a), sn: Math.sin(a), H }, ex = Math.abs(s.cs) * hx + Math.abs(s.sn) * hz + 1.3, ez = Math.abs(s.sn) * hx + Math.abs(s.cs) * hz + 1.3; for (let i = Math.floor((x - ex) / CELL); i <= Math.floor((x + ex) / CELL); i++) for (let j = Math.floor((z - ez) / CELL); j <= Math.floor((z + ez) / CELL); j++) { const k = gk(i, j), g = grid.get(k); g ? g.push(s) : grid.set(k, [s]); } if (hx > 3 && hz > 3 && H > 3) blocks.push(s); return s; }
  const near = (x, z) => grid.get(gk(Math.floor(x / CELL), Math.floor(z / CELL))) || none;

  // Pieces of the city, built on demand --------------------------------------------
  const CH = 70, chunks = new Map();
  const at = (x, z) => { const i = Math.floor(x / CH), j = Math.floor(z / CH), k = gk(i + 8, j + 8); let c = chunks.get(k); if (!c) chunks.set(k, c = { x: (i + .5) * CH, z: (j + .5) * CH, f: [], b: null }); return c; };
  const add = (x, z, fn) => at(x, z).f.push([Math.floor(R() * 2e9) + 1, fn]);
  // fn draws in local space (x along the street, +z toward it); this turns it into place
  const put = (x, z, a, fn) => add(x, z, C => { const L = { s: new GFX.Mesh(), c: new GFX.Mesh(), g: new GFX.Mesh() }; fn(L); const ca = Math.cos(a), sa = Math.sin(a); for (const k of ['s', 'c', 'g']) { const v = L[k].v, o = C[k].v; for (let i = 0; i < v.length; i += 14) { const X = v[i], Z = v[i + 2], nx = v[i + 3], nz = v[i + 5]; v[i] = x + X * ca - Z * sa; v[i + 2] = z + X * sa + Z * ca; v[i + 3] = nx * ca - nz * sa; v[i + 5] = nx * sa + nz * ca; } for (let i = 0; i < v.length; i++) o.push(v[i]); } });
  // Work on one piece at a time, a few milliseconds per frame, so driving never stutters
  const live = new Set(); let job = null;
  function work(c, ms) {
    if (!job || job.c !== c) job = { c, i: 0, m: { s: new GFX.Mesh(), c: new GFX.Mesh(), g: new GFX.Mesh() } }; const t0 = performance.now(), keep = seed, f = c.f; while (job.i < f.length) { const [sd, fn] = f[job.i++]; seed = sd; fn(job.m); if (performance.now() - t0 > ms) { seed = keep; return false; } } seed = keep;
    if (ms < 1e3 && !job.done) { job.done = 1; return false; } const m = job.m; c.b = { x: c.x, z: c.z, s: m.s.build(), c: m.c.build(), g: m.g.build() }; live.add(c); job = null; return true;
  }
  // ax, az: where the car will be in a moment; those pieces come first
  function stream(x, z, r, ax = x, az = z) {
    const out = []; let best = null, bd = 1e9; const n = Math.ceil((r + 110) / CH), ci = Math.floor(x / CH), cj = Math.floor(z / CH);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const c = chunks.get(gk(ci + i + 8, cj + j + 8)); if (!c) continue; const d = hyp(c.x - x, c.z - z); if (!c.b && d < Math.max(70, r - 45)) work(c, 1e9); if (c.b) { if (d < r) out.push(c.b); } else { const e = Math.min(d, hyp(c.x - ax, c.z - az)); if (e < r + 80 && e < bd) bd = e, best = c; } }
    if (job && !job.c.b && hyp(job.c.x - x, job.c.z - z) < r + 140) best = job.c; if (best) work(best, 2.2);
    if (live.size > 80) for (const c of live) if (hyp(c.x - x, c.z - z) > r + 200) { c.b.s.free(); c.b.c.free(); c.b.g.free(); c.b = null; live.delete(c); break; }
    return out;
  }


  // sign atlas --------------------------------------------------------------
  const signs = ['CITY MOTORS', 'NOODLE KING', 'HILLTOP CARS', 'PAWN & LOAN', 'CLUB VIOLET', 'LUCKY TYRES', 'BRICK LANE BAKERY', 'BELMONT CARS', 'HOTEL ORIEL', 'NEWHALL RADIO', 'TANNERY GYM', 'VINYL VAULT', 'ALL NIGHT LAUNDRY', 'CAFE LANTERN', 'QUAY CINEMA', 'GAS'];
  const sc = [['#ff9d2e', '#1a0d04'], ['#0c0a14', '#ff4d7a'], ['#0c0a14', '#35e0d6'], ['#f4efe6', '#1a1720'], ['#0c0a14', '#c08cff'], ['#0c0a14', '#ffb347'], ['#d92c4a', '#fff4ec'], ['#12305c', '#e8f0ff']];
  function atlas() {
    const c = document.createElement('canvas'); c.width = c.height = 2048; const g = c.getContext('2d'); g.scale(2, 2);
    signs.forEach((t, i) => { const y = i * 64, own = i === 0 || i === 2 || i === 7 || i === 15, [b, f] = own ? ['#15171c', '#f4f3ef'] : sc[i % 8]; g.fillStyle = b; g.fillRect(0, y, 1024, 64); g.fillStyle = f; g.font = '800 40px Montserrat, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(512, y + 34); g.scale(2.2, 1); g.fillText(t, 0, 0, 430); g.restore(); });
    GFX.texture(c);
  }
  function sign(m, k, x, y, z, w, h, nx, nz) {
    const rx = nz, rz = -nx, v1 = 1 - k * 64 / 1024, v0 = v1 - 64 / 1024, a = [x - rx * w / 2, y, z - rz * w / 2], b = [x + rx * w / 2, y, z + rz * w / 2];
    m.quad(a, b, [b[0], y + h, b[2]], [a[0], y + h, a[2]], 0xffffff, 5, [[0, v0], [1, v0], [1, v1], [0, v1]], [1, 1]);
  }
  const ad = k => k === 0 || k === 2 || k === 7 ? k + 1 : k === 15 ? 14 : k; // the signs of the dealers and the gas stations hang nowhere else
  const walls = [0x8f5a4c, 0xa98560, 0x5f7f80, 0x7d6070, 0xb8a488, 0x6f7a94, 0xa07068, 0x8a8494, 0xb59468, 0x6d8490, 0xcbbfa6, 0x9c4f3a, 0x7c8a6e, 0xc4906a, 0xa7a39c];
  const roofs = [0x4a4a50, 0x565258, 0x434650, 0x5c5450, 0x6e685e, 0x7a6a58, 0x3c3e42, 0x69707a], rims = [0x8a8580, 0x8a8580, 0xb8ab94, 0x5c5650, 0x9a6a55, 0xcfc8ba, 0x4e565c];
  const AWN = [[0xb03a2e, 0xf0e8da], [0x2f6a52, 0xf0e8da], [0x2b4f86, 0xe8e6e0], [0xc98a2c, 0xf4ecdc], [0x3a3d42, 0xd8d4ca], [0x8a3558, 0xf2e4e4]];
  const alleys = [], ramps = [], display = [], loc = { dealers: [], gas: [] }, gates = [];
  // Lamps, bins and the like live in their own hash: they can be knocked over
  const kn = new Map(), KC = 40, prop = o => { o.ix = o.x; o.iz = o.z; const k = gk(Math.floor(o.x / KC), Math.floor(o.z / KC)), g = kn.get(k); g ? g.push(o) : kn.set(k, [o]); };
  const knockNear = (x, z, r) => { const o = [], a0 = Math.floor((x - r) / KC), a1 = Math.floor((x + r) / KC), b0 = Math.floor((z - r) / KC), b1 = Math.floor((z + r) / KC); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const g = kn.get(gk(a, b)); if (g) for (const k of g) o.push(k); } return o; };

  // Trees ------------------------------------------------------------------------------
  const PALM = [0x4f7a35, 0x5c8a3c, 0x44702f, 0x6b8a40], LEAF = [0x3f6130, 0x4a6e36, 0x365628, 0x55753a];
  function palm(x, z, s) {
    solid(x, z, .3, .3); add(x, z, ({ c: m }) => {
      const h = 7.5 * s, lx = rr(-.8, .8), lz = rr(-.8, .8), T = t => [x + lx * t * t, h * t, z + lz * t * t], P = []; for (let i = 0; i <= 5; i++) { const r = []; for (let k = 0; k <= 2; k++) { const c = T(k / 2), a = -i / 5 * 6.2832, q = (.2 - .09 * k / 2) * s; r.push([c[0] + Math.cos(a) * q, c[1], c[2] + Math.sin(a) * q]); } P.push(r); } m.grid(P, () => [0x7a6650, 0]);
      const c = T(1); for (let i = 0; i < 9; i++) { const a = i * 2.4 + rr(0, .4), L = rr(2.3, 3.1) * s, up = rr(.1, 1.1), G2 = [], ca = Math.cos(a), sa = Math.sin(a); for (let k = 0; k <= 3; k++) { const t = k / 3, r = L * t, y = c[1] + up * Math.sin(t * 2.2) - 2.1 * t * t * s, wd = .5 * s * Math.sin(Math.min(1, t * 1.15 + .12) * 3.0); G2.push([[c[0] + ca * r - sa * wd, y - .28 * wd, c[2] + sa * r + ca * wd], [c[0] + ca * r, y + .06, c[2] + sa * r], [c[0] + ca * r + sa * wd, y - .28 * wd, c[2] + sa * r - ca * wd]]); } const col = pick(PALM); m.grid(G2, () => [col, 11]); }
    });
  }
  function leafy(x, z, s) { solid(x, z, .4, .4); add(x, z, ({ c: m }) => { m.box(x, 0, z, .3 * s, 2.2 * s, .3 * s, 0x4f4032); const col = pick(LEAF); for (let i = 0; i < 4; i++) m.ell(x + rr(-1, 1) * s, (2.7 + rr(0, 1.5)) * s, z + rr(-1, 1) * s, rr(1, 1.5) * s, rr(.8, 1.2) * s, rr(1, 1.5) * s, i ? col : pick(LEAF), 11, 7, 5); }); }
  function pine(x, z, s) { solid(x, z, .4, .4); add(x, z, ({ c: m }) => { m.box(x, 0, z, .35 * s, 1.4 * s, .35 * s, 0x4a3828); const col = pick([0x2f4d30, 0x385a36, 0x2a4530]); for (let i = 0; i < 3; i++) { const r = (1.9 - i * .5) * s, y = (1.2 + i * 1.7) * s, P = []; for (let k = 0; k <= 7; k++) { const a = -k / 7 * 6.2832; P.push([[x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x, y + 2.5 * s, z]]); } m.grid(P, () => [col, 11]); } }); }
  const cyl = (m, x, y0, y1, z, r, col, n = 10, cap = true) => { const P = []; for (let k = 0; k <= n; k++) { const a = -k / n * 6.2832, q = [x + Math.cos(a) * r, y0, z + Math.sin(a) * r], t = [q[0], y1, q[2]]; P.push([q, t]); } m.grid(P, () => [col, 0]); if (cap) { const T = []; for (let k = 0; k <= n; k++) { const a = -k / n * 6.2832; T.push([[x + Math.cos(a) * r, y1, z + Math.sin(a) * r], [x, y1 + r * .28, z]]); } m.grid(T, () => [col, 0]); } };

  // Buildings ---------------------------------------------------------------------------
  // what you see most from above: plant, ducts, stairs, skylights, helipads, roof signs
  function roof(m, g, x0, x1, z0, z1, y, cx, cz, w, d, own, rim = 0x8a8580, k0 = 0) {
    if (w < 8 || d < 8) return; const px = () => rr(x0 + 2.5, x1 - 2.5), pz = () => rr(z0 + 2.5, z1 - 2.5);
    for (const [a, b, c, e] of [[x0, x1, z0, z0 + .4], [x0, x1, z1 - .4, z1], [x0, x0 + .4, z0, z1], [x1 - .4, x1, z0, z1]]) m.box((a + b) / 2, y, (c + e) / 2, b - a, .7, e - c, rim);
    const n = 2 + Math.floor(w * d / 130), small = []; for (let i = 0; i < n; i++) { const x = px(), z = pz(), k = R(); small.push(k < .55 ? { x, z, t: 0 } : k < .8 ? { x, z, t: 1, L: rr(3, Math.min(8, w * .4)) } : { x, z, t: 2, h: rr(.8, 1.6) }); }
    const sx = px(), sz = pz();
    // every thing gets a free spot: the big one below first, then the stairs, then the small ones; what does not fit is left out
    const used = [], fits = (x, z, a, b) => x - a > x0 + .7 && x + a < x1 - .7 && z - b > z0 + .7 && z + b < z1 - .7 && !used.some(u => Math.abs(u[0] - x) < u[2] + a + .45 && Math.abs(u[1] - z) < u[3] + b + .45), take = (x, z, a, b) => { used.push([x, z, a, b]); return [x, z]; };
    let own2 = Math.floor(Math.abs(sx * 977 + sz * 613)) + 1; const r2 = () => (own2 = own2 * 16807 % 2147483647) / 2147483647, spin = [r2(), r2(), r2()], spot = (x, z, a, b) => { for (let i = 0; i < 30; i++) { if (fits(x, z, a, b)) return take(x, z, a, b); x = x0 + .8 + a + r2() * (x1 - x0 - 1.6 - 2 * a); z = z0 + .8 + b + r2() * (z1 - z0 - 1.6 - 2 * b); } return null; };
    const k = R(); if (k < .3 && w > 14 && d > 14) take(cx, cz - d * .18, 4.8, 2.5); else if (k < .42 && w > 18 && d > 18) take(cx, cz, 5.5, 5.5); else if (k < .6 && w > 12 && !own) take(cx, z1 - 1.3, 5.7, .6);
    if (k < .3 && w > 14 && d > 14) for (let i = -1; i < 2; i++) { const X = cx + i * 3.4, Z = cz - d * .18; m.box(X, y, Z, 2.8, .35, 5, 0x3a3c40); m.box(X, y + .35, Z, 2.4, .04, 4.6, [0x9fd0ff, 0xffd9a0, 0xffd9a0][i + 1], i ? 2 : 0); if (i) g.glow(X, y + .5, Z, 4, 5, [1, .7, .4], .35); }
    else if (k < .42 && w > 18 && d > 18) { m.box(cx, y, cz, 11, .25, 11, 0x3c3e44); for (const q of [-1.6, 1.6]) m.flat(cx + q - .3, cx + q + .3, cz - 2.4, cz + 2.4, y + .28, 0xe8e4dc); m.flat(cx - 1.6, cx + 1.6, cz - .3, cz + .3, y + .28, 0xe8e4dc); for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { m.box(cx + a, y + .25, cz + b, .3, .2, .3, 0xff3040, 2); g.glow(cx + a, y + .5, cz + b, 1.8, 1.8, [1, .1, .15], .7); } }
    else if (k < .6 && w > 12 && own) { R(); R(); } // your home and buildings with their own name get no shop sign on the roof
    else if (k < .6 && w > 12) { const q = Math.floor(R() * 3), C = [0xff3d6e, 0x27d6d0, 0xffa030][q]; m.box(cx, y, z1 - 1.4, .2, 3, .2, 0x2a2a2e); m.box(cx - 4, y, z1 - 1.4, .2, 3, .2, 0x2a2a2e); m.box(cx + 4, y, z1 - 1.4, .2, 3, .2, 0x2a2a2e); R(); sign(m, k0 || ad(1 + Math.floor(R() * 15)), cx, y + 1.6, z1 - 1.2, 11, 1.9, 0, 1); m.box(cx, y + 1.6, z1 - 1.32, 11, 1.9, .1, 0x1d1e22); m.box(cx, y + 1.5, z1 - 1.35, 11.3, .1, .2, C, 2); m.box(cx, y + 3.55, z1 - 1.35, 11.3, .1, .2, C, 2); g.glow(cx, y + .1, z1 - 2.4, 8, 4, GFX.hex(C), .6); }
    const st = spot(sx, sz, 1.7, 1.4); if (st) { const [x, z] = st; m.box(x, y, z, 3, 2.6, 2.4, 0x77726e); m.box(x, y + 2.6, z, 3.3, .15, 2.7, 0x4a4a50); m.box(x + 1.55, y + 2, z, .1, .2, .4, 0xffc98a, 2); g.glow(x + 2.4, y + .06, z, 2.6, 2.6, [1, .62, .3], .5); }
    // now and then a wooden water tank, or a small garden with a deck
    const ex = r2(); if (ex < .11 && !own) { const p = spot(cx, cz, 1.7, 1.7); if (p) { const [x, z] = p; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(x + a * .95, y, z + b * .95, .16, 1.6, .16, 0x3a3630); cyl(m, x, y + 1.5, y + 3.7, z, 1.45, 0x7a5a40, 12, false); for (const h of [1.9, 2.7, 3.4]) cyl(m, x, y + h, y + h + .08, z, 1.48, 0x2e2a26, 12, false); const T = []; for (let k = 0; k <= 12; k++) { const a = -k / 12 * 6.2832; T.push([[x + Math.cos(a) * 1.65, y + 3.65, z + Math.sin(a) * 1.65], [x, y + 4.6, z]]); } m.grid(T, () => [0x54483e, 0]); } }
    else if (ex > .85 && w > 13 && d > 13) { const p = spot(cx, cz, 3, 2.2); if (p) { const [x, z] = p; m.box(x, y, z, 5.6, .1, 4, 0x9a7650); for (const [a, b, c, e] of [[0, -1.75, 5.6, .6], [-2.5, .2, .6, 3.3]]) { m.box(x + a, y, z + b, c, .55, e, 0x6e6258); m.box(x + a, y + .5, z + b, c - .1, .55, e - .1, pick(LEAF), 11); } m.box(x + .6, y + .1, z + .4, 1.3, .55, .8, 0xd8d0c2); m.box(x + .6, y + .1, z + 1.25, 1.3, .3, .35, 0xb98a58); m.box(x + .6, y + .1, z - .45, 1.3, .3, .35, 0xb98a58); } }
    for (const q of small) { const a = q.t === 1 ? q.L / 2 + .2 : q.t ? .25 : .95, p = spot(q.x, q.z, a, q.t === 1 ? .35 : q.t ? .25 : .75); if (!p) continue; const [x, z] = p; if (q.t === 2) m.box(x, y, z, .5, q.h, .5, 0x6a6c70); else if (q.t) { const e = x - .15; m.box(e, y + .3, z, q.L, .6, .6, 0x7d8082); m.box(e + q.L / 2, y, z, .7, .9, .7, 0x7d8082); } else { m.box(x, y, z, 1.9, 1.1, 1.5, 0x9a9c9e); for (let q = -.5; q < .6; q += .33) m.flat(x + q, x + q + .16, z - .55, z + .55, y + 1.12, 0x1c1c20); } }
  }
  function building(m, g, w, d, h, opt = {}) {
    const cx = 0, cz = 0, x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, col = opt.col || pick(walls), rf = pick(roofs), rim = opt.plain ? 0x8a8580 : pick(rims), own = opt.sign != null || opt.plain, k0 = opt.k || 0;
    m.box(cx, 0, cz, w, h, d, col, 1, rf);
    // the edge of the roof: plain, or with a second band below it
    m.box(cx, h, cz, w + .4, .6, d + .4, rim, 0, rf); m.box(cx, h + .6, cz, w - 1, .02, d - 1, rf, 0, rf); if (!opt.plain && R() < .4) m.box(cx, h - .75, cz, w + .22, .3, d + .22, rim);
    // some tall buildings step back at the top, with green on the terrace
    const back = opt.plain ? 1 : R(); if (back < .3 && h > 15 && w > 15.5 && d > 15.5) { const W2 = w - 6.4, D2 = d - 6.4, h2 = 7.1, y = h + .62; m.box(0, y, 0, W2, h2, D2, col, 0, rf); /* two floors with their own windows */ for (let f = 0; f < 2; f++) for (const s of [-1, 1]) { for (let x = -W2 / 2 + 1.5; x < W2 / 2 - 1; x += 2.6) { const lit = R() < .4; m.box(x, y + .9 + f * 3.3, s * D2 / 2, 1.5, 1.7, .1, lit ? 0xa87a42 : 0x2a3038, lit ? 2 : 0); } for (let z = -D2 / 2 + 1.5; z < D2 / 2 - 1; z += 2.6) { const lit = R() < .4; m.box(s * W2 / 2, y + .9 + f * 3.3, z, .1, 1.7, 1.5, lit ? 0xa87a42 : 0x2a3038, lit ? 2 : 0); } }
      for (const [a, b, c, e] of [[0, z0 + .35, w, .5], [0, z1 - .35, w, .5], [x0 + .35, 0, .5, d], [x1 - .35, 0, .5, d]]) m.box(a, y, b, c - .2, .7, e - .2, rim); for (const s of [-1, 1]) { m.box(rr(-W2 / 3, W2 / 3), y, s * (d / 2 - 1.5), rr(3, 6), .9, .9, pick(LEAF), 11); m.box(s * (w / 2 - 1.5), y, rr(-D2 / 4, D2 / 4), .9, .9, rr(2, 5), pick(LEAF), 11); }
      m.box(0, y + h2, 0, W2 + .4, .5, D2 + .4, rim, 0, rf); roof(m, g, -W2 / 2, W2 / 2, -D2 / 2, D2 / 2, y + h2 + .52, 0, 0, W2, D2, own, rim, k0); }
    else roof(m, g, x0, x1, z0, z1, h + .62, cx, cz, w, d, own, rim, k0);
    // awnings over the shops, and balconies in front of some of the windows
    if (!opt.plain) for (const [nx, nz] of opt.faces || []) { const fw = nx ? d : w, P = (u, y, o) => nz ? [nz * u, y, nz * (d / 2 + o)] : [nx * (w / 2 + o), y, -nx * u];
      if (R() < .55) { const [a, b] = pick(AWN), n = Math.floor(fw / 4); for (let i = 0; i < n; i++) { if (R() < .3) continue; const u0 = -fw / 2 + i * 4 + .35, k = 6; for (let q = 0; q < k; q++) { const u = u0 + q * 3.3 / k, v = u + 3.3 / k, c = q % 2 ? a : b; m.quad(P(u, 2.75, 1.25), P(v, 2.75, 1.25), P(v, 3.3, .06), P(u, 3.3, .06), c, 0); m.quad(P(u, 2.5, 1.25), P(v, 2.5, 1.25), P(v, 2.75, 1.25), P(u, 2.75, 1.25), c, 0); } } }
      if (nz > 0 && h > 11 && R() < .34) { const n = Math.floor(fw / 3.1), rail = pick([0x2a2d32, 0xd8d4ca, 0x8fa6ac, 0x6a4a34]), c1 = 1 + Math.floor(R() * Math.max(1, n - 3)), two = R() < .6; for (const c of two ? [c1, n - 1 - c1] : [c1]) for (let f = 0; 3.8 + f * 3.3 + 3 < h; f++) { const x = x0 + (c + .5) * 3.1, y = 3.8 + f * 3.3 + .38; m.box(x, y, z1 + .55, 2.3, .14, 1.1, rim); m.box(x, y + .95, z1 + 1.06, 2.3, .07, .07, rail); m.box(x, y + .2, z1 + 1.06, 2.2, .68, .03, rail); for (const s of [-1, 1]) m.box(x + s * 1.12, y + .14, z1 + .55, .06, .88, 1.06, rail); } } }
    for (const [nx, nz] of opt.faces || []) {
      const fw = nx ? d : w, px = nx > 0 ? x1 + .12 : nx < 0 ? x0 - .12 : cx, pz = nz > 0 ? z1 + .12 : nz < 0 ? z0 - .12 : cz;
      if (opt.sign != null || R() < .5) { const sw = Math.min(fw - 2, 13), k = opt.sign != null ? opt.sign : k0 || ad(1 + Math.floor(R() * 15)); sign(m, k, px, 4.1, pz, sw, sw * .17, nx, nz); g.glow(px + nx * 3, .22, pz + nz * 3, nx ? 4 : sw * .6, nz ? 4 : sw * .6, GFX.hex([0xffb04a, 0xff4f7e, 0x19b5c5][k % 3]), .5); }
      if (R() < .45 && h > 11) { const o = (fw / 2 - 1.2) * pick([-1, 1]), bx = px + (nz ? o : nx * .7), bz = pz + (nx ? o : nz * .7), c = pick([0xff4f7e, 0x35e0d0, 0xffc531, 0xff7a3d]); m.box(bx, 5, bz, nz ? .5 : 1.5, 6, nx ? .5 : 1.5, 0x141418); for (let k = 0; k < 3; k++) m.box(bx, 5.4 + k * 1.9, bz, nz ? .62 : 1.2, 1.4, nx ? .62 : 1.2, c, 2); }
    }
  }
  function house(L, w, d) {
    const m = L.c, wall = pick([0xd8cdb8, 0xc2a98a, 0xb7c0bd, 0xcfa58c, 0x9fb0b4, 0xd9d2c4, 0xa98f7a, 0xe6e2d8, 0xd8c078, 0x9aac8c, 0x8a5244, 0x7d8ea0, 0xc9b2a6]), modern = R() < .13, rf = modern ? pick([0x55585c, 0x6e685e, 0x44474c]) : pick([0x7a3f34, 0x4d4a50, 0x5a4a40, 0x6b3a34, 0x3e4650, 0x8e5236, 0x4a5a50, 0x6d6a66]), H = rr(3, 3.6), two = R() < .35, h = two ? H * 1.8 : H, t = modern ? 0x3a3d42 : 0xe8e2d6, wing = L.wing && !modern, o = .55, rh = h + rr(2, 2.8);
    m.box(0, 0, 0, w, h, d, wall); const hipped = R() < .4, hip = hipped ? 2.4 : -.05, top = z => h + (rh - h) * (1 - Math.max(0, Math.abs(z) - .08) / (d / 2 + o - .08)); // how high the roof is, z metres from the ridge
    if (modern) { // a flat roof with a dark edge, a wooden part of the wall and a taller block
      m.box(0, h, 0, w + 1, .35, d + 1, t, 0, rf); m.box(-w * .24, 0, d / 2 + .02, w * .3, h, .1, 0x9a6f48); const bw = w * .42; m.box(-w * .2, h + .35, -d * .08, bw, 1.9, d * .55, wall); m.box(-w * .2, h + 2.25, -d * .08, bw + .6, .25, d * .55 + .6, t, 0, rf); m.box(-w * .2, h + .85, -d * .08 + d * .275, bw * .7, .9, .1, 0xffcf88, 2); }
    else { m.fr(-w / 2 - o, w / 2 + o, -d / 2 - o, d / 2 + o, h, -w / 2 - o + hip + .05, w / 2 + o - hip - .05, -.08, .08, rh, rf); for (const s of [-1, 1]) m.box(0, h - .14, s * (d / 2 + o), w + 1.1, .16, .1, t); if (R() < .7) { m.box(w * .28, h + .6, -d * .2, .8, rh - h + .5, .8, 0x8a5a4a); m.box(w * .28, rh + 1.1, -d * .2, 1, .14, 1, 0x5a4a44); } }
    // a slope of the roof as a surface: from x a to b, z c (upper) to e (lower), a little above the tiles
    const slab = (a, b, c, e, col, up = .07, mt = 0) => { const s = Math.sign(e), A = [a, top(e) + up, e], B = [b, top(e) + up, e], C = [b, top(c) + up, c], D = [a, top(c) + up, c]; s > 0 ? m.quad(A, B, C, D, col, mt) : m.quad(B, A, D, C, col, mt); };
    const deco = R(); if (!modern) { if (deco < .24) { for (let i = 0; i < 5; i++) { const x = -w / 2 + (hipped ? 2.9 : .9) + i * 1.75; if (x + 1.65 > w * .28 - .8) break; for (const [c, e] of [[-d * .1, -d * .24], [-d * .26, -d * .4]]) { slab(x, x + 1.65, c * (d > 9 ? 1 : .98), e, 0x8a949e, .1); slab(x + .06, x + 1.59, c - .06, e + .06, 0x14233f, .13); } } } // solar panels at the back
      else if (deco < .5) for (const x of w > 12 ? [-w * .27, w * .04] : [-w * .2]) { const z = d * .24, y = top(z + .9); m.box(x, y - .1, z, 1.7, 1.35, 1.8, wall); m.box(x, y + .15, z + .9, 1.1, .85, .1, R() < .5 ? 0xffcf88 : 0x2a3038, R() < .5 ? 2 : 0); m.fr(x - 1.1, x + 1.1, z - 1.4, z + 1.15, y + 1.25, x - .05, x + .05, z - 1.4, z + 1.15, y + 2, rf); } // dormers
      else if (deco < .68) for (const x of [-w * .25, 0]) { slab(x - .5, x + .5, d * .12, d * .3, t, .06); slab(x - .4, x + .4, d * .12 + .1, d * .3 - .1, 0x9fc0d0, .1); } } // skylights
    const win = (x, y, z, W2, side) => { const lit = R() < .55; side ? m.box(x, y, z, .12, 1.3, W2, lit ? 0xffcf88 : 0x2a3038, lit ? 2 : 0) : m.box(x, y, z, W2, 1.3, .12, lit ? 0xffcf88 : 0x2a3038, lit ? 2 : 0); if (!side) m.box(x, y - .18, z, W2 + .3, .15, .3, t); };
    for (let f = 0; f < (two ? 2 : 1); f++) { const y = 1.1 + f * H * .92; win(-w * .3, y, d / 2, 1.7); if (f) win(w * .02, y, d / 2, 1.2); win(-w * .25, y, -d / 2, 1.8); win(w * .22, y, -d / 2, 1.6); win(-w / 2, y, d * .15, 1.6, 1); win(w / 2, y, -d * .15, 1.6, 1); }
    const gz = d / 2 + (wing ? 1.7 : 0), gx = w * .33; if (wing) { m.box(gx, 0, d / 2 + .8, 3.7, H - .1, 1.8, wall); m.fr(gx - 2.3, gx + 2.3, d / 2 - 2.6, d / 2 + 2.1, H - .1, gx - .06, gx + .06, d / 2 - 2.6, d / 2 + 2.1, H + 1.5, rf); } // the garage comes forward, with a gable of its own
    m.box(0, .1, d / 2, 1.1, 2.1, .14, pick([0x7a2f2f, 0x2f4f5a, 0x4a3a2a, 0x3f6a4c, 0xc0922f])); m.box(0, 0, d / 2 + .7, 2, .16, 1.4, t); m.box(gx, 0, gz, 2.9, 2.3, .16, t); for (let i = 1; i < 4; i++) m.box(gx, i * .55, gz + .06, 2.8, .05, .12, 0xa8a294);
    if (R() < .45) { m.box(0, 2.45, d / 2 + .95, 2.7, .16, 1.9, modern ? t : rf); for (const s of [-1, 1]) m.box(s * 1.2, 0, d / 2 + 1.75, .13, 2.45, .13, t); } // a porch
    if (!modern && R() < .45) { const c = pick([0x2f4f5a, 0x3f5a46, 0x7a3a34, 0x4a4038]); for (const s of [-1, 1]) m.box(-w * .3 + s * 1.12, 1.05, d / 2, .42, 1.4, .12, c); } // shutters
    if (R() < .5) { m.box(-w * .3, 0, d / 2 + .6, 3, .55, .8, pick(LEAF), 11); if (R() < .5) for (let i = 0; i < 5; i++) m.box(-w * .3 - 1.2 + i * .6, .5, d / 2 + .72, .22, .16, .22, [0xe8485c, 0xf6c83a, 0xf4f0ea][i % 3]); } // plants under the window L.g.glow(0, .03, d / 2 + 2, 3, 2.4, [1, .66, .34], .4);
    const F = d / 2 + (L.front || 7.2); L.s.flat(w * .33 - 1.6, w * .33 + 1.6, d / 2, F, -.012, 0x9a9690); L.s.flat(-.6, .6, d / 2 + 1.4, F, -.012, 0xb0a898);
    if (R() < .55) for (const s of [-1, 1]) { m.box(s * (w / 2 + 2.9), 0, -1, .7, 1.1, d + 5, pick(LEAF), 11); }
    if (R() < .5) { L.s.flat(-w * .38, w * .1, -d / 2 - 3, -d / 2, -.012, 0xa69a8a); if (R() < .6) { m.box(-w * .2, .62, -d / 2 - 1.6, 1.5, .08, .9, 0x9a7650); for (const s of [-1, 1]) { m.box(-w * .2 + s * .6, 0, -d / 2 - 1.6, .08, .62, .7, 0x5a4634); m.box(-w * .2, .38, -d / 2 - 1.6 + s * .75, 1.4, .06, .3, 0x9a7650); } } } // a terrace with a table
    const by = -d / 2 - 5.5; const wet = R() < .28; if (wet && L.farm) ; /* no pools upstate */ else if (wet) { m.box(-1, -.1, by, 7, .25, 4.2, 0xcfc8ba); m.box(-1, .15, by, 6.2, .03, 3.4, 0x36b8d0, 2); L.g.glow(-1, .3, by, 5, 4, [.1, .6, .75], .3); } else if (R() < .5) { const u = rr(-3, 3); if (L.shed) L.shed(u, by); } // furnish() puts the shed there
  }
  function warehouse(L, w, d, h) {
    const m = L.c, col = pick([0x7f8c92, 0x94836f, 0x6d7f86, 0x9a5a48, 0x5f7a72, 0xa39a86]), rf = pick([0x8a9094, 0x5f7c8a, 0x9a5f4a, 0x6f8a78, 0x767c80]); m.box(0, 0, 0, w, h, d, col, 0, rf); for (let x = -w / 2 + 1.2; x < w / 2; x += 2.4) { m.box(x, 0, d / 2 + .05, .12, h, .12, 0x55585c); }
    m.fr(-w / 2 - .3, w / 2 + .3, -d / 2 - .3, d / 2 + .3, h, -w / 2 - .3, w / 2 + .3, -.3, .3, h + 2.6, rf); const n = Math.max(1, Math.floor(w / 9)); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n; for (const s of [-1, 1]) { const a = s * d * .37, b = s * d * .17, Y = z => h + 2.6 * (1 - (Math.abs(z) - .3) / (d / 2)) + .09, y0 = Y(a), y1 = Y(b); m.quad(...(s > 0 ? [[x - 1.3, y0, a], [x + 1.3, y0, a], [x + 1.3, y1, b], [x - 1.3, y1, b]] : [[x + 1.3, y0, a], [x - 1.3, y0, a], [x - 1.3, y1, b], [x + 1.3, y1, b]]), 0xffdc9c, 2); } m.box(x, 0, d / 2, Math.min(5, w / n - 1.4), 4.2, .2, pick([0x3a4248, 0x9a3a2c, 0x2f5a6a])); m.box(x, 4.8, d / 2 + .3, .8, .25, .5, 0xffcf88, 2); L.g.glow(x, .03, d / 2 + 4, 6, 6, [1, .7, .4], .45); }
    { // ribs across the roof, vents on the ridge, sometimes solar panels or a second colour along the wall, and canopies over the doors
      const Y = z => h + 2.6 * (1 - (Math.abs(z) - .3) / (d / 2)) + .05, dark = pick([0x5c6266, 0x6a5a4e, 0x4e5a60]); for (let x = -w / 2 + 1.5; x < w / 2; x += 3) for (const s of [-1, 1]) { const q = [[x - .06, Y(s * d / 2), s * d / 2], [x + .06, Y(s * d / 2), s * d / 2], [x + .06, Y(.3), s * .3], [x - .06, Y(.3), s * .3]]; m.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), dark, 0); }
      for (let x = -w / 2 + 4; x < w / 2 - 3; x += rr(7, 11)) { cyl(m, x, h + 2.4, h + 3.3, 0, .55, 0xb4b9bd, 10); } if (R() < .45) m.box(0, h - 1.1, 0, w + .12, .7, d + .12, pick([0xc98a2c, 0x2f5a6a, 0x9a3a2c, 0xd8d4ca]));
      if (R() < .3) for (let x = -w / 2 + 3; x < w / 2 - 6; x += 2.4) { const q = [[x, Y(-d * .33) + .1, -d * .33], [x + 2.2, Y(-d * .33) + .1, -d * .33], [x + 2.2, Y(-d * .1) + .1, -d * .1], [x, Y(-d * .1) + .1, -d * .1]]; m.quad(q[1], q[0], q[3], q[2], 0x14233f, 0); }
      if (R() < .6) for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n, W2 = Math.min(5, w / n - 1.4) + .8; m.box(x, 4.35, d / 2 + .9, W2, .16, 1.8, dark); } }
    if (R() < .5) sign(m, ad(1 + Math.floor(R() * 15)), 0, h - 2.2, d / 2 + .16, Math.min(12, w - 4), 1.9, 0, 1);
  }
  const BOX = [0xb8482e, 0x2f6f96, 0xc98a2c, 0x3f7f5c, 0x9aa0a6, 0x7a3a5a, 0xd0c8b8];
  function stack(L, n) { const m = L.c; for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 3.1, k = 1 + Math.floor(R() * 3); for (let y = 0; y < k; y++) { const c = pick(BOX); m.box(0, y * 2.8, z, 12, 2.7, 2.7, c); for (let x = -5; x < 6; x += 2) m.box(x, y * 2.8 + 2.7, z, .12, .03, 2.5, 0x2a2a2e); } } }
  function crane(L) { const m = L.c, c = 0xd08a1c; for (const x of [-7, 7]) for (const z of [-5, 5]) m.box(x, 0, z, 1, 22, 1, c); for (const x of [-7, 7]) { m.box(x, 21, 0, 1, 1.2, 11, c); m.box(x, 9, 0, .8, .8, 10, c); } m.box(0, 22, 0, 16, 1.2, 1.2, c); for (const x of [-2.2, 2.2]) m.box(x, 22.4, -16, 1, 1.2, 62, c); for (let z = -46; z < 15; z += 5) m.box(0, 22.6, z, 4.6, .5, .5, c); m.box(0, 19.4, -24, 3.6, 2.6, 3, 0xe8e2d6); m.box(0, 12, -24, .15, 8, .15, 0x22242a); m.box(0, 9.4, -24, 2.6, 2.6, 12, pick(BOX)); for (const z of [-46, 14]) { m.box(0, 23.6, z, .5, .5, .5, 0xff3040, 2); L.g.glow(0, 23.8, z, 3, 3, [1, .1, .15], .6); } L.g.glow(0, .1, 0, 16, 12, [1, .75, .45], .5); }
  function barn(L) {
    const m = L.c, red = pick([0x8a2f26, 0x7a3a2c, 0x9a4030, 0x6f6a62]); L.s.flat(-24, 24, -18, 26, -.025, 0x7d6a48); const B = (x, z, w, d, h, c) => { m.box(x, 0, z, w, h, d, c); const g = (a, b, y0, y1) => m.fr(x - w / 2 - .5, x + w / 2 + .5, z - a, z + a, y0, x - w / 2 - .5, x + w / 2 + .5, z - b, z + b, y1, 0x5a5d62); g(d / 2 + .6, d * .3, h, h + 2.6); g(d * .3, .15, h + 2.6, h + 4); };
    B(-8, -4, 20, 13, 5.5, red); m.box(-8, 0, 2.55, 5, 4.4, .2, 0xe8e2d6); m.box(-8, .3, 2.62, 4.4, 3.8, .2, red); m.box(-8, 5, 2.7, .7, .3, .5, 0xffcf88, 2); L.g.glow(-8, 0, 7, 9, 7, [1, .68, .36], .5); cyl(m, 7, 0, 11, -8, 2.6, 0xa9adb2); cyl(m, 13, 0, 8.5, -6, 2.2, 0xb8bcc0);
    const hs = { s: L.s, c: new GFX.Mesh(), g: new GFX.Mesh(), farm: 1 }; house(hs, 11, 9); for (const [k, src] of [['c', hs.c], ['g', hs.g]]) { const v = src.v; for (let i = 0; i < v.length; i += 14) { v[i] += 13; v[i + 2] += 8; } for (let i = 0; i < v.length; i++) L[k].v.push(v[i]); }
    for (let i = 0; i < 5; i++) ITEMS.bake(m, i % 3 === 2 ? 'baleB' : 'bale', -20 + i * 2.5, 13 + (i % 2) * 2.4, .3 + i * .5);
  }
  function rampMesh(m, { x, z, h, len, wid, ht }) {
    const f = [Math.cos(h), Math.sin(h)], s = [-f[1], f[0]], P = (a, b, y) => [x + f[0] * a + s[0] * b, y, z + f[1] * a + s[1] * b], L = len / 2, w = wid / 2;
    m.quad(P(-L, w, .05), P(L, w, ht), P(L, -w, ht), P(-L, -w, .05), 0xb58a1c, 0);
    for (let k = 0; k < 3; k++) { const a = -L + len * (.2 + k * .27), b = a + .8, y = q => .08 + (ht) * (q + L) / len; m.quad(P(a, w * .8, y(a)), P(b, w * .8, y(b)), P(b, -w * .8, y(b)), P(a, -w * .8, y(a)), 0x2a1a3a, 4); }
    m.quad(P(L, w, 0), P(L, -w, 0), P(L, -w, ht), P(L, w, ht), 0xc4563a, 0);
    m.quad(P(-L, w, 0), P(L, w, 0), P(L, w, ht), P(-L, w, .05), 0xd97a3a, 0); m.quad(P(L, -w, 0), P(-L, -w, 0), P(-L, -w, .05), P(L, -w, ht), 0xd97a3a, 0);
  }
  function ramp(x, z, h, len, wid, ht, name) { const r = { x, z, h, len, wid, ht, name, id: ramps.length }; ramps.push(r); add(x, z, ({ c }) => rampMesh(c, r)); }
  function ground(x, z, y0 = 0) { let g = y0; for (const r of ramps) { const dx = x - r.x, dz = z - r.z; if (dx * dx + dz * dz > 150) continue; const f = Math.cos(r.h), s = Math.sin(r.h), a = dx * f + dz * s, b = -dx * s + dz * f; if (Math.abs(a) < r.len / 2 && Math.abs(b) < r.wid / 2) g = Math.max(g, r.ht * (a + r.len / 2) / r.len); } if (g === 0) for (const w of works) if (inHole(w, x, z)) return -.5; return g; }

  // Ways in: driveways, doors, gates and passages. Nothing may stand in them: no lamp, tree, parked car or side item. A way runs from (x, z)
  // in direction h for l metres and is w wide to both sides
  const ways = new Map(), way = (x, z, h, l, w, kind) => { const q = { x, z, c: Math.cos(h), s: Math.sin(h), l, w, kind }, S = new Set(); for (let d = 0; d <= l; d += 5) for (const [i, j] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) S.add(gk(Math.floor((x + q.c * d + i) / 50) + 8, Math.floor((z + q.s * d + j) / 50) + 8)); for (const k of S) { const g = ways.get(k); g ? g.push(q) : ways.set(k, [q]); } };
  const onWay = (x, z, r) => (ways.get(gk(Math.floor(x / 50) + 8, Math.floor(z / 50) + 8)) || none).some(q => { const a = x - q.x, b = z - q.z, u = a * q.c + b * q.s, v = Math.abs(-a * q.s + b * q.c); return u > -r && u < q.l + r && v < q.w + r; }) || gates.some(g => hyp(g.x - x, g.z - z) < 7 + r) || !!loc.gate && hyp(loc.gate.x - x, loc.gate.z - z) < 7 + r;

  // Plots: nothing overlaps a road, the water or another plot ----------------------------
  const plots = new Map(), PC = 50;
  const corners = p => { const c = Math.cos(p.a), s = Math.sin(p.a), o = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) o.push([p.x + c * i * p.hx - s * j * p.hz, p.z + s * i * p.hx + c * j * p.hz]); return o; };
  const sat = (p, q) => { for (const a of [p.a, p.a + Math.PI / 2, q.a, q.a + Math.PI / 2]) { const c = Math.cos(a), s = Math.sin(a), r = P => { let lo = 1e9, hi = -1e9; for (const [x, z] of P) { const v = x * c + z * s; lo = Math.min(lo, v); hi = Math.max(hi, v); } return [lo, hi]; }, A = r(p.c), B = r(q.c); if (A[1] <= B[0] + .05 || B[1] <= A[0] + .05) return false; } return true; };
  function claim(x, z, hx, hz, a, road = 4, force, dry) { // dry: only looks whether there is room
    const p = { x, z, hx, hz, a }; p.c = corners(p); 
    const R2 = hyp(hx, hz), i0 = Math.floor((x - R2) / PC), i1 = Math.floor((x + R2) / PC), j0 = Math.floor((z - R2) / PC), j1 = Math.floor((z + R2) / PC); if (!force) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const q of plots.get(gk(i, j)) || none) if (sat(p, q)) return null; // other plots first: that is the quick check
    if (!force) { const pts = [...p.c, [x, z]]; for (let i = 0; i < 4; i++) { const u = p.c[i], v = p.c[(i + 1) % 4], n = Math.ceil(hyp(v[0] - u[0], v[1] - u[1]) / 7); for (let k = 1; k < n; k++) pts.push([u[0] + (v[0] - u[0]) * k / n, u[1] + (v[1] - u[1]) * k / n]); } for (const [X, Z] of pts) if (M.clear(X, Z, road) < road || M.shore(X, Z) < 14 || Math.abs(M.riverDist(X, Z)) < M.RW + 5) return null; }
    if (dry) return p; if (!force && hx < 2.5 && onWay(x, z, hx * .6)) return null; // trees, bushes and bales keep out of driveways
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = gk(i, j), g = plots.get(k); g ? g.push(p) : plots.set(k, [p]); } return p;
  }

  // Streets ----------------------------------------------------------------------------------
  const ASPH = 0x4d4266, WALK = 0x8f82a6, KERB = 0xb3a5c9, WHITE = 0xe9ddf5, YEL = 0xffd98a;
  const quadF = (m, a, b, c, d, y, col, mat) => m.quad([a.x, y, a.z], [b.x, y, b.z], [c.x, y, c.z], [d.x, y, d.z], col, mat); // counter-clockwise seen from above
  // How good the roads are: 1 city, 2 port (the worst), 3 residential, 4 upstate (old and dusty), 5 highway (the best)
  const ROADQ = { city: 1, port: 2, res: 3, farm: 4, green: 1 }, roadQ = e => { if (e.kind === 'hwy') return 5; const n = {}; for (const t of [.2, .5, .8]) { const p = M.at(e, e.len * t), z = ROADQ[M.zoneAt(p.x, p.z)] || 1; n[z] = (n[z] || 0) + 1; } return +Object.keys(n).sort((a, b) => n[b] - n[a])[0]; };
  // What changes gradually along a road: how light it is (.5 is normal) and how dusty. Every crossing gets the average of the roads that meet there, and each road blends into it
  const LOOK = { 1: [.5, 0], 2: [.43, 0], 3: [.55, 0], 4: [.68, 1], 5: [.43, 0] }, mean = (l, n = l.length || 1) => [0, 1].map(i => l.reduce((o, v) => o + v[i], 0) / n), lookN = new Map(), ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const nodeLook = i => { if (!lookN.has(i)) lookN.set(i, mean(M.nodes[i].arms.map(h => LOOK[roadQ(h.e)]))); return lookN.get(i); };
  const lookAt = (e, s) => { const own = e.kind === 'hwy' ? LOOK[5] : mean([-30, -15, 0, 15, 30].map(d => { const p = M.at(e, Math.max(0, Math.min(e.len, s + d))); return LOOK[ROADQ[M.zoneAt(p.x, p.z)] || 1]; })), L = e.s1 - e.s0, R = Math.min(45, L * .45), a = 1 - ease((s - e.s0) / R), b = 1 - ease((e.s1 - s) / R), A = nodeLook(e.a), B = nodeLook(e.b), k = Math.max(0, 1 - a - b); return [...[0, 1].map(i => own[i] * k + A[i] * a + B[i] * b), ease(Math.min(s - e.s0, e.s1 - s) / Math.min(16, L * .4))]; };
  function roadPiece(m, e, a, b, o0, o1, y) {
    const P = [[a, o1], [b, o1], [b, o0], [a, o0]], v = m.v, n = v.length, A = lookAt(e, a), B = lookAt(e, b); m.quad(...P.map(([s, o]) => { const p = M.at(e, s, o); return [p.x, y, p.z]; }), 0, 8, P.map(([s, o]) => [s - e.s0, o]), [-roadQ(e) - (e.s1 - e.s0) / 10000, e.w + e.id % 61 * 100]);
    for (let i = 0; i < 6; i++) { const c = [A, B, B, A, B, A][i]; for (let k = 0; k < 3; k++) v[n + i * 14 + 6 + k] = c[k]; }
  }
  function strip(e, s0, s1, o0, o1, y, col, mat, step = 8) { const n = Math.max(1, Math.round((s1 - s0) / step)); for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, m = M.at(e, (a + b) / 2, 0); add(m.x, m.z, C => mat === 8 ? roadPiece(C.s, e, a, b, o0, o1, y) : quadF(C.s, M.at(e, a, o1), M.at(e, b, o1), M.at(e, b, o0), M.at(e, a, o0), y, col, mat)); } }
  function streets() {
    for (const e of M.edges) {
      const mid = M.at(e, e.len / 2), hw = e.kind === 'hwy', lane = e.kind === 'lane'; strip(e, 0, e.len, -e.w, e.w, 0, lane ? 0x5a5160 : ASPH, 8);
      // pavements with a raised kerb
      for (const sd of [-1, 1]) { const k = sd > 0 ? 'r' : 'l', a = e.trim[0][k], b = e.len - e.trim[1][k], n = Math.max(1, Math.round((b - a) / 8)); for (let i = 0; i < n; i++) { const s0 = a + (b - a) * i / n, s1 = a + (b - a) * (i + 1) / n, c = M.at(e, (s0 + s1) / 2, sd * (e.w + 2)), w = M.swOf(e, c.x, c.z); if (!w) { if (!hw && !lane) continue; continue; }
        add(c.x, c.z, C => { const P = (s, o) => M.at(e, s, sd * o), q = (o0, o1, y, col, mt) => sd > 0 ? quadF(C.s, P(s0, o1), P(s1, o1), P(s1, o0), P(s0, o0), y, col, mt) : quadF(C.s, P(s0, o0), P(s1, o0), P(s1, o1), P(s0, o1), y, col, mt); q(e.w + .45, e.w + w, .16, WALK, 4); q(e.w, e.w + .45, .17, KERB, 4); const A = P(s0, e.w), B = P(s1, e.w); C.s.quad(...(sd > 0 ? [[B.x, 0, B.z], [A.x, 0, A.z], [A.x, .17, A.z], [B.x, .17, B.z]] : [[A.x, 0, A.z], [B.x, 0, B.z], [B.x, .17, B.z], [A.x, .17, A.z]]), 0x9a8fb0, 0); }); } }
      // paint
      const s0 = e.s0 + 1, s1 = e.s1 - 1, dash = (o, len, gap, w, col) => { for (let s = s0 + 4; s < s1 - len; s += len + gap) strip(e, s, s + len, o - w / 2, o + w / 2, .03, col, 4, 20); };
      if (hw) { for (const o of [-.35, .35]) strip(e, s0, s1, o - .13, o + .13, .03, YEL, 4, 12); for (const o of [-6, 6]) dash(o, 4, 8, .22, WHITE); for (const o of [-11.2, 11.2]) strip(e, s0, s1, o - .13, o + .13, .03, WHITE, 4, 12); }
      else if (e.kind === 'main') { for (const o of [-.25, .25]) strip(e, s0, s1, o - .1, o + .1, .03, YEL, 4, 12); } else if (e.kind === 'st') dash(0, 3, 3.5, .26, YEL); else if (lane) dash(0, 3, 9, .2, 0xd8cfae);
      // lamps, trees, parked cars, street furniture
      const every = hw ? 46 : 32; let n = 0; if (!lane) for (let s = e.s0 + 8; s < e.s1 - 4; s += every / 2) { const sd = n++ % 2 ? 1 : -1, o = sd * (e.w + (hw ? 1.4 : .9)), p0 = M.at(e, s, o), p = [0, 2.5, -2.5, 4.5, -4.5, 7, -7, 10].map(d => M.at(e, Math.max(e.s0 + 4, Math.min(e.s1 - 4, s + d)), o)).find(q => !onWay(q.x, q.z, .5)), z = M.zoneAt(p0.x, p0.z); if (!p) continue; if (z === 'farm' && !hw || (z === 'farm' && n % 3)) continue; const h = p.h - sd * Math.PI / 2, dx = Math.cos(h), dz = Math.sin(h); prop({ t: 'lamp', x: p.x, z: p.z, h, lx: p.x + dx * 2, lz: p.z + dz * 2 }); add(p.x, p.z, C => C.g.glow(p.x + dx * 3, .21, p.z + dz * 3, 8, 8, [1, .62, .32], .42)); }
      if (!hw && !lane) for (let s = e.s0 + 14; s < e.s1 - 8; s += 21) for (const sd of [-1, 1]) { const c = M.at(e, s + sd * 4, sd * (e.w + 2.4)), z = M.zoneAt(c.x, c.z); if (Math.abs(M.riverDist(c.x, c.z)) < M.RW + 8) continue; if (z === 'city' && R() < .7) { const q = [0, 3, -3, 5].map(d => M.at(e, s + sd * 4 + d, sd * (e.w + 2.4))).find(q => !onWay(q.x, q.z, .8)); if (q) palm(q.x, q.z, rr(.85, 1.15)); } else if (z === 'res' && R() < .6) { const q = M.at(e, s + sd * 4, sd * (e.w + 4.2)); if (!gates.some(g => hyp(q.x - g.x, q.z - g.z) < 13) && !onWay(q.x, q.z, .9) && claim(q.x, q.z, .8, .8, 0, 2)) leafy(q.x, q.z, rr(.8, 1.15)); } if ((z === 'city' || z === 'port') && R() < .35) { const f = M.at(e, s + 8, sd * (e.w + 2.7)); R(); /* boxes stood here once; furnish() does it now, and the houses and trees must not move */ } }
      if (e.kind !== 'hwy' && !lane) for (let s = e.s0 + 12; s < e.s1 - 12; s += 8) for (const sd of [-1, 1]) { const p = M.at(e, s, sd * (e.w - 1.55)), z = M.zoneAt(p.x, p.z); if (R() > (z === 'city' ? .26 : z === 'res' ? .16 : z === 'port' ? .1 : 0) || Math.abs(M.riverDist(p.x, p.z)) < 40 || hyp(p.x - loc.gate.x, p.z - loc.gate.z) < 18 || gates.some(g => hyp(p.x - g.x, p.z - g.z) < 24)) continue; const o = { x: p.x, z: p.z, h: sd > 0 ? p.h : p.h + Math.PI, k: Math.floor(R() * 5), c: Math.floor(R() * 8) }; if (atWork(p.x, p.z) || [-2.6, -1.3, 0, 1.3, 2.6].some(d => onWay(p.x + Math.cos(p.h) * d, p.z + Math.sin(p.h) * d, .8))) continue; add(p.x, p.z, C => CARS.bake(C.c, o)); solid(p.x, p.z, 2.6, 1.15, p.h, 1.4); }
      if (hw) for (const sd of [-1, 1]) for (let s = e.s0; s < e.s1 - 4; s += 8) { const l = Math.min(8, e.s1 - s), c = M.at(e, s + l / 2, sd * (e.w + 9)), z = M.zoneAt(c.x, c.z); if (z !== 'city' && z !== 'port' || Math.abs(M.riverDist(c.x, c.z)) < 34) continue; const a = e.w + .7, b = e.w + 15; strip(e, s, s + l, sd > 0 ? a : -b, sd > 0 ? b : -a, -.028, 0x4a6b2c, 4); if (R() < .5) { const q = M.at(e, s + l / 2, sd * rr(e.w + 3.5, e.w + 9)); if (claim(q.x, q.z, 1.2, 1.2, 0, 2.5)) R() < .6 ? palm(q.x, q.z, rr(.95, 1.3)) : leafy(q.x, q.z, rr(.9, 1.3)); } }
      // bridges: a deck out to the rail, the rail itself, and one of the structures in BRIDGE
      { const on = []; for (let s = 2; s < e.len - 2; s += 4) { const p = M.at(e, s); if (Math.abs(M.riverDist(p.x, p.z)) <= M.RW + 7) on.push(s); }
        if (on.length) { const B = BRIDGE[hw ? (M.at(e, on[0]).z > 500 ? 'ring south' : 'ring north') : e.name] || BRIDGE['Canal St'], m0 = (on[0] + on[on.length - 1]) / 2, w = e.w + (hw || lane ? .6 : 4.3); on.forEach((s, i) => { for (const sd of [-1, 1]) { const c = M.at(e, s, sd * w), g = w - e.w; solid(c.x, c.z, 2.1, .25, c.h, 1.2); put(c.x, c.z, c.h, L => { const m = L.c; m.box(0, -.4, -sd * (g / 2 - .1), 4.1, .59, g + .2, 0x9c9991, 0, WALK, 4);
          if (B.steel) { m.box(0, 0, 0, 4.1, .55, .6, B.dark); m.box(0, 1.08, -sd * .2, 4.1, .13, .13, 0xc9cdc9); m.box(0, .5, -sd * .2, .13, .6, .13, B.dark); } else { m.box(0, 0, 0, 4.1, .95, .42, 0xc4c1b8); m.box(0, .95, 0, 4.1, .1, .56, 0xdedbd2); }
          if (i % 3 === 1) { m.box(0, 1, 0, .3, .75, .3, B.dark); m.box(0, 1.75, 0, .4, .3, .4, B.light ? 0xdce8ff : 0xffd9a0, 2); L.g.glow(0, .22, -sd * 2, 5, 5, B.light || [1, .7, .4], .4); }
          if (sd > 0 && i === on.length >> 1) { const cs = Math.cos(c.h), sn = Math.sin(c.h), P = (u, y, v) => { const q = M.at(e, m0 + u, v), x = q.x - c.x, z = q.z - c.z; return [x * cs + z * sn, y, z * cs - x * sn]; }; B.draw((a, b, t, col, t2, mat) => girder(m, P(...a), P(...b), t, col, t2, mat), (on.length - 1) * 2 - 1, w + .2, B); } }); } }); } }
      if (mid) continue;
    }
    // traffic lights: one pole with an arm at each way into a larger crossing
    for (const n of lit) for (const a of n.arms) { const p = M.at(a.e, a.f ? a.stop : a.e.len - a.stop), h = a.f ? p.h + Math.PI : p.h, c = Math.cos(h), s = Math.sin(h), P = (u, v) => ({ x: p.x + c * u - s * v, z: p.z + s * u + c * v }), g = P(a.walk ? -3.4 : .8, a.e.w / 2); prop({ t: 'light', w: a.e.kind === 'hwy' ? 2 : a.e.kind === 'lane' ? 0 : 1, ...P(-1.2, a.e.w + 1.5), h, n, a, gx: g.x, gz: g.z }); }
    // junctions: asphalt, rounded pavement corners, stop lines and crossings
    for (const n of M.nodes) {
      const nl = nodeLook(n.id); add(n.x, n.z, C => { const ring = []; n.corners.forEach(c => { const k = c.sharp ? 6 : 1; for (let i = 0; i <= k; i++) { const t = i / k, u = 1 - t; ring.push([u * u * c.P1.x + 2 * u * t * c.C.x + t * t * c.P2.x, u * u * c.P1.z + 2 * u * t * c.C.z + t * t * c.P2.z]); } }); for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; for (const [x, z] of [[n.x, n.z], b, a]) { C.s.vx([x, .001, z], [0, 1, 0], ASPH, 8); const v = C.s.v; v[v.length - 2] = 901; v[v.length - 8] = nl[0]; v[v.length - 7] = nl[1]; v[v.length - 6] = 0; } }
        for (const c of n.corners) if (c.sharp && c.sw) { const w = c.sw, O1 = c.e1(c.w1 + w, c.s1), O2 = c.e2(c.w2 + w, c.s2), o = { x: (O1.x + O2.x) / 2 + (c.C.x - (c.P1.x + c.P2.x) / 2), z: (O1.z + O2.z) / 2 + (c.C.z - (c.P1.z + c.P2.z) / 2) }, B = []; for (let i = 0; i <= 6; i++) { const t = i / 6, u = 1 - t; B.push([u * u * c.P1.x + 2 * u * t * c.C.x + t * t * c.P2.x, u * u * c.P1.z + 2 * u * t * c.C.z + t * t * c.P2.z, u * u * O1.x + 2 * u * t * o.x + t * t * O2.x, u * u * O1.z + 2 * u * t * o.z + t * t * O2.z]); } for (let i = 0; i < 6; i++) { const [ax, az, Ax, Az] = B[i], [bx, bz, Bx, Bz] = B[i + 1]; for (const [x, z] of [[ax, az], [bx, bz], [Bx, Bz], [ax, az], [Bx, Bz], [Ax, Az]]) C.s.v.push(x, .165, z, 0, 1, 0, ...GFX.hex(WALK), 4, 0, 0, 9, 9); C.s.quad([ax, 0, az], [bx, 0, bz], [bx, .17, bz], [ax, .17, az], 0x9a8fb0, 0); } } });
      if (n.arms.length > 2) for (const h of n.arms) { const e = h.e, z = M.zoneAt(n.x, n.z), q = s => h.f ? s : e.len - s, line = (s, l, o0, o1, col) => { const a = q(s), b = q(s + l); strip(e, Math.min(a, b), Math.max(a, b), h.f ? o0 : -o1, h.f ? o1 : -o0, .035, col, 4, 20); }; if (h.line + 4 > (h.f ? e.s1 : e.len - e.s0)) continue; const keep = e.kind === 'lane' || h.stop + 8 > e.len / 2 || e.kind === 'hwy' && n.arms.length < 4 ? seed : null; /* these lines came later: they must not move the houses and trees that are placed after them */ const cross = h.walk; if (cross) for (let o = -e.w + .6; o < e.w - .8; o += 2) line(h.stop + .6, 3, o, o + 1, WHITE); line(h.stop + (cross ? 4.6 : 1), .5, -e.w + .5, -.5, WHITE); if (keep !== null) seed = keep; }
    }
  }

  // How the coast bends: above zero on a point, below in a cove; rock() goes softly from 0 (sand) to 1 (rock)
  const shape = () => {
    const c = M.coast, n = c.length, at = i => c[(i + n * 2) % n], raw = c.map((b, i) => { const a = at(i - 5), d = at(i + 5); return (b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]); }), S = raw.map((_, i) => { let s = 0; for (let k = -4; k < 5; k++) s += raw[(i + k + n) % n]; return s / 9; });
    return { bend: i => S[(i + n) % n], rock: i => Math.max(0, Math.min(1, (S[(i + n) % n] - 100) / 1100)) };
  };
  // Soft borders: how much grass (or port concrete) lies over the ground at a point, 0..1; the shader frays the edge
  const hwyD = (x, z) => { let d = 1e9; for (const a of M.hwy) { const u = a[0] - x, v = a[1] - z, q = u * u + v * v; if (q < d) d = q; } return Math.sqrt(d); }; // metres to the ring road
  const cl01 = v => Math.max(0, Math.min(1, v)), paved = (x, z) => { const k = M.zoneAt(x, z); return z > 925 && x > M.riverX(z) + 20 && (k === 'city' || k === 'port'); };
  const grassOn = (x, z, hw) => { const f = z - M.farmZ(x); if (f < 0) return cl01(1 + f / 46); const k = M.zoneAt(x, z); if (k !== 'city' && k !== 'port') return 1; let q = Math.max(1 - (hw - 26) / 22, 1 - (z - 928) / 34); if (z > 1700 && !M.quay(x, z)) q = Math.max(q, 1 - (M.shore(x, z) - 8) / 40); return cl01(q); };
  function overlays(m) {
    const S = 9, put4 = (x, z, W, y, col, mat) => { const P = [[x, z, W[0]], [x + S, z, W[1]], [x + S, z + S, W[2]], [x, z + S, W[3]]]; for (const i of [0, 2, 1, 0, 3, 2]) m.v.push(P[i][0], y, P[i][1], 0, 1, 0, ...GFX.hex(col), mat, P[i][2], 0, 9, 9); };
    const X0 = 200, Z0 = 700, nx = 290, nz = 156, G = new Float32Array(nx * nz), C = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + i * S, z = Z0 + j * S, c = j * nx + i, f = z - M.farmZ(x); if (f < -60) { G[c] = 0; continue; } G[c] = grassOn(x, z, f > 0 && x > 1400 ? hwyD(x, z) : 0); C[c] = x > M.riverX(z) + 24 && x < 2470 ? cl01(z > 1700 ? 1 : 1 - (1700 - z) / 40) : 0; }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const x = X0 + i * S, z = Z0 + j * S, c = j * nx + i, a = [G[c], G[c + 1], G[c + nx + 1], G[c + nx]], b = [C[c], C[c + 1], C[c + nx + 1], C[c + nx]]; if (Math.max(...a) > 0 && M.shore(x, z) > 4 && (z < M.farmZ(x) + 14 || paved(x, z) || paved(x + S, z + S) || M.zoneAt(x, z) === 'port')) put4(x, z, a, -.0315, 0x4a6b2c, 17); if (Math.max(...b) > 0 && Math.min(...b) < 1) put4(x, z, b, -.0325, 0x66646c, 18); }
  }
  // Large areas of ground, always drawn -----------------------------------------------------------
  function base() {
    const m = new GFX.Mesh(), tri = (P, y, col, mat) => { const p = P.map(q => [q[0], q[1]]); let ar = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; ar += a[0] * b[1] - b[0] * a[1]; }); if (ar < 0) p.reverse(); const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let g = 0; while (p.length > 2 && g++ < 5000) { let ok = false; for (let i = 0; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length]; if (cr(a, b, c) <= 1e-6) { if (Math.abs(cr(a, b, c)) <= 1e-6) { p.splice(i, 1); ok = true; break; } continue; } if (p.some(q => q !== a && q !== b && q !== c && cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0)) continue; for (const q of [a, c, b]) m.vx([q[0], y, q[1]], [0, 1, 0], col, mat); p.splice(i, 1); ok = true; break; } if (!ok) break; } };
    m.flat(100, 2900, -180, 2400, -.06, 0x4a6b2c); tri([[100, -180], [2900, -180], [2900, 905], ...M.FL.slice(1, -1).reverse(), [100, 1010]], -.055, 0x8a7a48, 15);
    seed = 4242; for (let u = -1400; u < 1400; u += 150) for (let v = -900; v < 900; v += 105) { const c = Math.cos(-.16), s = Math.sin(-.16), P = (a, b) => [1400 + a * c - b * s, 420 + a * s + b * c], q = [P(u + 4, v + 101), P(u + 146, v + 101), P(u + 146, v + 4), P(u + 4, v + 4)]; if (!q.every(p => p[1] < M.farmZ(p[0]) - 4 && M.shore(p[0], p[1]) > -120)) continue; const t = R() < .5; m.quad(...q.map(p => [p[0], -.045, p[1]]), pick([0xa8924a, 0x7a8238, 0x93743a, 0x5f7434, 0xb8a65a, 0x6b7a30, 0x80602f]), 15, t ? [[0, 0], [142, 0], [142, 97], [0, 97]] : [[0, 0], [0, 142], [97, 142], [97, 0]], [99, 99]); }
    tri(M.cityPoly.filter((p, i) => i % 2 === 0), -.04, WALK, 4); const bank = []; for (let z = 930; z < 2200; z += 40) bank.push([M.riverX(z) + 20, z]); tri([...bank, [1800, 2200], [1800, 1700], [1640, 1600], [1650, 1200], [1560, 930]], -.043, WALK, 4); tri([[M.riverX(1720) + 20, 1720], [2470, 1700], [2470, 2300], [M.riverX(2190) + 20, 2300]], -.035, 0x66646c, 4);
    // sand in the coves, bare rock on the points
    const c = M.coast, n = c.length, at = i => c[(i + n) % n], nrm = i => { const a = at(i - 1), b = at(i + 1), l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }, up = (a, b, d, y, col, mt, ca = col, cb = col, cd = col) => { const s = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]); for (const [q, k] of s > 0 ? [[a, ca], [d, cd], [b, cb]] : [[a, ca], [b, cb], [d, cd]]) m.vx([q[0], y, q[1]], [0, 1, 0], k, mt); };
    const { bend, rock } = shape(), mix = k => [16, 8, 0].reduce((o, s) => o | Math.round((0xc9b080 >> s & 255) * (1 - k) + (0x7a736a >> s & 255) * k) << s, 0), inn = i => { const p = at(i), v = nrm(i), k = 6 + Math.max(0, Math.min(12, 5 - bend(i) / 250)); return [p[0] + v[0] * k, p[1] + v[1] * k]; };
    for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1); if (M.quay(a[0], a[1]) && M.quay(b[0], b[1])) continue; const A = inn(i), B = inn(i + 1), ca = mix(rock(i)), cb = mix(rock(i + 1)); up(a, b, B, -.02, 0, 4, ca, cb, cb); up(a, B, A, -.02, 0, 4, ca, cb, ca); }
    // the sea: slices between the coast's own heights, a little over each other so no gap shows
    const SEA = 0x2c5f94, X0 = -900, X1 = 3800; m.flat(X0, X1, -1100, -100, -.006, SEA, 7); { const Z = [...new Set([-101, ...c.map(p => p[1])])].sort((a, b) => a - b); for (let k = 1; k < Z.length; k++) { const z0 = Z[k - 1], z1 = Z[k], zm = (z0 + z1) / 2, X = []; for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1); if ((a[1] > zm) !== (b[1] > zm)) { const x = z => a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]); X.push([x(z0), x(z1), x(zm)]); } } X.sort((a, b) => a[2] - b[2]); X.unshift([X0, X0]); X.push([X1, X1]); for (let i = 0; i < X.length; i += 2) { const L = X[i], R = X[i + 1], a = [L[0], z0 - .04], b = [R[0], z0 - .04], d = [R[1], z1 + .04], e = [L[1], z1 + .04]; up(a, b, d, -.006, SEA, 7); up(a, d, e, -.006, SEA, 7); } } m.flat(X0, X1, Z[Z.length - 1], 3300, -.006, SEA, 7); }
    const r = M.river; for (let i = 1; i < r.length; i++) { const T = k => { const a = r[Math.max(0, k - 1)], b = r[Math.min(r.length - 1, k + 1)], l = hyp(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }, t0 = T(i - 1), t1 = T(i), P = (k, t, o) => [r[k][0] + t[0] * o, -.006, r[k][1] + t[1] * o]; m.quad(P(i, t1, M.RW), P(i, t1, -M.RW), P(i - 1, t0, -M.RW), P(i - 1, t0, M.RW), 0x2c5f94, 7); }
    // the quads above must face up
    const v = m.v; for (let i = 0; i < v.length; i += 14) { v[i + 3] = 0; v[i + 4] = 1; v[i + 5] = 0; } api.base = m.build(); const o = new GFX.Mesh(); overlays(o); api.soft = o.build();
  }
  function edgesOfLand() {
    const { rock } = shape();
    const c = M.coast, n = c.length; for (let i = 0; i < n; i++) { const a = c[i], b = c[(i + 1) % n], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, h = Math.atan2(b[1] - a[1], b[0] - a[0]), L = hyp(b[0] - a[0], b[1] - a[1]) / 2 + .4; solid(x, z, L, 1, h, 9); if (Math.abs(M.riverDist(x, z)) < M.RW) continue; if (M.quay(a[0], a[1]) && M.quay(b[0], b[1])) put(x, z, h, K => { K.c.box(0, -.3, 0, L * 2, 1.2, .8, 0x9a948c); }); else put(x, z, h, K => { const f = rock(i); for (let k = 0; k < 4; k++) { const s = (k ? rr(.8, 2.2) : rr(1.8, 3.6)) * (.55 + f * .45); if (R() > .3 + f * .7) continue; K.c.box(rr(-L, L), -.5, k ? rr(-2.4, .4) : rr(-6, -1.5), s * 1.3, s * .7, s, pick([0x77706a, 0x8a837a, 0x625d58])); } }); }
    const r = M.river; for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], h = Math.atan2(b[1] - a[1], b[0] - a[0]), L = hyp(b[0] - a[0], b[1] - a[1]) / 2; for (const sd of [-1, 1]) { const x = (a[0] + b[0]) / 2 - Math.sin(h) * sd * M.RW, z = (a[1] + b[1]) / 2 + Math.cos(h) * sd * M.RW; if (M.shore(x, z) < 2) continue; const cl = M.clear(x, z), zn = M.zoneAt(x, z); if (cl < 5) continue; solid(x, z, L + .3, .5, h, 9); if (zn === 'farm') put(x, z, h, K => { for (let k = 0; k < 2; k++) K.c.box(rr(-L, L), -.3, 0, rr(1, 2.4), rr(.5, 1), rr(.8, 1.6), pick([0x77706a, 0x6a7050])); }); else put(x, z, h, K => { K.c.box(0, -.3, 0, L * 2 + .2, 1.1, .7, 0xa8a094); }); } }
  }

  // A dealer: a workshop with one open bay to drive into, and cars for sale of one kind. u, v count from in front of the open door
  function dealer(at, a, name, kind, sells, out) { const c = at(-5, -9.75), t = at(-14.2, -2.6), d = at(6.6, -9), Y = { at, a, name, kind, sells, door: { ...at(0, -4.6), h: a - Math.PI / 2 }, ...at(0, 1.5), h: a + Math.PI / 2 }; solid(c.x, c.z, 10, 5.25, a, 4.5); solid(t.x, t.z, .6, 1.3, a, 1); solid(d.x, d.z, .8, 2.2, a, 1.5); gates.push(at(0, out)); loc.dealers.push(Y); return Y; }
  // All three dealers are the same pavilion on the same plot, so that you know one when you see it: a wide flat roof, a glass front,
  // a strip on both sides of the way in, and cars for sale beside it. The materials, and how the cars stand, belong to the cars they sell.
  const LOOKS = {
    Tuner: { sign: 0, glow: [.12, .7, 1], accent: 0x2fc4ff, roof: 0x3a3d46, edge: 0x1d1f25, wall: 0x2c2f37, post: 0x1d1f25, lot: 0x3b3c42, plate: 0x33353c, ring: 0x1d1f25, strip: 'light', spots: 'lines', cars: [['kite', 0], ['sora', 1], ['ronin', 4], ['hayate', 2], ['strom', 6], ['oni', 3]] },
    SUV: { sign: 2, glow: [1, .7, .36], accent: 0xffb648, roof: 0x4f7034, edge: 0x7d4f28, wall: 0x8a7a66, post: 0x6b4220, lot: 0x7a6a50, plate: 0x857457, ring: 0x6b4220, strip: 'rocks', spots: 'logs', cars: [['block', 7], ['tarn', 0], ['berg', 4], ['highland', 2], ['orso', 1]] },
    Luxury: { sign: 7, glow: [1, .85, .6], accent: 0xffe2b0, roof: 0x9b9993, edge: 0xe4e2dc, wall: 0xdcd9d2, post: 0x23262b, lot: 0x8c8983, tile: 1, plate: 0xa8a59e, ring: 0xecebe6, strip: 'pool', spots: 'round', cars: [['monarch', 5], ['kurve', 0], ['tourer', 2], ['saetta', 6]] },
  };
  const ringF = (m, u, v, r0, r1, y, col, mt = 4, n = 36) => { for (let i = 0; i < n; i++) { const q = (r, k) => [u + Math.cos(k / n * 6.2832) * r, y, v + Math.sin(k / n * 6.2832) * r]; m.quad(q(r0, i + 1), q(r1, i + 1), q(r1, i), q(r0, i), col, mt); } };
  const ROUND = [[-20, 6], [-12.4, 6], [12.4, 6], [20, 6]], BAYS = [[-20.2, 6], [-15.8, 6], [-11.4, 6], [11.4, 6], [15.8, 6], [20.2, 6]];
  function lot(o, a, name, kind, sells) {
    const T = LOOKS[kind], keep = seed, at = (u, v) => ({ x: o.x + Math.cos(a) * u - Math.sin(a) * v, z: o.z + Math.sin(a) * u + Math.cos(a) * v }), Y = dealer(at, a, name, kind, sells, 21), box = (u, v, hx, hz, h) => { const p = at(u, v); solid(p.x, p.z, hx, hz, a, h); };
    const on = T.spots === 'round'; T.cars.forEach(([car, paint], i) => { const q = (on ? ROUND : BAYS)[i], p = at(...q); display.push({ x: p.x, y: on ? .3 : T.spots === 'lines' ? .1 : 0, z: p.z, h: a + Math.PI / 2, car, paint }); box(...q, on ? 2.7 : 1.1, 2.7, 1.6); });
    for (const k of [-1, 1]) { box(k * 6.2, 7.5, 1.5, 6.7, .5); box(k * 16, 14.6, 6.6, .8, .9); } box(7.4, -9, 2.4, 4.4, 4); box(-16, -1.6, .2, .2); box(10, -1.6, .2, .2); box(-8.6, 14.6, .6, .4, 5);
    put(o.x, o.z, a, L => { const f = L.s; f.flat(-24, 24, -17, 17, T.tile || kind === 'Tuner' ? .12 : .02, T.lot, T.tile ? 4 : 0); f.flat(-6.5, 6.5, 16.9, 20.2, .19, T.lot, 0); pavilion(L, T); }); seed = keep; return Y;
  }
  const roadside = ([e, s], sd, name, kind, sells) => { const o = M.at(e, s, sd * (e.w + 20)), a = sd > 0 ? o.h + Math.PI : o.h; claim(o.x, o.z, 24.5, 17.5, a, 0, true); return lot(o, a, name, kind, sells); };
  // A gas station looks the same everywhere. You drive in at one end of the plot and out at the other, along the road, between two islands
  // with pumps under white wings. u goes along the road and v comes towards it, as at the dealers; you fill up around (0, 4)
  function gasAt(o, a) {
    const keep = seed, at = (u, v) => ({ x: o.x + Math.cos(a) * u - Math.sin(a) * v, z: o.z + Math.sin(a) * u + Math.cos(a) * v }), box = (u, v, hx, hz, h) => { const p = at(u, v); solid(p.x, p.z, hx, hz, a, h); };
    box(0, -12.4, 10, 3, 4); for (const v of [-1, 9]) box(0, v, 5.6, .75, 2.4); box(-20, 14, 1.4, .3, 5); box(0, 15.4, 6.5, .6, .9); box(-22.6, -2, .65, 9, .9); for (const [u, v] of GTREES) box(u, v, .4, .4);
    gates.push(at(-14, 21), at(14, 21)); loc.gas.push({ at, a, ...at(0, 4), name: 'Gas station' }); put(o.x, o.z, a, gasStation); seed = keep;
  }
  const GTREES = [[21.6, 12], [21.6, 5], [-14.5, -12]], GLOW = 0xffc21f;
  function gasStation(L) {
    const m = L.c, f = L.s, g = L.g, W = 0xeceae4, dark = 0x2a2c31, B = (u, y, v, a, b, c, col, t = 4) => m.box(u, y, v, a, b, c, col, t);
    f.flat(-24, 24, -17, 17, .12, 0x4a4c52, 0); for (const u of [-14, 14]) f.flat(u - 5, u + 5, 16.9, 20.2, .19, 0x4a4c52, 0);
    // the shop
    B(0, 0, -12.4, 20, 3.6, 6, 0xd9d6ce); B(0, 3.5, -12.4, 20.7, .1, 6.7, GLOW, 2); B(0, 3.6, -12.4, 21, .4, 7, W); B(0, 4, -12.4, 20.2, .06, 6.2, 0xb9b6ae); B(0, 2.9, -9.3, 20.1, .5, .1, GLOW); for (let i = 0; i < 10; i++) B(-9.5 + (i + .5) * 1.9, .15, -9.36, 1.74, 2.6, .1, i % 3 === 1 ? 0x5f8496 : 0xffd79a, i % 3 === 1 ? 4 : 2);
    for (const u of [-5.6, 4.4]) { B(u, 4.06, -13, 2.4, .5, 1.7, 0x8f959c); B(u, 4.56, -13, 1.4, .06, 1.2, 0x33373d); } sign(m, 15, 0, 4.05, -8.8, 7, 1.2, 0, 1); B(0, 4, -8.95, 7.2, 1.3, .14, 0x15171c); g.glow(0, .2, -7.4, 12.4, 4, [1, .78, .48], .6);
    // the islands with their wings
    for (const v of [-1, 9]) {
      B(0, .1, v, 10, .2, 1.5, 0x8f9096); for (const u of [-5.5, 5.5]) cyl(m, u, 0, .95, v, .16, GLOW, 8); for (const u of [-4, 4]) B(u, .3, v, .34, 3.7, .34, dark);
      for (const u of [-2.4, 2.4]) { B(u, .3, v, 1.05, 1.75, .72, W); B(u, 2.05, v, 1.15, .16, .8, dark); B(u, 2.21, v, .8, .14, .5, GLOW, 2); for (const s of [-1, 1]) { B(u, 1.2, v + s * .38, .75, .55, .06, 0x12161a); B(u, 1.35, v + s * .42, .5, .28, .04, 0xbfe6ff, 2); for (const e of [-.3, .3]) B(u + e, .75, v + s * .42, .12, .4, .14, 0x15171c); } }
      const wing = (s, u0, u1, h, col) => { const lo = [v, 4 + h], hi = [v + s * 3, 5 + h], [a, b] = s > 0 ? [hi, lo] : [lo, hi]; m.quad([u0, a[1], a[0]], [u1, a[1], a[0]], [u1, b[1], b[0]], [u0, b[1], b[0]], col, 4); };
      for (const s of [-1, 1]) { wing(s, -6.4, 6.4, .24, W); for (const u of [-4.6, 0, 4.6]) wing(s, u - .06, u + .06, .26, 0xb9b7b0); B(0, 4.98, v + s * 3, 12.8, .28, .14, GLOW, 2);
        for (const e of [-1, 1]) { const Q = [[e * 6.4, 4, v], [e * 6.4, 5, v + s * 3], [e * 6.4, 5.24, v + s * 3], [e * 6.4, 4.24, v]]; m.quad(...(e * s > 0 ? Q.reverse() : Q), GLOW, 2); } }
      B(0, 4.2, v, 12.6, .12, .4, dark); g.glow(0, .2, v, 8, 6, [1, .9, .62], .65);
    }
    f.flat(-5, 5, 2.25, 5.75, .13, 0x5d5a44, 0); for (const v of [2.3, 5.7]) f.flat(-6, 6, v - .08, v + .08, .135, GLOW, 0);
    { const u = -20, v = 14, z = v + .22, white = 0xf4f3ef; B(u, 0, v, 2.8, 6, .4, dark); B(u, 6, v, 2.8, .16, .44, GLOW, 2); B(u - .25, 4.25, z, .95, 1.25, .06, white, 2); B(u - .25, 4.95, z + .02, .6, .35, .06, dark); B(u + .5, 4.4, z, .14, .9, .06, white, 2); B(u + .36, 5.2, z, .4, .14, .06, white, 2); for (const y of [.8, 1.7, 2.6]) { B(u - .5, y, z, 1.1, .5, .06, 0x2c3037); B(u + .65, y, z, .9, .5, .06, GLOW, 2); } g.glow(u, .2, v + 1.6, 4, 3.4, [1, .76, .12], .4); }
    for (let i = 0; i < 4; i++) f.flat(11.53 + i * 3.6, 11.67 + i * 3.6, -8, -2.6, .135, 0xf2f0ea, 0); // parking
    for (const [u, v, w, d] of [[-22.6, -2, 1.3, 18], [0, 15.4, 13, 1.2]]) { B(u, 0, v, w, .45, d, W); B(u, .45, v, w - .3, .5, d - .3, 0x3f6a38, 11); }
    for (const [u, v] of GTREES) { cyl(f, u, .02, .3, v, 1.1, W, 16); B(u, 0, v, .3, 2.4, .3, 0x5a4634); for (let i = 0; i < 5; i++) m.ell(u + Math.cos(i * 1.3) * .9, 3 + (i % 3) * .6, v + Math.sin(i * 1.3) * .9, 1.3, 1.05, 1.3, 0x4a7040, 11, 8, 5); }
  }
  // a log on the ground, along the plot (1) or across it (0), with light ends
  const log = (m, u, v, len, r, along) => { const n = 8, at = (e, k, q = r) => { const t = k / n * 6.2832, c = Math.cos(t) * q, y = r + Math.sin(t) * q; return along ? [u + e * len / 2, y, v + c] : [u + c, y, v + e * len / 2]; }, P = []; for (let k = 0; k <= n; k++) P.push(along ? [at(1, k), at(-1, k)] : [at(-1, k), at(1, k)]); m.grid(P, () => [0x6b4524, 4]); for (const e of [-1, 1]) { const Q = []; for (let k = 0; k <= n; k++) { const j = (e > 0) !== !!along ? k : n - k; Q.push([at(e, j), at(e, j, .01)]); } m.grid(Q, () => [0xc79a62, 4]); } };
  // the building is hollow behind the open door, so you can see the car drive in; u, v count from in front of that door
  function pavilion(L, T) {
    const m = L.c, f = L.s, g = L.g, { wall, edge, accent } = T, dark = 0x2a2c31, W = T.strip === 'rocks';
    m.box(-4.9, 0, -9.75, 2.4, 4.1, 10.5, wall, 4); m.box(4.35, 0, -9.75, 1.3, 4.1, 10.5, wall, 4); m.box(-5, 0, -14.8, 20, 4.1, .4, wall, 4); m.box(-10.2, 0, -10, 9.6, 4.1, 9.6, wall, 4); m.box(-5, 3, -4.75, 20, 1.1, .5, wall, 4); m.box(-10, 0, -4.85, 10, 3, .4, wall, 4);
    f.flat(-4, 3.7, -14.6, -4.5, .13, 0x8f8b86, 0); for (const u of [-2.6, 2.4]) m.box(u, 2.9, -9.5, .3, .08, 6, 0xfff0d0, 2); g.glow(0, .2, -7.5, 6, 8, [1, .84, .6], .65); m.box(-1.2, .8, -14.25, 4.6, .12, .8, 0x7a5238); m.box(-1.2, 0, -14.3, 4.4, .8, .6, dark); m.box(2.5, 0, -14.1, 1.3, 1.25, .8, 0xb3261e, 4); m.box(-1.2, 1.3, -14.55, 4.4, 1.2, .08, 0x35506a); for (let i = 0; i < 8; i++) m.box(-3 + i * .52, 1.5, -14.46, .09, .5 + (i % 3) * .2, .05, 0xd0d4d8);
    // the roof, with light along its edge
    m.box(-3, 4.35, -8.6, 27.6, .55, 15.2, edge, 4); m.box(-3, 4.22, -8.6, 27.2, .13, 14.8, accent, 2); m.box(-3, 4.9, -8.6, 26.4, .06, 14, T.roof, W ? 11 : 4); if (W) for (let i = 0; i < 26; i++) m.ell(rr(-15.5, 9.5), 4.92, R() < .5 ? rr(-15, -13) : rr(-5, -2.2), rr(.5, 1), .16, rr(.4, .8), pick(LEAF), 11, 6, 3); else for (const u of [-13.4, 7.4]) for (const v of [-13.2, -4]) { m.box(u, 4.96, v, 3, .22, 2, 0x6a6e76, 4); m.box(u, 5.18, v, 2.6, .04, 1.6, 0x9fc4d6, 4); }
    for (const u of [-16, 10]) for (const v of [-1.6, -15]) W ? m.box(u, 0, v, .55, 4.35, .55, T.post, 4) : m.box(u, 0, v, .2, 4.35, .2, T.post, 4);
    // glass front with lit rooms, and a frame of light around the open door
    m.box(-10, .1, -4.56, 9.6, 3, .12, 0x1a2a34); for (let i = 0; i < 6; i++) m.box(-14 + i * 1.62, .15, -4.5, 1.5, 2.9, .06, i % 3 === 1 ? 0xffd79a : 0x4a6a7c, i % 3 === 1 ? 2 : 4); m.box(7.4, .1, -9, 4.6, 4.1, 8.6, 0x2a3f4c, 4); for (let i = 0; i < 3; i++) m.box(6 + i * 1.5, .15, -4.64, 1.35, 3.7, .06, i === 1 ? 0xffd79a : 0x4a6a7c, i === 1 ? 2 : 4);
    for (const u of [-3.86, 3.82]) m.box(u, 0, -4.42, .16, 3.06, .14, accent, 2); m.box(-.02, 3.03, -4.42, 7.84, .16, .14, accent, 2);
    // the sign on the edge of the roof, and the sign with a car at the road
    sign(m, T.sign, -10, 5, -1.1, 9, 1.5, 0, 1); m.box(-10, 4.95, -1.25, 9.2, 1.6, .14, 0x15171c, 4); m.box(-10, 4.86, -1.1, 9.2, .1, .16, accent, 2);
    { const u = -8.6, v = 14.6, z = v + .2; m.box(u, 0, v, 2.6, 5.4, .36, 0x15171c, 4); m.box(u, 5.4, v, 2.6, .16, .4, accent, 2); m.box(u, .5, z, 2.6, .12, .06, accent, 2); m.box(u, 3.2, z, 1.9, .42, .06, 0xf4f3ef, 2); m.box(u - .1, 3.62, z, 1.05, .36, .06, 0xf4f3ef, 2); for (const k of [-.55, .55]) { m.box(u + k, 2.98, z + .02, .44, .44, .06, 0x15171c, 4); m.box(u + k, 3.05, z + .04, .28, .28, .06, 0xf4f3ef, 2); } g.glow(u, .2, v + 1.6, 4, 3.4, T.glow, .45); }
    // beside the way in
    for (const k of [-1, 1]) { const u = k * 6.2; if (T.strip === 'pool') f.flat(u - 1.3, u + 1.3, 1, 14, .24, 0x2f8fb0, 4); else m.box(u, 0, 7.5, 2.6, .24, 13, W ? 0x6b5a3e : 0x22242a, 4); for (const e of [-1.45, 1.45]) m.box(u + e, 0, 7.5, .3, .32, 13.3, edge, 4); for (const v of [.9, 14.1]) m.box(u, 0, v, 3.2, .32, .3, edge, 4);
      if (T.strip === 'light') for (const e of [-.7, 0, .7]) m.box(u + e, .24, 7.5, .14, .08, 12.2 - Math.abs(e) * 5, accent, 2); if (W) { for (let i = 0; i < 4; i++) m.ell(u + rr(-.5, .5), .2, 2.6 + i * 3.3, rr(.6, .95), rr(.5, .9), rr(.6, .9), 0x8a847b, 0, 7, 5); for (let i = 0; i < 3; i++) { const v = 4.2 + i * 3.3, h = rr(1.5, 2.1); for (let j = 0; j < 2; j++) { const P = []; for (let q = 0; q <= 7; q++) { const t = -q / 7 * 6.2832, d = .85 - j * .28; P.push([[u + Math.cos(t) * d, .25 + j * h * .45, v + Math.sin(t) * d], [u, .25 + j * h * .45 + h * .8, v]]); } m.grid(P, () => [0x2f5a34, 11]); } } }
      m.box(u - k * 1.62, .06, 7.5, .06, .1, 13.2, accent, 2); g.glow(u, .3, 7.5, 3.6, 9, T.glow, T.strip === 'light' ? .55 : .3);
      // hedges along the road
      m.box(k * 16, 0, 14.6, 13, .45, 1.4, edge, 4); m.box(k * 16, .45, 14.6, 12.6, .5, 1.1, 0x3f6a38, 11); }
    // the cars for sale: on round platforms with a ring of light (part of the ground, so that they do not put the cars in the shade), in painted parking spots, or in spots with logs between them
    if (T.spots === 'round') for (const [u, v] of ROUND) { cyl(f, u, .02, .3, v, 3.2, T.ring, 32, false); ringF(f, u, v, .02, 3.02, .3, T.plate); ringF(m, u, v, 3.02, 3.2, .31, accent, 2); g.glow(u, .32, v, 4.6, 4.6, T.glow, .4); }
    else for (const k of [-1, 1]) { for (let i = 0; i < 4; i++) { const u = k * (9.2 + i * 4.4); if (T.spots === 'lines') f.flat(u - .08, u + .08, 2.7, 9.3, .135, 0xf2f0ea, 0); else log(m, u, 6, 6.2, .24, 0); } const c = k * 15.8;
      if (T.spots === 'lines') { f.flat(c - 6.68, c + 6.68, 2.6, 2.76, .135, 0xf2f0ea, 0); for (const d of [-4.4, 0, 4.4]) { m.box(c + d, .12, 3.05, 2.2, .16, .28, 0xf2c230, 4); m.box(c + d, .12, 3.05, .7, .165, .285, 0x1d1f25, 4); } } else for (const d of [-4.4, 0, 4.4]) log(m, c + d, 2.7, 3.6, .24, 1); g.glow(c, .2, 6, 8.5, 5, T.glow, .32); }
    for (const u of [-22, -18.6, 13.6, 17.4, 21.2]) { m.box(u, 0, -5, 1, .6, 1, edge, 4); m.ell(u, 1.5, -5, .62, 1.05, .62, pick(LEAF), 11, 8, 6); } g.glow(-3, .2, -1.4, 14, 5, T.glow, .5);
  }
  // Roadwork: a closed lane with a hole in it, and a ramp in front of the hole. [a point on the street, 1 or 0: the way you drive there, name of the jump]. None of them is on a race route or near a home that you can buy.
  // Traffic takes other streets that way (e.works), cones fly when you hit them, and ground() is lower in the hole
  const works = [], SITES = [[1955, 1006, 1, 'North Row Gap'], [1486, 1381, 0, 'Riverside Leap'], [1830, 1726, 1, 'Dock Trench'], [1119, 917, 0, 'Church Road Hop'], [2175, 881, 1, 'Foundry Flight']];
  const inHole = (w, x, z) => { const dx = x - w.x, dz = z - w.z; if (dx * dx + dz * dz > 400) return false; const a = dx * Math.cos(w.h) + dz * Math.sin(w.h), b = -dx * Math.sin(w.h) + dz * Math.cos(w.h) - w.mid; return a > -1.2 && a < 5.4 && Math.abs(b) < 1.7; };
  const atWork = (x, z, pad = 0) => works.some(w => { const dx = x - w.x, dz = z - w.z, a = dx * Math.cos(w.h) + dz * Math.sin(w.h), b = -dx * Math.sin(w.h) + dz * Math.cos(w.h); return a > -26 - pad && a < 30 + pad && b > 0 && b < 12; });
  function findWorks() { for (const [x, z, f, name] of SITES) { const n = M.nearest(x, z), e = n.e, q = M.at(e, e.s0 + (e.s1 - e.s0) * (f ? .56 : .44)); e.works = f; works.push({ x: q.x, z: q.z, h: f ? q.h : q.h + Math.PI, hw: e.w, mid: e.w / 2 + .15, name }); } }
  function roadworks() {
    for (const w of works) {
      const c = w.mid, at = (u, v) => [w.x + Math.cos(w.h) * u - Math.sin(w.h) * v, w.z + Math.sin(w.h) * u + Math.cos(w.h) * v], rc = at(-5.2, c); ramps.push({ x: rc[0], z: rc[1], h: w.h, len: 7, wid: 3.6, ht: 1.5, name: w.name, id: ramps.length });
      put(w.x, w.z, w.h, L => { const m = L.c, s = L.s;
        // the hole: new asphalt around it, earth inside
        s.flat(-1.7, 5.9, c - 2.1, c + 2.1, .06, 0x232428, 0); s.flat(-1.2, 5.4, c - 1.7, c + 1.7, .065, 0x4a3826, 0); s.flat(-.95, 5.35, c - 1.3, c + 1.65, .07, 0x1a120c, 0);
        // the ramp: wide planks between two dark beams
        const y = u => .05 + 1.45 * (u + 8.7) / 7, W2 = 1.8; for (let i = 0; i < 7; i++) { const a = -8.7 + i, b = a + .97; m.quad([a, y(a), c + W2], [b, y(b), c + W2], [b, y(b), c - W2], [a, y(a), c - W2], [0x9a7040, 0x8c6438, 0xa67c4a][i % 3], 0); }
        for (const k of [1, -1]) { const z = c + k * W2, P = [[-8.7, 0, z], [-1.7, 0, z], [-1.7, 1.5, z], [-8.7, .05, z]]; m.quad(...(k > 0 ? P : P.reverse()), 0x3a2c1e, 0); } m.quad([-1.7, 0, c + W2], [-1.7, 0, c - W2], [-1.7, 1.5, c - W2], [-1.7, 1.5, c + W2], 0x2a2018, 0); });
      // five cones on each side, and a barricade in front of the ramp that you drive through
      for (const u of [-9.6, -5.2, -1, 2.4, 5.8]) for (const k of [-2.4, 2.4]) { const p = at(u, c + k); prop({ t: 'tcone', x: p[0], z: p[1], h: w.h + u }); } { const p = at(-11.6, c); prop({ t: 'tboard', x: p[0], z: p[1], h: w.h }); }
    }
  }
  // The parking spaces of a home. A car is solid only while one stands there (see parked() in game.js)
  const parking = (Y, P, i) => { Y.slots = HOMES[i].cars.map(([u, v]) => { const p = P(u, v), s = solid(p.x, p.z, 2.3, .95, Y.a + Math.PI / 2, 1.6); s.H = -1; return { ...p, h: Y.a + Math.PI / 2, s }; }); return Y; };
  // Special places --------------------------------------------------------------------------------------
  function places() {
    { // the first home: a walled yard on Brick Lane with a garage. Seen from the street, u goes right along it from the gate and v comes towards it
      const keep = seed, e = M.edges.find(e => e.name === 'Brick Lane' && Math.abs(M.at(e, e.len / 2).x - 2260) < 40), o = M.at(e, 75, -26), a = o.h, P = (u, v) => ({ x: o.x + Math.cos(a) * u - Math.sin(a) * v, z: o.z + Math.sin(a) * u + Math.cos(a) * v }), box = (u0, u1, v0, v1, H) => { const p = P((u0 + u1) / 2, (v0 + v1) / 2); solid(p.x, p.z, (u1 - u0) / 2, (v1 - v0) / 2, a, H); };
      loc.yard = { at: P, a, home: 0, name: HOMES[0].name, door: { ...P(0, -4.6), h: a - Math.PI / 2 }, ...P(0, 1.5), h: a - Math.PI / 2 }; loc.homes = [parking(loc.yard, P, 0)]; loc.home = { ...P(0, 1.5), h: a - Math.PI / 2 }; loc.gate = P(0, 24); { const c = P(-10.5, 0); claim(c.x, c.z, 16.7, 15.2, a, 0, true); }
      box(-5, 5, -15, -4.5, 3.8); box(-27, -5.4, -15, -5, 9); box(-27, -4, 14.3, 14.9, 1.5); box(4, 6, 14.3, 14.9, 1.5); box(-27, -26.4, -5, 14.9, 1.5); box(5.4, 6, -4.5, 14.9, 1.5); box(-14.4, -12.6, 5.8, 7.6, 1);
      const tr = P(-22, 9.5); solid(tr.x, tr.z, .4, .4);
      put(o.x, o.z, a, L => {
        const m = L.c, s = L.s, g = L.g, brick = 0x8a4a3a, cap = 0xb8aea0, dark = 0x2a2c31;
        s.flat(-27, 6, -15, 15, .12, 0x7d766e); s.flat(-3.5, 3.5, -4.5, 15, .14, 0x5c5854, 0); s.flat(-3.7, 3.7, 14.9, 19, .19, 0x5c5854, 0); s.flat(-25.6, -8, 3.4, 13.6, .14, 0x4a6b2c); s.flat(-8, -3.5, 5, 6.4, .15, 0x9a9084);
        // the house behind the yard
        const B = { c: new GFX.Mesh(), g: new GFX.Mesh() }; building(B.c, B.g, 21.6, 10, 9, { col: 0x9a5a44, plain: true }); for (const k of ['c', 'g']) { const v = B[k].v; for (let i = 0; i < v.length; i += 14) { v[i] -= 16.2; v[i + 2] -= 10; } for (let i = 0; i < v.length; i++) L[k].v.push(v[i]); }
        // its ground floor: a door with a canopy and windows instead of shops
        m.box(-16.2, 0, -4.92, 21.8, 3.6, .3, 0x8f5340); m.box(-16.2, 3.6, -4.86, 22, .2, .5, cap); m.box(-10, 0, -4.72, 1.7, 2.7, .12, cap); m.box(-10, 0, -4.64, 1.3, 2.45, .1, 0x2f5a5e); m.box(-10, 2.85, -4.2, 2.6, .14, 1.3, 0x3a3d43); m.box(-10, .12, -4.1, 2, .12, 1.1, cap); g.glow(-10, .2, -3.6, 5, 4, [1, .72, .4], .45);
        [-24.6, -21, -17.4, -13.8].forEach((x, i) => { m.box(x, .95, -4.74, 2, 1.7, .12, cap); m.box(x, 1.07, -4.68, 1.76, 1.46, .1, i % 2 ? 0xffd9a0 : 0x26323a, i % 2 ? 2 : 0); m.box(x, 1.07, -4.62, .08, 1.46, .06, cap); });
        // wall and gate
        const wall = (u0, u1, v0, v1) => { const x = (u0 + u1) / 2, z = (v0 + v1) / 2; m.box(x, 0, z, u1 - u0, 1.4, v1 - v0, brick); m.box(x, 1.4, z, u1 - u0 + .16, .14, v1 - v0 + .16, cap); }; wall(-27, -4, 14.4, 14.8); wall(4, 6, 14.4, 14.8); wall(-27, -26.6, -5, 14.8); wall(5.6, 6, -4.5, 14.8);
        for (const x of [-4, 4]) { m.box(x, 0, 14.6, .8, 2.3, .8, brick); m.box(x, 2.3, 14.6, 1, .16, 1, cap); m.box(x, 2.46, 14.6, .42, .5, .42, 0xffdf9e, 2); g.glow(x, .22, 15.2, 5, 5, [1, .68, .34], .5); for (let k = 0; k < 7; k++) m.box(x * 1.02, .2, 13.8 - k * .5, .08, 1.5, .08, dark); m.box(x * 1.02, 1.6, 12.3, .1, .1, 3.4, dark); m.box(x * 1.02, .3, 12.3, .1, .1, 3.4, dark); }
        for (const u of [-23.8, -19, -14.2]) s.flat(u - .07, u + .07, -4, 1.8, .15, WHITE, 0); s.flat(-23.8, -14.2, -4.1, -3.96, .15, WHITE, 0); // two parking spaces
        // the garage is hollow, so you can see the car drive in
        const gw = 0xa8a095; m.box(-4.35, 0, -9.75, 1.3, 3.7, 10.5, gw); m.box(4.35, 0, -9.75, 1.3, 3.7, 10.5, gw); m.box(0, 0, -14.8, 10, 3.7, .4, gw); m.box(0, 3, -4.75, 7.5, .7, .5, gw); m.box(0, 3.7, -9.75, 10.5, .3, 11, 0x5a5d62, 0, 0x4a4d52); m.box(0, 4, -4.4, 10.5, .35, .3, cap); m.box(-3, 4, -11, 1.6, .8, 1.6, 0x8a8f94);
        s.flat(-3.7, 3.7, -14.6, -4.5, .13, 0x8f8b86, 0); m.box(0, .5, -14.4, 6.4, .12, .6, 0x7a5238); m.box(-2.2, .62, -14.4, .9, .6, .4, 0xc8503a); m.box(.6, .62, -14.4, .5, .4, .4, 0x35506a); for (const u of [-2.4, 2.4]) m.box(u, 2.86, -9.5, .3, .08, 5, 0xfff0d0, 2); g.glow(0, .2, -7.5, 6, 8, [1, .82, .55], .6);
        m.box(0, 3.25, -4.2, .5, .28, .4, 0xffdf9e, 2); g.glow(0, .2, -1.2, 8, 8, [1, .72, .4], .55);
        // things in the yard
        m.box(-13.5, .7, 6.7, 1.7, .08, 1.5, 0x8a6242); for (const u of [-.7, .7]) m.box(-13.5 + u, 0, 6.7, .1, .7, 1.2, dark); for (const v of [-1.15, 1.15]) m.box(-13.5, .4, 6.7 + v, 1.7, .07, .4, 0x8a6242);
        for (let i = 0; i < 2; i++) { cyl(m, 5, .02 + i * .34, .32 + i * .34, -2.6, .42, 0x1c1d20, 10); } m.box(-6.3, 0, -3.9, .8, 1.1, .8, 0x2f6b4a); m.box(-7.4, 0, -3.9, .8, 1.1, .8, 0x3a3d43); for (const u of [-24, -20.5, -17]) { m.box(u, 0, 13.5, 2.6, .5, .7, 0x6a4a34); for (let k = 0; k < 3; k++) m.ell(u - .8 + k * .8, .7, 13.5, .55, .45, .45, pick(LEAF), 11, 6, 4); }
        g.glow(-16, .2, 5, 14, 12, [1, .7, .38], .4);
        m.box(-22, 0, 9.5, .35, 2.6, .35, 0x4f4032); for (let i = 0; i < 5; i++) m.ell(-22 + Math.cos(i * 1.3) * 1.1, 3.1 + (i % 3) * .6, 9.5 + Math.sin(i * 1.3) * 1.1, 1.5, 1.15, 1.5, pick(LEAF), 11, 8, 5);
      }); seed = keep; }
    { // the homes you can buy; how they look is in homes.js
      const keep = seed, draw = drawHomes({ pick, LEAF, PALM, cyl, log });
      HOMES.forEach((H, i) => { if (!i) return; const [x, z, a] = H.plot, [du, dv] = H.door || [0, 0], P = (u, v) => ({ x: x + Math.cos(a) * u - Math.sin(a) * v, z: z + Math.sin(a) * u + Math.cos(a) * v }), at = (u, v) => P(u + du, v + dv), box = ([u0, u1, v0, v1, h]) => { const p = P((u0 + u1) / 2, (v0 + v1) / 2); solid(p.x, p.z, (u1 - u0) / 2, (v1 - v0) / 2, a, h); }; claim(x, z, H.hx, H.hz + 1.5, a, 0, true);
        [...H.solid, [du - 5, du + 5, dv - 14.9, dv - 4.4, 5]].forEach(box); for (const [u, v] of [...H.post, [-5.1, H.hz - .6], [5.1, H.hz - .6]]) { const p = P(u, v); solid(p.x, p.z, .45, .45, a); } gates.push(P(0, H.hz + 2));
        loc.homes.push(parking({ at, a, home: i, name: H.name, door: { ...at(0, -4.6), h: a - Math.PI / 2 }, ...at(0, 1.5), h: a - Math.PI / 2 }, P, i)); const w = H.hx > 30 ? 5.5 : 4.6; put(x, z, a, L => { L.s.flat(-w, w, H.hz - .2, H.hz + 3.4, .19, 0x8a857c, 0); draw[H.pic](L); }); });
      seed = keep; }
    // A whole city block: a plot by the street with a row of houses behind it
    const cityBlock = (cu, cv, fill) => {
      const keep = seed, [x, z] = M.cg(cu, cv), a = M.CA, P = (u, v) => ({ x: x + Math.cos(a) * u - Math.sin(a) * v, z: z + Math.sin(a) * u + Math.cos(a) * v }), box = (u, v, hx, hz, H) => { const p = P(u, v); solid(p.x, p.z, hx, hz, a, H); }; claim(x, z, 40, 32, a, 0, true);
      fill(P(0, 14.4), a);
      put(x, z, a, L => { for (const [p, q] of [[-40, -24], [24, 40]]) L.s.flat(p, q, -32, 33.5, .12, 0x8d8883, 4); L.s.flat(-24, 24, -32, -2.6, .12, 0x8d8883, 4); L.s.flat(-24, 24, 31.4, 33.5, .12, 0x8d8883, 4); }); [[-26.5, 26, 11], [0, 26, 17], [26.5, 26, 13]].forEach(([u, w, h], i) => { box(u, -20.5, w / 2, 9, h); const p = P(u, -20.5); put(p.x, p.z, a, L => building(L.c, L.g, w, 18, h, {})); });
      for (const u of [-36, -28.5, 28.5, 36]) for (const v of [0, 11, 22]) { const p = P(u, v); (u + v) % 2 ? leafy(p.x, p.z, 1.1) : palm(p.x, p.z, 1); } for (const u of [-32, 32]) for (const v of [5.5, 16.5]) { box(u, v, 1.5, .4, .5); const p = P(u, v); put(p.x, p.z, a, L => { L.c.box(0, 0, 0, 3, .5, .8, 0x6a4a34); L.g.glow(0, .2, 0, 6, 6, [1, .74, .42], .35); }); } seed = keep; };
    cityBlock(-157, 45, (o, a) => { loc.shop = loc.garage = lot(o, a, 'City Motors', 'Tuner', 'tuners'); }); cityBlock(263, 45, gasAt); cityBlock(-157, -135, gasAt);
    // upstate: off-roaders. Beside Market St, where the houses begin: luxury cars
    { const on = (name, x, z) => { const n = M.nearest(x, z); return [M.edges.find(e => e === n.e) || n.e, n.s]; };
      roadside(on('Upstate Rd', 1398, 420), 1, 'Hilltop Cars', 'SUV', 'SUVs');
      roadside(on('Market St', 1222, 1190), 1, 'Belmont Cars', 'Luxury', 'luxury cars');
      // the gas stations outside the city: the port, the residential area, upstate and the west
      for (const [x, z, sd] of [[1842, 1924, -1], [1162, 1491, 1], [1891, 491, 1], [734, 904, -1]]) { const { e, s } = M.nearest(x, z), o = M.at(e, s, sd * (e.w + 20)), a = sd > 0 ? o.h + Math.PI : o.h; claim(o.x, o.z, 24.5, 17.5, a, 0, true); gasAt(o, a); } }
    { // park
      const [x, z] = M.cg(210, -90), a = M.CA; claim(x, z, 94, 79, a, 0, true); const T = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v]; solid(x, z, 7, 7, a, 1);
      put(x, z, a, L => { const s = L.s, m = L.c; s.flat(-94, 94, -79, 79, .02, 0x4a6b2c); s.flat(-94, 94, -3, 3, .03, 0xb09a7c); s.flat(-3, 3, -79, 79, .03, 0xb09a7c); m.box(0, .02, 0, 14, .6, 14, 0xb3aea8); s.flat(-6.4, 6.4, -6.4, 6.4, .64, 0x2f8fb0, 7); m.box(0, .6, 0, 2, 3, 2, 0xb8a890); m.box(0, 3.6, 0, 1, 2, 1, 0xffc531, 2); L.g.glow(0, .7, 0, 12, 12, [1, .7, .4], .5); }); parks.push({ T, a });
      for (let i = 0; i < 74; i++) { const u = rr(-90, 90), v = rr(-75, 75); if (Math.abs(v) < 6 || Math.abs(u) < 6 || hyp(u, v) < 14 || (Math.abs(v - 34) < 6 && u < 0)) continue; const p = T(u, v); R() < .3 ? palm(p[0], p[1], rr(.9, 1.3)) : leafy(p[0], p[1], rr(1, 1.6)); } const p = T(-46, 34); ramp(p[0], p[1], a, 8, 5, 2.1, 'Fountain Flyer'); }
    { // the container lot at the docks
      const x = 1925, z = 1928, a = .02; claim(x, z, 40, 27, a, 0, true); loc.meet = { x: x + 4, z: z + 8, name: 'The Copper Lot' }; put(x, z, a, L => { L.s.flat(-40, 40, -27, 27, -.02, 0x4a4650); for (let u = -36; u < 36; u += 5) L.s.flat(u, u + .3, 16, 25, 0, WHITE); L.g.glow(0, .02, 0, 34, 24, [.75, .3, 1], .5); }); for (let i = 0; i < 3; i++) { solid(x - 27 + i * 20, z - 21, 6, 4.8, a); put(x - 27 + i * 20, z - 21, a, L => stack(L, 3)); } }
    for (const [x, z, h, n, l, w, t] of [[1000, 560, .4, 'Barn Burner', 9, 5, 2.6], [1940, 580, 1.9, 'Harvest Hop', 9, 5, 2.4], [700, 760, -.6, 'Scarecrow', 9, 5, 2.5], [1480, 300, 2.6, 'River Jump', 9, 5, 2.4], [1640, 1938, .3, 'Quay Leap', 9, 5, 2.4], [2330, 1905, 2.4, 'Harbour Hop', 9, 5, 2.4], [1010, 1890, .1, 'Garden Flight', 8, 5, 2.2]]) if (M.clear(x, z) > 7 && M.shore(x, z) > 25 && claim(x, z, l / 2 + 12, w / 2 + 2, h, -2)) ramp(x, z, h, l, w, t, n);
    // piers, cranes and ships outside the sea wall
    // the three piers: you can drive out on them; containers, a red light at the end and a ship alongside
    for (const [x, l, hw, ship] of [[1760, 150, 26, 1], [1900, 190, 30, 1], [2050, 150, 24, 1]]) {
      const end = 2085 + l; for (let v = 0; v < Math.floor((l - 40) / 34); v++) for (const u of [-1, 1]) if (R() < .8) { const X = x + u * (hw - 10), Z = 2122 + v * 34, k = 3; if (claim(X, Z, 8.2, 6.2, Math.PI / 2, 0, true)) { solid(X, Z, k * 1.55, 6, 0, 6); put(X, Z, Math.PI / 2, L => stack(L, k)); } }
      solid(x, end - 5, .4, .4); put(x, end - 5, 0, L => { L.c.box(0, 0, 0, .5, 5, .5, 0x2a2a30); L.c.box(0, 5, 0, 1, 1, 1, 0xff3040, 2); L.g.glow(0, 5.1, 0, 5, 5, [1, .1, .15], .6); for (const v of [-l + 70, -20]) L.g.glow(0, .1, v, 18, 16, [1, .75, .45], .4); });
      if (ship) put(x + hw + 13, end - 48, Math.PI / 2, L => { const m = L.c, c = pick([0x7a2428, 0x1f3f5a, 0x2a4a3a]); m.fr(-32, 26, -6, 6, -1, -34, 32, -7.5, 7.5, 3.4, c, 0, 0x8a4a3a); m.box(-26, 3.4, 0, 9, 8, 11, 0xe8e2d6); m.box(-26, 9, 0, 9.2, 1.1, 11.2, 0x2a3038); m.box(-27, 11.4, 0, 3, 3, 3, c); for (let u = -14; u < 24; u += 7) for (let v = -1; v < 2; v++) m.box(u, 3.4, v * 4, 6, 2.6 * (1 + Math.floor(R() * 2)), 3.4, pick(BOX)); L.g.glow(-20, 3.6, 0, 9, 8, [1, .8, .5], .5); });
    }
    for (const [x, z, h] of [[1750, 2042, 3.14], [1975, 2036, 3.14]]) if (M.clear(x, z) > 12 && M.shore(x, z) > 9) { claim(x, z, 9, 7, h, 0, true); for (const u of [-7, 7]) for (const v of [-5, 5]) solid(x + u * Math.cos(h) - v * Math.sin(h), z + u * Math.sin(h) + v * Math.cos(h), .7, .7); put(x, z, h, crane); }
  }
  // The things along the roads: what stands where follows from the kind of street. Most of them fly when you hit them; the big ones stand firm
  const yards = [], barns = [], parks = [];
  function furnish() {
    const keep = seed; seed = 31415;
    const free = (x, z, r) => { if (gates.some(g => hyp(g.x - x, g.z - z) < 10 + r) || loc.gas.some(g => hyp(g.x - x, g.z - z) < 24 + r) || loc.homes.some(g => hyp(g.x - x, g.z - z) < 9 + r) || alleys.some(q => hyp(q.x - x, q.z - z) < 5 + r) || ramps.some(q => hyp(q.x - x, q.z - z) < 16 + r) || atWork(x, z, r) || Math.abs(M.riverDist(x, z)) < M.RW + 6 + r || M.clear(x, z) < r * .55 || onWay(x, z, r * .8)) return false;
      for (const s of near(x, z)) { const a = x - s.x, b = z - s.z; if (Math.abs(a * s.cs + b * s.sn) < s.hx + r && Math.abs(-a * s.sn + b * s.cs) < s.hz + r) return false; } return !knockNear(x, z, r + 4).some(k => hyp(k.x - x, k.z - z) < r + (k.sz || .5)); };
    const put1 = (t, q, sz = .7, turn = 0) => free(q.x, q.z, sz) && (prop({ t, x: q.x, z: q.z, h: q.h + turn, sz }), true);
    const firm = (t, q, hx, hz, H, sz) => { if (!free(q.x, q.z, sz)) return false; solid(q.x, q.z, hx, hz, q.h, H); prop({ t: 'none', x: q.x, z: q.z, h: 0, sz, down: 1 }); /* keeps other things away */ add(q.x, q.z, ({ c, g }) => { ITEMS.bake(c, t, q.x, q.z, q.h); if (t === 'bus') g.glow(q.x, .23, q.z, 4, 4, [1, .86, .62], .4); }); return true; };
    const chance = p => R() < p;
    for (const e of M.edges) { if (e.kind === 'hwy' || e.kind === 'lane' || e.s1 - e.s0 < 26) continue;
      for (const sd of [-1, 1]) { const L = e.s1 - e.s0, P = (s, o) => { const q = M.at(e, s, sd * (e.w + o)); return { x: q.x, z: q.z, h: q.h - sd * Math.PI / 2 }; }, m = P(e.s0 + L / 2, 2), z = M.zoneAt(m.x, m.z), main = e.kind === 'main', any = (o, t, sz) => { for (let k = 0; k < 4; k++) if (put1(t, P(e.s0 + rr(8, L - 8), o), sz)) return true; return false; };
        if (z === 'city') {
          if (chance(.35)) { if (chance(.4)) any(.8, 'hydrant', .6); continue; } /* a quiet side: not every street needs something */
          let busy = 0; if (chance(main ? .32 : .06)) for (let k = 0, s = e.s0 + L * rr(.35, .6); k < 9 && !busy; k++, s += 1.7) if (firm('bus', P(s, 2.15), .8, 2.1, 2.4, 1.75)) { busy = 1; put1('steelcan', P(s - 3.6, 2.6), .6); }
          for (const [s, d] of [[e.s0 + 5.6, 1], [e.s1 - 5.6, -1]]) { if (chance(.42)) put1(main ? 'steelcan' : 'can', P(s, .95), .6); if (chance(.13)) put1('mailbox', P(s + d * 1.9, 1.05), .6); else if (chance(.13)) put1('news', P(s + d * 2.6, 1.05), 1.1); }
          if (!busy && chance(.17)) { const n = 2 + Math.floor(R() * 2), s0 = e.s0 + rr(14, Math.max(15, L - 14 - n * 3.3)); let k = 0; for (let i = 0; i < n; i++) if (put1('cafe', P(s0 + i * 3.3, 2.5), 1.4, rr(0, 6))) k++; if (k > 1) { put1('planter', P(s0 - 2.9, 2.5), 1.05); put1('planter', P(s0 + n * 3.3 - .4, 2.5), 1.05); busy = 1; } }
          if (!busy && main && chance(.35)) { const s = e.s0 + rr(14, L - 14); if (put1('bench', P(s, 2.7), 1)) { put1('planter', P(s + 2.8, 2.7), 1.05); } }
          if (!busy && chance(.16)) for (let s = e.s0 + 15; s < e.s1 - 13; s += 11) put1('meter', P(s, .55), .3);
          if (chance(.35)) any(.8, 'hydrant', .6);
          if (!busy && chance(main ? .1 : .26)) { const s = e.s0 + rr(10, L - 10); put1('bags', P(s, 3.1), .8, rr(0, 6)); if (chance(.6)) put1('cartons', P(s + 1.9, 3), .8, rr(-.4, .4)); }
        } else if (z === 'port') {
          if (chance(.25)) any(.9, 'hydrantY', .6); if (chance(.2)) any(1, 'steelcan', .6);
          for (let n = Math.floor(L / 45), i = 0; i <= n; i++) { if (!chance(.5)) continue; const s = e.s0 + 9 + (L - 18) * (i + R()) / (n + 1); if (chance(.3)) firm('dumpster', P(s, 4.3), .9, 1.45, 1.5, 1.6); else put1('pallets', P(s, 3.8), 1, rr(-.3, .3)); if (chance(.5)) put1(chance(.5) ? 'crate' : 'pallets', P(s + 2.3, 3.7 + rr(-.3, .3)), .8, rr(-.5, .5)); if (chance(.4)) put1('barrels', P(s - 2.8, 3.6), 1.1, rr(0, 6)); if (chance(.12)) put1('bags', P(s + 4.4, 3.6), .8); }
        } else if (z === 'res') {
          if (chance(.25)) any(.8, chance(.5) ? 'hydrant' : 'hydrantW', .6); if (chance(.07)) put1('mailbox', P(e.s0 + 7, 1), .6);
          if (e.name === 'West Shore Rd' && chance(.45)) { const s = e.s0 + rr(10, L - 10); if (put1('benchB', P(s, 2.6), 1.1)) put1('can', P(s + 2.4, 2.6), .6); }
        } } }
    // gardens: a shed at the back, and the wheelie bins beside the driveway. The house itself says where its shed goes
    const no = new Proxy(() => no, { get: () => no }), hold = seed; let S = null; const sheds = yards.map(y => { S = null; seed = y.seed; house({ c: no, s: no, g: no, shed: (u, v) => { S = [u, v]; } }, y.w, y.d); return S; }); seed = hold;
    yards.forEach((y, i) => { const c = Math.cos(y.a), s = Math.sin(y.a), P = (u, v, h) => ({ x: y.x + c * u - s * v, z: y.z + s * u + c * v, h: y.a + h }), q = sheds[i];
      if (q) firm(['shed', 'shed', 'shedB', 'shedC'][Math.floor(R() * 4)], P(q[0], q[1], Math.PI / 2), 1.35, 1.25, 2.2, 1.4);
      if (chance(.35)) put1('bins', P(y.w * .33 + (chance(.5) ? 2.9 : -2.9), y.d / 2 + rr(4.6, 6.2), Math.PI / 2), .8); });
    // farms: fruit and crates in the yard in front of the barn
    for (const y of barns) { const c = Math.cos(y.a), s = Math.sin(y.a), P = (u, v) => ({ x: y.x + c * u - s * v, z: y.z + s * u + c * v, h: y.a + rr(0, 6) }); for (const [t, u, v] of [['fruit', -14, 7], ['fruit', -12.4, 7.6], ['fruit', -13.4, 9], ['crate', -2, 7], ['barrels', 2, 5], ['pallets', -17.5, 9], ['fruit', 4, 17]]) if (chance(.5)) put1(t, P(u + rr(-.3, .3), v + rr(-.3, .3)), .75); }
    // the park: benches and flowers along the paths
    for (const { T, a } of parks) for (const u of [-60, -30, 30, 60]) for (const v of [-4.6, 4.6]) { const P = (u, v) => { const p = T(u, v); return { x: p[0], z: p[1], h: a + (v > 0 ? -1 : 1) * Math.PI / 2 }; }; put1('benchC', P(u, v), 1); put1('planter', P(u + 3.2, v), 1); if (v > 0) put1('can', P(u - 2.4, v), .6); }
    seed = keep;
  }
  // Towards the border of an area buildings get lower and the neighbours mix in
  const edgeD = (x, z) => Math.min(Math.abs(z - M.farmZ(x)), z < 1720 ? hwyD(x, z) - 12 : 999);
  const mixZone = (x, z) => { const k = M.zoneAt(x, z); const f = z - M.farmZ(x), r = R(); if (k === 'farm') return f > -170 && r < .75 * cl01(1.2 + f / 170) ? 'res' : k; if (k === 'city' && f < 130 && r < .85 - f / 160) return 'res'; if (k === 'city' && z > 1600 && r < .5 - (1700 - z) / 200) return 'port'; if (k === 'port' && z < 1790 && r < .5 - (z - 1700) / 180) return 'city'; if (k === 'green') return 'res'; return k; };
  function town() {
    const core = M.cg(-30, 40);
    // City: first a building on every street corner, then the rows between them, wall to wall, with a passage here and there.
    // How high: the middle of the city is highest, and neighbours differ
    const tall = (x, z) => { const q = hyp(x - core[0], z - core[1]); let h = q < 170 ? rr(20, 44) : q < 330 ? rr(12, 27) : rr(8, 18); if (R() < .08) h += 10; return Math.max(5.5, h * (.3 + .7 * cl01((edgeD(x, z) - 20) / 230))); };
    const names = [1, 5, 9, 13, 3, 8, 11, 4, 14, 10, 6, 12]; let nth = 0; /* neighbours never have the same shop */ const block = (x, z, a, w, d, faces, h = tall(x, z)) => { const k = names[nth++ % 12]; solid(x, z, w / 2, d / 2, a, h); put(x, z, a, L => building(L.c, L.g, w, d, h, { faces, k })); return true; }, BACK = 4.2;
    for (const n of M.nodes) for (const c of n.corners || []) {
      const [p, q] = [c.p, c.q]; if (!p || !q || [p, q].some(h => h.e.kind === 'hwy' || h.e.kind === 'lane')) continue; const u = [Math.cos(p.ang), Math.sin(p.ang)], v = [Math.cos(q.ang), Math.sin(q.ang)], sn = Math.abs(u[0] * v[1] - u[1] * v[0]); if (sn < .92) continue;
      const K = BACK + .15, B = [c.C.x + (u[0] + v[0]) * K / sn, c.C.z + (u[1] + v[1]) * K / sn], sg = Math.sign(u[0] * v[1] - u[1] * v[0]), t = [-u[1] * sg, u[0] * sg]; if (mixZone(B[0] + (u[0] + t[0]) * 9, B[1] + (u[1] + t[1]) * 9) !== 'city') continue;
      for (let k = 0; k < 5; k++) { const w = rr(16, 25) - k * 1.6, d = rr(16, 23) - k * 1.4, x = B[0] + u[0] * w / 2 + t[0] * d / 2, z = B[1] + u[1] * w / 2 + t[1] * d / 2, a = Math.atan2(t[0], -t[1]); /* its front looks at the first street */ if (claim(x, z, w / 2, d / 2, a, 3.6)) { block(x, z, a, w, d, [[0, 1], [Math.cos(a) * u[0] + Math.sin(a) * u[1] > 0 ? -1 : 1, 0]]); break; } } }
    for (const e of M.edges) { if (e.kind === 'hwy' || e.kind === 'lane') continue; for (const sd of [1, -1]) { let from = null; const D0 = rr(17, 22), spot = (s, w, d, o = 0) => { const p = M.at(e, s, sd * (e.w + BACK + o + d / 2)); return { x: p.x, z: p.z, a: sd > 0 ? p.h + Math.PI : p.h }; }, free = s => { const p = spot(s, 1, 14), c = M.at(e, s, sd * (e.w + 12)); return s < e.s1 - 1 && M.zoneAt(c.x, c.z) === 'city' && claim(p.x, p.z, .5, 7, p.a, 3.6, false, true); };
      const row = (a, b) => { let L = b - a; if (L < 9) return; const hole = L > 40 && R() < .5 ? rr(7.5, 9.5) : 0, n = Math.max(1, Math.round((L - hole) / rr(16, 23))), W = Array.from({ length: n }, () => rr(.75, 1.3)), sum = W.reduce((x, y) => x + y, 0), at0 = hole ? 1 + Math.floor(R() * (n - 1)) : -1; let s = a; W.forEach((k, i) => { if (i === at0) { const g = M.at(e, s + hole / 2, sd * (e.w - 3)); way(g.x, g.z, g.h + sd * Math.PI / 2, 34, hole / 2 - .8, 'passage'); s += hole; } const w = k / sum * (L - hole), d = D0 + rr(-2, 2); for (const f of [1, .93, .84]) { const p = spot(s + w / 2, w, d * f), z = mixZone(p.x, p.z); if (z === 'res') break; if (claim(p.x, p.z, w * f / 2 - .1, d * f / 2, p.a, 3.6)) { block(p.x, p.z, p.a, w * f - .2, d * f, [[0, 1]]); break; } } s += w; }); };
      for (let s = e.s0 + .5; s < e.s1 + 1; s += 1) { const f = free(s); if (f && from === null) from = s; if (!f && from !== null) { row(from - .4, s - .6); from = null; } } } }
    // the rows of houses, warehouses and farms
    const wave = (e, sd, s) => Math.sin(s * .045 + e.id * 1.7 + sd) * .6 + Math.sin(s * .13 + e.id * 4.1) * .4; // houses stand a little further back or forward, but close to their neighbours
    for (const e of M.edges) { if (e.kind === 'hwy') continue; for (const sd of [1, -1]) for (let s = e.s0 + (e.kind === 'lane' ? 1 : 6); s < e.s1 - 8;) {
      const c = M.at(e, s + 8, sd * (e.w + 12)), z = mixZone(c.x, c.z); let w, d, back, gap, h, k = z;
      if (z === 'city') { s += 6; continue; } else if (z === 'port') { w = rr(26, 44); d = rr(18, 28); back = 6; gap = rr(5, 9); h = rr(7, 10); } else if (z === 'res') { if (R() < .07) { s += rr(16, 26); continue; } /* an empty lot */ const big = R() < .16; w = big ? rr(15, 18.5) : rr(10, 14.5); d = big ? rr(10.5, 12.5) : rr(8.5, 11); back = 8 + wave(e, sd, s) * 2.6 + rr(-.5, .5) + (big ? 1.5 : 0); gap = (R() < .3 ? rr(10, 15) : rr(6, 9.5)) * (M.zoneAt(c.x, c.z) === 'farm' ? 2.6 : 1); h = 5; } else if (z === 'farm') { w = 50; d = 46; back = 9; gap = rr(150, 260); h = 6; } else { s += 14; continue; }
      if (s + w > e.s1 - (z === 'farm' ? 10 : e.kind === 'lane' ? -1 : 4)) { s = e.s1; continue; } if (z !== 'farm' && [-.33, 0, .33].some(k => { const q = M.at(e, s + w * (.5 + k), sd * (e.w - 2)); return atWork(q.x, q.z, -10); })) { s += 4; continue; } /* no driveway behind a roadwork */ const p = M.at(e, s + w / 2, sd * (e.w + back + d / 2)), a = (sd > 0 ? p.h + Math.PI : p.h) + (z === 'res' ? rr(-.05, .05) : 0), y = z === 'res' ? { hx: w / 2 + 3, hz: d / 2 + 4, o: -3 } : { hx: w / 2, hz: d / 2, o: 0 }, q = claim(p.x + Math.sin(-a) * y.o, p.z + Math.cos(a) * y.o, y.hx, y.hz, a, z === 'city' ? 3.9 : z === 'res' ? 3.4 : 5); if (!q) { s += 5; continue; }
      const V = (u, v) => [p.x + Math.cos(a) * u - Math.sin(a) * v, p.z + Math.sin(a) * u + Math.cos(a) * v], front = back - (e.kind === 'lane' ? 0 : 2.6);
      if (z === 'port') { solid(p.x, p.z, w / 2, d / 2, a, h); put(p.x, p.z, a, L => warehouse(L, w, d, h)); for (let n = Math.max(1, Math.floor(w / 9)), i = 0; i < n; i++) way(...V(-w / 2 + (i + .5) * w / n, d / 2), a + Math.PI / 2, back + 3, Math.min(5, w / n - 1.4) / 2 + .2, 'warehouse'); } else if (z === 'res') { solid(p.x, p.z, w / 2, d / 2, a, h); { const farm = M.zoneAt(p.x, p.z) === 'farm', wing = R() < .4; if (wing) { const g = V(w * .33, d / 2 + .85); solid(g[0], g[1], 1.85, .85, a, 3); } way(...V(w * .33, d / 2), a + Math.PI / 2, back + 3, 1.9, 'driveway'); way(...V(0, d / 2), a + Math.PI / 2, back, 1, 'door'); put(p.x, p.z, a, L => { L.farm = farm; L.front = front; L.wing = wing; house(L, w, d); }); } yards.push({ x: p.x, z: p.z, a, w, d, seed: at(p.x, p.z).f[at(p.x, p.z).f.length - 1][0] }); }
      else { const S = (u, v, hx, hz) => solid(p.x + Math.cos(a) * u - Math.sin(a) * v, p.z + Math.sin(a) * u + Math.cos(a) * v, hx, hz, a, 6); S(-8, -4, 10, 6.5); S(7, -8, 2.4, 2.4); S(13, -6, 2, 2); S(13, 8, 5.5, 4.5); put(p.x, p.z, a, barn); barns.push({ x: p.x, z: p.z, a }); } s += w + gap; } }
    // behind the rows: lower buildings along the same lines, then courtyards with lawns and parking, and container yards at the port
    for (const e of M.edges) { if (e.kind === 'hwy' || e.kind === 'lane') continue; for (const sd of [1, -1]) for (let s = e.s0 + 12; s < e.s1 - 12; s += rr(24, 34)) { const w = rr(13, 21), d = rr(10, 14), o = 4.2 + 21 + rr(9, 12) + d / 2, p = M.at(e, s, sd * (e.w + o)), a = sd > 0 ? p.h + Math.PI : p.h; if (M.zoneAt(p.x, p.z) !== 'city' || R() < .25 || !claim(p.x, p.z, w / 2 + 3.6, d / 2 + 3.6, a, 14, false, true)) continue; claim(p.x, p.z, w / 2, d / 2, a, 14); block(p.x, p.z, a, w, d, [], rr(5, 10) * (.6 + .4 * cl01(edgeD(p.x, p.z) / 150))); } }
    const lined = (x, z) => { const n = M.nearest(x, z); return n ? n.h : M.CA; };
    for (let i = 0; i < 5200; i++) { const x = rr(1420, 2520), z = rr(930, 2060), k = M.zoneAt(x, z);
      if (k === 'city' && (grassOn(x, z, hwyD(x, z)) > .35 || M.clear(x, z) > 58 || ['hwy', 'lane'].includes((M.nearest(x, z) || { e: {} }).e.kind))) { // the green belt: trees in groves, with open grass between them
        if (Math.sin(x * .031 + 1.3) + Math.sin(z * .037 + x * .011) > .25 && claim(x, z, 1.7, 1.7, 0, 4)) R() < .3 ? pine(x, z, rr(1, 1.6)) : leafy(x, z, rr(.9, 1.6)); }
      else if (k === 'city') { const big = i < 2600, park = R() < .42, hx = park ? 11.5 : big ? rr(8, 13) : rr(4.5, 7), hz = park ? 7.6 : big ? rr(6, 9) : rr(4, 6), a = lined(x, z) + (R() < .5 ? 0 : Math.PI / 2); if (!claim(x, z, hx + 1, hz + 1, a, 7)) continue; const T = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v];
        if (park) { put(x, z, a, L => { L.s.flat(-hx, hx, -hz, hz, .012, 0x55525c); for (let u = -hx + .6; u <= hx; u += 3.15) for (const v of [-1, 1]) L.s.flat(u - .07, u + .07, v > 0 ? 2.4 : -hz + .4, v > 0 ? hz - .4 : -2.4, .03, WHITE); }); for (let u = -hx + 2.2; u < hx - 1; u += 3.15) for (const v of [-1, 1]) if (R() < .42) { const p = T(u, v * 5), o = { x: p[0], z: p[1], h: a + v * Math.PI / 2, k: Math.floor(R() * 5), c: Math.floor(R() * 8) }; add(p[0], p[1], C => CARS.bake(C.c, o)); solid(p[0], p[1], 2.6, 1.15, o.h, 1.4); } }
        else { put(x, z, a, L => { const s = L.s; s.flat(-hx, hx, -hz, hz, .012, 0xa79f92); s.flat(-hx + .5, hx - .5, -hz + .5, hz - .5, .03, 0x4a6b2c, 0); }); for (let n = 1 + Math.floor(hx * hz / 26), i = 0; i < n; i++) { const p = T(rr(-hx + 1.8, hx - 1.8), rr(-hz + 1.8, hz - 1.8)); leafy(p[0], p[1], rr(.8, 1.25)); } } }
      else if (k === 'port' && i % 3 === 0) { const a = lined(x, z) + (R() < .5 ? 0 : Math.PI / 2), nu = 1 + Math.floor(R() * 2.4), nv = 1 + Math.floor(R() * 2.2), n = 2 + Math.floor(R() * 3), du = 13.2, dv = n * 3.1 + 7.5; if (claim(x, z, nu * du / 2 + 1, nv * dv / 2, a, 6)) for (let p = 0; p < nu; p++) for (let q = 0; q < nv; q++) { if (R() < .1) continue; const u = (p - (nu - 1) / 2) * du, v = (q - (nv - 1) / 2) * dv, X = x + Math.cos(a) * u - Math.sin(a) * v, Z = z + Math.sin(a) * u + Math.cos(a) * v; solid(X, Z, 6, n * 1.55, a); put(X, Z, a, L => stack(L, n)); } } }
    // trees
    const wood = (n, x0, x1, z0, z1, f) => { for (let i = 0; i < n; i++) { const x = rr(x0, x1), z = rr(z0, z1); if (M.shore(x, z) < 14) continue; f(x, z, M.zoneAt(x, z)); } };
    wood(2600, 380, 2660, 700, 2080, (x, z, k) => { if (k !== 'res' && k !== 'green') return; if (M.shore(x, z) < 34 && R() < .5 && claim(x, z, 1.2, 1.2, 0, 3)) return palm(x, z, rr(.9, 1.2)); if (claim(x, z, 1.8, 1.8, 0, 3)) R() < .3 ? pine(x, z, rr(1, 1.7)) : leafy(x, z, rr(1, 1.7)); });
    for (let i = 0; i < 90; i++) { const x = rr(380, 2420), z = rr(60, 980), a = -.16 + (R() < .5 ? 0 : Math.PI / 2), n = 4 + Math.floor(R() * 7); for (let k = 0; k < n; k++) { const X = x + Math.cos(a) * k * 7 + rr(-1, 1), Z = z + Math.sin(a) * k * 7 + rr(-1, 1); if (M.zoneAt(X, Z) === 'farm' && M.shore(X, Z) > 16 && claim(X, Z, 1.6, 1.6, 0, 3)) R() < .4 ? pine(X, Z, rr(1, 1.5)) : leafy(X, Z, rr(1, 1.5)); } }
    for (let i = 0; i < 260; i++) { const x = rr(400, 2420), z = rr(80, 960); if (M.zoneAt(x, z) === 'farm' && M.shore(x, z) > 20 && claim(x, z, 1.4, 1.4, 0, 4)) { solid(x, z, 1, 1, 0, 1.6); add(x, z, ({ c }) => { const q = (Math.abs(x * 13 + z * 7) | 0) % 10; ITEMS.bake(c, q < 6 ? 'bale' : q < 8 ? 'baleB' : 'baleC', x, z, x * z % 3); }); } }
    wood(700, 260, 2800, 1900, 2260, (x, z, k) => { if (k === 'res' && claim(x, z, 1.8, 1.8, 0, 3)) R() < .3 ? pine(x, z, rr(1, 1.7)) : leafy(x, z, rr(1, 1.7)); }); wood(160, 210, 2800, -100, 900, (x, z, k) => { if (k === 'farm' && claim(x, z, 1.8, 1.8, 0, 3)) R() < .6 ? pine(x, z, rr(1, 1.6)) : leafy(x, z, rr(1, 1.6)); });
    { // a belt of trees and bushes along the borders
      // simple shapes: there are a lot of them
      const blob = (m, x, y, z, a, b, c) => m.ell(x, y, z, a, b, c, pick(LEAF), 11, 6, 4), bush = (x, z, s) => add(x, z, ({ c: m }) => { for (let i = 0; i < 2; i++) blob(m, x + rr(-.8, .8) * s, .5 * s, z + rr(-.8, .8) * s, rr(.9, 1.4) * s, rr(.6, .9) * s, rr(.9, 1.4) * s); });
      const tree = (x, z, s) => { solid(x, z, .4, .4); add(x, z, ({ c: m }) => { m.box(x, 0, z, .3 * s, 2.2 * s, .3 * s, 0x4f4032); for (let i = 0; i < 3; i++) blob(m, x + rr(-.9, .9) * s, (2.7 + rr(0, 1.4)) * s, z + rr(-.9, .9) * s, rr(1.1, 1.6) * s, rr(.9, 1.2) * s, rr(1.1, 1.6) * s); }); };
      for (let i = 0; i < 52000; i++) { const x = rr(300, 2640), z = rr(700, 1760), f = z - M.farmZ(x), k = M.zoneAt(x, z), port = z > 1660 && x > 1450; if (f < -32 || (f > 40 && x < 1750 && !port)) continue; let d = Math.abs(f + 6); if (f > 0 && x > 1750) d = Math.min(d, Math.abs(hwyD(x, z) - 27)); if (port) d = Math.min(d, Math.abs(z - 1700) + 14); if (d > 26 || R() > 1.05 - d / 26 || Math.abs(M.riverDist(x, z)) < 32) continue; const big = R() < .55; if (!claim(x, z, big ? 1.8 : 1, big ? 1.8 : 1, 0, big ? 3 : 2)) continue; if (!big) bush(x, z, rr(.8, 1.4)); else k === 'farm' && R() < .5 ? pine(x, z, rr(1.1, 1.7)) : tree(x, z, rr(1.1, 1.8)); }
    }
    // hiding spots for lost cars; a car must be able to drive in from a road in a straight line
    const inWay = (x, z, r) => near(x, z).some(s => { const a = x - s.x, b = z - s.z; return Math.abs(a * s.cs + b * s.sn) < s.hx + r && Math.abs(-a * s.sn + b * s.cs) < s.hz + r; }), reach = (x, z) => { for (let k = 0; k < 24; k++) { const c = Math.cos(k * .2618), q = Math.sin(k * .2618); for (let d = 0; d < 64; d += 1.5) { const X = x + c * d, Z = z + q * d; if (M.clear(X, Z, 0) < 0) return true; if (inWay(X, Z, 1.6)) break; } } return false; };
    for (let i = 0; i < 9000 && alleys.length < 64; i++) { const x = rr(420, 2560), z = rr(120, 2040), c = M.clear(x, z), k = M.zoneAt(x, z); if (c < 9 || c > 34 || k === 'green' || alleys.filter(q => q.k === k).length > 15 || alleys.some(q => hyp(q.x - x, q.z - z) < 70)) continue; const n = M.nearest(x, z), a = n.h; if (reach(x, z) && claim(x, z, 3.4, 3.4, a, 6)) alleys.push({ x, z, h: a, k }); }
  }
  function build() { atlas(); seed = 777; findWorks(); places(); town(); streets(); roadworks(); furnish(); /* streets after town: lamps, trees and parked cars leave the ways in free */ edgesOfLand(); base(); }
  // Bridges. Three are made of steel beams and three hang in cables; no two are alike. draw(bar, X, W, B): X is half the length, W how far out the sides stand,
  // and bar(from, to, thickness, color) takes points as [along the bridge, height, to the right]
  const girder = (m, a, b, t, col, t2 = t, mat = 0) => { const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], n = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, d = n(b.map((v, i) => v - a[i])), u0 = n(cr(Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0], d)), v0 = cr(d, u0), P = (q, i, j) => q.map((x, k) => x + u0[k] * i * t / 2 + v0[k] * j * t2 / 2);
    for (const [i, j, k, l] of [[1, -1, 1, 1], [-1, 1, -1, -1], [1, 1, -1, 1], [-1, -1, 1, -1]]) m.quad(P(a, i, j), P(a, k, l), P(b, k, l), P(b, i, j), col, mat); m.quad(P(b, -1, -1), P(b, 1, -1), P(b, 1, 1), P(b, -1, 1), col, mat); };
  const truss = (high, cross) => (bar, X, W, B) => { const n = 8, w = 2 * X / n, y = i => i <= 0 || i >= n ? .5 : high(i / n * 2 - 1), x = i => -X + i * w, C = B.col;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const z = s * W; bar([x(i), y(i), z], [x(i + 1), y(i + 1), z], .62, C); if (i) bar([x(i), .5, z], [x(i), y(i), z], .42, C); if (i && i < n - 1) { const up = i < n / 2; if (up || cross) bar([x(i), y(i), z], [x(i + 1), .5, z], .32, B.dark); if (!up || cross) bar([x(i), .5, z], [x(i + 1), y(i + 1), z], .32, B.dark); } }
    for (let i = 1; i < n; i += 2) { bar([x(i), y(i) + .1, -W], [x(i), y(i) + .1, W], .5, C); for (const s of [-1, 1]) bar([x(i), y(i) - 2, s * W], [x(i), y(i), s * (W - 2.4)], .28, C); } };
  const BRIDGE = {
    'Canal St': { steel: 1, col: 0x3f7a68, dark: 0x35685a, draw: truss(() => 6.2) }, // green, with a straight top
    'Upstate Rd': { steel: 1, col: 0x8e3f2a, dark: 0x733220, draw: truss(u => 3.4 + 5 * (1 - u * u)) }, // rust red, with a curved top
    'ring north': { steel: 1, col: 0x5b7088, dark: 0x4a5c70, draw: truss(() => 7.4, 1) }, // blue grey, with crosses
    'Market St': { col: 0xe6e4dc, dark: 0x8d8f94, light: [.6, .78, 1], draw(bar, X, W, B) { // white: one gate in the middle and cables that spread out from its top
      const v = W - 1.2; for (const s of [-1, 1]) { bar([0, -1, s * (W + 1.2)], [0, 17, s * v], 1.5, B.col, 1.9); bar([0, 17, s * v], [0, 22, s * v], 1.3, B.col, 1.6); bar([0, 22, s * v], [0, 22.6, s * v], .7, 0xff3020, .7, 2); for (let i = 1; i <= 8; i++) for (const d of [-1, 1]) bar([d * .4, 11 + i * 1.25, s * v], [d * i * X / 8.3, .9, s * W], .17, 0xf4f2ec); } bar([0, 17.2, -v], [0, 17.2, v], 1.1, B.col); } },
    'West Shore Rd': { col: 0xb4402a, dark: 0x8a3020, light: [1, .72, .42], draw(bar, X, W, B) { // red: two gates with a cable that hangs between them
      const g = X * .56, T = 13.5, top = u => { const a = Math.abs(u); return a < g ? 2.4 + (T - 2.4) * (u / g) ** 2 : 1.1 + (T - 1.1) * ((X - a) / (X - g)) ** 1.5; }; for (const s of [-1, 1]) { const z = s * W; for (const d of [-g, g]) { bar([d, -1, z], [d, T + .6, z], 1.15, B.col, 1.5); bar([d, T + .6, z], [d, T + 1.1, z], .6, 0xff3020, .6, 2); } const n = 28; for (let i = 0; i < n; i++) { const a = -X + i * 2 * X / n, b = a + 2 * X / n; bar([a, top(a), z], [b, top(b), z], .36, B.col); if (i && top(a) > 2.6 && Math.abs(Math.abs(a) - g) > .8) bar([a, .9, z], [a, top(a), z], .13, 0xd8b0a4); } } for (const d of [-g, g]) for (const y of [T - .6, T - 4]) bar([d, y, -W], [d, y, W], .8, B.col); } },
    'ring south': { col: 0xc9c7c0, dark: 0x6d6f74, light: [.6, .78, 1], draw(bar, X, W, B) { // concrete: two legs that meet high above the road, and yellow cables side by side
      const T = 23, leg = y => 1 + (W + .4) * (1 - y / T); for (const s of [-1, 1]) { bar([0, -1, s * leg(-1)], [0, T, s * leg(T)], 1.7, B.col, 2); for (let i = 1; i <= 8; i++) for (const d of [-1, 1]) { const y = 4 + i * 2.2; bar([d * .6, y, s * leg(y)], [d * i * X / 8.3, .9, s * W], .2, 0xe8b428); } } bar([0, T, -1.6], [0, T, 1.6], 2, B.col, 2.4); bar([0, T + 1.2, 0], [0, T + 1.8, 0], .7, 0xff3020, .7, 2); } },
  };
  // Traffic lights stand at every crossing. The road that goes on through the crossing (the biggest one, if there are two) has one turn
  // and the streets across it the other: 0 red, 1 yellow, 2 green. After yellow all are red for a second and a half
  const lit = M.nodes.filter(n => n.arms.length > 2), SIZE = ['lane', 'res', 'st', 'main', 'hwy'];
  for (const n of lit) { const m = n.arms.filter(a => n.arms.some(b => b !== a && b.e.name === a.e.name)).sort((a, b) => SIZE.indexOf(b.e.kind) - SIZE.indexOf(a.e.kind))[0] || n.arms[0], z = M.zoneAt(n.x, n.z); n.lit = 1; for (const a of n.arms) { a.side = a.e.name === m.e.name ? 0 : 1; a.walk = (z === 'city' || z === 'port') && a.e.kind !== 'hwy' && a.e.kind !== 'lane'; a.line = a.stop + (a.walk ? 4.6 : 1); } } // line: where the cars stop, behind the zebra if there is one
  const LIGHT = 12, signal = (n, a, t) => { const q = ((t + n.id * 7.3) % (LIGHT * 2) + LIGHT * 2) % (LIGHT * 2) - a.side * LIGHT; return q < 0 || q >= LIGHT - 1.5 ? 0 : q < 8.5 ? 2 : 1; };
  const api = { lit, signal, nodes: M.nodes, edges: M.edges, near, solid, blocks, build, loc, alleys, ramps, works, inHole, ways, onWay, display, ground, knockNear, stream, nearestEdge: (x, z) => M.nearest(x, z), gps: M.gps, path: M.path, pathAt: M.pathAt, edgesNear: M.edgesNear, base: null, live, chunks };
  return api;
})();
