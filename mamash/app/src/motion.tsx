// How things move. What changes in place turns into the next thing, a press that worked is felt, and a pane
// grows out of what was pressed and goes back into it. Nothing here moves when a screen first comes up, and
// nothing moves for someone who asked their phone for less motion.
import { Component, createContext, createRef, useContext, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const EASE = 'cubic-bezier(.2,.8,.2,1)'
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const px = (n: number) => `${n}px`

/** A copy that only has to be looked at: with its pictures of glass and what is typed in it, and nothing that can be named or pressed. */
function still(el: HTMLElement) {
  const copy = el.cloneNode(true) as HTMLElement
  const pairs = <T extends Element>(what: string) => { const copies = copy.querySelectorAll<T>(what); return [...el.querySelectorAll<T>(what)].map((from, i) => [from, copies[i]!] as const) }
  for (const [from, to] of pairs<HTMLCanvasElement>('canvas')) if (from.width && from.height) to.getContext('2d')?.drawImage(from, 0, 0)
  for (const [from, to] of pairs<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select')) to.value = from.value
  for (const x of [copy, ...copy.querySelectorAll('*')]) for (const name of ['id', 'role', 'name', 'popover', 'data-row', 'data-ending-style', 'data-starting-style']) x.removeAttribute(name)
  copy.style.transition = 'none'
  return copy
}
/** A layer over everything, dialogs too, that no finger and no screen reader meets. */
function above(...inside: Element[]) {
  const layer = document.createElement('div')
  layer.className = 'above'
  layer.inert = true
  layer.ariaHidden = 'true'
  layer.dataset.glassSkip = ''
  layer.append(...inside)
  document.body.append(layer)
  try { layer.popover = 'manual'; layer.showPopover() } catch { /* an older phone: it is the last thing on the page */ }
  return layer
}

// ---------- What changes in place ----------

type SwapProps = { children?: ReactNode; /** What is shown now, when it is not plain words. */ id?: string; className?: string }
/** The old one blurs away where it stood, while the new one comes into focus. */
export class Swap extends Component<SwapProps> {
  box = createRef<HTMLSpanElement>()
  getSnapshotBeforeUpdate(was: SwapProps) {
    const name = (p: SwapProps) => p.id ?? String(p.children ?? '')
    const now = this.box.current?.firstElementChild as HTMLElement | undefined
    return now && name(was) !== name(this.props) && !calm() ? { old: still(now), at: now.getBoundingClientRect() } : null
  }
  componentDidUpdate(_: SwapProps, __: object, left: { old: HTMLElement; at: DOMRect } | null) {
    if (left) turn(this.box.current!, left.old, left.at)
  }
  render() { return <span ref={this.box} className={`swap ${this.props.className ?? ''}`}><span>{this.props.children}</span></span> }
}
function turn(box: HTMLElement, old: HTMLElement, at: DOMRect) {
  box.querySelectorAll(':scope > [data-ghost]').forEach((g) => g.remove())
  const now = box.firstElementChild as HTMLElement, around = box.getBoundingClientRect()
  const sharp = { opacity: 1, filter: 'blur(0px)', scale: 1 }, soft = (el: HTMLElement) => ({ opacity: 0, filter: 'blur(4px)', scale: el.textContent!.trim() ? 0.92 : 0.4 })
  if (at.width) {
    old.dataset.ghost = ''
    old.setAttribute('aria-hidden', 'true')
    Object.assign(old.style, { position: 'absolute', left: px(at.left - around.left), top: px(at.top - around.top), width: px(at.width), height: px(at.height), pointerEvents: 'none' })
    box.append(old)
    const out = old.animate([sharp, soft(old)], { duration: 170, easing: 'ease-in', fill: 'forwards' })
    out.onfinish = out.oncancel = () => old.remove()
  }
  now.animate([soft(now), sharp], { duration: 280, easing: EASE })
  draw(now)
}
/** A tick is written, as by hand. (It starts a hair before its beginning: a round end of nothing is still a dot.) */
const draw = (inside: Element) => inside.querySelectorAll('.tick path').forEach((line) => line.animate([{ strokeDasharray: '1 2', strokeDashoffset: 1.05 }, { strokeDasharray: '1 2', strokeDashoffset: 0 }], { duration: 300, delay: 90, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'backwards' }))
export const Tick = ({ size = 18 }: { size?: number }) => <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="tick shrink-0"><path pathLength={1} d="M5 14L8.5 17.5L19 6.5" /></svg>
/** Something small that comes in beside a word, and makes its own room. */
export const Side = ({ on, children }: { on: boolean; children: ReactNode }) => <span className="side" data-on={on} aria-hidden={!on}><span>{children}</span></span>

/**
 * What is written on a glass button. The glass starts a new label from nothing whenever it is given another one, so
 * it is always given the same one, and that one hears here what to show.
 */
const Face = createContext<SwapProps>({})
const Shown = () => <Swap {...useContext(Face)} />
export const InGlass = ({ shows, id, children }: { shows: ReactNode; id?: string; children: (face: ReactNode) => ReactNode }) => <Face.Provider value={{ children: shows, id }}>{children(<Shown />)}</Face.Provider>

// ---------- A press that worked ----------

/** One ring goes out from the button. */
export function ring(el: Element | null | undefined) {
  const at = el?.getBoundingClientRect()
  if (!el || !at?.width || calm()) return
  const round = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, at.height / 2), far = Math.min(13, at.height / 2)
  const line = document.createElement('span')
  line.style.cssText = 'position:absolute;border:2px solid var(--leaf)'
  const layer = above(line)
  const box = (out: number) => ({ left: px(at.left - out), top: px(at.top - out), width: px(at.width + 2 * out), height: px(at.height + 2 * out), borderRadius: px(round + out) })
  const go = line.animate([{ ...box(0), opacity: 0.75 }, { ...box(far), opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' })
  go.onfinish = go.oncancel = () => layer.remove()
}

// ---------- The same thing in two places ----------

const SPRING = 'cubic-bezier(.32,.72,0,1)'
const GROW = 440, SHRINK = 380

/** A menu starts back into its button the moment something in it is chosen. What it looked like is kept from before that. */
type Press = { el: HTMLElement; at: DOMRect; when: number; menu?: { el: HTMLElement; copy: HTMLElement; shape: Shape } }
/** What was pressed lately, the last one first. */
const presses: Press[] = []
/** Where the things that go on to the next screen were (`data-keep` names them), when it was pressed. */
let kept = { when: 0, seats: new Map<string, Seat>() }
for (const type of ['pointerdown', 'pointerup', 'click'] as const) addEventListener(type, (e) => {
  const button = (e.target as Element | null)?.closest?.<HTMLElement>('button, a, [role=menuitem]')
  if (!button) return
  const el = button.closest<HTMLElement>('[data-grows]') ?? button // (a small button of a block that itself becomes the pane)
  const again = presses[0]?.el === el, now = performance.now()
  // A finger gives a little to what it presses: where it was before that is where it is. (A key only clicks, and a finger may slide from a menu's button into the menu.)
  if (again && type !== 'pointerdown') presses[0]!.when = now
  else {
    if (again) presses.shift()
    const menu = button.closest<HTMLElement>('[data-glass-popup]')
    presses.unshift({ el, at: el.getBoundingClientRect(), when: now, menu: menu && !calm() ? { el: menu, copy: still(menu), shape: { ...shapeOf(menu, menu.getBoundingClientRect()), paint: colour('panel') } } : undefined })
    presses.length = Math.min(presses.length, 4)
  }
  if (type === 'click') kept = { when: now, seats: new Map([...document.querySelectorAll<HTMLElement>('[data-keep]')].map((x) => [x.dataset.keep!, seatOf(x)])) }
}, { capture: true, passive: true })

/** Where words begin, how large they are and on how many lines. Of a picture, its own box. */
type Seat = { right: number; middle: number; size: number; lines: number; width: number }
const isField = (x: Element): x is HTMLInputElement => x instanceof HTMLInputElement || x instanceof HTMLTextAreaElement
const isPicture = (x: Element) => !isField(x) && !!x.querySelector('svg') || x.hasAttribute('aria-hidden')
function seatOf(x: HTMLElement): Seat {
  const { fontSize, lineHeight, paddingRight } = getComputedStyle(x), whole = x.getBoundingClientRect()
  if (isPicture(x)) return { right: whole.right, middle: whole.top + whole.height / 2, size: whole.height, lines: 0, width: whole.width }
  if (isField(x)) return { right: whole.right - parseFloat(paddingRight), middle: whole.top + whole.height / 2, size: parseFloat(fontSize), lines: 1, width: whole.width - 2 * parseFloat(paddingRight) }
  const words = document.createRange()
  words.selectNodeContents(x)
  const { right, top, height, width } = words.getBoundingClientRect()
  return { right, middle: top + height / 2, size: parseFloat(fontSize), lines: Math.round(height / (parseFloat(lineHeight) || height || 1)), width }
}
/** One picture of it goes from the one place to the other. */
function carry(layer: HTMLElement, x: HTMLElement, from: Seat, to: Seat, timing: KeyframeAnimationOptions) {
  const own = seatOf(x), { color, fontSize, lineHeight, fontWeight, letterSpacing } = getComputedStyle(x)
  const one = still(x), wide = own.lines ? Math.ceil(own.width) + 1 : own.width
  Object.assign(one.style, { position: 'absolute', display: isPicture(x) ? '' : 'block', margin: '0', color, fontSize, lineHeight, fontWeight, letterSpacing, width: px(wide), left: px(to.right - wide), visibility: 'visible', transformOrigin: '100% 50%' })
  layer.append(one)
  one.style.top = px(to.middle - one.offsetHeight / 2)
  const at = (s: Seat) => ({ transform: `translate(${s.right - to.right}px, ${s.middle - to.middle}px) scale(${s.size / own.size})` })
  return one.animate([at(from), at(to)], timing)
}
/** For a screen that takes another's place: what the two share (`data-keep`) goes from where it was to where it is. */
export function useKept() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (performance.now() - kept.when > 500 || calm()) return
    const both = [...ref.current!.querySelectorAll<HTMLElement>('[data-keep]')].filter((x) => kept.seats.has(x.dataset.keep!))
    if (!both.length) return
    // The screen itself is on its way in. Where they will be is where they are without that.
    const screen = ref.current!.closest<HTMLElement>('.arrive')
    if (screen) screen.style.animation = 'none'
    const layer = above(), hidden = both.map((x) => [carry(layer, x, kept.seats.get(x.dataset.keep!)!, seatOf(x), { duration: GROW, easing: SPRING, fill: 'forwards' }), hide(x)] as const)
    if (screen) screen.style.animation = ''
    kept.when = 0
    const land = () => { hidden.forEach(([, h]) => h.cancel()); layer.remove() }
    hidden[0]![0].onfinish = land
    return land
  }, [])
  return ref
}

// ---------- A pane that grows out of what was pressed ----------

type Shape = { left: number; top: number; width: number; height: number; round: number; paint: string }
const seeThrough = (colour: string) => /^rgba\(.*, 0\)$|^transparent$|\/ 0\)$/.test(colour)
const colour = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`)
/** The colour something stands on: its own, or that of what is behind it. (A glass button keeps its own for its glass, and has none itself.) */
const paintOf = (el: Element): string => { const glass = el.matches('[data-glass-host]') && /(?:^|\s)bg-(green|tint)/.exec(el.className)?.[1]; if (glass) return colour(glass); for (let at: Element | null = el; at; at = at.parentElement) { const { backgroundColor } = getComputedStyle(at); if (!seeThrough(backgroundColor)) return backgroundColor } return 'var(--bg)' }
const shapeOf = (el: HTMLElement, { left, top, width, height }: { left: number; top: number; width: number; height: number }): Shape => ({ left, top, width, height, round: Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 16, height / 2), paint: paintOf(el) })
const boxOf = (s: Shape) => ({ left: px(s.left), top: px(s.top), width: px(s.width), height: px(s.height), borderRadius: px(s.round), backgroundColor: s.paint })
/** The shadow around a pane. It only comes and goes where the pane stands: one that grew along would be painted again on every step. */
function shadeOf(pane: HTMLElement, at: DOMRect) {
  const shade = document.createElement('div')
  const own = [...pane.children].map((x) => getComputedStyle(x).boxShadow).filter((x) => x !== 'none')
  Object.assign(shade.style, { position: 'absolute', left: px(at.left), top: px(at.top), width: px(at.width), height: px(at.height), borderRadius: '38px', boxShadow: own.join(', ') })
  return shade
}
/** Where it will be once the page, which stands back behind a pane, has come forward again. */
function placeOf(el: HTMLElement) {
  const at = el.getBoundingClientRect(), page = el.closest<HTMLElement>('.page'), around = page?.offsetParent
  if (!page || !around) return at
  const now = page.getBoundingClientRect(), then = around.getBoundingClientRect(), k = now.width / page.offsetWidth
  return { left: then.left + page.offsetLeft + (at.left - now.left) / k, top: then.top + page.offsetTop + (at.top - now.top) / k, width: at.width / k, height: at.height / k }
}
const hide = (el: HTMLElement) => el.animate({ opacity: [0, 0] }, { duration: 1e9, fill: 'both' })

const glassOf = (el: Element) => el.querySelector<HTMLElement>(':scope > canvas')
/** One of the two things in the box, at its own size, hung from the middle of the box's top. The glass of a pane or a menu is always as large as the box. */
function hang(copy: HTMLElement, { width, height }: { width: number; height: number }) {
  const part = document.createElement('div')
  part.className = 'part'
  copy.classList.remove('sheet')
  Object.assign(copy.style, { position: 'absolute', inset: 'auto', top: '0', left: '50%', width: px(width), height: px(height), maxWidth: 'none', maxHeight: 'none', margin: `0 0 0 ${-width / 2}px`, transform: 'none', scale: 'none', opacity: '1' })
  const glass = glassOf(copy)
  if (glass && !copy.matches('button')) {
    // (Its picture goes a little over the edge all around.)
    const of = (value: string, whole: number) => `${(100 * parseFloat(value)) / whole}%`, { left, top, width: w, height: h } = glass.style
    Object.assign(glass.style, { left: of(left, width), top: of(top, height), width: of(w, width), height: of(h, height), zIndex: 'auto' })
    part.append(glass)
  }
  part.append(copy)
  return part
}
type Part = { part: HTMLElement; shape: Shape }
/** What the row and the pane both have (`data-same`), a title or a face, stays one thing: it goes from the one to the other. */
function together(layer: HTMLElement, from: Part, to: Part, timing: KeyframeAnimationOptions) {
  const words = (x: HTMLElement) => (isField(x) ? x.value : x.textContent)!.trim()
  const seat = (x: HTMLElement, { part, shape }: Part) => {
    const s = seatOf(x), copy = part.lastElementChild as HTMLElement, at = copy.getBoundingClientRect()
    return { ...s, right: s.right - at.left + shape.left - (copy.offsetWidth - shape.width) / 2, middle: s.middle - at.top + shape.top }
  }
  const theirs = [...to.part.querySelectorAll<HTMLElement>('[data-same]')]
  for (const a of from.part.querySelectorAll<HTMLElement>('[data-same]')) {
    const b = theirs.find((x) => x.dataset.same === a.dataset.same && words(x) === words(a))
    if (!b || !words(b)) continue
    const start = seat(a, from), end = seat(b, to), long = (s: Seat) => s.width / s.size
    // A long name may take two lines in the one, or be cut in the other. Then they are not one thing to look at.
    const room = isField(a) ? long(start) - long(end) : isField(b) ? long(end) - long(start) : 0.03 * long(end) - Math.abs(long(end) - long(start))
    if (!start.width || !end.width || start.lines !== end.lines || room < 0) continue
    carry(layer, isField(b) ? a : b, start, end, timing)
    for (const x of [a, b]) if (isField(x)) x.style.color = 'transparent'; else x.style.visibility = 'hidden'
  }
}

type Pane = { homes: HTMLElement[]; /** The row of what its form has just added. */ row?: string; hidden?: Animation; opening?: { layer: HTMLElement; box: HTMLElement; stop: () => void }; leaving?: boolean }
const panes = new WeakMap<HTMLElement, Pane>()
/** What a form has added is on the page by the time the form closes: that is where it goes. */
export const landOn = (form: Element, row: string) => { const mine = panes.get(form.closest<HTMLElement>('.sheet')!); if (mine) mine.row = row }
/** The pane that has just closed, until its still has gone. Another one that opens at that very moment takes its place. */
let gone: { mine: Pane; when: number; shape: Shape; take: () => HTMLElement } | null = null

/** Goes inside a dialog. Without a press to come from, the dialog comes in by its own motion. */
export function Grows() {
  const here = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => grow(here.current!.closest<HTMLElement>('.sheet')!), [])
  return <span ref={here} hidden />
}
function grow(pane: HTMLElement) {
  const mine: Pane = { homes: [] }
  panes.set(pane, mine)
  let over = false, late = 0
  const show = (soft: boolean) => {
    if (over) return
    over = true
    clearTimeout(late)
    const layer = mine.opening?.layer
    mine.opening = undefined
    if (!layer) return
    pane.dataset.growing = 'grown'
    if (!soft) return layer.remove()
    const out = layer.animate({ opacity: [1, 0] }, { duration: 110 })
    out.onfinish = out.oncancel = () => layer.remove()
  }
  // By the next frame it is known whether another pane has just closed, and nothing has been shown yet.
  requestAnimationFrame(() => {
    if (over || mine.leaving) return
    const press = presses[0] && performance.now() - presses[0].when < 900 ? presses[0] : undefined
    const other = gone && performance.now() - gone.when < 500 && (!press || press.when < gone.when) ? gone : undefined
    let from: Shape, face: HTMLElement
    if (other) {
      // One pane turns into the other, and goes back to where the first came from.
      mine.homes = other.mine.homes
      if (calm()) return
      mine.hidden = other.mine.hidden
      other.mine.hidden = undefined
      from = other.shape
      face = other.take()
    } else if (press) {
      // From a menu it is the menu itself that turns into the pane, and what opened the menu is where the pane goes back to.
      const { el, at, menu } = press
      mine.homes = menu ? presses.slice(1, 2).map((p) => p.el) : [el]
      if (calm()) return
      from = menu?.shape ?? shapeOf(el, at)
      face = hang(menu?.copy ?? still(el), from)
      mine.hidden = hide(menu?.el ?? el)
    } else return
    const box = document.createElement('div')
    box.className = 'growing'
    Object.assign(box.style, boxOf(from))
    box.append(face)
    const layer = above(box)
    mine.opening = { layer, box, stop: () => { over = true; clearTimeout(late); layer.remove() } }
    pane.dataset.growing = 'yet'
    // Whatever happens to the motion, the pane itself is there.
    late = window.setTimeout(() => show(false), 1500)
    const start = () => {
      const at = pane.getBoundingClientRect()
      const to: Shape = { left: at.left, top: at.top, width: at.width, height: at.height, round: 38, paint: colour('panel') }
      const part = hang(still(pane), at), shade = shadeOf(pane, at)
      box.append(part)
      layer.prepend(shade)
      keepScroll(pane, part)
      const timing = { duration: GROW, easing: SPRING, fill: 'forwards' } as const
      together(layer, { part: face, shape: from }, { part, shape: to }, timing)
      // The glass of a button goes first: one its size in the middle of the box would be a second button.
      glassOf(face.lastElementChild!)?.animate({ opacity: [1, 0] }, { duration: 70, fill: 'forwards' })
      face.animate({ opacity: [1, 0] }, { duration: 110, fill: 'forwards' })
      part.animate({ opacity: [0, 1] }, { duration: 200, delay: 90, fill: 'both' })
      shade.animate({ opacity: [0, 1] }, { duration: 160, delay: GROW - 160, fill: 'both' })
      box.animate([boxOf(from), boxOf(to)], timing).onfinish = () => show(true)
    }
    // Its glass draws first. Until then the box stands over what was pressed, and looks the same.
    let tries = 0
    const look = () => { if (!over) { if (pane.dataset.glassReady !== undefined || ++tries > 5) start(); else requestAnimationFrame(look) } }
    requestAnimationFrame(look)
  })
  return () => { show(false); if (!mine.leaving) mine.hidden?.cancel() }
}
const SCROLLS = '.tidy-scroll, textarea'
const keepScroll = (from: HTMLElement, to: HTMLElement) => { const copies = to.querySelectorAll(SCROLLS); from.querySelectorAll(SCROLLS).forEach((x, i) => { if (x.scrollTop || x.scrollLeft) copies[i]!.scrollTo(x.scrollLeft, x.scrollTop) }) }

// Glass takes its size from the screen when it draws. What drew while the page stood back behind a pane is a little too
// small once the page has come forward again, so it is told to look once more.
addEventListener('transitionend', (e) => {
  const page = e.target as Element
  if (e.propertyName !== 'scale' || !page.matches('.page') || document.querySelector('.sheet[data-open]')) return
  for (const glass of page.querySelectorAll('[data-glass-host]')) glass.dispatchEvent(new Event('glass-measure'))
})

/**
 * The way out of a dialog. Live glass is drawn again on every step of its own motion, and a phone that is busy
 * drawing drops the few frames a closing has. So the dialog itself goes at once (`.sheet` in styles.css), and a still
 * of it, which costs little to move, goes back into what it came from. When that is no longer there it sinks and fades.
 * It stands beside the dialog. (A class, for the one moment in which the dialog is still where it was.)
 */
export class Leaves extends Component<{ open: boolean; inside: RefObject<HTMLElement | null> }> {
  getSnapshotBeforeUpdate(was: { open: boolean }) {
    const pane = was.open && !this.props.open && this.props.inside.current?.closest<HTMLElement>('.sheet')
    if (pane) leave(pane)
    return null
  }
  componentDidUpdate() { /* React asks for one beside a snapshot. */ }
  render() { return null }
}
function leave(pane: HTMLElement) {
  const mine: Pane = panes.get(pane) ?? { homes: [] }
  mine.leaving = true
  // Closed while it was still growing, it turns around from there.
  const grown = mine.opening?.box, at = pane.getBoundingClientRect(), now = (grown ?? pane).getBoundingClientRect()
  const from: Shape = { left: now.left, top: now.top, width: now.width, height: now.height, round: grown ? parseFloat(getComputedStyle(grown).borderTopLeftRadius) : 38, paint: colour('panel') }
  const part = hang(still(pane), at), shade = shadeOf(pane, at)
  const dim = document.createElement('div'), box = document.createElement('div'), layer = document.createElement('div')
  dim.className = 'dim'
  box.className = 'growing'
  Object.assign(box.style, boxOf(from))
  layer.className = 'over'
  layer.inert = true
  layer.ariaHidden = 'true'
  layer.dataset.glassSkip = ''
  layer.dataset.leaving = ''
  box.append(part)
  layer.append(dim, shade, box)
  document.body.append(layer)
  keepScroll(pane, part)
  mine.opening?.stop()
  mine.opening = undefined
  const me = (gone = { mine, when: performance.now(), shape: from, take: () => { box.remove(); return part } })
  const free = () => { mine.hidden?.cancel(); layer.remove(); if (gone === me) gone = null }
  dim.animate({ opacity: [1, 0] }, { duration: 300, easing: 'ease-in-out', fill: 'forwards' })
  shade.animate({ opacity: [grown ? 0 : 1, 0] }, { duration: 100, fill: 'forwards' })
  // Only by the next frame is it known whether another dialog has come in its place, and what is left on the page.
  requestAnimationFrame(() => {
    const quiet = calm()
    if (!quiet && document.querySelector('.sheet[data-open]')) { setTimeout(free, 400); return }
    const added = mine.row && document.querySelector<HTMLElement>(`.page [data-row="${CSS.escape(mine.row)}"]`)
    const home = quiet ? undefined : [...(added ? [added] : []), ...mine.homes].find((el) => {
      const p = placeOf(el), middle = p.top + p.height / 2
      return el.isConnected && !el.closest('[data-ghost]') && p.width > 0 && middle > 0 && middle < innerHeight && getComputedStyle(el).visibility !== 'hidden'
    })
    if (!home) {
      mine.hidden?.cancel()
      const out = box.animate(quiet ? { opacity: [1, 0] } : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.88) translateY(14px)' }], { duration: 300, easing: 'cubic-bezier(0.4,0,0.6,1)', fill: 'forwards' })
      out.onfinish = out.oncancel = free
      return
    }
    const to = shapeOf(home, placeOf(home)), face = hang(still(home), to), away = hide(home)
    box.append(face)
    const timing = { duration: SHRINK, easing: SPRING, fill: 'forwards' } as const
    together(layer, { part, shape: from }, { part: face, shape: to }, timing)
    part.animate({ opacity: [1, 0] }, { duration: 120, fill: 'forwards' })
    face.animate({ opacity: [0, 1] }, { duration: 200, delay: 100, fill: 'both' })
    glassOf(face.lastElementChild!)?.animate({ opacity: [0, 1] }, { duration: 160, delay: SHRINK - 160, fill: 'both' })
    const go = box.animate([boxOf(from), boxOf(to)], timing)
    go.onfinish = go.oncancel = () => { away.cancel(); free() }
  })
}
