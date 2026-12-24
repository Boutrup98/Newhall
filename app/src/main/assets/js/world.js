// Newhall, Old Town: road grid, blocks, props, solids, routes.
'use strict';
const W = (() => {
  let seed = 90210; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rr = (a, b) => a + R() * (b - a), pick = a => a[Math.floor(R() * a.length)];
  const xs = [0, 90, 170, 270, 350, 450, 530, 630], zs = [0, 80, 180, 260, 360, 440, 540], HW = 8;
  const vNames = ['Tannery St', 'Quill St', 'Mercer Ave', 'Lantern St', 'Foundry St', 'Ferry Ave', 'Copper St', 'Eastwall Rd'];
  const hNames = ['North Quay', 'Brick Lane', 'Market St', 'Saddler St', 'Canal St', 'Tollgate Rd', 'Riverside Dr'];
  const merges = [[2, 1, 'h', 'park'], [5, 3, 'v', 'meet'], [0, 3, 'h', 'yard'], [3, 5, 'h', 'build'], [6, 1, 'v', 'build']];
  const special = { '4,2': 'henry', '1,4': 'plaza', '1,1': 'home' };
  const N = (i, j) => i + j * 8, nodes = [];
  for (let j = 0; j < 7; j++) for (let i = 0; i < 8; i++) nodes.push({ i, j, x: xs[i], z: zs[j], e: [] });
  const cut = new Set(merges.map(([i, j, d]) => d === 'h' ? `${N(i + 1, j)}-${N(i + 1, j + 1)}` : `${N(i, j + 1)}-${N(i + 1, j + 1)}`));
  const edges = [];
  const link = (a, b) => { if (cut.has(`${a}-${b}`)) return; const A = nodes[a], B = nodes[b], e = { id: edges.length, a, b, len: Math.abs(A.x - B.x) + Math.abs(A.z - B.z), name: A.x === B.x ? vNames[A.i] : hNames[A.j] }; edges.push(e); A.e.push([b, e]); B.e.push([a, e]); };
  for (let j = 0; j < 7; j++) for (let i = 0; i < 8; i++) { if (i < 7) link(N(i, j), N(i + 1, j)); if (j < 6) link(N(i, j), N(i, j + 1)); }

  // solids in a spatial hash ------------------------------------------------
  const CELL = 30, grid = new Map(), solids = [];
  const solid = (x0, x1, z0, z1, h = 5) => { const s = { x0, x1, z0, z1, h }; solids.push(s); for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) { const k = a + ',' + b; grid.has(k) ? grid.get(k).push(s) : grid.set(k, [s]); } return s; };
  const near = (x, z) => grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || [];
  // chunks ------------------------------------------------------------------
  const CH = 90, chunks = new Map();
  const at = (x, z) => { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let c = chunks.get(k); if (!c) chunks.set(k, c = { x: (Math.floor(x / CH) + .5) * CH, z: (Math.floor(z / CH) + .5) * CH, s: new GFX.Mesh(), c: new GFX.Mesh(), g: new GFX.Mesh() }); return c; };

  // sign atlas --------------------------------------------------------------
  const signs = ["HENRY'S AUTOS", 'NOODLE KING', 'OLD TOWN GARAGE', 'PAWN & LOAN', 'CLUB VIOLET', 'LUCKY TYRES', 'BRICK LANE BAKERY', "PETE'S PRESTIGE", 'HOTEL ORIEL', 'NEWHALL RADIO', 'TANNERY GYM', 'VINYL VAULT', 'ALL NIGHT LAUNDRY', 'CAFE LANTERN', 'QUAY CINEMA', 'KEBAB PALACE'];
  const sc = [['#ff9d2e', '#1a0d04'], ['#0c0a14', '#ff4d7a'], ['#0c0a14', '#35e0d6'], ['#f4efe6', '#1a1720'], ['#0c0a14', '#c08cff'], ['#0c0a14', '#ffb347'], ['#d92c4a', '#fff4ec'], ['#12305c', '#e8f0ff']];
  function atlas() {
    const c = document.createElement('canvas'); c.width = c.height = 2048; const g = c.getContext('2d'); g.scale(2, 2);
    signs.forEach((t, i) => { const y = i * 64, [b, f] = sc[i % 8]; g.fillStyle = b; g.fillRect(0, y, 1024, 64); g.fillStyle = f; g.font = '800 40px Montserrat, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(512, y + 34); g.scale(2.2, 1); g.fillText(t, 0, 0, 430); g.restore(); });
    GFX.texture(c);
  }
  function sign(m, k, x, y, z, w, h, nx, nz) {
    const rx = nz, rz = -nx, v1 = 1 - k * 64 / 1024, v0 = v1 - 64 / 1024, a = [x - rx * w / 2, y, z - rz * w / 2], b = [x + rx * w / 2, y, z + rz * w / 2];
    m.quad(a, b, [b[0], y + h, b[2]], [a[0], y + h, a[2]], 0xffffff, 5, [[0, v0], [1, v0], [1, v1], [0, v1]], [1, 1]);
  }
  const walls = [0x8f5a4c, 0xa98560, 0x5f7f80, 0x7d6070, 0xb8a488, 0x6f7a94, 0xa07068, 0x8a8494, 0xb59468, 0x6d8490];
  const roofs = [0x4a4a50, 0x565258, 0x434650, 0x5c5450];
  const knock = [], trees = [], alleys = [], ramps = [], display = [], beacons = [];

  function palm(x, z, s = 1) {
    const m = at(x, z).c, h = 7.5 * s, lx = rr(-.8, .8), lz = rr(-.8, .8), T = t => [x + lx * t * t, h * t, z + lz * t * t], P = []; for (let i = 0; i <= 5; i++) { const r = []; for (let k = 0; k <= 2; k++) { const c = T(k / 2), a = -i / 5 * 6.2832, q = (.2 - .09 * k / 2) * s; r.push([c[0] + Math.cos(a) * q, c[1], c[2] + Math.sin(a) * q]); } P.push(r); } m.grid(P, () => [0x7a6650, 0]);
    const c = T(1); for (let i = 0; i < 10; i++) { const a = i * 2.4 + rr(0, .4), L = rr(2.3, 3.1) * s, up = rr(.1, 1.1), G2 = [], ca = Math.cos(a), sa = Math.sin(a); for (let k = 0; k <= 3; k++) { const t = k / 3, r = L * t, y = c[1] + up * Math.sin(t * 2.2) - 2.1 * t * t * s, wd = .5 * s * Math.sin(Math.min(1, t * 1.15 + .12) * 3.0); G2.push([[c[0] + ca * r - sa * wd, y - .28 * wd, c[2] + sa * r + ca * wd], [c[0] + ca * r, y + .06, c[2] + sa * r], [c[0] + ca * r + sa * wd, y - .28 * wd, c[2] + sa * r - ca * wd]]); } const col = pick([0x4f7a35, 0x5c8a3c, 0x44702f, 0x6b8a40]); m.grid(G2, () => [col, 11]); }
 solid(x - .3, x + .3, z - .3, z + .3);
  }
  function tree(x, z, s = 1) { if (R() < .45) return palm(x, z, s); const m = at(x, z).c; m.box(x, 0, z, .3 * s, 2.2 * s, .3 * s, 0x4f4032); for (let i = 0; i < 5; i++) m.ell(x + rr(-1, 1) * s, (2.7 + rr(0, 1.5)) * s, z + rr(-1, 1) * s, rr(.9, 1.4) * s, rr(.7, 1.1) * s, rr(.9, 1.4) * s, pick([0x3f6130, 0x4a6e36, 0x365628]), 11, 7, 5); solid(x - .4, x + .4, z - .4, z + .4); }
  // what you see most from above: plant, ducts, stairs, skylights, helipads, roof signs
  function roof(m, x0, x1, z0, z1, y, cx, cz, w, d) {
    if (w < 8 || d < 8) return; const g = at(cx, cz).g, px = () => rr(x0 + 2.5, x1 - 2.5), pz = () => rr(z0 + 2.5, z1 - 2.5);
    for (const [a, b, c, e] of [[x0, x1, z0, z0 + .4], [x0, x1, z1 - .4, z1], [x0, x0 + .4, z0, z1], [x1 - .4, x1, z0, z1]]) m.box((a + b) / 2, y, (c + e) / 2, b - a, .7, e - c, 0x8a8580);
    const n = 2 + Math.floor(w * d / 130); for (let i = 0; i < n; i++) { const x = px(), z = pz(), k = R(); if (k < .55) { m.box(x, y, z, 1.9, 1.1, 1.5, 0x9a9c9e); for (let q = -.5; q < .6; q += .33) m.flat(x + q, x + q + .16, z - .55, z + .55, y + 1.12, 0x1c1c20); } else if (k < .8) { const L = rr(3, Math.min(8, w * .4)); m.box(x, y + .3, z, L, .6, .6, 0x7d8082); m.box(x + L / 2, y, z, .7, .9, .7, 0x7d8082); } else m.box(x, y, z, .5, rr(.8, 1.6), .5, 0x6a6c70); }
    const sx = px(), sz = pz(); m.box(sx, y, sz, 3, 2.6, 2.4, 0x77726e); m.box(sx, y + 2.6, sz, 3.3, .15, 2.7, 0x4a4a50); m.box(sx + 1.55, y + 2, sz, .1, .2, .4, 0xffc98a, 2); g.glow(sx + 2.4, y + .06, sz, 2.6, 2.6, [1, .62, .3], .5);
    const k = R(); if (k < .3 && w > 14 && d > 14) for (let i = -1; i < 2; i++) { const X = cx + i * 3.4, Z = cz - d * .18; m.box(X, y, Z, 2.8, .35, 5, 0x3a3c40); m.box(X, y + .35, Z, 2.4, .04, 4.6, [0x9fd0ff, 0xffd9a0, 0xffd9a0][i + 1], i ? 2 : 0); if (i) g.glow(X, y + .5, Z, 4, 5, [1, .7, .4], .35); }
    else if (k < .42 && w > 18 && d > 18) { m.box(cx, y, cz, 11, .25, 11, 0x3c3e44); for (const q of [-1.6, 1.6]) m.flat(cx + q - .3, cx + q + .3, cz - 2.4, cz + 2.4, y + .28, 0xe8e4dc); m.flat(cx - 1.6, cx + 1.6, cz - .3, cz + .3, y + .28, 0xe8e4dc); for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { m.box(cx + a, y + .25, cz + b, .3, .2, .3, 0xff3040, 2); g.glow(cx + a, y + .5, cz + b, 1.8, 1.8, [1, .1, .15], .7); } }
    else if (k < .6 && w > 12) { const q = Math.floor(R() * 3), C = [0xff3d6e, 0x27d6d0, 0xffa030][q]; m.box(cx, y, z1 - 1.4, .2, 3, .2, 0x2a2a2e); m.box(cx - 4, y, z1 - 1.4, .2, 3, .2, 0x2a2a2e); m.box(cx + 4, y, z1 - 1.4, .2, 3, .2, 0x2a2a2e); sign(m, 1 + Math.floor(R() * 15), cx, y + 1.6, z1 - 1.2, 11, 1.9, 0, 1); m.box(cx, y + 1.5, z1 - 1.35, 11.3, .1, .2, C, 2); m.box(cx, y + 3.55, z1 - 1.35, 11.3, .1, .2, C, 2); g.glow(cx, y + .1, z1 - 2.4, 8, 4, GFX.hex(C), .6); }
    else if (k < .72 && w > 16 && d > 14) { m.box(cx, y, cz, 9, .3, 5, 0xb8b0a4); m.box(cx, y + .3, cz, 8.2, .05, 4.2, 0x36c8e0, 2); g.glow(cx, y + .5, cz, 9, 7, [.1, .6, .75], .55); for (let i = 0; i < 4; i++) m.box(cx - 3.3 + i * 2.2, y, cz + 4, .8, .4, 1.9, 0xe4dccc); }
  }
  function building(x0, x1, z0, z1, h, opt = {}) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, m = at(cx, cz).c, w = x1 - x0, d = z1 - z0, col = opt.col || pick(walls), rf = pick(roofs);
    m.box(cx, 0, cz, w, h, d, col, 1, rf);
    m.box(cx, h, cz, w + .4, .6, d + .4, 0x8a8580, 0, rf); m.box(cx, h + .6, cz, w - 1, .02, d - 1, rf, 0, rf);
    roof(m, x0, x1, z0, z1, h + .62, cx, cz, w, d);
    solid(x0, x1, z0, z1, h);
    const g = at(cx, cz).g;
    for (const [nx, nz] of opt.faces || []) {
      const fw = nx ? d : w, px = nx > 0 ? x1 + .12 : nx < 0 ? x0 - .12 : cx, pz = nz > 0 ? z1 + .12 : nz < 0 ? z0 - .12 : cz;
      if (opt.sign != null || R() < .5) { const sw = Math.min(fw - 2, 13), k = opt.sign != null ? opt.sign : 1 + Math.floor(R() * 15); sign(m, k, px, 4.1, pz, sw, sw * .17, nx, nz); g.glow(px + nx * 3, .22, pz + nz * 3, nx ? 4 : sw * .6, nz ? 4 : sw * .6, GFX.hex([0xffb04a, 0xff4f7e, 0x19b5c5][k % 3]), .5); }
      if (R() < .45 && h > 11) { const o = (fw / 2 - 1.2) * pick([-1, 1]), bx = px + (nz ? o : nx * .7), bz = pz + (nx ? o : nz * .7), c = pick([0xff4f7e, 0x35e0d0, 0xffc531, 0xff7a3d]); m.box(bx, 5, bz, nz ? .5 : 1.5, 6, nx ? .5 : 1.5, 0x141418); for (let k = 0; k < 3; k++) m.box(bx, 5.4 + k * 1.9, bz, nz ? .62 : 1.2, 1.4, nx ? .62 : 1.2, c, 2); }
    }
  }
  function split(x0, x1, z0, z1, out, depth) {
    const w = x1 - x0, d = z1 - z0;
    if (Math.max(w, d) < 30 || depth > 4) return out.push([x0, x1, z0, z1]);
    const gap = depth === 0 ? 9 : depth === 1 && R() < .5 ? 7 : .2, t = rr(.42, .58);
    if (w > d) { const c = x0 + w * t; if (gap > 5) alleys.push({ x: c, z: (z0 + z1) / 2, h: Math.PI / 2 }); split(x0, c - gap / 2, z0, z1, out, depth + 1); split(c + gap / 2, x1, z0, z1, out, depth + 1); }
    else { const c = z0 + d * t; if (gap > 5) alleys.push({ x: (x0 + x1) / 2, z: c, h: 0 }); split(x0, x1, z0, c - gap / 2, out, depth + 1); split(x0, x1, c + gap / 2, z1, out, depth + 1); }
  }
  function lamp(x, z, dx, dz) { knock.push({ t: 'lamp', x, z, h: Math.atan2(dz, dx), lx: x + dx * 2, lz: z + dz * 2 }); at(x, z).g.glow(x + dx * 3, .21, z + dz * 3, 8, 8, [1, .62, .32], .42); }
  function ramp(x, z, h, len, wid, ht, name) {
    const r = { x, z, h, len, wid, ht, name, id: ramps.length }; ramps.push(r);
    const f = [Math.cos(h), Math.sin(h)], s = [-f[1], f[0]], P = (a, b, y) => [x + f[0] * a + s[0] * b, y, z + f[1] * a + s[1] * b], L = len / 2, w = wid / 2, m = at(x, z).c;
    m.quad(P(-L, w, .05), P(L, w, ht), P(L, -w, ht), P(-L, -w, .05), 0xb58a1c, 0);
    for (let k = 0; k < 3; k++) { const a = -L + len * (.2 + k * .27), b = a + .8, y = q => .08 + (ht) * (q + L) / len; m.quad(P(a, w * .8, y(a)), P(b, w * .8, y(b)), P(b, -w * .8, y(b)), P(a, -w * .8, y(a)), 0x2a1a3a, 4); }
    m.quad(P(L, w, 0), P(L, -w, 0), P(L, -w, ht), P(L, w, ht), 0xc4563a, 0);
    m.quad(P(-L, w, 0), P(L, w, 0), P(L, w, ht), P(-L, w, .05), 0xd97a3a, 0); m.quad(P(L, -w, 0), P(-L, -w, 0), P(-L, -w, .05), P(L, -w, ht), 0xd97a3a, 0);
  }
  function ground(x, z, y0 = 0) { let g = y0; for (const r of ramps) { const dx = x - r.x, dz = z - r.z; if (dx * dx + dz * dz > 150) continue; const f = Math.cos(r.h), s = Math.sin(r.h), a = dx * f + dz * s, b = -dx * s + dz * f; if (Math.abs(a) < r.len / 2 && Math.abs(b) < r.wid / 2) g = Math.max(g, r.ht * (a + r.len / 2) / r.len); } return g; }

  const loc = {};
  function block(x0, x1, z0, z1, type) {
    const a = x0 + HW, b = x1 - HW, c = z0 + HW, d = z1 - HW, m = at((a + b) / 2, (c + d) / 2).s, SW = 4;
    m.box((a + b) / 2, 0, (c + d) / 2, b - a, .16, d - c, 0x8f82a6, 0, type === 'park' ? 0x3f8a66 : 0x8f82a6, 4);
    m.flat(a, b, c, c + .5, .17, 0xb3a5c9); m.flat(a, b, d - .5, d, .17, 0xb3a5c9); m.flat(a, a + .5, c, d, .17, 0xb3a5c9); m.flat(b - .5, b, c, d, .17, 0xb3a5c9);
    for (let x = a + 14; x < b - 6; x += 32) { lamp(x, c + .9, 0, -1); lamp(x + 8, d - .9, 0, 1); }
    for (let z = c + 14; z < d - 6; z += 32) { lamp(a + .9, z, -1, 0); lamp(b - .9, z + 8, 1, 0); }
    for (let x = a + 22; x < b - 6; x += 21) { palm(x, d - 1.6, rr(.85, 1.15)); if (R() < .6) palm(x + 6, c + 1.6, rr(.8, 1.1)); }
    const A = a + SW, B = b - SW, C = c + SW, D = d - SW, cx = (A + B) / 2, cz = (C + D) / 2;
    for (let i = 0; i < 5; i++) { const s = pick(['bin', 'crate', 'hydrant', 'crate']), e = R(); knock.push(e < .5 ? { t: s, x: rr(A, B), z: e < .25 ? c + 2.6 : d - 2.6, h: R() } : { t: s, x: e < .75 ? a + 2.6 : b - 2.6, z: rr(C, D), h: R() }); }
    const edgeFaces = r => { const f = []; if (r[0] < A + 1) f.push([-1, 0]); if (r[1] > B - 1) f.push([1, 0]); if (r[2] < C + 1) f.push([0, -1]); if (r[3] > D - 1) f.push([0, 1]); return f; };
    if (type === 'build' || type === 'home') {
      const o = []; split(A, B, C, D, o, 0);
      o.forEach((r, i) => building(...r, rr(9, 22) + (R() < .1 ? 14 : 0), { faces: edgeFaces(r) }));
      const al = alleys[alleys.length - 1]; if (R() < .7) knock.push({ t: 'crate', x: al.x + 2, z: al.z + 3, h: .3 }, { t: 'bin', x: al.x - 2.4, z: al.z - 4, h: 0 });
      if (type === 'home') loc.home = { x: cx, z: d + 4, name: "Kit's place" };
    } else if (type === 'park') {
      m.flat(A - 2, B + 2, cz - 3, cz + 3, .19, 0xc9a98a); m.flat(cx - 3, cx + 3, C - 2, D + 2, .19, 0xc9a98a);
      m.box(cx, .16, cz, 14, .5, 14, 0xb3a5c9, 0, 0x2f8fb0, 7); solid(cx - 7, cx + 7, cz - 7, cz + 7, 1);
      m.box(cx, .6, cz, 2, 3, 2, 0xd9b48a); m.box(cx, 3.6, cz, 1, 2, 1, 0xffc531, 2); at(cx, cz).g.glow(cx, .7, cz, 12, 12, [1, .7, .4], .5);
      for (let i = 0; i < 46; i++) { const x = rr(A, B), z = rr(C, D); if (Math.abs(z - cz) < 6 || Math.abs(x - cx) < 6 || (Math.abs(x - cx) < 10 && Math.abs(z - cz) < 10)) continue; tree(x, z, rr(.9, 1.5)); }
      ramp(cx - 45, cz, 0, 8, 5, 2.1, 'Fountain Flyer'); alleys.push({ x: A + 8, z: C + 6, h: .6 });
    } else if (type === 'henry') {
      m.flat(A - 1, B + 1, C - 1, D + 1, .18, 0x57486e); loc.henry = { x: cx + 6, z: cz + 12, name: "Henry's Autos" };
      building(A, A + 24, C, D - 22, 8, { faces: [[1, 0], [0, 1]], sign: 0, col: 0xd9a441 });
      const mm = at(cx, cz).c; mm.box(B - 5, 0, C + 3, .8, 9, .8, 0x2a1a3a); mm.box(B - 5, 8, C + 3, 14, 3, 1, 0x2a1a3a); sign(mm, 0, B - 5, 8.3, C + 3.6, 13.4, 2.4, 0, 1); solid(B - 5.4, B - 4.6, C + 2.6, C + 3.4);
      for (let i = 0; i < 4; i++) { const x = A + 33 + i * 9, z = C + 9; display.push({ x, z, h: Math.PI / 2, k: i }); solid(x - 1.3, x + 1.3, z - 2.7, z + 2.7); }
      for (let x = A + 28; x < B; x += 9) m.flat(x, x + .3, C + 3, C + 15, .2, 0xe9ddf5);
      for (let x = A + 4; x < B; x += 5) { mm.box(x, 0, D + .5, .25, 3.4, .25, 0x2a1a3a); mm.box(x, 3.4, D + .5, .6, .5, .6, pick([0xff4f5e, 0xffc531, 0x35e0d0]), 2); }
      at(cx, cz).g.glow(cx + 6, .22, cz, 26, 20, [1, .7, .35], .5);
    } else if (type === 'meet') {
      m.flat(A - 1, B + 1, C - 1, D + 1, .18, 0x57486e); loc.meet = { x: cx, z: cz, name: 'The Copper Lot' };
      for (let z = C + 6; z < D - 6; z += 5) { m.flat(A, A + 9, z, z + .3, .2, 0xe9ddf5); m.flat(B - 9, B, z, z + .3, .2, 0xe9ddf5); }
      building(A, B, C, C + 18, 13, { faces: [[0, 1], [0, -1]], sign: 5 }); ramp(cx, cz + 42, Math.PI / 2, 9, 5, 2.4, 'Copper Leap');
      at(cx, cz).g.glow(cx, .22, cz, 26, 34, [.75, .3, 1], .55); [[A + 1, cz - 20], [B - 1, cz + 20], [A + 1, cz + 20], [B - 1, cz - 20]].forEach(([x, z]) => lamp(x, z, x < cx ? 1 : -1, 0));
    } else if (type === 'yard') {
      building(A, A + 40, C, D, 11, { faces: edgeFaces([A, A + 40, C, D]) }); building(B - 34, B, C, C + 24, 15, { faces: [[1, 0], [0, -1]] });
      m.flat(A + 41, B, C, D, .18, 0x6a5468); const mm = at(cx, cz).c;
      [[0, 0], [0, 7], [14, 0]].forEach(([p, q], i) => { const X = B - 28 + p, Z = D - 10 - q; mm.box(X, 0, Z, 12, 3, 3, [0xc4563a, 0x3f8f8c, 0x5d6cae][i]); if (i < 2) mm.box(X, 3, Z, 12, 3, 3, [0x5d6cae, 0xd9a441][i]); solid(X - 6, X + 6, Z - 1.5, Z + 1.5); });
      ramp(A + 58, cz + 4, -Math.PI / 2, 9, 5, 2.6, 'Salvage Jump'); alleys.push({ x: B - 12, z: cz + 8, h: 1.2 });
    } else if (type === 'plaza') {
      for (let x = A; x < B - 4; x += 8) for (let z = C; z < D - 4; z += 8) if ((Math.round((x - A) / 8) + Math.round((z - C) / 8)) % 2) m.flat(x, x + 8, z, z + 8, .19, 0xa596ba);
      building(A, A + 18, C, C + 18, 26, { faces: [[1, 0], [0, 1]], sign: 9 });
      for (let i = 0; i < 6; i++) { const x = B - 6 - (i % 2) * 10, z = C + 8 + i * 8, mm = at(x, z).c; mm.box(x, 0, z, 5, 1, 2.6, 0x8a5a4a); mm.box(x, 1, z, .3, 1.8, .3, 0x2a1a3a); mm.fr(x - 3, x + 3, z - 2, z + 2, 2.8, x - .5, x + .5, z - .3, z + .3, 4, pick([0x9c2f34, 0xb8862c, 0x2a6b68, 0xc9c1b2])); solid(x - 2.5, x + 2.5, z - 1.3, z + 1.3, 1); }
      alleys.push({ x: A + 6, z: D - 5, h: 0 }); at(cx, cz).g.glow(cx, .22, cz, 24, 24, [1, .6, .35], .5);
    }
  }
  function build() {
    atlas();
    const done = new Set(), key = (i, j) => i + ',' + j;
    for (const [i, j, d, t] of merges) { const i2 = d === 'h' ? i + 2 : i + 1, j2 = d === 'h' ? j + 1 : j + 2; for (let a = i; a < i2; a++) for (let b = j; b < j2; b++) done.add(key(a, b)); block(xs[i], xs[i2], zs[j], zs[j2], t); }
    for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) if (!done.has(key(i, j))) block(xs[i], xs[i + 1], zs[j], zs[j + 1], special[key(i, j)] || 'build');
    // asphalt, markings
    for (let x = -10; x < 650; x += CH) for (let z = -10; z < 560; z += CH) at(x + 11, z + 11).s.flat(x, Math.min(x + CH, 640), z, Math.min(z + CH, 550), 0, 0x4d4266, 8);
    const parked = [];
    for (const e of edges) {
      const A = nodes[e.a], B = nodes[e.b], ver = A.x === B.x, L = e.len, P = (s, o) => ver ? [A.x - o, A.z + s] : [A.x + s, A.z + o];
      const rect = (s0, s1, o0, o1, c) => { const p = P(s0, o0), q = P(s1, o1), m = at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2).s; m.flat(Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1]), .03, c); };
      for (let s = 15; s < L - 17; s += 6) rect(s, s + 3, -.15, .15, 0xffd98a);
      for (let o = -7; o < 7; o += 2) { rect(9, 12, o + .4, o + 1.4, 0xe9ddf5); rect(L - 12, L - 9, o + .4, o + 1.4, 0xe9ddf5); }
      for (let s = 24; s < L - 24; s += 8) for (const o of [-6.4, 6.4]) { const p = P(s, o); if (R() < .28 && !(A.j === 0 && !ver && s + A.x > 230 && s + A.x < 380) && Math.hypot(p[0] - loc.home.x, p[1] - loc.home.z) > 14) parked.push({ x: p[0], z: p[1], h: ver ? Math.PI / 2 : 0, k: Math.floor(R() * 5), c: Math.floor(R() * 8) }); }
    }
    // edges of the map: water south and west, skyline north and east
    const far = at(320, 600).s, X0 = -9, X1 = 639, Z0 = -9, Z1 = 549;
    for (let x = -100; x < 740; x += 60) at(x, 580).s.flat(x, x + 60, Z1, Z1 + 110, -.6, 0x2c5f94, 7);
    for (let z = -100; z < 600; z += 60) at(-40, z).s.flat(-120, X0, z, z + 60, -.6, 0x2c5f94, 7);
    for (let x = X0; x < X1; x += 6) { const m = at(x, Z1).c; m.box(x + 3, 0, Z1, 6, 1, .5, 0xc7b8dc); }
    for (let z = Z0; z < Z1; z += 6) { const m = at(X0, z).c; m.box(X0, 0, z + 3, .5, 1, 6, 0xc7b8dc); }
    solid(X0 - 4, X0 + .3, Z0 - 4, Z1 + 4); solid(X0 - 4, X1 + 4, Z1 - .3, Z1 + 4); solid(X1 - .3, X1 + 4, Z0 - 4, Z1 + 4); solid(X0 - 4, X1 + 4, Z0 - 4, Z0 + .3);
    for (let x = X0; x < X1 + 20; x += 22) building(x, x + 21.6, Z0 - 22, Z0 - 1, rr(14, 30), { faces: [[0, 1]] });
    for (let z = Z0; z < Z1; z += 22) building(X1 + 1, X1 + 22, z, z + 21.6, rr(14, 30), { faces: [[-1, 0]] });
    ramp(300, -4.6, Math.PI, 10, 4.6, 2.6, 'The Quay Ramp'); ramp(600, 535.4, 0, 9, 4.4, 2.2, 'Riverside Hop');
    // parked cars become static geometry
    for (const p of parked) { CARS.bake(at(p.x, p.z).c, p); const v = Math.abs(p.h) > 1; solid(p.x - (v ? 1.15 : 2.6), p.x + (v ? 1.15 : 2.6), p.z - (v ? 2.6 : 1.15), p.z + (v ? 2.6 : 1.15), 1.4); }
    display.forEach(d => { });
    const out = []; for (const c of chunks.values()) out.push({ x: c.x, z: c.z, s: c.s.build(), c: c.c.build(), g: c.g.build() });
    api.chunks = out; chunks.clear();
  }
  // Routing ------------------------------------------------------------------
  const nearestEdge = (x, z) => { let b = null, bd = 1e9; for (const e of edges) { const A = nodes[e.a], B = nodes[e.b], cx = Math.max(A.x, Math.min(B.x, x)), cz = Math.max(A.z, Math.min(B.z, z)), d = Math.hypot(cx - x, cz - z); if (d < bd) bd = d, b = { e, x: cx, z: cz, d }; } return b; };
  function dijkstra(src) { const D = new Array(nodes.length).fill(1e9), P = [], Q = new Set(nodes.keys()); D[src] = 0; while (Q.size) { let u = -1; for (const q of Q) if (u < 0 || D[q] < D[u]) u = q; Q.delete(u); for (const [v, e] of nodes[u].e) if (D[u] + e.len < D[v]) D[v] = D[u] + e.len, P[v] = u; } return { D, P }; }
  function gps(x, z, tx, tz) {
    const S = nearestEdge(x, z), T = nearestEdge(tx, tz); if (Math.hypot(tx - x, tz - z) < 42) return [{ x, z }, { x: tx, z: tz }]; if (S.e === T.e) return [{ x: S.x, z: S.z }, { x: T.x, z: T.z }, { x: tx, z: tz }];
    let best = null; for (const s of [S.e.a, S.e.b]) { const ds = Math.hypot(nodes[s].x - S.x, nodes[s].z - S.z), k = dijkstra(s); for (const t of [T.e.a, T.e.b]) { const c = ds + k.D[t] + Math.hypot(nodes[t].x - T.x, nodes[t].z - T.z); if (!best || c < best.c) best = { c, s, t, P: k.P }; } }
    const p = []; for (let n = best.t; n !== undefined; n = n === best.s ? undefined : best.P[n]) p.unshift(nodes[n]);
    return [{ x: S.x, z: S.z }, ...p.map(n => ({ x: n.x, z: n.z })), { x: T.x, z: T.z }, { x: tx, z: tz }];
  }
  // race path from corner nodes; smooth corners; returns points with distance s
  function path(cs, laps = 1) {
    let list = cs.map(([i, j]) => nodes[N(i, j)]); const loop = laps > 1 || (cs[0] + '' === cs[cs.length - 1] + ''); if (laps > 1) { const one = list.slice(1); for (let k = 1; k < laps; k++) list = list.concat(one); }
    const pts = [{ x: list[0].x, z: list[0].z }]; const corners = [];
    for (let k = 1; k < list.length - 1; k++) { const a = list[k - 1], b = list[k], c = list[k + 1], u = [Math.sign(b.x - a.x), Math.sign(b.z - a.z)], v = [Math.sign(c.x - b.x), Math.sign(c.z - b.z)]; if (u[0] === v[0] && u[1] === v[1]) { continue; } const r = 11, p = [b.x - u[0] * r, b.z - u[1] * r], q = [b.x + v[0] * r, b.z + v[1] * r]; for (let t = 0; t <= 1; t += .25) pts.push({ x: (1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b.x + t * t * q[0], z: (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b.z + t * t * q[1], c: t === .5 }); corners.push(b); }
    const l = list[list.length - 1]; pts.push({ x: l.x, z: l.z }); let s = 0; pts.forEach((p, i) => { if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); p.s = s; });
    // junctions the crew blocks: node edges the path does not use
    const used = new Set(), nd = new Set(); for (let k = 1; k < list.length; k++) { let a = list[k - 1]; const b = list[k], dx = Math.sign(b.x - a.x), dz = Math.sign(b.z - a.z); nd.add(a); while (a !== b) { const nx = nodes[N(a.i + dx, a.j + dz)]; used.add(N(a.i, a.j) + '-' + N(nx.i, nx.j)); used.add(N(nx.i, nx.j) + '-' + N(a.i, a.j)); a = nx; nd.add(a); } }
    const bars = []; for (const n of nd) for (const [o] of n.e) { const q = nodes[o], id = N(n.i, n.j) + '-' + o; if (used.has(id)) continue; const dx = Math.sign(q.x - n.x), dz = Math.sign(q.z - n.z), x = n.x + dx * 13, z = n.z + dz * 13; bars.push({ x, z, x0: x - (dx ? .6 : 8), x1: x + (dx ? .6 : 8), z0: z - (dz ? .6 : 8), z1: z + (dz ? .6 : 8), v: !!dx, h: 1.4 }); }
    return { pts, len: s, corners, bars, start: list[0], end: l };
  }
  const pathAt = (P, s) => { const p = P.pts; s = Math.max(0, Math.min(P.len - .01, s)); let i = 1; while (i < p.length - 1 && p[i].s < s) i++; const a = p[i - 1], b = p[i], t = (s - a.s) / (b.s - a.s || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: Math.atan2(b.z - a.z, b.x - a.x) }; };
  const api = { xs, zs, HW, nodes, edges, N, solids, near, build, loc, knock, alleys, ramps, display, ground, nearestEdge, gps, path, pathAt, chunks: [], names: signs };
  return api;
})();
