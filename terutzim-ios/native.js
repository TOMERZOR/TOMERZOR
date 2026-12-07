// תירוצים לאייפון: מה שיש רק באפליקציה. sync.mjs מעתיק את הקובץ ל-www ומחבר אותו לפני הסקריפטים של המשחק.
// רטט: באייפון אין navigator.vibrate, ולכן המשחק מקבל כאן רטט אמיתי דרך Capacitor Haptics.
// המשחק קורא ל-TRSfx.haptic(שם של רגע), ו-sfx.js מעביר את השם לכאן (window.TRNative.haptic).
// מקלדת: התוסף Capacitor Keyboard (ההגדרות ב-capacitor.config.json) מונע מהדף לזוז או להתכווץ כשהיא עולה,
// ושולח לחלון את האירועים keyboardWillShow ו-keyboardWillHide. המשחק (game.js) מקשיב להם ומשאיר למקלדת מקום בעצמו.
// הדגל keyboard אומר למשחק שהוא רץ בתוך האפליקציה ושהאירועים האלה יגיעו.
(function () {
  "use strict";
  var Cap = window.Capacitor;
  if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform()) return;
  var P = Cap.Plugins || {}, H = P.Haptics;
  function impact(style) { try { if (H) H.impact({ style: style }); } catch (e) {} }
  function note(type) { try { if (H) H.notification({ type: type }); } catch (e) {} }
  function later(ms, fn) { setTimeout(fn, ms); }
  var MOVES = {
    tap: function () { impact("LIGHT"); },                    // לחיצה על כפתור
    ask: function () { impact("MEDIUM"); },                   // בקשה חדשה הופיעה
    tick: function () { impact("LIGHT"); },                   // 5 ו-4 שניות לסוף
    last: function () { impact("MEDIUM"); },                  // 3, 2, 1
    no: function () { note("WARNING"); },                     // התירוץ נדחה
    ok1: function () { impact("LIGHT"); },                    // התירוץ התקבל, לפי רמה
    ok2: function () { impact("MEDIUM"); },
    ok3: function () { impact("HEAVY"); },
    ok4: function () { note("SUCCESS"); },
    ok5: function () { note("SUCCESS"); later(220, function () { impact("HEAVY"); }); later(380, function () { impact("HEAVY"); }); },
    lose: function () { note("ERROR"); },                     // נגמר הזמן
    end: function () { impact("MEDIUM"); },                   // סוף הסבב
    best: function () { note("SUCCESS"); later(250, function () { impact("HEAVY"); }); }   // שיא חדש
  };
  // יהלומים: קנייה ב-App Store דרך StorePlugin.swift (StoreKit 2). המשחק מוסיף יהלומים לכל עסקה פעם אחת,
  // ורק אחר כך קורא ל-finish, כך שקנייה שנקטעה באמצע מגיעה שוב בפתיחה הבאה (pending) ולא הולכת לאיבוד.
  var Store = null;
  try { Store = Cap.registerPlugin ? Cap.registerPlugin("Store") : P.Store; } catch (e) {}
  var store = Store ? {
    products: function (ids) { return Store.products({ ids: ids }).then(function (r) { return r.products || []; }); },
    buy: function (id) { return Store.buy({ id: id }); },
    pending: function () { return Store.pending().then(function (r) { return r.items || []; }); },
    finish: function (tid) { return Store.finish({ transactionId: String(tid) }); },
    onTx: function (cb) { Store.addListener("transaction", cb); }
  } : null;
  window.TRNative = { keyboard: !!P.Keyboard, store: store, haptic: function (kind) { (MOVES[kind] || MOVES.tap)(); } };
})();
