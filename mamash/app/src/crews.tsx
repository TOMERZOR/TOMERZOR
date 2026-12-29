// Groups of people who are chosen together again and again: made once, and then one press in every exam and task.
import { Add01Icon, ArrowLeft01Icon } from '@hugeicons/core-free-icons'
import { useState } from 'react'
import { runsCrew, type Crew, type Id } from '../../shared/core.ts'
import { Swap } from './motion'
import { Rows } from './settle'
import { useTeam } from './team'
import { Chip, Group, Icon, Input, Sheet, useConfirm } from './ui'

const countOf = (n: number) => (n === 1 ? 'אדם אחד' : `${n} אנשים`)

/** All of them. `onEdit`: opens one, or with null a new one. */
export function Crews({ open, onClose, onEdit }: { open: boolean; onClose: () => void; onEdit: (crew: Crew | null) => void }) {
  const { v, person } = useTeam()
  return (
    <Sheet open={open} onClose={onClose} title="קבוצות" description="כשפותחים מבחן או משימה, לחיצה על קבוצה בוחרת את כל מי שבה.">
      <Rows className="flex flex-col">
        {(v.crews ?? []).map((c) => {
          const inside = <span className="min-w-0 flex-1"><span className="block text-[17px] leading-snug font-semibold break-words">{c.name}<span className="font-normal opacity-70"> · {countOf(c.who.length)}</span></span><span className="block text-[14px] opacity-70">{c.who.map((id) => person(id)?.name).filter(Boolean).join(', ')}</span></span>
          const row = 'flex min-h-14 w-full items-center gap-3 px-1 py-2.5 text-start'
          // (One that somebody else made is there to be chosen, not to be changed.)
          return <li key={c.id} data-row={c.id} className="border-b border-current/12 last:border-b-0">{runsCrew(v, v.me, c) ? <button type="button" onClick={() => onEdit(c)} className={`press ${row}`}>{inside}<Icon icon={ArrowLeft01Icon} /></button> : <div className={row}>{inside}</div>}</li>
        })}
        {!v.crews?.length && <li data-row="none" className="py-2 text-[16px]">עוד אין קבוצות.</li>}
      </Rows>
      <button type="button" onClick={() => onEdit(null)} className="press flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-tint px-4 text-[16px] font-semibold text-leaf"><Icon icon={Add01Icon} />קבוצה חדשה</button>
    </Sheet>
  )
}

/** One of them: its name and who is in it. */
export function CrewForm({ crew, open, onClose, onSaved }: { crew: Crew | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const { v, act, tryAct } = useTeam()
  const ask = useConfirm()
  const [who, setWho] = useState<Id[]>(() => crew?.who ?? [])
  return (
    <Sheet open={open} onClose={onClose} title={crew ? 'עריכת קבוצה' : 'קבוצה חדשה'} description={crew ? 'השינוי תופס מעכשיו. מבחנים ומשימות שכבר נפתחו נשארים עם מי שנבחר להם.' : undefined}
      save={(f) => act(crew ? 'crew.update' : 'crew.add', { id: crew?.id, name: f.get('name'), who })} onSaved={onSaved}>
      <Input label="שם הקבוצה" name="name" defaultValue={crew?.name} required maxLength={30} placeholder="למשל: נהגים" />
      <Group label="מי בקבוצה">
        <div className="flex flex-wrap gap-2">
          {[...v.members].sort((a, b) => a.name.localeCompare(b.name, 'he')).map((m) => <Chip key={m.id} on={who.includes(m.id)} onClick={() => setWho(who.includes(m.id) ? who.filter((id) => id !== m.id) : [...who, m.id])}>{m.name}</Chip>)}
        </div>
        <p className="px-1 pt-2.5 text-[14px] opacity-70"><Swap>{!who.length ? 'עוד לא נבחר אף אחד' : who.length === 1 ? 'נבחר אדם אחד' : `נבחרו ${who.length} אנשים`}</Swap></p>
      </Group>
      {crew && <button type="button" onClick={() => { onClose(); ask({ title: `למחוק את הקבוצה "${crew.name}"?`, body: 'האנשים נשארים בצוות, ומבחנים ומשימות שכבר נפתחו לא משתנים.', yes: 'מחיקה', run: () => void tryAct('crew.delete', { id: crew.id }) }) }} className="press min-h-11 self-start px-1 text-[16px] font-medium text-alarm">מחיקת הקבוצה</button>}
    </Sheet>
  )
}
