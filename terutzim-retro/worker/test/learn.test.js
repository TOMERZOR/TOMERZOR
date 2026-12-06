// Learning store tests: the real SQL on node's SQLite, and the worker routes with a store bound like the
// Durable Object (a fake Claude API stands in for the model, as in judge.test.js).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index.js";
import { LearnStore, Learner, canonKey } from "../src/learn.js";

/** node's SQLite shaped like a Durable Object's ctx.storage.sql. */
function fakeSql() {
  const db = new DatabaseSync(":memory:");
  return {
    exec(query, ...binds) {
      const st = db.prepare(query);
      if (/^\s*(SELECT|WITH)/i.test(query)) { const rows = st.all(...binds).map((r) => ({ ...r })); return { toArray: () => rows, rowsWritten: 0 }; }
      const r = st.run(...binds);
      return { toArray: () => [], rowsWritten: Number(r.changes) };
    },
  };
}

test("an excuse is saved once, counted per player and per use", () => {
  const s = new LearnStore(fakeSql());
  assert.deepEqual(s.record({ rid: "late", k: "דרקונ", text: "דרקון!", tier: 5, who: "a" }), { players: 1, uses: 1 });
  assert.deepEqual(s.record({ rid: "late", k: "דרקונ", text: "דרקון", tier: 4, who: "a" }), { players: 1, uses: 2 });
  assert.deepEqual(s.record({ rid: "late", k: "דרקונ", text: "דרקוןןן", tier: 4, who: "b" }), { players: 2, uses: 3 });
  const { items, count } = s.list({ minPlayers: 1 });
  assert.equal(count, 1);
  assert.deepEqual(items.late, [["דרקון!", 4]], "first wording kept, latest level");
  assert.deepEqual(s.stats(), { excuses: 1, uses: 3, requests: 1 });
});

test("only excuses enough different players gave are served, most played first", () => {
  const s = new LearnStore(fakeSql());
  s.record({ rid: "late", k: "a", text: "אחד", tier: 3, who: "p1" });
  s.record({ rid: "late", k: "a", text: "אחד", tier: 3, who: "p1" });
  s.record({ rid: "late", k: "b", text: "שניים", tier: 2, who: "p1" });
  s.record({ rid: "late", k: "b", text: "שניים", tier: 2, who: "p2" });
  s.record({ rid: "late", k: "c", text: "שלוש", tier: 5, who: "p1" });
  s.record({ rid: "late", k: "c", text: "שלוש", tier: 5, who: "p2" });
  s.record({ rid: "late", k: "c", text: "שלוש", tier: 5, who: "p3" });
  s.record({ rid: "gym", k: "d", text: "ארבע", tier: 1, who: "p9" });
  assert.deepEqual(s.list({ minPlayers: 2 }).items, { late: [["שלוש", 5], ["שניים", 2]] });
  assert.equal(s.list({ minPlayers: 1 }).count, 4);
  assert.equal(s.remove("late", "c"), true);
  assert.deepEqual(s.list({ minPlayers: 2 }).items, { late: [["שניים", 2]] });
  assert.equal(s.record({ rid: "late", k: "", text: "x", tier: 1, who: "p" }), null);
});

test("levels stay between 1 and 5 and texts are capped", () => {
  const s = new LearnStore(fakeSql());
  s.record({ rid: "r", k: "k", text: "א".repeat(200), tier: 99, who: "w" });
  const [[text, tier]] = s.list({ minPlayers: 1 }).items.r;
  assert.equal(tier, 5);
  assert.equal(text.length, 60);
});

// ---------- through the worker ----------
let server, baseURL, verdict = { verdict: "accept", level: 4 };
before(async () => {
  server = http.createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({
        id: "m", type: "message", role: "assistant", model: "claude-haiku-5-5", stop_reason: "end_turn", stop_sequence: null,
        content: [{ type: "text", text: JSON.stringify({ note: "n", ...verdict }) }], usage: { input_tokens: 1, output_tokens: 1 },
      }));
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  baseURL = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

function boundEnv(extra = {}) {
  const obj = new Learner({ storage: { sql: fakeSql() } });
  const ns = { idFromName: (n) => n, get: () => ({ fetch: (url, init) => obj.fetch(new Request(url, init)) }) };
  return { ANTHROPIC_API_KEY: "k", ANTHROPIC_BASE_URL: baseURL, ALLOWED_ORIGINS: "*", LEARN: ns, LEARN_MIN_PLAYERS: "2", ...extra, _obj: obj };
}
async function judgeAs(env, ip, answer, id = "late", extra = {}) {
  const res = await worker.fetch(new Request("https://api.test/api/judge", {
    method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip, ...extra }, body: JSON.stringify({ id, answer }),
  }), env, {});
  return res.json();
}
async function learned(env) {
  const res = await worker.fetch(new Request("https://api.test/api/learned"), env, {});
  return { status: res.status, body: await res.json() };
}

test("accepted excuses are learned and served after two players; rejected ones never", async () => {
  const env = boundEnv();
  verdict = { verdict: "accept", level: 4 };
  assert.equal((await judgeAs(env, "1.1.1.1", "יונה נכנסה לי לאוטו")).ok, true);
  assert.deepEqual((await learned(env)).body.items, {}, "one player is not enough");
  await judgeAs(env, "1.1.1.1", "יונה נכנסה לי לאוטו!");
  assert.deepEqual((await learned(env)).body.items, {}, "the same player twice is still one player");
  await judgeAs(env, "2.2.2.2", "יונה  נכנסה לי לאוטו");
  const got = await learned(env);
  assert.equal(got.status, 200);
  assert.deepEqual(got.body.items, { late: [["יונה נכנסה לי לאוטו", 4]] });
  verdict = { verdict: "rude", level: 1 };
  await judgeAs(env, "3.3.3.3", "משהו גס");
  await judgeAs(env, "4.4.4.4", "משהו גס");
  assert.equal((await learned(env)).body.count, 1, "a rejected text is not saved");
  const stats = env._obj.store.stats();
  assert.deepEqual(stats, { excuses: 1, uses: 3, requests: 1 });
  // nothing about the player's address is kept, only a short hash
  const seen = env._obj.store.sql.exec("SELECT who FROM seen").toArray().map((r) => r.who);
  assert.ok(seen.every((w) => /^[0-9a-f]{16}$/.test(w)) && !seen.includes("1.1.1.1"));
});

test("learning can be turned off, and the list is empty without a store", async () => {
  const env = boundEnv({ TERUTZIM_LEARN: "off" });
  verdict = { verdict: "accept", level: 3 };
  await judgeAs(env, "1.1.1.1", "תירוץ חדש");
  await judgeAs(env, "2.2.2.2", "תירוץ חדש");
  assert.deepEqual((await learned(env)).body, { ok: true, items: {}, count: 0 });
  assert.equal(env._obj.store.stats().excuses, 0);
  const none = await learned({ ANTHROPIC_API_KEY: "k", ALLOWED_ORIGINS: "*" });
  assert.deepEqual(none.body, { ok: true, items: {}, count: 0 });
});

test("different wordings of one excuse are saved once, and count its players together", async () => {
  assert.equal(canonKey("פינגווין חסם לי את היציאה!"), canonKey("את היציאה, חסם לי הפינגוין"));
  assert.notEqual(canonKey("פינגווין חסם לי את היציאה"), canonKey("פינגווין חסם לי את הכניסה"));
  const env = boundEnv();
  verdict = { verdict: "accept", level: 5 };
  await judgeAs(env, "1.1.1.1", "פינגווין חסם לי את היציאה!");
  await judgeAs(env, "2.2.2.2", "את היציאה חסם לי הפינגוין");
  await judgeAs(env, "3.3.3.3", "פינגווין חסם לי את הכניסה");
  const got = (await learned(env)).body;
  assert.deepEqual(got.items, { late: [["פינגווין חסם לי את היציאה!", 5]] }, "one row, first wording, two players");
  assert.equal(env._obj.store.stats().excuses, 2);
});

test("the deploy's sample verdicts are not learned", async () => {
  const env = boundEnv();
  verdict = { verdict: "accept", level: 3 };
  await judgeAs(env, "1.1.1.1", "תירוץ לבדיקה", "late", { "x-terutzim-sample": "1" });
  await judgeAs(env, "2.2.2.2", "תירוץ לבדיקה", "late", { "x-terutzim-sample": "1" });
  assert.equal(env._obj.store.stats().excuses, 0);
});

test("seen: how many different players gave an excuse, out of those who answered the request", async () => {
  const env = boundEnv();
  const seen = async (ip, answer, id = "late") => (await worker.fetch(new Request("https://api.test/api/seen", {
    method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip }, body: JSON.stringify({ id, answer }),
  }), env, {})).json();
  assert.deepEqual(await seen("1.1.1.1", "פקקים"), { ok: true, same: 1, total: 1 });
  assert.deepEqual(await seen("1.1.1.1", "פקקים!"), { ok: true, same: 1, total: 1 }, "the same player again");
  assert.deepEqual(await seen("2.2.2.2", "הפקקים"), { ok: true, same: 2, total: 2 });
  assert.deepEqual(await seen("3.3.3.3", "דרקון"), { ok: true, same: 1, total: 3 });
  assert.equal((await seen("3.3.3.3", "x", "no-such")).error, "unknown_request");
  // only hashes are kept for the count
  const keys = env._obj.store.sql.exec("SELECT k FROM tally").toArray().map((r) => r.k);
  assert.ok(keys.every((k) => /^[0-9a-f]{20}$/.test(k)));
});

test("top: the best recent excuse that enough players gave", async () => {
  const env = boundEnv();
  const top = async () => (await worker.fetch(new Request("https://api.test/api/top"), env, {})).json();
  assert.deepEqual(await top(), { ok: true, top: null });
  verdict = { verdict: "accept", level: 5, quip: "רגע, מה?!" };
  await judgeAs(env, "1.1.1.1", "חייזרים חטפו לי את ההגה");
  await judgeAs(env, "2.2.2.2", "חייזרים חטפו לי את ההגה");
  const t = (await top()).top;
  assert.equal(t.text, "חייזרים חטפו לי את ההגה");
  assert.equal(t.tier, 5);
  assert.equal(t.id, "late");
});

test("the judge's quip is passed on, cleaned and short", async () => {
  const env = boundEnv();
  verdict = { verdict: "accept", level: 3, quip: '"<b>רגע, מה?!</b>" ' + "מילה ".repeat(30) };
  const out = await judgeAs(env, "9.9.9.9", "תירוץ עם תגובה");
  assert.ok(out.quip.startsWith("b רגע, מה?! /b") || out.quip.startsWith("רגע") || out.quip.includes("רגע, מה?!"));
  assert.ok(out.quip.length <= 60 && !/[<>"]/.test(out.quip));
  verdict = { verdict: "unrelated", level: 1, quip: "מה זה קשור?" };
  const no = await judgeAs(env, "9.9.9.9", "שלום לכולם");
  assert.deepEqual(no, { ok: false, why: "unrelated", quip: "מה זה קשור?" });
});
