'use strict';
// Back gardens in the residential area: every house gets a piece of the block behind it, closed off by a wooden fence (breaks when you drive into it)
// or a hedge (does not), with trees at the back and now and then a vegetable patch or a trampoline. Small trees along the streets, and one park with a playground.
const GARDENS = {
  DEEP: 21, PANEL: 4.4, PARK: [1217, 942, Math.PI / 2],
  draw(T) {
    const { M, R, rr, pick, LEAF, put, prop, solid, near, onWay, yards, alleys, ramps, closed, leafy, pine, cyl, knockNear, wipe } = T, hyp = Math.hypot, { DEEP, PANEL } = GARDENS;
    const own = yards.filter(y => M.zoneAt(y.x, y.z) === 'res' && !y.e.air), rows = new Map(), backs = [], IN = []; let set = null; // the fence of one garden, drawn in one go for as long as it stands
    for (const y of own) { const k = y.e.id + '/' + y.sd, v = y.d / 2 + 6; y.bx = y.x + Math.sin(y.a) * v; y.bz = y.z - Math.cos(y.a) * v; rows.has(k) ? rows.get(k).push(y) : rows.set(k, [y]); }
    const inBig = (x, z, r) => near(x, z).some(q => { if (q.hx < 3 || q.hz < 3) return false; const a = x - q.x, b = z - q.z; return Math.abs(a * q.cs + b * q.sn) < q.hx + r && Math.abs(-a * q.sn + b * q.cs) < q.hz + r; });
    const bad = (x, z) => M.clear(x, z) < 4.6 || M.shore(x, z) < 15 || Math.abs(M.riverDist(x, z)) < M.RW + 7 || M.lakeD(x, z) < 12 || M.lakePath(x, z) < 4 || inBig(x, z, 1.4) || closed(x, z) || ramps.some(r => hyp(r.x - x, r.z - z) < 16) || alleys.some(a => hyp(a.x - x, a.z - z) < 7);
    const line = (A, B, hedge, wood) => { const L = hyp(B[0] - A[0], B[1] - A[1]); if (L < 1) return; const n = Math.max(1, Math.round(L / (hedge ? 7 : PANEL))), a = Math.atan2(B[1] - A[1], B[0] - A[0]), l = L / n;
      for (let i = 0; i < n; i++) { const x = A[0] + (B[0] - A[0]) * (i + .5) / n, z = A[1] + (B[1] - A[1]) * (i + .5) / n; if ([-.5, -.25, 0, .25, .5].some(u => onWay(x + Math.cos(a) * u * l, z + Math.sin(a) * u * l, .6))) continue; /* never across a driveway */ if (!hedge) { const k = { t: wood, x, z, h: a, sz: .2, len: PANEL / 2, set }; set.p.push(k); prop(k); continue; }
        solid(x, z, l / 2, .5, a, 1.4); put(x, z, a, L => { const c = pick(LEAF); for (let u = 0; u < 3; u++) L.c.box(((u + .5) / 3 - .5) * l, 0, 0, l / 3 + .02, 1.25 + (u * 7 % 3) * .08, 1, c, 11); }); } };
    // how far a garden reaches, along a line away from the street: to the neighbours behind, a road, water or anything else that stands there
    const reach = (y, s, from) => { const P = o => { const p = M.at(y.e, s, y.sd * o); return [p.x, p.z]; }; const others = own.filter(w => w !== y && (w.e !== y.e || w.sd !== y.sd) && Math.abs(w.bx - y.bx) < 70 && Math.abs(w.bz - y.bz) < 70); let o = from; for (let q = from; q <= y.e.w + y.back + y.d + DEEP; q += .5) { const [x, z] = P(q); if (bad(x, z)) break; const d = hyp(x - y.bx, z - y.bz) - 1; if (q > from + 4 && others.some(w => hyp(w.bx - x, w.bz - z) < d)) break; o = q; } return { a: P(from), b: P(o), o: o - from }; };
    for (const Y of rows.values()) { Y.sort((p, q) => p.s - q.s);
      Y.forEach((y, i) => { const q = Y[i + 1], w = y.w / 2, mid = q && q.s - q.w / 2 - y.s - w < 13; y.r = mid ? (q.s - q.w / 2 + y.s + w) / 2 : y.s + w + 4.2; if (mid) q.l = y.r; if (y.l === undefined) y.l = y.s - w - 4.2; });
      let last = null; for (const y of Y) { const o0 = y.e.w + y.back + y.d * .6, hide = alleys.some(a => hyp(a.x - y.bx, a.z - y.bz) < 60), hedge = R() < .5 && !hide, wood = R() < .5 ? 'fence' : 'fenceB', side = (s, t) => { for (let k = 0; k < 8; k++) { const p = M.at(y.e, s, y.sd * o0); if (!bad(p.x, p.z)) return reach(y, s, o0); s += t * .5; } return null; };
        const A = last && last.s === y.l ? last.S : side(y.l, 1), C = side(y.r, -1), B = reach(y, y.s, y.e.w + y.back + y.d + 2); last = null; y.garden = 0; if (!A || !C || B.o < 5 || A.o < 6 || C.o < 6) continue; y.garden = 1; last = { s: y.r, S: C, y };
        set = { x: y.bx, z: y.bz, p: [] };
        if (!A.done) line(A.a, A.b, hedge, wood); A.done = C.done = 1; line(C.a, C.b, hedge, wood);
        for (const [p, q] of [[A.b, B.b], [B.b, C.b]]) { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (backs.some(b => hyp(b[0] - m[0], b[1] - m[1]) < 4.5)) continue; backs.push(m); line(p, q, hedge, wood); }
        const c = Math.cos(y.a), n = Math.sin(y.a), V = (u, v) => [y.x + c * u - n * v, y.z + n * u + c * v]; // from the fence to the wall of the house
        for (const t of [A, C]) { const u = (t.a[0] - y.x) * c + (t.a[1] - y.z) * n, v = -(t.a[0] - y.x) * n + (t.a[1] - y.z) * c; if (Math.abs(u) > y.w / 2 + .8) { const e = V(Math.sign(u) * y.w / 2, v); if (!onWay((e[0] + t.a[0]) / 2, (e[1] + t.a[1]) / 2, .6)) line(t.a, e, hedge, wood); } }
        IN.push([y, B.o + 2, V]); } }
    const free = (x, z, r) => !near(x, z).some(q => { const a = x - q.x, b = z - q.z; return Math.abs(a * q.cs + b * q.sn) < q.hx + r && Math.abs(-a * q.sn + b * q.cs) < q.hz + r; }) && !knockNear(x, z, r + 3).some(k => hyp(k.x - x, k.z - z) < r + 1.2) && !alleys.some(a => hyp(a.x - x, a.z - z) < 13);
    for (const [y, D, V] of IN) { const hw = y.w / 2, vb = -y.d / 2, kind = R();
      if (D > 14 && kind < .36) { const u = rr(-hw * .4, hw * .4), v = vb - Math.min(D - 4.2, rr(11.5, 14)), p = V(u, v); if (free(p[0], p[1], 2.3)) { if (kind < .22) put(p[0], p[1], y.a, L => { for (let i = -1; i < 2; i++) { L.s.flat(i * 2.3 - .8, i * 2.3 + .8, -2.6, 2.6, -.01, 0x5a4230); L.c.box(i * 2.3, 0, 0, .8, .4, 4.6, [0x4f7a34, 0x6a8f3a, 0x3f6a34][i + 1], 11); } });
        else { solid(p[0], p[1], 1.5, 1.5, y.a, .8); put(p[0], p[1], y.a, L => { cyl(L.c, 0, .62, .1, 0, 1.95, 0x2f6fb0); cyl(L.c, 0, .66, .1, 0, 1.6, 0x1c1f26); for (const q of [-1.3, 1.3]) for (const w of [-1.3, 1.3]) L.c.box(q, 0, w, .1, .62, .1, 0x8a8f96); }); } } }
      for (const q of [-1, 1]) if (R() < .6) { const p = V(q * hw * .75, vb - D + 3 + rr(0, 1.5)); if (D > 9 && free(p[0], p[1], 1.9)) R() < .16 ? pine(p[0], p[1], rr(1, 1.3)) : leafy(p[0], p[1], rr(1, 1.4)); } }
    // small trees between the pavement and the houses, evenly spaced
    for (const e of M.edges) if (e.kind === 'res') for (const sd of [-1, 1]) for (let s = e.s0 + 12; s < e.s1 - 10; s += 26) for (const o of [0, 2.5, -2.5, 5, -5]) { const p = M.at(e, s + o, sd * (e.w + 4.3)); if (M.zoneAt(p.x, p.z) !== 'res' || M.shore(p.x, p.z) < 15 || Math.abs(M.riverDist(p.x, p.z)) < M.RW + 7) break; if (onWay(p.x, p.z, 1.6) || closed(p.x, p.z) || !free(p.x, p.z, 1.7)) continue; leafy(p.x, p.z, .95); break; }
    // the park, in the block between the lake and the river: an oval path, a playground in the middle and a way in from Church Rd and from Willow Rd
    const [px, pz, pa] = GARDENS.PARK, RX = 45, RZ = 26, W = (x, z) => [px + x * Math.cos(pa) - z * Math.sin(pa), pz + x * Math.sin(pa) + z * Math.cos(pa)], S = (x, z, hx, hz) => { const p = W(x, z); solid(p[0], p[1], hx, hz, pa, 2.5); }, G = 0xb9a988;
    const IN2 = [[[1128, 896], [1198.5, 910]], [[1323.5, 958.5], [1242, 957]]], toWay = (x, z) => Math.min(...IN2.map(([A, B]) => { const a = B[0] - A[0], b = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * a + (z - A[1]) * b) / (a * a + b * b))); return hyp(x - A[0] - a * t, z - A[1] - b * t); }));
    wipe((x, z) => { const u = (x - px) * Math.cos(pa) + (z - pz) * Math.sin(pa), v = -(x - px) * Math.sin(pa) + (z - pz) * Math.cos(pa), k = hyp(u / RX, v / RZ); return toWay(x, z) < 3.4 || k > .88 && k < 1.2 || Math.abs(u) < 12 && Math.abs(v) < 9; }); // wild trees that stood there
    for (const [A, B] of IN2) { const l = hyp(B[0] - A[0], B[1] - A[1]); put((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, Math.atan2(B[1] - A[1], B[0] - A[0]), L => L.s.flat(-l / 2, l / 2, -1.1, 1.1, .02, G, 0)); }
    S(-5.4, -2.6, 2.2, .3); S(2.6, 1, 1.5, 1.5);
    put(px, pz, pa, L => { const s = L.s, m = L.c, P = (t, k) => [Math.cos(t) * (RX + k), .02, Math.sin(t) * (RZ + k)], RED = 0xc2553a, WD = 0x8a6a4a; for (let i = 0; i < 56; i++) { const a = i / 56 * 6.2832, b = (i + 1) / 56 * 6.2832; s.quad(P(a, 0), P(b, 0), P(b, 2.2), P(a, 2.2), G, 0); }
      s.flat(-9, 7, -6, 6, .015, 0xd8c69a); for (const e of [-6.1, 6.1]) m.box(-1, 0, e, 16.4, .2, .25, WD); for (const e of [-9.1, 7.1]) m.box(e, 0, 0, .25, .2, 12.4, WD);
      for (const p of [-7.4, -3.4]) for (const q of [-1, 1]) m.box(p, 0, -2.6 + q, .16, 2.5, .16, RED); m.box(-5.4, 2.45, -2.6, 4.2, .16, .16, RED); for (const p of [-6.3, -4.5]) { for (const q of [-.25, .25]) m.box(p + q, .55, -2.6, .04, 1.95, .04, 0x3a3d42); m.box(p, .5, -2.6, .6, .08, .32, 0x2f6fb0); }
      for (const p of [1.4, 3.8]) for (const q of [-1.2, 1.2]) m.box(p, 0, 1 + q, .18, 2.9, .18, WD); m.box(2.6, 1.4, 1, 2.6, .14, 2.6, 0x9a7650); m.fr(1.1, 4.1, -.5, 2.5, 2.9, 2.58, 2.62, -.5, 2.5, 4, RED); for (let i = 0; i < 8; i++) m.box(.9 - i * .34, Math.max(0, 1.25 - i * .17), 1, .36, .1, .9, 0xf0c23a); });
    const ring = (t, k) => W(Math.cos(t) * (RX + k), Math.sin(t) * (RZ + k));
    for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * 6.2832, p = ring(t, -1.6), q = ring(t + .16, -1.8), h = pa + Math.atan2(-Math.sin(t + .16) * RX, -Math.cos(t + .16) * RZ) + Math.PI; prop({ t: 'lantern', x: p[0], z: p[1], h: pa, sz: .5 }); put(p[0], p[1], 0, L => L.g.glow(0, .12, 0, 8, 8, [1, .72, .4], .55)); if (i % 2) prop({ t: 'benchC', x: q[0], z: q[1], h, sz: 1 }); }
    const plant = p => { if (toWay(...p) > 3.6 && free(p[0], p[1], 1.6)) R() < .2 ? pine(p[0], p[1], rr(1, 1.4)) : leafy(p[0], p[1], rr(1, 1.45)); };
    for (let i = 0; i < 28; i++) plant(ring((i + rr(-.2, .2)) / 28 * 6.2832, rr(4.8, 7.5)));
    for (const [u, v] of [[-27, -4], [-24, 5], [-30, 3], [25, -6], [29, 1], [23, 7], [-14, 13], [13, -13]]) plant(W(u + rr(-1, 1), v + rr(-1, 1)));
  },
};
