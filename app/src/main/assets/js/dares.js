// Zoey runs the biggest car page on Social. She sends challenges that give followers, and she writes when your followers bring you a new bonus.
// S.zoey: the chat, S.tip: the challenge she asks about now, S.dare: the one you said yes to, S.dared: how many of each kind you have done, S.told: the last bonus she wrote about
const ZOEY = (() => {
  const FAST = 60, WIN = [150, 200, 250, 300, 400, 500], km = m => (m / 1000).toFixed(1) + ' km', here = () => STREET(), pick = (A, i) => Math.min(A.length - 1, Math.max(0, i));
  const mine = () => CARS.list[G.S.cars[G.S.cur].k];
  // how fast this car gets from a slow start on a road of len metres
  const reach = (o, len) => { let v = 9, d = 0; while (d < len) { v += pull(o, v) * Math.max(0, 1 - (v / o.top) ** 2) * .05; d += v * .05; } return kmh(v); };
  const near = (q, not) => q.filter(a => a.name !== not);
  // n: the goal, unit: what it is counted in, t: where it has to be done. Each kind gets harder the more of them you have done
  const KINDS = {
    drift: { steps: [25, 35, 45, 55, 65, 80], make: n => ({ n, title: `Drift ${n} m`, sub: 'In one go' }), ask: [q => `Can you drift ${q.n} m in one go? Any street will do.`, q => `My page needs a good drift. ${q.n} m, without letting the car go straight.`], done: q => `${Math.round(q.best)} m sideways!`, post: q => `${Math.round(q.best)} m drift` + (here() ? ' on ' + here() : ''), unit: ' m' },
    jump: { steps: [14, 18, 22, 26, 30, 35], make(n, not) { const r = any(near(W.ramps.filter(r => r.name !== 'Harbour Hop'), not)), top = mine().top; n = Math.max(12, Math.min(n, Math.floor(top * .52))); return { n, title: `Jump ${n} m`, sub: r.name, t: { x: r.x, z: r.z, name: r.name } }; }, ask: [q => `Take the jump at ${q.t.name} and fly at least ${q.n} m. I'll share it.`, q => `I want to see you in the air. ${q.n} m at ${q.t.name}. Can you do it?`], done: q => `You flew ${Math.round(q.best)} m!`, post: q => `${Math.round(q.best)} m jump at ${q.t.name}`, unit: ' m' },
    speed: { steps: [.74, .78, .82, .85, .88, .9], make(k, not) { const e = any(near(W.edges.filter(e => e.len > 170 && e.works === undefined && e.kind !== 'res'), not)), n = Math.max(60, Math.floor(reach(mine(), Math.min(520, e.len * .8)) * k / 5) * 5), q = MAP.at(e, e.len / 2); return { n, title: `Reach ${n} km/h`, sub: e.name, t: { x: q.x, z: q.z, name: e.name } }; }, ask: [q => `How fast can you go on ${q.t.name}? Show me ${q.n} km/h.`, q => `Nobody has shown me ${q.n} km/h on ${q.t.name} yet. Want to be the first?`], done: q => `${Math.round(q.best)} km/h on ${q.t.name}!`, post: q => `${Math.round(q.best)} km/h on ${q.t.name}`, unit: ' km/h' },
    clean: { steps: [1000, 1500, 2000, 2500, 3000, 4000], make: n => ({ n, title: `Drive ${km(n)} clean`, sub: `Over ${FAST} km/h, no crash` }), ask: [q => `Drive ${km(q.n)} at over ${FAST} km/h without hitting anything. Harder than it sounds.`, q => `Fast and clean, that's what people like. ${km(q.n)} over ${FAST} km/h, and not a scratch.`], done: q => `${km(q.n)} without a scratch.`, post: q => `${km(q.n)} without a scratch`, unit: '' },
    close: { steps: [3, 4, 5, 6, 8, 10], make: n => ({ n, title: `${n} close passes`, sub: `Over ${FAST} km/h, don't touch` }), ask: [q => `Pass ${q.n} cars so close that it scares me. Over ${FAST} km/h, and don't touch them.`, q => `I need something for people with strong nerves: ${q.n} close passes at over ${FAST} km/h.`], done: q => `${q.n} times that close? You're crazy.`, post: q => `${q.n} close passes`, unit: '' },
  };
  const api = {
    // a challenge and how she writes about it. Not the same kind twice in a row
    make(not, kind) {
      const S = G.S, k = kind || any(Object.keys(KINDS).filter(k => k !== not)), D = KINDS[k], i = pick(D.steps, ((S.dared || {})[k] || 0) + (Math.random() < .3 ? -1 : 0)), q = { k, ...D.make(D.steps[i], S.lastSpot), best: 0 }; q.win = Math.round(WIN[i] * (1 + Math.min(2, S.fans / 10000)) / 10) * 10;
      return { o: q, text: any(D.ask)(q), more: { open: true, fans: q.win, job: q.title, info: q.t ? q.sub : 'Anywhere, take your time' } };
    },
    offer(kind) { const S = G.S; if (!S.zoey || !S.zoey.length) say("Hi, I'm Zoey. I run the biggest car page in Newhall. I send out challenges, and drivers who can do them get new followers.", 0, 'zoey'); gotMessage('zoey', api.make(S.lastTip, kind)); SND.fx('beep'); },
    close(st) { const S = G.S, c = (S.zoey || []).find(c => c.open); if (c) { c.open = false; c.st = st; } S.tip = null; G.zoeyT = 120 + Math.random() * 120; G.save(); },
    answer(yes) {
      const S = G.S, q = S.tip; if (!q || G.mission || S.dare && yes) return; say(yes ? "I'm on it" : 'Not now', { me: 1 }, 'zoey'); api.close(yes ? 'Accepted' : ''); if (!yes) return;
      const { left, seen, ...o } = q; S.dare = o; run = 0; G.waypoint = o.t ? { ...o.t } : G.waypoint; UI.toast(o.title, o.sub); G.save();
    },
    drop() { const S = G.S, q = S.dare; if (!q) return; S.dare = null; if (q.t && G.waypoint && dist(G.waypoint, q.t) < 2) G.waypoint = G.route = null; G.zoeyT = 60 + Math.random() * 90; say("No problem, I'll think of something else.", 0, 'zoey'); G.save(); },
    // for the banner: what is counted so far
    now(q) { const v = q.k === 'clean' || q.k === 'close' ? q.best : Math.max(run, q.best); return q.k === 'clean' ? km(Math.min(q.n, v)) : q.k === 'close' ? v + '/' + q.n : Math.round(v) + KINDS[q.k].unit; },
    begin() { const S = G.S; G.zoeyT = S.zoey && S.zoey.length ? 60 + Math.random() * 90 : 110; run = 0; if (S.told === undefined) S.told = fanStep(); if (S.dare && S.dare.t) G.waypoint = { ...S.dare.t }; },
    step(dt) {
      const S = G.S; api.bonus(); if (S.dare) api.measure(S.dare, dt); if (G.mission) return;
      if (!S.offer && !S.bet) G.pill -= dt; if (S.tip) { if ((S.tip.left -= dt) < 0) api.close('Too late'); } else if (!S.dare && (G.zoeyT -= dt) < 0 && !S.offer && !S.bet) api.offer();
    },
    // your followers have reached the next step, and everybody pays you more
    bonus() {
      const S = G.S, i = fanStep(); if (i <= (S.told || 0)) return; S.told = i; const p = Math.round(FANS[i][1] * 100), more = FANS[i + 1];
      say(`${FANS[i][0].toLocaleString('en-US')} followers, wow! From now on you get ${p}% more money for every job and race. ${more ? `The next bonus comes at ${more[0].toLocaleString('en-US')}.` : "That's the biggest bonus there is."}`, 0, 'zoey'); S.zoeyNew = 1; G.from = 'zoey'; G.pill = 8; SND.fx('beep'); UI.toast('New bonus, +' + p + '%', FANS[i][0].toLocaleString('en-US') + ' followers'); G.save();
    },
    measure(q, dt) {
      const p = G.p, v = speed(p), fast = kmh(v) >= FAST, hurt = cond !== null && p.cond < cond - .01; cond = p.cond; if (G.mission || !p.own) { run = 0; fly = null; return; } const m = v * dt;
      if (q.k === 'drift') { if (p.slip > 3 && v > 8 && p.y < .3) { run += m; hold = .35; } else if ((hold -= dt) < 0) run = 0; q.best = Math.max(q.best, run); }
      else if (q.k === 'jump') { if (p.inHole) fly = null; else if (p.air > 0) fly = fly || { x: p.x, z: p.z }; else if (fly) { const d = Math.hypot(p.x - fly.x, p.z - fly.z), at = dist(fly, q.t) < 30; fly = null; if (at && d < 90) q.best = Math.max(q.best, d); } }
      else if (q.k === 'speed') { run = here() === q.t.name ? kmh(v) : 0; q.best = Math.max(q.best, run); }
      else if (q.k === 'clean') { if (hurt) { if (q.best > 100) UI.toast('That was a hit', 'The distance starts again'); q.best = 0; } else if (fast) q.best += m; }
      else if (q.k === 'close') for (const t of G.traffic) { if (!t.live) { t.brush = 0; continue; } const d = dist(t, p); if (t.knock > 0) t.brush = -1; else if (d < 4.2 && fast && !t.brush) t.brush = 1; if (d > 6.5) { if (t.brush > 0) { q.best++; if (q.best < q.n) { SND.fx('gate'); UI.toast(q.best + ' of ' + q.n, 'Close pass'); } } t.brush = 0; } }
      if (q.best >= q.n && !(q.k === 'drift' && run > 0)) api.win(q); // a drift may go on for as long as you like
    },
    win(q) {
      const S = G.S, D = KINDS[q.k]; S.dare = null; run = 0; S.dared = S.dared || {}; S.dared[q.k] = (S.dared[q.k] || 0) + 1; S.fans += q.win; if (q.t && G.waypoint && dist(G.waypoint, q.t) < 2) G.waypoint = G.route = null;
      post(D.post(q), q.win); say(D.done(q) + ` That gave you ${q.win.toLocaleString('en-US')} new followers.`, 0, 'zoey'); G.zoeyT = 90 + Math.random() * 120; SND.fx('cash'); UI.toast('Challenge done', signed(q.win) + ' followers'); G.save();
    },
  };
  let run = 0, hold = 0, fly = null, cond = null; return api;
})();
