// node test/play.test.js [folder for pictures] : plays real seasons in a browser, one per contestant and one as a spectator.
const { chromium } = require('playwright'), path = require('path'), shots = process.argv[2];
(async () => {
  const b = await chromium.launch(); let bad = 0;
  await Promise.all(['itai', 'crow', 'daniel', 'bloom', 'yak', 'mich', null].map(async (me, n) => {
    const p = await b.newPage({ viewport: n % 2 ? { width: 390, height: 844 } : { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    p.on('pageerror', e => { bad++; console.log(me, 'ERROR', e.stack.split('\n').slice(0, 3).join(' | ')); });
    await p.goto('file://' + path.join(__dirname, '../index.html'), { waitUntil: 'domcontentloaded' });
    await p.click(me ? `[data-id=${me}]` : '#b-watch'); const seen = {}; let steps = 0; const t0 = Date.now();
    while (Date.now() - t0 < 400000) {
      const s = await p.evaluate(() => ({ h: document.querySelector('#panel h1, #panel h2')?.textContent, act: !!document.querySelector('.act'), cv: !document.getElementById('cv').hidden, copy: !!document.getElementById('b-copy'), wide: document.documentElement.scrollWidth > innerWidth, raw: /[{}\[\]]|undefined|NaN|null/.exec(document.getElementById('panel').innerText)?.[0], n: document.querySelectorAll('#panel [data-i]:not(:disabled), #panel .go').length }));
      if (s.wide || s.raw) { bad++; console.log(me, 'PROBLEM', s, s.raw && await p.innerText('#panel')); }
      if (shots && s.h && !seen[s.h]) { seen[s.h] = 1; await p.screenshot({ path: `${shots}/${me || 'watch'}-${String(++steps).padStart(2, '0')}.png` }); }
      if (s.copy) break;
      await p.evaluate(() => {
        const a = [...document.querySelectorAll('.act:not(:disabled)')];
        if (a.length) return a[Math.floor(Math.random() * a.length)].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
        const o = [...document.querySelectorAll('#panel [data-i]:not(:disabled), #panel .go')].filter(x => !/עונה חדשה|מישהו אחר/.test(x.textContent)); o[Math.floor(Math.random() * o.length)]?.click();
      });
      await p.waitForTimeout(s.act ? 220 : 60);
    }
    const end = await p.innerText('#panel').catch(() => ''); if (!/פרק 5/.test(end)) { bad++; console.log(me, 'DID NOT FINISH', end.slice(0, 200)); } else console.log(me, 'finished:', end.split('\n')[0]);
    if (shots) await p.screenshot({ path: `${shots}/${me || 'watch'}-99.png`, fullPage: true });
    await p.close();
  }));
  await b.close(); console.log(bad ? bad + ' problems' : 'ok'); process.exit(bad ? 1 : 0);
})();
