// How the exams stand, for someone who is not in the team: a page that is opened by a link, shows who has passed what and
// changes by itself. There is nothing to press on it that changes anything, unless the ממ״ש let the link write as well: then
// it is the team's own screen of the exams, and nothing else. And the ממ״ש's side of it: making that link, sending it and
// closing it.
import { Add01Icon, PencilEdit02Icon, ViewIcon } from '@hugeicons/core-free-icons'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { clock, gradeOf, howIs, lastOf, outcomeOf, SITTING, takes, type Board, type Id, type Shown } from '../../shared/core.ts'
import { boardLink, byLink, DEMO, Refused, watching, type Seen } from './api'
import { allDone, doneOf, examSums, isOver, leftFor, NONE, WAIT, waitsOf } from './exam-text'
import { ExamForm, Exams, examsOf, examWords, inOrder, OVER, standing, useOpened } from './exams'
import { Swap, Tick, useTurned } from './motion'
import { opened } from './opening'
import { SendLink } from './people'
import { Fold, Rows } from './settle'
import { mine } from './which'
import { TeamProvider, useClock, useTeam } from './team'
import { Arrow, Avatar, Back, Confirms, dayName, Do, DoneFold, Empty, Heading, Icon, Level, Logo, Sheet, Toggle, useConfirm, useHeld, useLevel } from './ui'

// ---------- What is seen by the link ----------

const KEPT = mine('board')
/** The link this phone came by, for an icon: on Android it starts from the plain address. */
export const keptBoard = () => { try { return localStorage.getItem(KEPT) } catch { return null } }
const keep = (key: string | null) => { try { if (key) localStorage.setItem(KEPT, key); else localStorage.removeItem(KEPT) } catch { /* private mode */ } }

/** `waiting`: until it is here. `closed`: the link is not open any more. `onBack`: for whoever has the app itself on this phone. */
export function BoardPage({ linkKey, onBack, waiting, closed }: { linkKey: string; onBack?: () => void; waiting: (online: boolean, retry: () => Promise<void>) => ReactNode; closed: (why: string) => ReactNode }) {
  const [seen, setSeen] = useState<Seen | null>(null)
  const [online, setOnline] = useState(true), [over, setOver] = useState('')
  const order = useRef({ asked: 0, shown: 0 }), writes = !!seen?.board.edit
  const shut = useCallback((why: string) => { keep(null); setSeen(null); setOver(why) }, [])
  const refresh = useCallback(async () => {
    const ticket = ++order.current.asked
    try {
      const next = await watching(linkKey).load()
      // (An older answer that arrives late never replaces a newer one.)
      if (ticket < order.current.shown) return
      order.current.shown = ticket
      setSeen(next); setOnline(true); setOver('')
      if (!DEMO) keep(linkKey)
    } catch (e) {
      if (e instanceof Refused && e.status === 403) shut(e.message); else setOnline(false)
    }
  }, [linkKey, shut])
  useEffect(() => { void refresh() }, [refresh])
  // (While it is written on, the screens ask for themselves, and say here what came.)
  useEffect(() => (writes ? undefined : watching(linkKey).watch(() => void refresh())), [linkKey, refresh, writes])
  // What changes it comes by itself. Where a network lets no such line through, it is asked for now and then as well.
  useEffect(() => {
    if (over || writes) return
    const id = setInterval(() => { if (!document.hidden) void refresh() }, online ? 60_000 : 10_000)
    return () => clearInterval(id)
  }, [online, over, writes, refresh])
  const api = useMemo(() => (writes ? byLink(linkKey, seen!.board, (next) => { setSeen(next); setOnline(true) }) : null), [linkKey, writes])
  if (over) return closed(over)
  if (!seen) return waiting(online, refresh)
  if (api) return <TeamProvider api={api} onRefused={shut} waiting={waiting}><Confirms><Desk at={seen.at} onBack={onBack} /></Confirms></TeamProvider>
  return <Page {...seen} online={online} onBack={onBack} />
}

/** What stands around it, whether it is only seen or also written on. `writes`: which of the two. */
function Frame({ team, writes, online, children }: { team: Board['team']; writes?: boolean; online: boolean; children: ReactNode }) {
  useEffect(opened, [])
  useLevel()
  useLayoutEffect(() => { const was = document.title; document.title = `מבחנים והסמכות · ${team.name}`; return () => { document.title = was } }, [team.name])
  return (
    <div className="shell">
      <div aria-hidden data-glass-skip="" className="clock" />
      <div className="page">
        <div className="relative flex min-h-[calc(100%+1px)] flex-col overflow-x-clip">
          <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-[calc(var(--top)+12px)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
            <header className="pb-5">
              <div className="bar">
                <div className="flex w-[88px] flex-col items-center gap-0.5"><Logo badge={team} className="h-[29px] w-[88px]" /><span className="-my-1 max-w-full truncate py-1 text-[14px] leading-none font-bold">{team.name}</span></div>
                <p className="flex items-center gap-1.5 rounded-full bg-tint px-3.5 py-2 text-[14px] font-medium text-leaf"><Icon icon={writes ? PencilEdit02Icon : ViewIcon} size={17} />{writes ? 'צפייה ועריכה' : 'לצפייה בלבד'}</p>
              </div>
              <Fold open={!online}><p role="status" className="mt-3 rounded-2xl bg-ink px-4 py-2.5 text-[15px] text-bg">אין חיבור כרגע. זה המצב האחרון שהגיע, והוא יתעדכן לבד.</p></Fold>
            </header>
            <main className="arrive flex flex-1 flex-col gap-5">{children}</main>
          </div>
        </div>
      </div>
    </div>
  )
}
const updated = (at: number | undefined, today: string) => at && `עודכן ${dayName(clock(at).date, today)} ב־${hour(at)}`

/** The team's own screen of the exams, for whoever may write by the link. */
function Desk({ at, onBack }: { at?: number; onBack?: () => void }) {
  const { v, online } = useTeam(), { date: today } = useClock(), list = examsOf(v)
  const [form, setForm] = useState({ n: 0, open: false })
  return (
    <Frame team={v.team} writes online={online}>
      <div>
        {onBack && <Back to="לאפליקציה שלי" onClick={onBack} />}
        <Heading title="מבחנים והסמכות" detail={<Swap>{updated(at, today) || examWords(list)}</Swap>}>
          <GlassButton size="lg" material="tinted" className="bg-green text-on" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={() => setForm({ n: form.n + 1, open: true })}>הוספה</GlassButton>
        </Heading>
      </div>
      <Exams empty={<Empty bare title="עוד אין כאן מבחנים" body="מוסיפים מבחן או הסמכה, ורושמים לכל אחד ציון, או רק אם עבר." />} />
      {form.n > 0 && <ExamForm key={form.n} open={form.open} onClose={() => setForm({ ...form, open: false })} />}
    </Frame>
  )
}

function Page({ board, at, online, onBack }: Seen & { online: boolean; onBack?: () => void }) {
  const { date: today } = useClock()
  const list = [...board.exams].sort(inOrder), [names, setNames] = useState(false), named = names && list.length > 1, turned = useTurned(String(named))
  // (Those who have nothing to do of these are not counted, and nothing is said before the first result.)
  const people = board.members.filter((p) => list.some((e) => takes(e, p.id))), left = people.filter((p) => leftFor(list, p.id, today).length), begun = list.some((e) => Object.keys(e.marks ?? {}).length)
  const { held, hold } = useHeld(), over = list.filter((e) => held[e.id] ?? isOver(board, e)), going = list.filter((e) => !over.includes(e)), [showOver, setShowOver] = useState<boolean | null>(null)
  const thing = (e: Shown) => <Thing key={e.id} board={board} e={e} start={list.length === 1} onOpen={(on) => hold(e.id, over.includes(e), on)} />
  const groups = [['exams', 'מבחנים', going.filter((e) => !e.skill)], ['skills', 'הסמכות מעשיות', going.filter((e) => e.skill)]] as const
  return (
    <Frame team={board.team} online={online}>
      <div>
        {onBack && <Back to="לאפליקציה שלי" onClick={onBack} />}
        <Heading title="מבחנים והסמכות" detail={<Swap>{updated(at, today) || examWords(list)}</Swap>} />
      </div>
      <Rows as="div" className="flex flex-col gap-5">
        {begun && people.length > 0 && (
          <section key="all" data-row="all" aria-label="בסך הכול" className="panel px-4 pt-3.5 pb-4">
            <p className="flex items-center gap-1.5 text-[17px] font-semibold">{!left.length && <span className="text-leaf"><Tick /></span>}<Swap>{left.length ? (left.length === 1 ? `לאחד מתוך ${people.length} נשאר מה להשלים` : `ל־${left.length} מתוך ${people.length} נשאר מה להשלים`) : allDone(board, list)}</Swap></p>
            <Level part={1 - left.length / people.length} className="mt-3 h-1.5" />
          </section>
        )}
        {list.length > 1 && <div key="how" data-row="how"><GlassTabs size="lg" aria-label="איך להציג" value={named ? 'names' : 'things'} onValueChange={(how) => setNames(how === 'names')} options={[{ value: 'things', label: 'לפי נושא' }, { value: 'names', label: 'לפי שם' }]} /></div>}
        <div key="list" data-row="list">
          <div key={String(named)} className={turned}>
            {named ? (
              <Rows className="panel overflow-hidden">{[...people].sort((a, b) => a.name.localeCompare(b.name, 'he')).map((p) => <Person key={p.id} p={p} list={list} />)}</Rows>
            ) : (
              <Rows as="div" className="flex flex-col gap-5">
                {groups.map(([id, title, some]) => some.length > 0 && (
                  <section key={id} data-row={id} aria-label={title}>
                    {list.some((e) => e.skill) && <h3 className="px-1 pb-2 text-[20px] font-bold">{title}</h3>}
                    <Rows className="panel overflow-hidden">{some.map(thing)}</Rows>
                  </section>
                ))}
                {over.length > 0 && <div key="over" data-row="over"><DoneFold label={OVER(over)} any open={showOver ?? !going.length} toggle={setShowOver}>{over.map(thing)}</DoneFold></div>}
                {!list.length && <p key="empty" data-row="empty" className="panel px-6 py-8 text-center text-[16px] text-soft">עוד אין כאן מבחנים. ברגע שיתווסף מבחן הוא יופיע כאן.</p>}
              </Rows>
            )}
          </div>
        </div>
      </Rows>
      <p className="mt-auto pt-3 text-center text-[14px] text-soft">העמוד מתעדכן לבד. אין צורך לרענן.</p>
    </Frame>
  )
}
const hour = (at: number) => new Intl.DateTimeFormat('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }).format(at)
/** A grade, where there is one to show. */
const shownGrade = (e: Shown, id: Id) => { const n = gradeOf(e.marks?.[id]); return e.pass !== null && typeof n === 'number' ? n : null }

/** One exam: how many, and with a press who. */
function Thing({ board, e, start, onOpen }: { board: Board; e: Shown; start: boolean; onOpen: (open: boolean) => void }) {
  const { date: today } = useClock()
  const [open, setOpen] = useState(start)
  useOpened(open, onOpen)
  const { people, passed, b, c, fail, sat, none, sums } = examSums(board, e), ahead = !!e.date && e.date > today
  const on = (date: string | null) => (date && date >= today ? `, ${dayName(date, today)}` : '')
  const parts = [
    { id: 'pass', words: e.skill ? 'ביצעו' : 'עברו', who: passed, look: 'text-leaf' }, { id: 'b', words: `צריכים ${SITTING.b}${on(e.second)}`, who: b, look: 'text-alarm' }, { id: 'c', words: `צריכים ${SITTING.c}${on(e.third)}`, who: c, look: 'text-alarm' },
    { id: 'fail', words: 'לא עברו', who: fail, look: 'text-alarm' }, { id: 'sat', words: `נבחנו, ${WAIT(e)}`, who: sat, look: 'text-soft' }, { id: 'none', words: none.length === people.length && ahead ? 'צריכים לעשות' : NONE(e), who: none, look: 'text-soft' },
  ].filter((x) => x.who.length)
  const about = [e.date && dayName(e.date, today), e.who && `${people.length} מהצוות`].filter(Boolean).join(' · ')
  return (
    <li data-row={e.id} className="border-t border-line first:border-t-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="press flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-start">
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-snug font-semibold break-words">{e.title}</span>
          {about && <span className="mt-0.5 block text-[14px] text-soft">{about}</span>}
          <span className="mt-1 block text-[14px] font-medium text-leaf tabular-nums"><Swap id={sums.join()}>{none.length === people.length ? (ahead ? 'עוד לפנינו' : 'עוד אין תוצאות') : <span className="flex flex-wrap gap-x-2.5">{sums.map((x, i) => <span key={i} className="whitespace-nowrap">{x}</span>)}</span>}</Swap></span>
        </span>
        <span className="text-soft"><Arrow open={open} /></span>
      </button>
      <Fold open={open}>
        <Rows as="div" className="flex flex-col gap-4 px-4 pb-4">
          {parts.map(({ id, words, who, look }) => (
            <section key={id} data-row={id} aria-label={words}>
              <h4 className={`flex items-center gap-1 text-[14px] font-semibold ${look}`}>{id === 'pass' && <Tick size={15} />}{words} ({who.length})</h4>
              <Rows className="mt-2 flex flex-wrap gap-2">
                {who.map((p) => {
                  const grade = shownGrade(e, p.id), last = lastOf(e.marks?.[p.id])
                  return <li key={p.id} data-row={p.id} className="flex items-center gap-1.5 rounded-full bg-current/5 px-3 py-1.5 text-[15px]">{p.name}{grade !== null && <b className="font-semibold tabular-nums">{grade}</b>}{id === 'pass' && last !== 'a' && <span className="text-[13px] text-soft">{SITTING[last!]}</span>}</li>
                })}
              </Rows>
            </section>
          ))}
        </Rows>
      </Fold>
    </li>
  )
}

/** One person: how much of theirs is behind them, and with a press what. */
function Person({ p, list }: { p: { id: Id; name: string }; list: Shown[] }) {
  const { date: today } = useClock()
  const [open, setOpen] = useState(false)
  const own = list.filter((e) => takes(e, p.id)), left = leftFor(own, p.id, today), done = doneOf(own, p.id).length, waits = waitsOf(own, p.id).length, all = done + waits + left.length
  const words = left.length ? `נשאר: ${left.map(({ e }) => e.title).join(', ')}` : waits ? 'ממתין לתוצאות' : done ? 'הכול הושלם' : ''
  return (
    <li data-row={p.id} className="border-t border-line first:border-t-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="press flex min-h-18 w-full items-center gap-3 px-4 py-3 text-start">
        <Avatar name={p.name} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-snug font-semibold break-words">{p.name}</span>
          {words && <span className={`mt-0.5 block text-[14px] ${left.length || waits ? 'text-soft' : 'font-medium text-leaf'}`}><Swap>{words}</Swap></span>}
        </span>
        {all > 0 && <span className="shrink-0 text-[14px] text-soft tabular-nums"><Swap>{`${done} מתוך ${all}`}</Swap></span>}
        <span className="text-soft"><Arrow open={open} /></span>
      </button>
      <Fold open={open}>
        <Rows className="px-4 pb-2">
          {own.map((e) => {
            const m = e.marks?.[p.id], how = outcomeOf(e, m), grade = shownGrade(e, p.id)
            return (
              <li key={e.id} data-row={e.id} className="flex min-h-14 items-center gap-3 border-t border-line py-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] leading-snug font-medium break-words">{e.title}</span>
                  <span className={`flex items-center gap-1 text-[14px] ${how === 'pass' ? 'text-leaf' : how && how !== 'sat' ? 'font-semibold text-alarm' : 'text-soft'}`}>{how === 'pass' && <Tick size={15} />}<Swap>{how === null ? (e.date && e.date > today ? dayName(e.date, today) : howIs(e, how)) : standing(e, m)}</Swap></span>
                </span>
                {grade !== null && <span className="shrink-0 text-[18px] font-bold tabular-nums"><Swap>{String(grade)}</Swap></span>}
              </li>
            )
          })}
        </Rows>
      </Fold>
    </li>
  )
}

// ---------- The ממ״ש's side ----------

/** The line under the exams that opens it. */
export function BoardRow() {
  const { v } = useTeam(), [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="press panel flex min-h-14 w-full items-center gap-3 px-4 py-3 text-start">
        <Icon icon={ViewIcon} className="text-leaf" />
        <span className="min-w-0 flex-1 text-[17px] leading-snug font-semibold">קישור למפקדים</span>
        <span className={`shrink-0 text-[15px] ${v.board ? 'font-medium text-leaf' : 'text-soft'}`}><Swap>{v.board ? (v.board.edit ? 'פתוח לעריכה' : 'פתוח לצפייה') : 'צפייה או עריכה'}</Swap></span>
        <span className="-rotate-90 text-soft rtl:rotate-90"><Arrow open={false} /></span>
      </button>
      <BoardSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function BoardSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { v, act, tryAct } = useTeam(), ask = useConfirm()
  const [picked, setPicked] = useState({ grades: false, edit: false }), may = { grades: !!(v.board ?? picked).grades, edit: !!(v.board ?? picked).edit }
  const set = (next: Partial<typeof may>) => { const all = { ...may, ...next }; setPicked(all); if (v.board) void tryAct('board.on', all) }
  // (While it is being closed the pane keeps the link it showed.)
  const last = useRef(v.board)
  if (v.board) last.current = v.board
  const link = last.current ? boardLink(last.current.key, last.current) : ''
  const text = `מבחנים והסמכות של ${v.team.name}:\n${link}\n\n${may.edit ? 'אפשר לראות מי עבר, לרשום ציונים ולחלק אותם. לא צריך להירשם.' : 'רואים מי עבר ומי עוד לא. הקישור לצפייה בלבד ומתעדכן לבד.'}`
  return (
    <Sheet open={open} onClose={onClose} title="קישור למפקדים" description="מי שמקבל את הקישור רואה מי עבר מה ומה נשאר לכל אחד, בלי להירשם, וכל סימון מופיע שם מיד. שום דבר אחר מהאפליקציה לא רואים שם.">
      <div data-row="edit"><Toggle label="גם רישום ועריכה" detail={may.edit ? 'כל מי שיש לו את הקישור רואה את הציונים, רושם, מוסיף ועורך מבחנים ומחלק. למחוק מבחן אפשר רק מכאן.' : 'כרגע הקישור לצפייה בלבד'} on={may.edit} set={(edit) => set({ edit })} />
        <Fold open={!may.edit}><div className="pt-4"><Toggle label="עם הציונים" detail={may.grades ? 'רואים את הציון של כל אחד' : 'רואים רק מי עבר ומי לא'} on={may.grades} set={(grades) => set({ grades })} /></div></Fold></div>
      <div data-row="link">
        <Fold open={!v.board}><Do run={() => act('board.on', may)} label="יצירת קישור" className="w-full bg-green text-on" /></Fold>
        <Fold open={!!v.board}>{link && (
          <div className="flex flex-col gap-3">
            <SendLink link={link} href={`https://wa.me/?text=${encodeURIComponent(text)}`} />
            <div className="flex flex-wrap justify-between gap-x-4 text-[15px] font-medium">
              <a href={link} className="press flex min-h-11 items-center rounded-full px-3 text-leaf">איך זה נראה משם</a>
              <button type="button" className="press min-h-11 rounded-full px-3 text-alarm" onClick={() => { onClose(); ask({ title: 'למחוק את הקישור?', body: 'מי שקיבל אותו לא יראה יותר כלום. מה שכבר נרשם נשאר, ואפשר ליצור קישור חדש בכל רגע.', yes: 'מחיקה', run: () => void tryAct('board.off') }) }}>מחיקת הקישור</button>
            </div>
          </div>
        )}</Fold>
      </div>
    </Sheet>
  )
}
