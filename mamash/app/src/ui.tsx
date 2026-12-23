import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { useId, useLayoutEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type RefObject, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { addDays, naatName, type Id } from '../../shared/core.ts'
import { messageOf, useTeam } from './team'
import logo from '../public/logo.svg?raw'

export const GREEN = '#23843c'
export const Icon = ({ icon, size = 20, className }: { icon: IconSvgElement; size?: number; className?: string }) => <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} className={`shrink-0 ${className ?? ''}`} aria-hidden />

/** The team's emblem in full, as it is on the door. */
export const Logo = ({ className }: { className: string }) => <span role="img" aria-label="הסמל של צוות 5" className={`emblem block [&>svg]:size-full ${className}`} dangerouslySetInnerHTML={{ __html: logo }} />
/** The same emblem as white lines, for the brand surface. */
export const Mark = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="104 50 1013 275" className={className} fill="none" stroke="currentColor" strokeWidth="9" strokeLinejoin="round">
    {['', 'matrix(-1 0 0 1 1221 0)'].map((t) => <path key={t} transform={t || undefined} d="M116 191C160 146 220 112 290 95C335 85 385 83 424 95C430 128 456 160 487 180C482 212 492 236 504 259C490 278 480 298 472 317C446 297 402 296 374 317C356 286 330 268 288 267C262 265 240 272 221 281C213 236 178 198 116 191ZM286 95V267M356 86V290" />)}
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
      {v.mamash.id === id && <span className="rounded-full bg-green px-2.5 py-0.5 text-[13px] font-semibold text-white">ממ״ש</span>}
      {naats.map((key) => <span key={key} className="rounded-full bg-tint px-2.5 py-0.5 text-[13px] font-medium text-leaf">{naatName(key)}</span>)}
    </span>
  )
}

// ---------- Forms ----------

/** A form needs calmer glass than a picture does: more tint, and no sharp page showing through. */
const PANE = { tint: 0.86, blur: 18, optics: { frostMix: 1 } } as const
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
export const TextArea = ({ label, ...rest }: { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <Label label={label}>{(id) => <textarea id={id} rows={2} {...rest} className="field resize-none [field-sizing:content] max-h-40" />}</Label>
)
export const Select = ({ label, ...rest }: { label: string } & SelectHTMLAttributes<HTMLSelectElement>) => (
  <Label label={label}>{(id) => <select id={id} {...rest} className="field [&>option]:bg-panel [&>option]:text-ink" />}</Label>
)

/** Round choices in a wrapping row. */
export function Chip({ on, children, ...rest }: { on: boolean; children: ReactNode; onClick: () => void; disabled?: boolean; 'aria-label'?: string }) {
  return (
    <button type="button" aria-pressed={on} {...rest} className={`press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] font-medium whitespace-nowrap disabled:opacity-40 ${on ? 'bg-green text-white' : 'bg-current/8'}`}>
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
  open: boolean; onClose: () => void; title: string; description?: string; children?: ReactNode
  save?: (data: FormData) => Promise<unknown>; saveLabel?: string; footer?: ReactNode
}) {
  const pane = useRef<HTMLHeadingElement>(null)
  return (
    <GlassDialog open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <GlassDialogContent className="font-sans" {...PANE} initialFocus={touch ? () => pane.current : undefined}>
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
  return (
    <form onSubmit={submit} className="flex min-h-0 flex-col">
      <div className="tidy-scroll -mx-2 flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-2 pb-1">{children}</div>
      <p role="alert" className={`text-[14px] font-medium text-alarm ${error ? 'pt-3' : ''}`}>{error}</p>
      {footer ?? (
        <GlassDialogFooter className="px-2 pb-1">
          <GlassDialogClose>{save ? 'ביטול' : 'סגירה'}</GlassDialogClose>
          {save && <GlassDialogClose type="submit" variant="solid" disabled={busy} className="bg-green! disabled:opacity-60">{busy ? 'רגע…' : saveLabel}</GlassDialogClose>}
        </GlassDialogFooter>
      )}
    </form>
  )
}

/** Asks before what cannot be taken back. */
export function useConfirm() {
  const [ask, setAsk] = useState<{ title: string; body: string; yes: string; run: () => void } | null>(null)
  const [open, setOpen] = useState(false)
  const element = (
    <GlassDialog alert open={open} onOpenChange={setOpen}>
      <GlassDialogContent className="font-sans" {...PANE}>
        <GlassDialogTitle>{ask?.title}</GlassDialogTitle>
        <GlassDialogDescription>{ask?.body}</GlassDialogDescription>
        <GlassDialogFooter>
          <GlassDialogClose>ביטול</GlassDialogClose>
          <GlassDialogClose variant="destructive" onClick={() => ask?.run()}>{ask?.yes}</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
  return [element, (next: NonNullable<typeof ask>) => { setAsk(next); setOpen(true) }] as const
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
export function Empty({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-center px-6 py-8 text-center">
      <Logo className="mb-4 h-10 w-[135px]" />
      <p className="text-[18px] font-semibold">{title}</p>
      {body && <p className="mt-1 max-w-72 text-[15px] text-soft">{body}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}
export const Fold = ({ open, children }: { open: boolean; children: ReactNode }) => <div className="fold" data-open={open} aria-hidden={!open}><div>{children}</div></div>

/**
 * Rows glide to their new places when a list changes, and new ones fade in.
 * Give the list the ref and each row a `data-row` that names it.
 */
export function useGlide<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null)
  const last = useRef<Map<string, number> | null>(null)
  useLayoutEffect(() => {
    const list = ref.current
    if (!list) { last.current = null; return }
    const next = new Map<string, number>()
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const row of list.querySelectorAll<HTMLElement>('[data-row]')) {
      const key = row.dataset.row!, top = row.offsetTop
      next.set(key, top)
      if (!last.current || calm) continue
      const was = last.current.get(key)
      if (was === undefined) row.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' })
      else if (Math.abs(was - top) > 1) row.animate([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' })
    }
    last.current = next
  })
  return ref
}

/** Marks a row the person came for (from search or a notification) and brings it into view. */
export function useFound(focus: string | null) {
  useLayoutEffect(() => {
    if (!focus) return
    const id = setTimeout(() => {
      const row = document.querySelector<HTMLElement>(`[data-row="${CSS.escape(focus)}"]`)
      if (!row) return
      row.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      row.classList.remove('found'); void row.offsetWidth; row.classList.add('found')
    }, 60)
    return () => clearTimeout(id)
  }, [focus])
}
