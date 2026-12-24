// node mic/test/run.js ui [screenshot folder]
// node mic/test/run.js sound
// The two parts are independent and can run at the same time.
// Drives the page in Chromium with a fake microphone, and closes a simulated room around the sound path.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..'), part = process.argv[2], shots = process.argv[3];
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const server = http.createServer((q, s) => {
  const f = path.join(dir, q.url.split('?')[0].replace(/\/$/, '/index.html'));
  if (!f.startsWith(dir) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'text/plain' });
  s.end(fs.readFileSync(f));
});
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name, info); };

// Microphone -> chain -> 200 ms of Bluetooth -> a room with resonances -> the same microphone.
const room = async ({ guarded, loop, voice, loud = 1, tune = 1 }) => {
  const { createChain } = await import('./chain.js');
  const ctx = new AudioContext();
  const chain = createChain(ctx);
  chain.setVolume(5);
  const nodes = [new DelayNode(ctx, { delayTime: 0.2 }),
    ...[[420, 6], [1150, 9], [2700, 7], [4100, 5]].map(([frequency, gain]) => new BiquadFilterNode(ctx, { type: 'peaking', frequency: frequency * tune, gain, Q: 9 })),
    new GainNode(ctx, { gain: loop }), chain.input];
  chain.output.connect(nodes[0]);
  nodes.reduce((a, b) => (a.connect(b), b));
  const noise = new AudioBuffer({ length: ctx.sampleRate, sampleRate: ctx.sampleRate });
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() - 0.5) * 0.004;
  const src = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  src.connect(chain.input); src.start();
  if (voice != null) { // a sung vowel: a rich wave with `voice` Hz of vibrato through two formants
    const o = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 220 });
    const lfo = new OscillatorNode(ctx, { frequency: 5.5 }), depth = new GainNode(ctx, { gain: voice });
    lfo.connect(depth).connect(o.frequency); lfo.start();
    for (const [f, g] of [[600, 0.12], [1100, 0.08]]) o.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: f, Q: 4 })).connect(new GainNode(ctx, { gain: g * loud })).connect(chain.input);
    o.start();
  }
  await ctx.resume();
  const t = guarded && setInterval(chain.guard, 50);
  const over = [];
  for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 1000)); over.push(+chain.level().toFixed(1)); }
  let sum = 0;
  for (let i = 0; i < 20; i++) { sum += chain.level(); await new Promise((r) => setTimeout(r, 50)); }
  clearInterval(t);
  const out = { level: +(sum / 20).toFixed(2), notches: chain.notches(), turnedDown: chain.turnedDown(), eachSecond: over.join(' ') };
  ctx.close();
  return out;
};

server.listen(0, async () => {
  const url = `http://localhost:${server.address().port}/`;
  const args = ['--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'];
  if (part === 'sound') return sound(url, args);
  const browser = await chromium.launch({ args: [...args, '--use-fake-ui-for-media-stream'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, permissions: ['microphone'] });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.opened = [];
    navigator.mediaDevices.getUserMedia = async (c) => { const s = await real(c); window.opened.push({ c, s }); return s; };
  });
  const shot = (n) => shots && page.screenshot({ path: path.join(shots, n + '.png') });
  const state = () => page.textContent('#state');
  const tracks = () => page.evaluate(() => window.opened.map((o) => o.s.getAudioTracks()[0].readyState));

  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  check('starts off', (await state()) === 'כבוי');
  await shot('off');
  await page.click('#power');
  await page.waitForFunction(() => document.documentElement.classList.contains('on'));
  await page.waitForTimeout(1200);
  await shot('on');
  const c = await page.evaluate(() => window.opened[0].c.audio);
  check('call processing is off', c.echoCancellation === false && c.noiseSuppression === false && c.autoGainControl === false);
  check('microphone is live', (await tracks()).at(-1) === 'live');
  if (await page.isVisible('#inputs')) {
    await page.selectOption('#input', { index: 1 });
    await page.waitForTimeout(500);
    const t = await tracks();
    check('switching microphones keeps one open', t.filter((x) => x === 'live').length === 1, t.join());
  }
  for (let i = 0; i < 7; i++) if (await page.isEnabled('#up')) await page.click('#up');
  check('volume stops at 10', (await page.textContent('#volume')) === '10' && await page.isDisabled('#up'));
  await page.click('#power');
  check('tap turns it off', (await state()) === 'כבוי' && (await tracks()).every((x) => x === 'ended'));
  await page.click('#power'); await page.click('#power');
  await page.waitForTimeout(800);
  check('quick double tap leaves nothing open', (await state()) === 'כבוי' && (await tracks()).every((x) => x === 'ended'));
  await page.reload();
  check('volume is remembered', (await page.textContent('#volume')) === '10');
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.waitForTimeout(500);
  await context.setOffline(true);
  await page.reload();
  check('opens offline', (await state()) === 'כבוי');
  await context.setOffline(false);
  for (const [w, h] of [[320, 568], [360, 640], [430, 932], [844, 390], [820, 1180]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.click('#power'); await page.waitForTimeout(500);
    await shot(`${w}x${h}`);
    const bad = await page.evaluate(() => [...document.querySelectorAll('h1,p,button,output,select')].filter((e) => {
      const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1);
    }).map((e) => e.id || e.tagName));
    check(`fits ${w}x${h}`, !bad.length, bad.join());
    const hit = await page.evaluate(() => ['up', 'down'].filter((id) => { const r = document.getElementById(id).getBoundingClientRect(); return [0.06, 0.5, 0.94].some((k) => document.elementFromPoint(r.x + r.width / 2, r.y + r.height * k)?.id !== id); }));
    check(`buttons reachable ${w}x${h}`, !hit.length, hit.join());
    await page.click('#power');
  }

  check('no errors', !errors.length, errors.join(' | '));
  await browser.close();

  const strict = await chromium.launch({ args });
  const p = await (await strict.newContext({ permissions: [] })).newPage();
  await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('', 'NotAllowedError'); }; });
  await p.goto(url); await p.click('#power'); await p.waitForTimeout(300);
  check('a refused permission says so', (await p.textContent('#state')) === 'אין גישה');
  await strict.close();
  server.close();
  process.exit(failed ? 1 : 0);
});

async function sound(url, args) {
  const browser = await chromium.launch({ args });
  const run = async (o) => { const p = await browser.newPage(); await p.goto(url); return p.evaluate(room, o); };
  const [wild, song, flat, belt, ...rooms] = await Promise.all([
    run({ guarded: false, loop: 0.15 }), run({ guarded: true, loop: 0, voice: 4 }), run({ guarded: true, loop: 0.05, voice: 1 }), run({ guarded: true, loop: 0.03, voice: 3, loud: 8 }),
    // The chain itself is about 3.9 times louder at step 5: 0.15 rings only at the resonances, 0.4 everywhere.
    ...[[0.15, 1], [0.2, 0.73], [0.24, 1.31], [0.4, 1]].map(async ([loop, tune]) => [loop, tune, await run({ guarded: true, loop, tune })]),
  ]);
  check('without the guard the room howls', wild.level > 0.8, JSON.stringify(wild));
  for (const [loop, tune, r] of rooms) check(`the guard quiets the room, loudness ${loop}, tuning ${tune}`, r.eachSecond.split(' ').slice(-7).filter((x) => x >= 0.9).length <= (loop > 0.26 ? 2 : 1), JSON.stringify(r));
  check('singing is left alone', song.notches.length === 0 && song.level > 0.4, JSON.stringify(song));
  check('loud singing is not turned down', belt.turnedDown === 1 && belt.notches.length === 0, JSON.stringify(belt));
  check('singing with the speaker on is left alone', flat.notches.length === 0 && flat.level > 0.4, JSON.stringify(flat));
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
}
