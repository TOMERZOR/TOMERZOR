// Exams: who has passed, who needs מועד ב׳, and everyone's own grade. One list serves the tasks screen and a נע״ת's own
// place. Whoever runs an exam opens it to write down the results; each of the others sees only what they were told.
import { GoogleSheetIcon } from '@hugeicons/core-free-icons'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from '@/components/liquid-glass/glass-toast'
import { clock, gradeOf, isManager, naatName, outcomeOf, runsExam, runsNaat, teamTitles, untold, type Id, type NaatKey, type SeenExam, type View } from '../../shared/core.ts'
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

/** How it stands among everyone who is in the team now. */
export function examSums(v: View, e: SeenExam) {
  const people = [...v.members].sort((a, b) => a.name.localeCompare(b.name, 'he')), how = (id: Id) => outcomeOf(e, e.marks?.[id])
  return { people, how, passed: people.filter((p) => how(p.id) === 'pass'), again: people.filter((p) => how(p.id) === 'again'), none: people.filter((p) => how(p.id) === null) }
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
  const { passed, again, none, people } = examSums(v, e)
  const inside = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-snug font-semibold break-words"><span data-same="title">{e.title}</span></span>
        <span className="mt-0.5 flex flex-wrap gap-x-2 text-[14px] text-soft">
          {isNew && <span className="font-semibold text-news">חדש</span>}
          {about && <span>{about}</span>}
          {e.second && (runs || mine !== 'pass') && <span className="font-semibold text-ink">מועד ב׳ {dayName(e.second, today)}</span>}
        </span>
        {runs && <span className="mt-1 block text-[14px] font-medium text-leaf tabular-nums"><Swap>{none.length === people.length ? (e.pass === null ? 'רישום תוצאות' : 'רישום ציונים') : `עברו ${passed.length} מתוך ${people.length}${again.length ? ` · מועד ב׳: ${again.length}` : ''}`}</Swap></span>}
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
  const how = outcomeOf(e, e.mine), grade = gradeOf(e.mine)
  // (Whoever runs it sees by the list that there is nothing yet, and an exam still ahead says its day.)
  if (!how) return runs || (e.date && e.date > today) ? null : <span className="shrink-0 text-[14px] text-soft">{e.pass === null ? 'עוד אין תוצאה' : 'עוד אין ציון'}</span>
  return (
    <span className="flex shrink-0 flex-col items-center text-center">
      <span className="sr-only">{e.pass === null ? 'התוצאה שלך: ' : 'הציון שלך: '}</span>
      {e.pass !== null && <span className="text-[24px] leading-none font-bold tabular-nums"><Swap>{String(grade)}</Swap></span>}
      <span className={`mt-1 flex items-center gap-1 text-[14px] font-semibold ${how === 'pass' ? 'text-leaf' : 'text-alarm'}`}>{how === 'pass' ? <><Tick size={16} />{e.mine?.b === undefined ? 'עברת' : 'עברת במועד ב׳'}</> : 'מועד ב׳'}</span>
    </span>
  )
}

/** Everyone's results, to be written one after the other. The place for מועד ב׳ is there only for whoever needs it. */
function Marks({ e }: { e: SeenExam }) {
  const { v, act, tryAct } = useTeam()
  const { date: today } = useClock()
  const [editing, setEditing] = useState(false)
  // Whoever was in a chosen part stays in it while their grade is being written, although they may no longer belong there.
  const [only, setOnly] = useState<{ what: 'again' | 'none'; ids: Id[] } | null>(null)
  const { people, how, again, none } = examSums(v, e)
  const part = { again, none }, ready = untold(e).filter((id) => v.members.some((m) => m.id === id))
  const list = only ? people.filter((p) => only.ids.includes(p.id) || part[only.what].includes(p)) : people
  const pick = (what: 'again' | 'none') => setOnly(only?.what === what ? null : { what, ids: part[what].map((p) => p.id) })
  const mark = (member: Id, sitting: 'a' | 'b', value: number | null) => tryAct('exam.mark', { id: e.id, member, sitting, value })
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
  return (
    <div className="px-4 pb-2">
      <Level part={people.length ? (people.length - none.length - again.length) / people.length : 0} />
      <Rows as="div" role="group" aria-label="את מי להציג" className="flex flex-wrap gap-2 pt-3">
        <Chip on={!only} onClick={() => setOnly(null)}>הכול</Chip>
        {(again.length > 0 || only?.what === 'again') && <Chip data-row="again" on={only?.what === 'again'} onClick={() => pick('again')}>מועד ב׳ <span className="tabular-nums"><Swap>{String(again.length)}</Swap></span></Chip>}
        {((none.length > 0 && none.length < people.length) || only?.what === 'none') && <Chip data-row="none" on={only?.what === 'none'} onClick={() => pick('none')}>{graded ? 'בלי ציון' : 'בלי תוצאה'} <span className="tabular-nums"><Swap>{String(none.length)}</Swap></span></Chip>}
      </Rows>
      {graded && <div aria-hidden className="flex gap-2 pt-3 text-center text-[14px] text-soft"><span className="flex-1 text-start">ציון עובר: {e.pass}</span><span className="w-[4.25rem]">ציון</span><span className={`w-[4.25rem] transition-opacity duration-300 ${people.some((p) => again.includes(p) || e.marks![p.id]?.b !== undefined) ? '' : 'opacity-0'}`}>מועד ב׳</span></div>}
      <Rows className={graded ? 'pt-1' : 'pt-3'}>
        {list.map((p) => {
          const m = e.marks![p.id], state = how(p.id)
          return (
            <li key={p.id} data-row={p.id} className="flex min-h-13 items-center gap-2 border-t border-line py-1">
              <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[16px] font-medium"><span className="min-w-0 break-words">{p.name}</span>{graded && <Swap id={String(state)}>{state === 'pass' && <span className="text-leaf"><Tick /><span className="sr-only">עבר</span></span>}</Swap>}</span>
              {graded ? (
                <>
                  <Grade label={`${p.name}, ציון`} sitting="a" value={m?.a} save={(x) => mark(p.id, 'a', x)} />
                  <span className="w-[4.25rem]"><Rows as="span" className="block">{(state === 'again' || m?.b !== undefined) && <span data-row="b" className="block"><Grade label={`${p.name}, ציון במועד ב׳`} sitting="b" value={m?.b} save={(x) => mark(p.id, 'b', x)} /></span>}</Rows></span>
                </>
              ) : (
                <span role="group" aria-label={p.name} className="flex gap-1.5">
                  <Chip on={state === 'pass'} className="px-3.5" onClick={() => void mark(p.id, 'a', state === 'pass' ? null : 1)}>עבר</Chip>
                  <Chip on={state === 'again'} className="px-3.5" onClick={() => void mark(p.id, 'a', state === 'again' ? null : 0)}>מועד ב׳</Chip>
                </span>
              )}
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
        <button type="button" onClick={() => setEditing(true)} className="press min-h-12 rounded-full px-1"><Swap>{again.length && !e.second ? 'עריכה וקביעת מועד ב׳' : 'עריכה'}</Swap></button>
        <button type="button" onClick={() => void toExcel()} className="press flex min-h-12 items-center gap-2 rounded-full px-1"><Icon icon={GoogleSheetIcon} />ייצוא לאקסל</button>
      </div>
      <ExamForm open={editing} onClose={() => setEditing(false)} exam={e} />
    </div>
  )
}

/** One grade. Enter goes on to the next person. */
function Grade({ label, sitting, value, save }: { label: string; sitting: 'a' | 'b'; value: number | undefined; save: (value: number | null) => Promise<boolean> }) {
  // What is typed stays on screen until the server has answered; if it refuses, the old value returns.
  const [draft, setDraft] = useState<string | null>(null)
  const shown = value === undefined ? '' : String(value)
  const commit = async () => {
    if (draft === null) return
    const text = draft.trim().replace(',', '.')
    if (text !== shown) await save(text === '' ? null : Number(text))
    setDraft(null)
  }
  return (
    <input aria-label={label} data-sitting={sitting} inputMode="decimal" enterKeyHint="next" value={draft ?? shown}
      onChange={(e) => setDraft(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))}
      onFocus={(e) => e.target.select()} onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { setDraft(null); return }
        if (e.key !== 'Enter') return
        const all = [...e.currentTarget.closest('ul')!.querySelectorAll<HTMLInputElement>(`[data-sitting=${sitting}]`)], next = all[all.indexOf(e.currentTarget) + 1]
        if (next) next.focus(); else e.currentTarget.blur()
      }}
      className="h-11 w-[4.25rem] rounded-xl bg-current/5 text-center text-[16px] font-medium tabular-nums outline-none focus:bg-panel focus:outline-2 focus:outline-green" />
  )
}

/** What an exam is, for the forms that make one. `exam`: what it was. */
export function ExamFields({ exam }: { exam?: SeenExam }) {
  const [graded, setGraded] = useState(exam ? exam.pass !== null : true)
  // (What was written as a grade is not a yes or a no.)
  const begun = Object.keys(exam?.marks ?? {}).length > 0
  return (
    <Rows as="div" className="flex flex-col gap-4">
      <Input label="שם המבחן או המטלה" name="title" data-same="title" defaultValue={exam?.title} required maxLength={60} placeholder="למשל: מבחן בטיחות" />
      {!begun && (
        <Group label="מה רושמים לכל אחד">
          <div className="flex flex-wrap gap-2"><Chip on={graded} onClick={() => setGraded(true)}>ציון</Chip><Chip on={!graded} onClick={() => setGraded(false)}>עבר או מועד ב׳</Chip></div>
        </Group>
      )}
      {graded && <div data-row="pass"><Input label="ציון עובר" name="pass" inputMode="numeric" required defaultValue={exam?.pass ?? 70} maxLength={3} hint="מי שמתחת לציון הזה מסומן למועד ב׳." /></div>}
      <Input label="תאריך" name="date" type="date" defaultValue={exam?.date ?? ''} hint={exam ? undefined : 'לא חובה. על מבחן שעוד לפנינו כולם מקבלים התראה.'} />
      {exam && <Input label="תאריך מועד ב׳" name="second" type="date" defaultValue={exam.second ?? ''} hint="מי שקיבל ציון וצריך מועד ב׳ מקבל התראה עם התאריך." />}
    </Rows>
  )
}
export const examOf = (f: FormData) => ({ title: f.get('title'), date: f.get('date') || null, second: f.get('second') || null, pass: f.get('pass') || null })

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
