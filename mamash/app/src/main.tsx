import { Calendar03Icon, Cancel01Icon, CheckListIcon, Dumbbell01Icon, Settings02Icon, UserGroupIcon } from '@hugeicons/core-free-icons'
import { StrictMode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { GlassButton, GlassTabs, setGlassTempo } from '@/components/liquid-glass'
import { GlassSearch, type GlassSearchLayer } from '@/components/liquid-glass/glass-search'
import { GlassToaster } from '@/components/liquid-glass/glass-toast'
import { addDays, clock, MEDICAL, NAATS, naatName, showPhone, type NaatKey } from '../../shared/core.ts'
import { DEMO, demo, join, joinInfo, pair, Refused, server, setup, type Backend } from './api'
import { Naats, NaatSpace } from './naats'
import { Dot, NewsProvider, useNews, withNews } from './news'
import { People } from './people'
import { renew } from './push'
import { Schedule } from './schedule'
import { CourseFields, Settings } from './settings'
import { keepFresh, keepPlace, lastPlace } from './fresh'
import { Tasks } from './tasks'
import { forget, messageOf, TeamProvider, useClock, useTeam } from './team'
import { Chip, Confirms, dayName, Icon, Input, Logo, Swap } from './ui'
import './styles.css'

setGlassTempo('quick')

/**
 * The green rays in the corners of the team's painted door. They go on past the top of the page, so nothing
 * is cut under the clock or when the page is pulled down. Scrolled, a green strip keeps the clock readable.
 * An icon added before the app ran under the clock keeps its page below it for good, as Android and a browser
 * do: there the upper rays are whole shapes that never touch the top, so no one has to add the icon again.
 */
function Rays() {
  const [scrolled, setScrolled] = useState(false)
  const [under, setUnder] = useState(false)
  const strip = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const look = () => setUnder(!!strip.current?.offsetHeight)
    look()
    window.addEventListener('resize', look)
    return () => window.removeEventListener('resize', look)
  }, [])
  useEffect(() => {
    const look = () => setScrolled(scrollY > 4)
    look()
    window.addEventListener('scroll', look, { passive: true })
    return () => window.removeEventListener('scroll', look)
  }, [])
  return (
    <>
      <svg aria-hidden className="pointer-events-none absolute inset-x-0 top-(--top) -z-10 h-56 w-full overflow-visible" viewBox="0 0 400 220" preserveAspectRatio="none">
        <path d={under ? 'M0 74 200-38V-900H0Z M400 74 200-38V-900H400Z' : 'M0 22 116 8 0 84Z M400 22 284 8 400 84Z'} fill="var(--ray)" />
        <path d="M0 108 58 92 0 158Z M400 108 342 92 400 158Z" fill="var(--ray)" opacity=".85" />
      </svg>
      <div ref={strip} aria-hidden data-glass-skip="" className={`pointer-events-none fixed inset-x-0 top-0 z-40 h-(--top) bg-(--ray) transition-opacity duration-200 ${scrolled ? '' : 'opacity-0'}`} />
    </>
  )
}

// ---------- Where the person is ----------

type Tab = 'schedule' | 'tasks' | 'team' | 'naats'
type Place = { tab: Tab | 'settings'; naat: NaatKey | null; day: string; filter: string; focus: string | null; n: number }

/** Notifications name a place: `tasks`, `medic`, `team`, `naat-pt`, `schedule-2026-01-31`. */
function placeOf(go: string | null, today: string): Partial<Place> {
  if (!go) return {}
  if (go === 'medic') return { tab: 'tasks', filter: MEDICAL }
  if (go === 'tasks' || go === 'team') return { tab: go, naat: null, ...(go === 'tasks' && { filter: 'all' }) }
  const naat = NAATS.find((n) => go === `naat-${n.key}`)
  if (naat) return { tab: 'naats', naat: naat.key }
  const day = /^schedule-(\d{4}-\d{2}-\d{2})$/.exec(go)?.[1]
  return { tab: 'schedule', day: day ?? today }
}

function App({ onLeave }: { onLeave: () => void }) {
  const { v, online, api } = useTeam()
  const { fresh } = useNews()
  const { date: today } = useClock()
  const [place, setPlace] = useState<Place>(() => ({ tab: 'schedule', naat: null, day: clock(Date.now()).date, filter: 'all', focus: null, n: 0, ...placeOf(new URLSearchParams(location.search).get('go'), clock(Date.now()).date), ...lastPlace<Place>() }))
  useEffect(() => keepPlace(place), [place])
  const [side, setSide] = useState<'deep' | 'back' | undefined>()

  // The phone's back gesture leaves a נע״ת or the settings, as it would in any app.
  const go = useCallback((next: Partial<Place>) => {
    setPlace((old) => {
      const to = { ...old, focus: null, ...next, n: old.n + 1 }
      const deep = (p: Place) => p.tab === 'settings' || p.naat !== null
      setSide(deep(to) && !deep(old) ? 'deep' : deep(old) && !deep(to) ? 'back' : undefined)
      return to
    })
    if (next.tab !== undefined || next.naat !== undefined) window.scrollTo({ top: 0 })
  }, [])
  const isDeep = place.tab === 'settings' || place.naat !== null
  useEffect(() => {
    if (isDeep && !history.state?.deep) history.pushState({ deep: true }, '')
    const back = () => { if (isDeep) go(place.tab === 'settings' ? { tab: 'schedule', naat: null } : { naat: null }) }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [isDeep, place.tab, go])
  const leaveDeep = () => { if (history.state?.deep) history.back(); else go(place.tab === 'settings' ? { tab: 'schedule' } : { naat: null }) }

  useEffect(() => {
    // The demo has no notifications, and may run in a frame where asking for them is an error.
    if (api.demo) return
    void renew(api).catch(() => {})
    const heard = (e: MessageEvent) => { if (e.data?.type === 'go') go(placeOf(e.data.go, clock(Date.now()).date)) }
    navigator.serviceWorker?.addEventListener('message', heard)
    return () => navigator.serviceWorker?.removeEventListener('message', heard)
  }, [api, go])

  const layers = useMemo<GlassSearchLayer[]>(() => [
    { value: 'people', label: 'אנשים', icon: <Icon icon={UserGroupIcon} />, items: v.members.map((m) => ({ value: m.id, label: m.name, description: v.mamash.id === m.id ? 'ממ״ש' : NAATS.filter((n) => v.naats[n.key] === m.id).map((n) => naatName(n.key)).join(', ') || showPhone(m.phone), keywords: [showPhone(m.phone), showPhone(m.phone).replace(/-/g, ''), ...(v.mamash.id === m.id ? ['ממש', 'ממ״ש'] : [])] })) },
    { value: 'events', label: 'לוז', icon: <Icon icon={Calendar03Icon} />, items: v.events.filter((e) => e.date >= addDays(today, -7)).sort((a, b) => Number(a.date < today) - Number(b.date < today) || a.date.localeCompare(b.date) || a.start.localeCompare(b.start)).map((e) => ({ value: e.id, label: e.title, description: `${dayName(e.date, today)} ${e.start}${e.place ? ` · ${e.place}` : ''}`, keywords: [e.place, e.note].filter(Boolean) })) },
    { value: 'tasks', label: 'משימות', icon: <Icon icon={CheckListIcon} />, items: v.tasks.map((t) => ({ value: t.id, label: t.title, description: t.done ? 'בוצע' : t.due ? `עד ${dayName(t.due, today)}` : 'פתוחה', keywords: [t.note, ...t.who.map((id) => v.members.find((m) => m.id === id)?.name ?? '')].filter(Boolean) })) },
    { value: 'places', label: 'נע״תים ועוד', icon: <Icon icon={Dumbbell01Icon} />, items: [
      { value: 'medic', label: 'מסדר חובש', description: 'הרשמה', keywords: ['רפואה', 'חובש', 'מרפאה', 'רופא'] },
      ...NAATS.map((n) => ({ value: `naat-${n.key}`, label: naatName(n.key), description: v.members.find((m) => m.id === v.naats[n.key])?.name ?? 'עוד לא חולק', keywords: [n.name, 'נעת', n.name.replace(/״/g, ''), ...v.spaces[n.key].trackers.flatMap((t) => [t.title, ...t.metrics.map((m) => m.name)])] })),
      { value: 'settings', label: 'הגדרות', description: 'התראות, פרטים אישיים', keywords: ['התראות', 'פוש'] },
    ] },
  ], [v, today])
  const found = (item: { value: string }, layer: { value: string }) => {
    ;(document.activeElement as HTMLElement | null)?.blur()
    if (layer.value === 'people') go({ tab: 'team', naat: null, focus: item.value })
    else if (layer.value === 'events') { const e = v.events.find((x) => x.id === item.value); if (e) go({ tab: 'schedule', naat: null, day: e.date, focus: e.id }) }
    else if (layer.value === 'tasks') go({ tab: 'tasks', naat: null, filter: 'all', focus: item.value })
    else if (item.value === 'settings') go({ tab: 'settings', naat: null })
    else go({ naat: null, ...placeOf(item.value, today) })
  }

  return (
    /* The glass draws its light a little past its own edges: cut it at the screen, not at the column. */
    <div className="relative isolate overflow-x-clip">
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 pt-[calc(var(--top)+12px)] pb-[calc(env(safe-area-inset-bottom)+112px)]">
      <Rays />
      <header className="relative z-30 flex flex-col gap-3 pb-5">
        <div className="relative flex justify-center">
          <div className="flex min-w-0 flex-col items-center text-center">
            <Logo className="h-[68px] w-[230px] max-w-full" />
            <h1 className="mt-1 flex items-center gap-2 text-[21px] leading-tight font-bold">ממ״ש קל <span className="brand rounded-full px-3 py-0.5 text-[15px]">צוות 5</span></h1>
          </div>
          <GlassButton size="lg" className="absolute! end-0 top-0 w-12 !px-0" aria-label={place.tab === 'settings' ? 'סגירת ההגדרות' : 'הגדרות'} icon={<span key={place.tab === 'settings' ? 'close' : 'open'} className="swap"><Icon icon={place.tab === 'settings' ? Cancel01Icon : Settings02Icon} /></span>} onClick={() => (place.tab === 'settings' ? leaveDeep() : go({ tab: 'settings', naat: null }))} />
        </div>
        <div className="h-12"><GlassSearch label="חיפוש" placeholder="חיפוש אנשים, לוז ומשימות" layers={layers} limit={6} empty="לא נמצא כלום" className="w-full" onAction={found} /></div>
        <div className="fold" data-open={!online}><div><p role="status" className="rounded-2xl bg-ink px-4 py-2.5 text-[15px] text-bg">אין חיבור. מוצג המצב האחרון שנשמר בטלפון.</p></div></div>
      </header>

      <main key={`${place.tab}-${place.naat ?? ''}`} data-from={side} className="arrive flex-1">
        {place.tab === 'schedule' && <Schedule day={place.day} setDay={(day) => go({ day })} focus={place.focus} />}
        {place.tab === 'tasks' && <Tasks filter={place.filter} setFilter={(filter) => go({ filter })} focus={place.focus} />}
        {place.tab === 'team' && <People focus={place.focus} />}
        {place.tab === 'naats' && (place.naat ? <NaatSpace naat={place.naat} onBack={leaveDeep} /> : <Naats onOpen={(naat) => go({ naat })} />)}
        {place.tab === 'settings' && <Settings onLeave={onLeave} />}
      </main>

      <nav aria-label="ראשי" className="fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-[max(env(safe-area-inset-bottom),14px)]">
        <GlassTabs size="lg" aria-label="מסך" value={(place.tab === 'settings' ? '' : place.tab) as Tab} onValueChange={(tab) => go({ tab, naat: null, ...(tab === 'schedule' && { day: today }) })}
          className="h-16 w-full max-w-md !bg-panel p-1.5! shadow-[0_8px_30px_rgb(0_0_0/0.18)] ring-1 ring-line [&>[role=radio]]:h-full [&>[role=radio]]:flex-1 [&>[role=radio]]:px-0 [&>[role=radio]]:text-[15px]"
          highlightClassName="bg-tint" options={[{ value: 'schedule', label: 'לוז' }, { value: 'tasks', 'aria-label': withNews('משימות', fresh.some((t) => !t.naat)), label: <>משימות<Dot silent on={fresh.some((t) => !t.naat)} className="-end-2.5 -top-1" /></> }, { value: 'team', label: 'צוות' }, { value: 'naats', 'aria-label': withNews('נע״תים', fresh.some((t) => t.naat)), label: <>נע״תים<Dot silent on={fresh.some((t) => t.naat)} className="-end-2.5 -top-1" /></> }]} />
      </nav>
    </div>
    </div>
  )
}

// ---------- Coming in ----------

const hashOf = (key: string) => new URLSearchParams(location.hash.slice(1)).get(key)
const stored = () => { try { return localStorage.getItem('mamash.token') } catch { return null } }

function Gate({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 pt-[calc(var(--top)+40px)] pb-10">
      <Rays />
      <div className="arrive">
        <Logo className="mx-auto h-[86px] w-[290px] max-w-full" />
        <h1 className="mt-4 text-center text-[34px] leading-tight font-bold tracking-tight">{title}</h1>
        <p className="brand mx-auto mt-2 w-fit rounded-full px-4 py-1 text-[16px] font-bold">צוות 5</p>
        <p className="mx-auto mt-2 max-w-80 text-center text-[17px] text-soft">{body}</p>
        {children}
      </div>
    </div>
  )
}
function GateForm({ label, run, children }: { label: string; run: (data: FormData) => Promise<void>; children: React.ReactNode }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setBusy(true); setError('')
    try { await run(data) } catch (err) { setError(messageOf(err)); setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="panel mt-7 flex flex-col gap-4 p-5">
      {children}
      <p role="alert" className="text-[15px] font-medium text-alarm empty:hidden">{error}</p>
      <GlassButton type="submit" size="lg" material="tinted" disabled={busy} className="w-full bg-green text-white"><Swap>{busy ? 'רגע…' : label}</Swap></GlassButton>
    </form>
  )
}
function Enter({ message, onToken }: { message: string; onToken: (token: string) => void }) {
  return (
    <Gate title="ממ״ש קל" body={message || 'הלוז, המשימות והאנשים של צוות 5. הכניסה היא עם הקישור האישי שהממ״ש שולח.'}>
      <GateForm label="כניסה" run={async (f) => {
        const text = String(f.get('key')).trim()
        const token = /[#&]k=([\w-]+)/.exec(text)?.[1]
        onToken(token ?? (await pair(text)))
      }}>
        <Input label="קישור אישי או קוד" name="key" required dir="ltr" placeholder="123 456" hint="את הקוד מציגים ב־Safari: הגדרות, הוספה למסך הבית." />
      </GateForm>
    </Gate>
  )
}
/** Signing up by the link the ממ״ש sent to the whole team. */
function Join({ joinKey, onToken, onClosed }: { joinKey: string; onToken: (token: string) => void; onClosed: (why: string) => void }) {
  const [free, setFree] = useState<NaatKey[] | null>(null)
  const [mine, setMine] = useState<NaatKey | null>(null)
  const [problem, setProblem] = useState('')
  const look = useCallback(async () => {
    setProblem('')
    try { const next = await joinInfo(joinKey); setFree(next); setMine((old) => (old && next.includes(old) ? old : null)) } catch (e) { if (e instanceof Refused) onClosed(e.message); else setProblem(messageOf(e)) }
  }, [joinKey, onClosed])
  useEffect(() => { void look() }, [look])
  if (!free) {
    return (
      <Gate title="הרשמה לצוות" body={problem || 'רגע…'}>
        {problem && <GlassButton size="lg" material="tinted" className="mt-6 w-full bg-green text-white" onClick={() => void look()}>ניסיון נוסף</GlassButton>}
      </Gate>
    )
  }
  return (
    <Gate title="הרשמה לצוות" body="ממלאים פעם אחת, ורואים את הלוז, המשימות והצוות.">
      <GateForm label="הרשמה" run={async (f) => {
        try { onToken(await join({ key: joinKey, name: f.get('name'), phone: f.get('phone'), naat: mine })) }
        catch (e) { if (e instanceof Refused) void look(); throw e } // someone may have just taken that נע״ת
      }}>
        <Input label="שם מלא" name="name" required maxLength={40} autoComplete="name" />
        <Input label="טלפון" name="phone" type="tel" dir="ltr" required placeholder="050-1234567" autoComplete="tel" />
        <fieldset>
          <legend className="mb-1.5 px-1 text-[14px] font-medium">איזה נע״ת אתם?</legend>
          <div className="flex flex-wrap gap-2">
            <Chip on={!mine} onClick={() => setMine(null)}>אין לי נע״ת</Chip>
            {NAATS.map((n) => <Chip key={n.key} on={mine === n.key} disabled={!free.includes(n.key)} onClick={() => setMine(n.key)}>{n.name}{!free.includes(n.key) && <span className="text-[13px]">(תפוס)</span>}</Chip>)}
          </div>
        </fieldset>
      </GateForm>
    </Gate>
  )
}
function Setup({ setupKey, onToken }: { setupKey: string; onToken: (token: string) => void }) {
  const { date: today } = clock(Date.now())
  return (
    <Gate title="הקמת הצוות" body="פעם אחת בלבד. אחרי זה מוסיפים את האנשים ושולחים לכל אחד קישור.">
      <GateForm label="התחלה" run={async (f) => onToken(await setup({ key: setupKey, name: f.get('name'), phone: f.get('phone'), courseStart: f.get('courseStart'), weeks: Number(f.get('weeks')) }))}>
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
  const [message, setMessage] = useState('')
  const api = useMemo<Backend | null>(() => (token ? (DEMO ? demo() : server(token)) : null), [token])

  const enter = useCallback((next: string) => {
    // The link stays in the address: an icon added to an iPhone's Home Screen starts from it.
    history.replaceState(null, '', `${location.pathname}#k=${next}`)
    setSetupKey(null); setJoinKey(null); setMessage(''); setToken(next)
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
    const changed = () => { const k = hashOf('k'), s = hashOf('setup'), j = hashOf('join'); if (k) enter(k); else if (s) setSetupKey(s); else if (j) setJoinKey(j) }
    if (DEMO) return
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [enter])

  // The address becomes the personal link, so an icon added to the Home Screen opens this person's app.
  useEffect(() => { if (token && joinKey) history.replaceState(null, '', `${location.pathname}#k=${token}`) }, [token, joinKey])

  if (setupKey && !DEMO) return <Setup setupKey={setupKey} onToken={enter} />
  // Somebody who is already in and presses the team's link again simply gets the app.
  if (!api && joinKey) return <Join joinKey={joinKey} onToken={enter} onClosed={closed} />
  if (!api) return <Enter message={message} onToken={enter} />
  return (
    <TeamProvider key={token} api={api} onRefused={refused} waiting={(online, retry) => (
      <Gate title="ממ״ש קל" body={online ? 'טוען את הלוז של הצוות…' : 'אין חיבור לשרת. בדקו את האינטרנט.'}>
        {!online && <GlassButton size="lg" material="tinted" className="mt-6 w-full bg-green text-white" onClick={retry}>ניסיון נוסף</GlassButton>}
      </Gate>
    )}>
      <NewsProvider><Confirms><App onLeave={() => { setJoinKey(null); leave() }} /></Confirms></NewsProvider>
    </TeamProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
    {/* No gather: it redraws the page as a bent picture, and there Hebrew lines with numbers come out scrambled. */}
    <GlassToaster gather={false} tint={0.88} blur={18} optics={{ frostMix: 1 }} side="top" align="center" title="התראות" labels={{ less: 'סגירה', clear: 'ניקוי' }} />
  </StrictMode>,
)
if (import.meta.env.PROD && !DEMO) keepFresh()
