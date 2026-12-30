// The way to the rank: three stripes that fill from the bottom as the course goes by, the days that are left, and its
// weeks, each with what was done in it and whether its weekend is at home. The ממ״ש writes them; everyone sees them.
import { ArrowLeft01Icon, Certificate01Icon, Home01Icon, Moon02Icon } from '@hugeicons/core-free-icons'
import { useId, useState } from 'react'
import { addDays, daysBetween, lastDay, roadOf, STRIPES, stripeDay, weekDay, weekEnd, weekOf, type RoadWeek, type State } from '../../shared/core.ts'
import { readRoad } from '../../shared/read-road.ts'
import { Swap, Tick } from './motion'
import { daysLeft, leftIn, quip, short, weekend } from './road-words'
import { Fold, Rows } from './settle'
import { useClock, useTeam } from './team'
import { Back, Chip, Group, Heading, Icon, Input, Sheet, TextArea, Ticks, Toggle, type BackTo } from './ui'

export const ROAD = 'road'

// ---------- The stripes ----------

// The badge as it is sewn on the sleeve: a dark blue patch that leans, and on it three slanted stripes of light cloth with
// blue threads. It is the same for every team. A place on it is said along its upper edge and down its side, each from 0 to 1.
const WIDE = 320, HIGH = 292, RISE = 88, LEAN = 23
const on = (along: number, down: number) => [LEAN * (1 - down) + (WIDE - LEAN) * along, RISE * (1 - along) + (HIGH - RISE) * down] as const
const SIDE = 0.08, THICK = 0.22, tops = Array.from({ length: STRIPES }, (_, i) => 0.09 + 0.3 * i)
const line = (points: (readonly [number, number])[]) => `M${points.map((p) => p.map((x) => x.toFixed(1)).join(' ')).join('L')}`
const piece = (from: number, to: number, top: number, end: number) => `${line([on(from, top), on(to, top), on(to, end), on(from, end)])}Z`
const PATCH = piece(0, 1, 0, 1), BARS = tops.map((t) => piece(SIDE, 1 - SIDE, t, t + THICK)).join(''), CLOTH = tops.map((t) => piece(SIDE + 0.011, 1 - SIDE - 0.011, t + 0.02, t + THICK - 0.02)).join('')
/** What fills them, from its slanted upper edge down; `THREADS` are in it, and move with it. */
const FILL = piece(-0.1, 1.1, 0, 2), THREADS = Array.from({ length: 48 }, (_, i) => line([on(i / 47, 0), on(i / 47, 1.4)])).join('')
/** How far down that edge stands: a stripe is a third, and the room between two of them is nothing. */
function levelOf(part: number) {
  const full = Math.min(STRIPES, Math.floor(part * STRIPES + 1e-9))
  return ((full === STRIPES ? tops[0]! : tops[STRIPES - 1 - full]! + THICK * (1 - (part * STRIPES - full))) * (HIGH - RISE + (RISE * LEAN) / (WIDE - LEAN)))
}
/** `fine`: large enough for its threads, and it fills as it comes in. */
export function Stripes({ part, fine, className }: { part: number; fine?: boolean; className: string }) {
  const id = useId(), move = { className: `stripes ${fine ? 'stripes-rise' : ''}`, style: { transform: `translateY(${levelOf(part).toFixed(1)}px)` } }
  return (
    <svg aria-hidden viewBox={`0 0 ${WIDE} ${HIGH}`} className={`shrink-0 overflow-visible ${className}`}>
      <defs><clipPath id={`${id}b`}><path d={BARS} /></clipPath>{fine && <clipPath id={`${id}c`}><path d={CLOTH} /></clipPath>}</defs>
      <path d={PATCH} fill="#1f2a40" stroke="currentColor" strokeOpacity="0.26" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke" />
      <path d={BARS} fill="#fff" fillOpacity="0.1" stroke="#c3cad9" strokeOpacity="0.3" strokeWidth={fine ? 1.5 : 3} />
      <g clipPath={`url(#${id}b)`}><path d={FILL} fill={fine ? '#d3dae8' : '#a9c3e8'} {...move} /></g>
      {fine && <g clipPath={`url(#${id}c)`}><g {...move}><path d={FILL} fill="#b9d0f0" /><path d={THREADS} stroke="#3f6db0" strokeWidth="2.9" /></g></g>}
    </svg>
  )
}

// ---------- What is left ----------

/** The days that are left as a large number, or in words where there is nothing to count. */
function Left({ big, under }: { big: string; under?: string }) {
  const { v } = useTeam(), { date: today } = useClock(), days = daysLeft(v.team, today)
  const more = under && <span className="block text-[15px] leading-snug text-soft"><Swap>{under}</Swap></span>
  if (!days) return <span className="block"><span className="block text-[26px] leading-tight font-semibold tracking-tight"><Swap>{leftIn(v.team, today)}</Swap></span>{more}</span>
  return <span className={`flex gap-2.5 ${under ? 'items-center' : 'items-baseline'}`}><span className={`figure ${big}`}><Swap>{String(days[0])}</Swap></span><span className="min-w-0"><span className="block text-[17px] leading-snug font-semibold">{days[1]}</span>{more}</span></span>
}
/** The whole course: a line for each of its days, or in a long one for every two or three. */
function Days({ className }: { className?: string }) {
  const { v } = useTeam(), { date: today } = useClock(), { all, gone } = roadOf(v.team, today), each = Math.ceil(all / 80)
  return <Ticks count={Math.ceil(all / each)} at={Math.floor(gone / each)} label="כמה עבר מהקורס" className={`text-leaf ${className ?? ''}`} />
}

// ---------- On the home screen ----------

export function RoadCard({ onOpen }: { onOpen: () => void }) {
  const { v } = useTeam(), { date: today } = useClock()
  const out = weekend(v, today)
  return (
    <button type="button" onClick={onOpen} aria-label={`הדרך לסמל: ${leftIn(v.team, today)}`} className="panel press w-full p-4 text-start">
      <span className="flex items-center gap-4">
        <span className="min-w-0 flex-1"><Left big="text-[56px]" under={out?.now} /></span>
        <Stripes part={roadOf(v.team, today).part} className="w-16" />
      </span>
      <Days className="mt-3.5" />
      <span className="mt-2.5 block text-[14px] leading-snug text-soft"><Swap>{quip(v.team, today)}</Swap></span>
    </button>
  )
}

// ---------- The screen ----------

const NUMBER = ['ראשון', 'שני', 'שלישי']
export function RoadPage({ back }: { back: BackTo }) {
  const { v, manager } = useTeam(), { date: today } = useClock()
  const { team, road } = v
  const [pane, setPane] = useState<{ week: number; key: number }>({ week: 0, key: 0 }), [open, setOpen] = useState<'week' | 'plan' | null>(null)
  const edit = (week: number) => { setPane({ week, key: Date.now() }); setOpen(week ? 'week' : 'plan') }
  const { part, week, all, gone } = roadOf(team, today), out = weekend(v, today)
  const sheets = manager && pane.key > 0 && (pane.week
    ? <WeekSheet key={pane.key} n={pane.week} open={open === 'week'} onClose={() => setOpen(null)} />
    : <PlanSheet key={pane.key} open={open === 'plan'} onClose={() => setOpen(null)} />)
  if (!road) return (
    <div className="flex flex-col gap-5">
      <div><Back to={back.to} onClick={back.run} /><Heading title="הדרך לסמל" /></div>
      <div className="panel flex flex-col items-center px-6 py-8 text-center">
        <Stripes part={0} fine className="w-28" />
        <p className="mt-6 text-[18px] font-semibold">{manager ? 'מד שמתמלא עד סוף הקורס' : 'עוד לא הוגדר'}</p>
        <p className="mt-1 max-w-76 text-[15px] text-soft">{manager ? 'כל שליש קורס ממלא פס אחד, וכולם מקבלים על זה התראה. כאן יהיו גם הימים שנשארו, מה הסמכתם בכל שבוע ומתי יוצאים.' : 'הממ״ש עוד לא הכניס את תאריכי הקורס.'}</p>
        {manager && <button type="button" onClick={() => edit(0)} className="press mt-5 min-h-12 rounded-full bg-green px-6 text-[17px] font-semibold text-on">הגדרת הקורס</button>}
      </div>
      {sheets}
    </div>
  )
  const weeks = road.weeks.slice(0, team.weeks), sure = weeks.filter((w) => w.sure).length, bare = !weeks.some((w) => w.name || w.home !== undefined)
  return (
    <div className="flex flex-col gap-5">
      <div>
        <Back to={back.to} onClick={back.run} />
        <Heading title="הדרך לסמל" detail={week < 1 ? 'לפני הקורס' : week > team.weeks ? 'אחרי הקורס' : `שבוע ${week} מתוך ${team.weeks}`}>
          {manager && <button type="button" onClick={() => edit(0)} className="press min-h-11 rounded-full bg-tint px-4 font-semibold text-leaf">עריכה</button>}
        </Heading>
      </div>

      <section aria-label="המד" className="panel overflow-hidden">
        <div className="flex items-start gap-4 px-5 pt-6 [--w:min(176px,40vw)]">
          <Stripes part={part} fine className="w-(--w)" />
          {/* (Each word stands at the end of its stripe, with the day on which it is full, and gets smaller with it.) */}
          <ol className="flex min-w-0 flex-1 flex-col-reverse pt-[calc(var(--w)*0.32)]">
            {NUMBER.map((name, i) => {
              const full = part >= (i + 1) / STRIPES - 1e-9
              return <li key={name} className={`flex h-[calc(var(--w)*0.191)] items-start text-[15px] leading-[calc(var(--w)*0.14)] whitespace-nowrap ${full ? 'font-semibold text-leaf' : 'text-soft'}`}><span className="flex items-center gap-1">{full && <Tick size={16} />}פס {name}<span className="ps-1 tabular-nums">{short(stripeDay(team, i + 1))}</span></span></li>
            })}
          </ol>
        </div>
        <div className="px-5 pt-4 pb-5">
          <p><Left big="text-[84px]" /></p>
          <p className="mt-2 text-[17px] leading-snug">{quip(team, today)}</p>
          <Days className="mt-5" />
          <p className="mt-2.5 text-[14px] text-soft tabular-nums">{gone < 0 ? `היום הראשון: ${short(team.courseStart)}` : `${Math.floor(part * 100)}% מהקורס מאחורינו, ${Math.min(gone, all)} ימים מתוך ${all}`}</p>
        </div>
        <Fold open={!!out}>
          <div className="flex min-h-14 items-center gap-3 border-t border-line px-5 py-3">
            <Icon icon={out?.home === false ? Moon02Icon : Home01Icon} className="text-leaf" />
            <p className="min-w-0 flex-1"><span className="text-[17px] font-semibold">{out?.now}</span>{out?.next && <span className="text-[15px] text-soft">. {out.next}</span>}</p>
          </div>
        </Fold>
        {/* (Set with its dates alone, it has nothing to say of the weeks yet.) */}
        <Fold open={manager && bare}>
          <button type="button" onClick={() => edit(0)} className="press flex min-h-14 w-full items-center gap-3 border-t border-line px-5 py-3 text-start">
            <span className="min-w-0 flex-1"><span className="block text-[17px] font-semibold text-leaf">להוסיף שמות ומתי יוצאים</span><span className="block text-[15px] text-soft">מדביקים את כל הרשימה פעם אחת</span></span>
            <Icon icon={ArrowLeft01Icon} size={20} className="text-soft" />
          </button>
        </Fold>
      </section>

      <section aria-label="השבועות">
        <h3 className="px-1 pb-2 text-[17px] font-semibold">השבועות {sure > 0 && <span className="font-normal text-soft">{sure === 1 ? 'אחד הוסמך' : `${sure} הוסמכו`}</span>}</h3>
        <Rows as="ol" className="panel overflow-hidden">
          {Array.from({ length: team.weeks }, (_, i) => <WeekRow key={i} n={i + 1} now={week} team={team} w={road.weeks[i] ?? {}} onEdit={manager ? () => edit(i + 1) : undefined} />)}
        </Rows>
        {manager && <p className="px-4 pt-2 text-[14px] text-soft">לוחצים על שבוע כדי לרשום מה עשיתם ומה הסמכתם.</p>}
      </section>
      {sheets}
    </div>
  )
}

/** From its first day to its last. (The last week ends with the course.) */
const spanOf = (t: State['team'], n: number) => `${short(weekDay(t, n))}–${short(n === t.weeks ? lastDay(t) : weekEnd(t, n))}`
function WeekRow({ n, now, team, w, onEdit }: { n: number; now: number; team: State['team']; w: RoadWeek; onEdit?: () => void }) {
  const over = n < now, here = n === now
  const inside = (
    <>
      <span aria-hidden className={`grid size-9 shrink-0 place-items-center self-start rounded-full text-[16px] font-semibold tabular-nums ${over ? 'bg-green text-on' : here ? 'text-leaf ring-2 ring-green ring-inset' : 'bg-current/8 text-soft'}`}>{over ? <Tick size={18} /> : n}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-snug font-semibold break-words"><Swap>{w.name ?? `שבוע ${n}`}</Swap></span>
        <span className="block text-[14px] text-soft tabular-nums">{here ? <span className="font-semibold text-leaf">עכשיו · </span> : w.name && `שבוע ${n} · `}{spanOf(team, n)}</span>
        {(w.sure || w.got) && <span className="mt-1 block text-[15px] leading-snug break-words whitespace-pre-line">{w.sure && <span className="inline-flex items-center gap-1 pe-1.5 align-bottom font-semibold text-leaf"><Icon icon={Certificate01Icon} size={16} />הוסמך</span>}{w.got}</span>}
      </span>
      {w.home !== undefined && <span className={`shrink-0 self-start rounded-full px-3 py-1.5 text-[14px] leading-tight font-medium ${w.home ? 'bg-tint text-leaf' : 'bg-current/8 text-soft'}`}>{over ? (w.home ? 'יצאנו' : 'סגרנו') : w.home ? 'יוצאים' : 'סוגרים'}</span>}
    </>
  )
  return (
    <li data-row={`week-${n}`} aria-current={here ? 'step' : undefined} className="border-t border-line first:border-t-0">
      {onEdit ? <button type="button" onClick={onEdit} className="press flex min-h-16 w-full items-center gap-3 px-4 py-3 text-start">{inside}</button> : <div className="flex min-h-16 items-center gap-3 px-4 py-3">{inside}</div>}
    </li>
  )
}

function WeekSheet({ n, open, onClose }: { n: number; open: boolean; onClose: () => void }) {
  const { v, act } = useTeam(), { date: today } = useClock()
  const w = v.road?.weeks[n - 1] ?? {}, been = n <= roadOf(v.team, today).week
  const [home, setHome] = useState(w.home), [sure, setSure] = useState(!!w.sure)
  const choice = (label: string, value: boolean) => <Chip on={home === value} onClick={() => setHome(home === value ? undefined : value)}>{label}</Chip>
  return (
    <Sheet open={open} onClose={onClose} title={`שבוע ${n}`} description={spanOf(v.team, n)} save={(f) => act('road.week', { week: n, name: f.get('name'), home, sure, got: f.get('got') })}>
      <Input label="שם השבוע" name="name" defaultValue={w.name} maxLength={40} placeholder="לדוגמה: שבוע שטח" />
      <Group label="סוף השבוע"><div className="flex flex-wrap gap-2">{choice('יוצאים', true)}{choice('סוגרים', false)}</div></Group>
      {(been || sure) && <Toggle label="הסמכנו את השבוע הזה" on={sure} set={setSure} />}
      <TextArea label={been ? 'מה עשינו ומה הסמכנו' : 'מה מתוכנן'} name="got" defaultValue={w.got} maxLength={300} />
    </Sheet>
  )
}

// ---------- The dates ----------

const isDay = (x: string) => /^\d{4}-\d{2}-\d{2}$/.test(x) && Number(x.slice(0, 4)) > 2000
const isCount = (x: string) => /^\d{1,2}$/.test(x) && Number(x) >= 1 && Number(x) <= 52
/** The dates of the course as they are being written. The last day goes with the others until it is written itself. */
export function useDates(team: State['team']) {
  const [d, setD] = useState({ start: team.courseStart, weeks: String(team.weeks), end: lastDay(team) })
  const [good, setGood] = useState<{ courseStart: string; weeks: number }>(team)
  const set = (next: Partial<typeof d>) => {
    const to = { ...d, ...next }
    if (isDay(to.start) && isCount(to.weeks)) {
      const dates = { courseStart: to.start, weeks: Number(to.weeks) }
      if (next.end === undefined && (dates.courseStart !== good.courseStart || dates.weeks !== good.weeks)) {
        // As far into the last week as it was. (The usual day stays the usual one, and one that was not in the last week was a slip.)
        const before = isDay(d.end) && d.end !== lastDay({ courseStart: good.courseStart, weeks: good.weeks }) ? daysBetween(d.end, weekEnd(good, good.weeks)) : -1
        to.end = before >= 0 && before < 7 ? addDays(weekEnd(dates, dates.weeks), -before) : lastDay(dates)
      }
      setGood({ courseStart: dates.courseStart, weeks: dates.weeks })
    }
    setD(to)
  }
  return { ...d, set, ready: { ...good, ...(isDay(d.end) && { end: d.end }) }, sent: { courseStart: d.start, weeks: Number(d.weeks), end: d.end } }
}
export function CourseDates({ dates: d }: { dates: ReturnType<typeof useDates> }) {
  const { date: today } = useClock(), { week, left } = roadOf(d.ready, today)
  return (
    <>
      <div className="flex gap-3">
        <Input label="היום הראשון" type="date" value={d.start} onChange={(e) => d.set({ start: e.target.value })} required />
        <Input label="היום האחרון" type="date" value={d.end} onChange={(e) => d.set({ end: e.target.value })} required />
      </div>
      <Input label="כמה שבועות" type="number" inputMode="numeric" min={1} max={52} value={d.weeks} onChange={(e) => d.set({ weeks: e.target.value })} required />
      <p className="px-1 text-[15px] opacity-80">{week < 1 ? 'לפי זה הקורס עוד לא התחיל.' : week > d.ready.weeks ? 'לפי זה הקורס כבר נגמר.' : `לפי זה עכשיו שבוע ${week} מתוך ${d.ready.weeks}, ונשארו ${left} ימים.`}</p>
    </>
  )
}

/** The whole course at once: its dates, and the names and the weekends out of a message. */
function PlanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { v, act } = useTeam(), { date: today } = useClock()
  const dates = useDates(v.team)
  const [words, setWords] = useState(''), found = words.trim() ? readRoad(words, today) : null
  const paste = (text: string) => {
    setWords(text)
    const f = readRoad(text, today), weeks = Number(dates.weeks) || 1
    if (!f) return
    // (Part of a list does not make the course shorter, once it has been set.)
    const count = f.count === undefined ? Math.max(weeks, f.list.length) : f.said || !v.road ? f.count : Math.max(weeks, f.count)
    // (When it only says which week it is now, and by the first day it is that one already, the day stays.)
    const known = f.now !== undefined && isDay(dates.start) && dates.start <= today && weekOf({ courseStart: dates.start, weeks: count }, today) === f.now
    dates.set({ weeks: String(count), ...(f.start && !known && { start: f.start }), ...(f.end && { end: f.end }) })
  }
  const names = found?.list.filter((w) => w.name).length ?? 0, ends = found?.list.filter((w) => w.home !== undefined).length ?? 0
  return (
    <Sheet open={open} onClose={onClose} title={v.road ? 'עריכת הקורס' : 'הגדרת הקורס'} save={async () => { if (words.trim() && !found) throw new Error('אפשר לתקן את הטקסט, או למחוק אותו ולשמור רק תאריכים.'); return act('road.set', { ...dates.sent, list: found?.list ?? [] }) }}>
      <div>
        <TextArea label="הדבקה של רשימת השבועות" value={words} onChange={(e) => paste(e.target.value)} maxLength={4000} placeholder={'שבוע ראשון: פתיחה, סוגרים\nשבוע שני: שטח, יוצאים'} tall />
        <Fold open={!!words.trim()}>
          <p role="status" className={`flex items-center gap-1.5 px-1 pt-2 text-[15px] font-medium ${found ? 'text-leaf' : 'text-alarm'}`}>
            {found && <Tick size={16} />}<Swap>{!found ? 'לא נמצאו כאן שבועות' : [names && (names === 1 ? 'שם אחד' : `${names} שמות`), ends && (ends === 1 ? 'סוף שבוע אחד' : `${ends} סופי שבוע`)].filter(Boolean).join(' ו־') || 'נמצאו תאריכים'}</Swap>
          </p>
        </Fold>
        <p className="px-1 pt-2 text-[14px] opacity-70">שמות, ומתי יוצאים וסוגרים. מה שכבר רשום ולא מופיע כאן נשאר.</p>
      </div>
      <CourseDates dates={dates} />
    </Sheet>
  )
}
