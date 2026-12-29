// ממ״ש קל: the teams' server (Cloudflare Worker). One Durable Object holds one whole team, so every
// change happens in order, reaches the open phones over a WebSocket and goes out as a Web Push.
// Each team has its own object, its own links and its own setup key. Between teams passes only what a נע״ת מסלולי sends to
// all of them, with their name and team, how many in each team have read or done it, and what a team's נע״ת reports to
// the נע״ת מסלולי (see shared/course.ts): one more object, the Course, keeps that and brings it to the teams.
//
// Everybody has a personal link. Only the SHA-256 of a link's key is stored.
//
//   GET  /health
//  A team's own, under /t/<1-7>. (Team 5 was here before there were others, and has them at the root.)
//   POST /setup       { key, team, emblem, name, phone, courseStart, weeks } -> { token }   once, with the team's setup key
//   GET  /emblem/<id>                             the picture the team put up
//   POST /board/see   { key } -> { board, at }    how the exams stand, for whoever holds the link to watch, and when that last changed
//   POST /board/act   { key, action } -> { board, at, id }   writes in the exams, where the link may
//   POST /pair        { code } -> { token }       the one-time code that moves a person to their Home Screen app
//   POST /join/info   { key } -> { free, own, team }   the נע״תים still free, for someone holding the team's sign-up link
//   POST /join        { key, name, phone, naat } -> { token }   signs up
//   GET  /ws          WebSocket; the first message is { token }, then { t: 'changed' } on every change. With { board: key } only on what that link shows
//  with Authorization: Bearer <token>, and ?v=<how much the app knows of>: 2 titles other than the first seven, 3 reports between them, 4 a third time for an exam, 5 what is practical, 6 whoever waits for a result:
//   GET  /state       what this person may see; for the ממ״ש also who has no notifications on
//   POST /act         { type, ... } -> { view, id }       see shared/core.ts
//   POST /link        { id } -> { token }         a new personal link for someone (ממ״ש, administrator)
//   POST /invite      -> { key, until }           the team's sign-up link; made if there is none (ממ״ש, administrator)
//   POST /invite/off                              closes it
//   POST /board       { grades, edit } -> { view }   the link to watch: made if there is none, with everyone's grades or without, and whether it also writes (ממ״ש, administrator)
//   POST /board/off   -> { view }                 closes it
//   POST /people      -> { people }               in the other teams, for team 5's administrator to choose a נע״ת מסלולי from
//   POST /emblem      { image } -> { view }       a picture for the team, or null for none (ממ״ש, administrator)
//   POST /pair/new    -> { code }
//   GET  /push/key    POST /push/on { subscription }    POST /push/off { endpoint }    POST /push/test

import { act, AppError, boardOf, clock, GUEST, create, dayWas, forgetPast, freeNaats, gradeOf, hasPassing, inApp, isLead, isManager, isWide, join, managers, NAATS, nextStep, phone, resultsOf, runSteps, schedulePush, SITTINGS, upgrade, view, waiting, wants, type Action, type DayWas, type Errand, type Mark, type Push, type Report, type SeenExam, type State, type Told, type View } from '../shared/core.ts'
import { candidates, forTeam, hear, holding, newCourse, reportOf, runErrand, take, TEAMS, upgradeCourse, type Candidate, type Course as Shared } from '../shared/course.ts'
import { encryptPayload, vapidHeader, newVapidKeys, cleanSubscription, type Subscription, type VapidKeys } from './push.ts'

type Env = { TEAM: DurableObjectNamespace; COURSE: DurableObjectNamespace; SETUP_HASH: string; [more: `SETUP_HASH_${number}`]: string | undefined }
/** `before`: the days as they were before the edits that wait to be told. */
type Jobs = { flushAt?: number; dates?: string[]; by?: string[]; before?: Record<string, DayWas>; purgeAt?: number }
/** The sign-up link's key is kept as it is, so the same link can be shown and sent again until it closes. */
type Invite = { key: string; until: number }
const CLOSED = 'הקישור הזה נמחק או הוחלף. בקשו קישור חדש ממי ששלח אותו'
/** The link to watch, and with `edit` to write by as well. Its key is kept as it is, as the sign-up link's. `at`: when what it shows last changed. */
type Watch = { key: string; grades: boolean; edit?: boolean; at?: number }
/** What a team says to the course, and how much of the course it knew then. */
type Said = { report: Report; rev: number }
type SavedSub = { m: string; sub: Subscription }
type Picture = { type: string; bytes: Uint8Array }

const MAX_BODY = 32 * 1024
const MAX_PICTURE = 400 * 1024 // as it is sent. The app makes it small enough before that
const QUIET = 40_000 // a burst of schedule edits becomes one notification this long after the last one
const PAIR_MS = 10 * 60_000
const PAIR_TRIES = 20
const INVITE_MS = 7 * 86_400_000
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
}
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

const b64u = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const random = (n: number) => b64u(crypto.getRandomValues(new Uint8Array(n)))
const hash = async (s: string) => b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))))
const newId = () => random(9)

const TEAM = /^\/t\/([1-7])(?=\/)/
const teamOf = (path: string) => TEAM.exec(path)?.[1] ?? '5'
/** Where the objects of this server speak to each other. Nobody comes in here from outside. */
const inside = (path: string) => path.replace(TEAM, '').startsWith('/in/')
/** What has changed, a part at a time: a value has a size limit, and most changes touch one part. */
function parts<T extends object>(prefix: string, before: T | null, next: T) {
  const changed: Record<string, unknown> = {}
  for (const key of Object.keys(next) as (keyof T & string)[]) if (!before || JSON.stringify(before[key]) !== JSON.stringify(next[key])) changed[prefix + key] = next[key]
  return changed
}
const whole = (saved: Map<string, unknown>) => Object.fromEntries([...saved].map(([k, v]) => [k.slice(2), v]))
function pictureOf(value: unknown): Picture {
  const [, type, data] = /^data:(image\/(?:png|webp|jpeg));base64,(.+)$/.exec(String(value)) ?? []
  try { return { type: type!, bytes: Uint8Array.from(atob(data!), (c) => c.charCodeAt(0)) } } catch { throw new AppError('התמונה לא נקלטה. נסו תמונה אחרת') }
}

export class Team {
  ctx: DurableObjectState
  env: Env
  storage: DurableObjectStorage
  state: State | null = null

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx
    this.env = env
    this.storage = ctx.storage
    ctx.blockConcurrencyWhile(async () => {
      const saved = await this.storage.list({ prefix: 's:' })
      if (saved.size) this.state = upgrade(whole(saved) as State)
    })
  }

  async save(next: State) {
    const before = this.state, changed = parts('s:', before, next)
    // First here, then on the disk: many answers may arrive together, and each must start from the one before it.
    this.state = next
    if (Object.keys(changed).length) await this.storage.put(changed)
    // Whoever watches is told only of what they can see: most changes are not theirs to know of.
    if (!before || !['s:exams', 's:members', 's:team'].some((part) => part in changed)) return
    const watch = await this.storage.get<Watch>('board')
    if (!watch || JSON.stringify(boardOf(before, watch)) === JSON.stringify(boardOf(next, watch))) return
    await this.storage.put('board', { ...watch, at: Date.now() } satisfies Watch)
    this.watched()
  }
  /** Says to whoever watches that there is something new, or with `over` that the link is closed. */
  watched(over = false) {
    for (const ws of this.ctx.getWebSockets()) {
      if (!(ws.deserializeAttachment() as { board?: true } | null)?.board) continue
      try { if (over) ws.close(4001, 'closed'); else ws.send('{"t":"changed"}') } catch { /* a closing socket */ }
    }
  }
  async watch(key: unknown) {
    const watch = await this.storage.get<Watch>('board')
    return this.state && watch && typeof key === 'string' && key.length < 100 && (await hash(key)) === (await hash(watch.key)) ? watch : null
  }
  /** The team as one person sees it. An older app falls over what it has never heard of: a task of another title, being asked for a report, or a grade that is not known. (Whoever passed without one is for it as if nothing was written yet, and a practical certification is not there.) */
  async see(me: string, now: number, app: number): Promise<View> {
    const v = view(this.state!, me, now)
    if (app < 2) v.tasks = v.tasks.filter((t) => !t.naat || NAATS.some((n) => n.key === t.naat))
    if (app < 3) for (const [key, space] of Object.entries(v.spaces)) if (isWide(key)) space.posts = space.posts.filter((p) => p.ask !== 'report')
    if (app < 6) v.exams = v.exams?.map(noneSat)
    if (app < 5) v.exams = v.exams?.filter((e) => !e.skill).map(allKnown)
    if (app < 4) v.exams = v.exams?.map(twoSittings)
    if (!isManager(this.state!, me)) return v
    const on = new Set([...(await this.storage.list<SavedSub>({ prefix: 'sub:' })).values()].map((s) => s.m))
    const board = await this.storage.get<Watch>('board')
    return { ...v, quiet: v.members.filter((m) => inApp(m) && !on.has(m.id)).map((m) => m.id), ...(board && { board: { key: board.key, grades: board.grades, edit: !!board.edit } }) }
  }

  /** The team's picture is kept apart from the rest, which goes to every phone on every change. */
  async wear(picture: Picture | null) {
    const { emblem: _, ...team } = this.state!.team as State['team'], id = newId()
    if (picture) await this.storage.put('emblem', { id, ...picture })
    else await this.storage.delete('emblem')
    await this.save({ ...this.state!, team: picture ? { ...team, emblem: id } : team })
  }

  async issue(member: string) {
    const token = random(24)
    await this.storage.put(`tok:${await hash(token)}`, member)
    return token
  }
  async who(token: string | null | undefined) {
    if (!token || token.length > 100) return null
    const id = await this.storage.get<string>(`tok:${await hash(token)}`)
    return id && this.state?.members.some((m) => m.id === id) ? id : null
  }
  async invite(now: number) {
    const saved = await this.storage.get<Invite>('invite')
    return saved && saved.until > now ? saved : null
  }
  async revoke(member: string) {
    const gone: string[] = []
    for (const [k, v] of await this.storage.list<string>({ prefix: 'tok:' })) if (v === member) gone.push(k)
    for (const [k, v] of await this.storage.list<SavedSub>({ prefix: 'sub:' })) if (v.m === member) gone.push(k)
    for (const k of gone) await this.storage.delete(k)
    for (const ws of this.ctx.getWebSockets()) if ((ws.deserializeAttachment() as { me?: string } | null)?.me === member) ws.close(4001, 'revoked')
  }

  // ---------- the whole course ----------

  /** Asks the course, and is brought up to date with it on the way. */
  async course(path: string, team: string, body: object = {}, by?: string, quiet = false) {
    const res = await this.env.COURSE.get(this.env.COURSE.idFromName('course')).fetch(`https://course/${path}`, { method: 'POST', body: JSON.stringify({ team, ...body }) })
    const data = await res.json() as Shared & { error?: string }
    if (!res.ok) throw new AppError(data.error ?? 'משהו השתבש בשרת. נסו שוב', res.status)
    await this.learn(data, team, by, quiet)
  }
  async learn(course: Shared, team: string, by?: string, quiet = false) {
    const now = Date.now(), was = this.state!, r = take(was, course, team, { now, id: newId }, by, quiet)
    if (r.state === was) return
    await this.save(r.state)
    if (nextStep(r.state) < Infinity) await this.plan([], '', now, was)
    this.changed(r.tell)
    if (r.push.length) this.ctx.waitUntil(this.send(r.push))
  }
  /** Says to the course how this team stands, when that has changed. What does not get through goes with the next. */
  async tell(team: string) {
    const { state } = this
    if (!state?.course.rev) return
    const report = reportOf(state)
    if (JSON.stringify(report) !== JSON.stringify(state.course.reports[team])) await this.course('report', team, { report, rev: state.course.rev }).catch((e) => console.error('course', e))
  }

  // ---------- requests ----------

  async fetch(request: Request) {
    try {
      return await this.route(request)
    } catch (e) {
      if (e instanceof AppError) return json({ error: e.message }, e.status)
      console.error(e)
      return json({ error: 'משהו השתבש בשרת. נסו שוב' }, 500)
    }
  }

  /** One action, with all that follows from it. */
  async done(me: string, action: Action, now: number, team: string) {
    const was = this.state!, r = act(was, me, action, { now, id: newId })
    if (r.errand) {
      await this.course('errand', team, { errand: r.errand }, me)
      this.ctx.waitUntil(this.tell(team))
      return r.id
    }
    await this.save(r.state)
    for (const id of r.revoke) await this.revoke(id)
    if (r.schedule.length || hasPassing(r.state) || nextStep(r.state) < Infinity) await this.plan(r.schedule, me, now, was)
    this.changed(r.tell)
    if (r.push.length) this.ctx.waitUntil(this.send(r.push))
    this.ctx.waitUntil(this.tell(team))
    return r.id
  }

  async route(request: Request): Promise<Response> {
    const { pathname, searchParams } = new URL(request.url), team = teamOf(pathname), path = pathname.replace(TEAM, ''), app = Number(searchParams.get('v') ?? 1)
    if (path === '/ws') return this.connect(request)
    // (A team knows its number from the first request, before anything has come from the course.)
    if (this.state && this.state.course.here !== team) this.state = { ...this.state, course: { ...this.state.course, here: team } }
    if (path === '/in/people') return json({ people: this.state ? candidates(this.state, team) : [] })
    if (path === '/in/course') {
      // From the course. A team that has not started yet has nothing to say.
      if (!this.state) return json({})
      await this.learn(await request.json(), team)
      return json({ report: reportOf(this.state), rev: this.state.course.rev })
    }

    let body: Record<string, unknown> = {}
    if (request.method === 'POST') {
      const raw = await request.text()
      if (raw.length > (path === '/setup' || path === '/emblem' ? MAX_PICTURE : MAX_BODY)) throw new AppError('הבקשה גדולה מדי', 413)
      try { body = raw ? JSON.parse(raw) : {} } catch { throw new AppError('בקשה לא תקינה') }
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AppError('בקשה לא תקינה')
    }
    const now = Date.now()

    if (path === '/setup' && request.method === 'POST') {
      const want = team === '5' ? this.env.SETUP_HASH : this.env[`SETUP_HASH_${Number(team)}`]
      if (!want || (await hash(String(body.key ?? ''))) !== want) throw new AppError('קישור ההקמה לא תקין', 403)
      if (this.state) {
        // Whoever set the team up and lost the way in before anyone else came (nobody could send them a link) comes back with the same number.
        const [first, ...others] = this.state.members
        if (others.some(inApp) || phone(body.phone) !== first!.phone) throw new AppError('הצוות כבר הוקם. היכנסו עם הקישור האישי', 409)
        return json({ token: await this.issue(first!.id) })
      }
      const picture = body.emblem ? pictureOf(body.emblem) : null
      await this.save(create({ ...body, team: body.team || `צוות ${team}` } as never, { now, id: newId }))
      if (picture) await this.wear(picture)
      // What the course has already said. (Without it the team starts all the same, and hears the next time.)
      try { await this.course('look', team, {}, undefined, true); this.ctx.waitUntil(this.tell(team)) } catch (e) { console.error('course', e) }
      return json({ token: await this.issue(this.state!.mamash.id) })
    }
    if (path.startsWith('/emblem/') && request.method === 'GET') {
      // Without a key: a picture on a page cannot carry one. Its name is only told to whoever may see the team.
      const saved = await this.storage.get<Picture & { id: string }>('emblem')
      if (!saved || path !== `/emblem/${saved.id}`) throw new AppError('לא נמצא', 404)
      return new Response(saved.bytes, { headers: { ...CORS, 'Content-Type': saved.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" } })
    }
    if ((path === '/join/info' || path === '/join') && request.method === 'POST') {
      const invite = await this.invite(now)
      if (!this.state || !invite || (await hash(String(body.key ?? ''))) !== (await hash(invite.key))) throw new AppError('קישור ההרשמה כבר לא פעיל. בקשו מהממ״ש קישור חדש', 403)
      if (path === '/join/info') return json({ free: freeNaats(this.state), own: this.state.own, team: { name: this.state.team.name, emblem: this.state.team.emblem } })
      const r = join(this.state, body as never, { now, id: newId })
      await this.save(r.state)
      this.changed()
      this.ctx.waitUntil(this.send(r.push))
      this.ctx.waitUntil(this.tell(team))
      return json({ token: await this.issue(r.id!) })
    }
    if (path === '/board/see' && request.method === 'POST') {
      const watch = await this.watch(body.key)
      if (!watch) throw new AppError(CLOSED, 403)
      return json({ board: boardOf(this.state!, watch), at: watch.at })
    }
    if (path === '/board/act' && request.method === 'POST') {
      const watch = await this.watch(body.key)
      if (!watch) throw new AppError(CLOSED, 401)
      if (!watch.edit) throw new AppError('הקישור הזה עכשיו לצפייה בלבד', 403)
      if (!body.action || typeof body.action !== 'object') throw new AppError('בקשה לא תקינה')
      const id = await this.done(GUEST, body.action as Action, now, team)
      return json({ board: boardOf(this.state!, watch), at: (await this.storage.get<Watch>('board'))?.at, id })
    }
    if (path === '/pair' && request.method === 'POST') return this.pair(String(body.code ?? ''), now)

    const me = await this.who(request.headers.get('Authorization')?.replace(/^Bearer /, ''))
    if (!me || !this.state) throw new AppError('הקישור לא בתוקף. בקשו מהממ״ש קישור חדש', 401)

    if (request.method === 'GET') {
      if (path === '/state') return json({ view: await this.see(me, now, app) })
      if (path === '/push/key') return json({ key: (await this.vapid()).publicKey })
      throw new AppError('לא נמצא', 404)
    }
    switch (path) {
      case '/act': {
        const id = await this.done(me, body as Action, now, team)
        // Someone can take away their own access.
        return json({ view: this.state.members.some((m) => m.id === me) ? await this.see(me, now, app) : null, id })
      }
      case '/people': {
        if (!isLead(this.state, me)) throw new AppError('אין לך הרשאה לפעולה הזאת', 403)
        return this.env.COURSE.get(this.env.COURSE.idFromName('course')).fetch('https://course/people', { method: 'POST', body: JSON.stringify({ team }) })
      }
      case '/link': {
        const target = this.state.members.find((m) => m.id === body.id)
        if (!target) throw new AppError('האדם לא נמצא בצוות', 404)
        if (!isManager(this.state, me) || (target.admin && target.id !== me)) throw new AppError('אין לך הרשאה לפעולה הזאת', 403)
        // (Whoever is only a name has nobody to send a link to, until there is a number.)
        if (!inApp(target)) throw new AppError('קודם מוסיפים מספר טלפון', 400)
        return json({ token: await this.issue(target.id) })
      }
      case '/invite': {
        if (!isManager(this.state, me)) throw new AppError('אין לך הרשאה לפעולה הזאת', 403)
        let invite = await this.invite(now)
        if (!invite) await this.storage.put('invite', (invite = { key: random(18), until: now + INVITE_MS }))
        return json(invite)
      }
      case '/invite/off': {
        if (!isManager(this.state, me)) throw new AppError('אין לך הרשאה לפעולה הזאת', 403)
        await this.storage.delete('invite')
        return json({ ok: true })
      }
      case '/board': {
        if (!isManager(this.state, me)) throw new AppError('אין לך הרשאה לפעולה הזאת', 403)
        const had = await this.storage.get<Watch>('board')
        await this.storage.put('board', { ...(had ?? { key: random(18) }), grades: body.grades === true, edit: body.edit === undefined ? !!had?.edit : body.edit === true } satisfies Watch)
        this.watched()
        this.changed(managers(this.state))
        return json({ view: await this.see(me, now, app) })
      }
      case '/board/off': {
        if (!isManager(this.state, me)) throw new AppError('אין לך הרשאה לפעולה הזאת', 403)
        await this.storage.delete('board')
        this.watched(true)
        this.changed(managers(this.state))
        return json({ view: await this.see(me, now, app) })
      }
      case '/emblem': {
        if (!isManager(this.state, me)) throw new AppError('אין לך הרשאה לפעולה הזאת', 403)
        await this.wear(body.image === null ? null : pictureOf(body.image))
        this.changed()
        return json({ view: await this.see(me, now, app) })
      }
      case '/pair/new': {
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000).padStart(6, '0')
        await this.storage.put(`pair:${code}`, { m: me, until: now + PAIR_MS })
        return json({ code })
      }
      case '/push/on': {
        const sub = cleanSubscription(body.subscription)
        if (!sub) throw new AppError('הטלפון לא תומך בהתראות', 400)
        const key = `sub:${await hash(sub.endpoint)}`
        const had = (await this.storage.get<SavedSub>(key))?.m === me // the app says it again on every start
        await this.storage.put(key, { m: me, sub } satisfies SavedSub)
        if (!had) this.changed(managers(this.state))
        return json({ ok: true })
      }
      case '/push/off': {
        await this.storage.delete(`sub:${await hash(String(body.endpoint ?? ''))}`)
        this.changed(managers(this.state))
        return json({ ok: true })
      }
      case '/push/test': {
        const sent = await this.send([{ to: [me], kind: 'always', title: 'ממ״ש קל', body: 'ככה ייראו ההתראות. הכול עובד', go: 'schedule', tag: 'test' }])
        if (!sent) throw new AppError('ההתראה לא נשלחה. כבו והפעילו שוב את ההתראות', 502)
        return json({ ok: true })
      }
    }
    throw new AppError('לא נמצא', 404)
  }

  /** Codes are short, so wrong guesses are counted and pairing pauses after a few. */
  async pair(code: string, now: number) {
    const tries = (await this.storage.get<{ n: number; until: number }>('pairTries')) ?? { n: 0, until: 0 }
    if (tries.until < now) { tries.n = 0; tries.until = now + PAIR_MS }
    if (tries.n >= PAIR_TRIES) throw new AppError('יותר מדי ניסיונות. נסו שוב בעוד כמה דקות', 429)
    const key = `pair:${code.replace(/\D/g, '')}`
    const saved = await this.storage.get<{ m: string; until: number }>(key)
    if (!saved || saved.until < now || !this.state?.members.some((m) => m.id === saved.m)) {
      tries.n++
      await this.storage.put('pairTries', tries)
      throw new AppError('הקוד לא נכון או שפג תוקפו', 403)
    }
    await this.storage.delete(key)
    return json({ token: await this.issue(saved.m) })
  }

  // ---------- live updates ----------

  connect(request: Request) {
    if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'websocket only' }, 426)
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]
    // Accepted without a name: nothing is sent to it until its first message proves who it is.
    this.ctx.acceptWebSocket(server)
    return new Response(null, { status: 101, webSocket: client })
  }
  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (message === 'ping') return ws.send('pong')
    let token: unknown, board: unknown
    try { ({ token, board } = JSON.parse(String(message))) } catch { /* closed below */ }
    if (board !== undefined) {
      if (!(await this.watch(board))) return ws.close(4001, 'closed')
      ws.serializeAttachment({ board: true })
      ws.send('{"t":"ready"}')
      return
    }
    const me = await this.who(typeof token === 'string' ? token : null)
    if (!me) return ws.close(4001, 'unknown')
    ws.serializeAttachment({ me })
    ws.send('{"t":"ready"}')
  }
  webSocketClose(ws: WebSocket, code: number) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code) } catch { /* already closed */ } }
  /** Tells the open phones there is something new: everyone's, or only those named. */
  changed(who?: string[]) {
    for (const ws of this.ctx.getWebSockets()) {
      const me = (ws.deserializeAttachment() as { me?: string } | null)?.me
      if (!me || (who && !who.includes(me))) continue
      try {
        if (this.state!.members.some((m) => m.id === me)) ws.send('{"t":"changed"}')
        else ws.close(4001, 'revoked')
      } catch { /* a closing socket */ }
    }
  }

  // ---------- later: schedule news, updates with an hour, and forgetting what was only for its day ----------

  async plan(dates: string[], by: string, now: number, was: State) {
    const jobs = (await this.storage.get<Jobs>('jobs')) ?? {}
    if (dates.length) {
      const { date: today } = clock(now), before = (jobs.before ??= {})
      for (const day of dates) if (day >= today && !jobs.dates?.includes(day)) before[day] ??= dayWas(was, day)
      jobs.dates = [...new Set([...(jobs.dates ?? []), ...dates])]
      jobs.by = [...new Set([...(jobs.by ?? []), by])]
      jobs.flushAt = now + QUIET
    }
    if (hasPassing(this.state!)) jobs.purgeAt ??= now + (1445 - clock(now).minutes) * 60_000
    await this.storage.put('jobs', jobs)
    await this.arm(jobs)
  }
  /** There is one alarm: it is set to whatever comes first. */
  async arm(jobs: Jobs) {
    const at = Math.min(jobs.flushAt ?? Infinity, jobs.purgeAt ?? Infinity, nextStep(this.state!))
    if (at < Infinity) await this.storage.setAlarm(at)
  }
  async alarm() {
    if (!this.state) return
    const now = Date.now() + 500 // an alarm may run a moment early
    const jobs = (await this.storage.get<Jobs>('jobs')) ?? {}
    const push: Push[] = []
    if (jobs.flushAt && jobs.flushAt <= now) {
      const news = schedulePush(this.state, jobs.dates ?? [], jobs.by ?? [], now, jobs.before)
      if (news) push.push(news)
      delete jobs.flushAt; delete jobs.dates; delete jobs.by; delete jobs.before
    }
    const steps = runSteps(this.state, now)
    if (steps) { await this.save(steps.state); push.push(...steps.push) }
    if (jobs.purgeAt && jobs.purgeAt <= now) {
      await this.save(forgetPast(structuredClone(this.state), now))
      for (const [k, v] of await this.storage.list<{ until: number }>({ prefix: 'pair:' })) if (v.until < now) await this.storage.delete(k)
      delete jobs.purgeAt
      if (hasPassing(this.state)) jobs.purgeAt = now + (1445 - clock(now).minutes) * 60_000
    }
    await this.storage.put('jobs', jobs)
    await this.arm(jobs)
    if (push.length) await this.send(push)
  }

  // ---------- notifications ----------

  async vapid() {
    let keys = await this.storage.get<VapidKeys>('vapid')
    if (!keys) await this.storage.put('vapid', (keys = await newVapidKeys()))
    return keys
  }
  /** Sends to every phone of everyone named who wants this kind. Returns how many were taken. */
  async send(list: Push[]) {
    const subs = [...(await this.storage.list<SavedSub>({ prefix: 'sub:' }))]
    if (!subs.length) return 0
    const keys = await this.vapid(), now = Date.now()
    let sent = 0
    await Promise.all(list.flatMap((p) => subs.filter(([, s]) => p.to.includes(s.m) && wants(this.state!, s.m, p.kind)).map(async ([key, s]) => {
      try {
        const res = await fetch(s.sub.endpoint, {
          method: 'POST',
          headers: { Authorization: await vapidHeader(s.sub.endpoint, keys), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'high' },
          body: await encryptPayload(s.sub, JSON.stringify({ title: p.title, body: p.body, go: p.go, tag: p.tag, n: waiting(this.state!, s.m, now) })),
        })
        if (res.ok) sent++
        else if (res.status === 404 || res.status === 410) await this.storage.delete(key) // the app was removed from that phone
        else console.error('push', res.status, await res.text())
      } catch (e) { console.error('push', e) }
    })))
    return sent
  }
}

/** An exam for an app that knows only results: whoever waits for one has nothing written for that time. */
function noneSat({ mine, marks, given, ...e }: SeenExam): SeenExam {
  const all = Object.fromEntries(Object.entries(marks ?? {}).map(([id, m]) => [id, resultsOf(m)] as const).filter(([, m]) => Object.keys(m).length))
  return { ...e, ...(mine && { mine: { ...resultsOf(mine), at: mine.at, by: mine.by } }), ...(marks && { marks: all }), ...(given && { given }) }
}

/** An exam for an app that knows only grades, and not who passed without one. */
function allKnown({ mine, marks, given, ...e }: SeenExam): SeenExam {
  const known = (m: Mark) => !SITTINGS.some((x) => m[x] === true), all = <M extends Mark>(list: Record<string, M>) => Object.fromEntries(Object.entries(list).filter(([, m]) => known(m))) as Record<string, M>
  return { ...e, ...(mine && known(mine) && { mine }), ...(marks && { marks: all(marks) }), ...(given && { given: all(given) }) }
}

/** An exam as an app knows it that never heard of מועד ג׳: the last grade in place of that of מועד ב׳, and only what has a grade. */
function twoSittings({ mine, marks, given, ...e }: SeenExam): SeenExam {
  const two = <M extends Mark>({ a, b, c, ...m }: M) => ({ ...m, ...(typeof a === 'number' && { a }), ...(typeof (c ?? b) === 'number' && { b: c ?? b }) }), known = (m: Mark | undefined) => typeof gradeOf(m) === 'number'
  const all = <M extends Mark>(list: Record<string, M>) => Object.fromEntries(Object.entries(list).filter(([, m]) => known(m)).map(([id, m]) => [id, two(m)])) as Record<string, M>
  return { ...e, ...(mine && known(mine) && { mine: two(mine) as Told }), ...(marks && { marks: all(marks) }), ...(given && { given: all(given) }) }
}

/** What all the teams share, in one place, so that every change to it happens in order. */
export class Course {
  ctx: DurableObjectState
  env: Env
  storage: DurableObjectStorage
  state: Shared = newCourse()

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx
    this.env = env
    this.storage = ctx.storage
    ctx.blockConcurrencyWhile(async () => {
      const saved = await this.storage.list({ prefix: 'c:' })
      if (saved.size) this.state = upgradeCourse(whole(saved) as Shared)
    })
  }
  async save(next: Shared) {
    const changed = parts('c:', this.state.rev ? this.state : null, next)
    this.state = next
    await this.storage.put(changed)
  }

  /** Only from a team's object, which knows who is asking. */
  async fetch(request: Request) {
    try {
      const { pathname } = new URL(request.url), { team, errand, ...said } = await request.json() as { team: string; errand: Errand } & Said
      if (pathname === '/people') return json({ people: await this.people(TEAMS.filter((t) => t !== team)) })
      if (pathname === '/errand') {
        // Whoever is given a title in another team: that they are there, and by what name, their team says.
        const to = 'to' in errand && errand.to && typeof errand.to === 'object' ? errand.to : null
        if (to && to.team !== team) to.name = (await this.people(TEAMS.filter((t) => t === to.team))).find((p) => p.id === to.id)?.name ?? ''
        await this.save(runErrand(this.state, team, errand, { now: Date.now(), id: newId }))
        this.ctx.waitUntil(this.spread(TEAMS.filter((t) => t !== team)))
      }
      if (pathname === '/report') await this.heard([[team, said]], team)
      return json(forTeam(this.state, team))
    } catch (e) {
      if (e instanceof AppError) return json({ error: e.message }, e.status)
      throw e
    }
  }
  team(team: string, path: string, body: string) {
    return this.env.TEAM.get(this.env.TEAM.idFromName(`team-${team}`)).fetch(`https://team/t/${team}/in/${path}`, { method: 'POST', body })
  }
  /** Who is in these teams. It is asked each time, and not kept here. */
  async people(teams: string[]) {
    const all = await Promise.all(teams.map(async (team) => {
      try { return (await (await this.team(team, 'people', '{}')).json() as { people?: Candidate[] }).people ?? [] } catch (e) { console.error('team', team, e); return [] }
    }))
    return all.flat()
  }
  /** Keeps what the teams said. Who holds a title is everyone's news; how all of them stand is only for whoever sent something, so only those teams hear of it. */
  async heard(reports: [string, Said][], from?: string) {
    const next = reports.reduce((c, [team, { report, rev }]) => hear(c, team, report, rev), this.state)
    if (next === this.state) return
    const who = JSON.stringify(next.titles) === JSON.stringify(this.state.titles) ? holding(next) : TEAMS
    await this.save(next)
    this.ctx.waitUntil(this.spread(who.filter((t) => t !== from)))
  }
  /** Brings the course to these teams, and hears from each how it stands. A team that could not be reached is tried again. */
  async spread(teams: string[]) {
    if (!teams.length) return
    const late: string[] = [], reports: [string, Said][] = [], { state } = this
    await Promise.all(teams.map(async (team) => {
      try {
        const res = await this.team(team, 'course', JSON.stringify(forTeam(state, team)))
        if (!res.ok) throw new Error(String(res.status))
        const said = await res.json() as Partial<Said>
        if (said.report) reports.push([team, said as Said])
      } catch (e) { console.error('team', team, e); late.push(team) }
    }))
    if (late.length) {
      await this.storage.put('late', [...new Set([...((await this.storage.get<string[]>('late')) ?? []), ...late])])
      await this.storage.setAlarm(Date.now() + 60_000)
    }
    await this.heard(reports)
  }
  async alarm() {
    const late = (await this.storage.get<string[]>('late')) ?? []
    await this.storage.delete('late')
    await this.spread(late)
  }
}

export default {
  async fetch(request: Request, env: Env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
    const { pathname } = new URL(request.url)
    if (pathname === '/health') return json({ ok: true, service: 'mamash-api' })
    if (inside(pathname)) return json({ error: 'לא נמצא' }, 404)
    return env.TEAM.get(env.TEAM.idFromName(`team-${teamOf(pathname)}`)).fetch(request)
  },
}
