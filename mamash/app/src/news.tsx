// What is new for this person: updates that wait for their answer, which the server knows, and tasks not seen
// yet on this phone. Each is a small mark on its place until it is dealt with.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from '@/components/liquid-glass/glass-toast'
import { gradeOf, titlesOf, turnNow, type Id, type NaatKey, type SeenExam, type SeenTask, type Update, type View } from '../../shared/core.ts'
import { cleared } from './opening'
import { dueMemos } from './memos'
import { SEEN, useClock, useTeam } from './team'
import { worker } from './which'

/** An update and where it was written: a נע״ת, or with no key the ממ״ש's own. */
export type Item = Update & { key: NaatKey | null }
/** All of them, the newest first. (A view kept on the phone by an older version has none from the ממ״ש.) */
const everyUpdate = (v: View): Item[] => [
  ...(v.posts ?? []).map((p) => ({ ...p, key: null })),
  ...titlesOf(v).flatMap((n) => v.spaces[n.key].posts.map((p) => ({ ...p, key: n.key }))),
].sort((a, b) => b.at - a.at)

/** A grade given again, after it was put right or in מועד ב׳, is new again. */
export const toldKey = (e: SeenExam) => `${e.id}@${e.mine?.at}`
/** What somebody else gave out in the last two days, for the ממ״ש who may want to say so in the team's group. Given out again it is new again. */
export function gaveKey(e: SeenExam, me: Id) {
  const at = Math.max(0, ...Object.values(e.given ?? {}).flatMap((g) => (g.by !== me ? [g.at] : [])))
  return !e.skill && at > Date.now() - 2 * 864e5 ? `gave-${e.id}@${at}` : null
}
/** `gave`: exams with such a message that was not opened yet. `grades`: exams with a result this person was told and has not seen yet. `due`: what they asked to be reminded of, once its hour has come. */
type News = { fresh: SeenTask[]; see: (ids: Id[]) => void; updates: Item[]; waiting: Item[]; grades: SeenExam[]; gave: SeenExam[]; due: NonNullable<View['memos']> }
const Context = createContext<News>({ fresh: [], see: () => {}, updates: [], waiting: [], grades: [], gave: [], due: [] })
export const useNews = () => useContext(Context)

/** Runs with what has just been added to a list, not with what was there from the start. */
export function useAdded<T extends { id: Id }>(list: T[], run: (added: T[]) => void) {
  const told = useRef(new Set(list.map((x) => x.id)))
  useEffect(() => {
    const added = list.filter((x) => !told.current.has(x.id))
    told.current = new Set(list.map((x) => x.id))
    // With notifications on, the phone itself tells. Without them, the open app does.
    if (added.length && !('Notification' in window && Notification.permission === 'granted')) void cleared.then(() => run(added))
  }, [list])
}

export function NewsProvider({ children }: { children: ReactNode }) {
  const { v, sure, api, manager } = useTeam()
  // A task for the whole team is everyone's. What someone wrote is not news to them.
  const mine = useMemo(() => v.tasks.filter((t) => t.who.includes(v.me) || !t.who.length), [v])
  // (Nor is a grade to whoever gave it to themselves, or to anyone that they have done what is practical.)
  const told = useMemo(() => (v.exams ?? []).filter((e) => e.mine && !e.skill && e.mine.by !== v.me), [v])
  const [seen, setSeen] = useState<Id[]>(() => {
    if (!api.demo) try { const s = JSON.parse(localStorage.getItem(SEEN) ?? 'null'); if (s?.me === v.me && Array.isArray(s.ids)) return s.ids } catch { /* starts over */ }
    // The first time on this phone, what is already there is not new.
    return [...mine.map((t) => t.id), ...told.map(toldKey)]
  })
  const fresh = useMemo(() => mine.filter((t) => !t.done && t.by !== v.me && !seen.includes(t.id)), [mine, seen, v.me])
  const grades = useMemo(() => told.filter((e) => !seen.includes(toldKey(e))), [told, seen])
  const gave = useMemo(() => (manager ? (v.exams ?? []).filter((e) => { const key = gaveKey(e, v.me); return key && !seen.includes(key) }) : []), [v, manager, seen])
  const see = useCallback((ids: Id[]) => setSeen((old) => (ids.every((id) => old.includes(id)) ? old : [...new Set([...old, ...ids])])), [])

  // Only tasks still theirs are kept, so one that is taken away and given again is new again.
  useEffect(() => setSeen((old) => { const kept = old.filter((id) => sure.tasks.some((t) => t.id === id && (t.who.includes(sure.me) || !t.who.length)) || sure.exams?.some((e) => toldKey(e) === id || gaveKey(e, sure.me) === id)); return kept.length === old.length ? old : kept }), [sure])
  useEffect(() => {
    if (!api.demo) try { localStorage.setItem(SEEN, JSON.stringify({ me: v.me, ids: seen })) } catch { /* full or private */ }
  }, [api, v.me, seen])

  const updates = useMemo(() => everyUpdate(v), [v])
  const waiting = useMemo(() => updates.filter((p) => p.waits), [updates])
  // As in a chat: the number on the app's icon goes down, and the notification of what was answered goes away.
  useEffect(() => {
    if (api.demo) return
    if ('setAppBadge' in navigator) void navigator.setAppBadge(waiting.length).catch(() => {})
    const done = new Set([...updates.filter((p) => !p.waits).map((p) => `post-${p.id}`), ...(v.memos ?? []).filter((m) => m.done).map((m) => `memo-${m.id}`)])
    void worker().then((r) => r?.getNotifications?.()).then((list) => list?.forEach((n) => { if (done.has(n.tag)) n.close() })).catch(() => {})
  }, [api, updates, waiting.length, v.memos])

  useAdded(useMemo(() => updates.filter((p) => p.one && p.turn !== undefined && turnNow(p)?.id === v.me), [updates, v.me]), ([p]) => toast.info(`התור שלך: ${p!.text.split('\n')[0]!.slice(0, 60)}`))
  useAdded(useMemo(() => grades.map((e) => ({ id: toldKey(e), e })), [grades]), ([x]) => toast.info(`${x!.e.pass === null || typeof gradeOf(x!.e.mine) !== 'number' ? 'התוצאה שלך מוכנה' : 'הציון שלך מוכן'}: ${x!.e.title}`))
  useAdded(useMemo(() => gave.map((e) => ({ id: gaveKey(e, v.me)!, e })), [gave, v.me]), ([x]) => toast.info(`חולקו ${x!.e.pass === null ? 'תוצאות' : 'ציונים'}: ${x!.e.title}`))
  const clock = useClock()
  const due = useMemo(() => dueMemos(v), [v, clock])
  useAdded(due, ([m]) => toast.info(`לא לשכוח: ${m!.text.split('\n')[0]!.slice(0, 60)}`))
  useAdded(fresh, (now) => toast.info(now.length === 1 ? `משימה חדשה: ${now[0].title}` : `${now.length} משימות חדשות`))

  const value = useMemo(() => ({ fresh, see, updates, waiting, grades, gave, due }), [fresh, see, updates, waiting, grades, gave, due])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export const withNews = (label: string, on: boolean, what = 'יש משימה חדשה') => (on ? `${label}, ${what}` : label)
/** The mark itself, on the corner of whatever holds it. A tab says it with `aria-label` (`silent`): its glass redraws any text inside. */
export const Dot = ({ on, className = '', silent, what = 'יש משימה חדשה' }: { on: boolean; className?: string; silent?: boolean; what?: string }) => (
  <>
    <span aria-hidden className={`pointer-events-none absolute size-2.5 rounded-full bg-news transition-[scale,opacity] duration-300 ${on ? 'scale-100' : 'scale-0 opacity-0'} ${className}`} />
    {on && !silent && <span className="sr-only">, {what}</span>}
  </>
)
