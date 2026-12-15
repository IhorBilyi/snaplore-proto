/* ============ Empty states (Dec 15) ============
   Main screens (Home, Library, Private, Shared, Trash, Inbox, empty space / folder, All spaces, no results) get a line
   illustration: 160×120, 1.75px ink strokes with round caps, faint warm-grey shapes behind, one coral accent, white page.
   Smaller places (panels, lists, dialogs) use EmptyNote: an icon tile, a title, one line of text and at most one action. */
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Ic, cx } from './ui'

export type ArtKind = 'record' | 'library' | 'private' | 'shared' | 'trash' | 'inbox' | 'space' | 'folder' | 'search' | 'expiring'

const INK = '#191818', CORAL = '#E0503A', WASH = '#F1F0F0', SOFT = '#DCDBDB'
const line = { fill: 'none', stroke: INK, strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const paper = { ...line, fill: '#fff' } as const
const coral = { ...line, stroke: CORAL } as const
const quiet = { ...line, stroke: SOFT } as const

/* A small four-point sparkle, the one playful mark the set shares */
const Spark = ({ x, y, s = 5 }: { x: number; y: number; s?: number }) => (
  <path d={`M${x} ${y - s}c0 ${s * 0.6} ${s * 0.4} ${s} ${s} ${s}c-${s * 0.6} 0-${s} ${s * 0.4}-${s} ${s}c0-${s * 0.6}-${s * 0.4}-${s}-${s}-${s}c${s * 0.6} 0 ${s}-${s * 0.4} ${s}-${s}z`} {...coral} />
)
/* A video card: thumbnail on top, two title lines under it */
const Card = ({ x, y, w = 92, h = 68, children }: { x: number; y: number; w?: number; h?: number; children?: ReactNode }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={10} {...paper} />
    <path d={`M${x} ${y + h - 24}h${w}`} {...line} />
    <path d={`M${x + 10} ${y + h - 14}h${Math.round(w * 0.42)}`} {...line} />
    <path d={`M${x + 10} ${y + h - 7}h${Math.round(w * 0.24)}`} {...quiet} />
    {children}
  </g>
)

const ART: Record<ArtKind, ReactNode> = {
  /* Home, first time: a screen being recorded, with a chapter mark on its timeline */
  record: (<>
    <rect x={38} y={14} width={104} height={74} rx={12} fill={WASH} />
    <rect x={24} y={24} width={104} height={74} rx={10} {...paper} />
    <path d="M24 40h104" {...line} />
    <path d="M34 32h.01M40.5 32h.01M47 32h.01" {...line} strokeWidth={2.5} />
    <circle cx={76} cy={62} r={11} {...coral} />
    <circle cx={76} cy={62} r={4.5} fill={CORAL} />
    <path d="M36 86h80" {...quiet} />
    <path d="M36 86h30" {...line} />
    <path d="M62 80.5h8v9.5l-4-2.75-4 2.75z" fill={CORAL} stroke={CORAL} strokeWidth={1.75} strokeLinejoin="round" />
    <Spark x={142} y={100} />
  </>),
  /* Library: a stack of video cards waiting for the first one */
  library: (<>
    <rect x={50} y={14} width={92} height={68} rx={12} fill={WASH} />
    <Card x={30} y={30}>
      <circle cx={76} cy={52} r={10} {...coral} />
      <path d="M73.5 47.5l7 4.5-7 4.5z" fill={CORAL} stroke={CORAL} strokeWidth={1.75} strokeLinejoin="round" />
    </Card>
    <Spark x={136} y={96} />
  </>),
  /* Private: a card only you hold the key to */
  private: (<>
    <rect x={50} y={14} width={92} height={68} rx={12} fill={WASH} />
    <Card x={30} y={30} />
    <rect x={64} y={49} width={24} height={18} rx={5} {...paper} stroke={CORAL} />
    <path d="M69 49v-5a7 7 0 0 1 14 0v5" {...coral} />
    <path d="M76 56.5v3.5" {...coral} />
  </>),
  /* Shared with me: a card handed over by teammates */
  shared: (<>
    <rect x={50} y={14} width={92} height={68} rx={12} fill={WASH} />
    <Card x={30} y={30}>
      <path d="M48 58h34M74 50l8 8-8 8" {...coral} />
    </Card>
    <circle cx={117} cy={93} r={11} {...paper} />
    <circle cx={117} cy={90} r={3.5} {...line} />
    <path d="M110.5 100.5a7 7 0 0 1 13 0" {...line} />
    <circle cx={136} cy={93} r={11} {...paper} />
    <circle cx={136} cy={90} r={3.5} {...line} />
    <path d="M129.5 100.5a7 7 0 0 1 13 0" {...line} />
  </>),
  /* Trash: an empty bin, lid ajar */
  trash: (<>
    <ellipse cx={82} cy={104} rx={44} ry={6} fill={WASH} />
    <path d="M56 44h48l-4.5 52a8 8 0 0 1-8 7h-23a8 8 0 0 1-8-7z" {...paper} />
    <path d="M71 58l1.5 30M89 58l-1.5 30" {...quiet} />
    <path d="M50 35l58-9" {...line} />
    <path d="M71 31.5l-.6-4a4 4 0 0 1 3.4-4.5l8-1.2a4 4 0 0 1 4.5 3.3l.6 4" {...line} />
    <Spark x={124} y={52} />
    <path d="M36 66h.01" {...coral} strokeWidth={3} />
  </>),
  /* Inbox: an empty tray, all caught up */
  inbox: (<>
    <rect x={44} y={18} width={72} height={52} rx={12} fill={WASH} />
    <path d="M28 70l14-30a8 8 0 0 1 7.3-4.7h61.4a8 8 0 0 1 7.300 4.7l14 30v22a8 8 0 0 1-8 8H36a8 8 0 0 1-8-8z" {...paper} />
    <path d="M28 70h28a4 4 0 0 1 4 4 8 8 0 0 0 8 8h24a8 8 0 0 0 8-8 4 4 0 0 1 4-4h28" {...line} />
    <path d="M68 52l8 8 16-17" {...coral} />
  </>),
  /* Space: a team's tiles with room for one more */
  space: (<>
    <rect x={46} y={12} width={96} height={96} rx={16} fill={WASH} />
    <rect x={34} y={24} width={40} height={34} rx={9} {...paper} />
    <path d="M44 36h14M44 44h20" {...quiet} />
    <rect x={84} y={24} width={40} height={34} rx={9} {...paper} />
    <path d="M94 36h20M94 44h12" {...quiet} />
    <rect x={34} y={68} width={40} height={34} rx={9} {...paper} />
    <path d="M44 80h20M44 88h10" {...quiet} />
    <rect x={84} y={68} width={40} height={34} rx={9} {...coral} strokeDasharray="4 5" fill="#fff" />
    <path d="M104 78v14M97 85h14" {...coral} />
  </>),
  /* Folder: open and waiting */
  folder: (<>
    <rect x={52} y={16} width={88} height={64} rx={12} fill={WASH} />
    <path d="M30 94V40a8 8 0 0 1 8-8h20.700a8 8 0 0 1 5.650 2.350l5.300 5.300A8 8 0 0 0 75.300 42H114a8 8 0 0 1 8 8v8" {...paper} />
    <path d="M30 94l11.500-30.800A8 8 0 0 1 49 58h78.500a6 6 0 0 1 5.600 8.100l-9.200 24.700a8 8 0 0 1-7.500 5.200H38a8 8 0 0 1-8-2z" {...paper} />
    <path d="M82 70v14M75 77h14" {...coral} />
  </>),
  /* Search: looked everywhere, nothing there */
  search: (<>
    <rect x={32} y={22} width={84} height={76} rx={12} fill={WASH} />
    <path d="M46 40h46M46 54h32M46 68h40M46 82h22" {...quiet} />
    <circle cx={98} cy={62} r={22} {...paper} />
    <path d="M114 78l16 16" {...line} strokeWidth={3} />
    <path d="M91 55l14 14M105 55l-14 14" {...coral} />
  </>),
  /* Expiring: time still on the clock */
  expiring: (<>
    <rect x={40} y={20} width={88} height={84} rx={14} fill={WASH} />
    <path d="M60 22h40M60 98h40" {...line} />
    <path d="M65 22v12c0 9 15 15 15 26s-15 17-15 26v12M95 22v12c0 9-15 15-15 26s15 17 15 26v12" {...paper} />
    <path d="M72 91c2-6 5-8 8-8s6 2 8 8z" fill={CORAL} stroke={CORAL} strokeWidth={1.75} strokeLinejoin="round" />
    <path d="M80 62v10" {...coral} strokeDasharray="1 5" />
    <Spark x={120} y={40} />
  </>),
}

export function Art({ kind, className }: { kind: ArtKind; className?: string }) {
  return <svg aria-hidden width={160} height={120} viewBox="0 0 160 120" className={cx('shrink-0', className)}>{ART[kind]}</svg>
}

/* Main-screen empty state: illustration, title, one or two lines, actions (primary first) */
export function EmptyState({ art, title, text, children, className = 'pt-20' }: { art: ArtKind; title: ReactNode; text?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div data-empty={art} className={cx('flex flex-col items-center text-center', className)}>
      <Art kind={art} />
      <div className="text-[18px] font-semibold mt-5">{title}</div>
      {text && <div className="text-[14px] leading-[21px] text-secondary mt-1.5 max-w-[400px]">{text}</div>}
      {children && <div className="flex gap-2 mt-5">{children}</div>}
    </div>
  )
}

/* Small empty state for panels and lists: icon tile, title, one line, one action */
export function EmptyNote({ icon, title, text, children, className = 'py-10' }: { icon?: LucideIcon; title: ReactNode; text?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div data-empty="note" className={cx('flex flex-col items-center text-center px-6', className)}>
      {icon && <span className="size-9 rounded-[9px] bg-muted flex items-center justify-center text-secondary mb-2.5"><Ic icon={icon} /></span>}
      <div className="text-[14px] leading-[20px] font-semibold">{title}</div>
      {text && <div className="text-[13px] leading-[19px] text-secondary mt-1 max-w-[280px]">{text}</div>}
      {children && <div className="mt-3.5 flex justify-center">{children}</div>}
    </div>
  )
}
