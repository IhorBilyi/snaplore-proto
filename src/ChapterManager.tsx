import { AnimatePresence, Reorder, motion, useDragControls } from 'motion/react'
import {
  ArrowDown, ArrowUp, Bookmark, GripVertical, Merge, MoreHorizontal, Pencil, Plus, Redo2, RotateCcw, Scissors, Trash2, Undo2, Volume2, Maximize, X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Btn, Ic, Kbd, Menu, ToastCard, PauseIcon, PlayIcon, TipBox, cx, fmt, useInterval, useKey, useSize } from './ui'

/** A part is a piece of the timeline with its own trim handles. Split makes parts.
 *  A chapter is a label that starts on a part (`ch`) and runs until the next part that starts a chapter. */
export type Seg = { id: string; title: string; src0: number; src1: number; t0: number; t1: number; img: string; ch?: { id: string; title: string; auto?: boolean } }
type ChapterView = Seg & { first: number; last: number }
export type CMResult = { chapters: { title: string; start: number; img: string }[]; duration: number }

let sid = 0
const nid = () => `s${++sid}`

/* deterministic pseudo waveform */
const amp = (t: number) => {
  const x = Math.sin(t * 12.9898) * 43758.5453
  const r = x - Math.floor(x)
  return 0.25 + 0.75 * Math.abs(Math.sin(t * 0.9) * 0.6 + r * 0.55)
}

export function ChapterManager({ title, duration, chapters, images, onClose, onSave, onRerecord, initialChapter }: {
  initialChapter?: number
  title: string
  duration: number
  chapters: { title: string; start: number }[]
  images: string[]
  onClose: () => void
  onSave: (r: CMResult) => void
  onRerecord?: (index: number) => void
}) {
  const init = useMemo<Seg[]>(() => {
    if (!chapters.length) return [{ id: nid(), title: '', src0: 0, src1: duration, t0: 0, t1: duration, img: images[0] }]
    return chapters.map((c, i) => {
      const end = i < chapters.length - 1 ? chapters[i + 1].start : duration
      return { id: nid(), title: c.title, src0: c.start, src1: end, t0: c.start, t1: end, img: images[i % images.length], ch: { id: nid(), title: c.title, auto: /^Chapter \d+$/.test(c.title) } }
    })
  }, []) // eslint-disable-line
  const [segs, setSegsRaw] = useState<Seg[]>(init)
  const noCh = !segs.some((x) => x.ch)
  const [hist, setHist] = useState<{ past: Seg[][]; future: Seg[][] }>({ past: [], future: [] })
  /* initialChapter: opened from a chapter's Trim (Ihor Dec 9), select that chapter and park the playhead at its start */
  const i0 = initialChapter !== undefined ? Math.max(0, Math.min(initialChapter, init.length - 1)) : Math.min(1, init.length - 1)
  const [sel, setSel] = useState(i0)
  const [p, setP] = useState(() => (initialChapter !== undefined ? init[i0].src0 - init[0].src0 : (init[i0].src0 + 12 - init[0].src0)) || 0) // playhead on full timeline
  const [playing, setPlaying] = useState(false)
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [footToast, setFootToast] = useState<{ text: string; undo: boolean; icon?: LucideIcon; id: number } | null>(null)
  const [splitHover, setSplitHover] = useState(false)
  const [hoverX, setHoverX] = useState<number | null>(null)
  const [drag, setDrag] = useState<{ side: 'l' | 'r'; id: string } | null>(null)
  const dirty = hist.past.length > 0
  const justDragged = useRef(false)

  /* Keep the model valid: if any chapter exists, the first part must start one. */
  const fix = (next: Seg[], fallback?: Seg['ch']) => {
    if (next.length && !next[0].ch && next.some((x) => x.ch)) next = [{ ...next[0], ch: fallback ?? { id: nid(), title: 'Chapter 1', auto: true } }, ...next.slice(1)]
    return next
  }
  const commit = (next: Seg[]) => {
    setHist((h) => ({ past: [...h.past, segs], future: [] }))
    setSegsRaw(next)
  }
  const undo = () => setHist((h) => {
    if (!h.past.length) return h
    const prev = h.past[h.past.length - 1]
    setSegsRaw(prev); setFootToast(null)
    return { past: h.past.slice(0, -1), future: [segs, ...h.future] }
  })
  const redo = () => setHist((h) => {
    if (!h.future.length) return h
    const nx = h.future[0]
    setSegsRaw(nx)
    return { past: [...h.past, segs], future: h.future.slice(1) }
  })
  const toast = (text: string, icon?: LucideIcon, undoable = true) => { setFootToast({ text, icon, undo: undoable, id: Date.now() }) }

  /* layout on the full timeline (untrimmed lengths, in list order) */
  const lens = segs.map((s) => s.src1 - s.src0)
  const full = lens.reduce((a, b) => a + b, 0)
  const starts = lens.reduce<number[]>((acc, _l, i) => [...acc, i ? acc[i - 1] + lens[i - 1] : 0], [])
  const kept = segs.reduce((a, s) => a + (s.t1 - s.t0), 0)
  const [tlRef, tl] = useSize<HTMLDivElement>()
  const GAP = 4
  const usable = Math.max(1, tl.w - GAP * (segs.length - 1))
  const px = (t: number) => (t / full) * usable
  const segLeft = (i: number) => px(starts[i]) + GAP * i
  const xToP = (x: number) => {
    for (let i = 0; i < segs.length; i++) {
      const l = segLeft(i), w = px(lens[i])
      if (x <= l + w + GAP / 2 || i === segs.length - 1) return Math.max(0, Math.min(full, starts[i] + ((Math.max(l, Math.min(x, l + w)) - l) / w) * lens[i]))
    }
    return 0
  }
  const pToX = (pp: number) => {
    for (let i = 0; i < segs.length; i++) if (pp <= starts[i] + lens[i] || i === segs.length - 1) return segLeft(i) + px(pp - starts[i])
    return 0
  }
  /* shortest part we allow: 0.3 s, or 6 px on screen for long recordings */
  const minT = Math.max(0.3, (6 * full) / usable)
  const segAt = (pp: number) => { for (let i = 0; i < segs.length; i++) if (pp < starts[i] + lens[i]) return i; return segs.length - 1 }
  const curSeg = segAt(p)
  const srcAt = (pp: number) => { const i = segAt(pp); return segs[i].src0 + (pp - starts[i]) }

  /* playback, skipping trimmed parts */
  useInterval(() => {
    setP((pp) => {
      let n = pp + 0.1
      const i = segAt(n), s = segs[i], src = s.src0 + (n - starts[i])
      if (src < s.t0) n = starts[i] + (s.t0 - s.src0)
      if (src >= s.t1) { if (i === segs.length - 1) { setPlaying(false); return pp } n = starts[i + 1] + (segs[i + 1].t0 - segs[i + 1].src0) }
      return n
    })
  }, playing ? 100 : null)
  const playedSoFar = (() => { let a = 0; for (let i = 0; i < curSeg; i++) a += segs[i].t1 - segs[i].t0; return a + Math.max(0, Math.min(segs[curSeg].t1, srcAt(p)) - segs[curSeg].t0) })()

  /* actions */
  /* chapters derived from parts */
  const chaptersV: ChapterView[] = []
  segs.forEach((x, i) => {
    if (x.ch) chaptersV.push({ ...x, id: x.ch.id, title: x.ch.auto ? `Chapter ${chaptersV.length + 1}` : x.ch.title, first: i, last: i })
    else if (chaptersV.length) chaptersV[chaptersV.length - 1].last = i
  })
  const keptBefore = (i: number) => segs.slice(0, i).reduce((a, x) => a + (x.t1 - x.t0), 0)
  const chapterOf = (i: number) => chaptersV.findIndex((c) => i >= c.first && i <= c.last)

  /* Split: cut the part under the playhead in two. Never creates a chapter. */
  const cutAt = (pp: number) => {
    const i = segAt(pp), x = segs[i], at = segs[i].src0 + (pp - starts[i])
    if (at - x.src0 < minT || x.src1 - at < minT) return null
    const a: Seg = { ...x, src1: at, t1: Math.min(x.t1, at) }
    const b: Seg = { ...x, id: nid(), src0: at, t0: Math.max(x.t0, at), ch: undefined }
    return { i, at, next: [...segs.slice(0, i), a, b, ...segs.slice(i + 1)] }
  }
  /* Split / Add chapter act where the hover marker is; without a hover they use the playback position. */
  const splitPos = () => (hoverX != null && !drag ? xToP(hoverX) : p)
  const doSplit = () => {
    const r = cutAt(splitPos())
    if (!r) { toast('Already split here. Move the playhead to split.', Scissors, false); return }
    commit(r.next); setSel(r.i + 1)
    toast(`Split at ${fmt(r.at)}`, Scissors)
  }
  /* Add chapter: start a new chapter at the playhead (cutting a part only if needed). */
  const addChapter = () => {
    const pp = splitPos(), i = segAt(pp), at = segs[i].src0 + (pp - starts[i])
    const title = 'Chapter'
    let next: Seg[], at2 = at, ni: number
    // At (or right next to) the start of a part: the chapter starts on that part, no cut needed.
    const j = at - segs[i].src0 < minT ? i : segs[i].src1 - at < minT && i + 1 < segs.length ? i + 1 : -1
    if (j >= 0) {
      if (segs[j].ch) { toast('A chapter already starts here. Move the playhead first.', Bookmark, false); return }
      next = segs.map((x, k) => (k === j ? { ...x, ch: { id: nid(), title, auto: true } } : x)); ni = j; at2 = segs[j].src0
    } else {
      const r = cutAt(pp)
      if (!r) { toast('Move the playhead to add a chapter.', Bookmark, false); return }
      next = r.next.map((x, k) => (k === r.i + 1 ? { ...x, ch: { id: nid(), title, auto: true }, img: images[(chaptersV.length + 1) % images.length] } : x)); ni = r.i + 1
    }
    commit(fix(next)); setSel(ni)
    toast(`Chapter added at ${fmt(at2)}`, Bookmark)
  }
  /* Delete part (toolbar): removes that footage. A chapter label it carried moves to the next part of the same chapter. */
  const deletePart = (i = sel) => {
    if (segs.length <= 1) return
    const gone = segs[i]
    let next = segs.filter((_, j) => j !== i)
    if (gone.ch && next[i] && !next[i].ch) next = next.map((x, j) => (j === i ? { ...x, ch: gone.ch } : x))
    commit(fix(next, gone.ch)); setSel(Math.max(0, Math.min(i, next.length - 1)))
    toast('Part deleted', Trash2)
  }
  /* Delete chapter (list menu): removes the chapter and all its parts. */
  const deleteChapter = (ci: number) => {
    const c = chaptersV[ci]; if (!c || segs.length - (c.last - c.first + 1) < 1) return
    const next = segs.filter((_, j) => j < c.first || j > c.last)
    commit(fix(next)); setSel(Math.max(0, Math.min(c.first, next.length - 1)))
    toast(`${c.title || 'Chapter'} deleted`, Trash2)
  }
  /* Version B step menu, for chapters: Move up / Move down (same as dragging) and Merge with next (its parts join this chapter) */
  const moveChapter = (ci: number, d: -1 | 1) => {
    const j = ci + d; if (j < 0 || j >= chaptersV.length) return
    const order = [...chaptersV]; [order[ci], order[j]] = [order[j], order[ci]]
    const groups = order.map((c) => segs.slice(c.first, c.last + 1))
    commit(groups.flat())
    const moved = chaptersV[ci]; setSel(groups.slice(0, j).reduce((a, g) => a + g.length, 0))
    toast(`${moved.title || 'Chapter'} moved ${d < 0 ? 'up' : 'down'}`, d < 0 ? ArrowUp : ArrowDown)
  }
  const mergeChapter = (ci: number) => {
    const c = chaptersV[ci], n = chaptersV[ci + 1]; if (!c || !n) return
    commit(segs.map((x, k) => (k === n.first ? { ...x, ch: undefined } : x))); setSel(c.first)
    toast(`Merged with ${n.title || 'the next chapter'}`, Merge)
  }
  const rename = (chId: string, v: string) => { if (!v.trim() || v.trim() === chaptersV.find((c) => c.id === chId)?.title) { setRenaming(null); return }; commit(segs.map((x) => (x.ch?.id === chId ? { ...x, ch: v.trim() ? { ...x.ch, title: v.trim(), auto: false } : x.ch } : x))); setRenaming(null) }
  const reorderChapters = (order: ChapterView[]) => {
    const groups = order.map((c) => { const k = chaptersV.find((v) => v.id === c.id)!; return segs.slice(k.first, k.last + 1) })
    setSegsRaw(groups.flat())
  }

  useKey((e) => {
    if (confirm) return
    if (e.key.toLowerCase() === 's' && !e.metaKey) { e.preventDefault(); doSplit() }
    if (e.key.toLowerCase() === 'c' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); addChapter() }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() }
    if (e.key === ' ') { e.preventDefault(); setPlaying((v) => !v) }
    if (e.key === 'Escape' && !menuFor && !renaming) tryClose()
  })

  const tryClose = () => (dirty ? setConfirm(true) : onClose())
  const save = () => {
    setSaving(true); setPlaying(false)
    setTimeout(() => {
      let acc = 0
      segs.forEach((x) => { acc += x.t1 - x.t0 })
      const ch = chaptersV.map((c) => ({ title: c.title || 'Chapter', start: keptBefore(c.first), img: c.img }))
      onSave({ chapters: noCh ? [] : ch, duration: acc })
    }, 900)
  }

  /* trim drag */
  useEffect(() => {
    if (!drag) return
    const move = (e: PointerEvent) => {
      const r = tlRef.current!.getBoundingClientRect()
      const i = segs.findIndex((s) => s.id === drag.id)
      const s = segs[i]
      const local = ((e.clientX - r.left - segLeft(i)) / px(lens[i])) * lens[i] + s.src0
      setSegsRaw((ss) => ss.map((x) => x.id !== drag.id ? x : drag.side === 'l'
        ? { ...x, t0: Math.max(x.src0, Math.min(local, x.t1 - 1)) }
        : { ...x, t1: Math.min(x.src1, Math.max(local, x.t0 + 1)) }))
    }
    const up = () => { justDragged.current = true; setTimeout(() => { justDragged.current = false }, 0); setDrag(null) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
  }, [drag, segs, tl.w]) // eslint-disable-line

  const startDrag = (side: 'l' | 'r', id: string) => (e: React.PointerEvent) => {
    e.stopPropagation(); e.preventDefault()
    setHist((h) => ({ past: [...h.past, segs], future: [] }))
    setDrag({ side, id }); setSel(segs.findIndex((s) => s.id === id)); setPlaying(false)
  }

  const tickStep = full > 900 ? 120 : full > 400 ? 60 : full > 160 ? 20 : full > 60 ? 10 : 5
  const ticks: number[] = []; for (let t = 0; t <= full; t += tickStep) ticks.push(t)

  useEffect(() => {
    if (sel > segs.length - 1) setSel(segs.length - 1)
    if (p > full) setP(full)
  }, [segs]) // eslint-disable-line
  const selSeg = segs[sel] ?? segs[0]
  const previewImg = segs[curSeg]?.img ?? images[0]

  return (
    <motion.div className="absolute inset-0 z-[55] flex items-center justify-center p-[42px_60px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.14 } }}>
      <div className="absolute inset-0 bg-[#19181873]" />
      <motion.div initial={{ scale: 0.97, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.98, y: 6 }} transition={{ type: 'spring', duration: 0.34, bounce: 0 }}
        className="relative w-full max-w-[1320px] h-full max-h-[820px] bg-white rounded-[16px] shadow-popup flex flex-col overflow-hidden">
        {/* Header */}
        <div className="h-[52px] px-6 flex items-center justify-between border-b border-divider shrink-0">
          <div className="text-[14px] font-semibold">{title}</div>
          <button onClick={tryClose} aria-label="Close" className="h-8 w-9 rounded-[8px] border border-line-strong flex items-center justify-center hover:bg-subtle hover:border-line-hover"><Ic icon={X} /></button>
        </div>
        <div className="flex-1 flex min-h-0">
          {/* Chapter list */}
          <AnimatePresence initial={false}>
            {!noCh && (
              <motion.div initial={{ width: 0, opacity: 0 }} animate={{ width: 348, opacity: 1 }} exit={{ width: 0, opacity: 0 }} transition={{ duration: 0.26, ease: [0.77, 0, 0.175, 1] }}
                className="border-r border-divider overflow-y-auto overflow-x-hidden thin-scroll shrink-0">
                <div className="p-4 w-[348px]">
                  <Reorder.Group axis="y" values={chaptersV} onReorder={reorderChapters} className="flex flex-col gap-1">
                    {chaptersV.map((c, i) => (
                      <ChapterRow key={c.id} seg={c} index={i} start={keptBefore(c.first)} dur={keptBefore(c.last + 1) - keptBefore(c.first)}
                        selected={chapterOf(sel) === i} playing={chapterOf(curSeg) === i && playing}
                        menuOpen={menuFor === c.id} renaming={renaming === c.id}
                        onSelect={() => { setSel(c.first); setP(starts[c.first] + (segs[c.first].t0 - segs[c.first].src0)) }}
                        onMenu={() => setMenuFor(menuFor === c.id ? null : c.id)} onCloseMenu={() => setMenuFor(null)}
                        onRename={() => setRenaming(c.id)} onRenamed={(v) => rename(c.id, v)} onCancelRename={() => setRenaming(null)}
                        onDelete={() => deleteChapter(i)} onRerecord={() => onRerecord?.(i)}
                        onMoveUp={i > 0 ? () => moveChapter(i, -1) : undefined} onMoveDown={i < chaptersV.length - 1 ? () => moveChapter(i, 1) : undefined}
                        onMerge={i < chaptersV.length - 1 ? () => mergeChapter(i) : undefined}
                        onDragStart={() => setHist((h) => ({ past: [...h.past, segs], future: [] }))} />
                    ))}
                  </Reorder.Group>
                  <button onClick={addChapter} className="mt-3 w-full h-10 rounded-[8px] border border-line-strong flex items-center justify-center gap-2 text-[14px] font-medium hover:bg-subtle hover:border-line-hover">
                    <Ic icon={Plus} /> Add chapter
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {/* Preview + timeline */}
          <div className="flex-1 flex flex-col min-w-0">
            <div className="flex-1 flex items-center justify-center p-6 min-h-0 border-b border-divider">
              <div className="relative h-full max-h-[440px] aspect-[680/440] max-w-full rounded-[12px] overflow-hidden bg-inverse">
                <AnimatePresence mode="popLayout">
                  <motion.img key={previewImg} src={previewImg} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="absolute inset-0 size-full object-cover object-top" />
                </AnimatePresence>
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute inset-x-4 bottom-3 flex items-center gap-3 text-white">
                  <button onClick={() => setPlaying(!playing)} className="size-7 flex items-center justify-center">{playing ? <PauseIcon /> : <PlayIcon />}</button>
                  <span className="font-mono text-[12px] font-medium tnum">{fmt(playedSoFar)} / {fmt(kept)}</span>
                  <span className="flex-1" />
                  <Ic icon={Volume2} size={16} /><span className="w-10 h-[3px] rounded bg-white/90" />
                  <span className="font-mono text-[12px] font-medium bg-white text-ink rounded-[4px] px-1 leading-[16px]">1×</span>
                  <Ic icon={Maximize} size={16} />
                </div>
              </div>
            </div>
            {/* Toolbar */}
            <div className="px-4 pt-4 flex items-center gap-2 shrink-0">
              <ToolBtn icon={Undo2} label="Undo" onClick={undo} disabled={!hist.past.length} />
              <ToolBtn icon={Redo2} label="Redo" onClick={redo} disabled={!hist.future.length} />
              <span className="flex-1" />
              {noCh && <span className="text-[12px] text-secondary mr-2 tnum">{fmt(selSeg.t0)} – {fmt(selSeg.t1)}</span>}
              {noCh && <Btn size="sm" icon={Plus} onClick={addChapter}>Add chapter</Btn>}
              <Btn size="sm" icon={Scissors} onClick={doSplit} onMouseEnter={() => setSplitHover(true)} onMouseLeave={() => setSplitHover(false)} className={splitHover ? 'bg-muted' : ''}>Split</Btn>
              <Btn size="sm" icon={RotateCcw} onClick={() => onRerecord?.(noCh ? 0 : Math.max(0, chapterOf(sel)))}>Re-record</Btn>
              <Btn size="sm" icon={Trash2} onClick={() => deletePart()} disabled={segs.length <= 1}>Delete</Btn>
            </div>
            {/* Timeline */}
            <div className="px-4 pt-4 pb-[54px] shrink-0 select-none">
              <div className="relative h-[18px] text-[12px]">
                {!noCh && chaptersV.map((c, i) => (
                  <div key={c.id} className={cx('absolute top-0 truncate pr-2 font-medium', chapterOf(sel) === i ? 'text-ink' : 'text-secondary')}
                    style={{ left: segLeft(c.first), width: segLeft(c.last) + px(lens[c.last]) - segLeft(c.first) }}>
                    {i + 1} · {c.title}
                  </div>
                ))}
              </div>
              <div className="relative h-[18px] mt-2">
                {ticks.map((t) => <span key={t} className="absolute font-mono text-[12px] text-disabled tnum" style={{ left: Math.min(pToX(t), tl.w - 28) }}>{fmt(t)}</span>)}
              </div>
              <div ref={tlRef} className="relative h-16 mt-1.5 cursor-text"
                onMouseMove={(e) => setHoverX(e.clientX - e.currentTarget.getBoundingClientRect().left)} onMouseLeave={() => setHoverX(null)}
                onClick={(e) => { if (justDragged.current) return; const x = e.clientX - e.currentTarget.getBoundingClientRect().left; const np = xToP(x); setP(np); setSel(segAt(np)) }}>
                {segs.map((s, i) => {
                  /* Kept range is its own rounded block; cut-out ranges collapse to a thin strip (C5). */
                  const l = segLeft(i), k0 = l + px(s.t0 - s.src0), k1 = l + px(s.t1 - s.src0), end = l + px(lens[i])
                  const played = i < curSeg ? s.t1 - s.t0 : i === curSeg ? Math.max(0, Math.min(s.t1, srcAt(p)) - s.t0) : 0
                  return (
                    <div key={s.id}>
                      {k0 - l > 6 && <div className="absolute top-1/2 -translate-y-1/2 h-2.5 rounded-full bg-n200" style={{ left: l, width: k0 - l - 4 }} />}
                      <div className="absolute top-0 h-full rounded-[8px] bg-subtle border border-line overflow-hidden" style={{ left: k0, width: Math.max(2, k1 - k0) }}>
                        {played > 0 && <div className="absolute inset-y-0 left-0 bg-n150" style={{ width: px(played) }} />}
                        {/* The wave is drawn once for the whole chapter and the trimmed box only crops it, so its bars keep their place while a handle moves */}
                        <div className="absolute inset-y-0" style={{ left: l - k0, width: end - l }}><Wave seg={{ ...s, t0: s.src0, t1: s.src1 }} w={end - l} /></div>
                      </div>
                      {end - k1 > 6 && <div className="absolute top-1/2 -translate-y-1/2 h-2.5 rounded-full bg-n200" style={{ left: k1 + 4, width: end - k1 - 4 }} />}
                    </div>
                  )
                })}
                {/* Trim bracket on selected */}
                {selSeg && tl.w > 0 && (() => {
                  const i = sel, s = segs[i]
                  const l = segLeft(i) + px(s.t0 - s.src0), r = segLeft(i) + px(s.t1 - s.src0)
                  return (
                    <div className="absolute -top-0.5 -bottom-0.5 pointer-events-none" style={{ left: l - 10, width: r - l + 20 }}>
                      <div className="absolute inset-y-0 left-[10px] right-[10px] border-y-2 border-rec-bright" />
                      <Handle side="l" onPointerDown={startDrag('l', s.id)} />
                      <Handle side="r" onPointerDown={startDrag('r', s.id)} />
                    </div>
                  )
                })()}
                {/* Playback position (V1): plain ink line, the played part is washed grey above */}
                <div className="absolute -top-1.5 -bottom-1.5 -ml-px w-[2px] rounded-full bg-ink z-[4] pointer-events-none" style={{ left: pToX(p) }} />
                {/* Split preview while hovering the Split button */}
                {splitHover && !drag && (
                  <div className="absolute -top-1.5 -bottom-1.5 pointer-events-none" style={{ left: pToX(p) }}>
                    <div className="h-full border-l border-dashed border-rec-bright" />
                    <div className="absolute top-full z-10 -translate-x-1/2"><TipBox><>Split at {fmt(p)} <Kbd dark>S</Kbd></></TipBox></div>
                  </div>
                )}
                {/* Hover marker (P09): follows the mouse, or the trim handle while dragging */}
                {(() => {
                  let x: number | null = null, t = 0
                  if (drag) { const i = segs.findIndex((x2) => x2.id === drag.id), s = segs[i], tt = drag.side === 'l' ? s.t0 : s.t1; x = segLeft(i) + px(tt - s.src0); t = starts[i] + (tt - s.src0) }
                  else if (hoverX != null && !splitHover) { x = Math.max(0, Math.min(tl.w, hoverX)); t = xToP(x) }
                  if (x == null) return null
                  return (
                    <div className="absolute -top-1.5 -bottom-1.5 z-[6] pointer-events-none" style={{ left: x }}>
                      <div className="absolute inset-y-0 -left-px w-[2px] bg-ink" />
                      <div className="absolute bottom-full left-0 -translate-x-1/2 flex flex-col items-center">
                        <span className="bg-ink text-white font-mono font-medium text-[11px] leading-[14px] px-1.5 py-0.5 rounded-full tnum whitespace-nowrap">{fmt(t)}</span>
                        <svg width="8" height="5" viewBox="0 0 8 5" className="-mt-px text-ink" aria-hidden><path d="M0 0H8L4.8 4.4C4.4 4.9 3.6 4.9 3.2 4.4L0 0Z" fill="currentColor" /></svg>
                      </div>
                      {noCh && !drag && <div className="absolute top-full z-10 -translate-x-1/2"><TipBox><>Split at {fmt(t)} <Kbd dark>S</Kbd></></TipBox></div>}
                    </div>
                  )
                })()}
              </div>
            </div>
          </div>
        </div>
        {/* Footer */}
        <div className="relative h-[68px] px-6 border-t border-divider flex items-center gap-2 shrink-0">
          <div className="absolute left-1/2 -translate-x-1/2 bottom-3 z-10 pointer-events-none">
            <AnimatePresence>
              {footToast && (
                <motion.div key={footToast.id} initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 4, scale: 0.97, transition: { duration: 0.12 } }} transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}>
                  <ToastCard t={{ text: footToast.text, icon: footToast.icon, action: footToast.undo ? { label: 'Undo', onClick: undo } : undefined }}
                    onAction={undo} onDone={() => setFootToast((f) => (f?.id === footToast.id ? null : f))} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <span className="flex-1" />
          <Btn onClick={tryClose} disabled={saving}>Discard changes</Btn>
          <Btn kind="primary" onClick={save} loading={saving}>{saving ? 'Saving…' : 'Save'}</Btn>
        </div>
        {/* Discard confirm */}
        <AnimatePresence>
          {confirm && (
            <motion.div className="absolute inset-0 z-10 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
              <div className="absolute inset-0 bg-white/50" onClick={() => setConfirm(false)} />
              <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', duration: 0.32, bounce: 0 }} className="relative w-[420px] bg-white rounded-[16px] shadow-popup p-6 border border-line">
                <div className="text-[14px] font-medium">Discard changes?</div>
                <div className="text-[13px] text-secondary mt-2.5">Your trims, splits and chapter edits will be lost.</div>
                <div className="flex gap-2 mt-5">
                  <Btn onClick={() => setConfirm(false)}>Keep editing</Btn>
                  <Btn kind="primary" onClick={onClose}>Discard</Btn>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}

function Wave({ seg, w }: { seg: Seg; w: number }) {
  /* Bars run from edge to edge, 3.5 px from each, so the last one sits close to the trim handle and none touches it.
     The pixel or two left over is spread across all the gaps with a transform, because layout would round it into one. */
  const n = Math.max(4, Math.round((w - 5) / 4))
  const shift = Math.max(-0.5, (w - 9) / (n - 1) - 4)
  const len = seg.src1 - seg.src0
  return (
    <div className="absolute inset-y-0 -left-px px-[3.5px] flex items-center gap-[2px]" style={{ width: w }}>
      {Array.from({ length: n }, (_, k) => {
        const t = seg.src0 + (k / n) * len
        const kept = t >= seg.t0 && t <= seg.t1
        return <span key={k} className={cx('w-[2px] rounded-full shrink-0', kept ? 'bg-ink' : 'bg-n300')} style={{ height: `${Math.round(amp(t) * 70)}%`, transform: `translateX(${k * shift}px)` }} />
      })}
    </div>
  )
}

function Handle({ side, onPointerDown }: { side: 'l' | 'r'; onPointerDown: (e: React.PointerEvent) => void }) {
  return (
    <div onPointerDown={onPointerDown}
      className={cx('absolute inset-y-0 w-[10px] bg-rec-bright pointer-events-auto cursor-ew-resize flex items-center justify-center hover:bg-rec transition-colors',
        side === 'l' ? 'left-0 rounded-l-[6px]' : 'right-0 rounded-r-[6px]')}>
      <span className="w-[2px] h-4 bg-white rounded-full" />
    </div>
  )
}

function ToolBtn({ icon, label, onClick, disabled }: { icon: typeof Undo2; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} disabled={disabled}
      className="size-8 rounded-[6px] border border-line-strong flex items-center justify-center hover:bg-subtle disabled:text-disabled disabled:border-line disabled:hover:bg-white">
      <Ic icon={icon} />
    </button>
  )
}

function ChapterRow({ seg, index, start, dur, selected, playing, menuOpen, renaming, onSelect, onMenu, onCloseMenu, onRename, onRenamed, onCancelRename, onDelete, onRerecord, onDragStart, onMoveUp, onMoveDown, onMerge }: {
  seg: Seg; index: number; start: number; dur: number; selected: boolean; playing: boolean; menuOpen: boolean; renaming: boolean
  onSelect: () => void; onMenu: () => void; onCloseMenu: () => void; onRename: () => void; onRenamed: (v: string) => void; onCancelRename: () => void
  onDelete: () => void; onRerecord: () => void; onDragStart: () => void
  onMoveUp?: () => void; onMoveDown?: () => void; onMerge?: () => void
}) {
  const controls = useDragControls()
  const [hover, setHover] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => { if (renaming) setTimeout(() => { inputRef.current?.focus(); inputRef.current?.select() }, 0) }, [renaming])
  return (
    <Reorder.Item value={seg} dragListener={false} dragControls={controls} onDragStart={onDragStart}
      whileDrag={{ scale: 1.02, boxShadow: '0 8px 24px -4px rgba(15,18,26,0.18)', zIndex: 5 }}
      className={cx('relative rounded-[12px] bg-white', (hover || menuOpen || selected) && 'ring-1 ring-line-strong', menuOpen && 'z-20')}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div onClick={onSelect} className="flex items-center gap-2 p-2 pl-1 cursor-pointer">
        <button onPointerDown={(e) => controls.start(e)} className="w-6 h-10 flex items-center justify-center text-secondary cursor-grab active:cursor-grabbing touch-none" aria-label="Drag to reorder">
          <Ic icon={GripVertical} size={16} />
        </button>
        <div className="w-16 h-10 rounded-[6px] border border-line bg-cover bg-top shrink-0" style={{ backgroundImage: `url(${seg.img})` }} />
        <div className="flex-1 min-w-0 pl-1">
          {renaming ? (
            <input ref={inputRef} autoFocus defaultValue={seg.title} onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => { if (e.key === 'Enter') onRenamed((e.target as HTMLInputElement).value); if (e.key === 'Escape') onCancelRename() }}
              onBlur={(e) => onRenamed(e.target.value)}
              className="w-full h-7 px-2 -ml-2 rounded-[6px] border border-rec text-[14px] outline-none" />
          ) : (
            <div className="text-[14px] font-medium truncate">{index + 1}. {seg.title}</div>
          )}
          <div className="text-[12px] text-secondary mt-0.5 tnum">{playing ? <span className="text-rec">Playing · </span> : null}{fmt(start)}</div>
        </div>
        {(hover || menuOpen) && !renaming ? (
          <button onClick={(e) => { e.stopPropagation(); onMenu() }} className={cx('size-8 rounded-[8px] flex items-center justify-center hover:bg-muted', menuOpen && 'bg-muted')} aria-label="Chapter actions">
            <Ic icon={MoreHorizontal} />
          </button>
        ) : <span className="text-[12px] text-secondary font-mono tnum pr-2">{fmt(dur)}</span>}
      </div>
      <AnimatePresence>
        {menuOpen && (
          <Menu className="right-0 top-[54px]" width={200} onClose={onCloseMenu} items={[
            { label: 'Rename', icon: Pencil, onClick: onRename },
            { label: 'Re-record', icon: RotateCcw, onClick: onRerecord },
            ...(onMoveUp || onMoveDown || onMerge ? [{ divider: true, label: '' }] : []),
            ...(onMoveUp ? [{ label: 'Move up', icon: ArrowUp, onClick: onMoveUp }] : []),
            ...(onMoveDown ? [{ label: 'Move down', icon: ArrowDown, onClick: onMoveDown }] : []),
            ...(onMerge ? [{ label: 'Merge with next', icon: Merge, onClick: onMerge }] : []),
            { divider: true, label: '' },
            { label: 'Delete', icon: Trash2, danger: true, onClick: onDelete },
          ]} />
        )}
      </AnimatePresence>
    </Reorder.Item>
  )
}
