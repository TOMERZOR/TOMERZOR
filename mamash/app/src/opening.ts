// The opening gives way to the app. How it looks and plays is on the page itself (index.html): it was there before this was.
import { calm, EASE, hide, wait } from './motion'
import { FIRST, mine } from './which'

const el = document.getElementById('opening')
let over = () => {}
/** The opening has gone, or there was none: from now on what the app shows is seen. */
export const cleared = new Promise<void>((done) => { over = done })

/** When the app was last in use. The opening is shorter for whoever comes back after a few minutes. */
const inUse = () => { try { localStorage.setItem(mine('opened'), String(Date.now())) } catch { /* private mode: all of it every time */ } }
document.addEventListener('visibilitychange', () => { if (document.hidden) inUse() })

let called = false
/** The first real screen stands underneath. */
export function opened() {
  if (called) return
  called = true
  inUse()
  void (el?.isConnected ? leave(el).catch(() => {}) : Promise.resolve()).then(() => { el?.remove(); over() })
}
// Whatever the app is still waiting for, by then it is better seen.
setTimeout(opened, 12_000)

const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
/** Where a picture is inside its box: whole, and in the middle. */
function drawn(x: Element) {
  const { left, top, width, height } = x.getBoundingClientRect(), picture = x instanceof HTMLImageElement && x.naturalWidth ? x : x.querySelector<HTMLImageElement>('img[data-here]')
  const ratio = picture ? picture.naturalWidth / picture.naturalHeight : FIRST ? 1013 / 308 : 292 / 310
  return { x: left + width / 2, y: top + height / 2, height: Math.min(height, width / ratio) }
}

const SOFT = 'cubic-bezier(.25,1,.5,1)'
async function leave(el: HTMLElement) {
  const pace = Number(el.dataset.pace), root = document.getElementById('root')!, part = (name: string) => el.querySelector<HTMLElement>(`.op-${name}`)!
  const enough = new Promise<void>((done) => { if (el.dataset.enough !== undefined) done(); else el.addEventListener('pointerdown', () => done(), { once: true }) })
  // What is still on its way gets there, and is looked at for a moment.
  const moves = el.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations === 1)
  await Promise.all(moves.map((a) => a.finished.catch(() => {})))
  if (moves.length && pace) await Promise.race([wait(380 * pace), enough])
  // What the screen underneath was still doing, nobody saw: it is done, and everything there is in its place.
  for (const a of root.getAnimations({ subtree: true })) if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish()
  await frames()
  if (calm()) { await el.animate({ opacity: [1, 0] }, { duration: 260, easing: 'ease-out', fill: 'forwards' }).finished; return }

  const emblem = part('emblem'), breath = part('breath')
  const home = [...root.querySelectorAll<HTMLElement>('.emblem')].find((x) => { const { top, bottom, width } = x.getBoundingClientRect(); return width && bottom > 0 && top < innerHeight })
  const from = drawn(emblem), to = home && drawn(home)

  // The screen comes in while the rest clears away. (Once it can be seen it can be pressed: not before, or the finger that ended the opening would press what is under it.)
  // (Whatever waits stands still as part of its own move: then the phone does all of it, however busy the page is by then.)
  document.querySelector('main')?.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 0, translate: '0 14px', offset: 180 / 740, easing: EASE }, { opacity: 1, translate: '0 0' }], { duration: 740 })
  for (const name of ['word', 'team', 'at', 'credit']) part(name).animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 6px' }], { duration: 320, easing: SOFT, fill: 'forwards' })
  const clear = part('page').animate([{ opacity: 1 }, { opacity: 1, offset: 0.2, easing: 'cubic-bezier(.4,0,.2,1)' }, { opacity: 0 }], { duration: 700, fill: 'forwards' }).finished
  setTimeout(() => { el.style.pointerEvents = 'none' }, 450)

  // The emblem goes to its own place on that screen. When it cannot be seen there, it only fades.
  if (!home || !to) { await Promise.all([clear, emblem.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.04)' }], { duration: 460, easing: SOFT, fill: 'forwards' }).finished]); return }
  const away = hide(home), timing = { duration: pace === 1 ? 780 : 620, easing: 'cubic-bezier(.5,0,.15,1)', fill: 'forwards' } as const
  const still = getComputedStyle(breath).transform
  breath.style.animation = 'none'
  breath.animate([{ transform: still }, { transform: 'none' }], timing)
  await emblem.animate([{ transform: 'none' }, { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.height / from.height})` }], timing).finished
  await clear
  away.cancel()
  await emblem.animate({ opacity: [1, 0] }, { duration: 120, fill: 'forwards' }).finished
}
