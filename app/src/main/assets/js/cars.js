// Car catalogue, low-poly bodies and small prop meshes.
'use strict';
const CARS = (() => {
  // Everything about how a car drives and what it costs. top m/s (shown through kmh()), acc m/s2, grip and turn for the corners
  const N = { // price, top, acc, grip, turn
    pico: [1800, 45, 4.5, 6.6, 2.4], kite: [3200, 46.2, 4.8, 6.4, 2.5], sora: [4800, 47.4, 5.1, 7.2, 2.5], dt: [6500, 48, 5.2, 7.2, 2.35], gekko: [7500, 48.6, 5.4, 7.3, 2.45], strom: [8500, 49.2, 5.5, 7.4, 2.4], hayate: [9800, 49.5, 5.7, 7.3, 2.45], tengu: [12000, 49.8, 6.4, 8.2, 2.5], oni: [13500, 50.4, 6.4, 8, 2.45], tsubame: [14500, 50.7, 6.5, 8.2, 2.55], ronin: [15500, 51, 6.7, 7.6, 2.4],
    berg: [11000, 47.4, 5.1, 6.4, 2.2], tarn: [14000, 48.6, 5.3, 6.8, 2.25], block: [19000, 45, 4.5, 5.9, 2.1], warden: [16000, 45.6, 4.7, 6.1, 2.15], summit: [21000, 50.4, 6, 6.8, 2.25], highland: [24000, 48.6, 5.2, 6.4, 2.15], orso: [32000, 54, 6.9, 7.2, 2.25],
    grand: [18000, 53.4, 6.2, 7.4, 2.35], regent: [22000, 52.2, 5.8, 6.9, 2.2], monarch: [34000, 52.8, 5.7, 6.8, 2.15], kurve: [45000, 58.8, 7.9, 8.6, 2.5], lince: [62000, 60, 8.3, 8.6, 2.5], saetta: [85000, 60.6, 8.9, 8.9, 2.5], falke: [120000, 61.8, 9.8, 9.1, 2.55], celeste: [180000, 63, 10.6, 9, 2.45],
  }, list = {}, BEST = { top: 63, acc: 10.6, grip: 9.1 };
  for (const m of MODELS.list) { const [price, top, acc, grip, turn] = N[m.k]; list[m.k] = { name: m.make + ' ' + m.name, body: m.k, kind: m.kind, paint: m.paint, price, top, acc, grip, turn }; }
  const forSale = kind => Object.keys(list).filter(k => list[k].kind === kind).sort((a, b) => list[a].price - list[b].price);
  const paints = [0xc4121f, 0xe0a010, 0x0f7d78, 0x1f48b8, 0xdcdcd8, 0x5a2a9c, 0xd8561a, 0x24252b];
  const G = 0x101418, K = 0x0d0d0f;
  const norm3 = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  // Rims for your own cars. Drawn once facing you with radius 1, then set into the four wheels of a body.
  const hub = {}, rimCache = {}, RIMS = [{ name: 'Star', price: 300, col: 0x868b92 }, { name: 'Mesh', price: 600, col: 0x868b92 }, { name: 'Turbine', price: 900, col: 0x7a4f22 }, { name: 'Dish', price: 900, col: 0x868b92 }, { name: 'Twin', price: 1200, col: 0x2b2d31 }, { name: 'Rally', price: 500, col: 0xd6d5cf }, { name: 'Aero', price: 1000, col: 0x9a9fa6 }, { name: 'Blade', price: 1400, col: 0x1d1e22, lip: 0xc01414 }, { name: 'Lattice', price: 1800, col: 0x96661a, lip: 0xa4a9b0 }];
  const PAINT = [['Red', '#e2152a'], ['Yellow', '#f0c414'], ['Turquoise', '#17b3a6'], ['Blue', '#2f66e6'], ['White', '#ecece8'], ['Purple', '#7c33d6'], ['Orange', '#f0722a'], ['Black', '#3a3d45']]; // names, and how the paints look in the light
  function rim(m, t, X, Y, Z, R, s, lite) {
    const TAU = 6.2832, c = RIMS[t].col, D = 0x141518, vx = (p, n, col, mt) => m.vx([X + p[0] * R, Y + p[1] * R, Z + p[2] * R * s], norm3([n[0], n[1], n[2] * s]), col, mt), tri = (a, b, d, na, nb, nd, col = c, mt = 20) => { const q = [[a, na], [b, nb || na], [d, nd || na]], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if ((f[0] * na[0] + f[1] * na[1] + f[2] * na[2] < 0) !== (s < 0)) q.reverse(); for (const [p, n] of q) vx(p, n, col, mt); };
    const at = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
    // a turned ring from radius r0 to r1; tilt leans its surface outwards
    const ring = (r0, r1, z0, z1, col = c, n = 40, mt = 20) => { if (lite) n = 12; const k = (z0 - z1) / Math.max(.02, r1 - r0), N = a => [Math.cos(a) * k, Math.sin(a) * k, 1]; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; tri(at(a, r0, z0), at(a, r1, z1), at(b, r1, z1), N(a), N(a), N(b), col, mt); if (r0) tri(at(a, r0, z0), at(b, r1, z1), at(b, r0, z0), N(a), N(b), N(b), col, mt); } };
    // a spoke: a ridge down the middle, two sloping faces and two walls into the wheel
    const spoke = (a, w0, w1, r0, r1, z0 = .1, z1 = .1, tw = 0) => { const p = (r, w, z) => { const x = a + tw * (r - r0), u = Math.cos(x), v = Math.sin(x); return [u * r - v * w, v * r + u * w, z]; }, sd = k => [-Math.sin(a) * k, Math.cos(a) * k], n = tw ? 4 : 1; for (let i = 0; i < n; i++) { const e = i / n, f = (i + 1) / n, r2 = r0 + (r1 - r0) * e, r3 = r0 + (r1 - r0) * f, wa = w0 + (w1 - w0) * e, wb = w0 + (w1 - w0) * f, za = z0 + (z1 - z0) * e, zb = z0 + (z1 - z0) * f; for (const k of [1, -1]) { const A = p(r2, 0, za + .035), B = p(r3, 0, zb + .035), E = p(r2, wa * k, za), F = p(r3, wb * k, zb), S = sd(k), N = [S[0] * .4, S[1] * .4, 1], W = [S[0], S[1], .1]; tri(A, B, F, N); tri(A, F, E, N); const G2 = p(r2, wa * k, za - .16), H = p(r3, wb * k, zb - .16); tri(E, F, H, W); tri(E, H, G2, W); } } };
    const L = RIMS[t].lip || c; ring(.955, 1.0, .125, .10, L); ring(.9, .955, .06, .125, L);
    if (t === 0) for (let i = 0; i < 5; i++) spoke(i / 5 * TAU + .3, .13, .17, .05, .93);
    if (t === 1) for (let i = 0; i < 10; i++) for (const w of [.5, -.5]) spoke(i / 10 * TAU, .035, .035, .1, .93, .08, .09, w);
    if (t === 2) for (let i = 0; i < 14; i++) spoke(i / 14 * TAU, .05, .085, .16, .93, .1, .05, .55);
    if (t === 3) { ring(.62, .92, .02, .09); for (let i = 0; i < 6; i++) spoke(i / 6 * TAU, .09, .13, .05, .64, .04, .03); }
    if (t === 4) for (let i = 0; i < 5; i++) for (const w of [-.11, .11]) spoke(i / 5 * TAU + .3 + w, .05, .06, .1, .93);
    if (t === 5) { for (let i = 0; i < 6; i++) spoke(i / 6 * TAU + .26, .15, .11, .05, .93, .12, .06); ring(.78, .92, .04, .06); } // six wide spokes
    if (t === 6) { ring(.17, .56, .12, .1); ring(.56, .7, .1, .085); ring(.84, .92, .07, .06); for (let i = 0; i < 10; i++) spoke(i / 10 * TAU, .1, .125, .66, .88, .075, .06); ring(.555, .572, .112, .1, D, 40, 21); } // almost closed, with ten slots
    if (t === 7) for (let i = 0; i < 7; i++) spoke(i / 7 * TAU, .06, .15, .12, .93, .12, .05, .75); // seven blades that lean
    if (t === 8) { ring(.8, .92, .02, .09, L); for (let i = 0; i < 16; i++) for (const w of [1.05, -1.05]) spoke(i / 16 * TAU, .022, .024, .16, .83, .1, .045, w); } // thin crossed spokes in a polished dish
    ring(0, .17, .15, .13, c, 24); ring(.17, .2, .13, .02, c, 24); ring(0, .075, .16, .155, D, 16, 21); if (!lite) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, x = Math.cos(a) * .125, y = Math.sin(a) * .125; for (let j = 0; j < 6; j++) { const q = b => [x + Math.cos(b) * .02, y + Math.sin(b) * .02, .155]; tri([x, y, .16], q(j * 1.0472), q((j + 1) * 1.0472), [0, 0, 1], 0, 0, D, 21); } }
  }
  // Three versions of each car: '-lo' for traffic, a finer one for the car you drive, and the best one with glass and an interior for the garage
  const size = {}, best = {}, mid = {}, busy = {}, keep = 5, fine = (k, b) => Object.defineProperty(buf, k, { value: b, configurable: true });
  const fetch = (k, hi) => { const id = k + (hi ? '+' : ''); if (busy[id] || (hi ? best[k] : ready(k))) return; busy[id] = 1; MODELS.later(k, hi, q => { delete busy[id]; if (!hi) { if (!ready(k)) { fine(k, new GFX.Buf(q.mesh)); mid[k] = new GFX.Buf(q.wing); } return; } Object.keys(best).slice(0, 1 - keep).forEach(o => { best[o].body.free(); best[o].glass.free(); best[o].wing.free(); delete best[o]; }); best[k] = { body: new GFX.Buf(q.mesh), glass: new GFX.Buf(q.glass), wing: new GFX.Buf(q.wing) }; }); };
  const ready = k => !!Object.getOwnPropertyDescriptor(buf, k).value, show = k => { if (!best[k]) fetch(k, true); return best[k]; };
  const cached = (k, f) => { if (!rimCache[k]) { const m = new GFX.Mesh(); f(m); rimCache[k] = m.build(); } return rimCache[k]; };
  const rims = (b, t = 0) => cached(b + t, m => { for (const [x, y, z, s] of hub[b]) rim(m, t, x, y, z, y * .74, s); });

  // What is on the boot lid: 0 is what the car came with, 1 nothing
  // A rival in a race: one light mesh with its rims, spoiler and body kit in it. Only the cars of the race you are in are kept
  let dressed = {}; const dress = (k, o) => dressed[o.id = [k, o.rim, o.spoiler, o.kit].join()] || (dressed[o.id] = (() => { const q = MODELS.build(k, 1, 0, 1), m = new GFX.Mesh(), add = v => { for (let i = 0; i < v.length; i++) m.v.push(v[i]); }; add(q.mesh.v); if (o.spoiler !== 1) add(o.spoiler ? MODELS.spoiler(k, o.spoiler, 0, 1).v : q.wing.v); if (o.kit) add(MODELS.kit(k, o.kit).v); for (const [x, y, z, s] of q.hubs) rim(m, o.rim, x, y, z, y * .74, s, 1); return m.build(); })());
  const undress = () => { for (const i in dressed) if (dressed[i].free) dressed[i].free(); dressed = {}; };
  const SPOILERS = [{ name: 'Standard', price: 200 }, { name: 'None', price: 200 }, { name: 'Lip', price: 400 }, { name: 'Ducktail', price: 700 }, { name: 'Street wing', price: 900 }, { name: 'GT wing', price: 1500 }];
  const spoiler = (k, t = 0, hi) => t === 1 ? null : t ? cached(k + 's' + t + (hi ? '+' : ''), m => m.v = MODELS.spoiler(k, t, hi).v) : hi && best[k] ? best[k].wing : mid[k] || null;
  const KITS = [{ name: 'None', price: 0 }, { name: 'Street', price: 1200 }, { name: 'Sport', price: 2200 }, { name: 'Wide body', price: 3800 }, { name: 'Bolt-on', price: 3000 }], kit = (k, t, hi) => t ? cached(k + 'k' + t + (hi ? '+' : ''), m => m.v = MODELS.kit(k, t, hi).v) : null;
  // The spoilers for a car from none to the highest; the one it came with (0) goes in where its height belongs
  const byHeight = k => { const top = t => { const v = MODELS.spoiler(k, t).v; let y = 0; for (let i = 1; i < v.length; i += 14) y = Math.max(y, v[i]); return y; }, o = [2, 3, 4, 5], n = o.filter(t => top(t) < size[k].rise).length; o.splice(n, 0, 0); return [1, ...o]; };
  // Patterns on the paint, drawn by the renderer from where a point is on the car. A pattern in the colour of the car itself would not show, so it turns black or white
  // Neon under the car: a light on the ground all the way round. k: how strong. It goes on with the street lights and is off by day
  const NEON = [['None'], ['White', '#e8eeff'], ['Red', '#ff2a2a'], ['Orange', '#ff7a1c'], ['Green', '#35f05a'], ['Blue', '#2a7bff'], ['Purple', '#9a3cff'], ['Pink', '#ff3fae']].map(([name, hex], i) => ({ name, hex, price: i ? 600 : 0 }));
  const neon = (i, k) => cached('neon' + i + '/' + k, m => { const c = [1, 3, 5].map(q => (parseInt(NEON[i].hex.substr(q, 2), 16) / 255) ** 1.5), g = (x, z, rx, rz, a) => m.glow(x, 0, z, rx, rz, c, a * k); if (k < 1) { g(0, 0, 2.3, 3.9, 1.5); g(0, 0, 1.7, 2.7, 1.2); return; } /* on the road: one soft light that fades out */ g(0, 0, 1.75, 2.6, .8); for (const s of [-1, 1]) { g(0, s * 1.12, 1.3, .95, 1.5); g(s * 1.02, 0, .5, 1.5, 1.1); } });
  const neonAt = (k, i, x, y, z, h, k2 = .1) => ({ buf: neon(i, k2), m: GFX.model(x, y, z, h, 0, 0, size[k].L / 2 * SC, 1, size[k].wz * SC) });
  const coneAt = (k, x, z, h) => ({ buf: props.cone, m: GFX.model(x, 0, z, h, 0, 0, size[k].L / 2 * SC, 1, size[k].W / 2 * SC) }); // headlights and tail lights
  const LIVERIES = [{ name: 'None', price: 0 }, { name: 'Twin stripes', price: 400 }, { name: 'Offset stripe', price: 400 }, { name: 'Side stripes', price: 500 }, { name: 'Two-tone', price: 700 }, { name: 'Slash', price: 700 }, { name: 'Checkers', price: 800 }];
  const contrast = p => p === 4 || p === 1 ? 7 : 4, second = (paint, col) => col == null || col === paint ? contrast(paint) : col;
  const livery = (k, t, paint, col) => { if (!t) return null; const s = MODELS.SPEC[k]; return { a: [t, s.L / 2, s.W / 2, s.sh], c: GFX.hex(paints[second(paint, col)]) }; };
  const buf = {}, SC = 1.08;
  const props = {};
  function init() {
    for (const { k } of MODELS.list) { const q = MODELS.build(k, 1); hub[k] = q.hubs; size[k] = q.half; buf[k + '-lo'] = q.mesh.build(); Object.defineProperty(buf, k, { configurable: true, get() { const q = MODELS.build(k), b = q.mesh.build(); mid[k] = q.wing.build(); fine(k, b); return b; } }); }
    const mk = f => { const m = new GFX.Mesh(); f(m); return m.build(); };
    props.lamp = mk(m => { m.box(0, 0, 0, .16, 6.2, .16, 0x26262a); m.box(1, 6.1, 0, 2.2, .1, .1, 0x26262a); m.box(1.9, 6.02, 0, .7, .09, .26, 0xffd9a0, 2); });
    props.tcone = mk(m => { const k = 1.5, h = .85 * k, r = t => (.2 - .155 * t) * k, N = 12; m.box(0, .02, 0, .5 * k, .06 * k, .5 * k, 0x15161a); for (const [a, b, c] of [[.05, .38, 0xff6000], [.38, .58, 0xffffff], [.58, .76, 0xff6000], [.76, .86, 0xffffff], [.86, 1, 0xff6000]]) m.grid(Array.from({ length: N + 1 }, (_, i) => { const t = -i / N * 6.2832, P = v => [Math.cos(t) * r(v), .06 + v * h, Math.sin(t) * r(v)]; return [P(a), P(b)]; }), () => [c, 0]); }); // a traffic cone
    props.tboard = mk(m => { const n = 10, len = 3.4, q = len / n; for (const u of [-1.25, 1.25]) { m.box(0, 0, u, .9, .1, .14, 0x15161a); m.box(0, .05, u, .11, 1.3, .11, 0x7b7f86); m.box(0, 1.35, u, .26, .3, .26, 0xffa010, 2); } for (const y of [.42, .92]) for (let i = 0; i < n; i++) m.box(0, y, -len / 2 + (i + .5) * q, .1, .36, q, (i + (y > .6)) % 2 ? 0xffffff : 0xc0140f, 0); }); // the barricade at a roadwork
    // a traffic light: a pole with an arm over the road and two lamps that face the cars at the line. light, then the size of the road (0 narrow, 1 street, 2 ring road), then 0 red, 1 yellow, 2 green or 3 off
    for (const on of [0, 1, 2, 3]) { [[-4.2], [-3.7, -7], [-4.9, -10.5]].forEach((Z, k) => props['light' + k + on] = mk(m => { const l = .5 - Z[Z.length - 1]; m.box(0, 0, 0, .55, .4, .55, 0x8d8f94); m.box(0, .4, 0, .22, 6, .22, 0x33363c); m.box(0, 6.25, .1 - l / 2, .15, .16, l, 0x33363c); for (const z of Z) { m.box(-.22, 5.2, z, .34, 1.75, .62, 0x121316); for (let q = 0; q < 3; q++) { const y = 6.62 - q * .54, r = .24, x = -.41, c = q === on ? [0xff2418, 0xffb010, 0x20f060][q] : [0x3a0a08, 0x3a2606, 0x06301a][q]; for (let i = 0; i < 12; i++) { const P = a => [x, y + Math.cos(a * Math.PI / 6) * r, z + Math.sin(a * Math.PI / 6) * r]; for (const p of [[x, y, z], P(i), P(i + 1)]) m.vx(p, [-1, 0, 0], c, q === on ? 23 : 0); } } } })); if (on < 3) props['shine' + on] = mk(m => m.glow(0, .26, 0, 2.2, 3, [[1, .08, .05], [1, .6, .05], [.08, 1, .35]][on], .5)); }
    for (const n of ITEMS.names) Object.defineProperty(props, n, { configurable: true, get() { const b = ITEMS.make(n); Object.defineProperty(props, n, { value: b }); return b; } }); // built when you first see one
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
    // the blue light of nitrous: two flames out of the back and a glow on the road
    props.sweep = mk(m => { for (const [w, k] of [[26, .34], [13, .3]]) m.beam(1, 84, 0, w, 0, k); }); props.sweepG = mk(m => m.beam(6, 92, 0, 34, 0, .3)); // the light of the lighthouse
    props.flame = mk(m => { for (const z of [-.5, .5]) { m.glow(-2.75, .4, z, 1.15, .3, [.25, .75, 1], 1.6); m.glow(-2.5, .42, z, .6, .2, [.85, .97, 1], 1.8); } m.glow(-3, .2, 0, 2.6, 1.9, [.1, .5, 1], .75); });
    props.fire = mk(m => { const F = (z, L, r, y, col) => { const n = 10, R2 = [[-2.15, r * .55], [-2.15 - L * .3, r], [-2.15 - L * .65, r * .6], [-2.15 - L, .01]], G2 = []; for (let k = 0; k <= n; k++) { const a = k / n * 6.2832; G2.push(R2.map(([x, q]) => [x, y + Math.sin(a) * q, z + Math.cos(a) * q])); } m.grid(G2, () => [col, 2]); }; for (const z of [-.5, .5]) { F(z, 2.1, .2, .42, 0x1f9dff); F(z, 1.1, .13, .56, 0xd8f4ff); } });
    // two nitrous bottles beside the car
    props.nos = mk(m => { const T = (x, y0, y1, r0, r1, col, mt = 4, n = 20) => { const G2 = []; for (let k = 0; k <= n; k++) { const a = -k / n * 6.2832; G2.push([[x + Math.cos(a) * r0, y0, Math.sin(a) * r0], [x + Math.cos(a) * r1, y1, Math.sin(a) * r1]]); } m.grid(G2, () => [col, mt]); }; for (const x of [-.32, .32]) { T(x, 0, 1.0, .24, .24, 0x1f6fd0); T(x, .38, .72, .245, .245, 0xf1f2f4); T(x, 1.0, 1.1, .24, .19, 0x1f6fd0); T(x, 1.1, 1.17, .19, .07, 0x1f6fd0); T(x, 1.17, 1.32, .07, .07, 0xb9bec6); T(x, 1.32, 1.321, .07, .001, 0xb9bec6); m.box(x, 1.2, .1, .07, .07, .16, 0xb9bec6); m.box(x, 1.32, 0, .2, .04, .06, 0x23262b); } });
    props.tools = mk(m => { m.box(0, 0, 0, 1.15, .42, .55, 0x8a0f0a); m.box(0, .42, 0, 1.2, .06, .6, 0x5c0a07); m.box(0, .48, 0, .6, .12, .05, 0x2a2c30); m.box(0, .58, 0, .62, .05, .08, 0x2a2c30); for (const x of [-.35, .35]) m.box(x, .26, .29, .16, .12, .04, 0x8a9096); m.box(-.2, 0, .55, .9, .05, .1, 0x7d8389); m.box(.3, 0, .55, .2, .06, .22, 0x7d8389); m.box(-.68, 0, .55, .18, .06, .2, 0x7d8389); });
    CARS.at = k => { const z = size[k]; return { wx: z.wx * SC, wz: z.wz * SC, hood: z.hood * SC, half: z.L / 2 * SC, high: z.high }; }; // where wheels and bonnet are
    props.pillar = mk(m => { m.box(0, 0, 0, .56, 6.6, .56, 0xf4f3ee, 0); m.box(0, 0, 0, .95, .22, .95, 0x55585e, 0); }); // the finish: two white posts, an orange bar on top (beam) and a line on the road
    props.line = mk(m => m.flat(-.3, .3, -1, 1, .07, 0xf4f3ee, 0));
    // what carries the accent colour: the marker arrow, the turntable and the race gates
    CARS.accent = (hex, HOT) => {
      props.disc = mk(m => m.glow(0, .25, 0, 1, 1, [16, 8, 0].map(s => (hex >> s & 255) / 255), .9));
      props.arrow = mk(m => { m.fr(-1.1, 1.1, -1.1, 1.1, 1.8, -1.1, 1.1, -1.1, 1.1, 1.81, hex, 2); m.fr(-.05, .05, -.05, .05, 0, -1.1, 1.1, -1.1, 1.1, 1.8, hex, 2); });
      props.table = mk(m => { ring(m, 0, 3.7, 0, 6.2832, 0, 0x2c2e33); rim2(m, 3.7, -.22, 0, 0x1a1b1f); rim2(m, 3.71, -.09, -.05, HOT, 2); ring(m, 3.33, 3.39, 0, 6.2832, .012, 0x54575e); for (const o of [0, 3.1416]) for (const [a, b] of [[0, 1.25], [1.35, 1.5], [1.6, 1.66]]) ring(m, 3.29, 3.42, a + o, b + o, .02, o ? HOT : 0xffffff, 2); for (let i = 0; i < 48; i++) ring(m, 3.55, 3.64, i * .1309, i * .1309 + .018, .012, 0x6a6d74); });
      const soft = [16, 8, 0].reduce((n, q) => n | Math.round((hex >> q & 255) * .58) << q, 0); props.beam = mk(m => m.box(0, 6.6, 0, .7, .9, 2, hex, 2)); props.beamN = mk(m => m.box(0, 6.6, 0, .7, .9, 2, soft, 2)); /* darker at night, when it shines */
    };
    CARS.accent(0xff6a2b, [1, .14, .02]);
    const cone = new GFX.Mesh(); for (const z of [-.66, .66]) cone.beam(.76, 3.9, z, 2, .24, 1); cone.glow(-1.35, .24, 0, .6, 1.2, [1, .05, .05], .22); props.cone = cone.build(); // measured in half cars, see coneAt
    const blob = new GFX.Mesh(); blob.quad([-2.75, .22, 1.35], [2.75, .22, 1.35], [2.75, .22, -1.35], [-2.75, .22, -1.35], 0, 14, [[-1, -1], [1, -1], [1, 1], [-1, 1]], [.85, 0]); props.blob = blob.build();
  }
  // transform a body into world space for static parked cars
  const parked = {};
  function bake(mesh, p) {
    const k = ['strom', 'pico', 'berg', 'kite', 'regent'][p.k], P0 = parked[k] || (parked[k] = MODELS.build(k, 2).mesh.v), v = P0.slice(), C0 = GFX.hex(paints[p.c]); for (let i = 0; i < v.length; i += 14) if (v[i + 9] === 3) { v[i + 6] = C0[0]; v[i + 7] = C0[1]; v[i + 8] = C0[2]; } const c = Math.cos(p.h), s = Math.sin(p.h);
    for (let i = 0; i < v.length; i += 14) { const x = v[i] * SC, z = v[i + 2] * SC; v[i] = p.x + x * c - z * s; v[i + 1] *= SC; v[i + 2] = p.z + x * s + z * c; const a = v[i + 3], b = v[i + 5]; v[i + 3] = a * c - b * s; v[i + 5] = a * s + b * c; }
    for (let i = 0; i < v.length; i++) mesh.v.push(v[i]);
    return mesh;
  }
  return { coneAt, dress, undress, KITS, kit, NEON, neonAt, SPOILERS, spoiler, byHeight, LIVERIES, livery, second, list, BEST, forSale, paints, PAINT, RIMS, rims, show, fetch, ready, rimMesh: rim, buf, props, init, bake, SC };
})();
