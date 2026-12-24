// The server object itself, with a made-up disk and clock: what its one alarm sends, and when.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test, type TestContext } from 'node:test'
import worker, { Team } from '../worker.ts'
import type { Push } from '../../shared/core.ts'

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
    const team = new Team(place(storage), { SETUP_HASH: hashed('k') } as never)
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
  const objects = new Map<string, Team>()
  const env = {
    SETUP_HASH: hashed('five'), SETUP_HASH_3: hashed('three'), SETUP_HASH_6: hashed('six'),
    TEAM: { idFromName: (name: string) => name, get: (name: string) => objects.get(name) ?? (objects.set(name, new Team(place(shelf()), env as never)), objects.get(name)!) },
  }
  const call = async (path: string, body?: object, token = '') => {
    const res = await worker.fetch(new Request('http://x' + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { Authorization: `Bearer ${token}` } }), env as never)
    const data = await res.json() as { token: string; key: string; error?: string; free: string[]; team: object; view: { me: string; team: { name: string; emblem?: string }; members: { name: string }[] } }
    return { status: res.status, ...data }
  }
  const get = (path: string) => worker.fetch(new Request('http://x' + path), env as never)
  return { objects, call, get }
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
