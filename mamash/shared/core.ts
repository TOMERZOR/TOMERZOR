// The rules of ממ״ש קל: what the team's state looks like, who may change what, what each person
// may see and who gets told. No I/O here: the server (server/worker.ts) runs it for real, and the
// app runs the same code in the browser for its demo.

export type Id = string
/** One of `NAATS`, one the team added (`x-…`), or one of the whole course (`c-…`). */
export type NaatKey = string
export type Title = { key: NaatKey; name: string }
/** Someone and the team they are in: the course knows no more than that about them. */
export type Holder = { team: string; id: Id; name: string }
/** A נע״ת מסלולי: one person, from one of the teams, who answers for a subject in all of them. */
/** `since`: the course's number when they were given it. */
export type WideTitle = Title & { holder: Holder | null; since?: number }
export type Prefs = { schedule: boolean; tasks: boolean; posts: boolean }

/**
 * `at`: when they joined. The first members have none, and count as there from the start. Without a phone it is only a
 * name: someone of the team who is not in the app. What others write of people is written of them too, and nothing waits
 * for their own answer. `since`: when someone who was a name came into the app.
 */
export type Member = { id: Id; name: string; phone: string; admin?: boolean; at?: number; since?: number; prefs: Prefs }
export type Area = { id: Id; name: string }
export type Event = { id: Id; date: string; start: string; end: string; title: string; place: string; note: string }
export type Task = {
  id: Id; title: string; note: string; area: Id | null; naat: NaatKey | null; who: Id[]
  due: string | null; done: boolean; doneBy: Id | null; doneAt: number | null; by: Id; at: number
  /** It came to every team, from a נע״ת מסלולי. Each team does it and marks it for itself. */
  from?: Holder
  /** Each one does it and marks it for themselves: who has, and when. (Then `done` is not used here: see `SeenTask`.) */
  each?: Record<Id, number>; reminded?: number
}
/** An exam is held up to three times: מועד א׳, מועד ב׳ and מועד ג׳. */
export type Sitting = 'a' | 'b' | 'c'
/** What was written of one time. Null: they did not pass, and the grade is not known. True: they passed, and it is not known. 'sat': they have been to it, and how it went is not known yet. Where there are no grades 1 is passed and 0 is not. */
export type Score = number | true | null | 'sat'
/** What was written for one person in an exam, by its times. */
export type Mark = { [when in Sitting]?: Score }
/** `pass`: the grade from which it is passed. Without it nobody gets a grade, only עבר or לא. `date`, `second` and `third`: when each time is. `skill`: it is a practical certification, which is done or not yet. `who`: whose it is, when it is not for the whole team. What was written of someone who was taken off it stays, unseen, and is there again with them. */
export type Exam = {
  skill?: true
  who?: Id[]
  id: Id; title: string; naat: NaatKey | null; date: string | null; second: string | null; third: string | null; pass: number | null; by: Id; at: number
  /** What is written, and what of it each of them was told, and when. Until it is given out it is only for whoever runs the exam. */
  marks: Record<Id, Mark>; given: Record<Id, Told>
}
/** `by`: whoever gave it out. */
export type Told = Mark & { at: number; by: Id }
/**
 * What a ממ״ש keeps in mind for themselves: to tell someone, to check something. Nobody else ever sees it. `remind`: when
 * the phone reminds them, and `rang` once it has. `done`: when it was ticked.
 */
export type Memo = { id: Id; by: Id; text: string; at: number; remind?: number; rang?: true; done?: number }
/** `time`: minutes and seconds. When nobody chose, a run is a time (see `isTime`). */
export type Metric = { id: Id; name: string; time?: boolean }
/** values[metric][member][week] */
export type Values = Record<Id, Record<Id, Record<string, number>>>
export type Tracker = { id: Id; title: string; kind: 'number' | 'check'; metrics: Metric[]; values: Values }
/** What an update asks of everyone: to say they read it, to choose an answer, or to be counted (מצבה). A `report` is asked only of a team's נע״ת, in their own words. */
export type Ask = 'read' | 'choose' | 'count' | 'report'
/** An update from the ממ״ש or from a נע״ת. `got`: who answered, and which of the answers. Without `ask` it only tells. */
export type Post = {
  id: Id; text: string; by: Id; at: number; edited?: number
  ask?: Ask; options?: string[]; got?: Record<Id, number>; reminded?: number
  /** With 'read': to say that it was done, not only read. */
  did?: true
  /** Until when to answer. Whoever has not yet is reminded a little before, and at the hour its writer hears how it went. `step`: which of the two has been. */
  until?: number; step?: 1 | 2
  /** Turns: with 'choose', every option is an hour that one person takes. `day` is when, and `turn` the first that is not over yet, once they have begun. */
  one?: true; day?: string; turn?: number
  /** A poll where one person may choose several answers. `got` says the first of them, as for any update, and `all` every one. */
  many?: true; all?: Record<Id, number[]>
  /** It came to every team, from a נע״ת מסלולי. Each team keeps its own people's answers. `nudged`: when its writer last asked for a reminder. */
  from?: Holder; nudged?: number
  /** With 'report': the course's title that asks. Whoever has the team's title of the same name answers, with a `Dispatch`. */
  over?: NaatKey
}
/** What a team's נע״ת tells the נע״ת מסלולי of the same subject. `to`: the request it answers. Only the two of them have it, and the ממ״ש of the team it came from. */
export type Dispatch = { id: Id; key: NaatKey; team: string; by: { id: Id; name: string }; at: number; text: string; to?: Id }
export type Space = { trackers: Tracker[]; posts: Post[] }
export type MedicDay = { who: Id[] }
/** People who are chosen together again and again, under one name. Choosing it chooses whoever is in it then: what was made for them earlier does not change with it. */
export type Crew = { id: Id; name: string; who: Id[]; by: Id }
/**
 * What a team tells the course: numbers, and the names of those here who hold a title of its. Who read and who did not stays in the team.
 * `under`: by the course's titles, the name of the team's own נע״ת of that subject.
 */
export type Report = { holds: Record<NaatKey, string>; posts: Record<Id, [n: number, of: number]>; done: Id[]; under?: Record<NaatKey, string> }
/** How far a team is with an update or a task of the whole course. */
export type Standing = { team: string; n: number; of: number }

/** A week of the course. `home`: whether its weekend is at home or on the base. `sure`: the team was certified in it, and `got` says what was done. */
export type RoadWeek = { name?: string; home?: boolean; sure?: true; got?: string }
/** The way to the rank at the end of the course. `told`: how many of its stripes everyone has heard of. `at`: since when its dates stand; what was full by then is not news. */
export type Road = { weeks: RoadWeek[]; at: number; told: number }

export type State = {
  v: 1
  /** `emblem`: the picture the team put up, by the name it is kept under. Without one the app draws its emblem. `end`: the last day, where it is not the usual one (`lastDay`). */
  team: { name: string; courseStart: string; weeks: number; end?: string; emblem?: string }
  members: Member[]
  mamash: { id: Id; since: number }
  history: { id: Id; from: number; to: number }[]
  naats: Record<NaatKey, Id | null>
  areas: Area[]
  events: Event[]
  /** What is said about a day as a whole (דגשים), by date. */
  notes: Record<string, string>
  tasks: Task[]
  exams: Exam[]
  memos: Memo[]
  crews: Crew[]
  medic: Record<string, MedicDay>
  /** The ממ״ש's updates. Those of a נע״ת are in its space. */
  posts: Post[]
  spaces: Record<NaatKey, Space>
  /** The titles this team added to `NAATS`. */
  own: Title[]
  /** The course's titles, the same in every team (shared/course.ts). In `naats` only a holder who is in this team. */
  wide: WideTitle[]
  /** How much this team knows of the course, by its number there (`here`), how far each team is, and what was reported from here or to someone here. */
  course: { rev: number; here: string; reports: Record<string, Report>; dispatches: Dispatch[] }
  /** Only once the ממ״ש has set it: a date nobody has checked is not counted down to. */
  road?: Road
}

/**
 * An update as one person sees it. `waits`: it waits for their answer. `counts`: how many chose each answer, and
 * `voted` how many people that is. `picks`: this person's own answers, when there may be several.
 * Who answered what (`got`, `all`) and who has not yet (`missing`) reach only its writer and whoever runs it. Who took
 * which turn everyone sees.
 */
export type Update = Omit<Post, 'reminded' | 'step' | 'nudged'> & { teams?: Standing[]; waits?: boolean; mine?: number; picks?: number[]; counts?: number[]; voted?: number; missing?: Id[] }
/**
 * A task as one person sees it. `teams`: only for whoever sent it to the whole course. One that each marks for themselves
 * is `done` once this person has done it, or for whoever it does not ask, once everyone has. `each` says how many have,
 * `got` who and `missing` who has not: only to whoever runs it.
 */
export type SeenTask = Omit<Task, 'each' | 'reminded'> & { teams?: Standing[]; each?: { n: number; of: number; mine: boolean; got?: Record<Id, number>; missing?: Id[] } }
/** An exam as one person sees it: `mine` is what they were told. What everyone got reaches only whoever runs it. */
export type SeenExam = Omit<Exam, 'marks' | 'given'> & { mine?: Told; marks?: Record<Id, Mark>; given?: Record<Id, Told> }
/** What one person sees. Names in the medic list reach only the ממ״ש. */
export type View = Omit<State, 'medic' | 'members' | 'posts' | 'spaces' | 'tasks' | 'exams' | 'memos' | 'crews' | 'course'> & {
  tasks: SeenTask[]
  /** (A view kept on a phone by an older version has none.) */
  exams?: SeenExam[]
  /** Only what this person wrote. */
  memos?: Omit<Memo, 'rang'>[]
  /** Only for whoever chooses people: a group's name may say something of them. */
  crews?: Crew[]
  /** The link that shows how the exams stand to someone who is not in the team, while there is one. Only for the ממ״ש and the administrator. */
  board?: { key: string; grades: boolean; edit?: boolean }
  me: Id
  today: string
  members: (Omit<Member, 'prefs' | 'at' | 'since'> & { prefs?: Prefs })[]
  /** A name that is not in the app, and someone who came in later and may be the same person. Only whoever can make them one is told. */
  twins?: [Id, Id][]
  medic: Record<string, { count: number; mine: boolean; who?: Id[] }>
  posts: Update[]
  spaces: Record<NaatKey, { trackers: Tracker[]; posts: Update[] }>
  /** Who gets no notifications on any phone. The server knows, and tells only the ממ״ש. */
  quiet?: Id[]
  /** Whether this person says who the נע״תים מסלוליים are. */
  leads: boolean
  /** The newest first: for a נע״ת מסלולי what every team reported to them, and for whoever runs a title here what was reported from it. */
  dispatches: Dispatch[]
  /** Only for a נע״ת מסלולי: the teams, and who in each has the same subject. */
  under?: { team: string; name?: string }[]
}

export type Push = { to: Id[]; kind: keyof Prefs | 'always'; title: string; body: string; go: string; tag: string }
export type Ctx = { now: number; id: () => Id }
/** Something for the course, not for this team: it was checked here, and is done there. */
export type Wish =
  | { type: 'title.add'; key: NaatKey; name: string; to: Holder | null }
  | { type: 'title.give'; key: NaatKey; to: Holder | null }
  | { type: 'title.name'; key: NaatKey; name: string }
  | { type: 'title.remove'; key: NaatKey }
  | { type: 'post.add'; key: NaatKey; id: Id; text: string; did: boolean; report: boolean; until?: number }
  | { type: 'post.edit'; id: Id; text: string; until?: number | null }
  | { type: 'task.add'; key: NaatKey; id: Id; title: string; note: string; due: string | null }
  | { type: 'task.update'; id: Id; title: string; note: string; due: string | null }
  | { type: 'dispatch.add'; key: NaatKey; id: Id; text: string; to?: Id }
  | { type: 'post.remind' | 'post.delete' | 'task.delete' | 'dispatch.delete'; id: Id }
export type Errand = Wish & { by: { id: Id; name: string } }
/** `tell`: whose screens the change is on, when it is not everyone's. With an `errand` nothing has changed yet. */
export type Result = { state: State; push: Push[]; schedule: string[]; revoke: Id[]; id?: Id; tell?: Id[]; errand?: Errand }

/** The titles every team has. */
export const NAATS: Title[] = [
  { key: 'pt', name: 'א״ג' },
  { key: 'nav', name: 'ניווטים' },
  { key: 'range', name: 'רובאות' },
  { key: 'infosec', name: 'אבטחת מידע' },
  { key: 'education', name: 'חינוך ופיקוד' },
  { key: 'safety', name: 'בטיחות' },
  { key: 'logistics', name: 'לוגיסטיקה' },
]
export const isWide = (key: NaatKey | null | undefined): key is NaatKey => !!key && key.startsWith('c-')
export const KNOWLEDGE = 'c-knowledge'
/** The same name, however its quotes and spaces are written. */
const letters = (words: string) => words.replace(/[^א-תA-Za-z0-9]/g, '')
export const same = (a: string, b: string) => a === b || (letters(a) !== '' && letters(a) === letters(b))
/** The titles the course always has: one over each of `NAATS`, and `KNOWLEDGE`. One that was added by the same name before is that one. */
export const allWide = (had: WideTitle[] = [{ key: KNOWLEDGE, name: 'ניהול ידע', holder: null }]): WideTitle[] =>
  [...NAATS.filter((n) => !had.some((t) => same(t.name, n.name))).map((n): WideTitle => ({ key: `c-${n.key}`, name: n.name, holder: null })), ...had]
export const WIDE = allWide()
/** One that is always there, and nobody renames or takes away. */
export const isFixed = (t: Title) => t.key === KNOWLEDGE || NAATS.some((n) => same(n.name, t.name))
/** The team whose administrator looks after the app for everyone: only they say who the נע״תים מסלוליים are. */
export const HOME = '5'
/** (A view kept on a phone by an older version knows only of `NAATS`.) */
type Titled = { own?: Title[]; wide?: WideTitle[] }
/** A team's titles: those every team has, and its own. */
export const teamTitles = (s: Titled): Title[] => [...NAATS, ...(s.own ?? [])]
export const titlesOf = (s: Titled): Title[] => [...teamTitles(s), ...(s.wide ?? [])]
export function naatName(s: Titled, key: NaatKey) {
  const name = titlesOf(s).find((n) => n.key === key)?.name
  return name === undefined ? 'נע״ת' : isWide(key) ? `נע״ת ${name} מסלולי` : `נע״ת ${name}`
}
/** A team's title and the course's go together by their name: the one over a team's, and the team's under one of the course's. */
export const overOf = (s: Titled, key: NaatKey) => { const t = teamTitles(s).find((n) => n.key === key); return t && s.wide?.find((n) => same(n.name, t.name)) }
export const underOf = (s: Titled, key: NaatKey) => { const t = s.wide?.find((n) => n.key === key); return t && teamTitles(s).find((n) => same(n.name, t.name)) }
export const MEDICAL = 'medical'
export const TZ = 'Asia/Jerusalem'

export class AppError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}
/** As much of a text as a notification shows. */
export const brief = (words: string) => (words.length > 140 ? `${words.slice(0, 139)}…` : words)
const no = (message: string, status = 400): never => { throw new AppError(message, status) }
const denied = () => no('אין לך הרשאה לפעולה הזאת', 403)

// ---------- Dates ----------

const pad = (n: number) => String(n).padStart(2, '0')

/** Date and minutes since midnight on the wall clock in Israel. */
export function clock(ms: number) {
  const p: Record<string, string> = {}
  for (const part of new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(ms))) p[part.type] = part.value
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) }
}
export function addDays(date: string, n: number) {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000)
export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
export const timeOf = (minutes: number) => { const m = ((minutes % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}` }
/** The next moment at which the clock shows this hour. */
export const nextAt = (time: string, now: number) => now - (now % 60_000) + ((minutesOf(time) - clock(now).minutes + 1440) % 1440 || 1440) * 60_000
/** The moment at which the clock shows this hour on this day. */
export function momentOf(date: string, time: string) {
  const wanted = Date.parse(`${date}T${time}:00Z`)
  let ms = wanted
  // (Twice: the first guess may fall on the other side of a change of the clock.)
  for (let i = 0; i < 2; i++) { const c = clock(ms); ms += wanted - Date.parse(`${c.date}T${timeOf(c.minutes)}:00Z`) }
  return ms
}
/** The Sunday of its week. */
export const sunday = (date: string) => addDays(date, -new Date(`${date}T12:00:00Z`).getUTCDay())
/** The course week a date falls in, from 1; kept inside the course. A week goes from Sunday to Saturday, also when the course began in the middle of one. */
export function weekOf(team: Pick<State['team'], 'courseStart' | 'weeks'>, date: string) {
  return Math.min(team.weeks, Math.max(1, Math.floor(daysBetween(sunday(team.courseStart), date) / 7) + 1))
}

// ---------- The way to the rank ----------

type Dates = Pick<State['team'], 'courseStart' | 'weeks' | 'end'>
/** The stripes of a סמל. Each is a third of the course. */
export const STRIPES = 3
/** When everyone hears that another stripe is full: at noon, when phones are out. */
const STRIPE_AT = '12:30'
/** The first day of a week, from 1, and the last. */
export const weekDay = (t: Dates, n: number) => { const day = addDays(sunday(t.courseStart), (n - 1) * 7); return day < t.courseStart ? t.courseStart : day }
export const weekEnd = (t: Dates, n: number) => addDays(sunday(t.courseStart), n * 7 - 1)
/** Unless it was said otherwise, the Thursday of the last week. */
export const lastDay = (t: Dates) => { const last = weekEnd(t, t.weeks), day = addDays(last, -2); return t.end ?? (day < t.courseStart ? last : day) }
/** How far the course is on this day: `part` of 1, and the days that are `left`. `week` is 0 before it and one more than there are after it. */
export function roadOf(t: Dates, day: string) {
  const all = Math.max(1, daysBetween(t.courseStart, lastDay(t))), gone = daysBetween(t.courseStart, day)
  return { all, gone, left: all - gone, part: Math.min(1, Math.max(0, gone / all)), week: gone < 0 ? 0 : gone > all ? t.weeks + 1 : weekOf(t, day) }
}
/** The day on which a stripe is full, from 1. */
export const stripeDay = (t: Dates, n: number) => addDays(t.courseStart, Math.ceil((roadOf(t, t.courseStart).all * n) / STRIPES))

// ---------- Reading the schedule ----------

export const byStart = (a: Event, b: Event) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.id.localeCompare(b.id)
export const dayEvents = (events: Event[], date: string) => events.filter((e) => e.date === date).sort(byStart)
/** The same hour twice is how an activity says that it has no end. */
export const noEnd = (e: Pick<Event, 'start' | 'end'>) => e.start === e.end
/** Minutes from the event's own midnight. An end before the start is on the next day; with no end it is counted as an hour. */
export const endOf = (e: Pick<Event, 'start' | 'end'>) => { const s = minutesOf(e.start), t = minutesOf(e.end); return t > s ? t : t < s ? t + 1440 : s + 60 }
/** When it is over, among the day's activities in their order: what has no end is over once the next one begins. */
export const overAt = (e: Event, day: Event[]) => Math.min(endOf(e), ...(noEnd(e) ? day.filter((n) => n.start > e.start).map((n) => minutesOf(n.start)) : []))

export function nowAndNext(events: Event[], date: string, minutes: number) {
  const before = dayEvents(events, addDays(date, -1)), today = dayEvents(events, date)
  const late = before.filter((e) => overAt(e, before) - 1440 > minutes)
  const running = today.filter((e) => minutesOf(e.start) <= minutes && overAt(e, today) > minutes)
  const now = running[running.length - 1] ?? late[late.length - 1] ?? null
  const next = today.find((e) => minutesOf(e.start) > minutes) ?? null
  const left = now ? endOf(now) - (now.date === date ? 0 : 1440) - minutes : 0
  return { now, next, left, until: next ? minutesOf(next.start) - minutes : 0 }
}

// ---------- Who may do what ----------

/** Whether they are in the app, or only a name in the team's lists. */
export const inApp = (m: Pick<Member, 'phone'>) => m.phone !== ''
type Reads = Pick<State, 'mamash' | 'naats'> & { members: { id: Id; admin?: boolean }[] }
export const isMamash = (s: Reads, id: Id) => s.mamash.id === id
/** The ממ״ש, and the permanent administrator who can fix things. */
export const isManager = (s: Reads, id: Id) => isMamash(s, id) || !!s.members.find((m) => m.id === id)?.admin
export const managers = (s: Reads) => s.members.map((m) => m.id).filter((id) => isManager(s, id))
/** Makes tasks and exams for people: the ממ״ש, or whoever has one of the team's titles. */
export const choosesPeople = (s: Reads & Titled, id: Id) => isManager(s, id) || teamTitles(s).some((n) => s.naats[n.key] === id)
export const runsCrew = (s: Reads & Titled, id: Id, c: Pick<Crew, 'by'>) => isManager(s, id) || (c.by === id && choosesPeople(s, id))
/** What is said to the whole course only its holder says. */
export const runsNaat = (s: Reads, id: Id, key: NaatKey) => s.naats[key] === id || (!isWide(key) && isManager(s, id))
/** Its writer, and whoever runs the place it was written from: a נע״ת, or with no key the ממ״ש's own. */
export const runsPost = (s: Reads, id: Id, p: { by: Id }, key: NaatKey | null) => (p.by === id && !isWide(key)) || (key ? runsNaat(s, id, key) : isManager(s, id))
/** Sees who has answered and who has not. An update of the whole course every team's own ממ״ש follows too, among their people. */
export const followsPost = (s: Reads, id: Id, p: Pick<Post, 'by' | 'from' | 'ask'>, key: NaatKey | null) => runsPost(s, id, p, key) || (!!p.from && p.ask !== 'report' && isManager(s, id))
/** Says who the נע״תים מסלוליים are, and adds others. */
export const isLead = (s: State, id: Id) => s.course.here === HOME && !!s.members.find((m) => m.id === id)?.admin
/** Reports to a נע״ת מסלולי for this team. Where nobody has the subject, it is the ממ״ש's. */
const reports = (s: Reads & Titled, id: Id, key: NaatKey) => { const under = underOf(s, key); return under ? runsNaat(s, id, under.key) : isManager(s, id) }
export const canEditTask = (s: Reads, id: Id, t: { naat: NaatKey | null }) => (t.naat ? runsNaat(s, id, t.naat) : isManager(s, id))
export const canTick = (s: Reads, id: Id, t: Pick<Task, 'naat' | 'who'>) => canEditTask(s, id, t) || isManager(s, id) || t.who.length === 0 || t.who.includes(id)
/** Whether a task is this person's to do. */
export const isMine = (t: Pick<Task, 'who'>, id: Id) => !t.who.length || t.who.includes(id)
/** Whom a task waits for. (Someone who joined after it went to the whole team can do it too, and only then is counted.) */
export const doers = (s: Pick<State, 'members'>, t: Pick<Task, 'who' | 'at' | 'each'>) => (t.who.length ? t.who : s.members.filter((m) => (m.at ?? 0) <= t.at || t.each?.[m.id]).map((m) => m.id))
const left = (s: State, t: Task) => doers(s, t).filter((id) => !t.each![id])

// ---------- Exams ----------

export const runsExam = (s: Reads, id: Id, e: { naat: NaatKey | null }) => (e.naat ? runsNaat(s, id, e.naat) : isManager(s, id))
/** Whether they have to do it. */
export const takes = (e: Pick<Exam, 'who'>, id: Id) => !e.who || e.who.includes(id)
export const SITTINGS: Sitting[] = ['a', 'b', 'c']
/** The last time they were examined: it is the one that counts. */
export const lastOf = (m: Mark | undefined) => SITTINGS.findLast((x) => m?.[x] !== undefined)
export const gradeOf = (m: Mark | undefined) => { const at = lastOf(m); return at && m![at] }
/** Whether they passed, which מועד they need next, or that there is none left. 'sat': they have been to it, and the result is not in yet. Null: nothing is written yet. */
export type Outcome = 'pass' | 'b' | 'c' | 'fail' | 'sat'
export function outcomeOf(e: Pick<Exam, 'pass'>, m: Mark | undefined): Outcome | null {
  const at = lastOf(m)
  return !at ? null : m![at] === 'sat' ? 'sat' : m![at] === true || Number(m![at]) >= (e.pass ?? 1) ? 'pass' : at === 'a' ? 'b' : at === 'b' ? 'c' : 'fail'
}
/** The same in words: the times, and how it came out. */
export const SITTING: Record<Sitting, string> = { a: 'מועד א׳', b: 'מועד ב׳', c: 'מועד ג׳' }
export const OUTCOME: Record<Outcome, string> = { pass: 'עבר', b: SITTING.b, c: SITTING.c, fail: 'לא עבר', sat: 'ממתין לציון' }
/** The same for one person, whatever is written for them. */
export const howIs = (e: Pick<Exam, 'skill' | 'pass'>, how: Outcome | null) => (how === null ? (e.skill ? 'טרם ביצע' : 'טרם נבחן') : how === 'pass' && e.skill ? 'ביצע' : how === 'sat' && e.pass === null ? 'ממתין לתוצאה' : OUTCOME[how])
/** Whether this is still ahead of them: what is written, or that nothing is although its day has come. (Whoever waits for a result has done their part.) */
export const isLeft = (e: Pick<Exam, 'date'>, how: Outcome | null, today: string) => (how === null ? !e.date || e.date <= today : how !== 'pass' && how !== 'sat')
/** Two of a kind with the same name are the same one: "מבחן 12" is also "12". */
const nameKey = (title: string) => title.replace(/^\s*ה?מבחן\s+/, '').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase() || title
export const sameExam = <E extends Pick<Exam, 'id' | 'title' | 'skill'>>(all: E[], e: Pick<Exam, 'title' | 'skill'>, id?: Id) => all.find((x) => x.id !== id && !x.skill === !e.skill && nameKey(x.title) === nameKey(e.title))
/** What is written for someone once it is said which מועד they need, or with null that it is not known. A grade is never lost by it. */
export function needing(e: Pick<Exam, 'pass'>, had: Mark | undefined, need: 'b' | 'c' | null): Mark {
  const before = SITTINGS.slice(0, need === 'c' ? 2 : need === 'b' ? 1 : 0)
  return Object.fromEntries(SITTINGS.flatMap((x) => {
    const grade = e.pass === null ? undefined : had?.[x]
    return typeof grade === 'number' ? [[x, grade]] : before.includes(x) ? [[x, e.pass === null ? 0 : null]] : []
  }))
}
/** What of it is a result, which can be told: not that they have only been to it. */
export const resultsOf = (m: Mark | undefined): Mark => Object.fromEntries(SITTINGS.flatMap((x) => (m?.[x] === undefined || m[x] === 'sat' ? [] : [[x, m[x]]])))
/** What someone was told, and that they have been to the next one since: otherwise it would still say that they need it. */
const withSat = (told: Told, m: Mark | undefined): Told => { const at = lastOf(m); return at && m![at] === 'sat' ? { ...told, [at]: 'sat' } : told }
/** An exam as it was given out: only what each was told. Whoever has a newer result that they were not told has been to it, and waits. */
export const toldOf = <E extends Shown>(e: E): E => ({ ...e, marks: Object.fromEntries(Object.entries({ ...e.marks, ...e.given }).flatMap(([id]) => {
  const { at: _, by: __, ...m }: Partial<Told> = e.given?.[id] ?? {}, last = lastOf(e.marks?.[id])
  if (last && (m[last] === undefined || e.marks![id]![last] === 'sat')) m[last] = 'sat'
  return Object.keys(m).length ? [[id, m as Mark]] : []
})) })
/** Who has something written that they were not told yet. */
export const untold = (e: Pick<SeenExam, 'marks' | 'given' | 'who'>) => Object.entries(e.marks ?? {}).filter(([id, m]) => { const g = e.given?.[id], now = resultsOf(m); return takes(e, id) && SITTINGS.some((x) => g?.[x] !== now[x]) }).map(([id]) => id)
/** Many at once. `sat`: that they have been to it, for whoever has nothing written. Otherwise that they have passed, and then also whoever waits for the result. */
export function restOf(e: Pick<Exam, 'pass' | 'skill'>, marks: Record<Id, Mark>, ids: Id[], sat: boolean): Record<Id, Mark> {
  const those = ids.filter((id) => !marks[id] || (!sat && outcomeOf(e, marks[id]) === 'sat'))
  return Object.fromEntries(those.map((id) => [id, { ...marks[id], [lastOf(marks[id]) ?? 'a']: sat && !e.skill ? 'sat' : e.pass === null ? 1 : true }]))
}

/** An exam as whoever holds the link to watch sees it. */
export type Shown = Pick<Exam, 'id' | 'title' | 'date' | 'second' | 'third' | 'pass' | 'skill' | 'who' | 'at'> & { marks?: Record<Id, Mark>; given?: Record<Id, Told> }
/**
 * What that link shows: names, and how each stands in what is theirs. Nothing else of the team is in it, and no phones.
 * `edit`: whoever holds it also writes there. Then it says too who is in the app (`app`), and what each was told already (`given`).
 */
export type Board = { team: { name: string; emblem?: string }; grades: boolean; edit?: true; members: { id: Id; name: string; app?: true }[]; exams: Shown[] }
/** `grades`: with everyone's grade. Without them a grade leaves here only as passed or not. (What was written of someone who was taken off an exam stays unseen.) */
export function boardOf(s: { team: { name: string; emblem?: string }; members: { id: Id; name: string; phone: string }[]; exams?: Shown[] }, { grades = false, edit = false }: { grades?: boolean; edit?: boolean }): Board {
  const theirs = <T, R>(e: Shown, all: Record<Id, T> | undefined, one: (x: T) => R) => Object.fromEntries(Object.entries(all ?? {}).flatMap(([id, x]) => (takes(e, id) && s.members.some((p) => p.id === id) ? [[id, one(x)]] : [])))
  // (Nobody writes grades without seeing them.)
  const bare = (e: Shown, m: Mark): Mark => (grades || edit || e.pass === null ? { ...m } : Object.fromEntries(SITTINGS.flatMap((x) => (m[x] === undefined ? [] : [[x, typeof m[x] === 'number' ? (m[x] >= e.pass! ? true : null) : m[x]]]))))
  return {
    team: { name: s.team.name, ...(s.team.emblem && { emblem: s.team.emblem }) }, grades: grades || edit, ...(edit && { edit }), members: s.members.map((m) => ({ id: m.id, name: m.name, ...(edit && inApp(m) && { app: true as const }) })),
    exams: (s.exams ?? []).map((e) => ({
      id: e.id, title: e.title, date: e.date, second: e.second, third: e.third, pass: e.pass, at: e.at, ...(e.skill && { skill: e.skill }), ...(e.who && { who: e.who }),
      marks: theirs(e, e.marks, (m) => bare(e, m)), ...(edit && { given: theirs(e, e.given, (told) => ({ ...told, by: '' })) }),
    })),
  }
}

// ---------- What a ממ״ש keeps in mind ----------

const KEPT_MS = 14 * 86_400_000
/** What was ticked stays two weeks. */
const isKept = (m: Memo, now: number) => !m.done || now - m.done < KEPT_MS

// ---------- Updates ----------

export const optionsOf = (p: Pick<Post, 'ask' | 'options' | 'did'>) => (p.ask === 'count' ? ['נמצא', 'לא נמצא'] : p.ask === 'choose' ? (p.options ?? []) : p.ask === 'read' ? [p.did ? 'ביצעתי' : 'קראתי'] : [])
/** כן or לא is a question, for two buttons. Whatever else one chooses from is a poll. */
export const isPoll = (p: Pick<Post, 'ask' | 'one' | 'options'>) => p.ask === 'choose' && !p.one && String(p.options) !== 'כן,לא'
/** Everything this person chose. */
export const picksOf = (p: Pick<Post, 'got' | 'all'>, id: Id): number[] => p.all?.[id] ?? (p.got?.[id] === undefined ? [] : [p.got[id]])
/** In place of an hour: someone who needs no turn. */
export const NO_TURN = -1
/** Whose turn it is: the first that was taken and is not over. */
export function turnNow(p: Pick<Post, 'one' | 'got' | 'turn'>): { id: Id; at: number } | null {
  let first: { id: Id; at: number } | null = null
  if (p.one) for (const [id, at] of Object.entries(p.got ?? {})) if (at >= (p.turn ?? 0) && (!first || at < first.at)) first = { id, at }
  return first
}
/** Who led the team at that moment: an update keeps saying it came from the ממ״ש after the title has moved on. */
export const mamashAt = (s: Pick<State, 'mamash' | 'history'>, at: number) => (at >= s.mamash.since ? s.mamash.id : (s.history.find((h) => h.from <= at && at < h.to)?.id ?? null))
const WEEK_MS = 7 * 86_400_000
const cameIn = (m: Member) => m.since ?? m.at ?? 0
/** Everyone but its writer, as the team was when it went out. A report: whoever has the subject now, or without one the ממ״ש. */
export function asked(s: State, p: Post): Id[] {
  if (p.ask === 'report') { const under = underOf(s, p.over!); return [(under && s.naats[under.key]) ?? s.mamash.id].filter((id) => id !== p.by) }
  // (Of the team's own count are also those who are not in the app: whoever counts marks them.)
  const own = p.ask === 'count' && !p.from
  return p.ask ? s.members.filter((m) => m.id !== p.by && (own ? (m.at ?? 0) <= p.at : inApp(m) && cameIn(m) <= p.at)).map((m) => m.id) : []
}
export const missing = (s: State, p: Post) => (p.ask === 'report' ? (s.course.dispatches.some((d) => d.to === p.id && d.team === s.course.here) ? [] : asked(s, p)) : asked(s, p).filter((id) => p.got?.[id] === undefined))
/** Those of them who can be told something. */
const reached = (s: Pick<State, 'members'>, ids: Id[]) => ids.filter((id) => s.members.some((m) => m.id === id && inApp(m)))
/** After a week, and turns after their day, it no longer asks for attention. It can still be answered. */
const waits = (s: State, p: Post, me: Id, now: number) => (p.one ? p.day! >= clock(now).date : now - p.at < WEEK_MS) && missing(s, p).includes(me) && cameIn(s.members.find((m) => m.id === me)!) <= p.at
const lists = (s: State) => [s.posts, ...titlesOf(s).map((n) => s.spaces[n.key]!.posts)]
/** How far each team is with an update of the whole course, or a task. This one's own numbers are always the newest. */
export function standing(s: State, id: Id): Standing[] {
  const p = lists(s).flat().find((x) => x.id === id), t = s.tasks.find((x) => x.id === id)
  return Object.entries({ ...s.course.reports, [s.course.here]: null }).sort(([a], [b]) => a.localeCompare(b)).map(([team, r]) => {
    const [n, of] = p ? (r ? (r.posts[id] ?? [0, 0]) : [asked(s, p).length - missing(s, p).length, asked(s, p).length]) : [Number(r ? r.done.includes(id) : !!t?.done), 1]
    return { team, n, of }
  }).filter((x) => x.of > 0)
}
/** How many updates wait for this person: the number on the app's icon. */
export const waiting = (s: State, me: Id, now: number) => lists(s).flat().filter((p) => waits(s, p, me, now)).length

function asSeen(s: State, p: Post, key: NaatKey | null, me: Id, now: number): Update {
  const { got, all, reminded: _, step: __, nudged: ___, ...rest } = p
  if (!p.ask) return rest
  const chosen = Object.keys(got ?? {}).map((id) => picksOf(p, id))
  return {
    ...rest,
    waits: waits(s, p, me, now),
    ...(got?.[me] !== undefined && { mine: got[me], ...(p.many && { picks: picksOf(p, me) }) }),
    ...(p.ask === 'choose' && !p.one && { counts: optionsOf(p).map((_, i) => chosen.filter((x) => x.includes(i)).length), voted: chosen.length }),
    ...(p.one && { got: got ?? {} }),
    ...(followsPost(s, me, p, key) && { got: got ?? {}, missing: missing(s, p), ...(p.many && { all: all ?? {} }) }),
    ...(p.from && runsPost(s, me, p, key) && { teams: standing(s, p.id) }),
  }
}

// ----- an update with an hour to answer until -----
const LEAD_MS = 15 * 60_000
/** The reminder goes a quarter of an hour before the hour, or halfway when it is near. */
export const remindAt = (at: number, until: number) => until - Math.min(LEAD_MS, (until - at) / 2)
/** When an update does the next thing by itself. */
const stepAt = (p: Post) => (p.until === undefined || p.step === 2 ? Infinity : p.step ? p.until : remindAt(p.edited ?? p.at, p.until))
const ringAt = (m: Memo) => (m.remind === undefined || m.rang || m.done ? Infinity : m.remind)
/** The stripes that are still to be told of, each with its moment. */
const stripesAhead = (s: State) => (s.road ? Array.from({ length: STRIPES }, (_, i) => ({ n: i + 1, at: momentOf(stripeDay(s.team, i + 1), STRIPE_AT) })).filter((x) => x.n > s.road!.told && x.at > s.road!.at) : [])
export const nextStep = (s: State) => Math.min(Infinity, ...lists(s).flat().map(stepAt), ...s.memos.map(ringAt), ...stripesAhead(s).map((x) => x.at))
const STRIPE_NEWS = [
  ['הגעת לשליש קורס', 'השלמת פס אחד מתוך שלושה. עכשיו רק לעשות את זה שוב. פעמיים.'],
  ['הגעת לשני שליש קורס', 'שני פסים מתוך שלושה. עוד קצת. ״קצת״ ביחידות צבאיות, כן?'],
  ['שלושה פסים. סמל!', 'המד מלא והקורס נגמר. אפשר להפסיק לספור ימים ולהתחיל לספור שעות שינה.'],
] as const
/** How it went, for its writer. No names: it shows on a locked phone. */
function outcome(s: State, p: Post): Push {
  const left = p.from ? standing(s, p.id).reduce((sum, x) => sum + x.of - x.n, 0) : missing(s, p).length, said = p.ask === 'report'
  const all = said ? 'כל הצוותים דיווחו' : p.ask !== 'read' ? 'כולם ענו' : p.did ? 'כולם ביצעו' : 'כולם קראו'
  return { to: s.members.some((m) => m.id === p.by) ? [p.by] : managers(s), kind: 'always', title: left === 0 ? all : left === 1 ? (said ? 'חסר דיווח מצוות אחד' : 'חסרה תשובה אחת') : said ? `חסרים דיווחים מ־${left} צוותים` : `חסרות ${left} תשובות`, body: brief(p.text), go: `post-${p.id}`, tag: `end-${p.id}` }
}
/** Reminds whoever has not answered, tells the writer when the hour has come, reminds a ממ״ש of what they asked to be, and tells everyone of another stripe. Null when it is not time for anything. */
export function runSteps(before: State, now: number): { state: State; push: Push[] } | null {
  if (nextStep(before) > now) return null
  const s = structuredClone(before), push: Push[] = []
  for (const p of lists(s).flat()) {
    if (stepAt(p) > now) continue
    // (What came from another team, its writer hears about there.)
    if (p.until! <= now) { p.step = 2; if (!p.from || s.members.some((m) => m.id === p.by)) push.push(outcome(s, p)); continue }
    p.step = 1; p.reminded = now
    const to = reached(s, missing(s, p))
    if (to.length) push.push({ to, kind: 'always', title: `תזכורת: ${p.did ? 'לבצע' : p.ask === 'report' ? 'לדווח' : 'לענות'} עד ${timeOf(clock(p.until!).minutes)}`, body: brief(p.text), go: `post-${p.id}`, tag: `post-${p.id}` })
  }
  for (const m of s.memos) {
    if (ringAt(m) > now) continue
    m.rang = true
    push.push({ to: [m.by], kind: 'always', title: 'לא לשכוח', body: brief(m.text), go: 'memos', tag: `memo-${m.id}` })
  }
  const full = stripesAhead(s).filter((x) => x.at <= now).at(-1)
  if (full) {
    const [title, body] = STRIPE_NEWS[full.n - 1]!
    s.road!.told = full.n
    push.push({ to: s.members.filter(inApp).map((m) => m.id), kind: 'always', title, body, go: 'road', tag: 'road' })
  }
  return { state: s, push }
}

/**
 * What is kept only for its day: who signed up for the medic, and who was present. A count opened late in the
 * evening stays for the night. Changes the state it is given.
 */
export function forgetPast(s: State, now: number): State {
  const { date: today } = clock(now)
  for (const day of Object.keys(s.medic)) if (day < today) delete s.medic[day]
  const kept = (list: Post[]) => list.filter((p) => p.ask !== 'count' || now - p.at < 6 * 3_600_000 || clock(p.at).date >= today)
  s.posts = kept(s.posts)
  for (const n of titlesOf(s)) s.spaces[n.key]!.posts = kept(s.spaces[n.key]!.posts)
  return s
}
/** Whether there is anything to forget at the end of the day. */
export const hasPassing = (s: State) => Object.keys(s.medic).length > 0 || lists(s).some((list) => list.some((p) => p.ask === 'count'))
const NOWHERE: State['course'] = { rev: 0, here: '', reports: {}, dispatches: [] }
/** A state saved before the ממ״ש had updates of their own, before days had notes, before there were titles other than `NAATS`, before the course had one over each of them, or before there were exams, a מועד ג׳, a list of one's own or groups. */
export function upgrade(saved: State): State {
  const s = { ...saved, posts: saved.posts ?? [], exams: (saved.exams ?? []).map((e) => ({ ...e, third: e.third ?? null })), memos: saved.memos ?? [], crews: saved.crews ?? [], notes: saved.notes ?? {}, own: saved.own ?? [], wide: allWide(saved.wide), course: { ...NOWHERE, ...saved.course } }
  return { ...s, ...places(s) }
}
/** Every title with whoever holds it and its own place, where there is none yet. */
function places(s: Titled & Partial<Pick<State, 'naats' | 'spaces'>>): Pick<State, 'naats' | 'spaces'> {
  const titles = titlesOf(s)
  return {
    naats: Object.fromEntries(titles.map((n) => [n.key, s.naats?.[n.key] ?? null])),
    spaces: Object.fromEntries(titles.map((n) => [n.key, s.spaces?.[n.key] ?? { trackers: [], posts: [] }])),
  }
}

// ---------- Cleaning input ----------

function text(value: unknown, max: number, what?: string) {
  const s = String(value ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim()
  if (!s && what) no(`חסר ${what}`)
  if (s.length > max) no(`הטקסט ארוך מדי (עד ${max} תווים)`)
  return s
}
function isDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && addDays(value, 0) === value
}
const date = (value: unknown) => (isDate(value) ? value : no('התאריך לא תקין'))
const time = (value: unknown) => (typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : no('השעה לא תקינה'))

/** An Israeli mobile or any international number, as WhatsApp wants it: digits with the country code. */
export function phone(value: unknown) {
  let d = String(value ?? '').replace(/[^\d+]/g, '')
  if (d.startsWith('+')) d = d.slice(1)
  else if (d.startsWith('00')) d = d.slice(2)
  else if (d.startsWith('0')) d = `972${d.slice(1)}`
  d = d.replace(/\D/g, '').replace(/^9720/, '972')
  if (d.startsWith('972') ? !/^9725\d{8}$/.test(d) : !/^\d{8,15}$/.test(d)) no('מספר הטלפון לא תקין. לדוגמה: 050-1234567')
  return d
}
export const showPhone = (d: string) => (/^9725\d{8}$/.test(d) ? `0${d.slice(3, 5)}-${d.slice(5, 8)}-${d.slice(8)}` : `+${d}`)

const PREFS: Prefs = { schedule: true, tasks: true, posts: true }

// ---------- State ----------

export function create(input: { team: unknown; name: unknown; phone: unknown; courseStart: unknown; weeks: unknown }, ctx: Ctx): State {
  const me = ctx.id()
  const { naats, spaces } = places({ wide: WIDE })
  spaces.pt!.trackers.push({
    id: ctx.id(), title: 'כוח', kind: 'number', values: {},
    metrics: ['מתח', 'מקבילים', 'טראפ בר'].map((name) => ({ id: ctx.id(), name })),
  })
  return {
    v: 1,
    team: { name: teamName(input.team), courseStart: date(input.courseStart), weeks: weeks(input.weeks) },
    members: [{ id: me, name: text(input.name, 40, 'שם'), phone: phone(input.phone), admin: true, at: ctx.now, prefs: { ...PREFS } }],
    mamash: { id: me, since: ctx.now },
    history: [],
    naats,
    areas: [
      { id: MEDICAL, name: 'רפואה' },
      { id: 'logistics', name: 'לוגיסטיקה' },
      { id: 'education', name: 'חינוך ופיקוד' },
      { id: 'general', name: 'מטלות' },
    ],
    events: [], notes: {}, tasks: [], exams: [], memos: [], crews: [], medic: {}, posts: [], spaces, own: [], wide: WIDE, course: NOWHERE,
  }
}
/** A title's name by itself: the word נע״ת, and מסלולי for the course's, are added wherever it is shown. */
const titleName = (value: unknown, wide: boolean) => {
  const name = text(value, 40, 'שם לנע״ת').replace(/^נע["״'׳]?ת(ים)?(\s+|$)/, '')
  return text(wide ? name.replace(/\s+מסלולית?$/, '') : name, 30, 'שם לנע״ת')
}
const teamName = (value: unknown) => text(value, 24, 'שם לצוות')
function weeks(value: unknown) {
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= 52 ? n : no('מספר השבועות צריך להיות בין 1 ל־52')
}

function taskSeen(s: State, { each, reminded: _, ...t }: Task, me: Id): SeenTask {
  if (!each) return isWide(t.naat) && runsNaat(s, me, t.naat) ? { ...t, teams: standing(s, t.id) } : t
  const of = doers(s, { ...t, each }), n = of.filter((id) => each[id]).length, mine = isMine(t, me), at = mine ? (each[me] ?? null) : n === of.length ? Math.max(0, ...of.map((id) => each[id]!)) : null
  return { ...t, done: at !== null, doneBy: at !== null && mine ? me : null, doneAt: at, each: { n, of: of.length, mine, ...((canEditTask(s, me, t) || isManager(s, me)) && { got: each, missing: of.filter((id) => !each[id]) }) } }
}
/** Names that are not in the app, each with the one person who came in after it was written and goes by the same name, or by a part of it. */
export function twinsOf(s: Pick<State, 'members'>): [Id, Id][] {
  const words = (name: string) => name.split(/\s+/).map(letters).filter(Boolean), within = (a: string[], b: string[]) => a.length > 0 && a.every((x) => b.includes(x))
  return s.members.filter((m) => !inApp(m)).flatMap((was): [Id, Id][] => {
    const own = words(was.name), like = s.members.filter((m) => { const w = words(m.name); return inApp(m) && cameIn(m) > (was.at ?? 0) && (within(own, w) || within(w, own)) })
    return like.length === 1 ? [[was.id, like[0]!.id]] : []
  })
}
export function view(saved: State, me: Id, now: number): View {
  const { date: today } = clock(now)
  const s = forgetPast({ ...saved, medic: { ...saved.medic }, spaces: Object.fromEntries(titlesOf(saved).map((n) => [n.key, { ...saved.spaces[n.key]! }])) }, now)
  const medic: View['medic'] = {}
  for (const [day, m] of Object.entries(s.medic)) medic[day] = { count: m.who.length, mine: m.who.includes(me), ...(isMamash(s, me) && { who: m.who }) }
  // (What a team's נע״ת was asked to report is not for everyone.)
  const see = (list: Post[], key: NaatKey | null) => list.filter((p) => p.ask !== 'report' || runsPost(s, me, p, key) || asked(s, p).includes(me)).map((p) => asSeen(s, p, key, me, now))
  const { course: { here, reports: teams, dispatches }, memos, crews, ...rest } = s
  const wide = s.wide.find((t) => s.naats[t.key] === me)?.key
  const under = wide && underOf(s, wide), names: Record<string, string | undefined> = wide ? { ...Object.fromEntries(Object.entries(teams).map(([t, r]) => [t, r.under?.[wide]])), [here]: under && s.members.find((m) => m.id === s.naats[under.key])?.name } : {}
  return {
    ...rest, me, today, medic, leads: isLead(s, me),
    dispatches: dispatches.filter((d) => d.key === wide || (d.team === here && (d.by.id === me || reports(s, me, d.key)))),
    ...(wide && { under: Object.entries(names).map(([team, name]) => ({ team, ...(name && { name }) })).sort((a, b) => a.team.localeCompare(b.team)) }),
    tasks: s.tasks.map((t) => taskSeen(s, t, me)),
    memos: memos.filter((m) => m.by === me && isKept(m, now)).map(({ rang: _, ...m }) => m),
    // (An exam that is not theirs is not there for them, unless they run it. For whom else it is, only whoever runs it is told.)
    exams: s.exams.filter((e) => takes(e, me) || runsExam(s, me, e)).map(({ marks, given, who, ...e }) => ({ ...e, ...(given[me] && takes({ who }, me) && { mine: withSat(given[me], marks[me]) }), ...(runsExam(s, me, e) && { marks, given, ...(who && { who }) }) })),
    members: s.members.map(({ prefs, at: _, since: __, ...m }) => (m.id === me ? { ...m, prefs } : m)),
    ...(isManager(s, me) && { twins: twinsOf(s) }),
    ...(choosesPeople(s, me) && { crews }),
    posts: see(s.posts, null),
    spaces: Object.fromEntries(titlesOf(s).map((n) => [n.key, { trackers: s.spaces[n.key]!.trackers, posts: see(s.spaces[n.key]!.posts, n.key) }])),
  }
}

/** What the sign-up page may know before anyone has signed up: which נע״תים are still free. No names. */
export const freeNaats = (s: State) => teamTitles(s).filter((n) => !s.naats[n.key]).map((n) => n.key)

/** Someone signs up by the team's link: their name, phone and the one נע״ת that is theirs, if any. */
/** (The app knows these words, and goes from signing up to coming in.) */
export const ALREADY = 'המספר הזה כבר רשום בצוות. פתחו את האפליקציה מהאייקון שבמסך הבית, או בקשו מהממ״ש קישור אישי'
export function join(before: State, input: { name: unknown; phone: unknown; naat?: unknown }, ctx: Ctx): Result {
  const s: State = structuredClone(before)
  if (s.members.length >= LIMITS.members) no('הצוות מלא. דברו עם הממ״ש')
  const m: Member = { id: ctx.id(), name: text(input.name, 40, 'שם'), phone: phone(input.phone), at: ctx.now, prefs: { ...PREFS } }
  // Never lets the link's holder in as someone who is already there.
  if (s.members.some((x) => x.phone === m.phone)) no(ALREADY, 409)
  const key = input.naat ? (teamTitles(s).find((n) => n.key === input.naat)?.key ?? no('הנע״ת לא קיים', 404)) : null
  if (key) {
    if (s.naats[key]) no(`${naatName(s, key)} כבר תפוס. אפשר לבחור אחר, או לדבר עם הממ״ש`, 409)
    s.naats[key] = m.id
  }
  s.members.push(m)
  const push: Push[] = [{ to: managers(s), kind: 'always', title: 'הצטרפות לצוות', body: key ? `${m.name} · ${naatName(s, key)}` : m.name, go: 'team', tag: `join-${m.id}` }]
  return { state: s, push, schedule: [], revoke: [], id: m.id }
}

// ---------- times in the tables ----------
// A time is kept as it reads, minutes.seconds: 14.24 is 14:24. Results written before times existed
// were written that way, and turning a column into times or back never touches what is in it.
const RUN = /ריצ/
export const soundsLikeTime = (name: string) => RUN.test(name)
export const isTime = (t: Pick<Tracker, 'kind'>, m: Metric) => t.kind === 'number' && (m.time ?? soundsLikeTime(m.name))
export const toSeconds = (value: number) => { const n = Math.round(value * 100); return Math.floor(n / 100) * 60 + (n % 100) }
export const showSeconds = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export type Action = { type: string; [key: string]: unknown }
const LIMITS = { members: 60, events: 4000, tasks: 1500, exams: 80, memos: 100, crews: 20, areas: 20, own: 12, trackers: 12, metrics: 12, posts: 100 }
/** How many answers a poll may have, and how long one of them. */
export const ANSWERS = 10, ANSWER = 60
export const TURNS = 40
const REMIND_MS = 10 * 60_000
const AWAY = 'מי שנשאר לא באפליקציה, ואי אפשר לשלוח לו תזכורת. אפשר לסמן אותו כאן'

/** Whoever holds a link to the exams that may also be written by. Not one of the team: they have no name here, and nothing but the exams is theirs. */
export const GUEST = 'guest'
/** (What is there is not theirs to delete.) */
const GUEST_MAY = ['exam.add', 'exam.update', 'exam.mark', 'exam.need', 'exam.rest', 'exam.give']
/** Runs one action for one person. Returns a new state; the one passed in is never changed. */
export function act(before: State, me: Id, a: Action, ctx: Ctx): Result {
  const s: State = structuredClone(before)
  const out: Result = { state: s, push: [], schedule: [], revoke: [] }
  const guest = me === GUEST
  if (guest && !GUEST_MAY.includes(a.type)) denied()
  const actor: Member = guest ? { id: GUEST, name: '', phone: '', prefs: { ...PREFS } } : (s.members.find((m) => m.id === me) ?? no('הגישה שלך בוטלה', 401))
  const { date: today } = clock(ctx.now)
  forgetPast(s, ctx.now)

  const manager = () => { if (!isManager(s, me)) denied() }
  const lead = () => { if (!isLead(s, me)) no('את הנע״תים המסלוליים בוחר מנהל האפליקציה', 403) }
  const member = (id: unknown) => s.members.find((m) => m.id === id) ?? no('האדם לא נמצא בצוות', 404)
  /** Someone who can be given something to run. */
  const present = (id: unknown) => { const m = member(id); return inApp(m) ? m : no(`${m.name} לא באפליקציה. קודם מצרפים מהמסך "צוות"`) }
  const everyone = () => s.members.filter((m) => m.id !== me && inApp(m)).map((m) => m.id)
  const naatKey = (key: unknown) => titlesOf(s).find((n) => n.key === key)?.key ?? no('הנע״ת לא קיים', 404)
  /** Something for the whole course: its place there is not here, so it only goes on from here. */
  const send = (wish: Wish) => { out.errand = { ...wish, by: { id: me, name: actor.name } } }
  /** The person a title goes to. One נע״ת for each: a new one takes the place of the one they had. */
  const give = (key: NaatKey, id: Id | null) => {
    if (id) for (const n of teamTitles(s)) if (s.naats[n.key] === id) s.naats[n.key] = null
    s.naats[key] = id
    if (id && id !== me) out.push.push({ to: [id], kind: 'always', title: 'נע״ת חדש אצלך', body: naatName(s, key), go: `naat-${key}`, tag: `naat-${key}` })
  }
  /** A title that can be changed: one that somebody added. */
  const changeable = (key: NaatKey) => {
    if (isWide(key)) lead(); else manager()
    if (isFixed(titlesOf(s).find((n) => n.key === key)!)) no('את הנע״ת הזה אי אפשר לשנות')
  }
  const space = (key: unknown) => { const k = naatKey(key); if (isWide(k) || !runsNaat(s, me, k)) denied(); return s.spaces[k]! }
  const tracker = (key: unknown, id: unknown) => space(key).trackers.find((t) => t.id === id) ?? no('הטבלה לא נמצאה', 404)
  const task = (id: unknown) => s.tasks.find((t) => t.id === id) ?? no('המשימה כבר לא קיימת', 404)
  /** One that this person runs. */
  const runs = (e: { naat: NaatKey | null }) => guest || runsExam(s, me, e)
  const exam = (id: unknown) => { const e = s.exams.find((x) => x.id === id) ?? no('המבחן כבר לא קיים', 404); return runs(e) ? e : denied() }
  /** One's own. Of anyone else's nobody hears, not even that it is there. */
  const memo = (id: unknown) => s.memos.find((m) => m.id === id && m.by === me) ?? no('זה כבר נמחק מהרשימה', 404)
  const remindFields = () => {
    if (!a.day) return undefined
    const at = momentOf(date(a.day), time(a.time))
    return at > ctx.now ? at : no('השעה של התזכורת כבר עברה')
  }
  const event = (id: unknown) => s.events.find((e) => e.id === id) ?? no('הפעילות כבר לא קיימת בלוז', 404)
  const post = (id: unknown) => {
    for (const key of [null, ...titlesOf(s).map((n) => n.key)]) {
      const p = (key ? s.spaces[key]!.posts : s.posts).find((x) => x.id === id)
      if (p) return { p, key }
    }
    return no('העדכון כבר לא קיים', 404)
  }
  /** Calls whoever's turn it has become. */
  const callTurn = (p: Post, was: Id | undefined) => {
    const turn = turnNow(p)
    if (turn && turn.id !== was && turn.id !== me) out.push.push({ to: [turn.id], kind: 'always', title: 'התור שלך', body: brief(p.text), go: `post-${p.id}`, tag: `turn-${p.id}` })
  }
  const full = (list: unknown[], key: keyof typeof LIMITS) => { if (list.length >= LIMITS[key]) no('הגעתם למספר המרבי') }

  const eventOf = (x: Record<string, unknown>, day: unknown) => ({
    date: date(day), start: time(x.start), end: time(x.end), title: text(x.title, 80, 'שם לפעילות'), place: text(x.place, 60), note: text(x.note, 500),
  })
  const eventFields = () => eventOf(a, a.date)
  const setNote = (day: string, value: unknown) => { const words = text(value, 2000); if (words) s.notes[day] = words; else delete s.notes[day] }
  const chosen = () => (Array.isArray(a.who) ? [...new Set(a.who.map((id) => member(id).id))] : [])
  const taskFields = () => {
    const area = a.area ? (s.areas.find((x) => x.id === a.area)?.id ?? no('התחום לא קיים', 404)) : null
    return { title: text(a.title, 120, 'שם למשימה'), note: text(a.note, 1000), area, naat: a.naat ? naatKey(a.naat) : null, who: chosen(), due: a.due ? date(a.due) : null }
  }
  const dayText = (day: string, before: string) => (day === today ? 'היום' : day === addDays(today, 1) ? 'מחר' : `${before}${Number(day.slice(8))}.${Number(day.slice(5, 7))}`)
  const dueText = (t: Task) => (t.due ? ` · עד ${dayText(t.due, '')}` : '')
  const examFields = () => {
    const pass = a.skill || a.pass === null || a.pass === undefined || a.pass === '' ? null : Number(a.pass)
    if (pass !== null && !(pass >= 1 && pass <= 100)) no('הציון העובר הוא בין 1 ל־100')
    const naat = a.naat ? (teamTitles(s).find((n) => n.key === a.naat)?.key ?? no('הנע״ת לא קיים', 404)) : null
    return { title: text(a.title, 60, a.skill ? 'שם להסמכה' : 'שם למבחן'), naat, date: a.date ? date(a.date) : null, pass, ...(a.skill ? { skill: true as const } : {}) }
  }
  /** Whose it is, or undefined for the whole team. */
  const takers = () => { const who = chosen(); return who.length ? who : undefined }
  const newExam = (e: Exam, to: Id[]) => { if (e.date && e.date >= today && to.length) out.push.push({ to, kind: 'tasks', title: e.skill ? 'הסמכה מעשית' : 'מבחן חדש', body: `${e.title} · ${dayText(e.date, 'ב־')}`, go: 'exams', tag: `exam-${e.id}` }) }
  /** Each thing is followed in one place. */
  const once = (e: Pick<Exam, 'title' | 'skill'>, id?: Id) => {
    const same = sameExam(s.exams, e, id)
    if (same) no(`${same.skill ? 'ההסמכה' : 'המבחן'} "${same.title}" כבר ברשימה, ${runs(same) ? `ואפשר לרשום ${same.skill ? 'בה' : 'בו'}` : `באחריות ${same.naat ? naatName(s, same.naat) : 'הממ״ש'}`}`)
  }
  /** Whether someone has done what is practical is no secret from them, and there is nothing to give out. */
  const open = (e: Exam, who: Id) => { if (e.skill && e.marks[who]) e.given[who] = { ...e.marks[who], at: ctx.now, by: me } }
  const tellTask = (t: Task, to: Id[]) => {
    const list = to.filter((id) => id !== me)
    if (list.length) out.push.push({ to: list, kind: 'tasks', title: 'משימה חדשה', body: t.title + dueText(t), go: 'tasks', tag: `task-${t.id}` })
  }

  /** The first day, the number of weeks and the last day. (An app that does not know of a last day leaves it as far into the last week as it was.) */
  const setDates = () => {
    const was = lastDay(s.team), old = s.team, next: Dates = { courseStart: date(a.courseStart), weeks: weeks(a.weeks) }, last = weekDay(next, next.weeks)
    const end = a.end ? date(a.end) : a.end === undefined && old.end ? addDays(weekEnd(next, next.weeks), daysBetween(weekEnd(old, old.weeks), was)) : lastDay(next)
    const words = (day: string) => `${Number(day.slice(8))}.${Number(day.slice(5, 7))}`
    if (end < last || end > weekEnd(next, next.weeks)) no(`היום האחרון צריך להיות בשבוע האחרון, בין ${words(last)} ל־${words(weekEnd(next, next.weeks))}`)
    if (s.road && (next.courseStart !== old.courseStart || end !== was)) s.road.at = ctx.now
    Object.assign(s.team, next)
    if (end === lastDay(next)) delete s.team.end; else s.team.end = end
  }
  /** A week of the way there, from 1. */
  const roadWeek = (n: number) => { const list = s.road!.weeks; while (list.length < n) list.push({}); return list[n - 1]! }

  switch (a.type) {
    // ----- schedule -----
    case 'event.add': {
      manager(); full(s.events, 'events')
      const e = { id: ctx.id(), ...eventFields() }
      s.events.push(e); out.schedule.push(e.date); out.id = e.id
      break
    }
    case 'event.addDay': {
      // A whole day at once: all of it or, when one line is wrong, nothing.
      manager()
      const list = Array.isArray(a.list) ? a.list : []
      if (!list.length) no('עוד לא נוספה אף פעילות')
      if (list.length > 60) no('אפשר להוסיף עד 60 פעילויות בבת אחת')
      if (s.events.length + list.length > LIMITS.events) no('הגעתם למספר המרבי')
      for (const x of list) s.events.push({ id: ctx.id(), ...eventOf(x && typeof x === 'object' ? x : {}, a.date) })
      out.schedule.push(date(a.date))
      break
    }
    case 'day.write': {
      // A day as it was pasted or written, all in one: the new lines, what they take the place of, and the day's notes.
      // With `instead: 'day'` it becomes exactly the list, which is also how it is taken back.
      manager()
      const day = date(a.date), list = Array.isArray(a.list) ? a.list : [], instead = Array.isArray(a.instead) ? a.instead : []
      if (list.length > 60) no('אפשר להוסיף עד 60 פעילויות בבת אחת')
      s.events = s.events.filter((e) => e.date !== day || (a.instead !== 'day' && !instead.includes(e.id)))
      if (s.events.length + list.length > LIMITS.events) no('הגעתם למספר המרבי')
      for (const x of list) s.events.push({ id: ctx.id(), ...eventOf(x && typeof x === 'object' ? x : {}, day) })
      if (a.note !== undefined) setNote(day, a.note)
      out.schedule.push(day)
      break
    }
    case 'day.note': {
      manager()
      setNote(date(a.date), a.text); out.schedule.push(date(a.date))
      break
    }
    case 'event.update': {
      manager()
      const e = event(a.id)
      out.schedule.push(e.date)
      Object.assign(e, eventFields()); out.schedule.push(e.date)
      break
    }
    case 'event.delete': {
      manager()
      const e = event(a.id)
      s.events = s.events.filter((x) => x !== e); out.schedule.push(e.date)
      break
    }
    case 'event.clear': {
      // One day, or with no day the whole schedule.
      manager()
      const day = a.date === undefined ? null : date(a.date)
      const gone = s.events.filter((e) => !day || e.date === day), noted = Object.keys(s.notes).filter((d) => !day || d === day)
      if (!gone.length && !noted.length) no('הלוז כבר ריק')
      s.events = s.events.filter((e) => !gone.includes(e))
      for (const d of noted) delete s.notes[d]
      for (const d of new Set([...gone.map((e) => e.date), ...noted])) out.schedule.push(d)
      break
    }
    case 'event.restore': {
      // Takes a clearing back: every event and note returns to its own day.
      manager()
      const list = Array.isArray(a.list) ? a.list : [], notes = Object.entries(a.notes && typeof a.notes === 'object' ? a.notes : {})
      if (!list.length && !notes.length) no('אין מה להחזיר')
      if (s.events.length + list.length > LIMITS.events) no('הגעתם למספר המרבי')
      const back = list.map((x) => ({ id: ctx.id(), ...eventOf(x && typeof x === 'object' ? x : {}, x?.date) }))
      s.events.push(...back)
      for (const [d, words] of notes) setNote(date(d), words)
      for (const d of new Set([...back.map((e) => e.date), ...notes.map(([d]) => d)])) out.schedule.push(d)
      break
    }
    case 'event.shift': {
      // Moves one event and everything after it that day.
      manager()
      const from = event(a.id)
      const by = Number(a.minutes)
      if (!Number.isInteger(by) || by === 0 || Math.abs(by) > 720) no('מספר הדקות לא תקין')
      const list = dayEvents(s.events, from.date).filter((e) => e.start >= from.start)
      if (list.some((e) => minutesOf(e.start) + by >= 1440)) no('חלק מהלוז יעבור את חצות. אפשר לדחות בפחות דקות')
      if (list.some((e) => minutesOf(e.start) + by < 0)) no('חלק מהלוז יתחיל לפני חצות. אפשר להקדים בפחות דקות')
      for (const e of list) { e.end = timeOf(minutesOf(e.end) + by); e.start = timeOf(minutesOf(e.start) + by) }
      out.schedule.push(from.date)
      break
    }
    case 'event.copy': {
      manager()
      const to = date(a.to), list = dayEvents(s.events, date(a.from))
      if (a.from === a.to) no('בחרו יום אחר')
      if (!list.length) no('אין מה להעתיק: היום שבחרתם ריק')
      if (s.events.length + list.length > LIMITS.events) no('הגעתם למספר המרבי')
      for (const e of list) s.events.push({ ...e, id: ctx.id(), date: to })
      out.schedule.push(to)
      break
    }

    // ----- tasks -----
    case 'task.add': {
      if (isWide(a.naat as string)) {
        const key = naatKey(a.naat), { title, note, due } = taskFields(), id = ctx.id()
        if (!runsNaat(s, me, key)) denied()
        send({ type: 'task.add', key, id, title, note, due }); out.id = id
        break
      }
      full(s.tasks, 'tasks')
      const t: Task = { id: ctx.id(), ...taskFields(), done: false, doneBy: null, doneAt: null, by: me, at: ctx.now }
      if (a.each === true && t.who.length !== 1) t.each = {}
      if (!canEditTask(s, me, t)) denied()
      s.tasks.push(t); out.id = t.id
      tellTask(t, t.who.length ? t.who : everyone())
      break
    }
    case 'task.update': {
      const t = task(a.id)
      if (!canEditTask(s, me, t)) denied()
      const had = new Set(t.who), open = had.size === 0
      const next = taskFields()
      if (isWide(t.naat)) { send({ type: 'task.update', id: t.id, title: next.title, note: next.note, due: next.due }); break }
      if (isWide(next.naat) || !canEditTask(s, me, next)) denied()
      Object.assign(t, next)
      // (An older app does not say.) What one did for all is not what each of them did, and the other way round only when everyone has.
      const each = t.who.length !== 1 && (a.each === undefined ? !!t.each : a.each === true)
      if (each && !t.each) Object.assign(t, { each: {}, done: false, doneBy: null, doneAt: null })
      else if (!each && t.each) { const over = !left(s, t).length; Object.assign(t, { done: over, doneBy: over ? (t.who[0] ?? me) : null, doneAt: over ? ctx.now : null }); delete t.each }
      if (!t.done && !open) tellTask(t, t.who.filter((id) => !had.has(id)))
      break
    }
    case 'task.who': {
      // Who does it in this team, when the task itself is the whole course's.
      manager()
      const t = task(a.id), had = t.who, who = chosen()
      t.who = who
      if (!t.done && who.length) tellTask(t, who.filter((id) => !had.includes(id)))
      break
    }
    case 'task.tick': {
      const t = task(a.id)
      if (t.each) {
        // Each for themselves. Whoever runs it can mark somebody else, who said so to them.
        const who = a.member === undefined || a.member === me ? me : canEditTask(s, me, t) || isManager(s, me) ? member(a.member).id : denied()
        if (!isMine(t, who)) no('במשימה הזאת כל אחד מסמן לעצמו')
        if (a.done === true) t.each[who] ??= ctx.now; else delete t.each[who]
        break
      }
      if (!canTick(s, me, t)) denied()
      t.done = a.done === true
      t.doneBy = t.done ? me : null
      t.doneAt = t.done ? ctx.now : null
      break
    }
    case 'task.remind': {
      const t = task(a.id)
      if (!t.each || !(canEditTask(s, me, t) || isManager(s, me))) denied()
      const all = left(s, t).filter((id) => id !== me), to = reached(s, all)
      if (!to.length) no(all.length ? AWAY : 'כולם כבר השלימו')
      if (t.reminded && ctx.now - t.reminded < REMIND_MS) no('כבר נשלחה תזכורת. אפשר שוב בעוד כמה דקות')
      t.reminded = ctx.now
      out.push.push({ to, kind: 'always', title: 'תזכורת: משימה שמחכה לך', body: t.title + dueText(t), go: 'tasks', tag: `task-${t.id}` })
      out.tell = [me]
      break
    }
    case 'task.delete': {
      const t = task(a.id)
      if (!canEditTask(s, me, t)) denied()
      if (isWide(t.naat)) { send({ type: 'task.delete', id: t.id }); break }
      s.tasks = s.tasks.filter((x) => x !== t)
      break
    }
    // ----- exams -----
    case 'exam.add': {
      full(s.exams, 'exams')
      const who = takers(), e: Exam = { id: ctx.id(), ...examFields(), ...(who && { who }), second: null, third: null, by: me, at: ctx.now, marks: {}, given: {} }
      if (guest) e.naat = null
      if (!runs(e)) denied()
      once(e)
      s.exams.push(e); out.id = e.id
      // One that is still ahead is news. One that has been is only being written down.
      newExam(e, everyone().filter((id) => takes(e, id)))
      break
    }
    case 'exam.update': {
      const e = exam(a.id), next = examFields()
      // (Who runs it is the team's own business: whoever only holds the link neither sees it nor changes it.)
      if (guest) next.naat = e.naat
      if (!runs(next)) denied()
      if ((next.pass === null) !== (e.pass === null) && Object.keys(e.marks).length) no('כבר נרשמו תוצאות. אפשר לשנות את זה רק במבחן ריק')
      // (What was twice before this was refused can still be put right.)
      if (next.title !== e.title || !next.skill !== !e.skill) once(next, e.id)
      // (An older app knows of no third.)
      const second = a.second ? date(a.second) : null, third = a.third === undefined ? e.third : a.third ? date(a.third) : null
      // (Nor that it may be only for some.)
      const who = a.who === undefined ? e.who : takers(), added = everyone().filter((id) => takes({ who }, id) && !takes(e, id))
      // Only those who know that they need it hear when it is. (Which it is, a locked phone does not say.)
      for (const [day, was, need] of [[second, e.second, 'b'], [third, e.third, 'c']] as const) {
        if (!day || day === was || day < today) continue
        const to = Object.keys(e.given).filter((id) => id !== me && takes({ who }, id) && outcomeOf(next, e.given[id]) === need)
        if (to.length) out.push.push({ to, kind: 'always', title: next.skill ? 'נקבע מועד להסמכה' : 'נקבע מועד למבחן', body: `${next.title} · ${dayText(day, 'ב־')}`, go: 'exams', tag: `exam-${e.id}` })
      }
      delete e.skill; delete e.who
      Object.assign(e, next, { second, third, ...(who && { who }) })
      newExam(e, added)
      // (To have been to what is practical is to have done it.)
      if (e.skill) for (const m of Object.values(e.marks)) for (const x of SITTINGS) if (m[x] === 'sat') m[x] = 1
      for (const id of Object.keys(e.marks)) if (untold({ marks: { [id]: e.marks[id]! }, given: e.given }).length) open(e, id)
      break
    }
    case 'exam.need':
    case 'exam.mark': {
      // One result, of one person. `value`: the grade, or 1 for passed and 0 for not; true: passed, with a grade nobody knows; 'sat': has been to it, and the result is not in yet; 'no': did not pass, with or without anyone knowing the grade, and so needs the next one; null takes it away. Or only which
      // מועד they need, when nobody knows the grade: `need`.
      const e = exam(a.id), who = member(a.member).id, sitting = SITTINGS.find((x) => x === a.sitting) ?? 'a'
      const mark = a.type === 'exam.need' ? needing(e, e.marks[who], a.need === 'b' || a.need === 'c' ? a.need : null) : { ...e.marks[who] }
      if (a.type === 'exam.need') { /* that is all */ } else if (a.value === null || a.value === undefined || a.value === '') delete mark[sitting]
      else if (a.value === true) mark[sitting] = e.pass === null ? 1 : true
      else if (a.value === 'sat') mark[sitting] = e.skill ? 1 : 'sat'
      else if (a.value === 'no') mark[sitting] = e.pass === null ? 0 : null
      else {
        const n = Number(a.value)
        if (e.pass === null ? n !== 0 && n !== 1 : !(n >= 0 && n <= 100)) no(e.pass === null ? 'התוצאה לא תקינה' : 'ציון הוא בין 0 ל־100')
        mark[sitting] = Math.round(n * 10) / 10
      }
      // Nothing written is nothing told: a grade that went to the wrong person goes from their screen at once.
      if (!Object.keys(resultsOf(mark)).length) delete e.given[who]
      // (An older app shows the whole team: whoever has something written there is one of those whose it is.)
      if (gradeOf(mark) === undefined) delete e.marks[who]; else { e.marks[who] = mark; if (!takes(e, who)) e.who!.push(who); open(e, who) }
      out.tell = [...new Set([me, who, ...(e.naat ? [s.naats[e.naat]] : []), ...managers(s)])].filter((id): id is Id => !!id)
      break
    }
    case 'exam.rest': {
      // Most have passed, or have been to it, and only the others are worth writing one by one. `ids`: who was on the screen when it was said.
      const e = exam(a.id), next = restOf(e, e.marks, Array.isArray(a.ids) ? [...new Set(a.ids)].filter((id): id is Id => s.members.some((m) => m.id === id) && takes(e, id as Id)) : [], a.value === 'sat')
      if (!Object.keys(next).length) no('כבר נרשמה תוצאה לכולם')
      Object.assign(e.marks, next)
      for (const id of Object.keys(next)) open(e, id)
      break
    }
    case 'exam.give': {
      // Each is told only what is theirs. The grade itself is not in the notification: that shows on a locked phone.
      const e = exam(a.id), to = untold(e)
      if (!to.length) no('אין ציונים חדשים לחלוקה')
      for (const id of to) e.given[id] = { ...resultsOf(e.marks[id]), at: ctx.now, by: me }
      const graded = (id: Id) => e.pass !== null && typeof gradeOf(e.given[id]) === 'number'
      for (const [title, list] of [['הציון שלך מוכן', to.filter(graded)], ['התוצאה שלך מוכנה', to.filter((id) => !graded(id))]] as const) {
        const others = list.filter((id) => id !== me)
        if (others.length) out.push.push({ to: others, kind: 'always', title, body: e.title, go: 'exams', tag: `exam-${e.id}` })
      }
      // The ממ״ש hears of what somebody else gave out, and it opens on the message for the team's group.
      if (!isManager(s, me)) out.push.push({ to: managers(s), kind: 'always', title: e.pass === null ? 'חולקו תוצאות' : 'חולקו ציונים', body: `${e.title} · ההודעה לקבוצה מוכנה`, go: `give-${e.id}`, tag: `give-${e.id}` })
      break
    }
    case 'exam.delete': {
      const e = exam(a.id)
      s.exams = s.exams.filter((x) => x !== e)
      break
    }
    // ----- what a ממ״ש keeps in mind -----
    case 'memo.add': {
      manager()
      s.memos = s.memos.filter((m) => isKept(m, ctx.now))
      const mine = s.memos.filter((m) => m.by === me)
      if (mine.length >= LIMITS.memos) {
        // The oldest of those that were ticked makes room.
        const old = mine.filter((m) => m.done).sort((x, y) => x.done! - y.done!)[0] ?? no('הרשימה מלאה. מוחקים או מסמנים משהו, ואז מוסיפים')
        s.memos = s.memos.filter((m) => m !== old)
      }
      // (The phone names it, and shows it before the answer comes.)
      const id = typeof a.id === 'string' && /^[\w-]{8,40}$/.test(a.id) && !s.memos.some((m) => m.id === a.id) ? a.id : ctx.id(), remind = remindFields()
      s.memos.push({ id, by: me, text: text(a.text, 300, 'מה לא לשכוח'), at: ctx.now, ...(remind && { remind }) })
      out.id = id; out.tell = [me]
      break
    }
    case 'memo.edit': {
      const m = memo(a.id), next = text(a.text, 300, 'מה לא לשכוח')
      // (One that has rung already stays as it is when only the words change.)
      const same = !!a.day && m.remind === momentOf(date(a.day), time(a.time)), remind = same ? m.remind : remindFields()
      m.text = next
      if (!same) { delete m.remind; delete m.rang; if (remind) m.remind = remind }
      out.tell = [me]
      break
    }
    case 'memo.tick': {
      const m = memo(a.id)
      if (a.done === true) m.done ??= ctx.now
      else { delete m.done; if (m.remind && m.remind <= ctx.now) m.rang = true }
      out.tell = [me]
      break
    }
    case 'memo.delete': {
      const m = memo(a.id)
      s.memos = s.memos.filter((x) => x !== m)
      out.tell = [me]
      break
    }
    case 'area.add': {
      manager(); full(s.areas, 'areas')
      const name = text(a.name, 30, 'שם לתחום')
      if (s.areas.some((x) => x.name === name)) no('כבר יש תחום בשם הזה')
      const area = { id: ctx.id(), name }
      s.areas.push(area); out.id = area.id
      break
    }
    case 'area.delete': {
      manager()
      if (a.id === MEDICAL) no('אי אפשר למחוק את תחום הרפואה: מסדר החובש נמצא בו')
      if (!s.areas.some((x) => x.id === a.id)) no('התחום לא קיים', 404)
      s.areas = s.areas.filter((x) => x.id !== a.id)
      for (const t of s.tasks) if (t.area === a.id) t.area = null
      break
    }

    // ----- groups -----
    case 'crew.add':
    case 'crew.update': {
      const old = a.type === 'crew.update' ? s.crews.find((x) => x.id === a.id) ?? no('הקבוצה כבר לא קיימת', 404) : null
      if (old ? !runsCrew(s, me, old) : !choosesPeople(s, me)) denied()
      if (!old) full(s.crews, 'crews')
      const name = text(a.name, 30, 'שם לקבוצה'), who = chosen()
      if (!who.length) no('עוד לא נבחר מי בקבוצה')
      if (s.crews.some((x) => x !== old && same(x.name, name))) no(`כבר יש קבוצה בשם "${name}"`)
      if (old) Object.assign(old, { name, who })
      else { out.id = ctx.id(); s.crews.push({ id: out.id, name, who, by: me }) }
      break
    }
    case 'crew.delete': {
      const old = s.crews.find((x) => x.id === a.id) ?? no('הקבוצה כבר לא קיימת', 404)
      if (!runsCrew(s, me, old)) denied()
      s.crews = s.crews.filter((x) => x !== old)
      break
    }

    // ----- medic parade -----
    case 'medic.set':
    case 'medic.join':
    case 'medic.leave': {
      const day = date(a.date)
      if (day < today || day > addDays(today, 7)) no('אפשר להירשם מהיום ועד שבוע קדימה')
      if (a.type === 'medic.set') {
        // Whoever told the ממ״ש, or is not in the app. Only the ממ״ש sees the names, so nobody else writes them. Only what
        // changed is sent: whoever signed up meanwhile stays.
        if (!isMamash(s, me)) denied()
        const these = (x: unknown) => (Array.isArray(x) ? x.map((id) => member(id).id) : []), off = these(a.remove), on = these(a.add)
        const m = (s.medic[day] ??= { who: [] })
        m.who = [...new Set([...m.who.filter((id) => !off.includes(id)), ...on])]
        break
      }
      const m = (s.medic[day] ??= { who: [] })
      const had = m.who.includes(me)
      m.who = m.who.filter((id) => id !== me)
      if (a.type === 'medic.join') {
        m.who.push(me)
        // No name in the notification: it shows on a locked phone.
        if (!had && s.mamash.id !== me) out.push.push({ to: [s.mamash.id], kind: 'always', title: 'מסדר חובש', body: m.who.length === 1 ? 'יש נרשם אחד' : `יש ${m.who.length} נרשמים`, go: 'medic', tag: `medic-${day}` })
      }
      break
    }

    // ----- people -----
    case 'member.add': {
      manager()
      if (Array.isArray(a.names)) {
        // Only names, for whoever is not in the app. Each person is in the team once.
        const names = a.names.map((x) => text(x, 40, 'שם')).filter((x, i, all) => all.findIndex((y) => same(x, y)) === i), had = names.filter((x) => s.members.some((m) => same(m.name, x)))
        if (!names.length) no('חסר שם')
        if (had.length) no(`כבר בצוות: ${had.join(', ')}`)
        if (s.members.length + names.length > LIMITS.members) no('הגעתם למספר המרבי')
        for (const name of names) s.members.push({ id: ctx.id(), name, phone: '', at: ctx.now, prefs: { ...PREFS } })
        out.id = s.members.at(-names.length)!.id
        break
      }
      full(s.members, 'members')
      const m: Member = { id: ctx.id(), name: text(a.name, 40, 'שם'), phone: phone(a.phone), at: ctx.now, prefs: { ...PREFS } }
      if (s.members.some((x) => x.phone === m.phone)) no('כבר יש בצוות אדם עם המספר הזה')
      s.members.push(m); out.id = m.id
      break
    }
    case 'member.update': {
      const m = member(a.id)
      if (m.id !== me) { manager(); if (m.admin) denied() }
      // (Somebody who is only a name stays so until there is a number, and then keeps everything that was written of them.)
      const next = !inApp(m) && !a.phone ? '' : phone(a.phone)
      if (next && s.members.some((x) => x !== m && x.phone === next)) no('כבר יש בצוות אדם עם המספר הזה')
      if (next && !inApp(m)) m.since = ctx.now
      m.name = text(a.name, 40, 'שם'); m.phone = next
      break
    }
    case 'member.merge': {
      // Somebody who was only a name has signed up by themselves: what was written of the name is theirs. Where something is written of both, theirs stays.
      manager()
      const was = member(a.id), m = present(a.into), swap = (ids: Id[]) => [...new Set(ids.map((id) => (id === was.id ? m.id : id)))]
      if (inApp(was)) no(`${was.name} כבר באפליקציה`)
      const move = <T,>(from: Record<Id, T> | undefined, join = (_: T, own: T) => own) => {
        if (!from || from[was.id] === undefined) return
        from[m.id] = from[m.id] === undefined ? from[was.id]! : join(from[was.id]!, from[m.id]!)
        delete from[was.id]
      }
      for (const e of s.exams) { if (e.who) e.who = swap(e.who); if (e.marks[m.id]) delete e.given[was.id]; move(e.marks); move(e.given) }
      for (const t of s.tasks) { t.who = swap(t.who); move(t.each) }
      for (const x of [...Object.values(s.medic), ...s.crews]) x.who = swap(x.who)
      for (const n of teamTitles(s)) for (const t of s.spaces[n.key]!.trackers) for (const v of Object.values(t.values)) move(v, (old, own) => ({ ...old, ...own }))
      for (const p of lists(s).flat()) { move(p.got); move(p.all) }
      m.since = cameIn(m)
      if (m.at !== undefined) { if (was.at === undefined) delete m.at; else m.at = Math.min(m.at, was.at) }
      s.members = s.members.filter((x) => x !== was)
      break
    }
    case 'member.remove': {
      manager()
      const m = member(a.id)
      if (m.admin) no('אי אפשר להסיר את מנהל האפליקציה')
      if (isMamash(s, m.id)) no('קודם מעבירים את תפקיד הממ״ש לאדם אחר')
      s.members = s.members.filter((x) => x !== m)
      for (const n of titlesOf(s)) if (s.naats[n.key] === m.id) s.naats[n.key] = null
      // A task that was only theirs goes back to the ממ״ש instead of opening to everyone.
      for (const t of s.tasks) if (t.who.includes(m.id)) { t.who = t.who.filter((id) => id !== m.id); if (!t.who.length) { t.who = [s.mamash.id]; delete t.each } }
      for (const t of s.tasks) if (t.each) delete t.each[m.id]
      for (const e of s.exams) { delete e.marks[m.id]; delete e.given[m.id]; if (e.who) e.who = e.who.filter((id) => id !== m.id) }
      s.memos = s.memos.filter((x) => x.by !== m.id)
      for (const x of [...Object.values(s.medic), ...s.crews]) x.who = x.who.filter((id) => id !== m.id)
      s.crews = s.crews.filter((x) => x.who.length)
      for (const n of teamTitles(s)) for (const t of s.spaces[n.key]!.trackers) for (const v of Object.values(t.values)) delete v[m.id]
      for (const p of lists(s).flat()) { if (p.got) delete p.got[m.id]; if (p.all) delete p.all[m.id] }
      out.revoke.push(m.id)
      break
    }
    case 'member.revoke': {
      manager()
      const m = member(a.id)
      if (m.admin) denied()
      out.revoke.push(m.id)
      break
    }
    case 'prefs.set': {
      for (const key of ['schedule', 'tasks', 'posts'] as const) if (typeof a[key] === 'boolean') actor.prefs[key] = a[key] as boolean
      break
    }
    case 'mamash.give': {
      manager()
      const m = present(a.id)
      if (isMamash(s, m.id)) no(`${m.name} כבר הממ״ש`)
      s.history.push({ id: s.mamash.id, from: s.mamash.since, to: ctx.now })
      s.mamash = { id: m.id, since: ctx.now }
      out.push.push({ to: everyone().filter((id) => id !== m.id), kind: 'always', title: 'ממ״ש חדש לצוות', body: `הממ״ש מעכשיו: ${m.name}`, go: 'team', tag: 'mamash' })
      if (m.id !== me) out.push.push({ to: [m.id], kind: 'always', title: 'התפקיד אצלך', body: 'מעכשיו הלוז והמשימות של הצוות בניהולך', go: 'schedule', tag: 'mamash' })
      break
    }
    case 'naat.assign': {
      const key = naatKey(a.key)
      if (isWide(key)) {
        // Someone from any of the teams. (Who that is in another team, the course asks there.)
        lead()
        const { holder } = s.wide.find((n) => n.key === key)!, team = String(a.team ?? s.course.here), id = a.id ? String(a.id) : null
        if (id === (holder?.id ?? null) && (!holder || holder.team === team)) break
        send({ type: 'title.give', key, to: id ? { team, id, name: team === s.course.here ? present(id).name : '' } : null })
        break
      }
      manager()
      const to = a.id ? present(a.id) : null
      if (s.naats[key] !== (to?.id ?? null)) give(key, to?.id ?? null)
      break
    }
    case 'naat.add': {
      // Another title: this team's (`x-`), or with `wide` the whole course's (`c-`).
      const wide = a.wide === true, key = `${wide ? 'c' : 'x'}-${ctx.id()}`
      if (wide) lead(); else manager()
      const name = titleName(a.name, wide), to = a.id ? member(a.id) : null
      if ((wide ? s.wide : teamTitles(s)).some((n) => same(n.name, name))) no('כבר יש נע״ת בשם הזה')
      out.id = key
      if (wide) { send({ type: 'title.add', key, name, to: to && { team: s.course.here, id: to.id, name: to.name } }); break }
      full(s.own, 'own')
      s.own.push({ key, name }); s.naats[key] = null; s.spaces[key] = { trackers: [], posts: [] }
      if (to) give(key, to.id)
      break
    }
    case 'naat.rename': {
      const key = naatKey(a.key), wide = isWide(key)
      changeable(key)
      const name = titleName(a.name, wide)
      if ((wide ? s.wide : teamTitles(s)).some((n) => same(n.name, name) && n.key !== key)) no('כבר יש נע״ת בשם הזה')
      if (wide) send({ type: 'title.name', key, name }); else s.own.find((n) => n.key === key)!.name = name
      break
    }
    case 'naat.delete': {
      // Its tables and updates go with it. Its tasks and its exams stay, as the ממ״ש's.
      const key = naatKey(a.key)
      changeable(key)
      if (isWide(key)) { send({ type: 'title.remove', key }); break }
      s.own = s.own.filter((n) => n.key !== key)
      delete s.naats[key]; delete s.spaces[key]
      for (const t of [...s.tasks, ...s.exams]) if (t.naat === key) t.naat = null
      break
    }

    // ----- what a team's נע״ת reports to the one of the whole course -----
    case 'dispatch.add': {
      const key = naatKey(a.key), { holder } = s.wide.find((n) => n.key === key) ?? no('הנע״ת לא קיים', 404)
      if (!reports(s, me, key)) denied()
      if (!holder) no(`עוד לא נבחר ${naatName(s, key)}`)
      const to = a.to ? post(a.to) : null
      if (to && (to.key !== key || to.p.ask !== 'report')) no('הבקשה כבר לא קיימת', 404)
      const id = (out.id = ctx.id())
      send({ type: 'dispatch.add', key, id, text: text(a.text, 1000, 'טקסט'), ...(to && { to: to.p.id }) })
      break
    }
    case 'dispatch.delete': {
      const d = s.course.dispatches.find((x) => x.id === a.id && x.team === s.course.here) ?? no('הדיווח כבר לא קיים', 404)
      if (d.by.id !== me && !reports(s, me, d.key)) denied()
      send({ type: 'dispatch.delete', id: d.id })
      break
    }
    case 'team.update': {
      manager()
      setDates()
      if (a.name !== undefined) s.team.name = teamName(a.name)
      break
    }
    case 'road.set': {
      // The dates, and of the weeks only what is given: what was written of them before stays.
      manager()
      setDates()
      s.road ??= { weeks: [], at: ctx.now, told: 0 }
      ;(Array.isArray(a.list) ? (a.list as (RoadWeek | null)[]).slice(0, s.team.weeks) : []).forEach((x, i) => {
        const name = text(x?.name, 40), home = x?.home
        if (name) roadWeek(i + 1).name = name
        if (typeof home === 'boolean') roadWeek(i + 1).home = home
      })
      break
    }
    case 'road.week': {
      manager()
      const n = Number(a.week)
      if (!s.road) no('קודם מגדירים את תאריכי הקורס')
      if (!Number.isInteger(n) || n < 1 || n > s.team.weeks) no('השבוע לא תקין')
      const name = text(a.name, 40), got = text(a.got, 300)
      roadWeek(n)
      s.road!.weeks[n - 1] = { ...(name && { name }), ...(typeof a.home === 'boolean' && { home: a.home }), ...(a.sure === true && { sure: true as const }), ...(got && { got }) }
      break
    }

    // ----- updates -----
    case 'post.add': {
      // Without a נע״ת it is the ממ״ש who speaks.
      const key = a.key ? naatKey(a.key) : null
      if (key ? !runsNaat(s, me, key) : !isManager(s, me)) denied()
      if (isWide(key)) {
        if (a.ask !== 'read' && a.ask !== 'report') no('לכל המסלול שולחים עדכון עם "קראתי" או "ביצעתי"')
        const id = ctx.id(), report = a.ask === 'report'
        send({ type: 'post.add', key, id, text: text(a.text, 1000, 'טקסט'), did: !report && a.did === true, report, ...(a.until ? { until: nextAt(time(a.until), ctx.now) } : {}) }); out.id = id
        break
      }
      const ask = a.ask === undefined ? undefined : ((['read', 'choose', 'count'] as const).find((x) => x === a.ask) ?? no('הבקשה מהצוות לא תקינה'))
      const p: Post = { id: ctx.id(), text: ask === 'count' ? text(a.text, 1000) || 'מצבה' : text(a.text, 1000, 'טקסט'), by: me, at: ctx.now }
      if (ask) { p.ask = ask; p.got = ask === 'count' ? { [me]: 0 } : {} } // whoever counts is there
      if (ask === 'read' && a.did === true) p.did = true
      if (ask === 'choose' && a.one === true) {
        const hours = (Array.isArray(a.options) ? a.options : []).map(time)
        if (hours.length < 2) no('צריך לפחות שני תורים')
        if (hours.length > TURNS) no(`אפשר עד ${TURNS} תורים`)
        if (new Set(hours).size !== hours.length) no('יש שני תורים באותה שעה')
        const day = date(a.day)
        if (day < today) no('היום של התורים כבר עבר')
        Object.assign(p, { one: true, day, options: hours })
      } else if (ask === 'choose') {
        const options = (Array.isArray(a.options) ? a.options : []).map((x) => text(x, ANSWER)).filter(Boolean)
        if (options.length < 2) no('צריך לפחות שתי תשובות')
        if (options.length > ANSWERS) no(`אפשר עד ${ANSWERS} תשובות`)
        if (new Set(options).size !== options.length) no('יש שתי תשובות זהות')
        p.options = options
        if (a.many === true) p.many = true
      }
      if (ask && !p.one && a.until) p.until = nextAt(time(a.until), ctx.now)
      const list = key ? s.spaces[key]!.posts : s.posts
      list.unshift(p); list.splice(LIMITS.posts); out.id = p.id
      const from = key ? `מ${naatName(s, key)}` : isMamash(s, me) ? 'מהממ״ש' : 'לצוות'
      out.push.push({
        // What the ממ״ש writes takes the place of the group's messages: it reaches everyone who has notifications on.
        to: everyone(), kind: key && ask !== 'count' ? 'posts' : 'always',
        title: (ask === 'count' ? 'מצבה' : p.one ? `תורים ${from}` : ask === 'choose' ? `${isPoll(p) ? 'סקר' : 'שאלה'} ${from}` : key ? naatName(s, key) : `עדכון ${from}`) + (p.until ? ` · עד ${timeOf(clock(p.until).minutes)}` : ''),
        body: ask === 'count' && p.text === 'מצבה' ? 'נכנסים ולוחצים "נמצא"' : brief(p.text), go: `post-${p.id}`, tag: `post-${p.id}`,
      })
      break
    }
    case 'post.answer': {
      const { p, key } = post(a.id)
      if (!p.ask) no('העדכון הזה לא מחכה לתשובה')
      // In a count, whoever runs it can mark someone who stands there without a phone.
      const who = a.member === undefined || a.member === me ? me : p.ask === 'count' && runsPost(s, me, p, key) ? member(a.member).id : denied()
      const got = (p.got ??= {}), turn = turnNow(p)
      // Where several may be chosen they come together, and none of them is no answer. (An older app sends the one.)
      const several = p.many && Array.isArray(a.choice) ? ([...new Set(a.choice)] as number[]) : null
      if (a.choice === null || several?.length === 0) { delete got[who]; delete p.all?.[who] }
      else {
        const picks = several ?? [Number(a.choice)]
        for (const n of picks) if (!Number.isInteger(n) || n < (p.one ? NO_TURN : 0) || n >= optionsOf(p).length) no('התשובה לא קיימת')
        const n = Math.min(...picks)
        if (p.one && n >= 0) {
          if (n < (p.turn ?? 0)) no('התור הזה כבר עבר. אפשר לבחור אחר')
          if (Object.entries(got).some(([id, x]) => x === n && id !== who)) no('התור הזה כבר נתפס. אפשר לבחור אחר', 409)
        }
        got[who] = n
        if (p.many) (p.all ??= {})[who] = picks.sort((x, y) => x - y)
      }
      // Once they have begun, someone who gives up their turn calls the next.
      if (p.turn !== undefined) callTurn(p, turn?.id)
      // The last answer before the hour: its writer hears at once, and not again when the hour comes.
      if (p.until && p.step !== 2 && !p.from && !missing(s, p).length) { p.step = 2; if (p.by !== me) out.push.push(outcome(s, p)) }
      // Everyone sees how many chose each answer. Who has read is on fewer screens.
      if (p.ask !== 'choose') out.tell = [...new Set([me, who, p.by, ...(key ? [s.naats[key]] : []), ...managers(s)])].filter((id): id is Id => !!id)
      break
    }
    case 'post.turn': {
      // `to`: the first turn that is not over. Whoever is in it says so when they finish, and the next is called.
      const { p, key } = post(a.id), n = Number(a.to)
      if (!p.one || !Number.isInteger(n) || n < 0 || n > p.options!.length) no('התור לא קיים')
      const turn = turnNow(p), mine = p.got?.[me]
      const finished = turn?.id === me && n === turn.at + 1, mistaken = mine !== undefined && n === mine && p.turn === mine + 1
      if (!finished && !mistaken && !runsPost(s, me, p, key)) denied()
      const on = n > (p.turn ?? 0)
      p.turn = n
      if (on) callTurn(p, turn?.id)
      break
    }
    case 'post.edit': {
      const { p, key } = post(a.id)
      if (!runsPost(s, me, p, key)) denied()
      if (p.from) { send({ type: 'post.edit', id: p.id, text: text(a.text, 1000, 'טקסט'), ...(a.until !== undefined && { until: a.until ? nextAt(time(a.until), ctx.now) : null }) }); break }
      const words = p.ask === 'count' ? text(a.text, 1000) || 'מצבה' : text(a.text, 1000, 'טקסט')
      if (words !== p.text) { p.text = words; p.edited = ctx.now }
      // Another hour starts its reminder over. Without `until` the hour stays as it is.
      if (p.ask && !p.one && a.until !== undefined) { delete p.step; delete p.until; p.edited = ctx.now; if (a.until) p.until = nextAt(time(a.until), ctx.now) }
      break
    }
    case 'post.remind': {
      const { p, key } = post(a.id)
      if (!followsPost(s, me, p, key)) denied()
      // (A team's ממ״ש reminds only their own people, here.)
      if (p.from && runsPost(s, me, p, key)) {
        if (standing(s, p.id).every((x) => x.n === x.of)) no('כולם כבר ענו')
        if (p.nudged && ctx.now - p.nudged < REMIND_MS) no('כבר נשלחה תזכורת. אפשר שוב בעוד כמה דקות')
        send({ type: 'post.remind', id: p.id })
        break
      }
      const all = missing(s, p).filter((id) => id !== me), to = reached(s, all)
      if (!to.length) no(all.length ? AWAY : 'כולם כבר ענו')
      if (p.reminded && ctx.now - p.reminded < REMIND_MS) no('כבר נשלחה תזכורת. אפשר שוב בעוד כמה דקות')
      p.reminded = ctx.now
      out.push.push({ to, kind: 'always', title: p.ask === 'count' ? 'תזכורת: מצבה' : p.one ? 'תזכורת: לבחור תור' : 'תזכורת: מחכים לתשובה שלך', body: brief(p.text), go: `post-${p.id}`, tag: `post-${p.id}` })
      out.tell = [me]
      break
    }
    case 'post.delete': {
      const { p, key } = post(a.id)
      if (!runsPost(s, me, p, key)) denied()
      if (p.from) { send({ type: 'post.delete', id: p.id }); break }
      if (key) s.spaces[key]!.posts = s.spaces[key]!.posts.filter((x) => x !== p)
      else s.posts = s.posts.filter((x) => x !== p)
      break
    }

    // ----- a נע״ת's own place -----
    case 'tracker.add': {
      const list = space(a.key).trackers
      full(list, 'trackers')
      const names = (Array.isArray(a.metrics) ? a.metrics : []).map((n) => text(n, 24)).filter(Boolean)
      if (!names.length) no('צריך לפחות עמודת מעקב אחת')
      if (names.length > LIMITS.metrics) no(`אפשר עד ${LIMITS.metrics} עמודות`)
      if (new Set(names).size !== names.length) no('יש שתי עמודות באותו שם')
      const t: Tracker = { id: ctx.id(), title: text(a.title, 40, 'שם לטבלה'), kind: a.kind === 'check' ? 'check' : 'number', metrics: names.map((name) => ({ id: ctx.id(), name, ...(a.kind === 'time' && { time: true }) })), values: {} }
      list.push(t); out.id = t.id
      break
    }
    case 'tracker.delete': {
      const t = tracker(a.key, a.id), sp = space(a.key)
      sp.trackers = sp.trackers.filter((x) => x !== t)
      break
    }
    case 'metric.add': {
      const t = tracker(a.key, a.id)
      full(t.metrics, 'metrics')
      const name = text(a.name, 24, 'שם')
      if (t.metrics.some((m) => m.name === name)) no('כבר יש עמודה בשם הזה')
      const m: Metric = { id: ctx.id(), name, ...(typeof a.time === 'boolean' && { time: a.time }) }
      t.metrics.push(m); out.id = m.id
      break
    }
    case 'metric.time': {
      const m = tracker(a.key, a.id).metrics.find((x) => x.id === a.metric) ?? no('העמודה לא נמצאה', 404)
      m.time = a.time === true
      break
    }
    case 'metric.delete': {
      const t = tracker(a.key, a.id)
      if (t.metrics.length === 1) no('זו העמודה האחרונה. אפשר למחוק את כל הטבלה')
      t.metrics = t.metrics.filter((m) => m.id !== a.metric)
      delete t.values[String(a.metric)]
      break
    }
    case 'tracker.set': {
      const t = tracker(a.key, a.id)
      const metric = t.metrics.find((m) => m.id === a.metric) ?? no('העמודה לא נמצאה', 404)
      const who = member(a.member).id, week = Number(a.week)
      if (!Number.isInteger(week) || week < 1 || week > s.team.weeks) no('השבוע לא תקין')
      const row = ((t.values[metric.id] ??= {})[who] ??= {})
      if (a.value === null || a.value === undefined || a.value === '') delete row[week]
      else {
        const n = Number(a.value)
        if (!Number.isFinite(n) || n < 0 || n > 99999) no('הערך לא תקין')
        if (isTime(t, metric) && Math.round(n * 100) % 100 > 59) no('בזמן יש עד 59 שניות')
        row[week] = t.kind === 'check' ? (n ? 1 : 0) : Math.round(n * 100) / 100
        if (t.kind === 'check' && !row[week]) delete row[week]
      }
      break
    }
    default: no('פעולה לא מוכרת')
  }
  return out
}

/** A day as it was before a burst of edits. */
export type DayWas = { events: Event[]; note: string }
export const dayWas = (s: State, day: string): DayWas => ({ events: dayEvents(s.events, day), note: s.notes[day] ?? '' })
const content = (e: Event) => [e.start, e.end, e.title, e.place, e.note].join('\n')
/** Two ways of writing one activity: near each other, with a real word in common. */
const alike = (a: Event, b: Event) => {
  const words = (e: Event) => e.title.split(/[^א-תA-Za-z0-9]+/).filter((w) => w.length > 3)
  return Math.abs(minutesOf(a.start) - minutesOf(b.start)) <= 60 && words(a).some((w) => words(b).includes(w))
}
const howLong = (m: number) => (m === 60 ? 'שעה' : m === 120 ? 'שעתיים' : m % 60 ? (m > 60 ? `${Math.floor(m / 60)}:${pad(m % 60)} שעות` : `${m} דקות`) : `${m / 60} שעות`)

/** What changed in a day, a line for each change. Null when there is more to it than a notification can say. */
export function changes(was: DayWas, is: DayWas): string[] | null {
  // First what stayed, then the same activity with something else about it, and what is left was added or taken off.
  const old = [...was.events], pairs: [Event, Event][] = []
  const match = (rest: Event[], by: (a: Event, b: Event) => boolean, keep: boolean) => rest.filter((e) => {
    const near = old.filter((o) => by(o, e)).sort((a, b) => Math.abs(minutesOf(a.start) - minutesOf(e.start)) - Math.abs(minutesOf(b.start) - minutesOf(e.start)))[0]
    if (!near) return true
    old.splice(old.indexOf(near), 1)
    if (keep) pairs.push([near, e])
    return false
  })
  let rest = match(is.events, (a, b) => content(a) === content(b), false)
  rest = match(rest, (a, b) => a.id === b.id, true)
  rest = match(rest, (a, b) => letters(a.title) !== '' && letters(a.title) === letters(b.title), true)
  rest = match(rest, alike, true)
  rest = match(rest, (a, b) => a.start === b.start, true)
  const lines: [string, string][] = []
  const by = (a: Event, b: Event) => (minutesOf(b.start) - minutesOf(a.start) + 2160) % 1440 - 720
  const moved = pairs.filter(([a, b]) => by(a, b) && content({ ...a, start: '', end: '' }) === content({ ...b, start: '', end: '' }) && by(a, b) === (minutesOf(b.end) - minutesOf(a.end) + 2160) % 1440 - 720)
  const together = moved.length > 2 && moved.every(([a, b]) => by(a, b) === by(...moved[0]!))
  if (together) {
    const [a, b] = moved.sort(([x], [y]) => byStart(x, y))[0]!, m = by(a, b)
    lines.push([a.start, `${m > 0 ? 'הכול נדחה' : 'הכול הוקדם'} ב־${howLong(Math.abs(m))}, מ־${a.start} והלאה`])
  }
  for (const [a, b] of pairs) {
    if (together && moved.some(([x]) => x === a)) continue
    // The same thing written a little differently is no news.
    const news = a.start !== b.start ? `${b.title}: ${b.start} במקום ${a.start}`
      : letters(a.title) !== letters(b.title) && !alike(a, b) ? `${b.start}: ${b.title} במקום ${a.title}`
      : a.place !== b.place && b.place ? `${b.title}: ${b.place}`
      : a.end !== b.end ? (noEnd(b) ? `${b.title}: בלי שעת סיום` : `${b.title}: עד ${b.end}`)
      : a.note !== b.note && b.note ? `${b.title}: ${b.note.split('\n')[0]}` : ''
    if (news) lines.push([b.start, news])
  }
  for (const e of rest) lines.push([e.start, `נוסף: ${e.start} ${e.title}`])
  for (const e of old) lines.push([e.start, `בוטל: ${e.start} ${e.title}`])
  if (was.note !== is.note && is.note) {
    const had = was.note.split('\n'), fresh = is.note.split('\n').filter((l) => l.trim() && !had.includes(l))
    if (fresh.length) lines.push(['99', `דגש: ${fresh[0]}${fresh.length > 1 ? ` (ועוד ${fresh.length - 1})` : ''}`])
  }
  return lines.length > 4 ? null : lines.sort((a, b) => a[0].localeCompare(b[0])).map(([, words]) => (words.length > 90 ? `${words.slice(0, 89)}…` : words))
}

/**
 * One notification for a burst of schedule edits. It says what changed when it is one day and a few things.
 * Null when only past days changed, or when everything came back to what it was.
 */
export function schedulePush(s: State, dates: string[], by: Id[], now: number, before: Record<string, DayWas> = {}): Push | null {
  const { date: today, minutes } = clock(now)
  // What is already over today is no news.
  const ahead = (day: string, d: DayWas): DayWas => ({ ...d, events: d.events.filter((e) => day > today || endOf(e) > minutes) })
  const stood = (day: string) => !!before[day] && JSON.stringify([before[day]!.events.map(content), before[day]!.note]) === JSON.stringify([dayWas(s, day).events.map(content), dayWas(s, day).note])
  const days = [...new Set(dates)].filter((d) => d >= today && !stood(d)).sort()
  if (!days.length) return null
  const word = (d: string) => (d === today ? 'היום' : d === addDays(today, 1) ? 'מחר' : `${Number(d.slice(8))}.${Number(d.slice(5, 7))}`)
  const day = days[0]!, was = before[day] && ahead(day, before[day]!), is = ahead(day, dayWas(s, day))
  const { next } = nowAndNext(s.events, today, minutes)
  let title = 'הלוז עודכן', body = `השתנה הלוז של ${days.map(word).slice(0, 3).join(', ')}`
  if (day === today && next) body += `\nהבא בתור: ${next.start} ${next.title}`
  if (days.length === 1 && was) {
    const first = is.events[0], lines = changes(was, is)
    if (!before[day]!.events.length && first) { title = `הלוז של ${word(day)} מוכן`; body = `${day === today ? 'הבא בתור' : 'מתחילים'}: ${first.start} ${first.title}${is.note ? '\nיש גם דגשים ליום' : ''}` }
    else if (!is.events.length && before[day]!.events.length && !dayWas(s, day).events.length) { title = `הלוז של ${word(day)} נמחק`; body = 'כשיהיה לוז חדש תגיע התראה' }
    else {
      title = `הלוז של ${word(day)} השתנה`
      if (lines?.length) body = lines.join('\n')
      else if (day !== today && first) body = `מתחילים: ${first.start} ${first.title}`
      else body = next ? `הבא בתור: ${next.start} ${next.title}` : 'כדאי להיכנס ולראות'
    }
  }
  // Alone, an editor needs no news of their own edit; two editors do of each other's.
  const skip = by.length === 1 ? by[0] : null
  const to = s.members.filter((m) => m.id !== skip && inApp(m)).map((m) => m.id)
  return to.length ? { to, kind: 'schedule', title, body, go: `schedule-${day}`, tag: 'schedule' } : null
}

export const wants = (s: State, id: Id, kind: Push['kind']) => kind === 'always' || !!s.members.find((m) => m.id === id)?.prefs[kind]
