'use strict';
// The left part of the city. Weaver St: a small shopping street through what was an empty square between Riverside Dr and the freeway, with a row of buildings on each side
// and car parks behind them. The river walk: trees, benches, lamps and a railing along the east bank.
const RIVERSIDE = {
  STREET: { name: 'Weaver St', a: [1572.4, 1241], b: [1571.6, 1516], w: 4.2 }, // from Market St to Canal St; w is half the width
  onStreet(x, z, m = 0) { const S = RIVERSIDE.STREET; return Math.abs(x - 1572) < S.w + m && z > S.a[1] - 4 && z < S.b[1] + 4; },
  // [kind, x, z, direction]: the fronts face the street
  ROWS: [['row3', 1556, 1298, -1.571], ['row3', 1556, 1358, -1.571], ['row3', 1556, 1418, -1.571], ['row2', 1556, 1469.5, -1.571],
    ['row2', 1588, 1289.5, 1.571], ['row3', 1588, 1341, 1.571], ['row3', 1588, 1401, 1.571], ['row2', 1588, 1469.5, 1.571]],
  PARK: [[1540, 1328, 1.571, 8], [1540, 1388, 1.571, 8], [1540, 1448, 1.571, 6], [1603.5, 1311, -1.571, 5], [1603.5, 1371, -1.571, 6]],
  // Weaver St as a shopping street: brick paving from wall to wall, two pale lines that show where to drive, lights on lines between the houses,
  // and lanterns, flower tubs, cafe tables and small trees along the sides. X(z) is the middle of the street
  shops(T, X) {
    const { R, put, solid, prop, leafy } = T, S = RIVERSIDE.STREET, z0 = S.a[1], len = S.b[1] - z0, n = 34, l = len / n / 2, BRICK = [0x8a6a52, 0xa88970, 0x7d5f4a, 0xb0937a], D = 0x23302a, row = l * 2 / 9;
    for (let i = 0; i < n; i++) { const z = z0 + len * (i + .5) / n, shop = z > 1268 && z < 1486; put(X(z), z, 0, L => { const s = L.s; if (!shop) return s.flat(-S.w, S.w, -l, l, .015, 0x434348, 0); s.flat(-8.45, 8.45, -l, l, .015, 0x9a7b62, 0);
      for (let r = 0; r < 9; r++) for (let v = -l + r * row, u = -8.45 + (r % 2 ? .65 : 0); u < 8.4; u += 1.3) if (R() < .62) s.flat(u + .03, Math.min(8.45, u + 1.27), v + .03, v + row - .03, .022, BRICK[Math.floor(R() * 4)], 0); for (const e of [-3.55, 3.55]) s.flat(e - .18, e + .18, -l, l, .03, 0xc9bfae, 0); }); }
    for (let z = 1272; z < 1484; z += 9) put(X(z), z, 0, L => { const m = L.c, P = t => [-8.6 + 17.2 * t, 6.7 - 6 * t * (1 - t)]; for (let i = 0; i < 12; i++) { const a = P(i / 12), b = P((i + 1) / 12); m.quad([a[0], a[1], .035], [b[0], b[1], .035], [b[0], b[1], -.035], [a[0], a[1], -.035], 0x26282c, 0); if (i) m.ell(a[0], a[1] - .14, 0, .12, .15, .12, 0xffdc9c, 2, 6, 4); } L.g.glow(0, .12, 0, 9, 4.4, [1, .72, .4], .34); });
    const lamp = (x, z) => { solid(x, z, .22, .22, 0, 4); put(x, z, 0, L => { const m = L.c; m.box(0, 0, 0, .5, .35, .5, D); m.box(0, .35, 0, .16, 3.1, .16, D); m.box(0, 3.1, 0, 1.3, .1, .1, D); for (const e of [-.6, .6]) { m.fr(e - .16, e + .16, -.16, .16, 2.45, e - .25, e + .25, -.25, .25, 2.98, 0xffd9a0, 2); m.fr(e - .3, e + .3, -.3, .3, 2.98, e - .06, e + .06, -.06, .06, 3.25, D); } m.box(0, 3.4, 0, .28, .28, .28, D); L.g.glow(0, .12, 0, 8, 8, [1, .72, .4], .6); }); };
    const tub = (x, z) => { solid(x, z, .6, .6, 0, 1); put(x, z, 0, L => { const m = L.c; m.fr(-.45, .45, -.45, .45, 0, -.6, .6, -.6, .6, .7, 0x6a4a34); m.ell(0, .85, 0, .6, .4, .6, 0x4f7a34, 11, 7, 5); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .18 + i * .035; m.box(Math.cos(a) * r, 1.05 + (i % 3) * .05, Math.sin(a) * r, .16, .14, .16, [0xe8485c, 0xf6c83a, 0xf4f0ea][i % 3]); } }); };
    const gap = (z, e) => (e < 0 ? [1328, 1388, 1448] : [1311, 1371, 1438]).some(g => Math.abs(g - z) < 4.6); // the ways in to the car parks stay free
    for (let z = 1274, i = 0; z < 1482; z += 7.5, i++) for (const e of [-1, 1]) { if (gap(z, e)) continue; const x = X(z) + e * 4.9, k = (i + (e > 0 ? 2 : 0)) % 4; if (k === 0) lamp(x, z); else if (k === 1) tub(x, z); else if (k === 2) prop({ t: 'cafe', x: X(z) + e * 5.4, z, h: R() * 3, sz: 1 }); else leafy(x, z, .8); }
  },
  square(T) {
    const { R, rr, put, solid, clear, row, car, prop, leafy, free } = T, S = RIVERSIDE.STREET, WH = 0xf4f1ea, AS = 0x434348;
    // what stood there: the loose buildings, their car parks and trees, and one building at each end, where the street comes in
    clear((x, z, big) => x > 1532 && x < 1611 && z > 1266 && z < 1487 && !(x > 1589 && z > 1419 && z < 1457) || big && (Math.hypot(x - 1571.1, z - 1255.7) < 2 || Math.hypot(x - 1571.7, z - 1497.7) < 2) || !big && Math.abs(x - 1572) < 6.4 && (z > 1238 && z < 1266 || z > 1486 && z < 1520));
    for (const q of RIVERSIDE.ROWS) row(q);
    const len = S.b[1] - S.a[1], X = z => S.a[0] + (S.b[0] - S.a[0]) * (z - S.a[1]) / len;
    RIVERSIDE.shops(T, X);
    for (const [x, z] of RIVERSIDE.GREEN) { const w = x < 1590 ? 4.6 : 3.4; put(x, z, 0, L => { L.s.flat(-w - .3, w + .3, -9.3, 9.3, .012, 0xa79f92); L.s.flat(-w, w, -9, 9, .03, 0x4a6b2c, 0); }); for (const q of [-6, 0, 6]) { const X = x + rr(-1.2, 1.2), Z = z + q + rr(-.8, .8); if (free(X, Z, 1)) leafy(X, Z, rr(.85, 1.2)); } }
    // a row of parking spaces behind the buildings, reached through the gaps between them
    for (const [x, z, a, k] of RIVERSIDE.PARK) { const W = k * 1.6, c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + c * u - s * v, z + s * u + c * v]; put(x, z, a, L => { L.s.flat(-W - .5, W + .5, -5.6, 5.6, .012, 0x55525c, 0); for (let i = 0; i <= k; i++) L.s.flat(i * 3.2 - W - .07, i * 3.2 - W + .07, .4, 5.4, .03, WH); }); for (let i = 0; i < k; i++) if (R() < .5) { const q = P((i + .5) * 3.2 - W, 2.9); car(q[0], q[1], a + (R() < .5 ? 1 : -1) * Math.PI / 2); } }
    for (const [x, z] of [[1328, 1], [1388, 1], [1448, 1], [1311, -1], [1371, -1], [1438, -1]].map(([z, e]) => [1572 - e * (S.w + 9.5), z])) put(x, z, 0, L => L.s.flat(-9.5, 9.5, -2.8, 2.8, .01, 0x55525c, 0));
  },
  GREEN: [[1540, 1300], [1540, 1358], [1540, 1418], [1540, 1470], [1603.5, 1341], [1603.5, 1401]], // lawns with trees between the car parks
  walk(T) {
    const { M, R, rr, pick, put, prop, free, leafy } = T, at = (z, o) => { const g = (M.riverX(z + 15) - M.riverX(z - 15)) / 30, k = Math.hypot(1, g); return { x: M.riverX(z) + (M.RW + o) * k, z, h: Math.atan2(1, g) }; }, open = z => M.clear(at(z, 4).x, z) > 6 && M.clear(at(z, 10).x, z) > 3;
    for (let z = 968, i = 0; z < 1690; z += 8, i++) { if (!open(z) || !open(z + 8) || !open(z - 8)) continue; const p = at(z, 0); // x is along the river, -z is towards the houses
      put(p.x, z, p.h, L => { const s = L.s, m = L.c; s.flat(-4.05, 4.05, -8.2, -.6, .014, 0x8f6f54, 0); for (let u = -4; u < 4; u += 2) s.flat(u - .03, u + .03, -7.7, -1.1, .024, 0x7a5d46, 0); s.flat(-4.05, 4.05, -8.3, -7.8, .026, 0xa79c88, 0); s.flat(-4.05, 4.05, -1, -.6, .026, 0xa79c88, 0);
        for (const y of [.55, 1.05]) m.box(0, y, -.35, 8.1, .08, .08, 0x33383d); for (const u of [-4, -2, 0, 2]) m.box(u, 0, -.35, .12, 1.1, .12, 0x33383d); });
      const put1 = (t, o, turn, sz) => { const q = at(z, o); if (free(q.x, q.z, sz)) { prop({ t, x: q.x, z: q.z, h: q.h + turn, sz }); return q; } };
      if (i % 2) { const q = at(z, 7); if (free(q.x, q.z, 1.2)) { put(q.x, q.z, q.h, L => L.s.flat(-1.1, 1.1, -1.1, 1.1, .03, 0x5a4a36, 0)); leafy(q.x, q.z, rr(.95, 1.15)); } } else if (i % 4 === 0) { const q = put1('lantern', 2, 0, .5); if (q) put(q.x, q.z, 0, L => L.g.glow(0, .12, 0, 9, 9, [1, .72, .4], .6)); } else put1('benchC', 5.4, Math.PI / 2, 1); }
  },
};
