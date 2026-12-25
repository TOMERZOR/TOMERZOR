// What opens, closes, comes and goes, and everything around it. The page takes its new shape at once, and then each thing
// is seen going from where it was to where it now stands. All of that is moves and fading, which a phone does by itself:
// evenly, and also while the page is busy. When it is over nothing of it is left on the page.
import { Component, createElement, createRef, type HTMLAttributes, type ReactNode } from 'react'
import { calm, div, draw, drop, EASE, grown, px, runs, scaleOf, seeThrough, shadeOf, still, type Run } from './motion'

const MOVE = { duration: 340, easing: EASE, fill: 'both' } as const

/** What was seen of a thing: where, how high and how clearly. And where it stood: one that is still on its way is not there yet. */
type Spot = { at: DOMRect; tall: number; clear: number; stood: string; around: HTMLElement; held: number }
/** What was noted of a pane, or of the page, that is about to change. */
type Notes = { before: Map<HTMLElement, Spot>; lists: Set<HTMLElement> }
const notes = new WeakMap<HTMLElement, Notes>()
/** What was in something that closes, to be looked at until it has. */
const shut = new WeakMap<Element, { copy: HTMLElement; high: number }>()

const standsAt = (x: HTMLElement) => `${x.offsetLeft} ${x.offsetTop} ${x.offsetWidth} ${x.offsetHeight}`
const isFold = (x: Element) => x.classList.contains('fold'), isPane = (x: Element) => x.classList.contains('sheet')

/** A pane stands still while it gets higher or lower. It is its edges that are on their way. */
const seenAt = (x: HTMLElement) => { const at = x.getBoundingClientRect(), run = isPane(x) && runs.get(x); if (run) at.y += run.way[1] * run.left(); return at }

/**
 * To be called before something changes: what stands beside it, and beside everything it is in, then goes smoothly to
 * where it belongs. `inside`: so does what it holds, and the rows that come into it or leave it (`data-row`).
 */
export function remember(el: HTMLElement | null, inside = false, soon: (then: () => void) => void = queueMicrotask) {
  const root = el?.closest<HTMLElement>('.sheet, .page, #root')
  if (!el || !root || calm()) return
  const k = scaleOf(root), had = notes.get(root), { before, lists } = had ?? { before: new Map<HTMLElement, Spot>(), lists: new Set<HTMLElement>() }
  const note = (x: Element) => {
    if (!(x instanceof HTMLElement) || before.has(x) || x.matches('[data-ghost], .sheet > :is(canvas, span)')) return
    // (All that was in this list has been noted: this one has only just come, and nobody has seen it yet.)
    if (lists.has(x.parentElement!)) return
    const at = seenAt(x), run = runs.get(x), left = run?.left() ?? 0, on = ([from, to]: [number, number]) => to + (from - to) * left
    // (What it is in may have been noted a moment ago, and have changed since. It has only gone along with that.)
    const was = before.get(x.parentElement!)?.at, is = was && seenAt(x.parentElement!)
    if (is) { at.x += was.x - is.x; at.y += was.y - is.y }
    before.set(x, { at, tall: run ? on(run.tall) : at.height / k, clear: !run ? Number(x.dataset.open !== 'false') : isFold(x) ? on(run.clear) : Number(getComputedStyle(x).opacity), stood: standsAt(x), around: x.parentElement!, held: x.scrollHeight })
  }
  const all = inside ? [el] : []
  for (let x = el; x !== root; x = x.parentElement!) all.unshift(x.parentElement!)
  note(root)
  for (const x of all) [...x.children].forEach(note)
  if (inside) lists.add(el)
  if (had) return
  notes.set(root, { before, lists })
  // (What changes in a pane while that grows is seen once it has.)
  soon(() => grown(root, (shown) => (shown ? settle(root) : !notes.delete(root))))
}

const seen = ({ top, bottom }: DOMRect) => bottom > 0 && top < innerHeight
/** Says whether there is anything to be seen of it. */
function settle(root: HTMLElement) {
  const { before: was, lists } = notes.get(root)!, filled = [...lists]
  notes.delete(root)
  if (![...was].some(([x, s]) => !x.isConnected || standsAt(x) !== s.stood)) return false
  // (What is still on its way goes on from where it is seen.)
  for (const x of was.keys()) runs.get(x)?.stop()
  const now = new Map([...was.keys()].filter((x) => x.isConnected).map((x) => [x, x.getBoundingClientRect()] as const))
  const left: (() => void)[] = []
  const plans = [...was].flatMap(([x, s]) => {
    const at = now.get(x), around = now.get(s.around), from = was.get(s.around)
    if (at && !at.height && isPane(x)) return [] // it has just been closed
    if (!at) { if (around && from && x.dataset.row !== undefined && seen(s.at)) left.push(leaving(x, s, from)); return [] }
    if (x.dataset.part !== undefined || (!seen(at) && !seen(s.at))) return []
    // What it is in is itself on its way: this is how far it goes beside that. (Not so a pane. It stands where it will be, and only what is in it goes: so its glass, which shows what is behind it, is drawn once and right.)
    const k = scaleOf(x), way = (edge: 'right' | 'top') => (s.at[edge] - at[edge] - (around && from && !isPane(x) && !isPane(s.around) ? from.at[edge] - around[edge] : 0)) / k
    const high = at.height / k, grows = Math.abs(s.tall - high) > 0.5
    return [{ x, s, high, grows, dx: way('right'), dy: way('top'), look: grows && high && !isFold(x) && !isPane(x) && x.firstElementChild ? lookOf(x) : undefined, glass: grows && isPane(x) ? inPieces(x) : undefined }]
  })
  // (Where there is no glass a pane has its new height at once, and what has not gone in yet would be seen outside it.)
  if (plans.some(({ x, s, high, grows, glass }) => isPane(x) && grows && high < s.tall && !glass)) return false
  const came = filled.filter((list) => was.has(list) && list.isConnected).flatMap((list) => ([...list.children] as HTMLElement[]).filter((x) => x.dataset?.row !== undefined && !was.has(x)).map((x) => [x, x.offsetHeight] as const))
  // Everything has been read. From here on things move.
  for (const { x, s, high, grows, dx, dy, look, glass } of plans) {
    const all: Animation[] = [], undo: (() => void)[] = []
    const go = (el: Element, how: PropertyIndexedKeyframes, pseudoElement?: string) => all.push(el.animate(how, { ...MOVE, pseudoElement }))
    const down = (from: number, to: number) => ({ transform: [`translateY(${from}px)`, `translateY(${to}px)`] })
    const mark = (name: string, value = '') => { x.dataset[name] = value; undo.push(() => delete x.dataset[name]) }
    const clear: Run['clear'] = [s.clear, Number(!isFold(x) || high > 0)]
    if (!isFold(x) && s.clear < 1) go(x, { opacity: clear })
    if (isFold(x)) {
      // It is uncovered from its top down: a window goes over what is in it, which itself stands still.
      const old = high ? undefined : shut.get(x), box = old?.high ?? high
      if ((grows || clear[0] !== clear[1]) && box) {
        const view = old ? div('', old.copy) : (x.firstElementChild as HTMLElement), inside = view.firstElementChild!
        if (old) { view.dataset.ghost = ''; view.inert = true; view.style.height = px(box); x.append(view); undo.push(() => view.remove()) }
        if (s.tall < box + 1) { mark('opening'); go(view, down(s.tall - box, high - box)); go(inside, down(box - s.tall, box - high)) }
        if (clear[0] !== clear[1]) go(inside, { opacity: clear })
      }
    } else if (isPane(x)) {
      if (glass) {
        const { own, layer, shade, middle, top, bottom, between } = glass, more = s.tall - high, drawn = (part: Element, was: number, is: number) => go(part, { transform: [`translateY(${dy}px) scaleY(${was / is})`, 'none'] })
        x.append(layer)
        undo.push(() => drop(layer))
        for (const part of own) go(part, { opacity: [0, 0] })
        drawn(shade, s.tall, high)
        drawn(middle, between + more, between)
        go(top, down(dy, 0))
        go(bottom, down(dy + more, 0))
      }
    } else if (look?.paint) {
      // Its colour and its line lie on a layer behind what is in it, which is moved: its corners stay as round as they are.
      const most = Math.max(s.tall, high)
      for (const [name, value] of Object.entries({ ...look.paint, tall: px(most), more: px(high - most) })) { x.style.setProperty(`--back-${name}`, value); undo.push(() => x.style.removeProperty(`--back-${name}`)) }
      mark('backed', look.over)
      go(x, down(s.tall - most, high - most), '::before')
    } else if (look?.cuts) {
      // What goes up from below its new end is not cut off there. What there is no room for is.
      if (high < s.tall) { mark('loose'); go(x, {}) }
      if (Math.max(s.held, x.scrollHeight) > Math.max(s.tall, high) + 1) go(x, { clipPath: [`inset(0 -20px ${high - s.tall}px)`, 'inset(0 -20px 0px)'] })
    }
    if (!isPane(x) && (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)) go(x, { transform: [`translate(${dx}px, ${dy}px)`, 'none'] })
    const lead = all[0]
    if (!lead) continue
    const end = () => { lead.onfinish = null; if (runs.get(x) === run) runs.delete(x); for (const a of all) a.cancel(); for (const back of undo) back() }
    const run: Run = { left: () => 1 - (lead.effect!.getComputedTiming().progress ?? 1), way: [dx, dy], tall: [s.tall, high], clear, stop: end }
    lead.onfinish = () => { end(); shut.delete(x) }
    runs.set(x, run)
  }
  for (const leave of left) leave()
  // (A new row waits until the others have made most of the room for it.)
  for (const [x, high] of came) {
    const run = x.animate([{ opacity: 0, scale: 0.96, offset: 0 }, { opacity: 0, offset: 0.2 }], { duration: 340, easing: 'ease-out' }), gone = () => { if (runs.get(x) === there) runs.delete(x) }
    const there: Run = { left: () => 0, way: [0, 0], tall: [high, high], clear: [0, 1], stop: () => { gone(); run.cancel() } }
    runs.set(x, there)
    run.onfinish = gone
    draw(x)
  }
  return true
}
/**
 * The glass of a pane that gets higher or lower, in three pieces: its ends stay as round as they are, and only what is
 * between them is drawn out. It draws itself for its new height a moment later. What shows through it there is another
 * part of the page, with other colours: so the pieces of the new glass come up behind the old ones, and those clear away.
 */
const END = 50, LAP = 2
function inPieces(pane: HTMLElement) {
  const glass = pane.dataset.glassReady === undefined ? null : pane.querySelector<HTMLCanvasElement>(':scope > canvas'), shadows = [...pane.querySelectorAll(':scope > span')]
  if (!glass?.width) return
  const { left, top, width, height } = getComputedStyle(glass), was = glass.height, dots = glass.width / parseFloat(width), between = parseFloat(height) - 2 * (END - LAP)
  const pieces = [[END - LAP, between], [0, END], [parseFloat(height) - END, END]].map(([from, high]) => {
    const piece = div('piece')
    Object.assign(piece.style, { left, top: `calc(${top} + ${from}px)`, width, height: px(high!) })
    return piece
  })
  const cut = () => {
    const end = Math.round(END * dots), inner = Math.round((END - LAP) * dots)
    ;[[inner, glass.height - 2 * inner], [0, end], [glass.height - end, end]].forEach(([from, high], i) => {
      const now = Object.assign(document.createElement('canvas'), { width: glass.width, height: high }), before = pieces[i]!.firstElementChild
      now.getContext('2d')!.drawImage(glass, 0, -from!)
      pieces[i]!.prepend(now)
      before?.animate({ opacity: [1, 0] }, { duration: 240, fill: 'forwards' })
    })
  }
  const shade = shadeOf(pane, { left: 0, top: 0, width: pane.offsetWidth, height: pane.offsetHeight }), layer = div('pieces', shade, ...pieces), again = () => { if (layer.isConnected) if (glass.height === was) requestAnimationFrame(again); else cut() }
  layer.dataset.ghost = ''
  cut()
  requestAnimationFrame(again)
  return { own: [glass, ...shadows], layer, shade, between, middle: pieces[0]!, top: pieces[1]!, bottom: pieces[2]! }
}
/** What there is of it to be drawn, and whether it cuts what is in it. */
function lookOf(x: HTMLElement) {
  const { backgroundColor: colour, backgroundImage: image, borderBottomWidth, borderBottomStyle, borderBottomColor, borderTopLeftRadius: round, boxShadow: shadow, outlineWidth, outlineStyle, outlineColor } = getComputedStyle(x, x.matches('.writing') ? '::before' : null)
  const line = borderBottomStyle !== 'none' && parseFloat(borderBottomWidth) > 0, ring = outlineStyle !== 'none'
  return {
    cuts: getComputedStyle(x).overflowY !== 'visible',
    /** What of it lies over the layer's own top. */
    over: ring ? 'ring' : image !== 'none' ? 'image' : line || shadow !== 'none' ? 'line' : '',
    paint: line || image !== 'none' || !seeThrough(colour) ? { colour, image, shadow, round, out: px(-x.clientTop), border: `${borderBottomWidth} ${borderBottomStyle} ${borderBottomColor}`, ring: ring ? `${outlineWidth} ${outlineStyle} ${outlineColor}` : 'none', over: ring ? '-3px' : '0px' } : undefined,
  }
}
/** A row that has gone fades where it stood, and the next one goes up over it: a window closes over it from below. (Beside each other they only fade.) */
function leaving(x: HTMLElement, { at, around, clear }: Spot, from: Spot) {
  const k = scaleOf(around), { display, flexDirection } = getComputedStyle(around), high = at.height / k, up = /flex/.test(display) && !/column/.test(flexDirection) ? 0 : high
  const look = { position: 'absolute', top: px((at.top - from.at.top) / k - around.clientTop + around.scrollTop), left: px((at.left - from.at.left) / k - around.clientLeft + around.scrollLeft), width: px(at.width / k), height: px(high), overflow: up ? 'hidden' : '', pointerEvents: 'none' }
  return () => {
    const seen = div('', x), view = div('', seen)
    // (It is no longer a part of any form it stands in.)
    for (const y of [x, ...x.querySelectorAll('[name], [required], [data-row]')]) for (const name of ['name', 'required', 'data-row']) y.removeAttribute(name)
    view.dataset.ghost = ''
    view.inert = true
    Object.assign(view.style, look)
    for (const y of [seen, x]) Object.assign(y.style, { margin: '0', width: '100%', height: '100%' })
    around.append(view)
    seen.animate([{ opacity: clear, transform: 'none' }, { opacity: 0, offset: 0.5 }, { opacity: 0, transform: up ? `translateY(${up}px)` : 'scale(.94)' }], MOVE)
    const out = view.animate({ transform: ['none', `translateY(${-up}px)`] }, MOVE)
    out.onfinish = out.oncancel = () => view.remove()
  }
}
// What is written may take another line. (By the next frame it has.)
addEventListener('beforeinput', (e) => { if (e.target instanceof HTMLTextAreaElement) remember(e.target, false, requestAnimationFrame) }, true)

/** Opens to the height of what is inside. */
export class Fold extends Component<{ open: boolean; children?: ReactNode }> {
  box = createRef<HTMLDivElement>()
  getSnapshotBeforeUpdate(was: { open: boolean }) {
    const el = this.box.current!, { open } = this.props
    if (was.open || open) remember(el)
    // (By the time it closes, what was in it may be gone from it.)
    if (was.open && !open && !calm()) shut.set(el, { copy: still(el.firstElementChild!.firstElementChild as HTMLElement), high: el.getBoundingClientRect().height / scaleOf(el) })
    return null
  }
  componentDidUpdate() { /* React asks for one beside a snapshot. */ }
  render() { return <div ref={this.box} className="fold" data-open={this.props.open} aria-hidden={!this.props.open}><div data-part=""><div data-part="">{this.props.children}</div></div></div> }
}
/**
 * A list whose rows go smoothly to their new places when it changes; new ones fade in, and ones that are gone fade out
 * where they stood. `data-row` names a row. (Another list, with another `key`, has its own entrance.)
 */
export class Rows extends Component<{ as?: 'ul' | 'ol' | 'div' | 'span' } & HTMLAttributes<HTMLElement>> {
  list = createRef<HTMLElement>()
  getSnapshotBeforeUpdate() { remember(this.list.current, true); return null }
  componentDidUpdate() {}
  render() { const { as = 'ul', className = '', ...rest } = this.props; return createElement(as, { ...rest, className: `relative ${className}`, ref: this.list }) }
}
