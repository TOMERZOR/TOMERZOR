// What every screen shares: the team as this person sees it, and how to change it.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from '@/components/liquid-glass/glass-toast'
import { clock, isMamash, isManager, titlesOf, type Id, type NaatKey, type View } from '../../shared/core.ts'
import { emblemUrl, Offline, OFFLINE, Refused, type Backend } from './api'
import { guess, type Guess } from './guess'
import { mine } from './which'

type Team = {
  /** What the screen shows: the server's view, with the presses it has not answered yet. */
  v: View
  /** The server's view alone. */
  sure: View
  api: Backend
  online: boolean
  manager: boolean
  mamash: boolean
  /** Holds a link to the exams, and is not one of the team. */
  guest: boolean
  person(id: Id | null): View['members'][number] | undefined
  naatsOf(id: Id): NaatKey[]
  /** Runs an action. Throws with a message to show. */
  act(type: string, rest?: object): Promise<Id | undefined>
  /** The same, for presses with nowhere to show an error: it says it in a toast. */
  tryAct(type: string, rest?: object): Promise<boolean>
}
const Context = createContext<Team | null>(null)
export const useTeam = () => useContext(Context)!

const CACHE = mine('view')
export const SEEN = mine('seen'), TOKEN = mine('token')
/** What this phone was asked about notifications (alerts.tsx): that the icon has asked, and until when nobody asks. */
export const ASKED = mine('asked'), LATER = mine('later')
/** The team's name and picture, for the opening (index.html). */
const BADGE = mine('badge')
export const forget = () => { try { for (const key of [CACHE, BADGE, SEEN, ASKED, LATER, TOKEN]) localStorage.removeItem(key) } catch { /* private mode */ } }
/** The last view this phone saw, only if it belongs to the same link. */
const cached = (key: string): View | null => { try { const c = JSON.parse(localStorage.getItem(CACHE) ?? 'null'); return c?.key === key ? c.view : null } catch { return null } }

export const messageOf = (e: unknown) => (e instanceof Error && e.message ? e.message : 'משהו השתבש. נסו שוב')

export function TeamProvider({ api, onRefused, waiting, children }: { api: Backend; onRefused: (message: string) => void; waiting: (online: boolean, retry: () => Promise<void>) => ReactNode; children: ReactNode }) {
  const [sure, setSure] = useState<View | null>(() => api.guest?.first ?? (api.demo ? null : cached(api.key)))
  const [guesses, setGuesses] = useState<Guess[]>([])
  const v = useMemo(() => sure && guesses.reduce((now, run) => run(now), sure), [sure, guesses])
  const [online, setOnline] = useState(true)
  const order = useRef({ asked: 0, shown: 0 })
  const latest = useRef({ v, online })
  latest.current = { v, online }
  /** Presses that already show go to the server one after the other, so two quick ones never change places. */
  const line = useRef({ last: Promise.resolve(), broken: 0 })

  const show = useCallback((next: View, ticket: number) => {
    // An older answer that arrives late never replaces a newer one.
    if (ticket < order.current.shown) return
    order.current.shown = ticket
    setSure(next); setOnline(true)
    if (!api.demo && !api.guest) try { localStorage.setItem(TOKEN, api.key); localStorage.setItem(BADGE, JSON.stringify({ name: next.team.name, emblem: next.team.emblem && emblemUrl(next.team.emblem) })); localStorage.setItem(CACHE, JSON.stringify({ key: api.key, view: next })) } catch { /* full or private */ }
  }, [api])

  const refresh = useCallback(async () => {
    const ticket = ++order.current.asked
    try { show(await api.load(), ticket) } catch (e) {
      if (e instanceof Refused && e.status === 401) onRefused(e.message)
      else setOnline(false)
    }
  }, [api, show, onRefused])

  useEffect(() => {
    void refresh()
    const stop = api.watch(() => void refresh())
    const heard = (e: MessageEvent) => { if (e.data?.type === 'changed') void refresh() }
    const sw = api.demo ? undefined : navigator.serviceWorker
    sw?.addEventListener('message', heard)
    return () => { stop(); sw?.removeEventListener('message', heard) }
  }, [api, refresh])
  // Without a connection, keep trying quietly.
  useEffect(() => {
    if (online) return
    const id = setInterval(() => void refresh(), 10000)
    return () => clearInterval(id)
  }, [online, refresh])

  const act = useCallback(async (type: string, rest: object = {}) => {
    const { v, online } = latest.current
    // Without a connection nothing is promised: the press waits, as the line on top says.
    const run = v && online ? guess(v, type, rest) : null
    if (run) setGuesses((all) => [...all, run])
    const drop = () => { if (run) setGuesses((all) => all.filter((g) => g !== run)) }
    const { broken } = line.current
    const send = async () => {
      // The connection went while this one stood in line.
      if (run && line.current.broken !== broken) throw new Offline(OFFLINE)
      const ticket = ++order.current.asked
      return { ticket, ...(await api.act({ ...rest, type })) }
    }
    const sent = run ? line.current.last.then(send) : send()
    if (run) line.current.last = sent.then(() => {}, () => {})
    try {
      const { ticket, view, id } = await sent
      drop()
      // Something newer is already shown, maybe from before this press: what the press did is added to it, and it is asked for again.
      if (run && ticket < order.current.shown) { setSure((now) => now && run(now)); void refresh() } else if (view) show(view, ticket)
      return id
    } catch (e) {
      drop()
      if (e instanceof Offline) { if (run && line.current.broken === broken) line.current.broken++; setOnline(false) }
      if (e instanceof Refused && e.status === 401) onRefused(e.message)
      throw e
    }
  }, [api, show, refresh, onRefused])
  const tryAct = useCallback(async (type: string, rest?: object) => {
    // (The same words from a few presses at once are one message.)
    try { await act(type, rest); return true } catch (e) { const words = messageOf(e); toast.error(words, { id: words }); return false }
  }, [act])

  const value = useMemo<Team | null>(() => v && sure && {
    v, sure, api, online, act, tryAct,
    manager: isManager(v, v.me), mamash: isMamash(v, v.me), guest: !!api.guest,
    person: (id) => v.members.find((m) => m.id === id),
    naatsOf: (id) => titlesOf(v).filter((n) => v.naats[n.key] === id).map((n) => n.key),
  }, [v, sure, api, online, act, tryAct])
  if (!value) return waiting(online, refresh)
  return <Context.Provider value={value}>{children}</Context.Provider>
}

/** The clock in Israel, moving on at every full minute. */
export function useClock() {
  const [now, setNow] = useState(() => clock(Date.now()))
  useEffect(() => {
    let id = 0
    const tick = () => { setNow((old) => { const next = clock(Date.now()); return next.minutes === old.minutes && next.date === old.date ? old : next }); id = window.setTimeout(tick, 60050 - (Date.now() % 60000)) }
    const seen = () => { if (!document.hidden) { clearTimeout(id); tick() } }
    tick()
    document.addEventListener('visibilitychange', seen)
    return () => { clearTimeout(id); document.removeEventListener('visibilitychange', seen) }
  }, [])
  return now
}
