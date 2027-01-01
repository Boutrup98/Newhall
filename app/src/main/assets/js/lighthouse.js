'use strict';
// The lighthouse on the north-western tip, with the keeper's house beside it. At night its light sweeps around; game.js draws the beam, because it turns.
const LIGHTHOUSE = {
  x: 640, z: -58, y: 21.6, turn: .55,
  draw(T) {
    const { put, solid, claim, wipe } = T, { x, z } = LIGHTHOUSE, W = 0xf0eee6, RED = 0xb8382c, DK = 0x2c2f34, hx = x + 15, hz = z + 11, ha = .5;
    wipe((a, b) => Math.hypot(a - x, b - z) < 13 || Math.hypot(a - hx, b - hz) < 9); claim(x, z, 11, 11, 0, 0, true); claim(hx, hz, 8, 7, ha, 0, true);
    solid(x, z, 3.1, 3.1, 0, 22); solid(hx, hz, 4.5, 3, ha, 5);
    const ring = (m, r0, y0, r1, y1, col, mat = 0, N = 24) => { const s = (r0 - r1) / Math.max(.01, y1 - y0); for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, P = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r], n = t => { const l = Math.hypot(1, s); return [Math.cos(t) / l, s / l, Math.sin(t) / l]; }; for (const [t, r, y] of [[a, r0, y0], [a, r1, y1], [b, r1, y1], [a, r0, y0], [b, r1, y1], [b, r0, y0]]) m.vx(P(t, r, y), n(t), col, mat); } };
    const disc = (m, r, y, col, N = 24) => { for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832; for (const p of [[0, y, 0], [Math.cos(b) * r, y, Math.sin(b) * r], [Math.cos(a) * r, y, Math.sin(a) * r]]) m.vx(p, [0, 1, 0], col, 0); } };
    put(x, z, .4, L => { const m = L.c, R0 = 3, R1 = 1.95, H = 18, r = y => R0 + (R1 - R0) * y / H;
      disc(L.s, 9, .02, 0xa39c8c, 32); ring(m, 4.2, 0, 4, .7, 0x9a958a); disc(m, 4, .7, 0xb0aa9d); for (let i = 0; i < 6; i++) ring(m, r(i * 3), .7 + i * 2.9, r(i * 3 + 3), .7 + (i + 1) * 2.9, i % 2 ? RED : W);
      m.box(r(0) - .1, .7, 0, .5, 2.3, 1.3, DK); for (let i = 1; i < 6; i++) { const a = i * 1.9, q = r(i * 3) - .05; m.box(Math.cos(a) * q, 1.4 + i * 2.9, Math.sin(a) * q, .5, 1.1, .5, 0xffcf88, 2); }
      ring(m, R1, 17.6, 3, 18.4, W); ring(m, 3, 18.4, 3, 18.7, DK); disc(m, 3, 18.7, 0x6a6d72); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; m.box(Math.cos(a) * 2.85, 18.7, Math.sin(a) * 2.85, .09, 1.1, .09, DK); } ring(m, 2.9, 19.7, 2.9, 19.82, DK); ring(m, 2.82, 19.82, 2.82, 19.7, DK);
      ring(m, 1.5, 18.7, 1.5, 20.2, W); ring(m, 1.42, 20.2, 1.42, 22.6, 0xffe2a4, 2); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; m.box(Math.cos(a) * 1.46, 20.2, Math.sin(a) * 1.46, .12, 2.4, .12, DK); }
      ring(m, 1.85, 22.6, 1.3, 23.5, RED); ring(m, 1.3, 23.5, .1, 24.2, RED); m.box(0, 24.1, 0, .12, 1.3, .12, DK); L.g.glow(0, 21.6, 0, 7, 7, [1, .82, .5], .8); L.g.glow(0, .1, 0, 13, 13, [1, .78, .46], .4); });
    put(hx, hz, ha, L => { const m = L.c; L.s.flat(-6.5, 6.5, -5, 5.5, .01, 0xa39c8c); m.box(0, 0, 0, 9, 3, 6, W); m.fr(-5, 5, -3.6, 3.6, 3, -4.6, 4.6, -.06, .06, 5.4, RED); m.box(2.6, 4, -.8, .8, 2.2, .8, 0x8a5a4a); m.box(0, .05, 3.02, 1.1, 2.1, .12, 0x2f4f5a); for (const u of [-2.8, 2.8]) for (const v of [-3.02, 3.02]) { m.box(u, 1.1, v, 1.5, 1.2, .12, 0xffcf88, 25); m.box(u, .95, v * 1.01, 1.8, .14, .2, 0x6a6d72); } L.g.glow(0, .1, 5, 8, 4, [1, .72, .4], .5); });
  },
};
