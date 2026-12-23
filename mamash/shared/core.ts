// The rules of ממ״ש קל: what the team's state looks like, who may change what, what each person
// may see and who gets told. No I/O here: the server (server/worker.ts) runs it for real, and the
// app runs the same code in the browser for its demo.

export type Id = string
export type NaatKey = 'pt' | 'nav' | 'range' | 'infosec' | 'education' | 'safety' | 'logistics'
export type Prefs = { schedule: boolean; tasks: boolean; posts: boolean }

/** `at`: when they joined. The first members have none, and count as there from the start. */
export type Member = { id: Id; name: string; phone: string; admin?: boolean; at?: number; prefs: Prefs }
export type Area = { id: Id; name: string }
export type Event = { id: Id; date: string; start: string; end: string; title: string; place: string; note: string }
export type Task = {
  id: Id; title: string; note: string; area: Id | null; naat: NaatKey | null; who: Id[]
  due: string | null; done: boolean; doneBy: Id | null; doneAt: number | null; by: Id; at: number
}
/** `time`: minutes and seconds. When nobody chose, a run is a time (see `isTime`). */
export type Metric = { id: Id; name: string; time?: boolean }
/** values[metric][member][week] */
export type Values = Record<Id, Record<Id, Record<string, number>>>
export type Tracker = { id: Id; title: string; kind: 'number' | 'check'; metrics: Metric[]; values: Values }
/** What an update asks of everyone: to say they read it, to choose an answer, or to be counted (מצבה). */
export type Ask = 'read' | 'choose' | 'count'
/** An update from the ממ״ש or from a נע״ת. `got`: who answered, and which of the answers. Without `ask` it only tells. */
export type Post = { id: Id; text: string; by: Id; at: number; ask?: Ask; options?: string[]; got?: Record<Id, number>; reminded?: number }
export type Space = { trackers: Tracker[]; posts: Post[] }
export type MedicDay = { who: Id[] }

export type State = {
  v: 1
  team: { name: string; courseStart: string; weeks: number }
  members: Member[]
  mamash: { id: Id; since: number }
  history: { id: Id; from: number; to: number }[]
  naats: Record<NaatKey, Id | null>
  areas: Area[]
  events: Event[]
  tasks: Task[]
  medic: Record<string, MedicDay>
  /** The ממ״ש's updates. Those of a נע״ת are in its space. */
  posts: Post[]
  spaces: Record<NaatKey, Space>
}

/**
 * An update as one person sees it. `waits`: it waits for their answer. `counts`: how many chose each answer.
 * Who answered what (`got`) and who has not yet (`missing`) reach only its writer and whoever runs it.
 */
export type Update = Omit<Post, 'reminded'> & { waits?: boolean; mine?: number; counts?: number[]; missing?: Id[] }
/** What one person sees. Names in the medic list reach only the ממ״ש. */
export type View = Omit<State, 'medic' | 'members' | 'posts' | 'spaces'> & {
  me: Id
  today: string
  members: (Omit<Member, 'prefs' | 'at'> & { prefs?: Prefs })[]
  medic: Record<string, { count: number; mine: boolean; who?: Id[] }>
  posts: Update[]
  spaces: Record<NaatKey, { trackers: Tracker[]; posts: Update[] }>
  /** Who gets no notifications on any phone. The server knows, and tells only the ממ״ש. */
  quiet?: Id[]
}

export type Push = { to: Id[]; kind: keyof Prefs | 'always'; title: string; body: string; go: string; tag: string }
export type Ctx = { now: number; id: () => Id }
/** `tell`: whose screens the change is on, when it is not everyone's. */
export type Result = { state: State; push: Push[]; schedule: string[]; revoke: Id[]; id?: Id; tell?: Id[] }

export const NAATS: { key: NaatKey; name: string }[] = [
  { key: 'pt', name: 'א״ג' },
  { key: 'nav', name: 'ניווטים' },
  { key: 'range', name: 'רובאות' },
  { key: 'infosec', name: 'אבטחת מידע' },
  { key: 'education', name: 'חינוך ופיקוד' },
  { key: 'safety', name: 'בטיחות' },
  { key: 'logistics', name: 'לוגיסטיקה' },
]
export const naatName = (key: NaatKey) => `נע״ת ${NAATS.find((n) => n.key === key)!.name}`
export const MEDICAL = 'medical'
export const TZ = 'Asia/Jerusalem'

export class AppError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}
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
/** The course week a date falls in, from 1; kept inside the course. */
export function weekOf(team: State['team'], date: string) {
  return Math.min(team.weeks, Math.max(1, Math.floor(daysBetween(team.courseStart, date) / 7) + 1))
}

// ---------- Reading the schedule ----------

export const byStart = (a: Event, b: Event) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.id.localeCompare(b.id)
export const dayEvents = (events: Event[], date: string) => events.filter((e) => e.date === date).sort(byStart)
/** Minutes from the event's own midnight; an end at or before the start is on the next day. */
export const endOf = (e: Event) => { const s = minutesOf(e.start), t = minutesOf(e.end); return t <= s ? t + 1440 : t }

export function nowAndNext(events: Event[], date: string, minutes: number) {
  const late = dayEvents(events, addDays(date, -1)).filter((e) => endOf(e) - 1440 > minutes)
  const today = dayEvents(events, date)
  const running = today.filter((e) => minutesOf(e.start) <= minutes && endOf(e) > minutes)
  const now = running[running.length - 1] ?? late[late.length - 1] ?? null
  const next = today.find((e) => minutesOf(e.start) > minutes) ?? null
  const left = now ? endOf(now) - (now.date === date ? 0 : 1440) - minutes : 0
  return { now, next, left, until: next ? minutesOf(next.start) - minutes : 0 }
}

// ---------- Who may do what ----------

type Reads = Pick<State, 'mamash' | 'naats'> & { members: { id: Id; admin?: boolean }[] }
export const isMamash = (s: Reads, id: Id) => s.mamash.id === id
/** The ממ״ש, and the permanent administrator who can fix things. */
export const isManager = (s: Reads, id: Id) => isMamash(s, id) || !!s.members.find((m) => m.id === id)?.admin
export const managers = (s: Reads) => s.members.map((m) => m.id).filter((id) => isManager(s, id))
export const runsNaat = (s: Reads, id: Id, key: NaatKey) => s.naats[key] === id || isManager(s, id)
/** Its writer, and whoever runs the place it was written from: a נע״ת, or with no key the ממ״ש's own. */
export const runsPost = (s: Reads, id: Id, p: { by: Id }, key: NaatKey | null) => p.by === id || (key ? runsNaat(s, id, key) : isManager(s, id))
export const canEditTask = (s: Reads, id: Id, t: { naat: NaatKey | null }) => isManager(s, id) || (!!t.naat && s.naats[t.naat] === id)
export const canTick = (s: Reads, id: Id, t: Pick<Task, 'naat' | 'who'>) => canEditTask(s, id, t) || t.who.length === 0 || t.who.includes(id)

// ---------- Updates ----------

export const optionsOf = (p: Pick<Post, 'ask' | 'options'>) => (p.ask === 'count' ? ['נמצא', 'לא נמצא'] : p.ask === 'choose' ? (p.options ?? []) : p.ask === 'read' ? ['קראתי'] : [])
/** Who led the team at that moment: an update keeps saying it came from the ממ״ש after the title has moved on. */
export const mamashAt = (s: Pick<State, 'mamash' | 'history'>, at: number) => (at >= s.mamash.since ? s.mamash.id : (s.history.find((h) => h.from <= at && at < h.to)?.id ?? null))
const WEEK_MS = 7 * 86_400_000
/** Everyone but its writer, as the team was when it went out. */
const asked = (s: State, p: Post) => (p.ask ? s.members.filter((m) => m.id !== p.by && (m.at ?? 0) <= p.at).map((m) => m.id) : [])
const missing = (s: State, p: Post) => asked(s, p).filter((id) => p.got?.[id] === undefined)
/** After a week it no longer asks for attention. It can still be answered. */
const waits = (s: State, p: Post, me: Id, now: number) => now - p.at < WEEK_MS && missing(s, p).includes(me)
const lists = (s: State) => [s.posts, ...NAATS.map((n) => s.spaces[n.key].posts)]
/** How many updates wait for this person: the number on the app's icon. */
export const waiting = (s: State, me: Id, now: number) => lists(s).flat().filter((p) => waits(s, p, me, now)).length

function asSeen(s: State, p: Post, key: NaatKey | null, me: Id, now: number): Update {
  const { got, reminded: _, ...rest } = p
  if (!p.ask) return rest
  return {
    ...rest,
    waits: waits(s, p, me, now),
    ...(got?.[me] !== undefined && { mine: got[me] }),
    ...(p.ask === 'choose' && { counts: optionsOf(p).map((_, i) => Object.values(got ?? {}).filter((x) => x === i).length) }),
    ...(runsPost(s, me, p, key) && { got: got ?? {}, missing: missing(s, p) }),
  }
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
  for (const n of NAATS) s.spaces[n.key].posts = kept(s.spaces[n.key].posts)
  return s
}
/** Whether there is anything to forget at the end of the day. */
export const hasPassing = (s: State) => Object.keys(s.medic).length > 0 || lists(s).some((list) => list.some((p) => p.ask === 'count'))
/** A state saved before the ממ״ש had updates of their own. */
export const upgrade = (s: State): State => ({ ...s, posts: s.posts ?? [] })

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

export function create(input: { name: unknown; phone: unknown; courseStart: unknown; weeks: unknown }, ctx: Ctx): State {
  const me = ctx.id()
  const space = (): Space => ({ trackers: [], posts: [] })
  const spaces = Object.fromEntries(NAATS.map((n) => [n.key, space()])) as State['spaces']
  spaces.pt.trackers.push({
    id: ctx.id(), title: 'כוח', kind: 'number', values: {},
    metrics: ['מתח', 'מקבילים', 'טראפ בר'].map((name) => ({ id: ctx.id(), name })),
  })
  return {
    v: 1,
    team: { name: 'צוות 5', courseStart: date(input.courseStart), weeks: weeks(input.weeks) },
    members: [{ id: me, name: text(input.name, 40, 'שם'), phone: phone(input.phone), admin: true, prefs: { ...PREFS } }],
    mamash: { id: me, since: ctx.now },
    history: [],
    naats: Object.fromEntries(NAATS.map((n) => [n.key, null])) as State['naats'],
    areas: [
      { id: MEDICAL, name: 'רפואה' },
      { id: 'logistics', name: 'לוגיסטיקה' },
      { id: 'education', name: 'חינוך ופיקוד' },
      { id: 'general', name: 'מטלות' },
    ],
    events: [], tasks: [], medic: {}, posts: [], spaces,
  }
}
function weeks(value: unknown) {
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= 52 ? n : no('מספר השבועות צריך להיות בין 1 ל־52')
}

export function view(saved: State, me: Id, now: number): View {
  const { date: today } = clock(now)
  const s = forgetPast({ ...saved, medic: { ...saved.medic }, spaces: Object.fromEntries(NAATS.map((n) => [n.key, { ...saved.spaces[n.key] }])) as State['spaces'] }, now)
  const medic: View['medic'] = {}
  for (const [day, m] of Object.entries(s.medic)) medic[day] = { count: m.who.length, mine: m.who.includes(me), ...(isMamash(s, me) && { who: m.who }) }
  const see = (list: Post[], key: NaatKey | null) => list.map((p) => asSeen(s, p, key, me, now))
  return {
    ...s, me, today, medic,
    members: s.members.map(({ prefs, at: _, ...m }) => (m.id === me ? { ...m, prefs } : m)),
    posts: see(s.posts, null),
    spaces: Object.fromEntries(NAATS.map((n) => [n.key, { trackers: s.spaces[n.key].trackers, posts: see(s.spaces[n.key].posts, n.key) }])) as View['spaces'],
  }
}

/** What the sign-up page may know before anyone has signed up: which נע״תים are still free. No names. */
export const freeNaats = (s: State) => NAATS.filter((n) => !s.naats[n.key]).map((n) => n.key)

/** Someone signs up by the team's link: their name, phone and the one נע״ת that is theirs, if any. */
export function join(before: State, input: { name: unknown; phone: unknown; naat?: unknown }, ctx: Ctx): Result {
  const s: State = structuredClone(before)
  if (s.members.length >= LIMITS.members) no('הצוות מלא. דברו עם הממ״ש')
  const m: Member = { id: ctx.id(), name: text(input.name, 40, 'שם'), phone: phone(input.phone), at: ctx.now, prefs: { ...PREFS } }
  // Never lets the link's holder in as someone who is already there.
  if (s.members.some((x) => x.phone === m.phone)) no('המספר הזה כבר רשום בצוות. בקשו מהממ״ש קישור אישי', 409)
  const key = input.naat ? (NAATS.find((n) => n.key === input.naat)?.key ?? no('הנע״ת לא קיים', 404)) : null
  if (key) {
    if (s.naats[key]) no(`${naatName(key)} כבר תפוס. אפשר לבחור אחר, או לדבר עם הממ״ש`, 409)
    s.naats[key] = m.id
  }
  s.members.push(m)
  const push: Push[] = [{ to: managers(s), kind: 'always', title: 'הצטרפות לצוות', body: key ? `${m.name} · ${naatName(key)}` : m.name, go: 'team', tag: `join-${m.id}` }]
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
const LIMITS = { members: 60, events: 4000, tasks: 1500, areas: 20, trackers: 12, metrics: 12, posts: 100 }
export const ANSWERS = 6
const REMIND_MS = 10 * 60_000

/** Runs one action for one person. Returns a new state; the one passed in is never changed. */
export function act(before: State, me: Id, a: Action, ctx: Ctx): Result {
  const s: State = structuredClone(before)
  const out: Result = { state: s, push: [], schedule: [], revoke: [] }
  const actor = s.members.find((m) => m.id === me) ?? no('הגישה שלך בוטלה', 401)
  const { date: today } = clock(ctx.now)
  forgetPast(s, ctx.now)

  const manager = () => { if (!isManager(s, me)) denied() }
  const member = (id: unknown) => s.members.find((m) => m.id === id) ?? no('האדם לא נמצא בצוות', 404)
  const everyone = () => s.members.map((m) => m.id).filter((id) => id !== me)
  const naatKey = (key: unknown) => NAATS.find((n) => n.key === key)?.key ?? no('הנע״ת לא קיים', 404)
  const space = (key: unknown) => { const k = naatKey(key); if (!runsNaat(s, me, k)) denied(); return s.spaces[k] }
  const tracker = (key: unknown, id: unknown) => space(key).trackers.find((t) => t.id === id) ?? no('הטבלה לא נמצאה', 404)
  const task = (id: unknown) => s.tasks.find((t) => t.id === id) ?? no('המשימה כבר לא קיימת', 404)
  const event = (id: unknown) => s.events.find((e) => e.id === id) ?? no('הפעילות כבר לא קיימת בלוז', 404)
  const post = (id: unknown) => {
    for (const key of [null, ...NAATS.map((n) => n.key)]) {
      const p = (key ? s.spaces[key].posts : s.posts).find((x) => x.id === id)
      if (p) return { p, key }
    }
    return no('העדכון כבר לא קיים', 404)
  }
  const short = (words: string) => (words.length > 140 ? `${words.slice(0, 139)}…` : words)
  const full = (list: unknown[], key: keyof typeof LIMITS) => { if (list.length >= LIMITS[key]) no('הגעתם למספר המרבי') }

  const eventOf = (x: Record<string, unknown>, day: unknown) => ({
    date: date(day), start: time(x.start), end: time(x.end), title: text(x.title, 80, 'שם לפעילות'), place: text(x.place, 60), note: text(x.note, 500),
  })
  const eventFields = () => eventOf(a, a.date)
  const taskFields = () => {
    const area = a.area ? (s.areas.find((x) => x.id === a.area)?.id ?? no('התחום לא קיים', 404)) : null
    const who = Array.isArray(a.who) ? [...new Set(a.who.map((id) => member(id).id))] : []
    return { title: text(a.title, 120, 'שם למשימה'), note: text(a.note, 1000), area, naat: a.naat ? naatKey(a.naat) : null, who, due: a.due ? date(a.due) : null }
  }
  const dueText = (t: Task) => (t.due ? ` · עד ${t.due === today ? 'היום' : t.due === addDays(today, 1) ? 'מחר' : `${Number(t.due.slice(8))}.${Number(t.due.slice(5, 7))}`}` : '')
  const tellTask = (t: Task, to: Id[]) => {
    const list = to.filter((id) => id !== me)
    if (list.length) out.push.push({ to: list, kind: 'tasks', title: 'משימה חדשה', body: t.title + dueText(t), go: 'tasks', tag: `task-${t.id}` })
  }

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
      const gone = s.events.filter((e) => !day || e.date === day)
      if (!gone.length) no('הלוז כבר ריק')
      s.events = s.events.filter((e) => !gone.includes(e))
      for (const d of new Set(gone.map((e) => e.date))) out.schedule.push(d)
      break
    }
    case 'event.restore': {
      // Takes a clearing back: every event returns to its own day.
      manager()
      const list = Array.isArray(a.list) ? a.list : []
      if (!list.length) no('אין מה להחזיר')
      if (s.events.length + list.length > LIMITS.events) no('הגעתם למספר המרבי')
      const back = list.map((x) => ({ id: ctx.id(), ...eventOf(x && typeof x === 'object' ? x : {}, x?.date) }))
      s.events.push(...back)
      for (const d of new Set(back.map((e) => e.date))) out.schedule.push(d)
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
      full(s.tasks, 'tasks')
      const t: Task = { id: ctx.id(), ...taskFields(), done: false, doneBy: null, doneAt: null, by: me, at: ctx.now }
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
      if (!canEditTask(s, me, next)) denied()
      Object.assign(t, next)
      if (!t.done && !open) tellTask(t, t.who.filter((id) => !had.has(id)))
      break
    }
    case 'task.tick': {
      const t = task(a.id)
      if (!canTick(s, me, t)) denied()
      t.done = a.done === true
      t.doneBy = t.done ? me : null
      t.doneAt = t.done ? ctx.now : null
      break
    }
    case 'task.delete': {
      const t = task(a.id)
      if (!canEditTask(s, me, t)) denied()
      s.tasks = s.tasks.filter((x) => x !== t)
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

    // ----- medic parade -----
    case 'medic.join':
    case 'medic.leave': {
      const day = date(a.date)
      if (day < today || day > addDays(today, 7)) no('אפשר להירשם מהיום ועד שבוע קדימה')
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
      manager(); full(s.members, 'members')
      const m: Member = { id: ctx.id(), name: text(a.name, 40, 'שם'), phone: phone(a.phone), at: ctx.now, prefs: { ...PREFS } }
      if (s.members.some((x) => x.phone === m.phone)) no('כבר יש בצוות אדם עם המספר הזה')
      s.members.push(m); out.id = m.id
      break
    }
    case 'member.update': {
      const m = member(a.id)
      if (m.id !== me) { manager(); if (m.admin) denied() }
      const next = phone(a.phone)
      if (s.members.some((x) => x !== m && x.phone === next)) no('כבר יש בצוות אדם עם המספר הזה')
      m.name = text(a.name, 40, 'שם'); m.phone = next
      break
    }
    case 'member.remove': {
      manager()
      const m = member(a.id)
      if (m.admin) no('אי אפשר להסיר את מנהל האפליקציה')
      if (isMamash(s, m.id)) no('קודם מעבירים את תפקיד הממ״ש לאדם אחר')
      s.members = s.members.filter((x) => x !== m)
      for (const n of NAATS) if (s.naats[n.key] === m.id) s.naats[n.key] = null
      // A task that was only theirs goes back to the ממ״ש instead of opening to everyone.
      for (const t of s.tasks) if (t.who.includes(m.id)) { t.who = t.who.filter((id) => id !== m.id); if (!t.who.length) t.who = [s.mamash.id] }
      for (const d of Object.values(s.medic)) d.who = d.who.filter((id) => id !== m.id)
      for (const n of NAATS) for (const t of s.spaces[n.key].trackers) for (const v of Object.values(t.values)) delete v[m.id]
      for (const p of lists(s).flat()) if (p.got) delete p.got[m.id]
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
      const m = member(a.id)
      if (isMamash(s, m.id)) no(`${m.name} כבר הממ״ש`)
      s.history.push({ id: s.mamash.id, from: s.mamash.since, to: ctx.now })
      s.mamash = { id: m.id, since: ctx.now }
      out.push.push({ to: s.members.map((x) => x.id).filter((id) => id !== me && id !== m.id), kind: 'always', title: 'ממ״ש חדש לצוות', body: `הממ״ש מעכשיו: ${m.name}`, go: 'team', tag: 'mamash' })
      if (m.id !== me) out.push.push({ to: [m.id], kind: 'always', title: 'התפקיד אצלך', body: 'מעכשיו הלוז והמשימות של הצוות בניהולך', go: 'schedule', tag: 'mamash' })
      break
    }
    case 'naat.assign': {
      manager()
      const key = naatKey(a.key), id = a.id ? member(a.id).id : null
      if (s.naats[key] === id) break
      // One נע״ת for each person: a new one takes the place of the one they had.
      if (id) for (const n of NAATS) if (s.naats[n.key] === id) s.naats[n.key] = null
      s.naats[key] = id
      if (id && id !== me) out.push.push({ to: [id], kind: 'always', title: 'נע״ת חדש אצלך', body: naatName(key), go: `naat-${key}`, tag: `naat-${key}` })
      break
    }
    case 'team.update': {
      manager()
      s.team.courseStart = date(a.courseStart); s.team.weeks = weeks(a.weeks)
      break
    }

    // ----- updates -----
    case 'post.add': {
      // Without a נע״ת it is the ממ״ש who speaks.
      const key = a.key ? naatKey(a.key) : null
      if (key ? !runsNaat(s, me, key) : !isManager(s, me)) denied()
      const ask = a.ask === undefined ? undefined : ((['read', 'choose', 'count'] as const).find((x) => x === a.ask) ?? no('הבקשה מהצוות לא תקינה'))
      const p: Post = { id: ctx.id(), text: ask === 'count' ? text(a.text, 1000) || 'מצבה' : text(a.text, 1000, 'טקסט'), by: me, at: ctx.now }
      if (ask) { p.ask = ask; p.got = ask === 'count' ? { [me]: 0 } : {} } // whoever counts is there
      if (ask === 'choose') {
        const options = (Array.isArray(a.options) ? a.options : []).map((x) => text(x, 24)).filter(Boolean)
        if (options.length < 2) no('צריך לפחות שתי תשובות')
        if (options.length > ANSWERS) no(`אפשר עד ${ANSWERS} תשובות`)
        if (new Set(options).size !== options.length) no('יש שתי תשובות זהות')
        p.options = options
      }
      const list = key ? s.spaces[key].posts : s.posts
      list.unshift(p); list.splice(LIMITS.posts); out.id = p.id
      const from = key ? `מ${naatName(key)}` : isMamash(s, me) ? 'מהממ״ש' : 'לצוות'
      out.push.push({
        // What the ממ״ש writes takes the place of the group's messages: it reaches everyone who has notifications on.
        to: everyone(), kind: key && ask !== 'count' ? 'posts' : 'always',
        title: ask === 'count' ? 'מצבה' : ask === 'choose' ? `שאלה ${from}` : key ? naatName(key) : `עדכון ${from}`,
        body: ask === 'count' && p.text === 'מצבה' ? 'נכנסים ולוחצים "נמצא"' : short(p.text), go: `post-${p.id}`, tag: `post-${p.id}`,
      })
      break
    }
    case 'post.answer': {
      const { p, key } = post(a.id)
      if (!p.ask) no('העדכון הזה לא מחכה לתשובה')
      // In a count, whoever runs it can mark someone who stands there without a phone.
      const who = a.member === undefined || a.member === me ? me : p.ask === 'count' && runsPost(s, me, p, key) ? member(a.member).id : denied()
      const got = (p.got ??= {})
      if (a.choice === null) delete got[who]
      else {
        const n = Number(a.choice)
        if (!Number.isInteger(n) || n < 0 || n >= optionsOf(p).length) no('התשובה לא קיימת')
        got[who] = n
      }
      // Everyone sees how many chose each answer. Who has read is on fewer screens.
      if (p.ask !== 'choose') out.tell = [...new Set([me, who, p.by, ...(key ? [s.naats[key]] : []), ...managers(s)])].filter((id): id is Id => !!id)
      break
    }
    case 'post.remind': {
      const { p, key } = post(a.id)
      if (!runsPost(s, me, p, key)) denied()
      const to = missing(s, p).filter((id) => id !== me)
      if (!to.length) no('כולם כבר ענו')
      if (p.reminded && ctx.now - p.reminded < REMIND_MS) no('כבר נשלחה תזכורת. אפשר שוב בעוד כמה דקות')
      p.reminded = ctx.now
      out.push.push({ to, kind: 'always', title: p.ask === 'count' ? 'תזכורת: מצבה' : 'תזכורת: מחכים לתשובה שלך', body: short(p.text), go: `post-${p.id}`, tag: `post-${p.id}` })
      out.tell = [me]
      break
    }
    case 'post.delete': {
      const { p, key } = post(a.id)
      if (!runsPost(s, me, p, key)) denied()
      if (key) s.spaces[key].posts = s.spaces[key].posts.filter((x) => x !== p)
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

/** One notification for a burst of schedule edits. Null when only past days changed. */
export function schedulePush(s: State, dates: string[], by: Id[], now: number): Push | null {
  const { date: today, minutes } = clock(now)
  const days = [...new Set(dates)].filter((d) => d >= today).sort()
  if (!days.length) return null
  const names = days.map((d) => (d === today ? 'היום' : d === addDays(today, 1) ? 'מחר' : `${Number(d.slice(8))}.${Number(d.slice(5, 7))}`))
  let body = `השתנה הלוז של ${names.slice(0, 3).join(', ')}`
  if (days[0] === today) {
    const { next } = nowAndNext(s.events, today, minutes)
    if (next) body += `\nהבא בתור: ${next.start} ${next.title}`
  }
  // Alone, an editor needs no news of their own edit; two editors do of each other's.
  const skip = by.length === 1 ? by[0] : null
  const to = s.members.map((m) => m.id).filter((id) => id !== skip)
  return to.length ? { to, kind: 'schedule', title: 'הלוז עודכן', body, go: `schedule-${days[0]}`, tag: 'schedule' } : null
}

export const wants = (s: State, id: Id, kind: Push['kind']) => kind === 'always' || !!s.members.find((m) => m.id === id)?.prefs[kind]
