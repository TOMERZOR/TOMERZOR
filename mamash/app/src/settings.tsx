import { useEffect, useState, type ReactNode } from 'react'
import { GlassButton } from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { toast } from '@/components/liquid-glass/glass-toast'
import { showPhone, weekOf } from '../../shared/core.ts'
import { EditPerson } from './people'
import { can, current, iPhone, standalone, turnOff, turnOn } from './push'
import { messageOf, useClock, useTeam } from './team'
import { Avatar, dayMonth, Fold, GREEN, Heading, Input, Sheet, Titles, useConfirm } from './ui'

const Card = ({ title, children }: { title: string; children: ReactNode }) => <section className="panel p-5"><h3 className="text-[19px] font-bold">{title}</h3>{children}</section>
function Toggle({ label, detail, on, set, disabled }: { label: string; detail?: string; on: boolean; set: (on: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 py-1.5">
      <span aria-hidden><span className="block text-[16px] font-medium">{label}</span>{detail && <span className="block text-[14px] text-soft">{detail}</span>}</span>
      <span className="hidden-label"><Switch label={label} checked={on} onChange={set} disabled={disabled} color={GREEN} /></span>
    </div>
  )
}

export function Settings({ onLeave }: { onLeave: () => void }) {
  const { v, api, manager, person, act } = useTeam()
  const { date: today } = useClock()
  const me = person(v.me)!
  const [edit, setEdit] = useState<'me' | 'course' | null>(null)
  const ask = useConfirm()
  return (
    <div className="flex flex-col gap-5">
      <Heading title="הגדרות" />
      <section className="panel flex items-center gap-4 p-5">
        <Avatar name={me.name} size={56} strong />
        <div className="min-w-0 flex-1">
          <p className="text-[19px] leading-tight font-bold break-words">{me.name}</p>
          <p className="text-[15px] text-soft"><bdi dir="ltr" className="tabular-nums">{showPhone(me.phone)}</bdi></p>
          <div className="mt-1"><Titles id={me.id} /></div>
        </div>
        <button type="button" onClick={() => setEdit('me')} className="press min-h-11 rounded-full bg-tint px-4 font-semibold text-leaf">עריכה</button>
      </section>
      <Notifications />
      {!standalone() && !api.demo && <HomeScreen />}
      {manager && (
        <Card title="הקורס">
          <p className="mt-1 text-[16px]">התחיל ב־{dayMonth(v.team.courseStart)}. עכשיו שבוע {weekOf(v.team, today)} מתוך {v.team.weeks}.</p>
          <button type="button" onClick={() => setEdit('course')} className="press mt-3 min-h-11 rounded-full bg-tint px-4 font-semibold text-leaf">שינוי תאריכים</button>
        </Card>
      )}
      <button type="button" className="press min-h-11 self-center rounded-full px-4 text-[16px] font-medium text-alarm"
        onClick={() => ask({ title: 'להתנתק בטלפון הזה?', body: 'כדי להיכנס שוב צריך את הקישור האישי שלך.', yes: 'התנתקות', run: async () => { await turnOff(api).catch(() => {}); onLeave() } })}>
        התנתקות
      </button>
      <EditPerson person={me} open={edit === 'me'} onClose={() => setEdit(null)} />
      <Sheet open={edit === 'course'} onClose={() => setEdit(null)} title="תאריכי הקורס" description="לפי התאריכים האלה נספרים השבועות בטבלאות המעקב." save={(f) => act('team.update', { courseStart: f.get('courseStart'), weeks: Number(f.get('weeks')) })}>
        <CourseFields start={v.team.courseStart} weeks={v.team.weeks} />
      </Sheet>
    </div>
  )
}
export const CourseFields = ({ start, weeks }: { start: string; weeks: number }) => (
  <>
    <Input label="היום הראשון של הקורס" name="courseStart" type="date" defaultValue={start} required />
    <Input label="כמה שבועות" name="weeks" type="number" inputMode="numeric" min={1} max={52} defaultValue={weeks} required />
  </>
)

function Notifications() {
  const { v, api, person, tryAct } = useTeam()
  const prefs = person(v.me)!.prefs!
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const able = api.demo ? 'demo' : can()
  useEffect(() => { if (!api.demo) void current().then((sub) => setOn(!!sub)).catch(() => {}) }, [api])
  const flip = async (next: boolean) => {
    setBusy(true); setOn(next)
    try {
      if (next) { await turnOn(api); toast.success('ההתראות פועלות') } else await turnOff(api)
    } catch (e) { setOn(!next); toast.error(messageOf(e)) } finally { setBusy(false) }
  }
  const test = async () => { try { await api.push('test', {}); toast.success('נשלחה התראה לבדיקה') } catch (e) { toast.error(messageOf(e)) } }
  return (
    <Card title="התראות לטלפון">
      {able === 'demo' && <p className="mt-1 text-[16px] text-soft">בהדגמה אין התראות. הן פועלות באפליקציה עצמה.</p>}
      {able === 'install' && <p className="mt-1 text-[16px] text-soft">באייפון התראות עובדות רק מאפליקציה שנמצאת במסך הבית. ההסבר נמצא ממש כאן למטה.</p>}
      {able === 'no' && <p className="mt-1 text-[16px] text-soft">הדפדפן הזה לא תומך בהתראות. באנדרואיד מומלץ Chrome, ובאייפון צריך iOS 16.4 ומעלה.</p>}
      {able === 'yes' && (
        <div className="mt-2">
          <Toggle label="התראות בטלפון הזה" detail="העדכונים של הממ״ש מגיעים תמיד" on={on} set={flip} disabled={busy} />
          <Fold open={on}>
            <div className="border-t border-line pt-1">
              <Toggle label="שינויים בלוז" on={prefs.schedule} set={(x) => void tryAct('prefs.set', { schedule: x })} />
              <Toggle label="משימות חדשות" on={prefs.tasks} set={(x) => void tryAct('prefs.set', { tasks: x })} />
              <Toggle label="עדכונים מהנע״תים" on={prefs.posts} set={(x) => void tryAct('prefs.set', { posts: x })} />
              <GlassButton size="lg" material="tinted" className="mt-3 w-full bg-tint text-leaf" onClick={test}>שליחת התראה לבדיקה</GlassButton>
            </div>
          </Fold>
        </div>
      )}
    </Card>
  )
}

function HomeScreen() {
  const { api } = useTeam()
  const [code, setCode] = useState('')
  const make = async () => { try { setCode(await api.pairCode()) } catch (e) { toast.error(messageOf(e)) } }
  const steps = iPhone()
    ? ['פותחים את הדף הזה ב־Safari', 'לוחצים על כפתור השיתוף', 'בוחרים "הוספה למסך הבית"', 'פותחים את ממ״ש קל מהאייקון ומפעילים בו התראות']
    : ['פותחים את תפריט הדפדפן', 'בוחרים "הוספה למסך הבית" או "התקנת האפליקציה"', 'פותחים את ממ״ש קל מהאייקון']
  return (
    <Card title="הוספה למסך הבית">
      <ol className="mt-2 flex flex-col gap-2 text-[16px]">
        {steps.map((s, i) => <li key={s} className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-tint text-[14px] font-semibold text-leaf">{i + 1}</span><span className="pt-0.5">{s}</span></li>)}
      </ol>
      {iPhone() && (
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-[15px] text-soft">אם האייקון מבקש להיכנס מחדש, מקלידים בו קוד חד־פעמי:</p>
          {code ? <p className="arrive mt-2 text-[32px] font-bold tracking-widest tabular-nums"><bdi dir="ltr" className="swap">{code.slice(0, 3)} {code.slice(3)}</bdi><span className="block text-[14px] font-normal tracking-normal text-soft">בתוקף ל־10 דקות</span></p>
            : <button type="button" onClick={make} className="press mt-3 min-h-11 rounded-full bg-tint px-4 font-semibold text-leaf">הצגת קוד</button>}
        </div>
      )}
    </Card>
  )
}
