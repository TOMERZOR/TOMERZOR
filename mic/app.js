import { createChain } from './chain.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const TEXT = {
  off: ['כבוי', 'מחברים את הרמקול לטלפון בבלוטות׳ ונוגעים במיקרופון'],
  wait: ['רגע…', 'אם הטלפון שואל, מאשרים גישה למיקרופון'],
  on: ['פועל', 'אם מצפצף, מתרחקים מהרמקול או מנמיכים'],
  denied: ['אין גישה', 'צריך לאשר גישה למיקרופון בהגדרות הדפדפן ולגעת שוב'],
  busy: ['לא נפתח', 'אפליקציה אחרת משתמשת במיקרופון. סוגרים אותה ונוגעים שוב'],
  none: ['אין מיקרופון', 'לא נמצא מיקרופון במכשיר הזה'],
  old: ['לא נתמך', 'פותחים את הדף ב־Chrome או ב־Safari'],
  lost: ['נותק', 'המיקרופון התנתק. נוגעים כדי להפעיל שוב'],
};

const store = {
  get(k) { try { return localStorage.getItem('mic.' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('mic.' + k, v); } catch { /* private mode */ } },
};

let step = Math.min(10, Math.max(1, Number(store.get('volume')) || 5));
let live = null;       // { ctx, chain, stream, source, timer }
let starting = 0;      // id of the start in progress, 0 when none
let starts = 0;
let lock = null;

function show(name) {
  const [title, hint] = TEXT[name];
  const on = name === 'on';
  $('state').textContent = title;
  $('hint').textContent = hint;
  root.classList.toggle('on', on);
  $('power').setAttribute('aria-pressed', on);
  $('power').setAttribute('aria-label', on ? 'כיבוי המיקרופון' : 'הפעלת המיקרופון');
  document.querySelector('meta[name=theme-color]').content = on ? '#ff5a1f' : '#25272b';
  if (!on) $('inputs').hidden = true;
  draw(0);
}

// Every kind of call processing stays off. With any of it on, Android switches to call mode and a
// Bluetooth speaker drops to phone-call sound, or the voice moves to the phone's own speaker.
const open = (deviceId) => navigator.mediaDevices.getUserMedia({
  audio: {
    echoCancellation: false, noiseSuppression: false, autoGainControl: false,
    channelCount: { ideal: 1 }, latency: { ideal: 0 },
    ...(deviceId && { deviceId: { exact: deviceId } }),
  },
});
const close = (stream) => stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
const microphones = async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId);

// Many JBL speakers have a microphone of their own, and an iPhone prefers it once connected.
// The voice has to come from the phone, so move to the phone's microphone when another one opened.
async function openPhone() {
  const first = await open();
  if (!IOS) return first;
  const own = (await microphones()).find((d) => /iphone|ipad/i.test(d.label));
  const track = first.getAudioTracks()[0];
  if (!own || track.getSettings().deviceId === own.deviceId || /iphone|ipad/i.test(track.label)) return first;
  close(first);
  return open(own.deviceId).catch(() => open());
}

function attach(stream) {
  live.source?.disconnect();
  close(live.stream);
  live.stream = stream;
  live.source = live.ctx.createMediaStreamSource(stream);
  live.source.connect(live.chain.input);
  stream.getAudioTracks()[0].onended = () => stop('lost');
}

async function start() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!navigator.mediaDevices?.getUserMedia || !Ctx) return show('old');
  const id = (starting = ++starts);
  show('wait');
  if (navigator.audioSession) { try { navigator.audioSession.type = 'play-and-record'; } catch { /* older Safari */ } }
  // Made inside the tap, or iPhone keeps it silent.
  const ctx = new Ctx({ latencyHint: 0 });
  ctx.resume();
  try {
    const stream = await openPhone();
    if (starting !== id) { close(stream); ctx.close(); return; }
    const chain = createChain(ctx);
    chain.output.connect(ctx.destination);
    live = { ctx, chain };
    attach(stream);
    await ctx.resume();
    if (starting !== id) return;
    chain.setVolume(step);
    live.timer = setInterval(chain.guard, 50);
    starting = 0;
    show('on');
    keepAwake();
    listMicrophones();
    meter();
  } catch (e) {
    if (starting !== id) { ctx.close(); return; }
    if (live) stop();
    else ctx.close();
    starting = 0;
    show(e.name === 'NotAllowedError' ? 'denied' : e.name === 'NotFoundError' ? 'none' : 'busy');
  }
}

function stop(why = 'off') {
  starting = 0;
  if (live) {
    clearInterval(live.timer);
    close(live.stream);
    live.ctx.close();
    live = null;
  }
  if (navigator.audioSession) { try { navigator.audioSession.type = 'auto'; } catch { /* older Safari */ } }
  lock?.release().catch(() => {});
  lock = null;
  show(why);
}

async function keepAwake() {
  try {
    const l = await navigator.wakeLock.request('screen');
    if (live) lock = l; else l.release();
  } catch { /* not supported, or battery saver */ }
}

async function listMicrophones() {
  const list = await microphones();
  if (!live) return;
  const now = live.stream.getAudioTracks()[0].getSettings().deviceId;
  $('input').replaceChildren(...list.map((d, i) => new Option(d.label || `מיקרופון ${i + 1}`, d.deviceId, false, d.deviceId === now)));
  $('inputs').hidden = list.length < 2;
}

$('input').addEventListener('change', async (e) => {
  const session = live;
  if (!session) return;
  try {
    const stream = await open(e.target.value);
    if (live === session) attach(stream); else close(stream);
  } catch { /* the microphone that worked stays */ }
  if (live === session) listMicrophones();
});
navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (live) listMicrophones(); });

$('power').addEventListener('click', () => { if (live || starting) stop(); else start(); });

function setStep(n) {
  step = Math.min(10, Math.max(1, n));
  $('volume').textContent = step;
  $('up').disabled = step === 10;
  $('down').disabled = step === 1;
  store.set('volume', step);
  live?.chain.setVolume(step);
}
$('up').addEventListener('click', () => setStep(step + 1));
$('down').addEventListener('click', () => setStep(step - 1));

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !live) return;
  live.ctx.resume().catch(() => {});
  keepAwake();
});

// The microphone head: a ball of holes that fill with light from the bottom as the voice gets louder.
const canvas = $('grille');
const pen = canvas.getContext('2d');
function draw(level) {
  const size = canvas.clientWidth, dpr = Math.min(3, devicePixelRatio || 1);
  if (!size) return;
  if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  pen.clearRect(0, 0, size, size);
  const on = root.classList.contains('on'), r = size / 2;
  pen.fillStyle = on ? '#1a0d07' : '#a9adb5';
  pen.beginPath(); pen.arc(r, r, r, 0, 7); pen.fill();
  const gap = size / 17, row = gap * 0.866, top = size * (1 - level);
  for (let j = -11; j <= 11; j++) {
    for (let i = -11; i <= 11; i++) {
      const x = (i + (j & 1) / 2) * gap, y = j * row, d = Math.hypot(x, y) / r;
      if (d > 0.93) continue;
      // Holes shrink toward the rim, which makes the disc read as a ball.
      const hole = gap * 0.36 * Math.sqrt(1 - d * d * 0.72);
      const lit = on && y + r > top;
      pen.fillStyle = lit ? '#fff' : on ? '#5a3220' : '#25272b';
      pen.beginPath(); pen.arc(r + x, r + y, hole, 0, 7); pen.fill();
    }
  }
}
let shown = 0;
function meter() {
  if (!live) { shown = 0; return; }
  const now = live.chain.level();
  shown = now > shown ? now : shown * 0.88 + now * 0.12;
  draw(shown);
  requestAnimationFrame(meter);
}
new ResizeObserver(() => { if (!live) draw(0); }).observe(canvas);

setStep(step);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
