import { AnimatePresence, Reorder, useDragControls } from 'motion/react'
import { ChevronDown, Clock, Copy, GripVertical, Info, Plus, StickyNote, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { blocksOf, type Block, type Chapter, type Item } from './data'
import { Btn, Ic, Menu, cx, fmt, useToast } from './ui'
import { updateItem } from './store'

/* R1 "Expand in place" chapter editor (Ihor Dec 9, Figma VP/Chapter editor R1 1185:24769).
   The pencil on a chapter row opens this card right where the row was: title, start time (+ set to playhead),
   description, copy fields and callouts (drag to reorder, delete, add). Cancel / Save sit in a bar pinned to the
   bottom of the panel. Esc cancels, ⌘↵ saves. Nothing is written until Save. */

const parseTime = (v: string): number | null => {
  const m = v.trim().match(/^(?:(\d+):)?(\d{1,2})$/)
  if (!m) return null
  const s = (m[1] ? +m[1] * 60 : 0) + +m[2]
  return m[1] && +m[2] > 59 ? null : s
}
const uid = () => Math.random().toString(36).slice(2, 9)

/* Text inputs share one look: white, 1px line, coral focus ring (focus colour is coral, Ihor Nov 25) */
const FIELD = 'w-full bg-white border border-line rounded-[6px] px-2.5 text-[14px] text-ink placeholder:text-n400 outline-none transition-[border-color,box-shadow] duration-150 hover:border-line-hover focus:border-rec focus:shadow-[0_0_0_3px_var(--color-rec-subtle)]'

function AutoText({ value, onChange, className, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; className?: string; placeholder?: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => { const el = ref.current; if (!el) return; el.style.height = '0px'; el.style.height = el.scrollHeight + 'px' }, [value])
  return <textarea ref={ref} rows={1} value={value} placeholder={placeholder} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} className={cx('resize-none overflow-hidden block', className)} />
}

export function ChapterEditCard({ it, i, t, thumb, onClose }: { it: Item; i: number; t: number; thumb: ReactNode; onClose: () => void }) {
  const c = it.chapters[i]
  const toast = useToast()
  const [title, setTitle] = useState(c.title)
  const [start, setStart] = useState(fmt(c.start))
  const [desc, setDesc] = useState(c.desc ?? '')
  const [blocks, setBlocks] = useState<Block[]>(() => blocksOf(c).map((b) => ({ ...b })))
  const [adding, setAdding] = useState(false)
  const [fresh, setFresh] = useState<string | null>(null) /* a block just added gets the focus */
  const [err, setErr] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)

  const end = i < it.chapters.length - 1 ? it.chapters[i + 1].start : it.duration
  const playhead = Math.floor(t)

  /* Bring the whole card into view when it opens */
  useEffect(() => { root.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [])

  const save = () => {
    const s = parseTime(start)
    if (s === null) { setErr('Use minutes:seconds, like 1:12'); return }
    if (s >= it.duration) { setErr(`The video ends at ${fmt(it.duration)}`); return }
    if (it.chapters.some((o, k) => k !== i && o.start === s)) { setErr(`Another chapter already starts at ${fmt(s)}`); return }
    const clean = blocks.filter((b) => (b.kind === 'copy' ? b.value.trim() || b.label.trim() : b.text.trim()))
    const copies = clean.filter((b): b is Extract<Block, { kind: 'copy' }> => b.kind === 'copy')
    const name = title.trim() || `Chapter ${i + 1}`
    const next: Chapter = {
      ...c, title: name, unnamed: c.unnamed && name === c.title, start: s, desc: desc.trim() || undefined, blocks: clean,
      /* keep the older fields in step for views that still read them (article) */
      copy: copies[0] && { label: copies[0].label, value: copies[0].value }, copy2: copies[1] && { label: copies[1].label, value: copies[1].value },
    }
    const chapters = it.chapters.map((o, k) => (k === i ? next : o)).sort((a, b) => a.start - b.start)
    updateItem(it.id, { chapters })
    toast({ text: 'Chapter saved' })
    onClose()
  }
  const remove = () => {
    const before = it.chapters
    updateItem(it.id, { chapters: before.filter((_, k) => k !== i) })
    toast({ text: `Deleted “${c.title}”`, icon: Trash2, action: { label: 'Undo', onClick: () => updateItem(it.id, { chapters: before }) } })
    onClose()
  }
  const patch = (id: string, p: Partial<Block>) => setBlocks((bs) => bs.map((b) => (b.id === id ? ({ ...b, ...p } as Block) : b)))
  const add = (kind: Block['kind']) => { const id = uid(); setFresh(id); setBlocks((bs) => [...bs, kind === 'copy' ? { id, kind, label: '', value: '' } : { id, kind, tone: 'tip', text: '' }]) }

  return (
    <div ref={root} className="ch-edit-card my-1 rounded-[12px] bg-subtle p-2 pb-0 flex flex-col"
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose() }
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save() }
        e.stopPropagation() /* keep player shortcuts (space, arrows) out of the fields */
      }}>
      <div className="flex gap-3">
        {thumb}
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus onFocus={(e) => e.target.select()} placeholder={`Chapter ${i + 1}`}
            aria-label="Chapter title" className={cx(FIELD, 'h-9 font-medium')} />
          <div className="flex items-center gap-1">
            <label className={cx(FIELD.replace('w-full ', ''), 'h-8 w-[84px] pl-2 pr-2 flex items-center gap-1.5 focus-within:border-rec focus-within:shadow-[0_0_0_3px_var(--color-rec-subtle)]', err && 'border-danger')}>
              <Ic icon={Clock} size={14} className="text-secondary shrink-0" />
              <input value={start} onChange={(e) => { setStart(e.target.value); setErr(null) }} aria-label="Start time" className="w-full bg-transparent outline-none font-mono text-[13px] tnum" />
            </label>
            {playhead !== parseTime(start) && <Btn size="sm" kind="ghost" onClick={() => { setStart(fmt(playhead)); setErr(null) }} title="Start this chapter where the video is now">Set to {fmt(playhead)}</Btn>}
          </div>
        </div>
      </div>
      {err ? <div className="mt-1.5 ml-[116px] text-[12px] text-danger">{err}</div> : <div className="mt-1.5 ml-[116px] text-[12px] text-secondary tnum">Ends at {fmt(end)}</div>}

      <AutoText value={desc} onChange={setDesc} placeholder="Describe what happens in this chapter (optional)"
        className={cx(FIELD, 'mt-3 py-2 text-[13px] leading-[19px]')} />

      <Reorder.Group axis="y" values={blocks} onReorder={setBlocks} className="flex flex-col gap-2 mt-2">
        <AnimatePresence initial={false}>
          {blocks.map((b) => <BlockEditor key={b.id} b={b} focus={fresh === b.id} onChange={(p) => patch(b.id, p)} onDelete={() => setBlocks((bs) => bs.filter((x) => x.id !== b.id))} />)}
        </AnimatePresence>
      </Reorder.Group>

      <div className="relative mt-1.5 mb-2">
        <Btn size="sm" kind="ghost" icon={Plus} onClick={() => setAdding((v) => !v)} aria-expanded={adding}>Add copy field or callout</Btn>
        <AnimatePresence>
          {adding && <Menu className="left-0 top-9" width={260} onClose={() => setAdding(false)} items={[
            { label: 'Copy field', icon: Copy, sub: 'Text people copy in one click', onClick: () => add('copy') },
            { label: 'Callout', icon: StickyNote, sub: 'A tip or a heads up', onClick: () => add('callout') },
          ]} />}
        </AnimatePresence>
      </div>

      {/* Save bar: sticks to the bottom of the panel while the card is taller than the view (Figma R1 footer) */}
      <div className="sticky bottom-0 -mx-2 mt-1 px-2 py-2.5 bg-white border-t border-divider rounded-b-[12px] flex items-center gap-1.5 z-10">
        <Btn size="sm" kind="ghost" icon={Trash2} onClick={remove}>Delete chapter</Btn>
        <span className="flex-1" />
        <Btn size="sm" kind="ghost" onClick={onClose}>Cancel</Btn>
        <Btn size="sm" kind="primary" onClick={save} title="Save (⌘↵)">Save</Btn>
      </div>
    </div>
  )
}

const TONES = { tip: { label: 'Tip', icon: Info, cls: 'bg-accent-subtle', ic: 'text-accent' }, warning: { label: 'Heads up', icon: TriangleAlert, cls: 'bg-warning-subtle', ic: 'text-warning' } } as const

function BlockEditor({ b, focus, onChange, onDelete }: { b: Block; focus?: boolean; onChange: (p: Partial<Block>) => void; onDelete: () => void }) {
  const drag = useDragControls()
  const [toneOpen, setToneOpen] = useState(false)
  return (
    <Reorder.Item value={b} dragListener={false} dragControls={drag} as="div"
      initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
      className="bg-white border border-line rounded-[10px] pl-2.5 pr-1.5 pt-1 pb-2.5 flex flex-col gap-1.5 relative">
      <div className="flex items-center gap-1.5 h-8">
        <button onPointerDown={(e) => drag.start(e)} className="cursor-grab active:cursor-grabbing text-n400 hover:text-secondary touch-none" aria-label="Drag to reorder"><Ic icon={GripVertical} size={14} /></button>
        {b.kind === 'copy' ? <span className="text-[12px] font-medium text-secondary">Copy field</span> : (
          <div className="relative">
            <button onClick={() => setToneOpen((v) => !v)} className="h-6 px-1 -ml-1 rounded-[6px] hover:bg-subtle inline-flex items-center gap-0.5 text-[12px] font-medium text-secondary">
              {TONES[b.tone].label}<Ic icon={ChevronDown} size={12} />
            </button>
            <AnimatePresence>
              {toneOpen && <Menu className="left-0 top-7" width={180} onClose={() => setToneOpen(false)} items={(['tip', 'warning'] as const).map((k) => ({ label: TONES[k].label, icon: TONES[k].icon, checked: b.tone === k, onClick: () => onChange({ tone: k }) }))} />}
            </AnimatePresence>
          </div>
        )}
        <span className="flex-1" />
        <button onClick={onDelete} className="size-7 rounded-[6px] grid place-items-center text-secondary hover:text-ink hover:bg-subtle" aria-label="Delete block"><Ic icon={Trash2} size={15} /></button>
      </div>
      {b.kind === 'copy' ? (<>
        <AutoText value={b.label} autoFocus={focus} onChange={(v) => onChange({ label: v })} placeholder="What to do with it, e.g. Paste this into the search field"
          className={cx(FIELD, 'py-1.5 text-[13px] leading-[19px] mr-1')} />
        <div className={cx(FIELD, 'mr-1 bg-subtle h-9 flex items-center gap-2 pr-1.5 focus-within:border-rec focus-within:shadow-[0_0_0_3px_var(--color-rec-subtle)]')}>
          <input value={b.value} onChange={(e) => onChange({ value: e.target.value })} placeholder="Text to copy" aria-label="Text to copy" className="flex-1 min-w-0 bg-transparent outline-none font-mono text-[13px]" />
          <Ic icon={Copy} size={14} className="text-secondary shrink-0" />
        </div>
      </>) : (
        <div className={cx('mr-1 rounded-[6px] flex gap-2 pl-2.5 pr-2 py-2 border border-line focus-within:border-rec focus-within:shadow-[0_0_0_3px_var(--color-rec-subtle)] transition-[border-color,box-shadow] duration-150', TONES[b.tone].cls)}>
          <Ic icon={TONES[b.tone].icon} size={16} className={cx('mt-[1px] shrink-0', TONES[b.tone].ic)} />
          <AutoText value={b.text} autoFocus={focus} onChange={(v) => onChange({ text: v })} placeholder={b.tone === 'tip' ? 'A tip that saves people time' : 'Something people should watch out for'}
            className="w-full bg-transparent outline-none text-[13px] leading-[19px] text-ink placeholder:text-n500" />
        </div>
      )}
    </Reorder.Item>
  )
}

/* Read-only callout, used in the chapter details and the article */
export function CalloutView({ tone, text }: { tone: 'tip' | 'warning'; text: string }) {
  return (
    <div className={cx('rounded-[8px] flex gap-2 px-3 py-2.5', TONES[tone].cls)}>
      <Ic icon={TONES[tone].icon} size={16} className={cx('mt-[2px] shrink-0', TONES[tone].ic)} />
      <p className="text-[14px] leading-[21px] text-ink whitespace-pre-line">{text}</p>
    </div>
  )
}

