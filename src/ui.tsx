import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import type { LucideIcon } from 'lucide-react'
import { AlertTriangle, Check, FileText, Loader2, Video } from 'lucide-react'
import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState,
  type ButtonHTMLAttributes, type CSSProperties, type ReactNode,
} from 'react'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* Motion tokens (Emil Kowalski): strong ease-out for enter/exit, ease-in-out for on-screen moves.
   UI stays under 300 ms; exits are faster than enters. */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const
export const T = {
  ui: { duration: 0.2, ease: EASE_OUT },
  pop: { duration: 0.16, ease: EASE_OUT },
  exit: { duration: 0.1, ease: EASE_OUT },
  move: { duration: 0.24, ease: EASE_IN_OUT },
  modal: { type: 'spring', duration: 0.32, bounce: 0 },
} as const

/* Lucide line icon at a true 1.75px stroke */
export function Ic({ icon: Icon, size = 16, className, style }: { icon: LucideIcon; size?: number; className?: string; style?: CSSProperties }) {
  return <Icon size={size} strokeWidth={1.75} absoluteStrokeWidth className={cx('shrink-0', className)} style={style} />
}

/* Guide icon (Ihor Dec 10, Figma G03 "Stacked video" 1280:42253): a video frame with a sheet behind it. Drawn on a 24 grid;
   the stroke is always 1.75 px on screen. Takes the same props Ic passes, so it works as <Ic icon={GuideIcon} />. */
export const GuideIcon = (({ size = 16, className, style }: { size?: number | string; className?: string; style?: CSSProperties }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={(1.75 * 24) / Number(size)} strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden>
    <path d="M7 4h12a2 2 0 0 1 2 2v9" /><rect x="3" y="8" width="14" height="12" rx="2" /><path d="M8.5 11.5v5l4-2.5z" />
  </svg>
)) as unknown as LucideIcon

/* Kind marks K2 (Ihor Dec 15, Figma "Kind marks" 1491:3974): our line icons in the Create menu colours,
   Video coral, Guide teal, Document blue. Rows and cards hover in a faint kind wash (KIND_HOVER / KIND_BG). */
export type KindKey = 'video' | 'guide' | 'doc'
export const kindKey = (it: { kind?: string; entity?: string }): KindKey => (it.kind === 'article' ? 'doc' : it.entity === 'guide' ? 'guide' : 'video')
export const KIND_ICON: Record<KindKey, LucideIcon> = { video: Video, guide: GuideIcon, doc: FileText }
export const KIND_TEXT: Record<KindKey, string> = { video: 'text-kind-video', guide: 'text-kind-guide', doc: 'text-kind-doc' }
export const KIND_HOVER: Record<KindKey, string> = { video: 'hover:bg-kind-video-hover', guide: 'hover:bg-kind-guide-hover', doc: 'hover:bg-kind-doc-hover' }
/* Kind tile behind a kind icon (Ihor Dec 15, Home Notifications): same subtle tints as the Create menu tiles */
export const KIND_TILE: Record<KindKey, string> = { video: 'bg-rec-subtle', guide: 'bg-guide-subtle', doc: 'bg-accent-subtle' }
export const KIND_BG: Record<KindKey, string> = { video: 'bg-kind-video-hover', guide: 'bg-kind-guide-hover', doc: 'bg-kind-doc-hover' }
export const KIND_TINT: Record<KindKey, string> = { video: 'bg-kind-video-tint', guide: 'bg-kind-guide-tint', doc: 'bg-kind-doc-tint' }
export const KIND_LABEL: Record<KindKey, string> = { video: 'Video', guide: 'Guide', doc: 'Document' }
/* tip: name the kind on hover, for places where the icon stands alone (cards, list rows, Home) */
export function KindIc({ it, size = 16, className, tip }: { it: { kind?: string; entity?: string }; size?: number; className?: string; tip?: boolean }) {
  const k = kindKey(it)
  const ic = <Ic icon={KIND_ICON[k]} size={size} className={cx(KIND_TEXT[k], className)} />
  return tip ? <span data-tip={KIND_LABEL[k]} className="inline-flex shrink-0">{ic}</span> : ic
}

/* Cog for player settings: Figma DS Icon/cog 1005:2748 (Lucide classic cog at 0.96 size so it sits with play, skip, volume and maximize). Stroke stays 1.75 px. */
export function CogIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={cx('shrink-0', className)} aria-hidden>
      <g transform="translate(0.32 0.32) scale(0.64)" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke">
        <path vectorEffect="non-scaling-stroke" d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
        <circle vectorEffect="non-scaling-stroke" cx="12" cy="12" r="3" />
      </g>
    </svg>
  )
}

/* ---------- Brand ---------- */
export function Quote({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={(size * 16.95) / 21.48} viewBox="0 0 21.48 16.95" fill="none">
      <path d="M9.4247 4.90549C9.4247 10.6674 6.28184 14.8579 1.56755 16.9531L0.729458 15.3817C3.66279 13.6007 4.91993 11.5055 5.12946 9.41026C4.17492 9.49465 3.21733 9.28614 2.38429 8.81253C1.55125 8.33892 0.882327 7.62269 0.466646 6.75928C0.0509649 5.89588 -0.091728 4.9263 0.0575816 3.97974C0.206891 3.03318 0.641113 2.1546 1.30238 1.46108C1.96366 0.767547 2.82057 0.292005 3.75895 0.0978156C4.69733 -0.0963734 5.6726 1.33037e-05 6.55481 0.374132C7.43703 0.74825 8.18428 1.38233 8.697 2.19189C9.20972 3.00144 9.46356 3.94802 9.4247 4.90549Z" fill="#E0503A" />
      <path d="M21.4723 4.90549C21.4723 10.6674 18.3295 14.8579 13.6152 16.9531L12.7771 15.3817C15.7104 13.6007 16.9676 11.5055 17.1771 9.41026C16.2225 9.49465 15.265 9.28614 14.4319 8.81253C13.5989 8.33892 12.9299 7.62269 12.5143 6.75928C12.0986 5.89588 11.9559 4.9263 12.1052 3.97974C12.2545 3.03318 12.6887 2.1546 13.35 1.46108C14.0113 0.767547 14.8682 0.292005 15.8066 0.0978156C16.7449 -0.0963734 17.7202 1.33037e-05 18.6024 0.374132C19.4846 0.74825 20.2319 1.38233 20.7446 2.19189C21.2573 3.00144 21.5112 3.94802 21.4723 4.90549Z" fill="#191918" />
    </svg>
  )
}

export function Logo({ height = 23 }: { height?: number }) {
  return <img src="./logo.svg" alt="snaplore" style={{ height, width: (height * 115.525) / 23 }} className="shrink-0 select-none" draggable={false} />
}

/* ---------- Solid recording-control icons ---------- */
export const PauseIcon = ({ size = 16, color = 'white' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 16 16"><rect x="3.75" y="2.13" width="3.5" height="11.75" rx="1" fill={color} /><rect x="8.75" y="2.13" width="3.5" height="11.75" rx="1" fill={color} /></svg>
)
export const StopIcon = ({ size = 16, color = '#E0503A' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 16 16"><rect x="2" y="2" width="12" height="12" rx="3" fill={color} /></svg>
)
export const PlayIcon = ({ size = 16, color = 'white' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 16 16"><path d="M4.5 2.9c0-.8.9-1.3 1.6-.9l7.4 4.6c.6.4.6 1.4 0 1.8L6.1 13c-.7.4-1.6-.1-1.6-.9V2.9Z" fill={color} /></svg>
)
export const BookmarkIcon = ({ size = 16, color = 'white' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 16 16"><path d="M12.57 14.13 8 11.51l-4.57 2.62V3.68c0-.35.14-.68.38-.92.25-.25.58-.38.93-.38h6.53c.34 0 .67.13.92.38.24.24.38.57.38.92v10.45Z" fill={color} stroke={color} strokeWidth="1.5" strokeLinejoin="round" /></svg>
)
export const ChaptersIcon = ({ size = 16, color = 'white' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none"><path d="M2 11.33h12M5 9.33v4M11 9.33v4M6 3.33h4L8 6 6 3.33Z" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" /></svg>
)
export const RecDot = ({ size = 18, color = 'white' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 18 18"><circle cx="9" cy="9" r="3.5" fill={color} /></svg>
)

/* ---------- Buttons ---------- */
type BtnKind = 'primary' | 'accent' | 'neutral' | 'secondary' | 'ghost' | 'danger'
type BtnSize = 'lg' | 'md' | 'sm'
const kindCls: Record<BtnKind, string> = {
  primary: 'bg-rec text-white hover:bg-rec-hover active:bg-rec-pressed disabled:bg-[#e9a497]',
  accent: 'bg-accent text-white hover:bg-accent-hover active:bg-accent-pressed',
  neutral: 'bg-inverse text-white hover:bg-inverse-hover active:bg-n800',
  secondary: 'bg-canvas text-ink border border-line-strong hover:bg-subtle hover:border-line-hover active:bg-muted disabled:text-disabled disabled:border-line',
  ghost: 'text-ink hover:bg-muted active:bg-muted-hover',
  danger: 'bg-danger text-white hover:bg-[#ad2218]',
}
const sizeCls: Record<BtnSize, string> = {
  lg: 'h-[52px] px-4 rounded-[12px] text-[15px] font-semibold gap-2',
  md: 'h-10 px-[14px] rounded-[8px] text-[14px] font-medium gap-2',
  sm: 'h-8 px-[10px] rounded-[6px] text-[13px] font-medium gap-1.5',
}
export function Btn({ kind = 'secondary', size = 'md', icon, loading, className, children, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { kind?: BtnKind; size?: BtnSize; icon?: LucideIcon; loading?: boolean }) {
  const is = size === 'lg' ? 18 : 16
  return (
    <button {...rest} className={cx('press inline-flex items-center justify-center whitespace-nowrap select-none', kindCls[kind], sizeCls[size], className)}>
      {loading ? <Loader2 size={is} strokeWidth={1.75} absoluteStrokeWidth className="spin" /> : icon && <Ic icon={icon} size={is} />}
      {children}
    </button>
  )
}

/* Top-bar icon buttons are 36 wide × 32 tall (Ihor Dec 9): pass width={36} */
export function IconBtn({ icon, label, onClick, size = 32, width, className, active, outline }: { icon: LucideIcon; label: string; onClick?: (e: React.MouseEvent) => void; size?: number; width?: number; className?: string; active?: boolean; outline?: boolean }) {
  return (
    <button aria-label={label} title={label} onClick={onClick}
      className={cx('press inline-flex items-center justify-center rounded-[8px] text-ink shrink-0',
        outline ? 'border border-line-strong bg-canvas hover:bg-subtle hover:border-line-hover' : 'hover:bg-muted',
        active && 'bg-muted', className)}
      style={{ width: width ?? size, height: size }}>
      <Ic icon={icon} size={16} />
    </button>
  )
}

export function Kbd({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return <span className={cx('inline-flex items-center rounded-[4px] text-[11px] font-medium leading-none', dark ? 'bg-white/16 text-white px-[5px] py-[3px]' : 'bg-muted text-ink px-1.5 py-[3px]')}>{children}</span>
}

export function Toggle({ on, onChange, disabled }: { on: boolean; onChange?: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button role="switch" aria-checked={on} disabled={disabled} onClick={(e) => { e.stopPropagation(); onChange?.(!on) }}
      className={cx('relative w-9 h-5 rounded-full shrink-0 transition-colors', on ? 'bg-rec-bright' : 'bg-line-strong', disabled && 'opacity-50')}>
      <motion.span layout transition={{ type: 'spring', stiffness: 700, damping: 40 }}
        className="absolute top-0.5 size-4 rounded-full bg-white shadow-knob" style={{ left: on ? 18 : 2 }} />
    </button>
  )
}

export function Checkbox({ state, onClick }: { state: 'off' | 'on' | 'mixed'; onClick?: (e: React.MouseEvent) => void }) {
  return (
    <button onClick={onClick} aria-label="Select"
      className={cx('size-4 rounded-[4px] flex items-center justify-center shrink-0 transition-colors',
        state === 'off' ? 'bg-white border-[1.5px] border-line-hover hover:border-n500' : 'bg-accent text-white')}>
      {state === 'on' && <Check size={12} strokeWidth={2.5} />}
      {state === 'mixed' && <span className="w-2 h-[2px] bg-white rounded" />}
    </button>
  )
}

export const avatarColors: Record<string, [string, string]> = {
  purple: ['#e7e0fa', '#5b3a9e'], green: ['#d6efdd', '#166534'], amber: ['#fbe9c6', '#a14a06'],
  coral: ['#f8d5cf', '#9e3220'], teal: ['#d1eeea', '#0f7b6c'], blue: ['#dce3ff', '#1a3bbf'], pink: ['#fadce8', '#a8355f'], grey: ['#eae9e9', '#3d3b3b'],
}

/* Tinted hover for anything tied to a coloured space (Ihor Dec 9): 5% of the space colour on white
   (Figma color/space-tint/*); nested controls on a tinted row use 10%. Use with hover:bg-[var(--tint)]. */
export const spaceTint = (color?: string, pct = 5) => `color-mix(in srgb, ${(avatarColors[color ?? 'grey'] ?? avatarColors.grey)[1]} ${pct}%, #ffffff)`
export const tintVars = (color?: string) => ({ '--tint': spaceTint(color), '--tint-strong': spaceTint(color, 10) }) as CSSProperties
/* person.icon (Ihor Dec 11): My drafts shows a glyph on a neutral tile instead of a coloured letter, so it never looks like a team space */
export function Avatar({ person, size = 20, className, tip }: { person: { initials: string; color: string; photo?: string; icon?: LucideIcon }; size?: number; className?: string; tip?: string }) {
  const [bg, fg] = person.icon ? ['#f1f0f0', '#191818'] : avatarColors[person.color] ?? avatarColors.grey
  if (person.icon) { const I = person.icon; return <span data-tip={tip} className={cx('inline-flex items-center justify-center shrink-0 overflow-hidden', className)} style={{ width: size, height: size, borderRadius: size <= 20 ? 5 : 8, background: bg, color: fg }}><I size={Math.round(size * 0.7)} strokeWidth={1.75} absoluteStrokeWidth /></span> }
  return (
    <span data-tip={tip} className={cx('inline-flex items-center justify-center shrink-0 font-medium overflow-hidden', className)}
      style={{ width: size, height: size, borderRadius: size <= 20 ? 5 : 8, background: person.photo ? `url(${person.photo}) center/cover` : bg, color: fg, fontSize: size <= 20 ? 11 : 13 }}>
      {!person.photo && person.initials}
    </span>
  )
}

export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} strokeWidth={1.75} absoluteStrokeWidth className={cx('spin', className)} />
}

/* Small ring spinner: faint track + coral arc. Used for the transcript, article and chapter-name loaders. */
export function Ring({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" className={cx('spin shrink-0', className)} aria-hidden>
      <circle cx="6" cy="6" r="4.75" fill="none" stroke="#19181826" strokeWidth="1.5" />
      <path d="M6 1.25A4.75 4.75 0 0 1 10.75 6" fill="none" stroke="var(--color-rec-bright)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

/* ---------- Tooltip (dark) ---------- */
/* Cross-fades a small icon/label when its state changes (copy → copied). Blur hides the overlap. */
export function Swap({ k, children, className }: { k: string; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex', className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={k} className="inline-flex items-center gap-[inherit]"
          initial={{ opacity: 0, scale: 0.9, filter: 'blur(2px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 0.9, filter: 'blur(2px)', transition: { duration: 0.1 } }} transition={{ duration: 0.16, ease: EASE_OUT }}>
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

export function TipBox({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <div style={style} className={cx('tip-in bg-inverse text-white rounded-[8px] px-2.5 py-[7px] text-[13px] font-medium leading-none flex items-center gap-2 whitespace-nowrap shadow-tip', className)}>{children}</div>
}

/* ---------- Popover menu ---------- */
export type MenuItem = { label: string; icon?: LucideIcon; glyph?: ReactNode; iconClass?: string; danger?: boolean; checked?: boolean; sub?: string; onClick?: () => void; divider?: boolean; disabled?: boolean }

export function Menu({ items, className, style, onClose, width = 240 }: { items: MenuItem[]; className?: string; style?: CSSProperties; onClose: () => void; width?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -2, scale: 0.98, transition: T.exit }}
      transition={T.pop}
      className={cx('absolute z-50 bg-white rounded-[12px] shadow-menu border border-line p-1', className)}
      style={{ width, transformOrigin: `${className?.includes('bottom-') ? 'bottom' : 'top'} ${className?.includes('right-') ? 'right' : 'left'}`, ...style }}
      onClick={(e) => e.stopPropagation()}>
      {items.map((it, i) => it.divider ? <div key={i} className="h-px bg-line my-1 mx-1" /> : (
        <button key={i} disabled={it.disabled}
          onClick={() => { it.onClick?.(); onClose() }}
          className={cx('w-full flex items-center gap-2.5 px-2.5 h-9 rounded-[8px] text-left text-[14px] font-medium hover:bg-muted disabled:text-disabled disabled:hover:bg-transparent',
            it.danger ? 'text-danger' : 'text-ink', it.sub && 'h-auto py-2')}>
          {it.glyph ?? (it.icon && <Ic icon={it.icon} size={16} className={it.iconClass} />)}
          <span className="flex-1 min-w-0">
            <span data-tip={it.label} className="block truncate">{it.label}</span>
            {it.sub && <span className="block text-[11px] text-secondary font-normal mt-0.5">{it.sub}</span>}
          </span>
          {it.checked && <Ic icon={Check} size={16} className="text-rec-bright" />}
        </button>
      ))}
    </motion.div>
  )
}

export function useOutside(ref: React.RefObject<HTMLElement | null>, fn: () => void) {
  const f = useRef(fn); f.current = fn
  useEffect(() => {
    const h = (e: MouseEvent) => {
      const el = ref.current, t = e.target as Node
      if (!el || el.contains(t)) return
      // a dialog that stands in front of this popover (the upgrade moment) doesn't close it
      if ((t as Element).closest?.('[data-layer="upgrade"]')) return
      f.current()
      // Pressing the trigger that opened this popover closes it; swallow that click so it doesn't reopen.
      if (el.parentElement?.contains(t) && (t as Element).closest?.('button, [role="button"]')) {
        const swallow = (ev: MouseEvent) => { ev.stopPropagation(); ev.preventDefault() }
        window.addEventListener('click', swallow, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 400)
      }
    }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') f.current() }
    const t = setTimeout(() => { document.addEventListener('mousedown', h); document.addEventListener('keydown', k) })
    return () => { clearTimeout(t); document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) }
  }, [ref])
}

/* ---------- Toasts (Figma DS "Toast", T07) ----------
   Dark pill, bottom centre. Status icon, one line, filled action.
   Toasts with an action (or errors) show a coral bar for the time left; hover pauses it.
   Undo also fires on ⌘Z / Ctrl+Z while the toast is up. */
export type ToastOpts = {
  text: ReactNode
  kind?: 'success' | 'action' | 'error'
  icon?: LucideIcon
  action?: { label: string; onClick: () => void }
  duration?: number
}
type Toast = ToastOpts & { id: number }
const ToastCtx = createContext<(t: ToastOpts) => void>(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastCard({ t, onAction, onDone, className }: { t: ToastOpts; onAction?: () => void; onDone?: () => void; className?: string }) {
  const kind = t.kind ?? (t.action ? 'action' : 'success')
  const icon = t.icon ?? (kind === 'error' ? AlertTriangle : kind === 'success' ? Check : undefined)
  const timed = !!t.action || kind === 'error'
  const dur = t.duration ?? (timed ? 6000 : 3500)
  const undo = t.action?.label === 'Undo'
  return (
    <div className={cx('group/toast pointer-events-auto relative overflow-hidden bg-inverse text-white rounded-[12px] shadow-toast', className)}>
      <div className={cx('h-11 flex items-center gap-2.5 pl-3.5 text-[14px] font-medium', t.action ? 'pr-1.5' : 'pr-3.5')}>
        {icon && <Ic icon={icon} size={16} className={kind === 'error' ? 'text-danger-on-inverse' : kind === 'success' ? 'text-white' : 'text-n400'} />}
        <span className="whitespace-nowrap">{t.text}</span>
        {t.action && (
          <button onClick={onAction} className="press ml-0.5 h-[30px] px-2.5 rounded-[8px] bg-inv-control hover:bg-[#3d3b3b] text-[13px] font-medium flex items-center gap-1.5">
            {t.action.label}{undo && <span className="font-mono text-[12px] text-n400">⌘Z</span>}
          </button>
        )}
      </div>
      {/* Time left. Its animation end also dismisses untimed toasts (bar hidden). */}
      <div className={cx('h-0.5 bg-inv-control', !timed && 'opacity-0 absolute inset-x-0 bottom-0')}>
        <div onAnimationEnd={onDone} className={cx('h-full origin-left toast-timer group-hover/toast:[animation-play-state:paused]', kind === 'error' ? 'bg-danger-on-inverse' : 'bg-rec-bright')}
          style={{ animationDuration: `${dur}ms` }} />
      </div>
    </div>
  )
}

export function ToastHost({ children, className }: { children: ReactNode; className?: string }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const drop = useCallback((id: number) => setToasts((ts) => ts.filter((x) => x.id !== id)), [])
  const push = useCallback((t: ToastOpts) => {
    const id = Date.now() + Math.random()
    setToasts((ts) => [...ts.slice(-2), { ...t, id }])
  }, [])
  const live = useRef(toasts); live.current = toasts
  useKey((e) => {
    if (!(e.key === 'z' || e.key === 'Z') || !(e.metaKey || e.ctrlKey) || e.shiftKey) return
    const el = document.activeElement as HTMLElement | null
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
    const u = [...live.current].reverse().find((x) => x.action?.label === 'Undo')
    if (!u) return
    e.preventDefault(); u.action!.onClick(); drop(u.id)
  })
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className={cx('absolute bottom-6 left-1/2 -translate-x-1/2 z-[80] flex flex-col items-center gap-2 pointer-events-none', className)}>
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} layout initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.97, transition: { duration: 0.14, ease: EASE_OUT } }} transition={{ duration: 0.28, ease: EASE_OUT }}>
              <ToastCard t={t} onDone={() => drop(t.id)} onAction={() => { t.action!.onClick(); drop(t.id) }} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  )
}

/* ---------- Misc hooks ---------- */
export function useInterval(fn: () => void, ms: number | null) {
  const f = useRef(fn); f.current = fn
  useEffect(() => { if (ms == null) return; const t = setInterval(() => f.current(), ms); return () => clearInterval(t) }, [ms])
}

export function useKey(handler: (e: KeyboardEvent) => void, active = true) {
  const h = useRef(handler); h.current = handler
  useEffect(() => {
    if (!active) return
    const fn = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      h.current(e)
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [active])
}

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

export const fmt = (s: number) => {
  s = Math.max(0, Math.floor(s))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`
}

/* Status chip colours (Ihor Dec 21, Figma "Status chips · colours · 3 ideas" 1616:3683):
   every status has its own hue. Over a card preview in the grid = idea B (ink chip + colour dot, `preview`);
   everywhere else = idea A (soft tint of the hue with dark same-hue text). No blue (Document kind), no teal (Guide kind).
   Tuned Dec 21 (Figma 1617:3683): T3 Clear + U2 Fuchsia, Expires and Out of date share one red.
   New / Approved green · Needs approval indigo-violet (moved away from fuchsia) · Waiting for review / Invited amber · Expires / Out of date red
   · Unpublished / Saved as draft / Changed fuchsia · Draft ink · Archived / Not shared yet / Paused / Deactivated grey */
export const STATUS_HUES = {
  green: { bg: '#d9f7df', fg: '#006727', dot: '#43cc76' },
  violet: { bg: '#eaebff', fg: '#4c40a0', dot: '#9a96fe' },
  amber: { bg: '#ffeace', fg: '#804000', dot: '#ef9900' },
  red: { bg: '#ffe3df', fg: '#9b1e25', dot: '#ff6362' },
  fuchsia: { bg: '#fee4ff', fg: '#77307c', dot: '#e385e8' },
  grey: { bg: '#f1f0f0', fg: '#4d4a4a', dot: '#b9b7b7' },
  ink: { bg: '#e8e7e7', fg: '#2b2929', dot: '#dcdbdb' },
} as const
export type StatusHue = keyof typeof STATUS_HUES

export function Badge({ children, tone = 'grey', preview }: { children: ReactNode; tone?: StatusHue | 'pro' | 'guide'; preview?: boolean }) {
  const base = 'inline-flex items-center h-5 px-1.5 rounded-[4px] text-[12px] font-medium leading-none whitespace-nowrap'
  if (tone === 'pro' || tone === 'guide') return <span className={cx(base, tone === 'pro' ? 'bg-pro-subtle text-pro' : 'bg-guide-subtle text-guide')}>{children}</span>
  const h = STATUS_HUES[tone]
  if (preview) return <span className={cx(base, 'gap-[5px] bg-[#2b2929] text-white')}><span className="size-1.5 rounded-full shrink-0" style={{ background: h.dot }} />{children}</span>
  return <span className={base} style={{ background: h.bg, color: h.fg }}>{children}</span>
}

/* Ihor Dec 21: every dialog dims the whole app, side nav included, so it always renders into #app-root */
export function Dialog({ open, onClose, children, width = 420, bare, layer }: { open: boolean; onClose: () => void; children: ReactNode; width?: number; bare?: boolean; layer?: string }) {
  const host = typeof document !== 'undefined' ? document.getElementById('app-root') : null
  const body = (
    <AnimatePresence>
      {open && (
        <motion.div data-layer={layer} className={cx('absolute inset-0 flex items-center justify-center', layer === 'upgrade' ? 'z-[95]' : 'z-[70]')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.14 } }} transition={T.ui}>
          <div className="absolute inset-0 bg-[#19181873]" onClick={onClose} />
          <motion.div initial={{ scale: 0.96, y: 8, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.98, opacity: 0, transition: { duration: 0.12, ease: EASE_OUT } }} transition={T.modal}
            className={cx('relative bg-white rounded-[16px] shadow-popup', bare ? 'overflow-hidden' : 'p-6')} style={{ width }}>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
  return host ? createPortal(body, host) : body
}

/* Tabs · T1 Underline (Ihor picked Dec 11): grey text tabs on a hairline, active = ink + 2px ink line */
export function Tabs<K extends string>({ items, value, onChange, className, line = true }: { items: readonly (readonly [K, ReactNode])[]; value: K; onChange: (k: K) => void; className?: string; line?: boolean }) {
  return (
    <div role="tablist" className={cx('flex gap-5', line && 'border-b border-divider', className)}>
      {items.map(([k, l]) => {
        const on = k === value
        return (
          <button key={k} role="tab" aria-selected={on} onClick={() => onChange(k)}
            className={cx('relative -mb-px pt-1.5 pb-2.5 text-[14px] font-medium whitespace-nowrap transition-colors duration-150', on ? 'text-ink' : 'text-secondary hover:text-ink')}>
            {l}
            <span className={cx('absolute left-0 right-0 bottom-0 h-0.5 rounded-t-[2px]', on ? 'bg-ink' : 'bg-transparent')} />
          </button>
        )
      })}
    </div>
  )
}
