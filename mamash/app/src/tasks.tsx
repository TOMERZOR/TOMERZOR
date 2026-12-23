import { Add01Icon, ArrowDown01Icon, StethoscopeIcon } from '@hugeicons/core-free-icons'
import { useEffect, useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { addDays, canEditTask, canTick, MEDICAL, naatName, type NaatKey, type Task } from '../../shared/core.ts'
import { Dot, useNews } from './news'
import { useClock, useTeam } from './team'
import { Avatar, Chip, dayName, Empty, Fold, GREEN, Heading, Icon, Input, PeoplePicker, Select, Sheet, Swap, TextArea, useConfirm, useFound, useGlide } from './ui'

const order = (a: Task, b: Task) => (a.due ?? '9').localeCompare(b.due ?? '9') || a.at - b.at

export function Tasks({ filter, setFilter, focus }: { filter: string; setFilter: (filter: string) => void; focus: string | null }) {
  const { v, manager, tryAct } = useTeam()
  const { date: today } = useClock()
  const { fresh } = useNews()
  const [form, setForm] = useState<{ task: Task | null; key: number } | null>(null)
  const [open, setOpen] = useState<'task' | 'area' | null>(null)
  const ask = useConfirm()
  const chips = useGlide<HTMLDivElement>()
  const mine = (t: Task) => t.who.includes(v.me) || !t.who.length
  const area = v.areas.find((a) => a.id === filter)
  const shown = v.tasks.filter((t) => (filter === 'mine' ? mine(t) : area ? t.area === area.id : true))
  const edit = (task: Task | null) => { setForm({ task, key: Date.now() }); setOpen('task') }
  const medic = v.medic[today]?.count ?? 0

  return (
    <div className="flex flex-col gap-5">
      <Heading title="משימות" detail={openWords(shown.filter((t) => !t.done).length)}>
        {manager && <GlassButton size="lg" material="tinted" className="bg-green text-white" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={() => edit(null)}>משימה</GlassButton>}
      </Heading>
      <div ref={chips} role="group" aria-label="סינון לפי תחום" className="tidy-scroll relative -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
        <Chip on={filter === 'all' || (!area && filter !== 'mine')} onClick={() => setFilter('all')}>הכול</Chip>
        <Chip on={filter === 'mine'} onClick={() => setFilter('mine')}>שלי<Dot on={fresh.some((t) => !t.area && !t.naat)} className="end-1.5 top-0.5" /></Chip>
        {v.areas.map((a) => <Chip key={a.id} data-row={a.id} on={filter === a.id} onClick={() => setFilter(a.id)}>{a.name}<Dot on={fresh.some((t) => t.area === a.id)} className="end-1.5 top-0.5" /></Chip>)}
        {manager && <Chip data-row="add" on={false} onClick={() => setOpen('area')} aria-label="הוספת תחום"><Icon icon={Add01Icon} size={16} />תחום</Chip>}
      </div>

      <div key={filter} className="arrive flex flex-col gap-5">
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
  const [showDone, setShowDone] = useState(false)
  const open = tasks.filter((t) => !t.done).sort(order)
  const done = tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
  const list = useGlide<HTMLUListElement>(), finished = useGlide<HTMLUListElement>()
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
      <ul ref={list} className="panel relative overflow-hidden py-1">
        {open.map((t) => <Row key={t.id} t={t} isNew={isNew(t)} onOpen={openTask} inNaat={inNaat} />)}
        {!open.length && <li data-row="empty">{empty}</li>}
      </ul>
      <Fold open={done.length > 0}>
        <section>
          <button type="button" aria-expanded={unfold} onClick={() => setShowDone(!unfold)} className="press flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-soft">
            בוצעו ({done.length})<Icon icon={ArrowDown01Icon} size={18} className={`transition-transform duration-300 ${unfold ? 'rotate-180' : ''}`} />
          </button>
          <Fold open={unfold}><ul ref={finished} className="panel relative mt-2 overflow-hidden py-1">{done.slice(0, 50).map((t) => <Row key={t.id} t={t} onOpen={onOpen} inNaat={inNaat} />)}</ul></Fold>
        </section>
      </Fold>
    </>
  )
}

function Row({ t, onOpen, inNaat, isNew = false }: { isNew?: boolean; t: Task; onOpen: (t: Task) => void; inNaat?: boolean }) {
  const { v, person, tryAct } = useTeam()
  const { date: today } = useClock()
  // The mark answers the finger at once; the list follows when the server has it.
  const [mark, setMark] = useState<boolean | null>(null)
  const tick = async (done: boolean) => { setMark(done); await tryAct('task.tick', { id: t.id, done }); setMark(null) }
  const late = !t.done && t.due !== null && t.due < today
  const where = inNaat ? null : t.naat ? naatName(t.naat) : v.areas.find((a) => a.id === t.area)?.name
  return (
    <li data-row={t.id} className="flex items-stretch rounded-2xl">
      <span className="hidden-label flex w-14 shrink-0 items-start justify-center pt-4">
        <Checkbox label={`${t.title}: בוצע`} checked={mark ?? t.done} onChange={tick} disabled={!canTick(v, v.me, t)} color={GREEN} shape="circle" size="md" />
      </span>
      <button type="button" onClick={() => onOpen(t)} className="press flex min-w-0 flex-1 items-center gap-3 py-3 pe-4 text-start">
        <span className="min-w-0 flex-1">
          <span className={`block text-[17px] leading-snug font-semibold break-words ${t.done ? 'text-soft line-through decoration-1' : ''}`}>{t.title}</span>
          <span className="mt-0.5 flex flex-wrap gap-x-2 text-[14px] text-soft">
            {isNew && <span className="font-semibold text-news">חדשה</span>}
            {where && <span>{where}</span>}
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

export function TaskForm({ open, onClose, task, area = null, naat = null }: { open: boolean; onClose: () => void; task: Task | null; area?: string | null; naat?: NaatKey | null }) {
  const { v, act, tryAct, person } = useTeam()
  const { date: today } = useClock()
  const [who, setWho] = useState(task?.who ?? [])
  const [due, setDue] = useState(task?.due ?? '')
  const ask = useConfirm()
  const inNaat = task ? task.naat : naat
  if (task && !canEditTask(v, v.me, task)) {
    return (
      <Sheet open={open} onClose={onClose} title={task.title} description={[task.naat ? naatName(task.naat) : v.areas.find((a) => a.id === task.area)?.name, task.due && `עד ${dayName(task.due, today)}`].filter(Boolean).join(' · ') || undefined}>
        {task.note && <p className="text-[16px] whitespace-pre-line">{task.note}</p>}
        <p className="text-[15px]">באחריות: {task.who.length ? task.who.map((id) => person(id)?.name).join(', ') : 'כל הצוות'}</p>
      </Sheet>
    )
  }
  return (
    <>
      <Sheet open={open} onClose={onClose} title={task ? 'עריכת משימה' : 'משימה חדשה'} saveLabel={task ? 'שמירה' : 'הוספה'}
        save={(f) => act(task ? 'task.update' : 'task.add', { id: task?.id, title: f.get('title'), note: f.get('note'), area: f.get('area') || null, naat: inNaat, who, due: due || null })}>
        <Input label="מה צריך לעשות" name="title" defaultValue={task?.title} required maxLength={120} />
        {!inNaat && (
          <Select label="תחום" name="area" defaultValue={task ? (task.area ?? '') : (area ?? '')}>
            <option value="">בלי תחום</option>
            {v.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        )}
        <PeoplePicker label="באחריות" value={who} onChange={setWho} />
        <div>
          <Input label="עד מתי" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          <div className="mt-2 flex flex-wrap gap-2">
            <Chip on={due === today} onClick={() => setDue(today)}>היום</Chip>
            <Chip on={due === addDays(today, 1)} onClick={() => setDue(addDays(today, 1))}>מחר</Chip>
            <Chip on={!due} onClick={() => setDue('')}>בלי תאריך</Chip>
          </div>
        </div>
        <TextArea label="פרטים" name="note" defaultValue={task?.note} maxLength={1000} placeholder="לא חובה" />
        {task && <button type="button" className="press min-h-11 self-start rounded-full px-3 text-[15px] font-medium text-alarm" onClick={() => { onClose(); ask({ title: 'למחוק את המשימה?', body: task.title, yes: 'מחיקה', run: () => void tryAct('task.delete', { id: task.id }) }) }}>מחיקת המשימה</button>}
      </Sheet>
    </>
  )
}

function AreaForm({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (id: string) => void }) {
  const { act } = useTeam()
  return (
    <Sheet open={open} onClose={onClose} title="תחום חדש" description="משימות אפשר לשייך לתחום ולסנן לפיו." saveLabel="הוספה" save={async (f) => { const id = await act('area.add', { name: f.get('name') }); if (id) onAdded(id) }}>
      <Input label="שם התחום" name="name" required maxLength={30} />
    </Sheet>
  )
}

function Medic() {
  const { v, mamash, person, tryAct } = useTeam()
  const { date: today } = useClock()
  const names = useGlide<HTMLUListElement>()
  const [which, setWhich] = useState<'today' | 'tomorrow'>('today')
  const [busy, setBusy] = useState(false)
  const date = which === 'today' ? today : addDays(today, 1)
  const day = v.medic[date] ?? { count: 0, mine: false }
  const press = async () => { setBusy(true); await tryAct(day.mine ? 'medic.leave' : 'medic.join', { date }); setBusy(false) }
  return (
    <section data-row="medic" aria-label="מסדר חובש" className="panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-[20px] font-bold"><Icon icon={StethoscopeIcon} className="text-leaf" />מסדר חובש</h3>
        <GlassTabs aria-label="לאיזה יום" value={which} onValueChange={setWhich} options={[{ value: 'today', label: 'היום' }, { value: 'tomorrow', label: 'מחר' }]} />
      </div>
      <p className="mt-3 text-[16px]">
        <Swap>{day.count === 0 ? 'עוד אין נרשמים' : day.count === 1 ? 'נרשם אחד' : `${day.count} נרשמים`}</Swap>
      </p>
      <GlassButton size="lg" material="tinted" disabled={busy} onClick={press} className={`mt-4 w-full ${day.mine ? 'bg-[#b3261e] text-white' : 'bg-green text-white'}`}><Swap>{day.mine ? 'ביטול ההרשמה שלי' : 'הרשמה למסדר חובש'}</Swap></GlassButton>
      <p className="mt-3 text-[14px] text-soft">{mamash ? 'רק אתם, כממ״ש, רואים את השמות. הם נמחקים בסוף היום.' : 'רק הממ״ש רואה מי נרשם. הרשימה נמחקת בסוף היום.'}</p>
      {mamash && (
        <Fold open={!!day.who?.length}>
          <ul ref={names} className="relative mt-4 flex flex-col gap-2 border-t border-line pt-4">
            {day.who?.map((id) => <li key={id} data-row={id} className="flex items-center gap-3"><Avatar name={person(id)?.name ?? ''} size={34} /><span className="font-medium">{person(id)?.name}</span></li>)}
          </ul>
        </Fold>
      )}
    </section>
  )
}
