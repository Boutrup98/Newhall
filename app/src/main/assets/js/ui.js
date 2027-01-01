// HUD, touch controls, menus, map and minigame.
'use strict';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const UI = (() => {
  // The accent colour, chosen in the settings: buttons, routes and dots, the arrows on the road and the turntable
  const THEMES = { orange: '#ff6a2b', yellow: '#ffc21a', green: '#3ecf6e', blue: '#4aa3ff', violet: '#a98bff', pink: '#ff6fa8' };
  let OR = THEMES.orange;
  let ctxF = null, tT, keys = {}, ptr = { s: 0, gas: 0, brake: 0, hand: 0, nos: 0 }, base, back = null, unit = 10, redraw = null, fadeG = null;
  const measure = () => { unit = parseFloat(getComputedStyle(document.documentElement).fontSize); if (redraw && !$('panel').hidden) redraw(); };
  const panel = (html, cls = '') => { const p = $('panel'); G.show = null; G.flat = cls.startsWith('map') || cls.startsWith('dash'); redraw = null; p.className = cls; p.innerHTML = html; p.hidden = false; api.hud(false); Object.assign(ptr, { s: 0, gas: 0, brake: 0, hand: 0, nos: 0 }); return p; };
  const open = (html, cls, onBack) => { G.mode = 'menu'; back = onBack || close; return panel(html, cls); };
  // the left column used by every menu
  const side = (top, title, sub, body, acts) => `<div class="side">${top}<h2>${esc(title)}</h2>${sub ? `<p id="sub">${sub}</p>` : ''}${body}<div class="acts">${acts}</div></div>`;
  const btn = (id, t, alt, dis) => `<button class="btn ${alt ? 'alt' : ''}" id="${id}" ${dis ? 'disabled' : ''}>${t}</button>`;
  const purse = () => `<div class="purse">${money(G.S.money)}</div>`, found = () => Math.round(G.S.edges.length / W.edges.length * 100) + '%';
  let hubSel = 0, desk = false; // true while the car system is used on the computer at home
  const go = () => api.fade(() => { close(); driveOut(); }); // out of the garage at home
  const leave = () => desk ? api.home() : close();
  const close = () => { desk = false; $('panel').hidden = true; $('panel').innerHTML = ''; back = null; redraw = null; G.show = null; G.flat = false; if (G.mode === 'menu') { G.mode = G.race ? 'race' : 'drive'; api.hud(true); } };
  const on = (id, f) => { const e = $(id); if (e) e.onclick = () => { SND.start(); SND.fx('tap'); f(e); }; };

  // Maps: thin roads on black with one glowing orange route ---------------------------
  const poly = (P, shut) => { const p = new Path2D(); P.forEach((q, i) => { const x = q.x ?? q[0], z = q.z ?? q[1]; i ? p.lineTo(x, z) : p.moveTo(x, z); }); if (shut) p.closePath(); return p; };
  const road = e => e.P2 || (e.P2 = poly(e.pts)), big = e => e.kind === 'hwy' || e.kind === 'main';
  // the island: a hint of shallow water, land, a thin shoreline and the river
  let airP = null; const airWays = () => airP = airP || MAP.AIR.ways.map(q => [poly(q.p.map(p => MAP.AIR.P(p[0], p[1]))), q.w / 2]);
  const near = {}; let landP = null; const land = g => { landP = landP || { c: (p => (p.addPath(poly(MAP.ISLE, 1)), p))(poly(MAP.coast, 1)), r: poly(MAP.river), l: poly(MAP.LAKE, 1), t: poly(MAP.TRACK.P, 1), g: poly(MAP.TRACK.gate), w: poly([RIVERSIDE.STREET.a, RIVERSIDE.STREET.b]) }; const L = (p, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(p); }; g.lineJoin = 'round'; L(landP.c, '#050608', 95); L(landP.c, '#090b0e', 60); L(landP.c, '#0f1216', 28); g.fillStyle = '#111114'; g.fill(landP.c); L(landP.c, '#4a4a54', 6); g.save(); g.clip(landP.c); L(landP.r, '#4a4a54', 52); g.restore(); L(landP.r, '#000', 46); L(landP.l, '#4a4a54', 6); g.fillStyle = '#000'; g.fill(landP.l); };
  const glow = (g, pts, w) => { const p = poly(pts); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = OR; for (const [k, a] of [[5.5, .08], [3.4, .13], [2, .25], [1, 1]]) { g.globalAlpha = a; g.lineWidth = w * k; g.stroke(p); } g.globalAlpha = 1; };
  const arrow = (g, x, y, r, h) => { g.save(); g.translate(x, y); g.rotate(h); g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * .85, r * .8); g.lineTo(-r * .4, 0); g.lineTo(-r * .85, -r * .8); g.closePath(); g.fillStyle = OR; g.fill(); g.lineWidth = r * .16; g.strokeStyle = '#0a0500'; g.stroke(); g.restore(); };
  const spotDot = (g, x, y, r, c = '#fff', e = '#0a0500') => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = r * .4; g.strokeStyle = e; g.stroke(); };
  // a place: white dot, orange when it is the goal; the dealers and homes are larger with an icon, a home that is for sale only shows while it is the goal
  const HOUSE = new Path2D('M12 3.5L2.5 11.5H5V20.5H10V15H14V20.5H19V11.5H21.5Z');
  const PUMP = new Path2D('M4 3.500Q4 2 5.500 2H12.500Q14 2 14 3.500V11H15Q17 11 17 13V17A1 1 0 0 0 19 17V9.500L16.200 6.700L17.500 5.400L20.200 8.100Q21 8.900 21 10V17A3 3 0 0 1 15 17V13H14V21H4ZM6.300 4.500V9.500H11.700V4.500Z');
  const top = L => [...L].sort((a, b) => /garage|home|gas/.test(a.k) - /garage|home|gas/.test(b.k)); // icons are drawn over the dots
  const place = (g, x, y, r, hot, k) => {
    const icon = /^(garage|home|sale|gas)$/.test(k); if (icon) r *= hot ? 1.5 : 1.75; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = hot ? OR : '#fff'; g.fill(); g.lineWidth = icon ? r * .2 : r * .4; g.strokeStyle = hot ? '#fff' : '#0a0500'; g.stroke(); if (!icon) return;
    const s = r * 1.3 / 24; g.save(); g.translate(x - 12 * s, y - 12 * s); g.scale(s, s); g.fillStyle = g.strokeStyle = hot ? '#1b0a02' : '#111315'; if (k === 'gas') g.fill(PUMP, 'evenodd'); else if (k !== 'garage') g.fill(HOUSE); else { g.lineCap = 'round'; g.lineWidth = 4.6; g.beginPath(); g.moveTo(5, 19); g.lineTo(12, 12); g.stroke(); g.lineCap = 'butt'; g.lineWidth = 4; g.beginPath(); g.arc(15.6, 8.4, 5, -.05, 4.76); g.stroke(); } g.restore();
  };
  const away = () => { const d = G.route ? MAP.length(G.route) : 0; return d < 995 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km'; }; // road distance to the place on the GPS
  const was = {}, put = (id, t) => { t = String(t); if (was[id] !== t) $(id).textContent = was[id] = t; };
  const css = h => '#' + h.toString(16).padStart(6, '0');
  function mini() {
    const g = $('mini').getContext('2d'), p = G.p, k = .8, O = 152, R = 135, cx = O, cy = O + 26, rot = -G.cam.h - Math.PI / 2, c = Math.cos(rot), s = Math.sin(rot), at = q => [cx + ((q.x - p.x) * c - (q.z - p.z) * s) * k, cy + ((q.x - p.x) * s + (q.z - p.z) * c) * k];
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 304, 304); g.translate(cx, cy); g.rotate(rot); g.scale(k, k); g.translate(-p.x, -p.z); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff';
    const E = W.edgesNear(p.x, p.z, 230); for (const b of [false, true]) { g.globalAlpha = b ? .92 : .7; g.lineWidth = (b ? 6.4 : 3.8) / k; for (const e of E) if (big(e) === b) g.stroke(road(e)); } g.globalAlpha = .7; g.lineWidth = 3.8 / k; if (Math.abs(p.x - 1572) < 230 && Math.abs(p.z - 1380) < 370) g.stroke(near.w = near.w || poly([RIVERSIDE.STREET.a, RIVERSIDE.STREET.b])); if (p.x < 900 && p.z < 860) { g.stroke(near.t = near.t || poly(MAP.TRACK.P, 1)); g.stroke(near.g = near.g || poly(MAP.TRACK.gate)); } if (p.x > 2250 && p.z < 1100) for (const [q, w] of airWays()) { g.globalAlpha = w > 9 ? .92 : .7; g.lineWidth = (w > 9 ? 6.4 : 3.8) / k; g.stroke(q); } if (p.x > 600 && p.x < 1320 && p.z > 620 && p.z < 1240) { g.fillStyle = '#6fa3b8'; g.globalAlpha = .4; g.fill(near.l = near.l || poly(MAP.LAKE, 1)); } g.globalAlpha = 1;
    const M = G.mission; if (M && M.zone) { g.fillStyle = OR + '59'; g.beginPath(); g.arc(M.zone.x, M.zone.z, M.zone.r, 0, 7); g.fill(); } if (G.race) glow(g, G.race.P.pts, 7 / k); else if (G.route) glow(g, G.route, 7 / k); g.setTransform(1, 0, 0, 1, 0, 0);
    if (!fadeG) { fadeG = g.createRadialGradient(O, O, 70, O, O, 132); fadeG.addColorStop(0, '#000'); fadeG.addColorStop(1, 'rgba(0,0,0,0)'); } g.globalCompositeOperation = 'destination-in'; g.fillStyle = fadeG; g.fillRect(0, 0, 304, 304); g.globalCompositeOperation = 'source-over'; // streets fade out towards the rim
    // every place is a dot: on the rim in its direction from the car, and inside the map once it is in view
    const pin = (q, r, hot, k) => { const [x, y] = at(q), dx = x - cx, dy = y - cy, a = dx * dx + dy * dy || 1, b = dy * (cy - O), t = Math.min(1, (-b + Math.sqrt(b * b - a * ((cy - O) ** 2 - R * R))) / a); if (k === 'gas' && !hot && t < 1) return; /* a gas station only shows once it is in view */ place(g, cx + dx * t, cy + dy * t, r, hot, k); };
    if (G.race) G.race.opp.forEach(o => { const [x, y] = at(o); if (Math.hypot(x - O, y - O) < R) spotDot(g, x, y, 9); });
    const goal = M ? M.target || (M.sig > 0 ? null : M.zone) : G.waypoint; for (const m of top(markers())) if (m.k !== 'goal' && m.k !== 'sale' && !(goal && dist(m, goal) < 2)) pin(m, 8, 0, m.k); if (goal) pin(goal, 10, 1, (markers().find(m => m.k !== 'goal' && dist(m, goal) < 2) || {}).k);
    arrow(g, cx, cy, 19, p.h + rot);
  }
  // the free part of the screen beside (or above) the menu column, in CSS pixels
  const area = () => { const w = innerWidth, h = innerHeight; return w < h ? { x: 0, y: 0, w, h: h * .46, l: 0 } : { x: unit * 31, y: 0, w: w - unit * 31, h, l: unit * 31 }; };
  // The city from above: grey buildings, darker streets. V = { s: pixels per metre, x, z: the point in the middle }
  let shades = null; const SHADE = ['#2b2b2f', '#323237', '#3a3a3f', '#434349', '#4d4d54'];
  function city(g, V, w, h, D) {
    const s = V.s, x0 = V.x - w / 2 / s, z0 = V.z - h / 2 / s, x1 = V.x + w / 2 / s, z1 = V.z + h / 2 / s; g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.setTransform(s * D, 0, 0, s * D, -x0 * s * D, -z0 * s * D); land(g);
    if (!shades) { shades = SHADE.map(() => []); for (const b of W.blocks) { const c = b.cs, n = b.sn, P = (u, v) => [b.x + c * u - n * v, b.z + n * u + c * v]; shades[Math.min(4, Math.floor(b.H / 9) + (Math.round(b.x * 7 + b.z * 3) & 1))].push([b.x, b.z, P(-b.hx, -b.hz), P(b.hx, -b.hz), P(b.hx, b.hz), P(-b.hx, b.hz)]); } }
    const seen = new Set(G.S.edges); g.lineCap = g.lineJoin = 'round'; for (const b of [false, true]) for (const e of W.edges) if (big(e) === b) { g.strokeStyle = seen.has(e.id) ? (b ? '#3c3c44' : '#303037') : b ? '#29292f' : '#1f1f24'; g.lineWidth = Math.max(e.w * 1.7, (b ? 2 : 1.1) * unit / 10 / s); g.stroke(road(e)); }
    g.strokeStyle = '#303037'; for (const [p, w] of [[landP.g, 3.4], [landP.w, 4.2], [landP.t, 5.5]]) { g.lineWidth = Math.max(w * 1.7, 1.1 * unit / 10 / s); g.stroke(p); } /* the race track looks like any other road */ for (const [p, w] of airWays()) { g.strokeStyle = w > 9 ? '#3c3c44' : '#303037'; g.lineWidth = Math.max(w * 1.7, 1.1 * unit / 10 / s); g.stroke(p); } /* and so does the runway */
    shades.forEach((L, i) => { g.fillStyle = SHADE[i]; g.beginPath(); for (const q of L) if (q[0] > x0 - 40 && q[0] < x1 + 40 && q[1] > z0 - 40 && q[1] < z1 + 40) { g.moveTo(...q[2]); g.lineTo(...q[3]); g.lineTo(...q[4]); g.lineTo(...q[5]); g.closePath(); } g.fill(); }); g.setTransform(D, 0, 0, D, 0, 0);
  }
  const dense = () => Math.min(2, devicePixelRatio || 1);
  // The boxes at the top of the map: time and weather, and a signal that fades away from the city (only for looks)
  const ray = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), n = v => v.toFixed(1); return `M${n(12 + c * 7.6)} ${n(12 + s * 7.6)}L${n(12 + c * 10)} ${n(12 + s * 10)}`; }).join(''), CLOUD = 'M7 15a4.5 4.5 0 0 1 .4-9 5.5 5.5 0 0 1 10.5 1.6A3.8 3.8 0 0 1 17.5 15z';
  const sky = n => { const k = n.toLowerCase(), g = /rain/.test(k) ? `<path d="${CLOUD}"/><path class="l" d="M8 18l-1 3M12.5 18l-1 3M17 18l-1 3"/>` : /cloud|overcast/.test(k) ? `<path d="${CLOUD}" transform="translate(0 2)"/>` : /clear/.test(k) ? '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>' : `<circle cx="12" cy="12" r="4.6"/><path class="l" d="${ray}"/>`; return `<svg viewBox="0 0 24 24" aria-hidden="true">${g}</svg>${esc(n)}`; };
  const signal = () => { const d = Math.hypot(G.p.x - 2000, G.p.z - 1350), n = d < 700 ? 4 : d < 1050 ? 3 : d < 1450 ? 2 : 1; return `<svg class="sig" viewBox="0 0 22 16" role="img" aria-label="Signal ${n} of 4">${[0, 1, 2, 3].map(i => `<rect x="${i * 6}" y="${(11 - i * 3.6).toFixed(1)}" width="4" height="${(5 + i * 3.6).toFixed(1)}" rx="1"${i < n ? '' : ' opacity=".28"'}/>`).join('')}</svg>`; };
  const VERSION = '0.42'; // the same as versionName in app/build.gradle
  const status = () => `${AUTO.avg ? Math.round(1 / AUTO.avg) + ' frames per second, g' : 'G'}raphics ${['low', 'medium', 'high'][GFX.getTier()]} ${Math.round(GFX.getQuality() * 100)}%, version ${VERSION}`;
  const GEAR = '<circle class="l" cx="12" cy="12" r="5"/><path class="l" d="' + [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = (i + .5) * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), n = v => v.toFixed(1); return `M${n(12 + c * 5.4)} ${n(12 + s * 5.4)}L${n(12 + c * 9)} ${n(12 + s * 9)}`; }).join('') + '"/>';
  const topBar = (shut, app, gps = 1) => `${app ? '<button class="round" id="bk" aria-label="Back to the car screen"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M15 9H3M8 4L3 9l5 5"/></svg></button>' : ''}<div id="tb"><div><b>${DAY.text(G.S.time)}</b><span>${sky(WX.name(G.S.time))}</span></div>${gps ? `<span>GPS${signal()}</span>` : ''}</div>${shut ? `<button class="round" id="x" aria-label="${shut}"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15"/></svg></button>` : ''}`;
  const fresh = () => ['henry', 'kit'].filter(k => { const o = G.S[k === 'kit' ? 'bet' : 'offer']; return o && !o.seen; }); // who has written something you have not seen
  function plan(c, fit, route) { // the box fit = [x0, z0, x1, z1] fills the free area beside the menu
    const A = { ...area() }, D = dense(), g = c.getContext('2d'), w = innerWidth, h = innerHeight; { const top = Math.max(0, unit * 6.4 - A.y); A.y += top; A.h -= top + unit * 6.4; } /* room for the money above and the buttons below */ c.width = w * D; c.height = h * D; const s = Math.min(A.w * .9 / (fit[2] - fit[0]), A.h * .86 / (fit[3] - fit[1])), V = { s, x: (fit[0] + fit[2]) / 2 - (A.x + A.w / 2 - w / 2) / s, z: (fit[1] + fit[3]) / 2 - (A.y + A.h / 2 - h / 2) / s }, T = q => [(q.x - V.x) * s + w / 2, (q.z - V.z) * s + h / 2];
    city(g, V, w, h, D); glow(g, route.map(q => { const t = T(q); return { x: t[0], z: t[1] }; }), unit * .45); return { g, T };
  }
  // Shared by the car select and the workshop: a car on the turntable with its numbers along the bottom
  const backBtn = '<button class="round" id="bk" aria-label="Back"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M15 9H3M8 4L3 9l5 5"/></svg></button>', arrows = what => [['prev', 'Previous '], ['next', 'Next ']].map(([id, l]) => `<button class="arr" id="${id}" aria-label="${l + what}"><svg viewBox="0 0 34 28" aria-hidden="true"><path d="M3 3l9 11-9 11"/><path d="M13 3l9 11-9 11" opacity=".6"/><path d="M23 3l9 11-9 11" opacity=".3"/></svg></button>`).join('');
  // white: the car as sold, accent colour: what its upgrades add, striped: what the next one would add. Full length: the quickest car with everything
  function bars(C, c, next = {}) {
    const e = c && c.eng || 0, t = c && c.tyre || 0, V = CARS.BEST, topAt = n => Math.round(kmh(C.top * (1 + .04 * n))) + ' km/h', bar = (name, v, max, up, add, txt = '') => `<div><p><b>${name}</b><span>${txt}</span></p><i><u style="width:${v / max * 100}%"></u><s style="width:${v * up / max * 100}%"></s>${add ? `<em style="width:${v * add / max * 100}%"></em>` : ''}</i></div>`;
    return bar('Top speed', C.top, V.top * 1.12, .04 * e, next.eng ? .04 : 0, next.eng ? `<mark>${topAt(e + 1)}</mark>` : topAt(e)) + bar('Acceleration', C.acc, V.acc * 1.36, .12 * e, next.eng ? .12 : 0) + bar('Handling', C.grip, V.grip * 1.3, .1 * t, next.tyre ? .1 : 0) + (next.nos != null ? (() => { const v = next.nos ? NOS[next.nos].t : .001, to = next.up && NOS[next.nos + 1].t; return bar('Nitrous', v, 6.6, 0, to ? to / v - 1 : 0, to ? `<mark>${to} s</mark>` : v + ' s'); })() : c ? bar('Condition', c.cond, 100, 0, next.cond ? 100 / c.cond - 1 : 0, next.cond ? '<mark>100%</mark>' : Math.round(c.cond) + '%') : '');
  }
  // pictures in the boxes: the pattern of a livery on the paint, front of the car up, and the back of a car from the side with its spoiler
  const decal = i => `<path fill="var(--body)" d="M0 0h40v40H0z"/><g fill="var(--tone)">${['', '<path d="M10 0h8v40h-8zM22 0h8v40h-8z"/>', '<path d="M7 0h11v40H7zM21 0h2.500v40H21z"/>', '<path d="M4 0h5.500v40H4zM30.500 0H36v40h-5.500zM11.500 0H13v40h-1.500zM27 0h1.500v40H27z"/>', '<path d="M0 0h40v20H0z"/>', '<path d="M0 17l20-9 20 9v3l-20-9-20 9zM0 24l20-9 20 9v5l-20-9-20 9zM0 33.500l20-9 20 9V40H0z"/>', [0, 1, 2, 3, 4].map(y => [0, 1, 2, 3, 4].map(x => { const z = 8 - y * 1.3, o = (8 - z) / 2; return (x + y) & 1 ? '' : `<path d="M${x * 8 + o} ${32 - y * 8 + o}h${z}v${z}h${-z}z"/>`; }).join('')).join('')][i]}</g>`;
  const NEONS = hex => { const g = hex === CARS.NEON[1].hex ? .5 : 1, rod = (w, c, o = 1) => `<path d="M9 25L25 9M15 31L31 15" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`; return (hex ? rod(13, hex, .1 * g) + rod(9.5, hex, .2 * g) + rod(6.5, hex, .42 * g) + rod(4, hex) + rod(1.5, '#fff', .9) : rod(4, '#4b4f57') + rod(1.3, '#6d727b')) + '<path d="M7 27l2.500-2.500M24.500 9.500L27 7M13 33l2.500-2.500M30.500 15.500L33 13" stroke="#a3a9b2" stroke-width="4.600"/>'; }; // two neon rods, lit or not
  const WINGS = ['', '', '<path d="M4 18.500l7-.9v2.700H4.800z"/>', '<path d="M3 14.500q4 3.700 11 3.200v2.600H4.800z"/>', '<path d="M3 11.500l12 1.300v1.900L3 13.700zM7.500 13.500h2.800l1.700 5.500H9z"/>', '<path d="M2 6.500h2v6H2zM3 8l14 1.800v1.700L3 10.500zM8.500 10h2.300l1.600 9H10zM15 8h2v5h-2z"/>'].map((w, i) => `<path d="M5 19.500q8-1.600 13-1.300L25 11q8-1.500 15-1.300V30h-7a6.500 6.500 0 0 0-13 0H6q-2-5-1-10.500z" fill="#666b74"/><path d="M21.500 17.800L26.300 13q6-.9 13.700-.8v5.400z" fill="#1b1d21"/><circle cx="26.500" cy="30.500" r="4.800" fill="none" stroke="#8a9098" stroke-width="2"/><g fill="var(--or)">${w}</g>`), stock = y => WINGS[1].replace('<g fill="var(--or)">', `<g fill="var(--or)"><path d="M3.500 ${y}l9 .5v1.800l-9-.5zM7 ${y + 1}h2.200V19H7z"/>`); // the spoiler a car came with, drawn at its height
  const KINDS = { Tuner: 'Tuners', SUV: 'SUVs', Luxury: 'Luxury cars' };
  const flash = () => { const f = $('fade'); f.style.transition = 'none'; f.classList.add('on'); void f.offsetWidth; f.style.transition = ''; setTimeout(() => f.classList.remove('on'), 90); }, roomShow = car => { G.show = { table: 1, rim: 0, livery: 0, spoiler: 0, ...car, a: .72, want: .72, x: .7, lo: 1, push: 0, idle: 1, hold: 0, cam: null, part: 'hub' }; turnable(); }; // the car on the right, in the same room as at the dealers
  function turnable() {
    // drag to turn the platform; it keeps rolling a little when let go, then goes back to turning by itself
    let id = null, x0 = 0, t0 = 0, v = 0; const p = $('panel'), T = G.show; p.onpointerdown = q => { if (G.show !== T || id !== null || q.target.closest('button')) return; id = q.pointerId; x0 = q.clientX; t0 = q.timeStamp; v = 0; T.hold = 1; T.push = T.idle = 0; try { p.setPointerCapture(id); } catch (_) {} };
    p.onpointermove = q => { if (q.pointerId !== id) return; const d = (x0 - q.clientX) / (unit * 25), dt = Math.max(1, q.timeStamp - t0) / 1000; x0 = q.clientX; t0 = q.timeStamp; T.a += d; v = v * .5 + clamp(d / dt, -9, 9) * .5; }; p.onpointerup = p.onpointercancel = p.onlostpointercapture = q => { if (q.pointerId !== id) return; id = null; T.hold = 0; T.push = q.timeStamp - t0 > 90 ? 0 : v; T.idle = -2; };
  }

  const api = {
    init() {
      const st = $('steer'), W0 = $('wheel'); st.onpointerdown = e => { e.preventDefault(); SND.start(); try { st.setPointerCapture(e.pointerId); } catch (_) {} const r = W0.getBoundingClientRect(), inside = e.clientX > r.left - 10 && e.clientX < r.right + 10 && e.clientY > r.top - 30; base = { id: e.pointerId, x: inside ? r.left + r.width / 2 : e.clientX }; mv(e); };
      const mv = e => { if (base && e.pointerId === base.id) ptr.s = clamp((e.clientX - base.x) / (unit * 5.4), -1, 1); }; st.onpointermove = mv; st.onpointerup = st.onpointercancel = e => { if (base && e.pointerId === base.id) { base = null; ptr.s = 0; } };
      for (const b of ['gas', 'brake', 'hand', 'nos']) { const e = $(b); e.onpointerdown = v => { v.preventDefault(); SND.start(); try { e.setPointerCapture(v.pointerId); } catch (_) {} ptr[b] = 1; e.classList.add('on'); }; e.onpointerup = e.onpointercancel = e.onlostpointercapture = () => { ptr[b] = 0; e.classList.remove('on'); }; e.oncontextmenu = v => v.preventDefault(); }
      // with your thumb on the gas you can also slide up onto the nitrous
      $('gas').addEventListener('pointermove', v => { if (!ptr.gas || $('nos').hidden) return; const up = v.clientY < $('gas').getBoundingClientRect().top - 4 ? 1 : 0; if (up !== ptr.nos) { ptr.nos = up; $('nos').classList.toggle('on', !!up); } }); for (const n of ['pointerup', 'pointercancel']) $('gas').addEventListener(n, () => { ptr.nos = 0; $('nos').classList.remove('on'); });
      measure(); addEventListener('resize', measure);
      addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
      addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (/^(Arrow|Space)/.test(e.code) && $('panel').hidden) e.preventDefault(); if (!e.repeat) { if (e.code === 'Escape') api.back(); if (e.code === 'KeyM' && G.mode === 'drive') api.map(); if (e.code === 'KeyE' || e.code === 'Enter') { if (ctxF && !$('ctx').hidden) ctxF(); } } keys[e.code] = 1; });
      addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { keys = {}; Object.assign(ptr, { s: 0, gas: 0, brake: 0, hand: 0, nos: 0 }); });
      $('bars2').onpointerdown = () => endScene();
      document.addEventListener('visibilitychange', () => { if (document.hidden) { NOTES.leave(); SND.hush(); if (G.mode === 'drive' || G.mode === 'race') api.pause(); } else { SND.wake(); NOTES.back(); } });
      on('ctx', () => ctxF && ctxF()); on('mapBtn', () => !G.race && api.map()); on('carBtn', () => !G.race && api.car()); on('msgBtn', () => !G.race && api.messages()); on('pauseBtn', () => api.pause());
    },
    pad() { const k = (a, b) => keys[a] || keys[b] ? 1 : 0; let s = ptr.s + k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'); s = clamp(s, -1, 1); const i = G.inp; i.steer = Math.sign(s) * Math.abs(s) ** 1.25; i.gas = ptr.gas || k('ArrowUp', 'KeyW'); i.brake = ptr.brake || k('ArrowDown', 'KeyS'); i.hand = ptr.hand || k('Space', 'ShiftLeft'); i.nos = ptr.nos || k('KeyN', 'ShiftRight'); $('knob').style.transform = `translateX(${s * unit * 4.6}px)`; },
    hud(v) { $('hud').hidden = !v; },
    scene(v) { $('bars2').className = v ? 'on' : ''; api.hud(!v); },
    update() {
      if ($('hud').hidden || !G.p || !G.S) return; const S = G.S, p = G.p, M = G.mission, R = G.race; mini(); put('cash', money(S.money)); const who = fresh(), nw = !R && !M && who.length > 0, pill = nw && G.pill > 0; $('carBtn').hidden = !!(R || pill); $('msgBtn').hidden = !pill; if (pill) { const n = who.includes(G.from) ? G.from : who[0], N = n === 'kit' ? 'Kit' : 'Henry', b = $('msgBtn'); if (b.lastChild.textContent !== N) { b.lastChild.textContent = N; b.setAttribute('aria-label', 'New message from ' + N); } } $('carBtn').classList.toggle('new', !!nw); // a new message shows as a bubble for a while, then as a dot on the button
      const v = Math.round(kmh(speed(p))); put('kmh', v); $('speed').querySelector('.r1').style.strokeDasharray = Math.min(100, 100 * v / kmh(p.s.top * (p.own && p.own.nos ? NOS[p.own.nos].top : 1))) /* full at the top speed of this car, with its nitrous */ + ' 200'; const c = $('cond'); c.firstElementChild.style.width = p.cond + '%'; c.classList.toggle('low', p.cond < 35); { const has = !!(p.own && p.own.nos), n = p.nos == null ? 1 : p.nos, g = $('nosG'); $('nos').hidden = !has; g.style.display = has ? '' : 'none'; if (has) { g.classList.toggle('on', !!p.nosOn); g.querySelector('.r1').style.strokeDasharray = n * 100 + ' 200'; g.setAttribute('aria-label', 'Nitrous ' + Math.round(n * 100) + '%'); $('nos').classList.toggle('dry', n < .04 || !!p.nosOut); } } { const t = p.own && !R ? tank(p.own) : -1, G2 = $('fuel'); G2.style.display = t < 0 ? 'none' : ''; if (t >= 0) { G2.classList.toggle('low', t <= .2); G2.querySelector('.r1').style.strokeDasharray = t * 100 + ' 200'; G2.setAttribute('aria-label', 'Gas ' + Math.round(t * 100) + '%'); } }
      let a = '', b = '', n = ''; const num = t => { const [x, u = ''] = t.split(' '); return `<b>${x}${u && `<small>${u}</small>`}</b>`; }; // what is going on: title, a line under it, and the time, distance or signal in the orange box
      if (R) { a = R.D.name; b = R.pos + ' of ' + (R.opp.length + 1) + (R.t > 0 ? ', ' + fmt(R.t) : ''); if (R.P.track) { a = 'Lap ' + Math.min(R.D.laps, (R.lapN || 0) + 1) + ' of ' + R.D.laps; if (R.lapShow > R.t) b = 'Lap time ' + fmt(R.lapLast); } n = num(Math.max(0, Math.round((R.P.len - p.prog) / 10) * 10) + ' m'); }
      else if (M) { a = M.title; b = M.fetch || M.phase ? 'City Motors' : M.target ? M.target.name || '' : M.sub; const s = Math.ceil(M.time);
        if (M.type === 'locate' && M.sig) { b = 'Follow the signal'; n = `<em>${[1, 2, 3, 4, 5].map(i => `<i class="${i <= M.sig ? 'on' : ''}" style="height:${i * 20}%"></i>`).join('')}</em>`; } else if (M.time !== undefined) n = num(s > 0 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : 'Late'); else if (G.route) n = num(away()); }
      else if (G.waypoint && G.route) { a = G.waypoint.name || 'Your route'; n = num(away()); }
      put('taskT', a); put('taskS', b); if (was.bars !== n) $('bars').innerHTML = was.bars = n; $('task').classList.toggle('off', !a);
      const x = context(); $('ctx').hidden = !x; $('street').hidden = !!R; if (x) { put('ctx', x.t); ctxF = x.f; }
    },
    street(n) { $('street').textContent = n; },
    toast(a, b = '') { const t = $('toast'); t.children[0].textContent = a; t.children[1].textContent = b; t.classList.toggle('tag', !b); t.classList.add('on'); $('task').classList.toggle('wait', !!G.mission && a === G.mission.title); clearTimeout(tT); tT = setTimeout(api.hush, 3200); },
    count(n) { const c = $('count'); c.textContent = n; if (n === 'Go') setTimeout(() => c.textContent === 'Go' && (c.textContent = ''), 900); },
    burst(t) { const b = $('burst'); b.textContent = t; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); },
    fade(f) { $('fade').classList.add('on'); $('burst').classList.remove('on'); api.hud(false); setTimeout(() => { $('panel').hidden = true; back = null; G.show = null; G.flat = false; f(); setTimeout(() => $('fade').classList.remove('on'), 90); }, 300); },
    title() {
      desk = false; G.mode = 'title'; const s = G.load(); api.theme(s && s.theme); panel(`<div id="title"><h1>Newhall</h1><p>Open-city driving</p><div class="acts">${s ? '<button class="btn" id="cont">Continue</button>' : ''}<button class="btn ${s ? 'alt' : ''}" id="new">New game</button></div></div>`, 'title'); on('new', () => api.fade(newGame)); on('cont', () => api.fade(resume)); back = null;
    },
    // How a job or a race ended: the text on the left and the car on the right, in the same room as at the dealers
    result({ title, rows, car, lost }, cb) {
      let gone = false; const go = f => { if (!gone) { gone = true; api.fade(f); } }; flash();
      open(purse() + side('', title, '', `<div class="list">${rows.map(([a, b]) => `<div class="kv"><span>${esc(a)}</span><span>${esc(b)}</span></div>`).join('')}</div>`, btn('ok', 'Keep driving') + btn('shop', 'Enter garage', 1)), 'pickcar hub card' + (lost ? ' lost' : ''), () => go(() => { close(); cb && cb(); }));
      roomShow(car); on('ok', () => back()); on('shop', () => go(() => { close(); setSite(W.loc.shop); api.garage(); })); // straight to City Motors
    },
    help() { setTimeout(() => api.toast('Steer left, pedals right', 'Let go of the wheel and the car lines up with the road'), 3600); setTimeout(() => G.mode === 'drive' && api.toast('The city is yours', 'Tap the small map to find races, car dealers and homes to buy'), 8600); },
    // The dealers. hub: two big words, workshop or cars; perf and look: the two sides of the workshop; cars: cars for sale
    garage(tab = 'hub', sel = 0, dir = 0) {
      const Y = atShop() ? site : W.loc.shop, SALE = CARS.forSale(Y.kind).map(k => [k, CARS.list[k].paint]), S = G.S, c = S.cars[S.cur], C = CARS.list[c.k], was = G.show && G.show.table ? G.show : null; park(); if (tab !== 'hub') hubSel = tab === 'cars' ? 1 : 0; const leave = () => { G.p.cond = c.cond; api.fade(() => { close(); driveOut(Y); }); }, hub = () => { SND.fx('tap'); api.garage('hub'); }, re = () => { const p = G.p; G.p = ownCar(p.x, p.z, p.h); G.save(); SND.fx('cash'); };
      const own = k => S.cars.some(o => o.k === k), forSale = SALE.findIndex(([k]) => !own(k)), next1 = forSale < 0 ? SALE.length - 1 : forSale, sale = i => ({ k: SALE[i][0], paint: SALE[i][1], rim: 0 }), mine = { k: c.k, paint: c.paint, rim: c.rim || 0, livery: c.livery || 0, lcol: c.lcol, spoiler: c.spoiler || 0, neon: c.neon || 0, kit: c.kit || 0 };
      // the car keeps its place and angle from page to page, so that it glides
      const show = more => { G.show = { table: 1, ...(tab === 'cars' ? sale(sel) : mine), a: was ? was.a : .72, x: was ? was.x : tab === 'hub' ? .7 : 0, lo: was ? was.lo : tab === 'hub' ? 1 : 0, push: dir * 5, idle: 1, hold: 0, cam: was ? was.cam : null, ...more }; };
      if (tab === 'hub') { // two big words; the bar marks the one you used last
        const word = (id, t, d, i) => `<button id="${id}"${i === hubSel ? ' class="on"' : ''}><b>${t}</b><span>${d}</span></button>`;
        open(`${backBtn}<h2 id="ttl">${Y.name}</h2>${purse()}<div id="words">${word('toShop', 'Workshop', 'Performance and appearance', 0)}${word('toCars', 'Cars', KINDS[Y.kind] + ' for sale', 1)}</div>`, 'pickcar hub', () => { hubSel = 0; leave(); }); show({ part: 'hub', want: .72, push: 0 });
        on('bk', () => back()); on('toShop', () => api.garage('perf')); on('toCars', () => api.garage('cars', next1)); return;
      }
      const page = (name, info, foot, n, more) => {
        open(`${backBtn}${tab === 'cars' ? `<h2 id="ttl">${KINDS[Y.kind]}</h2>` : `<div id="tabs" role="group" aria-label="Workshop">${[['perf', 'Performance'], ['look', 'Appearance']].map(([k, n]) => `<button data-t="${k}" aria-pressed="${k === tab}">${n}</button>`).join('')}</div>`}${purse()}<div id="who">${name}</div>${info ? `<div id="info">${info}</div>` : ''}${arrows(tab === 'cars' ? 'car' : 'part')}${foot}`, 'pickcar' + (tab === 'cars' ? '' : ' shop'), hub);
        show(more); turnable(); const step = d => { SND.fx('tap'); api.garage(tab, (sel + d + n) % n, d); }; on('prev', () => step(-1)); on('next', () => step(1)); on('bk', () => back());
        document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { SND.fx('tap'); if (b.dataset.t !== tab) api.garage(b.dataset.t); });
      };
      if (tab === 'perf') {
        const e = c.eng || 0, t = c.tyre || 0, ni = c.nos || 0, fix = Math.round((100 - c.cond) * 5), lvl = n => `Level ${n} of 3<span aria-hidden="true">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : i === n + 1 ? 'nx' : ''}"></i>`).join('')}</span>`;
        const [name, part, want, info, cost, buy, verb, done, next] = [['Repair', 'repair', .5, '', fix, () => c.cond = 100, 'Repair', 'Nothing to repair', { cond: 1 }], ['Engine', 'engine', .8, lvl(e), e < 3 ? 500 * (e + 1) : 0, () => c.eng = e + 1, 'Upgrade', 'Fully upgraded', { eng: 1 }], ['Tyres', 'tyre', .38, lvl(t), t < 3 ? 400 * (t + 1) : 0, () => c.tyre = t + 1, 'Upgrade', 'Fully upgraded', { tyre: 1 }], ['Nitrous', 'nos', .5, lvl(ni), ni < 3 ? 800 * (ni + 1) : 0, () => c.nos = ni + 1, ni ? 'Upgrade' : 'Install', 'Fully upgraded', { nos: ni, up: ni < 3 }]][sel];
        page(name, info, `<div id="stats">${bars(C, c, cost || part === 'nos' ? next : {})}${btn('go', cost ? verb + ', ' + money(cost) : done, 0, !cost || S.money < cost)}</div>`, 4, { part, want, push: 0 });
        on('go', () => { if (!cost || S.money < cost) return; S.money -= cost; buy(); re(); api.garage(tab, sel); });
      } else if (tab === 'look') {
        // the car shows what you tap right away; you pay when you press the button
        const fact = MODELS.ownWing[c.k], lift = CARS.byHeight(c.k), svg = (b, i) => `<svg viewBox="0 0 40 40" aria-hidden="true">${b}</svg>`, PARTS = [
          { name: 'Respray', key: 'paint', id: 'paints', of: 'Colour', list: CARS.PAINT.map(([name]) => ({ name, price: 300 })), box: i => ['', `color:${CARS.PAINT[i][1]}`], fit: 'Respray', now: 'Your colour', view: { part: 'colour', want: null } },
          { name: 'Rims', key: 'rim', id: 'rims', of: 'Rims', list: CARS.RIMS, order: CARS.RIMS.map((r, i) => i).sort((a, b) => CARS.RIMS[a].price - CARS.RIMS[b].price), box: i => ['', `background-position:${i * 100 / (CARS.RIMS.length - 1)}% 0`], fit: 'Fit rims', now: 'Fitted', view: { part: 'rims', want: .6 } },
          { name: 'Livery', key: 'livery', id: 'boxes', of: 'Livery', list: CARS.LIVERIES, box: i => [svg(decal(i))], fit: 'Paint', off: 'Remove', now: 'Your livery', view: { part: 'livery', want: null } },
          { name: 'Spoiler', key: 'spoiler', id: 'boxes', of: 'Spoilers', list: CARS.SPOILERS.map((q, i) => i ? q : { ...q, name: fact ? 'Standard' : 'None' }), order: fact ? lift : [0, 2, 3, 4, 5], box: i => [svg(i ? WINGS[i] : fact ? stock([18.5, 17.5, 15.5, 12.5, 9, 5][lift.indexOf(0)]) : WINGS[1])], fit: 'Fit spoiler', off: 'Remove', now: 'Fitted', view: { part: 'spoiler', want: -.78 } },
          { name: 'Body kit', key: 'kit', id: 'boxes', of: 'Body kits', list: CARS.KITS, order: [0, 1, 2, 4, 3], box: i => ['', `background:url(img/kits.webp) ${i * 25}% 0/500% 100%`], fit: 'Fit kit', off: 'Remove', now: 'Fitted', view: { part: 'kit', want: .6 } },
          { name: 'Neon', key: 'neon', id: 'boxes', of: 'Colour of the neon', list: CARS.NEON, box: i => [svg(NEONS(CARS.NEON[i].hex))], fit: 'Fit neon', off: 'Remove', now: 'Fitted', view: { part: 'neon', want: .6 } },
        ], Q = PARTS[sel], key = Q.key, L = Q.list, isL = key === 'livery', none = i => L[i].name === 'None'; let at = mine[key], tone = CARS.second(c.paint, c.lcol);
        page(Q.name, ' ', `${isL ? `<div id="tone" role="group" aria-label="Colour of the livery">${CARS.PAINT.map(([n, h], i) => i === c.paint ? '' : `<button data-c="${i}" aria-label="${n}" style="color:${h}"></button>`).join('')}</div>` : ''}<div id="${Q.id}" role="group" aria-label="${Q.of}">${(Q.order || L.map((r, i) => i)).map(i => { const [h, st = ''] = Q.box(i); return `<button data-i="${i}" aria-label="${L[i].name}" style="${st}">${h}</button>`; }).join('')}</div>` + btn('go', ''), PARTS.length, { ...Q.view, push: 0 });
        const same = () => at === mine[key] && (!isL || !at || tone === CARS.second(c.paint, c.lcol)), pick = i => { at = i; G.show[key] = i; if (isL) { G.show.lcol = tone; $('tone').hidden = !i; document.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.c === tone)); $('panel').style.setProperty('--tone', CARS.PAINT[tone][1]); $('panel').style.setProperty('--body', CARS.PAINT[c.paint][1]); } const cur = same(), g = $('go'), p = L[i].price; document.querySelectorAll('[data-i]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === i)); $('info').textContent = L[i].name; g.textContent = cur ? (none(i) && Q.off ? 'Nothing fitted' : Q.now) : none(i) ? Q.off + (p ? ', ' + money(p) : '') : Q.fit + ', ' + money(p); g.disabled = cur || S.money < p; };
        document.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { SND.fx('tap'); pick(+b.dataset.i); }); document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { SND.fx('tap'); tone = +b.dataset.c; pick(at); }); pick(at);
        on('go', () => { if (same() || S.money < L[at].price) return; S.money -= L[at].price; c[key] = at; if (isL) c.lcol = tone; re(); api.garage(tab, sel); });
      } else {
        const { k, paint } = sale(sel), q = CARS.list[k], pr = q.price; for (const d of [1, -1]) CARS.fetch(sale((sel + d + SALE.length) % SALE.length).k, true); CARS.fetch(k); // the neighbours are built ahead
        const room = spaces() - S.cars.length, full = room < 1; page(q.name, full ? 'Parking full' : `${S.cars.length} of ${spaces()} parked`, `<div id="stats">${bars(q)}${btn('go', own(k) ? 'Owned' : full ? 'No parking space' : 'Buy, ' + money(pr), 0, own(k) || full || S.money < pr)}</div>`, SALE.length, {});
        on('go', () => { if (S.money < pr || own(k) || full) return; S.money -= pr; const n = { k, paint, cond: 100 }; S.cars.push(n); S.cur = S.cars.length - 1; post('New car, ' + CARS.list[k].name, gain(80)); re(); api.garage(tab, sel); });
      }
    },
    // A home: couch to sleep, computer for the cars, door to the street. The picture follows the time and the weather
    home() {
      desk = false; park(); const S = G.S, i = site && site.home >= 0 ? site.home : S.at, H = HOMES[i], h = S.time, light = h < 5.5 || h >= 20.5 ? 'night' : WX.name(h) === 'Rain' ? 'rain' : h < 9.5 ? 'morning' : h < 16.5 ? 'day' : 'evening';
      // a name stands over the door and the couch and under the desk
      const spot = (id, n, [x, y, w, t], X, Y) => `<button class="spot" id="${id}" style="left:${x}%;top:${y}%;width:${w}%;height:${t}%"><span style="left:${X}%;top:${Y}%">${n}</span></button>`, room = `<img src="img/${H.pic}-${light}.webp" alt="The living room">`;
      open(`<div id="room">${room}<svg viewBox="0 0 1920 888" aria-hidden="true"><path d="${H.line}"/></svg>${spot('door', 'Go out', H.spots.door, 50, -5)}${spot('couch', 'Sleep', H.spots.couch, 9, -3)}${spot('desk', 'Computer', H.spots.desk, 66, 103)}</div>` + topBar('', 0, 0) + purse() + `<h2 id="ttl">${H.name}</h2>`, 'dash room', api.out);
      on('door', api.out); on('desk', () => { desk = true; api.car(); }); on('couch', () => api.fade(() => { S.time = DAY.isDay(h) ? 22 : 7; G.save(); api.home(); })); // by day you sleep until night, by night until morning
    },
    // On the way out you choose a car, if you have more than one
    out() { if (G.S.cars.length < 2) go(); else { desk = false; api.cars(); } },
    cars(sel = G.S.cur, dir = 0, a = .62, ask = false) { // ask: the car stands there while you decide to sell it
      const S = G.S, n = S.cars.length, c = S.cars[sel], C = CARS.list[c.k], step = d => { SND.fx('tap'); api.cars((sel + d + n) % n, d, G.show.a); };
      open(`${backBtn}<h2 id="ttl">Garage car select</h2>${purse()}<div id="who">${C.name}</div>${n > 1 && !ask ? arrows('car') : ''}${ask ? `<div id="ask"><p><b>Sell for ${money(worth(c))}?</b></p>${btn('keep', 'Keep it', 1)}${btn('sell', 'Sell')}</div>` : `${n > 1 ? btn('sell', 'Sell, ' + money(worth(c)), 1) : ''}<div id="stats">${bars(C, c)}${btn('go', 'Drive')}</div>`}`, 'pickcar', ask ? () => api.cars(sel, 0, G.show.a) : () => api.home());
      G.show = { table: 1, k: c.k, paint: c.paint, rim: c.rim || 0, livery: c.livery, lcol: c.lcol, spoiler: c.spoiler, neon: c.neon, kit: c.kit, a, push: dir * 5, idle: 1, hold: 0 }; turnable(); on('prev', () => step(-1)); on('next', () => step(1)); on('bk', () => back());
      on('keep', () => back()); on('sell', () => {
        if (!ask) return api.cars(sel, 0, G.show.a, true); if (n < 2) return; S.money += worth(c); S.cars.splice(sel, 1); if (sel < S.cur) S.cur--; else if (sel === S.cur) { S.cur = Math.min(sel, n - 2); const p = G.p; G.p = ownCar(p.x, p.z, p.h); }
        G.save(); SND.fx('cash'); api.cars(Math.min(sel, n - 2), 1, G.show.a);
      });
      on('go', () => { S.cur = sel; const p = G.p; G.p = ownCar(p.x, p.z, p.h); G.save(); go(); });
    },
    race(id, bet) { // bet: a high stakes race that Kit wrote about
      const D = RACES[id], S = G.S, P = raceRoute(D), kv = (a, b) => `<div class="kv"><span>${a}</span><span>${b}</span></div>`;
      open('<canvas id="map"></canvas>' + purse() + side('', D.name, '', `<div class="list">${kv('Distance', (P.len / 1000).toFixed(1) + ' km')}${D.laps > 1 ? kv('Laps', D.laps) : ''}${kv(lapName(id), S.laps && S.laps[id] ? fmt(S.laps[id]) : 'None yet')}${kv('Rivals', rivals(id, bet).opp.length)}${bet ? kv('Stake', money(bet.stake)) : ''}${kv('Prize', bet ? money(bet.pot) : money(racePrize(id)))}</div>`, btn('go', 'Race', 0, bet && S.money < bet.stake) + btn('x', 'Not now', 1)), 'map card');
      const X = P.pts.map(q => q.x), Z = P.pts.map(q => q.z); redraw = () => { const { g, T } = plan($('map'), [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)], P.pts), e = T(P.pts[P.pts.length - 1]), a = P.track ? e : T(P.pts[0]), r = unit * .75, tag = (q, n) => { g.font = `600 ${unit * 1.4}px "Instrument Sans",sans-serif`; const w = g.measureText(n).width + unit * 2; const x = q[0] + unit * 1.8 + w > innerWidth ? q[0] - unit * 1.8 - w : q[0] + unit * 1.8; g.fillStyle = '#fff'; g.fillRect(x, q[1] - unit * 1.3, w, unit * 2.6); g.fillStyle = '#111315'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(n, x + unit, q[1] + 1); }; if (Math.hypot(a[0] - e[0], a[1] - e[1]) > unit * 4) { place(g, ...e, r); tag(e, 'Finish'); } place(g, ...a, unit * .95, 1); tag(a, 'Start'); }; redraw();
      on('x', close); on('go', () => { park(); begin(id, bet && { stake: bet.stake, pot: bet.pot }); });
    },
    // The pause button and the phone's back button open the settings app
    pause() { api.settings(close); },
    messages(who) {
      const S = G.S, NEW = fresh(), CH = { henry: { name: 'Henry', job: 'City Motors', log: S.chat || [], O: S.offer, none: 'No messages yet. Henry writes when he has work for you.', yes: 'On my way', reply: answer }, kit: { name: 'Kit', job: 'High stakes races', log: S.kit || [], O: S.bet, none: 'No messages yet. Kit writes about high stakes races when you have some money.', yes: "I'm in", reply: answerBet } };
      who = who || (NEW.includes(G.from) ? G.from : NEW[0]) || G.chat || 'henry'; G.chat = who; const P = CH[who], C = P.log, O = P.O, ask = O && !G.mission; if (O) O.seen = true; let t = '';
      const side = Object.keys(CH).map(k => { const p = CH[k], l = p.log[p.log.length - 1], n = k !== who && NEW.includes(k); return `<button id="c-${k}" class="${k === who ? 'on' : ''}" aria-current="${k === who}"><i class="${k}" aria-hidden="true">${p.name[0]}</i><b>${p.name}</b><time>${n ? '<em aria-label="New message"></em>' : ''}${l ? l.t : ''}</time><span>${l ? (l.me ? 'You: ' : '') + esc(l.text) : p.job}</span></button>`; }).join('');
      const row = c => { const w = c.t !== t && !c.me ? `<time>${t = c.t}</time>` : ''; return w + (c.me ? `<p class="me">${esc(c.text)}</p>` : `<div class="hy"><i class="${who}" aria-hidden="true">${P.name[0]}</i><div>${esc(c.text)}${c.job ? `<dl class="${c.open ? '' : 'past'}"><dt>${esc(c.job)}</dt><dd>${money(c.pay)}</dd><span>${esc(c.st === 'Too late' ? who === 'kit' ? 'This race is over' : 'This job is gone' : c.info)}</span></dl>` : ''}</div></div>`); };
      open(topBar('Close messages', 1) + `<h2 id="ttl">Messages</h2><nav id="people" aria-label="Chats">${side}</nav><div id="chat" class="${ask ? 'ask' : ''}">${C.map(row).join('') || `<p class="none">${P.none}</p>`}</div>${ask ? `<div id="reply">${btn('yes', P.yes, 0, who === 'kit' && S.money < O.stake)}${btn('no', 'Not now', 1)}</div>` : ''}`, 'dash', () => api.car());
      const c = $('chat'); c.scrollTop = c.scrollHeight; for (const k in CH) on('c-' + k, () => { SND.fx('tap'); api.messages(k); }); on('bk', () => api.car()); on('x', leave); on('no', () => { SND.fx('tap'); P.reply(false); api.messages(who); }); NOTES.firstTime(C.length); on('yes', () => { P.reply(true); desk ? (api.hush(), api.out()) : close(); });
    },
    hush() { $('toast').classList.remove('on'); $('task').classList.remove('wait'); },
    theme(k) {
      OR = THEMES[k] || THEMES.orange; const n = parseInt(OR.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255], css = document.documentElement.style; css.setProperty('--or', OR); css.setProperty('--orc', c.join()); css.setProperty('--on', OR === THEMES.orange ? '#1b0a02' : '#0c0d10');
      G.hot = c.map(v => (v /= 255, v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); CARS.accent(n, G.hot);
    },
    settings(onBack) {
      const S = G.S, R = G.race, M = ['auto', 'low', 'medium', 'high'], name = m => m[0].toUpperCase() + m.slice(1), sw = (id, n, on) => `<button class="set" id="${id}" role="switch" aria-checked="${on}"><span>${n}</span><i></i></button>`, keep = () => { SND.set(S.sound, S.music); const y = $('sets').scrollTop; G.save(); api.settings(onBack); $('sets').scrollTop = y; };
      open(topBar('Close settings', !R) + `<h2 id="ttl">Settings</h2><div id="sets">${sw('snd', 'Sound', S.sound)}${sw('mus', 'Music', S.music)}${window.Phone ? sw('nts', 'Notifications', NOTES.on()) : ''}<div class="set"><span>Difficulty</span><div role="group" aria-label="Difficulty">${Object.keys(LEVELS).map(k => `<button id="d-${k}" aria-pressed="${level() === LEVELS[k]}">${LEVELS[k].name}</button>`).join('')}</div></div><div class="set"><span>Graphics</span><div role="group" aria-label="Graphics">${M.map(m => `<button id="g-${m}" aria-pressed="${AUTO.mode === m}">${name(m)}</button>`).join('')}</div></div><div class="set"><span>Theme</span><div id="theme" role="group" aria-label="Theme">${Object.keys(THEMES).map(k => `<button id="t-${k}" aria-label="${name(k)}" aria-pressed="${(S.theme || 'orange') === k}" style="color:${THEMES[k]}"></button>`).join('')}</div></div><div id="more">${R || G.mission ? btn('quit', R ? 'Leave race' : G.mission.type === 'bet' ? 'Skip this race' : 'Drop this job', 1) : ''}${btn('ts', 'Title screen', 1)}<p>${status()}</p></div></div>`, 'dash', onBack || (() => api.car()));
      on('bk', () => api.car()); on('x', leave); on('nts', () => { NOTES.toggle(); keep(); }); on('snd', () => { S.sound = !S.sound; keep(); }); on('mus', () => { S.music = !S.music; keep(); }); for (const k in LEVELS) on('d-' + k, () => { S.level = k; keep(); }); for (const m of M) on('g-' + m, () => { AUTO.set(m); keep(); }); for (const k in THEMES) on('t-' + k, () => { S.theme = k; api.theme(k); keep(); });
      on('quit', () => { close(); if (R) endRace(false); else if (G.mission.type === 'bet') dropBet(); else failJob('You dropped it'); }); on('ts', () => { park(); if (R && R.bet && !R.go) S.money += R.bet.stake; G.save(); G.race = null; G.mission = null; G.bars = []; G.wrecks = []; G.route = G.lane = null; api.count(''); api.title(); });
    },
    // The car's own screen; each app is an icon here
    car() {
      const apps = [['gps', 'GPS', '<path d="M12 3l7 17-7-4-7 4z"/>', () => api.map(() => api.car())], ['messages', 'Messages', '<path d="M5 3h14a3 3 0 013 3v8a3 3 0 01-3 3h-7l-5 4.500V17H5a3 3 0 01-3-3V6a3 3 0 013-3z"/>', () => api.messages()], ['grid', 'Social', '<path fill-rule="evenodd" d="M9.200 3H12L11.300 7.600H15.600L16.300 3H19.100L18.400 7.600H21.500V10.300H18L17.500 13.700H20.700V16.400H17.100L16.400 21H13.600L14.300 16.400H10L9.300 21H6.500L7.200 16.400H3.500V13.700H7.600L8.100 10.300H4.300V7.600H8.500ZM10.900 10.300L10.400 13.700H14.700L15.200 10.300Z"/>', () => api.grid()], ['homes', 'Homes', '<path d="M12 3.500L2.500 11.500H5V20.500H10V15H14V20.500H19V11.500H21.500Z"/>', () => api.homes()], ['settings', 'Settings', GEAR, () => api.settings()]];
      open(topBar('Close the car screen') + `<div id="apps">${apps.map(([id, n, p]) => `<button id="app-${id}"><i><svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>${id === 'messages' && fresh().length ? `<b aria-label="${fresh().length} new">${fresh().length}</b>` : ''}</i>${n}</button>`).join('')}</div>`, 'dash', desk ? () => api.home() : null); on('x', leave); for (const a of apps) on('app-' + a[0], a[3]);
    },
    // The homes app: every home in a list, and a large picture of the one you look at. You can buy from anywhere
    homes(at = HOMES.findIndex((_, i) => !owns(i))) {
      const S = G.S, up = t => t[0].toUpperCase() + t.slice(1); let i = Math.max(0, at), inside = false;
      open(topBar('Close homes', 1, 0) + purse() + `<h2 id="ttl">Homes</h2><nav id="hlist" aria-label="Homes">${HOMES.map((H, k) => `<button id="h-${k}"><i style="background-position:${k / (HOMES.length - 1) * 100}% 0"></i><b>${H.name}</b><span></span></button>`).join('')}</nav><div id="hone"><div id="hpic"><img alt=""><div role="group" aria-label="Picture"><button id="outs">Outside</button><button id="ins">Inside</button></div></div><div id="hbuy"></div></div>`, 'dash homes', () => api.car());
      const show = () => {
        const H = HOMES[i], mine = owns(i), here = desk && site === W.loc.homes[i], poor = S.money < H.price, img = document.querySelector('#hpic img'), src = `img/${inside ? H.pic + '-day' : 'out-' + H.pic}.webp`;
        if (img.getAttribute('src') !== src) img.src = src; img.alt = H.name + (inside ? ', the living room' : ', from the outside'); $('outs').setAttribute('aria-pressed', !inside); $('ins').setAttribute('aria-pressed', inside); document.querySelector('.purse').textContent = money(S.money);
        HOMES.forEach((h, k) => { const b = $('h-' + k); b.className = k === i ? 'on' : ''; b.setAttribute('aria-current', k === i); b.lastChild.textContent = owns(k) ? 'Owned' : money(h.price); });
        $('hbuy').innerHTML = `<div><b>${H.name}</b><p>${up(H.where)}</p><p><em aria-hidden="true">P</em>${mine ? H.cars.length + ' of your ' + spaces() : H.cars.length} parking spaces</p></div>${G.mission ? '' : btn('where', 'Show on map', 1)}${mine ? here ? btn('go', 'You are here', 0, 1) : G.mission ? btn('go', 'Owned', 0, 1) : btn('go', 'Drive there') : btn('go', 'Buy for ' + money(H.price), 0, poor)}`;
        const route = () => { const Y = W.loc.homes[i]; G.waypoint = { x: Y.x, z: Y.z, name: Y.name }; G.route = W.gps(G.p.x, G.p.z, Y.x, Y.z); G.lane = null; };
        on('where', () => { route(); api.map(() => api.homes(i)); });
        on('go', () => { if (mine) { route(); return desk ? api.out() : close(); } if (S.money < H.price) return; S.money -= H.price; S.homes.push(i); post('New home, ' + H.name, gain(200), `img/out-${H.pic}.webp`); G.save(); SND.fx('cash'); show(); });
      };
      HOMES.forEach((_, k) => on('h-' + k, () => { i = k; show(); })); on('outs', () => { inside = false; show(); }); on('ins', () => { inside = true; show(); }); on('bk', () => api.car()); on('x', leave); show(); $('h-' + i).scrollIntoView({ block: 'center' });
    },
    // The map fills the page: drag to move, pinch to zoom, tap a place or a street to set a route
    map(onBack) {
      const M = G.mission, L = M ? [] : markers(), w = () => innerWidth, h = () => innerHeight, prize = m => ({ garage: m.sells, home: 'your home', sale: m.k === 'sale' && money(HOMES[m.home].price) })[m.k] || 'prize ' + money(racePrize(m.k)), B = [120, -190, 2880, 2360];
      open(`<canvas id="map" aria-label="Map of Newhall"></canvas>${topBar('Close the map', 1)}<button class="round" id="me" aria-label="Show my car"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 2l5.5 13.5L9 12.3l-5.5 3.2z"/></svg></button><div id="pick"></div>`, 'map', onBack);
      const c = $('map'), g = c.getContext('2d'), V = { s: 1, x: G.p.x, z: G.p.z }, least = () => Math.min(h() * .94 / (B[3] - B[1]), w() * .96 / (B[2] - B[0])), most = 2.6; let tile = null, wait = 0;
      const T = q => [(q.x - V.x) * V.s + w() / 2, (q.z - V.z) * V.s + h() / 2], at = (x, y) => ({ x: (x - w() / 2) / V.s + V.x, z: (y - h() / 2) / V.s + V.z });
      const hold = () => { V.s = clamp(V.s, least(), most); V.x = clamp(V.x, B[0], B[2]); V.z = clamp(V.z, B[1], B[3]); };
      const fit = P => { const top = unit * 8, low = $('pick').offsetHeight + unit * 5, X = P.map(q => q.x), Z = P.map(q => q.z), a = Math.min(...X), b = Math.max(...X), d = Math.min(...Z), e = Math.max(...Z); V.s = Math.min(w() * .7 / Math.max(300, b - a), (h() - top - low) / Math.max(200, e - d), 1.2); V.x = (a + b) / 2; V.z = (d + e) / 2 + (low - top) / 2 / V.s; hold(); };
      // the city is drawn once on a larger sheet that slides and stretches with the fingers, and drawn again when it runs out or gets blurry
      const sheetNow = sharp => { const D = dense(), W2 = w() * 1.5, H2 = h() * 1.5, k = tile ? V.s / tile.s : 0; if (tile && k > .66 && k < 1.7 && !(sharp && Math.abs(k - 1) > .01) && Math.abs(V.x - tile.x) * V.s + w() / 2 <= tile.w * k / 2 && Math.abs(V.z - tile.z) * V.s + h() / 2 <= tile.h * k / 2) return; const C = tile ? tile.c : document.createElement('canvas'); if (C.width !== Math.round(W2 * D) || C.height !== Math.round(H2 * D)) { C.width = Math.round(W2 * D); C.height = Math.round(H2 * D); } tile = { c: C, w: W2, h: H2, ...V }; city(C.getContext('2d'), V, W2, H2, D); };
      const paint = sharp => {
        if (!c.isConnected) return; const D = dense(), u = unit; if (c.width !== Math.round(w() * D) || c.height !== Math.round(h() * D)) { c.width = Math.round(w() * D); c.height = Math.round(h() * D); } sheetNow(sharp); const k = V.s / tile.s, o = T(tile); g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, w(), h()); g.drawImage(tile.c, o[0] - tile.w * k / 2, o[1] - tile.h * k / 2, tile.w * k, tile.h * k);
        g.textAlign = 'center'; g.textBaseline = 'middle'; const far = V.s < h() / 1350; /* zoomed far out: only the signs, no names */ if (V.s < .55 && !far) { g.font = `500 ${u * 2}px "Instrument Sans",sans-serif`; g.fillStyle = 'rgba(255,255,255,.5)'; for (const [t, x, z] of [['City', 2110, 1090], ['Port', 1600, 2205], ['Residential', 960, 1640], ['Upstate', 1000, 700]]) g.fillText(t, ...T({ x, z })); }
        if (G.route) glow(g, G.route.map(q => { const t = T(q); return { x: t[0], z: t[1] }; }), u * .45); if (M && M.zone) { const q = T(M.zone); g.fillStyle = OR + '66'; g.beginPath(); g.arc(q[0], q[1], M.zone.r * V.s, 0, 7); g.fill(); }
        const used = [], F = G.waypoint; for (const m of top(M ? markers() : L)) { const q = T(m), hot = m.k === 'goal' || (F && dist(m, F) < 2); if ((m.k === 'sale' && !hot) || q[0] < -200 || q[1] < -30 || q[0] > w() + 200 || q[1] > h() + 30) continue; place(g, ...q, u * (hot ? .95 : .75), hot, m.k); if (m.label) used.push({ m, q, hot }); }
        // names: the most important first, on the side (or above or below) where they cover nothing
        const box = []; g.font = `600 ${u * 1.4}px "Instrument Sans",sans-serif`; g.textAlign = 'left';
        for (const { m, q, hot } of used.reverse().sort((a, b) => b.hot - a.hot)) {
          if (m.k === 'gas' || far && !hot) continue; // the pump says enough, but no other name may cover it
          const wd = g.measureText(m.label).width + u * 1.6, r = u * 1.8, free = ([x, y]) => x > u && x + wd < w() - u && !box.some(b => x < b[0] + b[2] && b[0] < x + wd && Math.abs(y - b[1]) < u * 2.6) && !used.some(o => o.m !== m && o.q[0] > x - u && o.q[0] < x + wd + u && Math.abs(y - o.q[1]) < u * 2);
          const at = [[q[0] + r, q[1]], [q[0] - r - wd, q[1]], [q[0] - wd / 2, q[1] - u * 3], [q[0] - wd / 2, q[1] + u * 3]].find(free) || (hot ? [q[0] + r, q[1]] : null); if (!at) continue;
          box.push([...at, wd]); g.fillStyle = hot ? '#fff' : 'rgba(17,19,21,.88)'; g.fillRect(at[0], at[1] - u * 1.25, wd, u * 2.5); g.fillStyle = hot ? '#111315' : '#fff'; g.fillText(m.label, at[0] + u * .8, at[1] + 1);
        }
        if (F && !L.some(m => dist(m, F) < 2)) place(g, ...T(F), u * .95, 1); arrow(g, ...T(G.p), u * 1.5, G.p.h);
      };
      const soon = () => { if (!wait) { wait = 1; requestAnimationFrame(() => { wait = 0; paint(); }); } };
      const info = () => {
        const F = G.waypoint, m = F && L.find(m => dist(m, F) < 2), a = M ? M.title : F ? F.name || 'Your route' : found() + ' of Newhall found, ' + G.S.ramps.length + ' of ' + W.ramps.length + ' jumps', b = M ? esc(M.sub) + (G.route ? ', ' + away() + ' away' : '') : F ? away() + ' away' + (m && m.k !== 'gas' ? ', ' + prize(m) : '') : 'Tap a place or a street to set a route';
        $('pick').innerHTML = `<b>${esc(a)}</b><span>${b}</span>${F && !M ? `<div class="acts">${btn('go', 'Drive there')}${btn('clr', 'Clear', 1)}</div>` : ''}`; on('go', () => desk ? api.out() : close()); on('clr', () => set(null));
      };
      const set = t => { G.waypoint = t; G.route = t ? W.gps(G.p.x, G.p.z, t.x, t.z) : null; G.lane = null; info(); paint(); };
      const tap = (x, y) => { if (M) return; const q = at(x, y), m = L.filter(m => m.k !== 'sale' && dist(m, q) * V.s < unit * 3).sort((a, b) => dist(a, q) - dist(b, q))[0], n = W.nearestEdge(q.x, q.z); if (!m && n.d * V.s > unit * 6) return; SND.fx('click'); set(m ? { x: m.x, z: m.z, name: m.label } : { x: n.x, z: n.z, name: n.e.name }); };
      const F = new Map(); let moved = 0; const mid = () => { const P = [...F.values()], a = P[0], b = P[1] || a; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
      c.onpointerdown = e => { e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch (_) {} if (!F.size) moved = 0; else moved = 99; F.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
      c.onpointermove = e => { const f = F.get(e.pointerId); if (!f) return; const a = mid(); moved += Math.hypot(e.clientX - f.x, e.clientY - f.y); f.x = e.clientX; f.y = e.clientY; const b = mid(); if (moved < 9) return; const q = at(a.x, a.y); if (F.size > 1 && a.d > 10) V.s = clamp(V.s * b.d / a.d, least(), most); V.x = q.x - (b.x - w() / 2) / V.s; V.z = q.z - (b.y - h() / 2) / V.s; hold(); soon(); };
      c.onpointerup = c.onpointercancel = e => { if (!F.delete(e.pointerId)) return; if (F.size) return; if (moved < 9 && e.type === 'pointerup') tap(e.clientX, e.clientY); else paint(1); };
      c.onwheel = e => { e.preventDefault(); const q = at(e.clientX, e.clientY); V.s = clamp(V.s * Math.exp(-e.deltaY * .0015), least(), most); V.x = q.x - (e.clientX - w() / 2) / V.s; V.z = q.z - (e.clientY - h() / 2) / V.s; hold(); soon(); };
      info(); if (G.route) fit([G.p, ...G.route]); else { V.s = h() / 900; hold(); } redraw = () => { hold(); paint(1); }; paint(); on('bk', () => onBack ? onBack() : api.car()); on('x', leave); on('me', () => { V.x = G.p.x; V.z = G.p.z; V.s = Math.max(V.s, h() / 700); hold(); paint(1); });
    },
    // Social: your followers, what they do for your pay, and your posts
    grid() {
      const S = G.S, i = fanStep(), next = FANS[i + 1], n = S.fans, big = n < 10000 ? n.toLocaleString('en-US') : (Math.floor(n / 100) / 10).toFixed(n < 100000 ? 1 : 0) + 'k', pc = v => '+' + Math.round(v * 100) + '%';
      open(topBar('Close Social', 1) + `<h2 id="ttl">Social</h2><div id="feed" tabindex="0" aria-label="Your posts"><div class="nums"><div><b>${big}</b><span>followers</span></div><div class="pay"><b>${pc(FANS[i][1])}</b><span>race and job pay</span>${next ? `<small>${pc(next[1])} at ${next[0].toLocaleString('en-US')}</small>` : ''}</div></div>${S.posts.map(q => `<article><i role="img" aria-label="Photo"${picOf(q) ? ` style="background-image:url(${picOf(q)})"` : ''}></i><p><b>${esc(q.t)}</b><span>${q.likes.toLocaleString('en-US')} likes</span></p><em>${signed(q.n)}</em></article>`).join('') || '<p class="none">Win a race to get followers</p>'}</div>`, 'dash', () => api.car()); on('bk', () => api.car()); on('x', leave);
    },
    // The lost car is locked: type the four numbers that Henry sends. lock: { code, left }, car: what G.show draws; done gets how much of the time was left, 0-1
    keypad(lock, car, done) {
      let typed = '', busy = false, iv; const T0 = 15, end = f => { clearInterval(iv); api.fade(f); };
      flash(); open(`<h2 id="lockT">Unlock the car</h2><div id="ttl"><span>Henry</span>The code is ${lock.code}</div><b id="lockC"></b><div id="slots" aria-live="polite">${'<i></i>'.repeat(4)}</div><div id="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button data-n="" class="wide">Delete</button></div><div id="ask">${btn('x', 'Leave it', 1)}</div>`, 'pickcar hub', () => { if (!busy) { busy = true; end(close); } });
      roomShow(car); on('x', () => back()); const box = $('slots'), put4 = () => [...box.children].forEach((e, i) => { e.textContent = typed[i] || ''; e.className = i === typed.length ? 'now' : ''; }), clock = () => { const s = Math.ceil(lock.left), e = $('lockC'); if (e) e.textContent = '0:' + String(s).padStart(2, '0'); };
      if (lock.left === undefined) lock.left = T0; put4(); clock(); iv = setInterval(() => { if (!$('keys')) return clearInterval(iv); if (!document.hidden) lock.left = Math.max(0, lock.left - .1); clock(); }, 100);
      for (const k of $('keys').children) k.onclick = () => {
        if (busy) return; SND.fx('click'); if (!k.dataset.n) typed = typed.slice(0, -1); else if (typed.length < 4) typed += k.dataset.n; put4(); if (typed.length < 4) return; busy = true;
        if (typed === lock.code) { clearInterval(iv); box.className = 'yes'; SND.fx('gate'); setTimeout(() => api.fade(() => { close(); done(lock.left / T0); }), 600); } else { box.className = 'no'; SND.fx('lose'); setTimeout(() => { typed = ''; busy = false; box.className = ''; if ($('keys')) put4(); }, 600); }
      };
    },
    back() { if (!$('panel').hidden) { if (back) { back(); return true; } return false; } if (G.cut) { endScene(); return true; } if (G.mode === 'drive' || G.mode === 'race') { api.pause(); return true; } return G.mode !== 'title'; },
  };
  return api;
})();
window.nhBack = () => UI.back(); boot();
