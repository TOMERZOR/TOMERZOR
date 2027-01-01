import { Add01Icon, ArrowDataTransferHorizontalIcon, ArrowLeft01Icon, Call02Icon, MergeIcon, NotificationOff01Icon, UserAdd01Icon, UserMultiple02Icon, WhatsappIcon } from '@hugeicons/core-free-icons'
import type { IconSvgElement } from '@hugeicons/react'
import { useEffect, useRef, useState } from 'react'
import { GlassButton, GlassSlideToConfirm } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import { choosesPeople, inApp, same, showPhone, teamTitles, type Crew, type Title, type View } from '../../shared/core.ts'
import { CrewForm, Crews } from './crews'
import { Swap, wave } from './motion'
import { messageOf, useTeam } from './team'
import { Fold, Rows } from './settle'
import { Avatar, Chip, Do, Group, Heading, Icon, Input, More, Sheet, TextArea, Titles, useConfirm, useFound } from './ui'

type Person = View['members'][number]
export const whatsapp = (phone: string, text = '') => `https://wa.me/${phone}${text ? `?text=${encodeURIComponent(text)}` : ''}`

/** Two round buttons: one press opens the chat (`text` is already written in it), one press calls. (Whoever is only a name has no number.) */
export function Reach({ person, text }: { person: Person; text?: string }) {
  if (!inApp(person)) return null
  return (
    <span className="flex shrink-0 gap-2">
      <a href={whatsapp(person.phone, text)} target="_blank" rel="noreferrer" aria-label={`הודעה בווצאפ אל ${person.name}`} className="press grid size-11 place-items-center rounded-full bg-green text-on"><Icon icon={WhatsappIcon} size={22} /></a>
      <a href={`tel:+${person.phone}`} aria-label={`שיחה אל ${person.name}`} className="press grid size-11 place-items-center rounded-full bg-tint text-leaf"><Icon icon={Call02Icon} size={21} /></a>
    </span>
  )
}

export function People({ focus }: { focus: string | null }) {
  const { v, manager, person, tryAct } = useTeam()
  const ask = useConfirm()
  const [look, setLook] = useState<string | null>(null)
  const [open, setOpen] = useState<'person' | 'add' | 'give' | 'invite' | 'quiet' | 'crews' | 'crew' | null>(null)
  const [crew, setCrew] = useState<{ is: Crew | null; key: number }>({ is: null, key: 0 })
  const edit = (is: Crew | null) => { setCrew({ is, key: crew.key + 1 }); setOpen('crew') }
  const boss = person(v.mamash.id)!
  const quiet = (v.quiet ?? []).filter((id) => id !== v.me)
  const others = v.members.filter((m) => m.id !== boss.id).sort((a, b) => a.name.localeCompare(b.name, 'he')), rest = others.filter(inApp), names = others.filter((m) => !inApp(m))
  const twins = (v.twins ?? []).flatMap(([was, now]) => { const a = person(was), b = person(now); return a && b ? [{ was: a, now: b }] : [] })
  useFound(focus)
  const show = (id: string) => { setLook(id); setOpen('person') }
  const since = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'long' }).format(v.mamash.since)
  return (
    <Rows as="div" className="flex flex-col gap-5">
      <div data-row="head">
      <Heading title={v.team.name} detail={<Swap>{v.members.length === 1 ? 'אדם אחד' : `${v.members.length} אנשים`}</Swap>}>
        {manager && <GlassButton size="lg" material="tinted" className="bg-green text-on" icon={<Icon icon={Add01Icon} />} iconPosition="start" onClick={() => setOpen('add')}>אדם</GlassButton>}
      </Heading>
      </div>
      {choosesPeople(v, v.me) && (
        <Rows as="div" data-row="tools" className="panel overflow-hidden">
          {manager && <Tool row="invite" icon={UserAdd01Icon} title="הזמנה בקישור" detail="לכל הצוות" onClick={() => setOpen('invite')} />}
          <Tool row="crews" icon={UserMultiple02Icon} title="קבוצות" detail={v.crews?.length ? v.crews.map((c) => c.name).join(', ') : 'בחירה בלחיצה אחת'} onClick={() => setOpen('crews')} />
          {manager && rest.length > 0 && <Tool row="give" icon={ArrowDataTransferHorizontalIcon} title="העברת התפקיד" detail="לממ״ש הבא" onClick={() => setOpen('give')} />}
          {quiet.length > 0 && <Tool row="quiet" icon={NotificationOff01Icon} title={quiet.length === 1 ? 'לאדם אחד אין התראות' : `ל־${quiet.length} אנשים אין התראות`} detail="לראות מי" onClick={() => setOpen('quiet')} />}
          {twins.map(({ was, now }) => <Tool key={was.id} row={was.id} icon={MergeIcon} title={same(was.name, now.name) ? `${now.name} פעמיים ברשימה` : `${was.name} ו${now.name}: אותו אדם?`} detail="איחוד" onClick={() => ask(oneOf(was, now, () => void tryAct('member.merge', { id: was.id, into: now.id })))} />)}
        </Rows>
      )}

      <section key={boss.id} data-row={boss.id} aria-label="הממ״ש הנוכחי" className="panel p-5">
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => show(boss.id)} className="press flex min-w-0 flex-1 items-center gap-4 rounded-2xl text-start">
            <Avatar name={boss.name} size={64} strong same />
            <span className="min-w-0">
              <span className="block text-[22px] leading-tight font-bold break-words"><span data-same="title">{boss.name}</span></span>
              <span className="mt-1.5 block"><Titles id={boss.id} /></span>
              <span className="mt-1 block text-[14px] text-soft">מאז {since}</span>
            </span>
          </button>
          {boss.id !== v.me && <Reach person={boss} />}
        </div>
      </section>

      <Fold open={rest.length > 0}>
        <Rows className="panel overflow-hidden py-1">
          {rest.map((m) => (
            <li key={m.id} data-row={m.id} className="flex items-center gap-2 pe-4">
              <button type="button" onClick={() => show(m.id)} className="press flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2.5 ps-4 text-start">
                <Avatar name={m.name} same />
                <span className="min-w-0">
                  <span className="block text-[17px] leading-snug font-semibold break-words"><span data-same="title">{m.name}</span>{m.id === v.me && <span className="font-normal text-soft"> (אני)</span>}</span>
                  <Titles id={m.id} />
                </span>
              </button>
              {m.id !== v.me && <Reach person={m} />}
            </li>
          ))}
        </Rows>
      </Fold>
      <Fold open={names.length > 0}>
        <section aria-label="לא באפליקציה">
          <h3 className="px-1 pb-2 text-[17px] font-semibold">לא באפליקציה <span className="font-normal text-soft tabular-nums"><Swap>{String(names.length)}</Swap></span></h3>
          <Rows className="panel overflow-hidden py-1">
            {names.map((m) => {
              const inside = <><Avatar name={m.name} same /><span className="min-w-0 flex-1 text-[17px] leading-snug font-semibold break-words"><span data-same="title">{m.name}</span></span></>
              const row = 'flex min-h-14 w-full items-center gap-3 px-4 py-2 text-start'
              // (There is something to open only for whoever may change it.)
              return <li key={m.id} data-row={m.id}>{manager ? <button type="button" onClick={() => show(m.id)} className={`press ${row}`}>{inside}<Icon icon={ArrowLeft01Icon} className="text-soft" /></button> : <div className={row}>{inside}</div>}</li>
            })}
          </Rows>
        </section>
      </Fold>
      {/* (A name of its own: the ממ״ש's card above goes by the same id, and React would leave a copy of it behind.) */}
      <PersonSheet key={`pane-${look}`} id={look} open={open === 'person'} onClose={() => setOpen(null)} />
      <AddPerson open={open === 'add'} onClose={() => setOpen(null)} />
      <Invite open={open === 'invite'} onClose={() => setOpen(null)} />
      <Give open={open === 'give'} onClose={() => setOpen(null)} />
      <Quiet ids={quiet} open={open === 'quiet'} onClose={() => setOpen(null)} />
      <Crews open={open === 'crews'} onClose={() => setOpen(null)} onEdit={edit} />
      <CrewForm key={crew.key} crew={crew.is} open={open === 'crew'} onClose={() => setOpen(null)} onSaved={() => setOpen('crews')} />
    </Rows>
  )
}
/** Asks before a name and the person who signed up become one. */
const oneOf = (was: Person, now: Person, run: () => void) => ({
  calm: true as const, title: 'לאחד לאדם אחד?', yes: 'איחוד', run,
  body: `כל מה שנרשם בשם "${was.name}" יעבור ל${now.name} שבאפליקציה. במקום ששניהם מולאו, יישאר מה שרשום אצל מי שבאפליקציה.`,
})
/** A row that opens one of the tools of whoever runs the team. */
const Tool = ({ row, icon, title, detail, onClick }: { row: string; icon: IconSvgElement; title: string; detail: string; onClick: () => void }) => (
  <div data-row={row} className="border-t border-line first:border-t-0">
    <button type="button" onClick={onClick} className="press flex min-h-14 w-full items-center gap-3 px-4 py-3 text-start">
      <Icon icon={icon} className="text-leaf" />
      <span className="min-w-0 flex-1 text-[17px] leading-snug font-semibold"><Swap>{title}</Swap></span>
      <span className="max-w-[40%] shrink-0 truncate text-[15px] text-soft">{detail}</span>
      <Icon icon={ArrowLeft01Icon} size={18} className="text-soft" />
    </button>
  </div>
)

/** Who gets no notifications: the app takes the group's place only once everyone does. */
function Quiet({ ids, open, onClose }: { ids: string[]; open: boolean; onClose: () => void }) {
  const { v, person } = useTeam()
  return (
    <Sheet open={open} onClose={onClose} title="בלי התראות" description="מי שכאן לא יודע על עדכון חדש עד שהאפליקציה נפתחת אצלו. ההודעה בווצאפ כבר כתובה, עם ההסבר איך מפעילים.">
      <Rows>
        {ids.map((id) => {
          const m = person(id)
          return m && <li key={id} data-row={id} className="flex min-h-14 items-center gap-2"><span className="min-w-0 flex-1 leading-snug font-medium break-words">{m.name}</span><Reach person={m} text={`היי ${m.name.split(' ')[0]}, כדי לקבל את העדכונים של ${v.team.name} צריך להפעיל התראות בממ״ש קל:\n1. פותחים את האפליקציה מהאייקון שבמסך הבית\n2. לוחצים על גלגל השיניים למעלה\n3. מפעילים "התראות בטלפון הזה"`} /></li>
        })}
        {!ids.length && <li data-row="none" className="py-2">לכולם יש התראות.</li>}
      </Rows>
    </Sheet>
  )
}

function PersonSheet({ id, open, onClose }: { id: string | null; open: boolean; onClose: () => void }) {
  const { v, manager, person, tryAct } = useTeam()
  const [text, setText] = useState('')
  const [part, setPart] = useState<'edit' | 'link' | 'join' | 'one' | null>(null)
  const ask = useConfirm()
  // Removing someone closes the sheet; it still needs their name while it leaves.
  const [last, setLast] = useState(person(id))
  const now = person(id)
  if (now && now !== last) setLast(now)
  const p = now ?? last
  if (!p) return null
  const me = p.id === v.me
  const canManage = manager && !me && !p.admin
  const remove = <button type="button" className="press flex min-h-12 w-full items-center justify-between gap-3 px-1 text-start text-[16px] font-medium text-alarm" onClick={() => { onClose(); ask({ title: `להסיר את ${p.name} מהצוות?`, body: 'גם הציונים והתוצאות בטבלאות יימחקו. משימות פתוחות יעברו לממ״ש.', yes: 'הסרה', run: () => void tryAct('member.remove', { id: p.id }) }) }}>הסרה מהצוות</button>
  /** What they answer for. */
  const give = (titles: Title[]) => (
    <Rows as="div" className="flex flex-wrap gap-2">
      {titles.map((n) => {
        const holder = v.naats[n.key], away = !holder && v.wide?.find((t) => t.key === n.key)?.holder, name = away ? `${away.name}, צוות ${away.team}` : holder && person(holder)?.name
        return <Chip key={n.key} data-row={n.key} on={holder === p.id} onClick={() => void tryAct('naat.assign', { key: n.key, id: holder === p.id ? null : p.id })}>{n.name}{name && holder !== p.id && <span className="text-[13px] opacity-65">({name})</span>}</Chip>
      })}
    </Rows>
  )
  const row = 'press flex min-h-12 w-full items-center justify-between gap-3 px-1 text-start text-[16px] font-medium'
  return (
    <>
      <Sheet open={open} onClose={onClose} title={<span className="flex items-center gap-3"><Avatar name={p.name} size={56} strong={v.mamash.id === p.id} same /><span className="min-w-0 text-[20px] leading-tight break-words"><span data-same="title">{p.name}</span></span></span>}>
        {!inApp(p) ? (
          <>
            <p className="text-[16px]">לא באפליקציה.{manager ? ' נכלל במבחנים, במשימות של כל הצוות, במצבה ובטבלאות, ואתם מסמנים במקומו.' : ''}</p>
            {manager && (
              <div className="border-t border-current/12 pt-1">
                <button type="button" className={row} onClick={() => { onClose(); setPart('join') }}>צירוף לאפליקציה<Icon icon={ArrowLeft01Icon} /></button>
                <button type="button" className={row} onClick={() => { onClose(); setPart('one') }}>איחוד עם מי שכבר נרשם<Icon icon={ArrowLeft01Icon} /></button>
                <button type="button" className={row} onClick={() => { onClose(); setPart('edit') }}>עריכת השם<Icon icon={ArrowLeft01Icon} /></button>
                {remove}
              </div>
            )}
          </>
        ) : <>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><p className="text-[16px]"><bdi dir="ltr" className="tabular-nums">{showPhone(p.phone)}</bdi></p><Titles id={p.id} /></div>
        {!me && (
          <>
            <TextArea label="הודעה מהירה" value={text} onChange={(e) => setText(e.target.value)} placeholder="אפשר גם להשאיר ריק ולפתוח את הצ׳אט" />
            <div className="flex gap-2.5">
              <a href={whatsapp(p.phone, text)} target="_blank" rel="noreferrer" className="press flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-green font-semibold text-on"><Icon icon={WhatsappIcon} />ווצאפ</a>
              <a href={`tel:+${p.phone}`} className="press flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-current/8 font-semibold"><Icon icon={Call02Icon} />שיחה</a>
            </div>
          </>
        )}
        {me && <button type="button" className={`${row} border-t border-current/12`} onClick={() => { onClose(); setPart('edit') }}>עריכת שם וטלפון<Icon icon={ArrowLeft01Icon} /></button>}
        {manager && (
          <More label="ניהול" className="border-t border-current/12 pt-1">
            <Group label="נע״ת" className="px-0.5 pt-1 pb-3">{give(teamTitles(v))}</Group>
            {v.leads && <Group label="נע״ת מסלולי, לכל הצוותים" className="px-0.5 pb-3">{give(v.wide)}</Group>}
            {canManage && (
              <div className="border-t border-current/12 pt-1">
                <button type="button" className={row} onClick={() => { onClose(); setPart('edit') }}>עריכת שם וטלפון<Icon icon={ArrowLeft01Icon} /></button>
                <button type="button" className={row} onClick={() => { onClose(); setPart('link') }}>שליחת קישור כניסה<Icon icon={ArrowLeft01Icon} /></button>
                <button type="button" className={`${row} text-alarm`} onClick={() => { onClose(); ask({ title: `לנתק את ${p.name} מהאפליקציה?`, body: 'כל הקישורים והטלפונים המחוברים בשם הזה יפסיקו לעבוד. אפשר לשלוח קישור חדש אחר כך.', yes: 'ניתוק', run: async () => { if (await tryAct('member.revoke', { id: p.id })) toast.success('הגישה נותקה') } }) }}>ניתוק מכשירים</button>
                {v.mamash.id !== p.id && remove}
              </div>
            )}
          </More>
        )}
        </>}
      </Sheet>
      <EditPerson person={p} open={part === 'edit' || part === 'join'} joins={part === 'join'} onClose={() => setPart(null)} onSaved={() => { if (part === 'join') setPart('link') }} />
      <One person={p} open={part === 'one'} onClose={() => setPart(null)} />
      <LinkSheet person={p} open={part === 'link'} onClose={() => setPart(null)} />
    </>
  )
}

/** `joins`: someone who is only a name gets a number, and with it a link into the app. */
export function EditPerson({ person, open, joins = false, onClose, onSaved }: { person: Person; open: boolean; joins?: boolean; onClose: () => void; onSaved?: () => void }) {
  const { act } = useTeam()
  // (What it was opened for stays while it closes.)
  const [as, setAs] = useState({ joins, only: !inApp(person) }), [was, setWas] = useState(open)
  if (was !== open) { setWas(open); if (open) setAs({ joins, only: !inApp(person) }) }
  return (
    <Sheet open={open} onClose={onClose} title={as.joins ? 'צירוף לאפליקציה' : as.only ? 'עריכת השם' : 'עריכת שם וטלפון'} description={as.joins ? 'אחרי זה שולחים קישור כניסה בווצאפ. כל מה שכבר נרשם נשאר.' : undefined}
      saveLabel={as.joins ? 'המשך' : undefined} save={(f) => act('member.update', { id: person.id, name: f.get('name'), phone: f.get('phone') ?? '' })} onSaved={onSaved}>
      <Input label="שם" name="name" defaultValue={person.name} required maxLength={40} />
      {(as.joins || !as.only) && <Input label="טלפון" name="phone" type="tel" dir="ltr" defaultValue={inApp(person) ? showPhone(person.phone) : ''} placeholder="050-1234567" required />}
    </Sheet>
  )
}

/** Which of those in the app the name is. */
function One({ person, open, onClose }: { person: Person; open: boolean; onClose: () => void }) {
  const { v, tryAct } = useTeam()
  const ask = useConfirm()
  return (
    <Sheet open={open} onClose={onClose} title={`מי זה ${person.name}?`} description="בוחרים את מי שנרשם לאפליקציה, והשניים הופכים לאדם אחד.">
      <div className="flex flex-wrap gap-2">
        {v.members.filter(inApp).map((m) => <Chip key={m.id} on={false} onClick={() => { onClose(); ask(oneOf(person, m, () => void tryAct('member.merge', { id: person.id, into: m.id }))) }}>{m.name}</Chip>)}
      </div>
    </Sheet>
  )
}

/** The names in what was written or pasted: one in a line, or between commas, with whatever a list puts before them. */
const namesIn = (words: string) => words.split(/[\n,;]+/).map((x) => x.replace(/^[\s\d.)(*•\-–—]+/, '').trim()).filter((x, i, all) => x && all.findIndex((y) => same(x, y)) === i)
function AddPerson({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { v, act, person } = useTeam()
  const [added, setAdded] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [only, setOnly] = useState(false), [words, setWords] = useState('')
  const [was, setWas] = useState(open)
  if (was !== open) { setWas(open); if (open) { setOnly(false); setWords('') } }
  const all = namesIn(words), had = all.filter((x) => v.members.some((m) => same(m.name, x))), fresh = all.filter((x) => !had.includes(x))
  const p = person(added)
  return (
    <>
      <Sheet open={open} onClose={onClose} title="הוספה לצוות" saveLabel="הוספה" done="בצוות" onSaved={(id) => { if (id && !only) { setAdded(id); setSending(true) } }}
        save={(f) => { if (only && all.length && !fresh.length) throw new Error('כולם כבר בצוות'); return act('member.add', only ? { names: fresh } : { name: f.get('name'), phone: f.get('phone') }) }}>
        <div data-row="how">
          <div role="group" aria-label="איך להוסיף" className="flex flex-wrap gap-2"><Chip on={!only} onClick={() => setOnly(false)}>לאפליקציה</Chip><Chip on={only} onClick={() => setOnly(true)}>רק שמות</Chip></div>
          <p className="px-1 pt-2.5 text-[15px] opacity-70"><Swap>{only ? 'למי שלא באפליקציה. השמות נכללים במבחנים, במשימות של כל הצוות, במצבה ובטבלאות, ואתם מסמנים במקומם.' : 'אחרי ההוספה שולחים קישור כניסה בווצאפ.'}</Swap></p>
        </div>
        {only ? (
          <div key="names" data-row="names">
            <TextArea label="שמות" value={words} onChange={(e) => setWords(e.target.value)} required placeholder={'כל שם בשורה.\nאפשר גם להדביק רשימה'} />
            <Fold open={all.length > 1 || had.length > 0}><p className="px-1 pt-2 text-[14px] opacity-70">{[fresh.length > 0 && (fresh.length === 1 ? 'שם אחד להוספה' : `${fresh.length} שמות להוספה`), had.length > 0 && `כבר בצוות: ${had.join(', ')}`].filter(Boolean).join('. ')}</p></Fold>
          </div>
        ) : (
          <div key="person" data-row="person" className="flex flex-col gap-4">
            <Input label="שם" name="name" required maxLength={40} />
            <Input label="טלפון" name="phone" type="tel" dir="ltr" placeholder="050-1234567" required />
          </div>
        )}
      </Sheet>
      {p && <LinkSheet key={p.id} person={p} open={sending} onClose={() => setSending(false)} />}
    </>
  )
}

const copyLink = async (link: string) => { try { await navigator.clipboard.writeText(link) } catch { throw new Error('ההעתקה לא הצליחה. אפשר ללחוץ לחיצה ארוכה על הקישור') } }
/** The link itself, sending it in WhatsApp and copying it. */
export function SendLink({ link, href }: { link: string; href: string }) {
  return (
    <div className="flex flex-col gap-3">
      <p dir="ltr" className="rounded-2xl bg-current/8 px-4 py-3 text-left text-[14px] break-all select-all">{link}</p>
      <a href={href} target="_blank" rel="noreferrer" className="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-green font-semibold text-on"><Icon icon={WhatsappIcon} />שליחה בווצאפ</a>
      <Do run={() => copyLink(link)} label="העתקת הקישור" done="הועתק" className="bg-current/8" />
    </div>
  )
}

/** One link for the whole team: whoever opens it signs up with a name, a phone and their נע״ת. */
export function Invite({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { v, api } = useTeam()
  const [invite, setInvite] = useState<{ link: string; until: number } | null>(null)
  const [error, setError] = useState('')
  const ask = useConfirm()
  useEffect(() => {
    if (!open) return
    let here = true
    setError('')
    api.invite().then((x) => { if (here) setInvite(x) }, (e) => { if (here) setError(messageOf(e)) })
    return () => { here = false }
  }, [open, api])
  const text = invite && `נרשמים לממ״ש קל, הלוז והמשימות של ${v.team.name}:\n${invite.link}\n\nפותחים, ממלאים שם וטלפון ובוחרים את הנע״ת שלכם. הקישור רק לאנשי הצוות.`
  const close = async () => { try { await api.inviteOff(); setInvite(null); toast.success('קישור ההרשמה נסגר') } catch (e) { toast.error(messageOf(e)) } }
  return (
    <>
      <Sheet open={open} onClose={onClose} title="הזמנת הצוות בקישור" description="כל מי שפותח את הקישור נרשם עם שם, טלפון והנע״ת שלו, ורואה את הלוז ואת הטלפונים של הצוות. שלחו אותו רק לקבוצה של הצוות.">
        <Fold open={!invite}><p role="status" className={error ? 'text-alarm' : 'opacity-70'}>{error || 'מכין קישור…'}</p></Fold>
        <Fold open={!!invite}>{invite && (
          <div className="flex flex-col gap-4">
            <SendLink link={invite.link} href={`https://wa.me/?text=${encodeURIComponent(text!)}`} />
            <p className="px-1 text-[14px] opacity-70">פתוח להרשמה עד {new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }).format(invite.until)}. תגיע אליך התראה על כל מי שנרשם.</p>
            <button type="button" className="press min-h-11 self-start rounded-full px-3 text-[15px] font-medium text-alarm" onClick={() => { onClose(); ask({ title: 'לסגור את ההרשמה?', body: 'הקישור ששלחתם יפסיק לעבוד. מי שכבר נרשם נשאר בצוות.', yes: 'סגירה', run: () => void close() }) }}>סגירת ההרשמה</button>
          </div>
        )}</Fold>
      </Sheet>
    </>
  )
}

function LinkSheet({ person, open, onClose }: { person: Person; open: boolean; onClose: () => void }) {
  const { v, api } = useTeam()
  const [link, setLink] = useState('')
  const [shown, setShown] = useState(false)
  const [was, setWas] = useState(open)
  if (was !== open) { setWas(open); if (open) { setLink(''); setShown(false) } } // every opening makes its own link
  const text = `היי ${person.name.split(' ')[0]}, זה הקישור האישי שלך לממ״ש קל, הלוז והמשימות של ${v.team.name}:\n${link}\n\nהקישור פותח את האפליקציה בשם שלך, אז לא להעביר אותו.`
  return (
    <Sheet open={open} onClose={onClose} title={`קישור כניסה: ${person.name}`} description="הקישור אישי. מי שפותח אותו נכנס בשם הזה, אז שלחו אותו רק לאדם עצמו.">
      <div>
        <Fold open={!shown}><Do run={async () => setLink(await api.link(person.id))} label="יצירת קישור" done="מוכן" onDone={() => setShown(true)} className="w-full bg-green text-on" /></Fold>
        <Fold open={shown}><SendLink link={link} href={whatsapp(person.phone, text)} /></Fold>
      </div>
    </Sheet>
  )
}

function Give({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { v, act, person } = useTeam()
  const [to, setTo] = useState<string | null>(null)
  const p = to === v.mamash.id ? undefined : person(to)
  const had = new Set(v.history.map((h) => h.id)), slide = useRef<HTMLDivElement>(null)
  return (
    <Sheet open={open} onClose={() => { onClose(); setTo(null) }} title="מי הממ״ש הבא?" description={v.mamash.id === v.me ? 'אחרי ההעברה הלוז והמשימות יהיו בניהול הממ״ש החדש. כל הצוות יקבל התראה.' : 'כל הצוות יקבל התראה.'}>
      <div className="flex flex-wrap gap-2">
        {v.members.filter((m) => m.id !== v.mamash.id && inApp(m)).map((m) => <Chip key={m.id} on={to === m.id} onClick={() => setTo(m.id)}>{m.name}{had.has(m.id) && <span className="text-[13px] opacity-65">(כבר היה)</span>}</Chip>)}
      </div>
      {/* The slide runs left to right, as the thumb of a phone's own slide does. */}
      <Fold open={!!p}><div ref={slide} dir="ltr" className="h-17 pt-1">
        {p && <GlassSlideToConfirm key={p.id} size="lg" className="w-full" fillClassName="bg-green text-on" pendingLabel="מעביר" successLabel="עבר" errorLabel="לא עבר, נסו שוב"
          onConfirm={async () => {
            await act('mamash.give', { id: p.id })
            // A ממ״ש changes once in a while: a wave goes out from the slide over the whole pane.
            if (slide.current) wave(slide.current.getBoundingClientRect(), slide.current.closest('.sheet'))
            setTimeout(() => { onClose(); setTo(null); toast.success(`הממ״ש החדש: ${p.name}`) }, 900)
          }}>
          {`החליקו להעברה אל ${p.name.split(' ')[0]}`}
        </GlassSlideToConfirm>}
      </div></Fold>
    </Sheet>
  )
}
