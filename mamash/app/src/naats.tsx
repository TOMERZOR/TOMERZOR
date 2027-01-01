import { Add01Icon, ArrowLeft01Icon, Certificate01Icon, GoogleSheetIcon, Tick02Icon } from '@hugeicons/core-free-icons'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { GlassMenu, GlassMenuContent, GlassMenuItem, GlassMenuTrigger } from '@/components/liquid-glass/glass-menu'
import { toast } from '@/components/liquid-glass/glass-toast'
import { inApp, isFixed, isTime, isWide, naatName, runsNaat, showSeconds, soundsLikeTime, teamTitles, titlesOf, toSeconds, underOf, weekOf, type NaatKey, type SeenTask, type Title, type Tracker, type View } from '../../shared/core.ts'
import { ExamFields, examOf, Exams, examsOf } from './exams'
import { handOver, tableFile } from './excel'
import { Swap, useKept, useTurned } from './motion'
import { Dot, useNews, withNews } from './news'
import { Choose, Reported, ReportForm, sumOf, Upward } from './reports'
import { Fold, Rows } from './settle'
import { closed, TaskList, TaskPane } from './tasks'
import { useClock, useTeam } from './team'
import { Chip, DoneFold, Empty, Group, Heading, Icon, Input, More, naatIcon, Sheet, useConfirm, useFound } from './ui'
import { Compose, UpdateList } from './updates'
import { Reach } from './people'

/** Who has one of the course's titles, when they are in another team. */
export const holderElsewhere = (v: View, key: NaatKey) => { const { holder } = v.wide?.find((t) => t.key === key) ?? {}; return holder && !v.naats[key] ? `${holder.name}, צוות ${holder.team}` : undefined }

/** Those of the course that there is something to see of. One that nobody has is only for whoever chooses. */
export const wideFor = (v: View) => (v.wide ?? []).filter((t) => v.leads || t.holder || v.spaces[t.key].posts.length)

export function Naats({ onOpen }: { onOpen: (key: NaatKey) => void }) {
  const { v, manager, person } = useTeam()
  const { fresh } = useNews()
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState<NaatKey | null>(null)
  const [choosing, setChoosing] = useState<{ key: NaatKey; open: boolean } | null>(null)
  useFound(added)
  const own = (n: Title) => v.naats[n.key] === v.me, mine = titlesOf(v).filter(own)
  const kept = useKept()
  // Those that nobody has yet wait behind one line, until there is somebody to give them to.
  const all = wideFor(v), taken = (n: Title) => !!v.wide.find((t) => t.key === n.key)?.holder || v.spaces[n.key].posts.length > 0
  const wide = all.filter(taken), none = all.filter((n) => !taken(n))
  const [showNone, setShowNone] = useState(!wide.length)
  const row = (n: Title) => {
    const holder = person(v.naats[n.key]), open = v.tasks.filter((t) => t.naat === n.key && !closed(t)).length
    const free = isWide(n.key) && v.leads && !v.wide.find((t) => t.key === n.key)?.holder
    return (
      <li key={n.key} data-row={n.key} className="flex items-center">
        <button type="button" onClick={() => onOpen(n.key)} className="press flex min-h-[72px] min-w-0 flex-1 items-center gap-4 px-4 py-3 text-start">
          <span className="relative shrink-0"><span data-keep={n.key} aria-hidden className={`grid size-12 place-items-center rounded-2xl ${own(n) ? 'brand' : 'bg-tint text-leaf'}`}><Icon icon={naatIcon(n.key)} size={24} /></span><Dot on={fresh.some((t) => t.naat === n.key)} className="-end-0.5 -top-0.5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-semibold break-words"><span data-keep={`${n.key}-name`}>{naatName(v, n.key)}</span></span>
            <span className="block text-[15px] text-soft">{own(n) ? 'שלך' : holder?.name ?? holderElsewhere(v, n.key) ?? 'עוד לא חולק'}{open > 0 && ` · ${open === 1 ? 'משימה פתוחה' : `${open} משימות פתוחות`}`}</span>
          </span>
          {!free && <Icon icon={ArrowLeft01Icon} className="text-soft" />}
        </button>
        <Rows as="span" className="shrink-0">{free && <span key="choose" data-row="choose" className="block pe-4"><button type="button" onClick={() => setChoosing({ key: n.key, open: true })} aria-label={`בחירת ${naatName(v, n.key)}`} className="press min-h-11 rounded-full bg-tint px-4 text-[15px] font-semibold text-leaf">בחירה</button></span>}</Rows>
      </li>
    )
  }
  return (
    <div ref={kept} className="flex flex-col gap-5">
      <Heading title="נע״תים" detail={mine.length ? `באחריותך: ${mine.map((n) => (isWide(n.key) ? `${n.name} מסלולי` : n.name)).join(', ')}` : 'לכל נע״ת יש כאן מקום משלו'}>
        {manager && <GlassButton size="lg" material="tinted" className="bg-green text-on" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={() => setAdding(true)}>נע״ת</GlassButton>}
      </Heading>
      <Rows className="panel overflow-hidden py-1">{[...teamTitles(v)].sort((a, b) => Number(own(b)) - Number(own(a))).map(row)}</Rows>
      <Fold open={all.length > 0}>
        <section aria-labelledby="wide">
          <h3 id="wide" className="px-1 text-[20px] font-bold">נע״תים מסלוליים</h3>
          <p className="px-1 text-[15px] text-soft">כל אחד אחראי על נושא אחד בכל המסלול, והנע״תים של הצוותים מדווחים לו.{v.leads && ' הבחירה אצלך, מכל הצוותים.'}</p>
          <Fold open={wide.length > 0}><Rows className="panel mt-3 overflow-hidden py-1">{wide.map(row)}</Rows></Fold>
          <div className="pt-2"><DoneFold label={`עוד לא חולקו (${none.length})`} any={none.length > 0} open={showNone} toggle={setShowNone}>{none.map(row)}</DoneFold></div>
        </section>
      </Fold>
      {choosing && <Choose naat={choosing.key} open={choosing.open} onClose={() => setChoosing({ ...choosing, open: false })} />}
      {manager && <NewNaat open={adding} onClose={() => setAdding(false)} onAdded={setAdded} />}
    </div>
  )
}
function NewNaat({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (key: NaatKey) => void }) {
  const { v, act } = useTeam()
  const [wide, setWide] = useState(false)
  return (
    <Sheet open={open} onClose={onClose} title="נע״ת חדש" saveLabel="הוספה" done="נוסף" save={(f) => act('naat.add', { name: f.get('name'), wide })} onSaved={(key) => { if (key) setTimeout(onAdded, 520, key) }}>
      {v.leads && (
        <Group label="איפה">
          <div className="flex flex-wrap gap-2"><Chip on={!wide} onClick={() => setWide(false)}>בצוות שלנו</Chip><Chip on={wide} onClick={() => setWide(true)}>בכל המסלול</Chip></div>
          <p className="mt-2 px-1 text-[14px] opacity-70"><Swap>{wide ? 'אחראי אחד לכל המסלול. מה שהוא מפרסם מגיע לכל הצוותים.' : 'מקום משלו בצוות: טבלאות מעקב, משימות ועדכונים.'}</Swap></p>
        </Group>
      )}
      <Input label="שם" name="name" required maxLength={30} placeholder={wide ? 'למשל: כושר קרבי' : 'למשל: תרבות'} hint="את האחראי בוחרים אחר כך, בתוך הנע״ת." />
    </Sheet>
  )
}
/** The name of a title that was added, and taking it away. */
function EditNaat({ open, onClose, title }: { open: boolean; onClose: () => void; title: Title }) {
  const { v, act, tryAct } = useTeam()
  const ask = useConfirm()
  const { key, name } = title, wide = isWide(key)
  const remove = () => { onClose(); ask({ title: `למחוק את ${naatName(v, key)}?`, body: wide ? 'הנע״ת יימחק אצל כל הצוותים.' : 'טבלאות המעקב והעדכונים שלו יימחקו. המשימות והמבחנים שלו יישארו במסך המשימות.', yes: 'מחיקה', run: () => void tryAct('naat.delete', { key }) }) }
  return (
    <Sheet open={open} onClose={onClose} title="עריכת הנע״ת" description={wide ? 'השם משתנה אצל כל הצוותים.' : undefined} save={(f) => act('naat.rename', { key, name: f.get('name') })}>
      <Input label="שם" name="name" defaultValue={name} required maxLength={30} />
      <button type="button" className="press min-h-11 self-start rounded-full px-3 text-[15px] font-medium text-alarm" onClick={remove}>מחיקת הנע״ת</button>
    </Sheet>
  )
}

type Tab = 'tables' | 'tasks' | 'posts' | 'reports'
export function NaatSpace({ naat }: { naat: NaatKey }) {
  const { v, manager, person, tryAct } = useTeam()
  const { fresh, updates } = useNews()
  // One of the whole course has nobody of its own to keep a table of.
  const wide = isWide(naat), away = holderElsewhere(v, naat), title = titlesOf(v).find((n) => n.key === naat)!
  const runs = runsNaat(v, v.me, naat)
  const [chosen, setTab] = useState<Tab>(wide ? (runs ? 'reports' : 'posts') : 'tables')
  // (What is reported is for whoever has the title. It may have just gone to somebody else.)
  const tab = chosen === 'reports' && !runs ? 'posts' : chosen
  const [open, setOpen] = useState<'table' | 'post' | 'task' | 'assign' | 'edit' | 'report' | null>(null)
  const [form, setForm] = useState<{ task: SeenTask | null; key: number } | null>(null)
  const holder = person(v.naats[naat])
  // (Where the team has nobody for a subject its ממ״ש reports. A subject the team has is reported from its own place.)
  const reports = wide && manager && !runs && !!v.wide.find((t) => t.key === naat)?.holder && !underOf(v, naat)
  const kept = useKept()
  const turned = useTurned(tab)
  const others = (id: string) => teamTitles(v).filter((n) => n.key !== naat && v.naats[n.key] === id).map((n) => n.name).join(', ')
  const edit = (task: SeenTask | null) => { setForm({ task, key: Date.now() }); setOpen('task') }
  const [what, setWhat] = useState<Followed>('exam')
  const add = { tables: ['מעקב חדש', () => setOpen('table')], tasks: ['משימה חדשה', () => edit(null)], posts: ['עדכון חדש', () => setOpen('post')], reports: ['בקשת דיווח', () => setOpen('post')] } as const
  /** Where there is nothing yet, what to press says so in words, and there is no second one for the same thing. */
  const none = tab === 'tables' ? !v.spaces[naat].trackers.length && !examsOf(v, naat).length : tab === 'tasks' ? !v.tasks.some((t) => t.naat === naat) : tab === 'posts' && !updates.some((p) => p.key === naat)
  /**
   * What can be followed is of two kinds, and which one is asked first: the button itself opens into the two, and the
   * pane that comes after has only the questions of the one that was chosen.
   */
  const kinds = (face: ReactNode, className: string, label?: string) => (
    <GlassMenu>
      {/* (Painted in its own colour, as the other buttons that add are: the glass takes it, and the menu's glass after it.) */}
      <GlassMenuTrigger data-glass-fill="" aria-label={label} className={`fill-green text-on! ${className}`}>{face}</GlassMenuTrigger>
      <GlassMenuContent align="end">
        <GlassMenuItem className="menu-row" onSelect={() => { setWhat('exam'); setOpen('table') }}><Icon icon={Certificate01Icon} size={18} />מבחן או הסמכה</GlassMenuItem>
        <GlassMenuItem className="menu-row" onSelect={() => { setWhat('table'); setOpen('table') }}><Icon icon={GoogleSheetIcon} size={18} />טבלה לאורך השבועות</GlassMenuItem>
      </GlassMenuContent>
    </GlassMenu>
  )
  const begin = runs && none && (tab === 'tables' ? kinds(<><Icon icon={Add01Icon} />{add.tables[0]}</>, '') : <GlassButton size="lg" material="tinted" className="bg-green text-on" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={add[tab][1]}>{add[tab][0]}</GlassButton>)
  return (
    <div ref={kept} className="flex flex-col gap-5">
      {/* (The way back stands alone above: the נע״ת's own picture and name need the whole row.) */}
      <div className="pt-15">
        <Rows as="div" className="flex items-center gap-4">
          <span data-keep={naat} aria-hidden className={`grid size-14 shrink-0 place-items-center rounded-[18.7px] ${holder?.id === v.me ? 'brand' : 'bg-tint text-leaf'}`}><Icon icon={naatIcon(naat)} size={28} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[28px] leading-[1.15] font-semibold tracking-tight break-words"><span data-keep={`${naat}-name`}>{naatName(v, naat)}</span></h2>
            <p className="text-[15px] text-soft"><Swap>{holder ? holder.id === v.me ? 'באחריותך' : `באחריות ${holder.name}` : away ? `באחריות ${away}` : 'עוד לא חולק'}</Swap></p>
          </div>
          {holder && holder.id !== v.me && <span key={holder.id} data-row={holder.id}><Reach person={holder} /></span>}
        </Rows>
        {(wide ? v.leads || reports : manager) && (
          <div className="mt-3 flex flex-wrap gap-2 text-[15px] font-semibold text-leaf">
            {reports && <button type="button" onClick={() => setOpen('report')} className="press min-h-11 rounded-full bg-green px-5 text-on">דיווח</button>}
            {(!wide || v.leads) && <button type="button" onClick={() => setOpen('assign')} className="press min-h-11 rounded-full bg-tint px-4"><Swap>{holder || away ? 'החלפת אחראי' : 'בחירת אחראי'}</Swap></button>}
            {(!wide || v.leads) && !isFixed(title) && <button type="button" onClick={() => setOpen('edit')} className="press min-h-11 rounded-full bg-tint px-4">עריכה</button>}
          </div>
        )}
        {!wide && runs && <Upward naat={naat} />}
      </div>

      <Rows as="div" className="flex min-h-12 items-center justify-between gap-3">
        <div data-row="tabs"><GlassTabs size="lg" aria-label="מה להציג" value={tab} onValueChange={setTab} options={[...(wide ? [...(runs ? [{ value: 'reports' as const, label: 'דיווחים' }] : []), { value: 'posts' as const, label: 'עדכונים' }] : [{ value: 'tables' as const, label: 'מעקב' }]), { value: 'tasks', 'aria-label': withNews('משימות', fresh.some((t) => t.naat === naat)), label: <>משימות<Dot silent on={fresh.some((t) => t.naat === naat)} className="-end-2.5 -top-1" /></> }, ...(wide ? [] : [{ value: 'posts' as const, label: 'עדכונים' }])]} /></div>
        {runs && !none && <span key={tab === 'tables' ? 'kinds' : 'add'} data-row={tab === 'tables' ? 'kinds' : 'add'}>{tab === 'tables' ? kinds(<Icon icon={Add01Icon} />, 'w-12 px-0', add.tables[0]) : <GlassButton size="lg" material="tinted" className="w-12 bg-green !px-0 text-on" aria-label={add[tab][0]} icon={<Icon icon={Add01Icon} />} onClick={add[tab][1]} />}</span>}
      </Rows>

      <div key={tab} className={`${turned} flex flex-col gap-5`}>
        {tab === 'tables' && <Tables naat={naat} runs={runs} begin={begin} />}
        {tab === 'reports' && <Reported naat={naat} />}
        {tab === 'tasks' && <TaskList inNaat tasks={v.tasks.filter((t) => t.naat === naat)} onOpen={edit} empty={<Empty bare title="אין משימות פתוחות" body={wide ? (runs ? 'משימה שתוסיפו כאן תגיע לכל הצוותים, וכל צוות יסמן כשסיים.' : 'משימה לכל הצוותים תופיע כאן.') : runs ? 'משימות שתוסיפו כאן יופיעו גם ברשימת המשימות של הצוות.' : undefined}>{begin}</Empty>} />}
        {tab === 'posts' && <UpdateList items={updates.filter((p) => p.key === naat)} empty={<Empty title="אין עדיין עדכונים" body={wide ? (runs ? 'מה שתכתבו כאן יגיע כהתראה לכל הצוותים שבאפליקציה.' : 'עדכון לכל הצוותים יופיע כאן.') : runs ? 'כותבים פעם אחת, כולם מקבלים התראה ועונים בלחיצה.' : undefined}>{begin}</Empty>} />}
      </div>

      <NewTable open={open === 'table'} onClose={() => setOpen(null)} naat={naat} what={what} />
      {runs && <Compose open={open === 'post'} onClose={() => setOpen(null)} naat={naat} whom={!wide ? undefined : tab === 'reports' ? 'naats' : 'all'} />}
      {reports && <ReportForm over={naat} open={open === 'report'} onClose={() => setOpen(null)} />}
      {form && <TaskPane key={form.key} open={open === 'task'} onClose={() => setOpen(null)} task={form.task} naat={naat} />}
      {wide ? <Choose naat={naat} open={open === 'assign'} onClose={() => setOpen(null)} /> : <Sheet open={open === 'assign'} onClose={() => setOpen(null)} title={`מי ${naatName(v, naat)}?`} description="לכל אחד נע״ת אחד. מי שכבר יש לו נע״ת יעבור לזה.">
        <div className="flex flex-wrap gap-2">
          {v.members.filter(inApp).map((m) => <Chip key={m.id} on={holder?.id === m.id} onClick={() => { setOpen(null); void tryAct('naat.assign', { key: naat, id: m.id }) }}>{m.name}{others(m.id) && <span className="text-[13px] opacity-65">({others(m.id)})</span>}</Chip>)}
          {holder && <Chip on={false} onClick={() => { setOpen(null); void tryAct('naat.assign', { key: naat, id: null }) }}>בלי אחראי</Chip>}
        </div>
      </Sheet>}
      {manager && <EditNaat open={open === 'edit'} onClose={() => setOpen(null)} title={title} />}
    </div>
  )
}

function Tables({ naat, runs, begin }: { naat: NaatKey; runs: boolean; begin: React.ReactNode }) {
  const { v } = useTeam()
  const { trackers } = v.spaces[naat], exams = examsOf(v, naat).length > 0
  return (
    <Rows as="div" className="flex flex-col gap-5">
      {exams && <section key="exams" data-row="exams" aria-label="מבחנים והסמכות"><Exams naat={naat} /></section>}
      {trackers.map((t) => <Table key={t.id} t={t} naat={naat} runs={runs} />)}
      {!trackers.length && !exams && <div data-row="empty"><Empty title="אין עדיין מעקב" body={runs ? 'מבחן או הסמכה: מי עבר, מי ביצע, מי צריך מועד ב׳ או ג׳, וציון לכל אחד. טבלה: תוצאות של כולם לאורך שבועות הקורס.' : 'כשיהיו מבחן, הסמכה או טבלה הם יופיעו כאן.'}>{begin}</Empty></div>}
    </Rows>
  )
}

/** What a נע״ת follows: who passed an exam or a certification, or numbers week by week. */
type Followed = 'exam' | 'table'
function NewTable({ open, onClose, naat, what }: { open: boolean; onClose: () => void; naat: NaatKey; what: Followed }) {
  const { act } = useTeam()
  const [kind, setKind] = useState<'number' | 'time' | 'check'>('number')
  return (
    <Sheet open={open} onClose={onClose} title={what === 'exam' ? 'מבחן או הסמכה' : 'טבלה לאורך השבועות'} saveLabel="יצירה" done="נוצר" save={(f) => (what === 'exam' ? act('exam.add', { ...examOf(f), naat }) : act('tracker.add', { key: naat, title: f.get('title'), kind, metrics: String(f.get('metrics')).split(/[,\n]/).map((x) => x.trim()) }))}>
      {what === 'exam' ? <div key="exam" data-row="exam"><ExamFields /></div> : <div key="table" data-row="table" className="flex flex-col gap-4">
      <Input label="שם הטבלה" name="title" required maxLength={40} placeholder="למשל: ריצות" />
      <Group label="מה רושמים לכל אחד בכל שבוע">
        <div className="flex flex-wrap gap-2"><Chip on={kind === 'number'} onClick={() => setKind('number')}>מספר</Chip><Chip on={kind === 'time'} onClick={() => setKind('time')}>זמן</Chip><Chip on={kind === 'check'} onClick={() => setKind('check')}>ביצע או לא</Chip></div>
      </Group>
      <Input label="מה מודדים" name="metrics" required placeholder="מתח, מקבילים, טראפ בר" hint="כמה דברים? הפרידו בפסיקים." />
      </div>}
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
    <Sheet open={open} onClose={close} title={`הוספה ל${t.title}`} saveLabel="הוספה" done="נוסף" save={() => act('metric.add', { key: naat, id: t.id, name, ...(t.kind === 'number' && { time }) })} onSaved={(id) => { if (id) onAdded(id) }}>
      <Input label="אחרי מה עוקבים" name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={24} />
      {t.kind === 'number' && (
        <Group label="מה רושמים">
          <div className="flex flex-wrap gap-2"><Chip on={!time} onClick={() => setChosen(false)}>מספר</Chip><Chip on={time} onClick={() => setChosen(true)}>זמן (דקות ושניות)</Chip></div>
        </Group>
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
  const box = useRef<HTMLDivElement>(null)
  // The current week is in view when the table opens.
  useEffect(() => {
    const head = box.current?.querySelector<HTMLElement>('[data-now]')
    if (head && box.current) box.current.scrollLeft += head.getBoundingClientRect().left - box.current.getBoundingClientRect().left - box.current.clientWidth * 0.3
  }, [])
  const timed = isTime(t, metric)
  const change = (id: string) => {
    const row = Object.entries(values[id] ?? {}).sort((a, b) => Number(a[0]) - Number(b[0]))
    if (timed) return row.length > 1 ? toSeconds(row[row.length - 1]![1]) - toSeconds(row[0]![1]) : null
    return row.length > 1 ? Math.round((row[row.length - 1]![1] - row[0]![1]) * 100) / 100 : null
  }
  const toExcel = async () => {
    try { if (await handOver(tableFile(t, naat, v, today, metric.id))) toast.success('הקובץ ירד') } catch { toast.error('הקובץ לא נוצר. נסו שוב') }
  }
  const name = 'sticky start-0 z-10 bg-panel'
  return (
    <section data-row={t.id} className="panel overflow-hidden" aria-label={t.title}>
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <h3 className="text-[20px] font-bold break-words">{t.title}</h3>
        <span className="shrink-0 text-[15px] text-soft">שבוע {week} מתוך {v.team.weeks}</span>
      </div>
      <Rows as="div" className="tidy-scroll flex gap-2 overflow-x-auto px-4 pt-3 pb-1">
        {t.metrics.map((m) => <Chip key={m.id} data-row={m.id} on={m.id === metric.id} onClick={() => setPicked(m.id)}>{m.name}</Chip>)}
        {runs && <Chip data-row="add" on={false} onClick={() => setAdding(true)} aria-label="הוספת עמודת מעקב"><Icon icon={Add01Icon} size={16} /></Chip>}
      </Rows>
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
              {weeks.map((w) => <td key={w} className="border-t border-line text-center tabular-nums"><bdi dir="ltr">{sumOf(v, t, metric, w)}</bdi></td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="border-t border-line px-3 py-1">
        <button type="button" onClick={() => void toExcel()} className="press flex min-h-12 items-center gap-2 rounded-full px-1 text-[16px] font-medium text-leaf"><Icon icon={GoogleSheetIcon} />ייצוא לאקסל</button>
      </div>
      {runs && (
        <More label="עריכת הטבלה" className="border-t border-line px-3 py-1">
          <div className="flex flex-col items-start pb-1 text-[16px] font-medium text-alarm">
            {t.kind === 'number' && <button type="button" className="press min-h-12 rounded-full px-1 text-leaf" onClick={() => void tryAct('metric.time', { key: naat, id: t.id, metric: metric.id, time: !timed })}><Swap>{timed ? 'לרשום כמספר' : 'לרשום כזמן'}</Swap></button>}
            {t.metrics.length > 1 && <button type="button" className="press min-h-12 rounded-full px-1" onClick={() => ask({ title: `למחוק את "${metric.name}"?`, body: 'כל התוצאות שנרשמו בעמודה הזאת יימחקו.', yes: 'מחיקה', run: () => void tryAct('metric.delete', { key: naat, id: t.id, metric: metric.id }) })}>מחיקת {metric.name}</button>}
            <button type="button" className="press min-h-12 rounded-full px-1" onClick={() => ask({ title: `למחוק את הטבלה "${t.title}"?`, body: 'כל התוצאות שבה יימחקו.', yes: 'מחיקה', run: () => void tryAct('tracker.delete', { key: naat, id: t.id }) })}>מחיקת הטבלה</button>
          </div>
        </More>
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
      className="h-11 w-full min-w-12 rounded-xl bg-current/5 text-center outline-none placeholder:text-transparent focus:placeholder:text-soft/60 focus:bg-panel focus:outline-2 focus:outline-solid focus:outline-green" />
  )
}
