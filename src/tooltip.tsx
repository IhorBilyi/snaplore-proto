import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Kbd, TipBox } from './ui'

/* ---------- Tooltips everywhere (Ihor Dec 15) ----------
   One layer for the whole app, so every hover label looks the same (TipBox, .tip-in 125ms):
   - `data-tip="Label"` (+ optional `data-kbd="⌘K"`) on any element.
   - Native `title` attributes are taken over (no grey browser tooltip). A trailing "(⌘\)" / "(Esc)" becomes the key chip.
   - Icon-only buttons (no visible text) use their aria-label, so a new IconBtn never ships without a tooltip.
   - Labelled things: when the label already says the tip, it shows only if the text is cut off (truncated titles),
     or when it adds a shortcut.
   - `data-tip-side="right|top|bottom"` on the element or any ancestor picks the side (rail uses right). Default below, flips.
   - `data-notip` on the element or an ancestor opts out (controls that draw their own tip: player bar, recording bar).
   First tip waits 400ms; moving to the next one within 300ms shows it straight away. */

type Side = 'top' | 'bottom' | 'right' | 'left'
type Tip = { el: HTMLElement; label: string; kbd?: string; side: Side }

const KBD_RE = /\s*\(([^()]{1,12})\)\s*$/
const looksLikeKey = (s: string) => /^(⌘|⌥|⇧|⌃|Esc|Enter|Space|Tab|←|→|↑|↓|[A-Z0-9?/\\`]|⌘.+|.+\s·\s.+)$/.test(s.trim()) || /^[⌘⌥⇧⌃]/.test(s.trim())

function split(raw: string): { label: string; kbd?: string } {
  const m = raw.match(KBD_RE)
  if (m && looksLikeKey(m[1])) return { label: raw.slice(0, m.index).trim(), kbd: m[1].trim() }
  return { label: raw.trim() }
}

const visibleText = (el: HTMLElement) => (el.innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim()

function isCut(el: HTMLElement): boolean {
  const nodes = [el, ...Array.from(el.querySelectorAll<HTMLElement>('*'))]
  return nodes.some((n) => (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1) && n.clientWidth > 0 && /hidden|clip/.test(getComputedStyle(n).overflow + getComputedStyle(n).textOverflow + getComputedStyle(n).overflowX))
}

const interactive = (el: Element) => el.matches('button, a, [role="button"], [role="tab"], [role="switch"], [role="menuitem"], summary')

function read(el: HTMLElement): Tip | null {
  if (el.closest('[data-notip]')) return null
  if (el.getAttribute('aria-expanded') === 'true' || el.getAttribute('aria-hidden') === 'true') return null
  // take the native title over so the browser's own tooltip never shows
  const t = el.getAttribute('title')
  if (t != null) { el.removeAttribute('title'); if (t.trim()) el.dataset.tip = t }
  let raw = el.dataset.tip
  let fromAria = false
  if (!raw && interactive(el)) { const a = el.getAttribute('aria-label'); if (a) { raw = a; fromAria = true } }
  if (!raw) return null
  const { label, kbd: k1 } = split(raw)
  const kbd = el.dataset.kbd ?? k1
  const text = visibleText(el)
  // the collapsed sidebar hides its labels, so its rows always get a tip
  if (text && !el.closest('[data-collapsed]')) {
    // aria-label on a labelled control is for screen readers only
    if (fromAria && !kbd) return null
    // the label already says it: show only when cut off, or to add a shortcut
    const tl = text.toLowerCase(), ll = label.toLowerCase()
    const same = tl.includes(ll) || (/[a-z]{4,}/.test(tl) && ll.includes(tl))
    if (same && !kbd && !isCut(el)) return null
  }
  const sideEl = el.closest<HTMLElement>('[data-tip-side]')
  const side = (sideEl?.dataset.tipSide as Side) ?? 'bottom'
  return { el, label, kbd, side }
}

const SHOW_DELAY = 400
const WARM_MS = 300

export function TooltipLayer() {
  const [tip, setTip] = useState<Tip | null>(null)
  const timer = useRef<number>(0)
  const lastHide = useRef(0)
  const cur = useRef<HTMLElement | null>(null)
  const pressed = useRef<HTMLElement | null>(null) // no tip again on the control just clicked until the pointer leaves it

  useEffect(() => {
    const hide = () => {
      window.clearTimeout(timer.current)
      if (cur.current) lastHide.current = performance.now()
      cur.current = null
      setTip(null)
    }
    const over = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      let n = e.target as HTMLElement | null
      let found: Tip | null = null
      // nearest element that has something to say
      while (n && n !== document.body) {
        if (n.nodeType === 1 && (n.hasAttribute('title') || n.dataset?.tip || (n.hasAttribute('aria-label') && interactive(n)))) {
          found = read(n)
          if (found || n.dataset?.tip || interactive(n)) break
        }
        n = n.parentElement
      }
      if (found?.el === cur.current) return
      if (found && found.el === pressed.current) return
      pressed.current = null
      window.clearTimeout(timer.current)
      if (!found) { if (cur.current) hide(); return }
      cur.current = found.el
      const warm = tip !== null || performance.now() - lastHide.current < WARM_MS
      const f = found
      if (warm) setTip(f)
      else { setTip(null); timer.current = window.setTimeout(() => { if (cur.current === f.el && f.el.isConnected && read(f.el)) setTip(f) }, SHOW_DELAY) }
    }
    const out = (e: PointerEvent) => { if (!e.relatedTarget) hide() }
    const down = (e: Event) => {
      if (e.type === 'pointerdown') pressed.current = cur.current ?? (e.target as HTMLElement).closest?.('button, [role="button"], a, [data-tip]') ?? null
      hide(); lastHide.current = 0
    }
    document.addEventListener('pointerover', over)
    document.addEventListener('pointerout', out)
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('keydown', down, true)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('blur', hide)
    return () => {
      document.removeEventListener('pointerover', over)
      document.removeEventListener('pointerout', out)
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('keydown', down, true)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('blur', hide)
    }
  }, [tip])

  // hide when the element goes away or opens a menu
  useEffect(() => {
    if (!tip) return
    const id = window.setInterval(() => {
      // gone, opened a menu, or no longer needed (the rail peeked open and shows its labels)
      if (!tip.el.isConnected || !read(tip.el)) { cur.current = null; setTip(null) }
    }, 150)
    return () => window.clearInterval(id)
  }, [tip])

  return createPortal(tip ? <Bubble key={tip.label + (tip.kbd ?? '')} tip={tip} /> : null, document.body)
}

function Bubble({ tip }: { tip: Tip }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  useLayoutEffect(() => {
    const b = ref.current!.getBoundingClientRect(), r = tip.el.getBoundingClientRect()
    const vw = window.innerWidth, vh = window.innerHeight, gap = 6, pad = 8
    let side = tip.side
    if (side === 'bottom' && r.bottom + gap + b.height > vh - pad) side = 'top'
    if (side === 'top' && r.top - gap - b.height < pad) side = 'bottom'
    if (side === 'right' && r.right + gap + b.width > vw - pad) side = 'left'
    let x: number, y: number
    if (side === 'right' || side === 'left') {
      x = side === 'right' ? r.right + gap : r.left - gap - b.width
      y = r.top + r.height / 2 - b.height / 2
    } else {
      x = r.left + r.width / 2 - b.width / 2
      y = side === 'bottom' ? r.bottom + gap : r.top - gap - b.height
    }
    x = Math.max(pad, Math.min(vw - pad - b.width, x))
    y = Math.max(pad, Math.min(vh - pad - b.height, y))
    setPos({ x, y })
  }, [tip])
  return (
    <div ref={ref} role="tooltip" className="fixed z-[1000] pointer-events-none" style={{ left: pos?.x ?? -9999, top: pos?.y ?? -9999, visibility: pos ? 'visible' : 'hidden' }}>
      {/* measured before it is placed; it fades and scales in (.tip-in) once it has a position */}
      <TipBox className="max-w-[320px] w-max whitespace-normal leading-[16px] py-[5px]" style={pos ? undefined : { opacity: 0, transform: 'scale(0.97)' }}>{tip.label}{tip.kbd && <Kbd dark>{tip.kbd}</Kbd>}</TipBox>
    </div>
  )
}
