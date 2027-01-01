// Dots that are at work. The word beside them says that something is waited for; the way they move says for what.
import { useEffect, useRef } from 'react'
import { calm } from './motion'

/**
 * `work`: the server is doing what was sent, and each dot goes round its own way. `look`: something is being
 * fetched or looked for, and the dots are one ball that turns.
 */
export type OrbKind = 'work' | 'look'

const DOTS = 20, GOLDEN = Math.PI * (3 - Math.sqrt(5))
/** The dots lie evenly over a ball. */
const BALL = Array.from({ length: DOTS }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / DOTS, r = Math.sqrt(1 - y * y), a = i * GOLDEN
  return [Math.cos(a) * r, y, Math.sin(a) * r] as const
})
const aboutY = ([x, y, z]: readonly [number, number, number], a: number) => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)] as const
const aboutX = ([x, y, z]: readonly [number, number, number], a: number) => [x, y * Math.cos(a) - z * Math.sin(a), z * Math.cos(a) + y * Math.sin(a)] as const

/** Where dot `i` is after `t` seconds: across, down, and how near it is (0 far, 1 near). */
function place(kind: OrbKind, i: number, t: number) {
  const dot = BALL[i]!
  // One ball, leaning a little, that turns.
  if (kind === 'look') { const [x, y, z] = aboutX(aboutY(dot, t * 1.7), 0.4); return [x, y, (z + 1) / 2] as const }
  // Each on a ring of its own, at a pace of its own, and nearer and farther from the middle.
  const pace = (0.9 + (i % 5) * 0.3) * (i % 2 ? 1 : -1), reach = 0.74 + 0.26 * Math.sin(t * 2.2 + i * 1.3)
  const [x, y, z] = aboutX(aboutY(dot, t * pace), i * 1.7)
  return [x * reach, y * reach, (z + 1) / 2] as const
}

/** It is drawn in the colour of the words beside it. (Circles of a drawing and not a canvas: a button of glass has a canvas of its own.) */
export function Orb({ kind = 'work', size = 18 }: { kind?: OrbKind; size?: number }) {
  const drawing = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const dots = [...drawing.current!.children] as SVGCircleElement[], start = performance.now()
    let frame = 0
    const draw = (now: number) => {
      const t = (now - start) / 1000
      dots.forEach((dot, i) => {
        const [x, y, near] = place(kind, i, t)
        dot.setAttribute('cx', x.toFixed(3)); dot.setAttribute('cy', y.toFixed(3))
        dot.setAttribute('r', (0.075 + 0.07 * near).toFixed(3)); dot.setAttribute('opacity', (0.3 + 0.7 * near).toFixed(2))
      })
      if (!calm()) frame = requestAnimationFrame(draw)
    }
    draw(start)
    return () => cancelAnimationFrame(frame)
  }, [kind])
  return <svg ref={drawing} aria-hidden viewBox="-1.2 -1.2 2.4 2.4" width={size} height={size} fill="currentColor" className="shrink-0">{BALL.map((_, i) => <circle key={i} />)}</svg>
}
