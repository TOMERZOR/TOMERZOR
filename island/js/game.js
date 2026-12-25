// The show itself: pages, choices, the five phases of an episode, sound and saving.
{
const $ = id => document.getElementById(id);
const KEY = 'last-on-the-island';
const PHASES = ['open', 'camp', 'challenge', 'strategy', 'council'];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
let S = null, run = 0;

// ---------- words ----------
const you = s => s.replace(/\{([^|{}]*)\|([^|{}]*)\}/g, (_, m, f) => S?.me && CAST[S.me].g === 'f' ? f : m);
const about = (s, t) => s.replace(/\{t\}/g, nm(t)).replace(/\[([^|\]]*)\|([^|\]]*)\]/g, (_, m, f) => gx(t, m, f));
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ו' + a[a.length - 1];
const P = (...t) => t.flat().filter(Boolean).map(x => `<p>${you(x)}</p>`).join('');
const say = (id, t) => `<div class="say">${head(id)}<div><b>${nm(id)}</b>${you(t)}</div></div>`;
const host = t => `<div class="say"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#ff5a2b"/><path d="M24 40C12 37 12 24 20 14c1 6 4 6 5 2 0-5 2-8 4-10 1 8 9 12 8 21-1 8-7 12-13 13Z" fill="#fff1e2"/></svg><div><b>המנחה</b>${you(t)}</div></div>`;
const feel = v => v > 45 ? 'חברות אמת' : v > 18 ? 'חיבה' : v > -10 ? 'ניטרלי' : v > -38 ? 'חשדנות' : 'עוינות';

// ---------- sound ----------
let ac, sound = true; try { sound = localStorage.getItem(KEY + '-mute') !== '1'; } catch {}
function sfx(n, i = 0) {
  if (!sound) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const tone = (f, d, at = 0, type = 'triangle', v = .16, to) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); };
    const hiss = (d, f, v = .2) => { const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), c = b.getChannelData(0); for (let k = 0; k < c.length; k++) c[k] = (Math.random() * 2 - 1) * (1 - k / c.length) ** 2; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = 'lowpass'; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(ac.destination); s.start(); };
    ({ drum: () => tone(120, .45, 0, 'sine', .5, 45), tribal: () => [0, .28, .42].forEach(t => tone(130, .4, t, 'sine', .45, 48)), jump: () => tone(280, .16, 0, 'triangle', .12, 560), good: () => { tone(620, .12); tone(930, .16, .07); }, bad: () => tone(170, .28, 0, 'sawtooth', .1, 80), splash: () => hiss(.5, 1400), snuff: () => hiss(1.1, 3200, .3), note: () => tone([330, 392, 440, 523, 587, 659][i], .3), win: () => [392, 523, 659, 784].forEach((f, k) => tone(f, .35, k * .12)) })[n]?.();
  } catch {}
}

// ---------- page ----------
function paint(kind, cast = [], speaker) {
  document.body.dataset.s = kind; $('art').innerHTML = scene(kind, cast, speaker); $('art').hidden = false; $('cv').hidden = true; $('status').hidden = true;
}
function hud() {
  $('hud').hidden = !S; if (!S) return;
  $('ep').textContent = `פרק ${S.ep + 1} מתוך 5`;
  $('torches').innerHTML = IDS.map(id => { const on = S.alive.includes(id); return `<div role="listitem" class="tor${on ? '' : ' out'}${id === S.me ? ' me' : ''}${id === S.immune ? ' im' : ''}">${head(id).replace('<svg', '<svg class="h"')}${on ? `<svg class="f" viewBox="-14 -62 36 66" aria-hidden="true">${flame(0, 0, 1)}</svg>` : ''}<span>${nm(id)}</span><i class="vh">${on ? '' : gx(id, 'הודח', 'הודחה')}${id === S.immune ? 'חסינות' : ''}${id === S.me ? 'השחקן שלך' : ''}</i></div>`; }).join('');
}
// Shows one page and waits for a choice. Resolves to the index of the chosen button.
// A new season started meanwhile leaves the old one waiting for ever, on purpose.
function page({ title, html = '', opts = ['המשך'], tag = 'h2' }) {
  const token = run, box = $('panel');
  const single = opts.length === 1 && typeof opts[0] === 'string';
  const buttons = single ? `<button type="button" class="go" data-i="0">${you(opts[0])}</button>`
    : `<div class="opts">${opts.map((o, i) => { o = typeof o === 'string' ? { t: o } : o; return `<button type="button" class="opt${o.main ? ' main' : ''}" data-i="${i}"${o.off ? ' disabled' : ''}>${o.id ? head(o.id) : ''}<span>${you(o.t)}</span>${o.d ? `<small>${you(o.d)}</small>` : ''}</button>`; }).join('')}</div>`;
  box.innerHTML = `${title ? `<${tag}>${you(title)}</${tag}>` : ''}${html}${opts.length ? buttons : ''}`;
  scrollTo({ top: 0, behavior: 'instant' }); box.focus({ preventScroll: true }); hud();
  return new Promise(r => box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { if (token !== run) return; sfx('drum'); r(+b.dataset.i); }));
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s?.v === 1 && s.phase < 5 && s.ep < 5 ? s : null; } catch { return null; } };
const forget = () => { try { localStorage.removeItem(KEY); } catch {} };

// ---------- choosing ----------
async function start() {
  run++; play.stop?.(); S = null; paint('beach', IDS); hud(); const old = load();
  const box = $('panel');
  box.innerHTML = `<h1>האחרון על האי</h1><p>שישה מתמודדים, חמישה פרקים, הדחה אחת בכל פרק. בחרו את מי לשחק, ונסו להישאר אחרונים.</p>
    ${old ? `<button type="button" class="go" id="b-cont">להמשיך את העונה: פרק ${old.ep + 1}${old.me ? ', ' + nm(old.me) : ''}</button>` : ''}
    <div class="cards">${IDS.map(id => `<button type="button" class="card" data-id="${id}" style="--c:${{ itai: '#a5152b', crow: '#2d2a4a', daniel: '#4a5626', bloom: '#a82f5c', yak: '#8a4b08', mich: '#0a6468' }[id]}">${bust(id)}<b>${CAST[id].full}</b><span>${CAST[id].pro}</span><span>אבל ${CAST[id].con}</span></button>`).join('')}</div>
    <div class="opts"><button type="button" class="opt" id="b-watch"><span>רק לצפות בעונה</span><small>המחשב משחק את כולם, ומספר את הסיפור עד הזוכה</small></button></div>`;
  box.querySelectorAll('.card').forEach(b => b.onclick = () => { sfx('drum'); confirm(b.dataset.id); });
  $('b-watch').onclick = () => { sfx('tribal'); begin(newSeason(null)); };
  if (old) $('b-cont').onclick = () => { sfx('tribal'); begin(old); };
}
async function confirm(id) {
  const c = CAST[id], n = { str: 'כוח', spd: 'מהירות', head: 'ראש', hand: 'דיוק', soc: 'קסם אישי' };
  paint('beach', [id]);
  const k = await page({ title: c.full, html: `<p><strong>יתרון:</strong> ${c.pro}. <strong>חיסרון:</strong> ${c.con}.</p><dl>${Object.keys(n).map(s => `<dt>${n[s]}</dt><dd class="bar" role="img" aria-label="${c.stats[s]} מתוך 10"><i style="width:${c.stats[s] * 10}%"></i></dd>`).join('')}</dl><p>${c.play.join('. ')}.</p>`,
    opts: [{ t: `לצאת לאי בתור ${nm(id)}`, main: 1 }, 'לבחור מישהו אחר'] });
  if (k) start(); else { sfx('tribal'); begin(newSeason(id)); }
}
async function begin(season) {
  run++; const token = run; S = season;
  while (S.ep < 5 && token === run) {
    save(); await ({ open, camp, challenge, strategy, council })[PHASES[S.phase]]();
    if (token !== run) return;
    if (++S.phase === 5) { S.phase = 0; S.ep++; }
  }
}
const final = () => S.alive.length === 2;

// ---------- 1. the episode opens ----------
async function open() {
  const E = EPISODES[S.ep]; startEpisode(S); paint('beach', S.alive);
  const last = S.log[S.log.length - 1];
  await page({ title: `פרק ${S.ep + 1}: ${E.title}`, html: (last ? `<p class="dim">בפרק הקודם: ${nm(last.im)} ${gx(last.im, 'זכה', 'זכתה')} בחסינות, ו${nm(last.out)} ${gx(last.out, 'הודח', 'הודחה')}.</p>` : '') + P(E.open) });
}

// ---------- 2. camp ----------
async function camp() {
  if (final()) {
    if (!playing(S)) { paint('beach', S.alive); return void await page({ title: LAST_CHOICE.title, html: P(LAST_CHOICE.text) + S.jury.map(j => say(j, VOICE[j].out[1])).join('') }); }
    paint('beach', S.alive); const k = await page({ title: LAST_CHOICE.title, html: P(LAST_CHOICE.text) + S.jury.filter(j => j !== S.me).map(j => say(j, VOICE[j].out[1])).join(''), opts: LAST_CHOICE.choices });
    const c = LAST_CHOICE.choices[k]; S.jury.forEach(j => like(S, j, S.me, c.fx.jury)); S.moves[S.me] += c.fx.moves || 0;
    return void await page({ title: LAST_CHOICE.title, html: P(c.out) });
  }
  const free = DRAMAS.filter(d => !S.used.includes(d.id) && d.who.every(i => S.alive.includes(i) && i !== S.me));
  if (playing(S)) {
    const fit = EVENTS.filter(e => e.need.every(i => S.alive.includes(i) && i !== S.me));
    const fresh = fit.filter(e => !S.used.includes(e.id)), e = pick(fresh.length ? fresh : fit); S.used.push(e.id);
    const cast = e.need.length ? [...e.need, S.me] : [S.me]; paint('beach', cast);
    const k = await page({ title: e.title, html: P(e.text) + e.say.map(([i, t]) => say(i, t)).join(''), opts: e.choices });
    const c = e.choices[k], fx = c.fx;
    for (const i in fx.rel || {}) both(S, i, S.me, fx.rel[i]); if (fx.all) rest(S).forEach(i => like(S, i, S.me, fx.all)); if (fx.hint) S.hint++;
    const seen = Object.entries(fx.rel || {}).map(([i, d]) => `${nm(i)}: ${d > 0 ? 'היחסים השתפרו' : 'היחסים התקלקלו'}`);
    if (fx.all) seen.push(fx.all > 0 ? 'השבט: היחסים השתפרו' : 'השבט: היחסים התקלקלו'); if (fx.hint) seen.push('יש לך רמז לפסל החסינות');
    await page({ title: e.title, html: P(c.out) + `<p class="dim">${seen.join('. ')}.</p>` });
  }
  const shown = shuffle(free).sort((a, b) => b.who.length - a.who.length).slice(0, playing(S) ? 1 : 2);
  for (const d of shown) {
    S.used.push(d.id); paint('beach', d.who); applyDrama(S, d);
    await page({ title: d.title, html: P(d.text) + d.say.map(([i, t]) => say(i, t)).join('') });
  }
}

// ---------- 3. immunity ----------
async function race(ids) {      // a challenge shown from the side, with nobody at the controls
  $('panel').insertAdjacentHTML('beforeend', `<div class="race">${shuffle(ids).map(id => `<div data-r="${id}" aria-hidden="true">${head(id)}</div>`).join('')}</div>`);
  if (calm) return; const a = [];
  ids.forEach((id, k) => { const row = document.querySelector(`[data-r=${id}]`), w = row.clientWidth - 46, end = 1 - k * .11, f = [0]; for (let i = 1; i < 6; i++) f.push(Math.min(end, Math.max(f[i - 1], i / 6 * end + rnd(-.09, .09)))); f.push(end); a.push(row.firstElementChild.animate(f.map(x => ({ transform: `translateX(${-x * w}px)` })), { duration: 4200, fill: 'forwards' }).finished); });
  await Promise.all(a); sfx('win'); await wait(500);
}
async function contest(key, ids, title, why) {
  const D = CH[key], token = run; paint('arena', ids);
  if (!ids.includes(S.me) || !playing(S)) {
    await page({ title, html: P(why || D.desc), opts: ['להתחיל'] }); const r = simulate(key, ids); $('panel').innerHTML = `<h2>${title}</h2>`; await race(r); if (token !== run) return new Promise(() => {}); return r.map(id => ({ id, note: '' }));
  }
  await page({ title, html: P(why || D.desc) + `<p class="res">${D.how}</p><p class="dim">${D.keys}. מה שעוזר כאן: ${D.perk}.</p>`, opts: ['אני {מוכן|מוכנה}'] });
  const st = $('status'); let off; const status = t => { st.textContent = t; st.hidden = false; clearTimeout(off); off = setTimeout(() => st.hidden = true, 1900); };
  $('panel').innerHTML = `<h2>${title}</h2><div id="ctl"></div><p class="dim">${D.how}</p>`;
  for (const n of ['3', '2', '1']) { st.textContent = n; st.hidden = false; sfx('drum'); await wait(calm ? 300 : 650); if (token !== run) return new Promise(() => {}); } st.hidden = true;
  $('art').hidden = true; $('cv').hidden = false;
  $('stage').scrollIntoView({ block: 'start', behavior: 'instant' });
  const r = await play(key, S.me, ids.filter(i => i !== S.me), { canvas: $('cv'), controls: $('ctl'), status, sound: sfx });
  clearTimeout(off); return r;
}
const ranking = r => `<ol class="rank">${r.map((x, i) => `<li><span>${i + 1}</span>${head(x.id)}<span>${nm(x.id)}</span><span>${x.note}</span></li>`).join('')}</ol>`;
async function challenge() {
  const key = EPISODES[S.ep].challenge, D = CH[key], token = run;
  const r = await contest(key, S.alive, D.name); if (token !== run) return;
  const w = r[0].id, l = r[r.length - 1].id; S.immune = w; S.wins[w]++; paint('arena', [w]);
  if (l === 'itai' && !final()) rest(S).forEach(i => like(S, i, 'itai', -4));
  await page({ title: w === S.me && playing(S) ? 'החסינות שלך!' : `${nm(w)} ${gx(w, 'זוכה', 'זוכה')} בחסינות`,
    html: ranking(r) + say(w, VOICE[w].win) + say(l, VOICE[l].lose) + (final() ? P(`${nm(w)} ${gx(w, 'מקבל', 'מקבלת')} את קול החסינות: קול אחד נוסף בהצבעה האחרונה.`) : P(`אי אפשר להצביע הלילה נגד ${nm(w)}.`)) });
}

// ---------- 4. strategy ----------
async function strategy() {
  if (final()) return speech();
  const pair = S.ep > 0 || Math.random() < .6 ? npcAlliance(S) : null;
  if (S.idol.by === null && Math.random() < .1) S.idol.by = pick(rest(S));
  if (!playing(S)) return plotting(pair);
  const el = () => S.alive.filter(i => i !== S.immune), me = S.me; let pts = me === 'daniel' ? 2 : me === 'yak' ? 4 : 3;
  let p = plans(S); const onMe = Object.values(p).filter(t => t === me).length;
  // somebody comes with an offer
  const from = rest(S).filter(i => p[i] !== me && S.rel[i][me] > -12 && p[i]).sort((a, b) => S.rel[b][me] - S.rel[a][me])[0];
  if (from) {
    const t = p[from]; paint('jungle', [from, me]);
    const k = await page({ title: `${nm(from)} ${gx(from, 'רוצה', 'רוצה')} לדבר`, html: P(`${nm(from)} ${gx(from, 'מושך', 'מושכת')} אותך הצידה, מאחורי העץ הגדול.`) + say(from, `הלילה זה ${nm(t)}. ${gx(from, 'אני סוגר', 'אני סוגרת')} על זה עכשיו. {אתה|את} איתי?`) + say(from, about(pick(VOICE[from][want(S, from, t).why]), t)),
      opts: [{ t: 'לתת מילה', d: `להתחייב להצביע נגד ${nm(t)}. מי שמפר הבטחה משלם על זה` }, { t: 'להגיד שצריך לחשוב', d: 'בלי התחייבות, ובלי נקודות אצלו'.replace('אצלו', gx(from, 'אצלו', 'אצלה')) }] });
    if (!k) { S.e.vow = { to: from, t }; S.e.promise[from] = t; like(S, from, me, 9); } else like(S, from, me, -2);
  } else { paint('jungle', [me]); await page({ title: 'שקט מסביב', html: P('עברת ליד הבאר, ליד המדורה וליד הסוכה. בכל מקום השיחה נגמרה בדיוק כשהגעת.', 'אף אחד לא בא לדבר איתך. זה אף פעם לא סימן טוב.') }); }

  while (pts > 0) {
    paint('jungle', rest(S)); const canSeek = S.idol.by === null && !S.e.sought;
    const others = rest(S);
    const k = await page({ title: 'למי הולכים לדבר?', html: P(`${pts === 1 ? 'נשארה פעולה אחת' : `נשארו ${pts} פעולות`} עד המועצה. ${S.immune === me ? 'יש לך חסינות, אז הלילה בוחרים מי הולך.' : onMe && Math.random() < .7 ? 'השם שלך נאמר היום ליד המדורה.' : 'כל שיחה יכולה להזיז קול.'}`) + (S.idol.by === me && !S.idol.used ? '<p class="res">פסל החסינות בכיס שלך.</p>' : ''),
      opts: [...others.map(i => ({ id: i, t: nm(i), d: `${feel(S.rel[i][me])}${allied(S, i, me) ? ', בברית איתך' : ''}${i === S.immune ? ', חסינות' : ''}${S.e.promise[i] ? `. ${gx(i, 'הבטיח', 'הבטיחה')} להצביע נגד ${nm(S.e.promise[i])}` : ''}` })), { t: 'לחפש את פסל החסינות', d: S.idol.by === me ? S.idol.used ? 'כבר השתמשת בו' : 'כבר אצלך' : S.e.sought ? 'כבר חיפשת היום' : S.hint ? 'יש לך רמז. הסיכוי טוב' : 'בלי רמז, הסיכוי קטן', off: !canSeek && !(S.idol.by && S.idol.by !== me && !S.e.sought) }, { t: 'למועצת השבט', main: 1 }] });
    if (k === others.length + 1) break;
    if (k === others.length) { pts--; await seek(); continue; }
    if (await talk(others[k], el())) pts--;
  }
}
async function seek() {
  const me = S.me; S.e.sought = 1; paint('jungle', [me]);
  const loud = me === 'crow' ? .65 : .25, heard = Math.random() < loud, found = S.idol.by === null && Math.random() < .22 + S.hint * .4;
  if (found) { S.idol.by = me; sfx('win'); } else sfx('bad'); if (heard) rest(S).forEach(i => like(S, i, me, -5));
  await page({ title: found ? 'פסל החסינות אצלך!' : 'רק אדמה', html: P(found ? 'מתחת לשורש, עטוף בבד: פסל קטן עם פרצוף זועף. אפשר לשלוף אותו במועצה אחרי ההצבעה, והקולות נגדך יימחקו.' : 'חפרת, הזזת אבנים, הכנסת יד לחור שלא היה כדאי להכניס אליו יד. כלום.', heard ? me === 'crow' ? 'דרכת על כל ענף ביער. כל השבט יודע בדיוק מה עשית.' : 'בדרך חזרה מישהו שאל למה יש לך אדמה על הברכיים.' : 'אף אחד לא שם לב שנעלמת.') });
}
async function talk(npc, el) {  // returns true if it used an action
  const me = S.me, N = nm(npc); paint('jungle', [npc, me]);
  const targets = el.filter(i => i !== npc && i !== me);
  const k = await page({ title: `שיחה עם ${N}`, html: P(`היחס אליך: ${feel(S.rel[npc][me])}.`), opts: [
    { t: 'לדבר על החיים', d: 'לשפר את היחסים' }, { t: 'לשאול נגד מי ההצבעה', d: 'מי שמחבב אותך יגיד את האמת' },
    { t: 'להציע שם להדחה', d: targets.length ? 'לנסות להזיז את הקול' : `אין הלילה למי להפנות את הקול`, off: !targets.length }, { t: allied(S, npc, me) ? 'כבר יש ביניכם ברית' : 'להציע ברית', d: 'בני ברית כמעט לא מצביעים זה נגד זה', off: allied(S, npc, me) }, { t: 'לחזור', main: 1 }] });
  if (k === 4) return false;
  let html;
  if (k === 0) {
    const flop = me === 'mich' && Math.random() < .35, d = Math.round(rnd(9, 17)); both(S, npc, me, flop ? -7 : d);
    html = flop ? P('השיחה זרמה יפה. ואז הגיעה הבדיחה.') + say(me, 'למה הסרטן מאחר תמיד? כי הוא בא מהצד!') + P(`${N} ${gx(npc, 'קם והלך', 'קמה והלכה')} להביא מים. יש מים.`)
      : P({ itai: 'דיברתם על כל מה שמעצבן אותו. הרשימה ארוכה. בסוף הוא נראה כמעט רגוע.', crow: 'עזרת לו להוציא ענף מהזקן. ואז עוד אחד. ואז ציפור.', daniel: 'ישבתם. הוא אמר "כן". אמרת "כן". מבחינתו נקשר פה משהו.', bloom: 'הוא סיפר לך סיפור על כלב. אחרי עשר דקות הבנת שזה היה שולחן.', yak: 'הלכת לצידו. הוא רץ לצידך. איכשהו הייתם באותו קצב.', mich: 'היא הראתה לך את לוח התורנויות לשבוע הבא. יש בו צבעים. היא התרגשה.' }[npc]);
  }
  if (k === 1) {
    const real = plans(S)[npc], honest = S.rel[npc][me] + rnd(-20, 30) > -4 || allied(S, npc, me); let t = real;
    if (real === me || !honest) t = honest && real === me ? me : pick(targets.length ? targets : [me]);
    const mix = me === 'bloom' && Math.random() < .3 && targets.length; if (mix) t = pick(targets);
    html = t === me ? say(npc, 'אני לא אשקר לך. השם שלך עלה. הרבה.') + P('לפחות עכשיו זה ברור.') : say(npc, about(pick(VOICE[npc][want(S, npc, t).why]), t)) + P(honest ? `${N} ${gx(npc, 'נראה כן', 'נראית כנה')}.` : `${N} ${gx(npc, 'אמר', 'אמרה')} את זה בלי להסתכל לך בעיניים.`) + (mix ? P('רגע. זה השם שנאמר, או השם של מי שעמד מאחור? לא בטוח שהבנת.') : '');
  }
  if (k === 2) {
    const i = await page({ title: `את מי להציע ל${N}?`, opts: [...targets.map(t => ({ id: t, t: nm(t), d: allied(S, npc, t) ? `${N} ו${nm(t)} קרובים. זה מסוכן` : '' })), { t: 'לחזור', main: 1 }] });
    if (i === targets.length) return false; const t = targets[i], yes = pitch(S, npc, t); if (yes) sfx('good'); else sfx('bad');
    if (yes && plans(S)[npc] === t) S.e.led = t;
    html = say(me, `הלילה, ${nm(t)}. שנינו יודעים שזה נכון.`) + (yes ? say(npc, pick(['סגור. אבל שום מילה ליד המדורה.', `${nm(t)}. חשבתי על זה גם. אני בפנים.`, 'אם זה דולף, זה ממך. סגור.'])) : say(npc, pick([`${nm(t)}? לא. ואני אזכור ששאלת.`, 'לא הלילה.', 'יש לי תוכנית אחרת, ואת השם בה לא תשמע ממני.'.replace('לא תשמע', '{לא תשמע|לא תשמעי}')])));
    if (!yes && me === 'itai') { rest(S).forEach(j => like(S, j, me, -4)); html += P('בעטת בקוקוס. הוא עף רחוק. כולם הסתכלו.'); }
  }
  if (k === 3) { const yes = askAlliance(S, npc); sfx(yes ? 'good' : 'bad'); html = yes ? say(npc, 'עד הסוף?') + say(me, 'עד הסוף.') + P('לחיצת יד. באי הזה אין חוזה חזק מזה, וזה לא הרבה.') : say(npc, pick(['אני עוד לא שם איתך.', 'ברית? דיברנו אולי פעמיים.'])); }
  await page({ title: `שיחה עם ${N}`, html }); return true;
}
async function plotting(pair) {   // the same evening, seen from outside
  if (pair) { paint('jungle', pair); await page({ title: 'ברית חדשה', html: P(`מאחורי המפל, הרחק מהמחנה, ${nm(pair[0])} ו${nm(pair[1])} לוחצים ידיים.`) + say(pair[0], 'שנינו, עד הסוף.') + say(pair[1], 'עד הסוף. או עד שיהיה פחות נוח.') }); }
  const p = plans(S), v = shuffle(Object.keys(p).filter(i => p[i])).slice(0, 3); paint('jungle', v);
  await page({ title: 'מה אומרים כשאין אף אחד', html: v.map(i => say(i, about(pick(VOICE[i][want(S, i, p[i]).why]), p[i]))).join('') + P('הדברים נאמרו למצלמה בלבד. ההצבעה בעוד שעה.'), opts: ['למועצת השבט'] });
}

// ---------- 5. tribal council ----------
async function council() {
  if (final()) return finale();
  const el = S.alive.filter(i => i !== S.immune), me = S.me, token = run; paint('council', S.alive); sfx('tribal');
  const talkers = shuffle(rest(S)).slice(0, 2); let html = P('הלפידים ננעצים בחול. המועצה מתחילה.') + talkers.map((i, n) => host([`${nm(i)}, איך האווירה במחנה?`, `ו${nm(i)}, מה דעתך?`][n]) + say(i, pick(VOICE[i].council))).join('');
  if (playing(S)) {
    if (S.qs.length === HOST_Q.length) S.qs = []; const qi = pick(HOST_Q.map((_, i) => i).filter(i => !S.qs.includes(i))), q = HOST_Q[qi]; S.qs.push(qi);
    const a = q.a[await page({ title: 'מועצת השבט', html: html + host(`${nm(me)}, ${q.q}`), opts: q.a.map(x => x.t) })];
    if (a.all) rest(S).forEach(i => like(S, i, me, a.all)); if (a.mine) S.e.heat[me] = (S.e.heat[me] || 0) + a.mine; if (a.ally) rest(S).forEach(i => allied(S, i, me) && like(S, i, me, a.ally));
    if (a.target) { const t = el.filter(i => i !== me).sort((x, y) => threat(S, y) - threat(S, x))[0]; if (t) { S.e.heat[t] = (S.e.heat[t] || 0) + 11; like(S, t, me, -9); } }
    await page({ title: 'מועצת השבט', html: say(me, a.say) + P(a.need && !S.alive.includes(a.need) || a.need === me ? a.alt : a.note), opts: ['להצבעה'] });
  } else await page({ title: 'מועצת השבט', html, opts: ['להצבעה'] });

  let votes, safe = null, out, first = true;
  for (;;) {
    const can = el.filter(i => i !== safe); if (can.length === 1 && !first) { out = can[0]; break; }
    votes = npcVotes(S, can);
    if (playing(S)) {
      const c = can.filter(i => i !== me); paint('council', [me]);
      const k = c.length > 1 || first ? await page({ title: 'נגד מי ההצבעה שלך?', html: S.e.vow && c.includes(S.e.vow.t) ? `<p class="dim">הבטחת ל${nm(S.e.vow.to)} להצביע נגד ${nm(S.e.vow.t)}.</p>` : '', opts: c.map(i => ({ id: i, t: nm(i), d: S.e.promise && Object.entries(S.e.promise).filter(([n, t]) => t === i && n !== me).map(([n]) => nm(n)).join(', ').replace(/^(.+)$/, 'הבטיחו להצביע כך: $1') })) }) : 0;
      if (c[k]) votes.push({ v: me, t: c[k] });
    }
    if (first && playing(S) && S.idol.by === me && !S.idol.used && S.immune !== me) {
      paint('council', S.alive);
      if (!await page({ title: 'המנחה מחזיק את הקלפי', html: host('אם למישהו יש פסל חסינות והוא רוצה להשתמש בו, זה הזמן.'), opts: [{ t: 'לשלוף את הפסל', d: 'כל הקולות נגדך יימחקו' }, { t: 'לשמור אותו', d: S.ep === 3 ? 'זה הפרק האחרון שבו הוא תקף' : 'אפשר להשתמש בו עד סוף פרק 4' }] })) { safe = me; S.moves[me]++; }
    } else if (first) safe = npcIdol(S, votes);
    if (safe && first) { S.idol.used = true; paint('council', [safe], safe); sfx('win'); await page({ title: `${nm(safe)} ${gx(safe, 'שולף', 'שולפת')} פסל!`, html: P('שקט מוחלט. המנחה מרים את הפסל אל האש, הופך אותו, ומהנהן.') + host(`זה פסל חסינות אמיתי. כל קול נגד ${nm(safe)} לא ייספר.`) }); }
    paint('council', S.alive); await read(votes, safe, first ? 'קריאת הקולות' : 'הצבעה חוזרת');
    if (token !== run) return;
    const c = count(votes, safe); first = false;
    if (!c.top.length) { await page({ title: 'אין אף קול תקף', html: host('כל הקולות נמחקו. מצביעים שוב.') }); continue; }
    if (c.top.length === 1) { out = c.top[0]; break; }
    const r = await contest('fire', c.top, 'תיקו! משימת אש', `${list(c.top.map(nm))} קיבלו מספר קולות שווה. מי שהאש שלו אחרונה, הולך הביתה.`); if (token !== run) return; out = r[r.length - 1].id; break;
  }
  const hurt = aftermath(S, votes); if (S.e.vow && votes.find(x => x.v === me)?.t === S.e.vow.t) like(S, S.e.vow.to, me, 8);
  const mine = votes.find(x => x.v === me); if (mine?.t === out && Object.values(S.e.promise).filter(t => t === out).length) S.moves[me]++;
  if (!playing(S)) { const lead = votes.filter(x => x.t === out).sort((a, b) => CAST[b.v].stats.head - CAST[a.v].stats.head)[0]; if (lead) S.moves[lead.v]++; }
  S.log.push({ im: S.immune, out, votes, safe }); eliminate(S, out); sfx('snuff');
  paint('council', [out]); const oops = votes.find(x => x.oops);
  await page({ title: out === me ? 'הלפיד שלך כבה' : `${nm(out)} ${gx(out, 'הודח', 'הודחה')}`, html: host(`${nm(out)}, השבט אמר את דברו.`) + say(out, VOICE[out].out[0]) + who(votes, safe) + (oops ? P(`בלום התבלבל בשם, וכתב ${oops.t === 'bloom' ? 'את עצמו' : nm(oops.t)}.`) : '') + (hurt.length && S.alive.includes(me) ? P(`${list(hurt.map(nm))} ${hurt.length > 1 ? 'שמו לב' : gx(hurt[0], 'שם לב', 'שמה לב')} שלא הצבעת כמו שסיכמתם.`) : ''), opts: [out === me ? 'לספסל המושבעים' : 'לפרק הבא'] });
  if (out === me) { paint('council', S.jury); if (await page({ title: 'העונה ממשיכה בלעדיך', html: P('מכאן צופים. ובפרק האחרון, אחד הקולות שיבחרו את הזוכה הוא שלך.'), opts: ['להמשיך לצפות', 'להתחיל עונה חדשה'] })) { forget(); start(); } }
}
const who = (v, safe) => `<ul class="who">${v.map(x => `<li>${nm(x.v)} ← ${nm(x.t)}${x.t === safe ? ' (לא נספר)' : ''}</li>`).join('')}</ul>`;
// Reads the names one at a time. The name that decides the night comes as late as possible.
async function read(votes, safe, title, win) {
  const by = {}; votes.forEach(x => (by[x.t] ||= []).push(x)); const g = Object.values(by).sort((a, b) => (b[0].t === safe) - (a[0].t === safe) || a.length - b.length), order = [];
  while (g.some(a => a.length)) g.forEach(a => a.length && order.push(a.shift()));
  $('panel').innerHTML = `<h2>${title}</h2>${host(win ? 'הפעם כותבים את שם מי שמגיע לו לנצח. אני מתחיל.' : 'מי ששמו נקרא הכי הרבה פעמים, יכבה את הלפיד ויעזוב מיד.')}<div class="notes"></div>`; hud(); scrollTo(0, 0);
  const box = document.querySelector('.notes'), token = run;
  for (const x of order) {
    await wait(calm ? 200 : 1500); if (token !== run) return; sfx(x.t === safe ? 'bad' : 'drum');
    box.insertAdjacentHTML('beforeend', `<div class="note${x.t === safe ? ' void' : ''}">${win ? (x.v === 'im' ? `${nm(x.t)} (קול החסינות)` : nm(x.t)) : about(x.v === S.me ? '{t}' : pick(VOICE[x.v].note), x.t)}</div>`);
  }
  await wait(calm ? 200 : 900); if (token !== run) return;
  await new Promise(r => { const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.textContent = 'המשך'; b.onclick = r; $('panel').append(b); b.focus({ preventScroll: true }); });
}

// ---------- the last night ----------
async function speech() {
  paint('council', S.alive); const o = rest(S)[0];
  if (!playing(S)) return void await page({ title: 'הנאומים', html: S.alive.map((i, n) => say(i, n ? 'אני רק רוצה להגיד תודה. וגם שמגיע לי.' : 'הגעתי לכאן כי אף אחד לא עצר אותי בזמן.') + say(i, pick(VOICE[i].council))).join('') });
  const c = SPEECH[await page({ title: 'הנאום האחרון', html: P('ארבעה מושבעים יושבים מולך. אין להם מה להפסיד, ויש להם זיכרון טוב.') + say(o, pick(VOICE[o].council)) + P('עכשיו תורך לדבר.'), opts: SPEECH })];
  if (c.by === 'moves') S.bonus = S.moves[S.me] * 4 + S.wins[S.me] * 3; if (c.by === 'heart') S.bonus = 7;
  if (c.by === 'sorry') S.jury.forEach(j => like(S, j, S.me, S.rel[j][S.me] < 0 ? 24 : 4));
  await page({ title: 'הנאום האחרון', html: say(S.me, c.say) + P(c.note) });
}
async function finale() {
  const two = [...S.alive], me = S.me, token = run; let mine; paint('council', two); sfx('tribal');
  const html = P(`ארבעה מודחים, ${nm(two[0])} ו${nm(two[1])}, ואש אחת.`) + S.jury.filter(j => j !== me).map(j => say(j, VOICE[j].jury)).join('');
  if (S.jury.includes(me)) mine = two[await page({ title: 'המועצה האחרונה', html: html + P('אחד הקולות הוא שלך. למי הוא הולך?'), opts: two.map(i => ({ id: i, t: nm(i), d: `${S.wins[i]} חסינויות` })) })];
  else await page({ title: 'המועצה האחרונה', html, opts: ['לקריאת הקולות'] });
  const votes = juryVotes(S, two, mine); votes.push({ v: 'im', t: S.immune }); await read(votes, null, 'הקולות האחרונים', true); if (token !== run) return;
  const w = count(votes).top[0], out = two.find(i => i !== w), n = votes.filter(x => x.t === w).length;
  sfx('snuff'); S.log.push({ im: S.immune, out, votes, win: w }); paint('council', [out]); eliminate(S, out); S.immune = null;
  await page({ title: `הלפיד של ${nm(out)} כבה אחרון`, html: say(out, VOICE[out].out[0]) + P(`${nm(out)} ${gx(out, 'מסיים', 'מסיימת')} במקום השני. נשאר לפיד אחד.`) });
  forget(); sfx('win'); paint('beach', [w]); const text = summary(w);
  const k = page({ title: w === me ? 'ניצחת! האי שלך' : `${nm(w)} ${gx(w, 'הוא האחרון', 'היא האחרונה')} על האי`, html: P(`${n} קולות מול ${votes.length - n}. שלושים ימים, חמש הדחות, סיר אחד.`) + say(w, VOICE[w].win) + `<div class="row"><button type="button" class="opt" id="b-copy" style="width:auto"><span>להעתיק את סיכום העונה</span></button></div>` + history(), opts: ['עונה חדשה'] });
  $('b-copy').onclick = async e => { const b = e.currentTarget.firstElementChild; try { await navigator.clipboard.writeText(text); b.textContent = 'הועתק'; } catch { b.textContent = 'ההעתקה נחסמה בדפדפן'; } };
  await k; start();
}
const history = () => S.log.map((l, i) => `<section><h3>פרק ${i + 1}: ${EPISODES[i].title}</h3><p>חסינות: ${nm(l.im)}. ${l.win ? `מקום שני: ${nm(l.out)}. ${gx(l.win, 'זוכה', 'זוכה')}: ${nm(l.win)}` : `הדחה: ${nm(l.out)}`}.</p><ul class="who">${l.votes.map(x => `<li>${x.v === 'im' ? 'קול החסינות' : nm(x.v)} ← ${nm(x.t)}${x.t === l.safe ? ' (לא נספר)' : ''}</li>`).join('')}</ul></section>`).join('');
const summary = w => ['האחרון על האי', ...S.log.map((l, i) => `פרק ${i + 1}: חסינות ל${nm(l.im)}, ${l.win ? 'מקום שני' : 'הדחה'}: ${nm(l.out)}`), `הזכייה: ${nm(w)}`].join('\n');

// ---------- the bar at the top ----------
const dlg = $('dlg');
const show = html => { $('dlg-b').innerHTML = html; dlg.showModal(); $('dlg-b').querySelectorAll('[data-x]').forEach(b => b.onclick = () => dlg.close()); };
$('b-log').onclick = () => show(`<h2 id="dlg-t">יומן העונה</h2>${S.log.length ? history() : '<p>עוד לא הייתה הדחה. אחרי מועצת השבט הראשונה יופיעו כאן כל ההצבעות.</p>'}<button type="button" class="go" data-x>לסגור</button>`);
$('b-new').onclick = () => { show('<h2 id="dlg-t">לצאת מהעונה?</h2><p>אפשר לחזור אליה מהמסך הראשי, מתחילת השלב הנוכחי.</p><div class="row"><button type="button" class="go" id="b-yes">למסך הראשי</button><button type="button" class="opt" style="width:auto" data-x><span>להישאר</span></button></div>'); $('b-yes').onclick = () => { dlg.close(); if (S && S.alive.length === 1) forget(); start(); }; };
const mute = () => { $('b-snd').setAttribute('aria-pressed', sound); $('b-snd').textContent = sound ? 'צליל פועל' : 'צליל כבוי'; };
$('b-snd').onclick = () => { sound = !sound; try { localStorage.setItem(KEY + '-mute', sound ? '0' : '1'); } catch {} mute(); sfx('drum'); };
mute(); start();
}
