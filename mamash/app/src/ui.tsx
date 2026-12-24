import { ArrowDown01Icon, BookOpen01Icon, Compass01Icon, Dumbbell01Icon, LockIcon, PackageOpenIcon, Shield01Icon, Target02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent, type InputHTMLAttributes, type ReactNode, type RefObject, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { toast } from '@/components/liquid-glass/glass-toast'
import { addDays, naatName, type Id, type NaatKey } from '../../shared/core.ts'
import { emblemUrl } from './api'
import { busy } from './fresh'
import { calm, EASE, Grows, landOn, Leaves, ring, Swap, Tick, wait } from './motion'
import { INNER, NUMBERS, SHIELD } from './numbers'
import { cleared } from './opening'
import { messageOf, useTeam } from './team'
import { colour, FIRST, NAME, NUMBER } from './which'
import logo from '../public/logo.svg?raw'

const dark = matchMedia('(prefers-color-scheme: dark)')
const themed = (change: () => void) => { dark.addEventListener('change', change); return () => dark.removeEventListener('change', change) }
/** One of the team's colours, written out: for a drawing, and for the kit's switches and boxes. */
export const useColour = (name: string) => useSyncExternalStore(themed, () => colour(name))
export const Icon = ({ icon, size = 20, className }: { icon: IconSvgElement; size?: number; className?: string }) => <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} className={`shrink-0 ${className ?? ''}`} aria-hidden />
export const NAAT_ICONS: Record<NaatKey, IconSvgElement> = { pt: Dumbbell01Icon, nav: Compass01Icon, range: Target02Icon, infosec: LockIcon, education: BookOpen01Icon, safety: Shield01Icon, logistics: PackageOpenIcon }

/** What is known of the team before its own view has come: whoever opens a link is told where they are. */
export type Badge = { name: string; emblem?: string | null }
/**
 * The team's emblem. Team 5's is drawn in full, as it is on its door. Another team has the picture it put up, and without
 * one a shield with its number.
 */
export function Logo({ className, badge }: { className: string; badge?: Badge }) {
  const own = useTeam()?.v.team
  const { name, emblem }: Badge = badge ?? own ?? { name: NAME }
  const [lost, setLost] = useState<string>()
  if (FIRST) return <span role="img" aria-label="הסמל של צוות 5" className={`emblem block [&>svg]:size-full ${className}`} dangerouslySetInnerHTML={{ __html: logo }} />
  // (Asked for as any page could: only so may the glass above it draw it.)
  if (emblem && emblem !== lost) return <img src={emblemUrl(emblem)} alt={`הסמל של ${name}`} crossOrigin="anonymous" decoding="async" draggable={false} onError={() => setLost(emblem)} className={`emblem object-contain ${className}`} />
  return <Shield label={`הסמל של ${name}`} className={className} />
}
function Shield({ label, className }: { label: string; className: string }) {
  const id = useId(), from = useColour('paint-2'), to = useColour('paint-3'), ink = useColour('on-brand')
  return (
    <svg role="img" aria-label={label} viewBox="0 0 292 310" className={`emblem ${className}`}>
      <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient></defs>
      <path d={SHIELD} fill={`url(#${id})`} stroke="#111411" strokeWidth="13" strokeLinejoin="round" />
      <path d={INNER} fill="none" stroke={ink} strokeOpacity=".5" strokeWidth="7" strokeLinejoin="round" />
      <path d={NUMBERS[NUMBER]} fill={ink} />
    </svg>
  )
}
/** The same emblem as lines, for the brand surface: large, and only partly on it. */
export const Mark = () => FIRST ? (
  <svg aria-hidden viewBox="104 50 1013 275" className="absolute -end-10 -bottom-3 w-72 opacity-[0.17]" fill="none" stroke="currentColor" strokeWidth="9" strokeLinejoin="round">
    {['', 'matrix(-1 0 0 1 1221 0)'].map((t) => <path key={t} transform={t || undefined} d="M116 191C160 146 220 112 290 95C335 85 385 83 424 95C430 128 456 160 487 180C482 212 492 236 504 259C490 278 480 298 472 317C446 297 402 296 374 317C356 286 330 268 288 267C262 265 240 272 221 281C213 236 178 198 116 191Z" />)}
    <path d="M610.5 63L729 134C716 208 676 262 610.5 303C545 262 505 208 492 134ZM523 160C556 110 665 110 698 160C665 210 556 210 523 160Z" />
    <ellipse cx="610.5" cy="160" rx="25" ry="37" />
  </svg>
) : (
  <svg aria-hidden viewBox="-9 -7 310 325" className="absolute -end-3.5 -bottom-13 w-44 opacity-[0.17]" fill="none" stroke="currentColor" strokeWidth="9" strokeLinejoin="round">
    <path d={SHIELD} /><path strokeWidth="7" d={NUMBERS[NUMBER]} />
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
/** `same`: the one that goes along into the person's pane. */
export function Avatar({ name, size = 44, strong, same }: { name: string; size?: number; strong?: boolean; same?: boolean }) {
  return (
    <span aria-hidden data-same={same ? 'face' : undefined} className={`grid shrink-0 place-items-center rounded-full font-semibold ${strong ? 'brand' : 'bg-tint text-leaf'}`} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(name)}
    </span>
  )
}
export function Titles({ id }: { id: Id }) {
  const { v, naatsOf } = useTeam()
  const list = useGlide<HTMLSpanElement>()
  return (
    <span ref={list} className="relative flex flex-wrap gap-1.5">
      {v.mamash.id === id && <span data-row="mamash" className="rounded-full bg-green px-2.5 py-0.5 text-[13px] font-semibold text-on">ממ״ש</span>}
      {naatsOf(id).map((key) => <span key={key} data-row={key} className="rounded-full bg-tint px-2.5 py-0.5 text-[13px] font-medium text-leaf">{naatName(key)}</span>)}
    </span>
  )
}

// ---------- Forms ----------

/** A form needs calmer glass than a picture does: more tint, and no sharp page showing through. */
const PANE = { tint: 0.86, blur: 18, optics: { frostMix: 1 }, dim: 0.4 } as const // (the dim is written again in styles.css, for the way out)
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
export function Chip({ on, children, ...rest }: { on: boolean; children: ReactNode; onClick: () => void; disabled?: boolean; 'aria-label'?: string; 'aria-expanded'?: boolean; 'data-row'?: string }) {
  return (
    <button type="button" aria-pressed={on} {...rest} className={`press relative inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] font-medium whitespace-nowrap disabled:opacity-40 ${on ? 'bg-green text-on' : 'bg-current/8'}`}>
      {on ? <span className="contents text-on">{children}</span> : children}
    </button>
  )
}
/** The whole row is the switch. */
export function Toggle({ label, detail, on, set, disabled }: { label: string; detail?: string; on: boolean; set: (on: boolean) => void; disabled?: boolean }) {
  const colour = useColour('switch')
  return (
    <div className="whole-label relative flex min-h-14 items-center justify-between gap-4 py-1.5">
      <span aria-hidden><span className="block text-[16px] font-medium">{label}</span>{detail && <span className="block text-[14px] text-soft">{detail}</span>}</span>
      <Switch label={label} checked={on} onChange={set} disabled={disabled} color={colour} />
    </div>
  )
}
/** Most things are for everyone, so the names wait until they are asked for. */
export function PeoplePicker({ label, value, onChange }: { label: string; value: Id[]; onChange: (ids: Id[]) => void }) {
  const { v } = useTeam()
  const [names, setNames] = useState(value.length > 0)
  return (
    <fieldset>
      <legend className="mb-1.5 px-1 text-[14px] font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        <Chip on={!value.length} onClick={() => { onChange([]); setNames(false) }}>כל הצוות</Chip>
        <Chip on={value.length > 0} aria-expanded={names} onClick={() => setNames(!names)}>אנשים מסוימים<Arrow open={names} /></Chip>
      </div>
      <Fold open={names}>
        <div className="flex flex-wrap gap-2 px-0.5 pt-3 pb-0.5">
          {v.members.map((m) => <Chip key={m.id} on={value.includes(m.id)} onClick={() => onChange(value.includes(m.id) ? value.filter((x) => x !== m.id) : [...value, m.id])}>{m.name}</Chip>)}
        </div>
      </Fold>
    </fieldset>
  )
}
export const Arrow = ({ open }: { open: boolean }) => <Icon icon={ArrowDown01Icon} size={18} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
/** What is not needed every time waits behind one button. */
export function More({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={className}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="press flex min-h-12 w-full items-center justify-between gap-2 rounded-full px-1 text-start text-[16px] font-medium">{label}<span className="opacity-70"><Arrow open={open} /></span></button>
      <Fold open={open}>{children}</Fold>
    </div>
  )
}

/**
 * A press that the server has to do first. An answer usually comes sooner than a word about waiting could be read, so
 * that word waits too. A second press before `reset` is not heard. `start` throws what went wrong.
 */
type Doing = '' | 'sent' | 'long' | 'done'
export function useDoing() {
  const [doing, setDoing] = useState<Doing>('')
  const busy = useRef(false)
  const reset = () => { busy.current = false; setDoing('') }
  const start = async (work: () => Promise<unknown>) => {
    if (busy.current) return false
    busy.current = true
    setDoing('sent')
    const long = setTimeout(() => setDoing('long'), 400)
    try { await work(); setDoing('done'); return true } catch (e) { reset(); throw e } finally { clearTimeout(long) }
  }
  return { doing, start, reset }
}
/** Its words in each state: what it does, a word when it takes long, and that it worked. */
export const Doings = ({ doing, icon, label, done }: { doing: Doing; icon?: IconSvgElement; label: string; done: string }) => (
  <Swap id={doing === 'long' || doing === 'done' ? doing : label}>{doing === 'done' ? <><Tick size={20} />{done}</> : doing === 'long' ? 'רגע…' : <>{icon && <Icon icon={icon} />}{label}</>}</Swap>
)
/** A button that says in its own place that it worked, and after a moment is as it was. */
export function Do({ run, label, done, icon, onDone, className }: { run: () => Promise<unknown>; label: string; done: string; icon?: IconSvgElement; onDone?: () => void; className: string }) {
  const { doing, start, reset } = useDoing()
  const press = async (button: Element) => {
    try { if (!(await start(run))) return } catch (e) { const words = messageOf(e); toast.error(words, { id: words }); return }
    ring(button)
    await wait(onDone ? 1100 : 1700)
    if (onDone) onDone(); else reset()
  }
  return <button type="button" onClick={(e) => void press(e.currentTarget)} className={`press flex min-h-12 items-center justify-center gap-2 rounded-full px-4 font-semibold ${className}`}><Doings doing={doing} icon={icon} label={label} done={done} /></button>
}

/**
 * A pane of glass with a form. It stays open, with everything typed, until the server has said yes; what went wrong
 * shows above the buttons. Once it has worked the button says so (`done`), and the pane goes back to where it came
 * from. `onSaved` runs after that, with the id of what was added.
 */
type Save = { save?: (data: FormData) => Promise<Id | void>; saveLabel?: string; closeLabel?: string; done?: string; onSaved?: (id?: Id) => void }
export function Sheet({ open, onClose, title, description, children, ...form }: Save & { open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children?: ReactNode }) {
  const pane = useRef<HTMLHeadingElement>(null)
  return (
    <>
    <Leaves open={open} inside={pane} />
    <GlassDialog open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <GlassDialogContent className="sheet font-sans" {...PANE} initialFocus={touch ? () => pane.current : undefined}>
        <GlassDialogTitle ref={pane} tabIndex={-1} className="outline-none">{title}</GlassDialogTitle>
        {description && <GlassDialogDescription>{description}</GlassDialogDescription>}
        <SheetForm {...form} onClose={onClose}>{children}</SheetForm>
        <Grows />
      </GlassDialogContent>
    </GlassDialog>
    </>
  )
}
function SheetForm({ save, saveLabel = 'שמירה', closeLabel = save ? 'ביטול' : 'סגירה', done = 'נשמר', onSaved, onClose, children }: Save & { onClose: () => void; children?: ReactNode }) {
  const { doing, start } = useDoing()
  const [error, setError] = useState('')
  const here = useRef(true)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!save) return
    const form = e.currentTarget, data = new FormData(form)
    const added: { id?: Id } = {}
    setError('')
    try { if (!(await start(async () => { added.id = (await save(data)) ?? undefined }))) return } catch (err) { setError(messageOf(err)); return }
    ring(form.querySelector('[type=submit]'))
    if (added.id) landOn(form, added.id)
    await wait(600)
    // (Whoever closed it meanwhile may already be in another one.)
    if (here.current) onClose()
    onSaved?.(added.id)
  }
  const grow = useGrow()
  return (
    <form onSubmit={submit} className="flex min-h-0 flex-col">
      <div className="tidy-scroll -mx-2 min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain px-2 pb-1"><div ref={grow} className="flex flex-col gap-4">{children}</div></div>
      <div role="alert"><Fold open={!!error}><p className="pt-3 text-[14px] font-medium text-alarm">{error}</p></Fold></div>
      <GlassDialogFooter className="px-2 pb-1">
        <GlassDialogClose>{closeLabel}</GlassDialogClose>
        {save && <GlassDialogClose type="submit" variant="solid" disabled={doing === 'long'} className="gap-1.5 bg-green! text-on! disabled:opacity-60"><Doings doing={doing} label={saveLabel} done={done} /></GlassDialogClose>}
      </GlassDialogFooter>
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
  const ask = useCallback((next: Question) => { setQ(next); setOpen(true) }, [])
  return (
    <Ask.Provider value={ask}>
      {children}
      <Leaves open={open} inside={pane} />
      <GlassDialog alert open={open} onOpenChange={setOpen}>
        <GlassDialogContent className="sheet font-sans" {...PANE}>
          <Grows />
          <GlassDialogTitle ref={pane}>{q?.title}</GlassDialogTitle>
          <GlassDialogDescription>{q?.body}</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>ביטול</GlassDialogClose>
            <GlassDialogClose variant="destructive" onClick={() => { q?.run() }}>{q?.yes}</GlassDialogClose>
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
      ghost.dataset.ghost = ''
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
 *
 * But for the clock: a press on it takes the document to its top, and knows of nothing that scrolls inside. So on the
 * page of an icon the document has a hair more than the screen (see `.shell` in the styles) and rests that hair down.
 * When it goes up with no finger on it and nothing else going on, the clock was pressed, and the page goes to its top.
 */
const REST = document.documentElement.dataset.icon === undefined ? 0 : 1
export function useLevel() {
  useEffect(() => {
    const view = window.visualViewport
    let timer = 0, tries = 0, resting = false, finger = false, lifted = 0, stirred = 0
    const settle = () => {
      if (document.activeElement?.matches('input, textarea, select') || (view && view.scale > 1.01)) return
      if (Math.abs(window.scrollY - REST) < 0.5 && (view?.offsetTop ?? 0) < REST + 0.5) { tries = 0; resting = true; return }
      // (One that does not let itself be moved just now is asked again after the next touch.)
      if (tries++ < 3) { window.scrollTo(0, REST); later() }
    }
    // Once the keyboard has gone all the way down.
    const later = () => { clearTimeout(timer); timer = window.setTimeout(settle, 400) }
    const scrolled = () => {
      if (window.scrollY > REST - 0.5) return later()
      const now = performance.now()
      if (resting && !finger && now - lifted > 250 && now - stirred > 1000 && !busy()) toTop(true)
      resting = false
      later()
    }
    const touched = (e: TouchEvent) => {
      if (e.type === 'touchstart') { finger ||= !(e.target as Element).closest?.('.clock'); return }
      if (!e.touches.length) { finger = false; lifted = performance.now(); tries = 0; later() }
    }
    // What may move the screen by itself: the keyboard, turning the phone, coming back to the app.
    const stir = () => { stirred = performance.now(); tries = 0; later() }
    const heard: [EventTarget | null, string, (e: any) => void][] = [
      [window, 'scroll', scrolled], [view, 'scroll', later], [view, 'resize', stir], [window, 'resize', stir],
      [document, 'focusin', stir], [document, 'focusout', stir], [document, 'visibilitychange', stir], [window, 'pageshow', stir],
      ...['touchstart', 'touchend', 'touchcancel'].map((type) => [document, type, touched] as [EventTarget, string, typeof touched]),
    ]
    for (const [from, type, run] of heard) from?.addEventListener(type, run, { passive: true })
    settle()
    return () => { clearTimeout(timer); for (const [from, type, run] of heard) from?.removeEventListener(type, run) }
  }, [])
}

/** Marks a row the person came for (from search or a notification) and brings it into view. */
export function useFound(focus: string | null) {
  useLayoutEffect(() => {
    if (!focus) return
    let id = 0
    const look = () => {
      const row = document.querySelector<HTMLElement>(`[data-row="${CSS.escape(focus)}"]`), box = page()
      if (!row || !box) return
      // To the middle of the page. (`scrollIntoView` would move the screen around it as well.)
      const at = row.getBoundingClientRect(), around = box.getBoundingClientRect()
      box.scrollTo({ top: box.scrollTop + at.top - around.top + (at.height - around.height) / 2, behavior: calm() ? 'auto' : 'smooth' })
      row.classList.remove('found'); void row.offsetWidth; row.classList.add('found')
    }
    let here = true
    void cleared.then(() => { if (here) id = window.setTimeout(look, 60) })
    return () => { here = false; clearTimeout(id) }
  }, [focus])
}
