// The picture a team puts up as its emblem. It is made ready here, on the phone: a plain background around an emblem goes
// away, what is left is cut close, and it is made small enough to come up at once everywhere.
import { useId, useRef, useState } from 'react'
import { Swap } from './motion'
import { Orb } from './orbs'
import { Fold, Rows } from './settle'
import { messageOf } from './team'
import { Chip, Logo } from './ui'
import { NAME } from './which'

const WORK = 1024 // the side it is worked on at
const SIDE = 480 // and the longest one it is kept at
const HEAVY = 220_000 // letters, as it is sent

type Canvas = [HTMLCanvasElement, CanvasRenderingContext2D]
function canvas(width: number, height: number): Canvas {
  const el = document.createElement('canvas')
  el.width = Math.max(1, Math.round(width)); el.height = Math.max(1, Math.round(height))
  const ctx = el.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  return [el, ctx]
}
const open = (file: File) => new Promise<Canvas>((done, no) => {
  const url = URL.createObjectURL(file), image = new Image(), bad = () => { URL.revokeObjectURL(url); no(new Error('התמונה לא נפתחה. נסו תמונה אחרת')) }
  image.onerror = bad
  image.onload = () => {
    // (A drawing in lines may say no size, or a very small one, and is sharp at any.)
    const w = image.naturalWidth || SIDE, h = image.naturalHeight || SIDE, fit = WORK / Math.max(w, h), k = file.type === 'image/svg+xml' ? fit : Math.min(1, fit), [el, ctx] = canvas(w * k, h * k)
    try { ctx.drawImage(image, 0, 0, el.width, el.height); ctx.getImageData(0, 0, 1, 1); URL.revokeObjectURL(url); done([el, ctx]) } catch { bad() }
  }
  image.src = url
})

/** The part that shows, without the empty sides. */
function trimmed([el, ctx]: Canvas): HTMLCanvasElement {
  const { width: w, height: h } = el, { data } = ctx.getImageData(0, 0, w, h)
  let left = w, right = -1, top = h, bottom = -1
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]! > 12) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = y }
  if (right < 0) return el
  const [out, to] = canvas(right - left + 1, bottom - top + 1)
  to.drawImage(el, -left, -top)
  return out
}
/** A photograph keeps its corners, rounded as everything here is. */
function rounded(el: HTMLCanvasElement) {
  const [out, to] = canvas(el.width, el.height)
  to.beginPath()
  to.roundRect(0, 0, out.width, out.height, Math.min(out.width, out.height) * 0.2)
  to.clip()
  to.drawImage(el, 0, 0)
  return out
}
/** Small enough to send. (Safari writes only the heavier kind.) */
function written(el: HTMLCanvasElement) {
  for (let side = Math.min(SIDE, Math.max(el.width, el.height)); ; side *= 0.8) {
    const k = side / Math.max(el.width, el.height), [small, to] = canvas(el.width * k, el.height * k)
    to.drawImage(el, 0, 0, small.width, small.height)
    const url = small.toDataURL('image/webp', 0.9)
    if (url.length <= HEAVY || side < 80) return url
  }
}

/** Around a picture there is one plain colour: that colour, and whether it is light. Null when there is not, or when it is empty already. */
function around(data: Uint8ClampedArray, w: number, h: number) {
  const edge: number[] = []
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1)
  if (edge.filter((i) => data[i * 4 + 3]! < 200).length > edge.length * 0.1) return 'empty'
  const [r, g, b] = [0, 1, 2].map((c) => edge.map((i) => data[i * 4 + c]!).sort((a, z) => a - z)[edge.length >> 1]!) as [number, number, number]
  const far = (i: number) => Math.hypot(data[i * 4]! - r, data[i * 4 + 1]! - g, data[i * 4 + 2]! - b)
  return edge.filter((i) => far(i) <= PLAIN).length >= edge.length * 0.85 ? { rgb: [r, g, b] as const, far, edge, light: r + g + b > 600 } : null
}
const PLAIN = 34 // how far a colour may be from the background's and still be the background
/** Takes away that colour from the sides inwards. What it surrounds inside the picture stays: that is part of the emblem. */
function cut([el, ctx]: Canvas, { rgb, far, edge }: Exclude<ReturnType<typeof around>, 'empty' | null>): HTMLCanvasElement | null {
  const { width: w, height: h } = el, image = ctx.getImageData(0, 0, w, h), { data } = image
  const gone = new Uint8Array(w * h), next = (i: number, each: (j: number) => void) => { const x = i % w; if (x) each(i - 1); if (x < w - 1) each(i + 1); if (i >= w) each(i - w); if (i < w * (h - 1)) each(i + w) }
  const line: number[] = [], take = (i: number) => { if (!gone[i] && far(i) <= PLAIN) { gone[i] = 1; line.push(i) } }
  edge.forEach(take)
  for (let n = 0; n < line.length; n++) next(line[n]!, take)
  if (line.length < w * h * 0.02 || line.length > w * h * 0.97) return null
  // The line between them is a mixture of both. It lets through as much as it has of the background, which is taken out of it.
  let rim = line
  for (let step = Math.max(1, Math.round(Math.max(w, h) / 400)); step > 0; step--) {
    const inner: number[] = []
    for (const i of rim) next(i, (j) => { if (!gone[j]) { gone[j] = 2; inner.push(j) } })
    for (const i of inner) {
      const a = Math.min(1, Math.max(0, (far(i) - 16) / 110))
      if (a >= 1) continue
      for (let c = 0; c < 3; c++) data[i * 4 + c] = a ? (data[i * 4 + c]! - (1 - a) * rgb[c]!) / a : 0
      data[i * 4 + 3] = data[i * 4 + 3]! * a
    }
    rim = inner
  }
  for (const i of line) data[i * 4 + 3] = 0
  const [out, to] = canvas(w, h)
  to.putImageData(image, 0, 0)
  return trimmed([out, to])
}

/** What was chosen: as it is, and when it has a plain background also without it. */
type Ways = { whole: string; bare?: string }
async function ready(file: File): Promise<Ways & { first: string }> {
  const picture = await open(file), [el, ctx] = picture
  const { data } = ctx.getImageData(0, 0, el.width, el.height), plain = around(data, el.width, el.height)
  if (plain === 'empty') { const whole = written(trimmed(picture)); return { whole, first: whole } }
  const whole = written(rounded(el)), out = plain && cut(picture, plain), bare = out ? written(out) : undefined
  // On white it was only drawn that way. A dark or a coloured one may be the emblem's own.
  return { whole, bare, first: bare && plain!.light ? bare : whole }
}

/** `value`: the picture as it will be, or null for the shield with the team's number. */
export function EmblemPicker({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
  const id = useId(), file = useRef<HTMLInputElement>(null)
  const [ways, setWays] = useState<Ways | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const choose = async (chosen: File | undefined) => {
    if (!chosen) return
    setBusy(true)
    try { const { first, ...next } = await ready(chosen); setWays(next); onChange(first); setError('') } catch (e) { setError(messageOf(e)) } finally { setBusy(false); file.current!.value = '' }
  }
  const both = !!ways?.bare && (value === ways.bare || value === ways.whole)
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="mb-1.5 px-1 text-[14px] font-medium">סמל הצוות</p>
      <div className="flex items-center gap-3 rounded-2xl bg-current/8 p-2.5">
        <Swap id={value ?? ''}><Logo className="h-13 w-16" badge={{ name: NAME, emblem: value }} /></Swap>
        <button type="button" onClick={() => file.current!.click()} className="press min-h-11 flex-1 rounded-full bg-current/8 px-3 text-[15px] font-semibold"><Swap id={busy ? 'busy' : value ? 'other' : 'first'}>{busy ? <span className="flex items-center gap-1.5"><Orb kind="look" />רגע…</span> : value ? 'החלפת תמונה' : 'בחירת תמונה'}</Swap></button>
        <input ref={file} type="file" accept="image/*" hidden aria-labelledby={id} onChange={(e) => void choose(e.target.files?.[0])} />
      </div>
      <Fold open={!!value}>
        <Rows as="div" className="flex items-center gap-2 px-0.5 pt-3 pb-0.5">
          {both && (
            <div data-row="ways" role="group" aria-label="הרקע של התמונה" className="flex flex-wrap gap-2">
              <Chip on={value === ways?.bare} onClick={() => onChange(ways!.bare!)}>בלי הרקע</Chip>
              <Chip on={value === ways?.whole} onClick={() => onChange(ways!.whole)}>עם הרקע</Chip>
            </div>
          )}
          <button type="button" onClick={() => { setWays(null); setError(''); onChange(null) }} className="press ms-auto min-h-11 rounded-full px-3 text-[15px] font-medium text-alarm">הסרה</button>
        </Rows>
      </Fold>
      <div role="alert"><Fold open={!!error}><p className="px-1 pt-2 text-[14px] font-medium text-alarm">{error}</p></Fold></div>
      <p className="mt-1.5 px-1 text-[13px] opacity-70">לא חובה. בלי תמונה מופיע מגן עם המספר של הצוות.</p>
    </div>
  )
}
