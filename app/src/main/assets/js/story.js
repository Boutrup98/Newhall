// Characters (painted in SVG) and every scene of dialogue.
'use strict';
const CAST = {
  kit: { name: 'Kit', skin: '#a86b47', hair: 'curly', hc: '#241820', jacket: '#23424a', extra: 'phones' },
  jason: { name: 'Jason', skin: '#e6b896', hair: 'slick', hc: '#b98f4a', jacket: '#c9c4bd', extra: 'collar' },
  henry: { name: 'Henry', skin: '#e3a883', hair: 'cap', hc: '#8d8798', jacket: '#6e5330', extra: 'tash' },
  pete: { name: 'Pete', skin: '#e9b896', hair: 'slick', hc: '#cfcad8', jacket: '#2b2440', extra: 'tie' },
  benny: { name: 'Benny "Brakes"', skin: '#6e4230', hair: 'afro', hc: '#1c1218', jacket: '#9c4a1e', extra: '' },
  rider: { name: 'Racer', skin: '#d09a70', hair: 'helmet', hc: '#a01c26', jacket: '#22365e', extra: '' },
};
const HAIRS = ['short', 'curly', 'long', 'bun', 'buzz', 'cap'], SKINS = ['#e6b896', '#cc9470', '#9c6444', '#643c2c'], JACKETS = ['#8c1f28', '#a8792a', '#27457f', '#4b2f70', '#2c4f3f', '#1f2026'], HAIRC = ['#1b1416', '#4a2a1a', '#b98f4a', '#8a3322', '#8d8f98'];
const mixc = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
let bustN = 0;
function bust(c, mood = '') {
  const u = 'b' + bustN++, sk = c.skin, dk = mixc(sk, '#2a0d1c', .62), md = mixc(sk, '#5a2430', .32), lt = mixc(sk, '#ffe2c0', .38), H = c.hc, hd = mixc(H, '#08060c', .55), hl = mixc(H, '#ffd9b0', .3), J = c.jacket, jd = mixc(J, '#07060c', .62), jl = mixc(J, '#ffffff', .16), k = c.hair, old = c.extra === 'tash' || c.name === 'Pete';
  const smug = mood === 'smug', mad = mood === 'mad', sad = mood === 'sad', joy = mood === 'joy', url = n => `url(#${u}${n})`;
  const head = 'M100 142C98 92 116 66 151 66C187 66 203 92 201 142C200 168 197 188 189 206C180 226 166 243 151 243C136 243 121 226 112 206C104 188 101 168 100 142Z';
  const back = { long: `<path d="M150 46C96 44 82 92 84 148C86 206 72 246 62 280C100 300 200 300 240 280C228 246 216 206 217 148C218 92 204 46 150 46Z" fill="${hd}"/>`, afro: `<path d="M150 24C98 20 70 58 72 104C66 140 84 172 102 178L200 178C218 172 236 140 230 104C232 58 204 20 150 24Z" fill="${url('h')}"/>`, bun: `<circle cx="154" cy="42" r="25" fill="${url('h')}"/>` }[k] || '';
  const front = {
    short: `<path d="M97 146C88 92 108 52 152 50C198 48 214 92 204 146C203 124 197 106 186 96C160 100 134 96 118 90C106 102 99 122 97 146Z" fill="${url('h')}"/>`,
    curly: `<path d="M96 148C84 132 88 112 92 102C86 78 104 62 118 60C130 42 152 42 162 50C182 42 200 56 203 72C218 84 216 108 210 118C214 132 208 144 205 148C204 128 198 112 188 106C176 112 166 102 156 108C144 100 134 110 122 104C108 112 98 128 96 148Z" fill="${url('h')}"/>`,
    long: `<path d="M97 170C86 96 104 50 150 50C198 50 214 96 204 170C202 134 190 100 158 78C140 102 104 126 97 170Z" fill="${url('h')}"/>`,
    bun: `<path d="M98 140C90 90 112 54 151 54C192 54 212 90 203 140C198 112 182 88 151 86C120 88 104 112 98 140Z" fill="${url('h')}"/>`,
    buzz: `<path d="M99 132C94 88 114 62 151 62C188 62 207 88 202 132C196 108 184 90 151 88C118 90 106 108 99 132Z" fill="${H}" opacity=".78"/>`,
    slick: `<path d="M98 144C88 96 104 50 156 46C202 44 216 88 204 144C202 120 198 102 190 90C166 94 134 90 118 80C106 98 100 118 98 144Z" fill="${url('h')}"/>`,
    afro: `<path d="M97 142C88 92 108 56 151 56C194 56 214 92 204 142C199 112 186 99 151 97C116 99 103 112 97 142Z" fill="${url('h')}"/>`,
    cap: `<path d="M94 124C88 74 112 44 152 44C192 44 214 74 208 124C180 108 122 108 94 124Z" fill="${url('j')}"/><path d="M92 126C120 104 188 102 232 120C240 126 236 134 224 134C184 118 124 118 92 126Z" fill="${jd}"/><path d="M96 122C124 106 184 104 226 120" fill="none" stroke="${jl}" stroke-width="1.6" opacity=".6"/>`,
    helmet: `<path fill-rule="evenodd" d="M150 34C94 34 78 84 80 140C80 190 88 224 110 246L192 246C214 224 222 190 222 140C222 84 206 34 150 34ZM102 132C118 122 184 122 200 132C202 152 200 166 196 176C170 184 132 184 106 176C102 166 100 152 102 132Z" fill="${url('h')}"/>` }[k];
  const strands = /short|slick|long|bun/.test(k) ? `<g fill="none" stroke="${hl}" stroke-width="1.6" opacity=".4" filter="${url('s')}"><path d="M112 88C124 66 150 56 182 64M118 84C136 68 164 62 192 78M126 88C146 76 170 74 196 92"/></g>` : /curly|afro/.test(k) ? `<g fill="none" stroke="${hl}" stroke-width="2" opacity=".28">${Array.from({ length: 26 }, (_, i) => `<path d="M${100 + (i * 37) % 100} ${56 + (i * 23) % 42}q5 -6 9 1"/>`).join('')}</g>` : '';
  const ty = joy ? 2 : 0, eye = (X, s) => { const o = joy ? 4.2 : mad || smug ? 4.6 : 6, y = 151; return `<path d="M${X - 13} ${y + 1}Q${X} ${y - o * 1.7} ${X + 13} ${y + (sad ? 2 : 0)}Q${X} ${y + o * 1.15} ${X - 13} ${y + 1}Z" fill="#d9cfc9"/><clipPath id="${u}e${s}"><path d="M${X - 13} ${y + 1}Q${X} ${y - o * 1.7} ${X + 13} ${y}Q${X} ${y + o * 1.15} ${X - 13} ${y + 1}Z"/></clipPath><g clip-path="url(#${u}e${s})"><circle cx="${X + 1}" cy="${y - 1}" r="6" fill="#4a2c1c"/><circle cx="${X + 1}" cy="${y - 1}" r="2.9" fill="#0a0608"/><path d="M${X - 14} ${y - 8}h28v6h-28z" fill="#1a0a10" opacity=".45"/></g><circle cx="${X + 3.4}" cy="${y - 3}" r="1.5" fill="#fff"/><path d="M${X - 14} ${y + 1}Q${X} ${y - o * 1.8} ${X + 14} ${y}" fill="none" stroke="#160a0c" stroke-width="2.7" stroke-linecap="round"/><path d="M${X - 13} ${y - 7}Q${X} ${y - o * 1.7 - 7} ${X + 13} ${y - 7}" fill="none" stroke="${dk}" stroke-width="1.6" opacity=".7"/><path d="M${X - 11} ${y + 9}Q${X} ${y + 13} ${X + 12} ${y + 7}" fill="none" stroke="${dk}" stroke-width="${old ? 2.2 : 1.2}" opacity=".5"/>`; };
  const bc = c.extra === 'tash' || c.name === 'Pete' ? mixc(H, '#30262a', .35) : mixc(H, '#0a0608', .45), brow = (X, s) => { const i = mad ? 6 : sad ? -5 : 0, up = smug && s > 0 ? -6 : 0, a = X - s * 15, b = X + s * 16, yi = 137 + i + up, yo = 137 - i * .5 + up; return `<path d="M${a} ${yi}Q${X} ${128 + up + (mad ? 4 : 0)} ${b} ${yo}Q${X} ${133 + up + (mad ? 4 : 0)} ${a} ${yi + 5}Z" fill="${bc}"/>`; };
  const lip = mixc(sk, '#8a2c34', .45), ld = mixc(sk, '#3a0f1a', .7), dy = joy ? -3 : sad || mad ? 3 : 0, sx = smug ? -4 : 0, mouth = joy ? `<path d="M129 206Q151 212 174 205Q168 226 151 227Q134 226 129 206Z" fill="#2a0a10"/><path d="M132 208Q151 213 171 207Q168 215 151 216Q136 215 132 208Z" fill="#ece4dc"/><path d="M136 221Q151 233 167 220Q160 230 151 230Q142 230 136 221Z" fill="${lip}"/>` : `<path d="M131 ${211 + dy}Q143 ${205} 151 208Q160 ${205} 172 ${211 + dy + sx}Q151 ${213} 131 ${211 + dy}Z" fill="${mixc(lip, ld, .35)}"/><path d="M134 ${212 + dy}Q151 ${212} 170 ${211 + dy + sx}Q163 222 151 222Q140 222 134 ${212 + dy}Z" fill="${lip}"/><path d="M130 ${211 + dy}Q151 ${211} 173 ${210 + dy + sx}" fill="none" stroke="${ld}" stroke-width="2" stroke-linecap="round"/><path d="M143 217Q151 219 160 217" stroke="${lt}" stroke-width="1.6" opacity=".5" fill="none"/>`;
  const x = {
    phones: `<path d="M98 264C110 300 192 300 206 262" fill="none" stroke="#0d0d12" stroke-width="13" stroke-linecap="round"/><path d="M98 262C112 294 190 294 206 260" fill="none" stroke="#5a5f6c" stroke-width="2"/><rect x="84" y="240" width="22" height="34" rx="9" fill="#16161d"/><rect x="198" y="238" width="22" height="34" rx="9" fill="#16161d"/>`,
    collar: `<path d="M108 252L84 292L130 330L152 290L176 330L220 290L196 252L152 282Z" fill="${mixc(J, '#ffffff', .1)}"/><path d="M108 252L84 292L130 330L152 290" fill="${jd}" opacity=".55"/>`,
    tash: `<path d="M118 256L152 300L186 256L176 366H130Z" fill="#c9c0b2"/><path d="M152 296l10 12-6 58h-8l-6-58z" fill="#5a1a26"/>`,
    tie: `<path d="M116 254L152 304L188 254L176 366H130Z" fill="#d6d4da"/><path d="M152 298l10 12-6 56h-8l-6-56z" fill="#8a6a24"/>` }[c.extra] || `<path d="M112 256C124 286 180 286 192 256L200 268C184 304 120 304 104 268Z" fill="${jd}"/>`;
  return `<svg viewBox="30 14 240 346" aria-hidden="true"><defs>
  <radialGradient id="${u}f" cx=".66" cy=".36" r=".78"><stop offset="0" stop-color="${lt}"/><stop offset=".38" stop-color="${sk}"/><stop offset=".76" stop-color="${md}"/><stop offset="1" stop-color="${dk}"/></radialGradient>
  <linearGradient id="${u}h" x1=".85" y1="0" x2=".15" y2="1"><stop offset="0" stop-color="${hl}"/><stop offset=".35" stop-color="${H}"/><stop offset="1" stop-color="${hd}"/></linearGradient>
  <linearGradient id="${u}j" x1=".9" y1="0" x2=".1" y2="1"><stop offset="0" stop-color="${jl}"/><stop offset=".45" stop-color="${J}"/><stop offset="1" stop-color="${jd}"/></linearGradient>
  <linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b1030"/><stop offset=".6" stop-color="#38163c"/><stop offset="1" stop-color="#0c1c30"/></linearGradient>
  <filter id="${u}s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.2"/></filter><filter id="${u}m" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter><filter id="${u}l" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="13"/></filter>
  <clipPath id="${u}c"><path d="${head}"/></clipPath></defs>
  <rect x="-60" y="-20" width="420" height="420" fill="${url('g')}"/><g filter="${url('l')}"><circle cx="54" cy="84" r="25" fill="#ff3d74" opacity=".75"/><circle cx="262" cy="60" r="19" fill="#ffb04a" opacity=".6"/><circle cx="256" cy="178" r="28" fill="#22c8d8" opacity=".5"/><circle cx="30" cy="220" r="21" fill="#8a4dff" opacity=".5"/></g>
  ${back}<path d="M6 372C14 306 44 284 104 264L198 264C258 284 288 306 296 372Z" fill="${url('j')}"/><g fill="none" filter="${url('m')}"><path d="M70 300C86 326 88 350 84 374M226 300C214 328 214 352 218 374" stroke="${jd}" stroke-width="10"/><path d="M8 366C16 310 46 288 100 268" stroke="#ff3d74" stroke-width="7" opacity=".75"/><path d="M294 366C286 310 256 288 204 268" stroke="#2ed0e0" stroke-width="7" opacity=".65"/></g>
  <path d="M121 212C122 240 118 256 108 264C122 290 180 290 194 264C184 256 180 240 181 212Z" fill="${md}"/><path d="M120 222C136 252 168 252 182 220L184 246C168 268 134 268 118 248Z" fill="${dk}" opacity=".85" filter="${url('m')}"/>${x}
  <path d="M100 146C90 140 87 154 92 168C95 178 101 182 105 178ZM201 146C211 140 214 154 209 168C206 178 200 182 196 178Z" fill="${md}"/>
  <path d="${head}" fill="${url('f')}"/><g clip-path="${url('c')}"><g filter="${url('m')}"><path d="M92 90C96 170 108 220 140 250L80 250Z" fill="${dk}" opacity=".85"/><ellipse cx="125" cy="149" rx="19" ry="11" fill="${dk}" opacity=".6"/><ellipse cx="177" cy="149" rx="18" ry="10" fill="${dk}" opacity=".45"/><path d="M140 148C138 168 134 180 134 190L146 194Z" fill="${dk}" opacity=".6"/><ellipse cx="151" cy="233" rx="22" ry="6" fill="${dk}" opacity=".5"/><ellipse cx="182" cy="176" rx="11" ry="9" fill="${lt}" opacity=".6"/><ellipse cx="160" cy="106" rx="24" ry="13" fill="${lt}" opacity=".5"/><path d="M96 84H206V104H96Z" fill="${dk}" opacity=".6"/>${/kit|Kit|Henry|Jason/.test(c.name) ? `<path d="M110 196C118 236 184 236 192 196C186 214 170 200 151 200C132 200 116 214 110 196Z" fill="${mixc(H, '#1a1012', .6)}" opacity=".42"/>` : ''}</g>
  <g fill="none" filter="${url('s')}"><path d="M100 120C98 170 112 214 138 240" stroke="#ff4a82" stroke-width="15" opacity=".5" filter="${url('m')}"/><path d="M202 128C202 172 192 208 170 236" stroke="#3ad8e6" stroke-width="14" opacity=".5" filter="${url('m')}"/>${old ? `<path d="M118 190Q122 200 120 208M184 190Q181 200 183 208M124 116Q150 110 180 116M128 124Q152 119 176 124" stroke="${dk}" stroke-width="1.8" opacity=".6"/>` : ''}</g></g>
  <path d="M154 140C155 160 159 174 162 182" fill="none" stroke="${lt}" stroke-width="5" opacity=".6" filter="${url('s')}"/><path d="M137 187C139 180 144 182 147 187C151 190 156 189 160 186C164 181 167 183 167 188C162 193 142 194 137 187Z" fill="${md}" filter="${url('s')}"/><path d="M140 189Q145 185 149 190M155 190Q160 185 165 188" fill="none" stroke="#1c080c" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>
  ${eye(125, 0)}${eye(177, 1)}${brow(125, -1)}${brow(177, 1)}${mouth}${c.extra === 'tash' ? `<path d="M119 211C127 193 143 192 151 198C159 192 175 193 183 211C172 211 161 209 151 205C141 209 130 211 119 211Z" fill="${mixc(H, '#ffffff', .08)}"/><path d="M126 206C134 199 144 198 150 201M176 206C168 199 158 198 152 201" fill="none" stroke="${mixc(H, '#201820', .5)}" stroke-width="1.5" opacity=".6"/>` : ''}${c.extra === 'phones' ? `<path d="M181 124l9 13M187 121l5 9" stroke="${lt}" stroke-width="2" opacity=".85"/>` : ''}${front}${strands}</svg>`;
}

// [speaker, text, mood]; no speaker = caption. "you" is the player. {n} = player name
const SCENES = {
  arrive: { cam: 'home', cars: [['home', 0, -1, 0, 'corvid', 1]], lines: [
    ['', 'Newhall. Old Town. 23:40.'],
    ['', 'One bag. No car. And an old friend with a spare sofa.'],
    ['kit', '{n}! You actually came! Is that all your luggage?', 'joy'],
    ['you', 'I travel light. Also, I own nothing.'],
    ['kit', "Perfect. The flat's tiny. Drop the bag, we're going out."],
    ['kit', "I run the street races here now. I set them up, I don't drive in them.", ''],
    ['you', 'You used to be the fastest person I knew.'],
    ['kit', 'Used to be. Come on.', 'sad']] },
  meet: { cam: 'meet', cars: [['meet', -8, -6, .5, 'dorado', 6], ['meet', 8, -8, 2.5, 'sable', 4], ['meet', -11, 6, .1, 'kestrel', 1], ['meet', 13, 3, 3.4, 'corvid', 5], ['meet', 0, -15, 1.5, 'vanta', 0]], peds: 1, lines: [
    ['', 'The Copper Lot. Midnight.'],
    ['kit', 'My crew closes the roads, the racers bring the noise. Everyone gets home.', 'joy'],
    ['jason', 'Kit! Still holding a clipboard? Race me. One lap. For old times.', 'smug'],
    ['kit', "I don't race, Jason. You know why.", 'sad'],
    ['jason', "One little crash and he's scared of a steering wheel. Tragic.", 'smug'],
    ['you', "Leave him alone. I'll race you.", 'mad'],
    ['jason', 'You? In what, those shoes?', 'smug'],
    ['henry', "In mine. The red Sable. She's quick, so be nice to her."],
    ['you', "Do I know you?"],
    ['henry', "Henry. I sell cars. That boy's father sells more of them. Go annoy the family.", 'joy'],
    ['jason', "Dad's going to love this. See you at the finish. Eventually.", 'smug']] },
  crash: { cam: 'crash', cars: [['crash', 0, 0, 3.4, 'sable', 0, 1]], lines: [
    ['you', 'He pushed me! He pushed me onto that ramp!', 'mad'],
    ['jason', 'Pushed? You drove up it yourself. Everybody saw you.', 'smug'],
    ['kit', "{n}, are you hurt? Tell me you're not hurt.", 'sad'],
    ['you', "I'm fine. The car isn't."],
    ['henry', 'My Sable is upside down.', 'sad'],
    ['henry', 'I believe you about the push. You still owe me a car.'],
    ['you', "I've got about forty dollars.", 'sad'],
    ['henry', "Then you've got a job. Come by the lot tomorrow. And take the Pomelo. Nobody has ever stolen it.", 'joy']] },
  half: { cam: 'henry', cars: [['henry', 6, 4, 2.4, 'vanta', 5]], lines: [
    ['', "Henry's Autos. A very expensive engine idles outside."],
    ['pete', "Henry. Still selling museum pieces? And you've hired the stunt driver.", 'smug'],
    ['henry', "Pete. The exit's where you came in."],
    ['pete', "My Jason says the kid cried. Did you cry?", 'smug'],
    ['you', "Tell Jason I'm working my way back to him.", 'mad'],
    ['pete', 'Six ranks between you and my son. I sell coffins on wheels to people like you.', 'smug'],
    ['henry', "Thirty years I've wanted to see that man lose at something.", 'mad'],
    ['you', 'Then we want the same thing.']] },
  bennyIn: { cam: 'benny', cars: [['benny', 0, 0, .6, 'pomelo', 6]], lines: [
    ['benny', "You're the ramp guy! Big fan. I watched you flip forty times. Did you get lunch? I got lunch.", 'joy'],
    ['you', 'Benny, right? Rank six?'],
    ['benny', "They call me Brakes. Because I'm careful! Safety's cool. Ready? I'm ready. Are you ready?", 'joy'],
    ['kit', 'He brakes early and he never stops talking. Stay on the gas and pass him in the corners.']] },
  bennyOut: { cam: 'benny', cars: [['benny', -3, 2, .6, 'pomelo', 6]], lines: [
    ['benny', 'You passed me! In a corner! I was still braking for the corner before that one!', 'joy'],
    ['you', 'Good race, Benny.'],
    ['benny', "Rank six is yours. Watch out for Mika at the harbour. She doesn't laugh. I tried for a year."],
    ['kit', 'One down. Five to go, and the last one is Jason.', 'joy']] },
  act2: { cam: 'henry', cars: [['henry', 2, 3, 2.2, 'kestrel', 1], ['henry', 11, 5, 2.6, 'pomelo', 5]], lines: [
    ['henry', "Paid in full. I had a speech ready for when you ran off. Never got to use it.", 'joy'],
    ['you', 'So we are done?'],
    ['henry', "The debt is. The job's yours if you want it. And I've got a flat over on Copper Street."],
    ['henry', 'Two parking spots. One for the car you need, one for the car you want.', 'joy'],
    ['kit', "You're leaving my sofa? It was just starting to look like you.", 'joy'],
    ['', 'End of Act 1. Your new flat is open, with room for a second car. The harbour comes next.']] },
};
