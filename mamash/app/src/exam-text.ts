// How exams and practical certifications stand, in words: for their own screen, and as a message for WhatsApp of who has done what.
import { gradeOf, howIs, isLeft, lastOf, outcomeOf, SITTING, type Id, type Outcome, type SeenExam, type View } from '../../shared/core.ts'

export const NONE = (e: SeenExam) => (e.skill ? 'טרם ביצעו' : 'טרם נבחנו')
/** How it stands among everyone who is in the team now. `sums`: in words, without names. */
export function examSums(v: View, e: SeenExam) {
  const people = [...v.members].sort((a, b) => a.name.localeCompare(b.name, 'he')), how = (id: Id) => outcomeOf(e, e.marks?.[id])
  const of = (what: Outcome | null) => people.filter((p) => how(p.id) === what), passed = of('pass'), b = of('b'), c = of('c'), fail = of('fail'), none = of(null)
  return { people, how, passed, b, c, fail, none, sums: [`${e.skill ? 'ביצעו' : 'עברו'} ${passed.length} מתוך ${people.length}`, b.length && `${SITTING.b}: ${b.length}`, c.length && `${SITTING.c}: ${c.length}`, fail.length && `לא עברו: ${fail.length}`, none.length > 0 && none.length < people.length && `${NONE(e)}: ${none.length}`].filter(Boolean) }
}
/** What someone still has ahead of them. */
export const leftFor = (list: SeenExam[], id: Id, today: string) => list.flatMap((e) => { const how = outcomeOf(e, e.marks?.[id]); return isLeft(e, how, today) ? [{ e, how }] : [] })
/** The same in a word: an exam nobody marked for them is for them still מועד א׳. */
export const leftWord = (e: SeenExam, how: Outcome | null) => (how || e.skill ? howIs(e, how) : SITTING.a)

/** Whether there is any grade in it at all. */
export const hasGrades = (v: View, list: SeenExam[]) => list.some((e) => e.pass !== null && v.members.some((p) => typeof gradeOf(e.marks?.[p.id]) === 'number'))

/**
 * The message itself. By what it is, or (`names`) by whose; `left`: only what is still ahead of each. `grades`: with
 * everyone's grade, which otherwise only they see. The days are written as dates: it is not known when it will be read.
 */
export function examText(v: View, list: SeenExam[], { names, left, grades, today }: { names?: boolean; left?: boolean; grades?: boolean; today: string }) {
  const day = (date: string) => `ב־${Number(date.slice(8))}.${Number(date.slice(5, 7))}`
  /** When whoever needs another מועד has it, if that is known and still ahead. */
  const when = (e: SeenExam, how: Outcome | null) => { const date = how === 'b' ? e.second : how === 'c' ? e.third : null; return date && date >= today ? ` ${day(date)}` : '' }
  // (A grade stays on the line of whose it is.)
  const grade = (e: SeenExam, id: Id) => { const n = gradeOf(e.marks?.[id]); return grades && e.pass !== null && typeof n === 'number' ? `\u00a0${n}` : '' }
  /** Whoever passed in מועד ב׳ or ג׳ has it beside their grade. */
  const at = (e: SeenExam, id: Id) => { const last = lastOf(e.marks?.[id]); return grade(e, id) && last && last !== 'a' ? `\u00a0(${SITTING[last]})` : '' }
  const one = list.length === 1 ? list[0]! : null
  const about = left ? 'מה נשאר להשלים' : one ? one.title : list.every((e) => e.skill) ? 'הסמכות מעשיות' : list.some((e) => e.skill) ? 'מבחנים והסמכות' : 'מבחנים'
  const head = `*${about} · ${v.team.name}*\nנכון ל־${day(today).slice(2)}`

  if (!names) return [head, ...list.map((e) => {
    const { people, passed, b, c, fail, none } = examSums(v, e), ahead = !!e.date && e.date > today
    const line = (sign: string, words: string, who: typeof people, after: (id: Id) => string = (id) => grade(e, id)) => who.length > 0 && `${sign} ${words} (${who.length}): ${who.map((p) => p.name + after(p.id)).join(', ')}`
    const lines = none.length === people.length ? [ahead ? `📅 ${day(e.date!)}` : e.skill ? 'עוד לא סומן מי ביצע' : 'עוד לא נרשמו תוצאות'] : [
      passed.length === people.length && !(grades && e.pass !== null) ? `✅ כולם ${e.skill ? 'ביצעו' : 'עברו'}` : line('✅', e.skill ? 'ביצעו' : 'עברו', passed, (id) => grade(e, id) + at(e, id)),
      line('🔁', SITTING.b + when(e, 'b'), b), line('🔁', SITTING.c + when(e, 'c'), c), line('❌', 'לא עברו', fail), line('⏳', NONE(e), none),
    ]
    return [!one && `*${e.title}*`, ...lines].filter(Boolean).join('\n')
  })].join('\n\n')

  const people = [...v.members].sort((a, b) => a.name.localeCompare(b.name, 'he')).map((p) => ({ ...p, ahead: leftFor(list, p.id, today), done: list.filter((e) => outcomeOf(e, e.marks?.[p.id]) === 'pass') }))
  const waits = (p: (typeof people)[number]) => p.ahead.map(({ e, how }) => `${e.title}\u00a0– ${leftWord(e, how)}${when(e, how)}`).join(', ')
  if (left) return [head, people.filter((p) => p.ahead.length).map((p) => `*${p.name}*: ${waits(p)}`).join('\n') || '✅ כולם השלימו הכול'].join('\n\n')
  // Whoever has nothing left is said in one line with the others, unless there are grades to say.
  const over = grades ? [] : people.filter((p) => p.done.length && !p.ahead.length)
  return [head, ...people.filter((p) => !over.includes(p) && (p.done.length || p.ahead.length)).map((p) => [
    `*${p.name}*`, p.done.length > 0 && `✅ ${p.done.map((e) => e.title + (grade(e, p.id) && `:${grade(e, p.id)}`) + at(e, p.id)).join(', ')}`, p.ahead.length > 0 && `⏳ ${waits(p)}`,
  ].filter(Boolean).join('\n')), over.length > 0 && (over.length === people.length ? '✅ כולם השלימו הכול' : `*השלימו הכול (${over.length})*\n✅ ${over.map((p) => p.name).join(', ')}`)].filter(Boolean).join('\n\n')
}
