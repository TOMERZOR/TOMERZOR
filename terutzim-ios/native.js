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
  // פרסומות וידאו עם פרס (AdMob Rewarded), אותו תוסף ואותה גרסה כמו ב-arslate-ios (@capacitor-community/admob).
  // ה-SDK עולה רק בשימוש הראשון (כמו בערסלייט), אף פעם לא בפתיחת האפליקציה. בלי בקשת מעקב (ATT):
  // מבקשים פרסומות לא מותאמות אישית (npa). כל כישלון נגמר ב-false או ב-{status:"failed"}, אף פעם לא בשגיאה.
  //   TRNative.ads.ready(maxWaitMs = 10000) → Promise<boolean>   ה-SDK עלה וסרטון טעון (0 = רק לבדוק מה המצב עכשיו)
  //   TRNative.ads.showRewarded() → Promise<{status}>   "rewarded" = צפה וקיבל פרס (אחרי שסגר את הסרטון),
  //                                                     "closed" = סגר לפני הפרס, "failed" = לא היה מה להציג
  // ===== AdMob ids: the real rewarded unit "terutzim-rewarded-helpers" of the app "תירוצים" in AdMob =====
  // (the App ID is GADApplicationIdentifier in ios/App/App/Info.plist). Real ads only in a copy from the App Store:
  // TestFlight and Xcode builds (Store.env() → sandbox) get Google's public test unit, so nobody taps real ads
  // on the owner's own phone (AdMob closes accounts for that). If the check fails, test ads too.
  var ADMOB_REWARDED_ID = "ca-app-pub-4472181066002865/5389026530";
  var ADMOB_TEST_ID = "ca-app-pub-3940256099942544/1712485313";
  var ADS_TESTING = true;
  var Ad = P.AdMob, adsInit = null, adLoad = null, adShowing = false, adClosedCb = null;
  function settle(p, ms) {                                    // never rejects; false if it takes longer than ms
    return new Promise(function (res) {
      var t = setTimeout(function () { res(false); }, ms);
      Promise.resolve(p).then(function (v) { clearTimeout(t); res(v); }, function () { clearTimeout(t); res(false); });
    });
  }
  function adClosed() { var f = adClosedCb; adClosedCb = null; if (f) f(true); }
  function adsStart() {
    if (adsInit) return adsInit;
    if (!Ad) return Promise.resolve(false);
    adsInit = (async function () {
      try {
        var info = null;
        try {                                                 // GDPR (Google UMP), כמו בערסלייט
          info = await Ad.requestConsentInfo();
          if (info && info.isConsentFormAvailable && info.status === "REQUIRED") info = await Ad.showConsentForm();
        } catch (e) { info = null; }                          // אין טופס מוגדר ב-AdMob או אין רשת: לא חוסמים
        if (info && info.canRequestAds === false) { adsInit = null; return false; }
        var env = Store && Store.env ? await settle(Store.env(), 3000) : false;
        ADS_TESTING = !(env && env.sandbox === false);
        await Ad.initialize({ initializeForTesting: ADS_TESTING });
        try { Ad.addListener("onRewardedVideoAdDismissed", adClosed); Ad.addListener("onRewardedVideoAdFailedToShow", adClosed); } catch (e) {}
        return true;
      } catch (e) { adsInit = null; return false; }           // ננסה שוב בפעם הבאה
    })();
    return adsInit;
  }
  function adPreload() {
    if (adLoad) return adLoad;
    var p = adsStart().then(function (ok) {
      return ok && Ad.prepareRewardVideoAd({ adId: ADS_TESTING ? ADMOB_TEST_ID : ADMOB_REWARDED_ID, isTesting: ADS_TESTING, npa: true }).then(function () { return true; });
    }).catch(function () { return false; });
    adLoad = p;
    p.then(function (ok) { if (!ok && adLoad === p) adLoad = null; });
    return p;
  }
  var ads = {
    ready: function (maxWaitMs) {
      try { return settle(adPreload(), maxWaitMs == null ? 10000 : maxWaitMs).then(function (v) { return v === true; }); }
      catch (e) { return Promise.resolve(false); }
    },
    showRewarded: function () {
      if (adShowing) return Promise.resolve({ status: "failed" });
      adShowing = true;
      var run;
      try {
        run = settle(adPreload(), 15000).then(function (ok) {
          if (!ok) return "failed";
          adLoad = null;                                      // this ad is used up
          var closed = new Promise(function (res) { adClosedCb = res; });
          return Ad.showRewardVideoAd().then(function () {
            // the reward comes while the ad is still on screen: answer only after the player closes it
            return settle(closed, 120000).then(function () { return "rewarded"; });
          }, function (e) { return e && e.code === "REWARDED_AD_CANCELLED" ? "closed" : "failed"; });
        });
      } catch (e) { run = Promise.resolve("failed"); }
      return run.catch(function () { return "failed"; }).then(function (status) {
        adShowing = false; adClosedCb = null;
        setTimeout(adPreload, 1000);                          // the next ad loads right away
        return { status: status };
      });
    }
  };
  window.TRNative = { keyboard: !!P.Keyboard, store: store, ads: ads, haptic: function (kind) { (MOVES[kind] || MOVES.tap)(); } };
})();
