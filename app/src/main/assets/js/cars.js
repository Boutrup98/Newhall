// Car catalogue, low-poly bodies and small prop meshes.
'use strict';
const CARS = (() => {
  // price 0 = not for sale. top m/s, acc m/s2
  const list = {
    pomelo: { name: 'Pomelo 1.3', body: 'hatch', top: 33, acc: 9, grip: 6.4, turn: 2.35, price: 400, note: 'Rusty, loyal, slightly on fire.' },
    kestrel: { name: 'Kestrel 90', body: 'coupe', top: 38, acc: 12, grip: 7, turn: 2.4, price: 3200, note: 'Light and willing. A proper first car.' },
    dorado: { name: 'Dorado V8', body: 'muscle', top: 42, acc: 14, grip: 5.2, turn: 2.15, price: 5200, note: 'Loves straights. Tolerates corners.' },
    sable: { name: 'Sable GT', body: 'coupe', top: 44, acc: 15, grip: 7.6, turn: 2.45, price: 8500, note: 'Fast, balanced and easy to trust.' },
    vanta: { name: 'Vanta R', body: 'super', top: 50, acc: 19, grip: 8.4, turn: 2.5, price: 18000, note: 'The quickest car in the city.' },
    mulebox: { name: 'Mulebox', body: 'van', top: 31, acc: 8, grip: 6, turn: 2.1, price: 0 },
    corvid: { name: 'Corvid', body: 'sedan', top: 36, acc: 10, grip: 6.6, turn: 2.25, price: 0 },
    hauler: { name: 'Hauler', body: 'pickup', top: 34, acc: 10, grip: 5.8, turn: 2.2, price: 0 },
  };
  const paints = [0xc4121f, 0xe0a010, 0x0f7d78, 0x1f48b8, 0xdcdcd8, 0x5a2a9c, 0xd8561a, 0x24252b];
  const G = 0x101418, K = 0x0d0d0f;
  const cr = (pts, x) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const p1 = pts[i], p2 = pts[i + 1], p0 = pts[i - 1] || p1, p3 = pts[i + 2] || p2, t = Math.max(0, Math.min(1, (x - p1[0]) / (p2[0] - p1[0]))), h = p2[0] - p1[0], m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2; };
  const DEF = { // length, width, belt curve, cabin [rear, roofRear, roofFront, front], roof height, wheel r
    hatch: [4.1, 1.86, [[-1, .8], [-.9, .98], [0, .96], [.45, .92], [.85, .8], [1, .58]], [-1.95, -1.45, .1, 1.05], 1.5, .34], coupe: [4.6, 1.94, [[-1, .74], [-.9, .92], [-.3, .9], [.4, .84], [.85, .7], [1, .5]], [-1.85, -.75, .05, 1.15], 1.32, .36],
    muscle: [4.9, 2, [[-1, .8], [-.92, .98], [-.3, .95], [.4, .93], [.9, .82], [1, .6]], [-1.75, -.85, -.1, .8], 1.38, .37], super: [4.7, 2.06, [[-1, .74], [-.9, .9], [-.35, .84], [.35, .68], [.85, .55], [1, .38]], [-1.75, -.4, .2, 1.5], 1.16, .36],
    van: [5.2, 2.04, [[-1, 1.0], [-.95, 1.12], [0, 1.12], [.6, 1.1], [.88, .95], [1, .62]], [-2.58, -2.45, 1.1, 1.95], 2.2, .36], sedan: [4.85, 1.9, [[-1, .76], [-.93, .95], [-.3, .94], [.4, .9], [.88, .76], [1, .55]], [-1.8, -1, .25, 1.2], 1.44, .35], pickup: [5.4, 2.02, [[-1, .98], [-.95, 1.06], [0, 1.06], [.5, 1.06], [.9, .96], [1, .68]], [-.75, -.5, .7, 1.45], 1.84, .42] };
  function shape(m, b, C, M, lo2) {
    const [L, W2, belt, cab, rh, wr] = DEF[b], l = L / 2, w = W2 / 2, n = lo2 ? 8 : 26, P = [], yb = x => cr(belt, x / l), wd = x => { const t = Math.abs(x / l); return w * (1 - .16 * Math.pow(t, 7) - .03 * t * t); }, lo = x => .2 + .16 * Math.pow(Math.abs(x / l), 9), X = i => l * Math.sin((i / n - .5) * Math.PI) * .55 + (i / n - .5) * L * .45;
    const sec = (x, q = 1) => { const W3 = wd(x) * q, B2 = yb(x), y0 = lo(x), h = [[.82, y0], [.97, y0 + .1], [1, y0 + (B2 - y0) * .45], [.985, y0 + (B2 - y0) * .72], [.93, B2 - .05], [.82, B2], [.45, B2 + .035], [0, B2 + .045]]; return [...h.map(p => [x, p[1], p[0] * W3]), ...h.slice(0, -1).reverse().map(p => [x, p[1], -p[0] * W3])]; };
    P.push(sec(X(0), .9).map(p => [p[0] - .06, .5 + (p[1] - .5) * .7, p[2]])); for (let i = 0; i <= n; i++) P.push(sec(X(i))); P.push(sec(X(n), .9).map(p => [p[0] + .06, .42 + (p[1] - .42) * .7, p[2]]));
    m.grid(P, (i, j) => [j < 1 || j > 12 ? K : C, j < 1 || j > 12 ? 0 : M]);
    for (const e of [0, P.length - 1]) { const r = P[e]; for (let j = 0; j < 7; j++) { const a = r[j], q = r[j + 1], c2 = r[13 - j], d = r[14 - j], nn = [e ? 1 : -1, 0, 0]; for (const p of e ? [a, d, q, q, d, c2] : [a, q, d, q, c2, d]) m.vx(p, nn, j < 3 ? K : C, j < 3 ? 0 : M); } }
    m.quad([-l + .3, .2, -w * .8], [l - .3, .2, -w * .8], [l - .3, .2, w * .8], [-l + .3, .2, w * .8], K, 0);
    // cabin
    const [r0, r1, f1, f0] = cab, cn = lo2 ? 7 : 18, H = [], hy = x => { const a = (x - r0) / (r1 - r0), c2 = (f0 - x) / (f0 - f1), t = Math.max(0, Math.min(1, Math.min(a, c2))); return t * (2 - t) * .35 + t * .65; };
    for (let i = 0; i <= cn; i++) { const x = r0 + (f0 - r0) * i / cn, t = hy(x), B2 = yb(x) - .02, y = B2 + .03 + (rh - B2 - .03 + .025 * Math.sin((x - r1) / (f1 - r1) * 3.14)) * t, W3 = wd(x) * .87, k = W3 * (1 - .2 * t), h = [[W3, B2], [W3 - (W3 - k) * .55, B2 + (y - B2) * .5], [k, B2 + (y - B2) * .86], [k * .86, B2 + (y - B2) * .97], [k * .45, y], [0, y + .01]]; H.push([...h.map(p => [x, p[1], p[0]]), ...h.slice(0, -1).reverse().map(p => [x, p[1], -p[0]])]); }
    const mid = (r1 + f1) / 2 - .1; m.grid(H, (i, j) => { const x = r0 + (f0 - r0) * (i + .5) / cn, side = j < 2 || j > 7, roof = x > r1 - .05 && x < f1 + .05; if (b === 'van' && x < .5) return [C, M]; if (side) return Math.abs(x - mid) < .06 || (i < 2) ? [K, 0] : [G, 12]; if (j === 2 || j === 7) return [C, M]; return roof ? [C, M] : [G, 12]; });
    // wheels
    if (!lo2) hub[b] = []; const wx = l - (b === 'super' ? .92 : .88); for (const x of [-wx, wx]) for (const s of [1, -1]) { const z = s * (wd(x) - .02); if (!lo2) hub[b].push([x, wr, z, s]); const cyl = (R, z0, z1, c2, mt) => { const q = lo2 ? 6 : 14; for (let i = 0; i < q; i++) { const a = i / q * 6.2832, d = (i + 1) / q * 6.2832, A = [x + Math.cos(a) * R, wr + Math.sin(a) * R], D = [x + Math.cos(d) * R, wr + Math.sin(d) * R], nn = [0, 0, s]; const t = [[x, wr, z1], [A[0], A[1], z1], [D[0], D[1], z1]]; if (s < 0) t.reverse(); t.forEach(p => m.vx(p, nn, typeof c2 === 'function' ? c2(i) : c2, mt)); const side = [[A[0], A[1], z0], [D[0], D[1], z0], [D[0], D[1], z1], [A[0], A[1], z0], [D[0], D[1], z1], [A[0], A[1], z1]]; if (s > 0) side.reverse(); side.forEach(p => m.vx(p, norm3([p[0] - x, p[1] - wr, 0]), K, 0)); } }; if (!lo2) cyl(wr + .075, z - s * .3, z + s * .012, 0x08080a, 0); cyl(wr, z - s * .2, z + s * .035, 0x141416, 0); cyl(wr * .68, z, z + s * .045, i => i % 3 ? 0x9a9ca2 : 0x2a2a2e, 0); if (!lo2) cyl(wr * .16, z, z + s * .055, 0x55565a, 0); }
    // lamps, trim
    const B = (cx, y, cz, sx, sy, sz, c2, mt = 0) => m.box(cx, y, cz, sx, sy, sz, c2, mt), fy = yb(l * .97), ry = yb(-l * .97); for (const s of [1, -1]) { B(l - .06, fy - .13, s * w * .62, .2, .09, .36, 0xfff1d0, 2); B(-l + .0, ry - .17, s * w * .6, .14, .08, .46, 0xff1a20, 2); B(f0 - .55, yb(f0 - .5) + .02, s * (wd(f0) + .06), .16, .12, .2, C, M); }
    B(l + .03, .3, 0, .08, .16, w * 1.1, K); B(-l - .05, .5, 0, .03, .11, .46, 0xd8d8d0); B(-l - .02, .24, 0, .12, .12, w * 1.2, K); if (b === 'super' || b === 'muscle') { B(-l + .3, yb(-l * .9) + (b === 'super' ? .2 : .03), 0, .32, .035, W2 * .82, b === 'super' ? K : C, b === 'super' ? 0 : M); if (b === 'super') for (const s of [1, -1]) B(-l + .3, yb(-l * .9) - .02, s * .55, .14, .22, .05, K); } if (b === 'pickup') B(-1.75, 1.06, 0, 1.75, .02, 1.6, 0x101012);
    for (const s of [1, -1]) for (const x of [mid, f1 + .35]) if (b !== 'van') B(x, .42, s * (wd(x) + .001), .012, .42, .01, K);
  }
  const norm3 = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  // Rims for your own cars. Drawn once facing you with radius 1, then set into the four wheels of a body.
  const hub = {}, rimCache = {}, RIMS = [{ name: 'Star', price: 300, col: 0x868b92 }, { name: 'Mesh', price: 600, col: 0x868b92 }, { name: 'Turbine', price: 900, col: 0x7a4f22 }, { name: 'Dish', price: 900, col: 0x868b92 }, { name: 'Twin', price: 1200, col: 0x2b2d31 }];
  const PAINT = [['Red', '#e2152a'], ['Yellow', '#f0c414'], ['Turquoise', '#17b3a6'], ['Blue', '#2f66e6'], ['White', '#ecece8'], ['Purple', '#7c33d6'], ['Orange', '#f0722a'], ['Black', '#3a3d45']]; // names, and how the paints look in the light
  function rim(m, t, X, Y, Z, R, s) {
    const TAU = 6.2832, c = RIMS[t].col, D = 0x141518, tri = (...v) => { if (s < 0) v.reverse(); for (const p of v) m.vx([X + p[0] * R, Y + p[1] * R, Z + p[2] * R * s], [0, 0, s], tri.c, 0); }, at = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
    const ring = (r0, r1, z0, z1, col, n = 28) => { tri.c = col; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; if (r0) tri(at(a, r0, z0), at(b, r1, z1), at(b, r0, z0)); tri(at(a, r0, z0), at(a, r1, z1), at(b, r1, z1)); } };
    const spoke = (a, w0, w1, r0, r1, z0 = .1, z1 = .1, tw = 0) => { const p = (r, w, z, k) => { const x = a + tw * (r - r0), u = Math.cos(x), v = Math.sin(x); return [u * r - v * w * k, v * r + u * w * k, z]; }, A = p(r0, w0, z0, -1), B = p(r1, w1, z1, -1), C2 = p(r1, w1, z1, 1), E = p(r0, w0, z0, 1); tri.c = c; tri(A, B, C2); tri(A, C2, E); };
    ring(0, 1, -.02, -.02, D); ring(.9, 1, .1, .08, c);
    if (t === 0) for (let i = 0; i < 5; i++) spoke(i / 5 * TAU + .3, .13, .17, .05, .92);
    if (t === 1) for (let i = 0; i < 10; i++) for (const w of [.5, -.5]) spoke(i / 10 * TAU, .035, .035, .1, .92, .08, .09, w);
    if (t === 2) for (let i = 0; i < 14; i++) spoke(i / 14 * TAU, .05, .1, .16, .92, .1, .04, .55);
    if (t === 3) { ring(.62, .92, .02, .08, c); for (let i = 0; i < 6; i++) spoke(i / 6 * TAU, .09, .13, .05, .64, .04, .03); }
    if (t === 4) for (let i = 0; i < 5; i++) for (const w of [-.11, .11]) spoke(i / 5 * TAU + .3 + w, .05, .06, .1, .92);
    ring(0, .17, .13, .12, c, 16); ring(0, .07, .14, .14, D, 10);
  }
  const cached = (k, f) => { if (!rimCache[k]) { const m = new GFX.Mesh(); f(m); rimCache[k] = m.build(); } return rimCache[k]; };
  const rims = (b, t = 0) => cached(b + t, m => { for (const [x, y, z, s] of hub[b]) rim(m, t, x, y, z + s * .062, y * .75, s); });

  const bodies = ['hatch', 'coupe', 'muscle', 'super', 'van', 'sedan', 'pickup'], buf = {}, SC = 1.08;
  const props = {};
  function init() {
    for (const b of bodies) { const m = new GFX.Mesh(); shape(m, b, 0xffffff, 3); buf[b] = m.build(); const q = new GFX.Mesh(); shape(q, b, 0xffffff, 3, 1); buf[b + '-lo'] = q.build(); }
    const mk = f => { const m = new GFX.Mesh(); f(m); return m.build(); };
    props.lamp = mk(m => { m.box(0, 0, 0, .16, 6.2, .16, 0x26262a); m.box(1, 6.1, 0, 2.2, .1, .1, 0x26262a); m.box(1.9, 6.02, 0, .7, .09, .26, 0xffd9a0, 2); });
    props.bin = mk(m => { m.fr(-.45, .45, -.45, .45, 0, -.55, .55, -.55, .55, 1.2, 0x2c3a34); m.box(0, 1.2, 0, 1.2, .1, 1.2, 0x1d2622); });
    props.crate = mk(m => { m.box(0, 0, 0, 1.1, .9, 1.1, 0x7a5c3e); m.box(0, .9, 0, 1.16, .06, 1.16, 0x5f4730); });
    props.hydrant = mk(m => { m.box(0, 0, 0, .5, .9, .5, 0xa02020); m.box(0, .5, 0, .9, .25, .3, 0xa02020); m.box(0, .9, 0, .3, .2, .3, 0xffc531); });
    props.barrier = mk(m => { for (let i = -3; i <= 3; i++) m.box(0, .5, i * 2.2, .4, .7, 2.2, i & 1 ? 0xfff6df : 0xff4f5e); for (const z of [-6.6, -2.2, 2.2, 6.6]) { m.box(0, 0, z, .9, .5, .3, 0x3a2a50); m.box(0, 1.2, z, .3, .35, .3, 0xffc531, 2); } });
    props.door = mk(m => { m.box(0, 0, 0, .14, 3.02, 7.4, 0x5f6e78); for (let y = .3; y < 3; y += .45) m.box(-.08, y, 0, .06, .06, 7.4, 0x46525b); m.box(-.1, .35, 0, .08, .1, .7, 0x24282e); });
    // the turntable in the car picker: a disc with marks and lit arcs, and the dark floor around it
    const ring = (m, r0, r1, a0, a1, y, c, mt = 0) => { const n = Math.max(1, Math.ceil((a1 - a0) / .06)), q = (r, i) => { const t = a0 + (a1 - a0) * i / n; return [r * Math.cos(t), y, r * Math.sin(t)]; }; for (let i = 0; i < n; i++) for (const p of [q(r0, i), q(r1, i + 1), q(r1, i), q(r0, i), q(r0, i + 1), q(r1, i + 1)]) m.vx(p, [0, 1, 0], c, mt); };
    const rim2 = (m, r, y0, y1, c, mt = 0) => { for (let i = 0; i < 96; i++) { const q = (k, y) => [r * Math.cos(k * .06545), y, r * Math.sin(k * .06545)], N = k => [Math.cos(k * .06545), 0, Math.sin(k * .06545)]; for (const [k, y] of [[i, y0], [i + 1, y1], [i + 1, y0], [i, y0], [i, y1], [i + 1, y1]]) m.vx(q(k, y), N(k), c, mt); } };
    props.floor = mk(m => { m.flat(-30, 30, -30, 20, -.22, 0x1a1b1f, 0); for (let x = -24; x <= 24; x += 4) m.quad([x - .02, -.215, 14], [x + .02, -.215, 14], [x + .02, -.215, -30], [x - .02, -.215, -30], 0x26272c, 0); });
    props.pool = mk(m => { m.glow(0, -.2, .2, 7.6, 6.4, [1, .62, .4], .16); m.glow(0, .03, 0, 3.6, 3.6, [1, .95, .88], .16); });
    // in the workshop: an engine on a chain hoist and a toolbox with a spanner
    props.engine = mk(m => {
      const S = 0x5a5f66, D = 0x222428, B = 0x121316, disc = (y, z, r) => { for (let i = 0; i < 16; i++) { const q = (k, x) => [x, y + Math.sin(k * .3927) * r, z + Math.cos(k * .3927) * r]; for (const p of [[.72, y, z], q(i, .72), q(i + 1, .72)]) m.vx(p, [1, 0, 0], 0x55595f, 0); for (const p of [q(i, .62), q(i, .72), q(i + 1, .72), q(i, .62), q(i + 1, .72), q(i + 1, .62)]) m.vx(p, [0, Math.sin(i * .3927), Math.cos(i * .3927)], B, 0); } };
      m.fr(-.62, .62, -.3, .3, 0, -.62, .62, -.34, .34, .5, S); m.box(0, -.16, 0, 1.1, .18, .46, D);
      for (const s of [1, -1]) { m.fr(-.6, .6, s > 0 ? .02 : -.42, s > 0 ? .42 : -.02, .46, -.6, .6, s > 0 ? .2 : -.62, s > 0 ? .62 : -.2, .82, S); m.fr(-.58, .58, s > 0 ? .2 : -.64, s > 0 ? .64 : -.2, .82, -.56, .56, s > 0 ? .26 : -.62, s > 0 ? .62 : -.26, .95, 0x8a0f0a); for (let i = 0; i < 4; i++) { m.box(-.45 + i * .3, .38, s * .6, .12, .12, .34, 0x5c4022); m.box(-.45 + i * .3, .95, s * .44, .06, .06, .06, B); } m.box(0, .28, s * .8, 1.2, .13, .13, 0x5c4022); }
      m.box(0, .72, 0, .8, .18, .34, D); m.box(0, .9, 0, .5, .1, .42, B); rim2(m, .28, 1, 1.16, 0x8a9096); ring(m, 0, .28, 0, 6.2832, 1.16, 0x9aa0a6); disc(.18, 0, .2); disc(.55, .22, .13); disc(.55, -.22, .13);
      for (const x of [-.5, .5]) for (let i = 0; i < 9; i++) m.box(x * (1 - i / 8), .95 + i * .11, 0, .07, .1, .05, 0x3a3d42); for (let y = 1.95; y < 7; y += .16) m.box(0, y, 0, (y * 6.25 | 0) & 1 ? .09 : .04, .15, (y * 6.25 | 0) & 1 ? .04 : .09, 0x4a4e54); m.box(0, 1.8, 0, .16, .2, .1, 0xc08a1a);
    });
    props.tools = mk(m => { m.box(0, 0, 0, 1.15, .42, .55, 0x8a0f0a); m.box(0, .42, 0, 1.2, .06, .6, 0x5c0a07); m.box(0, .48, 0, .6, .12, .05, 0x2a2c30); m.box(0, .58, 0, .62, .05, .08, 0x2a2c30); for (const x of [-.35, .35]) m.box(x, .26, .29, .16, .12, .04, 0x8a9096); m.box(-.2, 0, .55, .9, .05, .1, 0x7d8389); m.box(.3, 0, .55, .2, .06, .22, 0x7d8389); m.box(-.68, 0, .55, .18, .06, .2, 0x7d8389); });
    CARS.at = k => { const b = CARS.list[k].body, [L, W2, , cab] = DEF[b]; return { wx: (L / 2 - (b === 'super' ? .92 : .88)) * SC, wz: W2 / 2 * SC * .95, hood: (cab[3] + L / 2) / 2 * SC, half: L / 2 * SC }; }; // where wheels and bonnet are
    props.pillar = mk(m => m.box(0, 0, 0, .7, 7, .7, 0xffffff, 2));
    // what carries the accent colour: the marker arrow, the turntable and the race gates
    CARS.accent = (hex, HOT) => {
      props.disc = mk(m => m.glow(0, .25, 0, 1, 1, [16, 8, 0].map(s => (hex >> s & 255) / 255), .9));
      props.arrow = mk(m => { m.fr(-1.1, 1.1, -1.1, 1.1, 1.8, -1.1, 1.1, -1.1, 1.1, 1.81, hex, 2); m.fr(-.05, .05, -.05, .05, 0, -1.1, 1.1, -1.1, 1.1, 1.8, hex, 2); });
      props.table = mk(m => { ring(m, 0, 3.7, 0, 6.2832, 0, 0x2c2e33); rim2(m, 3.7, -.22, 0, 0x1a1b1f); rim2(m, 3.71, -.09, -.05, HOT, 2); ring(m, 3.33, 3.39, 0, 6.2832, .012, 0x54575e); for (const o of [0, 3.1416]) for (const [a, b] of [[0, 1.25], [1.35, 1.5], [1.6, 1.66]]) ring(m, 3.29, 3.42, a + o, b + o, .02, o ? HOT : 0xffffff, 2); for (let i = 0; i < 48; i++) ring(m, 3.55, 3.64, i * .1309, i * .1309 + .018, .012, 0x6a6d74); });
      props.beam = mk(m => m.box(0, 7, 0, .5, 1, 16, hex, 2));
    };
    CARS.accent(0xff6a2b, [1, .14, .02]);
    const cone = new GFX.Mesh(); cone.glow(7, .24, 0, 6.5, 2.8, [1, .85, .5], .55); cone.glow(-3, .24, 0, 1.3, 1.1, [1, .05, .05], .22); props.cone = cone.build();
    const blob = new GFX.Mesh(); blob.quad([-2.75, .22, 1.35], [2.75, .22, 1.35], [2.75, .22, -1.35], [-2.75, .22, -1.35], 0, 14, [[-1, -1], [1, -1], [1, 1], [-1, 1]], [.85, 0]); props.blob = blob.build();
  }
  // transform a body into world space for static parked cars
  function bake(mesh, p) {
    const m = new GFX.Mesh(); shape(m, ['sedan', 'hatch', 'van', 'coupe', 'pickup'][p.k], paints[p.c], 3, 1); const c = Math.cos(p.h), s = Math.sin(p.h), v = m.v;
    for (let i = 0; i < v.length; i += 14) { const x = v[i] * SC, z = v[i + 2] * SC; v[i] = p.x + x * c - z * s; v[i + 1] *= SC; v[i + 2] = p.z + x * s + z * c; const a = v[i + 3], b = v[i + 5]; v[i + 3] = a * c - b * s; v[i + 5] = a * s + b * c; }
    for (let i = 0; i < v.length; i++) mesh.v.push(v[i]);
    return mesh;
  }
  return { list, paints, PAINT, RIMS, rims, buf, props, init, bake, SC };
})();
