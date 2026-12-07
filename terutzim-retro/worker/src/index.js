// Terutzim judge API (Cloudflare Worker). Routes:
//   GET  /api/health   what this deployment can do
//   POST /api/judge    {id, answer} -> {ok: true, tier: 1-5, label, quip?} | {ok: false, why?, quip?}
//                      quip: the demanding character's funny one-line reaction to this exact text, in Hebrew.
//                      label is the player's own text, shortened (the first app build shows it; newer ones ignore it).
//                      id: a request id from the game's database. answer: what the player typed (60 characters at most).
//                      why: "gibberish" | "unrelated" | "not_excuse" | "rude".
//   GET  /api/learned  {ok: true, items: {id: [[text, tier], ...]}, count} excuses the judge accepted that at least
//                      LEARN_MIN_PLAYERS different players gave (src/learn.js). The game adds them to its own list.
//   POST /api/seen     {id, answer} -> {ok: true, same, total}: different players who gave this excuse / answered this
//                      request ("only 3% of players thought of this"). Keeps a hash of the excuse, never the text.
//   GET  /api/top      {ok: true, top: {id, text, tier, request} | null}: the excuse of the day for the title screen.
//   POST /api/score    {kind: "day" | "best", day?: "YYYY-MM-DD", pid, score, a, n, skin} -> {ok: true, rank, total}
//                      Leaderboards. "day" is today's board (Israel date, ±1 day accepted), "best" the all-time best
//                      single round; the highest score per player id is kept. pid: 8-40 of [A-Za-z0-9_-]; score 0-3000;
//                      a, n: 0-39, indexes into the game's two fixed name word lists (no free text is stored);
//                      skin: [a-z]{2,16}. Errors: {ok: false, error: "bad_kind" | "bad_day" | "bad_pid" | "bad_score" |
//                      "bad_name" | "bad_skin" | "no_store"}.
//   GET  /api/board    ?kind=day&day=YYYY-MM-DD&pid=... or ?kind=best&pid=... (optional limit, at most 50)
//                      -> {ok: true, top: [{rank, score, a, n, skin, me}], me: {rank, score} | null, total}
//
// The game scores by itself whatever its own large list recognises (with typo correction) and asks here about the
// rest: a text the list does not know, or knows only a word of. So every excuse gets a level of its own. It keeps working from that list whenever this API is slow or missing. The request id must be one of the game's own (src/requests.js), so the API cannot be
// used to put arbitrary questions to the model.
//
// Bindings: ANTHROPIC_API_KEY (secret). Optional: TERUTZIM_KV (KV namespace that counts the daily limits),
// ALLOWED_ORIGINS, TERUTZIM_JUDGE ("on" / "off"), TERUTZIM_MODEL, TERUTZIM_EFFORT, DAILY_LIMIT, DAILY_LIMIT_WEB,
// APP_ORIGINS, GLOBAL_DAILY_LIMIT, QUOTA_STEP.
//
// What a player typed is sent to the model. An excuse the judge ACCEPTS is saved (src/learn.js: the text, its level,
// and how many different players gave it, counted by a hash of the IP), so the game's list learns from players.
// A rejected text is never saved. Nothing a player typed is written to the log: the log line holds only counts.

import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT, userMessage } from "./prompt.js";
import { REQUESTS } from "./requests.js";
import { learner, canonKey, LEARN_TEXT_MAX, shiftDay } from "./learn.js";

export const DEFAULT_MODEL = "claude-haiku-5-5";
export const MAX_CHARS = 60;
const LABEL_CHARS = 40;
const WHY = ["gibberish", "unrelated", "not_excuse", "rude"];
const DAY = 60 * 60 * 24;
// The game gives up on the API after 7 seconds.
const JUDGE_TIMEOUT_MS = 6000;
// Raise this when the code that shapes a verdict changes and the prompt text does not, so old verdicts leave the cache.
const PIPELINE = "3";

const VERDICT_SCHEMA = {
  type: "object",
  // "note" comes first so the verdict is decided after the reading of the text is written down, not before it.
  properties: {
    note: { type: "string", description: "Up to ten words in English: what the text claims, or why it fails." },
    verdict: { type: "string", enum: ["accept", ...WHY] },
    level: { type: "integer", description: "Rarity, 1 to 5. For a rejected text, 1." },
    quip: { type: "string", description: "The character's funny reaction in Hebrew, at most 8 words." },
  },
  required: ["note", "verdict", "level", "quip"],
  additionalProperties: false,
};

function allowedOrigins(env) {
  return (env.ALLOWED_ORIGINS || "*").split(",").map((s) => s.trim()).filter(Boolean);
}

/** Browsers always send Origin on cross-site requests; a disallowed one is refused outright. */
function originAllowed(request, env) {
  const origin = request.headers.get("origin");
  const allowed = allowedOrigins(env);
  if (allowed.includes("*") || origin === null) return true;
  return origin !== "null" && allowed.includes(origin);
}

function corsHeaders(request, env) {
  const origin = request.headers.get("origin") || "";
  const allowed = allowedOrigins(env);
  const headers = {
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    vary: "origin",
  };
  if (allowed.includes("*")) headers["access-control-allow-origin"] = "*";
  else if (origin && origin !== "null" && allowed.includes(origin)) headers["access-control-allow-origin"] = origin;
  return headers;
}

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors },
  });
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function clientIp(request) {
  return request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

const judgeOn = (env) => Boolean(env.ANTHROPIC_API_KEY) && env.TERUTZIM_JUDGE !== "off";

/** What the player typed, made safe to show to the model: control characters and angle brackets become spaces. */
export function cleanText(value) {
  if (typeof value !== "string") return "";
  return value.normalize("NFC").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
}

const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
/** The text as the verdict cache sees it: no vowel points, punctuation, case or final letter forms. */
export function keyText(text) {
  return text.toLowerCase().replace(/[֑-ׇ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/[ךםןףץ]/g, (c) => FINALS[c]).trim();
}

function cleanLabel(value) {
  if (typeof value !== "string") return "";
  return cleanText(value).replace(/["'״׳`]/g, "").replace(/[.!,;:]+$/, "").trim().slice(0, LABEL_CHARS).trim();
}

/** The game's answer for the model's verdict `v`, or null when `v` is unusable. */
/** The character's reaction, made safe to show: one line, no brackets or quotes, at most QUIP_CHARS. */
const QUIP_CHARS = 60;
export function cleanQuip(value) {
  if (typeof value !== "string") return "";
  const q = cleanText(value).replace(/["'״`]/g, "").trim();
  return q.length > QUIP_CHARS ? q.slice(0, QUIP_CHARS - 1).trim() + "…" : q;
}

export function verdictOf(req, answer, v) {
  if (!v || typeof v.verdict !== "string") return null;
  const quip = cleanQuip(v.quip);
  const extra = quip ? { quip } : {};
  if (v.verdict !== "accept") return WHY.includes(v.verdict) ? { ok: false, why: v.verdict, ...extra } : null;
  // Every excuse is levelled for what it says and named in the player's own words, never as the nearest list item.
  const tier = Math.max(1, Math.min(5, Math.round(Number(v.level)) || 1));
  return { ok: true, tier, label: cleanLabel(answer) || answer.slice(0, LABEL_CHARS), ...extra };
}

let versionMemo = null;
/** Everything that shapes a verdict. A change in any of it must not serve verdicts cached under the old one. */
async function version(env) {
  const model = (env.TERUTZIM_MODEL || DEFAULT_MODEL) + "@" + (env.TERUTZIM_EFFORT || "low");
  if (!versionMemo || versionMemo.model !== model) {
    versionMemo = { model, v: (await sha256([model, PIPELINE, SYSTEM_PROMPT, JSON.stringify(REQUESTS)].join("\n"))).slice(0, 12) };
  }
  return versionMemo.v;
}

// Verdicts are cached in the data centre's HTTP cache, which costs nothing and has no daily write limit (the KV
// namespace does). Where that cache is not available the calls are harmless and every verdict is simply asked again.
const cacheStore = () => (typeof caches !== "undefined" && caches.default) || null;
async function cacheGet(url) {
  try {
    const hit = cacheStore() && (await cacheStore().match(new Request(url)));
    return hit ? await hit.json() : null;
  } catch (e) {
    return null;
  }
}
async function cachePut(url, value, maxAge = 30 * DAY) {
  try {
    if (!cacheStore()) return;
    await cacheStore().put(new Request(url), new Response(JSON.stringify(value), {
      headers: { "content-type": "application/json", "cache-control": `public, max-age=${maxAge}` },
    }));
  } catch (e) {}
}

/** "app" for a request from the phone app (APP_ORIGINS), "web" for the website and anything else. An Origin header
 *  can be forged: this keeps ordinary use within its limit, it is not a lock. */
export function quotaClass(request, env) {
  const apps = (env.APP_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return apps.includes(request.headers.get("origin") || "") ? "app" : "web";
}

function dailyLimit(env, cls) {
  const app = parseInt(env.DAILY_LIMIT || "0", 10) || 0;
  if (cls === "app" || env.DAILY_LIMIT_WEB === undefined || env.DAILY_LIMIT_WEB === "") return app;
  return parseInt(env.DAILY_LIMIT_WEB, 10) || 0;
}

/**
 * Daily limits kept in KV: one per visitor (by IP, apart for the app and the website) and one over everybody.
 * A free Cloudflare account may write to KV only about 1,000 times a day, shared with the other APIs on the account,
 * so a count is not written on every call: one call in QUOTA_STEP writes, and adds QUOTA_STEP. The counts are right
 * on average and off by a few on any one day. A write that fails is ignored, so the judge never stops over it.
 * Returns null when the call may go ahead, otherwise the error to answer with.
 */
async function takeQuota(env, request) {
  const kv = env.TERUTZIM_KV;
  if (!kv) return null;
  const cls = quotaClass(request, env);
  const limit = dailyLimit(env, cls);
  const total = parseInt(env.GLOBAL_DAILY_LIMIT || "0", 10) || 0;
  if (!limit && !total) return null;
  const step = Math.max(1, parseInt(env.QUOTA_STEP || "8", 10) || 8);
  const day = new Date().toISOString().slice(0, 10);
  const mine = `quota:${day}:${cls}:${await sha256(clientIp(request))}`;
  const all = `total:${day}`;
  let used = 0, usedAll = 0;
  try {
    [used, usedAll] = (await Promise.all([limit ? kv.get(mine) : null, total ? kv.get(all) : null])).map((v) => parseInt(v || "0", 10) || 0);
  } catch (e) {
    return null;
  }
  if (total && usedAll >= total) return "busy";
  if (limit && used >= limit) return "daily_limit";
  try {
    const ttl = { expirationTtl: 26 * 60 * 60 };
    if (limit && Math.random() * step < 1) await kv.put(mine, String(used + step), ttl);
    if (total && Math.random() * step * 4 < 1) await kv.put(all, String(usedAll + step * 4), ttl);
  } catch (e) {}
  return null;
}

/** One verdict from the model. Throws when the API fails or times out. */
export async function judge({ req, answer, env, timeout = JUDGE_TIMEOUT_MS }) {
  const client = new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    ...(env.ANTHROPIC_BASE_URL ? { baseURL: env.ANTHROPIC_BASE_URL } : {}),
    maxRetries: 0,
    timeout,
  });
  const msg = await client.beta.messages.create({
    model: env.TERUTZIM_MODEL || DEFAULT_MODEL,
    max_tokens: 1000,
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: userMessage(req, answer) }],
    // The answer comes back as JSON in the shape of VERDICT_SCHEMA: nothing can be written around it.
    output_config: { effort: env.TERUTZIM_EFFORT || "low", format: { type: "json_schema", schema: VERDICT_SCHEMA } },
  });
  const base = { model: msg.model, usage: msg.usage || {} };
  if (msg.stop_reason === "refusal") return { ...base, refused: true };
  let parsed = null;
  try {
    parsed = JSON.parse(msg.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
  } catch (e) {}
  return { ...base, verdict: verdictOf(req, answer, parsed) };
}

/** Saves an accepted excuse in the learning store, after the answer is sent. Never fails the request. */
function learnLater(env, ctx, request, id, answer, tier) {
  const store = learner(env);
  // The deploy's sample verdicts (.github/workflows/terutzim-api.yml) are tests, not players: never learned.
  if (!store || request.headers.get("x-terutzim-sample") === "1") return;
  // One excuse however it is worded: the store keeps the first wording and counts the others towards it.
  const key = canonKey(answer);
  if (!key) return;
  const saving = (async () => {
    const who = (await sha256("terutzim-player|" + clientIp(request))).slice(0, 16);
    const body = JSON.stringify({ rid: id, k: key, text: answer.slice(0, LEARN_TEXT_MAX), tier, who });
    await store.fetch("https://learn/record", { method: "POST", headers: { "content-type": "application/json" }, body });
  })().catch((e) => console.log(JSON.stringify({ event: "learn", failed: (e && e.name) || "error" })));
  if (ctx && ctx.waitUntil) ctx.waitUntil(saving);
  return saving;
}

function learnMin(env) { return Math.max(1, parseInt(env.LEARN_MIN_PLAYERS || "2", 10) || 2); }

/** The learned list, served from the data centre's cache for a few minutes so the store is asked rarely. */
async function handleLearned(env, cors) {
  const store = learner(env);
  if (!store) return json({ ok: true, items: {}, count: 0 }, 200, cors);
  const url = `https://learned.terutzim.invalid/v1/${learnMin(env)}`;
  let data = await cacheGet(url);
  if (!data) {
    const res = await store.fetch(`https://learn/list?min=${learnMin(env)}`);
    if (!res.ok) return json({ error: "learn_failed" }, 502, cors);
    data = await res.json();
    await cachePut(url, data, 5 * 60);
  }
  return new Response(JSON.stringify({ ok: true, ...data }), {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", ...cors },
  });
}

/**
 * POST /api/seen {id, answer}: counts an accepted excuse (list or judge) and answers how many different players gave
 * the same excuse and how many answered this request at all: {ok: true, same, total}. Only a hash of the normalised
 * text is kept for this count, never the text.
 */
async function handleSeen(request, env, cors) {
  const store = learner(env);
  if (!store) return json({ ok: false }, 200, cors);
  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) return json({ error: "bad_request" }, 415, cors);
  let body;
  try { body = await request.json(); } catch { return json({ error: "bad_request" }, 400, cors); }
  const id = body && typeof body.id === "string" ? body.id : "";
  if (!Object.hasOwn(REQUESTS, id)) return json({ error: "unknown_request" }, 404, cors);
  const answer = cleanText(body.answer);
  if (!answer || answer.length > MAX_CHARS) return json({ error: "bad_request" }, 400, cors);
  const key = canonKey(answer);
  if (!key) return json({ ok: false }, 200, cors);
  const who = (await sha256("terutzim-player|" + clientIp(request))).slice(0, 16);
  const k = (await sha256("tally|" + key)).slice(0, 20);
  const res = await store.fetch("https://learn/tally", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ rid: id, k, who }) });
  if (!res.ok) return json({ error: "learn_failed" }, 502, cors);
  return json({ ok: true, ...(await res.json()) }, 200, cors);
}

// ---------- leaderboards ----------
const PID_RE = /^[A-Za-z0-9_-]{8,40}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const SKIN_RE = /^[a-z]{2,16}$/;
export const SCORE_MAX = 3000;
export const NAME_WORDS = 40; // a and n index two fixed word lists in the game

/** Today's date in Israel, "YYYY-MM-DD" (the daily board turns over at midnight there). */
export function jerusalemDay(now = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
}
const validDay = (d) => typeof d === "string" && DAY_RE.test(d) && !Number.isNaN(Date.parse(d + "T00:00:00Z")) && shiftDay(d, 0) === d;
const intIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** The board's store key for kind "day" | "best", or { error }. `window` limits a daily board to today ±1 (Israel). */
function boardKind(kind, day, window) {
  if (kind === "best") return { kind: "best" };
  if (kind !== "day") return { error: "bad_kind" };
  if (day === undefined || day === null || day === "") day = jerusalemDay();
  if (!validDay(day)) return { error: "bad_day" };
  if (window) {
    const today = jerusalemDay();
    if (![shiftDay(today, -1), today, shiftDay(today, 1)].includes(day)) return { error: "bad_day" };
  }
  return { kind: "day:" + day };
}

/**
 * POST /api/score {kind: "day"|"best", day?, pid, score, a, n, skin} -> {ok: true, rank, total}.
 * Only numbers and a skin id are stored: the player's name is two word indexes, any other field is ignored.
 */
async function handleScore(request, env, cors) {
  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) return json({ ok: false, error: "bad_request" }, 415, cors);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: "bad_request" }, 400, cors); }
  if (!body || typeof body !== "object") return json({ ok: false, error: "bad_request" }, 400, cors);
  const k = boardKind(body.kind, body.day, true);
  if (k.error) return json({ ok: false, error: k.error }, 400, cors);
  if (typeof body.pid !== "string" || !PID_RE.test(body.pid)) return json({ ok: false, error: "bad_pid" }, 400, cors);
  if (!intIn(body.score, 0, SCORE_MAX)) return json({ ok: false, error: "bad_score" }, 400, cors);
  if (!intIn(body.a, 0, NAME_WORDS - 1) || !intIn(body.n, 0, NAME_WORDS - 1)) return json({ ok: false, error: "bad_name" }, 400, cors);
  if (typeof body.skin !== "string" || !SKIN_RE.test(body.skin)) return json({ ok: false, error: "bad_skin" }, 400, cors);
  const store = learner(env);
  if (!store) return json({ ok: false, error: "no_store" }, 200, cors);
  const row = { kind: k.kind, pid: body.pid, score: body.score, a: body.a, n: body.n, skin: body.skin };
  const res = await store.fetch("https://learn/board/submit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(row) });
  if (!res.ok) return json({ ok: false, error: "store_failed" }, 502, cors);
  const out = await res.json();
  return json({ ok: true, rank: out.rank, total: out.total }, 200, cors);
}

/** GET /api/board?kind=day&day=YYYY-MM-DD&pid=...  or  ?kind=best&pid=... -> {ok: true, top, me, total}. */
async function handleBoard(request, env, cors) {
  const p = new URL(request.url).searchParams;
  const k = boardKind(p.get("kind"), p.get("day"), false);
  if (k.error) return json({ ok: false, error: k.error }, 400, cors);
  const pid = p.get("pid") || "";
  if (pid && !PID_RE.test(pid)) return json({ ok: false, error: "bad_pid" }, 400, cors);
  const store = learner(env);
  if (!store) return json({ ok: true, top: [], me: null, total: 0 }, 200, cors);
  const q = new URLSearchParams({ kind: k.kind, limit: String(Math.max(1, Math.min(50, parseInt(p.get("limit") || "50", 10) || 50))) });
  if (pid) q.set("pid", pid);
  const res = await store.fetch(`https://learn/board?${q}`);
  if (!res.ok) return json({ ok: false, error: "store_failed" }, 502, cors);
  const out = await res.json();
  return json({ ok: true, top: out.top, me: out.me, total: out.total }, 200, cors);
}

/** GET /api/top: the best excuse players gave in the last two days (level 4 or 5, enough players), or none. */
async function handleTop(env, cors) {
  const store = learner(env);
  const url = `https://top.terutzim.invalid/v1/${learnMin(env)}`;
  let data = store ? await cacheGet(url) : { top: null };
  if (!data) {
    const res = await store.fetch(`https://learn/top?min=${learnMin(env)}`);
    data = res.ok ? await res.json() : { top: null };
    await cachePut(url, data, 10 * 60);
  }
  const top = data.top && REQUESTS[data.top.rid] ? { id: data.top.rid, text: data.top.text, tier: data.top.tier, request: REQUESTS[data.top.rid].t } : null;
  return new Response(JSON.stringify({ ok: true, top }), {
    status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=600", ...cors },
  });
}

async function handleJudge(request, env, cors, ctx) {
  if (!judgeOn(env)) return json({ error: "not_configured" }, 503, cors);
  // JSON only: a text/plain body would skip the browser's CORS preflight.
  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
    return json({ error: "bad_request" }, 415, cors);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400, cors);
  }
  const id = body && typeof body.id === "string" ? body.id : "";
  const req = Object.hasOwn(REQUESTS, id) ? REQUESTS[id] : null;
  if (!req) return json({ error: "unknown_request" }, 404, cors);
  if (typeof body.answer === "string" && body.answer.length > MAX_CHARS * 2) return json({ error: "too_long", max: MAX_CHARS }, 413, cors);
  const answer = cleanText(body.answer);
  if (!answer) return json({ error: "empty" }, 400, cors);
  if (answer.length > MAX_CHARS) return json({ error: "too_long", max: MAX_CHARS }, 413, cors);
  const key = keyText(answer);
  // One letter, or no letters at all: no need to ask anyone.
  if (key.replace(/ /g, "").length < 2) return json({ ok: false, why: "gibberish" }, 200, cors);

  const cacheUrl = `https://verdicts.terutzim.invalid/${await version(env)}/${encodeURIComponent(id)}/${await sha256(key)}`;
  const hit = await cacheGet(cacheUrl);
  if (hit && typeof hit.ok === "boolean") {
    if (hit.ok) learnLater(env, ctx, request, id, answer, hit.tier);
    return json({ ...hit, cached: true }, 200, cors);
  }

  const refusal = await takeQuota(env, request);
  if (refusal) return json({ error: refusal }, 429, cors);

  const started = Date.now();
  let res;
  try {
    res = await judge({ req, answer, env });
  } catch (err) {
    console.log(JSON.stringify({ event: "judge", id, chars: answer.length, failed: (err && err.name) || "error", ms: Date.now() - started }));
    return json({ error: "judge_failed" }, 502, cors);
  }
  const v = res.verdict;
  // One line per verdict for cost and quality tracking (wrangler tail / Workers logs). Counts only, never the text.
  console.log(JSON.stringify({
    event: "judge", id, chars: answer.length, model: res.model, refused: Boolean(res.refused),
    ok: v ? v.ok : null, tier: v && v.ok ? v.tier : undefined, why: v && !v.ok ? v.why : undefined,
    input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens, cache_read: res.usage.cache_read_input_tokens,
    ms: Date.now() - started,
  }));
  // The model declined to read the text: the excuse is turned down without a reason, and nothing is cached.
  if (res.refused) return json({ ok: false }, 200, cors);
  if (!v) return json({ error: "judge_failed" }, 502, cors);
  const out = v.ok ? { ok: true, tier: v.tier, label: v.label } : { ok: false, why: v.why };
  if (v.quip) out.quip = v.quip;
  const saving = cachePut(cacheUrl, out);
  const learning = v.ok ? learnLater(env, ctx, request, id, answer, v.tier) : null;
  if (ctx && ctx.waitUntil) ctx.waitUntil(saving);
  else await Promise.all([saving, learning]);
  return json(out, 200, cors);
}

export default {
  async fetch(request, env, ctx) {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!originAllowed(request, env)) return json({ error: "forbidden_origin" }, 403, cors);
    const { pathname } = new URL(request.url);
    try {
      if (pathname === "/api/health" && request.method === "GET") {
        return json(
          {
            ok: true,
            ai: judgeOn(env),
            model: env.TERUTZIM_MODEL || DEFAULT_MODEL,
            requests: Object.keys(REQUESTS).length,
            limits: Boolean(env.TERUTZIM_KV),
            daily_limit: dailyLimit(env, "app") || null,
            daily_limit_web: dailyLimit(env, "web") || null,
            global_daily_limit: parseInt(env.GLOBAL_DAILY_LIMIT || "0", 10) || null,
            learning: Boolean(learner(env)),
            learned: learner(env) ? await learner(env).fetch("https://learn/stats").then((r) => r.json()).catch(() => null) : null,
          },
          200,
          cors,
        );
      }
      if (pathname === "/api/judge" && request.method === "POST") return await handleJudge(request, env, cors, ctx);
      if (pathname === "/api/learned" && request.method === "GET") return await handleLearned(env, cors);
      if (pathname === "/api/seen" && request.method === "POST") return await handleSeen(request, env, cors);
      if (pathname === "/api/top" && request.method === "GET") return await handleTop(env, cors);
      if (pathname === "/api/score" && request.method === "POST") return await handleScore(request, env, cors);
      if (pathname === "/api/board" && request.method === "GET") return await handleBoard(request, env, cors);
      return json({ error: "not_found" }, 404, cors);
    } catch (err) {
      console.error("request failed", err && err.message);
      return json({ error: "server_error" }, 500, cors);
    }
  },
};
