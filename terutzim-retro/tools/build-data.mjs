#!/usr/bin/env node
// כותב את קובץ הנתונים של המשחק (js/data.js).
//   node tools/build-data.mjs                              כותב מחדש את js/data.js מתוך עצמו (מיון וניקוי)
//   node tools/build-data.mjs --add=DIR[,DIR...]           מוסיף למאגר הקיים תוספות: DIR/<id>.json = תירוצים חדשים
//                                                          לבקשה, DIR/_common.json = הרשימה הכללית (מחליפה את הקיימת)
//   node tools/build-data.mjs part1.json ... [--drop=id]   בונה מאפס מקובצי JSON של בקשות שלמות
// --drop משמיט בקשות לפי id. אחרי כל שינוי: node tools/check-db.mjs
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "../js/data.js");
const args = process.argv.slice(2);
const opt = (name) => args.filter((a) => a.startsWith("--" + name + "=")).flatMap((a) => a.slice(name.length + 3).split(","));
const files = args.filter((a) => !a.startsWith("--"));
const drop = new Set(opt("drop"));

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(out, "utf8"), ctx);
let all = ctx.window.TR_REQUESTS, common = ctx.window.TR_COMMON || [];
if (files.length) { all = []; for (const f of files) all = all.concat(JSON.parse(fs.readFileSync(f, "utf8"))); }

let addedRows = 0;
for (const dir of opt("add")) {
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith(".json")).sort()) {
    const rows = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    const id = name.slice(0, -5);
    if (id === "_common") { common = rows; continue; }
    const q = all.find((x) => x.id === id);
    if (!q) throw new Error("אין בקשה " + id + " (" + path.join(dir, name) + ")");
    q.a = q.a.concat(rows); addedRows += rows.length;
  }
}

const seen = new Set();
all = all.filter((q) => (drop.has(q.id) || seen.has(q.id) ? false : (seen.add(q.id), true)));
const row = (r) => [r[0].trim(), r[1], r[2].map((k) => k.trim())];
const byTier = (a) => a.map((r, i) => [r, i]).sort((x, y) => x[0][1] - y[0][1] || x[1] - y[1]).map((x) => row(x[0]));
const lines = all.map((q) => "  " + JSON.stringify({ id: q.id, cat: q.cat, catName: q.catName, who: q.who, text: q.text, a: byTier(q.a) }));
const head = "/* תירוצים רטרו: מאגר הבקשות והתירוצים.\n" +
  "   כל בקשה: id, cat, catName, who (מי דורש את התירוץ), text, ו-a: רשימת תירוצים.\n" +
  "   כל תירוץ: [תווית, רמה 1-5 (1 תירוץ עלוב ... 5 התירוץ האולטימטיבי), [דרכים אחרות לכתוב אותו]].\n" +
  "   TR_COMMON: תירוצים כלליים שמתקבלים בכל בקשה, ברמות 1 ו-2 בלבד.\n" +
  "   אחרי כל שינוי להריץ: node tools/check-db.mjs */\n";
fs.writeFileSync(out, head + "window.TR_REQUESTS = [\n" + lines.join(",\n") + "\n];\n" +
  "window.TR_COMMON = [\n" + byTier(common).map((r) => "  " + JSON.stringify(r)).join(",\n") + "\n];\n");
console.log("נכתבו " + all.length + " בקשות, " + all.reduce((n, q) => n + q.a.length, 0) + " תירוצים" +
  (addedRows ? " (" + addedRows + " חדשים)" : "") + " ו-" + common.length + " תירוצים כלליים ל-js/data.js");
