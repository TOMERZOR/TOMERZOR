// node test/challenges.test.js [challenge] [folder for pictures] : a bot with a person's reaction time plays every challenge as every
// contestant, on a clock that runs fast, and prints how often it wins.
const { chromium } = require('playwright'), path = require('path'), only = process.argv[2], shots = process.argv[3];
(async () => {
  const b = await chromium.launch(), size = { pole: 6, signs: 5, run: 4, sling: 3, fire: 2 };
  await Promise.all(Object.keys(size).filter(k => !only || k === only).map(async key => {
    const p = await b.newPage({ viewport: { width: 800, height: 700 } }); p.on('pageerror', e => { console.log(key, 'ERROR', e.message); process.exitCode = 1; });
    await p.addInitScript(() => { // the fast clock: every frame is 16 ms, and frames follow at once
      let now = 0; const mc = [], ch = new MessageChannel(); ch.port1.onmessage = () => { now += 16; window.__now = now; const f = mc.splice(0); window.__bot?.(now); f.forEach(g => g(now)); };
      window.requestAnimationFrame = f => { mc.push(f); if (mc.length === 1) ch.port2.postMessage(0); return 0; };
      const st = window.setTimeout; window.setTimeout = (f, t, ...a) => st(f, t / 100, ...a);
    });
    await p.goto('file://' + path.join(__dirname, '../index.html'), { waitUntil: 'domcontentloaded' });
    const res = await p.evaluate(async ([key, n]) => {
      const nil = new Proxy(function () {}, { get: () => nil, set: () => true, apply: () => nil }), cv = { getContext: () => nil, addEventListener() {}, removeEventListener() {} }; // drawing is slow and the bot needs none
      const out = {}, t0 = performance.now(), wins = {}, games = {}; IDS.forEach(i => wins[i] = games[i] = 0);
      const ctl = document.createElement('div'); document.getElementById('panel').replaceChildren(ctl); 
      for (let i = 0; i < 60 && performance.now() - t0 < 40000; i++) {
        for (const me of IDS) {
          const past = []; let next = 0;
          window.__bot = t => {
            if (!play.stop || !play.see) return; past.push(play.see()); const old = past[Math.max(0, past.length - 13)]; // 200 ms behind
            const B = ctl.querySelectorAll('button'), tap = k => B[k]?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })), up = k => B[k]?.dispatchEvent(new PointerEvent('pointerup'));
            if (key === 'pole') { if (t < next) return; next = t + 70; const e = old + rnd(-.06, .06); up(0); up(1); if (e > .05) tap(0); else if (e < -.05) tap(1); }
            if (key === 'signs' && t > next && old >= 0) { next = t + 420; past.length = 0; tap(Math.random() < .035 ? (old + 1) % 6 : old); }
            if (key === 'run' && t > next && play.see() < 1.35 + rnd(-.35, .35)) { next = t + 700; if (Math.random() < .93) tap(0); }
            if (key === 'sling' && t > next && Math.random() < (play.see() ? .16 : .012)) { next = t + 520; tap(0); }
            if (key === 'fire' && t > next && play.see() < 1.25 && Math.random() < .22) { next = t + 330; tap(0); }
          };
          const foes = shuffle(IDS.filter(x => x !== me)).slice(0, n - 1);
          const r = await play(key, me, foes, { canvas: cv, controls: ctl, status() {}, sound() {} }); const at = r.findIndex(x => x.id === me); if (r.length !== n || at < 0) throw Error('bad ranking'); games[me]++; if (!at) wins[me]++; if (r[at].note) (out.scores ||= []).push(parseInt(r[at].note));
        }
      }
      for (const me of IDS) out[me] = Math.round(100 * wins[me] / games[me]) + '% of ' + games[me];
      return out;
    }, [key, size[key]]);
    console.log(key.padEnd(6), `${size[key]} players`, JSON.stringify(res));
    await p.close();
    if (shots) {  // pictures, on the normal clock
      const q = await b.newPage({ viewport: { width: 800, height: 520 } }); await q.goto('file://' + path.join(__dirname, '../index.html'), { waitUntil: 'domcontentloaded' });
      await q.evaluate(([key, n]) => { const cv = document.getElementById('cv'); cv.hidden = false; cv.style.cssText = 'position:fixed;inset:0;width:800px;height:520px;z-index:9'; const c = document.createElement('div'); document.body.append(c); window.c = c; play(key, 'mich', IDS.slice(0, n - 1), { canvas: cv, controls: c, status() {}, sound() {} }); }, [key, size[key]]);
      for (let i = 0; i < 2; i++) { await q.waitForTimeout(1500); await q.evaluate(k => { if (k !== 'pole') c.querySelector('button')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }, key); await q.waitForTimeout(170); await q.screenshot({ path: `${shots}/${key}-${i}.png` }); }
    }
  }));
  await b.close();
})();
