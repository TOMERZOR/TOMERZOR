// The sound path: microphone -> rumble filter -> notches -> volume -> limiter -> speaker.
//
// A microphone and a speaker in one room howl when the speaker is loud enough for the microphone to
// hear itself. A howl is a few pure tones that stay put and have nothing to do with each other, while the
// tones of a voice are all multiples of one pitch. The guard cuts a narrow notch where a howl rings. When notches are not enough it also turns the volume
// down a little.

const FFT = 4096;
const NOTCHES = 10;
const HOLD = 6;          // looks in a row at the same pitch before it counts as a howl
const HOLD_ONE = 12;     // the same for a lone tone, which may be a soft hum
const PINNED = 30;       // looks in a row at full loudness before the volume drops
const TONES = 5;
const RELEASE = 30;      // seconds without a howl until a notch is let go
const MIN_HZ = 150, MAX_HZ = 10000;

export function createChain(ctx) {
  const input = ctx.createGain();
  const rumble = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 110, Q: 0.7 });
  const notches = Array.from({ length: NOTCHES }, () => ({
    node: new BiquadFilterNode(ctx, { type: 'peaking', frequency: 1000, Q: 5, gain: 0 }), hz: 0, depth: 0, at: 0,
  }));
  const volume = new GainNode(ctx, { gain: 0 });
  const duck = new GainNode(ctx, { gain: 1 });
  // Browsers lift a compressor's output to fill the range: about 6 dB more here, on top of the volume.
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -10, knee: 6, ratio: 20, attack: 0.002, release: 0.12 });
  const ears = new AnalyserNode(ctx, { fftSize: FFT, smoothingTimeConstant: 0 });

  const path = [input, rumble, ...notches.map((n) => n.node), volume, duck, limiter];
  path.reduce((a, b) => (a.connect(b), b));
  limiter.connect(ears);

  const spectrum = new Float32Array(ears.frequencyBinCount);
  const wave = new Float32Array(1024);
  const binHz = ctx.sampleRate / FFT;
  const lo = Math.round(MIN_HZ / binHz), hi = Math.min(spectrum.length - 4, Math.round(MAX_HZ / binHz));
  let held = [];             // tones that stay put, { hz, looks }
  let pinned = 0;            // looks in a row at full loudness
  let ceiling = 1, dip = 1;  // ceiling comes back slowly, dip within a second or two

  // The pitches of the few narrow peaks that make up nearly all of the sound, strongest first.
  // Speech and noise spread their energy wider than that and give an empty list.
  function tones() {
    ears.getFloatFrequencyData(spectrum);
    let total = 0;
    for (let i = lo; i <= hi; i++) total += 10 ** (spectrum[i] / 10);
    const peaks = [];
    let inPeaks = 0, top = -Infinity;
    for (let k = 0; k < TONES; k++) {
      let peak = lo;
      for (let i = lo; i <= hi; i++) if (spectrum[i] > spectrum[peak]) peak = i;
      const db = spectrum[peak];
      top = Math.max(top, db);
      if (!(db > -50) || db < top - 25) break;
      // The true pitch lies between bins; a parabola through the peak finds it to about 1 Hz.
      const l = spectrum[peak - 1], m = spectrum[peak + 1];
      const shift = isFinite(l) && isFinite(m) ? (l - m) / (2 * (l - 2 * db + m)) : 0;
      const hz = (peak + shift) * binHz;
      // Peaks crowded around a stronger one are the same ring.
      if (peak > lo && !peaks.some((p) => Math.abs(p - hz) < p * 0.06)) peaks.push(hz);
      for (let i = Math.max(0, peak - 5); i <= peak + 5 && i < spectrum.length; i++) {
        inPeaks += 10 ** (spectrum[i] / 10);
        spectrum[i] = -Infinity;
      }
    }
    return inPeaks / total > 0.7 ? peaks : [];
  }

  // A howl wanders a little between the neighbouring tones that a long echo allows.
  const same = (a, b) => Math.abs(a - b) < a * 0.015;

  // Pitches that relate as small whole numbers, like two harmonics of one voice.
  const related = (a, b, slack) => {
    const r = Math.max(a, b) / Math.min(a, b);
    for (let q = 1; q <= 4; q++) {
      const p = Math.round(r * q);
      if (p > q && p <= 7 && Math.abs(r * q - p) < slack * p) return true;
    }
    return false;
  };
  // Two tones can fit by chance, so a pair has to fit closely. Three that fit are a voice.
  const voiced = (hz, all) => (all.length > 2
    ? all.filter((o) => related(o, hz, 0.008)).length >= 2
    : all.some((o) => related(o, hz, 0.003)));

  function cut(hz) {
    const now = ctx.currentTime;
    let n = notches.find((x) => x.depth && Math.abs(Math.log2(x.hz / hz)) < 0.1);
    if (n && n.depth <= -30) return lower();
    if (!n) {
      n = notches.find((x) => !x.depth);
      if (!n) return lower();
      n.hz = hz;
      n.node.frequency.value = hz;
    }
    n.depth -= 15;
    dip = 0.3;   // the sound already in the air has to die out too
    n.at = now;
    n.node.gain.setTargetAtTime(n.depth, now, 0.02);
  }

  function lower() {
    ceiling = Math.max(0.1, ceiling * 0.7);
    dip = 0.3;
  }

  // Called about 20 times a second.
  function guard() {
    const now = tones();
    const alone = now.length === 1;
    const missed = held.filter((h) => h.looks > 2 && !now.some((hz) => same(h.hz, hz)))
      .map((h) => ({ hz: h.hz, looks: h.looks - 2 }));
    held = now.map((hz) => {
      const before = held.find((h) => same(h.hz, hz));
      return before ? { hz: before.hz * 0.8 + hz * 0.2, looks: before.looks + 1 } : { hz, looks: 1 };
    }).concat(missed);
    for (const h of held) {
      if (!alone && voiced(h.hz, now)) h.looks = 0;
      if (h.looks >= (alone ? HOLD_ONE : HOLD)) { cut(h.hz); h.looks = 0; }
    }
    // Loud without a breath: the whole room is ringing, not one tone. Speech dips between syllables.
    ears.getFloatTimeDomainData(wave);
    const loud = Math.sqrt(wave.reduce((a, v) => a + v * v, 0) / wave.length);
    const singing = now.length > 2 && now.every((hz) => voiced(hz, now));
    pinned = loud > 0.2 && !singing ? pinned + 1 : 0;
    if (pinned >= PINNED) { lower(); pinned = 0; }
    recover(now.length > 0 || pinned > 0);
  }

  function recover(ringing) {
    const now = ctx.currentTime;
    for (const n of notches) {
      if (n.depth && now - n.at > RELEASE) { n.depth = 0; n.node.gain.setTargetAtTime(0, now, 1); }
    }
    if (!ringing) ceiling = Math.min(1, ceiling * 1.0005);
    dip = Math.min(1, dip * 1.03);
    duck.gain.setTargetAtTime(ceiling * dip, now, 0.03);
  }

  return {
    input, output: limiter, guard,
    // Steps 0-10. Step 5 doubles the microphone, step 10 is eight times it.
    setVolume: (step) => volume.gain.setTargetAtTime(8 * (step / 10) ** 2, ctx.currentTime, 0.03),
    // 0-1, how loud the outgoing sound is right now.
    level() {
      ears.getFloatTimeDomainData(wave);
      let sum = 0;
      for (const v of wave) sum += v * v;
      const db = 10 * Math.log10(sum / wave.length + 1e-9);
      return Math.min(1, Math.max(0, (db + 55) / 45));
    },
    notches: () => notches.filter((n) => n.depth).map((n) => ({ hz: Math.round(n.hz), depth: n.depth })),
    turnedDown: () => +ceiling.toFixed(2),
  };
}
