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
  // How rare an excuse really is: different players per excuse (by a hash of its text) and per request.
  `CREATE TABLE IF NOT EXISTS tally (rid TEXT NOT NULL, k TEXT NOT NULL, players INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (rid, k))`,
  `CREATE TABLE IF NOT EXISTS tally_seen (rid TEXT NOT NULL, k TEXT NOT NULL, who TEXT NOT NULL, PRIMARY KEY (rid, k, who))`,
  `CREATE TABLE IF NOT EXISTS rplayers (rid TEXT NOT NULL, who TEXT NOT NULL, PRIMARY KEY (rid, who))`,
  // Leaderboards: one row per board ("best", "day:YYYY-MM-DD") and player id. The name is two word indexes (a, n)
  // into the game's fixed word lists, so no text a player typed is ever stored here.
  `CREATE TABLE IF NOT EXISTS board (kind TEXT NOT NULL, pid TEXT NOT NULL, score INTEGER NOT NULL, a INTEGER NOT NULL,
     n INTEGER NOT NULL, skin TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (kind, pid))`,
  `CREATE INDEX IF NOT EXISTS board_score ON board (kind, score DESC)`,
];

export const BOARD_LIMIT_MAX = 100;
const DAY_KEEP = 3; // daily boards older than this many days (before the newest submitted day) are dropped

/** "YYYY-MM-DD" moved by `days`. */
export function shiftDay(day, days) {
  const t = Date.parse(day + "T00:00:00Z");
  return new Date(t + days * 864e5).toISOString().slice(0, 10);
}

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

  /** Counts one player's excuse for a request. Returns { same, total }: players who gave this excuse, and who answered. */
  tally({ rid, k, who }) {
    if (!rid || !k || !who) return { same: 0, total: 0 };
    if (this.sql.exec("INSERT OR IGNORE INTO tally_seen (rid, k, who) VALUES (?, ?, ?)", rid, k, who).rowsWritten > 0) {
      this.sql.exec("INSERT INTO tally (rid, k, players) VALUES (?, ?, 1) ON CONFLICT (rid, k) DO UPDATE SET players = players + 1", rid, k);
    }
    this.sql.exec("INSERT OR IGNORE INTO rplayers (rid, who) VALUES (?, ?)", rid, who);
    const same = (this.sql.exec("SELECT players FROM tally WHERE rid = ? AND k = ?", rid, k).toArray()[0] || {}).players || 0;
    const total = this.sql.exec("SELECT COUNT(*) AS n FROM rplayers WHERE rid = ?", rid).toArray()[0].n;
    return { same, total };
  }

  /** The best learned excuse of the last two days: level 4 or 5, at least minPlayers players. */
  top({ minPlayers = 2, now = Date.now() } = {}) {
    const r = this.sql.exec(
      "SELECT rid, text, tier FROM learned WHERE tier >= 4 AND players >= ? AND last >= ? ORDER BY tier DESC, players DESC, last DESC LIMIT 1",
      Math.max(1, minPlayers | 0), now - 2 * 864e5,
    ).toArray()[0];
    return r ? { rid: r.rid, text: r.text, tier: r.tier } : null;
  }

  /** Numbers only, for /api/health and the deploy log. */
  stats() {
    const r = this.sql.exec("SELECT COUNT(*) AS excuses, COALESCE(SUM(uses), 0) AS uses, COUNT(DISTINCT rid) AS requests FROM learned").toArray()[0];
    return { excuses: r.excuses, uses: r.uses, requests: r.requests };
  }

  /** A player's place on a board: 1 + the rows ahead (higher score; on a tie, earlier, then smaller pid). */
  boardRank(kind, pid) {
    const me = this.sql.exec("SELECT score, at FROM board WHERE kind = ? AND pid = ?", kind, pid).toArray()[0];
    if (!me) return null;
    const ahead = this.sql.exec(
      `SELECT COUNT(*) AS n FROM board WHERE kind = ? AND
         (score > ? OR (score = ? AND (at < ? OR (at = ? AND pid < ?))))`,
      kind, me.score, me.score, me.at, me.at, pid,
    ).toArray()[0].n;
    return { rank: ahead + 1, score: me.score };
  }

  /**
   * One round's score. Keeps the highest score per (kind, pid); the name parts and skin follow the latest submit.
   * Returns { rank, total } for that player. Submitting to a "day:" board drops daily boards older than DAY_KEEP days.
   */
  submit({ kind, pid, score, a, n, skin, now = Date.now() }) {
    if (!kind || !pid) return null;
    this.sql.exec(
      `INSERT INTO board (kind, pid, score, a, n, skin, at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (kind, pid) DO UPDATE SET a = excluded.a, n = excluded.n, skin = excluded.skin,
         at = CASE WHEN excluded.score > score THEN excluded.at ELSE at END,
         score = MAX(score, excluded.score)`,
      kind, pid, score, a, n, skin, now,
    );
    if (kind.startsWith("day:")) {
      const cutoff = "day:" + shiftDay(kind.slice(4), -DAY_KEEP);
      this.sql.exec("DELETE FROM board WHERE kind >= 'day:' AND kind < ?", cutoff);
    }
    const total = this.sql.exec("SELECT COUNT(*) AS n FROM board WHERE kind = ?", kind).toArray()[0].n;
    return { rank: this.boardRank(kind, pid).rank, total };
  }

  /** The top of a board, the caller's own place (even outside the top) and how many players it has. */
  board({ kind, pid = null, limit = 50 }) {
    limit = Math.max(1, Math.min(BOARD_LIMIT_MAX, limit | 0 || 50));
    const rows = this.sql.exec(
      "SELECT pid, score, a, n, skin FROM board WHERE kind = ? ORDER BY score DESC, at ASC, pid ASC LIMIT ?",
      kind, limit,
    ).toArray();
    const top = rows.map((r, i) => ({ rank: i + 1, score: r.score, a: r.a, n: r.n, skin: r.skin, me: Boolean(pid) && r.pid === pid }));
    const me = pid ? this.boardRank(kind, pid) : null;
    const total = this.sql.exec("SELECT COUNT(*) AS n FROM board WHERE kind = ?", kind).toArray()[0].n;
    return { top, me, total };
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
    if (request.method === "POST" && url.pathname === "/tally") return reply(this.store.tally(await request.json()));
    if (request.method === "GET" && url.pathname === "/top") return reply({ top: this.store.top({ minPlayers: +url.searchParams.get("min") || 2 }) });
    if (request.method === "POST" && url.pathname === "/board/submit") return reply(this.store.submit(await request.json()));
    if (request.method === "GET" && url.pathname === "/board") {
      const p = url.searchParams;
      return reply(this.store.board({ kind: p.get("kind") || "", pid: p.get("pid") || null, limit: +p.get("limit") || 50 }));
    }
    return reply({ error: "not_found" }, 404);
  }
}

/** The single store instance, or null when learning is off or not bound. */
export function learner(env) {
  if (!env.LEARN || env.TERUTZIM_LEARN === "off") return null;
  // "v2": the first store ("all") also took the deploy's sample verdicts; it is left behind, empty of real players.
  return env.LEARN.get(env.LEARN.idFromName("v2"));
}
