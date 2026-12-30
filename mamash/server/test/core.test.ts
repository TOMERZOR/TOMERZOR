import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayFor, meets, readDay, settle } from '../../shared/read-day.ts'
import { act, ALREADY, boardOf, GUEST, inApp, toldOf, isLeft, howIs, changes, clock, create, dayWas, freeNaats, hasPassing, isTime, KNOWLEDGE, mamashAt, momentOf, join, NAATS, naatName, nextAt, nextStep, needing, nowAndNext, NO_TURN, outcomeOf, overOf, phone, runSteps, schedulePush, showPhone, showSeconds, teamTitles, toSeconds, underOf, untold, upgrade, view, waiting, weekOf, addDays, type Action, type Event, type State } from '../../shared/core.ts'
import { lastDay, roadOf, stripeDay, weekDay, weekEnd } from '../../shared/core.ts'
import { readRoad } from '../../shared/read-road.ts'
import { candidates, forTeam, hear, newCourse, reportOf, runErrand, take, upgradeCourse, type Course } from '../../shared/course.ts'
import { examText, isOver } from '../../app/src/exam-text.ts'

let n = 0
const NOW = Date.parse('2026-12-23T08:00:00Z') // 10:00 in Israel, a Wednesday
const ctx = (now = NOW) => ({ now, id: () => `i${++n}` })
const run = (s: State, me: string, type: string, rest: Omit<Action, 'type'> = {}, now = NOW) => act(s, me, { type, ...rest }, ctx(now))
const fails = (f: () => unknown, status: number) => assert.throws(f, (e: { status?: number }) => e.status === status)

function team() {
  let s = create({ team: 'צוות 5', name: 'מנהל', phone: '050-0000001', courseStart: '2026-12-06', weeks: 14 }, ctx())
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

test('the same hour twice is an activity without an end: until the next one begins, an hour at most', () => {
  const E = (start: string, end: string, title: string) => ({ id: title, date: '2026-12-23', start, end, title, place: '', note: '' })
  const at = (list: Event[], minutes: number, date = '2026-12-23') => nowAndNext(list, date, minutes).now?.id
  const alone = [E('19:00', '20:00', 'שיחה'), E('20:40', '20:40', 'קיפול ציוד')]
  assert.deepEqual([1239, 1240, 1299, 1300, 1410].map((m) => at(alone, m)), [undefined, 'קיפול ציוד', 'קיפול ציוד', undefined, undefined])
  assert.equal(at(alone, 600, '2026-12-24'), undefined)
  // The next one ends it, also after that one is over.
  const followed = [...alone, E('21:00', '21:10', 'בדיקה')]
  assert.deepEqual([1259, 1260, 1271].map((m) => at(followed, m)), ['קיפול ציוד', 'בדיקה', undefined])
  assert.equal(at([E('23:30', '23:30', 'תורנות')], 20, '2026-12-24'), 'תורנות')
  assert.deepEqual(changes({ events: [E('20:40', '21:30', 'קיפול ציוד')], note: '' }, { events: [E('20:40', '20:40', 'קיפול ציוד')], note: '' }), ['קיפול ציוד: בלי שעת סיום'])
  // A correction leaves it without an end, and never gives its hour as the end of something else.
  const read = (text: string) => settle(readDay(text).list, alone).map((l) => `${l.start}-${l.end}`)
  assert.deepEqual([read('20:55 קיפול ציוד'), read('20:50 מקלחות')], [['20:55-20:55'], ['20:50-21:50']])
  assert.deepEqual(meets(readDay('06:00-07:00 ריצה\n20:05-20:30 תה').list, alone), [])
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

test('medic list: the ממ״ש writes whoever asked, also a name that is not in the app', () => {
  const { s: start, admin, a, b, c } = team()
  const day = '2026-12-23', one = run(start, a, 'member.add', { names: ['דנה'] }), d = one.id!
  let r = run(one.state, b, 'medic.join', { date: day })
  r = run(r.state, a, 'medic.set', { date: day, add: [c, d, c], remove: [] })
  assert.deepEqual(r.push, [], 'nobody is told, and no name leaves the app')
  assert.deepEqual(view(r.state, a, NOW).medic[day], { count: 3, mine: false, who: [b, c, d] }, 'whoever signed up by themselves stays')
  assert.deepEqual(view(r.state, c, NOW).medic[day], { count: 3, mine: true }, 'they see that they are signed up, and no names')
  assert.deepEqual(run(r.state, a, 'medic.set', { date: day, add: [], remove: [b] }).state.medic[day]!.who, [c, d])
  assert.deepEqual(run(r.state, c, 'medic.leave', { date: day }).state.medic[day]!.who, [b, d])
  for (const who of [admin, b]) fails(() => run(r.state, who, 'medic.set', { date: day, add: [c], remove: [] }), 403)
  fails(() => run(r.state, a, 'medic.set', { date: '2026-12-22', add: [c], remove: [] }), 400)
  fails(() => run(r.state, a, 'medic.set', { date: day, add: ['nobody'], remove: [] }), 404)
  // The name signs up to the app by themselves, and is still on the list once they are one.
  const now = run(r.state, a, 'member.add', { name: 'דנה כהן', phone: '0500000077' })
  assert.deepEqual(run(now.state, a, 'member.merge', { id: d, into: now.id! }).state.medic[day]!.who, [b, c, now.id!])
})

test('groups: made once, chosen with one press, and only for whoever chooses people', () => {
  const { s: start, admin, a, b, c } = team()
  let s = run(run(start, a, 'member.add', { names: ['דנה'] }).state, a, 'naat.assign', { key: 'pt', id: b }).state
  const d = s.members.at(-1)!.id, made = run(s, a, 'crew.add', { name: ' נהגים ', who: [b, d, b] })
  assert.deepEqual(made.push, [], 'nobody is told'); s = made.state
  assert.deepEqual(s.crews, [{ id: made.id, name: 'נהגים', who: [b, d], by: a }])
  for (const who of [admin, a, b]) assert.equal(view(s, who, NOW).crews!.length, 1)
  assert.ok(!('crews' in view(s, c, NOW)), 'not for whoever chooses nobody')
  fails(() => run(s, c, 'crew.add', { name: 'שלי', who: [c] }), 403)
  fails(() => run(s, a, 'crew.add', { name: 'נהגים', who: [c] }), 400); fails(() => run(s, a, 'crew.add', { name: 'ריקה', who: [] }), 400); fails(() => run(s, a, 'crew.add', { name: 'זרים', who: ['nobody'] }), 404)
  // Whoever has a title makes their own, and leaves the others as they are.
  fails(() => run(s, b, 'crew.update', { id: made.id, name: 'אחר', who: [b] }), 403); fails(() => run(s, b, 'crew.delete', { id: made.id }), 403)
  const own = run(s, b, 'crew.add', { name: 'רצים', who: [b, c] }); s = run(own.state, b, 'crew.update', { id: own.id, name: 'רצים', who: [c] }).state
  // An exam keeps whoever was chosen for it.
  s = run(s, a, 'exam.add', { title: 'מבחן נהיגה', pass: 80, who: [b, d] }).state
  s = run(s, a, 'crew.update', { id: made.id, name: 'נהגים', who: [b, c, d] }).state
  assert.deepEqual(s.exams[0]!.who, [b, d])
  // Whoever leaves the team leaves the groups, and a group of nobody goes too. A name that signed up stays in them.
  const now = run(s, a, 'member.add', { name: 'דנה כהן', phone: '0500000077' })
  assert.deepEqual(run(now.state, a, 'member.merge', { id: d, into: now.id! }).state.crews[0]!.who, [b, c, now.id!])
  const left = run(s, a, 'member.remove', { id: c }).state
  assert.deepEqual(left.crews.map((x) => x.name), ['נהגים']); assert.deepEqual(left.crews[0]!.who, [b, d])
  assert.deepEqual(run(s, a, 'crew.delete', { id: made.id }).state.crews.map((x) => x.name), ['רצים'])
  // What was saved before there were any.
  const { crews: _, ...older } = s
  assert.deepEqual(upgrade(older as typeof s).crews, [])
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
  assert.throws(() => join(taken, { name: 'מתחזה', phone: '0500000001' }, ctx()), { message: ALREADY })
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
  assert.deepEqual(short('*לוז הנמרים של המדבר 21.12 · יום שבת, 26 בדצמבר*\n08:00–09:00 ארוחת בוקר'), ['08:00-09:00 ארוחת בוקר'])
  assert.deepEqual(readDay('*לוז הנמרים של המדבר 21.12 · יום שבת, 26 בדצמבר*\n08:00–09:00 ארוחת בוקר').notes, '')
  assert.deepEqual(short('לוז ליום 23.12.26\n• 5:30 השכמה\n0600-0700 אימון 100 מתח\n- 07.15 עד 08.00: ארוחת בוקר\nלהביא מים\n1. שיעור ניווט 08:30 - 10:00\nבשעה 10:15 תרגול'),
    ['05:30-06:00 השכמה', '06:00-07:00 אימון 100 מתח', '07:15-08:00 ארוחת בוקר #להביא מים', '08:30-10:00 שיעור ניווט', '10:15-11:15 תרגול'])
  assert.deepEqual(short('05:30\t06:00\tהשכמה\tמגורים\n06:00\n07:00\nאימון בוקר\n\u200f08:00-07:15 ארוחה'), ['05:30-06:00 השכמה @מגורים', '06:00-07:00 אימון בוקר', '07:15-08:00 ארוחה'])
  const two = readDay('23.12 יום רביעי\n08:00 שיעור\nיום חמישי 24.12\n09:00 מטווח')
  assert.deepEqual([two.list.map((e) => e.title), two.more], [['שיעור'], true])
  for (const t of ['', 'אין פה כלום', '23/12/2026', '052-1234567']) assert.deepEqual(readDay(t).list, [])
})

test('the message of the evening, as people really write it', () => {
  const show = (t: string) => { const r = readDay(t); return [...r.list.map((e) => `${e.start}-${e.end}${e.open ? '?' : ''} ${e.title}${e.place && ` @${e.place}`}${e.note && ` #${e.note.replace(/\n/g, ' / ')}`}`), ...(r.notes ? [`= ${r.notes.replace(/\n/g, ' / ')}`] : [])] }
  // Round hours in a pair, dashes that touch the words, what to bring in brackets, and what is for the whole day.
  assert.deepEqual(show(`*לו״ז יום ראשון:*
06:30–07:00- השכמה

07:00–08:00-תה
8:45-11- שיעור ראשון
11:00 *הרצאה*(באולם להביא דף ועט)
12:30-13 צהריים (קבוצה א)
16:00-17:00 תרגול (להביא כובע)
21-22:10 חזרות
22:30 סיכום
22:30-23:00 זמן חופשי

דגשים למחר
לבוא עם כובע
⁨@דנה⁩  9:20 בשער

תורנים מגיעים רק לתרגול ב21:00 ולסיכום <ההודעה נערכה>`), [
    '06:30-07:00 השכמה', '07:00-08:00 תה', '08:45-11:00 שיעור ראשון', '11:00-12:30 הרצאה @באולם #להביא דף ועט', '12:30-13:00 צהריים @קבוצה א', '16:00-17:00 תרגול #להביא כובע',
    '21:00-22:10 חזרות', '22:30-23:30? סיכום', '22:30-23:00 זמן חופשי', '= לבוא עם כובע / @דנה  9:20 בשער /  / תורנים מגיעים רק לתרגול ב21:00 ולסיכום'])
  // The schedule itself inside the notes, its hours after the names; and what comes before the first hour.
  assert.deepEqual(show('הכנות:\nרשימת חוסרים - דנה\n\nדגשים:\nהשער נסגר ב16:40\nתרגול 17:10-18:20\nבדיקה 19:30-21\n\nסדר החדרים:\nחדר 1 - רון, גל'),
    ['17:10-18:20 תרגול', '19:30-21:00 בדיקה', '= הכנות: / רשימת חוסרים - דנה /  / השער נסגר ב16:40 /  / סדר החדרים: / חדר 1 - רון, גל'])
  // Lines without an hour belong to the activity above them, and after an empty line at the end to the day.
  assert.deepEqual(show('עדכון ל״וז:\n14:00-16:00 תחנות\n\nקבוצה 1 בחצר\nטווח פתוח עד 15:30 בלבד\n\n16:00 סיכום\nליד הבמה\n\n*לא לשכוח מים*'),
    ['14:00-16:00 תחנות #קבוצה 1 בחצר / טווח פתוח עד 15:30 בלבד', '16:00-17:00? סיכום #ליד הבמה', '= לא לשכוח מים'])
  // A title of the message is dropped, a real line is not, and a link stays whole.
  assert.deepEqual(show('*עדכון לתרגול*\n13:00-14:00 תרגול'), ['13:00-14:00 תרגול'])
  assert.deepEqual(show('לבוא עם כובע\n13:00-14:00 תרגול\n\nhttps://example.com/a_b_c'), ['13:00-14:00 תרגול', '= לבוא עם כובע /  / https://example.com/a_b_c'])
  assert.deepEqual(show('[19/12/2026, 23:29:05] דנה: לוז למחר\n08:00-09:00 שיעור'), ['08:00-09:00 שיעור'])
  // Two round numbers are hours only where they fit.
  assert.deepEqual(show('6:30-7:00 השכמה\n7-8 ארוחה\n3-4 אנשים להעמסה\n10-15 דקות הפסקה\n9-10: שיעור\n20-21.12 טיול'),
    ['06:30-07:00 השכמה', '07:00-08:00 ארוחה #3-4 אנשים להעמסה / 10-15 דקות הפסקה', '09:00-10:00 שיעור #20-21.12 טיול'])
  // Another day ends it, also in the middle; a sentence that begins with a day does not.
  assert.equal(readDay('יום שני\n08:00 א\nיום שלישי:\n09:00 ב').more, true)
  assert.deepEqual(show('08:00-09:00 א\n\nדגשים\nיום חמישי מגיעים מוקדם'), ['08:00-09:00 א', '= יום חמישי מגיעים מוקדם'])
})

test('which day a text is for', () => {
  const at = (date: string, minutes: number) => ({ date, minutes })
  const day = (t: string, now: { date: string; minutes: number }, shown = now.date) => dayFor(readDay(t), shown, now)
  const sunday = at('2026-12-20', 23 * 60)
  assert.equal(day('לו״ז יום שני\n08:00 א', sunday), '2026-12-21')
  assert.equal(day('יום ראשון\n08:00 א', sunday), '2026-12-20')
  assert.equal(day('לוז ליום ד׳\n08:00 א', sunday), '2026-12-23')
  for (const name of ['צוות 5', 'הנמרים של המדבר', 'מחזור 21.12']) assert.equal(day(`לוז ${name} · יום רביעי, 23 בדצמבר\n08:00 א`, sunday), '2026-12-23')
  assert.equal(day('2.1 יום שבת\n08:00 א', sunday), '2027-01-02')
  assert.equal(day('לוז למחר\n08:00 א', sunday, '2026-12-25'), '2026-12-21')
  // Without a name: in the evening it is tomorrow's, during the day it is a correction of today, and another day that is open stays.
  assert.equal(day('06:30 א', sunday), '2026-12-21')
  assert.equal(day('06:30 א', at('2026-12-20', 434)), '2026-12-20')
  assert.equal(day('11:30 א', at('2026-12-20', 754)), '2026-12-20')
  assert.equal(day('06:30 א', sunday, '2026-12-24'), '2026-12-24')
})

test('a correction takes the place of the hours it covers, and of the same activity elsewhere', () => {
  const E = (id: string, start: string, end: string, title: string) => ({ id, date: '2026-12-23', start, end, title, place: '', note: '' })
  const there = [E('1', '07:00', '08:30', 'ארוחה'), E('2', '08:30', '09:00', 'מסדר ובדיקה'), E('3', '09:00', '10:20', 'תרגול צוותי'), E('4', '10:30', '11:30', 'שיעור'), E('5', '13:00', '18:00', 'סדנה'), E('6', '22:00', '23:00', 'סיכום'), E('7', '22:00', '23:00', 'זמן חופשי')]
  const gone = (t: string) => { const lines = settle(readDay(t).list, there); return { lines: lines.map((l) => `${l.start}-${l.end}`), gone: meets(lines, there).filter((x) => x.gone).map((x) => x.event.id), stays: meets(lines, there).filter((x) => !x.gone).map((x) => x.event.id) } }
  // A last line without an end takes the end of what it replaces.
  assert.deepEqual(gone('8:45 מסדר\n9:05 תחילת תרגול'), { lines: ['08:45-09:05', '09:05-10:20'], gone: ['2', '3'], stays: [] })
  // Moved: the other one at that hour stays, and so does something long that is only touched.
  assert.deepEqual(gone('22:55 סיכום'), { lines: ['22:55-23:55'], gone: ['6'], stays: ['7'] })
  assert.deepEqual(gone('16:40-18:00 ריצה'), { lines: ['16:40-18:00'], gone: [], stays: ['5'] })
  assert.deepEqual(gone('12:00 הפסקה'), { lines: ['12:00-13:00'], gone: [], stays: [] })
  assert.deepEqual(gone('12:30 הפסקה'), { lines: ['12:30-13:00'], gone: [], stays: [] })
  // A day from morning to evening takes the place of all of it, also of what falls between its hours. One thing that was put there before stays.
  const whole = '06:30-07:00 השכמה\n07:30-08:00 תה\n10:30-12:00 הרצאה\n14:00-15:00 תרגול\n20:00-21:00 שיחה'
  assert.deepEqual(gone(whole).gone, there.map((e) => e.id))
  const few = [E('8', '09:00', '10:00', 'פגישה'), E('9', '14:00', '14:30', 'טלפון')]
  assert.deepEqual(meets(readDay(whole).list, few).map((x) => [x.event.id, x.gone]), [['9', true]])
})

test('a day written at once: the lines, what they replace and the notes, and taken back the same way', () => {
  const { s: s0, a, b } = team()
  const L = (start: string, end: string, title: string) => ({ start, end, title, place: '', note: '' })
  const D = '2026-12-24', of = (s: State) => s.events.filter((e) => e.date === D).map((e) => `${e.start} ${e.title}`).sort()
  let s = run(s0, a, 'day.write', { date: D, list: [L('08:00', '09:00', 'א'), L('09:00', '10:00', 'ב')], note: 'להביא מים\nכובע' }).state
  s = run(s, a, 'event.add', { ...E1, title: 'אחר' }).state
  assert.deepEqual([of(s), s.notes[D]], [['08:00 א', '09:00 ב'], 'להביא מים\nכובע'])
  const before = s, old = s.events.find((e) => e.title === 'ב')!, other = s.events.find((e) => e.title === 'אחר')!
  // An activity of another day is never taken by mistake.
  const r = run(s, a, 'day.write', { date: D, list: [L('09:30', '10:00', 'ב')], instead: [old.id, other.id], note: '' })
  s = r.state
  assert.deepEqual([of(s), s.notes[D], r.schedule, s.events.some((e) => e.title === 'אחר')], [['08:00 א', '09:30 ב'], undefined, [D], true])
  s = run(s, a, 'day.write', { date: D, list: dayWas(before, D).events, instead: 'day', note: before.notes[D] }).state
  assert.deepEqual([of(s), s.notes[D]], [of(before), before.notes[D]])
  // Without a note in it, the notes stay. All or nothing, and only for whoever runs the schedule.
  assert.equal(run(s, a, 'day.write', { date: D, list: [L('11:00', '12:00', 'ג')] }).state.notes[D], before.notes[D])
  fails(() => run(s, a, 'day.write', { date: D, list: [L('11:00', '12:00', 'ג'), L('x', '12:00', 'ד')] }), 400)
  fails(() => run(s, b, 'day.write', { date: D, list: [] }), 403)
  fails(() => run(s, b, 'day.note', { date: D, text: 'x' }), 403)
  // Notes go with the day they are about, and come back with it.
  assert.equal(run(s, a, 'day.note', { date: D, text: 'חדש' }).state.notes[D], 'חדש')
  assert.equal(view(s, b, NOW).notes[D], before.notes[D])
  const cleared = run(s, a, 'event.clear', { date: D }).state
  assert.deepEqual([of(cleared), cleared.notes[D]], [[], undefined])
  assert.equal(run(cleared, a, 'event.restore', { list: [], notes: { [D]: before.notes[D] } }).state.notes[D], before.notes[D])
  assert.deepEqual(run(s, a, 'event.clear').state.notes, {})
  assert.deepEqual(run(run(s0, a, 'day.note', { date: D, text: 'x' }).state, a, 'event.clear', { date: D }).schedule, [D], 'notes alone are something to clear')
  fails(() => run(s, a, 'event.restore', { list: [], notes: { 'not a day': 'x' } }), 400)
})

test('the schedule notification says what changed', () => {
  const t = team()
  const add = (s: State, date: string, start: string, end: string, title: string, more = {}) => run(s, t.a, 'event.add', { date, start, end, title, place: '', note: '', ...more }).state
  const T = '2026-12-23', D = '2026-12-24'
  let s = add(add(add(add(t.s, T, '08:00', '09:00', 'בוקר'), T, '11:00', '12:00', 'מסדר ובדיקה'), T, '12:00', '13:00', 'צהריים'), T, '14:00', '16:00', 'מטווח')
  const say = (next: State, day = T, from = s) => { const p = schedulePush(next, [day], [t.a], NOW, { [day]: dayWas(from, day) }); return p && [p.title, ...p.body.split('\n')] }
  const id = (title: string) => s.events.find((e) => e.title === title)!.id
  const e = (title: string, change: object) => run(s, t.a, 'event.update', { ...s.events.find((x) => x.title === title)!, ...change }).state
  assert.deepEqual(say(e('צהריים', { start: '12:20', end: '13:10' })), ['הלוז של היום השתנה', 'צהריים: 12:20 במקום 12:00'])
  assert.deepEqual(say(e('צהריים', { end: '13:20' })), ['הלוז של היום השתנה', 'צהריים: עד 13:20'])
  assert.deepEqual(say(e('צהריים', { place: 'במגרש' })), ['הלוז של היום השתנה', 'צהריים: במגרש'])
  assert.deepEqual(say(e('צהריים', { note: 'להביא מים\nועוד' })), ['הלוז של היום השתנה', 'צהריים: להביא מים'])
  assert.deepEqual(say(e('צהריים', { title: 'שיחה' })), ['הלוז של היום השתנה', '12:00: שיחה במקום צהריים'])
  assert.deepEqual(say(add(run(s, t.a, 'event.delete', { id: id('מטווח') }).state, T, '17:00', '18:00', 'ריצה')), ['הלוז של היום השתנה', 'בוטל: 14:00 מטווח', 'נוסף: 17:00 ריצה'])
  assert.deepEqual(say(run(s, t.a, 'event.shift', { id: id('מסדר ובדיקה'), minutes: 15 }).state), ['הלוז של היום השתנה', 'הכול נדחה ב־15 דקות, מ־11:00 והלאה'])
  // Written again by a correction, with new ids and other words, it is still the same activity.
  assert.deepEqual(say(run(s, t.a, 'day.write', { date: T, list: [{ start: '11:20', end: '12:00', title: 'מסדר' }], instead: [id('מסדר ובדיקה')] }).state), ['הלוז של היום השתנה', 'מסדר: 11:20 במקום 11:00'])
  assert.deepEqual(say(run(s, t.a, 'day.note', { date: T, text: 'לבוא עם כובע\nמים' }).state), ['הלוז של היום השתנה', 'דגש: לבוא עם כובע (ועוד 1)'])
  // What is over is no news, and neither is a change that was taken back.
  assert.deepEqual(say(run(s, t.a, 'event.delete', { id: id('בוקר') }).state), ['הלוז של היום השתנה', 'הבא בתור: 11:00 מסדר ובדיקה'])
  assert.equal(say(run(run(s, t.a, 'event.delete', { id: id('מטווח') }).state, t.a, 'event.restore', { list: [s.events.find((x) => x.title === 'מטווח')!] }).state), null)
  // Too much to tell; a new day; a day that was cleared; several days; and a job kept by an older server.
  const many = run(s, t.a, 'day.write', { date: T, list: ['א', 'ב', 'ג', 'ד'].map((title, i) => ({ start: `1${i + 5}:30`, end: `1${i + 6}:00`, title })), instead: 'day' }).state
  assert.deepEqual(say(many), ['הלוז של היום השתנה', 'הבא בתור: 15:30 א'])
  const fresh = run(add(s, D, '06:30', '07:00', 'השכמה'), t.a, 'day.note', { date: D, text: 'x' }).state
  assert.deepEqual(say(fresh, D), ['הלוז של מחר מוכן', 'מתחילים: 06:30 השכמה', 'יש גם דגשים ליום'])
  assert.deepEqual(say(run(s, t.a, 'event.clear', { date: T }).state), ['הלוז של היום נמחק', 'כשיהיה לוז חדש תגיע התראה'])
  assert.equal(schedulePush(fresh, [T, D], [t.a], NOW, { [T]: { events: [], note: '' }, [D]: dayWas(s, D) })!.body, 'השתנה הלוז של היום, מחר\nהבא בתור: 11:00 מסדר ובדיקה')
  assert.equal(schedulePush(s, [T], [t.a], NOW)!.title, 'הלוז עודכן')
  assert.deepEqual(changes({ events: [], note: '' }, { events: [], note: '' }), [])
})

// ---------- updates ----------
const DAY = 86_400_000

test('an update asks everyone but its writer, and only the ממ״ש sees who has read', () => {
  const { s: s0, admin, a, b, c } = team()
  fails(() => run(s0, b, 'post.add', { text: 'שלום', ask: 'read' }), 403)
  const r = run(s0, a, 'post.add', { text: 'מחר ב־6 ריצה', ask: 'read' })
  assert.deepEqual(r.push.map((p) => [p.kind, p.title, p.body, p.go, [...p.to].sort()]), [['always', 'עדכון מהממ״ש', 'מחר ב־6 ריצה', `post-${r.id}`, [admin, b, c].sort()]])
  let s = r.state
  const one = (me: string, now = NOW) => view(s, me, now).posts[0]!
  assert.equal(one(b).waits, true)
  assert.equal(one(a).waits, false, 'not its own writer')
  assert.equal(waiting(s, b, NOW), 1)
  const answered = run(s, b, 'post.answer', { id: r.id, choice: 0 })
  assert.deepEqual([...answered.tell!].sort(), [a, b, admin].sort(), 'the others have nothing new on their screens')
  s = answered.state
  assert.deepEqual([one(b).waits, one(b).mine, waiting(s, b, NOW)], [false, 0, 0])
  for (const id of [b, c]) assert.ok(!('got' in one(id)) && !('missing' in one(id)), 'no names')
  for (const id of [a, admin]) assert.deepEqual([Object.keys(one(id).got!), [...one(id).missing!].sort()], [[b], [admin, c].sort()])
  assert.ok(!JSON.stringify(view(s, c, NOW)).includes('"got"'))
  assert.equal(one(c, NOW + 8 * DAY).waits, false, 'after a week it asks no more')
  assert.equal(run(s, c, 'post.answer', { id: r.id, choice: 0 }, NOW + 8 * DAY).state.posts[0]!.got![c], 0, 'but can still be answered')
  fails(() => run(s, c, 'post.answer', { id: r.id, choice: 1 }), 400)
  fails(() => run(s, c, 'post.answer', { id: r.id, choice: 0, member: b }), 403)
  fails(() => run(s, c, 'post.answer', { id: 'nope', choice: 0 }), 404)
})

test('someone who joined later is not asked about what was there, and leaving takes the answers along', () => {
  const { s: s0, a, b } = team()
  let { state: s, id } = run(s0, a, 'post.add', { text: 'לפני', ask: 'read' })
  const late = join(s, { name: 'חדש', phone: '0500000009' }, ctx(NOW + 1000))
  s = late.state
  assert.equal(view(s, late.id!, NOW + 2000).posts[0]!.waits, false)
  assert.ok(!view(s, a, NOW + 2000).posts[0]!.missing!.includes(late.id!))
  s = run(s, late.id!, 'post.answer', { id, choice: 0 }, NOW + 2000).state
  assert.deepEqual(Object.keys(view(s, a, NOW + 2000).posts[0]!.got!), [late.id])
  s = run(s, a, 'member.remove', { id: late.id }, NOW + 3000).state
  assert.deepEqual(view(s, a, NOW + 3000).posts[0]!.got, {})
  assert.ok(!('at' in view(s, b, NOW).members[1]!), 'when someone joined is nobody’s business')
})

test('a question: everyone sees how many, only who runs it sees who', () => {
  const { s: s0, a, b, c } = team()
  const ask = (options: unknown) => run(s0, a, 'post.add', { text: 'מי צריך הסעה?', ask: 'choose', options })
  for (const bad of [undefined, ['כן'], ['כן', 'כן'], Array.from({ length: 11 }, (_, i) => String(i)), ['כן', 'x'.repeat(61)]]) fails(() => ask(bad), 400)
  assert.equal(ask(Array.from({ length: 10 }, (_, i) => String(i))).state.posts[0]!.options!.length, 10)
  fails(() => run(s0, a, 'post.add', { text: 'x', ask: 'hello' }), 400)
  const r = ask([' כן ', 'לא', ''])
  assert.equal(r.push[0]!.title, 'שאלה מהממ״ש')
  let s = run(r.state, b, 'post.answer', { id: r.id, choice: 0 }).state
  const second = run(s, c, 'post.answer', { id: r.id, choice: 0 })
  assert.equal(second.tell, undefined, 'the numbers are on every screen')
  s = run(second.state, c, 'post.answer', { id: r.id, choice: 1 }).state // changed their mind
  assert.deepEqual(view(s, b, NOW).posts[0]!.options, ['כן', 'לא'])
  for (const id of [a, b, c]) assert.deepEqual(view(s, id, NOW).posts[0]!.counts, [1, 1])
  assert.ok(!('got' in view(s, b, NOW).posts[0]!))
  assert.deepEqual(view(s, a, NOW).posts[0]!.got, { [b]: 0, [c]: 1 })
})

test('a poll: one answer, unless its writer lets them choose several', () => {
  const { s: s0, admin, a, b, c } = team()
  const ask = (rest: object) => run(s0, a, 'post.add', { text: 'מתי ניפגש?', ask: 'choose', options: ['היום בערב', 'מחר בצהריים', 'מחר בערב'], ...rest })
  const one = ask({ many: 'yes' }) // only a plain yes opens it to several
  assert.equal(one.push[0]!.title, 'סקר מהממ״ש')
  assert.equal(one.state.posts[0]!.many, undefined)
  fails(() => run(one.state, b, 'post.answer', { id: one.id, choice: [0, 1] }), 400)
  assert.deepEqual(view(run(one.state, b, 'post.answer', { id: one.id, choice: 2 }).state, c, NOW).posts[0]!.counts, [0, 0, 1])

  const r = ask({ many: true, until: '11:00' })
  const seen = (s: State, me: string) => view(s, me, NOW).posts[0]!
  const go = (s: State, me: string, choice: unknown) => run(s, me, 'post.answer', { id: r.id, choice })
  for (const bad of [[0, 3], [-1], ['0'], [null], [0.5], 3, 'x', undefined]) fails(() => go(r.state, b, bad), 400)
  let s = go(r.state, b, [2, 0, 2]).state
  assert.deepEqual([seen(s, b).picks, seen(s, b).mine, seen(s, b).waits], [[0, 2], 0, false])
  s = go(s, c, [2]).state
  for (const id of [a, b, c]) assert.deepEqual([seen(s, id).counts, seen(s, id).voted], [[1, 0, 2], 2], 'people, not presses')
  assert.deepEqual([seen(s, a).all, seen(s, a).got, seen(s, a).missing], [{ [b]: [0, 2], [c]: [2] }, { [b]: 0, [c]: 2 }, [admin]])
  assert.ok(!('all' in seen(s, b)) && !('got' in seen(s, b)) && !JSON.stringify(view(s, c, NOW)).includes('"all"'), 'no names')
  // Without any of them it waits again.
  const none = go(s, b, []).state
  assert.deepEqual([seen(none, b).waits, seen(none, b).picks, seen(none, b).counts, seen(none, a).all], [true, undefined, [0, 0, 1], { [c]: [2] }])
  assert.deepEqual(seen(go(s, b, null).state, a).all, { [c]: [2] })
  // The app as it was before sends one number, and that is the answer.
  assert.deepEqual([seen(go(s, b, 1).state, b).picks, seen(go(s, b, 1).state, b).counts], [[1], [0, 1, 1]])
  // The writer hears that everyone has answered once, however often a choice is changed after that.
  const last = go(s, admin, [1])
  assert.deepEqual(last.push.map((p) => [p.title, p.to]), [['כולם ענו', [a]]])
  assert.equal(go(last.state, admin, [1, 2]).push.length, 0)
  assert.deepEqual(seen(run(last.state, admin, 'member.remove', { id: b }).state, a).all, { [c]: [2], [admin]: [1] })
})

test('a count: who counts is there, others can be marked, and it is forgotten with its day', () => {
  const { s: s0, admin, a, b, c } = team()
  const r = run(s0, a, 'post.add', { text: '', ask: 'count' })
  assert.deepEqual([r.push[0]!.kind, r.push[0]!.title, r.push[0]!.body], ['always', 'מצבה', 'נכנסים ולוחצים "נמצא"'])
  let s = r.state
  assert.equal(s.posts[0]!.text, 'מצבה')
  assert.deepEqual(view(s, a, NOW).posts[0]!.got, { [a]: 0 })
  s = run(s, b, 'post.answer', { id: r.id, choice: 1 }).state
  fails(() => run(s, b, 'post.answer', { id: r.id, choice: 0, member: c }), 403)
  s = run(s, a, 'post.answer', { id: r.id, choice: 0, member: c }).state
  assert.deepEqual([view(s, a, NOW).posts[0]!.got, view(s, a, NOW).posts[0]!.missing], [{ [a]: 0, [b]: 1, [c]: 0 }, [admin]])
  assert.deepEqual(view(run(s, a, 'post.answer', { id: r.id, choice: null, member: c }).state, a, NOW).posts[0]!.missing!.sort(), [admin, c].sort())
  assert.ok(!('got' in view(s, b, NOW).posts[0]!) && !('counts' in view(s, b, NOW).posts[0]!), 'the team is not told who is missing')
  assert.ok(hasPassing(s))
  assert.equal(view(s, a, NOW + 8 * 3_600_000).posts.length, 1, 'all that day')
  assert.equal(view(s, a, NOW + DAY).posts.length, 0)
  assert.equal(s.posts.length, 1, 'looking changes nothing')
  const next = run(s, b, 'prefs.set', {}, NOW + DAY).state
  assert.equal(next.posts.length, 0)
  assert.ok(!hasPassing(next))
  const night = Date.parse('2026-12-23T21:50:00Z') // ten to midnight
  s = run(s0, a, 'post.add', { text: 'מצבת לילה', ask: 'count' }, night).state
  assert.equal(view(s, b, night + 3_600_000).posts.length, 1)
  assert.equal(view(s, b, night + 7 * 3_600_000).posts.length, 0)
})

test('a reminder goes only to whoever has not answered, and not again and again', () => {
  const { s: s0, admin, a, b, c } = team()
  const r = run(s0, a, 'post.add', { text: 'לקרוא', ask: 'read' })
  let s = run(r.state, b, 'post.answer', { id: r.id, choice: 0 }).state
  fails(() => run(s, b, 'post.remind', { id: r.id }), 403)
  const first = run(s, a, 'post.remind', { id: r.id }, NOW + 1000)
  assert.deepEqual([first.push[0]!.kind, [...first.push[0]!.to].sort(), first.push[0]!.go], ['always', [admin, c].sort(), `post-${r.id}`])
  s = first.state
  assert.ok(!('reminded' in view(s, b, NOW).posts[0]!))
  fails(() => run(s, a, 'post.remind', { id: r.id }, NOW + 60_000), 400)
  assert.equal(run(s, a, 'post.remind', { id: r.id }, NOW + 11 * 60_000).push.length, 1)
  for (const id of [admin, c]) s = run(s, id, 'post.answer', { id: r.id, choice: 0 }).state
  fails(() => run(s, a, 'post.remind', { id: r.id }, NOW + DAY), 400)
})

test('a נע״ת writes from its place; deleting is for the writer and whoever runs it', () => {
  const { s: s0, a, b, c } = team()
  let s = run(s0, a, 'naat.assign', { key: 'pt', id: b }).state
  fails(() => run(s, c, 'post.add', { key: 'pt', text: 'x', ask: 'read' }), 403)
  const r = run(s, b, 'post.add', { key: 'pt', text: 'נעלי ספורט', ask: 'read' })
  assert.deepEqual([r.push[0]!.kind, r.push[0]!.title], ['posts', 'נע״ת א״ג'])
  assert.equal(run(s, b, 'post.add', { key: 'pt', text: 'מי בא?', ask: 'choose', options: ['כן', 'לא'] }).push[0]!.title, 'שאלה מנע״ת א״ג')
  s = run(r.state, c, 'post.answer', { id: r.id, choice: 0 }).state
  const own = (me: string) => view(s, me, NOW).spaces.pt.posts[0]!
  assert.deepEqual([Object.keys(own(b).got!), Object.keys(own(a).got!), 'got' in own(c)], [[c], [c], false])
  fails(() => run(s, c, 'post.delete', { id: r.id }), 403)
  for (const id of [a, b]) assert.equal(run(s, id, 'post.delete', { key: 'pt', id: r.id }).state.spaces.pt.posts.length, 0)
  // The week passes on. What the last ממ״ש wrote is still theirs, and still says who led then.
  const w = run(s, a, 'post.add', { text: 'שבוע טוב', ask: 'read' })
  s = run(w.state, a, 'mamash.give', { id: c }, NOW + DAY).state
  assert.ok('got' in view(s, a, NOW + DAY).posts[0]!)
  assert.ok('got' in view(s, c, NOW + DAY).posts[0]!)
  assert.equal(mamashAt(s, NOW + 1000), a)
  assert.equal(mamashAt(s, NOW + DAY + 1), c)
  fails(() => run(s, a, 'post.add', { text: 'עוד', ask: 'read' }, NOW + DAY), 403)
  assert.equal(run(s, a, 'post.delete', { id: w.id }, NOW + DAY).state.posts.length, 0)
})

test('what was saved before updates asked for answers goes on as it was', () => {
  const { s: s0, admin, a, b } = team()
  const plain = run(s0, a, 'post.add', { key: 'pt', text: 'ישן' }) // as the older app writes
  const old = plain.state as Partial<State>
  delete old.posts
  for (const m of old.members!) delete m.at
  const s = upgrade(old as State)
  const p = view(s, b, NOW).spaces.pt.posts[0]!
  assert.deepEqual([p.text, p.waits, p.ask], ['ישן', undefined, undefined])
  assert.deepEqual(view(s, b, NOW).posts, [])
  assert.equal(waiting(s, b, NOW), 0)
  fails(() => run(s, b, 'post.answer', { id: plain.id, choice: 0 }), 400)
  const r = run(s, admin, 'post.add', { text: 'חדש', ask: 'read' })
  assert.equal(r.push[0]!.title, 'עדכון לצוות', 'the administrator is not the ממ״ש now')
  assert.equal(view(r.state, b, NOW).posts[0]!.waits, true, 'the first members are asked')
})

test('an hour to answer until: a reminder before it, and word to the writer', () => {
  const { s: s0, admin, a, b, c } = team()
  const r = run(s0, a, 'post.add', { text: 'למלא את הטופס', ask: 'read', did: true, until: '11:00' })
  assert.equal(r.push[0]!.title, 'עדכון מהממ״ש · עד 11:00')
  const U = NOW + 3_600_000, p = (s: State) => s.posts[0]!
  assert.deepEqual([p(r.state).until, p(r.state).did, nextStep(r.state)], [U, true, U - 900_000])
  assert.equal(nextAt('09:30', NOW), NOW + 23.5 * 3_600_000, 'an hour that has passed is tomorrow')
  assert.ok(!('step' in view(r.state, a, NOW).posts[0]!))
  let s = run(r.state, b, 'post.answer', { id: r.id, choice: 0 }).state
  assert.equal(runSteps(s, U - 900_001), null)
  const first = runSteps(s, U - 900_000)!
  assert.deepEqual(first.push.map((x) => [x.title, x.body, [...x.to].sort(), x.kind]), [['תזכורת: לבצע עד 11:00', 'למלא את הטופס', [admin, c].sort(), 'always']])
  fails(() => run(first.state, a, 'post.remind', { id: r.id }, U - 800_000), 400)
  assert.equal(nextStep(first.state), U)
  const last = runSteps(first.state, U)!
  assert.deepEqual(last.push.map((x) => [x.title, x.to]), [['חסרות 2 תשובות', [a]]])
  assert.equal(nextStep(last.state), Infinity)
  // Everyone has answered before the hour: told at once, and nothing more when it comes.
  s = run(first.state, admin, 'post.answer', { id: r.id, choice: 0 }).state
  const done = run(s, c, 'post.answer', { id: r.id, choice: 0 })
  assert.deepEqual([done.push.map((x) => [x.title, x.to]), nextStep(done.state)], [[['כולם ביצעו', [a]]], Infinity])
  // Near: halfway. Late, as after a break: only the end. Without a question there is nothing to wait for.
  const near = run(s0, a, 'post.add', { text: 'x', ask: 'read', until: '10:10' }).state
  assert.equal(nextStep(near), NOW + 300_000)
  assert.deepEqual(runSteps(near, NOW + 700_000)!.push.map((x) => x.title), ['חסרות 3 תשובות'])
  assert.equal(p(run(s0, a, 'post.add', { text: 'x', until: '11:00' }).state).until, undefined)
  fails(() => run(s0, a, 'post.add', { text: 'x', ask: 'read', until: '25:00' }), 400)
})

test('putting an update right after it was sent', () => {
  const { s: s0, a, b } = team()
  const r = run(s0, a, 'post.add', { text: 'ב־8 בשער', ask: 'read', until: '11:00' })
  const s = run(r.state, b, 'post.answer', { id: r.id, choice: 0 }).state
  fails(() => run(s, b, 'post.edit', { id: r.id, text: 'x' }), 403)
  fails(() => run(s, a, 'post.edit', { id: r.id, text: ' ' }), 400)
  const e = run(s, a, 'post.edit', { id: r.id, text: 'ב־9 בשער' }, NOW + 60_000)
  assert.deepEqual([e.state.posts[0]!.text, e.state.posts[0]!.edited, e.state.posts[0]!.until, e.state.posts[0]!.got, e.push], ['ב־9 בשער', NOW + 60_000, NOW + 3_600_000, { [b]: 0 }, []])
  const later = run(runSteps(e.state, NOW + 2_700_000)!.state, a, 'post.edit', { id: r.id, text: 'ב־9 בשער', until: '12:00' }, NOW + 2_800_000).state
  assert.deepEqual([later.posts[0]!.until, nextStep(later)], [NOW + 7_200_000, NOW + 6_300_000])
  assert.equal(nextStep(run(later, a, 'post.edit', { id: r.id, text: 'x', until: null }).state), Infinity)
  // Another hour that is near is counted from the change, so nobody is reminded the moment it is made.
  assert.equal(nextStep(run(later, a, 'post.edit', { id: r.id, text: 'x', until: '11:00' }, NOW + 3_000_000).state), NOW + 3_300_000)
})

test('turns: one for each, seen by all, and whoever finishes calls the next', () => {
  const { s: s0, admin, a, b, c } = team()
  const ask = { text: 'שיחות', ask: 'choose', one: true, day: '2026-12-24' }
  const r = run(s0, a, 'post.add', { ...ask, options: ['11:00', '11:15', '11:30', '11:45'] })
  assert.equal(r.push[0]!.title, 'תורים מהממ״ש')
  const go = (s: State, me: string, choice: number | null, now = NOW) => run(s, me, 'post.answer', { id: r.id, choice }, now)
  let s = go(r.state, b, 1).state
  fails(() => go(s, c, 1), 409)
  fails(() => go(s, c, 4), 400)
  fails(() => run(s, a, 'post.answer', { id: r.id, choice: 0, member: c }), 403)
  s = go(s, c, 0).state
  // Everyone sees who is when. Who has not chosen yet, only whoever runs it.
  const seen = view(s, b, NOW).posts[0]!
  assert.deepEqual([seen.got, seen.mine, seen.waits, seen.missing, seen.counts], [{ [b]: 1, [c]: 0 }, 1, false, undefined, undefined])
  assert.deepEqual(view(s, a, NOW).posts[0]!.missing, [admin])
  // Someone who needs none is not asked again; the writer may take one too; moving frees the one before.
  s = go(s, admin, NO_TURN).state
  assert.equal(waiting(s, admin, NOW), 0)
  s = go(go(s, a, 3).state, a, 2).state
  assert.deepEqual(s.posts[0]!.got, { [b]: 1, [c]: 0, [admin]: NO_TURN, [a]: 2 })
  // They go by their order: only whoever is in says it is over, and the next one hears.
  const turn = (st: State, me: string, to: number) => run(st, me, 'post.turn', { id: r.id, to })
  fails(() => turn(s, b, 2), 403)
  const one = turn(s, c, 1)
  assert.deepEqual(one.push.map((p) => [p.title, p.body, p.to]), [['התור שלך', 'שיחות', [b]]])
  fails(() => go(one.state, admin, 0), 400)
  const back = turn(one.state, c, 0)
  assert.deepEqual([back.state.posts[0]!.turn, back.push], [0, []], 'pressed by mistake')
  assert.deepEqual(turn(one.state, a, 2).push, [], 'it is their own turn')
  // Giving up a turn that has come calls the next one as well.
  assert.deepEqual(go(one.state, b, null).push.map((p) => p.to), [[a]])
  assert.deepEqual(go(s, b, null).push, [], 'they have not begun')
  assert.deepEqual(turn(turn(one.state, b, 2).state, a, 3).push, [], 'and at the end there is no one')
  // After their day nobody is asked.
  assert.equal(waiting(r.state, b, NOW + DAY), 1)
  assert.equal(waiting(r.state, b, NOW + 2 * DAY), 0)
  for (const bad of [{ options: ['11:00'] }, { options: ['11:00', '11:00'] }, { options: ['11:00', 'x'] }, { options: ['11:00', '12:00'], day: '2026-12-22' }, { options: Array.from({ length: 41 }, (_, i) => `1${Math.floor(i / 60)}:${String(i).padStart(2, '0')}`) }]) fails(() => run(s0, a, 'post.add', { ...ask, ...bad }), 400)
})

test('a team has a name of its own, and its emblem stays when other things change', () => {
  const first = { team: ' הנמרים ', name: 'אלף', phone: '0500000001', courseStart: '2026-12-06', weeks: 14 }
  assert.equal(create(first, ctx()).team.name, 'הנמרים')
  for (const name of ['', ' ', 'א'.repeat(25)]) fails(() => create({ ...first, team: name }, ctx()), 400)

  const { s, a, b } = team(), dates = { courseStart: '2026-12-13', weeks: 10 }
  s.team.emblem = 'pic1'
  assert.deepEqual(run(s, a, 'team.update', dates).state.team, { name: 'צוות 5', emblem: 'pic1', ...dates }) // as a phone that knows of no names sends it
  assert.deepEqual(run(s, a, 'team.update', { ...dates, name: 'הנמרים', emblem: 'other' }).state.team, { name: 'הנמרים', emblem: 'pic1', ...dates })
  fails(() => run(s, a, 'team.update', { ...dates, name: ' ' }), 400)
  fails(() => run(s, b, 'team.update', { ...dates, name: 'הנמרים' }), 403)
  assert.equal(view(s, b, NOW).team.emblem, 'pic1')
})

test('a title the team adds: like the others, and gone with its place when it is deleted', () => {
  const t = team()
  fails(() => run(t.s, t.b, 'naat.add', { name: 'תרבות' }), 403)
  const added = run(t.s, t.a, 'naat.add', { name: ' נע״ת תרבות ', id: t.b }), key = added.id!
  let s = added.state
  assert.deepEqual([teamTitles(s).at(-1), naatName(s, key), s.naats[key]], [{ key, name: 'תרבות' }, 'נע״ת תרבות', t.b])
  assert.deepEqual(added.push.map((p) => [p.to, p.body]), [[[t.b], 'נע״ת תרבות']])
  for (const name of ['תרבות', 'ניווטים', '', 'נע״ת  ']) fails(() => run(s, t.a, 'naat.add', { name }), 400)
  // One for each person, among these too.
  s = run(s, t.a, 'naat.assign', { key: 'pt', id: t.b }).state
  assert.deepEqual([s.naats.pt, s.naats[key]], [t.b, null])
  s = run(s, t.a, 'naat.assign', { key, id: t.b }).state
  assert.equal(s.naats.pt, null)
  const table = run(s, t.b, 'tracker.add', { key, title: 'ערבים', kind: 'check', metrics: ['ביצע'] })
  s = run(run(table.state, t.b, 'task.add', { title: 'סרט', naat: key }).state, t.b, 'post.add', { key, text: 'ערב צוות', ask: 'read' }).state
  assert.equal(view(s, t.c, NOW).spaces[key]!.posts[0]!.waits, true)
  assert.ok(freeNaats(run(s, t.a, 'naat.assign', { key, id: null }).state).includes(key))
  assert.throws(() => join(s, { name: 'דנה', phone: '0509999999', naat: key }, ctx()), /נע״ת תרבות כבר תפוס/)

  s = run(s, t.a, 'naat.rename', { key, name: 'תרבות וערבים' }).state
  assert.equal(naatName(s, key), 'נע״ת תרבות וערבים')
  fails(() => run(s, t.b, 'naat.delete', { key }), 403)
  for (const type of ['naat.delete', 'naat.rename']) fails(() => run(s, t.a, type, { key: 'pt', name: 'אחר' }), 400)
  const gone = run(s, t.a, 'naat.delete', { key }).state
  assert.deepEqual([gone.own, key in gone.naats, key in gone.spaces, gone.tasks.map((x) => x.naat)], [[], false, false, [null]])
  assert.deepEqual(teamTitles(s).length, 8, 'the old state stays as it was')
  for (let i = 0; i < 12; i++) s = run(gone, t.a, 'naat.add', { name: `סוג ${i}` }).state
  let full = gone
  for (let i = 0; i < 12; i++) full = run(full, t.a, 'naat.add', { name: `סוג ${i}` }).state
  fails(() => run(full, t.a, 'naat.add', { name: 'עוד אחד' }), 400)
})

test('a state from before there were other titles gets them, and keeps what it has', () => {
  const t = team()
  let s = run(t.s, t.a, 'naat.assign', { key: 'pt', id: t.b }).state
  s = run(s, t.b, 'task.add', { title: 'אימון', naat: 'pt' }).state
  const { own: _, wide: __, course: ___, ...rest } = structuredClone(s)
  delete rest.naats[KNOWLEDGE]; delete rest.spaces[KNOWLEDGE]
  const was = JSON.stringify(rest), now = upgrade(rest as State)
  assert.deepEqual(now, s)
  assert.equal(JSON.stringify(rest), was)
  // A phone that kept what an older version showed it can still name what is there.
  assert.equal(naatName({}, 'pt'), 'נע״ת א״ג')
  assert.equal(naatName({}, 'x-1'), 'נע״ת')
})

/** Two teams and what they share, carried between them by hand. */
function course() {
  const one = team(), two = team()
  let c: Course = newCourse(), now = NOW
  const at = (s: State, here: string): State => ({ ...s, course: { ...s.course, here } })
  const all: Record<string, State> = { 5: at(one.s, '5'), 2: at(two.s, '2') }, pushed: Record<string, ReturnType<typeof take>['push']> = {}
  const bring = (by?: [string, string]) => { for (const n of Object.keys(all)) { const r = take(all[n]!, forTeam(c, n), n, ctx(now), by?.[0] === n ? by[1] : undefined); all[n] = r.state; pushed[n] = r.push } }
  const report = () => { for (const n of Object.keys(all)) c = hear(c, n, reportOf(all[n]!), all[n]!.course.rev); const told = { ...pushed }; bring(); Object.assign(pushed, told) }
  const go = (n: string, me: string, type: string, rest: Omit<Action, 'type'> = {}) => {
    const r = act(all[n]!, me, { type, ...rest }, ctx(now))
    // (The course asks the team of whoever is given a title for their name.)
    if (r.errand?.type === 'title.give' && r.errand.to && !r.errand.to.name) { const { team, id } = r.errand.to; r.errand.to.name = (all[team] ? candidates(all[team]!, team).find((x) => x.id === id)?.name : 'מישהו') ?? '' }
    if (r.errand) { assert.deepEqual(r.state, all[n], 'nothing changes here until the course says so'); c = runErrand(c, n, r.errand, ctx(now)); bring([n, me]) } else all[n] = r.state
    report()
    return r.id!
  }
  bring()
  return { one, two, all, pushed, go, see: (n: string, me: string) => view(all[n]!, me, now), later: (ms: number) => { now += ms; return now }, get c() { return c } }
}

test('the course\'s titles: one over each of the team\'s, held by whoever team 5\'s administrator chooses, from any team', () => {
  const { one, two, all, pushed, go, see } = course(), to = (key: string) => see('2', two.a).wide.find((t) => t.key === key)?.holder
  assert.deepEqual(see('2', two.c).wide.map((t) => t.name), [...NAATS.map((n) => n.name), 'ניהול ידע'])
  assert.equal(naatName(all[2]!, 'c-pt'), 'נע״ת א״ג מסלולי')
  assert.deepEqual([see('5', one.admin).leads, see('5', one.a).leads, see('2', two.admin).leads], [true, false, false])
  // Nobody else gives them, adds to them or changes them: not a ממ״ש, and not another team's administrator.
  for (const [n, me] of [['5', one.a], ['5', one.b], ['2', two.a], ['2', two.admin]] as const) for (const [type, rest] of [['naat.assign', { key: 'c-pt', id: me }], ['naat.add', { wide: true, name: 'אחר' }], ['naat.rename', { key: KNOWLEDGE, name: 'אחר' }], ['naat.delete', { key: KNOWLEDGE }]] as const) fails(() => go(n, me, type, rest), 403)

  // Someone of the team itself, and someone of another, whose name the course brings from there.
  go('5', one.admin, 'naat.assign', { key: 'c-pt', id: one.b })
  assert.deepEqual([all[5]!.naats['c-pt'], all[2]!.naats['c-pt'], to('c-pt'), pushed[5]!.map((p) => p.to)], [one.b, null, { team: '5', id: one.b, name: 'בית' }, [[one.b]]])
  go('5', one.admin, 'naat.assign', { key: 'c-nav', team: '2', id: two.c })
  assert.deepEqual([all[2]!.naats['c-nav'], all[5]!.naats['c-nav'], to('c-nav'), pushed[2]!.map((p) => [p.to, p.body])], [two.c, null, { team: '2', id: two.c, name: 'גימל' }, [[[two.c], 'נע״ת ניווטים מסלולי']]])
  fails(() => go('5', one.admin, 'naat.assign', { key: 'c-nav', team: '2', id: 'nobody' }), 404)
  fails(() => go('5', one.admin, 'naat.assign', { key: 'c-nav', team: '9', id: two.c }), 404)
  // One of the course's for each person, beside the one in their own team.
  go('2', two.a, 'naat.assign', { key: 'pt', id: two.c })
  go('5', one.admin, 'naat.assign', { key: 'c-safety', team: '2', id: two.c })
  assert.deepEqual([to('c-nav'), to('c-safety')!.id, all[2]!.naats['c-nav'], all[2]!.naats['c-safety'], all[2]!.naats.pt], [null, two.c, null, two.c, two.c])
  // From one team to another, and to nobody.
  go('5', one.admin, 'naat.assign', { key: 'c-pt', team: '2', id: two.b })
  assert.deepEqual([all[5]!.naats['c-pt'], all[2]!.naats['c-pt']], [null, two.b])
  go('5', one.admin, 'naat.assign', { key: 'c-pt', id: null })
  assert.deepEqual([all[2]!.naats['c-pt'], to('c-pt')], [null, null])
  // Another name in the team is another name everywhere, and whoever leaves their team leaves the title.
  go('2', two.a, 'member.update', { id: two.c, name: 'גימל חדש', phone: '0500000004' })
  assert.equal(see('5', one.a).wide.find((t) => t.key === 'c-safety')!.holder!.name, 'גימל חדש')
  go('2', two.a, 'member.remove', { id: two.c })
  assert.equal(to('c-safety'), null)

  // Others that are added, and what is always there.
  const key = go('5', one.admin, 'naat.add', { wide: true, name: 'נע״ת בטיחות דרכים מסלולי', id: one.b })
  assert.deepEqual([naatName(all[2]!, key), all[5]!.naats[key]], ['נע״ת בטיחות דרכים מסלולי', one.b])
  for (const name of ['בטיחות דרכים', 'א"ג', 'אג']) fails(() => go('5', one.admin, 'naat.add', { wide: true, name }), 400)
  for (const type of ['naat.delete', 'naat.rename']) for (const fixed of [KNOWLEDGE, 'c-pt']) fails(() => go('5', one.admin, type, { key: fixed, name: 'אחר' }), 400)
  go('5', one.admin, 'naat.rename', { key, name: 'דרכים' }); go('5', one.admin, 'naat.delete', { key })
  assert.deepEqual([all[2]!.wide.length, key in all[2]!.spaces], [8, false])
})

test('a team\'s נע״ת reports to the one of the whole course, who sees it by team, and nobody else does', () => {
  const { one, two, all, pushed, go, see, later } = course()
  go('2', two.a, 'naat.assign', { key: 'pt', id: two.b })
  fails(() => go('2', two.b, 'dispatch.add', { key: 'c-pt', text: 'שלושה פטורים' }), 400) // nobody to report to yet
  go('5', one.admin, 'naat.assign', { key: 'c-pt', id: one.b })
  assert.deepEqual(see('5', one.b).under, [{ team: '2', name: 'בית' }, { team: '5' }])
  const id = go('2', two.b, 'dispatch.add', { key: 'c-pt', text: 'שלושה פטורים' })
  assert.deepEqual(pushed[5]!.map((p) => [p.to, p.title, p.body, p.go]), [[[one.b], 'דיווח מצוות 2', 'בית: שלושה פטורים', 'naat-c-pt']])
  const said = (n: string, me: string) => see(n, me).dispatches.map((d) => d.text)
  assert.deepEqual([said('5', one.b), said('2', two.b), said('2', two.a)], Array(3).fill(['שלושה פטורים']))
  assert.deepEqual([said('5', one.admin), said('5', one.a), said('5', one.c), said('2', two.c), see('2', two.b).under], [[], [], [], [], undefined])
  // Only whoever has that subject in the team, or its ממ״ש.
  fails(() => go('2', two.c, 'dispatch.add', { key: 'c-pt', text: 'לא' }), 403)
  fails(() => go('2', two.b, 'dispatch.add', { key: KNOWLEDGE, text: 'לא' }), 403)
  go('2', two.a, 'dispatch.add', { key: 'c-pt', text: 'עוד אחד' })
  assert.deepEqual(said('5', one.b), ['עוד אחד', 'שלושה פטורים'])
  // Taken back by whoever wrote it, in their team only.
  fails(() => go('5', one.b, 'dispatch.delete', { id }), 404)
  fails(() => go('2', two.c, 'dispatch.delete', { id }), 403)
  go('2', two.b, 'dispatch.delete', { id })
  assert.deepEqual([said('5', one.b), said('2', two.b)], [['עוד אחד'], ['עוד אחד']])

  // Asked for: only the נע״ת of the subject in each team, and where there is none their ממ״ש. Not a word to the others.
  const ask = go('5', one.b, 'post.add', { key: 'c-pt', text: 'כמה רצו השבוע?', ask: 'report', until: '20:00' })
  assert.deepEqual([pushed[2]!.map((p) => [p.to, p.title]), pushed[5]!.map((p) => p.to)], [[[[two.b], 'נע״ת א״ג מסלולי מבקש דיווח עד 20:00']], [[one.a]]])
  const there = (n: string, me: string) => see(n, me).spaces['c-pt']!.posts.map((p) => [p.waits, p.teams?.map((t) => t.n)])
  assert.deepEqual([there('2', two.b), there('2', two.a), there('2', two.c), there('5', one.a), there('5', one.admin)], [[[true, undefined]], [], [], [[true, undefined]], []])
  assert.deepEqual(there('5', one.b), [[false, [0, 0]]])
  assert.deepEqual([waiting(all[2]!, two.b, NOW), waiting(all[2]!, two.a, NOW)], [1, 0])
  fails(() => go('2', two.b, 'post.answer', { id: ask, choice: 0 }), 400)
  go('2', two.b, 'dispatch.add', { key: 'c-pt', text: 'כולם', to: ask })
  assert.deepEqual([there('2', two.b), there('5', one.b), said('5', one.b)[0]], [[[false, undefined]], [[false, [1, 0]]], 'כולם'])
  fails(() => go('2', two.b, 'dispatch.add', { key: 'c-pt', text: 'כולם', to: id }), 404)
  // A reminder, and what is told at the hour, are of whoever has not reported.
  later(11 * 60_000)
  go('5', one.b, 'post.remind', { id: ask })
  assert.deepEqual([pushed[2], pushed[5]!.map((p) => [p.to, p.title])], [[], [[[one.a], 'תזכורת: מחכים לדיווח שלך']]])
  const at = Date.parse('2026-12-23T18:00:00Z')
  assert.deepEqual([runSteps(all[2]!, at - 60_000)!.push, runSteps(all[5]!, at)!.push.map((p) => [p.to, p.title])], [[], [[[one.b], 'חסר דיווח מצוות אחד']]])

  // What a team hears of the others' reports is nothing at all.
  const third = JSON.stringify(forTeam(course().c, '3'))
  assert.equal(third.includes('פטורים'), false)
  // With another person in the title the reports go along, and are not news.
  go('5', one.admin, 'naat.assign', { key: 'c-pt', team: '2', id: two.c })
  assert.deepEqual([said('2', two.c).length, said('5', one.b), pushed[2]!.map((p) => p.title)], [2, [], ['נע״ת חדש אצלך']])
})

test('a task from the נע״ת מסלולי is the team\'s נע״ת\'s to do, where there is one', () => {
  const { one, two, all, pushed, go } = course()
  go('5', one.admin, 'naat.assign', { key: 'c-pt', id: one.b })
  go('2', two.a, 'naat.assign', { key: 'pt', id: two.c })
  go('5', one.b, 'task.add', { naat: 'c-pt', title: 'לספור ציוד' })
  assert.deepEqual([all[2]!.tasks[0]!.who, pushed[2]!.map((p) => p.to), all[5]!.tasks[0]!.who, pushed[5]![0]!.to.length], [[two.c], [[two.c]], [], 3])
})

test('a course and a team saved before there was a title over each of the team\'s get them, and keep what somebody added', () => {
  const holder = { team: '2', id: 'm', name: 'דנה' }
  const saved = { rev: 4, titles: [{ key: KNOWLEDGE, name: 'ניהול ידע', holder }, { key: 'c-old', name: 'א"ג', holder: null }], posts: [], tasks: [], reports: {} } as unknown as Course
  const c = upgradeCourse(saved)
  assert.deepEqual(c.titles.map((t) => t.key), ['c-nav', 'c-range', 'c-infosec', 'c-education', 'c-safety', 'c-logistics', KNOWLEDGE, 'c-old'])
  assert.deepEqual([c.titles.find((t) => t.key === KNOWLEDGE)!.holder, c.dispatches], [holder, []])
  assert.deepEqual(upgradeCourse(c), c)
  const { s } = team(), { dispatches: _, ...before } = s.course
  const now = upgrade({ ...s, wide: saved.titles, course: { ...before, rev: 4, here: '2' } } as State)
  assert.deepEqual([now.wide, now.course, now.naats['c-nav'], now.spaces['c-old']], [c.titles, { rev: 4, here: '2', reports: {}, dispatches: [] }, null, { trackers: [], posts: [] }])
  // The one that was there by that name is over the team's.
  assert.deepEqual([overOf(now, 'pt')!.key, underOf(now, 'c-old')!.key, underOf(now, KNOWLEDGE)], ['c-old', 'pt', undefined])
})

test('what a course\'s title sends: only its holder, to everyone, and it is not a team\'s to change', () => {
  const { one, two, all, pushed, go, see, later } = course()
  go('5', one.admin, 'naat.assign', { key: KNOWLEDGE, id: one.b })
  for (const me of [one.a, one.admin, one.c]) {
    fails(() => go('5', me, 'post.add', { key: KNOWLEDGE, text: 'שלום', ask: 'read' }), 403)
    fails(() => go('5', me, 'task.add', { naat: KNOWLEDGE, title: 'משימה' }), 403)
  }
  fails(() => go('5', one.b, 'post.add', { key: KNOWLEDGE, text: 'סקר', ask: 'choose', options: ['כן', 'לא'] }), 400)
  fails(() => go('5', one.b, 'tracker.add', { key: KNOWLEDGE, title: 'טבלה', kind: 'check', metrics: ['א'] }), 403)
  const post = go('5', one.b, 'post.add', { key: KNOWLEDGE, text: 'סיכומים', ask: 'read', until: '13:00' })
  assert.deepEqual([pushed[5]!.length, pushed[5]![0]!.to.includes(one.b), pushed[2]![0]!.to.length], [1, false, 4])
  assert.deepEqual(see('5', one.b).spaces[KNOWLEDGE]!.posts[0]!.teams, [{ team: '2', n: 0, of: 4 }, { team: '5', n: 0, of: 3 }])
  // Every team's ממ״ש follows it among their own people, and only there.
  const followed = see('2', two.a).spaces[KNOWLEDGE]!.posts[0]!
  assert.deepEqual([followed.missing!.length, followed.teams], [4, undefined])
  assert.equal(see('2', two.c).spaces[KNOWLEDGE]!.posts[0]!.missing, undefined)
  go('2', two.c, 'post.answer', { id: post, choice: 0 })
  assert.deepEqual(see('5', one.b).spaces[KNOWLEDGE]!.posts[0]!.teams![0], { team: '2', n: 1, of: 4 })
  for (const type of ['post.edit', 'post.delete']) for (const me of [two.a, two.c]) fails(() => go('2', me, type, { id: post, text: 'אחר' }), 403)
  fails(() => go('2', two.c, 'post.remind', { id: post }), 403)
  const near = run(all[2]!, two.a, 'post.remind', { id: post })
  assert.deepEqual([near.errand, near.push.map((p) => p.to.length)], [undefined, [2]])
  // A reminder goes to whoever has not answered, in every team.
  later(6 * 60_000)
  go('5', one.b, 'post.remind', { id: post })
  assert.deepEqual([pushed[5]![0]!.to.sort(), pushed[2]![0]!.to.includes(two.c), pushed[2]![0]!.to.length], [[one.admin, one.a, one.c].sort(), false, 3])
  fails(() => go('5', one.b, 'post.remind', { id: post }), 400)
  // At the hour each team is reminded by itself, and only the writer is told how it went, over all of them.
  const at = Date.parse('2026-12-23T11:00:00Z')
  assert.equal(nextStep(all[2]!), at - 15 * 60_000)
  assert.deepEqual([runSteps(all[2]!, at)!.push, runSteps(all[5]!, at)!.push.map((p) => p.to)], [[], [[one.b]]])
  assert.match(runSteps(all[5]!, at)!.push[0]!.title + runSteps(all[5]!, at)!.push[0]!.body, /6/)

  const task = go('5', one.b, 'task.add', { naat: KNOWLEDGE, title: 'תיקייה', note: 'עד הערב' })
  assert.deepEqual(see('2', two.c).tasks.map((x) => [x.title, x.done, x.teams]), [['תיקייה', false, undefined]])
  // The team's ממ״ש chooses who does it there, and nothing else.
  fails(() => go('2', two.b, 'task.who', { id: task, who: [two.b] }), 403)
  go('2', two.a, 'task.who', { id: task, who: [two.c] })
  fails(() => go('2', two.a, 'task.update', { id: task, title: 'אחר' }), 403)
  fails(() => go('2', two.b, 'task.tick', { id: task, done: true }), 403)
  go('2', two.c, 'task.tick', { id: task, done: true })
  assert.deepEqual(see('5', one.b).tasks[0]!.teams, [{ team: '2', n: 1, of: 1 }, { team: '5', n: 0, of: 1 }])
  // Changed by whoever sent it, everywhere; who does it and that it is done stay the team's.
  go('5', one.b, 'task.update', { id: task, title: 'שתי תיקיות', due: '2026-12-30' })
  assert.deepEqual(all[2]!.tasks.map((x) => [x.title, x.due, x.who, x.done]), [['שתי תיקיות', '2026-12-30', [two.c], true]])
  // Whoever has the title next goes on from there; a title with something of its still out is not deleted.
  go('5', one.admin, 'naat.assign', { key: KNOWLEDGE, id: one.c })
  fails(() => go('5', one.b, 'task.delete', { id: task }), 403)
  go('5', one.c, 'task.delete', { id: task }); go('5', one.c, 'post.delete', { id: post })
  assert.deepEqual([all[2]!.tasks, all[2]!.spaces[KNOWLEDGE]!.posts], [[], []])
})

test('what arrives late or twice changes nothing', () => {
  const { one, all, go, c: first } = course()
  const old = first
  go('5', one.admin, 'naat.assign', { key: KNOWLEDGE, id: one.b })
  const s = all[2]!
  assert.equal(take(s, old, '2', ctx()).state, s)
  // What a team said before it knew that one of its people was given the title takes nothing from them.
  const given = runErrand(newCourse(), '5', { type: 'title.give', key: KNOWLEDGE, to: { team: '5', id: one.b, name: 'בית' }, by: { id: one.a, name: 'אלף' } }, ctx())
  assert.equal(hear(given, '5', { holds: {}, posts: {}, done: [] }, 0).titles.find((t) => t.key === KNOWLEDGE)!.holder!.name, 'בית')
  assert.equal(hear(given, '5', { holds: {}, posts: {}, done: [] }, given.rev).titles.find((t) => t.key === KNOWLEDGE)!.holder, null)
})

test('a task that each marks for themselves: who has, who is missing, and a reminder only to them', () => {
  const { s: s0, admin, a, b, c } = team()
  const made = run(s0, a, 'task.add', { title: 'טופס הצהרה', who: [], due: null, each: true })
  let s = made.state
  const id = made.id!, seen = (me: string) => view(s, me, NOW).tasks[0]!
  assert.deepEqual(seen(b).each, { n: 0, of: 4, mine: true })
  s = run(s, b, 'task.tick', { id, done: true }).state
  assert.equal(seen(b).done, true, 'done for whoever did it')
  assert.equal(seen(c).done, false, 'and still open for the others')
  assert.deepEqual([seen(c).each!.n, seen(c).each!.got], [1, undefined], 'the names are not for everyone')
  assert.deepEqual([Object.keys(seen(a).each!.got!), seen(a).each!.missing], [[b], [admin, a, c]])

  // Nobody marks for somebody else, but whoever runs it.
  fails(() => run(s, c, 'task.tick', { id, done: true, member: a }), 403)
  s = run(s, a, 'task.tick', { id, done: true, member: c }).state
  assert.equal(seen(c).done, true)
  fails(() => run(s, b, 'task.remind', { id }), 403)
  const reminded = run(s, a, 'task.remind', { id })
  assert.deepEqual(reminded.push[0]!.to, [admin], 'only who is missing, without the sender')
  fails(() => run(reminded.state, a, 'task.remind', { id }), 400)

  // Someone who joins later is not waited for, and can do it too.
  const late = run(s, a, 'member.add', { name: 'דלת', phone: '0500000005' }, NOW + 1000)
  s = late.state
  assert.equal(seen(a).each!.of, 4)
  s = run(s, late.id!, 'task.tick', { id, done: true }).state
  assert.deepEqual([seen(a).each!.n, seen(a).each!.of], [3, 5])
  s = run(s, a, 'member.remove', { id: c }).state
  assert.deepEqual([seen(a).each!.n, seen(a).each!.of], [2, 4])
  // An older app sends the form without a word about it: it stays as it is.
  s = run(s, a, 'task.update', { id, title: 'טופס', who: [], due: null }).state
  assert.equal(seen(a).each!.n, 2)
  s = run(s, a, 'task.update', { id, title: 'טופס', who: [], due: null, each: false }).state
  assert.deepEqual([seen(a).each, seen(a).done], [undefined, false])
  // For one person there is nothing to count.
  s = run(s, a, 'task.add', { title: 'לאחד', who: [b], due: null, each: true }).state
  assert.equal(s.tasks[1]!.each, undefined)
})

test('an exam: each is told only their own grade, and only once it is given out', () => {
  const t = team(), { a, b, c } = t
  let s = run(t.s, a, 'naat.assign', { key: 'safety', id: b }).state
  fails(() => run(s, c, 'exam.add', { title: 'מבחן', naat: 'safety', pass: 70 }), 403)
  fails(() => run(s, b, 'exam.add', { title: 'מבחן', naat: 'pt', pass: 70 }), 403)
  fails(() => run(s, b, 'exam.add', { title: 'מבחן', naat: null, pass: 70 }), 403)
  const made = run(s, b, 'exam.add', { title: 'מבחן בטיחות', naat: 'safety', date: '2026-12-24', pass: 70 }), id = made.id!
  assert.match(made.push[0]!.body, /מבחן בטיחות · מחר/)
  s = made.state
  const seen = (me: string, state = s) => view(state, me, NOW).exams![0]!
  const mark = (member: string, value: unknown, sitting = 'a', me = b) => { s = run(s, me, 'exam.mark', { id, member, value, sitting }).state }

  mark(a, 88); mark(c, 52)
  fails(() => mark(c, 101), 400)
  fails(() => mark(c, 'x'), 400)
  fails(() => mark(c, 60, 'a', c), 403)
  assert.equal(outcomeOf(seen(b), seen(b).marks![a]), 'pass')
  assert.equal(outcomeOf(seen(b), seen(b).marks![c]), 'b')
  assert.deepEqual([seen(c).mine, seen(c).marks, seen(c).given], [undefined, undefined, undefined], 'nothing before it is given')

  const given = run(s, b, 'exam.give', { id })
  assert.deepEqual(given.push[0]!.to.toSorted(), [a, c].toSorted())
  assert.ok(!/\d/.test(given.push[0]!.title + given.push[0]!.body), 'no grade on a locked phone')
  s = given.state
  assert.equal(seen(c).mine!.a, 52)
  assert.ok(!JSON.stringify(view(s, c, NOW)).includes('88'), 'nobody sees another grade')
  assert.equal(seen(a).marks![c]!.a, 52, 'the ממ״ש follows all of them')
  fails(() => run(s, b, 'exam.give', { id }), 400)

  // מועד ב׳: only who needs it hears of its day, and its grade is what counts.
  const second = run(s, b, 'exam.update', { id, title: 'מבחן בטיחות', naat: 'safety', date: '2026-12-24', pass: 70, second: '2026-12-30' })
  assert.deepEqual(second.push.map((p) => p.to), [[c]])
  s = second.state
  assert.equal(run(s, b, 'exam.update', { id, title: 'בטיחות', naat: 'safety', date: null, pass: 70, second: '2026-12-30' }).push.length, 0)
  mark(c, 75, 'b')
  assert.equal(outcomeOf(seen(b), seen(b).marks![c]), 'pass')
  assert.deepEqual([seen(c).mine!.b, untold(seen(b))], [undefined, [c]], 'the new one waits until it is given')
  s = run(s, b, 'exam.give', { id }).state
  assert.deepEqual([seen(c).mine!.a, seen(c).mine!.b], [52, 75])
  fails(() => run(s, b, 'exam.update', { id, title: 'בטיחות', naat: 'safety', pass: null }), 400)

  // Taken away: from their screen as well. And whoever leaves takes theirs along.
  mark(a, null)
  assert.equal(seen(a).mine, undefined)
  s = run(s, a, 'member.remove', { id: c }).state
  assert.deepEqual([s.exams[0]!.marks, s.exams[0]!.given], [{}, {}])
  fails(() => run(s, c, 'exam.delete', { id }), 401)
  assert.equal(run(s, b, 'exam.delete', { id }).state.exams.length, 0)
})

test('an exam without grades: passed or not, and a title that goes leaves its exams to the ממ״ש', () => {
  const t = team(), { a, b, c } = t
  const own = run(t.s, a, 'naat.add', { name: 'רחפנים' }), key = own.state.own[0]!.key
  let s = run(own.state, a, 'naat.assign', { key, id: b }).state
  const { id, state } = run(s, b, 'exam.add', { title: 'הסמכה', naat: key, pass: null })
  s = run(state, b, 'exam.mark', { id, member: c, value: 0 }).state
  assert.deepEqual(s.exams[0]!.marks[c], { a: 0 })
  fails(() => run(s, b, 'exam.mark', { id, member: c, value: 80 }), 400)
  assert.equal(outcomeOf(s.exams[0]!, s.exams[0]!.marks[c]), 'b')
  s = run(s, b, 'exam.need', { id, member: c, need: 'c' }).state
  assert.deepEqual(s.exams[0]!.marks[c], { a: 0, b: 0 })
  s = run(s, b, 'exam.mark', { id, member: c, value: 1, sitting: 'c' }).state
  assert.equal(outcomeOf(s.exams[0]!, s.exams[0]!.marks[c]), 'pass')
  s = run(s, b, 'exam.need', { id, member: c, need: 'b' }).state
  assert.deepEqual(s.exams[0]!.marks[c], { a: 0 })
  s = run(s, a, 'naat.delete', { key }).state
  assert.equal(s.exams[0]!.naat, null)
  assert.equal(view(s, b, NOW).exams![0]!.marks, undefined)
  assert.ok(view(s, a, NOW).exams![0]!.marks)
  // A state from before there were exams.
  const { exams: _, ...old } = s
  assert.deepEqual(upgrade(old as State).exams, [])
})

test('מועד ג׳: who needs it is known without the grades, and each hears only of their own day', () => {
  const t = team(), { a, b, c } = t
  const { id, state } = run(t.s, a, 'exam.add', { title: 'מבחן 1', naat: null, date: '2026-12-20', pass: 70 })
  let s = state
  const exam = () => s.exams[0]!, how = (who: string) => outcomeOf(exam(), exam().marks[who])
  const mark = (member: string, value: unknown, sitting = 'a') => { s = run(s, a, 'exam.mark', { id, member, value, sitting }).state }
  const need = (member: string, need: unknown) => { s = run(s, a, 'exam.need', { id, member, need }).state }
  // Only that they need it: nobody knows the grades.
  need(b, 'c'); need(c, 'b')
  assert.deepEqual([exam().marks[b], exam().marks[c], how(b), how(c)], [{ a: null, b: null }, { a: null }, 'c', 'b'])
  const given = run(s, a, 'exam.give', { id })
  assert.deepEqual(given.push.map((p) => [p.title, p.to.toSorted()]), [['התוצאה שלך מוכנה', [b, c].toSorted()]])
  s = given.state
  assert.deepEqual(untold(view(s, a, NOW).exams![0]!), [])
  const days = { title: 'מבחן 1', naat: null, date: '2026-12-20', pass: 70, second: '2026-12-28', third: '2027-01-04' }
  const set = run(s, a, 'exam.update', { id, ...days })
  assert.deepEqual(set.push.map((p) => [p.to, p.body.slice(-4)]), [[[c], '28.12'.slice(-4)], [[b], ' ב־4.1'.slice(-4)]])
  s = set.state
  // An older app, which says nothing of a third day, does not take it away.
  s = run(s, a, 'exam.update', { id, ...days, third: undefined }).state
  assert.equal(exam().third, '2027-01-04')
  // The grade that was not known is written later, and a grade never goes by saying which מועד they need.
  mark(c, 81, 'b'); assert.equal(how(c), 'pass')
  mark(b, 40); need(b, 'b'); assert.deepEqual([exam().marks[b], how(b)], [{ a: 40 }, 'b'])
  need(b, null); assert.deepEqual(exam().marks[b], { a: 40 })
  mark(b, 55, 'b'); assert.equal(how(b), 'c')
  mark(b, 69, 'c'); assert.equal(how(b), 'fail')
  mark(b, 70, 'c'); assert.equal(how(b), 'pass')
  assert.deepEqual(needing({ pass: 70 }, { a: null }, null), {})
  need(c, null); mark(c, null, 'b'); assert.equal(exam().marks[c], undefined)
  // A state from before there was one.
  const { third: _, ...old } = exam()
  assert.equal(upgrade({ ...s, exams: [old as typeof s.exams[0]] }).exams[0]!.third, null)
})

test('the list a ממ״ש keeps: nobody else sees it, and the phone reminds only them', () => {
  const t = team(), { admin, a, b } = t
  assert.equal(momentOf('2026-12-23', '10:00'), NOW)
  assert.equal(clock(momentOf('2026-07-01', '00:30')).date, '2026-07-01')
  for (const day of ['2026-03-27', '2026-10-25']) assert.deepEqual(clock(momentOf(day, '12:15')), { date: day, minutes: 735 }, 'also on the day the clock changes')
  fails(() => run(t.s, b, 'memo.add', { text: 'משהו' }), 403)
  fails(() => run(t.s, a, 'memo.add', { text: '  ' }), 400)
  fails(() => run(t.s, a, 'memo.add', { text: 'משהו', day: '2026-12-23', time: '09:00' }), 400)
  const made = run(t.s, a, 'memo.add', { text: 'להגיד לבית להביא קיטבג', day: '2026-12-23', time: '18:00', id: 'from-the-phone' })
  assert.deepEqual([made.id, made.tell, made.push], ['from-the-phone', [a], []])
  let s = run(made.state, a, 'memo.add', { text: 'לבדוק מפתחות' }).state
  assert.equal(view(s, a, NOW).memos!.length, 2)
  // Not even the administrator, whose list is their own.
  for (const who of [b, admin]) assert.ok(!JSON.stringify(view(s, who, NOW)).includes('קיטבג'))
  fails(() => run(s, admin, 'memo.tick', { id: made.id, done: true }), 404)
  fails(() => run(s, admin, 'memo.delete', { id: made.id }), 404)

  const at = momentOf('2026-12-23', '18:00')
  assert.equal(nextStep(s), at)
  assert.equal(nextStep(run(s, a, 'memo.tick', { id: made.id, done: true }).state), Infinity, 'what was ticked does not ring')
  assert.equal(runSteps(s, at - 1), null)
  const rang = runSteps(s, at)!
  assert.deepEqual(rang.push.map((p) => [p.to, p.title, p.body, p.go]), [[[a], 'לא לשכוח', 'להגיד לבית להביא קיטבג', 'memos']])
  assert.equal(nextStep(rang.state), Infinity, 'once')
  // Other words leave it as it was. Another hour rings again, and none is none.
  const later = at + 60_000, edit = (state: State, rest: object) => run(state, a, 'memo.edit', { id: made.id, text: 'להגיד לבית', ...rest }, later).state
  assert.equal(nextStep(edit(rang.state, { day: '2026-12-23', time: '18:00' })), Infinity)
  assert.equal(nextStep(edit(rang.state, { day: '2026-12-23', time: '19:30' })), momentOf('2026-12-23', '19:30'))
  assert.equal(edit(rang.state, {}).memos[0]!.remind, undefined)
  // Ticked before its hour and opened again after it: it does not ring late.
  const back = run(run(s, a, 'memo.tick', { id: made.id, done: true }).state, a, 'memo.tick', { id: made.id, done: false }, later).state
  assert.equal(nextStep(back), Infinity)

  // The next ממ״ש begins with an empty list, and whoever was before still has theirs.
  s = run(s, a, 'mamash.give', { id: b }).state
  assert.deepEqual([view(s, b, NOW).memos, view(s, a, NOW).memos!.length], [[], 2])
  fails(() => run(s, a, 'memo.add', { text: 'עוד' }), 403)
  s = run(s, a, 'memo.tick', { id: made.id, done: true }).state
  assert.equal(view(s, a, NOW + 15 * 86_400_000).memos!.length, 1, 'what was ticked goes after two weeks')
  assert.equal(run(s, admin, 'member.remove', { id: a }).state.memos.length, 0)

  // A full list: the oldest that was ticked makes room.
  let full = t.s
  for (let i = 0; i < 100; i++) full = run(full, a, 'memo.add', { text: `דבר ${i}` }).state
  fails(() => run(full, a, 'memo.add', { text: 'עוד' }), 400)
  full = run(full, a, 'memo.tick', { id: full.memos[5]!.id, done: true }).state
  full = run(full, a, 'memo.add', { text: 'עוד' }).state
  assert.deepEqual([full.memos.length, full.memos.some((m) => m.text === 'דבר 5')], [100, false])
  const { memos: _, ...old } = full
  assert.deepEqual(upgrade(old as State).memos, [])
})

test('a practical certification: done or not yet, and everyone sees their own at once', () => {
  const t = team(), a = t.a, b = t.b, c = t.c
  let { id, state: s } = run(t.s, a, 'exam.add', { title: 'הסמכת קשר', naat: null, skill: true, pass: 70 })
  const e = () => s.exams[0]!, seen = (me: string) => view(s, me, NOW).exams![0]!
  assert.deepEqual([e().skill, e().pass, howIs(e(), null)], [true, null, 'טרם ביצע'])
  const done = run(s, a, 'exam.mark', { id, member: b, value: true }); s = done.state
  assert.deepEqual([e().marks[b], seen(b).mine!.a, seen(c).mine, done.push.length], [{ a: 1 }, 1, undefined, 0])
  assert.equal(howIs(e(), outcomeOf(e(), e().marks[b])), 'ביצע')
  assert.ok(!JSON.stringify(seen(c)).includes(b))
  s = run(s, a, 'exam.need', { id, member: c, need: 'b' }).state
  assert.equal(outcomeOf(seen(c), seen(c).mine), 'b')
  fails(() => run(s, a, 'exam.give', { id }), 400)
  s = run(s, a, 'exam.mark', { id, member: b, value: null }).state
  assert.deepEqual([e().marks[b], seen(b).mine], [undefined, undefined])
  // What was opened as an exam without grades becomes one with all that is in it, and an exam with grades does not.
  s = run(s, a, 'exam.add', { title: 'ירי', naat: null, pass: null }).state
  const other = s.exams[1]!.id; s = run(s, a, 'exam.mark', { id: other, member: b, value: 1 }).state
  assert.equal(view(s, b, NOW).exams![1]!.mine, undefined)
  s = run(s, a, 'exam.update', { id: other, title: 'ירי', naat: null, skill: true }).state
  assert.deepEqual([s.exams[1]!.skill, view(s, b, NOW).exams![1]!.mine!.a], [true, 1])
  s = run(s, a, 'exam.update', { id: other, title: 'ירי', naat: null, pass: null }).state
  assert.ok(!('skill' in s.exams[1]!))
  s = run(s, a, 'exam.add', { title: 'עיוני', naat: null, pass: 70 }).state
  const third = s.exams[2]!.id; s = run(s, a, 'exam.mark', { id: third, member: b, value: 90 }).state
  fails(() => run(s, a, 'exam.update', { id: third, title: 'עיוני', naat: null, skill: true }), 400)
})

test('an exam that was passed without a known grade, and all the others at once', () => {
  const t = team(), a = t.a, b = t.b, c = t.c
  let { id, state: s } = run(t.s, a, 'exam.add', { title: 'מבחן 1', naat: null, date: '2026-12-20', pass: 70 })
  const e = () => s.exams[0]!, how = (who: string) => outcomeOf(e(), e().marks[who])
  s = run(s, a, 'exam.need', { id, member: b, need: 'b' }).state
  s = run(s, a, 'exam.mark', { id, member: b, value: true, sitting: 'b' }).state
  assert.deepEqual([e().marks[b], how(b)], [{ a: null, b: true }, 'pass'])
  const rest = s.members.map((m) => m.id)
  fails(() => run(s, c, 'exam.rest', { id, ids: rest }), 403)
  s = run(s, a, 'exam.rest', { id, ids: [...rest, c, 'nobody', 7] }).state
  assert.deepEqual([e().marks[b], e().marks[c], how(c), Object.keys(e().marks).length], [{ a: null, b: true }, { a: true }, 'pass', rest.length])
  fails(() => run(s, a, 'exam.rest', { id, ids: rest }), 400)
  // The grade may come later, and it is what counts then.
  const given = run(s, a, 'exam.give', { id }); assert.ok(given.push.every((p) => p.title === 'התוצאה שלך מוכנה'))
  s = run(given.state, a, 'exam.mark', { id, member: c, value: 64 }).state
  assert.deepEqual([how(c), untold(e())], ['b', [c]])
  s = run(s, a, 'exam.need', { id, member: b, need: 'c' }).state
  assert.deepEqual(e().marks[b], { a: null, b: null })
  assert.deepEqual([isLeft(e(), null, '2026-12-19'), isLeft(e(), null, '2026-12-20'), isLeft(e(), 'pass', '2026-12-30'), isLeft(e(), 'c', '2026-12-01')], [false, true, false, true])
})

test('the same exam is not opened twice', () => {
  const t = team(), a = t.a
  let { id, state: s } = run(t.s, a, 'exam.add', { title: 'מבחן 12', naat: null, pass: 70 })
  for (const title of ['מבחן 12', ' 12 ', 'המבחן  "12"', 'מבחן 12.']) fails(() => run(s, a, 'exam.add', { title, naat: null, pass: 70 }), 400)
  // What is learnt and what is practised are two things.
  s = run(s, a, 'exam.add', { title: '12', naat: null, skill: true }).state
  s = run(s, a, 'exam.add', { title: 'מבחן 13', naat: null, pass: 70 }).state
  fails(() => run(s, a, 'exam.update', { id, title: 'מבחן 13', naat: null, pass: 70 }), 400)
  s = run(s, a, 'exam.update', { id, title: 'מבחן 12', naat: null, pass: 60 }).state
  // Two that were there before this are both still open to change.
  s.exams[2]!.title = 'מבחן 12'
  assert.equal(run(s, a, 'exam.update', { id, title: 'מבחן 12', naat: null, pass: 55 }).state.exams[0]!.pass, 55)
})

test('an exam is over once everybody whose it is has passed, and goes on again when somebody has not', () => {
  const t = team(), { a, b, c } = t, all = t.s.members.map((m) => m.id)
  let { id, state: s } = run(t.s, a, 'exam.add', { title: 'מבחן 12', naat: null, pass: 70 })
  const over = (who = a, which = id) => { const v = view(s, who, NOW); return isOver(v, v.exams!.find((e) => e.id === which)!) }
  assert.equal(over(), false)
  for (const m of all) s = run(s, a, 'exam.mark', { id, member: m, value: m === b ? 52 : 80 }).state
  assert.equal(over(), false)
  // Whoever did not pass, or only waits for a grade, still has it ahead.
  s = run(s, a, 'exam.mark', { id, member: b, value: 'sat', sitting: 'b' }).state
  assert.equal(over(), false)
  s = run(s, a, 'exam.mark', { id, member: b, value: 75, sitting: 'b' }).state
  assert.equal(over(), true)
  // Nobody else is told how everyone did, also not by this.
  assert.equal(over(c), false)
  const seen = boardOf(s, {})
  assert.equal(isOver(seen, seen.exams[0]!), true)
  // Somebody new has it all ahead of them.
  s = run(s, a, 'member.add', { names: ['גל לוי'] }).state
  assert.equal(over(), false)
  // Of one that is only for some, only they count.
  const few = run(s, a, 'exam.add', { title: 'קשר', naat: null, skill: true, who: [b, c] }); s = run(few.state, a, 'exam.mark', { id: few.id, member: b, value: true }).state
  assert.equal(over(a, few.id), false)
  s = run(s, a, 'exam.mark', { id: few.id, member: c, value: true }).state
  assert.equal(over(a, few.id), true)
})

test('who has done what, as a message: without grades unless they are asked for', () => {
  const t = team(), { a, b, c } = t, all = t.s.members.map((m) => m.id)
  let { id, state: s } = run(t.s, a, 'exam.add', { title: 'מבחן 12', naat: null, date: '2026-12-10', pass: 70 })
  const list = (o = {}) => { const v = view(s, a, NOW); return examText(v, v.exams!, { today: '2026-12-20', ...o }).replaceAll('\u00a0', ' ') }
  assert.match(list(), /עוד לא נרשמו תוצאות/)
  s = run(s, a, 'exam.mark', { id, member: b, value: 52 }).state
  s = run(s, a, 'exam.mark', { id, member: b, value: 81, sitting: 'b' }).state
  s = run(s, a, 'exam.mark', { id, member: c, value: 43 }).state
  s = run(s, a, 'exam.update', { id, title: 'מבחן 12', naat: null, date: '2026-12-10', pass: 70, second: '2026-12-31' }).state
  const skill = run(s, a, 'exam.add', { title: 'קשר', naat: null, skill: true }); s = run(skill.state, a, 'exam.rest', { id: skill.id, ids: all }).state
  for (const o of [{}, { names: true }, { names: true, left: true }]) assert.ok(!/81|43|52/.test(list(o)))
  assert.match(list(), /\*מבחן 12\*\n✅ עברו \(1\): בית\n🔁 מועד ב׳ ב־31\.12 \(1\): גימל\n⏳ טרם נבחנו \(2\): /)
  assert.match(list(), /\*קשר\*\n✅ כולם ביצעו/)
  assert.match(list({ grades: true }), /עברו \(1\): בית 81 \(מועד ב׳\)\n.*גימל 43/)
  assert.match(list({ names: true, grades: true }), /\*בית\*\n✅ .*מבחן 12: 81 \(מועד ב׳\)/)
  assert.match(list({ names: true }), /\*גימל\*\n✅ קשר\n⏳ מבחן 12 – מועד ב׳ ב־31\.12/)
  assert.ok(!list({ names: true, left: true }).includes('בית'))
  // All of it in one: each exam, and then what each has left.
  assert.match(list({ full: true }), /^\*סיכום מבחנים והסמכות · [^]*\*מבחן 12\*\n✅ עברו[^]*\*קשר\*\n✅ כולם ביצעו[^]*\*מה נשאר לכל אחד\*\n[^]*גימל: מבחן 12 – מועד ב׳ ב־31\.12[^]*\n✅ השלימו הכול \(1\): בית$/)
  assert.ok(!/81|43|52/.test(list({ full: true })) && /בית 81/.test(list({ full: true, grades: true })))
  s = run(s, a, 'exam.rest', { id, ids: all }).state; s = run(s, a, 'exam.mark', { id, member: c, value: 70, sitting: 'b' }).state
  assert.match(list({ names: true }), /✅ כולם השלימו הכול$/)
})

test('whoever has been to an exam is written before there is a result', () => {
  const t = team(), { a, b, c } = t, all = t.s.members.map((m) => m.id)
  let { id, state: s } = run(t.s, a, 'exam.add', { title: 'מבחן 12', naat: null, date: '2026-12-20', pass: 70 })
  const e = () => s.exams[0]!, how = (who: string) => outcomeOf(e(), e().marks[who]), seen = (me: string) => view(s, me, NOW).exams![0]!
  const mark = (member: string, value: unknown, sitting = 'a') => { s = run(s, a, 'exam.mark', { id, member, value, sitting }).state }
  fails(() => run(s, c, 'exam.mark', { id, member: b, value: 'sat' }), 403)
  mark(b, 'sat'); assert.deepEqual([e().marks[b], how(b), howIs(e(), 'sat')], [{ a: 'sat' }, 'sat', 'ממתין לציון'])
  assert.equal(isLeft(e(), 'sat', '2027-01-30'), false)
  // It is not a result, and there is nothing to give out.
  assert.deepEqual([untold(e()), seen(b).mine], [[], undefined]); fails(() => run(s, a, 'exam.give', { id }), 400)
  // All the others at once. Whoever has something written stays as they are.
  mark(c, 44)
  s = run(s, a, 'exam.rest', { id, ids: all, value: 'sat' }).state
  assert.deepEqual([how(b), how(c), e().marks[a]], ['sat', 'b', { a: 'sat' }])
  fails(() => run(s, a, 'exam.rest', { id, ids: all, value: 'sat' }), 400)
  // The second time: the first grade stays, and what they are told no longer says that they need it.
  s = run(s, a, 'exam.give', { id }).state; assert.equal(seen(c).mine!.a, 44)
  mark(c, 'sat', 'b'); assert.deepEqual([e().marks[c], how(c), untold(e())], [{ a: 44, b: 'sat' }, 'sat', []])
  assert.deepEqual([outcomeOf(e(), seen(c).mine), e().given[c]!.b], ['sat', undefined])
  mark(c, null, 'b'); assert.deepEqual([how(c), outcomeOf(e(), seen(c).mine)], ['b', 'b'])
  mark(c, 'sat', 'b')
  // Those who wait have passed, each in their own time; and whoever only waits is not told anything.
  const passed = run(s, a, 'exam.rest', { id, ids: [b, c] }).state
  assert.deepEqual([passed.exams[0]!.marks[b], passed.exams[0]!.marks[c], passed.exams[0]!.marks[a]], [{ a: true }, { a: 44, b: true }, { a: 'sat' }])
  mark(b, 91); mark(c, 72, 'b')
  const given = run(s, a, 'exam.give', { id }); s = given.state
  assert.deepEqual([given.push.map((p) => p.title), seen(a).mine, seen(b).mine!.a, seen(c).mine!.b], [['הציון שלך מוכן'], undefined, 91, 72])
  // A grade that was a mistake goes from their screen too.
  mark(b, 'sat'); assert.deepEqual([how(b), seen(b).mine, untold(e())], ['sat', undefined, []])
  s = run(s, a, 'exam.need', { id, member: b, need: 'b' }).state; assert.deepEqual([e().marks[b], how(b)], [{ a: null }, 'b'])
  fails(() => run(s, a, 'exam.mark', { id, member: b, value: 'was there' }), 400)
})

test('to have been to what is practical is to have done it, and where there are no grades one waits for a result', () => {
  const t = team(), { a, b, c } = t
  let { id, state: s } = run(t.s, a, 'exam.add', { title: 'ירי', naat: null, pass: null })
  s = run(s, a, 'exam.mark', { id, member: b, value: 'sat' }).state
  s = run(s, a, 'exam.mark', { id, member: c, value: 1 }).state
  assert.deepEqual([outcomeOf(s.exams[0]!, s.exams[0]!.marks[b]), howIs(s.exams[0]!, 'sat')], ['sat', 'ממתין לתוצאה'])
  assert.equal(run(s, a, 'exam.rest', { id, ids: [b] }).state.exams[0]!.marks[b]!.a, 1)
  s = run(s, a, 'exam.update', { id, title: 'ירי', naat: null, skill: true }).state
  assert.deepEqual([s.exams[0]!.marks[b], view(s, b, NOW).exams![0]!.mine!.a], [{ a: 1 }, 1])
  s = run(s, a, 'exam.mark', { id, member: a, value: 'sat' }).state; assert.deepEqual(s.exams[0]!.marks[a], { a: 1 })
})

test('the message says who has been to it and waits', () => {
  const t = team(), { a, b, c } = t, all = t.s.members.map((m) => m.id)
  let { id, state: s } = run(t.s, a, 'exam.add', { title: 'מבחן 12', naat: null, date: '2026-12-10', pass: 70 })
  const list = (o = {}) => { const v = view(s, a, NOW); return examText(v, v.exams!, { today: '2026-12-20', ...o }).replaceAll('\u00a0', ' ') }
  s = run(s, a, 'exam.mark', { id, member: b, value: 'sat' }).state
  assert.match(list(), /📝 נבחנו, ממתינים לציון \(1\): בית\n⏳ טרם נבחנו \(3\): /)
  assert.match(list({ names: true }), /\*בית\*\n📝 מבחן 12 – ממתין לציון/)
  assert.ok(!list({ names: true, left: true }).includes('בית'))
  s = run(s, a, 'exam.rest', { id, ids: all, value: 'sat' }).state
  assert.match(list(), /📝 כולם נבחנו, ממתינים לציון$/)
  assert.match(list({ names: true, left: true }), /✅ לאף אחד לא נשאר מה להשלים, וממתינים לתוצאות$/)
  s = run(s, a, 'exam.mark', { id, member: c, value: 90 }).state
  assert.match(list(), /✅ עברו \(1\): גימל\n📝 נבחנו, ממתינים לציון \(3\): /)
})

test('an exam that only some of the team have to do', () => {
  const { s: start, a, b, c } = team(), more = run(start, a, 'member.add', { name: 'הא', phone: '0509999999' }), d = more.id, all = more.state.members.map((m) => m.id)
  const fields = { title: 'מבחן 12', naat: null, date: '2027-01-10', pass: 70 }
  const added = run(more.state, a, 'exam.add', { ...fields, who: [b, c, b] }); let s = added.state; const id = added.id
  const e = () => s.exams[0]!, sees = (me: string) => view(s, me, NOW).exams!.length
  assert.deepEqual([e().who, added.push.map((p) => p.to)], [[b, c], [[b, c]]])
  // It is there for them and for whoever runs it, and only the latter knows whose else it is.
  assert.deepEqual([sees(a), sees(b), sees(d), 'who' in view(s, b, NOW).exams![0]!, view(s, a, NOW).exams![0]!.who], [1, 1, 0, false, [b, c]])
  fails(() => run(s, a, 'exam.add', { ...fields, title: 'מבחן 13', who: ['nobody'] }), 404)
  // All the others at once are the others of those.
  assert.deepEqual(Object.keys(run(s, a, 'exam.rest', { id, ids: all }).state.exams[0]!.marks).sort(), [b, c].sort())
  s = run(s, a, 'exam.mark', { id, member: b, value: 90 }).state; s = run(s, a, 'exam.mark', { id, member: c, value: 50 }).state; s = run(s, a, 'exam.give', { id }).state
  // An older app says nothing of whose it is, and it stays.
  s = run(s, a, 'exam.update', { id, ...fields, second: null }).state; assert.deepEqual(e().who, [b, c])
  // Whoever is added hears of it. What was written of whoever was taken off is not lost, but nobody sees it, and they hear of no מועד ב׳.
  const moved = run(s, a, 'exam.update', { id, ...fields, second: '2027-01-20', who: [b, d] }); s = moved.state
  assert.deepEqual([moved.push.map((p) => [p.title, p.to]), sees(c), sees(d), e().marks[c]], [[['מבחן חדש', [d]]], 0, 1, { a: 50 }])
  s = run(s, a, 'exam.mark', { id, member: c, value: null }).state; s = run(s, a, 'exam.update', { id, ...fields, second: null, who: [b, d] }).state
  assert.deepEqual([untold(e()), e().who], [[], [b, d]])
  // An older app shows everyone: writing a result of someone makes it theirs.
  s = run(s, a, 'exam.mark', { id, member: c, value: 71 }).state; assert.deepEqual([e().who, untold(e())], [[b, d, c], [c]])
  // For the whole team again, and nobody is told twice.
  const whole = run(s, a, 'exam.update', { id, ...fields, second: null, who: [] }); assert.ok(!('who' in whole.state.exams[0]!)); assert.ok(whole.push.every((p) => !p.to.some((x) => [b, c, d].includes(x))))
  // The last of them leaving does not make it everyone's.
  s = run(s, a, 'exam.update', { id, ...fields, second: null, who: [d] }).state; s = run(s, a, 'member.remove', { id: d }).state
  assert.deepEqual([e().who, sees(b)], [[], 0])
})

test('the message of an exam for some names them, and is not for the others', () => {
  const t = team(), { a, b, c } = t
  let { id, state: s } = run(t.s, a, 'exam.add', { title: 'מבחן 12', naat: null, date: '2026-12-25', pass: 70, who: [b, c] })
  const list = (o = {}) => { const v = view(s, a, NOW); return examText(v, v.exams!, { today: '2026-12-20', ...o }).replaceAll('\u00a0', ' ') }
  assert.match(list(), /📅 ב־25\.12\n👥 צריכים לעשות \(2\): בית, גימל$/)
  s = run(s, a, 'exam.rest', { id, ids: [b, c], value: 'sat' }).state; assert.match(list(), /📝 נבחנו, ממתינים לציון \(2\): בית, גימל$/)
  s = run(s, a, 'exam.rest', { id, ids: [b, c] }).state; assert.match(list(), /✅ עברו \(2\): בית, גימל$/)
  assert.match(list({ names: true }), /\*השלימו הכול \(2\)\*\n✅ בית, גימל$/)
})

test('someone of the team who is not in the app is only a name', () => {
  const t = team(), { a, b, c, admin } = t, later = NOW + 60_000
  let s = run(t.s, a, 'post.add', { text: 'לפני', ask: 'read' }).state
  s = run(s, a, 'exam.add', { title: 'מבחן 12', naat: null, date: null, pass: 80 }).state
  const added = run(s, a, 'member.add', { names: [' דלת ', 'הא', 'הא'] }, later); s = added.state
  const [d, h] = s.members.slice(-2).map((m) => m.id) as [string, string], seen = (me: string, now = later) => view(s, me, now)
  assert.deepEqual([added.id, s.members.slice(-2).map((m) => [m.name, m.phone, inApp(m)]), added.push], [d, [['דלת', '', false], ['הא', '', false]], []])
  // Everyone is there once, and only a ממ״ש adds.
  assert.throws(() => run(s, a, 'member.add', { names: ['וו', 'בית', 'דלת'] }), /כבר בצוות: בית, דלת/)
  fails(() => run(s, a, 'member.add', { names: [] }), 400); fails(() => run(s, a, 'member.add', { names: ['א', ' '] }), 400); fails(() => run(s, b, 'member.add', { names: ['וו'] }), 403)
  fails(() => run(s, a, 'member.add', { names: Array.from({ length: 60 }, (_, i) => `חייל ${i}`) }), 400)

  // What others write of people is written of them too.
  const e = s.exams[0]!.id
  s = run(s, a, 'exam.mark', { id: e, member: d, value: 'no' }, later).state
  assert.deepEqual([s.exams[0]!.marks[d], outcomeOf(s.exams[0]!, s.exams[0]!.marks[d])], [{ a: null }, 'b'])
  s = run(s, a, 'task.add', { title: 'מסמכים', who: [], each: true }, later).state
  const task = s.tasks.at(-1)!.id
  assert.deepEqual(new Set(seen(a).tasks.at(-1)!.each!.missing), new Set([admin, a, b, c, d, h]))
  s = run(s, a, 'task.tick', { id: task, member: d, done: true }, later).state
  assert.equal(seen(a).tasks.at(-1)!.each!.n, 1)

  // A count is of them too, and whoever counts marks them. Nothing else waits for their answer, and nobody writes to them.
  const count = run(s, a, 'post.add', { text: '', ask: 'count' }, later); s = count.state
  assert.deepEqual([seen(a).posts.find((p) => p.id === count.id)!.missing, count.push[0]!.to], [[admin, b, c, d, h], [admin, b, c]])
  s = run(s, a, 'post.answer', { id: count.id!, member: d, choice: 0 }, later).state
  const read = run(s, a, 'post.add', { text: 'חדש', ask: 'read' }, later); s = read.state
  assert.deepEqual(seen(a).posts.find((p) => p.id === read.id)!.missing, [admin, b, c])
  for (const id of [admin, b, c]) for (const p of [count.id!, read.id!]) s = run(s, id, 'post.answer', { id: p, choice: 0 }, later).state
  assert.deepEqual(seen(a).posts.find((p) => p.id === count.id)!.missing, [h])
  assert.throws(() => run(s, a, 'post.remind', { id: count.id! }, later), /לא באפליקציה/)
  assert.throws(() => run(s, a, 'post.remind', { id: read.id! }, later), /כולם כבר ענו/)
  assert.ok(run(s, a, 'event.add', E1, later).state && !schedulePush(run(s, a, 'event.add', E1, later).state, [E1.date], [], later, {})?.to.includes(d))

  // They hold no title.
  fails(() => run(s, a, 'naat.assign', { key: 'pt', id: d }), 400); fails(() => run(s, a, 'mamash.give', { id: d }), 400)
  assert.equal(candidates(s, '5').some((x) => x.id === d), false)

  // With a number they come in, with everything that was written. What was said before that does not wait for them.
  s = run(s, a, 'member.update', { id: d, name: 'דלת', phone: '' }, later).state; assert.equal(inApp(s.members.find((m) => m.id === d)!), false)
  s = run(s, a, 'member.update', { id: d, name: 'דלת', phone: '0500000009' }, later + 1000).state
  assert.deepEqual([s.exams[0]!.marks[d], seen(d, later + 2000).posts.filter((p) => p.waits).length, waiting(s, d, later + 2000), seen(a, later + 2000).tasks.at(-1)!.each!.got![d] !== undefined], [{ a: null }, 0, 0, true])
  fails(() => run(s, a, 'member.update', { id: d, name: 'דלת', phone: '' }), 400)
  s = run(s, a, 'post.add', { text: 'אחרי', ask: 'read' }, later + 3000).state
  assert.equal(waiting(s, d, later + 4000), 1)
})

test('a name whose person signed up by the link becomes one with them', () => {
  const t = team(), { a, b } = t, add = (s: State, name: string, tel: string, now: number) => join(s, { name, phone: tel }, ctx(now))
  let s = run(t.s, a, 'member.add', { names: ['דלת', 'הא וו'] }, NOW).state
  const [d, h] = s.members.slice(-2).map((m) => m.id) as [string, string]
  let id = run(s, a, 'exam.add', { title: 'מבחן 12', naat: null, date: null, pass: 80, who: [b, d] }); s = id.state
  const e = () => s.exams[0]!, exam = e().id
  s = run(s, a, 'exam.mark', { id: exam, member: d, value: 91 }).state; s = run(s, a, 'exam.give', { id: exam }).state
  s = run(s, a, 'task.add', { title: 'מסמכים', who: [b, d], each: true }).state; s = run(s, a, 'task.tick', { id: s.tasks[0]!.id, member: d, done: true }).state
  s = run(s, a, 'naat.assign', { key: 'pt', id: a }).state
  const table = run(s, a, 'tracker.add', { key: 'pt', title: 'כושר', metrics: ['ריצה'], kind: 'number' }); s = table.state
  const tracker = s.spaces.pt!.trackers[0]!, metric = tracker.metrics[0]!.id
  s = run(s, a, 'tracker.set', { key: 'pt', id: tracker.id, metric, member: d, week: 1, value: 14 }).state
  const twins = (me = a) => view(s, me, NOW + 9000).twins
  assert.deepEqual([twins(), twins(b)], [[], undefined])
  // A name, or a part of it. Two who may be the one are nobody's twin.
  const one = add(s, 'דלת כהן', '0500000011', NOW + 1000); s = one.state
  assert.deepEqual(twins(), [[d, one.id]])
  const two = add(s, 'דלת לוי', '0500000012', NOW + 2000)
  assert.deepEqual(view(two.state, a, NOW + 9000).twins, [])
  assert.deepEqual(view(add(s, 'הא', '0500000013', NOW + 2000).state, a, NOW + 9000).twins!.map(([x]) => x), [d, h])

  s = run(s, a, 'tracker.set', { key: 'pt', id: tracker.id, metric, member: one.id!, week: 2, value: 15 }).state
  fails(() => run(s, b, 'member.merge', { id: d, into: one.id! }), 403); fails(() => run(s, a, 'member.merge', { id: b, into: one.id! }), 400); fails(() => run(s, a, 'member.merge', { id: d, into: h }), 400)
  const before = s.members.length
  s = run(s, a, 'member.merge', { id: d, into: one.id! }, NOW + 9000).state
  assert.deepEqual([s.members.length, s.members.some((m) => m.id === d), JSON.stringify(s).includes(`"${d}"`)], [before - 1, false, false])
  assert.deepEqual([e().who, e().marks, e().given[one.id!]!.a, s.tasks[0]!.who, !!s.tasks[0]!.each![one.id!]], [[b, one.id], { [one.id!]: { a: 91 } }, 91, [b, one.id], true])
  assert.deepEqual(s.spaces.pt!.trackers[0]!.values[metric], { [one.id!]: { 1: 14, 2: 15 } })
  assert.deepEqual([twins(), view(s, one.id!, NOW + 9000).exams![0]!.mine!.a], [[], 91])

  // Where something is written of both, what is written of whoever is in the app stays.
  s = run(s, a, 'exam.update', { id: exam, title: 'מבחן 12', naat: null, date: null, pass: 80, who: [] }).state
  s = run(s, a, 'exam.mark', { id: exam, member: h, value: 60 }).state; s = run(s, a, 'exam.give', { id: exam }).state
  s = run(s, a, 'member.merge', { id: h, into: one.id! }).state
  assert.deepEqual([e().marks, e().given[one.id!]!.a], [{ [one.id!]: { a: 91 } }, 91])
})

test('whoever did not pass goes on to the next מועד, also when nobody knows the grade', () => {
  const t = team(), { a, b } = t, both = [run(t.s, a, 'exam.add', { title: 'מבחן 12', naat: null, date: null, pass: 80 }), run(t.s, a, 'exam.add', { title: 'מבחן 13', naat: null, date: null, pass: null })]
  for (const [i, { state, id }] of both.entries()) {
    let s = state
    const mark = (sitting: string, value: unknown) => { s = run(s, a, 'exam.mark', { id, member: b, sitting, value }).state; return outcomeOf(s.exams[0]!, s.exams[0]!.marks[b]) }, no = i ? 0 : null
    assert.deepEqual([mark('a', 'no'), mark('b', 'no'), mark('c', 'no')], ['b', 'c', 'fail'])
    assert.deepEqual(s.exams[0]!.marks[b], { a: no, b: no, c: no })
    assert.deepEqual([mark('c', null), mark('b', true), mark('b', null), mark('a', null)], ['c', 'pass', 'b', null])
    assert.deepEqual(s.exams[0]!.marks, {})
  }
})

test('the link to watch shows names and how they stand, and nothing else of the team', () => {
  const t = team(), { a, b, c, admin } = t
  let s = run(t.s, a, 'exam.add', { title: 'מבחן 12', naat: null, date: '2026-12-22', pass: 80 }).state
  s = run(s, a, 'exam.add', { title: 'מבחן 13', naat: null, date: null, pass: null, who: [b] }).state
  s = run(s, a, 'exam.add', { title: 'קשר', naat: null, date: null, skill: true }).state
  const [one, two, skill] = s.exams.map((e) => e.id)
  const mark = (id: string | undefined, member: string, value: unknown, sitting = 'a') => { s = run(s, a, 'exam.mark', { id, member, sitting, value }).state }
  mark(one, a, 91); mark(one, b, 64); mark(one, b, 83, 'b'); mark(one, c, 55); mark(one, admin, 'sat'); mark(two, b, 'no'); mark(skill, c, true)
  const bare = boardOf(s, {}), full = boardOf(s, { grades: true }), words = JSON.stringify([bare, full])
  for (const hidden of ['9725', 'phone', 'given', 'prefs', 'admin', 'by']) assert.equal(words.includes(`"${hidden}`), false, hidden)
  assert.deepEqual(Object.keys(bare).sort(), ['exams', 'grades', 'members', 'team'])
  assert.deepEqual(full.exams[0]!.marks, { [a]: { a: 91 }, [b]: { a: 64, b: 83 }, [c]: { a: 55 }, [admin]: { a: 'sat' } })
  assert.deepEqual(bare.exams[0]!.marks, { [a]: { a: true }, [b]: { a: null, b: true }, [c]: { a: null }, [admin]: { a: 'sat' } })
  // With the grades or without them, everyone stands the same.
  for (const [i, e] of s.exams.entries()) for (const m of s.members) for (const x of [bare, full]) assert.equal(outcomeOf(x.exams[i]!, x.exams[i]!.marks![m.id]), outcomeOf(e, e.marks[m.id]))
  assert.deepEqual([bare.exams[1]!.who, bare.exams[1]!.marks, bare.exams[2]!.skill], [[b], { [b]: { a: 0 } }, true])
  // Whoever was taken off an exam is not in it, although what was written of them is kept.
  s = run(s, a, 'exam.update', { id: one, title: 'מבחן 12', naat: null, date: null, pass: 80, who: [a, b] }).state
  assert.deepEqual([Object.keys(boardOf(s, { grades: true }).exams[0]!.marks!).sort(), !!s.exams[0]!.marks[c]], [[a, b].sort(), true])
  assert.equal(view(s, a, NOW).board, undefined)
})

test('whoever holds a link that writes: only the exams, never deleting, and giving out is heard of', () => {
  const t = team(), { a, b, c } = t
  let s = run(t.s, a, 'exam.add', { title: 'מבחן 12', naat: 'nav', date: null, pass: 80 }).state
  const one = s.exams[0]!.id
  const by = (type: string, rest: object = {}) => { const r = run(s, GUEST, type, rest); s = r.state; return r }
  for (const [type, rest] of [['exam.delete', { id: one }], ['task.add', { title: 'משהו' }], ['member.remove', { id: b }], ['post.add', { text: 'שלום' }], ['mamash.pass', { id: b }], ['medic.join', { date: '2026-12-22' }]] as const) assert.throws(() => by(type, rest), /אין לך הרשאה/, type)
  by('exam.mark', { id: one, member: b, value: 91 }); by('exam.mark', { id: one, member: c, value: 60 })
  // (It stays with the נע״ת that has it, whatever is sent.)
  by('exam.update', { id: one, title: 'מבחן 12א', naat: null, date: null, pass: 80, second: null })
  assert.deepEqual([s.exams[0]!.title, s.exams[0]!.naat], ['מבחן 12א', 'nav'])
  const made = by('exam.add', { title: 'מבחן 13', naat: 'nav', date: null, pass: 80 }).id
  assert.equal(s.exams.find((e) => e.id === made)!.naat, null)
  const board = boardOf(s, { edit: true })
  assert.ok(board.edit && board.grades && board.members.some((m) => m.app) && !JSON.stringify(board).includes('9725'))
  assert.deepEqual(board.exams[0]!.given, {})
  const { push } = by('exam.give', { id: one })
  assert.deepEqual(push.find((p) => p.title === 'הציון שלך מוכן')!.to.sort(), [b, c].sort())
  const heads = push.find((p) => p.title === 'חולקו ציונים')!
  assert.ok(heads.to.includes(a) && heads.go === `give-${one}` && !/91|60/.test(heads.body))
  // What was written since is not in what was given out.
  by('exam.mark', { id: one, member: b, value: 95 }); by('exam.mark', { id: one, member: a, value: 88 })
  assert.deepEqual(toldOf(view(s, a, NOW).exams!.find((e) => e.id === one)!).marks, { [b]: { a: 91 }, [c]: { a: 60 }, [a]: { a: 'sat' } })
  // The ממ״ש who gives out by themselves is not told of it.
  assert.ok(!run(s, a, 'exam.give', { id: one }).push.some((p) => p.title === 'חולקו ציונים'))
})

// ---------- The way to the rank ----------

const DATES = { courseStart: '2026-12-06', weeks: 10 }
const noon = (day: string) => momentOf(day, '12:30')

test('how far the course is, and when each stripe is full', () => {
  assert.equal(lastDay(DATES), '2027-02-11') // the Thursday of the last week
  assert.equal(lastDay({ courseStart: '2026-12-08', weeks: 1 }), '2026-12-10') // also when it began on a Tuesday
  assert.deepEqual(roadOf(DATES, '2026-12-23'), { all: 67, gone: 17, left: 50, part: 17 / 67, week: 3 })
  assert.deepEqual([roadOf(DATES, '2026-12-01').week, roadOf(DATES, '2026-12-01').part], [0, 0])
  assert.deepEqual([roadOf(DATES, '2027-02-11').week, roadOf(DATES, '2027-02-11').part, roadOf(DATES, '2027-02-11').left], [10, 1, 0])
  assert.deepEqual([roadOf(DATES, '2027-02-12').week, roadOf(DATES, '2027-02-12').part], [11, 1])
  assert.deepEqual([1, 2, 3].map((n) => stripeDay(DATES, n)), ['2026-12-29', '2027-01-20', '2027-02-11'])
  for (const n of [1, 2, 3]) assert.ok(roadOf(DATES, stripeDay(DATES, n)).part >= n / 3 - 1e-9)
})

test('a week goes from Sunday to Saturday, whatever day the course began on', () => {
  const t = { courseStart: '2026-12-07', weeks: 10 } // a Monday
  assert.deepEqual([1, 2, 10].map((n) => [weekDay(t, n), weekEnd(t, n)]), [['2026-12-07', '2026-12-12'], ['2026-12-13', '2026-12-19'], ['2027-02-07', '2027-02-13']])
  assert.deepEqual(['2026-12-06', '2026-12-07', '2026-12-12', '2026-12-13', '2027-02-11', '2027-02-12'].map((d) => roadOf(t, d).week), [0, 1, 1, 2, 10, 11])
  assert.deepEqual(['2026-12-12', '2026-12-13', '2027-05-01'].map((d) => weekOf(t, d)), [1, 2, 10])
  assert.equal(lastDay(t), lastDay(DATES))
  // A course that began on a Friday and lasts one week has no Thursday.
  assert.equal(lastDay({ courseStart: '2026-12-11', weeks: 1 }), '2026-12-12')
  const { s, a } = team(), r = run(s, a, 'road.set', { ...t, end: '2027-02-09' }).state
  assert.equal(lastDay(run(r, a, 'team.update', { courseStart: '2026-12-13', weeks: 10 }).state.team), '2027-02-16')
  fails(() => run(s, a, 'road.set', { ...t, end: '2027-02-14' }), 400)
})

test('the way is set by whoever runs the team, and what was written stays', () => {
  const { s, admin, a, b } = team()
  assert.equal(nextStep(s), Infinity)
  fails(() => run(s, b, 'road.set', DATES), 403)
  fails(() => run(s, a, 'road.week', { week: 1, name: 'שטח' }), 400) // the dates come first
  let r = run(s, a, 'road.set', { ...DATES, list: [{ name: 'פתיחה', home: false }, { home: true }, null] }).state
  assert.deepEqual(r.road!.weeks, [{ name: 'פתיחה', home: false }, { home: true }])
  assert.deepEqual(view(r, b, NOW).road!.weeks, r.road!.weeks) // everyone sees it
  fails(() => run(r, b, 'road.week', { week: 1 }), 403)
  fails(() => run(r, a, 'road.week', { week: 11 }), 400)
  r = run(r, admin, 'road.week', { week: 2, name: 'שטח', home: true, sure: true, got: 'אוהלים וקשרים' }).state
  r = run(r, admin, 'road.week', { week: 5, name: 'מסע' }).state
  // Pasted again: only what it says is new.
  r = run(r, a, 'road.set', { ...DATES, list: [{}, { home: false }, { name: 'קשר' }] }).state
  assert.deepEqual(r.road!.weeks, [{ name: 'פתיחה', home: false }, { name: 'שטח', home: false, sure: true, got: 'אוהלים וקשרים' }, { name: 'קשר' }, {}, { name: 'מסע' }])
  assert.deepEqual(JSON.parse(JSON.stringify(r.road)), r.road)
  // Fewer weeks hide what is beyond them, and do not delete it.
  assert.equal(run(r, a, 'road.set', { ...DATES, weeks: 3 }).state.road!.weeks.length, 5)
})

test('the last day of the course stays in its last week', () => {
  const { s, a } = team()
  let r = run(s, a, 'road.set', { ...DATES, end: '2027-02-09' }).state
  assert.equal(lastDay(r.team), '2027-02-09')
  assert.equal(run(r, a, 'road.set', { ...DATES, end: '2027-02-11' }).state.team.end, undefined) // the usual one is not kept
  fails(() => run(r, a, 'road.set', { ...DATES, end: '2027-02-14' }), 400)
  fails(() => run(r, a, 'road.set', { ...DATES, end: '2027-01-31' }), 400)
  // An app from before it knew of one: as far into the last week as it was.
  r = run(r, a, 'team.update', { courseStart: '2026-12-13', weeks: 9 }).state
  assert.equal(lastDay(r.team), '2027-02-09')
  r = run(r, a, 'team.update', { courseStart: '2026-12-13', weeks: 10 }).state
  assert.equal(lastDay(r.team), '2027-02-16')
})

test('each stripe is told once, to everyone, and never late', () => {
  const { s, a } = team()
  let r = run(s, a, 'road.set', DATES).state
  assert.equal(nextStep(r), noon('2026-12-29'))
  assert.equal(runSteps(r, noon('2026-12-29') - 1), null)
  const one = runSteps(r, noon('2026-12-29'))!
  assert.equal(one.push.length, 1)
  assert.deepEqual([one.push[0]!.to.length, one.push[0]!.kind, one.push[0]!.go, one.push[0]!.title], [4, 'always', 'road', 'הגעת לשליש קורס'])
  r = one.state
  assert.equal(nextStep(r), noon('2027-01-20'))
  // Moved a week on: the first is ahead again, and is not told again.
  assert.equal(nextStep(run(r, a, 'road.set', { courseStart: '2026-12-13', weeks: 10 }, noon('2026-12-30')).state), noon('2027-01-27'))
  // Names change nothing.
  assert.equal(nextStep(run(r, a, 'road.week', { week: 1, name: 'שטח' }, noon('2027-01-21')).state), noon('2027-01-20'))
  r = runSteps(r, noon('2027-01-20'))!.state
  const last = runSteps(r, noon('2027-02-11'))!
  assert.equal(last.push[0]!.title, 'שלושה פסים. סמל!')
  assert.equal(nextStep(last.state), Infinity)
  // Set in the middle of the course: what was full by then is not news.
  assert.equal(nextStep(run(s, a, 'road.set', DATES, noon('2027-01-05')).state), noon('2027-01-20'))
  assert.equal(nextStep(run(s, a, 'road.set', DATES, noon('2027-03-01')).state), Infinity)
  // Somebody whose name alone is known has no phone to tell.
  const named = run(run(s, a, 'member.add', { names: ['דלת'] }).state, a, 'road.set', DATES).state
  assert.equal(runSteps(named, noon('2026-12-29'))!.push[0]!.to.length, 4)
  // A phone that was away for two of them hears of the last.
  const both = runSteps(run(s, a, 'road.set', DATES).state, noon('2027-01-21'))!
  assert.deepEqual([both.push.length, both.push[0]!.title, both.state.road!.told], [1, 'הגעת לשני שליש קורס', 2])
})

test('a pasted plan is understood', () => {
  const day = '2026-12-23' // a Wednesday
  // Names in their order, the weekends by number, and talk around them.
  assert.deepEqual(readRoad(`תוסיף גם את זה
שבוע פתיחה
שבוע שטח בסיסי
שבוע שטח מתקדם
ועוד מעט אגיד לך עוד אבל סך הכל יש 6 שבועות
ותוסיף גם מתי אמורים לצאת ומתי אמורים לסגור
שבוע ראשון סגרנו
שבוע שני יצאנו
שבוע שלישי יוצאים (השבוע הנוכחי)
שבוע רביעי סוגרים
שבוע חמישי יוצאים
את השמות של השבועות עוד מעט תוסיף`, day), {
    list: [{ home: false, name: 'שבוע פתיחה' }, { home: true, name: 'שבוע שטח בסיסי' }, { home: true, name: 'שבוע שטח מתקדם' }, { home: false }, { home: true }], count: 6, said: true, start: '2026-12-06', now: 3,
  })
  // All on one line, by numbers, with dates.
  assert.deepEqual(readRoad('*לוז הקורס* 📅\nהתחלה: 6.12\nשבוע 1: פתיחה - סוגרים\nשבוע 2 - קשר (יוצאים)\nשבוע 3, 20-26.12: מסע, לא יוצאים\nסיום 11.2.27', day), {
    list: [{ name: 'פתיחה', home: false }, { name: 'קשר', home: true }, { name: 'מסע', home: false }], count: 3, start: '2026-12-06', end: '2027-02-11',
  })
  assert.deepEqual(readRoad('1. פתיחה: סוגרים\n2. קשר: יוצאים הביתה\n3) מסע', day)!.list, [{ name: 'פתיחה', home: false }, { name: 'קשר', home: true }, { name: 'מסע' }])
  assert.deepEqual(readRoad('שבוע שטח - סגרנו\nשבוע קשר, עכשיו, יוצאים', day), { list: [{ name: 'שבוע שטח', home: false }, { name: 'שבוע קשר', home: true }], start: '2026-12-13', now: 2 })
  assert.deepEqual(readRoad('השבוע הראשון: קשר\nשבוע אחד עשר סוגרים\nשבוע ב׳ מסע', day)!.list, [{ name: 'קשר' }, { name: 'מסע' }, ...Array.from({ length: 8 }, () => ({})), { home: false }])
  assert.equal(readRoad('שבוע טוב לכולם\nמחר קמים ב־05:30', day), null)
  assert.equal(readRoad('', day), null)
})
