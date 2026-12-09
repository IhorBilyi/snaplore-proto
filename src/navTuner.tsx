/* Nav motion playground (Ihor Dec 9): live sliders for every nav animation timing + easing.
   Values are CSS custom properties on :root (read by the .nav-* rules in index.css) plus the peek
   timers read by AppNav. Persisted in localStorage; Reset + Copy values. Opened from Review → Playground. */
import { AnimatePresence, motion } from 'motion/react'
import { Check, Copy, Play, RotateCcw, X } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { get, set } from './store'
import { Ic, cx } from './ui'

export type Bez = [number, number, number, number]
export type NavMotion = {
  width: number; widthEase: Bez
  labelIn: number; labelDelay: number; labelOut: number; labelShift: number; labelEase: Bez
  peekDelay: number; peekGrace: number
  swap: number
  slowmo: number
}

export const NAV_MOTION_DEFAULTS: NavMotion = {
  width: 160, widthEase: [0.23, 1, 0.32, 1],
  labelIn: 160, labelDelay: 70, labelOut: 100, labelShift: 6, labelEase: [0.23, 1, 0.32, 1],
  peekDelay: 50, peekGrace: 150,
  swap: 400,
  slowmo: 1,
}

const PRESETS: [string, Bez][] = [
  ['Ease in-out (strong)', [0.77, 0, 0.175, 1]],
  ['Ease out (strong)', [0.23, 1, 0.32, 1]],
  ['Ease out quart', [0.25, 1, 0.5, 1]],
  ['Ease in-out cubic', [0.65, 0, 0.35, 1]],
  ['Material standard', [0.4, 0, 0.2, 1]],
  ['iOS drawer', [0.32, 0.72, 0, 1]],
  ['CSS ease', [0.25, 0.1, 0.25, 1]],
  ['Linear', [0, 0, 1, 1]],
]

const KEY = 'snaplore.navMotion'
let state: NavMotion = load()
let open = false
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

function load(): NavMotion {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) return { ...NAV_MOTION_DEFAULTS, ...s } } catch { /* ignore */ }
  return { ...NAV_MOTION_DEFAULTS }
}
const bez = (b: Bez) => `cubic-bezier(${b.map((n) => +n.toFixed(3)).join(', ')})`

function apply(m: NavMotion) {
  const r = document.documentElement.style
  const ms = (n: number) => `${Math.round(n * m.slowmo)}ms`
  r.setProperty('--nav-dur', ms(m.width))
  r.setProperty('--nav-ease', bez(m.widthEase))
  r.setProperty('--nav-label-in', ms(m.labelIn))
  r.setProperty('--nav-label-delay', ms(m.labelDelay))
  r.setProperty('--nav-label-out', ms(m.labelOut))
  r.setProperty('--nav-label-shift', `${-m.labelShift}px`)
  r.setProperty('--nav-label-ease', bez(m.labelEase))
  r.setProperty('--nav-swap', ms(m.swap))
}
if (typeof document !== 'undefined') apply(state)

/** Peek timers for AppNav, read at call time so sliders apply instantly. */
export const navMotion = () => state
export const peekDelay = () => state.peekDelay * state.slowmo
export const peekGrace = () => state.peekGrace * state.slowmo

function update(p: Partial<NavMotion>) {
  state = { ...state, ...p }
  apply(state)
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* ignore */ }
  emit()
}
export function openNavTuner() { open = true; emit() }
const close = () => { open = false; emit() }

function valuesText(m: NavMotion) {
  return [
    `Nav motion (Snaplore prototype)`,
    `Open/close width: ${m.width}ms ${bez(m.widthEase)}`,
    `Labels in: ${m.labelIn}ms after ${m.labelDelay}ms delay, ${bez(m.labelEase)}, slide ${m.labelShift}px`,
    `Labels out: ${m.labelOut}ms`,
    `Peek: opens after ${m.peekDelay}ms rest, closes after ${m.peekGrace}ms grace`,
    `Logo ⇄ toggle swap: ${m.swap}ms`,
  ].join('\n')
}

/* ---------- UI ---------- */
function Slider({ label, value, min, max, step = 1, unit = 'ms', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="block px-1 py-1">
      <div className="flex items-center text-[12px] mb-1">
        <span className="flex-1 text-white/80">{label}</span>
        <span className="font-mono text-white tabular-nums">{+value.toFixed(2)}{unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="tuner-range w-full" />
    </label>
  )
}

function Curve({ b }: { b: Bez }) {
  const W = 56, H = 56, p = 6
  const x = (v: number) => p + v * (W - 2 * p)
  const y = (v: number) => H - p - v * (H - 2 * p)
  return (
    <svg width={W} height={H} className="shrink-0 rounded-[8px] bg-white/5 overflow-visible">
      <path d={`M${x(0)} ${y(0)} L${x(b[0])} ${y(b[1])} M${x(1)} ${y(1)} L${x(b[2])} ${y(b[3])}`} stroke="rgba(255,255,255,0.25)" strokeWidth="1" fill="none" />
      <path d={`M${x(0)} ${y(0)} C${x(b[0])} ${y(b[1])} ${x(b[2])} ${y(b[3])} ${x(1)} ${y(1)}`} stroke="#F2715C" strokeWidth="1.75" fill="none" />
      <circle cx={x(b[0])} cy={y(b[1])} r="2.5" fill="white" /><circle cx={x(b[2])} cy={y(b[3])} r="2.5" fill="white" />
    </svg>
  )
}

function EasePicker({ label, value, onChange }: { label: string; value: Bez; onChange: (b: Bez) => void }) {
  const [custom, setCustom] = useState(false)
  const match = PRESETS.find(([, p]) => p.every((n, i) => Math.abs(n - value[i]) < 0.001))
  return (
    <div className="px-1 py-1">
      <div className="text-[12px] text-white/80 mb-1">{label}</div>
      <div className="flex gap-2 items-start">
        <Curve b={value} />
        <div className="flex-1 min-w-0">
          <select value={match ? match[0] : 'custom'} onChange={(e) => { const p = PRESETS.find(([n]) => n === e.target.value); if (p) onChange([...p[1]] as Bez); else setCustom(true) }}
            className="w-full h-7 rounded-[6px] bg-white/10 text-white text-[12px] px-1.5 outline-none">
            {PRESETS.map(([n]) => <option key={n} value={n} className="text-ink">{n}</option>)}
            <option value="custom" className="text-ink">Custom…</option>
          </select>
          <div className="font-mono text-[11px] text-white/55 mt-1 truncate">{bez(value)}</div>
          <button onClick={() => setCustom((c) => !c)} className="text-[11px] text-white/55 hover:text-white mt-0.5">{custom ? 'Hide curve sliders' : 'Edit curve'}</button>
        </div>
      </div>
      {custom && (
        <div className="grid grid-cols-2 gap-x-2 mt-1">
          {(['x1', 'y1', 'x2', 'y2'] as const).map((k, i) => (
            <Slider key={k} label={k} unit="" value={value[i]} min={i % 2 ? -0.5 : 0} max={i % 2 ? 1.5 : 1} step={0.01}
              onChange={(v) => { const n = [...value] as Bez; n[i] = v; onChange(n) }} />
          ))}
        </div>
      )}
    </div>
  )
}

const Head = ({ children }: { children: string }) => <div className="px-1 pt-3 pb-0.5 text-[11px] uppercase tracking-[0.6px] text-white/45">{children}</div>

export function NavTuner() {
  const isOpen = useSyncExternalStore(subscribe, () => open)
  const m = useSyncExternalStore(subscribe, () => state)
  const [copied, setCopied] = useState(false)
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 1400); return () => clearTimeout(t) }, [copied])
  const replay = () => {
    const k = get().route.name === 'watch' ? 'navVideoOpen' : 'navOpen'
    const was = get()[k]
    set({ [k]: !was })
    window.setTimeout(() => set({ [k]: was }), (Math.max(m.width, m.labelDelay + m.labelIn) + 450) * m.slowmo)
  }
  const copy = async () => { try { await navigator.clipboard.writeText(valuesText(m)); setCopied(true) } catch { /* ignore */ } }
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div data-review initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.12 } }}
          style={{ transformOrigin: 'top right' }}
          className="absolute right-6 top-6 z-[101] w-[300px] max-h-[calc(100vh-120px)] overflow-y-auto thin-scroll bg-[#191818f2] text-white rounded-[14px] shadow-[0_12px_40px_rgba(0,0,0,0.35)] p-3 backdrop-blur text-[13px]">
          <div className="flex items-center gap-2 px-1">
            <span className="font-semibold flex-1">Nav motion</span>
            <button onClick={() => update({ ...NAV_MOTION_DEFAULTS })} className="h-6 px-1.5 rounded-[6px] hover:bg-white/10 flex items-center gap-1 text-white/70 text-[12px]"><Ic icon={RotateCcw} size={12} />Reset</button>
            <button onClick={close} className="size-6 rounded-[6px] hover:bg-white/10 flex items-center justify-center" title="Close"><Ic icon={X} size={15} /></button>
          </div>
          <div className="flex gap-2 px-1 pt-2">
            <button onClick={replay} className="flex-1 h-8 rounded-[8px] bg-rec-bright hover:brightness-110 flex items-center justify-center gap-1.5 font-medium"><Ic icon={Play} size={13} />Replay</button>
            <button onClick={() => { const k = get().route.name === 'watch' ? 'navVideoOpen' : 'navOpen'; set({ [k]: !get()[k] }) }} className="flex-1 h-8 rounded-[8px] bg-white/10 hover:bg-white/15">Toggle (⌘\)</button>
          </div>

          <Head>Open / close</Head>
          <Slider label="Width duration" value={m.width} min={0} max={600} step={10} onChange={(v) => update({ width: v })} />
          <EasePicker label="Width easing" value={m.widthEase} onChange={(b) => update({ widthEase: b })} />

          <Head>Labels</Head>
          <Slider label="Fade in duration" value={m.labelIn} min={0} max={600} step={10} onChange={(v) => update({ labelIn: v })} />
          <Slider label="Fade in delay" value={m.labelDelay} min={0} max={400} step={10} onChange={(v) => update({ labelDelay: v })} />
          <Slider label="Fade out duration" value={m.labelOut} min={0} max={400} step={10} onChange={(v) => update({ labelOut: v })} />
          <Slider label="Slide distance" unit="px" value={m.labelShift} min={0} max={24} onChange={(v) => update({ labelShift: v })} />
          <EasePicker label="Label easing" value={m.labelEase} onChange={(b) => update({ labelEase: b })} />

          <Head>Peek (hover the collapsed rail)</Head>
          <Slider label="Open after resting" value={m.peekDelay} min={0} max={800} step={10} onChange={(v) => update({ peekDelay: v })} />
          <Slider label="Close grace after leaving" value={m.peekGrace} min={0} max={1000} step={10} onChange={(v) => update({ peekGrace: v })} />

          <Head>Logo ⇄ toggle swap</Head>
          <Slider label="Swap duration" value={m.swap} min={0} max={800} step={10} onChange={(v) => update({ swap: v })} />

          <Head>Inspect</Head>
          <div className="flex gap-1 px-1 py-1">
            {[1, 2, 4, 8].map((f) => (
              <button key={f} onClick={() => update({ slowmo: f })} className={cx('flex-1 h-7 rounded-[6px] text-[12px]', m.slowmo === f ? 'bg-white text-ink font-medium' : 'bg-white/10 hover:bg-white/15')}>{f === 1 ? 'Real speed' : `${f}× slower`}</button>
            ))}
          </div>

          <button onClick={copy} className="mt-3 w-full h-8 rounded-[8px] bg-white/10 hover:bg-white/15 flex items-center justify-center gap-1.5">
            <Ic icon={copied ? Check : Copy} size={13} />{copied ? 'Copied' : 'Copy values'}
          </button>
          <div className="px-1 pt-2 text-[11px] text-white/45 leading-[15px]">Changes apply live and are saved in this browser. Copy values and paste them in the chat to make them the default.</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
