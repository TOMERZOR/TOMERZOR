// What goes from one team to all of them, end to end: a worker with three teams,
// `npx wrangler dev --port 8799 --var SETUP_HASH:<hash of "test-key"> --var SETUP_HASH_3:<the same> --var SETUP_HASH_4:<the same>`, then `node test/course.mjs`.
import assert from 'node:assert/strict'
const B = process.env.API ?? 'http://127.0.0.1:8799'
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date())
const team = async (path, n) => {
  const call = async (to, { token, body, v = 3 } = {}) => { const r = await fetch(`${B}${path}${to}?v=${v}`, { method: body ? 'POST' : 'GET', headers: { ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) }); return { status: r.status, ...(await r.json()) } }
  const admin = (await call('/setup', { body: { name: `מנהל ${n}`, phone: '0500000001', courseStart: today, weeks: 14, key: 'test-key' } })).token
  assert.ok(admin, `team ${n} is new`)
  const act = (token, type, rest) => call('/act', { token, body: { type, ...rest } })
  const id = (await act(admin, 'member.add', { name: `חבר ${n}`, phone: '0500000002' })).id
  const member = (await call('/link', { token: admin, body: { id } })).token
  return { n, call, act, admin, member, id, see: async (token, v) => (await call('/state', { token, v })).view }
}
const until = async (f, what) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 50)) } assert.fail(`never: ${what}`) }
const [five, three, four] = [await team('', 5), await team('/t/3', 3), await team('/t/4', 4)], all = [five, three, four]
const K = 'c-knowledge', titleOf = async (t) => (await t.see(t.member)).wide.find((x) => x.key === K)
assert.equal((await fetch(`${B}/in/course`, { method: 'POST', body: '{}' })).status, 404, 'the way between the teams is not open to anyone')
for (const path of ['/t/3/in/course', '/in/people', '/t/3/in/people']) assert.equal((await fetch(`${B}${path}`, { method: 'POST', body: '{}' })).status, 404)

// team 5's administrator gives it to one of theirs. No other team's may
assert.equal((await titleOf(three)).holder, null)
assert.equal((await five.act(five.member, 'naat.assign', { key: K, id: five.id })).status, 403)
assert.equal((await five.act(five.admin, 'naat.assign', { key: K, id: five.id })).status, 200)
for (const t of all) await until(async () => (await titleOf(t)).holder?.name === 'חבר 5', `team ${t.n} knows who`)
assert.equal((await three.act(three.admin, 'naat.assign', { key: K, id: three.id })).status, 403)
assert.notEqual((await three.act(three.member, 'post.add', { key: K, text: 'לא', ask: 'read' })).status, 200)

// an update to everyone: each team's people answer, the writer sees numbers, each ממ״ש names of their own
const post = (await five.act(five.member, 'post.add', { key: K, text: 'סיכומים בתיקייה', ask: 'read' })).id
const of = async (t, token) => (await t.see(token)).spaces[K].posts.find((p) => p.id === post)
for (const t of all) await until(() => of(t, t.member), `team ${t.n} has the update`)
assert.equal((await of(three, three.member)).from.team, '5')
assert.equal((await three.act(three.member, 'post.answer', { id: post, choice: 0 })).status, 200)
await until(async () => (await of(five, five.member)).teams?.find((x) => x.team === '3')?.n === 1, 'the number came back')
assert.deepEqual((await of(five, five.member)).teams.find((x) => x.team === '4'), { team: '4', n: 0, of: 2 })
assert.deepEqual(Object.keys((await of(three, three.admin)).got), [three.id])
assert.equal((await of(four, four.admin)).teams, undefined)
assert.equal(JSON.stringify(await five.see(five.member)).includes('חבר 3'), false, 'no names from another team')
assert.notEqual((await three.act(three.admin, 'post.delete', { id: post })).status, 200)

// a task for every team, ticked once in each. An app from before all this is not shown what it cannot name
const task = (await five.act(five.member, 'task.add', { naat: K, title: 'להעלות סיכומים', note: '', area: null, who: [], due: null })).id
const it = async (t, token, v) => (await t.see(token, v)).tasks.find((x) => x.id === task)
for (const t of all) await until(() => it(t, t.member), `team ${t.n} has the task`)
assert.equal(await it(three, three.member, 1), undefined)
assert.equal((await three.act(three.admin, 'task.who', { id: task, who: [three.id] })).status, 200)
assert.deepEqual((await it(three, three.member)).who, [three.id])
assert.deepEqual((await it(four, four.member)).who, [])
assert.equal((await three.act(three.member, 'task.tick', { id: task, done: true })).status, 200)
await until(async () => (await it(five, five.member)).teams?.find((x) => x.team === '3')?.n === 1, 'team 3 is done')
assert.equal((await it(four, four.member)).done, false)

// changed and taken back everywhere; a team's own title stays its own
await five.act(five.member, 'task.update', { id: task, title: 'להעלות סיכומים עד הערב', note: '', area: null, who: [], due: today })
for (const t of all) await until(async () => (await it(t, t.member))?.title.endsWith('הערב'), `team ${t.n} has the change`)
assert.equal((await it(three, three.member)).done, true)
await five.act(five.member, 'task.delete', { id: task }); await five.act(five.member, 'post.delete', { id: post })
for (const t of all) await until(async () => !(await it(t, t.member)) && !(await of(t, t.member)), `team ${t.n} no longer has them`)
assert.equal((await three.act(three.admin, 'naat.add', { name: 'תרבות' })).status, 200)
assert.equal((await three.act(three.admin, 'naat.add', { name: 'ספורט', wide: true })).status, 403)
assert.equal((await five.act(five.admin, 'naat.add', { name: 'ספורט', wide: true })).status, 200)
for (const t of all) await until(async () => (await t.see(t.member)).wide.some((x) => x.name === 'ספורט'), `team ${t.n} has the new title`)
assert.equal((await five.see(five.member)).own.length, 0)

// somebody from another team, chosen from their names: only by team 5's administrator, and with no phones
const people = await five.call('/people', { token: five.admin, body: {} })
assert.deepEqual(people.people.map((p) => `${p.team} ${p.name}`).sort(), ['3 חבר 3', '3 מנהל 3', '4 חבר 4', '4 מנהל 4'])
assert.equal(JSON.stringify(people).includes('97250'), false)
for (const [t, token] of [[five, five.member], [three, three.admin], [four, four.admin]]) assert.equal((await t.call('/people', { token, body: {} })).status, 403)
const P = 'c-pt', has = async (t) => (await t.see(t.member)).wide.find((x) => x.key === P).holder
assert.equal((await five.act(five.admin, 'naat.assign', { key: P, team: '4', id: three.id })).status, 404)
assert.equal((await five.act(five.admin, 'naat.assign', { key: P, team: '3', id: three.id })).status, 200)
for (const t of all) await until(async () => (await has(t))?.name === 'חבר 3', `team ${t.n} knows who has it`)

// what a team reports is seen by whoever has the title, and by nobody in the other teams
assert.equal((await four.act(four.admin, 'naat.assign', { key: 'pt', id: four.id })).status, 200)
assert.equal((await five.act(five.member, 'dispatch.add', { key: P, text: 'לא' })).status, 403)
assert.equal((await four.act(four.member, 'dispatch.add', { key: P, text: 'שניים עם פטור' })).status, 200)
const got = async (t, token) => (await t.see(token)).dispatches.map((d) => `${d.team} ${d.by.name}: ${d.text}`)
await until(async () => (await got(three, three.member)).length, 'the report is there')
assert.deepEqual(await got(three, three.member), ['4 חבר 4: שניים עם פטור'])
assert.deepEqual([await got(three, three.admin), await got(five, five.admin), await got(four, four.admin)], [[], [], ['4 חבר 4: שניים עם פטור']])

// asked of the נע״ת in each team, and of the ממ״ש where there is none
const ask = (await three.act(three.member, 'post.add', { key: P, text: 'כמה רצו?', ask: 'report' })).id
const asked = async (t, token, v) => (await t.see(token, v)).spaces[P]?.posts.find((p) => p.id === ask)
await until(() => asked(four, four.member), 'team 4 is asked')
await until(() => asked(five, five.admin), 'team 5 is asked')
assert.deepEqual([(await asked(four, four.member)).waits, await asked(four, four.admin), await asked(five, five.member), await asked(four, four.member, 2)], [true, undefined, undefined, undefined])
assert.equal((await four.act(four.member, 'dispatch.add', { key: P, text: 'רצו עשרה', to: ask })).status, 200)
await until(async () => (await asked(three, three.member)).teams.find((x) => x.team === '4').n === 1, 'it is known that they reported')
assert.deepEqual((await asked(three, three.member)).teams, [{ team: '3', n: 0, of: 1 }, { team: '4', n: 1, of: 1 }, { team: '5', n: 0, of: 1 }])
assert.equal((await asked(four, four.member)).waits, false)
console.log('the whole course: all good')
