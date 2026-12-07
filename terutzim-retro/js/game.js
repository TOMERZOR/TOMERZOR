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
    rDay: "", rStreak: 0, mDay: "", mp: {}, mDone: [], bought: false,
    pid: "", nA: -1, nN: -1, vib: true, bestSent: 0, pSeason: "", pXp: 0, pGold: false, pFree: [], pPrem: [] }; }
  function load() {
    var s = blank();
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved && typeof saved === "object") Object.keys(s).forEach(function (k) { if (typeof saved[k] === typeof s[k]) s[k] = saved[k]; });
      if (!Array.isArray(s.recent)) s.recent = [];
      if (!Array.isArray(s.owned)) s.owned = [];
      if (!Array.isArray(s.credited)) s.credited = [];
      if (!Array.isArray(s.mDone)) s.mDone = [];
      if (!Array.isArray(s.pFree)) s.pFree = [];
      if (!Array.isArray(s.pPrem)) s.pPrem = [];
      s.pXp = Math.max(0, Math.floor(s.pXp) || 0);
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
  var screens = { home: $("tz-home"), play: $("tz-play"), results: $("tz-results") };
  var input = $("tz-input"), form = $("tz-form"), sayEl = $("tz-say"), banner = $("tz-banner");
  var scene = new SC.Scene(canvas, { reduced: reduced });
  function skinOk(who) { return SKINS.some(function (k) { return k.who === who && k.zone <= state.maxZone; }) || state.owned.indexOf(who) >= 0; }
  if (!skinOk(state.skin)) state.skin = "player";
  scene.skin = state.skin;
  var current = "home";

  // אייקונים מפיקסלים.
  var ICONS = {
    soundOn: ["....1.....", "...11..1..", "11111...1.", "11111.1.1.", "11111.1.1.", "11111.1.1.", "11111...1.", "...11..1..", "....1....."],
    soundOff: ["....1.....", "...11.....", "11111.1.1.", "11111.1.1.", "11111..1..", "11111.1.1.", "11111.1.1.", "...11.....", "....1....."],
    pause: ["..........", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".111..111.", ".........."],
    // שעון עצר וקלף ג'וקר (J), לכפתורי העזר.
    clock: ["...111....", "....1.....", "..11111.1.", ".1..1..1..", "1...1...1.", "1...111.1.", "1.......1.", ".1.....1..", "..11111..."],
    jester: ["111111111", "1.......1", "1..1111.1", "1....1..1", "1....1..1", "1....1..1", "1.1..1..1", "1..11...1", "1.......1", "111111111"],
    back: ["....1.....", "....11....", "1111111...", "11111111..", "1111111...", "....11....", "....1....."],
    gear: ["....1111....", ".11.1111.11.", ".1111111111.", "..11111111..", "1111....1111", "1111....1111", "1111....1111", "1111....1111", "..11111111..", ".1111111111.", ".11.1111.11.", "....1111...."],
    nav_board: ["1.111111.1", "1.111111.1", ".11111111.", "..111111..", "...1111...", "....11....", "....11....", "...1111...", "..111111.."],
    nav_profile: ["...1111...", "..111111..", "..111111..", "..111111..", "...1111...", "..........", ".11111111.", "1111111111", "1111111111"],
    nav_lobby: ["....11....", "...1111...", "..111111..", ".11111111.", "1111111111", ".11....11.", ".11.11.11.", ".11.11.11.", ".11111111."],
    nav_shop: ["...1111...", "..1....1..", "..1....1..", "1111111111", "1111111111", "1111111111", "1111111111", "1111111111", ".11111111."],
    nav_modes: ["...1111...", "111.11.111", "1........1", "1.1.1111.1", "1........1", "1.1.1111.1", "1........1", "1.1.1111.1", "1........1", "1111111111"],
    cal: [".1....1...", "11111111..", "1......1..", "11111111..", "1.1.1.11..", "11111111..", "1.1.1.11..", "11111111..", ".........."],
    duel: ["1.......1.", ".1.....1..", "..1...1...", "...1.1....", "....1.....", "...1.1....", "..1...1...", "11.....11.", "11.....11."],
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
  // the pixel font draws 0 as a letter O, so in right-to-left text "2,OOO" would flip to "OOO,2": keep such numbers left-to-right
  function num(n) { var s = String(typeof n === "number" ? n.toLocaleString("he-IL") : n).replace(/0/g, "O"); return s.indexOf(",") >= 0 ? ltr(s) : s; }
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
    // גובה פס האדמה בתמונה, כדי שהדמות הגדולה בבית תעמוד עליו.
    app.style.setProperty("--gnd", Math.round((scene.H - scene.groundY()) * scene.scale) + "px");
  }
  function show(name) {
    current = name;
    Object.keys(screens).forEach(function (k) { screens[k].hidden = k !== name; });
    if (name !== "home") { stopSlide(); canvas.style.transition = crt.style.transition = "none"; canvas.style.transform = ""; crt.style.transform = ""; }
    layout();
    if (name === "home") placePages(false);
  }
  function setStage(n) { scene.setStage(n); app.style.setProperty("--earth", scene.earthColor()); }

  // ---------- הגדרות ----------
  // בבית יש רק כפתור הגדרות, ובתוכו מתגים עם הסבר. במשחק נשארים הפסקה וצלילים.
  function setSwitch(b, on) {
    b.classList.toggle("tz-on", on); b.setAttribute("aria-checked", String(on));
    b.innerHTML = "<i></i><span>" + (on ? "פועל" : "כבוי") + "</span>";
  }
  function renderToggles() {
    var m = $("tz-mute2");
    m.innerHTML = icon(state.mute ? "soundOff" : "soundOn"); m.classList.toggle("tz-off", state.mute); m.setAttribute("aria-pressed", String(!state.mute));
    $("tz-pause").innerHTML = icon("pause");
    $("tz-settings-btn").innerHTML = icon("gear");
    $("tz-pass-back").innerHTML = icon("back");
    setSwitch($("tz-mute"), !state.mute); setSwitch($("tz-crt-btn"), state.crt); setSwitch($("tz-vib"), state.vib);
    app.classList.toggle("tz-nocrt", !state.crt);
    S.setMuted(state.mute);
  }
  // רטט: אפשר לכבות בהגדרות.
  var rawHaptic = S.haptic;
  S.haptic = function (kind) { if (state.vib) rawHaptic(kind); };
  function toggleMute() { state.mute = !state.mute; save(); renderToggles(); S.haptic("tap"); if (!state.mute) { S.unlock(); S.play("ok"); } }
  $("tz-mute").addEventListener("click", toggleMute);
  $("tz-mute2").addEventListener("click", function () { toggleMute(); if (phase !== "idle" && !paused) focusInput(); });
  $("tz-crt-btn").addEventListener("click", function () { state.crt = !state.crt; save(); renderToggles(); S.haptic("tap"); });

  // ---------- הבית ----------
  function goHome(name) {
    stopTimer(); clearPending(); phase = "idle"; judgeToken++;
    paused = false; $("tz-pause-sheet").hidden = true;
    renderSkin();
    if (!state.gift) { state.gift = true; state.coins += GIFT; save(); later(function () { toast("מתנה: " + num(GIFT) + " " + coinIcon() + " מטבעות לכפתורי העזר!"); S.play("coin"); }, 600); }
    renderWallet();
    setStage(2);
    scene.setMode("lobby");
    if (name) page = Math.max(0, PAGES.indexOf(name));
    dragX = 0;
    show("home");
    onPage();
    warmPages();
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
    dailyIv = setInterval(function () { if (current === "home") tick(); else clearInterval(dailyIv); }, 1000);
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
      if (current === "home") showEod(r.text, t.text.slice(0, 60));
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
    var fromHome = current === "home", fromLobby = fromHome && PAGES[page] === "lobby";
    // התמונה של שמי הבית נלקחת לפני שהסצנה מציירת את מסך המשחק, כדי שלא תהיה בה עוד דמות.
    var snap = fromLobby && !reduced ? snapSky() : null;
    scene.setMode("ask");
    showZone(false);
    show("play");
    S.play("next");
    // המיקוד חייב לקרות בתוך הלחיצה, אחרת המקלדת של האייפון לא נפתחת.
    // מסך המשחק מתייצב מעל המקלדת עוד לפני שהיא עולה, כך ששום דבר לא קופץ.
    input.value = ""; focusInput();
    nextQuestion();
    if (fromHome) morphIn(fromLobby, snap);
    else if (!reduced) pop(screens.play, "tz-play-in");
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
    // הג׳וקר וה-+10 הם פעם אחת לכל משחק (used מתאפס רק בתחילת סבב). הפרסומת אחרי זה: פעם אחת לכל כפתור בכל שאלה.
    adUsed = {};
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
    if (adBusy) return;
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
  $("tz-quit").addEventListener("click", function () { S.play("next"); S.haptic("tap"); goHome(); });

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
  helpBtn.joker.innerHTML = icon("jester") + "<span>ג´וקר</span>" + '<i class="tz-cost"></i>';
  helpBtn.time.innerHTML = icon("clock") + '<span dir="ltr">+' + num(HELP_SECS) + "</span>" + '<i class="tz-cost"></i>';
  // כל כפתור עזר עובד פעם אחת בכל משחק (במטבעות). רק אחרי שהשתמשת בו במשחק הזה אפשר לראות פרסומת
  // ולקבל אותו שוב בחינם, פעם אחת לכל כפתור בכל שאלה. באתר אין פרסומות, אז שם הכפתור נסגר עד המשחק הבא.
  var ADS = window.TRNative && window.TRNative.ads, adUsed = {}, adBusy = false;
  function adFor(h) { return !!ADS && !adUsed[h] && !!used[h]; }
  function renderHelp() {
    Object.keys(helpBtn).forEach(function (h) {
      var b = helpBtn[h], ad = adFor(h), cost = b.querySelector(".tz-cost");
      b.disabled = !!used[h] && !ad;
      b.classList.toggle("tz-poor", !ad && state.coins < HELP_COST[h]);
      b.classList.toggle("tz-ad", ad);
      cost.innerHTML = ad ? '<span class="tz-ad-ic"></span>פרסומת' : coinIcon() + num(HELP_COST[h]);
      b.setAttribute("aria-label", b.getAttribute("aria-label").replace(/ · .*$/, "") + (ad ? " · בצפייה בפרסומת" : " · " + HELP_COST[h] + " מטבעות"));
    });
  }
  function useHelp(h) {
    if (paused || adBusy || phase !== "ask") { S.haptic("no"); return; }
    if (adFor(h)) { watchAd(h); return; }
    if (used[h]) { S.haptic("no"); return; }
    if (state.coins < HELP_COST[h]) {
      S.play("no"); S.haptic("no");
      say("אין מספיק מטבעות.", "tz-say-bad");
      pop(helpBtn[h], "tz-pop");
      focusInput();
      return;
    }
    state.coins -= HELP_COST[h]; save();
    S.play("coin");
    renderWallet();
    used[h] = true;
    var done = h === "joker" ? joker() : moreTime();
    if (!done) { used[h] = false; state.coins += HELP_COST[h]; save(); renderWallet(); S.haptic("no"); return; }
    track("help", 1);
    S.haptic("tap");
    renderHelp();
    focusInput();
  }
  // השעון עוצר בזמן הפרסומת וממשיך מאותה נקודה.
  function watchAd(h) {
    adBusy = true;
    var t0 = performance.now(), token = judgeToken;
    stopTimer(); input.blur(); kbClose();
    say("פרסומת קצרה, והעזרה בחינם…");
    function back(r) {
      adBusy = false;
      var d = performance.now() - t0;
      deadline += d; previewEnd += d;
      if (phase !== "ask" || token !== judgeToken) return;
      if (r && r.status === "rewarded") {
        adUsed[h] = true; used[h] = true;
        track("help", 1);
        S.haptic("tap");
        if (h === "joker") joker(); else moreTime();
      } else say(r && r.status === "closed" ? "הפרסומת נסגרה לפני הסוף." : "אין פרסומת כרגע. נסו שוב עוד מעט.", "tz-say-bad");
      renderHelp();
      if (phase === "ask") { startTimer(); focusInput(); }
    }
    ADS.showRewarded().then(back).catch(function () { back(null); });
  }
  // ג'וקר: מכניס תירוץ מהמאגר של הבקשה הזו. הרמה אקראית, ותירוץ נדיר יוצא לעיתים רחוקות.
  var JOKER_ODDS = [0, 40, 28, 18, 10, 4];
  function joker() {
    var byTier = {}, tot = 0, tiers = [];
    q.a.forEach(function (r) { (byTier[r[1]] = byTier[r[1]] || []).push(r[0]); });
    Object.keys(byTier).forEach(function (t) { if (JOKER_ODDS[t]) { tiers.push(+t); tot += JOKER_ODDS[t]; } });
    if (!tot) return false;
    var x = Math.random() * tot, tier = tiers[tiers.length - 1];
    for (var i = 0; i < tiers.length; i++) { x -= JOKER_ODDS[tiers[i]]; if (x < 0) { tier = tiers[i]; break; } }
    var text = pick(byTier[tier]);
    input.value = text;
    say("ג´וקר!", "tz-say-good");
    decide(text, false);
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
    // כרטיס עונה: XP לפי המרחק.
    var lv0 = passLevel(), xp = 10 + Math.round(score / 10);
    state.pXp += xp;
    var lv1 = passLevel();
    save();
    // טבלת המובילים.
    if (daily) postScore("day", score);
    if (state.best > state.bestSent) { var b = state.best; postScore("best", b, function () { state.bestSent = Math.max(state.bestSent, b); save(); }); }
    if (lv1 > lv0) setTimeout(function () { toast("כרטיס עונה: רמה " + ltr(num(lv1)) + "! יש פרס בחנות."); S.play("coin"); }, 900);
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
    cl.appendChild(el("span", "tz-res-coins-t", "מטבעות" + (extra.length ? " (" + extra.join(" · ") + ")" : "") + " · יש לך " + num(state.coins) + " · " + ltr("+" + num(xp) + " XP")));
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
  $("tz-back-home").addEventListener("click", function () { S.play("next"); S.haptic("tap"); goHome(); });

  // ---------- ארנק ----------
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
  // הארנק בחנות ובכרטיס העונה, והמטבעות בזמן המשחק. כשהסכום עולה, הוא קופץ לרגע.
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
    $("tz-hud-coins").innerHTML = coinIcon() + "<b>" + num(state.coins) + "</b>";
  }
  var toastTimer = null;
  function toast(html) {
    var t = $("tz-toast");
    t.innerHTML = html; t.hidden = false; pop(t, "tz-toast-in");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2400);
  }
  // גלילה רכה שלנו (אותה תנועה בכל דפדפן).
  function ease(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function smoothScroll(box, top, ms) {
    var from = box.scrollTop, d = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, top)) - from, t0 = performance.now();
    if (reduced || Math.abs(d) < 2) { box.scrollTop = from + d; return; }
    (function step(now) {
      var k = Math.min(1, (now - t0) / ms);
      box.scrollTop = from + d * ease(k);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  function goSection(id) {
    var box = $("tz-shop-scroll"), sec = $(id);
    smoothScroll(box, sec.offsetTop - 6, 700);
    setTimeout(function () { pop(sec, "tz-flash"); }, 650);
  }
  function drawSprite(cv, who) {
    var src = SC.sprite(who, 0, false);
    cv.width = src.width; cv.height = src.height;
    var g = cv.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(src, 0, 0);
  }

  // ---------- עמודי הבית ----------
  // חמישה עמודים בשורה (משמאל לימין במסך): מובילים, משימות, בית, חנות, פרופיל (הכי בימין). מחליקים ביניהם או לוחצים בסרגל.
  var PAGES = ["board", "modes", "lobby", "shop", "profile"], LOBBY = 2, page = LOBBY, dragX = 0;
  var pagesEl = $("tz-pages"), navBtns = Array.prototype.slice.call(document.querySelectorAll(".tz-nav-btn"));
  function pageW() { return screens.home.clientWidth || app.clientWidth || 360; }
  var pagesX = null, slide = null, pageEls = Array.prototype.slice.call(pagesEl.children);
  function markNav() {
    navBtns.forEach(function (b, i) { var on = i === page; b.classList.toggle("tz-nav-on", on); b.setAttribute("aria-current", on ? "page" : "false"); });
  }
  // מזיז את כל העמודים, ואת השמיים של הבית יחד עם עמוד הבית.
  function setX(x) {
    pagesX = x;
    var lx = x + LOBBY * pageW();
    pagesEl.style.transform = "translate3d(" + x + "px,0,0)";
    canvas.style.transform = "translateX(-50%) translateX(" + lx + "px)";
    crt.style.transform = "translateX(" + lx + "px)";
  }
  function placePages(anim, after) {
    var to = -page * pageW() + dragX;
    pagesEl.style.transition = canvas.style.transition = crt.style.transition = "none";
    markNav();
    if (!anim || reduced || pagesX == null || Math.abs(to - pagesX) < 1) { stopSlide(); setX(to); if (after) after(); return; }
    startSlide(to, after);
  }
  // ההחלקה זזה פריים אחרי פריים מכאן, ולא כמעבר של CSS. מעבר של CSS באייפון מתחיל לספור זמן מיד,
  // אבל הציור של העמוד החדש לוקח רגע, אז ההתחלה שלו "נבלעה" והעמוד הופיע כבר כמעט במקום: זו הייתה התקיעה.
  // כאן כל פריים מתקדם לכל היותר בפריים אחד, גם אם הוא הגיע באיחור, כך שרואים את כל התנועה מההתחלה.
  // בלי טשטוש: הוא חייב לצייר מחדש עמודים שלמים בכל פריים, וזה בדיוק מה שגרם לגמגום בטלפון.
  // after: עבודה שמחכה לסוף ההחלקה (רענון של עמוד שכבר צויר פעם), כדי שהיא לא תעצור את התנועה.
  function startSlide(to, after) {
    stopSlide();
    var w = pageW(), from = pagesX, dist = to - from, span = Math.abs(dist) / w;
    var dur = 230 + 130 * Math.min(1, span) + 45 * Math.max(0, Math.min(3, span - 1));
    var t = 0, last = null;
    var s = slide = { raf: 0, after: after || null, page: page };
    // בזמן ההחלקה השמיים של הבית לא מצוירים מחדש: חצי שנייה בלי תזוזה של עננים לא רואים,
    // אבל כל פריים פנוי הולך לתנועה עצמה.
    scene.stop();
    function step(now) {
      if (slide !== s) return;
      var dt = last == null ? 0 : Math.min(now - last, 20);
      last = now; t += dt;
      var p = Math.min(1, t / dur);
      setX(from + dist * (1 - Math.pow(1 - p, 3)));
      if (p < 1) { s.raf = requestAnimationFrame(step); return; }
      slide = null;
      if (!document.hidden) scene.start();
      if (s.after) s.after();
    }
    s.raf = requestAnimationFrame(step);
  }
  // עצירה באמצע: אם עדיין באותו עמוד (למשל גרירה), הרענון שחיכה נעשה עכשיו. אם כבר עוברים לעמוד אחר,
  // מוותרים עליו ומסמנים שהעמוד ההוא יצויר מחדש לפני הביקור הבא.
  function stopSlide() {
    if (!slide) return;
    var s = slide; slide = null;
    cancelAnimationFrame(s.raf);
    if (!document.hidden) scene.start();
    if (!s.after) return;
    if (s.page === page) s.after(); else drawn[PAGES[s.page]] = false;
  }
  // מעבר לעמוד אחר (בכפתור או בהחלקה). עמוד שעוד לא צויר אף פעם מצויר לפני ההחלקה, כדי שלא יחליק פנימה ריק.
  // עמוד שכבר צויר מחליק כמו שהוא, ומתעדכן רק כשההחלקה נגמרת: הציור מחדש (בעיקר החנות) לקח את הרגע
  // הראשון של התנועה, וזה מה שהרגיש כמו תקיעה.
  var drawn = { lobby: true };
  function goPage() {
    markNav();
    if (!drawn[PAGES[page]]) { onPage(); void pagesEl.offsetWidth; placePages(true); }
    else placePages(true, onPage);
  }
  // פעם אחת אחרי הפתיחה, כשהטלפון פנוי: מציירים את החנות, הפרופיל והמשימות מראש. הביקור הראשון בכל עמוד
  // היה כבד (פריסה ועיצוב טקסט של כל העמוד בפעם הראשונה), ועכשיו העבודה הזאת נעשית בזמן שעוד מסתכלים על הבית.
  var warmed = false;
  function warmPages() {
    if (warmed) return;
    warmed = true;
    var jobs = [["shop", renderShop], ["profile", renderProfile], ["modes", renderModes]];
    var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 120); };
    (function next() {
      if (!jobs.length) return;
      idle(function () {
        var job = jobs.shift();
        // עמוד שכבר פתוח מצויר בלאו הכי; ובזמן משחק לא נוגעים בבית.
        if (current === "home" && PAGES[page] !== job[0]) {
          try { job[1](); drawn[job[0]] = true; void pagesEl.offsetHeight; } catch (e) {}
        }
        setTimeout(next, 60);
      }, { timeout: 1500 });
    })();
  }
  function setPage(name, anim) {
    var i = PAGES.indexOf(name);
    if (i < 0) return;
    var changed = i !== page;
    page = i; dragX = 0;
    if (!changed || anim === false || reduced) { placePages(anim !== false); if (changed) onPage(); return; }
    goPage();
  }
  function onPage() {
    var name = PAGES[page];
    drawn[name] = true;
    if (name === "shop") renderShop();
    else if (name === "profile") renderProfile();
    else if (name === "board") loadBoard();
    else if (name === "modes") renderModes();
    else renderLobby();
    renderNav();
  }
  navBtns.forEach(function (b) {
    // בחנות הסימן הוא "!" בפינה של האריח, והוא קופץ יחד איתו.
    var shop = b.getAttribute("data-go") === "shop";
    b.innerHTML = '<i class="tz-nav-ic">' + icon("nav_" + b.getAttribute("data-go")) + (shop ? '<b class="tz-dot tz-bang" hidden>' + pix(["w", "w", "w", ".", "w"], { w: "#ffffff" }) + "</b>" : "") + "</i>" +
      b.innerHTML.replace("<i></i>", "") + (shop ? "" : '<b class="tz-dot" hidden></b>');
    b.addEventListener("click", function () { S.unlock(); S.play("next"); S.haptic("tap"); setPage(b.getAttribute("data-go")); });
  });
  // "!" על החנות רק כשהפרס היומי מחכה (פרסים של כרטיס העונה מסומנים על הכרטיס עצמו, לא כאן).
  function renderNav() {
    var gift = chestReady();
    navBtns[3].querySelector(".tz-dot").hidden = !gift;
    navBtns[3].setAttribute("aria-label", gift ? "חנות, יש מתנה בחינם" : "חנות");
  }
  // החלקה: אחרי 12 פיקסלים לצד (ולא למטה) העמודים נגררים עם האצבע.
  var sw = null, swipedAt = 0;
  pagesEl.addEventListener("pointerdown", function (e) {
    if (current !== "home" || e.button > 0 || (e.target.closest && e.target.closest("[data-noswipe]"))) return;
    sw = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, t: performance.now() };
  });
  pagesEl.addEventListener("pointermove", function (e) {
    if (!sw || e.pointerId !== sw.id) return;
    var dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.on) {
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        sw.on = true; sw.x = e.clientX; sw.t = performance.now();
        try { pagesEl.setPointerCapture(e.pointerId); } catch (er) {}
      } else if (Math.abs(dy) > 12) sw = null;
      return;
    }
    if ((page === 0 && dx > 0) || (page === PAGES.length - 1 && dx < 0)) dx *= 0.3;
    dragX = dx; placePages(false);
  });
  function swipeEnd() {
    if (!sw) return;
    var was = sw; sw = null;
    if (!was.on) return;
    swipedAt = performance.now();
    var w = pageW(), v = dragX / Math.max(1, performance.now() - was.t), go = page;
    if (dragX < -w * 0.22 || (dragX < -30 && v < -0.45)) go = page + 1;
    else if (dragX > w * 0.22 || (dragX > 30 && v > 0.45)) go = page - 1;
    go = Math.max(0, Math.min(PAGES.length - 1, go));
    var changed = go !== page;
    page = go; dragX = 0;
    if (!changed) { placePages(true); return; }
    S.haptic("tap");
    goPage();
  }
  pagesEl.addEventListener("pointerup", swipeEnd);
  pagesEl.addEventListener("pointercancel", swipeEnd);
  // לחיצה שהיא בעצם סוף של החלקה לא מפעילה כפתור.
  pagesEl.addEventListener("click", function (e) { if (performance.now() - swipedAt < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
  window.addEventListener("resize", function () { if (current === "home") placePages(false); });

  // ---------- בית ----------
  function renderLobby() {
    drawSprite($("tz-hero-pic"), state.skin);
    $("tz-best").textContent = state.rounds ? "השיא שלך: " + meters(state.best) : "";
    renderDaily();
  }
  // מעבר מהבית למשחק: הכפתורים והסרגל יוצאים, המצלמה מתרחקת והדמות הגדולה מתכווצת אל המקום שלה במסלול.
  // תמונה של השמיים של הבית, שמתחלפת לאט בשמיים של המסלול.
  function snapSky() {
    try {
      var c = document.createElement("canvas"), r = canvas.getBoundingClientRect(), a = app.getBoundingClientRect();
      c.width = canvas.width; c.height = canvas.height;
      c.getContext("2d").drawImage(canvas, 0, 0);
      c.className = "tz-snap";
      c.style.left = (r.left - a.left) + "px"; c.style.top = (r.top - a.top) + "px";
      c.style.width = r.width + "px"; c.style.height = r.height + "px";
      return c;
    } catch (e) { return null; }
  }
  // הכול זז לפי שעון אחד שמתקדם בכל ציור לכל היותר ב-20 מ״ש: באייפון הציורים הראשונים אחרי הלחיצה כבדים
  // (המקלדת, מסך המשחק), ושעון רגיל היה מדלג על תחילת התנועה ונראה כמו קפיצה.
  function morphIn(fromLobby, snap) {
    var home = screens.home, play = screens.play;
    home.hidden = false;
    home.classList.add("tz-morph");
    if (snap) app.insertBefore(snap, crt);
    var ups = [].slice.call(home.querySelectorAll(".tz-topbar, .tz-logo"));
    var downs = [].slice.call(home.querySelectorAll(".tz-lobby-ground, .tz-nav"));
    var hud = [].slice.call(play.querySelectorAll(".tz-hud")), fades = [].slice.call(play.querySelectorAll(".tz-panel, #tz-zone"));
    var hero = $("tz-hero-pic"), fly = null, a0 = app.getBoundingClientRect(), from = null;
    if (fromLobby) {
      var r = hero.getBoundingClientRect();
      fly = document.createElement("canvas"); fly.className = "tz-fly";
      drawSprite(fly, state.skin);
      from = { x: r.left - a0.left, y: r.top - a0.top, w: r.width, h: r.height };
      app.appendChild(fly);
      hero.style.visibility = "hidden";
      scene.player.hidden = true;
    }
    function target() {
      var a = app.getBoundingClientRect(), cw = parseFloat(canvas.style.width) || a.width, b = scene.playerBox();
      return { x: (a.width - cw) / 2 + b.x, y: b.y, w: b.w, h: b.h, ox: b.x + b.w / 2, oy: b.y + b.h };
    }
    function part(t, start, dur) { return Math.max(0, Math.min(1, (t - start) / dur)); }
    function out(k) { return 1 - Math.pow(1 - k, 3); }
    var END = reduced ? 0 : 640, t = 0, last = null;
    function frame(now) {
      if (last != null) t += Math.min(20, Math.max(0, now - last));
      last = now;
      var to = target();
      // חלקי הבית יוצאים מהר ובהתחלה חדה (הלוגו למעלה, הכפתורים והסרגל למטה), כך שהמקלדת לא עולה מעליהם.
      var pe = out(part(t, 0, 260));
      ups.forEach(function (n) { n.style.transform = "translateY(" + (-120 * pe).toFixed(1) + "%)"; n.style.opacity = String(1 - pe); });
      downs.forEach(function (n) { n.style.transform = "translateY(" + (120 * pe).toFixed(1) + "%)"; n.style.opacity = String(1 - pe); });
      if (!fromLobby) home.style.opacity = String(1 - pe);
      // השמיים של הבית נמסים לאט לתוך השמיים של המסלול, והמצלמה מתרחקת.
      var ps = ease(part(t, 40, 460));
      if (snap) { snap.style.opacity = String(1 - ps); snap.style.transform = "scale(" + (1 - 0.06 * ps).toFixed(4) + ")"; }
      // הדמות מתחילה לזוז כבר בציור הראשון ומאטה רק כשהיא נוחתת במקום שלה.
      var pf = out(part(t, 0, END));
      canvas.style.transition = "none";
      canvas.style.transformOrigin = to.ox + "px " + to.oy + "px";
      canvas.style.transform = "translateX(-50%) scale(" + (1 + 0.3 * (1 - pf)).toFixed(4) + ")";
      if (fly) {
        fly.style.left = (from.x + (to.x - from.x) * pf).toFixed(1) + "px";
        fly.style.top = (from.y + (to.y - from.y) * pf).toFixed(1) + "px";
        fly.style.width = (from.w + (to.w - from.w) * pf).toFixed(1) + "px";
        fly.style.height = (from.h + (to.h - from.h) * pf).toFixed(1) + "px";
      }
      // השאלה ושדה ההקלדה ממלאים את המקום שהכפתורים פינו, ואחריהם הסרגל העליון יורד.
      var ph = out(part(t, 240, 340)), pp = part(t, 80, 300);
      hud.forEach(function (n) { n.style.transform = "translateY(" + (-130 * (1 - ph)).toFixed(1) + "%)"; n.style.opacity = String(ph); });
      fades.forEach(function (n) { n.style.opacity = String(pp); });
      if (t < END && current === "play") { requestAnimationFrame(frame); return; }
      canvas.style.transform = ""; canvas.style.transformOrigin = "";
      ups.concat(downs, hud, fades).forEach(function (n) { n.style.transform = ""; n.style.opacity = ""; });
      home.style.opacity = "";
      if (fly) fly.remove();
      if (snap) snap.remove();
      hero.style.visibility = "";
      scene.player.hidden = false; scene.draw();
      home.classList.remove("tz-morph");
      if (current !== "home") home.hidden = true;
    }
    frame(performance.now());
  }

  // ---------- הגדרות ----------
  function openSettings() { S.unlock(); S.play("next"); S.haptic("tap"); renderToggles(); $("tz-settings").hidden = false; }
  $("tz-settings-btn").addEventListener("click", openSettings);
  $("tz-settings-close").addEventListener("click", function () { S.haptic("tap"); $("tz-settings").hidden = true; });
  $("tz-settings").addEventListener("click", function (e) { if (e.target === $("tz-settings")) $("tz-settings").hidden = true; });
  $("tz-vib").addEventListener("click", function () { state.vib = !state.vib; save(); renderToggles(); S.haptic("tap"); });
  $("tz-set-how").addEventListener("click", function () { $("tz-settings").hidden = true; S.play("next"); openSheet(false); });

  // ---------- תיבה יומית ----------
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
  function rewardHtml(r) {
    if (r.skin) return '<span class="tz-reward">' + SC.CHARS[r.skin].name + "</span>";
    return '<span class="tz-reward">' + (r.gems ? gemIcon() : coinIcon()) + ltr("+" + num(r.gems || r.coins)) + "</span>";
  }
  function giveReward(r) {
    if (r.skin) { if (state.owned.indexOf(r.skin) < 0) state.owned.push(r.skin); }
    else if (r.gems) state.gems += r.gems; else state.coins += r.coins;
  }
  var chestIv = null;
  function renderChestCard() {
    var c = $("tz-chest-card"), ready = chestReady(), d = ready ? chestNext() : state.rStreak, dots = "";
    for (var i = 1; i <= 7; i++) dots += '<i class="' + (i < d || (!ready && i === d) ? "on" : i === d ? "now" : "") + '"></i>';
    c.classList.toggle("tz-chest-ready", ready);
    c.innerHTML = (ready ? '<b class="tz-dot tz-bang tz-cc-bang">' + pix(["w", "w", "w", ".", "w"], { w: "#ffffff" }) + "</b>" : "") +
      '<span class="tz-cc-ic">' + chestIcon(!ready) + "</span>" +
      '<span class="tz-cc-mid"><b>פרס יומי</b><span class="tz-cc-dots">' + dots + "</span></span>" +
      '<span class="tz-cc-go">' + (ready ? "לפתוח!" : '<small>הבא בעוד</small><span id="tz-cc-wait">' + num(untilMidnight()) + "</span>") + "</span>";
    clearInterval(chestIv);
    if (!ready) chestIv = setInterval(function () {
      var n = $("tz-cc-wait");
      if (!n || current !== "home") { clearInterval(chestIv); return; }
      if (chestReady()) { renderChestCard(); renderNav(); return; }
      n.textContent = num(untilMidnight());
    }, 1000);
  }
  var chestOpened = false;
  function openChest() {
    if (!chestReady()) { S.haptic("no"); toast("התיבה הבאה בעוד " + num(untilMidnight())); return; }
    S.unlock(); S.play("next"); S.haptic("tap");
    var d = chestNext(), dots = "";
    for (var i = 1; i <= 7; i++) dots += '<i class="' + (i < d ? "on" : i === d ? "now" : "") + (i === 7 ? " gem" : "") + '"></i>';
    $("tz-chest-h").textContent = "יום " + d + " מתוך 7";
    fixZeros($("tz-chest-h"));
    $("tz-chest-big").innerHTML = chestIcon(false);
    $("tz-chest-big").className = "tz-chest-big";
    $("tz-chest-prize").hidden = true;
    $("tz-chest-dots").innerHTML = dots;
    $("tz-chest-go").textContent = "לפתוח";
    chestOpened = false;
    $("tz-chest-sheet").hidden = false;
  }
  function claimChest() {
    if (chestOpened || !chestReady()) { $("tz-chest-sheet").hidden = true; renderShop(); renderNav(); return; }
    chestOpened = true;
    var d = chestNext(), r = CHEST[d - 1], big = $("tz-chest-big");
    state.rDay = today(); state.rStreak = d;
    giveReward(r); save();
    $("tz-chest-go").disabled = true;
    big.classList.add("tz-chest-shake");
    S.haptic("tap");
    setTimeout(function () {
      big.classList.remove("tz-chest-shake");
      big.innerHTML = chestIcon(true);
      var prize = $("tz-chest-prize");
      prize.innerHTML = (r.gems ? gemIcon() : coinIcon()) + "<b>" + ltr("+" + num(r.gems || r.coins)) + "</b>";
      prize.hidden = false; pop(prize, "tz-pop-big");
      S.play("chest"); S.haptic("best");
      renderWallet();
      $("tz-chest-go").textContent = "מעולה!";
      $("tz-chest-go").disabled = false;
    }, reduced ? 0 : 750);
  }
  $("tz-chest-card").addEventListener("click", openChest);
  $("tz-chest-go").addEventListener("click", claimChest);

  // ---------- משימות היום ----------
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
  function renderMissions() {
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
    fixZeros(list);
  }

  // ---------- עמוד משימות ----------
  // מתחילים לשחק רק מהבית. כאן: משימות היום, התירוץ של היום והסבר על דו-קרב.
  function modeCard(node, ic, title, sub, cls) {
    node.className = "tz-mode" + (cls ? " " + cls : "");
    node.innerHTML = '<i class="tz-mode-ic">' + icon(ic) + '</i><span class="tz-mode-mid"><b>' + title + "</b><small>" + sub + "</small></span>";
  }
  function renderModes() {
    modeCard($("tz-mode-duel"), "duel", "דו-קרב עם חבר", "אחרי משחק חופשי לוחצים ״שיתוף״, והחבר מקבל את אותן 7 בקשות", "tz-mode-info");
    renderMissions();
    renderEod();
  }

  // ---------- כרטיס עונה ----------
  // עונה = חודש. משחקים וצוברים נקודות ניסיון (XP); כל 100 הן רמה. במסלול החינמי יש פרס בכל רמה, ומי שקונה את
  // המסלול המוזהב (ביהלומים) מקבל גם את השורה השנייה: יותר מטבעות, יהלומים ושתי דמויות שאין בחנות.
  var PASS_LEVELS = 30, PASS_XP = 100, PASS_PRICE = 400;
  var PASS = [];
  for (var pl = 1; pl <= PASS_LEVELS; pl++) PASS.push({
    lv: pl,
    free: pl % 5 === 0 ? { gems: 5 } : { coins: pl % 2 ? 20 : 40 },
    gold: pl === 15 ? { skin: "samurai" } : pl === 30 ? { skin: "vampire" } : pl % 5 === 0 ? { gems: 25 } : { coins: 60 + pl * 5 }
  });
  var PASS_WORTH = PASS.reduce(function (s, p) { if (p.gold.coins) s.coins += p.gold.coins; if (p.gold.gems) s.gems += p.gold.gems; return s; }, { coins: 0, gems: 0 });
  function seasonId() { return today().slice(0, 7); }
  function seasonLeft() { var t = today(), p = t.split("-"); var end = Date.UTC(+p[0], +p[1], 1); return Math.max(1, Math.round((end - dayUtc(t)) / 864e5)); }
  function passSync() {
    if (state.pSeason !== seasonId()) { state.pSeason = seasonId(); state.pXp = 0; state.pGold = false; state.pFree = []; state.pPrem = []; }
  }
  function passLevel() { passSync(); return Math.min(PASS_LEVELS, Math.floor(state.pXp / PASS_XP)); }
  function passClaimable() {
    var lv = passLevel(), n = 0;
    PASS.forEach(function (p) { if (p.lv <= lv) { if (state.pFree.indexOf(p.lv) < 0) n++; if (state.pGold && state.pPrem.indexOf(p.lv) < 0) n++; } });
    return n;
  }
  function crownIcon() { return pix(["k...kk...k", "yk.kyyk.ky", "yykyyyykyy", "yyyyyyyyyy", "yryyrryyry", "yyyyyyyyyy", "aaaaaaaaaa"], { k: "#1a1c2c", y: "#ffcd75", r: "#b13e53", a: "#e09a4a" }); }
  function lockIcon() { return pix(["..kkkk..", ".k....k.", ".k....k.", "kyyyyyyk", "kyykkyyk", "kyykkyyk", "kyyyyyyk", "kkkkkkkk"], { k: "#1a1c2c", y: "#ffcd75" }); }
  function renderPassCard() {
    var c = $("tz-pass-card"), lv = passLevel(), into = state.pXp - lv * PASS_XP, n = passClaimable();
    c.innerHTML = '<span class="tz-pc-ic">' + crownIcon() + "</span>" +
      '<span class="tz-pc-mid"><b>כרטיס עונה · רמה ' + ltr(num(lv)) + "</b>" +
      '<span class="tz-pc-bar"><i style="width:' + (lv >= PASS_LEVELS ? 100 : Math.round(into / PASS_XP * 100)) + '%"></i></span>' +
      "<small>" + (n ? ltr(num(n)) + " פרסים מחכים לך" : "העונה נגמרת בעוד " + ltr(num(seasonLeft())) + " ימים") + "</small></span>" +
      '<span class="tz-pc-go">' + (state.pGold ? "לפרסים" : "מוזהב") + "</span>";
    c.classList.toggle("tz-pass-has", n > 0);
  }
  function passCell(p, gold) {
    var lv = passLevel(), r = gold ? p.gold : p.free, got = (gold ? state.pPrem : state.pFree).indexOf(p.lv) >= 0;
    var reached = p.lv <= lv, locked = gold && !state.pGold, can = reached && !got && !locked;
    var cell = el("button", "tz-pass-cell" + (gold ? " tz-pass-g" : "") + (got ? " tz-got" : "") + (can ? " tz-can" : "") + (!reached ? " tz-far" : ""));
    cell.type = "button";
    var art;
    if (r.skin) { art = document.createElement("canvas"); art.className = "tz-pass-skin"; drawSprite(art, r.skin); }
    cell.innerHTML = r.skin ? "" : (r.gems ? gemIcon() : coinIcon());
    if (art) cell.appendChild(art);
    cell.appendChild(el("span", "tz-pass-amt", r.skin ? SC.CHARS[r.skin].name : ltr(num(r.gems || r.coins))));
    if (got) cell.insertAdjacentHTML("beforeend", '<span class="tz-pass-mark">' + checkIcon() + "</span>");
    else if (locked) cell.insertAdjacentHTML("beforeend", '<span class="tz-pass-mark">' + lockIcon() + "</span>");
    cell.addEventListener("click", function () { claimPass(p, gold); });
    return cell;
  }
  function renderPass(scrollTo) {
    passSync();
    var lv = passLevel(), into = state.pXp - lv * PASS_XP;
    $("tz-pass-top").innerHTML = '<span class="tz-pt-lv">רמה <b>' + ltr(num(lv)) + "</b> מתוך " + ltr(num(PASS_LEVELS)) + "</span>" +
      '<span class="tz-pc-bar tz-pt-bar"><i style="width:' + (lv >= PASS_LEVELS ? 100 : Math.round(into / PASS_XP * 100)) + '%"></i></span>' +
      '<small class="tz-pt-sub">' + (lv >= PASS_LEVELS ? "סיימת את העונה!" : "עוד " + ltr(num(PASS_XP - into) + " XP") + " לרמה הבאה. כל סבב נותן XP לפי המרחק.") + "<br>העונה נגמרת בעוד " + ltr(num(seasonLeft())) + " ימים.</small>" +
      '<div class="tz-pt-skins"></div>';
    // שתי הדמויות של העונה, כדי שיהיה ברור מה מקבלים בסוף.
    var sk = $("tz-pass-top").querySelector(".tz-pt-skins");
    PASS_SKINS.forEach(function (it) {
      var box = el("div", "tz-pt-skin" + (state.owned.indexOf(it.who) >= 0 ? " tz-pt-have" : "")), pic = document.createElement("canvas");
      drawSprite(pic, it.who); box.appendChild(pic);
      var t = el("span"); t.appendChild(el("b", null, SC.CHARS[it.who].name)); t.appendChild(el("small", null, "רמה " + it.pass + " במוזהב"));
      box.appendChild(t); sk.appendChild(box);
    });
    var track = $("tz-pass-track");
    track.innerHTML = "";
    PASS.forEach(function (p) {
      var col = el("div", "tz-pass-col" + (p.lv === lv + 1 ? " tz-pass-next" : "") + (p.lv <= lv ? " tz-pass-done" : ""));
      col.setAttribute("data-lv", p.lv);
      col.appendChild(passCell(p, false));
      col.appendChild(el("span", "tz-pass-lv", ltr(num(p.lv))));
      col.appendChild(passCell(p, true));
      track.appendChild(col);
    });
    var buy = $("tz-pass-buy");
    if (state.pGold) buy.innerHTML = '<p class="tz-pass-own tz-outline">המסלול המוזהב שלך. שתי השורות פתוחות.</p>';
    else buy.innerHTML = '<div class="tz-pass-offer"><b>פותחים את השורה המוזהבת</b><span>' + ltr(num(PASS_WORTH.coins)) + coinIcon() + " · " + ltr(num(PASS_WORTH.gems)) + gemIcon() + "</span><span>ועוד שתי דמויות שאין בחנות</span></div>" +
      '<button type="button" class="tz-btn tz-pass-buy-btn" id="tz-pass-buy-btn">' + (passConfirm ? "לאשר קנייה" : gemIcon() + "<span>" + ltr(num(PASS_PRICE)) + "</span>") + "</button>";
    var bb = $("tz-pass-buy-btn");
    if (bb) bb.addEventListener("click", buyPass);
    fixZeros($("tz-pass"));
    renderWallet();
    if (scrollTo) {
      // לפרס הראשון שמחכה, ואם אין כזה, לרמה הבאה.
    var first = 0;
    PASS.forEach(function (p) { if (!first && p.lv <= lv && (state.pFree.indexOf(p.lv) < 0 || (state.pGold && state.pPrem.indexOf(p.lv) < 0))) first = p.lv; });
      var target = track.querySelector('[data-lv="' + (first || Math.max(1, Math.min(PASS_LEVELS, lv + 1))) + '"]');
      if (target) setTimeout(function () {
        var tr = track.getBoundingClientRect(), cr = target.getBoundingClientRect();
        var dx = (cr.left + cr.width / 2) - (tr.left + tr.width / 2);
        try { track.scrollBy({ left: dx, behavior: reduced ? "auto" : "smooth" }); } catch (e) { track.scrollLeft += dx; }
      }, 60);
    }
  }
  var passConfirm = false;
  function openPass() {
    S.unlock(); S.play("next"); S.haptic("tap");
    passConfirm = false;
    $("tz-pass").hidden = false;
    renderPass(true);
  }
  function closePass() { $("tz-pass").hidden = true; S.haptic("tap"); renderShop(); renderNav(); }
  function claimPass(p, gold) {
    var lv = passLevel(), list = gold ? state.pPrem : state.pFree;
    if (list.indexOf(p.lv) >= 0) return;
    if (gold && !state.pGold) { S.haptic("no"); toast("פותחים את המסלול המוזהב למטה"); pop($("tz-pass-buy"), "tz-flash"); return; }
    if (p.lv > lv) { S.haptic("no"); toast("מגיעים לרמה " + ltr(num(p.lv)) + " ומקבלים"); return; }
    var r = gold ? p.gold : p.free;
    list.push(p.lv); giveReward(r); save();
    S.play(r.skin ? "chest" : "coin"); S.haptic(r.skin ? "best" : "tap");
    toast(r.skin ? "דמות חדשה: " + SC.CHARS[r.skin].name + "!" : rewardHtml(r));
    renderPass(false);
  }
  function buyPass() {
    if (state.pGold) return;
    if (state.gems < PASS_PRICE) {
      S.play("no"); S.haptic("no");
      $("tz-pass").hidden = true;
      setPage("shop", false); renderShop();
      setTimeout(function () { goSection("tz-sec-gems"); }, 60);
      toast("חסרים " + ltr(num(PASS_PRICE - state.gems)) + " " + gemIcon());
      return;
    }
    if (!passConfirm) { passConfirm = true; S.play("next"); S.haptic("tap"); renderPass(false); return; }
    passConfirm = false;
    state.gems -= PASS_PRICE; state.pGold = true; save();
    S.play("chest"); S.haptic("best");
    toast("המסלול המוזהב פתוח!");
    renderPass(true);
  }
  $("tz-pass-card").addEventListener("click", openPass);
  $("tz-pass-back").addEventListener("click", closePass);

  // ---------- חנות ----------
  // גלילה אחת: תיבה, כרטיס עונה, דמויות (שלי / עוד אין לי, אחת גדולה עם חצים), מטבעות ויהלומים.
  var PASS_SKINS = [{ who: "samurai", pass: 15 }, { who: "vampire", pass: 30 }];
  function allSkins() {
    return SKINS.map(function (k) { return { who: k.who, zone: k.zone }; }).concat(SKIN_SHOP, PASS_SKINS);
  }
  function costOf(it) { return it.coins ? it.coins : it.gems ? 1e5 + it.gems : it.pass ? 1e7 + it.pass : 1e8 + it.zone; }
  var carSet = "new", carIdx = 0, carConfirm = "";
  function carList() {
    return allSkins().filter(function (it) { return carSet === "mine" ? skinOk(it.who) : !skinOk(it.who); })
      .sort(function (a, b) { return carSet === "mine" ? 0 : costOf(a) - costOf(b); });
  }
  function renderShop() {
    renderWallet();
    renderChestCard();
    renderPassCard();
    Array.prototype.forEach.call(document.querySelectorAll("#tz-car-seg .tz-seg-btn"), function (b) {
      var on = b.getAttribute("data-set") === carSet;
      b.classList.toggle("tz-seg-on", on); b.setAttribute("aria-selected", String(on));
    });
    renderCar(0);
    renderCoins($("tz-coins-list"));
    renderGems($("tz-gems-list"));
    loadProducts();
  }
  function renderCar(dir) {
    var list = carList(), stage = $("tz-car-stage"), act = $("tz-car-act");
    carIdx = Math.max(0, Math.min(list.length - 1, carIdx));
    var it = list[carIdx];
    $("tz-car-prev").disabled = carIdx <= 0;
    $("tz-car-next").disabled = carIdx >= list.length - 1;
    stage.innerHTML = "";
    if (!it) {
      $("tz-car-name").textContent = carSet === "new" ? "יש לך את כולן!" : "";
      $("tz-car-count").textContent = "";
      act.hidden = true;
      return;
    }
    var pic = document.createElement("canvas");
    pic.className = "tz-car-pic" + (dir ? (dir > 0 ? " tz-car-in-next" : " tz-car-in-prev") : "") + (it.zone != null && !skinOk(it.who) ? " tz-car-shadow" : "");
    drawSprite(pic, it.who);
    stage.appendChild(pic);
    if (it.gems) stage.classList.add("tz-car-gem"); else stage.classList.remove("tz-car-gem");
    $("tz-car-name").textContent = SC.CHARS[it.who].name;
    $("tz-car-count").textContent = ltr(num(carIdx + 1) + " / " + num(list.length));
    act.hidden = false;
    act.className = "tz-btn tz-car-act";
    var mine = skinOk(it.who);
    if (mine) {
      if (state.skin === it.who) { act.textContent = "רץ עכשיו"; act.classList.add("tz-car-wear"); }
      else act.textContent = "לבחור";
    } else if (it.zone != null) { act.textContent = "נפתח ב" + ZONES[it.zone].name.slice(1); act.classList.add("tz-btn-plain"); }
    else if (it.pass) { act.textContent = "בכרטיס העונה · רמה " + it.pass; act.classList.add("tz-car-passbtn"); }
    else if (carConfirm === it.who) { act.textContent = "לאשר קנייה"; act.classList.add("tz-car-confirm"); }
    else act.innerHTML = "<span>לקנות</span>" + (it.gems ? gemIcon() : coinIcon()) + "<span>" + num(it.gems || it.coins) + "</span>";
    fixZeros($("tz-sec-skins"));
  }
  function carGo(d) {
    var list = carList(), n = carIdx + d;
    if (n < 0 || n >= list.length) { S.haptic("no"); return; }
    carIdx = n; carConfirm = ""; $("tz-shop-note").textContent = "";
    S.play("next"); S.haptic("tap");
    renderCar(d);
  }
  $("tz-car-next").innerHTML = icon("back");
  $("tz-car-prev").innerHTML = icon("back");
  $("tz-car-next").addEventListener("click", function () { carGo(1); });
  $("tz-car-prev").addEventListener("click", function () { carGo(-1); });
  // גם החלקה על הדמות מעבירה (ימינה = הבאה, כמו בעברית).
  (function () {
    var car = $("tz-car"), sx = null, sy = 0;
    car.addEventListener("pointerdown", function (e) { sx = e.clientX; sy = e.clientY; });
    car.addEventListener("pointerup", function (e) {
      if (sx == null) return;
      var dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) carGo(dx > 0 ? 1 : -1);
    });
    car.addEventListener("pointercancel", function () { sx = null; });
  })();
  Array.prototype.forEach.call(document.querySelectorAll("#tz-car-seg .tz-seg-btn"), function (b) {
    b.addEventListener("click", function () { carSet = b.getAttribute("data-set"); carIdx = 0; carConfirm = ""; $("tz-shop-note").textContent = ""; S.play("next"); S.haptic("tap"); renderShop(); });
  });
  $("tz-car-act").addEventListener("click", function () {
    var it = carList()[carIdx], note = $("tz-shop-note");
    if (!it) return;
    if (skinOk(it.who)) {
      state.skin = it.who; scene.skin = it.who; save();
      S.play("ok"); S.haptic("tap");
      note.textContent = SC.CHARS[it.who].name + " רץ עכשיו!";
      renderCar(0); return;
    }
    if (it.zone != null) { S.haptic("no"); note.textContent = "מגיעים ל" + ZONES[it.zone].name.slice(1) + " בסבב אחד, והדמות נפתחת."; return; }
    if (it.pass) { openPass(); return; }
    var cur = it.gems ? "gems" : "coins", cost = it.gems || it.coins;
    if (state[cur] < cost) {
      S.play("no"); S.haptic("no"); carConfirm = "";
      note.textContent = "חסרים " + num(cost - state[cur]) + (it.gems ? " יהלומים." : " מטבעות.");
      goSection(it.gems ? "tz-sec-gems" : "tz-sec-coins");
      return;
    }
    if (carConfirm !== it.who) { carConfirm = it.who; S.play("next"); S.haptic("tap"); note.textContent = "לחיצה נוספת קונה את " + SC.CHARS[it.who].name + "."; renderCar(0); return; }
    state[cur] -= cost; state.owned.push(it.who); state.skin = it.who; scene.skin = it.who; save();
    carConfirm = "";
    S.play("win"); S.haptic("best");
    // הדמות עוברת ל"שלי" ורצה מיד.
    carSet = "mine"; carIdx = carList().map(function (x) { return x.who; }).indexOf(it.who);
    renderShop();
    $("tz-shop-note").textContent = "קנית את " + SC.CHARS[it.who].name + "! הוא כבר רץ.";
    pop($("tz-car-stage"), "tz-pop-big");
  });
  var coinConfirm = "";
  function renderCoins(list) {
    list.innerHTML = "";
    COIN_PACKS.forEach(function (pk, i) {
      var key = "c" + i, bonus = Math.round(pk.coins / pk.gems / (COIN_PACKS[0].coins / COIN_PACKS[0].gems) * 100 - 100);
      var card = el("button", "tz-pack tz-pack-coins" + (coinConfirm === key ? " tz-confirm" : ""));
      card.type = "button";
      card.innerHTML = '<span class="tz-pile tz-pile-' + (i + 1) + '">' + new Array(i + 2).join(coinIcon()) + "</span>" +
        '<span class="tz-pack-amt">' + ltr(num(pk.coins)) + " מטבעות</span>" +
        (bonus > 0 ? '<span class="tz-bonus">' + ltr("+" + bonus + "%") + " בונוס</span>" : "") +
        '<span class="tz-pack-buy">' + (coinConfirm === key ? "לקנות?" : gemIcon() + num(pk.gems)) + "</span>";
      card.addEventListener("click", function () { tapCoins(pk, key); });
      list.appendChild(card);
    });
    fixZeros(list);
  }
  function tapCoins(pk, key) {
    if (state.gems < pk.gems) {
      S.play("no"); S.haptic("no"); coinConfirm = "";
      toast("חסרים " + num(pk.gems - state.gems) + " " + gemIcon());
      renderCoins($("tz-coins-list"));
      goSection("tz-sec-gems");
      return;
    }
    if (coinConfirm !== key) { coinConfirm = key; S.play("next"); S.haptic("tap"); renderCoins($("tz-coins-list")); return; }
    state.gems -= pk.gems; state.coins += pk.coins; save();
    coinConfirm = "";
    S.play("coin"); S.haptic("best");
    toast("+" + num(pk.coins) + " " + coinIcon());
    renderCoins($("tz-coins-list")); renderWallet(); renderCar(0);
  }
  // ---------- יהלומים בכסף ----------
  // באפליקציה הקנייה עוברת דרך App Store (native.js → StorePlugin.swift). באתר אין קנייה.
  var STORE = window.TRNative && window.TRNative.store, storeReady = false, buying = false;
  function renderGems(list) {
    list.innerHTML = "";
    list.appendChild(el("p", "tz-gems-lead", "יהלומים קונים מטבעות, דמויות מיוחדות ואת כרטיס העונה. ככל שהחבילה גדולה יותר, מקבלים יותר יהלומים על כל שקל."));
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
    fixZeros(list);
  }
  // לפונט אין ₪, אז הסימן מצויר בפונט רגיל.
  function money(text) {
    var safe = String(text).replace(/[&<>"]/g, "");
    return "⁦" + safe.replace(/₪/g, '<span class="tz-cur">₪</span>') + "⁩";
  }
  function loadProducts() {
    if (!STORE || storeReady) return;
    STORE.products(GEM_PACKS.map(function (g) { return g.id; })).then(function (items) {
      (items || []).forEach(function (p) { GEM_PACKS.forEach(function (g) { if (g.id === p.id && p.price) g.shown = p.price; }); });
      storeReady = (items || []).length > 0;
      if (current === "home" && PAGES[page] === "shop") renderGems($("tz-gems-list"));
    }).catch(function () {});
  }
  function buyGems(g) {
    if (!STORE) { S.haptic("no"); toast("קניית יהלומים זמינה באפליקציה לאייפון."); return; }
    if (buying) return;
    buying = true; S.haptic("tap");
    toast("פותח את ה-App Store…");
    STORE.buy(g.id).then(function (r) {
      buying = false;
      if (r && r.status === "ok") { credit(r); return; }
      toast(r && r.status === "pending" ? "הקנייה מחכה לאישור. היהלומים יגיעו כשהיא תאושר." : "הקנייה בוטלה.");
    }).catch(function () {
      buying = false;
      toast(storeReady ? "הקנייה לא הצליחה. אפשר לנסות שוב." : "החנות עוד לא מחוברת. נסו שוב מאוחר יותר.");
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
      toast("+" + num(got) + " " + gemIcon() + " יהלומים! תודה.");
      if (current === "home" && PAGES[page] === "shop") renderShop();
      renderWallet();
    }
    STORE.finish(t.transactionId).catch(function () {});
  }
  if (STORE) {
    try { STORE.onTx(credit); } catch (e) {}
    STORE.pending().then(function (items) { (items || []).forEach(credit); }).catch(function () {});
  }

  // ---------- פרופיל ----------
  // השם בטבלת המובילים בנוי משתי רשימות קבועות, כך שאף אחד לא יכול לכתוב שם משלו.
  var NAME_N = ("פינגווין תנין ינשוף דביבון קנגורו גמל צב עכבר שועל דוב זאב לוויתן תמנון קיפוד ארנב נמר אריה פיל היפופוטם עטלף " +
    "תוכי נחש חמור סוס תרנגול ברווז פלמינגו קוף כריש דולפין יען צבי תיש שפן חתול כלב חילזון פרפר סנאי בואש").split(" ");
  var NAME_A = ("עצבני מנומנם אמיץ מבולבל ממהר חכם מצחיק שקט רעב עייף ביישן זריז נלהב סקרן חצוף נדיב עקשן רגוע נרגש מסתורי " +
    "ערמומי אופטימי דרמטי אגדי מהיר איטי נועז שובב מנומס תמים מרושל מסודר צבעוני מתוק חמוד ציני יצירתי מוזר מפורסם אבוד").split(" ");
  function nameOf(a, n) { return (NAME_N[n] || NAME_N[0]) + " " + (NAME_A[a] || NAME_A[0]); }
  function ensureId() {
    var changed = false;
    if (!/^[a-z0-9]{12,40}$/.test(state.pid)) { var s = ""; for (var i = 0; i < 16; i++) s += "abcdefghijklmnopqrstuvwxyz0123456789".charAt(Math.floor(Math.random() * 36)); state.pid = s; changed = true; }
    if (state.nA < 0 || state.nA >= NAME_A.length || state.nN < 0 || state.nN >= NAME_N.length) { state.nA = Math.floor(Math.random() * NAME_A.length); state.nN = Math.floor(Math.random() * NAME_N.length); changed = true; }
    if (changed) save();
  }
  ensureId();
  function renderProfile() {
    drawSprite($("tz-prof-pic"), state.skin);
    $("tz-prof-name").textContent = nameOf(state.nA, state.nN);
    var all = allSkins().length, mine = allSkins().filter(function (it) { return skinOk(it.who); }).length;
    var rows = [["השיא שלך", meters(state.best)], ["סבבים", ltr(num(state.rounds))], ["רצף ימים הכי ארוך", ltr(num(state.bestStreak))],
      ["מטרים בסך הכול", ltr(num(state.total * 10))], ["דמויות", ltr(num(mine) + " / " + num(all))], ["כרטיס עונה", "רמה " + ltr(num(passLevel()))]];
    var box = $("tz-stats");
    box.innerHTML = "";
    rows.forEach(function (r) { var c = el("div", "tz-stat"); c.appendChild(el("b", null, r[1])); c.appendChild(el("span", null, r[0])); box.appendChild(c); });
    fixZeros(box);
  }
  $("tz-prof-rename").addEventListener("click", function () {
    var a = state.nA, n = state.nN;
    while (a === state.nA && n === state.nN) { a = Math.floor(Math.random() * NAME_A.length); n = Math.floor(Math.random() * NAME_N.length); }
    state.nA = a; state.nN = n; save();
    S.play("next"); S.haptic("tap");
    renderProfile(); pop($("tz-prof-name"), "tz-pop");
  });

  // ---------- מובילים ----------
  var boardKind = "day", boardSeq = 0;
  function postScore(kind, sc) {
    if (!API || navigator.onLine === false) return;
    fetch(API + "/api/score", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: kind, day: today(), pid: state.pid, score: sc, a: state.nA, n: state.nN, skin: state.skin }) }).catch(function () {});
  }
  function loadBoard() {
    Array.prototype.forEach.call(document.querySelectorAll("#tz-board-seg .tz-seg-btn"), function (b) {
      var on = b.getAttribute("data-board") === boardKind;
      b.classList.toggle("tz-seg-on", on); b.setAttribute("aria-selected", String(on));
    });
    var note = $("tz-board-note"), list = $("tz-board"), me = $("tz-board-me"), seq = ++boardSeq;
    if (!API || navigator.onLine === false) { list.innerHTML = ""; me.hidden = true; note.textContent = "אין חיבור. הטבלה תופיע כשיש רשת."; return; }
    note.textContent = "טוען…";
    fetch(API + "/api/board?kind=" + boardKind + "&day=" + today() + "&pid=" + encodeURIComponent(state.pid))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (v) {
        if (seq !== boardSeq) return;
        if (!v || v.ok !== true || !Array.isArray(v.top)) { note.textContent = "הטבלה לא נטענה. נסו שוב עוד מעט."; return; }
        renderBoard(v);
      }).catch(function () { if (seq === boardSeq) note.textContent = "הטבלה לא נטענה. נסו שוב עוד מעט."; });
  }
  function boardRow(r, mine) {
    var li = el("li", "tz-brow" + (mine ? " tz-brow-me" : "") + (r.rank <= 3 ? " tz-brow-" + r.rank : ""));
    li.appendChild(el("span", "tz-brank", ltr(num(r.rank))));
    var pic = document.createElement("canvas"); pic.className = "tz-bpic";
    drawSprite(pic, SC.CHARS[r.skin] ? r.skin : "player");
    li.appendChild(pic);
    li.appendChild(el("span", "tz-bname", mine ? nameOf(state.nA, state.nN) + " (את/ה)" : nameOf(r.a, r.n)));
    li.appendChild(el("span", "tz-bscore", meters(r.score)));
    return li;
  }
  function renderBoard(v) {
    var list = $("tz-board"), me = $("tz-board-me"), note = $("tz-board-note");
    list.innerHTML = "";
    v.top.forEach(function (r) { list.appendChild(boardRow(r, !!r.me)); });
    note.textContent = v.top.length ? (boardKind === "day" ? "האתגר היומי #" + ltr(num(dayNumber(today()))) + " · " : "") + ltr(num(v.total || v.top.length)) + " שחקנים"
      : boardKind === "day" ? "עוד אין תוצאות היום. תהיו הראשונים!" : "עוד אין תוצאות.";
    var inTop = v.top.some(function (r) { return r.me; });
    me.hidden = !v.me || inTop;
    me.innerHTML = "";
    if (v.me && !inTop) me.appendChild(boardRow({ rank: v.me.rank, score: v.me.score, skin: state.skin }, true));
    fixZeros(note);
  }
  Array.prototype.forEach.call(document.querySelectorAll("#tz-board-seg .tz-seg-btn"), function (b) {
    b.addEventListener("click", function () { boardKind = b.getAttribute("data-board"); S.play("next"); S.haptic("tap"); loadBoard(); });
  });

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
  goHome("lobby");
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
    go: function (n) { setPage(n, false); },
    pass: function () { return { lv: passLevel(), xp: state.pXp, gold: state.pGold, free: state.pFree.slice(), prem: state.pPrem.slice(), claimable: passClaimable() }; },
    car: function () { return { set: carSet, idx: carIdx, list: carList().map(function (x) { return x.who; }) }; },
    page: function () { return PAGES[page]; },
    gifts: function () { return { missions: todayMissions().map(function (m) { return m.id; }), mp: state.mp, mDone: state.mDone.slice(), rDay: state.rDay, rStreak: state.rStreak, ready: chestReady() }; },
    info: function () { return { coins: state.coins, gems: state.gems, owned: state.owned.slice(), wearing: state.skin, used: Object.keys(used), curSecs: curSecs, heat: heat, combo: combo, seed: roundSeed, duel: !!dueling, caught: caughtEarly, skin: scene.skin, learned: learnedCount, daily: daily, paused: paused, api: API, left: Math.max(0, deadline - Math.max(performance.now(), previewEnd)), phase: phase, idx: idx, score: score, q: q && { id: q.id, text: q.text, a: q.a }, results: results.map(function (r) { return { tier: r.tier, points: r.points }; }) }; }
  };
})();
