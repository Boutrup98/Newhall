'use strict';
// Rows of adjoining buildings and container blocks along the ring road and behind the streets, with car parks behind them and a driveway in from the road.
// FILL.LIST: kind, x, z, angle (the front looks to +v), for a driveway its length, for a car park where along it the driveway comes in. SIZE is the ground that each kind takes. A piece without room is left out
const FILL = { SIZE: { row3: [52, 16.6], row2: [35, 16.6], hall: [29.5, 21], cont: [59, 21], contS: [31, 21], lotW: [57, 18.6], lot: [30, 18.6], drive: [7.4, 0] }, size: q => q[0] === 'drive' ? [FILL.SIZE[q[0]][0], q[4]] : FILL.SIZE[q[0]], LIST: [
  ['row2', 1563.1, 1057.6, -1.97], ['row3', 1580.8, 1104.5, -1.9], ['row3', 1597.5, 1160.8, -1.83], ['row3', 1605.1, 972.7, 1.06], ['row3', 1633.7, 1031.9, 1.18], ['row3', 1656, 1092.6, 1.26],
  ['row3', 1673.3, 1154.1, 1.33], ['drive', 1613.9, 1005.2, 1.12, 33.4], ['lotW', 1637.5, 993.9, 1.12], ['drive', 1638.8, 1064.6, 1.22, 33.4], ['lotW', 1663.4, 1055.7, 1.22], ['drive', 1658.2, 1125.3, 1.3, 33.4],
  ['lotW', 1683.5, 1118.2, 1.3], ['drive', 1673.5, 1186.5, 1.35, 33.4], ['lot', 1698, 1175.8, 1.35, 5], ['row3', 1621.7, 1302.4, -1.71], ['row3', 1624.2, 1356.8, -1.54], ['row2', 1620.4, 1406.5, -1.46],
  ['row3', 1696.3, 1312.1, 1.49], ['row2', 1696.8, 1369.4, 1.62], ['drive', 1693.1, 1345.7, 1.58, 27.9], ['lot', 1716.5, 1340.2, 1.56, 5], ['row2', 1617.2, 1457.6, -1.43], ['drive', 1624.6, 1436.6, -1.44, 27.9],
  ['lot', 1600.7, 1438.3, -1.44, 5], ['row3', 1597.6, 1575.4, -1.51], ['drive', 1603.9, 1606.7, -1.57, 33.4], ['lotW', 1577.7, 1606.6, -1.57], ['row3', 1607.6, 1660.3, -1.78], ['hall', 1642.6, 1741.2, -2.19],
  ['drive', 1623.3, 1694.6, -1.99, 27.9], ['lotW', 1601.9, 1704.2, -1.99], ['row2', 1694.6, 1687.1, 1.02], ['hall', 1717.1, 1713.6, 0.84], ['cont', 1731.5, 1823.1, -2.58], ['drive', 1766.9, 1838, -2.67, 32.3],
  ['lotW', 1755.3, 1860.9, -2.67], ['hall', 1752.8, 1748.1, 0.64], ['drive', 1766.4, 1762.8, 0.57, 32.3], ['lot', 1776.8, 1739, 0.59, 5], ['hall', 1879, 1883.2, -2.91], ['cont', 1888.3, 1807.7, 0.25],
  ['hall', 1937.2, 1817.8, 0.16], ['hall', 2066.2, 1903.4, 3.14], ['hall', 2106.7, 1902.4, 3.1], ['cont', 2072.7, 1827.8, -0.01], ['hall', 2129.2, 1825.3, -0.08], ['cont', 2179, 1819.2, -0.17],
  ['hall', 2364.8, 1818.6, 2.46], ['hall', 2299.3, 1776.9, -0.59], ['cont', 2336.8, 1747.1, -0.74], ['cont', 2449.7, 1731.9, 2.22], ['row3', 2489.3, 1453.6, -1.45], ['row3', 2492.9, 1397, -1.56],
  ['row3', 2482.1, 1243.2, -1.77], ['cont', 1484.2, 1928.1, -2.12], ['lot', 1516.7, 1972.1, -2.26], ['cont', 1560.2, 2015.9, -2.5], ['lot', 1619.1, 2045.7, -2.81], ['cont', 1676.4, 2059.8, -3.01],
  ['lot', 1729, 2062.5, -3.11], ['cont', 1778.8, 2063.6, 3.11], ['cont', 1647, 1921.1, 0.5], ['lot', 1692.4, 1935, 0.13], ['cont', 1739.5, 1936.9, 0.02], ['cont', 1839.5, 2058.5, 3.07],
  ['lot', 1886.2, 2053.7, 3.06], ['cont', 1933.7, 2050.6, 3.04], ['cont', 2014.7, 2039.8, 2.99], ['cont', 2074.5, 2019.2, 2.95], ['lot', 2120.9, 2008.5, 2.93], ['cont', 2167.8, 1998.7, 2.89],
  ['lot', 2214.8, 1984.1, 2.83], ['cont', 2153.2, 1896, -0.26], ['lot', 2197.9, 1883.7, -0.34], ['cont', 2282.2, 1959.7, 2.72], ['lot', 2326.6, 1936.6, 2.65], ['cont', 2370.2, 1912.6, 2.58],
  ['lot', 2413.7, 1879.5, 2.42], ['cont', 2456.2, 1826.2, 1.99], ['row2', 1886.1, 953.2, 0.1], ['row3', 1937.6, 936.2, 0.1], ['lot', 1980.1, 939.5, 0.1], ['row3', 2039.9, 968.6, 0.1],
  ['row3', 2248.8, 989.6, 0.1], ['lot', 2291.3, 992.8, 0.1], ['row3', 2355.1, 982.1, 0.1], ['row2', 1732.6, 1002.9, -1.47], ['lot', 1728.2, 1036.7, -1.47], ['row2', 1725.6, 1092.6, -1.47],
  ['lot', 1719, 1148.4, -1.47], ['lot', 1558.1, 1306.3, 1.63], ['row2', 1555.2, 1340, 1.62], ['lot', 1554.4, 1373.9, 1.62], ['row2', 1551.8, 1407.8, 1.62], ['lot', 1551.1, 1441.8, 1.62],
  ['cont', 1918.8, 1690.6, 0.1], ['cont', 1897.7, 1720.7, 0.1], ['contS', 1950.5, 1725.9, 0.1], ['cont', 1900.5, 1753.1, 0.1], ['contS', 1953.2, 1758.4, 0.1], ['contS', 1913.2, 1786.5, 0.1],
  ['contS', 1952, 1790.4, 0.1], ['cont', 2107.7, 1700.6, 0.1], ['cont', 2174.4, 1707.2, 0.1], ['cont', 2098.6, 1731.8, 0.1], ['cont', 2165.2, 1738.5, 0.1], ['cont', 2089.4, 1763, 0.1],
  ['cont', 2156.1, 1769.7, 0.1], ['cont', 2080.2, 1794.3, 0.1], ['contS', 2313, 1724.2, 0.1], ['contS', 1699.6, 1841.6, 0.3], ['cont', 1686.3, 1871, 0.3], ['cont', 1750.3, 1890.8, 0.3],
  ['cont', 1671.1, 1899.8, 0.3], ['cont', 1466.7, 1961, -2.16], ['contS', 1503, 1998.8, -2.3], ['contS', 1527.5, 2031.3, -2.44], ['contS', 1591.9, 2064.8, -2.73], ['contS', 1664.3, 2084.8, -2.99],
  ['contS', 1886, 2083.5, 3.06], ['contS', 1923.2, 2080.3, 3.05], ['contS', 1961.4, 2076.1, 3.02], ['contS', 1999.1, 2071, 3], ['contS', 2036.5, 2065.1, 2.98], ['contS', 2074, 2058.5, 2.96],
  ['contS', 2111.2, 2051.2, 2.94], ['contS', 2148.4, 2043, 2.91], ['contS', 2184.5, 2027.9, 2.88], ['contS', 2218, 2012.1, 2.84], ['contS', 2282.1, 1988.6, 2.74]
] };
const FILLER = T => {
  const { R, rr, put, solid, add, building, warehouse } = T, WHITE = 0xf4f1ea, DARK = 0x2b2d30;
  const lampAt = (L, u, v) => { L.c.box(u, 0, v, .42, .3, .42, DARK); L.c.box(u, .3, v, .13, 2.9, .13, DARK); L.c.ell(u, 3.45, v, .3, .34, .3, 0xffd9a0, 2, 8, 5); L.g.glow(u, .12, v, 7, 7, [1, .72, .4], .55); };
  const floors = (a, b) => 4.1 + 3.3 * Math.floor(rr(a, b + 1));
  // a row: wall to wall, one front line, neighbours of different width and height
  const row = (c, W, n) => { const k = Array.from({ length: n }, () => rr(.82, 1.2)), sum = k.reduce((x, y) => x + y, 0); let u = -W / 2, last = 0; for (const q of k) { const w = q / sum * W, d = 15 - rr(0, 1.6); let h = floors(1, 5); if (h === last) h += 3.3; last = h; const m = u + w / 2, v = (15 - d) / 2; c.S(m, v, w / 2, d / 2, h); c.at(m, v, 0, L => building(L.c, L.g, w - .2, d, h, { faces: [[0, 1]] })); u += w; } };
  const hall = (c, u, h) => { c.S(u, 0, 14, 10, h); c.at(u, 0, 0, L => warehouse(L, 28, 20, h)); };
  // containers in a neat block: n long and six wide, one to three high, sorted so that neighbours often have the same colour. A lamp at one end
  const boxes = (c, n) => { const W = n * 13.2, C = [0xb0483a, 0x2f6a8f, 0x3f7f5a, 0xd8d4ca, 0xc98a3a, 0x5a5f68, 0x8a3f4a]; c.S(0, 0, W / 2 - .5, 8, 6); c.S(W / 2 + .9, 0, .4, .4, 11);
    c.draw(L => { const m = L.c; for (let i = 0; i < n; i++) { let col = C[Math.floor(R() * 7)], h = 2; for (let j = 0; j < 6; j++) { if (R() < .45) col = C[Math.floor(R() * 7)]; if (R() < .5) h = 1 + Math.floor(R() * 3); const u = (i - (n - 1) / 2) * 13.2, v = (j - 2.5) * 2.68; for (let y = 0; y < h; y++) { const k = y === h - 1 && R() < .4 ? C[Math.floor(R() * 7)] : col; m.box(u, y * 2.75, v, 12.2, 2.65, 2.5, k); if (y === h - 1) for (let x = -5; x < 6; x += 2) m.box(u + x, y * 2.75 + 2.65, v, .12, .04, 2.3, 0x2a2a2e); } } }
      m.box(W / 2 + .9, 0, 0, .5, 11, .5, 0x8d9094); m.box(W / 2 + .9, 11, 0, 3.6, 1, .6, DARK); for (const e of [-1, 1]) for (const x of [-1, 0, 1]) m.box(W / 2 + .9 + x, 11.1, e * .34, .7, .75, .08, 0xfff0d0, 2); for (const e of [-1, 1]) L.g.glow(W / 2 - 6, .12, e * 13, 15, 7, [1, .84, .58], .4); }); };
  // two rows of marked spaces with a lane between them, about half of them taken
  const park = (c, n, way = 0) => { const W = n * 3.2 / 2; c.draw(L => { L.s.flat(-W - .7, W + .7, -9, 9, .012, 0x55525c, 0); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) if (e < 0 || Math.abs(i * 3.2 - W - way) > 3.4) L.s.flat(i * 3.2 - W - .07, i * 3.2 - W + .07, e > 0 ? 3.4 : -8.6, e > 0 ? 8.6 : -3.4, .03, WHITE); for (let u = -W + 8; u < W; u += 24) lampAt(L, u, -9.1); }); for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const u = (i + .5) * 3.2 - W; if ((e < 0 || Math.abs(u - way) > 5) && R() < .5) c.car(u, e * 6, e * Math.PI / 2); } };
  const K = {
    row3: c => row(c, 50, 3), row2: c => row(c, 33, 2),
    hall: c => hall(c, 0, rr(7, 9)),
    cont: c => boxes(c, 4), contS: c => boxes(c, 2), lotW: (c, e) => park(c, 17, e), lot: (c, e) => park(c, 9, e),
    drive: (c, l) => c.draw(L => L.s.flat(-3.1, 3.1, -l / 2 - 1.5, l / 2 + 4.6, .011, 0x55525c, 0))
  };
  const ctx = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + c * u - s * v, z + s * u + c * v]; return { P, S: (u, v, hx, hz, H) => { const p = P(u, v); solid(p[0], p[1], hx, hz, a, H); }, draw: fn => put(x, z, a, fn), at: (u, v, h, fn) => { const p = P(u, v); put(p[0], p[1], a + h, fn); },
    car: (u, v, h) => { const p = P(u, v), o = { x: p[0], z: p[1], h: a + h, k: Math.floor(R() * 5), c: Math.floor(R() * 8) }; add(p[0], p[1], C => CARS.bake(C.c, o)); solid(p[0], p[1], 2.6, 1.15, o.h, 1.4); } }; };
  return ([k, x, z, a, l]) => K[k](ctx(x, z, a), l);
};
