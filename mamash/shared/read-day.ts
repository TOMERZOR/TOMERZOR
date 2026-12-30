// Reads a day's schedule out of text people already have: a WhatsApp message, a table's cells, a scanned page.
// One activity on a line, its hours before or after its name. What is said about the day as a whole becomes the
// day's notes. Whoever pastes it checks the result before it is saved.
import { addDays, endOf, minutesOf, noEnd, timeOf, type Event } from './core.ts'

export type Draft = { start: string; end: string; title: string; place: string; note: string }
/** `open`: the text gave no end, and an hour was assumed. */
export type Line = Draft & { open?: boolean }
export type Found = {
  list: Line[]
  /** What is about the whole day and not about one activity. */
  notes: string
  /** The day it names: a weekday (0 is Sunday), a date as 'MM-DD', or how many days ahead. */
  on: { weekday: number } | { date: string } | { ahead: number } | null
  /** The text went on to another day, which was left out. */
  more: boolean
}

const H = '(?:[01]?\\d|2[0-3])'
const COLON = `${H}:[0-5]\\d`
const HOUR = `(?:${H}[:.][0-5]\\d|(?:[01]\\d|2[0-3])[0-5]\\d)` // 5:30, 05.30, 0530
const WHOLE = `(?:${COLON}|${H}\\.(?:00|1[3-9]|[2-5]\\d)|${H})` // also a round hour, 11; never what may be a date, 21.12
const END = '(?![\\d/]|[.:]\\d)' // not the start of a longer number or of a date
const TO = '\\s*(?:-|עד\\s*-?)\\s*'
const PAIR = new RegExp(`^(${WHOLE})${END}${TO}(${WHOLE})${END}`)
const FIRST = new RegExp(`^(${HOUR})${END}(?:(?:${TO}|\\s+)(${HOUR})${END})?`)
const INSIDE = new RegExp(`(^|[^\\d:./])(${COLON})${END}(?:${TO}(${COLON})${END}|-(${H})${END})?`)
/** Two round numbers may be hours, and may be how many. */
const COUNTED = /^\s*(?:דק|שנ|שע|ימים|ק["״'׳]?מ(?![א-ת])|קילו|מטר|ליטר|אנשים|איש|חיילים|חניכים|צוערים|כיתות|קבוצות|צוותים|זוגות|סטים|חזרות|פעמים|נגלות|%)/
/** An hour that comes after these is not when the line's activity begins. */
const UNTIL = /(?:^|\s)(?:עד|לפני|אחרי|החל)\s*(?:ה|ל|מ|ב)?-?\s*(?:שעה\s*)?$/

const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר']
const LOOZ = /ל["״'׳]?ו["״'׳]?ז(?![א-ת])/ // לוז, לו״ז, and the common slip ל״וז
const DATE = /^\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?(?=$|[\s:,-])/
const NAMED = new RegExp(`(?:^|[\\s(])[לב]?יום\\s+(?:(${WEEKDAYS.join('|')})|([א-ו])['׳]?)(?![א-ת])`)
const IN_HEADING = new RegExp(`(?:^|\\s)[לבהו]?(?:עדכוני?|המשך|סדר|יום|${WEEKDAYS.join('|')}|${MONTHS.join('|')}|[א-ו]['׳]?|מחר|היום|צוות|שבוע|של|מעודכן|סופי|חדש)(?![א-ת])`, 'g')
const NOTES = /^(?:דגשים|הערות|תזכורות)(?:\s+(?:ל?מחר|ל?היום|ל?יום\s+[א-ת'׳]+|לצוות(?:\s+\d+)?|נוספים|נוספות|כלליים|כלליות|חשובים|חשובות))*\s*(?:[:-]\s*(.*))?$/
/** How a message opens before its first hour, when it says nothing for the day. */
const OPENING = new RegExp(`^(?:עדכון|חבר['׳]?ה|היי|הי|שלום|(?:בוקר|ערב|שבוע) טוב)(?![א-ת])|(?:^|\\s)${LOOZ.source}`)
/** In brackets there may be a place, and what to bring or who it is for. */
const NEED = /(?:^|[\s,])(?:להביא|לבוא|להגיע|במידה|למי|מי|כולל|חובה|עם|בלי|צוותים|צוות|לא|רק)(?![א-ת])/

const clock = (s: string) => { const [h, m] = /[:.]/.test(s) ? s.split(/[:.]/) : s.length > 2 ? [s.slice(0, -2), s.slice(-2)] : [s, '00']; return `${h!.padStart(2, '0')}:${m}` }
const tidy = (s: string) => s.replace(/^[\s\-:,.|]+|[\s\-:,|]+$/g, '').replace(/ {2,}/g, ' ')
/** A line as it was written, without what only the chat put there. */
export const plain = (s: string) => s.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\u00a0/g, ' ')
  .replace(/^\[[\d./]+,? \d{1,2}:\d{2}(?::\d{2})?\] ?[^:]{1,60}: ?/, '').replace(/\s*<(?:ההודעה נערכה|This message was edited)>\s*$/, '')
  .replace(/(^|[\s(])([*_~]{1,2})(\S|\S.*?\S)\2(?=$|[\s).,:;!?-])/g, '$1$3').trim()

/** The heading of a day, or of its schedule: nearly nothing is left of the line without the words for one. */
function heading(line: string, most: number) {
  if (INSIDE.test(line)) return null
  const named = line.match(NAMED), date = line.match(/(?:^|\D)(\d{1,2})[./](\d{1,2})(?!\d)/), month = line.match(new RegExp(`(\\d{1,2})\\s+ב(${MONTHS.join('|')})`))
  const day = DATE.test(line) && (!FIRST.test(line) || !!named || LOOZ.test(line))
  if (!LOOZ.test(line) && !/^סדר יום/.test(line) && !day && !/^[לב]?יום\s/.test(line)) return null
  if (line.replace(LOOZ, ' ').replace(IN_HEADING, ' ').replace(IN_HEADING, ' ').replace(/[^א-תA-Za-z]/g, '').length > most) return null
  const at = month ? [month[1], String(MONTHS.indexOf(month[2]!) + 1)] : date && Number(date[2]) <= 12 && (day || !FIRST.test(line)) ? [date[1], date[2]] : null
  const on: Found['on'] = at ? { date: `${at[1]!.padStart(2, '0')}-${at[0]!.padStart(2, '0')}` }
    : named ? { weekday: named[1] ? WEEKDAYS.indexOf(named[1]) : 'אבגדהו'.indexOf(named[2]!) }
    : /(?:^|\s)ל?מחר(?![א-ת])/.test(line) ? { ahead: 1 } : /(?:^|\s)ל?היום(?![א-ת])/.test(line) ? { ahead: 0 } : null
  return { on }
}

export function readDay(text: string): Found {
  const list: Line[] = [], notes: string[] = []
  let hours: string[] = [] // hours that stood on a line of their own, waiting for their activity
  let after: string[] = [] // what was said since the last activity: about it, unless it turns out to be the end
  let on: Found['on'] = null, more = false, inNotes = false, told = false

  const add = (start: string, end: string | undefined, words: string) => {
    const [first = '', ...cells] = words.split(/\t|\s\|\s/).map(tidy).filter(Boolean)
    const inside = first.match(/^([^()]+?)\s*\(([^()]+)\)$/), need = inside ? inside[2]!.search(NEED) : -1
    let title = inside ? inside[1]! : first
    let place = inside ? tidy(need < 0 ? inside[2]! : inside[2]!.slice(0, need)) : (cells.shift() ?? '')
    const said = [...(need < 0 ? [] : [tidy(inside![2]!.slice(need))]), ...cells]
    if (title.length > 80) { said.unshift(title); title = `${title.slice(0, 77)}...` }
    if (place.length > 60) { said.unshift(place); place = '' }
    // Text copied from right to left can turn a pair of hours around. Nothing lasts more than half a day.
    if (end) { const long = (minutesOf(end) - minutesOf(start) + 1440) % 1440; if (long > 720) [start, end] = [end, start] }
    about(after.filter(Boolean)); after = []
    list.push({ start, end: end ?? '', title, place, note: said.join('\n').slice(0, 500), ...(!end && { open: true }) })
  }
  const about = (said: string[]) => {
    const last = list[list.length - 1]
    if (last && said.length) last.note = [last.note, ...said.map(tidy)].filter(Boolean).join('\n').slice(0, 500)
  }
  /** After the last activity: up to an empty line it is still about that one, and from there on about the day. */
  const settled = () => {
    const gap = after.indexOf('')
    about(gap < 0 ? after : after.slice(0, gap))
    if (gap >= 0) notes.push(...after.slice(gap))
    after = []
  }

  for (const raw of text.split(/\r?\n/)) {
    const own = plain(raw)
    const line = own.replace(/[*_~]/g, '').replace(/[–—−־]/g, '-')
      .replace(/^[\s•·▪●◦>-]+/, '').replace(/^\d{1,2}[.)]\s+/, '').replace(/^(?:משעה|בשעה|מ|ב)[\s-]*(?=\d)/, '')
      .replace(/^לוז [^·]+ ·/, 'לוז').trim() // whose schedule it is, as the app itself writes it: any name at all
    if (!line) { (inNotes || !list.length ? notes : after).push(''); continue }

    const section = line.match(NOTES)
    if (section) { settled(); inNotes = true; told = list.length > 0; notes.push(''); if (section[1]) notes.push(section[1]); continue }
    const title = heading(line, list.length || inNotes ? 2 : 10)
    if (title) {
      if (title.on && list.length) { more = true; break }
      on ??= title.on
      continue
    }

    let start: string | undefined, end: string | undefined, words = ''
    const pair = line.match(PAIR), first = pair ?? line.match(FIRST)
    // Two round numbers are hours only where they fit: not before what is already there, and not a count of something.
    const round = !!pair && !/[:.]/.test(pair[1]! + pair[2]!)
    const fits = !round || (Number(pair![1]) < Number(pair![2]) && !COUNTED.test(line.slice(pair![0].length)) && (list.length ? Number(pair![1]) * 60 >= minutesOf(list[list.length - 1]!.start) : new RegExp(COLON).test(text)))
    if (first && fits) { start = first[1]; end = first[2]; words = line.slice(first[0].length) }
    else {
      const inside = line.match(INSIDE)
      if (inside) {
        const before = line.slice(0, inside.index! + inside[1]!.length), stop = inside[3] ?? inside[4]
        // Among the notes an hour inside a line is only spoken of, unless the notes are where the schedule itself is.
        if (stop ? !told : !inNotes && !UNTIL.test(before)) {
          start = inside[2]; end = stop
          words = `${before.replace(/(^|\s)(?:בשעה|משעה|ב|מ)-?\s*$/, '')}\t${line.slice(inside.index! + inside[0].length)}`
        }
      }
    }
    if (start) {
      const found = [start, end].filter(Boolean).map((s) => clock(s!))
      if (!tidy(words)) { hours = [...hours, ...found].slice(-2); continue }
      add(found[0]!, found[1], words); hours = []
    } else if (hours.length) { add(hours[0]!, hours[1], line); hours = [] }
    else if (inNotes || list.length || notes.some(Boolean) || own.length > 30 || !OPENING.test(line)) (inNotes || !list.length ? notes : after).push(own)
  }
  settled()

  return {
    on, more,
    notes: notes.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000),
    // Without an end, an activity lasts until the next one, and the last for an hour.
    list: list.slice(0, 60).map((e, i) => {
      if (!e.open) return e
      const next = list.slice(i + 1).find((x) => minutesOf(x.start) > minutesOf(e.start))
      const { open: _, ...rest } = e
      return next ? { ...rest, end: next.start } : { ...e, end: timeOf(minutesOf(e.start) + 60) }
    }),
  }
}

/** The day a text is for: the one it names. Without a name, what is read long after its first hour is for tomorrow. */
export function dayFor({ on, list }: Pick<Found, 'on' | 'list'>, shown: string, now: { date: string; minutes: number }): string {
  const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay()
  if (on && 'weekday' in on) return addDays(now.date, (on.weekday - weekday(now.date) + 7) % 7)
  if (on && 'ahead' in on) return addDays(now.date, on.ahead)
  if (on) {
    const year = Number(now.date.slice(0, 4))
    const near = [year - 1, year, year + 1].map((y) => `${y}-${on.date}`).filter((d) => !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && addDays(d, 0) === d)
    const away = (d: string) => Math.abs(Date.parse(`${d}T12:00:00Z`) - Date.parse(`${now.date}T12:00:00Z`))
    if (near.length) return near.sort((a, b) => away(a) - away(b))[0]!
  }
  return shown === now.date && list.length > 0 && minutesOf(list[0]!.start) < now.minutes - 300 ? addDays(now.date, 1) : shown
}

const same = (s: string) => s.replace(/[^א-תA-Za-z0-9]/g, '')
/** From the morning until the evening: the schedule of a day, and not of a part of it. */
const full = (list: Pick<Draft, 'start' | 'end'>[]) => { const from = Math.min(...list.map((e) => minutesOf(e.start))); return list.length > 4 && from <= 8 * 60 && Math.max(...list.map(endOf)) - from >= 10 * 60 }
/**
 * What the day already has in the hours of these lines, and whether it gives them its place: it does when they
 * cover half of it or more, and when it is the same activity at another hour. A whole day takes the place of a whole day.
 */
export function meets(lines: Draft[], there: Event[]): { event: Event; gone: boolean }[] {
  if (full(lines) && full(there)) return there.map((event) => ({ event, gone: true }))
  const spans = lines.map((l) => [minutesOf(l.start), endOf(l)] as const)
  return there.flatMap((event) => {
    const from = minutesOf(event.start), to = endOf(event)
    // The lines may stand beside each other, so what they cover is counted once.
    let covered = 0
    for (let m = from; m < to; m += 5) if (spans.some(([a, b]) => a < m + 5 && b > m && Math.min(b, m + 5) - Math.max(a, m) > 0)) covered += Math.min(5, to - m)
    const name = same(event.title)
    const moved = !!name && lines.filter((l) => same(l.title) === name).length === 1 && there.filter((e) => same(e.title) === name).length === 1
    return covered > 0 || moved ? [{ event, gone: moved || covered * 2 >= to - from }] : []
  })
}
/**
 * A last line without an end, on a day that has a schedule: the same activity keeps its length, another ends with the
 * one it takes the place of, or where the next begins.
 */
export function settle(list: Line[], there: Event[]): Draft[] {
  return list.map(({ open, ...l }) => {
    if (!open) return l
    const at = minutesOf(l.start)
    const known = there.filter((e) => same(e.title) === same(l.title))
    if (known.length === 1) return { ...l, end: timeOf(at + minutesOf(known[0]!.end) - minutesOf(known[0]!.start)) }
    const over = there.find((e) => !noEnd(e) && minutesOf(e.start) <= at && endOf(e) - at >= 15 && endOf(e) - at <= 240)
    const next = there.map((e) => minutesOf(e.start)).filter((m) => m > at && m < at + 60).sort((a, b) => a - b)[0]
    return { ...l, end: over ? over.end : next !== undefined ? timeOf(next) : l.end }
  })
}
