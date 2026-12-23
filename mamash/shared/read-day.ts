// Reads a day's schedule out of text people already have: a WhatsApp message, a table's cells, a scanned page.
// One activity on a line, its hours before or after its name. Whoever pastes it checks the result before it is saved.
import { minutesOf, timeOf } from './core.ts'

export type Draft = { start: string; end: string; title: string; place: string; note: string }

const HOUR = '(?:(?:[01]?\\d|2[0-3])[:.][0-5]\\d|(?:[01]\\d|2[0-3])[0-5]\\d)' // 5:30, 05.30, 0530
const COLON = '(?:[01]?\\d|2[0-3]):[0-5]\\d'
const END = '(?![\\d/]|[.:]\\d)' // not the start of a longer number or of a date
const FIRST = new RegExp(`^(${HOUR})${END}(?:\\s*(?:-|עד\\s*-?|\\s)\\s*(${HOUR})${END})?`)
const INSIDE = new RegExp(`(^|[^\\d:./])(${COLON})${END}(?:\\s*(?:-|עד\\s*-?)\\s*(${COLON})${END})?`)
const HEADING = /^(?:לוז|לו["״]ז|סדר יום)(?=$|[\s:,-])|^יום\s+(?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת|[א-ו]['׳]?)(?=$|[\s:,.-])/
const DATE = /^\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?(?=$|[\s:,-])/

const clock = (s: string) => { const d = s.replace(/\D/g, '').padStart(4, '0'); return `${d.slice(0, 2)}:${d.slice(2)}` }
const tidy = (s: string) => s.replace(/^[\s\-:,.|]+|[\s\-:,|]+$/g, '').replace(/ {2,}/g, ' ')

/** `more`: the text went on to another day, which was left out. */
export function readDay(text: string): { list: Draft[]; more: boolean } {
  const list: (Draft & { open: boolean })[] = []
  let hours: string[] = [] // hours that stood on a line of their own, waiting for their activity
  let more = false
  const add = (start: string, end: string | undefined, words: string) => {
    const [first = '', ...cells] = words.split(/\t|\s\|\s/).map(tidy).filter(Boolean)
    const inside = first.match(/^(.+?)\s*\(([^()]+)\)$/)
    let title = inside ? inside[1] : first, place = inside ? inside[2].trim() : (cells.shift() ?? '')
    const notes = [...cells]
    if (title.length > 80) { notes.unshift(title); title = `${title.slice(0, 77)}...` }
    if (place.length > 60) { notes.unshift(place); place = '' }
    // Text copied from right to left can turn a pair of hours around. Nothing lasts more than half a day.
    if (end) { const long = (minutesOf(end) - minutesOf(start) + 1440) % 1440; if (long > 720) [start, end] = [end, start] }
    list.push({ start, end: end ?? '', title, place, note: notes.join('\n').slice(0, 500), open: !end })
  }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff*_~]/g, '').replace(/[–—−־]/g, '-').replace(/\u00a0/g, ' ')
      .replace(/^[\s•·▪●◦>-]+/, '').replace(/^\d{1,2}[.)]\s+/, '').replace(/^(?:משעה|בשעה|מ|ב)[\s-]*(?=\d)/, '').trim()
    if (!line) continue
    const isDate = DATE.test(line) && (!FIRST.test(line) || HEADING.test(tidy(line.replace(DATE, ''))))
    if (HEADING.test(line) && !INSIDE.test(line) || isDate) {
      if (list.length) { more = true; break }
      continue
    }
    const first = line.match(FIRST), inside = first ? null : line.match(INSIDE)
    const start = first?.[1] ?? inside?.[2], end = first?.[2] ?? inside?.[3]
    if (start) {
      const words = first ? line.slice(first[0].length) : `${line.slice(0, inside!.index! + inside![1].length)}\t${line.slice(inside!.index! + inside![0].length)}`
      const found = [start, end].filter(Boolean).map((s) => clock(s!))
      if (!tidy(words)) { hours = [...hours, ...found].slice(-2); continue }
      add(found[0], found[1], words); hours = []
    } else if (hours.length) { add(hours[0], hours[1], line); hours = [] }
    else if (list.length) { const last = list[list.length - 1]; last.note = [last.note, tidy(line)].filter(Boolean).join('\n').slice(0, 500) }
  }
  // Without an end, an activity lasts until the next one, and the last for an hour.
  return {
    more,
    list: list.slice(0, 60).map(({ open, ...e }, i) => {
      if (!open) return e
      const next = list[i + 1]
      return { ...e, end: next && minutesOf(next.start) > minutesOf(e.start) ? next.start : timeOf(minutesOf(e.start) + 60) }
    }),
  }
}
