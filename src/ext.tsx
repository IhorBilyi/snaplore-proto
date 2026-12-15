import { AnimatePresence, motion } from 'motion/react'
import { morphFrom } from './motionB'
import {
  AlertTriangle, AppWindow, ChevronDown, ChevronUp, Mic, MicOff, Monitor, PanelTop, Scissors, Undo2, Video, VideoOff, X, Check,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BookmarkIcon, EASE_OUT, Ic, Kbd, T, Logo, PauseIcon, PlayIcon, RecDot, Spinner, StopIcon, TipBox, Toggle, cx, fmt, useInterval, useKey, useOutside,
} from './ui'
import { finishRecording, get, set, useStore, type State } from './store'

/* ============ Start popup (RR01–RR10) ============ */
type MenuKey = 'screen' | 'camera' | 'mic' | null

export function StartPopup() {
  const s = useStore((s) => s)
  const [menu, setMenu] = useState<MenuKey>(null)
  const ref = useRef<HTMLDivElement>(null)
  const starting = s.phase === 'starting'
  useOutside(ref, () => { if (!starting) set({ popup: false }) })

  const start = () => {
    if (starting) return
    setMenu(null)
    set({ phase: 'starting' })
    setTimeout(() => set({ phase: 'picker', popup: false }), 900)
  }
  useKey((e) => { if (e.altKey && e.shiftKey && e.code === 'KeyS') { e.preventDefault(); start() } })

  const screenIcon = s.source === 'Full screen' ? Monitor : s.source === 'Window' ? AppWindow : PanelTop
  const camBlocked = s.sim.cameraBlocked
  const noMic = s.sim.noMic

  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -3, scale: 0.98, transition: T.exit }}
      transition={T.ui} style={{ transformOrigin: 'top right' }}
      className="absolute right-[52px] top-[78px] z-[60] w-[380px] bg-white rounded-[16px] shadow-[0_12px_16px_rgba(15,18,26,0.14),0_0_0_1px_rgba(25,24,24,0.06)] select-none">
      <div className="p-4 flex flex-col gap-2">
        <div className="h-9 px-1 flex items-center justify-between">
          <Logo />
          <CloseBtn onClick={() => set({ popup: false })} disabled={starting} />
        </div>
        <div className="h-1" />
        <div className={cx('flex flex-col gap-2 relative', starting && 'pointer-events-none')}>
          {/* Screen select */}
          <div className="relative">
            <Row active={menu === 'screen'} disabled={starting} onClick={() => setMenu(menu === 'screen' ? null : 'screen')}>
              <Ic icon={screenIcon} size={18} />
              <span className="flex-1 text-[14px] font-semibold truncate">{s.source === 'Current tab' ? <>Current tab · <span>Billing settings</span></> : s.source}</span>
              <Ic icon={menu === 'screen' ? ChevronUp : ChevronDown} size={18} className="text-secondary" />
            </Row>
            <AnimatePresence>{menu === 'screen' && (
              <PopMenu className="top-[60px]" onClose={() => setMenu(null)} items={[
                { label: 'Full screen', icon: Monitor }, { label: 'Window', icon: AppWindow }, { label: 'Current tab', icon: PanelTop },
              ].map((o) => ({ ...o, checked: s.source === o.label, onClick: () => set({ source: o.label as State['source'] }) }))} />
            )}</AnimatePresence>
          </div>

          {/* Camera */}
          <div className="relative">
            {camBlocked ? (
              <ErrorRow icon={AlertTriangle} label="Camera blocked" action="Allow" onAction={() => set((st) => ({ sim: { ...st.sim, cameraBlocked: false } }))} />
            ) : (
              <Row active={menu === 'camera'} disabled={starting} onClick={() => setMenu(menu === 'camera' ? null : 'camera')}>
                <Ic icon={s.camera ? Video : VideoOff} size={18} className={s.camera ? '' : 'text-disabled'} />
                <span className={cx('flex-1 text-[14px] font-semibold truncate', !s.camera && 'text-disabled')}>{s.cameraName}</span>
                <Toggle on={s.camera} onChange={(v) => set({ camera: v })} />
              </Row>
            )}
            <AnimatePresence>{menu === 'camera' && (
              <PopMenu className="top-[56px]" onClose={() => setMenu(null)} items={[
                { label: 'FaceTime HD Camera' }, { label: 'iPhone Continuity Camera' }, { label: 'OBS Virtual Camera' },
              ].map((o) => ({ ...o, checked: s.cameraName === o.label, onClick: () => set({ cameraName: o.label, camera: true }) }))} />
            )}</AnimatePresence>
          </div>

          {/* Microphone — menu opens upward */}
          <div className="relative">
            {noMic ? (
              <ErrorRow icon={MicOff} label="No microphone found" toggle />
            ) : (
              <Row active={menu === 'mic'} disabled={starting} onClick={() => setMenu(menu === 'mic' ? null : 'mic')}>
                <Ic icon={s.mic ? Mic : MicOff} size={18} className={s.mic ? '' : 'text-disabled'} />
                <span className={cx('flex-1 text-[14px] font-semibold truncate', !s.mic && 'text-disabled')}>{s.micName}</span>
                <Toggle on={s.mic} onChange={(v) => set({ mic: v })} />
              </Row>
            )}
            <AnimatePresence>{menu === 'mic' && (
              <PopMenu className="bottom-[60px]" up onClose={() => setMenu(null)} items={[
                { label: 'MacBook Air Microphone' }, { label: 'AirPods Pro' }, { label: 'Studio Display Microphone' },
              ].map((o) => ({ ...o, checked: s.micName === o.label, onClick: () => set({ micName: o.label, mic: true }) }))} />
            )}</AnimatePresence>
          </div>
        </div>
      </div>
      <div className="pt-2 pb-4 px-4 flex flex-col items-center gap-2.5 rounded-b-[16px]">
        <button onClick={start}
          className={cx('w-full h-[52px] rounded-[12px] flex items-center justify-center gap-2 text-white text-[15px] font-semibold transition-colors',
            starting ? 'bg-rec' : 'bg-rec hover:bg-rec-hover active:bg-rec-pressed')}
          /* Ignore the icon's empty padding when centring: dot box has 5px each side, spinner 2px (Figma RR01/RR09) */
          style={{ paddingRight: starting ? 4 : 10 }}>
          {starting ? <Spinner size={18} /> : <RecDot />}
          {starting ? 'Starting…' : 'Start recording'}
        </button>
        <div className={cx('flex items-center gap-1.5 text-[12px] text-secondary', starting && 'opacity-50')}>or press <Kbd>⌥ ⇧ S</Kbd></div>
      </div>
    </motion.div>
  )
}

function CloseBtn({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label="Close"
      className="size-8 rounded-[8px] border border-line-strong bg-white flex items-center justify-center hover:bg-subtle hover:border-line-hover active:bg-muted disabled:opacity-50">
      <Ic icon={X} size={16} />
    </button>
  )
}

function Row({ children, active, onClick, disabled }: { children: ReactNode; active?: boolean; onClick?: () => void; disabled?: boolean }) {
  return (
    <div role="button" tabIndex={0} onClick={onClick} onKeyDown={(e) => e.key === 'Enter' && onClick?.()}
      className={cx('h-[52px] px-[14px] rounded-[12px] flex items-center gap-3 cursor-pointer',
        active ? 'bg-white ring-1 ring-inset ring-rec-bright' : 'bg-muted hover:bg-muted-hover', disabled && 'opacity-50')}>
      {children}
    </div>
  )
}

function ErrorRow({ icon, label, action, onAction, toggle }: { icon: typeof Mic; label: string; action?: string; onAction?: () => void; toggle?: boolean }) {
  return (
    <div className="h-[52px] pl-[14px] pr-2 rounded-[12px] flex items-center gap-3 bg-danger-subtle ring-1 ring-inset ring-danger text-danger">
      <Ic icon={icon} size={18} />
      <span className="flex-1 text-[14px] font-semibold">{label}</span>
      {action && <button onClick={onAction} className="h-8 px-2.5 rounded-[6px] bg-inverse text-white text-[13px] font-medium hover:bg-inverse-hover">{action}</button>}
      {toggle && <span className="mr-1.5"><Toggle on={false} disabled /></span>}
    </div>
  )
}

function PopMenu({ items, className, onClose, up }: { items: { label: string; icon?: typeof Mic; sub?: string; checked?: boolean; onClick: () => void }[]; className?: string; onClose: () => void; up?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: up ? 4 : -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.99, transition: T.exit }} transition={T.pop} style={{ transformOrigin: up ? 'bottom center' : 'top center' }}
      className={cx('absolute left-0 right-0 z-10 bg-white rounded-[12px] p-1.5 flex flex-col gap-0.5 shadow-menu border border-line', className)}>
      {items.map((it) => (
        <button key={it.label} onClick={() => { if (ref.current) ref.current.style.visibility = 'hidden'; it.onClick(); onClose() }}
          className={cx('w-full shrink-0 flex items-center gap-2.5 px-2.5 min-h-10 rounded-[8px] hover:bg-muted text-left', it.sub && 'py-2')}>
          {it.icon && <Ic icon={it.icon} size={18} />}
          <span className="flex-1 min-w-0">
            <span className="block text-[14px] font-semibold leading-none">{it.label}</span>
            {it.sub && <span className="block text-[11px] text-secondary mt-0.5">{it.sub}</span>}
          </span>
          {it.checked && <Ic icon={Check} size={16} className="text-rec-bright" />}
        </button>
      ))}
    </motion.div>
  )
}

/* ============ Chrome's own share picker (faked) ============ */
export function ChromePicker() {
  const source = useStore((s) => s.source)
  const [tab, setTab] = useState(source === 'Current tab' ? 0 : source === 'Window' ? 1 : 2)
  const [pick, setPick] = useState(0)
  const cancel = () => set({ phase: 'idle' })
  const share = () => set({ phase: 'countdown', countdown: 3, time: 0, markers: [], micLost: false, titles: [] })
  const tabs = ['Chrome tab', 'Window', 'Entire screen']
  const options = [
    [{ t: 'Billing · Acme', img: './img/stripe-full.jpg' }, { t: 'Stripe Docs – Reporting', img: './img/stripe-reporting.jpg' }, { t: 'Okta Docs', img: './img/okta.jpg' }],
    [{ t: 'Google Chrome', img: './img/stripe-full.jpg' }, { t: 'Figma', img: './img/linear.jpg' }, { t: 'Slack', img: './img/slack-platform.jpg' }],
    [{ t: 'Built-in Retina Display', img: './img/desktop.jpg' }, { t: 'Studio Display', img: './img/stripe-invoicing.jpg' }],
  ][tab]
  return (
    <motion.div className="absolute inset-0 z-[65] flex justify-center items-start pt-[90px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
      <div className="absolute inset-0 bg-black/20" />
      <motion.div initial={{ y: -8, scale: 0.98 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', duration: 0.32, bounce: 0 }} style={{ transformOrigin: 'top center' }} className="relative w-[620px] bg-white rounded-[10px] shadow-[0_12px_40px_rgba(0,0,0,0.28)] p-6 font-[system-ui] text-[#1f1f1f]">
        <div className="text-[17px] font-medium">Choose what to share with Snaplore</div>
        <div className="text-[13px] text-[#474747] mt-1">The site will be able to see the contents of your screen</div>
        <div className="flex gap-6 mt-4 border-b border-[#e3e3e3] text-[13px]">
          {tabs.map((t, i) => (
            <button key={t} onClick={() => { setTab(i); setPick(0) }} className={cx('pb-2 -mb-px border-b-2', tab === i ? 'border-[#0b57d0] text-[#0b57d0] font-medium' : 'border-transparent text-[#474747]')}>{t}</button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-3 mt-4 min-h-[150px]">
          {options.map((o, i) => (
            <button key={o.t} onClick={() => setPick(i)} onDoubleClick={share} className={cx('rounded-[8px] p-2 text-left', pick === i ? 'bg-[#d3e3fd]' : 'hover:bg-[#f2f2f2]')}>
              <div className="aspect-video rounded-[4px] bg-cover bg-top border border-black/10" style={{ backgroundImage: `url(${o.img})` }} />
              <div className="text-[12px] mt-1.5 truncate">{o.t}</div>
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 mt-3 text-[13px] text-[#474747]"><input type="checkbox" defaultChecked className="accent-[#0b57d0]" /> Also share {tab === 0 ? 'tab' : 'system'} audio</label>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={cancel} className="h-9 px-4 rounded-full border border-[#c4c7c5] text-[#0b57d0] text-[14px] font-medium hover:bg-[#f2f6fc]">Cancel</button>
          <button onClick={share} className="h-9 px-5 rounded-full bg-[#0b57d0] text-white text-[14px] font-medium hover:bg-[#0a4dba]">Share</button>
        </div>
      </motion.div>
    </motion.div>
  )
}

/* ============ Countdown (C1–C2) ============ */
export function Countdown() {
  const n = useStore((s) => s.countdown)
  useInterval(() => {
    const c = get().countdown
    if (c <= 1) set({ phase: 'recording', countdown: 0 })
    else set({ countdown: c - 1 })
  }, 1000)
  const r = 52, C = 2 * Math.PI * r
  return (
    <motion.div className="absolute inset-0 z-40 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.24, ease: EASE_OUT } }} transition={T.ui}>
      <div className="b-scrim absolute inset-0 bg-[#19181866]" />
      <div className="relative flex flex-col items-center gap-5">
        <div ref={(el) => { if (el) morphFrom.rect = el.getBoundingClientRect() }} className="relative size-[120px] rounded-full bg-inverse flex items-center justify-center shadow-popup">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r={r} stroke="#383636" strokeWidth="4" fill="none" />
            <motion.circle key={n} cx="60" cy="60" r={r} stroke="#E0503A" strokeWidth="4" fill="none" strokeLinecap="round"
              strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: 0 }} transition={{ duration: 1, ease: 'linear' }} />
          </svg>
          <AnimatePresence mode="popLayout">
            <motion.span key={n} initial={{ opacity: 0, scale: 0.8, filter: 'blur(4px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 1.15, filter: 'blur(4px)', transition: { duration: 0.16, ease: EASE_OUT } }} transition={{ duration: 0.3, ease: EASE_OUT }}
              className="text-white font-mono text-[52px] font-semibold tnum leading-none">{n}</motion.span>
          </AnimatePresence>
        </div>
        <TipBox className="gap-2.5 py-2 font-normal">
          <Kbd dark>S</Kbd> Mark chapter <span className="w-px h-3.5 bg-white/25" /> <Kbd dark>Esc</Kbd> Cancel
        </TipBox>
      </div>
    </motion.div>
  )
}

/* ============ Recording bar (RB01–RB12) ============ */
type Tip = { at: 'chapters' | 'pause' | 'chapter' | 'stop' | 'status'; node: ReactNode; error?: boolean; marked?: number } | null

export function RecordingBar() {
  const s = useStore((s) => s)
  const [hover, setHover] = useState(false)
  const [hoverBtn, setHoverBtn] = useState<Tip>(null)
  const [flash, setFlash] = useState<Tip>(null)
  const [pulse, setPulse] = useState(0)
  const counting = s.phase === 'countdown'
  const saving = s.phase === 'saving'
  const paused = s.phase === 'paused'
  const live = s.phase === 'recording'

  // started tooltip (C3)
  const prevPhase = useRef(s.phase)
  useEffect(() => {
    if (prevPhase.current === 'countdown' && s.phase === 'recording') {
      setFlash({ at: 'status', node: s.rerecord != null ? <>Re-recording chapter {s.rerecord + 1}</> : <>Recording. Mark chapters with <Kbd dark>S</Kbd></> })
      const t = setTimeout(() => setFlash(null), 2200)
      prevPhase.current = s.phase
      return () => clearTimeout(t)
    }
    prevPhase.current = s.phase
  }, [s.phase, s.rerecord])

  useInterval(() => { if (!get().chapterWindow) set((st) => ({ time: st.time + (st.sim.fast ? 1.25 : 0.25) })) }, live ? 250 : null)

  const mark = () => {
    if (!(live || paused)) return
    const t = get().time
    set((st) => ({ markers: [...st.markers, t] }))
    setPulse((p) => p + 1)
    // F3: chapter number + Undo, shown for 3 s. Chapter N = markers + 1 (the recording start is chapter 1).
    const n = get().markers.length + 1
    const id = Date.now()
    setFlash({ at: 'chapter', node: `Chapter ${n} marked`, marked: id })
    setTimeout(() => setFlash((f) => (f?.marked === id ? null : f)), 3000)
  }
  const undoMark = () => {
    set((st) => ({ markers: st.markers.slice(0, -1) }))
    setFlash(null)
  }
  const togglePause = () => {
    if (saving || counting) return
    if (paused) set({ phase: 'recording', micLost: false })
    else set({ phase: 'paused' })
  }
  const stop = () => {
    if (counting) { set({ phase: 'idle', countdown: 3 }); return }
    if (saving) return
    set({ phase: 'saving', chapterWindow: false })
    setTimeout(() => finishRecording(), 1100)
  }
  const openChapters = () => { if (live || paused) set({ chapterWindow: true, phase: 'paused' }) }

  useKey((e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (get().chapterWindow) return
    if (e.key === 'Escape' && counting) stop()
    if (e.key.toLowerCase() === 's') mark()
    if (e.key === 'Backspace' && flash?.marked) undoMark()
    if (e.key.toLowerCase() === 'e') openChapters()
  })

  const tip: Tip = s.micLost && paused
    ? { at: 'status' as const, error: true, node: <div><div className="flex items-center gap-1.5 text-danger font-semibold"><Ic icon={AlertTriangle} size={14} /> Microphone disconnected</div><div className="text-danger-secondary text-[12px] mt-1 font-normal">Recording paused</div></div> }
    : saving ? { at: 'status' as const, node: 'Saving…' } : flash ?? hoverBtn

  const showChapters = hover && (live || paused) && !s.micLost
  const tipFor = (at: NonNullable<Tip>['at'], node: ReactNode) => ({ onMouseEnter: () => setHoverBtn({ at, node }), onMouseLeave: () => setHoverBtn(null) })

  return (
    <motion.div drag="y" dragMomentum={false} dragConstraints={{ top: -260, bottom: 260 }}
      initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
      className="absolute left-5 bottom-[calc(50%-84.5px)] z-50 flex items-center gap-2 cursor-grab active:cursor-grabbing"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => { setHover(false); setHoverBtn(null) }}>
      <div data-recbar
        className="bg-inverse rounded-[26px] pt-2.5 pb-1.5 px-1.5 flex flex-col items-center gap-1.5 shadow-[0_12px_16px_rgba(15,18,26,0.14)] relative">
        <AnimatePresence initial={false}>
          {showChapters && (
            <motion.div key="ch" initial={{ height: 0, opacity: 0 }} animate={{ height: 38, opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={T.move} style={{ marginBottom: -6 }} className="overflow-hidden shrink-0">
              <BarBtn small onClick={openChapters} {...tipFor('chapters', <>Chapters <Kbd dark>E</Kbd></>)} label="Chapters"><Ic icon={Scissors} className="text-white" /></BarBtn>
            </motion.div>
          )}
        </AnimatePresence>
        {/* Status */}
        <div className="min-h-[15px] flex flex-col items-center justify-center gap-1" data-at="status">
          {s.micLost && paused && <Ic icon={AlertTriangle} size={16} className="text-danger-on-inverse" />}
          {saving ? <Spinner size={16} className="text-white" /> :
            counting ? <span className="font-mono text-[12px] font-medium text-danger-on-inverse tnum leading-none">{s.countdown}</span> :
              <span className={cx('font-mono text-[12px] font-medium tnum leading-none transition-colors', s.micLost ? 'text-danger-on-inverse' : paused ? 'text-n500' : 'text-white')}>{fmt(s.time)}</span>}
        </div>
        <BarBtn onClick={togglePause} disabled={counting || saving} label={paused ? 'Resume' : 'Pause'} {...tipFor('pause', paused ? 'Resume' : 'Pause')}>
          {paused ? <PlayIcon /> : <PauseIcon />}
        </BarBtn>
        <motion.div key={pulse} animate={pulse ? { scale: [1, 1.18, 1] } : undefined} transition={{ duration: 0.35 }}>
          <BarBtn rec onClick={mark} disabled={counting || saving || s.micLost} label="Mark chapter" {...tipFor('chapter', <>Mark chapter <Kbd dark>S</Kbd></>)}>
            <BookmarkIcon />
          </BarBtn>
        </motion.div>
        <BarBtn onClick={stop} disabled={saving} label={counting ? 'Cancel' : 'Stop and save'} {...tipFor('stop', counting ? <>Cancel <Kbd dark>Esc</Kbd></> : 'Stop and save')}>
          <StopIcon />
        </BarBtn>
      </div>
      {/* Tooltips are measured from the bar's fixed bottom edge, so they never move while the bar grows */}
      <div className="absolute left-0 bottom-0 h-[169px] pointer-events-none">
      <AnimatePresence>
        {tip && (
          <motion.div key={String(tip.at) + String(tip.error) + String(tip.marked ?? "")} initial={{ opacity: 0, x: -4, scale: 0.97 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={T.pop}
            className={cx('absolute left-[60px]', tip.marked ? 'pointer-events-auto' : 'pointer-events-none')}
            style={{ transformOrigin: 'left center', top: tipTop(tip.at) - (tip.at === 'status' && s.micLost && paused ? 20 : 0) - (tip.marked ? 4 : 0) }}
            onPointerDownCapture={(e) => e.stopPropagation()}>
            {tip.marked ? (
              <div className="bg-inverse text-white rounded-[8px] pl-2.5 pr-1.5 py-[5px] text-[13px] font-medium leading-none flex items-center gap-2 whitespace-nowrap shadow-tip">
                {tip.node}
                <span className="w-px h-4 bg-[#3d3b3b]" />
                <button onClick={undoMark} className="h-[26px] px-2 rounded-[6px] bg-inv-control hover:bg-inv-control-hover active:bg-inv-control-pressed flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-rec-bright">
                  <Ic icon={Undo2} size={16} />Undo
                </button>
              </div>
            ) : tip.error ? (
              <div className="bg-danger-subtle border border-danger rounded-[8px] px-3 py-2.5 text-[13px] shadow-tip whitespace-nowrap">{tip.node}</div>
            ) : <TipBox>{tip.node}</TipBox>}
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </motion.div>
  )
}

const tipTop = (at: string) => {
  return { chapters: -28, status: 4, pause: 33, chapter: 79, stop: 125 }[at] ?? 0
}

function BarBtn({ children, rec, small, disabled, onClick, label, onMouseEnter, onMouseLeave }: {
  children: ReactNode; rec?: boolean; small?: boolean; disabled?: boolean; onClick?: () => void; label: string; onMouseEnter?: () => void; onMouseLeave?: () => void
}) {
  return (
    <button aria-label={label} disabled={disabled} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}
      onPointerDownCapture={(e) => e.stopPropagation()}
      className={cx('press flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-rec-bright',
        small ? 'size-8' : 'size-10',
        rec ? 'bg-rec hover:bg-rec-hover active:bg-rec-pressed disabled:bg-[#5e2a22]' : 'bg-inv-control hover:bg-inv-control-hover active:bg-inv-control-pressed',
        disabled && 'opacity-60 cursor-default hover:bg-inv-control')}
      style={{ borderRadius: 999 }}>
      {children}
    </button>
  )
}
