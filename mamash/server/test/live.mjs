// End to end against a running worker: `npx wrangler dev --port 8799 --var SETUP_HASH:<hash of "test-key">`, then `node test/live.mjs`.
// For another team: `--var SETUP_HASH_3:<the same>`, and API=http://127.0.0.1:8799/t/3.
import assert from 'node:assert/strict'
const B = process.env.API ?? 'http://127.0.0.1:8799'
const call = async (path, { token, body } = {}) => {
  const r = await fetch(B + path, { method: body ? 'POST' : 'GET', headers: { ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) })
  return { status: r.status, ...(await r.json()) }
}
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date())
assert.equal((await (await fetch(new URL('/health', B))).json()).service, 'mamash-api')
assert.equal((await call('/state')).status, 401)
const who = { name: 'מנהל', phone: '0500000001', courseStart: today, weeks: 14 }
assert.equal((await call('/setup', { body: { ...who, key: 'wrong' } })).status, 403)
const admin = (await call('/setup', { body: { ...who, key: 'test-key' } })).token
assert.ok(admin)
assert.equal((await call('/setup', { body: { ...who, phone: '0500000009', key: 'test-key' } })).status, 409)
const act = (token, type, rest) => call('/act', { token, body: { type, ...rest } })
const bId = (await act(admin, 'member.add', { name: 'בית', phone: '0500000002' })).id
const b = (await call('/link', { token: admin, body: { id: bId } })).token
assert.equal((await call('/link', { token: b, body: { id: bId } })).status, 403)

// the team's sign-up link
assert.equal((await call('/invite', { token: b, body: {} })).status, 403)
const { key } = await call('/invite', { token: admin, body: {} })
assert.equal((await call('/invite', { token: admin, body: {} })).key, key)
assert.equal((await call('/join/info', { body: { key: 'nope' } })).status, 403)
assert.equal((await call('/join/info', { body: { key } })).free.length, 7)
const joiner = await call('/join', { body: { key, name: 'נרשמת', phone: '0500000003', naat: 'nav' } })
const seen = (await call('/state', { token: joiner.token })).view
assert.equal(seen.naats.nav, seen.me)
assert.equal((await call('/join', { body: { key, name: 'מתחזה', phone: '0500000001' } })).status, 409)
await call('/invite/off', { token: admin, body: {} })
assert.equal((await call('/join', { body: { key, name: 'מאוחר', phone: '0500000004' } })).status, 403)
assert.notEqual((await call('/invite', { token: admin, body: {} })).key, key)

// live updates
const heard = []
const ws = new WebSocket(B.replace('http', 'ws') + '/ws')
const closed = new Promise((r) => { ws.onclose = (e) => r(e.code) })
await new Promise((r) => { ws.onopen = r })
ws.onmessage = (e) => heard.push(e.data)
ws.send(JSON.stringify({ token: b }))
const until = async (f) => { for (let i = 0; i < 60; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 50)) } assert.fail('timed out') }
await until(() => heard.includes('{"t":"ready"}'))
const ev = await act(admin, 'event.add', { date: today, start: '10:00', end: '11:00', title: 'שיעור' })
assert.equal(ev.status, 200)
await until(() => heard.includes('{"t":"changed"}'))
assert.equal((await call('/state', { token: b })).view.events[0].title, 'שיעור')
assert.equal((await act(b, 'event.delete', { id: ev.id })).status, 403)
const bad = new WebSocket(B.replace('http', 'ws') + '/ws')
await new Promise((r) => { bad.onopen = r })
const badClosed = new Promise((r) => { bad.onclose = (e) => r(e.code) })
bad.send('{"token":"nope"}')
assert.equal(await badClosed, 4001)

// clearing the schedule and taking it back, in the largest parts the app sends
const long = Array.from({ length: 40 }, (_, i) => ({ date: today, start: '10:00', end: '11:00', title: 'א'.repeat(80), place: 'ב'.repeat(60), note: `${i}`.padEnd(500, 'ג') }))
const before = (await call('/state', { token: admin })).view.events
await act(admin, 'event.restore', { list: long })
assert.equal((await call('/state', { token: admin })).view.events.length, before.length + 40)
await act(admin, 'event.clear')
assert.equal((await call('/state', { token: admin })).view.events.length, 0)
if (before.length) await act(admin, 'event.restore', { list: before })

// a day written at once, with its notes; a correction takes the place of one line; and all of it taken back
const day = async () => { const { events, notes } = (await call('/state', { token: b })).view; return [events.filter((e) => e.date === today).map((e) => `${e.start} ${e.title}`).sort(), notes[today]] }
const was = (await call('/state', { token: admin })).view.events.map(({ id: _, ...e }) => e)
await act(admin, 'day.write', { date: today, list: [{ start: '08:00', end: '09:00', title: 'א' }, { start: '09:00', end: '10:00', title: 'ב' }], instead: 'day', note: 'להביא מים' })
assert.deepEqual(await day(), [['08:00 א', '09:00 ב'], 'להביא מים'])
const line = (await call('/state', { token: admin })).view.events.find((e) => e.title === 'ב')
await act(admin, 'day.write', { date: today, list: [{ start: '09:30', end: '10:00', title: 'ב' }], instead: [line.id] })
assert.deepEqual(await day(), [['08:00 א', '09:30 ב'], 'להביא מים'])
assert.equal((await act(b, 'day.note', { date: today, text: 'לא' })).status, 403)
await act(admin, 'day.write', { date: today, list: was, instead: 'day', note: '' })
assert.deepEqual(await day(), [was.map((e) => `${e.start} ${e.title}`), undefined])

// turns: two press the same one at once, and one of them gets it
const turns = (await act(admin, 'post.add', { text: 'שיחות', ask: 'choose', one: true, day: today, options: ['20:00', '20:15', '20:30'] })).id
const both = await Promise.all([b, joiner.token].map((token) => act(token, 'post.answer', { id: turns, choice: 0 })))
assert.deepEqual(both.map((r) => r.status).sort(), [200, 409])

// an hour to answer until: the reminder goes by itself, so another one right after it is refused
const at = Math.ceil((Date.now() + 20_000) / 60_000) * 60_000, sentAt = Date.now()
const hour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' }).format(at)
const timed = (await act(admin, 'post.add', { text: 'למלא טופס', ask: 'read', did: true, until: hour })).id
assert.equal((await call('/state', { token: b })).view.posts.find((p) => p.id === timed).until, at)
const reminded = new Promise((r) => setTimeout(r, sentAt + (at - sentAt) / 2 + 2500 - Date.now())).then(() => act(admin, 'post.remind', { id: timed }))

// an update: b answers, the ממ״ש sees who, and only screens it is on hear about it
assert.equal((await act(b, 'post.add', { text: 'לא', ask: 'read' })).status, 403)
const post = (await act(admin, 'post.add', { text: 'לבוא עם מים', ask: 'read' })).id
const of = async (token, id) => (await call('/state', { token })).view.posts.find((p) => p.id === id)
assert.equal((await of(b, post)).waits, true)
await new Promise((r) => setTimeout(r, 200))
heard.length = 0
await act(joiner.token, 'post.answer', { id: post, choice: 0 })
await new Promise((r) => setTimeout(r, 300))
assert.deepEqual(heard, [], 'who has read is not on this phone')
assert.deepEqual((await of(admin, post)).got, { [seen.me]: 0 })
assert.deepEqual((await of(admin, post)).missing, [bId])
assert.equal((await of(b, post)).got, undefined)
await act(b, 'post.answer', { id: post, choice: 0 })
await until(() => heard.includes('{"t":"changed"}'))
assert.equal((await act(admin, 'post.remind', { id: post })).status, 400)

// who gets no notifications: only the ממ״ש is told, and it follows the phones
const quiet = async (token) => (await call('/state', { token })).view.quiet
assert.ok((await quiet(admin)).includes(bId))
assert.equal(await quiet(b), undefined)
const b64 = (n) => Buffer.from(crypto.getRandomValues(new Uint8Array(n))).toString('base64url')
const subscription = { endpoint: `https://fcm.googleapis.com/fcm/send/${b64(12)}`, keys: { p256dh: b64(65), auth: b64(16) } }
await call('/push/on', { token: b, body: { subscription } })
assert.ok(!(await quiet(admin)).includes(bId))
await call('/push/off', { token: b, body: { endpoint: subscription.endpoint } })
assert.ok((await quiet(admin)).includes(bId))

// exams: a grade reaches only whose it is, and only once it is given out
const exams = async (token) => (await call('/state', { token })).view.exams
const { id: exam } = await act(admin, 'exam.add', { title: 'מבחן', date: today, pass: 70 }), me = (await call('/state', { token: admin })).view.me
await act(admin, 'exam.mark', { id: exam, member: bId, value: 55 }); await act(admin, 'exam.mark', { id: exam, member: me, value: 93 })
assert.deepEqual((await exams(admin))[0].marks, { [bId]: { a: 55 }, [me]: { a: 93 } })
assert.ok(!('mine' in (await exams(b))[0]) && !('marks' in (await exams(b))[0]))
assert.equal((await act(b, 'exam.mark', { id: exam, member: bId, value: 100 })).status, 403)
assert.equal((await act(admin, 'exam.give', { id: exam })).status, 200)
const [told] = await exams(b)
assert.equal(told.mine.a, 55); assert.ok(!JSON.stringify(told).includes('93') && !('given' in told))
// a third sitting, also of whoever's grade nobody knows. An app that knows only two hears of the last one as the second
assert.equal((await act(b, 'exam.need', { id: exam, member: bId, need: 'c' })).status, 403)
assert.equal((await act(admin, 'exam.need', { id: exam, member: bId, need: 'c' })).status, 200)
assert.equal((await exams(b))[0].mine.a, 55) // (nothing new before it is given out)
await act(admin, 'exam.give', { id: exam })
const { a: first, b: second } = (await call('/state?v=4', { token: b })).view.exams[0].mine
assert.deepEqual([first, second, (await exams(b))[0].mine], [55, null, undefined])
for (const v of ['', '?v=2', '?v=3']) for (const x of (await call('/state' + v, { token: admin })).view.exams ?? []) for (const m of Object.values(x.marks)) assert.ok(!('c' in m) && Object.values(m).every((n) => typeof n === 'number'), v)
// practical: everyone sees at once whether they have done it, and an app that knows neither this nor a pass without a grade is not told of them
const now = async (token, v = 6) => (await call(`/state?v=${v}`, { token })).view.exams
const { id: skill } = await act(admin, 'exam.add', { title: 'הסמכה', skill: true })
assert.equal((await act(admin, 'exam.add', { title: ' הסמכה ', skill: true })).status, 400)
assert.equal((await act(b, 'exam.rest', { id: skill, ids: [bId] })).status, 403)
assert.equal((await act(admin, 'exam.rest', { id: skill, ids: [bId] })).status, 200)
assert.equal((await now(b)).find((e) => e.id === skill).mine.a, 1)
assert.ok(!('marks' in (await now(b)).find((e) => e.id === skill)))
await act(admin, 'exam.mark', { id: exam, member: bId, sitting: 'c', value: true }); await act(admin, 'exam.give', { id: exam })
assert.equal((await now(b)).find((e) => e.id === exam).mine.c, true)
for (const v of [2, 3, 4]) { const list = await now(b, v); assert.equal(list.length, 1); assert.ok(!('mine' in list[0])); assert.ok(!(bId in (await now(admin, v))[0].marks)) }
// whoever waits for a result: an app that never heard of it has what was written before
const { id: next } = await act(admin, 'exam.add', { title: 'מבחן אחר', pass: 70 }), other = async (token, v) => (await now(token, v)).find((e) => e.id === next)
await act(admin, 'exam.mark', { id: next, member: bId, value: 40 }); await act(admin, 'exam.give', { id: next })
assert.equal((await act(admin, 'exam.mark', { id: next, member: bId, sitting: 'b', value: 'sat' })).status, 200)
assert.equal((await act(admin, 'exam.rest', { id: next, ids: [me, bId], value: 'sat' })).status, 200)
assert.deepEqual((await other(admin)).marks, { [bId]: { a: 40, b: 'sat' }, [me]: { a: 'sat' } }); assert.equal((await other(b)).mine.b, 'sat')
for (const v of [4, 5]) { assert.deepEqual((await other(admin, v)).marks, { [bId]: { a: 40 } }); assert.ok(!JSON.stringify([await now(admin, v), await now(b, v)]).includes('sat"')) }
assert.equal((await other(b, 5)).mine.a, 40)
await act(admin, 'exam.delete', { id: next })
// only for some of the team: the others do not have it at all, whatever their app
const { id: some } = await act(admin, 'exam.add', { title: 'מבחן לחלק', pass: 70, who: [me] }), has = async (token, v) => (await now(token, v)).some((e) => e.id === some)
for (const v of [2, 4, 5, 6]) assert.deepEqual([await has(admin, v), await has(b, v)], [true, false], v)
assert.equal((await act(admin, 'exam.update', { id: some, title: 'מבחן לחלק', pass: 70, who: [bId] })).status, 200); assert.ok(await has(b)); assert.ok(!JSON.stringify(await now(b)).includes('"who"'))
await act(admin, 'exam.delete', { id: some })
await act(admin, 'exam.delete', { id: skill })
await act(admin, 'exam.delete', { id: exam })
assert.deepEqual(await exams(b), [])

// what the ממ״ש keeps for themselves reaches nobody else, an administrator included
assert.equal((await act(b, 'memo.add', { text: 'סוד' })).status, 403)
const { id: memo } = await act(admin, 'memo.add', { text: 'סוד גדול' }), memos = async (token) => (await call('/state?v=4', { token })).view.memos
assert.deepEqual((await memos(admin)).map((m) => [m.id, m.text]), [[memo, 'סוד גדול']])
assert.ok(!JSON.stringify(await call('/state?v=4', { token: b })).includes('סוד'))
assert.equal((await act(b, 'memo.tick', { id: memo, done: true })).status >= 400, true)
await act(admin, 'memo.tick', { id: memo, done: true })
assert.ok((await memos(admin))[0].done)
await act(admin, 'memo.delete', { id: memo })
assert.deepEqual(await memos(admin), [])

// a task that each marks for themselves
const { id: form } = await act(admin, 'task.add', { title: 'טופס', who: [], each: true }), formOf = async (token) => (await call('/state', { token })).view.tasks.find((t) => t.id === form)
await act(b, 'task.tick', { id: form, done: true })
assert.deepEqual([(await formOf(b)).done, (await formOf(admin)).done, (await formOf(admin)).each.missing.includes(bId)], [true, false, false])
assert.ok((await formOf(admin)).each.missing.includes(me))
assert.equal((await formOf(b)).each.got, undefined)
await act(admin, 'task.delete', { id: form })

// groups: kept, only for whoever chooses people, and an exam for one of them
const crew = (await act(admin, 'crew.add', { name: 'נהגים', who: [bId] })).id
assert.deepEqual((await call('/state', { token: admin })).view.crews.map((x) => [x.id, x.name, x.who]), [[crew, 'נהגים', [bId]]])
assert.equal((await call('/state', { token: b })).view.crews, undefined)
assert.equal((await act(b, 'crew.add', { name: 'שלי', who: [bId] })).status, 403)
await act(admin, 'crew.delete', { id: crew })
assert.deepEqual((await call('/state', { token: admin })).view.crews, [])

// medic privacy through the real API
await act(b, 'medic.join', { date: today })
assert.deepEqual((await call('/state', { token: admin })).view.medic[today].who, [bId])
// (The ממ״ש writes whoever told them, also a name that is not in the app. Nobody else may.)
const onlyName = (await act(admin, 'member.add', { names: ['רק שם'] })).id
assert.equal((await act(b, 'medic.set', { date: today, add: [onlyName], remove: [] })).status, 403)
await act(admin, 'medic.set', { date: today, add: [onlyName], remove: [] })
assert.deepEqual((await call('/state', { token: admin })).view.medic[today].who, [bId, onlyName])
assert.deepEqual((await call('/state', { token: b })).view.medic[today], { count: 2, mine: true })
await act(admin, 'member.remove', { id: onlyName })
assert.deepEqual((await call('/state', { token: admin })).view.medic[today].who, [bId])
await act(admin, 'mamash.give', { id: bId })
assert.equal((await call('/state', { token: admin })).view.medic[today].who, undefined)

// pairing: works once
const { code } = await call('/pair/new', { token: b, body: {} })
const paired = (await call('/pair', { body: { code } })).token
assert.equal((await call('/state', { token: paired })).view.me, bId)
assert.equal((await call('/pair', { body: { code } })).status, 403)
for (let i = 0; i < 25; i++) await call('/pair', { body: { code: '000000' } })
assert.equal((await call('/pair', { body: { code: '000000' } })).status, 429)

assert.ok((await call('/push/key', { token: b })).key.length > 80)
assert.equal((await call('/push/on', { token: b, body: { subscription: { endpoint: 'https://evil.com', keys: {} } } })).status, 400)
assert.equal((await call('/act', { token: b, body: [1] })).status, 400)

const again = await reminded
assert.deepEqual([again.status, /כבר נשלחה/.test(again.error)], [400, true])

// the link to watch the exams: made and closed by the ממ״ש, shows only names and how they stand, and changes by itself
{
  // (By now בית is the ממ״ש.)
  const plain = joiner.token
  const see = (key) => call('/board/see', { body: { key } })
  assert.deepEqual([(await see('nope')).status, (await see()).status, (await call('/board', { token: plain, body: {} })).status], [403, 403, 403])
  const quiz = (await act(admin, 'exam.add', { title: 'מבחן לצפייה', pass: 80 })).id
  await act(admin, 'exam.mark', { id: quiz, member: bId, value: 93 })
  const { board: { key, grades } } = (await call('/board', { token: admin, body: {} })).view
  assert.equal(grades, false)
  assert.equal((await call('/state', { token: plain })).view.board, undefined)
  const shown = async () => { const r = await see(key); return { ...r, mark: r.board?.exams.find((e) => e.id === quiz)?.marks[bId] } }
  const first = await shown()
  assert.deepEqual([first.status, first.mark, first.at, Object.keys(first.board).sort()], [200, { a: true }, undefined, ['exams', 'grades', 'members', 'team']])
  assert.ok(!/9725|phone|given/.test(JSON.stringify(first)))
  // It opens nothing else, and nothing can be done with it.
  assert.deepEqual([(await call('/state', { token: key })).status, (await act(key, 'exam.delete', { id: quiz })).status], [401, 401])
  const told = [], eye = new WebSocket(B.replace('http', 'ws') + '/ws'), shut = new Promise((r) => { eye.onclose = (e) => r(e.code) })
  await new Promise((r) => { eye.onopen = r })
  eye.onmessage = (e) => told.push(e.data)
  eye.send(JSON.stringify({ board: key }))
  await until(() => told.includes('{"t":"ready"}'))
  // (What is not theirs to see does not reach them: not even that something has changed.)
  await act(admin, 'event.add', { date: today, start: '12:00', end: '13:00', title: 'סוד' })
  await act(admin, 'exam.give', { id: quiz })
  await act(admin, 'exam.mark', { id: quiz, member: bId, value: 95 })
  assert.equal(told.length, 1)
  await act(admin, 'exam.mark', { id: quiz, member: bId, value: 70 })
  await until(() => told.length === 2)
  const next = await shown()
  assert.deepEqual([next.mark, Math.abs(next.at - Date.now()) < 5000], [{ a: null }, true])
  assert.equal((await call('/board', { token: admin, body: { grades: true } })).view.board.key, key)
  await until(() => told.length === 3)
  assert.deepEqual((await shown()).mark, { a: 70 })
  // It writes only once it may, and only in the exams.
  const write = (action) => call('/board/act', { body: { key, action } })
  assert.equal((await write({ type: 'exam.mark', id: quiz, member: bId, value: 88 })).status, 403)
  const open = (await call('/board', { token: admin, body: { grades: true, edit: true } })).view.board
  assert.deepEqual([open.key, open.edit], [key, true])
  await until(() => told.length === 4)
  // (An older app knows only of the grades, and does not take it away.)
  assert.equal((await call('/board', { token: admin, body: { grades: true } })).view.board.edit, true)
  assert.deepEqual([(await write({ type: 'exam.delete', id: quiz })).status, (await write({ type: 'event.add', date: today, start: '12:00', end: '13:00', title: 'סוד' })).status, (await write('x')).status, (await call('/board/act', { body: { key: 'nope', action: { type: 'exam.give', id: quiz } } })).status], [403, 403, 400, 401])
  const wrote = await write({ type: 'exam.mark', id: quiz, member: bId, value: 88 })
  assert.deepEqual([wrote.status, wrote.board.exams.find((e) => e.id === quiz).marks[bId], /9725|phone/.test(JSON.stringify(wrote))], [200, { a: 88 }, false])
  assert.equal((await call('/state', { token: admin })).view.exams.find((e) => e.id === quiz).marks[bId].a, 88)
  assert.equal((await write({ type: 'exam.give', id: quiz })).board.exams.find((e) => e.id === quiz).given[bId].a, 88)
  assert.equal((await call('/board', { token: admin, body: { grades: true, edit: false } })).view.board.edit, false)
  assert.equal((await write({ type: 'exam.mark', id: quiz, member: bId, value: 5 })).status, 403)
  assert.equal((await call('/board/off', { token: plain, body: {} })).status, 403)
  assert.equal((await call('/board/off', { token: admin, body: {} })).view.board, undefined)
  assert.deepEqual([await shut, (await shown()).status], [4001, 403])
  assert.notEqual((await call('/board', { token: admin, body: {} })).view.board.key, key)
  await act(admin, 'exam.delete', { id: quiz })
}

// taking access away closes everything
await act(b, 'mamash.give', { id: (await call('/state', { token: admin })).view.me })
await act(admin, 'member.revoke', { id: bId })
assert.equal(await closed, 4001)
assert.equal((await call('/state', { token: b })).status, 401)
assert.equal((await call('/state', { token: paired })).status, 401)
console.log('live server: all good')
