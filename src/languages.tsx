/* Languages (doc G2, Ihor Dec 18 "Expand languages idea as per g2"): the author adds, updates and removes a guide's
   languages. Today's app has: add or remove languages per guide, a voice model per language with a preview, per-step
   sound, "Update all" when the source changed, a plan limit on languages, and shared links that open in the reader's
   own language. In the redesign steps are chapters.
   - Where: Guide ··· › Languages…, and "Manage languages…" at the bottom of the header language menu (owner only).
   - Source row: the recorded language, read by Original narration or an AI voice. Translations always use an AI voice
     (same model as the AI voice-over thread, G3: named voices with a short preview).
   - A translation is Translating (chapter by chapter), Ready, or Out of date once chapters change (store.staleLangs).
     Update / Update all re-translates only what changed. Expand a language for per-chapter sound: Listen, Regenerate, Mute.
   - Plans: Free/Pro = original only (Add language → Team); Team = 3 per guide (then → Enterprise); Enterprise = all.
   - Readers (header menu, player Settings › Language) see the original plus every language that isn't still translating. */
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, ChevronRight, Eye, Languages, MoreHorizontal, Pause, Play, Plus, RotateCw, Search, Sparkles, Trash2, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { GuideLang, Item } from './data'
import { get, setLangRunner, updateItem, useStore } from './store'
import { Badge, Btn, Dialog, Ic, Menu, Spinner, T, Toggle, cx, useOutside, useToast } from './ui'
import { PLAN_LABELS, langLimit, openUpgrade } from './plans'
import { setSourceVoice } from './voiceover'

export const VOICES: [string, string][] = [['Ava · warm', 'Friendly, unhurried'], ['Leo · calm', 'Low and steady'], ['Mia · bright', 'Quick and upbeat']]
export const ORIGINAL_VOICE = 'Original recording'
const ALL_LANGS = ['Arabic', 'Chinese (Simplified)', 'Czech', 'Danish', 'Dutch', 'Finnish', 'French', 'German', 'Hindi', 'Italian', 'Japanese', 'Korean', 'Norwegian', 'Polish', 'Portuguese (Brazil)', 'Romanian', 'Spanish', 'Swedish', 'Turkish', 'Ukrainian']

export const sourceOf = (it: Item) => it.langSource ?? 'English'
/* What a reader can pick: the original first, then every translation that is ready (an out-of-date one still reads fine) */
export const readerLangs = (it: Item) => [`${sourceOf(it)} (original)`, ...(it.langs ?? []).filter((l) => l.state !== 'translating').map((l) => l.name)]
export const langOf = (it: Item, name: string) => it.langs?.find((l) => l.name === name)

/* A few translated titles so the page visibly changes language in the demo; anything else keeps its English text */
const TITLES: Record<string, Record<string, string>> = {
  'Monthly report export guide': { Ukrainian: 'Як експортувати місячний звіт', German: 'Monatsbericht exportieren', Spanish: 'Exportar el informe mensual', French: 'Exporter le rapport mensuel', Polish: 'Eksport raportu miesięcznego' },
}
export const titleIn = (title: string, lang: string) => TITLES[title]?.[lang] ?? title

const pace = (ms: number) => (get().sim.fast ? ms / 4 : ms)
export const patch = (id: string, name: string, p: Partial<GuideLang> | null) => {
  const it = get().items.find((i) => i.id === id); if (!it) return
  const langs = p === null ? (it.langs ?? []).filter((l) => l.name !== name) : (it.langs ?? []).map((l) => (l.name === name ? { ...l, ...p } : l))
  updateItem(id, { langs })
}
/* Translate chapter by chapter; an update only redoes the chapters that changed */
function translate(id: string, name: string, count: number) {
  runTranslate(id, name, count)
}
setLangRunner((id, names, count) => names.forEach((n) => runTranslate(id, n, count)))
function runTranslate(id: string, name: string, count: number) {
  patch(id, name, { state: 'translating', done: 0 })
  const step = () => {
    const l = get().items.find((i) => i.id === id)?.langs?.find((x) => x.name === name)
    if (!l || l.state !== 'translating') return
    const done = (l.done ?? 0) + 1
    if (done < count) { patch(id, name, { done }); setTimeout(step, pace(650)) }
    else patch(id, name, { state: 'ready', done: undefined, changed: undefined, at: 'Just now' })
  }
  setTimeout(step, pace(650))
}
export function addLang(it: Item, name: string, voice = VOICES[0][0]) {
  updateItem(it.id, { langs: [...(it.langs ?? []), { name, voice, state: 'translating', done: 0 }] })
  translate(it.id, name, Math.max(1, it.chapters.length))
}
const updateLang = (it: Item, l: GuideLang) => translate(it.id, l.name, Math.max(1, l.changed?.length ?? it.chapters.length))

/* ============ The dialog ============ */
export function LanguagesDialog({ it, open, onClose, onPreview }: { it: Item; open: boolean; onClose: () => void; onPreview: (lang: string) => void }) {
  const plan = useStore((s) => s.plan)
  const toast = useToast()
  const limit = langLimit(plan)
  const langs = it.langs ?? []
  const stale = langs.filter((l) => l.state === 'outdated')
  const changedCount = new Set(stale.flatMap((l) => l.changed ?? [])).size
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const [openRow, setOpenRow] = useState<string | null>(null)
  const full = langs.length >= limit
  const add = () => {
    if (limit === 0) openUpgrade('languages', () => setAdding(true))
    else if (full) openUpgrade('languagesAll', () => setAdding(true))
    else setAdding(true)
  }
  const usage = limit === 0 ? 'Translations are part of Team' : Number.isFinite(limit) ? `${langs.length} of ${limit} languages on ${PLAN_LABELS[plan]}` : `${langs.length} ${langs.length === 1 ? 'language' : 'languages'} · ${PLAN_LABELS[plan]} includes all`

  return (<>
    <Dialog open={open} onClose={onClose} width={620} bare>
      <div className="flex flex-col max-h-[min(720px,calc(100vh-64px))]">
        <div className="px-6 pt-5 pb-4 flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <h2 className="text-[18px] leading-[24px] font-semibold">Languages</h2>
            <p className="text-[13px] leading-[19px] text-secondary mt-1">Snaplore translates the chapters, article, slides and captions, and reads them with an AI voice. Readers pick a language in the player.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="press size-8 rounded-[8px] border border-line flex items-center justify-center hover:bg-subtle shrink-0"><Ic icon={X} /></button>
        </div>

        {/* Update all (today's app): the source changed after these were translated */}
        <AnimatePresence initial={false}>{stale.length > 0 && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={T.ui} className="overflow-hidden">
            <div className="mx-6 mb-3 rounded-[12px] bg-warning-subtle px-4 py-3 flex items-center gap-3">
              <div className="flex-1 min-w-0 text-[13px] leading-[19px]">
                <div className="font-semibold text-ink">{changedCount} {changedCount === 1 ? 'chapter' : 'chapters'} changed since {listNames(stale.map((l) => l.name))} {stale.length === 1 ? 'was' : 'were'} translated</div>
                <div className="text-secondary">Readers see the older translation until you update.</div>
              </div>
              <Btn size="sm" icon={RotateCw} onClick={() => { stale.forEach((l) => updateLang(it, l)); toast({ text: stale.length === 1 ? `Updating ${stale[0].name}` : `Updating ${stale.length} languages`, icon: Languages }) }}>Update all</Btn>
            </div>
          </motion.div>
        )}</AnimatePresence>

        <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-6">
          <div className="rounded-[12px] border border-line divide-y divide-divider">
            {/* Source language */}
            <div className="h-14 px-4 flex items-center gap-3">
              <LangMark name={sourceOf(it)} />
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-medium flex items-center gap-2">{sourceOf(it)}<Badge tone="grey">Original</Badge></div>
                <div className="text-[12px] text-secondary">Recorded language</div>
              </div>
              <VoicePicker value={it.langVoice ?? ORIGINAL_VOICE} original onChange={(v) => setSourceVoice(it, v)} />
              <span className="w-8" />
            </div>
            <AnimatePresence initial={false}>
              {langs.map((l) => (
                <motion.div key={l.name} layout="position" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0, transition: { duration: 0.14 } }} transition={T.ui} className="overflow-hidden">
                  <LangRow it={it} l={l} open={openRow === l.name} onToggle={() => setOpenRow(openRow === l.name ? null : l.name)}
                    onPreview={() => { onPreview(l.name); onClose() }} onRemove={() => setRemoving(l.name)} />
                </motion.div>
              ))}
            </AnimatePresence>
            {!langs.length && (
              <div className="px-4 py-5 text-[13px] text-secondary">No translations yet. Add one and Snaplore translates the whole guide.</div>
            )}
          </div>

          <div className="relative mt-3 mb-1 flex items-center gap-3">
            <Btn size="sm" icon={Plus} onClick={add}>Add language</Btn>
            <span className={cx('text-[13px]', full && Number.isFinite(limit) && limit > 0 ? 'text-ink' : 'text-secondary')}>{usage}</span>
            {(limit === 0 || (full && Number.isFinite(limit))) && <button onClick={add} className="text-[13px] font-medium text-rec hover:text-rec-hover">Upgrade</button>}
            <AnimatePresence>{adding && <AddLangMenu taken={[sourceOf(it), ...langs.map((l) => l.name)]} onClose={() => setAdding(false)}
              onPick={(n) => { setAdding(false); addLang(get().items.find((i) => i.id === it.id)!, n) }} />}</AnimatePresence>
          </div>
        </div>

        {/* Shared link opens in the reader's own language (today's app) */}
        <div className="mt-4 px-6 py-4 border-t border-divider flex items-center gap-3">
          <Toggle on={it.langAuto !== false} onChange={(v) => updateItem(it.id, { langAuto: v })} />
          <div className="flex-1 min-w-0 text-[13px] leading-[18px]">
            <div className="font-medium">Open shared links in the reader’s language</div>
            <div className="text-secondary">Based on their browser. Everyone else gets {sourceOf(it)}.</div>
          </div>
          <Btn kind="primary" size="sm" onClick={onClose}>Done</Btn>
        </div>
      </div>
    </Dialog>

    <Dialog open={!!removing} onClose={() => setRemoving(null)} width={400}>
      <div className="text-[16px] font-semibold">Remove {removing}?</div>
      <div className="text-[13px] text-secondary mt-2">Readers can no longer pick {removing}. Links that opened in {removing} show {sourceOf(it)} instead. You can add it again later.</div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn onClick={() => setRemoving(null)}>Cancel</Btn>
        <Btn kind="danger" onClick={() => {
          const was = langs; const name = removing!
          patch(it.id, name, null); setRemoving(null)
          toast({ text: `${name} removed`, icon: Trash2, action: { label: 'Undo', onClick: () => updateItem(it.id, { langs: was }) } })
        }}>Remove</Btn>
      </div>
    </Dialog>
  </>)
}

const CODES: Record<string, string> = { Arabic: 'ar', 'Chinese (Simplified)': 'zh', Czech: 'cs', Danish: 'da', Dutch: 'nl', English: 'en', Finnish: 'fi', French: 'fr', German: 'de', Hindi: 'hi', Italian: 'it', Japanese: 'ja', Korean: 'ko', Norwegian: 'no', Polish: 'pl', 'Portuguese (Brazil)': 'pt', Romanian: 'ro', Spanish: 'es', Swedish: 'sv', Turkish: 'tr', Ukrainian: 'uk' }
const listNames = (n: string[]) => (n.length <= 1 ? n[0] : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`)

/* Two-letter mark instead of flags (a language isn't a country) */
export function LangMark({ name }: { name: string }) {
  return <span className="size-8 rounded-[8px] bg-muted text-[12px] font-semibold text-secondary flex items-center justify-center shrink-0 uppercase">{CODES[name] ?? name.slice(0, 2)}</span>
}

function LangRow({ it, l, open, onToggle, onPreview, onRemove }: { it: Item; l: GuideLang; open: boolean; onToggle: () => void; onPreview: () => void; onRemove: () => void }) {
  const [more, setMore] = useState(false)
  const toast = useToast()
  const n = Math.max(1, l.state === 'translating' && l.changed?.length ? l.changed.length : it.chapters.length)
  const status = l.state === 'translating'
    ? <span className="inline-flex items-center gap-1.5"><Spinner size={12} />Translating · {(l.done ?? 0)} of {n}</span>
    : l.state === 'outdated'
      ? <span className="inline-flex items-center gap-1.5 text-[#9b1e25]"><span className="size-1.5 rounded-full bg-[#ff6362]" />Out of date · {l.changed?.length ?? 0} changed</span>
      : <span className="inline-flex items-center gap-1.5"><Ic icon={Check} size={13} className="text-success" />Ready{l.at ? ` · ${l.at}` : ''}</span>
  return (
    <div>
      <div className="h-14 px-4 flex items-center gap-3">
        <button onClick={onToggle} disabled={!it.chapters.length} className="flex items-center gap-3 flex-1 min-w-0 text-left group" aria-expanded={open}>
          <LangMark name={l.name} />
          <div className="flex-1 min-w-0">
            <div className="text-[14px] font-medium flex items-center gap-1">{l.name}
              {it.chapters.length > 0 && <Ic icon={ChevronRight} size={14} className={cx('text-secondary transition-transform', open && 'rotate-90')} />}
            </div>
            <div className="text-[12px] text-secondary">{status}</div>
          </div>
        </button>
        {l.state === 'outdated' && <Btn size="sm" icon={RotateCw} onClick={() => { updateLang(it, l); toast({ text: `Updating ${l.name}`, icon: Languages }) }}>Update</Btn>}
        <VoicePicker value={l.voice} onChange={(v) => patch(it.id, l.name, { voice: v })} />
        <div className="relative">
          <button onClick={() => setMore(!more)} aria-label={`${l.name} options`} className={cx('press size-8 rounded-[8px] flex items-center justify-center hover:bg-muted', more && 'bg-muted')}><Ic icon={MoreHorizontal} /></button>
          <AnimatePresence>{more && <Menu className="right-0 top-9" width={200} onClose={() => setMore(false)} items={[
            { label: `Preview in ${l.name}`, icon: Eye, disabled: l.state === 'translating', onClick: onPreview },
            { label: 'Translate again', icon: RotateCw, disabled: l.state === 'translating', onClick: () => { translate(it.id, l.name, Math.max(1, it.chapters.length)); toast({ text: `Translating ${l.name} again`, icon: Languages }) } },
            { divider: true, label: '' },
            { label: 'Remove language', icon: Trash2, danger: true, onClick: onRemove },
          ]} />}</AnimatePresence>
        </div>
      </div>
      {/* Per-chapter sound (today's app: per-step sound) */}
      <AnimatePresence initial={false}>{open && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={T.ui} className="overflow-hidden">
          <div className="pl-[60px] pr-4 pb-3 flex flex-col">
            <div className="text-[12px] font-medium text-secondary h-7 flex items-center">Sound for each chapter</div>
            {it.chapters.map((c, i) => <ChapterSound key={c.id} it={it} l={l} i={i} />)}
          </div>
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}

function ChapterSound({ it, l, i }: { it: Item; l: GuideLang; i: number }) {
  const c = it.chapters[i]
  const muted = l.muted?.includes(c.id)
  const changed = l.changed?.includes(c.id)
  const busy = l.state === 'translating' && (!l.changed || l.changed.includes(c.id))
  const [playing, setPlaying] = useState(false)
  const [regen, setRegen] = useState(false)
  useEffect(() => { if (!playing) return; const t = setTimeout(() => setPlaying(false), 2400); return () => clearTimeout(t) }, [playing])
  const toast = useToast()
  return (
    <div className="h-10 flex items-center gap-2 group">
      <span className="text-[13px] text-secondary w-5 tabular-nums">{i + 1}</span>
      <span className={cx('flex-1 min-w-0 truncate text-[13px]', muted && 'text-secondary line-through decoration-line-hover')}>{c.title}</span>
      {changed && !busy && <Badge tone="fuchsia">Changed</Badge>}
      {busy || regen ? <span className="text-[12px] text-secondary inline-flex items-center gap-1.5 pr-1"><Spinner size={12} />{regen ? 'Making sound' : 'Translating'}</span> : (<>
        <button disabled={muted} onClick={() => setPlaying(!playing)} className={cx('press h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 hover:bg-muted disabled:text-disabled disabled:hover:bg-transparent', playing && 'bg-muted')}>
          <Ic icon={playing ? Pause : Play} size={13} />{playing ? 'Playing' : 'Listen'}
        </button>
        <button title="Make the sound again" aria-label="Make the sound again" disabled={muted} onClick={() => { setRegen(true); setTimeout(() => { setRegen(false); toast({ text: `Chapter ${i + 1} sound made again in ${l.name}`, icon: Volume2 }) }, pace(1400)) }}
          className="press size-7 rounded-[6px] flex items-center justify-center hover:bg-muted disabled:text-disabled disabled:hover:bg-transparent"><Ic icon={RotateCw} size={14} /></button>
        <button title={muted ? 'Turn sound on' : 'No sound for this chapter'} aria-label={muted ? 'Turn sound on' : 'Mute chapter'}
          onClick={() => patch(it.id, l.name, { muted: muted ? (l.muted ?? []).filter((x) => x !== c.id) : [...(l.muted ?? []), c.id] })}
          className={cx('press size-7 rounded-[6px] flex items-center justify-center hover:bg-muted', muted && 'text-rec')}><Ic icon={muted ? VolumeX : Volume2} size={14} /></button>
      </>)}
    </div>
  )
}

/* Voice model picker with a short preview per voice. The source language can also keep the original narration. */
export function VoicePicker({ value, onChange, original, wide }: { value: string; onChange: (v: string) => void; original?: boolean; wide?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={cx('relative', wide && 'flex-1 min-w-0')}>
      <button onClick={() => setOpen(!open)} className={cx('press h-8', wide ? 'w-full' : 'w-[168px]', ' pl-2.5 pr-2 rounded-[8px] border border-line-strong bg-canvas hover:border-line-hover text-[13px] flex items-center gap-1.5', open && 'border-line-hover')}>
        <Ic icon={value === ORIGINAL_VOICE ? Volume2 : Sparkles} size={14} className="text-secondary" /><span className="flex-1 min-w-0 truncate text-left">{value}</span><Ic icon={ChevronDown} size={14} className="text-secondary" />
      </button>
      <AnimatePresence>{open && <VoiceMenu value={value} original={original} onClose={() => setOpen(false)} onPick={(v) => { onChange(v); setOpen(false) }} />}</AnimatePresence>
    </div>
  )
}
function VoiceMenu({ value, original, onPick, onClose }: { value: string; original?: boolean; onPick: (v: string) => void; onClose: () => void }) {
  const [playing, setPlaying] = useState<string | null>(null)
  useEffect(() => { if (!playing) return; const t = setTimeout(() => setPlaying(null), 2200); return () => clearTimeout(t) }, [playing])
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  const opts: [string, string][] = original ? [[ORIGINAL_VOICE, 'Your recorded voice'], ...VOICES] : VOICES
  return (
    <motion.div ref={ref} data-submenu initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: T.exit }} transition={T.pop}
      className="absolute right-0 top-9 z-50 w-[260px] bg-white rounded-[12px] shadow-menu border border-line p-1">
      {opts.map(([v, d]) => (
        <div key={v} className="h-11 pl-2 pr-1 rounded-[8px] flex items-center gap-2 hover:bg-subtle cursor-pointer" onClick={() => onPick(v)}>
          <span className="w-4 flex justify-center">{v === value && <Ic icon={Check} size={15} />}</span>
          <div className="flex-1 min-w-0"><div className="text-[13px] font-medium">{v}</div><div className="text-[12px] text-secondary">{d}</div></div>
          {v !== ORIGINAL_VOICE && (
            <button aria-label={`Preview ${v}`} title="Preview" onClick={(e) => { e.stopPropagation(); setPlaying(playing === v ? null : v) }}
              className={cx('press size-7 rounded-full flex items-center justify-center', playing === v ? 'bg-inverse text-white' : 'hover:bg-muted text-ink')}>
              <Ic icon={playing === v ? Pause : Play} size={13} />
            </button>
          )}
        </div>
      ))}
    </motion.div>
  )
}

export function AddLangMenu({ taken, onPick, onClose, className }: { taken: string[]; onPick: (n: string) => void; onClose: () => void; className?: string }) {
  const [q, setQ] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  const list = useMemo(() => ALL_LANGS.filter((l) => !taken.includes(l) && l.toLowerCase().includes(q.trim().toLowerCase())), [q, taken])
  return (
    <motion.div ref={ref} data-submenu initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: T.exit }} transition={T.pop}
      className={cx('absolute z-50 w-[260px] bg-white rounded-[12px] shadow-menu border border-line p-1', className ?? 'left-0 bottom-10')}>
      <div className="h-9 px-2 flex items-center gap-2 border-b border-divider mb-1">
        <Ic icon={Search} size={15} className="text-secondary" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a language" className="flex-1 min-w-0 text-[13px] outline-none bg-transparent"
          onKeyDown={(e) => { if (e.key === 'Enter' && list[0]) onPick(list[0]); if (e.key === 'Escape') { e.stopPropagation(); onClose() } }} />
      </div>
      <div className="max-h-[240px] overflow-y-auto thin-scroll">
        {list.map((l) => <button key={l} onClick={() => onPick(l)} className="w-full h-9 px-2 rounded-[8px] text-left text-[13px] hover:bg-subtle">{l}</button>)}
        {!list.length && <div className="px-2 py-3 text-[13px] text-secondary">No language called “{q}”</div>}
      </div>
    </motion.div>
  )
}
