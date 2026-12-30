// How exams and practical certifications stand, in words: for their own screen, and as a message for WhatsApp of who has done what.
import { gradeOf, howIs, isLeft, lastOf, outcomeOf, SITTING, takes, type Id, type Outcome, type Shown, type View } from '../../shared/core.ts'

/** Those it is told of, with their names. */
type People = { members: { id: Id; name: string }[] }
export const NONE = (e: Shown) => (e.skill ? 'טרם ביצעו' : 'טרם נבחנו')
/** Of those who have been to it, before the results are in. */
export const WAIT = (e: Shown) => (e.pass === null ? 'ממתינים לתוצאה' : 'ממתינים לציון')
/** Those of the team whose it is, by name. */
export const takersOf = (v: People, e: Shown) => v.members.filter((p) => takes(e, p.id)).sort((a, b) => a.name.localeCompare(b.name, 'he'))
/** How it stands among them now. `sums`: in words, without names. */
export function examSums(v: People, e: Shown) {
  const people = takersOf(v, e), how = (id: Id) => outcomeOf(e, e.marks?.[id])
  const of = (what: Outcome | null) => people.filter((p) => how(p.id) === what), passed = of('pass'), b = of('b'), c = of('c'), fail = of('fail'), sat = of('sat'), none = of(null)
  // (Before the first result is in, what there is to say is who has been to it.)
  if (sat.length && sat.length + none.length === people.length) return { people, how, passed, b, c, fail, sat, none, sums: [`נבחנו ${sat.length} מתוך ${people.length}`, WAIT(e)] }
  return { people, how, passed, b, c, fail, sat, none, sums: [`${e.skill ? 'ביצעו' : 'עברו'} ${passed.length} מתוך ${people.length}`, b.length && `${SITTING.b}: ${b.length}`, c.length && `${SITTING.c}: ${c.length}`, fail.length && `לא עברו: ${fail.length}`, sat.length && `${WAIT(e)}: ${sat.length}`, none.length > 0 && none.length < people.length && `${NONE(e)}: ${none.length}`].filter(Boolean) }
}
/** Everybody whose it is has passed: there is nothing left to follow in it. (Someone who only waits for a result, or who did not pass, still keeps it going.) */
export const isOver = (v: People, e: Shown) => { const people = takersOf(v, e); return !!e.marks && people.length > 0 && people.every((p) => outcomeOf(e, e.marks![p.id]) === 'pass') }
/** What someone still has ahead of them. */
export const leftFor = <E extends Shown>(list: E[], id: Id, today: string) => list.flatMap((e) => { const how = outcomeOf(e, e.marks?.[id]); return takes(e, id) && isLeft(e, how, today) ? [{ e, how }] : [] })
/** What they have been to, with no result yet: there is nothing for them to do, and it is not behind them either. */
export const waitsOf = <E extends Shown>(list: E[], id: Id) => list.filter((e) => takes(e, id) && outcomeOf(e, e.marks?.[id]) === 'sat')
/** What is behind them. */
export const doneOf = <E extends Shown>(list: E[], id: Id) => list.filter((e) => takes(e, id) && outcomeOf(e, e.marks?.[id]) === 'pass')
/** What is said once nobody has anything left. */
export const allDone = (v: People, list: Shown[]) => (v.members.some((p) => waitsOf(list, p.id).length) ? 'לאף אחד לא נשאר מה להשלים, וממתינים לתוצאות' : 'כולם השלימו הכול')
/** The same in a word: an exam nobody marked for them is for them still מועד א׳. */
export const leftWord = (e: Shown, how: Outcome | null) => (how || e.skill ? howIs(e, how) : SITTING.a)

/** Whether there is any grade in it at all. */
export const hasGrades = (v: People, list: Shown[]) => list.some((e) => e.pass !== null && takersOf(v, e).some((p) => typeof gradeOf(e.marks?.[p.id]) === 'number'))

/**
 * The message itself. By what it is, or (`names`) by whose; `left`: only what is still ahead of each. `grades`: with
 * everyone's grade, which otherwise only they see. `given`: it says that they were just given out. `full`: all there is in one long message, each of them and then what each person has left. The days are written as dates: it is not known when it will be read.
 */
export function examText(v: People & Pick<View, 'team'>, list: Shown[], { names, left, grades, given, full, today }: { names?: boolean; left?: boolean; grades?: boolean; given?: boolean; full?: boolean; today: string }) {
  const day = (date: string) => `ב־${Number(date.slice(8))}.${Number(date.slice(5, 7))}`
  /** When whoever needs another מועד has it, if that is known and still ahead. */
  const when = (e: Shown, how: Outcome | null) => { const date = how === 'b' ? e.second : how === 'c' ? e.third : null; return date && date >= today ? ` ${day(date)}` : '' }
  // (A grade stays on the line of whose it is.)
  const grade = (e: Shown, id: Id) => { const n = gradeOf(e.marks?.[id]); return grades && e.pass !== null && typeof n === 'number' ? `\u00a0${n}` : '' }
  /** Whoever passed in מועד ב׳ or ג׳ has it beside their grade. */
  const at = (e: Shown, id: Id) => { const last = lastOf(e.marks?.[id]); return grade(e, id) && last && last !== 'a' ? `\u00a0(${SITTING[last]})` : '' }
  const one = list.length === 1 ? list[0]! : null
  const about = left ? 'מה נשאר להשלים' : one ? one.title : list.every((e) => e.skill) ? 'הסמכות מעשיות' : list.some((e) => e.skill) ? 'מבחנים והסמכות' : 'מבחנים'
  const head = given && one ? `*חולקו ${one.pass === null ? 'תוצאות' : 'ציונים'}: ${one.title}*\n${v.team.name}` : `*${full ? 'סיכום ' : ''}${about} · ${v.team.name}*\nנכון ל־${day(today).slice(2)}`

  const things = () => list.map((e) => {
    const { people, passed, b, c, fail, sat, none } = examSums(v, e), ahead = !!e.date && e.date > today
    const line = (sign: string, words: string, who: typeof people, after: (id: Id) => string = (id) => grade(e, id)) => who.length > 0 && `${sign} ${words} (${who.length}): ${who.map((p) => p.name + after(p.id)).join(', ')}`
    // (What is only for some never says "everyone": it says who they are.)
    const lines = none.length === people.length ? [ahead ? `📅 ${day(e.date!)}` : e.skill ? 'עוד לא סומן מי ביצע' : 'עוד לא נרשמו תוצאות', e.who && line('👥', 'צריכים לעשות', people)] : [
      passed.length === people.length && !e.who && !(grades && e.pass !== null) ? `✅ כולם ${e.skill ? 'ביצעו' : 'עברו'}` : line('✅', e.skill ? 'ביצעו' : 'עברו', passed, (id) => grade(e, id) + at(e, id)),
      line('🔁', SITTING.b + when(e, 'b'), b), line('🔁', SITTING.c + when(e, 'c'), c), line('❌', 'לא עברו', fail),
      sat.length === people.length && !e.who ? `📝 כולם נבחנו, ${WAIT(e)}` : line('📝', `נבחנו, ${WAIT(e)}`, sat), line('⏳', NONE(e), none),
    ]
    return [!one && `*${e.title}*`, ...lines].filter(Boolean).join('\n')
  })
  if (!names && !full) return [head, ...things()].join('\n\n')

  const people = [...v.members].sort((a, b) => a.name.localeCompare(b.name, 'he')).map((p) => ({ ...p, ahead: leftFor(list, p.id, today), done: doneOf(list, p.id), sat: waitsOf(list, p.id) }))
  const waits = (p: (typeof people)[number]) => p.ahead.map(({ e, how }) => `${e.title}\u00a0– ${leftWord(e, how)}${when(e, how)}`).join(', ')
  if (full) {
    const ahead = people.filter((p) => p.ahead.length), done = people.filter((p) => p.done.length && !p.ahead.length && !p.sat.length)
    return [head, ...things(), ahead.length ? ['*מה נשאר לכל אחד*', ...ahead.map((p) => `${p.name}: ${waits(p)}`), done.length > 0 && `✅ השלימו הכול (${done.length}): ${done.map((p) => p.name).join(', ')}`].filter(Boolean).join('\n') : `✅ ${allDone(v, list)}`].join('\n\n')
  }
  if (left) return [head, people.filter((p) => p.ahead.length).map((p) => `*${p.name}*: ${waits(p)}`).join('\n') || `✅ ${allDone(v, list)}`].join('\n\n')
  // Whoever has nothing left is said in one line with the others, unless there are grades to say.
  const over = grades ? [] : people.filter((p) => p.done.length && !p.ahead.length && !p.sat.length)
  return [head, ...people.filter((p) => !over.includes(p) && (p.done.length || p.ahead.length || p.sat.length)).map((p) => [
    `*${p.name}*`, p.done.length > 0 && `✅ ${p.done.map((e) => e.title + (grade(e, p.id) && `:${grade(e, p.id)}`) + at(e, p.id)).join(', ')}`, p.sat.length > 0 && `📝 ${p.sat.map((e) => `${e.title}\u00a0– ${howIs(e, 'sat')}`).join(', ')}`, p.ahead.length > 0 && `⏳ ${waits(p)}`,
  ].filter(Boolean).join('\n')), over.length > 0 && (over.length === people.length ? '✅ כולם השלימו הכול' : `*השלימו הכול (${over.length})*\n✅ ${over.map((p) => p.name).join(', ')}`)].filter(Boolean).join('\n\n')
}
