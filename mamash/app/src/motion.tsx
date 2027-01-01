// How things move. What changes in place turns into the next thing, a press that worked is felt, and a pane
// grows out of what was pressed and goes back into it. Nothing here moves when a screen first comes up, and
// nothing moves for someone who asked their phone for less motion.
import { Component, createContext, createRef, useContext, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { colour } from './which'

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const EASE = 'cubic-bezier(.2,.8,.2,1)'
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const px = (n: number) => `${n}px`
export function div(name = '', ...inside: Element[]) {
  const box = document.createElement('div')
  box.className = name
  box.append(...inside)
  return box
}

let stills = 0
/** A copy that only has to be looked at: with its pictures of glass and what is typed in it, and nothing that can be named or pressed. */
export function still(el: HTMLElement) {
  const copy = el.cloneNode(true) as HTMLElement
  const all = <T extends Element>(x: HTMLElement, what: string) => [...(x.matches(what) ? [x as Element as T] : []), ...x.querySelectorAll<T>(what)]
  const pairs = <T extends Element>(what: string) => { const copies = all<T>(copy, what); return all<T>(el, what).map((from, i) => [from, copies[i]!] as const) }
  for (const [from, to] of pairs<HTMLCanvasElement>('canvas')) if (from.width && from.height) to.getContext('2d')?.drawImage(from, 0, 0)
  for (const [from, to] of pairs<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select')) to.value = from.value
  copy.querySelectorAll('[data-ghost]').forEach((x) => x.remove())
  // (What a drawing refers to within itself has a new name in the copy: the drawing it was taken from may go.)
  const parts = [...copy.querySelectorAll('svg [id]')].map((x) => x.id), mine = `-still${++stills}`
  for (const x of parts.length ? copy.querySelectorAll('svg, svg *') : []) for (const a of x.attributes) for (const id of parts) if (a.value === (a.name === 'id' ? id : `url(#${id})`)) a.value = a.value.replace(id, id + mine)
  for (const x of [copy, ...copy.querySelectorAll('*')]) for (const name of ['id', 'role', 'name', 'required', 'popover', 'data-row', 'data-backed', 'data-opening', 'data-loose', 'data-ending-style', 'data-starting-style']) if (name !== 'id' || !x.id.endsWith(mine)) x.removeAttribute(name)
  copy.style.transition = 'none'
  return copy
}
/** Takes copies off the page and lets go of their pictures at once. (An older iPhone keeps them until it has no room for more, and then draws nothing.) */
export const drop = (layer: Element) => { layer.remove(); for (const picture of layer.querySelectorAll('canvas')) picture.width = 0 }
/** Something to look at that no finger and no screen reader meets, and that no glass pictures. */
export function unheard(name: string, ...inside: Element[]) {
  const layer = div(name, ...inside)
  layer.inert = true
  layer.ariaHidden = 'true'
  layer.dataset.glassSkip = ''
  return layer
}
/** A layer of that kind over everything, dialogs too. */
export function above(...inside: Element[]) {
  const layer = unheard('above', ...inside)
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
    const box = this.box.current, now = box?.firstElementChild as HTMLElement | undefined
    if (!now || name(was) === name(this.props) || calm()) return null
    return { old: still(now), at: now.getBoundingClientRect(), look: lookAt(now), going: [...box!.querySelectorAll<HTMLElement>(':scope > [data-ghost]')].map((x) => [x, x.getBoundingClientRect()] as const) }
  }
  componentDidUpdate(_: SwapProps, __: object, left: Left | null) {
    // (What it stands in may itself be on its way by then: see settle.tsx.)
    if (left) queueMicrotask(() => { if (this.box.current) turn(this.box.current, left) })
  }
  render() { return <span ref={this.box} className={`swap ${this.props.className ?? ''}`}><span>{this.props.children}</span></span> }
}
/** How it is seen just now: it may have been coming in itself. */
const lookAt = (el: Element) => { const { opacity, filter, scale } = getComputedStyle(el); return { opacity: Number(opacity), filter: filter === 'none' ? 'blur(0px)' : filter, scale: parseFloat(scale) || 1 } }
type Left = { old: HTMLElement; at: DOMRect; look: ReturnType<typeof lookAt>; /** Older ones that have not gone yet. */ going: (readonly [HTMLElement, DOMRect])[] }
function turn(box: HTMLElement, { old, at, look, going }: Left) {
  const now = box.firstElementChild as HTMLElement, around = box.getBoundingClientRect(), k = scaleOf(box)
  for (const [x, was] of going) { const is = x.getBoundingClientRect(); x.style.left = px(parseFloat(x.style.left) + (was.right - is.right) / k); x.style.top = px(parseFloat(x.style.top) + (was.top - is.top) / k) }
  const sharp = { opacity: 1, filter: 'blur(0px)', scale: 1 }, soft = (el: HTMLElement) => ({ opacity: 0, filter: 'blur(4px)', scale: el.textContent!.trim() ? 0.92 : 0.4 })
  if (at.width) {
    // (A hair wider than it was, or its last word may go down a line. It is written from the right.)
    const wide = at.width / look.scale / k + 0.5, high = at.height / look.scale / k
    old.dataset.ghost = ''
    old.setAttribute('aria-hidden', 'true')
    Object.assign(old.style, { position: 'absolute', left: px((at.left + at.width / 2 - around.left) / k - wide / 2 - 0.25), top: px((at.top + at.height / 2 - around.top) / k - high / 2), width: px(wide), height: px(high), pointerEvents: 'none' })
    box.append(old)
    const out = old.animate([look, soft(old)], { duration: 170, easing: 'ease-in', fill: 'forwards' })
    out.onfinish = out.oncancel = () => old.remove()
  }
  now.animate([soft(now), sharp], { duration: 280, easing: EASE })
  draw(now)
}
/** A tick is written, as by hand. (It starts a hair before its beginning: a round end of nothing is still a dot.) */
export const draw = (inside: Element) => inside.querySelectorAll('.tick path').forEach((line) => line.animate([{ strokeDasharray: '1 2', strokeDashoffset: 1.05 }, { strokeDasharray: '1 2', strokeDashoffset: 0 }], { duration: 300, delay: 90, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'backwards' }))
export const Tick = ({ size = 18 }: { size?: number }) => <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="tick shrink-0"><path pathLength={1} d="M5 14L8.5 17.5L19 6.5" /></svg>

/**
 * What is written on a glass button. The glass starts a new label from nothing whenever it is given another one, so
 * it is always given the same one, and that one hears here what to show.
 */
const Face = createContext<SwapProps>({})
const Shown = () => <Swap {...useContext(Face)} />
export const InGlass = ({ shows, id, children }: { shows: ReactNode; id?: string; children: (face: ReactNode) => ReactNode }) => <Face.Provider value={{ children: shows, id }}>{children(<Shown />)}</Face.Provider>

// ---------- A press that worked ----------

/** One ring goes out from the button. (Its corners grow about their own middles and what is between them is drawn out from there: moves alone, see `boxAt`.) */
export function ring(el: Element | null | undefined) {
  const at = el?.getBoundingClientRect()
  if (!el || !at?.width || calm()) return
  const round = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, at.height / 2), far = Math.min(13, at.height / 2), whole = round + far
  const timing = { duration: 520, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' } as const
  const parts = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].map(([x, y]) => {
    const part = div(), along = (way: number, start: number, size: number) => (way ? [way < 0 ? start - far : start + size - round, whole] : [start + round, size - 2 * round]) as [number, number]
    const [left, width] = along(x!, at.left, at.width), [top, height] = along(y!, at.top, at.height), line = (on: boolean) => (on ? '2px' : '0')
    Object.assign(part.style, { position: 'absolute', left: px(left), top: px(top), width: px(width), height: px(height), border: '0 solid var(--leaf)', borderWidth: `${line(y! < 0)} ${line(x! > 0)} ${line(y! > 0)} ${line(x! < 0)}`, transformOrigin: `${x! < 0 ? 100 : 0}% ${y! < 0 ? 100 : 0}%` })
    if (x && y) part.style.setProperty(`border-${y < 0 ? 'top' : 'bottom'}-${x < 0 ? 'left' : 'right'}-radius`, '100%')
    part.animate({ transform: [`scale(${x ? round / whole : 1}, ${y ? round / whole : 1})`, 'none'] }, timing)
    return part
  })
  const layer = above(...parts), go = layer.animate({ opacity: [0.75, 0] }, timing)
  go.onfinish = go.oncancel = () => layer.remove()
}

// ---------- A yes that comes once in a long while ----------

/**
 * A wave of colour goes out from what was pressed, over all of `within` (or the whole window), and what it passes is
 * blurred for that moment: behind it things are in another state. Only for what happens rarely; a press that is made
 * every day has the ring above.
 */
export function wave(from: DOMRect, within?: Element | null) {
  if (!from.width || calm()) return
  const box = within?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight)
  const x = from.left + from.width / 2, y = from.top + from.height / 2
  // It ends past the farthest corner, where nothing of it is seen any more.
  const far = 1.25 * Math.max(...[box.left, box.right].flatMap((a) => [box.top, box.bottom].map((b) => Math.hypot(a - x, b - y))))
  const ring = div('wave'), frame = div('', ring)
  Object.assign(frame.style, { position: 'absolute', left: px(box.left), top: px(box.top), width: px(box.width), height: px(box.height), overflow: 'hidden', borderRadius: within ? getComputedStyle(within).borderRadius : '0' })
  Object.assign(ring.style, { left: px(x - box.left - far), top: px(y - box.top - far), width: px(2 * far), height: px(2 * far) })
  const layer = above(frame)
  const go = ring.animate([{ transform: 'scale(.05)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.55 }, { transform: 'scale(1)', opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.3,.5,.2,1)', fill: 'both' })
  go.onfinish = go.oncancel = () => layer.remove()
}

// ---------- What is on its way ----------

/** The page that is looked at and scrolled: that of the screen that is open over the tab's own (screen.tsx), or else the tab's. */
export const thePage = () => { const open = document.querySelectorAll<HTMLElement>('.screen[data-open] .page'); return open[open.length - 1] ?? document.querySelector<HTMLElement>('.page') }
/** The page a thing is drawn on. It stands a little back behind a pane, and what is measured on it is that much smaller. */
const pageOf = (el: Element) => el.closest<HTMLElement>('.page')
export const scaleOf = (el: Element) => { const page = pageOf(el); return page ? page.getBoundingClientRect().width / page.offsetWidth || 1 : 1 }
/** Something on the page that goes to its new place (settle.tsx): how much of the way is left, from where, how high and how clear it was and will be, and how to have it there at once. */
export type Run = { left: () => number; way: [x: number, y: number]; tall: [number, number]; clear: [number, number]; stop: () => void }
export const runs = new WeakMap<Element, Run>()
const settled = (box: Element) => { for (const x of [box, ...box.querySelectorAll('*')]) runs.get(x)?.stop() }

// ---------- The same thing in two places ----------

export const SPRING = 'cubic-bezier(.32,.72,0,1)'
export const GROW = 440, SHRINK = 380

/** A glass button: its glass melts with a near one's, and takes a moment to be drawn. */
export const GLASS_BUTTON = ':is(button, a, [data-slot=button])[data-glass-host]'
/**
 * Under a finger the glass of a button lights up, and a picture of it taken then keeps that look: it would fly to the
 * next screen lit, and stand lit where the button was. So how it looked is kept from the moment the finger comes down.
 */
const rested = new Map<HTMLElement, { face: HTMLElement; when: number }>()
function restOf(button: HTMLElement) {
  const host = button.closest<HTMLElement>(GLASS_BUTTON)
  if (!host || host.closest('[data-glass-skip]')) return
  const now = performance.now(), mine = rested.get(host)
  // (Pressed again before it has let go of the last press: how it looked before that one still holds.)
  if (mine && Math.abs(Number(host.style.scale || 1) - 1) > 0.004) return void (mine.when = now)
  for (const [was, kept] of rested) if (was === host || now - kept.when > 4000) { for (const picture of kept.face.querySelectorAll('canvas')) picture.width = 0; rested.delete(was) }
  rested.set(host, { face: still(host), when: now })
}
/** How a glass button looked before the finger that is on it (or has just left it) came down, if one did. */
export const atRest = (host: HTMLElement, within = 4000) => { const kept = rested.get(host); return kept && performance.now() - kept.when < within ? kept.face : null }

/**
 * A glass button is not seen until its glass is drawn (styles.css), and then it clears in. (The kit lifts the mark from
 * a button for a moment, to read the button's own colours, and puts it back at once: that is not a coming.)
 */
new MutationObserver((records) => {
  const first = new Map<Element, MutationRecord>()
  for (const record of records) if (!first.has(record.target as Element)) first.set(record.target as Element, record)
  for (const [x, record] of first) if (record.oldValue === null && x.hasAttribute('data-glass-ready') && x.matches(GLASS_BUTTON) && !x.closest('[data-glass-skip]')) x.animate({ opacity: [0, 1] }, { duration: 180, easing: 'ease-out' })
}).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-glass-ready'], attributeOldValue: true })

/** A menu starts back into its button the moment something in it is chosen. What it looked like is kept from before that. */
type Press = { el: HTMLElement; at: DOMRect; when: number; menu?: { el: HTMLElement; copy: HTMLElement; at: DOMRect; shape: Shape } }
/** What was pressed lately, the last one first. */
const presses: Press[] = []
/** What was pressed a moment ago, if anything was. */
export const pressed = (within = 600) => (presses[0] && performance.now() - presses[0].when < within ? presses[0].el : null)
/** Where the things that go on to the next screen were (`data-keep` names them), when it was pressed. */
let kept = { when: 0, seats: new Map<string, Seat>() }
for (const type of ['pointerdown', 'pointerup', 'click'] as const) addEventListener(type, (e) => {
  const button = (e.target as Element | null)?.closest?.<HTMLElement>('button, a, [role=menuitem]')
  if (!button) return
  if (type === 'pointerdown') restOf(button)
  else for (const [host, kept] of rested) if (host.contains(button)) kept.when = performance.now()
  const el = button.closest<HTMLElement>('[data-grows]') ?? button // (a small button of a block that itself becomes the pane)
  const again = presses[0]?.el === el, now = performance.now()
  // A finger gives a little to what it presses: where it was before that is where it is. (A key only clicks, and a finger may slide from a menu's button into the menu.)
  if (again && type !== 'pointerdown') presses[0]!.when = now
  else {
    if (again) presses.shift()
    const menu = button.closest<HTMLElement>('[data-glass-popup]')
    const at = menu?.getBoundingClientRect()
    presses.unshift({ el, at: el.getBoundingClientRect(), when: now, menu: menu && at && !calm() ? { el: menu, copy: still(menu), at, shape: { ...shapeOf(menu, at), paint: colour('panel') } } : undefined })
    presses.length = Math.min(presses.length, 4)
  }
  if (type === 'click') kept = { when: now, seats: new Map([...document.querySelectorAll<HTMLElement>('[data-keep]')].map((x) => [x.dataset.keep!, seatOf(x)])) }
}, { capture: true, passive: true })

/** Where words begin, how large they are and on how many lines. Of a picture, its own box. (Words that are cut in their field are more than its line.) */
type Seat = { right: number; middle: number; size: number; lines: number; width: number }
const isField = (x: Element): x is HTMLInputElement => x instanceof HTMLInputElement || x instanceof HTMLTextAreaElement
const isPicture = (x: Element) => !isField(x) && !!x.querySelector('svg') || x.hasAttribute('aria-hidden')
const wordsIn = (x: HTMLElement) => (isField(x) ? x.value : x.textContent)!.trim()
function seatOf(x: HTMLElement): Seat {
  const { font, fontSize, lineHeight, paddingRight } = getComputedStyle(x), whole = x.getBoundingClientRect(), middle = whole.top + whole.height / 2
  if (isPicture(x)) return { right: whole.right, middle, size: whole.height, lines: 0, width: whole.width }
  if (isField(x)) {
    const pen = document.createElement('canvas').getContext('2d')!, beside = parseFloat(paddingRight)
    pen.font = font
    const { width } = pen.measureText(wordsIn(x))
    return { right: whole.right - beside, middle, size: parseFloat(fontSize), lines: width > whole.width - 2 * beside ? 2 : 1, width }
  }
  const words = document.createRange()
  words.selectNodeContents(x)
  const { right, top, height, width } = words.getBoundingClientRect()
  return { right, middle: top + height / 2, size: parseFloat(fontSize), lines: Math.round(height / (parseFloat(lineHeight) || height || 1)), width }
}
/** One picture of it goes from the one place to the other. */
function carry(layer: HTMLElement, x: HTMLElement, from: Seat, to: Seat, timing: KeyframeAnimationOptions) {
  const own = seatOf(x), { color, fontSize, lineHeight, fontWeight, letterSpacing } = getComputedStyle(x)
  const one = isField(x) ? Object.assign(document.createElement('span'), { textContent: wordsIn(x) }) : still(x), wide = own.lines ? Math.ceil(own.width) + 1 : own.width
  Object.assign(one.style, { position: 'absolute', display: isPicture(x) ? '' : 'block', margin: '0', color, fontSize, lineHeight, fontWeight, letterSpacing, width: px(wide), left: px(to.right - wide), visibility: 'visible', transformOrigin: '100% 50%' })
  layer.append(one)
  one.style.top = px(to.middle - one.offsetHeight / 2)
  const at = (s: Seat) => ({ transform: `translate(${s.right - to.right}px, ${s.middle - to.middle}px) scale(${s.width / own.width}, ${s.size / own.size})` })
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

/** For a place that shows one thing or another: the next one clears up there. (The first came with its screen, which was on its way itself.) */
export function useTurned(id: string) {
  const first = useRef(id), turned = useRef(false)
  if (id !== first.current) turned.current = true
  return turned.current ? 'arrive' : ''
}

// ---------- A pane that grows out of what was pressed ----------

type Place = { left: number; top: number; width: number; height: number }
type Shape = Place & { round: number; paint: string }
/** Where a browser really draws a box: from one whole dot of the screen to another. */
function onDots({ left, top, width, height }: Place): Place {
  const dot = (n: number) => Math.round(n * devicePixelRatio) / devicePixelRatio
  return { left: dot(left), top: dot(top), width: dot(left + width) - dot(left), height: dot(top + height) - dot(top) }
}
export const seeThrough = (colour: string) => /^rgba\(.*, 0\)$|^transparent$|\/ 0\)$/.test(colour)
/** The colour something stands on: its own, or that of what is behind it. (A glass button keeps its own for its glass, and has none itself.) */
const paintOf = (el: Element): string => { const glass = el.matches('[data-glass-host]') && /(?:^|\s)bg-(green|tint)/.exec(el.className)?.[1]; if (glass) return colour(glass); for (let at: Element | null = el; at; at = at.parentElement) { const { backgroundColor } = getComputedStyle(at); if (!seeThrough(backgroundColor)) return backgroundColor } return 'var(--bg)' }
const shapeOf = (el: HTMLElement, place: Place): Shape => ({ ...onDots(place), round: Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 16, place.height / 2), paint: paintOf(el) })
const paneAt = (place: Place): Shape => ({ ...onDots(place), round: 38, paint: colour('panel') })
/**
 * The shadow around a pane that stands there. There is none behind what casts it, and once it is drawn out or in that gap
 * would be seen at the corners. So it is cast from further in than the pane's edge.
 */
const DEEP = 20
export function shadeOf(pane: HTMLElement, { left, top, width, height }: Place) {
  const shade = div(), own = [...pane.children].map((x) => getComputedStyle(x).boxShadow).filter((x) => x !== 'none').join(', ')
  Object.assign(shade.style, { position: 'absolute', left: px(left + DEEP), top: px(top + DEEP), width: px(width - 2 * DEEP), height: px(height - 2 * DEEP), transformOrigin: `${-DEEP}px ${-DEEP}px`, borderRadius: px(38 - DEEP), boxShadow: own.replace(/([\d.]+)px(?=,|$)/g, (_, wide) => px(Number(wide) + DEEP)) })
  return shade
}
/** Where it will be once the page, which stands back behind a pane, has come forward again, and everything on it has gone to its place. */
function placeOf(el: HTMLElement): Place {
  const at = el.getBoundingClientRect(), page = pageOf(el), around = page?.offsetParent
  let x = 0, y = 0
  for (let up: Element | null = el; up; up = up.parentElement) { const run = runs.get(up), left = run?.left() ?? 0; x += left * (run?.way[0] ?? 0); y += left * (run?.way[1] ?? 0) }
  if (!page || !around) return { left: at.left - x, top: at.top - y, width: at.width, height: at.height }
  const now = page.getBoundingClientRect(), then = around.getBoundingClientRect(), k = now.width / page.offsetWidth
  return { left: then.left + page.offsetLeft + (at.left - now.left) / k - x, top: then.top + page.offsetTop + (at.top - now.top) / k - y, width: at.width / k, height: at.height / k }
}
export const hide = (el: HTMLElement) => el.animate({ opacity: [0, 0] }, { duration: 1e9, fill: 'both' })

const glassOf = (el: Element) => el.querySelector<HTMLCanvasElement>(':scope > canvas')
/** What is in the box, at its own size: it hangs from the middle of the box's top. The glass of a pane or a menu is always as large as the box. */
type Part = { el: HTMLElement; copy: HTMLElement; glass?: HTMLElement; at: (s: Place) => [x: number, y: number]; moves: [el: HTMLElement, to: (s: Place) => string][] }
function hang(copy: HTMLElement, place: Place): Part {
  const own = onDots(place), x = Math.round(place.left), y = Math.round(place.top), words = div('', copy), el = div('part', words)
  const at: Part['at'] = (s) => [(s.width - own.width) / 2 + x - own.left, y - own.top]
  const moves: Part['moves'] = [[words, (s) => `translate(${at(s)[0]}px, ${at(s)[1] - s.height}px)`]]
  // (Neither a pane that is open nor a menu: the page behind them would go on standing back.)
  copy.classList.remove('sheet')
  copy.removeAttribute('data-open')
  Object.assign(copy.style, { position: 'absolute', inset: 'auto', top: '0', left: '0', width: px(place.width), height: px(place.height), maxWidth: 'none', maxHeight: 'none', transform: 'none', scale: 'none', opacity: '1' })
  // (It is moved to a whole pixel, and what is left of one is laid out: so its words are drawn on the very same dots as the real ones, and nothing shifts when it gives way to them.)
  el.style.setProperty('--x', px(place.left - x))
  el.style.setProperty('--y', px(place.top - y))
  if (copy.matches('button') || !copy.matches('[data-glass-host]')) return { el, copy, at, moves }
  const picture = glassOf(copy), glass = div()
  if (picture && copy.dataset.glassReady === '') { picture.style.zIndex = 'auto'; glass.append(picture) } else picture?.remove()
  // (What its glass does not paint yet, the box does.)
  copy.dataset.glassReady = ''
  Object.assign(glass.style, { width: px(own.width), height: px(own.height) })
  el.prepend(glass)
  moves.push([glass, (s) => `translate(${x - own.left}px, ${at(s)[1] - s.height}px) scale(${s.width / own.width}, ${s.height / own.height})`])
  return { el, copy, glass, at, moves }
}
/**
 * The box that grows. A phone moves and fades things by itself, evenly and also while the page is busy, but only what does
 * not have to be laid out or painted again on the way. So the box is made of moves alone: four windows, one in the other,
 * each goes where one of its corners goes, and the box is what is seen through all of them. (Its corners do turn rounder
 * the slow way. One that is a little late with that is not seen.) Everything lasts as long as the whole: where one move of
 * a thing begins or ends, Safari starts its others over from where the page thinks they are.
 */
function boxAt(shape: Shape) {
  const windows = [div('window'), div('window'), div('window'), div('window')], ground = div('ground'), el = div('growing', windows[0]!)
  windows.reduce((out, inside) => { out.append(inside); return inside }).append(ground)
  const moves: Part['moves'] = [[windows[0]!, (s) => `translate(${s.left}px, ${s.top}px)`], [windows[1]!, (s) => `translate(${s.width}px, 0px)`], [windows[2]!, (s) => `translate(0px, ${s.height}px)`], [windows[3]!, (s) => `translate(${-s.width}px, 0px)`]]
  let to = shape, run: Animation | undefined
  const room = () => el.style.setProperty('--far', px(Math.ceil(Math.max(shape.width, shape.height, to.width, to.height)) + 100))
  const stand = (all: Part['moves']) => { for (const [x, at] of all) x.style.transform = at(shape) }
  room()
  stand(moves)
  windows[3]!.style.background = shape.paint
  for (const x of windows) x.style.borderRadius = px(shape.round)
  return {
    el,
    add(part: Part) { ground.parentElement!.append(part.el); stand(part.moves); moves.push(...part.moves); return part },
    /** All of it goes there. */
    go(there: Shape, timing: KeyframeAnimationOptions) {
      to = there
      room()
      ground.style.background = to.paint
      ground.animate({ opacity: [0, 1] }, timing)
      for (const x of windows) x.animate({ borderRadius: [px(shape.round), px(to.round)] }, timing)
      for (const [x, at] of moves) run = x.animate({ transform: [at(shape), at(to)] }, timing)
      return run!
    },
    /** What it looks like at this moment. */
    now(): Shape {
      const p = run ? (run.effect!.getComputedTiming().progress ?? 1) : 0, mix = (key: 'left' | 'top' | 'width' | 'height' | 'round') => shape[key] + (to[key] - shape[key]) * p
      return { left: mix('left'), top: mix('top'), width: mix('width'), height: mix('height'), round: mix('round'), paint: p <= 0 ? shape.paint : p >= 1 ? to.paint : `color-mix(in srgb, ${to.paint} ${100 * p}%, ${shape.paint})` }
    },
  }
}
/** It comes or goes between these two moments of the whole. */
const fade = (el: Element | null | undefined, [was, is]: [number, number], [start, end]: [number, number], whole: number) => el?.animate([{ opacity: was }, { opacity: was, offset: start / whole }, { opacity: is, offset: end / whole }, { opacity: is }], { duration: whole, fill: 'both' })
/** What the row and the pane both have (`data-same`), a title or a face, stays one thing: it goes from the one to the other, and on the way what it looks like in the one turns into what it looks like in the other. */
function together(layer: HTMLElement, from: Part, was: Shape, to: Part, is: Shape, timing: KeyframeAnimationOptions & { duration: number }) {
  const seat = (x: HTMLElement, { copy, at }: Part, shape: Shape) => {
    const s = seatOf(x), own = copy.parentElement!.getBoundingClientRect(), [dx, dy] = at(shape)
    return { ...s, right: s.right - own.left + shape.left + dx, middle: s.middle - own.top + shape.top + dy }
  }
  const look = (x: HTMLElement) => { const { color, fontSize, fontWeight } = getComputedStyle(x); return isPicture(x) ? '' : color + fontSize + fontWeight }
  const theirs = [...to.copy.querySelectorAll<HTMLElement>('[data-same]')]
  for (const a of from.copy.querySelectorAll<HTMLElement>('[data-same]')) {
    const b = theirs.find((x) => x.dataset.same === a.dataset.same && wordsIn(x) === wordsIn(a))
    if (!b || !wordsIn(b)) continue
    const start = seat(a, from, was), end = seat(b, to, is), long = (s: Seat) => s.width / s.size
    // A long name may take two lines in the one, or be cut in the other. Then they are not one thing to look at.
    if (!start.width || !end.width || start.lines !== end.lines || (start.lines !== 1 && Math.abs(long(end) - long(start)) > 0.03 * long(end))) continue
    const { duration } = timing, fly = (x: HTMLElement) => (carry(layer, x, start, end, timing).effect as KeyframeEffect).target, one = fly(b)
    if (look(a) !== look(b)) {
      fade(one, [0, 1], [0.15 * duration, 0.45 * duration], duration)
      fade(fly(a), [1, 0], [0.3 * duration, 0.6 * duration], duration)
    }
    for (const x of [a, b]) if (isField(x)) x.style.setProperty('-webkit-text-fill-color', 'transparent'); else x.style.visibility = 'hidden'
  }
}

type Pane = { homes: HTMLElement[]; /** The row of what its form has just added. */ row?: string; hidden?: Animation; opening?: { now: () => Shape; part: HTMLElement; stop: () => void; then?: (shown: boolean) => boolean }; leaving?: boolean }
const panes = new WeakMap<HTMLElement, Pane>()
/** Calls back once the pane has grown, or at once when it is not growing. `then` hears whether it came to that, and says whether there is anything to be seen of what it does. */
export function grown(pane: HTMLElement, then: (shown: boolean) => boolean) { const on = panes.get(pane)?.opening; if (on) on.then = then; else then(true) }
/** What a form has added is on the page by the time the form closes: that is where it goes. */
export const landOn = (form: Element, row: string) => { const mine = panes.get(form.closest<HTMLElement>('.sheet')!); if (mine) mine.row = row }
/** The pane that has just closed, until its still has gone. Another one that opens at that very moment takes its place. */
let gone: { mine: Pane; when: number; shape: Shape; take: () => Part } | null = null

/** Goes inside a dialog. Without a press to come from, the dialog comes in by its own motion. */
export function Grows() {
  const here = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => grow(here.current!.closest<HTMLElement>('.sheet')!), [])
  return <span ref={here} hidden />
}
function grow(pane: HTMLElement) {
  const mine: Pane = { homes: [] }
  panes.set(pane, mine)
  let layer: HTMLElement | undefined, over = false, late = 0
  const show = (soft: boolean) => {
    if (over) return
    over = true
    clearTimeout(late)
    const then = mine.opening?.then
    mine.opening = undefined
    if (!layer) return
    pane.dataset.growing = 'grown'
    // (What it goes on from is what the still of it shows: so that goes at once.)
    if (then?.(true) || !soft) return drop(layer)
    const out = layer.animate({ opacity: [1, 0] }, { duration: 110 })
    out.onfinish = out.oncancel = () => drop(layer!)
  }
  // By the next frame it is known whether another pane has just closed, and nothing has been shown yet.
  requestAnimationFrame(() => {
    if (over || mine.leaving) return
    const press = presses[0] && performance.now() - presses[0].when < 900 ? presses[0] : undefined
    const other = gone && performance.now() - gone.when < 500 && (!press || press.when < gone.when) ? gone : undefined
    let from: Shape, face: Part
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
      face = hang(menu?.copy ?? still(el), menu?.at ?? at)
      mine.hidden = hide(menu?.el ?? el)
    } else return
    pane.dataset.growing = 'yet'
    const place = pane.getBoundingClientRect(), to = paneAt(place), box = boxAt(from), part = hang(still(pane), place), shade = shadeOf(pane, to)
    box.add(face)
    box.add(part)
    layer = above(shade, box.el)
    mine.opening = { now: box.now, part: part.el, stop: () => { over = true; clearTimeout(late); layer!.remove() } }
    // Whatever happens to the motion, the pane itself is there.
    late = window.setTimeout(() => show(false), 1500)
    keepScroll(pane, part.copy)
    const timing = { duration: GROW, easing: SPRING, fill: 'both' } as const
    together(layer, face, from, part, to, timing)
    // The glass of a button goes first: one its size in the middle of the box would be a second button.
    if (!face.glass) fade(glassOf(face.copy), [1, 0], [0, 70], GROW)
    fade(face.el, [1, 0], [0, 110], GROW)
    fade(part.el, [0, 1], [90, 290], GROW)
    fade(shade, [0, 1], [GROW - 160, GROW], GROW)
    // The pane's own glass draws meanwhile. The box waits for it at the end, and takes its picture as soon as there is one.
    let there = false
    const look = () => {
      if (over) return
      const glass = pane.dataset.glassReady !== undefined && glassOf(pane)
      if (!glass) return void requestAnimationFrame(look)
      if (!glassOf(part.glass!)) { const own = still(glass); own.style.zIndex = 'auto'; part.glass!.append(own); own.animate({ opacity: [0, 1] }, 120) }
      if (there) show(true)
    }
    box.go(to, timing).onfinish = () => { there = true; look() }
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
/** What was pressed comes back by itself: the pane goes elsewhere. */
function back(mine: Pane) {
  const el = (mine.hidden?.effect as KeyframeEffect | undefined)?.target
  mine.hidden?.cancel()
  mine.hidden = undefined
  if (el && !calm()) el.animate({ opacity: [0, Number(getComputedStyle(el).opacity)] }, { duration: 220, easing: 'ease-out' })
}
function leave(pane: HTMLElement) {
  const mine: Pane = panes.get(pane) ?? { homes: [] }
  mine.leaving = true
  settled(pane)
  // Closed while it was still growing, it turns around from there.
  const { opening } = mine, place = pane.getBoundingClientRect(), stands = paneAt(place), from = opening?.now() ?? stands, seen = opening ? Number(getComputedStyle(opening.part).opacity) : 1
  const box = boxAt(from), part = box.add(hang(still(pane), place)), shade = shadeOf(pane, stands), cast = div('cast', shade), dim = div('dim'), layer = unheard('over', dim, cast, box.el)
  part.el.style.opacity = String(seen)
  layer.dataset.leaving = ''
  document.body.append(layer)
  keepScroll(pane, part.copy)
  opening?.then?.(false)
  opening?.stop()
  mine.opening = undefined
  const me = (gone = { mine, when: performance.now(), shape: from, take: () => { box.el.remove(); return part } })
  const free = () => { mine.hidden?.cancel(); drop(layer); if (gone === me) gone = null }
  dim.animate({ opacity: [1, 0] }, { duration: 300, easing: 'ease-in-out', fill: 'forwards' })
  shade.animate({ opacity: [opening ? 0 : 1, 0] }, { duration: 140, fill: 'forwards' })
  // Only by the next frame is it known whether another dialog has come in its place, and what is left on the page.
  requestAnimationFrame(() => {
    const quiet = calm()
    if (!quiet && document.querySelector('.sheet[data-open]')) { setTimeout(free, 400); return }
    const added = mine.row && thePage()?.querySelector<HTMLElement>(`[data-row="${CSS.escape(mine.row)}"]`)
    const home = quiet ? undefined : [...(added ? [added] : []), ...mine.homes].find((el) => {
      const p = placeOf(el), middle = p.top + p.height / 2
      return el.isConnected && !el.closest('[data-ghost]') && p.width > 0 && middle > 0 && middle < innerHeight && getComputedStyle(el).visibility !== 'hidden'
    })
    if (home !== (mine.hidden?.effect as KeyframeEffect | undefined)?.target) back(mine)
    if (!home) {
      box.el.style.transformOrigin = `${from.left + from.width / 2}px ${from.top + from.height / 2}px`
      const out = box.el.animate(quiet ? { opacity: [1, 0] } : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.88) translateY(14px)' }], { duration: 300, easing: 'cubic-bezier(0.4,0,0.6,1)', fill: 'forwards' })
      out.onfinish = out.oncancel = free
      return
    }
    const there = placeOf(home), to = shapeOf(home, there), face = box.add(hang(still(home), there)), away = hide(home)
    const timing = { duration: SHRINK, easing: SPRING, fill: 'both' } as const
    together(layer, part, from, face, to, timing)
    fade(part.el, [seen, 0], [0, 120], SHRINK)
    fade(face.el, [0, 1], [100, 300], SHRINK)
    if (!face.glass) fade(glassOf(face.copy), [0, 1], [SHRINK - 160, SHRINK], SHRINK)
    // (Its shadow, as long as there is one, goes along with it.)
    cast.style.transformOrigin = `${stands.left}px ${stands.top}px`
    cast.animate({ transform: ['none', `translate(${to.left - stands.left}px, ${to.top - stands.top}px) scale(${to.width / stands.width}, ${to.height / stands.height})`] }, timing)
    const go = box.go(to, timing)
    go.onfinish = go.oncancel = () => { away.cancel(); free() }
  })
}
