/* Version B motion (Ihor Dec 15, branch motion-version-b). A/B test respondents said Version B's animations felt nicer,
   mostly the big transitions. This file holds the B-inspired motions that fit Snaplore's look, each behind its own switch,
   plus the explorer panel (Review → "Version B animations", or ?motion in the URL) to toggle and replay them.
   Only motion changes here: no colours, type or layout. */
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeftRight, Play, RotateCcw, X } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { get, go, reset, set } from './store'
import { EASE_OUT, Ic, Toggle, cx } from './ui'

export type BKey = 'page' | 'stagger' | 'format' | 'panel' | 'sidebar' | 'dialog' | 'blur' | 'tabs' | 'morph'

/* Values read from Version B's code (src/styles/tokens.css, Dialog.tsx, RecordingBar.tsx, Sidebar.tsx, MomentRows.tsx).
   B's two curves: snappy for things arriving, glide for things moving or leaving. */
export const SNAPPY = [0.2, 0.8, 0.2, 1] as const
export const GLIDE = [0.65, 0, 0.35, 1] as const

export const B_LIST: { key: BKey; title: string; what: string; was: string }[] = [
  { key: 'page', title: 'Page change: clean swap', what: 'The old page is gone at once and the new one builds itself up (B2). No cross-fade, so two pages never show at once.', was: 'Now: 180 ms cross-fade.' },
  { key: 'stagger', title: 'Page groups rise in', what: 'Title, then filters, then content rise 10 px and fade in, 500 ms, 50 ms apart. Only when a page opens: folder to folder stays instant.', was: 'Now: everything at once.' },
  { key: 'format', title: 'Format switch', what: 'Video, Guide, Article and Slides: the new format rises 10 px and fades in, 500 ms.', was: 'Now: hard cut.' },
  { key: 'panel', title: 'Side panel tabs', what: 'Switching Chapters, Transcript and Comments: the pane fades up 4 px (300 ms) and chapter rows rise in 24 ms apart.', was: 'Now: hard cut.' },
  { key: 'sidebar', title: 'Sidebar fold', what: 'Width moves in 300 ms on B’s snappy curve; labels fade in 160 ms after a 60 ms wait.', was: 'Now: 160 ms (Nav motion tuner).' },
  { key: 'dialog', title: 'Dialogs open and close', what: 'Opens: rises 6 px and grows from 98%, 200 ms. Closes: sinks 4 px and shrinks to 98%, 150 ms. Backdrop fades 150 ms.', was: 'Now: spring from 96%, 8 px.' },
  { key: 'blur', title: 'Blur behind overlays', what: 'Dialogs, the countdown, notifications and search blur the page behind them by 2 px, on top of the dim.', was: 'Now: dim only.' },
  { key: 'tabs', title: 'Sliding tab underline', what: 'The underline glides to the picked tab, 280 ms snappy (B slides its tab pill the same way).', was: 'Now: underline jumps.' },
  { key: 'morph', title: 'Countdown becomes the bar', what: 'When the countdown ends, its dark circle glides into the recording bar and takes its shape, 300 ms.', was: 'Now: the circle fades out.' },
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
  r.classList.toggle('b-sidebar', st.on.sidebar)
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

/* B9: the countdown circle's last box, so the ghost can start there */
export const morphFrom: { rect: DOMRect | null } = { rect: null }

/** B9 ghost: a dark shape that glides from the countdown circle to the recording bar, then fades as the bar shows. */
export function MorphGhost({ from, to, onDone }: { from: DOMRect; to: DOMRect; onDone: () => void }) {
  const slow = st.slow
  return (
    <motion.div aria-hidden className="fixed z-[45] pointer-events-none bg-inverse shadow-popup"
      initial={{ left: from.left, top: from.top, width: from.width, height: from.height, borderRadius: from.width / 2, opacity: 1 }}
      animate={{ left: to.left, top: to.top, width: to.width, height: to.height, borderRadius: 26, opacity: [1, 1, 0] }}
      transition={{ duration: 0.3 * slow, ease: GLIDE, opacity: { duration: 0.42 * slow, times: [0, 0.72, 1], ease: 'linear' } }}
      onAnimationComplete={onDone} />
  )
}

export const openMotionB = () => update({ open: true })

/* ---------- Replays: take you to a place where the motion shows, then play it ---------- */
const later = (fn: () => void, ms: number) => window.setTimeout(fn, ms * st.slow)
const toLibrary = () => { if (get().activeTab !== 'app' || get().route.name !== 'library') { set({ navOpen: true }); go({ name: 'library' }) } }
const REPLAY: Record<BKey, () => void> = {
  page: () => {
    const r = get().route
    if (get().activeTab === 'app' && r.name === 'watch') { go({ name: 'library' }); later(() => go(r), 1200) }
    else { toLibrary(); later(() => go({ name: 'watch', id: 'r-export' }), 500); later(() => go({ name: 'library' }), 2000) }
  },
  stagger: () => { if (get().activeTab !== 'app') toLibrary(); bump() },
  format: () => {
    const id = 'g-export' // a guide, so every format exists
    const seq = ['video', 'article', 'slides', 'guide'] as const
    const r = get().route
    if (get().activeTab !== 'app' || r.name !== 'watch' || r.id !== id) { set({ activeTab: 'app', appTab: true }); go({ name: 'watch', id, format: 'guide' }) }
    seq.forEach((f, i) => later(() => go({ name: 'watch', id, format: f }), 700 + i * 1000))
  },
  panel: () => {
    update({ left: true }) // the side panel is on the right
    const r = get().route
    if (get().activeTab !== 'app' || r.name !== 'watch') { set({ activeTab: 'app', appTab: true }); go({ name: 'watch', id: 'g-export', format: 'guide' }) }
    const tab = (n: number) => (document.querySelectorAll('[data-vp-tabs] button')[n] as HTMLElement | undefined)?.click()
    ;[1, 2, 0].forEach((n, i) => later(() => tab(n), 800 + i * 1000))
  },
  sidebar: () => {
    toLibrary()
    later(() => set({ navOpen: false }), 400)
    later(() => set({ navOpen: true }), 1400)
  },
  dialog: () => { toLibrary(); later(() => set({ moveFor: ['r-export'] }), 300); later(() => set({ moveFor: null }), 1600) },
  blur: () => { toLibrary(); later(() => set({ moveFor: ['r-export'] }), 300) },
  tabs: () => {
    update({ left: true }) // the drawer opens on the right
    toLibrary()
    later(() => set({ navDemo: 'notifs', navDemoN: get().navDemoN + 1 }), 300)
    const tab = (n: number) => (document.querySelectorAll('[role=tablist] [role=tab]')[n] as HTMLElement | undefined)?.click()
    ;[1, 2, 0].forEach((n, i) => later(() => tab(n), 1000 + i * 800))
  },
  morph: () => { reset(); set({ review: false, phase: 'countdown', countdown: 3 }) },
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
