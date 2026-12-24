// The shape of Newhall: coast, river, areas and a road network with curves.
// Metres; x grows east, z grows south. No drawing here, so it can be tested on its own.
'use strict';
const MAP = (() => {
  const TAU = Math.PI * 2, hyp = Math.hypot;
  const spline = (P, closed, step = 4) => { // Catmull-Rom, then even spacing
    const o = [], n = P.length, g = i => closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < (closed ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), m = Math.max(4, Math.ceil(hyp(c[0] - b[0], c[1] - b[1]) / 5)); for (let k = 0; k < m; k++) { const t = k / m, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([f(0), f(1)]); } }
    o.push(closed ? o[0].slice() : P[n - 1].slice()); return even(o, step);
  };
  const even = (o, step) => { let L = 0; const S = [0]; for (let i = 1; i < o.length; i++) S.push(L += hyp(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); const n = Math.max(2, Math.round(L / step)), r = []; for (let k = 0, i = 1; k <= n; k++) { const s = L * k / n; while (i < o.length - 1 && S[i] < s) i++; const t = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); r.push([o[i - 1][0] + (o[i][0] - o[i - 1][0]) * t, o[i - 1][1] + (o[i][1] - o[i - 1][1]) * t]); } return r; };
  const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

  // Coast and river -----------------------------------------------------------
  const coast = spline([[520, 60], [1200, 30], [1900, 70], [2380, 260], [2450, 760], [2660, 1180], [2640, 1680], [2300, 1980], [1700, 2090], [1200, 2060], [860, 1760], [700, 1380], [420, 1000], [330, 480]], true, 12); coast.pop();
  const C0 = [1500, 1080], rad = new Float32Array(1440);
  for (let i = 0; i < 1440; i++) { const a = i / 1440 * TAU, dx = Math.cos(a), dz = Math.sin(a); for (let k = 0; k < coast.length; k++) { const p = coast[k], q = coast[(k + 1) % coast.length], ex = q[0] - p[0], ez = q[1] - p[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue; const px = p[0] - C0[0], pz = p[1] - C0[1], t = (px * ez - pz * ex) / den, u = (px * dz - pz * dx) / den; if (t > 0 && u >= 0 && u <= 1) rad[i] = Math.max(rad[i], t); } }
  const shore = (x, z) => { const dx = x - C0[0], dz = z - C0[1], a = (Math.atan2(dz, dx) / TAU + 1) % 1 * 1440, i = Math.floor(a); return rad[i % 1440] + (rad[(i + 1) % 1440] - rad[i % 1440]) * (a - i) - hyp(dx, dz); }; // metres of land left
  const RW = 23, river = spline([[1640, -80], [1540, 200], [1640, 480], [1450, 800], [1430, 1150], [1410, 1500], [1400, 1800], [1430, 2200]], false, 10), rx = new Float32Array(2400);
  for (let z = 0, i = 1; z < 2400; z++) { while (i < river.length - 1 && river[i][1] < z) i++; const a = river[i - 1], b = river[i]; rx[z] = a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]); }
  const riverX = z => rx[Math.max(0, Math.min(2399, Math.round(z)))];
  const riverDist = (x, z) => { const a = riverX(z - 15), b = riverX(z + 15), k = 30 / hyp(30, b - a); return (x - riverX(z)) * k; }; // signed, east positive

  // Areas -----------------------------------------------------------------------
  const FL = [[0, 1010], [600, 990], [900, 790], [1290, 748], [1560, 925], [1800, 940], [2480, 905], [2800, 905]], farmZ = x => { let i = 1; while (i < FL.length - 1 && FL[i][0] < x) i++; const a = FL[i - 1], b = FL[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
  const hwyP = [[1180, 400], [1290, 760], [1550, 960], [1660, 1300], [1650, 1680], [1900, 1850], [2300, 1820], [2520, 1500], [2470, 1080], [2220, 700], [2060, 330], [1650, 170], [1290, 200]], hwy = spline(hwyP, true, 8);
  const cityPoly = hwy.filter(p => p[1] > 925);
  const zoneAt = (x, z) => z < farmZ(x) ? 'farm' : x < riverX(z) ? 'res' : z > 1700 && x < 2490 ? 'port' : inPoly(cityPoly, x, z) || (x < 1750 && !inPoly(hwy, x, z)) ? 'city' : 'green';
  const CA = .1, CU = [Math.cos(CA), Math.sin(CA)], CV = [-CU[1], CU[0]], O = [2085, 1290], cg = (u, v) => [O[0] + CU[0] * u + CV[0] * v, O[1] + CU[1] * u + CV[1] * v]; // city grid frame

  // Roads: half width, lanes used by traffic, speed ----------------------------
  const KIND = { hwy: { w: 12, lanes: [3, 8.6], sp: 21 }, main: { w: 8, lanes: [3], sp: 13 }, st: { w: 7, lanes: [2.4], sp: 10 }, res: { w: 6.5, lanes: [2.3], sp: 9 }, lane: { w: 5.5, lanes: [2.5], sp: 12 } };
  const defs = [
    ['Newhall Loop', 'hwy', hwyP, true],
    ['West Shore Rd', 'main', [[1330, 770], [1230, 752], [900, 800], [600, 1000], [760, 1350], [960, 1700], [1240, 1850], [1500, 1858], [1590, 1848], [1665, 1795], [1735, 1728]]],
    ['Market St', 'main', [[570, 1160], [1100, 1180], [1430, 1215], cg(-430, 0), cg(-210, 0), cg(0, 0), cg(210, 0), cg(490, 0)]],
    ['Canal St', 'main', [[800, 1545], [960, 1562], [1420, 1545], cg(-440, 270), cg(-210, 270), cg(0, 270), cg(210, 270), cg(480, 270)]],
    ['Orchard Rd', 'lane', [[1196, 398], [1150, 405], [820, 460], [560, 640], [528, 850], [556, 984], [630, 1006]]],
    ['Upstate Rd', 'main', [[1164, 400], [1330, 412], [1600, 440], [1850, 460], [2180, 486]]],
    ['Foundry Ave', 'main', [[2262, 676], [2190, 850], cg(0, -270), cg(0, -90), cg(0, 90), cg(0, 270), cg(0, 360), [2020, 1760], [1985, 1900]]],
    ['Northcape Rd', 'lane', [[830, 490], [815, 440], [850, 300], [990, 200], [1200, 185], [1330, 215]]],
    ['Mill Lane', 'lane', [[530, 660], [570, 640], [900, 655], [1130, 625], [1290, 640]]],
    ['Harvest Lane', 'lane', [[1735, 420], [1748, 470], [1800, 640], [1735, 820], [1560, 940], [1520, 1000]]],
    ['Windmill Rd', 'lane', [[1960, 430], [1975, 500], [2010, 640], [2130, 740], [2290, 745]]],
    ['Prairie Rd', 'lane', [[1770, 660], [1800, 650], [1900, 665], [2030, 655]]],
    ['Cape Lane', 'lane', [[1870, 490], [1862, 455], [1800, 300], [1715, 140]]],
    ['Riverside Dr', 'main', [[1600, 935], [1530, 960], [1505, 1080], [1490, 1300], [1478, 1545], [1478, 1562]]],
    ['Quay Rd', 'main', [[1479, 1528], [1478, 1560], [1484, 1720], [1520, 1860], [1640, 1985], [1900, 1990], [2180, 1940], [2350, 1862], [2412, 1790], [2375, 1722]]],
    ['Dockside', 'st', [[1816, 1795], [1822, 1870], [1800, 2020]]], ['Harbour St', 'st', [[2215, 1780], [2225, 1860], [2235, 1960]]],
    ['Pier Ln', 'st', [[1988, 1830], [2000, 1900], [2050, 2005]]],
    ['Hill Rd', 'res', [[590, 1080], [650, 1050], [760, 1012], [980, 1085], [1330, 1045], [1380, 1050]]], ['Linden Way', 'res', [[640, 1290], [740, 1300], [890, 1272], [1090, 1330], [1325, 1290], [1370, 1290]]],
    ['Cedar St', 'res', [[720, 1430], [800, 1428], [960, 1392], [1140, 1458], [1325, 1412], [1370, 1410]]], ['Maple Dr', 'res', [[850, 1690], [960, 1682], [1050, 1655], [1200, 1718], [1300, 1690], [1360, 1690]]],
    ['Garden St', 'res', [[812, 780], [800, 860], [803, 1010], [850, 1220], [915, 1420], [975, 1600], [1040, 1770], [1050, 1800]]], ['Church Rd', 'res', [[1110, 730], [1118, 800], [1120, 1070], [1135, 1260], [1185, 1450], [1190, 1640], [1175, 1850], [1175, 1880]]],
    ['Willow Rd', 'res', [[1255, 730], [1290, 820], [1332, 950], [1318, 1200], [1326, 1500], [1300, 1760], [1300, 1880]]],
  ];
  const sName = ['Tannery St', 'Quill St', 'Mercer Ave', '', 'Lantern St', 'Copper St', 'Eastwall St'], aName = { '-3': 'North Row', '-2': 'Brick Lane', '-1': 'Saddler St', 1: 'Bakers St', 2: 'Tollgate St', 4: 'Dock St' };
  for (const k of [-3, -2, -1, 1, 2, 3]) { const u = k * 105, v1 = Math.abs(k) === 2 ? 600 : 368, n = sName[k + 3]; if (k === 2) defs.push([n, 'st', [cg(u, -278), cg(u, -172)]], [n, 'st', [cg(u, -8), cg(u, 180), cg(u, v1)]]); else defs.push([n, 'st', [cg(u, -278), cg(u, 0), cg(u, v1)]]); }
  for (const k of [-3, -2, -1, 1, 2, 4]) { const v = k * 90, e = k % 2 ? 323 : 500, n = aName[k]; if (k === -1) defs.push([n, 'st', [cg(-e, v), cg(0, v), cg(113, v)]], [n, 'st', [cg(307, v), cg(323, v)]]); else defs.push([n, 'st', [cg(-e, v), cg(0, v), cg(e, v)]]); }

  // Cut every road where it meets another; keep what joins two junctions -------
  const roads = defs.map(([name, kind, p, closed]) => ({ name, kind, closed, p: spline(p, closed, 5), cuts: [] }));
  roads.forEach(r => { let L = 0; r.S = [0]; r.b = [1e9, -1e9, 1e9, -1e9]; r.p.forEach((p, i) => { if (i) r.S.push(L += hyp(p[0] - r.p[i - 1][0], p[1] - r.p[i - 1][1])); r.b = [Math.min(r.b[0], p[0]), Math.max(r.b[1], p[0]), Math.min(r.b[2], p[1]), Math.max(r.b[3], p[1])]; }); r.L = L; });
  const hits = [];
  for (let a = 0; a < roads.length; a++) for (let b = a + 1; b < roads.length; b++) {
    const A = roads[a], B = roads[b]; if (A.b[0] > B.b[1] || B.b[0] > A.b[1] || A.b[2] > B.b[3] || B.b[2] > A.b[3]) continue;
    for (let i = 1; i < A.p.length; i++) { const p = A.p[i - 1], q = A.p[i]; if (Math.max(p[0], q[0]) < B.b[0] || Math.min(p[0], q[0]) > B.b[1] || Math.max(p[1], q[1]) < B.b[2] || Math.min(p[1], q[1]) > B.b[3]) continue; for (let j = 1; j < B.p.length; j++) { const r = B.p[j - 1], s = B.p[j]; if (Math.abs(r[0] - p[0]) > 12 || Math.abs(r[1] - p[1]) > 12) continue; const d1x = q[0] - p[0], d1z = q[1] - p[1], d2x = s[0] - r[0], d2z = s[1] - r[1], den = d1x * d2z - d1z * d2x; if (Math.abs(den) < 1e-9) continue; const t = ((r[0] - p[0]) * d2z - (r[1] - p[1]) * d2x) / den, u = ((r[0] - p[0]) * d1z - (r[1] - p[1]) * d1x) / den; if (t < 0 || t >= 1 || u < 0 || u >= 1) continue; hits.push({ x: p[0] + d1x * t, z: p[1] + d1z * t, on: [[A, A.S[i - 1] + t * 5], [B, B.S[j - 1] + u * 5]] }); } }
  }
  const nodes = [];
  for (const h of hits) { let n = nodes.find(n => hyp(n.x - h.x, n.z - h.z) < 24); if (!n) nodes.push(n = { x: h.x, z: h.z, c: 0, e: [] }); n.x = (n.x * n.c + h.x) / (n.c + 1); n.z = (n.z * n.c + h.z) / (n.c + 1); n.c++; h.on.forEach(([r, s]) => r.cuts.push([s, n])); }
  let raw = [];
  for (const r of roads) { r.cuts.sort((a, b) => a[0] - b[0]); const c = r.cuts, m = c.length; for (let i = 0; i < (r.closed ? m : m - 1); i++) { const [s0, a] = c[i], [s1x, b] = c[(i + 1) % m], s1 = i + 1 === m ? s1x + r.L : s1x; if (a === b || s1 - s0 < 12) continue; const p = [[a.x, a.z]]; for (let s = s0 + 7; s < s1 - 7; s += 5) { const t = (s % r.L) / r.L * (r.p.length - 1), k = Math.floor(t), f = t - k, A = r.p[k], B = r.p[Math.min(k + 1, r.p.length - 1)]; p.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]); } p.push([b.x, b.z]); raw.push({ a, b, p, name: r.name, kind: r.kind }); } }
  for (let again = true; again;) { again = false; const deg = new Map(); raw.forEach(e => { deg.set(e.a, (deg.get(e.a) || 0) + 1); deg.set(e.b, (deg.get(e.b) || 0) + 1); }); const k = raw.filter(e => deg.get(e.a) > 1 && deg.get(e.b) > 1); if (k.length < raw.length) again = true, raw = k; }
  const used = [...new Set(raw.flatMap(e => [e.a, e.b]))]; used.forEach((n, i) => { n.id = i; n.e = []; });
  const edges = raw.map((e, id) => { const q = even(e.p, 4), n = q.length - 1; let len = 0; for (let i = 1; i <= n; i++) len += hyp(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); const K = KIND[e.kind], E = { id, a: e.a.id, b: e.b.id, name: e.name, kind: e.kind, w: K.w, lanes: K.lanes, sp: K.sp, len, step: len / n, pts: q.map((p, i) => { const A = q[Math.max(0, i - 1)], B = q[Math.min(n, i + 1)]; return { x: p[0], z: p[1], h: Math.atan2(B[1] - A[1], B[0] - A[0]) }; }) }; e.a.e.push([E.b, E]); e.b.e.push([E.a, E]); return E; });
  const lerpA = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return a + d * t; };
  const at = (e, s, o = 0) => { const t = Math.max(0, Math.min(e.pts.length - 1.0001, s / e.step)), i = Math.floor(t), f = t - i, a = e.pts[i], b = e.pts[i + 1], h = lerpA(a.h, b.h, f); return { x: a.x + (b.x - a.x) * f - Math.sin(h) * o, z: a.z + (b.z - a.z) * f + Math.cos(h) * o, h }; };

  // Junction corners: how far each kerb stops short of the junction -------------
  const swOf = (e, x, z) => { if (e.kind === 'hwy' || e.kind === 'lane') return 0; const k = zoneAt(x, z); return k === 'city' || k === 'port' ? 4 : k === 'res' ? 2.6 : 0; };
  edges.forEach(e => e.trim = [{ l: 0, r: 0 }, { l: 0, r: 0 }]);
  used.forEach(n => {
    const H = n.e.map(([, e]) => { const f = e.a === n.id && !(e.a === e.b), q = at(e, f ? Math.min(12, e.len / 3) : e.len - Math.min(12, e.len / 3)); return { e, f, ang: Math.atan2(q.z - n.z, q.x - n.x) }; }).sort((p, q) => p.ang - q.ang); n.corners = []; n.arms = H; n.r = 0;
    H.forEach((p, i) => {
      const q = H[(i + 1) % H.length]; let th = q.ang - p.ang; if (th <= 0) th += TAU; const w1 = p.e.w, w2 = q.e.w, sharp = th < 2.8; let s1 = 0, s2 = 0, C = null;
      if (sharp) { const S = Math.sin(th), c = Math.cos(th), t = 7 / Math.tan(th / 2); s1 = Math.max(0, Math.min((w2 + w1 * c) / S + t, p.e.len * .42, 48)); s2 = Math.max(0, Math.min((w1 + w2 * c) / S + t, q.e.len * .42, 48)); C = { x: n.x + (Math.cos(p.ang) * w2 + Math.cos(q.ang) * w1) / S, z: n.z + (Math.sin(p.ang) * w2 + Math.sin(q.ang) * w1) / S }; }
      p.e.trim[p.f ? 0 : 1][p.f ? 'r' : 'l'] = s1; q.e.trim[q.f ? 0 : 1][q.f ? 'l' : 'r'] = s2;
      const e1 = (o, s) => at(p.e, p.f ? s : p.e.len - s, p.f ? o : -o), e2 = (o, s) => at(q.e, q.f ? s : q.e.len - s, q.f ? -o : o), P1 = e1(w1, s1), P2 = e2(w2, s2); n.corners.push({ P1, P2, C: C || { x: (P1.x + P2.x) / 2, z: (P1.z + P2.z) / 2 }, sharp, e1, e2, s1, s2, w1, w2, sw: Math.min(swOf(p.e, n.x, n.z), swOf(q.e, n.x, n.z)) });
    });
    n.r = Math.max(...H.map(h => { const t = h.e.trim[h.f ? 0 : 1]; h.stop = Math.max(t.l, t.r, 4); return h.stop; }));
  });
  edges.forEach(e => { e.s0 = Math.max(e.trim[0].l, e.trim[0].r, 4); e.s1 = e.len - Math.max(e.trim[1].l, e.trim[1].r, 4); });

  // Finding roads fast -----------------------------------------------------------
  const CELL = 32, grid = new Map(), key = (a, b) => a * 512 + b;
  edges.forEach(e => { for (let i = 0; i < e.pts.length - 1; i++) { const p = e.pts[i], q = e.pts[i + 1], k = key(Math.floor((p.x + q.x) / 2 / CELL), Math.floor((p.z + q.z) / 2 / CELL)); let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(e, i); } });
  function nearest(x, z, max = 1e9) {
    let b = null, bd = max; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let r = 0; r < 60; r++) { if (b && (r - 1) * CELL > bd || (r - 1) * CELL > max) break; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) { if (Math.max(Math.abs(a), Math.abs(c)) !== r) continue; const g = grid.get(key(cx + a, cz + c)); if (!g) continue; for (let k = 0; k < g.length; k += 2) { const e = g[k], i = g[k + 1], p = e.pts[i], q = e.pts[i + 1], dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz))), X = p.x + dx * t, Z = p.z + dz * t, d = hyp(x - X, z - Z); if (d < bd) bd = d, b = { e, x: X, z: Z, d, s: (i + t) * e.step, h: Math.atan2(dz, dx) }; } } }
    return b;
  }
  // metres from a point to the nearest road surface (negative on the road)
  function clear(x, z) { let m = 60; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) { const g = grid.get(key(cx + a, cz + c)); if (g) for (let k = 0; k < g.length; k += 2) { const e = g[k], p = e.pts[g[k + 1]], q = e.pts[g[k + 1] + 1], dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz))), d = hyp(x - p.x - dx * t, z - p.z - dz * t) - e.w; if (d < m) m = d; } } return m; }
  const edgesNear = (x, z, r) => { const S = new Set(), n = Math.ceil(r / CELL), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); for (let a = -n; a <= n; a++) for (let c = -n; c <= n; c++) { const g = grid.get(key(cx + a, cz + c)); if (g) for (let k = 0; k < g.length; k += 2) S.add(g[k]); } return [...S]; };

  // Routes -------------------------------------------------------------------------
  function dijkstra(src, ban) { const D = new Float64Array(used.length).fill(1e9), P = [], H = [[0, src]]; D[src] = 0; while (H.length) { let m = 0; for (let i = 1; i < H.length; i++) if (H[i][0] < H[m][0]) m = i; const [d, u] = H[m]; H[m] = H[H.length - 1]; H.pop(); if (d > D[u]) continue; for (const [v, e] of used[u].e) { if (u === src && e === ban) continue; const c = d + e.len * (e.kind === 'hwy' ? .8 : 1); if (c < D[v]) D[v] = c, P[v] = [u, e], H.push([c, v]); } } return { D, P }; }
  const chain = (P, s, t) => { const r = []; for (let n = t; n !== s;) { const [u, e] = P[n]; r.unshift({ e, f: e.a === u }); n = u; } return r; };
  const slice = (e, s0, s1) => { const r = [], d = s1 > s0 ? 1 : -1, n = Math.max(1, Math.round(Math.abs(s1 - s0) / 9)); for (let i = 0; i <= n; i++) r.push(at(e, s0 + (s1 - s0) * i / n)); return r; };
  function gps(x, z, tx, tz, h) { // h: where the car points; turning round costs extra
    if (hyp(tx - x, tz - z) < 42) return [{ x, z }, { x: tx, z: tz }]; const S = nearest(x, z), T = nearest(tx, tz), end = [{ x: tx, z: tz }]; if (S.e === T.e) return [...slice(S.e, S.s, T.s), ...end]; let best = null;
    for (const [s, ds] of [[S.e.a, S.s], [S.e.b, S.e.len - S.s]]) { const turn = h === undefined ? 0 : Math.cos((s === S.e.b ? S.h : S.h + Math.PI) - h) < -.3 ? 90 : 0, k = dijkstra(s); for (const [t, dt] of [[T.e.a, T.s], [T.e.b, T.e.len - T.s]]) { const c = ds + turn + k.D[t] + dt; if (!best || c < best.c) best = { c, s, t, P: k.P }; } }
    const o = slice(S.e, S.s, best.s === S.e.a ? 0 : S.e.len); for (const { e, f } of chain(best.P, best.s, best.t)) o.push(...slice(e, f ? 0 : e.len, f ? e.len : 0).slice(1)); const r = [...o, ...slice(T.e, best.t === T.e.a ? 0 : T.e.len, T.s), ...end]; if (h !== undefined) { const fx = Math.cos(h), fz = Math.sin(h); let k = 0, m = 0; for (let i = 0; i < Math.min(8, r.length - 2); i++) { const d = hyp(r[i].x - x, r[i].z - z); if (d < 34 && (r[i].x - x) * fx + (r[i].z - z) * fz < 0) k = i + 1; } if (k) r.splice(0, k, { x, z }); } return r;
  }
  const length = p => { let L = 0; for (let i = 1; i < p.length; i++) L += hyp(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return L; };
  const nodeAt = (x, z) => used.reduce((b, n) => hyp(n.x - x, n.z - z) < hyp(b.x - x, b.z - z) ? n : b);
  // A race line through waypoints, rounded at junctions, one point every 4 m
  function path(ways, laps = 1) {
    const N = ways.map(w => nodeAt(w[0], w[1])); let L = [], last = null; for (let i = 1; i < N.length; i++) { if (N[i] === N[i - 1]) continue; const k = dijkstra(N[i - 1].id, last), c = chain(k.P, N[i - 1].id, N[i].id); L.push(...c); last = c[c.length - 1].e; } const one = L.slice(); for (let k = 1; k < laps; k++) L.push(...one);
    let raw = []; L.forEach((g, i) => { const e = g.e, cut = q => Math.min(16, e.len * .4), a = i ? cut() : 0, b = i < L.length - 1 ? cut() : 0, n = Math.max(2, Math.round((e.len - a - b) / 4)), pt = s => at(e, g.f ? s : e.len - s); if (i) { const A = raw[raw.length - 1], B = pt(a), c = used[g.f ? e.a : e.b]; for (let t = .2; t < .95; t += .2) raw.push([(1 - t) ** 2 * A[0] + 2 * t * (1 - t) * c.x + t * t * B.x, (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * c.z + t * t * B.z]); } for (let k = 0; k <= n; k++) { const p = pt(a + (e.len - a - b) * k / n); raw.push([p.x, p.z]); } });
    const q = even(raw, 4), n = q.length - 1, pts = q.map((p, i) => { const A = q[Math.max(0, i - 1)], B = q[Math.min(n, i + 1)]; return { x: p[0], z: p[1], h: Math.atan2(B[1] - A[1], B[0] - A[0]) }; }); let len = 0; for (let i = 1; i <= n; i++) len += hyp(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); const step = len / n;
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(n, i + 2)], k = Math.abs(lerpA(0, b.h - a.h, 1)) / (step * 4); p.s = i * step; p.v = Math.min(99, Math.sqrt(23 / Math.max(k, 1e-4))); });
    const on = new Set(L.map(g => g.e)), nd = new Set(L.flatMap(g => [g.e.a, g.e.b])), bars = []; for (const i of nd) for (const h of used[i].arms) if (!on.has(h.e)) { const s = Math.min(h.stop + 3, h.e.len / 2), p = at(h.e, h.f ? s : h.e.len - s); bars.push({ x: p.x, z: p.z, r: p.h, hw: h.e.w + 1 }); }
    return { pts, len, step, bars, start: pts[0], end: pts[n] };
  }
  const pathAt = (P, s) => { const t = Math.max(0, Math.min(P.pts.length - 1.0001, s / P.step)), i = Math.floor(t), f = t - i, a = P.pts[i], b = P.pts[i + 1]; return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, h: lerpA(a.h, b.h, f), v: Math.min(a.v, b.v) }; };
  return { coast, C0, shore, river, RW, riverX, riverDist, zoneAt, farmZ, FL, hwy, cityPoly, cg, CA, nodes: used, edges, at, swOf, nearest, clear, edgesNear, gps, length, path, pathAt, nodeAt, inPoly, spline, SIZE: [2800, 2430] };
})();
