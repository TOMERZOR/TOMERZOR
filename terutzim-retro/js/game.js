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
  // כל רודף מגיב בסגנון שלו: low לתירוצים נפוצים (רמה 1-2), high לנדירים (4-5). ברמה 3 ובחצי מהפעמים: REACT.
  var LINES = {
    boss: { low: ["זה מה שתגידו גם ללקוחות?", "תרשמו לכם: לא משכנע."], high: ["אני חייב לספר את זה בישיבה.", "קידום. מיד."] },
    clerk: { low: ["טופס 17. הבא בתור.", "זה לא נכנס לשום סעיף."], high: ["אין לי סעיף לזה!", "צריך טופס חדש בשביל זה."] },
    teacher: { low: ["גם הכלב אכל את שיעורי הבית?", "שמעתי את זה כבר בכיתה ז׳."], high: ["מאה! עם כוכב!", "את זה אני מקריאה לכל הכיתה."] },
    mom: { low: ["אני אמא, אני יודעת הכל.", "יפה. ועכשיו האמת."], high: ["מאיפה הבאת את זה?!", "טוב, את זה עוד לא שמעתי."] },
    cop: { low: ["רשמתי. וזה לא עוזר.", "שומעת את זה בכל מחסום."], high: ["אין סעיף בחוק לזה!", "אני חייבת להתקשר לתחנה."] },
    commander: { low: ["עשר שכיבות סמיכה.", "תירוץ של טירונים."], high: ["צל״ש על יצירתיות!", "את זה לא לימדו בטירונות."] },
    partner: { low: ["שוב? באמת?", "את התירוץ הזה כבר שמעתי."], high: ["טוב, זה חמוד.", "לא יודעים אם לכעוס או לצחוק."] },
    friend: { low: ["אחי, באמת?", "זה תירוץ של יום ראשון."], high: ["חחח אין מצב!", "אני גונב לך את זה."] },
    neighbor: { low: ["כל הבניין שמע את זה.", "גם בשבוע שעבר אמרו את זה."], high: ["אני מספר את זה בוועד הבית!", "את זה לא שמעתי מאף שכן."] },
    grandma: { low: ["חמוד. ועכשיו לאכול.", "גם סבא היה אומר את זה."], high: ["אוי, איזה סיפור!", "את זה אני מספרת לחברות בקלפים."] },
    doctor: { low: ["האבחנה: תירוץ כרוני.", "שתי אקמול ולחזור מחר."], high: ["מקרה נדיר! אני כותבת מאמר.", "אין לזה אבחנה ברפואה."] },
    coach: { low: ["עוד סיבוב מסביב למגרש!", "תירוץ של ספסל."], high: ["זה תירוץ של אלופים!", "עולים להרכב!"] }
  };
  function reactLine(who, tier) {
    var mine = LINES[who];
    if (mine && tier !== 3 && Math.random() < 0.6) return pick(tier >= 4 ? mine.high : mine.low);
    return pick(REACT[tier]);
  }
  // שאלת הבוס: השאלה האחרונה בסבב, עם פחות זמן ופי 2 נקודות.
  var BOSS_SECONDS = 15;
  // הרודף מתקרב: תירוץ נפוץ +1, בלי תירוץ +2, תירוץ לא שגרתי ומעלה −1. ב-HEAT_MAX הוא תופס ונגמר הסבב.
  var HEAT_MAX = 4;
  // דמויות שנפתחות כשמגיעים לאזור חדש (בסבב אחד).
  var SKINS = [{ who: "player", zone: 0 }, { who: "friend", zone: 1 }, { who: "grandma", zone: 2 }, { who: "cop", zone: 3 }, { who: "boss", zone: 4 }];
  // "רק X% מהשחקנים חשבו על זה": רק כשכבר ענו על הבקשה לפחות SEEN_MIN שחקנים.
  var SEEN_MIN = Math.max(1, +params.seenmin || 10);

  // ---------- כלכלה: מטבעות ויהלומים ----------
  // מטבעות מרוויחים במשחק (נקודה אחת לכל 5 נקודות של מרחק, ועוד בונוסים). יהלומים קונים בכסף, וביהלומים
  // קונים מטבעות ודמויות מיוחדות. הכול נשמר במכשיר.
  var COIN_PER = 5, DAILY_BONUS = 25, BEST_BONUS = 30, GIFT = 150;
  var HELP_COST = { joker: 35, time: 20 };
  var SKIN_SHOP = [
    { who: "ninja", coins: 400 }, { who: "chef", coins: 400 }, { who: "pirate", coins: 600 }, { who: "robot", coins: 800 },
    { who: "alien", coins: 800 }, { who: "dino", coins: 1000 }, { who: "wizard", coins: 1200 }, { who: "astronaut", coins: 1500 },
    { who: "king", coins: 2000 }, { who: "hero", gems: 120 }, { who: "neon", gems: 200 }, { who: "gold", gems: 350 }
  ];
  var COIN_PACKS = [{ gems: 30, coins: 300 }, { gems: 80, coins: 900 }, { gems: 200, coins: 2500 }];
  // חבילות היהלומים (מוצרים ב-App Store). המחיר המוצג באפליקציה מגיע מהחנות עצמה; כאן רק ברירת מחדל.
  // הבונוס מחושב מול החבילה הקטנה: ככל שהחבילה גדולה יותר, יותר יהלומים לכל שקל.
  var GEM_PACKS = [
    { id: "com.tomerzor.terutzim.gems80", gems: 80, ils: 4.9 },
    { id: "com.tomerzor.terutzim.gems180", gems: 180, ils: 9.9 },
    { id: "com.tomerzor.terutzim.gems330", gems: 330, ils: 14.9, tag: "מומלץ" },
    { id: "com.tomerzor.terutzim.gems750", gems: 750, ils: 29.9 },
    { id: "com.tomerzor.terutzim.gems1400", gems: 1400, ils: 49.9, tag: "הכי משתלם" }
  ];
  GEM_PACKS.forEach(function (g) {
    g.bonus = Math.round((g.gems / g.ils) / (GEM_PACKS[0].gems / GEM_PACKS[0].ils) * 100 - 100);
    g.price = g.ils.toFixed(2) + " ₪";
  });

  // ---------- שמירה ----------
  // dDay/dScore/dTiers: האתגר היומי של היום (נרשם כבר בהתחלה, כדי שאי אפשר לנסות שוב). sDay/streak: רצף ימים.
  function blank() { return { best: 0, total: 0, rounds: 0, recent: [], mute: false, crt: true, seenHow: false, kb: 0,
    dDay: "", dScore: 0, dTiers: "", sDay: "", streak: 0, bestStreak: 0, maxZone: 0, skin: "player",
    coins: 0, gems: 0, owned: [], credited: [], gift: false,
    rDay: "", rStreak: 0, mDay: "", mp: {}, mDone: [], bought: false }; }
  function load() {
    var s = blank();
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved && typeof saved === "object") Object.keys(s).forEach(function (k) { if (typeof saved[k] === typeof s[k]) s[k] = saved[k]; });
      if (!Array.isArray(s.recent)) s.recent = [];
      if (!Array.isArray(s.owned)) s.owned = [];
      if (!Array.isArray(s.credited)) s.credited = [];
      if (!Array.isArray(s.mDone)) s.mDone = [];
      if (s.credited.length) s.bought = true;
      if (!s.mp || Array.isArray(s.mp)) s.mp = {};
      s.rStreak = Math.max(0, Math.min(7, Math.floor(s.rStreak) || 0));
      s.coins = Math.max(0, Math.floor(s.coins) || 0); s.gems = Math.max(0, Math.floor(s.gems) || 0);
    } catch (e) {}
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  var state = load();

  // דו-קרב: קישור ?duel=seed.score.tiers משחק את אותן 7 בקשות ומשווה בסוף.
  var duel = null;
  (function () {
    var m = /^(\d{1,10})\.(\d{1,5})\.([0-5]{1,7})$/.exec(params.duel || "");
    if (m) duel = { seed: (+m[1] >>> 0) || 1, score: +m[2], tiers: m[3] };
  })();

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
  var screens = { title: $("tz-title"), play: $("tz-play"), results: $("tz-results"), shop: $("tz-shop") };
  var input = $("tz-input"), form = $("tz-form"), sayEl = $("tz-say"), banner = $("tz-banner");
  var scene = new SC.Scene(canvas, { reduced: reduced });
  function skinOk(who) { return SKINS.some(function (k) { return k.who === who && k.zone <= state.maxZone; }) || state.owned.indexOf(who) >= 0; }
  if (!skinOk(state.skin)) state.skin = "player";
  scene.skin = state.skin;
  var current = "title";

  // אייקונים מפיקסלים.
  var ICONS = {
    soundOn: ["....1.....", "...11..1..", "11111...1.", "11111.1.1.", "11111.1.1.", "11111.1.1.", "11111...1.", "...11..1..", "....1....."],
    soundOff: ["....1.....", "...11.....", "11111.1.1.", "11111.1.1.", "11111..1..", "11111.1.1.", "11111.1.1.", "...11.....", "....1....."],
    pause: ["..........", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".........."],
    // שעון עצר וקלף ג'וקר (J), לכפתורי העזר.
    clock: ["...111....", "....1.....", "..11111.1.", ".1..1..1..", "1...1...1.", "1...111.1.", "1.......1.", ".1.....1..", "..11111..."],
    jester: ["111111111", "1.......1", "1..1111.1", "1....1..1", "1....1..1", "1....1..1", "1.1..1..1", "1..11...1", "1.......1", "111111111"],
    back: ["....1.....", "....11....", "1111111...", "11111111..", "1111111...", "....11....", "....1....."],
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
    $("tz-shop-back").innerHTML = icon("back");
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
    renderSkin();
    renderEod();
    if (!state.gift) { state.gift = true; state.coins += GIFT; save(); later(function () { toast("מתנה: " + num(GIFT) + " " + coinIcon() + " מטבעות לכפתורי העזר!"); S.play("coin"); }, 600); }
    renderWallet();
    renderGiftBtn();
    setStage(2);
    scene.setMode("parade");
    show("title");
  }
  // אחרי היומי הכפתור הגדול עובר למשחק חופשי, ומעליו התוצאה של היום והזמן עד האתגר הבא.
  var dailyIv = null;
  function renderDaily() {
    clearInterval(dailyIv);
    var done = dailyDone(), st = liveStreak(), line = $("tz-daily");
    if (duel) {
      $("tz-start-label").textContent = "קבלו את האתגר";
      $("tz-free").hidden = false;
      line.textContent = "דו-קרב! מישהו ברח " + meters(duel.score) + ". אותן 7 בקשות, תעקפו?";
      return;
    }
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
  var sheetDaily = "free";
  function begin(mode) {
    S.unlock(); S.haptic("tap");
    if (!state.seenHow) { sheetDaily = mode; S.play("next"); openSheet(true); return; }
    startRound(mode);
  }
  $("tz-start").addEventListener("click", function () { begin(duel ? "duel" : dailyDone() ? "free" : "daily"); });
  $("tz-free").addEventListener("click", function () { begin("free"); });

  // ---------- דמויות ----------
  function renderSkin() {
    if (!skinOk(state.skin)) state.skin = "player";
    scene.skin = state.skin;
  }

  // ---------- התירוץ של היום ----------
  // התירוץ הכי טוב שהשחקנים נתנו ביומיים האחרונים (מהשרת). בלי שרת: תירוץ אגדי מהמאגר, אחד לכל יום.
  var EOD_KEY = "terutzim-retro/eod", eodFetched = false;
  function showEod(req, text) {
    if (!req || !text) return;
    $("tz-eod-q").textContent = req;
    $("tz-eod-a").textContent = "״" + text + "״";
    $("tz-eod").hidden = false;
  }
  function renderEod() {
    var seed = daySeed("eod|" + today()), list = REQUESTS.filter(function (r) { return r.a.some(function (x) { return x[1] === 5; }); });
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(EOD_KEY) || "null"); } catch (e) {}
    if (saved && saved.day === today() && saved.req) showEod(saved.req, saved.text);
    else if (list.length) {
      var r = list[seed % list.length], best = r.a.filter(function (x) { return x[1] === 5; });
      showEod(r.text, best[(seed >>> 8) % best.length][0]);
    }
    if (eodFetched || !API || navigator.onLine === false) return;
    eodFetched = true;
    fetch(API + "/api/top").then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
      var t = v && v.ok && v.top, r = t && byId[t.id];
      if (!r || typeof t.text !== "string") return;
      try { localStorage.setItem(EOD_KEY, JSON.stringify({ day: today(), req: r.text, text: t.text.slice(0, 60) })); } catch (e) {}
      if (current === "title") showEod(r.text, t.text.slice(0, 60));
    }).catch(function () {});
  }

  // ---------- סבב ----------
  var round = [], idx = 0, score = 0, results = [], phase = "idle", q = null;
  var combo = 0, heat = 0, caughtEarly = false, roundSeed = 1, dueling = null, curSecs = SECONDS;
  // כפתורי עזר: ג'וקר ו-+10. עולים מטבעות, כל אחד פעם אחת בשאלה.
  var HELP_SECS = 10, used = {};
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
  function startRound(mode) {
    if (!REQUESTS.length) { alert("מאגר התירוצים לא נטען."); return; }
    daily = mode === "daily" && !dailyDone();
    dueling = mode === "duel" && duel ? duel : null;
    var seed = params.seed != null ? (+params.seed || 1) : daily ? daySeed("terutzim|" + today()) :
      dueling ? dueling.seed : ((Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0) || 1;
    roundSeed = seed;
    combo = 0; heat = 0; caughtEarly = false; used = {};
    // כמה סבבים עברו מאז שכל בקשה הופיעה (1 = הכי לאחרונה). כשאין מספיק בקשות חדשות, חוזרות קודם הישנות ביותר.
    // ביומי ובדו-קרב כולם מקבלים אותן בקשות, ולכן שם לא מדלגים על כלום.
    var avoid = {};
    if (!daily && !dueling) state.recent.forEach(function (id, i) { avoid[id] = i + 1; });
    round = E.pickRound(REQUESTS, ROUND, E.rng(seed), avoid);
    if (daily) { state.dDay = today(); state.dScore = 0; state.dTiers = ""; save(); }
    idx = 0; score = 0; results = []; judged = {};
    var pips = $("tz-pips"); pips.innerHTML = "";
    for (var i = 0; i < round.length; i++) pips.appendChild(el("span", "tz-pip"));
    $("tz-dist").textContent = meters(0);
    renderHeat(); renderCombo(false);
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
    var boss = idx === round.length - 1;
    scene.enter(q.who, heat, boss);
    var ch = SC.CHARS[q.who] || SC.CHARS.clerk;
    curSecs = boss ? Math.min(SECONDS, BOSS_SECONDS) : SECONDS;
    if (boss) band("שאלת בוס!", ch.name, ltr(num(curSecs)) + " שניות · ניקוד כפול", "rank");
    $("tz-who").textContent = ch.name;
    $("tz-count").textContent = ltr(num(idx + 1) + "/" + num(round.length));
    typeOut(q.text);
    S.haptic("ask");
    say("");
    setPip(idx, null);
    input.value = "";
    phase = "ask";
    used = {};
    renderHelp();
    var now = performance.now();
    previewEnd = now + PREVIEW * 1000;
    deadline = previewEnd + curSecs * 1000;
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
    $("tz-timer-fill").style.width = (Math.ceil(left * 2) / (curSecs * 2) * 100) + "%";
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
      if (v && v.ok) accept(fromJudge(v), text, v.quip);
      else if (!v && fallback) accept(fallback, text);
      else if (last) timeUp(true);
      else {
        reject(v ? (typeof v.quip === "string" && v.quip ? v.quip : WHY[v.why] ? pick(WHY[v.why]) : null) : pick(NOJUDGE));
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
    $("tz-banner-pct").textContent = ""; $("tz-banner-pct").hidden = true;
    $("tz-combo").hidden = true;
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
    band("אזור חדש!", ZONES[z].name, z === ZONES.length - 1 ? "הכי רחוק שיש!" : "שלב " + ltr(num(z + 1)) + " מתוך " + ltr(num(ZONES.length)), "levelup");
    S.haptic("best");
    scene.levelUp();
  }
  // הפס הגדול באמצע המסך: גם ל"אזור חדש!" וגם להכרזה על שאלת הבוס.
  function band(top, title, sub, sound) {
    var box = $("tz-lvl"), name = $("tz-lvl-name");
    clearTimeout(lvlTimer);
    $("tz-lvl-top").textContent = top;
    box.setAttribute("data-kind", sound === "levelup" ? "zone" : "boss");
    name.innerHTML = "";
    title.split("").forEach(function (ch, i) {
      var sp = el("span", "tz-lvl-ch", ch); sp.style.animationDelay = (0.18 + i * 0.07) + "s"; name.appendChild(sp);
    });
    $("tz-lvl-sub").textContent = sub;
    box.classList.remove("tz-lvl-out"); box.hidden = false; pop(box, "tz-lvl-in");
    S.play(sound);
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

  function accept(res, text, quip) {
    phase = "reveal"; revealAt = performance.now();
    stopTimer();
    // התירוץ מוצג במילים של השחקן, לא בניסוח של המאגר.
    var shown = text.length > 40 ? text.slice(0, 39).trim() + "…" : text;
    // קומבו: תירוץ לא שגרתי ומעלה כמה פעמים ברצף מכפיל את הנקודות. תירוץ נפוץ שובר אותו.
    var broke = res.tier < 3 && combo >= 2;
    combo = res.tier >= 3 ? combo + 1 : 0;
    var boss = idx === round.length - 1, mult = (combo >= 2 ? 2 : 1) * (boss ? 2 : 1), pts = res.points * mult;
    heat = Math.max(0, Math.min(HEAT_MAX, heat + (res.tier === 1 ? 1 : res.tier >= 3 ? -1 : 0)));
    results.push({ q: q, text: text, tier: res.tier, points: pts, label: shown, mult: mult, combo: combo >= 2, boss: boss });
    if (res.tier >= 3) track("t3", 1);
    if (res.tier >= 4) track("t4", 1);
    if (res.tier >= 5) track("t5", 1);
    track("combo", combo, true);
    var from = score, zone0 = zoneFor(score); score += pts;
    var climbMs = reduced ? 0 : climbTime(res.tier);
    setPip(idx, res.tier);
    climb(res, "״" + shown + "״ · " + ltr("+" + num(pts * 10)) + " מ׳" + (mult > 1 ? " · " + ltr("x" + num(mult)) : ""));
    say(typeof quip === "string" && quip ? quip : reactLine(q.who, res.tier), "tz-say-good");
    countUp($("tz-dist"), from, score, climbMs + 500);
    scene.escape(pts, null, res.tier, climbMs / 1000 + 0.9);
    later(function () {
      scene.react(res.tier >= 5 ? "faint" : res.tier >= 4 ? "clap" : "");
      if (combo >= 2) { scene.fire = combo - 1; renderCombo(true); } else if (broke) renderCombo(false, true);
      renderHeat();
    }, climbMs);
    postSeen(q, text, results.length - 1);
    input.value = "";
    // עברת לאזור חדש: העולם מתחלף באמצע הריצה.
    var zone1 = zoneFor(score);
    if (zone1 > zone0) later(function () { setStage(zone1); showZone(true); pop($("tz-zone"), "tz-pop"); }, climbMs + 250);
    if (zone1 > zone0) later(function () { levelUp(zone1); }, climbMs + (res.tier >= 4 ? 700 : 400));
    else later(function () { showZone(false); }, climbMs + 250);
    revealMin = climbMs + 400;
    later(advance, reduced ? (zone1 > zone0 ? 2400 : 1700) : climbMs + 1500 + res.tier * 220 + (zone1 > zone0 ? 1300 : 0));
  }

  // הרודף: פס קטן בפינה. כשהוא מלא, הוא תופס אותך.
  function renderHeat() {
    var node = $("tz-heat"), cells = node.querySelectorAll("i");
    node.hidden = heat === 0;
    node.setAttribute("data-h", heat);
    for (var i = 0; i < cells.length; i++) cells[i].className = i < heat ? "on" : "";
    $("tz-heat-label").textContent = heat >= HEAT_MAX - 1 ? "הרודף ממש קרוב!" : "הרודף מתקרב";
  }
  function renderCombo(on, broke) {
    var node = $("tz-combo");
    if (broke) { node.textContent = "הקומבו נשבר!"; node.className = "tz-combo tz-combo-broke"; node.hidden = false; pop(node, "tz-pop"); return; }
    node.hidden = !on || combo < 2;
    if (node.hidden) return;
    node.textContent = "קומבו " + ltr(num(combo)) + " ברצף · " + ltr("x" + num(2));
    node.className = "tz-combo";
    pop(node, "tz-pop");
  }

  // כמה מהשחקנים נתנו את אותו תירוץ לאותה בקשה (השרת שומר רק גיבוב של הטקסט).
  function seenLine(same, total) {
    if (same <= 1) return "אף אחד לא חשב על זה לפניך!";
    var pct = Math.max(1, Math.round(same / total * 100));
    return (pct <= 50 ? "רק " : "") + ltr(num(pct) + "%") + " מהשחקנים חשבו על זה";
  }
  function postSeen(qq, text, ri) {
    if (!API || navigator.onLine === false) return;
    fetch(API + "/api/seen", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: qq.id, answer: text.slice(0, 60) }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (v) {
        if (!v || v.ok !== true || !(v.total >= SEEN_MIN) || !(v.same >= 0)) return;
        var line = seenLine(v.same, v.total);
        if (results[ri] && results[ri].q === qq) results[ri].seen = line;
        if (q === qq && idx === ri && phase === "reveal") { var n = $("tz-banner-pct"); n.textContent = line; n.hidden = false; }
      }).catch(function () {});
  }

  function timeUp(asked) {
    if (phase !== "ask") return;
    // תירוץ שהוקלד ולא נשלח נבדק ברגע האחרון, גם אצל השופט.
    var text = input.value.trim();
    if (text && asked !== true && decide(text, true)) return;
    phase = "reveal"; revealAt = performance.now(); revealMin = 700;
    stopTimer();
    $("tz-timer-fill").style.width = "0%"; $("tz-secs").textContent = num(0);
    results.push({ q: q, text: text, tier: 0, points: 0, label: "", mult: 1 });
    setPip(idx, 0);
    var broke = combo >= 2;
    combo = 0; heat = Math.min(HEAT_MAX, heat + 2);
    renderHeat();
    S.play("lose"); S.haptic("lose");
    scene.caught();
    var common = q.a.filter(function (r) { return r[1] === 1; })[0] || q.a[0];
    showBanner(0, "נגמר הזמן", "הכי נפוץ: ״" + common[0] + "״");
    renderCombo(false, broke);
    say(pick(TIMEOUT), "tz-say-bad");
    input.value = "";
    later(advance, 2800);
  }

  // ---------- כפתורי עזר ----------
  var helpBtn = {};
  Array.prototype.forEach.call(document.querySelectorAll(".tz-help-btn"), function (b) {
    var h = b.getAttribute("data-h");
    helpBtn[h] = b;
    // לא לוקחים את המיקוד מהשדה, כדי שהמקלדת תישאר פתוחה.
    b.addEventListener("pointerdown", function (e) { e.preventDefault(); });
    b.addEventListener("mousedown", function (e) { e.preventDefault(); });
    b.addEventListener("click", function (e) { e.stopPropagation(); useHelp(h); });
  });
  // בפונט 0 נראה כמו 8, לכן גם כאן עוברים דרך num.
  helpBtn.joker.innerHTML = icon("jester") + "<span>ג´וקר</span>" + '<i class="tz-cost">' + coinIcon() + num(HELP_COST.joker) + "</i>";
  helpBtn.time.innerHTML = icon("clock") + '<span dir="ltr">+' + num(HELP_SECS) + "</span>" + '<i class="tz-cost">' + coinIcon() + num(HELP_COST.time) + "</i>";
  function renderHelp() {
    Object.keys(helpBtn).forEach(function (h) {
      helpBtn[h].disabled = !!used[h];
      helpBtn[h].classList.toggle("tz-poor", state.coins < HELP_COST[h]);
      helpBtn[h].setAttribute("aria-label", helpBtn[h].getAttribute("aria-label").replace(/ · .*$/, "") + " · " + HELP_COST[h] + " מטבעות");
    });
  }
  function useHelp(h) {
    if (used[h] || paused || phase !== "ask") { S.haptic("no"); return; }
    if (state.coins < HELP_COST[h]) {
      S.play("no"); S.haptic("no");
      say("אין מספיק מטבעות.", "tz-say-bad");
      pop(helpBtn[h], "tz-pop");
      focusInput();
      return;
    }
    state.coins -= HELP_COST[h]; save();
    S.play("coin");
    var done = h === "joker" ? joker() : moreTime();
    if (!done) { state.coins += HELP_COST[h]; save(); S.haptic("no"); return; }
    used[h] = true;
    track("help", 1);
    S.haptic("tap");
    renderHelp();
    focusInput();
  }
  // ג'וקר: בקשה אחרת במקום הנוכחית, עם שעון מלא. ביומי ובדו-קרב ההחלפה זהה לכולם (לפי ה-seed ומספר השאלה).
  function joker() {
    var inRound = {}, avoid = {};
    round.forEach(function (r) { inRound[r.id] = true; });
    if (!daily && !dueling) state.recent.forEach(function (id, i) { avoid[id] = i + 1; });
    var pool = REQUESTS.filter(function (r) { return !inRound[r.id]; });
    var next = E.pickRound(pool, 1, E.rng((roundSeed ^ Math.imul(idx + 7, 0x9E3779B1)) >>> 0), avoid)[0];
    if (!next) return false;
    judgeToken++;
    round[idx] = next;
    S.play("next");
    nextQuestion();
    say("ג´וקר! בקשה חדשה.", "tz-say-good");
    return true;
  }
  function moreTime() {
    deadline += HELP_SECS * 1000; curSecs += HELP_SECS; lastSecs = -1;
    tick();
    S.play("ok");
    pop($("tz-secs"), "tz-pop");
    say(ltr("+" + num(HELP_SECS)) + " שניות!", "tz-say-good");
    return true;
  }

  function advance() {
    if (phase !== "reveal") return;
    clearPending();
    if (heat >= HEAT_MAX && idx < round.length - 1) { caughtOut(); return; }
    idx++;
    if (idx < round.length) nextQuestion(); else finish();
  }

  // הרודף השיג אותך: הסבב נגמר לפני הזמן.
  function caughtOut() {
    phase = "caught"; caughtEarly = true;
    banner.hidden = true; hideLevelUp();
    $("tz-combo").hidden = true;
    scene.enter(q.who, 3);
    say("תפסתי אותך!", "tz-say-bad");
    later(function () {
      scene.caught();
      S.play("lose"); S.haptic("lose");
      showBanner(0, "נתפסת!", "יותר מדי תירוצים חלשים. הסבב נגמר.");
    }, 600);
    later(finish, 3200);
  }

  function rankFor(points) { for (var i = 0; i < RANKS.length; i++) if (points >= RANKS[i][0]) return RANKS[i][1]; return RANKS[RANKS.length - 1][1]; }

  function finish() {
    phase = "idle";
    stopTimer(); clearPending();
    input.blur(); kbClose();
    var isBest = score > state.best;
    state.rounds++; state.total += score;
    if (isBest) state.best = score;
    // מטבעות: לפי המרחק, ועוד בונוס על האתגר היומי ועל שיא חדש.
    var earned = Math.round(score / COIN_PER), extra = [];
    if (daily) { earned += DAILY_BONUS; extra.push("יומי ‎+" + num(DAILY_BONUS) + "‎"); }
    if (isBest && state.rounds > 1) { earned += BEST_BONUS; extra.push("שיא ‎+" + num(BEST_BONUS) + "‎"); }
    var coins0 = state.coins;
    state.coins += earned;
    // דמויות חדשות לפי האזור הכי רחוק שהגעת אליו בסבב.
    var zEnd = zoneFor(score), fresh = SKINS.filter(function (k) { return k.zone > state.maxZone && k.zone <= zEnd; });
    if (fresh.length) { state.maxZone = zEnd; state.skin = fresh[fresh.length - 1].who; scene.skin = state.skin; }
    if (daily) {
      var t = today();
      state.dScore = score; state.dTiers = results.map(function (r) { return r.tier; }).join("");
      if (state.sDay !== t) state.streak = state.sDay === dayShift(t, -1) ? state.streak + 1 : 1;
      state.sDay = t; state.bestStreak = Math.max(state.bestStreak, state.streak);
    }
    // משימות היום.
    track("rounds", 1);
    if (daily) track("daily", 1);
    track("far", score, true);
    track("total", score);
    if (results.length === ROUND && results.every(function (r) { return r.tier > 0; })) track("clean", 1);
    var doneNow = checkMissions();
    save();
    doneNow.forEach(function (m, i) { setTimeout(function () { toast("משימה הושלמה! " + rewardHtml(m)); S.play("coin"); }, 1400 + i * 2600); });
    $("tz-again").textContent = daily ? "משחק חופשי" : "עוד סבב";

    $("tz-res-head").textContent = caughtEarly ? "נתפסת!" : score >= 400 ? "ברחת!" : score >= 100 ? "סוף הסבב" : "נתפסת";
    var unlock = $("tz-res-unlock");
    unlock.hidden = !fresh.length;
    if (fresh.length) unlock.textContent = "דמות חדשה: " + SC.CHARS[fresh[fresh.length - 1].who].name + "! רצים איתה בסבב הבא.";
    // כמה חסר לאזור הבא.
    var nx = ZONES[zEnd + 1], nextEl = $("tz-res-next");
    nextEl.hidden = !nx;
    if (nx) nextEl.textContent = (nx.at - score <= 30 ? "כמעט! " : "") + "עוד " + meters(nx.at - score) + " עד " + nx.name + "!";
    renderDuel();
    var cl = $("tz-res-coins");
    cl.innerHTML = "";
    cl.appendChild(el("span", "tz-res-coins-n", "+" + num(earned)));
    cl.insertAdjacentHTML("beforeend", coinIcon());
    cl.appendChild(el("span", "tz-res-coins-t", "מטבעות" + (extra.length ? " (" + extra.join(" · ") + ")" : "") + " · יש לך " + num(state.coins)));
    countCoins(cl.firstChild, 0, earned);
    if (earned > 0) setTimeout(function () { if (current === "results") { S.play("coin"); pop(cl, "tz-pop-big"); } }, reduced ? 0 : 700);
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
      if (r.tier) {
        a.appendChild(el("span", "tz-rc-sep", " · "));
        a.appendChild(el("span", "tz-rc-tier", E.TIERS[r.tier].name + (r.boss ? " · בוס" : "") + (r.combo ? " · קומבו" : "") + (r.mult > 1 ? " " + ltr("x" + num(r.mult)) : "")));
        if (r.seen) a.appendChild(el("span", "tz-rc-seen", r.seen));
      }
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

  function renderDuel() {
    var box = $("tz-res-duel");
    box.hidden = !dueling;
    if (!dueling) return;
    var d = dueling;
    box.innerHTML = "";
    var verdict = score > d.score ? "ניצחת בדו-קרב!" : score < d.score ? "הפסדת בדו-קרב" : "תיקו!";
    box.appendChild(el("b", "tz-duel-h", verdict));
    [["את/ה", results.map(function (r) { return r.tier; }), score], ["החבר", d.tiers.split("").map(Number), d.score]].forEach(function (row) {
      var line = el("div", "tz-duel-row");
      line.appendChild(el("span", "tz-duel-who", row[0]));
      var pips = el("span", "tz-duel-pips");
      for (var i = 0; i < ROUND; i++) { var p = el("span", "tz-pip"); if (row[1][i] != null) p.setAttribute("data-t", row[1][i]); pips.appendChild(p); }
      line.appendChild(pips);
      line.appendChild(el("span", "tz-duel-m", meters(row[2])));
      box.appendChild(line);
    });
    if (score > d.score) { $("tz-res-head").textContent = "ניצחת!"; }
    // הקישור נוצל: "עוד סבב" כבר לא חוזר על אותן בקשות.
    duel = null;
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
  }
  function duelLink() {
    return SITE + "?duel=" + roundSeed + "." + score + "." + results.map(function (r) { return r.tier; }).join("");
  }
  function shareText() {
    if (!daily) {
      return "תירוצים · דו-קרב\n" +
        "🏃 ברחתי " + (score * 10).toLocaleString("he-IL") + " מטר\n" +
        results.map(function (r) { return SQUARES[r.tier]; }).join("") + "\n" +
        "אותן 7 בקשות בדיוק. תעקפו אותי?\n" + duelLink();
    }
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
  $("tz-again").addEventListener("click", function () { S.unlock(); S.haptic("tap"); startRound("free"); });
  $("tz-home").addEventListener("click", function () { S.play("next"); S.haptic("tap"); goTitle(); });

  // ---------- ארנק וחנות ----------
  // אייקונים בכמה צבעים: מטבע ויהלום.
  function pix(rows, pal) {
    var w = rows[0].length, h = rows.length, out = "";
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var c = rows[y].charAt(x); if (pal[c]) out += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + pal[c] + '"/>'; }
    return '<svg class="tz-px" viewBox="0 0 ' + w + " " + h + '" shape-rendering="crispEdges" aria-hidden="true">' + out + "</svg>";
  }
  // (המערכים בתוך הפונקציות: כפתורי העזר מציירים מטבע עוד לפני שהקוד הזה רץ.)
  function coinIcon() { return pix(["..kkkk..", ".kyyyyk.", "kywyyyak", "kyyyyyak", "kyyyyyak", "kyyyyaak", ".kaaaak.", "..kkkk.."], { k: "#1a1c2c", y: "#ffcd75", a: "#e09a4a", w: "#ffffff" }); }
  function gemIcon() { return pix([".kkkkkkk.", "kwwcccbbk", "kccccbbbk", ".kccbbbk.", "..kcbbk..", "...kbk...", "....k...."], { k: "#1a1c2c", w: "#ffffff", c: "#73eff7", b: "#41a6f6" }); }
  function countCoins(node, from, to) {
    if (reduced || from === to) { node.textContent = "+" + num(to); return; }
    var i = 0, iv = setInterval(function () { i++; node.textContent = "+" + num(Math.round(from + (to - from) * i / 14)); if (i >= 14) clearInterval(iv); }, 45);
  }
  // הארנק במסך הראשי ובחנות.
  // כשהסכום עולה, הוא קופץ לרגע.
  var shownCoins = null, shownGems = null;
  function renderWallet() {
    var upC = shownCoins !== null && state.coins > shownCoins, upG = shownGems !== null && state.gems > shownGems;
    shownCoins = state.coins; shownGems = state.gems;
    Array.prototype.forEach.call(document.querySelectorAll("[data-wallet]"), function (w) {
      w.innerHTML = '<span class="tz-w tz-w-c">' + coinIcon() + "<b>" + num(state.coins) + "</b></span>" +
        '<span class="tz-w tz-w-g">' + gemIcon() + "<b>" + num(state.gems) + "</b></span>";
      if (upC) pop(w.querySelector(".tz-w-c"), "tz-pop-big");
      if (upG) pop(w.querySelector(".tz-w-g"), "tz-pop-big");
    });
  }
  var toastTimer = null;
  function toast(html) {
    var t = $("tz-toast");
    t.innerHTML = html; t.hidden = false; pop(t, "tz-pop");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2400);
  }

  var shopTab = "skins", confirmKey = "";
  function openShop(tab) {
    S.unlock(); S.play("next"); S.haptic("tap");
    shopTab = tab || shopTab; confirmKey = "";
    $("tz-shop-note").textContent = "";
    scene.setMode("parade"); setStage(1);
    show("shop");
    renderShop();
    loadProducts();
  }
  function renderShop() {
    renderWallet();
    Array.prototype.forEach.call(document.querySelectorAll(".tz-tab"), function (b) {
      var on = b.getAttribute("data-tab") === shopTab;
      b.classList.toggle("tz-tab-on", on); b.setAttribute("aria-selected", String(on));
    });
    var list = $("tz-shop-list");
    list.innerHTML = "";
    list.className = "tz-shop-list tz-shop-" + shopTab;
    if (shopTab === "skins") renderSkinsTab(list);
    else if (shopTab === "coins") renderCoinsTab(list);
    else renderGemsTab(list);
    fixZeros(list);
  }
  function preview(who) {
    var src = SC.sprite(who, 0, false), c = document.createElement("canvas");
    c.width = src.width; c.height = src.height; c.className = "tz-skin-pic";
    c.getContext("2d").drawImage(src, 0, 0);
    return c;
  }
  function priceTag(item) { return '<span class="tz-price">' + (item.gems ? gemIcon() : coinIcon()) + num(item.gems || item.coins) + "</span>"; }
  function renderSkinsTab(list) {
    var all = SKINS.map(function (k) { return { who: k.who, zone: k.zone }; }).concat(SKIN_SHOP);
    all.forEach(function (it) {
      var mine = skinOk(it.who), wearing = state.skin === it.who;
      var card = el("button", "tz-skin-card" + (wearing ? " tz-wearing" : "") + (it.gems ? " tz-premium" : "") + (!mine && it.zone != null ? " tz-locked" : ""));
      card.type = "button";
      card.appendChild(preview(it.who));
      card.appendChild(el("span", "tz-skin-name", SC.CHARS[it.who].name));
      var foot = el("span", "tz-skin-foot");
      if (wearing) foot.textContent = "רץ עכשיו";
      else if (mine) foot.textContent = "לבחור";
      else if (it.zone != null) foot.textContent = "נפתח ב" + ZONES[it.zone].name;
      else if (confirmKey === it.who) { foot.textContent = "לקנות?"; card.classList.add("tz-confirm"); }
      else foot.innerHTML = priceTag(it);
      card.appendChild(foot);
      card.addEventListener("click", function () { tapSkin(it); });
      list.appendChild(card);
    });
  }
  function tapSkin(it) {
    var note = $("tz-shop-note");
    if (skinOk(it.who)) {
      state.skin = it.who; scene.skin = it.who; save();
      S.play("ok"); S.haptic("tap"); confirmKey = "";
      note.textContent = SC.CHARS[it.who].name + " רץ עכשיו!";
      renderShop(); return;
    }
    if (it.zone != null) { S.haptic("no"); note.textContent = "מגיעים ל" + ZONES[it.zone].name.slice(1) + " בסבב אחד, והדמות נפתחת."; return; }
    var cur = it.gems ? "gems" : "coins", cost = it.gems || it.coins;
    // מדידה: הדמות רצה בשמיים של החנות עד שיוצאים או בוחרים אחרת.
    scene.skin = it.who;
    if (state[cur] < cost) {
      S.play("no"); S.haptic("no"); confirmKey = "";
      note.textContent = "מודדים את " + SC.CHARS[it.who].name + ". " + (it.gems ? "חסרים " + num(cost - state.gems) + " יהלומים." : "חסרים " + num(cost - state.coins) + " מטבעות.");
      renderShop(); return;
    }
    if (confirmKey !== it.who) { confirmKey = it.who; S.play("next"); S.haptic("tap"); note.textContent = "מודדים את " + SC.CHARS[it.who].name + ". לחיצה נוספת קונה."; renderShop(); return; }
    state[cur] -= cost; state.owned.push(it.who); state.skin = it.who; scene.skin = it.who; save();
    confirmKey = "";
    S.play("win"); S.haptic("best");
    note.textContent = "קנית את " + SC.CHARS[it.who].name + "! הוא כבר רץ.";
    renderShop();
  }
  function renderCoinsTab(list) {
    COIN_PACKS.forEach(function (pk, i) {
      var key = "c" + i, bonus = Math.round(pk.coins / pk.gems / (COIN_PACKS[0].coins / COIN_PACKS[0].gems) * 100 - 100);
      var card = el("button", "tz-pack tz-pack-coins" + (confirmKey === key ? " tz-confirm" : ""));
      card.type = "button";
      card.innerHTML = '<span class="tz-pile tz-pile-' + (i + 1) + '">' + new Array(i + 2).join(coinIcon()) + "</span>" +
        '<span class="tz-pack-amt">' + ltr(num(pk.coins)) + " מטבעות</span>" +
        (bonus > 0 ? '<span class="tz-bonus">' + ltr("+" + bonus + "%") + " בונוס</span>" : "") +
        '<span class="tz-pack-buy">' + (confirmKey === key ? "לקנות?" : gemIcon() + num(pk.gems)) + "</span>";
      card.addEventListener("click", function () { tapCoins(pk, key); });
      list.appendChild(card);
    });
  }
  function tapCoins(pk, key) {
    var note = $("tz-shop-note");
    if (state.gems < pk.gems) {
      S.play("no"); S.haptic("no"); confirmKey = "";
      note.textContent = "חסרים " + num(pk.gems - state.gems) + " יהלומים.";
      shopTab = "gems"; renderShop(); return;
    }
    if (confirmKey !== key) { confirmKey = key; S.play("next"); S.haptic("tap"); note.textContent = "לחיצה נוספת מחליפה " + num(pk.gems) + " יהלומים ב-" + num(pk.coins) + " מטבעות."; renderShop(); return; }
    state.gems -= pk.gems; state.coins += pk.coins; save();
    confirmKey = "";
    S.play("coin"); S.haptic("best");
    note.textContent = "+" + num(pk.coins) + " מטבעות!";
    renderShop();
  }
  // ---------- יהלומים בכסף ----------
  // באפליקציה הקנייה עוברת דרך App Store (native.js → StorePlugin.swift). באתר אין קנייה.
  var STORE = window.TRNative && window.TRNative.store, storeReady = false, buying = false;
  function renderGemsTab(list) {
    list.appendChild(el("p", "tz-gems-lead", "יהלומים קונים מטבעות ודמויות מיוחדות. ככל שהחבילה גדולה יותר, מקבלים יותר יהלומים על כל שקל."));
    // הקנייה הראשונה נותנת פי 2 יהלומים (בכל חבילה, פעם אחת).
    var first = !state.bought;
    if (first) list.appendChild(el("p", "tz-first-buy", "קנייה ראשונה: פי 2 יהלומים!"));
    GEM_PACKS.forEach(function (g, i) {
      var card = el("button", "tz-pack tz-pack-gems" + (g.tag ? " tz-tagged" : "") + (g.tag === "מומלץ" ? " tz-best-pick" : ""));
      card.type = "button";
      var coinsWorth = g.gems * (first ? 2 : 1) * (COIN_PACKS[COIN_PACKS.length - 1].coins / COIN_PACKS[COIN_PACKS.length - 1].gems);
      card.innerHTML = (g.tag ? '<span class="tz-ribbon">' + g.tag + "</span>" : "") +
        '<span class="tz-pile tz-pile-' + (i + 1) + '">' + new Array(i + 2).join(gemIcon()) + "</span>" +
        '<span class="tz-pack-mid"><span class="tz-pack-amt">' + (first ? '<s class="tz-was">' + ltr(num(g.gems)) + "</s> " + ltr(num(g.gems * 2)) : ltr(num(g.gems))) + " יהלומים</span>" +
        '<span class="tz-pack-sub">' + (g.bonus > 0 ? '<span class="tz-bonus">' + ltr("+" + g.bonus + "%") + " בונוס</span>" : "") +
        '<span class="tz-pack-worth">שווה עד ' + ltr(num(Math.round(coinsWorth))) + coinIcon() + "</span></span></span>" +
        '<span class="tz-pack-buy">' + money(g.shown || g.price) + "</span>";
      card.addEventListener("click", function () { buyGems(g); });
      list.appendChild(card);
    });
    list.appendChild(el("p", "tz-gems-fine", STORE ? "התשלום מאובטח דרך ה-App Store. היהלומים נשמרים במכשיר הזה." : "קניית יהלומים זמינה באפליקציה לאייפון."));
  }
  // לפונט אין ₪, אז הסימן מצויר בפונט רגיל.
  function money(text) {
    var safe = String(text).replace(/[&<>"]/g, "");
    return "\u2066" + safe.replace(/₪/g, '<span class="tz-cur">₪</span>') + "\u2069";
  }
  function loadProducts() {
    if (!STORE || storeReady) return;
    STORE.products(GEM_PACKS.map(function (g) { return g.id; })).then(function (items) {
      (items || []).forEach(function (p) { GEM_PACKS.forEach(function (g) { if (g.id === p.id && p.price) g.shown = p.price; }); });
      storeReady = (items || []).length > 0;
      if (current === "shop" && shopTab === "gems") renderShop();
    }).catch(function () {});
  }
  function buyGems(g) {
    var note = $("tz-shop-note");
    if (!STORE) { S.haptic("no"); note.textContent = "קניית יהלומים זמינה באפליקציה לאייפון."; return; }
    if (buying) return;
    buying = true; S.haptic("tap");
    note.textContent = "פותח את ה-App Store…";
    STORE.buy(g.id).then(function (r) {
      buying = false;
      if (r && r.status === "ok") { credit(r); return; }
      note.textContent = r && r.status === "pending" ? "הקנייה מחכה לאישור. היהלומים יגיעו כשהיא תאושר." : "הקנייה בוטלה.";
    }).catch(function () {
      buying = false;
      note.textContent = storeReady ? "הקנייה לא הצליחה. אפשר לנסות שוב." : "החנות עוד לא מחוברת. נסו שוב מאוחר יותר.";
    });
  }
  // קנייה שהצליחה: מוסיפים יהלומים פעם אחת לכל עסקה, ורק אז מסמנים לחנות שהיא נמסרה.
  function credit(t) {
    if (!t || !t.transactionId) return;
    var g = GEM_PACKS.filter(function (x) { return x.id === t.productId; })[0];
    if (g && state.credited.indexOf(t.transactionId) < 0) {
      var got = state.bought ? g.gems : g.gems * 2;
      state.gems += got; state.bought = true;
      state.credited = [t.transactionId].concat(state.credited).slice(0, 200);
      save();
      S.play("win"); S.haptic("best");
      toast("+" + num(got) + " " + gemIcon() + " יהלומים!");
      if (current === "shop") { $("tz-shop-note").textContent = "+" + num(got) + " יהלומים! תודה."; renderShop(); }
      renderWallet();
    }
    STORE.finish(t.transactionId).catch(function () {});
  }
  if (STORE) {
    try { STORE.onTx(credit); } catch (e) {}
    STORE.pending().then(function (items) { (items || []).forEach(credit); }).catch(function () {});
  }
  Array.prototype.forEach.call(document.querySelectorAll(".tz-tab"), function (b) {
    b.addEventListener("click", function () { shopTab = b.getAttribute("data-tab"); confirmKey = ""; scene.skin = state.skin; $("tz-shop-note").textContent = ""; S.play("next"); S.haptic("tap"); renderShop(); });
  });
  $("tz-shop-back").addEventListener("click", function () { S.play("next"); S.haptic("tap"); goTitle(); });
  $("tz-wallet").addEventListener("click", function () { openShop("gems"); });
  $("tz-shop-btn").addEventListener("click", function () { openShop("skins"); });

  // ---------- פרסים יומיים: תיבה ומשימות ----------
  // התיבה נפתחת פעם ביום. ימים ברצף מגדילים את הפרס, ויום 7 נותן יהלומים. יום שמפספסים מחזיר ליום 1.
  var CHEST = [{ coins: 50 }, { coins: 70 }, { coins: 90 }, { coins: 110 }, { coins: 140 }, { coins: 180 }, { gems: 15 }];
  function chestReady() { return state.rDay !== today(); }
  function chestNext() { return state.rDay === dayShift(today(), -1) ? state.rStreak % 7 + 1 : 1; }
  function chestIcon(open) {
    return pix(open
      ? ["kkkkkkkkkkkk", "kBbbbbbbbbBk", ".kkkkkkkkkk.", "kywywyywywyk", "kyyyyyyyyyyk", "kbbbbkkbbbbk", "kbbbbyybbbbk", "kbBbbbbbbBbk", "kbbbbbbbbbbk", "kkkkkkkkkkkk"]
      : ["..kkkkkkkk..", ".kbbbbbbbbk.", "kbBbbbbbbBbk", "kbbbbbbbbbbk", "kyyyyyyyyyyk", "kbbbbkkbbbbk", "kbbbbyybbbbk", "kbBbbbbbbBbk", "kbbbbbbbbbbk", "kkkkkkkkkkkk"],
      { k: "#1a1c2c", b: "#ef7d57", B: "#b13e53", y: "#ffcd75", w: "#ffffff" });
  }
  function checkIcon() { return pix(["......kk", ".....kgk", "kk..kgk.", "kgkkgk..", ".kggk...", "..kk...."], { k: "#1a1c2c", g: "#a7f070" }); }
  function rewardHtml(r) { return '<span class="tz-reward">' + (r.gems ? gemIcon() : coinIcon()) + ltr("+" + num(r.gems || r.coins)) + "</span>"; }
  function giveReward(r) { if (r.gems) state.gems += r.gems; else state.coins += r.coins; }

  // שלוש משימות ביום, אותן משימות לכולם: קלה, בינונית, וקשה שנותנת יהלומים.
  function meterText(points) { return ltr(num(points * 10)) + " מ׳"; }
  var MISSIONS = [
    [
      { id: "rounds3", key: "rounds", goal: 3, coins: 40, text: "לשחק " + ltr(num(3)) + " סבבים" },
      { id: "daily", key: "daily", goal: 1, coins: 40, text: "לשחק את האתגר היומי" },
      { id: "help", key: "help", goal: 1, coins: 30, text: "להשתמש בכפתור עזר" },
      { id: "good5", key: "t3", goal: 5, coins: 40, text: ltr(num(5)) + " תירוצים לא שגרתיים ומעלה" }
    ], [
      { id: "far150", key: "far", goal: 150, coins: 60, m: true, text: "לברוח " + meterText(150) + " בסבב אחד" },
      { id: "t4x2", key: "t4", goal: 2, coins: 60, text: ltr(num(2)) + " תירוצים נדירים" },
      { id: "combo3", key: "combo", goal: 3, coins: 60, text: "קומבו של " + ltr(num(3)) + " ברצף" },
      { id: "total500", key: "total", goal: 500, coins: 60, m: true, text: "לברוח " + meterText(500) + " היום בסך הכול" },
      { id: "clean", key: "clean", goal: 1, coins: 60, text: "סבב שלם בלי שנגמר הזמן" }
    ], [
      { id: "far300", key: "far", goal: 300, gems: 3, m: true, text: "לברוח " + meterText(300) + " בסבב אחד" },
      { id: "t5", key: "t5", goal: 1, gems: 3, text: "תירוץ אחד נדיר ביותר" },
      { id: "combo5", key: "combo", goal: 5, gems: 3, text: "קומבו של " + ltr(num(5)) + " ברצף" }
    ]
  ];
  function todayMissions() {
    var t = today();
    if (state.mDay !== t) { state.mDay = t; state.mp = {}; state.mDone = []; }
    var r = E.rng((daySeed(t) ^ 0x5bd1e995) >>> 0);
    return MISSIONS.map(function (pool) { return pool[Math.floor(r() * pool.length)]; });
  }
  // max: שומרים את הגבוה ביותר (מרחק בסבב, קומבו). אחרת מוסיפים.
  function track(key, v, max) {
    todayMissions();
    var cur = state.mp[key] || 0;
    state.mp[key] = max ? Math.max(cur, v) : cur + v;
  }
  // משימות שהושלמו עכשיו: הפרס נכנס מיד.
  function checkMissions() {
    var out = [];
    todayMissions().forEach(function (m) {
      if (state.mDone.indexOf(m.id) < 0 && (state.mp[m.key] || 0) >= m.goal) { state.mDone.push(m.id); giveReward(m); out.push(m); }
    });
    return out;
  }

  var giftIv = null;
  function renderGiftBtn() {
    var b = $("tz-gift-btn"), ready = chestReady();
    b.innerHTML = chestIcon(!ready) + (ready ? '<span class="tz-dot">!</span>' : "");
    b.classList.toggle("tz-gift-ready", ready);
    b.setAttribute("aria-label", ready ? "פרס יומי מחכה לך" : "פרסים יומיים ומשימות");
  }
  function openGifts() {
    S.unlock(); S.play("next"); S.haptic("tap");
    renderGifts();
    $("tz-gift-sheet").hidden = false;
    clearInterval(giftIv);
    giftIv = setInterval(function () { if ($("tz-gift-sheet").hidden) { clearInterval(giftIv); return; } var n = $("tz-chest-wait"); if (n) n.textContent = num(untilMidnight()); }, 1000);
  }
  function closeGifts() { $("tz-gift-sheet").hidden = true; clearInterval(giftIv); S.haptic("tap"); renderGiftBtn(); renderWallet(); }
  function renderGifts() {
    var ready = chestReady(), next = ready ? chestNext() : state.rStreak;
    var days = $("tz-chest-days");
    days.innerHTML = "";
    CHEST.forEach(function (r, i) {
      var d = i + 1, cls = "tz-day" + (r.gems ? " tz-day-7" : "");
      if (d < next || (!ready && d === next)) cls += " tz-day-got";
      if (ready && d === next) cls += " tz-day-now";
      var c = el("div", cls);
      c.appendChild(el("span", "tz-day-n", "יום " + ltr(num(d))));
      c.insertAdjacentHTML("beforeend", (d < next || (!ready && d === next)) ? checkIcon() : (r.gems ? gemIcon() : coinIcon()));
      c.appendChild(el("span", "tz-day-amt", ltr(num(r.gems || r.coins))));
      days.appendChild(c);
    });
    var go = $("tz-chest-go"), wait = $("tz-chest-note");
    go.hidden = !ready;
    if (ready) { go.innerHTML = chestIcon(false) + "<span>לפתוח את התיבה</span>"; wait.innerHTML = next > 1 ? "רצף של " + ltr(num(next)) + " ימים! יום שמפספסים מתחיל מחדש." : "חוזרים כל יום, והפרס גדל. ביום 7: יהלומים!"; }
    else wait.innerHTML = 'התיבה הבאה בעוד <b id="tz-chest-wait">' + num(untilMidnight()) + "</b>";
    var list = $("tz-missions");
    list.innerHTML = "";
    todayMissions().forEach(function (m) {
      var have = Math.min(m.goal, state.mp[m.key] || 0), done = state.mDone.indexOf(m.id) >= 0;
      var row = el("div", "tz-mission" + (done ? " tz-mission-done" : "") + (m.gems ? " tz-mission-hard" : ""));
      var mid = el("div", "tz-mission-mid");
      mid.appendChild(el("span", "tz-mission-t"));
      mid.firstChild.innerHTML = m.text;
      var bar = el("span", "tz-mission-bar"), fill = el("i");
      fill.style.width = Math.round(have / m.goal * 100) + "%";
      bar.appendChild(fill);
      mid.appendChild(bar);
      row.appendChild(mid);
      var right = el("div", "tz-mission-end");
      right.innerHTML = done ? checkIcon() + '<span class="tz-mission-ok">בוצע</span>'
        : rewardHtml(m) + '<span class="tz-mission-of">' + (m.m ? ltr(num(have * 10) + "/" + num(m.goal * 10)) : ltr(num(have) + "/" + num(m.goal))) + "</span>";
      row.appendChild(right);
      list.appendChild(row);
    });
    fixZeros($("tz-gift-sheet"));
  }
  function claimChest() {
    if (!chestReady()) return;
    var d = chestNext(), r = CHEST[d - 1];
    state.rDay = today(); state.rStreak = d;
    giveReward(r); save();
    S.play("chest"); S.haptic("best");
    renderGifts(); renderWallet(); renderGiftBtn();
    var box = $("tz-chest-days").children[d - 1];
    if (box) pop(box, "tz-pop-big");
    toast("יום " + ltr(num(d)) + ": " + rewardHtml(r));
  }
  $("tz-gift-btn").addEventListener("click", openGifts);
  $("tz-chest-go").addEventListener("click", claimChest);
  $("tz-gift-close").addEventListener("click", closeGifts);
  $("tz-gift-sheet").addEventListener("click", function (e) { if (e.target === $("tz-gift-sheet")) closeGifts(); });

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
    gifts: function () { return { missions: todayMissions().map(function (m) { return m.id; }), mp: state.mp, mDone: state.mDone.slice(), rDay: state.rDay, rStreak: state.rStreak, ready: chestReady() }; },
    info: function () { return { coins: state.coins, gems: state.gems, owned: state.owned.slice(), wearing: state.skin, used: Object.keys(used), curSecs: curSecs, heat: heat, combo: combo, seed: roundSeed, duel: !!dueling, caught: caughtEarly, skin: scene.skin, learned: learnedCount, daily: daily, paused: paused, api: API, left: Math.max(0, deadline - Math.max(performance.now(), previewEnd)), phase: phase, idx: idx, score: score, q: q && { id: q.id, text: q.text, a: q.a }, results: results.map(function (r) { return { tier: r.tier, points: r.points }; }) }; }
  };
})();
