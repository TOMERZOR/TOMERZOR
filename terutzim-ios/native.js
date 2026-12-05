// תירוצים לאייפון: מה שיש רק באפליקציה. sync.mjs מעתיק את הקובץ ל-www ומחבר אותו לפני הסקריפטים של המשחק.
// באייפון אין navigator.vibrate, ולכן המשחק מקבל כאן רטט אמיתי דרך Capacitor Haptics.
// המשחק קורא ל-TRSfx.haptic(שם של רגע), ו-sfx.js מעביר את השם לכאן (window.TRNative.haptic).
(function () {
  "use strict";
  var Cap = window.Capacitor;
  if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform()) return;
  var H = (Cap.Plugins || {}).Haptics;
  if (!H) return;
  function impact(style) { try { H.impact({ style: style }); } catch (e) {} }
  function note(type) { try { H.notification({ type: type }); } catch (e) {} }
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
  window.TRNative = { haptic: function (kind) { (MOVES[kind] || MOVES.tap)(); } };
})();
