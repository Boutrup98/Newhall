'use strict';
// The right part of the city: one tidy car park in the square by the freeway, and a lawn with trees behind the houses between the park and the freeway.
const EASTSIDE = {
  // the car park: middle and direction, then half its length, and how far along it the way in from Eastwall St is
  LOT: { x: 2451, z: 1418, a: .1, v: 35.2, way: -1.3 },
  // houses in the gaps of the row that faces the park: [x, z, width, depth, height]
  GAPS: [[2431.4, 1210.7, 7.9, 20, 7.4], [2424.7, 1266.9, 8.1, 18.6, 10.7]],
  // how green the strip is, 0 to 1, with a soft edge
  lawn(x, z) { const s = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a))), left = 2445 - (z - 1180) * .1; return x < 2420 || x > 2500 || z < 1170 || z > 1300 ? 0 : s(x, left - 1, left + 4) * s(z, 1174, 1181) * s(z, 1297, 1290); },
  draw(T) {
    const { R, rr, put, solid, clear, building, car, prop, leafy, pine, free, alleys } = T, WH = 0xf4f1ea, AS = 0x55525c, Q = EASTSIDE.LOT, c = Math.cos(Q.a), s = Math.sin(Q.a), P = (u, v) => [Q.x + c * u - s * v, Q.z + s * u + c * v], gone = [[2435.9, 1441.8], [2452.5, 1375.8], [2469.1, 1461.2], [2458.7, 1204.7]];
    clear((x, z, big) => gone.some(g => Math.hypot(x - g[0], z - g[1]) < 2) || x > 2422 && x < 2482 && z > 1368 && z < 1472 && Math.abs((x - Q.x) * c + (z - Q.z) * s) < 28 || x > 2412 && x < 2430 && z > 1400 && z < 1429 || x > 2446 && x < 2472 && z > 1180 && z < 1294 || !big && EASTSIDE.GAPS.some(g => Math.abs(x - g[0]) < 9 && Math.abs(z - g[1]) < 4));
    // two lanes, a row of spaces on the outside of each, and a double row in the middle with a green strip and trees between
    put(Q.x, Q.z, Q.a, L => { const f = L.s; f.flat(-24, 24, -Q.v - 4, Q.v + 4, .012, AS, 0); f.flat(-48.6, -24, Q.way - 3.6, Q.way + 3.6, .012, AS, 0);
      for (const e of [-1, 1]) { f.flat(-1.7, 1.7, e > 0 ? 5 : -Q.v, e > 0 ? Q.v : -5, .03, 0xb9b4a8, 0); f.flat(-1.4, 1.4, e > 0 ? 5.3 : -Q.v + .3, e > 0 ? Q.v - .3 : -5.3, .045, 0x4a6b2c, 0); f.flat(-22, 22, e > 0 ? Q.v + 5 : -Q.v - 12, e > 0 ? Q.v + 12 : -Q.v - 5, .03, 0x4a6b2c, 0); }
      for (let i = 0; i <= 22; i++) { const v = -Q.v + i * 3.2; for (const [a, b] of [[-23.4, -18.4], [-6.9, -1.9], [1.9, 6.9], [18.4, 23.4]]) if (a < -20 ? Math.abs(v - Q.way) > 4 : a > 10 || Math.abs(v) > 4.9) f.flat(a, b, v - .07, v + .07, .03, WH, 0); }
      for (const e of [-1, 1]) for (const v of [-22, 22]) { const u = e * 12.6, y = .035, d = -e; f.flat(u - .12, u + .12, v - 1.6, v + 1.6, y, WH, 0); const t = [[-.7, .6 * d], [.7, .6 * d], [0, 2.4 * d]].map(q => [u + q[0], y, v + q[1]]); for (const q of d > 0 ? [t[0], t[2], t[1]] : [t[0], t[1], t[2]]) f.vx(q, [0, 1, 0], WH, 0); } });
    for (let i = 0; i < 22; i++) { const v = -Q.v + (i + .5) * 3.2; for (const u of [-20.9, -4.4, 4.4, 20.9]) if (R() < .32 && (u < -20 ? Math.abs(v - Q.way) > 5.5 : u > 10 || Math.abs(v) > 6.6)) { const q = P(u, v); car(q[0], q[1], Q.a + (R() < .5 ? 0 : Math.PI)); } }
    for (const v of [-31, -24, -17, -10, 10, 17, 24, 31]) { const q = P(0, v); leafy(q[0], q[1], rr(.8, .95)); }
    for (const e of [-1, 1]) for (const u of [-17, -8.5, 0, 8.5, 17]) { const q = P(u + rr(-1, 1), e * (Q.v + 8.5)); if (free(q[0], q[1], 1.2)) leafy(q[0], q[1], rr(.9, 1.2)); }
    for (const [u, v] of [[0, -20.5], [0, 20.5], [-24.6, -22], [-24.6, 20], [24.6, -22], [24.6, 20]]) { const q = P(u, v); if (!free(q[0], q[1], .4)) continue; prop({ t: 'lantern', x: q[0], z: q[1], h: Q.a, sz: .5 }); put(q[0], q[1], 0, L => L.g.glow(0, .12, 0, 10, 10, [1, .72, .4], .55)); }
    // the houses in the gaps
    for (const [x, z, w, d, h] of EASTSIDE.GAPS) { solid(x, z, w / 2, d / 2, 1.67, h); put(x, z, 1.67, L => building(L.c, L.g, w - .1, d, h, { faces: [[0, 1]] })); }
    // the strip: a path in through the gap that is left, two benches and trees in loose groups
    put(2445, 1236.4, .1, L => L.s.flat(-24, 12, -1.5, 1.5, .02, 0xb9a988, 0));
    for (const [x, z, h] of [[2457, 1234, Math.PI / 2], [2456.4, 1241, -Math.PI / 2]]) if (free(x, z, 1)) prop({ t: 'benchC', x, z, h: h + .1, sz: 1 }); prop({ t: 'lantern', x: 2460.5, z: 1238, h: 0, sz: .5 }); put(2460.5, 1238, 0, L => L.g.glow(0, .12, 0, 10, 10, [1, .72, .4], .6));
    const on = []; for (let i = 0; i < 700 && on.length < 34; i++) { const x = rr(2440, 2478), z = rr(1180, 1294); if (EASTSIDE.lawn(x, z) < .9 || Math.abs(z - 1237.5) < 4.5 && x < 2463 || Math.sin(x * .19 + 1) + Math.sin(z * .13) < -.35 || alleys.some(a => Math.hypot(a.x - x, a.z - z) < 8) || on.some(q => Math.hypot(q[0] - x, q[1] - z) < 5) || !free(x, z, 2.2)) continue; on.push([x, z]); R() < .2 ? pine(x, z, rr(.9, 1.25)) : leafy(x, z, rr(.9, 1.35)); }
  },
};
