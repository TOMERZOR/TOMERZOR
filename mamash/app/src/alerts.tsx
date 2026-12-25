// Asking for notifications. Without them the app cannot take the group's place, so whoever opens it from the icon for
// the first time is asked by a pane. Whoever said not now is asked again after a few days, by a card on the first screen.
import { Calendar03Icon, CheckListIcon, Megaphone01Icon, Notification01Icon } from '@hugeicons/core-free-icons'
import { useEffect, useRef, useState } from 'react'
import { busy } from './fresh'
import { cleared } from './opening'
import { can, current, standalone, turnOn } from './push'
import { ASKED, LATER, useTeam } from './team'
import { Icon, Sheet } from './ui'

const saved = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
/** Answered. The card waits a few days, and the icon's pane does not come back. (On Android the browser shares its memory with the icon, and an answer there is not the icon's.) */
export const answered = () => { try { localStorage.setItem(LATER, String(Date.now() + 3 * 86_400_000)); if (standalone()) localStorage.setItem(ASKED, '1') } catch { /* private mode: asks next time */ } }
/** The app has just changed over to a new version, maybe under someone's eyes. */
const changedOver = () => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload'

/** Whether this phone gets notifications, and who asks when it does not: the pane (`first`) or the card. */
export function useNudge() {
  const { api, online } = useTeam()
  const [need, setNeed] = useState<'first' | 'on' | 'install' | null>(null)
  const [open, setOpen] = useState(false)
  const since = useRef(Infinity)
  useEffect(() => {
    if (api.demo) return
    let here = true
    const able = can()
    const first = able === 'yes' && standalone() && !saved(ASKED) && Notification.permission !== 'denied' && !changedOver()
    if (!first && Number(saved(LATER)) > Date.now()) return
    if (able === 'install') setNeed('install')
    if (able === 'yes') void current().then((sub) => { if (here && !sub) setNeed(first ? 'first' : 'on') }, () => {})
    return () => { here = false }
  }, [api])
  // The first screen is seen for a moment, and then the pane comes: never under a finger, over another pane or while writing.
  useEffect(() => {
    if (need !== 'first' || !online) return
    let timer = 0, here = true
    const soon = () => { clearTimeout(timer); timer = window.setTimeout(() => { if (!busy()) setOpen(true) }, 1000) }
    const heard = ['pointerdown', 'pointerup', 'keydown', 'scroll'] as const
    void cleared.then(() => {
      if (!here) return
      soon()
      for (const type of heard) window.addEventListener(type, soon, { passive: true, capture: true })
    })
    return () => { here = false; clearTimeout(timer); for (const type of heard) window.removeEventListener(type, soon, { capture: true }) }
  }, [need, online])
  // It counts from when the pane is seen: its first few frames, in which the glass is drawn, may take a busy phone a while.
  useEffect(() => {
    if (!open) return
    let frames = 4, id = 0
    const next = () => { if (frames--) id = requestAnimationFrame(next); else since.current = performance.now() }
    next()
    return () => cancelAnimationFrame(id)
  }, [open])
  return {
    need, open,
    on: async () => { await turnOn(api); since.current = 0 },
    done: () => setNeed(null),
    // A finger that was already on its way when the pane came up has not answered it.
    later: () => { if (open && performance.now() - since.current < 800) return; answered(); setOpen(false); setNeed(null) },
  }
}

const TOLD = [[Megaphone01Icon, 'עדכונים מהממ״ש ומהנע״תים'], [Calendar03Icon, 'שינויים בלוז'], [CheckListIcon, 'משימות חדשות']] as const
/** The phone itself asks only once, so before that it is said what for. */
export const AskAlerts = ({ nudge }: { nudge: ReturnType<typeof useNudge> }) => (
  <Sheet open={nudge.open} onClose={nudge.later} description="ככה מקבלים מיד, גם כשהאפליקציה סגורה:" save={nudge.on} saveLabel="הפעלה" done="פועלות" closeLabel="לא עכשיו"
    title={<span className="flex items-center gap-3"><span className="grid size-14 shrink-0 place-items-center rounded-full brand"><Icon icon={Notification01Icon} size={28} className="bell" /></span><span className="text-[20px] leading-tight">להפעיל התראות?</span></span>}>
    <ul className="flex flex-col gap-3 text-[17px] font-medium">
      {TOLD.map(([icon, what]) => <li key={what} className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-tint text-leaf"><Icon icon={icon} /></span>{what}</li>)}
    </ul>
    <p className="text-[15px] opacity-70">אחרי הלחיצה הטלפון מבקש אישור, ומאשרים.</p>
  </Sheet>
)
