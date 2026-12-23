import { Add01Icon, ArrowLeft01Icon, ArrowRight01Icon, BookOpen01Icon, Compass01Icon, Dumbbell01Icon, LockIcon, PackageOpenIcon, Shield01Icon, Target02Icon, Tick02Icon } from '@hugeicons/core-free-icons'
import type { IconSvgElement } from '@hugeicons/react'
import { useEffect, useRef, useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { isTime, NAATS, naatName, runsNaat, showSeconds, soundsLikeTime, toSeconds, weekOf, type NaatKey, type Task, type Tracker } from '../../shared/core.ts'
import { Dot, useNews, withNews } from './news'
import { TaskForm, TaskList } from './tasks'
import { useClock, useTeam } from './team'
import { ago, Chip, Empty, Heading, Icon, Input, Sheet, Swap, TextArea, useConfirm, useGlide } from './ui'
import { Reach } from './people'

const ICONS: Record<NaatKey, IconSvgElement> = { pt: Dumbbell01Icon, nav: Compass01Icon, range: Target02Icon, infosec: LockIcon, education: BookOpen01Icon, safety: Shield01Icon, logistics: PackageOpenIcon }

export function Naats({ onOpen }: { onOpen: (key: NaatKey) => void }) {
  const { v, person } = useTeam()
  const { fresh } = useNews()
  const mine = NAATS.filter((n) => v.naats[n.key] === v.me)
  return (
    <div className="flex flex-col gap-5">
      <Heading title="נע״תים" detail={mine.length ? `באחריותך: ${mine.map((n) => n.name).join(', ')}` : 'לכל נע״ת יש כאן מקום משלו'} />
      <ul className="panel overflow-hidden py-1">
        {[...mine, ...NAATS.filter((n) => !mine.includes(n))].map((n) => {
          const holder = person(v.naats[n.key]), open = v.tasks.filter((t) => t.naat === n.key && !t.done).length
          return (
            <li key={n.key}>
              <button type="button" onClick={() => onOpen(n.key)} className="press flex min-h-[72px] w-full items-center gap-4 px-4 py-3 text-start">
                <span className={`relative grid size-12 shrink-0 place-items-center rounded-2xl ${holder?.id === v.me ? 'brand' : 'bg-tint text-leaf'}`}><Icon icon={ICONS[n.key]} size={24} /><Dot on={fresh.some((t) => t.naat === n.key)} className="-end-0.5 -top-0.5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-semibold">{naatName(n.key)}</span>
                  <span className="block text-[15px] text-soft">{holder ? holder.id === v.me ? 'שלך' : holder.name : 'עוד לא חולק'}{open > 0 && ` · ${open === 1 ? 'משימה פתוחה' : `${open} משימות פתוחות`}`}</span>
                </span>
                <Icon icon={ArrowLeft01Icon} className="text-soft" />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

type Tab = 'tables' | 'tasks' | 'posts'
export function NaatSpace({ naat, onBack }: { naat: NaatKey; onBack: () => void }) {
  const { v, manager, person, tryAct } = useTeam()
  const { fresh } = useNews()
  const [tab, setTab] = useState<Tab>('tables')
  const [open, setOpen] = useState<'table' | 'post' | 'task' | 'assign' | null>(null)
  const [form, setForm] = useState<{ task: Task | null; key: number } | null>(null)
  const runs = runsNaat(v, v.me, naat)
  const holder = person(v.naats[naat])
  const others = (id: string) => NAATS.filter((n) => n.key !== naat && v.naats[n.key] === id).map((n) => n.name).join(', ')
  const edit = (task: Task | null) => { setForm({ task, key: Date.now() }); setOpen('task') }
  const add = { tables: ['טבלה חדשה', () => setOpen('table')], tasks: ['משימה חדשה', () => edit(null)], posts: ['עדכון חדש', () => setOpen('post')] } as const
  return (
    <div className="flex flex-col gap-5">
      <div>
        <button type="button" onClick={onBack} className="press -ms-2 flex min-h-11 items-center gap-1 rounded-full pe-3 ps-1 text-[16px] font-medium text-leaf"><Icon icon={ArrowRight01Icon} />כל הנע״תים</button>
        <div className="mt-1 flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-[20px] brand"><Icon icon={ICONS[naat]} size={28} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[26px] leading-tight font-bold tracking-tight">{naatName(naat)}</h2>
            <p className="text-[15px] text-soft"><Swap>{holder ? holder.id === v.me ? 'באחריותך' : `באחריות ${holder.name}` : 'עוד לא חולק'}</Swap></p>
          </div>
          {holder && holder.id !== v.me && <span key={holder.id} className="swap"><Reach person={holder} /></span>}
        </div>
        {manager && <button type="button" onClick={() => setOpen('assign')} className="press mt-3 min-h-11 rounded-full bg-tint px-4 text-[15px] font-semibold text-leaf"><Swap>{holder ? 'החלפת אחראי' : 'בחירת אחראי'}</Swap></button>}
      </div>

      <div className="flex items-center justify-between gap-3">
        <GlassTabs size="lg" aria-label="מה להציג" value={tab} onValueChange={setTab} options={[{ value: 'tables', label: 'מעקב' }, { value: 'tasks', 'aria-label': withNews('משימות', fresh.some((t) => t.naat === naat)), label: <>משימות<Dot silent on={fresh.some((t) => t.naat === naat)} className="-end-2.5 -top-1" /></> }, { value: 'posts', label: 'עדכונים' }]} />
        {runs && <GlassButton size="lg" material="tinted" className="w-12 bg-green !px-0 text-white" aria-label={add[tab][0]} icon={<Icon icon={Add01Icon} />} onClick={add[tab][1]} />}
      </div>

      <div key={tab} className="arrive flex flex-col gap-5">
        {tab === 'tables' && <Tables naat={naat} runs={runs} />}
        {tab === 'tasks' && <TaskList inNaat tasks={v.tasks.filter((t) => t.naat === naat)} onOpen={edit} empty={<Empty bare title="אין משימות פתוחות" body={runs ? 'משימות שתוסיפו כאן יופיעו גם ברשימת המשימות של הצוות.' : undefined} />} />}
        {tab === 'posts' && <Posts naat={naat} runs={runs} />}
      </div>

      <NewTable open={open === 'table'} onClose={() => setOpen(null)} naat={naat} />
      <NewPost open={open === 'post'} onClose={() => setOpen(null)} naat={naat} />
      {form && <TaskForm key={form.key} open={open === 'task'} onClose={() => setOpen(null)} task={form.task} naat={naat} />}
      <Sheet open={open === 'assign'} onClose={() => setOpen(null)} title={`מי ${naatName(naat)}?`} description="לכל אחד נע״ת אחד. מי שכבר יש לו נע״ת יעבור לזה.">
        <div className="flex flex-wrap gap-2">
          {v.members.map((m) => <Chip key={m.id} on={holder?.id === m.id} onClick={() => { setOpen(null); void tryAct('naat.assign', { key: naat, id: m.id }) }}>{m.name}{others(m.id) && <span className="text-[13px] opacity-65">({others(m.id)})</span>}</Chip>)}
          {holder && <Chip on={false} onClick={() => { setOpen(null); void tryAct('naat.assign', { key: naat, id: null }) }}>בלי אחראי</Chip>}
        </div>
      </Sheet>
    </div>
  )
}

function Tables({ naat, runs }: { naat: NaatKey; runs: boolean }) {
  const { v } = useTeam()
  const list = useGlide<HTMLDivElement>()
  const { trackers } = v.spaces[naat]
  return (
    <div ref={list} className="relative flex flex-col gap-5">
      {trackers.map((t) => <Table key={t.id} t={t} naat={naat} runs={runs} />)}
      {!trackers.length && <div data-row="empty"><Empty title="אין עדיין טבלת מעקב" body={runs ? 'טבלה עוקבת אחרי כל אנשי הצוות לאורך שבועות הקורס: תוצאות, ציונים, או מי כבר ביצע.' : 'כשתהיה טבלה היא תופיע כאן.'} /></div>}
    </div>
  )
}

function Posts({ naat, runs }: { naat: NaatKey; runs: boolean }) {
  const { v, person, tryAct } = useTeam()
  const ask = useConfirm()
  const list = useGlide<HTMLUListElement>()
  const posts = v.spaces[naat].posts
  return (
    <>
      <ul ref={list} className="relative flex flex-col gap-3">
        {posts.map((p) => (
          <li key={p.id} data-row={p.id} className="panel p-4">
            <p className="text-[16px] break-words whitespace-pre-line">{p.text}</p>
            <div className="mt-2 flex items-center justify-between gap-3 text-[14px] text-soft">
              <span>{person(p.by)?.name ?? 'מי שעזב את הצוות'} · {ago(p.at)}</span>
              {runs && <button type="button" onClick={() => ask({ title: 'למחוק את העדכון?', body: p.text.slice(0, 120), yes: 'מחיקה', run: () => void tryAct('post.delete', { key: naat, id: p.id }) })} className="press min-h-11 rounded-full px-2 font-medium text-alarm">מחיקה</button>}
            </div>
          </li>
        ))}
        {!posts.length && <li data-row="empty"><Empty title="אין עדיין עדכונים" body={runs ? 'עדכון שתכתבו יגיע כהתראה לכל הצוות.' : undefined} /></li>}
      </ul>
    </>
  )
}
function NewPost({ open, onClose, naat }: { open: boolean; onClose: () => void; naat: NaatKey }) {
  const { act } = useTeam()
  return <Sheet open={open} onClose={onClose} title="עדכון חדש" description="יגיע כהתראה לכל הצוות." saveLabel="פרסום" save={(f) => act('post.add', { key: naat, text: f.get('text') })}><TextArea label="מה חדש" name="text" rows={4} required maxLength={1000} /></Sheet>
}

function NewTable({ open, onClose, naat }: { open: boolean; onClose: () => void; naat: NaatKey }) {
  const { act } = useTeam()
  const [kind, setKind] = useState<'number' | 'time' | 'check'>('number')
  return (
    <Sheet open={open} onClose={onClose} title="טבלת מעקב חדשה" saveLabel="יצירה" save={(f) => act('tracker.add', { key: naat, title: f.get('title'), kind, metrics: String(f.get('metrics')).split(/[,\n]/).map((x) => x.trim()) })}>
      <Input label="שם הטבלה" name="title" required maxLength={40} placeholder="למשל: ריצות" />
      <fieldset>
        <legend className="mb-1.5 px-1 text-[14px] font-medium">מה רושמים לכל אחד בכל שבוע</legend>
        <div className="flex flex-wrap gap-2"><Chip on={kind === 'number'} onClick={() => setKind('number')}>מספר</Chip><Chip on={kind === 'time'} onClick={() => setKind('time')}>זמן</Chip><Chip on={kind === 'check'} onClick={() => setKind('check')}>ביצע או לא</Chip></div>
      </fieldset>
      <Input label="אחרי מה עוקבים" name="metrics" required placeholder="מתח, מקבילים, טראפ בר" hint="כמה דברים? הפרידו בפסיקים." />
    </Sheet>
  )
}

function NewMetric({ open, onClose, t, naat, onAdded }: { open: boolean; onClose: () => void; t: Tracker; naat: NaatKey; onAdded: (id: string) => void }) {
  const { act } = useTeam()
  const [name, setName] = useState('')
  const [chosen, setChosen] = useState<boolean | null>(null)
  const time = chosen ?? soundsLikeTime(name)
  const close = () => { onClose(); setName(''); setChosen(null) }
  return (
    <Sheet open={open} onClose={close} title={`הוספה ל${t.title}`} saveLabel="הוספה" save={async () => { const id = await act('metric.add', { key: naat, id: t.id, name, ...(t.kind === 'number' && { time }) }); if (id) onAdded(id) }}>
      <Input label="אחרי מה עוקבים" name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={24} />
      {t.kind === 'number' && (
        <fieldset>
          <legend className="mb-1.5 px-1 text-[14px] font-medium">מה רושמים</legend>
          <div className="flex flex-wrap gap-2"><Chip on={!time} onClick={() => setChosen(false)}>מספר</Chip><Chip on={time} onClick={() => setChosen(true)}>זמן (דקות ושניות)</Chip></div>
        </fieldset>
      )}
    </Sheet>
  )
}

/** People down, weeks across, one measure at a time. */
function Table({ t, naat, runs }: { t: Tracker; naat: NaatKey; runs: boolean }) {
  const { v, tryAct } = useTeam()
  const { date: today } = useClock()
  const [picked, setPicked] = useState(t.metrics[0]!.id)
  const [adding, setAdding] = useState(false)
  const ask = useConfirm()
  const metric = t.metrics.find((m) => m.id === picked) ?? t.metrics[0]!
  const week = weekOf(v.team, today)
  const weeks = Array.from({ length: v.team.weeks }, (_, i) => i + 1)
  const values = t.values[metric.id] ?? {}
  const people = [...v.members].sort((a, b) => a.name.localeCompare(b.name, 'he'))
  const chips = useGlide<HTMLDivElement>()
  const box = useRef<HTMLDivElement>(null)
  // The current week is in view when the table opens.
  useEffect(() => {
    const head = box.current?.querySelector<HTMLElement>('[data-now]')
    if (head && box.current) box.current.scrollLeft += head.getBoundingClientRect().left - box.current.getBoundingClientRect().left - box.current.clientWidth * 0.3
  }, [])
  const timed = isTime(t, metric)
  const summary = (w: number) => {
    const list = people.map((p) => values[p.id]?.[w]).filter((x): x is number => x !== undefined)
    if (!list.length) return ''
    if (timed) return showSeconds(Math.round(list.reduce((a, b) => a + toSeconds(b), 0) / list.length))
    return t.kind === 'check' ? `${list.length}/${people.length}` : String(Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10)
  }
  const change = (id: string) => {
    const row = Object.entries(values[id] ?? {}).sort((a, b) => Number(a[0]) - Number(b[0]))
    if (timed) return row.length > 1 ? toSeconds(row[row.length - 1]![1]) - toSeconds(row[0]![1]) : null
    return row.length > 1 ? Math.round((row[row.length - 1]![1] - row[0]![1]) * 100) / 100 : null
  }
  const name = 'sticky start-0 z-10 bg-panel'
  return (
    <section data-row={t.id} className="panel overflow-hidden" aria-label={t.title}>
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <h3 className="text-[20px] font-bold break-words">{t.title}</h3>
        <span className="shrink-0 text-[15px] text-soft">שבוע {week} מתוך {v.team.weeks}</span>
      </div>
      <div ref={chips} className="tidy-scroll relative flex gap-2 overflow-x-auto px-4 pt-3 pb-1">
        {t.metrics.map((m) => <Chip key={m.id} data-row={m.id} on={m.id === metric.id} onClick={() => setPicked(m.id)}>{m.name}</Chip>)}
        {runs && <Chip data-row="add" on={false} onClick={() => setAdding(true)} aria-label="הוספת עמודת מעקב"><Icon icon={Add01Icon} size={16} /></Chip>}
      </div>
      <div ref={box} className="mt-2 overflow-x-auto overscroll-x-contain">
        <table key={metric.id} className="fade w-full border-separate border-spacing-0 text-[16px]">
          <thead>
            <tr className="text-[14px] text-soft">
              <th scope="col" className={`${name} min-w-32 px-4 py-2 text-start font-medium`}>שם</th>
              {t.kind === 'number' && <th scope="col" className="min-w-16 px-1 py-2 font-medium">שיפור</th>}
              {weeks.map((w) => <th key={w} scope="col" data-now={w === week || undefined} className={`min-w-14 px-1 py-2 font-medium ${w === week ? 'text-leaf' : ''}`}>ש׳ {w}</th>)}
            </tr>
          </thead>
          <tbody>
            {people.map((p) => {
              const diff = change(p.id)
              // Less time is better, more of anything else is.
              const better = !!diff && (timed ? diff < 0 : diff > 0), size = diff === null ? '' : timed ? showSeconds(Math.abs(diff)) : Math.abs(diff)
              return (
                <tr key={p.id}>
                  <th scope="row" className={`${name} max-w-36 border-t border-line px-4 py-1 text-start font-medium`}><span className="line-clamp-2 break-words">{p.name}</span></th>
                  {t.kind === 'number' && <td className="border-t border-line text-center font-semibold tabular-nums"><bdi dir="ltr" className={better ? 'text-leaf' : 'text-soft'}>{diff === null ? '' : diff > 0 ? `+${size}` : diff < 0 ? `−${size}` : '0'}</bdi></td>}
                  {weeks.map((w) => (
                    <td key={w} className={`border-t border-line p-0.5 text-center tabular-nums ${w === week ? 'bg-tint/60' : ''}`}>
                      <Cell kind={timed ? 'time' : t.kind} value={values[p.id]?.[w]} editable={runs} label={`${p.name}, ${metric.name}, שבוע ${w}`} save={(value) => tryAct('tracker.set', { key: naat, id: t.id, metric: metric.id, member: p.id, week: w, value })} />
                    </td>
                  ))}
                </tr>
              )
            })}
            <tr className="font-semibold text-leaf">
              <th scope="row" className={`${name} border-t border-line px-4 py-3 text-start font-semibold`}>{t.kind === 'check' ? 'ביצעו' : 'ממוצע'}</th>
              {t.kind === 'number' && <td className="border-t border-line" />}
              {weeks.map((w) => <td key={w} className="border-t border-line text-center tabular-nums"><bdi dir="ltr">{summary(w)}</bdi></td>)}
            </tr>
          </tbody>
        </table>
      </div>
      {runs && (
        <div className="flex flex-wrap gap-x-2 border-t border-line px-2 py-1 text-[15px] font-medium text-alarm">
          {t.kind === 'number' && <button type="button" className="press min-h-11 rounded-full px-3 text-leaf" onClick={() => void tryAct('metric.time', { key: naat, id: t.id, metric: metric.id, time: !timed })}><Swap>{timed ? 'לרשום כמספר' : 'לרשום כזמן'}</Swap></button>}
          {t.metrics.length > 1 && <button type="button" className="press min-h-11 rounded-full px-3" onClick={() => ask({ title: `למחוק את "${metric.name}"?`, body: 'כל התוצאות שנרשמו בעמודה הזאת יימחקו.', yes: 'מחיקה', run: () => void tryAct('metric.delete', { key: naat, id: t.id, metric: metric.id }) })}>מחיקת {metric.name}</button>}
          <button type="button" className="press min-h-11 rounded-full px-3" onClick={() => ask({ title: `למחוק את הטבלה "${t.title}"?`, body: 'כל התוצאות שבה יימחקו.', yes: 'מחיקה', run: () => void tryAct('tracker.delete', { key: naat, id: t.id }) })}>מחיקת הטבלה</button>
        </div>
      )}
      <NewMetric open={adding} onClose={() => setAdding(false)} t={t} naat={naat} onAdded={setPicked} />
    </section>
  )
}

/** The phone's number pad has no colon, so it comes by itself: 1424 is 14:24. */
const asTime = (typed: string) => {
  const d = typed.replace(/\D/g, '').replace(/^0+/, '').slice(0, 5)
  return d && `${d.slice(0, -2) || 0}:${d.slice(-2).padStart(2, '0')}`
}
function Cell({ kind, value, editable, label, save }: { kind: Tracker['kind'] | 'time'; value: number | undefined; editable: boolean; label: string; save: (value: number | null) => Promise<boolean> }) {
  // What is typed stays on screen until the server has answered; if it refuses, the old value returns.
  const [draft, setDraft] = useState<string | null>(null)
  const time = kind === 'time'
  const shown = value === undefined ? '' : time ? showSeconds(toSeconds(value)) : String(value)
  if (kind === 'check') {
    const mark = <Icon icon={Tick02Icon} size={22} className={`mx-auto text-leaf transition-[opacity,scale] duration-200 ${value ? '' : 'scale-50 opacity-0'}`} />
    if (!editable) return <span className="grid h-11 place-items-center">{mark}<span className="sr-only">{value ? 'ביצע' : 'לא ביצע'}</span></span>
    return <button type="button" role="checkbox" aria-checked={!!value} aria-label={label} onClick={() => void save(value ? null : 1)} className={`press mx-auto grid h-11 w-full min-w-12 place-items-center rounded-xl ${value ? 'bg-tint' : 'bg-current/5'}`}>{mark}</button>
  }
  if (!editable) return <span className="grid h-11 place-items-center">{shown}</span>
  const commit = async () => {
    if (draft === null) return
    const text = time ? draft : draft.trim().replace(',', '.')
    if (text !== shown) await save(text === '' ? null : Number(text.replace(':', '.')))
    setDraft(null)
  }
  return (
    <input aria-label={label} inputMode={time ? 'numeric' : 'decimal'} enterKeyHint="next" value={draft ?? shown} placeholder={time ? '0:00' : undefined}
      onChange={(e) => setDraft(time ? asTime(e.target.value) : e.target.value.replace(/[^\d.,]/g, '').slice(0, 7))}
      onFocus={(e) => e.target.select()} onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { setDraft(null); return }
        if (e.key !== 'Enter') return
        // Enter goes down the week, person by person.
        const cell = e.currentTarget.closest('td')!, row = cell.parentElement as HTMLTableRowElement
        const below = (row.nextElementSibling as HTMLTableRowElement | null)?.cells[cell.cellIndex]?.querySelector('input')
        if (below) below.focus(); else e.currentTarget.blur()
      }}
      className="h-11 w-full min-w-12 rounded-xl bg-current/5 text-center outline-none placeholder:text-transparent focus:placeholder:text-soft/60 focus:bg-panel focus:outline-2 focus:outline-green" />
  )
}
