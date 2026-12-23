# ממ״ש קל

האפליקציה של צוות 5 בקורס מפקדים: הלוז, המשימות והאנשים במקום אחד, בניהול הממ״ש של השבוע.

- **לוז**: מה קורה עכשיו וכמה זמן נשאר, ימים קדימה ואחורה, דחייה של כל ההמשך בלחיצה, העתקת יום, שליחה בווצאפ. שינוי מופיע מיד אצל כולם.
- **משימות**: לפי תחומים (רפואה, לוגיסטיקה, חינוך ופיקוד, מטלות, ומה שמוסיפים), עם אחראים ותאריך יעד. תחת רפואה יש הרשמה למסדר חובש; רק הממ״ש רואה שמות, והרשימה נמחקת בסוף היום.
- **צוות**: הודעה בווצאפ או שיחה בלחיצה, התואר ממ״ש למי שמוביל השבוע, ותוארי נע״ת. הממ״ש היוצא מעביר את התפקיד.
- **לוז שלם בבת אחת**: מדביקים לוז כתוב או כותבים שורה אחרי שורה, בודקים ומוסיפים הכול בלחיצה אחת.
- **הרשמה בקישור**: הממ״ש שולח קישור אחד לקבוצה, וכל אחד נרשם עם שם, טלפון והנע״ת שלו. לכל אדם נע״ת אחד לכל היותר. הקישור נסגר אחרי שבוע, או בלחיצה.
- **נע״תים**: לכל נע״ת מקום משלו עם טבלאות מעקב לאורך שבועות הקורס, משימות ועדכונים.
- **התראות לטלפון** על שינוי בלוז, משימה חדשה ועדכון של נע״ת. באייפון הן עובדות רק אחרי הוספה למסך הבית (iOS 16.4 ומעלה).

## How it is built

| Folder | What |
| --- | --- |
| `app/` | React 19, Vite, Tailwind 4 and [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) (MIT, copied unchanged into `app/src/components/liquid-glass`) |
| `app/logo.mjs` | Draws the team's emblem and the app's own icon. The font is Rubik (SIL OFL, `rubik-OFL.txt`) |
| `shared/core.ts` | Every rule: who may do what, what each person may see, who is notified. Used by the server and by the demo |
| `server/` | A Cloudflare Worker with one SQLite Durable Object, a WebSocket for live updates and Web Push |
| `index.html`, `assets/`, `sw.js`, … | The built app that GitHub Pages serves. Do not edit; run the build |

This repository is public. Names, phone numbers and the schedule are only on the server; personal links are kept there as hashes.

```sh
cd mamash/server && npm ci && npm test && npm run dev      # server on :8799
cd mamash/app && npm ci && npm run dev                     # app; VITE_API=http://127.0.0.1:8799 for the local server, ?demo for made-up data
npm run build                                              # writes the site into mamash/
npm run build:demo                                         # one HTML file with made-up people, no server
```

A new team starts once, from the link `…/mamash/#setup=<key>`. `SETUP_HASH` in `server/wrangler.toml` is the SHA-256 (base64url) of that key.
