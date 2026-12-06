// Learning: every excuse the judge accepts is saved, so the game's own list grows from what players type.
//
// The store is a Durable Object with SQLite storage (available on Cloudflare's free plan and covered by the same
// "Edit Cloudflare Workers" token the deploy already uses; KV allows too few writes a day for this).
// One row per request and excuse (keyed by the normalised text), with the first wording a player used, the judge's
// level, how many times it was given and by how many different players. A player is counted by a hash of their IP,
// never the IP itself, and only to tell "one player typed it 50 times" from "50 players typed it".
//
// The game downloads the excuses that at least LEARN_MIN_PLAYERS different players gave (GET /api/learned) and adds
// them to its list, so the next player who types one of them is scored at once, with typo correction, and the judge
// is not asked again.

export const LEARN_TEXT_MAX = 60;

// Filler words that never change what an excuse says (the same list as DROP in js/engine.js).
const FILLER = new Set(("את של זה זאת זו הזה הזאת כי אז ואז פשוט ממש מאוד מאד נורא כזה כזאת כאילו בעצם על אל עם יש שזה וזה " +
  "וכי ועל ועם שעל שעם").split(" "));
const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
function dropHe(w) { while (w.length > 3 && w[0] === "ה") w = w.slice(1); return w; }

/**
 * What makes two wordings the same excuse: no vowel points, punctuation, final letter forms, letters typed three
 * times, filler words, "ה" at the start, one prefix letter (ב ל מ ש ו כ) on longer words, double י/ו, or word order.
 * "פינגווין חסם לי את היציאה!" and "את היציאה חסם לי פינגוין" give the same key, and are saved as one excuse.
 */
export function canonKey(text) {
  const words = String(text).toLowerCase().normalize("NFC")
    .replace(/[\u0591-\u05c7]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/[ךםןףץ]/g, (c) => FINALS[c])
    .replace(/(.)\1{2,}/gu, "$1$1")
    .split(" ")
    .filter((w) => w && !FILLER.has(w))
    .map((w) => {
      w = dropHe(w);
      if (w.length >= 4 && /^[בלמשוכ]/.test(w)) w = dropHe(w.slice(1));
      return w.replace(/יי+/g, "י").replace(/וו+/g, "ו");
    })
    .filter(Boolean);
  return [...new Set(words)].sort().join(" ");
}
const PER_REQUEST_MAX = 400;   // learned excuses served per request
const SERVE_MAX = 20000;       // learned excuses served in all

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS learned (
     rid TEXT NOT NULL, k TEXT NOT NULL, text TEXT NOT NULL, tier INTEGER NOT NULL,
     players INTEGER NOT NULL DEFAULT 0, uses INTEGER NOT NULL DEFAULT 0, first INTEGER NOT NULL, last INTEGER NOT NULL,
     PRIMARY KEY (rid, k))`,
  `CREATE TABLE IF NOT EXISTS seen (rid TEXT NOT NULL, k TEXT NOT NULL, who TEXT NOT NULL, PRIMARY KEY (rid, k, who))`,
  `CREATE INDEX IF NOT EXISTS learned_players ON learned (players DESC, last DESC)`,
];

/** The SQL behind learning. `sql` is a Durable Object's `ctx.storage.sql` (or anything with the same `exec`). */
export class LearnStore {
  constructor(sql) {
    this.sql = sql;
    for (const s of SCHEMA) sql.exec(s);
  }

  /** Saves one accepted excuse. Returns { players, uses } for it. */
  record({ rid, k, text, tier, who, now = Date.now() }) {
    if (!rid || !k || !text || !who) return null;
    tier = Math.max(1, Math.min(5, Math.round(Number(tier)) || 1));
    text = String(text).slice(0, LEARN_TEXT_MAX);
    const fresh = this.sql.exec("INSERT OR IGNORE INTO seen (rid, k, who) VALUES (?, ?, ?)", rid, k, who).rowsWritten > 0;
    // The first wording stays; the level follows the judge's latest verdict.
    this.sql.exec(
      `INSERT INTO learned (rid, k, text, tier, players, uses, first, last) VALUES (?, ?, ?, ?, ?, 1, ?, ?)
       ON CONFLICT (rid, k) DO UPDATE SET tier = excluded.tier, uses = uses + 1, last = excluded.last,
         players = players + excluded.players`,
      rid, k, text, tier, fresh ? 1 : 0, now, now,
    );
    return this.sql.exec("SELECT players, uses FROM learned WHERE rid = ? AND k = ?", rid, k).toArray()[0] || null;
  }

  /** The excuses to serve: { rid: [[text, tier], ...] }, most players first. */
  list({ minPlayers = 2, max = SERVE_MAX } = {}) {
    const rows = this.sql.exec(
      "SELECT rid, text, tier FROM learned WHERE players >= ? ORDER BY players DESC, last DESC LIMIT ?",
      Math.max(1, minPlayers | 0), Math.max(1, Math.min(SERVE_MAX, max | 0)),
    ).toArray();
    const items = {};
    let count = 0;
    for (const r of rows) {
      const list = items[r.rid] || (items[r.rid] = []);
      if (list.length >= PER_REQUEST_MAX) continue;
      list.push([r.text, r.tier]);
      count++;
    }
    return { items, count };
  }

  /** Numbers only, for /api/health and the deploy log. */
  stats() {
    const r = this.sql.exec("SELECT COUNT(*) AS excuses, COALESCE(SUM(uses), 0) AS uses, COUNT(DISTINCT rid) AS requests FROM learned").toArray()[0];
    return { excuses: r.excuses, uses: r.uses, requests: r.requests };
  }

  /** Takes one excuse out (by request id and normalised text). */
  remove(rid, k) {
    this.sql.exec("DELETE FROM seen WHERE rid = ? AND k = ?", rid, k);
    return this.sql.exec("DELETE FROM learned WHERE rid = ? AND k = ?", rid, k).rowsWritten > 0;
  }
}

/** The Durable Object. One instance ("all") holds every learned excuse. */
export class Learner {
  constructor(ctx) {
    this.store = new LearnStore(ctx.storage.sql);
  }

  async fetch(request) {
    const url = new URL(request.url);
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
    if (request.method === "POST" && url.pathname === "/record") return reply(this.store.record(await request.json()));
    if (request.method === "GET" && url.pathname === "/list") {
      return reply(this.store.list({ minPlayers: +url.searchParams.get("min") || 2, max: +url.searchParams.get("max") || SERVE_MAX }));
    }
    if (request.method === "GET" && url.pathname === "/stats") return reply(this.store.stats());
    return reply({ error: "not_found" }, 404);
  }
}

/** The single store instance, or null when learning is off or not bound. */
export function learner(env) {
  if (!env.LEARN || env.TERUTZIM_LEARN === "off") return null;
  // "v2": the first store ("all") also took the deploy's sample verdicts; it is left behind, empty of real players.
  return env.LEARN.get(env.LEARN.idFromName("v2"));
}
