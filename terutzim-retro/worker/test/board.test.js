// Leaderboard tests: the store's SQL on node's SQLite, and /api/score + /api/board through the worker with the store
// bound like the Durable Object (as in learn.test.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import worker, { jerusalemDay } from "../src/index.js";
import { LearnStore, Learner, shiftDay } from "../src/learn.js";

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

function boundEnv(extra = {}) {
  const obj = new Learner({ storage: { sql: fakeSql() } });
  const ns = { idFromName: (n) => n, get: () => ({ fetch: (url, init) => obj.fetch(new Request(url, init)) }) };
  return { ALLOWED_ORIGINS: "*", LEARN: ns, ...extra, _obj: obj };
}
const PID = (i) => "player-" + String(i).padStart(4, "0");
const row = (over = {}) => ({ kind: "best", pid: PID(1), score: 100, a: 3, n: 7, skin: "classic", ...over });

async function score(env, body, headers = {}) {
  const res = await worker.fetch(new Request("https://api.test/api/score", {
    method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "1.1.1.1", ...headers }, body: JSON.stringify(body),
  }), env, {});
  return { status: res.status, headers: res.headers, body: await res.json() };
}
async function board(env, query, headers = {}) {
  const res = await worker.fetch(new Request("https://api.test/api/board?" + new URLSearchParams(query), { headers }), env, {});
  return { status: res.status, headers: res.headers, body: await res.json() };
}

test("store: the highest score per player is kept; name and skin follow the latest submit", () => {
  const s = new LearnStore(fakeSql());
  assert.deepEqual(s.submit({ ...row({ score: 500 }), now: 1 }), { rank: 1, total: 1 });
  assert.deepEqual(s.submit({ ...row({ score: 200, a: 9, n: 10, skin: "neon" }), now: 2 }), { rank: 1, total: 1 });
  let b = s.board({ kind: "best", pid: PID(1) });
  assert.deepEqual(b.top, [{ rank: 1, score: 500, a: 9, n: 10, skin: "neon", me: true }]);
  assert.deepEqual(b.me, { rank: 1, score: 500 });
  s.submit({ ...row({ score: 900 }), now: 3 });
  b = s.board({ kind: "best", pid: PID(1) });
  assert.equal(b.top[0].score, 900);
  assert.equal(b.total, 1);
});

test("store: ranks, ties by earliest time, and `me` outside the top 50", () => {
  const s = new LearnStore(fakeSql());
  for (let i = 1; i <= 60; i++) s.submit({ ...row({ pid: PID(i), score: 1000 - i }), now: i });
  // a tie with player 1 (999) submitted later ranks after it
  assert.deepEqual(s.submit({ ...row({ pid: PID(99), score: 999 }), now: 100 }), { rank: 2, total: 61 });
  const b = s.board({ kind: "best", pid: PID(60) });
  assert.equal(b.top.length, 50);
  assert.deepEqual(b.top.slice(0, 3).map((r) => [r.rank, r.score]), [[1, 999], [2, 999], [3, 998]]);
  assert.ok(b.top.every((r) => r.me === false));
  assert.deepEqual(b.me, { rank: 61, score: 940 });
  assert.equal(b.total, 61);
  assert.equal(s.board({ kind: "best", pid: "nobody-here" }).me, null);
  assert.equal(s.board({ kind: "best" }).me, null);
  assert.equal(s.board({ kind: "best", limit: 5 }).top.length, 5);
  // boards are separate
  assert.deepEqual(s.board({ kind: "day:2026-12-07" }), { top: [], me: null, total: 0 });
});

test("store: daily boards older than 3 days are dropped when a day is submitted; best stays", () => {
  const s = new LearnStore(fakeSql());
  for (const d of ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]) s.submit(row({ kind: "day:" + d }));
  s.submit(row({ kind: "best" }));
  s.submit(row({ kind: "day:2026-12-07" }));
  const kinds = s.sql.exec("SELECT DISTINCT kind FROM board ORDER BY kind").toArray().map((r) => r.kind);
  assert.deepEqual(kinds, ["best", "day:2026-12-04", "day:2026-12-05", "day:2026-12-07"]);
  assert.equal(shiftDay("2026-03-01", -1), "2026-02-28");
});

test("worker: submit and read the best board, with CORS like the other routes", async () => {
  const env = boundEnv();
  const a = await score(env, row({ pid: PID(1), score: 300 }), { origin: "https://game.test" });
  assert.equal(a.status, 200);
  assert.deepEqual(a.body, { ok: true, rank: 1, total: 1 });
  assert.equal(a.headers.get("access-control-allow-origin"), "*");
  assert.deepEqual((await score(env, row({ pid: PID(2), score: 400 }))).body, { ok: true, rank: 1, total: 2 });
  assert.deepEqual((await score(env, row({ pid: PID(1), score: 100 }))).body, { ok: true, rank: 2, total: 2 }, "lower score does not replace");
  const b = await board(env, { kind: "best", pid: PID(1) }, { origin: "https://game.test" });
  assert.equal(b.status, 200);
  assert.equal(b.headers.get("access-control-allow-origin"), "*");
  assert.deepEqual(b.body, {
    ok: true,
    top: [{ rank: 1, score: 400, a: 3, n: 7, skin: "classic", me: false }, { rank: 2, score: 300, a: 3, n: 7, skin: "classic", me: true }],
    me: { rank: 2, score: 300 },
    total: 2,
  });
  // a restricted origin list answers with that origin, and refuses others, as on /api/seen
  const env2 = boundEnv({ ALLOWED_ORIGINS: "https://game.test" });
  const ok = await board(env2, { kind: "best" }, { origin: "https://game.test" });
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://game.test");
  assert.equal((await score(env2, row(), { origin: "https://evil.test" })).status, 403);
  const pre = await worker.fetch(new Request("https://api.test/api/score", { method: "OPTIONS", headers: { origin: "https://game.test" } }), env2, {});
  assert.equal(pre.status, 204);
  assert.match(pre.headers.get("access-control-allow-methods"), /POST/);
});

test("worker: validation rejects bad input, and a free-text name is never stored", async () => {
  const env = boundEnv();
  const bad = async (over, error) => {
    const r = await score(env, row(over));
    assert.equal(r.status, 400, JSON.stringify(over));
    assert.deepEqual(r.body, { ok: false, error });
  };
  await bad({ pid: "short" }, "bad_pid");
  await bad({ pid: "has space in it" }, "bad_pid");
  await bad({ pid: "x".repeat(41) }, "bad_pid");
  await bad({ pid: 12345678 }, "bad_pid");
  await bad({ score: 99999 }, "bad_score");
  await bad({ score: 3001 }, "bad_score");
  await bad({ score: -1 }, "bad_score");
  await bad({ score: 10.5 }, "bad_score");
  await bad({ score: "100" }, "bad_score");
  await bad({ a: 40 }, "bad_name");
  await bad({ n: -1 }, "bad_name");
  await bad({ skin: "Neon" }, "bad_skin");
  await bad({ skin: "a" }, "bad_skin");
  await bad({ skin: undefined }, "bad_skin");
  await bad({ kind: "week" }, "bad_kind");
  assert.equal((await score(env, row({ score: 3000, a: 39, n: 0 }))).body.ok, true, "the edges are allowed");
  const res = await worker.fetch(new Request("https://api.test/api/score", { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" }), env, {});
  assert.equal(res.status, 415);
  // a name field is ignored: only the numbers and the skin id reach the store
  const r = await score(env, { ...row({ pid: PID(5) }), name: "<script>שם חופשי</script>", text: "hello" });
  assert.equal(r.body.ok, true);
  const stored = env._obj.store.sql.exec("SELECT * FROM board WHERE pid = ?", PID(5)).toArray()[0];
  assert.deepEqual(Object.keys(stored).sort(), ["a", "at", "kind", "n", "pid", "score", "skin"]);
  assert.ok(!JSON.stringify(env._obj.store.sql.exec("SELECT * FROM board").toArray()).includes("שם"));
  assert.equal((await board(env, { kind: "best", pid: "bad pid" })).body.error, "bad_pid");
  assert.equal((await board(env, { kind: "nope" })).body.error, "bad_kind");
  assert.equal((await board(env, { kind: "day", day: "2026-13-40" })).body.error, "bad_day");
});

test("worker: a daily score is accepted only within a day of Israel's date", async () => {
  const env = boundEnv();
  const today = jerusalemDay();
  for (const day of [shiftDay(today, -1), today, shiftDay(today, 1)]) {
    assert.deepEqual((await score(env, row({ kind: "day", day }))).body, { ok: true, rank: 1, total: 1 }, day);
  }
  for (const day of [shiftDay(today, -2), shiftDay(today, 2), "2020-01-01", "today", "2026-02-30"]) {
    assert.deepEqual((await score(env, row({ kind: "day", day }))).body, { ok: false, error: "bad_day" }, day);
  }
  // without a day the server's date is used, for submitting and reading
  await score(env, row({ kind: "day", pid: PID(2), score: 50 }));
  const b = (await board(env, { kind: "day", pid: PID(2) })).body;
  assert.equal(b.total, 2);
  assert.deepEqual(b.me, { rank: 2, score: 50 });
  assert.equal((await board(env, { kind: "day", day: today })).body.total, 2);
  assert.equal((await board(env, { kind: "best" })).body.total, 0, "daily scores do not reach the best board");
  // an old board can still be read (empty once pruned)
  assert.deepEqual((await board(env, { kind: "day", day: "2020-01-01" })).body, { ok: true, top: [], me: null, total: 0 });
});

test("worker: without the store, reading gives an empty board and submitting says so", async () => {
  const env = { ALLOWED_ORIGINS: "*" };
  assert.deepEqual((await board(env, { kind: "best", pid: PID(1) })).body, { ok: true, top: [], me: null, total: 0 });
  assert.deepEqual((await score(env, row())).body, { ok: false, error: "no_store" });
  const off = boundEnv({ TERUTZIM_LEARN: "off" });
  assert.deepEqual((await score(off, row())).body, { ok: false, error: "no_store" });
});
