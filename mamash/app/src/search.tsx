// Looking for anything by a word or two. The field is in the top row; what is found takes the whole screen under it,
// by kind, and stays until it is chosen from or closed.
import { Cancel01Icon, Search01Icon } from '@hugeicons/core-free-icons'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon, toTop } from './ui'

/** `extra`: what can be done with it straight from the list. */
export type Found = { value: string; label: string; description?: string; keywords?: string[]; extra?: ReactNode }
export type Layer = { value: string; label: string; items: Found[] }

const FINAL: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }
/** As it is compared: without points, quotes and final letters, so that נעת finds נע״ת. */
export const plain = (text: string) => text.toLowerCase().replace(/[\u0591-\u05C7"'״׳`]/g, '').replace(/[.,:;()\-–־/]/g, ' ').replace(/[ךםןףץ]/g, (c) => FINAL[c]!).replace(/\s+/g, ' ').trim()
/** How well it fits every word: at the start of its name, at the start of a word in it, inside it, or only in what is said of it. -1: not at all. */
function fit(name: string, rest: string, words: string[]) {
  let worst = 0
  for (const w of words) {
    const at = name.startsWith(w) ? 0 : name.includes(` ${w}`) ? 1 : name.includes(w) ? 2 : rest.includes(w) ? 3 : -1
    if (at < 0) return -1
    worst = Math.max(worst, at)
  }
  return worst
}
/** The parts that were asked for, where they are written as they were typed. */
function Marked({ text, words }: { text: string; words: string[] }) {
  const low = text.toLowerCase(), parts: React.ReactNode[] = []
  let from = 0
  for (const [at, to] of words.map((w) => [low.indexOf(w), low.indexOf(w) + w.length] as const).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0])) {
    if (at < from) continue
    parts.push(text.slice(from, at), <mark key={at} className="rounded-[4px] bg-green/20 text-inherit">{text.slice(at, to)}</mark>)
    from = to
  }
  return <>{parts}{text.slice(from)}</>
}

const FEW = 4
export function useSearch(layers: Layer[], onPick: (item: Found, layer: Layer) => void) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), [all, setAll] = useState<string[]>([])
  const input = useRef<HTMLInputElement>(null), pane = useRef<HTMLDivElement>(null), later = useRef(0)
  const words = useMemo(() => plain(q).split(' ').filter(Boolean), [q])
  const index = useMemo(() => layers.map((layer) => ({ layer, items: layer.items.map((item) => ({ item, name: plain(item.label), rest: plain([item.description ?? '', ...(item.keywords ?? [])].join(' ')) })) })), [layers])
  /** The kind with the closest fit comes first; inside each, the closest. */
  const groups = useMemo(() => !words.length ? [] : index.map(({ layer, items }) => {
    const found = items.map((x) => ({ item: x.item, at: fit(x.name, x.rest, words) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)
    return { layer, found, best: found[0]?.at ?? 9 }
  }).filter((g) => g.found.length).sort((a, b) => a.best - b.best), [index, words])

  const start = () => { clearTimeout(later.current); if (open) return; setOpen(true); toTop(); if (pane.current) pane.current.scrollTop = 0 }
  // (What was found stays as it is while it fades.)
  const close = () => { input.current?.blur(); setOpen(false); later.current = window.setTimeout(() => { setQ(''); setAll([]) }, 320) }
  const pick = (item: Found, layer: Layer) => { close(); onPick(item, layer) }
  useEffect(() => () => clearTimeout(later.current), [])
  const typed = q.trim().toLowerCase().split(/\s+/).filter(Boolean)

  const field = (
    <div className="bar-search" data-open={open || undefined}>
      <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full bg-panel ps-4 pe-2 shadow-[0_2px_10px_rgb(0_0_0/0.07)] ring-1 ring-line">
        <Icon icon={Search01Icon} size={18} className="text-soft" />
        <input ref={input} type="text" role="searchbox" aria-label="חיפוש" placeholder="חיפוש" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} value={q}
          onChange={(e) => { setQ(e.target.value); setAll([]); if (pane.current) pane.current.scrollTop = 0 }} onFocus={start}
          onKeyDown={(e) => { if (e.key === 'Escape') close(); else if (e.key === 'Enter') { e.preventDefault(); const g = groups[0]; if (g) pick(g.found[0]!.item, g.layer); else input.current?.blur() } }}
          className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-soft" />
        <button type="button" aria-label="ניקוי החיפוש" onClick={() => { setQ(''); input.current?.focus() }} className={`press grid size-8 shrink-0 place-items-center rounded-full bg-current/8 transition-[opacity,scale] duration-200 ${q ? '' : 'pointer-events-none scale-75 opacity-0'}`}><Icon icon={Cancel01Icon} size={14} /></button>
      </label>
      <button type="button" tabIndex={open ? 0 : -1} aria-hidden={!open} onClick={close} className="search-cancel press">ביטול</button>
    </div>
  )
  const found = (
    <div ref={pane} role="region" aria-label="תוצאות החיפוש" className="search-pane" data-open={open || undefined} inert={!open} onTouchMove={() => input.current?.blur()}>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+40px)]">
        {!words.length ? <p className="px-6 pt-10 text-center text-[16px] text-soft">שם של מישהו, פעילות בלוז, משימה, מבחן או עדכון.</p>
          : !groups.length ? <p role="status" className="px-6 pt-10 text-center text-[16px] text-soft">לא נמצא כלום ל"{q.trim()}".</p>
          : groups.map(({ layer, found }) => {
            const shown = all.includes(layer.value) ? found : found.slice(0, FEW)
            return (
              <section key={layer.value} aria-label={layer.label}>
                <h3 className="px-1 pb-2 text-[15px] font-semibold text-soft">{layer.label} <span className="font-normal tabular-nums">{found.length}</span></h3>
                <ul className="panel overflow-hidden">
                  {shown.map(({ item }) => (
                    <li key={item.value} className="flex items-center gap-2 border-t border-line first:border-t-0">
                      <button type="button" onClick={() => pick(item, layer)} className="press flex min-h-14 min-w-0 flex-1 items-center px-4 py-2 text-start">
                        <span className="min-w-0">
                          <span className="block truncate text-[17px] font-semibold"><Marked text={item.label} words={typed} /></span>
                          {item.description && <span className="block truncate text-[14px] text-soft">{item.description}</span>}
                        </span>
                      </button>
                      {item.extra && <span className="pe-3">{item.extra}</span>}
                    </li>
                  ))}
                  {shown.length < found.length && <li className="border-t border-line"><button type="button" onClick={() => setAll([...all, layer.value])} className="press min-h-12 w-full px-4 text-start text-[15px] font-medium text-leaf">עוד {found.length - shown.length}</button></li>}
                </ul>
              </section>
            )
          })}
      </div>
    </div>
  )
  return { field, found, open }
}
