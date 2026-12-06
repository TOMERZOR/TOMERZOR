#!/usr/bin/env node
// בדיקת מאגר התירוצים. הרצה:
//   node tools/check-db.mjs                          בודק את js/data.js (הבקשות והרשימה הכללית)
//   node tools/check-db.mjs --add=DIR [--only=id,id] בודק את המאגר יחד עם תוספות מתיקייה:
//                                                    DIR/<id>.json = תירוצים חדשים לבקשה, DIR/_common.json = הרשימה הכללית
//   node tools/check-db.mjs part.json ...            בודק קובצי JSON (מערך של בקשות שלמות)
// --min-new=N דורש לפחות N תירוצים חדשים בכל קובץ תוספת. יוצא עם קוד 1 אם יש שגיאות.
import fs from "fs";
import path from "path";
import vm from "vm";
import { createRequire } from "module";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const E = require(path.join(here, "../js/engine.js"));

const WHO = ["boss", "teacher", "mom", "cop", "commander", "partner", "friend", "neighbor", "grandma", "clerk", "doctor", "coach"];
const LIMITS = { min: 15, max: 170, label: 45, labelWords: 8, altWords: 6, tier1: 10, tiers: [0, 2, 3, 3, 2, 2] };
// פעלים כלליים מדי בשביל לזהות תירוץ לבדם. ביטוי של שתי מילים ומעלה מותר.
const VAGUE = new Set("יכול יכולה רוצה רציתי צריך צריכה הלכתי באתי עשיתי אמרתי בית זמן".split(" ").map(E.norm));
const GIBBERISH = ["אבגדהוז", "גלחכג דגכדגכ", "james", "שדגכשדגכ", "asdf", "חחחח", "שדג", "שלום", "תודה", "כן"];

function loadData(file) {
  const src = fs.readFileSync(file, "utf8");
  if (file.endsWith(".json")) return { requests: JSON.parse(src), common: [] };
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { requests: ctx.window.TR_REQUESTS, common: ctx.window.TR_COMMON || [] };
}

const args = process.argv.slice(2);
const opt = (name) => { const a = args.find((x) => x.startsWith("--" + name + "=")); return a ? a.slice(name.length + 3) : ""; };
const files = args.filter((a) => !a.startsWith("--"));
const addDir = opt("add");
const only = opt("only") ? new Set(opt("only").split(",")) : null;
const minNew = Number(opt("min-new") || 0);
if (!files.length) files.push(path.join(here, "../js/data.js"));

let all = [], common = [];
for (const f of files) {
  const d = loadData(f);
  if (!Array.isArray(d.requests)) { console.error("לא מערך:", f); process.exit(1); }
  all = all.concat(d.requests.map((q) => ({ ...q, __file: path.basename(f) })));
  if (d.common.length) common = d.common;
}

const errors = [];
const added = new Map();
if (addDir) {
  for (const name of fs.readdirSync(addDir).filter((n) => n.endsWith(".json")).sort()) {
    const id = name.slice(0, -5);
    let rows;
    try { rows = JSON.parse(fs.readFileSync(path.join(addDir, name), "utf8")); }
    catch (e) { errors.push(`[${name}] JSON לא תקין: ${e.message}`); continue; }
    if (!Array.isArray(rows)) { errors.push(`[${name}] צריך להיות מערך של תירוצים`); continue; }
    if (id === "_common") { common = rows; continue; }
    const q = all.find((x) => x.id === id);
    if (!q) { errors.push(`[${name}] אין בקשה עם id כזה`); continue; }
    added.set(id, rows.length);
    q.a = q.a.concat(rows); q.__file = name;
  }
}

const err = (q, m) => errors.push(`[${q.__file}] ${q.id || "?"} "${q.text || ""}": ${m}`);
const shape = (q, rows) => rows.every((row, i) => {
  const ok = Array.isArray(row) && typeof row[0] === "string" && row[0].trim() && [1, 2, 3, 4, 5].includes(row[1]) &&
    Array.isArray(row[2]) && row[2].every((k) => typeof k === "string" && k.trim());
  if (!ok) err(q, `תירוץ ${i + 1} במבנה שגוי (צריך [תווית, דרגה 1-5, [דרכים אחרות לכתוב]]): ${JSON.stringify(row).slice(0, 80)}`);
  return ok;
});

// בדיקת המפתחות של רשימה אחת. q הוא הבקשה (או בקשה ריקה, כשבודקים את הרשימה הכללית לבדה).
function checkKeys(q, rows, own) {
  const ix = E.ready({ a: rows });
  const owner = new Map();
  ix.keys.forEach((keys, i) => {
    const label = rows[i][0];
    keys.forEach((k, j) => {
      if (owner.has(k) && owner.get(k) !== i) err(q, `"${k}" מופיע בשני תירוצים: "${rows[owner.get(k)][0]}" ו-"${label}"`);
      owner.set(k, i);
      const words = k.split(" ");
      if (k.replace(/ /g, "").length < 3) err(q, `"${label}": המפתח "${k}" קצר מדי`);
      if (words.length === 1 && ((E.isDrop(k) && /[א-תa-z]/.test(k)) || E.isNeg(k) || VAGUE.has(k))) err(q, `"${label}": המפתח "${k}" כללי מדי`);
      if (j > 0 && words.length > LIMITS.altWords) err(q, `"${label}": דרך הכתיבה "${k}" ארוכה מדי (עד ${LIMITS.altWords} מילים)`);
      const m = E.matchAnswer(own, k);
      if (m !== i) {
        const other = m < 0 ? "כלום" : `"${E.rowAt(own, m)[0]}"`;
        err(q, `"${k}" אמור לזהות את "${label}" אבל מזהה את ${other}. לשנות או למחוק את דרך הכתיבה הזו, או את המתחרה שלה`);
      }
    });
  });
}

E.setCommon([]);
E.learn(all, common);
const ids = new Map();
const texts = new Map();
const tierTotals = [0, 0, 0, 0, 0, 0];

// קודם הרשימה הכללית לבדה, ואחר כך כל בקשה כשהרשימה הכללית מאחוריה.
const commonQ = { id: "_common", text: "הרשימה הכללית", __file: "_common" };
if (common.length && (!only || only.has("_common"))) {
  if (shape(commonQ, common)) {
    common.forEach((row) => {
      if (row[1] > 2) err(commonQ, `"${row[0]}": ברשימה הכללית רק דרגות 1 ו-2`);
      if (row[0].length > LIMITS.label) err(commonQ, `"${row[0]}": תווית ארוכה מדי`);
      if (row[2].length < 2) err(commonQ, `"${row[0]}": צריך לפחות 2 דרכים אחרות לכתוב`);
    });
    const own = { a: common };
    checkKeys(commonQ, common, own);
    GIBBERISH.forEach((g) => { if (E.matchAnswer(own, g) >= 0) err(commonQ, `ג'יבריש "${g}" מתקבל`); });
  }
}
E.setCommon(common.every((r) => Array.isArray(r) && Array.isArray(r[2])) ? common : []);

for (const q of all) {
  if (ids.has(q.id)) err(q, "id כפול"); ids.set(q.id, q);
  if (typeof q.text === "string") {
    const nt = E.norm(q.text);
    if (texts.has(nt)) err(q, "בקשה כפולה (כמו " + texts.get(nt).id + ")"); texts.set(nt, q);
  }
  if (only && !only.has(q.id)) { if (Array.isArray(q.a)) q.a.forEach((r) => { if (r && tierTotals[r[1]] !== undefined) tierTotals[r[1]]++; }); continue; }
  if (!q.id || !/^[a-z0-9-]+$/.test(q.id)) err(q, "id חסר או לא תקין (רק a-z, 0-9, מקף)");
  if (typeof q.text !== "string" || !/^תירוץ /.test(q.text)) err(q, "הבקשה חייבת להתחיל במילה תירוץ");
  else if (q.text.length > 40) err(q, `בקשה ארוכה מדי (${q.text.length} תווים, עד 40)`);
  if (!q.cat || !q.catName) err(q, "חסר cat או catName");
  if (!WHO.includes(q.who)) err(q, "who חייב להיות אחד מ: " + WHO.join(", "));
  if (!Array.isArray(q.a)) { err(q, "אין רשימת תירוצים"); continue; }
  if (q.a.length < LIMITS.min || q.a.length > LIMITS.max) err(q, `צריך ${LIMITS.min} עד ${LIMITS.max} תירוצים (יש ${q.a.length})`);
  if (minNew && added.has(q.id) && added.get(q.id) < minNew) err(q, `צריך לפחות ${minNew} תירוצים חדשים (יש ${added.get(q.id)})`);
  if (!shape(q, q.a)) continue;

  const tiers = [0, 0, 0, 0, 0, 0];
  q.a.forEach((row) => {
    tiers[row[1]]++; tierTotals[row[1]]++;
    if (row[0].length > LIMITS.label) err(q, `"${row[0]}": תווית ארוכה מדי (${row[0].length}, עד ${LIMITS.label})`);
    if (row[0].trim().split(/\s+/).length > LIMITS.labelWords) err(q, `"${row[0]}": תווית ארוכה מדי (עד ${LIMITS.labelWords} מילים)`);
    if (row[2].length < 2) err(q, `"${row[0]}": צריך לפחות 2 דרכים אחרות לכתוב`);
  });
  if (tiers.slice(1).some((n, i) => n < LIMITS.tiers[i + 1])) err(q, `חלוקת דרגות חסרה: ${tiers.slice(1).join("/")} (מינימום ${LIMITS.tiers.slice(1).join("/")})`);
  if (tiers[1] > LIMITS.tier1) err(q, `יותר מדי תירוצים ברמה 1 (${tiers[1]}, עד ${LIMITS.tier1})`);

  checkKeys(q, q.a, q);
  // המילים של הבקשה עצמה לא אמורות להתקבל כתירוץ (בלי "למה" ובלי מילות השלילה שבשאלה).
  const topic = E.norm(q.text.replace(/^תירוץ /, "")).split(" ").filter((t) => !E.isNeg(t)).join(" ");
  const self = E.matchAnswer(q, topic);
  if (self >= 0) err(q, `המילים של הבקשה עצמה ("${topic}") מתקבלות כתירוץ ("${E.rowAt(q, self)[0]}"). אחת מדרכי הכתיבה שלו מורכבת רק ממילים של הבקשה`);
  GIBBERISH.forEach((g) => { if (E.matchAnswer(q, g) >= 0) err(q, `ג'יבריש "${g}" מתקבל (כ-"${E.rowAt(q, E.matchAnswer(q, g))[0]}")`); });
  if (only) console.log(`${q.id}: ${q.a.length} תירוצים${added.has(q.id) ? " (" + added.get(q.id) + " חדשים)" : ""} | לפי דרגה ${tiers.slice(1).join("/")}`);
}

const cats = {};
all.forEach((q) => { cats[q.catName] = (cats[q.catName] || 0) + 1; });
console.log(`בקשות: ${all.length} | תירוצים: ${tierTotals.reduce((a, b) => a + b, 0)} | לפי דרגה: ${tierTotals.slice(1).join(" / ")} | רשימה כללית: ${common.length}`);
if (!only) console.log("קטגוריות:", Object.entries(cats).map(([k, v]) => `${k} ${v}`).join(", "));
if (errors.length) { console.log(`\n${errors.length} שגיאות:`); errors.forEach((e) => console.log(" -", e)); process.exit(1); }
console.log(only ? "תקין." : "המאגר תקין.");
