// A screen of its own. What is not a tab (the updates behind the bell, the team, a נע״ת's space, the settings) opens
// over everything, the bottom bar too, and one goes back out of it: by the arrow at its top, by the phone's own way
// back, or by drawing it aside with a finger. The tab it was opened from stays under it as it was.
import { ArrowRight01Icon } from '@hugeicons/core-free-icons'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { GlassButton } from '@/components/liquid-glass'
import { followGlass } from '@/components/liquid-glass/glass-layer'
import { above, atRest, calm, drop, EASE, GLASS_BUTTON, GROW, hide, pressed, px, SHRINK, SPRING, still, unheard } from './motion'
import { iPhone } from './push'
import { Icon } from './ui'

// ---------- Who asked for the way out ----------

/** `own`: the arrow or a finger here asked for it. `edge`: the last touch began at the side of the glass. */
const way = { own: false, edge: false, silent: false }
const EDGE = 28
// An iPhone has a swipe of its own from the side of the screen. It draws the page aside itself while the finger is on
// it, so what was left is out of sight by the time the page hears of it, and must not be seen leaving a second time.
addEventListener('touchstart', (e) => { const x = e.touches[0]?.clientX ?? 99; way.edge = x < EDGE || x > innerWidth - EDGE }, { capture: true, passive: true })
addEventListener('click', () => { way.edge = false }, { capture: true, passive: true })
/** Before the way back is asked of the phone from here. */
export const asked = () => { way.own = true }
/** When the phone says that one went back. */
export function wentBack() {
  way.silent = !way.own && way.edge && iPhone()
  way.own = way.edge = false
}

// ---------- One thing turns into another ----------

type Timing = { duration: number; easing: string }
const seen = (x: Element) => { const at = x.getBoundingClientRect(); return x.isConnected && at.width > 0 && at.bottom > 0 && at.top < innerHeight && at.right > 0 && at.left < innerWidth }
/**
 * What was pressed becomes the arrow that leads back, and the arrow becomes it again: both are drawn along the whole
 * way from the one's place to the other's, the first going out of focus as the second comes into it. `end` cuts it short.
 * `ride`: the second goes the way itself, and no picture of it: it is new, and its glass is only now being drawn (a
 * picture would have none, and the glass would be seen to come at the end). It stands on something that begins this
 * far to the side and comes to its place in the same time.
 */
function turn(from: HTMLElement, to: HTMLElement, timing: Timing, ride?: number) {
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), live = ride !== undefined
  const one = look(from), two = live ? to : look(to), layer = above(...(live ? [one] : [one, two]))
  // (`inset`: one that is placed by its other side on its own screen is placed from the left here.)
  const put = (x: HTMLElement, at: DOMRect) => Object.assign(x.style, { position: 'absolute', inset: 'auto', left: px(at.left), top: px(at.top), width: px(at.width), height: px(at.height), margin: '0', transformOrigin: '0 0', visibility: 'visible' })
  put(one, a)
  if (!live) put(two, b)
  letUp(from, one)
  const at = (place: DOMRect, own: DOMRect, aside = 0) => `translate(${place.left - own.left - aside}px, ${place.top - own.top}px) scale(${place.width / own.width}, ${place.height / own.height})`
  // Along the way as a thing that is thrown goes; the one face clears into the other evenly, so that it is seen to.
  const along = { ...timing, fill: 'both' } as const, evenly = { duration: timing.duration, fill: 'both' } as const
  const moves = [
    two.animate({ transform: [at(a, b, ride), 'none'], transformOrigin: ['0 0', '0 0'] }, along),
    one.animate({ transform: ['none', at(b, a)] }, along),
    one.animate([{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(4px)', offset: 0.55 }, { opacity: 0, filter: 'blur(4px)' }], evenly),
    two.animate([{ opacity: 0, filter: 'blur(4px)' }, { opacity: 0, filter: 'blur(4px)', offset: 0.15 }, { opacity: 1, filter: 'blur(0px)', offset: 0.7 }, { opacity: 1, filter: 'blur(0px)' }], evenly),
  ]
  // (Neither is seen where it stands meanwhile, nor a picture that stands in for its glass: see `tend`.)
  const hidden = [from, ...(live ? [] : [to]), ...stillsIn(from), ...stillsIn(to)].map(hide)
  let over = false
  const end = () => { if (over) return; over = true; hidden.forEach((h) => h.cancel()); if (live) { moves[0]!.cancel(); moves[3]!.cancel() } drop(layer) }
  moves[0]!.onfinish = end
  return { end, moves }
}
/** A screen that has just been made costs the phone a frame or two. What moves waits for those, and then moves evenly. */
function afterFirstFrame(moves: Animation[]) {
  for (const move of moves) move.pause()
  requestAnimationFrame(() => requestAnimationFrame(() => { for (const move of moves) if (move.playState === 'paused') move.play() }))
}

// ---------- What a screen covers ----------

/**
 * The glass of two buttons that stand near each other melts into one body, whatever lies between them (the kit's rule):
 * a button of a screen melts into one of the tab under it that happens to stand in the same place, at rest and as the
 * screen goes by. So whatever has a screen over it has none of its glass buttons in the window meanwhile: each stands
 * far out of it, and a picture of it stands in its place.
 */
const BUTTON = GLASS_BUTTON
/** `off`: how far out of its place it stands (px), held there by `away`. `due`: on its way back (see `thaw`). */
type Kept = { root: HTMLElement; picture: HTMLElement; off: number; away: Animation | null; veil: Animation | null; due: number }
const kept = new Map<HTMLElement, Kept>()
const buttons = (within: HTMLElement) => [...(within.matches(BUTTON) ? [within] : []), ...within.querySelectorAll<HTMLElement>(BUTTON)].filter((x) => !x.closest('.stills'))
const pictures = (x: HTMLElement) => [...x.querySelectorAll('canvas')]
/** The pictures that stand in for glass in it. */
const stillsIn = (el: HTMLElement) => buttons(el).flatMap((host) => kept.get(host)?.picture ?? [])
/**
 * A copy of it to look at. Glass that a picture stands in for looks as in that picture (its own is not drawn out of the
 * window), and glass under a finger as it did before the finger: lit, it would fly and stand lit.
 */
function look(el: HTMLElement) {
  const copy = still(el), copies = buttons(copy)
  buttons(el).forEach((host, i) => {
    const old = kept.get(host)?.picture ?? atRest(host), to = copies[i]
    if (!old || !to) return
    // (Under a finger it is also a little larger, and what is in it bends with it.)
    to.style.scale = old.style.scale
    to.style.setProperty('--glass-bend', old.style.getPropertyValue('--glass-bend'))
    const was = pictures(old)
    pictures(to).forEach((canvas, n) => {
      const from = was[n]
      if (!from?.width) return
      canvas.width = from.width
      canvas.height = from.height
      canvas.getContext('2d')?.drawImage(from, 0, 0)
    })
  })
  return copy
}
/**
 * What is under a finger is lit and a little larger, and a copy of it is as it is at rest (`look`): put in its place, it
 * would be seen to jump from the one to the other. So over the copy lies how the thing is seen right now, and clears
 * away: it lets go of the finger there as it would in its own place.
 */
function letUp(el: HTMLElement, copy: HTMLElement) {
  if (!buttons(el).some((host) => atRest(host, 1500))) return
  const lit = still(el)
  Object.assign(lit.style, { position: 'absolute', inset: '0', margin: '0', translate: 'none' })
  copy.append(lit)
  lit.animate({ opacity: [1, 0] }, { duration: 220, easing: 'ease-out', fill: 'both' }).onfinish = () => drop(lit)
}
/** Pictures stand on what scrolls with the thing itself; that of a screen's arrow, which does not scroll, on that screen. */
function stillsOn(host: HTMLElement, root: HTMLElement) {
  const on = (host.closest('.page')?.firstElementChild as HTMLElement | null) ?? root
  let layer = on.querySelector<HTMLElement>(':scope > .stills')
  if (!layer) on.append((layer = unheard('stills')))
  return layer
}
/** The picture goes where the thing itself would stand. */
function place(host: HTMLElement, { picture, off }: Kept) {
  const at = host.getBoundingClientRect(), on = picture.parentElement!.getBoundingClientRect(), wide = host.offsetWidth, high = host.offsetHeight
  Object.assign(picture.style, { left: px(at.left + at.width / 2 - wide / 2 - on.left), top: px(at.top - off + at.height / 2 - high / 2 - on.top), width: px(wide), height: px(high) })
}
function freeze(root: HTMLElement) {
  for (const host of buttons(root)) {
    let k = kept.get(host)
    if (k ? !k.due : !seen(host)) continue
    if (k) {
      // (One on its way back keeps the picture it has: its own glass may not be drawn again yet.)
      clearTimeout(k.due)
      k.veil?.cancel()
      Object.assign(k, { root, off: 0, veil: null, due: 0 })
    } else {
      const picture = look(host)
      letUp(host, picture)
      picture.style.translate = 'none'
      stillsOn(host, root).append(picture)
      kept.set(host, (k = { root, picture, off: 0, away: null, veil: null, due: 0 }))
    }
    place(host, k)
    k.off = -(innerHeight * 2 + 400)
    k.away = host.animate({ translate: [`0 ${k.off}px`, `0 ${k.off}px`] }, { duration: 1e9, fill: 'both' })
  }
}
/** Whether its glass is drawn as in the picture of it, and it is the size it is at rest. */
let small: CanvasRenderingContext2D | null = null
function alike(host: HTMLElement, picture: HTMLElement) {
  if (Math.abs(Number(host.style.scale || 1) - 1) > 0.004) return false
  small ??= Object.assign(document.createElement('canvas'), { width: 16, height: 8 }).getContext('2d', { willReadFrequently: true })
  if (!small) return true
  const there = pictures(picture)
  return pictures(host).every((canvas, n) => {
    const other = there[n]
    if (!canvas.width || !other?.width) return true
    // (Each made small, side by side: how far apart they are, one colour with another.)
    small!.clearRect(0, 0, 16, 8)
    small!.drawImage(canvas, 0, 0, 8, 8)
    small!.drawImage(other, 8, 0, 8, 8)
    const dots = small!.getImageData(0, 0, 16, 8).data
    let apart = 0
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) for (let c = 0; c < 4; c++) apart += Math.abs(dots[(y * 16 + x) * 4 + c]! - dots[(y * 16 + x + 8) * 4 + c]!)
    return apart / 256 < 8
  })
}
function letGo(host: HTMLElement) {
  const k = kept.get(host)
  if (!k) return
  clearTimeout(k.due)
  k.away?.cancel()
  k.veil?.cancel()
  k.picture.remove()
  for (const picture of pictures(k.picture)) picture.width = 0
  kept.delete(host)
}
function thaw(root: HTMLElement) {
  for (const [host, k] of kept) {
    if (k.root !== root || k.due) continue
    k.away?.cancel()
    k.off = 0
    // Its glass is drawn again some frames after it is back in the window, and more on a phone. Until then it is as it
    // was last drawn, which may be lit under a finger: its picture stays in its place until the two look alike.
    k.veil = hide(host)
    k.due = window.setTimeout(() => letGo(host), 900)
    const watch = (frames: number) => requestAnimationFrame(() => {
      if (kept.get(host) !== k || !k.due) return
      if (frames > 2 && alike(host, k.picture)) letGo(host)
      else watch(frames + 1)
    })
    watch(0)
  }
}
/** When a screen comes, goes, or is about to move: who has a screen over it now, and where its things stand. `gone`: one that is being taken away. */
function tend(gone?: Element) {
  for (const [host, k] of kept) if (!host.isConnected || !k.picture.isConnected) letGo(host)
  const bodies = [...document.querySelectorAll('.screen')].filter((x) => x !== gone).map((x) => x.querySelector<HTMLElement>(':scope > .screen-body'))
  const all = [document.querySelector<HTMLElement>('.shell > .page'), ...bodies].filter((x) => !!x) as HTMLElement[]
  all.forEach((root, i) => (i < all.length - 1 ? freeze(root) : thaw(root)))
  for (const [host, k] of kept) if (!k.due) place(host, k)
}
/**
 * At rest a screen covers all that is under it, and that is taken out of the window whole (`data-under`, styles.css):
 * nothing of it is drawn for no one to see. It is back before that screen moves.
 */
function cover() {
  let under = false
  for (const screen of [...document.querySelectorAll('.screen')].reverse()) {
    screen.toggleAttribute('data-under', under)
    under ||= screen.hasAttribute('data-rest')
  }
  document.querySelector('.shell')?.toggleAttribute('data-under', under)
}

// ---------- The screens ----------

export type Shown = { id: string; back: string; show: ReactNode }
/** What goes sideways under a finger itself keeps the finger. */
const OWN = 'input, textarea, select, [contenteditable], [role=slider], [data-slot=segmented-control], .weeks'
function sideways(on: Element, within: Element) {
  for (let at: Element | null = on; at && at !== within; at = at.parentElement) {
    if (at.scrollWidth > at.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(at).overflowX)) return true
  }
  return false
}

/**
 * `list`: the screens that are open, one over another, the last one in front. One that is left stays until it is out
 * of sight. `lost`: one that can no longer be drawn at all (a נע״ת that was deleted), and goes at once.
 */
export function Screens({ list, lost, onBack }: { list: Shown[]; lost: (id: string) => boolean; onBack: () => void }) {
  const all = useRef<Shown[]>([]), born = useRef(true)
  const [, again] = useState(0)
  useEffect(() => { born.current = false }, [])
  const open = new Map(list.map((x) => [x.id, x]))
  // In the order they came: what comes now is in front, and what is left stays where it was among them.
  all.current = [...all.current.filter((x) => open.has(x.id) || !lost(x.id)).map((x) => open.get(x.id) ?? x), ...list.filter((x) => !all.current.some((y) => y.id === x.id))]
  return all.current.map((x, i) => (
    <Screen key={x.id} back={x.back} open={open.has(x.id)} first={born.current} onBack={onBack}
      // One that another took the place of is not seen going: the new one comes over it.
      covered={all.current.slice(i + 1).some((y) => open.has(y.id))}
      onGone={() => { all.current = all.current.filter((y) => y.id !== x.id); again((n) => n + 1) }}>
      {x.show}
    </Screen>
  ))
}

function Screen({ back, open, first, covered, onBack, onGone, children }: { back: string; open: boolean; first: boolean; covered: boolean; onBack: () => void; onGone: () => void; children: ReactNode }) {
  const whole = useRef<HTMLElement>(null), body = useRef<HTMLDivElement>(null), veil = useRef<HTMLDivElement>(null), arrow = useRef<HTMLSpanElement>(null), page = useRef<HTMLDivElement>(null), edge = useRef<HTMLDivElement>(null)
  /** What was pressed for it: the arrow came out of that, and goes back into it. */
  const from = useRef<HTMLElement | null>(null)
  const flight = useRef<(() => void) | null>(null)
  /** `out`: on its way out. `moved`: out of sight. `held`: a finger has it. */
  const at = useRef({ open, out: false, moved: false, covered, held: false })
  at.current.open = open
  at.current.covered = covered
  const calls = useRef({ onBack, onGone })
  calls.current = { onBack, onGone }

  /** At rest it covers all that is under it (see `cover`). `stir`: before it moves. */
  const stir = () => { whole.current?.removeAttribute('data-rest'); cover(); tend() }
  const rest = () => { const now = at.current; if (!now.open || now.out || now.held) return; whole.current?.setAttribute('data-rest', ''); cover() }
  const gone = () => { if (!at.current.out) return; at.current.moved = true; if (!at.current.open) calls.current.onGone() }
  /** `to`: the side it leaves by. From where it stands now: a finger may have drawn it part of the way. */
  const leave = (to = -1, finger = false) => {
    const el = body.current!, shade = veil.current!, now = at.current
    if (now.out) return
    now.out = true
    el.inert = true
    stir()
    flight.current?.()
    const silent = way.silent
    way.silent = false
    if (silent) return gone()
    if (now.covered) return void setTimeout(gone, calm() ? 0 : GROW)
    const wide = el.offsetWidth, x = new DOMMatrix(getComputedStyle(el).transform).m41
    // (For someone who asked for less motion it stays where the finger left it, and clears away.)
    if (calm()) return void (el.animate({ opacity: [1, 0] }, { duration: 140, fill: 'forwards' }).onfinish = gone)
    followGlass(el)
    // (What is left of the way takes that much of the time, and a finger that threw it is not kept waiting.)
    const timing = { duration: Math.max(180, SHRINK * Math.abs(to * wide - x) / wide), easing: finger ? EASE : SPRING }
    const source = from.current
    if (source && seen(source) && seen(arrow.current!)) flight.current = turn(arrow.current!, source, timing).end
    el.getAnimations().forEach((a) => a.cancel())
    shade.getAnimations().forEach((a) => a.cancel())
    shade.animate({ opacity: [1 - Math.abs(x) / wide, 0] }, { ...timing, fill: 'forwards' })
    el.animate({ transform: [`translateX(${x}px)`, `translateX(${to * wide}px)`] }, { ...timing, fill: 'forwards' }).onfinish = gone
    el.style.transform = shade.style.opacity = ''
  }
  /** Asked for again before it was out of sight: it turns round where it is. */
  const comeBack = () => {
    const el = body.current!, shade = veil.current!, now = at.current
    const wide = el.offsetWidth, x = new DOMMatrix(getComputedStyle(el).transform).m41, dim = getComputedStyle(shade).opacity
    flight.current?.()
    for (const a of [...el.getAnimations(), ...shade.getAnimations()]) a.cancel()
    now.out = now.moved = false
    el.inert = false
    el.style.transform = shade.style.opacity = ''
    if (calm() || !wide) return rest()
    const timing = { duration: GROW, easing: SPRING }
    followGlass(el)
    el.animate({ transform: [`translateX(${x}px)`, 'translateX(0)'] }, timing).onfinish = rest
    shade.animate({ opacity: [dim, '1'] }, timing)
  }

  // It comes in from the side that the arrow points away from. (One that was open when the app came up is simply there.)
  useLayoutEffect(() => {
    const el = body.current!
    tend()
    if (first) return rest()
    if (calm()) { const clear = el.animate({ opacity: [0, 1] }, { duration: 160, easing: 'ease-out' }); clear.onfinish = rest; return () => clear.cancel() }
    const timing = { duration: GROW, easing: SPRING }
    // (A slow phone takes a while to make the screen that was asked for.)
    const press = pressed(1200), source = press?.querySelector<HTMLElement>('[data-morph]') ?? press?.closest<HTMLElement>('[data-morph]')
    // Only what stands in the arrow's own row becomes the arrow (the bell). From farther down the page it would cross
    // the whole screen to get there, and be seen to come from below for no reason: there the arrow comes with its screen.
    const beside = (x: HTMLElement) => Math.abs(x.getBoundingClientRect().top - arrow.current!.getBoundingClientRect().top) < arrow.current!.offsetHeight
    const morph = source && seen(source) && beside(source) ? turn(source, arrow.current!, timing, -el.offsetWidth) : null
    if (morph) { from.current = source!; flight.current = morph.end }
    followGlass(el)
    // The buttons in the arrow's row stand where they will be while their screen slides in under them, and clear in
    // there, as the buttons of a bar do. One at the far edge of the screen would come into the window last, its glass
    // would be drawn only after that, and it would be seen to jump in when the screen is already there.
    // (Not the arrow: it is at the edge that comes first, or is on its way from the bell.)
    const bar = buttons(el).filter((x) => beside(x) && !arrow.current!.contains(x))
    const stay = bar.map((x) => x.animate({ transform: [`translateX(${el.offsetWidth}px)`, 'translateX(0)'] }, timing))
    const moves = [el.animate({ transform: ['translateX(-100%)', 'translateX(0)'] }, timing), veil.current!.animate({ opacity: [0, 1] }, timing), ...stay]
    moves[0]!.onfinish = rest
    afterFirstFrame([...moves, ...(morph?.moves ?? [])])
    return () => { morph?.end(); for (const move of moves) move.cancel() }
  }, [])
  const was = useRef(open)
  useLayoutEffect(() => {
    if (open === was.current) return
    was.current = open
    if (open) comeBack()
    else if (!at.current.out) leave()
    else if (at.current.moved) calls.current.onGone()
  }, [open])
  // (Once it is gone, what it covered is not covered by it.)
  useEffect(() => { const me = whole.current!; return () => { cover(); tend(me) } }, [])

  // What scrolls up under the arrow clears away into the top of the screen: the further it has gone, the more.
  useEffect(() => {
    const box = page.current!
    const look = () => { edge.current!.style.opacity = String(Math.min(1, box.scrollTop / 48)) }
    box.addEventListener('scroll', look, { passive: true })
    return () => box.removeEventListener('scroll', look)
  }, [])

  // A finger draws it aside, and it goes with the finger. Let go past a third of the way, or thrown, it leaves.
  useEffect(() => {
    const el = body.current!, shade = veil.current!
    let start: { x: number; y: number } | null = null, held = false, dx = 0
    /** Where the finger was in the last tenth of a second: how fast it went when it let go. */
    let trail: { x: number; t: number }[] = []
    const down = (e: TouchEvent) => {
      start = null
      held = false
      if (e.touches.length !== 1 || at.current.out || !at.current.open) return
      const on = e.target as Element
      if (on.closest(OWN) || sideways(on, el)) return
      // (From the very side of the glass an iPhone draws the page aside itself: two hands on it would pull it twice.)
      if (way.edge && iPhone()) return
      start = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY }
    }
    const move = (e: TouchEvent) => {
      if (!start) return
      const t = e.touches[0]!
      if (!held) {
        const x = Math.abs(t.clientX - start.x), y = Math.abs(t.clientY - start.y)
        if (x < 10 && y < 10) return
        // (Up or down it is the page that scrolls, for as long as this finger is on it.)
        if (x < y * 1.6) { start = null; return }
        held = at.current.held = true
        start.x = t.clientX
        trail = []
        stir()
        flight.current?.()
        el.getAnimations().forEach((a) => a.finish())
        shade.getAnimations().forEach((a) => a.finish())
        followGlass(el)
      }
      if (e.cancelable) e.preventDefault()
      dx = t.clientX - start.x
      const now = performance.now()
      trail = [...trail.filter((p) => now - p.t < 120), { x: t.clientX, t: now }]
      el.style.transform = `translateX(${dx}px)`
      shade.style.opacity = String(1 - Math.abs(dx) / el.offsetWidth)
    }
    const up = (e: TouchEvent) => {
      if (!start || !held) { start = null; return }
      start = null
      held = at.current.held = false
      const first = trail[0], last = trail[trail.length - 1]
      const speed = first && last && last.t > first.t && performance.now() - last.t < 80 ? (last.x - first.x) / (last.t - first.t) : 0
      const wide = el.offsetWidth, thrown = Math.abs(speed) > 0.4 && Math.sign(speed) === Math.sign(dx) && Math.abs(dx) > 24
      if (e.type === 'touchend' && (Math.abs(dx) > wide / 3 || thrown)) {
        leave(Math.sign(dx), true)
        calls.current.onBack()
        return
      }
      const x = dx
      el.style.transform = shade.style.opacity = ''
      if (calm() || !x) return rest()
      const timing = { duration: 320, easing: SPRING }
      el.animate({ transform: [`translateX(${x}px)`, 'translateX(0)'] }, timing).onfinish = rest
      shade.animate({ opacity: [1 - Math.abs(x) / wide, 1] }, timing)
    }
    el.addEventListener('touchstart', down, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', up)
    el.addEventListener('touchcancel', up)
    return () => { el.removeEventListener('touchstart', down); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', up); el.removeEventListener('touchcancel', up) }
  }, [])

  return (
    <section ref={whole} className="screen" data-open={open ? '' : undefined}>
      <div ref={veil} aria-hidden className="screen-veil" />
      <div ref={body} className="screen-body">
        <span ref={arrow} className="screen-back">
          <GlassButton size="lg" className="w-12 !bg-panel !px-0 shadow-[0_4px_18px_rgb(0_0_0/0.12)] ring-1 ring-line" aria-label={back} icon={<Icon icon={ArrowRight01Icon} />} onClick={() => calls.current.onBack()} />
        </span>
        <div ref={edge} aria-hidden className="screen-edge" />
        <div ref={page} className="page">
          {/* (As on a tab: a hair taller than the screen, so a short one bounces too, and the light of the glass is cut at the screen.) */}
          <div className="relative flex min-h-[calc(100%+1px)] flex-col overflow-x-clip">
            <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-[calc(var(--top)+12px)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
              <main className="flex-1">{children}</main>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
