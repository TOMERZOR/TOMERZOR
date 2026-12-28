import { Add01Icon, Cancel01Icon, Certificate01Icon, Notification01Icon, NoteIcon, StethoscopeIcon } from '@hugeicons/core-free-icons'
import { useEffect, useRef, useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { addDays, canEditTask, canTick, inApp, isWide, MEDICAL, naatName, underOf, type Id, type NaatKey, type SeenTask, type View } from '../../shared/core.ts'
import { dueMemos, mayMemo, Memos, MEMOS, memoWords, openMemos } from './memos'
import { ExamForm, Exams, examsOf, examWords, leftWords, mayExam } from './exams'
import { InGlass, ring, Swap, Tick, useTurned, wait } from './motion'
import { Dot, useNews } from './news'
import { Reach } from './people'
import { Fold, Rows } from './settle'
import { useClock, useTeam } from './team'
import { Avatar, Back, Chip, dayName, Do, DoneFold, Empty, Group, Heading, Icon, Input, PeoplePicker, Level, More, Select, Sheet, TextArea, TeamsDone, useColour, useConfirm, useFound, useHeld } from './ui'

/** The place of the exams, inside the tasks. */
export const EXAMS = 'exams'
/** What has a screen of its own in here, and is no filter. */
export const inside = (filter: string) => filter === EXAMS || filter === MEMOS
/** Nothing is left to do or to follow. What each marks for themselves is over for whoever follows it only once everyone has. */
export const closed = (t: SeenTask) => (t.each?.got ? t.each.n >= t.each.of : t.done)
const order = (a: SeenTask, b: SeenTask) => (a.due ?? '9').localeCompare(b.due ?? '9') || a.at - b.at

export function Tasks({ filter, setFilter, focus, onBack }: { filter: string; setFilter: (filter: string) => void; focus: string | null; onBack: () => void }) {
  const { v, manager, mamash, tryAct } = useTeam()
  const { date: today } = useClock()
  const { fresh, grades } = useNews()
  const [form, setForm] = useState<{ task: SeenTask | null; key: number } | null>(null)
  const [open, setOpen] = useState<'task' | 'area' | 'exam' | null>(null)
  const [exams, setExams] = useState(0)
  const ask = useConfirm()
  const mine = (t: SeenTask) => t.who.includes(v.me) || !t.who.length
  const area = v.areas.find((a) => a.id === filter)
  const shown = v.tasks.filter((t) => (filter === 'mine' ? mine(t) : area ? t.area === area.id : true))
  const edit = (task: SeenTask | null) => { setForm({ task, key: Date.now() }); setOpen('task') }
  const all = examsOf(v), may = mayExam(v), onExams = filter === EXAMS
  // What the ממ״ש keeps for themselves. (`useClock` above: the hour of one of them may have come.)
  const memos = mayMemo(v), kept = openMemos(v).length, due = dueMemos(v).length
  const newExam = () => { setExams((n) => n + 1); setOpen('exam') }
  const medic = v.medic[today]?.count ?? 0
  const turned = useTurned(filter)

  const plus = (face: string, onClick: () => void) => <GlassButton size="lg" material="tinted" className="bg-green text-on" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={onClick}>{face}</GlassButton>
  if (inside(filter)) return (
    <div className="flex flex-col gap-5">
      <div>
        <Back to="כל המשימות" onClick={onBack} />
        <Heading title={onExams ? 'מבחנים והסמכות' : 'לא לשכוח'} detail={<Swap>{onExams ? examWords(all) : memoWords(kept)}</Swap>}>{onExams && may && plus('הוספה', newExam)}</Heading>
      </div>
      {onExams ? <Exams key={focus} focus={focus} empty={<Empty bare title="עוד אין כאן כלום" body={may ? 'מוסיפים מבחן או הסמכה מעשית פעם אחת, ורואים מי עבר, מי צריך מועד ב׳ או ג׳ ומי טרם ביצע.' : 'כשיהיה מבחן או תהיה הסמכה, מה שלך יופיע כאן.'} />} /> : <Memos focus={focus} />}
      {exams > 0 && <ExamForm key={`exam${exams}`} open={open === 'exam'} onClose={() => setOpen(null)} />}
    </div>
  )
  return (
    <div className="flex flex-col gap-5">
      <Heading title="משימות" detail={<Swap>{openWords(shown.filter((t) => !closed(t)).length)}</Swap>}>
        {manager && plus('משימה', () => edit(null))}
      </Heading>
      <Rows as="div" role="group" aria-label="סינון לפי תחום" className="tidy-scroll -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
        <Chip on={!area && filter !== 'mine'} onClick={() => setFilter('all')}>הכול</Chip>
        <Chip on={filter === 'mine'} onClick={() => setFilter('mine')}>שלי<Dot on={fresh.some((t) => !t.area && !t.naat)} className="end-1.5 top-0.5" /></Chip>
        {v.areas.map((a) => <Chip key={a.id} data-row={a.id} on={filter === a.id} onClick={() => setFilter(a.id)}>{a.name}<Dot on={fresh.some((t) => t.area === a.id)} className="end-1.5 top-0.5" /></Chip>)}
        {manager && <Chip data-row="add" on={false} onClick={() => setOpen('area')} aria-label="הוספת תחום"><Icon icon={Add01Icon} size={16} />תחום</Chip>}
      </Rows>

      <div key={filter} className={`${turned} flex flex-col gap-5`}>
        {filter === MEDICAL && <Medic />}
        {filter === 'all' && (
          <div className="panel overflow-hidden">
          {memos && (
            <button type="button" onClick={() => setFilter(MEMOS)} className="press flex min-h-14 w-full items-center gap-3 border-b border-line px-4 py-3 text-start">
              <Icon icon={NoteIcon} className="text-leaf" />
              <span className="flex-1 font-semibold">לא לשכוח</span>
              <span className={`text-[15px] ${due ? 'font-semibold text-alarm' : 'text-soft'}`}><Swap>{due ? 'הגיע הזמן' : kept ? memoWords(kept) : 'רשימה רק שלך'}</Swap></span>
            </button>
          )}
          <button type="button" onClick={() => setFilter(MEDICAL)} className="press flex min-h-14 w-full items-center gap-3 px-4 py-3 text-start">
            <Icon icon={StethoscopeIcon} className="text-leaf" />
            <span className="flex-1 font-semibold">מסדר חובש</span>
            <span className="text-[15px] text-soft"><Swap>{v.medic[today]?.mine ? 'נרשמת להיום' : mamash && medic ? (medic === 1 ? 'נרשם אחד להיום' : `${medic} נרשמו להיום`) : 'הרשמה'}</Swap></span>
          </button>
          {(all.length > 0 || may) && (
            <button type="button" onClick={() => setFilter(EXAMS)} className="press flex min-h-14 w-full items-center gap-3 border-t border-line px-4 py-3 text-start">
              <Icon icon={Certificate01Icon} className="text-leaf" />
              <span className="flex-1 font-semibold">מבחנים והסמכות</span>
              <span className={`text-[15px] ${grades.length ? 'font-semibold text-news' : 'text-soft'}`}><Swap>{grades.length ? 'ציון חדש' : leftWords(v, today) ?? examWords(all)}</Swap></span>
            </button>
          )}
          </div>
        )}
        <TaskList tasks={shown} onOpen={edit} focus={focus} glance={!area && filter !== 'mine'}
          empty={<Empty bare title="אין משימות פתוחות" body={manager ? 'משימה חדשה תגיע כהתראה למי שתבחרו.' : 'כשתעלה משימה חדשה תגיע אליך התראה.'} />} />
        {area && manager && area.id !== MEDICAL && (
          <button type="button" className="press min-h-11 self-center rounded-full px-4 text-[15px] font-medium text-alarm"
            onClick={() => ask({ title: `למחוק את התחום "${area.name}"?`, body: 'המשימות שבו יישארו ברשימה "הכול".', yes: 'מחיקה', run: async () => { if (await tryAct('area.delete', { id: area.id })) setFilter('all') } })}>
            מחיקת התחום
          </button>
        )}
      </div>

      {form && <TaskPane key={form.key} open={open === 'task'} onClose={() => setOpen(null)} task={form.task} area={area?.id ?? null} />}
      <AreaForm open={open === 'area'} onClose={() => setOpen(null)} onAdded={setFilter} />
    </div>
  )
}
export const openWords = (n: number) => (n === 0 ? 'הכול בוצע' : n === 1 ? 'משימה אחת פתוחה' : `${n} משימות פתוחות`)

/** `glance`: a list of everything, where a new task stays new until it is opened. */
export function TaskList({ tasks, onOpen, empty, focus = null, inNaat, glance = false }: { glance?: boolean; tasks: SeenTask[]; onOpen: (t: SeenTask) => void; empty: React.ReactNode; focus?: string | null; inNaat?: boolean }) {
  const { v, manager, tryAct } = useTeam()
  const [showDone, setShowDone] = useState(false)
  const { held, hold } = useHeld()
  const among = (t: SeenTask) => held[t.id] ?? closed(t)
  const tick = (t: SeenTask, done: boolean) => {
    hold(t.id, closed(t))
    void tryAct('task.tick', { id: t.id, done }).then((ok) => {
      // One mark is enough for all of them, and whoever made it may not have known.
      if (ok && done && !t.each && t.who.length !== 1) toast.success(t.who.length ? 'סומן כבוצע לכל מי שאחראי' : 'סומן כבוצע לכל הצוות', { action: { label: 'ביטול', onAction: () => void tryAct('task.tick', { id: t.id, done: false }) } })
    })
  }
  // What someone can do comes before what is only there to be seen. (To the ממ״ש everything is theirs to follow.)
  const theirs = (t: SeenTask) => Number(!manager && !mayTick(v, t))
  const open = tasks.filter((t) => !among(t)).sort((a, b) => theirs(a) - theirs(b) || order(a, b))
  const done = tasks.filter(among).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
  const unfold = showDone || done.some((t) => t.id === focus)
  useFound(focus)
  // Showing them here counts as seen, but they stay marked for as long as this list is open.
  const { fresh, see } = useNews()
  const news = tasks.filter((t) => fresh.some((f) => f.id === t.id)).map((t) => t.id), key = news.join()
  const [kept, setKept] = useState<string[]>([])
  useEffect(() => {
    if (glance || !key) return
    const ids = key.split(',')
    setKept((old) => [...old, ...ids]); see(ids)
  }, [glance, key, see])
  const isNew = (t: SeenTask) => news.includes(t.id) || kept.includes(t.id)
  const openTask = (t: SeenTask) => { see([t.id]); onOpen(t) }
  return (
    <>
      <Rows className="panel overflow-hidden py-1">
        {open.map((t) => <Row key={t.id} t={t} isNew={isNew(t)} onOpen={openTask} onTick={tick} inNaat={inNaat} />)}
        {!open.length && <li data-row="empty">{empty}</li>}
      </Rows>
      <DoneFold label={`בוצעו (${done.length})`} any={done.length > 0} open={unfold} toggle={setShowDone}>{done.slice(0, 50).map((t) => <Row key={t.id} t={t} onOpen={onOpen} onTick={tick} inNaat={inNaat} />)}</DoneFold>
    </>
  )
}

const mayTick = (v: View, t: SeenTask) => (t.each ? !!t.each.mine : canTick(v, v.me, t))

function Row({ t, onOpen, onTick, inNaat, isNew = false }: { isNew?: boolean; t: SeenTask; onOpen: (t: SeenTask) => void; onTick: (t: SeenTask, done: boolean) => void; inNaat?: boolean }) {
  const { v, person } = useTeam()
  const { date: today } = useClock()
  const on = useColour('switch')
  const box = useRef<HTMLSpanElement>(null)
  const tick = (done: boolean) => { if (done) ring(box.current!.querySelector('[role=checkbox]')); onTick(t, done) }
  const over = closed(t), late = !over && t.due !== null && t.due < today
  const may = mayTick(v, t), names = t.who.map((id) => person(id)?.name ?? '')
  const where = inNaat ? null : t.naat ? naatName(v, t.naat) : v.areas.find((a) => a.id === t.area)?.name
  return (
    <li data-row={t.id} className="flex items-stretch rounded-2xl">
      <span ref={box} className="whole-label relative flex w-14 shrink-0 items-start justify-center pt-4">
        {may ? <Checkbox label={`${t.title}: בוצע`} checked={t.done} onChange={tick} color={on} shape="circle" size="md" />
          // Not theirs to mark: whose it is stands there instead of a box that does nothing.
          : <span aria-hidden className={`-mt-0.5 flex transition-opacity duration-300 ${over ? 'opacity-50' : ''}`}>{names.slice(0, 2).map((name, i) => <span key={i} className={`rounded-full ring-2 ring-panel ${i ? '-ms-2.5' : ''}`}><Avatar name={name} size={names.length > 1 ? 26 : 30} /></span>)}</span>}
      </span>
      <button type="button" onClick={() => onOpen(t)} className="press flex min-w-0 flex-1 items-center gap-3 py-3 pe-4 text-start">
        <span className="min-w-0 flex-1">
          <span className={`block text-[17px] leading-snug font-semibold break-words transition-colors duration-300 ${over ? 'text-soft' : ''}`}><span data-same="title" className="strike" data-on={over}>{t.title}</span></span>
          <span className="mt-0.5 flex flex-wrap gap-x-2 text-[14px] text-soft">
            {isNew && <span className="font-semibold text-news">חדשה</span>}
            {where && <span>{where}</span>}
            {t.teams && <span className="font-medium text-leaf"><Swap>{t.teams.every((x) => x.n) ? 'כל הצוותים סיימו' : `סיימו ${t.teams.filter((x) => x.n).length} מתוך ${t.teams.length} צוותים`}</Swap></span>}
            {t.each && <span className="font-medium text-leaf"><Swap>{t.each.n >= t.each.of ? 'כולם השלימו' : `השלימו ${t.each.n} מתוך ${t.each.of}`}</Swap></span>}
            {t.due && !over && <span className={late ? 'font-semibold text-alarm' : ''}>{late ? `באיחור, עד ${dayName(t.due, today)}` : `עד ${dayName(t.due, today)}`}</span>}
            {t.done && t.doneBy && !t.each && <span>בוצע: {person(t.doneBy)?.name ?? 'מי שעזב את הצוות'}</span>}
          </span>
        </span>
        {!may ? <span className="sr-only">{names.join(', ')}</span> : t.who.length ? (
          <span className="flex -space-x-2 space-x-reverse" title={names.join(', ')}>
            {t.who.slice(0, 3).map((id) => <span key={id} className="rounded-full ring-2 ring-panel"><Avatar name={person(id)?.name ?? ''} size={30} strong={id === v.me} /></span>)}
            <span className="sr-only">{names.join(', ')}</span>
          </span>
        ) : <span className="max-w-14 shrink-0 text-center text-[14px] leading-tight text-soft">{t.each ? 'כל הצוות' : 'מישהו מהצוות'}</span>}
      </button>
    </li>
  )
}

/** A task as it is opened: how far everyone is, for whoever follows one that each marks for themselves, and otherwise its own pane. */
export function TaskPane(p: { open: boolean; onClose: () => void; task: SeenTask | null; area?: string | null; naat?: NaatKey | null }) {
  const { v } = useTeam()
  const [editing, setEditing] = useState(false)
  // (The pane was opened with the task as it was then.)
  const now = v.tasks.find((t) => t.id === p.task?.id) ?? p.task
  if (!p.task?.each?.got) return <TaskForm {...p} />
  return (
    <>
      <Followed open={p.open} onClose={p.onClose} task={now?.each?.got ? now : p.task} onEdit={() => { p.onClose(); setEditing(true) }} />
      <TaskForm {...p} open={editing} onClose={() => setEditing(false)} />
    </>
  )
}
/** Who has done it and who is still missing. Whoever told it in person is marked here with a press. */
function Followed({ open, onClose, task: t, onEdit }: { open: boolean; onClose: () => void; task: SeenTask; onEdit: () => void }) {
  const { v, act, tryAct, person } = useTeam()
  const { date: today } = useClock()
  const { got, missing: left = [] } = t.each!, byName = (a: Id, b: Id) => (person(a)?.name ?? '').localeCompare(person(b)?.name ?? '', 'he')
  const missing = left.filter(person).sort(byName), done = Object.keys(got!).filter((id) => person(id) && (!t.who.length || t.who.includes(id))).sort(byName)
  // (Whoever is not in the app cannot be reminded there.)
  const reach = missing.filter((id) => id !== v.me && inApp(person(id)!))
  const title = 'text-[15px] font-semibold', mark = (id: Id, on: boolean) => void tryAct('task.tick', { id: t.id, member: id, done: on })
  return (
    <Sheet open={open} onClose={onClose} title={<span data-same="title">{t.title}</span>} description={[t.naat ? naatName(v, t.naat) : v.areas.find((a) => a.id === t.area)?.name, t.due && `עד ${dayName(t.due, today)}`].filter(Boolean).join(' · ') || undefined}>
      {t.note && <p className="text-[16px] whitespace-pre-line">{t.note}</p>}
      <div>
        <Fold open={missing.length > 0}>
          <section aria-label="עוד לא השלימו" className="pb-5">
            <h3 className={title}>עוד לא השלימו <span className="tabular-nums opacity-70"><Swap>{String(missing.length)}</Swap></span></h3>
            <Rows className="mt-1">
              {missing.map((id) => {
                const m = person(id)
                return m && (
                  <li key={id} data-row={id} className="flex min-h-14 items-center gap-2">
                    <span className="min-w-0 flex-1"><span className="block leading-snug font-medium break-words">{m.name}{id === v.me && <span className="font-normal opacity-70"> (אני)</span>}</span>{(!inApp(m) || v.quiet?.includes(id)) && <span className="block text-[13px] opacity-70">{inApp(m) ? 'בלי התראות' : 'לא באפליקציה'}</span>}</span>
                    <button type="button" onClick={() => mark(id, true)} aria-label={`${m.name}: השלים`} className="press min-h-11 rounded-full bg-current/8 px-3.5 text-[15px] font-medium">השלים</button>
                    {id !== v.me && <Reach person={m} text={`${t.title}\n\nזה מחכה לך בממ״ש קל.`} />}
                  </li>
                )
              })}
            </Rows>
            <Fold open={reach.length > 0}><Do run={() => act('task.remind', { id: t.id })} icon={Notification01Icon} label="שליחת תזכורת" done={reach.length === 1 ? 'התזכורת נשלחה' : `נשלחה ל־${reach.length} אנשים`} className="mt-2 w-full bg-current/8" /></Fold>
          </section>
        </Fold>
        <Level part={done.length / Math.max(1, done.length + missing.length)} className="mb-3" />
        <section aria-label="השלימו">
          <h3 className={title}>השלימו <span className="tabular-nums opacity-70"><Swap>{String(done.length)}</Swap></span></h3>
          {/* (Marked by mistake: a press on the name takes the mark away.) */}
          <Rows as="div" className="mt-2 flex flex-wrap gap-2">
            {done.map((id) => <button key={id} data-row={id} type="button" onClick={() => mark(id, false)} aria-label={`ביטול הסימון של ${person(id)?.name}`} className="press inline-flex min-h-11 items-center gap-1 rounded-full bg-current/8 ps-3.5 pe-2.5 text-[15px]">{person(id)?.name}<Icon icon={Cancel01Icon} size={14} className="opacity-60" /></button>)}
            {!done.length && <p data-row="nobody" className="text-[16px] opacity-80">עוד אף אחד</p>}
          </Rows>
        </section>
      </div>
      {canEditTask(v, v.me, t) && <button type="button" onClick={onEdit} className="press min-h-11 self-start rounded-full px-3 text-[15px] font-medium">עריכת המשימה</button>}
    </Sheet>
  )
}

function TaskForm({ open, onClose, task, area = null, naat = null }: { open: boolean; onClose: () => void; task: SeenTask | null; area?: string | null; naat?: NaatKey | null }) {
  const { v, manager, act, tryAct, person } = useTeam()
  const { date: today } = useClock()
  const [who, setWho] = useState(task?.who ?? [])
  const [due, setDue] = useState(task?.due ?? '')
  const [each, setEach] = useState(!!task?.each)
  const ask = useConfirm()
  const inNaat = task ? task.naat : naat, wide = isWide(inNaat), under = wide && underOf(v, inNaat)
  if (task && !canEditTask(v, v.me, task)) {
    // What came to all the teams is not theirs to change. Who does it here, their ממ״ש says.
    const choose = wide && manager
    return (
      <Sheet open={open} onClose={onClose} title={<span data-same="title">{task.title}</span>} save={choose ? () => act('task.who', { id: task.id, who }) : undefined} description={[task.naat ? naatName(v, task.naat) : v.areas.find((a) => a.id === task.area)?.name, task.due && `עד ${dayName(task.due, today)}`].filter(Boolean).join(' · ') || undefined}>
        {task.note && <p className="text-[16px] whitespace-pre-line">{task.note}</p>}
        {task.from && <p className="text-[15px]">נשלחה לכל המסלול מאת {task.from.name}, צוות {task.from.team}.</p>}
        {choose ? <PeoplePicker label="מי עושה את זה אצלנו" value={who} onChange={setWho} /> : <p className="text-[15px]">באחריות: {task.who.length ? task.who.map((id) => person(id)?.name).join(', ') : 'כל הצוות'}.{task.who.length !== 1 && (task.each ? ' כל אחד מסמן לעצמו.' : ' מספיק שאחד יסמן שבוצע.')}</p>}
      </Sheet>
    )
  }
  return (
    <>
      <Sheet open={open} onClose={onClose} title={task ? 'עריכת משימה' : wide ? 'משימה לכל המסלול' : 'משימה חדשה'} description={wide ? (task ? 'מה שמשתנה כאן משתנה אצל כל הצוותים.' : under ? `תגיע לנע״ת ${under.name} בכל צוות, וכל צוות מסמן כשסיים.` : 'תגיע לכל הצוותים. כל צוות מסמן לעצמו כשסיים.') : undefined} saveLabel={task ? 'שמירה' : wide ? 'שליחה' : 'הוספה'} done={task ? 'נשמר' : wide ? 'נשלחה לכולם' : 'נוספה'}
        save={async (f) => {
          const id = await act(task ? 'task.update' : 'task.add', { id: task?.id, title: f.get('title'), note: f.get('note'), area: f.get('area') || null, naat: inNaat, who, due: due || null, each: each && who.length !== 1 })
          if (wide && task && who.join() !== task.who.join()) await act('task.who', { id: task.id, who })
          return id
        }}>
        {task?.teams && <Group label="מי סיים"><TeamsDone list={task.teams} /></Group>}
        <Input label="מה צריך לעשות" name="title" data-same="title" defaultValue={task?.title} required maxLength={120} />
        {(!wide || (task && manager)) && <PeoplePicker label={wide ? 'מי עושה את זה אצלנו' : 'באחריות'} value={who} onChange={setWho} />}
        {!wide && who.length !== 1 && (
          <div data-row="each">
            <Group label="מתי היא נחשבת בוצעה">
              <div className="flex flex-wrap gap-2"><Chip on={!each} onClick={() => setEach(false)}>כשאחד סימן</Chip><Chip on={each} onClick={() => setEach(true)}>כשכל אחד סימן</Chip></div>
              <p className="mt-1.5 px-1 text-[13px] opacity-70"><Swap>{each ? 'כל אחד מסמן לעצמו, ורואים מי השלים ומי עוד לא.' : 'מספיק שמישהו אחד עשה, והיא נסגרת אצל כולם.'}</Swap></p>
            </Group>
          </div>
        )}
        <div>
          <Input label="עד מתי" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          <div className="mt-2 flex flex-wrap gap-2">
            <Chip on={due === today} onClick={() => setDue(today)}>היום</Chip>
            <Chip on={due === addDays(today, 1)} onClick={() => setDue(addDays(today, 1))}>מחר</Chip>
            <Chip on={!due} onClick={() => setDue('')}>בלי תאריך</Chip>
          </div>
        </div>
        <More label={inNaat ? 'פרטים' : 'פרטים ותחום'} detail="לא חובה" start={!!task?.note || !!task?.area}>
          <div className="flex flex-col gap-4 pt-1">
            <TextArea label={inNaat ? 'מה חשוב לדעת' : 'פרטים'} name="note" defaultValue={task?.note} maxLength={1000} placeholder="למשל: איפה, עם מי, מה להביא" />
            {!inNaat && (
              <Select label="תחום" name="area" defaultValue={task ? (task.area ?? '') : (area ?? '')}>
                <option value="">בלי תחום</option>
                {v.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            )}
          </div>
        </More>
        {task && <button type="button" className="press min-h-11 self-start rounded-full px-3 text-[15px] font-medium text-alarm" onClick={() => { onClose(); ask({ title: 'למחוק את המשימה?', body: wide ? `${task.title}\nהיא תימחק אצל כל הצוותים.` : task.title, yes: 'מחיקה', run: () => void tryAct('task.delete', { id: task.id }) }) }}>מחיקת המשימה</button>}
      </Sheet>
    </>
  )
}

function AreaForm({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (id: string) => void }) {
  const { act } = useTeam()
  return (
    <Sheet open={open} onClose={onClose} title="תחום חדש" description="משימות אפשר לשייך לתחום ולסנן לפיו." saveLabel="הוספה" done="נוסף" save={(f) => act('area.add', { name: f.get('name') })} onSaved={(id) => { if (id) onAdded(id) }}>
      <Input label="שם התחום" name="name" required maxLength={30} />
    </Sheet>
  )
}

function Medic() {
  const { v, mamash, person, tryAct } = useTeam()
  const { date: today } = useClock()
  const button = useRef<HTMLDivElement>(null)
  const [which, setWhich] = useState<'today' | 'tomorrow'>('today')
  /** The day just signed up for: the button says so before it becomes the one that cancels. */
  const [just, setJust] = useState<string | null>(null)
  const date = which === 'today' ? today : addDays(today, 1)
  const day = v.medic[date] ?? { count: 0, mine: false }
  const told = just === date
  const press = async () => {
    if (told) return
    if (day.mine) return void tryAct('medic.leave', { date })
    setJust(date)
    ring(button.current!.querySelector('button'))
    const until = performance.now() + 1200
    if (await tryAct('medic.join', { date })) await wait(until - performance.now())
    setJust(null)
  }
  const cancel = day.mine && !told
  const [choosing, setChoosing] = useState(false)
  return (
    <section data-row="medic" aria-label="מסדר חובש" className="panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-[20px] font-bold"><Icon icon={StethoscopeIcon} className="text-leaf" />מסדר חובש</h3>
        <GlassTabs aria-label="לאיזה יום" value={which} onValueChange={setWhich} options={[{ value: 'today', label: 'היום' }, { value: 'tomorrow', label: 'מחר' }]} />
      </div>
      <p className="mt-3 text-[16px]">
        <Swap>{day.count === 0 ? 'עוד אין נרשמים' : day.count === 1 ? 'נרשם אחד' : `${day.count} נרשמים`}</Swap>
      </p>
      <div ref={button}>
        {/* (`void`: a glass button that is given a promise pales until it is kept.) */}
        <InGlass id={told ? 'told' : cancel ? 'cancel' : 'join'} shows={told ? <><Tick size={20} />נרשמת</> : cancel ? 'ביטול ההרשמה שלי' : 'הרשמה למסדר חובש'}>
          {(face) => <GlassButton size="lg" material="tinted" onClick={() => void press()} className={`mt-4 w-full ${cancel ? 'bg-cancel text-white' : 'bg-green text-on'}`}>{face}</GlassButton>}
        </InGlass>
      </div>
      <p className="mt-3 text-[14px] text-soft">{mamash ? 'רק אתם, כממ״ש, רואים את השמות. הם נמחקים בסוף היום.' : 'רק הממ״ש רואה מי נרשם. הרשימה נמחקת בסוף היום.'}</p>
      {mamash && (
        <Fold open={!!day.who?.length}>
          <Rows className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
            {day.who?.map((id) => <li key={id} data-row={id} className="flex items-center gap-3"><Avatar name={person(id)?.name ?? ''} size={34} /><span className="font-medium">{person(id)?.name}</span></li>)}
          </Rows>
        </Fold>
      )}
      {mamash && (
        <>
          <button type="button" onClick={() => setChoosing(true)} className="press mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-tint px-4 text-[16px] font-semibold text-leaf"><Icon icon={Add01Icon} /><Swap>{day.count ? 'הוספה או הסרה' : 'הוספת מי שביקש'}</Swap></button>
          <Asked open={choosing} onClose={() => setChoosing(false)} date={date} />
        </>
      )}
    </section>
  )
}
/** The ממ״ש writes down whoever asked them, also somebody who is not in the app. */
function Asked({ open, onClose, date }: { open: boolean; onClose: () => void; date: string }) {
  const { v, act } = useTeam()
  const { date: today } = useClock()
  // (Only what was pressed here: whoever signs up while this is open is marked too, and stays.)
  const [pressed, setPressed] = useState<Record<Id, boolean>>({}), [was, setWas] = useState(open)
  if (was !== open) { setWas(open); if (open) setPressed({}) }
  const signed = v.medic[date]?.who ?? [], on = (id: Id) => pressed[id] ?? signed.includes(id)
  const add = v.members.filter((m) => on(m.id) && !signed.includes(m.id)).map((m) => m.id), remove = signed.filter((id) => !on(id))
  return (
    <Sheet open={open} onClose={onClose} title={`מי ביקש מסדר חובש ${date === today ? 'היום' : 'מחר'}?`} description="מסמנים את מי שביקש. מי שהסימון שלו מבוטל יורד מהרשימה."
      save={async () => { if (add.length || remove.length) await act('medic.set', { date, add, remove }) }}>
      <div className="flex flex-wrap gap-2">
        {[...v.members].sort((a, b) => a.name.localeCompare(b.name, 'he')).map((m) => <Chip key={m.id} on={on(m.id)} onClick={() => setPressed({ ...pressed, [m.id]: !on(m.id) })}>{m.name}</Chip>)}
      </div>
    </Sheet>
  )
}
