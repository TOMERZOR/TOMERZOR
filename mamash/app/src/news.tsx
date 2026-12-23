// Tasks this person has not seen yet: a small mark on their area until it is opened.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from '@/components/liquid-glass/glass-toast'
import type { Id, Task } from '../../shared/core.ts'
import { SEEN, useTeam } from './team'

type News = { fresh: Task[]; see: (ids: Id[]) => void }
const Context = createContext<News>({ fresh: [], see: () => {} })
export const useNews = () => useContext(Context)

export function NewsProvider({ children }: { children: ReactNode }) {
  const { v, api } = useTeam()
  // A task for the whole team is everyone's. What someone wrote is not news to them.
  const mine = useMemo(() => v.tasks.filter((t) => t.who.includes(v.me) || !t.who.length), [v])
  const [seen, setSeen] = useState<Id[]>(() => {
    if (!api.demo) try { const s = JSON.parse(localStorage.getItem(SEEN) ?? 'null'); if (s?.me === v.me && Array.isArray(s.ids)) return s.ids } catch { /* starts over */ }
    // The first time on this phone, what is already there is not new.
    return mine.map((t) => t.id)
  })
  const fresh = useMemo(() => mine.filter((t) => !t.done && t.by !== v.me && !seen.includes(t.id)), [mine, seen, v.me])
  const see = useCallback((ids: Id[]) => setSeen((old) => (ids.every((id) => old.includes(id)) ? old : [...new Set([...old, ...ids])])), [])

  // Only tasks still theirs are kept, so one that is taken away and given again is new again.
  useEffect(() => setSeen((old) => { const kept = old.filter((id) => mine.some((t) => t.id === id)); return kept.length === old.length ? old : kept }), [mine])
  useEffect(() => {
    if (!api.demo) try { localStorage.setItem(SEEN, JSON.stringify({ me: v.me, ids: seen })) } catch { /* full or private */ }
  }, [api, v.me, seen])

  // With notifications on, the phone itself tells. Without them, the open app does.
  const told = useRef(new Set(fresh.map((t) => t.id)))
  useEffect(() => {
    const now = fresh.filter((t) => !told.current.has(t.id))
    told.current = new Set(fresh.map((t) => t.id))
    if (!now.length) return
    if (!('Notification' in window && Notification.permission === 'granted')) toast.info(now.length === 1 ? `משימה חדשה: ${now[0].title}` : `${now.length} משימות חדשות`)
  }, [fresh])

  const value = useMemo(() => ({ fresh, see }), [fresh, see])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export const withNews = (label: string, on: boolean) => (on ? `${label}, יש משימה חדשה` : label)
/** The mark itself, on the corner of whatever holds it. A tab says it with `aria-label` (`silent`): its glass redraws any text inside. */
export const Dot = ({ on, className = '', silent }: { on: boolean; className?: string; silent?: boolean }) => (
  <>
    <span aria-hidden className={`pointer-events-none absolute size-2.5 rounded-full bg-news transition-[scale,opacity] duration-300 ${on ? 'scale-100' : 'scale-0 opacity-0'} ${className}`} />
    {on && !silent && <span className="sr-only">, יש משימה חדשה</span>}
  </>
)
