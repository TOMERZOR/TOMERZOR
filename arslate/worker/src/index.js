// ArsLate API (Cloudflare Worker). Routes:
//   GET  /api/health      what this deployment can do
//   POST /api/translate   {text, previous?, persona?: "ars" | "arsit"} -> {text, model, quality}
//                         quality: "clean" (passed its check), "retried" (the second try passed), "flagged" (did not pass)
//                         with {debug: true} the answer also carries `checks`: the first rewrite and why it failed.
//                         That goes back only to the sender of the text and is never logged; the deploy's sample run uses it.
//   POST /api/check       {text, rewrite, persona?} -> {code: [...], judge: "ok" | "failed" | "skipped" | "off", problem?}
//                         Runs the checks on a rewrite the caller supplies. The deploy uses it to measure the checker on
//                         answers known to be good or bad. It has its own daily limit per visitor (DAILY_LIMIT).
//
// Bindings (all optional except the key): ANTHROPIC_API_KEY (secret),
// ARSLATE_KV (KV namespace for caching and daily limits), ALLOWED_ORIGINS,
// DAILY_LIMIT, DAILY_LIMIT_WEB, APP_ORIGINS, ARSLATE_MODEL, ARSLATE_EFFORT, ARSLATE_JUDGE ("on" / "off").
// The site falls back to its offline dictionary whenever this API says no.
//
// Every answer is checked before it goes out: by code (check.js) and, when ARSLATE_JUDGE is "on", by a second short
// call that compares the meaning (JUDGE_PROMPT). A failed answer gets one retry that is told what was wrong.

import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT, JUDGE_PROMPT, userMessage, judgeMessage } from "./prompt.js";
import { LEXICON, dictionaryLines } from "./lexicon.js";
import { problems, tidy } from "./check.js";

export const DEFAULT_MODEL = "claude-haiku-5-5";
const MAX_CHARS = 600;
// A translation costs money once; the same sentence asked again within a month costs nothing.
// An answer that needed its retry is kept a week, and one that still failed a check a day, so it gets another try soon.
const DAY = 60 * 60 * 24;
const CACHE_TTL = { clean: 30 * DAY, retried: 7 * DAY, flagged: DAY };
// The site gives up on the API after 12 seconds. A retry starts only while there is time for it to finish.
const RETRY_UNTIL_MS = 6000;
const ANSWER_BY_MS = 11500;
// Models that accept the server-side refusal fallback (`fallbacks: "default"`). Haiku has none: a refusal
// falls back to the site's offline dictionary instead.
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-fable-5-1", "claude-sonnet-5-5"]);

const ANSWER_SCHEMA = {
  type: "object",
  properties: { text: { type: "string", description: "The rewritten message only, in Hebrew." } },
  required: ["text"],
  additionalProperties: false,
};

const VERDICT_SCHEMA = {
  type: "object",
  // "problem" comes first so the verdict is decided after the finding is written, not before it.
  properties: {
    problem: { type: "string", description: "Empty when nothing fails. Otherwise one short English sentence naming what is wrong." },
    ok: { type: "boolean", description: "true when the rewrite is acceptable, which is whenever problem is empty." },
  },
  required: ["problem", "ok"],
  additionalProperties: false,
};

/** The rewrite from the model's JSON answer; plain text (or anything unparsable) is used as is. */
export function answerText(raw) {
  const s = String(raw || "").trim();
  try {
    const v = JSON.parse(s);
    if (v && typeof v.text === "string") return v.text.trim();
  } catch (e) {}
  return s;
}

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

// Raise this when the code that shapes an answer changes (which dictionary lines are sent, tidy, the checks) and no
// prompt text does: old answers must not be served from the cache. On 2026-12-05 a dictionary fix went live and the
// answer it fixed kept coming from the cache.
const PIPELINE = "2";
let versionMemo = null;
async function promptVersion(env) {
  // Model and effort are part of the version: changing either must not serve answers cached under the old setting.
  // So is everything else that shapes an answer: the checker and the dictionary.
  const model = (env.ARSLATE_MODEL || DEFAULT_MODEL) + "@" + (env.ARSLATE_EFFORT || "low") + "@judge-" + (judgeOn(env) ? "on" : "off");
  if (!versionMemo || versionMemo.model !== model) {
    versionMemo = { model, v: (await sha256([model, PIPELINE, SYSTEM_PROMPT, JUDGE_PROMPT, LEXICON].join("\n"))).slice(0, 12) };
  }
  return versionMemo.v;
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function clientIp(request) {
  return request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

/** "app" for a request from the phone app (APP_ORIGINS), "web" for the website and anything else. The app shows an ad
 *  for its translations and the website earns nothing, so each has its own daily limit. An Origin header can be forged:
 *  this keeps ordinary website use cheap, it is not a lock. */
export function quotaClass(request, env) {
  const apps = (env.APP_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return apps.includes(request.headers.get("origin") || "") ? "app" : "web";
}

function dailyLimit(env, cls) {
  const app = parseInt(env.DAILY_LIMIT || "0", 10);
  if (cls === "app" || env.DAILY_LIMIT_WEB === undefined || env.DAILY_LIMIT_WEB === "") return app;
  return parseInt(env.DAILY_LIMIT_WEB, 10) || 0;
}

/** Daily per-IP quota kept in KV, counted apart for the app and the website. KV is not atomic, so a burst can slip a few past the limit. */
async function takeQuota(env, request, kind) {
  const cls = kind || quotaClass(request, env);
  const limit = dailyLimit(env, kind ? "app" : cls);
  if (!env.ARSLATE_KV || !limit) return true;
  const day = new Date().toISOString().slice(0, 10);
  const key = `quota:${day}:${cls}:${await sha256(clientIp(request))}`;
  const used = parseInt((await env.ARSLATE_KV.get(key)) || "0", 10);
  if (used >= limit) return false;
  await env.ARSLATE_KV.put(key, String(used + 1), { expirationTtl: 60 * 60 * 26 });
  return true;
}

export function cleanText(value) {
  if (typeof value !== "string") return "";
  return value.normalize("NFC").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim();
}

const judgeOn = (env) => env.ARSLATE_JUDGE === "on";

function claude(env, options) {
  return new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    ...(env.ANTHROPIC_BASE_URL ? { baseURL: env.ANTHROPIC_BASE_URL } : {}),
    ...options,
  });
}

/** One rewrite. `extra` is passed to userMessage (dictionary lines; on the retry, the rejected rewrite and why). */
export async function translate({ text, previous, persona, env, extra, timeout = 20_000, maxRetries = 1 }) {
  const client = claude(env, { maxRetries, timeout });
  const model = env.ARSLATE_MODEL || DEFAULT_MODEL;
  const msg = await client.beta.messages.create({
    model,
    max_tokens: 4000,
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: userMessage(text, previous, persona, extra) }],
    // The answer comes back as {"text": "..."}: no preamble, quotes or alternatives can slip around it.
    output_config: { effort: env.ARSLATE_EFFORT || "low", format: { type: "json_schema", schema: ANSWER_SCHEMA } },
    ...(FALLBACK_MODELS.has(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {}),
  });
  if (msg.stop_reason === "refusal") return { refused: true, model: msg.model, usage: msg.usage };
  const out = answerText(msg.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
  return { text: out, model: msg.model, usage: msg.usage, truncated: msg.stop_reason === "max_tokens" };
}

/**
 * Asks the checker whether `rewrite` keeps what `text` says. Never throws: when the call fails, times out or answers
 * something unreadable, the rewrite passes ({ok: true, skipped: true}), so the checker can only ever cost a retry.
 */
export async function judge({ text, rewrite, persona, env, dictionary, timeout = 6000 }) {
  try {
    const msg = await claude(env, { maxRetries: 0, timeout }).beta.messages.create({
      model: env.ARSLATE_MODEL || DEFAULT_MODEL,
      max_tokens: 1000,
      system: [{ type: "text", text: JUDGE_PROMPT, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: judgeMessage(text, rewrite, persona, dictionary) }],
      output_config: { effort: "low", format: { type: "json_schema", schema: VERDICT_SCHEMA } },
    });
    const v = JSON.parse(msg.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
    if (v && v.ok === false && typeof v.problem === "string" && v.problem.trim()) return { ok: false, problem: v.problem.trim().slice(0, 300), usage: msg.usage };
    if (v && v.ok === true) return { ok: true, usage: msg.usage };
  } catch (e) {}
  return { ok: true, skipped: true };
}

/** What is wrong with a rewrite: the code checks first, and the checker only when those found nothing. */
async function review({ text, rewrite, persona, env, dictionary, timeout }) {
  const found = problems(text, rewrite, persona);
  if (found.length || !judgeOn(env)) return { reasons: found, judge: judgeOn(env) ? "not_asked" : "off" };
  const v = await judge({ text, rewrite, persona, env, dictionary, timeout });
  return { reasons: v.ok ? [] : [v.problem], judge: v.skipped ? "skipped" : v.ok ? "ok" : "failed", usage: v.usage };
}

/**
 * A rewrite that has been checked, with one retry when the check fails.
 * Returns the translate() result of the answer to send, plus `quality`: "clean" (passed), "retried" (the retry
 * passed) or "flagged" (still has a problem; it is sent anyway, since a flawed answer beats none), and `log`.
 */
export async function checkedTranslate({ text, previous, persona, env }) {
  const started = Date.now();
  const left = () => ANSWER_BY_MS - (Date.now() - started);
  const dictionary = dictionaryLines(text, persona);
  const first = await translate({ text, previous, persona, env, extra: { dictionary } });
  const log = { dictionary: dictionary.length, usage: [first.usage] };
  if (first.refused || !first.text || first.truncated) return { ...first, quality: "flagged", log };
  first.text = tidy(text, first.text);

  const r1 = await review({ text, rewrite: first.text, persona, env, dictionary, timeout: Math.min(6000, Math.max(1500, left() - 3000)) });
  Object.assign(log, { judge: r1.judge, reasons: r1.reasons, first: first.text });
  if (r1.usage) log.usage.push(r1.usage);
  if (!r1.reasons.length) return { ...first, quality: "clean", log };
  if (Date.now() - started > RETRY_UNTIL_MS) return { ...first, quality: "flagged", log };

  log.retried = true;
  let second = null;
  try {
    second = await translate({
      text, previous, persona, env,
      extra: { dictionary, rejected: { text: first.text, reasons: r1.reasons } },
      timeout: Math.max(2000, left()), maxRetries: 0,
    });
  } catch (e) {}
  if (!second || second.refused || !second.text || second.truncated) return { ...first, quality: "flagged", log };
  log.usage.push(second.usage);
  second.text = tidy(text, second.text);
  // The retry is checked by code only: a second opinion from the checker would cost another call and more waiting.
  const r2 = problems(text, second.text, persona);
  log.retry_reasons = r2;
  if (r2.length >= r1.reasons.length) return { ...first, quality: "flagged", log };
  return { ...second, quality: r2.length ? "flagged" : "retried", log };
}

async function handleCheck(request, env, cors) {
  if (!env.ANTHROPIC_API_KEY) return json({ error: "not_configured" }, 503, cors);
  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) return json({ error: "bad_request" }, 415, cors);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400, cors);
  }
  const text = cleanText(body && body.text), rewrite = cleanText(body && body.rewrite);
  if (!text || !rewrite) return json({ error: "empty" }, 400, cors);
  if (text.length > MAX_CHARS || rewrite.length > MAX_CHARS * 2) return json({ error: "too_long", max: MAX_CHARS }, 413, cors);
  const persona = body.persona === "arsit" ? "arsit" : "ars";
  if (!(await takeQuota(env, request, "check"))) return json({ error: "daily_limit" }, 429, cors);
  const code = problems(text, rewrite, persona);
  if (!judgeOn(env)) return json({ code, judge: "off" }, 200, cors);
  const v = await judge({ text, rewrite, persona, env, dictionary: dictionaryLines(text, persona) });
  return json({ code, judge: v.skipped ? "skipped" : v.ok ? "ok" : "failed", problem: v.problem }, 200, cors);
}

async function handleTranslate(request, env, cors) {
  if (!env.ANTHROPIC_API_KEY) return json({ error: "not_configured" }, 503, cors);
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
  const text = cleanText(body && body.text);
  if (!text) return json({ error: "empty" }, 400, cors);
  if (text.length > MAX_CHARS) return json({ error: "too_long", max: MAX_CHARS }, 413, cors);
  const previous = cleanText(body.previous).slice(0, MAX_CHARS * 2) || null;
  const persona = body.persona === "arsit" ? "arsit" : "ars";

  // Only first versions are cached; "another version" always asks again.
  // The key includes the model and the instructions, so a new prompt or model never serves yesterday's answers.
  const cacheKey = env.ARSLATE_KV && !previous ? `tr:${await promptVersion(env)}:${persona}:${await sha256(text)}` : null;
  if (cacheKey) {
    const hit = await env.ARSLATE_KV.get(cacheKey);
    if (hit) return json({ text: hit, cached: true }, 200, cors);
  }
  if (!(await takeQuota(env, request))) return json({ error: "daily_limit" }, 429, cors);

  const started = Date.now();
  const res = await checkedTranslate({ text, previous, persona, env });
  // One line per translation for cost and quality tracking (wrangler tail / Workers logs): the token counts are summed
  // over every call this translation made (the rewrite, the checker, the retry). Only counts are logged: the reasons
  // themselves quote words of the text, and the privacy page promises the text is never written to the log.
  const sum = (k) => res.log.usage.reduce((n, u) => n + ((u && u[k]) || 0), 0);
  console.log(JSON.stringify({
    event: "translate", persona, model: res.model, chars: text.length, refused: Boolean(res.refused),
    input_tokens: sum("input_tokens"), output_tokens: sum("output_tokens"), cache_read: sum("cache_read_input_tokens"),
    calls: res.log.usage.length, quality: res.quality, judge: res.log.judge, retried: Boolean(res.log.retried),
    problems: (res.log.reasons || []).length, retry_problems: res.log.retry_reasons ? res.log.retry_reasons.length : undefined,
    dictionary: res.log.dictionary, ms: Date.now() - started,
  }));
  if (res.refused) return json({ error: "refused" }, 422, cors);
  if (!res.text || res.truncated) return json({ error: "no_text" }, 502, cors);
  if (cacheKey) await env.ARSLATE_KV.put(cacheKey, res.text, { expirationTtl: CACHE_TTL[res.quality] });
  const checks = body.debug === true && res.log.reasons && res.log.reasons.length
    ? { first: res.log.first, reasons: res.log.reasons, judge: res.log.judge, retry_reasons: res.log.retry_reasons }
    : undefined;
  return json({ text: res.text, model: res.model, quality: res.quality, checks }, 200, cors);
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!originAllowed(request, env)) return json({ error: "forbidden_origin" }, 403, cors);
    const { pathname } = new URL(request.url);
    try {
      if (pathname === "/api/health" && request.method === "GET") {
        return json(
          {
            ok: true,
            ai: Boolean(env.ANTHROPIC_API_KEY),
            model: env.ARSLATE_MODEL || DEFAULT_MODEL,
            cache: Boolean(env.ARSLATE_KV),
            daily_limit: dailyLimit(env, "app") || null,
            daily_limit_web: dailyLimit(env, "web") || null,
            checker: judgeOn(env),
          },
          200,
          cors,
        );
      }
      if (pathname === "/api/translate" && request.method === "POST") return await handleTranslate(request, env, cors);
      if (pathname === "/api/check" && request.method === "POST") return await handleCheck(request, env, cors);
      return json({ error: "not_found" }, 404, cors);
    } catch (err) {
      console.error("request failed", err && err.message);
      return json({ error: "server_error" }, 500, cors);
    }
  },
};
