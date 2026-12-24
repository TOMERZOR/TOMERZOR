import { BookOpen01Icon, Compass01Icon, Dumbbell01Icon, LockIcon, PackageOpenIcon, Shield01Icon, Target02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type RefObject, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { addDays, naatName, type Id, type NaatKey } from '../../shared/core.ts'
import { messageOf, useTeam } from './team'
import logo from '../public/logo.svg?raw'

export const GREEN = '#23843c'
export const Icon = ({ icon, size = 20, className }: { icon: IconSvgElement; size?: number; className?: string }) => <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} className={`shrink-0 ${className ?? ''}`} aria-hidden />
export const NAAT_ICONS: Record<NaatKey, IconSvgElement> = { pt: Dumbbell01Icon, nav: Compass01Icon, range: Target02Icon, infosec: LockIcon, education: BookOpen01Icon, safety: Shield01Icon, logistics: PackageOpenIcon }

/** The team's emblem in full, as it is on the door. */
export const Logo = ({ className }: { className: string }) => <span role="img" aria-label="הסמל של צוות 5" className={`emblem block [&>svg]:size-full ${className}`} dangerouslySetInnerHTML={{ __html: logo }} />
/** The same emblem as white lines, for the brand surface. */
export const Mark = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="104 50 1013 275" className={className} fill="none" stroke="currentColor" strokeWidth="9" strokeLinejoin="round">
    {['', 'matrix(-1 0 0 1 1221 0)'].map((t) => <path key={t} transform={t || undefined} d="M116 191C160 146 220 112 290 95C335 85 385 83 424 95C430 128 456 160 487 180C482 212 492 236 504 259C490 278 480 298 472 317C446 297 402 296 374 317C356 286 330 268 288 267C262 265 240 272 221 281C213 236 178 198 116 191Z" />)}
    <path d="M610.5 63L729 134C716 208 676 262 610.5 303C545 262 505 208 492 134ZM523 160C556 110 665 110 698 160C665 210 556 210 523 160Z" />
    <ellipse cx="610.5" cy="160" rx="25" ry="37" />
  </svg>
)

// ---------- Words for dates ----------

const at = (date: string) => new Date(`${date}T12:00:00Z`)
const format = (options: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('he-IL', { timeZone: 'UTC', ...options }); return (date: string) => f.format(at(date)) }
export const longDay = format({ weekday: 'long', day: 'numeric', month: 'long' })
export const dayMonth = format({ day: 'numeric', month: 'long' })
export const dayLetter = (date: string) => 'אבגדהוש'[at(date).getUTCDay()]!
export const dayName = (date: string, today: string) =>
  date === today ? 'היום' : date === addDays(today, 1) ? 'מחר' : date === addDays(today, -1) ? 'אתמול' : date > today && date < addDays(today, 7) ? `יום ${dayLetter(date)}׳` : dayMonth(date)
export const span = (minutes: number) => {
  if (minutes < 60) return minutes === 1 ? 'דקה' : `${minutes} דק׳`
  const h = Math.floor(minutes / 60), m = minutes % 60
  const hours = h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`
  return m ? `${hours} ו־${m} דק׳` : hours
}
export function ago(ms: number) {
  const m = Math.floor((Date.now() - ms) / 60000)
  if (m < 1) return 'עכשיו'
  if (m < 60) return `לפני ${span(m)}`
  if (m < 1440) return `לפני ${span(m - (m % 60))}`
  return new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(ms)
}

// ---------- People ----------

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('')
export function Avatar({ name, size = 44, strong }: { name: string; size?: number; strong?: boolean }) {
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-semibold ${strong ? 'brand' : 'bg-tint text-leaf'}`} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(name)}
    </span>
  )
}
export function Titles({ id }: { id: Id }) {
  const { v, naatsOf } = useTeam()
  const naats = naatsOf(id)
  if (v.mamash.id !== id && !naats.length) return null
  return (
    <span className="flex flex-wrap gap-1.5">
      {v.mamash.id === id && <span className="swap rounded-full bg-green px-2.5 py-0.5 text-[13px] font-semibold text-white">ממ״ש</span>}
      {naats.map((key) => <span key={key} className="swap rounded-full bg-tint px-2.5 py-0.5 text-[13px] font-medium text-leaf">{naatName(key)}</span>)}
    </span>
  )
}

// ---------- Forms ----------

/** A form needs calmer glass than a picture does: more tint, and no sharp page showing through. */
const PANE = { tint: 0.86, blur: 18, optics: { frostMix: 1 } } as const
/**
 * The way out of a dialog. Live glass is drawn again on every step of its own motion, and a phone that is
 * busy drawing drops the few frames a closing has. So the dialog itself goes at once (`.sheet` in styles.css)
 * and a still of it, which costs nothing to move, sinks back and fades in its place with the dim behind it.
 */
function useLeave(open: boolean, inside: RefObject<HTMLElement | null>) {
  const was = useRef(open)
  useLayoutEffect(() => {
    const closing = was.current && !open
    was.current = open
    const pane = inside.current?.closest<HTMLElement>('.sheet')
    if (!closing || !pane) return
    const still = pane.cloneNode(true) as HTMLElement
    const pairs = <T extends Element>(what: string) => { const copies = still.querySelectorAll<T>(what); return [...pane.querySelectorAll<T>(what)].map((from, i) => [from, copies[i]] as const) }
    for (const [from, to] of pairs<HTMLCanvasElement>('canvas')) if (from.width && from.height) to.getContext('2d')?.drawImage(from, 0, 0)
    for (const [from, to] of pairs<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select')) to.value = from.value
    for (const el of [still, ...still.querySelectorAll('*')]) for (const name of ['id', 'role', 'popover', 'data-ending-style', 'data-starting-style']) el.removeAttribute(name)
    still.style.transition = 'none'
    const dim = document.createElement('div')
    dim.className = 'fixed inset-0 bg-black/30'
    const layer = document.createElement('div')
    layer.className = 'fixed inset-0 z-50 pointer-events-none'
    layer.inert = true
    layer.dataset.glassSkip = ''
    layer.dataset.leaving = ''
    layer.append(dim, still)
    document.body.append(layer)
    const timing = { duration: 300, easing: 'cubic-bezier(0.4,0,0.6,1)', fill: 'forwards' } as const
    dim.animate([{ opacity: 1 }, { opacity: 0 }], timing)
    const out = still.animate(calm() ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.88) translateY(14px)' }], timing)
    out.onfinish = out.oncancel = () => layer.remove()
  }, [open, inside])
}
/** Text that changes in place. */
export const Swap = ({ children }: { children: string }) => <span key={children} className="swap">{children}</span>
/** On a phone a field that takes the focus by itself opens the keyboard over the form. */
const touch = matchMedia('(pointer: coarse)').matches

export function Label({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1.5 block px-1 text-[14px] font-medium">{label}</label>
      {children(id)}
      {hint && <p className="mt-1.5 px-1 text-[13px] opacity-70">{hint}</p>}
    </div>
  )
}
export const Input = ({ label, hint, ...rest }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) => (
  <Label label={label} hint={hint}>{(id) => <input id={id} autoComplete="off" {...rest} className={`field ${rest.className ?? ''}`} />}</Label>
)
/** It grows with what is written. `tall`: with room for a few lines from the start. */
export const TextArea = ({ label, tall, ...rest }: { label: string; tall?: boolean } & TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <Label label={label}>{(id) => <textarea id={id} rows={2} {...rest} className={`field resize-none [field-sizing:content] max-h-40 ${tall ? 'min-h-28' : ''}`} />}</Label>
)
export const Select = ({ label, ...rest }: { label: string } & SelectHTMLAttributes<HTMLSelectElement>) => (
  <Label label={label}>{(id) => <select id={id} {...rest} className="field [&>option]:bg-panel [&>option]:text-ink" />}</Label>
)

/** Round choices in a wrapping row. */
export function Chip({ on, children, ...rest }: { on: boolean; children: ReactNode; onClick: () => void; disabled?: boolean; 'aria-label'?: string; 'data-row'?: string }) {
  return (
    <button type="button" aria-pressed={on} {...rest} className={`press relative inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] font-medium whitespace-nowrap disabled:opacity-40 ${on ? 'bg-green text-white' : 'bg-current/8'}`}>
      {on ? <span className="contents text-white">{children}</span> : children}
    </button>
  )
}
export function PeoplePicker({ label, value, onChange }: { label: string; value: Id[]; onChange: (ids: Id[]) => void }) {
  const { v } = useTeam()
  return (
    <fieldset>
      <legend className="mb-1.5 px-1 text-[14px] font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        <Chip on={!value.length} onClick={() => onChange([])}>כל הצוות</Chip>
        {v.members.map((m) => <Chip key={m.id} on={value.includes(m.id)} onClick={() => onChange(value.includes(m.id) ? value.filter((x) => x !== m.id) : [...value, m.id])}>{m.name}</Chip>)}
      </div>
    </fieldset>
  )
}

/**
 * A pane of glass with a form. It stays open, with everything typed, until the server has said yes;
 * what went wrong shows above the buttons.
 */
export function Sheet({ open, onClose, title, description, children, save, saveLabel = 'שמירה', footer }: {
  open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children?: ReactNode
  save?: (data: FormData) => Promise<unknown>; saveLabel?: string; footer?: ReactNode
}) {
  const pane = useRef<HTMLHeadingElement>(null)
  useLeave(open, pane)
  return (
    <GlassDialog open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <GlassDialogContent className="sheet font-sans" {...PANE} initialFocus={touch ? () => pane.current : undefined}>
        <GlassDialogTitle ref={pane} tabIndex={-1} className="outline-none">{title}</GlassDialogTitle>
        {description && <GlassDialogDescription>{description}</GlassDialogDescription>}
        <SheetForm save={save} saveLabel={saveLabel} footer={footer} onClose={onClose}>{children}</SheetForm>
      </GlassDialogContent>
    </GlassDialog>
  )
}
function SheetForm({ save, saveLabel, footer, onClose, children }: { save?: (data: FormData) => Promise<unknown>; saveLabel: string; footer?: ReactNode; onClose: () => void; children?: ReactNode }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!save || busy) return
    const data = new FormData(e.currentTarget)
    setBusy(true); setError('')
    try { await save(data); onClose() } catch (err) { setError(messageOf(err)) } finally { setBusy(false) }
  }
  const grow = useGrow()
  return (
    <form onSubmit={submit} className="flex min-h-0 flex-col">
      <div className="tidy-scroll -mx-2 min-h-0 overflow-y-auto overscroll-contain px-2 pb-1"><div ref={grow} className="flex flex-col gap-4">{children}</div></div>
      <p role="alert" className={`text-[14px] font-medium text-alarm ${error ? 'pt-3' : ''}`}>{error && <Swap>{error}</Swap>}</p>
      {footer ?? (
        <GlassDialogFooter className="px-2 pb-1">
          <GlassDialogClose>{save ? 'ביטול' : 'סגירה'}</GlassDialogClose>
          {save && <GlassDialogClose type="submit" variant="solid" disabled={busy} className="bg-green! disabled:opacity-60"><Swap>{busy ? 'רגע…' : saveLabel}</Swap></GlassDialogClose>}
        </GlassDialogFooter>
      )}
    </form>
  )
}

/**
 * Asks before what cannot be taken back. One dialog for the whole app: the row or table that asked may be
 * gone by the time it closes, and the dialog must still leave in its own time.
 */
type Question = { title: string; body: string; yes: string; run: () => void }
const Ask = createContext<(q: Question) => void>(() => {})
export const useConfirm = () => useContext(Ask)
export function Confirms({ children }: { children: ReactNode }) {
  const [q, setQ] = useState<Question | null>(null)
  const [open, setOpen] = useState(false)
  const pane = useRef<HTMLHeadingElement>(null)
  useLeave(open, pane)
  const ask = useCallback((next: Question) => { setQ(next); setOpen(true) }, [])
  return (
    <Ask.Provider value={ask}>
      {children}
      <GlassDialog alert open={open} onOpenChange={setOpen}>
        <GlassDialogContent className="sheet font-sans" {...PANE}>
          <GlassDialogTitle ref={pane}>{q?.title}</GlassDialogTitle>
          <GlassDialogDescription>{q?.body}</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>ביטול</GlassDialogClose>
            <GlassDialogClose variant="destructive" onClick={() => q?.run()}>{q?.yes}</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </Ask.Provider>
  )
}

// ---------- Layout ----------

export function Heading({ title, detail, children }: { title: string; detail?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[26px] leading-tight font-bold tracking-tight">{title}</h2>
        {detail && <p className="mt-0.5 text-[15px] text-soft">{detail}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}
/** `bare` when it stands inside a list that is already a panel. */
export function Empty({ title, body, bare, children }: { title: string; body?: string; bare?: boolean; children?: ReactNode }) {
  return (
    <div className={`${bare ? '' : 'panel'} flex flex-col items-center px-6 py-8 text-center`}>
      <Logo className="mb-4 h-10 w-[135px]" />
      <p className="text-[18px] font-semibold">{title}</p>
      {body && <p className="mt-1 max-w-72 text-[15px] text-soft">{body}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}
export const Fold = ({ open, children }: { open: boolean; children: ReactNode }) => <div className="fold" data-open={open} aria-hidden={!open}><div>{children}</div></div>

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const EASE = 'cubic-bezier(.2,.8,.2,1)'
/**
 * Rows glide to their new places when a list changes, new ones fade in, removed ones fade out where they
 * stood, and the list itself grows or shrinks to fit. Give the list the ref and `relative`, and each row a
 * `data-row` that names it.
 */
export function useGlide<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null)
  const last = useRef<{ list: T; height: number; rows: Map<string, { row: HTMLElement; top: number; left: number; width: number; height: number }> } | null>(null)
  const sizing = useRef<Animation | null>(null)
  const watched = useRef<{ list: T; stop: () => void } | null>(null)
  useEffect(() => () => { watched.current?.stop(); watched.current = null }, [])
  useLayoutEffect(() => {
    const list = ref.current
    if (watched.current && watched.current.list !== list) { watched.current.stop(); watched.current = null }
    if (!list) { last.current = null; return }
    const read = () => {
      const rows: NonNullable<typeof last.current>['rows'] = new Map()
      for (const row of list.querySelectorAll<HTMLElement>('[data-row]')) {
        if (row.parentElement === list) rows.set(row.dataset.row!, { row, top: row.offsetTop, left: row.offsetLeft, width: row.offsetWidth, height: row.offsetHeight })
      }
      return { list, height: list.offsetHeight, rows }
    }
    if (!watched.current) {
      // A row may also open or close by itself. The next change starts from where things are then.
      const watch = new ResizeObserver(() => { if (last.current?.list === list && sizing.current?.playState !== 'running') last.current = read() })
      watch.observe(list)
      watched.current = { list, stop: () => watch.disconnect() }
    }
    const seen = sizing.current?.playState === 'running' ? list.offsetHeight : 0 // caught halfway through the last change
    sizing.current?.cancel()
    const before = last.current?.list === list ? last.current : null // another list (another day, another filter) has its own entrance
    const { height, rows } = (last.current = read())
    if (!before || calm()) return
    for (const [key, { row, top, left }] of rows) {
      const was = before.rows.get(key)
      if (!was) row.animate([{ opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }], { duration: 300, easing: 'ease-out' })
      else if (Math.abs(was.top - top) > 1 || Math.abs(was.left - left) > 1) row.animate([{ transform: `translate(${was.left - left}px, ${was.top - top}px)` }, { transform: 'none' }], { duration: 380, easing: EASE })
    }
    for (const [key, was] of before.rows) {
      if (rows.has(key) || was.row.isConnected) continue
      const ghost = was.row
      delete ghost.dataset.row
      ghost.inert = true
      Object.assign(ghost.style, { position: 'absolute', top: `${was.top}px`, left: `${was.left}px`, width: `${was.width}px`, height: `${was.height}px`, margin: '0', pointerEvents: 'none' })
      list.append(ghost)
      const leave = ghost.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.94 }], { duration: 260, easing: 'ease-in-out', fill: 'forwards' })
      leave.onfinish = leave.oncancel = () => ghost.remove()
    }
    const from = seen || before.height
    if (Math.abs(from - height) > 1) sizing.current = list.animate([{ height: `${from}px` }, { height: `${height}px` }], { duration: 380, easing: EASE })
  })
  return ref
}
/** What is around a block follows smoothly when the block grows or shrinks: a sheet whose link has just arrived. */
function useGrow() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const block = ref.current!, frame = block.parentElement!
    let was = 0, run: Animation | null = null
    const watch = new ResizeObserver(() => {
      const height = block.offsetHeight
      const from = run?.playState === 'running' ? frame.offsetHeight : was
      const pad = frame.offsetHeight - frame.clientHeight + parseFloat(getComputedStyle(frame).paddingBottom)
      if (from && Math.abs(from - height - pad) > 1 && !calm()) { run?.cancel(); run = frame.animate([{ height: `${from}px` }, { height: `${height + pad}px` }], { duration: 300, easing: EASE }) }
      was = height + pad
    })
    watch.observe(block)
    return () => watch.disconnect()
  }, [])
  return ref
}

// The page scrolls in a box of its own, never the document (see `.shell` in the styles).
const page = () => document.querySelector<HTMLElement>('.page')
export const nearTop = () => (page()?.scrollTop ?? 0) < 80
/** For a screen that takes another's place; in a glide, for the one that is open. */
export function toTop(glide = false) {
  const box = page()
  if (!box) return
  const up = () => box.scrollTo({ top: 0, behavior: glide && !calm() ? 'smooth' : 'instant' })
  const soon = (then: () => void) => requestAnimationFrame(() => requestAnimationFrame(then))
  if (!glide) up()
  const from = box.scrollTop
  soon(() => {
    if (Math.abs(box.scrollTop - from) < 1) { if (glide) up(); return }
    // Still going from a flick, which would carry the page on from there. It ends when for a moment nothing can be scrolled.
    box.style.overflowY = 'hidden'
    soon(() => { if (!glide) up(); box.style.overflowY = ''; if (glide) up() })
  })
}
/**
 * An iPhone pushes the whole screen up to show a field above its keyboard, and now and then leaves it there after the
 * keyboard has gone. Nothing but that ever moves the screen, so it is put back.
 */
export function useLevel() {
  useEffect(() => {
    const view = window.visualViewport
    let timer = 0
    const look = () => {
      if (document.activeElement?.matches('input, textarea, select') || (view && view.scale > 1.01)) return
      if (window.scrollY || view?.offsetTop) window.scrollTo(0, 0)
    }
    // Once the keyboard has gone all the way down.
    const later = () => { clearTimeout(timer); timer = window.setTimeout(look, 400) }
    const heard = [[document, 'focusout'], [window, 'scroll'], [view, 'resize'], [view, 'scroll']] as const
    for (const [from, type] of heard) from?.addEventListener(type, later)
    return () => { clearTimeout(timer); for (const [from, type] of heard) from?.removeEventListener(type, later) }
  }, [])
}

/** Marks a row the person came for (from search or a notification) and brings it into view. */
export function useFound(focus: string | null) {
  useLayoutEffect(() => {
    if (!focus) return
    const id = setTimeout(() => {
      const row = document.querySelector<HTMLElement>(`[data-row="${CSS.escape(focus)}"]`), box = page()
      if (!row || !box) return
      // To the middle of the page. (`scrollIntoView` would move the screen around it as well.)
      const at = row.getBoundingClientRect(), around = box.getBoundingClientRect()
      box.scrollTo({ top: box.scrollTop + at.top - around.top + (at.height - around.height) / 2, behavior: calm() ? 'auto' : 'smooth' })
      row.classList.remove('found'); void row.offsetWidth; row.classList.add('found')
    }, 60)
    return () => clearTimeout(id)
  }, [focus])
}
