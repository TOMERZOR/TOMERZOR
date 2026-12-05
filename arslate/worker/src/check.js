// Checks a rewrite before it is sent back. Each check is something code can see for certain; a failed check becomes a
// reason the model gets with its one retry (see index.js). The owner's own examples pass these checks
// (test/check.test.js), so a check that fires is a slip of the model, not a matter of taste.

const HE = "א-ת";
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A whole Hebrew word or phrase: not inside a longer word. `prefix` also lets one of the letters ה ב ל מ כ ש ו stand before it. */
function word(w, prefix = false) {
  return new RegExp(`(^|[^${HE}'])${prefix ? "[הבלמכשו]?" : ""}${esc(w)}(?=$|[^${HE}'])`, "g");
}
const count = (s, re) => (s.match(re) || []).length;

export function norm(s) {
  return String(s || "").normalize("NFC").replace(/[֑-ׇ]/g, "").replace(/[׳‘’`]/g, "'").replace(/\s+/g, " ").trim();
}
const bare = (s) => norm(s).replace(/[^א-תa-zA-Z0-9' ]/g, " ").replace(/\s+/g, " ").trim();

// Words the instructions forbid outright.
const BANNED = [["תכלס", false], ["בקיצור", false], ["או מה", false], ["הכל דבש", false], ["בוס", true], ["תקשיב", false], ["תקשיבי", false], ["סורי", false]].map(([w, p]) => [w, word(w, p)]);

// Address terms that are nothing else. (נשמה, כפרה, גבר, אבא, חיים are also ordinary words, so they are not counted.)
const ADDRESS = ["אחשלי", "אחי", "אחותי", "יא מלך", "חיים שלי", "יא תותח", "צדיק", "חביבי", "נסיך", "ברבור", "מאמי", "יפה שלי", "מתוקה", "לבשלי"];
const ADDRESS_RE = ADDRESS.map((w) => [w, word(w)]);
const ARSIT_NEVER = ["אחשלי", "יא מלך"].map((w) => [w, word(w)]);

// Number words that must survive a rewrite (שבע is left out: it also means "full").
const NUMBER_WORDS = ["שתיים", "שתי", "שני", "שלוש", "שלושה", "ארבע", "ארבעה", "חמש", "חמישה", "שישה", "שבעה", "שמונה", "תשע", "תשעה", "עשר", "עשרה", "עשרים", "שלושים", "ארבעים", "חמישים", "מאה", "מאתיים", "אלף", "אלפיים", "חצי", "רבע", "יומיים", "שעתיים", "שבועיים", "חודשיים", "שנתיים"];
const NUMBER_RE = NUMBER_WORDS.map((w) => [w, word(w, true)]);

const GREETING_RE = new RegExp(`(^|[^${HE}])(שלום|היי|בוקר טוב|ערב טוב|לילה טוב|צהריים טובים|תודה|סליחה|מזל טוב|שבת שלום|חג שמח|שנה טובה|בהצלחה|להתראות|ביי|נתראה|לבריאות|בתיאבון|לחיים)(?=$|[^${HE}])`);

/** Address terms the rewrite added: each term counted in the rewrite, less the times the original already had it. */
export function addedAddressTerms(src, out) {
  const found = [];
  for (const [w, re] of ADDRESS_RE) {
    // "אחי" inside "אחשלי" is not matched (whole words only); "אחי" is skipped when the same spot reads "אחי הקטן" in the original.
    const n = count(out, re) - count(src, re);
    for (let i = 0; i < n; i++) found.push(w);
  }
  return found;
}

/**
 * What is wrong with `out` as a rewrite of `src`, as short English sentences for the model. Empty when nothing is.
 * @param {string} src the user's text  @param {string} out the model's rewrite  @param {"ars"|"arsit"} persona
 */
export function problems(src, out, persona = "ars") {
  const s = norm(src), o = norm(out), list = [];
  if (!o) return ["the rewrite is empty"];
  const hebrewSource = new RegExp(`[${HE}]`).test(s);
  if (!new RegExp(`[${HE}]`).test(o)) list.push("the rewrite has no Hebrew in it");

  for (const d of new Set(s.match(/\d+(?:[.,:]\d+)*/g) || [])) {
    if (!new RegExp(`(^|\\D)${esc(d)}(?=$|\\D)`).test(o)) list.push(`the number ${d} from the original is missing`);
  }
  for (const [w, re] of NUMBER_RE) {
    if (count(s, re) && !count(o, re)) list.push(`"${w}" from the original is missing: keep every number and amount of time`);
  }
  for (const [w, re] of BANNED) if (count(o, re)) list.push(`it uses "${w}", which is never allowed`);

  if (/\.\.\.|…/.test(o) && !/\.\.\.|…/.test(s)) list.push('it has "..." that the original does not have: the rewrite must not trail off or correct itself, write one clean sentence');

  // The owner's own examples run long on short inputs ("אני ממש רעב" -> "אני מת מרעב, הייתי אוכל פרה שלמה"), so short texts get room.
  const limit = Math.max(Math.round(s.length * 1.7) + 12, bare(s).split(" ").length > 1 ? 46 : 26);
  if (o.length > limit) list.push(`it is too long (${o.length} characters for an original of ${s.length}): stay near the original's length and add nothing`);

  const added = addedAddressTerms(s, o);
  // Two can be right ("תודה חיים שלי, אתה נסיך" is the owner's own); three never are.
  if (added.length > 2) list.push(`it has ${added.length} address terms (${added.join(", ")}): use one at most`);
  if (persona === "arsit") for (const [w, re] of ARSIT_NEVER) if (count(o, re) > count(s, re)) list.push(`ערסית never says "${w}"`);

  // The original with one address term added is a fine answer for a plain sentence ("ראית את המשחק של מכבי אתמול אחשלי?").
  // Asking for more made the model invent things: on 2026-12-05 the retry of that sentence added "איזה קרע", and
  // "שכחתי את הארנק" became "שכחתי את הכסף". Only a rewrite that changed nothing at all is sent back.
  if (hebrewSource && bare(s).split(" ").length >= 3 && !GREETING_RE.test(s) && bare(o) === bare(s)) {
    list.push("it is the original, unchanged: swap an ordinary word for a street word, or add one address term or exclamation");
  }
  return list;
}

// ---- tidy: two repairs code can make for certain, done before the checks ----

// Signs that a text speaks to its reader: "you" in any form, a request or an order.
const SECOND_PERSON_RE = new RegExp(`(^|[^${HE}])(אתה|אתם|אתן|לך|לכם|שלך|שלכם|אותך|אותכם|איתך|אתך|איתכם|ממך|מכם|עליך|עלייך|עליכם|אליך|אלייך|אליכם|בשבילך|בשבילכם|בך|אצלך|אצלכם|בלעדיך|כמוך|בבקשה|בוא|בואי|בואו|יאללה|תן|תני|תנו|קח|קחי|קחו|שב|שבי|סע|סעי|עזוב|עזבי|שחרר|שחררי|חכה|חכי|שמע|שמעי|שלח|שלחי|שים|שימי|אל|נא|חבר'ה|חברים|כולם|אחי|גבר|מותק|מאמי)(?=$|[^${HE}])|(^|[,.!]\\s*)(את|ואת)\\s`);
// A verb said to "you" in the future or as an order starts with ת; these common words start with ת and are not that.
const NOT_VERBS = new Set("תודה תמיד תינוק תינוקת תפוח תור תאונה תקוע תקועה תוכנית תשובה תמונה תמונות תחנה תאריך תיק תה תקווה תרופה תנור תלמיד תלמידה תשלום תקופה תחושה תחת תכלס תותח תענוג תסביך תפילין תקלה תנאי תנאים תוצאה תוצאות תרגיל תפקיד תחרות תיאבון תעודה תקציב תהליך תמים תיכון תקרה תייר תיירים תאילנד תל תרבות תנועה תשומת תכנון תכנית תיקון תאומים תפריט תחילת תחילה תוך תמורת תשע תשעה תשעים תחזית תקשורת תעשייה תוספת תלוי תלויה תקין תקינה תוכן תואר תורה תפילה תורם תאגיד".split(" "));
const PAST_YOU_RE = new RegExp(`(^|[^${HE}])(ראית|עשית|אמרת|הלכת|באת|היית|ידעת|שמעת|אכלת|קנית|רצית|חשבת|לקחת|נתת|שלחת|דיברת|הבנת|שכחת|זכרת|ישנת|הגעת|חזרת|יצאת|קיבלת|סיימת|התחלת|הבאת|שמת|קראת|כתבת|עבדת|נסעת|הרגשת|ניסית|בדקת|שאלת|ענית|הצלחת)(?=$|[^${HE}])`);
// The speaker as the one acting: "אני", "אנחנו", or a past verb that ends in תי ("קניתי"). "אותי", "איתי" and the like are not that.
const FIRST_PERSON_RE = new RegExp(`(^|[^${HE}])(אני|ואני|שאני|אנחנו|אנו)(?=$|[^${HE}])|(^|[^${HE}])(?!(?:אותי|איתי|אתי|מתי|שתי|אמיתי|בלתי|כמותי|ביתי|לדעתי|אחותי|אשתי|דודתי|סבתי)(?:$|[^${HE}]))[${HE}]{2,}תי(?=$|[^${HE}])`);
// What a third-person report opens with or holds: "he", "she", "this ...", a definite noun, or family "... שלי".
const THIRD_PERSON_RE = new RegExp(`(^|[^${HE}])(הוא|היא|הם|הן|הזה|הזאת|האלה)(?=$|[^${HE}])|^ה[${HE}]{2,}|^(אמא|אבא|אח|אחות|חבר|חברה|סבא|סבתא|דוד|דודה) של[יו]`);

/** True when the text tells something about a third person or a thing, to nobody in particular: no "you", no question,
 *  no greeting, no "I" doing something, and a third person in plain sight. Narrow on purpose: when unsure, false. */
export function isThirdPersonReport(src) {
  const s = norm(src);
  if (!new RegExp(`[${HE}]`).test(s) || s.includes("?")) return false;
  const words = bare(s).split(" ");
  if (words.length < 4 || !THIRD_PERSON_RE.test(s)) return false;
  if (GREETING_RE.test(s) || SECOND_PERSON_RE.test(s) || PAST_YOU_RE.test(s) || FIRST_PERSON_RE.test(s)) return false;
  return !words.some((w) => /^ת[\u05D0-\u05EA]{2,5}$/.test(w) && !NOT_VERBS.has(w));
}

const EDGE_TERMS = ["אחשלי", "אחי", "יא מלך", "חיים שלי", "חביבי", "מאמי", "יפה שלי", "מתוקה", "לבשלי"];
const EDGE_START_RE = new RegExp(`^\\s*(?:${EDGE_TERMS.map(esc).join("|")})\\s*,?\\s+(?=[${HE}])`);
const EDGE_END_RE = new RegExp(`\\s*,?\\s+(?:${EDGE_TERMS.map(esc).join("|")})(?=\\s*[.!]*\\s*$)`);

/**
 * The rewrite with two certain repairs:
 * - a line break the original does not have becomes a space (the model sometimes breaks after "!");
 * - in a third-person report, an address term at the very start or end is taken off (the owner, 2026-12-05: an address
 *   term only when the message speaks to someone). It stays when taking it off would leave the original unchanged.
 */
export function tidy(src, out) {
  let o = String(out || "").trim();
  if (!String(src).includes("\n")) o = o.replace(/\s*\n+\s*/g, " ");
  if (isThirdPersonReport(src)) {
    const s = norm(src);
    const cut = o.replace(EDGE_START_RE, (m) => (EDGE_TERMS.some((t) => m.includes(t) && s.includes(t)) ? m : ""))
      .replace(EDGE_END_RE, (m) => (EDGE_TERMS.some((t) => m.includes(t) && s.includes(t)) ? m : "")).trim();
    if (cut && bare(cut) !== bare(s)) o = cut;
  }
  return o;
}
