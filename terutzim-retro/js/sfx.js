/* תירוצים רטרו: צלילים. קטעים מקובץ האפקטים, עם סינתזה בסגנון צ'יפטיון כגיבוי. */
(function (root) {
  "use strict";

  var CLIPS = [];
  for (var i = 1; i <= 18; i++) CLIPS.push("s" + (i < 10 ? "0" : "") + i);

  // התפקידים במשחק. הערך הוא שם של קטע (s01 עד s18) או "synth".
  var ROLES = [
    { id: "type", name: "הקלדה" },
    { id: "ok", name: "אישור (תירוץ התקבל)" },
    { id: "rank", name: "עליית רמה (תירוץ ברמה גבוהה)" },
    { id: "no", name: "דחייה" },
    { id: "tick", name: "טיק של שעון" },
    { id: "lose", name: "הפסד (נגמר הזמן)" },
    { id: "next", name: "מעבר מסך" },
    { id: "win", name: "ניצחון (סוף סבב)" }
  ];
  // ניחוש ראשון לפי אורך וגובה צליל. המשתמש משייך מחדש ב-sfx.html.
  var DEFAULT_MAP = { type: "synth", ok: "s02", rank: "s12", no: "s17", tick: "synth", lose: "s18", next: "s03", win: "s10" };
  var MAP_KEY = "terutzim-retro/sfxmap";
  var GAIN = { type: 0.12, tick: 0.2, ok: 0.5, rank: 0.5, no: 0.5, lose: 0.5, next: 0.4, win: 0.5 };

  var ctx = null, master = null, buffers = {}, loading = {}, muted = false, lastType = 0;
  var base = "sfx/";

  function getMap() {
    var m = {}, k;
    for (k in DEFAULT_MAP) m[k] = DEFAULT_MAP[k];
    try {
      var saved = JSON.parse(root.localStorage.getItem(MAP_KEY) || "null");
      if (saved) for (k in DEFAULT_MAP) if (saved[k] === "synth" || CLIPS.indexOf(saved[k]) !== -1) m[k] = saved[k];
    } catch (e) {}
    return m;
  }
  function setMap(m) { try { root.localStorage.setItem(MAP_KEY, JSON.stringify(m)); } catch (e) {} }
  function clearMap() { try { root.localStorage.removeItem(MAP_KEY); } catch (e) {} }

  // חייב לקרות בתוך נגיעה של המשתמש, אחרת הדפדפן חוסם סאונד.
  function unlock() {
    try {
      if (!ctx) {
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.7;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
      return true;
    } catch (e) { return false; }
  }
  function load(name) {
    if (!ctx || buffers[name] || loading[name] || CLIPS.indexOf(name) === -1) return;
    loading[name] = true;
    root.fetch(base + name + ".mp3")
      .then(function (r) { if (!r.ok) throw new Error("http"); return r.arrayBuffer(); })
      .then(function (ab) { return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); }); })
      .then(function (buf) { buffers[name] = buf; })
      .catch(function () { loading[name] = false; });
  }
  function preload() {
    var m = getMap();
    Object.keys(m).forEach(function (k) { if (m[k] !== "synth") load(m[k]); });
  }

  function tone(freq, start, dur, vol, type, slideTo) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.linearRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(vol, start);
    g.gain.setValueAtTime(vol, start + dur * 0.7);
    g.gain.linearRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(master);
    o.start(start); o.stop(start + dur + 0.02);
  }
  function arp(notes, step, vol) {
    var t = ctx.currentTime;
    notes.forEach(function (f, i) { tone(f, t + i * step, step * 1.2, vol); });
  }
  var SYNTH = {
    type: function () { tone(660 + Math.random() * 220, ctx.currentTime, 0.03, GAIN.type); },
    tick: function () { tone(1320, ctx.currentTime, 0.045, GAIN.tick); },
    ok: function () { arp([523, 784], 0.07, 0.25); },
    rank: function () { arp([523, 659, 784, 1047, 1319], 0.06, 0.25); },
    no: function () { tone(170, ctx.currentTime, 0.2, 0.3, "square", 110); },
    lose: function () { arp([392, 330, 262, 196], 0.13, 0.25); },
    next: function () { tone(440, ctx.currentTime, 0.12, 0.2, "square", 880); },
    win: function () { arp([523, 659, 784, 659, 784, 1047], 0.09, 0.25); }
  };

  function playClip(name, vol) {
    var buf = buffers[name];
    if (!buf) return false;
    var s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf; g.gain.value = vol;
    s.connect(g); g.connect(master);
    s.start();
    return true;
  }
  function play(role) {
    if (muted || !ctx || ctx.state !== "running") return;
    try {
      if (role === "type") {
        var now = ctx.currentTime;
        if (now - lastType < 0.045) return;
        lastType = now;
      }
      var name = getMap()[role];
      if (name && name !== "synth") {
        if (playClip(name, GAIN[role] || 0.5)) return;
        load(name);
      }
      if (SYNTH[role]) SYNTH[role]();
    } catch (e) {}
  }
  // לדף העזר: מנגן קטע מסוים, או את הסינתזה של תפקיד.
  function audition(name, role) {
    if (!unlock()) return;
    if (name === "synth") { if (SYNTH[role]) SYNTH[role](); return; }
    if (buffers[name]) { playClip(name, 0.6); return; }
    load(name);
    var tries = 0, iv = root.setInterval(function () {
      if (buffers[name]) { root.clearInterval(iv); playClip(name, 0.6); }
      else if (++tries > 40) root.clearInterval(iv);
    }, 50);
  }
  function haptic(pattern) { try { if (!muted && root.navigator.vibrate) root.navigator.vibrate(pattern); } catch (e) {} }

  root.TRSfx = {
    CLIPS: CLIPS, ROLES: ROLES, DEFAULT_MAP: DEFAULT_MAP,
    getMap: getMap, setMap: setMap, clearMap: clearMap,
    unlock: function () { var ok = unlock(); if (ok) preload(); return ok; },
    play: play, audition: audition, haptic: haptic,
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; }
  };
})(window);
