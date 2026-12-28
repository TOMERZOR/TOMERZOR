// The updates: what the ממ״ש and the נע״תים tell the team, and the team's answer in one press. One card
// serves all of them, on the updates screen and in a נע״ת's own place. The first screen only says how many wait.
import { Add01Icon, ArrowLeft01Icon, Cancel01Icon, Home01Icon, Megaphone01Icon, Notification01Icon, Tick02Icon, UserAdd01Icon, WhatsappIcon } from '@hugeicons/core-free-icons'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GlassButton } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import { addDays, ANSWER, ANSWERS, clock, followsPost, inApp, isPoll, isWide, mamashAt, minutesOf, naatName, nextAt, NO_TURN, optionsOf, picksOf, remindAt, runsPost, timeOf, turnNow, TURNS, type Id, type NaatKey } from '../../shared/core.ts'
import { AskAlerts, useNudge } from './alerts'
import { unsaved } from './fresh'
import { chosen } from './guess'
import { ring, Swap, Tick, wait } from './motion'
import { Dot, useNews, type Item } from './news'
import { Invite, Reach, whatsapp } from './people'
import { Replies, ReportForm, saidHere } from './reports'
import { Fold, Rows } from './settle'
import { useClock, useTeam } from './team'
import { ago, Avatar, Body, Chip, dayName, Do, Empty, firstLine, Group, Heading, Icon, Input, Level, naatIcon, nearTop, Sheet, TextArea, Toggle, useConfirm, useFound } from './ui'
import { FIRST } from './which'


// ---------- One update ----------

/** What each kind of update says about who has answered. */
const ASKED = {
  read: { some: 'קראו', all: 'כולם קראו', not: 'עוד לא קראו', title: 'מי קרא' },
  did: { some: 'ביצעו', all: 'כולם ביצעו', not: 'עוד לא ביצעו', title: 'מי ביצע' },
  choose: { some: 'ענו', all: 'כולם ענו', not: 'עוד לא ענו', title: 'מה ענו' },
  count: { some: 'נמצאים', all: 'כולם נמצאים', not: 'עוד לא ענו', title: 'מצבה' },
  turns: { some: 'בחרו תור', all: 'כולם בחרו תור', not: 'עוד לא בחרו', title: 'תורים' },
  report: { some: 'דיווחו', all: 'כל הצוותים דיווחו', not: 'עוד לא דיווחו', title: 'מי דיווח' },
} as const
const wordsOf = (p: Item) => ASKED[p.did ? 'did' : p.one ? 'turns' : p.ask!]
/** "23:00", with the day when it is not today. */
const hourOf = (ms: number) => { const { date, minutes } = clock(ms), today = clock(Date.now()).date; return `${date === today ? '' : `${dayName(date, today)} ב־`}${timeOf(minutes)}` }

function Card({ p }: { p: Item }) {
  const { v, person, tryAct } = useTeam()
  const ask = useConfirm()
  // The button that was pressed stays a moment longer, to say so.
  const [told, setTold] = useState(false)
  const [look, setLook] = useState<'answers' | 'edit' | 'report' | null>(null)
  const [edits, setEdits] = useState(0)
  const writer = person(p.by), mine = p.mine, own = p.by === v.me
  const mayRun = runsPost(v, v.me, p, p.key), follows = followsPost(v, v.me, p, p.key)
  const runs = follows && !!p.missing
  // A report is asked of one person in each team, who answers in words.
  const asked = p.ask === 'report' && !runsPost(v, v.me, p, p.key), said = asked && saidHere(v, p.key!).find((d) => d.to === p.id)
  const answer = async (choice: number, button: Element) => {
    if (choice === mine) return
    ring(button)
    setTold(true)
    setTimeout(() => setTold(false), 1100)
    const done = await tryAct('post.answer', { id: p.id, choice })
    if (done && p.did) toast.success('סומן שביצעת', { action: { label: 'ביטול', onAction: () => void tryAct('post.answer', { id: p.id, choice: null }) } })
  }
  /** In a poll for several answers every press adds one or takes it away, and all of them go together. */
  const vote = (choice: number, mark: Element) => {
    if (!p.many) return void answer(choice, mark)
    const picks = chosen(p), had = picks.includes(choice)
    if (!had) ring(mark)
    void tryAct('post.answer', { id: p.id, choice: had ? picks.filter((x) => x !== choice) : [...picks, choice].sort((a, b) => a - b) })
  }
  const remove = () => ask({ title: 'למחוק את העדכון?', body: firstLine(p.text, 120), yes: 'מחיקה', run: () => void tryAct('post.delete', { id: p.id }) })
  const edit = () => { setEdits((n) => n + 1); setLook('edit') }
  const source = p.key ? naatName(v, p.key) : mamashAt(v, p.at) === p.by ? 'הממ״ש' : v.team.name
  const late = !!p.until && p.until <= Date.now()
  return (
    <article aria-label={`${source}: ${firstLine(p.text)}`} className="flex flex-col p-4">
      <div className="flex items-center gap-3">
        <span className="relative shrink-0">
          {p.key ? <span className="grid size-11 place-items-center rounded-2xl bg-tint text-leaf"><Icon icon={naatIcon(p.key)} size={22} /></span> : <Avatar name={writer?.name ?? v.team.name} strong />}
          <Dot on={!!p.waits} what="מחכה לתשובה שלך" className="-end-0.5 -top-0.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-snug font-semibold">{source}</span>
          <Rows as="span" className="flex flex-wrap items-center gap-x-1.5 text-[14px] text-soft">
            <span className="break-words">{writer?.name ?? (p.from ? `${p.from.name}, צוות ${p.from.team}` : 'מי שעזב את הצוות')} · {ago(p.at)}{p.edited ? ' · נערך' : ''}</span>
            {p.until && (p.waits || runs) && <span className={`font-semibold ${late && p.waits ? 'text-alarm' : late ? '' : 'text-ink'}`}>{late ? 'היה עד' : 'עד'} {hourOf(p.until)}</span>}
            {p.ask === 'read' && !own && mine !== undefined && !told && <span data-row="told" className="flex items-center gap-1.5 font-medium text-leaf"><Tick size={16} />{p.did ? 'ביצעת' : 'קראת'}</span>}
            {said && <span data-row="told" className="flex items-center gap-1.5 font-medium text-leaf"><Tick size={16} />דיווחת</span>}
          </Rows>
        </span>
        {writer && !own && <a href={whatsapp(writer.phone, `לגבי העדכון "${firstLine(p.text, 60)}": `)} target="_blank" rel="noreferrer" aria-label={`שאלה בווצאפ אל ${writer.name}`} className="press grid size-11 shrink-0 place-items-center rounded-full bg-tint text-leaf"><Icon icon={WhatsappIcon} size={22} /></a>}
      </div>
      <Body text={p.text} />
      {p.ask === 'read' && !own && (
        <Fold open={mine === undefined || told}>
          <div className="pt-4">
            <button type="button" onClick={(e) => void answer(0, e.currentTarget)} className="press flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full bg-green text-[16px] font-semibold text-on"><Swap id={mine === undefined ? 'ask' : 'done'}>{mine === undefined ? optionsOf(p)[0]! : <><Tick size={20} />{p.did ? 'ביצעת' : 'קראת'}</>}</Swap></button>
          </div>
        </Fold>
      )}
      {asked && (
        <Fold open={!said}>
          <div className="pt-4">
            <button type="button" disabled={!!said} onClick={() => setLook('report')} className="press flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full bg-green text-[16px] font-semibold text-on"><Swap id={said ? 'done' : 'ask'}>{said ? <><Tick size={20} />דיווחת</> : 'דיווח'}</Swap></button>
          </div>
        </Fold>
      )}
      {asked && <Fold open={!!said}>{said && <p className="mt-3 rounded-[18px] bg-tint px-3.5 py-3 text-[16px] break-words whitespace-pre-line">{said.text}</p>}</Fold>}
      {isPoll(p) && <Poll p={p} vote={vote} />}
      {(p.ask === 'choose' || p.ask === 'count') && !p.one && !isPoll(p) && (
        <div role="group" aria-label="התשובה שלך" className="mt-4 flex flex-wrap gap-2">
          {optionsOf(p).map((o, i) => (
            <button key={o} type="button" aria-pressed={mine === i} onClick={(e) => void answer(i, e.currentTarget)} className={`press flex min-h-12 flex-1 items-center justify-center rounded-full px-4 text-[16px] font-semibold whitespace-nowrap ${mine === i ? 'bg-green text-on' : 'bg-tint text-leaf'}`}>
              <Rows as="span" className="flex items-center gap-1.5">
                {mine === i && <span data-row="tick"><Tick /></span>}
                <span>{o}</span>
                {p.counts && mine !== undefined && <span data-row="count" className="text-[14px] font-medium tabular-nums opacity-80"><Swap>{String(p.counts[i])}</Swap></span>}
              </Rows>
            </button>
          ))}
        </div>
      )}
      {p.one && <Turns p={p} onOpen={() => setLook('answers')} />}
      {follows && (
        <div className="-mb-2">
          {runs ? (
            <>
              {!isPoll(p) && <Bar p={p} />}
              <button type="button" onClick={() => setLook('answers')} className="press flex min-h-11 w-full items-center justify-between rounded-full text-[15px] font-medium"><Swap>{progress(p).words}</Swap><Icon icon={ArrowLeft01Icon} size={18} className="text-soft" /></button>
            </>
          ) : (
            <div className="-ms-2 mt-1 flex text-[15px] font-medium">
              <button type="button" onClick={edit} className="press min-h-11 rounded-full px-2 text-leaf">עריכה</button>
              <button type="button" onClick={remove} className="press min-h-11 rounded-full px-2 text-alarm">מחיקה</button>
            </div>
          )}
        </div>
      )}
      {(runs || p.one) && <Answers p={p} runs={runs} own={mayRun} open={look === 'answers'} onClose={() => setLook(null)} onEdit={edit} onDelete={remove} />}
      {asked && <ReportForm over={p.key!} to={p} open={look === 'report'} onClose={() => setLook(null)} />}
      {edits > 0 && <Edit key={edits} p={p} open={look === 'edit'} onClose={() => setLook(null)} />}
    </article>
  )
}

/** How far it has come: in a count only those who are here, otherwise everyone who has answered. */
function progress(p: Item) {
  const got = Object.values(p.got ?? {}), sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
  const total = p.teams ? sum(p.teams.map((t) => t.of)) : got.length + (p.missing?.length ?? 0)
  const n = p.teams ? sum(p.teams.map((t) => t.n)) : p.ask === 'count' ? got.filter((x) => x === 0).length : got.length
  const say = wordsOf(p)
  return { part: total ? n / total : 0, all: total > 0 && n === total, words: (total && n === total ? say.all : `${say.some} ${n} מתוך ${total}${p.ask === 'report' ? ' צוותים' : ''}`) + (p.from && !p.teams ? ' בצוות שלנו' : '') }
}
const Bar = ({ p }: { p: Item }) => <Level part={progress(p).part} className="mt-4" />

/** The answers of a poll as in WhatsApp, one under the other: a circle for one, a box where there may be several, and how many chose each. */
function Poll({ p, vote }: { p: Item; vote: (choice: number, mark: Element) => void }) {
  const picks = chosen(p), all = Math.max(1, p.voted ?? 0)
  return (
    <>
      <p className="mt-0.5 text-[14px] text-soft">{p.many ? 'אפשר לבחור כמה תשובות' : 'בוחרים תשובה אחת'}</p>
      <div role={p.many ? 'group' : 'radiogroup'} aria-label="התשובות" className="mt-2 -mb-1.5 flex flex-col">
        {optionsOf(p).map((o, i) => {
          const on = picks.includes(i), n = p.counts?.[i] ?? 0
          return (
            <button key={o} type="button" role={p.many ? 'checkbox' : 'radio'} aria-checked={on} onClick={(e) => vote(i, e.currentTarget.firstElementChild!)} className="press flex min-h-13 w-full items-start gap-3 py-2 text-start">
              <span aria-hidden className={`grid size-6 shrink-0 place-items-center border-2 transition-colors duration-200 ${p.many ? 'rounded-lg' : 'rounded-full'} ${on ? 'border-green bg-green text-on' : 'border-current/30'}`}><Swap id={on ? 'on' : 'off'}>{on && <Tick size={16} />}</Swap></span>
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-3 text-[16px] leading-6"><span className="min-w-0 font-medium break-words">{o}</span><span className="shrink-0 text-[15px] text-soft tabular-nums"><Swap>{String(n)}</Swap><span className="sr-only"> בחרו</span></span></span>
                <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-tint"><span className="block h-full rounded-full bg-green transition-[translate] duration-500 ease-out" style={{ translate: `${(1 - n / all) * 100}%` }} /></span>
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

// ----- turns: hours that people take, one each -----

/** Whose turn it is, from a little before the first one. Once they have begun they may go on past midnight. */
export function turnAt(p: Item, now: { date: string; minutes: number }) {
  const turn = turnNow(p)
  if (!turn) return null
  const begun = p.turn !== undefined
  const on = p.day === now.date ? begun || now.minutes >= minutesOf(optionsOf(p)[turn.at]!) - 10 : begun && p.day === addDays(now.date, -1) && now.minutes < 300
  return on ? turn : null
}
/** On the card: to choose one, which one is mine, and who is in now. */
function Turns({ p, onOpen }: { p: Item; onOpen: () => void }) {
  const { v, person, tryAct } = useTeam()
  const now = useClock()
  const hours = optionsOf(p), got = p.got ?? {}, mine = p.mine
  const turn = turnAt(p, now), after = turn && turnNow({ ...p, turn: turn.at + 1 })
  const over = !turn && (p.day! < now.date || (p.turn !== undefined && !turnNow(p)))
  const free = hours.length - Math.max(p.turn ?? 0, 0) - Object.values(got).filter((n) => n >= (p.turn ?? 0)).length
  const name = (id: Id) => (id === v.me ? 'התור שלך' : (person(id)?.name ?? ''))
  const move = async (to: number, back: number) => {
    if (await tryAct('post.turn', { id: p.id, to })) toast.success(after ? `עברנו אל ${after.id === v.me ? 'התור שלך' : person(after.id)?.name}` : 'התורים הסתיימו', { action: { label: 'ביטול', onAction: () => void tryAct('post.turn', { id: p.id, to: back }) } })
  }
  const runs = runsPost(v, v.me, p, p.key), held = mine !== undefined && mine >= (p.turn ?? 0)
  return (
    <div className="mt-3 flex flex-col">
      <p className="text-[15px] text-soft">{dayName(p.day!, now.date)} מ־{hours[0]}{over ? ' · הסתיימו' : free > 0 ? ` · ${free === 1 ? 'תור אחד פנוי' : `${free} פנויים`}` : ' · אין תורים פנויים'}</p>
      <Fold open={!!turn}>
        <div className="pt-3">
          <section aria-label="מי עכשיו בתור" className="rounded-[18px] bg-tint px-3.5 py-3">
            {turn && <p className="text-[16px] leading-snug font-semibold break-words"><span className="text-leaf">עכשיו</span> <Swap>{name(turn.id)}</Swap> <span className="font-medium tabular-nums opacity-70">{hours[turn.at]}</span></p>}
            {turn && <p className="mt-0.5 text-[15px] break-words">{after ? <>אחר כך <Swap>{name(after.id)}</Swap> <span className="tabular-nums opacity-70">{hours[after.at]}</span></> : 'זה התור האחרון'}</p>}
            {turn && (turn.id === v.me || runs) && <button type="button" onClick={() => void move(turn.at + 1, turn.at)} className={`press mt-3 flex min-h-12 w-full items-center justify-center rounded-full text-[16px] font-semibold ${turn.id === v.me ? 'bg-green text-on' : 'bg-panel text-leaf'}`}><Swap>{turn.id === v.me ? (after ? 'סיימתי, הבא בתור' : 'סיימתי') : after ? 'הבא בתור' : 'סיום התורים'}</Swap></button>}
          </section>
        </div>
      </Fold>
      <Fold open={!over && (!turn || turn.id !== v.me)}>
        <div className="pt-3">
          {held ? (
            <button type="button" onClick={onOpen} className="press flex min-h-12 w-full items-center gap-2 rounded-full bg-tint px-4 text-start text-[16px] text-leaf"><Icon icon={Tick02Icon} size={18} /><span className="min-w-0 flex-1 font-semibold">התור שלך <span className="tabular-nums"><Swap>{hours[mine]!}</Swap></span></span><span className="text-[15px] font-medium">שינוי</span></button>
          ) : (
            <button type="button" onClick={onOpen} className={`press flex min-h-12 w-full items-center justify-center rounded-full text-[16px] font-semibold ${p.waits ? 'bg-green text-on' : 'bg-tint text-leaf'}`}><Swap>{free > 0 && mine === undefined ? 'בחירת תור' : 'לרשימת התורים'}</Swap></button>
          )}
        </div>
      </Fold>
    </div>
  )
}
/** Every hour and who took it. A press takes a free one, or moves to it, and the pane closes once that has been seen. */
function Hours({ p, onClose }: { p: Item; onClose: () => void }) {
  const { v, person, tryAct } = useTeam()
  const turn = turnAt(p, useClock())
  const [taken, setTaken] = useState<number | null>(null)
  const here = useRef(true)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  const who = new Map(Object.entries(p.got ?? {}).map(([id, n]) => [n, id]))
  const choose = async (choice: number, button: Element) => {
    if (taken !== null) return
    setTaken(choice)
    ring(button.closest('li') ?? button)
    const [done] = await Promise.all([tryAct('post.answer', { id: p.id, choice }), wait(800)])
    if (!here.current) return
    if (done) onClose(); else setTaken(null)
  }
  const none = p.mine === NO_TURN
  return (
    <div className="flex flex-col gap-3">
      <ol aria-label="התורים" className="flex flex-col gap-1.5">
        {optionsOf(p).map((hour, i) => {
          const id = who.get(i), past = i < (p.turn ?? 0), mine = id === v.me && !past, free = !id && !past
          const says = id === v.me ? 'התור שלך' : id ? (person(id)?.name ?? '') : past ? 'לא נתפס' : 'פנוי'
          const icon = free ? 'free' : mine ? (taken === i ? 'tick' : 'leave') : past && id ? 'tick' : ''
          return (
            <li key={hour} className={`relative flex min-h-12 items-center gap-2 rounded-2xl px-3.5 ${free ? 'press bg-current/8 font-medium' : mine ? 'bg-green text-on transition-colors duration-200' : ''} ${past ? 'opacity-50' : ''}`}>
              <span className="w-13 shrink-0 text-[16px] font-semibold tabular-nums">{hour}</span>
              <span className="min-w-0 flex-1 text-[16px] break-words"><Swap>{says}</Swap></span>
              {turn?.at === i && <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${mine ? 'bg-on/20' : 'bg-green text-on'}`}>עכשיו</span>}
              <Swap id={icon}>{icon === 'tick' ? <Tick /> : icon && <Icon icon={icon === 'free' ? Add01Icon : Cancel01Icon} size={18} className={icon === 'free' ? 'opacity-70' : ''} />}</Swap>
              {free && <button type="button" onClick={(e) => void choose(i, e.currentTarget)} aria-label={`${hour}, פנוי`} className="absolute inset-0 rounded-2xl" />}
              {mine && taken === null && <button type="button" onClick={() => void tryAct('post.answer', { id: p.id, choice: null })} aria-label="ויתור על התור" className="absolute inset-y-0 end-0 w-14 rounded-2xl" />}
            </li>
          )
        })}
      </ol>
      {p.by !== v.me && (
        <Fold open={!none || taken === NO_TURN}>
          <button type="button" onClick={(e) => void choose(NO_TURN, e.currentTarget)} className="press flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full bg-current/8 font-semibold"><Swap id={none ? 'done' : 'ask'}>{none ? <><Tick />סומן, בלי תור</> : 'לא צריך תור'}</Swap></button>
        </Fold>
      )}
    </div>
  )
}

/** Who has answered and who has not yet, each a press away from a message or a call. In turns, everyone sees the hours. What went to all the teams is counted for each of them. */
function Answers({ p, runs, own, open, onClose, onEdit, onDelete }: { p: Item; runs: boolean; own: boolean; open: boolean; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  const { v, person, act, tryAct } = useTeam()
  const { date: today } = useClock()
  const say = wordsOf(p), missing = p.missing ?? []
  // (Whoever is not in the app cannot be reminded there.)
  const reach = missing.filter((id) => { const m = person(id); return m && m.id !== v.me && inApp(m) })
  const names = (ids: Id[]) => ids.flatMap((id) => person(id)?.name ?? []).sort((a, b) => a.localeCompare(b, 'he'))
  const who = (n: number) => Object.keys(p.got ?? {}).filter((id) => picksOf(p, id).includes(n))
  const groups = p.one ? [] : optionsOf(p).map((option, i) => ({ title: p.ask === 'read' ? say.some : p.ask === 'count' ? ['נמצאים', 'לא נמצאים'][i]! : option, ids: who(i) }))
  const report = [
    p.ask === 'count' ? `*מצבה ${v.team.name} · ${new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(Date.now())}*` : `*${firstLine(p.text, 120)}*`,
    ...(p.one ? [`${dayName(p.day!, today)}:`, ...optionsOf(p).map((hour, i) => `${hour} ${names(who(i))[0] ?? 'פנוי'}`)] : p.ask === 'choose' ? [] : [progress(p).words]),
    ...(p.teams ?? []).map((t) => `צוות ${t.team}: ${p.ask === 'report' ? v.dispatches.find((d) => d.to === p.id && d.team === t.team)?.text ?? 'עוד לא' : `${t.n} מתוך ${t.of}`}`),
    ...groups.filter((g, i) => g.ids.length && (p.ask === 'choose' || (p.ask === 'count' && i > 0))).map((g) => `${g.title}${p.ask === 'choose' ? ` (${g.ids.length})` : ''}: ${names(g.ids).join(', ')}`),
    ...(missing.length && !p.teams ? [`${say.not}: ${names(missing).join(', ')}`] : []),
  ].join('\n')
  const title = 'text-[15px] font-semibold'
  return (
    <Sheet open={open} onClose={onClose} title={p.one ? `תורים · ${dayName(p.day!, today)}` : say.title} description={p.ask === 'count' && p.text === 'מצבה' ? undefined : firstLine(p.text)}>
      {p.one && <Hours p={p} onClose={onClose} />}
      {p.teams && (
        <section aria-label="לפי צוותים">
          <h3 className={title}>לפי צוותים</h3>
          {p.ask === 'report' ? <Replies id={p.id} teams={p.teams} /> : <Rows className="mt-1">
            {p.teams.map((t) => <li key={t.team} data-row={t.team} className="flex min-h-11 items-center gap-3 text-[16px]"><span className="w-16 shrink-0 font-medium">צוות {t.team}</span><Level part={t.n / t.of} className="flex-1" /><span className="w-20 shrink-0 text-end text-[15px] tabular-nums opacity-70"><Swap>{`${t.n} מתוך ${t.of}`}</Swap></span></li>)}
          </Rows>}
          <Fold open={!progress(p).all}><Do run={() => act('post.remind', { id: p.id })} icon={Notification01Icon} label="תזכורת לכל מי שחסר" done="התזכורת נשלחה" className="mt-2 w-full bg-current/8" /></Fold>
        </section>
      )}
      {runs && p.ask !== 'report' && (
        <div>
          <Fold open={missing.length > 0}>
            <section aria-label={say.not} className={p.one ? 'pt-2' : p.teams ? '' : 'pb-5'}>
              <h3 className={title}>{say.not}{p.teams && ' בצוות שלנו'} <span className="tabular-nums opacity-70"><Swap>{String(missing.length)}</Swap></span></h3>
              <Rows className="mt-1">
                {missing.map((id) => {
                  const m = person(id)
                  return m && (
                    <li key={id} data-row={id} className="flex min-h-14 items-center gap-2">
                      <span className="min-w-0 flex-1"><span className="block leading-snug font-medium break-words">{m.name}{id === v.me && <span className="font-normal opacity-70"> (אני)</span>}</span>{(!inApp(m) || v.quiet?.includes(id)) && <span className="block text-[13px] opacity-70">{inApp(m) ? 'בלי התראות' : 'לא באפליקציה'}</span>}</span>
                      {p.ask === 'count' && <button type="button" onClick={() => void tryAct('post.answer', { id: p.id, choice: 0, member: id })} aria-label={`${m.name}: נמצא`} className="press min-h-11 rounded-full bg-current/8 px-3.5 text-[15px] font-medium">נמצא</button>}
                      {id !== v.me && <Reach person={m} text={p.ask === 'count' ? 'מחכים לך במצבה. צריך ללחוץ "נמצא" בממ״ש קל.' : `${p.text}\n\nזה מחכה לך בממ״ש קל.`} />}
                    </li>
                  )
                })}
              </Rows>
              {!p.teams && <Fold open={reach.length > 0}><Do run={() => act('post.remind', { id: p.id })} icon={Notification01Icon} label="שליחת תזכורת" done={reach.length === 1 ? 'התזכורת נשלחה' : `נשלחה ל־${reach.length} אנשים`} className="mt-2 w-full bg-current/8" /></Fold>}
            </section>
          </Fold>
          {/* (Of all the teams, names would be only of this one.) */}
          <Rows as="div" className="flex flex-col gap-4">
            {(p.teams ? [] : groups).filter((g) => g.ids.length || p.ask === 'choose').map((g) => (
            <section key={g.title} data-row={g.title} aria-label={g.title}>
              <h3 className={title}>{g.title} <span className="tabular-nums opacity-70"><Swap>{String(g.ids.length)}</Swap></span></h3>
              {p.ask === 'count' ? (
                // Marked by mistake: a press on the name takes the mark away.
                <Rows as="div" className="mt-2 flex flex-wrap gap-2">{g.ids.map((id) => <button key={id} data-row={id} type="button" onClick={() => void tryAct('post.answer', { id: p.id, choice: null, member: id })} aria-label={`ביטול הסימון של ${person(id)?.name}`} className="press inline-flex min-h-11 items-center gap-1 rounded-full bg-current/8 ps-3.5 pe-2.5 text-[15px]">{person(id)?.name}<Icon icon={Cancel01Icon} size={14} className="opacity-60" /></button>)}</Rows>
              ) : <p className="mt-0.5 text-[16px] opacity-80">{names(g.ids).join(', ') || 'עוד אף אחד'}</p>}
            </section>
          ))}</Rows>
        </div>
      )}
      {runs && <a href={`https://wa.me/?text=${encodeURIComponent(report)}`} target="_blank" rel="noreferrer" className="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-green font-semibold text-on"><Icon icon={WhatsappIcon} />{p.one ? 'שליחת הרשימה בווצאפ' : 'שליחת הסיכום בווצאפ'}</a>}
      {runs && own && (
        <div className="flex gap-1 text-[15px] font-medium">
          <button type="button" onClick={() => { onClose(); onEdit() }} className="press min-h-11 rounded-full px-3">עריכת העדכון</button>
          <button type="button" onClick={() => { onClose(); onDelete() }} className="press min-h-11 rounded-full px-3 text-alarm">מחיקת העדכון</button>
        </div>
      )}
    </Sheet>
  )
}

/** Putting right what was written. Nobody is disturbed again. */
function Edit({ p, open, onClose }: { p: Item; open: boolean; onClose: () => void }) {
  const { act } = useTeam()
  const was = p.until && p.until > Date.now() ? timeOf(clock(p.until).minutes) : ''
  const [until, setUntil] = useState(was)
  return (
    <Sheet open={open} onClose={onClose} title="עריכת העדכון" description="מה שכתוב משתנה אצל כולם, בלי התראה נוספת."
      save={(f) => act('post.edit', { id: p.id, text: f.get('text'), ...(until !== was && { until: until || null }) })}>
      <TextArea label={isPoll(p) ? 'השאלה' : p.ask === 'report' ? 'על מה לדווח' : 'מה חדש'} name="text" rows={4} tall required={p.ask !== 'count'} maxLength={1000} defaultValue={p.ask === 'count' && p.text === 'מצבה' ? '' : p.text} />
      {p.ask && !p.one && <Until value={until} onChange={setUntil} same={until === was} report={p.ask === 'report'} />}
    </Sheet>
  )
}

/** An hour to answer until, which nobody has to follow up on: the reminder goes by itself. `same`: it was there before. */
function Until({ value, onChange, same, report }: { value: string; onChange: (hour: string) => void; same?: boolean; report?: boolean }) {
  const { minutes } = useClock()
  const until = value ? nextAt(value, Date.now()) : 0
  return (
    <div>
      <Rows as="div" className="flex min-h-12 items-center gap-2">
        {/* An hour from now, on a round quarter. */}
        <Chip on={!!value} onClick={() => onChange(value ? '' : timeOf(Math.ceil((minutes + 60) / 15) * 15))}>{report ? 'לדווח עד שעה' : 'לענות עד שעה'}</Chip>
        {value && <span data-row="hour" className="flex-1"><input type="time" required aria-label="עד איזו שעה" value={value} onChange={(e) => onChange(e.target.value || value)} className="field" /></span>}
      </Rows>
      <Fold open={!!value && !same}><p className="px-1 pt-2 text-[14px] opacity-70">{until ? `תזכורת תישלח לבד ב־${timeOf(clock(remindAt(Date.now(), until)).minutes)}, רק למי שעוד לא ${report ? 'דיווח' : 'לחץ'}. ב־${hourOf(until)} יגיע אליך סיכום.` : ''}</p></Fold>
    </div>
  )
}

// ---------- Where they are shown ----------

const PAGE = 30
/** `first`: how many of them stand apart, on top. */
export function UpdateList({ items, first = 0, focus = null, empty }: { items: Item[]; first?: number; focus?: string | null; empty: ReactNode }) {
  const [pages, setPages] = useState(1)
  const n = Math.max(PAGE * pages, focus ? items.findIndex((p) => p.id === focus) + 1 : 0)
  useClock() // "5 minutes ago" goes on
  useFound(focus)
  return (
    <>
      <Rows className="flex flex-col gap-3">
        {items.slice(0, n).flatMap((p, i) => [i === first && first > 0 && <li key="rest" data-row="rest"><h3 className="px-1 pt-3 text-[20px] font-bold">שאר העדכונים</h3></li>, <li key={p.id} data-row={p.id} className="panel"><Card p={p} /></li>])}
        {!items.length && <li data-row="empty">{empty}</li>}
      </Rows>
      {items.length > n && <button type="button" onClick={() => setPages(pages + 1)} className="press min-h-11 self-center rounded-full px-4 text-[15px] font-medium text-leaf">עדכונים קודמים</button>}
    </>
  )
}

export function Updates({ focus }: { focus: string | null }) {
  const { v, manager, naatsOf } = useTeam()
  const { updates, waiting } = useNews()
  const [open, setOpen] = useState(false)
  const titles = naatsOf(v.me), from = manager ? null : titles[0] // whoever is neither only reads
  const wide = titles.find(isWide)
  // What waits for an answer comes first, and stays where it is once answered for as long as this screen is open.
  const [first, setFirst] = useState<Id[]>([]), more = waiting.filter((p) => !first.includes(p.id))
  if (more.length) setFirst([...first, ...more.map((p) => p.id)])
  const isFirst = (p: Item) => first.includes(p.id), apart = updates.filter(isFirst)
  return (
    <div className="flex flex-col gap-5">
      <Heading title="עדכונים" detail={<Swap>{waiting.length ? (waiting.length === 1 ? 'עדכון אחד מחכה לך' : `${waiting.length} עדכונים מחכים לך`) : 'מהממ״ש ומהנע״תים'}</Swap>}>
        {from !== undefined && <GlassButton size="lg" material="tinted" className="bg-green text-on" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={() => setOpen(true)}>עדכון</GlassButton>}
      </Heading>
      <UpdateList items={[...apart, ...updates.filter((p) => !isFirst(p))]} first={apart.length} focus={focus} empty={<Empty title="אין עדיין עדכונים" body={from === undefined ? 'מה שהממ״ש והנע״תים יכתבו יופיע כאן.' : 'כותבים פעם אחת, כולם מקבלים התראה ועונים בלחיצה.'} />} />
      {from !== undefined && <Compose open={open} onClose={() => setOpen(false)} naat={from} wide={wide} />}
    </div>
  )
}

/** Near the top of the page. A card that came above what is being read would push it down. */
function useAtTop() {
  const [top, setTop] = useState(nearTop)
  useEffect(() => {
    const look = () => setTop(nearTop())
    look()
    // (A box's own scroll is only heard on the way in.)
    window.addEventListener('scroll', look, { passive: true, capture: true })
    return () => window.removeEventListener('scroll', look, { capture: true })
  }, [])
  return top
}

/** On the first screen: how many updates wait for this person, and what the newest is about. */
export function WaitingRow({ onOpen }: { onOpen: () => void }) {
  const { v } = useTeam()
  const { waiting } = useNews(), top = useAtTop(), p = waiting[0]
  // (It does not push down what is being read.)
  const [on, setOn] = useState(false)
  if (on !== (!!p && (on || top))) setOn(!on)
  return (
    <Rows aria-label="מחכה לך">
      {on && p && (
        <li data-row="waiting" className="pt-3">
          <button type="button" onClick={onOpen} className="press panel flex min-h-15 w-full items-center gap-3 py-2.5 ps-4 pe-4 text-start">
            <span className="relative grid size-9 shrink-0 place-items-center rounded-xl bg-tint text-leaf"><Icon icon={Megaphone01Icon} size={20} /><Dot on what="" silent className="-end-0.5 -top-0.5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold"><Swap>{waiting.length === 1 ? 'עדכון אחד מחכה לך' : `${waiting.length} עדכונים מחכים לך`}</Swap></span>
              <span className="block truncate text-[14px] text-soft">{p.key ? naatName(v, p.key) : 'הממ״ש'}: {firstLine(p.text)}</span>
            </span>
            <Icon icon={ArrowLeft01Icon} size={18} className="text-soft" />
          </button>
        </li>
      )}
    </Rows>
  )
}

/** On top of the first screen, with nothing else waiting: bringing the others to a new team, or a word about notifications. */
export function First({ onSettings }: { onSettings: () => void }) {
  const { waiting } = useNews()
  const nudge = useNudge()
  // A new team, still of one: the first thing is to bring the others. Once that was looked at, the word about this phone has its turn.
  const { v, manager } = useTeam()
  const [inviting, setInviting] = useState<'yes' | 'was' | null>(null)
  const alone = !FIRST && manager && v.members.filter(inApp).length === 1 && !(inviting === 'was' && nudge.need && nudge.need !== 'first')
  return (
    <>
    <Rows aria-label="להתחלה">
      {!waiting.length && alone && (
        <li key="invite" data-row="invite" className="pb-5">
          <section aria-label="הזמנת הצוות" className="panel p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full brand"><Icon icon={UserAdd01Icon} size={22} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] leading-snug font-semibold">עכשיו מזמינים את הצוות</span>
                <span className="block text-[14px] text-soft">שולחים קישור אחד לקבוצה, וכל אחד נרשם לבד.</span>
              </span>
            </div>
            <button type="button" onClick={() => setInviting('yes')} className="press mt-4 min-h-12 w-full rounded-full bg-green font-semibold text-on">הזמנה בקישור</button>
          </section>
        </li>
      )}
      {!waiting.length && !alone && nudge.need && nudge.need !== 'first' && (
        <li key="nudge" data-row="nudge" className="pb-5">
          <section aria-label="התראות" className="panel p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full brand"><Icon icon={nudge.need === 'install' ? Home01Icon : Notification01Icon} size={22} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] leading-snug font-semibold">{nudge.need === 'install' ? 'להוסיף למסך הבית?' : 'להפעיל התראות?'}</span>
                <span className="block text-[14px] text-soft">{nudge.need === 'install' ? 'באייפון התראות מגיעות רק מהאייקון שבמסך הבית.' : 'כך כל עדכון של הצוות קופץ בטלפון הזה.'}</span>
              </span>
            </div>
            <div className="mt-4 flex gap-2">
              {nudge.need === 'install' ? <button type="button" onClick={onSettings} className="press min-h-12 flex-1 rounded-full bg-green font-semibold text-on">איך עושים</button>
                : <Do run={nudge.on} label="הפעלה" done="פועלות" onDone={nudge.done} className="flex-1 bg-green text-on" />}
              <button type="button" onClick={nudge.later} className="press min-h-12 flex-1 rounded-full bg-tint font-semibold text-leaf">לא עכשיו</button>
            </div>
          </section>
        </li>
      )}
    </Rows>
    {manager && <Invite open={inviting === 'yes'} onClose={() => setInviting('was')} />}
    <AskAlerts nudge={nudge} />
    </>
  )
}

// ---------- Writing one ----------

const ASKS = [
  { value: 'read', label: 'קראתי', hint: 'כל אחד לוחץ "קראתי", ורואים מי עוד לא.' },
  { value: 'did', label: 'ביצעתי', hint: 'כל אחד לוחץ "ביצעתי" כשסיים, ורואים מי עוד לא.' },
  { value: 'yesno', label: 'כן או לא', hint: 'כל אחד בוחר כן או לא, ורואים מי ענה מה.' },
  { value: 'poll', label: 'סקר', hint: 'כולם רואים כמה בחרו בכל תשובה.' },
  { value: 'count', label: 'מצבה', hint: 'כל אחד לוחץ "נמצא" או "לא נמצא". המצבה נמחקת בסוף היום.' },
  { value: 'turns', label: 'תורים', hint: 'כל אחד בוחר שעה פנויה. מי שמסיים לוחץ, והבא בתור מקבל התראה.' },
] as const
/** What every team can be asked: how each of them stands is only a number. */
const TO_ALL = ASKS.filter((x) => x.value === 'read' || x.value === 'did')
/** The team, everyone in all of them, or only whoever has the subject in each. */
type Whom = 'us' | 'all' | 'naats'
type Draft = { whom: Whom; text: string; options: string[]; many: boolean; ask: (typeof ASKS)[number]['value']; until: string; day: string; from: string; to: string; every: number }
const EMPTY: Draft = { whom: 'us', text: '', options: [], many: false, ask: 'read', until: '', day: '', from: '', to: '', every: 15 }
const EVERY = [5, 10, 15, 20, 30]
/** From the first hour until the last, which may be after midnight. */
function hoursOf({ from, to, every }: Draft) {
  if (!from || !to) return []
  const a = minutesOf(from), long = (minutesOf(to) - a + 1440) % 1440
  return Array.from({ length: Math.ceil(long / every) }, (_, i) => timeOf(a + i * every))
}
/** The answers of a poll, a row for each. Once the last one is begun, another comes by itself. */
function Choices({ value, onChange, used }: { value: string[]; onChange: (options: string[]) => void; used: boolean }) {
  const rows = Math.min(ANSWERS, Math.max(2, value.findLastIndex((x) => x.trim()) + 2))
  return (
    <div role="group" aria-labelledby="choices">
      <p id="choices" className="mb-[3px] px-1 text-[14px] font-medium">התשובות</p>
      {/* (What folds cuts at its edges, and the line around a field needs 3px of its own.) */}
      {Array.from({ length: ANSWERS }, (_, i) => (
        <div key={i} className="-mx-[3px]"><Fold open={i < rows}>
          <div className="px-[3px] pt-[3px] pb-[5px]">
            <input aria-label={`תשובה ${i + 1}`} placeholder={i < 2 ? `תשובה ${i + 1}` : 'עוד תשובה'} value={value[i] ?? ''} maxLength={ANSWER} required={used && i < 2} autoComplete="off" enterKeyHint="next" className="field"
              onChange={(e) => onChange(Array.from({ length: Math.max(value.length, i + 1) }, (_, at) => (at === i ? e.target.value : (value[at] ?? ''))))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
                e.preventDefault() // (which would send the update)
                const next = i + 1 < rows && e.currentTarget.closest('.fold')!.parentElement!.nextElementSibling?.querySelector('input')
                if (next) next.focus(); else e.currentTarget.blur()
              }} />
          </div>
        </Fold></div>
      ))}
    </div>
  )
}
/** What was begun stays when the pane is closed, and while one looks something up on another screen. */
const drafts = new Map<NaatKey | null, Draft>()
/** Writing an update: the words, and what the team presses. `wide`: the course's title they have besides, so it may go to every team as well. `whom`: who it is for when it opens. */
export function Compose({ open, onClose, naat, wide, whom: first }: { open: boolean; onClose: () => void; naat: NaatKey | null; wide?: NaatKey; whom?: Whom }) {
  const { act, v } = useTeam()
  const { date: today, minutes } = useClock()
  const [draft, setDraft] = useState(() => drafts.get(naat) ?? EMPTY)
  const { text, options, many, ask, until, day, from, to, every } = draft
  const [was, setWas] = useState(open)
  if (was !== open) { setWas(open); if (open && first) setDraft({ ...draft, whom: first }) }
  const over = isWide(naat) ? naat : wide, whom: Whom = !over ? 'us' : over === naat && draft.whom === 'us' ? 'all' : draft.whom
  const key = whom === 'us' ? naat : over!, course = whom !== 'us', report = whom === 'naats'
  const change = (next: Partial<Draft>) => {
    const to = { ...draft, ...next }
    setDraft(to); drafts.set(naat, to)
    unsaved[[to.text, ...to.options].some((x) => x.trim()) ? 'add' : 'delete'](`update-${naat}`)
  }
  /** Turns start with room for the whole team: from the next round hour, or in the evening from tomorrow morning. */
  const pick = (ask: Draft['ask']) => {
    if (ask !== 'turns' || (from && day >= today)) return change({ ask })
    const late = minutes >= 21 * 60, first = late ? 8 * 60 : (Math.floor(minutes / 60) + 1) * 60
    change({ ask, day: late ? addDays(today, 1) : today, from: timeOf(first), to: timeOf(first + every * Math.min(TURNS, Math.max(2, v.members.filter(inApp).length))) })
  }
  const hours = hoursOf(draft), subject = v.wide?.find((t) => t.key === over)?.name
  const sent = useRef<Draft>(null)
  const save = () => {
    if (ask === 'turns' && (hours.length < 2 || hours.length > TURNS)) throw new Error(hours.length < 2 ? 'צריך לפחות שני תורים. כדאי לבדוק את השעות' : `אפשר עד ${TURNS} תורים, וכאן יש ${hours.length}`)
    sent.current = draft
    return act('post.add', {
      key: key ?? undefined, text, ...(until && ask !== 'turns' && { until }),
      ...(report ? { ask: 'report' } : ask === 'turns' ? { ask: 'choose', one: true, day, options: hours } : ask === 'yesno' ? { ask: 'choose', options: ['כן', 'לא'] } : ask === 'poll' ? { ask: 'choose', options, many } : ask === 'did' ? { ask: 'read', did: true } : { ask }),
    })
  }
  return (
    <Sheet open={open} onClose={onClose} title={<Swap>{report ? 'בקשת דיווח' : key ? `עדכון מ${naatName(v, key)}` : 'עדכון לצוות'}</Swap>} description={<Swap>{report ? `תגיע לנע״ת ${subject} בכל צוות. איפה שאין, לממ״ש.` : course ? 'יגיע כהתראה לכל הצוותים שבאפליקציה.' : 'יגיע כהתראה לכל הצוות.'}</Swap>} saveLabel={report ? 'שליחה' : 'פרסום'} done={report ? 'נשלחה' : 'נשלח לכולם'} save={save}
      // (Unless something else has been begun since.)
      onSaved={() => { if ((drafts.get(naat) ?? EMPTY) === sent.current) change(EMPTY) }}>
      {over && (
        <Group label="למי">
          <div className="flex flex-wrap gap-2">
            {([...(over === naat ? [] : [['us', 'הצוות שלנו']]), ['all', 'כל המסלול'], ['naats', 'רק הנע״תים']] as [Whom, string][]).map(([x, label]) => <Chip key={x} className="px-3.5" on={whom === x} onClick={() => change({ whom: x, ...(x !== 'us' && !TO_ALL.some((y) => y.value === ask) && { ask: 'read' }) })}>{label}</Chip>)}
          </div>
        </Group>
      )}
      <TextArea label={report ? 'על מה לדווח' : ask === 'turns' ? 'למה התורים' : ask === 'poll' ? 'השאלה' : 'מה חדש'} name="text" rows={4} tall={ask !== 'turns' && ask !== 'poll'} required={ask !== 'count'} maxLength={1000} value={text} onChange={(e) => change({ text: e.target.value })} placeholder={ask === 'count' ? 'אפשר להשאיר ריק' : ask === 'turns' ? 'שיחות אישיות, מכונת כביסה' : undefined} />
      <div>
        {/* (A report is always in words: there is nothing to choose.) */}
        <Fold open={!report}><Group label={course ? 'איך הצוותים עונים' : 'איך הצוות עונה'}>
          <div className="flex flex-wrap gap-2">{(course ? TO_ALL : ASKS).map((x) => <Chip key={x.value} on={ask === x.value} onClick={() => pick(x.value)}>{x.label}</Chip>)}</div>
          <p className="mt-2 px-1 text-[14px] opacity-70"><Swap>{ASKS.find((x) => x.value === ask)!.hint.replace('ורואים מי עוד לא', course ? 'ורואים כמה בכל צוות' : '$&')}</Swap></p>
        </Group></Fold>
        <div className="-mx-[3px]"><Fold open={ask === 'poll'}>
          <div className="px-[3px] pt-3">
            <Choices value={options} onChange={(options) => change({ options })} used={ask === 'poll'} />
            <div className="px-1"><Toggle label="אפשר לבחור כמה תשובות" on={many} set={(many) => change({ many })} /></div>
          </div>
        </Fold></div>
        <Fold open={ask === 'turns'}>
          <div className="flex flex-col gap-3 px-0.5 pt-3 pb-0.5">
            <div role="group" aria-label="באיזה יום" className="flex gap-2">
              <Chip on={day === today} onClick={() => change({ day: today })}>היום</Chip>
              <Chip on={day === addDays(today, 1)} onClick={() => change({ day: addDays(today, 1) })}>מחר</Chip>
            </div>
            <div className="flex gap-3">
              <Input label="משעה" type="time" value={from} onChange={(e) => change({ from: e.target.value })} required={ask === 'turns'} />
              <Input label="עד שעה" type="time" value={to} onChange={(e) => change({ to: e.target.value })} required={ask === 'turns'} />
            </div>
            <div>
              <p id="every" className="mb-1.5 px-1 text-[14px] font-medium">כמה דקות כל תור</p>
              <div role="group" aria-labelledby="every" className="flex flex-wrap gap-2">{EVERY.map((n) => <Chip key={n} on={every === n} onClick={() => change({ every: n })}>{n}</Chip>)}</div>
            </div>
            <p className="px-1 text-[14px] opacity-70"><Swap>{hours.length ? `${hours.length === 1 ? 'תור אחד' : `${hours.length} תורים`}. האחרון מתחיל ב־${hours[hours.length - 1]}. בצוות יש ${v.members.length} אנשים.` : 'בוחרים מתי מתחילים ומתי מסיימים.'}</Swap></p>
          </div>
        </Fold>
        <Fold open={ask !== 'turns'}><div className={`px-0.5 pb-0.5 ${report ? '' : 'pt-4'}`}><Until value={until} onChange={(until) => change({ until })} report={report} /></div></Fold>
      </div>
    </Sheet>
  )
}
