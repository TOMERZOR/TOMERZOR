// What all the teams share: the נע״תים מסלוליים, what each of them sends to every team, and what the teams' own נע״תים
// report to them. The course keeps the one list of titles, updates, tasks and reports, and says how each team stands. A team keeps
// a copy of it among its own, where its people answer and do; back to the course go only numbers. No I/O here
// either: server/worker.ts carries it, and the demo has a course of its own.
import { allWide, AppError, asked, brief, clock, HOME, inApp, isWide, missing, naatName, teamTitles, timeOf, underOf, WIDE, type Ctx, type Dispatch, type Errand, type Holder, type Id, type NaatKey, type Post, type Push, type Report, type Result, type State, type Task, type WideTitle } from './core.ts'

export type WidePost = Pick<Post, 'id' | 'text' | 'by' | 'at' | 'edited' | 'did' | 'until' | 'nudged'> & { key: NaatKey; from: Holder; report?: true }
export type WideTask = Pick<Task, 'id' | 'title' | 'note' | 'due' | 'by' | 'at'> & { key: NaatKey; from: Holder }
/** `rev` grows with every change, so a team never goes back to something older that arrives late. */
export type Course = { rev: number; titles: WideTitle[]; posts: WidePost[]; tasks: WideTask[]; dispatches: Dispatch[]; reports: Record<string, Report> }

export const TEAMS = ['1', '2', '3', '4', '5', '6', '7']
export const newCourse = (): Course => ({ rev: 0, titles: structuredClone(WIDE), posts: [], tasks: [], dispatches: [], reports: {} })
/** A course saved before it had a title over each of the teams' own, or anything was reported to them. */
export const upgradeCourse = (saved: Course): Course => ({ ...saved, titles: allWide(saved.titles), dispatches: saved.dispatches ?? [] })
const LIMITS = { titles: 24, posts: 60, tasks: 200, dispatches: 30 }
const no = (message: string, status = 400): never => { throw new AppError(message, status) }

/** Does for a team what one of its people asked. The team has looked at who they are; whose title it is, is decided here. */
export function runErrand(before: Course, team: string, e: Errand, ctx: Ctx): Course {
  const c = structuredClone(before)
  c.rev++
  const title = (key: NaatKey) => c.titles.find((t) => t.key === key) ?? no('הנע״ת כבר לא קיים', 404)
  const nameOf = (t: WideTitle) => naatName({ wide: c.titles }, t.key)
  const mine = (key: NaatKey) => { const { holder } = title(key); return holder?.team === team && holder.id === e.by.id ? holder : no('אין לך הרשאה לפעולה הזאת', 403) }
  const post = (id: Id) => { const p = c.posts.find((x) => x.id === id) ?? no('העדכון כבר לא קיים', 404); mine(p.key); return p }
  const task = (id: Id) => { const t = c.tasks.find((x) => x.id === id) ?? no('המשימה כבר לא קיימת', 404); mine(t.key); return t }
  const give = (t: WideTitle, to: Holder | null) => {
    if (to && !(to.name && TEAMS.includes(to.team))) no('האדם לא נמצא. רעננו ונסו שוב', 404)
    // One for each person here too.
    if (to) for (const x of c.titles) if (x.holder?.team === to.team && x.holder.id === to.id) { x.holder = null; x.since = c.rev }
    t.holder = to && { team: to.team, id: to.id, name: to.name }; t.since = c.rev
  }
  const unique = (name: string, key: NaatKey) => { if (c.titles.some((t) => t.name === name && t.key !== key)) no('כבר יש נע״ת מסלולי בשם הזה') }

  if (e.type.startsWith('title.') && team !== HOME) no('אין לך הרשאה לפעולה הזאת', 403)
  switch (e.type) {
    case 'title.add': {
      if (c.titles.length >= LIMITS.titles) no('הגעתם למספר המרבי')
      unique(e.name, e.key)
      const t: WideTitle = { key: e.key, name: e.name, holder: null }
      c.titles.push(t); give(t, e.to)
      break
    }
    case 'title.give': give(title(e.key), e.to); break
    case 'title.name': unique(e.name, e.key); title(e.key).name = e.name; break
    case 'title.remove': {
      const t = title(e.key)
      // What was sent is on every team's screens, and whoever sent it takes it away.
      if (c.posts.some((p) => p.key === t.key) || c.tasks.some((x) => x.key === t.key)) no('יש עדכונים או משימות ששלח לכל המסלול. קודם הוא מוחק אותם')
      c.titles = c.titles.filter((x) => x !== t)
      c.dispatches = c.dispatches.filter((d) => d.key !== t.key)
      break
    }
    case 'post.add': {
      const from = mine(e.key), rest = c.posts.filter((p) => p.key !== e.key), own = c.posts.filter((p) => p.key === e.key)
      const p: WidePost = { id: e.id, key: e.key, text: e.text, by: e.by.id, at: ctx.now, from, ...(e.report && { report: true as const }), ...(e.did && { did: true as const }), ...(e.until && { until: e.until }) }
      c.posts = [...rest, p, ...own.slice(0, LIMITS.posts - 1)]
      break
    }
    case 'post.edit': {
      const p = post(e.id)
      if (e.text !== p.text) { p.text = e.text; p.edited = ctx.now }
      if (e.until !== undefined) { p.edited = ctx.now; if (e.until) p.until = e.until; else delete p.until }
      break
    }
    case 'post.remind': post(e.id).nudged = ctx.now; break
    case 'post.delete': { const p = post(e.id); c.posts = c.posts.filter((x) => x !== p); break }
    case 'task.add': {
      const from = mine(e.key)
      if (c.tasks.length >= LIMITS.tasks) no('הגעתם למספר המרבי. אפשר למחוק משימות ישנות')
      c.tasks.push({ id: e.id, key: e.key, title: e.title, note: e.note, due: e.due, by: e.by.id, at: ctx.now, from })
      break
    }
    case 'task.update': Object.assign(task(e.id), { title: e.title, note: e.note, due: e.due }); break
    case 'task.delete': { const t = task(e.id); c.tasks = c.tasks.filter((x) => x !== t); break }
    case 'dispatch.add': {
      if (!title(e.key).holder) no(`עוד לא נבחר ${nameOf(title(e.key))}`)
      const d: Dispatch = { id: e.id, key: e.key, team, by: e.by, at: ctx.now, text: e.text, ...(e.to && { to: e.to }) }
      const own = c.dispatches.filter((x) => x.key === e.key && x.team === team).slice(0, LIMITS.dispatches - 1)
      c.dispatches = [d, ...c.dispatches.filter((x) => x.key !== e.key || x.team !== team || own.includes(x))]
      break
    }
    case 'dispatch.delete': {
      if (!c.dispatches.some((d) => d.id === e.id && d.team === team)) no('הדיווח כבר לא קיים', 404)
      c.dispatches = c.dispatches.filter((d) => d.id !== e.id)
      break
    }
  }
  return c
}

/** What a team has to say, when it knew of the course up to `rev`. The same course when there is nothing new in it. */
export function hear(before: Course, team: string, r: Report, rev = Infinity): Course {
  const titles = before.titles.map((t): WideTitle => {
    if (t.holder?.team !== team || rev < (t.since ?? 0)) return t
    // Someone who is no longer in the team, or goes by another name.
    const name = r.holds[t.key]
    return name === t.holder.name ? t : { ...t, holder: name === undefined ? null : { ...t.holder, name } }
  })
  const same = titles.every((t, i) => t === before.titles[i]) && JSON.stringify(before.reports[team]) === JSON.stringify(r)
  return same ? before : { ...before, rev: before.rev + 1, titles, reports: { ...before.reports, [team]: r } }
}
/** The teams that see how the others stand. */
export const holding = (c: Course) => [...new Set(c.titles.flatMap((t) => t.holder?.team ?? []))]
/** The course as one team gets it: what was reported, and who reports in each team, go only to where the נע״ת מסלולי is. What the team itself said it has too. */
export function forTeam(c: Course, team: string): Course {
  const here = (key: NaatKey) => c.titles.find((t) => t.key === key)?.holder?.team === team
  return {
    ...c,
    dispatches: c.dispatches.filter((d) => d.team === team || here(d.key)),
    reports: Object.fromEntries(Object.entries(c.reports).map(([t, r]) => [t, t === team ? r : { ...r, under: Object.fromEntries(Object.entries(r.under ?? {}).filter(([key]) => here(key))) }])),
  }
}
/** Someone who may be given one of the course's titles, and the title they have in their own team. */
export type Candidate = Holder & { naat?: string }
export const candidates = (s: State, team: string): Candidate[] => s.members.filter(inApp).map(({ id, name }) => { const has = teamTitles(s).find((n) => s.naats[n.key] === id); return { team, id, name, ...(has && { naat: has.name }) } })

// ---------- In a team ----------

export function reportOf(s: State): Report {
  const holds = s.wide.filter((t) => t.holder?.team === s.course.here).flatMap((t) => { const m = s.members.find((x) => x.id === t.holder!.id); return m ? [[t.key, m.name]] : [] })
  const posts = s.wide.flatMap((t) => s.spaces[t.key]!.posts).map((p) => { const all = asked(s, p).length; return [p.id, [all - missing(s, p).length, all]] })
  const under = s.wide.flatMap((t) => { const own = underOf(s, t.key), m = own && s.members.find((x) => x.id === s.naats[own.key]); return m ? [[t.key, m.name]] : [] })
  return { holds: Object.fromEntries(holds), posts: Object.fromEntries(posts), done: s.tasks.filter((t) => isWide(t.naat) && t.done).map((t) => t.id), under: Object.fromEntries(under) }
}

const DAY_MS = 86_400_000
/**
 * Brings a team up to date with the course: what is new is added and told, what was changed changes, and the team's own answers stay.
 * `by`: whoever has just done it, here. `quiet`: a team that is only starting. The same state when it has all of it.
 */
export function take(before: State, c: Course, here: string, ctx: Ctx, by?: Id, quiet = false): Result {
  const out: Result = { state: before, push: [], schedule: [], revoke: [], tell: [] }
  if (c.rev <= before.course.rev) return out
  const s = (out.state = structuredClone(before))
  const push = (p: Push) => { if (!quiet && p.to.length) out.push.push(p) }
  const others = (writer: Id) => s.members.filter((m) => m.id !== writer && inApp(m)).map((m) => m.id)
  const recent = (at: number) => ctx.now - at < DAY_MS

  for (const t of s.wide) if (!c.titles.some((x) => x.key === t.key)) { delete s.naats[t.key]; delete s.spaces[t.key] }
  s.wide = c.titles
  s.course = { rev: c.rev, here, reports: c.reports, dispatches: c.dispatches }
  for (const t of c.titles) {
    const id = t.holder?.team === here && s.members.some((m) => m.id === t.holder!.id) ? t.holder.id : null, name = naatName(s, t.key)
    if (id && id !== by && s.naats[t.key] !== id) push({ to: [id], kind: 'always', title: 'נע״ת חדש אצלך', body: name, go: `naat-${t.key}`, tag: `naat-${t.key}` })
    s.naats[t.key] = id
    const had = s.spaces[t.key]?.posts ?? []
    s.spaces[t.key] = {
      trackers: [],
      posts: c.posts.filter((p) => p.key === t.key).map(({ key: _, report, ...p }): Post => {
        const was = had.find((x) => x.id === p.id), next: Post = { ...p, ...(report ? { ask: 'report', over: t.key } : { ask: 'read', got: was?.got ?? {} }) }
        // (Another hour starts its reminder over.)
        if (was?.step && was.until === p.until && was.edited === p.edited) next.step = was.step
        if (was?.reminded) next.reminded = was.reminded
        const go = `post-${p.id}`
        if (!was && recent(p.at)) push(report ? { to: missing(s, next), kind: 'always', title: `${name} מבקש דיווח${p.until ? ` עד ${timeOf(clock(p.until).minutes)}` : ''}`, body: brief(p.text), go, tag: go } : { to: others(p.by), kind: 'posts', title: name, body: brief(p.text), go, tag: go })
        if (was && (p.nudged ?? 0) > (was.nudged ?? 0)) push({ to: missing(s, next).filter((id) => id !== p.by), kind: 'always', title: `תזכורת: מחכים ל${report ? 'דיווח' : 'תשובה'} שלך`, body: brief(p.text), go, tag: go })
        return next
      }),
    }
  }
  s.tasks = s.tasks.filter((t) => !isWide(t.naat) || c.tasks.some((x) => x.id === t.id))
  for (const { key, ...t } of c.tasks) {
    const was = s.tasks.find((x) => x.id === t.id)
    if (was) { Object.assign(was, { title: t.title, note: t.note, due: t.due }); continue }
    // The team's own נע״ת of that subject does it, unless their ממ״ש says otherwise.
    const under = underOf(s, key), does = under && s.naats[under.key]
    s.tasks.push({ ...t, area: null, naat: key, who: does ? [does] : [], done: false, doneBy: null, doneAt: null })
    if (recent(t.at)) push({ to: others(t.by).filter((id) => !does || id === does), kind: 'tasks', title: 'משימה לכל המסלול', body: brief(t.title), go: `naat-${key}`, tag: `task-${t.id}` })
  }
  // What was reported, to whoever it is for. (Not what was already there when the title came to them.)
  for (const d of c.dispatches) {
    const id = s.naats[d.key]
    if (id && id !== d.by.id && recent(d.at) && before.naats[d.key] && !before.course.dispatches.some((x) => x.id === d.id)) push({ to: [id], kind: 'always', title: `דיווח מצוות ${d.team}`, body: brief(`${d.by.name}: ${d.text}`), go: `naat-${d.key}`, tag: `dispatch-${d.id}` })
  }
  // Only the numbers moved: that is on the screen of whoever sent it, and on nobody else's.
  const shown = (x: State) => JSON.stringify([x.wide, x.spaces, x.tasks, x.course.dispatches])
  if (shown(s) === shown(before)) out.tell = s.wide.flatMap((t) => s.naats[t.key] ?? [])
  else delete out.tell
  return out
}
