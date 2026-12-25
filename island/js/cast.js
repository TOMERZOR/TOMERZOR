// The contestants: who they are, how good they are, and how they are drawn.
// Everything about a contestant's strengths is here. To add or change one, edit CAST.
//   g      'm' or 'f': the grammatical gender used for this contestant everywhere
//   stats  1 to 10: str (strength), spd (speed), head (memory and thinking), hand (precision), soc (social)
const CAST = {
  itai: {
    name: 'איתי', full: 'איתי חאו', g: 'm',
    pro: 'מוכשר בהכול', con: 'ילד כועס',
    stats: { str: 7, spd: 7, head: 7, hand: 7, soc: 4 },
    play: ['טוב בכל משימה, בלי נקודת חולשה', 'סירוב מוציא אותו מהכלים, וכולם שומעים'],
    jolt: 'איתי מתעצבן ומאבד ריכוז!'
  },
  crow: {
    name: 'העורב', full: 'העורב, המכונה קקוס', g: 'm',
    pro: 'רב־תחומי', con: 'רב־גולמי ושעיר',
    stats: { str: 7, spd: 6, head: 7, hand: 5, soc: 6 },
    play: ['במשימות נסלחת לו טעות אחת', 'כשהוא מחפש פסל, כל האי שומע'],
    jolt: 'העורב נתקע בשיער של עצמו!'
  },
  daniel: {
    name: 'דניאל', full: 'דניאל', g: 'm',
    pro: 'חזק וצבאי', con: 'נונשלנט',
    stats: { str: 10, spd: 7, head: 6, hand: 7, soc: 5 },
    play: ['כמעט בלתי מנוצח במשימות כוח', 'רק שתי פעולות אסטרטגיה בפרק. אין לו כוח ליותר'],
    jolt: 'דניאל החליט לנוח רגע!'
  },
  bloom: {
    name: 'בלום', full: 'בלום', g: 'm',
    pro: 'קשה לשנוא אותו, מרוב שהוא מטומטם', con: 'מטומטם',
    stats: { str: 6, spd: 6, head: 2, hand: 5, soc: 9 },
    play: ['כולם מחבבים אותו מההתחלה, ונסלחת לו טעות', 'לפעמים הוא לא מבין מה אמרו לו'],
    jolt: 'בלום שכח מה עושים!'
  },
  yak: {
    name: 'יק', full: 'יק', g: 'm',
    pro: 'מהיר', con: 'רזה',
    stats: { str: 3, spd: 10, head: 7, hand: 7, soc: 6 },
    play: ['ארבע פעולות אסטרטגיה בפרק במקום שלוש', 'כל משב רוח מזיז אותו'],
    jolt: 'משב רוח העיף את יק!'
  },
  mich: {
    name: 'מיך', full: 'מיך', g: 'f',
    pro: 'משמעתית', con: 'חוש הומור',
    stats: { str: 6, spd: 6, head: 8, hand: 8, soc: 4 },
    play: ['הסחות דעת כמעט לא משפיעות עליה', 'שיחת חולין יכולה להיגמר בבדיחה, וזה גרוע'],
    jolt: 'מיך נזכרה בבדיחה שלה!'
  }
};
const IDS = Object.keys(CAST);
const nm = id => CAST[id].name;
const gx = (id, m, f) => CAST[id].g === 'f' ? f : m;

// ---------- drawing ----------
// Every portrait is drawn in a 120 by 150 box, lit from the upper left.
const FACE = {
  itai:   { skin: '#dfa074', shade: '#b87650', shirt: '#d7263d', shirt2: '#a5152b', rx: 25, jaw: 10, sh: 46 },
  crow:   { skin: '#c98d63', shade: '#9c6340', shirt: '#2d2a4a', shirt2: '#1c1933', rx: 26, jaw: 9, sh: 46 },
  daniel: { skin: '#d79a6b', shade: '#ab7046', shirt: '#6f7d3c', shirt2: '#515d28', rx: 28, jaw: 17, sh: 56 },
  bloom:  { skin: '#f2bd94', shade: '#d2916a', shirt: '#ff8fb1', shirt2: '#e0648c', rx: 29, jaw: 12, sh: 44 },
  yak:    { skin: '#e8b083', shade: '#c08456', shirt: '#ffcb2e', shirt2: '#dfa30a', rx: 18, jaw: 7, sh: 31 },
  mich:   { skin: '#e3a981', shade: '#bb7d56', shirt: '#0fa3a3', shirt2: '#0a7a7d', rx: 24, jaw: 8, sh: 40 }
};

function headPath(f) {
  const l = 60 - f.rx, r = 60 + f.rx, j = f.jaw;
  return `M${l} 58C${l} 30 ${r} 30 ${r} 58C${r} 78 ${60 + j + 6} 96 60 97C${60 - j - 6} 96 ${l} 78 ${l} 58Z`;
}
const eye = (x, y, r, px = 0, py = 0) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + px}" cy="${y + py}" r="${r * .52}" fill="#24161a"/><circle cx="${x + px - r * .18}" cy="${y + py - r * .2}" r="${r * .17}" fill="#fff"/>`;

const FEATURES = {
  itai: {
    back: '',
    front: `<path d="M33 52C30 30 42 20 60 20C80 20 90 32 87 53L82 42L76 47L70 38L62 45L55 37L48 46L41 41Z" fill="#221a1f"/>
      <path d="M44 24L50 12L56 22L64 9L69 22L79 15L80 30Z" fill="#221a1f"/>
      <path d="M34 47Q60 38 86 47L86 54Q60 45 34 54Z" fill="#f5f0e6"/><path d="M34 51Q60 42 86 51L86 54Q60 45 34 54Z" fill="#d2c8b8"/>
      <ellipse cx="43" cy="73" rx="7" ry="4.500" fill="#e2553f" opacity=".55"/><ellipse cx="77" cy="73" rx="7" ry="4.500" fill="#e2553f" opacity=".55"/>
      ${eye(49, 64, 5.4, 1, .6)}${eye(71, 64, 5.4, -1, .6)}
      <path d="M39 53L56 61L55 65L39 58ZM81 53L64 61L65 65L81 58Z" fill="#221a1f"/>
      <path d="M60 66L56 75Q60 78 64 75" fill="none" stroke="#a8633f" stroke-width="2.200" stroke-linecap="round"/>
      <path d="M48 83Q60 77 72 83L70 90Q60 86 50 90Z" fill="#fff" stroke="#5b2420" stroke-width="2"/><path d="M55 81V88M60 80V87.500M65 81V88" stroke="#5b2420" stroke-width="1.200"/>
      <path d="M88 28q8-3 7-10M93 34q9 0 11-7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>`,
    body: ''
  },
  crow: {
    back: `<path d="M22 100C10 70 18 14 60 12C102 14 110 70 98 100L88 92L82 104L60 98L38 104L32 92Z" fill="#17141f"/>
      <path d="M22 84L12 92L24 94L16 106L34 100ZM98 84L108 92L96 94L104 106L86 100Z" fill="#17141f"/>`,
    front: `<path d="M34 66C36 96 46 110 60 112C74 110 84 96 86 66C80 78 72 76 60 76C48 76 40 78 34 66Z" fill="#17141f"/>
      <path d="M44 98L40 112L50 106L56 118L62 107L72 115L76 98Z" fill="#17141f"/>
      <path d="M32 58C28 30 44 18 60 18C78 18 92 30 88 58L80 40L74 50L66 38L58 50L50 38L42 50Z" fill="#231f30"/>
      <path d="M42 24Q58 14 74 22" fill="none" stroke="#5b5f9e" stroke-width="3" stroke-linecap="round"/>
      ${eye(48, 59, 5, .8, .4)}${eye(72, 59, 5, -.8, .4)}
      <path d="M38 52Q48 46 57 53L57 56Q48 51 38 56ZM82 52Q72 46 63 53L63 56Q72 51 82 56Z" fill="#17141f"/>
      <path d="M55 58L65 58L63 76Q60 84 57 76Z" fill="#b9784f"/><path d="M60 58L65 58L63 76Q61.500 81 60 81Z" fill="#935735"/>
      <path d="M50 87Q60 93 70 87" fill="none" stroke="#f3dcc5" stroke-width="3" stroke-linecap="round"/>`,
    body: `<path d="M46 116L50 128L55 118L60 132L65 118L70 128L74 116Z" fill="#17141f"/>
      <path d="M16 128L30 116L30 130ZM104 128L90 116L90 130ZM24 142L38 126L40 142ZM96 142L82 126L80 142Z" fill="#46407a"/>`
  },
  daniel: {
    back: '',
    front: `<path d="M32 54C30 28 44 22 60 22C76 22 90 28 88 54C84 42 78 37 60 37C42 37 36 42 32 54Z" fill="#4a3627"/>
      <path d="M36 80Q46 98 60 98Q74 98 84 80Q76 90 60 90Q44 90 36 80Z" fill="#8a5b3a" opacity=".6"/>
      ${eye(48, 62, 5.6, 0, 1.6)}${eye(72, 62, 5.6, 0, 1.6)}
      <path d="M41 61.500Q48 54 55 61.500ZM65 61.500Q72 54 79 61.500Z" fill="#c4875a"/><path d="M41 62H55M65 62H79" stroke="#5a3823" stroke-width="2"/>
      <path d="M39 52H56V55.500H39ZM64 51H81V54.500H64Z" fill="#4a3627"/>
      <path d="M60 64L56 75Q60 78 64 75" fill="none" stroke="#9c603a" stroke-width="2.200" stroke-linecap="round"/>
      <path d="M51 85H69" stroke="#6b3426" stroke-width="2.600" stroke-linecap="round"/>
      <path d="M67 85L88 78" stroke="#e8c55b" stroke-width="2.600" stroke-linecap="round"/><path d="M86 79l9-7-2 9Z" fill="#e8c55b"/>`,
    body: `<path d="M46 113Q60 146 74 113" fill="none" stroke="#dfe4e6" stroke-width="2"/><rect x="55" y="128" width="10" height="14" rx="3" fill="#cfd6d9"/><rect x="60" y="128" width="5" height="14" rx="2" fill="#9aa5aa"/>`
  },
  bloom: {
    back: '',
    front: `<g fill="#f0b429"><circle cx="34" cy="48" r="10"/><circle cx="38" cy="33" r="12"/><circle cx="52" cy="24" r="12"/><circle cx="68" cy="23" r="12"/><circle cx="82" cy="32" r="12"/><circle cx="87" cy="47" r="10"/><circle cx="60" cy="34" r="11"/></g>
      <g fill="none" stroke="#c98a12" stroke-width="2.200" stroke-linecap="round"><path d="M34 36q5-6 10 0"/><path d="M52 25q6-6 11 0"/><path d="M74 31q6-5 10 1"/></g>
      <g transform="translate(88 32)"><g fill="#ff3e6c"><circle cx="0" cy="-8" r="6.500"/><circle cx="8" cy="-2" r="6.500"/><circle cx="5" cy="7" r="6.500"/><circle cx="-5" cy="7" r="6.500"/><circle cx="-8" cy="-2" r="6.500"/></g><circle r="4.500" fill="#ffe27a"/></g>
      ${eye(48, 61, 7.4, -2.600, -1.500)}${eye(72, 61, 7.4, 2.600, 2)}
      <path d="M40 49Q47 44 54 49M66 47Q73 42 80 48" fill="none" stroke="#c98a12" stroke-width="3" stroke-linecap="round"/>
      <circle cx="60" cy="70" r="4.200" fill="#e39a74"/>
      <path d="M44 76Q60 80 76 76Q74 93 60 93Q46 93 44 76Z" fill="#6d1f2a"/><path d="M53 78h14v5h-6v-3h-2v3h-6Z" fill="#fff"/><path d="M54 90q6-8 14-2q-6 6-14 2Z" fill="#ff7f8f"/>`,
    body: `<g fill="#fff" opacity=".9"><circle cx="34" cy="132" r="4"/><circle cx="50" cy="142" r="4"/><circle cx="70" cy="142" r="4"/><circle cx="86" cy="132" r="4"/></g>`
  },
  yak: {
    back: '',
    front: `<path d="M41 54C38 34 46 26 58 25C64 14 82 10 100 14C92 17 90 19 88 22C96 22 102 24 106 28C94 28 84 34 79 52C76 42 70 38 60 38C50 38 44 42 41 54Z" fill="#a34b1d"/>
      <path d="M62 24C72 17 84 15 92 16" fill="none" stroke="#d4763a" stroke-width="3" stroke-linecap="round"/>
      <path d="M42 45Q60 37 78 45V50Q60 42 42 50Z" fill="#1c7ed6"/><path d="M78 45l16-4-2 6 8 2-22 1Z" fill="#1c7ed6"/>
      ${eye(52, 61, 5.2, 1.200, 0)}${eye(69, 61, 5.2, 1.200, 0)}
      <path d="M46 52Q52 49 57 53M64 53Q70 49 75 52" fill="none" stroke="#7c3512" stroke-width="2.400" stroke-linecap="round"/>
      <path d="M60 64L57 74Q60 76 63 74" fill="none" stroke="#b07144" stroke-width="2" stroke-linecap="round"/>
      <path d="M46 74Q49 80 48 84M74 74Q71 80 72 84" fill="none" stroke="#c08456" stroke-width="2"/>
      <path d="M53 83Q61 89 68 82" fill="none" stroke="#7a3023" stroke-width="2.600" stroke-linecap="round"/>`,
    body: `<path d="M42 116Q50 122 58 118M62 118Q70 122 78 116" fill="none" stroke="#c08456" stroke-width="2.200" stroke-linecap="round"/><path d="M57 128h7l-5 9h5l-9 13 3-10h-5Z" fill="#d7263d"/>`
  },
  mich: {
    back: `<path d="M80 30C104 26 112 52 102 84C98 76 92 74 88 80C92 58 90 44 80 42Z" fill="#4b2a22"/><path d="M34 62C28 34 40 18 60 18C80 18 92 34 86 62Z" fill="#4b2a22"/>`,
    front: `<path d="M34 60C32 34 44 24 60 24C78 24 88 36 86 60C84 48 78 42 68 38C56 44 42 44 34 60Z" fill="#5d362b"/>
      <path d="M46 30Q56 25 68 29" fill="none" stroke="#8d5a47" stroke-width="3" stroke-linecap="round"/>
      <circle cx="86" cy="36" r="5" fill="#ff5a36"/>
      ${eye(49, 63, 5.6, .6, 0)}${eye(71, 63, 5.6, .6, 0)}
      <path d="M43 59L40 56M77 59L80 56" stroke="#2a1713" stroke-width="2.200" stroke-linecap="round"/>
      <path d="M42 53.500L56 54.500M64 51Q72 44 80 49" fill="none" stroke="#4b2a22" stroke-width="3" stroke-linecap="round"/>
      <path d="M60 66L57 75Q60 77 63 75" fill="none" stroke="#a9683f" stroke-width="2" stroke-linecap="round"/>
      <path d="M50 84Q62 90 72 79" fill="none" stroke="#8c2b30" stroke-width="3.200" stroke-linecap="round"/>`,
    body: `<path d="M48 111L60 124L72 111L78 118L64 130H56L42 118Z" fill="#fff"/><path d="M50 112Q54 138 60 138Q66 138 70 112" fill="none" stroke="#ffcb2e" stroke-width="2"/><rect x="53" y="134" width="15" height="9" rx="4" fill="#ffcb2e"/><circle cx="64" cy="138.500" r="2.200" fill="#8a6500"/>`
  }
};

function portrait(id) {
  const f = FACE[id], a = FEATURES[id], hp = headPath(f), s = f.sh;
  const body = `M${60 - s} 152C${60 - s + 2} 122 ${60 - s * .55} 112 60 110C${60 + s * .55} 112 ${60 + s - 2} 122 ${60 + s} 152Z`;
  const nw = f.rx * .42;
  return `<defs><clipPath id="h-${id}"><path d="${hp}"/></clipPath><clipPath id="b-${id}"><path d="${body}"/></clipPath></defs>
    ${a.back}
    <path d="M${60 - nw} 84H${60 + nw}V116Q60 124 ${60 - nw} 116Z" fill="${f.shade}"/>
    <path d="${body}" fill="${f.shirt}"/><path d="M66 108L130 104V156H78Z" fill="${f.shirt2}" clip-path="url(#b-${id})"/>
    <path d="M${60 - nw} 100H${60 + nw}V113Q60 121 ${60 - nw} 113Z" fill="${f.shade}"/>
    ${a.body}
    <circle cx="${60 - f.rx}" cy="64" r="6" fill="${f.skin}"/><circle cx="${60 + f.rx}" cy="64" r="6" fill="${f.shade}"/>
    <path d="${hp}" fill="${f.skin}"/><path d="M${60 + f.rx * .5} 24Q${60 + f.rx * .78} 72 58 100L110 104V24Z" fill="${f.shade}" opacity=".55" clip-path="url(#h-${id})"/>
    ${a.front}`;
}
const bust = id => `<svg viewBox="0 0 120 150" aria-hidden="true">${portrait(id)}</svg>`;
const head = id => `<svg viewBox="10 6 100 100" aria-hidden="true">${portrait(id)}</svg>`;
const headURI = id => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="300" viewBox="0 0 120 150">${portrait(id)}</svg>`);

const flame = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="flame"><path d="M0 0C-16-4-18-22-8-34C-8-26-3-26-2-32C-3-44 4-52 8-58C8-46 20-36 17-18C15-6 8 0 0 0Z" fill="#ff5a1f"/><path d="M1-1C-9-4-9-16-3-24C-2-18 3-20 4-30C12-22 13-6 1-1Z" fill="#ffc93c"/><path d="M2-2C-3-4-3-10 1-15C6-11 7-4 2-2Z" fill="#fff4c2"/></g></g>`;
const torch = (x, y, s) => `<path d="M${x - 4 * s} ${y}H${x + 4 * s}L${x + 2.5 * s} ${y + 260}H${x - 2.500 * s}Z" fill="#5a2e20"/><path d="M${x - 8 * s} ${y - 6 * s}H${x + 8 * s}L${x + 5 * s} ${y + 14 * s}H${x - 5 * s}Z" fill="#8a4a2c"/>${flame(x, y - 4 * s, s * .8)}`;
const palm = (x, y, s, c, d) => `<g transform="translate(${x} ${y}) scale(${s} ${Math.abs(s)})"><path d="M-8 0C-2-70 6-120 34-176L46-172C26-120 18-66 16 0Z" fill="#8a5636"/><path d="M4 0C10-70 20-122 42-174L46-172C26-120 18-66 16 0Z" fill="#6a3d26"/>
  <g fill="${d}"><path d="M40-174C70-214 118-214 146-184C112-190 80-182 40-174Z"/><path d="M40-174C76-178 118-156 128-112C104-144 76-160 40-174Z"/><path d="M40-174C22-140 18-112 30-76C40-112 46-142 40-174Z"/></g>
  <g fill="${c}"><path d="M40-174C46-222 20-250-18-252C10-232 24-210 40-174Z"/><path d="M40-174C6-210-44-204-66-168C-32-184 2-184 40-174Z"/><path d="M40-174C4-172-34-148-40-106C-20-138 8-160 40-174Z"/><path d="M40-174C54-216 84-240 118-240C90-222 66-202 40-174Z"/></g>
  <circle cx="34" cy="-166" r="9" fill="#6b3a1e"/><circle cx="49" cy="-164" r="9" fill="#4d2812"/></g>`;
const leaf = (x, y, r, s, c) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 0C-46-40-52-130 0-200C52-130 46-40 0 0Z" fill="${c}"/>`;

const BACK = {
  beach: () => `<defs><linearGradient id="sky1" x2="0" y2="1"><stop stop-color="#1fb6c9"/><stop offset="1" stop-color="#bdf0dc"/></linearGradient><linearGradient id="sea1" x2="0" y2="1"><stop stop-color="#0a7f93"/><stop offset="1" stop-color="#3bd1c2"/></linearGradient></defs>
    <rect width="800" height="520" fill="url(#sky1)"/><circle cx="196" cy="92" r="46" fill="#fff3b8"/>
    <g fill="#fff" opacity=".85"><path d="M420 96q14-30 46-22q22-28 54-4q38-4 40 26Z"/><path d="M56 170q10-20 32-15q16-18 38-2q26-2 28 17Z"/></g>
    <path d="M0 262C60 216 120 226 168 196C214 168 250 214 300 226C340 236 356 262 380 262Z" fill="#5fc3b4"/><path d="M168 196C214 168 250 214 300 226C340 236 356 262 380 262H220C214 236 190 224 168 196Z" fill="#44a99d"/>
    <rect y="258" width="800" height="150" fill="url(#sea1)"/><g stroke="#d9fff3" stroke-width="5" stroke-linecap="round" opacity=".7"><path d="M90 290h70M260 312h110M480 286h60M620 320h90M150 342h50"/></g>
    <path d="M0 372C180 332 420 380 800 340V520H0Z" fill="#fff" opacity=".8"/><path d="M0 384C180 344 420 392 800 352V520H0Z" fill="#ffdf9e"/><path d="M0 440C240 410 520 470 800 420V520H0Z" fill="#f6c878"/>
    <path d="M560 372L650 262L752 366L736 372L650 284L576 380Z" fill="#7b4427"/><path d="M572 378L650 276L744 370Z" fill="#c98a42"/><path d="M650 276L744 370L690 373Z" fill="#a86c2c"/><path d="M630 376L650 322L676 374Z" fill="#4c2716"/>
    ${palm(70, 430, 1.25, '#1f9d6b', '#12734f')}${palm(752, 400, -.9, '#1f9d6b', '#12734f')}`,
  arena: () => `<defs><linearGradient id="sky2" x2="0" y2="1"><stop stop-color="#ffb52e"/><stop offset="1" stop-color="#ffe9a8"/></linearGradient><linearGradient id="sea2" x2="0" y2="1"><stop stop-color="#0f9fa8"/><stop offset="1" stop-color="#067483"/></linearGradient></defs>
    <rect width="800" height="520" fill="url(#sky2)"/><circle cx="600" cy="120" r="64" fill="#fff6cf"/><path d="M0 250C80 190 150 230 230 180C300 140 330 230 420 250Z" fill="#f08a4b"/><path d="M230 180C300 140 330 230 420 250H270C268 220 246 210 230 180Z" fill="#d96f38"/>
    <rect y="248" width="800" height="272" fill="url(#sea2)"/><g stroke="#8ff0e3" stroke-width="5" stroke-linecap="round" opacity=".6"><path d="M60 282h90M330 300h70M560 276h120M200 336h60M660 340h80"/></g>
    <path d="M110 30V420M690 30V420" stroke="#6b3a1e" stroke-width="18"/><path d="M114 30V420M694 30V420" stroke="#4b2411" stroke-width="8"/>
    <path d="M110 50Q400 150 690 50" fill="none" stroke="#5a2e20" stroke-width="5"/>
    ${[...Array(9)].map((_, i) => { const t = (i + .7) / 9.4, x = 110 + 580 * t, y = 50 + 200 * t * (1 - t); return `<path d="M${x - 20} ${y - 3}h40l-20 46Z" fill="${['#d7263d', '#fff', '#5b2a86'][i % 3]}"/>`; }).join('')}
    <path d="M0 430Q400 396 800 430V520H0Z" fill="#b0682f"/><path d="M0 446Q400 412 800 446V520H0Z" fill="#8b4c1f"/><path d="M100 430V520M240 424V520M400 420V520M560 424V520M700 430V520" stroke="#6b3714" stroke-width="5"/>`,
  jungle: () => `<defs><linearGradient id="sky3" x2="0" y2="1"><stop stop-color="#ffd25e"/><stop offset="1" stop-color="#f7895a"/></linearGradient></defs>
    <rect width="800" height="520" fill="url(#sky3)"/><circle cx="420" cy="210" r="110" fill="#fff0b0" opacity=".8"/>
    <g>${leaf(120, 420, -22, 1.5, '#4fa06a')}${leaf(280, 420, 12, 1.35, '#5bab70')}${leaf(560, 420, -10, 1.45, '#4fa06a')}${leaf(700, 430, 18, 1.6, '#5bab70')}</g>
    <path d="M210 0C216 160 196 320 176 520H260C250 330 262 170 268 0ZM600 0C596 150 620 330 640 520H560C566 320 552 160 546 0Z" fill="#5a3324"/><path d="M244 0C246 170 238 330 236 520H260C250 330 262 170 268 0ZM600 0C596 150 620 330 640 520H614C600 330 582 160 584 0Z" fill="#3e2016"/>
    <path d="M268 70Q400 210 546 60" fill="none" stroke="#1c6b4a" stroke-width="9"/><path d="M340 128l-10 34 24-22ZM440 146l4 36 18-30Z" fill="#1c6b4a"/>
    <g>${leaf(40, 500, -18, 1.8, '#1d7a55')}${leaf(150, 540, 20, 1.5, '#16624a')}${leaf(660, 540, -22, 1.5, '#16624a')}${leaf(780, 510, 14, 1.9, '#1d7a55')}${leaf(-10, 260, 100, 1.2, '#1d7a55')}${leaf(812, 230, -104, 1.3, '#1d7a55')}</g>
    <path d="M0 440Q400 400 800 440V520H0Z" fill="#0d4a38"/>`,
  council: () => `<defs><linearGradient id="sky4" x2="0" y2="1"><stop stop-color="#22092b"/><stop offset="1" stop-color="#7b1f4b"/></linearGradient><radialGradient id="glow"><stop stop-color="#ff8a3c" stop-opacity=".75"/><stop offset="1" stop-color="#ff8a3c" stop-opacity="0"/></radialGradient></defs>
    <rect width="800" height="520" fill="url(#sky4)"/><g fill="#ffe6c9">${[[90, 60], [180, 120], [270, 44], [350, 96], [470, 52], [560, 110], [640, 40], [720, 92], [300, 150], [520, 160]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 + 1.500}"/>`).join('')}</g><path d="M640 66a34 34 0 1 0 30 50a28 28 0 1 1-30-50Z" fill="#ffe9c4"/>
    <path d="M0 300C90 240 190 280 280 236C360 200 440 270 540 240C640 212 720 260 800 250V520H0Z" fill="#3d1038"/>
    <circle cx="400" cy="330" r="330" fill="url(#glow)"/>
    <path d="M30 60L60 60L70 520H16ZM740 60H770L784 520H730Z" fill="#4c1f22"/><path d="M50 60H60L70 520H50ZM760 60H770L784 520H764Z" fill="#331215"/><path d="M0 70L400 6L800 70V44L400-20L0 44Z" fill="#5e2a24"/>
    ${torch(120, 190, 1.1)}${torch(680, 190, 1.1)}<path d="M0 440Q400 404 800 440V520H0Z" fill="#28091f"/>`
};

function scene(kind, cast = [], speaker) {
  const n = cast.length, sc = n < 2 ? 2.35 : n === 2 ? 2.15 : n === 3 ? 1.9 : n === 4 ? 1.65 : n === 5 ? 1.45 : 1.32;
  const gap = Math.min(120 * sc * .96, 760 / Math.max(n, 1)), x0 = 400 - gap * (n - 1) / 2;
  const people = cast.map((id, i) => {
    const s = id === speaker ? sc * 1.08 : sc;
    // right to left: the first in the list stands on the right
    return `<g transform="translate(${x0 + gap * (n - 1 - i) - 60 * s} ${522 - 150 * s}) scale(${s})">${portrait(id)}</g>`;
  }).join('');
  const fire = kind === 'council' ? `<g><path d="M340 512L460 490L464 502L344 524ZM460 512L340 490L336 502L456 524Z" fill="#6b3520"/>${flame(400, 506, n > 3 ? 1.1 : 1.3)}</g>` : '';
  return `<svg viewBox="0 0 800 520" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${cast.map(nm).join(', ')}">${BACK[kind]()}${people}${n > 1 || !n ? fire : ''}</svg>`;
}
if (typeof module !== 'undefined') module.exports = { CAST, IDS, nm, gx };
