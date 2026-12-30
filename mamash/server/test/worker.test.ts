// The server object itself, with a made-up disk and clock: what its one alarm sends, and when.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test, type TestContext } from 'node:test'
import worker, { Course, Team } from '../worker.ts'
import { addDays, clock, type Push, type View } from '../../shared/core.ts'

const MIN = 60_000
/** Noon in Israel, in winter. */
const NOON = Date.UTC(2026, 0, 14, 10)
const LESSON = { date: '2026-01-14', start: '15:00', end: '16:00', title: 'שיעור', place: '', note: '' }

const hashed = (key: string) => createHash('sha256').update(key).digest('base64url')
/** Something that keeps things, as a disk does: what comes out is never what went in. */
function shelf(setAlarm = (_: number) => {}) {
  const disk = new Map<string, unknown>()
  return {
    get: async (k: string) => structuredClone(disk.get(k)),
    put: async (k: string | Record<string, unknown>, v?: unknown) => { for (const [key, value] of typeof k === 'string' ? [[k, v] as const] : Object.entries(k)) disk.set(key, structuredClone(value)) },
    delete: async (k: string) => disk.delete(k),
    list: async ({ prefix }: { prefix: string }) => new Map([...disk].filter(([k]) => k.startsWith(prefix))),
    setAlarm: async (at: number) => setAlarm(at),
  }
}
const place = (storage: object) => ({ storage, waitUntil() {}, getWebSockets: () => [], blockConcurrencyWhile: (f: () => Promise<void>) => f() }) as never

async function start(t: TestContext) {
  const { timers } = t.mock
  timers.enable({ apis: ['Date'], now: NOON })
  const sent: Push[][] = []
  let alarm = Infinity
  const storage = shelf((at) => { alarm = at })
  const make = () => {
    const team = new Team(place(storage), { SETUP_HASH: hashed('k'), COURSE: teams().COURSE } as never)
    team.send = async (list) => { if (list.length) sent.push(list); return list.length }
    return team
  }
  let team = make()
  const call = async (path: string, body: object, token = '') => {
    const res = await team.fetch(new Request('http://x' + path, { method: 'POST', body: JSON.stringify(body), headers: { Authorization: `Bearer ${token}` } }))
    const data = await res.json() as { token: string; id: string; key: string; error?: string }
    assert.equal(res.status, 200, data.error)
    return data
  }
  const lead = (await call('/setup', { key: 'k', name: 'אבי', phone: '0501112222', courseStart: '2026-01-04', weeks: 14 })).token
  const { key } = await call('/invite', {}, lead)
  const other = (await call('/join', { key, name: 'דנה', phone: '0503334444' })).token
  sent.length = 0
  return {
    call, lead, other,
    alarmAt: () => alarm,
    /** The object is put to sleep between requests, and starts again from its disk. */
    sleep: async () => { team = make(); await new Promise((r) => setImmediate(r)) },
    /** Time passes up to the alarm; it runs once and says what it sent. */
    ring: async () => { const at = alarm; assert.ok(at < Infinity, 'an alarm is set'); alarm = Infinity; timers.setTime(Math.max(at, Date.now())); await team.alarm(); return sent.splice(0).flat() },
    now: () => sent.splice(0).flat(),
  }
}

test('a burst of schedule edits is told once, against the day as it was before all of them', async (t) => {
  const s = await start(t)
  const { id } = await s.call('/act', { type: 'event.add', ...LESSON }, s.lead)
  assert.equal(s.alarmAt(), NOON + 40_000)
  assert.equal((await s.ring()).length, 1)

  for (const start of ['15:30', '15:45']) {
    t.mock.timers.tick(10_000)
    await s.call('/act', { type: 'event.update', id, ...LESSON, start, end: '16:30' }, s.lead)
    await s.sleep()
  }
  assert.equal(s.alarmAt(), Date.now() + 40_000) // it waits until the edits stop
  const [push, ...more] = await s.ring()
  assert.equal(more.length, 0)
  assert.match(push!.body, /15:45 במקום 15:00/)

  // Changed and changed back: nothing to tell.
  for (const start of ['17:00', '15:45']) await s.call('/act', { type: 'event.update', id, ...LESSON, start, end: '16:30' }, s.lead)
  assert.deepEqual(await s.ring(), [])
})

test('an hour to answer until: one reminder, one result, and a schedule edit in between moves neither', async (t) => {
  const s = await start(t)
  await s.call('/act', { type: 'post.add', text: 'למלא טופס', ask: 'read', did: true, until: '13:00' }, s.lead)
  assert.equal(s.now().length, 1) // the update itself is told right away, not by the alarm
  assert.equal(s.alarmAt(), NOON + 45 * MIN)
  await s.sleep()
  await s.call('/act', { type: 'event.add', ...LESSON }, s.lead)
  assert.equal(s.alarmAt(), NOON + 40_000)
  assert.deepEqual((await s.ring()).map((p) => p.tag), ['schedule'])
  assert.equal(s.alarmAt(), NOON + 45 * MIN)

  const [reminder, ...more] = await s.ring()
  assert.equal(more.length, 0)
  assert.match(reminder!.title + reminder!.body, /13:00/)
  assert.equal(reminder!.to.length, 1)
  assert.equal(s.alarmAt(), NOON + 60 * MIN)
  await s.sleep()

  const [result, ...rest] = await s.ring()
  assert.equal(rest.length, 0)
  assert.match(result!.title + result!.body, /חסרה תשובה אחת/)
  assert.equal(s.alarmAt(), Infinity) // and then it rests
})

/** The whole server, with an object for every team that someone has asked for. */
function teams() {
  const objects = new Map<string, Team>(), courses = new Map<string, Course>(), sent: Record<string, Push[]> = {}
  let busy: Promise<unknown>[] = []
  const place = (storage: object) => ({ storage, waitUntil: (p: Promise<unknown>) => { busy.push(p) }, getWebSockets: () => [], blockConcurrencyWhile: (f: () => Promise<void>) => f() }) as never
  // (An object answers a request in the form it comes in: a request, or an address with what to send.)
  const asked = <T extends Team | Course>(all: Map<string, T>, make: () => T) => (name: string) => {
    const object = all.get(name) ?? (all.set(name, make()), all.get(name)!)
    return { fetch: (request: Request | string, init?: RequestInit) => object.fetch(request instanceof Request ? request : new Request(request, init)) }
  }
  const env = {
    SETUP_HASH: hashed('five'), SETUP_HASH_3: hashed('three'), SETUP_HASH_6: hashed('six'),
    TEAM: { idFromName: (name: string) => name, get: (name: string) => asked(objects, () => {
      const team = new Team(place(shelf()), env as never)
      team.send = async (list) => { (sent[name.slice(5)] ??= []).push(...list); return list.length }
      return team
    })(name) },
    COURSE: { idFromName: (name: string) => name, get: asked(courses, () => new Course(place(shelf()), env as never)) },
  }
  /** Until everything that goes on after an answer is over. */
  const settled = async () => { while (busy.length) { const now = busy; busy = []; await Promise.all(now) } }
  const call = async (path: string, body?: object, token = '') => {
    const res = await worker.fetch(new Request('http://x' + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { Authorization: `Bearer ${token}` } }), env as never)
    const data = await res.json() as { token: string; key: string; error?: string; free: string[]; own: object[]; id: string; team: object; view: { me: string; team: { name: string; emblem?: string }; members: { name: string }[] } }
    return { status: res.status, ...data }
  }
  const get = (path: string) => worker.fetch(new Request('http://x' + path), env as never)
  return { objects, courses, sent, settled, call, get, COURSE: env.COURSE }
}
const FIRST = { name: 'אבי', phone: '0501112222', courseStart: '2026-01-04', weeks: 14 }

test('every team has its own place: its key, its people and its links work nowhere else', async () => {
  const { objects, call } = teams()
  // Team 5 as its phones have always asked for it, and by its number.
  const five = (await call('/setup', { ...FIRST, key: 'five' })).token
  assert.equal((await call('/state', undefined, five)).view.team.name, 'צוות 5')
  assert.equal((await call('/t/5/state', undefined, five)).status, 200)
  assert.deepEqual([...objects.keys()], ['team-5'])

  for (const [path, key] of [['/t/3/setup', 'five'], ['/t/3/setup', 'six'], ['/t/6/setup', 'three'], ['/t/1/setup', 'three'], ['/t/1/setup', ''], ['/setup', 'three']]) assert.equal((await call(path!, { ...FIRST, key })).status, 403, `${path} ${key}`)
  for (const path of ['/t/8/setup', '/t/33/setup', '/t/3setup']) assert.equal((await call(path, { ...FIRST, key: 'three' })).status, 401, path)
  const three = (await call('/t/3/setup', { ...FIRST, name: 'גל', key: 'three' })).token
  const six = (await call('/t/6/setup', { ...FIRST, name: 'שיר', team: 'הנמרים', key: 'six' })).token
  assert.deepEqual([(await call('/t/3/state', undefined, three)).view.team.name, (await call('/t/6/state', undefined, six)).view.team.name], ['צוות 3', 'הנמרים'])
  assert.deepEqual((await call('/t/3/state', undefined, three)).view.members.map((m) => m.name), ['גל'])
  assert.deepEqual((await call('/state', undefined, five)).view.members.map((m) => m.name), ['אבי'])
  for (const [path, token] of [['/state', three], ['/t/6/state', three], ['/t/3/state', five], ['/t/3/state', six], ['/t/1/state', five]]) assert.equal((await call(path!, undefined, token)).status, 401, path)

  const { key } = await call('/t/3/invite', {}, three)
  assert.deepEqual((await call('/t/3/join/info', { key })).team, { name: 'צוות 3' })
  for (const path of ['/join', '/t/6/join']) assert.equal((await call(path, { key, name: 'דנה', phone: '0503334444' })).status, 403)
  assert.equal((await call('/t/3/join', { key, name: 'דנה', phone: '0503334444' })).status, 200)
  assert.equal((await call('/t/3/state', undefined, three)).view.members.length, 2)
  assert.equal((await call('/state', undefined, five)).view.members.length, 1)
})

test('whoever set a team up finds the way back with the same number, until someone else is there', async () => {
  const { call } = teams()
  const first = (await call('/t/3/setup', { ...FIRST, key: 'three' })).token
  const { me } = (await call('/t/3/state', undefined, first)).view
  assert.equal((await call('/t/3/setup', { ...FIRST, phone: '0509998888', key: 'three' })).status, 409)
  assert.equal((await call('/t/3/setup', { ...FIRST, key: 'nope' })).status, 403)
  const again = await call('/t/3/setup', { ...FIRST, name: 'אחר', team: 'אחר', phone: '050-111-2222', key: 'three' })
  const seen = (await call('/t/3/state', undefined, again.token)).view
  assert.deepEqual([seen.me, seen.team.name, seen.members.map((m) => m.name)], [me, 'צוות 3', ['אבי']]) // nothing there was touched
  assert.equal((await call('/t/3/state', undefined, first)).status, 200)

  const { key } = await call('/t/3/invite', {}, first)
  await call('/t/3/join', { key, name: 'דנה', phone: '0503334444' })
  assert.equal((await call('/t/3/setup', { ...FIRST, key: 'three' })).status, 409)
})

test('the emblem a team puts up: who may, how it is read, and taking it off', async () => {
  const { call, get } = teams()
  const picture = (bytes: number[], type = 'image/png') => `data:${type};base64,${Buffer.from(bytes).toString('base64')}`
  assert.equal((await call('/t/3/setup', { ...FIRST, key: 'three', emblem: 'data:image/svg+xml;base64,PHN2Zz4=' })).status, 400) // and no half of a team is left behind
  const lead = (await call('/t/3/setup', { ...FIRST, key: 'three', emblem: picture([1, 2, 3]) })).token
  const now = async () => (await call('/t/3/state', undefined, lead)).view.team.emblem
  const first = await now()
  assert.ok(first)
  const res = await get(`/t/3/emblem/${first}`)
  assert.deepEqual([res.status, res.headers.get('Content-Type'), [...new Uint8Array(await res.arrayBuffer())]], [200, 'image/png', [1, 2, 3]])
  assert.match(res.headers.get('Cache-Control')!, /immutable/)
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*')
  for (const path of ['/t/3/emblem/', '/t/3/emblem/nope', `/t/6/emblem/${first}`, `/emblem/${first}`]) assert.equal((await get(path)).status, 404, path)

  const { key } = await call('/t/3/invite', {}, lead)
  assert.deepEqual((await call('/t/3/join/info', { key })).team, { name: 'צוות 3', emblem: first })
  const other = (await call('/t/3/join', { key, name: 'דנה', phone: '0503334444' })).token
  assert.equal((await call('/t/3/emblem', { image: picture([4]) }, other)).status, 403)
  for (const image of ['', 'hello', 'https://example.com/a.png', 'data:image/png;base64,***', undefined]) assert.equal((await call('/t/3/emblem', { image }, lead)).status, 400, String(image))
  assert.equal((await call('/t/3/emblem', { image: picture(new Array(320_000).fill(7)) }, lead)).status, 413)
  assert.equal(await now(), first)

  const second = (await call('/t/3/emblem', { image: picture(new Array(200_000).fill(7), 'image/webp') }, lead)).view.team.emblem
  assert.notEqual(second, first)
  assert.equal((await get(`/t/3/emblem/${first}`)).status, 404)
  assert.equal((await (await get(`/t/3/emblem/${second}`)).arrayBuffer()).byteLength, 200_000)
  assert.equal('emblem' in (await call('/t/3/emblem', { image: null }, lead)).view.team, false)
  assert.equal((await get(`/t/3/emblem/${second}`)).status, 404)
})

test('the whole course: one update and one task in every team, answered in each, and counted for whoever sent them', async () => {
  const { objects, courses, sent, settled, call, get } = teams()
  type Seen = View & { error?: string }
  const lead: Record<string, string> = {}, at = (team: string, path: string) => (team === '5' ? path : `/t/${team}${path}`)
  const act = async (team: string, token: string, type: string, rest: object = {}) => { const r = await call(at(team, '/act'), { type, ...rest }, token); await settled(); return r as unknown as { status: number; id: string; error?: string; view: Seen } }
  const see = async (team: string, token: string, v = '?v=3') => (await call(at(team, `/state${v}`), undefined, token)).view as unknown as Seen
  for (const [team, key] of [['5', 'five'], ['3', 'three']]) lead[team!] = (await call(at(team!, '/setup'), { ...FIRST, name: `ממש ${team}`, key })).token
  const { key } = await call('/invite', {}, lead[5])
  const dana = (await call('/join', { key, name: 'דנה', phone: '0503334444' })).token, id = (await see('5', dana)).me
  await settled()
  assert.equal(objects.has('team-6'), false)

  // Team 5's administrator gives it to somebody there; team 3 sees who, and may not take it.
  const knowledge = async (team: string, token: string) => (await see(team, token)).wide.find((t) => t.key === 'c-knowledge')!.holder
  assert.equal((await act('3', (await call('/t/3/link', { id: (await see('3', lead[3]!)).me }, lead[3])).token, 'post.add', { key: 'c-knowledge', text: 'שלום', ask: 'read' })).status, 403)
  assert.equal((await act('5', lead[5]!, 'naat.assign', { key: 'c-knowledge', id })).view.naats['c-knowledge'], id)
  assert.deepEqual((await see('3', lead[3]!)).wide.map((t) => t.holder), [...Array(7).fill(null), { team: '5', id, name: 'דנה' }])
  assert.equal((await see('3', lead[3]!)).naats['c-knowledge'], null)
  assert.deepEqual(sent[5]!.at(-1)!.to, [id])
  const taken = await act('3', lead[3]!, 'naat.assign', { key: 'c-knowledge', id: (await see('3', lead[3]!)).me })
  assert.equal(taken.status, 403)

  sent[3] = []
  const post = await act('5', dana, 'post.add', { key: 'c-knowledge', text: 'להעלות סיכומים', ask: 'read', did: true })
  const task = await act('5', dana, 'task.add', { naat: 'c-knowledge', title: 'לסדר תיקייה', due: '2026-02-01' })
  assert.deepEqual(sent[3].map((p) => [p.title, p.body, p.to.length]), [['נע״ת ניהול ידע מסלולי', 'להעלות סיכומים', 1], ['משימה לכל המסלול', 'לסדר תיקייה', 1]])
  const three = await see('3', lead[3]!), [there] = three.spaces['c-knowledge']!.posts
  assert.deepEqual([there!.id, there!.waits, there!.from!.name, there!.teams], [post.id, true, 'דנה', undefined])
  assert.deepEqual([three.tasks[0]!.id, three.tasks[0]!.from!.team, three.tasks[0]!.teams], [task.id, '5', undefined])

  // Each team answers for itself, and only the numbers go back.
  await act('3', lead[3]!, 'post.answer', { id: post.id, choice: 0 })
  await act('3', lead[3]!, 'task.tick', { id: task.id, done: true })
  let mine = await see('5', dana)
  assert.deepEqual(mine.spaces['c-knowledge']!.posts[0]!.teams, [{ team: '3', n: 1, of: 1 }, { team: '5', n: 0, of: 1 }])
  assert.deepEqual(mine.tasks[0]!.teams, [{ team: '3', n: 1, of: 1 }, { team: '5', n: 0, of: 1 }])
  assert.deepEqual([mine.tasks[0]!.done, (await see('3', lead[3]!)).tasks[0]!.done], [false, true])
  assert.equal(JSON.stringify(mine).includes('ממש 3'), false)
  assert.equal((await act('3', lead[3]!, 'task.delete', { id: task.id })).status, 403)

  // An app from before all this gets what it can show.
  assert.deepEqual((await see('3', lead[3]!, '')).tasks, [])

  // A team that starts later has it all, and nobody there is asked about what was before them.
  sent[6] = []
  const six = (await call('/t/6/setup', { ...FIRST, key: 'six' })).token
  await settled()
  const late = await see('6', six)
  assert.deepEqual([late.spaces['c-knowledge']!.posts.length, late.spaces['c-knowledge']!.posts[0]!.waits, late.tasks.length, sent[6].length], [1, false, 1, 0])

  // Edited and taken back everywhere; answers that are there stay.
  await act('5', dana, 'post.edit', { id: post.id, text: 'להעלות סיכומים עד מחר' })
  const again = (await see('3', lead[3]!)).spaces['c-knowledge']!.posts[0]!
  assert.deepEqual([again.text, again.waits], ['להעלות סיכומים עד מחר', false])
  await act('5', dana, 'post.delete', { id: post.id }); await act('5', dana, 'task.delete', { id: task.id })
  const after = await see('3', lead[3]!)
  assert.deepEqual([after.spaces['c-knowledge']!.posts, after.tasks], [[], []])

  // Someone who leaves their team leaves the title too, and then another team can have it.
  await act('5', lead[5]!, 'member.remove', { id })
  assert.equal(await knowledge('3', lead[3]!), null)
  assert.equal((await act('5', lead[5]!, 'naat.assign', { key: 'c-knowledge', team: '3', id: (await see('3', lead[3]!)).me })).status, 200)
  assert.equal((await knowledge('6', six))!.team, '3')

  // Nobody speaks for a team from outside.
  for (const path of ['/in/course', '/t/3/in/course', '/t/3/in/', '/in/people', '/t/3/in/people']) assert.equal((await call(path, courses.get('course')!.state)).status, 404, path)
  for (const path of ['/errand', '/t/3/report', '//in/course', '/t/3//in/course']) assert.notEqual((await get(path)).status, 200, path)
})

test('a נע״ת מסלולי from another team, chosen by team 5\'s administrator, and what the teams report to them', async () => {
  const { objects, courses, sent, settled, call } = teams()
  type Seen = View & { error?: string }
  const at = (team: string, path: string) => (team === '5' ? path : `/t/${team}${path}`)
  const act = async (team: string, token: string, type: string, rest: object = {}) => { const r = await call(at(team, '/act?v=3'), { type, ...rest }, token); await settled(); return r as unknown as { status: number; id: string; view: Seen } }
  const see = async (team: string, token: string, v = 3) => (await call(at(team, `/state?v=${v}`), undefined, token)).view as unknown as Seen
  const people = async (team: string, token: string) => (await call(at(team, '/people'), {}, token)) as unknown as { status: number; people: object[] }
  const five = (await call('/setup', { ...FIRST, name: 'ממש 5', key: 'five' })).token, three = (await call('/t/3/setup', { ...FIRST, name: 'ממש 3', key: 'three' })).token, six = (await call('/t/6/setup', { ...FIRST, name: 'ממש 6', key: 'six' })).token
  const { id } = await act('3', three, 'member.add', { name: 'גל', phone: '0503334444' }), gal = (await call('/t/3/link', { id }, three)).token
  const { id: noa } = await act('6', six, 'member.add', { name: 'נועה', phone: '0503334444' }), noaToken = (await call('/t/6/link', { id: noa }, six)).token
  await act('3', three, 'naat.assign', { key: 'range', id }); await act('6', six, 'naat.assign', { key: 'pt', id: noa })

  // Names of all the other teams, for one person only, and no phones.
  const list = (await people('5', five)).people
  assert.deepEqual(list.map((p) => Object.values(p).filter((x) => x !== id && x !== noa).slice(0, 1)[0]), ['3', '3', '6', '6'])
  assert.deepEqual(list[1], { team: '3', id, name: 'גל', naat: 'רובאות' })
  assert.equal(JSON.stringify(list).includes('972'), false)
  for (const [team, token] of [['3', three], ['3', gal], ['6', six]] as const) assert.equal((await people(team, token)).status, 403)

  assert.equal((await act('5', five, 'naat.assign', { key: 'c-pt', team: '3', id: 'nobody' })).status, 404)
  assert.equal((await act('5', five, 'naat.assign', { key: 'c-pt', team: '3', id })).status, 200)
  assert.deepEqual(sent[3]!.at(-1), { to: [id], kind: 'always', title: 'נע״ת חדש אצלך', body: 'נע״ת א״ג מסלולי', go: 'naat-c-pt', tag: 'naat-c-pt' })
  assert.deepEqual((await see('5', five)).wide[0]!.holder, { team: '3', id, name: 'גל' })
  assert.deepEqual((await see('3', gal)).under, [{ team: '3' }, { team: '5' }, { team: '6', name: 'נועה' }])

  // Asked, reported, and seen where it should be. An app that has never heard of it is not shown it.
  const ask = await act('3', gal, 'post.add', { key: 'c-pt', text: 'כמה רצו?', ask: 'report' })
  assert.deepEqual(sent[6]!.at(-1)!.to, [noa])
  const asked = async (v: number) => (await see('6', noaToken, v)).spaces['c-pt']!.posts.length
  assert.deepEqual([await asked(3), await asked(2)], [1, 0])
  assert.equal((await act('6', noaToken, 'dispatch.add', { key: 'c-pt', text: 'רצו עשרה', to: ask.id })).status, 200)
  assert.deepEqual([sent[3]!.at(-1)!.title, sent[3]!.at(-1)!.to], ['דיווח מצוות 6', [id]])
  const mine = await see('3', gal)
  assert.deepEqual(mine.dispatches.map((d) => [d.team, d.by.name, d.text, d.to]), [['6', 'נועה', 'רצו עשרה', ask.id]])
  assert.deepEqual(mine.spaces['c-pt']!.posts[0]!.teams, [{ team: '3', n: 0, of: 1 }, { team: '5', n: 0, of: 1 }, { team: '6', n: 1, of: 1 }])
  assert.equal((await see('6', six)).dispatches.length, 1)
  assert.equal(JSON.stringify(await see('5', five)).includes('עשרה'), false)
  assert.equal(JSON.stringify(objects.get('team-5')!.state).includes('עשרה'), false, 'not even kept there')
  assert.equal(JSON.stringify(objects.get('team-5')!.state).includes('נועה'), false)
  assert.equal(JSON.stringify(courses.get('course')!.state).includes('972'), false)
})

test('a team that cannot be reached for a moment gets it a minute later', async (t) => {
  t.mock.method(console, 'error', () => {})
  const { objects, courses, settled, call } = teams()
  const five = (await call('/setup', { ...FIRST, key: 'five' })).token, three = (await call('/t/3/setup', { ...FIRST, key: 'three' })).token
  const { me } = (await call('/state', undefined, five)).view
  await settled()
  const down = t.mock.method(objects.get('team-3')!, 'fetch', async () => { throw new Error('restarting') })
  await call('/act', { type: 'naat.assign', key: 'c-knowledge', id: me }, five); await settled()
  down.mock.restore()
  const holder = async () => ((await call('/t/3/state', undefined, three)).view as unknown as View).wide.find((t) => t.key === 'c-knowledge')!.holder?.name
  assert.equal(await holder(), undefined)
  await courses.get('course')!.alarm(); await settled()
  assert.equal(await holder(), 'אבי')
})

test('every stripe of the way is told by the alarm: once, to everyone, also after a sleep', async (t) => {
  const s = await start(t), at = () => clock(s.alarmAt()), { date } = clock(NOON)
  await s.call('/act', { type: 'road.set', courseStart: date, weeks: 3, end: addDays(date, 18) }, s.lead)
  const heard: string[] = []
  for (const day of [6, 12, 18]) {
    await s.sleep()
    assert.deepEqual(at(), { date: addDays(date, day), minutes: 750 })
    const [push, ...more] = await s.ring()
    assert.equal(more.length, 0)
    assert.deepEqual([push!.to.length, push!.go], [2, 'road'])
    heard.push(push!.title)
  }
  assert.equal(new Set(heard).size, 3)
  assert.equal(s.alarmAt(), Infinity)
})
