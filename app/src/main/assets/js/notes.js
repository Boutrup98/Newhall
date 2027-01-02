// Messages on the phone while the game is closed. window.Phone is the Android side (MainActivity.java); in a browser it is not there.
// When you leave, Henry, Kit and Zoey get up to three messages planned. When you are back, the ones that were due are in the chat with their offer, and the rest are dropped
const NOTES = (() => {
  const H = 3600e3, WAIT = [4 * H, 28 * H, 76 * H], FROM = 10, TO = 21, P = () => window.Phone; let away = false;
  // never at night: a message after 21:00 or before 10:00 comes in the morning instead
  const polite = t => { const d = new Date(t), h = d.getHours(); if (h >= FROM && h < TO) return t; if (h >= TO) d.setDate(d.getDate() + 1); d.setHours(FROM, Math.floor(Math.random() * 40), 0, 0); return d.getTime(); };
  const api = {
    on: () => !!P() && G.S.notes !== false && P().allowed(),
    // The switch in Settings. The phone asks for permission when it has to
    toggle() { const S = G.S, was = api.on(); S.notes = !was; S.asked = 1; if (!was && !P().allowed()) P().ask(); },
    firstTime(any) { const S = G.S; if (!P() || !any || S.asked || S.notes === false) return; S.asked = 1; G.save(); if (!P().allowed()) P().ask(); }, // the first time you read a message
    leave() {
      if (away || !P()) return; const mine = G.S, S = mine || G.load(); if (!S) return; away = true; G.S = S; api.arrive(); S.later = []; // arrive first: something may have come in
      if (api.on()) { const now = Date.now(), cast = shuffled(S.money >= BETMIN ? ['henry', 'kit', 'zoey'] : ['henry', 'zoey']), last = { henry: S.lastOffer, kit: S.lastBet, zoey: S.lastTip };
        WAIT.forEach((w, i) => { const who = cast[i % cast.length], q = who === 'kit' ? makeBet(0, last.kit) : who === 'zoey' ? ZOEY.make(last.zoey) : makeJob(0, last.henry); last[who] = q.o.id || q.o.type || q.o.k; S.later.push({ at: polite(now + w), who, ...q }); });
        P().plan(JSON.stringify(S.later.map(q => ({ at: q.at, who: q.who, name: NAMES[q.who], text: q.text })))); }
      G.save(); if (!mine) G.S = mine;
    },
    // What was due goes into the chat: the newest from each of them, because the older offers are gone
    arrive() {
      const S = G.S, due = (S.later || []).filter(q => q.at <= Date.now()); S.later = []; for (const who of Object.keys(SLOT)) { const q = due.filter(q => q.who === who).pop(); if (!q || who === 'henry' && !CARS.list[q.o.car] || who === 'kit' && !RACES[q.o.id] || who === 'zoey' && S.dare) continue; if (S[SLOT[who][0]]) ({ henry: closeOffer, kit: closeBet, zoey: ZOEY.close })[who]('Too late'); gotMessage(who, q); }
      if (due.length) G.from = due[due.length - 1].who;
    },
    // Back in the game, also after a tap on a notification: then the chat opens
    back() {
      if (!P()) return; away = false; P().clear(); const who = P().tapped(), b = document.getElementById('nts'); if (G.S) { api.arrive(); G.save(); if (b) b.setAttribute('aria-checked', api.on()); }
      if (!SLOT[who] || G.race) return; if (G.cut && !G.cut.out) return; if (G.cut) endScene(); UI.messages(who, document.getElementById('room'));
    },
  };
  window.nhLeave = api.leave; window.nhReturn = api.back; return api;
})();
