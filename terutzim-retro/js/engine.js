/* תירוצים רטרו: מנוע זיהוי התירוצים והניקוד. עובד בדפדפן וב-node (לבדיקות). */
(function (root) {
  "use strict";

  // רמות: מהתירוץ שכולם נותנים (עלוב) ועד התירוץ שכמעט אף אחד לא חושב עליו (האולטימטיבי).
  var TIERS = [
    null,
    { id: 1, name: "תירוץ עלוב", points: 10 },
    { id: 2, name: "תירוץ טוב", points: 30 },
    { id: 3, name: "אמין ביותר", points: 60 },
    { id: 4, name: "תרצן מקצוען", points: 85 },
    { id: 5, name: "התירוץ האולטימטיבי", points: 100 }
  ];

  // ---------- זיהוי (כמו באב-טיפוס, ועוד טיפול באותיות שימוש) ----------
  var FINALS = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
  // מורידים ה' הידיעה מתחילת מילה ארוכה. חוזרים על זה, כדי ש"ההסעה" ו"הסעה" יגיעו לאותה צורה.
  function dropHe(w) { while (w.length > 3 && w.charAt(0) === "ה") w = w.slice(1); return w; }
  function norm(s) {
    return String(s).toLowerCase()
      .replace(/[֑-ׇ]/g, "")
      .replace(/[׳'"״`’‘?!.,:;()]/g, "")
      .replace(/[-–—_/]/g, " ")
      .replace(/[ךםןףץ]/g, function (c) { return FINALS[c]; })
      .replace(/(.)\1{2,}/g, "$1$1")
      .replace(/\s+/g, " ").trim()
      .split(" ")
      .map(dropHe)
      .join(" ");
  }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }
  // אותיות שימוש בתחילת מילה ("בפקקים", "מהעבודה", "לכלב"). זה דקדוק, לא סלחנות: מילה מומצאת לא תתקבל בגללן.
  var PREFIX = /^[בלמשוכ]/;
  function bare(w) {
    if (w.length >= 4 && PREFIX.test(w)) {
      w = w.slice(1);
      w = dropHe(w);
    }
    return w;
  }
  function bareAll(n) { return n.split(" ").map(bare).join(" "); }
  // q.keys: לכל תירוץ, רשימת הדרכים המנורמלות לכתוב אותו. מחזיר אינדקס או -1.
  // סדר העדיפות: טקסט זהה, ביטוי שמופיע בטקסט, אותו ביטוי בלי אותיות שימוש, ושגיאת כתיב של אות אחת.
  function matchAnswer(q, text) {
    var n = norm(text);
    if (!n) return -1;
    var padded = " " + n + " ";
    var stripped = " " + bareAll(n) + " ";
    var words = n.split(" ");
    var best = -1, bestScore = 0;
    q.keys.forEach(function (keys, i) {
      keys.forEach(function (k) {
        var s = 0, k2;
        if (n === k) s = 1000 + k.length;
        else if (padded.indexOf(" " + k + " ") !== -1) s = 500 + k.length;
        else if (stripped.indexOf(" " + k + " ") !== -1 || ((k2 = bareAll(k)).length >= 3 && stripped.indexOf(" " + k2 + " ") !== -1)) s = 400 + k.length;
        else if (k.length >= 4 && (lev(n, k) <= 1 || (k.indexOf(" ") === -1 && words.some(function (w) { return w.length >= 4 && lev(w, k) <= 1; })))) s = 300 + k.length;
        if (s > bestScore) { bestScore = s; best = i; }
      });
    });
    return best;
  }
  // מכין בקשה לשימוש: בונה את מפתחות הזיהוי. כל תירוץ הוא [תווית, דרגה 1-5, [דרכים אחרות לכתוב]].
  function prepare(q) {
    if (q.keys) return q;
    q.keys = q.a.map(function (row) {
      var all = [row[0]].concat(row[2] || []).map(norm);
      return all.filter(function (k, i) { return k && all.indexOf(k) === i; });
    });
    return q;
  }
  // שופט תירוץ אחד: { ok, index, label, tier, points }
  function judge(q, text) {
    prepare(q);
    var i = matchAnswer(q, text);
    if (i < 0) return { ok: false, index: -1 };
    var t = TIERS[q.a[i][1]] || TIERS[1];
    return { ok: true, index: i, label: q.a[i][0], tier: t.id, tierName: t.name, points: t.points };
  }

  // ---------- אקראיות עם seed (ליומי ולאתגר בקישור) ----------
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s += 0x6D2B79F5; var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pickRound(list, count, rand, avoid) {
    var pool = list.slice(), out = [], seen = {}, i, j, t;
    for (i = pool.length - 1; i > 0; i--) { j = Math.floor(rand() * (i + 1)); t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    // קודם בקשות שלא שוחקו לאחרונה, ולא יותר משתיים מאותה קטגוריה.
    var cats = {};
    function take(strict) {
      pool.forEach(function (q) {
        if (out.length >= count || seen[q.id]) return;
        if (strict && avoid && avoid[q.id]) return;
        if (strict && (cats[q.cat] || 0) >= 2) return;
        seen[q.id] = true; cats[q.cat] = (cats[q.cat] || 0) + 1; out.push(q);
      });
    }
    take(true); take(false);
    return out;
  }

  var api = { TIERS: TIERS, norm: norm, lev: lev, matchAnswer: matchAnswer, prepare: prepare, judge: judge, rng: rng, pickRound: pickRound };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TREngine = api;
})(typeof window !== "undefined" ? window : globalThis);
