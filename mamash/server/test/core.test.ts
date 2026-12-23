import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readDay } from '../../shared/read-day.ts'
import { act, clock, create, freeNaats, isTime, join, nowAndNext, phone, schedulePush, showPhone, showSeconds, toSeconds, view, weekOf, addDays, type Action, type State } from '../../shared/core.ts'

let n = 0
const NOW = Date.parse('2026-12-23T08:00:00Z') // 10:00 in Israel, a Wednesday
const ctx = (now = NOW) => ({ now, id: () => `i${++n}` })
const run = (s: State, me: string, type: string, rest: Omit<Action, 'type'> = {}, now = NOW) => act(s, me, { type, ...rest }, ctx(now))
const fails = (f: () => unknown, status: number) => assert.throws(f, (e: { status?: number }) => e.status === status)

function team() {
  let s = create({ name: 'מנהל', phone: '050-0000001', courseStart: '2026-12-06', weeks: 14 }, ctx())
  const admin = s.members[0]!.id
  const add = (name: string, tel: string) => { const r = run(s, admin, 'member.add', { name, phone: tel }); s = r.state; return r.id! }
  const a = add('אלף', '0500000002'), b = add('בית', '0500000003'), c = add('גימל', '0500000004')
  s = run(s, admin, 'mamash.give', { id: a }).state
  return { s, admin, a, b, c }
}
const E1 = { date: '2026-12-23', start: '09:30', end: '10:30', title: 'שיעור', place: 'כיתה', note: '' }

test('time in Israel, summer and winter', () => {
  assert.deepEqual(clock(NOW), { date: '2026-12-23', minutes: 600 })
  assert.deepEqual(clock(Date.parse('2026-07-01T21:30:00Z')), { date: '2026-07-02', minutes: 30 })
})

test('phones become WhatsApp numbers', () => {
  for (const p of ['050-123-4567', '+972 50 1234567', '972501234567', '00972501234567', '+972 (0)50-1234567']) assert.equal(phone(p), '972501234567')
  assert.equal(showPhone('972501234567'), '050-123-4567')
  for (const p of ['', '12', '03-1234567', '050-12345678', 'abc']) assert.throws(() => phone(p))
})

test('only the ממ״ש and the administrator change the schedule', () => {
  const { s, admin, a, b } = team()
  fails(() => run(s, b, 'event.add', E1), 403)
  for (const id of [a, admin]) {
    const r = run(s, id, 'event.add', E1)
    assert.equal(r.state.events.length, 1)
    assert.deepEqual(r.schedule, ['2026-12-23'])
    assert.equal(s.events.length, 0, 'the old state stays as it was')
  }
  fails(() => run(s, 'nobody', 'event.add', E1), 401)
  for (const bad of [{ start: '25:00' }, { date: '2026-02-31' }, { title: '  ' }]) fails(() => run(s, a, 'event.add', { ...E1, ...bad }), 400)
})

test('shifting moves the event and what follows, never past midnight', () => {
  const t = team()
  let s = run(t.s, t.a, 'event.add', E1).state
  s = run(s, t.a, 'event.add', { ...E1, start: '08:00', end: '09:00', title: 'בוקר' }).state
  const last = run(s, t.a, 'event.add', { ...E1, start: '23:00', end: '00:30', title: 'לילה' })
  s = last.state
  const id = s.events[0]!.id
  const r = run(s, t.a, 'event.shift', { id, minutes: 15 }).state
  assert.deepEqual(r.events.map((e) => [e.start, e.end]), [['09:45', '10:45'], ['08:00', '09:00'], ['23:15', '00:45']])
  fails(() => run(s, t.a, 'event.shift', { id, minutes: 60 }), 400)
  fails(() => run(s, t.a, 'event.shift', { id, minutes: 0 }), 400)
})

test('copying a day', () => {
  const t = team()
  const s = run(t.s, t.a, 'event.add', E1).state
  const r = run(s, t.a, 'event.copy', { from: '2026-12-23', to: '2026-12-24' }).state
  assert.equal(r.events[1]!.date, '2026-12-24')
  assert.notEqual(r.events[1]!.id, r.events[0]!.id)
  fails(() => run(s, t.a, 'event.copy', { from: '2026-12-20', to: '2026-12-24' }), 400)
})

test('now and next, across midnight too', () => {
  const ev = (date: string, start: string, end: string) => ({ id: start, date, start, end, title: start, place: '', note: '' })
  const list = [ev('2026-12-22', '23:00', '01:00'), ev('2026-12-23', '09:00', '10:00'), ev('2026-12-23', '10:30', '11:00')]
  assert.deepEqual(((r) => [r.now?.id, r.left, r.next?.id])(nowAndNext(list, '2026-12-23', 20)), ['23:00', 40, '09:00'])
  assert.deepEqual(((r) => [r.now?.id, r.next?.id, r.until])(nowAndNext(list, '2026-12-23', 600)), [undefined, '10:30', 30])
  assert.deepEqual(((r) => [r.now?.id, r.left])(nowAndNext(list, '2026-12-22', 1410)), ['23:00', 90])
})

test('clearing the schedule: a day, all of it, and back', () => {
  const { s: start, a, c } = team()
  const other = { ...E1, date: '2026-12-25', title: 'ניווט' }
  let s = run(run(run(start, a, 'event.add', E1).state, a, 'event.add', { ...E1, start: '11:00', end: '12:00' }).state, a, 'event.add', other).state
  const one = run(s, a, 'event.clear', { date: E1.date })
  assert.deepEqual(one.state.events.map((e) => e.title), ['ניווט']); assert.deepEqual(one.schedule, [E1.date])
  const all = run(s, a, 'event.clear')
  assert.equal(all.state.events.length, 0); assert.deepEqual(all.schedule, [E1.date, other.date])
  fails(() => run(s, c, 'event.clear'), 403); fails(() => run(all.state, a, 'event.clear'), 400); fails(() => run(s, a, 'event.clear', { date: 'x' }), 400); fails(() => run(s, a, 'event.clear', { date: null }), 400)
  const back = run(all.state, a, 'event.restore', { list: s.events }).state.events
  assert.deepEqual(back.map(({ id, ...e }) => e), s.events.map(({ id, ...e }) => e))
  fails(() => run(s, c, 'event.restore', { list: s.events }), 403); fails(() => run(s, a, 'event.restore', { list: [null] }), 400)
})
test('times: a run is minutes and seconds, and choosing never changes what is written', () => {
  const { s: start, a, c } = team()
  let s = run(start, a, 'metric.add', { key: 'pt', id: start.spaces.pt.trackers[0]!.id, name: 'ריצת 3 קילומטר' }).state
  const pt = () => s.spaces.pt.trackers[0]!, m = () => pt().metrics.at(-1)!
  const base = { key: 'pt', id: pt().id, metric: m().id }, set = { ...base, member: c, week: 1 }
  assert.ok(isTime(pt(), m())); assert.ok(!isTime(pt(), pt().metrics[0]!)); assert.ok(!isTime({ kind: 'check' }, m()))
  s = run(s, a, 'tracker.set', { ...set, value: 14.24 }).state
  assert.equal(showSeconds(toSeconds(pt().values[m().id]![c]![1]!)), '14:24')
  assert.equal(showSeconds(toSeconds(14.5)), '14:50'); assert.equal(showSeconds(toSeconds(0.07)), '0:07')
  fails(() => run(s, a, 'tracker.set', { ...set, value: 14.75 }), 400)
  s = run(s, a, 'metric.time', { ...base, time: false }).state
  assert.ok(!isTime(pt(), m())); assert.equal(pt().values[m().id]![c]![1], 14.24)
  s = run(s, a, 'tracker.set', { ...set, value: 14.75 }).state
  fails(() => run(s, c, 'metric.time', { ...base, time: true }), 403)
  assert.ok(run(s, a, 'tracker.add', { key: 'pt', title: 'זמנים', kind: 'time', metrics: ['מסלול'] }).state.spaces.pt.trackers[1]!.metrics[0]!.time)
})
test('medic list: names only for the ממ״ש, not in the notification, gone the next day', () => {
  const { s, admin, a, b, c } = team()
  const r = run(s, b, 'medic.join', { date: '2026-12-23' })
  assert.deepEqual(r.push[0]!.to, [a])
  assert.ok(!JSON.stringify(r.push).includes('בית'))
  const day = '2026-12-23'
  assert.deepEqual(view(r.state, a, NOW).medic[day], { count: 1, mine: false, who: [b] })
  assert.deepEqual(view(r.state, b, NOW).medic[day], { count: 1, mine: true })
  assert.deepEqual(view(r.state, c, NOW).medic[day], { count: 1, mine: false })
  assert.ok(!('who' in view(r.state, admin, NOW).medic[day]!), 'the administrator does not see names either')
  assert.equal(run(r.state, b, 'medic.join', { date: day }).push.length, 0, 'twice counts once')
  assert.equal(run(r.state, b, 'medic.leave', { date: day }).state.medic[day]!.who.length, 0)
  const next = NOW + 86400000
  assert.deepEqual(view(r.state, a, next).medic, {})
  assert.deepEqual(run(r.state, a, 'prefs.set', {}, next).state.medic, {})
  fails(() => run(s, b, 'medic.join', { date: '2026-12-22' }), 400)
})

test('tasks: who hears, who ticks, who edits', () => {
  const { s, a, b, c, admin } = team()
  const base = { title: 'לספור ציוד', area: 'logistics', who: [b], due: '2026-12-23' }
  fails(() => run(s, b, 'task.add', base), 403)
  const r = run(s, a, 'task.add', base)
  assert.deepEqual(r.push[0]!.to, [b])
  assert.equal(r.push[0]!.body, 'לספור ציוד · עד היום')
  fails(() => run(r.state, c, 'task.tick', { id: r.id, done: true }), 403)
  const done = run(r.state, b, 'task.tick', { id: r.id, done: true }).state.tasks[0]!
  assert.deepEqual([done.done, done.doneBy], [true, b])
  assert.deepEqual(run(r.state, a, 'task.update', { ...base, id: r.id, who: [b, c] }).push[0]!.to, [c])
  const open = run(s, a, 'task.add', { ...base, who: [] })
  assert.deepEqual(open.push[0]!.to.sort(), [admin, b, c].sort())
  assert.ok(run(open.state, c, 'task.tick', { id: open.id, done: true }))
  fails(() => run(r.state, b, 'task.delete', { id: r.id }), 403)
})

test('a נע״ת runs their own place and nothing else', () => {
  const t = team()
  const r0 = run(t.s, t.a, 'naat.assign', { key: 'pt', id: t.b })
  assert.deepEqual(r0.push[0]!.to, [t.b])
  let s = r0.state
  const pt = s.spaces.pt.trackers[0]!
  assert.deepEqual(pt.metrics.map((m) => m.name), ['מתח', 'מקבילים', 'טראפ בר'])
  const set = { key: 'pt', id: pt.id, metric: pt.metrics[0]!.id, member: t.c, week: 3, value: 12 }
  s = run(s, t.b, 'tracker.set', set).state
  assert.equal(s.spaces.pt.trackers[0]!.values[set.metric]![t.c]![3], 12)
  assert.deepEqual(run(s, t.b, 'tracker.set', { ...set, value: null }).state.spaces.pt.trackers[0]!.values[set.metric]![t.c], {})
  for (const bad of [{ week: 0 }, { week: 15 }, { value: -1 }, { value: 'x' }]) fails(() => run(s, t.b, 'tracker.set', { ...set, ...bad }), 400)
  fails(() => run(s, t.c, 'tracker.set', set), 403)
  fails(() => run(s, t.b, 'post.add', { key: 'nav', text: 'x' }), 403)
  fails(() => run(s, t.b, 'naat.assign', { key: 'nav', id: t.b }), 403)
  assert.ok(run(s, t.b, 'task.add', { title: 'אימון', naat: 'pt' }).id)
  fails(() => run(s, t.b, 'task.add', { title: 'אימון', naat: 'nav' }), 403)
  const post = run(s, t.b, 'post.add', { key: 'pt', text: 'מחר ריצה' })
  assert.equal(post.push[0]!.title, 'נע״ת א״ג')
  assert.equal(post.push[0]!.to.length, 3)
  const table = run(s, t.b, 'tracker.add', { key: 'pt', title: 'ריצה', kind: 'check', metrics: ['3 ק״מ', ''] })
  assert.equal(table.state.spaces.pt.trackers[1]!.metrics.length, 1)
})

test('handing over the week', () => {
  const { s, a, b, c, admin } = team()
  fails(() => run(s, b, 'mamash.give', { id: b }), 403)
  const r = run(s, a, 'mamash.give', { id: b })
  assert.equal(r.state.mamash.id, b)
  assert.deepEqual(r.push.map((p) => p.to.length), [2, 1])
  fails(() => run(r.state, a, 'event.add', E1), 403)
  assert.ok(run(r.state, b, 'event.add', E1))
  assert.ok(run(r.state, admin, 'mamash.give', { id: c }), 'the administrator can fix it')
})

test('removing someone leaves nothing pointing at them', () => {
  const t = team()
  let s = run(t.s, t.a, 'naat.assign', { key: 'nav', id: t.b }).state
  s = run(s, t.a, 'task.add', { title: 'x', who: [t.b] }).state
  s = run(s, t.b, 'medic.join', { date: '2026-12-24' }).state
  const pt = s.spaces.pt.trackers[0]!
  s = run(s, t.a, 'tracker.set', { key: 'pt', id: pt.id, metric: pt.metrics[0]!.id, member: t.b, week: 1, value: 5 }).state
  const r = run(s, t.a, 'member.remove', { id: t.b })
  assert.deepEqual(r.revoke, [t.b])
  assert.ok(!JSON.stringify({ ...r.state, tasks: r.state.tasks.map((x) => x.who) }).includes(`"${t.b}"`))
  assert.deepEqual(r.state.tasks[0]!.who, [t.a])
  fails(() => run(s, t.a, 'member.remove', { id: t.a }), 400)
  fails(() => run(s, t.a, 'member.remove', { id: t.admin }), 400)
  fails(() => run(s, t.a, 'member.update', { id: t.admin, name: 'x', phone: '0501111111' }), 403)
})

test('areas', () => {
  const t = team()
  const r = run(t.s, t.a, 'area.add', { name: 'רס״פ' })
  const s = run(r.state, t.a, 'task.add', { title: 'x', area: r.id }).state
  assert.equal(run(s, t.a, 'area.delete', { id: r.id }).state.tasks[0]!.area, null)
  fails(() => run(s, t.a, 'area.add', { name: 'רס״פ' }), 400)
  fails(() => run(s, t.a, 'area.delete', { id: 'medical' }), 400)
})

test('schedule news: one message, not to a lone editor, not about the past', () => {
  const t = team()
  const s = run(t.s, t.a, 'event.add', { ...E1, start: '14:00', end: '15:00' }).state
  const p = schedulePush(s, ['2026-12-24', '2026-12-23', '2026-12-23'], [t.a], NOW)!
  assert.equal(p.body, 'השתנה הלוז של היום, מחר\nהבא בתור: 14:00 שיעור')
  assert.ok(!p.to.includes(t.a))
  assert.equal(schedulePush(s, ['2026-12-23'], [t.a, t.admin], NOW)!.to.length, 4)
  assert.equal(schedulePush(s, ['2026-12-20'], [t.a], NOW), null)
})

test('course weeks', () => {
  const { s } = team()
  assert.deepEqual(['2026-12-01', '2026-12-06', '2026-12-12', '2026-12-13', '2028-01-01'].map((d) => weekOf(s.team, d)), [1, 1, 1, 2, 14])
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
})

test('preferences are private and each person sees their own', () => {
  const { s, a, b } = team()
  const r = run(s, b, 'prefs.set', { tasks: false, posts: 'no' }).state
  const v = view(r, a, NOW)
  assert.deepEqual(v.members.filter((m) => m.prefs).map((m) => m.id), [a])
  assert.deepEqual(view(r, b, NOW).members.find((m) => m.id === b)!.prefs, { schedule: true, tasks: false, posts: true })
})

test('signing up by the team link', () => {
  const { s, admin, a, b } = team()
  const taken = run(s, a, 'naat.assign', { key: 'pt', id: b }).state
  assert.ok(!freeNaats(taken).includes('pt') && freeNaats(taken).includes('nav'))
  const r = join(taken, { name: ' דנה ', phone: '050-9999999', naat: 'nav' }, ctx())
  assert.equal(r.state.members.at(-1)!.name, 'דנה')
  assert.equal(r.state.members.at(-1)!.admin, undefined)
  assert.deepEqual([r.state.naats.nav, r.state.naats.safety], [r.id, null])
  assert.deepEqual(new Set(r.push[0]!.to), new Set([a, admin]))
  assert.equal(join(taken, { name: 'נועה', phone: '0509999998' }, ctx()).push[0]!.body, 'נועה')
  fails(() => join(taken, { name: 'מתחזה', phone: '0500000001' }, ctx()), 409)
  fails(() => join(taken, { name: 'רוני', phone: '0509999997', naat: 'pt' }, ctx()), 409)
  fails(() => join(taken, { name: '', phone: '0509999997' }, ctx()), 400)
  fails(() => join(taken, { name: 'רוני', phone: '0509999997', naat: 'x' }, ctx()), 404)
})

test('one נע״ת for each person', () => {
  const { s, a, b, c } = team()
  let next = run(s, a, 'naat.assign', { key: 'pt', id: b }).state
  next = run(next, a, 'naat.assign', { key: 'nav', id: b }).state
  assert.deepEqual([next.naats.pt, next.naats.nav], [null, b])
  next = run(next, a, 'naat.assign', { key: 'nav', id: c }).state
  assert.deepEqual(Object.values(next.naats).filter(Boolean), [c])
  // Someone who had two from before keeps only the one given now.
  next = run({ ...next, naats: { ...next.naats, pt: b, safety: b } }, a, 'naat.assign', { key: 'range', id: b }).state
  assert.deepEqual([next.naats.pt, next.naats.safety, next.naats.range], [null, null, b])
})

test('a whole day at once: all or nothing, one notice', () => {
  const { s, a, b } = team()
  const L = (start: string, end: string, title: string) => ({ start, end, title })
  const r = run(s, a, 'event.addDay', { date: '2026-12-24', list: [L('06:00', '07:00', 'אימון'), { ...L('07:15', '08:00', 'ארוחה'), place: 'חדר אוכל' }] })
  assert.deepEqual(r.state.events.map((e) => [e.date, e.start, e.title, e.place]), [['2026-12-24', '06:00', 'אימון', ''], ['2026-12-24', '07:15', 'ארוחה', 'חדר אוכל']])
  assert.deepEqual(r.schedule, ['2026-12-24'])
  fails(() => run(s, b, 'event.addDay', { date: '2026-12-24', list: [L('06:00', '07:00', 'אימון')] }), 403)
  for (const list of [[], null, [null], [L('06:00', '07:00', 'אימון'), L('6', '07:00', 'x')], [L('06:00', '07:00', ' ')], Array(61).fill(L('06:00', '07:00', 'x'))]) fails(() => run(s, a, 'event.addDay', { date: '2026-12-24', list }), 400)
})

test('reading a pasted schedule', () => {
  const short = (t: string) => readDay(t).list.map((e) => `${e.start}-${e.end} ${e.title}${e.place && ` @${e.place}`}${e.note && ` #${e.note}`}`)
  // What the app itself sends to WhatsApp comes back as it was.
  assert.deepEqual(short('*לוז צוות 5 · יום רביעי, 23 בדצמבר*\n05:30–06:00 השכמה (מגורים)\n22:30–05:30 שינה'), ['05:30-06:00 השכמה @מגורים', '22:30-05:30 שינה'])
  assert.deepEqual(short('לוז ליום 23.12.26\n• 5:30 השכמה\n0600-0700 אימון 100 מתח\n- 07.15 עד 08.00: ארוחת בוקר\nלהביא מים\n1. שיעור ניווט 08:30 - 10:00\nבשעה 10:15 תרגול'),
    ['05:30-06:00 השכמה', '06:00-07:00 אימון 100 מתח', '07:15-08:00 ארוחת בוקר #להביא מים', '08:30-10:00 שיעור ניווט', '10:15-11:15 תרגול'])
  assert.deepEqual(short('05:30\t06:00\tהשכמה\tמגורים\n06:00\n07:00\nאימון בוקר\n\u200f08:00-07:15 ארוחה'), ['05:30-06:00 השכמה @מגורים', '06:00-07:00 אימון בוקר', '07:15-08:00 ארוחה'])
  const two = readDay('23.12 יום רביעי\n08:00 שיעור\nיום חמישי 24.12\n09:00 מטווח')
  assert.deepEqual([two.list.map((e) => e.title), two.more], [['שיעור'], true])
  for (const t of ['', 'אין פה כלום', '23/12/2026', '052-1234567']) assert.deepEqual(readDay(t).list, [])
})
