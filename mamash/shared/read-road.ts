// Reads the weeks of the course out of a message: what each is called, and whether its weekend is at home or on the base.
// The two may stand on one line ("שבוע 3: שטח, יוצאים") or in two lists, the names in their order and the weekends by
// number. Whoever pastes it sees what was found before it is saved.
import { addDays, daysBetween, sunday } from './core.ts'
import { plain } from './read-day.ts'

export type RoadText = {
  list: { name?: string; home?: boolean }[]
  /** How many weeks there are: `said` in words, or as far as they are numbered. */
  count?: number
  said?: true
  start?: string
  end?: string
  /** The week it calls the present one, when it does not say when they began: `start` is then the Sunday that makes it so. */
  now?: number
}
const ORDER = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי', 'שמיני', 'תשיעי', 'עשירי']
const TEENS = ['אח(?:ד|ת)', 'ש(?:נים|ניים|תים|תיים)', 'שלושה?', 'ארבעה?', 'חמי?שה?', 'שי?שה?', 'שבעה?', 'שמונה', 'תשעה?']
const STOP = '(?![א-ת\\d]|[./]\\d)'
const NUMBERED = new RegExp(`^ה?שבוע\\s+(?:מס(?:פר|['׳]?)\\s*)?(?:ה?(${ORDER.join('|')})|ה?(${TEENS.join('|')})\\s+עשרה?|(\\d{1,2})|([א-י])(?=['׳]|\\s*(?:$|[:\\-–—,])))${STOP}['׳]?(.*)$`)
/** A list by numbers alone: "3. שטח". */
const LISTED = /^(\d{1,2})\s*[.):\-–—]\s*(?!\d)(.*[א-ת].*)$/
const NAMED = /^שבוע\s+(?!(?:טוב|הבא|שעבר|שלם|הזה|נעים|מוצלח)(?![א-ת]))[א-ת]/
const word = (list: string) => new RegExp(`(^|[^א-ת])((?:לא\\s+)?)(?:אנחנו\\s+)?(?:${list})(?:\\s+(?:הביתה|שבת|לבית|בבסיס))?(?![א-ת])`)
const HOME = word('יוצאים|יצאנו|יוצאות|יוצא|נצא|יציאה|הביתה|בבית|בית'), BASE = word('סוגרים|סגרנו|סוגרות|סוגר|נסגור|סגירה|סגור|נשארים|נשארנו')
const NOW = /[(\[]?\s*(?:(?:זה\s+)?(?:השבוע\s+(?:הנוכחי|הזה)|ה?נוכחי|עכשיו|אנחנו כאן|השבוע))(?![א-ת])\s*[)\]]?/
const DATE = /(\d{1,2})[./](\d{1,2})(?:[./](\d{4}|\d{2}))?(?!\d)/
const DATES = new RegExp(`(?:\\d{1,2}(?:[./]\\d{1,2}(?:[./]\\d{2,4})?)?\\s*[-–—]\\s*)?${DATE.source}`, 'g')

/** A day and a month without a year are the nearest such day. */
function dayOf(line: string, near: string) {
  const m = DATE.exec(line)
  if (!m) return undefined
  const tail = `${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`, year = Number(near.slice(0, 4))
  const real = (y: number) => { const d = `${y}-${tail}`; return !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && addDays(d, 0) === d ? [d] : [] }
  return (m[3] ? real(Number(m[3]) + (m[3].length === 2 ? 2000 : 0)) : [year - 1, year, year + 1].flatMap(real)).sort((a, b) => Math.abs(daysBetween(near, a)) - Math.abs(daysBetween(near, b)))[0]
}
/** What a line says of a week, besides its number. */
function saidOf(rest: string) {
  const home = HOME.exec(rest), base = BASE.exec(rest)
  const name = rest.replace(DATES, ' ').replace(HOME, '$1 ').replace(BASE, '$1 ').replace(NOW, ' ').replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/[^\p{L}\p{N}"'׳״()+&/ \-–—,.:]/gu, ' ')
    .replace(/\s+/g, ' ').replace(/^[\s\-–—:,.|/]+|[\s\-–—:,.|/]+$/g, '').slice(0, 40).trim()
  return { ...(/[א-תA-Za-z]/.test(name) && { name }), ...(home ? { home: !home[2] } : base ? { home: !!base[2] } : {}), now: NOW.test(rest) }
}

export function readRoad(text: string, today: string): RoadText | null {
  const list: RoadText['list'] = [], names: { name?: string; home?: boolean }[] = []
  let count = 0, numbered = 0, now = 0, start: string | undefined, end: string | undefined
  const put = (n: number, { now: here, ...said }: ReturnType<typeof saidOf>) => {
    if (n < 1 || n > 52) return
    while (list.length < n) list.push({})
    Object.assign(list[n - 1]!, said)
    numbered = Math.max(numbered, n)
    if (here) now = n
  }
  for (const raw of text.split('\n')) {
    const line = plain(raw).replace(/^[^\p{L}\p{N}]+/u, '').trim(), m = NUMBERED.exec(line), by = m ? null : LISTED.exec(line)
    if (m) put(m[1] ? ORDER.indexOf(m[1]) + 1 : m[2] ? TEENS.findIndex((x) => new RegExp(`^${x}$`).test(m[2]!)) + 11 : m[3] ? Number(m[3]) : 'אבגדהוזחטי'.indexOf(m[4]!) + 1, saidOf(m[5]!))
    else if (by) put(Number(by[1]), saidOf(by[2]!))
    else if (NAMED.test(line) && line.split(/\s+/).length <= 8) { const { now: here, ...said } = saidOf(line); names.push(said); if (here) now = names.length }
    else {
      const many = /(?:^|[^\d./])(\d{1,2})\s+שבועות/.exec(line)
      if (many) count = Number(many[1])
      if (/סיום|סוף|מסיימים|היום האחרון|נגמר/.test(line)) end = dayOf(line, today) ?? end
      else if (/התחל|תחיל|היום הראשון|פתיחה/.test(line)) start = dayOf(line, today) ?? start
    }
  }
  // The names come in their order, each to the next week that has none of its own.
  let at = 0
  for (const said of names) {
    while (list[at]?.name) at++
    while (list.length <= at) list.push({})
    Object.assign(list[at++]!, said)
  }
  if (!list.length && !count && !start && !end) return null
  const guess = now > 0 && !start
  if (guess) start = addDays(sunday(today), -7 * (now - 1))
  return { list, ...(count > 0 && count <= 52 ? { count: Math.max(count, list.length), said: true as const } : numbered > 0 && { count: Math.max(numbered, list.length) }), ...(start && { start }), ...(end && { end }), ...(guess && { now }) }
}
