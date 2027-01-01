// All sound is synthesised, so there are no audio files to license.
'use strict';
const SND = (() => {
  let A, rainG, master, eng, engG, eng2, lp, skid, music, on = true, mus = true, step = 0, next = 0, noiseB;
  function start() {
    if (A) { A.resume && A.resume().catch(() => {}); return; }
    try { A = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = A.createGain(); master.gain.value = on ? .5 : 0; master.connect(A.destination);
    noiseB = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; engG = A.createGain(); engG.gain.value = 0; lp.connect(engG).connect(master);
    eng = A.createOscillator(); eng.type = 'sawtooth'; eng.connect(lp); eng.start(); eng2 = A.createOscillator(); eng2.type = 'square'; const g2 = A.createGain(); g2.gain.value = .5; eng2.connect(g2).connect(lp); eng2.start();
    const n = A.createBufferSource(); n.buffer = noiseB; n.loop = true; const bp = A.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 2.5; skid = A.createGain(); skid.gain.value = 0; n.connect(bp).connect(skid).connect(master); n.start();
    const rn = A.createBufferSource(); rn.buffer = noiseB; rn.loop = true; rn.playbackRate.value = .8; const rf = A.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 2600; rainG = A.createGain(); rainG.gain.value = 0; rn.connect(rf).connect(rainG).connect(master); rn.start();
    music = A.createGain(); music.gain.value = mus ? .3 : 0; music.connect(master); next = A.currentTime + .1;
  }
  const env = (dst, t, v, len) => { const g = A.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); g.connect(dst); return g; };
  const tone = (dst, f, t, len, v, type = 'square', to) => { const o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); o.connect(env(dst, t, v, len)); o.start(t); o.stop(t + len); };
  const noise = (dst, t, len, v, f = 6000, type = 'highpass') => { const s = A.createBufferSource(); s.buffer = noiseB; const q = A.createBiquadFilter(); q.type = type; q.frequency.value = f; s.connect(q).connect(env(dst, t, v, len)); s.start(t, Math.random() * .5, len); };
  const hz = n => 55 * 2 ** (n / 12), bass = [0, 0, 12, 0, 3, 0, 10, 0], roots = [0, 0, -4, -4, 3, 3, -2, -2], lead = [24, 0, 27, 0, 31, 0, 0, 29, 0, 27, 0, 24, 0, 22, 0, 0];
  function tick(race) {
    if (!A || A.state !== 'running') return;
    if (next < A.currentTime - .5) next = A.currentTime + .05;
    while (next < A.currentTime + .15) {
      const s = step % 16, bar = Math.floor(step / 16), r = roots[bar % 8], t = next;
      if (mus) {
        tone(music, hz(r + bass[s % 8]), t, .16, .5, 'sawtooth');
        if (s % 4 === 0) tone(music, 130, t, .16, 1, 'sine', 42);
        if (s % 8 === 4) noise(music, t, .14, .5, 1500);
        noise(music, t, .035, s % 4 === 2 ? .3 : .12, 8000);
        if (bar % 4 > 1 && lead[s]) tone(music, hz(r + lead[s] + 12), t, .22, .13, 'square');
        if (s === 0) for (const k of [12, 15, 19]) tone(music, hz(r + k + 12), t, 1.4, .08, 'triangle');
      }
      next += 60 / (race ? 128 : 104) / 4; step++;
    }
  }
  return {
    start, tick, hush() { if (A) A.suspend().catch(() => {}); }, wake() { if (A) A.resume().catch(() => {}); },
    rain(k) { if (A) rainG.gain.setTargetAtTime(k * .16, A.currentTime, .4); },
    engine(v, gas, slip, live, top) { // the gears follow the top speed of the car, so that every car is at high revs in its last gear when it is flat out
      if (!A) return; const t = A.currentTime, g = [0, .14, .29, .46, .65, .85, 1.18].map(x => x * top); v = Math.min(v, 1.17 * top); let k = 0; while (v > g[k + 1]) k++; const f = 48 + ((v - g[k]) / (g[k + 1] - g[k])) * 62 + k * 6;
      eng.frequency.setTargetAtTime(f, t, .05); eng2.frequency.setTargetAtTime(f / 2, t, .05); lp.frequency.setTargetAtTime(260 + gas * 700 + Math.min(v, 60) * 14, t, .08);
      engG.gain.setTargetAtTime(live ? .1 + gas * .1 : 0, t, .08); skid.gain.setTargetAtTime(live ? Math.min(.22, slip * .04) : 0, t, .04);
    },
    fx(n) {
      if (!A) return; const t = A.currentTime;
      if (n === 'nos') { noise(master, t, .9, .4, 2600, 'bandpass'); tone(master, 90, t, .7, .22, 'sawtooth', 210); }
      if (n === 'tap') tone(master, 520, t, .06, .18); if (n === 'next') tone(master, 330, t, .05, .15, 'triangle');
      if (n === 'cash') [0, .07, .14].forEach((d, i) => tone(master, 780 + i * 260, t + d, .16, .22));
      if (n === 'hit') { noise(master, t, .22, .7, 900, 'lowpass'); tone(master, 120, t, .15, .5, 'triangle', 50); }
      if (n === 'crash') { noise(master, t, 1.1, 1, 1400, 'lowpass'); noise(master, t + .08, .7, .5, 3000); tone(master, 160, t, .6, .8, 'sawtooth', 30); }
      if (n === 'count') tone(master, 440, t, .22, .35); if (n === 'go') tone(master, 880, t, .5, .4); if (n === 'click') noise(master, t, .03, .5, 4000);
      if (n === 'gate') tone(master, 660, t, .12, .2, 'triangle'); if (n === 'win') [0, 4, 7, 12, 16].forEach((k, i) => tone(master, hz(k + 36), t + i * .1, .3, .25)); if (n === 'lose') [7, 3, 0].forEach((k, i) => tone(master, hz(k + 24), t + i * .18, .35, .25)); if (n === 'beep') tone(master, 1200, t, .05, .12);
    },
    set(s, m) { on = s; mus = m; if (A) { master.gain.value = on ? .5 : 0; music.gain.value = mus ? .3 : 0; } }
  };
})();
