#!/usr/bin/env node
// מוריד מהשרת את התירוצים שהמאגר למד מהשחקנים וכותב אותם כתיקיית תוספות, כדי להכניס אותם לקובץ המאגר לתמיד.
//   node tools/pull-learned.mjs DIR            כותב DIR/<id>.json לכל בקשה: רק תירוצים שהמאגר עוד לא מכיר, בלי כפילויות
//                                              (גם לא עם שגיאת הקלדה או בסדר מילים אחר)
//   node tools/check-db.mjs --add=DIR          בודק אותם
//   node tools/build-data.mjs --add=DIR        מכניס אותם ל-js/data.js
// כתובת השרת נלקחת מ-js/config.js, או מ-API_URL.
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2];
if (!dir) { console.error("שימוש: node tools/pull-learned.mjs DIR"); process.exit(1); }
const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ["config.js", "engine.js", "data.js"]) vm.runInContext(fs.readFileSync(path.join(here, "../js", f), "utf8"), ctx);
const E = ctx.window.TREngine, REQ = ctx.window.TR_REQUESTS;
const api = (process.env.API_URL || ctx.window.TR_CONFIG.apiBase || "").replace(/\/+$/, "");
if (!api) { console.error("אין כתובת שרת"); process.exit(1); }
const res = await fetch(api + "/api/learned");
const data = await res.json();
if (!data.ok) { console.error("השרת לא החזיר רשימה", data); process.exit(1); }
E.setCommon(ctx.window.TR_COMMON || []);
E.learn(REQ);
fs.mkdirSync(dir, { recursive: true });
let total = 0;
for (const [id, list] of Object.entries(data.items || {})) {
  const q = REQ.find((r) => r.id === id);
  if (!q) continue;
  const rows = [], seen = new Set();
  for (const [text, tier] of list) {
    const k = E.norm(text);
    if (!k || seen.has(k)) continue;
    const m = E.judge(q, text);
    if (m.ok && m.whole) continue;
    seen.add(k);
    const row = [text.trim(), Math.max(1, Math.min(5, tier | 0)), []];
    rows.push(row);
    q.a = q.a.concat([row]);   // the next learned excuse is checked against this one too (typos, word order)
  }
  if (!rows.length) continue;
  fs.writeFileSync(path.join(dir, id + ".json"), JSON.stringify(rows, null, 1));
  total += rows.length;
}
console.log(`${total} תירוצים חדשים נכתבו ל-${dir}`);
