import { AnimatePresence, motion } from 'motion/react'
import {
  Bell, Check, FileText, PlayCircle, ChevronRight, Command, Folder, Globe, HelpCircle, Link2, Lock, LogOut, MoreHorizontal, PanelLeft, Pin, PinOff,
  Plus, Settings, Sparkles, FolderInput as FolderInputIcon, Trash2, Upload, UserPlus, Users, Video, X, EyeOff, Archive, FolderPlus, type LucideIcon,
} from 'lucide-react'
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { me, people, type Item } from './data'
import { Avatar, Btn, Dialog, Ic, Kbd, Menu, Quote, T, Toggle, cx, fmt, useKey, useOutside, useToast, type MenuItem } from './ui'
import { get, go, moveToSpace, set, startRecord, useStore, type NavItemId } from './store'
import { searchNav, spaceById, type Space } from './spacesData'
import { AskBox } from './ask'
import { folderItems, spaceContents, spaceCount } from './spaceContent'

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
   Motion: width 240ms ease-in-out (on-screen morph), labels 100ms out / 180ms in with a 2px blur so the swap reads as one object.
   ⌘\ toggles instantly: keyboard actions never animate. Video pages keep the rail; expanding opens the sidebar over the page. */
export type NavActive = { item: 'library' | 'shared' | 'ask' | 'trash' | 'spaces' | 'settings' | null; space?: string; sfolder?: string }
export type NavStyle = 'a' | 'b' | 'c'

const spaceAvatar = (sp: Space) => ({ initials: sp.letter, color: sp.color })
const usage = () => get().items.filter((i) => i.kind === 'recording' && !i.trashed && i.owner === 'marta').length
const W_OPEN = 240, W_RAIL = 64

/* Collapsed flag + style for every row, without prop drilling */
const NavCtx = createContext<{ c: boolean; s: NavStyle }>({ c: false, s: 'a' })
const useNav = () => useContext(NavCtx)

export function AppNav({ active, onVideo }: { active: NavActive; onVideo: boolean }) {
  const navOpen = useStore((s) => s.navOpen)
  const style = useStore((s) => s.navStyle)
  const demo = useStore((s) => s.navDemoN)
  const [overlay, setOverlay] = useState(false)
  const [peek, setPeek] = useState(false)
  const [instant, setInstant] = useState(false)
  // Library ⇄ video page: the sidebar width switches instantly, no animation (Ihor Dec 8)
  const prevVideo = useRef(onVideo)
  const [swap, setSwap] = useState(false)
  if (prevVideo.current !== onVideo) { prevVideo.current = onVideo; if (!swap) setSwap(true) }
  useEffect(() => { if (swap) requestAnimationFrame(() => requestAnimationFrame(() => setSwap(false))) }, [swap])
  const [pop, setPop] = useState<null | 'account' | 'notifs' | 'flyout'>(null)
  const [flyTop, setFlyTop] = useState(200)
  const [create, setCreate] = useState(false)
  const [settingsFor, setSettingsFor] = useState<string | null>(null)
  const [menuFor, setMenuFor] = useState<{ id: string; top: number } | null>(null)
  const [filter, setFilter] = useState('')
  const [notifTop, setNotifTop] = useState(160)
  const [ask, setAsk] = useState(false)
  const route = useStore((s) => s.route)
  const video = route.name === 'watch' ? get().items.find((i) => i.id === route.id) : undefined
  const box = useRef<HTMLDivElement>(null)
  const peekT = useRef<number | undefined>(undefined)

  const docked = onVideo ? false : navOpen // takes layout space
  const open = docked || (onVideo && overlay) || peek // drawn at full width
  const holderW = docked ? W_OPEN : W_RAIL
  const asideW = open ? W_OPEN : W_RAIL
  const floating = open && !docked

  useEffect(() => { setOverlay(false); setPeek(false) }, [onVideo])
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
    if (d === 'overlay') setOverlay(true)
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
  function openFlyout() {
    const b = box.current?.querySelector('[data-nav-find]') as HTMLElement | null
    const top = b && box.current ? b.getBoundingClientRect().top - box.current.getBoundingClientRect().top - 6 : 200
    setFlyTop(Math.max(12, Math.min(top, (box.current?.clientHeight ?? 800) - 470)))
    setPop('flyout')
  }
  const toggle = (viaKey = false) => {
    if (viaKey) { setInstant(true); requestAnimationFrame(() => requestAnimationFrame(() => setInstant(false))) }
    setPeek(false)
    if (onVideo) setOverlay((o) => !o)
    else set({ navOpen: !navOpen })
  }

  useKey((e) => {
    const t = e.target as HTMLElement
    if ((e.metaKey || e.ctrlKey) && e.key === '\\' && !t.closest('input, textarea')) { e.preventDefault(); toggle(true) }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setAsk((a) => !a) }
  })

  // C · Peek: rest on the rail for 220ms to peek, leave to close
  const canPeek = style === 'c' && !docked && !onVideo && !pop
  const enter = () => { if (!canPeek) return; clearTimeout(peekT.current); peekT.current = window.setTimeout(() => setPeek(true), 220) }
  const leave = () => { clearTimeout(peekT.current); if (peek && !pop && !menuFor) peekT.current = window.setTimeout(() => setPeek(false), 160) }

  const left = asideW + 8
  return (
    <NavCtx.Provider value={{ c: !open, s: style }}>
      <div ref={box} className={cx('nav-shell relative shrink-0 z-30 h-full', (instant || swap) && 'nav-instant')} style={{ width: holderW }}>
        <aside onMouseEnter={enter} onMouseLeave={leave} data-collapsed={!open || undefined}
          className={cx('nav-aside group/nav absolute inset-y-0 left-0 bg-white border-r border-divider flex flex-col px-3 pt-2 pb-3 overflow-hidden', floating && 'nav-floating')}
          style={{ width: asideW }}>
          <Sidebar active={active} filter={filter} setFilter={setFilter} pop={pop} setPop={(p) => { if (p === 'notifs') { const r = box.current?.querySelector('[data-nav-notifs]') as HTMLElement | null; if (r && box.current) setNotifTop(Math.max(12, r.getBoundingClientRect().top - box.current.getBoundingClientRect().top - 6)) } setPop(p) }} onCreate={() => setCreate(true)} onMenu={openMenu} menuFor={menuFor?.id}
            onToggle={() => toggle()} onFind={openFlyout} onSearch={() => setAsk(true)} askOpen={ask} toggleLabel={open ? (peek ? 'Keep sidebar open' : 'Collapse sidebar') : 'Expand sidebar'}
            onPin={peek ? () => { setPeek(false); set({ navOpen: true }) } : undefined} />
        </aside>
        {onVideo && overlay && <div className="fixed inset-0 -z-10" onClick={() => setOverlay(false)} />}

        <AnimatePresence>
          {pop === 'account' && <Pop key="acc" className="bottom-3" style={{ left }} width={280} onClose={() => setPop(null)}><AccountMenu close={() => setPop(null)} /></Pop>}
          {pop === 'notifs' && <Pop key="ntf" style={{ left, top: notifTop }} origin="top left" width={380} onClose={() => setPop(null)}><NotificationsPanel close={() => setPop(null)} /></Pop>}
          {pop === 'flyout' && (
            <Pop key="fly" style={{ left, top: flyTop }} width={264} origin="top left" onClose={() => { setPop(null); setFilter('') }}>
              <div className="p-1.5"><NavCtx.Provider value={{ c: false, s: style }}><SpacesBrowser mode="flyout" active={active} filter={filter} setFilter={setFilter} onCreate={() => { setPop(null); setCreate(true) }} onDone={() => { setPop(null); setFilter('') }} /></NavCtx.Provider></div>
            </Pop>
          )}
          {menuFor && <SpaceMenu key="sm" id={menuFor.id} top={menuFor.top} left={asideW + 4} onClose={() => setMenuFor(null)} openSettings={() => setSettingsFor(menuFor.id)} />}
        </AnimatePresence>
        {ask && <AskPalette video={video} onClose={() => setAsk(false)} />}
        <CreateSpaceDialog open={create} onClose={() => setCreate(false)} />
        <SpaceSettingsDialog id={settingsFor} onClose={() => setSettingsFor(null)} />
      </div>
    </NavCtx.Provider>
  )
}

/* Label that fades (and slides 6px) when the sidebar collapses */
function Lbl({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cx('nav-label', className)}>{children}</span>
}

/* ---------- The sidebar, both widths ---------- */
function Sidebar({ active, filter, setFilter, pop, setPop, onCreate, onMenu, menuFor, onToggle, onFind, toggleLabel, onSearch, askOpen }: {
  active: NavActive; filter: string; setFilter: (v: string) => void; pop: string | null; setPop: (p: null | 'account' | 'notifs') => void
  onCreate: () => void; onMenu: (id: string) => void; menuFor?: string; onToggle: () => void; onFind: () => void; toggleLabel: string; onPin?: () => void; onSearch: () => void; askOpen?: boolean
}) {
  const { c } = useNav()
  const libCount = useStore((s) => s.items.filter((i) => !i.trashed && i.kind !== 'folder' && i.folder !== '_states').length)
  const sharedCount = useStore((s) => s.items.filter((i) => !i.trashed && i.owner !== 'marta' && i.kind !== 'folder').length)
  const unread = useStore((s) => s.notifs.filter((n) => n.unread).length)
  const counts: Partial<Record<NavItemId, number>> = { library: libCount, shared: sharedCount }
  const shown = NAV_ITEMS
  return (
    <>
      {/* Toggle lives in the top row (Ihor Dec 8): top right when open; on the rail it takes the logo's place while you hover the sidebar */}
      <div className="relative h-[46px] flex items-center pl-[9px] shrink-0">
        <button onClick={() => go({ name: 'library' })} title="Library" className={cx('h-5 flex items-center transition-opacity duration-150', c && 'group-hover/nav:opacity-0')}><Quote size={22} /></button>
        <button onClick={onToggle} title={`${toggleLabel} (⌘\\)`} aria-label={toggleLabel}
          className={cx('press absolute top-[7px] size-8 rounded-[8px] flex items-center justify-center text-secondary hover:bg-muted hover:text-ink transition-opacity duration-150', c ? 'right-1 opacity-0 group-hover/nav:opacity-100' : 'right-0')}><Ic icon={PanelLeft} /></button>
      </div>
      <RecordButton />
      <span className="h-2.5 shrink-0" />
      {/* Search or ask: opens the Ask Snaplore palette (⌘K). Replaces the Ask row (Ihor Dec 8, option S1) */}
      <button data-nav-search onClick={onSearch} title={c ? 'Search or ask (⌘K)' : undefined} aria-label="Search or ask Snaplore"
        className={cx('nav-search h-8 w-full pl-[11px] pr-1.5 rounded-[8px] border flex items-center gap-2.5 text-[14px] text-left shrink-0 transition-colors', active.item === 'ask' || askOpen ? 'bg-muted border-transparent font-medium' : 'border-line-strong text-secondary hover:bg-subtle hover:text-ink')}>
        <span className="flex shrink-0"><SearchAiIcon size={16} /></span>
        <Lbl className="flex-1 truncate">Search or ask</Lbl>
        <Lbl><Kbd>⌘K</Kbd></Lbl>
      </button>
      <span className="h-1.5 shrink-0" />
      {/* Every global item is always in the sidebar: no More, no Customize (Ihor Dec 7) */}
      {shown.map((it) => <NavRow key={it.id} icon={it.icon} label={it.label} count={counts[it.id]} active={active.item === it.id} onClick={it.go}>{it.id === 'ask' ? <SearchAiIcon size={16} /> : undefined}</NavRow>)}
      <div data-nav-notifs className="shrink-0"><NavRow icon={Bell} label="Notifications" count={unread || undefined} dot={unread > 0} active={pop === 'notifs'} onClick={() => setPop(pop === 'notifs' ? null : 'notifs')} /></div>
      <span className="h-2.5 shrink-0" />
      <div className="flex-1 min-h-0 flex flex-col">
        <SpacesBrowser mode="sidebar" active={active} filter={c ? '' : filter} setFilter={setFilter} onCreate={onCreate} onMenu={c ? undefined : onMenu} menuFor={menuFor} onFind={onFind} />
      </div>
      <span className="h-px bg-divider my-2 shrink-0" />
      <button onClick={() => setPop(pop === 'account' ? null : 'account')} title={c ? me.name : undefined}
        className={cx('h-[46px] w-full px-1 rounded-[10px] flex items-center gap-2.5 text-left shrink-0 transition-colors', pop === 'account' ? 'bg-muted' : 'hover:bg-subtle')}>
        <Avatar person={me} size={32} />
        <Lbl className="flex-1 min-w-0">
          <span className="block text-[13px] font-medium truncate">{me.name}</span>
          <span className="block text-[12px] text-secondary leading-4">Free plan</span>
        </Lbl>
        <Lbl><PlanBadge /></Lbl>
      </button>
    </>
  )
}

function PlanBadge() {
  const n = useStore(() => usage())
  return <span title={`${n} of 25 recordings on Free`} className="h-[22px] px-1.5 rounded-full bg-rec-subtle text-rec text-[12px] font-medium flex items-center shrink-0">{n}/25</span>
}

/* Record: the white dot is the anchor; the word "Record" fades with the width */
function RecordButton() {
  const [open, setOpen] = useState(false)
  const toast = useToast()
  return (
    <div className="relative shrink-0">
      <button onClick={() => setOpen(!open)} aria-label="Record or upload" title="Record or upload"
        className={cx('nav-rec press h-10 w-full rounded-[10px] flex items-center justify-center text-white text-[14px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-rec-bright focus-visible:ring-offset-1 overflow-hidden',
          open ? 'bg-rec ring-2 ring-rec-bright ring-offset-1' : 'bg-rec hover:bg-rec-hover')}>
        {/* Same as the extension's Start recording: small dot in a 16px box, label centred with +10px right padding (DS Button pl14 pr24) */}
        <span className="size-4 flex items-center justify-center shrink-0"><span className="size-[7px] rounded-full bg-white" /></span>
        <Lbl className="nav-rec-label">Record</Lbl>
      </button>
      <AnimatePresence>{open && (
        <Menu className="left-0 top-12" width={220} onClose={() => setOpen(false)} items={[
          { label: 'Record a video', icon: Video, onClick: startRecord },
          { label: 'Upload a video', icon: Upload, onClick: () => toast({ text: 'Upload started · Desktop.mov', icon: Upload, action: { label: 'View', onClick: () => {} } }) },
        ]} />
      )}</AnimatePresence>
    </div>
  )
}

function NavRow({ icon, label, count, active, dot, onClick, children }: { icon?: LucideIcon; label: string; count?: number | string; active?: boolean; dot?: boolean; onClick: () => void; children?: React.ReactNode }) {
  const { c } = useNav()
  return (
    <button onClick={onClick} title={c ? label : undefined} className={cx('h-8 w-full pl-3 pr-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left shrink-0 transition-colors', active ? 'bg-muted font-medium' : 'hover:bg-subtle')}>
      <span className="relative flex shrink-0">{children ?? (icon && <Ic icon={icon} />)}{dot && <span className="absolute -top-0.5 -right-0.5 size-[7px] rounded-full bg-rec-bright ring-2 ring-white" />}</span>
      <Lbl className="flex-1 truncate">{label}</Lbl>
      {count !== undefined && <Lbl className="text-[12px] text-secondary font-normal">{count}</Lbl>}
    </button>
  )
}

/* B/C fold this away when collapsed (grid rows 1fr → 0fr); A keeps it */
function Fold({ children }: { children: React.ReactNode }) {
  const { s } = useNav()
  if (s === 'a') return <>{children}</>
  return <div className="nav-fold"><div className="min-h-0 flex flex-col">{children}</div></div>
}

/* ---------- Spaces: filter + Pinned + Recent + All spaces (G11), results while typing (G12) ---------- */
function SpacesBrowser({ mode, active, filter, setFilter, onCreate, onMenu, menuFor, onDone }: {
  mode: 'sidebar' | 'flyout'; active: NavActive; filter: string; setFilter: (v: string) => void; onCreate: () => void
  onMenu?: (id: string) => void; menuFor?: string; onDone?: () => void; onFind?: () => void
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
  const pins = pinned.map(byId).filter((s): s is Space => !!s)
  const recents = recent.filter((id) => !pinned.includes(id)).map(byId).filter((s): s is Space => !!s).slice(0, mode === 'flyout' ? 4 : 3)
  const joined = spaces.filter((s) => s.access !== 'private' || pinned.includes(s.id))
  const res = filter.trim() ? searchNav(filter, joined) : null
  const pick = (r: Parameters<typeof go>[0]) => { go(r); setFilter(''); onDone?.() }
  const flyout = mode === 'flyout'
  const spaceRow = (sp: Space, _caret?: boolean) => (
    <SpaceRow key={sp.id} sp={sp} caret={!flyout} open={open.includes(sp.id)} active={active.space === sp.id && (!active.sfolder || (c && style !== 'a' && active.sfolder !== undefined))} menuOpen={menuFor === sp.id}
      onToggle={() => toggle(sp.id)} onOpen={() => pick({ name: 'library', space: sp.id })} onMenu={onMenu && (() => onMenu(sp.id))} />
  )
  const tree = (sp: Space) => {
    const rows = [spaceRow(sp, true)]
    if (!flyout && open.includes(sp.id)) {
      // Mirrors the space page: everything directly in the space, in the page's order, no cap (Ihor Dec 8).
      // A folder opens one level deeper with what's inside it, again as on its page.
      rows.push(
        <Fold key={sp.id + '-fold'}>
          {spaceContents(sp.id).map((it) => {
            if (it.kind !== 'folder') return <ItemRow key={it.id} it={it} depth={1} onClick={() => pick({ name: 'watch', id: it.id })} />
            const fo = openFolders.includes(it.id)
            return [
              <FolderRow key={it.id} name={it.title} right={it.count ?? 0} active={active.sfolder === it.id} open={fo} onToggle={() => toggleFolder(it.id)} onClick={() => pick({ name: 'library', space: sp.id, sfolder: it.id })} />,
              ...(fo ? folderItems(it.id).map((x) => <ItemRow key={it.id + x.id} it={x} depth={2} onClick={() => pick({ name: 'watch', id: x.id })} />) : []),
            ]
          })}
        </Fold>,
      )
    }
    return rows
  }
  return (
    <>
      {!flyout && (
        <Fold>
          <div className="h-6 pl-[10px] flex items-center text-[12px] font-medium text-secondary shrink-0">
            <Lbl className="flex-1"><button onClick={() => go({ name: 'spaces' })} title="All spaces" className="hover:text-ink">Spaces</button></Lbl>
            <button onClick={onCreate} title="Create a space" aria-label="Create a space" className="nav-label size-6 rounded-[6px] flex items-center justify-center hover:bg-muted hover:text-ink"><Ic icon={Plus} size={14} /></button>
          </div>
        </Fold>
      )}
      {/* No spaces search in the sidebar (Ihor Dec 7); the field only lives in the flyout */}
      <div className={cx('flex flex-col', flyout && 'mt-2', !flyout && 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden thin-scroll -mx-1 px-1')}>
        {res ? (
          <>
            {res.spaces.length > 0 && <><Label>Spaces · {res.spacesTotal}</Label>{res.spaces.map((sp) => spaceRow(sp, false))}</>}
            {res.folders.length > 0 && <><Label>Folders · {res.foldersTotal}</Label>
              {res.folders.map(({ f, sp }) => <FolderRow key={f.id} flat name={f.name} right={sp.name} active={active.sfolder === f.id} onClick={() => pick({ name: 'library', space: sp.id, sfolder: f.id })} />)}
              {res.more > 0 && <div className="h-8 px-3 flex items-center text-[13px] text-secondary">{res.more} more matches</div>}
            </>}
            {!res.spaces.length && !res.folders.length && <div className="px-3 py-3 text-[13px] text-secondary">No spaces or folders match “{filter}”.</div>}
          </>
        ) : (
          <>
            {/* One list, no Pinned/Recent headings (Ihor Dec 8): pinned spaces first, then recent */}
            {[...pins, ...recents].flatMap(tree)}
          </>
        )}
      </div>
    </>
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
function SpaceRow({ sp, caret, open, active, menuOpen, onToggle, onOpen, onMenu }: { sp: Space; caret: boolean; open: boolean; active: boolean; menuOpen?: boolean; onToggle: () => void; onOpen: () => void; onMenu?: () => void }) {
  const { c } = useNav()
  // Same 20px icon and 32px row in both widths: no layout shift when the sidebar collapses (Ihor Dec 8)
  return (
    <div data-space-row={sp.id} title={c ? sp.name : undefined} onClick={onOpen}
      className={cx('nav-indent group w-full pr-1 rounded-[8px] flex items-center gap-2 text-[14px] shrink-0 cursor-pointer', 'h-8 pl-[10px]', active ? 'bg-muted font-medium' : 'hover:bg-subtle', menuOpen && 'bg-subtle')}>
      {/* The tile grows 20 → 32 with the collapse (size, radius and letter animate together) */}
      {/* Hover (open sidebar): the chevron takes the avatar's place and opens/closes the space (Ihor Dec 8) */}
      <span className="relative flex shrink-0">
        <Avatar person={spaceAvatar(sp)} size={20} className={cx('nav-tile', caret && !c && 'group-hover:invisible')} />
        {caret && !c && (
          <button onClick={(e) => { e.stopPropagation(); onToggle() }} aria-label={open ? 'Collapse space' : 'Expand space'} title={open ? 'Collapse' : 'Expand'}
            className="absolute inset-0 rounded-[5px] items-center justify-center text-secondary hover:bg-muted-hover hover:text-ink hidden group-hover:flex">
            <Ic icon={ChevronRight} size={14} className={cx('transition-transform duration-150', open && 'rotate-90')} />
          </button>
        )}
      </span>
      <Lbl className="flex-1 truncate">{sp.name}</Lbl>
      {sp.access === 'private' && <Lbl><Ic icon={Lock} size={12} className="text-secondary" /></Lbl>}
      <Lbl className={cx('text-[12px] text-secondary font-normal pr-0.5', onMenu && 'group-hover:hidden', menuOpen && 'hidden')}>{spaceCount(sp.id, sp.count)}</Lbl>
      {onMenu && (
        <button onClick={(e) => { e.stopPropagation(); onMenu() }} aria-label="Space menu" title="Space menu"
          className={cx('size-6 rounded-[6px] items-center justify-center hover:bg-muted-hover', menuOpen ? 'flex bg-muted-hover' : 'hidden group-hover:flex')}><Ic icon={MoreHorizontal} /></button>
      )}
    </div>
  )
}

/* Folder rows: indented under their space. In A's rail they move to the icon column, drawn smaller and lighter. */
function FolderRow({ name, right, active, flat, open, onToggle, onClick }: { name: string; right: string | number; active?: boolean; flat?: boolean; open?: boolean; onToggle?: () => void; onClick: () => void }) {
  const { c } = useNav()
  const chev = !!onToggle && !c
  return (
    <div role="button" onClick={onClick} title={c ? name : undefined} className={cx('nav-indent group h-8 w-full pr-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left shrink-0 cursor-pointer', flat ? 'pl-3' : c ? 'pl-[14px]' : 'pl-[38px]', active ? 'bg-muted font-medium' : 'hover:bg-subtle')}>
      {/* Hover: the chevron takes the folder icon's place and opens the folder in the tree (same as spaces) */}
      <span className="relative flex shrink-0">
        <Ic icon={Folder} size={c ? 12 : 16} className={cx('shrink-0 transition-[width,height,color] duration-200', c && 'text-secondary', chev && 'group-hover:invisible')} />
        {chev && (
          <button onClick={(e) => { e.stopPropagation(); onToggle!() }} aria-label={open ? 'Collapse folder' : 'Expand folder'} title={open ? 'Collapse' : 'Expand'}
            className="absolute -inset-0.5 rounded-[5px] items-center justify-center text-secondary hover:bg-muted-hover hover:text-ink hidden group-hover:flex">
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
function ItemRow({ it, depth = 1, onClick }: { it: Item; depth?: 1 | 2; onClick: () => void }) {
  const { c } = useNav()
  const on = useStore((s) => s.route.name === 'watch' && s.route.id === it.id)
  return (
    <button onClick={onClick} title={c ? it.title : undefined} className={cx('nav-indent h-8 w-full pr-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left shrink-0', c ? 'pl-[14px]' : depth === 2 ? 'pl-[64px]' : 'pl-[38px]', on ? 'bg-muted font-medium' : 'hover:bg-subtle')}>
      <Ic icon={it.kind === 'article' ? FileText : PlayCircle} size={c ? 12 : 16} className={cx('shrink-0', c && 'text-secondary')} />
      <Lbl className="flex-1 truncate">{it.title}</Lbl>
      <Lbl className="text-[12px] text-secondary font-normal font-mono tnum">{it.kind === 'article' ? `${it.readTime}m` : fmt(it.duration)}</Lbl>
    </button>
  )
}

/* ---------- Global items ---------- */
const NAV_ITEMS: { id: NavItemId; label: string; icon?: LucideIcon; go: () => void }[] = [
  { id: 'library', label: 'Library', icon: Folder, go: () => go({ name: 'library' }) },
  { id: 'shared', label: 'Shared', icon: Users, go: () => go({ name: 'library', view: 'shared' }) },
  { id: 'trash', label: 'Trash', icon: Trash2, go: () => go({ name: 'library', view: 'trash' }) },
]
/* ---------- Search or ask palette (⌘K). No open/close animation: it is a keyboard surface used many times a day ---------- */
function AskPalette({ video, onClose }: { video?: Item; onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return createPortal(
    <div className="absolute inset-0 z-[70] flex justify-center pt-[14vh]">
      <div className="absolute inset-0 bg-[#19181833]" />
      <div className="relative w-[620px] max-w-[calc(100%-48px)]"><AskBox palette video={video} onClose={onClose} /></div>
    </div>, document.getElementById('app-root') ?? document.body)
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
  const n = useStore(() => usage())
  const row = (label: string, icon: LucideIcon, fn: () => void, extra?: React.ReactNode) => (
    <button onClick={() => { fn(); close() }} className="w-full h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-[14px] font-medium hover:bg-muted text-left">
      <Ic icon={icon} /><span className="flex-1">{label}</span>{extra}
    </button>
  )
  return (
    <div className="p-1.5">
      <div className="flex items-center gap-2.5 p-2">
        <Avatar person={me} size={32} />
        <div className="min-w-0"><div className="text-[14px] font-medium truncate">{me.name}</div><div className="text-[12px] text-secondary truncate">{me.email}</div></div>
      </div>
      <div className="h-px bg-line my-1 mx-1" />
      <div className="px-2 py-2.5">
        <div className="flex items-center text-[13px]"><span className="flex-1 font-medium">Free plan</span><span className="text-[12px] text-secondary">{n} of 25 videos</span></div>
        <div className="h-1.5 rounded-full bg-muted mt-2 overflow-hidden"><div className="h-full rounded-full bg-rec-bright" style={{ width: `${Math.min(100, (n / 25) * 100)}%` }} /></div>
        <Btn kind="primary" size="sm" icon={Sparkles} className="w-full mt-3" onClick={() => { go({ name: 'settings', tab: 'plan' }); close() }}>Upgrade to Pro</Btn>
      </div>
      <div className="h-px bg-line my-1 mx-1" />
      {row('Settings', Settings, () => go({ name: 'settings', tab: 'profile' }))}
      {row('Invite teammates', UserPlus, () => go({ name: 'settings', tab: 'members' }))}
      {row('Keyboard shortcuts', Command, () => toast({ text: '⌘\\ sidebar · ⌥ ⇧ S record' }), <Kbd>?</Kbd>)}
      {row('Help and feedback', HelpCircle, () => toast({ text: 'Help centre opens in a new tab' }))}
      {row('What’s new', Sparkles, () => toast({ text: 'Spaces are here. Pin the ones you use.' }))}
      <div className="h-px bg-line my-1 mx-1" />
      <div className="h-6 px-2.5 flex items-center text-[12px] text-secondary">Workspace</div>
      {row('Acme', Check, () => {}, <Check size={16} className="text-rec-bright" />)}
      {row('Create or join a workspace', Plus, () => toast({ text: 'Workspaces: coming later in the prototype' }))}
      <div className="h-px bg-line my-1 mx-1" />
      {row('Log out', LogOut, () => toast({ text: 'Logged out (prototype)' }))}
    </div>
  )
}

/* ---------- Notifications panel (G10) ---------- */
function NotificationsPanel({ close }: { close: () => void }) {
  const notifs = useStore((s) => s.notifs)
  const [tab, setTab] = useState<'all' | 'mention' | 'comment'>('all')
  const list = notifs.filter((n) => tab === 'all' || n.kind === tab)
  const read = (id?: string) => set((s) => ({ notifs: s.notifs.map((n) => (!id || n.id === id ? { ...n, unread: false } : n)) }))
  return (
    <div className="p-2">
      <div className="flex items-center pl-2 pr-1 pt-1">
        <span className="flex-1 text-[16px] font-semibold">Notifications</span>
        <Btn kind="ghost" size="sm" icon={Check} onClick={() => read()}>Mark all as read</Btn>
      </div>
      <div className="flex gap-1 px-1 pt-2 pb-1">
        {([['all', 'All'], ['mention', 'Mentions'], ['comment', 'Comments']] as const).map(([k, l]) => (
          <Btn key={k} kind={tab === k ? 'neutral' : 'ghost'} size="sm" onClick={() => setTab(k)}>{l}</Btn>
        ))}
      </div>
      {list.length === 0 && <div className="px-3 py-8 text-center text-[13px] text-secondary">Nothing here yet.</div>}
      {list.map((n) => {
        const p = people[n.who]
        return (
          <button key={n.id} onClick={() => { read(n.id); if (n.to) go({ name: 'watch', id: n.to }); close() }}
            className="w-full flex items-start gap-3 p-2.5 rounded-[10px] hover:bg-subtle text-left">
            <Avatar person={p} size={32} />
            <span className="flex-1 min-w-0">
              <span className="block text-[13px] leading-[18px]"><b className="font-semibold">{p.name}</b> {n.text}</span>
              <span className="block text-[12px] text-secondary mt-0.5">{n.meta}</span>
            </span>
            {n.unread && <span className="size-2 rounded-full bg-rec-bright mt-1.5 shrink-0" />}
          </button>
        )
      })}
    </div>
  )
}

/* ---------- Space menu (G07) ---------- */
function SpaceMenu({ id, top, left, onClose, openSettings }: { id: string; top: number; left: number; onClose: () => void; openSettings: () => void }) {
  const items = useSpaceMenu(id, openSettings)
  return <Menu style={{ top, left }} width={240} onClose={onClose} items={items} />
}
export function useSpaceMenu(id: string, openSettings: () => void): MenuItem[] {
  const toast = useToast()
  const pinned = useStore((s) => s.pinnedSpaces.includes(id))
  const sp = useStore((s) => s.spaces.find((x) => x.id === id))
  if (!sp) return []
  const hide = () => {
    const prev = { pinnedSpaces: get().pinnedSpaces, recentSpaces: get().recentSpaces }
    set((s) => ({ pinnedSpaces: s.pinnedSpaces.filter((x) => x !== id), recentSpaces: s.recentSpaces.filter((x) => x !== id) }))
    return () => set(prev)
  }
  return [
    { label: 'Space settings', icon: Settings, onClick: openSettings },
    { label: 'Invite members', icon: UserPlus, onClick: () => toast({ text: `Invite link to ${sp.name} copied` }) },
    { label: 'New folder', icon: FolderPlus, onClick: () => toast({ text: `Folder created in ${sp.name}`, icon: Folder }) },
    { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) },
    pinned
      ? { label: 'Unpin', icon: PinOff, onClick: () => set((s) => ({ pinnedSpaces: s.pinnedSpaces.filter((x) => x !== id), recentSpaces: [id, ...s.recentSpaces.filter((x) => x !== id)] })) }
      : { label: 'Pin to top', icon: Pin, onClick: () => set((s) => ({ pinnedSpaces: [...s.pinnedSpaces, id], recentSpaces: s.recentSpaces.filter((x) => x !== id) })) },
    { divider: true, label: '' },
    { label: 'Hide from sidebar', icon: EyeOff, onClick: () => { const undo = hide(); toast({ text: `${sp.name} hidden. Find it under All spaces.`, icon: EyeOff, action: { label: 'Undo', onClick: undo } }) } },
    { label: 'Leave space', icon: LogOut, onClick: () => { const undo = hide(); set((s) => ({ spaces: s.spaces.map((x) => (x.id === id ? { ...x, access: 'open' } : x)) })); toast({ text: `You left ${sp.name}`, action: { label: 'Undo', onClick: () => { undo(); set((s) => ({ spaces: s.spaces.map((x) => (x.id === id ? { ...x, access: 'joined' } : x)) })) } } }) } },
    { label: 'Archive space', icon: Archive, danger: true, onClick: () => archive(id, toast) },
  ]
}

function archive(id: string, toast: ReturnType<typeof useToast>) {
  const s0 = get()
  const sp = s0.spaces.find((x) => x.id === id)
  if (!sp) return
  const prev = { spaces: s0.spaces, pinnedSpaces: s0.pinnedSpaces, recentSpaces: s0.recentSpaces }
  set((s) => ({ spaces: s.spaces.filter((x) => x.id !== id), pinnedSpaces: s.pinnedSpaces.filter((x) => x !== id), recentSpaces: s.recentSpaces.filter((x) => x !== id) }))
  const r = get().route
  if ((r.name === 'library' && r.space === id) || (r.name === 'space-folders' && r.space === id)) go({ name: 'library' })
  toast({ text: `${sp.name} archived`, icon: Archive, action: { label: 'Undo', onClick: () => set(prev) } })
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

function Choice({ icon, title, desc, on, onClick }: { icon: LucideIcon; title: string; desc: string; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx('flex-1 flex items-start gap-2.5 p-3 rounded-[12px] border text-left', on ? 'border-rec-bright ring-1 ring-rec-bright' : 'border-line-strong hover:bg-subtle')}>
      <Ic icon={icon} className="mt-0.5" />
      <span><span className="block text-[14px] font-medium">{title}</span><span className="block text-[12px] text-secondary mt-0.5">{desc}</span></span>
    </button>
  )
}

const SWATCHES = ['blue', 'teal', 'amber', 'purple', 'pink', 'green', 'coral']

/* ---------- Create a space (G06) ---------- */
export function CreateSpaceDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (sp: Space) => void }) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [color, setColor] = useState('teal')
  const [priv, setPriv] = useState(false)
  const [members, setMembers] = useState('')
  const toast = useToast()
  useLayoutEffect(() => { if (open) { setName(''); setDesc(''); setColor('teal'); setPriv(false); setMembers('') } }, [open])
  const create = () => {
    const n = name.trim() || 'Untitled space'
    // A new space starts empty: no sample folders or videos
    const sp: Space = { id: 'n' + Date.now(), name: n, color, letter: n[0].toUpperCase(), count: 0, desc: desc.trim(), access: priv ? 'private' : 'joined', members: 1 + members.split(',').filter((x) => x.trim()).length, folderCount: 0 }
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
        <div>
          <span className="block text-[13px] font-medium mb-1.5">Who can see it</span>
          <div className="flex gap-3">
            <Choice icon={Globe} title="Open" desc="Anyone in Acme can find and join" on={!priv} onClick={() => setPriv(false)} />
            <Choice icon={Lock} title="Private" desc="Only people you invite" on={priv} onClick={() => setPriv(true)} />
          </div>
        </div>
        <Field label="Add members" value={members} onChange={setMembers} placeholder="Names or emails, separated by commas" />
      </div>
      <div className="flex justify-end gap-2 mt-6"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={create}>{onCreated ? 'Create and move' : 'Create space'}</Btn></div>
    </Dialog>, document.getElementById('app-root') ?? document.body)
}

/* ---------- Space settings (G08): a dialog, not a page ---------- */
export function SpaceSettingsDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const sp = useStore((s) => s.spaces.find((x) => x.id === id))
  const [tab, setTab] = useState<'general' | 'members' | 'notifications'>('general')
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [priv, setPriv] = useState(false)
  const [nt, setNt] = useState({ uploads: true, comments: true, digest: false })
  const toast = useToast()
  useLayoutEffect(() => { if (sp) { setTab('general'); setName(sp.name); setDesc(sp.desc); setPriv(sp.access === 'private') } }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    if (!sp) return
    set((s) => ({ spaces: s.spaces.map((x) => (x.id === sp.id ? { ...x, name: name.trim() || x.name, letter: (name.trim() || x.name)[0].toUpperCase(), desc, access: priv ? 'private' : x.access === 'private' ? 'joined' : x.access } : x)) }))
    toast({ text: 'Space settings saved' }); onClose()
  }
  const members = Object.values(people).slice(0, Math.min(8, sp?.members ?? 8))
  return createPortal(
    <Dialog open={!!sp} onClose={onClose} width={560}>
      {sp && <>
        <div className="flex items-center gap-2.5"><Avatar person={spaceAvatar(sp)} size={32} /><span className="flex-1 text-[18px] font-semibold truncate">{sp.name}</span><button onClick={onClose} aria-label="Close" className="size-8 rounded-[8px] flex items-center justify-center hover:bg-muted"><Ic icon={X} /></button></div>
        <div className="flex gap-1 mt-4">
          {([['general', 'General'], ['members', `Members · ${sp.members}`], ['notifications', 'Notifications']] as const).map(([k, l]) => (
            <Btn key={k} size="sm" kind={tab === k ? 'neutral' : 'ghost'} onClick={() => setTab(k)}>{l}</Btn>
          ))}
        </div>
        <div className="mt-4 min-h-[260px]">
          {tab === 'general' && <div className="flex flex-col gap-4">
            <Field label="Name" value={name} onChange={setName} />
            <Field label="Description" value={desc} onChange={setDesc} />
            <div>
              <span className="block text-[13px] font-medium mb-1.5">Who can see it</span>
              <div className="flex gap-3">
                <Choice icon={Globe} title="Open" desc="Anyone in Acme can find and join" on={!priv} onClick={() => setPriv(false)} />
                <Choice icon={Lock} title="Private" desc="Only people you invite" on={priv} onClick={() => setPriv(true)} />
              </div>
            </div>
          </div>}
          {tab === 'members' && <div>
            <div className="flex gap-2"><input placeholder="Add people by name or email" className="flex-1 h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright text-[14px]" /><Btn kind="primary" icon={UserPlus} onClick={() => toast({ text: 'Invite sent' })}>Invite</Btn></div>
            <div className="mt-3 max-h-[220px] overflow-y-auto thin-scroll">
              {members.map((p, i) => (
                <div key={p.id} className="flex items-center gap-2.5 py-2 border-t border-divider first:border-t-0">
                  <Avatar person={p} size={32} />
                  <span className="flex-1 min-w-0"><span className="block text-[14px] font-medium">{p.name}</span><span className="block text-[12px] text-secondary">{p.email}</span></span>
                  <span className="text-[13px] text-secondary">{i === 0 ? 'Owner' : 'Member'}</span>
                </div>
              ))}
            </div>
          </div>}
          {tab === 'notifications' && <div className="flex flex-col">
            {([['uploads', 'New videos in this space'], ['comments', 'Comments on videos in this space'], ['digest', 'Weekly digest']] as const).map(([k, l]) => (
              <label key={k} className="flex items-center h-11 border-t border-divider first:border-t-0 text-[14px]"><span className="flex-1">{l}</span><Toggle on={nt[k]} onChange={(v) => setNt({ ...nt, [k]: v })} /></label>
            ))}
          </div>}
        </div>
        <div className="flex items-center gap-2 mt-5">
          <Btn kind="danger" icon={Archive} onClick={() => { onClose(); archive(sp.id, toast) }}>Archive space</Btn>
          <span className="flex-1" /><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={save}>Save</Btn>
        </div>
      </>}
    </Dialog>, document.getElementById('app-root') ?? document.body)
}

/* ---------- Move to space (Ihor Dec 8): from the video page ··· menu and the "Saved to" toast ---------- */
export function MoveToSpaceDialog() {
  const id = useStore((s) => s.moveFor)
  const it = useStore((s) => s.items.find((i) => i.id === s.moveFor))
  const spaces = useStore((s) => s.spaces)
  const pinned = useStore((s) => s.pinnedSpaces)
  const recent = useStore((s) => s.recentSpaces)
  const [create, setCreate] = useState(false)
  const toast = useToast()
  useEffect(() => { if (id) setCreate(false) }, [id])
  const close = () => set({ moveFor: null })
  // Your spaces: pinned, recent, then the rest you've joined
  const order = [...pinned, ...recent, ...spaces.filter((x) => x.access === 'joined').map((x) => x.id)]
  const list = order.filter((x, i) => order.indexOf(x) === i).map((x) => spaces.find((sp) => sp.id === x)).filter((x): x is Space => !!x).slice(0, 40)
  const move = (sp: Space) => {
    if (!it) return
    const undo = moveToSpace(it.id, sp.id)
    close()
    toast({ text: <>Moved to <b className="font-semibold">{sp.name}</b></>, icon: FolderInputIcon, action: { label: 'Undo', onClick: undo } })
  }
  return createPortal(
    <>
      <Dialog open={!!id && !create} onClose={close} width={440}>
        <div className="flex items-center"><span className="flex-1 text-[18px] font-semibold">Move to space</span><button onClick={close} aria-label="Close" className="size-8 rounded-[8px] flex items-center justify-center hover:bg-muted"><Ic icon={X} /></button></div>
        {it && <div className="text-[14px] text-secondary mt-1 truncate">{it.title}</div>}
        <div className="mt-4 -mx-2 max-h-[320px] overflow-y-auto thin-scroll flex flex-col gap-0.5">
          {list.map((sp) => {
            const cur = it?.space === sp.id
            return (
              <button key={sp.id} disabled={cur} onClick={() => move(sp)} className={cx('h-11 px-2 rounded-[8px] flex items-center gap-3 text-left text-[14px] shrink-0', cur ? 'cursor-default bg-subtle' : 'hover:bg-muted')}>
                <Avatar person={spaceAvatar(sp)} size={24} />
                <span className="flex-1 truncate font-medium">{sp.name}</span>
                <span className="text-[12px] text-secondary">{cur ? 'Current' : `${spaceCount(sp.id, sp.count)} items`}</span>
              </button>
            )
          })}
        </div>
        <div className="flex justify-between mt-4"><Btn icon={Plus} kind="ghost" onClick={() => setCreate(true)}>New space</Btn><Btn onClick={close}>Cancel</Btn></div>
      </Dialog>
      <CreateSpaceDialog open={!!id && create} onClose={() => setCreate(false)} onCreated={(sp) => move(sp)} />
    </>, document.getElementById('app-root') ?? document.body)
}

export { spaceAvatar, spaceById }
