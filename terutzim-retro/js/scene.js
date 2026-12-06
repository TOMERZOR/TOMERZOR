/* תירוצים רטרו: סצנת הפיקסלים. מצוירת ברזולוציה נמוכה ומוגדלת בכפולה שלמה. */
(function (root) {
  "use strict";

  // Sweetie 16 (GrafxKid) ועוד כמה גוונים לעור ולחול.
  var P = {
    ink: "#1a1c2c", plum: "#5d275d", red: "#b13e53", orange: "#ef7d57", yellow: "#ffcd75", lime: "#a7f070",
    green: "#38b764", teal: "#257179", navy: "#29366f", blue: "#3b5dc9", sky: "#41a6f6", cyan: "#73eff7",
    white: "#f4f4f4", fog: "#94b0c2", slate: "#566c86", dusk: "#333c57",
    skin1: "#ffd9b3", skin2: "#e0a878", skin3: "#a86a45", mouth: "#7a3b3b", brown: "#4a2f2a",
    olive: "#6b7a34", olive2: "#4d5a26", sand: "#eebf70", sand2: "#d39a4c", sand3: "#b9803a",
    pink: "#f29bb5", lilac: "#b69ae8", sky2: "#7cc4f8", amber: "#f4a05a", grass2: "#2a8f52", earth: "#6b4a3a"
  };

  // ---------- דמויות ----------
  // כל דמות 12 על 19 פיקסלים, מצוירת כשהיא מסתכלת ימינה.
  var HEAD = [
    "...hhhhhh...",
    "..hhhhhhhh..",
    ".hhhhhhhhhh.",
    ".hhhsssssss.",
    ".hhssssssss.",
    ".hhsswkswks.",
    ".hhssssssss.",
    ".hsssssssss.",
    "..sssssnnss.",
    "..ssssssss.."
  ];
  var BODY = [
    "...cccccc...",
    "..cccccccc..",
    ".sccccccccs.",
    ".sccccccccs.",
    "..cccccccc..",
    "..pppppppp.."
  ];
  var LEGS = [
    ["..ppp..ppp..", "..ppp..ppp..", "..bbb..bbbb."],   // עמידה
    [".ppp....ppp.", ".pp......pp.", "bbb......bbb"],   // ריצה א
    ["...pppppp...", "....pppp....", "....bbbbb..."]    // ריצה ב
  ];
  var GLASSES = { 5: ".hhgwkggwkg." };
  var LONG_HAIR = { 6: "hhh         ", 7: "hhh         ", 8: "hhh         ", 9: "hhh         ", 10: "hh          ", 11: "hh          " };
  var BUN = { 0: "hh.hhhhhh...", 1: "hhhhhhhhhh.." };

  function merge() {
    var out = {}, i, k;
    for (i = 0; i < arguments.length; i++) for (k in arguments[i]) out[k] = arguments[i][k];
    return out;
  }

  var CHARS = {
    player: {
      name: "את/ה",
      pal: { h: P.brown, s: P.skin2, c: P.orange, p: P.navy, b: P.white, x: P.red },
      over: { 0: "...xxxxxx...", 1: "..xxxxxxxx..", 2: ".xxxxxxxxxxx" }
    },
    boss: {
      name: "הבוס",
      pal: { h: P.fog, s: P.skin1, c: P.slate, p: P.dusk, b: P.ink, x: P.red, g: P.ink },
      over: merge(GLASSES, { 0: "...ssssss...", 1: "..ssssssss..", 2: ".hsssssssss.", 10: "...cwxxwc...", 11: "..cccxxccc..", 12: ".scccxxcccs." })
    },
    clerk: {
      name: "הפקיד",
      pal: { h: P.ink, s: P.skin2, c: P.white, p: P.slate, b: P.ink, x: P.navy, g: P.ink, m: P.brown },
      over: merge(GLASSES, { 8: "..ssmmmmmms.", 10: "...ccxxcc...", 11: "..cccxxccc..", 12: ".scccxxcccs." })
    },
    teacher: {
      name: "המורה",
      pal: { h: P.red, s: P.skin1, c: P.green, p: P.plum, b: P.ink, g: P.ink, x: P.white },
      over: merge(GLASSES, BUN, { 10: "...cxxxxc...", 15: ".pppppppppp." })
    },
    mom: {
      name: "אמא",
      pal: { h: P.brown, s: P.skin2, c: P.pink, p: P.navy, b: P.white },
      over: LONG_HAIR
    },
    cop: {
      name: "השוטרת",
      pal: { h: P.ink, s: P.skin3, c: P.blue, p: P.navy, b: P.ink, x: P.navy, y: P.yellow },
      over: { 0: "...xxxxxx...", 1: "..xxxxxxxx..", 2: ".xxxxxyyxxxx", 5: "hhhsswkswks.", 6: "hhhssssssss.", 11: "..ccccccyc.." }
    },
    commander: {
      name: "המפקד",
      pal: { h: P.ink, s: P.skin3, c: P.olive, p: P.olive2, b: P.ink, x: P.teal, y: P.yellow },
      over: { 0: "..xxxxxx....", 1: ".xxxxxxxxx..", 2: ".xxxxxxxxxx.", 11: "..yccccccy..", 15: "..pppppppp.." }
    },
    partner: {
      name: "בן/בת הזוג",
      pal: { h: P.ink, s: P.skin1, c: P.lilac, p: P.plum, b: P.white, x: P.red },
      over: merge(LONG_HAIR, { 12: ".scccxxcccs.", 11: "..ccxxxxcc.." })
    },
    friend: {
      name: "חבר",
      pal: { h: P.brown, s: P.skin3, c: P.yellow, p: P.slate, b: P.red, x: P.teal },
      over: { 0: "...xxxxxx...", 1: "xxxxxxxxxx..", 2: ".xxxxxxxxxx." }
    },
    neighbor: {
      name: "השכן",
      pal: { h: P.slate, s: P.skin2, c: P.white, p: P.cyan, b: P.pink, m: P.slate },
      over: { 0: ".h.hh.hh.h..", 8: "..smmmmmmms.", 10: "...sccccs...", 15: "..pwpwpwpw.." }
    },
    grandma: {
      name: "סבתא",
      pal: { h: P.white, s: P.skin1, c: P.lilac, p: P.plum, b: P.ink, g: P.ink, x: P.pink },
      over: merge(GLASSES, BUN, { 10: "..xxxxxxxx..", 11: ".xxxxxxxxxx.", 15: ".pppppppppp." })
    },
    doctor: {
      name: "הרופאה",
      pal: { h: P.brown, s: P.skin3, c: P.white, p: P.teal, b: P.white, x: P.teal, k: P.ink },
      over: merge(LONG_HAIR, { 10: "...cxxxxc...", 11: "..ckxxxxkc..", 12: ".scckxxkccs.", 13: ".sccckkcccs." })
    },
    coach: {
      name: "המאמן",
      pal: { h: P.yellow, s: P.skin2, c: P.red, p: P.ink, b: P.white, x: P.white, y: P.yellow },
      over: { 2: ".xxxxxxxxxx.", 10: "...ccccyc...", 12: ".sxccccccxs.", 13: ".sxccccccxs.", 16: "..pxp..pxp.." }
    }
  };
  var SW = 12, SH = 19;
  var BASE_PAL = { w: P.white, k: P.ink, n: P.mouth };

  function buildRows(def, legs) {
    var rows = HEAD.concat(BODY, LEGS[legs]).map(function (r) { return r.split(""); });
    var over = def.over || {};
    Object.keys(over).forEach(function (k) {
      var y = +k, src = over[k];
      // שכבה על הרגליים נשמרת רק בעמידה, כדי שהריצה תיראה נכון.
      if (y >= 16 && legs !== 0) return;
      for (var x = 0; x < SW; x++) if (src.charAt(x) !== " ") rows[y][x] = src.charAt(x);
    });
    return rows;
  }
  var spriteCache = {};
  function sprite(who, legs, flip) {
    var key = who + legs + (flip ? "f" : "");
    if (spriteCache[key]) return spriteCache[key];
    var def = CHARS[who] || CHARS.clerk;
    var rows = buildRows(def, legs);
    var c = document.createElement("canvas");
    c.width = SW; c.height = SH;
    var g = c.getContext("2d");
    for (var y = 0; y < SH; y++) for (var x = 0; x < SW; x++) {
      var ch = rows[y][x];
      if (ch === ".") continue;
      g.fillStyle = def.pal[ch] || BASE_PAL[ch] || P.ink;
      g.fillRect(flip ? SW - 1 - x : x, y, 1, 1);
    }
    spriteCache[key] = c;
    return c;
  }

  // ---------- עזרי ציור ----------
  function hash(n, salt) {
    var h = (n * 374761393 + (salt || 0) * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) >>> 0);
  }
  function mod(a, b) { return ((a % b) + b) % b; }

  var STAGES = [
    { // בוקר במדבר
      bands: [[P.sky, 0.72], [P.sky2, 0.28]], ground: P.sand, ground2: P.sand2, earth: P.sand3,
      cloud: P.white, far: "dunes", farColor: "#d8a85c", prop: "cactus"
    },
    { // צהריים בעיר
      bands: [[P.sky2, 0.6], ["#b5e2fb", 0.4]], ground: P.green, ground2: P.grass2, earth: P.earth,
      cloud: P.white, far: "city", farColor: "#8fb4d6", prop: "bush"
    },
    { // שקיעה
      bands: [[P.red, 0.16], [P.orange, 0.3], [P.amber, 0.24], [P.yellow, 0.3]], ground: P.grass2, ground2: P.teal, earth: P.dusk,
      cloud: P.orange, far: "city", farColor: P.plum, prop: "bush"
    },
    { // לילה
      bands: [[P.ink, 0.55], [P.navy, 0.45]], ground: P.dusk, ground2: "#262b44", earth: P.ink,
      cloud: P.dusk, far: "city", farColor: "#10111c", prop: "lamp"
    },
    { // החלל: רק מי שברח ממש רחוק מגיע לכאן
      bands: [["#07080f", 0.6], ["#11132a", 0.4]], ground: P.slate, ground2: P.dusk, earth: "#262b44",
      cloud: null, far: "none", farColor: P.dusk, prop: "rock"
    }
  ];
  var SPARK = [P.yellow, P.white, P.lilac, P.cyan, P.pink, P.lime];

  function Scene(canvas, opts) {
    opts = opts || {};
    this.cv = canvas;
    this.ctx = canvas.getContext("2d");
    this.reduced = !!opts.reduced;
    this.scale = 3; this.W = 130; this.H = 60;
    this.stage = 0; this.scroll = 0; this.t = 0; this.last = 0;
    this.mode = "parade";
    this.flash = 0;
    this.player = { face: 1, run: false, blink: 0, hop: false, hidden: false };
    this.chaser = null;
    this.tweens = [];
    this.dust = [];
    this.sparks = [];
    this.fx = 0;        // רמת התירוץ האחרון בזמן הבריחה: ממנה נקבעים קווי המהירות והזיקוקים
    this.fxT = 0;
    this.quake = 0;
    this.running = false;
    this._frame = this._frame.bind(this);
  }

  Scene.prototype.resize = function (cssW, cssH) {
    var s = Math.max(2, Math.round(cssW / 130));
    if (cssH > 300) s += 1;   // כשיש הרבה מקום (המקלדת סגורה), הדמויות גדולות יותר.
    var W = Math.ceil(cssW / s), H = Math.max(24, Math.ceil(cssH / s));
    if (s === this.scale && W === this.W && H === this.H) return;
    this.scale = s; this.W = W; this.H = H;
    this.cv.width = W; this.cv.height = H;
    this.cv.style.width = (W * s) + "px";
    this.cv.style.height = (H * s) + "px";
    this.draw();
  };
  Scene.prototype.earthColor = function () { return STAGES[this.stage].earth; };
  Scene.prototype.groundY = function () { return this.H - (this.H > 44 ? 9 : 6); };
  Scene.prototype.playerX = function () { return Math.round(this.W * (this.mode === "result" ? 0.5 : 0.26)) - 6; };
  Scene.prototype.chaserHome = function () { return Math.round(this.W * 0.7) - 6; };

  Scene.prototype.setMode = function (m) {
    this.mode = m; this.tweens = []; this.dust = []; this.sparks = []; this.fx = 0; this.quake = 0;
    this.player.run = m === "parade"; this.player.face = m === "parade" ? -1 : 1;
    this.player.blink = 0; this.player.hop = false;
    if (m !== "ask") this.chaser = null;
    this.draw();
  };
  Scene.prototype.setStage = function (n) {
    n = Math.max(0, Math.min(STAGES.length - 1, n));
    if (n !== this.stage) { this.stage = n; if (!this.reduced) this.flash = 0.1; }
    this.draw();
  };
  Scene.prototype.tween = function (dur, step, done) {
    if (this.reduced || !this.running) { step(1); if (done) done(); this.draw(); return; }
    this.tweens.push({ t: 0, dur: dur, step: step, done: done });
  };

  // הדמות שדורשת תירוץ נכנסת מימין.
  Scene.prototype.enter = function (who) {
    var self = this, home = this.chaserHome();
    this.tweens = [];
    this.player.run = false; this.player.face = 1; this.player.blink = 0;
    var c = this.chaser = { who: who, x: this.W + 14, walk: true, shake: 0, mark: "" };
    this.tween(0.45, function (k) { c.x = Math.round(self.W + 14 + (home - self.W - 14) * k); }, function () { c.walk = false; c.x = home; });
  };
  Scene.prototype.reject = function () {
    if (!this.chaser) return;
    var c = this.chaser;
    c.mark = "?";
    this.tween(0.5, function (k) { c.shake = k < 1 ? (Math.floor(k * 8) % 2 ? 1 : -1) : 0; }, function () { c.shake = 0; c.mark = ""; });
  };
  // בריחה: השחקן רץ שמאלה, והעולם נגלל ימינה. כל נקודה היא 3 פיקסלים.
  // ככל שהתירוץ נדיר יותר הריצה ארוכה יותר, ומעל רמה 3 יש קווי מהירות, ניצוצות וזיקוקים.
  Scene.prototype.escape = function (points, done, tier) {
    var self = this, c = this.chaser, from = this.scroll, dist = points * 3;
    var cx0 = c ? c.x : 0;
    tier = tier || 0;
    this.player.face = -1; this.player.run = true;
    if (c) c.mark = "!";
    this.fx = 0; this.fxT = 0;   // האפקטים נדלקים רק כשסולם הנדירות נעצר (boost), כדי לא לגלות את הרמה מראש
    this.tween(0.8 + points / 100 * (tier >= 5 ? 1.8 : 1.1), function (k) {
      var e = 1 - (1 - k) * (1 - k);
      self.scroll = from + dist * e;
      if (c) c.x = Math.round(cx0 + dist * e);
    }, function () {
      self.player.run = false; self.player.face = 1; self.fx = 0;
      if (self.chaser === c) self.chaser = null;
      if (done) done();
    });
  };
  Scene.prototype.boost = function (tier) { if (this.player.run) this.fx = tier; };
  // פרץ ניצוצות מנקודה, למשל מהדמות כשהתירוץ נדיר.
  Scene.prototype.burst = function (x, y, n, speed) {
    if (this.reduced) return;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
      this.sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, age: 0, life: 0.7 + Math.random() * 0.5, c: SPARK[i % SPARK.length] });
    }
  };
  // רגע השיא: הבזק, רעידה וניצוצות. רמה 4 קטן, רמה 5 גדול.
  Scene.prototype.jackpot = function (tier) {
    if (this.reduced) return;
    var gy = this.groundY(), px = this.playerX() + 6;
    if (tier >= 5) { this.flash = 0.12; this.quake = 0.7; this.burst(px, gy - 12, 46, 70); }
    else { this.quake = 0.25; this.burst(px, gy - 12, 20, 50); }
  };
  Scene.prototype.caught = function (done) {
    var self = this, c = this.chaser;
    if (!c) { if (done) done(); return; }
    var x0 = c.x, x1 = this.playerX() + 12;
    c.walk = true; c.mark = "!";
    this.tween(0.3, function (k) { c.x = Math.round(x0 + (x1 - x0) * k); }, function () {
      c.walk = false;
      self.tween(0.9, function (k) { self.player.blink = k < 1 ? k : 0; }, done);
    });
  };
  Scene.prototype.cheer = function (on) { this.player.hop = !!on; this.draw(); };

  Scene.prototype.start = function () {
    if (this.running) return;
    this.running = true; this.last = 0;
    root.requestAnimationFrame(this._frame);
  };
  Scene.prototype.stop = function () { this.running = false; };
  Scene.prototype._frame = function (now) {
    if (!this.running) return;
    var dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.last = now;
    this.update(dt);
    this.draw();
    root.requestAnimationFrame(this._frame);
  };
  Scene.prototype.update = function (dt) {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.mode === "parade" && !this.reduced) this.scroll += dt * 34;
    for (var i = 0; i < this.tweens.length; i++) {
      var tw = this.tweens[i];
      tw.t += dt;
      var k = Math.min(1, tw.t / tw.dur);
      tw.step(k);
      if (k >= 1) { this.tweens.splice(i, 1); i--; if (tw.done) tw.done(); }
    }
    if (this.player.run && !this.reduced) {
      if (!this._dustT || this.t - this._dustT > 0.14) {
        this._dustT = this.t;
        this.dust.push({ x: this.playerX() + (this.player.face < 0 ? 12 : -2), age: 0 });
      }
    }
    if (this.fx >= 5 && !this.reduced) {
      this.fxT += dt;
      if (!this._fwT || this.t - this._fwT > 0.28) {
        this._fwT = this.t;
        var fgy = this.groundY(); this.burst(8 + Math.random() * (this.W - 16), Math.round(fgy * 0.42) + Math.random() * Math.max(4, fgy * 0.33), 14, 34);
      }
    }
    for (var s = 0; s < this.sparks.length; s++) {
      var sp = this.sparks[s];
      sp.age += dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 70 * dt;
      if (sp.age > sp.life) { this.sparks.splice(s, 1); s--; }
    }
    if (this.quake > 0) {
      this.quake -= dt;
      var q = this.quake > 0 ? Math.round((Math.random() - 0.5) * 2 * (this.quake > 0.3 ? 2 : 1)) * this.scale : 0;
      this.cv.style.marginLeft = q + "px";
      this.cv.style.marginTop = (this.quake > 0 ? Math.round((Math.random() - 0.5) * 2) * this.scale : 0) + "px";
    }
    for (var d = 0; d < this.dust.length; d++) {
      this.dust[d].age += dt; this.dust[d].x += dt * 30;
      if (this.dust[d].age > 0.36) { this.dust.splice(d, 1); d--; }
    }
  };

  // ---------- ציור ----------
  Scene.prototype.draw = function () {
    var g = this.ctx, W = this.W, H = this.H, st = STAGES[this.stage], t = this.t;
    var gy = this.groundY(), i, x, y;
    g.imageSmoothingEnabled = false;

    // שמיים בפסים, עם שורת דית'רינג בין פס לפס.
    y = 0;
    for (i = 0; i < st.bands.length; i++) {
      var bh = i === st.bands.length - 1 ? gy - y : Math.round(gy * st.bands[i][1]);
      g.fillStyle = st.bands[i][0];
      g.fillRect(0, y, W, bh);
      if (i > 0) {
        for (x = 0; x < W; x += 2) { g.fillRect(x, y - 1, 1, 1); g.fillRect(x + 1, y - 2, 1, 1); }
      }
      y += bh;
    }

    // כוכבים, שמש, ירח.
    if (this.stage === 4) {
      for (i = 0; i < 70; i++) {
        var zx = mod(hash(i, 7) % W + Math.floor(this.scroll * 0.05), W), zy = hash(i, 9) % Math.max(4, gy - 2);
        if (!this.reduced && (hash(i, 3) + Math.floor(t * 3)) % 9 === 0) continue;
        g.fillStyle = i % 7 === 0 ? P.cyan : (i % 5 === 0 ? P.yellow : P.fog);
        g.fillRect(zx, zy, 1, 1);
      }
      // כדור הארץ, רחוק מאחור
      var ex = Math.round(W * 0.78), ey = Math.round(gy * 0.32), er = Math.min(11, Math.max(6, Math.round(gy * 0.22)));
      this.disc(ex, ey, er, P.blue);
      g.fillStyle = P.green;
      g.fillRect(ex - Math.round(er * 0.5), ey - Math.round(er * 0.4), Math.round(er * 0.6), Math.round(er * 0.5));
      g.fillRect(ex + 1, ey + 1, Math.round(er * 0.5), Math.round(er * 0.4));
      g.fillStyle = P.white; g.fillRect(ex - Math.round(er * 0.3), ey - er + 1, Math.round(er * 0.6), 1);
    } else if (this.stage === 3) {
      for (i = 0; i < 26; i++) {
        var sx = hash(i, 7) % W, sy = hash(i, 9) % Math.max(4, gy - 14);
        if (!this.reduced && (hash(i, 3) + Math.floor(t * 2)) % 7 === 0) continue;
        g.fillStyle = i % 5 === 0 ? P.yellow : P.fog;
        g.fillRect(sx, sy, 1, 1);
      }
      this.disc(Math.round(W * 0.8), Math.round(gy * 0.25), 5, P.white);
      g.fillStyle = P.fog; g.fillRect(Math.round(W * 0.8) - 2, Math.round(gy * 0.25) - 1, 2, 2); g.fillRect(Math.round(W * 0.8) + 1, Math.round(gy * 0.25) + 2, 1, 1);
    } else if (this.stage === 2) {
      var r2 = Math.min(15, Math.round(gy * 0.3)), cy2 = gy - Math.round(r2 * 0.55);
      this.disc(Math.round(W * 0.56), cy2, r2, "#ffe08f");
      g.fillStyle = st.bands[3][0];
      for (i = 2; i < r2; i += 3) g.fillRect(0, cy2 + i, W, 1);
    } else {
      var r0 = 6, cx0 = Math.round(W * 0.74), cy0 = Math.max(8, Math.round(gy * 0.24));
      this.disc(cx0, cy0, r0, this.stage === 0 ? P.orange : P.yellow);
      if (this.stage === 0) { g.fillStyle = P.red; g.fillRect(cx0 - r0, cy0, r0 * 2, 2); }
    }

    // עננים.
    if (this.stage < 3) {
      for (i = 0; i < 4; i++) {
        var cw = 10 + hash(i, 21) % 8;
        var cxp = mod(hash(i, 5) % (W + 40) + this.scroll * 0.12 + (this.reduced ? 0 : t * 1.5), W + 40) - 20;
        var cyp = 3 + hash(i, 11) % Math.max(3, Math.round(gy * 0.35));
        this.cloud(Math.round(cxp), cyp, cw, st.cloud);
      }
    }

    // רקע רחוק: דיונות או קו רקיע.
    g.fillStyle = st.farColor;
    if (st.far === "none") {
      // בחלל אין קו רקיע
    } else if (st.far === "dunes") {
      for (x = 0; x < W; x++) {
        var wx = x - this.scroll * 0.3;
        var dh = Math.round(4 + 3 * Math.sin(wx / 19) + 2 * Math.sin(wx / 7.3));
        g.fillRect(x, gy - dh, 1, dh);
      }
    } else {
      var CELL = 11, off = this.scroll * 0.35;
      var c0 = Math.floor((-CELL - off) / CELL), c1 = Math.ceil((W - off) / CELL);
      for (i = c0; i <= c1; i++) {
        var bx = Math.round(i * CELL + off), bh2 = 6 + hash(i, 31) % Math.max(6, Math.round(gy * 0.34));
        var bw = CELL - (hash(i, 33) % 3);
        g.fillStyle = st.farColor;
        g.fillRect(bx, gy - bh2, bw, bh2);
        if (hash(i, 35) % 4 === 0) g.fillRect(bx + 3, gy - bh2 - 3, 1, 3);
        if (this.stage === 3) {
          g.fillStyle = P.yellow;
          for (var wy = gy - bh2 + 2; wy < gy - 2; wy += 3) for (var wx2 = 1; wx2 < bw - 1; wx2 += 2) {
            if (hash(i * 97 + wy * 13 + wx2, 37) % 3 === 0) g.fillRect(bx + wx2, wy, 1, 1);
          }
        } else if (this.stage === 1) {
          g.fillStyle = "#b9d3ea";
          for (var wy1 = gy - bh2 + 2; wy1 < gy - 2; wy1 += 3) g.fillRect(bx + 1, wy1, bw - 2, 1);
        }
      }
    }

    // אדמה.
    g.fillStyle = st.ground; g.fillRect(0, gy, W, H - gy);
    g.fillStyle = st.ground2; g.fillRect(0, gy + 2, W, H - gy - 2);
    g.fillStyle = st.ground;
    var G = 6, go = Math.floor((-G - this.scroll) / G), g1 = Math.ceil((W - this.scroll) / G);
    for (i = go; i <= g1; i++) {
      if (hash(i, 41) % 3 === 0) g.fillRect(Math.round(i * G + this.scroll) + hash(i, 43) % 4, gy + 3 + hash(i, 45) % Math.max(1, H - gy - 4), 2, 1);
    }

    // עצמים בדרך.
    var PC = 46, p0 = Math.floor((-PC - this.scroll) / PC), p1 = Math.ceil((W + PC - this.scroll) / PC);
    for (i = p0; i <= p1; i++) {
      if (hash(i, 51) % 5 > 2) continue;
      var px = Math.round(i * PC + this.scroll) + hash(i, 53) % 20;
      this.prop(st.prop, px, gy, hash(i, 55));
    }

    // דמויות.
    var frame = this.reduced ? 0 : Math.floor(t * 9) % 2;
    var bob = this.reduced ? 0 : Math.floor(t * 2) % 2;
    var ppx = this.playerX();
    if (this.mode === "parade") {
      var who = ["boss", "mom", "cop", "teacher", "grandma"];
      for (i = who.length - 1; i >= 0; i--) {
        var qx = ppx + 30 + i * 16;
        if (qx > W + 2) continue;
        var f = (frame + i) % 2;
        this.actor(who[i], qx, gy, 1 + f, true, f);
      }
      this.actor("player", ppx, gy, 1 + frame, true, frame);
    } else {
      var pl = this.player;
      var hop = pl.hop && !this.reduced ? (Math.floor(t * 5) % 2 ? 3 : 0) : 0;
      var vis = !(pl.blink > 0 && Math.floor(pl.blink * 12) % 2 === 0);
      if (vis) this.actor("player", ppx, gy - hop, pl.run ? 1 + frame : 0, pl.face < 0, pl.run ? frame : (hop ? 0 : bob));
      else this.shadow(ppx, gy);
      var c = this.chaser;
      if (c) {
        this.actor(c.who, c.x + c.shake, gy, c.walk ? 1 + frame : 0, true, c.walk ? frame : 1 - bob);
        if (c.mark) this.mark(c.mark, c.x + 3, gy - SH - 9);
      }
    }
    for (i = 0; i < this.dust.length; i++) {
      var du = this.dust[i];
      g.fillStyle = this.stage >= 3 ? P.slate : P.white;
      var ds = du.age < 0.18 ? 2 : 1;
      g.fillRect(Math.round(du.x), gy - 1 - ds, ds, ds);
    }

    // קווי מהירות: מרמה 3, יותר קווים ככל שהרמה גבוהה.
    if (this.fx >= 3 && this.player.run && !this.reduced) {
      var nl = (this.fx - 2) * 5;
      for (i = 0; i < nl; i++) {
        var ly = 2 + hash(i, 61) % Math.max(4, gy - 4), ll = 6 + hash(i, 63) % 10;
        var lx = mod(hash(i, 65) % (W + 30) + t * (160 + hash(i, 67) % 120), W + 30) - 30;
        g.fillStyle = this.fx >= 5 ? (i % 3 ? P.yellow : P.white) : (this.stage >= 3 ? P.fog : P.white);
        g.fillRect(Math.round(lx), ly, ll, 1);
      }
    }
    for (i = 0; i < this.sparks.length; i++) {
      var spk = this.sparks[i];
      if (spk.age > spk.life * 0.75 && Math.floor(spk.age * 20) % 2) continue;
      g.fillStyle = spk.c;
      var sz = spk.age < spk.life * 0.4 ? 2 : 1;
      g.fillRect(Math.round(spk.x), Math.round(spk.y), sz, sz);
    }

    if (this.flash > 0) { g.fillStyle = P.white; g.fillRect(0, 0, W, H); }
  };

  Scene.prototype.disc = function (cx, cy, r, color) {
    var g = this.ctx;
    g.fillStyle = color;
    for (var dy = -r; dy <= r; dy++) {
      var w = Math.round(Math.sqrt(r * r - dy * dy));
      g.fillRect(cx - w, cy + dy, w * 2, 1);
    }
  };
  Scene.prototype.cloud = function (x, y, w, color) {
    var g = this.ctx;
    g.fillStyle = color;
    g.fillRect(x + 2, y, w - 6, 2);
    g.fillRect(x, y + 2, w, 2);
    g.fillRect(x + 3, y - 2, Math.max(2, w - 10), 2);
  };
  Scene.prototype.shadow = function (x, gy) {
    var g = this.ctx;
    g.fillStyle = "rgba(26,28,44,0.28)";
    g.fillRect(x + 1, gy, SW - 2, 1);
  };
  Scene.prototype.actor = function (who, x, gy, legs, flip, lift) {
    this.shadow(x, gy);
    this.ctx.drawImage(sprite(who, legs, flip), x, gy - SH - (legs ? lift : 0) + (legs ? 0 : -lift * 0));
  };
  var GLYPHS = { "!": ["1", "1", "1", "0", "1"], "?": ["111", "001", "011", "000", "010"] };
  Scene.prototype.mark = function (ch, x, y) {
    var g = this.ctx, gl = GLYPHS[ch];
    if (!gl || y < 0) return;
    var w = gl[0].length;
    g.fillStyle = P.ink; g.fillRect(x - 1, y - 1, w + 4, 9);
    g.fillStyle = P.white; g.fillRect(x, y, w + 2, 7);
    g.fillStyle = ch === "!" ? P.red : P.ink;
    for (var r = 0; r < gl.length; r++) for (var c = 0; c < w; c++) if (gl[r].charAt(c) === "1") g.fillRect(x + 1 + c, y + 1 + r, 1, 1);
  };
  Scene.prototype.prop = function (kind, x, gy, h) {
    var g = this.ctx;
    if (kind === "cactus") {
      var ch = 7 + h % 6;
      g.fillStyle = "#2f7a3d";
      g.fillRect(x, gy - ch, 3, ch);
      g.fillRect(x - 3, gy - ch + 3, 2, 4); g.fillRect(x - 3, gy - ch + 6, 3, 1);
      if (h % 2) { g.fillRect(x + 4, gy - ch + 2, 2, 3); g.fillRect(x + 3, gy - ch + 4, 2, 1); }
      g.fillStyle = "#1f5a2c"; g.fillRect(x + 2, gy - ch, 1, ch);
    } else if (kind === "bush") {
      if (h % 3 === 0) {
        var th = 12 + h % 5;
        g.fillStyle = this.stage === 2 ? "#3a2a35" : P.earth; g.fillRect(x + 3, gy - 5, 2, 5);
        g.fillStyle = this.stage === 2 ? "#1f6b4a" : P.green;
        g.fillRect(x, gy - th + 2, 8, th - 6); g.fillRect(x + 1, gy - th, 6, 2); g.fillRect(x - 1, gy - th + 4, 10, th - 10);
        g.fillStyle = this.stage === 2 ? "#17523a" : P.grass2; g.fillRect(x + 5, gy - th + 3, 2, th - 8);
      } else {
        g.fillStyle = this.stage === 2 ? "#1f6b4a" : "#2a8f52";
        g.fillRect(x, gy - 3, 8, 3); g.fillRect(x + 1, gy - 5, 6, 2);
        if (h % 2) { g.fillStyle = this.stage === 2 ? P.orange : P.yellow; g.fillRect(x + 2, gy - 4, 1, 1); g.fillRect(x + 5, gy - 3, 1, 1); }
      }
    } else if (kind === "rock") {
      var rw = 4 + h % 5;
      g.fillStyle = P.fog; g.fillRect(x, gy - 2, rw, 2); g.fillRect(x + 1, gy - 3, rw - 2, 1);
      g.fillStyle = P.dusk; g.fillRect(x + 1, gy - 1, rw - 1, 1);
      if (h % 3 === 0) { g.fillStyle = "#262b44"; g.fillRect(x + rw + 3, gy + 2, 5, 1); g.fillRect(x + rw + 4, gy + 3, 3, 1); }
    } else if (kind === "lamp") {
      g.fillStyle = "#0c0d16"; g.fillRect(x + 2, gy - 16, 1, 16); g.fillRect(x, gy - 17, 5, 1);
      g.fillStyle = P.yellow; g.fillRect(x, gy - 16, 2, 2);
      g.fillStyle = "rgba(255,205,117,0.18)"; g.fillRect(x - 2, gy - 14, 6, 14);
    }
  };

  root.TRScene = { Scene: Scene, CHARS: CHARS, PALETTE: P, sprite: sprite, SW: SW, SH: SH };
})(window);
