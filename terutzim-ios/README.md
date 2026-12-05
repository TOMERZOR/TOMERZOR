# תירוצים לאייפון

המשחק מ-`../terutzim-retro` בתוך מעטפת אייפון (Capacitor). כל המשחק, המאגר והצלילים נמצאים בתוך האפליקציה, כך שהיא עובדת גם בלי רשת. רק השופט של התירוצים החופשיים צריך רשת: בלי רשת מתקבלים רק תירוצים מהמאגר. כתובת השופט נכנסת לאפליקציה מ-`../terutzim-retro/js/config.js` בזמן `npm run sync`, כך שאחרי פריסה ראשונה של השרת צריך לבנות גרסה חדשה. יש שתי תוספות מעל האתר. הראשונה היא רטט אמיתי של המכשיר (`native.js`): המשחק קורא לרגע בשמו (למשל `ok3`, `no`, `lose`), והקובץ מתרגם אותו לסוג הרטט של האייפון. השנייה היא התנהגות מקלדת של אפליקציה: התוסף Capacitor Keyboard במצב `resize: none` יחד עם `scrollEnabled: false` (שניהם ב-`capacitor.config.json`) מונעים מהדף להידחף למעלה או להתכווץ כשהמקלדת עולה, והמשחק מקבל את גובה המקלדת באירוע `keyboardWillShow` ומשאיר לה מקום בעצמו (ראו "פריסה ומקלדת" ב-`../terutzim-retro/js/game.js`). הפס עם החצים ו"סיום" מעל המקלדת מוסתר.

- מזהה האפליקציה: `com.tomerzor.terutzim`. צוות: `YBKH8C4ZU3`. אייפון בלבד, לאורך בלבד.
- אחרי כל שינוי במשחק: `npm run sync` (מעתיק את `../terutzim-retro` ל-`www` ומעדכן את פרויקט ה-Xcode).
- ארכיון: `cd ios/App && xcodebuild -project App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath ../../build/Terutzim.xcarchive -allowProvisioningUpdates archive`
- העלאה ל-TestFlight: רק דרך חלון ה-Organizer של Xcode (Distribute App). ההעלאה משורת הפקודה נכשלת במחשב הזה ("Failed to Use Accounts").
- האייקון מגיע מ-`../terutzim-retro/tools/icon.html?size=1024`, ותמונת הפתיחה מ-`splash.html`.

- Xcode לוקח את השם של רשומה חדשה ב-App Store Connect משם התיקייה של האפליקציה בתוך הארכיון (`App.app`), לא מ-`CFBundleName` ולא משם הארכיון. הרשומה כבר קיימת, אז זה לא משפיע על העלאות הבאות.

מצב (5.12.2026): הרשומה "תירוצים" קיימת ב-App Store Connect (Apple ID 6843453775). גרסה 1.0 (1), כולל הרטט, הועלתה ל-TestFlight ונבדקה על המכשיר של הבעלים. גרסה 1.0 (2) הועלתה באותו ערב (23:05): כפתור הפסקה, בלי זום, צליל הקלדה חדש, השופט לתירוצים חופשיים (הכתובת שלו בתוך האפליקציה) והתנהגות המקלדת החדשה. המקלדת נבדקה רק בדפדפן נסתר ובבנייה, לא מול המקלדת האמיתית, עד שהבעלים יבדוק את גרסה 2.
