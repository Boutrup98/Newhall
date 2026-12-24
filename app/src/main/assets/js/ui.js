// HUD, touch controls, menus, map and minigame.
'use strict';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const UI = (() => {
  const OR = '#ff6a2b';
  let ctxF = null, tT, keys = {}, ptr = { s: 0, gas: 0, brake: 0, hand: 0 }, base, back = null, unit = 10, redraw = null, fadeG = null;
  const measure = () => { unit = parseFloat(getComputedStyle(document.documentElement).fontSize); if (redraw && !$('panel').hidden) redraw(); if (G.show) G.show.n = 3; };
  const panel = (html, cls = '') => { const p = $('panel'); G.show = null; redraw = null; p.className = cls; p.innerHTML = html; p.hidden = false; api.hud(false); Object.assign(ptr, { s: 0, gas: 0, brake: 0, hand: 0 }); return p; };
  const open = (html, cls, onBack) => { G.mode = 'menu'; back = onBack || close; return panel(html, cls); };
  const sheet = (html, onBack) => open(`<div class="sheet">${html}</div>`, '', onBack);
  // the left column used by every menu
  const side = (top, title, sub, body, acts) => `<div class="side">${top}<h2>${esc(title)}</h2>${sub ? `<p id="sub">${sub}</p>` : ''}${body}<div class="acts">${acts}</div></div>`;
  const btn = (id, t, alt, dis) => `<button class="btn ${alt ? 'alt' : ''}" id="${id}" ${dis ? 'disabled' : ''}>${t}</button>`;
  const ln = (a, b, on, i) => `<button class="ln ${on ? 'on' : ''}" data-i="${i}"><span>${a}</span><span>${b}</span></button>`;
  const lines = f => document.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { SND.start(); SND.fx('tap'); f(+b.dataset.i); });
  const purse = () => `<div class="purse">${money(G.S.money)}</div>`, found = () => Math.round(G.S.edges.length / W.edges.length * 100) + '%';
  const close = () => { $('panel').hidden = true; $('panel').innerHTML = ''; back = null; redraw = null; G.show = null; if (G.mode === 'menu') { G.mode = G.race ? 'race' : 'drive'; api.hud(true); } };
  const on = (id, f) => { const e = $(id); if (e) e.onclick = () => { SND.start(); SND.fx('tap'); f(e); }; };

  // Maps: thin roads on black with one glowing orange route ---------------------------
  const poly = (P, shut) => { const p = new Path2D(); P.forEach((q, i) => { const x = q.x ?? q[0], z = q.z ?? q[1]; i ? p.lineTo(x, z) : p.moveTo(x, z); }); if (shut) p.closePath(); return p; };
  const road = e => e.P2 || (e.P2 = poly(e.pts)), big = e => e.kind === 'hwy' || e.kind === 'main';
  let landP = null; const land = g => { landP = landP || { c: poly(MAP.coast, 1), r: poly(MAP.river) }; g.fillStyle = '#0d0d10'; g.fill(landP.c); g.save(); g.clip(landP.c); g.strokeStyle = '#000'; g.lineWidth = 46; g.stroke(landP.r); g.restore(); };
  const glow = (g, pts, w) => { const p = poly(pts); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = OR; for (const [k, a] of [[5.5, .08], [3.4, .13], [2, .25], [1, 1]]) { g.globalAlpha = a; g.lineWidth = w * k; g.stroke(p); } g.globalAlpha = 1; };
  const hexa = (g, x, y, r, hot, t) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fillStyle = hot ? '#fff' : '#111315'; g.fill(); g.lineWidth = r * .24; g.strokeStyle = hot ? OR : '#fff'; g.stroke(); if (t) { g.fillStyle = hot ? '#111315' : '#fff'; g.font = `600 ${r * 1.15}px "Instrument Sans",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + r * .08); } };
  const arrow = (g, x, y, r, h) => { g.save(); g.translate(x, y); g.rotate(h); g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * .85, r * .8); g.lineTo(-r * .4, 0); g.lineTo(-r * .85, -r * .8); g.closePath(); g.fillStyle = OR; g.fill(); g.lineWidth = r * .16; g.strokeStyle = '#0a0500'; g.stroke(); g.restore(); };
  const spotDot = (g, x, y, r, c = '#fff', e = '#0a0500') => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = r * .4; g.strokeStyle = e; g.stroke(); };
  const away = () => { const d = G.route ? MAP.length(G.route) : 0; return d < 995 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km'; }; // road distance to the place on the GPS
  const was = {}, put = (id, t) => { t = String(t); if (was[id] !== t) $(id).textContent = was[id] = t; };
  const css = h => '#' + h.toString(16).padStart(6, '0');
  function mini() {
    const g = $('mini').getContext('2d'), p = G.p, k = .8, O = 152, R = 135, cx = O, cy = O + 26, rot = -G.cam.h - Math.PI / 2, c = Math.cos(rot), s = Math.sin(rot), at = q => [cx + ((q.x - p.x) * c - (q.z - p.z) * s) * k, cy + ((q.x - p.x) * s + (q.z - p.z) * c) * k];
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 304, 304); g.translate(cx, cy); g.rotate(rot); g.scale(k, k); g.translate(-p.x, -p.z); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff';
    const E = W.edgesNear(p.x, p.z, 230); for (const b of [false, true]) { g.globalAlpha = b ? .92 : .7; g.lineWidth = (b ? 6.4 : 3.8) / k; for (const e of E) if (big(e) === b) g.stroke(road(e)); } g.globalAlpha = 1;
    const M = G.mission; if (M && M.zone) { g.fillStyle = 'rgba(255,106,43,.35)'; g.beginPath(); g.arc(M.zone.x, M.zone.z, M.zone.r, 0, 7); g.fill(); } if (G.race) glow(g, G.race.P.pts, 7 / k); else if (G.route) glow(g, G.route, 7 / k); g.setTransform(1, 0, 0, 1, 0, 0);
    if (!fadeG) { fadeG = g.createRadialGradient(O, O, 70, O, O, 132); fadeG.addColorStop(0, '#000'); fadeG.addColorStop(1, 'rgba(0,0,0,0)'); } g.globalCompositeOperation = 'destination-in'; g.fillStyle = fadeG; g.fillRect(0, 0, 304, 304); g.globalCompositeOperation = 'source-over'; // streets fade out towards the rim
    // every place is a dot: on the rim in its direction from the car, and inside the map once it is in view
    const pin = (q, r, hot) => { const [x, y] = at(q), dx = x - cx, dy = y - cy, a = dx * dx + dy * dy || 1, b = dy * (cy - O), t = Math.min(1, (-b + Math.sqrt(b * b - a * ((cy - O) ** 2 - R * R))) / a); spotDot(g, cx + dx * t, cy + dy * t, r, hot ? OR : '#fff', hot ? '#fff' : '#0a0500'); };
    if (G.race) G.race.opp.forEach(o => { const [x, y] = at(o); if (Math.hypot(x - O, y - O) < R) spotDot(g, x, y, 9); });
    const goal = M ? M.target || (M.sig > 0 ? null : M.zone) : G.waypoint; for (const m of markers()) if (m.k !== 'goal' && !(goal && dist(m, goal) < 2)) pin(m, 8); if (goal) pin(goal, 10, 1);
    arrow(g, cx, cy, 19, p.h + rot);
  }
  // the free part of the screen beside (or above) the menu column, in CSS pixels
  const area = () => { const w = innerWidth, h = innerHeight; return w < h ? { x: 0, y: 0, w, h: h * .46, l: 0 } : { x: unit * 31, y: 0, w: w - unit * 31, h, l: unit * 31 }; };
  function plan(c, fit, o = {}) { // draws city streets so that the box fit = [x0, z0, x1, z1] fills the free area
    const A = area(), D = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d'); c.width = innerWidth * D; c.height = innerHeight * D; const s = Math.min(A.w * .9 / (fit[2] - fit[0]), A.h * .86 / (fit[3] - fit[1])), ox = A.x + A.w / 2 - (fit[0] + fit[2]) / 2 * s, oz = A.y + A.h / 2 - (fit[1] + fit[3]) / 2 * s, T = q => [q.x * s + ox, q.z * s + oz];
    g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, innerWidth, innerHeight); g.setTransform(s * D, 0, 0, s * D, ox * D, oz * D); land(g);
    const px = 1 / s; if (o.blocks) for (const b of W.blocks) { const x = b.x * s + ox, z = b.z * s + oz; if (x < -60 || z < -60 || x > innerWidth + 60 || z > innerHeight + 60) continue; const v = 26 + Math.min(30, b.H) * .9 + (b.x * 7 + b.z * 3 & 7); g.fillStyle = `rgb(${v},${v},${v + 3})`; g.save(); g.translate(b.x, b.z); g.rotate(Math.atan2(b.sn, b.cs)); g.fillRect(-b.hx, -b.hz, b.hx * 2, b.hz * 2); g.restore(); }
    g.lineCap = g.lineJoin = 'round'; const seen = new Set(G.S.edges); for (const b of [false, true]) for (const e of W.edges) if (big(e) === b) { g.strokeStyle = o.blocks ? '#0b0b0d' : seen.has(e.id) ? (b ? '#85858f' : '#5b5b64') : b ? '#3e3e46' : '#26262b'; g.lineWidth = o.blocks ? Math.max(e.w * 2, 2 * px) : px * unit * (e.kind === 'hwy' ? .34 : b ? .26 : .17); g.stroke(road(e)); }
    if (o.route) glow(g, o.route, px * unit * .45); g.setTransform(D, 0, 0, D, 0, 0); return { g, T, s, inv: (x, y) => ({ x: (x - ox) / s, z: (y - oz) / s }) };
  }
  // Garage and home: the real car on the right, with notes pointing at its parts --------------
  const PARTS = { wing: [-1.9, .95, .55], hood: [1.45, .72, .3], wheel: [1.42, .34, .98], roof: [-.35, 1.18, .2] };
  function calls(L) { return `<svg id="lines" aria-hidden="true"></svg>${L.map(([part, t, d], i) => `<div class="call" id="call${i}" data-part="${part}"><b>${t}</b><span>${d}</span></div>`).join('')}`; }
  function bay({ tab, tabs, title, sub, rows, sel, pick, car, notes, acts, extra = '', leave }) {
    open(purse() + calls(notes) + side(tabs || '<small>' + tab + '</small>', title, sub, `<div class="list">${rows.map((r, i) => ln(r[0], r[1], i === sel, i)).join('')}</div>`, acts) + extra, 'car', leave); G.show = { k: car.k, paint: car.paint, n: 3 }; lines(pick);
  }

  const api = {
    init() {
      const st = $('steer'), W0 = $('wheel'); st.onpointerdown = e => { e.preventDefault(); SND.start(); try { st.setPointerCapture(e.pointerId); } catch (_) {} const r = W0.getBoundingClientRect(), inside = e.clientX > r.left - 10 && e.clientX < r.right + 10 && e.clientY > r.top - 30; base = { id: e.pointerId, x: inside ? r.left + r.width / 2 : e.clientX }; mv(e); };
      const mv = e => { if (base && e.pointerId === base.id) ptr.s = clamp((e.clientX - base.x) / (unit * 5.4), -1, 1); }; st.onpointermove = mv; st.onpointerup = st.onpointercancel = e => { if (base && e.pointerId === base.id) { base = null; ptr.s = 0; } };
      for (const b of ['gas', 'brake', 'hand']) { const e = $(b); e.onpointerdown = v => { v.preventDefault(); SND.start(); try { e.setPointerCapture(v.pointerId); } catch (_) {} ptr[b] = 1; e.classList.add('on'); }; e.onpointerup = e.onpointercancel = e.onlostpointercapture = () => { ptr[b] = 0; e.classList.remove('on'); }; e.oncontextmenu = v => v.preventDefault(); }
      measure(); addEventListener('resize', measure);
      addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
      addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (/^(Arrow|Space)/.test(e.code) && $('panel').hidden) e.preventDefault(); if (!e.repeat) { if (e.code === 'Escape') api.back(); if (e.code === 'KeyM' && G.mode === 'drive') api.map(); if (e.code === 'KeyE' || e.code === 'Enter') { if (ctxF && !$('ctx').hidden) ctxF(); } } keys[e.code] = 1; });
      addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { keys = {}; Object.assign(ptr, { s: 0, gas: 0, brake: 0, hand: 0 }); });
      document.addEventListener('visibilitychange', () => { if (document.hidden) { SND.hush(); if (G.mode === 'drive' || G.mode === 'race') api.pause(); } else SND.wake(); });
      on('ctx', () => ctxF && ctxF()); on('mapBtn', () => !G.race && api.map()); on('pauseBtn', () => api.pause());
    },
    pad() { const k = (a, b) => keys[a] || keys[b] ? 1 : 0; let s = ptr.s + k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'); s = clamp(s, -1, 1); const i = G.inp; i.steer = Math.sign(s) * Math.abs(s) ** 1.25; i.gas = ptr.gas || k('ArrowUp', 'KeyW'); i.brake = ptr.brake || k('ArrowDown', 'KeyS'); i.hand = ptr.hand || k('Space', 'ShiftLeft'); $('knob').style.transform = `translateX(${s * unit * 4.6}px)`; },
    hud(v) { $('hud').hidden = !v; },
    update() {
      if ($('hud').hidden || !G.p || !G.S) return; const S = G.S, p = G.p, M = G.mission, R = G.race; mini(); put('cash', money(S.money)); put('clock', DAY.text(S.time) + ', ' + WX.name(S.time).toLowerCase());
      const v = Math.round(speed(p) * 4); put('kmh', v); $('speed').querySelector('.r1').style.strokeDasharray = Math.min(100, v / 2.2) + ' 200'; const c = $('cond'); c.firstElementChild.style.width = p.cond + '%'; c.classList.toggle('low', p.cond < 35);
      let a = '', b = '', sig = ''; if (R) { a = R.D.name + ', ' + R.pos + ' of ' + (R.opp.length + 1); b = Math.max(0, Math.round((R.P.len - p.prog) / 10) * 10) + ' m left' + (R.t > 0 ? ', ' + fmt(R.t) : ''); } else if (M) { a = M.title; b = M.time !== undefined ? (M.time > 0 ? Math.ceil(M.time) + ' s left, ' : 'Late, ') + Math.round(p.cond) + '% intact' : M.sub; if (M.type === 'locate') { sig = [1, 2, 3, 4, 5].map(i => `<i class="${i <= M.sig ? 'on' : ''}" style="height:${i * 20}%"></i>`).join(''); b = M.sig ? 'Signal found. Follow the bars.' : M.sub; } } else if (G.waypoint && G.route) { a = G.waypoint.name || 'Your route'; b = away() + ' away'; }
      put('taskT', a); put('taskS', b); if (was.bars !== sig) $('bars').innerHTML = was.bars = sig; $('task').classList.toggle('off', !a);
      const x = context(); $('ctx').hidden = !x; $('street').hidden = !!R; if (x) { put('ctx', x.t); ctxF = x.f; }
    },
    // called every frame: the notes around the car in the garage
    frame(vp) {
      if (!G.show || !(G.show.n-- > 0) || !$('lines')) return; let h = ''; const top = unit * (innerWidth < innerHeight ? 7 : 1);
      document.querySelectorAll('.call').forEach(c => { // each note hangs from its own part of the car
        const k = c.dataset.part, [x, y, z] = PARTS[k], a = .22, m = CARS.SC, r = GFX.project(vp, (x * Math.cos(a) - z * Math.sin(a)) * m, y * m, (x * Math.sin(a) + z * Math.cos(a)) * m); if (!r) return; const w = c.offsetWidth, A = area(), roof = k === 'roof';
        const bx = roof ? Math.max(A.x + unit, r[0] - unit * 4 - w) : clamp(r[0] + unit * (k === 'wheel' ? 6 : 2.4), 0, innerWidth - w - unit * 2.4), by = k === 'wheel' ? Math.max(r[1] + unit * 5, A.y + A.h - unit * 7.5) : k === 'hood' ? top + unit * 7 : top + unit * 5, ex = roof ? bx + w : bx, ey = by + unit * 1.3, mx = ex + unit * (roof ? 2.4 : -2.4);
        c.style.cssText = `left:${bx}px;top:${by}px;visibility:visible`; h += `<path d="M${r[0]} ${r[1]}L${mx} ${ey}H${ex}"/><circle cx="${r[0]}" cy="${r[1]}" r="${unit * .6}"/>`;
      }); $('lines').innerHTML = h;
    },
    street(n) { $('street').textContent = n; },
    toast(a, b = '') { const t = $('toast'); t.children[0].textContent = a; t.children[1].textContent = b; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 3200); },
    count(n) { const c = $('count'); c.textContent = n; if (n === 'Go') setTimeout(() => c.textContent === 'Go' && (c.textContent = ''), 900); },
    burst(t) { const b = $('burst'); b.textContent = t; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); },
    fade(f) { $('fade').classList.add('on'); $('burst').classList.remove('on'); api.hud(false); setTimeout(() => { $('panel').hidden = true; back = null; G.show = null; f(); setTimeout(() => $('fade').classList.remove('on'), 90); }, 300); },
    title() {
      G.mode = 'title'; const s = G.load(); panel(`<div id="title"><h1>Newhall</h1><p>Open-city driving</p><div class="acts">${s ? '<button class="btn" id="cont">Continue</button>' : ''}<button class="btn ${s ? 'alt' : ''}" id="new">New game</button></div></div>`, 'title'); on('new', () => api.fade(newGame)); on('cont', () => api.fade(resume)); back = null;
    },
    result(t, rows, cb) { open(purse() + side('<small>Newhall</small>', t, '', `<div class="list">${rows.map(([a, b]) => `<div class="kv"><span>${esc(a)}</span><span>${esc(b)}</span></div>`).join('')}</div>`, btn('ok', 'Keep driving')), '', () => { close(); cb && cb(); }); on('ok', () => back()); },
    help() { setTimeout(() => api.toast('Steer left, pedals right', 'Let go of the wheel and the car lines up with the road'), 500); setTimeout(() => G.mode === 'drive' && api.toast('The city is yours', 'Tap the small map to find races, the garage and your home'), 5200); },
    garage(tab = 'jobs', sel = 0) {
      const S = G.S, c = S.cars[S.cur], C = CARS.list[c.k]; park(); const kmh = q => Math.round(q.top * 4 * (q === C ? 1 + .05 * (c.eng || 0) : 1)) + ' km/h', leave = () => { G.p.cond = c.cond; close(); };
      const tabs = `<div class="tabs">${[['jobs', 'Jobs'], ['shop', 'Workshop'], ['cars', 'Cars']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>`, re = () => { const p = G.p; G.p = ownCar(p.x, p.z, p.h); G.save(); SND.fx('cash'); }, base = { tabs, leave, pick: i => api.garage(tab, i), sel };
      if (tab === 'jobs') {
        const J = [['Delivery', '$600 to $1,100', 'Drive a customer car across town, fast and unscratched.', 'delivery'], ['Pickup', '$700 to $1,200', 'Go and get a car, then bring it back to the garage.', 'pickup'], ['Find a car', '$1,100 to $1,400', 'Follow a signal to a lost car and free it from its clamps.', 'locate']], j = J[sel];
        bay({ ...base, title: j[0], sub: j[2], rows: J, car: c, notes: [['roof', 'Your ' + C.name, 'Condition ' + Math.round(c.cond) + '%']], acts: btn('go', 'Take the job') + btn('x', 'Leave', 1) }); on('go', () => api.fade(() => { close(); JOBS[j[3]](); }));
      }
      if (tab === 'shop') {
        const e = c.eng || 0, t = c.tyre || 0, fix = Math.round((100 - c.cond) * 5), R = [['Repair', fix ? money(fix) : 'Fine', fix, () => c.cond = 100, 'Repair'], ['Engine', e < 3 ? money(500 * (e + 1)) : 'Full', e < 3 ? 500 * (e + 1) : 0, () => c.eng = e + 1, 'Upgrade'], ['Tyres', t < 3 ? money(400 * (t + 1)) : 'Full', t < 3 ? 400 * (t + 1) : 0, () => c.tyre = t + 1, 'Upgrade']], r = R[sel];
        bay({ ...base, title: C.name, sub: ['Bring it back to full condition.', 'More speed and pickup.', 'More grip in corners.'][sel], rows: R, car: c, notes: [['roof', 'Condition', Math.round(c.cond) + '%'], ['hood', 'Engine, level ' + e + ' of 3', kmh(C)], ['wheel', 'Tyres, level ' + t + ' of 3', 'Grip ' + (C.grip * (1 + .1 * t)).toFixed(1)]], acts: btn('go', r[2] ? r[4] + ', ' + money(r[2]) : 'Nothing to do', 0, !r[2] || S.money < r[2]) + btn('x', 'Leave', 1) }); on('go', () => { S.money -= r[2]; r[3](); re(); api.garage('shop', sel); });
      }
      if (tab === 'cars') {
        const K = ['kestrel', 'dorado', 'sable', 'vanta'], own = k => S.cars.some(o => o.k === k), full = S.cars.length >= S.cap, tr = full ? Math.round(C.price * .6) : 0, k = K[sel], q = CARS.list[k], pr = q.price - tr, paint = { kestrel: 2, dorado: 1, sable: 0, vanta: 5 }[k], best = (f, u) => u + (K.every(z => CARS.list[z][f] <= q[f]) ? ', best' : '');
        bay({ ...base, title: q.name, sub: q.note + (tr && !own(k) ? ' Price includes trading in your ' + C.name + '.' : ''), rows: K.map(z => [CARS.list[z].name, own(z) ? 'Owned' : money(CARS.list[z].price - tr)]), car: { k, paint }, notes: [['wing', 'Pickup', best('acc', q.acc)], ['hood', 'Top speed', best('top', Math.round(q.top * 4) + ' km/h')], ['wheel', 'Grip', best('grip', q.grip)]], acts: btn('go', own(k) ? 'Owned' : 'Buy, ' + money(pr), 0, own(k) || S.money < pr) + btn('x', 'Leave', 1) });
        on('go', () => { if (S.money < pr || own(k)) return; S.money -= pr; const n = { k, paint, cond: 100 }; if (full) S.cars[S.cur] = n; else { S.cars.push(n); S.cur = S.cars.length - 1; } re(); api.garage('cars', sel); });
      }
      document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { SND.fx('tap'); api.garage(b.dataset.t); }); on('x', () => back());
    },
    home(sel = G.S.cur) {
      const S = G.S, c = S.cars[sel], C = CARS.list[c.k], cur = sel === S.cur; park(); const re = i => { const p = G.p; G.p = ownCar(p.x, p.z, p.h); G.save(); api.home(i); };
      bay({ tab: 'Home', title: C.name, sub: `${found()} of the streets found, ${S.ramps.length} of ${W.ramps.length} jumps.`, rows: S.cars.map((o, i) => [CARS.list[o.k].name, i === S.cur ? 'Driving' : Math.round(o.cond) + '%']), sel, pick: i => api.home(i), car: c, notes: [['roof', 'Condition', Math.round(c.cond) + '%']], acts: btn('go', cur ? 'Driving' : 'Drive this', 0, cur) + btn('x', 'Leave', 1),
        extra: `<div class="tray"><div>${CARS.paints.map((q, i) => `<button class="sw ${i === c.paint ? 'on' : ''}" data-p="${i}" style="background:${css(q)}" aria-label="Paint ${i + 1}"></button>`).join('')}</div><div><small>It is ${DAY.text(S.time)}. Sleep until</small>${[['Morning', 7], ['Midday', 12], ['Sunset', 18.7], ['Night', 22]].map(([n, h]) => `<button class="chip" data-h="${h}">${n}</button>`).join('')}</div></div>` });
      on('go', () => { S.cur = sel; re(sel); }); on('x', () => back()); document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { c.paint = +b.dataset.p; SND.fx('click'); re(sel); }); document.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { SND.fx('tap'); api.fade(() => { S.time = +b.dataset.h; G.save(); close(); }); });
    },
    race(id) {
      const D = RACES[id], S = G.S, P = W.path(D.way, D.laps || 1), again = S.done[id] && id !== 'pink', t = { r1: 'Two laps around the market. The side streets are closed.', r2: 'Over the river, through the suburbs and back again.', r3: 'From the port to the far farms. One way, flat out.', r4: 'The whole ring road around city and country.', pink: 'One rival, one lap. Put up $300 to win $1,200.' }[id], kv = (a, b) => `<div class="kv"><span>${a}</span><span>${b}</span></div>`;
      open('<canvas id="map"></canvas>' + purse() + side(`<small>Race</small>`, D.name, t, `<div class="list">${kv('Distance', (P.len / 1000).toFixed(1) + ' km')}${kv('Rivals', D.opp.length)}${kv('Prize', money(D.prize * (again ? .5 : 1)))}${kv('Your car', CARS.list[S.cars[S.cur].k].name)}</div>`, btn('go', 'Race', 0, id === 'pink' && S.money < STAKE) + btn('x', 'Not now', 1)), 'map');
      const X = P.pts.map(q => q.x), Z = P.pts.map(q => q.z); redraw = () => { const { g, T } = plan($('map'), [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)], { blocks: 1, route: P.pts }), a = T(P.pts[0]), e = T(P.pts[P.pts.length - 1]), r = unit * 1.1, tag = (q, n) => { g.font = `600 ${unit * 1.4}px "Instrument Sans",sans-serif`; const w = g.measureText(n).width + unit * 2; const x = q[0] + unit * 1.8 + w > innerWidth ? q[0] - unit * 1.8 - w : q[0] + unit * 1.8; g.fillStyle = '#fff'; g.fillRect(x, q[1] - unit * 1.3, w, unit * 2.6); g.fillStyle = '#111315'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(n, x + unit, q[1] + 1); }; if (Math.hypot(a[0] - e[0], a[1] - e[1]) > unit * 4) { hexa(g, ...e, r); tag(e, 'Finish'); } hexa(g, ...a, r, 1); tag(a, 'Start'); }; redraw();
      on('x', close); on('go', () => { park(); begin(id); });
    },
    pause() {
      const S = G.S, R = G.race, keep = () => { SND.set(S.sound, S.music); G.save(); api.pause(); }, L = [!R && ['Map', found() + ' found', () => api.map()], (G.mission || R) && [R ? 'Leave race' : 'Drop this job', '', () => { close(); if (R) endRace(false); else failJob('You dropped it'); }], ['Sound', S.sound ? 'On' : 'Off', () => { S.sound = !S.sound; keep(); }], ['Music', S.music ? 'On' : 'Off', () => { S.music = !S.music; keep(); }], ['Graphics', AUTO.mode[0].toUpperCase() + AUTO.mode.slice(1), () => { const m = ['auto', 'low', 'medium', 'high']; AUTO.set(m[(m.indexOf(AUTO.mode) + 1) % 4]); keep(); }], ['Title screen', '', () => { park(); G.save(); G.race = null; G.mission = null; G.bars = []; G.wrecks = []; G.route = G.lane = null; api.count(''); api.title(); }]].filter(Boolean);
      open(purse() + side('<small>Newhall</small>', 'Paused', '', `<div class="list">${L.map((l, i) => ln(l[0], l[1], 0, i)).join('')}</div>`, btn('r', 'Keep driving')) + `<p class="note">${AUTO.avg ? Math.round(1 / AUTO.avg) + ' frames per second, ' : ''}graphics ${['low', 'medium', 'high'][GFX.getTier()]} ${Math.round(GFX.getQuality() * 100)}%, version 0.8</p>`, ''); on('r', close); lines(i => L[i][2]());
    },
    map() {
      const S = G.S, M = G.mission, L = M ? [] : ['r1', 'r2', 'r3', 'r4', 'pink', 'garage', 'home'].map(k => markers().find(m => m.k === k)), prize = m => ({ garage: 'Jobs, cars', home: 'Rest, paint' })[m.k] || money(RACES[m.k].prize); let v;
      const sel = () => L.findIndex(m => G.waypoint && dist(m, G.waypoint) < 2);
      const set = t => { G.waypoint = t; G.route = t ? W.gps(G.p.x, G.p.z, t.x, t.z) : null; SND.fx('click'); show(); };
      const show = () => {
        const i = sel(), w = G.waypoint, name = M ? M.title : i >= 0 ? L[i].label : w ? w.name || W.nearestEdge(w.x, w.z).e.name : 'Newhall';
        open('<canvas id="map"></canvas>' + purse() + side(`<small>${M || w ? 'Route' : 'Map'}</small>`, name, M ? esc(M.sub) + (G.route ? ' ' + away() + ' away.' : '') : w ? away() + ' away' : `${found()} discovered`, `<div class="list">${L.map((m, k) => ln(m.label, prize(m), k === i, k)).join('')}</div>`, M ? btn('x', 'Close') : w ? btn('x', 'Drive there') + btn('clr', 'Clear', 1) : btn('x', 'Close', 1)), 'map');
        redraw = () => {
          v = plan($('map'), [20, 40, 2700, 2360], { route: G.route }); const { g, T } = v, u = unit; g.font = `500 ${u * 1.9}px "Instrument Sans",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.34)'; for (const [t, x, z] of [['City', 2110, 1120], ['Port', 1690, 2110], ['Residential', 960, 1640], ['Upstate', 1000, 700]]) g.fillText(t, ...T({ x, z }));
          if (M && M.zone) { const q = T(M.zone); g.fillStyle = 'rgba(255,106,43,.4)'; g.beginPath(); g.arc(q[0], q[1], M.zone.r * v.s, 0, 7); g.fill(); }
          const used = []; for (const m of M ? markers() : L) { const q = T(m), hot = m.k === 'goal' || dist(m, G.waypoint || { x: -9, z: -9 }) < 2; hexa(g, ...q, u * (hot ? 1.15 : .95), hot); if (!m.label) continue; g.font = `${hot ? 600 : 500} ${u * 1.4}px "Instrument Sans",sans-serif`; const wd = g.measureText(m.label).width, R = q[0] + u * 1.7, l = R + wd > innerWidth - u * 2 || used.some(b => Math.abs(b[1] - q[1]) < u * 2 && b[0] > q[0] && b[0] - q[0] < wd + u * 3); g.textAlign = l ? 'right' : 'left'; const x = l ? q[0] - u * 1.7 : R; if (hot) { g.fillStyle = '#fff'; g.fillRect(l ? x - wd - u * .8 : x - u * .4, q[1] - u * 1.3, wd + u * 1.2, u * 2.6); } g.fillStyle = hot ? '#111315' : '#fff'; g.fillText(m.label, x + (hot && !l ? u * .2 : 0), q[1] + 1); used.push(q); }
          if (!M && G.waypoint && sel() < 0) hexa(g, ...T(G.waypoint), u * 1.15, 1); arrow(g, ...T(G.p), u * 1.3, G.p.h);
        }; redraw(); on('x', close); on('clr', () => set(null)); lines(k => set({ x: L[k].x, z: L[k].z, name: L[k].label }));
        if (!M) $('map').onclick = e => { const q = v.inv(e.clientX, e.clientY), m = L.filter(m => dist(m, q) < unit * 2.6 / v.s).sort((a, b) => dist(a, q) - dist(b, q))[0], n = W.nearestEdge(q.x, q.z); set(m ? { x: m.x, z: m.z, name: m.label } : { x: n.x, z: n.z, name: n.e.name }); };
      }; show();
    },
    bolts(done) {
      const P = [[24, 28], [76, 26], [26, 74], [74, 75]], T0 = 26; let left = T0, n = 0, rot = P.map(() => 0), iv; const nut = '<g stroke="#0a0a0e" stroke-width="5" stroke-linejoin="round"><circle cx="56" cy="56" r="50" fill="rgba(0,0,0,.35)" stroke="none"/><path d="M56 14L92 35V77L56 98L20 77V35Z" fill="#cfc6dd"/><path d="M56 56L92 35V77L56 98Z" fill="#9a90b0" stroke="none"/><circle cx="56" cy="56" r="17" fill="#ff6a2b"/><path d="M56 39V20" stroke-width="7"/></g>';
      sheet(`<h2>Twist the clamps off</h2><p>Put a finger on a bolt and drag in circles.</p><div class="timer"><i id="tm"></i></div><div id="boltbox">${P.map((p, i) => `<svg data-i="${i}" viewBox="0 0 112 112" style="left:${p[0]}%;top:${p[1]}%">${nut}</svg>`).join('')}</div><div class="acts"><button class="btn alt" id="x">Leave it</button></div>`, () => { clearInterval(iv); close(); }); on('x', () => back()); const last = Date.now(); iv = setInterval(() => { left = T0 - (Date.now() - last) / 1000; if ($('tm')) $('tm').style.width = clamp(left / T0 * 100, 0, 100) + '%'; }, 100);
      document.querySelectorAll('#boltbox svg').forEach(s => { const i = +s.dataset.i; let a0 = null; const an = e => { const r = $('boltbox').getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height * P[i][1] / 100, e.clientX - r.left - r.width * P[i][0] / 100); }; s.onpointerdown = e => { e.preventDefault(); try { s.setPointerCapture(e.pointerId); } catch (_) {} a0 = an(e); }; s.onpointermove = e => { if (a0 === null || rot[i] === null) return; const a = an(e), d = wrap(a - a0), o = rot[i]; a0 = a; rot[i] += d; if (Math.floor(o) !== Math.floor(rot[i])) SND.fx('click'); s.style.transform = `rotate(${rot[i]}rad) scale(${1 + Math.abs(rot[i]) * .012})`; if (Math.abs(rot[i]) > 11) { rot[i] = null; s.style.transition = 'transform .4s,opacity .4s'; s.style.transform += ' translateY(-70px)'; s.style.opacity = 0; SND.fx('gate'); if (++n === 4) { clearInterval(iv); const l = Math.max(.1, left); setTimeout(() => { close(); done(l); }, 450); } } }; s.onpointerup = s.onpointercancel = () => a0 = null; });
    },
    back() { if (!$('panel').hidden) { if (back) { back(); return true; } return false; } if (G.mode === 'drive' || G.mode === 'race') { api.pause(); return true; } return G.mode !== 'title'; },
  };
  return api;
})();
window.nhBack = () => UI.back(); boot();
