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

/** The rewrite with its address terms and loose punctuation taken out, to see what else changed. */
function withoutAddress(s) {
  let t = norm(s);
  for (const [, re] of ADDRESS_RE) t = t.replace(re, "$1");
  return bare(t);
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

  // A greeting or thanks has nothing to swap ("תודה על הטרמפ אחשלי" is fine); anything else must change more than that.
  if (hebrewSource && bare(s).split(" ").length >= 3 && !GREETING_RE.test(s)) {
    if (bare(o) === bare(s)) list.push("it is the original, unchanged: swap ordinary words for street words");
    else if (added.length && withoutAddress(o) === withoutAddress(s)) list.push("it is the original with only an address term added: swap at least one verb, adjective or phrase for a street word");
  }
  return list;
}
