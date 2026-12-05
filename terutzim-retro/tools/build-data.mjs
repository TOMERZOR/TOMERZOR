#!/usr/bin/env node
// מאחד קובצי JSON של בקשות לקובץ הנתונים של המשחק (js/data.js).
//   node tools/build-data.mjs part1.json part2.json ... [--drop=id,id]
// --drop משמיט בקשות לפי id (למשל כפילויות בין קבצים).
// בלי ארגומנטים: כותב מחדש את js/data.js מתוך עצמו (מיון וניקוי).
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "../js/data.js");
let all = [];
const args = process.argv.slice(2);
const files = args.filter((a) => !a.startsWith("--"));
const drop = new Set(args.filter((a) => a.startsWith("--drop=")).flatMap((a) => a.slice(7).split(",")));
if (files.length) for (const f of files) all = all.concat(JSON.parse(fs.readFileSync(f, "utf8")));
else { const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(out, "utf8"), ctx); all = ctx.window.TR_REQUESTS; }

const seen = new Set();
all = all.filter((q) => (drop.has(q.id) || seen.has(q.id) ? false : (seen.add(q.id), true)));
const lines = all.map((q) => {
  const a = q.a.slice().sort((x, y) => x[1] - y[1]).map((r) => [r[0], r[1], r[2]]);
  return "  " + JSON.stringify({ id: q.id, cat: q.cat, catName: q.catName, who: q.who, text: q.text, a });
});
const head = "/* תירוצים רטרו: מאגר הבקשות והתירוצים.\n" +
  "   כל בקשה: id, cat, catName, who (מי דורש את התירוץ), text, ו-a: רשימת תירוצים.\n" +
  "   כל תירוץ: [תווית, רמה 1-5 (1 תירוץ עלוב ... 5 התירוץ האולטימטיבי), [דרכים אחרות לכתוב אותו]].\n" +
  "   אחרי כל שינוי להריץ: node tools/check-db.mjs */\n";
fs.writeFileSync(out, head + "window.TR_REQUESTS = [\n" + lines.join(",\n") + "\n];\n");
console.log("נכתבו " + all.length + " בקשות ל-js/data.js");
