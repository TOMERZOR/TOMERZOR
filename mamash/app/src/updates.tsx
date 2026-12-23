// The updates: what the ממ״ש and the נע״תים tell the team, and the team's answer in one press. One card
// serves all of them, on the updates screen, in a נע״ת's own place and on top of the first screen.
import { Add01Icon, ArrowLeft01Icon, Cancel01Icon, Home01Icon, Notification01Icon, Tick02Icon, WhatsappIcon } from '@hugeicons/core-free-icons'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { GlassButton } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import { mamashAt, naatName, optionsOf, runsPost, type Id, type NaatKey } from '../../shared/core.ts'
import { unsaved } from './fresh'
import { Dot, useNews, type Item } from './news'
import { Reach, whatsapp } from './people'
import { can, current, turnOn } from './push'
import { messageOf, useClock, useTeam } from './team'
import { ago, Avatar, Chip, EASE, Empty, Fold, Heading, Icon, Input, NAAT_ICONS, Sheet, Swap, TextArea, useConfirm, useFound, useGlide } from './ui'

const firstLine = (text: string, max = 80) => { const line = text.split('\n')[0]!; return line.length > max ? `${line.slice(0, max - 1)}…` : line }

// ---------- One update ----------

/** Web addresses and phone numbers in the text can be pressed. */
const PRESSED = /(https?:\/\/[^\s]*[^\s.,;:!?)\]"'׳״]|(?:\+972[- ]?|\b0)\d{1,2}[- ]?\d{3}[- ]?\d{4}\b)/
const Words = ({ text }: { text: string }) => text.split(PRESSED).map((part, i) => {
  if (i % 2 === 0) return part
  const web = part.startsWith('http')
  return <a key={i} href={web ? part : `tel:${part.replace(/[^\d+]/g, '')}`} {...(web && { target: '_blank', rel: 'noreferrer' })} className="font-medium break-all text-leaf underline underline-offset-2"><bdi dir="ltr">{web ? part.replace(/^https?:\/\/(www\.)?/, '') : part}</bdi></a>
})

/** Long words are cut after a few lines, and open on a press. */
function Body({ text }: { text: string }) {
  const words = useRef<HTMLParagraphElement>(null)
  const [cut, setCut] = useState(false)
  const [open, setOpen] = useState(false)
  useLayoutEffect(() => {
    const el = words.current!
    const look = () => setCut(el.scrollHeight > el.clientHeight + 2)
    look()
    const watch = new ResizeObserver(look)
    watch.observe(el)
    return () => watch.disconnect()
  }, [text, open])
  const all = () => {
    const el = words.current!, from = el.offsetHeight
    flushSync(() => setOpen(true))
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ height: `${from}px`, overflow: 'hidden' }, { height: `${el.offsetHeight}px`, overflow: 'hidden' }], { duration: 320, easing: EASE })
  }
  return (
    <>
      <p ref={words} className={`mt-3 text-[17px] leading-relaxed break-words whitespace-pre-line ${open ? '' : 'line-clamp-8'}`}><Words text={text} /></p>
      {cut && !open && <button type="button" onClick={all} className="press -mb-2 -ms-2 min-h-11 self-start rounded-full px-2 text-[15px] font-medium text-leaf">להמשך הקריאה</button>}
    </>
  )
}

/** `brief`: only what the team sees, for the first screen. */
function Card({ p, brief }: { p: Item; brief?: boolean }) {
  const { v, person, tryAct } = useTeam()
  const ask = useConfirm()
  const [picked, setPicked] = useState<number | null>(null)
  const [look, setLook] = useState(false)
  const writer = person(p.by), mine = picked ?? p.mine, own = p.by === v.me
  const mayRun = !brief && runsPost(v, v.me, p, p.key)
  const runs = mayRun && !!p.got
  const answer = async (choice: number) => {
    if (choice === mine) return
    setPicked(choice)
    await tryAct('post.answer', { id: p.id, choice })
    setPicked(null)
  }
  const remove = () => ask({ title: 'למחוק את העדכון?', body: firstLine(p.text, 120), yes: 'מחיקה', run: () => void tryAct('post.delete', { id: p.id }) })
  const source = p.key ? naatName(p.key) : mamashAt(v, p.at) === p.by ? 'הממ״ש' : v.team.name
  return (
    <article aria-label={`${source}: ${firstLine(p.text)}`} className="flex flex-col p-4">
      <div className="flex items-center gap-3">
        <span className="relative shrink-0">
          {p.key ? <span className="grid size-11 place-items-center rounded-2xl bg-tint text-leaf"><Icon icon={NAAT_ICONS[p.key]} size={22} /></span> : <Avatar name={writer?.name ?? v.team.name} strong />}
          <Dot on={!!p.waits && !brief} what="מחכה לתשובה שלך" className="-end-0.5 -top-0.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-snug font-semibold">{source}</span>
          <span className="flex flex-wrap items-center gap-x-1.5 text-[14px] text-soft">
            <span className="break-words">{writer?.name ?? 'מי שעזב את הצוות'} · {ago(p.at)}</span>
            {p.ask === 'read' && p.mine !== undefined && !brief && <span className="swap font-medium text-leaf"><Icon icon={Tick02Icon} size={16} />קראת</span>}
          </span>
        </span>
        {writer && !own && <a href={whatsapp(writer.phone, `לגבי העדכון "${firstLine(p.text, 60)}": `)} target="_blank" rel="noreferrer" aria-label={`שאלה בווצאפ אל ${writer.name}`} className="press grid size-11 shrink-0 place-items-center rounded-full bg-tint text-leaf"><Icon icon={WhatsappIcon} size={22} /></a>}
      </div>
      <Body text={p.text} />
      {p.ask === 'read' && !own && (
        <Fold open={brief || p.mine === undefined}>
          <div className="pt-4">
            <button type="button" onClick={() => void answer(0)} className="press flex min-h-12 w-full items-center justify-center rounded-full bg-green text-[16px] font-semibold text-white">{mine === undefined ? <Swap>קראתי</Swap> : <span key="done" className="swap gap-1.5"><Icon icon={Tick02Icon} size={18} />קראת</span>}</button>
          </div>
        </Fold>
      )}
      {(p.ask === 'choose' || p.ask === 'count') && (
        <div role="group" aria-label="התשובה שלך" className="mt-4 flex flex-wrap gap-2">
          {optionsOf(p).map((o, i) => (
            <button key={o} type="button" aria-pressed={mine === i} onClick={() => void answer(i)} className={`press flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[16px] font-semibold whitespace-nowrap ${mine === i ? 'bg-green text-white' : 'bg-tint text-leaf'}`}>
              {mine === i && <span className="swap"><Icon icon={Tick02Icon} size={18} /></span>}{o}
              {p.counts && p.mine !== undefined && <span className="swap text-[14px] font-medium tabular-nums opacity-80"><Swap>{String(p.counts[i])}</Swap></span>}
            </button>
          ))}
        </div>
      )}
      {mayRun && (
        <div className="-mb-2">
          {runs ? (
            <>
              <Bar p={p} />
              <button type="button" onClick={() => setLook(true)} className="press flex min-h-11 w-full items-center justify-between rounded-full text-[15px] font-medium"><Swap>{progress(p).words}</Swap><Icon icon={ArrowLeft01Icon} size={18} className="text-soft" /></button>
            </>
          ) : <button type="button" onClick={remove} className="press -ms-2 mt-1 min-h-11 rounded-full px-2 text-[15px] font-medium text-alarm">מחיקה</button>}
        </div>
      )}
      {runs && <Answers p={p} open={look} onClose={() => setLook(false)} onDelete={remove} />}
    </article>
  )
}

const ASKED = {
  read: { some: 'קראו', all: 'כולם קראו', not: 'עוד לא קראו', title: 'מי קרא' },
  choose: { some: 'ענו', all: 'כולם ענו', not: 'עוד לא ענו', title: 'מה ענו' },
  count: { some: 'נמצאים', all: 'כולם נמצאים', not: 'עוד לא ענו', title: 'מצבה' },
} as const
/** How far it has come: in a count only those who are here, otherwise everyone who has answered. */
function progress(p: Item) {
  const got = Object.values(p.got ?? {}), total = got.length + (p.missing?.length ?? 0)
  const n = p.ask === 'count' ? got.filter((x) => x === 0).length : got.length
  const say = ASKED[p.ask!]
  return { part: total ? n / total : 0, words: total && n === total ? say.all : `${say.some} ${n} מתוך ${total}` }
}
const Bar = ({ p }: { p: Item }) => <div aria-hidden className="mt-4 h-1 overflow-hidden rounded-full bg-tint"><div className="h-full rounded-full bg-green transition-[width] duration-500 ease-out" style={{ width: `${progress(p).part * 100}%` }} /></div>

/** Who has answered and who has not yet, each a press away from a message or a call. */
function Answers({ p, open, onClose, onDelete }: { p: Item; open: boolean; onClose: () => void; onDelete: () => void }) {
  const { v, person, tryAct } = useTeam()
  const list = useGlide<HTMLUListElement>()
  const [busy, setBusy] = useState(false)
  const say = ASKED[p.ask!], missing = p.missing ?? []
  const names = (ids: Id[]) => ids.flatMap((id) => person(id)?.name ?? []).sort((a, b) => a.localeCompare(b, 'he'))
  const groups = optionsOf(p).map((option, i) => ({ title: p.ask === 'read' ? say.some : p.ask === 'count' ? ['נמצאים', 'לא נמצאים'][i]! : option, ids: Object.keys(p.got ?? {}).filter((id) => p.got![id] === i) }))
  const remind = async () => { setBusy(true); if (await tryAct('post.remind', { id: p.id })) toast.success(missing.length === 1 ? 'נשלחה תזכורת' : `נשלחה תזכורת ל־${missing.length} אנשים`); setBusy(false) }
  const report = [
    p.ask === 'count' ? `*מצבה ${v.team.name} · ${new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(Date.now())}*` : `*${firstLine(p.text, 120)}*`,
    ...(p.ask === 'choose' ? [] : [progress(p).words]),
    ...groups.filter((g, i) => g.ids.length && (p.ask === 'choose' || (p.ask === 'count' && i > 0))).map((g) => `${g.title}${p.ask === 'choose' ? ` (${g.ids.length})` : ''}: ${names(g.ids).join(', ')}`),
    ...(missing.length ? [`${say.not}: ${names(missing).join(', ')}`] : []),
  ].join('\n')
  const who = 'text-[15px] font-semibold'
  return (
    <Sheet open={open} onClose={onClose} title={say.title} description={p.ask === 'count' && p.text === 'מצבה' ? undefined : firstLine(p.text)}>
      <div>
        <Fold open={missing.length > 0}>
          <section aria-label={say.not} className="pb-5">
            <h3 className={who}>{say.not} <span className="tabular-nums opacity-70">{missing.length}</span></h3>
            <ul ref={list} className="relative mt-1">
              {missing.map((id) => {
                const m = person(id)
                return m && (
                  <li key={id} data-row={id} className="flex min-h-14 items-center gap-2">
                    <span className="min-w-0 flex-1"><span className="block leading-snug font-medium break-words">{m.name}{id === v.me && <span className="font-normal opacity-70"> (אני)</span>}</span>{v.quiet?.includes(id) && <span className="block text-[13px] opacity-70">בלי התראות</span>}</span>
                    {p.ask === 'count' && <button type="button" onClick={() => void tryAct('post.answer', { id: p.id, choice: 0, member: id })} aria-label={`${m.name}: נמצא`} className="press min-h-11 rounded-full bg-current/8 px-3.5 text-[15px] font-medium">נמצא</button>}
                    {id !== v.me && <Reach person={m} text={p.ask === 'count' ? 'מחכים לך במצבה. צריך ללחוץ "נמצא" בממ״ש קל.' : `${p.text}\n\nזה מחכה לך בממ״ש קל.`} />}
                  </li>
                )
              })}
            </ul>
            <button type="button" disabled={busy} onClick={remind} className="press mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-current/8 font-semibold disabled:opacity-60"><Icon icon={Notification01Icon} />שליחת תזכורת</button>
          </section>
        </Fold>
        <div className="flex flex-col gap-4">
          {groups.filter((g) => g.ids.length || p.ask === 'choose').map((g) => (
          <section key={g.title} aria-label={g.title}>
            <h3 className={who}>{g.title} <span className="tabular-nums opacity-70">{g.ids.length}</span></h3>
            {p.ask === 'count' ? (
              // Marked by mistake: a press on the name takes the mark away.
              <div className="mt-2 flex flex-wrap gap-2">{g.ids.map((id) => <button key={id} type="button" onClick={() => void tryAct('post.answer', { id: p.id, choice: null, member: id })} aria-label={`ביטול הסימון של ${person(id)?.name}`} className="press swap min-h-9 gap-1 rounded-full bg-current/8 ps-3 pe-2 text-[15px]">{person(id)?.name}<Icon icon={Cancel01Icon} size={14} className="opacity-60" /></button>)}</div>
            ) : <p className="mt-0.5 text-[16px] opacity-80">{names(g.ids).join(', ') || 'עוד אף אחד'}</p>}
          </section>
        ))}</div>
      </div>
      <a href={`https://wa.me/?text=${encodeURIComponent(report)}`} target="_blank" rel="noreferrer" className="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-green font-semibold text-white"><Icon icon={WhatsappIcon} />שליחת הסיכום בווצאפ</a>
      <button type="button" onClick={() => { onClose(); onDelete() }} className="press min-h-11 self-start rounded-full px-3 text-[15px] font-medium text-alarm">מחיקת העדכון</button>
    </Sheet>
  )
}

// ---------- Where they are shown ----------

const PAGE = 30
export function UpdateList({ items, focus = null, empty }: { items: Item[]; focus?: string | null; empty: ReactNode }) {
  const list = useGlide<HTMLUListElement>()
  const [pages, setPages] = useState(1)
  const n = Math.max(PAGE * pages, focus ? items.findIndex((p) => p.id === focus) + 1 : 0)
  useClock() // "5 minutes ago" goes on
  useFound(focus)
  return (
    <>
      <ul ref={list} className="relative flex flex-col gap-3">
        {items.slice(0, n).map((p) => <li key={p.id} data-row={p.id} className="panel"><Card p={p} /></li>)}
        {!items.length && <li data-row="empty">{empty}</li>}
      </ul>
      {items.length > n && <button type="button" onClick={() => setPages(pages + 1)} className="press min-h-11 self-center rounded-full px-4 text-[15px] font-medium text-leaf">עדכונים קודמים</button>}
    </>
  )
}

export function Updates({ focus }: { focus: string | null }) {
  const { v, manager, naatsOf } = useTeam()
  const { updates, waiting } = useNews()
  const [open, setOpen] = useState(false)
  const from = manager ? null : naatsOf(v.me)[0] // whoever is neither only reads
  return (
    <div className="flex flex-col gap-5">
      <Heading title="עדכונים" detail={<Swap>{waiting.length ? (waiting.length === 1 ? 'עדכון אחד מחכה לך' : `${waiting.length} עדכונים מחכים לך`) : 'מהממ״ש ומהנע״תים'}</Swap>}>
        {from !== undefined && <GlassButton size="lg" material="tinted" className="bg-green text-white" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={() => setOpen(true)}>עדכון</GlassButton>}
      </Heading>
      <UpdateList items={updates} focus={focus} empty={<Empty title="אין עדיין עדכונים" body={from === undefined ? 'מה שהממ״ש והנע״תים יכתבו יופיע כאן.' : 'כותבים פעם אחת, כולם מקבלים התראה ועונים בלחיצה.'} />} />
      {from !== undefined && <Compose open={open} onClose={() => setOpen(false)} naat={from} />}
    </div>
  )
}

/** Near the top of the page. A card that came above what is being read would push it down. */
function useAtTop() {
  const [top, setTop] = useState(() => window.scrollY < 80)
  useEffect(() => {
    const look = () => setTop(window.scrollY < 80)
    look()
    window.addEventListener('scroll', look, { passive: true })
    return () => window.removeEventListener('scroll', look)
  }, [])
  return top
}

/** On the first screen: the update that waits for this person, one at a time. With none, a word about notifications. */
export function Waiting({ onAll, onSettings }: { onAll: () => void; onSettings: () => void }) {
  const { updates, waiting } = useNews()
  const list = useGlide<HTMLUListElement>()
  const [at, setAt] = useState<Id | null>(null)
  const top = useAtTop()
  const nudge = useNudge()
  useClock()
  // A newer one never takes the place of the one being read, and one that was answered stays a moment, to see the press.
  const p = updates.find((x) => x.id === at) ?? (top ? waiting[0] : undefined)
  if ((p?.id ?? null) !== at) setAt(p?.id ?? null)
  const answered = !!p && !p.waits
  useEffect(() => {
    if (!answered) return
    const t = setTimeout(() => setAt(null), 700)
    return () => clearTimeout(t)
  }, [answered, at])
  const more = waiting.filter((x) => x.id !== p?.id).length
  return (
    <ul ref={list} aria-label="מחכה לך" className="relative">
      {p && <li key={p.id} data-row={p.id} className="pb-5"><div className="panel"><Card p={p} brief /></div></li>}
      {p && more > 0 && (
        <li key="more" data-row="more" className="-mt-3 pb-3">
          <button type="button" onClick={onAll} className="press flex min-h-11 w-full items-center justify-center gap-1 rounded-full text-[15px] font-medium text-leaf"><Swap>{more === 1 ? 'ועוד עדכון אחד מחכה לך' : `ועוד ${more} עדכונים מחכים לך`}</Swap><Icon icon={ArrowLeft01Icon} size={18} /></button>
        </li>
      )}
      {!waiting.length && !p && nudge.need && (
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
              <button type="button" disabled={nudge.busy} onClick={nudge.need === 'install' ? onSettings : () => void nudge.on()} className="press min-h-12 flex-1 rounded-full bg-green font-semibold text-white disabled:opacity-60"><Swap>{nudge.busy ? 'רגע…' : nudge.need === 'install' ? 'איך עושים' : 'הפעלה'}</Swap></button>
              <button type="button" onClick={nudge.later} className="press min-h-12 flex-1 rounded-full bg-tint font-semibold text-leaf">לא עכשיו</button>
            </div>
          </section>
        </li>
      )}
    </ul>
  )
}

const LATER = 'mamash.later'
/** Whether this phone gets notifications. Without them the app cannot take the group's place, so it asks, and asks again after a few days. */
function useNudge() {
  const { api } = useTeam()
  const [need, setNeed] = useState<'on' | 'install' | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (api.demo) return
    try { if (Number(localStorage.getItem(LATER)) > Date.now()) return } catch { /* private mode: asks */ }
    let here = true
    const able = can()
    if (able === 'install') setNeed('install')
    if (able === 'yes') void current().then((sub) => { if (here && !sub) setNeed('on') }, () => {})
    return () => { here = false }
  }, [api])
  return {
    need, busy,
    on: async () => { setBusy(true); try { await turnOn(api); setNeed(null); toast.success('ההתראות פועלות') } catch (e) { toast.error(messageOf(e)) } finally { setBusy(false) } },
    later: () => { try { localStorage.setItem(LATER, String(Date.now() + 3 * 86_400_000)) } catch { /* asks next time */ } setNeed(null) },
  }
}

// ---------- Writing one ----------

const ASKS = [
  { value: 'read', label: 'קראתי', hint: 'כל אחד לוחץ "קראתי", ורואים מי עוד לא.' },
  { value: 'yesno', label: 'כן או לא', hint: 'כל אחד בוחר כן או לא, ורואים מי ענה מה.' },
  { value: 'count', label: 'מצבה', hint: 'כל אחד לוחץ "נמצא" או "לא נמצא". המצבה נמחקת בסוף היום.' },
  { value: 'own', label: 'תשובות אחרות', hint: 'עד 6 תשובות קצרות, עם פסיק ביניהן.' },
] as const
type Draft = { text: string; own: string; ask: (typeof ASKS)[number]['value'] }
const EMPTY: Draft = { text: '', own: '', ask: 'read' }
/** What was begun stays when the pane is closed, and while one looks something up on another screen. */
const drafts = new Map<NaatKey | null, Draft>()
/** Writing an update: the words, and what the team presses. */
export function Compose({ open, onClose, naat }: { open: boolean; onClose: () => void; naat: NaatKey | null }) {
  const { act } = useTeam()
  const [draft, setDraft] = useState(() => drafts.get(naat) ?? EMPTY)
  const { text, own, ask } = draft
  const change = (next: Partial<Draft>) => {
    const to = { ...draft, ...next }
    setDraft(to); drafts.set(naat, to)
    unsaved[to.text.trim() ? 'add' : 'delete'](`update-${naat}`)
  }
  const save = async () => {
    const options = ask === 'yesno' ? ['כן', 'לא'] : own.split(/[,\n]/)
    await act('post.add', { key: naat ?? undefined, text, ...(ask === 'yesno' || ask === 'own' ? { ask: 'choose', options } : { ask }) })
    change(EMPTY)
    toast.success('נשלח לכל הצוות')
  }
  return (
    <Sheet open={open} onClose={onClose} title={naat ? `עדכון מ${naatName(naat)}` : 'עדכון לצוות'} description="יגיע כהתראה לכל הצוות." saveLabel="פרסום" save={save}>
      <TextArea label="מה חדש" name="text" rows={4} tall required={ask !== 'count'} maxLength={1000} value={text} onChange={(e) => change({ text: e.target.value })} placeholder={ask === 'count' ? 'אפשר להשאיר ריק' : undefined} />
      <fieldset>
        <legend className="mb-1.5 px-1 text-[14px] font-medium">מה הצוות לוחץ</legend>
        <div className="flex flex-wrap gap-2">{ASKS.map((x) => <Chip key={x.value} on={ask === x.value} onClick={() => change({ ask: x.value })}>{x.label}</Chip>)}</div>
        <p className="mt-2 px-1 text-[14px] opacity-70"><Swap>{ASKS.find((x) => x.value === ask)!.hint}</Swap></p>
        <Fold open={ask === 'own'}><div className="px-0.5 pt-3 pb-0.5"><Input label="התשובות" value={own} onChange={(e) => change({ own: e.target.value })} required={ask === 'own'} maxLength={160} placeholder="בוקר, צהריים, ערב" /></div></Fold>
      </fieldset>
    </Sheet>
  )
}
