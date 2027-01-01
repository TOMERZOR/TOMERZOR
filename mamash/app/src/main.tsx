import { Calendar03Icon, CheckListIcon, Home01Icon, Notification01Icon, StarAward01Icon } from '@hugeicons/core-free-icons'
import { StrictMode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type SyntheticEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { GlassButton, GlassTabs, setGlassTempo } from '@/components/liquid-glass'
import { followGlass } from '@/components/liquid-glass/glass-layer'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { addDays, ALREADY, clock, inApp, isManager, isPoll, MEDICAL, NAATS, naatName, showPhone, teamTitles, titlesOf, type NaatKey, type Title } from '../../shared/core.ts'
import { DEMO, demo, join, joinInfo, pair, Refused, server, setup, type Backend } from './api'
import { BoardPage, keptBoard } from './board'
import { EmblemPicker } from './emblem'
import { Home, type Way } from './home'
import { holderElsewhere, Naats, NaatSpace, wideFor } from './naats'
import { Dot, NewsProvider, useAdded, useNews, withNews } from './news'
import { People, Reach } from './people'
import { renew } from './push'
import { Schedule } from './schedule'
import { CourseFields, Settings } from './settings'
import { Fold } from './settle'
import { keepFresh, keepPlace, lastPlace, unsaved } from './fresh'
import { examsOf } from './exams'
import { MEMOS } from './memos'
import { InGlass, Swap, thePage, wave } from './motion'
import { opened } from './opening'
import { ROAD, RoadPage } from './road'
import { asked, Screens, wentBack } from './screen'
import { useSearch, type Layer } from './search'
import { EXAMS, inside, Tasks } from './tasks'
import { forget, messageOf, TeamProvider, TOKEN, useClock, useTeam } from './team'
import { ago, Beam, Chip, Confirms, dayName, firstLine, Doings, Group, Icon, Input, Logo, nearTop, toTop, useDoing, useLevel, Wrong, type Badge } from './ui'
import { Updates } from './updates'
import { FIRST, NAME } from './which'
import './styles.css'

setGlassTempo('quick')

/**
 * A dark edge behind the clock. An icon's page runs up to the edge of the screen, where the clock is always
 * white, and what is scrolled goes under it. In a browser, on Android and with an older icon the page starts
 * below the clock, and this is not there. (An iPhone mostly keeps a press here to itself: see useLevel.)
 */
const Clock = () => <div aria-hidden data-glass-skip="" onClick={() => toTop(true)} className="clock" />

/** The glass of the top row stays with its fields while they grow and shrink. */
const follow = (e: SyntheticEvent<HTMLElement>) => followGlass(e.currentTarget)

/** The rays in the corners of team 5's painted door, in the team's colour, on the screens where one comes in. */
function Rays() {
  const [under, setUnder] = useState(false)
  const top = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const look = () => setUnder(!!top.current?.offsetHeight)
    look()
    window.addEventListener('resize', look)
    return () => window.removeEventListener('resize', look)
  }, [])
  return (
    <>
      <div ref={top} aria-hidden className="absolute top-0 h-(--top)" />
      <svg aria-hidden className="pointer-events-none absolute inset-x-0 top-(--top) -z-10 h-56 w-full overflow-visible" viewBox="0 0 400 220" preserveAspectRatio="none">
        <path d={under ? 'M0 74 200-38V-900H0Z M400 74 200-38V-900H400Z' : 'M0 22 116 8 0 84Z M400 22 284 8 400 84Z'} fill={under ? 'var(--sky, var(--ray))' : 'var(--ray)'} />
        <path d="M0 108 58 92 0 158Z M400 108 342 92 400 158Z" fill="var(--ray)" opacity=".85" />
      </svg>
    </>
  )
}

// ---------- Where the person is ----------

const TABS = [['home', 'בית', Home01Icon], ['schedule', 'לוז', Calendar03Icon], ['tasks', 'משימות', CheckListIcon], ['naats', 'נע״תים', StarAward01Icon]] as const
type Tab = (typeof TABS)[number][0]
/** What has no tab: the updates are behind the bell, the rest is in the home screen. */
const ASIDE = { updates: 'עדכונים', team: 'הצוות', settings: 'הגדרות', road: 'הדרך לסמל' } as const
type Aside = keyof typeof ASIDE
/** `from`: the tab that one of those was opened over, and the way back leads to. */
type Place = { tab: Tab | Aside; from?: Tab; naat: NaatKey | null; day: string; filter: string; focus: string | null; n: number; top?: number }
const aside = (p: Pick<Place, 'tab'>): p is { tab: Aside } => p.tab in ASIDE
const tabName = (tab: Tab) => TABS.find(([value]) => value === tab)![1]

/** Notifications name a place: `post-<id>`, `tasks`, `exams`, `give-<id>` (the message for the group), `memos`, `medic`, `team`, `road`, `naat-pt`, `schedule-2026-01-31`. */
function placeOf(go: string | null, today: string): Partial<Place> {
  if (!go) return {}
  if (go === EXAMS) return { tab: 'tasks', naat: null, filter: EXAMS }
  if (go.startsWith('give-')) return { tab: 'tasks', naat: null, filter: EXAMS, focus: go }
  if (go === MEMOS) return { tab: 'tasks', naat: null, filter: MEMOS }
  if (go === ROAD) return { tab: 'road', naat: null }
  if (go === 'medic') return { tab: 'tasks', naat: null, filter: MEDICAL }
  if (go.startsWith('post-')) return { tab: 'updates', naat: null, focus: go.slice(5) }
  if (go === 'tasks' || go === 'team') return { tab: go, naat: null, ...(go === 'tasks' && { filter: 'all' }) }
  if (go.startsWith('naat-')) return { tab: 'naats', naat: go.slice(5) }
  const day = /^schedule-(\d{4}-\d{2}-\d{2})$/.exec(go)?.[1]
  return { tab: 'schedule', naat: null, day: day ?? today }
}
/** What is inside another place: the way back leads there. */
const within = (p: Place) => p.tab === 'tasks' && inside(p.filter)
const outOf = (p: Place): Partial<Place> => (aside(p) ? { tab: p.from ?? 'home' } : within(p) ? { tab: 'home', filter: 'all' } : { naat: null })
/** A screen of its own, open over a tab (screen.tsx). */
const deep = (p: Place) => aside(p) || p.naat !== null || within(p)
const idOf = (p: Place) => `${p.tab}-${p.naat ?? (within(p) ? p.filter : '')}`
/** The screens that are open one over another, the last one in front, and the tab under them as it was left. */
function stackOf(p: Place) {
  const over: Place[] = []
  let base = p
  while (deep(base)) { over.unshift(base); base = { ...base, ...outOf(base), focus: null } }
  return { base: base as Place & { tab: Tab }, over }
}

function App({ onLeave }: { onLeave: () => void }) {
  const { v, online, api } = useTeam()
  const { fresh, updates, waiting, grades, due } = useNews()
  const news: Partial<Record<Tab, string>> = {
    ...(due.length > 0 ? { tasks: 'הגיע הזמן של תזכורת' } : fresh.some((t) => !t.naat) ? { tasks: 'יש משימה חדשה' } : grades.length > 0 && { tasks: 'יש ציון חדש' }),
    ...(fresh.some((t) => t.naat) && { naats: 'יש משימה חדשה' }),
  }
  const { date: today } = useClock()
  const [place, setPlace] = useState<Place>(() => ({ tab: 'home', naat: null, day: clock(Date.now()).date, filter: 'all', focus: null, n: 0, ...placeOf(new URLSearchParams(location.search).get('go'), clock(Date.now()).date), ...lastPlace<Place>() }))
  useEffect(() => keepPlace(place), [place])
  useEffect(opened, [])
  useLevel()
  // How far down the person was when the app changed over to a new version. What stood above comes in again a moment
  // later (the word about notifications), and until then the phone does not make up for it by itself.
  useLayoutEffect(() => {
    if (!place.top) return
    const page = thePage()!
    page.style.overflowAnchor = 'none'
    page.scrollTop = place.top
    const later = setTimeout(() => { page.style.overflowAnchor = '' }, 2000)
    return () => clearTimeout(later)
  }, [])
  const last = useRef(place)
  last.current = place

  const go = useCallback((next: Partial<Place>) => {
    const old = last.current, to = { ...old, focus: null, ...next, n: old.n + 1 }
    if (aside(to) && !aside(old)) to.from = old.tab as Tab
    last.current = to
    setPlace(to)
    // A tab opens at its top. Under a screen of its own it stays as it was left, and that screen comes up at its own top.
    if (!deep(old) && !deep(to) && (next.tab !== undefined || next.naat !== undefined)) toTop()
  }, [])
  useAdded(waiting, (now) => {
    // At the top of these two it shows itself.
    if ((place.tab === 'home' || place.tab === 'updates') && nearTop()) return
    toast.info(now.length > 1 ? `${now.length} עדכונים חדשים` : now[0].ask === 'count' ? 'מצבה' : now[0].ask === 'report' ? 'מחכים לדיווח שלך' : now[0].one ? 'נפתחה הרשמה לתורים' : `${isPoll(now[0]) ? 'סקר' : 'עדכון'} חדש ${now[0].key ? `מ${naatName(v, now[0].key)}` : 'לצוות'}`)
  })

  // (One that has been deleted meanwhile, here or by someone else: back to all of them.)
  const naat = place.naat !== null && titlesOf(v).some((n) => n.key === place.naat) ? place.naat : null
  const { base, over } = stackOf({ ...place, naat }), isDeep = over.length > 0
  // The phone's back gesture leaves a נע״ת or the settings, as it would in any app.
  useEffect(() => {
    if (isDeep && !history.state?.deep) history.pushState({ deep: true }, '')
    const back = () => { if (isDeep) { wentBack(); go(outOf(place)) } }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [isDeep, place.tab, place.filter, go])
  useEffect(() => { if (place.naat !== null && naat === null) { if (history.state?.deep) history.back(); go({ naat: null }) } }, [place.naat, naat])
  const leaveDeep = () => { if (history.state?.deep) { asked(); history.back() } else go(outOf(place)) }

  useEffect(() => {
    // The demo has no notifications, and may run in a frame where asking for them is an error.
    if (api.demo) return
    void renew(api).catch(() => {})
    const heard = (e: MessageEvent) => { if (e.data?.type === 'go') go(placeOf(e.data.go, clock(Date.now()).date)) }
    navigator.serviceWorker?.addEventListener('message', heard)
    return () => navigator.serviceWorker?.removeEventListener('message', heard)
  }, [api, go])

  const layers = useMemo<Layer[]>(() => [
    { value: 'people', label: 'אנשים', items: v.members.map((m) => ({ value: m.id, label: m.name, extra: m.id !== v.me && <Reach person={m} />, description: v.mamash.id === m.id ? 'ממ״ש' : titlesOf(v).filter((n) => v.naats[n.key] === m.id).map((n) => naatName(v, n.key)).join(', ') || (inApp(m) ? showPhone(m.phone) : 'לא באפליקציה'), keywords: [...(inApp(m) ? [showPhone(m.phone), showPhone(m.phone).replace(/-/g, '')] : []), ...(v.mamash.id === m.id ? ['ממש', 'ממ״ש'] : [])] })) },
    { value: 'events', label: 'לוז', items: v.events.filter((e) => e.date >= addDays(today, -7)).sort((a, b) => Number(a.date < today) - Number(b.date < today) || a.date.localeCompare(b.date) || a.start.localeCompare(b.start)).map((e) => ({ value: e.id, label: e.title, description: `${dayName(e.date, today)} ${e.start}${e.place ? ` · ${e.place}` : ''}`, keywords: [e.place, e.note].filter(Boolean) })).concat(Object.entries(v.notes ?? {}).filter(([d]) => d >= addDays(today, -7)).sort().map(([d, note]) => ({ value: d, label: note.split('\n')[0]!.slice(0, 80), description: `דגשים · ${dayName(d, today)}`, keywords: [note, 'דגשים'] }))) },
    { value: 'updates', label: 'עדכונים', items: updates.map((p) => ({ value: p.id, label: p.text.split('\n')[0]!.slice(0, 80), description: `${p.key ? naatName(v, p.key) : v.members.find((m) => m.id === p.by)?.name ?? v.team.name} · ${ago(p.at)}`, keywords: [p.text] })) },
    { value: 'tasks', label: 'משימות', items: v.tasks.map((t) => ({ value: t.id, label: t.title, description: t.done ? 'בוצע' : t.due ? `עד ${dayName(t.due, today)}` : 'פתוחה', keywords: [t.note, ...t.who.map((id) => v.members.find((m) => m.id === id)?.name ?? '')].filter(Boolean) })).concat((v.memos ?? []).map((m) => ({ value: m.id, label: firstLine(m.text), description: `לא לשכוח${m.done ? ' · סומן' : ''}`, keywords: [m.text] }))) },
    { value: 'exams', label: 'מבחנים והסמכות', items: examsOf(v).map((e) => ({ value: e.id, label: e.title, description: [e.naat ? naatName(v, e.naat) : e.skill ? 'הסמכה מעשית' : 'מבחן', e.date && dayName(e.date, today)].filter(Boolean).join(' · '), keywords: [...(e.skill ? ['הסמכה', 'הסמכות', 'מעשית'] : ['מבחן']), 'ציון', 'ציונים', 'מועד ב', 'מועד ג'] })) },
    { value: 'places', label: 'נע״תים ועוד', items: [
      { value: 'medic', label: 'מסדר חובש', description: 'הרשמה', keywords: ['רפואה', 'חובש', 'מרפאה', 'רופא'] },
      ...[...teamTitles(v), ...wideFor(v)].map((n) => ({ value: `naat-${n.key}`, label: naatName(v, n.key), description: v.members.find((m) => m.id === v.naats[n.key])?.name ?? holderElsewhere(v, n.key) ?? 'עוד לא חולק', keywords: [n.name, 'נעת', n.name.replace(/״/g, ''), ...v.spaces[n.key].trackers.flatMap((t) => [t.title, ...t.metrics.map((m) => m.name)])] })),
      ...(v.road || isManager(v, v.me) ? [{ value: ROAD, label: 'הדרך לסמל', description: 'כמה נשאר, מה הסמכנו ומתי יוצאים', keywords: ['דרגה', 'פסים', 'מד התקדמות', 'ימים', 'סוף הקורס', 'שבועות', 'יוצאים', 'סוגרים', 'סופש', 'סוף שבוע', 'בית', ...(v.road?.weeks ?? []).flatMap((w) => [w.name ?? '', w.got ?? ''])].filter(Boolean) }] : []),
      { value: 'settings', label: 'הגדרות', description: 'התראות, פרטים אישיים', keywords: ['התראות', 'פוש'] },
    ] },
  ], [v, updates, today])
  const search = useSearch(layers, (item, layer) => {
    if (layer.value === 'people') go({ tab: 'team', naat: null, focus: item.value })
    else if (layer.value === 'events') { const e = v.events.find((x) => x.id === item.value); go({ tab: 'schedule', naat: null, day: e?.date ?? item.value, focus: e?.id ?? 'note' }) }
    else if (layer.value === 'updates') go({ tab: 'updates', naat: null, focus: item.value })
    else if (layer.value === 'tasks') go({ tab: 'tasks', naat: null, filter: v.memos?.some((m) => m.id === item.value) ? MEMOS : 'all', focus: item.value })
    else if (layer.value === 'exams') go({ tab: 'tasks', naat: null, filter: EXAMS, focus: item.value })
    else if (item.value === 'settings') go({ tab: 'settings', naat: null })
    else go({ naat: null, ...placeOf(item.value, today) })
  })
  const bell = waiting.length
  const setFilter = (filter: string) => go({ filter, ...(inside(filter) && { tab: 'tasks' }) })
  const screens = over.map((p, i) => ({
    id: idOf(p),
    // (Back to a screen that is itself over another: there is no one name for where that leads.)
    back: i ? 'חזרה' : `חזרה ל${tabName(base.tab)}`,
    show: p.tab === 'updates' ? <Updates focus={p.focus} /> : p.tab === 'team' ? <People focus={p.focus} /> : p.tab === 'road' ? <RoadPage /> : p.tab === 'settings' ? <Settings onLeave={onLeave} />
      : p.tab === 'tasks' ? <Tasks filter={p.filter} setFilter={setFilter} focus={p.focus} /> : <NaatSpace naat={p.naat!} />,
  }))

  return (
    <div className="shell">
      <Clock />
      {/* (Under a screen of its own nothing here is pressed or read.) */}
      <div className="page" inert={isDeep}>
      {/* A hair taller than the screen: a short page bounces too. The glass draws its light a little past its own edges: cut it at the screen, not at the column. */}
      <div className="relative flex min-h-[calc(100%+1px)] flex-col overflow-x-clip">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-[calc(var(--top)+12px)] pb-[calc(env(safe-area-inset-bottom)+112px)]">
      <header className="relative z-30 pb-5">
        <h1 className="sr-only">ממ״ש קל</h1>
        <div className="bar" onFocus={follow} onBlur={follow} onTransitionRun={follow}>
          {/* (A long name is written smaller, and in the end cut.) */}
          <div className="flex w-[88px] flex-col items-center gap-0.5">{FIRST ? <Logo className="h-[27px] w-full" /> : <Swap id={v.team.emblem ?? ''}><Logo className="h-[31px] w-[88px]" /></Swap>}<span key={v.team.name} className={`${FIRST ? '' : 'fade'} -my-1 max-w-full truncate py-1 leading-none font-bold ${v.team.name.length > 13 ? 'text-[11px]' : v.team.name.length > 9 ? 'text-[12px]' : 'text-[14px]'}`}>{v.team.name}</span></div>
          {search.field}
          {/* The updates: one press from every tab. (`data-morph`: what the way back grows out of, and goes back into, dot and all.) */}
          <span data-morph className="relative flex">
            <GlassButton size="lg" className="w-12 !px-0" aria-label={bell ? (bell === 1 ? 'עדכונים, אחד מחכה לך' : `עדכונים, ${bell} מחכים לך`) : 'עדכונים'} icon={<Icon icon={Notification01Icon} />} onClick={() => go({ tab: 'updates' })} />
            <Dot silent on={bell > 0} className="end-2.5 top-2.5 ring-2 ring-panel" />
          </span>
        </div>
        <Fold open={!online}><p role="status" className="mt-3 rounded-2xl bg-ink px-4 py-2.5 text-[15px] text-bg">אין חיבור. מוצג המצב האחרון שנשמר בטלפון.</p></Fold>
      </header>

      <main key={base.tab} className="arrive flex-1">
        {base.tab === 'home' && <Home go={(to: Way) => go({ naat: null, ...to })} />}
        {base.tab === 'schedule' && <Schedule day={base.day} setDay={(day) => go({ day })} focus={base.focus} onUpdates={(focus) => go({ tab: 'updates', focus: focus ?? null })} />}
        {base.tab === 'tasks' && <Tasks filter={base.filter} setFilter={setFilter} focus={base.focus} />}
        {base.tab === 'naats' && <Naats onOpen={(naat) => go({ naat })} />}
      </main>
      </div>
      </div>
      </div>
      {search.found}

      {/* The open tab's own name goes back up to its top. (Asked on the way in, before a press changes which one is open.) */}
      <nav aria-label="ראשי" inert={isDeep} onClickCapture={(e) => { if ((e.target as Element).closest('[aria-checked=true]')) toTop(true) }} className="absolute inset-x-0 bottom-0 z-20 flex touch-none justify-center px-4 pb-[max(env(safe-area-inset-bottom),14px)]">
        <GlassTabs size="lg" aria-label="מסך" value={base.tab} onValueChange={(tab) => go({ tab, naat: null, ...(tab === 'schedule' && { day: today }), ...(tab === 'tasks' && inside(place.filter) && { filter: 'all' }) })}
          className="h-16 w-full max-w-md !bg-panel p-1.5! shadow-[0_8px_30px_rgb(0_0_0/0.18)] ring-1 ring-line [&>[role=radio]]:h-full [&>[role=radio]]:flex-1 [&>[role=radio]]:flex-col [&>[role=radio]]:gap-1 [&>[role=radio]]:px-0 [&>[role=radio]]:text-[clamp(11.5px,3.3vw,13px)] [&>[role=radio]]:leading-none [&>[role=radio]_svg]:size-5 [&:not([data-glass-traveling])>[aria-checked=true]]:text-bg!"
          highlightClassName="bg-ink" options={TABS.map(([value, name, icon]) => {
            const on = value !== base.tab && value in news // on the open tab the marks are inside it
            return { value, 'aria-label': withNews(name, on, news[value]), label: name, icon: <><Icon icon={icon} /><Dot silent on={on} className="size-2! -end-1 -top-0.5" /></> }
          })} />
      </nav>
      <Screens list={screens} lost={(id) => id.startsWith('naats-') && !titlesOf(v).some((n) => `naats-${n.key}` === id)} onBack={leaveDeep} />
    </div>
  )
}

// ---------- Coming in ----------

const hashOf = (key: string) => new URLSearchParams(location.hash.slice(1)).get(key)
const stored = () => { try { return localStorage.getItem(TOKEN) } catch { return null } }

/** `badge`: the team's name and emblem, as far as they are known here. `soon`: what comes next is on its way, and the opening stays over this until then. */
function Gate({ title, body, badge = { name: NAME }, soon, children }: { title: string; body: string; badge?: Badge; soon?: boolean; children?: React.ReactNode }) {
  useEffect(() => { if (!soon) opened() }, [soon])
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 pt-[calc(var(--top)+40px)] pb-10">
      <Rays />
      <div data-from="below" className="arrive">
        {FIRST ? <Logo className="mx-auto h-[88px] w-[290px] max-w-full" /> : <div className="flex justify-center"><Swap id={badge.emblem ?? ''}><Logo className="h-[88px] w-60" badge={badge} /></Swap></div>}
        <h1 className="mt-4 text-center text-[34px] leading-tight font-bold tracking-tight">{title}</h1>
        <p className="brand mx-auto mt-2 w-fit rounded-full px-4 py-1 text-[16px] font-bold">{badge.name}</p>
        <p className="mx-auto mt-2 max-w-80 text-center text-[17px] text-soft">{body}</p>
        {children}
      </div>
    </div>
  )
}
function GateForm({ label, run, children }: { label: string; run: (data: FormData) => Promise<void>; children: React.ReactNode }) {
  const { doing, start } = useDoing()
  const [error, setError] = useState('')
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    // (Where the button is: once the answer is yes this screen is gone.)
    const data = new FormData(e.currentTarget), from = e.currentTarget.querySelector('[type=submit]')!.getBoundingClientRect()
    // Being let in happens once: a wave goes out from the button, and behind it is the app.
    try { if (await start(async () => { await run(data); wave(from) })) setError('') } catch (err) { setError(messageOf(err)) }
  }
  return (
    <form onSubmit={submit} data-working={doing === 'long' ? '' : undefined} className="panel relative mt-7 flex flex-col gap-4 p-5">
      <Beam />
      {children}
      <Wrong error={error} doing={doing} className="-mt-4 [&_p]:pt-4 [&_p]:text-[15px]" />
      <InGlass id="face" shows={<Doings doing={doing} label={label} done="נכנסים" />}>
        {(face) => <GlassButton type="submit" size="lg" material="tinted" disabled={doing === 'long'} className="w-full bg-green text-on">{face}</GlassButton>}
      </InGlass>
    </form>
  )
}
/** Tries again, and says so when that takes long. */
function Again({ run }: { run: () => Promise<void> }) {
  const { doing, start, reset } = useDoing(), label = 'ניסיון נוסף'
  return (
    <InGlass id="face" shows={<Doings doing={doing} label={label} done={label} kind="look" />}>
      {(face) => <GlassButton size="lg" material="tinted" className="mt-6 w-full bg-green text-on" onClick={() => void start(run).then(reset)}>{face}</GlassButton>}
    </InGlass>
  )
}
/** `onNew`: came by the sign-up link and said they are in the team already; the way back to signing up. */
function Enter({ message, onToken, onNew }: { message: string; onToken: (token: string) => void; onNew?: () => void }) {
  return (
    <Gate title={onNew ? 'כבר רשומים' : 'ממ״ש קל'} body={message || (onNew ? 'באייקון שבמסך הבית אתם כבר בפנים. כדי להיכנס גם כאן צריך קוד או קישור אישי.' : `הלוז, המשימות והאנשים של ${NAME}. הכניסה היא עם הקישור האישי שהממ״ש שולח.`)}>
      <GateForm label="כניסה" run={async (f) => {
        const text = String(f.get('key')).trim()
        const token = /[#&]k=([\w-]+)/.exec(text)?.[1]
        onToken(token ?? (await pair(text)))
      }}>
        <Input label="קישור אישי או קוד" name="key" required dir="ltr" placeholder="123 456" hint="את הקוד מציגים במקום שבו אתם כבר בפנים: הגדרות, הצגת קוד." />
      </GateForm>
      {onNew && <Other onClick={onNew}>עוד לא נרשמתי</Other>}
    </Gate>
  )
}
/** From signing up to coming in, and back. */
const Other = ({ onClick, children }: { onClick: () => void; children: string }) => <button type="button" onClick={onClick} className="press mx-auto mt-4 block min-h-11 rounded-full px-4 text-[16px] font-medium text-leaf">{children}</button>
/** Signing up by the link the ממ״ש sent to the whole team. */
function Join({ joinKey, onToken, onClosed, onKnown }: { joinKey: string; onToken: (token: string) => void; onClosed: (why: string) => void; onKnown: () => void }) {
  const [free, setFree] = useState<NaatKey[] | null>(null)
  const [own, setOwn] = useState<Title[]>([])
  const [badge, setBadge] = useState<Badge>()
  const [mine, setMine] = useState<NaatKey | null>(null)
  const [problem, setProblem] = useState('')
  const look = useCallback(async () => {
    try { const next = await joinInfo(joinKey); setBadge(next.team); setOwn(next.own ?? []); setFree(next.free); setMine((old) => (old && next.free.includes(old) ? old : null)) } catch (e) { if (e instanceof Refused) onClosed(e.message); else setProblem(messageOf(e)) }
  }, [joinKey, onClosed])
  useEffect(() => { void look() }, [look])
  if (!free) {
    return (
      <Gate title="הרשמה לצוות" body={problem || 'רגע…'} soon={!problem}>
        {problem && <Again run={look} />}
      </Gate>
    )
  }
  return (
    <Gate title="הרשמה לצוות" badge={badge} body="ממלאים פעם אחת, ורואים את הלוז, המשימות והצוות.">
      <GateForm label="הרשמה" run={async (f) => {
        try { onToken(await join({ key: joinKey, name: f.get('name'), phone: f.get('phone'), naat: mine })) }
        catch (e) { if (e instanceof Refused) { if (e.message === ALREADY) onKnown(); else void look() } throw e } // someone may have just taken that נע״ת
      }}>
        <Input label="שם מלא" name="name" required maxLength={40} autoComplete="name" />
        <Input label="טלפון" name="phone" type="tel" dir="ltr" required placeholder="050-1234567" autoComplete="tel" />
        <Group label="איזה נע״ת אתם?">
          <div className="flex flex-wrap gap-2">
            <Chip on={!mine} onClick={() => setMine(null)}>אין לי נע״ת</Chip>
            {[...NAATS, ...own].map((n) => <Chip key={n.key} on={mine === n.key} disabled={!free.includes(n.key)} onClick={() => setMine(n.key)}>{n.name}{!free.includes(n.key) && <span className="text-[13px]">(תפוס)</span>}</Chip>)}
          </div>
        </Group>
      </GateForm>
      <Other onClick={onKnown}>כבר נרשמתי</Other>
    </Gate>
  )
}
/** The first one of a team: opens it, with its name and its emblem, and becomes its ממ״ש. (Team 5's own are here already.) */
function Setup({ setupKey, onToken }: { setupKey: string; onToken: (token: string) => void }) {
  const { date: today } = clock(Date.now())
  const [team, setTeam] = useState(NAME)
  const [emblem, setEmblem] = useState<string | null>(null)
  useEffect(() => { if (emblem) unsaved.add('setup'); return () => { unsaved.delete('setup') } }, [emblem])
  return (
    <Gate title="הקמת הצוות" badge={{ name: team.trim() || NAME, emblem }} body={FIRST ? 'פעם אחת בלבד. אחרי זה מוסיפים את האנשים ושולחים לכל אחד קישור.' : 'פעם אחת בלבד. אחרי זה שולחים קישור אחד לקבוצה, וכל אחד נרשם לבד.'}>
      <GateForm label="התחלה" run={async (f) => onToken(await setup({ key: setupKey, ...(!FIRST && { team, emblem }), name: f.get('name'), phone: f.get('phone'), courseStart: f.get('courseStart'), weeks: Number(f.get('weeks')) }))}>
        {!FIRST && <><Input label="שם הצוות" value={team} onChange={(e) => setTeam(e.target.value)} required maxLength={24} /><EmblemPicker value={emblem} onChange={setEmblem} /></>}
        <Input label="השם שלך" name="name" required maxLength={40} autoComplete="name" />
        <Input label="הטלפון שלך" name="phone" type="tel" dir="ltr" required placeholder="050-1234567" autoComplete="tel" />
        <CourseFields start={today} weeks={14} />
      </GateForm>
    </Gate>
  )
}

function Root() {
  const [token, setToken] = useState<string | null>(() => (DEMO ? 'demo' : (hashOf('k') ?? stored())))
  const [setupKey, setSetupKey] = useState(() => (DEMO ? null : hashOf('setup')))
  const [joinKey, setJoinKey] = useState(() => (DEMO ? null : hashOf('join')))
  // The link to watch the exams goes before everything: whoever has the app on this phone too may press it. (An icon on Android starts from the plain address.)
  const [see, setSee] = useState(() => hashOf('see') ?? (!DEMO && !location.hash && !stored() && matchMedia('(display-mode: standalone)').matches ? keptBoard() : null))
  const [known, setKnown] = useState(false)
  const [message, setMessage] = useState('')
  const api = useMemo<Backend | null>(() => (token ? (DEMO ? demo() : server(token)) : null), [token])

  const enter = useCallback((next: string) => {
    // The link stays in the address: an icon added to an iPhone's Home Screen starts from it.
    history.replaceState(null, '', `${location.pathname}#k=${next}`)
    setSetupKey(null); setJoinKey(null); setSee(null); setMessage(''); setToken(next)
  }, [])
  const leave = useCallback((why = '') => { forget(); history.replaceState(null, '', location.pathname); setMessage(why); setToken(null) }, [])
  const closed = useCallback((why: string) => { setJoinKey(null); history.replaceState(null, '', location.pathname); setMessage(why) }, [])
  const refused = useCallback((why: string) => {
    // An old link in the icon's address, while this phone has a newer key: use that one.
    const saved = stored()
    if (saved && saved !== token) enter(saved)
    else leave(why)
  }, [token, enter, leave])
  useEffect(() => {
    const changed = () => {
      const board = hashOf('see')
      setSee(board)
      if (board || DEMO) return
      const k = hashOf('k'), s = hashOf('setup'), j = hashOf('join'); if (k) enter(k); else if (s) setSetupKey(s); else if (j) { setKnown(false); setJoinKey(j) }
    }
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [enter])

  // The address becomes the personal link, so an icon added to the Home Screen opens this person's app.
  useEffect(() => { if (token && (joinKey || setupKey)) history.replaceState(null, '', `${location.pathname}#k=${token}`) }, [token, joinKey, setupKey])

  if (see) return (
    <BoardPage key={see} linkKey={see} onBack={token ? () => { history.replaceState(null, '', `${location.pathname}${location.search}${DEMO ? '' : `#k=${token}`}`); setSee(null) } : undefined}
      closed={(why) => <Gate title="הקישור לא פעיל" body={why}>{token && <Other onClick={() => enter(token)}>לאפליקציה שלי</Other>}</Gate>}
      waiting={(online, retry) => <Gate title="מבחנים והסמכות" body={online ? 'רגע…' : 'אין חיבור לשרת. בדקו את האינטרנט.'} soon={online}>{!online && <Again run={retry} />}</Gate>} />
  )
  // Somebody who is already in and presses the link they came by again simply gets the app.
  if (!api && setupKey) return <Setup setupKey={setupKey} onToken={enter} />
  if (!api && joinKey && known) return <Enter message="" onToken={enter} onNew={() => setKnown(false)} />
  if (!api && joinKey) return <Join joinKey={joinKey} onToken={enter} onClosed={closed} onKnown={() => setKnown(true)} />
  if (!api) return <Enter message={message} onToken={enter} />
  return (
    <TeamProvider key={token} api={api} onRefused={refused} waiting={(online, retry) => (
      <Gate title="ממ״ש קל" body={online ? 'טוען את הלוז של הצוות…' : 'אין חיבור לשרת. בדקו את האינטרנט.'} soon={online}>
        {!online && <Again run={retry} />}
      </Gate>
    )}>
      <NewsProvider><Confirms><App onLeave={() => { setSetupKey(null); setJoinKey(null); leave() }} /></Confirms></NewsProvider>
    </TeamProvider>
  )
}

const start = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
    {/* No gather: it redraws the page as a bent picture, and there Hebrew lines with numbers come out scrambled. */}
    <GlassToaster gather={false} tint={0.88} blur={18} optics={{ frostMix: 1 }} side="top" align="center" title="התראות" labels={{ less: 'סגירה', clear: 'ניקוי' }} />
  </StrictMode>,
)
// The opening is on the screen first, and the app starts underneath it.
if (document.getElementById('opening')) requestAnimationFrame(() => setTimeout(start))
else start()
if (import.meta.env.PROD && !DEMO) keepFresh()
