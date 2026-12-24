// Characters (drawn in SVG) and every scene of dialogue.
'use strict';
const CAST = {
  kit: { name: 'Kit', skin: '#a86b47', hair: 'curly', hc: '#241820', jacket: '#19b5a5', extra: 'phones' },
  jason: { name: 'Jason', skin: '#f2c6a4', hair: 'slick', hc: '#e8c25a', jacket: '#fff6df', extra: 'collar' },
  henry: { name: 'Henry', skin: '#e3a883', hair: 'cap', hc: '#8d8798', jacket: '#d9a441', extra: 'tash' },
  pete: { name: 'Pete', skin: '#e9b896', hair: 'slick', hc: '#cfcad8', jacket: '#6a3a9c', extra: 'tie' },
  benny: { name: 'Benny "Brakes"', skin: '#6e4230', hair: 'afro', hc: '#1c1218', jacket: '#ff8a3d', extra: '' },
  rider: { name: 'Racer', skin: '#d09a70', hair: 'helmet', hc: '#ff4f5e', jacket: '#4f7df0', extra: '' },
};
const HAIRS = ['short', 'curly', 'long', 'bun', 'buzz', 'cap'], SKINS = ['#f2c6a4', '#dba07a', '#a86b47', '#6e4230'], JACKETS = ['#ff4f5e', '#ffc531', '#4f7df0', '#8a4fd8', '#2f8f6f', '#3a2f48'], HAIRC = ['#241820', '#6b3a22', '#d9a441', '#c2453a', '#7a8fd8'];
function bust(c, mood = '') {
  const I = '#17101f', H = c.hc, s = `stroke="${I}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`, k = c.hair;
  const back = { long: `<path d="M84 110Q80 40 150 40Q220 40 216 110L228 250Q200 270 190 230L110 230Q98 272 72 250Z" fill="${H}" ${s}/>`, afro: `<path d="M70 130Q48 90 78 62Q92 22 150 24Q208 22 222 62Q252 90 230 130Q232 170 208 176L92 176Q68 170 70 130Z" fill="${H}" ${s}/>`, bun: `<circle cx="150" cy="38" r="26" fill="${H}" ${s}/>` }[k] || '';
  const front = {
    short: `<path d="M88 132Q78 58 150 52Q224 56 212 132Q206 100 188 94Q160 108 120 92Q96 100 88 132Z" fill="${H}" ${s}/>`,
    curly: `<path d="M86 134Q66 120 82 100Q70 76 98 68Q104 40 134 50Q152 32 172 50Q202 42 206 70Q230 82 218 104Q230 124 212 134Q208 104 190 104Q172 114 158 100Q138 114 122 100Q96 104 86 134Z" fill="${H}" ${s}/>`,
    long: `<path d="M88 150Q80 56 150 52Q220 56 212 150Q204 104 160 82Q120 104 88 150Z" fill="${H}" ${s}/>`,
    bun: `<path d="M90 124Q84 58 150 56Q216 58 210 124Q196 92 150 88Q104 92 90 124Z" fill="${H}" ${s}/>`,
    buzz: `<path d="M91 116Q92 60 150 58Q208 60 209 116Q190 88 150 86Q110 88 91 116Z" fill="${H}" ${s}/>`,
    slick: `<path d="M88 138Q80 70 118 52Q168 28 216 62Q222 96 212 138Q208 106 196 92Q150 96 112 82Q94 104 88 138Z" fill="${H}" ${s}/><path d="M124 70Q160 56 200 72M116 80Q150 72 186 82" fill="none" stroke="${I}" stroke-width="3"/>`,
    afro: `<path d="M90 130Q84 84 150 82Q216 84 210 130Q200 104 150 102Q100 104 90 130Z" fill="${H}" ${s}/>`,
    cap: `<path d="M84 112Q84 48 150 48Q216 48 216 112Z" fill="${c.jacket}" ${s}/><path d="M80 112Q150 92 236 116Q246 130 226 132Q150 116 84 126Z" fill="${c.jacket}" ${s}/>`,
    helmet: `<path d="M78 210Q70 44 150 44Q230 44 222 210L206 214L204 126L96 126L94 214Z" fill="${H}" ${s}/>` }[k];
  const x = {
    phones: `<path d="M98 262Q150 306 202 262" fill="none" stroke="${I}" stroke-width="16"/><path d="M98 262Q150 306 202 262" fill="none" stroke="#ff4f5e" stroke-width="7"/><path d="M182 118l14 14m-10-20l12 12" stroke="${I}" stroke-width="3"/>`,
    collar: `<path d="M104 266L78 300L124 330L150 296L176 330L222 300L196 266L150 292Z" fill="#ff4f5e" ${s}/>`,
    tash: `<path d="M118 206Q134 190 150 200Q166 190 182 206Q166 214 150 208Q134 214 118 206Z" fill="${H}" ${s}/><path d="M128 272L150 300L172 272L166 360H134Z" fill="#fff6df" ${s}/><path d="M150 296l12 14-8 50h-8l-8-50z" fill="#c22448" ${s}/>`,
    tie: `<path d="M118 268L150 306L182 268L170 360H130Z" fill="#fff6df" ${s}/><path d="M150 300l12 14-8 46h-8l-8-46z" fill="#ffc531" ${s}/>` }[c.extra] || '';
  const smug = mood === 'smug', mad = mood === 'mad', sad = mood === 'sad', joy = mood === 'joy';
  const brow = (X, d) => mad ? `<path d="M${X - 15} ${d > 0 ? 146 : 134}L${X + 15} ${d > 0 ? 134 : 146}" ${s}/>` : sad ? `<path d="M${X - 14} ${d > 0 ? 134 : 142}L${X + 14} ${d > 0 ? 142 : 134}" ${s}/>` : smug && d > 0 ? `<path d="M${X - 14} 134Q${X} 122 ${X + 14} 130" fill="none" ${s}/>` : `<path d="M${X - 14} 138Q${X} 131 ${X + 14} 138" fill="none" ${s}/>`;
  const eye = X => joy ? `<path d="M${X - 11} 162Q${X} 148 ${X + 11} 162" fill="none" ${s}/>` : `<path d="M${X - 13} 158Q${X} ${smug ? 150 : 143} ${X + 13} 158Q${X} 170 ${X - 13} 158Z" fill="#fff" stroke="${I}" stroke-width="4"/><circle cx="${X + 2}" cy="158" r="5.5" fill="${I}"/>`;
  const mouth = c.extra === 'tash' ? `<path d="M138 ${joy ? 218 : 220}Q150 ${joy ? 230 : sad || mad ? 215 : 224} 162 ${joy ? 218 : 220}" fill="none" ${s}/>` : joy ? `<path d="M124 200Q150 240 176 200Z" fill="#fff" ${s}/>` : smug ? `<path d="M130 212Q156 220 174 200" fill="none" ${s}/>` : mad ? `<path d="M130 216Q150 202 170 216" fill="none" ${s}/>` : sad ? `<path d="M134 216Q150 206 166 216" fill="none" ${s}/>` : `<path d="M132 208Q150 218 168 208" fill="none" ${s}/>`;
  return `<svg viewBox="30 14 240 346" aria-hidden="true">${back}<path d="M18 366Q22 292 96 268L204 268Q278 292 282 366Z" fill="${c.jacket}" ${s}/><path d="M204 268Q278 292 282 366H206Q216 310 184 276Z" fill="${I}" opacity=".28"/><path d="M126 220V268Q150 292 174 268V220Z" fill="${c.skin}" ${s}/><path d="M127 238Q150 262 173 238V226H127Z" fill="${I}" opacity=".35"/>
  <circle cx="90" cy="158" r="13" fill="${c.skin}" ${s}/><circle cx="210" cy="158" r="13" fill="${c.skin}" ${s}/><path d="M91 118Q92 62 150 62Q208 62 209 118L205 186Q190 236 150 244Q110 236 95 186Z" fill="${c.skin}" ${s}/><path d="M176 70Q206 84 206 118L202 186Q190 230 156 240Q186 200 184 150Z" fill="${I}" opacity=".2"/>
  ${eye(125)}${eye(176)}${brow(125, -1)}${brow(176, 1)}<path d="M152 166L144 188L156 190" fill="none" stroke="${I}" stroke-width="4" stroke-linejoin="round"/>${mouth}${front}${x}</svg>`;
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
