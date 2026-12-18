/* Rich text in documents (Ihor Dec 18, picked Figma 1540:3876 "B · Selection bubble + slash menu").
   No toolbar on the page, like Notion, Coda and Superhuman Docs. Select text in a block and a bubble appears above it:
   Turn into · Bold Italic Underline Strikethrough Code · Colour Link Comment · Ask AI. Blocks (tables, code, quote, files)
   live in the "/" menu (Doc.tsx). Inline marks are kept as html on the block; plain text stays alongside for search.
   Shortcuts: ⌘B ⌘I ⌘U ⌘⇧X ⌘E ⌘K ⌘\ (clear). Every tool has a tooltip with its shortcut (RTE/Tool 1540:3860). */
import { AnimatePresence, motion } from 'motion/react'
import {
  Baseline, Bold, Check, ChevronDown, Code, CornerDownLeft, Expand, Feather, Italic, Link, MessageSquare, RemoveFormatting, Shrink, Sparkles,
  SpellCheck, Strikethrough, Type, Underline, Unlink, WandSparkles, ListCollapse, MessageCircle, Smile, Languages, PenLine, ChevronRight, ChevronLeft, ArrowUp, type LucideIcon,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { TextKind } from './data'
import { AI_MS, LANGS, TONES, rewrite, type AiAct, type AiJob } from './aiText'
import { Btn, Ic, Spinner, T, cx } from './ui'

/* ---------- Blocks you can turn a line into (bubble › Turn into, and the "/" menu's Text group) ---------- */
export type Turn = { kind: TextKind; level?: 1 | 2 | 3 }
export const TURN_INTO: { label: string; to: Turn }[] = [
  { label: 'Text', to: { kind: 'p' } },
  { label: 'Heading 1', to: { kind: 'h', level: 1 } },
  { label: 'Heading 2', to: { kind: 'h', level: 2 } },
  { label: 'Heading 3', to: { kind: 'h', level: 3 } },
  { label: 'Bulleted list', to: { kind: 'li' } },
  { label: 'Numbered list', to: { kind: 'ol' } },
  { label: 'To-do list', to: { kind: 'todo' } },
  { label: 'Quote', to: { kind: 'quote' } },
  { label: 'Code block', to: { kind: 'code' } },
  { label: 'Callout', to: { kind: 'callout' } },
]
export const kindLabel = (kind: TextKind, level?: number) =>
  kind === 'h' ? `Heading ${level ?? 2}` : kind === 'copy' ? 'Copy field' : TURN_INTO.find((t) => t.to.kind === kind)?.label ?? 'Text'

/* ---------- Colours (Figma Menu · Colour 1542:4548): DS text colours and their subtle fills ---------- */
export const TEXT_COLOURS = [
  { name: 'Default', c: '#191818' }, { name: 'Grey', c: '#6b6868' }, { name: 'Red', c: '#cf432d' }, { name: 'Orange', c: '#a14a06' },
  { name: 'Green', c: '#166534' }, { name: 'Teal', c: '#0f7b6c' }, { name: 'Blue', c: '#2e5bff' }, { name: 'Purple', c: '#5b3a9e' },
]
export const HIGHLIGHTS = [
  { name: 'No highlight', c: 'transparent' }, { name: 'Grey', c: '#f1f0f0' }, { name: 'Red', c: '#fcedea' }, { name: 'Orange', c: '#fef3e2' },
  { name: 'Green', c: '#e8f5ec' }, { name: 'Teal', c: '#e3f3f0' }, { name: 'Blue', c: '#eef2ff' }, { name: 'Purple', c: '#f1edfa' },
]
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})` }

/* ---------- Ask AI on a selection (doc S2): prepared rewrites live in aiText.ts ---------- */
const AI_ACTS: { act: AiAct; label: string; icon: LucideIcon; sub?: 'tone' | 'lang' }[] = [
  { act: 'improve', label: 'Improve writing', icon: WandSparkles },
  { act: 'fix', label: 'Fix spelling and grammar', icon: SpellCheck },
  { act: 'shorter', label: 'Make shorter', icon: Shrink },
  { act: 'longer', label: 'Make longer', icon: Expand },
  { act: 'simplify', label: 'Simplify language', icon: Feather },
  { act: 'improve', label: 'Change tone', icon: MessageCircle, sub: 'tone' },
  { act: 'emojify', label: 'Emojify', icon: Smile },
  { act: 'improve', label: 'Translate', icon: Languages, sub: 'lang' },
  { act: 'summarize', label: 'Summarize', icon: ListCollapse },
  { act: 'continue', label: 'Continue writing', icon: PenLine },
]

/* ---------- Commands on the current selection ---------- */
const hostOf = (n: Node | null): HTMLElement | null => {
  const el = n && (n.nodeType === 1 ? (n as HTMLElement) : n.parentElement)
  return (el?.closest('[data-rte]') as HTMLElement | null) ?? null
}
const changed = (host: HTMLElement | null) => host?.dispatchEvent(new Event('input', { bubbles: true }))
const within = (n: Node, tag: string, host: HTMLElement) => {
  for (let el = n.nodeType === 1 ? (n as HTMLElement) : n.parentElement; el && el !== host; el = el.parentElement) if (el.tagName === tag) return el
  return null
}
function unwrap(el: HTMLElement) { const p = el.parentNode; if (!p) return; while (el.firstChild) p.insertBefore(el.firstChild, el); p.removeChild(el) }
function wrapSelection(tag: string, cls?: string) {
  const sel = window.getSelection(); if (!sel?.rangeCount) return null
  const r = sel.getRangeAt(0); if (r.collapsed) return null
  const el = document.createElement(tag); if (cls) el.className = cls
  el.appendChild(r.extractContents()); r.insertNode(el)
  const nr = document.createRange(); nr.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(nr)
  return el
}
function exec(cmd: string, value?: string) {
  document.execCommand('styleWithCSS', false, cmd === 'foreColor' || cmd === 'hiliteColor' ? 'true' : 'false')
  document.execCommand(cmd, false, value)
}
export function toggleCode() {
  const sel = window.getSelection(); if (!sel?.rangeCount) return
  const host = hostOf(sel.anchorNode); if (!host || host.dataset.kind === 'code') return
  const inCode = within(sel.getRangeAt(0).commonAncestorContainer, 'CODE', host)
  if (inCode) unwrap(inCode); else wrapSelection('code')
  changed(host)
}
export function clearFormatting() {
  const host = hostOf(window.getSelection()?.anchorNode ?? null); if (!host) return
  exec('removeFormat'); exec('unlink')
  const sel = window.getSelection()
  if (sel?.rangeCount) host.querySelectorAll('code, mark, span').forEach((el) => { if (sel.getRangeAt(0).intersectsNode(el)) unwrap(el as HTMLElement) })
  changed(host)
}
const isOn = (cmd: string) => { try { return document.queryCommandState(cmd) } catch { return false } }

/* The editor's keyboard shortcuts that need the bubble (⌘K link) reach it through this */
const bus = new EventTarget()
export const openLinkField = () => bus.dispatchEvent(new Event('link'))
/* ⌘B ⌘I ⌘U are the browser's own; these are the rest. Returns true when it handled the key. */
export function formatShortcut(e: { key: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; preventDefault(): void }): boolean {
  if (!(e.metaKey || e.ctrlKey)) return false
  const k = e.key.toLowerCase()
  const sel = window.getSelection(), some = !!sel && !sel.isCollapsed
  if (e.shiftKey && k === 'x') { e.preventDefault(); if (some) { exec('strikeThrough'); changed(hostOf(sel.anchorNode)) } return true }
  if (!e.shiftKey && k === 'e') { e.preventDefault(); if (some) toggleCode(); return true }
  if (!e.shiftKey && k === 'k') { e.preventDefault(); if (some) openLinkField(); return true }
  if (k === '\\') { e.preventDefault(); if (some) clearFormatting(); return true }
  return false
}

/* ---------- The bubble ---------- */
type Mode = null | 'turn' | 'colour' | 'ai' | 'link' | 'comment'
const BTN = 'press h-8 rounded-[6px] inline-flex items-center justify-center hover:bg-muted transition-colors'
const keep = (e: { preventDefault(): void }) => e.preventDefault() // buttons never take the selection away

function Tool({ icon, label, kbd, on, onClick }: { icon: LucideIcon; label: string; kbd?: string; on?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} data-tip={label} data-kbd={kbd} aria-pressed={on} onMouseDown={keep} onClick={onClick} className={cx(BTN, 'w-8 text-ink', on && 'bg-muted')}>
      <Ic icon={icon} size={18} />
    </button>
  )
}
const Sep = () => <span aria-hidden className="px-1 flex items-center"><span className="w-px h-5 bg-line" /></span>

export function SelectionBubble({ root, kindOf, onTurnInto, onComment }: {
  root: HTMLElement | null
  kindOf: (host: HTMLElement) => { kind: TextKind; level?: 1 | 2 | 3 }
  onTurnInto: (host: HTMLElement, to: Turn) => void
  onComment: (quote: string, text: string) => void
}) {
  const [at, setAt] = useState<{ host: HTMLElement; rect: DOMRect } | null>(null)
  const [mode, setMode] = useState<Mode>(null)
  const [busy, setBusy] = useState(false)
  const [aiSub, setAiSub] = useState<null | 'tone' | 'lang'>(null)
  const [prompt, setPrompt] = useState('')
  const [, tick] = useState(0)
  const range = useRef<Range | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const modeRef = useRef<Mode>(null)
  modeRef.current = mode
  const busyRef = useRef(false)
  busyRef.current = busy

  const restore = () => {
    const r = range.current, sel = window.getSelection()
    if (!r || !sel) return false
    const host = hostOf(r.startContainer); host?.focus({ preventScroll: true })
    sel.removeAllRanges(); sel.addRange(r)
    return true
  }
  const read = () => {
    const sel = window.getSelection()
    if (!sel || !sel.rangeCount || sel.isCollapsed || !root) return null
    const host = hostOf(sel.anchorNode)
    if (!host || host !== hostOf(sel.focusNode) || !root.contains(host) || !sel.toString().trim()) return null
    const r = sel.getRangeAt(0)
    const rects = r.getClientRects()
    return { host, rect: rects[0] ?? r.getBoundingClientRect(), range: r.cloneRange() }
  }
  useEffect(() => {
    const onSel = () => {
      if (busyRef.current) return
      const m = modeRef.current
      // While typing a link or a comment the focus is in the bubble: keep it where it is
      if ((m === 'link' || m === 'comment') && ref.current?.contains(document.activeElement)) return
      const got = read()
      if (!got) { if (!ref.current?.contains(document.activeElement)) { setAt(null); setMode(null) } return }
      range.current = got.range
      setAt((a) => (a && a.host === got.host && a.rect.top === got.rect.top && a.rect.left === got.rect.left ? a : { host: got.host, rect: got.rect }))
      tick((n) => n + 1)
    }
    const onScroll = () => { const r = range.current; if (r && modeRef.current !== 'link' && modeRef.current !== 'comment') { const rect = r.getClientRects()[0]; if (rect) setAt((a) => (a ? { ...a, rect } : a)) } }
    const onLink = () => { const got = read(); if (got) { range.current = got.range; setAt({ host: got.host, rect: got.rect }); setMode('link') } }
    document.addEventListener('selectionchange', onSel)
    document.addEventListener('scroll', onScroll, true)
    bus.addEventListener('link', onLink)
    return () => { document.removeEventListener('selectionchange', onSel); document.removeEventListener('scroll', onScroll, true); bus.removeEventListener('link', onLink) }
  }, [root]) // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { setAt(null); setMode(null) }
  useEffect(() => {
    if (!at) return
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (mode) { setMode(null); restore() } else { window.getSelection()?.collapseToEnd(); close() } } }
    document.addEventListener('keydown', fn); return () => document.removeEventListener('keydown', fn)
  })

  if (!at) return null
  const host = at.host
  const cur = kindOf(host)
  const codeBlock = cur.kind === 'code'
  const run = (fn: () => void) => { restore(); fn(); changed(host); range.current = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0).cloneRange() : range.current; tick((n) => n + 1) }
  const inside = (tag: string) => { const r = range.current; return !!r && !!within(r.commonAncestorContainer, tag, host) }
  const link = (() => { const r = range.current; return r ? (within(r.commonAncestorContainer, 'A', host) as HTMLAnchorElement | null) : null })()
  const fore = (() => { try { return document.queryCommandValue('foreColor') } catch { return '' } })()
  const back = (() => { try { return document.queryCommandValue('hiliteColor') || document.queryCommandValue('backColor') } catch { return '' } })()
  const toggle = (m: Mode) => { setMode(mode === m ? null : m); setAiSub(null); setPrompt('') }

  const ask = (job: AiJob) => {
    if (!restore()) return
    const src = window.getSelection()?.toString() ?? ''
    setMode(null); setAiSub(null); setBusy(true)
    window.setTimeout(() => {
      restore()
      document.execCommand('insertText', false, rewrite(job, src))
      changed(host)
      setBusy(false); close()
    }, AI_MS)
  }

  /* Above the selection, left-aligned with it (Figma B1: bubble 8px over the selected line); below when there's no room */
  const W = 514, H = 42
  const top = at.rect.top - 8 - H < 60 ? at.rect.bottom + 8 : at.rect.top - 8 - H
  const left = Math.round(Math.max(8, Math.min(at.rect.left - 1, window.innerWidth - W - 8)))
  const menuTop = H + 4

  return createPortal(
    <motion.div ref={ref} role="toolbar" aria-label="Format text" data-rte-bubble
      initial={{ opacity: 0, y: 4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={T.pop}
      style={{ top: Math.round(top), left, transformOrigin: 'bottom left' }}
      className="fixed z-[85]">
      <div className="h-[42px] p-1 flex items-center gap-0.5 bg-white rounded-[10px] border border-line shadow-menu whitespace-nowrap">
        {busy ? (
          <span className="h-8 pl-2 pr-3 inline-flex items-center gap-2 text-[14px] font-medium text-accent"><Spinner size={16} />Writing…</span>
        ) : mode === 'link' ? (
          <LinkField initial={link?.getAttribute('href') ?? ''} onApply={(url) => { run(() => { if (url) { exec('createLink', /^[a-z]+:|^\//i.test(url) ? url : `https://${url}`) } else exec('unlink') }); host.querySelectorAll('a').forEach((a) => { a.target = '_blank'; a.rel = 'noreferrer' }); changed(host); setMode(null) }}
            onRemove={link ? () => { run(() => exec('unlink')); setMode(null) } : undefined} onCancel={() => { setMode(null); restore() }} />
        ) : mode === 'comment' ? (
          <CommentField onPost={(text) => {
            restore()
            const quote = window.getSelection()?.toString() ?? ''
            wrapSelection('mark', 'cmt'); changed(host)
            onComment(quote.trim(), text)
            window.getSelection()?.collapseToEnd(); close()
          }} onCancel={() => { setMode(null); restore() }} />
        ) : (<>
          <button type="button" onMouseDown={keep} data-anchor="turn" onClick={() => toggle('turn')} aria-label="Turn into" data-tip="Turn into" aria-expanded={mode === 'turn'}
            className={cx(BTN, 'pl-2 pr-1.5 gap-1 text-ink', mode === 'turn' && 'bg-muted')}>
            <Ic icon={Type} size={18} /><span className="text-[14px] font-medium">{kindLabel(cur.kind, cur.level).replace(' list', '')}</span><Ic icon={ChevronDown} size={14} className="text-secondary" />
          </button>
          <Sep />
          {!codeBlock && (<>
            <Tool icon={Bold} label="Bold" kbd="⌘B" on={isOn('bold')} onClick={() => run(() => exec('bold'))} />
            <Tool icon={Italic} label="Italic" kbd="⌘I" on={isOn('italic')} onClick={() => run(() => exec('italic'))} />
            <Tool icon={Underline} label="Underline" kbd="⌘U" on={isOn('underline')} onClick={() => run(() => exec('underline'))} />
            <Tool icon={Strikethrough} label="Strikethrough" kbd="⌘⇧X" on={isOn('strikeThrough')} onClick={() => run(() => exec('strikeThrough'))} />
            <Tool icon={Code} label="Code" kbd="⌘E" on={inside('CODE')} onClick={() => run(toggleCode)} />
            <Sep />
            <button type="button" onMouseDown={keep} data-anchor="colour" onClick={() => toggle('colour')} aria-label="Colour" data-tip="Colour" aria-expanded={mode === 'colour'}
              className={cx(BTN, 'pl-2 pr-1.5 gap-1 text-ink', mode === 'colour' && 'bg-muted')}>
              <Baseline size={18} strokeWidth={1.75} absoluteStrokeWidth className="shrink-0" style={{ color: fore && fore !== rgb('#191818') ? fore : undefined }} />
              <Ic icon={ChevronDown} size={14} className="text-secondary" />
            </button>
            <Tool icon={Link} label={link ? 'Edit link' : 'Link'} kbd="⌘K" on={!!link} onClick={() => setMode('link')} />
          </>)}
          <Tool icon={MessageSquare} label="Comment" onClick={() => setMode('comment')} />
          <Sep />
          <button type="button" onMouseDown={keep} data-anchor="ai" onClick={() => toggle('ai')} aria-label="Ask AI" data-tip="Ask AI" aria-expanded={mode === 'ai'}
            className={cx(BTN, 'pl-2 pr-1.5 gap-1 text-accent hover:bg-accent-subtle', mode === 'ai' && 'bg-accent-subtle')}>
            <Ic icon={Sparkles} size={18} /><span className="text-[14px] font-medium">Ask AI</span><Ic icon={ChevronDown} size={14} />
          </button>
        </>)}
      </div>

      <AnimatePresence>
        {mode === 'turn' && (
          <Pop key="turn" anchor="turn" top={menuTop} width={220}>
            {TURN_INTO.map((t) => {
              const on = t.to.kind === cur.kind && (t.to.kind !== 'h' || t.to.level === (cur.level ?? 2))
              return <PopItem key={t.label} label={t.label} right={on ? <Ic icon={Check} className="text-ink" /> : undefined} onClick={() => { onTurnInto(host, t.to); close() }} />
            })}
          </Pop>
        )}
        {mode === 'colour' && (
          <Pop key="colour" anchor="colour" top={menuTop} width={292} pad>
            <div className="text-[12px] font-medium text-secondary">Text colour</div>
            <div className="mt-2 flex gap-1.5">
              {TEXT_COLOURS.map((c, i) => {
                const on = fore ? fore === rgb(c.c) : i === 0
                return <Swatch key={c.name} label={`${c.name} text`} on={on} style={{ color: c.c }} onClick={() => { run(() => exec('foreColor', c.c)) }} />
              })}
            </div>
            <div className="mt-2 text-[12px] font-medium text-secondary">Highlight</div>
            <div className="mt-2 flex gap-1.5">
              {HIGHLIGHTS.map((c, i) => {
                const on = i === 0 ? !back || back === 'transparent' || back === 'rgba(0, 0, 0, 0)' : back === rgb(c.c)
                return <Swatch key={c.name} label={i === 0 ? c.name : `${c.name} highlight`} on={on && back !== '' && i !== 0} style={{ background: i === 0 ? '#fff' : c.c }} onClick={() => run(() => exec('hiliteColor', c.c))} />
              })}
            </div>
            <button type="button" onMouseDown={keep} onClick={() => { restore(); clearFormatting(); close() }} className="mt-1 pt-1 h-[26px] -mx-1 px-1 rounded-[6px] inline-flex items-center gap-2 text-[14px] font-medium hover:bg-muted">
              <Ic icon={RemoveFormatting} size={18} />Clear formatting<span className="text-[12px] font-normal text-secondary">⌘\</span>
            </button>
          </Pop>
        )}
        {mode === 'ai' && (
          <Pop key="ai" anchor="ai" top={menuTop} width={272} alignRight>
            {aiSub ? (<>
              <PopItem label={aiSub === 'tone' ? 'Change tone' : 'Translate to'} icon={<Ic icon={ChevronLeft} size={18} className="text-secondary" />} onClick={() => setAiSub(null)} />
              <div className="my-1 h-px bg-line" />
              {aiSub === 'tone'
                ? TONES.map((t) => <PopItem key={t} label={t} onClick={() => ask({ act: 'tone', tone: t })} />)
                : LANGS.map((l) => <PopItem key={l} label={l} onClick={() => ask({ act: 'translate', lang: l })} />)}
            </>) : (<>
              {/* A free prompt first, like the old editor's "Ask AI…" */}
              <form onSubmit={(e) => { e.preventDefault(); if (prompt.trim()) ask({ act: 'prompt', prompt: prompt.trim() }) }}
                className="mb-1 h-9 pl-2.5 pr-1 rounded-[8px] border border-line-strong flex items-center gap-2 focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--color-accent-subtle)]">
                <Ic icon={Sparkles} size={16} className="text-accent" />
                <input value={prompt} onChange={(e) => setPrompt(e.target.value)} onMouseDown={(e) => e.stopPropagation()} placeholder="Tell AI what to change…" aria-label="Ask AI to change the selection"
                  onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setMode(null); restore() } }}
                  className="flex-1 min-w-0 bg-transparent outline-none focus-visible:outline-none text-[14px] placeholder:text-n500" />
                <button type="submit" aria-label="Send" disabled={!prompt.trim()} className={cx('size-7 rounded-[6px] flex items-center justify-center', prompt.trim() ? 'bg-accent text-white' : 'text-n400')}><Ic icon={ArrowUp} size={16} /></button>
              </form>
              {AI_ACTS.map((a) => (
                <PopItem key={a.label} label={a.label} icon={<Ic icon={a.icon} size={18} className="text-accent" />}
                  right={a.sub ? <Ic icon={ChevronRight} className="text-secondary" /> : undefined}
                  onClick={() => (a.sub ? setAiSub(a.sub) : ask({ act: a.act } as AiJob))} />
              ))}
            </>)}
          </Pop>
        )}
      </AnimatePresence>
    </motion.div>,
    document.getElementById('app-root') ?? document.body)
}

/* A bubble menu opens 4px under its button, left-aligned with it (Ask AI: right-aligned) */
function Pop({ anchor, top, width, pad, alignRight, children }: { anchor: string; top: number; width: number; pad?: boolean; alignRight?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const m = ref.current, b = m?.parentElement?.querySelector(`[data-anchor="${anchor}"]`) as HTMLElement | null
    if (m && b) m.style.left = `${alignRight ? b.offsetLeft + b.offsetWidth - width : b.offsetLeft}px`
    // No room below the bubble: open above it
    if (m && m.getBoundingClientRect().bottom > window.innerHeight - 8) { m.style.top = `${-m.offsetHeight - 4}px`; m.style.transformOrigin = alignRight ? 'bottom right' : 'bottom left' }
  }, [anchor, alignRight, width])
  return (
    <motion.div ref={ref} role="menu" onMouseDown={keep} initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -2, scale: 0.98, transition: T.exit }} transition={T.pop}
      style={{ top, width, transformOrigin: alignRight ? 'top right' : 'top left' }}
      className={cx('absolute bg-white rounded-[12px] border border-line shadow-menu', pad ? 'p-3 flex flex-col items-start' : 'p-1')}>
      {children}
    </motion.div>
  )
}
function PopItem({ label, icon, right, onClick }: { label: string; icon?: ReactNode; right?: ReactNode; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onMouseDown={keep} onClick={onClick} className="w-full h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-left text-[14px] font-medium text-ink hover:bg-muted">
      {icon}<span className="flex-1">{label}</span>{right}
    </button>
  )
}
function Swatch({ label, on, style, onClick }: { label: string; on: boolean; style: React.CSSProperties; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} data-tip={label} aria-pressed={on} onMouseDown={keep} onClick={onClick} style={style}
      className={cx('press size-7 rounded-[6px] flex items-center justify-center text-[14px] font-semibold', on ? 'border-[1.5px] border-rec' : 'border border-line hover:border-line-hover')}>
      <span style={{ color: style.color ?? '#191818' }}>A</span>
    </button>
  )
}

function LinkField({ initial, onApply, onRemove, onCancel }: { initial: string; onApply: (url: string) => void; onRemove?: () => void; onCancel: () => void }) {
  const [v, setV] = useState(initial)
  const ref = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => { ref.current?.focus(); ref.current?.select() }, [])
  return (
    <div className="h-8 w-[420px] flex items-center gap-1">
      <Ic icon={Link} size={18} className="ml-2 text-secondary" />
      <input ref={ref} value={v} onChange={(e) => setV(e.target.value)} placeholder="Paste or type a link" aria-label="Link"
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onApply(v.trim()) } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel() } }}
        className="flex-1 min-w-0 h-8 px-2 bg-transparent outline-none focus-visible:outline-none text-[14px] placeholder:text-n500" />
      {onRemove && <Tool icon={Unlink} label="Remove link" onClick={onRemove} />}
      <button type="button" onClick={() => onApply(v.trim())} aria-label="Apply link" data-tip="Apply" data-kbd="↵" className={cx(BTN, 'w-8 text-secondary')}><Ic icon={CornerDownLeft} size={18} /></button>
    </div>
  )
}

function CommentField({ onPost, onCancel }: { onPost: (text: string) => void; onCancel: () => void }) {
  const [v, setV] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => { ref.current?.focus() }, [])
  return (
    <div className="h-8 w-[420px] flex items-center gap-1">
      <Ic icon={MessageSquare} size={18} className="ml-2 text-secondary" />
      <input ref={ref} value={v} onChange={(e) => setV(e.target.value)} placeholder="Add a comment…" aria-label="Comment"
        onKeyDown={(e) => { if (e.key === 'Enter' && v.trim()) { e.preventDefault(); onPost(v.trim()) } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel() } }}
        className="flex-1 min-w-0 h-8 px-2 bg-transparent outline-none focus-visible:outline-none text-[14px] placeholder:text-n500" />
      <Btn size="sm" kind="accent" disabled={!v.trim()} onClick={() => onPost(v.trim())} className="disabled:opacity-50">Comment</Btn>
    </div>
  )
}

/* ---------- Emoji (":" in a line, or "/" › Emoji) ---------- */
const EMOJI: [string, string][] = [
  ['👍', 'thumbs up yes'], ['👋', 'wave hello'], ['🎉', 'party tada'], ['✅', 'check done'], ['⚠️', 'warning'], ['❌', 'cross no'], ['💡', 'idea bulb tip'], ['📌', 'pin'],
  ['🔒', 'lock private'], ['🔑', 'key'], ['📎', 'paperclip file'], ['📄', 'page document'], ['📊', 'chart report'], ['💳', 'card billing'], ['💰', 'money'], ['📅', 'calendar date'],
  ['⏱️', 'timer time'], ['🚀', 'rocket launch'], ['🔥', 'fire'], ['❤️', 'heart love'], ['🙂', 'smile'], ['😅', 'sweat'], ['🤔', 'thinking'], ['👀', 'eyes look'],
  ['👉', 'point right'], ['⭐', 'star'], ['🛠️', 'tools fix'], ['🐛', 'bug'], ['📣', 'announce'], ['❓', 'question'], ['✏️', 'pencil edit'], ['🎯', 'target goal'],
]
export function EmojiMenu({ rect, onPick, onClose }: { rect: DOMRect; onPick: (e: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const list = EMOJI.filter(([, n]) => !q.trim() || n.split(' ').some((w) => w.startsWith(q.trim().toLowerCase())))
  useEffect(() => setSel(0), [q])
  useEffect(() => {
    const fn = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose() }
    document.addEventListener('pointerdown', fn); return () => document.removeEventListener('pointerdown', fn)
  })
  const W = 300
  const below = rect.bottom + 4 + 240 <= window.innerHeight - 8
  return createPortal(
    <motion.div ref={ref} role="dialog" aria-label="Emoji" initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={T.pop}
      style={{ left: Math.max(8, Math.min(rect.left, window.innerWidth - W - 8)), width: W, ...(below ? { top: rect.bottom + 4 } : { bottom: window.innerHeight - rect.top + 4 }) }}
      className="fixed z-[85] bg-white rounded-[12px] border border-line shadow-menu p-2">
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search emoji" aria-label="Search emoji"
        onKeyDown={(e) => {
          if (e.key === 'Escape') { e.preventDefault(); onClose() }
          else if (e.key === 'Enter') { e.preventDefault(); if (list[sel]) onPick(list[sel][0]); else onClose() }
          else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault(); const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 8, ArrowUp: -8 }[e.key]
            setSel((s) => Math.max(0, Math.min(list.length - 1, s + step)))
          }
        }}
        className="w-full h-8 px-2.5 rounded-[8px] border border-line-strong text-[14px] outline-none focus-visible:outline-none focus:border-rec focus:shadow-[0_0_0_3px_var(--color-rec-subtle)] placeholder:text-n500" />
      <div className="mt-2 grid grid-cols-8 gap-0.5">
        {list.map(([e, n], i) => (
          <button key={e} type="button" aria-label={n.split(' ')[0]} onMouseMove={() => setSel(i)} onClick={() => onPick(e)}
            className={cx('size-[34px] rounded-[6px] flex items-center justify-center text-[20px]', i === sel && 'bg-muted')}>{e}</button>
        ))}
      </div>
      {!list.length && <div className="h-9 px-1 flex items-center text-[14px] text-secondary">No emoji match</div>}
    </motion.div>,
    document.getElementById('app-root') ?? document.body)
}
