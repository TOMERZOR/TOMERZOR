import { Add01Icon, ArrowLeft01Icon, ArrowRight01Icon, Copy01Icon, Location01Icon, MoreHorizontalIcon, WhatsappIcon } from '@hugeicons/core-free-icons'
import { useEffect, useRef, useState } from 'react'
import { GlassButton } from '@/components/liquid-glass'
import { GlassMenu, GlassMenuContent, GlassMenuItem, GlassMenuTrigger } from '@/components/liquid-glass/glass-menu'
import { toast } from '@/components/liquid-glass/glass-toast'
import { addDays, dayEvents, endOf, minutesOf, nowAndNext, timeOf, type Event } from '../../shared/core.ts'
import { useClock, useTeam } from './team'
import { Chip, dayLetter, dayName, Empty, Heading, Icon, Input, longDay, Mark, Sheet, span, TextArea, useConfirm, useFound, useGlide } from './ui'

export function Schedule({ day, setDay, focus }: { day: string; setDay: (day: string) => void; focus: string | null }) {
  const { v, manager } = useTeam()
  const clock = useClock()
  const today = clock.date
  const events = dayEvents(v.events, day)
  const current = nowAndNext(v.events, today, clock.minutes)
  const [form, setForm] = useState<{ event: Event | null; key: number } | null>(null)
  const [open, setOpen] = useState<'form' | 'copy' | 'look' | null>(null)
  const list = useGlide<HTMLOListElement>()
  useFound(focus)

  const edit = (event: Event | null) => { setForm({ event, key: Date.now() }); setOpen(manager ? 'form' : 'look') }
  const share = `https://wa.me/?text=${encodeURIComponent(`*לוז צוות 5 · ${longDay(day)}*\n${events.map((e) => `${e.start}–${e.end} ${e.title}${e.place ? ` (${e.place})` : ''}`).join('\n')}`)}`

  return (
    <div className="flex flex-col gap-5">
      <Now current={current} minutes={clock.minutes} today={today} />
      <Days day={day} today={today} setDay={setDay} />
      <Heading title={dayName(day, today)} detail={longDay(day)}>
        {(events.length > 0 || (manager && v.events.length > 0)) && (
          <GlassMenu>
            <GlassMenuTrigger aria-label="עוד פעולות ללוז" className="w-12 px-0"><Icon icon={MoreHorizontalIcon} /></GlassMenuTrigger>
            <GlassMenuContent align="end">
              {events.length > 0 && <GlassMenuItem onSelect={() => { location.href = share }}><Icon icon={WhatsappIcon} size={18} />שליחת הלוז בווצאפ</GlassMenuItem>}
              {manager && v.events.length > 0 && <GlassMenuItem onSelect={() => setOpen('copy')}><Icon icon={Copy01Icon} size={18} />העתקת לוז מיום אחר</GlassMenuItem>}
            </GlassMenuContent>
          </GlassMenu>
        )}
        {manager && <GlassButton size="lg" material="tinted" className="bg-green text-white" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={() => edit(null)}>פעילות</GlassButton>}
      </Heading>

      {events.length ? (
        <ol ref={list} key={day} className="arrive panel relative overflow-hidden py-2">
          {events.map((e) => {
            const isNow = current.now?.id === e.id
            const past = day < today || (day === today && endOf(e) <= clock.minutes)
            return (
              <li key={e.id} data-row={e.id}>
                <button type="button" onClick={() => edit(e)} className={`press grid w-full grid-cols-[52px_minmax(0,1fr)] gap-3 px-4 py-3 text-start ${isNow ? 'bg-tint' : ''}`}>
                  <span className={`tabular-nums ${past ? 'text-soft' : ''}`}>
                    <span className="block text-[16px] font-semibold">{e.start}</span>
                    <span className="block text-[14px] text-soft">{e.end}</span>
                  </span>
                  <span className={`min-w-0 border-s-[3px] ps-3 ${isNow ? 'border-green' : past ? 'border-line' : 'border-green/35'}`}>
                    <span className={`block text-[17px] leading-snug font-semibold break-words ${past ? 'text-soft' : ''}`}>{e.title}</span>
                    {e.place && <span className="mt-0.5 flex items-center gap-1 text-[14px] text-soft"><Icon icon={Location01Icon} size={14} />{e.place}</span>}
                    {e.note && <span className="mt-0.5 block text-[14px] break-words whitespace-pre-line text-soft">{e.note}</span>}
                    {isNow && <span className="mt-1 block text-[14px] font-semibold text-leaf">עכשיו</span>}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      ) : (
        <Empty title="אין עדיין לוז ליום הזה" body={manager ? (v.events.length ? 'אפשר להוסיף פעילות, או להעתיק את הלוז מיום אחר.' : 'מוסיפים פעילות ראשונה בכפתור למעלה, וכל הצוות רואה אותה מיד.') : 'הממ״ש עוד לא הכניס פעילויות. כשיהיה עדכון תגיע התראה.'}>
          {manager && v.events.length > 0 && <GlassButton size="lg" material="tinted" className="bg-green text-white" onClick={() => setOpen('copy')}>העתקה מיום אחר</GlassButton>}
        </Empty>
      )}

      {form && <EventForm key={form.key} open={open === 'form'} onClose={() => setOpen(null)} event={form.event} day={day} last={events[events.length - 1]} />}
      {form?.event && (
        <Sheet open={open === 'look'} onClose={() => setOpen(null)} title={form.event.title} description={`${form.event.start} עד ${form.event.end}${form.event.place ? ` · ${form.event.place}` : ''}`}>
          {form.event.note && <p className="text-[16px] whitespace-pre-line">{form.event.note}</p>}
        </Sheet>
      )}
      <CopyDay open={open === 'copy'} onClose={() => setOpen(null)} day={day} />
    </div>
  )
}

function Now({ current: { now, next, left, until }, minutes, today }: { current: ReturnType<typeof nowAndNext>; minutes: number; today: string }) {
  const { v } = useTeam()
  const later = now || next ? undefined : [...v.events].filter((e) => e.date > today).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))[0] as Event | undefined
  const empty = !v.events.some((e) => e.date === today)
  const total = now ? endOf(now) - minutesOf(now.start) : 0
  return (
    <section aria-label="עכשיו בלוז" className="relative overflow-hidden rounded-[28px] brand p-5">
      <Mark className="absolute -end-10 -bottom-3 w-72 opacity-[0.17]" />
      <div className="relative" aria-live="polite">
        <p className="text-[15px] text-white/80">{now ? 'עכשיו' : next ? 'עכשיו פנוי' : empty ? 'אין לוז להיום' : 'הלוז של היום הסתיים'}</p>
        <p key={now?.id ?? next?.id ?? 'none'} className="arrive mt-0.5 text-[28px] leading-tight font-bold tracking-tight break-words">
          {now ? now.title : next ? `${next.title} בעוד ${span(until)}` : later ? `הבא: ${later.title}` : empty ? 'יום פנוי' : 'סיימתם להיום'}
        </p>
        <p className="mt-1 text-[15px] text-white/85">
          {now ? <>{now.place && `${now.place} · `}עד {now.end}, נשארו {span(left)}</> : next ? <>{next.place && `${next.place} · `}{next.start} עד {next.end}</> : later ? `${dayName(later.date, today)} ב־${later.start}` : 'עוד לא נכנס לוז לימים הבאים'}
        </p>
        {now && (
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/25" role="progressbar" aria-label="כמה עבר מהפעילות" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(((total - left) / total) * 100)}>
            <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${((total - left) / total) * 100}%` }} />
          </div>
        )}
        {now && next && <p className="mt-3 text-[15px]"><span className="text-white/80">הבא בתור · </span><span className="font-semibold tabular-nums">{next.start}</span> {next.title}</p>}
        <span className="sr-only">{timeOf(minutes)}</span>
      </div>
    </section>
  )
}

const sunday = (date: string) => addDays(date, -new Date(`${date}T12:00:00Z`).getUTCDay())

function Days({ day, today, setDay }: { day: string; today: string; setDay: (day: string) => void }) {
  const { v } = useTeam()
  const first = sunday(day)
  const from = useRef(first)
  const side = first > from.current ? 'deep' : 'back'
  useEffect(() => { from.current = first }, [first])
  const move = (n: number) => setDay(addDays(day, n * 7))
  const arrow = 'press grid h-11 w-8 shrink-0 place-items-center rounded-full text-soft'
  return (
    <nav aria-label="בחירת יום" className="-mx-2 flex items-center">
      <button type="button" aria-label="השבוע הקודם" onClick={() => move(-1)} className={arrow}><Icon icon={ArrowRight01Icon} /></button>
      <div key={first} data-from={side} className={`${first === from.current ? '' : 'arrive'} grid flex-1 grid-cols-7 gap-1`}>
        {Array.from({ length: 7 }, (_, i) => addDays(first, i)).map((d) => {
          const on = d === day
          return (
            <button key={d} type="button" aria-label={longDay(d)} aria-current={on ? 'date' : undefined} onClick={() => setDay(d)}
              className={`press flex min-w-0 flex-col items-center rounded-2xl pt-2 pb-1.5 ${on ? 'bg-green text-white' : d === today ? 'bg-tint text-leaf' : ''}`}>
              <span className={`text-[13px] ${on ? '' : 'opacity-70'}`}>{dayLetter(d)}׳</span>
              <span className="text-[18px] leading-tight font-semibold tabular-nums">{Number(d.slice(8))}</span>
              <span aria-hidden className={`mt-1 size-1 rounded-full ${v.events.some((e) => e.date === d) ? 'bg-current' : ''}`} />
            </button>
          )
        })}
      </div>
      <button type="button" aria-label="השבוע הבא" onClick={() => move(1)} className={arrow}><Icon icon={ArrowLeft01Icon} /></button>
    </nav>
  )
}

function EventForm({ open, onClose, event, day, last }: { open: boolean; onClose: () => void; event: Event | null; day: string; last?: Event }) {
  const { act, tryAct } = useTeam()
  const suggested = last && minutesOf(last.end) > minutesOf(last.start) ? last.end : '08:00'
  const [start, setStart] = useState(event?.start ?? suggested)
  const [end, setEnd] = useState(event?.end ?? timeOf(minutesOf(suggested) + 60))
  const [confirm, ask] = useConfirm()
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
      <Sheet open={open} onClose={onClose} title={event ? 'עריכת פעילות' : 'פעילות חדשה'} saveLabel={event ? 'שמירה' : 'הוספה'}
        save={(f) => act(event ? 'event.update' : 'event.add', { id: event?.id, title: f.get('title'), date: f.get('date'), start, end, place: f.get('place'), note: f.get('note') })}>
        {event && (
          <div>
            <p className="mb-1.5 px-1 text-[14px] font-medium">הזזה של הפעילות הזאת וכל מה שאחריה</p>
            <div className="flex flex-wrap gap-2">
              {[5, 10, 15, 30, -10].map((m) => <Chip key={m} on={false} onClick={() => void shift(m)}><span dir="ltr">{m > 0 ? '+' : '−'}{Math.abs(m)}</span> דק׳</Chip>)}
            </div>
          </div>
        )}
        <Input label="מה עושים" name="title" defaultValue={event?.title} required maxLength={80} placeholder="למשל: שיעור ניווטים" />
        <div className="flex gap-3">
          <Input label="התחלה" type="time" className="px-3!" value={start} onChange={(e) => moveStart(e.target.value)} required />
          <Input label="סיום" type="time" className="px-3!" value={end} onChange={(e) => setEnd(e.target.value)} required />
        </div>
        {end && start && minutesOf(end) <= minutesOf(start) && <p className="-mt-2 px-1 text-[13px] opacity-70">מסתיים למחרת ב־{end}</p>}
        <Input label="תאריך" name="date" type="date" defaultValue={event?.date ?? day} required />
        <Input label="מיקום" name="place" defaultValue={event?.place} maxLength={60} placeholder="לא חובה" />
        <TextArea label="הערה" name="note" defaultValue={event?.note} maxLength={500} placeholder="מה להביא, מי אחראי" />
        {event && <button type="button" className="press min-h-11 self-start rounded-full px-3 text-[15px] font-medium text-alarm" onClick={() => { onClose(); ask({ title: `למחוק את "${event.title}"?`, body: 'הפעילות תימחק מהלוז של כל הצוות.', yes: 'מחיקה', run: () => void tryAct('event.delete', { id: event.id }) }) }}>מחיקת הפעילות</button>}
      </Sheet>
      {confirm}
    </>
  )
}

function CopyDay({ open, onClose, day }: { open: boolean; onClose: () => void; day: string }) {
  const { act, v } = useTeam()
  const { date: today } = useClock()
  const count = dayEvents(v.events, day).length
  const from = [...new Set(v.events.map((e) => e.date))].filter((d) => d !== day).sort().reverse().slice(0, 12)
  const [picked, setPicked] = useState<string | null>(null)
  const source = picked && from.includes(picked) ? picked : (from.find((d) => d < day) ?? from[0])
  return (
    <Sheet open={open} onClose={onClose} title={`העתקת לוז ל${dayName(day, today)}`} description={count ? `ביום הזה כבר יש ${count} פעילויות. ההעתקה מתווספת אליהן.` : undefined} saveLabel="העתקה"
      save={source ? () => act('event.copy', { from: source, to: day }) : undefined}>
      {source ? (
        <fieldset>
          <legend className="mb-1.5 px-1 text-[14px] font-medium">מאיזה יום להעתיק</legend>
          <div className="flex flex-wrap gap-2">{from.map((d) => <Chip key={d} on={d === source} onClick={() => setPicked(d)}>{dayName(d, today)} ({dayEvents(v.events, d).length})</Chip>)}</div>
        </fieldset>
      ) : <p>אין עדיין יום אחר עם לוז. הוסיפו פעילויות ליום אחד, ואפשר יהיה להעתיק אותו.</p>}
    </Sheet>
  )
}
