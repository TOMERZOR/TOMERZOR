// What a press changes, worked out on the phone. The screen answers the finger at once, and a moment later the
// server's own answer takes its place; when it refuses, what was there returns. Only what follows from this
// person's own view is here. A form waits for the server, so that nothing typed is ever lost.
import { clock, dayEvents, isMamash, isTime, isWide, minutesOf, restOf, resultsOf, teamTitles, timeOf, titlesOf, untold, type Holder, type Id, type Mark, type NaatKey, type Score, type SeenExam, type SeenTask, type Tracker, type Update, type View } from '../../shared/core.ts'
import { NUMBER } from './which'

/** From the server's view to the one after the press. The server's may have it already, so nothing here adds up twice. */
export type Guess = (v: View) => View

const WEEK_MS = 7 * 86_400_000

const onPost = (v: View, id: Id, change: (p: Update) => Update | null): View => {
  const each = (list: Update[] = []) => list.flatMap((p) => (p.id === id ? (change(p) ?? []) : p))
  return { ...v, posts: each(v.posts), spaces: Object.fromEntries(titlesOf(v).map(({ key }) => [key, { ...v.spaces[key], posts: each(v.spaces[key].posts) }])) }
}
const onTracker = (v: View, key: NaatKey, id: Id, change: (t: Tracker) => Tracker | null): View => ({
  ...v, spaces: { ...v.spaces, [key]: { ...v.spaces[key], trackers: v.spaces[key].trackers.flatMap((t) => (t.id === id ? (change(t) ?? []) : t)) } },
})

/** What this person has chosen in an update: one answer, or several where a poll lets them. */
export const chosen = (p: Update): number[] => p.picks ?? (p.mine === undefined ? [] : [p.mine])
/** `one` person's part in a list of everyone's: another in its place, or with undefined none. */
const put = <T>(all: Record<Id, T>, one: Id, part: T | undefined) => { const next = { ...all }; if (part === undefined) delete next[one]; else next[one] = part; return next }

/** An update once `who` has answered it, or with null (of several, none) has taken the answer back. */
function answered(v: View, p: Update, who: Id, choice: number | number[] | null): Update {
  const picks = choice === null ? [] : Array.isArray(choice) ? choice : [choice], first = picks[0], none = !picks.length
  // A turn that is over or someone else's: the server will say so.
  if (p.one && first !== undefined && first >= 0 && (first < (p.turn ?? 0) || Object.entries(p.got ?? {}).some(([id, n]) => n === first && id !== who))) return p
  const next: Update = { ...p }
  if (p.got) next.got = put(p.got, who, first)
  if (p.all) next.all = put(p.all, who, none ? undefined : picks)
  if (p.missing) next.missing = v.members.map((m) => m.id).filter((id) => (id === who ? none && id !== p.by : p.missing!.includes(id)))
  if (who === v.me) {
    const was = chosen(p)
    if (none) { delete next.mine; delete next.picks } else { next.mine = first; if (p.many) next.picks = picks }
    if (p.counts) next.counts = p.counts.map((n, i) => n - Number(was.includes(i)) + Number(picks.includes(i)))
    if (p.voted !== undefined) next.voted = p.voted - Number(was.length > 0) + Number(!none)
    next.waits = none && p.by !== v.me && (p.one ? p.day! >= clock(Date.now()).date : Date.now() - p.at < WEEK_MS)
  }
  return next
}

/** One that each marks for themselves, once `who` has. */
function marked(v: View, t: SeenTask, who: Id, done: boolean, now: number): SeenTask {
  const { got, mine, missing } = t.each!, me = who === v.me, had = got ? !!got[who] : me && t.done
  const n = Math.max(0, Math.min(t.each!.of, t.each!.n + Number(done) - Number(had))), over = mine ? (me ? done : t.done) : n === t.each!.of
  return { ...t, done: over, doneBy: over && mine ? v.me : null, doneAt: over ? (t.doneAt ?? now) : null, each: { ...t.each!, n, ...(got && { got: put(got, who, done ? (got[who] ?? now) : undefined) }), ...(missing && { missing: v.members.map((m) => m.id).filter((id) => (id === who ? !done : missing.includes(id))) }) } }
}
const onExam = (v: View, id: Id, change: (e: SeenExam) => SeenExam | null): View => ({ ...v, exams: (v.exams ?? []).flatMap((e) => (e.id === id ? (change(e) ?? []) : e)) })
/** What is practical everyone sees at once, without its being given out. */
function opened(v: View, e: SeenExam, ids: Id[], now: number): SeenExam {
  if (!e.skill) return e
  const told = Object.fromEntries(ids.map((id) => [id, { ...e.marks![id], at: now, by: v.me }]))
  return { ...e, given: { ...e.given, ...told }, ...(told[v.me] && { mine: told[v.me] }) }
}

/** Null when it is not known here how it will come out: then the screen waits for the server. */
export function guess(v: View, type: string, a: Record<string, any>): Guess | null {
  const now = Date.now()
  switch (type) {
    case 'post.answer': return (v) => onPost(v, a.id, (p) => answered(v, p, a.member ?? v.me, a.choice))
    case 'post.turn': return (v) => onPost(v, a.id, (p) => ({ ...p, turn: a.to }))
    case 'post.delete': return (v) => onPost(v, a.id, () => null)

    case 'task.tick': return (v) => ({ ...v, tasks: v.tasks.map((t) => (t.id !== a.id ? t : t.each ? marked(v, t, a.member ?? v.me, a.done, now) : { ...t, done: a.done, doneBy: a.done ? v.me : null, doneAt: a.done ? now : null, ...(t.teams && { teams: t.teams.map((x) => (x.team === String(NUMBER) ? { ...x, n: Number(a.done) } : x)) }) })) })
    case 'task.who': return (v) => ({ ...v, tasks: v.tasks.map((t) => (t.id === a.id ? { ...t, who: a.who } : t)) })
    case 'task.delete': return (v) => ({ ...v, tasks: v.tasks.filter((t) => t.id !== a.id) })
    case 'area.delete': return (v) => ({ ...v, areas: v.areas.filter((x) => x.id !== a.id), tasks: v.tasks.map((t) => (t.area === a.id ? { ...t, area: null } : t)) })

    case 'exam.delete': return (v) => onExam(v, a.id, () => null)
    case 'exam.mark': {
      const said = typeof a.value !== 'number' && a.value !== null, n = said ? undefined : Math.round(Number(a.value) * 10) / 10
      if (!said && a.value !== null && !(n! >= 0 && n! <= 100)) return null
      return (v) => onExam(v, a.id, (e) => {
        // (Without grades it is a yes or a no.)
        const value: Score | undefined = a.value === null ? undefined : a.value === 'no' ? (e.pass === null ? 0 : null) : (a.value === true && e.pass === null) || (a.value === 'sat' && e.skill) ? 1 : said ? (a.value as true | 'sat') : n
        const mark = put<Score>({ ...e.marks?.[a.member] } as Record<string, Score>, a.sitting, value) as Mark, none = !Object.keys(mark).length
        const next = { ...e, marks: put(e.marks ?? {}, a.member, none ? undefined : mark), ...(!Object.keys(resultsOf(mark)).length && { given: put(e.given ?? {}, a.member, undefined) }) }
        if (none && a.member === v.me) delete next.mine
        return none ? next : opened(v, next, [a.member], now)
      })
    }
    case 'exam.rest': return (v) => onExam(v, a.id, (e) => { const next = restOf(e, e.marks ?? {}, a.ids, a.value === 'sat'); return opened(v, { ...e, marks: { ...e.marks, ...next } }, Object.keys(next), now) })
    case 'exam.give': return (v) => onExam(v, a.id, (e) => {
      const to = untold(e), told = Object.fromEntries(to.map((id) => [id, { ...resultsOf(e.marks![id]), at: now, by: v.me }]))
      return { ...e, given: { ...e.given, ...told }, ...(told[v.me] && { mine: told[v.me] }) }
    })

    // (It has its name already, so the line that shows at once is the same one that comes back.)
    case 'memo.add': return a.id ? (v) => ({ ...v, memos: [...(v.memos ?? []).filter((m) => m.id !== a.id), { id: a.id, by: v.me, text: a.text, at: now }] }) : null
    case 'memo.tick': return (v) => ({ ...v, memos: (v.memos ?? []).map((m) => (m.id === a.id ? { ...m, done: a.done ? (m.done ?? now) : undefined } : m)) })
    case 'memo.delete': return (v) => ({ ...v, memos: (v.memos ?? []).filter((m) => m.id !== a.id) })

    case 'medic.join':
    case 'medic.leave': return (v) => {
      const mine = type === 'medic.join', day = v.medic[a.date] ?? { count: 0, mine: false }
      const others = (day.who ?? []).filter((id) => id !== v.me)
      return { ...v, medic: { ...v.medic, [a.date]: { count: day.count - Number(day.mine) + Number(mine), mine, ...(isMamash(v, v.me) && { who: mine ? [...others, v.me] : others }) } } }
    }

    case 'crew.delete': return (v) => ({ ...v, crews: v.crews?.filter((x) => x.id !== a.id) })
    case 'medic.set': return (v) => {
      const day = v.medic[a.date] ?? { count: 0, mine: false }
      const who = [...new Set([...(day.who ?? []).filter((id) => !a.remove.includes(id)), ...a.add as Id[]])]
      return { ...v, medic: { ...v.medic, [a.date]: { count: who.length, mine: who.includes(v.me), who } } }
    }

    case 'event.delete': return (v) => ({ ...v, events: v.events.filter((e) => e.id !== a.id) })
    case 'event.clear': return (v) => ({ ...v, events: v.events.filter((e) => a.date && e.date !== a.date), notes: Object.fromEntries(Object.entries(v.notes ?? {}).filter(([day]) => a.date && day !== a.date)) })
    case 'event.shift': {
      // The new hours themselves, not the way to them: the server's view may already have moved.
      const from = v.events.find((e) => e.id === a.id)
      const moved = from ? dayEvents(v.events, from.date).filter((e) => e.start >= from.start).map((e) => ({ id: e.id, at: minutesOf(e.start) + a.minutes, end: timeOf(minutesOf(e.end) + a.minutes) })) : []
      if (!moved.length || moved.some((e) => e.at < 0 || e.at >= 1440)) return null
      const to = new Map(moved.map(({ id, at, end }) => [id, { start: timeOf(at), end }]))
      return (v) => ({ ...v, events: v.events.map((e) => ({ ...e, ...to.get(e.id) })) })
    }

    case 'prefs.set': return (v) => ({ ...v, members: v.members.map((m) => (m.id === v.me && m.prefs ? { ...m, prefs: { ...m.prefs, ...a } } : m)) })
    case 'dispatch.delete': return (v) => ({ ...v, dispatches: v.dispatches.filter((d) => d.id !== a.id) })
    case 'naat.delete': return (v) => {
      // (One of the course's that has something out there is not deleted. That the server says.)
      if (isWide(a.key) && (v.spaces[a.key].posts.length || v.tasks.some((t) => t.naat === a.key))) return v
      const rest = <T,>({ [a.key]: _, ...others }: Record<string, T>) => others, stay = (t: { key: string }) => t.key !== a.key
      return { ...v, own: v.own.filter(stay), wide: v.wide.filter(stay), naats: rest(v.naats), spaces: rest(v.spaces), tasks: v.tasks.map((t) => (t.naat === a.key ? { ...t, naat: null } : t)) }
    }
    case 'naat.assign': return (v) => {
      // One of the team's for each person, and one of the course's, which may go to someone in another team.
      const wide = isWide(a.key), team = a.team ?? String(NUMBER), here = team === String(NUMBER), name = here ? v.members.find((m) => m.id === a.id)?.name : a.name
      const next = (key: NaatKey) => (key === a.key ? (here ? a.id : null) : here && a.id && v.naats[key] === a.id ? null : v.naats[key]!)
      const naats = { ...v.naats, ...Object.fromEntries((wide ? v.wide : teamTitles(v)).map(({ key }) => [key, next(key)])) }
      if (!wide) return { ...v, naats }
      const same = (h: Holder | null) => !!h && h.team === team && h.id === a.id
      return { ...v, naats, wide: v.wide.map((t) => (t.key === a.key ? { ...t, holder: a.id ? { team, id: a.id, name: name ?? '' } : null } : same(t.holder) ? { ...t, holder: null } : t)) }
    }

    case 'board.on': return (v) => (v.board ? { ...v, board: { ...v.board, grades: a.grades, edit: a.edit } } : v)
    case 'board.off': return ({ board: _, ...v }) => v

    case 'tracker.delete': return (v) => onTracker(v, a.key, a.id, () => null)
    case 'metric.delete': return (v) => onTracker(v, a.key, a.id, (t) => (t.metrics.length > 1 ? { ...t, metrics: t.metrics.filter((m) => m.id !== a.metric) } : t))
    case 'metric.time': return (v) => onTracker(v, a.key, a.id, (t) => ({ ...t, metrics: t.metrics.map((m) => (m.id === a.metric ? { ...m, time: a.time } : m)) }))
    case 'tracker.set': {
      const table = v.spaces[a.key as NaatKey].trackers.find((t) => t.id === a.id), metric = table?.metrics.find((m) => m.id === a.metric)
      const n = a.value === null || a.value === '' ? null : Math.round(Number(a.value) * 100) / 100
      if (!table || !metric || (n !== null && (!(n >= 0 && n <= 99999) || (isTime(table, metric) && Math.round(n * 100) % 100 > 59)))) return null
      return (v) => onTracker(v, a.key, a.id, (t) => {
        const row = { ...t.values[a.metric]?.[a.member] }
        if (n === null || (t.kind === 'check' && !n)) delete row[a.week]; else row[a.week] = t.kind === 'check' ? 1 : n
        return { ...t, values: { ...t.values, [a.metric]: { ...t.values[a.metric], [a.member]: row } } }
      })
    }
  }
  return null
}
