// End-to-end tests of the worker against a fake Claude API (local HTTP server). No network or API key needed.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import worker, { cleanText, keyText, verdictOf, MAX_CHARS } from "../src/index.js";
import { SYSTEM_PROMPT, userMessage } from "../src/prompt.js";
import { REQUESTS } from "../src/requests.js";
import { load, compact } from "../tools/build-requests.mjs";

let reply = null; // what the fake Claude answers next: a message, or a function of the request body that returns one
let status = 200;
const seen = []; // request bodies it received
let server, baseURL;

before(async () => {
  server = http.createServer((req, res) => {
    let raw = "";
    req.setEncoding("utf8"); // without it a Hebrew letter split between two chunks arrives as two broken characters
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = JSON.parse(raw || "{}");
      seen.push({ path: req.url, headers: req.headers, body });
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(typeof reply === "function" ? reply(body) : reply));
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  baseURL = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => { seen.length = 0; status = 200; delete globalThis.caches; });

function message(verdict, stopReason = "end_turn") {
  const text = typeof verdict === "string" ? verdict : JSON.stringify({ note: "n", level: 1, ...verdict });
  return {
    id: "msg_1", type: "message", role: "assistant", model: "claude-haiku-5-5",
    content: verdict === null ? [] : [{ type: "text", text }], stop_reason: stopReason, stop_sequence: null,
    usage: { input_tokens: 900, output_tokens: 40, cache_read_input_tokens: 0 },
  };
}

const SITE = "https://tomerzor.github.io";
function env(extra = {}) {
  return { ANTHROPIC_API_KEY: "test-key", ANTHROPIC_BASE_URL: baseURL, ALLOWED_ORIGINS: `${SITE},capacitor://localhost`, APP_ORIGINS: "capacitor://localhost", ...extra };
}
function post(body, { origin = SITE, type = "application/json", ip = "1.2.3.4" } = {}) {
  return new Request("https://api.test/api/judge", {
    method: "POST",
    headers: { "content-type": type, origin, "cf-connecting-ip": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}
async function ask(body, e = env(), opts) {
  const res = await worker.fetch(post(body, opts), e, {});
  return { status: res.status, body: await res.json(), headers: res.headers };
}

class MemoryKV {
  constructor() { this.map = new Map(); this.puts = 0; }
  async get(k) { return this.map.has(k) ? this.map.get(k) : null; }
  async put(k, v) { this.puts++; this.map.set(k, v); }
}
class MemoryCache {
  constructor() { this.map = new Map(); }
  async match(req) { return this.map.has(req.url) ? this.map.get(req.url).clone() : undefined; }
  async put(req, res) { this.map.set(req.url, res); }
}

const late = REQUESTS.late;

test("the request list is in step with the game's database", () => {
  // compared as text: the database is read in another JavaScript realm, whose arrays are not "deep equal" to ours
  assert.equal(JSON.stringify(REQUESTS), JSON.stringify(compact(load())), "run: node tools/build-requests.mjs");
  assert.ok(Object.keys(REQUESTS).length > 100);
});

test("an accepted excuse comes back with the model's level and the player's own words", async () => {
  reply = message({ verdict: "accept", level: 4 });
  const r = await ask({ id: "late", answer: "״יונה גנבה לי את המפתחות של האוטו״." });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, tier: 4, label: "יונה גנבה לי את המפתחות של האוטו" });
  assert.equal(r.headers.get("access-control-allow-origin"), SITE);
});

test("the model sees the request, the list with levels, and the player's text as data", async () => {
  reply = message({ verdict: "accept", level: 2, label: "משהו" });
  await ask({ id: "late", answer: "היה  לי <b>בלגן</b>\nבבית" });
  assert.equal(seen.length, 1);
  const sent = seen[0].body;
  assert.equal(sent.model, "claude-haiku-5-5");
  assert.equal(sent.system[0].text, SYSTEM_PROMPT);
  assert.equal(sent.output_config.effort, "low");
  assert.equal(sent.output_config.format.type, "json_schema");
  const text = sent.messages[0].content;
  assert.ok(text.includes(`Request: ${late.t}`));
  assert.ok(text.includes("Who demands the excuse: the boss"));
  assert.ok(text.includes(`1. ${late.a[0][0]} [${late.a[0][1]}]`));
  assert.ok(text.includes(`${late.a.length}. ${late.a.at(-1)[0]} [${late.a.at(-1)[1]}]`));
  assert.ok(text.endsWith("<player_text>\nהיה לי b בלגן /b בבית\n</player_text>"));
  assert.ok(JSON.stringify(seen[0].headers).includes("test-key"), "the key is sent");
});

test("an excuse is never renamed or levelled as a list item, whatever the model adds", async () => {
  reply = message({ verdict: "accept", match: 2, level: 5, label: "משהו אחר" });
  const r = await ask({ id: "late", answer: "הסתובבתי שעה ולא היה איפה להחנות" });
  assert.deepEqual(r.body, { ok: true, tier: 5, label: "הסתובבתי שעה ולא היה איפה להחנות" });
  assert.ok(!SYSTEM_PROMPT.includes('"match"') && !SYSTEM_PROMPT.includes('"label"'));
});

test("levels are kept between 1 and 5, and a long text is shortened", async () => {
  reply = message({ verdict: "accept", level: 9 });
  assert.deepEqual((await ask({ id: "late", answer: "דרקון" })).body, { ok: true, tier: 5, label: "דרקון" });
  reply = message({ verdict: "accept", level: 0 });
  const r = (await ask({ id: "late", answer: "דרקון ירוק " + "ו".repeat(45) })).body;
  assert.equal(r.tier, 1);
  assert.equal(r.label.length, 40);
});

test("a rejected text carries the reason", async () => {
  for (const why of ["gibberish", "unrelated", "not_excuse", "rude"]) {
    reply = message({ verdict: why });
    assert.deepEqual((await ask({ id: "late", answer: "טקסט " + why })).body, { ok: false, why });
  }
});

test("text with no words is turned down without asking the model", async () => {
  for (const answer of ["א", "?!", "7", "😀"]) assert.deepEqual((await ask({ id: "late", answer })).body, { ok: false, why: "gibberish" });
  assert.equal(seen.length, 0);
});

test("bad requests are refused before the model is asked", async () => {
  assert.equal((await ask({ id: "no-such-request", answer: "פקק" })).status, 404);
  assert.equal((await ask({ id: "constructor", answer: "פקק" })).status, 404);
  assert.equal((await ask({ id: "late" })).status, 400);
  assert.equal((await ask({ id: "late", answer: "   " })).status, 400);
  assert.equal((await ask({ id: "late", answer: "א".repeat(MAX_CHARS + 1) })).status, 413);
  assert.equal((await ask({ id: "late", answer: "א".repeat(5000) })).status, 413);
  assert.equal((await ask("{", env())).status, 400);
  assert.equal((await ask({ id: "late", answer: "פקק ארוך" }, env(), { type: "text/plain" })).status, 415);
  assert.equal((await ask({ id: "late", answer: "פקק ארוך" }, env(), { origin: "https://evil.example" })).status, 403);
  assert.equal((await ask({ id: "late", answer: "פקק ארוך" }, env({ ANTHROPIC_API_KEY: "" }))).status, 503);
  assert.equal((await ask({ id: "late", answer: "פקק ארוך" }, env({ TERUTZIM_JUDGE: "off" }))).status, 503);
  assert.equal(seen.length, 0);
});

test("a model failure, an unreadable answer or a refusal never scores", async () => {
  reply = message("not json at all");
  assert.equal((await ask({ id: "late", answer: "תירוץ ראשון" })).status, 502);
  reply = message({ verdict: "maybe" });
  assert.equal((await ask({ id: "late", answer: "תירוץ שני" })).status, 502);
  reply = message(null, "refusal");
  assert.deepEqual((await ask({ id: "late", answer: "תירוץ שלישי" })).body, { ok: false });
  status = 500; reply = { type: "error", error: { type: "api_error", message: "boom" } };
  const r = await ask({ id: "late", answer: "תירוץ רביעי" });
  assert.equal(r.status, 502);
  assert.deepEqual(r.body, { error: "judge_failed" });
});

test("a verdict is cached by request and normalised text, and failures are not", async () => {
  globalThis.caches = { default: new MemoryCache() };
  reply = message({ verdict: "accept", level: 3, label: "החתול ברח" });
  const first = await ask({ id: "late", answer: "החתול ברח!" });
  const again = await ask({ id: "late", answer: "  החתול   ברח " });
  assert.deepEqual(first.body, { ok: true, tier: 3, label: "החתול ברח" });
  assert.deepEqual(again.body, { ok: true, tier: 3, label: "החתול ברח", cached: true });
  assert.equal(seen.length, 1);
  // another request is another question
  const other = Object.keys(REQUESTS).find((id) => id !== "late");
  await ask({ id: other, answer: "החתול ברח" });
  assert.equal(seen.length, 2);
  // nothing in the cache holds the player's text
  for (const url of globalThis.caches.default.map.keys()) assert.ok(!decodeURIComponent(url).includes("חתול"));
  reply = message(null, "refusal");
  await ask({ id: "late", answer: "משהו אחר לגמרי" });
  await ask({ id: "late", answer: "משהו אחר לגמרי" });
  assert.equal(seen.length, 4);
});

test("the daily limit per visitor is counted apart for the app and the website", async () => {
  const kv = new MemoryKV();
  const e = env({ TERUTZIM_KV: kv, DAILY_LIMIT: "3", DAILY_LIMIT_WEB: "2", QUOTA_STEP: "1" });
  reply = message({ verdict: "accept", level: 2, label: "תירוץ" });
  assert.equal((await ask({ id: "late", answer: "תירוץ אחד" }, e)).status, 200);
  assert.equal((await ask({ id: "late", answer: "תירוץ שתיים" }, e)).status, 200);
  const third = await ask({ id: "late", answer: "תירוץ שלוש" }, e);
  assert.equal(third.status, 429);
  assert.deepEqual(third.body, { error: "daily_limit" });
  // the app has its own, larger count, and another visitor is not affected
  assert.equal((await ask({ id: "late", answer: "תירוץ שלוש" }, e, { origin: "capacitor://localhost" })).status, 200);
  assert.equal((await ask({ id: "late", answer: "תירוץ שלוש" }, e, { ip: "5.6.7.8" })).status, 200);
  assert.equal(seen.length, 4);
  for (const k of kv.map.keys()) assert.ok(!k.includes("1.2.3.4"), "the IP is stored hashed");
});

test("the limit over all visitors stops everyone", async () => {
  const kv = new MemoryKV();
  const day = new Date().toISOString().slice(0, 10);
  kv.map.set(`total:${day}`, "50");
  reply = message({ verdict: "accept", level: 2, label: "תירוץ" });
  const r = await ask({ id: "late", answer: "תירוץ כלשהו" }, env({ TERUTZIM_KV: kv, GLOBAL_DAILY_LIMIT: "50" }));
  assert.equal(r.status, 429);
  assert.deepEqual(r.body, { error: "busy" });
  assert.equal(seen.length, 0);
});

test("counts are written on about one call in QUOTA_STEP, and a failed write does not stop the judge", async () => {
  const kv = new MemoryKV();
  const e = env({ TERUTZIM_KV: kv, DAILY_LIMIT_WEB: "100000", DAILY_LIMIT: "100000", QUOTA_STEP: "8" });
  reply = message({ verdict: "unrelated" });
  for (let i = 0; i < 200; i++) await ask({ id: "late", answer: "ניסיון מספר " + i }, e);
  assert.ok(kv.puts > 5 && kv.puts < 70, `writes: ${kv.puts}`);
  const used = parseInt([...kv.map.values()][0], 10);
  assert.ok(used > 60 && used < 500, `counted: ${used}`);
  const broken = { get: async () => "1", put: async () => { throw new Error("KV PUT failed: 429"); } };
  assert.equal((await ask({ id: "late", answer: "עוד ניסיון" }, env({ TERUTZIM_KV: broken, DAILY_LIMIT_WEB: "5", QUOTA_STEP: "1" }))).status, 200);
});

test("health reports what the deployment can do", async () => {
  const res = await worker.fetch(new Request("https://api.test/api/health"), env({ DAILY_LIMIT: "600", DAILY_LIMIT_WEB: "300", GLOBAL_DAILY_LIMIT: "10000" }), {});
  assert.deepEqual(await res.json(), {
    ok: true, ai: true, model: "claude-haiku-5-5", requests: Object.keys(REQUESTS).length, limits: false,
    daily_limit: 600, daily_limit_web: 300, global_daily_limit: 10000, learning: false, learned: null,
  });
  const off = await worker.fetch(new Request("https://api.test/api/health"), env({ TERUTZIM_JUDGE: "off" }), {});
  assert.equal((await off.json()).ai, false);
  const pre = await worker.fetch(new Request("https://api.test/api/judge", { method: "OPTIONS", headers: { origin: "capacitor://localhost" } }), env(), {});
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), "capacitor://localhost");
});

test("helpers", () => {
  assert.equal(cleanText("  a\u0000b\n<c>  "), "a b c");
  assert.equal(cleanText(7), "");
  assert.equal(keyText("הַפְּקָקִים!!  של  הבוקר"), "הפקקימ של הבוקר");
  assert.equal(keyText("Traffic JAM"), "traffic jam");
  assert.equal(verdictOf(late, "x", null), null);
  assert.equal(verdictOf(late, "x", { verdict: "accept", level: "3" }).tier, 3);
  assert.ok(userMessage(late, "שלום").includes("<player_text>\nשלום\n</player_text>"));
  for (const q of Object.values(REQUESTS)) assert.ok(!userMessage(q, "x").includes("someone"), "every 'who' has a description");
});
