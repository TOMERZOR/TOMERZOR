// Between the teams: what a team's נע״ת reports to the נע״ת מסלולי of the same subject, how whoever gets it sees it, team by
// team, and choosing who that is, from the people of every team.
import { Cancel01Icon, Medal01Icon } from '@hugeicons/core-free-icons'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { isTime, naatName, overOf, showSeconds, toSeconds, underOf, weekOf, type Dispatch, type Id, type Metric, type NaatKey, type SeenExam, type Tracker, type View } from '../../shared/core.ts'
import type { Candidate } from '../../shared/course.ts'
import { examsOf, examSums } from './exams'
import { unsaved } from './fresh'
import { Swap } from './motion'
import { Dot } from './news'
import { Fold, Rows } from './settle'
import { messageOf, useClock, useTeam } from './team'
import { ago, Arrow, Body, Chip, Empty, firstLine, Group, Icon, Sheet, TextArea, useConfirm } from './ui'
import { NUMBER } from './which'

const HERE = String(NUMBER)

// ---------- What a table comes to ----------

/** All the team in one week of a table: how many did it, or how much on the average. */
export function sumOf(v: View, t: Tracker, m: Metric, week: number) {
  const list = v.members.map((p) => t.values[m.id]?.[p.id]?.[week]).filter((x): x is number => x !== undefined), all = list.reduce((a, b) => a + (isTime(t, m) ? toSeconds(b) : b), 0)
  if (!list.length) return ''
  if (isTime(t, m)) return showSeconds(Math.round(all / list.length))
  return t.kind === 'check' ? `${list.length}/${v.members.length}` : String(Math.round((all / list.length) * 10) / 10)
}
/** The last week that has anything in it, in one line. */
function lineOf(v: View, t: Tracker, today: string) {
  for (let week = weekOf(v.team, today); week > 0; week--) {
    const parts = t.metrics.flatMap((m) => { const sum = sumOf(v, t, m, week); return sum ? [`${m.name} ${sum}`] : [] })
    if (parts.length) return `${t.title}, שבוע ${week}, ${t.kind === 'check' ? 'ביצעו' : 'ממוצע'}: ${parts.join(', ')}`
  }
  return ''
}

/** How an exam went, without names. */
function examLine(v: View, e: SeenExam) {
  const { people, passed, again, none } = examSums(v, e)
  return none.length === people.length ? '' : `${e.title}: עברו ${passed.length} מתוך ${people.length}${again.length ? `, מועד ב׳: ${again.length}` : ''}`
}

// ---------- Reporting ----------

/** What was reported from this team, the newest first. */
export const saidHere = (v: View, over: NaatKey) => (v.dispatches ?? []).filter((d) => d.key === over && d.team === HERE)
/** What was begun stays when the pane is closed. */
const written = new Map<NaatKey, string>()
/** `to`: what was asked for. */
export function ReportForm({ over, to, open, onClose }: { over: NaatKey; to?: { id: Id; text: string }; open: boolean; onClose: () => void }) {
  const { v, act, tryAct } = useTeam()
  const { date: today } = useClock()
  const ask = useConfirm()
  const [text, setText] = useState('')
  // What was there when it was opened: the one that is just being sent does not push its way in while the pane says so.
  const [before, setBefore] = useState<Id[] | null>(null)
  if (open !== (before !== null)) { setBefore(open ? saidHere(v, over).map((d) => d.id) : null); if (open) setText(written.get(over) ?? '') }
  const shown = useRef<Id[]>([])
  if (before) shown.current = before
  const change = (next: string) => { setText(next); written.set(over, next); unsaved[next.trim() ? 'add' : 'delete'](`report-${over}`) }
  const sent = useRef('')
  const { holder } = v.wide.find((t) => t.key === over) ?? {}, under = underOf(v, over)
  const lines = under ? [
    ...examsOf(v, under.key).filter((e) => e.marks).map((e) => ({ id: e.id, title: e.title, line: examLine(v, e) })),
    ...v.spaces[under.key].trackers.map((t) => ({ id: t.id, title: t.title, line: lineOf(v, t, today) })),
  ].filter((x) => x.line) : []
  const toggle = (line: string) => change(text.includes(line) ? text.replace(line, '').replace(/\n{2,}/g, '\n').trim() : [text.trimEnd(), line].filter(Boolean).join('\n'))
  const old = saidHere(v, over).filter((d) => shown.current.includes(d.id))
  return (
    <Sheet open={open} onClose={onClose} title={`דיווח ל${naatName(v, over)}`} description={holder ? `${holder.name}, צוות ${holder.team}` : undefined} saveLabel="שליחה" done="נשלח"
      save={() => { sent.current = text; return act('dispatch.add', { key: over, text, to: to?.id }) }} onSaved={() => { if (written.get(over) === sent.current) change('') }}>
      {to && <Asked text={to.text} />}
      <TextArea label="מה לדווח" name="text" rows={4} tall required maxLength={1000} value={text} onChange={(e) => change(e.target.value)} />
      {lines.length > 0 && (
        <Group label="הוספת סיכום">
          <div className="flex flex-wrap gap-2">{lines.map((x) => <Chip key={x.id} on={text.includes(x.line)} onClick={() => toggle(x.line)}>{x.title}</Chip>)}</div>
        </Group>
      )}
      {old.length > 0 && (
        <section aria-label="דיווחים קודמים">
          <h3 className="text-[15px] font-semibold">דיווחים קודמים</h3>
          <Rows className="mt-1">
            {old.map((d) => (
              <li key={d.id} data-row={d.id} className="flex items-start gap-2 border-t border-current/12 py-2 first:border-t-0">
                <span className="min-w-0 flex-1"><span className="block text-[14px] opacity-70">{d.by.id !== v.me && `${d.by.name} · `}{ago(d.at)}</span><span className="block text-[16px] break-words whitespace-pre-line">{d.text}</span></span>
                <button type="button" aria-label="מחיקת הדיווח" onClick={() => { onClose(); ask({ title: 'למחוק את הדיווח?', body: `${firstLine(d.text, 120)}\nהוא יימחק גם אצל ${naatName(v, over)}.`, yes: 'מחיקה', run: () => void tryAct('dispatch.delete', { id: d.id }) }) }} className="press -me-2 grid size-11 shrink-0 place-items-center rounded-full"><Icon icon={Cancel01Icon} size={18} className="opacity-60" /></button>
              </li>
            ))}
          </Rows>
        </section>
      )}
    </Sheet>
  )
}
const Asked = ({ text }: { text: string }) => <div className="rounded-[18px] bg-current/8 px-3.5 py-3"><p className="text-[14px] font-semibold opacity-70">התבקש</p><p className="text-[16px] break-words whitespace-pre-line">{text}</p></div>

/** In a team's title: who is over it, and a word to them. */
export function Upward({ naat }: { naat: NaatKey }) {
  const { v } = useTeam()
  useClock() // "an hour ago" goes on
  const [open, setOpen] = useState(false)
  const over = overOf(v, naat), holder = over && v.naats[over.key] !== v.me ? over.holder : null
  const last = over && saidHere(v, over.key)[0], wants = over && v.spaces[over.key].posts.find((p) => p.ask === 'report' && p.waits)
  return (
    <>
      <Rows as="div">
        {holder && (
          <section key="over" data-row="over" aria-label="הנע״ת המסלולי" className="pt-4">
            <div className="panel flex items-center gap-3 p-4">
              <span className="relative shrink-0"><span aria-hidden className="grid size-11 place-items-center rounded-2xl bg-tint text-leaf"><Icon icon={Medal01Icon} size={22} /></span><Dot on={!!wants} what="מחכה לדיווח שלך" className="-end-0.5 -top-0.5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] leading-snug font-semibold break-words">{holder.name}, צוות {holder.team}</span>
                <span className="block text-[14px] text-soft"><Swap>{wants ? 'מחכה לדיווח שלך' : last ? `דווח ${ago(last.at)}` : 'הנע״ת המסלולי'}</Swap></span>
              </span>
              <button type="button" onClick={() => setOpen(true)} className="press min-h-11 shrink-0 rounded-full bg-green px-5 text-[16px] font-semibold text-on">דיווח</button>
            </div>
          </section>
        )}
      </Rows>
      {over && <ReportForm over={over.key} to={wants} open={open} onClose={() => setOpen(false)} />}
    </>
  )
}

// ---------- To whoever is reported to ----------

/** A team by its number, as it is known in the course. */
const Numbered = ({ team, on }: { team: string; on?: boolean }) => <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-full text-[16px] font-semibold tabular-nums transition-colors duration-300 ${on ? 'bg-green text-on' : 'bg-tint text-leaf'}`}>{team}</span>
function TeamRow({ team, name, children, on, when }: { team: string; name?: string; on?: boolean; when?: ReactNode; children: ReactNode }) {
  return (
    <li data-row={team} className="flex gap-3 px-4 py-3">
      <Numbered team={team} on={on} />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-3"><span className="min-w-0 text-[17px] leading-snug font-semibold break-words">צוות {team}{name && <span className="font-normal opacity-70"> · {name}</span>}</span>{when && <span className="shrink-0 text-[14px] opacity-70"><Swap>{when}</Swap></span>}</p>
        {children}
      </div>
    </li>
  )
}
/** Every team, who has the subject there, and what they last said. */
export function Reported({ naat }: { naat: NaatKey }) {
  const { v } = useTeam()
  useClock()
  const under = underOf(v, naat), title = v.wide.find((t) => t.key === naat)!
  // (Whoever has the subject in their own team as well does not report to themselves.)
  const teams = (v.under ?? []).filter((t) => t.team !== HERE || !under || v.naats[under.key] !== v.me)
  if (!teams.length) return <Empty title="אין עדיין דיווחים" body="מה שהנע״תים של הצוותים ידווחו יופיע כאן, לפי צוותים." />
  return (
    <Rows className="panel overflow-hidden py-1">
      {teams.map((t) => <Team key={t.team} {...t} list={v.dispatches.filter((d) => d.key === naat && d.team === t.team)} subject={title.name} asks={(id) => v.spaces[naat].posts.find((p) => p.id === id)?.text} />)}
    </Rows>
  )
}
function Team({ team, name, list, subject, asks }: { team: string; name?: string; list: Dispatch[]; subject: string; asks: (id?: Id) => string | undefined }) {
  const [open, setOpen] = useState(false)
  const [last, ...older] = list
  const words = (d: Dispatch, first?: boolean) => (
    <div key={d.id} data-row={d.id} className="pt-1.5">
      {(!first || d.by.name !== name) && <p className="text-[14px] text-soft">{[d.by.name !== name && d.by.name, !first && ago(d.at)].filter(Boolean).join(' · ')}</p>}
      {asks(d.to) && <p className="text-[14px] text-soft break-words">על: {firstLine(asks(d.to)!, 60)}</p>}
      <Body text={d.text} className="text-[16px]" />
    </div>
  )
  return (
    <TeamRow team={team} name={name} when={last && ago(last.at)}>
      <Rows as="div">{last ? words(last, true) : <p key="none" data-row="none" className="text-[15px] text-soft">{name ? 'עוד לא דיווח' : `אין שם נע״ת ${subject}`}</p>}</Rows>
      <Fold open={older.length > 0}>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="press -ms-2 -mb-1.5 flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] font-medium text-leaf"><Swap>{`דיווחים קודמים (${older.length})`}</Swap><Arrow open={open} /></button>
        <Fold open={open}><Rows as="div" className="flex flex-col gap-1.5 pb-1">{older.map((d) => words(d))}</Rows></Fold>
      </Fold>
    </TeamRow>
  )
}
/** What each team answered to one request. */
export function Replies({ id, teams }: { id: Id; teams: { team: string; n: number }[] }) {
  const { v } = useTeam()
  return (
    <Rows className="-mx-4">
      {teams.map((t) => {
        const d = v.dispatches.find((x) => x.to === id && x.team === t.team)
        return <TeamRow key={t.team} team={t.team} on={!!d} name={d?.by.name ?? v.under?.find((x) => x.team === t.team)?.name} when={d && ago(d.at)}><p className={`text-[16px] break-words whitespace-pre-line ${d ? '' : 'opacity-70'}`}>{d?.text ?? 'עוד לא דיווח'}</p></TeamRow>
      })}
    </Rows>
  )
}

// ---------- Choosing them ----------

/** Who one of the course's titles goes to: first the team, then somebody there. The other teams' people are asked for only here. */
export function Choose({ naat, open, onClose }: { naat: NaatKey; open: boolean; onClose: () => void }) {
  const { v, api, tryAct } = useTeam()
  const title = v.wide.find((t) => t.key === naat), holder = title?.holder
  const [others, setOthers] = useState<Candidate[]>([])
  const [state, setState] = useState<'' | 'asking' | string>('')
  const [picked, setPicked] = useState<string | null>(null)
  const ask = () => { setState('asking'); api.people().then((list) => { setOthers(list); setState('') }, (e) => setState(messageOf(e))) }
  useEffect(() => { if (open) { setPicked(null); ask() } }, [open])
  if (!title) return null
  const own = v.members.map((m): Candidate => { const has = Object.keys(v.naats).find((k) => v.naats[k] === m.id && !k.startsWith('c-')); return { team: HERE, id: m.id, name: m.name, ...(has && { naat: naatName(v, has).replace('נע״ת ', '') }) } })
  const all = [...own, ...others], teams = [...new Set(all.map((p) => p.team))].sort()
  const team = picked ?? (holder && teams.includes(holder.team) ? holder.team : HERE), under = underOf(v, naat)?.name
  const fits = (p: Candidate) => Number(p.naat === under)
  const people = all.filter((p) => p.team === team).sort((a, b) => fits(b) - fits(a) || a.name.localeCompare(b.name, 'he'))
  // (Whoever has another of the course's leaves it for this one: that is said beside the name.)
  const has = (p: Candidate) => { const t = v.wide.find((x) => x.key !== naat && x.holder?.team === p.team && x.holder.id === p.id); return t ? `${t.name} מסלולי` : p.naat }
  const give = (p: Candidate | null) => { onClose(); void tryAct('naat.assign', { key: naat, id: p?.id ?? null, team: p?.team, name: p?.name }) }
  return (
    <Sheet open={open} onClose={onClose} title={`מי ${naatName(v, naat)}?`} description="אפשר לבחור מכל הצוותים שבאפליקציה. לכל אחד נע״ת מסלולי אחד, גם אם יש לו נע״ת בצוות שלו.">
      <Group label="מאיזה צוות">
        {/* (All seven on one line, on a small phone too.) */}
        <Rows as="div" className="grid min-h-11 grid-cols-[repeat(7,minmax(0,44px))] items-center gap-1.5">
          {teams.map((t) => <Chip key={t} data-row={t} className="w-full justify-center" on={t === team} aria-label={`צוות ${t}`} onClick={() => setPicked(t)}>{t}</Chip>)}
          {state && <span key="state" data-row="state" className={`px-1 text-[15px] opacity-70 ${state === 'asking' ? 'col-span-4' : 'col-span-full'}`}>{state === 'asking' ? 'עוד צוותים…' : <button type="button" onClick={ask} className="press min-h-11 rounded-full px-2 text-start">{state} <span className="font-semibold">נסו שוב</span></button>}</span>}
        </Rows>
      </Group>
      <Group label="מי">
        <Rows as="div" className="flex flex-wrap gap-2">
          {people.map((p) => <Chip key={p.id} data-row={p.id} on={holder?.team === p.team && holder.id === p.id} onClick={() => give(p)}>{p.name}{has(p) && <span className="text-[13px] opacity-65">({has(p)})</span>}</Chip>)}
          {holder && <Chip key="none" data-row="none" on={false} onClick={() => give(null)}>בלי אחראי</Chip>}
        </Rows>
      </Group>
    </Sheet>
  )
}
