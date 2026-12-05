// The code checks (src/check.js) and the dictionary lines (src/lexicon.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { problems, addedAddressTerms, tidy, isThirdPersonReport } from "../src/check.js";
import { dictionaryLines, lexiconSize } from "../src/lexicon.js";
import { EXAMPLES, ARSIT_EXAMPLES } from "../src/prompt.js";

test("every example the owner wrote passes the checks", () => {
  for (const [persona, list] of [["ars", EXAMPLES], ["arsit", ARSIT_EXAMPLES]]) {
    for (const [plain, outs] of list) for (const v of outs.split("|")) assert.deepEqual(problems(plain, v.trim(), persona), [], `${plain} => ${v}`);
  }
});

test("good rewrites pass", () => {
  const good = [
    ["שלום, מה שלומך?", "מה אומר אחי?"],
    ["קניתי אוטו חדש", "הבאתי כלי חדש אחשלי"],
    ["תביא לי מים בבקשה", "תביא לי מים כפרה עליך עשה טובה"],
    ["הטכנאי אמר שיגיע בין 8 ל-12 ועדיין לא הגיע", "וואלה הטכנאי אמר שיגיע בין 8 ל-12 ועוד לא בא"],
    ["האוטובוס מאחר", "האוטובוס תקוע אחשלי"],
    ["לא", "אין מצב"],
    ["Can you send me the invoice by tomorrow please?", "תשלח לי את החשבונית עד מחר כפרה עליך עשה טובה"],
    ["אחי הקטן בא איתי", "אחי הקטן בא איתי אחשלי, סגור"],
  ];
  for (const [src, out] of good) assert.deepEqual(problems(src, out), [], `${src} => ${out}`);
  assert.deepEqual(problems("אני מאחרת בעשר דקות, תזמיני לי קפה", "אני מאחרת בעשר דקות מאמי, תזמיני לי הפוך", "arsit"), []);
});

test("the slips the live model made are caught", () => {
  const has = (src, out, re, persona) => assert.match(problems(src, out, persona).join(" ; "), re, `${src} => ${out}`);
  // A visible self-correction, from the live server on 2026-12-05.
  has("אני מצטער שלא עניתי, הייתי עסוק בעבודה כל היום", "סורי אחשלי, הייתי תקוע בעבודה כל היום ולא ענית... לא, לא הייתי פנוי, הייתי תקוע בעבודה כל היום", /"\.\.\."/);
  has("אני מצטער שלא עניתי, הייתי עסוק בעבודה כל היום", "סורי אחשלי, הייתי תקוע בעבודה כל היום ולא ענית... לא, לא הייתי פנוי, הייתי תקוע בעבודה כל היום", /too long/);
  // A dropped amount of time, same day.
  has("אני מאחרת בעשר דקות, תזמיני לי קפה", "אני מאחרת בקטנה חיים שלי, תזמיני לי קפה כפרה עליך", /"עשר" from the original is missing/, "arsit");
  has("הטכנאי אמר שיגיע בין 8 ל-12", "הטכנאי אמר שיגיע בין 8 לצהריים", /the number 12/);
  has("השכן שלי משקר כל הזמן", "תכלס השכן שלי משקר", /"תכלס"/);
  has("הבוס שלי מעצבן", "הבוס שלי מעלה לי את העצבים", /"בוס"/);
  has("מה שלומך?", "מה קורה אחי, הכל טוב או מה?", /"או מה"/);
  // The owner, 2026-12-05: an ars does not say "סורי".
  has("אני מצטער שלא עניתי", "סורי אחשלי, לא עניתי", /"סורי"/);
  has("הרכב שלי עושה רעש מוזר", "הרכב שלי עושה רעש מוזר", /unchanged/);
  has("אני מאחר קצת", "אחשלי אני מאחר בקטנה יא מלך, נודר חביבי", /3 address terms/);
  has("היי מה נשמע", "מה אומר אחשלי", /never says "אחשלי"/, "arsit");
  has("שלום", "", /empty/);
  has("שלום לך", "hello bro", /no Hebrew/);
});

test("a plain sentence with one address term added passes: asking for more made the model invent things", () => {
  assert.deepEqual(problems("ראית את המשחק של מכבי אתמול?", "ראית את המשחק של מכבי אתמול, אחשלי?"), []);
  assert.deepEqual(problems("שכחתי את הארנק בבית, אתה יכול לשלם עליי?", "שכחתי את הארנק בבית, אתה יכול לשלם עליי אחשלי?"), []);
});

test("tidy: a line break the original does not have becomes a space", () => {
  assert.equal(tidy("מזל טוב ליום ההולדת! שתהיה לך שנה מדהימה", "מזל טוב אחשלי ליום ההולדת!\nשתהיה לך שנה פצצה"), "מזל טוב אחשלי ליום ההולדת! שתהיה לך שנה פצצה");
  assert.equal(tidy("שורה אחת\nשורה שתיים", "שורה אחת אחי\nשורה שתיים"), "שורה אחת אחי\nשורה שתיים");
});

test("tidy: in a third-person report the address term at the edge comes off", () => {
  const cut = [
    ["הטכנאי אמר שיגיע בין 8 ל-12 ועדיין לא הגיע", "הטכנאי אמר שיגיע בין 8 ל-12 ועדיין לא הופיע, אחשלי", "הטכנאי אמר שיגיע בין 8 ל-12 ועדיין לא הופיע"],
    ["המורה של הבן שלי התקשרה, הוא שוב הפריע בשיעור", "המורה של הבן שלי התקשרה, הוא שוב עשה בלגן בשיעור, אחשלי", "המורה של הבן שלי התקשרה, הוא שוב עשה בלגן בשיעור"],
    ["אמא שלי לא מרשה לי לצאת הערב", "אמא שלי לא נותנת לי לצאת הערב, חיים שלי", "אמא שלי לא נותנת לי לצאת הערב"],
    ["המסעדה הזאת יקרה אבל האוכל שווה כל שקל", "אחשלי, המקום הזה שוד, אבל האוכל שווה כל שקל", "המקום הזה שוד, אבל האוכל שווה כל שקל"],
  ];
  for (const [src, out, want] of cut) assert.equal(tidy(src, out), want);
  const kept = [
    ["קניתי אוטו חדש והוא ממש יפה", "הבאתי כלי חדש והוא פצצה אחשלי"], // the speaker did something
    ["אני מאחר קצת, אני תקוע בפקק", "אני מאחר בקטנה אחשלי"],
    ["תביא לי מים בבקשה", "תביא לי מים אחשלי"], // a request
    ["שלח לי את המיקום", "שלח לי מיקום אחשלי"],
    ["ראית את המשחק של מכבי אתמול?", "ראית את המשחק של מכבי אתמול אחשלי?"], // a question
    ["השמלה הזאת מהממת עלייך", "השמלה הזאת הורסת עלייך, יפה שלי"], // "you"
    ["את החברה הכי טובה שלי", "את אחותי, אין עלייך מאמי"],
    ["אחותי מתחתנת בחודש הבא ואני צריך חליפה", "אחותי מתחתנת בחודש הבא ואני חייב חליפה אחשלי"],
    ["הבוס שלי מעצבן אותי, נמאס לי מהעבודה", "בעל הבית שלי מעלה לי את העצבים, חלאס אחשלי, מיציתי"], // in the middle: left alone
    ["הטכנאי עדיין לא הגיע היום", "הטכנאי עדיין לא הגיע היום אחשלי"], // taking it off would leave the original
    ["מזל טוב ליום ההולדת", "מזל טוב אחשלי"],
  ];
  for (const [src, out] of kept) assert.equal(tidy(src, out), out, src);
  assert.equal(isThirdPersonReport("הנהג הזה חתך אותי בכביש וכמעט עשינו תאונה"), true);
  assert.equal(isThirdPersonReport("תגיד לאמא שאני מגיע בשבע"), false);
});

test("an address term the original already had is not counted as added", () => {
  assert.deepEqual(addedAddressTerms("אחי הקטן חולה", "אחי הקטן חולה רצח"), []);
  assert.deepEqual(addedAddressTerms("אני מגיע", "אני מגיע אחשלי"), ["אחשלי"]);
});

test("dictionary lines: the owner's wordings for what the text holds", () => {
  assert.ok(lexiconSize() > 1000);
  const lines = dictionaryLines("קניתי אוטו חדש והוא ממש יפה");
  assert.ok(lines.some((l) => l.startsWith("קניתי = הבאתי")), lines.join(" / "));
  assert.ok(lines.includes("אוטו = כלי"));
  assert.ok(lines.some((l) => l.startsWith("ממש יפה = ")), "the longer phrase wins over its words");
  assert.ok(!lines.some((l) => l.startsWith("יפה = ")));
  // A noun behind a prefix letter is found and listed by the noun.
  assert.ok(dictionaryLines("הייתי עסוק בעבודה כל היום").some((l) => l.startsWith("עבודה = ")));
  // A stand-alone line only when it is the whole text.
  assert.ok(dictionaryLines("לא").some((l) => l.startsWith("לא = ") && l.includes("אין מצב")));
  // Her lines win for her.
  assert.ok(dictionaryLines("זה מצחיק", "arsit").some((l) => l.includes("אני פיפי, אני מתה")));
  // A word that only strengthens another gets no line of its own; inside a listed phrase it still counts.
  assert.ok(!dictionaryLines("אני מאוד רוצה את השמלה הזאת", "arsit").some((l) => l.startsWith("מאוד = ")));
  assert.ok(dictionaryLines("קניתי אוטו חדש והוא ממש יפה").some((l) => l.startsWith("ממש יפה = ")));
  // A noun's line is not given to the verb spelled the same way: "בגד בה" is not a garment.
  assert.ok(!dictionaryLines("החבר שלה בגד בה, איזה חוצפן", "arsit").some((l) => l.startsWith("בגד = ")));
  assert.ok(dictionaryLines("קניתי בגד חדש").some((l) => l.startsWith("בגד = ")));
  // "החבר שלה" is a boyfriend, not the friend the "חבר" line is for.
  assert.deepEqual(dictionaryLines("החבר שלה בגד בה, איזה חוצפן", "arsit"), []);
  assert.ok(dictionaryLines("הוא חבר של אבא").some((l) => l.startsWith("חבר = ")));
  assert.ok(dictionaryLines("החבר שלי לא עונה לי").some((l) => l.includes("אח שלי")));
  assert.deepEqual(dictionaryLines("החבר שלי לא עונה לי", "arsit"), []);
  assert.deepEqual(dictionaryLines("Can you send me the invoice?"), []);
  assert.deepEqual(dictionaryLines(""), []);
});

test("dictionary lines never carry the address slot and stay short", () => {
  const texts = [...EXAMPLES, ...ARSIT_EXAMPLES].map(([plain]) => plain);
  for (const t of texts) for (const persona of ["ars", "arsit"]) {
    const lines = dictionaryLines(t, persona);
    assert.ok(lines.length <= 12);
    for (const l of lines) {
      assert.ok(!l.includes("{A}") && !/[<>]/.test(l), l);
      assert.ok(l.split(" = ")[1].split(" | ").length <= 4, l);
    }
  }
});
