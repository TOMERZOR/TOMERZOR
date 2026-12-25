// node test/season.test.js : plays thousands of seasons and checks the rules and the balance.
const assert = require('assert'); const S = require('../js/season.js');
const N = 6000, win = {}, first = {};
for (let i = 0; i < N; i++) {
  const s = S.autoSeason();
  assert.equal(s.ep, 5); assert.equal(s.log.length, 5); assert.equal(new Set([...s.log, s.winner]).size, 6);
  win[s.winner] = (win[s.winner] || 0) + 1; first[s.log[0]] = (first[s.log[0]] || 0) + 1;
}
const pc = o => Object.fromEntries(IDS.map(i => [i, Math.round(100 * (o[i] || 0) / N) + '%']));
console.log('wins     ', pc(win)); console.log('out first', pc(first));
for (const i of IDS) assert(win[i] > N * .06 && win[i] < N * .35, i + ' is out of balance');
// Every episode must have a scene for whoever is left, for every possible pair and player.
for (const me of IDS) for (const o of IDS) if (me !== o) assert(EVENTS.filter(e => !e.need.includes(me) && e.need.every(x => x === o)).length >= 3);
console.log('ok');
