import { Add01Icon, ArrowLeft01Icon, ArrowRight01Icon, Cancel01Icon, Delete02Icon, Location01Icon, NoteAddIcon, NoteEditIcon, MoreHorizontalIcon, WhatsappIcon } from '@hugeicons/core-free-icons'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { GlassButton } from '@/components/liquid-glass'
import { GlassMenu, GlassMenuContent, GlassMenuItem, GlassMenuTrigger } from '@/components/liquid-glass/glass-menu'
import { toast } from '@/components/liquid-glass/glass-toast'
import { addDays, dayEvents, endOf, minutesOf, noEnd, nowAndNext, optionsOf, overAt, sunday, timeOf, weekEnd, type Event, type Id } from '../../shared/core.ts'
import { dayFor, meets, readDay, settle, type Draft } from '../../shared/read-day.ts'
import { unsaved } from './fresh'
import { calm, Swap, useTurned } from './motion'
import { useNews } from './news'
import { Fold, Rows } from './settle'
import { useClock, useTeam } from './team'
import { Arrow, Body, Chip, clockOf, dayLetter, dayName, Empty, firstLine, Group, Heading, Icon, Input, longDay, Mark, Sheet, span, TextArea, Ticks, useConfirm, useFound } from './ui'

/** Its hours in words, or the one hour of what has no end. */
const hours = (e: Pick<Event, 'start' | 'end'>, to = ' עד ') => (noEnd(e) ? e.start : `${e.start}${to}${e.end}`)

/** `onUpdates`: to the updates, or to one of them. `onMemo`: to what the ממ״ש keeps for themselves. */
export function Schedule({ day, setDay, focus, onUpdates }: { day: string; setDay: (day: string) => void; focus: string | null; onUpdates: (id?: Id) => void }) {
  const { v, manager, tryAct } = useTeam()
  const { updates } = useNews()
  const ask = useConfirm()
  const clock = useClock()
  const today = clock.date
  const events = dayEvents(v.events, day), note = v.notes?.[day] ?? ''
  /** Turns this person took on this day, until they are over. */
  const turns = updates.filter((p) => p.one && p.day === day && p.mine !== undefined && p.mine >= (p.turn ?? 0))
  const current = nowAndNext(v.events, today, clock.minutes)
  const [form, setForm] = useState<{ event: Event | null; key: number } | null>(null)
  const [open, setOpen] = useState<'form' | 'look' | 'day' | 'note' | 'clear' | null>(null)
  const [builder, setBuilder] = useState(0)
  const [way, setWay] = useState<Way>('paste')
  const [noting, setNoting] = useState(0)
  const turned = useTurned(day)
  // What is over today makes way for what is still ahead. (Whoever came for one of those finds it open.)
  const over = day === today ? events.filter((e) => overAt(e, events) <= clock.minutes) : [], folds = over.length > 1 && over.length < events.length
  const [earlier, setEarlier] = useState<{ open: boolean; focus: string | null } | null>(null)
  const unfolded = earlier?.focus === focus ? earlier.open : over.some((e) => e.id === focus)
  useFound(focus)

  const edit = (event: Event | null) => { setForm({ event, key: Date.now() }); setOpen(manager ? 'form' : 'look') }
  const startDay = (by?: Way) => { if (by) setWay(by); setBuilder((n) => n || 1); setOpen('day') }
  const editNote = () => { setNoting((n) => n + 1); setOpen('note') }
  /** What a day holds, or with no day everything. */
  const held = (date?: string) => {
    const gone = date ? events : v.events, notes = Object.entries(v.notes ?? {}).filter(([d]) => !date || d === date)
    const days = new Set([...gone.map((e) => e.date), ...notes.map(([d]) => d)]).size
    return { gone, notes, days, any: days > 0, count: !gone.length ? 'רק דגשים' : gone.length === 1 ? 'פעילות אחת' : `${gone.length} פעילויות` }
  }
  const here = held(day), all = held(), elsewhere = all.days > Number(here.any)
  /** What was there can be put back from the toast. */
  const clear = async (date?: string) => {
    const { gone, notes } = held(date)
    const restore = async () => {
      // In parts: one message to the server has a limit.
      for (let i = 0; i < gone.length; i += 40) if (!(await tryAct('event.restore', { list: gone.slice(i, i + 40).map(({ id: _, ...e }) => e) }))) return
      for (let i = 0; i < notes.length; i += 10) if (!(await tryAct('event.restore', { list: [], notes: Object.fromEntries(notes.slice(i, i + 10)) }))) return
      toast.success('הלוז חזר')
    }
    if (await tryAct('event.clear', { date })) toast.success(date ? 'הלוז של היום הזה נמחק' : 'כל הלוז נמחק', { action: { label: 'ביטול', onAction: () => void restore() } })
  }
  const askClear = (date?: string) => {
    const { count, days } = held(date)
    ask({
      title: date ? `למחוק את הלוז של ${longDay(date)}?` : 'למחוק את כל הלוז?', yes: 'מחיקה',
      body: `יימחקו: ${count}${date || days === 1 ? '' : `, מ־${days} ימים, כולל ימים שעברו`}. זה יימחק אצל כל הצוות.`,
      run: () => void clear(date),
    })
  }
  const share = `https://wa.me/?text=${encodeURIComponent(`*לוז ${v.team.name} · ${longDay(day)}*\n${events.map((e) => `${hours(e, '–')} ${e.title}${e.place ? ` (${e.place})` : ''}${e.note ? `\n${e.note}` : ''}`).join('\n')}${note ? `\n\n*דגשים*\n${note}` : ''}`)}`

  return (
    <>
    <div className="flex flex-col gap-5">
      <Days day={day} today={today} setDay={setDay} />
      <Heading title={dayName(day, today)} detail={longDay(day)}>
        {manager ? (
          <GlassMenu>
            <GlassMenuTrigger aria-label="עוד פעולות ללוז" className="w-12 px-0"><Icon icon={MoreHorizontalIcon} /></GlassMenuTrigger>
            <GlassMenuContent align="end">
              <GlassMenuItem className="menu-row" onSelect={() => startDay()}><Icon icon={NoteAddIcon} size={18} />הכנסת לוז שלם</GlassMenuItem>
              <GlassMenuItem className="menu-row" onSelect={editNote}><Icon icon={NoteEditIcon} size={18} />דגשים ליום</GlassMenuItem>
              {events.length > 0 && <GlassMenuItem className="menu-row" onSelect={() => { location.href = share }}><Icon icon={WhatsappIcon} size={18} />שליחה בווצאפ</GlassMenuItem>}
              {all.any && <GlassMenuItem className="menu-row" destructive onSelect={() => (here.any && elsewhere ? setOpen('clear') : askClear(here.any ? day : undefined))}><Icon icon={Delete02Icon} size={18} />מחיקה…</GlassMenuItem>}
            </GlassMenuContent>
          </GlassMenu>
        ) : events.length > 0 && <GlassButton size="lg" aria-label="שליחת הלוז בווצאפ" icon={<Icon icon={WhatsappIcon} />} iconPosition="start" onClick={() => { location.href = share }}>שליחה</GlassButton>}
        {manager && <GlassButton size="lg" material="tinted" className="bg-green text-on" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={() => edit(null)}>פעילות</GlassButton>}
      </Heading>

      <Rows as="ol" key={day} className={`${turned} panel overflow-hidden py-2`}>
        {turns.map((p) => (
          <li key={p.id} data-row={`turn-${p.id}`} className="px-2 pb-1.5">
            <button type="button" onClick={() => onUpdates(p.id)} className="press flex min-h-14 w-full items-center gap-3 rounded-[18px] bg-tint px-3.5 py-2.5 text-start">
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-leaf">התור שלך</span>
                <span className="block text-[16px] leading-snug break-words"><span className="font-semibold tabular-nums">{optionsOf(p)[p.mine!]}</span> {firstLine(p.text, 60)}</span>
              </span>
              <Icon icon={ArrowLeft01Icon} size={18} className="text-leaf" />
            </button>
          </li>
        ))}
        {note && (
          <li data-row="note" className="px-2 pb-1.5">
            <section data-grows="" aria-label="דגשים ליום" className="flex flex-col rounded-[18px] bg-tint px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[14px] font-semibold text-leaf">דגשים</h3>
                {manager && <button type="button" onClick={editNote} className="press -my-2 -me-2 min-h-11 rounded-full px-2 text-[14px] font-medium text-leaf">עריכה</button>}
              </div>
              <Body text={note} className="mt-0.5 text-[16px]" />
            </section>
          </li>
        )}
        {folds && (
          <li data-row="earlier">
            <button type="button" aria-expanded={unfolded} onClick={() => setEarlier({ open: !unfolded, focus })} className="press flex min-h-12 w-full items-center gap-1.5 px-4 text-start text-[15px] font-semibold text-soft"><Swap>{`הסתיימו (${over.length})`}</Swap><Arrow open={unfolded} /></button>
          </li>
        )}
        {events.map((e) => {
          if (folds && !unfolded && over.includes(e)) return null
          const isNow = current.now?.id === e.id
          const past = day < today || (day === today && overAt(e, events) <= clock.minutes)
          return (
            <li key={e.id} data-row={e.id}>
              <button type="button" onClick={() => edit(e)} className={`press grid w-full grid-cols-[52px_minmax(0,1fr)] gap-3 px-4 py-3 text-start ${isNow ? 'bg-tint' : ''}`}>
                <span className={`tabular-nums ${past ? 'text-soft' : ''}`}>
                  <span className="block text-[16px] font-semibold"><Swap>{e.start}</Swap></span>
                  {!noEnd(e) && <span className="block text-[14px] text-soft"><Swap>{e.end}</Swap></span>}
                </span>
                <span className={`min-w-0 border-s-[3px] ps-3 ${isNow ? 'border-green' : past ? 'border-line' : 'border-green/35'}`}>
                  <span className={`block text-[17px] leading-snug font-semibold break-words ${past ? 'text-soft' : ''}`}><span data-same="title">{e.title}</span></span>
                  {e.place && <span className="mt-0.5 flex items-center gap-1 text-[14px] text-soft"><Icon icon={Location01Icon} size={14} />{e.place}</span>}
                  {e.note && <span className="mt-0.5 block text-[14px] break-words whitespace-pre-line text-soft">{e.note}</span>}
                  {isNow && <span className="mt-1 block text-[14px] font-semibold text-leaf"><Swap>{noEnd(e) ? 'עכשיו' : `עכשיו, נשארו ${span(current.left)}`}</Swap></span>}
                </span>
              </button>
            </li>
          )
        })}
        {!events.length && (
          <li data-row="empty">
            <Empty bare title="אין עדיין לוז ליום הזה" body={manager ? 'מכניסים את כל הלוז בבת אחת, ואחר כך אפשר לשנות כל פעילות בנפרד.' : 'הממ״ש עוד לא הכניס פעילויות. כשיהיה עדכון תגיע התראה.'}>
              {manager && <GlassButton size="lg" material="tinted" className="bg-green text-on" onClick={() => startDay()}>הכנסת כל הלוז</GlassButton>}
              {manager && v.events.length > 0 && <button type="button" onClick={() => startDay('copy')} className="press min-h-11 rounded-full px-4 text-[15px] font-medium text-leaf">העתקה מיום אחר</button>}
            </Empty>
          </li>
        )}
      </Rows>

      {form && <EventForm key={form.key} open={open === 'form'} onClose={() => setOpen(null)} event={form.event} day={day} last={events[events.length - 1]} />}
      {form?.event && (
        <Sheet open={open === 'look'} onClose={() => setOpen(null)} title={<span data-same="title">{form.event.title}</span>} description={`${hours(form.event)}${form.event.place ? ` · ${form.event.place}` : ''}`}>
          {form.event.note && <p className="text-[16px] whitespace-pre-line">{form.event.note}</p>}
        </Sheet>
      )}
      {/* What was begun stays when the pane is closed by mistake; it starts afresh once it is saved. */}
      {builder > 0 && <DayForm key={builder} open={open === 'day'} way={way} setWay={setWay} onClose={() => setOpen(null)} onSaved={(saved) => { if (saved !== day) setDay(saved); setTimeout(() => { setBuilder((n) => n + 1); setWay('paste') }, 400) }} shown={day} />}
      {noting > 0 && <NoteForm key={`note-${noting}`} open={open === 'note'} onClose={() => setOpen(null)} day={day} note={note} />}
      <Sheet open={open === 'clear'} onClose={() => setOpen(null)} title="מה למחוק?" description="זה יימחק אצל כל הצוות.">
        <div className="flex flex-col gap-2">
          {[{ name: `רק ${dayName(day, today)}`, what: here.count, run: () => void clear(day) }, { name: 'כל הלוז', what: `${all.count}, מ־${all.days} ימים`, run: () => askClear() }].map((x) => (
            <button key={x.name} type="button" onClick={() => { setOpen(null); x.run() }} className="press flex min-h-14 w-full items-center gap-3 rounded-[20px] bg-current/6 px-4 py-2 text-start">
              <Icon icon={Delete02Icon} className="text-alarm" />
              <span className="min-w-0"><span className="block text-[16px] font-semibold text-alarm">{x.name}</span><span className="block text-[14px] opacity-70">{x.what}</span></span>
            </button>
          ))}
        </div>
      </Sheet>
    </div>
    </>
  )
}

/** What is on now and what comes next, on the first screen. `hint`: a press on it leads to the whole day. */
/** How many lines its meter has. */
const LINES = 48
export function Now({ current: { now, next, left, until }, minutes, today, hint }: { current: ReturnType<typeof nowAndNext>; minutes: number; today: string; hint?: boolean }) {
  const { v } = useTeam()
  const later = now || next ? undefined : [...v.events].filter((e) => e.date > today).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))[0] as Event | undefined
  const empty = !v.events.some((e) => e.date === today)
  const total = now ? endOf(now) - minutesOf(now.start) : 0
  const count = now ? !noEnd(now) && clockOf(left) : next && clockOf(until)
  /** What to bring is wanted before it begins, so the next one shows it too. */
  const note = (e: Event | null | undefined, row: string, look: string) => e?.note && <p data-row={row} className={`line-clamp-2 text-[15px] break-words whitespace-pre-line ${look}`}>{e.note}</p>
  return (
    <section aria-label="עכשיו בלוז" className="relative overflow-hidden rounded-[28px] brand p-5 pt-4.5">
      <Mark />
      {hint && <Icon icon={ArrowLeft01Icon} size={20} className="absolute end-4 top-5 text-on-brand/70" />}
      <Rows as="div" aria-live="polite">
        <p data-row="when" className="text-[15px] text-on-brand/80">{now ? 'עכשיו' : next ? 'עכשיו פנוי · הבא בתור' : empty ? 'אין לוז להיום' : 'הלוז של היום הסתיים'}</p>
        <div data-row="what" className="mt-1 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[24px] leading-[1.2] font-semibold tracking-tight break-words">
              <Swap id={now?.id ?? next?.id ?? 'none'}><span className="min-w-0">{now ? now.title : next ? next.title : later ? `הבא: ${later.title}` : empty ? 'יום פנוי' : 'סיימתם להיום'}</span></Swap>
            </p>
            <p className="mt-1 text-[15px] text-on-brand/90">
              {now ? <>{now.place && `${now.place} · `}<span className="whitespace-nowrap">{noEnd(now) ? `התחיל ב־${now.start}` : `עד ${now.end}`}</span></> : next ? <>{next.place && `${next.place} · `}<span className="whitespace-nowrap">{noEnd(next) ? `ב־${next.start}` : hours(next)}</span></> : later ? `${dayName(later.date, today)} ב־${later.start}` : 'עוד לא נכנס לוז לימים הבאים'}
            </p>
          </div>
          {/* How long: until it ends, or until the next thing begins. */}
          {count && (
            <p className="shrink-0 pb-0.5 text-center">
              <span className="sr-only">{now ? 'נשארו' : 'מתחיל בעוד'} {span(now ? left : until)}</span>
              <span aria-hidden className="figure block text-[50px]"><Swap>{count[0]}</Swap></span>
              <span aria-hidden className="mt-1 block text-[14px] leading-tight text-on-brand/90">{count[1]} {now ? 'נשארו' : 'להתחלה'}</span>
            </p>
          )}
        </div>
        {note(now ?? next, 'note', 'mt-1.5 text-on-brand/90')}
        {now && !noEnd(now) && <div data-row="bar" className="pt-4"><Ticks count={LINES} at={Math.floor(((total - left) / total) * LINES)} label="כמה עבר מהפעילות" /></div>}
        {now && next && <p data-row="next" className="mt-3 text-[15px]"><span className="text-on-brand/80">הבא בתור · </span><span className="font-semibold tabular-nums">{next.start}</span> {next.title}</p>}
        {now && note(next, 'bring', 'mt-0.5 text-on-brand/90')}
        <span className="sr-only">{timeOf(minutes)}</span>
      </Rows>
    </section>
  )
}

const weeksTo = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 6048e5)
/**
 * Every week is a page, one beside the other, and a finger pulls from one to the next. At the first and the last the
 * strip gives and springs back, as whatever is scrolled on a phone does. The arrows go on past them.
 */
function Days({ day, today, setDay }: { day: string; today: string; setDay: (day: string) => void }) {
  const { v } = useTeam()
  const strip = useRef<HTMLDivElement>(null)
  const shown = useRef<string[]>([]) // (what the arrows have brought in stays, so the way back from it is a way too)
  const { full, first, last } = useMemo(() => {
    const full = new Set(v.events.map((e) => e.date)), near = (d: string) => Math.abs(weeksTo(d, today)) <= 26
    const weeks = [today, v.team.courseStart, weekEnd(v.team, v.team.weeks), ...full].filter(near).concat(day, shown.current).map(sunday).sort()
    shown.current = [weeks[0]!, weeks[weeks.length - 1]!]
    return { full, first: weeks[0]!, last: weeks[weeks.length - 1]! }
  }, [v.events, v.team, today, day])
  const at = weeksTo(first, sunday(day))
  const was = useRef<{ first: string; at: number } | null>(null)
  /** Whether it is a hand that moves it. On its own way somewhere it also comes past other weeks. */
  const byHand = useRef(false)
  useLayoutEffect(() => {
    const box = strip.current!, to = (page: number, behavior: 'smooth' | 'instant') => { void box.scrollTo({ left: -page * box.clientWidth, behavior }) }
    const more = was.current ? weeksTo(first, was.current.first) : 0 // (earlier weeks may have come in before the first)
    const here = more - box.scrollLeft / box.clientWidth, far = was.current ? Math.abs(here - at) : 0
    if (more) to(here, 'instant')
    if (!was.current) to(at, 'instant')
    // A hand has already brought it here. Otherwise it goes the way there, unless that is long.
    else if (!byHand.current || far > 0.02) {
      byHand.current = false
      if (far < 2.5 && !calm()) to(at, 'smooth')
      else { to(at, 'instant'); if (!calm()) box.animate({ opacity: [0, 1] }, 200) }
    }
    was.current = { first, at }
  }, [first, at])
  // Where the hand has left it, once it rests on a page.
  const settle = useRef(() => {})
  settle.current = () => { if (!byHand.current) return; const box = strip.current!, page = -box.scrollLeft / box.clientWidth, n = Math.round(page); if (n !== at && Math.abs(page - n) < 0.02) setDay(addDays(day, (n - at) * 7)) }
  useEffect(() => {
    const box = strip.current!
    let timer = 0, width = box.clientWidth
    const rest = () => settle.current(), soon = () => { clearTimeout(timer); timer = window.setTimeout(rest, 90) }, hand = () => { byHand.current = true }
    const heard = [['scroll', soon], ['scrollend', rest], ['touchstart', hand], ['pointerdown', hand], ['wheel', hand], ['keydown', hand]] as const
    const watch = new ResizeObserver(() => { if (box.clientWidth === width) return; width = box.clientWidth; box.scrollTo({ left: -was.current!.at * width, behavior: 'instant' }) })
    watch.observe(box)
    for (const [type, on] of heard) box.addEventListener(type, on, { passive: true })
    return () => { clearTimeout(timer); watch.disconnect(); for (const [type, on] of heard) box.removeEventListener(type, on) }
  }, [])
  const arrow = 'press grid w-10 shrink-0 place-items-center text-soft'
  return (
    <nav aria-label="בחירת יום" className="-mx-4 flex">
      <button type="button" aria-label="השבוע הקודם" onClick={() => setDay(addDays(day, -7))} className={arrow}><Icon icon={ArrowRight01Icon} /></button>
      <div ref={strip} className="weeks">
        {Array.from({ length: weeksTo(first, last) + 1 }, (_, i) => (
          <div key={addDays(first, i * 7)} aria-hidden={i !== at} className="grid w-full shrink-0 snap-center snap-always grid-cols-7 gap-0.5 px-1.5">
            {Math.abs(i - at) <= 3 && Array.from({ length: 7 }, (_, n) => addDays(first, i * 7 + n)).map((d) => {
              const on = d === day
              return (
                <button key={d} type="button" tabIndex={i === at ? undefined : -1} aria-label={longDay(d)} aria-current={on ? 'date' : undefined} onClick={() => setDay(d)}
                  className={`press flex min-w-0 flex-col items-center rounded-2xl pt-2 pb-1.5 ${on ? 'bg-green text-on' : d === today ? 'bg-tint text-leaf' : ''}`}>
                  <span className={`text-[13px] ${on ? '' : 'opacity-70'}`}>{dayLetter(d)}׳</span>
                  <span className="text-[18px] leading-tight font-semibold tabular-nums">{Number(d.slice(8))}</span>
                  <span aria-hidden className={`mt-1 size-1 rounded-full ${full.has(d) ? 'bg-current' : ''}`} />
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <button type="button" aria-label="השבוע הבא" onClick={() => setDay(addDays(day, 7))} className={arrow}><Icon icon={ArrowLeft01Icon} /></button>
    </nav>
  )
}

function EventForm({ open, onClose, event, day, last }: { open: boolean; onClose: () => void; event: Event | null; day: string; last?: Event }) {
  const { act, tryAct } = useTeam()
  const suggested = last && last.end >= last.start ? last.end : '08:00'
  const [start, setStart] = useState(event?.start ?? suggested)
  const [end, setEnd] = useState(event?.end ?? timeOf(minutesOf(suggested) + 60))
  const ask = useConfirm()
  const moveStart = (next: string) => {
    // The length stays when the start moves.
    if (/^\d\d:\d\d$/.test(next) && /^\d\d:\d\d$/.test(start) && /^\d\d:\d\d$/.test(end)) setEnd(timeOf(minutesOf(next) + (minutesOf(end) - minutesOf(start))))
    setStart(next)
  }
  const shift = async (minutes: number) => {
    onClose()
    if (!event || !(await tryAct('event.shift', { id: event.id, minutes }))) return
    toast.success(minutes > 0 ? `הלוז נדחה ב־${span(minutes)}` : `הלוז הוקדם ב־${span(-minutes)}`, { action: { label: 'ביטול', onAction: () => void tryAct('event.shift', { id: event.id, minutes: -minutes }) } })
  }
  return (
    <>
      <Sheet open={open} onClose={onClose} title={event ? 'עריכת פעילות' : 'פעילות חדשה'} saveLabel={event ? 'שמירה' : 'הוספה'} done={event ? 'נשמר' : 'נוספה'}
        save={(f) => act(event ? 'event.update' : 'event.add', { id: event?.id, title: f.get('title'), date: f.get('date'), start, end, place: f.get('place'), note: f.get('note') })}>
        {event && (
          <div>
            <p className="mb-1.5 px-1 text-[14px] font-medium">הזזה של הפעילות הזאת וכל מה שאחריה</p>
            <div className="flex flex-wrap gap-2">
              {[5, 10, 15, 30, -10].map((m) => <Chip key={m} on={false} onClick={() => void shift(m)}><span dir="ltr">{m > 0 ? '+' : '−'}{Math.abs(m)}</span> דק׳</Chip>)}
            </div>
          </div>
        )}
        <Input label="מה עושים" name="title" data-same="title" defaultValue={event?.title} required maxLength={80} placeholder="למשל: שיעור ניווטים" />
        <div className="flex gap-3">
          <Input label="התחלה" type="time" className="px-3!" value={start} onChange={(e) => moveStart(e.target.value)} required />
          <Input label="סיום" type="time" className="px-3!" value={end} onChange={(e) => setEnd(e.target.value)} required />
        </div>
        {end && start && end <= start && <p data-row="end" className="-mt-2 px-1 text-[13px]"><span className="opacity-70">{end === start ? 'בלי שעת סיום' : `מסתיים למחרת ב־${end}`}</span></p>}
        <Input label="תאריך" name="date" type="date" defaultValue={event?.date ?? day} required />
        <Input label="מיקום" name="place" defaultValue={event?.place} maxLength={60} placeholder="לא חובה" />
        <TextArea label="הערה" name="note" defaultValue={event?.note} maxLength={500} placeholder="מה להביא, מי אחראי" />
        {event && <button type="button" className="press min-h-11 self-start rounded-full px-3 text-[15px] font-medium text-alarm" onClick={() => { onClose(); ask({ title: `למחוק את "${event.title}"?`, body: 'הפעילות תימחק מהלוז של כל הצוות.', yes: 'מחיקה', run: () => void tryAct('event.delete', { id: event.id }) }) }}>מחיקת הפעילות</button>}
      </Sheet>
    </>
  )
}

/** What is said about the day as a whole. */
function NoteForm({ open, onClose, day, note }: { open: boolean; onClose: () => void; day: string; note: string }) {
  const { act } = useTeam()
  const { date: today } = useClock()
  return (
    <Sheet open={open} onClose={onClose} title={`דגשים ל${dayName(day, today)}`} description="מופיעים מעל הלוז של היום הזה, אצל כולם." save={(f) => act('day.note', { date: day, text: f.get('note') })}>
      <TextArea label="מה חשוב לדעת" name="note" rows={4} tall defaultValue={note} maxLength={2000} placeholder="מה להביא, איפה נפגשים, מי אחראי" />
    </Sheet>
  )
}

/** Notes that came with a correction join those of the day; with a whole new day they take their place. */
const joined = (had: string, came: string, whole: boolean) => {
  if (!came || !had || whole) return came || had
  const lines = had.split('\n').map((l) => l.trim())
  const added = came.split('\n').filter((l) => l.trim() && !lines.includes(l.trim()))
  return [had, ...added].join('\n')
}
type Line = Draft & { id: number; pasted?: boolean }
type Way = 'paste' | 'write' | 'copy'
/**
 * The whole day at once, or a correction of a part of it: pasted from a message, written line after line, or taken
 * from another day. Every line can be put right before it is saved, and what it takes the place of is said first.
 */
function DayForm({ open, onClose, onSaved, shown, way, setWay }: { open: boolean; onClose: () => void; onSaved: (day: string) => void; shown: string; way: Way; setWay: (way: Way) => void }) {
  const { act, tryAct, v } = useTeam()
  const { date: today, minutes } = useClock()
  const next = useRef(1)
  const line = (from: Partial<Line>): Line => ({ start: '06:00', end: '07:00', title: '', place: '', note: '', ...from, id: next.current++ })
  const [text, setText] = useState('')
  const [said, setSaid] = useState('')
  const [lines, setLines] = useState<Line[]>(() => [line({})])
  /** The day the text names, or that was picked here. Another day opened behind this pane is meant instead. */
  const [chosen, setChosen] = useState<string | null>(null)
  useEffect(() => setChosen(null), [shown])
  const day = chosen ?? shown, there = dayEvents(v.events, day), had = v.notes?.[day] ?? ''
  const [came, setCame] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const [picked, setPicked] = useState<Record<Id, boolean>>({})
  const [look, setLook] = useState(false)
  const set = (id: number, change: Partial<Draft>) => setLines((all) => all.map((l) => (l.id === id ? { ...l, ...change } : l)))
  const moveStart = (l: Line, start: string) => {
    const whole = [start, l.start, l.end].every((t) => /^\d\d:\d\d$/.test(t))
    set(l.id, { start, ...(whole && { end: timeOf(minutesOf(start) + minutesOf(l.end) - minutesOf(l.start)) }) })
  }
  /** A new line picks up where the one before it ends. */
  const addAfter = (l?: Line) => {
    const from = l && /^\d\d:\d\d$/.test(l.end) ? l.end : '06:00'
    const added = line({ start: from, end: timeOf(minutesOf(from) + 60) })
    setLines((all) => { const at = l ? all.findIndex((x) => x.id === l.id) + 1 : all.length; return [...all.slice(0, at), added, ...all.slice(at)] })
    requestAnimationFrame(() => document.getElementById(`line-${added.id}`)?.focus())
  }
  const read = (from: string) => {
    const found = readDay(from), n = found.list.length
    if (!n) return setSaid('לא נמצאו שעות בטקסט. כל פעילות צריכה שורה עם שעה, למשל: 08:00 שיעור ניווט')
    const to = dayFor(found, shown, { date: today, minutes })
    // Pasting again replaces what was pasted before, never what was written by hand.
    setLines([...lines.filter((l) => !l.pasted && l.title.trim()), ...settle(found.list, dayEvents(v.events, to)).map((l) => line({ ...l, pasted: true }))])
    setChosen(to === shown ? null : to); setCame(found.notes); setNote(null); setPicked({}); setLook(false); setWay('write')
    setSaid(`${n === 1 ? 'נמצאה פעילות אחת' : `נמצאו ${n} פעילויות`} ל${dayName(to, today)}. כדאי לעבור עליהן לפני השמירה.${found.more ? ' בטקסט יש יותר מיום אחד, ונלקח רק הראשון.' : ''}`)
  }
  const filled = lines.filter((l) => l.title.trim()), whole = filled.filter((l) => /^\d\d:\d\d$/.test(l.start) && /^\d\d:\d\d$/.test(l.end))
  // What is pasted takes the place of what was there. What is written by hand joins it, unless said otherwise.
  const pasted = filled.some((l) => l.pasted)
  const met = meets(whole, there).map(({ event, gone }) => ({ event, gone: picked[event.id] ?? (pasted && gone) }))
  const gone = met.filter((m) => m.gone).map((m) => m.event)
  const words = note ?? joined(had, came, there.length > 0 && gone.length === there.length)
  const begun = filled.length > 0 || !!text.trim()
  useEffect(() => { if (begun) unsaved.add('day'); return () => { unsaved.delete('day') } }, [begun])
  const others = [...new Set(v.events.map((e) => e.date))].filter((d) => d !== day).sort().reverse().slice(0, 12)
  const [other, setOther] = useState<string | null>(null)
  const source = other && others.includes(other) ? other : (others.find((d) => d < day) ?? others[0])
  const write = async () => {
    if (!filled.length && words === had) throw new Error('עוד לא נוספה אף פעילות')
    await act('day.write', { date: day, list: filled.map(({ start, end, title, place, note }) => ({ start, end, title, place, note })), instead: gone.map((e) => e.id), note: words })
  }
  const copy = async () => { await act('event.copy', { from: source, to: day }) }
  const saved = () => {
    const back = async () => { if (await tryAct('day.write', { date: day, list: there.map(({ id: _, date: __, ...e }) => e), instead: 'day', note: had })) toast.success('הלוז חזר למה שהיה') }
    toast.success(way === 'write' && gone.length ? 'הלוז עודכן' : 'הלוז נוסף', { action: { label: 'ביטול', onAction: () => void back() } })
    onSaved(day)
  }
  return (
    <Sheet open={open} onClose={onClose} title={<Swap>{`הלוז של ${dayName(day, today)}`}</Swap>} description={<Swap>{longDay(day)}</Swap>} onSaved={saved}
      saveLabel={way === 'copy' ? 'העתקה' : gone.length ? 'עדכון הלוז' : filled.length > 1 ? `הוספת ${filled.length} פעילויות` : 'הוספה ללוז'} save={way === 'write' ? write : way === 'copy' && source ? copy : undefined}>
      <div role="group" aria-label="איך מכניסים" className="flex flex-wrap gap-2">
        {([['paste', 'הדבקה'], ['write', 'כתיבה'], ['copy', 'מיום אחר']] as const).map(([value, name]) => (value !== 'copy' || others.length > 0) && <Chip key={value} on={way === value} onClick={() => { setWay(value); setSaid('') }}>{name}</Chip>)}
      </div>
      {said && <p role="status" key={said} data-row="said" className="px-1 text-[15px] font-medium">{said}</p>}
      {way === 'paste' ? (
        <div key="paste" data-row="paste" className="flex flex-col gap-3">
          <TextArea label="מדביקים כאן את ההודעה כמו שהיא" rows={8} value={text} placeholder={'06:00-07:00 אימון בוקר (מגרש)\n07:15 ארוחת בוקר\n\nדגשים\nלהביא מים'}
            onChange={(e) => { setText(e.target.value); setSaid('') }} />
          <p className="-mt-1 px-1 text-[14px] opacity-70">גם עדכון של חלק מהיום. מוחלפות רק השעות שבטקסט, והשאר נשאר.</p>
          <button type="button" disabled={!text.trim()} onClick={() => read(text)} className="press min-h-12 rounded-full bg-green font-semibold text-on disabled:opacity-40">המשך לבדיקה</button>
        </div>
      ) : way === 'copy' ? (
        <Group key="copy" data-row="copy" label="מאיזה יום להעתיק">
          <div className="flex flex-wrap gap-2">{others.map((d) => <Chip key={d} on={d === source} onClick={() => setOther(d)}>{dayName(d, today)} ({dayEvents(v.events, d).length})</Chip>)}</div>
          {there.length > 0 && <p className="mt-3 px-1 text-[14px] opacity-70">ביום הזה כבר יש {there.length === 1 ? 'פעילות אחת' : `${there.length} פעילויות`}. ההעתקה מתווספת אליהן.</p>}
        </Group>
      ) : (
        <div key="write" data-row="write" className="flex flex-col gap-3">
          <div>
          <Input label="לאיזה יום" type="date" value={day} onChange={(e) => { if (e.target.value) setChosen(e.target.value) }} required />
          <Fold open={met.length > 0}>
            <div className="mt-3 rounded-[20px] bg-current/6 px-3.5 py-1">
              <button type="button" aria-expanded={look} onClick={() => setLook(!look)} className="press flex min-h-12 w-full items-center gap-2 text-start text-[15px]">
                <span className="min-w-0 flex-1"><Swap>{!gone.length ? 'בשעות האלה כבר כתוב משהו, והוא נשאר' : gone.length === there.length && gone.length > 2 ? `במקום כל מה שכתוב ביום הזה (${gone.length})` : `במקום ${gone.slice(0, 3).map((e) => firstLine(e.title, 28)).join(', ')}${gone.length > 3 ? ` ועוד ${gone.length - 3}` : ''}`}</Swap></span>
                <Arrow open={look} />
              </button>
              <Fold open={look && met.length > 0}>
                <div className="pb-2.5">
                  <p className="mb-2 text-[14px] opacity-70">מה שמסומן יוחלף. לחיצה משאירה אותו.</p>
                  <div className="flex flex-wrap gap-2">{met.map(({ event: e, gone }) => <Chip key={e.id} on={gone} onClick={() => setPicked({ ...picked, [e.id]: !gone })}><span className="tabular-nums">{e.start}</span>{firstLine(e.title, 26)}</Chip>)}</div>
                </div>
              </Fold>
            </div>
          </Fold>
          </div>
          <Rows as="ol" className="flex flex-col gap-3">
            {lines.map((l, i) => (
              <li key={l.id} data-row={l.id} className="rounded-[20px] bg-current/6 p-2.5">
                <div className="flex items-center gap-2">
                  <input id={`line-${l.id}`} aria-label={`פעילות ${i + 1}`} value={l.title} maxLength={80} placeholder="מה עושים" enterKeyHint="next" className="field min-w-0 flex-1"
                    onChange={(e) => set(l.id, { title: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addAfter(l) } }} />
                  <button type="button" aria-label={`הסרת ${l.title || `פעילות ${i + 1}`}`} onClick={() => setLines((all) => all.filter((x) => x.id !== l.id))} className="press grid size-11 shrink-0 place-items-center rounded-full opacity-60"><Icon icon={Cancel01Icon} size={18} /></button>
                </div>
                <div className="mt-2 flex items-center gap-2 text-[14px]">
                  <input type="time" required aria-label={`התחלה של פעילות ${i + 1}`} value={l.start} onChange={(e) => moveStart(l, e.target.value)} className="field min-w-0 flex-1 px-3!" />
                  <span className="opacity-70">עד</span>
                  <input type="time" required aria-label={`סיום של פעילות ${i + 1}`} value={l.end} onChange={(e) => set(l.id, { end: e.target.value })} className="field min-w-0 flex-1 px-3!" />
                </div>
                {(l.place || l.note) && <p className="mt-2 px-1 text-[14px] break-words whitespace-pre-line opacity-70">{[l.place, l.note].filter(Boolean).join('\n')}</p>}
              </li>
            ))}
          </Rows>
          <button type="button" onClick={() => addAfter(lines[lines.length - 1])} className="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-current/8 font-semibold"><Icon icon={Add01Icon} size={18} />עוד פעילות</button>
          <TextArea label="דגשים ליום" value={words} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="לא חובה. מה להביא, מה חשוב לדעת" />
        </div>
      )}
    </Sheet>
  )
}
