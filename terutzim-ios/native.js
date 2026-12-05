// תירוצים לאייפון: מה שיש רק באפליקציה. sync.mjs מעתיק את הקובץ ל-www ומחבר אותו לפני הסקריפטים של המשחק.
// באייפון אין navigator.vibrate, ולכן המשחק מקבל כאן רטט אמיתי דרך Capacitor Haptics.
(function () {
  "use strict";
  var Cap = window.Capacitor;
  if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform()) return;
  var H = (Cap.Plugins || {}).Haptics;
  if (!H) return;
  // המשחק קורא ל-vibrate עם מספר (אלפיות שנייה) או עם מערך של רטט/הפסקה. ממירים לסוגי הרטט של האייפון.
  navigator.vibrate = function (pattern) {
    try {
      if (Array.isArray(pattern)) {
        if (pattern.length >= 5) H.notification({ type: "SUCCESS" });   // תירוץ ברמה גבוהה
        else H.notification({ type: "ERROR" });                          // נגמר הזמן
      } else if (pattern >= 50) H.impact({ style: "MEDIUM" });           // תירוץ שנדחה
      else H.impact({ style: "LIGHT" });                                 // תירוץ שהתקבל
    } catch (e) {}
    return true;
  };
})();
