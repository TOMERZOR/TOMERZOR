// The social game: who likes whom, who votes for whom. No drawing and no page in here, so it can be tested on its own.
// S is one season, plain data that can be saved as JSON.
if (typeof module !== 'undefined') { Object.assign(globalThis, require('./cast.js'), require('./challenges.js'), require('./story.js')); }

function newSeason(me) {
  const S = { v: 1, me: me || null, ep: 0, phase: 0, alive: [...IDS], jury: [], rel: {}, ally: [], wins: {}, moves: {}, bonus: 0,
    idol: { by: null, used: false }, hint: 0, used: [], qs: [], log: [], immune: null, e: null };
  for (const a of IDS) { S.rel[a] = {}; S.wins[a] = 0; S.moves[a] = 0;
    for (const b of IDS) if (a !== b) S.rel[a][b] = Math.round(rnd(-12, 16) + (CAST[b].stats.soc - 5.5) * 1.2); }
  return S;
}
const clamp = v => Math.max(-100, Math.min(100, Math.round(v)));
const like = (S, a, b, d) => { if (a !== b) S.rel[a][b] = clamp(S.rel[a][b] + d); };
const both = (S, a, b, d) => { like(S, a, b, d); like(S, b, a, d * .7); };
const playing = S => !!S.me && S.alive.includes(S.me);
const rest = S => S.alive.filter(i => i !== S.me);
const allied = (S, a, b) => S.ally.some(p => p.includes(a) && p.includes(b));
const befriend = (S, a, b) => { if (!allied(S, a, b)) S.ally.push([a, b]); };

// The start of an episode's plotting: fresh moods and nobody promised anything.
function startEpisode(S) {
  S.immune = null; S.e = { mood: {}, push: {}, promise: {}, vow: null, heat: {} };
  for (const a of IDS) { S.e.mood[a] = {}; S.e.push[a] = {}; for (const b of IDS) S.e.mood[a][b] = rnd(30); }
}
const threat = (S, id) => { const s = CAST[id].stats; return (s.str + s.spd + s.head + s.hand) * .5 + S.wins[id] * 11 + S.moves[id] * 4 + (S.e?.heat[id] || 0) - (id === 'bloom' ? 2 : 0); };

// How much voter a wants target b out, and which reason leads.
function want(S, a, b) {
  const hate = -S.rel[a][b] * .7, fear = threat(S, b) * .5;
  return { v: hate + fear + S.e.mood[a][b] + (S.e.push[a][b] || 0) + (S.e.promise[a] === b ? 48 : 0) - (allied(S, a, b) ? 34 : 0), why: hate > fear - 14 ? 'hate' : 'threat' };
}
// What each computer player means to vote right now, after friends have had time to agree among themselves.
function plans(S, eligible = S.alive.filter(i => i !== S.immune)) {
  const voters = rest(S), P = {};
  const top = (a, extra = () => 0) => eligible.filter(b => b !== a).map(b => [want(S, a, b).v + extra(b), b]).sort((x, y) => y[0] - x[0])[0]?.[1];
  voters.forEach(a => P[a] = top(a));
  for (let k = 0; k < 3; k++) for (const a of voters)
    P[a] = top(a, b => voters.reduce((t, c) => t + (c !== a && P[c] === b ? (allied(S, a, c) ? 16 : S.rel[a][c] > 15 ? 7 : 2) : 0), 0));
  return P;
}
// Asking a computer player to vote for someone.
function pitch(S, npc, target) {
  if (npc === target) return false;
  const now = plans(S)[npc], gap = want(S, npc, now).v - want(S, npc, target).v;
  const trust = S.rel[npc][S.me] * .5 + (allied(S, npc, S.me) ? 24 : 0) + CAST[S.me].stats.soc * 2;
  const yes = now === target || gap < 14 + trust + rnd(-8, 10);
  if (yes) { S.e.promise[npc] = target; like(S, npc, S.me, 4); } else { like(S, npc, S.me, -4); if (allied(S, npc, target)) like(S, npc, S.me, -10); }
  return yes;
}
function askAlliance(S, npc) {
  const yes = S.rel[npc][S.me] + rnd(-12, 12) > 14;
  if (yes) { befriend(S, npc, S.me); both(S, npc, S.me, 12); } else like(S, npc, S.me, -3);
  return yes;
}
// The two who like each other most may shake hands on it.
function npcAlliance(S) {
  const r = rest(S), c = [];
  for (const a of r) for (const b of r) if (a < b && !allied(S, a, b)) c.push([S.rel[a][b] + S.rel[b][a], a, b]);
  c.sort((x, y) => y[0] - x[0]);
  if (c[0] && c[0][0] > 14 && S.alive.length > 3) { befriend(S, c[0][1], c[0][2]); both(S, c[0][1], c[0][2], 8); return [c[0][1], c[0][2]]; }
  return null;
}
// Computer players' votes. Bloom sometimes writes the wrong name, his own included.
function npcVotes(S, eligible) {
  const P = plans(S, eligible);
  return rest(S).map(v => { let t = P[v], oops = false; if (v === 'bloom' && Math.random() < .1) { const o = pick(eligible); oops = o !== t; t = o; } return { v, t, oops }; }).filter(x => x.t);
}
function count(votes, safe) {
  const n = {}; votes.forEach(x => { if (x.t !== safe) n[x.t] = (n[x.t] || 0) + 1; });
  const max = Math.max(0, ...Object.values(n)); return { n, top: Object.keys(n).filter(k => n[k] === max) };
}
// Does a computer player holding the idol feel the heat tonight?
function npcIdol(S, votes) {
  const h = S.idol.by; if (!h || h === S.me || S.idol.used || S.immune === h || !S.alive.includes(h)) return null;
  const against = votes.filter(x => x.t === h).length;
  return Math.random() < (against >= 2 ? .6 : against ? .25 : .08) || S.alive.length === 3 ? h : null;
}
function eliminate(S, id) { S.alive = S.alive.filter(i => i !== id); S.jury.push(id); S.ally = S.ally.filter(p => !p.includes(id)); }

// After the names are read: broken promises, and hard feelings toward whoever wrote your name.
function aftermath(S, votes) {
  const mine = votes.find(x => x.v === S.me), hurt = [];
  if (mine) for (const npc of rest(S)) if (S.e.promise[npc] && S.e.promise[npc] !== mine.t && S.e.promise[npc] !== S.immune) { like(S, npc, S.me, -22); hurt.push(npc); }
  votes.forEach(x => { if (x.v !== x.t) like(S, x.t, x.v, -14); });
  return hurt;
}
// The jury's last vote. Each member picks who should WIN.
function juryScore(S, j, f, other) {
  return S.rel[j][f] * .55 + S.wins[f] * 7 + S.moves[f] * 5 + (f === S.me ? S.bonus : (CAST[f].stats.soc - 5) * .5) + rnd(22);
}
const juryVotes = (S, two, mine) => S.jury.map(j => ({ v: j, t: j === S.me && mine ? mine : juryScore(S, j, two[0]) >= juryScore(S, j, two[1]) ? two[0] : two[1] }));

// A whole season with nobody playing. Returns the winner. Used by the tests to see that everyone has a chance.
function autoSeason() {
  const S = newSeason(null), keys = EPISODES.map(e => e.challenge);
  while (S.alive.length > 2) {
    startEpisode(S);
    shuffle(DRAMAS.filter(d => d.who.every(i => S.alive.includes(i)))).slice(0, 2).forEach(d => applyDrama(S, d));
    S.immune = simulate(keys[S.ep], S.alive)[0]; S.wins[S.immune]++; npcAlliance(S);
    const el = S.alive.filter(i => i !== S.immune), votes = npcVotes(S, el), c = count(votes);
    const out = c.top.length === 1 ? c.top[0] : simulate('fire', c.top).pop();
    aftermath(S, votes); eliminate(S, out); S.log.push(out); S.ep++;
  }
  startEpisode(S); const two = [...S.alive], im = simulate('fire', two)[0]; S.wins[im]++;
  const v = juryVotes(S, two); v.push({ v: 'im', t: im });
  S.winner = v.filter(x => x.t === two[0]).length > v.length / 2 ? two[0] : two[1]; S.log.push(two.find(i => i !== S.winner)); S.ep++;
  return S;
}
function applyDrama(S, d) {
  if (d.all) S.alive.forEach(i => { if (i !== d.all[0]) like(S, i, d.all[0], d.all[1]); });
  (d.fx || []).forEach(([a, b, n]) => like(S, a, b, n));
}
if (typeof module !== 'undefined') module.exports = { newSeason, autoSeason, startEpisode, plans, pitch, count, eliminate, juryVotes, npcVotes, aftermath };
