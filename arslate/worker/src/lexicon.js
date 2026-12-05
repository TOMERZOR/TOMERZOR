// The owner's dictionary (../../lexicon.js, the same file the offline engine reads), cut down to the lines that
// match one text. Those lines go to the model with the text (see prompt.js), so its word choices lean on wordings
// the owner approved instead of ones it makes up.
import "../../lexicon.js";

export const LEXICON = globalThis.ARS_LEXICON || "";

const HE = "א-ת";
const MAX_LINES = 12; // lines sent with one text
const MAX_WORDINGS = 4; // wordings shown per line
// Words that only strengthen another word. Their wording depends on that word, so a line for them alone misleads:
// with "מאוד = רצח | ברמות" in hand the model wrote "אני רוצה את השמלה הזאת ברמות, רצח" where "אני שרופה על השמלה הזאת" was due.
const SKIP_ALONE = new Set(["מאוד", "מאד", "ממש", "לגמרי", "הכי", "כל כך", "נורא"]);
// "in her", "in him" and the like. A word right before one of these is a verb, not the noun spelled the same way:
// "בגד בה" is "cheated on her", and the line "בגד = סחורה" (a garment) gave "עשה לה את הסחורה" on 2026-12-05.
const IN_SOMEONE = new Set(["בי", "בך", "בו", "בה", "בנו", "בכם", "בכן", "בהם", "בהן"]);
// "החבר שלה" is her boyfriend, and so is "החבר שלי" when a woman speaks: the line "חבר = אח | שותף" is for a friend.
const isBoyfriend = (key, next, persona) => (key === "חבר" && (next === "שלה" || (persona === "arsit" && next === "שלי")))
  || (persona === "arsit" && (key === "חבר שלי" || key === "החבר שלי"));

function norm(s) {
  return String(s || "").normalize("NFC").replace(/[֑-ׇ]/g, "").replace(/[׳‘’`]/g, "'").toLowerCase()
    .replace(new RegExp(`[^${HE}a-z0-9' ]`, "g"), " ").replace(/\s+/g, " ").trim();
}

/** A wording without its address-term slot: the instructions decide whether a text gets an address term at all. */
function wording(s) {
  return s.replace(/\s*\{A\}/g, "").replace(/^[\s,]+/, "").replace(/\s+,/g, ",").replace(/,\s*$/, "").replace(/\s+/g, " ").trim();
}

function parse(source) {
  const maps = { phrases: new Map(), nouns: new Map(), stand: new Map(), arsit: new Map() };
  let section = "phrases";
  for (const raw of source.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("@")) { section = line.slice(1).trim(); continue; }
    const cut = line.indexOf("=");
    if (cut < 0 || !maps[section]) continue;
    const outs = [...new Set(line.slice(cut + 1).split("|").map(wording).filter(Boolean))];
    if (!outs.length) continue;
    for (const key of line.slice(0, cut).split(",").map(norm).filter(Boolean)) if (!maps[section].has(key)) maps[section].set(key, outs);
  }
  return maps;
}

const MAPS = parse(LEXICON);
const LONGEST = Math.max(1, ...[...MAPS.phrases.keys(), ...MAPS.nouns.keys(), ...MAPS.arsit.keys()].map((k) => k.split(" ").length));
// Letters that stand before a noun: ה ב ל מ כ, and ו ש before those or alone.
const PREFIX_RE = new RegExp(`^(?:[וש]?[הבלמכ]|[וש])(?=[${HE}]{2})`);

export const lexiconSize = () => MAPS.phrases.size + MAPS.nouns.size + MAPS.stand.size + MAPS.arsit.size;

/**
 * Dictionary lines for the words and phrases found in `text`, longest phrases first: ["מה שלומך = מה אומר | מה המצב", ...].
 * @param {string} text  @param {"ars"|"arsit"} persona
 */
export function dictionaryLines(text, persona = "ars") {
  const t = norm(text);
  if (!t) return [];
  const words = t.split(" ");
  const hits = []; // {key, outs, len, at}
  const lookup = (key, whole) => {
    if (persona === "arsit" && MAPS.arsit.has(key)) return { key, outs: MAPS.arsit.get(key) };
    if (whole && MAPS.stand.has(key)) return { key, outs: MAPS.stand.get(key) };
    if (MAPS.phrases.has(key)) return { key, outs: MAPS.phrases.get(key) };
    if (MAPS.nouns.has(key)) return { key, outs: MAPS.nouns.get(key), noun: true };
    // "בעבודה" is listed as "עבודה": the wordings are for the noun, the letter before it stays the writer's.
    const m = key.match(PREFIX_RE);
    if (m) {
      const stem = key.slice(m[0].length);
      if (MAPS.nouns.has(stem)) return { key: stem, outs: MAPS.nouns.get(stem), noun: true };
    }
    return null;
  };
  // Longest match first at each position; words inside a matched phrase are not matched again on their own.
  for (let i = 0; i < words.length; ) {
    let step = 1;
    for (let n = Math.min(LONGEST, words.length - i); n >= 1; n--) {
      const hit = lookup(words.slice(i, i + n).join(" "), n === words.length);
      if (hit) {
        const verb = hit.noun && n === 1 && IN_SOMEONE.has(words[i + 1]);
        if (!verb && !SKIP_ALONE.has(hit.key) && !isBoyfriend(hit.key, words[i + n], persona)) hits.push({ ...hit, len: n, at: i });
        step = n; break;
      }
    }
    i += step;
  }
  const seen = new Set();
  return hits
    .filter((h) => (seen.has(h.key) ? false : seen.add(h.key)))
    .sort((a, b) => b.len - a.len || a.at - b.at)
    .slice(0, MAX_LINES)
    .sort((a, b) => a.at - b.at)
    .map((h) => `${h.key} = ${h.outs.slice(0, MAX_WORDINGS).join(" | ")}`);
}
