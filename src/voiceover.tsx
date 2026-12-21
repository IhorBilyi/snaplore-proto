/* AI voice-over (doc G3, Ihor Dec 18 "implement", Figma page 1563:3926: V1 + V3 for authors, V4 + V5 for readers).
   One model with Languages (G2, languages.tsx): every language has a voice. The recorded language is read by the
   Original narration or an AI voice (item.langVoice, picked in the Languages dialog or in the Narration bar here);
   translations are always read by their own AI voice.
   - V1: the source row of the Languages dialog picks the voice (setSourceVoice), same as the Narration bar below.
   - Dec 21 (Ihor, Figma 1628:4558): the Narration bar left the Chapters panel. The header Languages menu (langmenu.tsx) picks
     the narration source (original / redub / script / none); Edit scripts opens ScriptsPanel in the side panel. Edits are
     re-voiced and re-translated on their own.
   - V4: player ⚙ › Narration: AI voice or Original narration (the original only exists in the recorded language).
   - V5: Article: Listen on every chapter heading + a slim audio bar that moves on to the next chapter. */
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronLeft, Pause, Play, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Chapter, Item } from './data'
import { transcriptFor } from './data'
import { autoTranslate, get, updateItem } from './store'
import { Btn, Ic, Spinner, T, cx, fmt } from './ui'
import { ORIGINAL_VOICE, VOICES, sourceOf } from './languages'

export const isAI = (v?: string) => !!v && v !== ORIGINAL_VOICE
export const scriptOf = (it: Item, c: Chapter) => it.voScripts?.[c.id] ?? c.desc ?? c.title
const pace = (ms: number) => (get().sim.fast ? ms / 4 : ms)
const fresh = (id: string) => get().items.find((i) => i.id === id)

/* Voice the given chapters one by one (a few seconds each in the demo) */
function voice(id: string, ids: string[]) {
  const it = fresh(id); if (!it || !ids.length) return
  updateItem(id, { voBusy: [...new Set([...(it.voBusy ?? []), ...ids])] })
  ids.forEach((cid, k) => setTimeout(() => {
    const now = fresh(id); if (!now) return
    updateItem(id, { voBusy: (now.voBusy ?? []).filter((x) => x !== cid), voStale: (now.voStale ?? []).filter((x) => x !== cid) })
  }, pace(900 + k * 700)))
}
/* Picking the recorded language's voice: switching to an AI voice (or to another AI voice) voices every chapter */
export function setSourceVoice(it: Item, v: string) {
  const was = it.langVoice ?? ORIGINAL_VOICE
  if (v === was) return
  updateItem(it.id, { langVoice: v, ...(isAI(v) ? {} : { voBusy: [], voStale: [] }) })
  if (isAI(v)) voice(it.id, it.chapters.map((c) => c.id))
}
export const revoice = (it: Item, ids: string[]) => voice(it.id, ids)
function editScript(it: Item, c: Chapter, text: string) {
  const changed = text !== scriptOf(it, c)
  if (!changed) return
  updateItem(it.id, {
    voScripts: { ...(it.voScripts ?? {}), [c.id]: text },
    /* translations read this chapter from the same words, so they re-translate it on their own */
    langs: autoTranslate(it, [c.id]),
  })
  /* Ihor Dec 21: no "sound is out of date" state, an edited script is re-voiced on its own */
  if (isAI(it.langVoice ?? ORIGINAL_VOICE)) voice(it.id, [c.id])
}

/* A play button that "plays" for the length of a chapter (no real audio in the prototype) */
function useFakePlay(len: number, onEnd?: () => void) {
  const [t, setT] = useState<number | null>(null)
  useEffect(() => {
    if (t === null) return
    if (t >= len) { setT(null); onEnd?.(); return }
    const h = setTimeout(() => setT((x) => (x === null ? null : x + 1)), get().sim.fast ? 120 : 400)
    return () => clearTimeout(h)
  }, [t, len]) // eslint-disable-line react-hooks/exhaustive-deps
  return { t, playing: t !== null, toggle: () => setT(t === null ? 0 : null), stop: () => setT(null), start: () => setT(0) }
}
const chLen = (it: Item, i: number) => Math.max(1, Math.round((i < it.chapters.length - 1 ? it.chapters[i + 1].start : it.duration) - it.chapters[i].start))

/* ============ Narration source (Ihor Dec 21, Figma 1628:4558) ============
   The header Languages menu picks where the guide's voice comes from: the recording itself, a redub (an AI voice says the
   words from the transcript), an AI voice reading one script per chapter, or no narration at all. */
export type NarrSource = 'original' | 'redub' | 'scripts' | 'none'
export const NARR_SOURCES: { v: NarrSource; label: string }[] = [
  { v: 'original', label: 'Original recording' },
  { v: 'redub', label: 'Redub with an AI voice' },
  { v: 'scripts', label: 'Provide a script' },
  { v: 'none', label: 'No narration' },
]
export const narrSource = (it: Item): NarrSource => it.voSource ?? (isAI(it.langVoice) ? 'scripts' : 'original')
const aiVoiceOf = (it: Item) => (isAI(it.langVoice) ? it.langVoice! : it.voVoice ?? VOICES[0][0])
export function setNarrSource(it: Item, src: NarrSource) {
  if (src === narrSource(it)) return
  if (src === 'redub' || src === 'scripts') {
    const v = aiVoiceOf(it)
    updateItem(it.id, { voSource: src, langVoice: v, voVoice: v })
    voice(it.id, it.chapters.map((c) => c.id))
  } else updateItem(it.id, { voSource: src, langVoice: ORIGINAL_VOICE, voVoice: aiVoiceOf(it), voBusy: [], voStale: [] })
}
/* What is said in a chapter: the transcript lines inside it (edited words win) */
export const saidOf = (it: Item, c: Chapter, i: number) => {
  if (it.voSaid?.[c.id]) return it.voSaid[c.id]
  const end = i < it.chapters.length - 1 ? it.chapters[i + 1].start : it.duration + 1
  const lines = transcriptFor(it).filter((l) => l.t >= c.start && l.t < end).map((l) => l.text)
  return lines.join(' ') || c.desc || c.title
}
function editSaid(it: Item, c: Chapter, i: number, text: string) {
  if (text === saidOf(it, c, i)) return
  updateItem(it.id, { voSaid: { ...(it.voSaid ?? {}), [c.id]: text }, langs: autoTranslate(it, [c.id]) })
  voice(it.id, [c.id])
}

/* Scripts (or, for a redub, what is said) open in the side panel from the Languages menu; Done goes back to Chapters */
export function ScriptsPanel({ it, onDone }: { it: Item; onDone: () => void }) {
  const redub = narrSource(it) === 'redub'
  return (<>
    <div className="shrink-0 h-14 pl-6 pr-4 flex items-center justify-between">
      <h2 className="text-[17px] font-semibold tracking-[-0.2px]">{redub ? 'What is said' : 'Scripts'}</h2>
      <Btn size="sm" kind="primary" onClick={onDone}>Done</Btn>
    </div>
    <div className="flex-1 min-h-0 overflow-y-auto thin-scroll">
      <div className="px-4 pb-6 flex flex-col gap-3">
        {it.chapters.map((c, i) => <NarrationCard key={c.id} it={it} c={c} i={i} redub={redub} />)}
      </div>
    </div>
  </>)
}
function NarrationCard({ it, c, i, redub }: { it: Item; c: Chapter; i: number; redub: boolean }) {
  const text = redub ? saidOf(it, c, i) : scriptOf(it, c)
  const [draft, setDraft] = useState(text)
  useEffect(() => setDraft(text), [text])
  const busy = it.voBusy?.includes(c.id)
  const len = chLen(it, i)
  const p = useFakePlay(len)
  useEffect(() => { if (busy) p.stop() }, [busy]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => { const now = fresh(it.id)!; const v = draft.trim() || text; if (redub) editSaid(now, c, i, v); else editScript(now, c, v) }
  return (
    <div className="rounded-[12px] border border-line bg-white p-3 flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <span className="flex-1 min-w-0 truncate text-[14px] font-semibold">{i + 1}. {c.title}</span>
        <span className="font-mono text-[11px] text-secondary bg-muted rounded-[6px] px-1.5 py-0.5">{fmt(c.start)}</span>
      </div>
      <textarea value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={save}
        rows={2} aria-label={`${redub ? 'Words' : 'Script'} for chapter ${i + 1}`}
        className={cx('w-full resize-none [field-sizing:content] rounded-[8px] px-3 py-2 text-[13px] leading-[20px] outline-none transition-colors',
          busy ? 'bg-subtle text-disabled' : 'bg-subtle text-secondary hover:bg-muted focus:bg-white focus:text-ink focus:shadow-[0_0_0_1.5px_var(--color-rec-bright)]')} disabled={busy} />
      <div className="h-7 flex items-center gap-2.5">
        {busy ? (
          <span className="text-[12px] font-medium text-secondary inline-flex items-center gap-1.5"><Spinner size={13} />{redub ? 'Redubbing' : 'Voicing'} with {it.langVoice}…</span>
        ) : (<>
          <button onClick={p.toggle} aria-label={p.playing ? 'Pause' : `Listen to chapter ${i + 1}`}
            className={cx('press size-7 rounded-full flex items-center justify-center shrink-0', p.playing ? 'bg-rec-bright text-white' : 'bg-muted text-ink hover:bg-muted-hover')}>
            <Ic icon={p.playing ? Pause : Play} size={13} />
          </button>
          {p.playing ? (<>
            <span className="flex-1 h-[3px] rounded-full bg-muted overflow-hidden"><span className="block h-full bg-rec-bright transition-[width] duration-300" style={{ width: `${((p.t ?? 0) / len) * 100}%` }} /></span>
            <span className="font-mono text-[11px] text-secondary">{fmt(p.t ?? 0)} / {fmt(len)}</span>
          </>) : <span className="flex-1 text-[12px] font-medium text-secondary">Listen · {fmt(len)}</span>}
        </>)}
      </div>
    </div>
  )
}

/* ============ V4: player ⚙ › Narration ============ */
/* Who reads the guide for this reader: the AI voice of the language they're in, or the original recording (only in the recorded language) */
export const narrationVoice = (it: Item, lang: string, narr: 'ai' | 'original') => {
  if (narrSource(it) === 'none') return ''
  const tr = it.langs?.find((l) => l.name === lang)
  if (tr) return tr.voice
  return isAI(it.langVoice) && narr === 'ai' ? it.langVoice! : ORIGINAL_VOICE
}
/* The row only shows when there's an AI voice to choose (or to explain) */
export const hasNarrationChoice = (it: Item, lang: string) => narrSource(it) !== 'none' && (isAI(it.langVoice) || !!it.langs?.find((l) => l.name === lang))
export function NarrationPage({ it, lang, narr, setNarr, onBack, row }: { it: Item; lang: string; narr: 'ai' | 'original'; setNarr: (v: 'ai' | 'original') => void; onBack: () => void; row: string }) {
  const tr = it.langs?.find((l) => l.name === lang)
  const ai = tr ? tr.voice : isAI(it.langVoice) ? it.langVoice! : null
  const opts: { v: 'ai' | 'original'; label: string; sub: string; off?: boolean }[] = [
    ...(ai ? [{ v: 'ai' as const, label: ai, sub: tr ? `AI voice · ${tr.name}` : 'AI voice · reads the chapter scripts' }] : []),
    { v: 'original', label: ORIGINAL_VOICE, sub: tr ? `${sourceOf(it)} only` : 'The recorded voice', off: !!tr },
  ]
  const sel = tr ? 'ai' : narr
  return (<>
    <button onClick={onBack} className="w-full h-10 px-2 flex items-center gap-2 text-[14px] font-semibold rounded-[8px] hover:bg-inv-control"><Ic icon={ChevronLeft} size={16} />Narration</button>
    <div className="h-px bg-inv-control my-0.5" />
    {opts.map((o) => (
      <button key={o.v} disabled={o.off} onClick={() => { setNarr(o.v); onBack() }} className={cx(row, '!h-auto py-2', o.off && 'opacity-45 pointer-events-none')}>
        <span className="w-4 flex justify-center self-start mt-0.5">{o.v === sel && <Ic icon={Check} size={16} />}</span>
        <span className="flex-1 min-w-0"><span className="block">{o.label}</span><span className="block text-[12px] text-white/50">{o.sub}</span></span>
      </button>
    ))}
    {tr && <div className="pl-10 pr-3 py-1.5 text-[12px] leading-[17px] font-medium text-white/50">Switch Language to {sourceOf(it)} to hear the original recording.</div>}
  </>)
}

/* ============ V5: Listen per chapter in the Article ============ */
export function ListenPill({ playing, t, onClick }: { playing: boolean; t: number; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={playing ? 'Pause' : 'Listen to this chapter'}
      className={cx('press ml-auto shrink-0 h-8 pl-1 pr-3 rounded-full inline-flex items-center gap-2 text-[12px] font-medium transition-colors',
        playing ? 'bg-rec-subtle text-rec' : 'border border-line text-secondary hover:text-ink hover:border-line-hover')}>
      <span className={cx('size-6 rounded-full flex items-center justify-center', playing ? 'bg-rec-bright text-white' : 'bg-muted text-ink')}><Ic icon={playing ? Pause : Play} size={12} /></span>
      {playing ? <span className="font-mono">{fmt(t)}</span> : 'Listen'}
    </button>
  )
}
/* Article listening: which chapter is playing, its position, and the bar at the bottom. Moves on to the next chapter. */
export function useArticleListen(it: Item) {
  const [ci, setCi] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [t, setT] = useState(0)
  const len = ci === null ? 1 : chLen(it, ci)
  useEffect(() => {
    if (ci === null || paused) return
    if (t >= len) { if (ci < it.chapters.length - 1) { setCi(ci + 1); setT(0) } else { setCi(null); setT(0) } return }
    const h = setTimeout(() => setT((x) => x + 1), get().sim.fast ? 120 : 400)
    return () => clearTimeout(h)
  }, [ci, t, paused, len, it.chapters.length])
  return {
    ci, t, len, paused,
    toggle: (i: number) => { if (ci === i) setPaused(!paused); else { setCi(i); setT(0); setPaused(false) } },
    pause: () => setPaused(!paused),
    close: () => { setCi(null); setT(0); setPaused(false) },
  }
}
export function ListenBar({ it, l, voice }: { it: Item; l: ReturnType<typeof useArticleListen>; voice: string }) {
  const c = l.ci !== null ? it.chapters[l.ci] : null
  const next = l.ci !== null ? it.chapters[l.ci + 1] : null
  return (
    <AnimatePresence>{c && (
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16, transition: T.exit }} transition={T.ui}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[min(600px,calc(100vw-48px))] h-[52px] pl-2 pr-4 rounded-full bg-inverse text-white shadow-menu flex items-center gap-3.5">
        <button onClick={l.pause} aria-label={l.paused ? 'Play' : 'Pause'} className="press size-9 rounded-full bg-rec-bright flex items-center justify-center shrink-0"><Ic icon={l.paused ? Play : Pause} size={15} /></button>
        <div className="min-w-0 w-[200px]">
          <div className="text-[13px] font-medium truncate">{(l.ci ?? 0) + 1}. {c.title}</div>
          <div className="text-[11px] text-white/55 truncate">{voice === ORIGINAL_VOICE ? 'Original recording' : `AI voice · ${voice}`}{next ? ` · next: ${(l.ci ?? 0) + 2}. ${next.title}` : ''}</div>
        </div>
        <span className="flex-1 h-[3px] rounded-full bg-white/20 overflow-hidden"><span className="block h-full bg-rec-bright transition-[width] duration-300" style={{ width: `${(l.t / l.len) * 100}%` }} /></span>
        <span className="font-mono text-[11px] text-white/60 shrink-0">{fmt(l.t)} / {fmt(l.len)}</span>
        <button onClick={l.close} aria-label="Stop listening" className="press size-7 -mr-1.5 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10"><Ic icon={X} size={14} /></button>
      </motion.div>
    )}</AnimatePresence>
  )
}
