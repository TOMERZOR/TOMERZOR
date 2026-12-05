# תירוצים לאייפון

המשחק מ-`../terutzim-retro` בתוך מעטפת אייפון (Capacitor). כל המשחק, המאגר והצלילים נמצאים בתוך האפליקציה, כך שהיא עובדת גם בלי רשת. התוספת היחידה מעל האתר היא רטט אמיתי של המכשיר (`native.js`): המשחק קורא לרגע בשמו (למשל `ok3`, `no`, `lose`), והקובץ מתרגם אותו לסוג הרטט של האייפון.

- מזהה האפליקציה: `com.tomerzor.terutzim`. צוות: `YBKH8C4ZU3`. אייפון בלבד, לאורך בלבד.
- אחרי כל שינוי במשחק: `npm run sync` (מעתיק את `../terutzim-retro` ל-`www` ומעדכן את פרויקט ה-Xcode).
- ארכיון: `cd ios/App && xcodebuild -project App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath ../../build/Terutzim.xcarchive -allowProvisioningUpdates archive`
- העלאה ל-TestFlight: רק דרך חלון ה-Organizer של Xcode (Distribute App). ההעלאה משורת הפקודה נכשלת במחשב הזה ("Failed to Use Accounts").
- האייקון מגיע מ-`../terutzim-retro/tools/icon.html?size=1024`, ותמונת הפתיחה מ-`splash.html`.

מצב: ארכיון 1.0 (1) נבנה, כולל הרטט. עוד לא הועלה ל-TestFlight ועוד לא נבדק על מכשיר או בסימולטור.
