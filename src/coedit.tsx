/* Co-editing A · Quiet presence (Ihor Dec 18, Figma page 1545:5643, section 1545:5644 frames A1 + A2).
   Presence lives in the header, like Google Docs and Notion: an avatar stack left of the publish status, named cursors and
   tinted selections in the text. Click the stack for who is here, where they are, Jump to, and "Show other people's cursors".
   Nothing else on the page changes. No backend: teammates are simulated in any document that lives in a team space
   (Private documents are yours alone). Each person keeps a stable presence colour that avoids coral (selection, unpublished
   changes) and blue (Document, AI). Live merging stays as it is: nothing is locked. */
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { me, people, type DocBlock, type Item, type Person } from './data'
import { Toggle, T, cx, useOutside } from './ui'
import { spaceOf } from './spaceContent'
import { docBody } from './docs'

/* Presence colours (Figma: Alex violet, Dana teal, Sam amber) */
const VIOLET = '#7c5cff', TEAL = '#0f9590', AMBER = '#d97706'
type Here = { person: Person; color: string; editing: boolean; idle?: string }
const CAST: { id: string; color: string; editing: boolean; idle?: string }[] = [
  { id: 'daniel', color: VIOLET, editing: true },
  { id: 'oleh', color: TEAL, editing: true },
  { id: 'priya', color: AMBER, editing: false, idle: '3 min' },
]
const initials = (p: Person) => p.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
const first = (p: Person) => p.name.split(' ')[0]

/* Where each editor is: a paragraph (index into the body), a caret offset, and for the second one a selection before it */
type Spot = { block: number; nth: number; at: number; from?: number; section: string }
function spotsFor(body: DocBlock[], title: string): Spot[] {
  const paras: { i: number; nth: number; text: string; section: string }[] = []
  let section = title, nth = -1
  body.forEach((b, i) => {
    if (b.kind === 'h' || b.kind === 'p' || b.kind === 'li') nth++ // the editor draws one .doc-block per text block, in order
    if (b.kind === 'h') section = b.text || section
    else if ((b.kind === 'p' || b.kind === 'li') && b.text.trim().length > 12) paras.push({ i, nth, text: b.text, section })
  })
  if (!paras.length) return []
  // Prefer paragraphs under two different headings, so the two cursors sit in different sections
  const a = paras.find((p) => p.section !== title) ?? paras[0]
  const b = paras.find((p) => p.i !== a.i && p.section !== a.section && p.section !== title) ?? paras.find((p) => p.i !== a.i && p.section !== a.section) ?? paras.find((p) => p.i !== a.i) ?? a
  const wordEnd = (t: string, frac: number) => { const s = t.indexOf(' ', Math.floor(t.length * frac)); return s < 0 ? t.length : s }
  const atA = wordEnd(a.text, 0.35)
  const atB = wordEnd(b.text, b === a ? 0.8 : 0.5)
  // Select the three words before the second caret (Figma: Dana's tinted selection ends at her cursor)
  const words = b.text.slice(0, atB).split(' ')
  const from = Math.max(0, atB - words.slice(-3).join(' ').length)
  return [{ block: a.i, nth: a.nth, at: atA, section: a.section }, { block: b.i, nth: b.nth, at: atB, from, section: b.section }]
}

export type Present = Here & { spot?: Spot }
export function usePresence(it: Item, owner: boolean) {
  const space = spaceOf(it)
  const team = owner && space !== 'me'
  // Fixed when the document opens: cursors stay on their paragraphs while you type elsewhere
  const spots = useMemo(() => (team ? spotsFor(docBody(it), it.title) : []), [it.id, team]) // eslint-disable-line react-hooks/exhaustive-deps
  let k = 0
  const here: Present[] = team ? CAST.filter((c) => people[c.id]).map((c) => {
    const spot = c.editing ? spots[k++] : undefined
    return { person: people[c.id], color: c.color, editing: c.editing && !!spot, idle: c.idle, spot }
  }) : []
  return here
}

/* Show other people's cursors: one switch for every document, kept for the session */
let showCursors = true
const listeners = new Set<(v: boolean) => void>()
function useShowCursors(): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(showCursors)
  useEffect(() => { listeners.add(setV); return () => { listeners.delete(setV) } }, [])
  return [v, (n) => { showCursors = n; listeners.forEach((f) => f(n)) }]
}

function Dot({ p, color, size = 28, ring = true }: { p: Person; color?: string; size?: number; ring?: boolean }) {
  return (
    <span className={cx('inline-flex items-center justify-center shrink-0 rounded-full font-medium', ring && 'border-2 border-white')}
      style={{ width: size, height: size, background: color ?? '#ede9fa', color: color ? '#fff' : '#5b3a9e', fontSize: size <= 20 ? 9 : 11 }}>
      {initials(p)}
    </span>
  )
}

/* ============ Header: avatar stack + People here popover (A2) ============ */
export function PresenceStack({ here, onJump }: { here: Present[]; onJump: (i: number) => void }) {
  const [open, setOpen] = useState(false)
  const [cursors, setCursors] = useShowCursors()
  const pop = useRef<HTMLDivElement>(null)
  useOutside(pop, () => setOpen(false))
  if (!here.length) return null
  const total = here.length + 1
  return (
    <div className="relative mr-2">
      <button onClick={() => setOpen(!open)} aria-label={`${total} people in this document`} aria-expanded={open}
        className={cx('press h-8 px-0.5 rounded-full flex items-center hover:opacity-90', open && 'opacity-90')}>
        {here.map((h, i) => (
          <span key={h.person.id} data-tip={`${h.person.name} · ${h.editing ? 'editing' : 'viewing'}`} className={cx('relative', i < here.length - 1 && '-mr-1.5')} style={{ zIndex: here.length - i }}>
            <Dot p={h.person} color={h.color} />
          </span>
        ))}
      </button>
      <AnimatePresence>{open && (
        <motion.div ref={pop} initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -2, scale: 0.98, transition: T.exit }} transition={T.pop}
          style={{ transformOrigin: 'top left' }}
          className="absolute left-[-56px] top-10 z-50 w-[320px] bg-white rounded-[12px] shadow-menu border border-line p-4 flex flex-col gap-3">
          <div className="text-[13px] font-semibold">{total} people in this document</div>
          {here.map((h, i) => (
            <div key={h.person.id} className="flex items-center gap-2.5">
              <Dot p={h.person} color={h.color} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 text-[13px] font-medium">{h.person.name}{h.editing && <span className="size-1.5 rounded-full bg-[#22a55b]" aria-label="online" />}</div>
                <div className="mt-0.5 text-[12px] text-secondary truncate">{h.editing ? `Editing · ${h.spot?.section}` : `Viewing · idle ${h.idle}`}</div>
              </div>
              {h.editing && <button onClick={() => { onJump(i); setOpen(false) }} className="press h-[30px] px-2.5 rounded-[6px] border border-line bg-white text-[12px] font-medium hover:bg-subtle hover:border-line-hover">Jump to</button>}
            </div>
          ))}
          <div className="flex items-center gap-2.5">
            <Dot p={me} />
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-medium">{me.name}</div>
              <div className="mt-0.5 text-[12px] text-secondary">You</div>
            </div>
          </div>
          <div className="h-px bg-line" />
          <label className="flex items-center gap-2 cursor-pointer">
            <span className="flex-1 text-[12px] text-secondary">Show other people’s cursors</span>
            <Toggle on={cursors} onChange={setCursors} />
          </label>
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}

/* ============ In the text: named cursors + tinted selections (A1) ============
   Drawn over the editor, never inside it, so typing and saving are untouched. Each cursor sticks to its paragraph's element,
   so it stays put when you add lines elsewhere; offsets are clamped as text changes. */
type Box = { x: number; y: number; h: number; sel: { x: number; y: number; w: number; h: number }[] }
export function PresenceLayer({ here, root, pulse }: { here: Present[]; root: RefObject<HTMLDivElement | null>; pulse: { i: number; n: number } | null }) {
  const [cursors] = useShowCursors()
  const [boxes, setBoxes] = useState<(Box | null)[]>([])
  const anchors = useRef<(HTMLElement | null)[]>([])
  const key = here.map((h) => `${h.person.id}:${h.spot?.block}:${h.spot?.at}`).join('|')
  useEffect(() => { anchors.current = [] }, [key])

  // An effect, not a layout effect: the wrapper's ref is attached after this child's layout effects run
  useEffect(() => {
    const el = root.current
    if (!el || !cursors) { setBoxes([]); return }
    let raf = 0
    const measure = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const base = el.getBoundingClientRect()
        const blocks = [...el.querySelectorAll<HTMLElement>('.doc-block')]
        setBoxes(here.map((h, i) => {
          const s = h.spot
          if (!h.editing || !s) return null
          let a = anchors.current[i]
          if (!a || !a.isConnected) {
            a = blocks[s.nth] ?? null
            anchors.current[i] = a
          }
          if (!a) return null
          const text = a.textContent ?? ''
          const at = Math.min(s.at, text.length)
          const caret = rangeAt(a, at, at)?.getClientRects()[0] ?? a.getBoundingClientRect()
          const sel = s.from !== undefined && s.from < at ? [...(rangeAt(a, Math.min(s.from, at), at)?.getClientRects() ?? [])] : []
          return {
            x: caret.left - base.left, y: caret.top - base.top, h: caret.height || 24,
            sel: sel.filter((r) => r.width > 0).map((r) => ({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height })),
          }
        }))
      })
    }
    measure()
    const ro = new ResizeObserver(measure); ro.observe(el)
    const mo = new MutationObserver(measure); mo.observe(el, { subtree: true, childList: true, characterData: true })
    window.addEventListener('resize', measure)
    document.fonts?.ready.then(measure)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); window.removeEventListener('resize', measure) }
  }, [key, cursors, root]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!cursors) return null
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[1]">
      {boxes.map((b, i) => b && (
        <div key={here[i].person.id}>
          {b.sel.map((r, j) => <span key={j} className="absolute rounded-[2px]" style={{ left: r.x, top: r.y, width: r.w, height: r.h, background: `${here[i].color}2e` }} />)}
          <span className="absolute w-[2px] rounded-[1px]" style={{ left: b.x - 1, top: b.y + 2, height: b.h - 4, background: here[i].color }} />
          <motion.span key={pulse?.i === i ? `p${pulse.n}` : 'flag'} initial={pulse?.i === i ? { scale: 1.3 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}
            className="absolute px-1.5 py-[2px] rounded-[4px] rounded-bl-none text-[11px] font-medium leading-[14px] text-white whitespace-nowrap"
            style={{ left: b.x - 1, top: b.y - 16, background: here[i].color, transformOrigin: 'bottom left' }}>
            {first(here[i].person)}
          </motion.span>
        </div>
      ))}
    </div>
  )
}

function rangeAt(el: HTMLElement, from: number, to: number): Range | null {
  const r = document.createRange()
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let pos = 0, started = false
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const len = n.textContent?.length ?? 0
    if (!started && from <= pos + len) { r.setStart(n, from - pos); started = true }
    if (started && to <= pos + len) { r.setEnd(n, to - pos); return r }
    pos += len
  }
  return started ? r : null
}

/* Jump to: bring that person's paragraph into view */
export function jumpTo(root: HTMLElement | null, spot?: Spot) {
  if (!spot) return
  root?.querySelectorAll<HTMLElement>('.doc-block')[spot.nth]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}
