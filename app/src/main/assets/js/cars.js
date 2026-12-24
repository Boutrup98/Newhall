// Car catalogue, low-poly bodies and small prop meshes.
'use strict';
const CARS = (() => {
  // price 0 = not for sale. top m/s, acc m/s2
  const list = {
    pomelo: { name: 'Pomelo 1.3', body: 'hatch', top: 33, acc: 9, grip: 6.4, turn: 2.35, price: 400, note: 'Rusty, loyal, slightly on fire.' },
    kestrel: { name: 'Kestrel 90', body: 'coupe', top: 38, acc: 12, grip: 7, turn: 2.4, price: 3200, note: 'Light and willing. A proper first car.' },
    dorado: { name: 'Dorado V8', body: 'muscle', top: 42, acc: 14, grip: 5.2, turn: 2.15, price: 5200, note: 'Loves straights. Tolerates corners.' },
    sable: { name: 'Sable GT', body: 'coupe', top: 44, acc: 15, grip: 7.6, turn: 2.45, price: 8500, note: "The same model you left on its roof." },
    vanta: { name: 'Vanta R', body: 'super', top: 50, acc: 19, grip: 8.4, turn: 2.5, price: 18000, note: "Straight off a truck meant for Pete's." },
    mulebox: { name: 'Mulebox', body: 'van', top: 31, acc: 8, grip: 6, turn: 2.1, price: 0 },
    corvid: { name: 'Corvid', body: 'sedan', top: 36, acc: 10, grip: 6.6, turn: 2.25, price: 0 },
    hauler: { name: 'Hauler', body: 'pickup', top: 34, acc: 10, grip: 5.8, turn: 2.2, price: 0 },
  };
  const paints = [0xff4f5e, 0xffc531, 0x19b5a5, 0x4f7df0, 0xfff6df, 0x8a4fd8, 0xff8a3d, 0x4a4458];
  const G = 0x22304a, K = 0x1c1428;
  function shape(m, b, C, M) {
    // C body colour, M material (3 = tinted by uniform)
    const w = b === 'super' ? 2.3 : b === 'van' ? 2.2 : 2.1, L = { hatch: 4, coupe: 4.6, muscle: 5, super: 4.8, van: 5, sedan: 4.8, pickup: 5.2 }[b], l = L / 2, h = w / 2, B = (cx, y, cz, sx, sy, sz, c, mt = 0) => m.box(cx, y, cz, sx, sy, sz, c, mt);
    const wr = b === 'pickup' ? .85 : .74, wx = l - .95; for (const x of [-wx, wx]) for (const z of [-h + .1, h - .1]) { B(x, 0, z, wr, wr, .42, K); B(x, wr * .3, z + Math.sign(z) * .22, wr * .45, wr * .45, .06, 0xcfc6dd); }
    m.quad([-l, .3, -h], [l, .3, -h], [l, .3, h], [-l, .3, h], 0x4a4458, 0); B(0, .22, 0, L - 1.4, .1, .3, 0x9a90b0); B(-l + 1, .2, .5, 1.2, .12, .3, 0x9a90b0);
    const belt = { hatch: .95, coupe: .84, muscle: .95, super: .72, van: 1.05, sedan: .92, pickup: 1.1 }[b];
    m.fr(-l, l, -h, h, .3, -l + .08, l - (b === 'super' ? .55 : .15), -h + .06, h - .06, belt, C, M);
    const cab = { hatch: [-1.85, .85, -1.6, .15, 1.62], coupe: [-1.75, .85, -1.05, .05, 1.36], muscle: [-1.85, .6, -1.2, -.1, 1.45], super: [-1.5, 1.05, -.75, .2, 1.16], van: [-2.4, 1.75, -2.35, 1.1, 2.25], sedan: [-1.75, 1.05, -1.15, .35, 1.5], pickup: [-.5, 1.35, -.35, .75, 1.95] }[b];
    const [c0, c1, t0, t1, ch] = cab;
    m.fr(c0, c1, -h + .12, h - .12, belt, t0, t1, -h + .32, h - .32, ch, b === 'van' ? C : G, b === 'van' ? M : 0, C, M);
    if (b === 'van') { m.fr(1.2, 1.78, -h + .2, h - .2, belt + .15, 1.0, 1.32, -h + .36, h - .36, ch - .2, G); }
    else { B((t0 + t1) / 2, ch - .02, 0, t1 - t0 + .06, .1, w - .6, C, M); }
    if (b === 'pickup') { B(-1.6, belt, 0, 1.8, .06, w - .5, K); B(-1.6, belt, -h + .18, 2, .3, .16, C, M); B(-1.6, belt, h - .18, 2, .3, .16, C, M); B(-l + .15, belt, 0, .16, .3, w - .2, C, M); }
    if (b === 'muscle' || b === 'coupe') for (const z of [-.28, .28]) { B(l - 1.15, belt, z, 1.9, .03, .28, 0xfff6df); B((t0 + t1) / 2, ch + .08, z, t1 - t0, .03, .28, 0xfff6df); }
    if (b === 'muscle') B(l - 1.3, belt, 0, .8, .22, .7, K);
    if (b === 'super') { B(-l + .35, belt + .28, 0, .5, .08, w - .1, K); B(-l + .4, belt, -h + .4, .3, .3, .12, K); B(-l + .4, belt, h - .4, .3, .3, .12, K); B(-l + 1.1, belt, 0, .9, .1, 1, K); }
    if (b === 'coupe') B(-l + .25, belt, 0, .35, .18, w - .3, C, M);
    if (b === 'hatch') { B(l - .7, belt, .3, .6, .03, .5, 0x9a5a3a); B(-.6, 1.7, 0, .9, .16, 1.2, 0x6b4038); }
    for (const s of [-1, 1]) { B(l - .06, .52, s * (h - .4), .16, .24, .5, 0xfff3c0, 2); B(-l + .04, .56, s * (h - .42), .14, .22, .55, 0xff2f45, 2); }
    B(l, .3, 0, .14, .16, w - .3, K); B(-l, .3, 0, .14, .16, w - .3, K);
  }
  const bodies = ['hatch', 'coupe', 'muscle', 'super', 'van', 'sedan', 'pickup'], buf = {}, SC = 1.14;
  const props = {};
  function init() {
    for (const b of bodies) { const m = new GFX.Mesh(); shape(m, b, 0xffffff, 3); buf[b] = m.build(); }
    const mk = f => { const m = new GFX.Mesh(); f(m); return m.build(); };
    props.lamp = mk(m => { m.box(0, 0, 0, .3, 5.4, .3, 0x3a2a50); m.box(1, 5.2, 0, 2.2, .2, .25, 0x3a2a50); m.box(1.8, 4.95, 0, .9, .28, .5, 0xffe0a0, 2); });
    props.bin = mk(m => { m.fr(-.45, .45, -.45, .45, 0, -.55, .55, -.55, .55, 1.2, 0x2f8f6f); m.box(0, 1.2, 0, 1.2, .15, 1.2, 0x22604f); });
    props.crate = mk(m => m.box(0, 0, 0, 1.1, 1, 1.1, 0xc98a4f));
    props.hydrant = mk(m => { m.box(0, 0, 0, .5, .9, .5, 0xff4f5e); m.box(0, .5, 0, .9, .25, .3, 0xff4f5e); m.box(0, .9, 0, .3, .2, .3, 0xffc531); });
    props.barrier = mk(m => { for (let i = -3; i <= 3; i++) m.box(0, .5, i * 2.2, .4, .7, 2.2, i & 1 ? 0xfff6df : 0xff4f5e); for (const z of [-6.6, -2.2, 2.2, 6.6]) { m.box(0, 0, z, .9, .5, .3, 0x3a2a50); m.box(0, 1.2, z, .3, .35, .3, 0xffc531, 2); } });
    props.arrow = mk(m => { m.fr(-1.1, 1.1, -1.1, 1.1, 1.8, -1.1, 1.1, -1.1, 1.1, 1.81, 0xffc531, 2); m.fr(-.05, .05, -.05, .05, 0, -1.1, 1.1, -1.1, 1.1, 1.8, 0xffc531, 2); });
    props.pillar = mk(m => m.box(0, 0, 0, .7, 7, .7, 0x35e0d0, 2));
    props.beam = mk(m => m.box(0, 7, 0, .5, 1, 16, 0xffc531, 2));
    const cone = new GFX.Mesh(); cone.glow(7, .24, 0, 6.5, 2.8, [1, .85, .5], .55); cone.glow(-3.2, .24, 0, 2, 1.6, [1, .1, .2], .5); props.cone = cone.build();
    const disc = new GFX.Mesh(); disc.glow(0, .25, 0, 1, 1, [1, .75, .2], .9); props.disc = disc.build();
    for (const [n, a, b, c] of [['p0', 0xff4f5e, 0x3a2a50, 0xe0a07a], ['p1', 0x19b5a5, 0x4a3a30, 0x8a5a40], ['p2', 0xffc531, 0x2a3a6a, 0xf0c09a], ['p3', 0xfff6df, 0x6a2a50, 0x6a4030], ['p4', 0x8a4fd8, 0x22202a, 0xd09a70]]) props[n] = mk(m => { m.box(0, 0, -.18, .32, .8, .28, b); m.box(0, 0, .18, .32, .8, .28, b); m.box(0, .8, 0, .45, .75, .75, a); m.box(0, .75, -.48, .28, .7, .2, a); m.box(0, .75, .48, .28, .7, .2, a); m.box(0, 1.58, 0, .5, .5, .5, c); m.box(-.06, 2, 0, .58, .22, .58, [0x2a1a1a, 0x5a3020, 0xd0a040, 0x1a1a22][a % 4]); });
  }
  // transform a body into world space for static parked cars
  function bake(mesh, p) {
    const m = new GFX.Mesh(); shape(m, ['sedan', 'hatch', 'van', 'coupe', 'pickup'][p.k], paints[p.c], 0); const c = Math.cos(p.h), s = Math.sin(p.h), v = m.v;
    for (let i = 0; i < v.length; i += 14) { const x = v[i] * SC, z = v[i + 2] * SC; v[i] = p.x + x * c - z * s; v[i + 1] *= SC; v[i + 2] = p.z + x * s + z * c; const a = v[i + 3], b = v[i + 5]; v[i + 3] = a * c - b * s; v[i + 5] = a * s + b * c; }
    for (let i = 0; i < v.length; i++) mesh.v.push(v[i]);
  }
  return { list, paints, buf, props, init, bake, SC };
})();
