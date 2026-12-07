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
  // ---------- סקינים מהחנות ----------
  // נקנים במטבעות (shop: "coins") או ביהלומים ("gems"). אותה תבנית 12×19 כמו כל הדמויות.
  var SHOP_SKINS = {
    ninja: {
      name: "נינג׳ה",
      pal: { h: P.ink, s: P.skin2, c: P.ink, p: P.ink, b: P.dusk, x: P.red },
      over: { 3: "xxxxxxxxxxx.", 4: "x.hssssssss.", 6: ".hhhhhhhhhh.", 7: ".hhhhhhhhhh.", 8: "..hhhhhhhh..", 9: "..hhhhhhhh..",
        12: ".cccccccccc.", 13: ".cccccccccc.", 14: "..xxxxxxxx.." }
    },
    chef: {
      name: "השף",
      pal: { h: P.white, s: P.skin1, c: P.white, p: P.dusk, b: P.ink, x: P.red, m: P.brown },
      over: { 0: "..hhhhhhhh..", 1: ".hhhhhhhhhh.", 2: "..hhhhhhhh..", 3: ".mmmsssssss.", 4: ".mmssssssss.", 5: ".mmsswkswks.",
        6: ".mmssssssss.", 7: ".msssssssss.", 8: "..ssmmmmmss.", 10: "...cxxxxc...", 11: "..cccckccc..", 12: ".scccckcccs.", 13: ".scccckcccs." }
    },
    pirate: {
      name: "הפיראט",
      pal: { h: P.red, s: P.skin2, c: P.white, p: P.brown, b: P.ink, x: P.navy, y: P.yellow, m: P.ink },
      over: { 2: "hhhhhhhhhhh.", 3: "hhmmsssssss.", 4: ".mmssssssss.", 5: ".mmsswkskkk.", 6: ".mmssssssks.", 8: ".mssmmnnmms.",
        9: "..mmmmmmmm..", 11: "..xxxxxxxx..", 13: ".sxxxxxxxxs.", 14: "..kkkykkkk.." }
    },
    robot: {
      name: "הרובוט",
      pal: { h: P.slate, s: P.fog, c: P.slate, p: P.dusk, b: P.ink, x: P.red, y: P.cyan },
      over: { 0: ".....x......", 1: "..hhhhhhhh..", 2: ".hhhhhhhhhh.", 3: ".hssssssssh.", 4: ".hssssssssh.", 5: ".hssyyssyysh",
        6: ".hssssssssh.", 7: ".hsskkkkksh.", 8: ".hssssssssh.", 9: "..hhhhhhhh..", 11: "..ccyxyccc..", 12: ".hccyyyycch.", 13: ".hccccccccch" }
    },
    alien: {
      name: "החייזר",
      pal: { h: P.green, s: P.lime, c: P.fog, p: P.slate, b: P.ink, x: P.yellow },
      over: { 0: "..x.....x...", 1: "...h...h....", 2: "..ssssssss..", 3: ".ssssssssss.", 4: ".ssssssssss.", 5: ".sssswksswks",
        6: ".sssskksskks", 7: ".ssssssssss.", 8: "..sssssnnss." }
    },
    dino: {
      name: "הדינוזאור",
      pal: { h: P.green, s: P.skin2, c: P.green, p: P.green, b: P.olive2, y: P.yellow },
      over: { 0: "...y.y.y....", 1: "..hhhhhhhh..", 2: ".hhhhhhhhhhh", 3: ".hhwhwhwhwhh", 11: "..ccyyyycc..", 12: ".cccyyyyccc.",
        13: "ccccyyyyccc.", 14: "c.cccccccc.." }
    },
    wizard: {
      name: "הקוסם",
      pal: { h: P.white, s: P.skin1, c: P.navy, p: P.navy, b: P.plum, x: P.blue, y: P.yellow, m: P.white },
      over: { 0: ".......x....", 1: "......xxx...", 2: ".....xxyxx..", 3: "xxxxxxxxxxx.", 4: ".hhssssssss.", 7: ".hssmmmmmms.", 8: "..smmmmmmm..", 9: "..mmmmmmmm..",
        12: ".scccyccccs.", 14: "..ccccccyc..", 15: "..cccccccc.." }
    },
    astronaut: {
      name: "האסטרונאוט",
      pal: { h: P.white, s: P.skin2, c: P.white, p: P.white, b: P.slate, x: P.red, y: P.cyan },
      over: { 0: "..hhhhhhhh..", 1: ".hhhhhhhhhh.", 2: "hhhhhhhhhhhh", 3: "hhyyyyyyyyhh", 4: "hhysssssssyh", 5: "hhysswkswkyh",
        6: "hhyssssnnsyh", 7: "hhyyyyyyyyhh", 8: "hhhhhhhhhhhh", 9: ".hhhhhhhhhh.", 11: "..ccccxxcc..", 12: ".cccccccccc.", 13: ".cccyyccccc." }
    },
    king: {
      name: "המלך",
      pal: { h: P.brown, s: P.skin2, c: P.red, p: P.plum, b: P.ink, x: P.red, y: P.yellow, g: P.lilac },
      over: { 0: "..y..y..y...", 1: "..yyyyyyyy..", 2: ".hyxyyxyyyh.", 10: "...wwwwww...", 11: "g.cccccccc..", 12: "gsccccccccs.",
        13: "gscccyccccs.", 14: "g.yyyyyyyy.." }
    },
    hero: {
      name: "סופר-תירוצן",
      shop: "gems",
      pal: { h: P.ink, s: P.skin2, c: P.blue, p: P.blue, b: P.red, x: P.red, y: P.yellow, k: P.ink },
      over: { 4: ".hhkkkkkkkk.", 5: ".hhkkwkkwkk.", 10: "x..cccccc...", 11: "xxcccyyccc..", 12: "xsccccyyccs.", 13: "xsccccccccs.",
        14: "x.yyyyyyyy.." }
    },
    neon: {
      name: "ניאון",
      shop: "gems",
      pal: { h: P.pink, s: P.cyan, c: P.ink, p: P.ink, b: P.pink, x: P.lime, k: P.ink },
      over: { 11: "..cxxxxxxc..", 12: ".sccxccxccs.", 13: ".sccxxxxccs.", 15: "..pxxxxxxp.." }
    },
    gold: {
      name: "פסל זהב",
      shop: "gems",
      pal: { h: "#e8a33a", s: P.yellow, c: "#e8a33a", p: "#c98a2c", b: "#a36d1c", x: P.white, n: "#a36d1c", w: P.white, k: "#7a4f12" },
      over: { 0: "...x........" }
    }
  };
  // דמויות של כרטיס העונה: נפתחות רק במסלול הפרימיום.
  SHOP_SKINS.samurai = {
    name: "הסמוראי", shop: "pass",
    pal: { h: P.ink, s: P.skin2, c: P.red, p: P.ink, b: P.ink, x: P.yellow, y: P.white },
    over: { 0: ".....hh.....", 1: "...hhhhhh...", 2: ".hhhhhhhhhh.", 3: ".xxxxxxxxxx.", 10: "...cxyyxc...", 11: "..xccyycccx.",
      12: ".sxcccccccxs", 13: ".scxcccxccs.", 14: "..xxxxxxxx.." }
  };
  SHOP_SKINS.vampire = {
    name: "הערפד", shop: "pass",
    pal: { h: P.ink, s: "#dfe3ee", c: P.ink, p: P.ink, b: P.ink, x: P.red, y: P.white },
    over: { 2: ".hhhhhhhhhh.", 3: ".hhhhsshhhh.", 5: ".hhssxkssxk.", 8: "..sssyssys..", 10: "xx.cyxxyc.xx", 11: "xxccyyyyccxx",
      12: "xscccyyccc.x", 13: "x.cccccccc.x", 14: "x.cccccccc.x" }
  };
  Object.keys(SHOP_SKINS).forEach(function (k) { CHARS[k] = SHOP_SKINS[k]; });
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
  // ---------- רזולוציה ----------
  // כל יחידה בעולם מצוירת כ-2×2 פיקסלים אמיתיים (D). ככה הקומפוזיציה נשארת כמו קודם,
  // אבל יש חצאי פיקסלים לפרטים: קווי מתאר, הצללות, עננים מעוגלים ותנועה חלקה יותר.
  var D = 2;
  function h2(v) { return Math.round(v * 2) / 2; }
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, k) {
    var x = rgb(a), y = rgb(b), o = [0, 1, 2].map(function (i) { return Math.round(x[i] * (1 - k) + y[i] * k); });
    return "#" + ((1 << 24) | (o[0] << 16) | (o[1] << 8) | o[2]).toString(16).slice(1);
  }

  // הדמויות: מוכפלות פי 2 עם החלקה של קצוות הצללית (Scale2x), אור מלמעלה, צל בצד וקו מתאר דק.
  function scale2x(rows) {
    var h = rows.length, w = rows[0].length, out = [], x, y;
    for (y = 0; y < h * 2; y++) out.push(new Array(w * 2));
    function at(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? "." : rows[y][x]; }
    function pickv(p, n) { return (p === "." || n === ".") ? n : p; }   // רק הקצה החיצוני מוחלק, הפרצוף נשאר כמו שהוא
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var p = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), Dn = at(x, y + 1);
      out[y * 2][x * 2] = (C === A && C !== Dn && A !== B) ? pickv(p, A) : p;
      out[y * 2][x * 2 + 1] = (A === B && A !== C && B !== Dn) ? pickv(p, B) : p;
      out[y * 2 + 1][x * 2] = (Dn === C && Dn !== B && C !== A) ? pickv(p, C) : p;
      out[y * 2 + 1][x * 2 + 1] = (B === Dn && B !== A && Dn !== C) ? pickv(p, Dn) : p;
    }
    return out;
  }
  var spriteCache = {};
  function sprite(who, legs, flip) {
    var key = who + legs + (flip ? "f" : "");
    if (spriteCache[key]) return spriteCache[key];
    var def = CHARS[who] || CHARS.clerk;
    var big = scale2x(buildRows(def, legs)), w = SW * D, h = SH * D, x, y;
    var col = big.map(function (row) { return row.map(function (ch) { return ch === "." ? null : (def.pal[ch] || BASE_PAL[ch] || P.ink); }); });
    var at = function (x, y) { return x < 0 || y < 0 || x >= w || y >= h ? null : col[y][x]; };
    var c = document.createElement("canvas");
    c.width = w + 2; c.height = h + 2;
    var g = c.getContext("2d");
    function put(x, y, color) { g.fillStyle = color; g.fillRect(flip ? w + 1 - x : x, y, 1, 1); }
    for (y = -1; y <= h; y++) for (x = -1; x <= w; x++) {
      var k = at(x, y);
      if (!k) {
        if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) put(x + 1, y + 1, P.ink);
        continue;
      }
      if (!at(x + 1, y) || !at(x + 1, y + 1) && !at(x, y + 1)) k = mix(k, P.ink, 0.22);
      else if (!at(x, y - 1) || !at(x - 1, y)) k = mix(k, P.white, 0.2);
      put(x + 1, y + 1, k);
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
      cloud: P.white, far: "dunes", farColor: "#d8a85c", prop: "cactus", haze: "#fff0c4"
    },
    { // צהריים בעיר
      bands: [[P.sky2, 0.6], ["#b5e2fb", 0.4]], ground: P.green, ground2: P.grass2, earth: P.earth,
      cloud: P.white, far: "city", farColor: "#8fb4d6", prop: "bush", haze: P.white
    },
    { // שקיעה
      bands: [[P.red, 0.16], [P.orange, 0.3], [P.amber, 0.24], [P.yellow, 0.3]], ground: P.grass2, ground2: P.teal, earth: P.dusk,
      cloud: "#f6a07a", far: "city", farColor: P.plum, prop: "bush", haze: "#fff0c4"
    },
    { // לילה
      bands: [[P.ink, 0.55], [P.navy, 0.45]], ground: P.dusk, ground2: "#262b44", earth: P.ink,
      cloud: null, far: "city", farColor: "#10111c", prop: "lamp"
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
    this.skin = "player";   // הדמות שהשחקן משחק בה (נפתחות באזורים חדשים)
    this.fire = 0;          // קומבו: להבות מאחורי הרץ
    this.tweens = [];
    this.dust = [];
    this.sparks = [];
    this.fx = 0;        // רמת התירוץ האחרון בזמן הבריחה: ממנה נקבעים קווי המהירות והזיקוקים
    this.fxT = 0;
    this.quake = 0;
    this.motes = [];
    this.shoot = null;
    this.running = false;
    this._frame = this._frame.bind(this);
  }

  // גודל היחידה כמו קודם (3 או 4 נקודות מסך), אבל כל פיקסל של הקנבס הוא מספר שלם של פיקסלים אמיתיים במכשיר,
  // כדי שהפיקסלים יהיו חדים ושווים.
  Scene.prototype.resize = function (cssW, cssH) {
    var dpr = Math.max(1, Math.min(4, root.devicePixelRatio || 1));
    var unit = Math.max(2, Math.round(cssW / 130));
    if (cssH > 300) unit += 1;   // כשיש הרבה מקום (המקלדת סגורה), הדמויות גדולות יותר.
    var q = Math.max(1, Math.round(unit * dpr / D)), px = q / dpr;
    var cw = Math.ceil(cssW / px), ch = Math.max(24 * D, Math.ceil(cssH / px));
    if (cw === this.cv.width && ch === this.cv.height && px * D === this.scale) return;
    this.scale = px * D; this.W = cw / D; this.H = ch / D;
    this.cv.width = cw; this.cv.height = ch;
    this.cv.style.width = (cw * px) + "px";
    this.cv.style.height = (ch * px) + "px";
    this._skyKey = "";
    this.draw();
  };
  Scene.prototype.earthColor = function () { return STAGES[this.stage].earth; };
  Scene.prototype.groundY = function () { return Math.floor(this.H - (this.H > 44 ? 9 : 6)); };
  Scene.prototype.playerX = function () { return Math.round(this.W * (this.mode === "result" ? 0.5 : 0.26)) - 6; };
  // איפה הרץ מצויר, בפיקסלים של המסך יחסית לפינה של הקנבס (למעבר מהלובי למשחק).
  Scene.prototype.playerBox = function () {
    var k = this.scale, gy = this.groundY();
    return { x: this.playerX() * k, y: (gy - SH) * k, w: SW * k, h: SH * k };
  };
  Scene.prototype.chaserHome = function () { return Math.round(this.W * 0.7) - 6; };
  Scene.prototype.chaserStop = function (heat) {
    var home = this.chaserHome(), near = this.playerX() + 16;
    return Math.round(home - (home - near) * Math.max(0, Math.min(3, heat || 0)) / 4);
  };
  // תגובת הרודף לתירוץ: "faint" (רמה 5, נופל על הגב עם כוכבים) או "clap" (רמה 4, קופץ ומוחא כפיים).
  Scene.prototype.react = function (pose) { if (this.chaser) { this.chaser.pose = pose || ""; if (pose) this.chaser.mark = pose === "clap" ? "♥" : ""; } };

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
  // heat: כמה הרודף כבר קרוב (0 עד 3) אחרי תירוצים חלשים; crown: שאלת בוס.
  Scene.prototype.enter = function (who, heat, crown) {
    var self = this, home = this.chaserStop(heat);
    this.tweens = [];
    this.player.run = false; this.player.face = 1; this.player.blink = 0;
    var c = this.chaser = { who: who, x: this.W + 14, walk: true, shake: 0, mark: "", crown: !!crown, pose: "" };
    this.tween(0.45, function (k) { c.x = h2(self.W + 14 + (home - self.W - 14) * k); }, function () { c.walk = false; c.x = home; });
  };
  Scene.prototype.reject = function () {
    if (!this.chaser) return;
    var c = this.chaser;
    c.mark = "?";
    this.tween(0.5, function (k) { c.shake = k < 1 ? (Math.floor(k * 8) % 2 ? 1 : -1) : 0; }, function () { c.shake = 0; c.mark = ""; });
  };
  // בריחה: השחקן רץ שמאלה, והעולם נגלל ימינה. כל נקודה היא 3 פיקסלים.
  // ככל שהתירוץ נדיר יותר הריצה ארוכה יותר, ומעל רמה 3 יש קווי מהירות, ניצוצות וזיקוקים.
  // minSec: הריצה נמשכת לפחות עד שסולם הנדירות נעצר, כדי שהאפקטים של הרמה יופיעו בזמן הריצה.
  Scene.prototype.escape = function (points, done, tier, minSec) {
    var self = this, c = this.chaser, from = this.scroll, dist = points * 3;
    var cx0 = c ? c.x : 0;
    tier = tier || 0;
    this.player.face = -1; this.player.run = true; this.escaping = true;
    if (c && !c.pose) c.mark = "!";
    this.fx = 0; this.fxT = 0;   // האפקטים נדלקים רק כשסולם הנדירות נעצר (boost), כדי לא לגלות את הרמה מראש
    this.tween(Math.max(0.8 + points / 100 * (tier >= 5 ? 1.8 : 1.1), minSec || 0), function (k) {
      // מהירות כמעט קבועה רוב הדרך ובלימה רק בסוף, כדי שהריצה תרגיש מהירה לכל אורכה.
      var e = k < 0.75 ? k / 0.75 * 0.85 : 0.85 + 0.15 * (1 - Math.pow(1 - (k - 0.75) / 0.25, 2));
      self.scroll = from + dist * e;
      if (c) c.x = h2(cx0 + dist * e);
    }, function () {
      self.player.run = false; self.player.face = 1; self.fx = 0; self.escaping = false; self.fire = 0;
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
  // עלייה לאזור חדש: הבזק, רעידה קטנה וגשם ניצוצות לרוחב כל המסך.
  Scene.prototype.levelUp = function () {
    if (this.reduced) return;
    var gy = this.groundY();
    this.flash = Math.max(this.flash, 0.1); this.quake = Math.max(this.quake, 0.3);
    for (var i = 0; i < 6; i++) this.burst(10 + i * (this.W - 20) / 5, Math.round(gy * 0.35) + (i % 2) * 8, 12, 46);
  };
  Scene.prototype.caught = function (done) {
    var self = this, c = this.chaser;
    if (!c) { if (done) done(); return; }
    var x0 = c.x, x1 = this.playerX() + 12;
    c.walk = true; c.mark = "!";
    this.tween(0.3, function (k) { c.x = h2(x0 + (x1 - x0) * k); }, function () {
      c.walk = false;
      self.tween(0.9, function (k) { self.player.blink = k < 1 ? k : 0; }, done);
    });
  };
  Scene.prototype.drawChaser = function (c, gy, frame, bob, t) {
    var g = this.ctx, x = c.x + c.shake;
    if (c.pose === "faint") {
      // שוכב על הגב: הדמות מסובבת על הרצפה, וכוכבים מסתובבים מעל הראש.
      var sp = sprite(c.who, 0, true);
      this.shadow(x + 3, gy);
      g.save(); g.translate(h2(x + 6), gy - 1); g.rotate(Math.PI / 2);
      g.drawImage(sp, -(SW + 1), -(SH + 1) / 2, SW + 1, SH + 1);   // הסיבוב מחליף רוחב וגובה; הראש יוצא בצד ימין
      g.restore();
      if (!this.reduced) for (var i = 0; i < 3; i++) {
        var a = t * 5 + i * 2.1, sx = h2(x + 14 + Math.cos(a) * 4), sy = h2(gy - 15 + Math.sin(a) * 1.4);
        g.fillStyle = P.yellow; g.fillRect(sx, sy, 1, 1); g.fillRect(sx - 0.5, sy + 0.25, 2, 0.5); g.fillRect(sx + 0.25, sy - 0.5, 0.5, 2);
      }
      return;
    }
    var lift = 0, legs = c.walk ? 1 + frame : 0;
    if (c.pose === "clap" && !this.reduced) { lift = Math.floor(t * 6) % 2 ? 2 : 0; legs = 0; }
    this.actor(c.who, x, gy - lift, legs, true, c.walk ? frame : 1 - bob);
    if (c.pose === "clap" && !this.reduced && Math.floor(t * 6) % 2) {
      g.fillStyle = P.white; g.fillRect(h2(x - 2), gy - 14 - lift, 1, 0.5); g.fillRect(h2(x - 3), gy - 12 - lift, 1, 0.5);
    }
    if (c.crown) {
      var cy = gy - SH - lift - 3.5, cx = h2(x + 2.5);
      g.fillStyle = P.ink; g.fillRect(cx - 0.5, cy - 0.5, 8, 4.5);
      g.fillStyle = P.yellow; g.fillRect(cx, cy + 1.5, 7, 2); g.fillRect(cx, cy, 1, 1.5); g.fillRect(cx + 3, cy, 1, 1.5); g.fillRect(cx + 6, cy, 1, 1.5);
      g.fillStyle = P.red; g.fillRect(cx + 3, cy + 2, 1, 1);
    }
    if (c.mark) this.mark(c.mark, x + 3, gy - SH - 9 - lift - (c.crown ? 4 : 0));
  };
  Scene.prototype.drawFire = function (x, gy, t) {
    var g = this.ctx, n = Math.min(3, this.fire), cols = [P.red, P.orange, P.yellow, P.white];
    for (var i = 0; i < 6 + n * 3; i++) {
      var ph = mod(t * 3 + hash(i, 91) % 100 / 100, 1), fx = h2(x + (hash(i, 93) % 6) + ph * (6 + n * 2));
      var hgt = Math.max(0.5, (1 - ph) * (3 + n * 2 + hash(i, 95) % 3)), fy = h2(gy - 1 - hgt - (hash(i, 97) % 5));
      g.fillStyle = cols[Math.min(3, Math.floor(ph * 4))];
      g.globalAlpha = 0.95 - ph * 0.6; g.fillRect(fx, fy, 1, Math.max(0.5, h2(hgt * 0.6)));
    }
    g.globalAlpha = 1;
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
    if (dt > 0) { this._fpsN = (this._fpsN || 0) + 1; this._fpsT = (this._fpsT || 0) + dt; if (this._fpsT >= 0.5) { this.fps = Math.round(this._fpsN / this._fpsT); this._fpsN = 0; this._fpsT = 0; } }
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
    var dsc = this.scroll - (this._lastScroll == null ? this.scroll : this._lastScroll); this._lastScroll = this.scroll;
    // מהירות הגלילה (יחידות לשנייה), מוחלקת: ממנה נקבעים טשטוש התנועה וקווי הריצה.
    if (dt > 0) this.vel = (this.vel || 0) * 0.7 + (dsc / dt) * 0.3;
    this.updateMotes(dt, dsc);
    if (this.stage >= 3 && !this.reduced) {
      if (!this.shoot && Math.random() < dt * 0.22) {
        var sgy = this.groundY();
        this.shoot = { x: this.W * (0.35 + Math.random() * 0.6), y: 2 + Math.random() * sgy * 0.35, vx: -55 - Math.random() * 25, vy: 22 + Math.random() * 10, age: 0, life: 0.6 + Math.random() * 0.3 };
      }
      if (this.shoot) { var ss = this.shoot; ss.age += dt; ss.x += ss.vx * dt; ss.y += ss.vy * dt; if (ss.age > ss.life) this.shoot = null; }
    } else this.shoot = null;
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
      this.dust[d].age += dt; this.dust[d].x += dt * 30; this.dust[d].y = (this.dust[d].y || 0) - dt * 4;
      if (this.dust[d].age > 0.36) { this.dust.splice(d, 1); d--; }
    }
  };

  // ---------- ציור ----------
  // כל הקואורדינטות ביחידות של העולם; הקנבס מוגדל פי D, אז 0.5 הוא פיקסל אמיתי אחד.
  Scene.prototype.draw = function () {
    var g = this.ctx, W = this.W, H = this.H, st = STAGES[this.stage], t = this.t;
    var gy = this.groundY(), i, x, y;
    g.setTransform(D, 0, 0, D, 0, 0);
    g.imageSmoothingEnabled = false;

    // שמיים: שמורים בתמונה מוכנה לכל שלב וגודל, כי הם לא זזים.
    g.drawImage(this.skyLayer(st, gy), 0, 0, W, gy);

    // כוכבים, שמש, ירח, כדור הארץ.
    this.heavens(st, gy, t);
    this.rays(gy, t);
    this.shootingStar();
    if (st.cloud) this.farClouds(st, gy, t);
    this.birds(st, gy, t);
    this.plane(gy, t);

    // עננים: שלוש בועות מעוגלות, צל מתחת ונקודת אור למעלה.
    if (st.cloud) {
      var cshade = mix(st.cloud, st.bands[0][0], 0.38);
      for (i = 0; i < 4; i++) {
        var cw = 12 + hash(i, 21) % 9;
        var cxp = mod(hash(i, 5) % (W + 40) + this.scroll * 0.12 + (this.reduced ? 0 : t * 1.5), W + 40) - 20;
        var cyp = 4 + hash(i, 11) % Math.max(3, Math.round(gy * 0.33));
        this.cloud(h2(cxp), cyp, cw, st.cloud, cshade);
      }
    }

    // רקע רחוק: שתי שכבות של דיונות או של בניינים, כל אחת זזה במהירות אחרת.
    if (st.far === "dunes") { this.mesas(st, gy); this.dunes(st, gy); }
    else if (st.far === "city") this.city(st, gy);

    // אדמה.
    this.trees(gy);
    this.mist(gy, t);
    this.ground(st, gy);
    this.foreground(st, gy);

    // עצמים בדרך.
    var PC = 46, p0 = Math.floor((-PC - this.scroll) / PC), p1 = Math.ceil((W + PC - this.scroll) / PC);
    for (i = p0; i <= p1; i++) {
      if (hash(i, 51) % 5 > 2) continue;
      var px = h2(i * PC + this.scroll) + hash(i, 53) % 20;
      this.prop(st.prop, px, gy, hash(i, 55));
    }

    // טשטוש תנועה (motion blur) בזמן הבריחה: העולם הקרוב נמרח לכיוון התנועה, יותר ככל שהריצה מהירה.
    var spd = this.escaping && !this.reduced ? Math.abs(this.vel || 0) : 0;
    if (spd > 15) {
      var cv = this.cv, top = Math.floor(gy * 0.42 * D), sh = cv.height - top;
      var off = Math.min(4, spd * 0.035) * D;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 0.32; g.drawImage(cv, 0, top, cv.width, sh, -Math.round(off * 0.5), top, cv.width, sh);
      g.globalAlpha = 0.18; g.drawImage(cv, 0, top, cv.width, sh, -Math.round(off), top, cv.width, sh);
      g.globalAlpha = 1;
      g.setTransform(D, 0, 0, D, 0, 0);
    }

    this.drawMotes();

    // דמויות.
    var frame = this.reduced ? 0 : Math.floor(t * 9) % 2;
    var bob = this.reduced ? 0 : Math.floor(t * 2) % 2;
    var ppx = this.playerX();
    if (this.mode === "lobby") {
      // בלובי הדמות מצוירת גדולה מעל הקנבס, אז כאן אין אף אחד.
    } else if (this.mode === "parade") {
      var who = ["boss", "mom", "cop", "teacher", "grandma"];
      for (i = who.length - 1; i >= 0; i--) {
        var qx = ppx + 30 + i * 16;
        if (qx > W + 2) continue;
        var f = (frame + i) % 2;
        this.actor(who[i], qx, gy, 1 + f, true, f);
      }
      this.actor(this.skin, ppx, gy, 1 + frame, true, frame);
    } else {
      var pl = this.player;
      var hop = pl.hop && !this.reduced ? (Math.floor(t * 5) % 2 ? 3 : 0) : 0;
      var vis = !pl.hidden && !(pl.blink > 0 && Math.floor(pl.blink * 12) % 2 === 0);
      // טשטוש תנועה של הרץ: עותקים שקופים מאחוריו בכל בריחה; בתירוץ נדיר (רמה 4 ומעלה) שובל ארוך יותר.
      if (vis && pl.run && this.escaping && !this.reduced) {
        var ghosts = this.fx >= 4 ? [[2, 0.34], [4.5, 0.2], [7, 0.12], [10, 0.06]] : [[1.5, 0.3], [3.5, 0.14]];
        for (var gi = ghosts.length - 1; gi >= 0; gi--) {
          var gf = (frame + gi + 1) % 2;
          g.globalAlpha = ghosts[gi][1]; this.actor(this.skin, h2(ppx + ghosts[gi][0]), gy - hop, 1 + gf, true, gf, true);
        }
        g.globalAlpha = 1;
      }
      // קומבו: להבות מפיקסלים מאחורי הרץ, יותר גבוהות ככל שהקומבו ארוך.
      if (this.fire && pl.run && !this.reduced) this.drawFire(ppx + 11, gy, t);
      if (vis) this.actor(this.skin, ppx, gy - hop, pl.run ? 1 + frame : 0, pl.face < 0, pl.run ? frame : (hop ? 0 : bob));
      else this.shadow(ppx, gy);
      var c = this.chaser;
      if (c) this.drawChaser(c, gy, frame, bob, t);
    }

    // אבק מהריצה: פוף קטן שמתבהר ומתכווץ.
    var dc = this.stage >= 3 ? "148,176,194" : "244,244,244";
    for (i = 0; i < this.dust.length; i++) {
      var du = this.dust[i], k = du.age / 0.36, ds = k < 0.35 ? 1.5 : k < 0.7 ? 1 : 0.5;
      g.fillStyle = "rgba(" + dc + "," + (0.9 - k * 0.6).toFixed(2) + ")";
      g.fillRect(h2(du.x), h2(gy - 0.5 - ds + (du.y || 0)), ds, ds);
    }

    // קווי ריצה: בכל בריחה, פסים לבנים קצרים שיוצאים מגב הרץ ונשארים מאחור.
    if (this.escaping && this.player.run && !this.reduced) {
      var rx = this.playerX() + 12, rlc = this.stage >= 3 ? P.fog : P.white, rsh = P.ink;
      for (i = 0; i < 7; i++) {
        var ph = mod(t * 2.6 + hash(i, 71) % 100 / 100, 1);         // כל קו נולד, מתארך ונעלם
        var rl = Math.round(4 + ph * (8 + hash(i, 73) % 10));
        var ry = h2(gy - 2 - (hash(i, 75) % 14));
        var rxs = h2(rx + ph * 14 + (hash(i, 77) % 3));
        var ra = 1 - ph * ph;
        g.globalAlpha = 0.35 * ra; g.fillStyle = rsh; g.fillRect(rxs, ry + 1, rl, 0.5);   // צל דק, כדי שהקו ייראה גם על שמיים בהירים
        g.globalAlpha = 0.95 * ra; g.fillStyle = rlc; g.fillRect(rxs, ry, rl, 1);
      }
      g.globalAlpha = 1;
    }

    // קווי מהירות: מרמה 3, יותר קווים ככל שהרמה גבוהה. קו דק עם ראש בהיר.
    if (this.fx >= 3 && this.player.run && !this.reduced) {
      var nl = (this.fx - 2) * 6;
      for (i = 0; i < nl; i++) {
        var ly = h2(2 + hash(i, 61) % Math.max(4, gy - 4)), ll = 6 + hash(i, 63) % 12;
        var lx = h2(mod(hash(i, 65) % (W + 30) + t * (160 + hash(i, 67) % 120), W + 30) - 30);
        var lc = this.fx >= 5 ? (i % 3 ? P.yellow : P.white) : (this.stage >= 3 ? P.fog : P.white);
        g.fillStyle = lc; g.globalAlpha = 0.45; g.fillRect(lx, ly, ll, 0.5);
        g.globalAlpha = 1; g.fillRect(lx + ll - 2, ly, 2, 0.5);
      }
    }
    // ניצוצות: גדולים בהתחלה, ואז נקודה דקה שמהבהבת.
    for (i = 0; i < this.sparks.length; i++) {
      var spk = this.sparks[i];
      if (spk.age > spk.life * 0.75 && Math.floor(spk.age * 20) % 2) continue;
      var sz = spk.age < spk.life * 0.35 ? 1 : 0.5;
      g.fillStyle = spk.c;
      g.fillRect(h2(spk.x), h2(spk.y), sz, sz);
      if (sz === 1) { g.globalAlpha = 0.4; g.fillRect(h2(spk.x - spk.vx * 0.03), h2(spk.y - spk.vy * 0.03), 0.5, 0.5); g.globalAlpha = 1; }
    }

    if (this.flash > 0) { g.fillStyle = P.white; g.fillRect(0, 0, W, H); }
  };

  // השמיים כתמונה מוכנה: פסים, מעבר רך בין פס לפס (גוון ביניים ונקודות לסירוגין) ואובך ליד האופק.
  Scene.prototype.skyLayer = function (st, gy) {
    var key = this.stage + "|" + this.W + "|" + gy;
    if (this._sky && this._skyKey === key) return this._sky;
    var c = this._sky || (this._sky = document.createElement("canvas"));
    var w = Math.round(this.W * D), h = Math.max(1, Math.round(gy * D));
    c.width = w; c.height = h;
    var g = c.getContext("2d"), y = 0, i, edges = [];
    function dots(color, y0, rows, every) {
      g.fillStyle = color;
      for (var r = 0; r < rows; r++) for (var x = (r % 2) * (every / 2 | 0); x < w; x += every) g.fillRect(x, y0 + r, 1, 1);
    }
    for (i = 0; i < st.bands.length; i++) {
      var bh = i === st.bands.length - 1 ? h - y : Math.round(h * st.bands[i][1]);
      g.fillStyle = st.bands[i][0]; g.fillRect(0, y, w, bh);
      if (i > 0) edges.push([y, st.bands[i - 1][0], st.bands[i][0]]);
      y += bh;
    }
    edges.forEach(function (e) {
      var y0 = e[0], mid = mix(e[1], e[2], 0.5);
      dots(mid, y0 - 6, 2, 4); dots(mid, y0 - 4, 2, 2);
      g.fillStyle = mid; g.fillRect(0, y0 - 2, w, 4);
      dots(mid, y0 + 2, 2, 2); dots(mid, y0 + 4, 2, 4);
    });
    if (this.stage === 4) this.nebula(g, w, h);
    if (st.haze) {
      var hz = mix(st.bands[st.bands.length - 1][0], st.haze, 0.45);
      dots(hz, h - 8, 2, 4); dots(hz, h - 6, 2, 2);
      g.fillStyle = hz; g.fillRect(0, h - 4, w, 4);
    }
    this._skyKey = key;
    return c;
  };

  Scene.prototype.heavens = function (st, gy, t) {
    var g = this.ctx, W = this.W, i;
    if (this.stage >= 3) {
      var n = this.stage === 4 ? 80 : 32, top = Math.max(4, gy - (this.stage === 4 ? 2 : 14));
      for (i = 0; i < n; i++) {
        var sx = h2(mod(hash(i, 7) % (W * 2) / 2 + (this.stage === 4 ? this.scroll * 0.05 : 0), W)), sy = h2((hash(i, 9) % (top * 2)) / 2);
        var tw = this.reduced ? 1 : (hash(i, 3) + Math.floor(t * 3)) % 9;
        if (tw === 0) continue;
        var big = i % 11 === 0;
        g.fillStyle = i % 7 === 0 ? P.cyan : (i % 5 === 0 ? P.yellow : (i % 2 ? P.fog : P.white));
        g.fillRect(sx, sy, 0.5, 0.5);
        if (big && tw > 4) { g.globalAlpha = 0.55; g.fillRect(sx - 0.5, sy, 1.5, 0.5); g.fillRect(sx, sy - 0.5, 0.5, 1.5); g.globalAlpha = 1; }
      }
    }
    if (this.stage === 4) {
      // כוכב לכת קטן עם טבעת
      var rx = h2(W * 0.18), ry = h2(gy * 0.2);
      this.disc(rx, ry, 3, P.lilac); g.fillStyle = mix(P.lilac, P.white, 0.4); g.fillRect(rx - 1.5, ry - 2.5, 1.5, 0.5);
      g.fillStyle = "rgba(7,8,15,0.35)"; g.fillRect(rx + 0.5, ry - 2, 2, 4.5);
      g.fillStyle = P.fog; g.fillRect(rx - 6, ry + 0.5, 12, 0.5); g.fillStyle = P.white; g.fillRect(rx - 5, ry + 1, 2, 0.5); g.fillRect(rx + 3.5, ry, 2, 0.5);
      var ex = h2(W * 0.78), ey = h2(gy * 0.32), er = Math.min(12, Math.max(6, Math.round(gy * 0.24)));
      g.globalAlpha = 0.18; this.disc(ex, ey, er + 2.5, P.cyan); g.globalAlpha = 0.35; this.disc(ex, ey, er + 1, P.sky); g.globalAlpha = 1;
      this.disc(ex, ey, er, P.blue);
      this.disc(ex - h2(er * 0.3), ey - h2(er * 0.2), h2(er * 0.34), P.green);
      this.disc(ex - h2(er * 0.05), ey - h2(er * 0.45), h2(er * 0.22), P.green);
      this.disc(ex - h2(er * 0.5), ey + h2(er * 0.15), h2(er * 0.2), P.grass2);
      this.disc(ex + h2(er * 0.35), ey + h2(er * 0.35), h2(er * 0.28), P.green);
      this.disc(ex + h2(er * 0.45), ey + h2(er * 0.5), h2(er * 0.15), P.grass2);
      g.fillStyle = P.white; g.fillRect(ex - h2(er * 0.3), ey - er + 1, h2(er * 0.6), 0.5); g.fillRect(ex - h2(er * 0.7), ey + 0.5, h2(er * 0.4), 0.5);
      // הצד המוצל
      g.fillStyle = "rgba(7,8,15,0.4)";
      for (var dy = -er; dy <= er; dy += 0.5) { var ww = h2(Math.sqrt(Math.max(0, er * er - dy * dy))); var sw2 = h2(ww * 0.7); g.fillRect(ex + ww - sw2, ey + dy, sw2, 0.5); }
    } else if (this.stage === 3) {
      var mx = h2(W * 0.8), my = h2(gy * 0.25);
      g.globalAlpha = 0.12; this.disc(mx, my, 9, P.white); g.globalAlpha = 0.2; this.disc(mx, my, 7, P.white); g.globalAlpha = 1;
      this.disc(mx, my, 5, P.white);
      g.fillStyle = "#d5dde6"; g.fillRect(mx + 1, my - 4, 2.5, 8); g.fillRect(mx + 3, my - 2.5, 1.5, 5);
      g.fillStyle = P.fog; g.fillRect(mx - 2, my - 1, 1.5, 1.5); g.fillRect(mx + 1, my + 2, 1, 1); g.fillRect(mx - 0.5, my - 3, 1, 0.5);
    } else if (this.stage === 2) {
      var r2 = Math.min(15, Math.round(gy * 0.3)), sx2 = h2(W * 0.56), cy2 = Math.round(gy * 0.5);
      this.disc(sx2, cy2, r2 + 3, mix(st.bands[2][0], P.yellow, 0.45));
      this.disc(sx2, cy2, r2, "#ffe08f");
      g.fillStyle = "#fff0c4"; g.fillRect(sx2 - h2(r2 * 0.5), cy2 - r2 + 2, h2(r2 * 0.45), 0.5);
      g.fillStyle = st.bands[3][0];
      for (i = 2; i < r2; i += 2.5) g.fillRect(0, cy2 + i, W, i > r2 * 0.5 ? 1 : 0.5);
    } else {
      var r0 = 6, cx0 = h2(W * 0.74), cy0 = Math.max(8, Math.round(gy * 0.24));
      var body = this.stage === 0 ? P.orange : P.yellow;
      var halo = st.bands[0][0]; this.disc(cx0, cy0, r0 + 4, mix(halo, P.white, 0.14)); this.disc(cx0, cy0, r0 + 2, mix(halo, "#fff0c4", 0.32));
      this.disc(cx0, cy0, r0, body);
      g.fillStyle = mix(body, P.white, 0.45); g.fillRect(cx0 - 3.5, cy0 - 3.5, 2, 1); g.fillRect(cx0 - 4, cy0 - 2.5, 1, 1.5);
      if (this.stage === 0) { g.fillStyle = P.red; g.fillRect(cx0 - r0 + 0.5, cy0 + 0.5, r0 * 2 - 1, 1); g.fillRect(cx0 - r0 + 1.5, cy0 + 2.5, r0 * 2 - 3, 0.5); }
    }
  };

  Scene.prototype.dunes = function (st, gy) {
    var g = this.ctx, W = this.W, x, wx, dh;
    var ridge = mix(st.farColor, P.white, 0.3), near = mix(st.farColor, st.ground2, 0.45);
    for (x = 0; x < W; x += 0.5) {
      wx = x - this.scroll * 0.3;
      dh = h2(4 + 3 * Math.sin(wx / 19) + 2 * Math.sin(wx / 7.3));
      g.fillStyle = st.farColor; g.fillRect(x, gy - dh, 0.5, dh);
      g.fillStyle = ridge; g.fillRect(x, gy - dh, 0.5, 0.5);
    }
    for (x = 0; x < W; x += 0.5) {
      wx = x - this.scroll * 0.55;
      dh = h2(1.5 + 1.5 * Math.sin(wx / 11 + 1) + Math.sin(wx / 4.1));
      if (dh <= 0) continue;
      g.fillStyle = near; g.fillRect(x, gy - dh, 0.5, dh);
    }
  };

  Scene.prototype.city = function (st, gy) {
    var g = this.ctx, W = this.W, i, wy, wx;
    var night = this.stage === 3, sunset = this.stage === 2;
    // שכבה רחוקה: בניינים בהירים ונמוכים יותר, בלי פרטים.
    var backC = mix(st.farColor, st.bands[st.bands.length - 1][0], 0.5), CB = 8, offB = this.scroll * 0.18;
    var b0 = Math.floor((-CB - offB) / CB), b1 = Math.ceil((W - offB) / CB);
    g.fillStyle = backC;
    for (i = b0; i <= b1; i++) {
      var hb = 4 + hash(i, 71) % Math.max(4, Math.round(gy * 0.26));
      g.fillRect(h2(i * CB + offB), gy - hb, CB - 1 - hash(i, 73) % 2, hb);
    }
    // שכבה קרובה: גג בהיר, צד מוצל, חלונות ואנטנות.
    var CELL = 11, off = this.scroll * 0.35;
    var c0 = Math.floor((-CELL - off) / CELL), c1 = Math.ceil((W - off) / CELL);
    var roof = mix(st.farColor, night ? P.navy : P.white, night ? 0.5 : 0.22), side = mix(st.farColor, P.ink, 0.22);
    var winDay = mix(st.farColor, P.white, 0.5), winDark = mix(st.farColor, P.ink, 0.12);
    for (i = c0; i <= c1; i++) {
      var bx = h2(i * CELL + off), bh2 = 6 + hash(i, 31) % Math.max(6, Math.round(gy * 0.34));
      var bw = CELL - (hash(i, 33) % 3);
      g.fillStyle = st.farColor; g.fillRect(bx, gy - bh2, bw, bh2);
      g.fillStyle = side; g.fillRect(bx + bw - 1, gy - bh2, 1, bh2);
      g.fillStyle = roof; g.fillRect(bx, gy - bh2, bw - 1, 0.5);
      if (hash(i, 35) % 4 === 0) {
        g.fillStyle = st.farColor; g.fillRect(bx + 3, gy - bh2 - 3, 0.5, 3); g.fillRect(bx + 2.5, gy - bh2 - 1, 1.5, 1);
        if (night && Math.floor(this.t * 1.5 + i) % 2) { g.fillStyle = P.red; g.fillRect(bx + 3, gy - bh2 - 3.5, 0.5, 0.5); }
      }
      for (wy = gy - bh2 + 2; wy < gy - 2; wy += 2.5) for (wx = 1.5; wx < bw - 2; wx += 2) {
        var hh = hash(i * 97 + Math.round(wy * 2) * 13 + Math.round(wx * 2), 37) % 6;
        if (night) { if (hh < 2) { g.fillStyle = hh ? P.yellow : mix(P.yellow, st.farColor, 0.5); g.fillRect(bx + wx, wy, 1, 1); } }
        else if (sunset) { if (hh === 0) { g.fillStyle = P.amber; g.fillRect(bx + wx, wy, 1, 1); } }
        else { g.fillStyle = hh === 0 ? P.white : winDay; g.fillRect(bx + wx, wy, 1, 1); g.fillStyle = winDark; g.fillRect(bx + wx, wy + 1, 1, 0.5); }
      }
    }
  };

  Scene.prototype.ground = function (st, gy) {
    var g = this.ctx, W = this.W, H = this.H, i;
    g.fillStyle = st.ground; g.fillRect(0, gy, W, H - gy);
    g.fillStyle = st.ground2; g.fillRect(0, gy + 2, W, H - gy - 2);
    // מעבר רך בין שתי השכבות של האדמה
    g.fillStyle = st.ground2;
    for (var x = 0; x < W; x += 1) g.fillRect(x + (Math.floor(x) % 2 ? 0.5 : 0), gy + 1.5, 0.5, 0.5);
    g.fillStyle = mix(st.ground, P.white, 0.28); g.fillRect(0, gy, W, 0.5);
    // גבעולים או חצץ על הקו העליון, ונקודות באדמה עצמה. הכול זז עם העולם.
    var G = 4, go = Math.floor((-G - this.scroll) / G), g1 = Math.ceil((W - this.scroll) / G);
    var blade = mix(st.ground, P.white, 0.18), speck = st.ground, dark = mix(st.ground2, P.ink, 0.2);
    for (i = go; i <= g1; i++) {
      var bx = h2(i * G + this.scroll) + (hash(i, 43) % 6) / 2, hv = hash(i, 41) % 4;
      if (hv === 0) {
        if (this.stage === 0 || this.stage === 4) { g.fillStyle = dark; g.fillRect(bx, gy + 0.5, 1, 0.5); }
        else { g.fillStyle = blade; g.fillRect(bx, gy - 1, 0.5, 1); g.fillRect(bx + 1, gy - 1.5, 0.5, 1.5); g.fillRect(bx + 2, gy - 0.5, 0.5, 0.5); }
      }
      if (hv === 1 || hv === 2) {
        g.fillStyle = hv === 1 ? speck : dark;
        g.fillRect(bx, gy + 3 + (hash(i, 45) % Math.max(2, (H - gy - 4) * 2)) / 2, hv === 1 ? 1.5 : 0.5, 0.5);
      }
    }
  };

  Scene.prototype.disc = function (cx, cy, r, color) {
    var g = this.ctx;
    g.fillStyle = color;
    for (var dy = -r; dy <= r; dy += 0.5) {
      var w = h2(Math.sqrt(Math.max(0, r * r - dy * dy)));
      if (w > 0) g.fillRect(cx - w, cy + dy, w * 2, 0.5);
    }
  };
  Scene.prototype.cloud = function (x, y, w, color, shade) {
    var g = this.ctx;
    this.disc(x + 3, y + 2.5, 2.5, color);
    this.disc(h2(x + w * 0.45), y + 1.5, 3.5, color);
    this.disc(x + w - 3.5, y + 2.5, 3, color);
    g.fillStyle = color; g.fillRect(x + 1, y + 2.5, w - 2, 2.5);
    g.fillStyle = shade; g.fillRect(x + 1.5, y + 4.5, w - 3, 0.5); g.fillRect(x + 2.5, y + 5, w - 5, 0.5);
    g.fillStyle = P.white; g.fillRect(h2(x + w * 0.45) - 1.5, y - 1.5, 2, 0.5);
  };
  Scene.prototype.shadow = function (x, gy) {
    var g = this.ctx;
    g.fillStyle = "rgba(26,28,44,0.28)";
    g.fillRect(x + 1.5, gy, SW - 3, 0.5); g.fillRect(x + 3, gy + 0.5, SW - 6, 0.5);
  };
  Scene.prototype.actor = function (who, x, gy, legs, flip, lift, ghost) {
    x = h2(x);
    if (!ghost) this.shadow(x, gy);
    this.ctx.drawImage(sprite(who, legs, flip), x - 0.5, gy - SH - (legs ? lift : 0) - 0.5, SW + 1, SH + 1);
  };
  var GLYPHS = { "!": ["1", "1", "1", "0", "1"], "?": ["111", "001", "011", "000", "010"], "♥": ["01010", "11111", "11111", "01110", "00100"] };
  Scene.prototype.mark = function (ch, x, y) {
    var g = this.ctx, gl = GLYPHS[ch];
    if (!gl || y < 0) return;
    var w = gl[0].length;
    x = h2(x);
    g.fillStyle = P.ink; g.fillRect(x - 1, y - 1, w + 4, 9); g.fillRect(x + w / 2, y + 8, 2, 1);
    g.fillStyle = P.white; g.fillRect(x - 0.5, y - 0.5, w + 3, 8);
    g.fillStyle = P.fog; g.fillRect(x - 0.5, y + 7, w + 3, 0.5);
    g.fillStyle = ch === "!" || ch === "♥" ? P.red : P.ink;
    for (var r = 0; r < gl.length; r++) for (var c = 0; c < w; c++) if (gl[r].charAt(c) === "1") g.fillRect(x + 1 + c, y + 1 + r, 1, 1);
  };
  Scene.prototype.prop = function (kind, x, gy, h) {
    var g = this.ctx;
    if (kind === "cactus") {
      var ch = 7 + h % 6;
      g.fillStyle = "#2f7a3d";
      g.fillRect(x, gy - ch + 0.5, 3, ch - 0.5); g.fillRect(x + 0.5, gy - ch, 2, 0.5);
      g.fillRect(x - 3, gy - ch + 3.5, 2, 3.5); g.fillRect(x - 2.5, gy - ch + 3, 1, 0.5); g.fillRect(x - 3, gy - ch + 6, 3, 1);
      if (h % 2) { g.fillRect(x + 4, gy - ch + 2.5, 2, 2.5); g.fillRect(x + 4.5, gy - ch + 2, 1, 0.5); g.fillRect(x + 3, gy - ch + 4, 2, 1); }
      g.fillStyle = "#4fa356"; g.fillRect(x + 0.5, gy - ch + 0.5, 0.5, ch - 1.5); g.fillRect(x - 2.5, gy - ch + 3.5, 0.5, 2.5);
      g.fillStyle = "#1f5a2c"; g.fillRect(x + 2, gy - ch + 0.5, 1, ch - 0.5);
      g.fillStyle = "#cfe8a0"; g.fillRect(x + 1.5, gy - ch + 2, 0.5, 0.5); g.fillRect(x + 1, gy - ch + 4.5, 0.5, 0.5); g.fillRect(x + 1.5, gy - ch + 7, 0.5, 0.5);
    } else if (kind === "bush") {
      var dusk = this.stage === 2;
      if (h % 3 === 0) {
        var th = 12 + h % 5;
        g.fillStyle = dusk ? "#3a2a35" : P.earth; g.fillRect(x + 3, gy - 5, 2, 5);
        g.fillStyle = dusk ? "#1f6b4a" : P.green;
        g.fillRect(x, gy - th + 2, 8, th - 6); g.fillRect(x + 1, gy - th + 0.5, 6, 1.5); g.fillRect(x + 2, gy - th, 4, 0.5); g.fillRect(x - 1, gy - th + 4, 10, th - 10);
        g.fillStyle = dusk ? "#17523a" : P.grass2; g.fillRect(x + 5, gy - th + 3, 2, th - 8); g.fillRect(x + 7, gy - th + 4.5, 1.5, th - 10.5);
        g.fillStyle = dusk ? "#2f8a5e" : P.lime; g.fillRect(x + 1.5, gy - th + 2, 1.5, 0.5); g.fillRect(x + 1, gy - th + 2.5, 0.5, 1.5);
      } else {
        g.fillStyle = dusk ? "#1f6b4a" : "#2a8f52";
        g.fillRect(x, gy - 3, 8, 3); g.fillRect(x + 1, gy - 4.5, 6, 1.5); g.fillRect(x + 2, gy - 5, 4, 0.5);
        g.fillStyle = dusk ? "#2f8a5e" : P.green; g.fillRect(x + 1.5, gy - 4, 2, 0.5); g.fillRect(x + 1, gy - 3.5, 0.5, 1);
        if (h % 2) { g.fillStyle = dusk ? P.orange : P.yellow; g.fillRect(x + 2, gy - 4, 1, 1); g.fillRect(x + 5, gy - 3, 1, 1); g.fillStyle = P.white; g.fillRect(x + 2, gy - 4, 0.5, 0.5); }
      }
    } else if (kind === "rock") {
      var rw = 4 + h % 5;
      g.fillStyle = P.fog; g.fillRect(x, gy - 2, rw, 2); g.fillRect(x + 1, gy - 3, rw - 2, 1); g.fillRect(x + 1.5, gy - 3.5, rw - 3, 0.5);
      g.fillStyle = P.white; g.fillRect(x + 1.5, gy - 3, 1, 0.5); g.fillRect(x + 0.5, gy - 2, 0.5, 0.5);
      g.fillStyle = P.dusk; g.fillRect(x + 1, gy - 1, rw - 1, 1); g.fillRect(x + rw - 1, gy - 2, 1, 1);
      if (h % 3 === 0) { g.fillStyle = "#262b44"; g.fillRect(x + rw + 3, gy + 2, 5, 1); g.fillRect(x + rw + 4, gy + 3, 3, 0.5); g.fillStyle = P.slate; g.fillRect(x + rw + 3, gy + 3, 5, 0.5); }
    } else if (kind === "lamp") {
      g.fillStyle = "rgba(255,205,117,0.10)"; g.fillRect(x - 4, gy - 13, 10, 13);
      g.fillStyle = "rgba(255,205,117,0.14)"; g.fillRect(x - 2, gy - 14, 6, 14);
      g.fillStyle = "#0c0d16"; g.fillRect(x + 2, gy - 16, 1, 16); g.fillRect(x, gy - 17, 5, 1); g.fillRect(x + 1.5, gy - 1, 2, 1);
      g.fillStyle = P.slate; g.fillRect(x + 2, gy - 16, 0.5, 15);
      g.fillStyle = P.yellow; g.fillRect(x, gy - 16, 2, 1.5); g.fillStyle = P.white; g.fillRect(x + 0.5, gy - 16, 0.5, 0.5);
    }
  };

  // ---------- רבדים ואפקטים נוספים ----------
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // ערפילית בחלל: כתמים מנוקדים (נשמרים בתמונת השמיים, אז לא עולים כלום בכל פריים).
  Scene.prototype.nebula = function (g, w, h) {
    var blobs = [[0.22, 0.38, 0.3, "#3d1f45"], [0.42, 0.24, 0.22, "#173a52"], [0.1, 0.62, 0.2, "#2a2152"], [0.58, 0.52, 0.16, "#241a3d"]];
    blobs.forEach(function (b) {
      var cx = b[0] * w, cy = b[1] * h, R = b[2] * Math.min(w, h * 1.4);
      g.fillStyle = b[3];
      for (var y = Math.max(0, Math.floor(cy - R)); y < Math.min(h, cy + R); y++) for (var x = Math.max(0, Math.floor(cx - R)); x < Math.min(w, cx + R); x++) {
        var d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy) * 1.8) / R;
        if (d < 1 && BAYER[(y % 4) * 4 + (x % 4)] / 16 < (1 - d) * (1 - d) * 0.9) g.fillRect(x, y, 1, 1);
      }
    });
  };

  // עננים רחוקים: קטנים, חיוורים ואיטיים, מאחורי העננים הרגילים.
  Scene.prototype.farClouds = function (st, gy, t) {
    var col = mix(st.cloud, st.bands[0][0], 0.45), W = this.W;
    for (var i = 0; i < 4; i++) {
      var cw = 6 + hash(i, 81) % 5;
      var x = h2(mod(hash(i, 83) % (W + 30) + this.scroll * 0.05 + (this.reduced ? 0 : t * 0.6), W + 30) - 15);
      var y = 3 + hash(i, 85) % Math.max(3, Math.round(gy * 0.22));
      this.disc(x + 2, y + 1, 1.5, col); this.disc(h2(x + cw * 0.5), y + 0.5, 2, col);
      this.ctx.fillStyle = col; this.ctx.fillRect(x + 1, y + 1, cw - 1, 1.5);
    }
  };

  // ציפורים במבנה V, מנפנפות. במדבר, בעיר ובשקיעה.
  Scene.prototype.birds = function (st, gy, t) {
    if (this.stage > 2) return;
    var g = this.ctx, W = this.W, col = this.stage === 2 ? "#3a2340" : P.dusk;
    for (var f = 0; f < 2; f++) {
      var fx = mod(t * (5 + f * 2) + this.scroll * 0.22 + f * 70, W + 60) - 30, fy = gy * (0.18 + f * 0.16) + Math.sin(t * 0.8 + f) * 1.5;
      var n = f ? 3 : 5;
      for (var i = 0; i < n; i++) {
        var row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
        var x = h2(fx - row * 3), y = h2(fy + side * row * 1.5);
        var up = this.reduced ? 0 : Math.floor(t * 6 + i * 1.3) % 2;
        g.fillStyle = col;
        g.fillRect(x + 0.5, y + 0.5, 1, 0.5);
        if (up) { g.fillRect(x, y, 0.5, 0.5); g.fillRect(x + 1.5, y, 0.5, 0.5); }
        else { g.fillRect(x, y + 1, 0.5, 0.5); g.fillRect(x + 1.5, y + 1, 0.5, 0.5); }
      }
    }
  };

  // מטוס קטן עם שובל בשמי העיר, פעם בכמה שניות.
  Scene.prototype.plane = function (gy, t) {
    if (this.stage !== 1 || this.reduced) return;
    var ph = (t % 16) / 16;
    if (ph > 0.65) return;
    var g = this.ctx, W = this.W, k = ph / 0.65, x = h2(W + 8 - k * (W + 40)), y = h2(gy * 0.14 + k * 2);
    for (var s = 0; s < 10; s++) { g.fillStyle = "rgba(255,255,255," + (0.55 - s * 0.05).toFixed(2) + ")"; g.fillRect(x + 4 + s * 3, y + 0.5, 3, 0.5 + (s > 5 ? 0.5 : 0)); }
    g.fillStyle = P.white; g.fillRect(x, y, 4, 1); g.fillRect(x + 1.5, y - 0.5, 1, 2); g.fillRect(x + 3.5, y - 1, 0.5, 1);
    g.fillStyle = P.fog; g.fillRect(x + 0.5, y + 0.5, 3, 0.5);
  };

  // קרני שמש רכות מהשמש השוקעת.
  Scene.prototype.rays = function (gy, t) {
    if (this.stage !== 2) return;
    var g = this.ctx, W = this.W, r2 = Math.min(15, Math.round(gy * 0.3)), cx = h2(W * 0.56), cy = Math.round(gy * 0.5);
    var sway = this.reduced ? 0 : Math.sin(t * 0.25) * 0.06, L = Math.max(W, gy) * 1.2;
    g.save(); g.fillStyle = "#fff0c4";
    for (var i = 0; i < 6; i++) {
      var a = -Math.PI + 0.35 + i * 0.48 + sway, wdt = 0.07 + (i % 2) * 0.04;
      g.globalAlpha = 0.07 + (i % 3) * 0.02;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      g.lineTo(cx + Math.cos(a - wdt) * L, cy + Math.sin(a - wdt) * L); g.lineTo(cx + Math.cos(a + wdt) * L, cy + Math.sin(a + wdt) * L);
      g.closePath(); g.fill();
    }
    g.restore();
  };

  // כוכב נופל בלילה ובחלל.
  Scene.prototype.shootingStar = function () {
    var s = this.shoot;
    if (!s) return;
    var g = this.ctx, k = s.age / s.life;
    for (var i = 0; i < 12; i++) {
      g.globalAlpha = Math.max(0, (1 - i / 12) * (1 - k));
      g.fillStyle = i < 2 ? P.white : P.cyan;
      g.fillRect(h2(s.x - s.vx * i * 0.012), h2(s.y - s.vy * i * 0.012), 0.5, 0.5);
    }
    g.globalAlpha = 1;
  };

  // שכבה רחוקה במדבר: מסות שטוחות באופק.
  Scene.prototype.mesas = function (st, gy) {
    var g = this.ctx, W = this.W, col = mix(st.farColor, st.bands[st.bands.length - 1][0], 0.55), top = mix(col, P.white, 0.2);
    var C = 34, off = this.scroll * 0.12, c0 = Math.floor((-C - off) / C), c1 = Math.ceil((W - off) / C);
    for (var i = c0; i <= c1; i++) {
      if (hash(i, 91) % 3 === 0) continue;
      var bx = h2(i * C + off + hash(i, 93) % 8), w = 12 + hash(i, 95) % 12, h = 5 + hash(i, 97) % 5;
      g.fillStyle = col; g.fillRect(bx, gy - h, w, h); g.fillRect(bx + 2, gy - h - 1.5, w - 4, 1.5); g.fillRect(bx - 2, gy - 2, w + 4, 2);
      g.fillStyle = top; g.fillRect(bx + 2, gy - h - 1.5, w - 4, 0.5);
    }
  };

  // שורת עצים בין הבניינים לאדמה, בעיר ובשקיעה ובלילה.
  Scene.prototype.trees = function (gy) {
    if (this.stage < 1 || this.stage > 3) return;
    var g = this.ctx, W = this.W, C = 7, off = this.scroll * 0.62;
    var body = ["", "#2f7a4a", "#3a2340", "#141626"][this.stage], hi = ["", "#4fa356", "#4d2f55", "#1d2036"][this.stage];
    var c0 = Math.floor((-C - off) / C), c1 = Math.ceil((W - off) / C);
    for (var i = c0; i <= c1; i++) {
      if (hash(i, 101) % 3 === 0) continue;
      var bx = h2(i * C + off), r = 2.5 + (hash(i, 103) % 3) * 0.5;
      g.fillStyle = body; g.fillRect(bx - 0.5, gy - 3, 1, 3);
      this.disc(bx, gy - 3 - r, r, body);
      if (hash(i, 105) % 2) this.disc(bx + r * 0.7, gy - 2.5 - r * 0.6, r * 0.7, body);
      g.fillStyle = hi; g.fillRect(bx - r * 0.5, gy - 3 - r * 1.6, h2(r * 0.6), 0.5); g.fillRect(bx - r * 0.7, gy - 3 - r * 1.3, 0.5, 1);
    }
  };

  // שכבה קרובה באדמה: אבנים ורגבים שזזים מהר יותר מהעולם, כדי שיהיה עומק.
  Scene.prototype.foreground = function (st, gy) {
    var g = this.ctx, W = this.W, H = this.H, C = 9, off = this.scroll * 1.35;
    if (H - gy < 5) return;
    var dark = mix(st.ground2, P.ink, 0.3), lite = mix(st.ground2, P.white, 0.12);
    var c0 = Math.floor((-C - off) / C), c1 = Math.ceil((W - off) / C);
    for (var i = c0; i <= c1; i++) {
      var hv = hash(i, 111) % 4;
      if (hv === 0) continue;
      var bx = h2(i * C + off + hash(i, 113) % 4), by = gy + 3.5 + (hash(i, 115) % Math.max(2, Math.round((H - gy - 5) * 2))) / 2;
      var w = 1.5 + (hash(i, 117) % 3) * 0.5;
      g.fillStyle = dark; g.fillRect(bx, by, w, 1); g.fillRect(bx + 0.5, by - 0.5, w - 1, 0.5);
      g.fillStyle = lite; g.fillRect(bx + 0.5, by - 0.5, 0.5, 0.5);
    }
  };

  // חלקיקים שמרחפים באוויר, שונים בכל אזור: גרגרי חול, עלי כותרת, גצים, גחליליות.
  var MOTES = [14, 10, 16, 12, 0];
  Scene.prototype.updateMotes = function (dt, ds) {
    if (this.reduced) { this.motes = []; return; }
    var W = this.W, gy = this.groundY(), st = this.stage;
    if (this._moteStage !== st) { this.motes = []; this._moteStage = st; }
    while (this.motes.length < MOTES[st]) this.motes.push({ x: Math.random() * W, y: st === 3 ? gy - 2 - Math.random() * 14 : 4 + Math.random() * (gy - 6), ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 0.8 });
    for (var i = 0; i < this.motes.length; i++) {
      var m = this.motes[i];
      m.ph += dt * m.sp * 2;
      m.x += ds * 0.7;
      if (st === 0) { m.x += dt * 6 * m.sp; m.y -= dt * 0.8; }
      else if (st === 1) { m.x += Math.sin(m.ph) * dt * 4; m.y += dt * 3 * m.sp; }
      else if (st === 2) { m.y -= dt * 4 * m.sp; m.x += Math.sin(m.ph) * dt * 2; }
      else if (st === 3) { m.x += Math.sin(m.ph * 0.7) * dt * 3; m.y += Math.cos(m.ph * 0.5) * dt * 2; }
      if (m.x < -2) m.x += W + 4; if (m.x > W + 2) m.x -= W + 4;
      if (m.y < 2) m.y = gy - 2; if (m.y > gy - 1) m.y = st === 3 ? gy - 14 : 3;
    }
  };
  Scene.prototype.drawMotes = function () {
    var g = this.ctx, st = this.stage;
    for (var i = 0; i < this.motes.length; i++) {
      var m = this.motes[i], x = h2(m.x), y = h2(m.y), a;
      if (st === 0) { g.fillStyle = "rgba(255,240,196," + (0.35 + 0.3 * Math.sin(m.ph)).toFixed(2) + ")"; g.fillRect(x, y, 0.5, 0.5); }
      else if (st === 1) { g.fillStyle = i % 3 ? P.pink : P.white; g.fillRect(x, y, Math.sin(m.ph) > 0 ? 1 : 0.5, 0.5); }
      else if (st === 2) { a = 0.5 + 0.5 * Math.sin(m.ph * 3); g.fillStyle = "rgba(255," + (i % 2 ? 205 : 160) + ",117," + a.toFixed(2) + ")"; g.fillRect(x, y, 0.5, 0.5); }
      else if (st === 3) {
        a = Math.max(0, Math.sin(m.ph));
        if (a < 0.1) continue;
        g.fillStyle = "rgba(167,240,112," + (a * 0.22).toFixed(2) + ")"; g.fillRect(x - 0.5, y - 0.5, 1.5, 1.5);
        g.fillStyle = "rgba(220,255,170," + a.toFixed(2) + ")"; g.fillRect(x, y, 0.5, 0.5);
      }
    }
  };

  // ערפל נמוך בלילה: נקודות חיוורות שזזות לאט מעל האדמה.
  Scene.prototype.mist = function (gy, t) {
    if (this.stage !== 3) return;
    var g = this.ctx, W = this.W, off = this.reduced ? 0 : t * 1.5 + this.scroll * 0.5;
    g.fillStyle = "rgba(148,176,194,0.16)";
    for (var r = 0; r < 4; r++) {
      var y = gy - 3 + r * 0.5, every = r < 2 ? 2 : 1.5;
      for (var x = -mod(off + r, every * 2); x < W; x += every) g.fillRect(h2(x), y, 0.5, 0.5);
    }
    g.fillStyle = "rgba(148,176,194,0.08)"; g.fillRect(0, gy - 1, W, 1);
  };

  root.TRScene = { Scene: Scene, CHARS: CHARS, SHOP_SKINS: SHOP_SKINS, PALETTE: P, sprite: sprite, SW: SW, SH: SH };
})(window);
