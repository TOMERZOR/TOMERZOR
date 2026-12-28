// Exams: who has passed, who needs מועד ב׳ or מועד ג׳, and everyone's own grade. One list serves the tasks screen and a נע״ת's own
// place. Whoever runs an exam opens it to write down the results; each of the others sees only what they were told.
import { GoogleSheetIcon } from '@hugeicons/core-free-icons'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from '@/components/liquid-glass/glass-toast'
import { clock, gradeOf, isManager, lastOf, naatName, needing, outcomeOf, runsExam, runsNaat, SITTING, SITTINGS, teamTitles, untold, type Id, type Mark, type NaatKey, type Outcome, type SeenExam, type Sitting, type View } from '../../shared/core.ts'
import { examFile, handOver } from './excel'
import { Swap, Tick } from './motion'
import { toldKey, useNews } from './news'
import { Fold, Rows } from './settle'
import { useClock, useTeam } from './team'
import { Arrow, Chip, dayName, Do, Group, Icon, Input, Level, Select, Sheet, useConfirm, useFound } from './ui'

/** The newest first. One without a day stands by the day it was written. */
const dayOf = (e: SeenExam) => e.date ?? clock(e.at).date
const inOrder = (a: SeenExam, b: SeenExam) => dayOf(b).localeCompare(dayOf(a)) || b.at - a.at
export const examsOf = (v: View, naat?: NaatKey) => (v.exams ?? []).filter((e) => naat === undefined || e.naat === naat).sort(inOrder)
/** Whether this person may add an exam at all: the ממ״ש, or whoever has one of the team's titles. */
export const mayExam = (v: View) => isManager(v, v.me) || teamTitles(v).some((n) => v.naats[n.key] === v.me)
export const examWords = (n: number) => (n === 1 ? 'מבחן אחד' : `${n} מבחנים`)

/** How it stands among everyone who is in the team now. `sums`: in words, without names. */
export function examSums(v: View, e: SeenExam) {
  const people = [...v.members].sort((a, b) => a.name.localeCompare(b.name, 'he')), how = (id: Id) => outcomeOf(e, e.marks?.[id])
  const of = (what: Outcome | null) => people.filter((p) => how(p.id) === what), passed = of('pass'), b = of('b'), c = of('c'), fail = of('fail'), none = of(null)
  return { people, how, passed, b, c, fail, none, sums: [`עברו ${passed.length} מתוך ${people.length}`, b.length && `${SITTING.b}: ${b.length}`, c.length && `${SITTING.c}: ${c.length}`, fail.length && `לא עברו: ${fail.length}`].filter(Boolean) }
}

/** `naat`: only of this one. */
export function Exams({ naat, focus = null, empty }: { naat?: NaatKey; focus?: string | null; empty?: ReactNode }) {
  const { v } = useTeam()
  const list = examsOf(v, naat)
  useFound(focus)
  // As with a new task: showing it is seeing it, and it stays marked for as long as this list is open.
  const { grades, see } = useNews()
  const news = grades.filter((e) => list.some((x) => x.id === e.id)).map(toldKey), key = news.join()
  const [kept, setKept] = useState<string[]>([])
  useEffect(() => { if (!key) return; const ids = key.split(','); setKept((old) => [...old, ...ids]); see(ids) }, [key, see])
  return (
    <Rows className="panel overflow-hidden">
      {list.map((e) => <Row key={e.id} e={e} inNaat={naat !== undefined} isNew={!!e.mine && [...news, ...kept].includes(toldKey(e))} />)}
      {!list.length && <li data-row="empty">{empty}</li>}
    </Rows>
  )
}

function Row({ e, inNaat, isNew }: { e: SeenExam; inNaat: boolean; isNew: boolean }) {
  const { v } = useTeam()
  const { date: today } = useClock()
  // (Everyone's places to write in are made only once they are asked for.)
  const [open, setOpen] = useState<boolean | null>(null)
  const runs = runsExam(v, v.me, e) && !!e.marks, mine = outcomeOf(e, e.mine)
  const about = [!inNaat && e.naat && naatName(v, e.naat), e.date && dayName(e.date, today)].filter(Boolean).join(' · ')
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
        {runs && <span className="mt-1 block text-[14px] font-medium text-leaf tabular-nums"><Swap>{none.length === people.length ? (e.pass === null ? 'רישום תוצאות' : 'רישום ציונים') : sums.join('\u00a0· ')}</Swap></span>}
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
  if (!how) return runs || (e.date && e.date > today) ? null : <span className="shrink-0 text-[14px] text-soft">{e.pass === null ? 'עוד אין תוצאה' : 'עוד אין ציון'}</span>
  return (
    <span className="flex shrink-0 flex-col items-center text-center">
      <span className="sr-only">{e.pass === null ? 'התוצאה שלך: ' : 'הציון שלך: '}</span>
      {e.pass !== null && grade !== null && <span className="text-[24px] leading-none font-bold tabular-nums"><Swap>{String(grade)}</Swap></span>}
      <span className={`mt-1 flex items-center gap-1 text-[14px] font-semibold ${how === 'pass' ? 'text-leaf' : 'text-alarm'}`}>{how === 'pass' ? <><Tick size={16} />{at === 'a' ? 'עברת' : `עברת ב${SITTING[at!]}`}</> : how === 'fail' ? 'לא עברת' : SITTING[how]}</span>
    </span>
  )
}

type Part = 'b' | 'c' | 'none'
/** Everyone's results, to be written one after the other. The places for מועד ב׳ and ג׳ are there only for whoever needs them. */
function Marks({ e }: { e: SeenExam }) {
  const { v, act, tryAct } = useTeam()
  const { date: today } = useClock()
  const [editing, setEditing] = useState(false)
  // Whoever was in a chosen part stays in it while their grade is being written, although they may no longer belong there.
  const [only, setOnly] = useState<{ what: Part; ids: Id[] } | null>(null)
  const sums = examSums(v, e), { people, how, passed, none } = sums, ready = untold(e).filter((id) => v.members.some((m) => m.id === id))
  const list = only ? people.filter((p) => only.ids.includes(p.id) || sums[only.what].includes(p)) : people
  const pick = (what: Part) => setOnly(only?.what === what ? null : { what, ids: sums[what].map((p) => p.id) })
  const mark = (member: Id, sitting: Sitting, value: number | null) => tryAct('exam.mark', { id: e.id, member, sitting, value })
  const need = (member: Id, need: 'b' | 'c' | null) => tryAct('exam.need', { id: e.id, member, need })
  /** Whose grade is not known: the one whose name was pressed. */
  const [asked, setAsked] = useState<Id | null>(null)
  // The button says that it worked before it goes.
  const [held, setHeld] = useState(0)
  const [times, setTimes] = useState(0)
  const give = async () => {
    // A grade that is still being written goes along: on an iPhone a press on a button does not leave the field.
    ;(document.activeElement as HTMLElement | null)?.blur()
    setHeld(ready.length)
    try { await act('exam.give', { id: e.id }) } catch (err) { setHeld(0); throw err }
  }
  const toExcel = async () => {
    try { if (await handOver(examFile(e, v, today))) toast.success('הקובץ ירד') } catch { toast.error('הקובץ לא נוצר. נסו שוב') }
  }
  const n = held || ready.length, graded = e.pass !== null
  // (It stays for as long as the list is open: nothing moves under the finger with the last one.)
  const [hint] = useState(graded && none.length > 0)
  /** Whether there is a place to write in: for whoever needs this מועד, and for whoever has something from it or from a later one. */
  const has = (id: Id, x: Sitting) => { const m = e.marks![id], at = lastOf(m); return x === 'a' || how(id) === x || (!!at && SITTINGS.indexOf(at) >= SITTINGS.indexOf(x)) }
  const thrice = people.some((p) => has(p.id, 'c')), wide = thrice ? 'w-13' : 'w-[4.25rem]'
  const chip = (what: Part, words: string) => (sums[what].length > 0 || only?.what === what) && <Chip data-row={what} on={only?.what === what} onClick={() => pick(what)}>{words} <span className="tabular-nums"><Swap>{String(sums[what].length)}</Swap></span></Chip>
  return (
    <div className="px-4 pb-2">
      <Level part={people.length ? passed.length / people.length : 0} />
      <Rows as="div" role="group" aria-label="את מי להציג" className="tidy-scroll -mx-4 flex gap-2 overflow-x-auto px-4 pt-3">
        <Chip on={!only} onClick={() => setOnly(null)}>הכול</Chip>
        {chip('b', SITTING.b)}
        {chip('c', SITTING.c)}
        {(none.length < people.length || only?.what === 'none') && chip('none', graded ? 'בלי ציון' : 'בלי תוצאה')}
      </Rows>
      {hint && <p className="pt-3 text-[14px] text-soft">אין ציון ידוע? לוחצים על השם ובוחרים מועד.</p>}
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
          // (Only where saying it changes something: not for whoever passed, or was examined in מועד ב׳ and has a grade.)
          const open = state !== 'pass' && outcomeOf(e, needing(e, m, 'c')) === 'c' && typeof m?.b !== 'number'
          const name = <span className="min-w-0 break-words">{p.name}</span>, look = 'flex min-w-0 flex-1 items-center gap-1.5 text-start text-[16px] leading-snug font-medium'
          return (
            <li key={p.id} data-row={p.id} className="border-t border-line py-1">
              {graded ? (
                <>
                  <div className="flex min-h-11 items-center gap-2">
                    {open ? <button type="button" aria-expanded={asked === p.id} onClick={() => setAsked(asked === p.id ? null : p.id)} className={`press min-h-11 rounded-xl ${look}`}>{name}</button>
                      : <span className={look}>{name}<Swap id={String(state)}>{state === 'pass' ? <span className="text-leaf"><Tick /><span className="sr-only">עבר</span></span> : state === 'fail' && <span className="text-[14px] font-semibold text-alarm">לא עבר</span>}</Swap></span>}
                    {SITTINGS.filter((x) => x !== 'c' || thrice).map((x) => (
                      <span key={x} className={wide}><Rows as="span" className="block">{has(p.id, x) && <span data-row={x} className="block"><Grade label={`${p.name}, ${x === 'a' ? 'ציון' : `ציון ב${SITTING[x]}`}`} sitting={x} value={m?.[x]} save={(n) => mark(p.id, x, n)} /></span>}</Rows></span>
                    ))}
                  </div>
                  <Fold open={open && asked === p.id}>
                    <div role="group" aria-label={`${p.name}: בלי ציון`} className="flex flex-wrap items-center gap-2 pt-1 pb-2">
                      <span className="text-[14px] text-soft">צריך:</span>
                      {(['b', 'c'] as const).map((x) => <Chip key={x} on={state === x} disabled={x === 'b' && state === 'b' && typeof m?.a === 'number'} onClick={() => void need(p.id, state === x ? null : x)}>{SITTING[x]}</Chip>)}
                    </div>
                  </Fold>
                </>
              ) : <Passed name={p.name} m={m} state={state} mark={(x, value) => void mark(p.id, x, value)} need={(x) => void need(p.id, x)} />}
            </li>
          )
        })}
      </Rows>
      <Fold open={n > 0}>
        <div className="pt-3 pb-1">
          <Do key={times} run={give} onDone={() => { setHeld(0); setTimes(times + 1) }} label={graded ? (n === 1 ? 'חלוקת ציון אחד' : `חלוקת ${n} ציונים`) : n === 1 ? 'שליחת תוצאה אחת' : `שליחת ${n} תוצאות`} done={graded ? 'הציונים חולקו' : 'התוצאות נשלחו'} className="w-full bg-green text-on" />
          <p className="mt-1.5 text-center text-[14px] text-soft">כל אחד מקבל התראה ורואה רק את {graded ? 'הציון' : 'התוצאה'} שלו.</p>
        </div>
      </Fold>
      <div className="-mx-1 flex flex-wrap gap-x-4 text-[16px] font-medium text-leaf">
        <button type="button" onClick={() => setEditing(true)} className="press min-h-12 rounded-full px-1"><Swap>{sums.c.length && !e.third ? `עריכה וקביעת ${SITTING.c}` : sums.b.length && !e.second ? `עריכה וקביעת ${SITTING.b}` : 'עריכה'}</Swap></button>
        <button type="button" onClick={() => void toExcel()} className="press flex min-h-12 items-center gap-2 rounded-full px-1"><Icon icon={GoogleSheetIcon} />ייצוא לאקסל</button>
      </div>
      <ExamForm open={editing} onClose={() => setEditing(false)} exam={e} />
    </div>
  )
}

/** Where there are no grades: whoever passed after מועד ב׳ or ג׳ passed in it. */
function Passed({ name, m, state, mark, need }: { name: string; m: Mark | undefined; state: Outcome | null; mark: (at: Sitting, value: 1 | null) => void; need: (next: 'b' | 'c' | null) => void }) {
  const last = lastOf(m), chip = 'px-3'
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
      <span className="flex min-h-11 min-w-24 flex-1 flex-col justify-center text-[16px] leading-snug font-medium break-words">{name}<Swap id={String(state === 'pass' && last)}>{state === 'pass' && last !== 'a' && <span className="text-[14px] font-normal text-soft">ב{SITTING[last!]}</span>}</Swap></span>
      <span role="group" aria-label={name} className="flex gap-1.5">
        <Chip on={state === 'pass'} className={chip} onClick={() => (state === 'pass' ? mark(last!, null) : mark(state === 'b' || state === 'c' ? state : 'a', 1))}>עבר</Chip>
        {(['b', 'c'] as const).map((x) => <Chip key={x} on={state === x} className={chip} onClick={() => need(state === x ? null : x)}>{SITTING[x]}</Chip>)}
      </span>
    </div>
  )
}

/** One grade. Enter goes on to the next person. */
function Grade({ label, sitting, value, save }: { label: string; sitting: Sitting; value: number | null | undefined; save: (value: number | null) => Promise<boolean> }) {
  // What is typed stays on screen until the server has answered; if it refuses, the old value returns.
  const [draft, setDraft] = useState<string | null>(null)
  const shown = value === undefined || value === null ? '' : String(value)
  const commit = async () => {
    if (draft === null) return
    const text = draft.trim().replace(',', '.')
    if (text !== shown) await save(text === '' ? null : Number(text))
    setDraft(null)
  }
  return (
    <input aria-label={label} data-sitting={sitting} inputMode="decimal" placeholder={value === null ? '?' : undefined} enterKeyHint="next" value={draft ?? shown}
      onChange={(e) => setDraft(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))}
      onFocus={(e) => e.target.select()} onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { setDraft(null); return }
        if (e.key !== 'Enter') return
        const all = [...e.currentTarget.closest('ul')!.querySelectorAll<HTMLInputElement>(`[data-sitting=${sitting}]`)], next = all[all.indexOf(e.currentTarget) + 1]
        if (next) next.focus(); else e.currentTarget.blur()
      }}
      className="h-11 w-full rounded-xl bg-current/5 text-center text-[16px] font-medium tabular-nums outline-none placeholder:text-soft focus:bg-panel focus:outline-2 focus:outline-green" />
  )
}

/** What an exam is, for the forms that make one. `exam`: what it was. */
export function ExamFields({ exam }: { exam?: SeenExam }) {
  const [graded, setGraded] = useState(exam ? exam.pass !== null : true)
  // (What was written as a grade is not a yes or a no.)
  const marks = Object.values(exam?.marks ?? {}), begun = marks.length > 0, third = !!exam?.third || marks.some((m) => m.b !== undefined)
  return (
    <Rows as="div" className="flex flex-col gap-4">
      <Input label="שם המבחן או המטלה" name="title" data-same="title" defaultValue={exam?.title} required maxLength={60} placeholder="למשל: מבחן בטיחות" />
      {!begun && (
        <Group label="מה רושמים לכל אחד">
          <div className="flex flex-wrap gap-2"><Chip on={graded} onClick={() => setGraded(true)}>ציון</Chip><Chip on={!graded} onClick={() => setGraded(false)}>עבר או לא</Chip></div>
        </Group>
      )}
      {graded && <div data-row="pass"><Input label="ציון עובר" name="pass" inputMode="numeric" required defaultValue={exam?.pass ?? 70} maxLength={3} hint="מי שמתחת לציון הזה מסומן למועד ב׳." /></div>}
      <Input label="תאריך" name="date" type="date" defaultValue={exam?.date ?? ''} hint={exam ? undefined : 'לא חובה. על מבחן שעוד לפנינו כולם מקבלים התראה.'} />
      {exam && <Input label="תאריך מועד ב׳" name="second" type="date" defaultValue={exam.second ?? ''} hint={third ? undefined : 'מי שקיבל ציון וצריך מועד ב׳ מקבל התראה עם התאריך.'} />}
      {exam && third && <Input label="תאריך מועד ג׳" name="third" type="date" defaultValue={exam.third ?? ''} hint="כל אחד מקבל התראה רק על המועד שהוא צריך." />}
    </Rows>
  )
}
export const examOf = (f: FormData) => ({ title: f.get('title'), date: f.get('date') || null, second: f.get('second') || null, ...(f.has('third') && { third: f.get('third') || null }), pass: f.get('pass') || null })

export function ExamForm({ open, onClose, exam, onSaved }: { open: boolean; onClose: () => void; exam?: SeenExam; onSaved?: (id?: Id) => void }) {
  const { v, manager, act, tryAct } = useTeam()
  const ask = useConfirm()
  const mine = teamTitles(v).filter((n) => runsNaat(v, v.me, n.key))
  return (
    <Sheet open={open} onClose={onClose} title={exam ? 'עריכת המבחן' : 'מבחן חדש'} saveLabel={exam ? 'שמירה' : 'הוספה'} done={exam ? 'נשמר' : 'נוסף'} onSaved={onSaved}
      save={(f) => act(exam ? 'exam.update' : 'exam.add', { id: exam?.id, ...examOf(f), naat: manager ? f.get('naat') || null : (exam?.naat ?? mine[0]?.key) })}>
      <ExamFields exam={exam} />
      {manager && (
        <Select label="באחריות" name="naat" defaultValue={exam ? (exam.naat ?? '') : (mine.find((n) => v.naats[n.key] === v.me)?.key ?? '')}>
          <option value="">הממ״ש</option>
          {mine.map((n) => <option key={n.key} value={n.key}>{naatName(v, n.key)}</option>)}
        </Select>
      )}
      {exam && <button type="button" className="press min-h-11 self-start rounded-full px-3 text-[15px] font-medium text-alarm" onClick={() => { onClose(); ask({ title: `למחוק את "${exam.title}"?`, body: 'כל התוצאות שלו יימחקו, גם אצל מי שכבר קיבל ציון.', yes: 'מחיקה', run: () => void tryAct('exam.delete', { id: exam.id }) }) }}>מחיקת המבחן</button>}
    </Sheet>
  )
}
