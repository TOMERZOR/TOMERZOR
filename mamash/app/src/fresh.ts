// A new version of the app comes by itself: no closing, no new icon, no code. The service worker fetches it in
// the background, and the page changes over in a quiet moment, at the place where the person was.

import { thePage } from './motion'
import { mine as own } from './which'

const PLACE = own('place')
const QUIET = 10_000 // this long without a touch
const BACK = 45_000, SOON = 1_200 // just after coming back to it, a short pause is enough

/** What someone has begun to write and would lose. While there is any, the app waits. */
export const unsaved = new Set<string>()

/** A pane or a menu is open, a field is being written in, or the app is only just opening. */
export const busy = () => !!document.querySelector('#opening, .sheet, [data-leaving], [data-glass-popup][data-open]') || !!document.activeElement?.matches('input, textarea, select')

let touched = Date.now(), returned = Date.now()
const quiet = () => {
  if (Date.now() - touched < (Date.now() - returned < BACK ? SOON : QUIET) || unsaved.size || busy()) return false
  return ![...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([type=checkbox], [type=radio]), textarea')].some((el) => el.value !== el.defaultValue)
}

let place: object | null = null
export const keepPlace = (now: object) => { place = now }
/** Where the person was when the app changed over, once. */
export function lastPlace<T>(): T | null {
  try { const saved = sessionStorage.getItem(PLACE); sessionStorage.removeItem(PLACE); return saved ? JSON.parse(saved) : null } catch { return null }
}
function change() {
  try { if (place) sessionStorage.setItem(PLACE, JSON.stringify({ ...place, top: thePage()?.scrollTop })) } catch { /* private mode: opens at the schedule */ }
  location.reload()
}

export function keepFresh() {
  if (!('serviceWorker' in navigator)) return
  const sw = navigator.serviceWorker
  let first = !sw.controller // the very first visit is already the newest version
  let waiting = false
  const now = () => { if (waiting && navigator.onLine && quiet()) { waiting = false; change() } }
  const mine = document.querySelector('script[type=module][src]')?.getAttribute('src') ?? ''
  sw.addEventListener('controllerchange', async () => {
    if (first) { first = false; return }
    // Opened just now, the page may already be the new one. (The question mark passes over every saved copy.)
    const page = await fetch(`./?v=${Date.now()}`, { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : ''), () => '')
    if (page.includes('type="module"') && !page.includes(mine)) { waiting = true; now() }
  })
  void sw.register('./sw.js').then((r) => {
    const look = () => { if (!document.hidden && navigator.onLine) void r.update().catch(() => {}) }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) returned = Date.now(); look(); if (!document.hidden) now() })
    window.addEventListener('online', look)
    setInterval(look, 10 * 60_000)
  }).catch(() => {})
  for (const type of ['pointerdown', 'keydown', 'scroll'] as const) window.addEventListener(type, () => { touched = Date.now() }, { passive: true, capture: true })
  setInterval(now, 1000)
  // A part of the old version that is no longer on the site: only the new version can go on.
  window.addEventListener('vite:preloadError', () => { if (!unsaved.size) change() })
}
