// The first screen: what is on now, what waits for this person to do, and the way to everything that has no tab of its own.
import { Add01Icon, ArrowLeft01Icon, Certificate01Icon, Medal01Icon, NoteIcon, Settings02Icon, StethoscopeIcon, UserGroupIcon } from '@hugeicons/core-free-icons'
import type { IconSvgElement } from '@hugeicons/react'
import { useState } from 'react'
import { GlassButton } from '@/components/liquid-glass'
import { addDays, isWide, MEDICAL, naatName, nowAndNext, outcomeOf, runsExam, takes, untold, type SeenTask } from '../../shared/core.ts'
import { examsOf, examWords, giveTo, leftCount, leftWords, mayExam } from './exams'
import { dueMemos, mayMemo, memoWords, MEMOS, openMemos } from './memos'
import { Swap, Tick } from './motion'
import { useNews } from './news'
import { RoadCard } from './road'
import { Now } from './schedule'
import { Fold, Rows } from './settle'
import { closed, EXAMS } from './tasks'
import { useClock, useTeam } from './team'
import { Arrow, dayName, firstLine, Heading, Icon, longDay } from './ui'
import { Compose, First } from './updates'

/** Where a press here leads. */
export type Way = { tab: 'schedule' | 'updates' | 'tasks' | 'team' | 'settings' | 'road'; filter?: string; focus?: string | null; day?: string }
/** One thing to do. `hot`: it should not wait. `verb`: what the press does, said on the first of them. */
type Todo = { id: string; title: string; detail: string; verb: string; hot?: boolean; to: Way }
const DAY = 864e5, FEW = 4

/** What waits for this person, the most pressing first. The ממ״ש also gets what the team waits for them to do. */
function useTodos(): Todo[] {
  const { v, manager, mamash } = useTeam()
  const clock = useClock(), today = clock.date, tomorrow = addDays(today, 1)
  const { waiting, updates, grades, gave, fresh } = useNews()
  const list: Todo[] = []
  const one = (t: SeenTask): Way => ({ tab: 'tasks', filter: 'all', focus: t.id })

  const first = waiting[0]
  if (first) list.push({ id: 'waiting', hot: true, verb: 'מענה', title: waiting.length === 1 ? 'עדכון אחד מחכה לך' : `${waiting.length} עדכונים מחכים לך`, detail: `${first.key ? naatName(v, first.key) : 'הממ״ש'}: ${firstLine(first.text, 60)}`, to: { tab: 'updates' } })

  const due = dueMemos(v)
  if (due[0]) list.push({ id: 'memo', hot: true, verb: 'פתיחה', title: firstLine(due[0].text, 60), detail: due.length > 1 ? `לא לשכוח · ועוד ${due.length - 1}` : 'לא לשכוח · הגיע הזמן', to: { tab: 'tasks', filter: MEMOS, focus: due[0].id } })

  // What somebody else gave out: the group can be told.
  for (const e of gave) list.push({ id: `gave-${e.id}`, verb: 'להודעה', title: `חולקו ${e.pass === null ? 'תוצאות' : 'ציונים'}: ${e.title}`, detail: 'הודעה מוכנה לקבוצה', to: { tab: 'tasks', filter: EXAMS, focus: giveTo(e.id) } })

  if (manager) {
    const has = (day: string) => v.events.some((e) => e.date === day)
    if (!has(today)) list.push({ id: 'day', verb: 'הכנסה', title: 'אין לוז להיום', detail: 'מכניסים את כל היום בבת אחת', to: { tab: 'schedule', day: today } })
    else if (!has(tomorrow) && clock.minutes >= 12 * 60) list.push({ id: 'day', verb: 'הכנסה', title: 'הלוז של מחר עוד לא הוכנס', detail: 'מכניסים את כל היום בבת אחת', to: { tab: 'schedule', day: tomorrow } })
  }

  // Their own tasks: what is late, what is for today and what they have not seen yet.
  const mine = v.tasks.filter((t) => (t.who.includes(v.me) || !t.who.length) && (t.each ? !t.each.mine : !t.done))
  const late = mine.filter((t) => t.due && t.due < today), now = mine.filter((t) => t.due === today)
  const press = [...late, ...now, ...mine.filter((t) => !(t.due && t.due <= today) && fresh.some((f) => f.id === t.id))]
  if (press.length) list.push({
    id: 'tasks', hot: late.length > 0, verb: 'לביצוע', title: press.length === 1 ? press[0]!.title : `${press.length} משימות מחכות לך`,
    detail: press.length === 1 ? (late.length ? `משימה באיחור, עד ${dayName(press[0]!.due!, today)}` : now.length ? 'משימה להיום' : 'משימה חדשה') : late.length ? (late.length === 1 ? 'אחת מהן באיחור' : `${late.length} מהן באיחור`) : now.length ? 'להיום' : 'חדשות',
    to: press.length === 1 ? one(press[0]!) : { tab: 'tasks', filter: 'mine' },
  })

  if (grades[0]) list.push({ id: 'grade', verb: 'לצפייה', title: grades.length === 1 ? grades[0].title : `${grades.length} תוצאות חדשות`, detail: grades.length === 1 ? 'התוצאה שלך מוכנה' : 'מבחנים והסמכות', to: { tab: 'tasks', filter: EXAMS, focus: grades[0].id } })

  // What they are examined in today or tomorrow, at the time that is theirs.
  const soon = (day: string | null) => day === today || day === tomorrow
  for (const e of examsOf(v)) {
    if (!takes(e, v.me)) continue
    const how = outcomeOf(e, e.mine), day = !how && soon(e.date) ? e.date : how === 'b' && soon(e.second) ? e.second : how === 'c' && soon(e.third) ? e.third : null
    if (day) list.push({ id: `exam-${e.id}`, verb: 'פרטים', title: e.title, detail: `${e.skill ? 'הסמכה' : how === 'b' ? 'מועד ב׳' : how === 'c' ? 'מועד ג׳' : 'מבחן'} ${dayName(day, today)}`, to: { tab: 'tasks', filter: EXAMS, focus: e.id } })
  }

  // What they asked, and not everyone has answered.
  const asked = updates.find((p) => p.by === v.me && p.missing?.length && Date.now() - p.at < 1.5 * DAY)
  if (asked) list.push({ id: `asked-${asked.id}`, verb: 'מי חסר', title: asked.missing!.length === 1 ? 'אחד עוד לא ענה לך' : `${asked.missing!.length} עוד לא ענו לך`, detail: firstLine(asked.text, 60), to: { tab: 'updates', focus: asked.id } })

  const medic = v.medic[today]?.count ?? 0
  if (mamash && medic) list.push({ id: 'medic', verb: 'לרשימה', title: medic === 1 ? 'אחד ביקש מסדר חובש היום' : `${medic} ביקשו מסדר חובש היום`, detail: 'רק לך יש את השמות', to: { tab: 'tasks', filter: MEDICAL } })

  const give = examsOf(v).filter((e) => e.marks && runsExam(v, v.me, e) && untold(e).length)
  if (give[0]) list.push({ id: 'give', verb: 'חלוקה', title: give.length === 1 ? give[0].title : `${give.length} מבחנים עם תוצאות לחלק`, detail: give.length === 1 ? 'יש תוצאות שעוד לא חולקו' : 'יש תוצאות שעוד לא חולקו', to: { tab: 'tasks', filter: EXAMS, focus: give[0].id } })

  if (manager) {
    const behind = v.tasks.filter((t) => !closed(t) && t.due && t.due < today && !late.includes(t))
    if (behind.length) list.push({ id: 'behind', verb: 'לרשימה', title: behind.length === 1 ? behind[0]!.title : `${behind.length} משימות של הצוות באיחור`, detail: behind.length === 1 ? `באיחור, עד ${dayName(behind[0]!.due!, today)}` : 'עבר התאריך שלהן', to: behind.length === 1 ? one(behind[0]!) : { tab: 'tasks', filter: 'all' } })
    const quiet = (v.quiet ?? []).filter((id) => id !== v.me)
    if (quiet.length) list.push({ id: 'quiet', verb: 'מי', title: quiet.length === 1 ? 'לאדם אחד אין התראות' : `ל־${quiet.length} אנשים אין התראות`, detail: 'עדכון חדש לא קופץ אצלם בטלפון', to: { tab: 'team' } })
  }
  return list
}

const hello = (minutes: number) => (minutes < 5 * 60 ? 'לילה טוב' : minutes < 12 * 60 ? 'בוקר טוב' : minutes < 17 * 60 ? 'צהריים טובים' : minutes < 21 * 60 ? 'ערב טוב' : 'לילה טוב')

export function Home({ go }: { go: (to: Way) => void }) {
  const { v, manager, person, naatsOf } = useTeam()
  const clock = useClock(), today = clock.date
  const { grades } = useNews()
  const todos = useTodos(), [rest, setRest] = useState(false)
  const [writing, setWriting] = useState(false)
  const titles = naatsOf(v.me), from = manager ? null : titles[0] // whoever is neither only reads
  const exams = examsOf(v), kept = openMemos(v).length, due = dueMemos(v).length
  const people = v.members.length

  const todo = (t: Todo, i: number) => (
    <li key={t.id} data-row={t.id} className="border-t border-line first:border-t-0">
      <button type="button" onClick={() => go(t.to)} className="press flex min-h-16 w-full items-center gap-3 px-4 py-3 text-start">
        <span aria-hidden className={`size-2 shrink-0 rounded-full ${t.hot ? 'bg-news' : 'bg-green/45'}`} />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-snug font-semibold break-words"><Swap>{t.title}</Swap></span>
          <span className="block truncate text-[14px] text-soft">{t.detail}</span>
        </span>
        {i === 0 ? <span className="shrink-0 rounded-full bg-green px-3.5 py-1.5 text-[15px] font-semibold whitespace-nowrap text-on">{t.verb}</span> : <Icon icon={ArrowLeft01Icon} size={18} className="text-soft" />}
      </button>
    </li>
  )
  /** A place of its own. `count`: the one number that says how things stand there. The last one takes the whole row when it is left alone in it. */
  const place = (icon: IconSvgElement, name: string, detail: string, to: Way, { count = 0, mark = '' } = {}) => (
    <li key={name} className="tile">
      <button type="button" aria-label={`${name}: ${count ? `${count} ` : ''}${detail}`} onClick={() => go(to)} className="panel press flex size-full p-3.5 text-start">
        <span className="tile-top"><span data-morph className="grid size-10 shrink-0 place-items-center rounded-full bg-tint text-leaf"><Icon icon={icon} /></span>{count > 0 && <span className="figure pe-1 text-[36px]"><Swap>{String(count)}</Swap></span>}</span>
        <span className="tile-words"><span className="block text-[16px] leading-snug font-semibold">{name}</span><span className={`block text-[14px] leading-snug ${mark || 'text-soft'}`}><Swap>{detail}</Swap></span></span>
      </button>
    </li>
  )
  const left = leftCount(v, today)
  return (
    <>
      <First onSettings={() => go({ tab: 'settings' })} />
      <div className="flex flex-col gap-5">
        <Heading title={`${hello(clock.minutes)}, ${person(v.me)!.name.split(' ')[0]}`} detail={longDay(today)}>
          {from !== undefined && <GlassButton size="lg" material="tinted" className="bg-green text-on" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={() => setWriting(true)}>עדכון</GlassButton>}
        </Heading>

        <div className="relative">
          <Now current={nowAndNext(v.events, today, clock.minutes)} minutes={clock.minutes} today={today} hint />
          <button type="button" aria-label="ללוז המלא" onClick={() => go({ tab: 'schedule', day: today })} className="press absolute inset-0 rounded-[28px]" />
        </div>

        <section aria-label="מחכה לך">
          <h3 className="px-1 pb-2 text-[17px] font-semibold">מחכה לך {todos.length > 0 && <span className="font-normal text-soft tabular-nums"><Swap>{String(todos.length)}</Swap></span>}</h3>
          <div className="panel overflow-hidden">
            <Rows>
              {todos.slice(0, FEW).map(todo)}
              {!todos.length && <li data-row="none" className="flex min-h-16 items-center gap-3 px-4 py-3"><span className="text-leaf"><Tick size={20} /></span><span><span className="block text-[17px] font-semibold">הכול מטופל</span><span className="block text-[14px] text-soft">כשמשהו יחכה לך, הוא יופיע כאן.</span></span></li>}
            </Rows>
            <Fold open={rest && todos.length > FEW}><Rows className="border-t border-line">{todos.slice(FEW).map((t, i) => todo(t, i + FEW))}</Rows></Fold>
            <Fold open={todos.length > FEW}>
              <button type="button" aria-expanded={rest} onClick={() => setRest(!rest)} className="press flex min-h-12 w-full items-center gap-1.5 border-t border-line px-4 text-[15px] font-medium text-leaf"><Swap>{rest ? 'פחות' : `עוד ${todos.length - FEW}`}</Swap><Arrow open={rest} /></button>
            </Fold>
          </div>
        </section>

        {v.road && <RoadCard onOpen={() => go({ tab: 'road' })} />}

        <nav aria-label="עוד מקומות">
          <ul className="tiles">
            {place(UserGroupIcon, 'הצוות', 'שמות וטלפונים', { tab: 'team' }, { count: people })}
            {(exams.length > 0 || mayExam(v)) && place(Certificate01Icon, 'מבחנים והסמכות', grades.length ? 'תוצאה חדשה' : left ? 'נשאר להם להשלים' : leftWords(v, today) ?? examWords(exams), { tab: 'tasks', filter: EXAMS }, grades.length ? { mark: 'font-semibold text-news' } : { count: left })}
            {place(StethoscopeIcon, 'מסדר חובש', v.medic[today]?.mine ? 'נרשמת להיום' : 'הרשמה', { tab: 'tasks', filter: MEDICAL })}
            {mayMemo(v) && place(NoteIcon, 'לא לשכוח', due ? 'הגיע הזמן' : kept > 1 ? 'דברים פתוחים' : kept ? memoWords(kept) : 'רשימה רק שלך', { tab: 'tasks', filter: MEMOS }, { count: kept > 1 ? kept : 0, mark: due ? 'font-semibold text-alarm' : '' })}
            {manager && !v.road && place(Medal01Icon, 'הדרך לסמל', 'הגדרה', { tab: 'road' })}
            {place(Settings02Icon, 'הגדרות', 'התראות ופרטים', { tab: 'settings' })}
          </ul>
        </nav>
      </div>
      {from !== undefined && <Compose open={writing} onClose={() => setWriting(false)} naat={from} wide={titles.find(isWide)} />}
    </>
  )
}
