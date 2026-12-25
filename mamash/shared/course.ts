// What all the teams share: the נע״תים מסלוליים, and what each of them sends to every team. The course keeps the
// one list of titles, updates and tasks, and says how each team stands. A team keeps a copy of it among its own, where its people
// answer and do; back to the course go only numbers. No I/O here either: server/worker.ts carries it, and the
// demo has a course of its own.
import { AppError, asked, brief, isWide, missing, naatName, WIDE, type Ctx, type Errand, type Holder, type Id, type NaatKey, type Post, type Push, type Report, type Result, type State, type Task, type WideTitle } from './core.ts'

export type WidePost = Pick<Post, 'id' | 'text' | 'by' | 'at' | 'edited' | 'did' | 'until' | 'nudged'> & { key: NaatKey; from: Holder }
export type WideTask = Pick<Task, 'id' | 'title' | 'note' | 'due' | 'by' | 'at'> & { key: NaatKey; from: Holder }
/** `rev` grows with every change, so a team never goes back to something older that arrives late. */
export type Course = { rev: number; titles: WideTitle[]; posts: WidePost[]; tasks: WideTask[]; reports: Record<string, Report> }

export const TEAMS = ['1', '2', '3', '4', '5', '6', '7']
export const newCourse = (): Course => ({ rev: 0, titles: structuredClone(WIDE), posts: [], tasks: [], reports: {} })
const LIMITS = { titles: 20, posts: 60, tasks: 200 }
const no = (message: string, status = 400): never => { throw new AppError(message, status) }

/** Does for a team what one of its people asked. The team has looked at who they are; whose title it is, is decided here. */
export function runErrand(before: Course, team: string, e: Errand, ctx: Ctx): Course {
  const c = structuredClone(before)
  c.rev++
  const title = (key: NaatKey) => c.titles.find((t) => t.key === key) ?? no('הנע״ת כבר לא קיים', 404)
  const nameOf = (t: WideTitle) => naatName({ wide: c.titles }, t.key)
  /** Not while another team holds it. */
  const free = (t: WideTitle) => { if (t.holder && t.holder.team !== team) no(`${nameOf(t)} אצל ${t.holder.name} מצוות ${t.holder.team}. רק הממ״ש שם יכול לשנות`, 409); return t }
  const mine = (key: NaatKey) => { const { holder } = title(key); return holder?.team === team && holder.id === e.by.id ? holder : no('אין לך הרשאה לפעולה הזאת', 403) }
  const post = (id: Id) => { const p = c.posts.find((x) => x.id === id) ?? no('העדכון כבר לא קיים', 404); mine(p.key); return p }
  const task = (id: Id) => { const t = c.tasks.find((x) => x.id === id) ?? no('המשימה כבר לא קיימת', 404); mine(t.key); return t }
  const give = (t: WideTitle, to: { id: Id; name: string } | null) => {
    // One for each person here too.
    if (to) for (const x of c.titles) if (x.holder?.team === team && x.holder.id === to.id) x.holder = null
    t.holder = to && { team, id: to.id, name: to.name }; t.since = c.rev
  }
  const unique = (name: string, key: NaatKey) => { if (c.titles.some((t) => t.name === name && t.key !== key)) no('כבר יש נע״ת מסלולי בשם הזה') }

  switch (e.type) {
    case 'title.add': {
      if (c.titles.length >= LIMITS.titles) no('הגעתם למספר המרבי')
      unique(e.name, e.key)
      const t: WideTitle = { key: e.key, name: e.name, holder: null }
      c.titles.push(t); give(t, e.to)
      break
    }
    case 'title.give': give(free(title(e.key)), e.to); break
    case 'title.name': unique(e.name, e.key); free(title(e.key)).name = e.name; break
    case 'title.remove': {
      const t = free(title(e.key))
      // What was sent is on every team's screens, and is not for one team to take away.
      if (c.posts.some((p) => p.key === t.key) || c.tasks.some((x) => x.key === t.key)) no('יש עדכונים או משימות ששלח לכל המסלול. קודם הוא מוחק אותם')
      c.titles = c.titles.filter((x) => x !== t)
      break
    }
    case 'post.add': {
      const from = mine(e.key), rest = c.posts.filter((p) => p.key !== e.key), own = c.posts.filter((p) => p.key === e.key)
      const p: WidePost = { id: e.id, key: e.key, text: e.text, by: e.by.id, at: ctx.now, from, ...(e.did && { did: true as const }), ...(e.until && { until: e.until }) }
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

// ---------- In a team ----------

export function reportOf(s: State): Report {
  const holds = s.wide.filter((t) => t.holder?.team === s.course.here).flatMap((t) => { const m = s.members.find((x) => x.id === t.holder!.id); return m ? [[t.key, m.name]] : [] })
  const posts = s.wide.flatMap((t) => s.spaces[t.key]!.posts).map((p) => { const all = asked(s, p).length; return [p.id, [all - missing(s, p).length, all]] })
  return { holds: Object.fromEntries(holds), posts: Object.fromEntries(posts), done: s.tasks.filter((t) => isWide(t.naat) && t.done).map((t) => t.id) }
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
  const others = (writer: Id) => s.members.map((m) => m.id).filter((id) => id !== writer)
  const recent = (at: number) => ctx.now - at < DAY_MS

  for (const t of s.wide) if (!c.titles.some((x) => x.key === t.key)) { delete s.naats[t.key]; delete s.spaces[t.key] }
  s.wide = c.titles
  s.course = { rev: c.rev, here, reports: c.reports }
  for (const t of c.titles) {
    const id = t.holder?.team === here && s.members.some((m) => m.id === t.holder!.id) ? t.holder.id : null, name = naatName(s, t.key)
    if (id && id !== by && s.naats[t.key] !== id) push({ to: [id], kind: 'always', title: 'נע״ת חדש אצלך', body: name, go: `naat-${t.key}`, tag: `naat-${t.key}` })
    s.naats[t.key] = id
    const had = s.spaces[t.key]?.posts ?? []
    s.spaces[t.key] = {
      trackers: [],
      posts: c.posts.filter((p) => p.key === t.key).map(({ key: _, ...p }): Post => {
        const was = had.find((x) => x.id === p.id), next: Post = { ...p, ask: 'read', got: was?.got ?? {} }
        // (Another hour starts its reminder over.)
        if (was?.step && was.until === p.until && was.edited === p.edited) next.step = was.step
        if (was?.reminded) next.reminded = was.reminded
        const go = `post-${p.id}`
        if (!was && recent(p.at)) push({ to: others(p.by), kind: 'posts', title: name, body: brief(p.text), go, tag: go })
        if (was && (p.nudged ?? 0) > (was.nudged ?? 0)) push({ to: missing(s, next).filter((id) => id !== p.by), kind: 'always', title: 'תזכורת: מחכים לתשובה שלך', body: brief(p.text), go, tag: go })
        return next
      }),
    }
  }
  s.tasks = s.tasks.filter((t) => !isWide(t.naat) || c.tasks.some((x) => x.id === t.id))
  for (const { key, ...t } of c.tasks) {
    const was = s.tasks.find((x) => x.id === t.id)
    if (was) { Object.assign(was, { title: t.title, note: t.note, due: t.due }); continue }
    s.tasks.push({ ...t, area: null, naat: key, who: [], done: false, doneBy: null, doneAt: null })
    if (recent(t.at)) push({ to: others(t.by), kind: 'tasks', title: 'משימה לכל המסלול', body: brief(t.title), go: `naat-${key}`, tag: `task-${t.id}` })
  }
  // Only the numbers moved: that is on the screen of whoever sent it, and on nobody else's.
  const shown = (x: State) => JSON.stringify([x.wide, x.spaces, x.tasks])
  if (shown(s) === shown(before)) out.tell = s.wide.flatMap((t) => s.naats[t.key] ?? [])
  else delete out.tell
  return out
}
