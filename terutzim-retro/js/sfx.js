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
  // רעש קצר דרך מסנן: נשמע כמו נקישה של מקש, לא כמו צפצוף.
  var noiseBuf = null;
  function click(start, dur, vol, freq) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.06), ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var n = 0; n < d.length; n++) d[n] = Math.random() * 2 - 1;
    }
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 1.1;
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(start); s.stop(start + dur + 0.01);
  }
  var SYNTH = {
    // הקלדה: נקישת מקש (רעש קצר) ומתחתיה "טוק" נמוך. הגובה כמעט קבוע, כדי שלא יישמע כמו מנגינה אקראית.
    type: function () { var t = ctx.currentTime; click(t, 0.024, 0.55, 2300 + Math.random() * 300); tone(140, t, 0.016, GAIN.type, "square"); },
    tick: function () { tone(1320, ctx.currentTime, 0.045, GAIN.tick); },
    ok: function () { arp([523, 784], 0.07, 0.25); },
    rank: function () { arp([523, 659, 784, 1047, 1319], 0.06, 0.25); },
    no: function () { tone(170, ctx.currentTime, 0.2, 0.3, "square", 110); },
    lose: function () { arp([392, 330, 262, 196], 0.13, 0.25); },
    next: function () { tone(440, ctx.currentTime, 0.12, 0.2, "square", 880); },
    win: function () { arp([523, 659, 784, 659, 784, 1047], 0.09, 0.25); },
    // מדרגות סולם הנדירות: כל מדרגה צליל גבוה יותר
    step1: function () { tone(392, ctx.currentTime, 0.09, 0.22, "square"); },
    step2: function () { tone(494, ctx.currentTime, 0.09, 0.22, "square"); },
    step3: function () { tone(587, ctx.currentTime, 0.09, 0.24, "square"); },
    step4: function () { tone(740, ctx.currentTime, 0.1, 0.26, "square"); },
    // מטבע: שני צלילים קצרים, נמוך ואז גבוה.
    coin: function () { var t = ctx.currentTime; tone(988, t, 0.06, 0.16, "square"); tone(1319, t + 0.06, 0.16, 0.16, "square"); },
    // תיבה נפתחת: רעש קצר של מכסה, ואז ארפג'ו נוצץ.
    chest: function () {
      var t = ctx.currentTime;
      click(t, 0.05, 0.5, 600); tone(196, t, 0.08, 0.18, "square", 262);
      [784, 988, 1175, 1568, 1976].forEach(function (f, i) { tone(f, t + 0.12 + i * 0.05, 0.07, 0.15, "square"); });
      tone(1568, t + 0.4, 0.3, 0.12, "triangle");
    },
    // עלייה לאזור חדש: ארפג'ו "פאואר-אפ" מהיר שמטפס שלוש פעמים, ואקורד בסוף
    levelup: function () {
      arp([262, 330, 392, 523, 330, 392, 523, 659, 392, 523, 659, 784, 1047], 0.045, 0.22);
      var t = ctx.currentTime + 13 * 0.045;
      tone(1047, t, 0.35, 0.18, "square"); tone(784, t, 0.35, 0.12, "square"); tone(523, t, 0.35, 0.1, "square");
    }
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
  // ---------- רטט ----------
  // המשחק מבקש רטט לפי שם של רגע ("ok3", "no", "tick"), וכאן הוא מתורגם למה שהמכשיר יודע לעשות:
  //   1. באפליקציית האייפון: רטט אמיתי דרך window.TRNative.haptic (מוגדר ב-terutzim-ios/native.js).
  //   2. בדפדפן שתומך ב-navigator.vibrate (אנדרואיד): תבנית באלפיות שנייה, רטט/הפסקה/רטט.
  //   3. בספארי באייפון אין vibrate. שם מנסים טריק: לחיצה על מתג נסתר נותנת "תיק" קטן במכשירים שתומכים בזה.
  // הרטט לא תלוי בכפתור ההשתקה של הצלילים.
  var PATTERNS = {
    tap: 8,                                  // לחיצה על כפתור
    ask: 14,                                 // בקשה חדשה הופיעה
    tick: 10,                                // 5 ו-4 שניות לסוף
    last: 22,                                // 3, 2, 1
    no: [35, 45, 35],                        // התירוץ נדחה
    ok1: 18, ok2: 26, ok3: [24, 34, 30],     // התירוץ התקבל, לפי רמה
    ok4: [30, 40, 30, 40, 60],
    ok5: [40, 40, 40, 40, 40, 40, 140],
    lose: [90, 60, 90],                      // נגמר הזמן
    end: 40,                                 // סוף הסבב
    best: [30, 50, 30, 50, 140]              // שיא חדש
  };
  var IOS_TICKS = { no: 2, ok3: 2, ok4: 2, ok5: 3, lose: 2, best: 3 };
  var isIOS = /iP(hone|ad|od)/.test(root.navigator.userAgent || "") || (/Mac/.test(root.navigator.platform || "") && root.navigator.maxTouchPoints > 1);
  var iosLabel = null, iosOff = false;
  function iosTick() {
    var doc = root.document, was = doc.activeElement;
    if (!iosLabel) {
      iosLabel = doc.createElement("label");
      iosLabel.setAttribute("aria-hidden", "true");
      iosLabel.style.cssText = "position:fixed;left:-200px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden";
      var box = doc.createElement("input");
      box.type = "checkbox"; box.setAttribute("switch", ""); box.tabIndex = -1;
      iosLabel.appendChild(box);
      doc.body.appendChild(iosLabel);
    }
    iosLabel.click();
    // אם הטריק גונב את הפוקוס משדה ההקלדה (המקלדת הייתה נסגרת), מחזירים אותו ומפסיקים להשתמש בו.
    if (was && doc.activeElement !== was) { iosOff = true; try { was.focus(); } catch (e) {} }
  }
  function haptic(kind) {
    try {
      var N = root.TRNative;
      if (N && N.haptic) { N.haptic(kind); return; }
      if (root.navigator.vibrate) { root.navigator.vibrate(PATTERNS[kind] != null ? PATTERNS[kind] : 10); return; }
      if (!isIOS || iosOff) return;
      var n = IOS_TICKS[kind] || 1, i = 1;
      iosTick();
      for (; i < n; i++) root.setTimeout(function () { if (!iosOff) iosTick(); }, i * 90);
    } catch (e) {}
  }

  root.TRSfx = {
    CLIPS: CLIPS, ROLES: ROLES, DEFAULT_MAP: DEFAULT_MAP,
    getMap: getMap, setMap: setMap, clearMap: clearMap,
    unlock: function () { var ok = unlock(); if (ok) preload(); return ok; },
    play: play, audition: audition, haptic: haptic,
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; }
  };
})(window);
