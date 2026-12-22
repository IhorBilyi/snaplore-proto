import { AgentTile, agentPending, openAgentApprove } from './agentrec'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowUp, ChevronsUpDown, Bell, House, LayoutGrid, Check, CheckCheck, ChevronDown, FileText, ChevronRight, Command, Folder, HelpCircle, Link2, Lock, LogOut, MoreHorizontal, PanelLeft, Pin, PinOff,
  ArrowDown, FilePlus2, FileStack, Group, Merge, Pencil, Ungroup,
  FilePen, Plus, Settings, Sparkles, Trash2, Upload, UserPlus, Users, X, EyeOff, Archive, FolderPlus, CreditCard, Blocks, Smartphone, Plug, type LucideIcon,
} from 'lucide-react'
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { me, people, thumbFor, type Item, type Person } from './data'
import { Avatar, avatarColors, Btn, Dialog, IconBtn, GuideIcon, Ic, KIND_HOVER, KindIc, Kbd, kindKey, Menu, Quote, T, Tabs, Toggle, cx, fmt, useKey, useOutside, useToast, tintVars, spaceTint, type MenuItem } from './ui'
import { currentSpace, get, go, set, useStore, type NavItemId } from './store'
import { canAddSub, canPlace, createDocument, createSubDocument, groupDoc, markShared, nudgeDoc, placeDoc, renameGroup, setDocGroup, siblingsOf, ungroup, type Place } from './docs'
import { childrenIn, descendantIds, isDoc, type DocGroup } from './tree'
import { RETENTION } from './retention'
import { openNewFolder, openPhoneUpload } from './menuActions'
import { PLAN_LABELS, PLAN_LIMITS, UsageLine, gateRecording, openUpgrade, record, usageOf, useTeam } from './plans'
import { NOW, ROLE_LABEL, canManage, higherRole, type UserGroup, fmtDate, searchNav, spaceById, visOf, type Notif, type Space, type SpaceRole, type Visibility } from './spacesData'
import { groupSize, peopleCount } from './usersData'
import { RoleSelect, SpaceConfirmHost, VisibilityOptions, confirmSpace } from './spaces'
import { SearchPalette } from './searchPalette'
import { peekDelay, peekGrace } from './navTuner'
import { folderContents, folderCount, folderRoute, spaceContents, spaceOf, spaceTotal } from './spaceContent'
import { EmptyNote } from './empty'
import { SourceFlowView, SourcesTab, isSynced, type SourceFlow } from './sources'
import { CompanyList, CompanyTile, companyShortcut, openCreateCompany, useCurrentCompany } from './companies'

/* Ask Snaplore icon (DS Icon/search-ai): ink lens, coral sparkle */
export function SearchAiIcon({ size = 16 }: { size?: number }) {
  const sw = (1.75 * 24) / size
  const st = (cx: number, cy: number, r: number, k = 0.16) =>
    `M${cx} ${cy - r} Q${cx + k * r} ${cy - k * r} ${cx + r} ${cy} Q${cx + k * r} ${cy + k * r} ${cx} ${cy + r} Q${cx - k * r} ${cy + k * r} ${cx - r} ${cy} Q${cx - k * r} ${cy - k * r} ${cx} ${cy - r} Z`
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0">
      <circle cx="10.5" cy="10.5" r="8.5" stroke="#191818" strokeWidth={sw} />
      <path d="M21 21l-4.5-4.5" stroke="#191818" strokeWidth={sw} strokeLinecap="round" />
      <path d={st(10.5, 10.5, 6)} fill="#E0503A" />
    </svg>
  )
}

export const focusAsk = () => (document.getElementById('ask-field') as HTMLInputElement | null)?.focus()

/* ============ App nav · N06: ONE sidebar that collapses to its icons (Ihor Dec 7) ============
   Every row keeps its icon at the same x in both widths (icon column centred in the 64px rail), only labels fade.
   Three collapse ideas, switchable in the Review panel:
   A · Same rows  — nothing moves vertically: section labels turn into short dividers, folders stay as small icons.
   B · Tidy rail  — folders and section labels fold away while the width shrinks; spaces become a clean tile column.
   C · Peek       — B's rail, and resting the pointer on it peeks the full sidebar over the page (no layout shift).
   Motion (Ihor Dec 9, from the playground): width 160ms ease-out strong, labels 160 in after 70 / 100 out, 6px slide; peek 50ms / grace 150ms; logo⇄toggle 400ms.
   ⌘\ toggles instantly: keyboard actions never animate. Video pages keep the rail; expanding opens the sidebar over the page. */
export type NavActive = { item: 'home' | 'private' | 'library' | 'drafts' | 'shared' | 'ask' | 'trash' | 'spaces' | 'settings' | null; space?: string; sfolder?: string }
export type NavStyle = 'a' | 'b' | 'c'

// Private shows your own avatar (Ihor Dec 15), not a glyph
const spaceAvatar = (sp: Space) => (sp.id === 'me' ? { initials: me.initials, color: me.color, photo: me.photo } : { initials: sp.letter, color: sp.color })
const usage = () => usageOf().recordings
const W_OPEN = 240, W_RAIL = 64

/* Collapsed flag + style for every row, without prop drilling */
const NavCtx = createContext<{ c: boolean; s: NavStyle }>({ c: false, s: 'a' })
const useNav = () => useContext(NavCtx)

export function AppNav({ active, onVideo }: { active: NavActive; onVideo: boolean }) {
  const navLib = useStore((s) => s.navOpen)
  const navVid = useStore((s) => s.navVideoOpen)
  // Ihor Dec 9: Library opens expanded, Video/Guide pages start collapsed. Pinning on a video page docks the full sidebar (takes layout width) and it stays.
  const navOpen = onVideo ? navVid : navLib
  const pin = (v: boolean) => set(onVideo ? { navVideoOpen: v } : { navOpen: v })
  const style = useStore((s) => s.navStyle)
  const demo = useStore((s) => s.navDemoN)
  const [peek, setPeek] = useState(false)
  const [instant, setInstant] = useState(false)
  // Library ⇄ video page: the sidebar width switches instantly, no animation (Ihor Dec 8)
  const prevVideo = useRef(onVideo)
  const [swap, setSwap] = useState(false)
  if (prevVideo.current !== onVideo) { prevVideo.current = onVideo; if (!swap) setSwap(true) }
  useEffect(() => { if (swap) requestAnimationFrame(() => requestAnimationFrame(() => setSwap(false))) }, [swap])
  const [pop, setPop] = useState<null | 'account' | 'notifs' | 'flyout' | 'create'>(null)
  const [createPos, setCreatePos] = useState({ top: 100, left: 12 })
  const [flyTop, setFlyTop] = useState(200)
  const [create, setCreate] = useState(false)
  const [settingsFor, setSettingsFor] = useState<string | null>(null)
  const [menuFor, setMenuFor] = useState<{ id: string; top: number } | null>(null)
  const [filter, setFilter] = useState('')
  const [ask, setAsk] = useState(false)
  const route = useStore((s) => s.route)
  const video = route.name === 'watch' ? get().items.find((i) => i.id === route.id) : undefined
  const box = useRef<HTMLDivElement>(null)
  const peekT = useRef<number | undefined>(undefined)

  const docked = navOpen // takes layout space
  const open = docked || peek // drawn at full width
  const holderW = docked ? W_OPEN : W_RAIL
  const asideW = open ? W_OPEN : W_RAIL
  const floating = open && !docked

  useEffect(() => { setPeek(false) }, [onVideo])
  useEffect(() => { if (navOpen) setPeek(false) }, [navOpen])
  // Review panel: open a state directly
  useEffect(() => {
    const d = get().navDemo
    if (!d) return
    setPop(null); setMenuFor(null); setFilter('')
    if (d === 'account') setPop('account')
    if (d === 'notifs') setPop('notifs')
    if (d === 'create') setCreate(true)
    if (d === 'space-settings') setSettingsFor('s0')
    if (d === 'space-menu') setTimeout(() => openMenu('s0'), 50)
    if (d === 'filter') setFilter('release')
    if (d === 'overlay') pin(true)
    if (d === 'ask') setAsk(true)
    if (d === 'flyout') setTimeout(() => openFlyout(), 300)
    set({ navDemo: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo])

  function openMenu(id: string) {
    const row = box.current?.querySelector(`[data-space-row="${id}"]`) as HTMLElement | null
    const top = row && box.current ? row.getBoundingClientRect().top - box.current.getBoundingClientRect().top - 4 : 240
    setMenuFor({ id, top })
  }
  // Create menu (Ihor Dec 10): opens under the split button; on the rail it opens to the right of the + tile
  const [createTarget, setCreateTarget] = useState<string | undefined>(undefined)
  function openCreate(anchor?: HTMLElement, target?: string) {
    if (pop === 'create') { setPop(null); return }
    clearTimeout(peekT.current)
    setCreateTarget(target)
    const b = anchor ?? (box.current?.querySelector('[data-nav-rec]') as HTMLElement | null)
    const r = b?.getBoundingClientRect(), o = box.current?.getBoundingClientRect()
    if (r && o) setCreatePos(open ? { top: r.bottom - o.top + 4, left: anchor ? 12 : r.left - o.left } : { top: r.top - o.top, left: asideW + 8 })
    setPop('create')
  }
  function openFlyout() {
    const b = box.current?.querySelector('[data-nav-find]') as HTMLElement | null
    const top = b && box.current ? b.getBoundingClientRect().top - box.current.getBoundingClientRect().top - 6 : 200
    setFlyTop(Math.max(12, Math.min(top, (box.current?.clientHeight ?? 800) - 470)))
    setPop('flyout')
  }
  const toggle = (viaKey = false) => {
    if (viaKey) { setInstant(true); requestAnimationFrame(() => requestAnimationFrame(() => setInstant(false))) }
    if (peek) { setPeek(false); pin(true); return }
    pin(!navOpen)
  }

  useKey((e) => {
    const t = e.target as HTMLElement
    if ((e.metaKey || e.ctrlKey) && e.key === '\\' && !t.closest('input, textarea')) { e.preventDefault(); toggle(true) }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setAsk((a) => !a) }
    if (!t.closest('input, textarea, [contenteditable]') && companyShortcut(e)) return
  })

  // C · Peek: rest on the rail for 220ms to peek, leave to close
  // N1 (Ihor Dec 9): rest on the rail 180ms (was 250, Ihor asked for a bit faster) → the full sidebar peeks over the page (library AND video pages),
  // leave → closes after a 300ms grace; stays open while a menu inside is open; Esc closes; toggle / ⌘\ pins.
  const canPeek = style === 'c' && !docked && !pop
  const enter = () => { clearTimeout(peekT.current); if (!canPeek) return; peekT.current = window.setTimeout(() => setPeek(true), peekDelay()) }
  const leave = () => { clearTimeout(peekT.current); if (peek && !pop && !menuFor) peekT.current = window.setTimeout(() => setPeek(false), peekGrace()) }
  useEffect(() => {
    if (!peek) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPeek(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [peek])

  const left = asideW + 8
  return (
    <NavCtx.Provider value={{ c: !open, s: style }}>
      <div ref={box} className={cx('nav-shell relative shrink-0 z-30 h-full', (instant || swap) && 'nav-instant')} style={{ width: holderW }}>
        <aside onMouseEnter={enter} onMouseLeave={leave} data-collapsed={!open || undefined} data-tip-side="right"
          className={cx('nav-aside group/nav absolute inset-y-0 left-0 bg-white flex flex-col px-3 pt-3 pb-3 overflow-hidden after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-divider', floating && 'nav-floating')}
          style={{ width: asideW }}>
          <Sidebar active={active} filter={filter} setFilter={setFilter} pop={pop} setPop={setPop} onCreate={() => setCreate(true)} onMenu={openMenu} menuFor={menuFor?.id}
            onToggle={() => toggle()} onFind={openFlyout} onSearch={() => setAsk(true)} askOpen={ask} onCreateMenu={openCreate} createOpen={pop === 'create'} toggleLabel={open ? (peek ? 'Keep sidebar open' : 'Collapse sidebar') : 'Expand sidebar'}
            onPin={peek ? () => { setPeek(false); pin(true) } : undefined} />
        </aside>

        <AnimatePresence>
          {pop === 'account' && <Pop key="acc" className="bottom-3" style={{ left }} width={280} onClose={() => setPop(null)}><AccountMenu close={() => setPop(null)} /></Pop>}
          {pop === 'notifs' && <NotificationsSheet key="ntf" close={() => setPop(null)} />}
          {pop === 'flyout' && (
            <Pop key="fly" style={{ left, top: flyTop }} width={264} origin="top left" onClose={() => { setPop(null); setFilter('') }}>
              <div className="p-1.5"><NavCtx.Provider value={{ c: false, s: style }}><SpacesBrowser mode="flyout" active={active} filter={filter} setFilter={setFilter} onCreate={() => { setPop(null); setCreate(true) }} onDone={() => { setPop(null); setFilter('') }} /></NavCtx.Provider></div>
            </Pop>
          )}
          {pop === 'create' && <CreateMenu key="create" style={createPos} target={createTarget} onClose={() => setPop(null)} />}
          {menuFor && <SpaceMenu key="sm" id={menuFor.id} top={menuFor.top} left={asideW + 4} onClose={() => setMenuFor(null)} openSettings={() => setSettingsFor(menuFor.id)} />}
        </AnimatePresence>
        {ask && <AskPalette video={video} onClose={() => setAsk(false)} />}
        <CreateSpaceDialog open={create} onClose={() => setCreate(false)} />
        <SpaceSettingsDialog id={settingsFor} onClose={() => setSettingsFor(null)} />
        <SpaceConfirmHost />
      </div>
    </NavCtx.Provider>
  )
}

/* Label that fades (and slides 6px) when the sidebar collapses */
function Lbl({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cx('nav-label', className)}>{children}</span>
}

/* ---------- The sidebar, both widths ---------- */
function Sidebar({ active, filter, setFilter, pop, setPop, onCreate, onMenu, menuFor, onToggle, onFind, toggleLabel, onSearch, askOpen, onCreateMenu, createOpen }: {
  active: NavActive; filter: string; setFilter: (v: string) => void; pop: string | null; setPop: (p: null | 'account' | 'notifs') => void
  onCreate: () => void; onMenu: (id: string) => void; menuFor?: string; onToggle: () => void; onFind: () => void; toggleLabel: string; onPin?: () => void; onSearch: () => void; askOpen?: boolean
  onCreateMenu: (anchor?: HTMLElement, target?: string) => void; createOpen: boolean
}) {
  const team = useTeam()
  const { c } = useNav()
  const unread = useStore((s) => s.notifs.filter((n) => n.unread).length)
  // R01c (Ihor Dec 9): counts only on Notifications (was Inbox Dec 15–22; name and bell back, Ihor Dec 22)
  const counts: Partial<Record<NavItemId, number>> = {}
  const shown = NAV_ITEMS
  return (
    <>
      {/* Toggle lives in the top row (Ihor Dec 8): top right when open; on the rail it takes the logo's place while you hover the sidebar */}
      <div className="nav-top relative h-12 flex items-center pl-2 shrink-0">
        <button onClick={() => go({ name: 'library' })} title="Library" className={cx('nav-logo h-5 flex items-center', c && 'nav-swap-out')}><Quote size={22} /></button>
        {/* Ihor Dec 9: the toggle never slides across the logo while the width animates.
            Open: pinned to the right edge, fades in only after the width has settled, gone at once on collapse.
            Rail: sits on the logo's spot (left edge) and swaps with the logo on hover. */}
        <button onClick={onToggle} tabIndex={c ? -1 : 0} aria-hidden={c || undefined} title={`${toggleLabel} (⌘\\)`} aria-label={toggleLabel}
          className="press nav-toggle nav-tog-open absolute top-1.5 right-0 size-9 rounded-[8px] flex items-center justify-center text-secondary hover:bg-muted hover:text-ink"><Ic icon={PanelLeft} /></button>
        <button onClick={onToggle} tabIndex={c ? 0 : -1} aria-hidden={!c || undefined} title={`${toggleLabel} (⌘\\)`} aria-label={toggleLabel}
          className="press nav-toggle nav-tog-rail absolute top-1.5 left-0 size-9 rounded-[8px] flex items-center justify-center text-secondary hover:bg-muted hover:text-ink"><Ic icon={PanelLeft} /></button>
      </div>
      {/* Search or ask: opens the Ask Snaplore palette (⌘K). Replaces the Ask row (Ihor Dec 8, option S1) */}
      <button data-nav-search onClick={onSearch} title={c ? 'Search or ask (⌘K)' : undefined} aria-label="Search or ask Snaplore"
        className={cx('nav-search h-9 w-full pl-[11px] pr-1.5 rounded-[8px] border flex items-center gap-2.5 text-[14px] text-left shrink-0 transition-colors', active.item === 'ask' || askOpen ? 'bg-muted border-transparent font-medium' : 'border-line-strong text-secondary hover:bg-subtle hover:text-ink')}>
        <span className="flex shrink-0"><SearchAiIcon size={16} /></span>
        <Lbl className="flex-1 truncate">Search or ask</Lbl>
        <Lbl><Kbd>⌘K</Kbd></Lbl>
      </button>
      {/* Dec 15 (Ihor, from Version B): Search sits above Record */}
      <span className="h-2 shrink-0" />
      <RecordButton onMenu={() => onCreateMenu()} menuOpen={createOpen} />
      <span className="h-3 shrink-0" />
      {/* Every global item is always in the sidebar: no More, no Customize (Ihor Dec 7) */}
      {shown.map((it) => <NavRow key={it.id} icon={it.icon} label={it.label} count={counts[it.id]} active={active.item === it.id} onClick={it.go}>{it.id === 'ask' ? <SearchAiIcon size={16} /> : undefined}</NavRow>)}
      <div data-nav-notifs className="shrink-0"><NavRow icon={Bell} label="Notifications" count={unread || undefined} dot={unread > 0} active={pop === 'notifs'} onClick={() => setPop(pop === 'notifs' ? null : 'notifs')} /></div>
      <span className="h-[18px] shrink-0" />
      {/* Dec 15 (Ihor): collapsed rail keeps a tight column of space tiles (no Private icon) */}
      {c && team && <RailSpaces active={active} />}
      {/* Dec 15 (Ihor, from Version B): Spaces + Private split. Up to 5 spaces then "All spaces", 5 recent private files then "All private files" */}
      <div className="nav-spaces flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden thin-scroll -mx-1 px-1" aria-hidden={c || undefined}>
        {!c && <>
          {/* Plans (Ihor Dec 15): Free and Pro have no spaces at all, only Private */}
          {team && <><SpacesBrowser mode="sidebar" active={active} filter={filter} setFilter={setFilter} onCreate={onCreate} onMenu={onMenu} menuFor={menuFor} onFind={onFind} onNew={(el, id) => onCreateMenu(el, id)} />
          <span className="h-[18px] shrink-0" /></>}
          <PrivateSection active={active} onNew={(el) => onCreateMenu(el, 'me')} />
        </>}
      </div>
      {!c && <UsageLine />}
      <span className="h-px bg-divider my-2 shrink-0" />
      <button onClick={() => setPop(pop === 'account' ? null : 'account')} title={c ? me.name : undefined}
        className={cx('nav-account h-10 w-full px-2 rounded-[10px] flex items-center gap-2.5 text-left shrink-0 transition-colors', pop === 'account' ? 'bg-muted' : 'hover:bg-subtle')}>
        <AccountAvatar />
        {/* W2 (Ihor Dec 18): current company under your name; the account menu switches companies */}
        <Lbl className="flex-1 min-w-0"><span className="block text-[14px] leading-[18px] font-medium truncate">{me.name}</span><CompanyName /></Lbl>
        <Lbl><PlanBadge /></Lbl>
        <Lbl><Ic icon={ChevronsUpDown} size={14} className="text-secondary shrink-0" /></Lbl>
      </button>
    </>
  )
}

function CompanyName() {
  const c = useCurrentCompany()
  return <span className="block text-[12px] leading-4 text-secondary truncate">{c.name}</span>
}
/* Avatar with a small company badge in its corner (shows on the collapsed rail, W2) */
function AccountAvatar() {
  const c = useCurrentCompany()
  const { c: collapsed } = useNav()
  return (
    <span className="relative shrink-0">
      <Avatar person={me} size={24} />
      {collapsed && <span className="absolute -right-1 -bottom-1 rounded-[4px] ring-[1.5px] ring-white flex"><CompanyTile c={c} size={13} /></span>}
    </span>
  )
}

function PlanBadge() {
  const n = useStore(() => usage())
  const plan = useStore((s) => s.plan)
  if (plan !== 'free') return <span className="h-5 px-1.5 rounded-full bg-muted text-secondary text-[11px] font-medium flex items-center shrink-0">{PLAN_LABELS[plan]}</span>
  return <span title={`${n} of 25 recordings on Free`} className="h-5 px-1.5 rounded-full bg-rec-subtle text-rec text-[11px] font-medium flex items-center shrink-0">{n}/25</span>
}

/* Split action (Ihor Dec 11): one solid coral button. "● Record" records a video right away in the space you're in;
   the chevron opens the Create menu. The halves are split by a thin darker-coral line, not a white gap.
   Collapsed rail: the coral + tile opens the Create menu. */
function RecordButton({ onMenu, menuOpen }: { onMenu: () => void; menuOpen: boolean }) {
  const { c } = useNav()
  const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-rec-bright focus-visible:ring-offset-1'
  if (c) return (
    <button data-nav-rec onClick={onMenu} aria-label="Create" title="Create" aria-expanded={menuOpen}
      className={cx('press h-9 w-full rounded-[8px] flex items-center justify-center text-white shrink-0', ring, menuOpen ? 'bg-rec-hover' : 'bg-rec hover:bg-rec-hover')}>
      <Ic icon={Plus} />
    </button>
  )
  return (
    <div data-nav-rec className="h-9 w-full flex items-stretch rounded-[8px] bg-rec overflow-hidden shrink-0">
      <button onClick={() => record()} aria-label="Record a video" title="Record a video in this space"
        className={cx('nav-rec h-9 flex-1 min-w-0 flex items-center justify-center text-white text-[14px] font-medium hover:bg-rec-hover rounded-l-[8px]', ring)}>
        <span className="size-4 flex items-center justify-center shrink-0"><span className="size-[7px] rounded-full bg-white" /></span>
        <Lbl className="nav-rec-label">Record</Lbl>
      </button>
      <span aria-hidden className="w-px shrink-0 bg-rec-pressed/70" />
      <button onClick={onMenu} aria-label="Create" title="Create" aria-expanded={menuOpen}
        className={cx('h-9 w-[34px] shrink-0 flex items-center justify-center text-white rounded-r-[8px]', ring, menuOpen ? 'bg-rec-hover' : 'hover:bg-rec-hover')}>
        <Ic icon={ChevronDown} />
      </button>
    </div>
  )
}

/* "Select existing videos" icon (Figma Icon/select-videos A, Ihor Dec 10): two stacked boxes, the front one ticked */
export const SelectVideosIcon = (({ size = 16, className, style }: { size?: number | string; className?: string; style?: React.CSSProperties }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
    <path d="M5 2h6.5a2.5 2.5 0 0 1 2.5 2.5V11" /><rect x="2" y="5" width="9" height="9" rx="2" /><path d="M4.5 9.5l1.5 1.5L8.75 8" />
  </svg>
)) as unknown as LucideIcon

/* ---------- Create menu = Figma "Create menu" 1324:132814 (Ihor Dec 10) ----------
   Header "Create in <space>" sits on the space's own tint (like Move dialog rows); click it to pick another space. */
function CreateMenu({ style, onClose, target: initial }: { style: React.CSSProperties; onClose: () => void; target?: string }) {
  const toast = useToast()
  const spaces = useStore((s) => s.spaces)
  const here = useStore((s) => currentSpace(s))
  const team = useTeam()
  const [target, setTarget] = useState(team ? initial ?? here : 'me')
  const [picking, setPicking] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  const sp = spaces.find((x) => x.id === target) ?? spaces[0]
  const mine = [spaces[0], ...get().pinnedSpaces.map((id) => spaces.find((x) => x.id === id)), ...get().recentSpaces.map((id) => spaces.find((x) => x.id === id))]
    .filter((x, i, a): x is Space => !!x && a.findIndex((y) => y?.id === x.id) === i)
  const run = (fn: () => void) => () => { fn(); onClose() }
  const upload = () => toast({ text: 'Upload started · Desktop.mov', icon: Upload, action: { label: 'View', onClick: () => {} } })
  /* Detailed menu = Figma 1474:193329 (Ihor Dec 15): each kind keeps its colour. Hover = faint wash in that colour + tile one step deeper. */
  const KIND = {
    video: { fg: 'text-kind-video', tile: 'bg-rec-subtle group-hover:bg-[#f8d5cf]', row: KIND_HOVER.video },
    guide: { fg: 'text-kind-guide', tile: 'bg-guide-subtle group-hover:bg-[#d1eeea]', row: KIND_HOVER.guide },
    doc: { fg: 'text-kind-doc', tile: 'bg-kind-doc-tint group-hover:bg-[#dce3ff]', row: KIND_HOVER.doc },
    /* Folder / Space (Version B's create menu has New folder + New space): no kind colour, plain grey */
    plain: { fg: 'text-ink', tile: 'bg-muted group-hover:bg-[#e6e5e5]', row: 'hover:bg-subtle' },
  } as const
  const row = (kind: keyof typeof KIND, icon: React.ReactNode, label: string, hint: string, fn: () => void, kbd?: string) => (
    <button onClick={run(fn)} className={cx('group w-full px-2 py-[7px] rounded-[8px] flex items-center gap-3 text-left transition-colors', KIND[kind].row)}>
      <span className={cx('size-8 shrink-0 rounded-[8px] flex items-center justify-center transition-colors', KIND[kind].tile, KIND[kind].fg)}>{icon}</span>
      <span className="flex-1 min-w-0">
        <span className="block truncate text-[14px] font-medium text-ink leading-[18px]">{label}</span>
        <span className="block truncate text-[12px] text-secondary leading-4 mt-px">{hint}</span>
      </span>
      {kbd && <Kbd>{kbd}</Kbd>}
    </button>
  )
  const label = (t: string) => <div className="px-2 pt-2.5 pb-1 text-[12px] font-medium text-secondary">{t}</div>
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -2, scale: 0.98, transition: T.exit }} transition={T.pop}
      className="absolute z-50 w-[320px] bg-white rounded-[12px] shadow-menu border border-line p-1.5" style={{ transformOrigin: 'top left', ...style }}>
      {team && <button onClick={() => setPicking(!picking)} aria-expanded={picking}
        style={{ background: spaceTint(sp.color, picking ? 10 : 5), ...tintVars(sp.color) }}
        className="w-full h-9 px-2 rounded-[8px] flex items-center gap-2 text-left hover:!bg-[var(--tint-strong)]">
        <span className="text-[13px] text-secondary">Create in</span>
        <Avatar person={spaceAvatar(sp)} size={20} />
        <span data-tip={sp.name} className="flex-1 min-w-0 truncate text-[14px] font-semibold text-ink">{sp.name}</span>
        <Ic icon={ChevronDown} className={cx('text-secondary transition-transform', picking && 'rotate-180')} />
      </button>}
      {picking ? (
        <div className="pt-1 max-h-[320px] overflow-y-auto thin-scroll">
          {mine.map((x) => (
            <button key={x.id} onClick={() => { setTarget(x.id); setPicking(false) }} style={tintVars(x.color)}
              className="w-full h-9 px-2 rounded-[8px] flex items-center gap-2 text-left text-[14px] font-medium text-ink hover:bg-[var(--tint)]">
              <Avatar person={spaceAvatar(x)} size={20} /><span data-tip={x.name} className="flex-1 truncate">{x.name}</span>
              {x.id === target && <Ic icon={Check} className="text-rec" />}
            </button>
          ))}
        </div>
      ) : (
        <>
          {label('Video')}
          {row('video', <span className="size-[7px] rounded-full bg-current" />, 'Record a video', 'Screen, camera and mic', () => record(target), '⌥⇧S')}
          {row('video', <Ic icon={Upload} />, 'Upload a video', 'A file from your computer', () => gateRecording(upload))}
          {/* Version B: Record on your phone (QR code) */}
          {row('video', <Ic icon={Smartphone} />, 'Record on your phone', 'Scan a QR code, record or upload there', () => gateRecording(() => openPhoneUpload(target)))}
          {label('Guide')}
          {row('guide', <GuideIcon />, 'Guide from a file', 'Upload, then Snaplore writes it', upload)}
          {row('guide', <GuideIcon />, 'Guide from existing videos', 'Pick one or more videos', () => go({ name: 'library', space: target }))}
          {label('Text')}
          {row('doc', <Ic icon={FileText} />, 'Document', 'Write a page, or let AI draft it', () => createDocument(target))}
          <div className="h-px bg-line my-1.5 mx-1" />
          {row('plain', <Ic icon={FolderPlus} />, 'Folder', `In ${target === 'me' ? 'Private' : sp.name}`, () => openNewFolder(target))}
          {team && row('plain', <Ic icon={LayoutGrid} />, 'Space', 'A shared place for a team or topic', () => set({ newSpace: true }))}
        </>
      )}
    </motion.div>
  )
}

function NavRow({ icon, label, count, active, dot, onClick, children }: { icon?: LucideIcon; label: string; count?: number | string; active?: boolean; dot?: boolean; onClick: () => void; children?: React.ReactNode }) {
  const { c } = useNav()
  return (
    <button onClick={onClick} title={c ? label : undefined} className={cx('nav-row h-8 mb-0.5 w-full pl-3 pr-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left shrink-0 transition-colors', active ? 'bg-muted font-medium' : 'hover:bg-subtle')}>
      <span className="relative flex shrink-0">{children ?? (icon && <Ic icon={icon} />)}{dot && <span className="absolute -top-0.5 -right-0.5 size-[7px] rounded-full bg-rec-bright ring-2 ring-white" />}</span>
      <Lbl className="flex-1 truncate">{label}</Lbl>
      {count !== undefined && <Lbl className="text-[12px] text-secondary font-normal">{count}</Lbl>}
    </button>
  )
}

/* B/C fold this away when collapsed (grid rows 1fr → 0fr); A keeps it */
/* Tree guide (Ihor Dec 15): each level steps in 18px instead of 26px, and a thin line under the parent's icon shows what belongs where */
function Guide({ x, children }: { x: number; children: React.ReactNode }) {
  const { c } = useNav()
  return (
    <div className="relative flex flex-col">
      {!c && <span aria-hidden className="absolute top-0 bottom-0.5 w-px bg-line pointer-events-none" style={{ left: x }} />}
      {children}
    </div>
  )
}
function Fold({ children }: { children: React.ReactNode }) {
  const { s } = useNav()
  if (s === 'a') return <>{children}</>
  return <div className="nav-fold"><div className="min-h-0 flex flex-col">{children}</div></div>
}

/* ---------- Spaces: filter + Pinned + Recent + All spaces (G11), results while typing (G12) ---------- */
function SpacesBrowser({ mode, active, filter, setFilter, onCreate, onMenu, menuFor, onDone, onNew }: {
  mode: 'sidebar' | 'flyout'; active: NavActive; filter: string; setFilter: (v: string) => void; onCreate: () => void
  onMenu?: (id: string) => void; menuFor?: string; onDone?: () => void; onFind?: () => void; onNew?: (el: HTMLElement, id: string) => void
}) {
  const { c, s: style } = useNav()
  const spaces = useStore((s) => s.spaces)
  const pinned = useStore((s) => s.pinnedSpaces)
  const recent = useStore((s) => s.recentSpaces)
  useStore((s) => s.items) // the tree mirrors items saved or moved into a space
  // Only the space you're in shows its folders (Confluence logic, Ihor Dec 7)
  // The space you're in starts open; the hover chevron opens or closes any space (Ihor Dec 8)
  const [open, setOpen] = useState<string[]>(() => (active.space ? [active.space] : []))
  useEffect(() => { if (active.space) setOpen((o) => (o.includes(active.space!) ? o : [...o, active.space!])) }, [active.space])
  const [openFolders, setOpenFolders] = useState<string[]>(() => (active.sfolder ? [active.sfolder] : []))
  useEffect(() => { if (active.sfolder) setOpenFolders((o) => (o.includes(active.sfolder!) ? o : [...o, active.sfolder!])) }, [active.sfolder])
  const toggleFolder = (id: string) => setOpenFolders((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  const byId = (id: string) => spaces.find((s) => s.id === id)
  // My drafts has its own nav item (Ihor Dec 11), so it never shows in the Spaces list
  const pins = pinned.filter((id) => id !== 'me').map(byId).filter((s): s is Space => !!s)
  const recents = recent.filter((id) => id !== 'me' && !pinned.includes(id)).map(byId).filter((s): s is Space => !!s).slice(0, mode === 'flyout' ? 4 : 3)
  const joined = spaces.filter((s) => s.id !== 'me' && (s.access !== 'private' || pinned.includes(s.id)))
  // Sidebar (Ihor Dec 15): at most 5 spaces (pinned, then recent, then the rest you joined), then "All spaces N"
  const shownSpaces = sidebarSpaces()
  const res = filter.trim() ? searchNav(filter, joined) : null
  const pick = (r: Parameters<typeof go>[0]) => { go(r); setFilter(''); onDone?.() }
  const flyout = mode === 'flyout'
  const spaceRow = (sp: Space, _caret?: boolean) => (
    <SpaceRow key={sp.id} sp={sp} caret={!flyout} open={open.includes(sp.id)} active={active.space === sp.id && (!active.sfolder || (c && style !== 'a' && active.sfolder !== undefined))} menuOpen={menuFor === sp.id}
      onToggle={() => toggle(sp.id)} onOpen={() => pick({ name: 'library', space: sp.id })} onMenu={onMenu && (() => onMenu(sp.id))}
      onNew={!flyout && onNew ? (el) => onNew(el, sp.id) : undefined} onUnpin={!flyout ? () => unpin(sp.id) : undefined} />
  )
  const tree = (sp: Space) => {
    const rows = [spaceRow(sp, true)]
    if (!flyout && open.includes(sp.id)) {
      // Mirrors the space page: everything directly in the space, in the page's order, no cap (Ihor Dec 8).
      // A folder opens one level deeper with what's inside it, again as on its page.
      rows.push(
        <Fold key={sp.id + '-fold'}><Guide x={19.5}>
          {spaceContents(sp.id).filter((it) => it.kind === 'folder').map((it) => {
            const fo = openFolders.includes(it.id)
            return [
              <FolderRow key={it.id} color={sp.color} name={it.title} right={folderCount(it)} active={active.sfolder === (it.slug?.startsWith('sf:') ? it.id : it.slug)} open={fo} onToggle={() => toggleFolder(it.id)} onClick={() => pick(folderRoute(it))} />,
              fo ? <Guide key={it.id + '-g'} x={37.5}><TreeItems list={folderContents(it)} depth={2} color={sp.color} pick={pick} /></Guide> : null,
            ]
          })}
          {/* Videos, guides and documents: documents open into their sub-documents, grouped where you grouped them (doc S6) */}
          <TreeItems list={spaceContents(sp.id).filter((it) => it.kind !== 'folder')} depth={1} color={sp.color} pick={pick} />
        </Guide></Fold>,
      )
    }
    return rows
  }
  return (
    <>
      {!flyout && (
        <Fold>
          <div className="h-5 mb-1 pl-[10px] flex items-center text-[12px] font-medium text-secondary shrink-0">
            <Lbl className="flex-1"><button onClick={() => go({ name: 'spaces' })} title="All spaces" className="hover:text-ink">Spaces</button></Lbl>
            <button onClick={onCreate} title="Create a space" aria-label="Create a space" className="nav-label size-6 rounded-[6px] flex items-center justify-center hover:bg-muted hover:text-ink"><Ic icon={Plus} size={14} /></button>
          </div>
        </Fold>
      )}
      {/* No spaces search in the sidebar (Ihor Dec 7); the field only lives in the flyout */}
      <div className={cx('flex flex-col', flyout && 'mt-2')}>
        {res ? (
          <>
            {res.spaces.length > 0 && <><Label>Spaces · {res.spacesTotal}</Label>{res.spaces.map((sp) => spaceRow(sp, false))}</>}
            {res.folders.length > 0 && <><Label>Folders · {res.foldersTotal}</Label>
              {res.folders.map(({ f, sp }) => <FolderRow key={f.id} flat color={sp.color} name={f.name} right={sp.name} active={active.sfolder === f.id} onClick={() => pick({ name: 'library', space: sp.id, sfolder: f.id })} />)}
              {res.more > 0 && <div className="h-8 px-3 flex items-center text-[13px] text-secondary">{res.more} more matches</div>}
            </>}
            {!res.spaces.length && !res.folders.length && <div className="px-3 py-3 text-[13px] text-secondary">No spaces or folders match “{filter}”.</div>}
          </>
        ) : (
          <>
            {/* One list, no Pinned/Recent headings (Ihor Dec 8): pinned spaces first, then recent */}
            {(flyout ? [...pins, ...recents] : shownSpaces).flatMap(tree)}
            {!flyout && <AllRow label="All spaces" count={spaces.filter((s) => s.id !== 'me').length} active={active.item === 'spaces'} onClick={() => go({ name: 'spaces' })} />}
          </>
        )}
      </div>
    </>
  )
}

/* Spaces shown in the sidebar and on the rail (Ihor Dec 15, Version B's logic): only the spaces you pinned
   (B's star), in pin order, at most 6 (Ihor Dec 15); the rest stay on the All spaces page. */
const SIDEBAR_FILES = 5
/* Free and Pro have no spaces, so Private gets the room: 12 recent files (Ihor Dec 15) */
const SIDEBAR_FILES_SOLO = 12
const SIDEBAR_SPACES = 6
function sidebarSpaces(): Space[] {
  const st = get()
  return st.pinnedSpaces.filter((id) => id !== 'me').map((id) => st.spaces.find((s) => s.id === id)).filter((s): s is Space => !!s && !s.archived).slice(0, SIDEBAR_SPACES)
}
const unpin = (id: string) => set((s) => ({ pinnedSpaces: s.pinnedSpaces.filter((x) => x !== id) }))

/* "All spaces 14" / "All private files 24": quiet last row of a section, count on the right */
function AllRow({ label, count, active, onClick }: { label: string; count: number; active?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx('h-7 mb-0.5 w-full pl-3 pr-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left shrink-0 transition-colors', active ? 'bg-muted font-medium text-ink' : 'text-secondary hover:bg-subtle hover:text-ink')}>
      <Lbl className="flex-1 truncate">{label}</Lbl>
      <Lbl className="text-[12px] text-secondary font-normal">{count}</Lbl>
    </button>
  )
}

/* ---------- Private (Ihor Dec 15, from Version B): your 5 most recent private files, then "All private files N" ---------- */
function PrivateSection({ active, onNew }: { active: NavActive; onNew: (el: HTMLElement) => void }) {
  useStore((s) => s.items)
  const route = useStore((s) => s.route)
  const mine = get().items.filter((i) => !i.trashed && !i.archived && i.kind !== 'folder' && i.folder !== '_states' && spaceOf(i) === 'me' && !i.folder)
  // Version B: your private folders come first (they unfold like a space), then your latest private files
  const folders = spaceContents('me').filter((i) => i.kind === 'folder')
  const [openF, setOpenF] = useState<string[]>([])
  const total = spaceTotal('me')
  const team = useTeam()
  return (
    <>
      <div className="h-5 mb-1 pl-[10px] flex items-center text-[12px] font-medium text-secondary shrink-0">
        <Lbl className="flex-1"><button onClick={() => go({ name: 'library', space: 'me' })} title="All private files" className="hover:text-ink">Private</button></Lbl>
        <button onClick={(e) => onNew(e.currentTarget)} title="Create in Private" aria-label="Create in Private" className="nav-label size-6 rounded-[6px] flex items-center justify-center hover:bg-muted hover:text-ink"><Ic icon={Plus} size={14} /></button>
      </div>
      {folders.map((f) => {
        const fo = openF.includes(f.id)
        return [
          <FolderRow key={f.id} top name={f.title} right={folderCount(f)} active={active.item === 'private' && active.sfolder === f.slug} open={fo}
            onToggle={() => setOpenF((o) => (fo ? o.filter((x) => x !== f.id) : [...o, f.id]))} onClick={() => go(folderRoute(f))} />,
          fo ? <Guide key={f.id + '-g'} x={19.5}>{folderContents(f).slice(0, 20).map((x) => <ItemRow key={f.id + x.id} it={x} depth={1} onClick={() => go({ name: 'watch', id: x.id })} />)}</Guide> : null,
        ]
      })}
      {mine.slice(0, team ? SIDEBAR_FILES : SIDEBAR_FILES_SOLO).map((it) => {
        const on = route.name === 'watch' && route.id === it.id
        return (
          <button key={it.id} onClick={() => go({ name: 'watch', id: it.id })} title={it.title}
            className={cx('h-7 mb-0.5 w-full pl-3 pr-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left shrink-0 transition-colors', on ? 'bg-muted font-medium' : KIND_HOVER[kindKey(it)])}>
            <KindIc it={it} className="shrink-0" />
            <Lbl className="flex-1 truncate">{it.title}</Lbl>
          </button>
        )
      })}
      <AllRow label="All private files" count={total} active={active.item === 'private' && !active.sfolder} onClick={() => go({ name: 'library', space: 'me' })} />
    </>
  )
}

/* ---------- Collapsed rail (Ihor Dec 15): the same 5 spaces as a tight tile column (28px pitch), then All spaces ---------- */
function RailSpaces({ active }: { active: NavActive }) {
  useStore((s) => s.spaces); useStore((s) => s.pinnedSpaces); useStore((s) => s.recentSpaces)
  return (
    <div className="flex flex-col shrink-0">
      <span className="h-px bg-divider mx-2 mb-1.5 shrink-0" />
      {sidebarSpaces().map((sp) => (
        <button key={sp.id} onClick={() => go({ name: 'library', space: sp.id })} title={sp.name} aria-label={sp.name} style={tintVars(sp.color)}
          className={cx('h-[26px] mb-0.5 w-full rounded-[8px] flex items-center justify-center shrink-0 transition-colors', active.space === sp.id ? 'bg-muted' : 'hover:bg-[var(--tint-strong)]')}>
          <Avatar person={spaceAvatar(sp)} size={20} />
        </button>
      ))}
      <span className="h-0.5 shrink-0" />
      <NavRow icon={LayoutGrid} label="All spaces" active={active.item === 'spaces'} onClick={() => go({ name: 'spaces' })} />
    </div>
  )
}

/* Section label. A: turns into a short divider in place (no vertical movement). B/C: folds away. */
function Label({ children }: { children: React.ReactNode }) {
  const { s } = useNav()
  const row = (
    <div className="relative h-6 pl-3 mt-1.5 flex items-center text-[12px] font-medium text-secondary shrink-0">
      <Lbl>{children}</Lbl>
      {s === 'a' && <span className="nav-rule absolute left-3 w-4 h-px bg-line-strong" />}
    </div>
  )
  return s === 'a' ? row : <Fold>{row}</Fold>
}

/* Avatar is the anchor (x = 10, centred in the rail); the caret lives on the right so nothing slides when labels go */
function SpaceRow({ sp, caret, open, active, menuOpen, onToggle, onOpen, onMenu, onNew, onUnpin }: { sp: Space; caret: boolean; open: boolean; active: boolean; menuOpen?: boolean; onToggle: () => void; onOpen: () => void; onMenu?: () => void; onNew?: (el: HTMLElement) => void; onUnpin?: () => void }) {
  const { c } = useNav()
  // Same 20px icon and 32px row in both widths: no layout shift when the sidebar collapses (Ihor Dec 8)
  return (
    <div data-space-row={sp.id} title={c ? sp.name : undefined} onClick={onOpen} style={tintVars(sp.color)}
      className={cx('nav-indent group w-full pr-1 rounded-[8px] flex items-center gap-2 text-[14px] shrink-0 cursor-pointer', 'h-7 mb-0.5 pl-[10px]', active ? 'bg-muted font-medium' : 'hover:bg-[var(--tint)]', menuOpen && !active && 'bg-[var(--tint)]')}>
      {/* The tile grows 20 → 32 with the collapse (size, radius and letter animate together) */}
      {/* Hover (open sidebar): the chevron takes the avatar's place and opens/closes the space (Ihor Dec 8) */}
      <span className="relative flex shrink-0">
        <Avatar person={spaceAvatar(sp)} size={20} className={cx('nav-tile', caret && !c && 'group-hover:invisible', caret && !c && open && 'invisible')} />
        {/* Open space (Ihor Dec 15): the letter turns into a chevron-down on the space's own tint, in the space's ink (Figma Space row State=Open 1466:3765) */}
        {caret && !c && open && (
          <button onClick={(e) => { e.stopPropagation(); onToggle() }} aria-label="Collapse space" title="Collapse"
            style={{ background: (avatarColors[sp.color] ?? avatarColors.grey)[0], color: (avatarColors[sp.color] ?? avatarColors.grey)[1] }}
            className="absolute inset-0 rounded-[5px] flex items-center justify-center hover:brightness-95">
            <Ic icon={ChevronDown} size={14} />
          </button>
        )}
        {caret && !c && !open && (
          <button onClick={(e) => { e.stopPropagation(); onToggle() }} aria-label={open ? 'Collapse space' : 'Expand space'} title={open ? 'Collapse' : 'Expand'}
            className={cx('absolute inset-0 rounded-[5px] items-center justify-center text-secondary hover:text-ink hidden group-hover:flex', active ? 'hover:bg-muted-hover' : 'hover:bg-[var(--tint-strong)]')}>
            <Ic icon={ChevronRight} size={14} className={cx('transition-transform duration-150', open && 'rotate-90')} />
          </button>
        )}
      </span>
      <Lbl className="flex-1 truncate">{sp.name}</Lbl>
      {visOf(sp) === 'private' && sp.id !== 'me' && <Lbl className={cx(!menuOpen && 'group-hover:hidden', menuOpen && 'hidden')}><Ic icon={Lock} size={12} className="text-secondary" /></Lbl>}
      {/* Hover actions (Version B): + creates in this space, ··· space menu, pin keeps it in the sidebar */}
      {onNew && (
        <button onClick={(e) => { e.stopPropagation(); onNew(e.currentTarget) }} aria-label={`Create in ${sp.name}`} title={`Create in ${sp.name}`}
          className={cx('size-6 rounded-[6px] items-center justify-center hidden group-hover:flex', active ? 'hover:bg-muted-hover' : 'hover:bg-[var(--tint-strong)]')}><Ic icon={Plus} size={14} /></button>
      )}
      {onMenu && (
        <button onClick={(e) => { e.stopPropagation(); onMenu() }} aria-label="Space menu" title="Space menu"
          className={cx('size-6 rounded-[6px] items-center justify-center', active ? 'hover:bg-muted-hover' : 'hover:bg-[var(--tint-strong)]', menuOpen ? cx('flex', active ? 'bg-muted-hover' : 'bg-[var(--tint-strong)]') : 'hidden group-hover:flex')}><Ic icon={MoreHorizontal} /></button>
      )}
      {onUnpin && (
        <button onClick={(e) => { e.stopPropagation(); onUnpin() }} aria-label="Unpin from sidebar" title="Unpin from sidebar"
          className={cx('size-6 rounded-[6px] items-center justify-center text-ink hidden group-hover:flex', active ? 'hover:bg-muted-hover' : 'hover:bg-[var(--tint-strong)]')}><Ic icon={Pin} size={14} /></button>
      )}
    </div>
  )
}

/* Folder rows: indented under their space. In A's rail they move to the icon column, drawn smaller and lighter. */
/* Rows inside an open space (folders, videos, articles) are 32px, 4px tighter than spaces (Ihor Dec 9) */
function FolderRow({ name, right, active, flat, top, open, onToggle, onClick, color }: { name: string; right: string | number; color?: string; active?: boolean; flat?: boolean; top?: boolean; open?: boolean; onToggle?: () => void; onClick: () => void }) {
  const { c } = useNav()
  const chev = !!onToggle && !c
  return (
    <div role="button" onClick={onClick} title={c ? name : undefined} style={tintVars(color)} className={cx('nav-indent group h-7 mb-0.5 w-full pr-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left shrink-0 cursor-pointer', flat || top ? 'pl-3' : c ? 'pl-[14px]' : 'pl-[30px]', active ? 'bg-muted font-medium' : 'hover:bg-[var(--tint)]')}>
      {/* Hover: the chevron takes the folder icon's place and opens the folder in the tree (same as spaces) */}
      <span className="relative flex shrink-0">
        <Ic icon={Folder} size={c ? 12 : 16} className={cx('shrink-0 transition-[width,height,color] duration-200', c && 'text-secondary', chev && 'group-hover:invisible')} />
        {chev && (
          <button onClick={(e) => { e.stopPropagation(); onToggle!() }} aria-label={open ? 'Collapse folder' : 'Expand folder'} title={open ? 'Collapse' : 'Expand'}
            className={cx('absolute -inset-0.5 rounded-[5px] items-center justify-center text-secondary hover:text-ink hidden group-hover:flex', active ? 'hover:bg-muted-hover' : 'hover:bg-[var(--tint-strong)]')}>
            <Ic icon={ChevronRight} size={14} className={cx('transition-transform duration-150', open && 'rotate-90')} />
          </button>
        )}
      </span>
      <Lbl className="flex-1 truncate">{name}</Lbl>
      <Lbl className="text-[12px] text-secondary font-normal truncate max-w-[80px]">{right}</Lbl>
    </div>
  )
}

/* ---------- Videos and articles directly in a space (sample: a stable slice of the library per space) ---------- */
/* Nested documents (doc S6, Ihor Dec 18): a document row opens into its sub-documents (two levels at most). Hover shows ···
   (Add sub-document, Create group, Move up/down, Merge into…, Copy link) and documents can be dragged: onto the top or
   bottom half of a row = before / after it, onto the middle of a document = inside it. Indent = 12 + 18 per level. */
type Pick = (r: Parameters<typeof go>[0]) => void
let dragging: string | null = null
const padFor = (depth: number) => 12 + 18 * depth
function TreeItems({ list, depth, color, pick }: { list: Item[]; depth: number; color?: string; pick: Pick }) {
  const groups = useStore((s) => s.docGroups)
  const { c } = useNav()
  const out: React.ReactNode[] = []
  const seen = new Set<string>()
  for (const it of list) {
    const g = !c && it.dgroup ? groups.find((x) => x.id === it.dgroup) : undefined
    if (g) {
      if (seen.has(g.id)) continue
      seen.add(g.id)
      out.push(<GroupBranch key={g.id} g={g} members={list.filter((x) => x.dgroup === g.id)} list={list} depth={depth} color={color} pick={pick} />)
    } else out.push(<DocBranch key={it.id} it={it} depth={depth} color={color} pick={pick} list={list} />)
  }
  return <>{out}</>
}
function DocBranch({ it, depth, color, pick, list }: { it: Item; depth: number; color?: string; pick: Pick; list: Item[] }) {
  const { c } = useNav()
  const items = useStore((s) => s.items)
  const routeId = useStore((s) => (s.route.name === 'watch' ? s.route.id : undefined))
  const kids = isDoc(it) ? childrenIn(items, it.id) : []
  const inside = !!routeId && descendantIds(items, it.id).includes(routeId)
  const [open, setOpen] = useState(inside)
  useEffect(() => { if (inside) setOpen(true) }, [inside])
  return (
    <>
      <ItemRow it={it} depth={depth} color={color} onClick={() => pick({ name: 'watch', id: it.id })} kids={!c && kids.length > 0} open={open} onToggle={() => setOpen(!open)} onExpand={() => setOpen(true)} list={list} />
      {!c && open && kids.length > 0 && <Guide x={19.5 + 18 * depth}>{kids.map((k) => <DocBranch key={k.id} it={k} depth={depth + 1} color={color} pick={pick} list={kids} />)}</Guide>}
    </>
  )
}
function GroupBranch({ g, members, list, depth, color, pick }: { g: DocGroup; members: Item[]; list: Item[]; depth: number; color?: string; pick: Pick }) {
  const [open, setOpen] = useState(true)
  const [renaming, setRenaming] = useState(() => g.name === 'New group' && Date.now() - Number(g.id.slice(2)) < 2000)
  const [menu, setMenu] = useState<DOMRect | null>(null)
  const [drop, setDrop] = useState(false)
  const toast = useToast()
  return (
    <>
      <div style={{ ...tintVars(color), paddingLeft: padFor(depth) - 2 }} onClick={() => !renaming && setOpen(!open)}
        onDragOver={(e) => { const id = dragging; if (id && id !== members[0]?.id && !get().items.find((i) => i.id === id)?.parent) { e.preventDefault(); setDrop(true) } }}
        onDragLeave={() => setDrop(false)}
        onDrop={(e) => { e.preventDefault(); setDrop(false); const id = dragging; if (id && members[0]) { const undo = placeDoc(id, members[members.length - 1].id, 'after'); if (undo) setDocGroup(id, g.id) } }}
        className={cx('nav-indent group h-7 mb-0.5 w-full pr-1 rounded-[8px] flex items-center gap-1.5 text-[12px] font-medium text-secondary shrink-0 cursor-pointer hover:bg-[var(--tint)]', drop && 'bg-[var(--tint-strong)]', menu && 'bg-[var(--tint)]')}>
        <span className="size-4 shrink-0 flex items-center justify-center"><Ic icon={ChevronRight} size={14} className={cx('transition-transform duration-150', open && 'rotate-90')} /></span>
        {renaming ? (
          <input autoFocus defaultValue={g.name} onClick={(e) => e.stopPropagation()} aria-label="Group name"
            onFocus={(e) => e.currentTarget.select()}
            onBlur={(e) => { renameGroup(g.id, e.currentTarget.value); setRenaming(false) }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setRenaming(false) }}
            className="flex-1 min-w-0 h-6 -ml-1 px-1 rounded-[5px] bg-white border border-rec text-[12px] text-ink outline-none focus-visible:outline-none" />
        ) : <Lbl className="flex-1 truncate">{g.name}</Lbl>}
        {!renaming && (
          <button onClick={(e) => { e.stopPropagation(); setMenu(e.currentTarget.getBoundingClientRect()) }} aria-label="Group menu" title="Group menu"
            className={cx('size-6 rounded-[6px] items-center justify-center text-ink hover:bg-[var(--tint-strong)]', menu ? 'flex bg-[var(--tint-strong)]' : 'hidden group-hover:flex')}><Ic icon={MoreHorizontal} /></button>
        )}
      </div>
      {menu && <TreeMenu at={menu} onClose={() => setMenu(null)} items={[
        { label: 'Rename', icon: Pencil, onClick: () => setRenaming(true) },
        { label: 'Ungroup', icon: Ungroup, onClick: () => { const undo = ungroup(g.id); toast({ text: `Ungrouped “${g.name}”`, icon: Ungroup, action: { label: 'Undo', onClick: undo } }) } },
      ]} />}
      {/* Members sit one level in, on the group's guide line, so what follows the group doesn't read as part of it */}
      {open && <Guide x={19.5 + 18 * depth}>{members.map((it) => <DocBranch key={it.id} it={it} depth={depth + 1} color={color} pick={pick} list={list} />)}</Guide>}
    </>
  )
}
/* Tree menus open beside the row, above the sidebar's scroll area */
function TreeMenu({ at, items, onClose }: { at: DOMRect; items: MenuItem[]; onClose: () => void }) {
  return createPortal(
    <div className="fixed inset-0 z-[60] pointer-events-none">
      <AnimatePresence><Menu className="pointer-events-auto" style={{ top: Math.min(at.top, window.innerHeight - 330), left: at.right + 6 }} width={220} onClose={onClose} items={items} /></AnimatePresence>
    </div>, document.getElementById('app-root') ?? document.body)
}
function ItemRow({ it, depth = 1, onClick, color, kids, open, onToggle, onExpand, list }: { it: Item; depth?: number; onClick: () => void; color?: string; kids?: boolean; open?: boolean; onToggle?: () => void; onExpand?: () => void; list?: Item[] }) {
  const { c } = useNav()
  const on = useStore((s) => s.route.name === 'watch' && s.route.id === it.id)
  const groups = useStore((s) => s.docGroups)
  const [menu, setMenu] = useState<DOMRect | null>(null)
  const [drop, setDrop] = useState<Place | null>(null)
  const toast = useToast()
  const doc = isDoc(it) && !c && !!list
  const mine = doc && !isSynced(it)
  const sib = doc ? siblingsOf(it, list) : []
  const at = sib.findIndex((x) => x.id === it.id)
  const spaceGroups = groups.filter((g) => g.space === spaceOf(it) && g.sfolder === it.sfolder && g.id !== it.dgroup)
  const menuItems: MenuItem[] = [
    ...(canAddSub(it) && mine ? [{ label: 'Add sub-document', icon: FilePlus2, onClick: () => { onExpand?.(); createSubDocument(it.id) } }] : []),
    ...(!it.parent && !it.dgroup ? [{ label: 'Create group', icon: Group, onClick: () => groupDoc(it.id) }] : []),
    ...(!it.parent ? spaceGroups.slice(0, 3).map((g) => ({ label: `Move to ${g.name}`, icon: Group, onClick: () => { const last = (list ?? []).filter((x) => x.dgroup === g.id).pop(); if (last) placeDoc(it.id, last.id, 'after'); setDocGroup(it.id, g.id) } })) : []),
    ...(it.dgroup ? [{ label: 'Remove from group', icon: Ungroup, onClick: () => setDocGroup(it.id, undefined) }] : []),
    { divider: true, label: '' },
    { label: 'Move up', icon: ArrowUp, disabled: at <= 0, onClick: () => nudgeDoc(it.id, -1, list) },
    { label: 'Move down', icon: ArrowDown, disabled: at < 0 || at >= sib.length - 1, onClick: () => nudgeDoc(it.id, 1, list) },
    ...(mine ? [{ label: 'Merge into…', icon: Merge, onClick: () => set({ mergeFor: it.id }) }] : []),
    { divider: true, label: '' },
    { label: 'Copy link', icon: Link2, onClick: () => { markShared(it.id); toast({ text: 'Link copied' }) } },
  ]
  const zone = (e: React.DragEvent): Place => {
    const r = e.currentTarget.getBoundingClientRect(), y = (e.clientY - r.top) / r.height
    return isDoc(it) && y > 0.3 && y < 0.7 ? 'inside' : y < 0.5 ? 'before' : 'after'
  }
  return (
    <div role="button" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === 'Enter') onClick() }} title={c ? it.title : undefined} style={{ ...tintVars(color), ...(!c ? { paddingLeft: padFor(depth) } : {}) }}
      draggable={doc && mine} onDragStart={(e) => { dragging = it.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', it.title) }} onDragEnd={() => { dragging = null }}
      onDragOver={(e) => { if (!list || !dragging || c) return; const z = zone(e); if (canPlace(dragging, it.id, z)) { e.preventDefault(); setDrop(z) } else setDrop(null) }}
      onDragLeave={() => setDrop(null)}
      onDrop={(e) => {
        e.preventDefault(); const z = zone(e), id = dragging; setDrop(null); dragging = null
        if (!id) return
        const moved = get().items.find((i) => i.id === id)
        const undo = placeDoc(id, it.id, z)
        if (undo && z === 'inside') onExpand?.()
        if (undo && z === 'inside') toast({ text: <>Moved “{moved?.title}” into <b className="font-semibold">{it.title}</b></>, icon: FileStack, action: { label: 'Undo', onClick: undo } })
      }}
      className={cx('nav-indent group relative h-7 mb-0.5 w-full pr-1 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left shrink-0 cursor-pointer', c && 'pl-[14px]', on ? 'bg-muted font-medium' : KIND_HOVER[kindKey(it)], drop === 'inside' && 'bg-[var(--tint-strong)]', menu && !on && 'bg-muted')}>
      {drop && drop !== 'inside' && <span aria-hidden className={cx('absolute right-1 h-0.5 rounded-full bg-rec pointer-events-none', drop === 'before' ? '-top-px' : '-bottom-0.5')} style={{ left: padFor(depth) - 4 }} />}
      <span className="relative flex shrink-0">
        <KindIc it={it} size={c ? 12 : 16} className={cx('shrink-0', kids && 'group-hover:invisible')} />
        {kids && (
          <button onClick={(e) => { e.stopPropagation(); onToggle?.() }} aria-label={open ? 'Hide sub-documents' : 'Show sub-documents'} title={open ? 'Collapse' : 'Expand'}
            className="absolute -inset-0.5 rounded-[5px] items-center justify-center text-secondary hover:text-ink hidden group-hover:flex hover:bg-[var(--tint-strong)]">
            <Ic icon={ChevronRight} size={14} className={cx('transition-transform duration-150', open && 'rotate-90')} />
          </button>
        )}
      </span>
      <Lbl className="flex-1 truncate">{it.title}</Lbl>
      <Lbl className={cx('pr-1 text-[12px] text-secondary font-normal font-mono tnum', doc && (menu ? 'hidden' : 'group-hover:hidden'))}>{it.kind === 'article' ? `${it.readTime}m` : fmt(it.duration)}</Lbl>
      {doc && (
        <button onClick={(e) => { e.stopPropagation(); setMenu(e.currentTarget.getBoundingClientRect()) }} aria-label="Document menu" title="Document menu"
          className={cx('size-6 rounded-[6px] items-center justify-center text-ink', on ? 'hover:bg-muted-hover' : 'hover:bg-[var(--tint-strong)]', menu ? 'flex bg-[var(--tint-strong)]' : 'hidden group-hover:flex')}><Ic icon={MoreHorizontal} /></button>
      )}
      {menu && <TreeMenu at={menu} onClose={() => setMenu(null)} items={menuItems} />}
    </div>
  )
}

/* ---------- Global items ---------- */
const NAV_ITEMS: { id: NavItemId; label: string; icon?: LucideIcon; go: () => void }[] = [
  /* Home replaces My drafts on top (Ihor Dec 15, Figma "Sidebar · Spaces + Private" 1456:31851); private files have their own section */
  { id: 'home', label: 'Home', icon: House, go: () => go({ name: 'home' }) },
  { id: 'library', label: 'Library', icon: Folder, go: () => go({ name: 'library' }) },
  /* Drafts (Ihor Dec 18, doc S4): all unpublished documents in one place */
  { id: 'drafts', label: 'Drafts', icon: FilePen, go: () => go({ name: 'drafts' }) },
  { id: 'shared', label: 'Shared', icon: Users, go: () => go({ name: 'library', view: 'shared' }) },
  { id: 'trash', label: 'Trash', icon: Trash2, go: () => go({ name: 'library', view: 'trash' }) },
]
/* ---------- Search or ask palette (⌘K). No open/close animation: it is a keyboard surface used many times a day ---------- */
function AskPalette({ video, onClose }: { video?: Item; onClose: () => void }) {
  return <SearchPalette video={video} onClose={onClose} />
}

/* ---------- Popover shell ---------- */
function Pop({ children, className, style, width, onClose, origin = 'bottom left' }: { children: React.ReactNode; className?: string; style?: React.CSSProperties; width: number; onClose: () => void; origin?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.98, transition: T.exit }} transition={T.pop}
      className={cx('absolute z-50 bg-white rounded-[14px] shadow-popup border border-line max-h-[calc(100%-24px)] overflow-y-auto thin-scroll', className)}
      style={{ width, transformOrigin: origin, ...style }}>
      {children}
    </motion.div>
  )
}

/* ---------- Account menu (G01 / G02): settings live behind the account row ---------- */
function AccountMenu({ close }: { close: () => void }) {
  const toast = useToast()
  const company = useCurrentCompany()
  const n = useStore(() => usageOf().recordings)
  const plan = useStore((s) => s.plan)
  const row = (label: string, icon: LucideIcon, fn: () => void, extra?: React.ReactNode) => (
    <button onClick={() => { fn(); close() }} className="w-full h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-[14px] font-medium hover:bg-muted text-left">
      <Ic icon={icon} /><span className="flex-1">{label}</span>{extra}
    </button>
  )
  return (
    <div className="p-1.5">
      <div className="flex items-center gap-2.5 p-2">
        <Avatar person={me} size={32} />
        <div className="min-w-0"><div data-tip={me.name} className="text-[14px] font-medium truncate">{me.name}</div><div className="text-[12px] text-secondary truncate">{company.role} at {company.name}</div></div>
      </div>
      <div className="h-px bg-line my-1 mx-1" />
      {/* W2 (Ihor Dec 18): companies right under you */}
      <CompanyList close={close} />
      {row('Create company', Plus, openCreateCompany)}
      <div className="h-px bg-line my-1 mx-1" />
      {/* Version B plans: Free shows usage + Upgrade to Pro; Pro offers Team; Team offers Enterprise */}
      <div className="px-2 py-2.5">
        <div className="flex items-center text-[13px]"><span className="flex-1 font-medium">{PLAN_LABELS[plan]} plan</span>{plan === 'free' && <span className="text-[12px] text-secondary">{n} of {PLAN_LIMITS.free.recordings} videos</span>}</div>
        {plan === 'free' && <div className="h-1.5 rounded-full bg-muted mt-2 overflow-hidden"><div className="h-full rounded-full bg-rec-bright" style={{ width: `${Math.min(100, (n / 25) * 100)}%` }} /></div>}
        {plan !== 'enterprise' && <Btn kind={plan === 'free' ? 'primary' : 'secondary'} size="sm" icon={Sparkles} className="w-full mt-3" onClick={() => { openUpgrade(plan === 'free' ? 'recordings' : plan === 'pro' ? 'spaces' : 'branding'); close() }}>Upgrade to {plan === 'free' ? 'Pro' : plan === 'pro' ? 'Team' : 'Enterprise'}</Btn>}
      </div>
      <div className="h-px bg-line my-1 mx-1" />
      {row('Settings', Settings, () => go({ name: 'settings', tab: 'profile' }))}
      {/* Version B account menu: Plan and billing, Integrations */}
      {row('Plan and billing', CreditCard, () => go({ name: 'settings', tab: 'plan' }))}
      {row('Integrations', Blocks, () => go({ name: 'settings', tab: 'integrations' }))}
      {row('Invite teammates', UserPlus, () => go({ name: 'settings', tab: 'members' }))}
      {row('Keyboard shortcuts', Command, () => toast({ text: '⌘\\ sidebar · ⌥ ⇧ S record' }), <Kbd>?</Kbd>)}
      {row('Help and feedback', HelpCircle, () => toast({ text: 'Help centre opens in a new tab' }))}
      {row('What’s new', Sparkles, () => toast({ text: 'Spaces are here. Pin the ones you use.' }))}
      <div className="h-px bg-line my-1 mx-1" />
      {row('Log out', LogOut, () => toast({ text: 'Logged out (prototype)' }))}
    </div>
  )
}

/* ---------- Notifications sheet (N6, Ihor Dec 11; called Inbox Dec 15–22) ----------
   N3's sheet from the right edge over a dimmed page + N2's plain list grouped by day.
   Rows: 20 side padding, 32 avatar, names + object in Medium ink, verb in grey, meta under the title,
   quote as a 2px rule (2 lines max), unread = 6px coral dot in the gutter, thumbnail only for shared / ready. */
const DAYS = ['Today', 'Yesterday', 'Earlier'] as const
type NotifTab = 'all' | 'mention' | 'request'
function NotificationsSheet({ close }: { close: () => void }) {
  const notifs = useStore((s) => s.notifs)
  const [tab, setTab] = useState<NotifTab>('all')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [replyTo, setReplyTo] = useState<string | null>(null)
  useKey((e) => { if (e.key === 'Escape') { if (replyTo) setReplyTo(null); else close() } })
  const readAll = () => set((s) => ({ notifs: s.notifs.map((n) => ({ ...n, unread: false })) }))
  let list = notifs.filter((n) => tab === 'all' || n.kind === tab || (tab === 'request' && n.kind === 'agent'))
  if (unreadOnly) list = list.filter((n) => n.unread)
  const groups: [string, Notif[]][] = tab === 'request'
    ? [['Waiting for you', list.filter((n) => n.state === 'pending')], ['Answered', list.filter((n) => n.state !== 'pending')]]
    : DAYS.map((d) => [d, list.filter((n) => n.day === d)])
  const shown = groups.filter(([, l]) => l.length)
  const open = (n: Notif) => {
    set((s) => ({ notifs: s.notifs.map((x) => (x.id === n.id ? { ...x, unread: false } : x)) }))
    if (n.to) { go({ name: 'watch', id: n.to }); close() }
  }
  return createPortal(
    <div className="absolute inset-0 z-[60]">
      <motion.div className="absolute inset-0 bg-[#19181873]" onClick={close}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: T.exit }} transition={T.ui} />
      <motion.aside role="dialog" aria-label="Notifications"
        initial={{ x: 32, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 32, opacity: 0, transition: T.exit }} transition={T.ui}
        className="absolute inset-y-0 right-0 w-[440px] max-w-full bg-white shadow-popup flex flex-col">
        <div className="h-16 shrink-0 flex items-center gap-0.5 pl-5 pr-3.5">
          <h2 className="flex-1 text-[18px] leading-6 font-semibold tracking-[-0.5px]">Notifications</h2>
          <IconBtn icon={CheckCheck} label="Mark all as read" onClick={readAll} />
          <IconBtn icon={Settings} label="Notification settings" onClick={() => { go({ name: 'settings', tab: 'notifications' }); close() }} />
          <span className="w-px h-4 bg-line mx-1.5" />
          <IconBtn icon={X} label="Close" onClick={close} />
        </div>
        <div className="shrink-0 flex items-center px-5 border-b border-divider">
          <Tabs line={false} className="flex-1" items={[['all', 'All'], ['mention', 'Mentions'], ['request', 'Requests']] as const} value={tab} onChange={(k) => { setTab(k); setReplyTo(null) }} />
          <label className="flex items-center gap-2 pb-1 cursor-pointer select-none">
            <span className="text-[12px] font-medium text-secondary">Unread only</span>
            <Toggle on={unreadOnly} onChange={setUnreadOnly} />
          </label>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto thin-scroll pb-6">
          {/* Ihor Dec 21 (empty states D8): nothing here yet = an example of what lands here; "Unread only" with nothing unread is a
              filter that found nothing, so it gets the icon tile */}
          {shown.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center pb-20">
              {unreadOnly && notifs.length > 0 ? (
                <EmptyNote icon={CheckCheck} title="Nothing unread" text={tab === 'mention' ? 'You’ve read every mention.' : tab === 'request' ? 'You’ve seen every request.' : 'You’ve read all your notifications.'}>
                  <Btn size="sm" onClick={() => setUnreadOnly(false)}>Show read notifications</Btn>
                </EmptyNote>
              ) : (
                <EmptyNote example={tab === 'request' ? 'request' : 'mention'} title={tab === 'mention' ? 'No mentions yet' : tab === 'request' ? 'No requests' : 'No notifications yet'}
                  text={tab === 'mention' ? 'When someone @mentions you in a comment, it shows up here.' : tab === 'request' ? 'Requests to join spaces you manage show up here.' : 'Comments on your videos, mentions and requests to join your spaces show up here.'} />
              )}
            </div>
          )}
          {shown.map(([label, l], gi) => (
            <div key={label}>
              <div className={cx('px-5 pb-0.5 text-[12px] font-medium text-secondary', gi === 0 ? 'pt-4' : 'pt-5')}>{label}</div>
              {l.map((n) => <NotifRow key={n.id} n={n} onOpen={() => open(n)} replying={replyTo === n.id} onReply={() => setReplyTo(replyTo === n.id ? null : n.id)} onReplied={() => setReplyTo(null)} />)}
            </div>
          ))}
        </div>
      </motion.aside>
    </div>,
    document.getElementById('app-root') ?? document.body)
}

function NotifRow({ n, onOpen, replying, onReply, onReplied }: { n: Notif; onOpen: () => void; replying: boolean; onReply: () => void; onReplied: () => void }) {
  const p = n.who ? people[n.who] : undefined
  const item = useStore((s) => (n.to ? s.items.find((i) => i.id === n.to) : undefined))
  const sp = useStore((s) => (n.space ? s.spaces.find((x) => x.id === n.space) : undefined))
  const thumb = (n.kind === 'share' || n.kind === 'ready') && item ? thumbFor(item) : undefined
  const canReply = n.kind === 'comment' || n.kind === 'mention'
  const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn() }
  const decide = (state: 'approved' | 'declined') => set((s) => ({
    notifs: s.notifs.map((x) => (x.id === n.id ? { ...x, state, unread: false } : x)),
    spaces: state === 'approved' ? s.spaces.map((x) => (x.id === n.space ? { ...x, members: x.members + 1 } : x)) : s.spaces,
  }))
  const status = n.kind === 'request' && n.state !== 'pending' ? (n.state === 'approved' ? 'Approved as Can view · ' : 'Declined · ')
    : n.kind === 'agent' && n.state !== 'pending' ? (n.state === 'approved' ? 'Approved · ' : 'Discarded · ') : ''
  return (
    <>
      <div onClick={onOpen} className={cx('group relative flex items-start gap-3 px-5 py-3.5 transition-colors duration-150', (n.to || n.kind === 'request') && 'cursor-pointer hover:bg-subtle')}>
        {n.unread && <span className="absolute left-[7px] top-[27px] size-1.5 rounded-full bg-rec-bright" />}
        {n.kind === 'agent' ? <AgentTile size={32} /> : p ? <Avatar person={p} size={32} /> : <span className="size-8 rounded-full bg-muted flex items-center justify-center shrink-0 text-ink"><Ic icon={Check} /></span>}
        <div className="flex-1 min-w-0">
          <div className="text-[13px] leading-[19px] text-secondary">
            {p && <><span className="font-medium text-ink">{p.name}</span> {n.verb} </>}
            {n.kind === 'agent' && <><span className="font-medium text-ink">{item?.agentRec?.by ?? 'An AI agent'}</span> {n.verb} </>}
            <span className="font-medium text-ink">{n.obj}</span>{n.tail}
          </div>
          {n.sub && !(n.kind === 'agent' && n.state !== 'pending') && <div className="text-[13px] leading-[19px] text-secondary">{n.sub}</div>}
          <div className="mt-0.5 flex items-center gap-2 text-[12px] leading-4 text-secondary">
            <span className="truncate">{status}{n.where} · {n.when}</span>
            {canReply && <button onClick={stop(onReply)} className={cx('font-medium text-rec hover:text-rec-hover transition-opacity duration-150', replying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100')}>Reply</button>}
          </div>
          {n.quote && <div className="mt-2 pl-2.5 border-l-2 border-line-strong text-[13px] leading-[19px] text-ink line-clamp-2">{n.quote}</div>}
          {n.replied && <div className="mt-2 text-[12px] leading-4 text-secondary">You replied: <span className="text-ink">{n.replied}</span></div>}
          {n.kind === 'agent' && n.state === 'pending' && agentPending(item) && (
            <div className="flex gap-2 mt-3">
              <Btn size="sm" kind="primary" onClick={stop(() => { onOpen(); openAgentApprove(n.to!) })}>Approve</Btn>
              <Btn size="sm" onClick={stop(onOpen)}>Review</Btn>
            </div>
          )}
          {n.kind === 'request' && n.state === 'pending' && (
            <div className="flex gap-2 mt-3" title={sp ? `Adds ${p?.name.split(' ')[0]} to ${sp.name} with Can view` : undefined}>
              <Btn size="sm" kind="primary" onClick={stop(() => decide('approved'))}>Approve</Btn>
              <Btn size="sm" onClick={stop(() => decide('declined'))}>Decline</Btn>
            </div>
          )}
        </div>
        {thumb && <img src={thumb} alt="" className="w-14 h-8 rounded-[4px] object-cover object-top border border-line shrink-0" />}
      </div>
      {replying && <NotifReply n={n} onDone={onReplied} />}
    </>
  )
}

function NotifReply({ n, onDone }: { n: Notif; onDone: () => void }) {
  const [text, setText] = useState('')
  const send = () => {
    const t = text.trim(); if (!t) return
    set((s) => ({ notifs: s.notifs.map((x) => (x.id === n.id ? { ...x, replied: t, unread: false } : x)) }))
    onDone()
  }
  return (
    <div className="pl-16 pr-5 pb-4 -mt-1">
      <div className="flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-[8px] border border-line-strong bg-canvas focus-within:border-rec-bright transition-colors">
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={`Reply to ${n.who ? people[n.who].name.split(' ')[0] : ''}…`}
          onKeyDown={(e) => { if (e.key === 'Enter') send(); if (e.key === 'Escape') { e.stopPropagation(); onDone() } }}
          className="flex-1 min-w-0 bg-transparent outline-none text-[13px] placeholder:text-disabled" />
        <button aria-label="Send" onClick={send} disabled={!text.trim()}
          className={cx('press size-7 rounded-[6px] flex items-center justify-center shrink-0 transition-colors', text.trim() ? 'bg-rec text-white hover:bg-rec-hover' : 'bg-muted text-disabled')}>
          <Ic icon={ArrowUp} />
        </button>
      </div>
      <div className="mt-1.5 text-[12px] leading-4 text-secondary">Posts as a reply on the video at {n.at ?? '0:00'} · Esc to cancel</div>
    </div>
  )
}

/* ---------- Space menu (G07 → M15) ---------- */
function SpaceMenu({ id, top, left, onClose, openSettings }: { id: string; top: number; left: number; onClose: () => void; openSettings: () => void }) {
  const items = useSpaceMenu(id, openSettings)
  return <Menu style={{ top, left }} width={240} onClose={onClose} items={items} />
}
export function useSpaceMenu(id: string, openSettings: () => void): MenuItem[] {
  const toast = useToast()
  const pinned = useStore((s) => s.pinnedSpaces.includes(id))
  const sp = useStore((s) => s.spaces.find((x) => x.id === id))
  const showArchived = useStore((s) => s.showArchived)
  if (!sp) return []
  const hide = () => {
    const prev = { pinnedSpaces: get().pinnedSpaces, recentSpaces: get().recentSpaces }
    set((s) => ({ pinnedSpaces: s.pinnedSpaces.filter((x) => x !== id), recentSpaces: s.recentSpaces.filter((x) => x !== id) }))
    return () => set(prev)
  }
  const personal = id === 'me'
  const manage = canManage(sp)
  const leave = () => {
    const undo = hide()
    const before = { access: sp.access, role: sp.role }
    set((s) => ({ spaces: s.spaces.map((x) => (x.id === id ? { ...x, access: visOf(x) === 'private' ? 'private' : 'open', role: undefined } : x)) }))
    toast({ text: `You left ${sp.name}`, action: { label: 'Undo', onClick: () => { undo(); set((s) => ({ spaces: s.spaces.map((x) => (x.id === id ? { ...x, ...before } : x)) })) } } })
  }
  return [
    { label: 'Space settings', icon: Settings, onClick: openSettings },
    ...(!personal ? [{ label: 'Invite people', icon: UserPlus, onClick: () => toast({ text: `Invite link to ${sp.name} copied` }) }] : []),
    { label: 'New folder', icon: FolderPlus, onClick: () => openNewFolder(id) },
    ...(!personal && manage ? [{ label: 'Connect a source', icon: Plug, onClick: () => { openSettingsOn('sources'); openSettings() } }] : []),
    { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) },
    /* Archive (doc S7, Ihor Dec 21): Show archived lives in the space ··· menu (like the old workspace menu), not as a switch on the page */
    ...(!personal ? [{ label: 'Show archived', icon: Archive, checked: showArchived, onClick: () => { const on = !showArchived; set({ showArchived: on }); const r = get().route; if (on && !(r.name === 'library' && r.space === id)) go({ name: 'library', space: id }) } }] : []),
    pinned
      ? { label: 'Unpin', icon: PinOff, onClick: () => set((s) => ({ pinnedSpaces: s.pinnedSpaces.filter((x) => x !== id), recentSpaces: [id, ...s.recentSpaces.filter((x) => x !== id)] })) }
      : { label: 'Pin to top', icon: Pin, onClick: () => set((s) => ({ pinnedSpaces: [...s.pinnedSpaces, id], recentSpaces: s.recentSpaces.filter((x) => x !== id) })) },
    ...(personal ? [] : [
      { divider: true, label: '' },
      { label: 'Hide from sidebar', icon: EyeOff, onClick: () => { const undo = hide(); toast({ text: `${sp.name} hidden. Find it under All spaces.`, icon: EyeOff, action: { label: 'Undo', onClick: undo } }) } },
      ...(sp.role !== 'owner' ? [{ label: 'Leave space', icon: LogOut, onClick: leave }] : []),
      ...(manage ? [
        { label: 'Archive space', icon: Archive, onClick: () => confirmSpace('archive', id) },
        { label: 'Delete space', icon: Trash2, danger: true, onClick: () => confirmSpace('delete', id) },
      ] : []),
    ]),
  ]
}

/* ---------- Dialog parts ---------- */
export function Field({ label, value, onChange, placeholder, autoFocus }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-medium mb-1.5">{label}</span>
      <input autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright focus:ring-1 focus:ring-rec-bright text-[14px]" />
    </label>
  )
}

const SWATCHES = ['blue', 'teal', 'amber', 'purple', 'pink', 'green', 'coral']

/* ---------- Create a space (G06 → M07: three visibility levels) ---------- */
export function CreateSpaceDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (sp: Space) => void }) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [color, setColor] = useState('teal')
  const [vis, setVis] = useState<Visibility>('org')
  const [members, setMembers] = useState('')
  const toast = useToast()
  useLayoutEffect(() => { if (open) { setName(''); setDesc(''); setColor('teal'); setVis('org'); setMembers('') } }, [open])
  const create = () => {
    const n = name.trim() || 'Untitled space'
    // A new space starts empty: no sample folders or videos. You're its owner, whatever its visibility.
    const sp: Space = { id: 'n' + Date.now(), name: n, color, letter: n[0].toUpperCase(), count: 0, desc: desc.trim(), access: 'joined', vis, role: 'owner', createdBy: 'marta', created: NOW, activity: NOW, members: 1 + members.split(',').filter((x) => x.trim()).length, folderCount: 0 }
    set((s) => ({ spaces: [sp, ...s.spaces], pinnedSpaces: [...s.pinnedSpaces, sp.id] }))
    if (onCreated) onCreated(sp)
    else { go({ name: 'library', space: sp.id }); toast({ text: `Space “${n}” created and pinned` }) }
    onClose()
  }
  return createPortal(
    <Dialog open={open} onClose={onClose} width={520}>
      <div className="flex items-center"><span className="flex-1 text-[18px] font-semibold">Create a space</span><button onClick={onClose} aria-label="Close" className="size-8 rounded-[8px] flex items-center justify-center hover:bg-muted"><Ic icon={X} /></button></div>
      <div className="flex flex-col gap-4 mt-4">
        <Field label="Name" value={name} onChange={setName} placeholder="Customer success" autoFocus />
        <div>
          <span className="block text-[13px] font-medium mb-1.5">Colour</span>
          <div className="flex gap-2">{SWATCHES.map((c) => (
            <button key={c} onClick={() => setColor(c)} aria-label={c} className={cx('rounded-[10px] p-0.5 ring-offset-1', color === c ? 'ring-2 ring-rec-bright' : '')}>
              <Avatar person={{ initials: (name.trim() || 'C')[0].toUpperCase(), color: c }} size={32} />
            </button>
          ))}</div>
        </div>
        <Field label="Description" value={desc} onChange={setDesc} placeholder="What goes in this space?" />
        <VisibilityOptions value={vis} onChange={setVis} />
        <Field label="Add members" value={members} onChange={setMembers} placeholder="Names or emails, separated by commas" />
      </div>
      <div className="flex justify-end gap-2 mt-6"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={create}>{onCreated ? 'Create and move' : 'Create space'}</Btn></div>
    </Dialog>, document.getElementById('app-root') ?? document.body)
}

/* ---------- Space settings (G08 → M08 General, M09 Members, M16 Notifications) ---------- */
type MemberRow = { key: string; person?: Person; group?: UserGroup; email: string; role: SpaceRole; invited?: boolean }
const NOTIF_ROWS = [
  ['uploads', 'New videos', 'When someone adds a video, guide or document'],
  ['comments', 'Comments', 'On videos and guides in this space'],
  ['requests', 'Access requests', 'When someone asks to join'],
  ['digest', 'Weekly digest', 'A summary of what changed, every Monday'],
] as const
/* Space ··· › Connect a source opens the settings on the Sources tab (doc S11) */
let nextSettingsTab: 'general' | 'members' | 'notifications' | 'sources' | null = null
export const openSettingsOn = (tab: 'general' | 'members' | 'notifications' | 'sources') => { nextSettingsTab = tab }
export function SpaceSettingsDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const sp = useStore((s) => s.spaces.find((x) => x.id === id))
  const [tab, setTab] = useState<'general' | 'members' | 'notifications' | 'sources'>('general')
  const [flow, setFlow] = useState<SourceFlow | null>(null)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [vis, setVis] = useState<Visibility>('org')
  const [appr, setAppr] = useState(false)
  const [keepLong, setKeepLong] = useState(false)
  const wsRetention = useStore((s) => s.retention)
  const [nt, setNt] = useState({ uploads: true, comments: true, requests: true, digest: false })
  const [rows, setRows] = useState<MemberRow[]>([])
  const [invite, setInvite] = useState('')
  const [inviteRole, setInviteRole] = useState<Exclude<SpaceRole, 'owner'>>('edit')
  const toast = useToast()
  const GROUPS = useStore((s) => s.groups)
  useLayoutEffect(() => {
    if (!sp) return
    const gs = get().groups
    setTab(nextSettingsTab ?? 'general'); nextSettingsTab = null; setFlow(null); setName(sp.name); setDesc(sp.desc); setVis(visOf(sp)); setAppr(!!sp.approvals); setKeepLong(!!sp.keepLong); setInvite('')
    const owner = people[sp.createdBy ?? 'marta'] ?? me
    const others = Object.values(people).filter((p) => p.id !== owner.id).slice(0, Math.max(0, Math.min(7, sp.members - 1)))
    const roles: SpaceRole[] = ['admin', 'edit', 'edit', 'view', 'edit', 'view', 'edit']
    setRows([
      ...(get().spaceGroups[sp.id] ?? []).map(([gid, role]) => ({ gid, role, group: gs.find((g) => g.id === gid) })).filter((x) => x.group).map(({ group, role }) => ({ key: group!.id, group, email: '', role })),
      { key: owner.id, person: owner, email: owner.email, role: 'owner' as SpaceRole }, ...others.map((p, i) => ({ key: p.id, person: p, email: p.email, role: p.id === 'marta' && sp.role ? sp.role : roles[i] })),
    ])
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    if (!sp) return
    set((s) => ({ spaces: s.spaces.map((x) => (x.id === sp.id ? { ...x, name: name.trim() || x.name, letter: (name.trim() || x.name)[0].toUpperCase(), desc, vis, approvals: appr, keepLong } : x)) }))
    toast({ text: 'Space settings saved' }); onClose()
  }
  /* Doc S18: a space's groups are shared data (Settings › Groups shows them too), so group changes save right away */
  const setRowsSync = (next: MemberRow[]) => {
    setRows(next)
    if (sp) set((s) => ({ spaceGroups: { ...s.spaceGroups, [sp.id]: next.filter((r) => r.group).map((r) => [r.group!.id, r.role] as [string, SpaceRole]) } }))
  }
  const bump = (d: number) => sp && set((s) => ({ spaces: s.spaces.map((x) => (x.id === sp.id ? { ...x, members: Math.max(1, x.members + d) } : x)) }))
  const add = (val?: string) => {
    const v = (val ?? invite).trim()
    if (!v) return
    const g = GROUPS.find((x) => x.name.toLowerCase().startsWith(v.toLowerCase()))
    if (g) { addGroup(g); return }
    const p = Object.values(people).find((x) => x.name.toLowerCase().startsWith(v.toLowerCase()) || x.email === v)
    if (p && rows.some((r) => r.key === p.id)) { toast({ text: `${p.name} is already in this space` }); return }
    const email = p?.email ?? (v.includes('@') ? v : `${v.toLowerCase().replace(/\s+/g, '.')}@acme.com`)
    setRows([...rows, { key: p?.id ?? email, person: p, email, role: inviteRole, invited: true }]); bump(1)
    setInvite(''); toast({ text: `Invite sent to ${p?.name ?? email}` })
  }
  const addGroup = (g: UserGroup) => {
    if (rows.some((r) => r.key === g.id)) { toast({ text: `${g.name} is already in this space` }); return }
    const gi = rows.findIndex((r) => !r.group)
    setRowsSync([...rows.slice(0, gi < 0 ? rows.length : gi), { key: g.id, group: g, email: '', role: inviteRole }, ...rows.slice(gi < 0 ? rows.length : gi)])
    setInvite(''); toast({ text: `${g.name} added. Its ${groupSize(g)} people can ${inviteRole === 'view' ? 'view' : inviteRole === 'edit' ? 'edit' : 'manage'} ${sp?.name}` })
  }
  /* Suggestions while typing: groups first, then people not in the space yet */
  const q = invite.trim().toLowerCase()
  const sugg = q ? [
    ...GROUPS.filter((g) => g.name.toLowerCase().includes(q) && !rows.some((r) => r.key === g.id)).map((g) => ({ key: g.id, g })),
    ...Object.values(people).filter((p) => (p.name.toLowerCase().includes(q) || p.email.includes(q)) && !rows.some((r) => r.key === p.id)).map((p) => ({ key: p.id, p })),
  ].slice(0, 6) as { key: string; g?: UserGroup; p?: Person }[] : []
  const viaGroup = (pid: string) => rows.filter((r) => r.group?.people.includes(pid))
  const remove = (k: string) => { const r = rows.find((x) => x.key === k); setRowsSync(rows.filter((x) => x.key !== k)); if (!r?.group) bump(-1); toast({ text: `${r?.group?.name ?? r?.person?.name ?? r?.email} removed from ${sp?.name}` }) }
  const manage = !!sp && canManage(sp)
  const creator = sp && (people[sp.createdBy ?? 'marta'] ?? me)
  return createPortal(
    <Dialog open={!!sp} onClose={onClose} width={560}>
      {sp && flow && <SourceFlowView space={sp.id} flow={flow} onFlow={setFlow} onBack={() => setFlow(null)} />}
      {sp && !flow && <>
        <div className="flex items-center gap-2.5"><Avatar person={spaceAvatar(sp)} size={32} /><span data-tip={sp.name} className="flex-1 text-[18px] font-semibold truncate">{sp.name}</span><button onClick={onClose} aria-label="Close" className="size-8 rounded-[8px] flex items-center justify-center hover:bg-muted"><Ic icon={X} /></button></div>
        <Tabs className="mt-4" items={[['general', 'General'], ['members', 'Members'], ['notifications', 'Notifications'], ...(manage && sp.id !== 'me' ? [['sources', 'Sources'] as const] : [])] as const} value={tab} onChange={setTab} />
        <div className="mt-4 min-h-[300px]">
          {tab === 'general' && <div className="flex flex-col gap-4">
            <Field label="Name" value={name} onChange={setName} />
            <Field label="Description" value={desc} onChange={setDesc} />
            {sp.id !== 'me' && <VisibilityOptions value={vis} onChange={setVis} />}
            {/* Version B approvals: documents wait for an admin before the space sees them */}
            {sp.id !== 'me' && (
              <label className="flex items-center gap-3">
                <span className="flex-1"><span className="block text-[14px] font-medium">Approvals</span><span className="block text-[13px] text-secondary mt-0.5">New documents need an admin’s approval before everyone in the space can see them</span></span>
                <Toggle on={appr} onChange={manage ? setAppr : undefined} disabled={!manage} />
              </label>
            )}
            {/* Doc S12: per-space retention default. Overrides Settings › Retention for this space's videos */}
            {sp.id !== 'me' && (
              <label className="flex items-center gap-3">
                <span className="flex-1"><span className="block text-[14px] font-medium">Keep videos for the long term</span><span className="block text-[13px] text-secondary mt-0.5">{wsRetention === 'forever' ? 'Acme keeps recordings forever, so nothing here expires' : `Videos in this space never expire. Elsewhere Acme keeps them for ${RETENTION.find((r) => r[0] === wsRetention)![1].toLowerCase()}`}</span></span>
                <Toggle on={keepLong || wsRetention === 'forever'} onChange={manage && wsRetention !== 'forever' ? setKeepLong : undefined} disabled={!manage || wsRetention === 'forever'} />
              </label>
            )}
            {creator && sp.created && <div className="text-[12px] text-secondary">Created by {creator.id === 'marta' ? 'you' : creator.name} on {fmtDate(sp.created)}</div>}
          </div>}
          {tab === 'members' && <div>
            {manage && <div className="flex gap-2">
              <div className="relative flex-1 min-w-0 flex">
              <label className="flex-1 h-10 rounded-[8px] border border-line-strong px-3 flex items-center gap-2 focus-within:border-rec-bright focus-within:ring-1 focus-within:ring-rec-bright">
                <Ic icon={UserPlus} className="text-secondary" />
                <input value={invite} onChange={(e) => setInvite(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="Add people, groups or emails" className="flex-1 min-w-0 outline-none text-[14px] placeholder:text-secondary" />
              </label>
              {sugg.length > 0 && (
                <div className="absolute left-0 right-0 top-11 z-20 rounded-[10px] border border-line bg-white p-1 shadow-[0_8px_24px_rgba(25,24,24,0.12)]">
                  {sugg.map((x) => (
                    <button key={x.key} onClick={() => (x.g ? addGroup(x.g) : add(x.p!.email))}
                      className="w-full flex items-center gap-2.5 h-11 px-2 rounded-[8px] text-left hover:bg-subtle">
                      {x.g ? <Avatar person={{ initials: '', color: 'grey', icon: Users }} size={28} /> : <Avatar person={x.p!} size={28} />}
                      <span className="flex-1 min-w-0"><span className="block text-[14px] font-medium truncate">{x.g ? x.g.name : x.p!.name}</span><span className="block text-[12px] text-secondary truncate">{x.g ? `Group · ${peopleCount(groupSize(x.g))}` : x.p!.email}</span></span>
                    </button>
                  ))}
                </div>
              )}
              </div>
              <RoleSelect bordered value={inviteRole} onChange={setInviteRole} />
              <Btn kind="primary" onClick={() => add()}>Invite</Btn>
            </div>}
            <div className="mt-3">
              {rows.map((r, i) => {
                const via = r.person ? viaGroup(r.person.id) : []
                const fromGroup = via.reduce<SpaceRole | undefined>((m, g) => (m ? higherRole(m, g.role) : g.role), undefined)
                const label = rows.some((x) => x.group) && (i === 0 || !!rows[i - 1].group !== !!r.group) ? (r.group ? 'Groups' : 'People') : null
                return (
                <div key={r.key}>
                {label && <div className={cx('text-[12px] font-medium text-secondary pb-1', i > 0 && 'pt-4')}>{label}</div>}
                <div className={cx('flex items-center gap-2.5 py-2', !label && 'border-t border-divider')}>
                  {r.group ? <Avatar person={{ initials: '', color: 'grey', icon: Users }} size={32} /> : <Avatar person={r.person ?? { initials: r.email[0].toUpperCase(), color: 'grey' }} size={32} />}
                  <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-medium truncate">{r.group ? r.group.name : r.person ? r.person.name : r.email}{r.person?.id === 'marta' && <span className="font-normal text-secondary"> (you)</span>}</span>
                    <span className="block text-[12px] text-secondary truncate">{r.group
                      ? `Group · ${peopleCount(groupSize(r.group))}`
                      : r.invited ? 'Invite sent · not joined yet'
                      : fromGroup && r.role !== 'owner' ? (higherRole(r.role, fromGroup) !== r.role ? `Gets ${ROLE_LABEL[fromGroup]} from ${via.map((g) => g.group!.name).join(', ')}` : `Also in ${via.map((g) => g.group!.name).join(', ')}`) : r.email}</span>
                  </span>
                  {r.role === 'owner' || !manage || r.person?.id === 'marta'
                    ? <span className="text-[13px] text-secondary px-2">{ROLE_LABEL[r.role]}</span>
                    : <RoleSelect value={r.role} onChange={(role) => setRowsSync(rows.map((x) => (x.key === r.key ? { ...x, role } : x)))} onRemove={() => remove(r.key)} />}
                </div>
                </div>
              )})}
            </div>
          </div>}
          {tab === 'sources' && <SourcesTab space={sp.id} spaceName={sp.name} onFlow={setFlow} />}
          {tab === 'notifications' && <div className="flex flex-col">
            <div className="text-[13px] text-secondary mb-2">Only for you. Everyone picks their own.</div>
            {NOTIF_ROWS.filter(([k]) => k !== 'requests' || manage).map(([k, l, d]) => (
              <label key={k} className="flex items-center gap-3 py-2.5 border-t border-divider first:border-t-0">
                <span className="flex-1"><span className="block text-[14px] font-medium">{l}</span><span className="block text-[12px] text-secondary">{d}</span></span>
                <Toggle on={nt[k]} onChange={(v) => setNt({ ...nt, [k]: v })} />
              </label>
            ))}
          </div>}
        </div>
        <div className="flex items-center gap-2 mt-5">
          {tab === 'general' ? <>
            {manage && <><Btn icon={Archive} onClick={() => { onClose(); confirmSpace('archive', sp.id) }}>Archive</Btn><Btn kind="danger" onClick={() => { onClose(); confirmSpace('delete', sp.id) }}>Delete</Btn></>}
            <span className="flex-1" /><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={save}>Save</Btn>
          </> : <><span className="flex-1" /><Btn onClick={onClose}>Done</Btn></>}
        </div>
      </>}
    </Dialog>, document.getElementById('app-root') ?? document.body)
}

export { spaceAvatar, spaceById }
