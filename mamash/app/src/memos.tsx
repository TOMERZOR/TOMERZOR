// What the ממ״ש keeps in mind for themselves: whom to tell what, and what to check. Nobody else sees it. It is written in
// one line and ticked with one press, and whatever has an hour comes back by itself, as a notification.
import { AlarmClockIcon, ArrowLeft01Icon, ArrowUp02Icon, Notification01Icon } from '@hugeicons/core-free-icons'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { addDays, clock, isManager, timeOf, type Id, type View } from '../../shared/core.ts'
import { unsaved } from './fresh'
import { ring, Swap } from './motion'
import { Fold, Rows } from './settle'
import { useClock, useTeam } from './team'
import { Chip, dayName, DoneFold, Empty, Group, Icon, Input, Sheet, TextArea, useColour, useConfirm, useFound, useHeld } from './ui'

/** The filter that shows them, beside those of the areas. */
export const MEMOS = 'memos'
type Memo = NonNullable<View['memos']>[number]
/** Whether its hour has come, and it still waits. */
const isDue = (m: Memo) => !m.done && !!m.remind && m.remind <= Date.now()
export const dueMemos = (v: View) => (v.memos ?? []).filter(isDue)
/** What is still open: first what its hour has come, then the newest. */
export const openMemos = (v: View, over = (m: Memo) => !!m.done) => (v.memos ?? []).filter((m) => !over(m)).sort((a, b) => Number(isDue(b)) - Number(isDue(a)) || b.at - a.at)
/** For the ממ״ש. Whoever was, and has something open, still sees it. */
export const mayMemo = (v: View) => isManager(v, v.me) || openMemos(v).length > 0
export const memoWords = (n: number) => (n === 0 ? 'הכול סומן' : n === 1 ? 'דבר אחד פתוח' : `${n} דברים פתוחים`)

const whenOf = (ms: number, today: string) => { const { date, minutes } = clock(ms); return `${dayName(date, today)} ב־${timeOf(minutes)}` }

/** A tick in its circle, and a ring that says it went well. */
function Tickable({ m, onTick }: { m: Memo; onTick: (m: Memo, done: boolean) => void }) {
  const on = useColour('switch')
  const box = useRef<HTMLSpanElement>(null)
  return (
    <span ref={box} className="whole-label relative flex w-14 shrink-0 items-start justify-center pt-4">
      <Checkbox label={`${m.text}: בוצע`} checked={!!m.done} onChange={(done) => { if (done) ring(box.current!.querySelector('[role=checkbox]')); onTick(m, done) }} color={on} shape="circle" size="md" />
    </span>
  )
}
/** What has just been ticked stays a moment where it is, to see the tick. */
function useMemos() {
  const { v, tryAct } = useTeam()
  useClock() // (the hour of one of them may have come)
  const { held, hold } = useHeld()
  const over = (m: Memo) => held[m.id] ?? !!m.done
  const tick = (m: Memo, done: boolean) => { hold(m.id, !!m.done); void tryAct('memo.tick', { id: m.id, done }) }
  return { open: openMemos(v, over), done: (v.memos ?? []).filter(over).sort((a, b) => (b.done ?? 0) - (a.done ?? 0)), tick }
}

const newId = () => crypto.randomUUID?.() ?? `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
/** What was begun is there when they come back. */
let begun = ''

export function Memos({ focus }: { focus: string | null }) {
  const { manager, tryAct } = useTeam()
  const { open, done, tick } = useMemos()
  const [pane, setPane] = useState<{ memo: Memo; key: number } | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(begun)
  const [showDone, setShowDone] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  useFound(focus)
  useEffect(() => { begun = draft; if (draft.trim()) unsaved.add(MEMOS); else unsaved.delete(MEMOS); return () => { unsaved.delete(MEMOS) } }, [draft])
  const edit = (memo: Memo) => { setPane({ memo, key: Date.now() }); setEditing(true) }
  // The line is free for the next one at once, and the keyboard stays.
  const add = async (e: FormEvent) => {
    e.preventDefault()
    const text = draft.trim()
    field.current?.focus()
    if (!text) return
    setDraft('')
    if (!(await tryAct('memo.add', { id: newId(), text }))) setDraft((now) => now || text)
  }
  return (
    <>
      <div>
        <div className="panel overflow-hidden">
          {manager && (
            <form onSubmit={(e) => void add(e)} className="flex min-h-16 items-center gap-2 ps-5 pe-3">
              <input ref={field} aria-label="מה לא לשכוח" placeholder="מה לא לשכוח?" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} autoComplete="off" enterKeyHint="enter" className="h-14 min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-soft" />
              <button type="submit" aria-label="הוספה" disabled={!draft.trim()} onPointerDown={(e) => e.preventDefault()} className={`press grid size-11 shrink-0 place-items-center rounded-full transition-[background-color,color] duration-200 ${draft.trim() ? 'bg-green text-on' : 'bg-current/8 text-soft'}`}><Icon icon={ArrowUp02Icon} /></button>
            </form>
          )}
          <Rows className={manager ? 'border-t border-line py-1' : 'py-1'}>
            {open.map((m) => <Row key={m.id} m={m} onOpen={edit} onTick={tick} />)}
            {!open.length && <li data-row="empty"><Empty bare title={done.length ? 'הכול סומן' : 'עוד אין כאן כלום'} body="כותבים דברים שצריך להגיד לצוות או לזכור לבד, ומסמנים וי כשסיימתם. לחיצה על שורה מוסיפה תזכורת בשעה." /></li>}
          </Rows>
        </div>
        <p className="px-4 pt-2 text-[14px] text-soft">רק אתם רואים את הרשימה הזאת.</p>
      </div>
      <DoneFold label={`סומנו (${done.length})`} any={done.length > 0} open={showDone || done.some((m) => m.id === focus)} toggle={setShowDone} foot="מה שסומן נמחק לבד אחרי שבועיים.">
        {done.map((m) => <Row key={m.id} m={m} onOpen={edit} onTick={tick} />)}
      </DoneFold>
      {pane && <MemoPane key={pane.key} open={editing} onClose={() => setEditing(false)} memo={pane.memo} />}
    </>
  )
}

function Row({ m, onOpen, onTick }: { m: Memo; onOpen: (m: Memo) => void; onTick: (m: Memo, done: boolean) => void }) {
  const { date: today } = useClock()
  const over = !!m.done, due = isDue(m)
  return (
    <li data-row={m.id} className="flex items-stretch rounded-2xl">
      <Tickable m={m} onTick={onTick} />
      <button type="button" onClick={() => onOpen(m)} className="press flex min-w-0 flex-1 items-center gap-3 py-3 pe-4 text-start">
        <span className="min-w-0 flex-1">
          <span className={`block text-[17px] leading-snug font-semibold break-words transition-colors duration-300 ${over ? 'text-soft' : ''}`}><span data-same="title" className="strike" data-on={over}>{m.text}</span></span>
          {m.remind && !over && <span className={`mt-0.5 flex items-center gap-1 text-[14px] ${due ? 'font-semibold text-alarm' : 'text-soft'}`}><Icon icon={Notification01Icon} size={14} /><Swap>{whenOf(m.remind, today)}</Swap></span>}
        </span>
        {!m.remind && !over && <Icon icon={AlarmClockIcon} size={18} className="text-soft opacity-70" />}
      </button>
    </li>
  )
}

type When = { day: string; time: string }
const sameWhen = (a: When | null, b: When | null) => a?.day === b?.day && a?.time === b?.time
const partsOf = (ms: number): When => { const { date, minutes } = clock(ms); return { day: date, time: timeOf(minutes) } }

function MemoPane({ open, onClose, memo: m }: { open: boolean; onClose: () => void; memo: Memo }) {
  const { v, act, tryAct } = useTeam()
  const ask = useConfirm()
  const { date: today, minutes } = useClock()
  const [when, setWhen] = useState<When | null>(m.remind ? partsOf(m.remind) : null)
  // (On a round five minutes, and it stays the same for as long as the pane is open.)
  const [soon] = useState(() => partsOf(Math.ceil((Date.now() + 3_600_000) / 300_000) * 300_000))
  const evening = { day: today, time: '20:00' }, morning = { day: addDays(today, 1), time: '07:00' }
  const choice = (label: string, at: When | null) => <Chip key={label} data-row={label} on={sameWhen(when, at)} onClick={() => setWhen(at)}>{label}</Chip>
  return (
    <Sheet open={open} onClose={onClose} title="לא לשכוח" save={(f) => act('memo.edit', { id: m.id, text: f.get('text'), ...when })}>
      <TextArea label="מה לזכור" name="text" data-same="title" defaultValue={m.text} required maxLength={300} />
      <Group label="תזכורת">
        <Rows as="div" className="flex flex-wrap gap-2">
          {choice('בלי', null)}
          {choice('בעוד שעה', soon)}
          {minutes < 1170 && choice('היום ב־20:00', evening)}
          {choice('מחר ב־07:00', morning)}
        </Rows>
        <Fold open={!!when}>
          <div className="flex gap-3 pt-4">
            {/* (Once it is closed, what was chosen last stays in it until it is gone.) */}
            <Input label="באיזה יום" type="date" required={!!when} disabled={!when} value={when?.day ?? today} onChange={(e) => setWhen((old) => old && { ...old, day: e.target.value || old.day })} />
            <Input label="באיזו שעה" type="time" required={!!when} disabled={!when} value={when?.time ?? ''} onChange={(e) => setWhen((old) => old && { ...old, time: e.target.value || old.time })} />
          </div>
          <p className="px-1 pt-2 text-[14px] opacity-70">{v.quiet?.includes(v.me) ? 'ההתראות שלך כבויות. מפעילים אותן בהגדרות, ואז התזכורת תקפוץ בטלפון.' : 'התזכורת תגיע רק אליך.'}</p>
        </Fold>
      </Group>
      <button type="button" className="press min-h-11 self-start rounded-full px-3 text-[15px] font-medium text-alarm" onClick={() => { onClose(); ask({ title: 'למחוק מהרשימה?', body: m.text, yes: 'מחיקה', run: () => void tryAct('memo.delete', { id: m.id }) }) }}>מחיקה</button>
    </Sheet>
  )
}

/** On the first screen: the one that comes first, to be ticked there and then. `onOpen`: to all of them. */
export function NextMemo({ onOpen }: { onOpen: (id: Id) => void }) {
  const { date: today } = useClock()
  const { open, tick } = useMemos()
  const m = open[0], more = open.length - 1
  return (
    <Rows aria-label="לא לשכוח">
      {m && (
        <li key={m.id} data-row={m.id} className="pt-3">
          <div className="panel flex items-stretch overflow-hidden">
            <Tickable m={m} onTick={tick} />
            <button type="button" onClick={() => onOpen(m.id)} className="press flex min-h-15 min-w-0 flex-1 items-center gap-2 py-2.5 pe-4 text-start">
              <span className="min-w-0 flex-1">
                <span className={`block text-[14px] ${isDue(m) ? 'font-semibold text-alarm' : 'text-soft'}`}><Swap>{`לא לשכוח${m.remind ? ` · ${whenOf(m.remind, today)}` : ''}`}</Swap></span>
                <span className="block truncate text-[16px] font-semibold"><span className="strike" data-on={!!m.done}>{m.text}</span></span>
              </span>
              {more > 0 && <span className="shrink-0 text-[14px] text-soft tabular-nums">{more === 1 ? 'ועוד אחד' : `ועוד ${more}`}</span>}
              <Icon icon={ArrowLeft01Icon} size={18} className="text-soft" />
            </button>
          </div>
        </li>
      )}
    </Rows>
  )
}
