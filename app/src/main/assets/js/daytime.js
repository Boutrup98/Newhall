// The clock and the light. One game hour lasts one real minute.
'use strict';
const DAY = (() => {
  // hour, sun colour, sky, horizon, ground bounce, fog, street lamps, signs, windows, fog distance, wet road, exposure, bloom, saturation
  const N = [[.12, .17, .32], [.04, .055, .12], [.13, .085, .165], [.06, .04, .07], [.058, .04, .095], [1.3, .62, .26], 1.5, 1, 210, 1, 1.4, .62, 1.1];
  const K = [
    [0, ...N], [4.4, ...N],
    [5.5, [0, 0, 0], [.10, .13, .26], [.42, .27, .30], [.10, .08, .10], [.20, .15, .22], [.9, .42, .18], 1.05, .6, 230, .8, 1.2, .5, 1.06],
    [6.6, [2.5, 1.25, .62], [.26, .36, .62], [.95, .66, .50], [.20, .17, .17], [.62, .47, .44], [.2, .1, .05], .45, .22, 260, .45, .74, .34, 1.06],
    [8.5, [3.4, 2.7, 2.0], [.36, .56, .98], [.90, .96, 1.02], [.28, .26, .24], [.72, .82, .92], [.05, .03, .02], .12, .07, 340, .1, .54, .18, 1.08],
    [12, [3.9, 3.5, 3.0], [.38, .60, 1.08], [.88, 1.0, 1.15], [.32, .30, .27], [.74, .90, 1.08], [.03, .02, .01], .08, .05, 400, 0, .5, .14, 1.1],
    [16, [3.9, 3.2, 2.4], [.36, .56, 1.0], [.92, .97, 1.05], [.31, .28, .25], [.76, .85, .95], [.04, .02, .01], .1, .06, 370, 0, .52, .16, 1.1],
    [18.6, [4.6, 2.35, 1.05], [.30, .36, .66], [1.25, .70, .46], [.25, .18, .16], [.86, .50, .38], [.35, .17, .08], .55, .32, 260, 0, .62, .32, 1.1],
    [19.8, [2.1, .72, .30], [.16, .18, .40], [.85, .36, .34], [.15, .10, .13], [.42, .22, .28], [.85, .4, .17], 1.05, .7, 220, .3, .92, .48, 1.1],
    [20.5, [0, 0, 0], [.08, .09, .22], [.36, .17, .25], [.09, .06, .10], [.16, .09, .17], [1.15, .55, .23], 1.35, .9, 210, .65, 1.22, .58, 1.1],
    [21.6, ...N], [24, ...N]];
  const lerp = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t, NAMES = ['sunC', 'skyC', 'horC', 'gndC', 'fogC', 'lampC', 'emis', 'winLit', 'fogD', 'wet', 'expo', 'bloom', 'sat'];
  const isDay = h => h > 5.5 && h < 20.5;
  function style(h) {
    let i = 0; while (i < K.length - 2 && h >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; let t = (h - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t); const S = {}; NAMES.forEach((n, k) => S[n] = lerp(a[k + 1], b[k + 1], t));
    if (isDay(h)) { const q = (h - 5.5) / 15, e = Math.sin(q * Math.PI) * 1.08, az = q * Math.PI; S.sun = [Math.cos(az) * Math.cos(e), Math.sin(e), (.35 + Math.sin(az) * .65) * Math.cos(e)]; } else S.sun = [-.45, .8, .3];
    S.shadow = isDay(h) && S.sunC[0] > .25; if (S.wet < .04) S.wet = 0; return S;
  }
  return {
    style, isDay, RATE: 1 / 60,
    text(h) { const m = Math.floor(h * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); },
    // how many of the 16 traffic cars are out
    traffic(h) { return Math.round(h < 5 ? 6 : h < 7 ? 10 : h < 20 ? 16 : h < 23 ? 12 : 8); }
  };
})();
