// Sun and rain. Clouds arrive first, then rain; the streets get wet and dry slowly afterwards.
'use strict';
const WX = (() => {
  const st = { cloud: 0, rain: 0, wet: 0 }, go = (a, b, r) => a < b ? Math.min(b, a + r) : Math.max(b, a - r);
  const next = k => k === 'rain' ? { kind: 'sun', left: 24 + Math.random() * 24 } : { kind: 'rain', left: 2 + Math.random() * 2 };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), lum = c => c[0] * .3 + c[1] * .5 + c[2] * .2;
  return {
    st, fresh: () => ({ kind: 'sun', left: 15 + Math.random() * 15 }),
    set(S, kind, now) { S.wx = { kind, left: kind === 'rain' ? 3 : 8 }; if (now) { const r = kind === 'rain' ? 1 : 0; st.cloud = st.rain = st.wet = r; } },
    step(S, dt) { // left counts game hours
      if (!S.wx) S.wx = this.fresh(); S.wx.left -= dt * DAY.RATE; if (S.wx.left <= 0) S.wx = next(S.wx.kind); const r = S.wx.kind === 'rain';
      st.cloud = go(st.cloud, r ? 1 : 0, dt / 14); st.rain = go(st.rain, r && st.cloud > .7 ? 1 : 0, dt / 12); st.wet = go(st.wet, st.rain > .15 ? 1 : 0, dt / (st.rain > .15 ? 22 : 80));
    },
    // grip and braking on a wet road
    grip: () => 1 - .3 * st.wet,
    name(h) { return st.rain > .1 ? 'Rain' : st.cloud > .45 ? 'Cloudy' : DAY.isDay(h) ? 'Sunny' : 'Clear'; },
    // bend the light of the hour toward an overcast one
    light(S) {
      const c = st.cloud, g = v => [v * .93, v * .99, v * 1.1], sky = lum(S.skyC) * .8 + lum(S.horC) * .28; if (c > 0) {
        S.sunC = S.sunC.map(v => v * (1 - .9 * c)); S.skyC = mix(S.skyC, g(sky), c * .85); S.horC = mix(S.horC, g(lum(S.horC) * .74), c * .85); S.gndC = mix(S.gndC, g(lum(S.gndC) * .8), c * .7); S.fogC = mix(S.fogC, g(lum(S.fogC) * .66), c * .85);
        S.fogD *= 1 - .3 * c - .12 * st.rain; S.emis = Math.max(S.emis, S.emis + (.95 - S.emis) * c); S.winLit = Math.max(S.winLit, S.winLit + (.5 - S.winLit) * c); S.lampC = S.lampC.map((v, i) => Math.max(v, v + ([.75, .37, .16][i] - v) * c)); S.expo *= 1 + .16 * c; S.bloom += .1 * c; S.sat *= 1 - .06 * c;
      }
      S.wet = st.wet < .02 ? 0 : st.wet; S.rain = st.rain; return S;
    }
  };
})();
