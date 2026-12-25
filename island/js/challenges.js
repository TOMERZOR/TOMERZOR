// The five immunity challenges. Each one is played on a canvas against the others in real time.
// play(def, me, foes, host) resolves to the ranking, best first: [{ id, note }].
const CH = {
  pole: { name: 'העמוד בים', stat: { str: .6, hand: .4 },
    desc: 'כולם עומדים על עמוד צר מעל המים. הרוח דוחפת, והיא רק מתחזקת. האחרון שנשאר למעלה זוכה בחסינות.',
    how: 'החזיקו את הכפתור של הצד שאליו רוצים לנטות, ואזנו את הגוף.', keys: 'במקלדת: חץ ימינה וחץ שמאלה', perk: 'כוח ויציבות' },
  signs: { name: 'סימני השבט', stat: { head: 1 },
    desc: 'על הטוטם נדלקים סימנים בזה אחר זה, ובכל סיבוב מתווסף עוד אחד. מי שטועה, יוצא. האחרון שזוכר זוכה.',
    how: 'הסתכלו על הסדר, ואז לחצו על הסימנים באותו סדר.', keys: 'במקלדת: 1 עד 6', perk: 'ראש וזיכרון' },
  run: { name: 'הריצה לדגל', stat: { spd: 1 },
    desc: 'מסלול לאורך כל החוף: בולי עץ, סלעים וסרטן אחד עצבני. מי שנוגע ראשון בדגל זוכה בחסינות.',
    how: 'קפצו מעל המכשולים. כל היתקלות עולה בזמן יקר.', keys: 'במקלדת: רווח', perk: 'מהירות' },
  sling: { name: 'קלע הקוקוסים', stat: { hand: .8, head: .2 },
    desc: 'קוקוסים נעים על חבלים מעל הראש. עשרים וחמש שניות, כמה שיותר פגיעות. קוקוס זהב שווה שתיים.',
    how: 'האבן עפה ישר למעלה. שחררו ברגע הנכון.', keys: 'במקלדת: רווח', perk: 'דיוק' },
  fire: { name: 'האש האחרונה', stat: { hand: .5, head: .25, str: .25 },
    desc: 'מדליקים אש שתשרוף את החבל הקשור מעליה. הראשון ששורף את החבל, מנצח.',
    how: 'נשפו כשהמחוג עובר באזור הבהיר. נשיפה בזמן הלא נכון מכבה.', keys: 'במקלדת: רווח', perk: 'קור רוח' }
};
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);

// How well a contestant the computer plays does today, about 1 to 11.
function form(id, key) {
  const s = CAST[id].stats, w = CH[key].stat;
  let v = Object.keys(w).reduce((t, k) => t + s[k] * w[k], 0) + rnd(-2.2, 2.2);
  if (id === 'daniel' && Math.random() < .15) v -= 3;            // could not be bothered
  if (id === 'bloom' && Math.random() < .12) v += 6;             // no idea how he did that
  return Math.max(.5, v);
}
// A challenge with nobody at the controls: best first.
const simulate = (key, ids) => ids.map(id => [form(id, key), id]).sort((a, b) => b[0] - a[0]).map(x => x[1]);

const FACES = {};
if (typeof Image !== 'undefined') for (const id of IDS) { FACES[id] = new Image(); FACES[id].src = headURI(id); }

const SIGNS = [
  ['שמש', '#ffb52e', '<circle cx="24" cy="24" r="9"/><path d="M24 4v7M24 37v7M4 24h7M37 24h7M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5" stroke-width="5" stroke-linecap="round"/>'],
  ['גל', '#35c9d6', '<path d="M4 30q7-14 14 0t14 0t12-4M4 18q7-14 14 0t14 0t12-4" fill="none" stroke-width="6" stroke-linecap="round"/>'],
  ['להבה', '#ff5a36', '<path d="M24 44C10 40 8 26 17 15c1 6 4 6 5 3 0-7 2-11 6-15 1 9 12 15 11 27-1 8-8 13-15 14Z"/>'],
  ['עלה', '#3fbf74', '<path d="M8 40C4 18 18 6 42 6c0 24-12 36-30 32l-3 6"/>'],
  ['דג', '#ff8fb1', '<path d="M6 24q14-16 28 0l9-9v18l-9-9q-14 16-28 0Z"/>'],
  ['ירח', '#c9a2ff', '<path d="M30 5a20 20 0 1 0 12 30A17 17 0 0 1 30 5Z"/>']
];

function play(key, me, foes, { canvas, controls, status, sound }) {
  const W = 800, H = 520, ctx = canvas.getContext('2d'), st = me && CAST[me].stats;
  const dpr = Math.min(2, devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr;
  const w = CH[key].stat, ease = Object.keys(w).reduce((t, k) => t + st[k] * w[k], 0) / 10; // 0 to 1
  let mercy = me === 'crow' || me === 'bloom' ? 1 : 0;
  const joltLen = me === 'mich' ? .7 : 1.6, joltAt = rnd(6, 11);
  const G = { t: 0, jolt: 0, down: {}, over: false };
  let raf, last, done, cleanup = [];

  const face = (id, x, y, s, rot = 0, dim) => {
    const im = FACES[id]; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); if (dim) ctx.globalAlpha = .35;
    if (im.complete && im.naturalWidth) ctx.drawImage(im, -60 * s, -150 * s, 120 * s, 150 * s); ctx.restore();
  };
  const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const text = (s, x, y, size, c = '#fff', al = 'center') => { ctx.font = `700 ${size}px Karantina, sans-serif`; ctx.textAlign = al; ctx.direction = 'rtl'; ctx.fillStyle = c; ctx.fillText(s, x, y); };
  const poly = (c, ...p) => { ctx.fillStyle = c; ctx.beginPath(); p.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.fill(); };
  const disc = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const sky = (a, b) => { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); rect(0, 0, W, H, g); };
  const button = (label, fn, up, cls = '') => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'act ' + cls; b.innerHTML = label;
    b.addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
    if (up) for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, up);
    b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); e.stopPropagation(); fn(); } });
    if (up) b.addEventListener('keyup', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
    controls.append(b); return b;
  };
  const onKey = (type, fn) => { addEventListener(type, fn); cleanup.push(() => removeEventListener(type, fn)); };
  const one = (label, fn) => {   // a challenge with one button: the button, the picture itself, or the space bar
    button(label, fn); canvas.addEventListener('pointerdown', fn); cleanup.push(() => canvas.removeEventListener('pointerdown', fn));
    onKey('keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); fn(); } });
  };
  controls.innerHTML = '';

  const games = {
    // ---- balance on a pole ----
    pole() {
      const all = shuffle([me, ...foes]), fall = {}, gone = [];
      foes.forEach(id => fall[id] = 6 + form(id, key) * 2.5 + rnd(0, 3));
      let a = .02, v = 0, dropped = {};
      const hold = (k, on) => () => { G.down[k] = on; };
      button('שמאלה', hold('l', 1), hold('l', 0), 'left'); button('ימינה', hold('r', 1), hold('r', 0), 'right');
      onKey('keydown', e => { if (e.key === 'ArrowLeft') G.down.l = 1; if (e.key === 'ArrowRight') G.down.r = 1; });
      onKey('keyup', e => { if (e.key === 'ArrowLeft') G.down.l = 0; if (e.key === 'ArrowRight') G.down.r = 0; });
      const drop = id => { dropped[id] = G.t; gone.unshift(id); sound('splash'); };
      return {
        see: () => a + v * .25,
        step(dt) {
          foes.forEach(id => { if (dropped[id] === undefined && G.t > fall[id]) drop(id); });
          const k = (1.5 + G.t * .085) * (1.3 - ease * .5), light = me === 'yak' ? 1.1 : 1;
          const wind = (Math.sin(G.t * 1.3) + Math.sin(G.t * 2.9 + 1) * .6) * (.3 + G.t * .022) * light + (G.jolt > 0 ? 1.1 * Math.sign(a || 1) : 0);
          v += (k * a + wind + ((G.down.r || 0) - (G.down.l || 0)) * 3.4) * dt; v *= 1 - .9 * dt; a += v * dt;
          if (Math.abs(a) > .62) { if (mercy) { mercy--; a *= .15; v = 0; status('כמעט! ברגע האחרון חזרת לעמוד.'); } else { drop(me); return finish([...all.filter(i => dropped[i] === undefined).sort((x, y) => fall[y] - fall[x]), ...gone]); } }
          if (gone.length === foes.length) finish([me, ...gone]);
        },
        draw() {
          sky('#1fb6c9', '#bdf0dc'); disc(640, 90, 44, '#fff3b8'); rect(0, 350, W, 170, '#0b8a99');
          const n = all.length;
          all.forEach((id, i) => {
            const mine = id === me, x = n === 1 ? 400 : 80 + i * 640 / (n - 1), s = mine ? 1 : .78, top = mine ? 300 : 318;
            rect(x - 13, top, 26, 230, '#7b4427'); rect(x + 2, top, 11, 230, '#5a2e20'); rect(x - 24, top - 8, 48, 12, '#a86c2c');
            const d = dropped[id];
            if (d === undefined) face(id, x, top - 4, s, mine ? a : Math.sin(G.t * 2 + i * 2) * (.05 + .22 * Math.min(1, G.t / fall[id]) ** 4));
            else { const q = G.t - d; if (q < .8) face(id, x + q * 70, top + q * q * 420, s, q * 3); }
            if (mine) { text('כאן', x, 40, 34, '#0b3b46'); poly('#0b3b46', [x - 11, 50], [x + 11, 50], [x, 64]); }
          });
          rect(0, 430, W, 90, 'rgba(6,110,125,.82)'); ctx.strokeStyle = '#a5f3e6'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          for (let i = 0; i < 6; i++) { const x = (i * 150 + G.t * 30) % 860 - 40; ctx.beginPath(); ctx.moveTo(x, 452 + i % 3 * 20); ctx.lineTo(x + 60, 452 + i % 3 * 20); ctx.stroke(); }
          rect(250, 488, 300, 14, 'rgba(0,0,0,.35)'); rect(399, 484, 3, 22, '#fff'); disc(400 + Math.max(-1, Math.min(1, a / .62)) * 145, 495, 12, Math.abs(a) > .38 ? '#ff4b2b' : '#ffcb2e');
        }
      };
    },
    // ---- repeat the signs ----
    signs() {
      const out = {}, gone = []; foes.forEach(id => out[id] = Math.max(1, Math.min(6, Math.round(form(id, key) * .6))));
      let round = 0, seq = [], phase = 'show', clock = -.4, at = 0, litUntil = 0, lit = -1, left = 0, fast = 1;
      const slow = 1.25 - .55 * (1 - ease);
      const btns = SIGNS.map(([n, c, p], i) => { const b = button(`<svg viewBox="0 0 48 48" fill="${c}" stroke="${c}">${p}</svg><span class="vh">${n}</span>`, () => press(i), null, 'sign'); return b; });
      onKey('keydown', e => { const i = +e.key - 1; if (i >= 0 && i < 6 && !e.repeat) press(i); });
      const light = (i, d) => { lit = i; litUntil = G.t + d; sound('note', i); };
      const next = () => {
        round++; fast = G.jolt > 0 ? .6 : 1; if (round === 1) for (let i = 0; i < 2; i++) grow(); grow(); phase = 'show'; at = 0; clock = -.7; btns.forEach(b => b.disabled = true);
        status(`סיבוב ${round}: ${seq.length} סימנים. להסתכל.`);
      };
      const grow = () => { let x; do x = Math.floor(rnd(6)); while (x === seq[seq.length - 1]); seq.push(x); };
      const settle = ok => {
        const fell = foes.filter(id => !gone.includes(id) && out[id] === round);
        fell.forEach(id => gone.unshift(id));
        const alive = foes.filter(id => !gone.includes(id));
        if (!ok) return finish([...alive.sort((a, b) => out[b] - out[a]), me, ...gone]);
        if (!alive.length) return finish([me, ...gone]);
        sound('good'); phase = 'wait'; clock = 0; if (fell.length) status(fell.map(nm).join(' ו') + (fell.length > 1 ? ' יצאו!' : gx(fell[0], ' יצא!', ' יצאה!')));
      };
      const press = i => {
        if (phase !== 'play' || G.over) return; light(i, .25);
        if (i === seq[at]) { at++; left = 5; if (at === seq.length) settle(true); return; }
        sound('bad'); if (mercy) { mercy--; at = 0; left = 8; status('טעות! נסלחה פעם אחת. להתחיל את הרצף מההתחלה.'); } else settle(false);
      };
      next();
      return {
        see: () => phase === 'play' ? seq[at] : -1,
        step(dt) {
          clock += dt; const beat = (.62 - round * .03) * slow * fast;
          if (phase === 'show' && clock > beat) { clock = 0; if (at < seq.length) light(seq[at++], beat * .68); else { phase = 'play'; at = 0; left = 8; btns.forEach(b => b.disabled = false); status('תורך: באותו סדר.'); } }
          if (phase === 'play') { left -= dt; if (left <= 0) { sound('bad'); settle(false); } }
          if (phase === 'wait' && clock > 1.1) next();
        },
        draw() {
          sky('#ffb52e', '#ffe9a8'); poly('#0d4a38', [0, 440], [400, 410], [800, 440], [800, 520], [0, 520]);
          rect(270, 40, 260, 430, '#8a4a2c'); rect(470, 40, 60, 430, '#6b3520'); poly('#5a2e20', [240, 44], [400, -10], [560, 44]);
          SIGNS.forEach(([, c, p], i) => {
            const x = 340 + i % 2 * 120, y = 115 + Math.floor(i / 2) * 135, on = lit === i && G.t < litUntil;
            disc(x, y, 54, on ? '#fff8dc' : '#4b2411'); if (on) { ctx.strokeStyle = c; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(x, y, 56, 0, 7); ctx.stroke(); }
            const im = SIGN_IMG[i]; if (im.complete && im.naturalWidth) { ctx.globalAlpha = on ? 1 : .6; ctx.drawImage(im, x - 34, y - 34, 68, 68); ctx.globalAlpha = 1; }
          });
          foes.forEach((id, i) => { const L = i % 2, x = L ? 130 : 670, y = 280 + Math.floor(i / 2) * 190 + (i > 3 ? -330 : 0); face(id, x + (i > 3 ? 90 : 0), y, 1.05, 0, gone.includes(id)); if (gone.includes(id)) text(gx(id, 'יצא', 'יצאה'), x, y - 60, 44, '#a5152b'); });
          if (phase === 'play') { rect(270, 484, 260, 14, 'rgba(0,0,0,.3)'); rect(270, 484, 260 * Math.max(0, left / 8), 14, '#d7263d'); }
        }
      };
    },
    // ---- the beach run ----
    run() {
      const D = 100, time = {}; foes.forEach(id => time[id] = 30.5 - form(id, key) * .85 + rnd(0, 1));
      const obs = []; let x = 9; while (x < 95) { obs.push({ x, k: pick(['log', 'rock', 'crab']), hit: 0 }); x += rnd(5.5, 9.5); }
      let pos = 0, y = 0, vy = 0, stun = 0, speed = D / (24.2 - st.spd * .38), over = [], leg = 0;
      one('קפיצה', () => { if (y === 0 && stun <= 0 && !G.over) { vy = 9.4; y = .01; sound('jump'); } });
      return {
        see: () => Math.min(...obs.map(o => o.x - pos).filter(d => d > -.5)),
        step(dt) {
          foes.forEach(id => { if (G.t >= time[id] && !over.includes(id)) { over.push(id); if (over.length === 1) status(`${nm(id)} כבר ליד הדגל!`); } });
          stun = Math.max(0, stun - dt); const s = speed * (stun > 0 ? .12 : 1) * (G.jolt > 0 ? .55 : 1); pos += s * dt; leg += s * dt;
          if (y > 0) { y += vy * dt; vy -= 25 * dt; if (y <= 0) { y = 0; vy = 0; } }
          for (const o of obs) if (!o.hit && Math.abs(o.x - pos) < .62 && y < .85) { o.hit = 1; if (mercy) { mercy--; status('כמעט נפלת, והמשכת לרוץ. הפעם נסלח.'); } else { stun = 1; sound('bad'); } }
          if (pos >= D || G.t > 45) { const mine = G.t; finish([...foes.filter(i => time[i] < mine).sort((a, b) => time[a] - time[b]), me, ...foes.filter(i => time[i] >= mine).sort((a, b) => time[a] - time[b])]); }
        },
        draw() {
          sky('#1fb6c9', '#ffe9a8'); disc(620, 170, 40, '#fff3b8'); rect(0, 250, W, 90, '#0f9fa8'); rect(0, 330, W, 190, '#ffdf9e'); rect(0, 440, W, 80, '#f0bd6c');
          for (let i = 0; i < 12; i++) { const px = ((i * 190 - pos * 34) % 2280 + 2280) % 2280 - 100; if (px < 900) { rect(px - 6, 210, 13, 130, '#6a3d26'); for (let k = 0; k < 5; k++) { ctx.save(); ctx.translate(px, 212); ctx.rotate(-2.7 + k * .56); ctx.fillStyle = k % 2 ? '#1f9d6b' : '#12734f'; ctx.beginPath(); ctx.ellipse(44, 0, 46, 11, 0, 0, 7); ctx.fill(); ctx.restore(); } } }
          const U = 74, X = q => 180 + (q - pos) * U;
          for (let i = 0; i < 14; i++) { const px = ((i * 70 - pos * U) % 980 + 980) % 980 - 60; rect(px, 470 + i % 3 * 14, 34, 5, '#d79d48'); }
          for (const o of obs) { const ox = X(o.x); if (ox < -60 || ox > 860) continue;
            if (o.k === 'log') { rect(ox - 26, 400, 52, 42, '#7b4427'); rect(ox - 26, 424, 52, 18, '#5a2e20'); disc(ox + 26, 421, 21, '#d99b5a'); disc(ox + 26, 421, 11, '#a86c2c'); }
            else if (o.k === 'rock') { poly('#8d8794', [ox - 34, 442], [ox - 20, 402], [ox + 8, 392], [ox + 32, 442]); poly('#6a6473', [ox + 8, 392], [ox + 32, 442], [ox - 2, 442]); }
            else { const c = Math.sin(G.t * 9) * 5; disc(ox, 424, 20, '#e8432b'); disc(ox - 30, 406 + c, 10, '#e8432b'); disc(ox + 30, 406 - c, 10, '#e8432b'); disc(ox - 8, 408, 6, '#fff'); disc(ox + 8, 408, 6, '#fff'); disc(ox - 8, 408, 3, '#111'); disc(ox + 8, 408, 3, '#111'); } }
          const fx = X(D); if (fx < 900) { rect(fx, 180, 12, 262, '#5a2e20'); poly('#d7263d', [fx + 12, 184], [fx + 130, 220], [fx + 12, 262]); }
          const by = 442 - y * 62, a = Math.sin(leg * 4) * 20; ctx.strokeStyle = '#3a2430'; ctx.lineWidth = 13; ctx.lineCap = 'round'; ctx.beginPath();
          ctx.moveTo(172, by - 38); ctx.lineTo(172 + (y ? 20 : a), by - 4); ctx.moveTo(188, by - 38); ctx.lineTo(188 - (y ? 14 : a), by - 4); ctx.stroke();
          face(me, 180, by - 28, .86, stun > 0 ? .5 : .06);
          rect(0, 0, W, 92, 'rgba(8,60,74,.88)'); rect(60, 66, 680, 6, '#8ff0e3'); poly('#ff4b2b', [742, 30], [742, 72], [778, 48]);
          foes.forEach(id => face(id, 60 + 680 * Math.min(1, G.t / time[id]), 78, .42, 0)); face(me, 60 + 680 * Math.min(1, pos / D), 82, .54);
        }
      };
    },
    // ---- the slingshot ----
    sling() {
      const T = 25, goal = {}, score = {}; foes.forEach(id => { goal[id] = Math.max(1, Math.round(form(id, key) * 1.5 + 13)); score[id] = 0; });
      let mine = 0, cool = 0, shots = [], pops = [];
      const R = 30 + st.hand * 1.6, nuts = [0, 1, 2, 3, 4].map(i => ({ row: i % 3, x: rnd(100, 700), v: (90 + i * 34) * (i % 2 ? 1 : -1), gold: i === 4, dead: 0 }));
      one('שחרור', () => { if (cool <= 0 && !G.over) { cool = .5; shots.push({ y: 440 }); sound('jump'); } });
      return {
        see: () => nuts.some(n => n.dead <= 0 && Math.abs(n.x + n.v * (330 - n.row * 85) / 900 - 400) < R * .9),
        step(dt) {
          cool -= dt; const q = G.jolt > 0 ? 2.3 : 1;
          for (const n of nuts) { if (n.dead > 0) { n.dead -= dt; if (n.dead <= 0) { n.x = n.v > 0 ? -50 : 850; } continue; } n.x += n.v * q * dt; if (n.x > 860 && n.v > 0 || n.x < -60 && n.v < 0) n.v *= -1; }
          for (const s of shots) { s.y -= 900 * dt; for (const n of nuts) if (!s.used && n.dead <= 0 && Math.abs(n.x - 400) < R * (n.gold ? .8 : 1) && Math.abs(s.y - (110 + n.row * 85)) < 30) { s.used = 1; n.dead = rnd(.5, 1.1); mine += n.gold ? 2 : 1; pops.push({ x: n.x, y: 110 + n.row * 85, t: .7, s: n.gold ? '+2' : '+1' }); sound('good'); } }
          shots = shots.filter(s => s.y > -20 && !s.used); pops.forEach(p => p.t -= dt); pops = pops.filter(p => p.t > 0);
          foes.forEach(id => score[id] = Math.floor(goal[id] * Math.min(1, G.t / (T - .6))));
          if (G.t >= T) { foes.forEach(id => score[id] = goal[id]); finish([me, ...foes].sort((a, b) => (b === me ? mine + .5 : score[b]) - (a === me ? mine + .5 : score[a])), Object.fromEntries([[me, mine], ...foes.map(i => [i, goal[i]])].map(([i, s]) => [i, s + ' פגיעות']))); }
        },
        draw() {
          sky('#ffd25e', '#f7895a'); rect(0, 0, 60, H, '#5a3324'); rect(40, 0, 20, H, '#3e2016'); rect(740, 0, 60, H, '#5a3324'); rect(740, 0, 20, H, '#3e2016');
          for (let r = 0; r < 3; r++) rect(0, 74 + r * 85, W, 5, '#6b3520');
          ctx.setLineDash([4, 16]); ctx.strokeStyle = 'rgba(60,20,30,.45)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(400, 60); ctx.lineTo(400, 380); ctx.stroke(); ctx.setLineDash([]);
          for (const n of nuts) if (n.dead <= 0) { const y = 110 + n.row * 85, r = R * (n.gold ? .8 : 1); rect(n.x - 2, y - 36, 4, 20, '#3e2016'); disc(n.x, y, r, n.gold ? '#ffcb2e' : '#6b3a1e'); disc(n.x + r * .2, y + r * .2, r * .72, n.gold ? '#f0a800' : '#4d2812'); disc(n.x - r * .32, y - r * .34, r * .2, n.gold ? '#fff6cf' : '#a5673c'); }
          for (const s of shots) disc(400, s.y, 11, '#3a3340');
          for (const p of pops) text(p.s, p.x, p.y - 30 * (.7 - p.t), 54, '#7b1030');
          poly('#0d4a38', [0, 420], [400, 400], [800, 420], [800, 520], [0, 520]); face(me, 306, 536, 1.05);
          ctx.strokeStyle = '#5a2e20'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(400, 470); ctx.lineTo(400, 436); ctx.lineTo(376, 404); ctx.moveTo(400, 436); ctx.lineTo(424, 404); ctx.stroke();
          foes.forEach((id, i) => { const x = i % 2 ? 90 + Math.floor(i / 2) * 110 : 710 - Math.floor(i / 2) * 110; face(id, x, 520, .72); disc(x + 34, 432, 25, '#fff'); text(score[id], x + 34, 445, 40, '#7b1030'); });
          disc(470, 432, 32, '#ff4b2b'); text(mine, 470, 448, 50); text(Math.ceil(Math.max(0, T - G.t)), 400, 52, 58, '#4b1226');
        }
      };
    },
    // ---- making fire ----
    fire() {
      const time = {}, all = [me, ...foes]; foes.forEach(id => time[id] = 26 - form(id, key) * 1.05 + rnd(0, 2));
      let h = 8, ph = 0, zone = rnd(.25, .75), wide = .11 + ease * .06, flash = 0;
      const needle = () => (1 - Math.cos(ph)) / 2;
      one('לנשוף', () => { if (G.over) return; if (Math.abs(needle() - zone) < wide) { h += 8.5; flash = .3; sound('good'); zone = rnd(.18, .82); } else if (mercy) { mercy--; status('נשיפה עקומה, אבל האש סלחה.'); } else { h = Math.max(4, h - 5); flash = -.3; sound('bad'); } });
      return {
        see: () => Math.abs(needle() - zone) / wide,
        step(dt) {
          ph += dt * (3.1 + G.t * .03) * (G.jolt > 0 ? 2.2 : 1); h = Math.max(4, h - .9 * dt); flash -= Math.sign(flash) * Math.min(Math.abs(flash), dt);
          const first = foes.filter(id => G.t >= time[id]).sort((a, b) => time[a] - time[b])[0];
          if (h >= 100) finish([me, ...foes.slice().sort((a, b) => time[a] - time[b])]);
          else if (first) { const rate = id => id === me ? h / 100 : G.t / time[id]; finish(all.slice().sort((a, b) => rate(b) - rate(a))); }
        },
        draw() {
          sky('#22092b', '#7b1f4b'); poly('#28091f', [0, 430], [400, 410], [800, 430], [800, 520], [0, 520]);
          const n = all.length; all.forEach((id, i) => {
            const x = W - (W / n) * (i + .5), p = id === me ? h / 100 : Math.min(1, G.t / time[id]), k = .4 + p * 1.5;
            face(id, x + 105, 440, n > 3 ? .8 : 1.15); rect(x - 92, 130, 9, 300, '#5a2e20'); rect(x + 58, 130, 9, 300, '#5a2e20'); if (p < 1) rect(x - 92, 150, 158, 7, '#f2dca8');
            ctx.save(); ctx.translate(x - 12, 430); ctx.scale(k * 1.5, k * (2.35 + Math.sin(G.t * 11 + i) * .12));
            ctx.fillStyle = '#ff5a1f'; ctx.fill(FLAME[0]); ctx.fillStyle = '#ffc93c'; ctx.fill(FLAME[1]); ctx.restore();
            rect(x - 60, 424, 96, 14, '#6b3520');
          });
          rect(150, 462, 500, 34, flash > 0 ? '#2d6b45' : flash < 0 ? '#8c1c1c' : '#4b1a40'); rect(150 + 500 * (zone - wide), 462, 1000 * wide, 34, '#ffc93c'); rect(150 + 500 * needle() - 5, 452, 10, 54, '#fff');
        }
      };
    }
  };

  function finish(ids, notes = {}) {
    if (G.over) return; G.over = true; sound(ids[0] === me ? 'win' : 'drum'); game.draw();
    setTimeout(() => { if (!play.stop) return; play.stop = null; cancelAnimationFrame(raf); cleanup.forEach(f => f()); controls.innerHTML = ''; done(ids.map(id => ({ id, note: notes[id] || '' }))); }, 1100);
  }
  const game = games[key]();
  function frame(now) {
    const dt = Math.min(.034, (now - (last || now)) / 1000); last = now;
    if (!G.over) {
      G.t += dt; if (G.jolt > 0) G.jolt -= dt;
      if (!G.jolted && G.t > joltAt) { G.jolted = 1; G.jolt = joltLen; status(CAST[me].jolt); sound('bad'); }
      game.step(dt);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); game.draw();
    raf = requestAnimationFrame(frame);
  }
  play.see = game.see;   // read by test/challenges.test.js
  play.stop = () => { G.over = true; cancelAnimationFrame(raf); cleanup.forEach(f => f()); play.stop = null; };
  raf = requestAnimationFrame(frame);
  return new Promise(r => done = r);
}
let FLAME, SIGN_IMG;
if (typeof Path2D !== 'undefined') {
  FLAME = [new Path2D('M0 0C-16-4-18-22-8-34C-8-26-3-26-2-32C-3-44 4-52 8-58C8-46 20-36 17-18C15-6 8 0 0 0Z'), new Path2D('M1-1C-9-4-9-16-3-24C-2-18 3-20 4-30C12-22 13-6 1-1Z')];
  SIGN_IMG = SIGNS.map(([, c, p]) => { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 48 48" fill="${c}" stroke="${c}">${p}</svg>`); return i; });
}
if (typeof module !== 'undefined') module.exports = { CH, form, simulate, rnd, pick, shuffle };
