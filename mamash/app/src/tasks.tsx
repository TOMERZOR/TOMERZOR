import { Add01Icon, StethoscopeIcon } from '@hugeicons/core-free-icons'
import { useEffect, useRef, useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { addDays, canEditTask, canTick, isWide, MEDICAL, naatName, underOf, type Id, type NaatKey, type Standing, type Task } from '../../shared/core.ts'
import { InGlass, ring, Swap, Tick, useTurned, wait } from './motion'
import { Dot, useNews } from './news'
import { Fold, Rows } from './settle'
import { useClock, useTeam } from './team'
import { Arrow, Avatar, Chip, dayName, Empty, Group, Heading, Icon, Input, PeoplePicker, Select, Sheet, TextArea, TeamsDone, useColour, useConfirm, useFound } from './ui'

/** (Only whoever sent it to all the teams sees how they stand.) */
type Wide = Task & { teams?: Standing[] }
const order = (a: Task, b: Task) => (a.due ?? '9').localeCompare(b.due ?? '9') || a.at - b.at

export function Tasks({ filter, setFilter, focus }: { filter: string; setFilter: (filter: string) => void; focus: string | null }) {
  const { v, manager, tryAct } = useTeam()
  const { date: today } = useClock()
  const { fresh } = useNews()
  const [form, setForm] = useState<{ task: Task | null; key: number } | null>(null)
  const [open, setOpen] = useState<'task' | 'area' | null>(null)
  const ask = useConfirm()
  const mine = (t: Task) => t.who.includes(v.me) || !t.who.length
  const area = v.areas.find((a) => a.id === filter)
  const shown = v.tasks.filter((t) => (filter === 'mine' ? mine(t) : area ? t.area === area.id : true))
  const edit = (task: Task | null) => { setForm({ task, key: Date.now() }); setOpen('task') }
  const medic = v.medic[today]?.count ?? 0
  const turned = useTurned(filter)

  return (
    <div className="flex flex-col gap-5">
      <Heading title="משימות" detail={<Swap>{openWords(shown.filter((t) => !t.done).length)}</Swap>}>
        {manager && <GlassButton size="lg" material="tinted" className="bg-green text-on" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={() => edit(null)}>משימה</GlassButton>}
      </Heading>
      <Rows as="div" role="group" aria-label="סינון לפי תחום" className="tidy-scroll -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
        <Chip on={filter === 'all' || (!area && filter !== 'mine')} onClick={() => setFilter('all')}>הכול</Chip>
        <Chip on={filter === 'mine'} onClick={() => setFilter('mine')}>שלי<Dot on={fresh.some((t) => !t.area && !t.naat)} className="end-1.5 top-0.5" /></Chip>
        {v.areas.map((a) => <Chip key={a.id} data-row={a.id} on={filter === a.id} onClick={() => setFilter(a.id)}>{a.name}<Dot on={fresh.some((t) => t.area === a.id)} className="end-1.5 top-0.5" /></Chip>)}
        {manager && <Chip data-row="add" on={false} onClick={() => setOpen('area')} aria-label="הוספת תחום"><Icon icon={Add01Icon} size={16} />תחום</Chip>}
      </Rows>

      <div key={filter} className={`${turned} flex flex-col gap-5`}>
        {filter === MEDICAL && <Medic />}
        {filter === 'all' && (
          <button type="button" onClick={() => setFilter(MEDICAL)} className="press panel flex min-h-14 items-center gap-3 px-4 py-3 text-start">
            <Icon icon={StethoscopeIcon} className="text-leaf" />
            <span className="flex-1 font-semibold">מסדר חובש</span>
            <span className="text-[15px] text-soft"><Swap>{v.medic[today]?.mine ? 'נרשמת להיום' : medic ? `${medic} נרשמו להיום` : 'הרשמה'}</Swap></span>
          </button>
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

      {form && <TaskForm key={form.key} open={open === 'task'} onClose={() => setOpen(null)} task={form.task} area={area?.id ?? null} />}
      <AreaForm open={open === 'area'} onClose={() => setOpen(null)} onAdded={setFilter} />
    </div>
  )
}
export const openWords = (n: number) => (n === 0 ? 'הכול בוצע' : n === 1 ? 'משימה אחת פתוחה' : `${n} משימות פתוחות`)

/** `glance`: a list of everything, where a new task stays new until it is opened. */
export function TaskList({ tasks, onOpen, empty, focus = null, inNaat, glance = false }: { glance?: boolean; tasks: Task[]; onOpen: (t: Task) => void; empty: React.ReactNode; focus?: string | null; inNaat?: boolean }) {
  const { tryAct } = useTeam()
  const [showDone, setShowDone] = useState(false)
  // One that has just been ticked stays where it is for a moment, to see the tick. Then it goes to the others.
  const [held, setHeld] = useState<Record<Id, boolean>>({})
  const timers = useRef(new Map<Id, number>())
  const among = (t: Task) => held[t.id] ?? t.done
  const tick = (t: Task, done: boolean) => {
    setHeld((all) => ({ ...all, [t.id]: all[t.id] ?? t.done }))
    clearTimeout(timers.current.get(t.id))
    timers.current.set(t.id, window.setTimeout(() => setHeld(({ [t.id]: _, ...rest }) => rest), 700))
    void tryAct('task.tick', { id: t.id, done })
  }
  const open = tasks.filter((t) => !among(t)).sort(order)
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
  const isNew = (t: Task) => news.includes(t.id) || kept.includes(t.id)
  const openTask = (t: Task) => { see([t.id]); onOpen(t) }
  return (
    <>
      <Rows className="panel overflow-hidden py-1">
        {open.map((t) => <Row key={t.id} t={t} isNew={isNew(t)} onOpen={openTask} onTick={tick} inNaat={inNaat} />)}
        {!open.length && <li data-row="empty">{empty}</li>}
      </Rows>
      <Fold open={done.length > 0}>
        <section>
          <button type="button" aria-expanded={unfold} onClick={() => setShowDone(!unfold)} className="press flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-soft">
            <Swap>{`בוצעו (${done.length})`}</Swap><Arrow open={unfold} />
          </button>
          <Fold open={unfold}><Rows className="panel mt-2 overflow-hidden py-1">{done.slice(0, 50).map((t) => <Row key={t.id} t={t} onOpen={onOpen} onTick={tick} inNaat={inNaat} />)}</Rows></Fold>
        </section>
      </Fold>
    </>
  )
}

function Row({ t, onOpen, onTick, inNaat, isNew = false }: { isNew?: boolean; t: Wide; onOpen: (t: Task) => void; onTick: (t: Task, done: boolean) => void; inNaat?: boolean }) {
  const { v, person } = useTeam()
  const { date: today } = useClock()
  const on = useColour('switch')
  const box = useRef<HTMLSpanElement>(null)
  const tick = (done: boolean) => { if (done) ring(box.current!.querySelector('[role=checkbox]')); onTick(t, done) }
  const late = !t.done && t.due !== null && t.due < today
  const where = inNaat ? null : t.naat ? naatName(v, t.naat) : v.areas.find((a) => a.id === t.area)?.name
  return (
    <li data-row={t.id} className="flex items-stretch rounded-2xl">
      <span ref={box} className="whole-label relative flex w-14 shrink-0 items-start justify-center pt-4">
        <Checkbox label={`${t.title}: בוצע`} checked={t.done} onChange={tick} disabled={!canTick(v, v.me, t)} color={on} shape="circle" size="md" />
      </span>
      <button type="button" onClick={() => onOpen(t)} className="press flex min-w-0 flex-1 items-center gap-3 py-3 pe-4 text-start">
        <span className="min-w-0 flex-1">
          <span className={`block text-[17px] leading-snug font-semibold break-words transition-colors duration-300 ${t.done ? 'text-soft' : ''}`}><span data-same="title" className="strike" data-on={t.done}>{t.title}</span></span>
          <span className="mt-0.5 flex flex-wrap gap-x-2 text-[14px] text-soft">
            {isNew && <span className="font-semibold text-news">חדשה</span>}
            {where && <span>{where}</span>}
            {t.teams && <span className="font-medium text-leaf"><Swap>{t.teams.every((x) => x.n) ? 'כל הצוותים סיימו' : `סיימו ${t.teams.filter((x) => x.n).length} מתוך ${t.teams.length} צוותים`}</Swap></span>}
            {t.due && !t.done && <span className={late ? 'font-semibold text-alarm' : ''}>{late ? `באיחור, עד ${dayName(t.due, today)}` : `עד ${dayName(t.due, today)}`}</span>}
            {t.done && t.doneBy && <span>בוצע: {person(t.doneBy)?.name ?? 'מי שעזב את הצוות'}</span>}
          </span>
        </span>
        {t.who.length ? (
          <span className="flex -space-x-2 space-x-reverse" title={t.who.map((id) => person(id)?.name).join(', ')}>
            {t.who.slice(0, 3).map((id) => <span key={id} className="rounded-full ring-2 ring-panel"><Avatar name={person(id)?.name ?? ''} size={30} strong={id === v.me} /></span>)}
            <span className="sr-only">{t.who.map((id) => person(id)?.name).join(', ')}</span>
          </span>
        ) : <span className="shrink-0 text-[14px] text-soft">כל הצוות</span>}
      </button>
    </li>
  )
}

export function TaskForm({ open, onClose, task, area = null, naat = null }: { open: boolean; onClose: () => void; task: Wide | null; area?: string | null; naat?: NaatKey | null }) {
  const { v, manager, act, tryAct, person } = useTeam()
  const { date: today } = useClock()
  const [who, setWho] = useState(task?.who ?? [])
  const [due, setDue] = useState(task?.due ?? '')
  const ask = useConfirm()
  const inNaat = task ? task.naat : naat, wide = isWide(inNaat), under = wide && underOf(v, inNaat)
  if (task && !canEditTask(v, v.me, task)) {
    // What came to all the teams is not theirs to change. Who does it here, their ממ״ש says.
    const choose = wide && manager
    return (
      <Sheet open={open} onClose={onClose} title={<span data-same="title">{task.title}</span>} save={choose ? () => act('task.who', { id: task.id, who }) : undefined} description={[task.naat ? naatName(v, task.naat) : v.areas.find((a) => a.id === task.area)?.name, task.due && `עד ${dayName(task.due, today)}`].filter(Boolean).join(' · ') || undefined}>
        {task.note && <p className="text-[16px] whitespace-pre-line">{task.note}</p>}
        {task.from && <p className="text-[15px]">נשלחה לכל המסלול מאת {task.from.name}, צוות {task.from.team}.</p>}
        {choose ? <PeoplePicker label="מי עושה את זה אצלנו" value={who} onChange={setWho} /> : <p className="text-[15px]">באחריות: {task.who.length ? task.who.map((id) => person(id)?.name).join(', ') : 'כל הצוות'}</p>}
      </Sheet>
    )
  }
  return (
    <>
      <Sheet open={open} onClose={onClose} title={task ? 'עריכת משימה' : wide ? 'משימה לכל המסלול' : 'משימה חדשה'} description={wide ? (task ? 'מה שמשתנה כאן משתנה אצל כל הצוותים.' : under ? `תגיע לנע״ת ${under.name} בכל צוות, וכל צוות מסמן כשסיים.` : 'תגיע לכל הצוותים. כל צוות מסמן לעצמו כשסיים.') : undefined} saveLabel={task ? 'שמירה' : wide ? 'שליחה' : 'הוספה'} done={task ? 'נשמר' : wide ? 'נשלחה לכולם' : 'נוספה'}
        save={async (f) => {
          const id = await act(task ? 'task.update' : 'task.add', { id: task?.id, title: f.get('title'), note: f.get('note'), area: f.get('area') || null, naat: inNaat, who, due: due || null })
          if (wide && task && who.join() !== task.who.join()) await act('task.who', { id: task.id, who })
          return id
        }}>
        {task?.teams && <Group label="מי סיים"><TeamsDone list={task.teams} /></Group>}
        <Input label="מה צריך לעשות" name="title" data-same="title" defaultValue={task?.title} required maxLength={120} />
        {!inNaat && (
          <Select label="תחום" name="area" defaultValue={task ? (task.area ?? '') : (area ?? '')}>
            <option value="">בלי תחום</option>
            {v.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        )}
        {(!wide || (task && manager)) && <PeoplePicker label={wide ? 'מי עושה את זה אצלנו' : 'באחריות'} value={who} onChange={setWho} />}
        <div>
          <Input label="עד מתי" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          <div className="mt-2 flex flex-wrap gap-2">
            <Chip on={due === today} onClick={() => setDue(today)}>היום</Chip>
            <Chip on={due === addDays(today, 1)} onClick={() => setDue(addDays(today, 1))}>מחר</Chip>
            <Chip on={!due} onClick={() => setDue('')}>בלי תאריך</Chip>
          </div>
        </div>
        <TextArea label="פרטים" name="note" defaultValue={task?.note} maxLength={1000} placeholder="לא חובה" />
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
    </section>
  )
}
