/* תירוצים רטרו: מהלך המשחק (המוד הקלאסי). */
(function () {
  "use strict";
  var E = window.TREngine, S = window.TRSfx, SC = window.TRScene;
  var $ = function (id) { return document.getElementById(id); };

  var ROUND = 7;
  var STAGE_FOR = [0, 0, 1, 1, 2, 2, 3];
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
  function blank() { return { best: 0, total: 0, rounds: 0, recent: [], mute: false, crt: true, seenHow: false }; }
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

  // ---------- פריסה ----------
  // האפליקציה נצמדת לחלק הנראה של המסך, כדי שהמקלדת של הטלפון לא תכסה את השאלה, השעון ושדה ההקלדה.
  function fit() {
    var vv = window.visualViewport;
    if (vv) { app.style.height = vv.height + "px"; app.style.top = vv.offsetTop + "px"; }
    // מסך נמוך (מקלדת פתוחה): מצמצמים רווחים כדי שהכול ייכנס.
    app.classList.toggle("tz-short", (vv ? vv.height : window.innerHeight) < 440);
    layout();
  }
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
    $("tz-crt-btn").classList.toggle("tz-off", !state.crt);
    app.classList.toggle("tz-nocrt", !state.crt);
    S.setMuted(state.mute);
  }
  function toggleMute() { state.mute = !state.mute; save(); renderToggles(); S.haptic("tap"); if (!state.mute) { S.unlock(); S.play("ok"); } }
  $("tz-mute").addEventListener("click", toggleMute);
  $("tz-mute2").addEventListener("click", function () { toggleMute(); if (phase !== "idle") input.focus(); });
  $("tz-crt-btn").addEventListener("click", function () { state.crt = !state.crt; save(); renderToggles(); S.haptic("tap"); });

  // ---------- מסך פתיחה ----------
  function goTitle() {
    stopTimer(); clearPending(); phase = "idle";
    $("tz-best").textContent = state.rounds ? "השיא שלך: " + meters(state.best) : "";
    setStage(2);
    scene.setMode("parade");
    show("title");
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
    if (sheetThenStart) startRound(); else S.play("next");
  });
  $("tz-start").addEventListener("click", function () {
    S.unlock(); S.haptic("tap");
    if (!state.seenHow) { S.play("next"); openSheet(true); return; }
    startRound();
  });

  // ---------- סבב ----------
  var round = [], idx = 0, score = 0, results = [], phase = "idle", q = null;
  var deadline = 0, previewEnd = 0, timerId = null, lastSecs = -1, revealAt = 0, pending = [];

  function later(fn, ms) { pending.push(setTimeout(fn, ms)); }
  function clearPending() { pending.forEach(clearTimeout); pending = []; }

  function startRound() {
    if (!REQUESTS.length) { alert("מאגר התירוצים לא נטען."); return; }
    var seed = params.seed != null ? (+params.seed || 1) : (Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0;
    var avoid = {};
    state.recent.forEach(function (id) { avoid[id] = true; });
    round = E.pickRound(REQUESTS, ROUND, E.rng(seed), avoid);
    idx = 0; score = 0; results = [];
    var pips = $("tz-pips"); pips.innerHTML = "";
    for (var i = 0; i < round.length; i++) pips.appendChild(el("span", "tz-pip"));
    $("tz-dist").textContent = meters(0);
    scene.setMode("ask");
    show("play");
    S.play("next");
    // המיקוד חייב לקרות בתוך הלחיצה, אחרת המקלדת של האייפון לא נפתחת.
    input.value = ""; input.focus();
    fit();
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

  function nextQuestion() {
    clearPending();
    q = round[idx];
    banner.hidden = true;
    setStage(STAGE_FOR[Math.min(idx, STAGE_FOR.length - 1)]);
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

  function submit() {
    if (phase === "reveal") { if (performance.now() - revealAt > 700) advance(); return; }
    if (phase !== "ask") return;
    var text = input.value.trim();
    if (!text) return;
    var res = E.judge(q, text);
    if (!res.ok) {
      S.play("no"); S.haptic("no");
      scene.reject();
      say(pick(REJECT), "tz-say-bad");
      input.value = "";
      var box = input.parentNode;
      if (!reduced) { box.classList.remove("tz-shake"); void box.offsetWidth; box.classList.add("tz-shake"); }
      return;
    }
    accept(res, text);
  }

  function showBanner(tier, title, sub) {
    banner.setAttribute("data-t", tier);
    $("tz-banner-tier").textContent = title;
    $("tz-banner-sub").textContent = sub;
    banner.hidden = false;
    if (!reduced) { banner.classList.remove("tz-pop"); void banner.offsetWidth; banner.classList.add("tz-pop"); }
  }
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
    results.push({ q: q, text: text, tier: res.tier, points: res.points, label: res.label });
    var from = score; score += res.points;
    setPip(idx, res.tier);
    S.play(res.tier >= 4 ? "rank" : "ok");
    S.haptic("ok" + res.tier);
    showBanner(res.tier, res.tierName + "!", "״" + res.label + "״ · " + ltr("+" + num(res.points * 10)) + " מ׳");
    say(pick(REACT[res.tier]), "tz-say-good");
    countUp($("tz-dist"), from, score, 700);
    scene.escape(res.points);
    input.value = "";
    later(advance, reduced ? 1700 : 2100 + res.points * 8);
  }

  function timeUp() {
    if (phase !== "ask") return;
    // תירוץ שהוקלד ולא נשלח נבדק ברגע האחרון.
    var text = input.value.trim();
    if (text) { var res = E.judge(q, text); if (res.ok) { accept(res, text); return; } }
    phase = "reveal"; revealAt = performance.now();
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
    input.blur();
    var isBest = score > state.best;
    state.rounds++; state.total += score;
    if (isBest) state.best = score;
    state.recent = round.map(function (r) { return r.id; }).concat(state.recent).slice(0, Math.min(70, Math.max(0, REQUESTS.length - ROUND * 2)));
    save();

    $("tz-res-head").textContent = score >= 400 ? "ברחת!" : score >= 100 ? "סוף הסבב" : "נתפסת";
    $("tz-res-meters").textContent = meters(score);
    $("tz-res-rank").textContent = rankFor(score);
    $("tz-res-best").textContent = isBest && state.rounds > 1 ? "שיא חדש!" : "השיא שלך: " + meters(state.best);
    var pips = $("tz-res-pips"); pips.innerHTML = "";
    var list = $("tz-res-list"); list.innerHTML = "";
    results.forEach(function (r) {
      var p = el("span", "tz-pip"); p.setAttribute("data-t", r.tier); pips.appendChild(p);
      var row = el("div", "tz-res-row");
      var p2 = el("span", "tz-pip"); p2.setAttribute("data-t", r.tier); row.appendChild(p2);
      var mid = el("div");
      mid.appendChild(el("span", "tz-res-q", r.q.text));
      mid.appendChild(el("span", "tz-res-a", r.tier ? r.label + " · " + E.TIERS[r.tier].name : "בלי תירוץ"));
      row.appendChild(mid);
      row.appendChild(el("span", "tz-res-pts", r.tier ? ltr("+" + num(r.points * 10)) : num(0)));
      list.appendChild(row);
    });
    scene.setMode("result");
    scene.cheer(score >= 250);
    show("results");
    screens.results.querySelector(".tz-res-panel").scrollTop = 0;
    S.play(score >= 100 ? "win" : "lose");
    S.haptic(isBest && state.rounds > 1 ? "best" : "end");
  }

  function shareText() {
    return "תירוצים 🏃 ברחתי " + (score * 10).toLocaleString("he-IL") + " מטר\n" +
      results.map(function (r) { return SQUARES[r.tier]; }).join("") + "\n" +
      "מי בורח רחוק יותר?\n" + SITE;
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
  form.addEventListener("submit", function (e) { e.preventDefault(); submit(); input.focus(); });
  input.addEventListener("input", function () {
    if (phase !== "ask") { input.value = ""; return; }
    S.play("type");
  });
  $("tz-stage").addEventListener("click", function () {
    if (phase === "reveal" && performance.now() - revealAt > 700) { S.haptic("tap"); advance(); }
    if (phase !== "idle") input.focus();
  });

  // ---------- התחלה ----------
  window.addEventListener("resize", fit);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", fit);
    window.visualViewport.addEventListener("scroll", fit);
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) scene.stop(); else scene.start(); });
  fixZeros($("tz-sheet"));
  renderToggles();
  goTitle();
  fit();
  scene.start();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  // לבדיקות אוטומטיות.
  window.__tz = {
    scene: scene, state: function () { return state; },
    info: function () { return { phase: phase, idx: idx, score: score, q: q && { id: q.id, text: q.text, a: q.a }, results: results.map(function (r) { return { tier: r.tier, points: r.points }; }) }; }
  };
})();
