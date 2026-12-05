#!/usr/bin/env node
// בדיקת מאגר התירוצים. הרצה:
//   node tools/check-db.mjs                 בודק את js/data.js
//   node tools/check-db.mjs part.json ...   בודק קובצי JSON (מערך של בקשות)
// יוצא עם קוד 1 אם יש שגיאות.
import fs from "fs";
import path from "path";
import vm from "vm";
import { createRequire } from "module";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const E = require(path.join(here, "../js/engine.js"));

const WHO = ["boss", "teacher", "mom", "cop", "commander", "partner", "friend", "neighbor", "grandma", "clerk", "doctor", "coach"];
// מילים כלליות מדי בשביל לזהות תירוץ לבדן. ביטוי של שתי מילים ומעלה מותר גם אם כולו מילים כאלה ("אין לי זמן", "זה לא אני").
const STOP = new Set(("לא כן יש אין זה זאת זו אני אתה את הוא היא הם אנחנו היה היתה היו שלי שלך שלו לי לך לו כי אבל גם רק עוד כבר מאוד " +
  "פה שם מה מי איך למה מתי כל כלום משהו מישהו דבר פשוט ככה בגלל אז או אם עם על אל של בבית בית היום אתמול מחר עכשיו זמן טוב רע הרבה קצת " +
  "יכול יכולה רוצה רציתי צריך צריכה הייתי היית הלכתי באתי עשיתי אמרתי").split(" ").map(E.norm));

function loadData(file) {
  const src = fs.readFileSync(file, "utf8");
  if (file.endsWith(".json")) return JSON.parse(src);
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.window.TR_REQUESTS;
}

const files = process.argv.slice(2);
if (!files.length) files.push(path.join(here, "../js/data.js"));
let all = [];
for (const f of files) {
  const d = loadData(f);
  if (!Array.isArray(d)) { console.error("לא מערך:", f); process.exit(1); }
  all = all.concat(d.map((q) => ({ ...q, __file: path.basename(f) })));
}

const errors = [];
const warn = [];
const err = (q, m) => errors.push(`[${q.__file}] ${q.id || "?"} "${q.text || ""}": ${m}`);
const ids = new Map();
const texts = new Map();
const tierTotals = [0, 0, 0, 0, 0, 0];

for (const q of all) {
  if (!q.id || !/^[a-z0-9-]+$/.test(q.id)) err(q, "id חסר או לא תקין (רק a-z, 0-9, מקף)");
  if (ids.has(q.id)) err(q, "id כפול"); ids.set(q.id, q);
  if (typeof q.text !== "string" || !/^תירוץ /.test(q.text)) err(q, "הבקשה חייבת להתחיל במילה תירוץ");
  else {
    if (q.text.length > 40) err(q, `בקשה ארוכה מדי (${q.text.length} תווים, עד 40)`);
    const nt = E.norm(q.text);
    if (texts.has(nt)) err(q, "בקשה כפולה (כמו " + texts.get(nt).id + ")"); texts.set(nt, q);
  }
  if (!q.cat || !q.catName) err(q, "חסר cat או catName");
  if (!WHO.includes(q.who)) err(q, "who חייב להיות אחד מ: " + WHO.join(", "));
  if (!Array.isArray(q.a) || q.a.length < 15 || q.a.length > 25) { err(q, `צריך 15 עד 25 תירוצים (יש ${q.a ? q.a.length : 0})`); if (!Array.isArray(q.a)) continue; }

  const tiers = [0, 0, 0, 0, 0, 0];
  let bad = false;
  q.a.forEach((row, i) => {
    if (!Array.isArray(row) || typeof row[0] !== "string" || !Array.isArray(row[2])) { err(q, `תירוץ ${i + 1} במבנה שגוי`); bad = true; return; }
    if (![1, 2, 3, 4, 5].includes(row[1])) { err(q, `"${row[0]}": דרגה חייבת להיות 1 עד 5`); bad = true; return; }
    tiers[row[1]]++; tierTotals[row[1]]++;
    if (row[0].length > 30) err(q, `"${row[0]}": תווית ארוכה מדי (${row[0].length}, עד 30)`);
    if (row[2].length < 2) err(q, `"${row[0]}": צריך לפחות 2 דרכים אחרות לכתוב`);
  });
  if (bad) continue;
  if (tiers[1] < 2 || tiers[2] < 3 || tiers[3] < 3 || tiers[4] < 2 || tiers[5] < 2) err(q, `חלוקת דרגות חסרה: ${tiers.slice(1).join("/")} (מינימום 2/3/3/2/2)`);
  if (tiers[1] > 4) err(q, `יותר מדי תירוצים ברמה 1 (${tiers[1]}, עד 4)`);

  const pq = E.prepare({ a: q.a });
  const owner = new Map();
  pq.keys.forEach((keys, i) => {
    keys.forEach((k) => {
      const label = q.a[i][0];
      if (owner.has(k) && owner.get(k) !== i) err(q, `"${k}" מופיע בשני תירוצים: "${q.a[owner.get(k)][0]}" ו-"${label}"`);
      owner.set(k, i);
      if (k.replace(/ /g, "").length < 3) err(q, `"${label}": המפתח "${k}" קצר מדי`);
      if (k.indexOf(" ") === -1 && STOP.has(k)) err(q, `"${label}": המפתח "${k}" כללי מדי`);
      if (k.indexOf(" ") !== -1 && k.replace(/ /g, "").length < 4) err(q, `"${label}": המפתח "${k}" קצר מדי`);
      if (k.split(" ").length > 5) err(q, `"${label}": המפתח "${k}" ארוך מדי (עד 5 מילים)`);
      const m = E.matchAnswer(pq, k);
      if (m !== i) err(q, `"${k}" אמור לזהות את "${label}" אבל מזהה את "${m < 0 ? "כלום" : q.a[m][0]}"`);
    });
  });
  // המילים של הבקשה עצמה לא אמורות להתקבל כתירוץ.
  const self = E.matchAnswer(pq, q.text.replace(/^תירוץ /, ""));
  if (self >= 0) err(q, `הטקסט של הבקשה עצמה מתקבל כתירוץ ("${q.a[self][0]}")`);
  // ג'יבריש לא מתקבל.
  ["אבגדהוז", "גלחכג דגכדגכ", "james", "שדגכשדגכ"].forEach((g) => { if (E.matchAnswer(pq, g) >= 0) err(q, `ג'יבריש "${g}" מתקבל`); });
}

const cats = {};
all.forEach((q) => { cats[q.catName] = (cats[q.catName] || 0) + 1; });
console.log(`בקשות: ${all.length} | תירוצים: ${tierTotals.reduce((a, b) => a + b, 0)} | לפי דרגה: ${tierTotals.slice(1).join(" / ")}`);
console.log("קטגוריות:", Object.entries(cats).map(([k, v]) => `${k} ${v}`).join(", "));
warn.forEach((w) => console.log("אזהרה:", w));
if (errors.length) { console.log(`\n${errors.length} שגיאות:`); errors.forEach((e) => console.log(" -", e)); process.exit(1); }
console.log("המאגר תקין.");
