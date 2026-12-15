/* Version B motion (Ihor Dec 15, branch motion-version-b). A/B test respondents said Version B's animations felt nicer,
   mostly the big transitions. This file holds the B-inspired motions that fit Snaplore's look, each behind its own switch,
   plus the explorer panel (Review → "Version B animations", or ?motion in the URL) to toggle and replay them.
   Only motion changes here: no colours, type or layout. */
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeftRight, Play, RotateCcw, X } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { finishRecording, get, go, reset, set } from './store'
import { EASE_OUT, Ic, Toggle, cx } from './ui'

export type BKey = 'page' | 'stagger' | 'handoff' | 'format' | 'blur' | 'tabs'

export const B_LIST: { key: BKey; title: string; what: string; was: string }[] = [
  { key: 'page', title: 'Page change', what: 'New page fades in while it settles from 98.5% to full size, 300 ms.', was: 'Now: plain 180 ms fade.' },
  { key: 'stagger', title: 'Content cascade', what: 'On a new page the header, filters and cards (or player and panel) arrive one after another, 40 ms apart. Folder to folder stays instant.', was: 'Now: everything at once.' },
  { key: 'handoff', title: 'Stop → new video', what: 'After Stop, the new video page lifts in from slightly below and smaller, like a card being handed over.', was: 'Now: the app tab just appears.' },
  { key: 'format', title: 'Format switch', what: 'Video, Guide, Article and Slides cross-fade with a 6 px rise when you switch.', was: 'Now: hard cut.' },
  { key: 'blur', title: 'Soft blur behind overlays', what: 'Dialogs, the countdown, notifications and search blur the page behind them a little (4 px), on top of the dim.', was: 'Now: dim only.' },
  { key: 'tabs', title: 'Sliding tab underline', what: 'The underline glides to the tab you pick (Notifications drawer, Space settings).', was: 'Now: underline jumps.' },
]

type S = { on: Record<BKey, boolean>; slow: number; open: boolean; nonce: number; left: boolean }
const KEY = 'snaplore.motionB'
const allOn = () => Object.fromEntries(B_LIST.map((b) => [b.key, true])) as Record<BKey, boolean>
function load(): S {
  const base: S = { on: allOn(), slow: 1, open: false, nonce: 0, left: false }
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (s) { base.on = { ...base.on, ...s.on }; base.slow = s.slow ?? 1; base.left = !!s.left }
    else base.open = true // first visit on this branch: show the explorer straight away
  } catch { /* ignore */ }
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('motion')) base.open = true
  return base
}
let st: S = load()
const subs = new Set<() => void>()
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
function update(p: Partial<S>) {
  st = { ...st, ...p }
  try { localStorage.setItem(KEY, JSON.stringify({ on: st.on, slow: st.slow, left: st.left })) } catch { /* ignore */ }
  applyRoot()
  subs.forEach((f) => f())
}
function applyRoot() {
  if (typeof document === 'undefined') return
  const r = document.documentElement
  r.classList.toggle('b-blur', st.on.blur)
  r.style.setProperty('--b-slow', String(st.slow))
}
applyRoot()

/** Read a switch outside React (event handlers, store actions). */
export const bOn = (k: BKey) => st.on[k]
/** Slow-motion factor for the explorer (1 = real speed). */
export const bSlow = () => st.slow
export const useB = (k: BKey) => useSyncExternalStore(subscribe, () => st.on[k])
export const useBSlow = () => useSyncExternalStore(subscribe, () => st.slow)
/** Bumped by Replay so the current page re-mounts and plays its entrance again. */
export const useBNonce = () => useSyncExternalStore(subscribe, () => st.nonce)
const bump = () => update({ nonce: st.nonce + 1 })

/* Stop → new video hand-off: finishRecording marks it, the app tab reads it once. */
let handoff = false
export const markHandoff = () => { handoff = true }
export const takeHandoff = () => { const h = handoff; handoff = false; return h && st.on.handoff }

export const openMotionB = () => update({ open: true })

/* ---------- Replays: take you to a place where the motion shows, then play it ---------- */
const later = (fn: () => void, ms: number) => window.setTimeout(fn, ms * st.slow)
const toLibrary = () => { if (get().activeTab !== 'app' || get().route.name !== 'library') { set({ navOpen: true }); go({ name: 'library' }) } }
const REPLAY: Record<BKey, () => void> = {
  page: () => {
    const r = get().route
    if (r.name === 'watch') { go({ name: 'library' }); later(() => go(r), 900) }
    else { toLibrary(); later(() => go({ name: 'watch', id: 'r-export' }), 500); later(() => go({ name: 'library' }), 1700) }
  },
  stagger: () => { if (get().activeTab !== 'app') toLibrary(); bump() },
  handoff: () => { reset(); set({ review: false, time: 94, markers: [] }); later(() => finishRecording(), 600) },
  format: () => {
    const id = 'g-export' // a guide, so every format exists
    const seq = ['video', 'article', 'slides', 'guide'] as const
    const r = get().route
    if (r.name !== 'watch' || r.id !== id) { set({ activeTab: 'app', appTab: true }); go({ name: 'watch', id, format: 'guide' }) }
    seq.forEach((f, i) => later(() => go({ name: 'watch', id, format: f }), 700 + i * 900))
  },
  blur: () => { toLibrary(); later(() => set({ moveFor: ['r-export'] }), 300) },
  tabs: () => {
    update({ left: true }) // the drawer opens on the right
    toLibrary()
    later(() => set({ navDemo: 'notifs', navDemoN: get().navDemoN + 1 }), 300)
    const tab = (n: number) => (document.querySelectorAll('[role=tablist] [role=tab]')[n] as HTMLElement | undefined)?.click()
    ;[1, 2, 0].forEach((n, i) => later(() => tab(n), 1000 + i * 800))
  },
}

/* ---------- Explorer panel ---------- */
export function MotionBPanel() {
  const s = useSyncExternalStore(subscribe, () => st)
  const all = B_LIST.every((b) => s.on[b.key]), none = B_LIST.every((b) => !s.on[b.key])
  const setAll = (v: boolean) => update({ on: Object.fromEntries(B_LIST.map((b) => [b.key, v])) as Record<BKey, boolean> })
  return (
    <AnimatePresence>
      {s.open && (
        <motion.div data-review initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.12 } }}
          transition={{ duration: 0.2, ease: EASE_OUT }} style={{ transformOrigin: s.left ? 'top left' : 'top right' }}
          className={cx('absolute top-6 z-[101] w-[320px] max-h-[calc(100vh-120px)] overflow-y-auto thin-scroll bg-[#191818f2] text-white rounded-[14px] shadow-[0_12px_40px_rgba(0,0,0,0.35)] p-3 backdrop-blur text-[13px]', s.left ? 'left-6' : 'right-6')}>
          <div className="flex items-center gap-2 px-1">
            <span className="font-semibold flex-1">Version B animations</span>
            <button onClick={() => { setAll(true); update({ slow: 1 }) }} className="h-6 px-1.5 rounded-[6px] hover:bg-white/10 flex items-center gap-1 text-white/70 text-[12px]"><Ic icon={RotateCcw} size={12} />Reset</button>
            <button onClick={() => update({ left: !s.left })} className="size-6 rounded-[6px] hover:bg-white/10 flex items-center justify-center" title="Move panel to the other side"><Ic icon={ArrowLeftRight} size={13} /></button>
            <button onClick={() => update({ open: false })} className="size-6 rounded-[6px] hover:bg-white/10 flex items-center justify-center" title="Close"><Ic icon={X} size={15} /></button>
          </div>
          <div className="mt-2 mx-1 p-1 rounded-[8px] bg-white/10 flex gap-1">
            {([['Version B', true], ['Current', false]] as const).map(([l, v]) => {
              const sel = v ? all : none
              return (
                <button key={l} onClick={() => setAll(v)} className={cx('relative flex-1 h-7 rounded-[6px] text-[12px] font-medium', sel ? 'text-ink' : 'text-white/80 hover:text-white')}>
                  {sel && <motion.span layoutId="mb-pill" transition={{ duration: 0.2, ease: EASE_OUT }} className="absolute inset-0 rounded-[6px] bg-white" />}
                  <span className="relative">{l}</span>
                </button>
              )
            })}
          </div>
          <div className="mt-2">
            {B_LIST.map((b, i) => (
              <div key={b.key} className="px-1 py-2 border-t border-white/10 first:border-t-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-white/45 w-5">B{i + 1}</span>
                  <span className="flex-1 font-medium">{b.title}</span>
                  <button onClick={() => { set({ moveFor: null }); REPLAY[b.key]() }} title="Replay" className="h-6 px-2 rounded-[6px] bg-white/10 hover:bg-white/15 flex items-center gap-1 text-[12px]"><Ic icon={Play} size={11} />Replay</button>
                  <Toggle on={s.on[b.key]} onChange={(v) => update({ on: { ...s.on, [b.key]: v } })} />
                </div>
                <div className="pl-7 pt-1 text-[12px] leading-[16px] text-white/60">{b.what} <span className="text-white/40">{b.was}</span></div>
              </div>
            ))}
          </div>
          <div className="px-1 pt-2 text-[11px] uppercase tracking-[0.6px] text-white/45">Speed</div>
          <div className="flex gap-1 px-1 py-1">
            {[1, 2, 4].map((f) => (
              <button key={f} onClick={() => update({ slow: f })} className={cx('flex-1 h-7 rounded-[6px] text-[12px]', s.slow === f ? 'bg-white text-ink font-medium' : 'bg-white/10 hover:bg-white/15')}>{f === 1 ? 'Real speed' : `${f}× slower`}</button>
            ))}
          </div>
          <div className="px-1 pt-2 text-[11px] text-white/45 leading-[15px]">Switches are saved in this browser. Turn one off to compare with today’s motion, then press Replay.</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
