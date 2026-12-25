// A tracking table as a real Excel file: a sheet for every measure, right to left, with the team's colour on top. It is
// written here by hand: such a file is a few short texts in a zip, and a library for it would weigh more than the whole app.
// What can be worked out is a formula, with its result beside it for whatever shows the file without counting (a phone does).

import { isTime, naatName, showSeconds, toSeconds, weekOf, type Metric, type NaatKey, type Tracker, type View } from '../../shared/core.ts'
import { NUMBER } from './which'

/**
 * Every team's colour to fill with, and a deeper one to write in: those of its light page. The page's own change with the
 * phone's theme, and the file has to come out the same from every phone.
 */
const PAPER = [['2b2e2b', '2b2e2b'], ['8244bb', '7035a3'], ['2265c4', '1455ac'], ['bb292d', 'a31921'], ['1f7f38', '1a6e30'], ['f5c400', '735300'], ['4f5d69', '3d4c5a']] as const
const INK = '1b1e1a', SOFT = '666b62', LINE = 'dfe2dc'
/** The first row of people. Above it: the title, what the table is, and the names of the columns. */
const TOP = 4
const DAY = 86_400

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', LINKS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PACK = 'http://schemas.openxmlformats.org/package/2006'
const xml = (s: string) => s.replace(/[\0-\x08\v\f\x0e-\x1f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
/** The place of something in a list where it is once, and is added when it is not. */
const placeOf = (list: string[], x: string) => { const i = list.indexOf(x); return i < 0 ? list.push(x) - 1 : i }
/** 0 is A, 26 is AA. */
const letter = (n: number): string => (n < 26 ? '' : letter(Math.floor(n / 26) - 1)) + String.fromCharCode(65 + (n % 26))
/** A colour thinned with white. */
const pale = (colour: string, part: number) => (colour.match(/../g) ?? []).map((c) => Math.round(255 - (255 - parseInt(c, 16)) * part).toString(16).padStart(2, '0')).join('')
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length

/** `open`: the measure on the screen, whose sheet the file opens at. */
export function tableFile(t: Tracker, naat: NaatKey, v: View, today: string, open: string) {
  const [colour, deep] = PAPER[NUMBER - 1]!, written = NUMBER === 6 ? '1c1600' : 'ffffff'
  const date = today.split('-').reverse().join('.'), check = t.kind === 'check'
  const people = [...v.members].sort((a, b) => a.name.localeCompare(b.name, 'he'))

  const words: string[] = [], formats: string[] = [], fonts: string[] = [], fills: string[] = [], borders: string[] = [], looks: string[] = []
  type Look = { size?: number; bold?: boolean; ink?: string; fill?: string; under?: string; over?: string; format?: string; side?: 'right' | 'center'; wrap?: boolean }
  const look = ({ size = 11, bold, ink = INK, fill, under, over, format, side = 'center', wrap }: Look) => {
    const font = placeOf(fonts, `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF${ink}"/><name val="Arial"/><family val="2"/></font>`)
    // (The first two fills are Excel's own.)
    const filled = placeOf(fills, fill ? `<fill><patternFill patternType="solid"><fgColor rgb="FF${fill}"/><bgColor indexed="64"/></patternFill></fill>` : '<fill><patternFill patternType="none"/></fill>')
    if (fills.length === 1) fills.push('<fill><patternFill patternType="gray125"/></fill>')
    const edge = (name: string, line?: string) => (line ? `<${name} style="${line === LINE ? 'thin' : 'medium'}"><color rgb="FF${line}"/></${name}>` : `<${name}/>`)
    const border = placeOf(borders, `<border><left/><right/>${edge('top', over)}${edge('bottom', under)}<diagonal/></border>`)
    // A number reads from its left on a page that goes from the right as well: or its minus would come after it.
    const order = side === 'right' ? 2 : 1
    return placeOf(looks, `<xf numFmtId="${format ? 164 + placeOf(formats, format) : 0}" fontId="${font}" fillId="${filled}" borderId="${border}" xfId="0"${format ? ' applyNumberFormat="1"' : ''} applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${side}" vertical="center"${wrap ? ' wrapText="1"' : ''}${side === 'right' ? ' indent="1"' : ''} readingOrder="${order}"/></xf>`)
  }
  look({}) // what a cell nobody touched looks like comes first

  const cell = (c: number, r: number, style: number, value?: string | number, formula?: string) => {
    const at = `<c r="${letter(c)}${r}" s="${style}"`
    if (value === undefined) return `${at}/>`
    if (typeof value === 'number') return `${at}>${formula ? `<f>${xml(formula)}</f>` : ''}<v>${value}</v></c>`
    return formula ? `${at} t="str"><f>${xml(formula)}</f><v>${xml(value)}</v></c>` : `${at} t="s"><v>${placeOf(words, value)}</v></c>`
  }

  const sheet = (m: Metric) => {
    const values = t.values[m.id] ?? {}, timed = isTime(t, m)
    const all = people.map((p) => Object.entries(values[p.id] ?? {}).map(([w, x]) => [Number(w), timed ? toSeconds(x) : x] as const).sort((a, b) => a[0] - b[0]))
    // No columns for the weeks that have not come yet.
    const weeks = Math.max(weekOf(v.team, today), ...all.flatMap((row) => row.map(([w]) => w)))
    const extra = check ? ['סה״כ'] : ['ממוצע', 'שיפור'], width = weeks + 1 + extra.length, last = TOP + people.length - 1
    const line = (r: number, height: number, cells: string[]) => `<row r="${r}" ht="${height}" customHeight="1">${cells.join('')}</row>`
    /** One text over the whole width. */
    const across = (r: number, style: number, text: string) => Array.from({ length: width }, (_, c) => cell(c, r, style, c ? undefined : text))
    const inWeek = (w: number) => all.flatMap((row) => row.filter(([k]) => k === w).map(([, x]) => x))

    // As many digits after the point as were written, the same down the whole sheet.
    const digits = timed || check ? 0 : Math.max(...all.flat().map(([, x]) => (String(x).split('.')[1] ?? '').length), 0), zeros = (n: number) => (n ? `0.${'0'.repeat(n)}` : '0')
    const plain = timed ? '[m]:ss' : zeros(digits), average = timed ? '[m]:ss' : zeros(Math.max(1, digits)), change = `+${zeros(digits)};-${zeros(digits)};${zeros(digits)}`
    const shown = (x: number) => (timed ? x / DAY : x)
    /** The average of some cells, or nothing. A time goes by whole seconds, as in the app. (Parts of a day are never exact: half a second is made half again first.) */
    const averageOf = (list: number[], cells: string) => [list.length ? (timed ? Math.round(mean(list)) / DAY : mean(list)) : '', `IF(COUNT(${cells})=0,"",${timed ? `ROUND(ROUND(AVERAGE(${cells})*${DAY},3),0)/${DAY}` : `AVERAGE(${cells})`})`] as const

    const title = m.name === t.title ? t.title : `${t.title} · ${m.name}`, about = `${naatName(v, naat)} · ${v.team.name} · שבוע ${weekOf(v.team, today)} מתוך ${v.team.weeks} · ${date}`
    const note = check ? '' : `שיפור: ההפרש בין התוצאה הראשונה לאחרונה.${timed ? ' מינוס אומר שהזמן התקצר.' : ''}`
    const first = Math.min(32, Math.max(16, ...people.map((p) => p.name.length + 4))), room = first + weeks * 9 + extra.length * 10
    const lines = (text: string, size: number) => Math.max(1, Math.ceil((text.length * size) / 10 / room))

    const heading = { bold: true, ink: deep, fill: pale(colour, 0.14), size: 10, under: colour }, sum = { bold: true, ink: deep, fill: pale(colour, 0.14), over: colour }
    const rows = [
      line(1, 16 + 24 * lines(title, 18), across(1, look({ size: 18, bold: true, ink: written, fill: colour, side: 'right', wrap: true }), title)),
      line(2, 10 + 15 * lines(about, 11), across(2, look({ ink: written, fill: colour, side: 'right', wrap: true }), about)),
      line(3, 26, ['שם', ...Array.from({ length: weeks }, (_, i) => `שבוע ${i + 1}`), ...extra].map((text, c) => cell(c, 3, look({ ...heading, side: c ? 'center' : 'right' }), text))),
      ...people.map((p, i) => {
        const r = TOP + i, row = all[i]!, fill = i % 2 ? pale(colour, 0.045) : undefined, base = { fill, under: LINE }, mine = `B${r}:${letter(weeks)}${r}`
        const [a, b] = [row[0], row.at(-1)], diff = a && b && row.length > 1 ? Math.round((b[1] - a[1]) * 100) / 100 : null
        const cells = [cell(0, r, look({ ...base, side: 'right' }), p.name)]
        for (let w = 1; w <= weeks; w++) { const x = row.find(([k]) => k === w)?.[1]; cells.push(cell(w, r, look(check ? { ...base, ink: deep, bold: true } : { ...base, format: plain }), x === undefined ? undefined : check ? '✓' : shown(x))) }
        if (check) return line(r, 22, [...cells, cell(weeks + 1, r, look({ ...base, bold: true, format: '0' }), row.length, `COUNTIF(${mine},"✓")`)])
        cells.push(cell(weeks + 1, r, look({ ...base, bold: true, format: average }), ...averageOf(row.map(([, x]) => x), mine)))
        // Less time is better, more of anything else is.
        const style = { ...base, ...(diff && (timed ? diff < 0 : diff > 0) ? { bold: true, ink: deep } : { ink: SOFT }) }
        if (diff === null) return line(r, 22, [...cells, cell(weeks + 2, r, look(style))])
        const from = `${letter(a![0])}${r}`, to = `${letter(b![0])}${r}`
        // Excel cannot show a time below zero, so the improvement of a time is written out.
        cells.push(timed
          ? cell(weeks + 2, r, look(style), `${diff < 0 ? '-' : diff > 0 ? '+' : ''}${showSeconds(Math.abs(diff))}`, `IF(${to}<${from},"-",IF(${to}>${from},"+",""))&TEXT(ROUND(ABS(${to}-${from})*${DAY},0)/${DAY},"[m]:ss")`)
          : cell(weeks + 2, r, look({ ...style, format: change }), diff, `ROUND(${to}-${from},2)`))
        return line(r, 22, cells)
      }),
      line(last + 1, 26, Array.from({ length: width }, (_, c) => {
        const cells = `${letter(c)}${TOP}:${letter(c)}${last}`
        if (!c) return cell(c, last + 1, look({ ...sum, side: 'right' }), check ? 'ביצעו' : 'ממוצע')
        if (c <= weeks) return check ? cell(c, last + 1, look({ ...sum, format: `0"/${people.length}"` }), inWeek(c).length, `COUNTIF(${cells},"✓")`) : cell(c, last + 1, look({ ...sum, format: average }), ...averageOf(inWeek(c), cells))
        return c === weeks + 1 && !check ? cell(c, last + 1, look({ ...sum, format: average }), ...averageOf(all.filter((row) => row.length).map((row) => { const x = mean(row.map(([, n]) => n)); return timed ? Math.round(x) : x }), cells)) : cell(c, last + 1, look(sum))
      })),
      ...(note ? [line(last + 3, 6 + 14 * lines(note, 9), across(last + 3, look({ size: 9, ink: SOFT, side: 'right', wrap: true }), note))] : []),
    ]
    const end = letter(width - 1), column = (from: number, to: number, size: number) => `<col min="${from}" max="${to}" width="${size}" customWidth="1"/>`
    const merged = [1, 2, ...(note ? [last + 3] : [])].map((r) => `<mergeCell ref="A${r}:${end}${r}"/>`)
    const now = m.id === open
    return `${HEAD}<worksheet xmlns="${MAIN}"><sheetPr><tabColor rgb="FF${colour}"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${end}${note ? last + 3 : last + 1}"/>`
      + `<sheetViews><sheetView showGridLines="0" rightToLeft="1"${now ? ' tabSelected="1"' : ''} workbookViewId="0"><pane xSplit="1" ySplit="${TOP - 1}" topLeftCell="B${TOP}" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="B${TOP}" sqref="B${TOP}"/></sheetView></sheetViews>`
      + `<sheetFormatPr defaultRowHeight="15"/><cols>${column(1, 1, first)}${column(2, weeks + 1, 9)}${column(weeks + 2, width, 10)}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merged.length}">${merged.join('')}</mergeCells>`
      + `<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${weeks > 6 ? 'landscape' : 'portrait'}" fitToHeight="0"/>`
      // (Every improvement is between other weeks, and Excel would mark that as a mistake.)
      + `<ignoredErrors><ignoredError sqref="A1:${end}${last + 1}" formula="1" formulaRange="1"/></ignoredErrors></worksheet>`
  }

  const sheets = t.metrics.map(sheet), names: string[] = []
  // What Excel does not take in the name of a sheet is left out, and no two are the same.
  for (const m of t.metrics) {
    const name = m.name.replace(/[:\\/?*[\]\0-\x1f]/g, ' ').replace(/\s+/g, ' ').replace(/^[' ]+|[' ]+$/g, '').slice(0, 28) || 'טבלה'
    let one = name
    for (let n = 2; names.some((x) => x.toLowerCase() === one.toLowerCase()); n++) one = `${name} ${n}`
    names.push(one)
  }
  const list = (tag: string, items: string[]) => `<${tag} count="${items.length}">${items.join('')}</${tag}>`
  const link = (n: number, type: string, target: string) => `<Relationship Id="rId${n}" Type="${type}" Target="${target}"/>`
  const kind = (part: string, type: string) => `<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-${type}+xml"/>`
  const bytes = zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="${PACK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${kind('xl/workbook.xml', 'officedocument.spreadsheetml.sheet.main')}${names.map((_, i) => kind(`xl/worksheets/sheet${i + 1}.xml`, 'officedocument.spreadsheetml.worksheet')).join('')}${kind('xl/styles.xml', 'officedocument.spreadsheetml.styles')}${kind('xl/sharedStrings.xml', 'officedocument.spreadsheetml.sharedStrings')}${kind('docProps/core.xml', 'package.core-properties')}</Types>`],
    ['_rels/.rels', `${HEAD}<Relationships xmlns="${PACK}/relationships">${link(1, `${LINKS}/officeDocument`, 'xl/workbook.xml')}${link(2, `${PACK}/relationships/metadata/core-properties`, 'docProps/core.xml')}</Relationships>`],
    ['docProps/core.xml', `${HEAD}<cp:coreProperties xmlns:cp="${PACK}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml(`${t.title} · ${v.team.name}`)}</dc:title><dc:creator>ממ״ש קל</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`],
    ['xl/workbook.xml', `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${LINKS}"><bookViews><workbookView activeTab="${Math.max(0, t.metrics.findIndex((m) => m.id === open))}"/></bookViews><sheets>${names.map((name, i) => `<sheet name="${xml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${names.map((name, i) => `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${xml(`'${name.replaceAll("'", "''")}'!$1:$${TOP - 1}`)}</definedName>`).join('')}</definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="${PACK}/relationships">${names.map((_, i) => link(i + 1, `${LINKS}/worksheet`, `worksheets/sheet${i + 1}.xml`)).join('')}${link(names.length + 1, `${LINKS}/styles`, 'styles.xml')}${link(names.length + 2, `${LINKS}/sharedStrings`, 'sharedStrings.xml')}</Relationships>`],
    ['xl/styles.xml', `${HEAD}<styleSheet xmlns="${MAIN}">${formats.length ? list('numFmts', formats.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${xml(f)}"/>`)) : ''}${list('fonts', fonts)}${list('fills', fills)}${list('borders', borders)}<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>${list('cellXfs', looks)}<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ['xl/sharedStrings.xml', `${HEAD}<sst xmlns="${MAIN}" uniqueCount="${words.length}">${words.map((w) => `<si><t>${xml(w)}</t></si>`).join('')}</sst>`],
    ...sheets.map((text, i) => [`xl/worksheets/sheet${i + 1}.xml`, text] as [string, string]),
  ])
  const name = `${t.title} - ${v.team.name} - ${date}`.replace(/[\\/:*?"<>|\0-\x1f]/g, ' ').replace(/\s+/g, ' ').trim()
  return new File([bytes], `${name}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/** On a phone the file goes to its own sharing pane (WhatsApp, Excel, Files). Elsewhere it is downloaded, and that is what it says: true. */
export async function handOver(file: File) {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return false } catch (e) { if (/Abort|InvalidState/.test((e as Error).name)) return false } // closed without choosing, or already open
  }
  const a = document.createElement('a'), url = URL.createObjectURL(file)
  a.href = url; a.download = file.name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}

const SUMS = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n })
const sumOf = (data: Uint8Array) => { let c = -1; for (const b of data) c = SUMS[(c ^ b) & 255]! ^ (c >>> 8); return ~c >>> 0 }
/** A zip whose files are in it as they are. */
function zip(files: [name: string, text: string][]) {
  const now = new Date(), clock = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), day = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  const utf8 = new TextEncoder(), body: Uint8Array<ArrayBuffer>[] = [], index: Uint8Array<ArrayBuffer>[] = []
  /** Numbers one after the other, each in two bytes or in four. */
  const record = (...fields: [number, 2 | 4][]) => {
    const out = new DataView(new ArrayBuffer(fields.reduce((n, [, size]) => n + size, 0)))
    let at = 0
    for (const [n, size] of fields) { if (size === 2) out.setUint16(at, n, true); else out.setUint32(at, n, true); at += size }
    return new Uint8Array(out.buffer)
  }
  let at = 0
  for (const [name, text] of files) {
    const called = utf8.encode(name), data = utf8.encode(text)
    const same: [number, 2 | 4][] = [[20, 2], [0, 2], [0, 2], [clock, 2], [day, 2], [sumOf(data), 4], [data.length, 4], [data.length, 4], [called.length, 2], [0, 2]]
    const head = record([0x04034b50, 4], ...same)
    index.push(record([0x02014b50, 4], [20, 2], ...same, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), called)
    body.push(head, called, data)
    at += head.length + called.length + data.length
  }
  const size = index.reduce((n, x) => n + x.length, 0)
  return new Blob([...body, ...index, record([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2])])
}
