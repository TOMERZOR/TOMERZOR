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

  // ---------- זיהוי ----------
  // השיטה: לכל בקשה יש רשימה גדולה של תירוצים, ולכל תירוץ ניקוד משלו לפי כמה הוא נדיר. טקסט מתקבל כשהוא
  // מכיל את כל מילות התוכן של אחת מדרכי הכתיבה של תירוץ, בכל סדר, עם תיקון נדיב של שגיאות הקלדה.
  // כשכמה תירוצים מתאימים, מנצח המפורט ביותר (הכי הרבה מילים), ואחריו הנדיר ביותר.
  var FINALS = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
  // מורידים ה' הידיעה מתחילת מילה ארוכה. חוזרים על זה, כדי ש"ההסעה" ו"הסעה" יגיעו לאותה צורה.
  function dropHe(w) { while (w.length > 3 && w.charAt(0) === "ה") w = w.slice(1); return w; }
  function clean(s) {
    return String(s).toLowerCase()
      .replace(/[֑-ׇ]/g, "")
      .replace(/[׳'"״`’‘?!.,:;()]/g, "")
      .replace(/[-–—_/]/g, " ")
      .replace(/[ךםןףץ]/g, function (c) { return FINALS[c]; })
      .replace(/(.)\1{2,}/g, "$1$1")
      .replace(/\s+/g, " ").trim();
  }
  function norm(s) { return clean(s).split(" ").map(dropHe).join(" "); }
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
  // כתיב מלא וחסר: "חנייה" ו"חניה", "ווייז" ו"וייז".
  function squash(w) { return w.replace(/יי+/g, "י").replace(/וו+/g, "ו"); }

  // ---- תיקון שגיאות הקלדה ----
  // אותיות קרובות: שכנות במקלדת העברית של הטלפון, או אותיות שנשמעות אותו דבר (ק/כ, ט/ת, ע/א, ס/ש, ח/כ, ב/ו, א/ה).
  // החלפה של אות באות קרובה היא שגיאה אחת. החלפה באות רחוקה נספרת כשתיים, ולכן עוברת רק במילים ארוכות.
  var NEAR = {};
  (function () {
    var rows = [["קראטוןםפ", 1], ["שדגכעיחלךף", 0], ["זסבהנמצתץ", 0.5]], keys = [];
    rows.forEach(function (r, y) {
      r[0].split("").forEach(function (c, i) { keys.push({ c: FINALS[c] || c, x: i + r[1], y: y }); });
    });
    keys.forEach(function (a) {
      keys.forEach(function (b) {
        if (a.c !== b.c && Math.abs(a.y - b.y) <= 1 && Math.abs(a.x - b.x) <= 1.1) NEAR[a.c + b.c] = true;
      });
    });
    ["קכ", "טת", "עא", "סש", "חכ", "בו", "אה"].forEach(function (p) { NEAR[p] = NEAR[p.charAt(1) + p.charAt(0)] = true; });
  })();
  var SOUND = { "ק": "כ", "ט": "ת", "ע": "א", "ס": "ש" };
  function snd(w) { return w.replace(/[קטעס]/g, function (c) { return SOUND[c]; }); }
  // מרחק עריכה: השמטה, תוספת והיפוך של שתי אותיות סמוכות עולים 1. החלפה עולה 1 לאות קרובה ו-2 לרחוקה.
  function cost(a, b, max) {
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    var p2 = null, p1 = [], cur, i, j, x, y, v, low;
    for (j = 0; j <= lb; j++) p1[j] = j;
    for (i = 1; i <= la; i++) {
      cur = [i]; low = i; x = a.charAt(i - 1);
      for (j = 1; j <= lb; j++) {
        y = b.charAt(j - 1);
        v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (x === y ? 0 : (NEAR[x + y] ? 1 : 2)));
        if (i > 1 && j > 1 && x !== y && x === b.charAt(j - 2) && a.charAt(i - 2) === y) v = Math.min(v, p2[j - 2] + 1);
        cur[j] = v; if (v < low) low = v;
      }
      if (low > max) return max + 1;
      p2 = p1; p1 = cur;
    }
    return p1[lb];
  }
  // האם a היא שגיאת הקלדה של b. מילה של 3 אותיות: רק אותיות שנשמעות אותו דבר. 4 עד 5 אותיות: שגיאה אחת. 6 ומעלה: שתיים.
  function close(a, b) {
    if (a.length < 3 || b.length < 3) return false;
    if (a.length === b.length && snd(a) === snd(b)) return true;
    if (a.replace(/(.)\1+/g, "$1") === b.replace(/(.)\1+/g, "$1")) return true;   // אות שהוכפלה או נבלעה: "כלבב", "פקקק"
    if (a.length < 4 || b.length < 4) return false;
    var m = Math.min(a.length, b.length) >= 6 ? 2 : 1;
    return cost(a, b, m) <= m;
  }

  // ---- מילים שלא נושאות תוכן ----
  // DROP: מילות דקדוק שלא משנות את התירוץ ("את", "של", "ממש", "מאוד"). לא נדרשות כדי לזהות תירוץ.
  // SOFT: מילים נפוצות שכן משנות אותו ("עוד חתונה", "גם אני שוטר"). נדרשות כשהן חלק מדרך הכתיבה,
  // אבל בטקסט של השחקן הן לא נספרות כ"מילה שהמאגר לא מכיר".
  var DROP = {}, SOFT = {}, NEG = {};
  ("את של זה זאת זו הזה הזאת כי אז ואז פשוט ממש מאוד מאד נורא כזה כזאת כאילו בעצם על אל עם יש שזה וזה וכי ועל ועם שעל שעם")
    .split(" ").forEach(function (w) { DROP[norm(w)] = true; });
  ("שלי לי לו לה לנו להם היה היתה הייתה היו הייתי אותי אותו אותה אותם אותנו עליי עלי עליו עליה ממני ממנו אצלי בי בו בה בזה לזה מזה " +
    "שלך שלו שלה שלנו שלהם לך אני אתה אתם הוא היא הם הן אנחנו זאתי היית היינו יהיה אבל גם רק עוד כבר פה שם כאן כל כולם ככה כך בגלל או אם " +
    "מה מי איך למה מתי כמו כמה עד אחרי לפני תוך בתוך מתוך אצל ליד כן קצת הרבה היום אתמול מחר עכשיו בדיוק פתאום שוב תמיד " +
    "סליחה מצטער מצטערת באמת נשבע נשבעת תאמין תאמיני תקשיב תקשיבי שמע תשמע תשמעי אותך בהם בנו כאלה איזה איזו בכלל בערך אולי כנראה " +
    "וגם שגם ורק ואם שאם וכל שכל בכל לכל מכל מישהו מישהי משהו דבר כלום אחד אחת שני שתי שניים הכי יותר פחות מדי " +
    "טוב רע גדול קטן ענק מטורף רציני קשה חזק בבוקר בוקר אחלה סתם לגמרי בטעות")
    .split(" ").forEach(function (w) { SOFT[norm(w)] = true; });
  // שלילה: נדרשת כשהיא חלק מהתירוץ ("לא שמעתי את השעון"), וכל מילת שלילה בטקסט ממלאת אותה ("אין", "בלי").
  ["לא", "אין", "בלי", "אי"].forEach(function (w) { NEG[norm(w)] = true; });
  // "שהיה", "ואני", "כשהייתי": מילת קישור אחרי ו', ש' או כש'. רק כשנשארות 3 אותיות ומעלה, ובלי ב/ל/מ/כ,
  // כדי שמילים אמיתיות ("שכן", "כיתה", "בובה", "מענק") לא ייקראו כמילות קישור.
  function strip1(t) { var r = dropHe(t.replace(/^(ו?כש|ו?ש|ו)/, "")); return r !== t && r.length >= 3 ? r : ""; }
  function inSet(set, t) { return !!set[t] || !!set[strip1(t)]; }
  function isNeg(t) { return !!NEG[t] || !!NEG[t.replace(/^(ו?כש|ו?ש|ו)/, "")]; }
  function isDrop(t) { return (!SOFT[t] && inSet(DROP, t)) || !/[א-תa-z]/.test(t); }
  function isStop(t) { return isDrop(t) || inSet(SOFT, t); }

  // ---- צורות של מילה ----
  // אותה מילה עם ובלי אותיות שימוש ("ברכבת", "רכבת"), ועם ובלי סיומת רבים ("פקקים", "פקק", "חתונות", "חתונה").
  function variants(t) {
    var out = [t], b = bare(t), b2;
    if (b !== t) { out.push(b); if (/^[וש]/.test(t)) { b2 = bare(b); if (b2 !== b) out.push(b2); } }
    return out;
  }
  // def: המילה נכתבה עם ה' הידיעה ("ההובלה"), ולכן אין לפניה אות שימוש להוריד.
  function forms(t, asKey, def) {
    var out = [], seen = {};
    function add(f) { if (f && !seen[f]) { seen[f] = true; out.push(f); } }
    (def ? [t] : variants(t)).forEach(function (v) {
      var s = squash(v), base;
      add(s);
      // רבים: "פקקים" -> "פקק". בסיומת "יים" נשארת י' אחת ("חורפיים" -> "חורפי", לא "חורף").
      if (v.length >= 5 && /ימ$/.test(v)) add(squash(/יימ$/.test(v) ? v.slice(0, -2) + "~" : v.slice(0, -2)).replace("~", ""));
      if (s.length >= 5 && /ות$/.test(s)) { base = s.slice(0, -2); add(base + "ה"); add(base + "ת"); if (asKey) add(base); }
    });
    return out;
  }
  // צורות לחיפוש שגיאת הקלדה: המילה כמו שהיא, ובלי אות שימוש.
  function typoForms(t) {
    var a = squash(t), b = squash(bare(t));
    return a === b ? [a] : [a, b];
  }

  // ---- אוצר המילים ----
  // כל המילים שמופיעות במאגר כולו. מילה אמיתית לא "מתוקנת" למילה אחרת: "חלב" לא יהפוך ל"כלב".
  var VOCAB = Object.create(null), SOURCES = [], learned = true;
  ("שלום היי הי תודה בסדר אוקיי אוקי ביי להתראות יאללה וואלה אחי אחותי גבר אמא אבא ילד ילדה איש אישה בית עבודה כסף זמן " +
    "אוכל מים יום לילה שבוע חודש שנה שעה דקה חבר חברה משחק תירוץ נקודות").split(" ").forEach(function (w) { VOCAB[squash(norm(w))] = true; });
  Object.keys(DROP).concat(Object.keys(SOFT), Object.keys(NEG)).forEach(function (w) { VOCAB[squash(w)] = true; });
  function learnRows(rows) {
    (rows || []).forEach(function (row) {
      [row[0]].concat(row[2] || []).forEach(function (k) {
        norm(k).split(" ").forEach(function (t) { if (t) VOCAB[squash(t)] = true; });
      });
    });
  }
  // learn(בקשות או רשימת תירוצים, ...): המילים נקראות רק כשצריך אותן בפעם הראשונה.
  function learn() {
    for (var i = 0; i < arguments.length; i++) if (arguments[i]) SOURCES.push(arguments[i]);
    learned = false;
  }
  function known(t) {
    if (!learned) {
      learned = true;
      SOURCES.forEach(function (src) {
        if (src.length && Array.isArray(src[0])) learnRows(src);
        else src.forEach(function (q) { learnRows(q.a); learnRows([[q.text || ""]]); });
      });
      SOURCES = [];
    }
    return forms(t, false).some(function (f) { return VOCAB[f]; });
  }

  // ---- אינדקס של רשימת תירוצים ----
  // כל תירוץ הוא [תווית, דרגה 1-5, [דרכים אחרות לכתוב]]. לכל דרך כתיבה שומרים את מילות התוכן שלה (need),
  // ואם יש בה שלילה (neg). דרך כתיבה שכולה מילות קישור ("זה לא אני") נשמרת כביטוי שלם (phr).
  function buildIndex(rows) {
    var ix = { rows: rows, keys: [], ek: [], idx: Object.create(null), phr: [], exact: Object.create(null), fk: null };
    rows.forEach(function (row, i) {
      var defs = {}, all = [row[0]].concat(row[2] || []).map(function (k) {
        var out = clean(k).split(" ").map(function (w) { return { w: w, t: dropHe(w) }; });
        var nk = out.map(function (o) { return o.t; }).join(" ");
        out.forEach(function (o) { if (o.w !== o.t) defs[nk + " " + o.t] = true; });
        return nk;
      });
      all = all.filter(function (k, n) { return k && all.indexOf(k) === n; });
      ix.keys.push(all);
      ix.ek.push(all.map(function (k, j) {
        var need = [], neg = false;
        if (ix.exact[k] === undefined) ix.exact[k] = i;
        k.split(" ").forEach(function (t) { if (isNeg(t)) neg = true; else if (!isDrop(t)) need.push(t); });
        // בלי אף מילת תוכן ("זה לא אני", "גם אני"): מזוהה רק כביטוי שלם, ברצף.
        if (!need.some(function (t) { return !isStop(t); })) { ix.phr.push({ i: i, k: k }); return { need: 0, neg: false, n: 1 }; }
        need.forEach(function (t, p) {
          forms(t, true, !!defs[k + " " + t]).forEach(function (f) { (ix.idx[f] || (ix.idx[f] = [])).push([i, j, p]); });
        });
        return { need: need.length, neg: neg, n: need.length + (neg ? 1 : 0) };
      }));
    });
    return ix;
  }
  // תירוצים כלליים שמתקבלים בכל בקשה ("שכחתי", "הייתי חולה"). ניקוד נמוך, והרשימה של הבקשה תמיד קודמת להם.
  var COMMON = buildIndex([]);
  function setCommon(rows) { COMMON = buildIndex(rows || []); learn(rows || []); }
  // מכין בקשה לשימוש. האינדקס עצמו נבנה רק כשהבקשה עולה למשחק.
  function prepare(q) { return q; }
  function ready(q) {
    // נשמר כשדה נסתר, כדי שהבקשה תישאר קלה להדפסה ולהעברה.
    if (!q._ix || q._ix.rows !== q.a) Object.defineProperty(q, "_ix", { value: buildIndex(q.a), writable: true, configurable: true, enumerable: false });
    return q._ix;
  }

  // matchDetail מחזיר { index, whole }. index של -1: אין תירוץ כזה. index שגדול מאורך q.a: תירוץ מהרשימה הכללית.
  // whole: המאגר מכיר את הטקסט ומחליט לבד: כל מילות התוכן שלו שייכות לתירוצים מהמאגר, או לפחות שתיים מהן
  // ולא פחות מחצי. בלי whole רוב הטקסט זר למאגר ("דרקון ישב על הרכבת"), וזה כבר תירוץ אחר: המשחק שולח אותו
  // לשופט כדי שיקבל ניקוד משלו, ומשתמש בהתאמה הזו רק כשאין שופט.
  function matchDetail(q, text) {
    var n = norm(text);
    if (!n) return { index: -1, whole: false };
    var packs = [ready(q), COMMON], base = [0, q.a.length];
    var toks = n.split(" "), textNeg = false, content = [];
    var hits = [{}, {}];                 // לכל רשימה: "תירוץ:דרך" -> { pos: { מקום במפתח: מילה בטקסט }, c, fz }
    toks.forEach(function (t, ti) {
      if (isNeg(t)) { textNeg = true; return; }
      if (isDrop(t)) return;
      var soft = isStop(t);
      if (!soft) content.push(ti);
      var fs = forms(t, false), found = false, tf = null;
      function mark(pk, r, fz) {
          var id = r[0] + ":" + r[1], h = hits[pk][id] || (hits[pk][id] = { i: r[0], j: r[1], pos: {}, used: {}, c: 0, fz: 0 });
          // מילה אחת בטקסט ממלאת מקום אחד בלבד בדרך הכתיבה ("שקית של שקיות" צריך שתי מילים).
          if (h.pos[r[2]] === undefined && !h.used[ti]) { h.pos[r[2]] = ti; h.used[ti] = true; h.c++; if (fz) h.fz++; }
      }
      packs.forEach(function (ix, pk) {
        fs.forEach(function (f) { var refs = ix.idx[f]; if (refs) { found = true; refs.forEach(function (r) { mark(pk, r, 0); }); } });
      });
      if (found || soft || known(t)) return;
      tf = typoForms(t);
      packs.forEach(function (ix, pk) {
        if (!ix.fk) ix.fk = Object.keys(ix.idx);
        ix.fk.forEach(function (f) {
          if (!tf.some(function (a) { return close(a, f); })) return;
          ix.idx[f].forEach(function (r) { mark(pk, r, 1); });
        });
      });
    });

    // לכל תירוץ: הדרך המפורטת ביותר שהתמלאה (max), כמה מילים מהטקסט הוא מסביר (cov), והאם נדרש תיקון הקלדה (fz).
    var ent = {}, covered = {}, padded = " " + n + " ", stripped = " " + n.split(" ").map(bare).join(" ") + " ";
    function entry(pk, i) {
      var id = pk + ":" + i;
      return ent[id] || (ent[id] = { pk: pk, i: i, max: 0, cov: {}, covN: 0, fz: 1, exact: false });
    }
    packs.forEach(function (ix, pk) {
      var id, h, key, e, p;
      for (id in hits[pk]) {
        h = hits[pk][id]; key = ix.ek[h.i][h.j];
        if (h.c < key.need || (key.neg && !textNeg)) continue;
        e = entry(pk, h.i);
        if (key.n > e.max || (key.n === e.max && !h.fz)) { e.max = Math.max(e.max, key.n); e.fz = h.fz ? 1 : 0; }
        for (p in h.pos) { if (!e.cov[h.pos[p]]) { e.cov[h.pos[p]] = true; e.covN++; } covered[h.pos[p]] = true; }
      }
      ix.phr.forEach(function (ph) {
        if (padded.indexOf(" " + ph.k + " ") === -1 && stripped.indexOf(" " + ph.k + " ") === -1) return;
        e = entry(pk, ph.i);
        if (e.max < 1) { e.max = 1; e.fz = 0; }
      });
      if (ix.exact[n] !== undefined) entry(pk, ix.exact[n]).exact = true;
    });

    var best = null, id, e, tier;
    function better(a, b) {
      if (!b) return true;
      if (a.exact !== b.exact) return a.exact;
      if (a.max !== b.max) return a.max > b.max;
      if (a.covN !== b.covN) return a.covN > b.covN;
      if (a.fz !== b.fz) return a.fz < b.fz;
      if (a.pk !== b.pk) return a.pk < b.pk;
      if (a.tier !== b.tier) return a.tier > b.tier;
      return a.i < b.i;
    }
    for (id in ent) {
      e = ent[id];
      if (!e.max) continue;
      e.tier = packs[e.pk].rows[e.i][1];
      if (better(e, best)) best = e;
    }
    if (!best) return { index: -1, whole: false };
    var left = 0, got = 0;
    content.forEach(function (ti) { if (covered[ti]) got++; else left++; });
    return { index: base[best.pk] + best.i, whole: best.exact || left === 0 || (got >= 2 && left <= got), fuzzy: !!best.fz };
  }
  function matchAnswer(q, text) { return matchDetail(q, text).index; }
  function rowAt(q, i) { return i < q.a.length ? q.a[i] : COMMON.rows[i - q.a.length]; }
  // שופט תירוץ אחד מול המאגר: { ok, whole, index, common, label, tier, points }. על whole ראו matchDetail.
  function judge(q, text) {
    var m = matchDetail(q, text), i = m.index;
    if (i < 0) return { ok: false, whole: false, index: -1 };
    var row = rowAt(q, i), t = TIERS[row[1]] || TIERS[1];
    return { ok: true, whole: m.whole, index: i, common: i >= q.a.length, label: row[0], tier: t.id, tierName: t.name, points: t.points };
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
    // קודם בקשות שלא שוחקו לאחרונה ואחת בלבד מכל קטגוריה; אם אין מספיק, מוותרים על הקטגוריה ורק בסוף על "לאחרונה".
    var cats = {};
    function take(fresh, perCat) {
      pool.forEach(function (q) {
        if (out.length >= count || seen[q.id]) return;
        if (fresh && avoid && avoid[q.id]) return;
        if (perCat && (cats[q.cat] || 0) >= perCat) return;
        seen[q.id] = true; cats[q.cat] = (cats[q.cat] || 0) + 1; out.push(q);
      });
    }
    take(true, 1); take(true, 2); take(true, 0);
    // אין מספיק בקשות שלא שוחקו: חוזרות קודם אלה ששוחקו הכי מזמן (avoid[id] = כמה סבבים עברו, מספר גדול = מזמן).
    if (out.length < count && avoid) {
      var age = function (q) { var v = avoid[q.id]; return !v ? 1e9 : typeof v === "number" ? v : 0; };
      pool.sort(function (a, b) { return age(b) - age(a); });
    }
    take(false, 2); take(false, 0);
    return out;
  }

  var api = { TIERS: TIERS, norm: norm, lev: lev, close: close, isStop: isStop, isDrop: isDrop, isNeg: isNeg, matchAnswer: matchAnswer, matchDetail: matchDetail, prepare: prepare, ready: ready,
    setCommon: setCommon, learn: learn, rowAt: rowAt, judge: judge, rng: rng, pickRound: pickRound };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TREngine = api;
})(typeof window !== "undefined" ? window : globalThis);
