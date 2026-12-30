// Exams and practical certifications: who has passed, who needs מועד ב׳ or מועד ג׳, who has not done it yet, and everyone's own
// grade. One list serves the tasks screen and a נע״ת's own place. Whoever runs an exam opens it to write down the results, or
// goes by the names: what each person still has ahead of them. Each of the others sees only what they were told.
import { GoogleSheetIcon, WhatsappIcon } from '@hugeicons/core-free-icons'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { GlassTabs } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { toast } from '@/components/liquid-glass/glass-toast'
import { choosesPeople, clock, gradeOf, howIs, inApp, isLeft, lastOf, naatName, outcomeOf, resultsOf, runsExam, runsNaat, SITTING, SITTINGS, takes, teamTitles, toldOf, untold, type Id, type Mark, type NaatKey, type Outcome, type Score, type SeenExam, type Shown, type Sitting, type View } from '../../shared/core.ts'
import { BoardRow } from './board'
import { allDone, doneOf, examSums, examText, hasGrades, isOver, leftFor, leftWord, NONE, takersOf, WAIT, waitsOf } from './exam-text'
import { examFile, handOver } from './excel'
import { ring, Swap, Tick, useTurned } from './motion'
import { gaveKey, toldKey, useNews } from './news'
import { whatsapp } from './people'
import { Fold, Rows } from './settle'
import { useClock, useTeam } from './team'
import { Arrow, Avatar, Chip, crewOf, dayName, Do, DoneFold, Group, Icon, Input, Level, More, PeoplePicker, Select, Sheet, Toggle, useColour, useConfirm, useFound, useHeld } from './ui'

/** The newest first. One without a day stands by the day it was written. */
const dayOf = (e: Shown) => e.date ?? clock(e.at).date
export const inOrder = (a: Shown, b: Shown) => dayOf(b).localeCompare(dayOf(a)) || b.at - a.at
export const examsOf = (v: View, naat?: NaatKey) => (v.exams ?? []).filter((e) => naat === undefined || e.naat === naat).sort(inOrder)
/** Whether this person may add an exam at all: the ממ״ש, or whoever has one of the team's titles. */
export const mayExam = (v: View) => choosesPeople(v, v.me)
export function examWords(list: Shown[]) {
  const skills = list.filter((e) => e.skill).length, exams = list.length - skills
  return [exams && (exams === 1 ? 'מבחן אחד' : `${exams} מבחנים`), skills && (skills === 1 ? 'הסמכה אחת' : `${skills} הסמכות`)].filter(Boolean).join(' · ') || 'עוד אין כאן כלום'
}
/** Those whose results this person writes. */
const runBy = (v: View) => examsOf(v).filter((e) => e.marks && runsExam(v, v.me, e)).sort((a, b) => Number(!!a.skill) - Number(!!b.skill))
/** For whoever follows: how many have something left. (One is said in words.) */
export const leftCount = (v: View, today: string) => { const n = leftOf(v, today); return n && n > 1 ? n : 0 }
/** Null while there is nothing to say. */
function leftOf(v: View, today: string) {
  const list = runBy(v)
  return list.some((e) => Object.keys(e.marks!).length) ? v.members.filter((p) => leftFor(list, p.id, today).length).length : null
}
export function leftWords(v: View, today: string) {
  const list = runBy(v), n = leftOf(v, today)
  if (n === null) return null
  return n === 0 ? (v.members.some((p) => waitsOf(list, p.id).length) ? 'ממתינים לתוצאות' : 'הכול הושלם') : n === 1 ? 'לאחד נשאר להשלים' : `ל־${n} נשאר להשלים`
}

/** By what it is, or by whose. It stays as it was chosen for as long as the app is open. */
let byName = false
/** What was given out opens on the message for the team's group. */
export const giveTo = (id: Id) => `give-${id}`
/** `naat`: only of this one. `focus`: the exam to go to, or by `giveTo` its message. */
export function Exams({ naat, focus: to = null, empty }: { naat?: NaatKey; focus?: string | null; empty?: ReactNode }) {
  const { v, manager, guest } = useTeam()
  const list = examsOf(v, naat), runs = naat === undefined ? runBy(v) : []
  const focus = to?.replace(/^give-/, '') ?? null, asked = list.find((e) => e.marks && giveTo(e.id) === to)
  const [message, setMessage] = useState(true)
  const [names, setNames] = useState(byName && !focus), named = names && runs.length > 1
  const choose = (on: boolean) => { byName = on; setNames(on) }
  // Whoever had something left when it was chosen stays while it is being written.
  const { date: today } = useClock(), left = v.members.filter((p) => leftFor(runs, p.id, today).length).map((p) => p.id)
  const [only, setOnly] = useState<Id[] | null>(null)
  const [sending, setSending] = useState(false)
  const turned = useTurned(String(named))
  useFound(focus)
  // As with a new task: showing it is seeing it, and it stays marked for as long as this list is open.
  const { grades, see } = useNews(), sent = asked && gaveKey(asked, v.me)
  useEffect(() => { if (sent) see([sent]) }, [sent, see])
  const news = grades.filter((e) => list.some((x) => x.id === e.id)).map(toldKey), key = news.join()
  const [kept, setKept] = useState<string[]>([])
  useEffect(() => { if (!key || named) return; const ids = key.split(','); setKept((old) => [...old, ...ids]); see(ids) }, [key, see, named])
  const isNew = (e: SeenExam) => !!e.mine && [...news, ...kept].includes(toldKey(e))
  // What everybody has passed goes by itself. One that is open stays where it is until it is closed: nothing leaves from under the finger with its last grade.
  const { held, hold } = useHeld(), over = list.filter((e) => held[e.id] ?? (isOver(v, e) && !isNew(e))), going = list.filter((e) => !over.includes(e))
  const row = (e: SeenExam) => <Row key={e.id} e={e} inNaat={naat !== undefined} isNew={isNew(e)} onOpen={(on) => hold(e.id, over.includes(e), on)} />
  const [showOver, setShowOver] = useState<boolean | null>(over.some((e) => e.id === focus) || null)
  const groups = [['exams', 'מבחנים', going.filter((e) => !e.skill)], ['skills', 'הסמכות מעשיות', going.filter((e) => e.skill)]] as const
  return (
    <Rows as="div" className="flex flex-col gap-5">
      {runs.length > 1 && (
        <div key="how" data-row="how">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <GlassTabs size="lg" aria-label="איך להציג" value={named ? 'names' : 'things'} onValueChange={(how) => { choose(how === 'names'); setOnly(null) }} options={[{ value: 'things', label: 'לפי נושא' }, { value: 'names', label: 'לפי שם' }]} />
            <span className="flex gap-2">
              <Chip on={named && !!only} onClick={() => { setOnly(named && only ? null : left); choose(true) }}>נשאר להם <span className="tabular-nums"><Swap>{String(left.length)}</Swap></span></Chip>
              <button type="button" aria-label="שליחת הרשימה בווצאפ" onClick={() => setSending(true)} className="press grid size-11 place-items-center rounded-full bg-tint text-leaf"><Icon icon={WhatsappIcon} /></button>
            </span>
          </div>
          <Send open={sending} onClose={() => setSending(false)} list={runs} names={named} left={named && !!only} />
        </div>
      )}
      <div key="list" data-row="list">
        {asked && <Send open={message} onClose={() => setMessage(false)} list={[asked]} given />}
        <div key={String(named)} className={turned}>
          {named ? <Names list={runs} only={only && [...only, ...left]} /> : (
            <Rows as="div" className="flex flex-col gap-5">
              {groups.map(([id, title, some]) => some.length > 0 && (
                <section key={id} data-row={id} aria-label={title}>
                  {list.some((e) => e.skill) && <h3 className="px-1 pb-2 text-[20px] font-bold">{title}</h3>}
                  <Rows className="panel overflow-hidden">{some.map(row)}</Rows>
                </section>
              ))}
              {over.length > 0 && <div key="over" data-row="over"><DoneFold label={OVER(over)} any open={showOver ?? !going.length} toggle={setShowOver} foot="כולם סיימו. אם יתווסף מי שעוד לא, זה יחזור למעלה.">{over.map(row)}</DoneFold></div>}
              {!list.length && <div key="empty" data-row="empty" className="panel overflow-hidden">{empty}</div>}
            </Rows>
          )}
        </div>
      </div>
      {manager && !guest && naat === undefined && (list.length > 0 || v.board) && <div key="board" data-row="board"><BoardRow /></div>}
    </Rows>
  )
}

/** Everybody is through with these. */
export const OVER = (list: Shown[]) => `הסתיימו (${list.length})`
/** Says when a row is opened, and when it is closed or goes away. */
export function useOpened(open: boolean, say: (open: boolean) => void) {
  useEffect(() => { if (!open) return; say(true); return () => say(false) }, [open])
}

function Row({ e, inNaat, isNew, onOpen }: { e: SeenExam; inNaat: boolean; isNew: boolean; onOpen: (open: boolean) => void }) {
  const { v } = useTeam()
  const { date: today } = useClock()
  // (Everyone's places to write in are made only once they are asked for.)
  const [open, setOpen] = useState<boolean | null>(null)
  useOpened(!!open, onOpen)
  const runs = runsExam(v, v.me, e) && !!e.marks, mine = outcomeOf(e, e.mine)
  const few = runs && e.who ? takersOf(v, e) : null
  const about = [!inNaat && e.naat && naatName(v, e.naat), e.date && dayName(e.date, today), few && (crewOf(v, few.map((p) => p.id))?.name ?? (few.length && few.length < 3 ? few.map((p) => p.name).join(', ') : `${few.length} מהצוות`))].filter(Boolean).join(' · ')
  const { none, people, sums } = examSums(v, e), day = 'font-semibold text-ink'
  const inside = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-snug font-semibold break-words"><span data-same="title">{e.title}</span></span>
        <span className="mt-0.5 flex flex-wrap gap-x-2 text-[14px] text-soft">
          {isNew && <span className="font-semibold text-news">חדש</span>}
          {about && <span>{about}</span>}
          {e.second && (runs || !mine || mine === 'b') && <span className={day}>{SITTING.b} {dayName(e.second, today)}</span>}
          {e.third && (runs || mine === 'c') && <span className={day}>{SITTING.c} {dayName(e.third, today)}</span>}
        </span>
        {runs && <span className="mt-1 block text-[14px] font-medium text-leaf tabular-nums"><Swap id={none.length === people.length ? '' : sums.join()}>{none.length === people.length ? (e.skill ? 'רישום מי ביצע' : e.pass === null ? 'רישום תוצאות' : 'רישום ציונים') : <span className="flex flex-wrap gap-x-2.5">{sums.map((x, i) => <span key={i} className="whitespace-nowrap">{x}</span>)}</span>}</Swap></span>}
      </span>
      <Mine e={e} runs={runs} />
      {runs && <span className="text-soft"><Arrow open={!!open} /></span>}
    </>
  )
  const look = 'flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-start'
  return (
    <li data-row={e.id} className="border-t border-line first:border-t-0">
      {runs ? <button type="button" aria-expanded={!!open} onClick={() => setOpen(!open)} className={`press ${look}`}>{inside}</button> : <div className={look}>{inside}</div>}
      {runs && <Fold open={!!open}>{open !== null && <Marks e={e} />}</Fold>}
    </li>
  )
}

/** What this person was told, and only that. */
function Mine({ e, runs }: { e: SeenExam; runs: boolean }) {
  const { date: today } = useClock()
  const how = outcomeOf(e, e.mine), grade = gradeOf(e.mine), at = lastOf(e.mine)
  // (Whoever runs it sees by the list that there is nothing yet, and an exam still ahead says its day.)
  if (!how) return runs || (e.date && e.date > today) ? null : <span className="shrink-0 text-[14px] text-soft">{e.skill ? 'עוד לא סומן' : e.pass === null ? 'עוד אין תוצאה' : 'עוד אין ציון'}</span>
  if (how === 'sat') return <span className="shrink-0 text-[14px] text-soft">{howIs(e, how)}</span>
  return (
    <span className="flex shrink-0 flex-col items-center text-center">
      {/* (Beside how everybody did, a number alone could be taken for the average.) */}
      <span className={runs && typeof grade === 'number' && e.pass !== null ? 'mb-1 text-[12px] leading-none text-soft' : 'sr-only'}>{e.pass === null ? 'התוצאה שלך' : 'הציון שלך'}<span className="sr-only">: </span></span>
      {typeof grade === 'number' && e.pass !== null && <span className="figure text-[34px]"><Swap>{String(grade)}</Swap></span>}
      <span className={`mt-1 flex items-center gap-1 text-[14px] font-semibold ${how === 'pass' ? 'text-leaf' : 'text-alarm'}`}>{how === 'pass' ? <><Tick size={16} />{`${e.skill ? 'ביצעת' : 'עברת'}${at === 'a' ? '' : ` ב${SITTING[at!]}`}`}</> : how === 'fail' ? 'לא עברת' : SITTING[how]}</span>
    </span>
  )
}

/** Writes one result of one person: a grade, how it went without one, or with null that nothing is known. */
function useMarks(e: SeenExam, member: Id) {
  const { tryAct } = useTeam()
  return { mark: (sitting: Sitting, value: number | 'sat' | true | 'no' | null) => tryAct('exam.mark', { id: e.id, member, sitting, value }) }
}
/** The מועד they are in: the one they need, or the last they have been to. */
const nowAt = (how: Outcome | null, last: Sitting | undefined): Sitting => (how === 'b' || how === 'c' ? how : (last ?? 'a'))
type Went = 'sat' | 'pass' | 'no'
/** How one time went, by itself. */
const went = (e: SeenExam, m: Mark | undefined, x: Sitting): Went | null => { const how = outcomeOf(e, m?.[x] === undefined ? undefined : { a: m[x] }); return how === 'sat' || how === 'pass' ? how : how && 'no' }
/** How it stands with them, under the name. `before`: with the grade that was not enough, where it is not beside it. */
export function standing(e: Shown, m: Mark | undefined, before = false) {
  const how = outcomeOf(e, m), last = lastOf(m), grade = gradeOf(m)
  if (how === null) return 'סימון תוצאה'
  if (how === 'pass') return `${howIs(e, how)}${last === 'a' ? '' : ` ב${SITTING[last!]}`}`
  if (how === 'sat') return `נבחן${last === 'a' ? '' : ` ב${SITTING[last!]}`}, ${howIs(e, how)}`
  return how === 'fail' ? `לא עבר ב${SITTING.c}` : `לא עבר${before && e.pass !== null && typeof grade === 'number' ? ` (${grade})` : ''}, צריך ${SITTING[how]}`
}
/** The name, how it stands, and a press that opens the rest. `tick`: where there is none beside it. */
function Who({ name, words, how, tick, open, toggle }: { tick: boolean; name: string; words: string; how: Outcome | null; open: boolean; toggle: () => void }) {
  return (
    <button type="button" aria-expanded={open} onClick={toggle} className="press flex min-h-14 min-w-0 flex-1 flex-col items-start justify-center rounded-xl text-start leading-snug">
      <span className="max-w-full text-[16px] font-medium break-words">{name}</span>
      <span className={`flex max-w-full items-center gap-1 text-[14px] ${how === 'pass' ? 'text-leaf' : how === 'sat' ? 'text-soft' : how ? 'font-semibold text-alarm' : 'font-medium text-leaf'}`}>
        {/* (On a narrow phone it breaks after the comma, not in the middle of what is needed.) */}
        <Swap id={`${how}${words}`}><span className="flex items-center gap-1">{how === 'pass' && tick && <Tick size={15} />}<span>{words.split(', ').map((x, i, all) => <Fragment key={i}>{i > 0 && ' '}<span className="inline-block">{x}{i < all.length - 1 && ','}</span></Fragment>)}</span></span></Swap><Arrow open={open} />
      </span>
    </button>
  )
}
/** Everything there is to say of one person: a line for every time. Under one that was not passed the next one opens. */
function Times({ e, p, open }: { e: SeenExam; p: { id: Id; name: string }; open: boolean }) {
  const { mark } = useMarks(e, p.id), m = e.marks?.[p.id], last = lastOf(m)
  const lines = SITTINGS.filter((x, i) => !i || m?.[x] !== undefined || went(e, m, SITTINGS[i - 1]!) === 'no')
  const ways: [Went, string][] = e.skill ? [['pass', 'ביצע'], ['no', 'לא עבר']] : [['sat', 'נבחן'], ['pass', 'עבר'], ['no', 'לא עבר']]
  return (
    <Fold open={open}>
      <div className="pb-3">
        <Rows as="div">
          {lines.map((x) => {
            const how = went(e, m, x), grade = e.pass !== null && m?.[x]
            // (A grade says by itself how it went, and what is behind them stays as it is for as long as there is something after it.)
            const fixed = typeof grade === 'number' ? `${how === 'pass' ? 'עבר' : 'לא עבר'}, לפי הציון ${grade}` : x !== last && m?.[x] !== undefined ? 'לא עבר' : null
            return (
              <div key={x} data-row={x} role="group" aria-label={`${p.name}, ${e.title}, ${SITTING[x]}`} className="flex min-h-12 items-center gap-2">
                <span className="w-16 shrink-0 text-[15px] font-medium">{SITTING[x]}</span>
                <Rows as="span" className="block min-w-0 flex-1">
                  {fixed ? <span key="said" data-row="said" className="block text-[15px] text-soft">{fixed}</span>
                    : <span key="ways" data-row="ways" className="flex gap-1.5">{ways.map(([way, words]) => <Chip key={way} on={how === way} bad={way === 'no'} className="px-3" onClick={() => void mark(x, how === way ? null : way === 'pass' ? true : way)}>{words}</Chip>)}</span>}
                </Rows>
              </div>
            )
          })}
        </Rows>
        {/* (Once a grade that was enough is written there is nothing left to choose, and after the last time there is no next one.) */}
        <Fold open={lines.length < SITTINGS.length && !(went(e, m, last ?? 'a') === 'pass' && typeof gradeOf(m) === 'number' && e.pass !== null)}><p className="pt-1 text-[14px] text-soft">מי שלא עבר ממשיך למועד הבא.</p></Fold>
      </div>
    </Fold>
  )
}
/** Done or not yet, in its circle. */
function Done({ e, p, m }: { e: SeenExam; p: { id: Id; name: string }; m: Mark | undefined }) {
  const { mark } = useMarks(e, p.id), how = outcomeOf(e, m), on = useColour('switch'), box = useRef<HTMLSpanElement>(null)
  return (
    <span ref={box} className="whole-label relative grid h-11 w-13 shrink-0 place-items-center">
      <Checkbox label={`${p.name}, ${e.title}: ${howIs(e, 'pass')}`} checked={how === 'pass'} onChange={(done) => { if (done) ring(box.current!.querySelector('[role=checkbox]')); void mark(done ? nowAt(how, lastOf(m)) : lastOf(m)!, done || null) }} color={on} shape="circle" size="md" />
    </span>
  )
}

/** Who still has what ahead of them. */
function Names({ list, only }: { list: SeenExam[]; only: Id[] | null }) {
  const { v } = useTeam()
  // (Whoever has nothing at all to do of these has nothing to show.)
  const shown = v.members.filter((p) => (only ? only.includes(p.id) : list.some((e) => takes(e, p.id)))).sort((a, b) => a.name.localeCompare(b.name, 'he'))
  return (
    <>
      <Rows className="panel overflow-hidden">
        {shown.map((p) => <Person key={p.id} p={p} list={list} />)}
        {!shown.length && <li data-row="none" className="flex min-h-18 items-center justify-center gap-1.5 px-4 text-[16px] font-semibold text-leaf"><Tick />{allDone(v, list)}</li>}
      </Rows>
      {list.map((e) => <Give key={e.id} e={e} named />)}
    </>
  )
}
function Person({ p, list }: { p: { id: Id; name: string }; list: SeenExam[] }) {
  const { date: today } = useClock()
  const [open, setOpen] = useState<boolean | null>(null)
  const left = leftFor(list, p.id, today), done = doneOf(list, p.id).length, waits = waitsOf(list, p.id), all = done + waits.length + left.length
  const words = [...left.map(({ e, how }) => `${e.title}: ${leftWord(e, how)}`), ...waits.map((e) => `${e.title}: ${howIs(e, 'sat')}`)]
  return (
    <li data-row={p.id} className="border-t border-line first:border-t-0">
      <button type="button" aria-expanded={!!open} onClick={() => setOpen(!open)} className="press flex min-h-18 w-full items-center gap-3 px-4 py-3 text-start">
        <Avatar name={p.name} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-snug font-semibold break-words">{p.name}</span>
          {all > 0 && <span className={`mt-0.5 block text-[14px] ${words.length ? 'text-soft' : 'font-medium text-leaf'}`}><Swap>{words.join(' · ') || 'הכול הושלם'}</Swap></span>}
        </span>
        {all > 0 && <span className="shrink-0 text-[14px] text-soft tabular-nums"><Swap>{`${done} מתוך ${all}`}</Swap></span>}
        <span className="text-soft"><Arrow open={!!open} /></span>
      </button>
      <Fold open={!!open}>{open !== null && <Rows className="px-4 pb-2">{list.filter((e) => takes(e, p.id)).map((e) => <Thing key={e.id} e={e} p={p} />)}</Rows>}</Fold>
    </li>
  )
}
/** One exam of one person. The grade that is written here is of the מועד they are in; the others are in its own list. */
function Thing({ e, p }: { e: SeenExam; p: { id: Id; name: string } }) {
  const { date: today } = useClock()
  const m = e.marks?.[p.id], how = outcomeOf(e, m), { mark } = useMarks(e, p.id), now = nowAt(how, lastOf(m)), grade = m?.[now]
  const [open, setOpen] = useState(false)
  return (
    <li data-row={e.id} className="border-t border-line py-0.5">
      <div className="flex items-center gap-2">
        <Who name={e.title} words={how === null && !isLeft(e, how, today) ? dayName(e.date!, today) : standing(e, m, true)} how={how} tick={e.pass !== null} open={open} toggle={() => setOpen(!open)} />
        {e.pass === null ? <Done e={e} p={p} m={m} /> : <span className="w-[4.25rem] shrink-0"><Rows as="span" className="block"><span key={now} data-row={now} className="block"><Grade label={`${p.name}, ${e.title}, ${now === 'a' ? 'ציון' : `ציון ב${SITTING[now]}`}`} sitting="any" hint="ציון" value={grade} save={(n) => mark(now, n)} /></span></Rows></span>}
      </div>
      <Times e={e} p={p} open={open} />
    </li>
  )
}

/** Who has done what, as a message: the list as it is on the screen, by what it is or by whose. */
function Send({ open, onClose, ...list }: { open: boolean; onClose: () => void } & Listed) {
  return (
    <Sheet open={open} onClose={onClose} title={list.given ? `חולקו ${list.list[0]!.pass === null ? 'תוצאות' : 'ציונים'}` : 'שליחה בווצאפ'} description={list.given ? 'מי שבאפליקציה כבר רואה את שלו. זו הודעה מוכנה לקבוצה.' : undefined}>
      <Message {...list} />
    </Sheet>
  )
}
/** Longer than this, WhatsApp may open without the text. */
const LONG = 4000
/** `given`: only what was given out, and that it was. In each of them it can also be one long message of everything. */
type Listed = { list: SeenExam[]; names?: boolean; left?: boolean; given?: boolean }
function Message({ list: some, names, left, given }: Listed) {
  const { v } = useTeam(), all = runBy(v)
  const [whole, setFull] = useState(false), full = whole && all.length > 1
  const list = full ? all : given ? some.map(toldOf) : some
  const { date: today } = useClock()
  // (What was not given out yet is never in it with its grade unless that was asked for.)
  const hidden = (full || !given) && list.some((e) => e.pass !== null && untold(e).length > 0)
  const [picked, setGrades] = useState<boolean | null>(null), grades = picked ?? (!!given && !hidden)
  const text = examText(v, list, full ? { full, grades, today } : { names, left, grades, given, today }), look = `${full} ${grades}`, turned = useTurned(look)
  const href = whatsapp('', text), long = href.length > LONG
  const copy = async () => { try { await navigator.clipboard.writeText(text) } catch { throw new Error('ההעתקה לא הצליחה. אפשר ללחוץ לחיצה ארוכה על ההודעה') } }
  return (
    <>
      <div data-row="text" className="tidy-scroll max-h-[clamp(120px,100dvh-560px,36dvh)] overflow-y-auto overscroll-contain rounded-2xl bg-current/8 px-4 py-3">
        {/* (As WhatsApp shows it: what is between two stars is bold.) */}
        <p key={look} className={`${turned} text-[15px] leading-relaxed break-words whitespace-pre-line select-text`}>{text.split(/\*([^*\n]+)\*/).map((part, i) => (i % 2 ? <b key={i} className="font-semibold">{part}</b> : part))}</p>
      </div>
      {all.length > 1 && <div data-row="full"><Toggle label="סיכום מלא" detail="הכול בהודעה אחת, ומה נשאר לכל אחד" on={full} set={setFull} /></div>}
      <div data-row="grades" className="empty:hidden">{hasGrades(v, all) && <Fold open={(full || !left) && hasGrades(v, list)}><Toggle label="עם הציונים" detail={hidden ? 'כולם יראו, גם ציונים שעוד לא חולקו' : 'כל מי שיקבל את ההודעה יראה אותם'} on={grades} set={setGrades} /></Fold>}</div>
      <div data-row="send" className="flex flex-col gap-3">
        <a href={href} onClick={() => { if (long) void copy().catch(() => {}) }} target="_blank" rel="noreferrer" className="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-green font-semibold text-on"><Icon icon={WhatsappIcon} />שליחה בווצאפ</a>
        {long && <p className="text-center text-[14px] text-soft">בלחיצה ההודעה גם מועתקת. אם ווצאפ נפתח בלי הטקסט, פשוט מדביקים.</p>}
        <Do run={copy} label="העתקת ההודעה" done="הועתק" className="bg-current/8" />
      </div>
    </>
  )
}

/** What was written and not yet said to those whose it is. `named`: it is not in the exam's own list. */
function Give({ e, named }: { e: SeenExam; named?: boolean }) {
  const { v, act, guest } = useTeam()
  // (Whoever is not in the app has nowhere to see it. But whoever writes by the link also says so to the ממ״ש, who tells the group.)
  const away = (id: Id) => !v.members.some((m) => m.id === id && inApp(m)), fresh = untold(e).filter((id) => v.members.some((m) => m.id === id)), ready = guest ? fresh : fresh.filter((id) => !away(id))
  // The button says that it worked, with what it was pressed with, before it goes.
  const [held, setHeld] = useState<{ n: number; grades: boolean; some: boolean } | null>(null)
  const [times, setTimes] = useState(0)
  const { n, grades, some } = held ?? { n: ready.length, some: ready.some(away), grades: e.pass !== null && ready.some((id) => typeof gradeOf(resultsOf(e.marks![id])) === 'number') }
  const give = async () => {
    // A grade that is still being written goes along: on an iPhone a press on a button does not leave the field.
    ;(document.activeElement as HTMLElement | null)?.blur()
    setHeld({ n, grades, some })
    try { await act('exam.give', { id: e.id }) } catch (err) { setHeld(null); throw err }
  }
  const label = grades ? (n === 1 ? 'חלוקת ציון אחד' : `חלוקת ${n} ציונים`) : n === 1 ? 'שליחת תוצאה אחת' : `שליחת ${n} תוצאות`
  return (
    <Fold open={n > 0}>
      <div className={named ? 'pt-4' : 'pt-3 pb-1'}>
        <Do key={times} run={give} onDone={() => { setHeld(null); setTimes(times + 1) }} label={named ? `${e.title}: ${label}` : label} done={grades ? (n === 1 ? 'הציון חולק' : 'הציונים חולקו') : n === 1 ? 'התוצאה נשלחה' : 'התוצאות נשלחו'} className="w-full bg-green text-on" />
        <p className="mt-1.5 text-center text-[14px] text-soft">{some ? 'מי שבאפליקציה' : 'כל אחד'} מקבל התראה ורואה רק את {grades ? 'הציון' : 'התוצאה'} שלו.{guest && ' הממ״ש מקבל הודעה מוכנה לקבוצה.'}</p>
      </div>
    </Fold>
  )
}

type Part = 'sat' | 'b' | 'c' | 'none'
/** Everyone's results, to be written one after the other. The places for מועד ב׳ and ג׳ are there only for whoever needs them. */
function Marks({ e }: { e: SeenExam }) {
  const { v, tryAct } = useTeam()
  const { date: today } = useClock(), graded = e.pass !== null
  const [editing, setEditing] = useState(false), [sending, setSending] = useState(false)
  // Whoever was in a chosen part stays in it while their grade is being written, although they may no longer belong there.
  const [only, setOnly] = useState<{ what: Part; ids: Id[] } | null>(null)
  const sums = examSums(v, e), { people, how, passed, sat, none } = sums
  const list = only ? people.filter((p) => only.ids.includes(p.id) || sums[only.what].includes(p)) : people
  const pick = (what: Part) => setOnly(only?.what === what ? null : { what, ids: sums[what].map((p) => p.id) })
  const ask = useConfirm()
  // Most have passed. Those whom it was asked about are the ones it is written for, whatever has been written meanwhile.
  const past = !e.date || e.date <= today, others = none.length < people.length ? 'כל השאר' : 'כולם'
  const rests = [
    !e.skill && none.length > 0 && { id: 'sat', who: none, words: `${others} נבחנו`, more: graded ? 'את הציון רושמים כשהוא מגיע.' : 'את התוצאה רושמים כשהיא מגיעה.' },
    // (Whoever waits for a result has been to it, and whoever has nothing written may not have been.)
    (sat.length > 0 || none.length > 0) && { id: 'pass', who: sat.length ? sat : none, words: sat.length ? 'הממתינים עברו' : `${others} ${e.skill ? 'ביצעו' : 'עברו'}`, more: graded ? 'הם יסומנו בלי ציון, ואפשר להוסיף אותו אחר כך.' : '' },
  ].filter((x) => !!x)
  // (They keep their words while they go.)
  const said = useRef(rests)
  if (rests.length) said.current = rests
  const rest = ({ id, who, words, more }: (typeof rests)[number]) => ask({ calm: true, title: `${words}?`, yes: 'כן, לסמן', body: `${who.map((p) => p.name).join(', ')}.${more && `\n${more}`}`, run: () => void tryAct('exam.rest', { id: e.id, ids: who.map((p) => p.id), ...(id === 'sat' && { value: 'sat' }) }) })
  /** Whose name was pressed. */
  const [asked, setAsked] = useState<Id | null>(null)
  const toExcel = async () => {
    try { if (await handOver(examFile(e, v, today))) toast.success('הקובץ ירד') } catch { toast.error('הקובץ לא נוצר. נסו שוב') }
  }
  // (It stays for as long as the list is open: nothing moves under the finger with the last one.)
  const [hint] = useState(none.length > 0)
  /** Whether there is a place to write in: for whoever needs this מועד, and for whoever has something from it or from a later one. */
  const has = (id: Id, x: Sitting) => { const m = e.marks![id], at = lastOf(m); return x === 'a' || how(id) === x || (!!at && SITTINGS.indexOf(at) >= SITTINGS.indexOf(x)) }
  const thrice = people.some((p) => has(p.id, 'c')), wide = thrice ? 'w-13' : 'w-[4.25rem]'
  const chip = (what: Part, words: string) => (sums[what].length > 0 || only?.what === what) && <Chip data-row={what} on={only?.what === what} onClick={() => pick(what)}>{words} <span className="tabular-nums"><Swap>{String(sums[what].length)}</Swap></span></Chip>
  return (
    <div className="px-4 pb-2">
      <Level part={people.length ? passed.length / people.length : 0} />
      <Rows as="div" role="group" aria-label="את מי להציג" className="tidy-scroll -mx-4 flex gap-2 overflow-x-auto px-4 pt-3">
        <Chip on={!only} onClick={() => setOnly(null)}>הכול</Chip>
        {chip('sat', WAIT(e))}
        {chip('b', SITTING.b)}
        {chip('c', SITTING.c)}
        {(none.length < people.length || only?.what === 'none') && chip('none', NONE(e))}
      </Rows>
      {hint && <p className="pt-3 text-[14px] text-balance text-soft">{graded ? 'ציון לא חובה: לוחצים על השם ומסמנים עבר או לא עבר.' : `${howIs(e, 'pass')}? מסמנים בעיגול. לא עבר${e.skill ? '' : ' או רק נבחן'}? לוחצים על השם.`}</p>}
      {graded && (
        <div aria-hidden className="flex gap-2 pt-3 text-center text-[14px] text-soft">
          <span className="min-w-0 flex-1 text-start">ציון עובר: {e.pass}</span><span className={wide}>ציון</span>
          <span className={`${wide} transition-opacity duration-300 ${people.some((p) => has(p.id, 'b')) ? '' : 'opacity-0'}`}>{SITTING.b}</span>
          {thrice && <span className={`${wide} fade`}>{SITTING.c}</span>}
        </div>
      )}
      <Rows className={graded ? 'pt-1' : 'pt-3'}>
        {list.map((p) => {
          const m = e.marks![p.id], state = how(p.id)
          return (
            <li key={p.id} data-row={p.id} className="border-t border-line py-0.5">
              <div className="flex items-center gap-2">
                <Who name={p.name} words={standing(e, m)} how={state} tick={graded} open={asked === p.id} toggle={() => setAsked(asked === p.id ? null : p.id)} />
                {!graded ? <Done e={e} p={p} m={m} /> : SITTINGS.filter((x) => x !== 'c' || thrice).map((x) => (
                  <span key={x} className={`shrink-0 ${wide}`}><Rows as="span" className="block">{has(p.id, x) && <span data-row={x} className="block"><Written e={e} p={p} at={x} /></span>}</Rows></span>
                ))}
              </div>
              <Times e={e} p={p} open={asked === p.id} />
            </li>
          )
        })}
      </Rows>
      <Fold open={past && rests.length > 0 && only?.what !== 'b' && only?.what !== 'c'}>
        <Rows as="div" className="flex flex-wrap gap-2 pt-3">
          {said.current.map((x) => <button key={x.id} data-row={x.id} type="button" onClick={() => rest(x)} className="press min-h-12 flex-1 basis-36 rounded-full bg-tint px-2 text-[16px] font-semibold text-leaf"><Swap>{`${x.words} (${x.who.length})`}</Swap></button>)}
        </Rows>
      </Fold>
      <Give e={e} />
      <div className="-mx-1 flex flex-wrap gap-x-4 text-[16px] font-medium text-leaf">
        <button type="button" onClick={() => setEditing(true)} className="press min-h-12 rounded-full px-1"><Swap>{sums.c.length && !e.third ? `עריכה וקביעת ${SITTING.c}` : sums.b.length && !e.second ? `עריכה וקביעת ${SITTING.b}` : 'עריכה'}</Swap></button>
        <button type="button" onClick={() => void toExcel()} className="press flex min-h-12 items-center gap-2 rounded-full px-1"><Icon icon={GoogleSheetIcon} />ייצוא לאקסל</button>
        <button type="button" onClick={() => setSending(true)} className="press flex min-h-12 items-center gap-2 rounded-full px-1"><Icon icon={WhatsappIcon} />שליחה בווצאפ</button>
      </div>
      <ExamForm open={editing} onClose={() => setEditing(false)} exam={e} />
      <Send open={sending} onClose={() => setSending(false)} list={[e]} />
    </div>
  )
}

const Written = ({ e, p, at }: { e: SeenExam; p: { id: Id; name: string }; at: Sitting }) => { const { mark } = useMarks(e, p.id); return <Grade label={`${p.name}, ${at === 'a' ? 'ציון' : `ציון ב${SITTING[at]}`}`} sitting={at} value={e.marks![p.id]?.[at]} save={(n) => mark(at, n)} /> }

/** One grade. Enter goes on to the next person. */
function Grade({ label, sitting, value, hint, save }: { label: string; sitting: Sitting | 'any'; value: Score | undefined; hint?: string; save: (value: number | null) => Promise<boolean> }) {
  // What is typed stays on screen until the server has answered; if it refuses, the old value returns.
  const [draft, setDraft] = useState<string | null>(null)
  const shown = typeof value === 'number' ? String(value) : ''
  const commit = async () => {
    if (draft === null) return
    const text = draft.trim().replace(',', '.')
    if (text !== shown) await save(text === '' ? null : Number(text))
    setDraft(null)
  }
  return (
    <input aria-label={label} data-sitting={sitting} inputMode="decimal" placeholder={value === null || value === true ? '–' : hint} enterKeyHint="next" value={draft ?? shown}
      onChange={(e) => setDraft(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))}
      onFocus={(e) => e.target.select()} onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { setDraft(null); return }
        if (e.key !== 'Enter') return
        const all = [...e.currentTarget.closest('ul')!.querySelectorAll<HTMLInputElement>(`[data-sitting=${sitting}]`)], next = all[all.indexOf(e.currentTarget) + 1]
        if (next) next.focus(); else e.currentTarget.blur()
      }}
      className="h-11 w-full rounded-xl bg-current/5 text-center text-[16px] font-medium tabular-nums outline-none placeholder:text-soft focus:bg-panel focus:outline-2 focus:outline-solid focus:outline-green" />
  )
}

type Kind = 'grade' | 'pass' | 'skill'
/** What is a pass until it is said otherwise. */
const PASS = 80
const kindOf = (e?: SeenExam): Kind => (!e ? 'grade' : e.skill ? 'skill' : e.pass === null ? 'pass' : 'grade')
/** What an exam is, for the forms that make one. `exam`: what it was. */
export function ExamFields({ exam, children }: { exam?: SeenExam; children?: ReactNode }) {
  const { v } = useTeam()
  const [who, setWho] = useState(exam?.who ?? [])
  const off = exam && who.length ? takersOf(v, exam).filter((p) => exam.marks?.[p.id] && !who.includes(p.id)) : []
  const [kind, setKind] = useState(() => kindOf(exam)), graded = kind === 'grade', skill = kind === 'skill'
  const [pass, setPass] = useState(String(exam?.pass ?? PASS))
  // (What was written as a grade is not a yes or a no. But of what has none it can still be said what it is.)
  const marks = Object.values(exam?.marks ?? {}), begun = marks.length > 0, third = !!exam?.third || marks.some((m) => m.b !== undefined)
  const chip = (what: Kind, words: string) => (!begun || what !== 'grade') && <Chip on={kind === what} onClick={() => setKind(what)}>{words}</Chip>
  return (
    <Rows as="div" className="flex flex-col gap-4">
      <input type="hidden" name="kind" value={kind} />
      {(!begun || !graded) && (
        <div data-row="kind"><Group label="מה זה">
          <div className="flex flex-wrap gap-2">{chip('grade', 'מבחן')}{chip('pass', 'עבר או לא')}{chip('skill', 'הסמכה מעשית')}</div>
        </Group></div>
      )}
      <Input label={skill ? 'שם ההסמכה' : 'שם המבחן או המטלה'} name="title" data-same="title" defaultValue={exam?.title} required maxLength={60} placeholder={skill ? 'למשל: הסמכת קשר' : 'למשל: מבחן בטיחות'} />
      <div data-row="who">
        <input type="hidden" name="who" value={who.join()} />
        <PeoplePicker label="מי צריך לעשות" value={who} onChange={setWho} />
        <Fold open={off.length > 0}><p className="pt-2 text-[14px] text-soft">מה שכבר נרשם ל{off.length === 1 ? off[0]!.name : `־${off.length} האנשים שירדו`} לא נמחק, ויחזור אם מסמנים שוב את השם.</p></Fold>
      </div>
      <Input label="תאריך" name="date" type="date" defaultValue={exam?.date ?? ''} hint={exam ? undefined : `לא חובה. על ${skill ? 'הסמכה שעוד לפנינו' : 'מבחן שעוד לפנינו'} ${who.length ? 'רק מי שנבחר מקבל' : 'כולם מקבלים'} התראה.`} />
      {exam && <Input label="תאריך מועד ב׳" name="second" type="date" defaultValue={exam.second ?? ''} hint={third ? undefined : skill ? 'מי שצריך מועד ב׳ מקבל התראה עם התאריך.' : 'מי שקיבל ציון וצריך מועד ב׳ מקבל התראה עם התאריך.'} />}
      {exam && third && <Input label="תאריך מועד ג׳" name="third" type="date" defaultValue={exam.third ?? ''} hint="כל אחד מקבל התראה רק על המועד שהוא צריך." />}
      {(graded || children) && (
        <div data-row="more">
          <More label={graded ? (children ? 'ציון עובר ואחראי' : 'ציון עובר') : 'מי אחראי'} detail={graded ? `עוברים מ־${pass || PASS}` : undefined} start={!!exam}>
            <div className="flex flex-col gap-4 pt-1">
              {graded && <Input label="ציון עובר" name="pass" inputMode="numeric" value={pass} onChange={(e) => setPass(e.target.value)} placeholder={String(PASS)} maxLength={3} hint="מי שמתחת לציון הזה מסומן למועד ב׳." />}
              {children}
            </div>
          </More>
        </div>
      )}
    </Rows>
  )
}
export const examOf = (f: FormData) => ({ title: f.get('title'), who: String(f.get('who') ?? '').split(',').filter(Boolean), date: f.get('date') || null, second: f.get('second') || null, ...(f.has('third') && { third: f.get('third') || null }), ...(f.get('kind') === 'skill' ? { skill: true, pass: null } : { pass: f.get('kind') === 'grade' ? f.get('pass') || PASS : null }) })

export function ExamForm({ open, onClose, exam, onSaved }: { open: boolean; onClose: () => void; exam?: SeenExam; onSaved?: (id?: Id) => void }) {
  const { v, manager, act, tryAct, guest } = useTeam()
  const ask = useConfirm()
  const mine = teamTitles(v).filter((n) => runsNaat(v, v.me, n.key))
  return (
    <Sheet open={open} onClose={onClose} title={exam ? (exam.skill ? 'עריכת ההסמכה' : 'עריכת המבחן') : 'מבחן או הסמכה'} saveLabel={exam ? 'שמירה' : 'הוספה'} done={exam ? 'נשמר' : 'נוסף'} onSaved={onSaved}
      save={(f) => act(exam ? 'exam.update' : 'exam.add', { id: exam?.id, ...examOf(f), naat: manager ? f.get('naat') || null : (exam?.naat ?? mine[0]?.key) })}>
      <ExamFields exam={exam}>
        {manager && !guest && (
          <Select label="מי רושם את הציונים" name="naat" defaultValue={exam ? (exam.naat ?? '') : (mine.find((n) => v.naats[n.key] === v.me)?.key ?? '')}>
            <option value="">הממ״ש</option>
            {mine.map((n) => <option key={n.key} value={n.key}>{naatName(v, n.key)}</option>)}
          </Select>
        )}
      </ExamFields>
      {exam && !guest && <button type="button" className="press min-h-11 self-start rounded-full px-3 text-[15px] font-medium text-alarm" onClick={() => { onClose(); ask({ title: `למחוק את "${exam.title}"?`, body: exam.skill ? 'כל מה שסומן בה יימחק.' : 'כל התוצאות שלו יימחקו, גם אצל מי שכבר קיבל ציון.', yes: 'מחיקה', run: () => void tryAct('exam.delete', { id: exam.id }) }) }}>{exam.skill ? 'מחיקת ההסמכה' : 'מחיקת המבחן'}</button>}
    </Sheet>
  )
}
