import { ArrowDown01Icon, ArrowRight01Icon, Award01Icon, BookOpen01Icon, Books02Icon, Compass01Icon, Dumbbell01Icon, LockIcon, Medal01Icon, PackageOpenIcon, Shield01Icon, Target02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { toast } from '@/components/liquid-glass/glass-toast'
import { addDays, inApp, isWide, KNOWLEDGE, naatName, type Crew, type Id, type NaatKey, type Standing, type View } from '../../shared/core.ts'
import { emblemUrl } from './api'
import { busy } from './fresh'
import { calm, Grows, landOn, Leaves, ring, Swap, thePage, Tick, wait } from './motion'
import { INNER, NUMBERS, SHIELD } from './numbers'
import { Orb, type OrbKind } from './orbs'
import { cleared } from './opening'
import { Fold, Rows } from './settle'
import { messageOf, useTeam } from './team'
import { colour, FIRST, NAME, NUMBER } from './which'
import logo from '../public/logo.svg?raw'

const dark = matchMedia('(prefers-color-scheme: dark)')
const themed = (change: () => void) => { dark.addEventListener('change', change); return () => dark.removeEventListener('change', change) }
/** One of the team's colours, written out: for a drawing, and for the kit's switches and boxes. */
export const useColour = (name: string) => useSyncExternalStore(themed, () => colour(name))
export const Icon = ({ icon, size = 20, className }: { icon: IconSvgElement; size?: number; className?: string }) => <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} className={`shrink-0 ${className ?? ''}`} aria-hidden />
const NAAT_ICONS: Record<NaatKey, IconSvgElement> = { [KNOWLEDGE]: Books02Icon, pt: Dumbbell01Icon, nav: Compass01Icon, range: Target02Icon, infosec: LockIcon, education: BookOpen01Icon, safety: Shield01Icon, logistics: PackageOpenIcon }
/** (The one over a team's title has its picture.) */
export const naatIcon = (key: NaatKey) => NAAT_ICONS[key] ?? NAAT_ICONS[key.replace('c-', '')] ?? (isWide(key) ? Medal01Icon : Award01Icon)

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
export const Mark = () => <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-36 overflow-hidden">{FIRST ? (
  <svg viewBox="104 50 1013 275" className="absolute -end-10 -bottom-3 w-72 opacity-[0.17]" fill="none" stroke="currentColor" strokeWidth="9" strokeLinejoin="round">
    {['', 'matrix(-1 0 0 1 1221 0)'].map((t) => <path key={t} transform={t || undefined} d="M116 191C160 146 220 112 290 95C335 85 385 83 424 95C430 128 456 160 487 180C482 212 492 236 504 259C490 278 480 298 472 317C446 297 402 296 374 317C356 286 330 268 288 267C262 265 240 272 221 281C213 236 178 198 116 191Z" />)}
    <path d="M610.5 63L729 134C716 208 676 262 610.5 303C545 262 505 208 492 134ZM523 160C556 110 665 110 698 160C665 210 556 210 523 160Z" />
    <ellipse cx="610.5" cy="160" rx="25" ry="37" />
  </svg>
) : (
  <svg viewBox="-9 -7 310 325" className="absolute -end-3.5 -bottom-13 w-44 opacity-[0.17]" fill="none" stroke="currentColor" strokeWidth="9" strokeLinejoin="round">
    <path d={SHIELD} /><path strokeWidth="7" d={NUMBERS[NUMBER]} />
  </svg>
)}</span>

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

// ---------- What people write ----------

export const firstLine = (text: string, max = 80) => { const line = text.split('\n')[0]!; return line.length > max ? `${line.slice(0, max - 1)}…` : line }

/** Web addresses and phone numbers in the text can be pressed. */
const PRESSED = /(https?:\/\/[^\s]*[^\s.,;:!?)\]"'׳״]|(?:\+972[- ]?|\b0)\d{1,2}[- ]?\d{3}[- ]?\d{4}\b)/
const Words = ({ text }: { text: string }) => text.split(PRESSED).map((part, i) => {
  if (i % 2 === 0) return part
  const web = part.startsWith('http')
  return <a key={i} href={web ? part : `tel:${part.replace(/[^\d+]/g, '')}`} {...(web && { target: '_blank', rel: 'noreferrer' })} className="font-medium break-all text-leaf underline underline-offset-2"><bdi dir="ltr">{web ? part.replace(/^https?:\/\/(www\.)?/, '') : part}</bdi></a>
})

/** Long words are cut after a few lines, and open on a press. */
export function Body({ text, className = 'mt-3 text-[17px]' }: { text: string; className?: string }) {
  const words = useRef<HTMLParagraphElement>(null)
  const [cut, setCut] = useState(false)
  const [open, setOpen] = useState(false)
  useLayoutEffect(() => {
    const el = words.current!
    const look = () => setCut(el.scrollHeight > el.clientHeight + 2)
    look()
    const watch = new ResizeObserver(look)
    watch.observe(el)
    return () => watch.disconnect()
  }, [text, open])
  return (
    <Rows as="div" className="flex flex-col">
      <Fold open><p ref={words} className={`${className} leading-relaxed break-words whitespace-pre-line ${open ? '' : 'line-clamp-8'}`}><Words text={text} /></p></Fold>
      {cut && !open && <button data-row="more" type="button" onClick={() => setOpen(true)} className="press -mb-2 -ms-2 min-h-11 self-start rounded-full px-2 text-[15px] font-medium text-leaf">להמשך הקריאה</button>}
    </Rows>
  )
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
  return (
    <Rows as="span" className="flex flex-wrap gap-1.5">
      {v.mamash.id === id && <span data-row="mamash" className="rounded-full bg-green px-2.5 py-0.5 text-[13px] font-semibold text-on">ממ״ש</span>}
      {naatsOf(id).map((key) => <span key={key} data-row={key} className="rounded-full bg-tint px-2.5 py-0.5 text-[13px] font-medium text-leaf">{naatName(v, key)}</span>)}
    </Rows>
  )
}

/** How far something has come, as a line that fills. */
export const Level = ({ part, className = '' }: { part: number; className?: string }) => <div aria-hidden className={`h-1 overflow-hidden rounded-full bg-tint ${className}`}><div className="h-full rounded-full bg-green transition-[translate] duration-500 ease-out" style={{ translate: `${(1 - part) * 100}%` }} /></div>
/** Which teams have done what was given to all of them. */
export const TeamsDone = ({ list }: { list: Standing[] }) => (
  <ul className="flex gap-1.5">
    {list.map((t) => <li key={t.team} className={`grid size-10 min-w-0 place-items-center rounded-full text-[16px] font-semibold tabular-nums transition-colors duration-300 ${t.n ? 'bg-green text-on' : 'bg-current/8'}`}><span className="sr-only">צוות </span>{t.team}<span className="sr-only">{t.n ? ' סיים' : ' עוד לא'}</span></li>)}
  </ul>
)

// ---------- Forms ----------

/** A form needs calmer glass than a picture does: more tint, and no sharp page showing through. */
const PANE = { tint: 0.86, blur: 18, optics: { frostMix: 1 }, dim: 0.4 } as const // (the dim is written again in styles.css, for the way out)
/** On a phone a field that takes the focus by itself opens the keyboard over the form. */
const touch = matchMedia('(pointer: coarse)').matches

export function Label({ label, hint, children }: { label: ReactNode; hint?: string; children: (id: string) => ReactNode }) {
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
  <Label label={<Swap>{label}</Swap>}>{(id) => <Rows as="div" className="writing"><textarea id={id} rows={2} {...rest} className={`field block resize-none [field-sizing:content] max-h-40 ${tall ? 'min-h-28' : ''}`} /></Rows>}</Label>
)
export const Select = ({ label, ...rest }: { label: string } & SelectHTMLAttributes<HTMLSelectElement>) => (
  <Label label={label}>{(id) => <select id={id} {...rest} className="field [&>option]:bg-panel [&>option]:text-ink" />}</Label>
)

/** Round choices in a wrapping row. */
/** `bad`: choosing it says that something did not go well. */
export function Chip({ on, bad, children, className = 'px-4', ...rest }: { on: boolean; bad?: boolean; className?: string; children: ReactNode; onClick: () => void; disabled?: boolean; 'aria-label'?: string; 'aria-expanded'?: boolean; 'data-row'?: string }) {
  return (
    <button type="button" aria-pressed={on} {...rest} className={`press relative inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full text-[15px] font-medium whitespace-nowrap disabled:opacity-40 ${className} ${!on ? 'bg-current/8' : bad ? 'bg-alarm/12 font-semibold text-alarm' : 'bg-green text-on'}`}>
      {children}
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
/** What belongs together, under its name. (Not a `fieldset`: in a column Safari makes one too high at first, and with the next change around it everything below jumps up.) */
export function Group({ label, children, ...rest }: { label: string } & HTMLAttributes<HTMLDivElement>) {
  const id = useId()
  return <div role="group" aria-labelledby={id} {...rest}><p id={id} className="mb-1.5 px-1 text-[14px] font-medium">{label}</p>{children}</div>
}
const holds = (value: Id[], c: Crew) => c.who.every((id) => value.includes(id))
/** The group that is exactly these people. */
export const crewOf = (v: View, who: Id[]) => v.crews?.find((c) => c.who.length === who.length && holds(who, c))
/** Most things are for everyone, so the names wait until they are asked for. The groups stand beside it: one press for all who are in one. */
export function PeoplePicker({ label, value, onChange }: { label: string; value: Id[]; onChange: (ids: Id[]) => void }) {
  const { v, guest } = useTeam()
  const crews = v.crews ?? [], alone = value.filter((id) => !crews.some((c) => c.who.includes(id) && holds(value, c)))
  const [names, setNames] = useState(alone.length > 0)
  return (
    <Group label={label}>
      <Rows as="div" className="flex flex-wrap gap-2">
        <Chip key="all" data-row="all" on={!value.length} onClick={() => { onChange([]); setNames(false) }}>כל הצוות</Chip>
        {crews.map((c) => {
          const on = holds(value, c)
          return <Chip key={c.id} data-row={c.id} on={on} aria-label={`${c.name}, ${c.who.length === 1 ? 'אדם אחד' : `${c.who.length} אנשים`}`} onClick={() => onChange(on ? value.filter((id) => !c.who.includes(id)) : [...new Set([...value, ...c.who])])}>{c.name}<span className="tabular-nums opacity-70">{c.who.length}</span></Chip>
        })}
        <Chip key="some" data-row="some" on={alone.length > 0} aria-expanded={names} onClick={() => setNames(!names)}>אנשים מסוימים<Arrow open={names} /></Chip>
      </Rows>
      <Fold open={names}>
        <div className="flex flex-wrap gap-2 px-0.5 pt-3 pb-0.5">
          {v.members.map((m) => <Chip key={m.id} on={value.includes(m.id)} onClick={() => onChange(value.includes(m.id) ? value.filter((x) => x !== m.id) : [...value, m.id])}>{m.name}</Chip>)}
        </div>
      </Fold>
      <Fold open={names && v.members.some((m) => !inApp(m) && value.includes(m.id))}><p className="px-1 pt-2 text-[14px] opacity-70">מי שלא באפליקציה לא מקבל התראה.</p></Fold>
      <Fold open={!guest && names && alone.length > 0 && value.length > 1 && !crewOf(v, value)}><SaveCrew who={value} /></Fold>
    </Group>
  )
}
/** Whoever was just chosen one by one becomes a group, without leaving the form. (It is inside another form, so it is not one itself.) */
function SaveCrew({ who }: { who: Id[] }) {
  const { act } = useTeam()
  const [open, setOpen] = useState(false), [name, setName] = useState(''), [error, setError] = useState('')
  const { doing, start, reset } = useDoing()
  const save = async () => {
    if (!name.trim()) return setError('חסר שם לקבוצה')
    try { if (!(await start(() => act('crew.add', { name, who })))) return } catch (e) { return setError(messageOf(e)) }
    toast.success(`הקבוצה "${name.trim()}" נשמרה`)
    setError(''); setOpen(false); setName(''); reset()
  }
  return (
    <div className="pt-1">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="press flex min-h-11 items-center gap-1.5 rounded-full px-1 text-[15px] font-medium text-leaf">שמירה כקבוצה, לפעם הבאה<Arrow open={open} /></button>
      <Fold open={open}>
        <div className="flex items-end gap-2 px-0.5 pt-1 pb-0.5">
          <Input label="שם הקבוצה" value={name} maxLength={30} placeholder="למשל: נהגים" onChange={(e) => { setName(e.target.value); setError('') }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void save() } }} />
          <button type="button" onClick={() => void save()} className="press min-h-12 shrink-0 rounded-full bg-green px-5 text-[15px] font-semibold text-on"><Doings doing={doing} label="שמירה" done="נשמרה" /></button>
        </div>
        <Wrong error={error} doing={doing} className="[&_p]:px-1 [&_p]:pt-2" />
      </Fold>
    </div>
  )
}
export const Arrow = ({ open }: { open: boolean }) => <Icon icon={ArrowDown01Icon} size={18} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
/** What is not needed every time waits behind one button. */
export function More({ label, detail, start = false, className = '', children }: { label: string; detail?: string; start?: boolean; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(start)
  return (
    <div className={className}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="press flex min-h-12 w-full items-center justify-between gap-2 rounded-full px-1 text-start text-[16px] font-medium"><span className="min-w-0 flex-1">{label}{detail && <span className="block text-[14px] font-normal opacity-70">{detail}</span>}</span><span className="opacity-70"><Arrow open={open} /></span></button>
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
/** Its words in each state: what it does, a word when it takes long (with dots that move as what is waited for does, `kind`), and that it worked. */
export const Doings = ({ doing, icon, label, done, kind }: { doing: Doing; icon?: IconSvgElement; label: string; done: string; kind?: OrbKind }) => (
  <Swap id={doing === 'long' || doing === 'done' ? doing : label}>{doing === 'done' ? <><Tick size={20} />{done}</> : doing === 'long' ? <><Orb kind={kind} />רגע…</> : <>{icon && <Icon icon={icon} />}{label}</>}</Swap>
)
/** What went wrong. While it is tried again it stays in its place, only paler: nothing around it moves away and back. */
export const Wrong = ({ error, doing, className }: { error: string; doing: Doing; className: string }) => (
  <div role="alert" className={className}><Fold open={!!error}><p aria-hidden={!!doing} className={`text-[14px] font-medium text-alarm transition-opacity duration-200 ${doing ? 'opacity-40' : ''}`}>{error}</p></Fold></div>
)
/** A button that says in its own place that it worked (`done`), and after a moment is as it was. (Without that word: what it brings takes its place.) */
export function Do({ run, label, done, icon, onDone, className }: { run: () => Promise<unknown>; label: string; done?: string; icon?: IconSvgElement; onDone?: () => void; className: string }) {
  const { doing, start, reset } = useDoing()
  const press = async (button: Element) => {
    try { if (!(await start(run))) return } catch (e) { const words = messageOf(e); toast.error(words, { id: words }); return }
    if (!done) return
    ring(button)
    await wait(onDone ? 1100 : 1700)
    if (onDone) onDone(); else reset()
  }
  return <button type="button" onClick={(e) => void press(e.currentTarget)} className={`press flex min-h-12 items-center justify-center gap-2 rounded-full px-4 font-semibold ${className}`}><Doings doing={doing} icon={icon} label={label} done={done ?? label} /></button>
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
    {/* (It is put outside the page. What is on top of everything, Safari lays out again only if nothing it is in has a scale; the page has one while it stands back, and what changed in the pane then had no size.) */}
    <GlassDialog container={document.body} open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <GlassDialogContent className="sheet font-sans" {...PANE} initialFocus={touch ? () => pane.current : undefined}>
        <GlassDialogTitle ref={pane} tabIndex={-1} className="outline-none">{title}</GlassDialogTitle>
        {description && <GlassDialogDescription>{description}</GlassDialogDescription>}
        <SheetForm {...form} onClose={onClose}>{children}</SheetForm>
        <Beam />
        <Grows />
      </GlassDialogContent>
    </GlassDialog>
    </>
  )
}
/** The light that goes round a pane while the server is at work on it (styles.css). It is lit by `data-working` on what it lies in. */
export const Beam = () => <span aria-hidden className="beam"><i><b /></i><b /></span>
function SheetForm({ save, saveLabel = 'שמירה', closeLabel = save ? 'ביטול' : 'סגירה', done = 'נשמר', onSaved, onClose, children }: Save & { onClose: () => void; children?: ReactNode }) {
  const { doing, start } = useDoing()
  const [error, setError] = useState('')
  const here = useRef(true), form = useRef<HTMLFormElement>(null)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  useEffect(() => { form.current?.closest('.sheet')?.toggleAttribute('data-working', doing === 'long') }, [doing])
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!save) return
    const form = e.currentTarget, data = new FormData(form)
    const added: { id?: Id } = {}
    try { if (!(await start(async () => { added.id = (await save(data)) ?? undefined }))) return } catch (err) { setError(messageOf(err)); return }
    setError('')
    ring(form.querySelector('[type=submit]'))
    if (added.id) landOn(form, added.id)
    await wait(600)
    // (Whoever closed it meanwhile may already be in another one.)
    if (here.current) onClose()
    onSaved?.(added.id)
  }
  return (
    <form ref={form} onSubmit={submit} className="flex min-h-0 flex-col">
      <div className="tidy-scroll -mx-2 min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain px-2 pb-1"><Rows as="div" className="flex flex-col gap-4">{children}</Rows></div>
      <Wrong error={error} doing={doing} className="[&_p]:pt-3" />
      {/* (The row of the kit's own GlassDialogFooter, whose buttons come and go.) */}
      <Rows as="div" className="-mx-2 mt-2.5 flex flex-wrap-reverse gap-2.5 px-2 pb-1 *:grow *:basis-[calc(50%-5px)]">
        <GlassDialogClose key={save ? 'one of two' : 'alone'} data-row="close">{closeLabel}</GlassDialogClose>
        {save && <GlassDialogClose type="submit" variant="solid" data-row="save" disabled={doing === 'long'} className="gap-1.5 bg-green! text-on! disabled:opacity-60"><Doings doing={doing} label={saveLabel} done={done} /></GlassDialogClose>}
      </Rows>
    </form>
  )
}

/**
 * Asks before what cannot be taken back. One dialog for the whole app: the row or table that asked may be
 * gone by the time it closes, and the dialog must still leave in its own time.
 */
/** `calm`: nothing is lost by it. */
type Question = { title: string; body: string; yes: string; run: () => void; calm?: true }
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
          <GlassDialogDescription className="whitespace-pre-line">{q?.body}</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>ביטול</GlassDialogClose>
            <GlassDialogClose variant={q?.calm ? undefined : 'destructive'} onClick={() => { q?.run() }}>{q?.yes}</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </Ask.Provider>
  )
}

// ---------- Layout ----------

/** How much of `count` is behind, as thin lines: `at` of them have gone by. */
export function Ticks({ count, at, label, className = '' }: { count: number; at: number; label: string; className?: string }) {
  const gone = Math.max(0, Math.min(count, at))
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((gone / count) * 100)} className={`ticks ${className}`}>
      {Array.from({ length: count }, (_, i) => <i key={i} data-on={i === gone ? 'now' : i < gone ? '' : undefined} style={{ '--near': i / Math.max(1, gone) } as CSSProperties} />)}
    </div>
  )
}
/** A length of time as a large number, and what it counts. */
export const clockOf = (minutes: number): [string, string] => (minutes < 60 ? [String(minutes), 'דק׳'] : [`${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`, 'שע׳'])

/** The name of a screen. (On one that is open over another it stands beside the way back: `.screen .heading` in the styles.) */
export function Heading({ title, detail, children }: { title: string; detail?: ReactNode; children?: ReactNode }) {
  return (
    <div className="heading flex min-h-12 items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[28px] leading-[1.15] font-semibold tracking-tight break-words">{title}</h2>
        {detail && <p className="mt-1 text-[16px] leading-snug text-soft">{detail}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}
/** Out of the page that a link opened, to the app itself. (A screen inside the app has its own way back: screen.tsx.) */
export const Back = ({ to, onClick }: { to: string; onClick: () => void }) => <button type="button" onClick={onClick} className="press -ms-2 flex min-h-11 items-center gap-1 rounded-full pe-3 ps-1 text-[16px] font-medium text-leaf"><Icon icon={ArrowRight01Icon} />{to}</button>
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

// The page scrolls in a box of its own, never the document (see `.shell` in the styles).
const page = thePage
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

/**
 * What has just been ticked stays where it is for a moment, to see the tick. Then it goes to the others. `hold` is told
 * how it was before the press, and with `on` it stays for as long as it is worked on, until it is told again without.
 */
export function useHeld() {
  const [held, setHeld] = useState<Record<Id, boolean>>({})
  const timers = useRef(new Map<Id, number>())
  const hold = (id: Id, was: boolean, on = false) => {
    setHeld((all) => ({ ...all, [id]: all[id] ?? was }))
    clearTimeout(timers.current.get(id))
    if (!on) timers.current.set(id, window.setTimeout(() => setHeld(({ [id]: _, ...rest }) => rest), 700))
  }
  return { held, hold }
}
/** What is over, under its number until it is asked for. */
export const DoneFold = ({ label, any, open, toggle, foot, children }: { label: string; any: boolean; open: boolean; toggle: (open: boolean) => void; foot?: string; children: ReactNode }) => (
  <Fold open={any}>
    <section>
      <button type="button" aria-expanded={open} onClick={() => toggle(!open)} className="press flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-soft">
        <Swap>{label}</Swap><Arrow open={open} />
      </button>
      <Fold open={open}><Rows className="panel mt-2 overflow-hidden py-1">{children}</Rows>{foot && <p className="px-4 pt-2 text-[14px] text-soft">{foot}</p>}</Fold>
    </section>
  </Fold>
)

/** Marks a row the person came for (from search or a notification) and brings it into view. */
export function useFound(focus: string | null) {
  useLayoutEffect(() => {
    if (!focus) return
    let id = 0
    const look = () => {
      const box = page(), row = box?.querySelector<HTMLElement>(`[data-row="${CSS.escape(focus)}"]`)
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
