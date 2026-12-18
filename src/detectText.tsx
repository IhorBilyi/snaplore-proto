/* Detect text (doc S10, old Snaplore "+AI › Detect Text"): pause the video and select / copy the text recognised in the frame.
   Player control "Detect text" (T) pauses and lays the recognised lines over the frame as boxes. Click a line to select it,
   drag to select several (Shift / ⌘ adds), ⌘A selects all, ⌘C or Copy copies them in reading order. "All text" opens the
   whole frame's text as plain selectable text for copying part of a line. Playing, seeking to another frame or Esc closes it. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Copy, ScanText, X, AlignLeft } from 'lucide-react'
import { Ic, Kbd, cx, useToast } from './ui'
import { OCR, type OcrLine } from './ocrData'

export const DetectTextIcon = ScanText

type Box = { left: number; top: number; w: number; h: number }
type Rect = { x0: number; y0: number; x1: number; y1: number }

/* The frame is drawn object-cover, pinned to the top: work out where the image really sits inside the player */
function useImageBox(ref: React.RefObject<HTMLDivElement | null>, ar: number) {
  const [box, setBox] = useState<Box | null>(null)
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return
    const calc = () => {
      const W = el.clientWidth, H = el.clientHeight
      const w = Math.max(W, H * ar), h = w / ar
      setBox({ left: (W - w) / 2, top: 0, w, h })
    }
    calc()
    const ro = new ResizeObserver(calc); ro.observe(el)
    return () => ro.disconnect()
  }, [ref, ar])
  return box
}

const copyText = async (text: string) => { try { await navigator.clipboard.writeText(text) } catch { /* prototype: clipboard may be blocked, the toast still shows */ } }

export function TextLayer({ img, onClose }: { img: string; onClose: () => void }) {
  const data = OCR[img]
  const lines: OcrLine[] = useMemo(() => data?.lines ?? [], [data])
  const ref = useRef<HTMLDivElement>(null)
  const box = useImageBox(ref, data?.ar ?? 16 / 9)
  const toast = useToast()
  const [ready, setReady] = useState(false)
  const [sel, setSel] = useState<Set<number>>(new Set())
  const [drag, setDrag] = useState<Rect | null>(null)
  const [all, setAll] = useState(false)
  useEffect(() => { setReady(false); setSel(new Set()); const t = setTimeout(() => setReady(true), 650); return () => clearTimeout(t) }, [img])

  // only the lines that are actually on screen (the frame can be cropped at the bottom)
  const visible = useMemo(() => {
    if (!box || !ref.current) return lines.map((_, i) => i)
    const H = ref.current.clientHeight
    return lines.map((l, i) => ((l.y + l.h) * box.h + box.top <= H + 2 ? i : -1)).filter((i) => i >= 0)
  }, [lines, box])
  const textOf = (ix: number[]) => ix.slice().sort((a, b) => a - b).map((i) => lines[i].t).join('\n')

  const copy = (ix: number[]) => {
    if (!ix.length) return
    copyText(textOf(ix))
    toast({ text: ix.length === 1 ? 'Text copied' : `${ix.length} lines copied`, icon: Copy })
  }

  /* keys win over the player's own while text is shown (Esc would otherwise leave full screen) */
  const st = useRef({ sel, visible, all }); st.current = { sel, visible, all }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return
      const mod = e.metaKey || e.ctrlKey
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopImmediatePropagation()
        if (st.current.all) setAll(false); else if (st.current.sel.size) setSel(new Set()); else onClose()
      } else if (mod && e.key.toLowerCase() === 'a' && !st.current.all) {
        e.preventDefault(); e.stopImmediatePropagation(); setSel(new Set(st.current.visible))
      } else if (mod && e.key.toLowerCase() === 'c' && st.current.sel.size && !window.getSelection()?.toString()) {
        e.preventDefault(); e.stopImmediatePropagation(); copy([...st.current.sel])
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const frac = (e: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left - box!.left) / box!.w, y: (e.clientY - r.top - box!.top) / box!.h }
  }
  const hits = (r: Rect) => {
    const x0 = Math.min(r.x0, r.x1), x1 = Math.max(r.x0, r.x1), y0 = Math.min(r.y0, r.y1), y1 = Math.max(r.y0, r.y1)
    return visible.filter((i) => { const l = lines[i]; return l.x < x1 && l.x + l.w > x0 && l.y < y1 && l.y + l.h > y0 })
  }
  const down = (e: React.PointerEvent) => {
    e.stopPropagation()
    if (!box || !ready || e.button !== 0) return
    const add = e.shiftKey || e.metaKey || e.ctrlKey
    const line = (e.target as HTMLElement).closest('[data-line]')?.getAttribute('data-line')
    const p0 = frac(e); const sx = e.clientX, sy = e.clientY
    const base = add ? new Set(sel) : new Set<number>()
    let moved = false
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return
      moved = true
      const p = frac(ev); const r = { x0: p0.x, y0: p0.y, x1: p.x, y1: p.y }
      setDrag(r); setSel(new Set([...base, ...hits(r)]))
    }
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up)
      setDrag(null)
      if (moved) return
      if (line == null) { if (!add) setSel(new Set()); return }
      const i = +line
      if (add) { const s = new Set(sel); if (s.has(i)) s.delete(i); else s.add(i); setSel(s) } else setSel(sel.size === 1 && sel.has(i) ? new Set() : new Set([i]))
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }

  const n = sel.size
  const none = ready && !visible.length
  return (
    <motion.div ref={ref} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.18 }}
      className={cx('absolute inset-0 z-[5] cursor-crosshair', drag && 'select-none')} onPointerDown={down} onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
      role="region" aria-label="Text in this frame">
      <div className="absolute inset-0 bg-[#19181866] pointer-events-none" />
      {/* scan: a coral line sweeps the frame once while text is detected */}
      {!ready && <motion.div initial={{ top: '0%' }} animate={{ top: '100%' }} transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1] }}
        className="absolute inset-x-0 h-16 -translate-y-full pointer-events-none" style={{ background: 'linear-gradient(to bottom, transparent, rgba(224,80,58,0.28))', borderBottom: '2px solid var(--color-rec-bright)' }} />}
      {box && ready && visible.map((i, k) => {
        const l = lines[i]; const on = sel.has(i)
        return (
          <motion.div key={i} data-line={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.16, delay: Math.min(k * 0.008, 0.2) }}
            className={cx('absolute rounded-[4px] cursor-text transition-colors',
              on ? 'bg-[rgba(224,80,58,0.32)] outline outline-2 outline-rec-bright' : 'bg-white/14 outline outline-1 outline-white/55 hover:bg-white/28 hover:outline-white')}
            style={{ left: box.left + l.x * box.w - 3, top: box.top + l.y * box.h - 2, width: l.w * box.w + 6, height: l.h * box.h + 4 }} />
        )
      })}
      {drag && box && (() => {
        const x0 = Math.min(drag.x0, drag.x1), y0 = Math.min(drag.y0, drag.y1)
        return <div className="absolute border border-rec-bright bg-[rgba(224,80,58,0.10)] rounded-[2px] pointer-events-none"
          style={{ left: box.left + x0 * box.w, top: box.top + y0 * box.h, width: Math.abs(drag.x1 - drag.x0) * box.w, height: Math.abs(drag.y1 - drag.y0) * box.h }} />
      })()}

      {/* toolbar, bottom centre (captions are hidden while text is shown); fades out of the way while dragging */}
      <div className={cx("absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 h-10 pl-3 pr-1 rounded-full bg-inverse/95 text-white shadow-popup text-[13px] whitespace-nowrap cursor-default transition-opacity", drag && "opacity-0 pointer-events-none")}
        onPointerDown={(e) => e.stopPropagation()}>
        <Ic icon={ScanText} size={16} className="text-white/80" />
        <span className="font-medium px-1.5 tnum">
          {!ready ? 'Detecting text…' : none ? 'No text found in this frame' : n ? `${n} ${n === 1 ? 'line' : 'lines'} selected` : 'Click or drag to select text'}
        </span>
        {ready && !none && <>
          <span className="w-px h-5 bg-white/15 mx-1" />
          {n < visible.length && <TBtn onClick={() => setSel(new Set(visible))} kbd="⌘A">Select all</TBtn>}
          <TBtn onClick={() => setAll(true)} icon={AlignLeft}>All text</TBtn>
          <button onClick={() => copy(n ? [...sel] : visible)} className="press h-8 px-3 rounded-full bg-rec-bright hover:bg-rec text-white font-medium flex items-center gap-1.5">
            <Ic icon={Copy} size={14} />{n ? 'Copy' : 'Copy all'}
          </button>
        </>}
        <button onClick={onClose} aria-label="Close detect text" data-tip="Close" data-kbd="Esc" className="press size-8 rounded-full flex items-center justify-center hover:bg-inv-control active:bg-inv-control-pressed"><Ic icon={X} size={16} /></button>
      </div>

      {/* All text: the frame's text as plain text, to select part of a line */}
      <AnimatePresence>
        {all && (
          <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12, transition: { duration: 0.1 } }} transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute right-3 top-3 bottom-16 w-[320px] max-w-[calc(100%-24px)] bg-canvas text-ink rounded-[14px] shadow-popup flex flex-col overflow-hidden cursor-default">
            <div className="h-12 pl-4 pr-2 flex items-center gap-2 border-b border-divider shrink-0">
              <span className="text-[14px] font-semibold flex-1">Text in this frame</span>
              <button onClick={() => copy(visible)} className="press h-8 px-2.5 rounded-[8px] hover:bg-muted-hover text-[13px] font-medium flex items-center gap-1.5"><Ic icon={Copy} size={14} />Copy all</button>
              <button onClick={() => setAll(false)} aria-label="Close all text" className="press size-8 rounded-[8px] hover:bg-muted-hover flex items-center justify-center"><Ic icon={X} size={16} /></button>
            </div>
            <div className="flex-1 overflow-auto px-4 py-3 text-[14px] leading-[22px] whitespace-pre-wrap select-text cursor-text">{textOf(visible)}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function TBtn({ onClick, children, icon, kbd }: { onClick: () => void; children: React.ReactNode; icon?: typeof Copy; kbd?: string }) {
  return (
    <button onClick={onClick} className="press h-8 px-2.5 rounded-full hover:bg-inv-control active:bg-inv-control-pressed font-medium flex items-center gap-1.5">
      {icon && <Ic icon={icon} size={14} />}{children}{kbd && <Kbd dark>{kbd}</Kbd>}
    </button>
  )
}
