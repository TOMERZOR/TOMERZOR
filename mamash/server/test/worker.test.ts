// The server object itself, with a made-up disk and clock: what its one alarm sends, and when.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test, type TestContext } from 'node:test'
import { Team } from '../worker.ts'
import type { Push } from '../../shared/core.ts'

const MIN = 60_000
/** Noon in Israel, in winter. */
const NOON = Date.UTC(2026, 0, 14, 10)
const LESSON = { date: '2026-01-14', start: '15:00', end: '16:00', title: 'שיעור', place: '', note: '' }

async function start(t: TestContext) {
  const { timers } = t.mock
  timers.enable({ apis: ['Date'], now: NOON })
  const disk = new Map<string, unknown>(), sent: Push[][] = []
  let alarm = Infinity
  const storage = {
    get: async (k: string) => structuredClone(disk.get(k)),
    put: async (k: string | Record<string, unknown>, v?: unknown) => { for (const [key, value] of typeof k === 'string' ? [[k, v] as const] : Object.entries(k)) disk.set(key, structuredClone(value)) },
    delete: async (k: string) => disk.delete(k),
    list: async ({ prefix }: { prefix: string }) => new Map([...disk].filter(([k]) => k.startsWith(prefix))),
    setAlarm: async (at: number) => { alarm = at },
  }
  const make = () => {
    const team = new Team({ storage, waitUntil() {}, getWebSockets: () => [], blockConcurrencyWhile: (f: () => Promise<void>) => f() } as never, { SETUP_HASH: createHash('sha256').update('k').digest('base64url') } as never)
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
