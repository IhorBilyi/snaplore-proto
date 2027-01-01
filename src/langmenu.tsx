/* Languages menu (Ihor Dec 21, Figma "A · assembled in context" 1628:4558): the guide header's Languages button is the
   one place for everything about language. Owner: which language to watch in, translations (add, voice, remove), the
   narration source for the recorded language (Original recording / Redub with an AI voice / Provide a script / No
   narration), its AI voice, Edit scripts (opens in the side panel), and "Open in reader's language".
   Reader: the language list, then Narration (AI voice or the original recording) when the guide has a choice.
   Everything updates on its own: a translation is only Translating or Ready. */
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, ChevronRight, FilePen, Mic, MoreHorizontal, Play, Pause, Plus, RotateCcw, Trash2, VolumeX } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Item } from './data'
import { get, updateItem, useStore } from './store'
import { Ic, Menu, Spinner, T, Toggle, cx, useOutside, useToast } from './ui'
import { PLAN_LABELS, langLimit, openUpgrade } from './plans'
import { AddLangMenu, LangMark, ORIGINAL_VOICE, VOICES, VoicePicker, addLang, langOf, patch, readerLangs, sourceOf } from './languages'
import { NARR_SOURCES, type NarrSource, narrSource, narrationVoice, setNarrSource, setSourceVoice } from './voiceover'

const SRC_ICON: Record<NarrSource, LucideIcon> = { original: Mic, redub: RotateCcw, scripts: FilePen, none: VolumeX }
const fresh = (id: string) => get().items.find((i) => i.id === id)!

function Pop({ children, onClose, width }: { children: React.ReactNode; onClose: () => void; width: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -2, scale: 0.98, transition: T.exit }} transition={T.pop}
      className="absolute right-0 top-11 z-50 bg-white rounded-[12px] shadow-menu border border-line p-1.5 max-h-[calc(100vh-80px)] overflow-y-auto thin-scroll has-[[data-submenu]]:overflow-visible"
      style={{ width, transformOrigin: 'top right' }} onClick={(e) => e.stopPropagation()}>
      {children}
    </motion.div>
  )
}
const Label = ({ children }: { children: React.ReactNode }) => <div className="px-2.5 pt-2 pb-1 text-[12px] font-medium text-secondary">{children}</div>
const Sep = () => <div className="h-px bg-divider my-1.5" />

/* One language row: mark, name + status, check when it's the one on screen */
function LangItem({ code, name, sub, on, disabled, onClick, right }: { code: string; name: string; sub?: React.ReactNode; on: boolean; disabled?: boolean; onClick: () => void; right?: React.ReactNode }) {
  return (
    <div className={cx('group relative flex items-center gap-2.5 rounded-[8px] pl-2 pr-2.5 py-[7px]', on ? 'bg-subtle' : !disabled && 'hover:bg-subtle')}>
      <button disabled={disabled} onClick={onClick} className="absolute inset-0 rounded-[8px] disabled:cursor-default" aria-label={`Watch in ${name}`} />
      <LangMark name={code} />
      <div className="flex-1 min-w-0 pointer-events-none">
        <div className="text-[13px] font-medium text-ink leading-[17px]">{name}</div>
        {sub && <div className="text-[12px] text-secondary leading-[16px] flex items-center gap-1.5">{sub}</div>}
      </div>
      {right}
      {on && <Ic icon={Check} size={16} className="pointer-events-none" />}
    </div>
  )
}

/* ============ Owner ============ */
export function OwnerLanguagesMenu({ it, lang, langList, onPick, onClose, onScripts }: {
  it: Item; lang: string; langList: string[]; onPick: (l: string) => void; onClose: () => void; onScripts: () => void
}) {
  const plan = useStore((s) => s.plan)
  const toast = useToast()
  const [adding, setAdding] = useState(false)
  const [srcOpen, setSrcOpen] = useState(false)
  const [rowMenu, setRowMenu] = useState<string | null>(null)
  const limit = langLimit(plan)
  const langs = it.langs ?? []
  const src = narrSource(it)
  const ai = src === 'redub' || src === 'scripts'
  const tr = langOf(it, lang)
  const usage = limit === 0 ? 'Team' : Number.isFinite(limit) ? `${langs.length} of ${limit} on ${PLAN_LABELS[plan]}` : undefined
  const add = () => {
    if (limit === 0) openUpgrade('languages', () => setAdding(true))
    else if (langs.length >= limit) openUpgrade('languagesAll', () => setAdding(true))
    else setAdding(true)
  }
  const remove = (name: string) => {
    const was = langs
    patch(it.id, name, null)
    if (lang === name) onPick(langList[0])
    toast({ text: `${name} removed`, icon: Trash2, action: { label: 'Undo', onClick: () => updateItem(it.id, { langs: was }) } })
  }
  return (
    <Pop onClose={onClose} width={360}>
      <div className="px-2.5 pt-2 pb-0.5 text-[13px] font-semibold">Languages</div>
      <Label>Watch in</Label>
      <LangItem code={sourceOf(it)} name={sourceOf(it)} sub="Original" on={lang === langList[0]} onClick={() => onPick(langList[0])} />
      {/* A language's row opens and closes in height, so the menu grows and shrinks instead of jumping */}
      <AnimatePresence initial={false}>{langs.map((l) => (
        <motion.div key={l.name} initial={{ height: 0, opacity: 0, overflow: 'hidden' }} animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }}
          exit={{ height: 0, opacity: 0, overflow: 'hidden' }} transition={T.ui}>
        <LangItem code={l.name} name={l.name} on={lang === l.name} disabled={l.state === 'translating'} onClick={() => onPick(l.name)}
          sub={l.state === 'translating'
            ? <><Spinner size={12} />Translating · {l.done ?? 0} of {Math.max(1, it.chapters.length)}</>
            : <><Ic icon={Check} size={12} className="text-success" />Ready</>}
          right={(
            <div className="relative">
              <button onClick={() => setRowMenu(rowMenu === l.name ? null : l.name)} aria-label={`${l.name} options`}
                className={cx('press relative size-7 rounded-[6px] flex items-center justify-center text-secondary hover:bg-muted hover:text-ink', rowMenu === l.name ? 'bg-muted text-ink' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100')}>
                <Ic icon={MoreHorizontal} size={16} />
              </button>
              <AnimatePresence>{rowMenu === l.name && <Menu className="right-0 top-8" width={210} onClose={() => setRowMenu(null)} items={[
                ...VOICES.map(([v]) => ({ label: v, checked: l.voice === v, onClick: () => patch(it.id, l.name, { voice: v }) })),
                { divider: true, label: '' },
                { label: 'Remove language', icon: Trash2, danger: true, onClick: () => remove(l.name) },
              ]} />}</AnimatePresence>
            </div>
          )} />
        </motion.div>
      ))}</AnimatePresence>
      <div className="relative">
        <button onClick={add} className="w-full h-10 pl-2 pr-2.5 rounded-[8px] flex items-center gap-2.5 hover:bg-subtle text-left">
          <span className="size-7 rounded-[7px] border border-line-strong flex items-center justify-center text-secondary"><Ic icon={Plus} size={14} /></span>
          <span className="flex-1 text-[13px] font-medium text-secondary">Add language</span>
          {usage && <span className="text-[12px] text-secondary">{usage}</span>}
        </button>
        <AnimatePresence>{adding && <AddLangMenu className="left-0 top-11" taken={[sourceOf(it), ...langs.map((l) => l.name)]} onClose={() => setAdding(false)}
          onPick={(n) => { setAdding(false); addLang(fresh(it.id), n) }} />}</AnimatePresence>
      </div>
      <Sep />
      <Label>Narration in {tr ? tr.name : sourceOf(it)}</Label>
      <div className="px-2.5 pt-0.5 pb-1 relative">
        <button onClick={() => setSrcOpen(!srcOpen)} aria-expanded={srcOpen}
          className={cx('press w-full h-8 pl-2.5 pr-2 rounded-[8px] border bg-canvas text-[13px] flex items-center gap-1.5', srcOpen ? 'border-rec-bright' : 'border-line-strong hover:border-line-hover')}>
          <Ic icon={SRC_ICON[src]} size={14} className="text-secondary" />
          <span className="flex-1 min-w-0 truncate text-left">{NARR_SOURCES.find((x) => x.v === src)!.label}</span>
          <Ic icon={ChevronDown} size={14} className="text-secondary" />
        </button>
        <AnimatePresence>{srcOpen && <SourceMenu value={src} onClose={() => setSrcOpen(false)} onPick={(v) => { setSrcOpen(false); setNarrSource(fresh(it.id), v) }} />}</AnimatePresence>
      </div>
      {/* The voice for the language on screen: a translation has its own voice; the recorded language has one with Redub or Script */}
      {src !== 'none' && (tr || ai) && (
        <div className="px-2.5 pt-1 pb-1.5 flex items-center gap-2">
          {tr ? <VoicePicker wide value={tr.voice} onChange={(v) => patch(it.id, tr.name, { voice: v })} />
            : <VoicePicker wide value={it.langVoice ?? VOICES[0][0]} onChange={(v) => setSourceVoice(fresh(it.id), v)} />}
          <PreviewBtn />
        </div>
      )}
      {ai && !tr && (
        <button onClick={() => { onClose(); onScripts() }} className="w-full h-10 pl-2.5 pr-2 rounded-[8px] flex items-center gap-2.5 hover:bg-subtle text-left">
          <Ic icon={FilePen} size={16} className="text-secondary" />
          <span className="flex-1 text-[13px] font-medium">{src === 'redub' ? 'Edit what is said' : 'Edit scripts'}</span>
          {src === 'scripts' && <span className="text-[13px] text-secondary">{it.chapters.length} {it.chapters.length === 1 ? 'chapter' : 'chapters'}</span>}
          <Ic icon={ChevronRight} size={14} className="text-secondary" />
        </button>
      )}
      <Sep />
      <div className="px-2.5 py-2 flex items-center gap-2.5">
        <Toggle on={it.langAuto !== false} onChange={(v) => updateItem(it.id, { langAuto: v })} />
        <div className="text-[13px] leading-[17px] font-medium">Open in reader’s language</div>
      </div>
    </Pop>
  )
}

function SourceMenu({ value, onPick, onClose }: { value: NarrSource; onPick: (v: NarrSource) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: T.exit }} transition={T.pop}
      className="absolute left-2.5 right-2.5 top-10 z-50 bg-white rounded-[12px] shadow-menu border border-line p-1.5" style={{ transformOrigin: 'top left' }}>
      {NARR_SOURCES.map((o) => (
        <button key={o.v} onClick={() => onPick(o.v)} className="w-full h-[34px] px-2.5 rounded-[8px] flex items-center gap-2.5 hover:bg-subtle text-left">
          <Ic icon={SRC_ICON[o.v]} size={16} className="text-secondary" />
          <span className="flex-1 text-[13px] font-medium">{o.label}</span>
          {o.v === value && <Ic icon={Check} size={16} />}
        </button>
      ))}
    </motion.div>
  )
}

/* A short voice sample (no real audio in the prototype) */
function PreviewBtn() {
  const [on, setOn] = useState(false)
  useEffect(() => { if (!on) return; const t = setTimeout(() => setOn(false), 2200); return () => clearTimeout(t) }, [on])
  return (
    <button onClick={() => setOn(!on)} aria-label={on ? 'Stop preview' : 'Preview voice'}
      className={cx('press size-8 rounded-full flex items-center justify-center shrink-0', on ? 'bg-inverse text-white' : 'bg-muted text-ink hover:bg-muted-hover')}>
      <Ic icon={on ? Pause : Play} size={13} />
    </button>
  )
}

/* ============ Reader ============ */
export function ReaderLanguagesMenu({ it, lang, onPick, onClose, narr, setNarr }: {
  it: Item; lang: string; onPick: (l: string) => void; onClose: () => void; narr: 'ai' | 'original'; setNarr: (v: 'ai' | 'original') => void
}) {
  const list = readerLangs(it)
  const tr = langOf(it, lang)
  const src = narrSource(it)
  const aiVoice = tr ? tr.voice : src === 'redub' || src === 'scripts' ? it.langVoice : undefined
  const choice = src !== 'none' && !!aiVoice
  const cur = narrationVoice(it, lang, narr)
  return (
    <Pop onClose={onClose} width={300}>
      <div className="px-2.5 pt-2 pb-0.5 text-[13px] font-semibold">Language</div>
      {list.map((l, k) => (
        <LangItem key={l} code={k === 0 ? sourceOf(it) : l} name={k === 0 ? sourceOf(it) : l} sub={k === 0 ? 'Original' : undefined} on={l === lang} onClick={() => onPick(l)} />
      ))}
      {choice && (<>
        <Sep />
        <Label>Narration</Label>
        {([['ai', `${aiVoice!.split(' · ')[0]} · AI voice`, undefined, false], ['original', ORIGINAL_VOICE, tr ? `${sourceOf(it)} only` : undefined, !!tr]] as const).map(([v, label, sub, off]) => {
          const on = v === 'ai' ? cur !== ORIGINAL_VOICE : cur === ORIGINAL_VOICE
          return (
            <button key={v} disabled={off} onClick={() => { setNarr(v); onClose() }}
              className={cx('w-full px-2.5 py-2 rounded-[8px] flex items-center gap-2.5 text-left', on ? 'bg-subtle' : !off && 'hover:bg-subtle')}>
              <span className="w-4 flex justify-center">{on && <Ic icon={Check} size={16} />}</span>
              <span className="flex-1 min-w-0">
                <span className={cx('block text-[13px] font-medium', off ? 'text-disabled' : 'text-ink')}>{label}</span>
                {sub && <span className="block text-[12px] text-disabled">{sub}</span>}
              </span>
            </button>
          )
        })}
      </>)}
    </Pop>
  )
}
