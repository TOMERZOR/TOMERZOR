/* תירוצים רטרו: מהלך המשחק (המוד הקלאסי). */
(function () {
  "use strict";
  var E = window.TREngine, S = window.TRSfx, SC = window.TRScene;
  var $ = function (id) { return document.getElementById(id); };

  var ROUND = 7;
  // העולם מתקדם לפי המרחק שברחת (בנקודות; מטר = נקודה × 10). רק תירוצים נדירים מביאים עד החלל.
  var ZONES = [
    { at: 0, name: "המדבר" }, { at: 90, name: "העיר" }, { at: 220, name: "השקיעה" },
    { at: 360, name: "הלילה" }, { at: 500, name: "החלל" }
  ];
  // סולם הנדירות עוצר בכל רמה כאילו זו התוצאה, ואחרי הפסקה ממשיך לרמה הבאה. ההפסקה מתארכת עם כל מדרגה.
  var CLIMB_GAP = [0, 0, 700, 820, 940, 1080];   // ms עד שעולים לרמה k
  var TEASE_MS = 200;                              // רעד קטן רגע לפני שממשיכים
  function climbTime(top) { var ms = 0; for (var k = 2; k <= top; k++) ms += CLIMB_GAP[k]; return ms; }
  var RARE = { 3: "לא שגרתי", 4: "נדיר!", 5: "נדיר ביותר!" };
  var SITE = "https://tomerzor.github.io/TOMERZOR/terutzim-retro/";
  var KEY = "terutzim-retro/v1";

  // פרמטרים לבדיקות בלבד: ?t=5 מקצר את השעון, ?p=0 מבטל את ההכנה, ?seed=7 קובע את הבקשות.
  var params = {};
  try { new URLSearchParams(location.search).forEach(function (v, k) { params[k] = v; }); } catch (e) {}
  var SECONDS = Math.max(2, Math.min(25, +params.t || 25));
  var PREVIEW = params.p != null ? Math.max(0, Math.min(3, +params.p)) : 3;

  var reduced = false;
  try { reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (params.still === "1") reduced = true;

  var REQUESTS = (window.TR_REQUESTS || []).map(E.prepare);
  // תירוצים כלליים שמתקבלים בכל בקשה, ואוצר המילים של המאגר כולו (לתיקון שגיאות הקלדה).
  E.setCommon(window.TR_COMMON || []);
  E.learn(REQUESTS);

  var REACT = {
    1: ["שמעתי את זה אלף פעם.", "זה הכי טוב שיש לך?", "קלאסי. ומשעמם.", "כולם אומרים את זה."],
    2: ["נו, נגיד.", "בסדר, עובר.", "שמעתי כבר, אבל בסדר."],
    3: ["הממ, נשמע אמין.", "את זה לא שומעים כל יום.", "יפה, יש פה מחשבה."],
    4: ["רגע, מה?!", "את זה לא ראיתי בא.", "וואו. עבודה של מקצוען."],
    5: ["אין לי מילים.", "זה התירוץ האולטימטיבי!", "זה ייכנס לספרי ההיסטוריה."]
  };
  var REJECT = ["לא קונה את זה.", "זה לא תירוץ.", "מה? עוד ניסיון.", "לא משכנע. עוד אחד.", "את זה אני לא מכיר. עוד ניסיון."];
  var TIMEOUT = ["נגמר הזמן! תפסתי אותך.", "שתיקה? חשוד מאוד.", "אין תירוץ? בוא איתי."];
  var RANKS = [
    [550, "אגדה של תירוצים"], [400, "אמנות ההתחמקות"], [250, "יש לך את זה"], [100, "בקושי התחמקת"], [0, "נתפסת על חם"]
  ];
  var SQUARES = ["⬛", "⬜", "🟩", "🟦", "🟪", "🟨"];

  // ---------- שמירה ----------
  // dDay/dScore/dTiers: האתגר היומי של היום (נרשם כבר בהתחלה, כדי שאי אפשר לנסות שוב). sDay/streak: רצף ימים.
  function blank() { return { best: 0, total: 0, rounds: 0, recent: [], mute: false, crt: true, seenHow: false, kb: 0,
    dDay: "", dScore: 0, dTiers: "", sDay: "", streak: 0, bestStreak: 0 }; }
  function load() {
    var s = blank();
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved && typeof saved === "object") Object.keys(s).forEach(function (k) { if (typeof saved[k] === typeof s[k]) s[k] = saved[k]; });
      if (!Array.isArray(s.recent)) s.recent = [];
    } catch (e) {}
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  var state = load();

  // ---------- האתגר היומי: אותן 7 בקשות לכולם, יום חדש בחצות שעון ישראל ----------
  var DAY_ONE = Date.UTC(2026, 11, 6);
  function today() {
    if (params.day) return params.day;   // לבדיקות בלבד
    try { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" }); }
    catch (e) { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  }
  function dayUtc(s) { var p = s.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function dayShift(s, n) { return new Date(dayUtc(s) + n * 864e5).toISOString().slice(0, 10); }
  function dayNumber(s) { return Math.max(1, Math.round((dayUtc(s) - DAY_ONE) / 864e5) + 1); }
  function daySeed(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) || 1; }
  function dailyDone() { return state.dDay === today(); }
  // רצף שלא שוחק אתמול או היום כבר נשבר.
  function liveStreak() { var t = today(); return state.sDay === t || state.sDay === dayShift(t, -1) ? state.streak : 0; }
  function untilMidnight() {
    var h = 0, m = 0, s = 0;
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
        .formatToParts(new Date()).forEach(function (p) { if (p.type === "hour") h = +p.value; if (p.type === "minute") m = +p.value; if (p.type === "second") s = +p.value; });
    } catch (e) { var d = new Date(); h = d.getHours(); m = d.getMinutes(); s = d.getSeconds(); }
    var left = 86400 - (h * 3600 + m * 60 + s), two = function (n) { return (n < 10 ? "0" : "") + n; };
    return two(Math.floor(left / 3600)) + ":" + two(Math.floor(left / 60) % 60) + ":" + two(left % 60);
  }

  // ---------- אלמנטים ----------
  var app = $("tz-app"), canvas = $("tz-scene"), crt = $("tz-crt");
  var screens = { title: $("tz-title"), play: $("tz-play"), results: $("tz-results") };
  var input = $("tz-input"), form = $("tz-form"), sayEl = $("tz-say"), banner = $("tz-banner");
  var scene = new SC.Scene(canvas, { reduced: reduced });
  var current = "title";

  // אייקונים מפיקסלים.
  var ICONS = {
    soundOn: ["....1.....", "...11..1..", "11111...1.", "11111.1.1.", "11111.1.1.", "11111.1.1.", "11111...1.", "...11..1..", "....1....."],
    soundOff: ["....1.....", "...11.....", "11111.1.1.", "11111.1.1.", "11111..1..", "11111.1.1.", "11111.1.1.", "...11.....", "....1....."],
    pause: ["..........", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".........."],
    crt: ["1111111111", "1........1", "1.111111.1", "1........1", "1.111111.1", "1........1", "1111111111", "..11..11..", "..11..11.."]
  };
  function icon(name) {
    var rows = ICONS[name], w = rows[0].length, h = rows.length, out = "";
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (rows[y].charAt(x) === "1") out += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
    return '<svg viewBox="0 0 ' + w + " " + h + '" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">' + out + "</svg>";
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  // בפונט, הספרה 0 מגיעה עם נקודה באמצע ונראית כמו 8. האות O נראית בו כמו אפס נקי.
  function num(n) { return String(typeof n === "number" ? n.toLocaleString("he-IL") : n).replace(/0/g, "O"); }
  function ltr(s) { return "\u2066" + s + "\u2069"; }
  function meters(points) { return ltr(num(points * 10)) + " מ׳"; }
  function fixZeros(node) {
    var w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null), t;
    while ((t = w.nextNode())) if (/\d/.test(t.nodeValue)) t.nodeValue = t.nodeValue.replace(/0/g, "O");
  }

  // ---------- פריסה ומקלדת ----------
  // המסך כולו נשאר במקום כשהמקלדת עולה. רק מסך המשחק משאיר למטה מקום בגובה המקלדת (--kb),
  // כך שהשאלה, השעון ושדה ההקלדה יושבים בדיוק מעליה, והיא עולה ויורדת מעל האדמה בלי לדחוף כלום.
  // מאיפה מגיע הגובה:
  //   באפליקציה: מהאירועים של המקלדת, שמגיעים ברגע שהיא מתחילה לעלות (terutzim-ios).
  //   בדפדפן: מהחלק הנראה של המסך, שמתעדכן רק אחרי שהיא כבר עלתה.
  // בשני המקרים המסך מתייצב עוד לפני שהמקלדת נפתחת, לפי הגובה שנמדד בפעם הקודמת (kbOpen),
  // ולכן שדה ההקלדה כבר נמצא מעל המקלדת ואין לדפדפן סיבה לגלול את הדף.
  var IN_APP = !!(window.TRNative && window.TRNative.keyboard);
  var kb = 0, kbNative = 0, kbGuess = 0, kbGuessFull = 0, kbTimer = null, glideEnd = 0;
  function fullHeight() { return document.documentElement.clientHeight || window.innerHeight; }
  // כמה מהמסך המקלדת מכסה לפי הדפדפן. באפליקציה זה תמיד 0, כי שם הדף לא יודע על המקלדת.
  function kbSeen() {
    var vv = window.visualViewport;
    if (!vv || (vv.scale && Math.abs(vv.scale - 1) > 0.01)) return 0;
    var d = Math.round(fullHeight() - vv.height);
    return d > 80 ? d : 0;
  }
  function fit() {
    var vv = window.visualViewport, full = fullHeight();
    var real = Math.max(kbSeen(), kbNative);
    if (real) {
      // הגובה האמיתי הגיע: הניחוש כבר לא נחוץ, וזוכרים את הגובה לפעם הבאה.
      kbGuess = 0; clearTimeout(kbTimer);
      if (state.kb !== real) { state.kb = real; save(); }
    }
    // דפדפן שמכווץ את הדף בעצמו כשהמקלדת עולה (כרום באנדרואיד): המקום כבר פונה, אז לא מפנים פעמיים.
    if (kbGuess && kbGuessFull - full > 80) { kbGuess = 0; clearTimeout(kbTimer); }
    kb = Math.max(real, kbGuess);
    app.style.top = (vv ? vv.offsetTop : 0) + "px";
    app.style.setProperty("--kb", kb + "px");
    app.classList.toggle("tz-kb", kb > 0);
    // מסך נמוך (מקלדת פתוחה בטלפון קטן): מצמצמים רווחים כדי שהכול ייכנס.
    app.classList.toggle("tz-short", full - kb < 440);
    layout();
  }
  // רגע לפני שהמקלדת נפתחת: מסך המשחק מתייצב מיד בגובה שהיא עומדת לתפוס.
  function kbOpen() {
    clearTimeout(kbTimer);
    var full = fullHeight(), touch = IN_APP || navigator.maxTouchPoints > 0;
    kbGuess = touch ? Math.min(state.kb, Math.round(full * 0.6)) : 0;
    kbGuessFull = full;
    // בפעם הראשונה באפליקציה עוד אין מדידה, אז מעריכים. האירוע של המקלדת מתקן מיד.
    if (!kbGuess && IN_APP) kbGuess = Math.round(Math.min(350, full * 0.42));
    // המקלדת לא הגיעה (למשל מקלדת חיצונית): מחזירים את המקום.
    if (kbGuess) kbTimer = setTimeout(function () { kbGuess = 0; fit(); }, 1500);
    fit();
  }
  function kbClose() { clearTimeout(kbTimer); kbGuess = 0; fit(); }
  function focusInput() {
    if (document.activeElement !== input) kbOpen();
    input.focus();
  }
  // באפליקציה: המקלדת מודיעה על הגובה שלה כשהיא מתחילה לזוז. אם מסך המשחק גלוי, הוא זז יחד איתה.
  function onAppKeyboard(height) {
    kbNative = height;
    var before = kb;
    var visible = current === "play" && !paused && !reduced;
    if (visible) app.classList.add("tz-glide");
    fit();
    if (!visible || kb === before) { if (!glideEnd) app.classList.remove("tz-glide"); return; }
    // הציור של הסצנה עוקב אחרי התזוזה עד שהיא נגמרת.
    var running = glideEnd > 0;
    glideEnd = performance.now() + 320;
    if (running) return;
    (function follow() {
      layout();
      if (performance.now() < glideEnd) requestAnimationFrame(follow);
      else { glideEnd = 0; app.classList.remove("tz-glide"); layout(); }
    })();
  }
  window.addEventListener("keyboardWillShow", function (e) { onAppKeyboard(Math.max(0, Math.round(e.keyboardHeight || 0))); });
  window.addEventListener("keyboardWillHide", function () { onAppKeyboard(0); });
  function layout() {
    var sky = screens[current].querySelector("[data-sky]");
    var a = app.getBoundingClientRect(), r = sky.getBoundingClientRect();
    var h = Math.max(72, r.bottom - a.top);
    scene.resize(a.width, h);
    crt.style.height = h + "px";
    app.style.setProperty("--earth", scene.earthColor());
  }
  function show(name) {
    current = name;
    Object.keys(screens).forEach(function (k) { screens[k].hidden = k !== name; });
    layout();
  }
  function setStage(n) { scene.setStage(n); app.style.setProperty("--earth", scene.earthColor()); }

  // ---------- הגדרות ----------
  function renderToggles() {
    var m = icon(state.mute ? "soundOff" : "soundOn");
    [$("tz-mute"), $("tz-mute2")].forEach(function (b) { b.innerHTML = m; b.classList.toggle("tz-off", state.mute); b.setAttribute("aria-pressed", String(!state.mute)); });
    $("tz-crt-btn").innerHTML = icon("crt");
    $("tz-pause").innerHTML = icon("pause");
    $("tz-crt-btn").classList.toggle("tz-off", !state.crt);
    app.classList.toggle("tz-nocrt", !state.crt);
    S.setMuted(state.mute);
  }
  function toggleMute() { state.mute = !state.mute; save(); renderToggles(); S.haptic("tap"); if (!state.mute) { S.unlock(); S.play("ok"); } }
  $("tz-mute").addEventListener("click", toggleMute);
  $("tz-mute2").addEventListener("click", function () { toggleMute(); if (phase !== "idle" && !paused) focusInput(); });
  $("tz-crt-btn").addEventListener("click", function () { state.crt = !state.crt; save(); renderToggles(); S.haptic("tap"); });

  // ---------- מסך פתיחה ----------
  function goTitle() {
    stopTimer(); clearPending(); phase = "idle"; judgeToken++;
    paused = false; $("tz-pause-sheet").hidden = true;
    $("tz-best").textContent = state.rounds ? "השיא שלך: " + meters(state.best) : "";
    renderDaily();
    setStage(2);
    scene.setMode("parade");
    show("title");
  }
  // אחרי היומי הכפתור הגדול עובר למשחק חופשי, ומעליו התוצאה של היום והזמן עד האתגר הבא.
  var dailyIv = null;
  function renderDaily() {
    clearInterval(dailyIv);
    var done = dailyDone(), st = liveStreak(), line = $("tz-daily");
    $("tz-start-label").textContent = done ? "משחק חופשי" : "האתגר היומי #" + num(dayNumber(today()));
    $("tz-free").hidden = done;
    if (!done) {
      line.textContent = st ? "רצף של " + ltr(num(st)) + (st === 1 ? " יום" : " ימים") + ". אל תשברו אותו!" : "אותן 7 בקשות לכולם. ניסיון אחד ביום.";
      return;
    }
    var tick = function () {
      if (!dailyDone()) { renderDaily(); return; }   // עבר חצות בזמן שהמסך פתוח
      line.textContent = "היומי: " + meters(state.dScore) + " · רצף " + ltr(num(st)) + " · הבא בעוד " + ltr(num(untilMidnight()));
    };
    tick();
    dailyIv = setInterval(function () { if (current === "title") tick(); else clearInterval(dailyIv); }, 1000);
  }
  var legend = $("tz-legend");
  E.TIERS.slice(1).forEach(function (t) {
    var li = el("li");
    var p = el("span", "tz-pip"); p.setAttribute("data-t", t.id);
    li.appendChild(p); li.appendChild(el("span", "", t.name)); li.appendChild(el("b", "", meters(t.points)));
    legend.appendChild(li);
  });
  var sheetThenStart = false;
  function openSheet(thenStart) { sheetThenStart = !!thenStart; $("tz-sheet-go").textContent = thenStart ? "יאללה" : "הבנתי"; $("tz-sheet").hidden = false; }
  $("tz-how").addEventListener("click", function () { S.unlock(); S.play("next"); S.haptic("tap"); openSheet(false); });
  $("tz-sheet-go").addEventListener("click", function () {
    $("tz-sheet").hidden = true;
    S.haptic("tap");
    state.seenHow = true; save();
    if (sheetThenStart) startRound(sheetDaily); else S.play("next");
  });
  var sheetDaily = false;
  function begin(daily) {
    S.unlock(); S.haptic("tap");
    if (!state.seenHow) { sheetDaily = daily; S.play("next"); openSheet(true); return; }
    startRound(daily);
  }
  $("tz-start").addEventListener("click", function () { begin(!dailyDone()); });
  $("tz-free").addEventListener("click", function () { begin(false); });

  // ---------- סבב ----------
  var round = [], idx = 0, score = 0, results = [], phase = "idle", q = null;
  var deadline = 0, previewEnd = 0, timerId = null, lastSecs = -1, revealAt = 0, revealMin = 700, pending = [];
  function zoneFor(points) { for (var i = ZONES.length - 1; i > 0; i--) if (points >= ZONES[i].at) return i; return 0; }
  function showZone(fresh) {
    var z = zoneFor(score), next = ZONES[z + 1], node = $("tz-zone");
    node.textContent = fresh ? "הגעת ל" + ZONES[z].name.slice(1) + "!" :
      ZONES[z].name + (next ? " · עוד " + ltr(num((next.at - score) * 10)) + " מ׳ ל" + next.name.slice(1) : " · הכי רחוק שיש");
    node.classList.toggle("tz-zone-new", !!fresh);
  }
  var paused = false, pauseAt = 0, judgeToken = 0, judgeAt = 0, judged = {};

  function later(fn, ms) { pending.push(setTimeout(fn, ms)); }
  function clearPending() { pending.forEach(clearTimeout); pending = []; }

  var daily = false;
  function startRound(isDaily) {
    if (!REQUESTS.length) { alert("מאגר התירוצים לא נטען."); return; }
    daily = !!isDaily && !dailyDone();
    var seed = params.seed != null ? (+params.seed || 1) :
      daily ? daySeed("terutzim|" + today()) : (Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0;
    // כמה סבבים עברו מאז שכל בקשה הופיעה (1 = הכי לאחרונה). כשאין מספיק בקשות חדשות, חוזרות קודם הישנות ביותר.
    var avoid = {};
    if (!daily) state.recent.forEach(function (id, i) { avoid[id] = i + 1; });
    round = E.pickRound(REQUESTS, ROUND, E.rng(seed), avoid);
    if (daily) { state.dDay = today(); state.dScore = 0; state.dTiers = ""; save(); }
    idx = 0; score = 0; results = []; judged = {};
    var pips = $("tz-pips"); pips.innerHTML = "";
    for (var i = 0; i < round.length; i++) pips.appendChild(el("span", "tz-pip"));
    $("tz-dist").textContent = meters(0);
    scene.setMode("ask");
    showZone(false);
    show("play");
    S.play("next");
    // המיקוד חייב לקרות בתוך הלחיצה, אחרת המקלדת של האייפון לא נפתחת.
    // מסך המשחק מתייצב מעל המקלדת עוד לפני שהיא עולה, כך ששום דבר לא קופץ.
    input.value = ""; focusInput();
    nextQuestion();
  }

  var typeTimer = null;
  function typeOut(text) {
    var on = $("tz-ask-on"), rest = $("tz-ask-rest");
    clearInterval(typeTimer);
    if (reduced) { on.textContent = text; rest.textContent = ""; return; }
    var n = 0;
    on.textContent = ""; rest.textContent = text;
    typeTimer = setInterval(function () {
      n += 2;
      on.textContent = text.slice(0, n); rest.textContent = text.slice(n);
      if (n >= text.length) clearInterval(typeTimer);
    }, 30);
  }
  function say(text, cls) { sayEl.textContent = text; sayEl.className = "tz-say" + (cls ? " " + cls : ""); }
  function setPip(i, tier) {
    var pips = $("tz-pips").children;
    for (var k = 0; k < pips.length; k++) pips[k].classList.toggle("tz-pip-now", k === i && tier == null);
    if (tier != null && pips[i]) pips[i].setAttribute("data-t", tier);
  }

  // בקשה נחשבת "שוחקה" ברגע שהיא מופיעה, גם כשיוצאים באמצע הסבב או סוגרים את האפליקציה, וגם באתגר היומי.
  var RECENT_MAX = Math.max(0, REQUESTS.length - ROUND * 3);
  function markSeen(id) {
    state.recent = [id].concat(state.recent.filter(function (x) { return x !== id; })).slice(0, RECENT_MAX);
    save();
  }
  function nextQuestion() {
    clearPending();
    q = round[idx];
    markSeen(q.id);
    banner.hidden = true;
    $("tz-play").classList.remove("tz-quake");
    hideLevelUp();
    setStage(zoneFor(score));
    showZone(false);
    scene.enter(q.who);
    var ch = SC.CHARS[q.who] || SC.CHARS.clerk;
    $("tz-who").textContent = ch.name;
    $("tz-count").textContent = ltr(num(idx + 1) + "/" + num(round.length));
    typeOut(q.text);
    S.haptic("ask");
    say("");
    setPip(idx, null);
    input.value = "";
    phase = "ask";
    var now = performance.now();
    previewEnd = now + PREVIEW * 1000;
    deadline = previewEnd + SECONDS * 1000;
    lastSecs = -1;
    startTimer();
  }

  function startTimer() { stopTimer(); timerId = setInterval(tick, 100); tick(); }
  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
  function tick() {
    if (phase !== "ask") return;
    var now = performance.now();
    var left = Math.max(0, (deadline - Math.max(now, previewEnd)) / 1000);
    var secs = Math.ceil(left);
    // הפס יורד בקפיצות, כמו במשחק ישן.
    $("tz-timer-fill").style.width = (Math.ceil(left * 2) / (SECONDS * 2) * 100) + "%";
    if (secs !== lastSecs) {
      lastSecs = secs;
      $("tz-secs").textContent = num(secs);
      $("tz-timer").setAttribute("data-s", secs <= 5 ? "hot" : secs <= 10 ? "warn" : "ok");
      if (secs <= 5 && secs > 0 && now >= previewEnd) { S.play("tick"); S.haptic(secs <= 3 ? "last" : "tick"); }
    }
    if (now >= deadline) timeUp();
  }

  function reject(msg) {
    S.play("no"); S.haptic("no");
    scene.reject();
    say(msg || pick(REJECT), "tz-say-bad");
    input.value = "";
    var box = input.parentNode;
    if (!reduced) { box.classList.remove("tz-shake"); void box.offsetWidth; box.classList.add("tz-shake"); }
  }

  function submit() {
    if (paused) return;
    if (phase === "reveal") { if (performance.now() - revealAt > revealMin) advance(); return; }
    if (phase !== "ask") return;
    var text = input.value.trim();
    if (!text) return;
    decide(text, false);
  }
  // לכל תירוץ ניקוד משלו. המאגר גדול ומתקן שגיאות הקלדה, והוא פוסק לבד ומיד כשהוא מכיר את הטקסט (res.whole).
  // טקסט שרובו זר למאגר ורק מזכיר מילה ממנו הוא תירוץ אחר, והשופט נותן לו רמה משלו.
  // כשאין שופט (בלי רשת, מכסה, תקלה) המאגר פוסק גם לפי מה שמצא, כדי שהמשחק ימשיך לעבוד.
  // מחזיר false אם התירוץ לא התקבל ואין את מי לשאול.
  function decide(text, last) {
    var res = E.judge(q, text);
    if (res.ok && res.whole) { accept(res, text); return true; }
    if (canAsk(text)) { askJudge(text, last, res.ok ? res : null); return true; }
    if (res.ok) { accept(res, text); return true; }
    if (!last) reject();
    return false;
  }

  // ---------- השופט ----------
  // תירוץ שהמאגר לא מכיר נשלח לשופט (שרת קטן עם AI) שמחליט אם זה תירוץ לבקשה הזו ובאיזו רמה.
  // בלי שרת, בלי רשת או כשהוא לא עונה בזמן: המשחק ממשיך לעבוד עם המאגר בלבד.
  var API = ((window.TR_CONFIG || {}).apiBase || "").replace(/\/+$/, "");
  if (params.api != null) API = params.api.replace(/\/+$/, "");
  var JUDGE_MS = 7000;

  // ---------- מאגר שלומד ----------
  // כל תירוץ שהשופט אישר נשמר בשרת. תירוצים שכמה שחקנים שונים כבר נתנו יורדים לכאן ונכנסים למאגר של הבקשה,
  // כך שהשחקן הבא שיקליד אותם (גם עם שגיאת הקלדה או בסדר מילים אחר) מקבל ניקוד מיד, בלי לחכות לשופט.
  // הרשימה נשמרת במכשיר ומתרעננת לכל היותר פעם ב-10 דקות; בלי רשת משחקים עם מה שנשמר.
  var LEARN_KEY = "terutzim-retro/learned", LEARN_FRESH = 10 * 60 * 1000, learnedCount = 0;
  var byId = {};
  REQUESTS.forEach(function (r) { byId[r.id] = r; });
  function addLearned(items) {
    if (!items || typeof items !== "object") return;
    Object.keys(items).forEach(function (id) {
      var r = byId[id], list = items[id];
      if (!r || !Array.isArray(list)) return;
      var have = r._learned || (Object.defineProperty(r, "_learned", { value: {}, enumerable: false }), r._learned);
      var rows = [];
      list.slice(0, 400).forEach(function (it) {
        if (!Array.isArray(it) || typeof it[0] !== "string") return;
        var text = it[0].trim().slice(0, 60), tier = Math.round(+it[1]);
        var key = E.norm(text);
        if (!key || !(tier >= 1 && tier <= 5) || have[key]) return;
        // מה שהמאגר כבר מכיר במלואו לא נכנס פעמיים.
        var known = E.judge(r, text);
        if (known.ok && known.whole) return;
        have[key] = true;
        rows.push([text, tier, []]);
      });
      if (!rows.length) return;
      r.a = r.a.concat(rows);   // אינדקס חדש ייבנה בפעם הבאה שהבקשה עולה
      E.learn(rows);
      learnedCount += rows.length;
    });
  }
  function loadLearned() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(LEARN_KEY) || "null"); } catch (e) {}
    if (saved && saved.items) addLearned(saved.items);
    if (!API || navigator.onLine === false || (saved && Date.now() - (saved.at || 0) < LEARN_FRESH)) return;
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var stop = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    fetch(API + "/api/learned", ctl ? { signal: ctl.signal } : {})
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        clearTimeout(stop);
        if (!data || data.ok !== true || !data.items || typeof data.items !== "object") return;
        addLearned(data.items);
        try { localStorage.setItem(LEARN_KEY, JSON.stringify({ at: Date.now(), items: data.items })); } catch (e) {}
      })
      .catch(function () { clearTimeout(stop); });
  }
  loadLearned();
  // השופט נכבה עד סוף הביקור אם הוא הודיע שהמכסה היומית נגמרה, או אם נכשל פעמיים ברצף.
  var judgeOff = false, judgeFails = 0;
  var WAIT = ["רגע, חושב על זה…", "מממ, תן לי שנייה…", "בודק את הסיפור שלך…"];
  var NOJUDGE = ["לא הצלחתי לבדוק את זה. עוד ניסיון.", "לא שמעתי טוב. תירוץ אחר?"];
  // למה השופט דחה: כדי שהשחקן יבין מה לתקן.
  var WHY = {
    gibberish: ["זה אפילו לא משפט.", "מה? לא הבנתי מילה."],
    unrelated: ["מה הקשר? עוד ניסיון.", "זה לא עונה על מה ששאלתי."],
    not_excuse: ["זה לא תירוץ. למה זה קרה?", "ואיפה התירוץ?"],
    rude: ["בלי לדבר ככה. תירוץ אחר.", "את זה אני לא מקבל."]
  };

  function judgeKey(text) { return q.id + "|" + E.norm(text); }
  function canAsk(text) {
    if (!API || judgeOff || navigator.onLine === false) return false;
    // אות אחת או רק סימנים: אין מה לשלוח.
    return E.norm(text).replace(/\s/g, "").length >= 2;
  }
  function fromJudge(v) {
    var tier = Math.max(1, Math.min(5, Math.round(+v.tier) || 1)), t = E.TIERS[tier];
    return { ok: true, tier: tier, points: t.points, tierName: t.name };
  }
  // fallback: מה שהמאגר מצא בתוך הטקסט. משתמשים בו רק אם השופט לא ענה.
  function askJudge(text, last, fallback) {
    var key = judgeKey(text), token = ++judgeToken, mine = q;
    function done(v) {
      if (token !== judgeToken || phase !== "judge" || q !== mine) return;
      // השעון עמד בזמן הבדיקה.
      var waited = performance.now() - judgeAt;
      deadline += waited; previewEnd += waited;
      phase = "ask";
      if (v && v.ok) accept(fromJudge(v), text);
      else if (!v && fallback) accept(fallback, text);
      else if (last) timeUp(true);
      else {
        reject(v ? (WHY[v.why] ? pick(WHY[v.why]) : null) : pick(NOJUDGE));
        startTimer();
        focusInput();
      }
      // התשובה הגיעה כשהמשחק ברקע: עוצרים כמו בכל יציאה מהמסך.
      if (document.hidden) pause();
    }
    phase = "judge"; judgeAt = performance.now();
    stopTimer();
    say(pick(WAIT), "tz-say-wait");
    if (judged[key]) { later(function () { done(judged[key]); }, 250); return; }
    var ctl = window.AbortController ? new AbortController() : null;
    var settled = false;
    function failed() { if (settled) return; settled = true; if (++judgeFails >= 2) judgeOff = true; done(null); }
    var timer = setTimeout(function () { if (ctl) ctl.abort(); failed(); }, JUDGE_MS);
    pending.push(timer);
    fetch(API + "/api/judge", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: mine.id, answer: text.slice(0, 60) }), signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      if (r.status === 429 || r.status === 503) judgeOff = true;
      return r.ok ? r.json() : null;
    }).then(function (v) {
      clearTimeout(timer);
      if (settled) return;
      if (v && typeof v.ok === "boolean") { settled = true; judgeFails = 0; judged[key] = v; done(v); } else failed();
    }).catch(function () { clearTimeout(timer); failed(); });
  }

  // ---------- הפסקה ----------
  function pause() {
    if (paused || (phase !== "ask" && phase !== "reveal")) return;
    paused = true; pauseAt = performance.now();
    stopTimer(); clearPending();
    if (phase === "reveal") $("tz-dist").textContent = meters(score);
    input.blur(); kbClose();
    $("tz-pause-sheet").hidden = false;
  }
  function resume() {
    if (!paused) return;
    paused = false;
    $("tz-pause-sheet").hidden = true;
    if (phase === "ask") {
      var d = performance.now() - pauseAt;
      deadline += d; previewEnd += d;
      focusInput();
      startTimer();
    } else if (phase === "reveal") advance();
  }
  $("tz-pause").addEventListener("click", function () { S.play("next"); S.haptic("tap"); pause(); });
  $("tz-resume").addEventListener("click", function () { S.unlock(); S.play("next"); S.haptic("tap"); resume(); });
  $("tz-quit").addEventListener("click", function () { S.play("next"); S.haptic("tap"); goTitle(); });

  function showBanner(tier, title, sub, steps) {
    banner.setAttribute("data-t", tier);
    banner.removeAttribute("data-rare");
    $("tz-banner-tier").textContent = title;
    $("tz-banner-sub").textContent = sub;
    setBar(steps || 0);
    banner.hidden = false;
    pop(banner, "tz-pop");
  }
  function pop(node, cls) { if (!reduced) { node.classList.remove(cls, "tz-tease", "tz-pop", "tz-pop-big"); void node.offsetWidth; node.classList.add(cls); } }
  function setBar(n) {
    var bar = $("tz-banner-bar"), cells = bar.children;
    bar.hidden = !n;
    for (var i = 0; i < cells.length; i++) cells[i].setAttribute("data-t", i < n ? i + 1 : "");
  }
  // סולם הנדירות: שם הרמה עולה מדרגה אחרי מדרגה, עם צליל שעולה, עד שהוא נעצר ברמה של התירוץ.
  // ככה מרגישים כמה רחוק הגעת: תירוץ עלוב נעצר מיד, האולטימטיבי מטפס עד הסוף.
  function climb(res, sub) {
    var top = res.tier, step = function (k) {
      var last = k === top;
      banner.setAttribute("data-t", k);
      // כל רמה נראית כמו התוצאה הסופית; רק הסוף מקבל את החגיגה.
      $("tz-banner-tier").textContent = E.TIERS[k].name + "!";
      setBar(k);
      pop(banner, last && top >= 4 ? "tz-pop-big" : "tz-pop");
      if (!last) { S.play("step" + k); S.haptic("tick"); return; }
      if (RARE[top]) banner.setAttribute("data-rare", RARE[top]);
      S.play(top >= 5 ? "win" : top >= 4 ? "rank" : "ok");
      S.haptic("ok" + top);
      scene.boost(top);
      if (top >= 4) scene.jackpot(top);
      if (top >= 5) pop($("tz-play"), "tz-quake");
    };
    showBanner(1, E.TIERS[1].name + "!", sub, 1);
    if (reduced) { step(top); return; }
    if (top === 1) { step(1); return; }
    S.play("step1"); S.haptic("tick");
    var at = 0;
    for (var k = 2; k <= top; k++) (function (k) {
      at += CLIMB_GAP[k];
      later(function () { pop(banner, "tz-tease"); }, at - TEASE_MS);
      later(function () { step(k); }, at);
    })(k);
  }
  // "אזור חדש!" בגדול באמצע המסך, בסגנון לבל-אפ של משחקי פעם: פס שנפתח, שם האזור נופל אות אחרי אות ומהבהב.
  var lvlTimer = null;
  function levelUp(z) {
    var box = $("tz-lvl"), name = $("tz-lvl-name");
    clearTimeout(lvlTimer);
    name.innerHTML = "";
    ZONES[z].name.split("").forEach(function (ch, i) {
      var sp = el("span", "tz-lvl-ch", ch); sp.style.animationDelay = (0.18 + i * 0.07) + "s"; name.appendChild(sp);
    });
    $("tz-lvl-sub").textContent = z === ZONES.length - 1 ? "הכי רחוק שיש!" : "שלב " + ltr(num(z + 1)) + " מתוך " + ltr(num(ZONES.length));
    box.classList.remove("tz-lvl-out"); box.hidden = false; pop(box, "tz-lvl-in");
    S.play("levelup"); S.haptic("best");
    scene.levelUp();
    lvlTimer = setTimeout(function () { box.classList.add("tz-lvl-out"); lvlTimer = setTimeout(function () { box.hidden = true; }, 260); }, reduced ? 1600 : 1900);
  }
  function hideLevelUp() { clearTimeout(lvlTimer); $("tz-lvl").hidden = true; }

  function countUp(node, from, to, ms) {
    if (reduced) { node.textContent = meters(to); return; }
    var steps = 12, i = 0;
    var iv = setInterval(function () {
      i++;
      node.textContent = meters(Math.round(from + (to - from) * i / steps));
      if (i >= steps) clearInterval(iv);
    }, ms / steps);
    pending.push(iv);
  }

  function accept(res, text) {
    phase = "reveal"; revealAt = performance.now();
    stopTimer();
    // התירוץ מוצג במילים של השחקן, לא בניסוח של המאגר.
    var shown = text.length > 40 ? text.slice(0, 39).trim() + "…" : text;
    results.push({ q: q, text: text, tier: res.tier, points: res.points, label: shown });
    var from = score, zone0 = zoneFor(score); score += res.points;
    var climbMs = reduced ? 0 : climbTime(res.tier);
    setPip(idx, res.tier);
    climb(res, "״" + shown + "״ · " + ltr("+" + num(res.points * 10)) + " מ׳");
    say(pick(REACT[res.tier]), "tz-say-good");
    countUp($("tz-dist"), from, score, climbMs + 500);
    scene.escape(res.points, null, res.tier, climbMs / 1000 + 0.9);
    input.value = "";
    // עברת לאזור חדש: העולם מתחלף באמצע הריצה.
    var zone1 = zoneFor(score);
    if (zone1 > zone0) later(function () { setStage(zone1); showZone(true); pop($("tz-zone"), "tz-pop"); }, climbMs + 250);
    if (zone1 > zone0) later(function () { levelUp(zone1); }, climbMs + (res.tier >= 4 ? 700 : 400));
    else later(function () { showZone(false); }, climbMs + 250);
    revealMin = climbMs + 400;
    later(advance, reduced ? (zone1 > zone0 ? 2400 : 1700) : climbMs + 1500 + res.tier * 220 + (zone1 > zone0 ? 1300 : 0));
  }

  function timeUp(asked) {
    if (phase !== "ask") return;
    // תירוץ שהוקלד ולא נשלח נבדק ברגע האחרון, גם אצל השופט.
    var text = input.value.trim();
    if (text && asked !== true && decide(text, true)) return;
    phase = "reveal"; revealAt = performance.now(); revealMin = 700;
    stopTimer();
    $("tz-timer-fill").style.width = "0%"; $("tz-secs").textContent = num(0);
    results.push({ q: q, text: text, tier: 0, points: 0, label: "" });
    setPip(idx, 0);
    S.play("lose"); S.haptic("lose");
    scene.caught();
    var common = q.a.filter(function (r) { return r[1] === 1; })[0] || q.a[0];
    showBanner(0, "נגמר הזמן", "הכי נפוץ: ״" + common[0] + "״");
    say(pick(TIMEOUT), "tz-say-bad");
    input.value = "";
    later(advance, 2800);
  }

  function advance() {
    if (phase !== "reveal") return;
    clearPending();
    idx++;
    if (idx < round.length) nextQuestion(); else finish();
  }

  function rankFor(points) { for (var i = 0; i < RANKS.length; i++) if (points >= RANKS[i][0]) return RANKS[i][1]; return RANKS[RANKS.length - 1][1]; }

  function finish() {
    phase = "idle";
    stopTimer(); clearPending();
    input.blur(); kbClose();
    var isBest = score > state.best;
    state.rounds++; state.total += score;
    if (isBest) state.best = score;
    if (daily) {
      var t = today();
      state.dScore = score; state.dTiers = results.map(function (r) { return r.tier; }).join("");
      if (state.sDay !== t) state.streak = state.sDay === dayShift(t, -1) ? state.streak + 1 : 1;
      state.sDay = t; state.bestStreak = Math.max(state.bestStreak, state.streak);
    }
    save();
    $("tz-again").textContent = daily ? "משחק חופשי" : "עוד סבב";

    $("tz-res-head").textContent = score >= 400 ? "ברחת!" : score >= 100 ? "סוף הסבב" : "נתפסת";
    $("tz-res-meters").textContent = meters(score);
    $("tz-res-rank").textContent = rankFor(score);
    $("tz-res-best").textContent = (isBest && state.rounds > 1 ? "שיא חדש!" : "השיא שלך: " + meters(state.best)) +
      (daily ? " · רצף " + ltr(num(state.streak)) + (state.streak === 1 ? " יום" : " ימים") : "");
    var pips = $("tz-res-pips"); pips.innerHTML = "";
    // הרשימה מעוצבת כקבלה מהקופה: כותרת, שורה לכל תירוץ, סה״כ וברקוד.
    var list = $("tz-res-list"); list.innerHTML = "";
    var now = new Date();
    var two = function (n) { return (n < 10 ? "0" : "") + n; };
    var head = el("div", "tz-rc-head");
    head.appendChild(el("span", "tz-rc-shop", "תירוצים בע״מ"));
    head.appendChild(el("span", "tz-rc-sub", (daily ? "האתגר היומי #" + ltr(num(dayNumber(today()))) + " · " : "") + "קבלה מס׳ " + ltr(num(state.rounds)) + " · " + ltr(num(two(now.getDate()) + "/" + two(now.getMonth() + 1) + "/" + now.getFullYear() + " " + two(now.getHours()) + ":" + two(now.getMinutes())))));
    list.appendChild(head);
    results.forEach(function (r) {
      var p = el("span", "tz-pip"); p.setAttribute("data-t", r.tier); pips.appendChild(p);
      var row = el("div", "tz-res-row");
      row.appendChild(el("span", "tz-res-q", r.q.text));
      var line = el("div", "tz-rc-line");
      var p2 = el("span", "tz-pip"); p2.setAttribute("data-t", r.tier); line.appendChild(p2);
      var a = el("span", "tz-res-a", r.tier ? r.label : "בלי תירוץ");
      if (r.tier) { a.appendChild(el("span", "tz-rc-sep", " · ")); a.appendChild(el("span", "tz-rc-tier", E.TIERS[r.tier].name)); }
      line.appendChild(a);
      line.appendChild(el("span", "tz-rc-dots"));
      line.appendChild(el("span", "tz-res-pts", r.tier ? ltr(num(r.points * 10)) : num(0)));
      row.appendChild(line);
      list.appendChild(row);
    });
    var sum = el("div", "tz-rc-total");
    sum.appendChild(el("span", null, "סה״כ"));
    sum.appendChild(el("span", "tz-rc-dots"));
    sum.appendChild(el("span", "tz-rc-sum", meters(score)));
    list.appendChild(sum);
    var foot = el("div", "tz-rc-foot");
    foot.appendChild(el("span", null, "אין החזרות על תירוצים"));
    foot.appendChild(el("span", "tz-rc-bars"));
    foot.appendChild(el("span", null, "תודה ולהתראות"));
    list.appendChild(foot);
    scene.setMode("result");
    scene.cheer(score >= 250);
    show("results");
    screens.results.querySelector(".tz-res-panel").scrollTop = 0;
    S.play(score >= 100 ? "win" : "lose");
    S.haptic(isBest && state.rounds > 1 ? "best" : "end");
  }

  function shareText() {
    return "תירוצים" + (daily ? " · האתגר היומי #" + dayNumber(today()) : "") + "\n" +
      "🏃 ברחתי " + (score * 10).toLocaleString("he-IL") + " מטר\n" +
      results.map(function (r) { return SQUARES[r.tier]; }).join("") + "\n" +
      (daily && state.streak > 1 ? "🔥 רצף של " + state.streak + " ימים\n" : "") +
      (daily ? "אותן בקשות לכולם היום. תעקפו אותי?\n" : "מי בורח רחוק יותר?\n") + SITE;
  }
  $("tz-share").addEventListener("click", function () {
    var text = shareText();
    S.haptic("tap");
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
  });
  $("tz-again").addEventListener("click", function () { S.unlock(); S.haptic("tap"); startRound(); });
  $("tz-home").addEventListener("click", function () { S.play("next"); S.haptic("tap"); goTitle(); });

  // ---------- קלט ----------
  form.addEventListener("submit", function (e) { e.preventDefault(); submit(); focusInput(); });
  input.addEventListener("input", function () {
    if (phase === "judge") return;
    // בלי צליל הקלדה: הוסר לבקשת הבעלים.
    if (phase !== "ask") input.value = "";
  });
  $("tz-stage").addEventListener("click", function () {
    if (paused) return;
    if (phase === "reveal" && performance.now() - revealAt > revealMin) { S.haptic("tap"); advance(); }
    if (phase !== "idle") focusInput();
  });

  // ---------- התחלה ----------
  window.addEventListener("resize", fit);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", fit);
    window.visualViewport.addEventListener("scroll", fit);
  }
  document.addEventListener("visibilitychange", function () {
    // יציאה מהאפליקציה באמצע שאלה עוצרת את המשחק, כדי שהשעון לא ירוץ ברקע.
    if (document.hidden) { scene.stop(); pause(); } else scene.start();
  });
  // בלי זום: לא בצביטה ולא בהקשה כפולה. ספארי מתעלם מ-user-scalable, ולכן חוסמים גם כאן.
  ["gesturestart", "gesturechange", "gestureend"].forEach(function (name) {
    document.addEventListener(name, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener("touchmove", function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener("dblclick", function (e) { e.preventDefault(); }, { passive: false });
  fixZeros($("tz-sheet"));
  renderToggles();
  goTitle();
  fit();
  scene.start();

  // מונה פריימים לבדיקה: ?fps=1 בכתובת, או שלוש נגיעות מהירות על המרחק. באייפון עם ProMotion אמור להראות 120.
  var fpsEl = null, fpsIv = null, taps = [];
  function toggleFps(on) {
    if (on && !fpsEl) {
      fpsEl = el("div", "tz-fps tz-outline"); app.appendChild(fpsEl);
      fpsIv = setInterval(function () { fpsEl.textContent = ltr((scene.fps || 0) + " FPS"); }, 500);
    } else if (!on && fpsEl) { clearInterval(fpsIv); fpsEl.remove(); fpsEl = null; }
  }
  if (params.fps === "1") toggleFps(true);
  $("tz-dist").addEventListener("pointerdown", function () {
    var now = performance.now();
    taps = taps.filter(function (t) { return now - t < 600; }); taps.push(now);
    if (taps.length >= 3) { taps = []; toggleFps(!fpsEl); }
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  // לבדיקות אוטומטיות.
  window.__tz = {
    scene: scene, state: function () { return state; },
    info: function () { return { learned: learnedCount, daily: daily, paused: paused, api: API, left: Math.max(0, deadline - Math.max(performance.now(), previewEnd)), phase: phase, idx: idx, score: score, q: q && { id: q.id, text: q.text, a: q.a }, results: results.map(function (r) { return { tier: r.tier, points: r.points }; }) }; }
  };
})();
