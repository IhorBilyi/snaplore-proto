/* ============ Empty states (Ihor Dec 21 · Figma "Empty states" 1634:165150, picked D9 + D8) ============
   Two patterns:

   D9 · Start here       Where an empty screen can start something, it becomes the first actions. No illustration.
                         Pages: <Starter> = title, one line, three cards, each with a tiny ghost preview of what it starts.
                         Panels: <Prompts> = tappable rows under the title.
   D8 · Example preview  Everywhere else that is "nothing here yet": one finished item exactly as it will look, tagged
                         "Example", on top of a ghost of the next one. <EmptyState example> on pages, <EmptyNote example>
                         in panels and lists. At most one action.
   Dead ends             A search or filter that found nothing, or a list that can't have anything: there is no example
                         to show, so D8 falls back to an icon tile. <EmptyState icon> / <EmptyNote icon>.

   Example art is built from the product's own pieces (Avatar, Badge, kind icons) in greys, with coral as the one accent.
   The example person, video and space are made up ("Maya K.", "Onboarding walkthrough", "Design") and the people are
   grey, so nobody takes them for real ones. Every empty state carries data-empty.

   Motion (Ihor Dec 21, Emil Kowalski's rules; the keyframes are in index.css under "Empty states"): each state comes in
   once when it shows up, in reading order, and nothing replays while it stays up. --i is a piece's place in that order.
   Retuned Dec 22 (Ihor: "straight to the point, but not abrupt"): longer settle, a little blur, small overshoots, and a
   tab that changes what a state says brings only the changed piece back into focus (useSwapped). */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { FileText, Folder, Pin, RotateCcw, Users } from 'lucide-react'
import { Avatar, Badge, GuideIcon, Ic, cx } from './ui'

const CARD = 'bg-white border border-line rounded-[12px] shadow-[0_2px_6px_rgba(25,24,24,0.07),0_1px_1px_rgba(25,24,24,0.05)]'
/* a piece's place in the entrance: --i in the state's reading order, --n in its own list */
const at = (i: number): CSSProperties => ({ '--i': i } as CSSProperties)
const nth = (n: number): CSSProperties => ({ '--n': n } as CSSProperties)

/* A page's empty state that takes the place of one with the same look stays still: the Library builds its content anew
   for every place, so going from Library to Private files (the same three cards) or from Shared to Favourites (the same
   example) would play the entrance again with nothing new on screen, and moving between folders must not blink (Ihor
   Dec 3). `live` holds the looks on screen; a new state reads it on its first render, which is before the one it
   replaces is taken down. Review jumps call replayEntrances() first, so a jump always shows the state arriving. */
const live = new Map<string, number>()
export const replayEntrances = () => live.clear()
function useStill(look: string) {
  const [still] = useState(() => live.has(look))
  useEffect(() => {
    live.set(look, (live.get(look) ?? 0) + 1)
    return () => { const n = (live.get(look) ?? 1) - 1; if (n > 0) live.set(look, n); else live.delete(look) }
  }, [look])
  return still
}

/* ---------- D8 · Example preview ---------- */
export type ExampleKind =
  | 'video' | 'shared' | 'expiring'                                   // a Library card
  | 'trash' | 'space' | 'pinned' | 'archived' | 'folder' | 'draft' | 'agent' | 'group' | 'viewer' | 'chapter' // a list row
  | 'mention' | 'request' | 'comment'                                 // something a teammate wrote

/* The one coral mark every example carries */
export function ExampleTag({ className }: { className?: string }) {
  return <span className={cx('inline-flex items-center h-[18px] px-2 rounded-[6px] bg-rec-subtle text-rec-hover text-[11px] leading-none font-medium ring-2 ring-white select-none', className)}>Example</span>
}

/* A screen recording in miniature: an app window with a sidebar and a few lines, greys only */
function Shot({ w = 220, h = 118, play }: { w?: number; h?: number; play?: boolean }) {
  return (
    <svg aria-hidden width={w} height={h} viewBox="0 0 220 118" preserveAspectRatio="xMidYMid slice" className="block shrink-0">
      <rect width="220" height="118" fill="#F1F0F0" />
      <rect x="14" y="12" width="192" height="120" rx="6" fill="#fff" />
      <circle cx="23" cy="21" r="1.75" fill="#DCDBDB" /><circle cx="29.5" cy="21" r="1.75" fill="#DCDBDB" /><circle cx="36" cy="21" r="1.75" fill="#DCDBDB" />
      <rect x="22" y="30" width="44" height="78" rx="4" fill="#F1F0F0" />
      <rect x="76" y="32" width="70" height="5" rx="2.5" fill="#DCDBDB" />
      <rect x="76" y="45" width="120" height="4" rx="2" fill="#EAE9E9" />
      <rect x="76" y="55" width="104" height="4" rx="2" fill="#EAE9E9" />
      <rect x="76" y="65" width="114" height="4" rx="2" fill="#EAE9E9" />
      <rect x="76" y="79" width="40" height="13" rx="4" fill="#EAE9E9" />
      {play && <><circle cx="110" cy="59" r="17" fill="#E0503A" /><path d="M106 52.5v13l11-6.5z" fill="#fff" stroke="#fff" strokeWidth="2" strokeLinejoin="round" /></>}
    </svg>
  )
}

const MAYA = { initials: 'M', color: 'grey' }
const ink = 'font-medium text-ink'
const Row = ({ lead, title, sub, right }: { lead: ReactNode; title: ReactNode; sub: ReactNode; right?: ReactNode }) => (
  <div className="h-full px-3 flex items-center gap-3 text-left">
    {lead}
    <span className="flex-1 min-w-0">
      <span className="block text-[13px] leading-[18px] font-medium text-ink truncate">{title}</span>
      <span className="block text-[12px] leading-4 text-secondary truncate">{sub}</span>
    </span>
    {right}
  </div>
)
const IconTile = ({ children, className = 'bg-muted text-ink' }: { children: ReactNode; className?: string }) => (
  <span className={cx('size-8 shrink-0 rounded-[8px] flex items-center justify-center', className)}>{children}</span>
)
/* A button as it looks in the row, but not a button: the whole example is a picture */
const FakeBtn = ({ children, primary }: { children: ReactNode; primary?: boolean }) => (
  <span className={cx('h-7 px-2.5 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-medium whitespace-nowrap', primary ? 'bg-rec text-white' : 'border border-line-strong text-ink')}>{children}</span>
)
const TimeChip = ({ children }: { children: ReactNode }) => <span className="h-[18px] px-1.5 rounded-[4px] bg-rec-subtle text-rec font-mono text-[11px] leading-[18px] tnum">{children}</span>

function exampleBody(kind: ExampleKind, meta?: string): { w: number; h: number; node: ReactNode } {
  switch (kind) {
    case 'video': case 'shared': case 'expiring':
      return {
        w: 236, h: 180, node: (<>
          <div className="absolute left-2 top-2 w-[220px] h-[118px] rounded-[8px] overflow-hidden">
            <Shot play />
            {kind === 'expiring' && <span className="absolute left-1.5 bottom-1.5 flex"><Badge preview tone="red">Expires in 3 days</Badge></span>}
            <span className="absolute right-1.5 bottom-1.5 h-4 px-1 rounded-[4px] bg-ink text-white font-mono text-[10px] leading-4 tnum">2:14</span>
          </div>
          <div className="absolute left-3 right-3 top-[132px] text-left">
            <div className="text-[13px] leading-[18px] font-medium text-ink truncate">Onboarding walkthrough</div>
            <div className="mt-0.5 text-[12px] leading-4 text-secondary truncate">{meta ?? (kind === 'shared' ? 'Shared by Maya K. · 2 days ago' : 'Video · 4 chapters · 2 min')}</div>
          </div>
        </>),
      }
    case 'trash':
      return { w: 340, h: 60, node: <Row lead={<span className="w-14 h-8 rounded-[4px] overflow-hidden shrink-0"><Shot w={56} h={32} /></span>} title="Onboarding walkthrough" sub={meta ?? 'Deleted forever in 30 days'} right={<FakeBtn><Ic icon={RotateCcw} size={13} />Restore</FakeBtn>} /> }
    case 'space': case 'pinned': case 'archived':
      return {
        w: 340, h: 60, node: <Row lead={<Avatar person={{ initials: 'D', color: kind === 'archived' ? 'grey' : 'coral' }} size={32} />} title="Design"
          sub={kind === 'archived' ? 'Archived 3 days ago · read-only' : 'Mockups, reviews and handoff'}
          right={kind === 'pinned' ? <Ic icon={Pin} className="text-ink mr-1" /> : kind === 'archived' ? <Badge tone="grey">Archived</Badge> : <span className="text-[12px] text-secondary">12 videos</span>} />,
      }
    case 'folder':
      return { w: 340, h: 60, node: <Row lead={<IconTile><Ic icon={Folder} /></IconTile>} title="Release notes" sub="6 videos · Updated 2 days ago" /> }
    case 'draft':
      return { w: 340, h: 60, node: <Row lead={<IconTile className="bg-kind-doc-tint text-kind-doc"><Ic icon={FileText} /></IconTile>} title="Refund policy" sub="Edited 2 hours ago" right={<Badge tone="grey">Not shared yet</Badge>} /> }
    case 'agent':
      return { w: 340, h: 60, node: <Row lead={<IconTile className="bg-guide-subtle text-kind-guide"><Ic icon={GuideIcon} /></IconTile>} title="Set up SSO with Okta" sub="Claude Code · 4m ago" right={<Badge tone="violet">Needs approval</Badge>} /> }
    case 'group':
      return { w: 340, h: 60, node: <Row lead={<Avatar person={{ initials: '', color: 'grey', icon: Users }} size={32} />} title="Support" sub="Customer support team" right={<span className="text-[12px] text-secondary">4 people</span>} /> }
    case 'viewer':
      return { w: 268, h: 56, node: <Row lead={<Avatar person={MAYA} size={28} />} title="Maya K." sub="Watched 100% · 2 hours ago" /> }
    case 'chapter':
      return {
        w: 268, h: 64, node: (
          <div className="h-full px-2.5 flex items-center gap-3 text-left">
            <span className="w-[78px] h-11 rounded-[6px] overflow-hidden shrink-0"><Shot w={78} h={44} /></span>
            <span className="min-w-0">
              <span className="block text-[13px] leading-[18px] font-medium text-ink truncate">Open billing settings</span>
              <span className="mt-1 flex"><span className="h-[18px] px-1.5 rounded-[4px] bg-muted text-ink font-mono text-[11px] leading-[18px] tnum">0:00</span></span>
            </span>
          </div>
        ),
      }
    case 'comment':
      return {
        w: 252, h: 68, node: (
          <div className="h-full px-3 py-3 flex items-start gap-2.5 text-left">
            <Avatar person={MAYA} size={24} />
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-2"><span className="text-[13px] leading-[18px] font-medium text-ink">Maya K.</span><TimeChip>0:42</TimeChip></span>
              <span className="mt-1 block text-[13px] leading-[18px] text-secondary truncate">Can you show this step again?</span>
            </span>
          </div>
        ),
      }
    case 'mention':
      return {
        w: 348, h: 88, node: (
          <div className="h-full px-3.5 py-3 flex items-start gap-3 text-left">
            <Avatar person={MAYA} size={32} />
            <span className="flex-1 min-w-0">
              <span className="block text-[13px] leading-[18px] text-secondary truncate"><span className={ink}>Maya K.</span> mentioned you in <span className={ink}>Onboarding</span></span>
              <span className="block text-[12px] leading-4 text-secondary">Design · 2m ago</span>
              <span className="mt-1.5 block pl-2.5 border-l-2 border-line-strong text-[13px] leading-[18px] text-ink truncate">Can you show this step again?</span>
            </span>
          </div>
        ),
      }
    case 'request':
      return {
        w: 348, h: 98, node: (
          <div className="h-full px-3.5 py-3 flex items-start gap-3 text-left">
            <Avatar person={MAYA} size={32} />
            <span className="flex-1 min-w-0">
              <span className="block text-[13px] leading-[18px] text-secondary truncate"><span className={ink}>Maya K.</span> asked to join <span className={ink}>Design</span></span>
              <span className="block text-[12px] leading-4 text-secondary">Design · 10m ago</span>
              <span className="mt-2.5 flex gap-2"><FakeBtn primary>Approve</FakeBtn><FakeBtn>Decline</FakeBtn></span>
            </span>
          </div>
        ),
      }
  }
}

/* A tab can change what a state says while it stays up (Notifications, Drafts, All spaces). True from the first such change:
   the piece is built anew under a new key and comes into focus where it stands (es-swap), instead of switching. */
function useSwapped(what: string | undefined) {
  const [prev, setPrev] = useState(what)
  const [swapped, setSwapped] = useState(false)
  if (prev !== what) { setPrev(what); setSwapped(true) }
  return swapped
}
/* a line of an empty state; when its words are plain text they are also its key */
function Line({ children, className, style }: { children: ReactNode; className: string; style: CSSProperties }) {
  const words = typeof children === 'string' ? children : undefined
  const swapped = useSwapped(words)
  return <div key={words} className={cx('es-in', swapped && 'es-swap', className)} style={style}>{children}</div>
}

/* The box is the front card, so the card (not its ghost or the tag) is what gets centred; the margins hold the overhang.
   meta swaps the grey line for the cards and rows that quote a setting (Trash days). */
export function Example({ kind, meta, className }: { kind: ExampleKind; meta?: string; className?: string }) {
  const { w, h, node } = exampleBody(kind, meta)
  const tall = h > 120
  const swapped = useSwapped(kind + (meta ?? ''))
  return (
    <div key={kind + (meta ?? '')} aria-hidden data-example={kind} className={cx('relative shrink-0 mt-3 mb-3.5 mx-7 select-none pointer-events-none', swapped && 'es-swapped', className)} style={{ width: w, height: h }}>
      {/* the ghost of the next one: it starts centred under the card (--gx, --gy) and slides out to its tilt (--gr) */}
      <div className="es-ghost absolute bg-subtle border border-divider rounded-[12px]" style={(tall
        ? { left: 16, top: 6, width: w, height: h - 12, '--gr': '4deg', '--gx': '-16px', '--gy': '0px' }
        : { left: 12, top: 7, width: w - 4, height: h - 4, '--gr': w > 300 ? '2deg' : '3deg', '--gx': '-10px', '--gy': '-5px' }) as CSSProperties} />
      <div className={cx('es-card absolute inset-0 overflow-hidden', CARD)}>{node}</div>
      <ExampleTag className="es-tag absolute -left-3.5 -top-2.5 -rotate-6" />
    </div>
  )
}

/* D8's fallback where there is nothing to show an example of */
function Tile({ icon, small }: { icon: LucideIcon; small?: boolean }) {
  return <span className={cx('es-tile flex items-center justify-center text-ink', CARD, small ? 'size-10 !rounded-[10px]' : 'size-11')}><Ic icon={icon} size={small ? 18 : 20} /></span>
}

type Art = { example?: ExampleKind; meta?: string; icon?: LucideIcon }

/* Main-screen empty state: example (or icon tile), title, one or two lines, actions (primary first) */
export function EmptyState({ example, meta, icon, title, text, children, className = 'pt-16' }: Art & { title: ReactNode; text?: ReactNode; children?: ReactNode; className?: string }) {
  const a = example || icon ? 1 : 0 // the art comes first
  const still = useStill(example ? (example === 'shared' || example === 'expiring' ? 'video' : example) : 'icon') // the three Library cards look alike
  return (
    <div data-empty={example ?? 'none'} className={cx('flex flex-col items-center text-center', !example && 'es-quiet', still && 'es-still', className)}>
      {example ? <Example kind={example} meta={meta} /> : icon && <Tile icon={icon} />}
      <Line className={cx('text-[18px] font-semibold', example ? 'mt-5' : icon && 'mt-4')} style={at(a)}>{title}</Line>
      {text && <Line className="text-[14px] leading-[21px] text-secondary mt-1.5 max-w-[400px]" style={at(a + 1)}>{text}</Line>}
      {children && <div className="es-acts flex gap-2 mt-5" style={at(a + (text ? 2 : 1))}>{children}</div>}
    </div>
  )
}

/* Small empty state for panels and lists: example (or icon tile), title, one line, one action or a few prompts */
export function EmptyNote({ example, meta, icon, title, text, children, className = 'py-10' }: Art & { title: ReactNode; text?: ReactNode; children?: ReactNode; className?: string }) {
  const a = example || icon ? 1 : 0
  return (
    <div data-empty={example ?? 'note'} className={cx('es-panel flex flex-col items-center text-center px-6', icon && !example && 'es-quiet', className)}>
      {example ? <Example kind={example} meta={meta} /> : icon && <Tile icon={icon} small />}
      <Line className={cx('text-[15px] leading-[20px] font-semibold', example ? 'mt-3.5' : icon && 'mt-3')} style={at(a)}>{title}</Line>
      {text && <Line className="text-[13px] leading-[19px] text-secondary mt-1 max-w-[280px]" style={at(a + 1)}>{text}</Line>}
      {children && <div className="es-acts mt-4 flex justify-center" style={at(a + (text ? 2 : 1))}>{children}</div>}
    </div>
  )
}

/* ---------- D9 · Start here ---------- */
/* Tiny ghost previews of what each card starts: 216×92 art centred on a tile that fills the card's width.
   Greys, coral only where the product has it. */
const PREVIEW: Record<'record' | 'upload' | 'doc', { bg: string; art: ReactNode }> = {
  /* a window being recorded */
  record: {
    bg: '#FCEDEA', art: (<>
      <rect x="52" y="16" width="104" height="60" rx="6" fill="#fff" />
      <circle cx="61" cy="25" r="1.75" fill="#DCDBDB" /><circle cx="67.5" cy="25" r="1.75" fill="#DCDBDB" />
      <rect x="61" y="36" width="44" height="4" rx="2" fill="#DCDBDB" />
      <rect x="61" y="46" width="66" height="4" rx="2" fill="#EAE9E9" />
      <rect x="61" y="56" width="52" height="4" rx="2" fill="#EAE9E9" />
      <circle cx="140" cy="52" r="13" fill="#fff" stroke="#E0503A" strokeWidth="1.75" />
      <circle className="sp-dot" cx="140" cy="52" r="5.5" fill="#E0503A" />
    </>),
  },
  /* a drop zone */
  upload: {
    bg: '#F8F7F7', art: (<>
      <rect x="62" y="18" width="92" height="56" rx="6" fill="#fff" stroke="#DCDBDB" strokeWidth="1" strokeDasharray="4 3" />
      <g transform="translate(98 36) scale(0.8333)" fill="none" stroke="#191818" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <g className="sp-arrow"><path d="M12 3v12" /><path d="m17 8-5-5-5 5" /></g><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      </g>
    </>),
  },
  /* a page with the caret after the first words */
  doc: {
    bg: '#F8F7F7', art: (<>
      <rect x="72" y="14" width="72" height="64" rx="6" fill="#fff" />
      <rect x="82" y="26" width="34" height="5" rx="2.5" fill="#DCDBDB" />
      <rect x="82" y="40" width="52" height="4" rx="2" fill="#EAE9E9" />
      <rect x="82" y="50" width="46" height="4" rx="2" fill="#EAE9E9" />
      <rect className="sp-line" x="82" y="60" width="22" height="4" rx="2" fill="#EAE9E9" />
      <rect className="sp-caret" x="108" y="56" width="1.75" height="12" rx="0.875" fill="#E0503A" />
    </>),
  },
}

export type StarterCard = { kind: 'record' | 'upload' | 'doc'; title: string; text: string; onClick: () => void }

/* The default three ways to start. The texts can be swapped per place. */
export const starterCards = (on: { record: () => void; upload: () => void; doc: () => void }, text: Partial<Record<StarterCard['kind'], string>> = {}): StarterCard[] => [
  { kind: 'record', title: 'Record a video', text: text.record ?? 'Capture your screen and voice, then mark chapters.', onClick: on.record },
  { kind: 'upload', title: 'Upload a video', text: text.upload ?? 'Bring in an MP4 or MOV you already have.', onClick: on.upload },
  { kind: 'doc', title: 'Write a document', text: text.doc ?? 'Start from a blank page or let AI draft it.', onClick: on.doc },
]

/* fill: the cards share the row's width (Home); otherwise each is 232 wide (Figma D9).
   The cards come in one after another, from `from` in the state's order; on hover the preview answers (index.css, sp-*). */
export function StarterCards({ cards, fill, from = 0, className }: { cards: StarterCard[]; fill?: boolean; from?: number; className?: string }) {
  return (
    <div className={cx(fill ? 'grid grid-cols-3 gap-4' : 'flex flex-wrap justify-center gap-4', className)} style={at(from)}>
      {cards.map((c, n) => (
        <button key={c.kind} onClick={c.onClick} data-starter={c.kind} style={nth(n)}
          className={cx('es-in press p-2 rounded-[12px] bg-white border border-line flex flex-col text-left transition-[border-color,box-shadow] duration-150 hover:border-line-hover hover:shadow-[0_2px_6px_rgba(25,24,24,0.07)]', fill ? 'w-full pb-4' : 'w-[232px] h-[190px]')}>
          <span className="h-[92px] shrink-0 rounded-[8px] overflow-hidden flex justify-center" style={{ background: PREVIEW[c.kind].bg }}>
            <svg aria-hidden width="216" height="92" viewBox="0 0 216 92" className="block shrink-0">{PREVIEW[c.kind].art}</svg>
          </span>
          <span className="block px-2 pt-3 text-[14px] leading-5 font-medium text-ink">{c.title}</span>
          <span className="block px-2 pt-[3px] text-[13px] leading-[18px] text-secondary">{c.text}</span>
        </button>
      ))}
    </div>
  )
}

/* Page-level start: no illustration, the page becomes its first actions */
export function Starter({ title, text, cards, className = 'pt-[72px]' }: { title: ReactNode; text?: ReactNode; cards: StarterCard[]; className?: string }) {
  const still = useStill('starter')
  return (
    <div data-empty="starter" className={cx('flex flex-col items-center text-center', still && 'es-still', className)}>
      <div className="es-in text-[18px] font-semibold" style={at(0)}>{title}</div>
      {text && <div className="es-in text-[14px] leading-[21px] text-secondary mt-1.5 max-w-[480px]" style={at(1)}>{text}</div>}
      <StarterCards cards={cards} from={text ? 2 : 1} className="mt-5" />
    </div>
  )
}

/* Tappable prompts for panels: 16px grey icon + label, an optional second line. The icon sits in the middle of the row,
   one line or two (Ihor Dec 22). `accent` marks the one Snaplore does for you;
   `busy` keeps its look while it works (pass a spinner as the icon), `disabled` greys the row out.
   The rows come in one after another. Inside an empty state they follow its title and text; on their own, `from` is their
   place after whatever sits above them. */
export type Prompt = { icon: ReactNode; label: ReactNode; sub?: ReactNode; onClick?: () => void; accent?: boolean; disabled?: boolean; busy?: boolean }
export function Prompts({ items, row, from, className }: { items: Prompt[]; row?: boolean; from?: number; className?: string }) {
  return (
    <div data-prompts className={cx('flex gap-2', row ? 'flex-wrap' : 'flex-col w-[260px]', className)} style={from == null ? undefined : at(from)}>
      {items.map((p, i) => (
        <button key={i} onClick={p.onClick} disabled={p.disabled || p.busy} aria-busy={p.busy || undefined} style={nth(i)}
          className={cx('es-in press px-3 py-[9px] rounded-[10px] bg-white border border-line flex gap-2.5 text-left transition-colors duration-150 hover:bg-subtle hover:border-line-strong disabled:hover:bg-white disabled:hover:border-line disabled:cursor-default',
            'items-center', !row && 'w-full')}>
          <span className={cx('flex shrink-0', p.disabled ? 'text-disabled' : p.accent ? 'text-rec' : 'text-secondary')}>{p.icon}</span>
          <span className="flex-1 min-w-0">
            <span className={cx('block text-[13px] leading-[18px] font-medium', p.disabled ? 'text-disabled' : 'text-ink')}>{p.label}</span>
            {p.sub && <span className={cx('block text-[12px] leading-4 mt-0.5', p.disabled ? 'text-disabled' : 'text-secondary')}>{p.sub}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}
