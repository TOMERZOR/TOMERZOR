import { act as run, addDays, AppError, boardOf, clock, GUEST, create, isManager, HOME, isWide, KNOWLEDGE, NAATS, timeOf, view as viewOf, type Action, type Board, type Id, type NaatKey, type Post, type Report, type State, type Title, type View, type Wish } from '../../shared/core.ts'
import { forTeam, hear, newCourse, reportOf, runErrand, take, TEAMS, type Candidate } from '../../shared/course.ts'
import { FIRST, NAME, NUMBER } from './which'

export type Reply = { view: View | null; id?: Id }
export type Backend = {
  demo: boolean
  /** By a link to the exams alone: whoever holds it is not one of the team, and nothing of it is kept on the phone. `first`: what it shows until it has asked by itself. */
  guest?: { first: View }
  /** Names whose view this is, for the copy kept on the phone. */
  key: string
  load(): Promise<View>
  act(a: Action): Promise<Reply>
  link(id: Id): Promise<string>
  /** The team's sign-up link and until when it is open. */
  invite(): Promise<{ link: string; until: number }>
  inviteOff(): Promise<void>
  /** In the other teams, for whoever chooses the נע״תים מסלוליים. */
  people(): Promise<Candidate[]>
  pairCode(): Promise<string>
  pushKey(): Promise<string>
  push(path: 'on' | 'off' | 'test', body: object): Promise<void>
  /** Calls back on every change made elsewhere. Returns how to stop. */
  watch(changed: () => void): () => void
}

const SERVER: string = import.meta.env.VITE_API ?? 'https://mamash-api.moffy-app.workers.dev'
/** Every team has its own place on the server. */
const API = SERVER + (FIRST ? '' : `/t/${NUMBER}`)
export const DEMO = import.meta.env.MODE === 'demo' || new URLSearchParams(location.search).has('demo')

export const OFFLINE = 'אין חיבור לשרת. בדקו את האינטרנט ונסו שוב'
export class Offline extends Error {}
export class Refused extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

async function call(path: string, token?: string, body?: object) {
  let res: Response
  try {
    // (Which app this is: an older one is not shown what it has never heard of.)
    res = await fetch(`${API}${path}?v=6`, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    })
  } catch { throw new Offline(OFFLINE) }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Refused(data.error ?? 'משהו השתבש. נסו שוב', res.status)
  return data
}

/** Where a team's picture is. One that is only just being chosen, and the demo's, is in its own name. */
export const emblemUrl = (emblem: string) => (emblem.startsWith('data:') ? emblem : `${API}/emblem/${emblem}`)
export const setup = async (body: object): Promise<string> => (await call('/setup', undefined, body)).token
export const pair = async (code: string): Promise<string> => (await call('/pair', undefined, { code })).token
export const joinInfo = (key: string): Promise<{ free: NaatKey[]; own?: Title[]; team?: { name: string; emblem?: string } }> => call('/join/info', undefined, { key })
export const join = async (body: object): Promise<string> => (await call('/join', undefined, body)).token
const joinLink = (key: string) => `${location.origin}${location.pathname}#join=${key}`
export const personalLink = (token: string) => `${location.origin}${location.pathname}#k=${token}`

/** The open line to the server, which says when there is something new. `hello`: by what one comes in. */
function follow(hello: object, changed: () => void) {
  let ws: WebSocket | null = null, stopped = false, wait = 1000, retry = 0, beat = 0, ready = false
  const open = () => {
    if (stopped || document.hidden || (ws && ws.readyState <= 1)) return
    const socket = (ws = new WebSocket(`${API.replace(/^http/, 'ws')}/ws`))
    socket.onopen = () => socket.send(JSON.stringify(hello))
    socket.onmessage = (e) => {
      if (e.data === '{"t":"ready"}') {
        wait = 1000
        if (ready) changed() // back after a break: something may have been missed
        ready = true
      } else if (e.data !== 'pong') changed()
    }
    socket.onclose = (e) => {
      if (ws === socket) ws = null
      if (e.code === 4001) return changed() // access was taken away; loading will say so
      clearTimeout(retry)
      retry = window.setTimeout(open, wait)
      wait = Math.min(wait * 2, 30000)
    }
  }
  const seen = () => { if (!document.hidden) { changed(); wait = 1000; open() } }
  const online = () => { changed(); wait = 1000; open() }
  document.addEventListener('visibilitychange', seen)
  window.addEventListener('online', online)
  beat = window.setInterval(() => { if (ws?.readyState === 1) ws.send('ping') }, 45000)
  open()
  return () => {
    stopped = true
    clearInterval(beat); clearTimeout(retry)
    document.removeEventListener('visibilitychange', seen)
    window.removeEventListener('online', online)
    ws?.close()
  }
}

export function server(token: string): Backend {
  return {
    demo: false,
    key: token,
    load: async () => (await call('/state', token)).view,
    // (A picture is too large for the others' road, and is not the rules' business.)
    act: (a) => (a.type === 'team.emblem' ? call('/emblem', token, { image: a.image }) : a.type === 'board.on' ? call('/board', token, { grades: a.grades, edit: a.edit }) : a.type === 'board.off' ? call('/board/off', token, {}) : call('/act', token, a)),
    link: async (id) => personalLink((await call('/link', token, { id })).token),
    invite: async () => { const { key, until } = await call('/invite', token, {}); return { link: joinLink(key), until } },
    inviteOff: async () => { await call('/invite/off', token, {}) },
    people: async () => (await call('/people', token, {})).people,
    pairCode: async () => (await call('/pair/new', token, {})).code,
    pushKey: async () => (await call('/push/key', token)).key,
    push: async (path, body) => { await call(`/push/${path}`, token, body) },
    watch: (changed) => follow({ token }, changed),
  }
}

/** What the link to the exams shows, and when it last changed. */
export type Seen = { board: Board; at?: number }
/** (The demo's own says by its name what it may: there is no server that knows.) */
const DEMO_GRADES = 'demo-grades', DEMO_EDIT = 'demo-edit'
export const watching = (key: string): { load(): Promise<Seen>; act(a: Action): Promise<Seen & { id?: Id }>; watch(changed: () => void): () => void } => {
  if (!DEMO) return { load: () => call('/board/see', undefined, { key }), act: (action) => call('/board/act', undefined, { key, action }), watch: (changed) => follow({ board: key }, changed) }
  const load = async () => ({ board: boardOf(await demo().load(), { grades: key === DEMO_GRADES, edit: key === DEMO_EDIT }) })
  return { load, act: async (a) => { const id = await demoGuest(a); return { ...(await load()), id } }, watch: () => () => {} }
}
export const boardLink = (key: string, { grades, edit }: { grades: boolean; edit?: boolean }) => `${location.origin}${location.pathname}${DEMO ? '?demo' : ''}#see=${DEMO ? (edit ? DEMO_EDIT : grades ? DEMO_GRADES : key) : key}`

/** The team as far as a link that writes knows it: names and exams. Whoever holds it runs them all, and is not among the names. */
const guestView = (b: Board): View => ({
  v: 1, me: GUEST, today: clock(Date.now()).date, leads: false, team: { ...b.team, courseStart: '', weeks: 0 }, mamash: { id: GUEST, since: 0 }, history: [], naats: {}, own: [], wide: [], dispatches: [],
  areas: [], events: [], notes: {}, tasks: [], medic: {}, posts: [], spaces: {},
  // (Only that there is a number is known, not the number.)
  members: b.members.map(({ id, name, app }) => ({ id, name, phone: app ? '-' : '' })),
  exams: b.exams.map((e) => ({ ...e, naat: null, by: '' })),
})
/** Writing by a link, through the same screens as the team's. `seen`: hears of everything that comes, `over` when the link is closed. */
export function byLink(key: string, start: Board, seen: (s: Seen) => void): Backend {
  const link = watching(key), show = (s: Seen) => { seen(s); return guestView(s.board) }, nope = () => { throw new Refused('זה לא פתוח בקישור הזה', 403) }
  return {
    demo: DEMO, key: '', guest: { first: guestView(start) },
    // (For the screens, a key that opens nothing is one thing, whatever it was a key to.)
    load: async () => { try { return show(await link.load()) } catch (e) { throw e instanceof Refused && e.status === 403 ? new Refused(e.message, 401) : e } },
    act: async (a) => { const r = await link.act(a); return { view: show(r), id: r.id } },
    link: async () => nope(), invite: async () => nope(), inviteOff: async () => nope(), people: async () => nope(), pairCode: async () => nope(), pushKey: async () => nope(), push: async () => nope(),
    watch: (changed) => { const stop = link.watch(changed), id = setInterval(() => { if (!document.hidden) changed() }, 60_000); return () => { stop(); clearInterval(id) } },
  }
}

// ---------- The demo: the same rules, in the browser, with made-up people ----------

const FIRST_NAMES = ['יואב', 'נדב', 'אלון', 'שחר', 'עמית', 'ליאור', 'טל', 'רז', 'ניר', 'אסף', 'עדי', 'גל', 'תום', 'ירדן']
const LAST_NAMES = ['גבע', 'שקד', 'ארז', 'נבו', 'דרור', 'שגיא', 'הראל', 'סלע', 'אורן', 'ברוש', 'כרמל', 'רותם', 'גולן', 'לביא', 'שדה']
const SAID = ['הכול בוצע אצלנו.', 'בוצע. שניים ישלימו עד יום חמישי.', 'כולם חוץ מאחד עם פטור.', 'חצי מהצוות סיים, השאר מחר בבוקר.', 'בוצע. חסר לנו ציוד לשלושה.']
/** One for as long as the page is open: what is written by the link is there when one goes back to the app. */
let played: Backend | undefined, demoGuest: (a: Action) => Promise<Id>
export const demo = (): Backend => (played ??= play())
function play(): Backend {
  let n = 0
  const now = () => Date.now()
  const ctx = () => ({ now: now(), id: () => `d${++n}` })
  const { date: today } = clock(now())
  let s: State = create({ team: NAME, name: 'נועם אלון', phone: '0500000001', courseStart: addDays(today, -21 - new Date(`${today}T12:00:00Z`).getUTCDay()), weeks: 14 }, ctx())
  const me = s.members[0].id
  /** `before`: how many minutes ago it was done. */
  const go = (type: string, rest: object = {}, who = me, before = 0) => {
    const c = ctx(), at = { ...c, now: c.now - before * 60_000 }, r = run(s, who, { type, ...rest }, at)
    // (Whoever is chosen in another team, that team knows by name.)
    if (r.errand?.type === 'title.give' && r.errand.to && r.errand.to.team !== here) { const { to } = r.errand; to.name = crowd[to.team]?.find((x) => x.id === to.id)?.name ?? '' }
    if (r.errand) { course = runErrand(course, here, r.errand, at); learn(who) } else s = r.state
    relay()
    return r.id!
  }
  // The other teams are here only as they are to each other: who is in them, who has a title, what they report, and numbers.
  const here = String(NUMBER), others = TEAMS.filter((t) => t !== here), size = (t: string) => 11 + ((Number(t) * 5) % 4)
  s.course = { ...s.course, here }
  const crowd: Record<string, Candidate[]> = Object.fromEntries(others.map((team, i) => [team, Array.from({ length: size(team) }, (_, j) => ({
    team, id: `${team}-${j}`, name: `${FIRST_NAMES[(i * 5 + j * 3) % FIRST_NAMES.length]} ${LAST_NAMES[(i * 7 + j) % LAST_NAMES.length]}`, ...(NAATS[j] && { naat: NAATS[j].name }),
  }))]))
  const told: Record<string, Report> = Object.fromEntries(others.map((t) => [t, { holds: {}, posts: {}, done: [], under: Object.fromEntries(NAATS.map((x, j) => [`c-${x.key}`, crowd[t]![j]!.name])) }]))
  let course = newCourse()
  const learn = (by?: Id) => { s = take(s, forTeam(course, here), here, ctx(), by).state }
  const relay = () => {
    for (const t of others) {
      const r = told[t]!
      r.holds = Object.fromEntries(course.titles.flatMap((x) => (x.holder?.team === t ? [[x.key, x.holder.name]] : [])))
      r.posts = Object.fromEntries(course.posts.map(({ id, report }) => [id, report ? [Number(course.dispatches.some((d) => d.to === id && d.team === t)), 1] : (r.posts[id] ?? [0, size(t)])]))
      course = hear(course, t, structuredClone(r))
    }
    course = hear(course, here, reportOf(s)); learn()
  }
  const p = ['איתי לוי', 'עומר כהן', 'דניאל פרץ', 'רועי ביטון', 'יונתן מזרחי', 'גיא שלום', 'עידו ברק', 'אורי נחום'].map((name, i) => go('member.add', { name, phone: `050000000${i + 2}` }))
  go('member.add', { names: ['שקד אוחיון'] })
  const naats = [['pt', p[0]], ['nav', p[1]], ['range', p[2]], ['infosec', p[3]], ['education', p[4]], ['safety', p[5]], ['logistics', p[6]]] as const
  for (const [key, id] of naats) go('naat.assign', { key, id })
  const days: [string, string, string, string, string][] = [
    ['05:30', '06:00', 'השכמה וסידור חדרים', 'מגורים', ''], ['06:00', '07:00', 'אימון בוקר', 'מגרש', 'להביא מים'], ['07:15', '08:00', 'ארוחת בוקר', 'חדר אוכל', ''],
    ['08:00', '08:20', 'מסדר בוקר', 'רחבה', ''], ['08:30', '10:00', 'שיעור: תכנון ניווט', 'כיתה 2', 'עט, מפה ומחברת'], ['10:15', '12:15', 'תרגול העברת שיעור', 'כיתה 2', ''],
    ['12:30', '13:30', 'ארוחת צהריים', 'חדר אוכל', ''], ['13:45', '15:45', 'הכנה למטווח', 'רחבה', ''], ['16:00', '17:30', 'אימון כוח', 'מתחם מתח', ''],
    ['18:30', '19:15', 'ארוחת ערב', 'חדר אוכל', ''], ['19:30', '20:30', 'סיכום יום', 'כיתה 2', ''], ['20:30', '22:00', 'שעת ט״ש', '', ''], ['22:30', '05:30', 'שינה', 'מגורים', ''],
  ]
  for (const d of [-1, 0, 1, 2]) for (const [start, end, title, place, note] of d === 2 ? days.slice(0, 7) : days) go('event.add', { date: addDays(today, d), start, end, title, place, note })
  go('day.note', { date: today, text: 'לשיעור באים עם עט ומחברת.\nהחדרים נבדקים אחרי ארוחת הבוקר.' })
  go('day.note', { date: addDays(today, 1), text: 'מסדר הבוקר על מדי א׳.\nמי שחסר לו ציוד פונה עוד היום לנע״ת לוגיסטיקה.' })
  go('crew.add', { name: 'נהגים', who: [p[1], p[4], p[6]] })
  go('task.add', { title: 'להזמין אוטובוס לניווט', area: 'logistics', who: [p[6]], due: today })
  go('task.add', { title: 'לאסוף טפסים למרפאה', area: 'medical', who: [me], due: addDays(today, 1) })
  go('task.add', { title: 'להכין מצגת על ערכי צה״ל', area: 'education', who: [p[4], p[7]], due: addDays(today, 3), note: 'עד 10 דקות, כולל דיון' })
  go('task.add', { title: 'ניקיון כיתה 2', area: 'general', who: [], due: today })
  go('task.add', { title: 'ספירת ציוד מתח', naat: 'pt', who: [p[0]] })
  go('task.tick', { id: go('task.add', { title: 'לעדכן את רשימת הטלפונים', area: 'general', who: [me], due: addDays(today, -1) }), done: true })
  const form = go('task.add', { title: 'להגיש טופס הצהרת בריאות', area: 'medical', who: [], due: addDays(today, 1), each: true })
  for (const id of [p[0], p[1], p[3], p[4], p[6]]) go('task.tick', { id: form, done: true }, id)
  // The way to the end of the course, up to here.
  go('road.set', { courseStart: s.team.courseStart, weeks: s.team.weeks, list: ['שבוע פתיחה', 'שבוע הדרכה', 'שבוע שטח', 'שבוע קשר', 'שבוע מסע'].map((name) => ({ name })) })
  ;[false, true, false, true, false, true, true, false, true, false, true, false, true, true].forEach((home, i) => go('road.week', {
    week: i + 1, name: s.road!.weeks[i]?.name, home, ...([{ sure: true, got: 'סדר יום, כשירות ומבחן פתיחה' }, { sure: true, got: 'העברת שיעור מלאה, כל הצוות' }, { got: 'אוהלים ותנועה בלילה. מסלול שדה נדחה בגלל הגשם' }][i]),
  }))
  // What the ממ״ש keeps for themselves.
  go('memo.add', { text: 'להזכיר לכולם להביא כובע וקרם הגנה לשטח' }, me, 200)
  go('memo.tick', { id: go('memo.add', { text: 'לבדוק מול הרכז מי חסר מחר' }, me, 300), done: true }, me, 30)
  go('memo.add', { text: 'להגיד לאיתי ולעומר להחזיר את המפתחות של כיתה 2', ...(clock(now()).minutes < 1140 ? { day: today, time: '20:00' } : { day: addDays(today, 1), time: '07:00' }) }, me, 60)
  // An exam that has been, with one who needs מועד ב׳, one who needs מועד ג׳, and one who was away. And one that is still ahead.
  const exam = go('exam.add', { title: 'מבחן בטיחות', naat: 'safety', date: addDays(today, -2), pass: 80 }, p[5])
  ;[86, 92, 64, 82, 95, 55, 88, 100].forEach((value, i) => go('exam.mark', { id: exam, member: [me, ...p][i], value }, p[5]))
  go('exam.mark', { id: exam, member: p[4], value: 61, sitting: 'b' }, p[5])
  go('exam.give', { id: exam }, p[5])
  go('exam.add', { title: 'מבחן ניווט עיוני', naat: 'nav', date: addDays(today, 4), pass: 80 }, p[1])
  // And one that everybody is through with.
  const over = go('exam.add', { title: 'מבחן פתיחה', date: addDays(today, -16), pass: 80 }, me, 16 * 1440)
  s.members.forEach((m, i) => go('exam.mark', { id: over, member: m.id, value: [91, 88, 84, 97, 82, 90, 86, 94][i % 8] }, me, 15 * 1440))
  go('exam.give', { id: over }, me, 15 * 1440)
  // What is practical: most have done it, one needs מועד ב׳, and two have not been to it yet.
  const skill = go('exam.add', { title: 'הסמכת קשר', skill: true })
  for (const id of [me, p[0], p[1], p[3], p[5]]) go('exam.mark', { id: skill, member: id, value: true })
  go('exam.mark', { id: skill, member: p[4], value: 'no' })
  for (const id of [p[2], p[5]]) go('medic.join', { date: today }, id)
  const pt = s.spaces.pt.trackers[0]
  s.members.forEach((m, i) => pt.metrics.forEach((metric, j) => [1, 2, 3].forEach((week) => {
    if ((i + week) % 7) go('tracker.set', { key: 'pt', id: pt.id, metric: metric.id, member: m.id, week, value: [8, 14, 22][j] + ((i * 5) % 9) + week * (1 + (i % 2)) })
  })))
  s.members.forEach((m) => { delete m.at }) // there from the start
  s.mamash.since -= 3 * 86_400_000
  const say = (rest: object, who: Id, before: number, answers: [Id, number][] = []) => { const id = go('post.add', rest, who, before); for (const [x, choice] of answers) go('post.answer', { id, choice }, x, before) }
  say({ key: 'nav', text: 'המפות לניווט מחכות אצלי בחדר, לאסוף עד הערב.', ask: 'read' }, p[1], 1500, [me, ...p.slice(2)].map((x) => [x, 0]))
  say({ text: 'מחר יוצאים לשטח ב־06:00 מהרחבה.\nלבוא עם נשק, אפוד, שלושה ליטר מים וארוחת קרב.\nמי שחסר לו ציוד פונה עוד היום לנע״ת לוגיסטיקה.', ask: 'read' }, me, 95, p.slice(0, 6).map((x) => [x, 0]))
  say({ key: 'pt', text: 'מחר ריצת נפחים. לבוא עם נעלי ספורט ושני ליטר מים.', ask: 'read' }, p[0], 40, p.slice(1, 4).map((x) => [x, 0]))
  say({ key: 'infosec', text: 'להחליף את קוד הנעילה בטלפון לקוד של שש ספרות.', ask: 'read', did: true, until: timeOf(clock(now()).minutes + 100) }, p[3], 26, [p[0], p[1], p[4], p[6]].map((x) => [x, 0]))
  say({ key: 'logistics', text: 'מכונת הכביסה פנויה לנו מחר אחר הצהריים.', ask: 'choose', one: true, day: addDays(today, 1), options: Array.from({ length: 9 }, (_, i) => timeOf(960 + i * 20)) }, p[6], 18, [[p[1], 0], [p[0], 1], [p[5], 3], [p[7], 4]])
  say({ key: 'education', text: 'מתי נוח לכם מפגש ההכנה לשיעורים?', ask: 'choose', options: ['היום בערב', 'מחר בצהריים', 'מחר בערב'] }, p[4], 12, [[p[0], 0], [p[2], 1], [p[3], 0], [p[6], 2], [p[7], 0]])
  // Two people in other teams have titles of the course's, and have written to everyone, or asked for a report. The rest are still free.
  const send = (team: string, { id, name }: Candidate, wish: Wish, before = 0) => { const c = ctx(); course = runErrand(course, team, { ...wish, by: { id, name } }, { ...c, now: c.now - before * 60_000 }) }
  const far = others[2]!, away = others[0]!, keeper = crowd[far]![8]!, coach = crowd[away]![9]!
  send(HOME, keeper, { type: 'title.give', key: KNOWLEDGE, to: { team: far, id: keeper.id, name: keeper.name } })
  send(HOME, coach, { type: 'title.give', key: 'c-pt', to: { team: away, id: coach.id, name: coach.name } })
  send(far, keeper, { type: 'post.add', key: KNOWLEDGE, id: 'far-post', text: 'סיכומי השיעורים של כל הצוותים נמצאים עכשיו בתיקייה אחת. לעבור עליהם לפני המבחן.', did: false, report: false }, 150)
  send(far, keeper, { type: 'task.add', key: KNOWLEDGE, id: 'far-task', title: 'להעלות את סיכומי השבוע לתיקייה', note: 'קובץ אחד לכל שיעור, עם שם השיעור והתאריך.', due: addDays(today, 2) }, 140)
  relay()
  go('dispatch.add', { key: 'c-pt', text: 'כל הצוות סיים את אימון הכוח השבועי. שניים עם פטור מריצה עד יום ראשון.' }, p[0], 1290)
  relay()
  const wait = () => new Promise((r) => setTimeout(r, 120))
  // The made-up people read what is written here, one after the other.
  let heard = () => {}, board: View['board']
  const read = (id: Id, { one, many, options = [] }: Pick<Post, 'one' | 'many' | 'options'>) => p.slice(0, 6).forEach((who, i) => setTimeout(() => {
    const pick = one ? i : [0, 1, 0, 2, 0, 1][i]! % Math.max(options.length, 1)
    try { go('post.answer', { id, choice: many && i % 2 ? [...new Set([0, pick])] : pick }, who) } catch { /* deleted meanwhile, or an hour that is taken */ }
    heard()
  }, 1500 + i * 900))
  /** And so do the other teams, each at its own pace. Where a report is asked for, one of them has not come to it yet. */
  const elsewhere = (id: Id) => others.forEach((t, i) => [0.4, 0.7, i % 3 ? 1 : 0.9].forEach((part, step) => setTimeout(() => {
    const asked = course.posts.find((x) => x.id === id && x.report)
    if (asked) { if (step || i === 4) return; send(t, crowd[t]![Math.max(0, NAATS.findIndex((x) => `c-${x.key}` === asked.key))]!, { type: 'dispatch.add', key: asked.key, id: `${id}-${t}`, text: SAID[i % SAID.length]!, to: id }); relay(); heard(); return }
    if (course.posts.some((x) => x.id === id)) told[t]!.posts[id] = [Math.round(size(t) * part), size(t)]
    else if (step < 2 || i > 3 || !course.tasks.some((x) => x.id === id)) return
    else told[t]!.done.push(id)
    relay(); heard()
  }, 1200 + i * 700 + step * 3000)))
  const see = () => { const v = viewOf(s, me, now()); return { ...v, ...(isManager(s, me) && { ...(board && { board }), quiet: [p[3], p[7]].filter((id) => s.members.some((m) => m.id === id)) }) } }
  demoGuest = async ({ type, ...a }) => { await wait(); try { return go(type, a, GUEST) } catch (e) { throw e instanceof AppError ? new Refused(e.message, e.status) : e } }
  const nope = () => { throw new Refused('בהדגמה אין שרת, ולכן זה לא פעיל כאן', 400) }
  return {
    demo: true,
    key: 'demo',
    load: async () => see(),
    act: async (a) => {
      await wait()
      if (a.type === 'team.emblem') { s = { ...s, team: { ...s.team, emblem: (a.image as string | null) ?? undefined } }; return { view: see() } }
      if (a.type === 'board.on') { board = { key: 'demo', grades: a.grades === true, edit: a.edit === true }; return { view: see() } }
      if (a.type === 'board.off') { board = undefined; return { view: see() } }
      try { const id = go(a.type, a); if (a.type === 'post.add' && a.ask) read(id, a as Pick<Post, 'one' | 'many' | 'options'>); if (a.type.endsWith('.add') && isWide(String(a.key ?? a.naat))) elsewhere(id); return { view: see(), id } } catch (e) { throw e instanceof AppError ? new Refused(e.message, e.status) : e }
    },
    link: async () => `${location.origin}${location.pathname}#k=demo`,
    invite: async () => ({ link: joinLink('demo'), until: now() + 7 * 86400000 }), inviteOff: async () => {},
    people: async () => { await wait(); return others.flatMap((t) => crowd[t]!) },
    pairCode: async () => nope(), pushKey: async () => nope(), push: async () => nope(),
    watch: (changed) => { heard = changed; return () => { heard = () => {} } },
  }
}
